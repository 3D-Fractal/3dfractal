import { GlassStage, T, addInstance, instances, light } from '../shared/glass.js';
import { reduced } from '../shared/interface.js';

const blue = new T.Color(.02,.195,.66), white = new T.Color(.92,.97,1);
const stone = light + `
  varying vec3 tint;
  void main() {
    vec3 v=normalize(cameraPosition-at), n=normalize(norm);
    vec3 r=reflect(-v,n);
    float side=1.-clamp(dot(n,v),0.,1.);
    float pearl=step(.5,tint.r);
    float window=shine(r);
    float l=clamp(dot(n,normalize(vec3(-.5,.7,.6))),0.,1.);
    // Internal reflections at the lower edge of a polished biconvex stone.
    vec2 uv=loc.xy/.464;
    float through=pow(max(0.,1.-length(uv-vec2(.12,-.57))),2.);
    float caustic=band(length(uv+vec2(.14,.14))-.83,.015,.11)*max(0.,.3-uv.y);
    vec3 c=tint*(.20+.51*l)+navy*.16+vec3(.012,.02,.085)*day;
    c+=tint*(.91*through)+ice*(.27*caustic+.14*side);
    c=mix(c,mix(vec3(.29,.39,.53),snow,.07+.72*l)+snow*(.25*through+.15*caustic),pearl);
    c*=1.-.36*band(side-.42,.014,.22);
    c+=snow*pow(side,3.)*.94+ice*window*(.25+.28*side);
    c+=snow*pow(max(0.,dot(r,normalize(vec3(-.51,.6,.57)))),20.);
    c+=snow*.61*band(r.x+.46,.065,.06)*band(r.y-.48,.15,.07)*step(.01,r.z);
    c+=tint*max(0.,-r.y)*.06;
    gl_FragColor=vec4(c,1.);
  }`;

const shadow = light + `
  varying vec3 tint;
  void main(){
    vec2 p=loc.xy;
    float d=length(p-vec2(.032,-.045));
    float lightPool=exp(-18.*length(p-vec2(.04,-.4)));
    float body=1.-smoothstep(.27,.61,d);
    float arc=band(d-.42,.007,.07)*max(0.,-p.y*2.);
    vec3 c=mix(deep,tint*.85,lightPool+arc*.42);
    gl_FragColor=vec4(c,.78*body+.15*arc);
  }`;

const point = (i, size, scale) => [
  (i%size - (size-1)/2)*scale, ((size-1)/2 - Math.floor(i/size))*scale
];

export class GoBoard extends GlassStage {
  constructor() {
    super(10,10);
    const geometry = new T.SphereGeometry(.464,36,24).scale(1,1,.59);
    this.stones = instances(geometry,this.shader(stone),361);
    this.shadows = instances(new T.PlaneGeometry(1.32,1.32),
      this.shader(shadow,{transparent:true, depthWrite:false}),361);
    this.shadows.renderOrder = -2;
    this.areas = instances(new T.BoxGeometry(.29,.29,.04),new T.MeshBasicMaterial(),361);
    this.cursor = new T.Mesh(new T.RingGeometry(.36,.435,48),new T.MeshBasicMaterial({color:0xffd58a}));
    this.last = new T.Mesh(new T.RingGeometry(.091,.158,40),new T.MeshBasicMaterial({color:0xffce6f}));
    this.board.add(this.stones,this.shadows,this.cursor,this.last,this.areas);
    this.ray = new T.Raycaster();
    this.surface = new T.Plane(new T.Vector3(0,0,1),0);
    const lens = document.createElement('canvas');
    lens.id = 'lens';
    lens.width = lens.height = 224;
    lens.hidden = true;
    lens.setAttribute('aria-hidden','true');
    this.canvas.after(lens);
    this.lens = lens.getContext('2d');
  }
  magnify(event) {
    const lens = this.lens.canvas;
    lens.hidden = !event;
    if (!event) return;
    const box = this.canvas.getBoundingClientRect();
    const x = event.clientX-box.left, y = event.clientY-box.top;
    this.sample = { x,y };
    lens.style.left = T.MathUtils.clamp(x-56,0,box.width-112)+'px';
    lens.style.top = (event.clientY>171 ? y-164 : y+54)+'px';
    this.request();
  }
  render(dt) {
    super.render(dt);
    const {lens,canvas} = this;
    if (lens.canvas.hidden) return;
    const k = canvas.width/canvas.clientWidth;
    lens.clearRect(0,0,224,224);
    lens.drawImage(canvas,(this.sample.x-24)*k,(this.sample.y-24)*k,48*k,48*k,0,0,224,224);
  }
  pick(event) {
    const bounds = this.canvas.getBoundingClientRect();
    const x = (event.clientX-bounds.left)/bounds.width*2-1;
    const y = 1-(event.clientY-bounds.top)/bounds.height*2;
    this.ray.setFromCamera({x,y},this.camera);
    const ray = this.ray.ray.applyMatrix4(this.board.matrixWorld.clone().invert());
    const hit = ray.intersectPlane(this.surface, new T.Vector3());
    if (!hit) return -1;
    const n = this.uniforms.grid.value, k = this.uniforms.spacing.value;
    const col = Math.round(hit.x/k+(n-1)/2), row = Math.round(-hit.y/k+(n-1)/2);
    return col<0 || row<0 || col>=n || row>=n ? -1 : row*n+col;
  }
  show(game, preview, hover = -1) {
    const { size, board, last, dead, phase } = game;
    const k = 8.18/(size-1);
    this.preview = preview;
    this.uniforms.grid.value = size;
    this.uniforms.spacing.value = k;
    if (this.previous !== board) {
      this.drop = !preview && last >= 0 && !reduced.matches ? .19 : 0;
      this.previous = board;
    }
    this.stones.count = this.shadows.count = this.areas.count = 0;
    const owners = phase === 'play' ? null : game.ownership();
    for (let i=0;i<board.length;i++) {
      const [x,y] = point(i,size,k);
      if (board[i]) {
        const color = board[i] === 1 ? blue : white;
        const factor = dead.has(i) ? .47*k : k;
        if (i === last) this.lastIndex = this.stones.count;
        addInstance(this.stones,x,y,.274*factor,color,factor);
        addInstance(this.shadows,x,y,.008,color,factor);
      }
      if (owners?.[i] && (!board[i] || dead.has(i))) {
        addInstance(this.areas,x,y,dead.has(i)?.29*k:.032, owners[i]===1 ? blue : white,k);
      }
    }
    this.cursor.visible = hover >= 0;
    if (this.cursor.visible) {
      this.cursor.position.set(...point(hover,size,k),board[hover] ? .40*k : .025);
      this.cursor.scale.setScalar(k);
    }
    this.last.visible = !preview && phase === 'play' && last>=0;
    if (this.last.visible) {
      this.last.position.set(...point(last,size,k),.557*k);
      this.last.scale.setScalar(k);
    }
    this.request();
  }
  animate(dt) {
    if (!this.drop || !this.last.visible) return false;
    this.drop = Math.max(0,this.drop-dt);
    const k = this.uniforms.spacing.value, height = this.drop**2*17*k;
    this.stones.instanceMatrix.array[this.lastIndex*16+14] = .274*k+height;
    this.stones.instanceMatrix.needsUpdate = true;
    this.last.position.z = .557*k+height;
    return this.drop>0;
  }
}
