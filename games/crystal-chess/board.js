import { GlassStage, T, instances, addInstance, light } from '../shared/glass.js';
import { reduced } from '../shared/interface.js';
import { model } from './pieces.js';
import { PAWN, KNIGHT, KING, name } from './rules.js';

const size = 10.14, step = 1.025;
const point = (i,side) => [side*(i%8-3.5)*step, side*((i>>3)-3.5)*step];

const crystal = light + `
  varying vec3 tint;
  void main() {
    vec3 n=normalize(norm), v=normalize(cameraPosition-at);
    vec3 r=reflect(-v,n);
    float edge=1.-clamp(dot(n,v),0.,1.);
    float l=dot(n,normalize(vec3(-.55,.67,.49)));
    float window=shine(r);
    float z=loc.z;
    float rim=band(z-.096,.008,.017)+band(z-.156,.006,.015);
    float lower=exp(-4.*z);
    float caustic=band(r.y+.53,.034,.28)*(.35+.65*abs(n.x));
    float horizon=smoothstep(-.12,.36,r.y+.17*r.x);
    float sheen=.49*window+1.18*pow(max(0.,dot(r,normalize(vec3(-.4,.67,.47)))),24.);
    float highlight=band(r.x+.53,.056,.05)*band(r.y-.4,.28,.08)*step(.0,r.z);
    vec3 sapphire=mix(vec3(.002,.018,.10),vec3(.018,.22,.72),
      .18+.38*max(0.,l)+.20*horizon+.17*day);
    sapphire+=vec3(.016,.145,.54)*(caustic+.34*lower+.18*window);
    sapphire+=ice*(.12*edge+.12*rim)+snow*(.14*pow(edge,2.));
    float strip=band(r.x+.04+.13*r.z,.061,.19);
    vec3 silver=mix(vec3(.062,.109,.205),snow,.40+.32*l+.17*horizon+.09*caustic);
    silver*=1.-.24*strip-.063*day;
    silver+=snow*(.09*edge+.12*rim);
    vec3 c=mix(sapphire,silver,tint.r);
    c*=1.-.34*band(edge-.48,.016,.22);
    c+=mix(ice,snow,.63)*((.54-.16*tint.r)*sheen+.52*highlight+.61*pow(edge,3.));
    c+=snow*rim*(.11+window*.27);
    if(tint.g==6. && z>1.418){
      c=mix(c,mix(ice,snow,tint.r),.56);
      c+=snow*.29*highlight;
    }
    // Mitre cut on each bishop, readable from both ends of the board.
    if(tint.g==3. && z>1.02){
      c=mix(c,deep,.80*band(loc.x-.52*(z-1.16),.014,.018));
    }
    c+=tint.b*vec3(1.,.68,.24)*pow(edge,2.);
    gl_FragColor=vec4(c,1.);
  }`;

const squares = light + `
  varying vec3 tint;
  uniform sampler2D mirror;
  uniform vec2 viewport;
  void main(){
    vec2 p=loc.xy/${step};
    float edge=.5-max(abs(p.x),abs(p.y));
    float aa=clamp(.55*fwidth(edge),.002,.023);
    vec3 v=normalize(at-cameraPosition), n=normalize(norm);
    float reflection=shine(reflect(v,n));
    float window=studio(at*.91);
    float sweep=exp(-1.65*abs(at.x+.31*at.y-2.2+.35*sin(.37*time)));
    vec3 dark=mix(deep,navy,.38+.49*window)+ice*(.11*sweep+.055*day);
    vec3 bright=mix(vec3(.28,.42,.61),snow,.28+.38*window+.12*day+.22*sweep);
    vec3 c=mix(dark,bright,tint.r)+ice*(.055*reflection);
    vec4 image=texture2D(mirror,gl_FragCoord.xy/viewport);
    c=mix(c,image.rgb,.36*image.a);
    c=mix(c,navy,.42*band(edge,.002,aa));
    c+=snow*.19*band(edge-.014,.002,aa);
    vec3 gold=vec3(1.,.74,.32);
    float type=tint.g;
    if(type>0.){
      vec3 line=type==4. ? vec3(1.,.22,.16) : gold;
      float emphasis=type==1. ? .32 : .97;
      float border=type==2. ? .0 : band(edge-.052,.027,aa);
      float dotMark=type==2. ? 1.-smoothstep(.129-aa,.129+aa,length(p)) : .0;
      float capture=type==5. ? band(length(p)-.404,.023,aa) : .0;
      c=mix(c,line,emphasis*(type==2. ? .07 : .29));
      c=mix(c,line,emphasis*max(border,max(dotMark,capture)));
    }
    c=mix(c,mix(snow,navy,tint.r),.82*tint.b*band(edge-.015,.015,aa));
    gl_FragColor=vec4(c,1.);
  }`;

const contact = light + `
  void main(){
    vec2 p=loc.xy;
    float d=length(p-vec2(.024,-.039));
    float shadow=1.-smoothstep(.236,.525,d);
    float glow=band(d-.361,.011,.064)*max(.0,-2.*p.y);
    gl_FragColor=vec4(mix(deep,ice,.31*glow),.83*shadow);
  }`;

// Small coordinate engravings in the glass margin leave room for the
// central wordmark. The canvas is regenerated only when the board turns.
function engraving() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1280;
  const map = new T.CanvasTexture(canvas);
  const label = new T.Mesh(new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,
  }));
  label.position.z = .018;
  label.renderOrder = -2;
  return label;
}

