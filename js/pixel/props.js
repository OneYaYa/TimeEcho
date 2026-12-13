import {shade} from './mesh.js';
import {clock,door,windowPane} from './architecture.js';
const timber=0x91473f, dark=0x51293c, planks=0xba6944, ink=0x251b36, gold=0xe79545,
  cream=0xffdd94, brass=0xb86b3f, copper=0x985147, navy=0x433458;
const two=[-1,1];
function light(m,x,y,z,h){
  m.lathe(x,y,z,11,8,5,dark);
  m.lathe(x,y,z+4,3,2,h-5,timber);
  m.lathe(x,y,z+h,9,12,4,navy);
  m.lathe(x,y,z+h+4,7,9,15,0xffd873);
  m.lathe(x,y,z+h+19,12,4,7,navy);
  m.lathe(x,y,z+h+26,3,1,6,gold);
  for(const a of two)m.box(x+a*7,y+2,z+h+3,2,2,17,dark);
}
function book(m,x,y,z,c=0x336068) {
  m.box(x,y,z,19,21,3,c);m.box(x,y,z+2,17,20,3,0xf1c08a);
  m.box(x,y,z+5,19,21,2,c);
  m.box(x-7,y,z+6,1,21,1,gold);
  m.box(x+1,y,z+6,6,2,1,gold);
  m.box(x+4,y+10,z+4,2,7,1,0xe74e42);
}
function papers(m,x,y,z){
  for(let i=0;i<3;i++)m.box(x+i*3-4,y+i*2-4,z+i,22,20,1.2,shade(cream,i*12-23));
  for(let i=0;i<4;i++)m.box(x,y-6+i*3,z+3.4,12-i%2*3,1.3,.6,copper);
  m.box(x+6,y+5,z+3.4,4,4,.6,0xc63438);
}
function bottles(m,x,y,z,num=4) {
  for(let i=0;i<num;i++) {
    const a=x+i*11,h=m.rand()*8+8,c=[0x5d9a94,0xc8514d,0x416c98,0xd68143][i%4];
    m.lathe(a,y,z,5,4.5,h,c,7);m.lathe(a,y,z+h,4.5,2,2,c);
    m.box(a,y,z+h+2,4,4,5,c);m.box(a,y,z+h+6,5,5,3,planks);
    m.panel(a,y+5,z+3,6,4,cream);m.panel(a-2,y+5,z+8,2,3,0xafecce);
  }
}
function table(m,w,d,h){
  for(const i of two)for(const j of two){
    const x=i*(w/2-7),y=j*(d/2-6);
    m.box(x,y,0,8,8,h,dark);m.box(x,y,3,9,9,5,timber);
    m.box(x,y+4,8,4,2,h-8,planks);
  }
  m.box(0,0,h-11,w-8,d-6,9,timber);
  m.box(0,0,h-5,w+2,d+2,5,dark);
  for(let j=0;j<4;j++)m.box(0,(j-1.5)*d/4,h-2,w+4,d/4-.5,3,shade(planks,j%2*9));
  m.panel(0,d/2+2,h-2,w+4,2,0xe8945d);
  for(const i of two) m.panel(i*w/4,d/2-2,h-10,5,3,gold);
}
function shelf(m,w,d,h,wardrobe){
  m.box(0,0,1,w,d,h,dark);m.box(0,0,h-2,w+6,d+8,6,timber);
  m.panel(0,d/2+4,h-1,w+6,2,gold);
  m.panel(0,d/2+1,8,w-8,h-16,ink);
  for(const j of two)m.box(j*(w/2-3),d/2,1,6,8,h-3,timber);
  if(wardrobe){
    for(const a of two) {
      m.panel(a*w/4,d/2+2,6,w/2-7,h-11,timber);
      m.panel(a*w/4,d/2+3,15,w/2-14,h-27,0x733442);
      m.panel(a*w/4,d/2+4,18,w/2-18,h-33,0x995041);
      m.disc(a*5,d/2+6,h*.5,2.8,gold);
    }
  }else{
    for(let z=6;z<h-19;z+=23){
      m.box(0,d/2,z,w,8,4,timber);
      for(let x=-w*.5+6;x<w*.5-6;x+=5){
        const c=[0xbf5742,0x47746b,0x63719c,0xc48545,0x96516c,0x48727b,0x754158][m.rand()*7|0];
        const height=10+m.rand()*9;
        m.panel(x,d/2+2,z+4,4.5,height,c);m.panel(x,d/2+3,z+height,4,1.6,0xf5be77);
      }
    }
  }
}
function gear(m,x,y,z,r){
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,dx=Math.sin(a)*r,dz=Math.cos(a)*r;
    m.beam(x+dx*.75,y,z+dz*.75,x+dx,z+dz,r*.23,4,brass);
  }
  for(const [s,k,c] of [[.86,0,gold],[.73,1,copper],[.6,2,ink]])m.disc(x,y+3+k,z,r*s,c);
  for(let i=0;i<3;i++){
    const dx=r*.62*Math.sin(i*Math.PI/3),dz=r*.62*Math.cos(i*Math.PI/3);
    m.beam(x-dx,y+6,z-dz,x+dx,z+dz,4,2,brass);
  }
  m.disc(x,y+8,z,r*.24,gold);m.disc(x,y+9,z,r*.13,dark);
}
function hearth(m){
  m.box(0,0,0,88,43,80,0x61354c);
  for(let z=0;z<80;z+=10){
    for(let i=0;i<5;i++){
      const x=-36+i*18+(z%20?3:-3);
      m.box(x,21,z,17,7,9,shade(0x8e5451,m.rand()*26));
    }
  }
  m.box(0,1,78,103,56,7,dark); m.box(0,2,84,106,59,4,planks);
  m.box(0,24,0,100,24,8,0x71404a);
  m.disc(0,26,39,31,0xd2865a);m.panel(0,26,8,62,32,0xd2865a);
  m.disc(0,27,36,25,ink);m.panel(0,27,8,50,29,ink);
  for(let i=-3;i<=3;i++)m.lathe(i*6,30,10,7,0,23+m.rand()*16,i%2?0xff772e:0xffce41);
  for(let x of [-12,10])m.box(x,35,7,23,7,7,dark);
  m.box(0,4,87,33,10,25,oakColor);clock(m,0,11,101,12);
  for(const s of two)m.lathe(s*35,12,88,5,4,16+s*3,0xffbe67);
}
const oakColor=0x66314a;
function bed(m){
  m.box(0,0,5,83,87,11,dark);
  m.box(0,-39,8,84,9,43,timber);
  for(const a of two)for(const b of two){
    const h=b>0?31:56;
    m.box(a*40,b*40,1,7,7,h,timber);m.lathe(a*40,b*40,h,6,3,6,gold);
  }
  m.box(0,0,15,77,83,12,0xffd695);
  for(const a of two){
    m.box(a*17,-23,26,30,20,6,0xf7cea4);
    m.box(a*17,-25,32,24,14,3,0xffeed1);
  }
  m.box(0,15,12,82,55,18,0x355181);m.box(0,-8,28,84,10,5,0x557faa);
  for(const y of [-2,32])m.box(0,y,30,80,2,1,gold);
  for(const i of [-1,0,1]){
    for(let j=-3;j<=3;j++)m.box(i*23,15+3*j,30,(4-Math.abs(j))*4,3,1,Math.abs(j)%2?0x638fb1:0xe0a35e);
  }
  m.box(0,42,5,79,6,15,timber);m.box(0,43,20,84,8,4,planks);
}
function frame(m,w,h,portrait){
  m.box(0,0,0,w,7,h,dark);
  m.panel(0,4,3,w-5,h-6,gold);m.panel(0,5,5,w-9,h-10,0x734451);
  if(portrait) {
    m.panel(0,6,8,w-14,h-16,0x493855);
    if(portrait==='filled'){
      m.disc(0,7,h*.6,w*.18,0xd6a27b,10,1.25);
      m.panel(0,7,9,w*.55,h*.32,0x967379);
    }
  }else{
    for(let i=-1;i<2;i++){
      m.panel(i*w*.27,6,10+(i+1)%2*5,w*.22,h*.55,cream);
      m.panel(i*w*.27,7,15+(i+1)%2*5,w*.17,h*.36,[0x473b57,0x8d5c59,0x525172][i+1]);
      m.disc(i*w*.27,8,h*.77,2.5,0xe26245);
    }
  }
}
function consolePanel(m,w,h,type){
  m.box(0,0,0,w,36,h,navy);
  for(const s of two)m.box((w/2-3)*s,0,0,7,39,h+4,copper);
  m.box(0,0,h-4,w+5,42,6,brass);
  m.panel(0,19,6,w-15,h-13,ink);
  if(type==='gears'){
    for(let i=-1;i<=1;i++)gear(m,i*46,22,h*.54+(i===0?7:-2),i===0?30:21);
    for(let x=-60;x<=60;x+=20)m.panel(x,21,9,9,3,0xff6559);
  }else if(type==='bells'){
    for(let i=0;i<6;i++){
      const x=(i-2.5)*w/6.7;
      m.box(x,21,h-22,2,3,18,brass);
      m.lathe(x,23,19,12,6,h-37,gold);
      m.lathe(x,23,16,15,12,5,brass);m.disc(x,30,13,4,gold);
    }
  }else{
    for(let i=0;i<Math.floor(w/36);i++){
      const x=(i-(Math.floor(w/36)-1)*.5)*33;
      clock(m,x,21,h*.64,11);
      for(const k of two)m.panel(x+k*6,21,10,7,6,k>0?0x78f5d5:0xf46559);
    }
  }
}
function innWindow(m,w) {
  windowPane(m,0,0,8,w,72,0x93d0e4,true);
  // A small lake landscape behind mullions and tied brocade curtains.
  for(let j=0;j<Math.floor(w/3);j++){
    const x=-w/2+2+j*3;
    const y=14+6*Math.cos(x*.14)+5*Math.sin(x*.25);
    m.panel(x,.61,17,3,y,0x6776a3);
    m.panel(x,.68,15,3,8+4*Math.sin(x*.16),0x485d84);
    m.panel(x,.74,10,3,9,j%5===2?0xfcd18c:0x82a8c2);
  }
  m.box(0,6,81,w+24,5,3,0x552338);
  for(const k of two){
    m.disc(k*(w*.5+12),7,82,4,gold);
    for(let i=0;i<6;i++){
      const x=k*(w*.5+6-i*4),z=76;
      const u=k*(w*.5+4-i*1.6),y=7+(i%2)*2;
      const shade=[0x753345,0xb5464e,0x862d4c,0xbb5054,0x922e45,0xe8925a][i];
      m.beam(x,y,z,u,32,i===5?2:5,2,shade);
      m.beam(u,y,32,k*(w*.5+9-i*3),7+i,i===5?2:5,2,shade);
      m.panel(x,10,73,4,5,shade);
    }
    m.box(k*w/2,9,29,14,4,4,0xf7ad5d);
    m.panel(k*(w/2-6),11,19,3,11,gold);
  }
}
function vessel(m,w,d,ferry){
  m.box(0,0,6,w-29,d,18,0x713448);
  for(let i=0;i<6;i++)m.box(0,0,17+i*3,w-12+i*4,d-7+i,3,i===2?cream:0xa05c47);
  m.box(0,0,35,w-20,d-9,1,0x623548);
  if(ferry){
    m.box(0,0,36,w*.65,39,30,0xf1ba75);
    m.box(0,0,64,w*.73,46,7,navy);
    for(let x=-37;x<40;x+=17){
      m.panel(x,20,45,14,17,ink);m.panel(x,21,46,11,14,0xffc060);
      m.panel(x-3,21.4,46,2,14,0xfff6b7);
    }
    for(const x of [-w*.33,w*.33]){
      m.disc(x,d/2+1,24,11,ink);m.disc(x,d/2+2,24,9,0xffdbb1);
      m.panel(x,d/2+3,16,5,16,0xcd3834);m.panel(x,d/2+3,22,17,5,0xcd3834);m.disc(x,d/2+4,24,5,0x412343);
    }
    m.box(-36,0,71,3,3,54,0x9d604b);
    m.face([[-36,2,123],[-69,2,114],[-36,2,105]],0xe54b4f,false);
    m.beam(-36,1,107,-55,45,1,1,cream);
    m.box(0,0,68,w*.75,48,3,0xbf694d);
    m.panel(0,d/2+1,30,w-6,4,0xf0ad6c);
    m.lathe(22,0,71,9,8,27,copper);m.lathe(22,0,94,10,10,7,ink);
  }else for(const x of [-26,0,26])m.box(x,0,36,9,d-4,3,planks);
}
export function prop(m,type,w=44,d=30,variant=''){
  switch(type){
    case 'bed':bed(m);break;
    case 'fireplace':hearth(m);break;
    case 'shelf':case 'wardrobe':shelf(m,w,d,93,type==='wardrobe');break;
    case 'lamp':light(m,0,0,0,62);break;
    case 'wallLamp':light(m,0,0,25,12);break;
    case 'innWindow':innWindow(m,w);break;
    case 'window':windowPane(m,0,0,8,w,72,variant==='rose'?0xf47c8b:0x84c6e6,true);break;
    case 'door':door(m,0,0,0,w,74,variant==='open');break;
    case 'desk':case 'table':case 'bench':case 'nightstand':case 'lab':{
      const h=type==='bench'?18:32;
      table(m,w,d,h);
      if(type==='desk'||type==='lab'){
        if(variant==='reception'){
          book(m,-w*.2,0,h+2,0x82514c);
        }else{
          papers(m,-w*.2,0,h+2);
          if(type==='lab')bottles(m,0,-6,h+1,3);
          else book(m,w*.24,0,h+2);
        }
      }
      if(type==='nightstand')light(m,0,0,32,10);
      if(type==='bench'){
        for(const a of two)m.box(a*w*.39,-d*.42,2,5,5,34,dark);
        m.box(0,-d*.42,25,w,5,12,timber);m.box(0,-d*.42,36,w+2,6,3,planks);
      }
      break;
    }
    case 'stairs':
      for(let i=0;i<10;i++){
        m.box(0,(i-4.5)*d/10,0,w,d/10,4*(10-i),i%2?0x9b5c52:0x905054);
        for(const k of two)m.box(k*w/2,(i-4.5)*d/10,0,5,d/10,10+4*(10-i),dark);
      }
      break;
    case 'crate':case 'chest':
      m.box(0,0,0,w,d,29,timber);
      for(let i=0;i<5;i++)m.panel((i-2)*w/5,d/2+1,1,w/5-1,26,shade(planks,-i*4));
      m.box(0,0,27,w+2,d+2,5,type==='chest'?0x384058:planks);
      for(const i of two)m.box(i*(w*.36),0,0,4,d+4,34,dark);
      if(type==='chest')m.panel(0,d/2+2,16,8,10,gold);
      else m.beam(-w*.44,d/2+2,2,w*.44,28,6,3,timber);
      break;
    case 'barrel':
      m.lathe(0,0,0,15,18,20,timber);m.lathe(0,0,20,18,15,19,planks);
      for(const z of [4,27,37])m.lathe(0,0,z,18,18,4,navy);
      m.lathe(0,0,41,14,14,1,planks);
      break;
    case 'keyRack':
      m.box(0,0,0,w,7,d,dark);
      m.panel(0,4,3,w-5,d-6,brass);m.panel(0,5,5,w-9,d-10,0x562f42);
      for(let j=-2;j<=2;j++){
        const x=j*13;
        m.panel(x,6,d-16,8,5,j===0?navy:cream);
        m.disc(x,8,d-22,2,gold);
        if(j===0&&variant==='returned')continue;
        const metal=j===0?0xb8e3ed:0xffbb58;
        m.disc(x,9,d-26,4,metal);m.disc(x,10,d-26,2,dark);
        m.panel(x,9,d-42,2.5,13,metal);m.panel(x+2,9,d-41,5,3,metal);
      }
      break;
    case 'frame':case 'board':frame(m,w,d,type==='frame'?(variant||'filled'):false);break;
    case 'control':case 'gears':case 'bells':consolePanel(m,w,type==='gears'?86:65,type);break;
    case 'gear':gear(m,0,0,48,38);break;
    case 'clock':
      m.box(0,0,0,46,30,50,navy);m.box(0,0,0,65,45,8,copper);
      clock(m,0,16,48,30);break;
    case 'camera':
      for(const k of two)m.beam(0,0,44,21*k,0,5,5,planks);
      m.box(0,-10,0,5,5,40,dark);m.box(0,0,40,46,27,31,timber);
      m.disc(0,15,55,15,gold);m.disc(0,16,55,12,ink);m.disc(-3,17,58,6,0x508199);break;
    case 'bell':
      for(const k of two)m.box(k*54,0,0,12,30,131,oakColor);
      m.box(0,0,128,135,37,12,timber);
      m.lathe(0,0,41,41,22,67,brass);m.lathe(0,0,104,22,7,17,gold);
      m.lathe(0,0,33,48,41,9,gold);m.lathe(0,0,31,48,48,4,dark);
      m.lathe(0,0,26,8,8,105,copper);m.disc(0,12,18,9,gold);
      break;
    case 'rope':
      m.box(0,0,20,4,5,113,gold);m.disc(0,3,17,8,brass);
      m.box(0,0,119,21,15,9,timber);break;
    case 'post':
      m.lathe(0,0,0,10,11,43,timber,8);
      m.lathe(0,0,+variant||19,11,11,5,cream);m.lathe(0,0,40,12,12,5,dark);break;
    case 'boat':case 'ferry':vessel(m,w,d,type==='ferry');break;
    case 'column':
      m.box(0,0,0,w,d,w===15?90:131,dark);
      for(const z of (w===15?[1,16,68,81]:[1,20,105,120]))m.box(0,0,z,w+8,d+8,9,timber);break;
    case 'lever':case 'knob':
      m.box(0,0,0,71,38,34,navy);m.box(0,0,34,78,46,5,copper);
      m.lathe(0,0,40,20,14,9,dark);
      if(variant==='covered'){
        m.lathe(0,0,49,14,14,1,navy);
        m.lathe(0,0,50,10,10,1,0x736074);
        break;
      }
      m.lathe(0,0,48,5,5,18,gold);
      m.lathe(0,0,64,12,10,12,type==='lever'?(variant==='off'?0x873346:0xef343d):0xece9c9);break;
    case 'plant':
      m.lathe(0,0,0,11,15,22,timber);m.lathe(0,0,17,17,17,6,planks);
      for(let i=0;i<13;i++){
        const x=(m.rand()-.5)*42,y=m.rand()*18-9,z=31+m.rand()*23;
        m.beam(0,y,22,x,z,4,4,0x50815c);m.disc(x,y,z,7,[0x58855b,0x39806a,0x89943c,0xea736c][i%4],7);
      }
      break;
    default:throw Error('Unknown prop '+type);
  }
}
