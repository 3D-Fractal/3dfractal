import { GlassStage, T, instances, addInstance, cutBox } from '../shared/glass.js';
import { reduced, text } from '../shared/interface.js';
import { suit, rank } from './rules.js';
import { WIDTH, HEIGHT, ranks, atlas, cardShape, cardShader, castShader, slotsMap, slotShader } from './cards.js';

const width=14.56, height=12.25, spacing=1.96;
const clamp=T.MathUtils.clamp, mix=T.MathUtils.lerp;
const suits=text(['spader','hjärter','klöver','ruter'],['spar','hjerter','kløver','ruter'],['spades','hearts','clubs','diamonds']);

// A fixed mid-game display, using each card exactly once.
function display() {
  const piles=[
    [], [15,35,38], [0], [13,14], [26], [39,40,41],
    [12,24,36,48], [21,33,45,5], [9,47,7], [37,49],
    [18,4,16], [6,44], [25],
  ];
  const hidden=Array(13).fill(0);
  const shown=new Set(piles.flat());
  const rest=Array.from({length:52},(_,i)=>i).filter(id=>!shown.has(id));
  for(let i=6;i<=12;i++){
    hidden[i]=i-6;
    piles[i].unshift(...rest.splice(0,i-6));
  }
  piles[0]=rest;
  hidden[0]=rest.length;
  return {piles,hidden};
}

function anchor(pile,h) {
  const column=pile<2 ? pile : pile<6 ? pile+1 : pile-6;
  const x=(column-3)*spacing;
  const y=h/2-.53-HEIGHT/2-(pile<6?0:HEIGHT+.43);
  return {x,y};
}

function layout(game,h) {
  const result=[];
  game.piles.forEach((pile,p)=>{
    const origin=anchor(p,h);
    const hidden=game.hidden[p], visible=Math.max(0,pile.length-hidden-1);
    const room=origin.y+h/2-HEIGHT/2-.87;
    const gap=clamp((room-visible*.69)/Math.max(1,hidden),.14,h>14?1.18:.72);
    const spread=clamp((room-gap*hidden)/Math.max(1,visible),.55,h>14?1.39:1.03);
    pile.forEach((id,i)=>{
      const fan=Math.max(0,i-Math.max(0,pile.length-3));
      const x=origin.x+(p===1?.72*fan:0);
      const drop=p<6?i*.006:Math.min(i,hidden)*gap+Math.max(0,i-hidden)*spread;
      result[id]={x,y:origin.y-drop,z:.068+i*(p<6?.022:.06),pile:p,index:i,back:i<hidden};
    });
  });
  return result;
}

export class SolitaireBoard extends GlassStage {
  constructor(action) {
    super(width,height);
    this.action=action;
    this.angles=[-.115,-.565];
    this.top=1.05;
    this.uniforms.grid.value=-2;
    this.uniforms.cards={value:atlas(this.request)};
    this.uniforms.slots={value:slotsMap()};
    this.cards=instances(cardShape(),this.shader(cardShader),52);
    const transparent={transparent:true,depthWrite:false};
    this.shadows=instances(new T.PlaneGeometry(WIDTH+.58,HEIGHT+.58),this.shader(castShader,transparent),52);
    this.slots=instances(new T.PlaneGeometry(WIDTH+.22,HEIGHT+.22),this.shader(slotShader,transparent),13);
    this.slots.renderOrder=-4;
    this.shadows.renderOrder=-2;
    this.board.add(this.slots,this.shadows,this.cards);
    this.ray=new T.Raycaster();
    this.bind();
  }

  show(game,preview) {
    const old=this.game===game && !preview && !this.preview;
    this.game=preview?display():game;
    this.preview=preview;
    this.selected=this.suggestion=this.press=null;
    this.canvas.style.cursor='';
    if(!old) this.cursor=null;
    this.dealing=!old && !preview && game.moves===0 && !reduced.matches;
    this.from=old&&!reduced.matches?this.current:null;
    this.progress=this.from || this.dealing?0:1;
    this.targets=layout(this.game,this.size.y);
    if(this.cursor) this.cursor=this.topCard(this.cursor.pile);
    this.request();
  }

