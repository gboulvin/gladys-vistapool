// -----------------------------------------------------------------------------
// Entry point of the Vistapool integration: wires the SDK to the pool module
// (src/devices/pool.js). Handlers are registered BEFORE connect().
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { buildDiscoveredDevices, createPoller, setDeviceValue } from './src/devices/index.js';
import { hasCredentials } from './src/devices/pool.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';
import { createConnectedListener } from './src/lifecycle.js';

const gladys = new GladysIntegration();
let config = normalizeConfig();

const NOT_CONFIGURED = {
  en: 'Enter your Vistapool email and password in the configuration.',
  fr: 'Renseignez votre e-mail et votre mot de passe Vistapool dans la configuration.',
  de: 'Geben Sie Ihre Vistapool-E-Mail und Ihr Passwort in der Konfiguration ein.',
  es: 'Indique su correo y contraseña de Vistapool en la configuración.',
};
const LOGIN_FAILED = {
  en: 'Vistapool login failed, check your email and password.',
  fr: 'Connexion à Vistapool impossible : vérifiez votre e-mail et votre mot de passe.',
  de: 'Vistapool-Anmeldung fehlgeschlagen: E-Mail und Passwort prüfen.',
  es: 'Error de conexión a Vistapool: compruebe su correo y contraseña.',
};

// Log in, publish the pools of the account and report the connection status.
async function publishPools() {
  if (!hasCredentials(config)) {
    await gladys.setConnectionStatus(false, NOT_CONFIGURED);
    return;
  }
  try {
    await gladys.publishDiscoveredDevices(await buildDiscoveredDevices(gladys, config));
    await gladys.setConnectionStatus(true);
  } catch (err) {
    // Never log the credentials: the message of the error is enough.
    logger.error(`Vistapool login or discovery failed: ${err.message}`);
    await gladys.setConnectionStatus(false, LOGIN_FAILED);
  }
  refreshWidgets(gladys);
}

gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await publishPools();
});

gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await setDeviceValue(gladys, { device, feature, value, config });
});

// Gladys polls once a minute; the poller applies the user's refresh interval.
const pollDevice = createPoller();
gladys.onPoll(async (device) => {
  await pollDevice(gladys, device, config);
});

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, config }),
  );
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  await publishPools();
});

gladys.on(
  'connected',
  createConnectedListener(gladys, {
    configure: (newConfig) => {
      config = normalizeConfig(newConfig);
    },
    start: publishPools,
  }),
);

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Vistapool integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
