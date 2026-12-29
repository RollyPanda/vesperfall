// A second skin for the same pose solvers used by the WebGL renderer.
// The rigid facets stay attached to animated bones. Only projection and
// rasterization are in screen space, including during a roll or a bow draw.
import {Object3D} from 'three'
import {humanMotion} from './actor-motion.js'
import {beastMotion} from './actor-beast.js'
import {heightMap} from './actor-outfit.js'
import {finish,gearKey} from './actor-wardrobe.js'

const {min,max,sin,cos,PI,hypot}=Math
const sides=[-1,1]
const sizes={hero:2.03,guard:1.98,hound:1.08,archer:1.98,maul:1.96,seer:2.312,duelist:1.89,abbot:2.222,widow:2.516,regent:2.181}
const steel=[0x6684a6,0xe4cdad,0x396152,0x4d425f,0x3470a0]
const gems=[0x6cffff,0xffda73,0x53ffac,0xff82ea,0x7ce5ff]
const robes=[0xb81932,0x343451,0x20625a,0x491d4d,0x224874]
const levels=24
const clamp=n=>min(255,max(0,Math.round(n)))
// Armor colors are drawn from the fixed class and cloak palettes. All
// copies of the same color share their CSS strings across a whole wave.
const ramps=new Map()
function ramp(color,ghost,shine){
  const key=color|(ghost?1<<24:0)|(shine?1<<25:0)
  if(ramps.has(key))return ramps.get(key)
  const r=color>>16,g=(color>>8)&255,b=color&255
  const values=[]
  for(let i=0;i<levels;i++){
    const k=(i-7)/11,light=shine?.95+max(0,k)*.25:.73+.59*k
    const spark=max(0,k-.63)**2*66
    const tone=ghost?[24+89*k,194+73*k,206+50*k]:[
      r*light+spark+4,g*light+spark+7,b*light+spark+16-k*19
    ]
    values.push('rgb('+tone.map(clamp).join(',')+')')
  }
  ramps.set(key,values)
  return values
}

function paint(kind,role,dye,ghost,rival,elite,tier){
  const hero=kind==='hero',boss=['widow','regent','abbot'].includes(kind)
  const bright=rival?0xed89ff:hero?gems[role]:elite?0xffba50:kind==='widow'||kind==='seer'?0xff4fc0:0xff5638
  const plate=rival?0x7835a5:hero?steel[role]:kind==='abbot'?0xbf9561:kind==='regent'?0x6c4c89:0x564e68
  const fabric=rival?0x51236f:hero?dye:kind==='widow'?0x922760:kind==='seer'?0x512a72:0x8a2134
  const c=(value,lit=false)=>ramp(value,ghost,lit)
  return {
    plate:c(plate),metal:c(hero?(role===1?0xf4e7c6:0xa1b7c6):0x908b98),
    cloth:c(hero?robes[role]:0x351a36),cloak:c(fabric),dark:c(0x232138),ink:c(0x0a0811),
    gold:c(elite||boss||hero?0xe5a74a:0xb98359),edge:c(0xffde96),wood:c(0x643925),
    hot:c(bright,true),eye:c(hero?0xfaffea:0xffbe65,true),
    blade:c(tier>=3||rival?bright:hero?0xcce7ed:0xcdc5bb,true),
    red:c(0xdb1b33,true)
  }
}

// Resolve only when the rig changes. Share the full renderer's small fixed
// palette, so cycling gear cannot allocate a new color ramp for every drop.
function dress(base,f,ghost){
  if(!f)return base
  const p={...base,finish:f}
  if(f.plate){
    p.plate=p.cloth=ramp(f.plate,ghost)
    p.metal=ramp(f.metal,ghost)
    p.blade=ramp(f.metal,ghost,true)
  }
  if(f.light)p.hot=ramp(f.light,ghost,true)
  p.gold=ramp(f.trim,ghost,f.rank>=9)
  p.edge=ramp(f.trim,ghost,true)
  return p
}