  // Give tall phone layouts more space between cards. Long runs must still
  // expose every rank, even with six concealed cards above the run.
  fit(aspect,tilt){
    const h=this.preview?height:Math.max(
      clamp(Math.floor(width/aspect),height,16),
      ...this.game.piles.slice(6).map((pile,i)=>{
        const hidden=this.game.hidden[i+6];
        return 6.8+hidden*.14+(pile.length-hidden-1)*.56;
      })
    );
    if (h!==this.size.y) {
      this.size.y=h;
      this.uniforms.halfSize.value.y=h/2;
      this.base.geometry.dispose();
      this.base.geometry=cutBox(width,h,.64,.13);
      this.targets=layout(this.game,h);
    }
    super.fit(aspect,tilt);
  }

  hint(move) {
    this.suggestion=move;
    this.selected=null;
    this.cursor=move?{pile:move.from,index:move.index}:null;
    this.request();
  }

  mark(pile,index){
    if(this.preview) return 0;
    const start=this.selected ?? this.suggestion;
    if(start){
      if(start.from===pile && index>=start.index) return 1;
      if(index===this.game.piles[pile].length-1) {
        if(this.selected ? this.game.valid(start.from,start.index,pile) : pile===start.to) return 2;
      }
    }
    return this.cursor?.pile===pile && this.cursor.index===index?3:0;
  }

  animate(dt) {
    if (!this.game) return false;
    this.progress=reduced.matches?1:Math.min(this.progress+dt*(this.dealing?1.9:3.95),1);
    const stock=this.dealing?anchor(0,this.size.y):null;
    const {cards,shadows,slots,press}=this;
    slots.count=cards.count=shadows.count=0;
    for(let p=0;p<13;p++){
      const {x,y}=anchor(p,this.size.y);
      const glyph=p===0?0:p===1?-1:p<6?p-1:5;
      addInstance(slots,x,y,.012,new T.Color(glyph,this.mark(p,-1),0));
    }
    const transform=new T.Matrix4();
    this.current=this.targets.map((target,id)=>{
      const {pile,index}=target;
      let {x,y,z,back}=target,angle=0;
      // Fan out the seven columns on a fresh deal. Taps can interrupt
      // the animation and a restored hand goes directly to its position.
      const deal=stock && pile>=6;
      const delay=deal?(pile-6)*.046+index*.03:0;
      const t=T.MathUtils.smoothstep(this.progress,delay,deal?delay+.54:1);
      const src=deal?{...stock,z:.62+index*.06,back:true,pile:0}:this.from?.[id];
      if(src && t<1){
        const flip=src.back!==back;
        const arc=Math.sin(t*Math.PI);
        x=mix(src.x,x,t);
        y=mix(src.y,y,t);
        z=mix(src.z,z,t);
        if (flip) {
          angle=(back?-1:1)*(t<.5?t:t-1)*Math.PI;
          if(t<.5) back=src.back;
        }
        if(flip || src.pile!==pile || src.dragged) z+=arc*(flip?1.24:.68);
      }
      const dragged=press?.moving && press.pile===pile && index>=press.index;
      if(dragged) {
        x=target.x+press.dx;
        y=target.y+press.dy;
        z=target.z+1.24;
        angle=0;
      }
      const color=new T.Color(back?52:id,this.mark(pile,index),0);
      if(!angle) addInstance(shadows,x+.018,y-.064,z-.031,color);
      transform.makeRotationY(angle).setPosition(x,y,z);
      cards.setMatrixAt(id,transform);
      cards.setColorAt(id,color);
      return {x,y,z,back,dragged};
    });
    cards.count=this.current.length;
    cards.instanceMatrix.needsUpdate=cards.instanceColor.needsUpdate=true;
    if (this.progress===1) {
      this.from=null;
      this.dealing=false;
    }
    return this.progress<1;
  }

  // Intersect the raised cards in table space so a tap on the exposed
  // strip of a long run picks precisely that card, even as the camera tilts.
  point(event,z=0) {
    const rect=this.canvas.getBoundingClientRect();
    this.ray.setFromCamera({
      x:2*(event.clientX-rect.left)/rect.width-1,
      y:1-2*(event.clientY-rect.top)/rect.height,
    },this.camera);
    const ray=this.ray.ray.applyMatrix4(this.board.matrixWorld.clone().invert());
    return ray.at((z-ray.origin.z)/ray.direction.z,new T.Vector3());
  }

  topCard(pile){
    return {pile,index:this.game.piles[pile].length-1};
  }

