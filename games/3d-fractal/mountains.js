import * as T from './vendor/three.module.min.js';
import { common, geometry, random, uniforms } from './ice.js';

// Bearings from the lake, in radians, and the rise of the main watershed
// per metre of distance. Leave an open pass along the initial line of sight.
const summits = [
  [-Math.PI,.15], [-2.87,.23], [-2.61,.12], [-2.36,.21], [-2.13,.14],
  [-1.91,.26], [-1.74,.18], [-1.59,.236], [-1.36,.11], [-1.08,.26],
  [-.89,.18], [-.78,.22], [-.648,.316], [-.542,.18], [-.439,.20],
  [-.353,.137], [-.306,.133], [-.205,.181], [-.166,.17], [-.108,.117],
  [-.074,.091], [-.052,.092], [.039,.036], [.15,.101], [.181,.092],
  [.246,.123], [.328,.105], [.465,.173], [.547,.157], [.664,.211],
  [.756,.174], [.93,.28], [1.23,.105], [1.51,.18], [1.67,.162],
  [1.86,.25], [2.04,.183], [2.21,.235], [2.56,.11], [2.81,.23], [Math.PI,.15],
];

function profile(a) {
  if (a < -Math.PI) a += Math.PI * 2;
  if (a > Math.PI) a -= Math.PI * 2;
  let i = 1;
  while (a > summits[i][0]) i++;
  const [left, y] = summits[i - 1], [right, h] = summits[i];
  return y + (h - y) * (a - left) / (right - left);
}

// Concentrate angular samples in front of the player. A constant seed and
// integer frequencies make both slopes meet at the back of the panorama.
function bearing(i, count) {
  const a = (2 * i / count - 1) * Math.PI;
  return a - .59 * Math.sin(a);
}

function rock(a, t) {
  const fold = a + .011 * Math.sin(19 * a + t * 7) + .003 * Math.sin(33 * a - t * 17);
  return 2.7 * (.61 - Math.abs(Math.sin(53 * fold + 2.5 * t)))
    + 1.12 * (.61 - Math.abs(Math.sin(107 * fold - 7 * t)))
    + .53 * Math.cos(237 * fold + t * 12);
}

