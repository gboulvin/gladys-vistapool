import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { AuthenticationError, VistapoolClient, getValue } from '../src/api.js';
import { DEFAULT_CONFIG, normalizeConfig } from '../src/config.js';
import { buildDiscoveredDevices, createPoller, setDeviceValue } from '../src/devices/index.js';
import { PH_OUT_OF_RANGE_TRIGGER, resetPools } from '../src/devices/pool.js';
import { createSceneActions } from '../src/scenes.js';
import { createWidgets, refreshWidgets, WIDGETS } from '../src/widgets.js';
import { createFakeCloud, poolDocument } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ email: 'a@b.c', password: 'secret' });

let gladys;
let cloud;
beforeEach(() => {
  resetPools();
  gladys = createFakeGladys();
  cloud = createFakeCloud();
});

const discover = () => buildDiscoveredDevices(gladys, config, cloud.fetch);

test('config: defaults, coercion and invalid numbers', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
  const c = normalizeConfig({ poll_frequency: '600', ph_min: 'abc', email: ' x@y.z ' });
  assert.equal(c.poll_frequency, 600);
  assert.equal(c.ph_min, DEFAULT_CONFIG.ph_min);
  assert.equal(c.email, 'x@y.z');
});

test('no credentials, no device and no network call', async () => {
  assert.deepEqual(await buildDiscoveredDevices(gladys, normalizeConfig(), cloud.fetch), []);
  assert.equal(cloud.calls.length, 0);
});

test('a refused password raises an AuthenticationError', async () => {
  const client = new VistapoolClient({ email: 'a@b.c', password: 'bad', fetchImpl: cloud.fetch });
  await assert.rejects(client.getPools(), AuthenticationError);
});

test('discovery builds one device per pool, with every required column', async () => {
  const devices = await discover();
  assert.equal(devices.length, 1);
  const [device] = devices;
  assert.equal(device.name, 'Garden pool');
  assert.ok(device.external_id.endsWith(':pool:pool-1'));
  const keys = device.features.map((f) => f.external_id.split(':').pop());
  assert.deepEqual(keys, ['temperature', 'ph', 'orp', 'filtration', 'boost', 'relay1']);
  for (const f of device.features) {
    assert.ok(f.name && Number.isFinite(f.min) && Number.isFinite(f.max) && f.min <= f.max);
    assert.equal(typeof f.read_only, 'boolean');
    assert.equal(typeof f.has_feedback, 'boolean');
  }
  await gladys.publishDiscoveredDevices(devices); // the fake Gladys validates it
});

test('modules the controller lacks produce no feature', async () => {
  cloud.pool = poolDocument({ main: { temperature: 20 }, hidro: {}, relays: {} });
  const [device] = await discover();
  const keys = device.features.map((f) => f.external_id.split(':').pop());
  assert.deepEqual(keys, ['temperature', 'filtration']);
});

test('poll publishes the states, scaled, and skips polls inside the interval', async () => {
  const [device] = await discover();
  const poll = createPoller(cloud.fetch);
  assert.equal(await poll(gladys, device, config), true);
  const id = (k) => `${device.external_id}:${k}`;
  assert.equal(gladys.fake.lastState(id('ph')), 7.35);
  assert.equal(gladys.fake.lastState(id('orp')), 710);
  assert.equal(gladys.fake.lastState(id('temperature')), 24.5);
  assert.equal(gladys.fake.lastState(id('filtration')), 1);
  assert.equal(await poll(gladys, device, config), false, 'inside the 300 s interval');
});

test('ph_out_of_range fires once per crossing, with declared data only', async () => {
  const [device] = await discover();
  const poll = createPoller(cloud.fetch);
  const fast = { ...config, poll_frequency: 60 };
  cloud.pool = poolDocument({ modules: { ph: { current: 820 }, rx: { current: 700 } } });
  await poll(gladys, device, fast);
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, PH_OUT_OF_RANGE_TRIGGER);
  assert.equal(event.data.direction, 'high');
  assert.equal(event.data.ph, 8.2);
  const trigger = manifest.scene_triggers[0];
  const declared = [...trigger.fields, ...trigger.variables].map((f) => f.key);
  for (const key of Object.keys(event.data)) assert.ok(declared.includes(key), key);

  // Same side at the next read: no new event.
  const poll2 = createPoller(cloud.fetch);
  await poll2(gladys, device, fast);
  assert.equal(gladys.fake.sceneEvents.length, 1);
});

