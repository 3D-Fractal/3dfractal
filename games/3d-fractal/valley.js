import * as T from './vendor/three.module.min.js';
import { common, uniforms } from './ice.js';
import { Winter } from './frost.js';
import { mountains } from './mountains.js';

// The reflection only needs the scenery. The course and the marble are
// drawn in a later pass and use the result for their own glass surfaces.
function lakeMaterial(texture) {
  return new T.ShaderMaterial({
    uniforms: { ...uniforms, mirror: { value: texture } },
    vertexShader: `
      varying vec4 clip;
      varying vec3 pos;
      void main(){
        pos=(modelMatrix*vec4(position,1.)).xyz;
        clip=projectionMatrix*viewMatrix*vec4(pos,1.);
        gl_Position=clip;
      }`,
    fragmentShader: common + `
      uniform sampler2D mirror;
      varying vec4 clip;
      varying vec3 pos;
      void main(){
        vec2 uv=clip.xy/clip.w*.5+.5;
        vec2 p=pos.xz*vec2(1.,13.);
        float wave=noise(p*.42+noise(p*.097)*2.)-.5;
        float n=noise(p*1.42)-.5;
        float r=(wave+n*.3)*.004;
        vec2 reflected=vec2(uv.x,1.-uv.y)+vec2(r*.32,r);
        vec2 blur=vec2(.00025,.011+.023*abs(n));
        vec3 c=texture2D(mirror,reflected).rgb*.4;
        c+=.21*(texture2D(mirror,reflected+blur).rgb+texture2D(mirror,reflected-blur).rgb);
        c+=.09*(texture2D(mirror,reflected+2.*blur).rgb+texture2D(mirror,reflected-2.*blur).rgb);
        float grazing=1.-abs(normalize(pos-cameraPosition).y);
        vec3 floorColor=mix(mix(night,blueGlass,.16),mix(pearl,steel,.58),day);
        c=mix(floorColor,c,.24+.46*grazing);
        c*=mix(vec3(.78,.87,1.12),vec3(.94,.96,.99),day);
        c+=snow*pow(smoothstep(.42,.93,c.b),4.)*(.21-.15*day);
        c+=mist*max(0.,wave+n)*.055;
        c=mix(c,mix(mist,canvas,day),pow(grazing,68.));
        gl_FragColor=vec4(c,1.);
      }`,
  });
}

export class Valley extends T.Group {
  constructor(run) {
    super();
    this.shore = new Winter(run);
    this.peaks = mountains();
    this.mirror = new T.PerspectiveCamera();
    this.target = new T.WebGLRenderTarget(1,1);
    this.lake = new T.Mesh(new T.PlaneGeometry(800,800), lakeMaterial(this.target.texture));
    this.lake.rotation.x = -Math.PI / 2;
    this.add(this.shore, this.lake, this.peaks);
  }
  update(origin, aspect) {
    this.shore.update(origin,aspect < .82);
    this.lake.position.y = -.48 - origin.y;
  }
  invalidate() {
    this.view = null;
  }
  reflect(renderer,scene,camera,force = false) {
    const {lake,mirror,target} = this;
    this.peaks.position.set(camera.position.x,0,camera.position.z);
    lake.position.x = camera.position.x;
    lake.position.z = camera.position.z;
    lake.visible = camera.position.y > lake.position.y;
    if (!lake.visible) return;
    const {width,height} = renderer.domElement;
    const pixels = uniforms.detail.value > .65 ? 380000 : 96000;
    const scale = Math.min(.68,Math.sqrt(pixels/(width*height)));
    const w = Math.max(1, Math.round(width*scale)), h = Math.max(1, Math.round(height*scale));
    camera.updateMatrixWorld();
    // Reuse still water while the marble is at rest. Update immediately
    // on a camera move, resize, theme switch or WebGL context restore.
    if (!force && this.day === uniforms.day.value && target.width === w && target.height === h &&
        this.view?.equals(camera.matrixWorld) && mirror.projectionMatrix.equals(camera.projectionMatrix)
        && this.lakeY === lake.position.y && this.detail === uniforms.detail.value) return;
    this.view ??= new T.Matrix4();
    this.view.copy(camera.matrixWorld);
    this.day = uniforms.day.value;
    this.detail = uniforms.detail.value;
    this.lakeY = lake.position.y;
    target.setSize(w,h);
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    mirror.position.copy(camera.position);
    mirror.position.y = 2*lake.position.y - camera.position.y;
    const q = camera.quaternion;
    mirror.quaternion.set(-q.x,q.y,-q.z,q.w);
    lake.visible = false;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene,mirror);
    renderer.setRenderTarget(null);
    lake.visible = true;
  }
  dispose() {
    this.target.dispose();
  }
}
