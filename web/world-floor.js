// The walkway is level gameplay ground. The field of smaller block faces
// below is visual only. Never put moving effects below the joint lip.
import {Frame,TAU,lerp,clamp,mul,mix,origin} from './world-masonry.js'

// Trim convex stonework to the rectangular walkable floor. The outer rows
// of the foundry and palace can then use their own paving geometry without
// creating gaps or protrusions at the arena boundary.
function cutStone(g,vertices,X,Z,tone,seam=.013){
  let path=vertices
  for(const [k,sign,extent] of [[0,-1,X],[0,1,X],[1,-1,Z],[1,1,Z]]){
    const inside=[]
    for(let i=0;i<path.length;i++){
      const a=path[i],b=path[(i+1)%path.length],u=a[k]*sign,v=b[k]*sign
      if(u<=extent)inside.push(a)
      if((u<extent&&v>extent)||(v<extent&&u>extent)){
        const t=(extent-u)/(v-u)
        inside.push([lerp(a[0],b[0],t),lerp(a[1],b[1],t)])
      }
    }
    if(inside.length<3)return
    path=inside
  }
  const x=path.reduce((sum,q)=>sum+q[0],0)/path.length,z=path.reduce((sum,q)=>sum+q[1],0)/path.length
  const layer=(y,k)=>path.map(([u,v])=>[lerp(u,x,k),y,lerp(v,z,k)])
  const top=layer(0,seam+.018)
  g.floor.join(layer(-.049,seam),top,mul(tone,.29),mul(tone,1.11))
  g.floor.face(top,tone)
}
function foundryPaving(g,X,Z){
  const {rng,p,light}=g
  const R=1.09,w=Math.sqrt(3)*R
  for(let j=-Math.ceil(Z/(1.5*R));j<=Math.ceil(Z/(1.5*R));j++){
    for(let i=-Math.ceil(X/w)-1;i<=Math.ceil(X/w);i++){
      const x=(i+(j&1)*.5)*w,z=j*R*1.5
      const path=[]
      for(let k=0;k<6;k++){
        const a=k*TAU/6
        path.push([x+Math.sin(a)*R,z+Math.cos(a)*R])
      }
      const outer=Math.max(Math.abs(x)/X,Math.abs(z)/Z)
      const c=mul(mix(p.soil,p.stone,rng(.05,.96)),rng(.76,1.12))
      cutStone(g,path,X,Z,c,.017)
      if(outer>.69&&outer<.94&&rng()<.36){
        const start=Math.floor(rng(0,6))
        for(let j=0;j<2;j++){
          const a=path[(start+j)%6],b=path[(start+j+1)%6]
          const inner=([u,v])=>[lerp(u,x,.091),.003,lerp(v,z,.091)]
          light.quad([a[0],.003,a[1]],[b[0],.003,b[1]],inner(b),inner(a),
            mul(p.fire,rng(.57,1.27)))
        }
      }
    }
  }
}
function astralPaving(g,X,Z){
  const {rng,p,light}=g
  const polar=(r,t)=>[Math.sin(t)*r,Math.cos(t)*r]
  const A=1.46
  const center=[]
  for(let k=0;k<16;k++)center.push(polar(A,k*TAU/16))
  cutStone(g,center,X,Z,p.stone)
  let points=16
  for(let j=1;j*A<Math.hypot(X,Z);j++){
    const r=j*A
    if(j===4||j===8)points*=2
    for(let i=0;i<points;i++){
      const angle=TAU*i/points,next=angle+TAU/points
      const a=polar(r,angle),b=polar(r+A,angle)
      const c=polar(r+A,next),d=polar(r,next)
      const tint=mix(p.soil,p.stone,rng(.04,.89))
      cutStone(g,[a,b,c,d],X,Z,tint)
    }
  }
}
function blossom(g,R){
  const {bronze,light,trim,p}=g
  const level=(r,a,y=.019)=>[r*Math.sin(a),y,r*Math.cos(a)]
  const gold=mul(p.brass,1.42),dark=mul(p.dark,.91)
  for(let i=0;i<16;i++){
    const t=i*TAU/16,h=(R-1.03)*(i%2===0?.93:.63)
    for(const s of [-1,1]){
      let prev=level(.24,t)
      for(let k=1;k<=8;k++){
        const u=k/8,a=t+s*.229*Math.sin(Math.PI*u)
        const current=level(.24+u*h,a)
        const P=[prev[0]+.046*Math.cos(a),.019,prev[2]-.046*Math.sin(a)]
        const Q=[current[0]+.046*Math.cos(a),.019,current[2]-.046*Math.sin(a)]
        bronze.quad(prev,P,Q,current,gold)
        prev=current
      }
    }
    trim.tri(level(.41,t-.083),level(.41,t+.083),level(h*.96,t),dark)
    if(i%2===0){
      const y=h*.49
      light.quad(level(y-.22,t,.023),level(y,t-.046,.023),
        level(y+.22,t,.023),level(y,t+.046,.023),mul(p.magic,.63))
    }
  }
}
function cogs(g,R){
  const {bronze,trim,light,p}=g
  const gold=mul(p.brass,1.27),ash=mul(p.dark,.78)
  const at=(r,a,y=.016)=>[r*Math.sin(a),y,r*Math.cos(a)]
  const r=R*.64
  trim.disc(0,.011,0,r,.23,ash,48)
  bronze.disc(0,.016,0,r-.152,.076,p.brass,48)
  bronze.disc(0,.016,0,r+.152,.074,p.brass,48)
  for(let i=0;i<24;i++){
    const a=i*TAU/24
    const block=(r,s,u,v,c,y)=>bronze.quad(at(r,a-u,y),at(r,a+u,y),at(s,a+v,y),at(s,a-v,y),c)
    block(r+.14,r+.54,.069,.038,gold,.018)
    block(r-.14,r-.31,.058,.047,p.brass,.017)
    if(i%3===0)block(.61,r-.12,.13,.068,gold,.018)
    if(i%2===0)light.disc(0,.018,0,r,.051,mul(p.fire,.67),5,a-.096,a+.096)
  }
}
function stars(g,R){
  const {bronze,trim,light,p}=g
  const at=(r,a,y=.018)=>[r*Math.sin(a),y,r*Math.cos(a)]
  const s=R*.74
  for(let j=0;j<12;j++){
    const a=j*TAU/12
    const b=a+TAU/3
    const x=at(s,a)
    bronze.quad(at(s-.062,a),at(s+.062,a),at(s+.062,b),at(s-.062,b),mul(p.brass,1.26))
    trim.disc(x[0],.022,x[2],.19,.042,p.brass,16)
    light.disc(x[0],.023,x[2],.045,.081,mul(j%2?p.magic:p.bud,.86),12)
    const l=j%2?s*.28:s*.51
    bronze.tri(at(.31,a-.16),at(.31,a+.16),at(l,a),mul(p.brass,1.73))
  }
}

