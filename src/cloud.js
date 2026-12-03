// -----------------------------------------------------------------------------
// Client of the AUX cloud (the "AC Freedom" app), a BroadLink DNA platform.
//
// The protocol is not documented by the vendor: it follows what the app sends,
// as reverse-engineered by the community Home Assistant integration
// (maeek/ha-aux-cloud). The constants below are the ones the official Android
// app embeds; they identify the app, not the user, and are not secrets.
//
// `fetch` is injected so the tests never touch the network. Credentials stay
// in memory only: nothing here logs a password, a token or a device key.
// -----------------------------------------------------------------------------

import { createCipheriv, createHash } from 'node:crypto';

export const REGIONS = {
  eu: 'https://app-service-deu-f0e9ebbb.smarthomecs.de',
  usa: 'https://app-service-usa-fd7cc04c.smarthomecs.com',
  cn: 'https://app-service-chn-31a93883.ibroadlink.com',
  rus: 'https://app-service-rus-b8bbc3be.smarthomecs.com',
};

const LICENSE =
  'PAFbJJ3WbvDxH5vvWezXN5BujETtH/iuTtIIW5CE/SeHN7oNKqnEajgljTcL0fBQQWM0XAAAAAAnBhJyhMi7zIQMsUcwR/PEwGA3uB5HLOnr+xRrci+FwHMkUtK7v4yo0ZHa+jPvb6djelPP893k7SagmffZmOkLSOsbNs8CAqsu8HuIDs2mDQAAAAA=';
const LICENSE_ID = '3c015b249dd66ef0f11f9bef59ecd737';
const COMPANY_ID = '48eb1b36cf0202ab2ef07b880ecda60d';
const TIMESTAMP_KEY = 'kdixkdqp54545^#*';
const PASSWORD_SALT = '4969fj#k23#';
const BODY_KEY = 'xgx3d*fe3478$ukx';
const AES_IV = Buffer.from([
  234, 170, 170, 58, 187, 88, 98, 162, 25, 24, 181, 119, 29, 22, 21, 170,
]);

const REQUEST_TIMEOUT_MS = 15_000;
const CONTROL_ENDPOINT = 'device/control/v2/sdkcontrol';

// Codes of a login session the cloud no longer accepts: log in again, once.
const SESSION_EXPIRED_CODES = new Set([-30129, -1000, -1009, -1012, -3003, -49009, 10011]);

export class AuxCloudError extends Error {
  constructor(message, { code, kind = 'server' } = {}) {
    super(message);
    this.name = 'AuxCloudError';
    this.code = code;
    // 'auth' | 'session' | 'network' | 'server' | 'device'
    this.kind = kind;
  }
}

const md5 = (data) => createHash('md5').update(data).digest();

/** Encrypt the login body the way the app does: AES-128-CBC, zero padding. */
export function encryptLoginPayload(json, timestamp) {
  const key = md5(`${timestamp}${TIMESTAMP_KEY}`);
  const raw = Buffer.from(json);
  const padded = Buffer.concat([raw, Buffer.alloc((16 - (raw.length % 16)) % 16 || 16)]);
  const cipher = createCipheriv('aes-128-cbc', key, AES_IV);
  cipher.setAutoPadding(false);
  return Buffer.concat([cipher.update(padded), cipher.final()]);
}

/** First non-success code of a cloud response, or null. */
export function extractErrorCode(body) {
  if (!body || typeof body !== 'object') {
    return null;
  }
  const candidates = [body.status, body.event?.payload?.status, body.event?.payload?.code];
  for (const code of candidates) {
    if (code !== undefined && code !== null && code !== 0 && code !== '0') {
      return Number(code);
    }
  }
  return null;
}

function raiseForCode(body, fallbackKind) {
  const code = extractErrorCode(body);
  if (code === null) {
    return;
  }
  if (SESSION_EXPIRED_CODES.has(code)) {
    throw new AuxCloudError(`AUX cloud session expired (${code})`, { code, kind: 'session' });
  }
  throw new AuxCloudError(`AUX cloud refused the request (code ${code})`, {
    code,
    kind: fallbackKind,
  });
}

/** Decode the `{ params, vals }` data of a control response into a flat object. */
export function parseControlData(data) {
  if (!data) {
    return {};
  }
  const parsed = typeof data === 'string' ? JSON.parse(data) : data;
  if (!parsed || typeof parsed !== 'object') {
    return {};
  }
  if (!Array.isArray(parsed.params) || !Array.isArray(parsed.vals)) {
    return { ...parsed };
  }
  const result = {};
  parsed.params.forEach((param, index) => {
    const value = parsed.vals[index]?.[0]?.val;
    if (value !== undefined) {
      result[param] = value;
    }
  });
  return result;
}

