import {X,Y,canvas,css,random} from './mesh.js';

export function box(c,x,y,w,h,color){
  c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
}
export function line(c,x,y,u,v,color,t=1){
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))));
  c.fillStyle=color;
  for(let i=0;i<=n;i++)c.fillRect(Math.round(x+(u-x)*i/n),Math.round(y+(v-y)*i/n),t,t);
}
export function oval(c,x,y,w,h,color) {
  c.fillStyle=color;
  const n=Math.max(1,Math.floor(h));
  for(let j=-n;j<=n;j++){
    const a=Math.round(w*Math.sqrt(1-(j/(n+.3))**2));
    c.fillRect(Math.round(x)-a,Math.round(y)+j,2*a+1,1);
  }
}
export function glow(c,x,y,r,rgb,strength=.55) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  for(const [p,v] of [[0,1],[.26,.58],[.65,.15],[1,0]])g.addColorStop(p,'rgba('+rgb+','+v*strength+')');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
const greens=['#202740','#233850','#255064','#287070','#46906e','#82b460','#d6cc66'];
const blossom=['#352340','#653154','#994263','#c34f73','#e77585','#ff9c94','#ffce9e'];
const lilac=['#242342','#34325d','#4c4175','#705393','#9a70ad','#ce92c1','#f8b1b9'];
function leaves(c,x,y,r,palette,rand){
  // Dappled clusters, with a darker outline and rim-lit tips.
  oval(c,x,y,r*.94,r*.79,palette[0]);
  const parts=[];
  for(let i=0;i<r*2.9;i++){
    const a=rand()*6.28,d=rand()**.55*r*.9,dx=Math.cos(a)*d,dy=Math.sin(a)*d*.76;
    const s=r*(.12+rand()*.17);
    parts.push([x+dx,y+dy,s,Math.min(5,Math.max(1,Math.floor(2.7+rand()*1.3-(dx*.8+dy*2)/r)))]);
  }
  parts.sort((a,b)=>b[1]-a[1]);
  for(const [u,v,s,k] of parts){
    oval(c,u,v,s,s*.77,palette[k-1]);
    oval(c,u-1,v-2,s*.93,s*.64,palette[k]);
    for(let i=0;i<s*2;i++){
      const a=u-s*.87+rand()*s*1.43,b=v-1-rand()*s*.85;
      box(c,a,b,1+rand()*3,1+rand()*2,palette[Math.min(6,k+(rand()>.33?1:-1))]);
    }
  }
}
export function tree(seed,kind=0,small=false){
  const rand=random(seed),c=canvas(156,178),p=c.getContext('2d'),pal=[greens,blossom,lilac][kind];
  if(!small){
    for(const k of [-1,1]){
      line(p,73,161,72+k*18,170,'#261c35',6);
      line(p,72,156,72+k*26,91,'#281e35',9);
      line(p,72,156,72+k*26,91,'#6a3945',4);
    }
    box(p,69,85,17,82,'#281e35');box(p,71,96,10,68,'#693946');
    for(let i=0;i<14;i++)box(p,70+rand()*12,107+rand()*46,2,9+rand()*9,i%2?'#3b293e':'#94534a');
    for(let j=0;j<7;j++)leaves(p,78+Math.sin(j*2)*35,106-j*8+rand()*9,25+rand()*10,pal,rand);
    leaves(p,77,42,33,pal,rand);
    for(let i=0;i<45;i++)box(p,18+rand()*120,60+rand()*82,2,2,pal[4]);
  }else{
    leaves(p,66,156,16,pal,rand);leaves(p,89,155,16,pal,rand);leaves(p,76,147,17,pal,rand);
  }
  return {img:c,left:-78,top:-172};
}
function grass(c,w,h,r) {
  const colors=['#385863','#3c6b67','#427865','#4a8663','#5a9161','#6d9e5b','#85a358'];
  box(c,0,0,w,h,colors[3]);
  for(let j=0;j<850;j++){
    const x=r()*w,y=r()*h,k=Math.max(0,Math.min(6,(3+Math.sin(x*.04)+Math.sin(y*.05)+r()*2)|0));
    for(let i=0;i<12;i++)oval(c,x+r()*60-30,y+r()*32-16,4+r()*23,3+r()*9,colors[k]);
  }
  const petals=['#ffd485','#f8a386','#fff6c2','#fb7286','#bc96d8'];
  for(let i=0;i<w*h/62;i++){
    const x=r()*w,y=r()*h;
    const tall=r()>.81;
    for(let j=0;j<(tall?6:2);j++){
      const a=x+r()*13,b=y+r()*8,h=tall?3+r()*3:1+r();
      box(c,a,b,3,1,'#244c5866');box(c,a,b-h,1,h,r()>.5?'#9db551':'#3a7560');
      box(c,a-1,b-h,1,1,'#bfd062aa');
    }
    if(r()>.91) for(let j=0;j<4;j++)box(c,x+r()*15,y+r()*10,2,2,petals[r()*5|0]);
  }
}
function cobbles(c,x,y,w,h,r){
  for(let j=0;j<h;j+=8) {
    let a=x+r()*8-5;
    while(a<x+w){
      const l=7+r()*10,b=y+j+r()*1;
      const v=(r()-.5)*25;
      box(c,a+1,b-1,l,9,'#82656a');
      box(c,a,b,l,7,css(0xc99474,v));
      box(c,a+1,b,l-2,1,css(0xf6c28e,v));
      box(c,a+1,b+1,l-2,5,css(0xd3a17d,v));
      if(r()>.66)box(c,a+2,b+3,3,1,'#f3cd9880');
      a+=l+1;
    }
  }
}
function road(c,[x,y,w,h],r){
  const a=X(x),b=Y(y),u=X(w),v=Y(h);
  box(c,a-4,b-4,u+8,v+8,'#456356');
  cobbles(c,a,b,u,v,r);
  for(let i=0;i<(u+v)/3;i++){
    const p=r()>.5?1:0,edge=r()>.5;
    const l=a+(edge?u*p:r()*u),t=b+(edge?r()*v:v*p);
    box(c,l-4+r()*5,t-4+r()*6,2+r()*6,2,r()>.5?'#8fa051':'#c99771');
    box(c,l,t,1,2,'#bbbc61');
  }
}
function water(c,x,y,w,h,r,pond=true) {
  const a=X(x),b=Y(y),u=X(w),v=Y(h);
  if(pond){
    for(const [t,color] of [[12,'#3b6558'],[8,'#997364'],[4,'#523f55'],[0,'#47979a'],[-6,'#286687'],[-11,'#284e75']]){
      oval(c,a+u/2,b+v/2,u*.58+t,v*.59+t,color);
    }
  }else{
    box(c,a,b,u,v,'#265483');
    for(let i=0;i<600;i++)oval(c,a+r()*u,b+r()*v,10+r()*34,2+r()*7,r()>.5?'#365d95':'#26658d');
  }
  for(let i=0;i<u*v/55;i++){
    const dx=r()-.5,dy=r()-.5;
    if(pond&&dx*dx+dy*dy>.215)continue;
    box(c,a+u*(.5+dx),b+v*(.5+dy),2+r()*10,1,r()>.5?'#91eddf77':'#549cb3');
    if(pond&&r()>.96)oval(c,a+u*(.5+dx),b+v*(.5+dy),6,3,'#6f9d66');
  }
}
export function wood(c,x,y,w,h,r,base=0x864448){
  box(c,x,y,w,h,'#47263b');
  for(let j=0;j<h;j+=9){
    let a=x, len=18+r()*72;
    while(a<x+w){
      len=Math.min(len,x+w-a);
      const l=(r()-.5)*17;
      box(c,a,y+j,len-1,8,css(base,l));
      box(c,a+1,y+j,len-2,1,css(base,l+22));
      for(let k=0;k<5;k++)box(c,a+r()*.65*len,y+j+1+r()*6,r()*len*.3,1,k%2?'#3f183628':'#fdb17333');
      a+=len;len=39+r()*52;
    }
  }
}
export function rug(c,x,y,w,h,red=false){
  const a=X(x),b=Y(y),u=X(w),v=Y(h);
  const [edge,field,fill,accent]=red?['#54253d','#8a3247','#af4348','#eb9860']:['#35203c','#38315a','#47457b','#d68c60'];
  for(let j=1;j<v-1;j+=3)box(c,a-4,b+j,u+8,2,accent);
  for(const [off,col] of [[0,edge],[2,accent],[3,field],[8,accent],[10,field],[12,fill]])box(c,a+off,b+off,u-off*2,v-off*2,col);
  for(let i=6;i<u-5;i+=7)for(const j of [5,v-6])oval(c,a+i,b+j,1,1,accent);
  for(let i=6;i<v-5;i+=7)for(const j of [5,u-6])oval(c,a+j,b+i,1,1,accent);
  for(let i=22;i<u-14;i+=24)for(let j=18;j<v-14;j+=15){
    for(let k=-3;k<=3;k++)box(c,a+i-5+Math.abs(k)*1.5,b+j+k,10-3*Math.abs(k),1,field);
    box(c,a+i-1,b+j,2,1,accent);
  }
  const radius=Math.floor(Math.min(v*.32,u*.24));
  for(let j=-radius;j<=radius;j++){
    const s=(radius-Math.abs(j))*1.4;
    box(c,a+u/2-s,b+v/2+j,s*2,1,accent);
    if(s>3)box(c,a+u/2-s+3,b+v/2+j,s*2-6,1,field);
  }
  const cx=a+u/2,cy=b+v/2;
  for(let k=0;k<8;k++)line(c,cx,cy,cx+Math.cos(k*.7854)*radius*.55,cy+Math.sin(k*.7854)*radius*.55,accent);
  oval(c,cx,cy,radius*.33,radius*.33,accent);oval(c,cx,cy,radius*.24,radius*.24,field);
}
const roads={
  town:[[532,0,88,768],[0,350,1152,80],[420,215,308,301],[121,279,115,94],[927,281,111,85]],
  'inn-yard':[[534,0,84,720],[302,348,714,62],[887,261,100,118]],
  'chapel-hill':[[513,321,96,423],[271,385,578,71],[423,322,275,112]],
  'photo-lane':[[0,355,1152,78],[266,304,109,97],[730,320,130,62]],
  'archive-lane':[[457,291,91,430],[204,350,902,80],[365,324,257,127]],
  harbor:[[0,352,680,62],[230,302,120,56],[464,294,108,92]]
};
// Continue the scenery outside the walkable rectangle without extending the map.
function valley(c,s) {
  const r=random(3739+s.width),w=X(s.width),h=Y(s.height);
  box(c,-185,-185,w+370,h+370,'#21334b');
  const sky=c.createLinearGradient(0,-164,0,0);
  sky.addColorStop(0,'#575892');sky.addColorStop(.52,'#e28390');sky.addColorStop(1,'#ffd09b');
  c.fillStyle=sky;c.fillRect(-185,-185,w+370,185);
  for(let n=0;n<130;n++)box(c,r()*(w+330)-165,-157+r()*110,4+r()*45,1+r()*2,'#ffcfaa61');
  for(let k=0;k<3;k++){
    const col=['#846890','#594f7d','#35446a'][k];
    for(let x=-185;x<w+185;x+=2){
      const y=-64+18*k+Math.sin(x*.025-k)*14+Math.cos(.056*x)*6+Math.sin(.119*x)*2+r()*3;
      box(c,x,y,2,1-y,col);
      if(k===2 && r()>.8){
        const height=6+r()*16;
        for(let j=0;j<height;j++)box(c,x-j/5,y-height+j,1+2*j/5,1,col);
      }
    }
  }
  if(s.id==='harbor'){
    box(c,X(675),-12,w,720,'#25527c');
    for(let i=0;i<1650;i++)box(c,X(675)+r()*610,-12+r()*630,3+r()*24,1,r()>.75?'#6295ae':'#347498');
  }
  for(let i=0;i<380;i++){
    const x=(w+320)*r()-160,y=r()*(h+115);
    if(s.id==='harbor'&&x>X(650))continue;
    if(x<35||x>w-35||y>h-14)oval(c,x,y,12+r()*20,9+r()*12,r()>.5?'#244559':'#1a344c');
  }
}
export function exterior(c,s,r) {
  valley(c,s);
  grass(c,X(s.width),Y(s.height),r);
  for(const rect of roads[s.id])road(c,rect,r);
  if(s.id==='town'){
    const a=X(576),b=Y(400);
    for(const [rad,col] of [[70,'#816365'],[67,'#ffd497'],[65,'#a67965'],[59,'#d6a879'],[54,'#976c62'],[52,'#c99471']])oval(c,a,b,rad,rad*.78,col);
    for(let i=0;i<12;i++){
      const t=i*Math.PI/6,dx=Math.cos(t),dy=Math.sin(t)*.78;
      line(c,a+dx*55,b+dy*55,a+dx*65,b+dy*65,'#755056',2);
      line(c,a+dx*18,b+dy*18,a+dx*41,b+dy*41,'#a8715e',2);
    }
    oval(c,a,b,18,14,'#886064');oval(c,a,b,15,12,'#edc285');oval(c,a,b,11,9,'#b58064');
  }
  for(const [id,rect] of Object.entries(s.layout.walls)){
    if(id.includes('pond'))water(c,...rect,r);
  }
  if(s.id==='harbor'){
    water(c,675,0,605,768,r,false);
    // Sunlit shallows and a rocky border trace the west bank.
    for(let j=0;j<Y(768);j++){
      const x=X(674)+4*Math.sin(j*.12)+7*Math.cos(j*.051);
      box(c,x-19,j,39+r()*18,1,'#328690');
      box(c,x-19,j,28+r()*8,1,'#70c7b5');
      box(c,x-19,j,21+r()*3,1,'#eece94');
      if(j%5===0)box(c,x+5+r()*12,j,5+r()*13,1,'#e7ffe5');
      if(j%11===0){
        oval(c,x-21,j,13+r()*10,9,'#29344e');
        oval(c,x-21,j-3,12+r()*8,7,'#7c6572');
        oval(c,x-22,j-6,7,3,'#c89281');
      }
    }
    for(let i=0;i<145;i++){
      const x=X(785)+Math.cos(i*.19)*18+r()*54,y=r()*192;
      box(c,x,y,3+r()*22,1,r()>.65?'#ffdf9e8c':'#76dbdd5c');
    }
    for(const [x,y,w,h] of [[1014,0,146,375],[990,300,170,149],[990,429,290,121],[1110,534,116,234]]){
      cobbles(c,X(x),Y(y),X(w),Y(h),r);
    }
    for(const [x,y,w,h] of [[653,356,387,92],[656,482,356,68]]){
      wood(c,X(x),Y(y),X(w),Y(h),r,0xae6b51);
      for(let k=x+6;k<x+w;k+=35)for(const j of [y+2,y+h-4])oval(c,X(k),Y(j),4,4,'#542d42');
    }
  }
}
export function cavern(c,s,r){
  box(c,0,0,X(s.width),Y(s.height),'#3d4164');
  for(let i=0;i<3300;i++)oval(c,r()*X(s.width),r()*Y(s.height),r()*13,r()*5,['#424c70','#403858','#475679','#3c3a5f'][i%4]);
  for(const [id,rect] of Object.entries(s.layout.walls)){
    const [x,y,w,h]=rect;
    if(id.includes('pool')||id.includes('puddle'))water(c,...rect,r);
    else if(!id.endsWith('device')){
      box(c,X(x),Y(y),X(w),Y(h),'#211e38');
      for(let i=0;i<w*h/130;i++){
        const a=X(x+r()*w),b=Y(y+r()*h);
        oval(c,a,b,14,10,'#171935');oval(c,a,b-3,14,10,'#363458');oval(c,a-2,b-7,11,6,i%2?'#534471':'#394779');
        if(i%11===0)line(c,a,b,a+3,b-15,'#76e5eb',2);
      }
    }
  }
  wood(c,X(285),Y(304),X(325),Y(40),r,0x67435a);
}

