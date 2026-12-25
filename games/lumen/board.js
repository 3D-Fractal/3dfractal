import { GlassStage, T, addInstance, instances, cutBox, light, vertex } from '../shared/glass.js';
import { reduced } from '../shared/interface.js';

// Extend the flat centre of each bar, preserving the radius of the four
// corners. The length and orientation come from the instance, in cells.
const railVertex = vertex.replace('loc=position;', `
  loc=position;
  loc.xy+=sign(position.xy)*instanceColor.xy;
`).replace('vec4(position,1.)','vec4(loc,1.)');
const rail = light + `
  varying vec3 tint;
  void main(){
    vec3 n=normalize(norm), v=normalize(cameraPosition-at), r=reflect(-v,n);
    vec2 edge=.468+tint.xy-abs(loc.xy);
    float d=min(edge.x,edge.y);
    float a=clamp(fwidth(d)*.46,.004,.035);
    float s=studio(at*.7);
    float key=shine(r);
    float glint=pow(abs(sin(at.x*1.7+at.y*.76+.4*sin(.65*time))),18.);
    float refraction=.5+.5*cos(12.*d+4.*s+2.*r.y);
    vec3 face=mix(vec3(.07,.29,.58),vec3(.48,.75,.97),.32+.27*s+.33*refraction);
    face=mix(face,navy,.21*day);
    face+=ice*(.09*key+.14*glint);
    face+=snow*(.33*band(d-.141,.003,a)+.63*band(d-.091,.011,a));
    vec3 side=navy+.28*ice*(.41+.58*s+glint);
    side+=ice*.36*band(loc.z-.035,.01,.1)+snow*.71*band(abs(loc.z)-.168,.012,.023);
    vec3 c=mix(side,face,smoothstep(.19,.256,loc.z));
    c+=snow*(.74*key+.56*glint)*smoothstep(.01,.12,.25-abs(d));
    c+=snow*.63*pow(1.-clamp(dot(v,n),0.,1.),3.);
    gl_FragColor=vec4(c,.86+.14*band(d-.084,.026,a));
  }`;

const sparkle = light + `
  varying vec3 tint;
  void main() {
    vec3 v=normalize(cameraPosition-at), n=normalize(norm);
    vec3 r=reflect(-v,n);
    float key=shine(r);
    float l=dot(n,normalize(vec3(-.4,.66,.6)));
    float pulse=sin(time*2.7+at.x+at.y)*.13;
    float edge=1.-clamp(dot(n,v),0.,1.);
    vec3 c=tint*(.71+.44*l+pulse)+.17*ice*key;
    c+=snow*(pow(max(0.,l),9.)+.7*edge*edge);
    gl_FragColor=vec4(c,1.);
  }`;

const halo = light + `
  varying vec3 tint;
  void main(){
    float d=dot(loc.xy,loc.xy);
    float flare=exp(-19.*d)+.34*exp(-7.*d);
    float ray=exp(-60.*min(abs(loc.x),abs(loc.y)))*exp(-9.*d);
    gl_FragColor=vec4(tint,(.63*flare+.78*ray)*(.86+.14*sin(time*3.+at.x)));
  }`;

const gold = new T.Color(1,.68,.19), frost = new T.Color(.47,.81,1);
const silver = new T.Color(.72,.84,.96), amber = new T.Color(1,.24,.075);
const xy = i => [i%11-5, 5-Math.floor(i/11)];

// Join neighbouring wall cells into long polished rails instead of
// rendering the interior seams as hundreds of separate faces.
function rails(mesh, walls) {
  mesh.count = 0;
  const todo = walls.slice();
  for (let i=0;i<todo.length;i++) {
    if (!todo[i]) continue;
    let w=1,h=1;
    while (i%11+w<11 && todo[i+w]) w++;
    while (todo[i+11*h]) h++;
    if (w>=h) h=1;
    else w=1;
    for (let u=0;u<w;u++) for (let v=0;v<h;v++) todo[i+u+11*v]=0;
    const [x,y]=xy(i);
    addInstance(mesh,x+(w-1)/2,y-(h-1)/2,.262,new T.Color((w-1)/2,(h-1)/2,0));
  }
}

