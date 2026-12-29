// Mid-distance landmarks. The stair turns out of view beyond each exit.
// These are drawn into the existing scenery batches, well outside the arena.
import {Frame,origin,lerp,mix,mul,plus,random,TAU} from './world-masonry.js'
import {ogive} from './world-arcade.js'

const sides=[-1,1]

function bridge(g,gate,landing){
  const {p,horizon:m,trim,light,high}=g
  // The 13 step flight ends 7.19 m beyond the gate. Turn out early around
  // the axle supports, then meet the raised landing squarely.
  const [x,y,z]=landing.o
  const point=(u,t,h=0)=>[lerp(gate.x,x,1-(1-t)**3)+u*(1.88-.49*t),
    lerp(3.098,y,t)+h,lerp(gate.z-7.191,z+2.105,t)]
  for(let k=0;k<4;k++){
    const a=k/4,b=(k+1)/4
    m.quad(point(-1,a),point(1,a),point(1,b),point(-1,b),k%2?p.dark:p.stone)
    for(const s of sides){
      m.quad(point(s,a,-.61),point(s,a),point(s,b),point(s,b,-.61),p.dark)
      trim.quad(point(s,a,.02),point(s*.94,a,.02),point(s*.94,b,.02),point(s,b,.02),mul(p.brass,.68))
      if(!high&&k%2)continue
      const [X,Y,Z]=point(s*.96,a)
      m.box(X,Y-.24,Z,.24,1.07,.24,p.dark,.158,.158)
      light.cyl(X,Y+.83,Z,.095,.212,.071,mix(p.fire,p.brass,.63),5)
      m.cyl(X,Y+1.04,Z,.165,.29,0,p.roof,5)
    }
  }
}

// A bell inside a cut-through belfry. The back is open so distant rooftops
// shift independently as the player runs across the front of the gate.
function belfry(g,rng){
  const {horizon:m,p,trim,high}=g
  const height=4.2,span=1.59
  const patina=mix(p.brass,p.dark,.49)
  for(const s of sides){
    m.box(1.9*s,0,0,.74,height,1.05,p.stone,.62,.89,false)
    m.box(1.9*s,height-.24,0,.84,.24,1.09,p.trim)
    m.cyl(1.9*s,height,0,.49,rng(2.4,4.1),0,p.roof,5)
    m.shaft([s*2.46,.29,0],[s*1.88,2.13,0],.28,.21,p.stone,4)
    trim.box(s*1.89,.7,.55,.089,3.2,.051,patina)
  }
  ogive(m,0,height,span,2.11,.43,.46,.91,p.stone,6)
  ogive(trim,0,height,span,2.11,.071,.471,0,patina,6)
  m.box(0,4.04,0,3.46,.35,.41,p.roof)
  trim.box(0,4.21,.223,3.42,.071,.05,patina)
  m.cyl(0,6.41,0,.66,1.21,0,p.roof,5)
  m.cyl(0,3.27,0,.135,.82,.155,p.dark,6)
  m.cyl(0,3.09,0,.592,.332,.23,patina,8)
  m.cyl(0,2.08,0,.826,1.02,.593,patina,8)
  m.cyl(0,1.71,0,1.11,.39,.813,patina,8)
  trim.cyl(0,1.63,0,1.114,.083,1.1,p.brass,8,0,0)
  m.cyl(0,1.14,0,.192,.54,.152,p.dark,6)
  trim.cyl(0,1.09,0,.204,.15,.208,patina,6)
  if(high){
    trim.cyl(0,2.06,0,.87,.079,.839,p.brass,8,0,0)
    for(const s of sides){
      trim.shaft([s*.92,4.21,.26],[s*1.65,3.18,.37],.063,.086,patina,4)
      trim.box(s*1.89,1.14,.56,.196,.117,.064,p.brass)
    }
  }
}

