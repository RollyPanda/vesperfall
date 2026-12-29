import {paint,tint,add,TAU} from './actor-mesh.js'
import {quillon} from './actor-wardrobe.js'

// Local +Y runs up the grip into the blade. The hand pivot is the grip center.
const BOTH=[-1,1]
function shaft(w,p,y0,y1,r,wraps=4){
  w.rod(p.wood,[0,y0,0],[0,y1,0],r,r,8)
  for(let j=0;j<wraps;j++){
    const y=y0+(y1-y0)*(j+.5)/wraps
    w.rod(j===0||j===wraps-1?p.gold:p.leather,[0,y-.019,0],[0,y+.019,0],r*1.22,r*1.14,7)
  }
  w.band(p.gold,y0,r*1.55,r*1.55,.04)
  w.band(p.gold,y1,r*1.55,r*1.55,.04)
}
function wingGuard(w,p,x,y,s,k=1){
  const a=x*s
  const path=[[0,y+.012,0],[a*.36,y+.038,0],[a*.77,y+.092*k,0],[a,y+.202*k,0]]
  const shape=[.04,.047,.036,.001]
  w.sweep((i,j)=>j===0||j===2?p.gold:p.edge,path,shape,[.037,.03,.024,.001])
  const second=path.map(([x,y,z],i)=>[x*.77,y-(i===3?.112:.05)*k,z])
  w.sweep(p.gold,second,[.036,.03,.015,.001],[.028,.023,.014,.001])
  w.gem(p.hot,[a*.51,y+.044*k,0],.024,.035,.033)
}

function sword(w,p,variant,hero,tier){
  const massive=variant===2,royal=variant===3,cleaver=variant===4
  const base=massive||royal?.255:.175
  const length=royal?1.94:massive?1.72:cleaver?1.26:1.35
  const width=royal?.139:massive?.135:cleaver?.086:.069
  const span=length-base
  const grip=massive||royal?-.37:-.205
  shaft(w,p,grip,base,.026,7)
  w.gem(p.gold,[0,grip-.058,0],.056,.081,.048)
  if(hero||royal)w.gem(p.hot,[0,grip-.056,0],.026,.042,.066)
  const spine=[0,.125,.20,.255,.81,1]
  const widths=(cleaver?[.68,1,.9,1.12,1.06,.001]:massive?[.58,1,.8,.96,.95,.001]:royal?[.92,1,.68,.89,.9,.001]:[.81,.975,.84,1,.72,.001]).map(x=>x*width)
  const zs=[.022,.032,.025,.029,.022,.001]
  const at=i=>base+span*spine[i]
  const curve=cleaver?[0,0,0,.002,.032,.10]:[0,0,0,0,0,0]
  const blade=spine.map((_,i)=>[curve[i],at(i),0])
  const steel=p.blade||(hero?paint(0xabdfed,.21,.62):paint(0x8794a4,.37,.55))
  const inner=hero&&!p.blade?paint(0x467698,.37,.55):p.plate
  const shade=tint(inner,.62)
  const shine=p.blade?tint(p.hot,.59):hero?paint(0x70f8f7,.2,.21,.63+tier*.08):p.edge
  const edge=hero||royal?p.hot:p.gold
  for(const s of BOTH){
    // Diamond cross section, bright bevel, dark central fuller.
    const points=[[],[],[],[],[]]
    for(let i=0;i<spine.length;i++){
      const z=zs[i]*s*.90, x=curve[i], y=at(i),rw=widths[i]
      points[0].push([x-rw,y,0])
      points[1].push([x-rw*.69,y,z*.55])
      points[2].push([x,y,z])
      points[3].push([x+rw*.69,y,z*.55])
      points[4].push([x+rw,y,0])
    }
    w.rings((j,i)=>j===0||j===3?shine:(j===1?inner:steel),points,false,false)
    if(!cleaver){
      const strip=blade.map(([x,y,z],i)=>[x,y,(zs[i]*.9+.001)*s])
      w.sweep(hero?edge:tint(p.hot,.52),strip,[.006,.011,.005,.009,.008,.0001],[.004,.004,.004,.004,.004,.0001])
      for(let i=0;i<(hero?4:2);i++){
        const y=at(3)+.04+i*.078,z=s*.027
        w.gem(i===0||i===3?p.gold:edge,[0,y,z],.016,.036,.007)
      }
    }
  }
  for(const s of BOTH){
    wingGuard(w,p,massive?.295:royal?.33:.238,base,s,cleaver?.4:1)
    if((hero&&tier>=2)||royal){
      const q=royal?.198:.145
      w.sweep(p.edge,[[q*s,base+.03,0],[q*s*.91,base+.206,0],[q*s*.45,base+.29,0],[q*s*.65,base+.392,0]],
        [.024,.028,.016,.001],[.02,.024,.01,.001])
      if(royal||tier>=4)w.gem(edge,[q*s*.7,base+.446,0],.015,.048,.017)
    }
    // Raised central clasp.
    w.gem(p.gold,[0,base+.051,.031*s],width*1.19,.127,.034)
    w.gem(shade,[0,base+.052,.052*s],width*.8,.095,.026)
    w.gem(p.hot,[0,base+.052,.069*s],width*.52,.061,.025)
  }
  quillon(w,p,base+.122,massive?1.25:1)
  return {hilt:[0,base+.10,0],tip:[curve.at(-1),length,0],grip}
}

