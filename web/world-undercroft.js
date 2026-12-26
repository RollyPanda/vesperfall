// The Undercroft is a closed, nine-bay crypt. Each side chapel and vault
// is built from the same chamber dimensions as collision and camera bounds.
import {TAU,Frame,origin,random,color,mix,mul} from './world-masonry.js'
import {ogive,pennon,fluted} from './world-arcade.js'
import {gold,ink,lighting,quartz,votives} from './world-undercroft-light.js'
import {glasswork} from './world-undercroft-glass.js'
import {vaults,chains} from './world-undercroft-vault.js'
import {pavement} from './world-undercroft-floor.js'

const sides=[-1,1]

function pier(g,f,r){
  const {stone,bronze,trim,p,high}=g
  // The bases and tapers fit the obstacle radius, even where the four
  // smaller engaged shafts turn outwards below the branching stone ribs.
  fluted(g,f,r*.82,7.79,true,false)
  for(let i=0;i<8;i++){
    const a=f.at(0,0,0,i*TAU/8)
    g.put(a)
    const z=r*.57
    const R=r*(i%2?.071:.139)
    stone.cyl(0,.86,z,R,6.21,R*.94,i%2?p.trim:p.stone,6)
    bronze.cyl(0,.92,z,R*1.3,.19,R,gold,6)
    bronze.cyl(0,6.84,z,R,.22,R*1.54,gold,6)
    // Narrow bands of polished brass bind each of the engaged shafts.
    for(const y of [2.84,4.24,6.31]){
      bronze.cyl(0,y,z,R*1.13,.063,R*1.13,gold,6,0,0)
    }
    if(i%2===0){
      const point=(x,y,d)=>[x,y,z+d*r]
      for(const s of sides){
        const tip=point(0,5.98,.17),face=point(s*.189,4.97,.132)
        bronze.tri(point(0,4.3,.14),face,tip,mul(gold,s===1?.64:1.2))
        trim.tri(point(0,4.63,.178),point(s*.067,4.94,.179),point(0,5.61,.18),p.magic)
      }
      const center=point(0,2.07,.192)
      for(const s of sides){
        const side=point(s*.105,2.07,.138)
        bronze.tri(point(0,1.174,.161),side,center,mul(gold,.84))
        bronze.tri(point(0,2.786,.16),side,center,mul(gold,1.18))
        trim.tri(point(0,1.43,.194),point(s*.043,2.07,.197),point(0,2.372,.194),mul(p.magic,.66))
      }
      stone.box(0,.026,r*.746,r*.67,.356,r*.369,p.dark,r*.74,r*.48,false)
      bronze.box(0,.382,r*.746,r*.75,.061,r*.48,gold)
      votives(g,a.at(0,.443,r*.832),r*.58,high?5:4,.97)
    }else{
      quartz(g,a.at(0,.187,r*.736),.54)
    }
  }
}

// Staggered joints are painted onto the inner wall. Only mouldings and
// buttresses need full thickness, which keeps the masonry budget small.
function ashlar(g,width,depth,base=0,top=12.35){
  const {p,horizon,rng,trim}=g
  trim.quad([-width*.5,base,depth-.027],[width*.5,base,depth-.027],
    [width*.5,top,depth-.027],[-width*.5,top,depth-.027],ink)
  const rows=Math.ceil((top-base)/.71),cols=Math.ceil(width/1.58)
  const dh=(top-base)/rows,dw=width/cols
  for(let j=0;j<rows;j++){
    const y=base+j*dh+.015,b=y+dh-.027,split=j%2===0
    let l=-width*.5
    for(let i=0;i<cols+split;i++){
      const r=Math.min(width*.5,l+(split&&!i?.5:1)*dw)
      const c=mul(mix(p.stone,p.dark,rng(.13,.78)),rng(.68,1.1))
      horizon.quad([l+.014,y,depth],[r-.014,y,depth],[r-.014,b,depth],[l+.014,b,depth],c)
      l=r
    }
  }
}

function buttress(g,f){
  const {p,horizon,bronze,trim}=g
  g.put(f)
  horizon.box(0,-.2,.64,.83,12.44,1.58,p.dark)
  for(const s of sides){
    horizon.cyl(s*.237,.13,1.409,.179,7.3,.154,p.stone,6)
    bronze.cyl(s*.237,1.22,1.403,.193,.057,.193,p.brass,6)
  }
  for(const y of [.21,1.03,6.29,7.17]){
    horizon.box(0,y,.924,.99,.129,1.472,p.trim)
    trim.box(0,y+.129,1.647,.956,.038,.039,mul(gold,.45))
  }
  horizon.box(0,.006,1.41,.74,.914,.86,p.dark)
  horizon.box(0,.92,1.41,.74,.15,.86,p.stone,.92,1.08)
  votives(g,f.at(0,1.07,1.827),.68,6,1.27)
}

