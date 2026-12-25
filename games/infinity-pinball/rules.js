// Table coordinates run from the top left. All radii include the rubber.
export const W = 10, H = 16, BALL = .225;
export const PLUNGER = { x: 9.45, y: 14.25, travel: .78 };
export const BUMPERS = [
  { x: 3.32, y: 3.77, r: .68 }, { x: 6.68, y: 3.77, r: .68 },
  { x: 5, y: 6.04, r: .75 },
  { x: 2.43, y: 8.73, r: .48 }, { x: 7.57, y: 8.73, r: .48 },
];
export const TARGETS = [
  { x: 5, y: .96, r: .35 },
  { x: 3.73, y: 7.85, r: .35 }, { x: 6.27, y: 7.85, r: .35 },
];
export const FLIPPERS = [-1, 1].map(side => ({
  x: 5 + side * 2.5, y: 13.55, side, r: .185, length: 2.08,
}));

function arc(x, y, radius, from, to, count) {
  return Array.from({ length: count + 1 }, (_, i) => {
    const a = (from + (to - from) * i / count) * Math.PI / 180;
    return [x + radius * Math.cos(a), y + radius * Math.sin(a)];
  });
}

const rail = (kind, points, r = .09) => ({ kind, points, r });
const pair = (kind, points, r) => [
  rail(kind, points, r), rail(kind, points.map(([x, y]) => [W - x, y]), r),
];

export const RAILS = [
  rail('outer', [
    [4,15.92], ...arc(1.12,14.88,1.04,90,180,10),
    ...arc(5,5,4.92,180,360,56),
    ...arc(8.88,14.88,1.04,0,90,10), [6,15.92],
  ], .11),
  // Shooter lane and one-way wire at the head of the launcher.
  rail('guide', [[8.92,5.48], [8.92,15.9]]),
  rail('gate', [[8.92,5.13], [9.92,4.95]], .045),
  // Curved orbit into the left return and twin inner guide rails.
  ...pair('guide', [
    ...arc(5,5,3.92,225,180,14), ...arc(1.76,5.52,.68,180,97,12),
  ]),
  rail('guide', [...arc(1.76,5.52,1.68,180,90,17), [2.48,7.31]]),
  rail('guide', [[8.92,6.86], [7.52,7.13]]),
  ...pair('return', [
    [1.08,7.14], ...arc(3.48,11.09,2.4,180,122,12), [2.5,13.55],
  ], .105),
  ...pair('guide', [[1.08,11.09], [1.08,13.92], [4.10,15.87]]),
  ...pair('rubber', [
    [2.05,10.12], [2.07,11.53], [2.29,11.88], [3.15,12.45], [2.05,10.12],
  ], .105),
];

const STEP = 1 / 240, REST = .47, SWING = 1.04;
const segments = RAILS.flatMap(({ kind, r, points }, index) => points.slice(1).map(([x2, y2], i) => {
  const [x, y] = points[i], dx = x2 - x, dy = y2 - y;
  return {
    x, y, dx, dy, r, kind, index, length2: dx * dx + dy * dy,
    left: Math.min(x, x2) - r - BALL, right: Math.max(x, x2) + r + BALL,
    top: Math.min(y, y2) - r - BALL, bottom: Math.max(y, y2) + r + BALL,
  };
}));

const clamp = value => Math.max(0, Math.min(1, value));
const rotation = f => (f.side === -1 ? 0 : Math.PI) - f.side * (REST - f.lift * SWING);

export class Pinball {
  constructor() {
    this.score = 0;
    this.balls = 3;
    this.multiplier = 1;
    this.lit = TARGETS.map(() => false);
    this.events = [];
    this.flippers = FLIPPERS.map(f => ({
      ...f, lift: 0, angle: f.side < 0 ? REST : Math.PI - REST, down: false, stroke: 0,
    }));
    this.cool = Array(BUMPERS.length + RAILS.length).fill(0);
    this.lag = 0;
    this.serve();
  }

  serve() {
    this.state = 'ready';
    this.ball = { x: PLUNGER.x, y: PLUNGER.y, vx: 0, vy: 0 };
    this.charge = 0;
    this.pulling = false;
  }

