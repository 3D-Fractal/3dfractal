import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Pinball, BALL, BUMPERS, TARGETS, RAILS, PLUNGER, W, H } from '../games/infinity-pinball/rules.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b);
const restore = game => Pinball.fromJSON(JSON.parse(JSON.stringify(game)));

function shot(x, y, vx, vy) {
  const g = new Pinball();
  g.launch();
  g.ball = { x, y, vx, vy };
  return g;
}

test('Plunger charges while held, saturates, cancels on pause and fires on release', () => {
  const g = new Pinball();
  assert.ok(g.pull(true));
  g.tick(.45);
  close(g.charge, .5);
  close(g.ball.y, PLUNGER.y + .5 * PLUNGER.travel);
  g.release();
  assert.equal(g.state, 'ready');
  assert.equal(g.ball.y, PLUNGER.y);
  g.pull(true);
  g.tick(2);
  assert.equal(g.charge, 1);
  assert.equal(g.ball.vy, 0);
  assert.ok(g.pull(false));
  assert.equal(g.state, 'live');
  assert.equal(g.charge, 0);
  const tap = new Pinball();
  tap.launch();
  assert.ok(g.ball.vy < tap.ball.vy && tap.ball.vy < 0);
  assert.equal(g.launch(), false);
  assert.equal(g.pull(true), false);
});

test('Launch speed range clears the curved orbit and drains without stalls or tunnelling', () => {
  for (const duration of [0, .06, .1, .225, .35, .55, .7, .85, .9]) {
    const g = new Pinball();
    g.pull(true);
    g.tick(duration);
    g.pull(false);
    let orbit = false, returnLane = false;
    for (let i = 0; i < 600 && g.state === 'live'; i++) {
      g.tick(1 / 30);
      const { x, y } = g.ball;
      assert.ok(x > BALL && x < W - BALL && y > BALL && y <= H + BALL);
      if (y < 1 && x < W / 2) orbit = true;
      if (orbit && x < 1 && y > 5) returnLane = true;
    }
    assert.ok(orbit && returnLane);
    assert.ok(g.score > 0);
    assert.equal(g.state, 'ready');
    assert.equal(g.balls, 2);
  }
});

test('Each flipper launches a descending ball up and inward, including a very quick tap', () => {
  const results = [0, 1].map(i => {
    const g = new Pinball();
    const f = g.flippers[i];
    g.launch();
    g.ball = { x: f.x + 1.4 * Math.cos(f.angle), y: f.y + 1.4 * Math.sin(f.angle) - .6, vx: 0, vy: 5 };
    g.flip(i, true);
    g.flip(i, false);
    g.tick(.04);
    assert.ok(g.events.some(e => e.type === 'hit' && e.index === i));
    assert.ok(g.ball.vy < -10 && f.side * g.ball.vx < 0);
    assert.ok(f.lift > 0 && !g.flippers[1 - i].lift);
    return g.ball;
  });
  close(results[0].vx, -results[1].vx);
  close(results[0].vy, results[1].vy);
});

test('Flippers can be held together and released independently', () => {
  const g = new Pinball();
  g.flip(0, true);
  g.flip(1, true);
  g.tick(.25);
  assert.deepEqual(g.flippers.map(f => f.lift), [1, 1]);
  g.flip(1, false);
  g.tick(.2);
  assert.deepEqual(g.flippers.map(f => f.lift), [1, 0]);
  g.release();
  g.tick(.2);
  assert.deepEqual(g.flippers.map(f => f.lift), [0, 0]);
});

test('A bumper and a slingshot repel the ball and report the correct contact with points', () => {
  const p = BUMPERS[2];
  const pop = shot(p.x, p.y + p.r + BALL + .1, 0, -10);
  pop.tick(.035);
  assert.ok(pop.ball.vy > 10);
  assert.equal(pop.score, 100);
  assert.ok(pop.events.some(e => e.type === 'bumper' && e.index === 2));
  const sling = shot(3.25, 11.35, -12, 0);
  sling.tick(.05);
  assert.ok(sling.ball.vx > 0 && sling.ball.vy < 0);
  assert.equal(sling.score, 50);
  const hit = sling.events.find(e => e.type === 'rubber');
  assert.equal(RAILS[hit.index].kind, 'rubber');
});

test('Lighting all three rings awards one bonus, then multiplies later shots', () => {
  const g = new Pinball();
  g.launch();
  for (const { x, y } of TARGETS) {
    g.ball = { x, y, vx: 0, vy: 0 };
    g.tick(.08);
  }
  assert.equal(g.score, 3 * 250 + 1000);
  assert.equal(g.multiplier, 2);
  assert.equal(g.events.filter(e => e.type === 'bonus').length, 1);
  g.ball = { x: 5, y: 10, vx: 0, vy: 0 };
  g.tick(.01);
  assert.ok(!g.lit.some(Boolean));
  g.ball = { x: TARGETS[1].x, y: TARGETS[1].y, vx: 0, vy: 0 };
  g.tick(.05);
  assert.equal(g.events.at(-1).points, 500);
});

test('Fixed substeps reproduce a live launch and timed flipper save at different frame rates', () => {
  function run(rate) {
    const g = new Pinball();
    g.launch();
    for (let i = 0; i < rate * 3.2; i++) g.tick(1 / rate);
    g.flip(1, true);
    g.flip(1, false);
    for (let i = 0; i < rate * .3; i++) g.tick(1 / rate);
    assert.ok(g.events.some(e => e.type === 'hit' && e.index === 1));
    assert.ok(g.ball.y < 9 && g.ball.vy < 0);
    return g;
  }
  const slow = run(30), fast = run(120);
  assert.deepEqual(slow.ball, fast.ball);
  assert.deepEqual(slow.events, fast.events);
});

test('Saves preserve physics and reject corrupt input. Three drains end a game', () => {
  const g = new Pinball();
  g.launch();
  g.tick(3.19);
  g.flip(1, true);
  g.tick(.043);
  const copy = restore(g);
  assert.deepEqual(copy.events, []);
  for (const game of [g, copy]) {
    game.flip(1, false);
    game.tick(.35);
  }
  assert.deepEqual(copy.toJSON(), g.toJSON());
  for (const invalid of [{ balls: -1 }, { state: 'over' }, { ball: { x: NaN } },
    { charge: 2 }, { lit: [] }, { flippers: [null, null] }]) {
    assert.equal(Pinball.fromJSON({ ...g.toJSON(), ...invalid }), null);
  }
  const score = g.score;
  for (const balls of [2, 1, 0]) {
    if (g.state === 'ready') g.launch();
    g.ball = { x: W / 2, y: H - .1, vx: 0, vy: 8 };
    g.tick(.1);
    assert.equal(g.balls, balls);
    assert.equal(g.state, balls ? 'ready' : 'over');
    assert.equal(g.score, score);
  }
  assert.equal(g.launch(), false);
  assert.equal(g.events.at(-1).type, 'over');
});
