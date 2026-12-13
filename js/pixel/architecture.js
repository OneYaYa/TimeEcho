import {shade} from './mesh.js';
const oak=0x603345, ink=0x291e39, chalk=0xeac58a, gold=0xefaa54, blue=0x454582;
const sides=[-1,1];
export function clock(m,x,y,z,r,hands=true) {
  [ink,0xc5834b,0xfac765,0x513146,0xffde8d].forEach((c,i)=>m.disc(x,y+i*.25,z,r*[1.14,1.1,1.04,.98,.91][i],c,36));
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,s=Math.sin(a)*r,t=Math.cos(a)*r;
    m.beam(x+s*.82,y+1.5,z+t*.82,x+s*.68,z+t*.68,i%3===0?3:1.8,.25,oak);
  }
  if(!hands)return;
  m.beam(x,y+2,z,x-r*.5,z+r*.41,r*.1,.6,ink);
  m.beam(x,y+2,z,x+r*.56,z+r*.52,r*.09,.6,ink);
  m.disc(x,y+3,z,r*.12,ink);
}
function arch(m,x,y,z,w,h,c){
  m.panel(x,y,z,w,h-w*.47,c);
  m.disc(x,y,z+h-w*.5,w*.5,c);
}
export function windowPane(m,x,y,z,w,h,glass=0xffbd67,stone=false) {
  arch(m,x,y,z,w+8,h+5,stone?chalk:oak);
  arch(m,x,y+.2,z,w+4,h+2,ink);
  arch(m,x,y+.5,z+1,w,h-1,glass);
  m.panel(x,y+.8,z+1,w,h*.31,shade(glass,36));
  m.panel(x,y+1,z,2,h,oak);
  for(const t of [.34,.68])m.panel(x,y+1,z+h*t,w,2,oak);
  m.box(x,y+1,z-4,w+11,7,4,stone?0xa57777:0x7d3d42);
}
export function door(m,x,y,z,w=38,h=62,open=false){
  arch(m,x,y,z,w+12,h+7,0x613545);
  arch(m,x,y+.4,z,w+6,h+3,0xe0a561);
  arch(m,x,y+1,z,w,h,ink);
  arch(m,x,y+1.2,z,w-6,h-3,open?0x251933:0xe88c46);
  if(!open){
    for(let n=-2;n<=2;n++)m.panel(x+n*w*.174,y+1.5,z,w*.16,h-w*.49,shade(0x8f4842,n*5));
    for(let i=1;i<=3;i++)m.panel(x,y+2,z+i*(h-w*.5)/3,w-1,3,oak);
    m.disc(x+w*.24,y+3,z+19,2.7,0xffcf66);
    m.panel(x,y+1.6,z+h-w*.47,2,w*.4,ink);
  }
  for(const s of sides)m.box(x+s*(w/2+4),y,z,5,9,h-w/2,0x835057);
  m.box(x,y+4,z,w+14,14,4,0xb17b67);
}
function roof(m,x,y,z,w,d,h,c) {
  // Gable with two tiled, pitched planes and a raised ridge cap.
  const f=y+d/2;
  m.face([[x-w*.47,f-4,z],[x+w*.47,f-4,z],[x,f-4,z+h]],0xdda779,false);
  for(const k of sides){
    const top=(u,v,off=0)=>[x+k*w*.5*u,y+d*(v-.5),z+h*(1-u)+off];
    const rows=Math.max(4,Math.ceil(h/7)),cols=Math.ceil(d/12);
    for(let r=0;r<rows;r++){
      const a=r/rows,b=(r+1)/rows;
      for(let i=0;i<=cols;i++){
        const l=Math.max(0,(i-(r%2)*.5)/cols),t=Math.min(1,(i+1-(r%2)*.5)/cols);
        const col=shade(c,(m.rand()-.5)*19-(k>0?17:0));
        m.face([top(a,l),top(a,t),top(b,t),top(b,l)],col,false);
        m.face([top(b-.028,l,.4),top(b-.028,t,.4),top(b,t,.4),top(b,l,.4)],shade(col,-16),false);
      }
    }
    m.beam(x,y+d/2,z+h,x+k*w/2,z,10,10,ink);
    m.beam(x,f+4,z+h+1,x+k*w/2,z+1,5,5,shade(c,21));
    m.beam(x,f+7,z+h+3,x+k*w/2,z+3,2,2,0xf3ad76);
    m.beam(x,f-3,z+2,x+k*w*.27,z+h*.39,4,3,oak);
    m.box(x+k*(w/2-2),y,z-6,7,d+5,7,ink);
  }
  m.box(x,y,z+h-3,7,d+9,6,shade(c,17));
  m.box(x,f-4,z,5,4,h-4,oak);
}
function spire(m,x,y,z,r,h,c,n=8){
  m.lathe(x,y,z,r,r-6,8,ink,n);
  for(let i=0;i<9;i++){
    const radius=t=>r*(1-t)*(.98-.32*t);
    m.lathe(x,y,z+i*h/9,radius(i/9)+1,radius((i+1)/9),h/9,shade(c,i%2?5:-3),n);
  }
  m.lathe(x,y,z+h-5,3,1,20,gold);
  m.lathe(x,y,z+h,4,3,5,0xffd981);
}
function masonry(m,y,w,h,base) {
  for(let i=0;i<h*w/190;i++){
    const x=(m.rand()-.5)*(w-10),z=Math.floor(m.rand()*h/7)*7;
    m.panel(x,y+.2,z,5+m.rand()*9,5,shade(base,(m.rand()-.6)*34));
  }
}
function tower(m,light=false){
  if(light){
    for(let i=0;i<6;i++)m.lathe(0,0,i*27,49-i*3,46-i*3,27,[0xb65456,0xd9bdab][i%2]);
    for(const z of [42,100,146])windowPane(m,0,46-z/9,z-20,10,20,0xffdc84);
    m.lathe(0,0,160,35,48,13,ink);m.lathe(0,0,173,32,32,36,0xffd778);
    for(let i=0;i<10;i++)m.box(Math.sin(i*.628)*33,Math.cos(i*.628)*33,168,3,3,44,oak);
    m.lathe(0,0,207,40,40,5,ink);spire(m,0,0,212,40,34,0xb4455a);
    return;
  }
  const stone=0xad8486;
  m.box(0,0,0,136,76,196,stone);
  masonry(m,38,136,190,stone);
  for(const z of [5,14,83,95,185,195]){
    m.box(0,0,z,146,85,6,z%2?0x6c536d:0x554160);
    m.box(0,0,z+5,150,89,3,0xd9a67a);
  }
  for(const s of sides) {
    for(const d of sides){
      m.box(63*s,32*d,0,16,18,209,0x775570);
      for(let z=0;z<201;z+=21)m.box(63*s,32*d,z,18,20,4,0xc59687);
      spire(m,63*s,32*d,204,16,44,blue,4);
    }
    windowPane(m,42*s,40,35,12,37,0xffca73,true);
    windowPane(m,48*s,40,121,7,46,0x5d4873,true);
  }
  door(m,0,41,1,39,71);
  clock(m,0,44,143,37,false);
  m.box(0,0,199,94,75,32,0x765070);
  for(let x=-35;x<40;x+=14)windowPane(m,x,39,203,7,23,0xffcd7f);
  m.box(0,0,228,108,87,7,ink);
  spire(m,0,0,234,79,94,0x3f4379,4);
  windowPane(m,0,41,238,13,23,0xffb957);
  for(let x=-54;x<=54;x+=12)m.box(x,44,193,4,4,19,0x51405b);
  m.box(0,44,210,118,4,3,gold);
}
const houses={
  lakeside_inn:[246,90,121,0x884666,0xe3a06e],
  inn_shed:[117,63,58,0x4b536d,0xb07758],
  silver_salt_studio:[210,80,114,0x3e6684,0xa4c2b5],
  frame_shop:[175,82,87,0x8e4a68,0xe5a374],
  bakery:[156,79,88,0xaa5058,0xf2b974],
  bookbinder:[156,79,90,0x4a577a,0xb4999e],
  town_archive:[196,90,130,0x42688b,0xb59090],
  harbor_control:[170,78,96,0x477b83,0xd3a883],
  chapel_tower:[194,99,156,0x525085,0xbc9c9e]
};
export function building(m,type){
  if(type==='master_clock_tower'||type==='lighthouse_watchtower')return tower(m,type==='lighthouse_watchtower');
  const [w,d,h,slate,wall]=houses[type],y=d/2,grand=['town_archive','chapel_tower'].includes(type);
  const trim=grand?0x826079:0x673244, tall=h>105;
  m.box(0,0,0,w,d,h,wall);masonry(m,y,w,h,wall);
  for(const z of [0,7,h-7,...(tall?[64,70]:[])]){
    m.box(0,0,z,w+5,d+6,6,trim);
    m.box(0,0,z+4,w+6,d+7,2,0xd28460);
  }
  for(let i=0;i<=6;i++) {
    const x=(w-4)*(i/6-.5);
    if(i!==3||tall)m.box(x,y, i===3?66:0,6,6,i===3?h-66:h,trim);
    if(i%3!==0) {
      windowPane(m,x-(i<3?1:-1)*w/12,y+1,25,w*.095,grand?68:29,grand?0x86c6e2:0xffbc68,grand);
      if(tall&&!grand)windowPane(m,x-(i<3?1:-1)*w/12,y+1,77,w*.085,h-84);
    }
  }
  for(const k of sides){
    for(let j=0;j<3;j++)m.box(k*w/2,(j-1)*(d/2-2),0,5,6,h,trim);
    if(tall&&!grand)m.beam(k*w*.15,y+2,73,k*3,h-6,4,3,oak);
  }
  door(m,0,y+4,1,grand?42:33,grand?80:57);
  roof(m,0,0,h,w+22,d+20,grand?90:65,slate);
  windowPane(m,0,y+9,h+10,grand?25:19,grand?45:27,0xffbd6d,true);
  if(grand){
    for(const k of sides){
      m.box(k*w*.46,6,0,30,d+5,h+26,0x997581);
      windowPane(m,k*w*.46,y+11,64,13,55,0xffbc6d,true);
      spire(m,k*w*.46,6,h+26,38,type==='chapel_tower'?112:60,slate,4);
    }
    if(type==='chapel_tower'){
      m.box(0,0,h+75,6,5,48,gold);
      m.box(0,0,h+107,28,5,5,gold);
      clock(m,0,y+11,125,23);
    }
  }else{
    m.box(-w*.28,-8,h+6,20,22,68,0x994f4c);
    m.box(-w*.28,-8,h+68,28,26,8,oak);
    if(type!=='inn_shed'){
      for(const s of sides){
        for(let i=0;i<7;i++){
          const x=s*w*.318+w*.047*(i-3);
          const c=i%2?0xffcf88:slate;
          m.face([[x-6,y+2,61],[x+6,y+2,61],[x+6,y+23,50],[x-6,y+23,50]],c,false);
          m.panel(x,y+23,44,11,7,c);
        }
        m.box(s*w*.318,y+7,14,w*.295,16,9,0x884744);
        for(let n=0;n<30;n++){
          const x=s*w*.318+(m.rand()-.5)*w*.29;
          m.box(x,y+6+m.rand()*10,21,5,6,3+m.rand()*7,[0xf86b81,0xfca855,0x3e725c,0x739949][n%4]);
        }
      }
    }
  }
}