// Vertices are shared across neighboring faces and projected only once.
// Bake each local normal at construction time and move the light into
// the bone's basis for shading. No lighting vectors are allocated per tick.
function rig(){
  const b={},root=new Object3D(),vertices=[],polys=[],stack=[]
  function joint(parent,name,x=0,y=0,z=0){
    const node=b[name]=new Object3D()
    node.position.set(x,y,z)
    parent.add(node)
    return node
  }
  function point(node,[x,y,z]){
    const v={node,x,y,z,q:null}
    vertices.push(v)
    return v
  }
  function facet(tint,v,two=false,bias=0,width=0){
    if(two){
      polys.push({v,tint,two,bias,width,x:0,y:0,z:0,depth:0})
      return
    }
    const [a,h,k]=v
    const ux=h.x-a.x,uy=h.y-a.y,uz=h.z-a.z
    const vx=k.x-a.x,vy=k.y-a.y,vz=k.z-a.z
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
    const d=hypot(x,y,z)||1
    polys.push({v,tint,two,bias,width,x:x/d,y:y/d,z:z/d,depth:0})
  }
  // Double-sided, including strips whose endpoints belong to different bones.
  const sheet=(tint,v,bias=0)=>facet(tint,v,true,bias)
  function ribbon(node,tint,ps,bias=0){
    sheet(tint,ps.map(pt=>point(node,pt)),bias)
  }
  function filament(tint,v,width=1){
    facet(tint,v,true,.003,width)
  }
  // Rows are [height, x radius, z radius, x shift, z shift].
  function loft(node,tint,rows,n=4,rotation=PI/n){
    let last,shade
    for(let i=0;i<rows.length;i++){
      const [y,rx,rz=rx,x=0,z=0]=rows[i]
      const row=[]
      for(let j=0;j<n;j++){
        const t=j*(2*PI/n)+rotation
        row.push(point(node,[x+rx*sin(t),y,z+rz*cos(t)]))
      }
      shade=Array.isArray(tint[0])?tint[max(0,i-1)]:tint
      if(!last)facet(shade,row.slice().reverse())
      else for(let j=0;j<n;j++){
        const k=(j+1)%n
        facet(shade,[last[j],last[k],row[k],row[j]])
      }
      last=row
    }
    facet(shade,last)
  }
  // A tapered four-sided shaft in a joint's local space.
  function rod(node,tint,a,b,r,s=r){
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],d=hypot(x,y,z)
    const k=hypot(x,y),u=k>1e-6?[-y/k,x/k,0]:[1,0,0]
    const v=[-z*u[1]/d,z*u[0]/d,(x*u[1]-y*u[0])/d]
    const rim=(p,w)=>[u,v,u,v].map((axis,j)=>point(node,p.map((t,i)=>t+axis[i]*(j<2?w:-w))))
    const start=rim(a,r),end=rim(b,s)
    for(let j=0;j<4;j++){
      const k=(j+1)%4
      facet(tint,[start[j],start[k],end[k],end[j]])
    }
    if(s>.007)facet(tint,end)
    if(r>.007)facet(tint,start.reverse())
  }
  function render(ctx,project,flash){
    root.updateMatrixWorld(true)
    for(const name in b){
      const bone=b[name],m=bone.matrixWorld.elements
      const w=10/(hypot(m[0],m[1],m[2])||1)
      bone.lx=(-.46*m[0]+.81*m[1]-.32*m[2])*w
      bone.ly=(-.46*m[4]+.81*m[5]-.32*m[6])*w
      bone.lz=(-.46*m[8]+.81*m[9]-.32*m[10])*w
    }
    for(const v of vertices){
      const {x,y,z}=v,m=v.node.matrixWorld.elements
      v.q=project(m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14])
    }
    stack.length=0
    next:for(const f of polys){
      const {v}=f
      for(const p of v)if(p.q.behind)continue next
      const a=v[0].q,h=v[1].q
      if(!f.width){
        const k=v[2].q
        const area=(h.x-a.x)*(k.y-a.y)-(h.y-a.y)*(k.x-a.x)
        if(f.two?Math.abs(area)<.09:area>-.09)continue
      }
      let sum=0
      for(const p of v)sum+=p.q.depth
      f.depth=sum/v.length-f.bias
      stack.push(f)
    }
    stack.sort((a,b)=>b.depth-a.depth)
    ctx.save()
    ctx.lineJoin='round'
    for(const f of stack){
      const v=f.v,n=v[0].node
      const light=f.two?3:f.x*n.lx+f.y*n.ly+f.z*n.lz
      const color=f.tint[max(0,min(levels-1,Math.round(7+light+flash)))]
      ctx.beginPath()
      ctx.moveTo(v[0].q.x,v[0].q.y)
      for(let j=1;j<v.length;j++)ctx.lineTo(v[j].q.x,v[j].q.y)
      if(f.width){
        ctx.strokeStyle=color;ctx.lineWidth=f.width;ctx.stroke()
      }else{
        ctx.closePath()
        ctx.fillStyle=color;ctx.fill()
        // Seal seams along shared edges without an ink outline.
        ctx.lineWidth=.48;ctx.strokeStyle=color;ctx.stroke()
      }
    }
    ctx.restore()
  }
  return {b,root,joint,loft,rod,sheet,ribbon,point,filament,render}
}

