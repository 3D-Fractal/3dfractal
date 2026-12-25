import { GlassStage, T, cutBox, instances, addInstance, light } from '../shared/glass.js';
import { reduced } from '../shared/interface.js';
import { face } from './rules.js';

const pitch = 1.5;
const xy = (x, y) => [(x - 3) * pitch, (3 - y) * pitch];
const blue = new T.Color(.035, .61, 1);
const gold = new T.Color(1, .63, .105);
const colors = [blue, new T.Color(1, .17, .43), new T.Color(.57, .32, 1), gold];

// Two triangular glass wedges meet at the thin diagonal coating. Cut the
// heel and crown separately so each facet has a distinct reflected image.
function facets(outline, cuts) {
  const vertices = [];
  const ring = (i, j) => {
    const [scale, z] = cuts[i], [x, y] = outline[j % outline.length];
    return [x * scale, y * scale, z];
  };
  for (let j = 0; j < outline.length; j++) {
    for (let i = 1; i < cuts.length; i++) {
      const a = ring(i-1,j), b = ring(i-1,j+1), c = ring(i,j+1), d = ring(i,j);
      vertices.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
    vertices.push(...ring(cuts.length-1,j), ...ring(cuts.length-1,j+1), 0, 0, cuts.at(-1)[1]);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const glass = light + `
  uniform vec3 hue;
  uniform float power;
  void main(){
    vec3 n=normalize(norm), v=normalize(at-cameraPosition), r=reflect(v,n);
    float f=1.-clamp(dot(-v,n),0.,1.);
    // Offset the studio image by the optical path length through the glass.
    vec3 sampleAt=at+refract(v,n,.66)*(1.3+loc.z*1.6);
    float internal=studio(sampleAt*1.73);
    float caustic=pow(.5+.5*cos(13.*sampleAt.x-7.*sampleAt.y+1.8*internal),7.);
    float cut=dot(n,normalize(vec3(-.63,.68,.45)));
    vec3 base=mix(navy,hue,.39+.42*cut+.28*internal);
    vec3 c=base*(.98+.23*day)+hue*(.42*abs(cut)+.23*caustic+.41*power);
    c+=snow*(.18*internal+.77*shine(r)+.68*f*f+pow(max(0.,cut),8.));
    c+=mix(hue,snow,.84)*band(loc.z-.55,.006,.025)*.58;
    gl_FragColor=vec4(c,.81+.19*f);
  }`;

const metal = light + `
  uniform vec3 hue;
  void main(){
    vec3 n=normalize(norm), v=normalize(at-cameraPosition), r=reflect(v,n);
    float f=1.-abs(dot(n,v));
    float strip=.5+.5*cos(13.*r.x+7.*r.y+studio(at*.6)*2.);
    float polish=.4+.45*strip+.23*studio(1.4*r+at)+.21*n.y;
    vec3 c=hue*polish+snow*(.72*shine(r)+.42*f*f);
    gl_FragColor=vec4(c,1.);
  }`;

const bench = light + `
  void main(){
    vec2 d=abs(fract(loc.xy/1.5+.5)-.5);
    float radius=length(d);
    float dotMark=1.-smoothstep(.012,.026,radius);
    float arc=band(radius-.37,.0019,.004)*band(min(d.x,d.y),.024,.005);
    vec2 p=abs(loc.xy);
    float rim=band(max(p.x,p.y)-5.29,.007,.012);
    float ticks=band(min(d.x,d.y),.004,.008)*band(max(p.x,p.y)-5.205,.047,.002);
    gl_FragColor=vec4(mix(ice,navy,day),.45*dotMark+.31*arc+.48*rim+.52*ticks);
  }`;

const ray = light + `
  varying vec3 tint;
  void main(){
    float d=abs(loc.y);
    float aa=min(.025,.42*fwidth(d));
    float core=1.-smoothstep(.012-aa,.02+aa,d);
    float beam=exp(-24.*d);
    float pulse=pow(.5+.5*cos(15.*loc.x-3.7*time),18.);
    vec3 c=mix(tint,snow,core*.92);
    float intensity=beam*1.55+exp(-6.*d)*(.35+.24*pulse);
    gl_FragColor=vec4(c,min(1.,intensity));
  }`;
const spill = light + `
  varying vec3 tint;
  void main(){
    float d=abs(loc.y);
    float line=exp(-9.*d);
    float caustic=band(d-.12-.042*sin(at.x+1.5*at.y+time),.007,.054);
    gl_FragColor=vec4(tint,(.34*line+.14*caustic+.25*exp(-4.3*d)));
  }`;
const flare = light + `
  varying vec3 tint;
  void main(){
    float d=dot(loc.xy, loc.xy);
    float flash=exp(-34.*d);
    float star=exp(-65.*min(abs(loc.x),abs(loc.y)))*exp(-9.*d);
    float aura=exp(-5.3*d)*(.39+.09*sin(3.*time+at.x));
    gl_FragColor=vec4(mix(tint,snow,flash*.98),aura+flash+.72*star);
  }`;

function mesh(group, geometry, material, z, x = 0, y = 0) {
  const obj = new T.Mesh(geometry, material);
  obj.position.set(x, y, z);
  group.add(obj);
  return obj;
}

export class Optics extends GlassStage {
  constructor() {
    super(12.4, 12.4);
    this.uniforms.grid.value = -2;
    this.angles = [-.26, -.69];
    this.parts = new T.Group();
    this.board.add(this.parts);
    this.materials = {
      silver: this.finish(metal, [.79, .89, 1]),
      brass: this.finish(metal, [1, .65, .21]),
      steel: this.finish(metal, [.095, .19, .34]),
      sapphire: this.finish(glass, [.015, .31, 1]),
      violet: this.finish(glass, [.58, .25, 1]),
      honey: this.finish(glass, [1, .63, .13], 1),
      amber: this.finish(glass, [.63, .31, .043]),
      ice: this.finish(glass, [.62, .9, 1]),
      white: new T.MeshBasicMaterial({ color: 0xf0faff }),
    };
    this.shapes = {
      rim: new T.TorusGeometry(.585,.046,10,48),
      bezel: new T.TorusGeometry(.43,.024,8,48),
      disc: new T.CylinderGeometry(.59,.63,.14,48).rotateX(Math.PI/2),
      glass: cutBox(1.17,.21,.58,.072),
      rail: cutBox(1.21,.26,.076,.032),
      stripe: cutBox(1.04,.046,.029,.012),
      mount: cutBox(.128,.35,.42,.055),
      wedge: facets([[-.562,-.195],[.562,-.195],[0,.367]],
        [[.88,.14],[1,.20],[1,.55],[.72,.71]]),
      film: cutBox(1.12,.046,.53,.022),
      lens: new T.CylinderGeometry(.31,.39,1,32).rotateZ(Math.PI/2),
      barrel: new T.TorusGeometry(.326,.055,10,42).rotateY(Math.PI/2),
      jewel: facets(Array.from({length:10}, (_,i) => [Math.cos(i*.62831853),Math.sin(i*.62831853)]),
        [[.185,.13],[.385,.37],[.39,.43],[.2,.655]]),
    };
    const transparent = { transparent: true, depthWrite: false };
    mesh(this.board, new T.PlaneGeometry(11,11), this.shader(bench,transparent), .008).renderOrder = -4;
    this.shadows = instances(new T.PlaneGeometry(2.26,2.26),this.shader(light + `
      void main() {
        float d=length(loc.xy);
        gl_FragColor=vec4(deep,.7*exp(-3.7*d*d)+.28*band(d-.58,.022,.15));
      }`,transparent),24);
    this.shadows.renderOrder = -3;
    this.rays = instances(new T.PlaneGeometry(1,1.6),this.shader(ray,transparent),64);
    this.caustics = instances(new T.PlaneGeometry(1,1.6),this.shader(spill,transparent),64);
    this.sparks = instances(new T.PlaneGeometry(2,2),this.shader(flare,transparent),64);
    this.caustics.renderOrder = -2;
    this.rays.renderOrder = 1;
    this.sparks.renderOrder = 2;
    this.focus = new T.Mesh(new T.TorusGeometry(.725,.026,8,64),new T.MeshBasicMaterial());
    this.focus.visible = false;
    this.board.add(this.focus,this.rays,this.sparks,this.caustics,this.shadows);
    this.raycaster = new T.Raycaster();
    this.surface = new T.Plane(new T.Vector3(0,0,1),-.37);
    this.phase = 0;
  }

  finish(shader, rgb, power = 0) {
    return this.shader(shader, {
      transparent: shader === glass,
      uniforms: { ...this.uniforms, hue: { value: new T.Color(...rgb) }, power: { value: power } },
    });
  }

  base(x, y, brass = false) {
    const g = new T.Group(), s = this.shapes, m = this.materials;
    g.position.set(...xy(x,y),0);
    this.parts.add(g);
    mesh(g,s.disc,m.steel,.08);
    mesh(g,s.rim,brass ? m.brass : m.silver,.144);
    mesh(g,s.bezel,brass ? m.brass : m.silver,.155);
    addInstance(this.shadows,g.position.x+.048,g.position.y-.093,.012);
    return g;
  }

  build(layout) {
    this.layout = layout;
    this.parts.clear();
    this.shadows.count = 0;
    const s = this.shapes, m = this.materials;
    const [x,y,dir] = layout.source;
    const source = this.base(x,y);
    source.rotation.z = (1-dir)*Math.PI/2;
    mesh(source,s.lens,m.sapphire,.47);
    for (const offset of [-.42,-.27,.32,.47]) mesh(source,s.barrel,m.silver,.47,offset);
    this.targets = layout.targets.map(([u,v]) => {
      const socket = this.base(u,v,true);
      return mesh(socket,s.jewel,m.amber,0);
    });
    this.optics = layout.optics.map(({x,y,prism}) => {
      const g = this.base(x,y);
      if (prism) {
        mesh(g,s.wedge,m.violet,0,0,.235);
        mesh(g,s.wedge,m.sapphire,0,0,-.235).rotation.z = Math.PI;
        mesh(g,s.film,m.silver,.417);
        mesh(g,s.stripe,m.white,.69);
      } else {
        mesh(g,s.glass,m.ice,.45);
        mesh(g,s.rail,m.silver,.728);
        mesh(g,s.stripe,m.white,.766);
        for (const side of [-1,1]) mesh(g,s.mount,m.silver,.35,.504*side);
      }
      return g;
    });
  }

  show(layout, mask, path, preview, snap = false) {
    const change = this.layout !== layout;
    if (change) this.build(layout);
    this.preview = preview;
    this.optics.forEach((optic,i) => {
      const angle = face(layout,mask,i) ? -Math.PI/4 : Math.PI/4;
      optic.userData.angle = angle;
      if (snap || change || reduced.matches) optic.rotation.z = angle;
    });
    this.rays.count = this.caustics.count = this.sparks.count = 0;
    const transform = new T.Matrix4();
    for (const {x,y,u,v,color} of path.beams) {
      const [a,b] = xy(x,y), [c,d] = xy(u,v), hue = colors[color];
      const length = Math.hypot(c-a,d-b);
      transform.makeRotationZ(Math.atan2(d-b,c-a)).scale(new T.Vector3(length,1,1));
      for (const layer of [this.caustics,this.rays]) {
        transform.setPosition((a+c)/2,(b+d)/2,layer === this.rays ? .42 : .021);
        layer.setMatrixAt(layer.count,transform);
        layer.setColorAt(layer.count++,hue);
        layer.instanceMatrix.needsUpdate = layer.instanceColor.needsUpdate = true;
      }
      addInstance(this.sparks,c,d,.77,hue,.57);
      if (x===layout.source[0] && y===layout.source[1]) {
        addInstance(this.sparks,a+(c-a)/length*.51,b+(d-b)/length*.51,.62,blue,1.11);
      }
    }
    this.targets.forEach((jewel,i) => {
      const lit = path.hit.has(i);
      jewel.material = lit ? this.materials.honey : this.materials.amber;
      jewel.scale.setScalar(lit ? 1 : .84);
      if (lit) addInstance(this.sparks,...xy(...layout.targets[i]),.71,gold,1.43);
    });
    this.motion = 1;
    this.request();
  }

  select(index, hint = false) {
    this.focus.visible = index >= 0;
    if (index >= 0) {
      const {x,y} = this.optics[index].position;
      this.focus.position.set(x,y,.12);
      this.focus.material.color.setHex(hint ? 0xffb634 : 0x93e8ff);
    }
    this.request();
  }

  pick(event) {
    const rect = this.canvas.getBoundingClientRect();
    const x = 2*(event.clientX-rect.left)/rect.width-1;
    const y = 1-2*(event.clientY-rect.top)/rect.height;
    this.raycaster.setFromCamera({x,y},this.camera);
    const ray = this.raycaster.ray.applyMatrix4(this.board.matrixWorld.clone().invert());
    const point = ray.intersectPlane(this.surface,new T.Vector3());
    if (!point) return -1;
    let nearest = -1, distance = .88;
    this.optics.forEach(({position},i) => {
      const d = Math.hypot(point.x-position.x,point.y-position.y);
      if (d < distance) { distance = d; nearest = i; }
    });
    return nearest;
  }

  animate(dt) {
    if (!reduced.matches) this.phase += dt;
    this.uniforms.time.value = this.phase;
    this.motion = Math.max(0,this.motion-dt);
    for (const optic of this.optics) {
      const delta = optic.userData.angle - optic.rotation.z;
      optic.rotation.z += reduced.matches || Math.abs(delta)<.002 ? delta : delta*(1-Math.exp(-21*dt));
    }
    return !this.preview && this.motion > 0 && !reduced.matches;
  }
}
