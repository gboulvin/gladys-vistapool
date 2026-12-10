// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), registered by index.js with
// `gladys.onSceneAction(key, ...)`. Fields arrive resolved; the returned
// object carries the declared scalar `outputs`; throwing fails this action only.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { FEATURE, findPoolId, readStates, refreshPool, setPoolSwitch } from './devices/pool.js';

const logger = createLogger({ name: 'scenes' });

function poolOf(gladys, externalId) {
  const poolId = findPoolId(gladys, { external_id: externalId });
  if (!poolId) throw new Error(`Unknown pool: ${externalId}`);
  return poolId;
}

export function createSceneActions(fetchImpl) {
  return {
    async set_filtration(gladys, { fields, config }) {
      logger.info(`Scene action set_filtration <- ${fields.device} ${fields.state}`);
      const poolId = poolOf(gladys, fields.device);
      await setPoolSwitch(
        gladys,
        poolId,
        FEATURE.FILTRATION,
        fields.state === 'on',
        config,
        fetchImpl,
      );
      return { filtration: fields.state === 'on' };
    },

    async refresh_pool(gladys, { fields, config }) {
      logger.info(`Scene action refresh_pool <- ${fields.device}`);
      const poolId = poolOf(gladys, fields.device);
      const states = readStates(await refreshPool(gladys, poolId, config, fetchImpl));
      const outputs = {};
      for (const key of [FEATURE.TEMPERATURE, FEATURE.PH, FEATURE.ORP]) {
        if (states[key] !== undefined) outputs[key] = states[key];
      }
      return outputs;
    },
  };
}

export const SCENE_ACTIONS = createSceneActions();
