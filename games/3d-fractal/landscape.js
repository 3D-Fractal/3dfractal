import * as T from './vendor/three.module.min.js';
import { common, uniforms, random } from './ice.js';

// Local frame at an absolute distance, including the bank of the last world.
export function glassFrame(run, absoluteS) {
  const s = absoluteS - run.offset;
  const { x, y, angle } = run.track(s);
  return new T.Matrix4().makeRotationZ(angle).multiply(new T.Matrix4().makeTranslation(x, y, -s));
}

// The broad faces transmit the layers behind them. The narrow faces and
// polished bevels reflect the sky, with an extra strip of silver at each cut.
function material() {
  return new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 pos, N;
      varying vec2 st, extent;
      varying float seed;
      void main(){
        mat4 m = modelMatrix * instanceMatrix;
        pos = (m * vec4(position,1.)).xyz;
        N = normalize(mat3(m)*normal);
        st = uv;
        vec3 size = vec3(length(m[0].xyz),length(m[1].xyz),length(m[2].xyz));
        extent = abs(normal.y)>.5 ? size.xz : abs(normal.x)>.5 ? size.zy : size.xy;
        seed = fract(float(gl_InstanceID) * .618);
        gl_Position = projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader: common + `
      varying vec3 pos, N;
      varying vec2 st, extent;
      varying float seed;
      void main(){
        vec3 v=normalize(pos-cameraPosition);
        vec3 n=normalize(N);
        vec3 r=reflect(v,n);
        float dist=length(pos-cameraPosition);
        vec2 gaps=min(st,1.-st)*extent;
        float edge=min(gaps.x,gaps.y);
        float aa=max(.002,.61*fwidth(edge));
        float bevel=1.-smoothstep(.018,.056+aa,edge);
        float line=1.-smoothstep(.001,.012+aa,abs(edge-.108));
        float side=1.-smoothstep(.45,.55,min(extent.x,extent.y));
        float fres=pow(max(.0,1.-abs(dot(v,n))),3.);
        float a=dot(r,vec3(.79,.46,.24))+.024*sin(clock*.23);
        float ribbon=dot(r,vec3(.38,-.7,.26));
        float sheen=pow(.5+.5*cos(16.*a),13.);
        float glint=smoothstep(.43,.464,a)*(1.-smoothstep(.464,.69,a));
        float tint=.5+.5*sin(5.*a+seed*1.7);
        float strip=exp(-abs(ribbon-.06)*23.)+exp(-abs(ribbon+.34)*45.);
        vec3 hue=realm==1.?mix(blueGlass,navy,.3):blueGlass;
        vec3 reflection=mix(glacier,pearl,.64);
        if(realm==2.){
          hue=vec3(.68,.32,.07);
          reflection=vec3(1.,.82,.52);
        }
        if(realm==4.) hue=mix(hue,glassTint(),.55);
        vec3 face=mix(hue,reflection,.09+.31*tint*tint);
        vec3 shine=lightField(r);
        vec3 c=mix(navy,face,.68+.21*day)+shine*.29;
        c+=reflection*(.21*sheen+.52*glint+.25*fres+.28*strip);
        float gloss=.48+.46*cos(15.*a+seed*3.);
        float sparkle=pow(.5+.5*cos(32.*a+seed),24.);
        float prism=cos(edge*52.+7.*a)*.5+.5;
        vec3 cut=mix(hue*.76,reflection,.08+gloss*.46+.51*prism)+shine*.56;
        c=mix(c,cut,side);
        c=mix(c,c*(.56+.42*gloss),day*.74);
        c+=reflection*.18*exp(-edge*4.)+.27*pearl*line;
        vec3 foil=mix(mix(steel,hue,day*.76),snow,.09+gloss);
        c=mix(c,foil+.55*shine+.54*sparkle,bevel);
        c+=snow*sparkle*.42*exp(-edge*4.);
        float alpha=.34+.14*day+.16*tint+.25*fres+.25*sheen+.19*glint+.14*strip;
        alpha=mix(alpha,.94,side);
        alpha=mix(alpha,1.,bevel);
        alpha*=(1.-smoothstep(58.,132.,dist))*smoothstep(1.,4.,dist);
        gl_FragColor=vec4(haze(c,dist*.58,v),alpha);
      }`,
  });
}

function pose(parent,x,y,z,rx=0,ry=0,rz=0) {
  const matrix = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz));
  return matrix.setPosition(x,y,z).premultiply(parent);
}

// Each smaller flight follows the turn of the plate below it. A reduced
// copy of the entire flight sprouts at two corners of the lowest plate.
function cascade(add, parent, width, hand, depth, count = 16) {
  for (let i = count-1; i>=0; i--) {
    const r = width * .938**i;
    const angle = hand * i * .21;
    const y = 2.45 * (width - r);
    const frame = pose(parent, hand*(width-r)*.46, y, 0, 0, angle, 0);
    add(frame,r,r*.035,r);
  }
  if(depth>0) {
    for (const dir of [-1,1]) {
      cascade(add,pose(parent,hand*width*.91,width*.12,dir*width*.53,0,.32*dir,0),
              width*.48,-hand,depth-1, 9);
    }
  }
}

