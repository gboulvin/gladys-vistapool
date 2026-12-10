// -----------------------------------------------------------------------------
// Device type: POOL CONTROLLER. One device per pool of the Vistapool account.
//
// Features (the module-dependent ones only exist when the controller has the
// module, like in the Home Assistant integration): water temperature, pH, ORP,
// filtration, relays 1-4, electrolysis boost.
// The pool id given by the cloud is the platform id: it never changes.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { VistapoolClient, getValue, toBool } from '../api.js';

export const DEVICE_TYPE = 'pool';
export const PH_OUT_OF_RANGE_TRIGGER = 'ph_out_of_range';

const logger = createLogger({ name: DEVICE_TYPE });

const FEATURE = {
  TEMPERATURE: 'temperature',
  PH: 'ph',
  ORP: 'orp',
  FILTRATION: 'filtration',
  BOOST: 'boost',
  relay: (n) => `relay${n}`,
};
const RELAYS = [1, 2, 3, 4];

// Writable paths of the pool document.
const PATH = {
  FILTRATION: 'filtration.status',
  BOOST: 'hidro.cloration_enabled',
  relay: (n) => `relays.relay${n}.info.onoff`,
};

// Cloud session and last known pool documents, shared by every handler.
let client = null;
let clientKey = '';
let clientFetch;
const pools = new Map(); // poolId -> { name, data }
// Last pH side seen per pool ('low' | 'high' | 'ok'), so the trigger fires on
// the crossing and not at every poll.
const phSides = new Map();

function getClient(config, fetchImpl) {
  const key = `${config.email}\n${config.password}`;
  if (!client || key !== clientKey || fetchImpl !== clientFetch) {
    client = new VistapoolClient({ email: config.email, password: config.password, fetchImpl });
    clientKey = key;
    clientFetch = fetchImpl;
  }
  return client;
}

/** Forget the cloud session and cached pools (tests, credentials change). */
export function resetPools() {
  client = null;
  clientKey = '';
  pools.clear();
  phSides.clear();
}

export function hasCredentials(config) {
  return Boolean(config.email && config.password);
}

/** Read every pool of the account (throws on a bad login). */
export async function loadPools(config, fetchImpl) {
  pools.clear();
  for (const pool of await getClient(config, fetchImpl).getPools()) {
    pools.set(pool.id, { name: pool.name, data: pool.data });
  }
  return [...pools.keys()];
}

export function poolIds() {
  return [...pools.keys()];
}

export function poolName(poolId) {
  return pools.get(poolId)?.name ?? poolId;
}

export function poolData(poolId) {
  return pools.get(poolId)?.data;
}

export function deviceExternalId(gladys, poolId) {
  return gladys.externalIds(DEVICE_TYPE, poolId).device;
}

export function featureExternalId(gladys, poolId, featureKey) {
  return gladys.externalIds(DEVICE_TYPE, poolId).feature(featureKey);
}

/** Find the pool a Gladys device belongs to, from its external_id. */
export function findPoolId(gladys, device) {
  return poolIds().find((id) => deviceExternalId(gladys, id) === device.external_id);
}

const num = (data, path) => {
  const value = Number(getValue(data, path));
  return Number.isFinite(value) ? value : undefined;
};

/** Current values of the pool, in Gladys units (undefined when unavailable). */
export function readStates(data) {
  const states = {};
  const set = (key, value) => {
    if (value !== undefined) states[key] = value;
  };
  set(FEATURE.TEMPERATURE, num(data, 'main.temperature'));
  if (toBool(getValue(data, 'main.hasPH'))) {
    const raw = num(data, 'modules.ph.current');
    set(FEATURE.PH, raw === undefined ? undefined : raw / 100);
  }
  if (toBool(getValue(data, 'main.hasRX'))) set(FEATURE.ORP, num(data, 'modules.rx.current'));
  states[FEATURE.FILTRATION] = toBool(getValue(data, PATH.FILTRATION)) ? 1 : 0;
  if (toBool(getValue(data, 'main.hasHidro'))) {
    states[FEATURE.BOOST] = toBool(getValue(data, PATH.BOOST)) ? 1 : 0;
  }
  for (const n of RELAYS) {
    if (getValue(data, PATH.relay(n)) !== undefined) {
      states[FEATURE.relay(n)] = toBool(getValue(data, PATH.relay(n))) ? 1 : 0;
    }
  }
  return states;
}

