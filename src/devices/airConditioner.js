// -----------------------------------------------------------------------------
// Device type: AUX AIR CONDITIONER (AC Freedom).
//
// Pure functions: how an AUX cloud device (its parameters `pwr`, `ac_mode`,
// `temp`...) maps to a Gladys device and back. No network here, see
// src/cloud.js and src/service.js.
//
// The external id is built from the `endpointId` the cloud gives the unit
// (never its name, which the user can change in the app): it is forever.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'ac';

export const FEATURE = {
  POWER: 'power',
  MODE: 'mode',
  TARGET_TEMPERATURE: 'target-temperature',
  ROOM_TEMPERATURE: 'room-temperature',
  FAN_SPEED: 'fan-speed',
  SWING_VERTICAL: 'swing-vertical',
  SWING_HORIZONTAL: 'swing-horizontal',
};

// Gladys' air-conditioning modes (auto 0, cooling 1, heating 2, drying 3, fan 4)
// against the AUX `ac_mode` values (cooling 0, heating 1, drying 2, fan 3, auto 4).
export const GLADYS_MODE = { AUTO: 0, COOLING: 1, HEATING: 2, DRYING: 3, FAN: 4 };
const AUX_TO_GLADYS_MODE = new Map([
  [0, GLADYS_MODE.COOLING],
  [1, GLADYS_MODE.HEATING],
  [2, GLADYS_MODE.DRYING],
  [3, GLADYS_MODE.FAN],
  [4, GLADYS_MODE.AUTO],
]);
const GLADYS_TO_AUX_MODE = new Map([...AUX_TO_GLADYS_MODE].map(([aux, gladys]) => [gladys, aux]));

export const MIN_TEMPERATURE = 16;
export const MAX_TEMPERATURE = 32;
// AUX fan speeds (`ac_mark`): auto 0, low 1, medium 2, high 3, turbo 4, mute 5.
const MAX_FAN_SPEED = 5;

export function deviceExternalId(gladys, endpointId) {
  return gladys.externalIds(DEVICE_TYPE, endpointId).device;
}

/** The Gladys discovery payload of one AUX device (an entry of the cloud list). */
export function buildDevice(gladys, auxDevice) {
  const ids = gladys.externalIds(DEVICE_TYPE, auxDevice.endpointId);
  const feature = (key, name, category, type, extra) => ({
    name,
    external_id: ids.feature(key),
    category,
    type,
    min: 0,
    max: 1,
    read_only: false,
    has_feedback: true,
    keep_history: true,
    ...extra,
  });
  return {
    name: auxDevice.friendlyName || 'AUX air conditioner',
    external_id: ids.device,
    // The cloud has no push channel here: Gladys polls once a minute and the
    // refresh interval of the config is applied by skipping polls.
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      feature(
        FEATURE.POWER,
        'Power',
        DEVICE_FEATURE_CATEGORIES.AIR_CONDITIONING,
        DEVICE_FEATURE_TYPES.AIR_CONDITIONING.BINARY,
      ),
      feature(
        FEATURE.MODE,
        'Mode',
        DEVICE_FEATURE_CATEGORIES.AIR_CONDITIONING,
        DEVICE_FEATURE_TYPES.AIR_CONDITIONING.MODE,
        { min: GLADYS_MODE.AUTO, max: GLADYS_MODE.FAN },
      ),
      feature(
        FEATURE.TARGET_TEMPERATURE,
        'Target temperature',
        DEVICE_FEATURE_CATEGORIES.AIR_CONDITIONING,
        DEVICE_FEATURE_TYPES.AIR_CONDITIONING.TARGET_TEMPERATURE,
        { unit: DEVICE_FEATURE_UNITS.CELSIUS, min: MIN_TEMPERATURE, max: MAX_TEMPERATURE },
      ),
      feature(
        FEATURE.ROOM_TEMPERATURE,
        'Room temperature',
        DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
        DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        { unit: DEVICE_FEATURE_UNITS.CELSIUS, min: -20, max: 60, read_only: true },
      ),
      feature(
        FEATURE.FAN_SPEED,
        'Fan speed',
        DEVICE_FEATURE_CATEGORIES.AIR_CONDITIONING,
        DEVICE_FEATURE_TYPES.AIR_CONDITIONING.FAN_SPEED,
        { min: 0, max: MAX_FAN_SPEED },
      ),
      feature(
        FEATURE.SWING_VERTICAL,
        'Vertical swing',
        DEVICE_FEATURE_CATEGORIES.AIR_CONDITIONING,
        DEVICE_FEATURE_TYPES.AIR_CONDITIONING.SWING_VERTICAL,
      ),
      feature(
        FEATURE.SWING_HORIZONTAL,
        'Horizontal swing',
        DEVICE_FEATURE_CATEGORIES.AIR_CONDITIONING,
        DEVICE_FEATURE_TYPES.AIR_CONDITIONING.SWING_HORIZONTAL,
      ),
    ],
  };
}

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);

