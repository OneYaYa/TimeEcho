import {canvas,css,Mesh,shade} from './mesh.js';
import {box,line,oval} from './terrain.js';

// The screen anchor is always the floor contact between the boots. Clothing,
// accessories and animation never displace the collision or interaction point.
export const FOOT_X=32, FOOT_Y=57, ACTOR_HEIGHT=53;
const cache=new Map();
const atlas=['player','dorothea','arthur','beatrice','conrad','elias','florence','ada','mara'];
export function portrait(node,person){
  const index=Math.max(0,atlas.indexOf(person?.id||'player'));
  // Crop within each cell to exclude the neighboring portrait at all CSS scales.
  node.classList.add('portrait');
  node.style.backgroundPosition=((8+418*(index%3))/8.52)+'% '+((6+418*Math.floor(index/3))/8.52)+'%';
}
const cast={
  // hair shadow, light, rim, skin, coat, accent, height adjustment
  player:   [0x232039,0x444065,0x719dc9,0xffba84,0x273c72,0xe03239,0],
  dorothea: [0x793138,0xb85738,0xff9851,0xed9c66,0x9b3e4a,0xf1ad41,-2],
  arthur:   [0x402633,0x754338,0xdeae82,0xd99060,0x244556,0xe2b977,2],
  beatrice: [0x4a2334,0x853f35,0xe18a59,0xf4ab7a,0x6c366b,0xf4c573,0],
  conrad:   [0x45404c,0x81747b,0xd1b79e,0xc4744e,0x164753,0xef922b,2],
  elias:    [0x713733,0xaf5c35,0xf6ae5e,0xffbe87,0x526143,0xdfb25f,1],
  florence: [0x261e35,0x493057,0x956698,0xb46449,0x433768,0xd3a3e9,0],
  ada:      [0x88333a,0xd85330,0xff9351,0xfbb984,0x38506f,0xf5bb61,0],
};
const ink='#181326',gold='#ffbf51',cream='#fff0ba';
const sides=[-1,1];
class Figure extends Mesh {
  // A shallower oblique view keeps faces readable at gameplay resolution.
  project(x,y,z){
    const depth=x*this.s+y*this.c;
    return [x*this.c-y*this.s,depth*.31-z,depth+z*.31];
  }
  // Elliptical sections form a tapered, articulated lower body.
  section(a,b,color,n=8){
    const at=([x,y,z,rx,ry],i)=>[x+Math.cos((i+.5)*Math.PI*2/n)*rx,y+Math.sin((i+.5)*Math.PI*2/n)*ry,z];
    const top=[];
    for(let j=0;j<n;j++){
      const p=at(b,j);top.push(p);
      this.face([at(a,j),at(a,j+1),at(b,j+1),p],color);
    }
    this.face(top,color);
  }
  strap(x,z,u,v,y,width,color){this.beam(x,y,z,u,v,width,.6,color);}
}
function body(id,facing,frame,running){
  const side=facing==='right',back=facing==='up';
  const m=new Figure(back?Math.PI:side?-Math.PI/2:0);
  const [,,,skin,coat,trim,height]=cast[id];
  const dress=['beatrice','dorothea','ada'].includes(id);
  const bulky=id==='conrad',sleeve=id==='arthur'?0xf2d5ab:coat;
  const stride=[0,.78,1,0,-.78,-1][frame], arc=[0,.8,.18,0,.8,.18][frame];
  const bob=frame%3===2?1:0;
  const shoulder=24+height+bob,neck=shoulder+4,hip=14+height+bob;
  const wt=bulky?10:id==='dorothea'?9:8, thick=bulky?6:5;
  const lean=running?2:0;
  for(const k of sides){
    const swing=k*stride*(running?7:5);
    const lift=(frame>0&&frame<3?k===1:k===-1)?Math.round(arc*(running?5:3)):0;
    const x=k*(bulky?4:3.55),y=swing;
    m.section([x,y,lift+3,3,3],[x*.86,swing*.36,hip+1,3.8,3.4],id==='elias'?0x693c37:0x282139);
    m.section([x,y+.8,lift+1,3.4,4.4],[x,y+1,lift+3,3.4,4.6],0x25192d);
    m.section([x,y+1,lift+3,3.3,4.4],[x,y,lift+6,2.9,3],0x834238);
    m.section([x,y,lift+6,3,3],[x,y,lift+7,3,3],0xd38243);
  }
  const waist=[0,lean*.35,hip+4,6.9,4.8],rib=[0,lean,shoulder,wt,thick];
  const bottom=dress?6:bulky||id==='florence'?10:hip-1;
  m.section([0,0,bottom,dress?11:wt+1,dress?7:thick],[0,0,bottom+1.4,dress?10.9:wt+.8,dress?7:thick],dress?trim:0x452438);
  m.section([0,0,bottom+1.4,dress?10.9:wt+.8,dress?7:thick],waist,coat);
  m.section(waist,rib,coat);m.section(rib,[0,lean,neck,4.3,4],shade(coat,8));
  m.section([0,lean*.35,hip+1,7.5,5.3],[0,lean*.35,hip+3,7.35,5.3],0x512a32);
  m.section([0,lean,neck-1,4,3.5],[0,lean,neck+3,4,3.5],skin);
  for(const k of sides){
    const shoulderX=k*(wt-.65);
    const hy=-k*stride*(running?6:4)+lean;
    const hz=hip+(running?3:1)+Math.abs(hy)*.35;
    const elbow=[k*(wt+1),hy*.6,shoulder-4,2.8,3.2];
    const hand=[k*(wt+1),hy,hz,2.25,2.2];
    m.section(elbow,[shoulderX,lean,shoulder+.6,3,3.4],sleeve);
    m.section(hand,elbow,sleeve);
    m.section([hand[0],hy,hz-1,2.4,2.4],hand,trim);
    m.section([hand[0],hy,hz-4,1.75,1.8],[hand[0],hy,hz-1,2,2],skin);
  }
  const front=lean+thick+.6;
  if(!back){
    for(const k of sides){
      m.strap(4*k,neck-1,k,shoulder-3,front,2.4,id==='arthur'?0xffe5bf:shade(coat,40));
      for(const z of [shoulder-4,shoulder-7])m.disc(k*2,front+.3,z,.83,trim,6);
    }
    if(id==='dorothea'){
      m.face([[-7,7,7],[7,7,7],[4,6,neck-1],[-4,6,neck-1]],0xffe4af,false);
      for(const k of sides)m.strap(k*6,neck,k*3,hip+4,7,1.8,0xffeed1);
      m.panel(0,7.3,hip+1,13,2,0xbc674b);
    }
    if(id==='elias'){
      for(const k of sides)m.strap(k*5,neck,k*3,hip+3,front+.4,1,0xcb6a39);
      m.panel(0,front+1.5,hip,11,7,0x1d1829);m.panel(0,front+2,hip+5,11,1,0xf3b877);
      m.disc(0,front+2,hip+3,3,0xda9459);m.disc(0,front+2.5,hip+3,2.1,0x282543);m.disc(-.5,front+3,hip+3.5,1,0x8cddeb);
    }
    if(id==='ada'||id==='beatrice'||id==='florence'){
      m.strap(0,neck,0,hip+2,front,1.4,trim);
      m.disc(0,front+1,shoulder-1,2.4,trim);m.disc(0,front+2,shoulder-1,1.2,0xfff4bd);
      if(id==='florence')for(const k of sides)m.strap(0,neck,k*3,shoulder-2,front+1.5,3,trim);
    }
  }
  if(id==='player'){
    m.strap(-5,hip+1,6,neck,front+1,2.4,0xae5835);
    m.strap(-5,hip+1,6,neck,-5,2.4,0xad5733);
    const sx=-6,sy=side?-3:back?-6:5;
    m.section([sx,sy,hip-3,4,3],[sx,sy,hip+3,4.5,3.4],0x80402d);
    m.section([sx,sy,hip+2,4.6,3.6],[sx,sy,hip+5,4.5,3.6],0xc17538);
    if(!side)m.panel(sx,sy+(back?-3.4:3.4),hip+1,2,2,0xffda71);
    m.section([0,lean,neck-4,6.8,6.2],[0,lean,neck,8,6.4],0xc31c34);
    m.section([0,lean,neck,8.1,6.45],[0,lean,neck+1.8,7.7,6],0xff5439);
  }
  return {mesh:m.bake(),neck};
}

