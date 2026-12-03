import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  FEATURE,
  GLADYS_MODE,
  buildDevice,
  paramsForFeature,
  statesFromParams,
  temperatureParams,
} from '../src/devices/airConditioner.js';
import { AUX_UNIT } from './helpers.js';

const gladys = createFakeGladys();

test('Gladys accepts the discovery payload', async () => {
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices([buildDevice(fresh, AUX_UNIT)]);
  assert.equal(fresh.fake.discoveredDevices.length, 1);
});

test('the device is named after the unit and keyed by its endpoint id', () => {
  const device = buildDevice(gladys, AUX_UNIT);
  assert.equal(device.name, 'Living room');
  assert.equal(device.external_id, gladys.externalIds('ac', AUX_UNIT.endpointId).device);
});

test('every feature carries the columns Gladys needs to create it', () => {
  for (const feature of buildDevice(gladys, AUX_UNIT).features) {
    const where = feature.name;
    assert.ok(feature.name.length > 0, `${where}: name`);
    assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max), `${where}: range`);
    assert.ok(feature.min <= feature.max, `${where}: min <= max`);
    assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
    assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
  }
});

test('the device is polled once a minute', () => {
  const device = buildDevice(gladys, AUX_UNIT);
  assert.equal(device.should_poll, true);
  assert.equal(device.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
});

test('AUX parameters become Gladys states (tenths of degrees, mode remapped)', () => {
  const ids = gladys.externalIds('ac', AUX_UNIT.endpointId);
  const states = new Map(
    statesFromParams(gladys, AUX_UNIT.endpointId, {
      pwr: 1,
      ac_mode: 1,
      temp: 245,
      envtemp: 261,
      ac_mark: 2,
      ac_vdir: 1,
      ac_hdir: 0,
    }).map((s) => [s.device_feature_external_id, s.state]),
  );
  assert.equal(states.get(ids.feature(FEATURE.POWER)), 1);
  assert.equal(states.get(ids.feature(FEATURE.MODE)), GLADYS_MODE.HEATING);
  assert.equal(states.get(ids.feature(FEATURE.TARGET_TEMPERATURE)), 24.5);
  assert.equal(states.get(ids.feature(FEATURE.ROOM_TEMPERATURE)), 26.1);
  assert.equal(states.get(ids.feature(FEATURE.FAN_SPEED)), 2);
  assert.equal(states.get(ids.feature(FEATURE.SWING_VERTICAL)), 1);
  assert.equal(states.get(ids.feature(FEATURE.SWING_HORIZONTAL)), 0);
});

test('a missing or empty reading publishes nothing', () => {
  assert.deepEqual(statesFromParams(gladys, AUX_UNIT.endpointId, {}), []);
  const ids = gladys.externalIds('ac', AUX_UNIT.endpointId);
  const states = statesFromParams(gladys, AUX_UNIT.endpointId, { envtemp: 0 });
  assert.ok(
    !states.some((s) => s.device_feature_external_id === ids.feature(FEATURE.ROOM_TEMPERATURE)),
  );
});

test('commands become AUX parameters', () => {
  assert.deepEqual(paramsForFeature(FEATURE.POWER, 1), { pwr: 1 });
  assert.deepEqual(paramsForFeature(FEATURE.POWER, 0), { pwr: 0 });
  assert.deepEqual(paramsForFeature(FEATURE.MODE, GLADYS_MODE.COOLING), { ac_mode: 0 });
  assert.deepEqual(paramsForFeature(FEATURE.MODE, GLADYS_MODE.AUTO), { ac_mode: 4 });
  assert.deepEqual(paramsForFeature(FEATURE.TARGET_TEMPERATURE, 22.5), { temp: 225 });
  assert.deepEqual(paramsForFeature(FEATURE.FAN_SPEED, 3), { ac_mark: 3 });
  assert.deepEqual(paramsForFeature(FEATURE.SWING_VERTICAL, 1), { ac_vdir: 1 });
});

test('temperatures are clamped to the supported range, in half degrees', () => {
  assert.deepEqual(temperatureParams(5), { temp: 160 });
  assert.deepEqual(temperatureParams(50), { temp: 320 });
  assert.deepEqual(temperatureParams(21.7), { temp: 215 });
  assert.throws(() => temperatureParams('hot'), /Invalid temperature/);
});

test('invalid commands are refused', () => {
  assert.throws(() => paramsForFeature(FEATURE.MODE, 9), /Unknown air conditioning mode/);
  assert.throws(() => paramsForFeature(FEATURE.FAN_SPEED, 12), /Invalid fan speed/);
  assert.throws(() => paramsForFeature(FEATURE.ROOM_TEMPERATURE, 1), /cannot be controlled/);
});
