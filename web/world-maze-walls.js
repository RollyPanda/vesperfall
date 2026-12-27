import {Frame,TAU,random,mul,mix,color} from './world-masonry.js'
import {ogive,glare,fluted,pennon,taper} from './world-arcade.js'
import {quartz,ink,gold} from './world-undercroft-light.js'
import {wheel} from './world-undercroft-glass.js'

const sides=[-1,1],green=color('#0c7666'),fern=color('#80bc57')
const warm=color('#ffb554'),white=color('#ffdf8a')
const darkGold=mul(gold,.46)

function plate(b,x,y,z,w,h,c){
  b.quad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],c)
}

function sconce(g,f,fire){
  const {p,trim,bronze,halo,flame,light,high,rng}=g
  g.put(f)
  const y=1.47,z=.65
  const amber=mul(white,2.9)
  trim.box(0,y-.53,.411,.19,.69,.13,p.roof)
  bronze.shaft([0,y-.47,.42],[0,y-.07,z],.056,.062,darkGold,5)
  bronze.cyl(0,y-.22,z,.093,.21,.236,darkGold,6)
  bronze.cyl(0,y-.018,z,.255,.067,.241,gold,6)
  light.cyl(0,y+.049,z,.205,.052,.18,amber,6)
  if(fire){
    for(const a of [0,TAU/4]){
      const b=flame.put(f.at(0,y+.057,z,a)),w=.41
      b.quad([-w,0,0],[w,0,0],[w,1.13,0],[-w,1.13,0],mul(p.fire,2.37),[[0,0],[1,0],[1,1],[0,1]])
    }
    if(high)for(let j=0;j<7;j++){
      const u=rng(-.15,.15),v=rng(.01,.21),st=[rng(),2]
      flame.tri([u,0,v],[u+.019,0,v],[u+.009,.057,v],warm,[st,st,st])
    }
  }else{
    light.cyl(0,y+.05,z,.168,.52,.161,amber,6)
    for(const s of sides)trim.cyl(.14*s,y+.05,z+.086,.024,.52,.023,p.dark,4)
    bronze.cyl(0,y+.57,z,.234,.24,.067,darkGold,6)
    bronze.cyl(0,y+.8,z,.074,.18,0,gold,5)
    trim.shaft([0,y+.91,z],[0,y+1.26,.4],.02,.016,darkGold,4)
  }
  glare(halo,0,y+.34,z+.122,4.1,3.86,mul(p.fire,.94))
  glare(halo,0,y+.34,z+.178,1.48,1.72,mul(warm,.65))
  // Reflected light diffuses across the water at the foot of each recess.
  halo.quad([-2.26,.018,-.42],[2.26,.018,-.42],[2.26,.018,3.15],[-2.26,.018,3.15],
    mul(warm,.21),[[0,0],[1,0],[1,1],[0,1]])
}

function ivy(g,f,w,h){
  const {foliage:b,rng,high,p}=g
  g.put(f)
  const leaves=high?6:4
  for(let i=0;i<leaves;i++){
    const dx=rng(-.5,.5),x=dx*w,bend=rng(-.47,.47)
    const len=h*(1.12-Math.abs(dx))*rng(.43,1.31)
    const n=Math.ceil(len/(high?.163:.205))
    let prev=[x,0,.486]
    for(let j=1;j<=n;j++){
      const t=j/n,X=x+t*bend+.057*Math.sin(i+t*10),y=-t*len,z=.56+.036*Math.cos(i+t*9)
      const a=[X,y,z],s=(j+i)%2?-1:1
      const c=mul(mix(green,fern,rng()),rng(.26,.88)*(1.07-.52*t))
      const tip=mul(c,rng(1.16,1.79)),r=rng(.081,.172)*(1.45-t*.81)
      const st=[.5,t*.38]
      b.tri(prev,[X+.018,y,z],a,p.bark,[st,st,st])
      const apex=[X+s*r*rng(.8,1.72),y-r*rng(.89,1.89),z+r*.71],end=[.5,t*.53]
      b.tri(a,[X+s*r,y+r*.16,z+r*.4],apex,[p.roof,c,tip],[st,st,end])
      b.tri(a,apex,[X-s*.08*r,y-r,z+r*.18],[p.roof,tip,mul(c,.39)],[st,end,st])
      if(high&&j%3===0&&i%3===0){
        const flower=mix(p.bud,warm,.55)
        b.quad([X-.046,y,z+.091],[X,y+.058,z+.087],[X+.063,y,z+.079],[X,y-.087,z+.093],
          [p.leaf,flower,p.leaf,flower],[st,st,st,st])
      }
      prev=a
    }
  }
}