// Pixel polygons are scan-converted on integer rows for clean profiles.
function painter(ctx,ox,oy){
  const b=(x,y,w,h,c)=>box(ctx,ox+x,oy+y,w,h,c);
  const l=(x,y,u,v,c,w=1)=>line(ctx,ox+x,oy+y,ox+u,oy+v,c,w);
  const e=(x,y,w,h,c)=>oval(ctx,ox+x,oy+y,w,h,c);
  function p(color,xy,outline=null){
    const ys=xy.filter((_,i)=>i%2),n=xy.length;
    for(let y=Math.min(...ys);y<=Math.max(...ys);y++){
      const a=[];
      for(let i=0;i<n;i+=2){
        const j=(i+2)%n,y0=xy[i+1],y1=xy[j+1];
        if((y0<=y&&y1>y)||(y1<=y&&y0>y))a.push(Math.round(xy[i]+(y-y0)*(xy[j]-xy[i])/(y1-y0)));
      }
      a.sort((u,v)=>u-v);
      for(let j=1;j<a.length;j+=2)b(a[j-1],y,a[j]-a[j-1]+1,1,color);
    }
    if(outline)for(let i=0;i<n;i+=2)l(xy[i],xy[i+1],xy[(i+2)%n],xy[(i+3)%n],outline);
  }
  return {b,l,e,p};
}
function head(ctx,id,side,back,y,blink,pre){
  const {b,l,e,p}=painter(ctx,FOOT_X+(side?1:0),y);
  const [h0,h1,h2,tone]=cast[id],hair=css(h0),shine=css(h1),rim=css(h2);
  const skin=css(tone,12),shadow=css(tone,-34);
  const long=id==='ada',bob=id==='florence',braid=id==='dorothea',bun=id==='beatrice';
  const hero=id==='player',messy=id==='elias',cap=id==='conrad',beard=cap||id==='arthur';
  if(pre){
    if(long){
      p(hair,[-11,9,9,9,12,23,14,31,9,28,6,33,0,30,-6,34,-10,30,-15,33,-13,24],ink);
      p(shine,[-10,13,-8,14,-8,24,-12,30,-11,25]);
      l(-12,20,-14,29,rim);
    }
    if(bob){e(0,16,13,7,ink);e(0,15,12,7,hair);}
    return;
  }
  if(bun){
    const x=side?-8:-5;
    e(x,5,8,7,ink);e(x,4,7,6,hair);e(x+1,3,5,4,shine);l(x-3,2,x,0,rim);
    l(x-8,1,x+1,5,gold);e(x-9,1,1,1,cream);
  }
  e(0,12,12,11,ink);e(0,12,11,10,hair);
  if(!back){
    const dx=side?4:(long||cap?0:1);
    p(shadow,[-9+dx,9,6+dx,7,9+dx,12,9+dx,18,6+dx,22,2+dx,24,-4+dx,23,-8+dx,20],ink);
    p(skin,[-7+dx,12,6+dx,9,8+dx,14,8+dx,19,5+dx,22,-2+dx,22,-6+dx,19]);
    b(dx-3,22,7,1,skin);
    if(side){b(13,16,2,3,ink);b(12,17,2,2,skin);}
    const ear=side?-3:-9;
    e(ear,17,2,3,ink);e(ear+1,17,2,2,shadow);b(ear,16,2,1,skin);
    if(bob||bun||long)b(ear,20,2,2,gold);
    for(const k of side?[1]:sides){
      const a=dx+k*4+(side?1:0);
      const iris=long?'#358699':hero?'#a56033':bun?'#945789':cap?'#578792':'#88443a';
      const lid=cap||id==='arthur'?16:15;
      b(a-2,13,5,1,hair);
      if(bun||long)b(a-k*2,14,1,1,hair);
      if(cap)b(a-2,14,5,1,rim);
      if(blink)b(a-1,17,3,1,ink);
      else{
        b(a-2,lid+1,5,2,'#fff5de');b(a-1,lid,3,19-lid,ink);b(a,18,2,1,iris);
        if(long||braid||bun)b(a+(k>0?1:-2),lid,2,1,ink);
        b(a-1,lid,1,1,'white');
      }
      b(a-2,19,4,1,braid?'#dc7355':long?'#f18e71':css(tone,-14));
      if(messy||bob||id==='arthur'){
        const frame=bob?'#dda3c2':messy?'#432635':'#9a6d51';
        l(a-3,14,a+3,14,frame);l(a-3,15,a-2,19,frame);
        l(a+3,14,a+2,19,frame);b(a-2,19,5,1,frame);
        if(!side&&k<0)b(a+3,16,3,1,frame);
        if(side)l(-1,16,a-3,15,frame);
        b(a-2,15,1,1,cream);
      }
    }
    b(side?10:dx+1,20,1,1,css(tone,-47));
    b(side?9:dx,21,side?2:3,1,beard?ink:'#8e3f43');
    if(braid||messy){b(side?8:dx-1,20,1,1,'#8e3f43');if(!side)b(dx+3,20,1,1,'#8e3f43');}
    if(bun)b(side?10:dx+1,22,1,1,'#d7635f');
    if(braid)for(const a of [-6,-4,5,7])b(a,19+(a%3===0?0:1),1,1,'#a75036');
    if(beard){
      p(hair,[-8,15,-4,20,0,21,3,19,8,20,11,18,10,23,6,26,1,26,-6,23],ink);
      p(shine,[-5,20,0,22,5,21,10,20,7,24,3,25,-2,23]);
      b(side?7:2,21,4,1,ink);l(-1,22,1,24,rim);
      if(cap){b(3,23,2,3,rim);l(7,22,6,24,rim);}
    }
  }
  if(hero||messy){
    p(hair,[-10,17,-14,16,-11,13,-16,12,-11,9,-14,5,-9,6,-6,2,-2,3,1,0,5,3,10,2,9,5,14,7,11,9,13,13,9,12,7,9,5,13,5,10,0,14,1,10,-5,14,-4,11,-8,16,-8,19],ink);
    p(shine,[-12,11,-6,7,-9,6,0,4,-3,8,5,6,0,11,0,8,-6,12,-4,9]);
    p(shine,[4,3,9,3,8,6,11,8,7,8]);
    l(-13,10,-9,9,rim);b(-6,4,4,1,rim);b(-8,7,2,1,rim);
    if(messy){l(4,3,9,5,rim);l(-2,9,0,7,rim);}
  }else {
    if(long&&!side&&!back){
      p(hair,[-12,13,-11,6,-5,2,2,1,8,4,12,9,11,16,6,12,2,7,1,12,-3,9,-7,14,-10,12],ink);
      p(shine,[-10,12,-9,6,-3,3,4,3,9,6,3,5,1,8,-2,6,-6,10,-6,8]);
      l(-7,8,-5,7,rim);l(6,7,9,10,rim);
    }else{
      const sweep=bun?[7,10,1,8,-4,11,-8,15]:braid||cap?[5,9,2,11,-4,12,-7,14]:[6,8,2,12,-5,15,-6,13];
      p(hair,[-12,14,-11,8,-5,4,2,2,8,4,12,8,12,13,9,12,...sweep,-9,19],ink);
      p(shine,[-11,12,-8,6,-2,4,5,4,8,6,3,6,-1,9,-6,11,-4,9]);
      l(-10,9,-6,6,rim);b(-6,5,5,1,rim);
      if(bun){l(-10,9,3,5,'#ce885b');b(-9,7,3,2,gold);}
    }
    if(id==='arthur'){
      l(-9,13,-5,11,'#c09281',2);l(-10,15,-8,13,'#f2c5a2');
    }
    if(bob||long||bun){
      p(hair,[-10,8,-5,10,-8,15,-8,21,-11,23,-12,17],ink);
      l(-10,11,-10,18,shine,2);l(-11,15,-11,20,rim);
      if(!side){l(10,11,11,19,hair,2);l(10,15,11,20,shine);}
      if(bun||long){b(-9,19,1,3,gold);b(-10,22,3,2,long?'#68efcd':cream);}
    }
  }
  if(back){
    e(0,14,10,9,hair);
    p(shine,[-10,9,-5,12,-6,9,2,13,8,8,9,12,6,16,5,13,2,17,-4,14,-4,16,-9,13]);
    if(long||bob){
      p(hair,[-10,10,11,10,11,long?28:20,6,long?30:22,0,long?36:23,-9,long?30:22]);
      for(let a=-9;a<9;a+=5)l(a,14,a+1,long?28:20,shine);
    }
    if(bun){e(-5,8,7,6,ink);e(-5,8,6,5,shine);l(-12,5,-3,10,gold);}
  }
  if(braid||cap){
    const hat=cap?'#d47720':'#f6b548';
    if(braid){
      const x=side?-10:back?3:-11;
      for(let i=0;i<5;i++){
        const a=x+(i%2)*2;
        e(a,17+i*3,3,3,ink);e(a,17+i*3,2,2,hair);b(a-1,16+i*3,2,2,shine);
      }
      b(x-1,30,4,2,gold);
    }
    const drop=braid?3:0;
    p(hat,[-13,12,-10,6,-5,2,2,1,9,3,12,7,13,11-drop,5,8-drop,-5,12-drop,-11,17],ink);
    p('#ffdb76',[-10,9,-6,4,2,2,7,4,1,4,-5,7]);
    if(cap){
      p('#eb9a31',[-13,11,-9,9,7,6,13,8,13,12,6,10,-5,13,-12,16],ink);
      for(let i=0;i<7;i++)l(-10+i*3,11-Math.round(i*.6),-9+i*3,13-Math.round(i*.6),'#bc5b24');
      l(-8,10,4,8,'#ffd26c');
    }else{p(hat,[-11,9,-16,9,-14,13,-16,17,-11,15,-9,11],ink);b(-13,10,3,2,cream);}
  }
  if(long){
    l(-10,9,4,4,gold);l(4,4,11,7,gold);b(-9,8,3,1,cream);
  }
  if(hero){
    l(-11,9,9,5,ink,3);l(-11,10,9,6,'#a55532');
    if(!back)for(const x of (side?[8]:[-2,7])){
      const z=side?7:x===7?7:6;
      e(x,z,4,4,ink);e(x,z,3,3,gold);e(x,z,2,2,'#25426b');
      b(x-1,z-1,3,2,'#47c2dc');b(x-1,z-2,1,2,'#efffff');b(x+1,z+1,1,1,'#6dd9e3');
    }
    if(back)b(-2,7,5,2,'#db873a');
  }
}
export function actor(person,facing='down',frame=0,running=false,blink=false){
  const id=cast[person?.id]?person.id:'player';
  if(facing==='left'){
    const key=[id,'left',frame,running,blink].join('|');
    if(!cache.has(key)){
      const src=actor(person,'right',frame,running,blink),dst=canvas(src.width,src.height),g=dst.getContext('2d');
      g.translate(src.width,0);g.scale(-1,1);g.drawImage(src,0,0);cache.set(key,dst);
    }
    return cache.get(key);
  }
  const key=[id,facing,frame,running,blink].join('|');
  if(cache.has(key))return cache.get(key);
  const dst=canvas(64,64),c=dst.getContext('2d'),side=facing==='right',back=facing==='up';
  const {mesh,neck}=body(id,facing,frame,running);
  const y=FOOT_Y-neck-23,brush=painter(c,FOOT_X,FOOT_Y-neck);
  head(c,id,side,back,y,blink,true);
  function scarf(){
    const lift=[0,-1,-2,0,1,2][frame]-(running?3:0);
    const end=side?-25:-20;
    brush.p('#ae1937',[-4,0,-11,3,-17,4+lift,end,3+lift,end+3,6+lift,end,9+lift,-12,8+lift,-4,4],ink);
    brush.l(-10,4,-17,5+lift,'#ff5e3a',2);
  }
  if(id==='player'&&!back)scarf();
  c.drawImage(mesh.img,FOOT_X+mesh.left,FOOT_Y+mesh.top);
  if(id==='player'&&back)scarf();
  if(id==='player'&&!back){
    brush.p('#dc1c35',[-7,1,7,1,6,5,1,7,-4,5,-7,5],ink);
    brush.l(-6,2,3,3,'#ff643a',2);
    brush.l(-2,4,5,3,'#fa4732');
  }
  head(c,id,side,back,y,blink,false);
  cache.set(key,dst);
  return dst;
}
