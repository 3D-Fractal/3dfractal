// All the custom shaders use display-referred colours. Uniforms are shared across
// materials so the environment, reflected light and world palette change together.
import * as T from './vendor/three.module.min.js';

// CSS and our display-referred GLSL use the same sRGB values. Read them only
// when the theme changes. Each material keeps the same uniform references.
const colors = ['deep', 'night', 'navy', 'blueGlass', 'glacier', 'mist', 'pearl', 'snow', 'steel', 'canvas'];
export const uniforms = {
  clock: { value: 0 },
  day: { value: 0 },
  detail: { value: 1 },
  ...Object.fromEntries(colors.map(name => [name, { value: new T.Color() }])),
  realm: { value: 0 },
  julia: { value: null },
};
export function syncPalette() {
  const css = getComputedStyle(document.documentElement);
  for (const name of colors) {
    const key = name.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());
    uniforms[name].value.setStyle(css.getPropertyValue('--' + key).trim(), T.LinearSRGBColorSpace);
  }
  document.querySelector('meta[name=theme-color]').content = css.getPropertyValue('--canvas').trim();
}
export function random(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
}
export function geometry(positions, indices, attributes = {}) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  if (indices) g.setIndex(indices);
  for (const [name, [data, size]] of Object.entries(attributes))
    g.setAttribute(name, new T.Float32BufferAttribute(data, size));
  return g;
}

export const common = `
uniform float clock, day, detail, realm;
uniform vec3 ${colors.join(', ')};
vec3 glassTint(){
  if(realm==1.)return blueGlass;
  if(realm==2.)return vec3(1.,.70,.31);
  if(realm==3.)return mix(blueGlass,steel,.62);
  if(realm==4.)return mix(blueGlass,vec3(.56,.50,.86),.53);
  return mix(blueGlass,steel,.31);
}
float hash(vec2 p) {
  vec3 p3 = fract(p.xyx * vec3(.1031,.1030,.0973));
  p3 += dot(p3,p3.yzx + 33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
float fbm(vec2 p) {
  float n=0., a=.51;
  for(int i=0;i<5;i++){
    n+=a*noise(p);
    p=mat2(1.69,1.24,-1.24,1.69)*p+9.31;
    a*=.5;
  }
  return n;
}
vec3 haze(vec3 c,float d,vec3 ray){
  float h=exp(-abs(ray.y)*4.);
  vec3 fog=mix(mix(night,glassTint(),.14+.52*h),mix(steel,canvas,.37+.55*h),day);
  return mix(c, fog, 1.-exp(-max(d-6.,0.)*.011));
}
// Analytic environment for facets, road and polished metal.
vec3 lightField(vec3 r) {
  float x=dot(r,vec3(.87,-.32,.38)), y=r.y+.11*r.z;
  float l=.038+.52*pow(max(0.,y),2.)+.23*exp(-abs(y)*8.)
         +.37*smoothstep(.55,.62,x)+.19*day;
  float strip = (1.-smoothstep(.005,.05,abs(x+.46))) + (1.-smoothstep(.001,.08,abs(y-.61)))
              +.72*exp(-19.*abs(y+.23-.17*x));
  return mix(blueGlass,steel,.64+day*.3)*l + strip*snow;
}
`;

