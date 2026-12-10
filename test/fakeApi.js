// An in-memory SmartTub cloud for the tests: a `fetch` replacement that
// answers like api.smarttub.io and keeps the state of one spa. No network.

import { SmartTubClient } from '../src/smarttub.js';

export const CREDENTIALS = { email: 'user@example.com', password: 'secret' };
export const SPA_ID = 'spa1';

const idToken = `x.${Buffer.from(JSON.stringify({ 'custom:account_id': 'acc1' })).toString('base64url')}.y`;
const NEXT_PUMP_STATE = { OFF: 'LOW', LOW: 'HIGH', HIGH: 'OFF' };

export function createFakeApi() {
  const api = {
    calls: [],
    logins: 0,
    rejectNextRequestWith401: false,
    spa: {
      online: true,
      heatMode: 'AUTO',
      setTemperature: 38,
      ambientTemperature: 19.5,
      heater: 'OFF',
      water: { temperature: 36.5 },
      primaryFiltration: { status: 'INACTIVE' },
      secondaryFiltration: { status: 'INACTIVE' },
      pumps: [
        { id: 'PUMP1', speed: 0, state: 'OFF', type: 'JET' },
        { id: 'PUMP2', speed: 0, state: 'OFF', type: 'CIRCULATION' },
      ],
      lights: [
        { zone: 1, color: { red: 1, green: 1, blue: 1, white: 0 }, intensity: 0, mode: 'OFF' },
      ],
    },
    errors: [],
  };

  api.fetch = async (url, init = {}) => {
    const path = new URL(url).pathname.slice(1) + new URL(url).search;
    const method = init.method ?? 'GET';
    const body = init.body ? JSON.parse(init.body) : undefined;
    api.calls.push({ method, path, body });
    const json = (data, status = 200) => new Response(JSON.stringify(data), { status });

    if (path === 'idp/signin') {
      api.logins += 1;
      return body.username === CREDENTIALS.email && body.password === CREDENTIALS.password
        ? json(
            { token: { access_token: `token${api.logins}`, id_token: idToken, expires_in: 86400 } },
            201,
          )
        : json({ message: 'Wrong email or password' }, 401);
    }
    if (api.rejectNextRequestWith401) {
      api.rejectNextRequestWith401 = false;
      return json({}, 401);
    }
    if (path === 'spas?ownerId=acc1') {
      return json({ content: [{ id: SPA_ID, brand: 'Jacuzzi', model: 'J-335' }] });
    }
    if (path === `spas/${SPA_ID}/fullStatus`) {
      return json(api.spa);
    }
    if (path === `spas/${SPA_ID}/errors`) {
      return json({ content: api.errors });
    }
    if (path === `spas/${SPA_ID}/config` && method === 'PATCH') {
      if (body.setTemperature !== undefined) api.spa.setTemperature = body.setTemperature;
      if (body.heatMode !== undefined) api.spa.heatMode = body.heatMode;
      return json({});
    }
    const toggle = path.match(/^spas\/spa1\/pumps\/(\w+)\/toggle$/);
    if (toggle && method === 'POST') {
      const pump = api.spa.pumps.find((p) => p.id === toggle[1]);
      pump.state = NEXT_PUMP_STATE[pump.state];
      return new Response('', { status: 200 });
    }
    const light = path.match(/^spas\/spa1\/lights\/(\d+)$/);
    if (light && method === 'PATCH') {
      Object.assign(
        api.spa.lights.find((l) => l.zone === Number(light[1])),
        body,
      );
      return json({});
    }
    return json({ message: 'not found' }, 404);
  };

  api.client = new SmartTubClient({ fetchImpl: api.fetch, sleep: async () => {} });
  api.client.configure(CREDENTIALS);
  return api;
}
