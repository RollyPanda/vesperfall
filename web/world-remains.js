// The remains of an earlier sortie. Props share the ironwork and trim
// buffers, never register as loot, and leave sightlines ankle-clear.
import {color,Frame,mix,mul,origin,random,TAU} from './world-masonry.js'
import {cellCenter} from './maze.js'

const sides=[-1,1]
const iron=color('#2a2930'),char=color('#11121b'),wood=color('#562e20')
const rust=color('#72281d'),silver=color('#c2cbd9'),blade=color('#767b88')

export function relicSites(g){
  const rng=random((g.seed|0)^0x5122051)
  const sites=[]
  function add(kind,x,z,yaw){
    if(Math.abs(x)>g.rx-1.42||Math.abs(z)>g.rz-1.42)return
    if(sites.some(p=>Math.hypot(x-p.x,z-p.z)<2.43))return
    if(g.gates?.some(p=>Math.hypot(x-p.x,z-p.z)<3.31))return
    if(g.pillars?.some(p=>Math.hypot(x-p.x,z-p.z)<p.r+1.47))return
    if(g.walls?.some(p=>Math.abs(x-p.x)<p.hx+1.34&&Math.abs(z-p.z)<p.hz+1.34))return
    sites.push({kind,x,z,yaw})
  }
  if(g.maze){
    // Keep off water and away from seals, bridges and relic caches.
    for(const id of [22,21,13,19,5,8,1,15,4,7,24,0,9,11,18]){
      if(id===g.secret||g.seals?.includes(id))continue
      const {x,z}=cellCenter(id)
      add(['blade','shield','helm','pike'][sites.length%4],x+(rng()<.5?-2.13:2.13),z+rng(-2.1,2.1),rng(0,TAU))
    }
  }else{
    const sign=rng()<.5?1:-1
    add('blade',-3.13*sign,g.rz-5.96,sign*rng(.79,1.23))
    add('shield',3.64*sign,g.rz-6.48,-sign*rng(.62,1.09))
    const kinds=['helm','blade','pike','shield','helm','pike','blade','shield','helm','pike']
    for(let i=0;i<40&&kinds.length;i++){
      const x=(i%2?1:-1)*rng(g.rx*.62,g.rx-1.46)
      const z=rng(-g.rz+1.73,g.rz-1.61)
      const n=sites.length
      add(kinds[0],x,z,rng(0,TAU))
      if(sites.length>n)kinds.shift()
    }
  }
  return sites
}

function brokenBlade(g){
  const {bronze:b,trim,p}=g
  const brass=mix(p.brass,rust,.19)
  const rod=(z1,z2,r,R,c)=>b.shaft([0,.068,z1],[0,.068,z2],r,R,c,6)
  rod(.33,.899,.047,.056,wood)
  rod(.815,.92,.08,.106,brass)
  rod(.92,1.026,.106,0,blade)
  if(g.high)for(let i=0;i<4;i++)rod(.5+.078*i,.521+.078*i,.061,.054,iron)
  b.box(0,.035,.376,.244,.124,.143,brass,.112,.076)
  for(const s of sides){
    b.shaft([0,.074,.37],[.346*s,.071,.29],.075,.041,brass,5)
    b.shaft([.346*s,.071,.29],[.42*s,.071,.161],.058,0,blade,4)
    // The break goes diagonally through the fuller, the tip lies askew.
    const A=[0,.109,.34],B=[.099*s,.053,.33],C=[.072*s,.049,-.421+s*.079],D=[0,.092,-.36]
    b.quad(A,B,C,D,s>0?blade:silver)
    b.quad(B,[.123*s,.039,.33],[.092*s,.035,C[2]],C,[silver,silver,rust,blade])
    b.tri([-.026,.073,-.491],[.083*s-.028,.032,-.507+s*.08],[-.172,.038,-1.061],
      [blade,s<0?silver:blade,rust])
  }
  trim.tri([-.017,.113,.31],[.013,.113,.31],[0,.10,-.286],iron)
}

function shield(g){
  const {bronze:b,trim,p}=g
  const gilt=mix(p.brass,blade,.28)
  const corners=[[0,.76],[.38,.40],[.54,-.12],[.51,-.60],[0,-.51],[-.51,-.60],[-.54,-.12],[-.38,.40]]
  const rim=(y,r)=>corners.map(([x,z])=>[x*r,y,z*r])
  const top=rim(.116,.964),inner=rim(.112,.84)
  b.join(rim(.01,1),top,iron,blade)
  b.join(top,inner,gilt)
  b.join(inner,rim(.161,.47),mix(p.cloth,char,.71),iron)
  b.face(rim(.161,.47),iron)
  for(const s of sides){
    // Split heraldic wings beaten into a ridged steel face.
    b.quad([0,.185,.37],[.229*s,.172,.033],[.389*s,.148,-.373],[.147*s,.177,-.08],gilt)
    b.tri([0,.188,.316],[.329*s,.157,-.259],[.171*s,.175,-.004],iron)
  }
  b.cyl(0,.176,-.027,.172,.048,.146,blade,8)
  b.cyl(0,.224,-.027,.14,.067,0,gilt,8)
  if(g.high)for(const [x,y,z] of top)b.cyl(x*.93,y,z*.93,.03,.023,.019,silver,4)
  trim.tri([-.4,.156,-.173],[-.36,.161,-.241],[.27,.178,.494],char)
  trim.tri([-.12,.192,-.214],[-.059,.192,-.262],[.394,.149,.061],rust)
}