function cloth(m,p,length,width){
  const {joint,b,point,sheet}=m
  let parent=b.body,last
  for(let i=0;i<4;i++){
    parent=joint(parent,'mantle'+i,0,i?-length/3:.485,i?-.096:-.214)
    const w=width*(.65+i*.14)
    const rim=[-1,-.55,0,.55,1].map((s,j)=>point(parent,[
      s*w,i===3?(j%2?.124:j===2?-.12:0):0,j%2?.018:-.041]))
    if(last)for(let j=0;j<4;j++)
      sheet(j%2?p.cloak:p.cloth,[last[j],last[j+1],rim[j+1],rim[j]])
    if(i===1){
      const center=point(parent,[0,0,-.058])
      for(const s of sides){
        const edge=point(parent,[w*s*.51,.048,-.051])
        sheet(p.gold,[point(parent,[0,.237,-.053]),edge,center],.068)
        sheet(p.edge,[center,edge,point(parent,[0,-.276,-.101])],.068)
      }
    }
    last=rim
  }
}

function helm(m,p,kind,role,elite,tier){
  const {b:{head:h},loft,rod,ribbon,joint}=m
  const hero=kind==='hero',king=kind==='regent',abbot=kind==='abbot'
  const hood=role===2||role===3||kind==='duelist'||kind==='archer'||kind==='seer'||kind==='widow'
  const rim=hood?p.cloth:p.plate
  loft(h,[p.dark,rim,rim],[
    [-.045,.151,.15],[.108,.207,.229,0,.023],[.259,.202,.193],
    [hood?.423:.331,hood?.023:.095,.073,0,hood?-.141:-.044]
  ],6,0)
  for(const s of sides){
    // Visor and a bright eye slit, readable even with the head turned.
    ribbon(h,p.ink,[[0,.075,.265],[.17*s,.115,.157],[.16*s,.193,.146],[0,.166,.251]],.04)
    ribbon(h,p.hot,[[0,.104,.271],[.154*s,.149,.174],[.059*s,.151,.24],[0,.137,.268]],.073)
    rod(h,p.gold,[0,.184,.254],[.189*s,.184,.078],.02,.029)
    if(!hood){
      rod(h,p.metal,[.158*s,.111,.041],[.233*s,.276,-.21],.075,.006)
      if(role===4)rod(h,p.edge,[.154*s,.153,.022],[.313*s,.308,-.298],.044,.004)
    }
    if(king||elite||kind==='maul'||role===1)
      rod(h,p.gold,[.146*s,.213,-.019],[s*(king?.305:.211),king?.568:.448,-.12],.073,.005)
    if(hood)
      rod(h,role===3?p.hot:p.gold,[.139*s,.095,.154],[0,.332,.191],.02,.014)
    const type=p.finish?.pattern
    if(type>=0){
      const [x,y,z]=[[.26,.49,-.11],[.068,.49,.06],[.365,.391,-.105],
        [.289,.353,.03],[.208,.46,.112],[.109,.424,.211]][type]
      rod(h,p.edge,[.141*s,.219,.116],[x*s,y,z],type===3?.1:.059,.004)
      if(type===2||type===4)rod(h,p.metal,[.134*s,.226,.112],[x*s*.79,y*.87,z+.073],.055,.004)
    }
  }
  if(king||abbot||hero&&tier>=3){
    loft(h,[p.gold,p.edge],[[.218,.234,.212],[.285,.217,.21],[.324,.238,.219]],6)
    rod(h,p.gold,[0,.257,.173],[0,abbot?.607:.505,.087],.108,.003)
    rod(h,p.hot,[0,.25,.223],[0,.399,.167],.047,.006)
  }else if(role===1||role===0&&hero){
    rod(h,p.gold,[0,.003,.205],[0,.337,.033],.037,.049)
    rod(h,p.edge,[0,.012,.23],[0,.198,.269],.019,.026)
  }
  if(role===4){
    const crest=joint(h,'plume',0,.299,-.047)
    rod(crest,p.gold,[0,-.049,.105],[0,.162,-.043],.068,.043)
    rod(crest,p.cloak,[0,.114,0],[0,.164,-.384],.085,.122)
    rod(crest,p.cloak,[0,.164,-.341],[0,-.202,-.644],.122,.004)
  }
}

