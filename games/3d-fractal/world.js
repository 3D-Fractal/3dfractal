import * as T from './vendor/three.module.min.js';
import { uniforms, sky, random } from './ice.js';
import { menger, flurry, disposeGroup } from './sculptures.js';
import { Course, turn } from './course.js';
import { Landscape, glassTower } from './landscape.js';
import { Valley } from './valley.js';
import { iceSculpture } from './frost.js';
import { TrackSign } from './signs.js';

export class World {
  constructor(run) {
    this.run = run;
    this.camera = new T.PerspectiveCamera(60, 1, 0.07, 480);
    this.scene = new T.Scene();
    this.terrain = run.world === 0 ? new Valley(run) : new Landscape(run);
    const mark = new T.TextureLoader().load('../../icons/wordmark.svg', () => this.terrain.invalidate?.());
    this.sign = new TrackSign(run, mark);
    this.scene.add(sky(), this.terrain, this.sign, flurry(1900));
    this.islands = new Map();
    this.origin = new T.Vector3();
    this.params = {
      ...uniforms,
      backdrop: { value: null },
      ball: { value: new T.Vector3() },
    };
    this.course = new Course(run, this.params);
    uniforms.realm.value = run.world;
  }

  // In flight the camera can leave the course in any direction. Keep only
  // the neighbouring cells, with a stable seed for the return journey.
  flightScenery(t) {
    const { camera, origin } = this;
    const size = 80;
    const cell = camera.position.clone().add(origin).divideScalar(size).round();
    for (const [id, obj] of this.islands) {
      if (obj.userData.cell.distanceToSquared(cell) > 3) {
        this.scene.remove(obj);
        disposeGroup(obj);
        this.islands.delete(id);
      }
    }
    for (let i = cell.x - 1; i <= cell.x + 1; i++) {
      for (let j = cell.y - 1; j <= cell.y + 1; j++) {
        if (!i && !j) continue;
        for (let k = cell.z - 1; k <= cell.z + 1; k++) {
          const id = [i, j, k].join(',');
          if (!this.islands.has(id)) {
            const rand = random(i * 31199 + j * 1319 + k * 701);
            const obj = this.run.world === 0 ? iceSculpture(rand() < .5,true)
              : rand() < 0.75 ? glassTower(15, i < 0 ? -1 : 1) : menger(2);
            obj.userData.cell = new T.Vector3(i, j, k);
            obj.userData.anchor = obj.userData.cell.clone().multiplyScalar(size);
            obj.userData.anchor.add(new T.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(30));
            if (this.run.world === 0) obj.scale.setScalar(5+10*rand());
            else if (obj.isMesh && !obj.isInstancedMesh) obj.scale.setScalar(12 + 34 * rand());
            obj.rotation.set(rand(), rand(), rand());
            this.islands.set(id, obj);
            this.scene.add(obj);
          }
          const obj = this.islands.get(id);
          obj.position.copy(obj.userData.anchor).sub(origin);
          obj.rotation.y = t * 0.04 + i + j;
        }
      }
    }
  }

  render(renderer, t, dt, view, exit = 0) {
    const { camera, run: r } = this;
    const { aspect, fly, yaw } = view;
    const pitch = !fly && r.world === 4 ? Math.max(.56, view.pitch) : view.pitch;
    const tr = r.track(r.s);
    const a = tr.angle,
      forward = new T.Vector3(Math.sin(yaw), 0, -Math.cos(yaw));
    const winter = r.world === 0;
    const portrait = T.MathUtils.smoothstep(1.4-aspect, 0, 1);
    const motion = T.MathUtils.smoothstep(Math.abs(r.vs), 1, 10);
    camera.fov = winter ? 50 + portrait * 26 + 6 * motion : aspect < 0.82 ? 84 : 69;
    camera.aspect = aspect;
    camera.up.set(0, 1, 0);
    if (fly) {
      camera.position.set(r.x, r.y, -r.s);
      this.origin.copy(camera.position).divideScalar(200).round().multiplyScalar(200);
      camera.position.sub(this.origin);
      this.course.scene.position.copy(this.origin).negate();
      this.flightScenery(t);
      forward.multiplyScalar(Math.cos(pitch)).y = Math.sin(pitch);
      camera.lookAt(camera.position.clone().add(forward));
    } else {
      const dy = Math.max(0, r.y - tr.y - 0.55);
      const target = new T.Vector3(r.x, tr.y + 0.64 + dy * 0.33, -r.s);
      // Pull the camera closer when orbiting across the edge of the road.
      const d = (aspect < 0.82 ? 8.3 : 7.1) - 2.3 * Math.abs(Math.sin(view.offset || 0));
      camera.position.copy(target).addScaledVector(forward, -d * Math.cos(pitch));
      camera.position.y += d * Math.sin(pitch) + 0.38;
      target.addScaledVector(forward, 4.6);
      target.y += 1.1 + 0.35 * (r.track(r.s + 6).y - tr.y);
      if (winter) {
        // Low at rest to see the reflections. Rise smoothly at speed so
        // the approach to a jump stays visible beyond the marble.
        const lift = (pitch-.41) * .88;
        const distance = 6.05 + 1.1*motion + .75*portrait;
        camera.position.set(r.x,tr.y+2.17+1.49*motion+.95*portrait+dy*.52,-r.s);
        camera.position.addScaledVector(forward,-distance*Math.cos(lift));
        camera.position.y += distance * Math.sin(lift);
        target.copy(camera.position).addScaledVector(forward,12);
        target.y -= 12 * (.027+.135*motion+.11*portrait+Math.tan(lift)*.65);
      }
      if (exit) {
        const goal = r.track(r.length);
        camera.position.lerp(new T.Vector3(goal.x, goal.y + 1.85, -r.length - 3), exit);
        target.lerp(new T.Vector3(goal.x, goal.y + 1.85, -r.length - 10), exit);
        camera.fov -= exit * 29;
      }
      camera.lookAt(target);
      turn(camera.position, a);
      camera.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), a));
    }
    camera.updateProjectionMatrix();
    this.terrain.update(this.origin,aspect);
    this.sign.update(this.origin);
    this.course.update(t, dt, fly, exit);
    if (winter) this.terrain.reflect(renderer,this.scene,camera);
    renderer.clear();
    renderer.render(this.scene, camera);
    const { width, height } = renderer.domElement;
    if (this.reflection?.image.width !== width || this.reflection.image.height !== height) {
      this.reflection?.dispose();
      this.reflection = new T.FramebufferTexture(width, height);
      this.params.backdrop.value = this.reflection;
    }
    renderer.copyFramebufferToTexture(this.reflection);
    renderer.render(this.course.scene, camera);
  }
  dispose() {
    this.sign.dispose();
    this.terrain.dispose?.();
    this.reflection?.dispose();
    disposeGroup(this.scene);
    this.course.dispose();
  }
}
