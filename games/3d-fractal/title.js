import * as T from './vendor/three.module.min.js';
import { sky, sponge, crystal, uniforms, glow } from './ice.js';
import { flurry } from './sculptures.js';
import { Run } from './simulation.js';
import { Valley } from './valley.js';

export class Title {
  constructor() {
    const scene = (this.scene = new T.Scene());
    this.camera = new T.PerspectiveCamera(48, 1, 0.1, 360);
    this.valley = new Valley(new Run());
    scene.add(sky(), this.valley, flurry(2000));
    this.front = new T.Scene();
    this.eye = new T.PerspectiveCamera(38, 1, 0.015, 60);
    this.logo = new T.Mesh(sponge(2), crystal(true));
    this.front.add(this.logo);
    this.aura = glow(3.3, 'glacier', 0.24);
    this.aura.position.z = -0.86;
    this.front.add(this.aura);
    this.flashes = [
      [-0.5, 0.5, 0.5],
      [0.5, 0.5, -0.5],
      [0.5, -0.5, 0.5],
      [-0.17, 0.5, -0.17],
      [-0.5, -0.17, -0.5],
      [0.17, 0.17, 0.5],
    ].map((p) => {
      const dot = glow(0.55, 'snow', 1, true);
      dot.position.set(...p).multiplyScalar(1.01);
      this.logo.add(dot);
      return dot;
    });
    this.frame = 0;
  }

  resize(w, h, compact) {
    const aspect = w / h;
    this.w = w;
    this.h = h;
    this.center = compact ? 0.49 : aspect < 0.8 ? 0.239 : 0.21;
    this.fraction = compact ? 0.43 : Math.min(0.3, 0.55 * aspect);
    this.eye.aspect = aspect;
    const portrait = T.MathUtils.smoothstep(1.45-aspect,0,1);
    this.camera.aspect = aspect;
    this.camera.fov = 49+portrait*28;
    this.camera.position.set(0,2.95,2+portrait*9);
    this.camera.lookAt(0,2.1,-18);
    this.camera.updateProjectionMatrix();
    this.frame = 0;
  }
  draw(renderer, t, zoom = 0, drawWorld = null) {
    const day = uniforms.day.value,
      detail = uniforms.detail.value;
    const distance = 2.34 / this.fraction;
    const eyeZ = distance * (1 - zoom * zoom) - 0.8 * zoom;
    const aperture = this.h / (6 * Math.tan((19 * Math.PI) / 180) * Math.max(0.01, eyeZ - 0.5));
    if (aperture < Math.max(this.w, this.h)) {
      if (!this.frame || this.detail !== detail) {
        this.detail = detail;
        this.valley.update(new T.Vector3(), this.camera.aspect);
        this.valley.reflect(renderer,this.scene,this.camera,true);
        this.frame = 1;
      }
      renderer.clear();
      renderer.render(this.scene, this.camera);
    }
    // Once the logo is aligned, reveal the road only through the central
    // opening. Keep its side walls in front of the road until we clear them.
    if (drawWorld && zoom > 0.57) {
      const size = Math.ceil(aperture) + 4;
      const crop = size < Math.max(this.w, this.h);
      if (crop) {
        renderer.setScissor((this.w - size) / 2, (this.h - size) / 2, size, size);
        renderer.setScissorTest(true);
      }
      drawWorld();
      if (crop) renderer.setScissorTest(false);
    }
    if (zoom >= 1) return;
    const align = T.MathUtils.smoothstep(zoom, 0, 0.57);
    const offset = this.center + 0.006 * Math.sin(1.3 * t);
    const x = this.center > 0.4 ? 0.259 : 0.5;
    this.eye.setViewOffset(
      this.w,
      this.h,
      (0.5 - x) * this.w * (1 - align),
      (0.5 - offset) * this.h * (1 - align),
      this.w,
      this.h
    );
    this.eye.position.z = eyeZ;
    const yaw = 0.64 + t * 0.082;
    if (zoom === 0) this.turn = Math.round(yaw / (Math.PI * 0.5)) * Math.PI * 0.5;
    this.logo.rotation.set(
      (0.49 + Math.sin(0.43 * t) * 0.085) * (1 - align),
      T.MathUtils.lerp(yaw, this.turn || 0, align),
      0,
      'XYZ'
    );
    this.aura.material.opacity = (1 - align) * (0.27 - day * 0.15);
    this.flashes.forEach((f, i) => {
      f.material.opacity = (1 - align) * (0.08 + 0.89 * Math.max(0, Math.sin(t * 1.45 + i * 2.6)) ** 6);
    });
    renderer.clearDepth();
    renderer.render(this.front, this.eye);
  }
}
