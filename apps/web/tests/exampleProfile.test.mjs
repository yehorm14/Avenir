import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSource } from './load-source.mjs';
const { amiraAnswers, isExampleProfile, exampleSteps } = await loadSource('exampleProfile');
const { normalisePreferences, initial } = await loadSource('preferences');

const amiraPrefs = () => normalisePreferences({
  completed: true,
  selected: ['2451'],
  discovery: { mode: 'known', answers: amiraAnswers, step: 5 },
});

test('Amira example is recognised after it is saved and reloaded from storage', () => {
  assert.equal(isExampleProfile(amiraPrefs()), true);
  assert.equal(isExampleProfile(normalisePreferences(JSON.parse(JSON.stringify(amiraPrefs())))), true);
});

test('a visitor profile, an edited answer or an incomplete quiz is not labelled as the example', () => {
  assert.equal(isExampleProfile(initial), false);
  const edited = amiraPrefs();
  edited.discovery.answers.direction = 'Teacher';
  assert.equal(isExampleProfile(edited), false);
  const incomplete = { ...amiraPrefs(), completed: false };
  assert.equal(isExampleProfile(incomplete), false);
  const explore = amiraPrefs();
  explore.discovery.mode = 'explore';
  assert.equal(isExampleProfile(explore), false);
});

test('starting a fresh session returns to the empty state, so the example label disappears', () => {
  const fresh = structuredClone(initial);
  assert.equal(isExampleProfile(fresh), false);
  assert.deepEqual(fresh.selected, []);
  assert.deepEqual(fresh.checked, []);
});

test('the guided journey goes quiz and matches, then evidence, then plan', () => {
  assert.deepEqual(exampleSteps.map((step) => step.page), ['matches', 'evidence', 'overview']);
});

test('the sample answers carry no personal details beyond a first name, school year and city', () => {
  assert.deepEqual(Object.keys(amiraAnswers).sort(), ['direction', 'interests', 'skills', 'subjects', 'values']);
});

const { examplePreferences, stashForExample } = await loadSource('exampleProfile');
const { buildPlanDocument } = await loadSource('planDocument');

const visitorPlan = () => normalisePreferences({
  completed: true,
  selected: ['2451', '2136'],
  saved: ['my-saved-event'],
  checked: ['2451-0', '2451-1'],
  routes: { '2451': 'apprenticeship' },
  notes: { '2451': 'My private reason for this career' },
  nation: 'Wales',
  location: 'Cardiff',
  discovery: { mode: 'explore', answers: { direction: 'Something with buildings' }, step: 3 },
});
const sampleResult = () => ({
  weights: { pay: 20, interest: 50, need: 30 },
  selected: ['2451', '2452', '2453', '2454'],
  discovery: { mode: 'known', answers: amiraAnswers, step: 5, tags: ['design'] },
});

test('the example plan is built from a clean state and carries only sample choices', () => {
  const sample = examplePreferences(initial, sampleResult());
  assert.equal(isExampleProfile(sample), true);
  assert.deepEqual(sample.selected, ['2451', '2452', '2453']);
  assert.deepEqual(sample.saved, []);
  assert.deepEqual(sample.checked, []);
  assert.deepEqual(sample.routes, {});
  assert.deepEqual(sample.notes, {});
  assert.equal(sample.nation, 'Scotland');
  assert.equal(sample.location, 'Glasgow');
  // The clean template is not mutated.
  assert.deepEqual(initial.selected, []);
});

test('the example plan download holds no notes, progress or saved items from the visitor', () => {
  const sample = examplePreferences(initial, sampleResult());
  const html = buildPlanDocument({
    careers: [{ soc: '2451', title: 'Architect', metrics: {} }],
    preferences: sample,
    content: { '2451': { intro: 'Design places.', firstSteps: ['Try drawing'], universities: [] } },
    opportunities: [{ id: 'my-saved-event', title: 'My saved event', url: 'https://example.org/e', location: 'Cardiff' }],
    sources: {},
  });
  for (const leaked of ['My private reason', 'My saved event', 'Completed', 'Cardiff', 'Wales'])
    assert.ok(!html.includes(leaked), leaked);
});

test('the visitor plan is kept aside when the example starts and survives restarting the example', () => {
  const own = visitorPlan();
  const stash = stashForExample(own, null);
  assert.deepEqual(stash, own);
  assert.notEqual(stash, own);
  const sample = examplePreferences(initial, sampleResult());
  // Starting the example again from inside the example keeps the first stash.
  assert.deepEqual(stashForExample(sample, stash), own);
  // A restored stash survives the storage round trip unchanged.
  assert.deepEqual(normalisePreferences(JSON.parse(JSON.stringify(stash))), own);
});

test('an empty plan needs no stash, and an old stash is dropped when the visitor has a new empty plan', () => {
  assert.equal(stashForExample(structuredClone(initial), null), null);
  assert.equal(stashForExample(structuredClone(initial), visitorPlan()), null);
});