  event(type, index = -1, value = 0) {
    const points = value * this.multiplier;
    this.score += points;
    this.events.push({ type, index, points, x: this.ball.x, y: this.ball.y });
  }

  pull(down) {
    if (this.state !== 'ready' || this.pulling === down) return false;
    this.pulling = down;
    if (!down) this.launch();
    return true;
  }

  launch() {
    if (this.state !== 'ready') return false;
    this.ball.vy = -26 - Math.max(.05, this.charge) * 5.4;
    this.charge = 0;
    this.pulling = false;
    this.state = 'live';
    this.event('launch');
    return true;
  }

  flip(index, down) {
    const f = this.flippers[index];
    if (!f || this.state === 'over' || f.down === down) return;
    f.down = down;
    if (down) {
      // A quick tap still operates the solenoid for a complete stroke.
      f.stroke = .105;
      this.event('flipper', index);
    }
  }

  release() {
    this.pulling = false;
    this.charge = 0;
    if (this.state === 'ready') this.ball.y = PLUNGER.y;
    for (const f of this.flippers) {
      f.down = false;
      f.stroke = 0;
    }
  }

  // Resolve a ball against a circle or the closest point of a capsule.
  // Flippers supply the velocity of the contact point on their moving face.
  contact(x, y, r, restitution, kind, index, surfaceX = 0, surfaceY = 0) {
    const b = this.ball, dx = b.x - x, dy = b.y - y;
    const d2 = dx * dx + dy * dy, radius = r + BALL;
    if (d2 >= radius * radius) return;
    const distance = Math.sqrt(d2);
    const nx = distance ? dx / distance : 0, ny = distance ? dy / distance : -1;
    b.x = x + nx * radius;
    b.y = y + ny * radius;
    const approach = (surfaceX - b.vx) * nx + (surfaceY - b.vy) * ny;
    if (approach <= 0) return;
    let speed = approach < .8 ? 0 : approach * restitution;
    if (kind === 'gate') {
      // A reverse shot down the orbit is kicked back into play, never
      // trapped in the narrow pocket above the plunger.
      b.vx = -2;
      b.vy = -19;
      return;
    }
    if (kind === 'bumper' || kind === 'rubber') {
      const pop = kind === 'bumper';
      const key = pop ? index : BUMPERS.length + index;
      if (this.cool[key] <= 0 && approach > .35) {
        speed = Math.max(speed + (pop ? 5 : 2.8), pop ? 12 : 7.5);
        this.cool[key] = .16;
        this.event(kind, index, pop ? 100 : 50);
      }
    } else if (kind === 'flipper' && approach > 3) this.event('hit', index);
    b.vx += nx * (approach + speed);
    b.vy += ny * (approach + speed);
  }

