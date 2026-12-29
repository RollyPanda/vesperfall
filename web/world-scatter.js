// Ground dressing grows in pockets against the masonry. Choose the anchor
// points before drawing anything so quality only changes the fine detail.
import {Frame,TAU,random,mix,mul,origin} from './world-masonry.js'
import {dialRadius} from './world-floor.js'

export function scatterSites(room,relics=[]){
  const {rx,rz,pillars,gates,seed}=room
  const rng=random(seed^0x79ad52e1),clear=dialRadius(room)+.84
  const sites=[]
  function place(x,z,yaw,foot=false){
    // Radius includes stems bending in the wind and the loose outer flakes.
    const r=foot?.61:1.12
    if(Math.abs(x)<2.15+r||Math.hypot(x,z)<clear+r)return
    if(z>rz-3&&Math.abs(x)<5+r)return
    if(gates.some(g=>Math.hypot(g.x-x,g.z-z)<2.38+r))return
    if(relics.some(g=>Math.hypot(g.x-x,g.z-z)<1.19+r))return
    if(sites.some(s=>Math.hypot(x-s.x,z-s.z)<.71*(r+s.r)))return
    sites.push({x,z,yaw,r,foot,seed:rng(0,0x100000000)>>>0})
  }
  // Shelter develops on the outer side of pillars. Keep the route across
  // the middle clear even on the widest boss dial.
  for(const p of pillars){
    const a=Math.atan2(p.x,p.z)+rng(-.61,.61)
    for(const side of [-.51,.51]){
      const yaw=a+side,d=p.r+.23
      place(p.x+d*Math.sin(yaw),p.z+d*Math.cos(yaw),yaw,true)
    }
  }
  for(const s of [-1,1]){
    const n=Math.ceil(.77*rz)
    for(let i=0;i<n;i++){
      const z=(rz-1.1)*(2*(i+rng(.25,.75))/n-1)
      place(s*(rx-rng(.14,.68)),z,-s*Math.PI/2)
    }
    for(let x=rx-1.21;x>2.4;x-=rng(2.04,3.78)){
      place(s*x,rz-rng(.16,.56),Math.PI)
      place(s*x,-rz+rng(.28,.68),0)
    }
  }
  return sites
}

// Folded leaves, flakes of scale or chips of pale glass. Taper the trail
// away from the base and settle each piece just above the paving.
function drift(g,rng,w){
  const {p,trim,biome}=g
  const hot=biome===2
  const base=hot?p.dark:p.leaf
  const tip=hot?mix(p.brass,p.fire,.19):biome===3?mix(p.magic,p.bud,.74):p.bud
  for(let i=0;i<(g.high?15:7);i++){
    const t=rng(0,TAU),r=Math.sqrt(rng())
    const x=.84*w*r*Math.cos(t),z=.33*w*r*(1+Math.sin(t))
    const a=rng(-1.41,1.41),h=w*rng(.028,.083),u=Math.cos(a)*h,v=Math.sin(a)*h
    const y=rng(.006,.019),color=mul(mix(base,tip,rng(.04,.94)),rng(.31,.91))
    const A=[x-1.6*u,y,z-1.6*v],B=[x+u,y+.012,z+v]
    trim.tri(A,[x-v,y,z+u],B,color)
    trim.tri(B,[x+v,y,z-u],A,mul(color,.59))
  }
}

function growth(g,rng,w){
  const {p,biome,foliage,trim}=g
  const wet=biome===1,stem=mul(p.dark,.64)
  // Stiff dry grass in the cloister, broad green fronds in the water garden.
  const hue=wet?mix(p.grass,p.leaf,.7):mix(p.grass,p.bud,.29)
  const h=rng(.22,wet?.42:.33)*w
  for(let i=0;i<(g.high?14:8);i++){
    const a=i*2.4,dx=Math.sin(a),dz=Math.cos(a),s=h*rng(.31,1)
    const x=dx*.13*w,z=dz*.084*w,b=s*(wet?.24:.11)
    const tip=mul(hue,rng(.62,1.61))
    const point=(l,y,d)=>[x+dx*s*l+dz*b*d,y*s,z+dz*s*l-dx*b*d]
    const A=point(0,0,0),B=point(.47,.68,1),C=point(.47,.68,-1)
    const D=point(.98,wet?.81:1,0)
    foliage.tri(A,B,C,[stem,tip,tip],[[0,0],[1,.1],[0,.1]])
    foliage.tri(B,D,C,[tip,mul(tip,1.48),tip],[[1,.1],[.5,.27],[0,.1]])
  }
  if(wet){
    // Star-shaped blossoms among the tall fronds.
    for(let i=0;i<5;i++){
      const a=i*TAU/5,x=.114*w*Math.sin(a),z=.114*w*Math.cos(a)
      trim.quad([0,h*.66,0],[x*.45+z*.34,h*.76,z*.45-x*.34],[x,h,z],
        [x*.45-z*.34,h*.76,z*.45+x*.34],mul(p.bud,.67))
    }
  }
}

function shards(g,rng,w){
  const {trim,p,biome}=g
  const hot=biome===2
  const low=hot?p.roof:mix(p.dark,p.leaf,.54)
  const high=hot?mix(p.fire,p.stone,.42):mix(p.haze,p.magic,.52)
  // Slag fractures into dark plates with warm edges. The sanctuary grows
  // clear amethyst points. Height stays well below the line of attack.
  for(let j=0;j<(g.high?5:3);j++){
    const t=2.4*j,x=Math.sin(t)*.19*w,z=Math.cos(t)*.127*w
    const h=rng(.37,1)*w*(hot?.19:.34),r=rng(.06,.119)*w
    const point=a=>[x+Math.sin(a)*r,0,z+Math.cos(a)*r]
    const apex=[x*1.68,h,z*1.68]
    for(let i=0;i<4;i++){
      const c=mul(high,rng(.21,.88))
      const a=point(t+i*TAU/4),b=point(t+(i+1)*TAU/4)
      trim.tri(a,b,apex,[low,i===1?c:low,i===1?c:mul(c,.31)])
    }
  }
}

export function scatter(g,relics){
  for(const site of scatterSites(g,relics)){
    const {x,z,yaw,seed,foot}=site,rng=random(seed)
    const w=(foot?.55:1)*rng(.75,1)
    const frame=new Frame(x,0,z,yaw)
    g.trim.put(frame);g.foliage.put(frame);g.stone.put(frame)
    if(g.biome<2)growth(g,rng,w)
    else shards(g,rng,w)
    for(let i=0;i<(g.high?3:1);i++){
      const r=rng(.06,.178)*w
      g.stone.cyl((i%2?1:-1)*rng(.15,.56)*w,-.018,rng(.04,.2)*w,r,
        r*rng(.6,1.04),r*.63,mul(g.p.trim,rng(.25,.72)),5,rng(0,TAU),1)
    }
    drift(g,rng,w)
  }
  g.trim.put(origin);g.foliage.put(origin);g.stone.put(origin)
}
