import { MathUtils as M } from './vendor/three.module.min.js';

const drivingPitch = 0.41;

export class Controls {
  constructor(canvas, togglePause) {
    const $ = (id) => document.getElementById(id);
    this.keys = new Set();
    this.stick = $('stick');
    this.clear();
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && !e.repeat && this.active) {
        e.preventDefault();
        togglePause();
        return;
      }
      if (!this.active || e.metaKey || e.altKey || e.ctrlKey) return;
      if (
        ![
          'Space',
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
          'ShiftLeft',
          'ShiftRight',
        ].includes(e.code)
      )
        return;
      e.preventDefault();
      this.keys.add(e.code);
      if (e.code === 'Space' && !e.repeat) this.jump = true;
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    function bind(el, start, move, end) {
      let id;
      el.addEventListener('pointerdown', (e) => {
        if (id != null || e.button !== 0) return;
        e.preventDefault();
        el.setPointerCapture((id = e.pointerId));
        start(e);
      });
      el.addEventListener('pointermove', (e) => {
        if (id === e.pointerId) move(e);
      });
      el.addEventListener('lostpointercapture', (e) => {
        if (id === e.pointerId) {
          id = null;
          end();
        }
      });
    }
    const stick = (e) => {
      const r = this.stick.getBoundingClientRect();
      let x = (e.clientX - r.left - r.width / 2) / (0.31 * r.width);
      let y = (e.clientY - r.top - r.height / 2) / (0.31 * r.width);
      const l = Math.max(1, Math.hypot(x, y));
      this.setStick(x / l, -y / l);
    };
    bind(this.stick, stick, stick, () => this.setStick(0, 0));
    for (const id of ['jump', 'descend']) {
      const key = id === 'jump' ? 'Space' : 'ShiftLeft';
      bind(
        $(id),
        () => {
          this.keys.add(key);
          if (id === 'jump') this.jump = true;
        },
        () => {},
        () => this.keys.delete(key)
      );
    }
    let x, y;
    bind(
      canvas,
      (e) => {
        x = e.clientX;
        y = e.clientY;
        this.drag = true;
      },
      (e) => {
        if (!this.active) return;
        const speed = (this.sensitivity * 3.8) / Math.max(470, innerWidth);
        const dx = (e.clientX - x) * speed,
          dy = (e.clientY - y) * speed;
        x = e.clientX;
        y = e.clientY;
        if (this.fly) {
          this.yaw += dx;
          this.pitch = M.clamp(this.pitch - dy, -1.51, 1.51);
        } else {
          this.offset = M.clamp(this.offset + dx, -Math.PI, Math.PI);
          this.pitch = M.clamp(this.pitch + dy, 0.19, 1.19);
        }
      },
      () => {
        this.drag = false;
      }
    );
  }
  clear() {
    this.keys.clear();
    this.jump = this.drag = false;
    this.setStick(0, 0);
  }
  setStick(x, y) {
    this.x = x;
    this.y = y;
    this.stick.firstElementChild.style.transform = 'translate(' + x * 33 + 'px,' + -y * 33 + 'px)';
  }
  reset(fly) {
    this.clear();
    this.fly = fly;
    this.offset = this.yaw = 0;
    this.pitch = fly ? -0.14 : drivingPitch;
  }
  step(run, dt) {
    const held = (...keys) => keys.some((k) => this.keys.has(k));
    const f = this.y + held('ArrowUp', 'KeyW') - held('ArrowDown', 'KeyS');
    const h = this.x + held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA');
    if (!this.fly) {
      if (!this.drag && (f || h)) {
        this.offset = M.damp(this.offset, 0, 3, dt);
        this.pitch = M.damp(this.pitch, drivingPitch, 2, dt);
      }
      const dx = run.track(run.s + 9).x - run.track(run.s).x;
      const launch = run.world === 0 && !run.endless ? M.smoothstep(run.s, 0, 6) : 1;
      this.yaw = Math.atan2(dx, 9) * launch + this.offset;
    }
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw);
    if (this.fly) {
      const rise = Number(held('Space')) - held('ShiftLeft', 'ShiftRight');
      const spd = 16 / Math.max(1, Math.hypot(f, h, rise));
      const v = f * Math.cos(this.pitch);
      run.vs = M.damp(run.vs, spd * (c * v - s * h), 7, dt);
      run.vx = M.damp(run.vx, spd * (s * v + c * h), 7, dt);
      run.vy = M.damp(run.vy, spd * (rise + f * Math.sin(this.pitch)), 7, dt);
      run.s += run.vs * dt;
      run.x += run.vx * dt;
      run.y += run.vy * dt;
    } else {
      run.tick(dt, c * h + s * f, c * f - s * h, this.jump);
    }
    this.jump = false;
  }
}
