// Crea las empresas de prueba del portal y su CEO. No borra nada y no cambia cuentas que ya existen.
// Las contraseñas se leen del entorno; no se guardan en el repositorio:
//   SEED_PASSWORD_MASTERTECH, SEED_PASSWORD_GRAN_ROYAL, SEED_PASSWORD_RESONANCE (mínimo 14 caracteres)
import {PrismaClient} from '@prisma/client';
import {createUserRecord, validateCredentials} from '../src/auth';

const TENANTS = [
  {slug: 'mastertech', name: 'MasterTech', username: 'ceo-mastertech', person: 'CEO MasterTech', env: 'SEED_PASSWORD_MASTERTECH'},
  {slug: 'gran-royal', name: 'Gran Royal', username: 'ceo-gran-royal', person: 'CEO Gran Royal', env: 'SEED_PASSWORD_GRAN_ROYAL'},
  {slug: 'resonance', name: 'Resonance', username: 'ceo-resonance', person: 'CEO Resonance', env: 'SEED_PASSWORD_RESONANCE'}
];

async function main() {
  const missing = TENANTS.filter(t => !process.env[t.env]).map(t => t.env);
  if (missing.length) {
    console.error('Defina estas variables de entorno antes de ejecutar el script: ' + missing.join(', '));
    process.exit(1);
  }
  const prisma = new PrismaClient();
  try {
    for (const t of TENANTS) {
      const creds = validateCredentials(t.username, t.person, process.env[t.env]);
      const tenant = await prisma.tenant.upsert({where: {slug: t.slug}, update: {}, create: {name: t.name, slug: t.slug}});
      const existing = await prisma.user.findUnique({where: {tenantId_username: {tenantId: tenant.id, username: creds.username}}});
      if (existing) {
        console.log(`${t.slug}: la cuenta ${creds.username} ya existe; no se modifica.`);
        continue;
      }
      await createUserRecord(prisma, tenant.id, creds, 'ceo');
      console.log(`${t.slug}: cuenta ${creds.username} creada.`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(err => {
  console.error(err.message);
  process.exit(1);
});
