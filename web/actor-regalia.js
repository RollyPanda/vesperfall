// Shape language for the five orders. Materials live on vertices rather than
// separate meshes, so silk, rubbed leather and gilt can share the skin pass.
import {paint,tint,add,TAU} from './actor-mesh.js'

const {sin,cos,abs,PI}=Math
const both=[-1,1]
const orders=[
  // armor, weathered trim, edge, secondary cloth, stone, slit
  [0x263443,0xba8351,0xe8c18e,0x3b2024,0x3dbac0,0xa8ffff],
  [0xb9ad98,0xc69245,0xffdf96,0x282d40,0xffae30,0xfff5be],
  [0x3e4638,0xad7540,0xdabc7f,0x204139,0x36cf8b,0xabffdc],
  [0x2e273b,0x79697c,0xc1a0ab,0x251831,0xd55ade,0xffc3ed],
  [0x1d4160,0xac8b58,0xd3dfdd,0x203955,0x48bdef,0xc7ffff]
]
export function livery(p,role){
  const [alloy,inlay,lustre,wool,gem,slit]=orders[role]
  const light=role===2||role===3
  const cloth=paint(wool,.91,.012,.051)
  const plate=paint(alloy,light?.48:.36,light?.37:.58)
  const cloak=tint(p.cloak,role===2?.62:role===3?.5:.78)
  return Object.assign(p,{
    role,light,plate,cloak,
    metal:paint([0x81909d,0xede0be,0x87998a,0x6c7187,0x6f92b4][role],.32,.59),
    gold:paint(inlay,.37,.66),edge:paint(lustre,.31,.57),bone:paint(0xdccaa7,.4,.28),
    cloth,lining:light?cloth:tint(cloak,.48),silk:tint(cloak,1.36),
    leather:paint(light?role===2?0x613822:0x361c27:0x3b2822,.74,.054),
    slate:tint(plate,role===1?.122:.42),
    hot:paint(gem,.24,.17,2.16),eye:paint(slit,.19,.15,3.33)
  })
}

// The paladin wears a forged great helm rather than the warrior's sallet.
// The tall single crystal forms a keyhole inside the T-shaped visor.
export function greatHelm(w,p,tier){
  const sections=[[-.054,.099,.114,.022],[.009,.137,.148,.019],
    [.124,.148,.166,.017],[.195,.159,.17,.006],[.259,.148,.156,-.014],
    [.296,.145,.145,-.017],[.322,.114,.11,-.018],[.329,.081,.078,-.021]]
  w.loft((i,j)=>i===2?p.slate:i===4||i===0?p.gold:j%3===1?p.metal:p.plate,
    sections,12,PI/12,(pt,a,i)=>[pt[0],pt[1]-.021*cos(a)**4,pt[2]+(i<4?.041:0)*Math.max(0,cos(a))**5])
  for(const s of both){
    w.sweep(p.abyss,[[0,.114,.221],[.071*s,.118,.194],[.139*s,.126,.112],[.157*s,.151,.028]],
      [.031,.033,.025,.022],[.013,.011,.011,.009])
    w.line(p.hot,[[0,.119,.234],[.073*s,.123,.202],[.127*s,.139,.138]],.007)
    w.gem(p.eye,[.048*s,.12,.22],.032,.008,.009)
    for(let i=0;i<3;i++){
      const x=(.042+i*.023)*s
      w.rod(p.slate,[x,.018+i*.011,.215-i*.016],[x,.072+i*.002,.224-i*.016],.006,.008,4)
    }
    // Temple guard and stepped cathedral finials.
    w.rod(p.gold,[.131*s,.133,-.023],[.174*s,.133,-.023],.077,.065,8)
    w.gem(p.hot,[.174*s,.133,-.023],.021,.043,.03)
    const f=.183*s
    w.sweep((i,j)=>j%2?p.gold:p.edge,[[.148*s,.048,-.078],[f,.176,-.089],[f,.298,-.109],[.161*s,.423,-.126]],
      [.024,.042,.023,.001],[.021,.038,.021,.001],[1,0,0])
    w.gem(p.gold,[.118*s,.25,.092],.02,.046,.031)
    w.sweep(p.gold,[[.007*s,.164,.218],[.083*s,.173,.179],[.139*s,.194,.096],[.146*s,.187,.027]],
      [.021,.014,.023,.005],[.009,.011,.012,.009])
    if(tier>=3)w.gem(p.bone,[.154*s,.302,-.109],.021,.078,.018)
  }
  w.sweep(p.gold,[[0,-.047,.178],[0,.07,.232],[0,.171,.234],[0,.251,.167],[0,.32,.082],[0,.334,-.121]],
    [.012,.023,.026,.02,.019,.021],[.008,.01,.016,.013,.012,.008])
  w.gem(p.abyss,[0,.086,.245],.017,.108,.005)
  w.gem(p.hot,[0,.109,.248],.01,.069,.003)
  w.gem(p.edge,[0,.215,.194],.041,.076,.033)
  w.gem(p.hot,[0,.226,.219],.014,.046,.009)
}

