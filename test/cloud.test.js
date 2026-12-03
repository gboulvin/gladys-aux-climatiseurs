import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDecipheriv, createHash } from 'node:crypto';
import {
  AuxCloudError,
  REGIONS,
  buildControlDirective,
  createCloudClient,
  encryptLoginPayload,
  extractErrorCode,
  parseControlData,
} from '../src/cloud.js';
import { AUX_UNIT } from './helpers.js';

const reply = (body, status = 200) => ({
  status,
  text: async () => JSON.stringify(body),
});

// A scripted cloud: answers by endpoint, records every request.
function scriptedFetch(routes) {
  const requests = [];
  const fetchImpl = async (url, init) => {
    const endpoint = new URL(url).pathname.slice(1);
    requests.push({ endpoint, url: new URL(url), init });
    const route = routes[endpoint];
    return typeof route === 'function'
      ? route(requests.filter((r) => r.endpoint === endpoint).length)
      : reply(route);
  };
  return { fetchImpl, requests };
}

const LOGIN_OK = { status: 0, loginsession: 'sess', userid: 'user' };
const credentials = { email: 'me@example.com', password: 'secret' };

test('the login body decrypts with the key derived from the timestamp', () => {
  const json = '{"email":"a@b.c"}';
  const encrypted = encryptLoginPayload(json, '1700000000.000000');
  const key = createHash('md5').update('1700000000.000000kdixkdqp54545^#*').digest();
  const iv = Buffer.from([234, 170, 170, 58, 187, 88, 98, 162, 25, 24, 181, 119, 29, 22, 21, 170]);
  const decipher = createDecipheriv('aes-128-cbc', key, iv);
  decipher.setAutoPadding(false);
  const clear = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  assert.equal(clear.toString('utf8').replace(/\0+$/, ''), json);
  assert.equal(encrypted.length % 16, 0);
});

test('login stores the session and sends it afterwards; the password is never sent clear', async () => {
  const { fetchImpl, requests } = scriptedFetch({
    'account/login': LOGIN_OK,
    'appsync/group/member/getfamilylist': { status: 0, data: { familyList: [] } },
  });
  const client = createCloudClient({ region: 'eu', fetchImpl });
  assert.equal(client.isLoggedIn(), false);
  await client.login(credentials);
  assert.equal(client.isLoggedIn(), true);
  assert.equal(requests[0].url.origin, REGIONS.eu);
  assert.ok(!Buffer.from(requests[0].init.body).toString('latin1').includes('secret'));
  assert.ok(requests[0].init.headers.token, 'the body token header is sent');

  assert.deepEqual(await client.listDevices(), []);
  assert.equal(requests[1].init.headers.loginsession, 'sess');
  assert.equal(requests[1].init.headers.userid, 'user');
});

test('a refused login is an auth error', async () => {
  const { fetchImpl } = scriptedFetch({ 'account/login': { status: -4 } });
  const client = createCloudClient({ fetchImpl });
  await assert.rejects(
    client.login(credentials),
    (err) => err instanceof AuxCloudError && err.kind === 'auth',
  );
});

test('an unreachable cloud is a network error', async () => {
  const client = createCloudClient({
    fetchImpl: async () => {
      throw new Error('ENOTFOUND');
    },
  });
  await assert.rejects(client.login(credentials), (err) => err.kind === 'network');
});

test('listDevices walks the families and flags the online units', async () => {
  const { fetchImpl, requests } = scriptedFetch({
    'account/login': LOGIN_OK,
    'appsync/group/member/getfamilylist': { status: 0, data: { familyList: [{ familyid: 'f1' }] } },
    'appsync/group/dev/query': {
      status: 0,
      data: { endpoints: [{ ...AUX_UNIT, online: undefined }] },
    },
    'device/control/v2/querystate': {
      event: { payload: { status: 0, data: [{ did: AUX_UNIT.endpointId, state: 1 }] } },
    },
  });
  const client = createCloudClient({ fetchImpl });
  await client.login(credentials);
  const devices = await client.listDevices();
  assert.equal(devices.length, 1);
  assert.equal(devices[0].online, true);
  assert.equal(devices[0].familyId, 'f1');
  const query = requests.find((r) => r.endpoint === 'appsync/group/dev/query');
  assert.equal(query.url.searchParams.get('action'), 'select');
  assert.equal(query.init.headers.familyid, 'f1');
});

test('setParams sends a KeyValueControl directive and parses the answer', async () => {
  const data = JSON.stringify({
    params: ['pwr', 'temp'],
    vals: [[{ idx: 1, val: 1 }], [{ idx: 1, val: 230 }]],
  });
  const { fetchImpl, requests } = scriptedFetch({
    'account/login': LOGIN_OK,
    'device/control/v2/sdkcontrol': { event: { header: { name: 'Response' }, payload: { data } } },
  });
  const client = createCloudClient({ fetchImpl });
  await client.login(credentials);
  const result = await client.setParams(AUX_UNIT, { pwr: 1, temp: 230 });
  assert.deepEqual(result, { pwr: 1, temp: 230 });
  const sent = JSON.parse(requests.at(-1).init.body).directive;
  assert.equal(sent.header.namespace, 'DNA.KeyValueControl');
  assert.deepEqual(sent.payload.params, ['pwr', 'temp']);
  assert.deepEqual(sent.payload.vals, [[{ idx: 1, val: 1 }], [{ idx: 1, val: 230 }]]);
  assert.equal(sent.endpoint.endpointId, AUX_UNIT.endpointId);
});

test('an expired session logs in again once and retries the request', async () => {
  let logins = 0;
  const { fetchImpl } = scriptedFetch({
    'account/login': () => {
      logins += 1;
      return reply(LOGIN_OK);
    },
    'appsync/group/member/getfamilylist': (n) =>
      n === 1 ? reply({ status: -30129 }) : reply({ status: 0, data: { familyList: [] } }),
  });
  const client = createCloudClient({ fetchImpl });
  await client.login(credentials);
  assert.deepEqual(await client.listDevices(), []);
  assert.equal(logins, 2);
});

test('a control directive needs the device key', () => {
  assert.throws(() => buildControlDirective({ ...AUX_UNIT, cookie: 'nope' }, 'get'), /control key/);
});

test('parsing helpers', () => {
  assert.equal(extractErrorCode({ status: 0 }), null);
  assert.equal(extractErrorCode({ event: { payload: { status: -3 } } }), -3);
  assert.deepEqual(parseControlData(''), {});
  assert.deepEqual(parseControlData({ pwr: 1 }), { pwr: 1 });
});
