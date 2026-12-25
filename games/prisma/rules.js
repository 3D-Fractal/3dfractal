const WIDTH = 8, HEIGHT = 15;
const LOCK_TIME = 0.42, LOCK_RESETS = 8;
const shapes = [
  [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0]],
  [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
  [[0, 0], [0, 1], [1, 1], [2, 1], [2, 0]],
  [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]],
];
// Two kinds of triad dominate. Each of the large clusters has a 1/16 chance.
const weights = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 3, 4, 5];
const width = cells => 1 + Math.max(...cells.map(([x]) => x));
const height = cells => 1 + Math.max(...cells.map(([, y]) => y));
const inRange = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max;
const copyPiece = ({ x, y, cells, color }) => ({ x, y, cells: cells.map(p => p.slice()), color });

// Offsets always start at the top left of the rotated bounding box.
function turn(cells, dir = 1) {
  const w = width(cells), h = height(cells);
  return cells.map(([x, y]) => dir > 0 ? [h - 1 - y, x] : [y, w - 1 - x]);
}
const variants = shapes.map(base => {
  const all = [base];
  while (all.length < 4) all.push(turn(all.at(-1)));
  return all;
});
const signature = cells => cells.map(([x, y]) => 3 * y + x).sort().join(',');
const validShapes = new Set(variants.flat().map(signature));

function validPiece(p) {
  if (!p || !inRange(p.color, 4) || !p.color || !Array.isArray(p.cells) || p.cells.length > 5) return false;
  for (const pair of p.cells) {
    if (!Array.isArray(pair) || pair.length !== 2 || !inRange(pair[0], 2) || !inRange(pair[1], 2)) return false;
  }
  return validShapes.has(signature(p.cells)) &&
    inRange(p.x, WIDTH - width(p.cells)) && inRange(p.y, HEIGHT - height(p.cells));
}

export class Prisma {
  #seed;
  #fall = 0;
  #contact = 0;
  #resets = 0;

  constructor(seed = Math.random() * 2 ** 32) {
    this.#seed = seed >>> 0;
    this.board = Array(WIDTH * HEIGHT).fill(0);
    this.score = this.lines = this.prisms = 0;
    this.over = false;
    this.events = [];
    this.active = this.#piece();
    this.next = this.#piece();
  }

  #random(limit) {
    this.#seed = (Math.imul(1664525, this.#seed) + 1013904223) >>> 0;
    return Math.floor(this.#seed * limit / 2 ** 32);
  }

