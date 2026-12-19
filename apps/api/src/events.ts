import { Response } from 'express';

// Clientes SSE registrados con su tenant: cada empresa solo recibe sus propios eventos.
interface SSEClient {
  res: Response;
  tenantId: string;
}

let clients: SSEClient[] = [];

export function addSSEClient(res: Response, tenantId: string) {
  const client: SSEClient = { res, tenantId };
  clients.push(client);
  res.on('close', () => {
    clients = clients.filter(c => c !== client);
  });
}

// Si tenantId está presente, el evento solo se entrega a clientes de esa empresa.
// Sin tenantId, el evento es global (p. ej. estado del autopilot).
export function broadcastEvent(event: string, data: any, tenantId?: string) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of clients) {
    if (!tenantId || client.tenantId === tenantId) {
      client.res.write(payload);
    }
  }
}