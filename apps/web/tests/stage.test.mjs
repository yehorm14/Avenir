import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../src/stage/', import.meta.url));
const bundle = await build({
  stdin: {
    contents: ['arrangements', 'camera', 'job', 'motion', 'pieces', 'questions', 'words']
      .map((file) => `export * from './${file}';`)
      .join('\n'),
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  write: false,
});
const stage = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`
);
const { arrange, createCamera, describeCrowds, Motion, pieceCount, questions, standing } = stage;
const { snapshot } = JSON.parse(await readFile(new URL('./fixtures/metrics.json', import.meta.url), 'utf8'));
const metrics = { pay: snapshot.pay_median, jobs: snapshot.pay_median, trend: snapshot.demand_trend, exposure: snapshot.exposure };

const job = (more = {}) => ({
  id: '2134', name: 'Software developer', jobs: 343000, jobsYear: null, pay: 56914, low: 42289, high: 75794,
  trend: 0.0262, ai: 54, widePay: false, wideTrend: false, ...more,
});
const developer = job();
const analyst = job({
  id: '2422', name: 'Finance and investment analyst', jobs: 178000,
  pay: 50330, low: 36872, high: 70665, trend: 0.0684, ai: 58,
});
const unpublished = job({
  id: '1', name: 'Care workers and home carers', jobs: null, pay: null, low: null, high: null, trend: null, ai: null,
});
const topics = ['people', 'pay', 'growth', 'ai', 'plan'];
const views = [[1440, 590], [390, 520], [320, 460]].map(([width, height]) => ({
  width, height, clear: { x: 16, y: 180, width: width - 32, height: height - 220 },
}));
const place = (topic, view, jobs, done) => arrange(topic, view, jobs.map(pieceCount), jobs, done);
const [people, pay, growth, ai] = questions;

const numbersIn = (value) =>
  typeof value === 'number' ? [value]
    : value && typeof value === 'object' ? Object.values(value).flatMap(numbersIn) : [];

test('every arrangement has one finite spot per piece, at any size and with any figure missing', () => {
  const missingOne = ['jobs', 'pay', 'low', 'high', 'trend', 'ai'].map((key) => job({ [key]: null }));
  const pairs = [...missingOne, unpublished].flatMap((one) => [[one, analyst], [analyst, one], [one, null], [null, one]]);
  const tiny = { width: 200, height: 60, clear: { x: 0, y: 0, width: 60, height: 40 } };
  const small = { width: 90, height: 60, small: true, clear: { x: 6, y: 6, width: 66, height: 48 } };
  for (const topic of topics)
    for (const view of [...views, tiny, small])
      for (const jobs of [[developer, analyst], ...pairs]) {
        const result = place(topic, view, jobs, 0.5);
        assert.deepEqual(result.spots.map((spots) => spots.length), topic === 'plan' ? planCounts(jobs) : jobs.map(pieceCount));
        assert.ok(numbersIn(result).every(Number.isFinite), `${topic} at ${view.width}`);
      }
});
const planCounts = (jobs) => {
  const [first, second] = jobs.map(pieceCount);
  return first ? [first, 0] : [0, second];
};

test('people: each crowd stays in its own half of the clear area', () => {
  for (const view of views) {
    const { scale, spots } = place('people', view, [developer, analyst]);
    const camera = createCamera(view.width, view.height, scale);
    const middle = view.clear.x + view.clear.width / 2;
    assert.ok(spots[0].every(([x, z]) => camera.project(x, 0, z)[0] < middle));
    assert.ok(spots[1].every(([x, z]) => camera.project(x, 0, z)[0] > middle));
  }
});

test('pay: the middle half stands between the published figures, a quarter leaves on each side', () => {
  const [view] = views;
  const { scale, spots, labels } = place('pay', view, [developer, analyst]);
  const camera = createCamera(view.width, view.height, scale);
  labels.lanes.forEach((lane, side) => {
    const across = spots[side].map(([x, z]) => camera.project(x, 0, z)[0]);
    const inside = across.filter((x) => x > lane.range.lowX - 1 && x < lane.range.highX + 1);
    assert.equal(inside.length, lane.pieces);
    assert.equal(inside.filter((x) => x < lane.middleX).length, Math.ceil(lane.pieces / 2));
    assert.ok(across.filter((x) => x < 0).length > 0 && across.filter((x) => x > view.width).length > 0);
  });
  assert.ok(labels.lanes[0].middleX > labels.lanes[1].middleX);
});

test('pay: without a range the whole crowd stands at the middle pay', () => {
  const { labels } = place('pay', views[0], [job({ low: null, high: null }), analyst]);
  assert.equal(labels.lanes[0].range, null);
  assert.equal(labels.lanes[0].pieces, 343);
});

test('pay: a small picture keeps the crowd inside when the other job has no pay', () => {
  const view = { width: 260, height: 116, small: true, clear: { x: 6, y: 6, width: 236, height: 104 } };
  const { labels } = arrange('pay', view, [0, 10], [unpublished, job({ low: null, high: null })]);
  assert.ok(labels.lanes[1].frontY <= view.clear.y + view.clear.height);
});

test('pay: crowds without a pay range stay inside a small picture and a phone', () => {
  const alone = { low: null, high: null };
  const jobs = [job({ ...alone, pay: 83447, jobs: 62000 }), job({ ...alone, pay: 31961, jobs: 62000 })];
  const small = { width: 76, height: 72, small: true, clear: { x: 6, y: 6, width: 52, height: 60 } };
  for (const [view, counts] of [[small, [21, 21]], [views[2], [62, 62]]]) {
    const { scale, spots } = arrange('pay', view, counts, jobs);
    const camera = createCamera(view.width, view.height, scale);
    for (const [x, z] of spots.flat()) {
      const across = camera.project(x, 0, z)[0];
      assert.ok(across - scale / 2 > view.clear.x - 1 && across + scale / 2 < view.clear.x + view.clear.width + 1);
    }
  }
});

test('growth: faster growth stands further ahead of the line, a fall behind it', () => {
  const { labels } = place('growth', views[0], [developer, job({ trend: -0.03 })]);
  const [ahead, behind] = labels.marks;
  assert.ok(ahead.frontY > labels.lineY && behind.frontY < labels.lineY);
});

test('ai: blocks are as tall on the screen as the score, and a missing score has none', () => {
  const [view] = views;
  const { blocks, labels, scale } = place('ai', view, [developer, unpublished]);
  const camera = createCamera(view.width, view.height, scale);
  const height = labels.frontY - camera.project(0, blocks[0].height, blocks[0].front)[1];
  assert.ok(Math.abs(height - labels.fullHeight * 0.54) < 0.5);
  assert.equal(blocks[1].height, 0);
  assert.equal(labels.marks[1].score, null);
});

test('plan: the dark piece walks from the front to just before the crowd', () => {
  const [start, end] = [0, 1].map((done) => place('plan', views[0], [developer, null], done));
  assert.ok(start.you[1] > end.you[1]);
  assert.ok(end.spots[0].every((spot) => Math.hypot(spot[0] - end.you[0], spot[1] - end.you[1]) > 0.98));
});

const rest = (motion, view) => {
  for (let i = 0; i < 60 * 12; i++) if (!motion.step(1 / 60, view)) return i / 60;
  return Infinity;
};
test('the crowd comes to rest on its spots, on blocks, and after a push', () => {
  const jobs = [developer, analyst];
  const motion = new Motion();
  for (const topic of ['people', 'pay', 'ai', 'people']) {
    const goal = place(topic, views[0], jobs);
    motion.arrange(goal, jobs, views[0], true);
    assert.ok(rest(motion, views[0]) < 8, topic);
    assert.equal(motion.pieces.length, 521);
    const lost = motion.pieces.filter((piece) => Math.hypot(piece.x - piece.homeX, piece.z - piece.homeZ) > 0.3);
    assert.equal(lost.length, 0, topic);
    if (topic === 'ai')
      assert.ok(motion.pieces.every((piece) => piece.y === goal.blocks[piece.colour].height));
  }
  const [x, z] = [motion.pieces[0].x, motion.pieces[0].z];
  motion.push([x, z]);
  for (let i = 0; i < 6; i++) motion.step(1 / 60, views[0]);
  assert.ok(motion.pieces.some((piece) => Math.hypot(piece.x - piece.homeX, piece.z - piece.homeZ) > 0.3));
  assert.ok(rest(motion, views[0]) < 8);
});

test('another job sends its own crowd in and the old one off the floor', () => {
  const motion = new Motion();
  motion.arrange(place('people', views[0], [developer, analyst]), [developer, analyst], views[0], true);
  motion.settle();
  const next = [job({ id: '9', jobs: 12000 }), analyst];
  motion.arrange(place('people', views[0], next), next, views[0], true);
  rest(motion, views[0]);
  assert.equal(motion.pieces.filter((piece) => piece.colour === 0).length, 12);
});

test('findings follow the figures, whichever side is higher', () => {
  assert.equal(people.finding(developer, analyst), 'More people work as a software developer');
  assert.equal(pay.finding(analyst, developer), 'Middle pay is £6,584 higher for a software developer');
  assert.equal(growth.finding(developer, analyst), 'Growth was faster for a finance and investment analyst');
  assert.equal(growth.finding(job({ trend: 0.0262 }), job({ trend: 0.0258 })), 'Both jobs grew at the same speed');
  assert.equal(ai.finding(developer, job()), 'AI could touch the same share of both jobs');
  assert.equal(stage.asWorker('IT managers'), 'IT managers');
  assert.equal(stage.asWorker('IT business analyst'), 'an IT business analyst');
});

test('a missing value is said to be missing, never shown as zero', () => {
  for (const question of questions) {
    assert.equal(question.text(unpublished), 'Not published');
    assert.equal(question.finding(developer, unpublished), 'One of these figures is not published');
    assert.equal(standing(question, unpublished, [developer]), 'This figure is not published');
  }
  assert.equal(growth.text(job({ trend: 0 })), '0.0%');
  assert.equal(ai.text(job({ ai: 0 })), '0');
  assert.match(pay.note([job({ low: null }), analyst]), /No range is published for a software developer/);
  assert.match(describeCrowds('pay', [developer, unpublished]), /£42,289 to £75,794.*Care workers and home carers: not published/);
});

test('standing counts only jobs that have the figure', () => {
  const trainee = job({ id: '3', pay: 60000 });
  const all = [developer, analyst, trainee, unpublished];
  assert.equal(standing(pay, developer, all), 'Pay is higher than in 1 of 2 other jobs');
  assert.equal(standing(pay, analyst, all), 'No other job has lower pay');
});

const statuses = (line) => line.origins.map(({ name, period, status }) => `${name}, ${period}, ${status}`);

test('source lines come from the metrics: publisher, year, status and cautions', () => {
  const line = pay.source([metrics]);
  assert.deepEqual(statuses(line), ['ONS, 2025, provisional']);
  assert.match(line.origins[0].url, /^https:\/\/www\.ons\.gov\.uk/);
  const wide = { ...metrics.pay, flags: ['provisional', 'imputed_parent'] };
  assert.ok(pay.source([{ pay: wide }]).notes.includes('Estimated from a wider group of jobs.'));
  assert.ok(pay.source([metrics, { pay: wide }]).notes
    .includes('One of these figures is estimated from a wider group of jobs.'));
  assert.deepEqual(statuses(growth.source([metrics])), ['ONS, 2022 to 2025, provisional']);
  const later = { ...metrics.pay, as_of: '2031', source: 'new_source', flags: [], status: 'final' };
  assert.deepEqual(pay.source([{ pay: later }]).origins, [{ name: 'new_source', url: null, period: '2031', status: 'final' }]);
});

test('a source line never goes without a status', () => {
  const exposure = { ...metrics.exposure, flags: [], status: 'preliminary' };
  assert.deepEqual(statuses(ai.source([{ exposure }])), ['ILO Working Paper 140, 2025, estimate']);
  const old = { ...metrics.jobs, as_of: '2012', flags: ['bridged_soc2010', 'employees_only', 'historical_observation'] };
  assert.deepEqual(statuses(people.source([metrics, { jobs: old }])), ['ONS, 2025, provisional', 'ONS, 2012, last available']);
  const withheld = { ...metrics.pay, value: null, flags: ['provisional', 'suppressed'] };
  const line = pay.source([{ pay: withheld }]);
  assert.deepEqual(statuses(line), ['ONS, 2025, not published']);
  assert.ok(line.notes.includes('Withheld because the estimate is unreliable.'));
  assert.deepEqual(statuses(pay.source([{ pay: { ...metrics.pay, status: 'mock' } }])), ['ONS, 2025, sample data']);
});

test('an older count shows its year', () => {
  assert.equal(people.caption(developer), 'people in the job');
  assert.equal(people.caption(job({ jobsYear: '2012' })), 'people in the job in 2012');
  assert.match(describeCrowds('people', [job({ jobs: 6000, jobsYear: '2012' }), null]), /6,000 people in the job in 2012/);
});

test('notes never speak of a crowd that is not there', () => {
  const officer = job({ id: '7', name: 'Elected officer', jobs: null });
  const plain = job({ id: '8', name: 'Optometrist', jobs: null, low: null, high: null });
  for (const question of questions) {
    for (const jobs of [[officer], [plain], [officer, plain]]) {
      const [explained, rest] = question.note(jobs).split('The number of people is not published for ').reverse();
      assert.match(explained, /^an (elected officer|optometrist).*, so .*\.$/, question.word);
      assert.doesNotMatch(rest, /crowd|step out|front row/, question.word);
    }
    assert.match(question.note([developer, officer]), /not published for an elected officer, so/);
    assert.doesNotMatch(question.note([developer, analyst]), /not published/);
  }
  assert.match(pay.note([developer, plain]), /The middle half of the crowd.*No range is published for an optometrist\. /);
  assert.equal(ai.note([job({ jobs: null, ai: null })]), '');
});

test('many quick changes never leave the new crowd out', () => {
  const motion = new Motion();
  const [view] = views;
  for (let i = 0; i < 6; i++) {
    const jobs = [job({ id: `a${i}`, jobs: 461000 }), job({ id: `b${i}`, jobs: 406000 })];
    motion.arrange(place('people', view, jobs), jobs, view, true);
    motion.step(1 / 60, view);
    assert.ok(motion.pieces.length <= stage.MOST_PIECES);
    assert.equal(motion.pieces.filter((piece) => !piece.leaving).length, 867);
  }
});