const vertexShader = `
  attribute vec2 relief;
  varying vec2 ridge;
  varying vec3 local, slope;
  void main() {
    ridge=relief;
    local=position;
    slope=normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;

const fragmentShader = common + `
  varying vec2 ridge;
  varying vec3 local, slope;
  void main(){
    float height=local.y/length(local.xz);
    vec2 dir=normalize(local.xz);
    float az=atan(dir.x,-dir.y);
    float valley=exp(-36.*(az-.039)*(az-.039));
    float lake=exp(-max(0.,height)*24.);
    float veil=clamp(valley*.81+lake*.63,0.,1.);
    vec3 air=mix(mix(blueGlass,mist,.34+.64*valley),mix(steel,snow,.7+.3*valley),day);
    vec2 p=vec2(az*310.,local.y);
    float t=ridge.x, layer=ridge.y;
    vec3 color;
    if(layer<.5){
      // The light comes through the pass. On a crag the two facing
      // slopes receive different amounts of direct light and powder.
      vec3 face=normalize(cross(dFdx(local),dFdy(local)));
      vec3 n=normalize(mix(face,slope,.4));
      vec3 tangent=vec3(-dir.y,0.,dir.x);
      float sun=dot(n,tangent)*(1.-2.*smoothstep(-.055,.123,az));
      vec2 q=vec2(p.x-.82*p.y*sign(az-.039),p.y);
      float furrow=noise(q*vec2(.35,.13))-.5;
      float grain=noise(q*vec2(1.27,.91))-.5;
      float facet=smoothstep(.24,.77,sun+.25*n.y+.24*furrow+.14*grain);
      float cap=1.-smoothstep(.13,.25,t-.25*(n.y-.70)-.07*sun-.19*furrow-.11*grain);
      vec3 slate=mix(deep,mix(blueGlass,steel,.3),.18+facet*.65);
      vec3 powder=mix(mix(blueGlass,steel,.43),snow,facet);
      vec3 dark=mix(slate,powder,cap);
      vec3 bright=mix(mix(steel,blueGlass,.47-.32*facet),mix(mist*.89,snow,facet),cap);
      color=mix(dark,bright,day)+pearl*(.06*grain+.047*furrow);
      float glow=exp(-10.*t)*(.24+.43*facet)*(1.-day*.38);
      float gleam=smoothstep(.21,.47,.38*n.y+.46*sun+.35*furrow+.28*grain);
      color+=vec3(1.,.86,.78)*glow+snow*.23*gleam*(1.-smoothstep(.03,.23,t));
      float cloud=smoothstep(.23,.68,t+.045*furrow);
      color=mix(color,air,clamp(.69*cloud+(.52-.18*day)*veil,0.,.95));
    }else{
      // Fog pools in the hollows behind the nearer ridge. Vertical breaks
      // delineate the trunks and crowns below the serrated timberline.
      float trees=noise(p*vec2(1.12,.19));
      float shade=noise(p*vec2(.14,.17));
      float light=.035*trees+.071*shade;
      vec3 spruce=mix(night,mix(blueGlass,steel,.55),day)+light*mist;
      float fog=smoothstep(.01,.76,t+.19*(shade-.5));
      float depth=layer<1.5?.24+.45*fog:.07+.52*fog;
      color=mix(spruce,air,clamp(depth+(.18+.59*lake)*veil,0.,1.));
    }
    gl_FragColor=vec4(color,1.);
  }`;

export function mountains() {
  const rand = random(924);
  const points = [], relief = [], faces = [];
  function vertex(a, radius, y, t, layer) {
    points.push(Math.sin(a)*radius, y, -Math.cos(a)*radius);
    relief.push(t, layer);
  }

  // Sweep a broken summit down towards the viewer. The lateral displacements
  // carry the same spurs and ravines down through successive contours.
  const count = 896;
  for (const t of [0,.036,.078,.13,.197,.272,.36,.46,.58,.74,.91,1.12]) {
    const base = points.length / 3;
    for (let i = 0; i < count; i++) {
      const a = bearing(i, count);
      const lobe = Math.sin(14*a+1) * .018 + Math.sin(38*a) * .004;
      const fall = .167 * Math.tanh(7 * Math.sin(.039 - a));
      const angle = a + (fall + lobe) * .51 * Math.tanh(2*t);
      const radius = 313 - 61*t + 4*Math.sin(17*a) + 2*Math.cos(29*a);
      const h = profile(a);
      const cliff = (rock(a,t) + rand() - .5) * Math.min(1, h * 9);
      vertex(angle, radius, (313*h + cliff)*(1-t) - 3*t, t, 0);
      if (!base) continue;
      const j = base + i, k = base + (i+1) % count;
      faces.push(j,k,j-count,k,k-count,j-count);
    }
  }

  // Two separate forested ridges, each with an irregular silhouette of
  // tiny conifers. Their foothills extend below the reflecting lake.
  for (const layer of [1, 2]) {
    const far = layer === 1;
    const n = far ? 1024 : 1460;
    const base = points.length / 3;
    for (let i = 0; i < n; i++) {
      const a = bearing(i, n);
      const r = (far ? 224 : 181) + 5*Math.sin(11*a+layer);
      const slope = .58*profile(a+.026*layer) + .42*profile(a-.045*layer);
      const h = Math.max(.006, slope*(far ? .78 : .64) - (far ? .021 : .038)
        + .008*Math.sin(40*a+layer) + .002*rock(a, layer));
      const tip = (far ? .48 : .84) * (.36+rand()) * Math.min(1, h*22);
      const y = r*h;
      vertex(a, r-14, -6, 1, layer);
      vertex(a, r, y, 0, layer);
      vertex(bearing(i+.49,n), r, y+tip, 0, layer);
      const j = base + 3*i, k = base + 3*((i+1)%n);
      faces.push(j,k,j+1,k,k+1,j+1,j+1,k+1,j+2);
    }
  }
  const model = geometry(points, faces, { relief: [relief, 2] });
  model.computeVertexNormals();
  const peaks = new T.Mesh(model, new T.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, depthWrite: false,
  }));
  peaks.renderOrder = -90;
  return peaks;
}
