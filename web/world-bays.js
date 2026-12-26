import {TAU,lerp,mul,mix,plus} from './world-masonry.js'
import {glare} from './world-arcade.js'

const sides=[-1,1]
function aqueduct(g,h,S){
  const {horizon:m,trim,light,halo,p,high,rng}=g
  const n=14
  const path=(r,H)=>Array.from({length:n+1},(_,i)=>{
    const a=Math.PI*i/n
    return [-Math.cos(a)*r,h+H*Math.sin(a)]
  })
  const H=S*.86
  const inner=path(S,H),outer=path(S+.5,H+.51)
  m.strip(outer,inner,.72,1.54,p.stone)
  trim.strip(path(S+.13,H+.13),path(S+.083,H+.083),.739,0,p.brass)
  m.strip(path(S+.51,H+.53),path(S+.433,H+.42),.817,1.64,p.trim)
  for(let i=0;i<n;i++){
    const [x,y]=outer[i],[u,v]=outer[i+1]
    m.quad([x,y,.63],[u,v,.63],[u,h+H+.85,.63],[x,h+H+.85,.63],mul(p.stone,i%2?.86:1.06))
    if(i>0)m.shaft([x,y,.74],[inner[i][0],inner[i][1],.74],.035,.044,p.dark,4)
  }
  m.box(0,h+H+.79,0,S*2+2.02,.33,1.77,p.trim)
  m.box(0,h+H+1.12,0,S*2+2.02,.48,1.42,p.stone)
  trim.box(0,h+H+.93,.92,S*2+2.06,.046,.07,p.brass)
  light.box(0,h+H+1.62,0,S*2+2.01,.058,1.61,mul(p.magic,1.24))
  // Recessed hanging keystones shaped like lotus bells.
  for(let j=-2;j<=2;j++){
    const x=j*S*.328
    const y=Math.sqrt(1-(x/S)**2)*H+h
    const l=rng(.82,2.42)
    trim.cyl(x,y-l,0,.029,l,.032,p.brass,4)
    m.cyl(x,y-l-.306,0,.312,.31,.089,p.dark,6)
    trim.cyl(x,y-l-.319,0,.339,.066,.339,p.brass,6)
    light.cyl(x,y-l-.842,0,0,.54,.246,mul(p.magic,1.79),6)
    if(j===0)glare(halo,x,y-l-.55,.221,2.76,2.76,mul(p.magic,.46))
  }
  if(high){
    for(let j=0;j<58;j++){
      const x=rng(-S,S),t=x/S
      const y=h+Math.sqrt(1-t*t)*H+.48
      const k=rng(.114,.392)
      m.cyl(x,y,.758,k,k,k*.16,mix(p.grass,p.leaf,rng(.27,.98)),5)
    }
  }
}
function forge(g,h,S){
  const {horizon:m,p,trim,light,halo}=g
  const beam=2*S+1.88
  m.box(0,h+.07,0,beam,.524,1.57,p.dark)
  m.box(0,h+2.46,0,beam,.49,1.57,p.dark)
  trim.box(0,h+.31,.779,beam,.082,.071,mul(p.brass,.73))
  trim.box(0,h+2.64,.779,beam,.082,.071,mul(p.brass,.73))
  const heat=plus(mul(p.fire,1.64),mul(p.brass,.43))
  for(const s of sides){
    m.shaft([s*S,h-2,.34],[s*S*.49,h,.34],.24,.36,p.dark,5)
    trim.shaft([s*S,h-1.9,.59],[s*S*.49,h+.11,.59],.053,.067,p.brass,5)
    const L=[s*S*.47,h-.86,1.6],top=[s*S,h+2.71,1.6]
    for(let k=0;k<4;k++){
      const x=s*(k*.23+.16)*S,u=s*(k*.23+.39)*S
      const y=k%2===0?h+.49:h+2.47,v=k%2===1?h+.49:h+2.47
      m.shaft([x,y,.07],[u,v,.07],.19,.21,p.stone,5)
      trim.shaft([x,y,.29],[u,v,.29],.039,.046,p.brass,4)
      trim.cyl(x,y-.108,.333,.111,.213,.111,p.brass,5)
    }
    m.cyl(s*S,h+.52,0,.49,1.94,.49,p.roof,8)
    light.cyl(s*S,h+1.33,0,.524,.27,.524,heat,8)
  }
  const Y=h+.76,R=Math.min(1.694,S*.48)
  m.loop(0,Y,1.29,R,.386,p.dark,24)
  m.loop(0,Y,1.27,R*.43,.262,p.dark,24)
  trim.loop(0,Y,1.31,R-.04,.057,p.brass,32)
  trim.loop(0,Y,1.32,R*.41,.031,p.brass,24)
  light.loop(0,Y,1.31,R*.73,.132,heat,32)
  for(let j=0;j<16;j++){
    const a=j*TAU/16
    const q=(d,u)=>[Math.cos(a+u)*R*d,Y+Math.sin(a+u)*R*d,1.3]
    m.quad(q(1,-.093),q(1.23,-.079),q(1.23,.079),q(1,.093),p.dark)
    if(j%2===0)m.quad(q(.39,-.096),q(.96,-.062),q(.96,.062),q(.39,.096),p.stone)
  }
  light.loop(0,Y,1.319,R*.173,R*.339,heat,16)
  glare(halo,0,Y,1.429,3.48,3.48,mul(p.fire,.65))
}
function vault(g,h,S){
  const {horizon:m,p,trim,light,halo,high}=g
  const metal=mul(p.brass,1.13)
  const pearl=mix(p.trim,p.hemi,.31)
  for(const s of sides){
    const N=high?21:12
    let last
    for(let j=0;j<=N;j++){
      const t=j/N
      const x=lerp(-S-.72,S+.72,t)
      const y=h+.62*S+.57+(.22*S-1.21*S*Math.sin(Math.PI*t))*(s===1?.91:.47)
      const z=s*.39
      if(last)trim.shaft(last,[x,y,z],.031,.038,metal,4)
      last=[x,y,z]
      if(j>0&&j<N&&j%3===0){
        const k=.143+.05*Math.cos(x)
        trim.cyl(x,y-.29,z,.016,.29,.021,metal,4)
        light.cyl(x,y-.41,z,k,.127,0,mul(p.magic,1.13),5)
        light.cyl(x,y-.694,z,0,.284,k,mul(p.bud,1.34),5)
      }
    }
    m.cyl(s*(S+.72),h,0,.371,S*.92,.122,pearl,6)
    trim.cyl(s*(S+.72),h+S*.92,0,.129,1.88,0,metal,6)
  }
  const y=h+.081
  for(let i=0;i<3;i++){
    const radius=S*(.19+.082*i)
    trim.loop(0,y,1.18,radius,.044,metal,34)
    const a=i*TAU/3+.32
    const X=Math.sin(a)*radius,Y=y+Math.cos(a)*radius
    light.loop(X,Y,1.197,.095,.176,mul(p.magic,1.56),12)
    glare(halo,X,Y,1.22,1.59,1.59,mul(p.magic,.29))
  }
  light.cyl(0,y-S*.26,1.17,0,S*.26,S*.133,mul(p.bud,1.34),6)
  light.cyl(0,y,1.17,S*.133,S*.27,0,mul(p.magic,1.76),6)
  glare(halo,0,y,1.24,4.68,4.68,mul(p.magic,.49))
}
export function specialBay(g,h,span){
  if(g.biome===1)aqueduct(g,h,span)
  else if(g.biome===2)forge(g,h,span)
  else vault(g,h,span)
}
