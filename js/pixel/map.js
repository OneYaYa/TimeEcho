import {canvas,Mesh,random} from './mesh.js';
import {box,line,oval} from './terrain.js';
import {building} from './architecture.js';

// Six public districts only. Always read connections from the game data.
const districts={
  'archive-lane':[38,90,'town_archive','档案坡道'],
  'photo-lane':[118,90,'silver_salt_studio','银盐巷'],
  'town':[198,90,'master_clock_tower','钟影广场'],
  'harbor':[278,90,'lighthouse_watchtower','回潮港'],
  'chapel-hill':[198,36,'chapel_tower','六声礼拜堂'],
  'inn-yard':[198,148,'lakeside_inn','湖畔旅店']
};
function outside(scenes,id) {
  const queue=[id], seen=new Set(queue);
  for(const key of queue){
    if(districts[key])return key;
    for(const p of scenes.get(key).portals){
      if(!seen.has(p.targetPlaceId)){
        queue.push(p.targetPlaceId);
        seen.add(p.targetPlaceId);
      }
    }
  }
}
const ink='#382744',paper='#ffebb9';
let base;
function drawBase(scenes){
  const sheet=canvas(320,186),c=sheet.getContext('2d'),r=random(1234);
  box(c,0,0,320,186,'#3d6c83');
  for(let j=0;j<350;j++)box(c,r()*320,r()*186,r()*11+2,1,j%4?'#4e8194':'#779f9d');
  for(let i=0;i<320;i++){
    const dy=Math.sin(i*.073)*5+Math.sin(i*.27)*1.2+r()*1.5;
    const north=35-i*.21+dy+Math.max(0,i-220)*.79;
    const south=122+Math.sin(i*.02)*8+Math.max(0,i-87)*.7+dy-Math.max(0,i-205)*1.51;
    box(c,i,north-4,1,south-north+10,'#9fbfb1');
    box(c,i,north-2,1,south-north+6,'#ffe1a3');
    box(c,i,north,1,south-north+1,'#cdb477');
    box(c,i,north+2,1,south-north-3,'#eac785');
  }
  for(let i=0;i<350;i++){
    const x=r()*320,y=r()*186;
    if(y<42-x*.21+Math.max(0,x-220)*.79||y>114+Math.max(0,x-87)*.7-Math.max(0,x-205)*1.51)continue;
    box(c,x,y,r()*3+1,1,i%2?'#cba56b':'#ffdd9d');
  }
  // Mountains and miniature evergreen groves.
  for(const [x,y,h] of [[39,54,17],[56,54,27],[77,56,14],[237,62,12],[246,65,18],[257,67,11]]){
    for(let j=0;j<h;j++){
      const w=Math.floor(j*.73);
      box(c,x-w,y-h+j,w*2+1,1,j<h*.32?'#fff0bf':'#96746f');
      box(c,x-w,y-h+j,w,1,j<h*.32?'#ffd8a1':'#bd8b65');
    }
  }
  for(const [l,b] of [[15,65],[76,70],[126,43],[151,61],[102,124],[142,134],[242,122],[265,52],[238,28],[72,117],[162,165]]){
    for(let i=0;i<11;i++){
      const x=l+r()*20-10,y=b+r()*13-6;
      box(c,x,y,1,3,'#774954');
      for(let j=0;j<8;j++)box(c,x-(j>>1),y-7+j,(j>>1)*2+1,1,i%2?'#417667':'#6c905d');
    }
  }
  for(const [id,[x,y]] of Object.entries(districts)){
    for(const p of scenes.get(id).portals){
      if(!districts[p.targetPlaceId]||p.targetPlaceId<id)continue;
      const [u,v]=districts[p.targetPlaceId];
      line(c,x-2,y-2,u-2,v-2,'#ba8356',5);
      line(c,x-1,y-1,u-1,v-1,paper,3);
      for(let step=0;step<1;step+=.08)box(c,x+(u-x)*step,y+(v-y)*step,1,1,'#9d5c4e');
    }
  }
  for(const [x,y,type] of Object.values(districts)){
    const m=new Mesh(.16);building(m,type);
    const {img}=m.bake(),k=Math.min(45/img.width,34/img.height);
    const w=Math.round(k*img.width),h=Math.round(k*img.height);
    oval(c,x,y+1,19,4,'#79424566');
    c.drawImage(img,x-Math.floor(w/2),y+2-h,w,h);
  }
  // Compass rose.
  for(let k=0;k<4;k++){
    const dx=[0,1,0,-1][k],dy=[-1,0,1,0][k];
    for(let n=0;n<=10;n++){
      const d=3-Math.floor(n/3);
      line(c,28+dx*n-dy*d,157+dy*n-dx*d,28+dx*n+dy*d,157+dy*n+dx*d,k===0?'#ff9363':paper);
    }
  }
  oval(c,28,157,3,3,ink);box(c,27,156,3,3,paper);
  c.fillStyle=paper;c.textAlign='center';c.font='bold 8px monospace';c.fillText('N',28,144);
  return sheet;
}
export function drawMap(content,state){
  const scenes=new Map(content.regions.concat(content.places).map(s=>[s.id,s]));
  const current=outside(scenes,state.placeId);
  if(!base)base=drawBase(scenes);
  const c=document.getElementById('districts').getContext('2d');
  c.drawImage(base,0,0);
  const [x,y]=districts[current];
  const a=x+(x>250?-28:28);
  oval(c,a,y-12,7,7,ink);oval(c,a,y-12,6,6,'#f05040');
  for(let i=0;i<=7;i++)box(c,a-3+(i>>1),y-8+i,7-2*(i>>1),1,'#f05040');
  oval(c,a,y-12,3,3,paper);
  const labels=document.getElementById('district-labels');
  labels.replaceChildren();
  for(const [id,[u,v,_,name]] of Object.entries(districts)){
    const span=document.createElement('span');span.textContent=name;
    span.style.left=u/3.2+'%';span.style.top=(v+5)/1.86+'%';
    if(id===current)span.setAttribute('aria-current','location');
    labels.append(span);
  }
  const roads=scenes.get(current).portals.filter(p=>districts[p.targetPlaceId]);
  document.getElementById('route-note').textContent='从'+districts[current][3]+'出发，'+roads.map(p=>{
    const dir=p.x<30?'向西':p.x>1000?'向东':p.y<30?'向北':'向南';
    return dir+'到'+districts[p.targetPlaceId][3];
  }).join('，')+'。';
}
