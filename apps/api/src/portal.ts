import path from 'path';
import {pathToFileURL} from 'url';
import {timingSafeEqual} from 'crypto';
import type {Express, NextFunction, Request, Response} from 'express';
import type {PrismaClient} from '@prisma/client';
import {
  createUserRecord,
  digest,
  getBootstrapCode,
  issueSession,
  newSecret,
  ROLE_NAMES,
  RoleName,
  sessionCookieHeader,
  validateCredentials
} from './auth';

interface PortalCtx {
  dispatch: (req: any, res: any, url: URL) => Promise<void> | void;
  token: string;
  storeMode: string;
  permissions: (role: string) => string[];
  has: (user: PortalUser | null | undefined, perm: string) => boolean;
}

interface PortalUser {
  id: string;
  tenantId?: string | undefined;
  username: string;
  name: string;
  role: string;
  roleLabel: string;
  active: boolean;
}

const MI_DIR = path.resolve(process.cwd(), 'experiments/market-intelligence');
const miImport = (file: string) => import(pathToFileURL(path.join(MI_DIR, file)).href);

let ctx: PortalCtx | null = null;
let ctxError: Error | null = null;
let ready: Promise<void> | null = null;
let prismaRef: PrismaClient | null = null;
let usersCache: PortalUser[] = [];

const userView = (u: {
  id: string;
  tenantId?: string;
  username: string;
  name: string;
  role: string;
  active?: boolean
}): PortalUser => ({
  id: u.id,
  tenantId: u.tenantId,
  username: u.username,
  name: u.name,
  role: u.role,
  roleLabel: ROLE_NAMES[u.role as RoleName] || u.role,
  active: u.active ?? true
});

export async function refreshPortalUsers(): Promise<void> {
  if (!prismaRef) return;
  const users = await prismaRef.user.findMany({orderBy: {createdAt: 'asc'}});
  usersCache = users.map(u => userView(u));
}

const recordAudit = (tenantId: string, actor: PortalUser | null, action: string, target = '') => {
  if (!prismaRef) return;
  prismaRef.auditLog.create({
    data: {
      tenantId: tenantId || actor?.tenantId || '',
      actorId: actor?.id || '',
      actor: actor?.username || 'local',
      action,
      target: String(target).slice(0, 100)
    }
  }).catch(() => undefined);
};

function makeAuthAdapter() {
  const notRouted = (name: string) => () => {
    throw new Error(`${name} debe resolverse en apps/api, no en el módulo comercial`);
  };
  return {
    get needsSetup() {
      return usersCache.length === 0;
    },
    get bootstrapCode() {
      return usersCache.length === 0 ? getBootstrapCode() : null;
    },
    current: (req: any) => (req.user ? userView(req.user) : null),
    record: (actor: PortalUser | null, action: string, target = '') =>
      recordAudit(actor?.tenantId || '', actor, action, target),
    list: (actor: PortalUser | null) => usersCache.filter(u => !!actor?.tenantId && u.tenantId === actor.tenantId).map(u => ({...u})),
    setup: notRouted('setup'), login: notRouted('login'), claim: notRouted('claim'),
    logout: notRouted('logout'), invite: notRouted('invite'), deactivate: notRouted('deactivate'),
    revokeInvite: notRouted('revokeInvite'), invites: () => [], audit: () => []
  };
}

export function initPortal(prisma: PrismaClient): Promise<void> {
  prismaRef = prisma;
  if (!ready) {
    ready = (async () => {
      const [{createApp}, {openStore, defaultRealPath}, teamAuth] = await Promise.all([
        miImport('server.mjs'),
        miImport('storage.mjs'),
        miImport('team-auth.mjs')
      ]);
      const real = process.env.MI_REAL === '1';
      const dataDir = real
        ? path.dirname(defaultRealPath(process.env))
        : path.join(MI_DIR, '.data', 'portal');
      const storeFor = (tenantId: string) => {
        if (!/^[A-Za-z0-9_-]{1,64}$/.test(tenantId)) throw Object.assign(new Error('Empresa no válida.'), {statusCode: 403});
        const file = real ? `real-market-intel-${tenantId}.enc` : `${tenantId}.json`;
        return openStore({real, path: path.join(dataDir, file), env: process.env});
      };
      await refreshPortalUsers();
      const miApp = createApp({storeFor, auth: makeAuthAdapter()});
      ctx = {
        dispatch: miApp.dispatch,
        token: miApp.token,
        storeMode: real ? 'real' : 'synthetic',
        permissions: teamAuth.permissions,
        has: teamAuth.has
      };
    })().catch(err => {
      ctxError = err instanceof Error ? err : new Error(String(err));
      console.error('[Portal] Error inicializando módulo comercial:', ctxError);
    });
  }
  return ready;
}

async function ensureCtx(): Promise<PortalCtx> {
  await ready;
  if (ctxError || !ctx) {
    throw Object.assign(
      new Error(`Portal no disponible: ${ctxError?.message || 'inicializando'}`),
      {statusCode: 503}
    );
  }
  return ctx;
}