// Two overflow basins. Let the animated curtains travel beyond the piers
// and fade into the lower city. The foundry uses the same flow for slag.
function spill(g,rng,y,r,h,hot){
  const {p,mist,trim,high}=g
  const hue=hot?mix(p.fire,p.brass,.22):mix(p.haze,p.magic,.55)
  const bands=high?9:5
  for(let i=0;i<bands;i++){
    const spread=hot?.122:.79,theta=rng(-spread,spread)
    const w=r*rng(.062,hot?.12:.23),x=r*Math.sin(theta),z=r*Math.cos(theta)
    const c=mul(hue,rng(.21,hot?.71:.48))
    const u=x*1.4,v=z*(hot?1.15:1.37)
    mist.quad([x-w,y,z],[x+w,y,z],[u+w,y-h,v],[u-w,y-h,v],
      [c,c,mul(c,.13),mul(c,.13)],[[x,0],[x+w,0],[x+w,3],[x,3]])
  }
  if(!hot)trim.cyl(0,y-.066,0,r,.086,r,mul(hue,1.06),12)
}
function cistern(g,rng){
  const {p,horizon:m,trim,high}=g
  const verdigris=mix(p.grass,p.stone,.7)
  m.cyl(0,0,0,.511,5.08,.34,p.stone,8)
  for(const [y,r] of [[4.85,1.51],[1.52,2.3]]){
    m.cyl(0,y-.83,0,.469,.71,r,p.stone,12)
    m.cyl(0,y-.144,0,r+.06,.132,r+.06,p.trim,12,0,0)
    for(let j=0;j<8;j++){
      const a=TAU*j/8,X=Math.cos(a),Z=Math.sin(a)
      trim.tri([r*X+.356*Z,y-.083,r*Z-.356*X],[r*X-.356*Z,y-.083,r*Z+.356*X],
        [1.19*r*X,y+.65,1.19*r*Z],verdigris)
      if(high){
        const length=rng(.25,1.64)
        trim.tri([X*r-.17*Z,y-.12,Z*r+.17*X],[X*r+.17*Z,y-.12,Z*r-.17*X],
          [X*r,y-length-.15,Z*r],mul(p.leaf,.51))
      }
    }
    spill(g,rng,y,r+.083,y>2?3.43:13,false)
  }
  m.cyl(0,4.88,0,.27,1.59,.19,p.stone,6)
  m.cyl(0,6.47,0,.55,1.56,0,p.roof,6)
}

function smelter(g,rng){
  const {p,horizon:m,trim,light,high}=g
  const metal=mix(p.brass,p.dark,.72),heat=plus(mul(p.fire,1.17),mul(p.brass,.26))
  for(const s of sides){
    const h=rng(5.74,9.67)
    m.cyl(1.63*s,0,-.87,.76,h,.443,p.roof,6)
    m.cyl(1.63*s,h-.48,-.87,.574,.62,.561,p.dark,6)
    light.cyl(1.63*s,h-.29,-.87,.588,.145,.59,heat,6,0,0)
    m.shaft([s*1.57,h-1.37,-.87],[s*.62,3.22,0],.167,.22,p.dark,5)
    if(high)trim.shaft([s*1.71,h-.48,-.48],[s*2.84,-1.91,.69],.031,.05,metal,4)
  }
  m.cyl(0,.66,0,.74,1.92,1.638,p.dark,10)
  m.cyl(0,2.58,0,1.638,1.81,.79,p.roof,10)
  for(let j=0;j<3;j++){
    const h=1.67+j*.89,r=1.676-Math.abs(j-1)*.42
    trim.cyl(0,h-.19,0,r,.29,r,metal,10,0,0)
    light.cyl(0,h,0,r+.089,.107,r+.086,heat,10,0,0)
  }
  for(const s of sides){
    m.box(.513*s,.52,1.01,.337,1.37,1.04,p.dark)
    trim.box(.513*s,1.77,1.01,.46,.24,1.18,metal)
    m.box(.445*s,.52,1.91,.21,.55,1.19,p.dark)
  }
  light.box(0,.83,1.94,.71,.109,1.13,heat)
  light.box(0,.88,1.445,.74,.931,.071,heat)
  spill(g,rng,.95,2.49,11,true)
}

