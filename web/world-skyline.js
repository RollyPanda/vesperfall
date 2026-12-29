// The nave sits on the remains of a raised causeway. Successive rings of
// arcades, bell towers and broken ridges make the open sides read at depth.
import {TAU,Frame,origin,mul,mix,plus,lerp,clamp,color,random} from './world-masonry.js'
import {ogive,glare,pennon} from './world-arcade.js'
import {specialBay} from './world-bays.js'
import {outskirts} from './world-outskirts.js'

const pi=Math.PI,sides=[-1,1]
function seal(g){
  const {p,seal,sealGlow,horizon,biome,rz,light,halo,boss,home}=g
  // Local XY, with its origin at the slow rotating astrolabe's axle.
  const R=boss?4.69:4.06
  const golden=plus(mul(p.brass,2.85),mul(p.fire,.54))
  const gold=plus(mul(p.brass,1.94),mul(p.fire,.35))
  const core=plus(mul(p.brass,3.62),mul(p.fire,1.22))
  const blue=mul(p.magic,1.84)
  const at=(t,r,z=0)=>[Math.cos(t)*r*R,Math.sin(t)*r*R,z]
  const shape=(a,r,d,w,tint,z=0)=>{
    const start=at(a,r-d,z),end=at(a,r+d,z),L=at(a-w,r,z),T=at(a+w,r,z)
    seal.tri(start,L,end,tint);seal.tri(end,T,start,mul(tint,.69))
  }
  const ring=(radius,width,c)=>seal.loop(0,0,0,radius*R,width*R,c,112)
  ring(1.04,.009,gold)
  ring(1,.034,golden)
  ring(.954,.006,golden)
  ring(.802,.011,gold)
  ring(.76,.018,gold)
  ring(.363,.006,gold)
  for(let i=0;i<48;i++){
    const t=TAU*i/48,long=i%6===0
    const o=long?.063:.018
    if(long){
      shape(t,1,.328,.043,golden,.015)
      shape(t,1,.108,.026,blue,.028)
      shape(t,.56,.183,.041,gold,.019)
      const atArm=(a,w)=>at(a,.761+w,.006)
      for(const sign of sides){
        const a=t+sign*TAU/3
        seal.quad(atArm(t,-.008),atArm(t,.008),atArm(a,.008),atArm(a,-.008),mul(gold,.91))
      }
    }else{
      shape(t,.88,o+.047,.011,gold,.014)
      if(i%2===0)shape(t,1.063,.076,.009,golden,.016)
    }
    if(i%3===1)seal.loop(0,0,.01,.864*R,.016*R,gold,6,t+.021,t+TAU/48-.021)
  }
  for(let i=0;i<8;i++){
    const a=i*TAU/8
    shape(a,.292,i%2===0?.307:.183,.157,core,.028)
  }
  ring(.133,.027,core)
  shape(0,0,.149,pi/2,core,.04)
  // The hub and its flare are stationary while the brass discs turn.
  glare(sealGlow,0,0,.09,R*2.13,R*2.13,mul(p.fire,.69))
  glare(sealGlow,0,0,.11,R*2.64,R*.13,mul(p.brass,.89))
  glare(sealGlow,0,0,.12,R*.15,R*2.06,mul(p.brass,.94))
  for(let i=0;i<24;i++){
    const t=i*TAU/24
    glare(sealGlow,R*Math.cos(t),R*Math.sin(t),.05,2.41,2.41,mul(p.fire,.21))
  }
  const y=boss?10.92:9.61,z=-rz-9.74
  g.sunPosition=[0,y,z]
  // A black stone oculus behind the eclipse. It deliberately catches fog
  // so that towers read as silhouettes around the floating gear.
  const dark=mul(p.roof,.37),edge=mul(p.roof,.74)
  for(let i=0;i<64;i++){
    const t=i*TAU/64,a=t+TAU/64
    const limb=v=>[R*1.018*Math.cos(v),y+R*1.018*Math.sin(v),z-.32]
    horizon.tri([0,y,z-.32],limb(t),limb(a),[dark,edge,edge])
  }
  for(const s of sides){
    const f=new Frame(s*(R*.955),y-1.7,z-.9)
    g.put(f)
    horizon.cyl(0,-26,0,.77,26,.49,p.dark)
    horizon.cyl(0,0,0,.604,.17,.602,p.trim)
    horizon.cyl(0,.17,0,.498,2.31,0,p.roof)
    light.cyl(0,2.47,0,.092,.57,0,core,5)
    glare(halo,0,2.68,.08,1.8,1.8,mul(p.fire,.39))
  }
  g.put(origin)
}
function rose(g,x,y,z,r,emissive=false,petals=8){
  const {p,trim,horizon:m,light}=g
  const u=mul(p.brass,emissive?1.32:.89)
  const glass=emissive?mix(p.magic,p.abyss,.57):mul(p.magic,.34)
  const ember=emissive?plus(mul(p.fire,.74),mul(p.brass,.28)):mul(p.brass,.66)
  const rim=mul(p.stone,1.19)
  m.loop(x,y,z-.023,r,r*.156,rim,petals*3)
  trim.loop(x,y,z,r*1.013,r*.026,u,petals*4)
  trim.loop(x,y,z,r*.88,r*.034,u,petals*4)
  trim.loop(x,y,z,r*.291,r*.047,u,petals*3)
  for(let i=0;i<petals;i++){
    const a=i*TAU/petals
    const at=(d,b,h=0)=>[x+Math.sin(a+b)*r*d,y+Math.cos(a+b)*r*d,z+h]
    const point=at(.86,0),stem=at(.17,0)
    const cheek=at(.58,pi/petals*.84)
    const other=at(.58,-pi/petals*.84)
    light.tri(stem,point,cheek,i%2?glass:ember)
    light.tri(stem,other,point,i%2?mul(glass,.43):mul(ember,.53))
    const angle=pi/petals
    trim.quad(at(.26,angle-.046,.024),at(.26,angle+.046,.024),at(.89,angle+.017,.024),at(.89,angle-.017,.024),u)
  }
  light.loop(x,y,z+.021,r*.098,r*.19,plus(ember,u),12)
}
function tracery(g,h,S,H,lantern){
  const {p,trim,horizon:m,light,high,biome}=g
  const stone=mix(p.trim,p.stone,.5),gold=mul(p.brass,.95)
  const w=.039*S
  for(const s of sides){
    const x=s*S*.485
    ogive(m,x,h,S*.46,H*.393,w*1.28,.45,.52,p.stone,5)
    ogive(trim,x,h,S*.46,H*.393,w*.39,.468,0,mutedGold(p),5)
    if(high){
      const vx=x+s*S*.046,vy=h+H*.344
      m.loop(vx,vy,.23,S*.096,w*.71,stone,12)
      trim.loop(vx,vy,.253,S*.097,w*.22,gold,12)
      trim.loop(x-s*S*.237,h+H*.222,.251,S*.065,w*.29,gold,8)
      trim.shaft([x-s*S*.226,h+H*.282,.249],[x-s*S*.152,h+H*.344,.249],.029,.024,gold,4)
    }
    m.shaft([s*S*.047,h+H*.069,.21],[s*S*.219,h+H*.512,.21],w*.48,w*.38,stone,5)
    m.shaft([s*S*.203,h+H*.508,.21],[s*S*.541,h+H*.421,.21],w*.56,w*.42,stone,5)
    trim.shaft([s*S*.24,h+H*.494,.29],[s*S*.342,h+H*.782,.29],w*.17,w*.21,gold,4)
  }
  const Y=h+H*.626
  rose(g,0,Y,.27,S*.274,true,biome===1?6:8)
  for(const s of sides){
    if(high)rose(g,s*S*.476,h+H*.513,.224,S*.121,false,5)
    trim.loop(s*S*.218,h+H*.764,.239,S*.046,w*.37,gold,8)
  }
  m.cyl(0,h-.356,0,w*1.28,.42,w*1.14,stone,6)
  trim.cyl(0,h-.411,0,w*1.21,.11,w*1.36,gold,6)
  m.cyl(0,h-.882,0,0,.473,w*1.16,p.dark,6)
  trim.cyl(0,h+H*.848,.22,w*.38,H*.14,w*.51,gold,5)
}
function mutedGold(p){return mix(p.brass,p.dark,.47)}