function chapel(g,f,width,type){
  const {horizon,p,bronze,trim,rng,high}=g
  const grand=type==='rose',recess=type==='tomb'
  g.put(f)
  ashlar(g,width,-.092)
  const base=grand?7.56:5.92,h=grand?3.9:3.43,R=width*.5-.49
  ogive(horizon,0,base,R,h,.46,1.28,1.337,p.stone,9)
  ogive(horizon,0,base,R+.3,h+.356,.146,1.418,1.38,p.trim,9)
  ogive(trim,0,base,R+.111,h+.131,.037,1.297,0,mul(gold,.69),9)
  ogive(trim,0,base,R-.016,h-.021,.08,1.36,0,ink,9)
  for(const sign of sides){
    horizon.box(sign*(R+.2),.15,.64,.4,base,1.28,p.stone)
    horizon.cyl(sign*(R-.046),.16,1.238,.143,base,.122,p.trim,6)
    bronze.cyl(sign*(R-.046),base-.23,1.238,.18,.16,.231,gold,6)
  }
  // Deeply recessed funerary niches break the long runs of windows.
  if(recess){
    const r=Math.min(R,2.34)
    ogive(horizon,0,4.06,r*.72,2.56,.34,.668,.77,p.dark)
    ogive(trim,0,4.06,r*.74,2.61,.057,.689,0,gold)
    for(const s of sides)horizon.cyl(s*r*.788,1.19,.46,.167,2.88,.159,p.trim,6)
    horizon.box(0,1.19,.81,r*1.46,.89,1.26,p.stone,r*1.56,1.39)
    horizon.box(0,2.08,.81,r*1.62,.223,1.43,p.trim,r*1.39,1.21)
    trim.box(0,1.87,1.51,r*1.55,.053,.03,mul(gold,.54))
    quartz(g,f.at(0,2.31,.94),1.61)
    g.put(f)
    for(const s of sides)bronze.shaft([s*r*.64,8.18,-.093],[s*r*.64,8.17,.87],.056,.09,p.brass,6)
    pennon(g,0,8.12,.82,r*1.01,4.1,rng(0,TAU))
  }else glasswork(g,width,grand)
  g.put(f)
  horizon.box(0,-.18,.884,width,1.17,1.9,p.dark)
  horizon.box(0,.99,.881,width,.206,1.91,p.stone,width,2.14)
  bronze.box(0,.828,1.824,width,.07,.062,mul(gold,.61))
  horizon.box(0,-.06,1.547,width,.317,1.161,p.stone,width,.982)
  if(grand){
    quartz(g,f.at(0,1.196,1.19),1.29)
    for(const s of sides)quartz(g,f.at(1.39*s,.257,1.85),.67)
  }
  for(const s of sides){
    const w=Math.min(1.042,R*.68)
    votives(g,f.at(s*R*.528,1.205,1.689),w,high?8:6,1.21)
    if(!recess&&!grand)quartz(g,f.at(s*R*.573,.257,1.83),rng(.53,.91))
  }
  if(width>4.5&&!grand)chains(g,f.at(0,0,1.573),width*.5,7.24,recess?2.63:1.67,recess?0:1)
  if(grand){
    // Paired chains hang below the oculus, clear of the main tracery.
    for(const s of sides)chains(g,f.at(s*width*.25,0,1.573),width*.25,5.91,.73,1)
  }
}