function paving(g){
  const {rx,rz,p,rng,floor,stone,trim}=g
  const X=rx+.83,Z=rz+.83
  stone.box(0,-2.14,0,X*2,2.087,Z*2,p.dark,X*2,Z*2,false)
  stone.box(0,-3.8,0,X*2-1.8,1.7,Z*2-1.8,p.roof,X*2,Z*2,false)
  stone.box(0,-69,0,X*2-2.3,65.2,Z*2-2.3,p.dark)
  if(g.biome===2)return foundryPaving(g,X,Z)
  if(g.biome===3)return astralPaving(g,X,Z)
  // Chip one or two corners of each slate. All surfaces are planar at y = 0.
  const plank=(x,z,w,d,c)=>{
    const left=x-w*.5+.014,right=x+w*.5-.014,lo=z-d*.5+.014,hi=z+d*.5-.014
    const a=rng()<.28?rng(.08,.3):.025, b=rng()<.13?rng(.04,.16):.02
    const corners=(y,k)=>[
      [left+k,y,hi-k-a],[left+k+a,y,hi-k],
      [right-k,y,hi-k],[right-k,y,lo+k+b],
      [right-k-b,y,lo+k],[left+k,y,lo+k]
    ]
    const top=corners(0,.016)
    floor.join(corners(-.052,0),top,mul(c,.38),mul(c,1.08))
    floor.face(top,c)
    if(rng()<.23){
      const xo=x+rng(-.3,.3)*w, zo=z+rng(-.2,.2)*d
      let prev=[xo,.002,lo+.016],s=rng(-.19,.19)
      for(let k=1;k<=4;k++){
        let next=[xo+s*k/4+rng(-.07,.07),.002,lerp(lo,zo,k/4)]
        const width=.007*(5-k)
        const tone=mul(c,rng(.23,.42))
        trim.quad(prev,[prev[0]+width,.002,prev[2]],[next[0]+width*.6,.002,next[2]],next,tone)
        prev=next
      }
    }
  }
  const rows=Math.round(Z*2/(g.biome===1?1.17:1.63)),cols=Math.round(X*2/(g.biome===1?1.58:2.04))
  const d=Z*2/rows,w=X*2/cols
  for(let j=0;j<rows;j++){
    const split=j%2===0
    let a=-X
    for(let i=0;i<cols+split;i++){
      let b=Math.min(X,-X+(i+1-(split?.5:0))*w)
      const x=(b+a)*.5,z=(j+.5)*d-Z
      const pale=mix(p.soil,p.stone,rng(.12,.75))
      const basement=1-.48*clamp((Math.hypot(x,z)-Math.min(X,Z)*.68)/7)
      const tint=mul(pale,basement*rng(.85,1.15))
      plank(x,z,b-a,d,tint); a=b
    }
  }
}
function tracery(g){
  const {p,rx,rz,boss,home,bronze,trim,light,rng}=g
  const antique=mix(p.brass,p.soil,.4)
  const aged=mul(antique,1.3)
  const gild=mul(p.brass,1.8)
  const dark=mul(p.dark,.58), magic=mul(p.magic,.86)
  const plane=(r,a,y=.012)=>[Math.sin(a)*r,y,Math.cos(a)*r]
  // Large engraved sun clock, with broken gold fillets and glass accents.
  const R=Math.min(rx,rz)*(boss?.72:home?.46:.39)
  const band=(r,w,b,c,k=88)=>b.disc(0,b===light?.021:.013,0,r,w,c,k)
  for(const [r,w,c,b] of [
    [R+.47,.045,aged,bronze],[R+.36,.025,aged,trim],[R+.1,.24,dark,trim],
    [R-.084,.045,gild,bronze],[R+.249,.051,gild,bronze],
    [R-.35,.015,antique,trim],[R-1.02,.042,antique,bronze],
    [1.48,.09,aged,bronze],[1.29,.028,gild,bronze],[.77,.036,aged,trim],
    [.3,.062,gild,bronze]
  ])band(r,w,b,c)
  for(let j=0;j<32;j++){
    const angle=j*TAU/32, long=j%4===0
    const start=angle+.016, end=angle+TAU/32-.016
    bronze.disc(0,.018,0,R+.09,.028,aged,5,start,end)
    if(long||j%2===0){
      const h=long?.67:.39
      const A=plane(R+.08-h,angle,.025),B=plane(R+.08,angle+.032,.025)
      const C=plane(R+.08+h,angle,.025),D=plane(R+.08,angle-.032,.025)
      bronze.tri(A,B,C,gild);bronze.tri(A,C,D,antique)
      if(long)light.quad(plane(R-.085,angle,.032),plane(R+.08,angle+.014,.032),
        plane(R+.268,angle,.032),plane(R+.08,angle-.014,.032),magic)
    }else{
      const h=.115
      trim.quad(plane(R+.09-h,angle-.009,.02),plane(R+.09-h,angle+.009,.02),plane(R+.09+h,angle+.009,.02),plane(R+.09+h,angle-.009,.02),aged)
    }
    if(j%4===0&&g.biome===0){
      const mid=angle+Math.PI/8
      const r1=j%8===0?R-.48:R-1.25
      const a=plane(.3,angle,.018),b=plane(1,angle+.18,.018),c=plane(r1,angle,.018),d=plane(1,angle-.18,.018)
      bronze.tri(a,b,c,aged);bronze.tri(a,c,d,mul(antique,.57))
      trim.tri(plane(.6,mid),plane(1.85,mid-.072),plane(2.47,mid),antique)
      trim.tri(plane(.6,mid),plane(2.47,mid),plane(1.85,mid+.072),mul(antique,.42))
      const offset=TAU/8
      const star=(theta,y,dr=0)=>plane(R-1.02+dr,theta,y)
      bronze.quad(star(angle,.018,-.017),star(angle+offset,.018,-.017),star(angle+offset,.018,.017),star(angle,.018,.017),aged)
    }
  }
  if(g.biome===1)blossom(g,R)
  if(g.biome===2)cogs(g,R)
  if(g.biome===3)stars(g,R)
  // A quiet perimeter pattern demarcates the ledge. Preserve a clear path
  // on the long axis and avoid interference with enemy warning circles.
  for(const k of [-1,1]){
    for(const axis of [0,1]){
      const half=axis?rz:rx
      const f=axis?new Frame(k*rx,0,0,-k*Math.PI*.5):new Frame(0,0,k*rz,k>0?Math.PI:0)
      const stroke=(x1,x2,d,w,y,c)=>trim.put(f).quad([x1,y,d],[x2,y,d],[x2,y,d+w],[x1,y,d+w],c)
      stroke(-half+.45,half-.45,.39,.037,.017,mul(antique,.75))
      stroke(-half+.45,half-.45,.51,.013,.017,antique)
      const count=Math.floor(half)
      for(let i=0;i<count;i++){
        const x=(half-1.2)*(2*(i+.5)/count-1)
        const h=rng(.07,.13)
        trim.quad([x-.27,.018,.41],[x,.018,.41+h],[x+.27,.018,.41],[x,.018,.41-h],antique)
      }
      if(!axis){
        const r=R+1.08
        for(const sign of [-1,1]){
          const x=1.82*sign
          for(const dz of [.04,.16]){
            const X=x+dz*sign
            trim.quad([X,.01,.52],[X+.028,.01,.52],[X+.028,.01,rz-r],[X,.01,rz-r],mul(antique,.72))
          }
          for(let j=.68;j<rz-r;j+=2.4){
            const X=x+sign*.1
            trim.quad([X-.13,.018,j],[X,.018,j+.28],[X+.13,.018,j],[X,.018,j-.28],antique)
          }
        }
      }
      trim.put(origin)
    }
  }
}
function scatter(g){
  const {p,rng,rx,rz,biome,trim,stone,foliage,light,high}=g
  function drift(x,z,density,profile){
    for(let i=0;i<density;i++){
      const t=rng(0,TAU),r=profile*rng()**.52
      const X=x+r*Math.cos(t),Z=z+r*Math.sin(t)
      if(Math.abs(X)>=rx+.4||Math.abs(Z)>=rz+.4)continue
      const b=rng()
      if(b<.23&&Math.max(Math.abs(X)-rx,Math.abs(Z)-rz)>-1.1){
        const w=rng(.04,.22)
        stone.put(new Frame(X,0,Z,t)).box(0,-.035,0,w*1.4,w*.83,w,mul(p.trim,rng(.22,.68)),w*.96,w*.74,false)
        stone.put(origin)
      }else{
        const w=rng(.026,.067),s=Math.sin(t)*w,c=Math.cos(t)*w,y=rng(.004,.02)
        const hue=mix(p.leaf,p.bud,rng(.05,1))
        const color=mul(hue,rng(.39,1.17))
        const mat=biome===2?light:trim
        mat.quad([X+s*1.9,y,Z+c*1.9],[X-c,y+w*.36,Z+s],[X-s*1.9,y,Z-c*1.9],[X+c,y+w*.42,Z-s],color)
      }
    }
  }
  for(let i=0;i<(high?62:35);i++){
    const x=rng(-rx,rx),z=rng(-rz,rz)
    if(i%4===0)drift(x,z,9,1.8)
    else if(i%2===1)drift((i%4===1?1:-1)*(rx-.56),z,21,1.7)
    else drift(x,(i%6===0?1:-1)*(rz-.56),20,1.7)
  }
  for(let i=0;i<(high?230:103);i++){
    let x=rng(-rx,rx),z=rng(-rz,rz)
    const sign=rng()<.5?-1:1
    if(rng()<.62)x=sign*(rx+rng(-.8,.48))
    else z=sign*(rz+rng(-.63,.48))
    if(Math.abs(Math.abs(x)-5)<2&&z<-rz+2)continue
    const h=rng(.08,biome===1?.66:.36), n=biome===1?10:6
    for(let j=0;j<n;j++){
      const a=rng(0,TAU),dx=Math.sin(a),dz=Math.cos(a),w=h*.12,H=h*rng(.41,1.16)
      const X=x+dx*.088,Z=z+dz*.088
      const stem=mul(p.dark,.76)
      const tip=mul(mix(p.grass,p.bud,rng()*.43),rng(.47,1.18))
      foliage.tri([X+dz*w,0,Z-dx*w],[X-dz*w,0,Z+dx*w],[X+dx*H*.55,H,Z+dz*H*.55],[stem,stem,tip],[[0,0],[1,0],[.5,.25]])
    }
  }
}
export function walkway(g){
  paving(g)
  tracery(g)
  scatter(g)
}
