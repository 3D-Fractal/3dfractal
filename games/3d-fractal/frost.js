import * as T from './vendor/three.module.min.js';
import { common, geometry, uniforms } from './ice.js';
import { shoreSection } from './shore.js';
import { disposeGroup } from './sculptures.js';

// Facets share a material, but stay separate at each polished cut.
// Across a facet st.y measures its width and st.x runs along its length.
function facets() {
  const p = [], uv = [], kind = [], normals = [], indices = [];
  return {
    quad(a, b, c, d, u, v, face) {
      const i = p.length / 3;
      for (const point of [a, b, c, d]) p.push(point.x, point.y, point.z);
      const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
      for (let j=0; j<4; j++) normals.push(n.x,n.y,n.z);
      // Blend only along the sweep, never across the polished bevel.
      if (u>0) {
        const previous = i-8*4; // Eight four-vertex facets per ring.
        for (let k=0; k<3; k++) {
          const avg = (normals[(previous+3)*3+k]+normals[i*3+k])*.5;
          normals[(previous+3)*3+k]=normals[(previous+2)*3+k]=avg;
          normals[i*3+k]=normals[(i+1)*3+k]=avg;
        }
      }
      uv.push(u, 0, u, 1, v, 1, v, 0);
      kind.push(face, face, face, face);
      indices.push(i, i+1, i+2, i, i+2, i+3);
    },
    build() {
      return geometry(p, indices, { uv: [uv, 2], normal: [normals,3], facet: [kind, 1] });
    },
  };
}

// A pair of swept curves makes a rounded glass fin. Repeating this cut
// with a constant rotation and scale ratio traces a logarithmic spiral.
function blade(low) {
  const g = facets();
  let prev;
  const count = low ? 14 : 26;
  const curve = (a,b,c,d,t) => {
    const s = 1-t;
    return s*s*s*a+3*s*s*t*b+3*s*t*t*c+t*t*t*d;
  };
  for (let i = 0; i <= count; i++) {
    const u = i / count;
    const t = 1 - (1-u)**1.45;
    const point = (v,z) => {
      const tip = Math.sqrt(1-t*t);
      const x = curve(.21, -.94-.58*v, -1.16-.24*v, -.545, t) - v*.10*tip*t;
      const y = curve(-1.03-.075*v, -.96-.15*v, .22+.25*v, .89, t) + v*.41*tip*t;
      return new T.Vector3(x,y,z + .14*t*t + .08*v*t);
    };
    const rim = [
      point(0, -.026), point(0, .026), point(.032,.045),
      point(.968,.045), point(1,.026), point(1,-.026),
      point(.968,-.045), point(.032,-.045),
    ];
    if (prev) {
      for (let j = 0; j < 8; j++) {
        const next = (j+1)%8;
        g.quad(prev[j], prev[next], rim[next], rim[j], (i-1)/count,u,[1,2,0,2,3,2,0,2][j]);
      }
    }
    if (!i || i === count) {
      g.quad(rim[0], rim[1], rim[4], rim[5], 0, 1, 1);
      g.quad(rim[1], rim[2], rim[3], rim[4], 0, 1, 2);
      g.quad(rim[5], rim[6], rim[7], rim[0], 0, 1, 2);
    }
    prev = rim;
  }
  return g.build();
}

// A hexagonal ice prism with a second, chamfered ring around its tip.
function prism() {
  const g = facets();
  function row(h, r) {
    return Array.from({ length: 6 }, (_, i) => {
      const a = i * Math.PI/3 + .16;
      return new T.Vector3(Math.cos(a)*r, h, Math.sin(a)*r);
    });
  }
  const root = row(-.045,1), tip = row(.966,.70), cap = row(1,.55);
  for (let i = 0; i < 6; i++) {
    const j = (i+1)%6;
    g.quad(root[i],root[j],tip[j],tip[i],0,1,4);
    g.quad(tip[i],tip[j],cap[j],cap[i],0,1,2);
  }
  for (const end of [root,cap]) {
    g.quad(end[0],end[1],end[2],end[3],0,1,1);
    g.quad(end[3],end[4],end[5],end[0],0,1,1);
  }
  return g.build();
}

