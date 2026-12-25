import * as T from './vendor/three.module.min.js';
import { uniforms, common, glow, geometry } from './ice.js';
import { portal, disposeGroup } from './sculptures.js';
import { RADIUS } from './simulation.js';

const vertexShader = `
  varying vec3 pos, N;
  varying vec2 st;
  varying vec4 clip;
  void main(){
    st=uv; N=mat3(modelMatrix)*normal;
    pos=(modelMatrix*vec4(position,1.)).xyz;
    clip=projectionMatrix*viewMatrix*vec4(pos,1.);
    gl_Position=clip;
  }`;
const surface =
  common +
  `
  varying vec3 pos, N;
  varying vec2 st;
  varying vec4 clip;
  uniform sampler2D backdrop;
  vec2 screen(){return clip.xy/clip.w*.5+.5;}
`;

// The sphere and its mirror image use the same light field and rotating
// silver inlay. Rays hitting the ice use the surface normal at that point.
const reflectedOrbs = 12;
const sapphire = `
  uniform vec3 ball, bandAxis, ballUp;
  const float radius = ${RADIUS};
  // Project the reflected ray onto a rectangular studio light. The glass
  // compresses and curves its shape naturally towards the silhouette.
  float windowLight(vec3 ray, vec3 axis, vec2 extent, float bevel) {
    vec3 normal=normalize(axis);
    vec3 tangent=normalize(cross(vec3(0.,1.,0.),normal));
    vec2 q=vec2(dot(ray,tangent),dot(ray,cross(normal,tangent)));
    float depth=dot(normal,ray);
    if(depth<=0.)return 0.;
    q=abs(q)/depth-extent;
    return 1.-smoothstep(0.,bevel,max(q.x,q.y));
  }
  vec3 sapphire(vec3 n, vec3 V, float aa) {
    vec3 r=reflect(-V,n);
    float facing=clamp(dot(n,V),0.,1.);
    float rim=1.-facing;
    vec3 right=normalize(cross(ballUp,V));
    vec3 up=cross(V,right);
    vec2 uv=vec2(dot(n,right),dot(n,up));
    vec3 localRay=vec3(dot(r,right),dot(r,up),dot(r,V));
    vec3 reflection=texture2D(backdrop,.5+.46*localRay.xy).rgb;
    vec3 ray=refract(-V,n,.67);
    vec3 transmitted=texture2D(backdrop,.5+.58*vec2(dot(ray,right),dot(ray,up))).rgb;

    // Blue absorption through the centre, with internal light concentrated
    // on the lower facet and at the perimeter of the glass.
    vec3 c=vec3(.001,.009,.193)+vec3(.002,.036,.185)*smoothstep(.065,.30,rim);
    c+=transmitted*vec3(.004,.013,.125);
    c+=reflection*(.029+.36*rim*rim);
    c+=vec3(.015,.124,.54)*exp(-7.*abs(facing-.58))*(.56-.41*uv.y);
    float horizon=smoothstep(-.05,.0,localRay.y+.08);
    c*=.73+.27*horizon;
    c+=vec3(.007,.065,.31)*smoothstep(.32,.94,-uv.y);
    // Light gathering at the inner glass boundary.
    float inner=length(uv*vec2(1.,1.12)+vec2(-.06,.06));
    c+=vec3(.005,.079,.32)*smoothstep(.77,.8,inner)*(1.-smoothstep(.87,.94,inner));
    c+=vec3(.01,.15,.54)*exp(-38.*abs(facing-.48))*(.60-.43*uv.y);
    c*=1.-.42*smoothstep(.43,.61,rim);
    c+=vec3(.01,.28,.64)*exp(-4.*length((uv-vec2(-.29,-.72))*vec2(.76,1.32)));
    vec2 caustic=uv-vec2(-.27,-.81);
    caustic.y+=caustic.x*.35;
    c+=vec3(.05,.46,1.)*exp(-12.*length(caustic*vec2(.67,1.35)));
    c+=snow*.94*exp(-32.*length(caustic*vec2(.68,1.45)));
    // Broad key and fill windows with a narrow bright strip above them.
    vec3 key=vec3(-.74,.61,.27);
    vec3 fill=vec3(.93,.33,.17);
    c+=vec3(.015,.122,.51)*windowLight(localRay,key,vec2(.30,.43),.43);
    c+=vec3(.055,.19,.40)*windowLight(localRay,key,vec2(.225,.375),.045);
    c+=vec3(.045,.149,.37)*windowLight(localRay,fill,vec2(.21,.53),.07);
    c+=vec3(.138,.31,.65)*windowLight(localRay,vec3(.43,.76,-.48),vec2(.42,.114),.20);
    c+=snow*windowLight(localRay,vec3(.43,.76,-.48),vec2(.18,.069),.06);
    c+=vec3(.15,.49,.99)*exp(-16.*length(uv-vec2(-.43,.49)));
    c+=pearl*exp(-92.*length(uv-vec2(-.43,.49)));
    c+=mist*.36*lightField(r)*rim;
    c+=snow*(.3*exp(-47.*abs(facing-.32))+.97*pow(rim,5.));

    float band=abs(dot(bandAxis,n));
    float width=.054;
    float sheen=.67+.22*cos(uv.x*12.)+.12*cos(uv.x*28.);
    vec3 metal=mix(steel,snow,.45)*sheen+.54*lightField(r);
    metal+=snow*.47*smoothstep(width*.44,width,band);
    c*=.63+.37*smoothstep(width,width+.017+aa,band);
    return mix(c,metal,1.-smoothstep(width-aa,width+aa,band));
  }
`;

