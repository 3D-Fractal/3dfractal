import assert from 'node:assert/strict';
import { test } from 'node:test';
import { levels, preview, trace, hint } from '../games/refraction/rules.js';

test('The Refraction preview is an actual three-way solution', () => {
  const path = trace(preview);
  assert.equal(path.won, true);
  assert.equal(path.hit.size, 3);
  assert.equal(path.active.size, preview.optics.length);
  assert.equal(new Set(path.beams.map(ray => ray.color)).size, 4);
});

test('Rotating a splitter switches its reflection without losing its transmitted ray', () => {
  const layout = levels[2];
  const paths = [trace(layout,0),trace(layout,1)];
  for (const path of paths) {
    assert.ok(path.beams.some(({ x,y,u,v }) => x===3 && y===4 && u===5 && v===4));
  }
  assert.ok(paths[0].beams.some(({ x,y,u,v }) => x===3 && y===4 && u===3 && v>4));
  assert.ok(paths[1].beams.some(({ x,y,u,v }) => x===3 && y===4 && u===3 && v<4));
});

test('Each successive puzzle takes one more turn, exhaustively checking all orientations', () => {
  assert.equal(levels.length,10);
  for (const [index,layout] of levels.entries()) {
    assert.equal(layout.cells.size,1 + layout.targets.length + layout.optics.length);
    let minimum = Infinity;
    for (let mask=0;mask < 1 << layout.optics.length;mask++) {
      const path = trace(layout,mask);
      assert.ok(path.beams.length <= layout.optics.length * 4 + 1);
      assert.equal(path.won, path.hit.size === layout.targets.length);
      if (path.won) minimum = Math.min(minimum, mask.toString(2).replaceAll('0','').length);
    }
    assert.equal(minimum,index+1,'Level ' + (index+1));
  }
});

test('Hints solve every level from its initial position and after wrong turns', () => {
  for (const [index,layout] of levels.entries()) {
    for (const initial of [0, (1 << layout.optics.length)-1, 0b10101010101 & ((1 << layout.optics.length)-1)]) {
      let mask = initial, turns = 0;
      while (!trace(layout,mask).won) {
        const selected = hint(layout,mask);
        assert.ok(trace(layout,mask).active.has(selected));
        mask ^= 1 << selected;
        assert.ok(++turns <= layout.optics.length);
      }
      if (!initial) assert.equal(turns,index+1);
      assert.equal(hint(layout,mask),-1);
    }
  }
});