function buttress(g,f,h,spire=true){
  const {p,horizon:m,trim,light,halo,high}=g
  g.put(f)
  const pale=mix(p.trim,p.stone,.39)
  m.box(0,-27,0,2.5,26,2.71,p.dark,1.8,2.27,false)
  m.box(0,-1,0,2.21,.55,2.51,p.trim)
  m.box(0,-.45,0,1.84,h+.45,2.12,p.stone,1.57,1.91,false)
  for(const side of sides){
    m.cyl(.73*side,-.42,1.01,.346,h+.15,.271,p.stone,6)
    m.cyl(.73*side,.43,1.01,.374,.142,.392,p.trim,6)
    m.cyl(.73*side,1.06,1.01,.321,h-1.79,.242,pale,6)
    trim.cyl(.73*side,h-.72,1.01,.345,.081,.345,p.brass,6)
  }
  m.box(0,h-.56,0,1.84,.34,2.38,p.dark,2.32,2.7)
  m.box(0,h-.22,0,2.38,.22,2.78,pale)
  trim.box(0,h-.29,1.37,2.42,.064,.123,p.brass)
  m.box(0,.32,1.13,.586,1.32,.652,p.dark,.5,.56)
  m.box(0,1.64,1.13,.673,.159,.74,pale)
  m.box(0,1.79,1.13,.58,1.25,.56,p.dark,.035,.03)
  const lightC=plus(p.brass,mul(p.fire,.8))
  ogive(m,0,h-1.89,.394,.816,.153,1.237,.33,p.trim,5)
  ogive(trim,0,h-1.89,.315,.643,.036,1.157,0,p.brass,5)
  for(const side of sides){
    m.box(.47*side,1.79,1.049,.156,h-3.65,.229,p.trim)
    m.box(.48*side,h-2.09,1.127,.209,.122,.254,p.dark)
    trim.box(.465*side,h-1.984,1.246,.211,.07,.028,p.brass)
    m.shaft([.442*side,h-1.08,1.19],[.059*side,h-.427,1.407],.139,.164,p.stone,5)
  }
  m.box(0,h-1.16,1.014,.173,.82,.319,p.stone)
  trim.cyl(0,h-1.263,1.121,.117,.179,.155,p.brass,6)
  light.box(0,3.4,1.018,.081,h-4.48,.023,lightC)
  if(spire){
    m.cyl(0,h,0,.829,1.64,.72,p.stone)
    m.cyl(0,h+1.64,0,.862,.27,.867,p.trim)
    m.cyl(0,h+1.91,0,.836,4.21,.071,p.roof)
    trim.cyl(0,h+6.12,0,.112,1.16,0,p.brass,5)
    for(const side of sides){
      m.cyl(side*.74,h,.74,.323,.28,.273,p.trim,6)
      m.cyl(side*.74,h+.28,.74,.297,2.41,0,p.roof,6)
    }
  }else m.box(0,h,0,1.89,.203,2.12,p.dark)
  g.put(origin)
}
function colonnade(g,frame,n,w,h,broken,flags){
  const {horizon:m,light,trim,halo,p,rng,high}=g
  const lightC=plus(mul(p.brass,1.63),mul(p.fire,.3))
  const span=(w-1.57)*.5,H=span*1.23
  for(let j=0;j<=n;j++){
    const x=(j-.5*n)*w,posts=frame.at(x,0,0)
    const ruin=broken&&j>0&&j<n&&rng()<.33
    buttress(g,posts,h,!ruin&&g.biome===0)
    g.put(posts)
    if(flags&&j%2===0)pennon(g,0,h-.14,1.74,1.58,h-.51,rng(0,TAU))
    if(j===n)break
    const mid=frame.at(x+w*.5,0,0)
    g.put(mid)
    if(ruin)continue
    if(g.biome!==0){specialBay(g,h,span);continue}
    ogive(m,0,h,span,H,.849,.89,1.82,p.stone)
    ogive(m,0,h,span+.101,H+.097,.117,1.01,.102,p.trim)
    ogive(trim,0,h,span+.476,H+.57,.046,.94,0,p.brass)
    tracery(g,h,span,H,j%2===1||n===1)
    const lightY=h+H+.31
    trim.loop(0,lightY,1,.354,.066,p.brass,12)
    light.loop(0,lightY,1.021,.253,.05,lightC,12)
    light.cyl(0,lightY-.197,1.014,.084,.422,0,lightC)
    // Suspended thurible below the pointed arch.
    if(j%2===1||n===1){
      const y=h*.64
      trim.cyl(0,y+.31,0,.031,h-y-.69,.032,mul(p.brass,.59),4)
      m.cyl(0,y-.241,0,.12,.253,.36,p.dark)
      m.cyl(0,y+.54,0,.36,.44,.091,p.roof)
      trim.cyl(0,y+.011,0,.42,.04,.4,p.brass)
      light.cyl(0,y+.053,0,.25,.491,.23,lightC)
      for(const s of sides)trim.cyl(.233*s,y+.05,0,.022,.49,.018,p.brass,4)
      glare(halo,0,y+.23,.34,3.47,3.09,mul(p.fire,.84))
    }
  }
  g.put(origin)
}
function cloister(g){
  const {p,rx,rz,seed,home,boss,horizon:m,biome}=g
  const lane=seed%3
  for(const s of sides){
    const h=biome===3?7.42:biome===2?6.16:biome===1?5.17:home?6.27:lane===1?7.47:lane===2?6.97:6.13
    const f=new Frame(s*(rx+4.47),0,0,-s*pi*.5)
    colonnade(g,f,4,rz*.596,h,!home&&!boss,true)
    const wing=new Frame(s*(rx+1),0,-rz-3.5)
    colonnade(g,wing,1,(rx-8.7)*2+2.06,5.79,!boss,false)
    if(!home){
      const south=new Frame(s*(rx+.16),0,rz+5.7,pi)
      colonnade(g,south,1,Math.max(7,rx-3.67),h,true,false)
    }
    g.put(f)
    m.box(0,-.91,0,rz*2.4,1.16,2.88,p.stone)
    m.box(0,-21,0,rz*2.41,20.17,2.56,p.dark)
    g.put(wing)
    m.box(0,-.92,0,(rx-7)*2,1.07,2.88,p.dark)
    m.box(0,-27,0,(rx-7)*2,26.1,2.46,p.dark)
  }
  g.put(origin)
}
// Windows are insets of warm stained glass. Draw them only on the inner
// elevations. The other elevations face away from the arena.
function tower(g,frame,r,y,important=false){
  const {p,rng,high,biome,horizon:m,light}=g
  g.put(frame)
  const palette=mix(p.stone,p.dark,rng(.31,.88))
  const roof=mix(p.roof,p.dark,.16)
  const hot=mix(p.fire,p.brass,.63)
  const belfry=important?2.86:1.91
  const start=y-r*belfry
  m.box(0,-40,0,2*r,40+start,r*2,palette,r*1.86,r*1.86,false)
  m.box(0,start-.37*r,0,r*2,.384*r,r*2,palette,r*2.17,r*2.17,false)
  m.box(0,start,0,r*1.92,r*belfry,r*1.92,mul(palette,.79))
  m.box(0,y-.19*r,0,r*2.057,.204*r,r*2.057,mul(palette,1.25))
  const scale=important?rng(2.82,4.17):rng(1.97,3.59)
  if(biome===2&&rng()<.4){
    m.cyl(0,y,0,1.011*r,1.14*r,.867*r,p.dark,8)
    m.cyl(0,y+1.14*r,0,r,.24*r,1.1*r,p.trim,8)
    light.cyl(0,y+1.383*r,0,1.084*r,.13*r,1.174*r,mul(p.fire,2),8)
  }else{
    const style=(Math.floor(7.13*r+frame.o[0])%4+4)%4
    if(style===0){
      // Flared eaves below a two-stage hexagonal needle.
      m.cyl(0,y,0,r*1.397,.52*r,r*.741,roof,8)
      m.cyl(0,y+.517*r,0,.776*r,.198*r,.736*r,p.stone,8)
      m.cyl(0,y+.708*r,0,r*.954,(scale-.691)*r,.019*r,roof,8)
    }else if(style===1&&!important){
      // Hipped tile roof with a short dormer.
      m.box(0,y,0,r*2.14,1.428*r,r*2.14,roof,r*1.33,.101*r)
      m.box(.362*r,y+r,-.13*r,.25*r,.958*r,.226*r,p.dark)
      m.cyl(-.397*r,y+.367*r,.697*r,.33*r,.62*r,0,p.dark,4)
    }else{
      m.cyl(0,y,0,r*1.401,scale*r,.027*r,roof,4,pi/4)
      m.cyl(0,y+scale*r,0,r*.073,1.036*r,0,p.brass,4)
      if(important){
        m.cyl(0,y+scale*r*.779,0,r*.32,.14*r,r*.291,p.stone,4,pi/4)
        m.cyl(0,y+scale*r*.69,0,r*.449,.049*r,r*.442,p.brass,4,pi/4)
      }
    }
  }
  for(const sign of sides){
    const x=sign*.87*r
    m.box(x,-19,r*.939,.26*r,y+19,.281*r,mul(palette,1.26))
    if(important){
      m.box(x,y,r*.93,.324*r,.858*r,.321*r,palette)
      m.cyl(x,y+.858*r,r*.93,.244*r,r*1.38,0,p.roof,4)
      m.box(x,start-.63*r,r*1.046,.406*r,.5*r,.406*r,palette,.32*r,.31*r)
    }
  }
  const n=important?5:3
  for(let j=0;j<n;j++){
    const x=(j-(n-1)*.5)*r*1.37/(n-1)
    const w=r*(important?.166:.258),z=.964*r
    const h=(important?1.68:1.038)*r
    const sill=start+.266*r
    const c=rng()<.67?mul(hot,rng(.83,2.28)):p.roof
    light.quad([x-w/2,sill,z],[x+w/2,sill,z],[x+w/2,sill+h,z],[x-w/2,sill+h,z],c)
    light.tri([x-w/2,sill+h,z],[x+w/2,sill+h,z],[x,sill+h+.27*r,z],c)
    if(high)for(let k=1;k<=(important?5:2);k++){
      const y0=start-r*(k*1.47+.66)
      if(rng()<.45||y0<-13)continue
      const tc=mul(hot,rng(.35,1.35))
      light.quad([x-w*.36,y0,z],[x+w*.36,y0,z],[x+w*.36,y0+r*.72,z],[x-w*.36,y0+r*.72,z],tc)
    }
  }
  g.put(origin)
}
function city(g){
  const {rng,high,horizon:m,light,biome,p,rz,rx}=g
  // Three bridged cathedrals. The northern cathedral gives a fixed landmark.
  for(const i of [0,1,2,3]){
    const a=[.43,2.16,-1.84,Math.PI][i],r=i===0?63:i===3?51:rng(45,67)
    const f=new Frame(-Math.sin(a)*r,0,-Math.cos(a)*r,a)
    const Y=i===0?11.44:i===3?13.82:rng(5,14)
    g.put(f)
    m.box(0,-36,0,18.23,Y+30.8,8.07,p.dark)
    m.box(0,Y-5.2,0,18.93,.43,8.57,p.stone)
    tower(g,f.at(0,0,-4.1),3.56,Y+5.37,true)
    for(const s of sides){
      tower(g,f.at(s*6.2,0,1.18),2.27,Y+2.12,true)
      tower(g,f.at(s*10.3,0,0),1.36,Y-.03)
      tower(g,f.at(s*2.74,0,4.37),.872,Y+.74)
      tower(g,f.at(s*4.39,0,1.1),1.09,Y-.47)
      g.put(f)
      m.shaft([s*6.09,Y-.91,4.22],[s*10.4,Y-8.71,4.22],.33,.46,p.stone,4)
    }
    g.put(f)
    // Two tiers of lancets, a clerestory and a rose over the sanctuary.
    const center=Y-7.21
    for(const s of sides){
      for(let j=0;j<4;j++){
        const x=s*(3.74+j*.993)
        m.box(x,Y-17,4.141,.214,11.83,.286,p.trim)
        m.box(x+.476*s,Y-11,4.114,.498,4.33,.109,p.roof)
        for(let k=0;k<2;k++){
          light.box(x+.471*s,Y-10.68+k*2.26,4.19,.288,1.558,.027,mul(p.brass,1.22))
        }
      }
      m.shaft([s*1.08,Y+1.62,-.97],[s*5.95,Y-2.63,1.62],.25,.31,p.trim,5)
      m.shaft([s*2.26,Y-2.88,3.134],[s*7.79,Y-9.35,4.51],.44,.42,p.stone,5)
    }
    ogive(m,0,Y-6.379,2.42,2.246,.37,4.216,.481,p.trim,7)
    m.box(0,Y-13.21,4.02,4.12,4.31,.33,p.roof)
    for(let j=-3;j<=3;j++)light.box(j*.52,Y-12.86,4.205,.191,3.17,.17,mul(p.fire,1.34))
    rose(g,0,center,4.18,1.876,true,12)
  }
  // Lower roofs between the oversized silhouettes.
  const n=high?57:33
  for(let j=0;j<n;j++){
    const t=TAU*(j+rng(-.36,.36))/n,r=rng(31,71)
    const f=new Frame(-Math.sin(t)*r,0,-Math.cos(t)*r,t)
    const y=rng(-11,7)+Math.cos(t*7)*5.1
    if(Math.cos(t)>.996)continue
    tower(g,f,rng(.99,2.61),y,rng()<.184)
  }
  // Arched viaduct curving through the outer city.
  const N=22,r=32.76,half=Math.tan(pi/N)*r
  for(let j=0;j<N;j++){
    const t=TAU*j/N,f=new Frame(-Math.sin(t)*r,0,-Math.cos(t)*r,t)
    const y=-1.61+Math.sin(t*3)*.84
    g.put(f)
    const R=half-.72
    m.box(0,y-.91,0,half*2+.5,1.15,1.88,p.dark)
    m.box(0,y,0,half*2+.64,.38,2.11,p.stone)
    m.box(-half,-27,0,1.68,27+y,2.01,p.dark)
    ogive(m,0,y-R*1.18-.92,R,R*1.18+.42,.97,.68,1.41,p.dark,5)
    for(const sign of sides)m.box(sign*(half*.57),y-2.26,-.1,half*.87,1.52,1.42,p.dark)
  }
  g.put(origin)
}
// Thin silhouettes beyond the main viaduct use a painted distance gradient.
// The middle band of clustered roofs is intentionally shorter than the
// landmarks so the major spires are recognizable across camera rotations.
function oldTown(g){
  const {far:b,p,rng,high,biome}=g
  const count=high?28:19
  for(let j=0;j<count;j++){
    const a=j*TAU/count,r=rng(62,78)
    const f=new Frame(-Math.sin(a)*r,0,-Math.cos(a)*r,a)
    g.put(f)
    const peak=(j%5===0?8.8:3.3)+rng(.41,6.32)
    const upper=mix(p.fog,p.abyss,rng(.47,.83))
    const lower=mix(p.fog,p.haze,.09),cool=mix(upper,p.haze,.063)
    const amber=mix(p.fog,p.brass,.44)
    const warm=mix(p.fog,p.brass,.22)
    const roofs=high?7:5
    for(let k=0;k<roofs;k++){
      const x=(k-(roofs-1)*.5)*(high?2.46:3.61)+rng(-.64,.64)
      const H=peak+rng(-6.23,3.86)+4.92*Math.cos(x*.43)
      const w=rng(.76,1.71),z=2*Math.cos(x)
      const tint=mul(upper,rng(.77,1.17))
      const roof=mul(tint,.84)
      const top=H+rng(2.6,7.22)*w
      const panel=(u,y,d,h,c,Z=z)=>b.quad([u,y,Z],[u+d,y,Z],[u+d,y+h,Z],[u,y+h,Z],c)
      panel(x-w,-21,w*2,H+21,[lower,lower,tint,tint])
      panel(x-w*1.09,H-.27,w*2.18,.27,roof)
      b.tri([x-w*1.13,H,z],[x+w*1.13,H,z],[x,top,z],[roof,tint,roof])
      if(k%2===1){
        b.tri([x-.141,top-.79,z],[x+.141,top-.79,z],[x,top+1.62,z],cool)
        panel(x-w*.174,top-.84,w*.348,.14,amber)
      }else{
        panel(x-w*.944,H-.91,w*1.888,.118,cool)
        b.tri([x-w,H-.13,z],[x-w*.67,H-.13,z],[x-w*.835,H+1.73,z],cool)
        b.tri([x+w,H-.13,z],[x+w*.67,H-.13,z],[x+w*.835,H+1.73,z],cool)
      }
      if(high||k%3===1)for(const s of sides){
        for(let i=0;i<(high?3:2);i++){
          if(rng()<.25)continue
          const h=rng(.64,1.62)
          panel(x+w*s*.38-.105,H-h-1.067-i*1.94,.21,h,rng()<.6?warm:amber,z+.01)
        }
      }
    }
  }
  g.put(origin)
}