const DISPATCH_GET = new Set([
  '/api/status', '/api/companies', '/api/priority', '/api/followups',
  '/api/partners', '/api/cobros', '/api/export'
]);
const DISPATCH_POST = new Set([
  '/api/register', '/api/partners', '/api/discover/osm', '/api/import'
]);
const COMPANY_GET = /^\/api\/company\/[\w-]+$/;
const COMPANY_POST = /^\/api\/company\/[\w-]+\/(stage|contact|opportunity|followup|followup-done|draft|audit|assign|referral|referral-status)$/;

function portalTarget(req: Request): string | null {
  const m = req.method;
  const p = req.path;
  if (m === 'GET' && (p === '/portal' || p === '/portal/')) return '/';
  if (m === 'GET' && (p.startsWith('/brand/') || p === '/manifest.webmanifest' || p === '/favicon.ico')) return req.url;
  if (m === 'GET' && (DISPATCH_GET.has(p) || COMPANY_GET.test(p))) return req.url;
  if (m === 'POST' && (DISPATCH_POST.has(p) || COMPANY_POST.test(p))) return req.url;
  return null;
}

export async function portalDispatch(req: Request, res: Response, next: NextFunction): Promise<void> {
  const target = portalTarget(req);
  if (!target) return next();
  try {
    const c = await ensureCtx();
    await refreshPortalUsers();
    if (req.method !== 'GET' && String(req.headers['x-mi-token'] || '') !== c.token) {
      res.status(403).json({error: 'token inválido'});
      return;
    }
    await c.dispatch(req, res, new URL(target, 'http://127.0.0.1'));
  } catch (err) {
    next(err);
  }
}

const can = (c: PortalCtx, req: Request, perm: string) => c.has(req.user ? userView(req.user as any) : null, perm);
const fail = (res: Response, code: number, error: string) => res.status(code).json({error});

async function auditUser(action: string, req: Request, target = '') {
  recordAudit(req.user?.tenantId || '', req.user ? userView(req.user as any) : null, action, target);
}