export function headgear(w,p,tier){
  if(p.role===0){
    // One scar rolls off the left cheek into the edge of the visor.
    w.line(p.abyss,[[.082,.291,.049],[.084,.244,.122],[.078,.221,.134],[.085,.179,.15]],.004)
    w.line(p.metal,[[.115,.204,.104],[.118,.178,.109]],.006)
    return
  }
  if(p.role===4){
    // A narrow swept beak, a hinged pair of silver fins, and a horsehair crest.
    w.sweep(p.metal,[[0,.166,.213],[0,.094,.227],[0,.013,.223],[0,-.03,.204]],
      [.022,.038,.035,.004],[.022,.018,.018,.001])
    w.line(p.edge,[[0,.161,.231],[0,.083,.248],[0,.01,.236]],.005)
    for(const s of both){
      w.rod(p.gold,[.128*s,.125,-.023],[.173*s,.125,-.023],.059,.038,8)
      for(let i=0;i<3;i++){
        const path=[[.151*s,.132,-.023],[(.189+.011*i)*s,.166,-.089],
          [(.235+.012*i)*s,.221-.04*i,-.21],[(.275+.018*i)*s,.294-.07*i,-.345]]
        w.sweep(i%2?p.plate:p.metal,path,[.021,.046,.038,.001],[.028,.017,.01,.001],[s,0,0])
        if(i===0||tier>=3)w.line(p.edge,path.slice(1).map(q=>add(q,[.013*s,.021,0])),.005)
      }
      w.gem(p.hot,[.172*s,.122,-.031],.017,.031,.03)
    }
    w.sweep(p.gold,[[0,.239,.117],[0,.32,.038],[0,.34,-.058],[0,.295,-.185]],
      [.028,.036,.035,.012],[.008,.036,.046,.003])
    w.joint(w.current,'plume',[0,.32,-.047])
    for(let i=0;i<5;i++){
      const d=i-2
      const path=[[0,0,0],[d*.014,.088,-.016],[d*.021,.177,-.146],
        [d*.021,.159-d*d*.014,-.319],[d*.019,.07-.031*i,-.458],[d*.018,-.227-.043*i,-.652+.058*i]]
      w.sweep(i===3?p.silk:i%2?p.cloak:p.lining,path,[.024,.051,.089,.071,.041,.001],
        [.018,.024,.026,.022,.019,.001],[1,0,0])
    }
    return
  }
  // Lower half-masks leave the emerald or orchid eye slit open.
  const rogue=p.role===3
  w.loft((i,j)=>i===0?p.slate:j%2===0?p.plate:p.slate,
    [[-.064,.041,.075,.106],[.01,.097,.129,.082],[.078,.125,.126,.073],[.088,.113,.113,.079]],9)
  if(rogue){
    w.gem(p.metal,[0,.045,.214],.021,.057,.016)
    for(const s of both){
      // Four silver fangs and a hard edge across each cheek.
      w.sweep(p.metal,[[.009*s,.087,.198],[.073*s,.068,.19],[.116*s,.096,.153],[.135*s,.145,.103]],
        [.008,.024,.016,.001],[.012,.016,.01,.001])
      for(let i=0;i<3;i++){
        const x=(.024+.023*i)*s
        w.sweep(i===0?p.bone:p.edge,[[x,.049,.205-.003*i],[x,.007,.211-.009*i],[x*.83,-.073+.007*i,.167]],
          [.014,.007,.001],[.009,.005,.001])
      }
      w.line(p.cloak,[[0,.306,.234],[.092*s,.263,.21],[.146*s,.113,.144],[.162*s,-.062,.107]],.009)
    }
    w.gem(p.gold,[0,.32,.228],.046,.068,.016)
    w.gem(p.hot,[0,.321,.241],.021,.043,.011)
  }else{
    w.sweep(p.leather,[[0,.077,.214],[0,.037,.22],[0,-.034,.211],[0,-.086,.137]],
      [.043,.068,.072,.04],[.007,.014,.017,.002])
    for(const s of both){
      w.line(p.gold,[[.132*s,.106,.119],[.111*s,.074,.144],[.069*s,.018,.188],[0,-.031,.226]],.007)
      w.rod(p.gold,[.119*s,.048,.049],[.146*s,.066,.073],.029,.035)
    }
    for(let i=0;i<3;i++){
      const leaf=[[-.134,.117,.05],[-.174,.173,-.011],[-.203,.292-.027*i,-.099-i*.033],[-.23-.033*i,.436-.061*i,-.138-i*.08]]
      w.sweep(i===1?p.edge:p.cloth,leaf,[.007,.034,.045,.002],[.008,.016,.014,.001],[1,0,0])
      w.line(p.gold,leaf.slice(0,3).map(q=>add(q,[-.012,0,0])),.004)
    }
  }
}

