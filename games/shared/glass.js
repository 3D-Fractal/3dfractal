import * as T from '../3d-fractal/vendor/three.module.min.js';
import { $, reduced } from './interface.js';
export { T };

// Display-referred colours, matching the site's midnight, pearl and steel.
// A few analytic studio softboxes keep the highlights crisp on small screens.
export const light = `
  uniform float day, time;
  varying vec3 loc, at, norm;
  const vec3 snow=vec3(.935,.973,1.), ice=vec3(.56,.79,1.);
  const vec3 deep=vec3(.004,.027,.072), navy=vec3(.02,.11,.22);
  float band(float d, float w, float blur){
    return 1.-smoothstep(w,w+blur,abs(d));
  }
  float shine(vec3 r){
    float side=abs(r.x+.13*r.z+.04*r.y);
    float top=r.y-.25*r.x;
    return .12*max(top,0.)
      +band(top-.69,.044,.028)*.61
      +band(top-.767,.006,.012)*.55
      +band(side-.77,.018,.054)*.95
      +band(side-.86,.007,.022)*.81
      +band(top+.63,.03,.085)*.46
      +band(top+.16,.003,.023)*.2;
  }
  float studio(vec3 p) {
    float a=p.x*1.41-p.y*.78+.52*sin(p.y*.84)+.3*sin(time*.4);
    return .15+.20*cos(a)+.28*sin(.37*a+.7)+.11*cos(p.y*2.2)+
      .37*band(cos(.48*a),.03,.15)+.39*band(cos(a+.11),.02,.04);
  }
`;
export const vertex = `
  varying vec3 loc, at, norm;
  #ifdef USE_INSTANCING_COLOR
    varying vec3 tint;
  #endif
  void main() {
    loc=position;
    mat4 model=modelMatrix;
    #ifdef USE_INSTANCING
      model*=instanceMatrix;
    #endif
    #ifdef USE_INSTANCING_COLOR
      tint=instanceColor;
    #endif
    at=(model*vec4(position,1.)).xyz;
    norm=mat3(model)*normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
  }
`;

// Project subdivided box edges onto a rounded inner core. The flat centre
// remains a single quad on each face, even on the larger boards.
export function cutBox(w, h, depth, radius) {
  const half = new T.Vector3(w/2, h/2, depth/2);
  const body = half.clone().addScalar(-radius);
  const g = new T.BoxGeometry(2,2,2,7,7,7);
  const {position, normal} = g.attributes;
  const p = new T.Vector3(), n = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position,i);
    n.set(...p.toArray().map(x => Math.sign(x)*Math.max(0,(Math.abs(x)*7-1)/6))).normalize();
    p.set(Math.sign(p.x), Math.sign(p.y), Math.sign(p.z)).multiply(body).addScaledVector(n,radius);
    position.setXYZ(i,p.x,p.y,p.z);
    normal.setXYZ(i,n.x,n.y,n.z);
  }
  return g;
}