const sensor = (gladys, poolId, key, name, category, type, unit, min, max) => ({
  name,
  external_id: featureExternalId(gladys, poolId, key),
  category,
  type,
  ...(unit ? { unit } : {}),
  min,
  max,
  read_only: true,
  has_feedback: false,
  keep_history: true,
});

const toggle = (gladys, poolId, key, name) => ({
  name,
  external_id: featureExternalId(gladys, poolId, key),
  category: DEVICE_FEATURE_CATEGORIES.SWITCH,
  type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
  min: 0,
  max: 1,
  read_only: false,
  has_feedback: true,
  keep_history: true,
});

export function buildDevice(gladys, poolId) {
  const data = poolData(poolId) ?? {};
  const states = readStates(data);
  const features = [];
  if (FEATURE.TEMPERATURE in states) {
    features.push(
      sensor(
        gladys,
        poolId,
        FEATURE.TEMPERATURE,
        'Water temperature',
        DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
        DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        DEVICE_FEATURE_UNITS.CELSIUS,
        -10,
        60,
      ),
    );
  }
  if (FEATURE.PH in states) {
    features.push(
      sensor(
        gladys,
        poolId,
        FEATURE.PH,
        'pH',
        DEVICE_FEATURE_CATEGORIES.PH_SENSOR,
        DEVICE_FEATURE_TYPES.PH_SENSOR.DECIMAL,
        undefined,
        0,
        14,
      ),
    );
  }
  if (FEATURE.ORP in states) {
    features.push(
      sensor(
        gladys,
        poolId,
        FEATURE.ORP,
        'ORP (redox)',
        DEVICE_FEATURE_CATEGORIES.ORP_SENSOR,
        DEVICE_FEATURE_TYPES.ORP_SENSOR.DECIMAL,
        DEVICE_FEATURE_UNITS.MILLI_VOLT,
        0,
        1500,
      ),
    );
  }
  features.push(toggle(gladys, poolId, FEATURE.FILTRATION, 'Filtration'));
  if (FEATURE.BOOST in states) {
    features.push(toggle(gladys, poolId, FEATURE.BOOST, 'Electrolysis boost'));
  }
  for (const n of RELAYS) {
    if (FEATURE.relay(n) in states) {
      features.push(toggle(gladys, poolId, FEATURE.relay(n), `Relay ${n}`));
    }
  }
  return {
    name: poolName(poolId),
    external_id: deviceExternalId(gladys, poolId),
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features,
  };
}

/** Publish the states of a pool document and fire the pH trigger on a crossing. */
export async function publishPoolStates(gladys, poolId, data, config) {
  pools.set(poolId, { name: poolName(poolId), data });
  const states = readStates(data);
  await gladys.publishStates(
    Object.entries(states).map(([key, state]) => ({
      device_feature_external_id: featureExternalId(gladys, poolId, key),
      state,
    })),
  );
  const ph = states[FEATURE.PH];
  if (ph !== undefined) {
    const side = ph < config.ph_min ? 'low' : ph > config.ph_max ? 'high' : 'ok';
    const previous = phSides.get(poolId);
    phSides.set(poolId, side);
    if (side !== 'ok' && previous !== side) {
      await gladys.publishSceneEvent(PH_OUT_OF_RANGE_TRIGGER, {
        device: deviceExternalId(gladys, poolId),
        direction: side,
        ph,
      });
    }
  }
}

/** Refresh one pool from the cloud (poll, scene action, widget). */
export async function refreshPool(gladys, poolId, config, fetchImpl) {
  const data = await getClient(config, fetchImpl).getPool(poolId);
  await publishPoolStates(gladys, poolId, data, config);
  return data;
}

/** Write a binary feature (`filtration`, `boost`, `relayN`) of a pool. */
export async function setPoolSwitch(gladys, poolId, featureKey, on, config, fetchImpl) {
  const path =
    featureKey === FEATURE.FILTRATION
      ? PATH.FILTRATION
      : featureKey === FEATURE.BOOST
        ? PATH.BOOST
        : RELAYS.map((n) => (featureKey === FEATURE.relay(n) ? PATH.relay(n) : null)).find(Boolean);
  if (!path) throw new Error(`Feature ${featureKey} cannot be controlled`);
  logger.info(`Set ${featureKey} of pool ${poolId} -> ${on ? 'on' : 'off'}`);
  const data = await getClient(config, fetchImpl).setValue(poolId, path, on ? 1 : 0);
  await publishPoolStates(gladys, poolId, data, config);
}

export { FEATURE };