// Small buckles read against the dark layers even when the player is
// looking over the character's shoulders.
export function insignia(w,p,tier){
  if(p.role===1){
    for(const s of both){
      const path=[[.179*s,.461,.111],[.228*s,.395,.136],[.192*s,.308,.186],[.134*s,.189,.157],[.1*s,.074,.16]]
      w.sweep(p.gold,path,[.022,.038,.039,.034,.032],[.012,.015,.016,.019,.009])
      w.line(p.edge,path.map(q=>add(q,[0,0,.019])),.006)
      for(let i=0;i<5;i++){
        const p0=[s*(.038+.031*i),.161+.006*i*i,.222-i*.008]
        w.gem(p.gold,p0,.022,.023,.017)
      }
    }
  }else if(p.light){
    // Ribbed leather plates and belts slung across the upper body.
    for(let i=0;i<3;i++){
      const y=.019+.048*i
      w.loft((i,j)=>i===0?p.leather:p.slate,[[y,.16,.132],[y+.009,.171,.147],[y+.067,.159,.131]],9,0,
        (q,t)=>[q[0],q[1]-.039*cos(t)**4,q[2]])
    }
    if(p.role===3){
      const band=[[.203,.392,.074],[.16,.362,.161],[.059,.29,.219],[-.082,.189,.192],[-.171,.122,.072]]
      w.sweep(p.slate,band,[.039,.032,.031,.025,.015],[.019,.017,.015,.013,.014])
      w.line(p.gold,band.map(pt=>add(pt,[0,-.019,.011])),.005)
      w.gem(p.hot,[0,.241,.258],.019,.058,.015)
      for(const s of both){
        // Two crossed steel scabbards on the back.
        const h=[s*.268,.487,-.29]
        const top=[s*.172,.36,-.28],bottom=[-s*.174,-.108,-.239]
        w.rod(p.leather,bottom,top,.018,.054,6)
        w.line(p.gold,[add(top,[0,.004,-.038]),add(bottom,[0,.021,-.017])],.005)
        w.rod(p.metal,top,h,.028,.024)
        w.rod(p.gold,add(top,[.06,.041*s,0]),add(top,[-.06,-.041*s,0]),.014,.016)
        w.gem(p.hot,h,.021,.024,.024)
      }
    }else{
      // Arrowhead brooch below fur-lined shoulders.
      for(const s of both){
        w.sweep(p.edge,[[0,.171,.216],[.089*s,.294,.233],[.138*s,.363,.2]],
          [.003,.018,.002],[.011,.012,.001])
        for(let j=0;j<3;j++){
          const a=[(.064+j*.037)*s,.345+j*.021,.191-j*.013]
          w.rod(p.bone,a,add(a,[.016*s,-.068,.021]),.019,.003,5)
        }
      }
    }
  }else if(p.role===0){
    // Scrapes against the rolled trim and three studs on the leather bandolier.
    for(let i=0;i<3;i++){
      w.line(i===2?p.metal:p.slate,[[.093+i*.027,.199,.191-i*.016],[.155+i*.026,.275,.178-i*.022]],.004)
    }
  }else if(p.role===4){
    for(const s of both){
      w.sweep(p.metal,[[0,.08,.181],[.055*s,.129,.185],[.167*s,.274,.172],[.211*s,.419,.116]],
        [.004,.026,.014,.006],[.004,.018,.014,.005])
    }
    if(tier>=3)w.gem(p.hot,[0,.102,.197],.014,.047,.013)
  }
}