function decodeCookie(value) {
  try {
    const parsed = JSON.parse(Buffer.from(String(value), 'base64').toString('utf8'));
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function directiveHeader(namespace, name, prefix, extra = {}) {
  return {
    namespace,
    name,
    interfaceVersion: '2',
    senderId: 'sdk',
    messageId: `${prefix}-${Math.floor(Date.now() / 1000)}`,
    ...extra,
  };
}

/** Build the KeyValueControl directive that reads or writes parameters. */
export function buildControlDirective(device, act, params = [], vals = []) {
  const cookie = decodeCookie(device.cookie);
  const terminalId = cookie?.terminalid;
  const aesKey = cookie?.aeskey;
  if (terminalId === undefined || terminalId === '' || typeof aesKey !== 'string' || !aesKey) {
    throw new AuxCloudError('The device has no control key in the cloud answer', {
      kind: 'device',
    });
  }
  for (const field of ['endpointId', 'productId', 'mac', 'devSession', 'devicetypeFlag']) {
    if (device[field] === undefined) {
      throw new AuxCloudError(`The device description misses "${field}"`, { kind: 'device' });
    }
  }
  const mappedCookie = Buffer.from(
    JSON.stringify({
      device: {
        id: terminalId,
        key: aesKey,
        devSession: device.devSession,
        aeskey: aesKey,
        did: device.endpointId,
        pid: device.productId,
        mac: device.mac,
      },
    }),
  ).toString('base64');
  return {
    header: directiveHeader('DNA.KeyValueControl', 'KeyValueControl', device.endpointId, {
      timstamp: String(Math.floor(Date.now() / 1000)),
    }),
    endpoint: {
      devicePairedInfo: {
        did: device.endpointId,
        pid: device.productId,
        mac: device.mac,
        devicetypeflag: device.devicetypeFlag,
        cookie: mappedCookie,
      },
      endpointId: device.endpointId,
      cookie: {},
      devSession: device.devSession,
    },
    payload: {
      act,
      params,
      vals: act === 'get' && params.length === 1 ? [[{ val: 0, idx: 1 }]] : vals,
      did: device.endpointId,
    },
  };
}

export function createCloudClient({ region = 'eu', fetchImpl = globalThis.fetch } = {}) {
  const baseUrl = REGIONS[region] ?? REGIONS.eu;
  let credentials = null;
  let session = { loginsession: '', userid: '' };

  function headers(extra = {}) {
    return {
      'Content-Type': 'application/x-java-serialized-object',
      licenseId: LICENSE_ID,
      lid: LICENSE_ID,
      language: 'en',
      appVersion: '2.2.10.456537160',
      'User-Agent': 'Dalvik/2.1.0 (Linux; U; Android 12; SM-G991B Build/SP1A.210812.016)',
      system: 'android',
      appPlatform: 'android',
      loginsession: session.loginsession,
      userid: session.userid,
      ...extra,
    };
  }

  async function post(endpoint, { body, extraHeaders, query } = {}) {
    const url = new URL(`${baseUrl}/${endpoint}`);
    for (const [key, value] of Object.entries(query ?? {})) {
      url.searchParams.set(key, value);
    }
    let response;
    try {
      response = await fetchImpl(url, {
        method: 'POST',
        headers: headers(extraHeaders),
        body: body === undefined ? undefined : body,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new AuxCloudError(`AUX cloud unreachable: ${err.message}`, { kind: 'network' });
    }
    if (response.status === 401 || response.status === 403) {
      throw new AuxCloudError('AUX cloud refused the credentials', { kind: 'auth' });
    }
    if (response.status >= 400) {
      throw new AuxCloudError(`AUX cloud answered HTTP ${response.status}`, { kind: 'server' });
    }
    let json;
    try {
      const text = await response.text();
      json = text ? JSON.parse(text) : {};
    } catch {
      throw new AuxCloudError('AUX cloud returned an invalid answer', { kind: 'server' });
    }
    return json;
  }

  async function login(newCredentials) {
    const { email, password } = newCredentials;
    const timestamp = (Date.now() / 1000).toFixed(6);
    const hashed = createHash('sha1').update(`${password}${PASSWORD_SALT}`).digest('hex');
    const json = JSON.stringify({
      email,
      password: hashed,
      companyid: COMPANY_ID,
      lid: LICENSE_ID,
    });
    const token = createHash('md5').update(`${json}${BODY_KEY}`).digest('hex');
    const answer = await post('account/login', {
      extraHeaders: { timestamp, token },
      body: encryptLoginPayload(json, timestamp),
    });
    const code = extractErrorCode(answer);
    if (code !== null) {
      // On the login endpoint any refusal is a credentials problem.
      throw new AuxCloudError(`AUX cloud refused the login (code ${code})`, {
        code,
        kind: 'auth',
      });
    }
    if (typeof answer.loginsession !== 'string' || typeof answer.userid !== 'string') {
      throw new AuxCloudError('AUX cloud login answered without a session', { kind: 'server' });
    }
    session = { loginsession: answer.loginsession, userid: answer.userid };
    credentials = newCredentials;
  }

  // One silent re-login when the session expired, then the request is retried.
  async function authed(run) {
    try {
      const json = await run();
      raiseForCode(json, 'server');
      return json;
    } catch (err) {
      if (err.kind !== 'session' || !credentials) {
        throw err;
      }
      await login(credentials);
      const json = await run();
      raiseForCode(json, 'server');
      return json;
    }
  }

  async function getFamilies() {
    const json = await authed(() => post('appsync/group/member/getfamilylist'));
    const families = json.data?.familyList;
    if (!Array.isArray(families)) {
      throw new AuxCloudError('Invalid AUX family list', { kind: 'server' });
    }
    return families;
  }

  async function queryStates(devices) {
    if (devices.length === 0) {
      return new Map();
    }
    const directive = {
      header: directiveHeader('DNA.QueryState', 'queryState', session.userid, {
        messageType: 'controlgw.batch',
      }),
      payload: {
        studata: devices.map((d) => ({ did: d.endpointId, devSession: d.devSession })),
        msgtype: 'batch',
      },
    };
    const json = await authed(() =>
      post('device/control/v2/querystate', { body: JSON.stringify({ directive }) }),
    );
    const data = json.event?.payload?.data;
    if (!Array.isArray(data)) {
      throw new AuxCloudError('Invalid AUX device state answer', { kind: 'server' });
    }
    return new Map(data.map((entry) => [entry.did, entry.state === 1]));
  }

  async function getFamilyDevices(familyId) {
    const json = await authed(() =>
      post('appsync/group/dev/query', {
        query: { action: 'select' },
        extraHeaders: { familyid: familyId },
        body: '{"pids":[]}',
      }),
    );
    const endpoints = json.data?.endpoints;
    return Array.isArray(endpoints) ? endpoints.map((d) => ({ ...d, familyId })) : [];
  }

  /** Every device of every family of the account, with its online flag. */
  async function listDevices() {
    const families = await getFamilies();
    const devices = [];
    const seen = new Set();
    for (const family of families) {
      for (const device of await getFamilyDevices(family.familyid ?? family.familyId)) {
        if (device.endpointId && !seen.has(device.endpointId)) {
          seen.add(device.endpointId);
          devices.push(device);
        }
      }
    }
    const online = await queryStates(devices);
    return devices.map((device) => ({ ...device, online: online.get(device.endpointId) === true }));
  }

  async function control(device, act, params, vals) {
    const directive = buildControlDirective(device, act, params, vals);
    const json = await authed(() =>
      post(CONTROL_ENDPOINT, {
        query: { license: LICENSE },
        body: JSON.stringify({ directive }),
      }),
    );
    const event = json.event;
    if (!event || typeof event !== 'object') {
      throw new AuxCloudError('Invalid AUX control answer', { kind: 'server' });
    }
    if (event.header?.name !== 'Response') {
      throw new AuxCloudError('Unexpected AUX control answer', { kind: 'device' });
    }
    return parseControlData(event.payload?.data);
  }

  return {
    login,
    listDevices,
    queryStates,
    isLoggedIn: () => session.loginsession !== '' && session.userid !== '',
    /** Read every parameter of an air conditioner. */
    getParams: (device) => control(device, 'get', []),
    /** Write parameters, e.g. `{ pwr: 1, temp: 240 }`; resolves the fresh values. */
    setParams: (device, values) =>
      control(
        device,
        'set',
        Object.keys(values),
        Object.values(values).map((val) => [{ idx: 1, val }]),
      ),
  };
}