function scatter(g,f,span){
  const {foliage,trim,p,high,rng,stone}=g
  g.put(f)
  for(let i=0;i<(high?10:6);i++){
    const x=rng(-span,span),z=rng(.44,.81)
    const r=rng(.066,.21),h=rng(.11,.32)
    if(i%3===0)stone.cyl(x,-.035,z,r,h*.49,r*.68,mul(p.stone,rng(.51,1.12)),4,i,1)
    for(let j=0;j<(high?6:4);j++){
      const a=rng(0,TAU),s=Math.sin(a),c=Math.cos(a)
      const X=x+s*.07,Z=z+c*.07,w=rng(.014,.044)
      const tip=mix(green,fern,rng(.1,.89))
      foliage.tri([X-c*w,0,Z+s*w],[X+c*w,0,Z-s*w],[X+s*h*.61,rng(.46,1.26)*h,Z+c*h*.61],
        [p.roof,p.dark,mul(tip,rng(.36,1.15))],[[0,0],[1,0],[.5,.46]])
    }
    if(high)for(let j=0;j<4;j++){
      const u=x+rng(-.62,.62),v=rng(1,2.82),r=rng(.03,.089),y=rng(.007,.02)
      const a=rng(0,TAU),dx=r*Math.cos(a),dz=r*Math.sin(a)
      trim.quad([u-dx,y,v-dz],[u-dz*.57,y+.018,v+dx*.57],[u+dx,y,v+dz],
        [u+dz*.34,y,v-dx*.34],mix(p.leaf,warm,rng(0,.57)))
    }
  }
}

// A compact six-petal window for the small memorials. The twelve-petal
// wheel from the undercroft appears only above the northern gate.
function rose(g,y){
  const {trim,p,light,halo}=g
  const point=(a,r)=>[Math.cos(a)*r,y+Math.sin(a)*r,.462]
  trim.loop(0,y,.469,.718,.039,gold,24)
  trim.loop(0,y,.469,.616,.024,darkGold,24)
  for(let j=0;j<6;j++){
    const a=TAU*j/6
    const c=j%2?p.magic:color('#ff6597')
    const mid=point(a,.169),tip=point(a,.603)
    light.tri(mid,point(a-.43,.393),tip,[warm,mul(c,.71),c])
    light.tri(mid,point(a+.43,.393),tip,[p.magic,mul(c,.23),c])
    light.tri(point(a+.262,.558),point(a+.524,.448),point(a+.786,.558),color('#996fff'))
    light.tri(point(a-.087,.649),point(a,.762),point(a+.087,.649),gold)
  }
  trim.loop(0,y,.481,.128,.052,gold,12)
  light.loop(0,y,.472,.06,.114,mul(p.magic,2.21),8)
  glare(halo,0,y,.493,2.51,2.51,mul(p.magic,.37))
}

function shroud(g,h){
  const {p,banner,trim,rng}=g
  const phase=rng(0,TAU),n=g.high?8:5,m=g.high?6:4
  // Offset the hem beyond the banner shader's inward gust on both faces.
  const pt=(u,v)=>[(u-.5)*1.41,h-.745-v*(h-1.19)+(.35*v**3)*Math.abs(u-.5),
    .596+v*.087+Math.sin(phase+u*12+v*1.79)*.049]
  for(let j=0;j<n;j++){
    const a=j/n,b=a+1/n,shade=.76+.22*Math.sin(phase+a*12)
    for(let k=0;k<m;k++){
      const c=k/m,d=c+1/m
      banner.quad(pt(a,c),pt(b,c),pt(b,d),pt(a,d),mul(p.cloth,shade*(1-c*.51)),
        [[a,c],[b,c],[b,d],[a,d]])
    }
  }
  trim.shaft([-.913,h-.69,.596],[.913,h-.69,.596],.054,.054,darkGold,5)
}

