import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import { dispatchCampaignGeneration } from './dispatcher';
import { calculateLeadScore, ScoringCriteria } from './scoring';
import { addSSEClient, broadcastEvent } from './events';
import { scrapeLocalProspects } from './scraper';
import { generateOrganicCampaigns } from './contentEngine';
import { startAutopilot, stopAutopilot, getAutopilotStatus, autopilotAllowed } from './autopilot';
import {
  attachUser, requireAuth, requirePerm, resolveOwnTenant, has,
  loginUser, issueSession, destroySession,
  sessionCookieHeader, clearSessionCookieHeader,
  validateCredentials, createUserRecord, publicUserView, permissionsOf,
  getBootstrapCode, ROLES, ROLE_NAMES, RoleName
} from './auth';
import { initPortal, portalDispatch, registerPortalRoutes, refreshPortalUsers } from './portal';

dotenv.config();

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 4000;

initPortal(prisma);

// CORS: por defecto solo mismo origen. Define MT_CORS_ORIGINS (lista separada por comas) para frontends externos.
const corsOrigins = (process.env.MT_CORS_ORIGINS || '').split(',').map(o => o.trim()).filter(Boolean);
app.use(cors({ origin: corsOrigins.length ? corsOrigins : false, credentials: true }));

// Resuelve req.user desde la cookie de sesión en cada request
app.use(attachUser(prisma));

app.use(portalDispatch);

app.use(express.json());

// Archivos estáticos
app.use(express.static(path.join(process.cwd(), 'apps/web')));

// Dashboard principal
app.get('/', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.sendFile(path.join(process.cwd(), 'apps/web/index.html'));
});

// Landing general de cotizaciones VIP
app.get('/cotizar/gran-royal', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.sendFile(path.join(process.cwd(), 'apps/web/cotizar.html'));
});

// Landing express Fiestas Patrias 2026
app.get('/fiestas-patrias', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.sendFile(path.join(process.cwd(), 'apps/web/cotizar-18.html'));
});

// Control manual del Autopilot (Start / Stop)
app.get('/api/autopilot/status', requireAuth, (req: Request, res: Response) => {
  res.json({ active: getAutopilotStatus() });
});

app.post('/api/autopilot/start', requirePerm('autopilot:manage'), (req: Request, res: Response) => {
  if (!autopilotAllowed()) {
    return res.status(423).json({error: 'Autopilot desactivado por configuración (AUTOPILOT_ENABLED).', active: false});
  }
  startAutopilot(2); // 2 minutos por ciclo para máxima actividad
  res.json({ message: 'Autopilot encendido', active: true });
});

app.post('/api/autopilot/stop', requirePerm('autopilot:manage'), (req: Request, res: Response) => {
  stopAutopilot();
  res.json({ message: 'Autopilot pausado', active: false });
});

// Healthcheck
app.get('/health', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.json({ status: 'ok', service: 'MasterTech Growth OS - Core API', timestamp: new Date() });
});

// Stream SSE — requiere sesión; cada cliente solo recibe eventos de su propia empresa
app.get('/api/events', requireAuth, (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  addSSEClient(res, req.user!.tenantId);
  res.write(`data: ${JSON.stringify({ type: 'CONNECTED', message: 'Conectado a Growth OS Live Stream' })}\n\n`);
});

// ---------- Autenticación y equipo ----------

