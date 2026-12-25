import { T, cutBox } from '../shared/glass.js';
import { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING } from './rules.js';

// Each profile is measured from the foot towards the finial. The board
// lies in XY, so the axis of rotation is the local Z axis.
function turned(profile) {
  const points = profile.map(([r,h]) => new T.Vector2(r,h));
  return new T.LatheGeometry(points,40).rotateX(Math.PI/2);
}
function bead(r,x,y,z) {
  return new T.SphereGeometry(r,22,15).translate(x,y,z);
}
function ribbon(points,radius) {
  const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
  return new T.TubeGeometry(path,16,radius,8);
}

// The knight has a carved silhouette, a rounded cheek and muzzle, and
// separate locks following the curve of the mane on both sides.
function horse(parts) {
  const outline = new T.Shape();
  outline.moveTo(-.22,.26);
  outline.bezierCurveTo(-.41,.64,-.34,1.05,-.05,1.18);
  outline.lineTo(-.032,1.29);
  outline.lineTo(.075,1.18);
  outline.quadraticCurveTo(.22,1.13,.245,1.017);
  outline.lineTo(.385,.83);
  outline.quadraticCurveTo(.414,.74,.30,.725);
  outline.lineTo(.06,.847);
  outline.bezierCurveTo(-.066,.672,.214,.505,.22,.26);
  outline.closePath();
  const body = new T.ExtrudeGeometry(outline,{
    depth:.155,bevelEnabled:true,bevelSegments:4,bevelSize:.043,bevelThickness:.055,curveSegments:12,
  });
  body.translate(0,0,-.0775).rotateX(Math.PI/2);
  // Round the flanks and taper towards the muzzle. This gives the neck
  // curved reflections in both the low display view and the playing view.
  const p = body.attributes.position;
  for (let i=0; i<p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const belly = Math.max(0,1-((x+.046)/.33)**2)*Math.max(0,1-((z-.43)/.56)**2);
    p.setY(i,p.getY(i)*(1+.58*belly-.27*Math.max(0,x)));
  }
  body.computeVertexNormals();
  parts.push(body);
  parts.push(bead(.205,-.052,0,.953).scale(1,.76,1));
  parts.push(bead(.14,.052,0,.97).scale(1,1.18,1));
  parts.push(bead(.106,.314,0,.821).scale(1,1.4,1));
  for (const side of [-1,1]) {
    parts.push(bead(.036,.162,side*.136,1.048));
    parts.push(bead(.022,.361,side*.129,.843));
    parts.push(ribbon([[.1,.14*side,1.12],[.17,.15*side,1.105],[.23,.132*side,1.04]],.016));
    for (let i=0;i<6;i++) {
      const x = -.015-.278*Math.sin(i*.263), z = 1.22-i*.079;
      parts.push(ribbon([[x,.055*side,z],[x-.081,.115*side,z-.09],[x-.115,.072*side,z-.18]],.035));
    }
  }
}

// Combine the individual cuts into one instanced draw per piece type.
function join(parts) {
  const positions = [], normals = [];
  for (const part of parts) {
    const {position,normal} = part.attributes;
    const count = part.index?.count ?? position.count;
    for (let i=0; i<count; i++) {
      const k = part.index ? part.index.getX(i) : i;
      positions.push(position.getX(k),position.getY(k),position.getZ(k));
      normals.push(normal.getX(k),normal.getY(k),normal.getZ(k));
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  return g;
}

export function model(type) {
  const parts = [turned([
    [0,0],[.309,0],[.344,.016],[.356,.039],[.356,.075],[.339,.098],
    [.307,.112],[.302,.132],[.329,.143],[.333,.161],[.319,.18],
    [.276,.204],[.251,.237],[.249,.253],[.265,.272],[.253,.293],[0,.293],
  ])];
  if (type===KNIGHT) {
    horse(parts);
  } else if (type===ROOK) {
    parts.push(turned([[0,.278],[.25,.278],[.214,.32],[.185,.65],[.186,.786],
      [.242,.812],[.263,.834],[.28,.889],[.28,.928],[.255,.946],[0,.946]]));
    for (let i=0;i<7;i++)
      parts.push(cutBox(.152,.124,.151,.016).translate(0,.213,.989).rotateZ(2*Math.PI*i/7));
  } else {
    const h = type===PAWN ? .552 : type===BISHOP ? .813 : type===QUEEN ? .945 : 1.025;
    parts.push(turned([[0,.275],[.243,.275],[.202,.311],[.153,.388],[.122,h-.09],
      [.125,h-.042],[.16,h-.02],[.21,h],[.219,h+.027],[.216,h+.053],
      [.182,h+.074],[.159,h+.082],[.166,h+.104],[.15,h+.129],[0,h+.129]]));
    if (type===PAWN) parts.push(bead(.203,0,0,.827));
    if (type===BISHOP) {
      parts.push(turned([[0,.9],[.164,.925],[.206,.97],[.215,1.03],[.199,1.104],
        [.155,1.173],[.082,1.249],[.039,1.302],[0,1.312]]),bead(.064,0,0,1.34));
    }
    if (type===QUEEN) {
      const crown = turned([[0,1.032],[.141,1.032],[.163,1.14],[.246,1.288],
        [.268,1.363],[.24,1.369],[.16,1.243],[0,1.196]]);
      const p = crown.attributes.position;
      for (let j=0; j<p.count; j++) if (p.getZ(j)>1.35) {
        const angle = Math.atan2(p.getX(j),p.getY(j));
        p.setZ(j,p.getZ(j)+.047*Math.cos(8*angle));
      }
      crown.computeVertexNormals();
      parts.push(crown,bead(.114,0,0,1.334));
      for (let i=0;i<8;i++) {
        const a = i*Math.PI/4;
        parts.push(bead(.053,.25*Math.sin(a),.25*Math.cos(a),1.412));
      }
    }
    if (type===KING) {
      parts.push(turned([[0,1.124],[.141,1.124],[.161,1.18],[.224,1.32],
        [.238,1.375],[.224,1.404],[.106,1.434],[0,1.434]]));
      parts.push(cutBox(.102,.105,.433,.015).translate(0,0,.196).rotateX(-.31).translate(0,0,1.422));
      parts.push(cutBox(.351,.115,.103,.016).translate(0,0,.27).rotateX(-.31).translate(0,0,1.422));
    }
  }
  const result = join(parts);
  if (type===PAWN) result.scale(.84,.84,.87);
  if (type===KING || type===QUEEN) result.scale(1.07,1.07,1);
  return result;
}
