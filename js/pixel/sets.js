import {X,Y,S,Mesh,canvas,random} from './mesh.js';
import {hashString} from '../utils.js';
import {box,line,oval,tree,wood,rug,exterior,cavern,glow} from './terrain.js';
import {building} from './architecture.js';
import {prop} from './props.js';
import {actor} from './actors.js';

const buildings={
  town:[['master_clock_tower',576,289,148,.12],['bakery',180,244,155,.29],['bookbinder',983,248,155,-.26]],
  'inn-yard':[['lakeside_inn',576,279,239,.1],['inn_shed',943,234,117,-.29]],
  'chapel-hill':[['chapel_tower',559,283,191,.08]],
  'photo-lane':[['silver_salt_studio',320,293,211,.18],['frame_shop',790,293,174,-.22]],
  'archive-lane':[['town_archive',500,280,205,-.1]],
  harbor:[['harbor_control',292,266,171,.23],['lighthouse_watchtower',1093,254,93,.09]]
};
const outdoorProps={
  town:[['lamp',456,344],['lamp',694,420],['barrel',101,294],['crate',1066,302],['bench',706,606,86,27,.21],['bench',910,614,86,27,-.22],['board',864,559,65,49],['lamp',855,610]],
  'inn-yard':[['lamp',478,343],['lamp',691,345],['crate',903,360],['barrel',1017,328],['barrel',1052,322],['bench',710,494,96,29,-.23],['plant',444,331],['plant',729,332]],
  'chapel-hill':[['lamp',456,360],['lamp',666,361],['bench',770,560,101,28,-.24],['crate',285,403,58],['lamp',446,596],['lamp',679,596]],
  'photo-lane':[['board',1017,452,54,52],['crate',888,430],['crate',930,430],['frame',560,321,50,65,.27],['lamp',207,350],['lamp',425,350],['plant',704,339],['plant',872,340]],
  'archive-lane':[['board',275,408,50,50],['lamp',365,354],['lamp',640,354],['crate',696,432],['chest',745,432],['barrel',796,432],['bench',363,558,86,27,.17]],
  harbor:[['lamp',565,421],['lamp',793,422],['lamp',965,447],['clock',512,310],['crate',143,443],['barrel',185,439],['barrel',218,447],['crate',269,441],['chest',330,442],['barrel',410,441],['barrel',470,440],['boat',822,598,116,57,.12],['ferry',919,242,147,59,-.21],['post',634,421,22,18,0,10],['post',760,421,22,18,0,22],['post',896,426,22,18,0,33]]
};
const insideProps={
  'player-room':[
    ['innWindow',233,130,72],['fireplace',392,190,84,44],['shelf',602,188,54,29],['board',530,189,90,61],
    ['wardrobe',162,220,53,30,.14],['bed',205,282,83,75,.12],['nightstand',277,287,45,25,.05],
    ['desk',530,296,110,44,-.07],['chest',602,347,49,27,-.15],['bench',520,348,37,20,-.11],
    ['plant',275,180],['plant',151,376],['plant',603,404],['wallLamp',467,165],['wallLamp',315,166],
    ['column',315,150,15,17],['column',465,150,15,17]
  ],
  'inn-upstairs':[['bench',455,291,72,24],['table',575,277,46,23],['stairs',76,334,55,85],['plant',889,353],['plant',196,346]],
  'inn-lobby':[
    ['fireplace',190,171,85,45],['innWindow',294,139,55],['innWindow',393,139,55],['desk',530,230,96,40,.04,'reception'],
    ['table',380,331,72,30,.18],['bench',380,292,64,18,.18],['bench',192,294,78,20,.2],
    ['shelf',687,197,60,31],['crate',663,270],['barrel',704,267],['stairs',698,375,58,112],
    ['lamp',255,198],['wallLamp',614,155],['plant',148,421],['plant',302,163],['plant',603,426]
  ],
  'clock-cabin':[
    ['gears',385,199,164],['gear',625,329,75],['desk',158,248,78,37,.17],['control',551,227,79],
    ['board',173,145,121,58],['barrel',570,334],['crate',647,330],['wallLamp',255,150],['lamp',454,219]
  ],
  'chapel-interior':[
    ['window',174,141,55],['window',292,141,54,28,0,'rose'],['window',384,141,69],['window',476,141,54,28,0,'rose'],['window',596,141,55],
    ['bells',384,190,202],['rope',588,184,25],['bench',216,273,102,22],['bench',216,361,102,22],['bench',552,281,102,22],
    ['lamp',244,207],['lamp',517,207],['stairs',675,365,45,89],['plant',643,207]
  ],
  'chapel-belfry':[
    ['bell',425,326,115],['rope',508,294,24],['column',240,357,32,68],['column',610,351,32,68],['desk',707,366,115,32],
    ['window',425,191,79],['window',695,217,64],['lamp',293,243],['stairs',118,373,70,98],['barrel',791,301]
  ],
  'photo-studio':[
    ['board',180,228,134,76],['camera',308,265,52,31,.25],['lab',516,241,78,31],['desk',642,252,78,34],
    ['shelf',446,171,47],['board',686,174,80,58],['window',303,148,62],['wallLamp',374,151],['lamp',554,249],
    ['plant',165,384],['plant',686,413]
  ],
  'archive-room':[
    ['desk',430,219,95,37],['desk',430,345,133,34,.07],['board',549,175,138,59],['board',292,160,95,48],
    ['shelf',116,188,47,34,.14],['shelf',174,196,47,34,.15],['shelf',694,185,49,34,-.17],['shelf',750,219,46,34,-.14],
    ['chest',179,369,92,31],['window',430,146,66],['lamp',354,237],['lamp',530,337],['plant',682,401]
  ],
  'harbor-control':[
    ['control',552,230,151],['clock',260,298,80],['desk',154,227,86,34,.17],['shelf',650,153,59],
    ['board',259,150,78,55],['window',391,150,88],['crate',643,354],['barrel',684,352],['wallLamp',475,154]
  ],
  'low-tide-cave':[['control',685,292,103],['board',523,187,92,43],['lamp',154,225]],
  'clock-basement':[
    ['control',450,364,180],['gears',153,287,80],
    ['gear',745,276,78],['gear',747,386,78],['column',225,235,30,77],['column',674,235,30,77],['stairs',450,511,55,66],
    ['wallLamp',190,160],['wallLamp',706,168]
  ],
  'hidden-darkroom':[
    ['lab',300,284,82,34],['desk',184,242,79,34],['shelf',114,174,43],['crate',410,373],['frame',560,236,78,99,0,'empty'],
    ['board',231,160,84,64],['wallLamp',405,143],['wallLamp',661,164]
  ]
};
const carpets={
  'player-room':[[161,293,120,94],[324,214,139,111,1],[488,277,104,103],[353,384,63,52,1]],
  'inn-upstairs':[[120,227,757,90,1]],'inn-lobby':[[294,257,212,153,1],[144,218,113,104]],
  'archive-room':[[301,216,267,197,1]],'chapel-interior':[[315,190,139,259,1]],
  'clock-cabin':[[300,238,167,134]],'photo-studio':[[258,231,213,158,1]],
  'clock-basement':[[267,165,369,290,1]],'hidden-darkroom':[[274,252,251,145]],
  'harbor-control':[[305,214,161,154]]
};
function room(c,s,r){
  const [x,y,w,h]=s.layout.room||[40,90,770,357];
  const l=X(x),b=Y(y+h),u=X(w),top=Y(y+(s.id==='inn-upstairs'?104:69)),v=b-top;
  const dark=s.id==='hidden-darkroom', stone=s.shell==='tower'||s.id==='clock-cabin';
  const edge=stone?'#24233f':'#351c35';
  // Cutaway wall, stepped moulding and varying lengths of floorboard.
  box(c,l-7,top-91,u+14,v+103,'#171329');
  wood(c,l+7,top,u-14,v,r,dark?0x513049:stone?0x57405a:0x985044);
  for(const rect of carpets[s.id]||[])rug(c,...rect);
  box(c,l,top-87,u,87,edge);
  for(let j=4;j<u-10;j+=16){
    const paint=stone?['#574d71','#645574']:dark?['#70324c','#612842']:['#a75d48','#b4684e'];
    box(c,l+j,top-80,15,72,paint[j%3?0:1]);
    box(c,l+j+1,top-80,1,70,'#f6c89450');
    for(let i=0;i<6;i++)box(c,l+j+r()*12,top-76+r()*54,1,6,'#39153455');
    box(c,l+j,top-24,15,17,stone?'#393852':'#6d3742');
    box(c,l+j+4,top-21,7,11,edge);
  }
  for(const i of [0,7,56,78,85]){
    box(c,l,top-87+i,u,5,edge);box(c,l,top-87+i,u,1,stone?'#ad8692':'#ef935d');
  }
  for(let j=0;j<=u;j+=66){
    box(c,l+j,top-85,8,86,edge);box(c,l+j+1,top-85,3,81,stone?'#82677d':'#884346');
    box(c,l+j-2,top-83,12,10,edge);
  }
  for(const a of [l,l+u-14]){
    box(c,a,top-87,14,v+90,edge);box(c,a+2,top-84,3,v+83,'#8a5260');
    for(let j=top-56;j<b;j+=56){
      box(c,a-2,j,18,11,'#1d152b');box(c,a-2,j,18,3,'#a75f50');
    }
  }
  box(c,l,b-8,u,14,'#25182f');box(c,l,b-10,u,4,'#884845');
  const g=c.createLinearGradient(0,top,0,top+65);
  g.addColorStop(0,'#220e2a98');g.addColorStop(1,'#220e2a00');
  c.fillStyle=g;c.fillRect(l,top,u,65);
  for(const j of [-1,1]){
    const a=j<0?l:l+u;
    const sh=c.createLinearGradient(a,0,a-j*55,0);
    sh.addColorStop(0,'#170e2db5');sh.addColorStop(1,'#160d2900');
    c.fillStyle=sh;c.fillRect(a,top-87,-j*55,v+93);
  }
  if(s.id==='chapel-belfry'){
    for(const [id,[a,t,w,h]] of Object.entries(s.layout.walls))if(id.includes('void')&&t>=188)box(c,X(a),Y(t),X(w),Y(h),'#171329');
  }
  if(s.id==='photo-studio'||dark){
    for(let n=0;n<2;n++){
      const left=X(160+n*288),y=Y(60+n*26);
      line(c,left,y,left+105,y+14,'#35172e');line(c,left+105,y+14,left+218,y,'#35172e');
      for(let i=0;i<8;i++){
        const b=y+Math.min(i,7-i)*3+1;
        box(c,left+25*i+18,b,17,21,'#ffe8bd');box(c,left+25*i+20,b+2,13,14,i%2?'#745064':'#48405c');
        box(c,left+25*i+24,b-3,3,6,'#a6614b');
      }
    }
  }
}
function arrangements(s,state,add,c){
  if(s.id==='inn-lobby')add('keyRack',530,167,80,55,0,state.inventory.unnumbered_key?'returned':'');
  if(s.id==='inn-upstairs'){
    for(let i=0;i<6;i++){
      const x=154+i*116;
      add('door',x,195,46,20);
      if(i!==5)add('wallLamp',x+58,168,22);
    }
    add('door',843,207,51,20,0,'open');
  }
  if(s.id==='clock-cabin')add('stairs',669,381,46,87);
  if(s.id==='clock-basement'){
    const filled=state.flags.slot_seven_filled;
    add('lever',233,429,78,31,0,filled?'off':'');
    add('knob',667,429,78,31,0,filled?'':'covered');
    // Same order as the room plaques upstairs. A remembered portrait
    // alone does not put a witness back on the wall.
    const witnesses=['arthur','beatrice','conrad','dorothea','elias','florence',filled?'ada':'empty'];
    witnesses.forEach((id,index)=>{
      const i=index-3;
      add('frame',450+i*65,192+i*i*6,50,61,0,id);
    });
  }
  if(s.id==='photo-studio'&&!state.flags.counterweight_raised)add('gear',92,265,68,32,.12);
  for(const p of s.portals){
    if(p.revealFlag&&!state.flags[p.revealFlag])continue;
    const x=p.x+p.w/2,y=p.y+p.h/2;
    if(p.type==='door'&&p.y>s.height*.78){
      wood(c,X(p.x),Y(p.y+5),X(p.w),Y(p.h+7),()=>.4,0x85433d);
      for(const k of [-1,1])box(c,X(x+k*p.w*.5)-3,Y(p.y),7,Y(p.h+8),'#291c33');
    }else if(p.id==='studio_to_darkroom'||p.id==='darkroom_to_studio'||p.type==='cave')add('door',x,y+23,52,22,0,'open');
  }
}
// Draw the ground once per scene. Each prop retains its own depth for actors.
export function buildScene(s,state) {
  const r=random(hashString(s.id)),out=s.kind==='outdoor',cave=s.id==='low-tide-cave';
  const pad=185,base=canvas(X(s.width)+2*pad,Y(s.height)+2*pad),c=base.getContext('2d');
  c.translate(pad,pad);
  const things=[],lights=[],meshes=new Map();
  if(out)exterior(c,s,r);else if(cave)cavern(c,s,r);else room(c,s,r);
  function add(type,x,y,w=42,d=31,angle=0,variant='',house=false) {
    const key=[type,w,d,angle,variant].join(':');
    if(!meshes.has(key)){
      const m=new Mesh(angle,hashString(key));
      if(house)building(m,type);else prop(m,type,w,d,variant);
      const baked=m.bake();
      if(type==='frame'&&s.id==='clock-basement'&&variant!=='empty'){
        const photo=baked.img.getContext('2d');
        const u=-baked.left-13,v=-baked.top-36;
        photo.imageSmoothingEnabled=false;
        photo.drawImage(actor({id:variant}),15,1,35,44,u,v,26,33);
        box(photo,u,v,26,33,'#bd86542b');
      }
      meshes.set(key,baked);
    }
    const bake=meshes.get(key);
    if(type==='innWindow')type='window';
    const ax=X(x),ay=Y(y);
    if(!['window','wallLamp','board','frame'].includes(type)){
      oval(c,ax+X(w*.09),ay+3,X(w*.61),Y(d*.72),'#24173e68');
      oval(c,ax,ay,X(w*.51),Y(d*.6),'#200e2d79');
    }
    if(house){
      for(let i=0;i<60;i++)box(c,ax-X(w*.45)+i,ay-14+i,X(w*.96),1,'#22204365');
    }
    things.push({...bake,x:ax,y:ay,order:['door','window','stairs'].includes(type)?-1:ay+Y(d*.38),type,house});
    // Project the flame itself. The hearth is set into the front of the wall.
    const height=({fireplace:29,lamp:74,wallLamp:49,nightstand:54,window:44})[type];
    if(height)lights.push({x:ax,y:ay+(type==='fireplace'?Y(30):0)-X(height),
      r:type==='window'?72:type==='fireplace'?86:44,type,owner:things.at(-1)});
  }
  if(out){
    for(const [type,x,y,w,a] of buildings[s.id])add(type,x,y,w,86,a,'',true);
    const garden=(x,y,kind,small=false)=>{
      const ax=X(x),ay=Y(y),key='tree'+kind+small+Math.floor(r()*5);
      if(!meshes.has(key))meshes.set(key,tree(r()*100000,kind,small));
      oval(c,ax+(small?4:17),ay,small?29:58,small?11:23,'#1f1c4564');
      things.push({...meshes.get(key),x:ax,y:ay,order:ay,type:'tree'});
    };
    const east=s.id==='harbor'?575:s.width;
    for(let x=25;x<east;x+=73+r()*53){
      if(Math.abs(x-576)<58&&s.id!=='harbor') continue;
      garden(x,24+r()*80,r()>.72?2:0);
      if(x<east*.37||x>east*.65)garden(x,s.height+38+r()*80,r()>.54?1:0);
    }
    for(let y=130;y<s.height;y+=83){
      for(const x of [14,east-18]){
        if(y>300&&y<542||s.id==='harbor'&&x>320)continue;
        garden(x,y+r()*42,r()>.42?0:2);
      }
    }
    for(const [id,[x,y,w,h]] of Object.entries(s.layout.walls))if(id.includes('tree'))garden(x+w/2,y+h*.7,1);
    const clusters=({
      town:[[334,252],[798,226],[270,575],[949,647],[385,722],[770,574],[931,191]],
      'inn-yard':[[288,272],[819,263],[320,632],[935,579],[159,423],[784,635]],
      'chapel-hill':[[342,314],[764,290],[129,571],[944,512],[345,708],[835,703]],
      'archive-lane':[[175,347],[822,289],[951,629],[268,604]],
      'photo-lane':[[105,265],[668,208],[277,599],[1024,581],[767,706]],
      harbor:[[98,244],[163,629],[407,642]]
    })[s.id];
    for(const [i,[x,y]] of clusters.entries()){
      garden(x,y,i%3?1:2);
      for(let j=0;j<4;j++)garden(x+j*34-52,y+15+r()*25,j===2?1:0,true);
      for(let j=0;j<46;j++)box(c,X(x+(r()-.5)*180),Y(y+24+r()*68),2,2,j%2?'#ffa685':'#ff7b93');
    }
  }
  for(const args of (out?outdoorProps:insideProps)[s.id])add(...args);
  arrangements(s,state,add,c);
  for(const light of lights)if(light.type==='window'){
    // Bands cast by the leaded glass.
    c.save();c.globalCompositeOperation='screen';
    const {x,y}=light;
    for(let i=-2;i<=1;i++){
      const l=x+i*11;
      c.beginPath();c.moveTo(l,y+9);c.lineTo(l+9,y+9);c.lineTo(l+98,y+161);c.lineTo(l+79,y+161);c.closePath();
      const g=c.createLinearGradient(x,y,x+88,y+165);
      g.addColorStop(0,'#ffdb97ad');g.addColorStop(.6,'#ffe5954a');g.addColorStop(1,'#ffe59500');
      c.fillStyle=g;c.fill();
    }
    c.restore();
  }
  if(!out&&!cave)glow(c,X(s.width*.52),Y(s.height*.61),210,'230,104,56',.1);
  return {base,pad,things,lights,out,cave};
}