  #piece() {
    const type = weights[this.#random(weights.length)];
    const cells = variants[type][this.#random(4)].map(p => p.slice());
    return { x: Math.floor((WIDTH - width(cells)) / 2), y: 0, cells, color: 1 + this.#random(4) };
  }

  get level() { return 1 + Math.floor((this.lines + this.prisms) / 6); }
  get #period() { return Math.max(0.1, 0.85 * 0.86 ** (this.level - 1)); }
  get ghostY() {
    let { x, y } = this.active;
    if (!this.over) while (this.#fits(x, y + 1)) y++;
    return y;
  }

  #fits(x, y, cells = this.active.cells) {
    return cells.every(([dx, dy]) => {
      const col = x + dx, row = y + dy;
      return col >= 0 && col < WIDTH && row >= 0 && row < HEIGHT && !this.board[row * WIDTH + col];
    });
  }

  #adjust(x, y, cells) {
    if (!this.#fits(x, y, cells)) return false;
    const p = this.active;
    if (!this.#fits(p.x, p.y + 1) && this.#resets < LOCK_RESETS) {
      this.#contact = 0;
      this.#resets++;
    }
    Object.assign(p, { x, y, cells });
    return true;
  }

  move(dx) {
    if (this.over || Math.abs(dx) !== 1 || !Number.isInteger(dx)) return false;
    const { x, y, cells } = this.active;
    return this.#adjust(x + dx, y, cells);
  }

  rotate(dir = 1) {
    if (this.over || (dir !== 1 && dir !== -1)) return false;
    const p = this.active, cells = turn(p.cells, dir);
    if (signature(cells) === signature(p.cells)) return false;
    // Keep the centre still where possible, slide inward at the walls and floor.
    const shift = Math.floor((width(p.cells) - 1) / 2) - Math.floor((height(p.cells) - 1) / 2);
    const x = Math.max(0, Math.min(WIDTH - width(cells), p.x + shift));
    const y = Math.max(0, Math.min(HEIGHT - height(cells), p.y - shift));
    return this.#adjust(x, y, cells) || this.#adjust(x - 1, y, cells) ||
      this.#adjust(x + 1, y, cells) || this.#adjust(x, y - 1, cells);
  }

  #step() {
    this.active.y++;
    this.#fall = this.#contact = 0;
  }

  softDrop() {
    if (this.over || !this.#fits(this.active.x, this.active.y + 1)) return false;
    this.#step();
    this.score++;
    return true;
  }

  drop() {
    if (this.over) return false;
    const landing = this.ghostY;
    this.score += 2 * (landing - this.active.y);
    this.active.y = landing;
    this.#lock();
    return true;
  }

  // Use exact event boundaries so a slow frame can include landing, locking
  // and the first movement of the next cluster without skipping collisions.
  tick(dt) {
    if (!Number.isFinite(dt) || dt <= 0 || this.over) return false;
    while (dt > 0 && !this.over) {
      const falling = this.#fits(this.active.x, this.active.y + 1);
      const wait = falling ? this.#period - this.#fall : LOCK_TIME - this.#contact;
      if (dt + 1e-10 < wait) {
        if (falling) this.#fall += dt;
        else this.#contact += dt;
        break;
      }
      dt -= wait;
      if (falling) this.#step();
      else this.#lock();
    }
    return true;
  }

  #lock() {
    const { x, y, cells, color } = this.active;
    const indices = cells.map(([dx, dy]) => (y + dy) * WIDTH + x + dx);
    for (const i of indices) this.board[i] = color;
    this.events.push({ type: 'lock', indices });
    this.#resolve();
    this.#fall = this.#contact = this.#resets = 0;
    this.active = this.next;
    this.next = this.#piece();
    if (!this.#fits(this.active.x, this.active.y)) {
      this.over = true;
      this.events.push({ type: 'over' });
    }
  }

  #resolve() {
    const board = this.board;
    for (let chain = 1; ; chain++) {
      // Count overlapping prisms and rows together before removing their union.
      const marked = new Set();
      let rows = 0, prisms = 0;
      for (let start = 0; start < board.length; start += WIDTH) {
        if (board.slice(start, start + WIDTH).every(Boolean)) {
          rows++;
          for (let i = start; i < start + WIDTH; i++) marked.add(i);
        }
        if (start + WIDTH === board.length) continue;
        for (let i = start; i < start + WIDTH - 1; i++) {
          const c = board[i];
          if (c && c === board[i + 1] && c === board[i + WIDTH] && c === board[i + WIDTH + 1]) {
            prisms++;
            marked.add(i).add(i + 1).add(i + WIDTH).add(i + WIDTH + 1);
          }
        }
      }
      if (!marked.size) return;
      const points = (100 * rows + 75 * prisms) * chain * this.level;
      this.score += points;
      this.lines += rows;
      this.prisms += prisms;
      this.events.push({ type: 'clear', indices: [...marked], points, chain, rows, prisms });
      for (const i of marked) board[i] = 0;
      // Compact each column independently, retaining the order of its colours.
      for (let x = 0; x < WIDTH; x++) {
        let dest = board.length - WIDTH + x;
        for (let i = dest; i >= 0; i -= WIDTH) {
          if (board[i]) {
            board[dest] = board[i];
            dest -= WIDTH;
          }
        }
        for (; dest >= 0; dest -= WIDTH) board[dest] = 0;
      }
    }
  }

  toJSON() {
    return {
      version: 1, seed: this.#seed, board: this.board.slice(),
      active: copyPiece(this.active), next: copyPiece(this.next),
      score: this.score, lines: this.lines, prisms: this.prisms, over: this.over,
      fall: this.#fall, contact: this.#contact, resets: this.#resets,
    };
  }

  static fromJSON(data) {
    if (typeof data === 'string') {
      try { data = JSON.parse(data); } catch { return null; }
    }
    if (data?.version !== 1 || !inRange(data.seed, 0xffffffff) ||
        !Array.isArray(data.board) || data.board.length !== WIDTH * HEIGHT ||
        !Array.from(data.board).every(c => inRange(c, 4)) ||
        !validPiece(data.active) || !validPiece(data.next) || data.next.y !== 0 ||
        ![data.lines, data.prisms, data.score].every(n => inRange(n, Number.MAX_SAFE_INTEGER)) ||
        typeof data.over !== 'boolean' || !inRange(data.resets, LOCK_RESETS) ||
        !Number.isFinite(data.contact) || data.contact < 0 || data.contact >= LOCK_TIME ||
        !Number.isFinite(data.fall) || data.fall < 0) return null;
    const game = new Prisma(data.seed);
    game.#seed = data.seed;
    game.#fall = data.fall;
    game.#contact = data.contact;
    game.#resets = data.resets;
    game.board = data.board.slice();
    game.active = copyPiece(data.active);
    game.next = copyPiece(data.next);
    game.score = data.score;
    game.lines = data.lines;
    game.prisms = data.prisms;
    game.over = data.over;
    if (game.#fall >= game.#period || game.#fits(game.active.x, game.active.y) === game.over) return null;
    return game;
  }
}
