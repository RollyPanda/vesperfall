import {Frame,TAU,origin,mix,mul,color} from './world-masonry.js'
import {glare,ogive} from './world-arcade.js'

const sides=[-1,1]
function moon(g){
  const {p,far,halo}=g
  g.put(new Frame(0,13.6,-37))
  const ice=color('#a4eeff'),gold=mul(p.brass,2.34),rim=mul(ice,1.89)
  const at=(a,r,z=0)=>[Math.cos(a)*r,Math.sin(a)*r,z]
  const r=3.88,night=color('#182647')
  for(let i=0;i<80;i++){
    const a=i*TAU/80,b=(i+1)*TAU/80
    far.tri([0,0,-.08],at(a,r,-.08),at(b,r,-.08),[p.abyss,night,night])
    const glow=t=>Math.max(0,-Math.cos(t-.46)-.021)
    const inner=t=>at(t,r-.201-1.264*glow(t)**1.76,.02)
    if(glow(a)>0||glow(b)>0)far.quad(at(a,r-.204),at(b,r-.204),inner(b),inner(a),[ice,ice,rim,rim])
  }
  far.loop(0,0,0,r,.076,rim,88)
  far.loop(0,0,0,r+.45,.045,gold,88)
  far.loop(0,0,0,r+.58,.029,ice,88)
  for(let i=0;i<48;i++){
    const a=i*TAU/48
    const h=i%6===0?1.72:i%2===0?.53:.18
    far.tri(at(a-.029,r+.476),at(a+.029,r+.476),at(a,r+.47+h),gold)
    if(i%6===0)far.tri(at(a-.024,r+.476),at(a+.024,r+.476),at(a,r-.56,.03),ice)
    if(i%3===0){
      far.tri(at(a-.034,r-.29,.031),at(a+.034,r-.29,.031),at(a,r-.63,.031),gold)
      far.tri(at(a-.041,r+.258,.031),at(a+.041,r+.258,.031),at(a,r+.093,.031),rim)
    }
  }
  for(let i=0;i<8;i++){
    const a=i*TAU/8,h=i%2===0?2.78:1.19
    far.tri(at(a-TAU/4,.27,.06),at(a+TAU/4,.27,.06),at(a,h,.06),mul(ice,4.2))
  }
  far.loop(0,0,.077,.653,.098,gold,28)
  far.loop(0,0,.054,1.56,.047,gold,48)
  for(let i=0;i<8;i++){
    const a=i*TAU/8
    far.loop(0,0,.047,2.16,.038,ice,6,a+.107,a+TAU/8-.107)
    const [x,y]=at(a+TAU/16,2.91)
    far.loop(x,y,.038,.147,.074,gold,8)
  }
  glare(halo,0,0,.085,26,26,mul(ice,.53))
  glare(halo,0,0,.09,6.7,6.7,mul(ice,.85))
  glare(halo,0,0,.094,14,.19,mul(ice,1.31))
}

function spire(g,f,r,h){
  const {horizon:m,rng,p,light,high}=g
  g.put(f)
  const c=mix(p.stone,p.roof,rng(.32,.93)),roof=mul(p.roof,.58)
  const spire=r*rng(2.84,4.77)
  m.box(0,0,0,2*r,h,2*r,c,1.82*r,1.82*r,false)
  m.box(0,h-.28*r,0,2.04*r,.28*r,2.04*r,p.stone)
  m.box(0,h-2.656*r,0,2.04*r,.171*r,2.04*r,p.stone)
  m.cyl(0,h,0,1.49*r,spire,.034*r,roof,4,Math.PI/4)
  m.cyl(0,h+spire,0,.079*r,1.36*r,0,p.brass,4)
  for(const s of sides){
    m.box(s*r*.837,h-4*r,.926*r,.26*r,4.83*r,.344*r,p.dark)
    m.cyl(s*r*.837,h+.83*r,.926*r,.214*r,1.163*r,0,roof,5)
  }
  for(let i=-1;i<=1;i++){
    const x=i*.374*r,w=r*.084,Y=h-2.36*r
    const hot=mul(p.fire,rng(.51,1.93))
    const panel=(u,v)=>[x+w*u,Y+v*r,.949*r]
    light.quad(panel(-1,0),panel(1,0),panel(1,1.49),panel(-1,1.49),hot)
    light.tri(panel(-1,1.49),panel(1,1.49),panel(0,1.72),hot)
    if(high)ogive(m,x,Y+r*1.49,w*1.81,r*.302,.087*r,.981*r,0,p.trim,3)
    if(high)for(let j=1;j<4;j++){
      if(rng()<.32)continue
      const y=-j*1.35
      light.quad(panel(-1,y),panel(1,y),panel(1,y+.68),panel(-1,y+.68),mul(hot,.5))
    }
  }
}