test('onSetValue writes the relay branch and publishes the new state', async () => {
  const [device] = await discover();
  const feature = device.features.find((f) => f.external_id.endsWith(':relay1'));
  await setDeviceValue(gladys, { device, feature, value: 1, config }, cloud.fetch);
  const { poolId, operation, gateway, changes } = cloud.command;
  assert.equal(poolId, 'pool-1');
  assert.equal(operation, 'WRP');
  assert.equal(gateway, 'gw-1');
  assert.equal(getValue(JSON.parse(changes), 'relays.relay1.info.onoff'), 1);
  assert.equal(gladys.fake.lastState(feature.external_id), 1);
});

test('the boost command also sets the reduction flags', async () => {
  const [device] = await discover();
  const feature = device.features.find((f) => f.external_id.endsWith(':boost'));
  await setDeviceValue(gladys, { device, feature, value: 1, config }, cloud.fetch);
  const hidro = JSON.parse(cloud.command.changes).hidro;
  assert.deepEqual([hidro.cloration_enabled, hidro.reduction, hidro.disable], [1, 1, 1]);
});

test('a failed command is reported to Gladys', async () => {
  const [device] = await discover();
  const feature = device.features.find((f) => f.external_id.endsWith(':filtration'));
  const failing = async (url, init) =>
    url.endsWith('/sendPoolCommand') ? { ok: false, status: 500 } : cloud.fetch(url, init);
  await assert.rejects(
    setDeviceValue(gladys, { device, feature, value: 0, config }, failing),
    /500/,
  );
});

test('scene actions are declared and handled, both ways', () => {
  const handlers = Object.keys(createSceneActions());
  assert.deepEqual(handlers.sort(), manifest.scene_actions.map((a) => a.key).sort());
});

test('set_filtration and refresh_pool return the declared outputs', async () => {
  const [device] = await discover();
  const actions = createSceneActions(cloud.fetch);
  const out = await actions.set_filtration(gladys, {
    fields: { device: device.external_id, state: 'off' },
    config,
  });
  assert.deepEqual(out, { filtration: false });
  assert.equal(gladys.fake.lastState(`${device.external_id}:filtration`), 0);
  const result = await actions.refresh_pool(gladys, {
    fields: { device: device.external_id },
    config,
  });
  const declared = manifest.scene_actions
    .find((a) => a.key === 'refresh_pool')
    .outputs.map((o) => o.key);
  for (const key of Object.keys(result)) assert.ok(declared.includes(key));
  await assert.rejects(
    actions.refresh_pool(gladys, { fields: { device: 'nope' }, config }),
    /Unknown pool/,
  );
});

test('the widget content is valid, bound to real features, and its button works', async () => {
  const [device] = await discover();
  const widgets = createWidgets(cloud.fetch);
  const { get, action } = widgets.pool_status;
  const content = await get(gladys, { config });
  assert.deepEqual(validateWidgetContent(content), []);
  const featureIds = new Set(device.features.map((f) => f.external_id));
  const tiles = content.components.filter((c) => c.device_feature);
  assert.ok(tiles.length >= 3);
  for (const tile of tiles) assert.ok(featureIds.has(tile.device_feature));
  const button = content.components.find((c) => c.type === 'button');
  const toast = await action(gladys, {
    actionKey: button.action.key,
    params: button.action.params,
    config,
  });
  assert.ok(toast.en.length <= 200);
  assert.equal(gladys.fake.lastState(`${device.external_id}:filtration`), 0, 'it was on, now off');
  await assert.rejects(
    action(gladys, { actionKey: 'x', params: {}, config }),
    /Unknown widget action/,
  );
});

test('the widget invites to configure the account when there is no pool', async () => {
  const content = await WIDGETS.pool_status.get(gladys, { config });
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components.length, 1);
});

test('widgets in the code match the manifest, and refreshWidgets nudges them', () => {
  assert.deepEqual(
    Object.keys(WIDGETS),
    manifest.widgets.map((w) => w.key),
  );
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});