// The three repeating monuments use the same crown and pointed surround.
// A sword and funerary mask mark the oldest tombs, glass the newer ones.
function memorial(g,f,h,kind){
  const {p,stone,trim,bronze,light}=g
  g.put(f)
  const spring=h-1.52,r=1.07
  const at=(x,y,z=.416)=>[x,y,z]
  const shade=mul(p.stone,.23)
  trim.quad(at(-r,.35),at(r,.35),at(r,spring),at(-r,spring),[ink,ink,shade,shade])
  for(const s of sides){
    const a=at(s*r,spring),b=at(s*r*.683,spring+.71)
    trim.quad(at(0,spring),a,b,at(0,spring+1.166),[shade,shade,ink,ink])
    stone.box(s*(r+.092),.344,.409,.181,spring-.344,.167,p.stone)
    bronze.cyl(s*(r+.084),spring-.137,.464,.14,.146,.157,darkGold,5,0,0)
    plate(trim,s*r,.344,.505,.031,spring-.344,darkGold)
  }
  ogive(stone,0,spring,r,1.173,.178,.52,.136,p.trim,5)
  ogive(trim,0,spring,r+.101,1.286,.031,.535,0,darkGold,5)
  ogive(trim,0,spring,r-.059,1.114,.021,.457,0,gold,5)
  const y=spring+.096
  if(kind===0){
    rose(g,y)
    for(let j=-2;j<=2;j++){
      const X=j*.347,H=y-.973+.072*j*j
      plate(trim,X,.386,.431,.132,H,p.roof)
      plate(light,X,.411,.449,.069,H-.091,[ink,ink,mul(p.magic,.53),mul(p.magic,.53)])
      trim.tri([X-.107,H+.255,.453],[X+.107,H+.255,.453],[X,H+.461,.453],gold)
    }
    return
  }
  if(kind===1){
    shroud(g,h)
    return
  }
  const dark=mul(p.trim,.51),pale=mul(p.trim,1.2)
  const point=(x,v,z=.497)=>[x,y+v,z]
  plate(trim,0,.496,.453,1.08,y-.688,mul(p.stone,.36))
  trim.loop(0,y+.27,.45,.558,.041,darkGold,28)
  for(const s of sides){
    const a=point(0,.48,.622),b=point(s*.29,.293),c=point(0,-.125,.618)
    const d=point(s*.24,-.019),head=s>0?dark:pale
    trim.tri(a,b,point(0,.134,.676),head)
    trim.tri(point(0,.06,.662),d,c,head)
    trim.tri(d,b,point(s*.25,.106,.533),dark)
    light.tri(point(s*.062,.091,.662),point(s*.237,.139,.53),point(s*.156,.054,.612),mul(p.magic,2.8))
    trim.tri(point(0,.324,.675),point(s*.354,.728),point(s*.274,.243),s>0?gold:darkGold)
    trim.tri(point(s*.036,.341,.678),point(0,.891,.562),point(0,.299,.681),gold)
    trim.tri(point(s*.17,-.11),point(s*.796,-.357),point(s*.648,-.906),dark)
    trim.tri(point(s*.108,-.13),point(s*.616,-.863),point(s*.061,-.555,.63),p.stone)
    trim.tri(point(s*.63,-.918),point(s*.1,-.689,.59),[s*.106,.56,.49],darkGold)
    bronze.tri(point(0,-.631,.677),point(s*.507,-.381,.583),point(s*.307,-.706,.66),gold)
    trim.tri(point(0,-.606,.679),point(s*.108,-.69,.61),[0,.54,.596],s>0?p.trim:dark)
  }
  light.quad(point(0,-.445,.69),point(.071,-.6,.69),point(0,-.786,.69),point(-.071,-.6,.69),p.magic)
}

function panel(g,f,w,h,kind){
  const {p,stone,trim,bronze,rng,high}=g
  g.put(f)
  const rows=Math.ceil(h/.612)
  for(let j=0;j<rows;j++){
    const a=.024+j*h/rows,b=a+h/rows-.028
    let l=-w*.5
    while(l<w*.5){
      let r=l+rng(.72,1.84)
      if(r>w*.5-.58)r=w*.5
      const col=mul(mix(p.stone,p.dark,rng(.07,.72)),rng(.72,1.12))
      const q=(x,y)=>[x,y,.394]
      stone.quad(q(l+.014,a),q(r-.014,a),q(r-.014,b),q(l+.014,b),col)
      trim.quad(q(l+.014,b),q(r-.014,b),q(r-.014,b+.011),q(l+.014,b+.011),mul(col,.49))
      l=r
    }
  }
  for(const s of sides){
    const x=w*.5*s*.626
    stone.box(x,.28,.36,.461,h-.41,.172,p.dark,.376,.181)
    if(s>0){
      const t=h*.48,z=.462
      trim.quad([x,.61,z],[x+.1,t,z],[x,h-.64,z],[x-.1,t,z],mul(p.trim,.54))
      trim.quad([x,t-.42,z+.01],[x+.063,t,z+.01],[x,t+.417,z+.01],[x-.063,t,z+.01],darkGold)
    }
    bronze.box(x,.51,.451,.476,.068,.079,darkGold)
    plate(trim,x,h-.47,.461,.444,.062,darkGold)
    if(high)for(const side of sides){
      const X=x+side*.631
      trim.quad([X-.126,.59,.401],[X+.126,.59,.401],[X+.126,h-.68,.401],[X-.126,h-.68,.401],ink)
      trim.tri([X-.126,h-.68,.401],[X+.126,h-.68,.401],[X,h-.467,.401],ink)
      plate(trim,X,.6,.412,.023,h-1.134,p.stone)
    }
  }
  sconce(g,f.at(-w*.313),kind!==1)
  memorial(g,f,h,kind)
  if(kind!==1)quartz(g,f.at(w*.31,0,.623),rng(.55,.91))
  ivy(g,f.at(rng(.173,.391)*w,h+.146),rng(1.2,2.61),rng(1.21,2.61))
  if(high)ivy(g,f.at(-rng(.192,.41)*w,h+.121),rng(.92,1.76),rng(.7,1.55))
  scatter(g,f,w*.436)
}