// Bootstrap inicial: crea el primer tenant + cuenta ceo. Solo funciona mientras no existan usuarios.
// El código viene de MT_BOOTSTRAP_CODE o se imprime una sola vez en consola al arrancar.
app.post('/api/auth/bootstrap', async (req: Request, res: Response) => {
  try {
    if (await prisma.user.count() > 0) {
      return res.status(409).json({ error: 'El bootstrap inicial ya fue utilizado.' });
    }
    const { code, tenantName, tenantSlug, username, name, password } = req.body || {};
    if (typeof code !== 'string' || code !== getBootstrapCode()) {
      return res.status(401).json({ error: 'Código de bootstrap inválido.' });
    }
    if (!tenantName || !tenantSlug) {
      return res.status(400).json({ error: 'tenantName y tenantSlug son requeridos.' });
    }
    const creds = validateCredentials(username, name, password);
    const tenant = await prisma.tenant.create({
      data: { name: String(tenantName).trim(), slug: String(tenantSlug).trim().toLowerCase() }
    });
    const user = await createUserRecord(prisma, tenant.id, creds, 'ceo');
    const raw = await issueSession(prisma, user);
    res.setHeader('Set-Cookie', sessionCookieHeader(raw));
    await refreshPortalUsers();
    res.status(201).json({ message: 'Cuenta inicial creada.', tenant, user: publicUserView(user) });
  } catch (err: any) {
    res.status(err.statusCode || 500).json({ error: err.statusCode ? err.message : 'Error en bootstrap', details: err.statusCode ? undefined : err.message });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const user = await loginUser(prisma, req, req.body || {});
    const raw = await issueSession(prisma, user);
    res.setHeader('Set-Cookie', sessionCookieHeader(raw));
    res.json({ message: 'Sesión iniciada.', user: publicUserView(user), permissions: permissionsOf(user.role) });
  } catch (err: any) {
    res.status(err.statusCode || 500).json({ error: err.statusCode ? err.message : 'Error en login', details: err.statusCode ? undefined : err.message });
  }
});

app.post('/api/auth/logout', async (req: Request, res: Response) => {
  await destroySession(prisma, req);
  res.setHeader('Set-Cookie', clearSessionCookieHeader());
  res.json({ message: 'Sesión cerrada.' });
});

app.get('/api/auth/me', requireAuth, (req: Request, res: Response) => {
  res.json({
    user: req.user,
    roleLabel: ROLE_NAMES[req.user!.role as RoleName] || req.user!.role,
    permissions: permissionsOf(req.user!.role)
  });
});

// Usuarios de la propia empresa
app.get('/api/auth/users', requirePerm('users:read'), async (req: Request, res: Response) => {
  const users = await prisma.user.findMany({
    where: { tenantId: req.user!.tenantId },
    orderBy: { createdAt: 'asc' }
  });
  res.json({ total: users.length, users: users.map(publicUserView) });
});

app.post('/api/auth/users', requirePerm('users:manage'), async (req: Request, res: Response) => {
  try {
    const { username, name, password, role } = req.body || {};
    const roleStr = String(role ?? '');
    if (!(ROLES as string[]).includes(roleStr)) {
      return res.status(400).json({ error: `Rol inválido. Válidos: ${ROLES.join(', ')}` });
    }
    if (roleStr === 'ceo' && req.user!.role !== 'ceo') {
      return res.status(403).json({ error: 'Solo Dirección puede crear cuentas con rol ceo.' });
    }
    const creds = validateCredentials(username, name, password);
    const user = await createUserRecord(prisma, req.user!.tenantId, creds, roleStr as RoleName);
    broadcastEvent('user_created', publicUserView(user), req.user!.tenantId);
    await refreshPortalUsers();
    res.status(201).json({ message: 'Usuario creado.', user: publicUserView(user) });
  } catch (err: any) {
    res.status(err.statusCode || 500).json({ error: err.statusCode ? err.message : 'Error creando usuario', details: err.statusCode ? undefined : err.message });
  }
});

