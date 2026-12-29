// Weapons share the hero's skinned draw and take the same dye as the sash.
// The elbow and palm pose the grip. Draw weight flexes two independent limbs
// of a bow and pulls the middle of its string without CPU vertex rewrites.
import {paint,add,tint,TAU} from './actor-mesh.js'
import {quillon} from './actor-wardrobe.js'

const {sin,cos}=Math
const both=[-1,1]
const iron=paint(0x434347,.4,.73)
const silver=paint(0xb1c7ce,.28,.67)
const grip=paint(0x291c1a,.7,.08)
function wrap(w,p,a,b,r=.028,n=6){
  w.rod(p.wood,[0,a,0],[0,b,0],r,r*.92,8)
  for(let i=0;i<n;i++){
    const y=a+(b-a)*i/(n-1)
    const c=i===0||i===n-1?p.gold:i%2===0?grip:p.leather
    w.rod(c,[0,y-.018,0],[0,y+.018,0],r*1.18,r*1.22,6)
  }
}

// Gold sunburst relief is visible on the crest and the shield at play scale.
export function kite(w,p,tier){
  const joint=w.joint(w.current,'kite')
  const rim=[[0,.554],[.16,.438],[.335,.4],[.316,.105],[.261,-.141],
    [.174,-.358],[0,-.59],[-.174,-.358],[-.261,-.141],[-.316,.105],[-.335,.4],[-.16,.438]]
  const ring=(scale,offset)=>rim.map(([x,y])=>[x*scale,y*scale,offset-Math.abs(x)*.287*scale])
  const enamel=paint(0x273143,.35,.27)
  w.rings((i,j)=>[iron,p.gold,p.edge,p.gold,iron,j%2?enamel:tint(enamel,.73)][i],
    [ring(.84,.074),ring(1,.117),ring(.994,.158),ring(.927,.178),
     ring(.871,.156),ring(.838,.154),ring(.025,.227)])
  for(const [x,y,z] of ring(.947,.184))w.gem(p.bone,[x,y,z],.013,.021,.01)
  for(const s of both){
    w.sweep(p.gold,[[0,-.454,.187],[s*.126,-.28,.174],[s*.213,-.068,.144],[s*.265,.305,.122]],
      [.007,.02,.009,.022],[.012,.012,.013,.012])
    w.sweep(p.edge,[[s*.055,-.175,.204],[s*.156,.069,.191],[s*.128,.215,.186],[s*.032,.382,.192]],
      [.002,.016,.012,.001],[.01,.012,.012,.001])
    w.gem(p.gold,[s*.229,.241,.157],.043,.093,.017)
    w.gem(p.hot,[s*.229,.241,.169],.013,.055,.014)
  }
  const center=[0,.064,.233]
  const path=(a,r,z)=>[sin(a)*r,cos(a)*r+.064,z]
  for(let j=0;j<12;j++){
    const a=TAU*j/12
    const length=j===6?.54:j===0?.402:j%3===0?.267:.174
    const z=j%3===0?.184:.207
    w.sweep((i,k)=>k%2?p.gold:p.edge,[path(a,.029,.23),path(a,.102,.24),
      path(a,length*.83,z+.012),path(a,length,z)],
      [.014,.023,.013,.001],[.01,.015,.01,.001])
  }
  w.halo(p.gold,center,.116,.016,24)
  w.halo(tier>=3?p.hot:p.bone,center,.139,.006,24)
  w.gem(p.gold,center,.085,.114,.038)
  w.gem(p.hot,add(center,[0,0,.024]),.054,.086,.029)
  w.gem(p.eye,add(center,[0,0,.053]),.016,.045,.007)
  return joint
}

