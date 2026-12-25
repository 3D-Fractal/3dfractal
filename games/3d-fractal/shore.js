import * as T from './vendor/three.module.min.js';
import { common, geometry, random, uniforms } from './ice.js';
import { signLocations } from './signs.js';

// Use absolute distances for the drifts, their normals and the grain in the
// snow. Both sections sharing an end row then agree, even after rebasing.
function sectionRow(run, s, side, inset, signs) {
  const track = run.track(s - run.offset);
  const wave = 1.51 * Math.sin(.16 * s + side) + .62 * Math.sin(.4 * s - side)
    + .34 * Math.sin(.83 * s + 2 * side);
  // A low snow shelf under the foot of each wave of glass.
  const delta = s - 21 - 48 * Math.round((s - 21) / 48);
  const shelf = side < 0 ? 3.7 * Math.exp(-delta * delta / 35) : 0;
  const distance = 15.3 + wave - shelf - inset;
  const x = track.x + side * distance;
  const sign = signs.find(mark => mark.side === side && Math.abs(s - mark.s) < 12);
  const blend = sign ? 1 - T.MathUtils.smoothstep(Math.abs(s - sign.s), 1.5, 12) : 0;
  const shift = blend * (distance - track.width / 2);
  return { s, side, x, y: track.y, blend, shift };
}

// Extend only the first few metres of the drift. Its underwater toe starts
// at the edge of the lane, so the surface breaks the ice about 28 cm out.
function bankX(row, d) {
  const taper = 1 - T.MathUtils.smoothstep(d, 1.36, 9);
  return row.x + row.side * (d - row.shift * taper);
}

function bankY(row, d) {
  const { s, side, blend } = row;
  const natural = drift(d, s, side);
  if (!blend || d >= 9) return natural;
  const toe = -.65 + .42 * (1 - Math.exp(-2.94 * d));
  const snow = row.y + .16 + .04 * Math.sin(.75 * d + .62 * s);
  const top = T.MathUtils.lerp(toe, snow, T.MathUtils.smoothstep(d, .55, 1.36));
  return T.MathUtils.lerp(natural, top, blend * (1 - T.MathUtils.smoothstep(d, 4.3, 9)));
}

function drift(d, s, side) {
  const t = s + 17 * side;
  const shore = 1 - Math.exp(-d * .53);
  const ripples = .37 * Math.sin(.37 * t + .5 * d)
    + .22 * Math.sin(.71 * t - .33 * d + .56 * Math.sin(t * .21))
    + .15 * Math.sin(.14 * t - .89 * d);
  const woods = Math.max(0, d - 8);
  const hill = woods * (.098 + .0021 * woods)
    * (1 + .27 * Math.sin(.125 * t + .17 * d) + .16 * Math.sin(.213 * t - .28 * d));
  return -.65 + shore * (1.34 + ripples * (.44 + .75 * Math.exp(-d * .22))) + hill;
}

