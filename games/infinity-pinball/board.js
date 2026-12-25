import { GlassStage, T, light } from '../shared/glass.js';
import { reduced } from '../shared/interface.js';
import { W, H, RAILS, BUMPERS, TARGETS, FLIPPERS, PLUNGER, BALL } from './rules.js';

const tau = 2*Math.PI;
const chrome = light + `
  uniform vec3 finish;
  void main() {
    vec3 n=normalize(norm), v=normalize(at-cameraPosition), r=reflect(v,n);
    float rim=pow(1.-abs(dot(n,v)),2.);
    float horizon=smoothstep(-.16,.09,r.y);
    float spec=shine(r), s=studio(at*1.38+r);
    float grad=.28+.40*horizon+.20*s+.15*day+.12*abs(r.x);
    float line=band(r.y+.24-.27*r.x,.024,.044);
    vec3 c=finish*grad+snow*(spec*.63+.31*rim+.22*line);
    c+=finish*(.35*band(r.y+.7,.08,.16)+.35*band(r.x-.48,.01,.14));
    gl_FragColor=vec4(c,1.);
  }
`;
const marble = light + `
  void main() {
    vec3 v=normalize(at-cameraPosition), n=normalize(norm), r=reflect(v,n);
    float f=1.-abs(dot(v,n)), spec=shine(r);
    float sky=smoothstep(-.2,-.07,r.y+.28*r.x);
    vec3 c=mix(navy,ice,.14+.58*sky+.12*studio(at+2.*r));
    c+=snow*(.72*spec+.88*pow(f,.85)+.28*max(0.,r.y));
    c+=snow*(.95*band(length(r.xy+vec2(.3,-.4)),.15,.28)+.5*band(r.y+.48,.09,.09));
    gl_FragColor=vec4(c,1.);
  }
`;

// Print the fine lines once at high resolution, underneath the 3D fittings.
function engraving() {
  const canvas = document.createElement('canvas');
  canvas.width = 100*W;
  canvas.height = 100*H;
  const c = canvas.getContext('2d');
  c.scale(100,100);
  c.lineCap = c.lineJoin = 'round';
  const line = (p, color, width) => {
    c.beginPath();
    for (const [x,y] of p) c.lineTo(x,y);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  };
  const ring = (x,y,r,start=0,end=tau) => Array.from({length:121},(_,i)=>{
    const angle=start+(end-start)*i/120;
    return [x+Math.cos(angle)*r,y+Math.sin(angle)*r];
  });
  const ice = '#bddcff', steel = '#83b5ed8c', gold = '#ffd58a';
  const eight = (y,rx,ry) => Array.from({length:161},(_,i)=>{
    const a=i*tau/160;
    return [5+rx*Math.cos(a), y+ry*Math.sin(2*a)];
  });
  const glow = (x,y,r,color) => {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);
    g.addColorStop(1,color.slice(0,7)+'00');
    c.fillStyle=g;
    c.fillRect(x-r,y-r,r*2,r*2);
  };
  line(ring(5,5,4.48,Math.PI,tau),steel,.017);
  c.setLineDash([.012,.24]);
  line(ring(5,5,4.29,Math.PI,tau),ice,.061);
  c.setLineDash([]);
  for (const off of [-.09,.05,.12]) line(eight(3.77,2.87+off,1.21+off),steel,.016);
  line(eight(3.77,2.87,1.21),ice,.036);
  for(const {x,y,r} of BUMPERS) {
    glow(x,y,2.25*r,'#589efbb3');
    line(ring(x,y,r+.17),steel,.024);
    c.setLineDash([.02,.17]);
    line(ring(x,y,r+.28),ice,.045);
    c.setLineDash([]);
  }
  for (const {x,y,r} of TARGETS) {
    glow(x,y,r*2,'#ffc15db3');
    line(ring(x,y,r+.12),gold,.017);
  }
  // Circular dial with an engraved infinity loop at its centre.
  const cy=10.31;
  glow(5,cy,2.7,'#3674bdb0');
  for(const r of [1.61,1.75,1.83]) line(ring(5,cy,r),steel,.016);
  for(let i=0;i<60;i++) {
    const angle=tau*i/60;
    const p=r=>[5+r*Math.cos(angle),cy+r*Math.sin(angle)];
    line([p(i%5?1.49:1.39),p(1.56)],i%5?steel:ice,i%5?.02:.044);
  }
  line(eight(cy,1.10,.46),'#081427a8',.18);
  line(eight(cy,1.10,.46),ice,.115);
  line(eight(cy,1.10,.46),'#ffffff',.028);
  for(const s of [-1,1]) {
    for(let i=0;i<3;i++) {
      const x=5+s*(.46+i*.24);
      line([[x,6.9],[x+.23*s,7.14],[x+.47*s,6.9]],i===1?ice:steel,.046);
      const y=5.8-i*.55;
      line([[5+s*2.56,y],[5+s*2.28,y+.22],[5+s*2.03,y]],ice,.063);
    }
    const x=5+s*3.45;
    line([[x,7.86],[x,11.51],[5+s*3.03,12.55]],steel,.045);
    for(let i=0;i<3;i++) {
      const dx=1.72+i*.14;
      line([[5+s*dx,12],[5+s*(dx-.78),12.94],[5+s*.42,13.31+i*.06]],steel,.02);
    }
  }
  for(const {x,y,side,length} of FLIPPERS){
    const a=side<0?0:Math.PI;
    line(ring(x,y,length,a+side*.58,a-side*.47),steel,.022);
  }
  for (let i=0;i<6;i++) {
    const x=PLUNGER.x,y=13.14-i*.89;
    line([[x-.18,y],[x,y-.24],[x+.18,y]],i<3?gold:ice,.067);
  }
  for (const {points,r,kind} of RAILS) {
    line(points,'#000b2155',2*r+.19);
    if(kind==='rubber') { c.fillStyle='#255ca6'; c.fill(); }
  }
  const texture = new T.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}

