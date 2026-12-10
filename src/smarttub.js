// -----------------------------------------------------------------------------
// SmartTub cloud client (https://api.smarttub.io), the API the official mobile
// app and the Home Assistant integration use. No local access exists: every
// call goes through the cloud.
//
// - login: POST /idp/signin with the account email and password (201), which
//   returns an access token (and an id token carrying the account id);
// - there is no refresh endpoint: an expired token (or a 401) logs in again
//   with the stored credentials;
// - tokens and credentials are never logged.
// -----------------------------------------------------------------------------

const API_BASE = 'https://api.smarttub.io';
const AUTH_URL = `${API_BASE}/idp/signin`;
const REQUEST_TIMEOUT_MS = 15_000;
// Several features of one spa are read from the same status: share the read.
const STATUS_CACHE_MS = 10_000;

export const HEAT_MODES = ['ECONOMY', 'DAY', 'AUTO', 'READY', 'REST'];
export const LIGHT_OFF = 'OFF';
export const LIGHT_DEFAULT_MODE = 'PURPLE';
export const PUMP_OFF = 'OFF';

// Range accepted by the spa controller (50-104 °F).
export const MIN_TEMPERATURE = 10;
export const MAX_TEMPERATURE = 40;

export class SmartTubError extends Error {
  /** @param {'not_configured'|'auth'|'api'|'network'} kind */
  constructor(kind, message) {
    super(message);
    this.name = 'SmartTubError';
    this.kind = kind;
  }
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function decodeAccountId(idToken) {
  try {
    const payload = JSON.parse(Buffer.from(idToken.split('.')[1], 'base64url').toString('utf8'));
    return payload['custom:account_id'] ?? null;
  } catch {
    return null;
  }
}

export class SmartTubClient {
  constructor({ fetchImpl = globalThis.fetch, now = Date.now, sleep = defaultSleep } = {}) {
    this.fetch = fetchImpl;
    this.now = now;
    this.sleep = sleep;
    this.credentials = null;
    this.session = null;
    this.statusCache = new Map();
  }

  /** Set the credentials; a change drops the session and the caches. */
  configure({ email, password }) {
    const next = email && password ? { email, password } : null;
    if (next?.email !== this.credentials?.email || next?.password !== this.credentials?.password) {
      this.session = null;
      this.statusCache.clear();
    }
    this.credentials = next;
  }

  get configured() {
    return this.credentials !== null;
  }

