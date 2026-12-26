import {TAU,Frame,mul,mix} from './world-masonry.js'
import {gold,ink,votives} from './world-undercroft-light.js'
import {glare} from './world-arcade.js'

// Alternating broad and edge-on links along a hanging chain. Each loop is
// one planar strip in the double-sided trim batch, with a lit lower edge.
export function chains(g,f,half,height,drop,pendants=1){
  const {trim,light,halo,p,high}=g
  g.put(f)
  const at=t=>[t*half,height-drop*(1-t*t),0]
  const n=Math.ceil(2*(half+drop*.44)/.247)
  const bronze=mul(gold,.28)
  for(let i=0;i<n;i++){
    const a=at(2*i/n-1),b=at(2*(i+1)/n-1)
    const dx=b[0]-a[0],dy=b[1]-a[1],k=(i%2||!high?.026:.071)/Math.hypot(dx,dy)
    const along=(u,v)=>[a[0]+dx*u+dy*k*v,a[1]+dy*u-dx*k*v,.009]
    const link=(p,q,r,s,c)=>trim.quad(along(...p),along(...q),along(...r),along(...s),c)
    if(i%2||!high){
      link([-.13,-1],[1.13,-1],[1.13,1],[-.13,1],bronze)
    }else{
      for(const s of [-1,1]){
        link([-.18,0],[.14,s],[.21,s*.42],[.031,0],bronze)
        link([.14,s],[.87,s],[.79,s*.42],[.21,s*.42],s>0?mul(gold,.54):ink)
        link([.87,s],[1.18,0],[.97,0],[.79,s*.42],bronze)
      }
    }
  }
  for(let i=0;i<pendants;i++){
    const [x,y]=at((i-(pendants-1)*.5)*.65)
    trim.cyl(x,y-.27,0,.144,.27,.039,bronze,6)
    trim.cyl(x,y-.32,0,.192,.057,.192,gold,6)
    light.cyl(x,y-.86,0,0,.54,.149,mul(p.magic,1.51),6)
    glare(halo,x,y-.49,.16,2.1,2.16,mul(p.magic,.51))
  }
}

const spring=7.71,rise=4.18
function chandelier(g,f){
  const {horizon,trim,light,p,high,halo}=g
  g.put(f)
  horizon.cyl(0,.09,0,.167,1.98,.078,p.dark,8)
  const n=high?10:6
  for(let i=0;i<n;i++){
    const a=f.at(0,0,0,TAU*i/n)
    g.put(a)
    trim.shaft([0,1.63,0],[0,.12,1.21],.033,.043,mul(gold,.47),4)
    horizon.shaft([0,.02,0],[0,.02,1.21],.048,.063,p.dark,5)
    light.cyl(0,-.36,1.21,0,.41,.069,p.magic,5)
    trim.cyl(0,.025,1.21,.112,.17,.22,gold,6)
    votives(g,a.at(0,.195,1.21),.24,2,.81)
  }
  g.put(f)
  for(const [z,w] of [[0,.15],[.21,.056]]){
    horizon.cyl(0,z,0,1.26,w,1.26,p.stone,24,0,0)
    trim.cyl(0,z+w,0,1.29,.045,1.29,mul(gold,.77),24,0,0)
  }
  light.cyl(0,-.61,0,0,1.1,.34,mul(p.magic,1.81),8)
  glare(halo,0,.34,.41,5.4,4.93,mul(p.magic,.26))
}

// A pointed groin vault is the envelope of two intersecting barrel vaults.
// In each quadrant the two swept patches meet along the diagonal rib. Each
// shared edge uses the same curve samples so there are no cracks to the sky.
export function vaults(g){
  const {horizon,trim,p,high,rng}=g
  const X=g.rx+2.56,Z=g.rz+2.9
  const xs=[-X,-4.6,4.6,X],zs=[-Z,-4,4,Z+.64]
  const n=high?11:7
  function rib(a,b,r,diagonal){
    const L=Math.hypot(b[0]-a[0],b[2]-a[2]),x=(a[0]+b[0])/2,z=(a[2]+b[2])/2
    const f=new Frame(x,0,z,Math.atan2(a[2]-b[2],b[0]-a[0]))
    g.put(f)
    for(const sign of [-1,1]){
      const path=(bias,dx=0)=>Array.from({length:n+1},(_,i)=>{
        const t=i/n
        return [sign*(L/2-dx)*(1-t*t),spring+bias+rise*t]
      })
      const low=path(-r*1.66,r),top=path(.03)
      horizon.strip(sign>0?low:top,sign>0?top:low,r,r*2,diagonal?p.trim:p.stone,false)
      const edge=path(-r*1.93,r*1.127)
      trim.strip(sign>0?edge:low,sign>0?low:edge,r*.49,r*.98,mul(gold,diagonal?.23:.44),false)
    }
  }
  const corner=(i,j)=>[xs[i],spring,zs[j]]
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    const x=(xs[i]+xs[i+1])/2,z=(zs[j]+zs[j+1])/2
    const roof=mix(p.dark,p.stone,.56)
    g.put(new Frame(x,0,z))
    for(const s of [-1,1])for(const d of [-1,1]){
      const a=s*(xs[i+1]-x),b=d*(zs[j+1]-z)
      for(let k=0;k<n;k++){
        const edge=(t,u,v)=>[a*(1-u*t*t),spring+rise*t,b*(1-v*t*t)]
        const t=k/n,u=(k+1)/n
        for(const m of [0,1]){
          const c=mul(roof,rng(.83,1.19))
          const p=edge(t,1,1),q=edge(t,m,1-m),r=edge(u,m,1-m),s=edge(u,1,1)
          if(k===0)horizon.tri(p,r,s,c)
          else horizon.quad(p,q,r,s,c)
        }
      }
    }
    horizon.cyl(0,spring+rise-.57,0,.187,.58,.55,p.trim,8)
    trim.cyl(0,spring+rise-.51,0,.28,.068,.28,mul(gold,.67),8)
    rib(corner(i,j),corner(i+1,j+1),.118,true)
    rib(corner(i,j+1),corner(i+1,j),.118,true)
    if((i===1)!==(j===1))chandelier(g,new Frame(x,9.61,z))
  }
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    rib(corner(i,j),corner(i,j+1),.239,false)
    rib(corner(j,i),corner(j+1,i),.239,false)
  }
  for(const s of [-1,1]){
    const f=new Frame(4.6*s,0,0,Math.PI*.5)
    chains(g,f,2.78,9.46,.74,3)
    for(const side of [-1,1])trim.cyl(side*2.78,9.41,0,.059,.586,.083,mul(gold,.37),6)
  }
}