function arch(g,f){
  const {p,stone,trim,light,bronze,halo}=g
  g.put(f)
  const y=4.31,r=1.91
  stone.box(0,-.08,-.177,9,4.03,.78,p.dark)
  const night=mix(p.dark,p.cloth,.11)
  plate(trim,0,0,.24,2*r,y,night)
  for(let i=-5;i<=5;i++){
    const x=i*.336
    plate(trim,x,0,.248,.043,4.29-.107*Math.abs(i),ink)
  }
  for(const s of sides){
    for(const h of [.371,1.331,3.761]){
      plate(trim,s*.978,h,.274,1.72,.147,p.roof)
      plate(trim,s*.978,h+.112,.281,1.72,.028,darkGold)
      for(let j=1;j<5;j++)bronze.cyl(s*(.11+.391*j),h+.051,.296,.047,.045,.045,darkGold,5)
    }
    plate(trim,s*.053,0,.259,.067,4.46,gold)
  }
  wheel(g,0,2.6,.306,.882)
  glare(halo,0,2.63,.391,4.91,4.91,mul(p.magic,.27))
  for(const s of sides){
    fluted(g,f.at(s*2.237),.392,y,true,true)
    taper(g,f.at(s*2.237,y),.344,3.46,true)
    g.put(f)
    stone.box(s*3.585,0,0,1.89,5.66,.81,p.stone)
    stone.box(s*3.585,5.66,0,2.046,.23,.98,p.trim)
    stone.box(s*3.585,5.89,0,1.71,2.57,.78,p.dark,.04,.04)
    pennon(g,s*3.41,5.46,.668,1.22,3.71,s)
    trim.quad([0,y,.24],[r*s,y,.24],[r*s*.708,y+1.42,.24],[0,y+2.34,.24],night)
    for(const x of [1.04,1.53]){
      trim.box(x*s,0,.273,.041,y,.096,darkGold)
      trim.tri([x*s-.127,y,.334],[x*s+.127,y,.334],[x*s,y+.42,.334],gold)
    }
    sconce(g,f.at(s*3.05),true)
  }
  g.put(f)
  ogive(stone,0,y,r,2.43,.66,.481,1.25,p.stone,11)
  ogive(stone,0,y,r+.634,3.18,.143,.554,1.31,p.trim,11)
  ogive(bronze,0,y,r+.37,2.87,.067,.538,.09,gold,11)
  ogive(light,0,y,r+.108,2.56,.054,.497,0,mul(p.magic,1.89),11)
  wheel(g,0,y+1.85,.591,.758,true)
  bronze.cyl(0,y+2.646,0,.27,1.931,0,gold,6)
  glare(halo,0,y+1.85,.712,4.93,4.93,mul(p.magic,.28))
}

