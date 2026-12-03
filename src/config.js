// -----------------------------------------------------------------------------
// Integration configuration.
//
// The configuration is filled in by the user in Gladys, from the `config_schema`
// declared in `gladys-assistant-integration.json`. The SDK fetches it
// (`gladys.getConfig()`) and notifies every change (`gladys.onConfigUpdated()`).
//
// This module provides the defaults and normalizes the received object, so the
// rest of the code never deals with `undefined`.
// -----------------------------------------------------------------------------

import { REGIONS } from './cloud.js';

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  region: 'eu',
  // Seconds between two reads of an air conditioner. Gladys polls at most once
  // a minute: slower intervals are applied by skipping polls (see
  // service.poll).
  poll_frequency: 120,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const region = typeof raw.region === 'string' && raw.region in REGIONS ? raw.region : undefined;
  const frequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    email: typeof raw.email === 'string' ? raw.email.trim() : '',
    password: typeof raw.password === 'string' ? raw.password : '',
    region: region ?? DEFAULT_CONFIG.region,
    // Config may arrive as a string from a form; never faster than the poll.
    poll_frequency: Number.isFinite(frequency)
      ? Math.max(60, frequency)
      : DEFAULT_CONFIG.poll_frequency,
  };
}