export function warhammer(w,p,weapon,tier){
  const mace=weapon===1,heavy=weapon===2
  const y=[.836,.881,1.031][weapon]
  const k=[1,.84,1.26][weapon]
  wrap(w,p,heavy?-.31:-.23,y-.143,heavy?.038:.032,9)
  w.gem(p.gold,[0,heavy?-.352:-.27,0],.053,.089,.052)
  w.loft(iron,[[y-.287,.048],[y-.218,.079],[y-.163,.057],[y-.1,.089]])
  w.band(p.gold,y-.232,.083,.079,.037)
  w.band(p.hot,y-.191,.068,.066,.014)
  if(mace){
    w.loft(p.gold,[[y-.185,.04],[y-.143,.099],[y+.04,.126],[y+.132,.084],[y+.191,.02]])
    w.loft(p.hot,[[y-.132,.071],[y-.034,.124],[y+.096,.119],[y+.129,.089]])
    for(let j=0;j<7;j++){
      const a=TAU*j/7
      const pt=(r,v)=>[r*sin(a),y+v,r*cos(a)]
      const path=[pt(.043,-.231),pt(.129,-.101),pt(.164,.041),pt(.158,.118),pt(.051,.157)]
      w.sweep((i,k)=>k===2?p.edge:p.plate,path,[.009,.025,.03,.024,.008],[.008,.055,.065,.055,.007],[sin(a),0,cos(a)])
      w.gem(p.edge,pt(.22,.072),.019,.047,.018)
    }
  }else{
    // Forged octagonal hammer ends, inlaid sunstones and grooved striking faces.
    for(const side of both){
      const end=(x,dy,dz)=>[x*k*side,y+dy*k,dz*k]
      const corners=[[-.68,1],[.68,1],[1,.75],[1,-.75],[.68,-1],[-.68,-1],[-1,-.75],[-1,.75]]
      const section=(x,h,d)=>corners.map(([u,v])=>end(x,u*h,v*d))
      w.rings((i,j)=>[p.plate,p.metal,iron,p.gold,p.hot,p.edge,p.gold,p.metal,iron][i],
        [section(.001,.185,.136),section(.099,.193,.143),section(.143,.17,.132),
         section(.222,.153,.123),section(.232,.183,.147),section(.246,.192,.151),
         section(.266,.19,.151),section(.286,.179,.143),section(.302,.156,.12),section(.315,.115,.09)])
      for(const s of both){
        w.gem(p.gold,end(.18,.123*s,0),.061*k,.072*k,.048*k)
        if(heavy)w.gem(p.gold,end(.146,0,.126*s),.049*k,.145*k,.026*k)
      }
      w.gem(p.gold,end(0,0,.153*side),.112*k,.203*k,.036*k)
      w.gem(iron,end(0,0,.18*side),.089*k,.168*k,.029*k)
      w.gem(tier>=2?p.hot:p.edge,end(0,0,.203*side),.064*k,.118*k,.025*k)
      w.gem(p.hot,end(0,0,.224*side),.026*k,.071*k,.016*k)
      if(tier>=3)w.gem(p.edge,end(.197,.163,0),.069*k,.104*k,.069*k)
    }
  }
  w.gem(p.gold,[0,y+.192*k,0],.081,.101,.062)
  w.gem(p.hot,[0,y+.233*k,0],.031,.069,.038)
  quillon(w,p,y-.202*k,k,-1)
  return {tip:[0,y+.263*k,0],hilt:[0,y-.206*k,0]}
}

