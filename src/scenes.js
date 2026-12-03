// -----------------------------------------------------------------------------
// Scene actions (SDK v0.14+, Gladys 5.1+).
//
// Each action is declared in the manifest `scene_actions` and handled here by
// the same `key`; index.js registers them with `gladys.onSceneAction`. The
// handler receives the RESOLVED fields and returns the declared scalar
// `outputs`. Throwing fails this action only.
//
// Scene TRIGGERS are fired by the service (src/service.js) when it sees the
// event. Never fire one as a consequence of an action received here: a scene
// bound to it would loop through the integration.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Apply power / mode / temperature to one air conditioner in one command.
  async set_air_conditioner(gladys, { fields, service }) {
    logger.info(`Scene action set_air_conditioner <- ${fields.device}`);
    const settings = {
      power: fields.power === undefined || fields.power === '' ? undefined : fields.power === 'on',
      mode: fields.mode === undefined || fields.mode === '' ? undefined : Number(fields.mode),
      temperature:
        fields.temperature === undefined || fields.temperature === null
          ? undefined
          : Number(fields.temperature),
    };
    const written = await service.applySettings(gladys, fields.device, settings);
    return { applied: Object.keys(written).length > 0 };
  },

  // Read every unit from the cloud now, instead of waiting for the next poll.
  async refresh_air_conditioners(gladys, { service }) {
    logger.info('Scene action refresh_air_conditioners');
    return { refreshed: await service.refreshAll(gladys) };
  },
};