function passage(g,f){
  const {p,horizon,stone,bronze,trim,light}=g
  g.put(f)
  const h=5.42,r=1.815,rise=2.36
  // The stairs and second arch are behind the active portal plane. A blind
  // backing seals the sky at the top of each stair without occluding play.
  ashlar(g,5.1,-5.81)
  // Nested leaves behind the inactive portal make the ascending passage
  // read as a destination, even before the two route choices activate.
  const door=mix(p.cloth,ink,.76)
  horizon.box(0,2.249,-5.68,3.64,4.94,.2,door)
  ogive(horizon,0,5.86,1.38,1.93,.23,-5.339,.37,p.trim)
  ogive(trim,0,5.86,1.23,1.76,.053,-5.291,0,gold)
  for(const s of sides){
    horizon.box(s*1.49,2.21,-5.46,.21,3.68,.32,p.trim)
    trim.box(s*.087,2.315,-5.41,.056,4.63,.172,mul(gold,.5))
    for(const y of [2.88,5.371])bronze.box(s*.789,y,-5.43,1.31,.126,.14,gold)
  }
  for(const [r,k] of [[.558,.079],[.77,.022]])trim.loop(0,4.33,-5.281,r,k,mul(gold,.77),24)
  light.quad([0,3.91,-5.261],[.172,4.32,-5.261],[0,4.79,-5.261],[-.172,4.32,-5.261],mul(p.magic,.72))
  ashlar(g,4.7,.91,h+rise)
  for(let i=0;i<13;i++){
    const y=.191*i,z=2.18-i*.58
    stone.box(0,y-.424,z,4.39,.403,.593,mul(p.stone,.66))
    bronze.box(0,y-.111,z+.297,3.58,.031,.025,mul(gold,.71))
  }
  for(const s of sides){
    horizon.box(s*2.143,-.11,-1.94,.597,9.83,7.995,p.dark)
    fluted(g,f.at(s*2.191,0,1.836),.451,h,true,false)
    g.put(f)
    horizon.box(s*2.052,h,.386,.496,2.651,1.95,p.dark)
    g.put(f.at(s*1.841,0,-1.88,-s*Math.PI*.5))
    ashlar(g,7.82,.018,0,9.63)
    g.put(f)
    for(let i=0;i<5;i++){
      const y=1.035+i*.382,z=1.46-i*1.16
      horizon.box(s*1.88,y-.16,z,.456,.16,.5,p.trim)
      votives(g,f.at(s*1.76,y,z),.28,2,.89)
      g.put(f)
    }
  }
  for(const d of [2.239,-.69,-3.74]){
    const y=h+(2.239-d)*.25
    if(d<0)for(const s of sides){
      horizon.cyl(s*1.817,0,d-.312,.189,y,.155,p.stone,8)
      horizon.cyl(s*1.817,y-.345,d-.312,.189,.345,.276,p.trim,8)
      bronze.cyl(s*1.817,y-.396,d-.312,.217,.073,.217,p.brass,8)
    }
    ogive(horizon,0,y,r,rise,.538,d,.824,p.stone,10)
    ogive(horizon,0,y,r+.414,rise+.482,.146,d+.071,.893,p.trim,10)
    ogive(trim,0,y,r+.26,rise+.309,.052,d+.037,0,gold,10)
    ogive(light,0,y,r+.058,rise+.07,.047,d+.019,0,mul(p.magic,d>0?1.71:.62),10)
  }
  horizon.box(0,9.14,-2.37,4.72,.82,7.84,p.dark)
  bronze.cyl(0,7.72,2.33,0,.412,.34,gold,6)
  light.cyl(0,8.132,2.33,.34,.582,0,p.magic,6)
  for(const s of sides)quartz(g,f.at(s*1.29,2.298,-4.62),1.36)
}

function galleries(g){
  // Leave room for the extra southward boom travel on entry.
  const X=g.rx+2.56,Z=g.rz+2.9,back=Z+.64
  const north=new Frame(0,0,-Z),south=new Frame(0,0,back,Math.PI)
  for(const end of [north,south]){
    chapel(g,end,5.34,'rose')
    for(const s of sides){
      const e=7.35
      if(end===south)chapel(g,end.at(s*5,0,0),4.68,'tomb')
      chapel(g,end.at(s*(X+e)*.5,0,0),X-e,'glass')
      for(const x of [2.67,e,X])buttress(g,end.at(x*s,0,0))
    }
  }
  for(const gate of g.gates)passage(g,new Frame(gate.x,0,gate.z-2.9))
  for(const s of sides){
    const side=new Frame(s*X,0,0,-s*Math.PI*.5)
    const z=[-Z,-(Z+4)/2,-4,4,(back+4)/2,back]
    for(let i=0;i<z.length-1;i++){
      const width=z[i+1]-z[i],f=side.at((z[i]+z[i+1])*.5,0,0)
      chapel(g,f,width,i%2?'tomb':i===2?'rose':'glass')
      if(i)buttress(g,side.at(z[i],0,0))
    }
  }
}

export function undercroft(g,paint){
  const {p}=g
  p.stone=color('#515572');p.trim=color('#8589ad');p.dark=color('#25233d')
  p.cloth=color(['#8f153f','#0f6975','#af2e28','#592585'][g.biome]||'#8f153f')
  p.magic=mix(color('#54bdff'),p.magic,.37)
  p.haze=color('#343755');p.hemi=color('#53688d')
  lighting(g,paint)
  for(const [i,build] of [pavement,galleries,vaults].entries()){
    g.put(origin)
    g.rng=random((g.seed|0)^Math.imul(0x3a8d261f,i+1))
    build(g)
  }
  for(const {x,z,r} of g.pillars)pier(g,new Frame(x,0,z),r)
}