function aqueduct(g,f){
  const {p,horizon:m,trim,light,halo,rng}=g
  for(let i=-3;i<=3;i++){
    const x=i*11,h=8.55
    g.put(f.at(x,0,0))
    m.box(-5.5,0,0,1.53,h+1.3,2.3,p.dark)
    m.box(-5.5,5.63,0,1.93,.43,2.59,p.trim)
    m.cyl(-5.5,h,0,1.04,2.4,.814,p.stone,5)
    m.cyl(-5.5,h+2.4,0,.92,rng(2.61,4.92),0,p.roof,5)
    if(i===0||rng()<.136)continue
    m.box(0,h+1.14,0,11.17,.91,2.47,p.dark)
    m.box(0,h+2.05,0,11.17,.27,2.73,p.stone)
    m.box(0,h+2.36,0,11.17,.097,2.49,p.dark)
    ogive(m,0,4,4.95,5.41,.804,1.06,2.19,p.stone,7)
    ogive(trim,0,4,5.17,5.68,.051,1.11,0,mul(p.brass,.73),7)
    for(const s of sides){
      m.box(s*4,6.91,0,2.89,3.31,2.08,p.dark)
      m.box(s*2.175,8.884,0,1.54,1.14,2.08,p.dark)
    }
    trim.cyl(0,6.86,0,.029,2.74,.029,p.dark,4)
    trim.cyl(0,6.92,0,.41,.52,.071,p.roof,5)
    light.cyl(0,6.39,0,.25,.53,.256,mul(p.fire,2.89),5)
    trim.cyl(0,5.98,0,.041,.421,.37,p.dark,5)
    glare(halo,0,6.68,.36,4,4,mul(p.fire,.65))
  }
}

export function city(g){
  const {far,rng,p,high}=g
  moon(g)
  for(let i=0;i<4;i++){
    const a=i*TAU/4
    aqueduct(g,new Frame(-Math.sin(a)*34,0,-Math.cos(a)*34,a))
  }
  for(let i=0;i<(high?57:34);i++){
    const a=TAU*i/(high?57:34),r=rng(42,71)
    if(Math.cos(a)>.98)continue
    const f=new Frame(-Math.sin(a)*r,0,-Math.cos(a)*r,a)
    const h=rng(5,12)+(i%6===2?4:0)
    spire(g,f,rng(1.18,2.98),h)
    if(i%6===2)for(const s of sides)spire(g,f.at(s*3.76,0,2.36),1.24,h-.846)
  }
  g.put(origin)
  for(let layer=0;layer<2;layer++){
    const N=high?144:81,r=93+layer*26
    const ridge=[]
    for(let i=0;i<N;i++){
      const a=i*TAU/N
      const h=rng(3,11)+layer*6+4*Math.sin(a*9+layer)+5*Math.cos(a*3)+7*Math.sin(a*16)**4
      const point=(u,b,y)=>[Math.sin(u)*b,y,Math.cos(u)*b]
      ridge.push([point(a,r,-13),point(a,r,h),point(a+.07,r-11,h*.47)])
    }
    const base=mix(p.fog,p.abyss,.04)
    for(let i=0;i<N;i++){
      const [l,a,c]=ridge[i],[r,b]=ridge[(i+1)%N]
      const shade=mix(p.fog,p.abyss,rng(.3,.81)-layer*.23)
      const tip=mix(shade,p.hemi,a[1]>19?.144:.051)
      far.tri(l,a,c,[base,tip,shade])
      far.tri(c,a,b,[base,tip,base])
      far.quad(c,b,r,l,[shade,tip,base,base])
    }
  }
}
