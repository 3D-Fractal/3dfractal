import { GlassStage, T, addInstance, instances, cutBox, light } from '../shared/glass.js';
import { $, reduced } from '../shared/interface.js';

const colours = [null, new T.Color(.025,.156,.62), new T.Color(.24,.535,.89),
  new T.Color(.791,.849,.96), new T.Color(.97,.61,.24)];
const crystal = light + `
  varying vec3 tint;
  void main(){
    vec3 v=normalize(cameraPosition-at), n=normalize(norm);
    vec3 r=reflect(-v,n);
    vec3 p=loc/.486;
    vec3 q=abs(p);
    float b=max(q.x,q.y);
    float aa=min(.06,.42*fwidth(b));
    float front=smoothstep(.38,.62,p.z);
    float bevel=smoothstep(.67,.85,b);
    float rim=band(b-.78,.014,aa)+.67*band(b-.935,.014,aa);
    float spec=shine(r);
    float pulse=.5+.5*sin(.7*at.x+.51*at.y+time*.7);
    float window=band(.71*p.y-.51*p.x+.27-.41*pulse,.058,.35);
    float edge=dot(n,normalize(vec3(-.34,.71,.52)));
    float caustic=band(p.y+.69-.06*p.x-.13*pulse,.025,.19);
    float slope=step(q.y,q.x)*.13+.22*p.y-.18*p.x;
    vec3 c=tint*(.46+.42*edge+.21*window+.18*pulse-.22*p.x+.19*p.y)+deep*.18;
    c+=snow*(.033+.13*window+.05*spec);
    c=mix(c,c*(.55+slope)+tint*(.22+.31*edge),bevel);
    c+=tint*(.59*caustic+.15*bevel)+snow*(.22*caustic+.48*rim);
    c+=.64*snow*pow(max(0.,1.-length(p.xy-vec2(-.62,.65))),6.);
    c=mix(tint*(.45+.48*edge+.29*studio(at))+snow*.58*band(p.z-.05,.026,.063),c,front);
    c+=snow*spec*(.61-.46*front+.28*bevel);
    c+=snow*(.54*pow(1.-abs(dot(v,n)),3.)+.29*band(b-.68,.009,aa));
    gl_FragColor=vec4(c,.78+.17*bevel);
  }`;

const ghost = light + `
  varying vec3 tint;
  void main() {
    vec2 q=abs(loc.xy)-.36;
    float d=length(max(q,0.))+min(max(q.x,q.y),0.);
    float border=band(d-.07,.018,.02);
    vec3 c=mix(tint,snow,.3+.55*border);
    gl_FragColor=vec4(c, (1.-smoothstep(.07,.105,d))*(.2+.72*border));
  }`;

const bloom = light + `
  varying vec3 tint;
  void main(){
    vec2 q=abs(loc.xy);
    float a=exp(-4.*max(q.x,q.y)*max(q.x,q.y));
    gl_FragColor=vec4(tint,a*.83);
  }`;

const demo = [
  '20000000',
  '21000004',
  '21100044',
  '33000032',
  '13220022',
  '11440333',
  '32410111'
];
const demoPiece = {x:3,y:3,cells:[[1,0],[0,1],[1,1],[2,1],[1,2]],color:4};