// The grid and branding are etched onto the uppermost face. A second
// bevel and reflective band are visible through the edge of the slab.
const slab = light + `
  uniform vec2 halfSize;
  uniform float grid, spacing;
  uniform sampler2D brand;
  void main() {
    vec3 v=normalize(at-cameraPosition), n=normalize(norm);
    vec3 r=reflect(v,n);
    vec2 p=loc.xy;
    vec2 q=halfSize-abs(p);
    float edge=min(q.x,q.y);
    float aa=clamp(.54*fwidth(edge),.004,.045);
    float sheen=studio(at);
    float glow=shine(r);
    float soft=exp(-.74*abs(at.x+at.y*.65-2.+sin(time*.5)*.45));
    float k=.5+.5*sin(2.4*p.x-.67*p.y+sin(.87*p.y));
    vec3 base=mix(deep,vec3(.085,.236,.415),.46+.24*p.y/halfSize.y+.48*soft+.23*sheen);
    base=mix(base,vec3(.56,.68,.81)+.2*soft+.13*sheen,day*.96);
    vec3 c=base;
    float alpha=.90;
    if (loc.z<.318 || edge<.131) {
      float f=abs(dot(n,v));
      float prism=studio(at*2.4);
      float metal=band(loc.z+.075,.035,.018)+band(loc.z+.26,.008,.012);
      vec3 shineColor=mix(navy,ice,.18+.42*prism+.10*k+day*.28);
      c=mix(shineColor,ice*(.49+.58*sheen),metal);
      c+=snow*(.76*glow+.78*pow(1.-f,3.)+.46*band(loc.z-.18,.016,.016));
      c+=snow*(.86*band(loc.z-.30,.006,.017)+.82*band(loc.z+.308,.006,.018));
      c+=ice*pow(k,10.)*.34;
      alpha=.71+.29*max(metal,min(1.,glow+.52));
    } else {
      vec3 lines=mix(vec3(.69,.84,.98),vec3(.025,.115,.225),day);
      float width=grid>0. ? .010 : .006;
      vec2 u=p/spacing;
      if(grid==0.) u.y+=.5;
      vec2 d=abs(fract(u+.5)-.5);
      vec2 fw=max(fwidth(u)*.62,vec2(.0002));
      vec2 rules=1.-smoothstep(-fw,fw,d-width);
      if(grid>0.) {
        float dist=max(abs(u.x),abs(u.y))-(grid-1.)*.5;
        float outline=1.-smoothstep(.013,.013+max(fw.x,fw.y),abs(dist));
        float inside=step(dist,0.);
        float line=max(max(rules.x,rules.y)*inside,outline);
        c=mix(c,lines,.73*line);
        float star=grid==9.?2.:(grid==13.?3.:6.);
        vec2 off=min(abs(u),abs(abs(u)-star));
        float point=1.-smoothstep(.073-fw.x,.073+fw.x,length(off));
        if(grid!=9. || abs(abs(u.x)-abs(u.y))<.2) c=mix(c,lines,point);
      } else if (grid == -1.) {
        // Reflective lake under the maze, framed separately from the walls.
        float frame=max(abs(p.x),abs(p.y));
        float pool=exp(-.19*dot(p,p));
        c=mix(base,navy,.31+.16*day)+ice*(.10*pool+.042*sheen+.04*glow);
        c+=.46*ice*band(frame-5.52,.012,aa);
        c+=.14*ice*band(frame-5.62,.006,aa);
      } else if (grid == 0.) {
        c=mix(c,navy,.34);
        c=mix(c,ice,.2*max(rules.x,rules.y)*step(abs(p.x),4.)*step(abs(p.y),7.5));
        c+=ice*.34*max(band(abs(p.x)-4.,.012,aa)*step(abs(p.y),7.5),
                         band(abs(p.y)-7.5,.012,aa)*step(abs(p.x),4.));
      }
      float outer=1.-smoothstep(.15,.29,edge);
      c+=.06*ice*soft+.09*ice*glow;
      c=mix(c,navy+ice*(.22+.47*sheen+.17*day),outer);
      c+=ice*(.68*band(edge-.182,.009,aa)+.47*band(edge-.262,.004,aa)+.66*band(edge-.134,.018,aa));
      float bottom=grid!=0.?.52:.39;
      vec2 uv=vec2(p.x,(p.y+halfSize.y-bottom)*4.5)/(grid!=0.?1.48:1.12)+.5;
      vec4 logo=texture2D(brand,uv);
      if(all(lessThan(abs(uv-.5),vec2(.5)))) {
        c=mix(c,mix(snow,navy,day),logo.a*.94);
      }
    }
    gl_FragColor=vec4(c,alpha);
  }`;

export function instances(geometry, material, count) {
  const mesh = new T.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.setColorAt(0,new T.Color());
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}
const matrix = new T.Matrix4();
export function addInstance(mesh, x, y, z, color, scale = 1) {
  matrix.makeScale(scale,scale,scale).setPosition(x,y,z);
  mesh.setMatrixAt(mesh.count, matrix);
  mesh.instanceMatrix.needsUpdate = true;
  if (color) {
    mesh.setColorAt(mesh.count, color);
    mesh.instanceColor.needsUpdate = true;
  }
  mesh.count++;
}

