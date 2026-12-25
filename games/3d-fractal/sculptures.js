import * as T from './vendor/three.module.min.js';
import { common, uniforms, geometry, sponge, crystal, random, glow } from './ice.js';

const box = sponge(0),
  small = sponge(1),
  large = sponge(2);
const glass = crystal();
export const menger = (depth = 2) => new T.Mesh([box, small, large][depth], glass);
function batch(g, material, transforms) {
  const mesh = new T.InstancedMesh(g, material, transforms.length);
  const helper = new T.Object3D();
  transforms.forEach(([x, y, z, w, h = w, d = w, rx = 0, ry = 0, rz = 0], i) => {
    helper.position.set(x, y, z);
    helper.rotation.set(rx, ry, rz);
    helper.scale.set(w, h, d);
    helper.updateMatrix();
    mesh.setMatrixAt(i, helper.matrix);
  });
  return mesh;
}

export function flurry(count, seed = 3) {
  const r = random(seed),
    p = [];
  for (let i = 0; i < count; i++) p.push(r() * 100 - 50, r() * 70 - 35, r() * 100 - 50);
  const cloud = new T.Points(
    geometry(p),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms,
      vertexShader: `
      uniform float clock;
      varying float lum;
      void main(){
        vec3 size=vec3(100,70,100);
        vec3 delta=position+vec3(.36,.55,.025)*clock;
        vec3 p=mod(delta-cameraPosition+.5*size,size)-.5*size;
        gl_Position=projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.);
        gl_PointSize=clamp(60./length(p),1.5,10.);
        lum=(.54+.43*sin(clock+position.x*37.))*(1.-smoothstep(30.,50.,length(p)));
      }`,
      fragmentShader: `
      uniform vec3 pearl;
      varying float lum;
      void main(){
        gl_FragColor=vec4(pearl,lum*(1.-smoothstep(.04,.49,length(gl_PointCoord-.5))));
      }`,
    })
  );
  cloud.frustumCulled = false;
  return cloud;
}

export function portal() {
  const group = new T.Group();
  const gold = new T.MeshBasicMaterial({ color: 0xffdf98 });
  group.add(new T.Mesh(new T.TorusGeometry(2.6, 0.087, 10, 96), gold));
  group.add(new T.Mesh(new T.TorusGeometry(2.82, 0.018, 6, 96), gold));
  const arch = [];
  for (let i = 0; i < 64; i++) {
    const a = (i * Math.PI) / 32,
      r = 3 + 0.09 * Math.sin(8 * a);
    arch.push([r * Math.cos(a), r * Math.sin(a), 0, 0.18, 0.18, 0.18, 0.34, i, a]);
  }
  group.add(batch(box, gold, arch));
  const gate = new T.Mesh(
    new T.CircleGeometry(3.7, 96),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 v; void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:
        common +
        `
    varying vec2 v;
    void main(){
      float r=length(v),phi=atan(v.y,v.x);
      float vortex=sin(phi*6.+log(.02+r)*23.-clock*3.);
      float l=.64*exp(-abs(r-2.6)*4.)+(.12+.09*vortex)*(1.-smoothstep(2.4,2.6,r));
      gl_FragColor=vec4(1.,.62,.19,l);
    }`,
    })
  );
  group.add(gate);
  for (let i = 0; i < 8; i++) {
    const spark = glow(2, 0xffb22c, 0.88, true);
    spark.position.set(2.6 * Math.cos((i * Math.PI) / 4), 2.6 * Math.sin((i * Math.PI) / 4), 0.15);
    group.add(spark);
  }
  return group;
}

export function disposeGroup(root) {
  // Instanced meshes have private GPU buffers even when geometry is shared.
  root.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry && !o.isSprite && !o.geometry.userData.shared && ![box, small, large].includes(o.geometry))
      o.geometry.dispose();
    if (o.material && o.material !== glass) o.material.dispose();
  });
}
