import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Go, chooseMove } from '../games/go/rules.js';

function position(...moves) {
  const game = new Go();
  for (const i of moves) assert.ok(i === -1 ? game.pass() : game.play(i), 'move ' + i);
  return game;
}

function restore(game) {
  return Go.fromJSON(JSON.parse(JSON.stringify(game)));
}

test('Board sizes, opening turn, komi and illegal moves', () => {
  for (const size of [9, 13, 19]) {
    const g = new Go(size);
    assert.deepEqual(g.board, Array(size * size).fill(0));
    assert.equal(g.turn, 1);
    assert.equal(g.last, -1);
    assert.equal(g.canUndo, false);
    assert.equal(g.undo(), false);
    assert.deepEqual(g.score(), { black: 0, white: 6.5 });
    for (const i of [-1, size * size, .5, '0']) assert.equal(g.play(i), false);
    assert.ok(g.play(0));
    assert.equal(g.play(0), false);
    assert.equal(g.error, 'occupied');
    assert.equal(g.moves, 1);
    assert.equal(g.turn, 2);
    assert.equal(restore(g).size, size);
  }
  assert.throws(() => new Go(10), RangeError);
});

test('Both adjacent chains are captured before checking suicide, and undo restores them', () => {
  const g = position(2, 1, 10, 9, 18, 80);
  const state = g.toJSON();
  assert.ok(g.play(0));
  assert.equal(g.board[1], 0);
  assert.equal(g.board[9], 0);
  assert.equal(g.captures[1], 2);
  assert.deepEqual(g.score(), { black: 6, white: 7.5 });
  assert.ok(g.undo());
  assert.deepEqual(g.toJSON(), state);
  assert.equal(g.captures[1], 0);
  assert.equal(g.board[1], 2);
  assert.equal(g.board[9], 2);
  assert.ok(g.play(0));
});

test('Suicide leaves the board, turn, last move and history untouched', () => {
  const g = position(1, 0, 9);
  const before = g.toJSON();
  assert.equal(g.play(0), false);
  assert.equal(g.error, 'suicide');
  assert.deepEqual(g.toJSON(), before);
  assert.equal(g.board[0], 0);
  assert.equal(g.last, 9);
  assert.equal(g.turn, 2);
  assert.ok(g.play(80));
  assert.equal(g.error, null);
});

test('Positional superko survives two passes, resumed play and save/restore', () => {
  const g = position(19, 20, 21, 28, 11, 30, 80, 38, 29);
  assert.equal(g.board[20], 0);
  assert.equal(g.play(20), false);
  assert.equal(g.error, 'ko');
  assert.ok(g.pass() && g.pass() && g.resume());
  const resumed = restore(g);
  assert.equal(resumed.passes, 0);
  assert.equal(resumed.play(20), false);
  assert.equal(resumed.error, 'ko');
  assert.notEqual(chooseMove(resumed), 20);
  assert.ok(resumed.play(79) && resumed.play(70) && resumed.play(20));
  assert.equal(resumed.board[29], 0);
  assert.equal(resumed.captures[2], 1);
  const saved = restore(resumed);
  assert.ok(saved.undo() && saved.undo() && saved.undo());
  assert.deepEqual(saved.toJSON(), g.toJSON());
  assert.equal(saved.play(20), false);
  assert.equal(saved.error, 'ko');
});

test('Area scoring includes surrounded corners but excludes shared space', () => {
  const g = position(1, 79, 9, 71, -1, -1);
  assert.equal(g.phase, 'scoring');
  assert.equal(g.passes, 2);
  assert.equal(g.last, -1);
  const area = g.ownership();
  assert.equal(area[0], 1);
  assert.equal(area[80], 2);
  assert.equal(area[40], 0);
  assert.deepEqual(g.score(), { black: 3, white: 9.5 });
  assert.ok(g.undo());
  assert.equal(g.phase, 'play');
  assert.equal(g.passes, 1);
  assert.ok(g.play(40));
  assert.equal(g.passes, 0);
});

test('Dead marks affect a whole chain, can be disputed, and survive final scoring', () => {
  const g = position(0, 2, 9, 11);
  assert.equal(g.finish(), false);
  assert.equal(g.toggleDead(0), false);
  assert.ok(g.pass() && g.pass());
  assert.equal(g.play(5), false);
  assert.equal(g.pass(), false);
  assert.equal(g.toggleDead(5), false);
  assert.ok(g.toggleDead(0));
  assert.deepEqual(g.dead, new Set([0, 9]));
  assert.equal(g.board[9], 1);
  assert.deepEqual(g.score(), { black: 0, white: 87.5 });
  const resumed = restore(g);
  assert.ok(resumed.toggleDead(9));
  assert.equal(resumed.dead.size, 0);
  assert.ok(resumed.toggleDead(2) && resumed.resume());
  assert.equal(resumed.dead.size, 0);
  assert.equal(resumed.turn, 1);
  assert.deepEqual(resumed.score(), { black: 2, white: 8.5 });
  assert.ok(g.finish());
  const end = restore(g);
  assert.equal(end.phase, 'end');
  assert.deepEqual(end.score(), g.score());
  assert.equal(end.play(3), false);
  assert.equal(end.resume(), false);
  assert.equal(end.toggleDead(0), false);
  assert.ok(end.undo());
  assert.equal(end.phase, 'play');
  assert.equal(end.dead.size, 0);
});

test('Reject corrupt saves, illegal replays and partial dead chains', () => {
  const saved = position(0, 2, 9, -1, -1).toJSON();
  for (const bad of [null, {}, { ...saved, moves: [0, 0] }, { ...saved, phase: 'other' },
    { ...saved, dead: [9] }, { ...saved, dead: [3] }]) {
    assert.throws(() => Go.fromJSON(bad));
  }
});

test('The local opponent captures or saves a corner in atari without mutating the game', () => {
  for (const g of [position(1, 0), position(1, 0, 80)]) {
    const before = structuredClone(g);
    assert.equal(chooseMove(g), 9);
    assert.deepEqual({ ...g }, before);
  }
});

test('Local opponents play legal moves and pass on a settled board', () => {
  const g = new Go();
  while (g.phase === 'play' && g.moves < 3 * g.board.length) {
    const i = chooseMove(g);
    assert.ok(i === -1 ? g.pass() : g.play(i));
  }
  assert.ok(g.board.includes(1) && g.board.includes(2));
  assert.equal(g.phase, 'scoring');
  assert.equal(chooseMove(g), -1);
});