app.post('/api/auth/users/:id/deactivate', requirePerm('users:manage'), async (req: Request, res: Response) => {
  try {
    const target = await prisma.user.findFirst({
      where: { id: String(req.params.id), tenantId: req.user!.tenantId }
    });
    if (!target) return res.status(404).json({ error: 'Usuario no encontrado.' });
    if (target.id === req.user!.id) return res.status(403).json({ error: 'No puedes desactivar tu propia cuenta.' });
    if (target.role === 'ceo' && req.user!.role !== 'ceo') {
      return res.status(403).json({ error: 'Solo Dirección puede desactivar cuentas ceo.' });
    }
    const updated = await prisma.user.update({ where: { id: target.id }, data: { active: false } });
    await prisma.session.deleteMany({ where: { userId: target.id } });
    await refreshPortalUsers();
    res.json({ message: 'Usuario desactivado y sesiones revocadas.', user: publicUserView(updated) });
  } catch (err: any) {
    res.status(err.statusCode || 500).json({ error: err.statusCode ? err.message : 'Error desactivando usuario', details: err.statusCode ? undefined : err.message });
  }
});

registerPortalRoutes(app, prisma);

// Tenants — cada usuario solo ve su propia empresa
app.get('/api/tenants', requireAuth, async (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  try {
    const tenant = await prisma.tenant.findUnique({ where: { id: req.user!.tenantId } });
    res.json({ total: tenant ? 1 : 0, tenants: tenant ? [tenant] : [] });
  } catch (err: any) {
    res.status(500).json({ error: 'Error obteniendo tenants', details: err.message });
  }
});

app.post('/api/tenants', requirePerm('tenants:manage'), async (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const { name, slug } = req.body;
  if (!name || !slug) return res.status(400).json({ error: 'name y slug son requeridos.' });

  try {
    const tenant = await prisma.tenant.create({
      data: { name: String(name).trim(), slug: String(slug).trim().toLowerCase() }
    });
    broadcastEvent('tenant_created', tenant, req.user!.tenantId);
    res.status(201).json({ message: 'Tenant registrado exitosamente', tenant });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al registrar tenant', details: err.message });
  }
});