  async login() {
    if (!this.credentials) {
      throw new SmartTubError('not_configured', 'Email and password are not configured');
    }
    const response = await this.send(AUTH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        username: this.credentials.email,
        password: this.credentials.password,
      }),
    });
    if (response.status !== 201) {
      // The body may echo the account: only the status goes to the message.
      throw new SmartTubError('auth', `Login refused (HTTP ${response.status})`);
    }
    const data = await response.json().catch(() => null);
    const token = data?.token;
    if (!token?.access_token) {
      throw new SmartTubError('auth', 'Login answered an unexpected format');
    }
    this.session = {
      accessToken: token.access_token,
      accountId: token.id_token ? decodeAccountId(token.id_token) : null,
      expiresAt: this.now() + (Number(token.expires_in) || 86_400) * 1000 - 60_000,
    };
  }

  async send(url, init) {
    try {
      return await this.fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    } catch {
      throw new SmartTubError('network', 'The SmartTub cloud is unreachable');
    }
  }

  async request(method, path, body) {
    if (!this.session || this.session.expiresAt <= this.now()) {
      await this.login();
    }
    let response = await this.sendApi(method, path, body);
    if (response.status === 401) {
      await this.login();
      response = await this.sendApi(method, path, body);
    }
    if (!response.ok) {
      throw new SmartTubError('api', `${method} ${path} failed (HTTP ${response.status})`);
    }
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }

  sendApi(method, path, body) {
    return this.send(`${API_BASE}/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.session.accessToken}`,
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  /** The spas of the account: `[{ id, name }]`. */
  async listSpas() {
    if (!this.session || this.session.expiresAt <= this.now()) {
      await this.login();
    }
    if (!this.session.accountId) {
      throw new SmartTubError('auth', 'The account id is missing from the login answer');
    }
    const list = await this.request('GET', `spas?ownerId=${this.session.accountId}`);
    return (list?.content ?? []).map((spa) => ({
      id: String(spa.id),
      name: [spa.brand, spa.model].filter(Boolean).join(' ') || `SmartTub ${spa.id}`,
    }));
  }

  /** Normalized state of a spa (see parseStatus), cached for a few seconds. */
  async getStatus(spaId, { fresh = false } = {}) {
    const cached = this.statusCache.get(spaId);
    if (!fresh && cached && this.now() - cached.at < STATUS_CACHE_MS) {
      return cached.status;
    }
    const status = parseStatus(await this.request('GET', `spas/${spaId}/fullStatus`));
    this.statusCache.set(spaId, { at: this.now(), status });
    return status;
  }

  /** Active errors of a spa: `[{ code, title, description }]`. */
  async getActiveErrors(spaId) {
    const list = await this.request('GET', `spas/${spaId}/errors`);
    return (list?.content ?? [])
      .filter((error) => error.active)
      .map((error) => ({
        code: String(error.code),
        title: String(error.title ?? ''),
        description: String(error.description ?? ''),
      }));
  }

  async setTemperature(spaId, celsius) {
    if (!Number.isFinite(celsius) || celsius < MIN_TEMPERATURE || celsius > MAX_TEMPERATURE) {
      throw new RangeError(`Temperature out of range (${MIN_TEMPERATURE}-${MAX_TEMPERATURE} °C)`);
    }
    // The API answers 500 beyond one decimal.
    await this.request('PATCH', `spas/${spaId}/config`, {
      setTemperature: Math.round(celsius * 10) / 10,
    });
    return this.settle(
      spaId,
      (status) => status.targetTemperature === Math.round(celsius * 10) / 10,
    );
  }

  async setHeatMode(spaId, mode) {
    if (!HEAT_MODES.includes(mode)) {
      throw new RangeError(`Unknown heat mode: ${mode}`);
    }
    await this.request('PATCH', `spas/${spaId}/config`, { heatMode: mode });
    return this.settle(spaId, (status) => status.heatMode === mode);
  }

  /** Turn a pump on or off. The API only toggles (OFF -> LOW -> HIGH -> OFF). */
  async setPump(spaId, pumpId, on) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const current = (await this.getStatus(spaId, { fresh: true })).pumps.find(
        (pump) => pump.id === pumpId,
      );
      if (!current) {
        throw new SmartTubError('api', `Unknown pump ${pumpId}`);
      }
      if ((current.state !== PUMP_OFF) === on) {
        return current;
      }
      await this.request('POST', `spas/${spaId}/pumps/${pumpId}/toggle`);
      await this.settle(
        spaId,
        (status) => status.pumps.find((pump) => pump.id === pumpId)?.state !== current.state,
      );
    }
    throw new SmartTubError('api', `Pump ${pumpId} did not reach the requested state`);
  }

  async setLight(spaId, zone, { mode, intensity }) {
    await this.request('PATCH', `spas/${spaId}/lights/${zone}`, { intensity, mode });
    return this.settle(spaId, (status) =>
      status.lights.some(
        (light) => light.zone === zone && light.mode === mode && light.intensity === intensity,
      ),
    );
  }

  // The spa applies a command a moment after the API accepted it: wait for the
  // status to reflect it (10 s at most) and resolve with the fresh status.
  async settle(spaId, isDone, { attempts = 20, delayMs = 500 } = {}) {
    let status = await this.getStatus(spaId, { fresh: true });
    for (let i = 0; i < attempts && !isDone(status); i += 1) {
      await this.sleep(delayMs);
      status = await this.getStatus(spaId, { fresh: true });
    }
    if (!isDone(status)) {
      throw new SmartTubError('api', 'The spa did not confirm the change in time');
    }
    return status;
  }
}

const number = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null);

/** Reduce the `fullStatus` answer to what the integration uses. */
export function parseStatus(raw) {
  return {
    online: raw?.online === true,
    heatMode: raw?.heatMode ?? null,
    waterTemperature: number(raw?.water?.temperature),
    ambientTemperature: number(raw?.ambientTemperature),
    targetTemperature: number(raw?.setTemperature),
    heating: raw?.heater === 'ON',
    filtering:
      raw?.primaryFiltration?.status === 'ACTIVE' || raw?.secondaryFiltration?.status === 'ACTIVE',
    pumps: (raw?.pumps ?? []).map((pump) => ({
      id: String(pump.id),
      type: String(pump.type ?? 'JET'),
      state: String(pump.state ?? PUMP_OFF),
    })),
    lights: (raw?.lights ?? []).map((light) => ({
      zone: Number(light.zone),
      mode: String(light.mode ?? LIGHT_OFF),
      intensity: number(light.intensity) ?? 0,
    })),
  };
}
