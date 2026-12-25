// Intersections are row-major. A pass is -1 and never counts as a repetition.
function neighbours(size) {
  return Array.from({ length: size * size }, (_, i) => {
    const list = [];
    if (i % size) list.push(i - 1);
    if (i % size < size - 1) list.push(i + 1);
    if (i >= size) list.push(i - size);
    if (i < size * (size - 1)) list.push(i + size);
    return list;
  });
}

// Reuse chains between candidate moves, but never across board changes.
function chain(board, start, near, cache = []) {
  if (cache[start]) return cache[start];
  const group = { stones: [start], liberties: new Set() };
  cache[start] = group;
  for (const i of group.stones) {
    for (const n of near[i]) {
      if (!board[n]) group.liberties.add(n);
      else if (board[n] === board[start] && !cache[n]) {
        group.stones.push(n);
        cache[n] = group;
      }
    }
  }
  return group;
}

// Empty regions touching both colours (or neither colour) are neutral.
function regions(board, near) {
  const map = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i] || map[i]) continue;
    const region = { owner: 0, points: [i] };
    map[i] = region;
    for (const p of region.points) {
      for (const n of near[p]) {
        if (board[n]) region.owner |= board[n];
        else if (!map[n]) {
          region.points.push(n);
          map[n] = region;
        }
      }
    }
    if (region.owner === 3) region.owner = 0;
  }
  return map;
}

function trial(game, i, cache = []) {
  const { board, turn, near } = game;
  if (!Number.isInteger(i) || board[i] !== 0) return 'occupied';
  const next = board.slice();
  const taken = [];
  next[i] = turn;
  for (const n of near[i]) {
    if (next[n] !== 3 - turn) continue;
    const enemy = chain(board, n, near, cache);
    if (enemy.liberties.size === 1) {
      for (const p of enemy.stones) {
        taken.push(p);
        next[p] = 0;
      }
    }
  }
  const group = chain(next, i, near);
  if (!group.liberties.size) return 'suicide';
  // Positional superko. Single-digit entries make this an exact key.
  const key = next.join('');
  if (game.positions.has(key)) return 'ko';
  return { next, key, taken, group };
}

export class Go {
  constructor(size = 9) {
    if (![9, 13, 19].includes(size)) throw new RangeError('Invalid Go board size');
    this.size = size;
    this.komi = 6.5;
    this.near = neighbours(size);
    this.board = Array(size * size).fill(0);
    this.positions = new Set([this.board.join('')]);
    this.history = [];
    this.turn = 1;
    this.captures = [0, 0, 0];
    this.last = -1;
    this.passes = 0;
    this.phase = 'play';
    this.dead = new Set();
    this.error = null;
  }

  get moves() { return this.history.length; }
  get canUndo() { return this.moves > 0; }

  // Boards and capture counts are immutable between moves, so an undo
  // needs only their references plus a few scalars.
  #record(move) {
    const { board, captures, last, passes } = this;
    this.history.push({ move, board, captures, last, passes });
    this.last = move;
    this.turn = 3 - this.turn;
    this.error = null;
  }

  play(i) {
    if (this.phase !== 'play') return false;
    const result = trial(this, i);
    if (typeof result === 'string') {
      this.error = result;
      return false;
    }
    const player = this.turn;
    this.#record(i);
    this.passes = 0;
    this.board = result.next;
    this.positions.add(result.key);
    this.captures = this.captures.slice();
    this.captures[player] += result.taken.length;
    return true;
  }

  pass() {
    if (this.phase !== 'play') return false;
    this.#record(-1);
    if (++this.passes === 2) this.phase = 'scoring';
    return true;
  }

  toggleDead(i) {
    if (this.phase !== 'scoring' || !Number.isInteger(i) || !this.board[i]) return false;
    const remove = this.dead.has(i);
    for (const p of chain(this.board, i, this.near).stones) {
      if (remove) this.dead.delete(p);
      else this.dead.add(p);
    }
    return true;
  }

  ownership() {
    const board = this.board.map((stone, i) => this.dead.has(i) ? 0 : stone);
    const map = regions(board, this.near);
    return board.map((stone, i) => stone || map[i].owner);
  }

  score() {
    // Area scoring counts live stones and territory. Prisoners are not added.
    const total = [0, 0, this.komi];
    for (const owner of this.ownership()) total[owner]++;
    return { black: total[1], white: total[2] };
  }

  finish() {
    if (this.phase !== 'scoring') return false;
    this.phase = 'end';
    return true;
  }

  resume() {
    if (this.phase !== 'scoring') return false;
    this.phase = 'play';
    this.passes = 0;
    this.dead.clear();
    return true;
  }

  undo() {
    const previous = this.history.pop();
    if (!previous) return false;
    if (previous.move !== -1) this.positions.delete(this.board.join(''));
    this.board = previous.board;
    this.captures = previous.captures;
    this.last = previous.last;
    this.passes = previous.passes;
    this.turn = 3 - this.turn;
    this.dead.clear();
    this.phase = 'play';
    this.error = null;
    return true;
  }

  toJSON() {
    return {
      size: this.size, moves: this.history.map(m => m.move),
      phase: this.phase, dead: [...this.dead],
    };
  }

  static fromJSON(data) {
    const invalid = () => { throw new TypeError('Invalid Go save'); };
    if (!data || !Number.isInteger(data.size) || !Array.isArray(data.moves) || !Array.isArray(data.dead)) invalid();
    const game = new Go(data.size);
    // Replay also restores the undo stack and superko across earlier passes.
    for (const i of data.moves) {
      if (game.phase === 'scoring') game.resume();
      if (!(i === -1 ? game.pass() : game.play(i))) invalid();
    }
    if (data.phase === 'play' && game.phase === 'scoring') game.resume();
    const dead = new Set(data.dead);
    for (const i of dead) {
      if (!game.dead.has(i) && !game.toggleDead(i)) invalid();
    }
    if (game.dead.size !== dead.size) invalid();
    if (data.phase === 'end') game.finish();
    if (game.phase !== data.phase) invalid();
    return game;
  }
}