// Ingesta de Ofertas
app.post('/api/tenants/:tenantId/offers', requirePerm('offers:manage'), async (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const { title, targetCity, price, audience, objective } = req.body;

  if (!title || !targetCity || !audience || !objective) {
    return res.status(400).json({ error: 'title, targetCity, audience y objective son requeridos.' });
  }

  try {
    const targetTenant = await resolveOwnTenant(prisma, req, res);
    if (!targetTenant) return;

    const offer = await prisma.offer.create({
      data: {
        tenantId: targetTenant.id,
        title,
        targetCity,
        price: price ? parseFloat(price) : null,
        audience,
        objective
      }
    });

    broadcastEvent('offer_created', offer, targetTenant.id);

    await dispatchCampaignGeneration({
      tenantId: offer.tenantId,
      offerId: offer.id,
      title: offer.title,
      targetCity: offer.targetCity,
      audience: offer.audience,
      objective: offer.objective
    });

    res.status(202).json({
      message: 'Oferta registrada. Generación de campañas despachada en segundo plano.',
      offer
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error procesando oferta', details: err.message });
  }
});

// Campañas
app.get('/api/tenants/:tenantId/campaigns', requirePerm('campaigns:read'), async (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  try {
    const targetTenant = await resolveOwnTenant(prisma, req, res);
    if (!targetTenant) return;

    const campaigns = await prisma.campaign.findMany({
      where: { tenantId: targetTenant.id },
      include: { offer: true },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ tenantId: targetTenant.id, total: campaigns.length, campaigns });
  } catch (err: any) {
    res.status(500).json({ error: 'Error obteniendo campañas', details: err.message });
  }
});

// Leads
app.post('/api/tenants/:tenantId/leads', requirePerm('leads:manage'), async (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const {
    companyName,
    contactEmail,
    city,
    industry,
    budget,
    campaignId,
    criteria
  } = req.body;

  if (!companyName || !contactEmail || !city || !industry) {
    return res.status(400).json({ error: 'companyName, contactEmail, city e industry son requeridos.' });
  }

  try {
    const targetTenant = await resolveOwnTenant(prisma, req, res);
    if (!targetTenant) return;

    const scoringInput: ScoringCriteria = {
      industryMatch: !!criteria?.industryMatch,
      locationMatch: !!criteria?.locationMatch,
      needDetected: !!criteria?.needDetected,
      budgetQualified: !!criteria?.budgetQualified,
      priorEngagement: !!criteria?.priorEngagement,
      favorableTiming: !!criteria?.favorableTiming
    };

    const { score, priority } = calculateLeadScore(scoringInput);

    const lead = await prisma.lead.create({
      data: {
        tenant: { connect: { id: targetTenant.id } },
        companyName,
        contactEmail,
        city,
        industry,
        budget: budget ? parseFloat(budget) : null,
        score,
        priority,
        status: score >= 70 ? 'QUALIFIED' : 'DETECTED'
      }
    });

    broadcastEvent('lead_qualified', lead, targetTenant.id);

    res.status(201).json({
      message: 'Lead procesado por Opportunity Engine y calificado exitosamente',
      lead
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al procesar lead', details: err.message });
  }
});

app.get('/api/tenants/:tenantId/leads', requirePerm('leads:read'), async (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  try {
    const targetTenant = await resolveOwnTenant(prisma, req, res);
    if (!targetTenant) return;

    // Visibilidad: el rol seller solo ve los leads que le fueron asignados (como maySee en team-auth)
    const where: { tenantId: string; assignedToId?: string | null } = { tenantId: targetTenant.id };
    if (req.user!.role === 'seller') {
      where.assignedToId = req.user!.id;
    } else if (req.query.assignedTo) {
      where.assignedToId = req.query.assignedTo === 'unassigned' ? null : String(req.query.assignedTo);
    }

    const leads = await prisma.lead.findMany({
      where,
      include: { assignedTo: { select: { id: true, name: true, username: true } } },
      orderBy: { score: 'desc' }
    });
    res.json({ tenantId: targetTenant.id, total: leads.length, leads });
  } catch (err: any) {
    res.status(500).json({ error: 'Error consultando leads', details: err.message });
  }
});

// Asignación de prospectos a un usuario de la misma empresa
app.post('/api/tenants/:tenantId/leads/:leadId/assign', requirePerm('leads:assign'), async (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  try {
    const targetTenant = await resolveOwnTenant(prisma, req, res);
    if (!targetTenant) return;

    const lead = await prisma.lead.findFirst({
      where: { id: String(req.params.leadId), tenantId: targetTenant.id }
    });
    if (!lead) return res.status(404).json({ error: 'Lead no encontrado en esta empresa.' });

    const { userId } = req.body || {};
    const includeAssignee = { assignedTo: { select: { id: true, name: true, username: true } } };

    // userId vacío o null → desasignar
    if (userId === null || userId === undefined || userId === '') {
      const updated = await prisma.lead.update({
        where: { id: lead.id },
        data: { assignedToId: null },
        include: includeAssignee
      });
      broadcastEvent('lead_assigned', updated, targetTenant.id);
      return res.json({ message: 'Asignación removida.', lead: updated });
    }

    const assignee = await prisma.user.findFirst({
      where: { id: String(userId), tenantId: targetTenant.id, active: true }
    });
    if (!assignee) return res.status(404).json({ error: 'Usuario no existe en esta empresa o está inactivo.' });

    const updated = await prisma.lead.update({
      where: { id: lead.id },
      data: { assignedToId: assignee.id },
      include: includeAssignee
    });
    broadcastEvent('lead_assigned', updated, targetTenant.id);
    res.json({ message: `Lead asignado a ${assignee.name}.`, lead: updated });
  } catch (err: any) {
    res.status(500).json({ error: 'Error asignando lead', details: err.message });
  }
});

const LEAD_STATUSES = ['DETECTED', 'CONTACTED', 'QUALIFIED', 'WON', 'LOST'];

// Actualización de estado: gestores (leads:manage) cualquier lead; seller solo los asignados a él
app.patch('/api/tenants/:tenantId/leads/:leadId', requireAuth, async (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  try {
    const targetTenant = await resolveOwnTenant(prisma, req, res);
    if (!targetTenant) return;

    const lead = await prisma.lead.findFirst({
      where: { id: String(req.params.leadId), tenantId: targetTenant.id }
    });
    if (!lead) return res.status(404).json({ error: 'Lead no encontrado en esta empresa.' });

    const canManage = has(req.user, 'leads:manage');
    const canUpdateOwn = has(req.user, 'leads:update-own') && lead.assignedToId === req.user!.id;
    if (!canManage && !canUpdateOwn) {
      return res.status(403).json({ error: 'Permiso insuficiente para modificar este lead.' });
    }

    const { status } = req.body || {};
    if (!LEAD_STATUSES.includes(String(status))) {
      return res.status(400).json({ error: `status inválido. Válidos: ${LEAD_STATUSES.join(', ')}` });
    }

    const updated = await prisma.lead.update({ where: { id: lead.id }, data: { status: String(status) } });
    broadcastEvent('lead_updated', updated, targetTenant.id);
    res.json({ message: 'Lead actualizado.', lead: updated });
  } catch (err: any) {
    res.status(500).json({ error: 'Error actualizando lead', details: err.message });
  }
});

// Prospección manual
app.post('/api/tenants/:tenantId/prospect', requirePerm('prospect:run'), async (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const { query, city } = req.body;

  if (!query || !city) {
    return res.status(400).json({ error: 'query y city son requeridos.' });
  }

  try {
    const targetTenant = await resolveOwnTenant(prisma, req, res);
    if (!targetTenant) return;

    const rawProspects = await scrapeLocalProspects(query, city);
    const savedLeads = [];

    for (const p of rawProspects) {
      const scoringInput = {
        industryMatch: true,
        locationMatch: ['Viña del Mar', 'Valparaíso', 'Concón'].includes(p.city),
        needDetected: true,
        budgetQualified: false,
        priorEngagement: false,
        favorableTiming: true
      };

      const { score, priority } = calculateLeadScore(scoringInput);

      const lead = await prisma.lead.create({
        data: {
          tenant: { connect: { id: targetTenant.id } },
          companyName: p.name,
          contactEmail: p.email || 'contacto@empresa.cl',
          city: p.city,
          industry: p.category,
          budget: 2500000,
          score,
          priority,
          status: 'DETECTED'
        }
      });

      broadcastEvent('lead_qualified', lead, targetTenant.id);
      savedLeads.push(lead);
    }

    res.status(200).json({
      message: `Se detectaron y agregaron ${savedLeads.length} nuevos prospectos locales.`,
      prospects: savedLeads
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error durante la prospección', details: err.message });
  }
});

// Generador de Contenido
app.post('/api/content/generate', requirePerm('content:generate'), (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const { serviceType, city } = req.body;
  if (!serviceType || !city) {
    return res.status(400).json({ error: 'serviceType y city son obligatorios' });
  }

  const posts = generateOrganicCampaigns(serviceType, city);
  res.json({ serviceType, city, posts });
});

// Manejo global de errores (incluye errores con statusCode lanzados por auth)
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[API Error]:', err);
  res.status(err.statusCode || 500).json({ error: err.statusCode ? err.message : 'Error interno del servidor' });
});

app.listen(PORT, async () => {
  console.log(`[MasterTech Growth OS] API y Dashboard escuchando en http://localhost:${PORT}`);
  if (await prisma.user.count() === 0) {
    console.log('[MasterTech Growth OS] No hay usuarios. Crea la primera empresa y cuenta ceo con POST /api/auth/bootstrap usando este código:');
    getBootstrapCode();
  }
  // El autopilot no arranca solo: se enciende explícitamente con POST /api/autopilot/start.
});