  pick(e,drop=false) {
    const base=this.point(e);
    const col=clamp(Math.round(base.x/spacing)+3,0,6);
    if(Math.abs(base.x)>width/2+.32 || Math.abs(base.y)>this.size.y/2+.32) return null;
    if(base.y>anchor(6,this.size.y).y+HEIGHT/2+.19) {
      return this.topCard(col<3?Math.min(1,col):col-1);
    }
    const p=col+6;
    if(drop) return this.topCard(p);
    const cards=this.game.piles[p];
    for(let index=cards.length-1;index>=0;index--){
      const {x,y,z}=this.targets[cards[index]];
      const hit=this.point(e,z+.027);
      if(Math.abs(hit.x-x)<=spacing/2 && Math.abs(hit.y-y)<=HEIGHT/2) return {pile:p,index};
    }
    return {pile:p,index:-1};
  }

  activate(hit) {
    const prev=this.selected;
    this.selected=this.suggestion=null;
    this.request();
    if(!hit) return;
    const {pile,index}=hit;
    if(pile===0){
      this.action({from:0,index,to:1});
      return;
    }
    if(prev && prev.from===pile && prev.index===index){
      const to=this.game.quick(pile,index);
      if(to>=0) this.action({...prev,to});
    } else if(prev && this.game.valid(prev.from,prev.index,pile)) {
      this.action({...prev,to:pile});
    } else if(index>=this.game.hidden[pile]) {
      this.selected={from:pile,index};
    }
  }

  key(e){
    if(this.preview || this.game.won || e.ctrlKey || e.altKey || e.metaKey) return;
    if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(e.key)) return;
    e.preventDefault();
    let {pile,index}=this.cursor ?? this.topCard(0);
    if(e.key==='Enter' || e.key===' '){
      if(e.repeat) return;
      this.cursor={pile,index};
      this.activate(this.cursor);
      this.cursor ??= this.topCard(pile);
    } else {
      if(e.key==='ArrowLeft' || e.key==='ArrowRight') {
        pile=(13+pile+(e.key==='ArrowLeft'?-1:1))%13;
        index=this.topCard(pile).index;
      } else if(pile>=6 && index>=0) {
        index=clamp(index+(e.key==='ArrowUp'?-1:1),this.game.hidden[pile],this.topCard(pile).index);
      }
      this.cursor={pile,index};
    }
    const id=this.game.piles[this.cursor.pile][this.cursor.index];
    const label=this.cursor.pile===0?text('Talong','Bunke','Stock')
      : this.cursor.pile<6?text('Övre hög','Øvre bunke','Upper pile')+' '+this.cursor.pile
      : text('Kolumn','Kolonne','Column')+' '+(this.cursor.pile-5);
    const card=id===undefined||this.cursor.pile===0?'':', '+suits[suit(id)]+' '+ranks[rank(id)-1];
    this.canvas.setAttribute('aria-label',label+card);
    this.request();
  }

  bind(){
    const c=this.canvas;
    c.onkeydown=e=>this.key(e);
    c.onpointerdown=e=>{
      if(this.preview || this.game.won || !e.isPrimary || e.button!==0) return;
      e.preventDefault();
      c.focus({preventScroll:true});
      c.setPointerCapture(e.pointerId);
      this.cursor=null;
      const hit=this.pick(e);
      this.press={...hit,id:e.pointerId,x:e.clientX,y:e.clientY,start:this.point(e,1.24)};
    };
    c.onpointermove=e=>{
      const p=this.press;
      if(!p || p.id!==e.pointerId || !(p.pile>0) || p.index<this.game.hidden[p.pile]) return;
      if(!p.moving && Math.hypot(p.x-e.clientX,p.y-e.clientY)<6) return;
      p.moving=true;
      this.selected={from:p.pile,index:p.index};
      const pos=this.point(e,1.24);
      p.dx=pos.x-p.start.x;
      p.dy=pos.y-p.start.y;
      c.style.cursor='grabbing';
      this.request();
    };
    c.onpointerup=e=>{
      const p=this.press;
      if(!p || p.id!==e.pointerId) return;
      this.press=null;
      c.style.cursor='';
      if(!p.moving) {
        this.activate(p.pile===undefined?null:p);
        return;
      }
      const to=this.pick(e,true)?.pile;
      if(this.game.valid(p.pile,p.index,to) && this.action({from:p.pile,index:p.index,to})) return;
      this.show(this.game,false);
    };
    c.onlostpointercapture=c.onpointercancel=()=>{
      if(this.press) this.show(this.game,false);
    };
    c.oncontextmenu=e=>e.preventDefault();
  }
}
