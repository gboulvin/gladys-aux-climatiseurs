import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { AC_CONNECTION_TRIGGER, AC_ERROR_TRIGGER } from '../src/service.js';
import { AUX_UNIT, readyService } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const declaration = (key) => manifest.scene_actions.find((a) => a.key === key);

test('set_air_conditioner writes power, mode and temperature in one command', async () => {
  const gladys = createFakeGladys();
  const { service, calls } = await readyService(gladys);
  const device = gladys.externalIds('ac', AUX_UNIT.endpointId).device;
  const out = await SCENE_ACTIONS.set_air_conditioner(gladys, {
    fields: { device, power: 'on', mode: '2', temperature: 21 },
    service,
  });
  assert.deepEqual(calls.set, [{ pwr: 1, ac_mode: 1, temp: 210 }]);
  assert.deepEqual(out, { applied: true });
  assert.equal(gladys.fake.lastState(`${device}:target-temperature`), 21);
  for (const key of Object.keys(out)) {
    assert.ok(declaration('set_air_conditioner').outputs.some((o) => o.key === key));
  }
});

test('set_air_conditioner with only a device changes nothing', async () => {
  const gladys = createFakeGladys();
  const { service, calls } = await readyService(gladys);
  const device = gladys.externalIds('ac', AUX_UNIT.endpointId).device;
  const out = await SCENE_ACTIONS.set_air_conditioner(gladys, { fields: { device }, service });
  assert.deepEqual(out, { applied: false });
  assert.equal(calls.set.length, 0);
});

test('set_air_conditioner fails for an unknown device', async () => {
  const gladys = createFakeGladys();
  const { service } = await readyService(gladys);
  await assert.rejects(
    SCENE_ACTIONS.set_air_conditioner(gladys, { fields: { device: 'nope' }, service }),
    /Unknown air conditioner/,
  );
});

test('refresh_air_conditioners reads every unit', async () => {
  const gladys = createFakeGladys();
  const { service, calls } = await readyService(gladys);
  assert.deepEqual(await SCENE_ACTIONS.refresh_air_conditioners(gladys, { service }), {
    refreshed: 1,
  });
  assert.equal(calls.get, 1);
});

test('a connection change fires one event, never on the first observation', async () => {
  const gladys = createFakeGladys();
  const { service, state } = await readyService(gladys);
  const device = gladys.externalIds('ac', AUX_UNIT.endpointId).device;
  await service.refreshDevice(gladys, device);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'still online: nothing to say');

  state.online = false;
  await service.refreshDevice(gladys, device);
  state.online = true;
  await service.refreshDevice(gladys, device);
  const events = gladys.fake.sceneEvents.filter((e) => e.key === AC_CONNECTION_TRIGGER);
  assert.equal(events.length, 2);
  assert.equal(events[0].data.online, false);
  assert.equal(events[0].data.device, device);
  assert.equal(events[1].data.online, true);
});

test('an error code fires one event when it appears, none while it stays', async () => {
  const gladys = createFakeGladys();
  const { service, state } = await readyService(gladys, { params: { err_flag: 0 } });
  const device = gladys.externalIds('ac', AUX_UNIT.endpointId).device;
  await service.refreshDevice(gladys, device);
  state.params.err_flag = 1;
  state.params.ac_errcode1 = 12;
  await service.refreshDevice(gladys, device);
  await service.refreshDevice(gladys, device);
  const events = gladys.fake.sceneEvents.filter((e) => e.key === AC_ERROR_TRIGGER);
  assert.equal(events.length, 1);
  assert.equal(events[0].data.error_code, 12);
});
