import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SmartTubClient, SmartTubError, parseStatus } from '../src/smarttub.js';
import { CREDENTIALS, SPA_ID, createFakeApi } from './fakeApi.js';

test('login posts the credentials, then requests carry the bearer token', async () => {
  const api = createFakeApi();
  const spas = await api.client.listSpas();
  assert.deepEqual(spas, [{ id: SPA_ID, name: 'Jacuzzi J-335' }]);
  assert.equal(api.logins, 1);
  assert.deepEqual(api.calls[0].body, {
    username: CREDENTIALS.email,
    password: CREDENTIALS.password,
  });
});

test('a refused login fails with an auth error that never echoes the password', async () => {
  const api = createFakeApi();
  api.client.configure({ email: CREDENTIALS.email, password: 'wrong-password' });
  await assert.rejects(api.client.listSpas(), (err) => {
    assert.ok(err instanceof SmartTubError);
    assert.equal(err.kind, 'auth');
    assert.ok(!err.message.includes('wrong-password'));
    return true;
  });
});

test('a client without credentials refuses to call the cloud', async () => {
  const client = new SmartTubClient({ fetchImpl: () => assert.fail('no call expected') });
  client.configure({ email: '', password: '' });
  assert.equal(client.configured, false);
  await assert.rejects(client.listSpas(), { kind: 'not_configured' });
});

test('a 401 logs in again once and retries the request', async () => {
  const api = createFakeApi();
  await api.client.getStatus(SPA_ID);
  api.rejectNextRequestWith401 = true;
  const status = await api.client.getStatus(SPA_ID, { fresh: true });
  assert.equal(status.online, true);
  assert.equal(api.logins, 2);
});

test('an unreachable cloud is a network error', async () => {
  const client = new SmartTubClient({
    fetchImpl: async () => {
      throw new TypeError('fetch failed');
    },
  });
  client.configure(CREDENTIALS);
  await assert.rejects(client.listSpas(), { kind: 'network' });
});

test('the status is cached for a few seconds, unless a fresh one is asked', async () => {
  const api = createFakeApi();
  await api.client.getStatus(SPA_ID);
  await api.client.getStatus(SPA_ID);
  const reads = () => api.calls.filter((c) => c.path.endsWith('fullStatus')).length;
  assert.equal(reads(), 1);
  await api.client.getStatus(SPA_ID, { fresh: true });
  assert.equal(reads(), 2);
});

test('parseStatus reduces fullStatus to the values the integration uses', () => {
  const status = parseStatus(createFakeApi().spa);
  assert.equal(status.waterTemperature, 36.5);
  assert.equal(status.targetTemperature, 38);
  assert.equal(status.heating, false);
  assert.deepEqual(status.pumps[0], { id: 'PUMP1', type: 'JET', state: 'OFF' });
  assert.deepEqual(status.lights[0], { zone: 1, mode: 'OFF', intensity: 0 });
  assert.equal(parseStatus({}).waterTemperature, null);
});

test('setTemperature rounds to one decimal and rejects out-of-range values', async () => {
  const api = createFakeApi();
  const status = await api.client.setTemperature(SPA_ID, 37.46);
  assert.equal(status.targetTemperature, 37.5);
  await assert.rejects(api.client.setTemperature(SPA_ID, 80), RangeError);
});

test('setHeatMode refuses an unknown mode', async () => {
  const api = createFakeApi();
  assert.equal((await api.client.setHeatMode(SPA_ID, 'REST')).heatMode, 'REST');
  await assert.rejects(api.client.setHeatMode(SPA_ID, 'TURBO'), RangeError);
});

test('setPump toggles as many times as the cycle needs', async () => {
  const api = createFakeApi();
  api.spa.pumps[0].state = 'HIGH';
  await api.client.setPump(SPA_ID, 'PUMP1', false);
  assert.equal(api.spa.pumps[0].state, 'OFF');
  await api.client.setPump(SPA_ID, 'PUMP1', true);
  assert.equal(api.spa.pumps[0].state, 'LOW');
  const toggles = api.calls.filter((c) => c.path.endsWith('/toggle')).length;
  assert.equal(toggles, 2);
  await api.client.setPump(SPA_ID, 'PUMP1', true);
  assert.equal(api.calls.filter((c) => c.path.endsWith('/toggle')).length, 2, 'already on');
  await assert.rejects(api.client.setPump(SPA_ID, 'NOPE', true), { kind: 'api' });
});

test('a change the spa never confirms ends in an error', async () => {
  const api = createFakeApi();
  const client = new SmartTubClient({
    fetchImpl: async (url, init) => {
      const response = await api.fetch(url, init);
      if (init?.method === 'PATCH') api.spa.heatMode = 'AUTO';
      return response;
    },
    sleep: async () => {},
  });
  client.configure(CREDENTIALS);
  await assert.rejects(client.setHeatMode(SPA_ID, 'REST'), /did not confirm/);
});

test('getActiveErrors keeps the active ones only', async () => {
  const api = createFakeApi();
  api.errors = [
    { code: 12, title: 'Flow', description: 'No flow', active: true },
    { code: 3, title: 'Old', description: 'Gone', active: false },
  ];
  assert.deepEqual(await api.client.getActiveErrors(SPA_ID), [
    { code: '12', title: 'Flow', description: 'No flow' },
  ]);
});
