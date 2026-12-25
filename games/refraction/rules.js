// Coordinates on a seven-by-seven optical bench. The source direction is
// 0 north, 1 east, 2 south or 3 west. Plates face / (0) or \ (1).
const mirror = (x, y, face = 0) => ({ x, y, face, prism: false });
const prism = (x, y, face = 0) => ({ x, y, face, prism: true });
function bench(source, targets, ...optics) {
  const cells = new Map();
  cells.set(source[1] * 7 + source[0], { source: true });
  targets.forEach(([x, y], target) => cells.set(y * 7 + x, { target }));
  let split = 0;
  optics.forEach(({ x, y, prism }, index) => {
    cells.set(y * 7 + x, { index, split: prism ? split++ : -1 });
  });
  return { source, targets, optics, cells };
}

export const preview = bench([0, 5, 1], [[0, 1], [6, 1], [6, 5]],
  mirror(2, 5), prism(2, 3, 1), mirror(0, 3, 1), mirror(2, 1), mirror(4, 1, 1),
  prism(4, 3, 1), mirror(6, 3), mirror(4, 5, 1));

export const levels = [
  bench([0, 4, 1], [[5, 5]],
    mirror(2, 4), mirror(2, 1, 1), mirror(5, 1, 1)),
  bench([1, 6, 0], [[3, 0]],
    mirror(1, 2, 1), mirror(5, 2, 1), mirror(5, 5, 1), mirror(3, 5, 1)),
  bench([0, 4, 1], [[6, 1], [5, 6]],
    prism(3, 4, 1), mirror(3, 1, 1), mirror(5, 4)),
  bench([1, 0, 2], [[4, 6], [2, 1]],
    mirror(1, 3), prism(4, 3), mirror(6, 3, 1), mirror(6, 1), mirror(2, 5, 1)),
  bench([0, 3, 1], [[6, 1], [0, 5], [6, 6]],
    prism(2, 3, 1), mirror(2, 1, 1), prism(4, 3), mirror(4, 5, 1), mirror(6, 3), mirror(1, 1)),
  bench([3, 6, 0], [[4, 1], [5, 5], [0, 2]],
    prism(3, 4, 1), mirror(6, 4, 1), mirror(6, 1), mirror(3, 2), prism(1, 2, 1),
    mirror(1, 5), mirror(1, 0, 1), mirror(5, 3)),
  bench([0, 2, 1], [[0, 6], [6, 0], [1, 1]],
    mirror(2, 2, 1), prism(2, 4, 1), mirror(0, 4, 1), mirror(2, 6), mirror(5, 6, 1),
    prism(5, 2), mirror(2, 0, 1), mirror(5, 1), mirror(6, 4)),
  bench([0, 0, 1], [[6, 0], [0, 6], [1, 1], [5, 0]],
    mirror(3, 0), prism(3, 2), mirror(6, 2, 1), prism(3, 4), mirror(0, 4, 1),
    mirror(3, 6), mirror(5, 6, 1), prism(5, 3), mirror(1, 3), mirror(6, 5, 1)),
  bench([3, 0, 2], [[0, 6], [6, 5], [6, 2], [6, 1]],
    mirror(3, 1), prism(5, 1), mirror(5, 4, 1), prism(2, 4, 1), mirror(2, 6, 1),
    mirror(0, 4), mirror(0, 2, 1), prism(3, 2), mirror(3, 5), mirror(4, 3), mirror(1, 3, 1)),
  bench([0, 5, 1], [[6, 4], [0, 1], [2, 0], [3, 5]],
    mirror(1, 5), mirror(1, 2, 1), prism(3, 2, 1), mirror(3, 0, 1), mirror(6, 0),
    mirror(5, 2), prism(5, 4, 1), mirror(2, 4), prism(2, 1), mirror(5, 6, 1), mirror(3, 6)),
];

const dx = [0, 1, 0, -1], dy = [-1, 0, 1, 0];
const spectrum = [[1, 2], [3, 0], [2, 3]];
export const face = (layout, mask, i) => layout.optics[i].face ^ ((mask >> i) & 1);

export function trace(layout, mask = 0) {
  const beams = [], hit = new Set(), active = new Set();
  const queue = [[...layout.source, 0]], seen = new Set();
  // A splitter transmits one ray and reflects the other. Even a closed
  // loop can produce at most four outgoing directions at each optic.
  for (const [x, y, d, color] of queue) {
    const id = (y * 7 + x) * 4 + d;
    if (seen.has(id)) continue;
    seen.add(id);
    let u = x, v = y, cell;
    do {
      u += dx[d];
      v += dy[d];
      if (u < 0 || u > 6 || v < 0 || v > 6) {
        u -= dx[d] * 0.52;
        v -= dy[d] * 0.52;
        break;
      }
      cell = layout.cells.get(v * 7 + u);
    } while (!cell);
    beams.push({ x, y, u, v, color });
    if (!cell || cell.source) continue;
    if (cell.target !== undefined) {
      hit.add(cell.target);
      continue;
    }
    const { index, split } = cell;
    active.add(index);
    const reflected = d ^ (face(layout, mask, index) ? 3 : 1);
    if (split < 0) queue.push([u, v, reflected, color]);
    else {
      const [left, right] = spectrum[split % spectrum.length];
      queue.push([u, v, reflected, left], [u, v, d, right]);
    }
  }
  return { beams, hit, active, won: hit.size === layout.targets.length };
}

// Search in increasing move count, flipping only optics reached by light.
// Turning an unlit plate can always wait until the first ray arrives.
export function hint(layout, mask) {
  const queue = [[mask, -1]], seen = new Set([mask]);
  for (const [current, first] of queue) {
    const path = trace(layout, current);
    if (path.won) return first;
    for (const i of path.active) {
      const next = current ^ (1 << i);
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push([next, first === -1 ? i : first]);
    }
  }
  return -1;
}
