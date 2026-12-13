import {S,X,Y,random} from './mesh.js';
import {box,line,oval,glow} from './terrain.js';
import {actor} from './actors.js';
import {buildScene} from './sets.js';
import {clamp} from '../utils.js';

const ink='#231833',hot='#ffcf76';
const pickUps={installation_wrench_pickup:'installation_wrench',silver_tuning_fork_pickup:'silver_tuning_fork',missing_pin:'chapel_pin',room7_tag_pickup:'room7_tag',spare_lens_pickup:'spare_lens',cave_negative_pickup:'cave_negative'};
const locNames={town:'钟影广场','inn-yard':'旅店前庭','chapel-hill':'六声礼拜堂','archive-lane':'档案坡道','photo-lane':'银盐巷',harbor:'回潮港'};
function mark(c,x,y,active,phase){
  const n=active?5:3;
  for(let j=-n;j<=n;j++){
    const w=n-Math.abs(j);
    box(c,x-w-1,y+j,w*2+3,1,ink);
    box(c,x-w,y+j,w*2+1,1,active?'#fff4bf':hot);
  }
  if(active)box(c,x-1,y-1,3,3,'#ea6742');
  else if(phase>.25)box(c,x,y,1,1,'#fffce2');
}
function drawItem(c,p,x,y){
  if(p.type==='tool'||p.type==='keys'){
    line(c,x-6,y+5,x+5,y-5,ink,4);
    line(c,x-5,y+6,x+6,y-5,hot,2);
    oval(c,x+6,y-4,4,4,'#ffe7a1');oval(c,x+7,y-5,2,2,ink);
  }else if(p.type==='papers'||p.type==='photo'||p.type==='book'){
    box(c,x-8,y-5,17,13,ink);box(c,x-7,y-5,15,11,'#ffe1ab');
    if(p.type==='photo')box(c,x-5,y-4,11,7,'#694559');
    else for(let i=-2;i<5;i+=3)box(c,x-5,y+i,9,1,'#af664d');
  }else if(p.type==='lens'){
    oval(c,x,y,8,5,ink);oval(c,x,y-1,7,5,hot);oval(c,x,y-1,5,4,'#9cfcff');box(c,x-3,y-3,4,2,'white');
  }
}
function portal(c,p,t,selected,hero){
  const x=X(p.x+p.w/2),y=Y(p.y+p.h/2);
  const behindTower = ['square_to_chapel','innyard_to_square'].includes(p.id);
  if(behindTower && hero.y>116)return;
  if(p.type!=='road'&&Math.abs(hero.x-x)<18 && hero.y>=y-6 && hero.y<y+48)return;
  const road=p.type==='road',dir=road?(p.x<30?[-1,0]:p.x>1000?[1,0]:[0,p.y<30?-1:1]):[0,1];
  const a=x-dir[0]*16, b=y-dir[1]*(road?17:1);
  const alpha=c.globalAlpha;
  const color=selected?'#fffcd2':'#ffdb7a';
  if(road){
    const label=locNames[p.targetPlaceId];
    c.font="bold 10px sans-serif";c.textAlign='center';
    const u=a-dir[0]*23,v=b-dir[1]*23;
    const w=Math.ceil(c.measureText(label).width/2)+5;
    box(c,u-w,v-9,w*2,16,'#181633df');box(c,u-w+2,v-9,w*2-4,1,'#b68a63');
    c.fillStyle='#ffefc3';c.fillText(label,u,v+3);
  }
  for(let j=0;j<2;j++){
    const offset=(Math.floor(Math.sin(t*3)*2)-j*5);
    const u=a+dir[0]*offset,v=b+dir[1]*offset;
    for(let k=-4;k<=4;k++){
      const m=Math.abs(k);
      box(c,u+k*dir[1]-dir[0]*m-1,v+k*dir[0]-dir[1]*m-1,4,4,ink);
    }
    for(let k=-4;k<=4;k++){
      const m=Math.abs(k);
      box(c,u+k*dir[1]-dir[0]*m,v+k*dir[0]-dir[1]*m,2,2,color);
    }
  }
  c.globalAlpha=alpha;
}
export class WorldRenderer {
  constructor(canvas,content){
    this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});this.content=content;
    this.time=0;this.cam=null;this.motion=new Map();this.cache=new Map();
    const r=random(6757);
    this.dust=Array.from({length:120},()=>[r(),r(),r()*6.28]);
    this.scenes=new Map(content.regions.concat(content.places).map(s=>[s.id,s]));
    this.scale=1;this.hints=true;this.effects=true;
  }
  setMoving(move,run=false){this.moving=move;this.run=run;}
  camera(scene,state,dt,changed){
    const node=this.canvas;
    const aspect=(node.clientWidth||768)/(node.clientHeight||480);
    const indoor=scene.kind!=='outdoor';
    const [lx,ly,lw,lh]=scene.layout.room||[0,0,scene.width,scene.height];
    let h=indoor?Y(lh)+97:(scene.id==='town'?390:360);
    if(aspect<1.2)h=Math.min(525,h*1.21);
    h=Math.round(h/this.scale);const w=Math.round(h*aspect);
    if(w!==node.width||h!==node.height){node.width=w;node.height=h;this.ctx.imageSmoothingEnabled=false;}
    const x=X(state.player.x),y=Y(state.player.y);
    const follow=(at,a,b)=>a>b?(a+b)*.5:clamp(at,a,b);
    const tx=follow(x, X(lx)+w/2-(indoor?26:6),X(lx+lw)-w/2+(indoor?26:6));
    const limit=scene.id==='harbor'?430:350;
    const lift=scene.id==='town'?h*.336:h*.28;
    const bias=indoor?34:Math.min(lift,Math.max(34,lift-(state.player.y-limit)*.5));
    const ty=follow(y-bias,Y(ly)+h/2-(indoor?78:134),Y(ly+lh)-h/2+(indoor?27:54));
    if(changed||!this.cam)this.cam={x:tx,y:ty};
    const k=1-Math.exp(-dt*11);
    this.cam.x+=(tx-this.cam.x)*k;this.cam.y+=(ty-this.cam.y)*k;
    return {w,h,x:Math.round(this.cam.x-w/2),y:Math.round(this.cam.y-h/2)};
  }
  render(state,delta=0){
    const scene=this.scenes.get(state.placeId);
    if(!scene)return;
    const f=state.flags;
    const variants = scene.id==='photo-studio' ? [f.counterweight_raised,f.hidden_darkroom_open]
      : scene.id==='clock-basement' ? [f.slot_seven_filled] : scene.id==='harbor' ? [f.low_tide] : [];
    const key=[scene.id,...variants.map(Boolean)].join('|');
    if(this.key!==key){
      this.layer=this.cache.get(key)||buildScene(scene,state);
      this.cache.delete(key);
      this.cache.set(key,this.layer);
      if(this.cache.size>4)this.cache.delete(this.cache.keys().next().value);
      this.key=key;
    }
    const cam=this.camera(scene,state,delta,scene.id!==this.previous);
    this.previous=scene.id;
    const {base,pad,things,lights,out,cave}=this.layer;
    this.time+=delta;
    const t=this.effects?this.time:0,c=this.ctx,px=X(state.player.x),py=Y(state.player.y);
    const {x,y,w,h}=cam;
    const night=clamp(Math.min((state.minute-1050+1440)%1440, (390-state.minute+1440)%1440)/140,0,1);
    const darkness=state.minute>=1050||state.minute<390?night:0;
    const dawn=Math.max(0,1-Math.abs(state.minute-380)/160,1-Math.abs(state.minute-1090)/120);
    c.save();box(c,0,0,w,h,'#110f24');
    c.translate(-x,-y);
    c.drawImage(base,-pad,-pad);
    const actors=[{profile:null,pos:state.player}];
    for(const profile of this.content.npcs){
      const pos=state.npcs[profile.id];
      if(pos&&pos.placeId===scene.id)actors.push({profile,pos});
    }
    const sorted=things.filter(a=>a.x+a.left<x+w&&a.y+a.top<y+h&&a.x+a.left+a.img.width>x&&a.y+a.top+a.img.height>y);
    for(const a of actors){
      a.x=X(a.pos.x);a.y=Y(a.pos.y);a.order=a.y;sorted.push(a);
    }
    sorted.sort((a,b)=>a.order-b.order);
    for(const a of sorted){
      if(a.img){
        const u=a.x+a.left,v=a.y+a.top;
        const covers=a.order>py&&px>u-6&&px<u+a.img.width+6&&py>v&&py-31<v+a.img.height;
        if(covers)c.globalAlpha=a.house?.31:.47;
        const bob=['ferry','boat'].includes(a.type)?Math.round(2*Math.sin(t*1.9+u)):0;
        c.drawImage(a.img,u,v+bob);
        if(a.type==='master_clock_tower'){
          // Project the moving hands onto the tower's vertical clock face.
          const minute=!state.repairs.master?608:f.arthur_stops_clock?(f.clock_stop_minute??608):state.minute;
          const cx=a.x-4,cy=a.y-81;
          for(const [angle,r,b] of [[minute/720,13,3],[minute/60,19,2]]){
            const dx=Math.sin(angle*2*Math.PI)*r;
            line(c,cx-1,cy-1,cx-1+dx,cy-1-Math.cos(angle*2*Math.PI)*r+dx*.094,ink,b);
          }
          oval(c,cx,cy,3,3,ink);box(c,cx,cy-1,2,2,'#fff1b1');
        }
        c.globalAlpha=1;
        if(a.type==='fireplace')for(let j=0;j<6;j++){
          const q=(t*18+j*7)%31;
          box(c,a.x+Math.sin(q*.4+j)*11,a.y+4-q,1,2,'#ffdb68');
        }
      }else {
        const {profile,pos,x:ax,y:ay}=a,id=profile?.id||'player';
        const last=this.motion.get(id)||{x:ax,y:ay,until:0};
        if(last.x!==ax||last.y!==ay)last.until=this.time+.1;
        this.motion.set(id,{x:ax,y:ay,until:last.until});
        const moving=profile?last.until>this.time:this.moving,run=!profile&&this.run;
        const frame=moving?Math.floor(this.time*(run?15:10))%6:0;
        const img=actor(profile,pos.facing,frame,run);
        oval(c,ax+1,ay-1,11,4,'#1c102e8c');oval(c,ax,ay,7,2,'#180f2a7a');
        const lift=moving?0:Math.sin(t*2.9)>0?1:0;
        if(profile?.id==='ada'&&!state.photos.fixed_portrait)c.globalAlpha=.78;
        c.drawImage(img,ax-20,ay-39-lift);c.globalAlpha=1;
      }
    }
    if(out&&this.effects){
      for(const a of sorted)if(a.type==='boat'||a.type==='ferry'){
        for(let i=0;i<21;i++){
          const k=t*2+i*23.7;
          box(c,a.x+Math.cos(k*.5)*48,a.y+14+(i%6)*2+Math.sin(k)*3,3+i%11,1,'#aff5d69e');
        }
      }
    }
    if(this.effects&&(out||cave)){
      const pools=Object.entries(scene.layout.walls).filter(([k])=>/water|pond|pool|puddle/.test(k));
      for(const [,rect] of pools){
        const [l,b,u,v]=rect;
        for(const [a,d,g] of this.dust.slice(0,Math.min(65,u*v/400))){
          const strength=Math.sin(t*2.1+3*g);
          if(strength<.3)continue;
          box(c,X(l+u*(.17+a*.64))+Math.sin(t+g)*3,Y(b+v*(.16+d*.68)),strength*9,1,'#bcfffb96');
        }
      }
    }
    if(out){
      box(c,x,y,w,h,'rgba(32,21,84,'+(.042+.43*darkness)+')');
      if(dawn)glow(c,x+w*.17,y+h*.09,w*.77,'255,129,76',dawn*.46);
    }else if(scene.id==='hidden-darkroom')box(c,x,y,w,h,'#a5133633');
    else if(cave)box(c,x,y,w,h,'#10173752');
    else box(c,x,y,w,h,'rgba(40,21,76,'+(.035+.28*darkness)+')');
    c.globalCompositeOperation='screen';
    if(scene.id==='harbor'){
      const l=X(1093),b=Y(254)-139;
      const tx=l-340,ty=b+60+Math.cos(t*.6)*68;
      const cone=c.createLinearGradient(l,b,tx,ty);
      cone.addColorStop(0,'rgba(255,222,150,'+(.18+.44*darkness)+')');
      cone.addColorStop(.45,'rgba(255,207,145,'+(.04+.18*darkness)+')');
      cone.addColorStop(1,'rgba(255,198,120,0)');
      c.fillStyle=cone;c.beginPath();c.moveTo(l,b-5);c.lineTo(tx,ty-54);c.lineTo(tx,ty+54);c.lineTo(l,b+6);c.fill();
      glow(c,l,b,48,'255,198,78',.72);glow(c,l,b,21,'255,237,171',.85);
      glow(c,X(916),Y(242)-29,63,'254,168,75',.25+.25*darkness);
      if(f.low_tide)glow(c,X(1194),Y(545)-33,66,'145,253,245',.45);
    }
    for(const q of lights){
      if(q.x<x-110||q.y<y-110||q.x>x+w+110||q.y>y+h+110)continue;
      const pulse=.96+.04*Math.cos(t*7+q.x);
      const color=q.type==='window'?'129,180,255':scene.id==='hidden-darkroom'?'255,28,22':'255,128,46';
      glow(c,q.x,q.y,q.r,color,pulse*(q.type==='fireplace'?.75:out?.27+.38*darkness:.5));
      if(['lamp','wallLamp','nightstand','fireplace'].includes(q.type))glow(c,q.x,q.y,17,'255,174,68',pulse*.7);
    }
    if(darkness>.12||cave)glow(c,px,py-20,cave?102:65,'255,192,97',cave?.57:.33*darkness);
    c.globalCompositeOperation='source-over';
    if(this.effects)for(const [a,b,d] of this.dust.slice(0,out?92:42)){
      const u=((a*1050+t*6)%1050+x*.8),v=((b*642+642-t*4)%642+y*.8),k=Math.sin(t*1.4+d*12);
      if(k<.05)continue;
      c.globalAlpha=k*.8;box(c,u+Math.sin(t+d)*4,v,1+(d>5),1,'#ffe287');
      if(d>5.4)glow(c,u,v,4,'255,190,85',.8);
    }
    c.globalAlpha=1;c.globalCompositeOperation='source-over';
    const vignette=c.createRadialGradient(x+w/2,y+h*.48,Math.min(w,h)*.24,x+w/2,y+h*.48,Math.hypot(w,h)*.58);
    vignette.addColorStop(0,'#0c092000');vignette.addColorStop(.66,'#100b2418');vignette.addColorStop(1,'#0c0822aa');
    c.fillStyle=vignette;c.fillRect(x,y,w,h);
    this.indicators(c,scene,state,actors,t);
    c.restore();
  }
  indicators(c,s,state,actors,t){
    const target=this.targetId;
    const hero=actors[0];
    if(s.id==='inn-upstairs'){
      c.font='bold 11px monospace';c.textAlign='center';c.fillStyle='#ffe697';c.fillText('8',X(843),Y(207)-33);
    }
    for(const p of s.landmarks){
      if(!p.interactive||state.inventory[pickUps[p.id]])continue;
      const x=X(p.x+p.w/2),y=Y(p.y+p.h/2),active=p.id===target;
      const angle=Math.sin(t*3+x);
      if(pickUps[p.id]||p.id==='chapel_install_log'||p.id==='return_exposure_file')drawItem(c,p,x,y);
      if(/^room\d_door$/.test(p.id)){
        c.font='bold 10px monospace';c.textAlign='center';c.fillStyle='#ffe697';c.fillText(p.id[4],x,Y(195)-33);
      }
      if(!this.hints&&!active)continue;
      const raised=/clock|bell|console/.test(p.type)?32:14;
      if(p.id==='square_clock_face'&&!active)continue;
      let markY=y-raised+Math.round(angle*1.5);
      if(Math.abs(hero.x-x)<18 && markY>hero.y-44 && markY<hero.y+5)markY=hero.y-49;
      mark(c,x,markY,active,angle);
    }
    for(const a of actors.slice(1)){
      box(c,a.x-6,a.y-52,13,8,ink);box(c,a.x-5,a.y-51,11,6,'#fff5cf');
      box(c,a.x-1,a.y-45,3,3,'#fff5cf');
      for(let i=-1;i<=1;i++)box(c,a.x+i*3,a.y-49,1,2,ink);
    }
    for(const p of s.portals)if(!p.revealFlag||state.flags[p.revealFlag])portal(c,p,t,target===p.id,hero);
    if(s.id==='clock-basement'){
      [state.flags.conrad_routes_light,state.flags.arthur_stops_clock,state.flags.beatrice_rings_seventh].forEach((on,i)=>{
        const x=X(392+58*i),y=Y(129);
        oval(c,x,y,9,9,ink);oval(c,x,y,6,6,on?'#ffda72':'#785265');
      });
    }
  }
}
