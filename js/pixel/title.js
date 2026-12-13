import {box,line,oval} from './terrain.js';
import {random} from './mesh.js';

const shapes={
  T:['11111111111','11111111111','11001110011','10001110001','00001110000','00001110000','00001110000','00001110000','00001110000','00001110000','00001110000','00001110000','00001110000','00011111000','00111111100'],
  I:['1111111','0111110','0011100','0011100','0011100','0011100','0011100','0011100','0011100','0011100','0011100','0011100','0011100','0111110','1111111'],
  M:['111100000001111','011110000011110','011110000011110','011111000111110','011111000111110','011011101110110','011011101110110','011011101110110','011001111100110','011001111100110','011000111000110','011000010000110','011000010000110','011100000001110','111110000011111'],
  E:['11111111111','01111111111','00111000011','00111000001','00111000000','00111000100','00111001100','00111111100','00111111100','00111001100','00111000100','00111000001','00111000011','01111111111','11111111111'],
  C:['000111111100','001111111111','011110000111','111100000011','111000000001','111000000000','111000000000','111000000000','111000000000','111000000000','111000000001','111100000011','011110000111','001111111110','000111111000'],
  H:['11111100111111','01111000011110','01111000011110','00111000011100','00111000011100','00111000011100','00111000011100','00111111111100','00111111111100','00111000011100','00111000011100','00111000011100','00111000011100','01111100111110','11111100111111']
};
function star(c,x,y,n,col) {
  for(let i=-n;i<=n;i++){
    const w=i===0?n-1:Math.floor((1-Math.abs(i)/n)**3*n*.57);
    box(c,x-w,y+i,2*w+1,1,col);
  }
}
export function logo(){
  const c=document.querySelector('#wordmark').getContext('2d');
  c.clearRect(0,0,256,57);
  const paint=(dx,dy,tone)=>{
    let x=7+dx;
    for(const a of 'TIME ECH'){
      if(a===' '){x+=13;continue;}
      const rows=shapes[a];
      rows.forEach((row,j)=>[...row].forEach((v,i)=>{
        if(v==='1')box(c,x+i*2,10+j*2+dy,2,2,tone||(j<8?'#fff8d9':j<12?'#ffeac2':'#ffd992'));
      }));
      x+=2*rows[0].length+4;
    }
    return x+16;
  };
  paint(2,4,'#140e32');paint(0,3,'#6e3655');paint(0,2,'#c27361');
  const x=paint(0,0),y=25;
  oval(c,x+1,y+2,17,17,'#191034');oval(c,x,y+2,16,16,'#be6550');
  oval(c,x,y,16,16,'#ffda85');oval(c,x,y,14,14,'#583557');
  oval(c,x,y,13,13,'#ffdb91');oval(c,x,y,12,12,'#292357');
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    box(c,x+Math.sin(a)*10-(i%3?0:1),y+Math.cos(a)*10-(i%3?0:1),i%3?1:2,i%3?1:2,'#ffde94');
  }
  line(c,x,y,x-6,y-5,'#fff5ba',2);line(c,x,y,x+6,y-7,'#fff1b2',2);
  oval(c,x,y,1,1,'#ffcd6a');star(c,x+12,y-11,6,'#fff8bb');
  star(c,3,38,3,'#ffdca7');star(c,108,21,4,'#ffdf94');star(c,100,29,2,'#ffdf94');
  star(c,59,6,4,'#fff5cd');
}
export function icon(name){
  const path=({
    play:'M5 2H7V3H9V4H11V6H13V7H15V9H13V10H11V12H9V13H7V14H5Z',
    resume:'M2 7H4V5H6V3H8V6H11V7H13V9H14V13H12V11H11V10H8V13H6V11H4V9H2Z',
    book:'M1 3H3V2H7V3H9V2H13V3H15V14H9V15H7V14H1ZM3 4V12H7V5H6V4ZM13 4H10V5H9V12H13Z',
    gear:'M6 1H10V3H12V2H14V4H13V6H15V10H13V12H14V14H12V13H10V15H6V13H4V14H2V12H3V10H1V6H3V4H2V2H4V3H6ZM6 5V6H5V10H6V11H10V10H11V6H10V5Z',
    sound:'M1 6H4V5H5V4H6V3H8V13H6V12H5V11H4V10H1ZM10 5H11V6H12V10H11V11H10ZM12 2H13V3H14V5H15V11H14V13H13V14H12V12H13V4H12Z',
    silent:'M1 6H4V5H5V4H6V3H8V13H6V12H5V11H4V10H1ZM10 6H11V7H13V6H14V8H13V9H14V11H13V10H11V11H10V9H11V8H10Z',
    full:'M1 1H7V3H3V7H1ZM9 1H15V7H13V3H9ZM1 9H3V13H7V15H1ZM13 9H15V15H9V13H13Z',
    exit:'M1 5H5V1H7V7H1ZM9 1H11V5H15V7H9ZM1 9H7V15H5V11H1ZM9 9H15V11H11V15H9Z',
    save:'M1 1H12V2H13V3H14V4H15V15H1ZM4 2V6H11V2H10V5H8V2ZM4 9V14H12V9Z',
    pin:'M5 1H11V2H13V4H14V9H12V11H10V13H9V15H7V13H6V11H4V9H2V4H3V2H5ZM6 4V8H10V4Z',
    diamond:'M8 0H9V3H10V5H11V6H13V7H16V9H13V10H11V11H10V13H9V16H7V13H6V11H5V10H3V9H0V7H3V6H5V5H6V3H7V0Z'
  })[name];
  return '<svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges"><path fill-rule="evenodd" d="'+path+'"/></svg>';
}
export function titleScene(ui){
  logo();
  const surface=document.getElementById('title-canvas'),c=surface.getContext('2d'),r=random(36881);
  const particles=Array.from({length:188},()=>[r()*800,r()*450,r()*6.28]);
  let last=-60;
  function draw(now){
    ui.titleAnimation=requestAnimationFrame(draw);
    if(now-last<55)return;
    last=now;
    c.clearRect(0,0,800,450);
    if(!ui.effects)return;
    const t=now*.001;
    for(const [x,y,k] of particles){
      const v=Math.sin(t*1.7+k*9);
      if(v<0)continue;
      c.globalAlpha=v*v*.82;
      if(y<128)star(c,x,y,k>5?2:1,'#fff6ca');
      if(y>305&&x>277&&x<460&&y<379)box(c,x+Math.sin(t+k)*7,y,1+k*1.2,1,'#ffcd90');
      if(y>170&&k>2.5){
        const a=(x+t*(3+k))%800,b=(y+460-(t*5%460))%460;
        c.globalAlpha*=.72*Math.min(1,a/24,(800-a)/24,b/24,(460-b)/24);
        star(c,a,b,k>5.8?2:1,'#ffc770');
      }
    }
    c.globalAlpha=1;
  }
  draw(0);
}
