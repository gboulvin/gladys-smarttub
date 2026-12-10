// -----------------------------------------------------------------------------
// Device type: SPA. One Gladys device per spa of the SmartTub account, carrying
// its water status, its setpoint, its jets/pumps and its light zones.
//
// External ids: `gladys.externalIds('spa', <spa id given by SmartTub>)`, the
// feature keys below being forever (history, scenes and dashboards use them).
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import {
  LIGHT_DEFAULT_MODE,
  LIGHT_OFF,
  MAX_TEMPERATURE,
  MIN_TEMPERATURE,
  PUMP_OFF,
} from '../smarttub.js';

export const DEVICE_TYPE = 'spa';

export const SPA_ERROR_TRIGGER = 'spa_error';
export const SPA_OFFLINE_TRIGGER = 'spa_offline';
export const SPA_BACK_ONLINE_TRIGGER = 'spa_back_online';
export const SCENE_TRIGGER_KEYS = [SPA_ERROR_TRIGGER, SPA_OFFLINE_TRIGGER, SPA_BACK_ONLINE_TRIGGER];

const logger = createLogger({ name: DEVICE_TYPE });

export const FEATURE = {
  WATER_TEMPERATURE: 'water-temperature',
  AMBIENT_TEMPERATURE: 'ambient-temperature',
  TARGET_TEMPERATURE: 'target-temperature',
  HEATER: 'heater',
  FILTRATION: 'filtration',
  ONLINE: 'online',
};
export const pumpKey = (pumpId) => `pump-${pumpId}`;
export const lightKey = (zone) => `light-${zone}`;
export const lightBrightnessKey = (zone) => `light-${zone}-brightness`;

const readOnlyBinary = (name, externalId) => ({
  name,
  external_id: externalId,
  category: DEVICE_FEATURE_CATEGORIES.SWITCH,
  type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
  min: 0,
  max: 1,
  read_only: true,
  has_feedback: false,
  keep_history: true,
});

const temperatureSensor = (name, externalId) => ({
  name,
  external_id: externalId,
  category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
  type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
  unit: DEVICE_FEATURE_UNITS.CELSIUS,
  min: -30,
  max: 60,
  read_only: true,
  has_feedback: false,
  keep_history: true,
});

/** External id of the device of a spa. */
export const spaExternalId = (gladys, spaId) => gladys.externalIds(DEVICE_TYPE, spaId).device;

/** The spa id carried by a device external_id, or null for a foreign one. */
export function spaIdOf(gladys, externalId) {
  const prefix = gladys.externalIds(DEVICE_TYPE, 'x').device.slice(0, -1);
  return externalId.startsWith(prefix) ? externalId.slice(prefix.length) : null;
}

