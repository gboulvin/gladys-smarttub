// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), keyed by the manifest `key` and
// registered by index.js with `gladys.onSceneAction`. `fields` arrive resolved:
// a `"source": "devices"` field is the chosen device external_id. An action
// resolves the declared `outputs` (scalars) and throws to fail on its own.
//
// Scene TRIGGERS are fired by the polling (see src/devices/spa.js).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { spaIdOf, statesOf } from './devices/spa.js';

const logger = createLogger({ name: 'scenes' });

function spaIdOrThrow(gladys, externalId) {
  const spaId = spaIdOf(gladys, String(externalId ?? ''));
  if (spaId === null) {
    throw new Error('Unknown spa');
  }
  return spaId;
}

// Publish what a command just changed, so Gladys follows the spa at once.
async function publish(gladys, spaId, status) {
  await gladys.publishChangedStates(statesOf(gladys, spaId, status));
  return status;
}

export const SCENE_ACTIONS = {
  async set_temperature(gladys, { fields, client }) {
    const spaId = spaIdOrThrow(gladys, fields.device);
    logger.info(`Scene action set_temperature <- ${spaId}`);
    const status = await publish(
      gladys,
      spaId,
      await client.setTemperature(spaId, Number(fields.temperature)),
    );
    return { target_temperature: status.targetTemperature };
  },

  async set_heat_mode(gladys, { fields, client }) {
    const spaId = spaIdOrThrow(gladys, fields.device);
    logger.info(`Scene action set_heat_mode <- ${spaId}`);
    const status = await client.setHeatMode(spaId, String(fields.mode));
    return { heat_mode: status.heatMode };
  },

  async refresh_spa(gladys, { fields, client }) {
    const spaId = spaIdOrThrow(gladys, fields.device);
    logger.info(`Scene action refresh_spa <- ${spaId}`);
    const status = await publish(gladys, spaId, await client.getStatus(spaId, { fresh: true }));
    return { water_temperature: status.waterTemperature ?? 0, online: status.online };
  },
};
