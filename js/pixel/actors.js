import {canvas,css} from './mesh.js';
import {box,line,oval} from './terrain.js';

const cache=new Map(), ink='#20182f', hero={hair:'#35243d',body:'#313968',skin:'#ffc497',trim:'#edaa56'};
const hair=[
  '    o  oo  o      ',
  '   ohhoHHooho     ',
  ' oohHLHHHhhHHo oo ',
  'ohHLHHhhhHHHhhoho ',
  ' ohHHhhLHHHhhHhho ',
  'ohhHhhHHhhHhhhHhho',
  ' ohhhhHhhhhhHhhho ',
  ' ohhhhhhhohhhohhho',
  'ohhooohho ohh ohho',
  ' oho oho    o ohho',
  ' ohho         oho ',
  '  oho          o  '
];
export function actor(profile,facing='down',frame=0,running=false) {
  const id=profile?.id||'player',key=[id,facing,frame,running].join('-');
  if(cache.has(key))return cache.get(key);
  const p=profile?.appearance||hero, side=facing==='left'||facing==='right',back=facing==='up',player=id==='player';
  const img=canvas(40,42),ctx=img.getContext('2d');
  if(facing==='left'){ctx.translate(40,0);ctx.scale(-1,1);}
  const step=[0,2,3,0,-2,-3][frame],bob=(step?1:0)+(step&&running?1:0);
  function b(x,y,w,h,c){box(ctx,x+20,y+1-bob,w,h,c);}
  function l(x,y,u,v,c,d=1){line(ctx,x+20,y+1-bob,u+20,v+1-bob,c,d);}
  const skin=css(p.skin,16),coat=p.body,light=css(coat,34),trim=p.trim;
  const hem=p.outfit==='dress'||p.outfit==='apron';
  for(const k of [-1,1]){
    const off=side?k*step:0,up=k*step<0?Math.abs(step):0;
    const x=k*(side?1:3)+off;
    l(k*2-2,26,x-2,34+Math.min(bob,1)-up,ink,5);
    b(x-1,29,3,5,'#67404a');b(x-2,34+bob-up,5,4,ink);
    b(x-1,35+bob-up,side?4:3,2,'#8d4e3d');b(x-1,34+bob-up,3,1,trim);
  }
  if(player&&!back){
    const tail=step?Math.round(Math.cos(frame*1.1)*2):0;
    l(-5,19,-13,22+tail,'#862942',3);l(-13,22+tail,-18,21+tail,'#bc233b',2);
    l(-6,19,-14,22+tail,'#ff573d',1);
  }
  const w=side?5:6;
  b(-w,18,2*w+1,12,ink);b(-w-2,26,2*w+5,5,ink);
  b(-w+1,19,2*w-1,10,coat);b(-w-1,26,2*w+3,4,coat);
  b(-w,26,3,4,light);b(-w+1,20,2,6,light);b(-w-1,29,2*w+3,1,trim);
  if(hem){
    b(-8,26,17,7,ink);b(-7,26,15,6,coat);b(-6,31,13,1,trim);
    if(p.outfit==='apron'&&!back)b(-4,21,9,10,'#f7dfb9');
  }
  for(const k of [-1,1]){
    const x=side?(k===1?1:-3)-k*step:k*6,y=21+Math.floor(k*step*.48);
    l(side?-2:x-2,20,x-2,y+4,ink,5);
    b(x-1,y,3,5,k<0?light:coat);b(x-1,y+4,3,1,trim);b(x-1,y+5,3,2,skin);
  }
  if(!side){
    b(-5,24,11,2,'#592e34');b(-1,24,3,2,trim);b(0,21,1,3,trim);
    if(player)l(5,19,-4,27,'#9a523d',2);
  }
  if(player||p.outfit==='artist'){
    const ax=side?-6:back?0:-5;
    b(ax-4,24,9,7,ink);b(ax-3,23,7,7,'#a65134');b(ax-3,24,7,2,'#cf7745');b(ax,26,2,2,'#ffe082');
  }
  b(-7,7,15,10,ink);b(-5,15,11,4,ink);
  const dx=side?3:0;
  b(-6+dx,9,13,7,p.skin);b(-5+dx,12,11,5,skin);b(-4+dx,17,9,1,p.skin);
  for(const k of side?[1]:[-1,1]){
    const x=dx+k*4;
    b(x-1,12,2,3,ink);b(x-1,12,1,1,'#fff6d4');b(x-1,15,3,1,'#ea8665');
    if(p.accessory==='glasses'){b(x-2,11,5,1,ink);b(x-2,15,5,1,ink);b(x-2,12,1,3,ink);}
  }
  if(back||side){
    b(-7,9,back?15:9,9,ink);b(-6,8,back?13:8,9,p.hair);
    if(side)b(0,13,2,3,p.skin);
  }
  const tones={o:ink,h:p.hair,H:css(p.hair,24),L:player?'#ae6555':css(p.hair,60)};
  hair.forEach((row,j)=>[...row].forEach((v,i)=>{
    if(v!==' ')b(i-9,1+j,1,1,tones[v]);
  }));
  if(p.hairStyle==='bun')oval(ctx,19,5-bob,6,4,p.hair);
  if(p.hairStyle==='long'||p.hairStyle==='braid'||p.hairStyle==='bob'){
    for(const k of [-1,1])b(k*7-1,10,3,p.hairStyle==='bob'?9:14,p.hair);
    if(back)b(-5,10,11,9,p.hair);
  }
  if(p.accessory==='beanie'||p.accessory==='kerchief'){
    b(-8,4,17,5,trim);b(-6,2,13,4,trim);b(-8,8,17,2,'#b85c46');
  }
  if(p.accessory==='headband')b(-7,7,15,2,trim);
  b(-6,18,13,3,player?'#ab2341':trim);
  b(-5,18,9,1,player?'#ff6442':cream);
  if(player){
    b(-3,20,5,2,'#d12839');b(-1,21,3,1,'#fa4631');
    if(back)l(-4,20,-10,25+step,'#de323f',3);
  }
  cache.set(key,img);
  return img;
}
const cream='#ffe4a1';
export function portrait(c,npc){
  const ctx=c.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  const img=actor(npc);
  box(ctx,0,0,c.width,c.height,'#302644');
  ctx.drawImage(img,7,0,26,30,0,0,c.width,c.height);
}
