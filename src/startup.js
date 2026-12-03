// Log in, publish the devices and report the connection status. Shared by the
// "connected" and "config updated" paths of index.js, and testable on its own.

import { logger } from '@gladysassistant/integration-sdk';

const STATUS_MESSAGES = {
  not_configured: {
    en: 'Enter the AUX account e-mail and password in the configuration.',
    fr: 'Saisissez l’e-mail et le mot de passe du compte AUX dans la configuration.',
    de: 'E-Mail und Passwort des AUX-Kontos in der Konfiguration eintragen.',
    es: 'Introduce el correo y la contraseña de la cuenta AUX en la configuración.',
  },
  auth: {
    en: 'The AUX cloud refused the e-mail or the password.',
    fr: 'Le cloud AUX a refusé l’e-mail ou le mot de passe.',
    de: 'Die AUX-Cloud hat E-Mail oder Passwort abgelehnt.',
    es: 'La nube de AUX rechazó el correo o la contraseña.',
  },
  network: {
    en: 'The AUX cloud is unreachable, retrying at the next configuration update.',
    fr: 'Le cloud AUX est injoignable, nouvel essai à la prochaine mise à jour de la configuration.',
    de: 'Die AUX-Cloud ist nicht erreichbar, neuer Versuch bei der nächsten Konfigurationsänderung.',
    es: 'La nube de AUX no responde; se reintentará en la próxima actualización de la configuración.',
  },
};

// Never log the raw error of a login: keep to its kind and message.
export function describeError(err) {
  return `${err?.kind ?? 'error'}: ${err?.message ?? err}`;
}

/**
 * Connect the service with the config, publish the devices it finds and tell
 * Gladys how it went. Resolves `true` when the cloud session is up.
 */
export async function startService(gladys, service, config) {
  let connected;
  try {
    connected = await service.connect(config);
    if (!connected) {
      await gladys.setConnectionStatus(false, STATUS_MESSAGES.not_configured);
      return false;
    }
    await service.syncDevices();
  } catch (err) {
    logger.error(`AUX cloud connection failed (${describeError(err)})`);
    const message = err?.kind === 'auth' ? STATUS_MESSAGES.auth : STATUS_MESSAGES.network;
    await gladys.setConnectionStatus(false, message);
    return false;
  }
  // publishDiscoveredDevices is idempotent (upsert by external_id).
  await gladys.publishDiscoveredDevices(service.discoveredDevices(gladys));
  await gladys.setConnectionStatus(true);
  return true;
}
