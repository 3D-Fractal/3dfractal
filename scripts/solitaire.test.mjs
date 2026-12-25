import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Solitaire, rank, suit } from '../games/crystal-solitaire/rules.js';

const S = n => n - 1, H = n => n + 12, C = n => n + 25, D = n => n + 38;
const cards = Array.from({ length: 52 }, (_, i) => i);
const restore = game => Solitaire.fromJSON(JSON.parse(JSON.stringify(game)));

// Specify just the cards needed, in tableau order and then draw order.
// Tests exercise the normal deal and legal inputs, never patch a live board.
function deck(columns, stock = []) {
  const order = [];
  for (let row = 0; row < 7; row++) {
    for (let p = row; p < 7; p++) order.push(columns[p]?.[row]);
  }
  order.push(...stock);
  const rest = cards.filter(c => !order.includes(c));
  const filled = order.map(c => c ?? rest.shift());
  return filled.concat(rest).reverse();
}

function tops(...values) {
  return values.map((card, i) => [...Array(i), card]);
}

test('A row-wise Klondike deal uses all 52 cards and leaves seven face up', () => {
  const g = new Solitaire(1, cards);
  assert.deepEqual(g.piles.map(p => p.length), [24, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(g.hidden, [24, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(g.piles[6], [51]);
  assert.deepEqual(g.piles[7], [50, 44]);
  assert.deepEqual(g.piles.flat().sort((a, b) => a - b), cards);
  assert.deepEqual([S(1), H(1), C(1), D(1)].map(suit), [0, 1, 2, 3]);
  assert.deepEqual([S(1), H(10), C(11), D(13)].map(rank), [1, 10, 11, 13]);
  assert.equal(g.won, false);
  assert.equal(g.canUndo, false);
  assert.equal(g.undo(), false);
  assert.throws(() => new Solitaire(2));
  assert.throws(() => new Solitaire(1, cards.slice(1)));
  assert.throws(() => new Solitaire(1, cards.map(() => 1)));
});

test('Only alternating descending runs move, uncovering one card. Undo also hides it again', () => {
  const columns = tops(S(6), H(7), C(8), H(8), S(13));
  columns[1][0] = D(4);
  const g = new Solitaire(1, deck(columns));
  assert.ok(g.move(6, 0, 7));
  assert.deepEqual(g.piles[7], [D(4), H(7), S(6)]);
  const before = g.toJSON();
  for (const args of [[7, 0, 8], [7, 1, 9], [7, 2, 8], [7, 1, 6], [7, 1, 7],
    [7, 1, 3], [0, 23, 8], [7, 1, 1], [7, 1, 13], [7, -1, 8], [7, .5, 8]]) {
    assert.equal(g.valid(...args), false);
    assert.equal(g.move(...args), false);
  }
  assert.deepEqual(g.toJSON(), before);
  assert.ok(g.move(7, 1, 8));
  assert.deepEqual(g.piles[8].slice(-3), [C(8), H(7), S(6)]);
  assert.deepEqual(g.piles[7], [D(4)]);
  assert.equal(g.hidden[7], 0);
  assert.ok(g.undo());
  assert.equal(g.hidden[7], 1);
  assert.deepEqual(g.toJSON(), before);
  assert.ok(g.move(10, 4, 6));
  assert.equal(g.moves, 2);
});

test('Quick moves prefer fixed foundations. Only the top card can leave a foundation or waste', () => {
  const g = new Solitaire(3, deck(tops(S(1), H(2), S(2), H(3), D(5), H(7)), [S(6), H(5), C(4)]));
  assert.equal(g.valid(6, 0, 7), true);
  assert.equal(g.quick(6, 0), 2);
  assert.equal(g.move(6, 0, 3), false);
  assert.equal(g.move(8, 2, 2), false);
  assert.ok(g.move(6, 0, 2) && g.move(8, 2, 2));
  assert.equal(g.move(2, 0, 7), false);
  assert.ok(g.move(2, 1, 9));
  assert.ok(g.draw());
  assert.deepEqual(g.piles[1], [S(6), H(5), C(4)]);
  assert.equal(g.quick(1, 0), -1);
  assert.equal(g.move(1, 0, 11), false);
  assert.ok(g.move(1, 2, 10));
});

test('Draw three allows partial groups and repeated redeals. Undo survives reload across both', () => {
  const g = new Solitaire(3, deck([], [S(3), S(2), S(1)]));
  g.draw();
  g.move(1, 2, 2);
  while (g.piles[0].length) g.draw();
  const waste = g.piles[1].slice();
  assert.equal(waste.length, 23);
  for (let i = 0; i < 5; i++) {
    assert.ok(g.draw());
    assert.deepEqual(g.piles[0], [...waste].reverse());
    assert.equal(g.hidden[0], 23);
    for (let i = 0; i < 7; i++) g.draw();
    assert.equal(g.piles[0].length, 2);
    g.draw();
    assert.deepEqual(g.piles[1], waste);
  }
  const copy = restore(g);
  assert.deepEqual(copy.piles, g.piles);
  assert.ok(copy.undo());
  assert.equal(copy.hidden[0], 2);
  for (let i = 0; i < 8; i++) assert.ok(copy.undo());
  assert.deepEqual(copy.piles[1], waste);
  while (copy.canUndo) copy.undo();
  assert.equal(copy.moves, 0);
  assert.deepEqual(copy.piles, new Solitaire(3, deck([], [S(3), S(2), S(1)])).piles);
});

test('Hints favour uncovering hidden cards over a visible ace and never change the position', () => {
  const columns = tops(S(1), H(6), C(7), S(9), C(11), H(11), C(5));
  columns[6][5] = C(2);
  const g = new Solitaire(1, deck(columns));
  const before = g.toJSON();
  assert.deepEqual(g.hint(), { from: 12, index: 6, to: 7 });
  assert.deepEqual(g.toJSON(), before);
  g.move(12, 6, 7);
  assert.deepEqual(g.hint(), { from: 7, index: 1, to: 8 });
});

test('Hints account for draw-three accessibility and do not suggest endless fruitless redeals', () => {
  const columns = tops(S(2), S(3), S(4), S(5), S(6), S(7), S(8));
  const stock = cards.filter(c => rank(c) >= 9 || suit(c) === 2 && rank(c) > 1).slice(0, 24);
  stock[0] = H(2);
  const blocked = new Solitaire(3, deck(columns, stock));
  assert.equal(blocked.hint(), null);
  const one = new Solitaire(1, deck(columns, stock));
  assert.deepEqual(one.hint(), { from: 0, index: 23, to: 1 });
  [stock[0], stock[2]] = [stock[2], stock[0]];
  const three = new Solitaire(3, deck(columns, stock));
  assert.deepEqual(three.hint(), { from: 0, index: 23, to: 1 });
  three.draw();
  assert.deepEqual(three.hint(), { from: 1, index: 2, to: 7 });
  while (three.piles[0].length) three.draw();
  assert.deepEqual(three.hint(), { from: 0, index: -1, to: 1 });
});

test('Hints promote a free seven instead of moving a six between two sevens forever', () => {
  const columns = tops(S(7), H(1), C(11), C(12), S(11), S(12), S(10));
  columns[1][0] = C(7);
  const stock = [...cards.slice(0, 6), ...cards.slice(26, 32), D(6)];
  const g = new Solitaire(1, deck(columns, stock));
  assert.ok(g.move(7, 1, 3));
  for (const card of stock) {
    assert.ok(g.draw());
    assert.ok(g.move(1, 0, card === D(6) ? 6 : 2 + suit(card)));
  }
  assert.ok(g.valid(6, 1, 7));
  assert.deepEqual(g.hint(), { from: 7, index: 0, to: 4 });
});

test('Two fully playable deals permit auto-finish only once the last hidden card is exposed', () => {
  for (const count of [1, 3]) {
    let next = 24;
    const columns = Array.from({ length: 7 }, (_, i) => [45 + i, ...Array.from({ length: i }, () => next++).reverse()]);
    const stock = [];
    for (let i = 0; i < 24; i += count) stock.push(...cards.slice(i, i + count).reverse());
    const g = new Solitaire(count, deck(columns, stock));
    for (let i = 0; i < 24; i++) {
      if (i % count === 0) assert.ok(g.draw());
      assert.equal(g.auto(), null);
      assert.ok(g.move(1, g.piles[1].length - 1, 2 + suit(i)));
    }
    assert.equal(g.draw(), false);
    for (let i = 24; i < 45; i++) {
      assert.equal(g.auto(), null);
      const from = g.piles.findIndex(p => p.at(-1) === i);
      assert.ok(g.move(from, g.piles[from].length - 1, 2 + suit(i)));
    }
    for (let i = 0; i < 7; i++) {
      const { from, index, to } = g.auto();
      assert.ok(g.move(from, index, to));
    }
    assert.equal(g.won, true);
    assert.equal(g.auto(), null);
    assert.equal(g.hint(), null);
    const copy = restore(g);
    assert.ok(copy.won && copy.undo() && !copy.won);
    assert.deepEqual(copy.auto(), { from: 12, index: 0, to: 5 });
  }
});

test('Malformed decks, actions and illegal histories cannot be restored', () => {
  const data = new Solitaire(1, cards).toJSON();
  assert.equal(Solitaire.fromJSON(null), null);
  for (const bad of [{ drawCount: 2 }, { deck: cards.slice(1) }, { deck: [...cards.slice(1), 52] },
    { deck: cards.map(() => 0) }, { history: {} }, { history: [[]] },
    { history: [[12, 0, 6]] }, { history: [null, [1, 0, 5]] }]) {
    assert.equal(Solitaire.fromJSON({ ...data, ...bad }), null);
  }
});
