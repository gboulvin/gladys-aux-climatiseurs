import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createService } from '../src/service.js';
import { startService } from '../src/startup.js';
import { AuxCloudError } from '../src/cloud.js';
import { AUX_UNIT, fakeClient, readyService } from './helpers.js';

const config = { email: 'me@example.com', password: 'pw', region: 'eu', poll_frequency: 120 };

test('without credentials the service stays idle and says so', async () => {
  const gladys = createFakeGladys();
  const service = createService();
  assert.equal(await startService(gladys, service, { ...config, password: '' }), false);
  assert.equal(gladys.fake.connectionStatus.connected, false);
});

test('startService logs in, publishes the devices and reports connected', async () => {
  const gladys = createFakeGladys();
  const { client, calls } = fakeClient();
  const service = createService({ createClient: () => client });
  assert.equal(await startService(gladys, service, config), true);
  assert.deepEqual(calls.login, [{ email: 'me@example.com', password: 'pw' }]);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('a refused login reports a disconnected status without throwing', async () => {
  const gladys = createFakeGladys();
  const service = createService({
    createClient: () => ({
      login: async () => {
        throw new AuxCloudError('refused', { kind: 'auth' });
      },
    }),
  });
  assert.equal(await startService(gladys, service, config), false);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.en, /refused the e-mail/);
});

test('onSetValue writes the parameter and publishes the new state', async () => {
  const gladys = createFakeGladys();
  const { service, calls } = await readyService(gladys);
  const ids = gladys.externalIds('ac', AUX_UNIT.endpointId);
  await service.setValue(
    gladys,
    { external_id: ids.device },
    { external_id: ids.feature('power') },
    0,
  );
  assert.deepEqual(calls.set, [{ pwr: 0 }]);
  assert.equal(gladys.fake.lastState(ids.feature('power')), 0);
});

test('a command on an unknown feature is refused', async () => {
  const gladys = createFakeGladys();
  const { service } = await readyService(gladys);
  const ids = gladys.externalIds('ac', AUX_UNIT.endpointId);
  await assert.rejects(
    service.setValue(gladys, { external_id: ids.device }, { external_id: 'ac:x:y' }, 1),
    /Unknown feature/,
  );
});

test('the poller reads a unit at the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const gladys = createFakeGladys();
  const { service, calls } = await readyService(gladys);
  const device = { external_id: gladys.externalIds('ac', AUX_UNIT.endpointId).device };
  const cfg = { poll_frequency: 300 };

  assert.equal(await service.poll(gladys, device, cfg), true);
  for (let minute = 1; minute < 5; minute += 1) {
    t.mock.timers.tick(60_000);
    assert.equal(await service.poll(gladys, device, cfg), false, `skipped at ${minute} min`);
  }
  t.mock.timers.tick(60_000 - 50);
  assert.equal(await service.poll(gladys, device, cfg), true);
  assert.equal(calls.get, 2);
  assert.equal(gladys.fake.lastState(`${device.external_id}:target-temperature`), 24);
});

test('a failed read is retried at the next poll', async () => {
  const gladys = createFakeGladys();
  const fake = fakeClient();
  const service = createService({ createClient: () => fake.client });
  await service.connect(config);
  await service.syncDevices();
  const device = { external_id: gladys.externalIds('ac', AUX_UNIT.endpointId).device };
  const getParams = fake.client.getParams;
  fake.client.getParams = async () => {
    throw new Error('down');
  };
  await assert.rejects(service.poll(gladys, device, config), /down/);
  fake.client.getParams = getParams;
  assert.equal(await service.poll(gladys, device, config), true);
});

test('devices removed from the account disappear on the next sync', async () => {
  const gladys = createFakeGladys();
  const units = [AUX_UNIT];
  const { service } = await readyService(gladys, { units });
  assert.equal(service.discoveredDevices(gladys).length, 1);
  units.length = 0;
  assert.equal(await service.syncDevices(), 0);
});
