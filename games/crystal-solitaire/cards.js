import { T, light } from '../shared/glass.js';
import { rank, suit } from './rules.js';

export const WIDTH = 1.76, HEIGHT = 2.464;
export const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];

// Normalized silhouettes avoid depending on the device's playing-card font.
const pips = [
  new Path2D('M0 -49 C-17 -29 -46 -9 -46 12 C-46 35 -19 42 -5 22 Q-6 38 -20 48 L20 48 Q6 38 5 22 C19 42 46 35 46 12 C46 -9 17 -29 0 -49Z'),
  new Path2D('M0 47 C-9 35 -48 6 -48 -19 C-48 -50 -15 -55 0 -32 C15 -55 48 -50 48 -19 C48 6 9 35 0 47Z'),
  new Path2D('M-13 -6 A24 24 0 1 1 13 -6 A23 23 0 1 1 5 23 Q7 40 19 48 L-19 48 Q-7 40 -5 23 A23 23 0 1 1 -13 -6Z'),
  new Path2D('M0 -50 L39 0 0 50 -39 0Z'),
];
const crowns = [
  new Path2D('M-42 -34 L0 -45 42 -34 36 8 Q31 28 0 47 Q-31 28 -36 8Z'),
  new Path2D('M-49 -23 L-33 -4 -26 -38 -12 -10 0 -48 12 -10 26 -38 33 -4 49 -23 35 31 -35 31Z'),
  new Path2D('M-49 -31 L-22 -11 -7 -35 -7 -39 -15 -39 -15 -48 -7 -48 -7 -56 7 -56 7 -48 15 -48 15 -39 7 -39 7 -35 22 -11 49 -31 36 34 -36 34Z')
];

function gradient(c, coords, colors) {
  const g = c.createLinearGradient(...coords);
  colors.forEach((color,i) => g.addColorStop(i/(colors.length-1),color));
  return g;
}

function emblem(c, path, x, y, size, fill, stroke) {
  c.save();
  c.translate(x,y);
  c.scale(size/100,size/100);
  c.fillStyle=fill;
  c.fill(path);
  if (stroke) {
    c.strokeStyle=stroke;
    c.lineWidth=1.55;
    c.stroke(path);
  }
  c.restore();
}

function face(c, card) {
  const s=suit(card), r=rank(card);
  const warm=s%2===1;
  const ink=warm?'#9b5209':'#082c60';
  const tones=warm ? ['#914407','#ffc661','#b46817','#f1b65c','#82440b']
    : ['#001840','#326bc1','#06285f','#174994','#021632'];
  c.fillStyle=gradient(c,[8,8,166,268],['#c8dbef','#fbfdff','#dee9f6','#f6fcff','#b8cfe7']);
  c.fillRect(0,0,200,280);
  c.lineWidth=1.5;
  c.strokeStyle='#8fa7c1';
  c.beginPath();
  c.roundRect(6,6,188,268,13);
  c.stroke();
  for (let i=0;i<2;i++) {
    c.save();
    if (i) { c.translate(200,280); c.rotate(Math.PI); }
    c.fillStyle=ink;
    c.font='bold 61px Arial, sans-serif';
    c.textAlign='left';
    c.fillText(ranks[r-1],14,57,69);
    emblem(c,pips[s],161,36,50,ink);
    c.restore();
  }
  // Faceted centre stamps and a silver inlay around the court symbols.
  const jewel=gradient(c,[-41,-26,32,35],tones);
  if (r>10) {
    const silver=gradient(c,[-50,-5,50,14],['#456387','#ffffff','#82a2bf','#ffffff','#6989ab']);
    emblem(c,crowns[r-11],100,139,119,jewel,ink);
    emblem(c,pips[s],100,143,39,silver,'#eaf6ff');
    if(r!==11) {
      c.fillStyle=ink;
      c.fillRect(60,185,80,5);
    }
  } else {
    const n=r===1?123:99;
    emblem(c,pips[s],100,140,n,jewel,ink);
    c.save();
    c.translate(100,140);
    c.scale(n/100,n/100);
    c.clip(pips[s]);
    c.fillStyle='#ffffff36';
    c.fill(new Path2D('M-60 -60 L-13 5 51 -40 4 -55Z M-22 48 L8 1 32 52Z'));
    c.restore();
  }
}

