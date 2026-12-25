export const FREEZE = 3;
export const COOLDOWN = 12;
const SIZE = 11, SPEED = 3.5;
const directions = [1, SIZE, -1, -SIZE];
const index = (x, y) => y * SIZE + x;
const tile = a => index(a.x, a.y);
const direction = a => index(a.dx, a.dy);
const centered = a => Number.isInteger(a.x) && Number.isInteger(a.y);

function point(a, d) {
  a.dx = d % SIZE || 0;
  a.dy = Math.trunc(d / SIZE) || 0;
}

function clear(walls, i, d) {
  if (d === 1 && i % SIZE === SIZE - 1 || d === -1 && i % SIZE === 0) return false;
  return walls[i + d] === 0;
}

// Distance to each patrol waypoint, including a way back after a pursuit.
function distances(walls, [x, y]) {
  const queue = [index(x, y)], dist = [];
  dist[queue[0]] = 0;
  for (const i of queue) {
    for (const d of directions) {
      if (clear(walls, i, d) && dist[i + d] === undefined) {
        dist[i + d] = dist[i] + 1;
        queue.push(i + d);
      }
    }
  }
  return dist;
}

function maze(rows, patrols) {
  const map = rows.join('');
  const walls = [...map].map(c => Number(c === '#'));
  const lights = [...map].flatMap((c, i) => c === '*' ? [i] : []);
  const routes = patrols.map(path => ({
    start: path[0], waypoints: path.map(p => distances(walls, p)),
  }));
  return { walls, lights, exit: map.indexOf('E'), routes };
}

const levels = [
  maze([
    '.*...E...*.',
    '.###.#.###.',
    '*..#.*.#..*',
    '.#*#...#*#.',
    '.#..#.#..#.',
    '.*.*...*.*.',
    '.#..#.#..#.',
    '.#*#...#*#.',
    '*..#.*.#..*',
    '.###.#.###.',
    '.*.......*.',
  ], [
    [[5,10], [0,10], [0,5], [8,5], [8,2], [10,2], [10,10]],
  ]),
  maze([
    '.*.#.*..*.E',
    '.#.#*.####.',
    '*#*##.#.*..',
    '.#.*...*###',
    '.##.#.#.#.*',
    '..*.....*..',
    '*.#.#.#.##.',
    '###*...*.#.',
    '..*.#.##*#*',
    '.####.*#.#.',
    '..*..*.#.*.',
  ], [
    [[0,0], [2,0], [2,3], [7,3], [7,5], [0,5]],
    [[10,10], [8,10], [8,7], [5,7], [5,5], [10,5]],
  ]),
  maze([
    '..*..*..*..',
    '.####.####.',
    '*.*#.*##*.*',
    '.#..*###.#.',
    '.###..#.*#.',
    '.*.*...*.*.',
    '.#*.#..###.',
    '.#.###*..#.',
    '*.*##*.#*.*',
    '.####.####.',
    'E.*..*..*..',
  ], [
    [[0,0], [0,5], [5,5], [4,4], [4,2], [5,2], [5,0]],
    [[10,0], [10,2], [8,2], [8,4], [7,4], [7,5], [10,5]],
    [[10,10], [0,10], [0,8], [2,8], [2,5], [6,5], [6,7], [8,7], [8,8], [10,8]],
  ]),
];

// Stop exactly at every crossed centre, then spend the remaining distance
// in the newly chosen direction. Even a turn in mid-frame loses no speed.
function advance(a, distance, arrive) {
  while (distance > 1e-9 && (a.dx || a.dy)) {
    const axis = a.dx ? 'x' : 'y', sign = a.dx || a.dy;
    const goal = sign > 0 ? Math.floor(a[axis]) + 1 : Math.ceil(a[axis]) - 1;
    const left = Math.abs(goal - a[axis]);
    if (distance < left - 1e-9) {
      a[axis] += sign * distance;
      return;
    }
    a[axis] = goal;
    distance -= left;
    if (arrive() === false) return;
  }
}

export class Lumen {
  constructor(level = 1) {
    if (!Number.isInteger(level) || !levels[level - 1]) throw new RangeError('Unknown maze');
    this.size = SIZE;
    this.lives = 3;
    this.score = 0;
    this.events = [];
    this.load(level);
  }

  load(level) {
    const map = levels[level - 1];
    this.level = level;
    this.walls = map.walls.slice();
    this.exit = map.exit;
    this.lights = new Set(map.lights);
    this.totalLights = this.lights.size;
    this.reset();
  }

  reset() {
    this.state = 'ready';
    this.cooldown = 0;
    this.pending = 0;
    this.player = { x: 5, y: 5, dx: 0, dy: 0 };
    this.drones = levels[this.level - 1].routes.map(({ start: [x, y] }, i) => {
      const drone = { x, y, dx: 0, dy: 0, target: 1 };
      this.patrol(drone, i);
      return drone;
    });
  }

  steer(dx, dy) {
    if (!Number.isInteger(dx) || !Number.isInteger(dy) || Math.abs(dx) + Math.abs(dy) !== 1) return false;
    if (this.state !== 'ready' && this.state !== 'running') return false;
    const a = this.player, d = index(dx, dy);
    const canTurn = centered(a) ? clear(this.walls, tile(a), d) : Math.abs(direction(a)) === Math.abs(d);
    if (canTurn) {
      point(a, d);
      this.pending = 0;
    } else {
      this.pending = d;
    }
    if (!direction(a)) return false;
    this.state = 'running';
    return true;
  }

  get freezeLeft() {
    const left = this.cooldown - (COOLDOWN - FREEZE);
    return left > 1e-9 ? left : 0;
  }

  freeze() {
    if (this.state !== 'running' || this.cooldown > 0) return false;
    this.cooldown = COOLDOWN;
    this.events.push('freeze');
    return true;
  }