  step() {
    const b = this.ball;
    if (this.state === 'ready' && this.pulling) {
      this.charge = Math.min(1, this.charge + STEP / .9);
      b.y = PLUNGER.y + PLUNGER.travel * this.charge;
    }
    if (this.state === 'live') {
      b.vy += 18.8 * STEP;
      const drag = 1 - (b.y > 7 && b.vy > 0 ? .65 : .065) * STEP;
      b.vx *= drag;
      b.vy *= drag;
      b.x += b.vx * STEP;
      b.y += b.vy * STEP;
      for (let i = 0; i < this.cool.length; i++) this.cool[i] = Math.max(0, this.cool[i] - STEP);
      for (const s of segments) {
        if (b.x < s.left || b.x > s.right || b.y < s.top || b.y > s.bottom) continue;
        if (s.kind === 'gate' && b.vy < 0) continue;
        const t = clamp(((b.x - s.x) * s.dx + (b.y - s.y) * s.dy) / s.length2);
        this.contact(s.x + t * s.dx, s.y + t * s.dy, s.r, .63, s.kind, s.index);
      }
      for (let i = 0; i < BUMPERS.length; i++) {
        const p = BUMPERS[i];
        this.contact(p.x, p.y, p.r, .83, 'bumper', i);
      }
      for (let i = 0; i < TARGETS.length; i++) {
        const p = TARGETS[i];
        if (this.lit[i] || (b.x - p.x) ** 2 + (b.y - p.y) ** 2 > (p.r + BALL) ** 2) continue;
        this.lit[i] = true;
        this.event('target', i, 250);
        if (this.lit.every(Boolean)) {
          this.event('bonus', i, 1000);
          this.multiplier = Math.min(5, this.multiplier + 1);
        }
      }
      if (this.lit.every(Boolean) && TARGETS.every(p => (b.x - p.x) ** 2 + (b.y - p.y) ** 2 > (p.r + BALL) ** 2)) {
        this.lit.fill(false);
      }
    }

    for (let i = 0; i < this.flippers.length; i++) {
      const f = this.flippers[i], previous = f.angle;
      f.lift = clamp(f.lift + STEP * (f.down || f.stroke > 0 ? 10 : -7));
      f.stroke = Math.max(0, f.stroke - STEP);
      f.angle = rotation(f);
      if (this.state !== 'live' || b.y < 11.8) continue;
      const ux = Math.cos(f.angle), uy = Math.sin(f.angle);
      const t = clamp(((b.x - f.x) * ux + (b.y - f.y) * uy) / f.length) * f.length;
      const omega = (f.angle - previous) / STEP;
      this.contact(f.x + ux * t, f.y + uy * t, f.r, .48, 'flipper', i, -omega * uy * t, omega * ux * t);
    }
    if (this.state !== 'live') return;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 32) {
      b.vx *= 32 / speed;
      b.vy *= 32 / speed;
    }
    if (b.y > H + BALL) {
      this.event('drain');
      if (--this.balls) this.serve();
      else {
        this.state = 'over';
        this.event('over');
      }
    }
  }

  tick(dt) {
    if (!Number.isFinite(dt) || dt <= 0 || this.state === 'over') return;
    this.lag += dt;
    while (this.lag + 1e-12 >= STEP && this.state !== 'over') {
      this.lag = Math.max(0, this.lag - STEP);
      this.step();
    }
    if (this.state === 'over') this.lag = 0;
  }

  toJSON() {
    const { state, score, balls, multiplier, charge, pulling, lag } = this;
    return {
      state, score, balls, multiplier, charge, pulling, lag, ball: { ...this.ball },
      lit: [...this.lit], cool: [...this.cool],
      flippers: this.flippers.map(({ lift, down, stroke }) => ({ lift, down, stroke })),
    };
  }

  static fromJSON(data) {
    if (!data) return null;
    const { state, score, balls, multiplier, charge, pulling, lag, ball, lit, cool, flippers } = data;
    const between = (v, low, high) => Number.isFinite(v) && v >= low && v <= high;
    const game = new Pinball();
    if (!['ready', 'live', 'over'].includes(state) || !Number.isInteger(balls) || !between(balls, 0, 3) ||
        (balls === 0) !== (state === 'over') || !Number.isSafeInteger(score) || score < 0 || score % 50 ||
        !Number.isInteger(multiplier) || !between(multiplier, 1, 5) ||
        !between(charge, 0, 1) || typeof pulling !== 'boolean' || pulling && state !== 'ready' ||
        !between(lag, 0, STEP) || !ball || !between(ball.x, 0, W) || !between(ball.y, 0, H + BALL + .15) ||
        !between(ball.vx, -32, 32) || !between(ball.vy, -32, 32) ||
        !Array.isArray(lit) || lit.length !== TARGETS.length || !lit.every(v => typeof v === 'boolean') ||
        !Array.isArray(cool) || cool.length !== game.cool.length || !cool.every(v => between(v, 0, .16)) ||
        !Array.isArray(flippers) || flippers.length !== FLIPPERS.length ||
        !flippers.every(f => f && between(f.lift, 0, 1) && between(f.stroke, 0, .105) && typeof f.down === 'boolean')) return null;
    if (state === 'ready' && (ball.x !== PLUNGER.x || ball.y !== PLUNGER.y + PLUNGER.travel * charge ||
        ball.vx || ball.vy)) return null;
    const { x, y, vx, vy } = ball;
    Object.assign(game, { state, score, balls, multiplier, charge, pulling, lag,
      ball: { x, y, vx, vy }, lit: [...lit], cool: [...cool] });
    flippers.forEach(({ lift, down, stroke }, i) => {
      const f = game.flippers[i];
      Object.assign(f, { lift, down, stroke });
      f.angle = rotation(f);
    });
    return game;
  }
}