export class MazeBoard extends GlassStage {
  constructor() {
    super(12.75,12.75);
    this.uniforms.grid.value = -1;
    this.walls = instances(cutBox(.936,.936,.524,.093),
      this.shader(rail,{vertexShader:railVertex,transparent:true}),121);
    this.walls.renderOrder = -3;
    this.gems = instances(new T.IcosahedronGeometry(.119,1),this.shader(sparkle),64);
    this.glints = instances(new T.PlaneGeometry(1.32,1.32),this.shader(halo,{
      transparent:true,depthWrite:false,blending:T.AdditiveBlending
    }),75);
    this.glints.renderOrder = -1;
    this.board.add(this.walls,this.gems,this.glints);
    this.portal = new T.Group();
    this.portal.add(this.ring(.38,.046),this.ring(.25,.018));
    this.board.add(this.portal);
    this.player = new T.Group();
    // A suspended cut sapphire with two gyroscopic silver hoops.
    const jewel = this.shader(light + `
      void main(){
        vec3 n=normalize(norm), v=normalize(cameraPosition-at);
        vec3 r=reflect(-v,n);
        float f=abs(dot(n,v));
        vec3 c=mix(vec3(.008,.026,.29),vec3(.03,.32,1.),f);
        c+=ice*shine(r)*.68+snow*pow(1.-f,2.)*.65;
        gl_FragColor=vec4(c,1.);
      }`);
    this.core = new T.Mesh(new T.OctahedronGeometry(.44,1),jewel);
    const belt = this.ring(.456,.026);
    belt.rotation.y = .83;
    this.player.add(this.core,this.ring(.463,.021),belt);
    this.board.add(this.player);
    const blade = new T.ConeGeometry(.143,.35,4);
    this.guards = Array.from({length:3}, () => {
      const guard = new T.Group();
      for (let i=0;i<4;i++) {
        const spike = new T.Mesh(blade,new T.MeshBasicMaterial({color:0xbac9df}));
        const a=i*Math.PI/2;
        spike.rotation.z = a;
        spike.position.set(-Math.sin(a)*.286,Math.cos(a)*.286,0);
        guard.add(spike);
      }
      guard.add(this.ring(.259,.055,0x31405a));
      this.board.add(guard);
      return guard;
    });
    this.orbit = 0;
    this.trail = [];
    this.bursts = [];
  }
  ring(radius,tube,color=0xe0f3ff) {
    return new T.Mesh(new T.TorusGeometry(radius,tube,8,48),new T.MeshBasicMaterial({color}));
  }
  show(game, preview, events = []) {
    if (this.layout !== game.walls) {
      rails(this.walls,game.walls);
      this.layout = game.walls;
      this.portal.position.set(...xy(game.exit),.062);
    }
    if (this.game !== game || events.includes('hit') || events.includes('level')) {
      this.trail = [];
      this.bursts = [];
    }
    this.preview = preview;
    this.game = game;
    const {x,y}=game.player;
    if (!reduced.matches) {
      if (events.includes('light')) this.bursts.push({x:x-5,y:5-y,age:0});
      const previous = this.trail.at(-1);
      if (!previous || Math.hypot(x-previous.x,y-previous.y)>.14) {
        this.trail.push({x,y});
        if (this.trail.length>7) this.trail.shift();
      }
    }
    this.request();
  }
  animate(dt) {
    const {player,drones,lights,freezeLeft}=this.game;
    if (!reduced.matches) this.orbit += dt;
    const t = this.orbit;
    this.uniforms.time.value = t;
    this.gems.count = this.glints.count = 0;
    for (const i of lights) {
      const [x,y] = xy(i);
      const f = 1+.12*Math.sin(t*2.7+.74*i);
      addInstance(this.gems,x,y,.175,gold,f);
      addInstance(this.glints,x,y,.254,gold,f);
    }
    const ready = !lights.size;
    this.portal.scale.setScalar(ready ? 1.12+.13*Math.sin(t*3) : .91);
    for (const circle of this.portal.children) circle.material.color.setHex(ready?0xffcb65:0x96b9de);
    this.portal.children[1].rotation.y = .97*Math.sin(1.8*t);
    addInstance(this.glints,this.portal.position.x,this.portal.position.y,.081,ready?gold:silver,ready?2.3:.78);
    this.player.position.set(player.x-5,5-player.y,.42);
    this.player.rotation.z = t*1.6;
    this.core.rotation.set(.64+t*.74,.31+t,.3);
    addInstance(this.glints,this.player.position.x,this.player.position.y,.105,frost,2.53);
    this.trail.forEach(({x,y},i)=>addInstance(this.glints,x-5,5-y,.115,frost,(i+1)*.135));
    this.guards.forEach((guard,i) => {
      const drone = drones[i];
      guard.visible = !!drone;
      if (!drone) return;
      const x=drone.x-5,y=5-drone.y;
      guard.position.set(x,y,.23);
      if (!freezeLeft) guard.rotation.z=t*2.3+i;
      const tint=freezeLeft?frost:amber;
      addInstance(this.gems,x,y,.27,tint,1.86);
      addInstance(this.glints,x,y,.361,tint,1.84);
    });
    this.bursts = this.bursts.filter(b => (b.age+=dt*2.5)<1);
    for (const {x,y,age} of this.bursts) {
      for (let j=0;j<6;j++) {
        const a=j*Math.PI/3, r=age*.75;
        addInstance(this.gems,x+r*Math.cos(a),y+r*Math.sin(a),.32+age*.31,gold,(1-age)*.61);
      }
    }
    return false;
  }
}