// Physics remains in the local reference frame of the road. All visible
// objects at the same distance share its changing down vector.
export function turn(v, a) {
  const c = Math.cos(a),
    s = Math.sin(a);
  return v.set(c * v.x - s * v.y, s * v.x + c * v.y, v.z);
}
export function place(object, run, x, y, s) {
  const angle = run.track(s).angle;
  turn(object.position.set(x, y, -s), angle);
  object.rotation.z = angle;
}

function road(run, params) {
  const p = [],
    uv = [],
    normals = [],
    idx = [];
  // Mirrored profile of the edge. The narrow raised lip and the two
  // chamfers refract the distant scenery at different angles.
  const profile = [
    [0, -.38, -.08],
    [0, .158, 0],
    [.022, .18, .003],
    [.198, .18, .021],
    [.22, .158, .024],
    [.22, 0, .026],
  ];
  const stride = profile.length * 2;
  function row(s) {
    const { x, y, width, angle } = run.track(s);
    // Smooth the glass normals along the track, including the bank in
    // Oändligheten, so reflections never jump between adjacent triangles.
    const prev = run.track(s - .05), next = run.track(s + .05);
    const rise = (next.y - prev.y) * 10, twist = (next.angle - prev.angle) * 10;
    const hw = width / 2;
    for (let i = 0; i < stride; i++) {
      const left = i < profile.length;
      const [dx, dy, u] = profile[left ? i : stride - 1 - i];
      const lane = x + (left ? dx - hw : hw - dx);
      const v = turn(new T.Vector3(lane, y + dy, -s), angle);
      p.push(v.x, v.y, v.z);
      normals.push(-Math.sin(angle), Math.cos(angle), rise + lane * twist);
      uv.push(left ? u : 1 - u, s);
    }
  }
  function face(i, j) {
    idx.push(i, i + 1, j, i + 1, j + 1, j);
  }
  function part(start, end) {
    const first = p.length / 3;
    row(start);
    for (let s = start + 0.5; s < end + 0.5; s += 0.5) {
      const j = p.length / 3;
      row(Math.min(end, s));
      for (let i = 0; i < stride - 1; i++) face(j - stride + i, j + i);
      idx.push(j - stride, j, j + stride - 1, j + stride - 1, j - 1, j - stride);
    }
    for (const j of [first, p.length / 3 - stride]) {
      const k = j + stride - 1;
      for (let i = 1; i < profile.length - 1; i++) {
        idx.push(j, j + i, j + i + 1, k, k - i, k - i - 1);
      }
      idx.push(j, j + 5, k - 5, j, k - 5, k);
    }
  }
  let last = -10;
  for (const gap of run.gaps) {
    part(last, gap.start);
    last = gap.end;
  }
  part(last, run.endless ? 360 : run.length + 6);
  const g = geometry(p, idx, { uv: [uv, 2], normal: [normals, 3] });
  return new T.Mesh(
    g,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: params,
      vertexShader,
      fragmentShader:
        surface +
        sapphire +
        `
      uniform vec4 lights[${reflectedOrbs}];
      uniform int lightCount;
      uniform sampler2D julia;
      void main(){
        vec3 V=normalize(pos-cameraPosition);
        float x=min(st.x,1.-st.x);
        vec3 faceNormal=normalize(cross(dFdx(pos),dFdy(pos)));
        vec3 n=x>=.026 && gl_FrontFacing ? normalize(N) : faceNormal;
        vec3 R=reflect(V,n);
        float distanceToEye=length(pos-cameraPosition);
        float dim=1.-smoothstep(13.,60.,distanceToEye);
        float aa=max(.00025,fwidth(x)*.67);
        float jointCoord=mod(st.y+2.,4.)-2.;
        float jointAA=max(.004,fwidth(st.y)*.43);
        float joint=1.-smoothstep(.0,.013+jointAA,abs(jointCoord));
        float lip=1.-smoothstep(.0259-aa,.0259+aa,x);
        float line=min(abs(x-.002),abs(x-.024));
        float rim=1.-smoothstep(.00018,.0006+aa,line);
        float waves=noise(st*vec2(23.,1.3))-.5;
        vec2 coord=screen();
        vec2 bend=vec2(R.x*.031,.016+.006*waves);
        vec3 refr=texture2D(backdrop,coord+bend).rgb;
        vec3 reflected=texture2D(backdrop,coord-vec2(bend.x*.23,.025)).rgb;
        vec3 tint=mix(mix(navy,glassTint(),.22),mix(steel,pearl,.17),day);
        vec3 c=mix(tint,mix(refr,reflected,.68),.68);
        c=mix(c,blueGlass,.085*day);
        c+=mix(mist,blueGlass,day)*(.035+.04*waves+.035*pow(1.-abs(dot(V,n)),3.));
        if(detail>.54){
          float frost=texture2D(julia,vec2(st.x,st.y/12.)+.003*waves).r;
          c+=mist*frost*dim*(realm==4.?.16:.026);
        }
        float fleck=noise(vec2(st.y*5.+x*3.,x*77.));
        float sparkle=pow(fleck,5.)*dim;
        float refraction=noise(vec2(st.y*3.,x*8.));
        // Small scattered glints grow and disappear with the viewing angle.
        vec2 cell=vec2(7.1*R.x+.7*R.z+.04*waves,.34*st.y+.37);
        vec2 id=floor(cell);
        vec2 offsetInCell=fract(cell)-.5;
        vec2 spot=offsetInCell-(vec2(hash(id+.5),hash(id+24.))-.5)*vec2(.53,.29);
        vec2 q=spot*vec2(14.,5.);
        float peak=dot(q,q);
        float streak=(.64*exp(-peak)+.19*exp(-.24*peak))*smoothstep(.27,.94,hash(id+6.2));
        streak*=1.-smoothstep(.36,.5,max(abs(offsetInCell.x),abs(offsetInCell.y)));
        streak*=1.-smoothstep(6.,18.,distanceToEye);
        c+=pearl*streak*(1.-.68*day);

        c=mix(c,navy,(.47+.19*day)*joint*dim);
        c+=snow*joint*(.13+.71*smoothstep(-.005,.004,jointCoord)+streak)*dim;
        c+=snow*exp(-24.*abs(x-.026))*(.06+.36*sparkle);
        c=mix(c,navy,.34*exp(-125.*abs(x-.026)));

        // Mirror the moving glass sphere by ray intersection, including its
        // altitude during jumps and the live orientation of its silver band.
        vec3 toBall=ball-pos;
        float altitude=dot(toBall,n);
        float shadowR2=dot(toBall,toBall)-altitude*altitude;
        float proximity=1.-smoothstep(radius,1.5,altitude);
        float h=dot(toBall,R);
        vec3 offset=R*h-toBall;
        float dist=length(offset);
        float blur=min(.07,.006+fwidth(dist)*.48);
        if(dot(toBall,toBall)<18. && altitude>0.) {
          c+=mist*(.64-.42*day)*exp(-.61*shadowR2)*proximity;
          c=mix(c,night,(1.-.17*day)*exp(-(1.8+day)*shadowR2)*proximity);
          if(h>0. && dist<radius+blur) {
            vec3 Nmirror=normalize(offset-R*sqrt(max(0.,radius*radius-dist*dist)));
            vec3 glass=sapphire(Nmirror,-R,.017);
            float coverage=1.-smoothstep(radius-blur,radius+blur,dist);
            c=mix(c,glass*.72,(.94-.24*smoothstep(.5,2.,h))*coverage);
          }
        }

        // The gold orbs cast a softly extended highlight onto the same plane.
        for(int i=0;i<${reflectedOrbs};i++){
          if(i>=lightCount)break;
          if(abs(lights[i].w-st.y)>9.)continue;
          vec3 delta=lights[i].xyz-pos;
          float t=dot(delta,R);
          if(t<0.)continue;
          vec3 separation=delta-t*R;
          float height=dot(separation,n);
          float d2=dot(separation,separation);
          float shine=exp(-(d2-.72*height*height)*20.-.23*t);
          float core=exp(-(d2-.69*height*height)*75.-.15*t);
          float shape=(1.-smoothstep(.027,.057,d2))*exp(-.22*t);
          c=mix(c,vec3(1.,.57,.13),max(shape,.94*shine));
          c+=vec3(.79,.78,.76)*core+vec3(.61,.38,.15)*shine;
        }
        if(lip>0.){
          vec3 facets=texture2D(backdrop,coord+vec2(.02*R.x,.11*refraction)).rgb;
          float glint=pow(abs(sin(st.y*3.3+refraction*5.)),15.)*refraction;
          vec3 side=mix(navy,facets,.25)+blueGlass*.39+mist*(.22*fleck+.78*glint+sparkle*1.7);
          vec3 top=mix(steel,pearl,.24)+(.42*fleck-.26)+sparkle*1.9+glint*.29;
          vec3 edge=mix(side,top,smoothstep(.42,.86,abs(dot(faceNormal,normalize(N)))));
          edge=mix(edge,snow,max(rim,.83*smoothstep(.0257,.026,x)));
          edge+=snow*.52*(1.-smoothstep(.001,.003,abs(x+.078)));
          c=mix(c,edge,lip);
        }
        c=haze(c,distanceToEye,V);
        if(realm==0.){
          float horizon=smoothstep(44.,104.,distanceToEye);
          c=mix(c,texture2D(backdrop,coord).rgb,horizon);
        }
        gl_FragColor=vec4(c,1.);
      }`,
    })
  );
}

