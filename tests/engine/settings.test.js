import test from 'node:test';
import assert from 'node:assert/strict';
import { createEvents } from '../../src/engine/events.js';
import { createSettings } from '../../src/engine/settings.js';

function fakeStorage(initial) {
  let value = initial;
  return { getItem: () => value, setItem: (_, next) => { value = next; } };
}

test('settings start with miles, save changes and announce them', () => {
  const events = createEvents();
  const heard = [];
  events.on('settings:changed', (change) => heard.push(change));
  const storage = fakeStorage(null);
  const settings = createSettings(events, storage);
  assert.equal(settings.get('units'), 'mi');
  settings.set('units', 'km');
  settings.set('units', 'km');
  assert.deepEqual(heard, [{ key: 'units', value: 'km' }]);
  assert.equal(createSettings(events, storage).get('units'), 'km');
  assert.throws(() => settings.set('colour', 1));
});

test('damaged or missing storage falls back to defaults', () => {
  const events = createEvents();
  assert.equal(createSettings(events, fakeStorage('{oops')).get('quality'), 'medium');
  assert.equal(createSettings(events, fakeStorage('{"muted":"yes"}')).get('muted'), false);
  assert.equal(createSettings(events, null).get('units'), 'mi');
});