export class GlassStage {
  constructor(width, height) {
    this.canvas = $('view');
    this.renderer = new T.WebGLRenderer({ canvas:this.canvas, alpha:true, antialias:true, powerPreference:'low-power' });
    this.size = new T.Vector2(width,height);
    this.scene = new T.Scene();
    this.board = new T.Group();
    this.scene.add(this.board);
    this.camera = new T.PerspectiveCamera(21,1,.1,140);
    this.camera.position.z = height*3.3;
    this.uniforms = {
      day: { value:0 }, time: { value:0 }, spacing: { value:1 }, grid:{ value:0 },
      viewport: { value:new T.Vector2() },
      halfSize: { value: this.size.clone().multiplyScalar(.5) },
      brand: { value: new T.TextureLoader().load('../../icons/wordmark.svg', () => this.request()) }
    };
    const base = new T.Mesh(cutBox(width,height,.64,.13), this.shader(slab,{ transparent:true }));
    base.position.z = -.32;
    base.renderOrder = -5;
    this.board.add(base);
    this.base = base;
    // Soft contact shadow and a caustic pool just under the front rim.
    const pool = new T.Mesh(new T.PlaneGeometry(2,2), this.shader(light + `
      uniform vec2 viewport;
      void main(){
        float d=dot(loc.xy,loc.xy);
        float shadow=.57*exp(-4.*d);
        float glint=.44*exp(-17.*d)+.21*exp(-80.*abs(loc.y-.1))*max(0.,1.-d);
        vec2 fade=smoothstep(vec2(0.),vec2(.094),.5-abs(gl_FragCoord.xy/viewport-.5));
        gl_FragColor=vec4(mix(deep,ice,glint*1.7),(shadow+glint*.26)*fade.x*fade.y);
      }`, { transparent:true, depthWrite:false }));
    pool.renderOrder = -6;
    this.scene.add(pool);
    this.pool = pool;
    this.timer = 0;
    this.clock = 0;
    this.request = this.request.bind(this);
    this.frame = this.frame.bind(this);
    new ResizeObserver(this.request).observe(this.canvas);
    new MutationObserver(this.request).observe(document.documentElement,{ attributes:true, attributeFilter:['data-theme'] });
    this.canvas.addEventListener('webglcontextrestored', this.request);
    reduced.addEventListener('change',this.request);
  }
  shader(fragmentShader, options = {}) {
    return new T.ShaderMaterial({ uniforms:this.uniforms, vertexShader:vertex, fragmentShader, ...options });
  }
  request() {
    this.dirty = true;
    if (!this.timer) this.timer = requestAnimationFrame(this.frame);
  }
  frame(ms) {
    this.timer = 0;
    const dt = Math.min((ms-(this.lastFrame || ms))*.001,.05);
    const idle = this.preview && !reduced.matches;
    if (this.dirty || dt >= .032 || this.animating) {
      this.lastFrame = ms;
      this.dirty = false;
      if (idle) this.clock += dt;
      this.render(dt);
    }
    if (idle || this.animating) this.timer = requestAnimationFrame(this.frame);
  }
  render(dt) {
    const {canvas, camera, board, uniforms, preview} = this;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(1800000/(w*h)));
    const pw = Math.round(w*ratio), ph = Math.round(h*ratio);
    if (pw !== canvas.width || ph !== canvas.height) this.renderer.setSize(pw,ph,false);
    uniforms.viewport.value.set(pw,ph);
    uniforms.day.value = +(document.documentElement.dataset.theme === 'light');
    uniforms.time.value = this.clock;
    const square = this.size.x === this.size.y;
    const [playX, previewX] = this.angles ?? (uniforms.grid.value === -2 ? [-.32,-.72]
      : square ? [-.36,uniforms.grid.value < 0 ? -.68 : -.84] : [-.038,-.17]);
    const swing = reduced.matches ? 0 : Math.sin(this.clock*.41);
    // Ease the tilted display piece into its playing position. Picking
    // follows the real camera throughout, including on a quick first tap.
    const target = Number(preview);
    this.tilt = reduced.matches || this.tilt === undefined ? target
      : T.MathUtils.clamp(this.tilt + (preview ? 1 : -1)*dt*2.8,0,1);
    const tilt = T.MathUtils.smoothstep(this.tilt,0,1);
    board.rotation.set(
      T.MathUtils.lerp(playX,previewX,tilt),
      tilt*((square ? -.16 : -.32) + .043*swing),
      tilt*(square ? -.178 : -.043)
    );
    this.fit(w/h,tilt);
    this.animating = this.animate(dt) || this.tilt !== target;
    this.renderer.render(this.scene, camera);
  }
  // Fit the eight projected corners, keeping the nearest edge and the top
  // row in view when a phone rotates. The inverse also drives picking.
  fit(aspect,tilt) {
    const { board, size, camera, pool } = this;
    camera.aspect = aspect;
    const bounds = new T.Box2();
    const corner = new T.Vector3();
    for (const i of [-.5,.5]) for (const j of [-.5,.5]) for (const k of [-.64,this.top ?? .58]) {
      corner.set(i*size.x,j*size.y,k).applyQuaternion(board.quaternion);
      corner.divideScalar(camera.position.z-corner.z);
      bounds.expandByPoint(corner);
    }
    const mid = bounds.getCenter(new T.Vector2()), span = bounds.getSize(new T.Vector2());
    const margin = 1.032+tilt*.063;
    const extent = Math.max(span.x/aspect,span.y)*margin;
    camera.fov = T.MathUtils.radToDeg(2*Math.atan(extent/2));
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = 2*mid.x/(aspect*extent);
    camera.projectionMatrix.elements[9] = 2*mid.y/extent + tilt*.018;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const distance = camera.position.z+size.y;
    pool.position.set(mid.x*distance,(bounds.min.y+.025*span.y)*distance,-size.y);
    pool.scale.set(span.x*.75*distance,span.y*.14*distance,1);
  }
}
