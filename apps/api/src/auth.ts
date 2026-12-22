// Autenticación y autorización de la API, multi-tenant.
// Modelo de roles/permisos alineado a experiments/market-intelligence/team-auth.mjs.
// Contraseñas: scrypt (node:crypto). Sesiones: cookie opaca HttpOnly; en DB solo el digest SHA-256.
import {createHash, randomBytes, scryptSync, timingSafeEqual} from 'crypto';
import {PrismaClient, User} from '@prisma/client';
import {NextFunction, Request, Response} from 'express';

export const ROLE_NAMES = {
  ceo: 'Dirección general',
  coo: 'Operaciones',
  hr: 'Recursos humanos',
  seller: 'Comercial',
  reader: 'Lector'
} as const;

export type RoleName = keyof typeof ROLE_NAMES;
export const ROLES = Object.keys(ROLE_NAMES) as RoleName[];

// Permisos por rol (el '*' del ceo lo resuelve has())
const ROLE_PERMISSIONS: Record<RoleName, string[]> = {
  ceo: ['*'],
  coo: [
    'tenants:read', 'offers:read', 'offers:manage',
    'campaigns:read', 'leads:read', 'leads:manage', 'leads:assign',
    'prospect:run', 'content:generate', 'autopilot:manage', 'users:read'
  ],
  hr: ['users:read'],
  seller: ['offers:read', 'campaigns:read', 'leads:read', 'leads:update-own', 'content:generate'],
  reader: ['offers:read', 'campaigns:read', 'leads:read']
};

export interface AuthUser {
  id: string;
  tenantId: string;
  username: string;
  name: string;
  role: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const COOKIE = 'growthos_session';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // duración máxima desde el inicio de sesión, igual que team-auth
const SESSION_IDLE_MS = 2 * 60 * 60 * 1000; // se cierra tras 2 horas sin actividad
const MAX_LOGIN_ATTEMPTS = 10;
const LOGIN_WINDOW_MS = 60_000;
const INVALID_CREDENTIALS = 'Credenciales inválidas.';
const MAX_PASSWORD_LENGTH = 128;
const MIN_PASSWORD_LENGTH = 14;
const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,39}$/;

export const digest = (s: string) => createHash('sha256').update(s).digest('hex');
export const newSecret = () => randomBytes(32).toString('base64url');
const hashPass = (password: string, salt: string) =>
  scryptSync(password, Buffer.from(salt, 'hex'), 32, {
    N: 2 ** 15,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024
  }).toString('hex');
const safeEq = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// Rate limit en memoria por IP+usuario (mismo enfoque que team-auth: ventana de 1 minuto)
const loginAttempts = new Map<string, number[]>();

function checkLoginRateLimit(key: string) {
  const now = Date.now();
  const attempts = (loginAttempts.get(key) || []).filter(t => now - t < LOGIN_WINDOW_MS);
  if (attempts.length >= MAX_LOGIN_ATTEMPTS) {
    throw Object.assign(new Error('Demasiados intentos. Espere un minuto.'), {statusCode: 429});
  }
  attempts.push(now);
  loginAttempts.set(key, attempts);
}

function readCookie(req: Request): string {
  const header = String(req.headers.cookie || '');
  const pair = header.split(';').map(x => x.trim()).find(x => x.startsWith(COOKIE + '='));
  return pair ? pair.slice(COOKIE.length + 1) : '';
}

// Secure: la cookie solo viaja por HTTPS (en localhost los navegadores la aceptan igualmente).
export function sessionCookieHeader(rawToken: string): string {
  return `${COOKIE}=${rawToken}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_MS / 1000}`;
}

export function clearSessionCookieHeader(): string {
  return `${COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`;
}

export const permissionsOf = (role: string): string[] => [
  ...(ROLE_PERMISSIONS[role as RoleName] || [])
];

export const has = (user: AuthUser | null | undefined, perm: string): boolean => {
  if (!user) return false;
  const perms = permissionsOf(user.role);
  return perms.includes('*') || perms.includes(perm);
};

export const publicUserView = (u: User) => ({
  id: u.id,
  tenantId: u.tenantId,
  username: u.username,
  name: u.name,
  role: u.role,
  roleLabel: ROLE_NAMES[u.role as RoleName] || u.role,
  active: u.active
});

export function validateCredentials(username: unknown, name: unknown, password: unknown) {
  const cleanUsername = String(username ?? '').trim().toLowerCase();
  const cleanName = String(name ?? '').trim();
  if (!USERNAME_PATTERN.test(cleanUsername) || !cleanName || cleanName.length > 80) {
    throw Object.assign(
      new Error('Usuario de 3–40 caracteres (letras, números, . _ -) y nombre de máximo 80.'),
      {statusCode: 400}
    );
  }
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    throw Object.assign(new Error(`La contraseña debe contener entre ${MIN_PASSWORD_LENGTH} y ${MAX_PASSWORD_LENGTH} caracteres.`), {
      statusCode: 400
    });
  }
  return {username: cleanUsername, name: cleanName, password};
}