// Prefer open corners on the third or fourth line, then extend between
// stones. A tight cluster of friendly stones already controls its vicinity.
function shape(game, i, occupied) {
  const { board, size, turn } = game;
  const x = i % size, y = Math.floor(i / size);
  const a = Math.min(x, size - 1 - x), b = Math.min(y, size - 1 - y);
  const line = size === 9 ? 2 : 3;
  let own = 100, enemy = 100;
  for (const j of occupied) {
    const d = (x - j % size) ** 2 + (y - Math.floor(j / size)) ** 2;
    if (board[j] === turn) own = Math.min(own, d);
    else enemy = Math.min(enemy, d);
  }
  const room = Math.min(own, enemy);
  let value = Math.min(5, Math.sqrt(room));
  if (a === line && b === line && room >= 12) value += 7;
  if (Math.min(a, b) === line) value += 2;
  if (!a || !b) value -= 4;
  if (own === 1 && enemy > 4) value -= 4;
  if (enemy === 2 || enemy === 4) value += 2;
  return value;
}

export function chooseMove(game) {
  if (game.phase !== 'play') return -1;
  const { board, near, turn } = game;
  const cache = [], occupied = [];
  const map = regions(board, near);
  for (let i = 0; i < board.length; i++) if (board[i]) occupied.push(i);
  let best = -Infinity, move = -1;
  for (let i = 0; i < board.length; i++) {
    if (board[i]) continue;
    const result = trial(game, i, cache);
    if (typeof result === 'string') continue;
    const { taken, group } = result;
    const liberties = group.liberties.size;
    // Avoid self-atari and losing snapbacks. A one-stone ko is protected.
    if (liberties === 1 && (!taken.length || group.stones.length > taken.length)) continue;
    const friends = new Set(), enemies = new Set();
    for (const n of near[i]) {
      if (!board[n]) continue;
      const g = chain(board, n, near, cache);
      (board[n] === turn ? friends : enemies).add(g);
    }
    let rescue = 0, pressure = 0;
    for (const g of friends) {
      if (g.liberties.size === 1 && liberties > 1) rescue += g.stones.length;
      if (g.liberties.size === 2 && liberties > 2) pressure += 5;
    }
    for (const g of enemies) {
      if (g.liberties.size === 2) pressure += 11 + Math.min(8, g.stones.length);
      else if (g.liberties.size === 3) pressure += 3;
    }
    // Keep established territory intact, including single-point eyes.
    if (!taken.length && !rescue && (map[i].owner === turn ||
        (map[i].owner && map[i].points.length <= 10))) continue;
    const connect = Math.max(0, friends.size - 1) + Math.max(0, enemies.size - 1);
    let score = shape(game, i, occupied) + pressure + 4 * connect;
    if (liberties === 2) score -= 5;
    if (rescue) score += 48 + 28 * rescue;
    if (taken.length) score += 53 + 31 * taken.length;
    if (score > best) {
      best = score;
      move = i;
    }
  }
  return move;
}