export function shoulderCrest(w,p,s){
  if(p.role===1){
    for(let i=0;i<3;i++){
      const x=s*(.064+.033*i)
      w.sweep(i===2?p.bone:p.plate,[[x,.09-.04*i,.082],[x*1.46,.112-.035*i,-.018],
        [s*(.136+.034*i),.085-.029*i,-.159],[s*(.156+.034*i),.163-.041*i,-.219]],
        [.016,.062,.047,.002],[.033,.024,.021,.002],[s,0,0])
    }
    w.band(p.gold,.064,.209,.181,.033,0,.012*s,10,(q,t)=>[q[0],q[1]-.052*s*sin(t),q[2]])
    w.gem(p.edge,[s*.184,.012,.019],.039,.082,.072)
    w.gem(p.hot,[s*.212,.019,.024],.021,.039,.031)
  }else if(p.role===2){
    for(let j=0;j<5;j++){
      const x=s*(.06+.041*sin(j*.7)),z=.124-.062*j
      w.sweep(j%2?p.wood:p.leather,[[x,.072,z],[x+s*.058,.034,z-.033],
        [x+s*.085,-.033,z-.069],[x+s*.05,-.138-.04*cos(j*2),z-.086]],
        [.023,.037,.044,.001],[.012,.022,.015,.001],[s,0,0])
    }
  }else if(p.role===3){
    for(let i=0;i<2;i++){
      w.sweep(i?p.metal:p.slate,[[s*.018,.062,.112],[s*.116,.079,.007],
        [s*.159,.061,-.094],[s*(.231-.014*i),.168-.156*i,-.197]],
        [.02,.059,.034,.001],[.022,.019,.016,.001],[s,0,0])
    }
  }else if(p.role===4){
    const path=[[.071*s,.016,.138],[.162*s,.116,.034],[.204*s,.179,-.092],[.18*s,.355,-.234]]
    w.sweep(p.metal,path,[.056,.09,.057,.001],[.034,.039,.027,.001],[s,0,0])
    w.line(p.edge,path.map(q=>add(q,[s*.023,0,0])),.007)
  }
}

// Behind the helmet, a broken aureole rises out of the backplate. Its dark
// inner rim keeps the spikes readable against both flame and winter sky.
export function aureole(w,p,tier){
  const c=[0,.712,-.23],size=.353
  const point=(a,r)=>[r*sin(a),c[1]+r*cos(a),c[2]]
  w.halo(p.gold,c,size,.019,40,-2.42,2.42)
  w.halo(p.hot,c,size-.019,.005,40,-2.42,2.42)
  for(let i=-5;i<=5;i++){
    const a=i*PI/9
    const h=i===0?.17:i%2===0?.126:.079
    w.sweep((i,j)=>j%2?p.gold:p.edge,[point(a,.309),point(a,.363),point(a,size+h)],
      [.001,.034,.001],[.002,.022,.001])
    if(i%2===0||tier>=3)w.gem(p.hot,point(a,.371),.014,.018,.019)
  }
}

// A separate quiver silhouette leaves the upper edge of the archer's cloak
// free to move with the regular mantle chain.
export function huntingQuiver(w,p){
  const a=[.147,-.022,-.29], b=[-.252,.522,-.304]
  const rise=[-.606,.796,-.032],right=[.796,.606,0]
  const pt=(origin,u,r=0,z=0)=>origin.map((q,i)=>q+rise[i]*u+right[i]*r+(i===2?z:0))
  w.rod(p.leather,a,b,.078,.119,9)
  w.rod(p.gold,a,pt(a,.044),.088,.088,9)
  w.rod(p.gold,pt(b,-.047),b,.125,.128,9)
  w.rod(p.abyss,b,pt(b,.005),.107,.112,9)
  for(const u of [.113,.456])w.rod(p.slate,pt(a,u),pt(a,u+.047),.094+u*.04,.095+u*.04,9)
  w.line(p.gold,[pt(a,0,0,-.076),pt(b,-.04,0,-.114)],.007)
  w.gem(p.hot,pt(a,.299,0,-.112),.023,.029,.018)
  for(let i=0;i<6;i++){
    const t=TAU*i/6
    const c=pt(b,0,.071*sin(t),.068*cos(t))
    const d=pt(c,.215+.059*sin(i*4.83),.034*sin(t),.042*cos(t))
    w.rod(p.edge,c,d,.007,.007,4)
    for(const s of both){
      const v=pt(d,-.069,.016*s,0)
      w.sweep(i%2?p.cloak:p.bone,[pt(d,-.115),v,pt(d,-.014,.024*s)],
        [.003,.013,.007],[.003,.008,.003])
    }
  }
}
