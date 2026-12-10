import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { spaExternalId } from '../src/devices/spa.js';
import { SPA_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { SPA_ID, createFakeApi } from './fakeApi.js';

const widget = WIDGETS[SPA_STATUS_WIDGET];

function setup() {
  const api = createFakeApi();
  const gladys = createFakeGladys();
  const device = spaExternalId(gladys, SPA_ID);
  const get = (settings = { device }) =>
    widget.get(gladys, { settings, language: 'en', units: 'metric', client: api.client });
  return { api, gladys, device, get };
}

test('the spa_status content is rendered exactly as sent', async () => {
  const { get } = setup();
  assert.deepEqual(validateWidgetContent(await get()), []);
});

test('the live tiles reference features the integration publishes', async () => {
  const { api, gladys, get } = setup();
  const featureIds = new Set(
    (await buildDiscoveredDevices(gladys, api.client)).flatMap((d) =>
      d.features.map((f) => f.external_id),
    ),
  );
  const tiles = (await get()).components.filter((c) => c.device_feature);
  assert.equal(tiles.length, 2);
  for (const tile of tiles) {
    assert.ok(featureIds.has(tile.device_feature), `unknown feature ${tile.device_feature}`);
  }
});

test('the status rows follow the spa', async () => {
  const { api, get } = setup();
  api.spa.heater = 'ON';
  api.spa.pumps[0].state = 'LOW';
  const status = (await get()).components.find((c) => c.type === 'status');
  const heating = status.items.find((i) => i.icon === 'zap');
  assert.equal(heating.color, 'success');
  assert.equal(status.items.find((i) => i.icon === 'wind').value, 1);
});

test('a widget without a spa asks to choose one, and a cloud failure is shown', async () => {
  const { api, get } = setup();
  const empty = await get({});
  assert.deepEqual(validateWidgetContent(empty), []);
  assert.equal(empty.components[0].type, 'text');

  api.client.fetch = async () => {
    throw new TypeError('offline');
  };
  api.client.statusCache.clear();
  const content = await get();
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components.find((c) => c.type === 'status').items[0].color, 'danger');
});

test('the buttons are handled and answer a short multi-language toast', async () => {
  const { api, gladys, get } = setup();
  const buttons = (await get()).components.filter((c) => c.type === 'button');
  assert.equal(buttons.length, 2);
  for (const { action } of buttons) {
    const message = await widget.action(gladys, {
      actionKey: action.key,
      params: action.params,
      values: { mode: 'REST' },
      client: api.client,
    });
    for (const lang of ['en', 'fr', 'de', 'es']) {
      assert.ok(message[lang] && message[lang].length <= 200, `toast ${lang}`);
    }
  }
  assert.equal(api.spa.heatMode, 'REST');
});

test('an unknown widget action or spa fails, so the user sees the error', async () => {
  const { api, gladys, device } = setup();
  await assert.rejects(
    widget.action(gladys, { actionKey: 'nope', params: { device }, client: api.client }),
    /Unknown widget action/,
  );
  await assert.rejects(
    widget.action(gladys, { actionKey: 'refresh', params: {}, client: api.client }),
    /Unknown spa/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
