// -----------------------------------------------------------------------------
// The integration's runtime state: the cloud session, the air conditioners the
// account owns, and their last known parameters.
//
// index.js wires the SDK handlers to this object; the scene actions and the
// widget read it too. It is a factory (not a singleton) so each test gets its
// own, with a fake cloud client and no network.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { createCloudClient } from './cloud.js';
import {
  FEATURE,
  buildDevice,
  deviceExternalId,
  gladysModeOf,
  modeParams,
  paramsForFeature,
  statesFromParams,
  temperatureParams,
} from './devices/airConditioner.js';

const logger = createLogger({ name: 'service' });

// Scene trigger keys, as declared in the manifest.
export const AC_ERROR_TRIGGER = 'ac_error';
export const AC_CONNECTION_TRIGGER = 'ac_connection_changed';
export const SCENE_TRIGGER_KEYS = [AC_ERROR_TRIGGER, AC_CONNECTION_TRIGGER];

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = 30_000;
const HEARTBEAT_MS = 30 * 60 * 1000;

export function createService({ createClient = createCloudClient } = {}) {
  let client = null;
  // endpointId -> { aux, online, params, errorCode, lastRead }
  const units = new Map();

  const unitByExternalId = (gladys, externalId) =>
    [...units.values()].find(
      (unit) => deviceExternalId(gladys, unit.aux.endpointId) === externalId,
    );

  function requireUnit(gladys, externalId) {
    const unit = unitByExternalId(gladys, externalId);
    if (!unit) {
      throw new Error(`Unknown air conditioner: ${externalId}`);
    }
    return unit;
  }

  async function fireConnection(gladys, unit, online) {
    await gladys.publishSceneEvent(AC_CONNECTION_TRIGGER, {
      device: deviceExternalId(gladys, unit.aux.endpointId),
      online,
    });
  }

  // One event per transition, never on the first observation: a restart of the
  // integration must not trigger every scene bound to "offline".
  async function noteOnline(gladys, unit, online) {
    const changed = unit.online !== undefined && unit.online !== online;
    unit.online = online;
    if (changed) {
      await fireConnection(gladys, unit, online);
    }
  }

  async function noteError(gladys, unit, params) {
    if (params.err_flag === undefined) {
      return;
    }
    const code = params.err_flag ? Number(params.ac_errcode1 ?? 0) : 0;
    const changed = unit.errorCode !== undefined && unit.errorCode !== code && code !== 0;
    unit.errorCode = code;
    if (changed) {
      await gladys.publishSceneEvent(AC_ERROR_TRIGGER, {
        device: deviceExternalId(gladys, unit.aux.endpointId),
        error_code: code,
      });
    }
  }

  async function publishParams(gladys, unit, params) {
    unit.params = { ...unit.params, ...params };
    const states = statesFromParams(gladys, unit.aux.endpointId, params);
    if (states.length > 0) {
      await gladys.publishChangedStates(states, { heartbeat: HEARTBEAT_MS });
    }
    await noteError(gladys, unit, params);
  }

  return {
    get configured() {
      return client !== null;
    },

    /** Log in with the configured account. Throws an AuxCloudError. */
    async connect(config) {
      units.clear();
      client = null;
      if (!config.email || !config.password) {
        return false;
      }
      const fresh = createClient({ region: config.region });
      await fresh.login({ email: config.email, password: config.password });
      client = fresh;
      return true;
    },

    /** Re-read the account's devices from the cloud. Resolves their count. */
    async syncDevices() {
      if (!client) {
        return 0;
      }
      const listed = await client.listDevices();
      const kept = new Set(listed.map((device) => device.endpointId));
      for (const id of [...units.keys()]) {
        if (!kept.has(id)) {
          units.delete(id);
        }
      }
      for (const aux of listed) {
        const known = units.get(aux.endpointId);
        units.set(aux.endpointId, {
          aux,
          online: known?.online ?? aux.online,
          params: known?.params ?? {},
          errorCode: known?.errorCode,
          lastRead: known?.lastRead,
        });
      }
      return units.size;
    },

    discoveredDevices(gladys) {
      return [...units.values()].map((unit) => buildDevice(gladys, unit.aux));
    },

    /** Snapshot for the widget: name, online flag, last parameters. */
    summaries(gladys) {
      return [...units.values()].map((unit) => ({
        externalId: deviceExternalId(gladys, unit.aux.endpointId),
        name: unit.aux.friendlyName || 'AUX',
        online: unit.online !== false,
        power: unit.params.pwr === 1,
        mode: gladysModeOf(unit.params),
        target: typeof unit.params.temp === 'number' ? unit.params.temp / 10 : undefined,
        room:
          typeof unit.params.envtemp === 'number' && unit.params.envtemp !== 0
            ? unit.params.envtemp / 10
            : undefined,
      }));
    },

    /** Read one unit (online flag + parameters) and publish what changed. */
    async refreshDevice(gladys, externalId) {
      const unit = requireUnit(gladys, externalId);
      const states = await client.queryStates([unit.aux]);
      const online = states.get(unit.aux.endpointId) === true;
      await noteOnline(gladys, unit, online);
      if (online) {
        await publishParams(gladys, unit, await client.getParams(unit.aux));
      }
      unit.lastRead = Date.now();
    },

    /**
     * `onPoll` dispatcher: Gladys polls once a minute, the user's refresh
     * interval is applied by skipping the polls in between. Resolves `true`
     * when the unit was read. A failed read is retried at the next poll.
     */
    async poll(gladys, device, config) {
      if (!client) {
        return false;
      }
      const unit = unitByExternalId(gladys, device.external_id);
      if (!unit) {
        return false;
      }
      if (
        unit.lastRead !== undefined &&
        Date.now() - unit.lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
      ) {
        return false;
      }
      await this.refreshDevice(gladys, device.external_id);
      return true;
    },

    /** Refresh every unit; one failing unit does not stop the others. */
    async refreshAll(gladys) {
      let refreshed = 0;
      for (const unit of units.values()) {
        try {
          await this.refreshDevice(gladys, deviceExternalId(gladys, unit.aux.endpointId));
          refreshed += 1;
        } catch (err) {
          logger.warn(`Refresh of ${unit.aux.endpointId} failed: ${err.message}`);
        }
      }
      return refreshed;
    },

    /** `onSetValue`: write the parameter behind one Gladys feature. */
    async setValue(gladys, device, feature, value) {
      const unit = requireUnit(gladys, device.external_id);
      const ids = gladys.externalIds('ac', unit.aux.endpointId);
      const key = Object.values(FEATURE).find(
        (candidate) => ids.feature(candidate) === feature.external_id,
      );
      if (!key) {
        throw new Error(`Unknown feature ${feature.external_id}`);
      }
      const values = paramsForFeature(key, value);
      const answer = await client.setParams(unit.aux, values);
      // Some units answer with an empty body: the command itself succeeded, so
      // the written values stand in for the missing readback.
      await publishParams(gladys, unit, { ...values, ...answer });
    },

    /**
     * Scene action: apply any of power, mode (Gladys value) and temperature in
     * a single cloud command. Resolves the parameters that were written.
     */
    async applySettings(gladys, externalId, { power, mode, temperature }) {
      const unit = requireUnit(gladys, externalId);
      const values = {
        ...(power === undefined ? {} : { pwr: power ? 1 : 0 }),
        ...(mode === undefined ? {} : modeParams(mode)),
        ...(temperature === undefined ? {} : temperatureParams(temperature)),
      };
      if (Object.keys(values).length === 0) {
        return {};
      }
      const answer = await client.setParams(unit.aux, values);
      await publishParams(gladys, unit, { ...values, ...answer });
      return values;
    },
  };
}
