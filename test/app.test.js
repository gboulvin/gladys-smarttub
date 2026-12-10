import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../src/app.js';
import { CREDENTIALS, SPA_ID, createFakeApi } from './fakeApi.js';

async function start(config = CREDENTIALS) {
  const api = createFakeApi();
  api.client.configure({ email: '', password: '' });
  const gladys = createFakeGladys({ config });
  registerHandlers(gladys, { client: api.client });
  await gladys.connect();
  return { api, gladys };
}

test('on connection the spas are published and the status is connected', async () => {
  const { gladys } = await start();
  assert.equal(gladys.fake.discoveredDevices.length, 1);
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('without credentials nothing is published and the user is told why', async () => {
  const { gladys } = await start({});
  assert.equal(gladys.fake.discoveredDevices.length, 0);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.en, /email and password/);
});

test('wrong credentials report a failed connection without leaking the password', async () => {
  const { gladys } = await start({ email: CREDENTIALS.email, password: 'wrong-pw' });
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.ok(!JSON.stringify(gladys.fake.connectionStatuses).includes('wrong-pw'));
});

test('a config update reconnects with the new credentials', async () => {
  const { gladys } = await start({});
  await gladys.fake.configUpdated(CREDENTIALS);
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
  assert.ok(gladys.fake.widgetRefreshes.length > 0);
});

test('Gladys can poll, command and scan through the registered handlers', async () => {
  const { gladys } = await start();
  const [device] = gladys.fake.discoveredDevices;
  assert.deepEqual(await gladys.fake.poll(device), { success: true });
  assert.equal(gladys.fake.lastState(`${device.external_id}:online`), 1);

  const pump = device.features.find((f) => f.external_id.endsWith('pump-PUMP1'));
  assert.deepEqual(await gladys.fake.setValue(device, pump, 1), { success: true });
  assert.equal(gladys.fake.lastState(pump.external_id), 1);

  const failure = await gladys.fake.setValue(device, device.features[3], 1);
  assert.equal(failure.success, false);

  await gladys.fake.scanRequest();
});

test('the test_connection action counts the spas, and fails on bad credentials', async () => {
  const { api, gladys } = await start();
  const ok = await gladys.fake.action('test_connection', {});
  assert.equal(ok.success, true);
  assert.match(ok.data.message.en, /1 spa/);
  api.client.configure({ email: CREDENTIALS.email, password: 'nope' });
  assert.equal((await gladys.fake.action('test_connection', {})).success, false);
});

test('scene actions and the widget are registered', async () => {
  const { gladys } = await start();
  const device = gladys.fake.discoveredDevices[0].external_id;
  const result = await gladys.fake.sceneAction('refresh_spa', { device });
  assert.equal(result.success, true);
  assert.equal(result.data.outputs.online, true);
  const content = await gladys.fake.widgetGet('spa_status', { settings: { device } });
  assert.equal(content.success, true);
  assert.ok(SPA_ID);
});