function pendant(m,p,hips){
  if(!p.finish)return
  const {key}=p.finish
  const x=-.156,z=.212
  m.rod(hips,p.edge,[x,.079,.135],[x,-.036,z],.012)
  if(key==='t1'){
    for(const s of sides)m.rod(hips,p.hot,[x,-.025,z],[x+s*.049,-.151,z],.015)
    return
  }
  const bell=key==='s6'||key==='abbot'
  const profile=bell?[[-.157,.018],[-.122,.074],[-.027,.032]]:
    key==='t3'?[[-.167,.053],[-.093,.013],[-.018,.053]]:
    key==='t5'?[[-.198,.002],[-.066,.055],[-.021,.04]]:
    [[-.177,.005],[-.091,.081],[-.011,.013]]
  m.loft(hips,[p.hot,p.gold],profile.map(([y,r])=>[y,r,r*.64,x,z]),4,0)
  m.ribbon(hips,p.hot,[[x,-.049,z+.047],[x-.025,-.087,z+.047],
    [x,-.127,z+.047],[x+.025,-.087,z+.047]],.032)
}

function human(m,base,kind,role,weapon,tier,elite,ghost,gear){
  const {root,b,joint,loft,rod,ribbon,point,sheet}=m
  const dressing=slot=>dress(base,finish(gear?.[slot],slot,role),ghost)
  const p=dressing('chest'),feet=dressing('boots')
  const hero=kind==='hero',robe=kind==='widow'||kind==='seer',bow=role===2||kind==='archer'
  const twin=kind==='duelist'||role===3,large=kind==='regent'||kind==='abbot'||kind==='maul'||role===1
  const slim=robe||bow||twin,shoulder=large?.298:slim?.247:.271,width=large?.236:slim?.147:.196
  const hips=joint(root,'hips',0,.975)
  const body=joint(hips,'body',0,.082)
  joint(body,'head',0,.57)
  loft(hips,[p.dark,p.gold],[[-.155,.273,.176],[.01,.253,.194],[.09,.231,.176]],6)
  loft(body,[p.dark,p.plate,p.metal,p.gold],[
    [0,.221,.171],[.126,.246,.178],[.374,shoulder*1.31,.245],[.463,shoulder*1.24,.198],[.514,.169,.151]
  ],6,0)
  ribbon(body,p.gold,[[-.124,.398,.185],[0,.234,.24],[.124,.398,.185],[0,.467,.233]],.05)
  ribbon(body,p.hot,[[-.049,.372,.222],[0,.266,.255],[.049,.372,.222],[0,.435,.243]],.083)
  for(const s of sides){
    if(!robe){
      const thigh=joint(hips,'thigh'+s,s*.114),shin=joint(thigh,'shin'+s,0,-.455)
      const boot=joint(shin,'foot'+s,0,-.425)
      loft(thigh,[p.dark,p.plate],[[-.484,.104],[-.26,.152],[.042,.16]])
      loft(shin,[feet.dark,feet.metal,feet.gold,feet.plate],[
        [-.46,.104,.129],[-.339,.119],[-.13,.138],[-.092,.148],[.058,.129,.188,0,.041]
      ],4,0)
      loft(boot,feet.finish?[feet.dark,feet.plate]:feet.dark,
        [[-.092,.143,.235,0,.074],[.036,.13,.208,0,.044],[.099,.102,.13]])
      const type=feet.finish?.pattern
      if(type===0||type===4){
        const y=type===0?-.261:-.369
        rod(shin,feet.edge,[.071*s,y,-.025],[.117*s,y+.144,-.263],.045,.003)
      }else if(type>=0){
        const y=type===1?-.198:type===3?-.262:type===2?.057:-.046
        rod(shin,feet.hot,[0,-.111,.129],[.067*s,y,.187],.049,.006)
      }
    }
    const shoulderX=s*shoulder
    const plate=joint(body,'plate'+s,shoulderX,.434)
    const arm=joint(body,'arm'+s,shoulderX,.434)
    const elbow=joint(arm,'elbow'+s,0,-.327),hand=joint(elbow,'hand'+s,0,-.32)
    loft(arm,p.dark,[[-.369,.119],[.04,.145]])
    loft(elbow,[p.gold,p.plate,p.metal],[[-.321,.113],[-.27,.128],[-.089,.153],[.04,.116]])
    loft(hand,p.dark,[[-.081,.113],[.069,.124]])
    loft(plate,[p.gold,p.plate,p.metal],[
      [-.159,width*1.1,width,.057*s],[-.121,width*1.14,width*1.11,.057*s],
      [.056,width*1.05,width*1.13,.051*s],[.158,width*.53,width*.53,.006*s]
    ],5)
    if(large||elite||role===4)rod(plate,p.edge,[.069*s,.061,0],[.288*s,.275,-.19],.091,.004)
    if(hero&&tier>=2||elite)rod(plate,p.hot,[.192*s,-.095,0],[.154*s,.085,.023],.035,.015)
    const type=p.finish?.pattern
    if(type>=0){
      const rise=[-.119,-.201,.212,.295,-.159,.155][type]
      rod(plate,type===1?p.hot:p.metal,[.104*s,.035,.077],[.306*s,rise,-.053],.079,.005)
    }
  }
  if(robe){
    loft(hips,[p.gold,p.cloth,p.cloak,p.plate],[
      [-1.157,.437,.382],[-1.108,.44,.39],[-.61,.355,.263],[-.18,.28,.208],[.05,.222,.163]
    ],7)
    if(kind==='widow')for(const s of sides)for(let i=0;i<2;i++){
      const hinge=joint(body,'spindle'+s+':'+i,.154*s,.41-i*.1,-.147)
      const end=[s*(.49+i*.158),.71-i*.34,-.38]
      const claw=joint(hinge,'talon'+s+':'+i,...end)
      rod(hinge,p.metal,[0,0,0],end,.093,.038)
      rod(claw,p.hot,[0,0,0],[.381*s,-.503,-.087],.07,.003)
    }
  }
  if(twin){
    let parent=body,last
    for(let i=0;i<5;i++){
      parent=joint(parent,'ribbon'+i,.091,i?-.129:.474,i?-.18:-.176)
      const v=sides.map(s=>point(parent,[s*(i===4?.015:.069),s*.057,0]))
      if(last)sheet(p.cloak,[last[0],last[1],v[1],v[0]])
      last=v
    }
  }
  if(hero||!twin&&!bow&&kind!=='maul')cloth(m,p,slim?.94:large?1.26:hero?1.095:.876,slim?.237:large?.506:.356)
  if(!slim){
    const tab=joint(hips,'tabard',0,.066,.198)
    ribbon(tab,p.cloak,[[-.133,.019,0],[.133,.019,0],[.115,-.367,.026],[0,-.548,.046],[-.115,-.367,.026]],.038)
  }
  if(hero){
    pendant(m,dressing('charm'),hips)
    const flask=joint(b.hand1,'flask'),bottle=joint(hips,'bottle',.226,-.022,.086)
    for(const node of [flask,bottle])loft(node,[p.red,p.gold],[[-.091,.065],[.066,.078],[.127,.033]])
  }
  helm(m,dressing('helm'),kind,role,elite,tier)
  if(role===1)kite(m,p,joint(b.hand1,'kite'))
  const data={floating:robe}
  equipment(m,dressing('weapon'),kind,role,weapon,data)
  return humanMotion(b,{kind,role,weapon,ghost},data)
}

