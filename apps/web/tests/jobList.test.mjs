import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('../src/jobList.ts', import.meta.url))],
  bundle: true, format: 'esm', write: false,
});
const { orderJobs, demandLabel } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`
);

const jobs = [
  { id: '3311', name: 'Zookeeper', pay: null },
  { id: '2134', name: 'Software developer', pay: 50 },
  { id: '5315', name: 'Plumber', pay: 0 },
  { id: '9999', name: 'Actor', pay: null },
  { id: '1111', name: 'Chief executive', pay: 80 },
  { id: '5241', name: 'Electrician', pay: 50 },
  { id: '2422', name: 'Analyst', pay: 90 },
];
const names = (order) => orderJobs(jobs, order, (job) => job.pay).map((job) => job.name);

test('the highest figure comes first, ties go by name, and missing figures come after a real zero', () => {
  assert.deepEqual(names('figure'), ['Analyst', 'Chief executive', 'Electrician', 'Software developer', 'Plumber', 'Actor', 'Zookeeper']);
});

test('UK priorities put the two infrastructure trades first, then the official demand level', () => {
  assert.deepEqual(names('priority'), ['Electrician', 'Plumber', 'Chief executive', 'Analyst', 'Software developer', 'Actor', 'Zookeeper']);
});

test('jobs can go by name, and ordering leaves the given list alone', () => {
  const before = jobs.map((job) => job.id);
  assert.deepEqual(names('name'), ['Actor', 'Analyst', 'Chief executive', 'Electrician', 'Plumber', 'Software developer', 'Zookeeper']);
  assert.deepEqual(jobs.map((job) => job.id), before);
});

test('each job has a UK demand label, and a job outside the release says it is not assessed', () => {
  assert.equal(demandLabel('5241'), 'Shortage evidence');
  assert.equal(demandLabel('2134'), 'Elevated');
  assert.equal(demandLabel('9999'), 'Not assessed');
});