export function registerPortalRoutes(app: Express, prisma: PrismaClient): void {
  app.get('/api/session', async (req: Request, res: Response) => {
    try {
      await ensureCtx();
      const needsSetup = (await prisma.user.count()) === 0;
      const tenant = req.user
        ? await prisma.tenant.findUnique({where: {id: req.user.tenantId}, select: {name: true, slug: true}})
        : null;
      res.json({teamMode: true, needsSetup, user: req.user ? {...userView(req.user), tenant: tenant?.name} : null});
    } catch (err: any) {
      res.status(err.statusCode || 500).json({error: err.message});
    }
  });

  app.post('/api/auth/setup', async (req: Request, res: Response) => {
    try {
      if ((await prisma.user.count()) > 0) return fail(res, 401, 'Credenciales o código de acceso inválidos.');
      const {name, username, password, code} = req.body || {};
      const expected = getBootstrapCode();
      const ok = typeof code === 'string' && code.length === expected.length &&
        timingSafeEqual(Buffer.from(digest(code)), Buffer.from(digest(expected)));
      if (!ok) return fail(res, 401, 'Credenciales o código de acceso inválidos.');
      const creds = validateCredentials(username, name, password);
      const slug = (process.env.MI_TENANT_SLUG || 'mastertech').toLowerCase();
      const tenant = await prisma.tenant.upsert({
        where: {slug},
        update: {},
        create: {name: process.env.MI_TENANT_NAME || 'MasterTech', slug}
      });
      const user = await createUserRecord(prisma, tenant.id, creds, 'ceo');
      const raw = await issueSession(prisma, user);
      res.setHeader('Set-Cookie', sessionCookieHeader(raw));
      await refreshPortalUsers();
      await auditUser('account.bootstrap', req, user.id);
      res.status(200).json({user: userView(user)});
    } catch (err: any) {
      res.status(err.statusCode || 500).json({error: err.message});
    }
  });

  app.post('/api/auth/claim', async (req: Request, res: Response) => {
    try {
      const {name, username, password, code} = req.body || {};
      const invite = await prisma.invite.findFirst({
        where: {
          hash: digest(String(code || '')),
          used: false,
          revoked: false,
          expiresAt: {gt: new Date()}
        }
      });
      if (!invite) return fail(res, 401, 'Credenciales o código de acceso inválidos.');
      const creds = validateCredentials(username, name, password);
      const user = await createUserRecord(prisma, invite.tenantId, creds, invite.role as RoleName);
      await prisma.invite.update({where: {id: invite.id}, data: {used: true}});
      const raw = await issueSession(prisma, user);
      res.setHeader('Set-Cookie', sessionCookieHeader(raw));
      await refreshPortalUsers();
      await auditUser('invite.claim', req, invite.id);
      res.status(200).json({user: userView(user)});
    } catch (err: any) {
      res.status(err.statusCode || 500).json({error: err.message});
    }
  });

  app.get('/api/team', async (req: Request, res: Response) => {
    try {
      const c = await ensureCtx();
      if (!req.user) return fail(res, 401, 'Inicie sesión.');
      const canTeam = can(c, req, 'team'), canDir = can(c, req, 'directory'), canAssign = can(c, req, 'assign');
      if (!canTeam && !canDir && !canAssign) return fail(res, 403, 'Permiso insuficiente.');
      const users = await prisma.user.findMany({
        where: {tenantId: req.user.tenantId},
        orderBy: {createdAt: 'asc'}
      });
      const payload: any = {users: users.map(userView), roles: ROLE_NAMES};
      if (canTeam) {
        const invites = await prisma.invite.findMany({
          where: {tenantId: req.user.tenantId, used: false, revoked: false, expiresAt: {gt: new Date()}},
          orderBy: {createdAt: 'asc'}
        });
        payload.invites = invites.map(i => ({id: i.id, role: i.role, expires: i.expiresAt.toISOString()}));
      }
      res.json(payload);
    } catch (err: any) {
      res.status(err.statusCode || 500).json({error: err.message});
    }
  });

  app.post('/api/team/invite', async (req: Request, res: Response) => {
    try {
      const c = await ensureCtx();
      if (!req.user) return fail(res, 401, 'Inicie sesión.');
      if (!can(c, req, 'team')) return fail(res, 403, 'Permiso o rol inválido.');
      const role = String(req.body?.role ?? '');
      if (!Object.hasOwn(ROLE_NAMES, role) || role === 'ceo') return fail(res, 403, 'Permiso o rol inválido.');
      const [userCount, inviteCount] = await Promise.all([
        prisma.user.count({where: {tenantId: req.user.tenantId}}),
        prisma.invite.count({
          where: {
            tenantId: req.user.tenantId,
            used: false,
            revoked: false,
            expiresAt: {gt: new Date()}
          }
        })
      ]);
      if (userCount >= 100 || inviteCount >= 30) return fail(res, 422, 'Límite de cuentas o invitaciones activas.');
      const code = newSecret();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const invite = await prisma.invite.create({
        data: {tenantId: req.user.tenantId, role, hash: digest(code), expiresAt}
      });
      await auditUser('invite.create', req, invite.id);
      res.status(201).json({code, role, expires: expiresAt.toISOString()});
    } catch (err: any) {
      res.status(err.statusCode || 500).json({error: err.message});
    }
  });

  app.post('/api/team/deactivate', async (req: Request, res: Response) => {
    try {
      const c = await ensureCtx();
      if (!req.user) return fail(res, 401, 'Inicie sesión.');
      const id = String(req.body?.id ?? '');
      if (!can(c, req, 'team') || req.user.id === id) return fail(res, 403, 'No puede desactivar esa cuenta.');
      const target = await prisma.user.findFirst({where: {id, tenantId: req.user.tenantId}});
      if (!target || target.role === 'ceo') return fail(res, 422, 'Usuario no encontrado');
      const updated = await prisma.user.update({where: {id: target.id}, data: {active: false}});
      await prisma.session.deleteMany({where: {userId: target.id}});
      await refreshPortalUsers();
      await auditUser('account.deactivate', req, target.id);
      res.json(userView(updated));
    } catch (err: any) {
      res.status(err.statusCode || 500).json({error: err.message});
    }
  });

  app.post('/api/team/revoke-invite', async (req: Request, res: Response) => {
    try {
      const c = await ensureCtx();
      if (!req.user) return fail(res, 401, 'Inicie sesión.');
      if (!can(c, req, 'team')) return fail(res, 403, 'Permiso insuficiente.');
      const id = String(req.body?.id ?? '');
      const invite = await prisma.invite.findFirst({
        where: {id, tenantId: req.user.tenantId, used: false, revoked: false}
      });
      if (!invite) return fail(res, 422, 'Invitación no disponible.');
      await prisma.invite.update({where: {id: invite.id}, data: {revoked: true}});
      await auditUser('invite.revoke', req, invite.id);
      res.json({ok: true});
    } catch (err: any) {
      res.status(err.statusCode || 500).json({error: err.message});
    }
  });

  app.get('/api/audit', async (req: Request, res: Response) => {
    try {
      const c = await ensureCtx();
      if (!req.user) return fail(res, 401, 'Inicie sesión.');
      if (!can(c, req, 'audit')) return fail(res, 403, 'Permiso insuficiente.');
      const entries = await prisma.auditLog.findMany({
        where: {tenantId: req.user.tenantId},
        orderBy: {createdAt: 'desc'},
        take: 200
      });
      res.json(entries.map(e => ({
        at: e.createdAt.toISOString(),
        actorId: e.actorId,
        actor: e.actor,
        action: e.action,
        target: e.target
      })));
    } catch (err: any) {
      res.status(err.statusCode || 500).json({error: err.message});
    }
  });
}