function back(c,logo) {
  c.fillStyle=gradient(c,[0,0,200,280],['#010d26','#1151a1','#042150','#0e4086','#001438']);
  c.fillRect(0,0,200,280);
  const edge=gradient(c,[0,0,185,234],['#6097ca','#ebf7ff','#4977aa','#ebf7ff','#83a8dc']);
  c.strokeStyle=edge;
  for(const inset of [7,13,17]) {
    c.lineWidth=inset===13?2.5:1;
    c.beginPath();
    c.roundRect(inset,inset,200-2*inset,280-2*inset,12);
    c.stroke();
  }
  c.save();
  c.beginPath();
  c.roundRect(19,19,162,242,8);
  c.clip();
  c.globalAlpha=.41;
  c.lineWidth=1.2;
  // Six interlaced guilloche lobes around the 3D Fractal emblem.
  for(let j=0;j<13;j++) {
    c.beginPath();
    for(let i=0;i<=240;i++) {
      const a=i*Math.PI/120, r=75+17*Math.cos(6*a+j*.14)+j*1.6;
      c.lineTo(100+Math.sin(a)*r,127+Math.cos(a)*r);
    }
    c.stroke();
  }
  c.restore();
  if (logo) c.drawImage(logo,49,75,102,102);
  c.fillStyle='#051b42';
  c.fillRect(21,211,158,35);
}

// The complete deck occupies one atlas. Mipmaps keep fine print and the
// filigree stable when the table tilts or a card turns on its edge.
export function atlas(onReady) {
  const canvas=document.createElement('canvas');
  canvas.width=1600;
  canvas.height=1960;
  const c=canvas.getContext('2d');
  function paint(id, draw) {
    c.save();
    c.translate((id%8)*200,Math.floor(id/8)*280);
    draw();
    c.restore();
  }
  for(let id=0;id<52;id++) paint(id,()=>face(c,id));
  paint(52,()=>back(c));
  const texture=new T.CanvasTexture(canvas);
  texture.anisotropy=4;
  const logo=new Image();
  logo.onload=()=>{
    paint(52,()=>back(c,logo));
    texture.needsUpdate=true;
    onReady();
  };
  logo.src='../../icons/brand.svg';
  return texture;
}

export function cardShape() {
  const x=WIDTH/2-.018,y=HEIGHT/2-.018,r=.121;
  const shape=new T.Shape();
  shape.moveTo(-x+r,-y);
  shape.lineTo(x-r,-y);
  shape.quadraticCurveTo(x,-y,x,-y+r);
  shape.lineTo(x,y-r);
  shape.quadraticCurveTo(x,y,x-r,y);
  shape.lineTo(-x+r,y);
  shape.quadraticCurveTo(-x,y,-x,y-r);
  shape.lineTo(-x,-y+r);
  shape.quadraticCurveTo(-x,-y,-x+r,-y);
  return new T.ExtrudeGeometry(shape,{
    depth:.018,bevelSize:.018,bevelThickness:.018,bevelSegments:2,curveSegments:5
  }).translate(0,0,-.009);
}

const cardLight = light + `
  varying vec3 tint;
  const vec2 halfCard=vec2(${WIDTH/2},${HEIGHT/2});
  float distanceToEdge(vec2 p) {
    vec2 d=abs(p)-halfCard+.13;
    return length(max(d,0.))+min(max(d.x,d.y),0.)-.13;
  }
  vec3 accent(float state){
    return state==1.?vec3(1.,.71,.24):state==2.?vec3(.46,.79,1.):snow;
  }
`;

