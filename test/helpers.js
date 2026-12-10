// Shared fixtures: a fake Vistapool cloud (Firebase + Firestore REST) so the
// tests never touch the network.

const typed = (value) => {
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (Number.isInteger(value)) return { integerValue: String(value) };
  if (typeof value === 'number') return { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(typed) } };
  return { mapValue: { fields: fields(value) } };
};
const fields = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, typed(v)]));

export function poolDocument(overrides = {}) {
  return {
    wifi: 'gw-1',
    form: { names: [{ name: 'Garden pool' }] },
    main: { temperature: 24.5, hasPH: true, hasRX: true, hasHidro: true },
    modules: { ph: { current: 735 }, rx: { current: 710 } },
    filtration: { status: 1 },
    hidro: { cloration_enabled: 0 },
    relays: { relay1: { info: { onoff: 0, status: 0 } } },
    ...overrides,
  };
}

/** A fetch double: records the calls, serves one pool, applies the commands. */
export function createFakeCloud({ pool = poolDocument(), password = 'secret' } = {}) {
  const calls = [];
  const cloud = {
    calls,
    pool,
    fetch: async (url, init = {}) => {
      calls.push({ url: String(url), init });
      const json = (body, status = 200) => ({
        ok: status < 400,
        status,
        json: async () => body,
      });
      if (url.includes('signInWithPassword')) {
        const { password: sent } = JSON.parse(init.body);
        if (sent !== password) return json({ error: { message: 'INVALID_PASSWORD' } }, 400);
        return json({ idToken: 'id', refreshToken: 'rt', expiresIn: '3600', localId: 'uid' });
      }
      if (url.endsWith('/users/uid')) return json({ fields: fields({ pools: ['pool-1'] }) });
      if (url.endsWith('/pools/pool-1')) return json({ fields: fields(cloud.pool) });
      if (url.endsWith('/sendPoolCommand')) {
        cloud.command = JSON.parse(init.body);
        return json({});
      }
      return json({}, 404);
    },
  };
  return cloud;
}