function marble(params) {
  const mesh = new T.Mesh(
    new T.SphereGeometry(RADIUS, 64, 40),
    new T.ShaderMaterial({
      uniforms: params,
      vertexShader,
      fragmentShader:
        surface +
        sapphire +
        `
    void main(){
      vec3 n=normalize(N);
      float aa=clamp(.55*fwidth(dot(n,bandAxis)),.004,.08);
      gl_FragColor=vec4(sapphire(n,normalize(cameraPosition-pos),aa),1.);
    }`,
    })
  );
  mesh.rotation.set(-.245, 0, .31);
  return mesh;
}

function barrier(w, h, d) {
  return new T.Mesh(
    new T.BoxGeometry(w, h, d),
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      transparent: true,
      fragmentShader:
        surface +
        `
      void main(){
        vec2 edge=min(st,1.-st);
        float m=min(edge.x,edge.y);
        float pattern=st.x*5.5-st.y*1.1;
        float aa=max(.01,fwidth(pattern)*2.);
        float stripes=smoothstep(.03-aa,.03+aa,sin(pattern*6.283));
        vec3 r=reflect(normalize(pos-cameraPosition),normalize(N));
        vec3 shine=lightField(r);
        vec3 metal=mix(steel,snow,.19+.35*sin(st.y*9.))+.34*shine;
        vec3 c=mix(deep+.18*shine,metal,stripes*smoothstep(.05,.087,m));
        c=mix(c,snow,exp(-60.*m));
        c+=vec3(1.,.64,.2)*exp(-115.*abs(m-.044));
        float distanceToEye=length(pos-cameraPosition);
        float fade=smoothstep(26.,43.,distanceToEye);
        gl_FragColor=vec4(haze(c,distanceToEye,normalize(pos-cameraPosition)),1.-.93*fade);
      }`,
    })
  );
}
function energyMaterial() {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader:
      surface +
      `
      void main(){
        vec3 v=normalize(cameraPosition-pos);
        vec3 n=normalize(N);
        vec2 q=(mat3(viewMatrix)*n).xy;
        float f=max(dot(n,v),0.);
        vec2 key=(q-vec2(-.09,.51))*vec2(2.1,3.9);
        vec2 bounce=(q-vec2(.02,-.53))*vec2(2.3,3.6);
        float light=exp(-dot(key,key))+exp(-dot(bounce,bounce));
        vec3 c=mix(vec3(.96,.63,.18),vec3(1.,.83,.57),smoothstep(.27,.86,f));
        c+=vec3(.18,.30,.60)*light;
        c=mix(c,vec3(1.,.995,.87),1.-smoothstep(.21,.42,f));
        c=mix(c,vec3(.85,.49,.085),day*(1.-smoothstep(.06,.22,f))*.8);
        gl_FragColor=vec4(c,1.);
      }`,
  });
}

