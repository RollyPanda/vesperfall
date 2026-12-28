// Built in bays rather than a wall of arbitrary blocks. Inner capitals and
// arch spring lines align even as the procedural floor changes aspect ratio.
import {TAU,Frame,origin,lerp,mix,mul,plus,color,clamp} from './world-masonry.js'

const pi=Math.PI
const sides=[-1,1]
function pointed(sign,x,y,r,h,n){
  const arc=[]
  for(let i=0;i<=n;i++){
    const t=i/n,u=1-t
    arc.push([x+sign*r*(1-.81*t*t-.19*t*t*t),y+h*(1-u*(1-.17*t))])
  }
  return arc
}
export function ogive(b,x,y,r,h,w,z,d,c,n=7){
  for(const sign of sides){
    const inner=pointed(sign,x,y,r,h,n)
    const outer=pointed(sign,x,y,r+w,h+w*1.19,n)
    if(sign===1)b.strip(inner,outer,z,d,c,false)
    else b.strip(outer,inner,z,d,c,false)
  }
}
// Faceted jewels, stretched into lens-shaped metal carvings when rx != ry.
function jewel(b,x,y,z,rx,ry,depth,c){
  const a=[x,y-ry,z],d=[x+rx,y,z],e=[x,y+ry,z],f=[x-rx,y,z],m=[x,y,z+depth]
  b.tri(a,d,m,mul(c,.65));b.tri(d,e,m,mul(c,1.12))
  b.tri(e,f,m,mul(c,1.36));b.tri(f,a,m,mul(c,.9))
}
export function glare(b,x,y,z,w,h,c){
  b.quad([x-w*.5,y-h*.5,z],[x+w*.5,y-h*.5,z],[x+w*.5,y+h*.5,z],[x-w*.5,y+h*.5,z],c,[[0,0],[1,0],[1,1],[0,1]])
}
function pennon(g,x,y,z,w,h,phase){
  const {banner,bronze,p,biome}=g
  const N=10,M=15
  const at=(u,v,offset=0)=>{
    const fray=Math.max(0,Math.sin(u*22.71+phase*6))**3
    const billow=Math.sin(phase+u*10+v*1.78)*(.044+v*.067)+.009*Math.sin(u*31+phase)
    return [
      x+(u-.5)*w+v*v*.19*Math.cos(phase),
      y-h*(v-.07*v*v*Math.abs(u-.5)*2-.17*fray*v**5)-Math.sin(u*pi)*.12,
      z+w*billow*.52+v*.13+offset
    ]
  }
  const patch=(u1,v1,u2,v2,c,d=0)=>{
    const st=[[u1,v1],[u2,v1],[u2,v2],[u1,v2]]
    banner.face(st.map(([u,v])=>at(u,v,d)),c,st)
  }
  for(let u=0;u<N;u++){
    const shade=.74+.19*Math.sin(u*10/N+phase)+.14*Math.sin(u*31/N+phase)
    for(let v=0;v<M;v++){
      const glow=1-.55*(v/M)**1.3
      patch(u/N,v/M,(u+1)/N,(v+1)/M,mul(p.cloth,shade*glow))
    }
  }
  bronze.shaft([x-w*.69,y+.06,z],[x+w*.69,y+.06,z],.052,.052,p.brass,6)
  for(const s of sides){
    bronze.cyl(x+w*.67*s,y-.033,z,.105,.21,0,p.brass,5)
    bronze.shaft([x+s*w*.42,y+.06,z],[x+s*w*.42,y-.12,z+.04],.047,.032,p.brass)
  }
}
function fluted(g,f,r,h,complete=true,fine=true){
  const {p,high,stone,bronze,trim,light,rng}=g
  g.put(f)
  const k=8,a=pi/k
  const block=(m,y,R,H,T,c)=>m.cyl(0,y,0,r*R,H,r*T,c,k,a)
  const br=mul(p.brass,1.23)
  const shaft=mix(p.stone,p.dark,.33)
  block(stone,-.05,1.085,.22,1.085,p.stone)
  block(stone,.17,1.085,.12,.95,p.trim)
  block(stone,.29,.91,.41,.88,p.dark)
  block(bronze,.67,.89,.06,.89,br)
  block(stone,.73,.96,.092,.96,p.trim)
  block(stone,.822,.96,.16,.74,p.stone)
  block(bronze,.978,.79,.063,.79,p.brass)
  const top=complete?h-.63:h
  block(stone,1.04,.762,top-1.04,.699,shaft)
  const bands=complete?Math.max(0,Math.floor((top-1.26)/2)):0
  for(let i=1;i<=bands;i++){
    const t=i/(bands+1), radius=lerp(.763,.701,t)
    const y=lerp(1.04,top,t)
    block(stone,y,radius+.028,.094,radius+.029,p.dark)
    block(bronze,y+.073,radius+.03,.031,radius+.032,br)
  }
  if(fine)for(let i=0;i<k;i++){
    g.put(f.at(0,0,0,TAU*i/k))
    const radius=r*.66
    if(high)stone.cyl(radius*.42,1.025,radius,.081*r,top-1.025,.069*r,p.trim,5)
    if(top>1.38){
      const h1=Math.min((top-1.12)*.47,1.19)
      const z=radius+.055*r
      jewel(bronze,0,1.076+h1,z,.104*r,h1,.038*r,p.brass)
      if(h1>.6)jewel(light,0,1.2+h1,z+.04*r,.047*r,h1*.55,.018*r,mul(p.magic,1.68))
    }
    jewel(bronze,0,.484,.843*r,.166*r,.166,.069*r,br)
  }
  g.put(f)
  if(complete){
    block(stone,top,.867,.11,.89,p.stone)
    block(bronze,top+.11,.932,.077,.932,br)
    block(stone,top+.187,.82,.26,1.14,p.trim)
    block(stone,top+.447,1.16,.183,1.16,p.stone)
  }else{
    for(let i=0;i<5;i++){
      const a=i*TAU/5
      stone.cyl(Math.sin(a)*r*.41,top,Math.cos(a)*r*.41,.211*r,rng(.035,.4),.139*r,p.stone,5)
    }
  }
}
function taper(g,f,r,h,illuminated=false){
  const {p,stone,bronze,light}=g
  g.put(f)
  stone.cyl(0,0,0,r,.12*h,.89*r,p.trim)
  stone.cyl(0,.12*h,0,.71*r,.35*h,.68*r,p.dark)
  bronze.cyl(0,.47*h,0,.87*r,.035*h,.87*r,p.brass)
  stone.cyl(0,.505*h,0,.82*r,.39*h,.11*r,p.roof)
  bronze.cyl(0,.895*h,0,.2*r,.2*h,0,p.brass)
  if(illuminated)light.cyl(0,.167*h,0,.74*r,.247*h,.725*r,mul(p.magic,1.33))
}
function gate(g,aperture,sign){
  const {p,stone,trim,bronze,light,halo,home,boss}=g
  const f=new Frame(aperture.x,0,aperture.z-1.06), spring=5.54, R=1.77,H=2.32
  const metal=mul(p.brass,1.23)
  const stars=mul(p.magic,1.75)
  g.put(f)
  // The brighter approach and stair continue behind a portal even when open.
  for(let j=0;j<13;j++){
    const y=-.06+j*.264,z=.89-j*.56
    stone.box(0,y-.52,z,3.91,.51,.602,mul(p.stone,.74))
    bronze.box(0,y-.093,z+.31,3.3,.039,.038,metal)
  }
  for(const s of sides){
    const foot=f.at(s*2.38,0,0)
    fluted(g,foot,.684,spring)
    taper(g,foot.at(0,spring,0),.57,3.81,true)
    if(s===sign){
      g.put(foot)
      stone.box(s*.47,-.31,-.27,.86,7.66,1.02,p.dark)
      stone.box(s*.47,7.35,-.27,.88,.16,1.08,p.stone)
      bronze.box(s*.47,7.51,-.27,.88,.061,1.08,p.brass)
      taper(g,foot.at(s*.47,7.57,-.27),.463,4.06)
      pennon(g,s*.99,-.92,1.06,1.49,5.22,sign)
    }
    const back=foot.at(0,0,-3.41)
    fluted(g,back,.54,spring+.56,true,false)
    taper(g,back.at(0,spring+.56,0),.47,2.92)
  }
  g.put(f)
  ogive(stone,0,spring,R,H,.784,.45,1.154,p.stone,11)
  ogive(stone,0,spring,R+.72,H+.86,.184,.548,1.239,p.trim,11)
  ogive(bronze,0,spring,R+.53,H+.619,.063,.506,.112,metal,11)
  ogive(bronze,0,spring,R+.086,H+.106,.043,.569,.128,metal,11)
  ogive(light,0,spring,R+.196,H+.218,.047,.486,0,stars,11)
  ogive(stone,0,spring+.56,R,H,.522,-2.99,1,p.dark,9)
  for(const s of sides){
    const line=pointed(s,0,spring,R+.36,H+.416,9)
    for(let i=1;i<line.length-1;i++){
      const [x,y]=line[i]
      jewel(bronze,x,y,.45,.08,.099,.054,p.brass)
    }
    for(let i=0;i<3;i++){
      const xpos=(1.48-i*.43)*s,y=spring+2.12+i*.53
      bronze.cyl(xpos,y,0,.088,.87+i*.117,0,p.brass,5)
    }
  }
  // Clasp breaking through the joints of the arch.
  jewel(stone,0,spring+H+.37,.56,.492,.994,.291,p.dark)
  jewel(bronze,0,spring+H+.37,.811,.32,.73,.113,metal)
  jewel(light,0,spring+H+.37,.876,.21,.411,.126,stars)
  glare(halo,0,spring+H+.37,1.027,2.73,2.73,mul(p.magic,.66))
  taper(g,f.at(0,spring+H+.92,0),.292,2.21)
  g.put(origin)
}
function lantern(g,f,scale=1){
  const {p,stone,light,flame,halo,bronze,rng,high}=g
  const S=scale
  g.put(f)
  const c=mul(p.brass,1.36),d=mul(p.brass,.45)
  stone.cyl(0,0,0,.404*S,.79*S,.287*S,p.dark)
  stone.cyl(0,0,0,.52*S,.181*S,.402*S,p.stone)
  bronze.cyl(0,.721*S,0,.35*S,.061*S,.35*S,c)
  stone.cyl(0,.782*S,0,.34*S,.22*S,.249*S,p.trim)
  bronze.cyl(0,S,0,.187*S,.337*S,.473*S,d)
  bronze.cyl(0,1.337*S,0,.522*S,.085*S,.51*S,c)
  light.cyl(0,1.411*S,0,.431*S,.038*S,.414*S,mul(p.fire,2.84))
  const fire=plus(mul(p.fire,1.91),[.162,.026,.009])
  for(let j=0;j<3;j++){
    const turn=f.at(0,0,0,.06+Math.PI*j/3)
    flame.put(turn)
    const a=1.404*S,b=S*(j===1?3.02:2.67),w=.544*S
    flame.quad([-w,a,0],[w,a,0],[w,b,0],[-w,b,0],fire,[[0,0],[1,0],[1,1],[0,1]])
  }
  flame.put(f)
  for(let j=0;j<8;j++){
    const a=TAU*j/8,x=.289*S*Math.cos(a),z=.289*S*Math.sin(a)
    bronze.shaft([x*1.59,1.36*S,z*1.59],[x*1.93,1.69*S,z*1.93],.064*S,0,c,4)
  }
  if(high)for(let j=0;j<16;j++){
    const st=[rng(),2],w=rng(.008,.023)
    const x=rng(-.29,.29),z=rng(-.29,.29),y=1.49*S
    flame.tri([x-w,y,z],[x+w,y,z+w*.49],[x,y+w*3.73,z-w*.29],fire,[st,st,st])
  }
  // Two cross-axis pools preserve a glow at grazing camera angles.
  for(const a of [0,pi/2]){
    g.put(f.at(0,0,0,a))
    glare(halo,0,1.79*S,0,6*S,5.5*S,mul(p.fire,.52))
    glare(halo,0,1.69*S,0,2.35*S,2.76*S,mul(p.fire,.66))
  }
  g.put(origin)
}
export function sconceSites({rx,rz}){
  const lamps=[]
  for(const s of sides){
    for(const d of [-.69,0,.69]) lamps.push(new Frame(s*(rx+.295),0,rz*d,-s*pi*.5))
    lamps.push(new Frame(s*2.069,0,-rz-.26))
  }
  return lamps
}
function gallery(g){
  const {rx,rz,p,stone,bronze,light,high}=g
  for(const s of sides){
    const side=new Frame(s*(rx+.567),0,0,-s*pi*.5)
    g.put(side)
    stone.box(0,-1.38,0,rz*2+1.53,1.59,.569,p.stone)
    bronze.box(0,.15,.304,rz*2+1.58,.028,.038,p.brass)
    const n=Math.ceil(rz/2.69)
    for(let j=-n;j<=n;j++){
      const z=j*rz/n
      if(Math.abs(z)<.61||Math.abs(Math.abs(z)-.69*rz)<1)continue
      stone.box(z,.215,0,.55,.482,.478,p.dark)
      stone.box(z,.69,0,.623,.113,.551,p.trim)
      bronze.box(z,.802,0,.49,.041,.422,p.brass)
      stone.box(z,.843,0,.365,.14,.35,p.stone,.193,.19)
    }
    for(let j=-n;j<n;j++){
      if(j===0||j===-1)continue
      const d=rz/n, x=(j+.5)*d
      stone.box(x,.59,0,d+.01,.133,.274,p.stone)
      for(const sign of sides){
        stone.box(x+sign*d*.19,.202,0,.18,.395,.22,p.dark,.105,.15)
      }
    }
    g.put(new Frame(s*(rx+1.4),0,rz+.1))
    stone.box(0,-1.38,0,3.6,1.68,.75,p.stone)
    g.put(new Frame(s*(rx+8.21)*.5,0,-rz-.53))
    stone.box(0,-1.22,0,rx-7.47,1.97,1.04,p.stone)
    bronze.box(0,.621,.537,rx-7.42,.046,.047,p.brass)
  }
  g.put(origin)
  stone.box(0,-.82,rz+.59,rx*2+1.65,.91,.389,p.stone)
  bronze.box(0,.03,rz+.368,rx*2+1.65,.053,.06,p.brass)
}
function interior(g){
  const {p,pillars,seed,rng,stone,bronze,light,halo,biome}=g
  const variant=(seed>>>2)%5
  for(const {x,z,r} of pillars){
    const f=new Frame(x,0,z,Math.atan2(-x,-z))
    const broken=(variant===1||rng()<.38)
    const h=broken?rng(1.51,2.41):rng(3.3,6.8)
    fluted(g,f,r,h,!broken,true)
    if(broken)continue
    if(variant===0||biome===3){
      g.put(f)
      const y=h+.61
      bronze.cyl(0,h,0,r*.824,.34,r*.41,p.brass)
      light.cyl(0,y,0,0,.51,r*.38,mul(p.magic,.94),6)
      light.cyl(0,y+.51,0,r*.38,.94,0,mul(p.magic,1.88),6)
      glare(halo,0,y+.55,.32*r,3.29,3.38,mul(p.magic,.72))
    }else{
      taper(g,f.at(0,h,0),r*.763,1.81)
      if(variant===3){
        g.put(f);pennon(g,0,h-.2,r*.99,r*1.31,h*.66,h)
      }
    }
  }
  g.put(origin)
}
export function arcade(g){
  gallery(g)
  for(const aperture of g.gates)gate(g,aperture,Math.sign(aperture.x))
  interior(g)
  for(const lamp of g.lamps)lantern(g,lamp,Math.abs(lamp.o[0])<4?.91:1.03)
}
export {fluted,taper,pennon}
