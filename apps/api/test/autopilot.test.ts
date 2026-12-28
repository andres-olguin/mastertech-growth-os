import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {autopilotAllowed, getAutopilotStatus} from '../src/autopilot';

const indexSource = readFileSync(path.resolve(__dirname, '../src/index.ts'), 'utf8');

test('importar el módulo del autopilot no lo enciende', () => {
  assert.equal(getAutopilotStatus(), false);
});

test('el autopilot solo se enciende desde POST /api/autopilot/start', () => {
  const calls = [...indexSource.matchAll(/startAutopilot\(/g)].map(m => m.index as number);
  const start = indexSource.indexOf("app.post('/api/autopilot/start'");
  const stop = indexSource.indexOf("app.post('/api/autopilot/stop'");
  assert.ok(start > 0 && stop > start);
  assert.equal(calls.length, 1);
  const at = calls[0] ?? -1;
  assert.ok(at > start && at < stop);
});

test('el arranque del servidor no llama al autopilot', () => {
  const listen = indexSource.indexOf('app.listen(PORT');
  assert.ok(listen > 0);
  assert.ok(!indexSource.slice(listen).includes('startAutopilot('));
});

test('el autopilot está apagado por defecto y solo se permite con AUTOPILOT_ENABLED=1', () => {
  assert.equal(autopilotAllowed({}), false);
  assert.equal(autopilotAllowed({AUTOPILOT_ENABLED: '0'}), false);
  assert.equal(autopilotAllowed({AUTOPILOT_ENABLED: 'true'}), false);
  assert.equal(autopilotAllowed({AUTOPILOT_ENABLED: '1'}), true);
});

test('la ruta de encendido consulta el interruptor antes de arrancar', () => {
  const start = indexSource.indexOf("app.post('/api/autopilot/start'");
  const guard = indexSource.indexOf('autopilotAllowed()', start);
  const call = indexSource.indexOf('startAutopilot(2)', start);
  assert.ok(guard > start && guard < call);
});
