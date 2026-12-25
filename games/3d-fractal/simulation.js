// Distances are metres. The renderer maps (x, y, s) to (x, y, -s).
export const STEP = 1 / 120;
export const RADIUS = 0.55;
export const MAX_SPEED = 10;
const GRAVITY = 25;
const JUMP = 10.2;
const CHUNK = 120;
const WINDOW = CHUNK * 3;
const clamp = (x, low, high) => Math.max(low, Math.min(high, x));

// The first bends are closer together to frame the lake from the launch pad.
const iceVault = {
  x: [0, 4.6, -4.5, 3, -5, -6, 1, 8, 10, 4, -3, -5, 0],
  y: [0, .38, .5, .16, .08, .22, .42, .34, .5, .21, .12, .19, 0],
  width: 7.6,
  gaps: [[72, 74], [141, 144], [204, 207], [266, 269]],
  // Distance, lateral offset from centre, width and height.
  blocks: [[43, 1.7, 3, 1.1], [95, -1.6, 3.2, 1.2], [158, 1.6, 3.4, 1.2],
    [189, -1.7, 3, 1.3], [221, 1.55, 3.4, 1.1], [250, -1.55, 3.4, 1.2], [285, 1.5, 3.6, 1.2]],
  flags: [55, 115, 175, 235],
};

const shapes = [
  iceVault,
  { // Safirdjupet
    x: [0, -5, -8, -1, 6, 8, 0, -6, -10, -4, 4, 10, 8, 3, 0],
    y: [0, -3, -6, -7, -4, -1, -2, -5, -7, -9, -6, -3, -4, -2, 0],
  },
  { // Guldspiralen
    x: [0, 7, 7, 0, -7, -7, 0, 7, 7, 0, -7, -7, 0, 5, 8, 5, 0],
    y: [0, 2, 5, 6, 5, 2, 0, 2, 5, 6, 5, 2, 0, -2, -3, -2, 0],
  },
  { // Kristallabyrinten
    x: [0, 0, 7, 7, 0, 0, -7, -7, 0, 7, 7, 0, -7, -7, 0, 0, 7, 7, 0],
    y: [0, 0, 0, 2, 2, 4, 4, 2, 2, 0, 0, -2, -2, -4, -4, -2, -2, 0, 0],
  },
  { // Oändligheten
    x: [0, 4, 10, 6, -2, -8, -9, -1, 5, 0, -7, -6, 1, 8, 10, 4, -4, -11, -8, -2, 0],
    y: [0, 1, -1, -4, -5, -2, 2, 5, 2, 0, 3, 3, 0, -3, 0, 3, 6, 3, 1, -2, 0],
  },
];

// Keep two extra knots on either side for the spline. Indexing by the
// absolute knot number preserves the overlap exactly when rebasing.
function endlessShape(offset) {
  const x = [], y = [];
  for (let i = -2; i <= WINDOW / 24 + 2; i++) {
    const n = Math.abs(offset / 24 + i);
    x.push(7 * Math.sin(0.78 * n) + 2.6 * Math.sin(1.31 * n));
    y.push(3 * Math.sin(0.85 * n) + 1.2 * Math.sin(1.5 * n));
  }
  return { x, y };
}

function courseFor(world, endless, offset) {
  if (!endless && world === 0) return iceVault;
  const { x, y } = endless ? endlessShape(offset) : shapes[world];
  const end = endless ? WINDOW : 16 + (x.length - 1) * 24;
  const width = 7.6 - 0.26 * world;
  const blocks = [], gaps = [], flags = [];
  for (let s = 0; s < end; s += 60) {
    if (s + 60 <= end - (endless ? 0 : 15)) flags.push(s + 60);
    const n = (offset + s) / 60 + 7 * world;
    const side = Math.sin(n * 2.76) < 0 ? -1 : 1;
    const gapFirst = Math.sin(4.2 * n) > 0;
    const blockAt = s + (gapFirst ? 40 : 20);
    const gapAt = s + (gapFirst ? 20 : 40);
    if (blockAt < end - 10) blocks.push([blockAt, side * 1.45, 3.1 + 0.1 * world, 1.25]);
    if (gapAt < end - 10) gaps.push([gapAt, gapAt + 3 + (world > 2 ? 0.5 : 0)]);
  }
  return { x, y, width, blocks, gaps, flags };
}

// In the last world the local down vector turns through four different
// orientations. Physics stays in the rotating road frame.
function gravityAngle(s) {
  const turn = Math.max(0, s) / CHUNK;
  const u = clamp(((turn % 1) * CHUNK - 28) / 64, 0, 1);
  return (Math.floor(turn) + u * u * (3 - 2 * u)) * Math.PI / 2;
}