function helm(g){
  const {bronze:b,trim,p}=g
  b.cyl(0,.021,0,.226,.172,.204,iron,8,.393,0)
  b.cyl(0,.193,0,.204,.108,.147,blade,8,.393,0)
  b.cyl(0,.301,0,.147,.046,0,blade,8,.393)
  b.cyl(0,.192,0,.216,.034,.214,p.brass,8,.393,0)
  for(const s of sides){
    const V=[0,.04,.283],T=[0,.232,.244],K=[.205*s,.168,.105]
    b.quad(V,T,K,[.193*s,.036,.101],s>0?blade:mul(blade,.46))
    trim.quad([.009*s,.171,.25],[.168*s,.154,.14],[.168*s,.115,.155],[.009*s,.114,.273],char)
    b.tri([.045*s,.227,.229],[.006*s,.05,.295],[0,.227,.27],p.brass)
  }
  b.shaft([0,.224,.202],[0,.354,-.036],.033,.019,p.brass,4)
  b.shaft([0,.354,-.036],[0,.215,-.219],.019,.032,p.brass,4)
}

function pike(g){
  const {bronze:b,p}=g
  b.shaft([0,.054,-.648],[0,.054,.294],.046,.035,wood)
  b.shaft([-.053,.046,.38],[-.274,.05,1.08],.036,.04,wood)
  b.shaft([-.274,.05,1.08],[-.312,.05,1.19],.051,0,p.brass)
  b.shaft([0,.054,-.592],[0,.066,-.713],.067,.074,p.brass)
  for(const s of sides){
    b.quad([0,.069,-.53],[.164*s,.035,-.76],[0,.049,-1.237],[0,.11,-.734],s>0?blade:silver)
    b.tri([0,.084,-.636],[.106*s,.057,-.761],[0,.089,-.945],iron)
  }
}


// A crown of blackened iron. Its tallest lancets and loose chains are on
// the *outside* of the playable volume, above the existing balustrade.
function thorns(g){
  const {rz,rx,bronze:b,trim,p,high}=g
  const rng=random((g.seed|0)^0x379de)
  const n=Math.ceil(rz/2.69),step=rz/n
  const gilt=mix(p.brass,iron,.59),edge=mix(blade,p.brass,.13)
  for(const s of sides){
    g.put(new Frame(s*(rx+.567),0,0,-s*Math.PI*.5))
    for(let j=-n;j<=n;j++){
      const x=j*step
      if(!j||Math.abs(Math.abs(x)-.69*rz)<1)continue
      const h=rng(1.53,2.18)
      b.cyl(x,.965,0,.087,h-1,.046,iron,5,0,0)
      b.cyl(x,h-.17,0,.071,.105,.11,gilt,5)
      b.cyl(x,h-.065,0,.11,.415,0,blade,5)
      for(const d of sides){
        b.tri([x,h-.121,0],[x+d*.226,h+.174,0],[x+d*.133,h-.055,.012],iron)
        b.tri([x,h-.116,.021],[x+d*.215,h+.17,.021],[x+d*.063,h+.061,.068],edge)
      }
    }
    for(let j=-n;j<n;j++){
      const left=j*step,mid=left+step*.5
      if(Math.abs(mid)<step||Math.abs(Math.abs(mid)-.69*rz)<1.38)continue
      let prev
      for(let i=0;i<5;i++){
        const x=left+step*(i+1)/6
        // Occasionally buckle a picket, leaving a rusted stump.
        const snapped=rng()<.12
        const height=snapped?rng(.12,.26):.43+.33*Math.abs(i-2)*.5+rng(-.07,.07)
        const h=.719+height,u=x+rng(-.049,.049)
        b.shaft([x,.712,0],[u,h,0],.041,.029,iron,4)
        if(snapped){
          b.shaft([u,h-.056,0],[u-.104,h+.113,0],.043,0,rust,4)
          prev=null
          continue
        }
        const a=[u-.091,h,0],c=[u+.091,h,0],top=[u,h+.28,-.01]
        b.quad([u,h-.114,.017],a,top,[u,h+.036,.069],iron)
        b.quad([u,h-.114,.017],[u,h+.036,.069],top,c,edge)
        if(high){
          b.quad([u,h-.114,-.01],a,top,[u,h+.036,-.064],iron)
          b.quad([u,h-.114,-.01],[u,h+.036,-.064],top,c,edge)
        }
        if(prev){
          const y=.903
          b.quad([prev,y,0],[u,y,0],[u,y+.047,0],[prev,y+.047,0],iron)
          trim.tri([prev,y,.014],[prev,y+.4*height,.014],[u,y,.014],char)
        }
        prev=u
      }
      if(!high||Math.abs(j)%3===1)continue
      // Two views of a worn hanging chain, with alternating edge-on links.
      const links=Math.round(step/.128)
      for(let i=0;i<=links;i++){
        const t=i/links
        const x=left+step*t,y=1.279-1.57*t*(1-t)
        if(i%2)trim.loop(x,y,.138,.079,.032,iron,6)
        else b.quad([x-.083,y-.023,.136],[x+.082,y-.023,.136],[x+.087,y+.019,.136],[x-.086,y+.019,.136],gilt)
      }
    }
  }
}

export function aftermath(g){
  const sites=relicSites(g)
  const draw={blade:brokenBlade,pike,helm,shield}
  for(const site of sites){
    g.put(new Frame(site.x,0,site.z,site.yaw))
    draw[site.kind](g)
  }
  if(!g.maze&&!g.interior)thorns(g)
  g.put(origin)
  return sites
}
