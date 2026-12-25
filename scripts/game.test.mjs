import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { MAX_SPEED, RADIUS, Run, STEP } from '../games/3d-fractal/simulation.js';
import { sponge, uniforms } from '../games/3d-fractal/ice.js';
import { Valley } from '../games/3d-fractal/valley.js';
import { disposeGroup } from '../games/3d-fractal/sculptures.js';
import { glassFrame } from '../games/3d-fractal/landscape.js';
import { Matrix4, Vector3 } from '../games/3d-fractal/vendor/three.module.min.js';

test('The Products slide links to a self-contained Pages game and back', () => {
  const root = new URL('../', import.meta.url);
  const read = url => readFileSync(url, 'utf8');
  assert.doesNotMatch(read(new URL('index.html', root)), /\bgame-link\b/);
  const products = read(new URL('products.html', root));
  const slide = products.match(/<article\b[^>]* id="game"[^>]*>[\s\S]*?<\/article>/)?.[0];
  assert.ok(slide, 'Missing game slide in Products');
  assert.match(slide, /<a class="text-link game-link" href="games\/3d-fractal\/"/);
  const entry = new URL('games/3d-fractal/index.html', root);
  assert.match(read(entry), /href="\.\.\/\.\.\/products\.html#game"/);
  const pending = [entry, new URL('audio/isvalvet.mp3', entry), new URL('audio/crystal.wav', entry)];
  const checked = new Set();
  while (pending.length) {
    const url = pending.pop();
    if (checked.has(url.href)) continue;
    checked.add(url.href);
    assert.ok(url.href.startsWith(root.href) && existsSync(url), url.href);
    if (!url.href.startsWith(new URL('.', entry).href) || !/\.(css|html|js)$/.test(url.pathname)) continue;
    const references = /(?:\b(?:src|href)=["']|\bfrom\s*["']|url\(["']?)([^"')\s]+)/g;
    for (const [, target] of read(url).matchAll(references)) {
      if (target.startsWith('#')) continue;
      assert.ok(!target.startsWith('/'), target);
      pending.push(new URL(target, url));
    }
  }
  for (const library of ['three.module.min.js', 'three.core.min.js'])
    assert.ok(checked.has(new URL('vendor/' + library, entry).href));
});

test('Products and the game share a palette and have previews for both themes', () => {
  const root = new URL('../', import.meta.url);
  const products = readFileSync(new URL('products.html', root), 'utf8');
  const game = readFileSync(new URL('games/3d-fractal/index.html', root), 'utf8');
  assert.ok(products.includes('href="css/palette.css"'));
  assert.ok(game.includes('href="../../css/palette.css"'));
  for (const prefix of ['ice-vault', 'ice-vault-light']) {
    for (const size of [480, 800]) {
      const file = `images/${prefix}-${size}.webp`;
      assert.ok(products.includes(file) && existsSync(new URL(file, root)), file);
    }
  }
});

test('The two-level logo has real tunnels and no internal cube faces', () => {
  const model = sponge(2);
  assert.equal(model.index.count / 6, 1056);
  const points = model.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const coords = [points.getX(i), points.getY(i), points.getZ(i)];
    assert.ok(coords.filter(v => Math.abs(v) < 1 / 6 - 1e-6).length < 2);
  }
  model.dispose();
});

test('Both banks of Isvalvet have recursive glass at desktop and mobile detail', () => {
  const run = new Run();
  const valley = new Valley(run);
  const previous = uniforms.detail.value;
  try {
    for (const [aspect, detail] of [[16/9, 1], [390/844, .42]]) {
      uniforms.detail.value = detail;
      run.s = 0;
      valley.update(new Vector3(), aspect);
      const section = valley.shore.parts.get(0);
      const models = section.children.filter(mesh => mesh.isInstancedMesh);
      assert.ok(models.some(mesh => mesh.position.x < 0 && mesh.count > 10));
      assert.ok(models.some(mesh => mesh.position.x > 0 && mesh.count > 10));
      for (const mesh of [valley.peaks, ...section.children]) {
        const {attributes, index} = mesh.geometry;
        for (const attribute of Object.values(attributes)) {
          assert.ok(attribute.array.every(Number.isFinite));
        }
        assert.ok(index.array.every(i => i < attributes.position.count));
      }
      const size = valley.shore.parts.size;
      run.s = 250;
      valley.update(new Vector3(0,0,-200), aspect);
      assert.equal(valley.shore.parts.size, size);
      assert.ok(!valley.shore.parts.has(0));
      assert.equal(valley.shore.parts.get(5).position.z, -40);
    }
  } finally {
    uniforms.detail.value = previous;
    valley.dispose();
    disposeGroup(valley);
  }
});

function assertFrame(actual, expected) {
  assert.ok(actual.elements.every((v, i) => Math.abs(v - expected.elements[i]) < 1e-9));
}

test('Glass formations follow the centre and rotation of all five roads', () => {
  for (let world = 0; world < 5; world++) {
    const run = new Run(world);
    for (let s = 0; s <= run.length; s += 7.5) {
      const { x, y, angle } = run.track(s);
      const expected = new Matrix4().makeRotationZ(angle).multiply(new Matrix4().makeTranslation(x, y, -s));
      assertFrame(glassFrame(run, s), expected);
    }
  }
});

test('Endless origin shifts translate glass formations only along Z', () => {
  const run = new Run(4, 'endless');
  for (let i = 1; i <= 4; i++) {
    const absoluteS = i * 120 + 42.5;
    const expected = new Matrix4().makeTranslation(0, 0, 120).multiply(glassFrame(run, absoluteS));
    followEnergy(run, i * 120);
    assert.equal(run.offset, i * 120);
    assertFrame(glassFrame(run, absoluteS), expected);
  }
});

function roll(run, ticks, x = 0, s = 0) {
  for (let i = 0; i < ticks; i++) run.tick(STEP, x, s);
}

// Follow the tangent of the road and tap jump once for each obstacle or gap.
// Movement uses the same fixed-step public controls as a player.
function drive(run, until) {
  const jumps = [...run.gaps.map(g => g.start - 2), ...run.obstacles.map(b => b.s - 3.9)]
    .filter(s => s > run.s).sort((a, b) => a - b);
  const deadline = run.time + (until - run.s) / 7 + 2;
  while (!run.finish && run.s < until && run.time < deadline) {
    const right = (run.track(run.s + 9).x - run.track(run.s).x) / 9;
    const jump = jumps[0] <= run.s;
    if (jump) jumps.shift();
    run.tick(STEP, right, 1, jump);
  }
  assert.ok(run.s >= until, 'stalled at ' + run.s);
}

test('Isvalvet starts straight, accelerates, coasts, and collects an orb only once', () => {
  const run = new Run();
  assert.equal(run.y, RADIUS);
  run.tick(STEP, 0, 1);
  assert.ok(run.vs > 0 && run.vs < MAX_SPEED);
  roll(run, 90, 0, 1);
  const s = run.s;
  roll(run, 180);
  assert.ok(run.s > s && run.s < s + 3);
  assert.equal(run.vs, 0);
  assert.equal(run.points, 1);
  roll(run, 120, 0, -1);
  assert.deepEqual(run.events, ['collect']);
});

test('Jumping traces a ballistic arc, rejects double jumps and buffers a near-landing tap', () => {
  const run = new Run();
  run.tick(STEP, 0, 0, true);
  roll(run, 48);
  assert.ok(run.y > RADIUS + 2 && run.y < RADIUS + 2.1);
  run.tick(STEP, 0, 0, true);
  assert.ok(run.vy < 0);
  roll(run, 39);
  run.tick(STEP, 0, 0, true);
  roll(run, 14);
  assert.ok(run.vy > 0);
  assert.deepEqual(run.events, ['jump', 'jump']);
  roll(run, 120);
  assert.equal(run.y, RADIUS);
  assert.equal(run.grounded, true);
});

test('Blocks stop rolling motion and can be jumped from a standstill', () => {
  const run = new Run();
  const block = run.obstacles[0];
  run.s = block.s - 4;
  run.x = block.x;
  run.y = run.track(run.s).y + RADIUS;
  roll(run, 120, 0, 1);
  assert.ok(run.s < block.s && run.s > block.s - 2);
  run.tick(STEP, 0, 1, true);
  roll(run, 180, 0, 1);
  assert.ok(run.s > block.s + 1);
});

test('Inclines change rolling speed and releasing controls still brings the marble to rest', () => {
  for (const [s, downhill] of [[20, false], [65, true]]) {
    const run = new Run();
    run.s = s;
    run.x = run.track(s).x;
    run.y = run.track(s).y + RADIUS;
    run.vs = MAX_SPEED;
    run.tick(STEP, 0, 1);
    assert.ok(downhill ? run.vs > MAX_SPEED : run.vs < MAX_SPEED);
    roll(run, 240);
    assert.equal(run.vs, 0);
    assert.ok(run.grounded);
  }
});

test('Missing the first gap returns to the last checkpoint with energy intact', () => {
  const run = new Run();
  drive(run, 67);
  assert.equal(run.checkpoint, 1);
  const points = run.points;
  const mark = run.checkpoints[0];
  for (let i = 0; i < 180 && !run.events.includes('fall'); i++) run.tick(STEP, -0.25, 1);
  assert.ok(run.events.includes('fall'));
  assert.equal(run.s, mark.s);
  assert.equal(run.x, mark.x);
  assert.equal(run.y, mark.y + RADIUS);
  assert.equal(run.vs, 0);
  assert.ok(run.points >= points);
  const save = JSON.parse(JSON.stringify(run.save()));
  const resumed = new Run(0, 'adventure', save);
  assert.deepEqual(resumed.save(), save);
  assert.equal(resumed.s, mark.s);
  assert.equal(resumed.points, run.points);
  assert.equal(new Run(0, 'time', save).s, 0);
  assert.equal(new Run(0, 'adventure', { ...save, checkpoint: 999 }).s, 0);
});

test('Isvalvet is traversable from spawn to portal with no falls', () => {
  const run = new Run();
  drive(run, run.length);
  assert.equal(run.finish, true);
  assert.equal(run.checkpoint, run.checkpoints.length);
  assert.ok(run.points > run.energy.length / 2);
  assert.ok(!run.events.includes('fall'));
  assert.equal(run.events.at(-1), 'portal');
  const t = run.time;
  roll(run, 120, 0, 1);
  assert.equal(run.time, t);
});

// A second route steers around the blocks to pick up every orb. Check at
// 30 Hz so a successful route does not require frame-perfect inputs.
function followEnergy(run, distance) {
  const deadline = run.time + distance / 7 + 2;
  let lastGap = -1;
  while (run.offset + run.s < distance && !run.finish && run.time < deadline) {
    const s = run.s + 3.5;
    let target = run.track(s).x;
    const block = run.obstacles.find(b => Math.abs(b.s - s) < 13);
    if (block) {
      const side = Math.sign(run.track(block.s).x - block.x);
      target += side * Math.min(1.75, (13 - Math.abs(block.s - s)) * 0.23);
    }
    const right = (target - run.x) / 3.5;
    const gap = run.gaps.find(g => g.start >= run.s && g.start < run.s + 2.3);
    const jump = !!gap && run.offset + gap.start !== lastGap;
    if (jump) lastGap = run.offset + gap.start;
    run.tick(STEP, right, 1, jump);
    roll(run, 3, right, 1);
  }
  assert.ok(run.s + run.offset >= distance, 'stalled at ' + (run.s + run.offset));
}

test('All five courses can be completed with every orb at 30 Hz input', () => {
  for (let world = 0; world < 5; world++) {
    const run = new Run(world, 'time');
    followEnergy(run, run.length);
    assert.equal(run.finish, true);
    assert.equal(run.checkpoint, run.checkpoints.length);
    assert.equal(run.points, run.energy.length, 'world ' + world);
    assert.ok(!run.events.includes('fall'));
  }
  const final = new Run(4);
  assert.equal(final.track(0).angle, 0);
  assert.equal(final.track(180).angle, 3 * Math.PI / 4);
  assert.equal(final.track(final.length).angle, 2 * Math.PI);
});

test('Endless rebasing preserves the road, orbs, checkpoint and limited working set', () => {
  const run = new Run(0, 'endless');
  for (let i = 1; i <= 20; i++) {
    const samples = [110, 120, 130, 180, 240, 335];
    const ahead = samples.map(s => run.track(s));
    followEnergy(run, i * 120);
    assert.equal(run.offset, i * 120);
    assert.ok(run.s >= 0 && run.s < 1);
    assert.equal(run.checkpoint, i * 2);
    assert.ok(run.energy.length <= 62 && run.checkpoints.length === 6);
    assert.ok(run.points >= i * 19);
    assert.equal(run.energy.find(e => e.s === -1).taken, true);
    assert.ok(run.events.includes('shift'));
    assert.ok(!run.events.includes('fall'));
    run.events.length = 0;
    samples.forEach((s, j) => {
      const now = run.track(s - run.shift);
      assert.ok(Math.abs(ahead[j].x - now.x) < 1e-10);
      assert.ok(Math.abs(ahead[j].y - now.y) < 1e-10);
    });
  }
  const points = run.points;
  for (let i = 0; i < 240 && !run.events.includes('fall'); i++) run.tick(STEP, 1, 0);
  assert.ok(run.events.includes('fall'));
  assert.equal(run.s, 0);
  assert.equal(run.offset, 2400);
  assert.equal(run.points, points);
  assert.ok(!run.finish);
});