function kite(m,p,node){
  const {point,sheet}=m
  const rim=[[0,.45],[.348,.314],[.272,-.212],[0,-.65],[-.272,-.212],[-.348,.314]]
  const border=rim.map(([x,y])=>point(node,[x,y,.112]))
  const face=rim.map(([x,y])=>point(node,[x*.88,y*.88,.127]))
  const boss=point(node,[0,.052,.227])
  for(let i=0;i<6;i++){
    const j=(i+1)%6
    sheet(p.gold,[border[i],border[j],face[j],face[i]])
    sheet(i%2?p.dark:p.cloth,[face[i],face[j],boss])
    sheet(i%2?p.edge:p.gold,[boss,
      point(node,[rim[i][0]*.88,rim[i][1]*.88,.147]),
      point(node,[rim[i][0]*.13+rim[j][0]*.13,rim[i][1]*.13+rim[j][1]*.13,.208])],.048)
  }
  m.rod(node,p.hot,[0,-.08,.243],[0,.175,.234],.051,.025)
}

function bow(m,p,weapon,data){
  const {b,point,joint,rod,filament,loft}=m
  const bow=joint(b.hand1,'bow'),k=[1,.84,1.13][weapon]
  data.bowRest=-.215*k
  const nock=joint(bow,'nock',0,.065,data.bowRest)
  const arrow=joint(nock,'arrow')
  rod(arrow,p.edge,[0,0,0],[0,0,.818],.012)
  rod(arrow,p.hot,[0,0,.794],[0,0,.932],.045,.003)
  for(const s of sides){
    const limb=joint(bow,'bowLimb'+s)
    const a=[0,.297*s*k,0],q=[0,.755*s*k,-.302*k]
    rod(limb,p.gold,[0,0,0],a,.03,.051)
    rod(limb,p.wood,a,q,.055,.024)
    rod(limb,p.edge,q,[0,.918*s*k,-.188*k],.034,.005)
    filament(p.hot,[point(limb,q),point(nock,[0,0,0])],.93)
  }
  const quiver=joint(b.body,'quiver',-.074,.1,-.273)
  quiver.rotation.z=.44
  loft(quiver,[p.wood,p.gold],[[-.204,.114],[.4,.162],[.468,.172]],5)
  for(let j=-1;j<=1;j++){
    const h=.643+j*.083
    rod(quiver,p.edge,[j*.07,.43,0],[j*.092,h,0],.015)
    rod(quiver,p.cloak,[j*.092,h-.067,0],[j*.097,h+.085,0],.018,.048)
  }
}

