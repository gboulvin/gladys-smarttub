// -----------------------------------------------------------------------------
// Device registry and dispatch. Gladys devices are discovered from the account:
// one device per spa (src/devices/spa.js).
// -----------------------------------------------------------------------------

import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { buildDevice, pollSpa, setFeatureValue, spaIdOf } from './spa.js';

export { SCENE_TRIGGER_KEYS } from './spa.js';

/** Discovery payload: one device per spa of the account. */
export async function buildDiscoveredDevices(gladys, client) {
  const spas = await client.listSpas();
  return Promise.all(
    spas.map(async (spa) => buildDevice(gladys, spa, await client.getStatus(spa.id))),
  );
}

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 120 s interval does not slip to 180 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * Create the `onPoll` dispatcher: poll the spa of the device, at the refresh
 * interval the user chose (`poll_frequency` config, in seconds). Resolves
 * `true` when the spa was read, `false` when the poll was skipped. A read that
 * throws is retried at the next poll.
 */
export function createPoller() {
  const lastReads = new Map();
  const memories = new Map();
  return async function pollDevice(gladys, client, device, config) {
    const spaId = spaIdOf(gladys, device.external_id);
    if (spaId === null) {
      return false;
    }
    const now = Date.now();
    const lastRead = lastReads.get(spaId);
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    if (!memories.has(spaId)) {
      memories.set(spaId, {});
    }
    await pollSpa(gladys, client, spaId, memories.get(spaId));
    lastReads.set(spaId, now);
    return true;
  };
}

/** Route a user command to the spa that owns the feature. */
export async function setValue(gladys, client, device, feature, value) {
  const spaId = spaIdOf(gladys, device.external_id);
  const prefix = `${device.external_id}:`;
  if (spaId === null || !feature.external_id.startsWith(prefix)) {
    throw new Error(`No command handler for ${device.external_id}`);
  }
  return setFeatureValue(gladys, client, spaId, feature.external_id.slice(prefix.length), value);
}
