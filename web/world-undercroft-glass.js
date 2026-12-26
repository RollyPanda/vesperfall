import {TAU,color,mul,mix} from './world-masonry.js'
import {ogive,glare} from './world-arcade.js'
import {gold,ink} from './world-undercroft-light.js'

const violet=color('#895aec'),azure=color('#364bb9'),rose=color('#f13c6b')
const opal=color('#fff3c4'),lead=color('#0d0b29')
const sides=[-1,1]

// The lobes are individual pieces of coloured glass. Inset their edges
// toward their centroids to leave the dark lead substrate visible between.
function pane(batch,vertices,col,inset=.052){
  const center=vertices.reduce(([a,b],[x,y])=>[a+x,b+y],[0,0])
  const k=inset/vertices.length
  batch.face(vertices.map(([x,y,z])=>[x*(1-inset)+center[0]*k,y*(1-inset)+center[1]*k,z]),col)
}
export function wheel(g,x,y,z,r,large=false){
  const {p,light,trim,halo,horizon}=g
  const n=large?12:8,k=n*6,A=TAU/n
  const at=(angle,d,h=0)=>[x+r*d*Math.sin(angle),y+r*d*Math.cos(angle),z+h]
  const border=(d,w,c,h=0)=>trim.loop(x,y,z+h,r*d,r*w,c,k)
  const glass=mul(p.magic,large?1.29:.71)
  horizon.loop(x,y,z+.026,r*1.11,r*.18,p.trim,k)
  border(1.092,.103,ink,.04)
  border(1.143,.021,mul(gold,.7),.045)
  border(1.045,.024,gold,.047)
  border(.51,1.02,lead,-.018)
  border(.924,.019,mul(opal,.91),.023)
  border(.23,.021,gold,.025)
  for(let j=0;j<n;j++){
    const a=A*j,alt=j%2===0,ice=alt?glass:mul(violet,.92)
    const P=(t,d,h=0)=>at(a+A*t,d,h)
    const petal=alt?mul(opal,1.14):mul(rose,1.49)
    const glint=mix(petal,glass,.35)
    for(const s of sides){
      const q=(t,d,h=0)=>P(s*t,d,h)
      pane(light,[q(0,.238),q(.25,.43),q(.21,.65),q(0,.538)],[ice,ice,glint,petal],.08)
      pane(light,[q(.21,.65),q(0,.87),q(0,.538)],[glint,ice,petal],.08)
      pane(light,[q(0,.24),q(.51,.29),q(.29,.441)],[glass,azure,violet])
      pane(light,[q(.29,.45),q(.5,.307),q(.5,.649),q(.26,.667)],[rose,azure,violet,azure])
      pane(light,[q(.26,.69),q(.5,.67),q(.5,.899),q(.02,.899)],[azure,ice,glass,azure])
      pane(light,[q(.018,.93),q(.49,.93),q(.49,1.022),q(.018,1.022)],alt?rose:glass,.13)
      const c=mul(opal,alt?2.76:.86)
      light.tri(P(0,0),q(.36,.13),q(0,.218),[mul(opal,3.46),c,ice])
    }
    trim.quad(P(0,1.016,.049),P(.086,1.09,.049),P(0,1.168,.049),P(-.086,1.09,.049),gold)
    if(large){
      const [X,Y]=P(.5,.699)
      trim.loop(X,Y,z+.036,.104*r,.024*r,lead,16)
      trim.loop(X,Y,z+.039,.086*r,.012*r,gold,16)
      light.loop(X,Y,z+.041,.04*r,.079*r,mul(alt?opal:rose,1.94),12)
    }
  }
  glare(halo,x,y,z+.13,4.1*r,4.1*r,mul(glass,.21))
  glare(halo,x,y,z+.17,r*2.12,r*2.12,mul(opal,large?.33:.12))
}

function lancet(g,x,y,z,r,h,tone){
  const {light,trim,horizon,p}=g
  const arch=r*1.57,H=h-arch,w=r*.91,edge=mul(gold,.58)
  const P=(a,b,d=0)=>[x+a*w,y+H*b,z+d]
  // Backing and cut-glass spear head.
  trim.quad(P(-1.1,0,-.02),P(1.1,0,-.02),P(1.1,1,-.02),P(-1.1,1,-.02),lead)
  for(const s of sides){
    const point=[x,y+h,z],knee=[x+w*s*.76,y+H+arch*.55,z]
    pane(light,[P(0,1),P(s,1),knee,point],[tone,azure,rose,tone],.067)
    horizon.box(x+s*(r+.048),y,z+.016,.132,H,.137,p.stone)
    trim.box(x+s*r,y,z+.102,.028,H,.026,edge)
    // A double border against a field of lozenges.
    for(let j=0;j<6;j++){
      const t=j/6,t1=t+1/6
      pane(light,[P(s,t),P(s*.78,t),P(s*.78,t1),P(s,t1)],j%2?rose:mul(violet,.74),.14)
      pane(light,[P(s*.73,t),P(0,t),P(s*.73,t+1/12)],azure,.09)
      pane(light,[P(0,t),P(s*.73,t+1/12),P(0,t1)],[tone,mul(tone,j%2?.57:1.7),azure],.087)
      pane(light,[P(0,t1),P(s*.73,t+1/12),P(s*.73,t1)],violet,.09)
    }
    // Gilded lilies over the centre panels.
    light.tri(P(0,.26,.027),P(s*.225,.43,.027),P(0,.84,.027),[rose,opal,mul(opal,1.42)])
    light.tri(P(0,.374,.029),P(s*.56,.66,.029),P(s*.54,.52,.029),mul(gold,1.57))
  }
  ogive(horizon,x,y+H,r,arch,.11,z+.088,.196,p.trim,5)
  ogive(trim,x,y+H,r-.02,arch-.016,.027,z+.11,0,edge,5)
}
export function glasswork(g,w,grand=false){
  const {halo,p}=g
  if(grand){
    wheel(g,0,8.2,0,2.37,true)
    for(let i=-2;i<=2;i++){
      lancet(g,i*.91,1.45,0,.38,3.42+.21*i*i,i%2?mul(violet,1.56):p.magic)
    }
    glare(halo,0,3.29,.29,7.86,7.54,mul(p.magic,.22))
    return
  }
  const r=Math.min(.85,w*.157)
  for(const s of sides)lancet(g,s*r*1.19,1.69,0,r,4.79,s===1?p.magic:mix(p.magic,violet,.39))
  wheel(g,0,7.28,0,r*1.174)
  glare(halo,0,4.38,.21,w*1.36,7.71,mul(p.magic,.17))
}
