// -----------------------------------------------------------------------------
// Device registry: dispatch helpers between index.js and the pool module.
// -----------------------------------------------------------------------------

import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import {
  PH_OUT_OF_RANGE_TRIGGER,
  buildDevice,
  findPoolId,
  hasCredentials,
  loadPools,
  poolIds,
  refreshPool,
  setPoolSwitch,
} from './pool.js';

// Every scene trigger key the code fires: each one must be declared in the
// manifest `scene_triggers` field (see test/manifest.test.js).
export const SCENE_TRIGGER_KEYS = [PH_OUT_OF_RANGE_TRIGGER];

/**
 * Log in, list the pools of the account and build their discovery payload.
 * Throws when the credentials are refused: the caller reports it.
 */
export async function buildDiscoveredDevices(gladys, config, fetchImpl) {
  if (!hasCredentials(config)) return [];
  await loadPools(config, fetchImpl);
  return poolIds().map((id) => buildDevice(gladys, id));
}

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * Create the `onPoll` dispatcher, at the refresh interval the user chose
 * (`poll_frequency`, seconds). Resolves true when the pool was read, false
 * when the poll was skipped. A read that throws is retried at the next poll.
 */
export function createPoller(fetchImpl) {
  const lastReads = new Map();
  return async function pollDevice(gladys, device, config) {
    const poolId = findPoolId(gladys, device);
    if (!poolId) return false;
    const now = Date.now();
    const lastRead = lastReads.get(poolId);
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    await refreshPool(gladys, poolId, config, fetchImpl);
    lastReads.set(poolId, now);
    return true;
  };
}

/** Handle `onSetValue`: a switch of a pool. */
export async function setDeviceValue(gladys, { device, feature, value, config }, fetchImpl) {
  const poolId = findPoolId(gladys, device);
  if (!poolId) throw new Error(`Unknown pool for ${device.external_id}`);
  const featureKey = feature.external_id.slice(device.external_id.length + 1);
  await setPoolSwitch(gladys, poolId, featureKey, Number(value) === 1, config, fetchImpl);
}