function equipment(m,p,kind,role,w,data){
  const {b,rod,loft,joint,ribbon,filament,point}=m
  const h=b['hand-1'],off=b.hand1
  if(role===2){bow(m,p,w,data);return}
  if(kind==='guard'){
    const shield=joint(b.elbow1,'roundel',.142,-.144,0)
    shield.rotation.z=-PI/2
    loft(shield,[p.dark,p.plate,p.gold,p.metal,p.hot],[
      [-.045,.243],[0,.303],[.038,.325],[.078,.282],[.12,.115],[.149,.047]
    ],7)
  }
  if(kind==='archer'){
    rod(h,p.wood,[0,-.464,0],[0,.44,0],.071,.039)
    rod(h,p.hot,[0,-.28,.052],[0,.689,.052],.021,.019)
    for(const s of sides){
      const end=[s*.56,.029,.021]
      rod(h,p.metal,[0,.42,0],[s*.325,.262,.013],.063,.051)
      rod(h,p.gold,[s*.325,.262,.013],end,.051,.012)
      filament(p.hot,[point(h,end),point(h,[0,-.272,.076])])
    }
  }else if(kind==='seer'||kind==='widow'){
    rod(h,p.gold,[0,-.971,0],[0,.918,0],.047,.039)
    for(const s of sides)rod(h,p.edge,[0,.648,0],[s*.199,1.199,0],.056,.005)
    loft(h,p.hot,[[.808,.023],[1.021,.123],[1.207,.012]],5)
    loft(off,p.hot,[[.117,.036],[.26,.133],[.406,.023]],5)
  }else if(kind==='maul'||kind==='abbot'||role===1){
    const y=role===1?[.836,.881,1.031][w]:1.089
    rod(h,p.wood,[0,-.368,0],[0,y+.14,0],.052)
    if(kind==='abbot'||w===1){
      loft(h,[p.plate,p.gold,p.hot,p.edge],[
        [y-.304,.068],[y-.137,.191],[y+.024,.218],[y+.14,.168],[y+.345,.03]
      ],6)
      for(let i=0;i<5;i++){
        const angle=i*PI*.4,x=sin(angle)*.208,z=cos(angle)*.208
        rod(h,p.gold,[x,y-.154,z],[x*1.19,y+.278,z*1.19],.062,.01)
      }
    }else{
      const k=role===1&&w===0?.82:1.12
      rod(h,p.metal,[-.325*k,y,0],[.325*k,y,0],.246*k)
      for(const s of sides){
        rod(h,p.gold,[.219*s*k,y,0],[.309*s*k,y,0],.26*k)
        rod(h,p.dark,[.304*s*k,y,0],[.36*s*k,y,0],.218*k)
        rod(h,p.hot,[.189*s*k,y,0],[.22*s*k,y,0],.252*k)
      }
    }
  }else if(role===4||kind==='hero'&&w===1){
    const reach=role===4?[2.28,2.398,2.14][w]:1.86
    rod(h,p.wood,[0,-.921,0],[0,reach-.521,0],.04)
    rod(h,p.gold,[0,-.78,0],[0,-1.051,0],.063,.002)
    loft(h,[p.gold,p.metal,p.blade],[
      [reach-.748,.055],[reach-.567,.082],[reach-.423,w===2?.149:.107,.061],[reach,.006,.006,role===4?0:.18]
    ],4,0)
    if(role===4&&w===1)for(const s of sides)
      rod(h,p.blade,[0,reach-.711,0],[s*.214,reach-.15,0],.068,.007)
    ribbon(h,p.cloak,[[0,reach-.592,0],[0,reach-.727,0],[-.14,reach-.973,0],[-.35,reach-1.044,0]])
  }else{
    const twin=role===3||kind==='duelist',great=kind==='regent'||w===2
    const length=twin?[.731,.661,.989][w]:great?1.638:1.216
    const wide=twin?.077:great?.132:.094
    for(const s of twin?sides:[-1]){
      const hand=b['hand'+s],tip=twin?[.016,-.105,.21][w]*s:0
      rod(hand,p.wood,[0,great?-.361:-.196,0],[0,.156,0],.038)
      rod(hand,p.gold,[-wide*2.63,.144,0],[wide*2.63,.144,0],.053)
      loft(hand,[p.gold,p.metal,p.blade],[
        [.113,wide*.633,.036],[.218,wide*1.286,.051],
        [length*.771,wide,.037,twin?.069*s:0],[length,.007,.005,tip]
      ],4,0)
      for(const side of sides)
        ribbon(hand,p.hot,[[0,.191,.054*side],[-.021,.306,.055*side],
          [twin?.057*s:0,length*.715,.041*side],[.021,.306,.055*side]],.065)
    }
  }
}

