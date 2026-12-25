import * as T from './vendor/three.module.min.js';
import { common, uniforms } from './ice.js';
import { turn } from './course.js';

const setback = 3.45;
const height = 2.55;
const halfHeight = .84;
const halfWidth = 2.68;
const corner = .16;
const postOffsets = [-1.45, 1.45];

// Only the scenery uses these markers. The first course has its own
// bends, while the other courses have open stretches before checkpoints.
export function signLocations(run) {
  const markers = run.world === 0 && !run.endless
    ? [{ s: 29, side: 1 }, { s: 130, side: -1 }, { s: 229, side: 1 }]
    // Every other checkpoint, alternating sides even across Endless shifts.
    : run.checkpoints.filter((_, i) => i % 2 === 0)
      .map(({ s }, i) => ({ s: s - 10, side: (i + run.offset / 120) % 2 ? -1 : 1 }));
  return markers.map(mark => signFrame(run, mark));
}

// Match the approach to the bend. The snow uses the same footprint to
// bake soft shadows into the ground below the two posts.
function signFrame(run, { s, side }) {
  const track = run.track(s);
  const x = track.x + side * (track.width / 2 + setback);
  const yaw = -side * .38 - Math.atan2(track.x - run.track(s - 12).x, 12);
  const posts = postOffsets.map(dx => ({ x: x + Math.cos(yaw) * dx, s: s + Math.sin(yaw) * dx }));
  return { s, side, x, y: track.y + height, yaw, angle: track.angle, posts };
}

// Cut the corners and bevel both faces of a thick sapphire glass pane.
// Both sides read left to right, including when flying back up the course.
const depth = .15, bevel = .045;
function plate() {
  const shape = new T.Shape();
  const x = halfWidth, y = halfHeight, r = corner;
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y);
  shape.quadraticCurveTo(x, -y, x, -y + r);
  shape.lineTo(x, y - r);
  shape.quadraticCurveTo(x, y, x - r, y);
  shape.lineTo(-x + r, y);
  shape.quadraticCurveTo(-x, y, -x, y - r);
  shape.lineTo(-x, -y + r);
  shape.quadraticCurveTo(-x, -y, -x + r, -y);
  return new T.ExtrudeGeometry(shape, {
    depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 6,
  }).center();
}

