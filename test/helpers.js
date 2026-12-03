// Shared fixtures: a fake AUX cloud client, with no network.
import { createService } from '../src/service.js';

export const AUX_UNIT = {
  endpointId: '00000000000000000000aabbccdd0001',
  friendlyName: 'Living room',
  productId: '000000000000000000000000c0620000',
  mac: 'aa:bb:cc:dd:00:01',
  devSession: 'session',
  devicetypeFlag: 1,
  cookie: Buffer.from(JSON.stringify({ terminalid: 7, aeskey: 'k' })).toString('base64'),
  online: true,
};

export function fakeClient({ units = [AUX_UNIT], params = {} } = {}) {
  const calls = { login: [], set: [], get: 0 };
  const state = {
    online: true,
    params: { pwr: 1, ac_mode: 0, temp: 240, envtemp: 265, ...params },
  };
  const client = {
    login: async (credentials) => {
      calls.login.push(credentials);
    },
    listDevices: async () => units.map((unit) => ({ ...unit, online: state.online })),
    queryStates: async (list) => new Map(list.map((unit) => [unit.endpointId, state.online])),
    getParams: async () => {
      calls.get += 1;
      return { ...state.params };
    },
    setParams: async (unit, values) => {
      calls.set.push(values);
      Object.assign(state.params, values);
      return {};
    },
  };
  return { client, calls, state };
}

export async function readyService(gladys, options) {
  const fake = fakeClient(options);
  const service = createService({ createClient: () => fake.client });
  await service.connect({ email: 'me@example.com', password: 'pw', region: 'eu' });
  await service.syncDevices();
  return { service, ...fake };
}