export function knife(w,p,weapon,tier,s){
  wrap(w,p,-.133,.127,.024,4)
  w.gem(p.gold,[0,-.156,0],.031,.067,.042)
  w.gem(p.hot,[0,-.171,0],.018,.053,.031)
  const profile=[
    [[0,.116,.042],[0,.187,.092],[.018,.242,.063],[.041,.366,.069],[.052,.535,.046],[.015,.724,.001]],
    [[0,.116,.042],[0,.195,.074],[.086,.316,.078],[.106,.48,.091],[.034,.615,.044],[-.091,.657,.001]],
    [[0,.116,.032],[0,.183,.068],[.002,.323,.051],[.032,.62,.067],[.09,.811,.059],[.203,.979,.001]]
  ][weapon]
  const path=profile.map(([x,y])=>[x*s,y,0])
  const radii=profile.map(q=>q[2])
  w.sweep((i,j)=>j%2?iron:p.blade||silver,path,radii,[.018,.033,.024,.03,.018,.001])
  quillon(w,p,.143,.62)
  for(const k of both){
    // Recessed fuller, sharpened edge and split talon quillons.
    const center=profile.map(([x,y],i)=>[x*s,y,[.018,.03,.024,.025,.016,.001][i]*k])
    w.sweep(tier>=2?p.hot:p.slate,center,[.014,.022,.018,.017,.011,.001],[.009,.011,.01,.013,.009,.001])
    w.line(p.hot,profile.map(([x,y,r])=>[(x-r)*s,y,.003*k]),.004)
    w.sweep(p.metal,[[0,.123,0],[.089*k,.142,0],[.13*k,.213,0],[.118*k,.299,0]],
      [.019,.033,.013,.001],[.02,.025,.014,.001])
    w.gem(p.gold,[0,.155,.029*k],.068,.086,.027)
    w.gem(p.hot,[0,.153,.046*k],.033,.055,.015)
  }
  return {tip:path.at(-1),hilt:[0,.158,0]}
}

export function lance(w,p,weapon,tier){
  const trident=weapon===1,heavy=weapon===2
  const height=[2.31,2.22,2.41][weapon]
  const radius=heavy?.041:.029
  wrap(w,p,-.53,1.482,radius,12)
  for(const y of [-.5,.697,1.39,1.466])w.band(p.gold,y,radius*1.44,radius*1.44,.042)
  w.gem(p.gold,[0,-.576,0],.056,.11,.056)
  w.gem(p.hot,[0,-.53,0],.044,.049,.043)
  w.loft(iron,[[1.419,.042],[1.482,.074],[1.596,.054],[1.67,.087],[1.72,.049]])
  if(heavy){
    w.loft((i,j)=>i===1?p.gold:j%2?p.slate:p.metal,
      [[.597,.058],[.727,.112],[.786,.137],[.865,.083],[1.192,.047],[1.42,.039]])
    w.band(p.hot,.832,.108,.11,.018)
    for(let j=0;j<6;j++){
      const a=j*TAU/6
      w.rod(p.gold,[.11*sin(a),.784,.11*cos(a)],[.076*sin(a),.986,.076*cos(a)],.018,.003,5)
    }
  }
  w.band(p.hot,1.547,.073,.073,.022)
  w.band(p.gold,1.581,.074,.074,.031)
  const k=heavy?1.34:trident?.72:1
  const blade=[[0,1.593,0],[0,1.714,0],[0,1.817,0],[0,height-.168,0],[0,height,0]]
  w.sweep((i,j)=>j%2?p.metal:p.blade||silver,blade,[.039,.087*k,.115*k,.061*k,.001],[.027,.041,.047,.025,.001])
  quillon(w,p,1.511,.88,-1)
  for(const s of both){
    const route=trident?[[0,1.6,0],[.183*s,1.682,0],[.213*s,1.821,0],[.202*s,2.009,0],[.174*s,2.157,0]]:
      [[0,1.577,0],[.092*s,1.651,0],[.187*s,1.678,0],[.249*s,1.753,0],[.334*s,1.904,0]]
    w.sweep((i,j)=>j%2?p.plate:p.edge,route,[.031,.038,.042,.034,.001],[.021,.027,.029,.019,.001])
    w.line(p.hot,route,.006)
    if(!trident){
      for(let i=0;i<(tier>=2?3:2);i++){
        const x=.214-i*.041,y=1.653-i*.054
        w.sweep(i%2?p.gold:p.bone,[[0,y-.008,0],[s*x*.69,y,0],[x*s,y+.035,0],[s*(x+.084),y+.197-i*.035,0]],
          [.021,.025,.024,.001],[.015,.022,.02,.004])
      }
    }
    w.sweep(p.hot,blade.map(([x,y],i)=>[x,y,s*[.024,.04,.047,.024,.0][i]]),
      [.003,.02,.032,.013,.001],[.01,.01,.01,.008,.001])
    w.gem(p.gold,[0,1.66,.046*s],.066,.107,.026)
    w.gem(p.hot,[0,1.682,.064*s],.033,.066,.019)
  }
  return {tip:[0,height,0],hilt:[0,1.502,0]}
}

