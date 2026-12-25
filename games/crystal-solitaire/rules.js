// Spades, hearts, clubs, diamonds. Adjacent suit numbers alternate colour.
export const suit = card => Math.floor(card / 13);
export const rank = card => card % 13 + 1;
const foundation = card => suit(card) + 2;
const columns = [6, 7, 8, 9, 10, 11, 12];
const fits = (card, below) => below === undefined ? rank(card) === 13
  : rank(card) + 1 === rank(below) && suit(card) % 2 !== suit(below) % 2;

function shuffle() {
  const cards = Array.from({ length: 52 }, (_, i) => i);
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

function deckValid(deck) {
  return Array.isArray(deck) && deck.length === 52 && new Set(deck).size === 52 &&
    [...deck].every(card => Number.isInteger(card) && card >= 0 && card < 52);
}

export class Solitaire {
  #deck;
  #history = [];

  // All piles, including the optional initial deck, have their top at the end.
  constructor(drawCount = 1, deck = shuffle()) {
    if (![1, 3].includes(drawCount) || !deckValid(deck)) throw new RangeError('Invalid deal');
    this.drawCount = drawCount;
    this.#deck = deck.slice();
    this.piles = Array.from({ length: 13 }, () => []);
    this.hidden = Array(13).fill(0);
    const stock = this.piles[0] = deck.slice();
    for (let row = 0; row < 7; row++) {
      for (let pile = 6 + row; pile <= 12; pile++) this.piles[pile].push(stock.pop());
      this.hidden[6 + row] = row;
    }
    this.hidden[0] = stock.length;
  }

  get moves() { return this.#history.length; }
  get canUndo() { return this.moves > 0; }
  get won() { return this.piles.slice(2, 6).every(p => p.length === 13); }

  draw() {
    const [stock, waste] = this.piles;
    if (!stock.length && !waste.length) return false;
    const count = Math.min(stock.length, this.drawCount);
    this.#history.push({ action: null, count });
    if (!count) stock.push(...waste.splice(0).reverse());
    else for (let i = 0; i < count; i++) waste.push(stock.pop());
    this.hidden[0] = stock.length;
    return true;
  }

  valid(from, index, to) {
    if (!Number.isInteger(from) || from < 1 || from > 12 || !Number.isInteger(to) ||
        to < 2 || to > 12 || to === from || !Number.isInteger(index)) return false;
    const source = this.piles[from], target = this.piles[to];
    if (index < this.hidden[from] || index >= source.length) return false;
    if (from >= 2 && from < 6 && this.won) return false;
    const card = source[index], single = index === source.length - 1;
    if (to < 6) return single && to === foundation(card) && rank(card) === target.length + 1;
    if (from < 6 && !single) return false;
    if (!fits(card, target.at(-1))) return false;
    for (let i = index + 1; i < source.length; i++) {
      if (!fits(source[i], source[i - 1])) return false;
    }
    return true;
  }

  move(from, index, to) {
    if (!this.valid(from, index, to)) return false;
    const cards = this.piles[from].splice(index);
    this.piles[to].push(...cards);
    const flip = index > 0 && this.hidden[from] === index;
    if (flip) this.hidden[from]--;
    this.#history.push({ action: [from, index, to], count: cards.length, flip });
    return true;
  }

  undo() {
    const prev = this.#history.pop();
    if (!prev) return false;
    if (prev.action) {
      const [from, , to] = prev.action;
      this.piles[from].push(...this.piles[to].splice(-prev.count));
      if (prev.flip) this.hidden[from]++;
    } else {
      const [stock, waste] = this.piles;
      if (!prev.count) waste.push(...stock.splice(0).reverse());
      else for (let i = 0; i < prev.count; i++) stock.push(waste.pop());
      this.hidden[0] = stock.length;
    }
    return true;
  }

  quick(from, index) {
    const card = this.piles[from]?.[index];
    if (card === undefined) return -1;
    const home = foundation(card);
    if (this.valid(from, index, home)) return home;
    return columns.find(to => this.valid(from, index, to)) ?? -1;
  }

  #homeMoves() {
    const moves = [];
    for (const from of [1, ...columns]) {
      const source = this.piles[from], index = source.length - 1;
      if (index < 0) continue;
      const to = foundation(source[index]);
      if (this.valid(from, index, to)) moves.push({ from, index, to });
    }
    return moves.sort((a, b) => this.piles[a.to].length - this.piles[b.to].length);
  }

  auto() {
    if (this.piles[0].length || this.piles[1].length || this.hidden.some(Boolean)) return null;
    return this.#homeMoves()[0] ?? null;
  }

  hint() {
    if (this.won) return null;
    // Uncover cards in deeper columns first, including by moving a whole run.
    const order = [...columns].sort((a, b) => this.hidden[b] - this.hidden[a]);
    for (const from of order) {
      const index = this.hidden[from];
      if (!index) break;
      const to = this.quick(from, index);
      if (to >= 0) return { from, index, to };
    }

    const homes = this.#homeMoves();
    // A card can safely leave the tableau once both lower opposite-colour
    // cards are home. Aces and twos need no such protection.
    const safe = homes.find(({ to }) => {
      const below = this.piles[to].length;
      const opposite = to % 2 ? 2 : 3;
      return below < 2 || this.piles[opposite].length >= below && this.piles[opposite + 2].length >= below;
    });
    if (safe) return safe;

    const index = this.piles[1].length - 1;
    const to = this.quick(1, index);
    if (to >= 0) return { from: 1, index, to };
    if (homes.length) return homes[0];

    // Do not suggest shuffling a king between empty columns, or repeatedly
    // moving the same run back and forth without exposing a useful card.
    const enablesReveal = (card, except) => columns.some(p => p !== except && this.hidden[p] > 0 &&
      fits(this.piles[p][this.hidden[p]], card));
    const wasteTop = this.piles[1][index];
    const needsSpace = columns.every(p => this.piles[p].length) &&
      (rank(wasteTop) === 13 || enablesReveal(undefined));
    for (const from of columns) {
      const source = this.piles[from];
      for (let i = this.hidden[from] ? this.hidden[from] + 1 : 0; i < source.length; i++) {
        const under = source[i - 1];
        if (i === 0) {
          if (!needsSpace) continue;
        } else if (rank(under) !== this.piles[foundation(under)].length + 1 &&
            !fits(wasteTop, under) && !enablesReveal(under, from)) continue;
        const target = columns.find(p => this.valid(from, i, p));
        if (target !== undefined) return { from, index: i, to: target };
      }
    }

    // Check both the current pass and the next full deal. After a card
    // leaves the waste, draw-three groups may line up differently.
    const [stock, waste] = this.piles;
    for (const deck of [stock, stock.concat([...waste].reverse())]) {
      for (let n = deck.length; n > 0; n -= this.drawCount) {
        const card = deck[Math.max(0, n - this.drawCount)];
        if (rank(card) === this.piles[foundation(card)].length + 1 ||
            columns.some(p => fits(card, this.piles[p].at(-1)))) {
          return { from: 0, index: stock.length - 1, to: 1 };
        }
      }
    }

    // Borrow a foundation card only when it enables an immediate reveal.
    for (let from = 2; from < 6; from++) {
      const index = this.piles[from].length - 1;
      if (index < 0) continue;
      const to = this.quick(from, index);
      if (to >= 0 && enablesReveal(this.piles[from][index], to)) return { from, index, to };
    }
    return null;
  }

  // Only the original deck and inputs are stored. Replaying legal actions
  // rebuilds the exact undo stack and never trusts a saved board position.
  toJSON() {
    return {
      drawCount: this.drawCount, deck: this.#deck.slice(),
      history: this.#history.map(({ action }) => action?.slice() ?? null),
    };
  }

  static fromJSON(data) {
    if (!data || ![1, 3].includes(data.drawCount) || !deckValid(data.deck) || !Array.isArray(data.history)) return null;
    const game = new Solitaire(data.drawCount, data.deck);
    for (const action of data.history) {
      if (action === null) {
        if (!game.draw()) return null;
      } else if (!Array.isArray(action) || action.length !== 3 || !game.move(...action)) return null;
    }
    return game;
  }
}