  arrive() {
    const a = this.player, i = tile(a);
    if (this.lights.delete(i)) {
      this.score += 10;
      this.events.push('light');
      if (!this.lights.size) this.events.push('open');
    }
    if (i === this.exit && !this.lights.size) {
      this.score += 100;
      if (this.level === levels.length) {
        point(a, 0);
        this.state = 'won';
        this.events.push('won');
      } else {
        this.load(this.level + 1);
        this.events.push('level');
      }
      return false;
    }
    if (this.pending && clear(this.walls, i, this.pending)) {
      point(a, this.pending);
      this.pending = 0;
    } else if (!clear(this.walls, i, direction(a))) point(a, 0);
  }

  patrol(drone, id) {
    const { waypoints } = levels[this.level - 1].routes[id];
    const i = tile(drone);
    if (!waypoints[drone.target][i]) drone.target = (drone.target + 1) % waypoints.length;
    const dist = waypoints[drone.target];
    // Pursuit is limited to short, unobstructed lines. Never flip around
    // to pursue a player who just slipped past.
    const x = this.player.x - drone.x, y = this.player.y - drone.y;
    const gap = Math.abs(x) + Math.abs(y);
    const d = index(Math.sign(x), Math.sign(y));
    if ((!x || !y) && gap > 0 && gap <= 3 && d !== -direction(drone)) {
      let steps = 0;
      while (steps < gap && clear(this.walls, i + steps * d, d)) steps++;
      if (steps >= gap) return point(drone, d);
    }
    point(drone, directions.find(d => clear(this.walls, i, d) && dist[i + d] === dist[i] - 1));
  }

  tick(dt) {
    if (!Number.isFinite(dt)) return;
    while (dt > 1e-9 && this.state === 'running') {
      // Keep contact checks much closer together than a crystal's radius.
      const step = Math.min(dt, 1 / 60);
      dt -= step;
      const movingTime = Math.max(0, step - this.freezeLeft);
      this.cooldown = this.cooldown > step + 1e-9 ? this.cooldown - step : 0;
      advance(this.player, SPEED * step, () => this.arrive());
      if (this.state !== 'running') return;
      for (const [i, drone] of this.drones.entries()) {
        advance(drone, (1.6 + this.level * .2) * movingTime, () => this.patrol(drone, i));
        // A brief grace period on thaw lets the crystal clear a frozen sentry.
        if (this.cooldown > COOLDOWN - FREEZE - .35) continue;
        const dx = drone.x - this.player.x, dy = drone.y - this.player.y;
        if (dx * dx + dy * dy < .62 ** 2) {
          this.events.push('hit');
          if (--this.lives) this.reset();
          else {
            this.state = 'over';
            this.events.push('over');
          }
          return;
        }
      }
    }
  }

  toJSON() {
    return {
      level: this.level, lives: this.lives, score: this.score, state: this.state,
      lights: [...this.lights], cooldown: this.cooldown, pending: this.pending,
      player: { ...this.player }, drones: this.drones.map(d => ({ ...d })),
    };
  }

  static fromJSON(data) {
    if (!data || !Number.isInteger(data.level) || !levels[data.level - 1]) return null;
    const { level, lives, score, state, lights, player, drones, cooldown, pending } = data;
    if (!Number.isInteger(lives) || lives < 0 || lives > 3 || (lives === 0) !== (state === 'over') ||
        !['ready', 'running', 'over', 'won'].includes(state) ||
        !Number.isInteger(score) || score < 0 || score % 10 ||
        !Number.isFinite(cooldown) || cooldown < 0 || cooldown > COOLDOWN ||
        ![0, ...directions].includes(pending)) return null;
    const game = new Lumen(level);
    if (!Array.isArray(lights) || new Set(lights).size !== lights.length ||
        !lights.every(i => game.lights.has(i))) return null;
    // A run may start at any level. Earlier levels always awarded their
    // full set of lights and an exit bonus before advancing.
    let previous = score - (game.totalLights - lights.length) * 10 - (state === 'won' ? 100 : 0);
    for (let i = level - 2; i >= 0 && previous > 0; i--) previous -= levels[i].lights.length * 10 + 100;
    if (previous !== 0) return null;

    function valid(a) {
      if (!a || !Number.isFinite(a.x) || !Number.isFinite(a.y) ||
          !Number.isInteger(a.dx) || !Number.isInteger(a.dy) || Math.abs(a.dx) + Math.abs(a.dy) > 1 ||
          a.x < 0 || a.y < 0 || a.x > SIZE - 1 || a.y > SIZE - 1 ||
          (!a.dx && !Number.isInteger(a.x)) || (!a.dy && !Number.isInteger(a.y))) return false;
      const start = index(a.dx < 0 ? Math.ceil(a.x) : Math.floor(a.x), a.dy < 0 ? Math.ceil(a.y) : Math.floor(a.y));
      return !game.walls[start] && clear(game.walls, start, direction(a));
    }
    if (!valid(player) || !Array.isArray(drones) || drones.length !== level ||
        !drones.every((d, i) => valid(d) && direction(d) && Number.isInteger(d.target) &&
          levels[level - 1].routes[i].waypoints[d.target])) return null;
    if (state === 'ready' && (tile(player) !== index(5, 5) || direction(player) || cooldown) ||
        state === 'won' && (level !== levels.length || lights.length || tile(player) !== game.exit)) return null;
    Object.assign(game, { lives, score, state, lights: new Set(lights), cooldown, pending });
    const copy = ({ x, y, dx, dy }) => ({ x, y, dx, dy });
    game.player = copy(player);
    game.drones = drones.map(d => ({ ...copy(d), target: d.target }));
    return game;
  }
}