function mountainBelt(g){
  const {p,high,far,biome,rng}=g
  const N=high?175:102
  for(let layer=0;layer<2;layer++){
    const ridge=[]
    const shade=layer?.17:.41
    for(let j=0;j<N;j++){
      const a=j*TAU/N
      const R=layer===0?93:119
      const dz=rng(-6,6)
      const h=1.1+layer*4+5.8*Math.sin(5*a+.49)+5.6*Math.sin(14*a+1.8)+rng(0,6.4)
        + 6.7*Math.max(0,Math.cos(7*a+.96))**8
      const coords=(t,d,y)=>[Math.sin(t)*d,y,Math.cos(t)*d]
      const run=layer===0?1.2:2.1
      ridge.push([coords(a+.016,R-21,-31),coords(a-.017,R-13+dz,h*.31-7),
        coords(a+.021,R-8+dz,h*.75-3),coords(a,R+dz,h+run)])
    }
    for(let j=0;j<N;j++)for(let i=1;i<4;i++){
      const a=ridge[j],b=ridge[(j+1)%N]
      const c=mix(p.fog,p.abyss,shade*rng(.66,1.19))
      const tip=i===3&&a[i][1]>18?mix(p.fog,p.hemi,.11):mix(c,p.haze,.038)
      const lower=i===1?p.fog:c
      far.tri(a[i-1],b[i-1],a[i],[lower,lower,tip])
      far.tri(b[i-1],b[i],a[i],[lower,mix(c,tip,.52),mix(c,tip,.31)])
    }
  }
}
function northShrine(g){
  const {p,rz,stone,bronze,horizon:m,light,trim,halo,biome}=g
  const f=new Frame(0,0,-rz-3.68)
  g.put(f)
  stone.box(0,-21,0,4.11,20.91,7.33,p.dark)
  for(let i=0;i<4;i++){
    const z=2.63-i*.54
    stone.box(0,i*.143-.05,z,3.59-i*.127,.191,1.17,p.stone)
    bronze.box(0,i*.143+.081,z+.597,3.41-i*.13,.032,.039,p.brass)
  }
  const pale=mix(p.trim,p.stone,.43),bright=plus(p.brass,mul(p.fire,.81))
  stone.cyl(0,.14,0,1.211,.431,1.173,p.dark)
  stone.cyl(0,.571,0,1.241,.13,1.271,pale)
  bronze.cyl(0,.701,0,1.19,.066,1.23,p.brass)
  stone.cyl(0,.767,0,1.11,.19,.726,p.dark)
  bronze.cyl(0,.957,0,.711,.551,.959,p.brass)
  stone.cyl(0,1.508,0,1.043,.159,1.192,p.stone)
  bronze.cyl(0,1.666,0,1.19,.061,1.172,p.brass)
  for(const s of sides){
    m.cyl(1.456*s,0,-.7,.366,2.717,.246,p.stone,6)
    trim.cyl(1.456*s,2.71,-.7,.362,.144,.344,p.brass,6)
    m.cyl(1.456*s,2.85,-.7,.293,1.071,0,p.roof,6)
    m.shaft([0,1.29,0],[1.46*s,2.68,-.699],.14,.067,p.trim,5)
  }
  const magic=plus(mul(p.magic,2.27),mul(p.hemi,.14))
  trim.loop(0,2.973,-.44,1.103,.081,mul(p.brass,1.14),38)
  trim.loop(0,2.973,-.46,1.232,.019,bright,38)
  light.cyl(0,1.912,0,0,.884,.412,mul(magic,.37),6)
  light.cyl(0,2.796,0,.412,1.103,0,magic,6)
  trim.cyl(0,3.958,0,.077,.46,0,bright,5)
  for(let j=0;j<8;j++){
    const t=TAU*j/8,x=Math.cos(t),y=Math.sin(t)
    trim.shaft([x,2.973+y,-.41],[x*1.37,2.973+y*1.37,-.41],.074,0,bright,4)
  }
  glare(halo,0,2.816,.452,3.38,3.91,mul(p.magic,.58))
  g.put(origin)
}

export function skyline(g){
  seal(g)
  northShrine(g)
  cloister(g)
  outskirts(g)
  city(g)
  mountainBelt(g)
  oldTown(g)
}
