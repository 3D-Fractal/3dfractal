import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  Chess, KING, ROOK, PAWN, legalMoves, after, square, notation,
} from '../games/crystal-chess/rules.js';
import { chooseMove } from '../games/crystal-chess/opponent.js';

function play(game, sequence) {
  for (const move of sequence.split(' ')) assert.ok(game.play(move), move);
}

function perft(position, depth) {
  const moves = legalMoves(position);
  return depth===1 ? moves.length : moves.reduce((n,m) => n+perft(after(position,m),depth-1),0);
}

test('Crystal Chess legal move counts match the opening and Kiwipete test positions', () => {
  const opening = new Chess();
  const tactical = new Chess('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  assert.deepEqual([1,2,3].map(n => perft(opening.position,n)),[20,400,8902]);
  assert.deepEqual([1,2,3].map(n => perft(tactical.position,n)),[48,2039,97862]);
});

test('A pinned rook cannot expose its king and an attacked square cannot be entered', () => {
  const game = new Chess('4r1k1/8/8/8/8/8/4R3/4K3 w - - 0 1');
  assert.equal(game.play('e2d2'),false);
  play(game,'e2e8');
  assert.equal(game.check,true);
  assert.equal(game.play('g8f8'),false);
  play(game,'g8h7');
  assert.equal(game.check,false);
});

test('Castling moves both pieces and cannot go through check or reuse a moved rook', () => {
  const game = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  play(game,'e1g1 e8c8');
  assert.equal(game.board[square('g1')],KING);
  assert.equal(game.board[square('f1')],ROOK);
  assert.equal(game.board[square('c8')],-KING);
  assert.equal(game.board[square('d8')],-ROOK);
  assert.equal(game.position.castle,0);
  game.undo();
  game.undo();
  play(game,'h1h2 h8h7 h2h1 h7h8');
  assert.equal(game.play('e1g1'),false);
  assert.ok(game.play('e1c1'));
  const through = new Chess('k4r2/8/8/8/8/8/8/4K2R w K - 0 1');
  assert.equal(through.play('e1g1'),false);
});

test('En passant expires, removes the correct pawn and rejects a discovered check', () => {
  const game = new Chess();
  play(game,'e2e4 a7a6 e4e5 d7d5 e5d6');
  assert.equal(game.board[square('d5')],0);
  assert.equal(game.board[square('d6')],PAWN);
  game.undo();
  play(game,'a2a3 a6a5');
  assert.equal(game.play('e5d6'),false);
  const pinned = new Chess('7k/8/8/r4pPK/8/8/8/8 w - f6 0 2');
  assert.equal(pinned.play('g5f6'),false);
});

test('All four promotion choices work for a capture and a quiet move', () => {
  for (const target of ['a8','b8']) for (const choice of 'qrbn') {
    const game = new Chess('1r5k/P7/8/8/8/8/8/4K3 w - - 0 1');
    assert.equal(game.play('a7'+target),false);
    assert.ok(game.play('a7'+target+choice));
    assert.equal(game.board[square(target)],' pnbrqk'.indexOf(choice));
    assert.equal(notation(game.last),'a7'+target+choice);
  }
});

test('The local opponent finds mate in one and cannot alter the position during search', () => {
  const game = new Chess();
  play(game,'f2f3 e7e5 g2g4');
  const before = structuredClone(game.position);
  const move = chooseMove(game.position);
  assert.equal(move,'d8h4');
  assert.deepEqual(game.position,before);
  assert.ok(game.play(move));
  assert.equal(game.result,'mate');
  assert.equal(chooseMove(game.position),null);
  assert.equal(game.play('a2a3'),false);
});

test('Stalemate, insufficient material and 50 full quiet moves are draws', () => {
  assert.equal(new Chess('7k/5K2/6Q1/8/8/8/8/8 b - - 0 1').result,'stalemate');
  assert.equal(new Chess('7k/8/8/8/8/8/8/2B1K3 w - - 0 1').result,'material');
  assert.equal(new Chess('5b1k/8/8/8/8/8/8/2B1K3 w - - 0 1').result,'material');
  assert.equal(new Chess('4b2k/8/8/8/8/8/8/2B1K3 w - - 0 1').result,'');
  const game = new Chess('7k/8/8/8/8/8/8/R3K3 w - - 99 51');
  play(game,'a1a2');
  assert.equal(game.result,'fifty');
});

test('A save restores repetition and undo history, including a non-capturable pawn target', () => {
  const game = new Chess();
  play(game,'e2e4 g8f6 g1f3 f6g8 f3g1');
  const saved = Chess.fromJSON(JSON.parse(JSON.stringify(game)));
  assert.deepEqual(saved.position,game.position);
  play(saved,'g8f6 g1f3 f6g8 f3g1');
  assert.equal(saved.result,'repetition');
  assert.ok(saved.undo());
  assert.equal(saved.result,'');
  assert.ok(saved.play('b1c3'));
  assert.throws(() => Chess.fromJSON(['e2e5']));
});
