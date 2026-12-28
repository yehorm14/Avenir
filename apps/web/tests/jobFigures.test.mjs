import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('../src/jobFigures.ts', import.meta.url))],
  bundle: true, format: 'esm', write: false,
});
const { jobFigures, findJobs } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`
);

const metric = (value, extra = {}) => ({ value, low: null, high: null, flags: [], status: 'preliminary', ...extra });
const job = (extra = {}) => ({
  soc: '2134', title: 'Software developer', sector: 'Technology', match_supported: true,
  pay: metric(56914, { low: 42289, high: 75794 }), jobs: metric(342.6), trend: metric(0.026), exposure: metric(0.544),
  ...extra,
});

test('figures are turned into whole people, a score out of 100 and a plain trend', () => {
  assert.deepEqual(jobFigures(job()), {
    id: '2134', name: 'Software developer', pay: 56914, low: 42289, high: 75794,
    jobs: 342600, jobsYear: null, trend: 0.026, ai: 54, widePay: false, wideTrend: false,
  });
});

for (const [name, change] of [
  ['missing', { value: null }],
  ['suppressed', { flags: ['suppressed'] }],
  ['pending', { status: 'pending' }],
])
  test(`a ${name} figure is null, never zero, and hides its range`, () => {
    const gone = metric(5, { low: 1, high: 9, ...change });
    const figures = jobFigures(job({ pay: gone, jobs: gone, trend: gone, exposure: gone }));
    for (const key of ['pay', 'low', 'high', 'jobs', 'jobsYear', 'trend', 'ai']) assert.equal(figures[key], null, key);
  });

test('a real zero stays zero', () => {
  const zero = metric(0);
  const { jobs, trend, ai } = jobFigures(job({ jobs: zero, trend: zero, exposure: zero }));
  assert.deepEqual([jobs, trend, ai], [0, 0, 0]);
});

test('a figure borrowed from a wider group says so, only for that measure', () => {
  const trend = metric(-0.06, { flags: ['provisional', 'imputed_parent'] });
  const { widePay, wideTrend } = jobFigures(job({ trend }));
  assert.deepEqual([widePay, wideTrend], [false, true]);
});

test('an older head count carries its year', () => {
  const jobs = metric(6, { as_of: '2012', flags: ['employees_only', 'historical_observation'] });
  assert.equal(jobFigures(job({ jobs })).jobsYear, '2012');
  assert.equal(jobFigures(job({ jobs })).jobs, 6000);
});

test('search needs every word, puts guided jobs first, and an empty search lists the guided jobs', () => {
  const jobs = [
    job({ soc: '1111', title: 'Web and software tester', match_supported: false }),
    job({ soc: '1112', title: 'Software sales', match_supported: false }),
    job(),
  ];
  const socs = (text) => findJobs(jobs, text).map((found) => found.soc);
  assert.deepEqual(socs('SOFTWARE'), ['2134', '1112', '1111']);
  assert.deepEqual(socs('software web'), ['1111']);
  assert.deepEqual(socs('2134'), ['2134']);
  assert.deepEqual(socs('  '), ['2134']);
  assert.deepEqual(socs('zebra'), []);
});

test('search also reads the sector, after the jobs that carry the word in their title', () => {
  const jobs = [
    job({ soc: '6111', title: 'Nursery nurse', sector: 'Caring occupations' }),
    job({ soc: '1222', title: 'Caring manager', sector: 'Managers', match_supported: false }),
    job(),
  ];
  assert.deepEqual(findJobs(jobs, 'caring').map((found) => found.soc), ['1222', '6111']);
  assert.deepEqual(findJobs(jobs, 'nurse caring').map((found) => found.soc), ['6111']);
});
