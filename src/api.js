// -----------------------------------------------------------------------------
// Vistapool (Sugar Valley / Hayward Europe) cloud client.
//
// The controllers are reached through Hayward's Firebase backend, the same one
// the official Home Assistant integration uses (library `aioaquarite`):
//   - sign-in / refresh: Firebase Identity Toolkit (email + password);
//   - reads: the Firestore REST API (documents `users/<uid>` and `pools/<id>`);
//   - writes: the `sendPoolCommand` cloud function ("WRP" operation).
// `fetch` is injected so the tests never touch the network.
// -----------------------------------------------------------------------------

const API_KEY = 'AIzaSyBLaxiyZ2nS1KgRBqWe-NY4EG7OzG5fKpE';
const IDENTITY_URL = 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword';
const REFRESH_URL = 'https://securetoken.googleapis.com/v1/token';
const REFERRER = 'https://hayward-europe.web.app/';
const FIRESTORE_URL =
  'https://firestore.googleapis.com/v1/projects/hayward-europe/databases/(default)/documents';
const COMMAND_URL = 'https://europe-west1-hayward-europe.cloudfunctions.net/sendPoolCommand';
const TIMEOUT_MS = 20_000;
// Refresh the token a few minutes before it expires.
const REFRESH_BUFFER_MS = 5 * 60 * 1000;

export class AuthenticationError extends Error {}

/** Decode a Firestore REST typed value into a plain JS value. */
export function decodeValue(value) {
  if (value === null || typeof value !== 'object') return null;
  if ('stringValue' in value) return value.stringValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('booleanValue' in value) return value.booleanValue;
  if ('timestampValue' in value) return value.timestampValue;
  if ('mapValue' in value) return decodeFields(value.mapValue.fields);
  if ('arrayValue' in value) return (value.arrayValue.values ?? []).map(decodeValue);
  return null;
}

export function decodeFields(fields = {}) {
  return Object.fromEntries(Object.entries(fields).map(([key, v]) => [key, decodeValue(v)]));
}

/** Read a dot-notation path (`modules.ph.current`) from a pool document. */
export function getValue(data, path, fallback = undefined) {
  let node = data;
  for (const key of path.split('.')) {
    if (node === null || typeof node !== 'object' || !(key in node)) return fallback;
    node = node[key];
  }
  return node;
}

/** The cloud encodes booleans as true/false, 1/0 or "1"/"0". */
export function toBool(value) {
  return value === true || value === 1 || value === '1' || value === 'true';
}

function setInDict(target, path, value) {
  const keys = path.split('.');
  let node = target;
  for (const key of keys.slice(0, -1)) {
    if (node[key] === null || typeof node[key] !== 'object') node[key] = {};
    node = node[key];
  }
  node[keys.at(-1)] = value;
}

// The command carries the whole branch rebuilt from the stored data: the top
// level key, or the two top levels for deep paths (relays.relay1.info.onoff).
function extractBranch(data, path) {
  const keys = path.split('.');
  if (keys.length >= 4) {
    const root = data[keys[0]] ?? {};
    return { [keys[0]]: { [keys[1]]: structuredClone(root[keys[1]] ?? {}) } };
  }
  return { [keys[0]]: structuredClone(data[keys[0]] ?? {}) };
}

export class VistapoolClient {
  constructor({ email, password, fetchImpl = globalThis.fetch }) {
    this.email = email;
    this.password = password;
    this.fetch = fetchImpl;
    this.tokens = null;
    this.expiresAt = 0;
  }

  async #request(url, init = {}) {
    return this.fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  }

  async #authenticate() {
    const response = await this.#request(`${IDENTITY_URL}?key=${API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Referer: REFERRER },
      body: JSON.stringify({
        email: this.email,
        password: this.password,
        returnSecureToken: true,
      }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.idToken) {
      throw new AuthenticationError(payload?.error?.message ?? `HTTP ${response.status}`);
    }
    this.#store(payload.idToken, payload.refreshToken, payload.expiresIn, payload.localId);
  }

  async #refresh() {
    const response = await this.#request(`${REFRESH_URL}?key=${API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Referer: REFERRER },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: this.tokens.refreshToken,
      }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      // Refresh refused: fall back to a full sign-in.
      this.tokens = null;
      return this.#authenticate();
    }
    this.#store(
      payload.id_token ?? payload.idToken,
      payload.refresh_token ?? payload.refreshToken ?? this.tokens.refreshToken,
      payload.expires_in ?? payload.expiresIn,
      this.tokens.localId,
    );
  }

  #store(idToken, refreshToken, expiresIn, localId) {
    this.tokens = { idToken, refreshToken, localId };
    this.expiresAt = Date.now() + Number(expiresIn ?? 3600) * 1000;
  }

  async #token() {
    if (!this.tokens) {
      await this.#authenticate();
    } else if (Date.now() > this.expiresAt - REFRESH_BUFFER_MS) {
      await this.#refresh();
    }
    return this.tokens.idToken;
  }

  async #document(path) {
    const token = await this.#token();
    const response = await this.#request(`${FIRESTORE_URL}/${path}`, {
      headers: { Authorization: `Bearer ${token}`, Referer: REFERRER },
    });
    if (!response.ok) throw new Error(`Vistapool read failed (HTTP ${response.status})`);
    return decodeFields((await response.json()).fields);
  }

  /** Check the credentials: signs in and resolves the account's pools. */
  async getPools() {
    await this.#token();
    const user = await this.#document(`users/${this.tokens.localId}`);
    const pools = [];
    for (const id of user.pools ?? []) {
      const data = await this.#document(`pools/${id}`);
      pools.push({ id, name: data.form?.names?.[0]?.name ?? data.form?.name ?? id, data });
    }
    return pools;
  }

  async getPool(poolId) {
    return this.#document(`pools/${poolId}`);
  }

  /**
   * Write one value (dot-notation path) of a pool, from its current document.
   * Resolves the updated document so callers can keep their cache in sync.
   */
  async setValue(poolId, path, value) {
    const data = await this.getPool(poolId);
    const updates = { [path]: value };
    if (path === 'hidro.cloration_enabled') {
      // Boost also toggles the reduction and disables the schedule.
      const on = value ? 1 : 0;
      updates['hidro.cloration_enabled'] = on;
      updates['hidro.reduction'] = on;
      updates['hidro.disable'] = 1;
    }
    const branch = extractBranch(data, path);
    for (const [key, v] of Object.entries(updates)) setInDict(branch, key, v);
    const token = await this.#token();
    const response = await this.#request(COMMAND_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        gateway: data.wifi,
        poolId,
        operation: 'WRP',
        changes: JSON.stringify(branch),
        source: 'web',
      }),
    });
    if (!response.ok) throw new Error(`Vistapool command failed (HTTP ${response.status})`);
    for (const [key, v] of Object.entries(updates)) setInDict(data, key, v);
    return data;
  }
}
