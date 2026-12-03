import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { AC_OVERVIEW_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { readyService } from './helpers.js';
import { createService } from '../src/service.js';

const widget = WIDGETS[AC_OVERVIEW_WIDGET];
const getContent = (gladys, service, language = 'en') =>
  widget.get(gladys, { settings: {}, language, units: 'metric', service });

test('the overview content is valid and shows state, mode and temperatures', async () => {
  const gladys = createFakeGladys();
  const { service } = await readyService(gladys);
  await service.refreshAll(gladys);
  const content = await getContent(gladys, service);
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items[0].label, 'Living room');
  assert.equal(status.items[0].value, 'Cooling, 24 °C (26.5 °C)');
  assert.ok(content.components.some((c) => c.type === 'button'));
});

test('the content follows the viewer language', async () => {
  const gladys = createFakeGladys();
  const { service } = await readyService(gladys, { params: { pwr: 0 } });
  await service.refreshAll(gladys);
  const content = await getContent(gladys, service, 'fr');
  assert.equal(content.components[0].items[0].value, 'Éteint');
});

test('an offline unit shows as such', async () => {
  const gladys = createFakeGladys();
  const { service, state } = await readyService(gladys);
  state.online = false;
  await service.refreshAll(gladys);
  const content = await getContent(gladys, service);
  assert.equal(content.components[0].items[0].value, 'Offline');
  assert.equal(content.components[0].items[0].color, 'danger');
});

test('without any unit the widget explains what to check', async () => {
  const gladys = createFakeGladys();
  const content = await getContent(gladys, createService());
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('the refresh button reads the units again', async () => {
  const gladys = createFakeGladys();
  const { service, calls } = await readyService(gladys);
  const toast = await widget.action(gladys, { actionKey: 'refresh', params: {}, service });
  assert.equal(calls.get, 1);
  assert.match(toast.en, /1 air conditioner/);
  await assert.rejects(
    widget.action(gladys, { actionKey: 'nope', service }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
  assert.equal(gladys.fake.widgetRefreshes.length, Object.keys(WIDGETS).length);
});
