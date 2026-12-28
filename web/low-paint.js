// The compatibility renderer projects the same XYZ positions as WebGL.
// A camera-space near-plane clip keeps the floor stable during fast turns.
const NEAR=.25,PI=Math.PI,TAU=PI*2
const clamp=(a,min,max)=>Math.max(min,Math.min(a,max))
export const hex=v=>typeof v==='number'?'#'+v.toString(16).padStart(6,'0'):v

export function lens(hero,forward,w,h,zoom,tilt,fov){
  const dist=6.45+zoom+(w/h<1.28?.72:0),height=4.66+zoom*.4+tilt*2.3+Math.max(0,hero.y)*.2
  const pitch=clamp(Math.atan2(height-1.04,dist+2.85)+tilt*.55,.19,1.09)
  const x=hero.x-dist*forward.x-.4*forward.z,z=hero.z-dist*forward.z+.4*forward.x
  const fx=forward.x,fz=forward.z,c=Math.cos(pitch),s=Math.sin(pitch)
  const focal=h*.5/Math.tan(fov*PI/360)
  const project=(wx,wy,wz)=>{
    const a=wx-x,b=wy-height,d=wz-z
    const along=a*fx+d*fz,depth=c*along-s*b
    const u=focal*(fx*d-fz*a),v=-focal*(s*along+c*b)
    const scale=1/Math.max(NEAR,depth)
    return {x:w*.5+u*scale,y:h*.5+v*scale,depth,behind:depth<NEAR,u,v}
  }
  return {project,focal,sight:{x,y:height,z,pitch,aspect:w/h,fov}}
}

export class Painter{
  constructor(ctx){this.ctx=ctx}
  frame(view){
    this.project=view.project;this.w=view.w;this.h=view.h;this.focal=view.focal
    this.camera=view.sight;this.time=view.time
  }
  // A continuous, closed path crossing behind the eye is clipped as a
  // polygon. Open lines are split so they don't bridge the back of the room.
  path(points,close=true){
    const {ctx:c,w,h}=this
    let code=15,behind=0
    for(const p of points){
      if(p.behind)behind++
      code&=(p.x<0?1:p.x>w?2:0)|(p.y<0?4:p.y>h?8:0)
    }
    if(behind===points.length||(!behind&&code))return false
    c.beginPath()
    if(!behind){
      c.moveTo(points[0].x,points[0].y)
      for(let i=1;i<points.length;i++)c.lineTo(points[i].x,points[i].y)
    }else{
      let prev=close?points.at(-1):null,started=false
      for(const p of points){
        if(prev&&prev.behind!==p.behind){
          const frac=(NEAR-prev.depth)/(p.depth-prev.depth)
          const x=w*.5+(prev.u+frac*(p.u-prev.u))/NEAR
          const y=h*.5+(prev.v+frac*(p.v-prev.v))/NEAR
          if(!started||(!close&&prev.behind))c.moveTo(x,y)
          else c.lineTo(x,y)
          started=true
        }
        if(!p.behind){
          if(started)c.lineTo(p.x,p.y)
          else c.moveTo(p.x,p.y)
          started=true
        }
        prev=p
      }
    }
    if(close)c.closePath()
    return true
  }
  face(points,fill,stroke=null,width=1){
    if(!this.path(points))return
    const c=this.ctx
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
  }
  line(points,color,width=1){
    if(!this.path(points,false))return
    const c=this.ctx;c.lineWidth=width;c.strokeStyle=color;c.stroke()
  }
  floor(x,z,hx,hz,y,fill,stroke=null,width=1){
    const p=this.project
    this.face([p(x-hx,y,z-hz),p(x+hx,y,z-hz),p(x+hx,y,z+hz),p(x-hx,y,z+hz)],fill,stroke,width)
  }
  arc(x,z,r,y,fill,stroke,width=1,heading=0,half=PI,scale=1){
    const p=this.project,n=Math.max(7,Math.ceil(half*15)),q=[]
    if(half<PI-.001)q.push(p(x,y,z))
    for(let i=0;i<=n;i++){
      const a=heading+(2*i/n-1)*half
      q.push(p(x+Math.sin(a)*r,y,z+Math.cos(a)*r*scale))
    }
    this.face(q,fill,stroke,width)
  }
  glow(x,y,z,r,color,opacity=.5){
    const {ctx:c,w,h}=this,p=this.project(x,y,z)
    if(p.behind)return
    const s=Math.min(h*.9,r*this.focal/p.depth)
    if(s<.25||p.x< -s||p.x>w+s||p.y< -s||p.y>h+s)return
    const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,s)
    g.addColorStop(0,color);g.addColorStop(1,color+'00')
    const old=c.globalAlpha;c.globalAlpha*=Math.min(opacity,1)
    c.fillStyle=g;c.fillRect(p.x-s,p.y-s,s*2,s*2)
    c.globalAlpha=old
  }
  gem(x,y,z,r,height,color,shine='#fff1ca',angle=0){
    const p=this.project,top=p(x,y+height,z),low=p(x,y-height,z),q=[]
    for(let i=0;i<4;i++){
      const a=angle+i*PI*.5
      q.push(p(x+Math.sin(a)*r,y,z+Math.cos(a)*r))
    }
    const f=q.reduce((a,b)=>a.depth<=b.depth?a:b)
    const k=q.indexOf(f)
    this.face([q[(k+3)%4],top,f,low],color,shine,.65)
    this.face([f,top,q[(k+1)%4],low],shine,color,.5)
  }
  box(x,z,hx,hz,lo,hi,front,side,top,outline=null){
    const eye=this.camera,p=this.project
    const a=x-hx,b=x+hx,d=z-hz,e=z+hz
    const sx=eye.x<x?a:b,sz=eye.z<z?d:e
    if(Math.abs(eye.z-z)>hz)this.face([p(a,lo,sz),p(b,lo,sz),p(b,hi,sz),p(a,hi,sz)],front,outline)
    if(Math.abs(eye.x-x)>hx)this.face([p(sx,lo,d),p(sx,lo,e),p(sx,hi,e),p(sx,hi,d)],side,outline)
    if(eye.y>hi)this.floor(x,z,hx,hz,hi,top,outline)
  }
  column(x,z,r,lo,hi,colors,n=8,top=null,taper=1){
    const p=this.project,cam=this.camera
    const dx=cam.x-x,dz=cam.z-z,cap=[]
    let a=-PI/n,u=Math.sin(a),v=Math.cos(a)
    for(let i=0;i<n;i++){
      a+=TAU/n
      const b=Math.sin(a),d=Math.cos(a)
      const q=p(x+r*u*taper,hi,z+r*v*taper)
      if(top)cap.push(q)
      if((u+b)*dx+(v+d)*dz>r*(1+Math.cos(TAU/n))){
        this.face([p(x+r*u,lo,z+r*v),p(x+r*b,lo,z+r*d),p(x+r*b*taper,hi,z+r*d*taper),q],
          colors[i%colors.length])
      }
      u=b;v=d
    }
    if(top&&cam.y>hi)this.face(cap,top)
  }
}