export class Course {
  constructor(run, params) {
    this.run = run;
    this.scene = new T.Scene();
    this.params = params;
    params.bandAxis = { value: new T.Vector3() };
    params.ballUp = { value: new T.Vector3() };
    params.lights = { value: Array.from({ length: reflectedOrbs }, () => new T.Vector4()) };
    params.lightCount = { value: 0 };
    this.player = marble(params);
    this.trail = Array.from({ length: 18 }, (_, i) => {
      const dot = glow(0.8 - i * 0.03, 'glacier', 0.4 - i * 0.021);
      this.scene.add(dot);
      return dot;
    });
    this.scene.add(this.player);
    this.build();
  }
  build() {
    if (this.route) {
      this.scene.remove(this.route);
      disposeGroup(this.route);
    }
    const run = this.run;
    const route = (this.route = new T.Group());
    route.add(road(run, this.params));
    this.scene.add(route);
    const geo = new T.SphereGeometry(0.21, 32, 22),
      gold = energyMaterial();
    const halo = glow(1.2, 0xffcf89, 0.79);
    const pool = glow(2.1, 0xffc769, 0.32);
    this.halo = halo.material;
    this.pool = pool.material;
    this.orbs = run.energy.map((e) => {
      const g = new T.Group(),
        orb = new T.Mesh(geo, gold);
      g.add(orb, halo.clone(), pool.clone());
      place(g, run, e.x, e.y, e.s);
      route.add(g);
      return g;
    });
    for (const b of run.obstacles) {
      const obj = barrier(b.width, b.height, b.depth);
      place(obj, run, b.x, b.y + b.height / 2, b.s);
      route.add(obj);
    }
    for (const gap of run.gaps) {
      const line = barrier(run.track(gap.start).width, 0.13, 0.24);
      const { x, y } = run.track(gap.start);
      place(line, run, x, y, gap.start);
      route.add(line);
      for (let i = 1; i <= 3; i++) {
        const at = gap.start - i * 0.96,
          { x, y } = run.track(at);
        const marks = new T.Group();
        for (const side of [-1, 1]) {
          const strip = new T.Mesh(
            new T.BoxGeometry(1.05, 0.025, 0.13),
            new T.MeshBasicMaterial({ color: 0xffdd98 })
          );
          strip.rotation.y = -side * 0.46;
          strip.position.x = side * 0.46;
          marks.add(strip);
        }
        place(marks, run, x, y + 0.055, at);
        route.add(marks);
      }
    }
    this.posts = run.checkpoints.map((cp) => {
      const posts = new T.Group(),
        { width } = run.track(cp.s);
      for (const side of [-1, 1]) {
        const tower = new T.Mesh(
          new T.OctahedronGeometry(1),
          new T.MeshBasicMaterial({ color: uniforms.mist.value.clone().convertSRGBToLinear() })
        );
        tower.scale.set(0.17, 2, 0.17);
        tower.position.set(side * width * 0.5, 1.6, 0);
        const star = glow(2.9, 'snow', 0.86, true);
        star.position.set(tower.position.x, 3.6, 0);
        posts.add(tower, star);
      }
      const stripe = new T.Mesh(
        new T.BoxGeometry(width, 0.045, 0.16),
        new T.MeshBasicMaterial({ color: uniforms.mist.value.clone().convertSRGBToLinear() })
      );
      posts.add(stripe);
      place(posts, run, cp.x, cp.y, cp.s);
      route.add(posts);
      return posts;
    });
    if (!run.endless) {
      const { x, y } = run.track(run.length);
      this.gate = portal();
      place(this.gate, run, x, y + 1.85, run.length);
      // Keep a readable golden edge on the distant horizon. At close range
      // the two fine rings and the vortex take over at their true size.
      if (run.world === 0) {
        this.horizon = new T.Mesh(
          new T.TorusGeometry(2.6, .23, 12, 80),
          new T.MeshBasicMaterial({ color: 0xe99a2e, transparent: true })
        );
        this.gate.add(this.horizon);
      }
      route.add(this.gate);
    }
    this.reset();
  }
  reset() {
    for (const p of this.trail) p.visible = false;
    this.last = null;
  }
  update(t, dt, fly, exit) {
    const r = this.run;
    const a = r.track(r.s).angle;
    const ball = this.player;
    ball.visible = !fly && !exit;
    turn(ball.position.set(r.x, r.y, -r.s), a);
    this.params.ball.value.copy(ball.position);
    if (!ball.visible) this.params.ball.value.y = -1000;
    const speed = Math.hypot(r.vs, r.vx);
    if (speed > 0.005) {
      ball.rotateOnWorldAxis(turn(new T.Vector3(-r.vs, 0, -r.vx).normalize(), a), (speed * dt) / RADIUS);
    }
    this.params.bandAxis.value.set(0, 1, 0).applyQuaternion(ball.quaternion);
    turn(this.params.ballUp.value.set(0, 1, 0), a);
    if (!this.last || this.last.distanceTo(ball.position) > 0.13) {
      for (let i = this.trail.length - 1; i > 0; i--) {
        this.trail[i].position.copy(this.trail[i - 1].position);
        this.trail[i].visible = this.trail[i - 1].visible;
      }
      this.trail[0].position.copy(ball.position);
      this.trail[0].visible = ball.visible;
      this.last = ball.position.clone();
    }
    this.trail.forEach((spark, i) => {
      spark.material.opacity = ball.visible ? (0.18 - i * 0.01) * Math.min(1, speed / 8) : 0;
    });
    this.halo.opacity = uniforms.day.value ? 0.42 : 0.84;
    this.pool.opacity = uniforms.day.value ? 0.14 : 0.29;
    const low = uniforms.detail.value < .55;
    const lightLimit = low ? 6 : reflectedOrbs;
    let count = 0;
    this.orbs.forEach((o, i) => {
      const e = r.energy[i];
      o.visible = !e.taken && Math.abs(e.s - r.s) < (low ? 55 : 85);
      if (o.visible) {
        const bob = .042 * Math.sin(t * 2.4 + i);
        for (const child of o.children) child.position.y = bob;
        o.children[1].scale.setScalar(1.22 + .1 * Math.sin(t * 3 + i));
        if (e.s > r.s - 11 && count < lightLimit) {
          const light = this.params.lights.value[count++];
          light.set(
            o.position.x + this.scene.position.x - bob * Math.sin(o.rotation.z),
            o.position.y + this.scene.position.y + bob * Math.cos(o.rotation.z),
            o.position.z + this.scene.position.z,
            e.s
          );
        }
      }
    });
    this.params.lightCount.value = count;
    this.posts.forEach((posts, i) => {
      const dist = Math.abs(r.checkpoints[i].s - r.s);
      const size = 1 - T.MathUtils.smoothstep(dist, 20, 55);
      posts.visible = size > .01 || fly;
      posts.scale.y = fly ? 1 : size;
    });
    if (this.horizon) {
      const dist = fly ? 0 : r.length - r.s;
      const far = T.MathUtils.smoothstep(dist, 65, 290);
      this.gate.scale.setScalar(1 + far * 1.4);
      this.gate.position.y = r.track(r.length).y + 1.85 + far * 4.15;
      this.horizon.material.opacity = T.MathUtils.smoothstep(dist, 45, 120);
      this.horizon.visible = this.horizon.material.opacity > 0;
    }
    if (this.gate) this.gate.rotation.z = r.track(r.length).angle + t * 0.23;
  }
  dispose() {
    disposeGroup(this.scene);
  }
}
