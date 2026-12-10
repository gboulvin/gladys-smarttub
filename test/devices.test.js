import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, createPoller, setValue } from '../src/devices/index.js';
import {
  SPA_BACK_ONLINE_TRIGGER,
  SPA_ERROR_TRIGGER,
  SPA_OFFLINE_TRIGGER,
  spaExternalId,
  spaIdOf,
} from '../src/devices/spa.js';
import { normalizeConfig } from '../src/config.js';
import { SPA_ID, createFakeApi } from './fakeApi.js';

const config = normalizeConfig();

async function setup() {
  const api = createFakeApi();
  const gladys = createFakeGladys();
  const devices = await buildDiscoveredDevices(gladys, api.client);
  return { api, gladys, devices, device: devices[0] };
}
const featureOf = (device, key) => ({ external_id: `${device.external_id}:${key}` });

test('one device per spa, accepted by Gladys, with the pumps and lights of the spa', async () => {
  const { gladys, devices, device } = await setup();
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(devices.length, 1);
  assert.equal(device.external_id, spaExternalId(gladys, SPA_ID));
  assert.equal(device.name, 'Jacuzzi J-335');
  const keys = device.features.map((f) => f.external_id.slice(device.external_id.length + 1));
  assert.deepEqual(keys, [
    'water-temperature',
    'ambient-temperature',
    'target-temperature',
    'heater',
    'filtration',
    'online',
    'pump-PUMP1',
    'pump-PUMP2',
    'light-1',
    'light-1-brightness',
  ]);
  assert.equal(device.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
});

test('every feature carries the columns Gladys needs to create it', async () => {
  const { device } = await setup();
  for (const feature of device.features) {
    const where = feature.name;
    assert.ok(feature.name, `${where}: name`);
    assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max), `${where}: range`);
    assert.ok(feature.min <= feature.max, `${where}: min <= max`);
    assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
    assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
  }
});

test('spaIdOf recovers the spa id and refuses foreign devices', () => {
  const gladys = createFakeGladys();
  assert.equal(spaIdOf(gladys, spaExternalId(gladys, 'abc:1')), 'abc:1');
  assert.equal(spaIdOf(gladys, 'ext:other:spa:abc'), null);
});

test('a poll publishes the states of the spa and fires nothing the first time', async () => {
  const { api, gladys, device } = await setup();
  api.spa.heater = 'ON';
  api.errors = [{ code: 5, title: 'Flow', description: 'No flow', active: true }];
  const poll = createPoller();
  assert.equal(await poll(gladys, api.client, device, config), true);
  assert.equal(gladys.fake.lastState(`${device.external_id}:water-temperature`), 36.5);
  assert.equal(gladys.fake.lastState(`${device.external_id}:heater`), 1);
  assert.equal(gladys.fake.lastState(`${device.external_id}:pump-PUMP1`), 0);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the first poll only seeds the memory');
});

test('polls closer than the refresh interval are skipped', async () => {
  const { api, gladys, device } = await setup();
  const poll = createPoller();
  assert.equal(await poll(gladys, api.client, device, config), true);
  assert.equal(await poll(gladys, api.client, device, config), false);
  assert.equal(await poll(gladys, api.client, { external_id: 'ext:other:spa:x' }, config), false);
});

test('a new error, going offline and coming back each fire one trigger', async () => {
  const { api, gladys, device } = await setup();
  const polls = async () => {
    // A fresh poller each time: the refresh interval is not under test here.
    await poll(gladys, api.client, device, { poll_frequency: 0 });
  };
  const poll = createPoller();
  await polls();

  api.errors = [{ code: 7, title: 'Pump', description: 'Pump stuck', active: true }];
  await polls();
  await polls();
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.key),
    [SPA_ERROR_TRIGGER],
    'one event per new error, not per poll',
  );
  assert.deepEqual(gladys.fake.sceneEvents[0].data, {
    device: device.external_id,
    code: '7',
    title: 'Pump',
    description: 'Pump stuck',
  });

  api.spa.online = false;
  await polls();
  api.spa.online = true;
  await polls();
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.key),
    [SPA_ERROR_TRIGGER, SPA_OFFLINE_TRIGGER, SPA_BACK_ONLINE_TRIGGER],
  );
});

test('a failing errors endpoint does not break the poll', async () => {
  const { api, gladys, device } = await setup();
  const original = api.fetch;
  api.client.fetch = async (url, init) =>
    String(url).endsWith('/errors') ? new Response('', { status: 500 }) : original(url, init);
  await createPoller()(gladys, api.client, device, config);
  assert.equal(gladys.fake.lastState(`${device.external_id}:online`), 1);
});

test('setValue changes the target temperature and publishes the confirmed state', async () => {
  const { api, gladys, device } = await setup();
  await setValue(gladys, api.client, device, featureOf(device, 'target-temperature'), 39.04);
  assert.equal(api.spa.setTemperature, 39);
  assert.equal(gladys.fake.lastState(`${device.external_id}:target-temperature`), 39);
});

test('setValue turns a jet pump on and off', async () => {
  const { api, gladys, device } = await setup();
  await setValue(gladys, api.client, device, featureOf(device, 'pump-PUMP1'), 1);
  assert.equal(api.spa.pumps[0].state, 'LOW');
  assert.equal(gladys.fake.lastState(`${device.external_id}:pump-PUMP1`), 1);
  await setValue(gladys, api.client, device, featureOf(device, 'pump-PUMP1'), 0);
  assert.equal(api.spa.pumps[0].state, 'OFF');
  assert.equal(gladys.fake.lastState(`${device.external_id}:pump-PUMP1`), 0);
});

test('setValue switches a light on in its last color, and sets its brightness', async () => {
  const { api, gladys, device } = await setup();
  await setValue(gladys, api.client, device, featureOf(device, 'light-1'), 1);
  assert.deepEqual(
    { mode: api.spa.lights[0].mode, intensity: api.spa.lights[0].intensity },
    { mode: 'PURPLE', intensity: 100 },
  );
  await setValue(gladys, api.client, device, featureOf(device, 'light-1-brightness'), 40);
  assert.equal(api.spa.lights[0].intensity, 40);
  assert.equal(api.spa.lights[0].mode, 'PURPLE');
  assert.equal(gladys.fake.lastState(`${device.external_id}:light-1-brightness`), 40);
  await setValue(gladys, api.client, device, featureOf(device, 'light-1'), 0);
  assert.deepEqual(
    { mode: api.spa.lights[0].mode, intensity: api.spa.lights[0].intensity },
    { mode: 'OFF', intensity: 0 },
  );
  assert.equal(gladys.fake.lastState(`${device.external_id}:light-1`), 0);
});

test('setValue refuses read-only features, unknown lights and foreign devices', async () => {
  const { api, gladys, device } = await setup();
  await assert.rejects(
    setValue(gladys, api.client, device, featureOf(device, 'heater'), 1),
    /cannot be controlled/,
  );
  await assert.rejects(
    setValue(gladys, api.client, device, featureOf(device, 'light-9'), 1),
    /Unknown light/,
  );
  await assert.rejects(
    setValue(
      gladys,
      api.client,
      { external_id: 'ext:other:spa:x' },
      { external_id: 'ext:other:spa:x:a' },
      1,
    ),
    /No command handler/,
  );
});