function hound(m,p){
  const {joint,rod,loft,root,ribbon}=m
  const hips=joint(root,'hips',0,.607)
  rod(hips,p.dark,[0,0,-.499],[0,.035,.439],.225,.332)
  for(let i=0;i<4;i++){
    const z=.363-i*.174
    rod(hips,i%2?p.plate:p.metal,[0,.15,z],[0,.426-i*.042,z-.205],.125,.008)
    rod(hips,p.hot,[0,.28,z-.072],[0,.443-i*.042,z-.202],.026,.005)
  }
  const head=joint(hips,'head',0,.145,.526),jaw=joint(head,'jaw',0,-.116,.068)
  rod(head,p.plate,[0,.009,-.171],[0,-.056,.292],.236,.134)
  rod(jaw,p.metal,[0,0,0],[0,-.068,.264],.147,.073)
  for(const s of sides){
    rod(head,p.plate,[s*.112,.064,.018],[s*.219,.289,-.112],.089,.008)
    rod(head,p.eye,[s*.14,.094,.106],[s*.044,.015,.255],.033,.027)
    rod(head,p.edge,[s*.065,-.069,.262],[s*.092,-.29,.319],.031,.005)
    ribbon(head,p.hot,[[.151*s,-.021,.137],[.097*s,-.141,.342],[.049*s,-.196,.309]])
    for(const front of sides){
      const tag=front+':'+s
      const leg=joint(hips,'haunch'+tag,s*(front>0?.177:.159),-.002,.326*front)
      const hock=joint(leg,'hock'+tag,0,-.281)
      const paw=joint(hock,'paw'+tag,0,-.302)
      loft(leg,[p.plate,p.metal],[[-.293,.101],[-.078,.166],[.101,.15]])
      loft(hock,[p.gold,p.dark],[[-.323,.082],[-.244,.094],[.018,.116]])
      loft(paw,p.plate,[[-.057,.103,.168,0,.039],[.054,.086,.116]])
    }
  }
  let tail=hips
  for(let i=0;i<4;i++){
    tail=joint(tail,'tail'+i,0,i?0:.093,i?-.176:-.406)
    rod(tail,i===3?p.hot:p.plate,[0,0,0],[0,0,-.221],.089-i*.012,i===3?.003:.073-i*.012)
  }
  return beastMotion(m.b)
}

