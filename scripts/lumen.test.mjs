import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COOLDOWN, FREEZE, Lumen } from '../games/lumen/rules.js';

const step = 1 / 3.5; // Travel time between two centres.
const directions = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b);
const restore = game => Lumen.fromJSON(JSON.parse(JSON.stringify(game)));

function walk(g, route, frames = 1) {
  for (const action of route) {
    if (action === '*') {
      assert.ok(g.freeze());
      continue;
    }
    assert.ok(g.steer(...directions[action]));
    for (let i = 0; i < frames; i++) g.tick(step / frames);
  }
}

test('Every maze is connected, with loops, safe starts and no dead ends', () => {
  const layouts = new Set();
  for (const level of [1, 2, 3]) {
    const g = new Lumen(level);
    assert.equal(g.size, 11);
    assert.equal(g.walls.length, 121);
    layouts.add(g.walls.join(''));
    const seen = new Set([g.player.y * 11 + g.player.x]);
    for (const i of seen) {
      let branches = 0;
      for (const n of [i - 1, i + 1, i - 11, i + 11]) {
        if (Math.abs(n % 11 - i % 11) > 1 || g.walls[n] !== 0) continue;
        seen.add(n);
        branches++;
      }
      assert.ok(branches >= 2);
    }
    assert.equal(seen.size, g.walls.filter(v => v === 0).length);
    assert.ok(seen.has(g.exit) && !g.lights.has(g.exit));
    assert.equal(g.lights.size, g.totalLights);
    assert.ok(g.lights.size >= 16 && g.lights.size <= 26);
    for (const light of g.lights) assert.ok(seen.has(light));
    assert.equal(g.drones.length, level);
    for (const d of g.drones) {
      assert.ok(seen.has(d.y * 11 + d.x));
      assert.ok(Math.hypot(d.x - g.player.x, d.y - g.player.y) >= 5);
    }
    const initial = g.toJSON();
    assert.equal(g.freeze(), false);
    assert.equal(g.steer(1, -1), false);
    g.tick(20);
    assert.deepEqual(g.toJSON(), initial);
  }
  assert.equal(layouts.size, 3);
});

test('A turn waits for the first opening, preserves speed and can reverse immediately', () => {
  const g = new Lumen();
  g.steer(1, 0);
  g.tick(.6 * step);
  g.steer(0, -1);
  g.tick(step);
  close(g.player.x, 6.6);
  assert.equal(g.player.y, 5);
  g.tick(.65 * step);
  assert.equal(g.player.x, 7);
  close(g.player.y, 4.75);
  assert.equal(g.player.dy, -1);
  g.steer(0, 1);
  assert.equal(g.player.dy, 1);
  g.tick(.25 * step);
  assert.equal(g.player.y, 5);
  assert.equal(g.score, 10);
  assert.deepEqual(g.events, ['light']);
});

test('Walls stop motion, the outer rim never wraps and a locked exit stays inactive', () => {
  const g = new Lumen();
  walk(g, 'UUU');
  g.tick(.5);
  assert.deepEqual(g.player, { x: 5, y: 2, dx: 0, dy: 0 });
  walk(g, 'LUUR');
  assert.equal(g.player.x + 11 * g.player.y, g.exit);
  assert.equal(g.level, 1);
  g.tick(1.5);
  assert.deepEqual(g.player, { x: 10, y: 0, dx: 0, dy: 0 });
  assert.equal(g.steer(1, 0), false);
  assert.equal(g.steer(0, -1), false);
  g.tick(.1);
  assert.equal(g.player.x, 10);
  assert.ok(g.lights.size > 0);
});