function glaive(w,p,tier){
  shaft(w,p,-.80,.945,.027,14)
  w.rod(p.gold,[0,-.82,0],[0,-1.025,0],.045,.001,6)
  w.band(p.hot,-.753,.034,.034)
  w.loft(p.gold,[[.90,.04],[.98,.056],[1.03,.039],[1.07,.085],[1.13,.05]])
  w.band(p.hot,1.02,.052,.052,.022)
  const spine=[[0,1.06,0],[-.026,1.26,0],[-.005,1.50,0],[.054,1.69,0],[.19,1.864,0]]
  const steel=p.blade||paint(0x91cad8,.28,.52)
  w.sweep((i,j)=>(j===0||j===2)?p.plate:steel,spine,[.036,.086,.118,.083,.001],[.026,.046,.039,.023,.001])
  w.sweep(p.hot,[[-.035,1.075,0],[-.11,1.25,0],[-.113,1.548,0],[-.024,1.741,0],[.194,1.87,0]],
    [.008,.012,.012,.013,.001],[.008,.011,.011,.010,.001])
  for(const s of BOTH){
    w.sweep(p.gold,[[.007,1.09,0],[.128*s,1.172,0],[.18*s,1.314,0],[.161*s,1.46,0]],
      [.044,.035,.024,.001],[.025,.024,.021,.001])
    w.gem(p.gold,[0,1.15,.035*s],.066,.144,.021)
    w.gem(p.hot,[0,1.16,.05*s],.043,.089,.018)
    if(tier>=2)w.gem(p.hot,[.21*s,1.36,0],.015,.086,.015)
    if(tier>=4)w.gem(p.edge,[.233*s,1.414,0],.018,.066,.018)
  }
  quillon(w,p,1.008,.84)
  return {tip:[.19,1.87,0],hilt:[0,.82,0],grip:-.80}
}
function hammer(w,p,abbot){
  shaft(w,p,-.44,.92,.041,9)
  w.gem(p.gold,[0,-.484,0],.076,.105,.074)
  w.gem(p.hot,[0,-.48,0],.037,.082,.086)
  const n=8
  // A ribbed hanging censer, with an open glowing core between the cage flanges.
  if(abbot){
    w.loft(p.metal,[[.78,.058],[.83,.138],[.90,.182],[1.12,.111],[1.26,.116],[1.45,.014]],8)
    w.loft(p.hot,[[.89,.154],[1.05,.177],[1.18,.133],[1.34,.078]],8)
    w.band(p.edge,.90,.19,.19,.088)
    for(let i=0;i<n;i++){
      const t=i*TAU/n,pt=(r,y)=>[r*Math.sin(t),y,r*Math.cos(t)]
      w.sweep((j,k)=>k===1||k===2?p.gold:p.edge,
        [pt(.075,.743),pt(.20,.91),pt(.274,1.115),pt(.12,1.35),pt(.15,1.49)],
        [.016,.053,.055,.034,.001],[.016,.047,.063,.045,.001],[Math.sin(t),0,Math.cos(t)])
      w.gem(p.hot,pt(.294,1.124),.02,.05,.02)
    }
    w.band(p.gold,1.30,.144,.144,.065)
    w.gem(p.edge,[0,1.424,0],.081,.227,.081)
    return {tip:[0,1.62,0],hilt:[0,.72,0],grip:-.44}
  }
  const y=1.12
  w.loft(p.plate,[[.842,.16,.141],[.921,.21,.187],[1.30,.218,.16],[1.36,.17,.145]])
  for(const t of [.865,.928,1.27,1.34])w.band(p.gold,t,.222,.176,.038)
  for(const s of BOTH){
    const pt=x=>[x*s,y,0]
    w.rod(p.metal,pt(.03),pt(.34),.23,.236,n)
    w.rod(p.hot,pt(.33),pt(.362),.22,.22,n)
    w.rod(p.leather,pt(.36),pt(.405),.245,.215,n)
    w.rod(p.edge,pt(.198),pt(.226),.25,.25,n)
    w.rod(p.gold,pt(.38),pt(.414),.241,.222,n)
    w.gem(p.plate,[0,y,.208*s],.169,.203,.046)
    w.gem(p.edge,[0,y,.235*s],.124,.16,.044)
    w.gem(p.hot,[0,y,.262*s],.077,.105,.033)
  }
  w.gem(p.gold,[0,1.329,0],.086,.142,.076)
  return {tip:[0,1.43,0],hilt:[0,.73,0],grip:-.44}
}
function hook(w,p,side){
  shaft(w,p,-.183,.17,.027,4)
  w.gem(p.gold,[0,-.202,0],.041,.081,.041)
  const pts=[[0,.149,0],[-.03*side,.316,0],[-.146*side,.572,0],[-.139*side,.75,0],[-.035*side,.905,0],[.168*side,1.028,0]]
  w.sweep((i,j)=>j%2?p.plate:p.edge,pts,[.052,.074,.067,.102,.093,.001],[.019,.034,.039,.041,.035,.001])
  const z=[0,.067,.072,.096,.095,0]
  w.sweep(p.hot,pts.map(([x,y],i)=>[x+side*z[i],y,.001]),[.003,.01,.012,.012,.012,.001],[.009,.013,.013,.016,.01,.001])
  wingGuard(w,p,.14,.162,side,.4)
  w.gem(p.gold,[0,.187,0],.075,.128,.042)
  w.gem(p.hot,[0,.189,0],.038,.083,.052)
  return {tip:[.168*side,1.028,0],hilt:[0,.22,0],grip:-.18}
}
function staff(w,p,widow){
  shaft(w,p,-.91,.761,.027,5)
  w.rod(p.gold,[0,-.87,0],[0,-1.1,0],.044,.001)
  w.loft(p.gold,[[.68,.034],[.74,.069],[.79,.044],[.877,.08]])
  w.band(p.hot,.77,.071,.071,.026)
  for(const s of BOTH){
    w.sweep(p.edge,[[0,.80,0],[s*.137,.912,0],[s*.207,1.13,0],[s*.151,1.278,0],[s*.064,1.457,0]],
      [.036,.024,.029,.022,.0001],[.022,.042,.033,.015,.0001])
    w.sweep(p.gold,[[s*.092,.89,0],[s*.207,.918,0],[s*.353,1.156,0]],
      [.015,.046,.0001],[.022,.021,.0001])
    w.gem(p.hot,[s*.21,1.13,0],.034,.067,.036)
  }
  w.halo(p.gold,[0,1.108,0],.135,.014,18)
  w.halo(p.hot,[0,1.108,0],.169,.009,18,0,TAU,.46)
  w.gem(p.hot,[0,1.108,0],.064,.11,.059)
  if(widow){
    for(const s of BOTH)w.sweep(p.metal,[[0,.821,0],[.158*s,.753,0],[.355*s,.61,0],[.514*s,.39,0]],
      [.01,.046,.033,.001],[.011,.032,.024,.001])
  }
  return {tip:[0,1.108,0],hilt:[0,.82,0],grip:-.91}
}
function crossbow(w,p){
  // Mounted along +Y, wings spread along +/-X, bolt and stock on the +Z side.
  shaft(w,p,-.414,.511,.044,5)
  w.sweep(p.wood,[[0,-.48,-.125],[0,-.34,-.076],[0,-.14,0],[0,.40,0]],
    [.064,.063,.046,.041],[.103,.105,.063,.048])
  for(const s of BOTH){
    const end=[.549*s,.041,.028]
    w.sweep(p.metal,[[0,.39,0],[.19*s,.35,0],[.339*s,.255,.01],[.484*s,.071,.026],end],
      [.049,.041,.03,.022,.001],[.056,.052,.043,.016,.01])
    w.sweep(p.gold,[[0,.435,0],[.209*s,.385,0],[.353*s,.278,0],end],
      [.037,.019,.014,.005],[.041,.032,.018,.005])
    w.rod(p.hot,end,[0,-.31,.07],.005,.005,4)
    w.gem(p.hot,[.19*s,.366,0],.048,.031,.062)
  }
  w.rod(p.edge,[0,-.301,.066],[0,.664,.066],.015,.014)
  w.gem(p.hot,[0,.628,.066],.055,.123,.047)
  return {tip:[0,.72,.066],hilt:[0,.116,0],grip:-.42}
}

export function arsenal(w,p,kind,weapon,tier,side){
  if(kind==='archer')return crossbow(w,p)
  if(kind==='maul'||kind==='abbot')return hammer(w,p,kind==='abbot')
  if(kind==='seer'||kind==='widow')return staff(w,p,kind==='widow')
  if(kind==='duelist')return hook(w,p,side)
  if(kind==='hero'&&weapon===1)return glaive(w,p,tier)
  return sword(w,p,kind==='hero'?weapon:kind==='regent'?3:4,kind==='hero',tier)
}
