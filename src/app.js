// -----------------------------------------------------------------------------
// Wiring of the integration to the SDK: every handler is registered BEFORE
// connect(). Kept out of index.js so the tests can run it on the SDK's fake
// Gladys.
// -----------------------------------------------------------------------------

import { logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './config.js';
import { buildDiscoveredDevices, createPoller, setValue } from './devices/index.js';
import { SmartTubClient } from './smarttub.js';
import { SCENE_ACTIONS } from './scenes.js';
import { WIDGETS, refreshWidgets } from './widgets.js';
import { t } from './i18n.js';

const NOT_CONFIGURED = t(
  'Enter the SmartTub email and password in the configuration.',
  "Renseignez l'e-mail et le mot de passe SmartTub dans la configuration.",
  'Geben Sie E-Mail und Passwort von SmartTub in der Konfiguration ein.',
  'Introduzca el correo y la contraseña de SmartTub en la configuración.',
);
const CONNECTION_FAILED = t(
  'Connection to SmartTub failed: check the email, the password and the logs.',
  'Connexion à SmartTub impossible : vérifiez e-mail, mot de passe et logs.',
  'Verbindung zu SmartTub fehlgeschlagen: E-Mail, Passwort und Logs prüfen.',
  'Fallo al conectar con SmartTub: revise correo, contraseña y registros.',
);

/**
 * Register the handlers on `gladys`.
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {{ client?: SmartTubClient }} [options]
 */
export function registerHandlers(gladys, { client = new SmartTubClient() } = {}) {
  let config = normalizeConfig();
  const pollDevice = createPoller();

  const applyConfig = (raw) => {
    config = normalizeConfig(raw);
    client.configure(config);
  };

  // Publish the devices of the account and report the connection status.
  async function synchronize() {
    if (!client.configured) {
      await gladys.setConnectionStatus(false, NOT_CONFIGURED);
      return;
    }
    try {
      await gladys.publishDiscoveredDevices(await buildDiscoveredDevices(gladys, client));
      await gladys.setConnectionStatus(true);
    } catch (err) {
      logger.error(`SmartTub synchronization failed: ${err.message}`);
      await gladys.setConnectionStatus(false, CONNECTION_FAILED);
    }
  }

  gladys.onScanRequest(async () => {
    logger.info('onScanRequest -> publishing the spas of the account');
    if (!client.configured) {
      throw new Error('SmartTub email and password are not configured');
    }
    await gladys.publishDiscoveredDevices(await buildDiscoveredDevices(gladys, client));
  });

  gladys.onSetValue(async (device, feature, value) => {
    logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
    await setValue(gladys, client, device, feature, value);
  });

  gladys.onPoll(async (device) => {
    if (!(await pollDevice(gladys, client, device, config))) {
      logger.debug(`onPoll skipped (not due) for ${device.external_id}`);
    }
  });

  gladys.onAction('test_connection', async () => {
    const spas = await client.listSpas();
    return t(
      `Connected: ${spas.length} spa(s) found.`,
      `Connecté : ${spas.length} spa(s) trouvé(s).`,
      `Verbunden: ${spas.length} Spa(s) gefunden.`,
      `Conectado: ${spas.length} spa(s) encontrado(s).`,
    );
  });

  for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
    gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, client }));
  }

  for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
    gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, client }));
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings, values }) =>
      widget.action(gladys, { actionKey, params, settings, values, client }),
    );
  }

  gladys.onConfigUpdated(async (newConfig) => {
    logger.info('onConfigUpdated -> new configuration received');
    applyConfig(newConfig);
    await synchronize();
    refreshWidgets(gladys);
  });

  gladys.on('connected', async () => {
    try {
      applyConfig(await gladys.getConfig());
      await synchronize();
      refreshWidgets(gladys);
    } catch (err) {
      logger.error(`Post-connection initialization failed: ${err.message}`);
      await gladys.setConnectionStatus(false, CONNECTION_FAILED).catch(() => {});
    }
  });

  gladys.handleShutdown((signal) => {
    logger.info(`Received ${signal} -> graceful shutdown`);
  });
}