export class ChessBoard extends GlassStage {
  constructor() {
    super(size,size);
    this.angles = [-.43,-1.03];
    this.top = 1.82;
    this.uniforms.grid.value = -2;
    this.mirror = new T.WebGLRenderTarget(1,1);
    this.uniforms.mirror = {value:this.mirror.texture};
    this.tiles = instances(new T.PlaneGeometry(step,step), this.shader(squares),64);
    this.shadows = instances(new T.PlaneGeometry(1.13,1.13),
      this.shader(contact,{transparent:true,depthWrite:false}),32);
    this.shadows.renderOrder = -1;
    this.labels = engraving();
    this.army = new T.Group();
    const material = this.shader(crystal);
    this.pieces = [];
    for (let i=PAWN;i<=KING;i++) {
      const mesh = instances(model(i),material,16);
      mesh.layers.enable(1);
      mesh.userData.squares = [];
      this.army.add(mesh);
      this.pieces[i] = mesh;
    }
    this.army.position.z = .029;
    this.board.add(this.army,this.tiles,this.shadows,this.labels);
    this.ray = new T.Raycaster();
    this.surface = new T.Plane(new T.Vector3(0,0,1),-.18);
  }

  engrave(side) {
    const {map} = this.labels.material, ctx = map.image.getContext('2d');
    const pixels = map.image.width/size;
    ctx.clearRect(0,0,map.image.width,map.image.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 28px Arial';
    ctx.fillStyle = '#ffffff';
    for (let i=0;i<8;i++) {
      const a = (size/2+step*(i-3.5)*side)*pixels;
      ctx.fillText(name(i)[0],a,(size/2+4.305)*pixels);
      ctx.fillText(String(i+1),(size/2-4.328)*pixels,map.image.height-a);
    }
    map.needsUpdate = true;
  }

  pick(event, includePieces=false) {
    const box = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera({
      x:2*(event.clientX-box.left)/box.width-1,
      y:1-2*(event.clientY-box.top)/box.height,
    },this.camera);
    // A tap on a tall crown can otherwise land on the square behind it.
    if (includePieces) {
      const hit = this.ray.intersectObjects(this.army.children,false)[0];
      if (hit) return hit.object.userData.squares[hit.instanceId];
    }
    const local = this.ray.ray.applyMatrix4(this.board.matrixWorld.clone().invert());
    const p = local.intersectPlane(this.surface,new T.Vector3());
    if (!p) return -1;
    const x = Math.floor(4+p.x*this.side/step), y = Math.floor(4+p.y*this.side/step);
    return x<0 || y<0 || x>=8 || y>=8 ? -1 : x+8*y;
  }

  show(game,preview,side=1,selected=-1,cursor=-1) {
    if (side!==this.side) this.engrave(side);
    if (game.position!==this.position) {
      this.motion = !reduced.matches && !preview && game.last && this.ply+1===game.stack.length
        ? {...game.last,time:0} : null;
    }
    this.position = game.position;
    this.ply = game.stack.length;
    this.side = side;
    this.preview = preview;
    this.labels.visible = !preview;
    this.selected = selected;
    const targets = new Set(game.moves.filter(m => m.from===selected).map(m => m.to));
    this.tiles.count = 0;
    for (let i=0;i<64;i++) {
      const state = preview ? 0 : game.check && game.board[i]===KING*game.turn ? 4
        : i===selected ? 3 : targets.has(i) ? (game.board[i] ? 5 : 2)
        : i===game.last?.to || i===game.last?.from ? 1 : 0;
      const bright = (i%8+(i>>3))%2;
      addInstance(this.tiles,...point(i,side),.008,new T.Color(bright,state,Number(i===cursor)));
    }
    this.populate();
    this.request();
  }

  populate() {
    const {position,side,shadows,motion} = this;
    this.pieces.forEach(mesh => {
      mesh.count = 0;
      mesh.boundingSphere = null;
    });
    shadows.count = 0;
    const transform = new T.Matrix4();
    for (let i=0;i<64;i++) {
      const piece = position.board[i];
      if (!piece) continue;
      const kind = Math.abs(piece), mesh = this.pieces[kind];
      let [x,y] = point(i,side), height = this.selected===i ? .11 : 0;
      if (motion?.to===i) {
        const [sx,sy] = point(motion.from,side), t = T.MathUtils.smoothstep(motion.time,0,1);
        x = sx+(x-sx)*t;
        y = sy+(y-sy)*t;
        height += Math.sin(t*Math.PI)*(kind===KNIGHT ? .7 : .245);
      }
      const angle = kind===KNIGHT ? (x<0 ? .18 : Math.PI-.18) : 0;
      const scale = this.preview ? 1 : .88;
      transform.makeRotationZ(angle).scale(new T.Vector3(scale,scale,scale)).setPosition(x,y,height);
      mesh.userData.squares[mesh.count] = i;
      mesh.setMatrixAt(mesh.count,transform);
      mesh.setColorAt(mesh.count,new T.Color(Number(piece>0),kind,Number(this.selected===i)));
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      mesh.count++;
      addInstance(shadows,x,y,.014,null,scale*(kind===PAWN ? .84 : 1));
    }
  }

  animate(dt) {
    if (this.motion) {
      this.motion.time = Math.min(1,this.motion.time+dt*4.4);
      if (this.motion.time===1) this.motion = null;
      this.populate();
    }
    this.labels.material.color.setHex(this.uniforms.day.value ? 0x143858 : 0xd7eafb);
    // Reflect only the pieces across the playing surface, at half resolution.
    const {canvas,camera,renderer,army,mirror} = this;
    mirror.setSize(Math.ceil(canvas.width/2),Math.ceil(canvas.height/2));
    camera.layers.set(1);
    army.scale.z = -1;
    renderer.setRenderTarget(mirror);
    renderer.render(this.scene,camera);
    renderer.setRenderTarget(null);
    army.scale.z = 1;
    camera.layers.set(0);
    return !!this.motion;
  }
}