function iceMaterial() {
  const mat = new T.ShaderMaterial({
    uniforms, side: T.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: `
      attribute float facet;
      varying vec3 pos, N;
      varying vec2 st;
      varying float type, seed;
      void main() {
        mat4 m = modelMatrix * instanceMatrix;
        pos=(m * vec4(position,1.)).xyz;
        mat3 basis=mat3(m);
        N=basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));
        st=uv;
        type=facet;
        seed=fract(float(gl_InstanceID)*.381966);
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader: common + `
      varying vec3 pos, N;
      varying vec2 st;
      varying float type, seed;
      void main() {
        vec3 v=pos-cameraPosition;
        float distanceToEye=length(v);
        v=normalize(v);
        vec3 n=type<3.5 ? normalize(N) : normalize(cross(dFdx(pos),dFdy(pos)));
        if(dot(n,v)>0.) n=-n;
        vec3 r=reflect(v,n);
        float edge=min(st.y,1.-st.y);
        float aa=max(.0005,.85*fwidth(st.y));
        float cut=1.-smoothstep(.001,.006+aa,edge);
        float end=1.-smoothstep(.002,.006+.6*fwidth(st.x),1.-st.x);
        float rim=max(cut,end);
        float fres=pow(max(0.,1.-abs(dot(n,v))),2.);
        float ribbon=dot(r,vec3(.64,.5,.36))+seed*.23+st.x*.22;
        float sheen=.5+.5*cos(14.*ribbon+st.y*1.4);
        float bright=pow(sheen,7.);
        float strip=exp(-18.*abs(.28-ribbon))+.8*exp(-32.*abs(-.32-ribbon));
        float grain=noise(st*vec2(132.,53.)+seed*220.);
        float crack=abs(fract(st.x*2.1+st.y*.3+grain*.048+seed)-.5);
        float internal=exp(-140.*crack)*.08+.025*grain;
        float glint=pow(max(0.,1.-abs(st.x-.32-.41*seed)),22.);
        vec3 silver=mix(mist,snow,sheen);
        vec3 base=mix(blueGlass,steel,.02+.4*sheen+.06*day);
        vec3 tint=mix(navy,base,.72+.16*day);
        vec3 spec=lightField(r)*.26 + silver*(.16*bright+.49*strip+.33*fres+internal+.41*glint*sheen);
        vec3 color=tint+spec;
        float alpha=.36+.24*sheen+.25*fres+.15*strip;
        if(type>3.5) {
          float bands=pow(abs(cos(st.y*6.283+seed+st.x*2.)),6.);
          color+=mist*(.02+.15*bands);
          color+=silver*.52*smoothstep(.73,.95,st.x)*sheen;
          alpha+=.13;
          float scatter=exp(-17.*abs(st.x-.24-st.y*.077-seed*.42));
          color+=pearl*scatter*(.21+.58*sheen);
          rim*=.76;
        } else if(type>.5) {
          float gleam=.5+.5*cos(10.*st.y+3.*ribbon+st.x*8.);
          color=mix(base,pearl,.08+.56*gleam)+spec*.54;
          alpha=.88;
          if(type>1.5 && type<2.5) color+=mist*.21;
        }
        color=mix(color,snow*(.84+.42*sheen),rim);
        alpha=max(alpha,rim);
        float upper=smoothstep(.40,.78,n.y);
        float powder=upper*smoothstep(.4,.97,type>2.5?1.:grain);
        if(type>3.5) powder*=smoothstep(.55,.79,st.y+grain*.35);
        color=mix(color,mix(mist,snow,.48+.51*grain),powder);
        if(type<.5){
          float cap=smoothstep(.21,.87,st.x);
          powder=max(powder,cap*smoothstep(.57+.08*grain,.91,st.y));
          color=mix(color,mix(mist,vec3(1.),st.y*.8+.23*grain),powder);
        }
        alpha=mix(alpha,1.,powder);
        float speck=pow(grain,27.);
        color+=pearl*(speck*1.2+.085*exp(-edge*13.));
        vec3 fog=mix(mix(blueGlass,mist,.36),canvas,day);
        color=mix(color,fog,smoothstep(38.,119.,distanceToEye)*.86);
        alpha*=smoothstep(.6,3.,distanceToEye)*(1.-smoothstep(100.,158.,distanceToEye));
        gl_FragColor=vec4(color,alpha);
      }`,
  });
  mat.forceSinglePass = true;
  return mat;
}

function instance(position, rotation, scale) {
  return new T.Matrix4().compose(position, rotation, scale);
}
const up = new T.Vector3(0,1,0);
function whorl(low) {
  const matrices = [];
  for (let i = low ? 25 : 39; i >= 0; i--) {
    const t = i*.31;
    const k = Math.exp(-.325*t);
    const rotation = new T.Quaternion().setFromEuler(new T.Euler(.08, -.12, -t));
    matrices.push(instance(new T.Vector3(0,0,-.62*(1-k)), rotation, new T.Vector3(k,k,k)));
  }
  return matrices;
}

function frostTree(low) {
  const matrices = [];
  function grow(origin,rotation,h,r,depth) {
    const axis = up.clone().applyQuaternion(rotation);
    matrices.push(instance(origin, rotation, new T.Vector3(r,h,r)));
    if (!depth) return;
    const trunk = h===1;
    const levels = trunk ? [.25,.57,.82] : [.48,.83];
    levels.forEach((level, i) => {
      const branch = origin.clone().addScaledVector(axis,h*level);
      for (const sign of [-1,1]) {
        const tilt = new T.Euler(sign*(.11+.14*(i%2)),.15*i,sign*(.92+.075*i));
        const child = rotation.clone().multiply(new T.Quaternion().setFromEuler(tilt));
        const length = trunk ? (sign>0 ? [.46,.65,.34] : [.29,.45,.31])[i] : [.35,.21][i];
        const next = trunk && (sign<0 || i===2) ? 0 : depth-1;
        grow(branch,child,h*length,r*(trunk ? [.4,.48,.32][i] : [.52,.38][i]),next);
      }
    });
  }
  grow(new T.Vector3(),new T.Quaternion(),1,.078,low ? 2 : 3);
  return matrices;
}

// Only four models are needed, even after many kilometres of travel.
// Each visible section owns its instance buffer and shares the cut glass.
const templates = new Map();
export function iceSculpture(tree, low) {
  const key = Number(tree)*2 + Number(low);
  if (!templates.has(key)) {
    const form = tree ? prism() : blade(low);
    form.userData.shared = true;
    templates.set(key,{ form, matrices: tree ? frostTree(low) : whorl(low) });
  }
  const { form, matrices } = templates.get(key);
  const mesh = new T.InstancedMesh(form, iceMaterial(), matrices.length);
  matrices.forEach((matrix, i) => mesh.setMatrixAt(i,matrix));
  return mesh;
}

function winterSection(run, index, low, narrow) {
  const s = index * 48;
  const group = shoreSection(run,s,narrow ? 5.6 : 0);
  const drift = index ? Math.sin(index*1.96) : 0;
  function place(tree,z,dx,size,angle) {
    const shape = iceSculpture(tree,low);
    const x = run.track(s + z - run.offset).x;
    if (narrow) {
      dx *= tree ? .52 : .64;
      size *= tree ? .72 : .8;
    }
    shape.position.set(x + dx, tree ? .23 : size*.995, -z);
    shape.scale.set(size*(tree ? 1 : 1.34),size,size);
    shape.rotation.set(.025,drift*.4,angle);
    group.add(shape);
  }
  place(false,22,-15.7-drift,index ? 4.65+drift*1.5 : 7.25,.02);
  place(true,28,21+drift,index ? 9-drift*3 : 18.6,.36+drift*.22);
  place(false,38,-15.1,3.7,.1);
  if (!low) place(true,42,18,5,.19);
  return group;
}

export class Winter extends T.Group {
  constructor(run) {
    super();
    this.run = run;
    this.parts = new Map();
  }
  update(origin, narrow) {
    const r = this.run;
    const center = Math.floor((r.s+r.offset)/48);
    const low = uniforms.detail.value < .55;
    const radius = low ? 2 : 3;
    for (const [id,group] of this.parts) {
      if (Math.abs(id-center)>radius || this.low!==low || this.narrow!==narrow) {
        this.remove(group);
        disposeGroup(group);
        this.parts.delete(id);
      }
    }
    this.low = low;
    this.narrow = narrow;
    for (let i=center-radius; i<=center+radius; i++) {
      if (!this.parts.has(i)) {
        const section = winterSection(r,i,low,narrow);
        this.add(section);
        this.parts.set(i,section);
      }
      this.parts.get(i).position.set(0,0,r.offset-i*48).sub(origin);
    }
  }
}