function make(kind,role,weapon,dye,tier,ghost,rival,elite,gear){
  const m=rig(),p=paint(kind,role,dye,ghost,rival,elite,tier)
  const motion=kind==='hound'?hound(m,p):human(m,p,kind,role,weapon,tier,elite,ghost,gear)
  const height=heightMap[kind]*(elite&&kind!=='hero'?1.072:1)
  m.root.scale.setScalar(height/sizes[kind])
  return {...m,height,motion}
}

export function createLowActors(){
  const actors=new Map()
  return {
    actors,
    clear(){actors.clear()},
    draw(ctx,b,look,project,time){
      const ghost=b.id===99,rival=b.kind==='revenant'
      const kind=ghost||rival||b.id===0?'hero':b.kind==='dummy'?'guard':b.kind
      if(!Object.hasOwn(sizes,kind))return
      const role=kind==='hero'?look?.role??0:0
      const w=kind==='hero'?look?.weapon??0:0
      const tier=look?.tier??0
      const dye=typeof look?.dye==='string'?parseInt(look.dye.slice(1),16):look?.dye??0xb81932
      const gear=kind==='hero'&&!rival?look?.gear:null
      const key=[kind,role,w,tier,dye,ghost,rival,b.elite,gearKey(gear)].join('/')
      let actor=actors.get(b.id)
      if(actor?.key!==key){
        actor=make(kind,role,w,dye,tier,ghost,rival,b.elite,gear)
        actor.key=key
        actors.set(b.id,actor)
      }
      const dt=min(.125,max(0,time-(actor.time??time)))
      actor.time=time
      actor.root.position.set(b.x,b.y||0,b.z)
      actor.root.rotation.y=Math.atan2(b.dx,b.dz)
      actor.motion({...b,time},dt)
      const flash=(b.hit||0)*14+(b.action==='windup'?b.phase*3:b.enraged?1.3:0)
      if(ghost){ctx.save();ctx.globalAlpha*=.69}
      actor.render(ctx,project,flash)
      if(ghost)ctx.restore()
    }
  }
}
