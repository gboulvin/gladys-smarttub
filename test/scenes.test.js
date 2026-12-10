import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_TRIGGER_KEYS } from '../src/devices/index.js';
import { spaExternalId } from '../src/devices/spa.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { SPA_ID, createFakeApi } from './fakeApi.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const declaration = (key) => manifest.scene_actions.find((a) => a.key === key);
const keysOf = (list) => (list ?? []).map((e) => e.key);

function setup() {
  const api = createFakeApi();
  const gladys = createFakeGladys();
  return { api, gladys, device: spaExternalId(gladys, SPA_ID) };
}

function assertDeclaredOutputs(key, outputs) {
  for (const output of Object.keys(outputs)) {
    assert.ok(keysOf(declaration(key).outputs).includes(output), `output "${output}" undeclared`);
  }
}

test('set_temperature sets the target, publishes it and returns the declared output', async () => {
  const { api, gladys, device } = setup();
  const outputs = await SCENE_ACTIONS.set_temperature(gladys, {
    fields: { device, temperature: 37 },
    client: api.client,
  });
  assert.deepEqual(outputs, { target_temperature: 37 });
  assertDeclaredOutputs('set_temperature', outputs);
  assert.equal(api.spa.setTemperature, 37);
  assert.equal(gladys.fake.lastState(`${device}:target-temperature`), 37);
});

test('set_heat_mode changes the mode', async () => {
  const { api, gladys, device } = setup();
  const outputs = await SCENE_ACTIONS.set_heat_mode(gladys, {
    fields: { device, mode: 'ECONOMY' },
    client: api.client,
  });
  assert.deepEqual(outputs, { heat_mode: 'ECONOMY' });
  assertDeclaredOutputs('set_heat_mode', outputs);
  assert.equal(api.spa.heatMode, 'ECONOMY');
});

test('refresh_spa reads the spa and publishes its values', async () => {
  const { api, gladys, device } = setup();
  const outputs = await SCENE_ACTIONS.refresh_spa(gladys, {
    fields: { device },
    client: api.client,
  });
  assert.deepEqual(outputs, { water_temperature: 36.5, online: true });
  assertDeclaredOutputs('refresh_spa', outputs);
  assert.equal(gladys.fake.lastState(`${device}:water-temperature`), 36.5);
});

test('an action on an unknown device fails on its own', async () => {
  const { api, gladys } = setup();
  for (const action of Object.values(SCENE_ACTIONS)) {
    await assert.rejects(
      action(gladys, {
        fields: { device: 'nope', temperature: 30, mode: 'DAY' },
        client: api.client,
      }),
      /Unknown spa/,
    );
  }
});

test('every trigger the code fires declares the device filter', () => {
  assert.ok(SCENE_TRIGGER_KEYS.length >= 3);
  for (const key of SCENE_TRIGGER_KEYS) {
    const trigger = manifest.scene_triggers.find((t) => t.key === key);
    assert.ok(keysOf(trigger.fields).includes('device'), `${key} filters on the spa`);
  }
});

test('trigger data only carries declared keys', () => {
  const trigger = manifest.scene_triggers.find((t) => t.key === 'spa_error');
  const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
  for (const key of ['device', 'code', 'title', 'description']) {
    assert.ok(declared.includes(key), `${key} would be dropped by the core`);
  }
});
