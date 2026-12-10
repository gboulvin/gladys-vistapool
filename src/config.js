// Defaults mirror the `default` values of the manifest `config_schema`.
export const DEFAULT_CONFIG = {
  email: '',
  password: '',
  // pH band outside which the `ph_out_of_range` scene trigger fires.
  ph_min: 7.0,
  ph_max: 7.8,
  // Seconds between two reads of the cloud. Gladys polls once a minute at most:
  // slower intervals are applied by skipping polls (see createPoller).
  poll_frequency: 300,
};

/** Merge the user config with the defaults and force the types. */
export function normalizeConfig(raw = {}) {
  const num = (key) => {
    const value = Number(raw[key] ?? DEFAULT_CONFIG[key]);
    return Number.isFinite(value) ? value : DEFAULT_CONFIG[key];
  };
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    email: String(raw.email ?? '').trim(),
    password: String(raw.password ?? ''),
    ph_min: num('ph_min'),
    ph_max: num('ph_max'),
    poll_frequency: num('poll_frequency'),
  };
}