export const cardShader=cardLight + `
  uniform sampler2D cards, brand;
  void main(){
    vec2 p=loc.xy;
    float d=-distanceToEdge(p);
    vec2 uv=clamp(.5+p/(2.*halfCard),.01,.99);
    vec2 cell=vec2(mod(tint.x,8.),6.-floor(tint.x/8.));
    vec3 color=texture2D(cards,(cell+uv)/vec2(8.,7.)).rgb;
    if(tint.x==52.){
      vec2 q=(uv-vec2(.5,.184))*vec2(1.36,8.568)+.5;
      vec4 logo=texture2D(brand,clamp(q,0.,1.));
      if(all(lessThan(abs(q-.5),vec2(.5)))) color=mix(color,snow,logo.a);
    }
    vec3 n=normalize(norm), v=normalize(cameraPosition-at), r=reflect(-v,n);
    float shineLine=shine(r), spec=studio(at+r);
    float edge=1.-smoothstep(.028,.065,d);
    float frost=pow(1.-abs(dot(n,v)),2.);
    vec3 rim=mix(navy,ice,.34+.48*spec+.22*day)+snow*(frost+.48*shineLine);
    color+=snow*(.043*spec+.046*shineLine);
    color=mix(color,rim,edge*.76);
    color+=snow*.7*band(d-.025,.005,.017);
    if(tint.y>0.){
      color=mix(color,accent(tint.y),1.-smoothstep(.062,.092,d));
      if (tint.y==1.) color=mix(color,vec3(1.,.78,.4),.18);
    }
    gl_FragColor=vec4(color,1.);
  }
`;

export const castShader=cardLight+`
  void main(){
    float d=distanceToEdge(loc.xy);
    float fade=1.-smoothstep(.11,.28,d);
    float shade=.66*exp(-10.*max(0.,d))*fade;
    if(tint.y>0.) gl_FragColor=vec4(accent(tint.y),.96*exp(-8.*max(0.,d))*fade);
    else gl_FragColor=vec4(deep,shade);
  }
`;

export function slotsMap() {
  const canvas=document.createElement('canvas');
  canvas.width=1200;
  canvas.height=200;
  const c=canvas.getContext('2d');
  c.fillStyle='white';
  c.strokeStyle='white';
  c.lineWidth=10;
  c.lineCap='round';
  c.beginPath();
  c.arc(100,100,48,-Math.PI*.43,Math.PI*1.19);
  c.stroke();
  c.fill(new Path2D('M38 50 L81 50 58 92 Z'));
  for(let i=0;i<4;i++) emblem(c,pips[i],300+i*200,100,110,'white');
  c.font='500 115px Georgia, serif';
  c.textAlign='center';
  c.fillText('K',1100,140);
  return new T.CanvasTexture(canvas);
}

export const slotShader=cardLight+`
  uniform sampler2D slots;
  void main(){
    float d=distanceToEdge(loc.xy);
    float aa=max(fwidth(d),.004);
    vec3 c=mix(ice,navy,day);
    if(tint.x==2.||tint.x==4.) c=mix(vec3(1.,.85,.56),vec3(.57,.32,.09),day);
    float frame=band(d-.015,.008,aa);
    vec2 uv=loc.xy/1.78+.5;
    float glyph=texture2D(slots,vec2((uv.x+tint.x)/6.,uv.y)).a;
    if(tint.x<0. || uv.y<0. || uv.y>1.) glyph=0.;
    vec3 color=mix(deep,c,.09+.54*frame+.68*glyph);
    float alpha=.14+.63*frame+.68*glyph;
    if(tint.y>0.){
      float selected=band(d-.025,.047,aa);
      color=mix(color,accent(tint.y),.42+.58*selected);
      alpha=.32+.68*max(selected,glyph);
    }
    gl_FragColor=vec4(color,alpha);
  }
`;
