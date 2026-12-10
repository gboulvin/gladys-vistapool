// -----------------------------------------------------------------------------
// Dashboard widget `pool_status`: live water temperature, pH and ORP of each
// pool (device-bound tiles, they follow the published states) and a button to
// switch the filtration. Registered by index.js (onWidgetGet / onWidgetAction).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import {
  FEATURE,
  deviceExternalId,
  featureExternalId,
  findPoolId,
  poolData,
  poolIds,
  poolName,
  readStates,
  setPoolSwitch,
} from './devices/pool.js';

const logger = createLogger({ name: 'widgets' });

export const POOL_STATUS_WIDGET = 'pool_status';
const ACTIONS = { TOGGLE_FILTRATION: 'toggle_filtration' };
// Keep the content within the widget budget.
const MAX_POOLS = 3;

const TILES = [
  {
    key: FEATURE.TEMPERATURE,
    icon: 'thermometer',
    label: {
      en: 'Water temperature',
      fr: "Température de l'eau",
      de: 'Wassertemperatur',
      es: 'Temperatura del agua',
    },
  },
  { key: FEATURE.PH, icon: 'droplet', label: { en: 'pH', fr: 'pH', de: 'pH', es: 'pH' } },
  {
    key: FEATURE.ORP,
    icon: 'activity',
    label: { en: 'ORP', fr: 'Redox', de: 'Redox', es: 'Redox' },
  },
];

export function createWidgets(fetchImpl) {
  return {
    [POOL_STATUS_WIDGET]: {
      async get(gladys) {
        logger.debug(`onWidgetGet <- ${POOL_STATUS_WIDGET}`);
        const components = [];
        for (const poolId of poolIds().slice(0, MAX_POOLS)) {
          const states = readStates(poolData(poolId) ?? {});
          components.push({ type: 'text', text: poolName(poolId) });
          for (const tile of TILES) {
            if (tile.key in states) {
              components.push({
                type: 'value',
                label: tile.label,
                icon: tile.icon,
                device_feature: featureExternalId(gladys, poolId, tile.key),
              });
            }
          }
          components.push({
            type: 'button',
            label: {
              en: 'Toggle filtration',
              fr: 'Inverser la filtration',
              de: 'Filtration umschalten',
              es: 'Invertir la filtración',
            },
            icon: 'power',
            style: 'secondary',
            action: {
              key: ACTIONS.TOGGLE_FILTRATION,
              params: { device: deviceExternalId(gladys, poolId) },
            },
          });
        }
        if (components.length === 0) {
          components.push({
            type: 'text',
            text: {
              en: 'No pool yet: fill in your Vistapool account in the configuration.',
              fr: 'Aucune piscine : renseignez votre compte Vistapool dans la configuration.',
              de: 'Noch kein Pool: Vistapool-Konto in der Konfiguration eintragen.',
              es: 'Aún no hay piscina: indique su cuenta Vistapool en la configuración.',
            },
          });
        }
        return { ttl_seconds: 300, components };
      },

      async action(gladys, { actionKey, params, config }) {
        logger.info(`onWidgetAction <- ${POOL_STATUS_WIDGET}.${actionKey}`);
        if (actionKey !== ACTIONS.TOGGLE_FILTRATION) {
          throw new Error(`Unknown widget action: ${actionKey}`);
        }
        const poolId = findPoolId(gladys, { external_id: params.device });
        if (!poolId) throw new Error('Unknown pool');
        const on = !readStates(poolData(poolId) ?? {})[FEATURE.FILTRATION];
        await setPoolSwitch(gladys, poolId, FEATURE.FILTRATION, on, config, fetchImpl);
        return on
          ? {
              en: 'Filtration on.',
              fr: 'Filtration activée.',
              de: 'Filtration ein.',
              es: 'Filtración activada.',
            }
          : {
              en: 'Filtration off.',
              fr: 'Filtration arrêtée.',
              de: 'Filtration aus.',
              es: 'Filtración desactivada.',
            };
      },
    },
  };
}

export const WIDGETS = createWidgets();

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