function frame(add, matrix, size) {
  const w = size*.185;
  for (const side of [-1,1]) {
    add(pose(matrix,0,side*(size-w/2),0),size*2,w,.38);
    add(pose(matrix,side*(size-w/2),0,0),w,2*(size-w),.38);
  }
}

// A floating sculpture reuses the same geometry for the lakeshore and
// the islands that are visible outside of the course in exploration.
function panes(geometry, glass, build) {
  const items = [];
  build((m, w, h, d) => items.push(m.clone().scale(new T.Vector3(w, h, d))));
  const mesh = new T.InstancedMesh(geometry, glass, items.length);
  items.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  return mesh;
}

export function glassTower(size, hand) {
  return panes(new T.BoxGeometry(), material(), add =>
    cascade(add, new T.Matrix4(), size, hand, 2)
  );
}

// Four smaller copies sit at the corners of each square. The centre is
// open all the way through, including on the tight bends of the labyrinth.
function corners(add, parent, size, depth) {
  frame(add, parent, size);
  if (depth === 0) return;
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      const d = size * 1.34;
      corners(add, pose(parent, x*d, y*d, -.65), size/3, depth-1);
    }
  }
}

function populate(run, s, low, add) {
  const { world } = run;
  const hand = s % 96 ? 1 : -1;
  const rand = random(s+31);
  const at = offset => glassFrame(run, s+offset);
  const levels = low ? 1 : 2;
  for (const sign of [-1,1]) {
    const root = at(sign<0 ? 12 : 20);
    const width = 10 + rand()*2.5;
    const bank = sign*(16.6 + rand()*2);
    const height = -11 - rand()*2;
    if (world === 1) {
      // Suspended from above, fanning out towards the abyss.
      cascade(add, pose(root,bank,16,0, Math.PI,sign*.32,-sign*.14),width,sign,levels);
      cascade(add, pose(at(38),bank*1.4,-24,0),width*1.4,sign,levels);
    } else if (world === 2 || world === 4) {
      const tilt = world === 2 ? Math.PI*.41 : Math.PI*.27;
      cascade(add, pose(root,bank,2,0, .24,0,-sign*tilt),width,sign,levels);
      cascade(add, pose(at(38),bank*1.4,-13,0,0,sign*.27,.16*hand),width,-sign,levels);
    } else if (world !== 3) {
      cascade(add, pose(root,bank,height,0,.06*hand,sign*.23,sign*.05),width,sign,levels);
      const tower = pose(at(35),sign*(42+rand()*6),-13,0,.10*hand,.36,-sign*.24);
      cascade(add,tower,13,sign,levels-1);
    }
  }
  if (world === 3) {
    for (let j=2; j>=0; j--) {
      const m = pose(at(8+16*j),0,1.8,0,0,0,hand*.06*j);
      corners(add,m,11.8,levels);
    }
    return;
  }
  const count = [7,4,10,0,8][world];
  const twist = [.18,.07,.27,0,.22][world];
  const base = world === 1 ? Math.PI/4 : -.34;
  for (let j=count-1; j>=0; j--) {
    const angle = hand*(twist*j+base);
    const m = pose(at(26+j*17/count),0,1.8,0,0,0,angle);
    frame(add,m,15.8 * .61**(j/(count-1)));
  }
}

export class Landscape extends T.Group {
  constructor(run) {
    super();
    this.run = run;
    this.plate = new T.BoxGeometry();
    this.glass = material();
    this.groups = new Map();
  }

  build(index, low) {
    const run = this.run;
    const s = index * 48;
    const mesh = panes(this.plate, this.glass, add => {
      populate(run, s, low, (matrix, w, h, d) => {
        // Store all transforms in the local frame of the 48 m section.
        matrix.elements[14] += s - run.offset;
        add(matrix, w, h, d);
      });
    });
    this.add(mesh);
    this.groups.set(index, mesh);
    return mesh;
  }

  update(origin) {
    const run = this.run;
    const low = uniforms.detail.value < .55;
    const center = Math.floor((run.offset + run.s) / 48);
    const radius = low ? 2 : 3;
    for (const [i, mesh] of this.groups) {
      if (this.low !== low || Math.abs(i-center) > radius) {
        this.remove(mesh);
        mesh.dispose();
        this.groups.delete(i);
      }
    }
    this.low = low;
    for (let i=center-radius; i<=center+radius; i++) {
      const mesh = this.groups.get(i) || this.build(i, low);
      mesh.position.set(0, 0, run.offset - i*48).sub(origin);
    }
  }
}