function mesh(p, index, normals, tint, trees) {
  const g = geometry(p, index, { normal: [normals, 3], frost: [tint, 2] });
  return new T.Mesh(g, new T.ShaderMaterial({
    uniforms,
    defines: trees ? { SPRUCE: 1 } : {},
    vertexShader: `
      attribute vec2 frost;
      varying vec2 cover;
      varying vec3 pos, N;
      void main(){
        cover=frost;
        N=mat3(modelMatrix)*normal;
        pos=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader: common + `
      varying vec2 cover;
      varying vec3 pos, N;
      void main(){
        vec3 n=normalize(N), v=pos-cameraPosition;
        float dist=length(v);
        v=normalize(v);
        float lit=dot(n,normalize(vec3(-.38,.43,-.81)));
        float edge=1.-clamp(abs(dot(n,v)),0.,1.);
        vec3 shade=mix(mix(blueGlass,steel,.24),mix(steel,glacier,.18),day);
        vec3 c;
        #ifdef SPRUCE
          // Blue needles between the rounded white upper faces of the boughs.
          float light=smoothstep(-.56,.85,lit);
          float flakes=noise(pos.xy*6.+pos.zy*3.7);
          float cap=smoothstep(.24,.82,cover.x+.26*(flakes-.5));
          vec3 needles=mix(deep,blueGlass,.21+.52*light)+steel*day*.28;
          vec3 powder=mix(shade,snow,light)+.17*edge*pearl;
          c=mix(needles,powder,cap);
          c=mix(c,mix(navy,steel,.47*day),cover.y);
        #else
          vec2 q=vec2(pos.x,cover.y);
          float soft=noise(q*vec2(.86,1.35));
          float grain=hash(floor(q*36.));
          float key=smoothstep(.08,.64,lit+.10*(soft-.5));
          c=mix(shade,snow,key);
          c+=pearl*(.18*pow(edge,4.)+.045*(soft-.5));
          c+=snow*(.055*(grain-.5)+.42*smoothstep(.986,1.,grain))*
             (1.-smoothstep(25.,52.,dist));
          c=mix(c,mix(navy,steel,day*.69),cover.x);
          c*=.66+.34*smoothstep(-.5,-.19,pos.y);
        #endif
        c=haze(c,dist*.61,v);
        vec3 air=mix(mix(blueGlass,mist,.68),snow,day);
        float veil=smoothstep(38.,145.,dist)*(1.-.76*smoothstep(1.,18.,pos.y));
        gl_FragColor=vec4(mix(c,air,veil),1.);
      }`,
  }));
}

// A narrow apron meets the lake. More widely spaced vertices suffice behind
// the first drifts, where the ground rises into a wooded ridge.
const rows = [0, .55, 1.36, 2.65, 4.3, 6.4, 9, 13, 18, 24, 32, 40, 50, 55];
function banks(run, start, trees, inset, signs) {
  const p = [], index = [], normals = [], tint = [];
  const stride = rows.length;
  for (const side of [-1, 1]) {
    const nearby = trees.filter(t => t.side === side && t.d < 17);
    const posts = signs.filter(mark => mark.side === side).flatMap(mark => mark.posts);
    const sample = s => sectionRow(run, s, side, inset, signs);
    for (let z = 0; z <= 48; z++) {
      const s = start + z, row = sample(s), before = sample(s - .1), after = sample(s + .1);
      const fade = T.MathUtils.smoothstep(Math.min(z, 48 - z), 0, 3);
      for (const d of rows) {
        const x = bankX(row, d);
        const y = d === 55 ? -1 : bankY(row, d);
        const slope = (bankX(after, d) - bankX(before, d)) * 5;
        const dx = d === 55 ? -2 * side : d === 50 ? 0
          : (bankY(row, d + .1) - bankY(row, d - .1)) / (bankX(row, d + .1) - bankX(row, d - .1));
        const ds = d === 55 ? 0 : (bankY(after, d) - bankY(before, d)) * 5;
        const i = p.length / 3;
        p.push(x, y, -z);
        normals.push(-dx, 1, ds - slope * dx);
        // Soft contact shadows follow the actual foreground tree positions.
        let shadow = .82 * T.MathUtils.smoothstep(d, 11, 31);
        for (const tree of nearby) {
          const r = ((d - tree.d - side * .22) ** 2 + .48 * (z - tree.z + .55) ** 2) / tree.h ** 2;
          shadow = Math.max(shadow, .73 * fade * Math.max(0, 1 - 3 * r) ** 2);
        }
        for (const post of posts) {
          const r = .36 * (x - post.x - .18) ** 2 + .27 * (s - run.offset - post.s + .45) ** 2;
          shadow = Math.max(shadow, .42 * Math.max(0, 1 - r) ** 2);
        }
        tint.push(shadow, s);
        if (z && d) {
          const a = i - stride - 1;
          if (side > 0) index.push(a, a + 1, i, a, i, i - 1);
          else index.push(a, i, a + 1, a, i - 1, i);
        }
      }
    }
  }
  return mesh(p, index, normals, tint, false);
}

function forest(trees, rand, ground) {
  const p = [], index = [], normals = [], tint = [];
  for (const { side, z, h, d, near } of trees) {
    const far = d > 17;
    // Root each tree in the actual triangle, including the coarser far ridge.
    const row = Math.floor(z) + (side < 0 ? 0 : 49);
    const col = rows.findIndex(r => r > d) - 1;
    const i = row * rows.length + col;
    const u = (d - rows[col]) / (rows[col+1] - rows[col]), v = z % 1;
    const x = T.MathUtils.lerp(ground.getX(i), ground.getX(i + rows.length), v) + side * (d - rows[col]);
    const y = ground.getY(i) * (1 - Math.max(u, v))
      + ground.getY(i + (u > v ? 1 : rows.length)) * Math.abs(u - v)
      + ground.getY(i + rows.length + 1) * Math.min(u, v) - (near ? .04 : h * .095);
    const branches = near ? 10 : far ? 4 : 7;
    const tiers = near ? 5 : far ? 3 : 4;
    const width = .18 + .07 * rand();
    const lean = .055 * (rand() - .5);
    const dark = (.55 + .27 * rand()) * T.MathUtils.smoothstep(d, 7, 30);
    function point(r, a, level, ny, snow) {
      const c = Math.cos(a), sn = Math.sin(a);
      const i = p.length / 3;
      p.push(x + h * (lean * level + r * c), y + h * level, -z + h * r * sn);
      normals.push(r ? c : 0, ny, r ? sn : 0);
      tint.push(snow, dark);
      return i;
    }
    // Stagger each tier around the trunk. Broad lobes hang lower at their
    // tips, with a short return underneath for the shadowed needles.
    for (let j = 0; j < tiers; j++) {
      const t = j / (tiers - 1);
      const top = .46 + .54 * t, r = width * (1 - .72 * t);
      const crown = point(0, 0, top, 1, j === tiers - 1 ? 1 : .48);
      const phase = rand() * Math.PI;
      const rings = near ? 3 : 1;
      for (let k = 0; k < branches; k++) {
        const a = phase + 2 * Math.PI * (k + .24 * rand()) / branches;
        const tip = near && k % 2 === 0;
        const extent = r * ((tip ? .92 : near ? .52 : .85) + .18 * rand());
        const drop = (tip ? .34 : near ? .28 : .42) * (1 - .29 * t) + .035 * rand();
        if (near) {
          point(extent * .74, a, top - drop * .53, 1.1, 1);
          point(extent, a, top - drop * .86, .24, .83);
          point(extent * .90, a, top - drop, -.47, .03);
        } else {
          point(extent, a, top - drop, .38, far ? .24 : .42);
        }
      }
      const base = near ? point(0, 0, top - .28, -1, 0) : 0;
      for (let k = 0; k < branches; k++) {
        const a = crown + 1 + k * rings;
        const b = crown + 1 + ((k + 1) % branches) * rings;
        index.push(crown, b, a);
        if (near) {
          for (let i = 0; i < 2; i++)
            index.push(a+i, b+i, a+i+1, b+i, b+i+1, a+i+1);
          index.push(a+2, b+2, base);
        }
      }
    }
    if (near) {
      const tip = point(0, 0, .45, 1, .05);
      for (let i = 0; i < 5; i++) point(.03, i * Math.PI * .4, -.08, 0, .05);
      for (let i = 0; i < 5; i++) index.push(tip, tip + 1 + (i + 1) % 5, tip + 1 + i);
    }
  }
  return mesh(p, index, normals, tint, true);
}

export function shoreSection(run, s, inset = 0) {
  const group = new T.Group();
  const rand = random(Math.imul(s, 7919) + 163);
  const signs = run.world === 0 ? signLocations(run)
    .map(mark => ({ s: mark.s + run.offset, side: mark.side, posts: mark.posts }))
    .filter(mark => Math.abs(mark.s - s - 24) <= 37) : [];
  const trees = [];
  for (const side of [-1, 1]) {
    const tree = (z, d, h) => {
      // Move foreground trees behind the sign without changing the seeded
      // branch patterns of the rest of the forest.
      const near = d < 8;
      const behind = near && signs.some(mark => mark.side === side && Math.abs(s + z - mark.s) < 13);
      trees.push({ z, h, d: behind ? d + 9 : d, side, near });
    };
    // Leave the middle of the bank clear for the glass sculptures.
    const at = 11 + rand() * 3;
    tree(at, 3.4 + rand(), 3.7 + rand());
    tree(at + 1.8, 2.1, 2 + rand());
    tree(43 + rand(), 2.7, 2.3 + rand());
    for (let i = 0; i < 6; i++) tree(3 + 7 * i + 3 * rand(), 10 + 6 * rand(), 3 + 3 * rand());
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 22; i++)
        tree(2 + (i + rand()) * 2, 18 + 7 * row + 7 * rand(), 3.4 + 4 * rand());
    }
  }
  const bank = banks(run, s, trees, inset, signs);
  group.add(bank, forest(trees, rand, bank.geometry.attributes.position));
  return group;
}
