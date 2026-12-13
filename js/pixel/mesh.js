// Small orthographic software renderer. Floor positions stay in Godot coordinates.
// Only static meshes are baked. Animation, actors, lights and occlusion run in real time.
export const S = .75, TILT = .78;
export const X = v=>Math.round(v*S), Y = v=>Math.round(v*S*TILT);
export function canvas(w,h) {
  const c=document.createElement('canvas');
  c.width=Math.ceil(w); c.height=Math.ceil(h);
  c.getContext('2d',{willReadFrequently:true}).imageSmoothingEnabled=false;
  return c;
}
export function random(seed=1) {
  return () => ((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
const clamp=v=>Math.max(0,Math.min(255,v))|0;
export function shade(color,k) {
  const n=typeof color==='number'?color:parseInt(color.slice(1),16);
  return (clamp((n>>16)+k*1.16)<<16)|(clamp((n>>8&255)+k)<<8)|clamp((n&255)+k*.73);
}
export const css=(c,k=0)=>'#'+shade(c,k).toString(16).padStart(6,'0');
const tau=Math.PI*2;
export class Mesh {
  constructor(angle=0,seed=1701) {
    this.c=Math.cos(angle); this.s=Math.sin(angle);
    this.tris=[]; this.rand=random(seed);
  }
  project(x,y,z) {
    const d=x*this.s+y*this.c;
    return [(x*this.c-y*this.s)*S,(d*TILT-z)*S,d+z*TILT];
  }
  face(pts,color,lit=true) {
    const [a,b,c]=pts;
    let step=0;
    if(lit){
      const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);
      let nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0];
      const brightness=(-.55*(nx*this.c-ny*this.s)+.18*(nx*this.s+ny*this.c)+.81*nz)/(Math.hypot(nx,ny,nz)||1);
      step=brightness>.68?23:brightness>.35?11:brightness>0?0:brightness>-.42?-18:-32;
    }
    const tone=shade(color,step), p=pts.map(q=>this.project(...q));
    for(let i=2;i<p.length;i++) this.tris.push([p[0],p[i-1],p[i],tone]);
  }
  // Cuboids are centered on (x,y), with their base at z.
  box(x,y,z,w,d,h,color) {
    const l=x-w/2,r=x+w/2,b=y-d/2,f=y+d/2,t=z+h;
    this.face([[l,b,t],[r,b,t],[r,f,t],[l,f,t]],color);
    this.face([[l,f,z],[l,f,t],[r,f,t],[r,f,z]],color);
    if (this.s>0) this.face([[r,b,z],[r,f,z],[r,f,t],[r,b,t]],color);
    else this.face([[l,b,z],[l,b,t],[l,f,t],[l,f,z]],color);
  }
  // A decoratively painted panel on a vertical surface.
  panel(x,y,z,w,h,color) {
    this.face([[x-w/2,y,z],[x-w/2,y,z+h],[x+w/2,y,z+h],[x+w/2,y,z]],color,false);
  }
  disc(x,y,z,r,color,n=24,aspect=1){
    const vs=[];
    for(let i=0;i<n;i++) vs.push([x+Math.cos(tau*i/n)*r,y,z+Math.sin(tau*i/n)*r*aspect]);
    this.face(vs,color,false);
  }
  lathe(x,y,z,r1,r2,h,color,n=12,phase=Math.PI/4) {
    const at=(i,r,t)=>[x+Math.cos(tau*i/n+phase)*r,y+Math.sin(tau*i/n+phase)*r,t];
    let top=[];
    for(let i=0;i<n;i++){
      const a=at(i,r1,z),b=at(i+1,r1,z),c=at(i+1,r2,z+h),d=at(i,r2,z+h);
      this.face([a,b,c,d],color);
      top.push(d);
    }
    if(r2>0) this.face(top,color);
  }
  beam(x,y,z,u,v,w,d,color) {
    const a=Math.atan2(v-z,u-x),i=Math.cos(a)*w/2,j=Math.sin(a)*w/2;
    const p=[[x-j,z+i],[u-j,v+i],[u+j,v-i],[x+j,z-i]];
    const front=p.map(([s,t])=>[s,y+d/2,t]),rear=p.map(([s,t])=>[s,y-d/2,t]);
    this.face(front,color,false);
    for(let n=0;n<4;n++)this.face([front[n],rear[n],rear[(n+1)%4],front[(n+1)%4]],shade(color,-12),false);
  }
  bake() {
    let left=0,right=0,top=0,bottom=0;
    for(const tri of this.tris) for(let i=0;i<3;i++) {
      const [x,y]=tri[i];
      left=Math.min(left,Math.floor(x)-2); right=Math.max(right,Math.ceil(x)+2);
      top=Math.min(top,Math.floor(y)-2); bottom=Math.max(bottom,Math.ceil(y)+2);
    }
    const w=right-left,h=bottom-top, img=canvas(w,h),ctx=img.getContext('2d');
    const buf=ctx.createImageData(w,h), rgba=buf.data, depth=new Float32Array(w*h).fill(-Infinity);
    // Barycentric z test, sampled once per pixel. No filtering or antialiasing.
    for(const [[ax,ay,az],[bx,by,bz],[cx,cy,cz],tone] of this.tris) {
      const ux=bx-ax,uy=by-ay,vx=cx-ax,vy=cy-ay,det=ux*vy-uy*vx;
      if(Math.abs(det)<.0001) continue;
      const x0=Math.floor(Math.min(ax,bx,cx)),x1=Math.ceil(Math.max(ax,bx,cx));
      const y0=Math.floor(Math.min(ay,by,cy)),y1=Math.ceil(Math.max(ay,by,cy));
      for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) {
        const dx=x+.5-ax,dy=y+.5-ay, u=(dx*vy-dy*vx)/det,v=(ux*dy-uy*dx)/det;
        if(u<-.00001||v<-.00001||u+v>1.00001)continue;
        const i=(y-top)*w+(x-left),z=az+u*(bz-az)+v*(cz-az);
        if(depth[i]>z+.001)continue;
        depth[i]=z;
        rgba[4*i]=tone>>16; rgba[4*i+1]=tone>>8&255; rgba[4*i+2]=tone&255; rgba[4*i+3]=255;
      }
    }
    // Single pixel ink silhouette and contact creases on large depth jumps.
    for(let i=w;i<w*(h-1);i++){
      const z=depth[i],j=i*4;
      if(z===-Infinity){
        if(Math.max(depth[i-1],depth[i+1],depth[i-w],depth[i+w])>-Infinity){
          rgba[j]=32;rgba[j+1]=23;rgba[j+2]=48;rgba[j+3]=228;
        }
      }else if(Math.max(depth[i-w],depth[i-1])>z+6) {
        rgba[j]*=.65; rgba[j+1]*=.63; rgba[j+2]*=.79;
      }
    }
    ctx.putImageData(buf,0,0);
    return {img,left,top};
  }
}