/** The discovery payload of a spa, from its listing entry and its status. */
export function buildDevice(gladys, spa, status) {
  const ids = gladys.externalIds(DEVICE_TYPE, spa.id);
  const features = [
    temperatureSensor('Water temperature', ids.feature(FEATURE.WATER_TEMPERATURE)),
    temperatureSensor('Ambient temperature', ids.feature(FEATURE.AMBIENT_TEMPERATURE)),
    {
      name: 'Target temperature',
      external_id: ids.feature(FEATURE.TARGET_TEMPERATURE),
      category: DEVICE_FEATURE_CATEGORIES.THERMOSTAT,
      type: DEVICE_FEATURE_TYPES.THERMOSTAT.TARGET_TEMPERATURE,
      unit: DEVICE_FEATURE_UNITS.CELSIUS,
      min: MIN_TEMPERATURE,
      max: MAX_TEMPERATURE,
      read_only: false,
      has_feedback: true,
      keep_history: true,
    },
    readOnlyBinary('Heater', ids.feature(FEATURE.HEATER)),
    readOnlyBinary('Filtration', ids.feature(FEATURE.FILTRATION)),
    readOnlyBinary('Online', ids.feature(FEATURE.ONLINE)),
  ];
  for (const pump of status.pumps) {
    features.push({
      name: `${pump.type === 'JET' ? 'Jets' : pump.type === 'BLOWER' ? 'Blower' : 'Circulation pump'} ${pump.id}`,
      external_id: ids.feature(pumpKey(pump.id)),
      category: DEVICE_FEATURE_CATEGORIES.SWITCH,
      type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
      min: 0,
      max: 1,
      read_only: false,
      has_feedback: true,
      keep_history: true,
    });
  }
  for (const light of status.lights) {
    features.push(
      {
        name: `Light ${light.zone}`,
        external_id: ids.feature(lightKey(light.zone)),
        category: DEVICE_FEATURE_CATEGORIES.LIGHT,
        type: DEVICE_FEATURE_TYPES.LIGHT.BINARY,
        min: 0,
        max: 1,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: `Light ${light.zone} brightness`,
        external_id: ids.feature(lightBrightnessKey(light.zone)),
        category: DEVICE_FEATURE_CATEGORIES.LIGHT,
        type: DEVICE_FEATURE_TYPES.LIGHT.BRIGHTNESS,
        unit: DEVICE_FEATURE_UNITS.PERCENT,
        min: 0,
        max: 100,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
    );
  }
  return {
    name: spa.name,
    external_id: ids.device,
    // Slower intervals of the config are applied by skipping polls.
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features,
  };
}

/** The states a status carries, in the `publishStates` format. */
export function statesOf(gladys, spaId, status) {
  const ids = gladys.externalIds(DEVICE_TYPE, spaId);
  const states = [];
  const add = (key, state) => {
    if (state !== null && state !== undefined) {
      states.push({ device_feature_external_id: ids.feature(key), state });
    }
  };
  add(FEATURE.WATER_TEMPERATURE, status.waterTemperature);
  add(FEATURE.AMBIENT_TEMPERATURE, status.ambientTemperature);
  add(FEATURE.TARGET_TEMPERATURE, status.targetTemperature);
  add(FEATURE.HEATER, status.heating ? 1 : 0);
  add(FEATURE.FILTRATION, status.filtering ? 1 : 0);
  add(FEATURE.ONLINE, status.online ? 1 : 0);
  for (const pump of status.pumps) {
    add(pumpKey(pump.id), pump.state === PUMP_OFF ? 0 : 1);
  }
  for (const light of status.lights) {
    const on = light.mode !== LIGHT_OFF && light.intensity > 0;
    add(lightKey(light.zone), on ? 1 : 0);
    add(lightBrightnessKey(light.zone), on ? light.intensity : 0);
  }
  return states;
}

// Last color mode seen per light, to turn it back on in the same color.
const lastLightModes = new Map();

function rememberLightModes(spaId, status) {
  for (const light of status.lights) {
    if (light.mode !== LIGHT_OFF) {
      lastLightModes.set(`${spaId}:${light.zone}`, light.mode);
    }
  }
}

/**
 * One poll of a spa: publish its states, and fire the scene triggers for what
 * changed since the previous poll. `memory` is the per-spa state kept between
 * polls; the first poll only seeds it, so a restart fires nothing.
 */
export async function pollSpa(gladys, client, spaId, memory) {
  const status = await client.getStatus(spaId, { fresh: true });
  rememberLightModes(spaId, status);
  await gladys.publishChangedStates(statesOf(gladys, spaId, status), {
    heartbeat: 30 * 60 * 1000,
  });

  const device = spaExternalId(gladys, spaId);
  const seeded = memory.seeded === true;
  if (seeded && memory.online !== status.online) {
    await gladys.publishSceneEvent(status.online ? SPA_BACK_ONLINE_TRIGGER : SPA_OFFLINE_TRIGGER, {
      device,
    });
  }
  memory.online = status.online;

  // A failing errors endpoint must not hide the states just published.
  try {
    const errors = await client.getActiveErrors(spaId);
    const known = memory.errorCodes ?? new Set();
    if (seeded) {
      for (const error of errors.filter((e) => !known.has(e.code))) {
        await gladys.publishSceneEvent(SPA_ERROR_TRIGGER, {
          device,
          code: error.code,
          title: error.title,
          description: error.description.slice(0, 900),
        });
      }
    }
    memory.errorCodes = new Set(errors.map((error) => error.code));
  } catch (err) {
    logger.warn(`Could not read the errors of spa ${spaId}: ${err.message}`);
    memory.errorCodes ??= new Set();
  }
  memory.seeded = true;
  return status;
}

/** Run a user command on a feature, then publish the confirmed state. */
export async function setFeatureValue(gladys, client, spaId, featureKey, value) {
  let status;
  if (featureKey === FEATURE.TARGET_TEMPERATURE) {
    status = await client.setTemperature(spaId, Number(value));
  } else if (featureKey.startsWith('pump-')) {
    await client.setPump(spaId, featureKey.slice('pump-'.length), value === 1);
    status = await client.getStatus(spaId, { fresh: true });
  } else if (featureKey.startsWith('light-')) {
    const [, zoneText, suffix] = featureKey.split('-');
    const zone = Number(zoneText);
    const light = (await client.getStatus(spaId)).lights.find((l) => l.zone === zone);
    if (!light) {
      throw new Error(`Unknown light zone ${zoneText}`);
    }
    const level = suffix === 'brightness' ? Math.max(0, Math.min(100, Math.round(value))) : null;
    const on = level === null ? value === 1 : level > 0;
    const mode = on
      ? (lastLightModes.get(`${spaId}:${zone}`) ??
        (light.mode === LIGHT_OFF ? LIGHT_DEFAULT_MODE : light.mode))
      : LIGHT_OFF;
    const intensity = on ? (level ?? (light.intensity > 0 ? light.intensity : 100)) : 0;
    status = await client.setLight(spaId, zone, { mode, intensity });
  } else {
    throw new Error(`The feature ${featureKey} cannot be controlled`);
  }
  rememberLightModes(spaId, status);
  await gladys.publishChangedStates(statesOf(gladys, spaId, status));
  return status;
}
