import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Prisma } from '../games/prisma/rules.js';

const duo = (x, y, color = 1) => ({ x, y, color, cells: [[0, 0], [1, 0]] });

test('Seeded clusters use four colours and only duos, triads and pentads', () => {
  const sizes = new Set(), colors = new Set();
  for (let i = 0; i < 80; i++) {
    const game = new Prisma(i * 104729);
    assert.deepEqual(game.toJSON(), new Prisma(i * 104729).toJSON());
    assert.deepEqual(game.board, Array(120).fill(0));
    for (const p of [game.active, game.next]) {
      assert.equal(p.y, 0);
      assert.equal(new Set(p.cells.map(([x, y]) => x + 8 * y)).size, p.cells.length);
      sizes.add(p.cells.length);
      colors.add(p.color);
    }
  }
  assert.deepEqual([...sizes].sort(), [2, 3, 5]);
  assert.deepEqual([...colors].sort(), [1, 2, 3, 4]);
});

test('Rotation kicks against edges but never clips through occupied cells', () => {
  const g = new Prisma(1);
  g.active = { x: 7, y: 3, cells: [[0, 0], [0, 1], [0, 2]], color: 1 };
  assert.equal(g.move(1), false);
  assert.ok(g.rotate());
  assert.equal(g.active.x, 5);
  assert.equal(g.active.y, 4);
  assert.ok(g.rotate(-1));
  assert.equal(g.active.y, 3);
  assert.ok(g.move(1));
  g.board[3 * 8 + 6] = g.board[4 * 8 + 6] = 3;
  const before = g.toJSON();
  assert.equal(g.rotate(), false);
  assert.equal(g.move(-1), false);
  assert.deepEqual(g.toJSON(), before);
  g.active = duo(0, 14);
  assert.ok(g.rotate(-1));
  assert.equal(g.active.y, 13);
});

test('Ghost and hard drop stop at the first occupied cell and award distance points', () => {
  const g = new Prisma(3);
  g.active = duo(0, 0, 3);
  g.board[8 * 10 + 1] = 4;
  const next = g.next;
  assert.equal(g.ghostY, 9);
  assert.ok(g.softDrop());
  assert.equal(g.active.y, 1);
  assert.ok(g.drop());
  assert.equal(g.score, 1 + 2 * 8);
  assert.deepEqual(g.board.slice(72, 74), [3, 3]);
  assert.deepEqual(g.events.splice(0), [{ type: 'lock', indices: [72, 73] }]);
  assert.deepEqual(g.active, next);
});

test('Grounded adjustments extend the lock delay only a limited number of times', () => {
  const g = new Prisma(24);
  g.active = duo(2, 14);
  assert.equal(g.softDrop(), false);
  for (let i = 0; i < 8; i++) {
    g.tick(0.4);
    assert.ok(g.move(i % 2 ? -1 : 1));
  }
  g.tick(0.3);
  assert.ok(g.move(-1));
  assert.deepEqual(g.events, []);
  g.tick(0.12);
  assert.equal(g.events[0].type, 'lock');
});

test('A row and two overlapping single-colour prisms score together, with unique clear indices', () => {
  const g = new Prisma(2);
  g.active = { x: 2, y: 13, cells: [[0, 0], [1, 0], [2, 0]], color: 4 };
  g.board.splice(104, 16, 1, 2, 0, 0, 0, 1, 2, 3, 0, 0, 4, 4, 4, 0, 0, 0);
  g.drop();
  assert.equal(g.lines, 1);
  assert.equal(g.prisms, 2);
  assert.equal(g.score, 250);
  assert.equal(g.events[1].indices.length, 11);
  assert.equal(new Set(g.events[1].indices).size, 11);
  assert.ok(g.board.every(c => !c));
});

test('Gravity preserves colour order and can form a second wave with a chain multiplier', () => {
  const g = new Prisma(5);
  g.active = duo(0, 13, 1);
  g.board.splice(104, 16, 0, 0, 4, 1, 2, 1, 3, 4, 4, 0, 0, 0, 3, 3, 0, 0);
  g.board[12 * 8 + 4] = g.board[10 * 8 + 5] = 3;
  g.board[2 * 8 + 6] = 1;
  g.board[9 * 8 + 6] = 2;
  g.drop();
  assert.deepEqual(g.events.map(e => e.type), ['lock', 'clear', 'clear']);
  assert.deepEqual(g.events.slice(1).map(e => [e.chain, e.points]), [[1, 100], [2, 150]]);
  assert.equal(g.score, 250);
  assert.deepEqual(g.board.slice(104), [0, 0, 0, 0, 0, 0, 1, 0, 4, 0, 0, 0, 0, 0, 2, 0]);
  assert.equal(g.board.filter(Boolean).length, 3);
});

test('Every sixth row or prism increases speed and the next clear bonus', () => {
  const g = new Prisma(13);
  g.lines = 2;
  g.prisms = 3;
  g.tick(0.74);
  assert.equal(g.active.y, 0);
  function finishRow() {
    g.active = duo(0, 14);
    g.board.fill(4, 114);
    g.drop();
  }
  finishRow();
  assert.equal(g.level, 2);
  g.tick(0.74);
  assert.equal(g.active.y, 1);
  finishRow();
  assert.equal(g.score, 300);
});

test('Elapsed time has the same effect at 30 and 60 Hz as a single long frame', () => {
  const once = new Prisma(100);
  once.tick(40);
  for (const hz of [30, 60]) {
    const g = new Prisma(100);
    for (let i = 0; i < 40 * hz; i++) g.tick(1 / hz);
    assert.deepEqual(g.board, once.board);
    assert.deepEqual(g.active, once.active);
    assert.deepEqual(g.events, once.events);
  }
});

test('Restoring a snapshot retains the lock delay and future pieces without replaying effects', () => {
  const g = new Prisma(829);
  g.active = duo(3, 14);
  g.tick(0.31);
  const snapshot = g.toJSON();
  const resumed = Prisma.fromJSON(JSON.stringify(g));
  assert.deepEqual(resumed.toJSON(), snapshot);
  g.tick(0.11);
  resumed.tick(0.11);
  assert.equal(resumed.events[0].type, 'lock');
  for (let i = 0; i < 5; i++) {
    g.drop();
    resumed.drop();
  }
  assert.deepEqual(resumed.toJSON(), g.toJSON());
  assert.deepEqual(resumed.events, g.events);
  assert.deepEqual(Prisma.fromJSON(g.toJSON()).events, []);
  assert.ok(snapshot.board.every(c => c === 0));
  const corrupted = { ...snapshot, board: [9, ...snapshot.board.slice(1)] };
  assert.equal(Prisma.fromJSON(corrupted), null);
  assert.equal(Prisma.fromJSON({ ...snapshot, active: { ...snapshot.active, cells: [[0, 0]] } }), null);
  assert.equal(Prisma.fromJSON('bad JSON'), null);
});

test('A blocked spawn ends play once, including after reload', () => {
  const g = new Prisma(93);
  g.active = duo(0, 14);
  g.next = duo(3, 0);
  g.board[4] = 3;
  g.drop();
  assert.equal(g.over, true);
  assert.deepEqual(g.events.map(e => e.type), ['lock', 'over']);
  const end = g.toJSON();
  const restored = Prisma.fromJSON(end);
  for (const game of [g, restored]) {
    game.move(-1);
    game.rotate();
    game.softDrop();
    game.drop();
    game.tick(60);
    assert.deepEqual(game.toJSON(), end);
  }
  assert.equal(g.events.length, 2);
});