function pillar(g,f,h,spire){
  const {p,stone,bronze,trim,light,halo}=g
  g.put(f)
  const block=(m,y,r,H,R,c)=>m.cyl(0,y,0,r,H,R,c,8,TAU/16,0)
  block(stone,-.08,.575,.34,.575,p.stone)
  block(stone,.26,.575,.144,.49,p.trim)
  block(bronze,.404,.513,.069,.513,gold)
  block(stone,.473,.487,h-.817,.443,mix(p.stone,p.dark,.42))
  for(let i=0;i<4;i++){
    const side=f.at(0,0,0,i*TAU/4)
    trim.put(side);light.put(side)
    const y=h*.48
    const lower=[0,.622,.453],upper=[0,h-.431,.432]
    for(const s of sides){
      const tip=[s*.135,y,.445]
      trim.tri(lower,tip,upper,s>0?darkGold:mul(p.brass,.92))
      trim.tri([s*.121,y+.17,.446],[0,h-.594,.44],[s*.029,h-.891,.443],gold)
    }
    trim.quad([0,.95,.458],[.081,y,.461],[0,h-.703,.441],[-.081,y,.461],ink)
    light.quad([0,y-.449,.474],[.054,y,.475],[0,y+.445,.474],[-.054,y,.475],mul(p.magic,.95))
  }
  g.put(f)
  block(bronze,h-.344,.479,.063,.478,gold)
  block(stone,h-.281,.488,.189,.571,p.stone)
  stone.cyl(0,h-.092,0,.575,.092,.575,p.trim,8,TAU/16,1)
  if(!spire)return
  block(stone,h,.459,.231,.336,p.dark)
  block(light,h+.231,.307,.448,.266,mul(p.magic,1.29))
  block(bronze,h+.679,.362,.093,.376,darkGold)
  stone.cyl(0,h+.772,0,.433,.723,0,p.roof,8,TAU/16)
  trim.cyl(0,h+1.49,0,.061,.292,0,gold,5)
  for(const s of sides){
    trim.cyl(s*.213,h+.21,.215,.036,.47,.032,p.dark,4,0,0)
    trim.cyl(s*.213,h+.21,-.215,.036,.47,.032,p.dark,4,0,0)
    halo.put(f.at(0,0,0,s===1?0:TAU/4))
    glare(halo,0,h+.43,.028,2.79,2.46,mul(p.magic,.45))
  }
}

// Every closed edge has exactly one wall core. Adjacent, perpendicular runs
// share their end piers. Perimeter segments only need an inward elevation.
export function ramparts(g){
  const {rx,rz,p,seed,stone,bronze}=g
  const segments=[],piers=new Map()
  const rng=random((seed|0)^0x9741ba)
  function segment(f,w,outer=false,exit=false){
    const h=exit?5.66:rng(3.06,4.56),kind=Math.floor(rng(0,3))
    segments.push({f,w,outer,exit,h,kind})
    for(const s of sides){
      const [x,,z]=f.point(s*w*.5,0,0)
      // Snap a shared end post to the exterior face when a run terminates
      // perpendicularly against a perimeter wall or at an outer corner.
      const edge=(v,r)=>Math.abs(v)>r-.01?Math.sign(v)*(r+.194):v
      const foot=new Frame(edge(x,rx),0,edge(z,rz))
      const key=foot.o.map(v=>Math.round(v*10)).join(',')
      if(!piers.has(key)||piers.get(key).h<h)piers.set(key,{foot,h})
    }
    const turns=outer?[f]:[f,f.at(0,0,0,Math.PI)]
    for(const t of turns)g.lamps.push(t.point(exit?-3.05:-w*.313,1.78,.72))
    if(exit)g.lamps.push(f.point(3.05,1.78,.72))
  }
  for(const {x,z,hx,hz} of g.walls)segment(new Frame(x,0,z,hx<hz?TAU/4:0),hx<hz?10:9)
  for(const s of sides)for(let i=-2;i<=2;i++){
    segment(new Frame(s*(rx+.4),0,i*10,-s*TAU/4),10,true)
    segment(new Frame(i*9,0,s*(rz+.4),s>0?Math.PI:0),9,true,s<0&&i===0)
  }
  for(const [i,{f,w,outer,exit,h,kind}] of segments.entries()){
    if(exit){arch(g,f);continue}
    g.put(f)
    stone.box(0,-.04,0,w,h+.04,.76,p.roof)
    stone.box(0,-.04,0,w,.398,.957,p.dark,w,.828,false)
    stone.box(0,.358,0,w,.124,.954,p.stone)
    bronze.box(0,.482,0,w,.042,.861,darkGold)
    const crown=random((seed|0)^Math.imul(i+1,0xbec9e))
    for(let j=0;j<9;j++){
      const x=w*((j+.5)/9-.5),R=crown(.094,.251)
      stone.box(x,h-.093,0,w/9-.019,R,.938,mul(p.trim,crown(.42,.83)),w/9-.054,.874)
      if(crown()<.39)stone.box(x,h+R-.094,0,.73,crown(.16,.43),.716,p.stone,.56,.631)
    }
    g.rng=random((seed|0)^Math.imul(i+1,0x9913ac9))
    panel(g,f,w,h,kind)
    if(!outer)panel(g,f.at(0,0,0,Math.PI),w,h,(kind+1)%3)
  }
  for(const {foot,h} of piers.values()){
    pillar(g,foot,h+.291,rng()<.43)
  }
}