function orrery(g,rng){
  const {p,horizon:m,trim,light,high}=g
  const brass=mix(p.brass,p.haze,.49),cold=mix(p.magic,p.haze,.69)
  const y=3.49
  for(const s of sides){
    m.shaft([s*1.06,0,0],[s*2.26,y,0],.362,.151,p.dark,6)
    trim.cyl(s*2.26,y-.27,0,.31,.51,.29,brass,6)
    m.cyl(s*2.26,y+.24,0,.22,rng(1.04,1.96),0,p.stone,5)
  }
  m.loop(0,y,0,2.07,.197,brass,28)
  trim.loop(0,y,0,1.62,.079,brass,24,.5,5.8)
  // Off-axis orbit, with an open crescent at the centre.
  let prev
  for(let i=0;i<=24;i++){
    const t=i*TAU/24,x=2.57*Math.cos(t),v=.56*Math.sin(t)
    const q=[x,y+x*.66+v,Math.sin(t)*1.72]
    if(i)trim.quad(prev,[prev[0],prev[1]+.106,prev[2]],[q[0],q[1]+.106,q[2]],q,brass)
    if(i===3||i===10||i===19)light.cyl(...q,.239,.321,.093,cold,5)
    prev=q
  }
  for(let i=0;i<13;i++){
    const a=1.62+i*.241,b=a+.241
    const limb=t=>[Math.cos(t)*.94,y+Math.sin(t),0]
    const inside=t=>[Math.cos(t)*.54,y+Math.sin(t),0]
    light.quad(limb(a),inside(a),inside(b),limb(b),cold)
  }
  if(high)for(let i=0;i<12;i++){
    const x=Math.cos(i*TAU/12),v=Math.sin(i*TAU/12)
    trim.tri([x*2-v*.09,y+v*2+x*.09,.02],[x*2+v*.09,y+v*2-x*.09,.02],[x*2.47,y+v*2.47,.03],brass)
  }
}

const draw=[belfry,cistern,smelter,orrery]
function pedestal(g){
  const {horizon:m,trim,light,p,biome}=g
  if(biome===3){
    m.cyl(0,-6.44,0,0,5.77,2.41,p.dark,8)
    trim.cyl(0,-1.46,0,2.14,.138,2.19,p.brass,8,0,0)
    for(const s of sides){
      m.cyl(1.79*s,-3.38,.79,0,2.84,.86,p.stone,6)
      trim.cyl(1.89*s,-3.96,1.21,0,2.59,.35,mix(p.magic,p.dark,.21),5)
      light.cyl(1.89*s,-2.51,1.21,.19,.121,.21,p.magic,5,0,0)
    }
    trim.loop(0,-2.42,1.79,.586,.088,p.brass,16)
    light.cyl(0,-3.77,1.823,0,1.71,.132,p.magic,6)
  }else{
    m.box(0,-25,0,4.11,24.42,3.77,p.dark,4.38,3.56,false)
    for(const s of sides){
      m.box(s*1.89,-14,1.81,.57,13.41,.71,p.stone,.412,.45,false)
      trim.box(s*1.89,-2.11,1.99,.59,.147,.24,mix(p.brass,p.dark,.69))
      m.shaft([s*1.81,-4.4,1.82],[s*1.19,-.54,1.89],.264,.337,p.trim,4)
    }
    ogive(m,0,-4.1,1.52,2.56,.313,2.01,.32,p.stone,4)
    ogive(trim,0,-4.1,1.52,2.56,.067,2.03,0,mix(p.brass,p.dark,.76),4)
    for(const x of [-.84,0,.84]){
      const c=mul(mix(p.fire,p.brass,.49),x?.27:.54)
      const y=x?-4.11:-3.31
      light.quad([x-.17,-7.12,1.889],[x+.17,-7.12,1.889],[x+.17,y,1.889],[x-.17,y,1.889],c)
      light.tri([x-.17,y,1.889],[x+.17,y,1.889],[x,y+.45,1.889],c)
    }
  }
  m.box(0,-.67,0,4.46,.44,3.82,p.stone,5.66,4.17,false)
  m.box(0,-.23,0,5.69,.23,4.21,p.trim,5.69,4.21,false)
  trim.box(0,-.27,2.1,5.68,.064,.073,mix(p.brass,p.dark,.34))
}
export function outskirts(g){
  const {seed,rx,rz,gates,biome}=g
  const rng=random(seed^0x6904afd)
  const sites=[]
  g.put(origin)
  for(const gate of gates){
    const landing=new Frame(gate.x+Math.sign(gate.x)*2.34,3.39,gate.z-16.68)
    bridge(g,gate,landing)
    sites.push(landing)
  }
  // Seen through the side galleries and when looking back at the entry.
  const sign=rng()<.5?1:-1
  for(const s of sides)sites.push(new Frame(s*(rx+13.14),rng(-.72,1.91),sign*s*.472*rz,-s*Math.PI/2))
  sites.push(new Frame(sign*rng(6.1,7.1),rng(1.1,3.61),rz+12.91,Math.PI))
  for(const [i,site] of sites.entries()){
    g.put(site)
    pedestal(g)
    const build=draw[biome]??belfry
    build(g,random(seed^Math.imul(i+1,0x5a30821)))
  }
  g.put(origin)
}