// Hermite interpolation, level at both joins to the straight sections.
function spline(knots, t) {
  if (t <= 0) return knots[0];
  const last = knots.length - 1;
  if (t >= last) return knots[last];
  const i = Math.floor(t);
  const u = t - i;
  const a = knots[i], b = knots[i + 1];
  const da = i === 0 ? 0 : (b - knots[i - 1]) / 2;
  const db = i + 1 === last ? 0 : (knots[i + 2] - a) / 2;
  return a + (b - a) * u * u * (3 - 2 * u) + u * (1 - u) * ((1 - u) * da - u * db);
}

// Round off the two changes of knot spacing so the opening S-bend has
// a continuous tangent for both the rolling marble and the chase camera.
function iceBend(s) {
  function hinge(t) {
    return t < -3 ? 0 : t > 3 ? t : (t+3)**2 / 12;
  }
  return Math.max(0,s-1)/14 + (1/33.5-1/14)*hinge(s-15) + (1/24-1/33.5)*hinge(s-82);
}

export class Run {
  constructor(world = 0, mode = 'adventure', saved = null) {
    this.world = world;
    this.mode = mode;
    this.events = [];
    this.finish = false;
    this.time = this.points = this.checkpoint = this.offset = this.shift = 0;
    this.endless = mode === 'endless';
    this.course = courseFor(world, this.endless, 0);
    this.length = this.endless ? Infinity : 16 + (this.course.x.length - 1) * 24;
    this.populate();
    if (mode === 'adventure' && saved?.world === world && Number.isInteger(saved.checkpoint)
        && saved.checkpoint >= 0 && saved.checkpoint <= this.checkpoints.length) {
      this.checkpoint = saved.checkpoint;
      if (Number.isFinite(saved.time) && saved.time >= 0) this.time = saved.time;
      if (Array.isArray(saved.taken)) {
        const taken = new Set(saved.taken);
        this.energy.forEach((orb, i) => {
          orb.taken = taken.has(i);
          if (orb.taken) this.points++;
        });
      }
    }
    this.respawn();
  }

  track(s) {
    const t = (this.offset ? s - 10 : Math.max(0, s - 10)) / 24 + (this.endless ? 2 : 0);
    const { x, y, width } = this.course;
    const angle = this.world === 4 ? gravityAngle(this.offset + s) : 0;
    const bend = this.course === iceVault && s < 85 ? iceBend(s) : t;
    const height = spline(y, t);
    return { x: spline(x, bend), y: this.world === 0 && this.endless ? .6 + height * .12 : height, width, angle };
  }

  populate() {
    const { flags, blocks, gaps } = this.course;
    this.gaps = gaps.map(([start, end]) => ({ start, end }));
    this.checkpoints = flags.map(s => {
      const { x, y } = this.track(s);
      return { x, s, y };
    });
    this.obstacles = blocks.map(([s, dx, width, height]) => {
      const { x, y } = this.track(s);
      return { x: x + dx, y, s, width, height, depth: 1.25 };
    });
    const taken = new Set(this.energy?.filter(e => e.taken).map(e => e.s - CHUNK));
    this.energy = [];
    for (let s = this.offset ? -7 : 5; s <= (this.endless ? WINDOW : this.length - 5); s += 6) {
      const { x, y } = this.track(s);
      const block = blocks.find(([at]) => Math.abs(at - s) < 10);
      const jump = gaps.find(([start, end]) => s > start - 2 && s < end + 3);
      // Let the traces of light lead to the safe side or up over the lip.
      const dx = block ? -Math.sign(block[1]) * Math.min(1.65, (10 - Math.abs(block[0] - s)) * 0.28) : 0;
      this.energy.push({ x: x + dx, y: y + (jump ? 2.35 : .36), s, taken: taken.has(s) });
    }
  }

  save() {
    return {
      world: this.world,
      checkpoint: this.checkpoint,
      time: this.time,
      taken: this.energy.flatMap((orb, i) => orb.taken ? [i] : []),
    };
  }

  respawn() {
    const local = this.endless ? this.checkpoint % 2 : this.checkpoint;
    this.s = this.checkpoints[local - 1]?.s ?? 0;
    const { x, y } = this.track(this.s);
    this.x = x;
    this.y = y + RADIUS;
    this.vs = this.vx = this.vy = 0;
    this.grounded = true;
    this.coyote = this.buffer = 0;
  }

