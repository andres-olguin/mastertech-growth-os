import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import type {AddressInfo} from 'node:net';
import express from 'express';
import type {Server} from 'node:http';
import {PrismaClient} from '@prisma/client';
import {attachUser, createUserRecord, issueSession} from '../src/auth';
import {initPortal, registerPortalRoutes} from '../src/portal';

const ROOT = path.resolve(__dirname, '../../..');
const PASSWORD = 'clave-segura-2026';

let dir = '';
let prisma: PrismaClient;
let server: Server;
let base = '';
const ids: Record<string, string> = {};
const tid = (slug: string): string => ids[slug] ?? '';
const users: Record<string, any> = {};

before(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'mt-portal-'));
  const schema = path.join(dir, 'schema.prisma');
  writeFileSync(schema, readFileSync(path.join(ROOT, 'packages/database/prisma/schema.prisma'), 'utf8'));
  execFileSync(path.join(ROOT, 'node_modules/.bin/prisma'), ['db', 'push', '--schema', schema, '--skip-generate'], {stdio: 'ignore'});
  prisma = new PrismaClient({datasources: {db: {url: 'file:' + path.join(dir, 'dev.db')}}});

  for (const slug of ['mastertech', 'gran-royal', 'resonance']) {
    const t = await prisma.tenant.create({data: {name: slug, slug}});
    ids[slug] = t.id;
    users[slug] = await createUserRecord(prisma, t.id, {username: `ceo-${slug}`, name: `CEO ${slug}`, password: PASSWORD}, 'ceo');
  }
  users.vendedor = await createUserRecord(prisma, tid('mastertech'), {username: 'vendedor-mastertech', name: 'Vendedor', password: PASSWORD}, 'seller');

  await initPortal(prisma);
  const app = express();
  app.use(express.json());
  app.use(attachUser(prisma));
  registerPortalRoutes(app, prisma);
  server = await new Promise<Server>(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  await new Promise(resolve => server.close(resolve));
  await prisma.$disconnect();
  rmSync(dir, {recursive: true, force: true});
});

const cookieOf = async (user: any) => 'growthos_session=' + (await issueSession(prisma, user));
const call = async (cookie: string | null, method: string, path: string, body?: unknown) => {
  const init: RequestInit = {method, headers: {...(cookie ? {cookie} : {}), ...(body !== undefined ? {'content-type': 'application/json'} : {})}};
  if (body !== undefined) init.body = JSON.stringify(body);
  const r = await fetch(base + path, init);
  return {status: r.status, json: await r.json().catch(() => null)};
};

test('cada empresa ve solo su propio equipo', async () => {
  const mt = await call(await cookieOf(users['mastertech']), 'GET', '/api/team');
  const gr = await call(await cookieOf(users['gran-royal']), 'GET', '/api/team');
  assert.equal(mt.status, 200);
  assert.deepEqual(mt.json.users.map((u: any) => u.username).sort(), ['ceo-mastertech', 'vendedor-mastertech']);
  assert.deepEqual(gr.json.users.map((u: any) => u.username), ['ceo-gran-royal']);
});

test('una invitación de una empresa no aparece ni se puede revocar desde otra', async () => {
  const mtCookie = await cookieOf(users['mastertech']);
  const grCookie = await cookieOf(users['gran-royal']);
  const created = await call(mtCookie, 'POST', '/api/team/invite', {role: 'seller'});
  assert.equal(created.status, 201);
  const invite = await prisma.invite.findFirstOrThrow({where: {tenantId: tid('mastertech'), used: false, revoked: false}});

  const grTeam = await call(grCookie, 'GET', '/api/team');
  assert.ok(!(grTeam.json.invites || []).some((i: any) => i.id === invite.id));

  const revoke = await call(grCookie, 'POST', '/api/team/revoke-invite', {id: invite.id});
  assert.equal(revoke.status, 422);
  assert.equal((await prisma.invite.findUniqueOrThrow({where: {id: invite.id}})).revoked, false);
});

test('el código de invitación crea la cuenta en la empresa que invitó', async () => {
  const code = (await call(await cookieOf(users['mastertech']), 'POST', '/api/team/invite', {role: 'reader'})).json.code;
  const claim = await call(null, 'POST', '/api/auth/claim', {code, name: 'Nuevo MT', username: 'nuevo-mt', password: PASSWORD});
  assert.equal(claim.status, 200);
  const created = await prisma.user.findFirstOrThrow({where: {username: 'nuevo-mt'}});
  assert.equal(created.tenantId, tid('mastertech'));

  const grTeam = await call(await cookieOf(users['gran-royal']), 'GET', '/api/team');
  assert.ok(!grTeam.json.users.some((u: any) => u.username === 'nuevo-mt'));
  // Un código usado no sirve otra vez.
  assert.equal((await call(null, 'POST', '/api/auth/claim', {code, name: 'Otro', username: 'otro-mt', password: PASSWORD})).status, 401);
});

test('una empresa no puede desactivar a personas de otra', async () => {
  const grCookie = await cookieOf(users['gran-royal']);
  const r = await call(grCookie, 'POST', '/api/team/deactivate', {id: users.vendedor.id});
  assert.equal(r.status, 422);
  assert.equal((await prisma.user.findUniqueOrThrow({where: {id: users.vendedor.id}})).active, true);
});

test('un vendedor no puede invitar a nadie', async () => {
  const r = await call(await cookieOf(users.vendedor), 'POST', '/api/team/invite', {role: 'reader'});
  assert.equal(r.status, 403);
});

test('la auditoría de cada empresa solo muestra sus propias acciones', async () => {
  const mtCookie = await cookieOf(users['mastertech']);
  const grCookie = await cookieOf(users['gran-royal']);
  const mtInvite = await prisma.invite.findFirstOrThrow({where: {tenantId: tid('mastertech')}, orderBy: {createdAt: 'asc'}});
  const mtAudit = await call(mtCookie, 'GET', '/api/audit');
  const grAudit = await call(grCookie, 'GET', '/api/audit');
  assert.equal(mtAudit.status, 200);
  assert.equal(grAudit.status, 200);
  assert.ok(mtAudit.json.some((e: any) => e.target === mtInvite.id), 'la empresa ve su propia auditoría');
  assert.ok(!grAudit.json.some((e: any) => e.target === mtInvite.id), 'otra empresa no ve la auditoría ajena');
  assert.ok(!grAudit.json.some((e: any) => e.actor === 'ceo-mastertech'));
});

test('Gran Royal y Resonance solo ven a su propio CEO en el equipo', async () => {
  const gr = await call(await cookieOf(users['gran-royal']), 'GET', '/api/team');
  const rs = await call(await cookieOf(users['resonance']), 'GET', '/api/team');
  assert.deepEqual(gr.json.users.map((u: any) => u.username), ['ceo-gran-royal']);
  assert.deepEqual(rs.json.users.map((u: any) => u.username), ['ceo-resonance']);
});