// The bow is carried in the left palm. The string is bound at its tips to
// the flexing limbs and at the middle to the draw-hand nock.
export function recurve(w,p,weapon,tier){
  const bow=w.joint(w.current,'bow')
  const k=[1,.836,1.13][weapon]
  const long=weapon===2
  const wood=p.blade?p.wood:paint(0x522f21,.64,.05)
  wrap(w,p,-.117,.124,.024,5)
  const start=[0,.065,-.215*k]
  const nock=w.joint(bow,'nock',start)
  w.joint(nock,'arrow')
  const length=.835
  w.rod(p.bone,[0,0,0],[0,0,length],.009,.008,5)
  w.rod(p.gold,[0,0,length-.057],[0,0,length],.021,.018)
  w.gem(p.hot,[0,0,length],.029,.029,.082)
  for(const s of both)w.sweep(p.cloak,[[0,0,.049],[0,s*.019,.094],[0,0,.173]],
    [.005,.013,.001],[.004,.005,.001],[1,0,0])
  for(const s of both){
    const limb=w.joint(bow,'bowLimb'+s)
    const shape=[[0,.078,.0],[0,.19,.015],[0,.361,-.045],[0,.542,-.166],[0,.721,-.304],[0,.813,-.298],[0,.91,-.172]]
      .map(([x,y,z])=>[x,s*y*k,z*k])
    w.sweep((i,j)=>j%3===0?wood:j===2?p.gold:p.plate,shape,
      [.033,.053,.039,.024,.017,.021,.002],[.029,.045,.039,.029,.025,.024,.001],[1,0,0],6)
    w.line(p.edge,shape.slice(1).map(([x,y,z])=>[x+.022,y,z]),.007)
    for(const sign of both){
      const fillet=shape.slice(0,-1).map(([x,y,z],i)=>[x+[.03,.05,.039,.025,.018,.019][i]*sign,y,z])
      w.line(tier>=2?p.hot:p.edge,fillet,.005)
    }
    const branch=[[0,.129*s,0],[0,.251*s*k,.089],[0,.368*s*k,.077],[0,.46*s*k,.028]]
    w.sweep((i,j)=>j%2?p.gold:p.metal,branch,[.034,.042,.026,.001],[.024,.028,.022,.001],[1,0,0])
    w.gem(p.gold,[0,.248*s*k,.018],.067,.078,.05)
    w.gem(p.hot,[0,.247*s*k,.032],.072,.043,.033)
    quillon(w,p,.249*s*k,.51*k,s)
    if(long||tier>=3){
      w.sweep(p.bone,[[0,.474*s*k,-.125],[0,.573*s*k,-.128],[0,.734*s*k,-.151]],
        [.031,.035,.001],[.022,.024,.001],[1,0,0])
      w.gem(p.hot,[0,.727*s*k,-.296*k],.028,.029,.062)
    }
    // A double ribbon remains visible edge-on and follows both the tip and nock.
    const end=shape[5]
    const string=(point,joint,offset)=>[...add(point,offset),joint,joint,0]
    for(const a of [[.004,0,0],[0,0,.004]]){
      const b=a.map(x=>-x)
      w.quad(p.edge,string(start,nock,a),string(end,limb,a),string(end,limb,b),string(start,nock,b))
    }
  }
  return {weaponBone:'nock',hilt:[0,0,.08],tip:[0,0,length+.082],bowRest:start[2]}
}