  // Split planar steering from vertical motion. A short input buffer and
  // coyote time preserve jumps near a ledge on slower touch devices.
  tick(dt, right = 0, forward = 0, jumpPressed = false) {
    if (this.finish) return;
    this.time += dt;
    this.coyote = this.grounded ? 0.12 : this.coyote - dt;
    this.buffer = jumpPressed ? 0.15 : this.buffer - dt;
    if (this.buffer > 0 && this.coyote > 0) {
      this.grounded = false;
      this.vy = JUMP;
      this.buffer = this.coyote = 0;
      this.events.push('jump');
    }

    const input = Math.hypot(right, forward);
    const target = MAX_SPEED / Math.max(1, input);
    const dx = target * right - this.vx;
    const ds = target * forward - this.vs;
    const change = Math.hypot(dx, ds);
    const accel = this.grounded ? 25 : 10;
    const response = this.grounded ? 5 : (input ? 2 : 0.12);
    const amount = Math.min(response, accel / (change || 1)) * dt;
    this.vx += dx * amount;
    this.vs += ds * amount;
    if (this.grounded && !input && Math.hypot(this.vx, this.vs) < 0.08) {
      this.vx = this.vs = 0;
    }
    const oldY = this.y;
    this.x += this.vx * dt;
    this.s += this.vs * dt;
    this.vy -= GRAVITY * dt;
    this.y += this.vy * dt;

    const road = this.track(this.s);
    const onRoad = this.s >= -10 && this.s <= this.length + 6
      && Math.abs(this.x - road.x) <= road.width / 2 + 0.06
      && !this.gaps.some(g => this.s > g.start && this.s < g.end);
    const floor = road.y + RADIUS;
    if (onRoad && this.vy <= 0 && oldY >= floor - 0.04 && this.y <= floor + 0.04) {
      // Project gravity onto the incline; a rolling solid sphere spends
      // two sevenths of its kinetic energy on rotation. Static friction
      // keeps a stopped marble at rest on these shallow slopes.
      if (this.grounded && Math.abs(this.vs) > 0.1) {
        const slope = (floor - oldY) / (this.vs * dt);
        const roll = Math.min(1, Math.abs(this.vs) / 2);
        this.vs -= dt * roll * (5 / 7) * GRAVITY * slope / (1 + slope * slope);
      }
      this.land(floor);
    } else {
      this.grounded = false;
    }
    for (const block of this.obstacles) {
      if (Math.abs(block.s - this.s) < block.depth / 2 + RADIUS) this.collide(block, oldY);
    }
    if (this.y < road.y - 4) {
      this.respawn();
      this.events.push('fall');
      return;
    }

    for (const orb of this.energy) {
      if (orb.taken || Math.abs(orb.s - this.s) > 1.25) continue;
      if (Math.hypot(orb.x - this.x, orb.s - this.s, orb.y - this.y) < 1.25) {
        orb.taken = true;
        this.points++;
        this.events.push('collect');
      }
    }
    const next = this.checkpoints[this.endless ? this.checkpoint % 2 : this.checkpoint];
    if (next && this.s >= next.s && onRoad && this.y >= floor - 0.05) {
      this.checkpoint++;
      this.events.push('checkpoint');
      if (this.endless && this.s >= CHUNK) {
        this.shift = CHUNK;
        this.s -= CHUNK;
        this.offset += CHUNK;
        this.course = courseFor(this.world, true, this.offset);
        this.populate();
        this.events.push('shift');
      }
    }
    if (this.s >= this.length && Math.abs(this.x - road.x) <= 2.25 && this.y >= floor - 0.05) {
      this.finish = true;
      this.events.push('portal');
    }
  }

  land(y) {
    this.grounded = true;
    this.y = y;
    this.vy = 0;
  }

  // Solid low blocks support jumping, landing on top and sliding along
  // their sides. The collision boxes are independent of visual meshes.
  collide(block, oldY) {
    const top = block.y + block.height + RADIUS;
    const dx = this.x - block.x, ds = this.s - block.s;
    const overlapX = block.width / 2 + RADIUS - Math.abs(dx);
    if (overlapX <= 0 || this.y > top || this.y < block.y - RADIUS) return;
    if (oldY >= top - 0.01 && this.vy <= 0) {
      this.land(top);
      return;
    }
    const overlapS = block.depth / 2 + RADIUS - Math.abs(ds);
    if (overlapX < overlapS) {
      this.x += Math.sign(dx) * overlapX;
      this.vx *= -0.22;
    } else {
      this.s += Math.sign(ds) * overlapS;
      this.vs *= -0.22;
    }
  }
}
