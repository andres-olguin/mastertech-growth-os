import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {PrismaClient} from '@prisma/client';
import {attachUser, createUserRecord, issueSession, loginUser, sessionCookieHeader} from '../src/auth';

const ROOT = path.resolve(__dirname, '../../..');
const PASSWORD = 'clave-segura-2026';
const req = (ip: string) => ({ip, headers: {}} as any);

let dir = '';
let prisma: PrismaClient;
let mastertechId = '';
let granRoyalId = '';
let resonanceId = '';

before(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'mt-login-'));
  const schema = path.join(dir, 'schema.prisma');
  writeFileSync(schema, readFileSync(path.join(ROOT, 'packages/database/prisma/schema.prisma'), 'utf8'));
  execFileSync(path.join(ROOT, 'node_modules/.bin/prisma'), ['db', 'push', '--schema', schema, '--skip-generate'], {stdio: 'ignore'});
  prisma = new PrismaClient({datasources: {db: {url: 'file:' + path.join(dir, 'dev.db')}}});

  const mastertech = await prisma.tenant.create({data: {name: 'MasterTech', slug: 'mastertech'}});
  const granRoyal = await prisma.tenant.create({data: {name: 'Gran Royal', slug: 'gran-royal'}});
  const resonance = await prisma.tenant.create({data: {name: 'Resonance', slug: 'resonance'}});
  mastertechId = mastertech.id;
  granRoyalId = granRoyal.id;
  resonanceId = resonance.id;

  // El mismo nombre de usuario existe en dos empresas: el acceso debe depender de la empresa elegida.
  await createUserRecord(prisma, mastertechId, {username: 'gerencia', name: 'Gerencia MasterTech', password: PASSWORD}, 'ceo');
  await createUserRecord(prisma, granRoyalId, {username: 'gerencia', name: 'Gerencia Gran Royal', password: PASSWORD}, 'ceo');
  await createUserRecord(prisma, resonanceId, {username: 'ceo-resonance', name: 'CEO Resonance', password: PASSWORD}, 'ceo');
});

after(async () => {
  await prisma.$disconnect();
  rmSync(dir, {recursive: true, force: true});
});

test('el acceso exige indicar la empresa', async () => {
  await assert.rejects(
    loginUser(prisma, req('ip-sin-empresa'), {username: 'gerencia', password: PASSWORD}),
    (err: any) => err.statusCode === 400 && /empresa/.test(err.message)
  );
});

test('con el mismo usuario en dos empresas, cada empresa entra a su propia cuenta', async () => {
  const mt = await loginUser(prisma, req('ip-mt'), {tenant: 'mastertech', username: 'gerencia', password: PASSWORD});
  const gr = await loginUser(prisma, req('ip-gr'), {tenant: 'gran-royal', username: 'gerencia', password: PASSWORD});
  assert.equal(mt.tenantId, mastertechId);
  assert.equal(gr.tenantId, granRoyalId);
  assert.notEqual(mt.id, gr.id);
});

test('una cuenta no entra por una empresa ajena', async () => {
  await assert.rejects(
    loginUser(prisma, req('ip-ajena'), {tenant: 'mastertech', username: 'ceo-resonance', password: PASSWORD}),
    (err: any) => err.statusCode === 401
  );
  await assert.rejects(
    loginUser(prisma, req('ip-empresa-inexistente'), {tenant: 'otra-empresa', username: 'gerencia', password: PASSWORD}),
    (err: any) => err.statusCode === 401
  );
});

test('contraseña incorrecta y cuenta desactivada no permiten entrar', async () => {
  await assert.rejects(
    loginUser(prisma, req('ip-clave'), {tenant: 'resonance', username: 'ceo-resonance', password: 'otra-clave-larga'}),
    (err: any) => err.statusCode === 401
  );
  await prisma.user.update({where: {id: (await prisma.user.findFirstOrThrow({where: {tenantId: resonanceId}})).id}, data: {active: false}});
  await assert.rejects(
    loginUser(prisma, req('ip-desactivada'), {tenant: 'resonance', username: 'ceo-resonance', password: PASSWORD}),
    (err: any) => err.statusCode === 401
  );
  await prisma.user.updateMany({where: {tenantId: resonanceId}, data: {active: true}});
});

test('la cookie de sesión es HttpOnly, Secure y SameSite=Strict', () => {
  const cookie = sessionCookieHeader('token-de-prueba');
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Max-Age=28800/);
});

const HOUR = 60 * 60 * 1000;

async function useSession(raw: string) {
  const r: any = {headers: {cookie: 'growthos_session=' + raw}};
  await new Promise<void>((resolve, reject) => attachUser(prisma)(r, {} as any, (err?: any) => (err ? reject(err) : resolve())));
  return r.user;
}

test('una sesión inactiva por 2 horas se cierra', async () => {
  const user = await prisma.user.findFirstOrThrow({where: {tenantId: mastertechId, username: 'gerencia'}});
  const raw = await issueSession(prisma, user);
  const row = await prisma.session.findFirstOrThrow({where: {tokenHash: {not: ''}, userId: user.id}, orderBy: {createdAt: 'desc'}});
  await prisma.session.update({where: {id: row.id}, data: {expiresAt: new Date(Date.now() - 60_000)}});
  assert.equal(await useSession(raw), undefined);
});

test('cada uso renueva la sesión hasta 2 horas más', async () => {
  const user = await prisma.user.findFirstOrThrow({where: {tenantId: granRoyalId, username: 'gerencia'}});
  const raw = await issueSession(prisma, user);
  assert.equal((await useSession(raw))?.tenantId, granRoyalId);
  const row = await prisma.session.findFirstOrThrow({where: {userId: user.id}, orderBy: {createdAt: 'desc'}});
  const left = row.expiresAt.getTime() - Date.now();
  assert.ok(left > 2 * HOUR - 60_000 && left <= 2 * HOUR, `expira en ${left} ms`);
});

test('ninguna sesión dura más de 8 horas desde su inicio, aunque tenga actividad', async () => {
  const user = await prisma.user.findFirstOrThrow({where: {tenantId: resonanceId}});
  const raw = await issueSession(prisma, user);
  const row = await prisma.session.findFirstOrThrow({where: {userId: user.id}, orderBy: {createdAt: 'desc'}});
  await prisma.session.update({where: {id: row.id}, data: {createdAt: new Date(Date.now() - 8 * HOUR - 60_000), expiresAt: new Date(Date.now() + HOUR)}});
  assert.equal(await useSession(raw), undefined);
});