test('Freeze permits a safe crossing and recharges from the instant of activation', () => {
  const g = new Lumen();
  g.steer(-1, 0);
  g.tick(5);
  const before = structuredClone(g.drones);
  assert.ok(g.freeze());
  assert.equal(g.freezeLeft, FREEZE);
  assert.equal(g.freeze(), false);
  g.steer(0, 1);
  g.tick(FREEZE);
  assert.equal(g.player.y, 10);
  assert.deepEqual(g.drones, before);
  assert.equal(g.freezeLeft, 0);
  assert.equal(g.lives, 3);
  g.tick(COOLDOWN - FREEZE - .1);
  assert.notDeepEqual(g.drones, before);
  assert.equal(g.freeze(), false);
  g.tick(.1);
  assert.ok(g.freeze());
});

test('A collision takes a single life, preserves collected lights and waits for input', () => {
  const g = new Lumen();
  for (const lives of [2, 1, 0]) {
    g.steer(-1, 0);
    g.tick(10);
    assert.equal(g.lives, lives);
    assert.equal(g.state, lives ? 'ready' : 'over');
    assert.equal(g.score, 20);
    assert.equal(g.lights.size, g.totalLights - 2);
    assert.equal(g.events.filter(e => e === 'hit').length, 1);
    assert.equal(g.events.includes('over'), !lives);
    g.events.splice(0);
    const saved = g.toJSON();
    g.tick(30);
    assert.deepEqual(g.toJSON(), saved);
    assert.deepEqual(restore(g).toJSON(), saved);
  }
  assert.equal(g.steer(0, 1), false);
});

test('Saves preserve movement, patrols, pending turns and cooldown without replaying cues', () => {
  const g = new Lumen();
  g.steer(1, 0);
  g.tick(.17);
  g.steer(0, -1);
  g.freeze();
  const copy = restore(g);
  assert.deepEqual(copy.events, []);
  for (const dt of [.3, .2, 1.4, 3, 1]) {
    copy.tick(dt);
    g.tick(dt);
    assert.deepEqual(copy.toJSON(), g.toJSON());
  }
  const data = g.toJSON();
  assert.equal(Lumen.fromJSON(null), null);
  assert.equal(Lumen.fromJSON({}), null);
  for (const bad of [{ player: null }, { level: 4 }, { lives: 0 }, { state: 'won' }, { lights: [0, 0] },
    { score: 4000 }, { drones: [] }, { cooldown: -1 }, { pending: 42 },
    { player: { x: 1, y: 1, dx: 0, dy: 0 } }, { player: { x: 0, y: 0, dx: -1, dy: 0 } }]) {
    assert.equal(Lumen.fromJSON({ ...data, ...bad }), null);
  }
});

test('All three stages can be cleared without a hit, even at different frame rates', () => {
  // A live playthrough. Each letter moves one tile, * activates freeze.
  const routes = [
    'UUURUURRRRDDLLDDDRLLDRDDRRDDLLLLUULLDDLLLLUURRUUULRRLUUULLUURRRRR',
    'RRUUURLDDDRRRUDDDDDDLLUUULLLDDRLDLLLLLUURRRUUULLLDUUUUUURRDDDRRRUULRURRRRR',
    'LLRUULLULLUURRRRRDDUURRR*RRDDLLDDLDRRRDDDLLULLDLDDRRRLLLLLLLLUURRUUULLDDDD*D',
  ];
  for (const frames of [1, 9, 19]) {
    const g = new Lumen();
    let score = 0;
    for (const [i, route] of routes.entries()) {
      assert.equal(g.state, 'ready');
      assert.equal(g.level, i + 1);
      score += 10 * g.totalLights + 100;
      walk(g, route, frames);
      assert.equal(g.lives, 3);
      assert.equal(g.score, score);
      assert.deepEqual(g.events.splice(0).filter(e => e !== 'light' && e !== 'freeze'),
        ['open', i === 2 ? 'won' : 'level']);
      assert.deepEqual(restore(g).toJSON(), g.toJSON());
    }
    assert.equal(g.state, 'won');
    assert.equal(g.lights.size, 0);
    assert.equal(g.steer(0, -1), false);
  }
});