export class PrismBoard extends GlassStage {
  constructor() {
    super(8.85,16.25);
    const box = cutBox(.966,.966,.61,.117);
    const glass = this.shader(crystal, {transparent:true});
    this.blocks = instances(box,glass,130);
    this.ghost = instances(new T.PlaneGeometry(.98,.98),this.shader(ghost,{transparent:true,depthWrite:false}),5);
    this.glow = instances(new T.PlaneGeometry(2.44,2.44),
      this.shader(bloom,{ transparent:true,depthWrite:false, blending:T.AdditiveBlending }),130);
    this.particles = instances(box,glass,360);
    this.ghost.renderOrder = -3;
    this.glow.renderOrder = -2;
    this.particles.renderOrder = 1;
    this.board.add(this.blocks,this.ghost,this.glow,this.particles);
    this.sparks = [];
    this.queue = new T.Scene();
    this.mini = instances(box,glass,5);
    this.mini.rotation.set(-.27,-.27,0);
    this.queue.add(this.mini);
    this.miniCamera = new T.OrthographicCamera(-2.92,2.92,1.825,-1.825,.1,16);
    this.miniCamera.position.z = 6;
    this.next = $('next').getContext('2d');
  }
  show(game, preview, events = []) {
    const p = preview ? demoPiece : game.active;
    // Runs on the simulation clock. A falling piece often stays on the same
    // square for many frames, for which no GPU work is needed.
    if (!preview && !this.preview && this.piece === p && this.cells === p.cells &&
        p.x === this.x && p.y === this.y && !events.length) return;
    // Interpolate one-cell steps only. Sideways kicks, rotations and hard
    // drops must agree with the resolved board immediately.
    const glide = !preview && this.piece === p && this.cells === p.cells &&
      Math.abs(p.x-this.x)+Math.abs(p.y-this.y) === 1 && !reduced.matches;
    this.slide = glide ? {dx:this.x-p.x,dy:p.y-this.y,start:performance.now()} : null;
    this.preview = preview;
    this.piece = p;
    this.cells = p.cells;
    this.x = p.x;
    this.y = p.y;
    if (preview) this.sparks.length = 0;
    this.ghost.count = this.blocks.count = this.glow.count = 0;
    const board = preview ? Array(64).fill(0).concat([...demo.join('')].map(Number)) : game.board;
    board.forEach((value,i) => {
      if (value) addInstance(this.blocks,i%8-3.5,7-Math.floor(i/8),.315,colours[value]);
    });
    this.settled = this.blocks.count;
    const landing = preview ? 10 : game.ghostY;
    if (!game.over || preview) for (const [dx,dy] of p.cells) {
      const x = p.x+dx-3.5, y = 7-p.y-dy;
      const colour = colours[p.color];
      addInstance(this.blocks,x,y,.33,colour);
      addInstance(this.glow,x,y,.02,colour);
      if (p.y < landing) addInstance(this.ghost,x,7-landing-dy,.013,colour);
    }
    if (!reduced.matches) for (const event of events) {
      if (event.type !== 'clear') continue;
      for (const i of event.indices) {
        const x = i%8-3.5, y = 7-Math.floor(i/8);
        for (let j = 0; j<3; j++) {
          const angle = 2.4*j+i*1.6;
          this.sparks.push({x,y,dx:Math.cos(angle),dy:Math.sin(angle),age:0});
        }
      }
      this.sparks = this.sparks.slice(-360);
    }
    if (!preview && this.queued !== game.next) {
      this.queued = game.next;
      this.queueDirty = true;
      const {cells,color} = game.next;
      const cx = Math.max(...cells.map(c => c[0]))/2;
      const cy = Math.max(...cells.map(c => c[1]))/2;
      this.mini.count = 0;
      for (const [x,y] of cells) addInstance(this.mini,x-cx,cy-y,0,colours[color]);
    }
    this.request();
  }
  animate(dt) {
    if (this.preview || this.slide) {
      const weight = this.slide ? Math.max(0,1-(performance.now()-this.slide.start)/95)**2 : 0;
      const dx = this.preview ? 0 : this.slide.dx*weight;
      const dy = this.preview ? .38*Math.sin(this.clock*1.14) : this.slide.dy*weight;
      for (let i=0;i<this.cells.length;i++) {
        const x = this.x + this.cells[i][0] - 3.5 + dx;
        const y = 7 - this.y - this.cells[i][1] + dy;
        const b = (this.settled+i)*16, g = i*16;
        this.blocks.instanceMatrix.array[b+12] = this.glow.instanceMatrix.array[g+12] = x;
        this.blocks.instanceMatrix.array[b+13] = this.glow.instanceMatrix.array[g+13] = y;
      }
      this.blocks.instanceMatrix.needsUpdate = this.glow.instanceMatrix.needsUpdate = true;
      if (!weight) this.slide = null;
    }
    this.particles.count = 0;
    if (!this.sparks.length) return !!this.slide;
    this.sparks = this.sparks.filter(s => (s.age += dt*1.98) < 1);
    for (const {x,y,dx,dy,age} of this.sparks) {
      addInstance(this.particles,x+dx*age*1.63,y+dy*age+age-1.3*age**2,.74+age,
        colours[dy>0?3:4],.25*(1-age));
    }
    return true;
  }
  // Render the queue into the same WebGL context just before the main
  // render. Only copy this small rectangle when the next shape changes.
  render(dt) {
    const {renderer,canvas,next} = this;
    if (!this.preview && this.queueDirty) {
      const w = Math.min(canvas.width,canvas.height*1.6,next.canvas.width);
      const h = Math.floor(w/1.6);
      if (h>0) {
        renderer.setViewport(0,0,w,h);
        renderer.render(this.queue,this.miniCamera);
        next.clearRect(0,0,240,150);
        next.drawImage(canvas,0,canvas.height-h,w,h,0,0,240,150);
        renderer.setViewport(0,0,canvas.width,canvas.height);
        this.queueDirty = false;
      }
    }
    super.render(dt);
  }
}