/**
 * Gladys states for the parameters the cloud returned. Only the parameters
 * present are published: a unit without swing simply never reports it.
 */
export function statesFromParams(gladys, endpointId, params) {
  const ids = gladys.externalIds(DEVICE_TYPE, endpointId);
  const states = [];
  const push = (key, state) => states.push({ device_feature_external_id: ids.feature(key), state });
  if (isNumber(params.pwr)) {
    push(FEATURE.POWER, params.pwr ? 1 : 0);
  }
  if (AUX_TO_GLADYS_MODE.has(params.ac_mode)) {
    push(FEATURE.MODE, AUX_TO_GLADYS_MODE.get(params.ac_mode));
  }
  // Temperatures travel in tenths of a degree.
  if (isNumber(params.temp)) {
    push(FEATURE.TARGET_TEMPERATURE, params.temp / 10);
  }
  // 0 is what a unit that is off reports when it has no reading.
  if (isNumber(params.envtemp) && params.envtemp !== 0) {
    push(FEATURE.ROOM_TEMPERATURE, params.envtemp / 10);
  }
  if (isNumber(params.ac_mark)) {
    push(FEATURE.FAN_SPEED, params.ac_mark);
  }
  if (isNumber(params.ac_vdir)) {
    push(FEATURE.SWING_VERTICAL, params.ac_vdir ? 1 : 0);
  }
  if (isNumber(params.ac_hdir)) {
    push(FEATURE.SWING_HORIZONTAL, params.ac_hdir ? 1 : 0);
  }
  return states;
}

const clampTemperature = (celsius) =>
  Math.min(MAX_TEMPERATURE, Math.max(MIN_TEMPERATURE, Number(celsius)));

/** AUX parameters writing a target temperature (half degrees, in tenths). */
export function temperatureParams(celsius) {
  if (!Number.isFinite(Number(celsius))) {
    throw new Error(`Invalid temperature: ${celsius}`);
  }
  return { temp: Math.round(clampTemperature(celsius) * 2) * 5 };
}

/** AUX parameters writing a Gladys mode. */
export function modeParams(gladysMode) {
  if (!GLADYS_TO_AUX_MODE.has(Number(gladysMode))) {
    throw new Error(`Unknown air conditioning mode: ${gladysMode}`);
  }
  return { ac_mode: GLADYS_TO_AUX_MODE.get(Number(gladysMode)) };
}

/** AUX parameters writing the value of one Gladys feature, by its key. */
export function paramsForFeature(featureKey, value) {
  switch (featureKey) {
    case FEATURE.POWER:
      return { pwr: Number(value) ? 1 : 0 };
    case FEATURE.MODE:
      return modeParams(value);
    case FEATURE.TARGET_TEMPERATURE:
      return temperatureParams(value);
    case FEATURE.FAN_SPEED: {
      const speed = Math.round(Number(value));
      if (!(speed >= 0 && speed <= MAX_FAN_SPEED)) {
        throw new Error(`Invalid fan speed: ${value}`);
      }
      return { ac_mark: speed };
    }
    case FEATURE.SWING_VERTICAL:
      return { ac_vdir: Number(value) ? 1 : 0 };
    case FEATURE.SWING_HORIZONTAL:
      return { ac_hdir: Number(value) ? 1 : 0 };
    default:
      throw new Error(`The feature "${featureKey}" cannot be controlled`);
  }
}

/** Human-readable mode, for the widget (multi-language object). */
export const MODE_LABELS = {
  [GLADYS_MODE.AUTO]: { en: 'Auto', fr: 'Auto', de: 'Automatik', es: 'Automático' },
  [GLADYS_MODE.COOLING]: { en: 'Cooling', fr: 'Froid', de: 'Kühlen', es: 'Frío' },
  [GLADYS_MODE.HEATING]: { en: 'Heating', fr: 'Chaud', de: 'Heizen', es: 'Calor' },
  [GLADYS_MODE.DRYING]: { en: 'Dry', fr: 'Déshumidification', de: 'Entfeuchten', es: 'Seco' },
  [GLADYS_MODE.FAN]: { en: 'Fan', fr: 'Ventilation', de: 'Lüften', es: 'Ventilador' },
};

export function gladysModeOf(params) {
  return AUX_TO_GLADYS_MODE.get(params.ac_mode);
}