// Parallel rings at the actual collision vertices avoid overshooting sharp
// bends in the guides. Both decorative bands use the same centre line.
function pipe(points, radius) {
  const g=new T.BufferGeometry(), position=[], index=[], count=12;
  for (let i=0;i<points.length;i++) {
    const [x,y]=points[i];
    const [x0,y0]=points[Math.max(0,i-1)], [x1,y1]=points[Math.min(points.length-1,i+1)];
    const angle=Math.atan2(y1-y0,x1-x0);
    for(let j=0;j<count;j++){
      const a=tau*j/count, u=radius*Math.cos(a);
      position.push(x+Math.sin(angle)*u,-y+Math.cos(angle)*u,radius*Math.sin(a));
      if(i>0){
        const k=i*count+j, l=i*count+(j+1)%count;
        index.push(k-count,l,k,k-count,l-count,l);
      }
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(position,3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function flipper(length,r,height) {
  const shape = new T.Shape();
  shape.absarc(0,0,r-.026,Math.PI/2,3*Math.PI/2,false);
  shape.absarc(length,0,r-.026,-Math.PI/2,Math.PI/2,false);
  return new T.ExtrudeGeometry(shape,{depth:height-.052,bevelSize:.026,bevelThickness:.026,bevelSegments:3,curveSegments:12});
}

function mesh(parent,geometry,material,x=0,y=0,z=0) {
  const m=new T.Mesh(geometry,material);
  m.position.set(x,-y,z);
  parent.add(m);
  return m;
}

const disc = (r,h) => new T.CylinderGeometry(r,r,h,48).rotateX(Math.PI/2);
const ring = (r,w) => new T.TorusGeometry(r,w,10,56);

// Bake stationary metalwork into a single indexed draw per finish.
// The moving crowns, targets and flippers keep independent transforms.
function combineFittings(field, materials) {
  for (const material of materials) {
    const positions=[], normals=[], indices=[];
    for (const part of [...field.children]) {
      if(part.material!==material) continue;
      part.updateMatrix();
      const g=part.geometry.applyMatrix4(part.matrix);
      const base=positions.length/3;
      if(g.index) {
        for(const index of g.index.array) indices.push(index+base);
      } else {
        for(let i=0;i<g.attributes.position.count;i++) indices.push(i+base);
      }
      positions.push(...g.attributes.position.array);
      normals.push(...g.attributes.normal.array);
      field.remove(part);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setIndex(indices);
    mesh(field,g,material);
  }
}

export class PinballBoard extends GlassStage {
  constructor() {
    super(W+1.06,H+1.52);
    this.angles=[-.21,-.60];
    this.uniforms.grid.value=-2;
    this.top=.68;
    const field = new T.Group();
    field.position.set(-W/2,H/2+.16,0);
    this.board.add(field);
    const metal = (r,g,b) => this.shader(chrome,{uniforms:{
      ...this.uniforms,finish:{value:new T.Vector3(r,g,b)}
    }});
    const silver=metal(.84,.94,1.12), blue=metal(.026,.29,.81), gold=metal(1.36,.87,.25);
    const lamp = color => new T.MeshBasicMaterial({color});
    const frost=lamp(0xdaf4ff), amber=lamp(0xffdf94);
    const deck = this.shader(light+`
      varying vec2 coord;
      uniform sampler2D paint;
      void main(){
        vec4 art=texture2D(paint,coord);
        float a=.76+.12*studio(at)+.12*day;
        vec3 base=mix(navy*1.58,vec3(.49,.57,.67),day);
        gl_FragColor=vec4(mix(base,art.rgb,art.a),a*(.32+art.a*.65));
      }`,{
        vertexShader:`varying vec2 coord; varying vec3 at;
        void main(){coord=uv;at=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);}`,
        uniforms:{ ...this.uniforms,paint:{value:engraving()} },
        transparent:true,depthWrite:false
      });
    mesh(field,new T.PlaneGeometry(W,H),deck,W/2,H/2,.004).renderOrder=-4;
    for (const {kind,points,r} of RAILS) {
      const sling=kind==='rubber', gate=kind==='gate';
      mesh(field,pipe(points,r),sling?blue:silver,0,0,.19);
      if(!gate) mesh(field,pipe(points,r*.46),sling?amber:blue,0,0,.18+r);
      if(kind==='outer'||kind==='return') mesh(field,pipe(points,.022),frost,0,0,.20+r*1.33);
      for (const [x,y] of [points[0],points.at(-1)]) {
        mesh(field,disc(r*1.02,.31),silver,x,y,.16);
        mesh(field,disc(r*.66,.025),gate?amber:blue,x,y,.325);
      }
    }
    this.bumpers=BUMPERS.map(({x,y,r})=>{
      mesh(field,disc(r,.21),blue,x,y,.135);
      mesh(field,ring(r*.92,.065),silver,x,y,.25);
      const crown = new T.Group();
      field.add(crown);
      crown.position.set(x,-y,.32);
      mesh(crown,disc(r*.88,.13),silver);
      mesh(crown,new T.SphereGeometry(r*.83,40,20),blue,0,0,.06).scale.z=.36;
      const bulb=lamp(0xffdc91);
      mesh(crown,ring(r*.74,.036),bulb,0,0,.145);
      mesh(crown,ring(r*.43,.027),silver,0,0,.21);
      mesh(crown,new T.OctahedronGeometry(r*.255),gold,0,0,.245).scale.z=.53;
      return {crown,bulb,flash:0};
    });
    for(const {x,y,r} of TARGETS) {
      mesh(field,disc(r,.037),blue,x,y,.028);
      mesh(field,ring(r,.035),gold,x,y,.055);
      mesh(field,ring(.73*r,.023),amber,x,y,.056);
      mesh(field,new T.OctahedronGeometry(.49*r),amber,x,y,.064).scale.z=.24;
    }
    combineFittings(field,[silver,blue,gold,frost,amber]);
    this.lights=TARGETS.map(({x,y,r})=>mesh(field,disc(r*.93,.025),amber,x,y,.107));
    this.paddles=FLIPPERS.map(({x,y,r,length})=>{
      const pivot = new T.Group();
      field.add(pivot);
      pivot.position.set(x,-y,.05);
      mesh(pivot,flipper(length,r,.25),silver);
      mesh(pivot,flipper(length,r*.74,.068),blue,0,0,.24);
      mesh(pivot,flipper(length,r*.28,.054),frost,0,0,.274);
      mesh(pivot,disc(r*.73,.08),gold,0,0,.30);
      mesh(pivot,disc(r*.39,.09),silver,0,0,.31);
      return pivot;
    });
    const {x,y}=PLUNGER;
    this.launcher=mesh(field,disc(.245,.21),gold,x,y+BALL+.105,.21);
    this.launcher.rotation.x=Math.PI/2;
    this.spring=new T.Group();
    field.add(this.spring);
    this.spring.position.set(x,-15.77,.20);
    for(let i=0;i<7;i++) {
      mesh(this.spring,ring(.139,.044),silver,0,-i*.16).rotation.x=Math.PI/2;
    }
    this.orb=mesh(field,new T.SphereGeometry(BALL,40,24),this.shader(marble));
    this.streak=mesh(field,new T.PlaneGeometry(1,.48).translate(-.5,0,0),this.shader(light+`
      void main(){
        float fade=pow(clamp(loc.x+1.,0.,1.),1.6);
        float glow=exp(-85.*loc.y*loc.y);
        gl_FragColor=vec4(mix(ice,snow,glow),.7*glow*fade);
      }`,{transparent:true,depthWrite:false}));
    this.shadow=mesh(field,new T.PlaneGeometry(1.6,1.6),this.shader(light+`
      void main(){
        float d=length(loc.xy);
        gl_FragColor=vec4(mix(deep,ice,smoothstep(.22,.31,d)),.86*exp(-5.6*d*d));
      }`,{transparent:true,depthWrite:false}));
    this.effects = Array.from({length:5},()=> {
      const material=new T.MeshBasicMaterial({color:0xffdb8a,transparent:true,depthWrite:false});
      const halo=mesh(field,ring(1,.035),material);
      halo.visible=false;
      return {halo,life:0};
    });
    this.effectIndex=0;
  }

  show(game,preview,events=[]) {
    this.game=game;
    this.preview=preview;
    for(const {type,index,x,y} of events) {
      if(type==='bumper') this.bumpers[index].flash=1;
      if(!reduced.matches && ['hit','bumper','target','rubber','bonus'].includes(type)) {
        const p=type==='bumper'?BUMPERS[index]:type==='target'?TARGETS[index]:{x,y};
        const effect=this.effects[this.effectIndex++ % this.effects.length];
        effect.halo.position.set(p.x,-p.y,.31);
        effect.halo.material.color.set(type==='hit'?0xc9eaff:0xffdb8a);
        effect.base=p.r ?? .18;
        effect.life=type==='bonus'?1.6:1;
      }
    }
    this.request();
  }

  animate(dt) {
    const g=this.game;
    if(!g) return false;
    let active=false;
    const x=g.ball.x, y=g.ball.y;
    this.orb.visible=this.shadow.visible=g.state!=='over';
    this.orb.position.set(x,-y,BALL+.01);
    this.shadow.position.set(x+.02,-y-.052,.062);
    const speed=Math.hypot(g.ball.vx,g.ball.vy);
    this.streak.visible=g.state==='live' && speed>6 && !reduced.matches;
    this.streak.position.set(x,-y,.09);
    this.streak.scale.x=speed*.051;
    this.streak.rotation.z=Math.atan2(-g.ball.vy,g.ball.vx);
    this.launcher.position.y=-(PLUNGER.y+BALL+.105+g.charge*PLUNGER.travel);
    this.spring.scale.y=1-g.charge*.71;
    this.paddles.forEach((p,i)=>p.rotation.z=-g.flippers[i].angle);
    this.lights.forEach((m,i)=>m.visible=g.lit[i]);
    for (const b of this.bumpers) {
      if(b.flash<=0) continue;
      b.flash=Math.max(0,b.flash-dt*5);
      b.crown.position.z=.32+(reduced.matches?0:.11*b.flash);
      b.bulb.color.set(b.flash>.18?0xffffff:0xffdc91);
      active=true;
    }
    for(const f of this.effects) {
      if(f.life<=0) continue;
      f.life=Math.max(0,f.life-dt*3);
      f.halo.visible=f.life>0;
      f.halo.material.opacity=Math.min(1,f.life);
      f.halo.scale.setScalar(f.base+1.06-Math.min(1,f.life));
      active=true;
    }
    return active;
  }
}