export function sky() {
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 ray;
      void main(){ ray=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.); }`,
    fragmentShader:
      common +
      `
    varying vec3 ray;
    void main(){
      vec3 r=normalize(ray);
      vec2 p=r.xy+vec2(.8,-.16)*r.z;
      vec3 c;
      if(realm==0.){
        float rise=exp(-abs(r.y)*8.);
        float sun=exp(-length(vec2(r.x*.52,r.y-.04))*5.);
        float veil=noise(5.*p+clock*.002);
        vec3 midnight=mix(deep,navy,.22+.78*rise)+blueGlass*rise*.57;
        midnight+=mist*(.47*sun*sun+.12*rise);
        midnight*=vec3(.76,.89,1.07);
        vec3 winter=mix(steel,pearl,.48+.39*veil+.12*rise)+snow*sun*.15;
        c=mix(midnight,winter,day);
      }else{
      float a=fbm(4.3*p+clock*.002);
      float b=fbm(9.*p + vec2(2.5*a,-a));
      float curtain=pow(noise(vec2(14.*p.x+2.*p.y+2.*b+clock*.02,p.y)),3.);
      float rim=exp(-abs(r.y-.012)*6.);
      float glow=exp(-abs(r.y-.12+a*.09)*4.);
      float cloud=.26*a*a+.85*b*b+.57*curtain;
      // Directional studio light against the site's midnight and pearl backdrops.
      float key=smoothstep(-.5,.75,r.x+.4*r.y);
      vec3 dark=mix(deep,navy,.05+.88*key);
      dark+=glassTint()*(.14*rim+.32*cloud*glow)+mist*.08*pow(rim,5.);
      vec3 light=mix(steel,canvas,clamp(.52-.4*key+.47*rim+.25*cloud,0.,1.));
      c=mix(dark,light,day);
      float window=exp(-length(r.xy-vec2(.19,.075))*3.6);
      c+=mix(glacier*.36,-steel*.16,day)*window;
      }
      // Tiny points on a spherical shell, with no texture or repeating star tile.
      vec2 star=vec2(atan(r.x,-r.z),asin(r.y))*165.;
      vec2 id=floor(star);
      float v=hash(id);
      if(v>.975 && (realm!=0. || day<.5)){
        float d=length(fract(star)-vec2(hash(id+55.),hash(id-83.)));
        c+=pearl*(.65+.35*sin(clock*1.5+v*2400.))*exp(-d*17.)*1.1;
      }
      gl_FragColor=vec4(c,1.);
    }`,
  });
  const skybox = new T.Mesh(new T.BoxGeometry(2, 2, 2), material);
  skybox.frustumCulled = false;
  skybox.renderOrder = -100;
  return skybox;
}

// Exposed faces of a Menger sponge. The edge mask lets the fragment shader
// bevel just the openings and corners, leaving contiguous faces uninterrupted.
export function sponge(depth) {
  const n = 3 ** depth,
    p = [],
    normal = [],
    uv = [],
    edges = [],
    indices = [];
  function solid(x, y, z) {
    if (Math.min(x, y, z) < 0 || Math.max(x, y, z) >= n) return false;
    for (let k = 1; k < n; k *= 3)
      if ([x, y, z].filter((v) => Math.floor(v / k) % 3 === 1).length > 1) return false;
    return true;
  }
  for (let x = 0; x < n; x++)
    for (let y = 0; y < n; y++)
      for (let z = 0; z < n; z++) {
        if (!solid(x, y, z)) continue;
        for (let i = 0; i < 3; i++)
          for (const dir of [-1, 1]) {
            const center = [x, y, z],
              next = [x, y, z];
            next[i] += dir;
            if (solid(...next)) continue;
            const u = (i + 1) % 3,
              v = (i + 2) % 3;
            const mask = [];
            for (const axis of [u, v])
              for (const sign of [-1, 1]) {
                const a = center.slice(),
                  b = next.slice();
                a[axis] += sign;
                b[axis] += sign;
                mask.push(!solid(...a) ? 1 : solid(...b) ? -1 : 0);
              }
            const j = p.length / 3;
            for (const [s, t] of [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ]) {
              const a = center.slice(),
                norm = [0, 0, 0];
              a[i] += (dir + 1) / 2;
              a[u] += s;
              a[v] += t;
              norm[i] = dir;
              p.push(...a.map((q) => q / n - 0.5));
              normal.push(...norm);
              uv.push(s, t);
              edges.push(...mask);
            }
            if (dir > 0) indices.push(j, j + 1, j + 2, j, j + 2, j + 3);
            else indices.push(j, j + 2, j + 1, j, j + 3, j + 2);
          }
      }
  return geometry(p, indices, { normal: [normal, 3], uv: [uv, 2], mask: [edges, 4] });
}

export function crystal(logo = false) {
  return new T.ShaderMaterial({
    uniforms,
    defines: logo ? { LOGO: 1 } : {},
    vertexShader: `
    attribute vec4 mask;
    varying vec4 edge;
    varying vec3 local, pos, N;
    varying vec2 tile;
    void main(){
      mat4 m=modelMatrix;
      #ifdef USE_INSTANCING
        m *= instanceMatrix;
      #endif
      edge=mask; tile=uv; local=position;
      N=mat3(m)*normal;
      pos=(m*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
    }`,
    fragmentShader:
      common +
      `
    varying vec4 edge;
    varying vec3 local, pos, N;
    varying vec2 tile;
    uniform mat4 modelMatrix;
    // Distance to the boundary of the two levels of square tunnels.
    float menger(vec3 p){
      vec3 q=abs(p)-.5;
      float d=max(q.x,max(q.y,q.z));
      float s=1.;
      for(int i=0;i<2;i++){
        vec3 a=abs(mod((p+.5)*s,1.)-.5);
        float h=min(max(a.x,a.y),min(max(a.y,a.z),max(a.x,a.z)));
        d=max(d,(.166667-h)/s);
        s*=3.;
      }
      return d;
    }
    void main(){
      vec4 d=vec4(tile.x,1.-tile.x,tile.y,1.-tile.y);
      vec4 w=1.-smoothstep(vec4(0.),max(.065*vec4(1.),fwidth(d)*1.16),d);
      float bevel=clamp(dot(w,max(vec4(0.),edge)),0.,1.);
      float shadow=clamp(dot(w,max(vec4(0.),-edge)),0.,1.);
      vec3 V=normalize(cameraPosition-pos), n=normalize(N);
      vec3 r=reflect(-V,n);
      float inside=1.-step(.4999,abs(dot(normalize(cross(dFdx(local),dFdy(local))),local)));
      float a=.5+.5*sin(dot(local,vec3(8.,13.,-7.))+r.x*3.);
      float l=dot(n,normalize(vec3(-.6,.9,.3)))*.5+.5;
      float caustic=abs(sin(17.*local.y+6.*local.z+3.*r.x+2.*a));
      float frost=.08+.32*l*l+.18*a+.14*caustic;
      #ifdef LOGO
        // March a short refracted ray through the glass for internal reflections.
        if(detail>.45){
          vec3 localN=normalize(cross(dFdx(local),dFdy(local)));
          vec3 I=normalize(mat3(modelMatrix)*vec3(1.,0.,0.));
          vec3 J=normalize(mat3(modelMatrix)*vec3(0.,1.,0.));
          vec3 rd=refract(-V,n,.68)*mat3(I,J,cross(I,J));
          vec3 p=local-localN*.002;
          float path=0.;
          for(int i=0;i<12;i++){
            float stepD=abs(menger(p));
            if(stepD<.0004)break;
            path+=stepD; p+=stepD*rd;
          }
          frost+=.24*cos(path*48.+r.y*4.)+.08*noise(48.*p.xy);
        }
      #endif
      vec3 col=mix(navy,glassTint(),frost)+lightField(r)*.41;
      col=mix(col,col*vec3(.25,.38,.55),inside*.9);
      col+=snow*pow(1.-abs(dot(n,V)),4.)*.30;
      col*=1.-.6*shadow;
      float silver=.76+.23*cos(dot(pos,vec3(5.,9.,2.))+clock*.6);
      #ifdef LOGO
        vec3 face=mix(blueGlass,steel,smoothstep(.12,.94,frost));
        face=mix(face,pearl,.53*smoothstep(.64,1.,l));
        col=mix(col,face+lightField(r)*.36,(1.-inside)*.87);
        col=mix(col,mist*(silver+.51*bevel),bevel);
      #else
        col=mix(col,pearl*(silver+.23*bevel),bevel);
        col=haze(col*(.72+.2*day)+steel*.12*day,length(pos-cameraPosition),-V);
      #endif
      gl_FragColor=vec4(col,1.);
    }`,
  });
}

// Radial halos and fine diffraction spikes, generated once locally.
const maps = new Map();
export function glow(size, color, opacity = 1, flare = false) {
  if (!maps.has(flare)) {
    const can = document.createElement('canvas');
    can.width = can.height = 128;
    const ctx = can.getContext('2d'),
      pixels = ctx.createImageData(128, 128);
    for (let i = 0; i < 128 * 128; i++) {
      const x = Math.abs((i % 128) - 63.5) / 64,
        y = Math.abs(Math.floor(i / 128) - 63.5) / 64;
      const d = Math.hypot(x, y);
      let alpha = Math.max(0, 1 - d) ** 3;
      if (flare)
        alpha =
          0.38 * alpha + Math.exp(-d * 12) * 2 + Math.exp(-Math.min(x, y) * 110) * (1 - d) ** 2 * 1.65;
      pixels.data.set([255, 255, 255, Math.min(1, alpha) * 255], i * 4);
    }
    ctx.putImageData(pixels, 0, 0);
    maps.set(flare, new T.CanvasTexture(can));
  }
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      color: typeof color === 'string' ? uniforms[color].value.clone().convertSRGBToLinear() : color,
      map: maps.get(flare),
      opacity,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  sprite.scale.setScalar(size);
  return sprite;
}