export async function createUserRecord(
  prisma: PrismaClient,
  tenantId: string,
  input: { username: string; name: string; password: string },
  role: RoleName
) {
  const existing = await prisma.user.findUnique({
    where: {tenantId_username: {tenantId, username: input.username}}
  });
  if (existing) {
    throw Object.assign(new Error('No se pudo crear la cuenta: el usuario ya existe en esta empresa.'), {statusCode: 409});
  }
  const salt = randomBytes(16).toString('hex');
  return prisma.user.create({
    data: {
      tenantId,
      username: input.username,
      name: input.name,
      role,
      active: true,
      salt,
      passwordHash: hashPass(input.password, salt)
    }
  });
}

export async function issueSession(prisma: PrismaClient, user: User): Promise<string> {
  // Limpieza perezosa de sesiones vencidas
  await prisma.session.deleteMany({where: {expiresAt: {lt: new Date()}}});
  const raw = newSecret();
  await prisma.session.create({
    data: {
      tokenHash: digest(raw),
      userId: user.id,
      expiresAt: new Date(Date.now() + SESSION_IDLE_MS)
    }
  });
  return raw;
}

// Cada uso renueva la sesión por 2 horas, sin pasar de 8 horas desde su inicio.
const renewedExpiry = (createdAt: Date) =>
  new Date(Math.min(Date.now() + SESSION_IDLE_MS, createdAt.getTime() + SESSION_TTL_MS));

export async function destroySession(prisma: PrismaClient, req: Request): Promise<void> {
  const raw = readCookie(req);
  if (!raw) return;
  await prisma.session.deleteMany({where: {tokenHash: digest(raw)}});
}

export async function loginUser(prisma: PrismaClient, req: Request, input: {
  tenant?: unknown;
  username?: unknown;
  password?: unknown
}): Promise<User> {
  const username = String(input.username ?? '').trim().toLowerCase();
  const password = typeof input.password === 'string' && input.password.length <= MAX_PASSWORD_LENGTH ? input.password : '';
  checkLoginRateLimit(`${req.ip}|${username}`);

  const tenantSlug = String(input.tenant ?? '').trim().toLowerCase();
  if (!tenantSlug) {
    throw Object.assign(new Error('Indique la empresa.'), {statusCode: 400});
  }
  const user = await prisma.user.findFirst({
    where: {
      username,
      active: true,
      tenant: {slug: tenantSlug}
    }
  });

  // Hash dummy para igualar tiempos cuando el usuario no existe (evita enumeración)
  const dummySalt = 'a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3';
  const computed = hashPass(password, user?.salt || dummySalt);
  if (!user || !safeEq(computed, user.passwordHash)) {
    throw Object.assign(new Error(INVALID_CREDENTIALS), {statusCode: 401});
  }
  return user;
}

// Resuelve el usuario de la sesión (cookie) y lo adjunta a req.user
export function attachUser(prisma: PrismaClient) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const raw = readCookie(req);
      if (!raw) return next();
      const session = await prisma.session.findUnique({
        where: {tokenHash: digest(raw)},
        include: {user: true}
      });
      const absoluteExpired = !!session && session.createdAt.getTime() + SESSION_TTL_MS <= Date.now();
      if (!session || absoluteExpired || session.expiresAt <= new Date() || !session.user.active) {
        if (session) await prisma.session.delete({where: {id: session.id}}).catch(() => {
        });
        return next();
      }
      await prisma.session.update({where: {id: session.id}, data: {expiresAt: renewedExpiry(session.createdAt)}});
      const {user} = session;
      req.user = {id: user.id, tenantId: user.tenantId, username: user.username, name: user.name, role: user.role};
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({error: 'Autenticación requerida.'});
  next();
}

export function requirePerm(perm: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({error: 'Autenticación requerida.'});
    if (!has(req.user, perm)) return res.status(403).json({error: 'Permiso insuficiente.', required: perm});
    next();
  };
}

// Resuelve :tenantId (id o slug) y verifica que pertenezca al tenant del usuario autenticado.
// Devuelve null y responde 403/404 si hay intento de acceso cruzado entre empresas.
export async function resolveOwnTenant(prisma: PrismaClient, req: Request, res: Response): Promise<{
  id: string;
  slug: string
} | null> {
  const param = String(req.params.tenantId || '');
  const tenant =
    (await prisma.tenant.findUnique({where: {id: param}})) ||
    (await prisma.tenant.findUnique({where: {slug: param}}));

  if (!tenant || tenant.id !== req.user!.tenantId) {
    res.status(403).json({error: 'Acceso denegado: el recurso pertenece a otra empresa.'});
    return null;
  }
  return {id: tenant.id, slug: tenant.slug};
}

// Código de bootstrap de la primera cuenta (una sola vez, mientras no haya usuarios).
// Prioriza MT_BOOTSTRAP_CODE; si no está definido, genera uno y lo imprime una sola vez.
let generatedBootstrapCode: string | null = null;

export function getBootstrapCode(): string {
  if (process.env.MT_BOOTSTRAP_CODE) return process.env.MT_BOOTSTRAP_CODE;
  if (!generatedBootstrapCode) {
    generatedBootstrapCode = newSecret();
    console.log(`[MasterTech Growth OS] Código de bootstrap inicial (guardar, no se repite): ${generatedBootstrapCode}`);
  }
  return generatedBootstrapCode;
}