// The same analytic lighting as the road gives the cut edges and silver
// inlays a moving highlight even when the pane is seen almost edge-on.
function finish(mark, deck = false) {
  return new T.ShaderMaterial({
    defines: mark ? { SIGN_FACE: 1 } : deck ? { GLASS_DECK: 1 } : {},
    uniforms: { ...uniforms, mark: { value: mark } },
    transparent: true,
    depthWrite: true,
    vertexShader: `
      varying vec3 pos, N, local;
      varying float along;
      void main(){
        along=uv.y;
        local=position;
        N=mat3(modelMatrix)*normal;
        pos=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader: common + `
      uniform sampler2D mark;
      varying vec3 pos, N, local;
      varying float along;
      void main(){
        vec3 eye=pos-cameraPosition;
        float d=length(eye);
        vec3 n=normalize(N);
        vec3 reflection=reflect(normalize(eye),n);
        vec3 reflected=lightField(reflection);
        float facing=clamp(dot(-normalize(eye),n),0.,1.);
        float rimLight=pow(1.-facing,3.);
        vec3 color;
        float opacity=smoothstep(3.,6.,d)*(1.-smoothstep(36.,44.,d));
        #ifdef GLASS_DECK
        float edge=abs(local.y+${height + .22});
        float rim=smoothstep(.094,.12,edge)*(1.-smoothstep(.144,.155,edge));
        color=mix(navy,glassTint(),.38)+reflected*.45+steel*(.14+.42*day);
        color+=mist*(.2*smoothstep(.09,.15,edge)+.75*rim);
        opacity*=.64+.36*rim;
        #elif defined(SIGN_FACE)
        vec2 p=local.xy*vec2(sign(local.z),1.);
        vec2 q=abs(p)-vec2(${halfWidth-corner},${halfHeight-corner});
        float edge=${corner+bevel}-length(max(q,0.))-min(max(q.x,q.y),0.);
        float aa=clamp(.52*fwidth(edge),.002,.04);
        float z=abs(local.z);
        // Moving strips of reflected skylight catch both the rim and the
        // polished face. Their broad, soft ends keep the type unobstructed.
        float u=p.x-.57*p.y+.91*reflection.x;
        float key=exp(-7.*abs(u+1.99))+.66*exp(-4.2*abs(u-1.51));
        float flare=pow(abs(sin(2.67*u+.57*reflection.y)),18.);
        if(z>${depth/2+bevel-.0001}){
          float arch=p.y+.046*(p.x+1.8)*(p.x+1.8)-.39+.23*reflection.y;
          float sky=smoothstep(-.024,.024,arch);
          float cut=1.-smoothstep(.044,.17,edge);
          float line=1.-smoothstep(.009-aa,.014+aa,abs(edge-.144));
          float sheen=.26+.16*p.y+.31*sky+.17*key;
          color=mix(night,blueGlass,sheen)+reflected*.068;
          color+=glacier*(.065*sky+.085*p.y+.12*key+.11*rimLight);
          color+=pearl*(.095*key+.057*exp(-14.*abs(arch)));
          color+=glacier*cut*(.39+.28*flare);
          color+=snow*(.44+.49*key)*exp(-65.*abs(edge-.053));
          vec3 silver=mix(steel,snow,.42+.49*flare)+.24*reflected;
          color=mix(color,silver,line);

          vec2 uv=.5+p*vec2(1.,4.5)/4.57;
          vec4 logo=texture2D(mark,uv);
          if(any(greaterThan(abs(uv-.5),vec2(.5)))) logo.a=0.;
          // Sample a softer mip for the pool of light around the engraving.
          float halo=texture2D(mark,uv,2.).a;
          color+=glacier*.31*halo;
          vec3 ink=mix(logo.rgb,snow,uv.x>.23?.96:.46)+.12*halo+.08*key;
          color=mix(color,ink,logo.a);
          float density=.66+.16*day+.11*rimLight;
          opacity*=mix(density,1.,max(max(logo.a,line),.74*cut));
        }else{
          // A dark glass core between the two raised edges of the bevel.
          float cut=smoothstep(${depth/2},${depth/2+bevel},z);
          float glint=exp(-94.*abs(z-${depth/2}));
          color=mix(blueGlass,steel,cut*.85)+reflected*(.47+.37*cut);
          color+=snow*(.28*key+.29*flare+.65*glint+.19*rimLight);
          opacity*=.78+.2*cut;
        }
        #else
        // A clear rod around a slender silver spine with chrome ferrules.
        float chrome=smoothstep(.86,.92,along)+1.-smoothstep(.086,.136,along);
        float core=smoothstep(.90,.98,facing);
        float glint=exp(-28.*abs(facing-.73));
        float pin=exp(-104.*abs(along-.89))+exp(-104.*abs(along-.12));
        vec3 silver=mix(navy,pearl,.52+.42*reflection.x)+reflected*.61;
        color=mix(blueGlass+reflected*.34,silver,max(core,chrome));
        color+=snow*(.84*glint+.52*rimLight+.58*pin);
        opacity*=mix(.53+.13*day,1.,max(max(core,chrome),glint));
        #endif
        // The road is drawn in a second pass. Write depth for visible
        // fragments so distant turns cannot show through the sign.
        if(opacity<.01) discard;
        gl_FragColor=vec4(color,opacity);
      }`,
  });
}

// Reuse one roadside assembly, including across origin shifts in Endless.
export class TrackSign extends T.Mesh {
  constructor(run, mark) {
    super(plate(), finish(mark));
    this.run = run;
    this.renderOrder = 2;

    const glass = finish(null);
    const bottom = run.world === 0 ? -.28 : -.095;
    const post = new T.CylinderGeometry(.093, .093, height - halfHeight - bottom, 22);
    for (const x of postOffsets) {
      const leg = new T.Mesh(post, glass);
      leg.name = 'sign-post';
      leg.position.set(x, (bottom-height-halfHeight)/2, 0);
      leg.renderOrder = 1;
      this.add(leg);
    }

    // Isvalvet has a snowy verge. The floating bridges in other worlds
    // have a short extension of the road deck underneath the posts.
    if (run.world !== 0) {
      const shelf = new T.Shape();
      shelf.moveTo(-.24,-.68);
      shelf.lineTo(4.95,-1.65);
      shelf.lineTo(5.5,-1.13);
      shelf.lineTo(5.5,1.13);
      shelf.lineTo(4.95,1.65);
      shelf.lineTo(-.24,.68);
      shelf.closePath();
      const deck = new T.ExtrudeGeometry(shelf, {
        depth: .24, bevelSize: .035, bevelThickness: .035, bevelSegments: 1,
      });
      deck.rotateX(-Math.PI/2).translate(-setback, -height-.34, 0);
      this.shoulder = new T.Mesh(deck, finish(null, true));
      this.shoulder.name = 'sign-shoulder';
      this.add(this.shoulder);
    }
  }
  update(origin) {
    const run = this.run;
    if (this.offset !== run.offset) {
      this.offset = run.offset;
      this.locations = signLocations(run);
    }
    const spot = this.locations.find(({ s }) => Math.abs(s - run.s) < 50);
    this.visible = !!spot && !!this.material.uniforms.mark.value.image;
    if (!this.visible) return;
    const { s, side, x, y, angle, yaw } = spot;
    turn(this.position.set(x, y, -s), angle).sub(origin);
    this.rotation.set(0, yaw, angle, 'ZYX');
    if (this.shoulder) {
      this.shoulder.rotation.y = -yaw;
      this.shoulder.scale.x = side;
    }
  }
  dispose() {
    this.material.uniforms.mark.value.dispose();
  }
}
