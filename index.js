// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration "AUX (climatiseurs)".
//
// This file only wires the SDK to the code in src/: it registers every handler
// BEFORE connect(), then connects. The SDK reads GLADYS_HOST_API_URL,
// GLADYS_INTEGRATION_TOKEN and GLADYS_INTEGRATION_SELECTOR by itself.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { createService } from './src/service.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';
import { describeError, startService } from './src/startup.js';

const gladys = new GladysIntegration();
const service = createService();
let config = normalizeConfig();

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> refreshing the devices from the AUX cloud');
  await service.syncDevices();
  await gladys.publishDiscoveredDevices(service.discoveredDevices(gladys));
});

// --- Command: the user acts on a controllable feature ------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  // A throw makes the SDK acknowledge success:false to Gladys.
  await service.setValue(gladys, device, feature, value);
});

// --- Polling: Gladys polls the devices published with a poll_frequency -------
gladys.onPoll(async (device) => {
  if (!(await service.poll(gladys, device, config))) {
    logger.debug(`onPoll skipped for ${device.external_id}`);
  }
});

// --- Manifest action: the "Test the connection" button -----------------------
gladys.onAction('test_connection', async () => {
  const count = await service.connect(config).then(async (connected) => {
    if (!connected) {
      throw new Error('Fill in the e-mail and the password first.');
    }
    return service.syncDevices();
  });
  return {
    en: `Connected: ${count} air conditioner(s) found.`,
    fr: `Connecté : ${count} climatiseur(s) trouvé(s).`,
    de: `Verbunden: ${count} Klimaanlage(n) gefunden.`,
    es: `Conectado: ${count} aire(s) acondicionado(s) encontrado(s).`,
  };
});

// --- Scene actions ------------------------------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, service, config }));
}

// --- Dashboard widgets --------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, service, config }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, service, config }),
    );
  }
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  await startService(gladys, service, config);
  refreshWidgets(gladys);
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await startService(gladys, service, config);
    refreshWidgets(gladys);
  } catch (err) {
    logger.error('Post-connection initialization failed', describeError(err));
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Initialisierung fehlgeschlagen, siehe Logs der Integration.',
        es: 'La inicialización falló, consulta los registros de la integración.',
      })
      .catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the AUX (climatiseurs) integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
