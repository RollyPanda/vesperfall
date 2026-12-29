// Bespoke plate, tabards, and heraldry for the ten Vesperfall silhouettes.
import {Workshop,paint,tint,TAU,add} from './actor-mesh.js'
import {arsenal} from './actor-weapons.js'
import {kite,lance,warhammer,knife,recurve} from './actor-order-weapons.js'
import {livery,greatHelm,headgear,insignia,shoulderCrest,aureole,huntingQuiver} from './actor-regalia.js'
import {finish,outfitPaint,coronet,pauldronTrim,greave,charm} from './actor-wardrobe.js'

const {PI,sin,cos,abs,max,min}=Math
const BOTH=[-1,1]
export const heightMap={hero:1.9,guard:2.02,hound:1.1,archer:1.95,maul:2.6,seer:2.25,duelist:1.92,abbot:3.3,widow:3.0,regent:3.5}

export function dyes({kind,biome=0,elite=false,dye}){
  const hero=kind==='hero', king=kind==='regent', priest=kind==='abbot', witch=kind==='widow'
  const boss=king||priest||witch
  const robe=kind==='seer'||witch
  const brass=hero||boss||elite
  const iron=[0x584963,0x345857,0x794348,0x574981][biome]
  const fabric=[0x742745,0x235550,0x9f3a2a,0x4c3391][biome]
  const face=elite?0xffac46:robe?0xfa5099:0xff3524
  const cloak=paint(hero?(dye??0xb40e30):priest?0xa62c2a:king?0x7e1939:witch?0x7a216e:fabric,.84,.02,.045)
  const plate=paint(hero?0x2e4b6f:priest?0xd0b68c:king?0x47385e:iron,.34,.53)
  return {
    hero,boss,king,priest,witch,robe,elite,brass,
    plate,cloak,
    lining:tint(cloak,.35),silk:tint(cloak,1.56),
    hot:paint(hero?0x09e8d9:king?0xff7c43:witch?0xff6ad0:face,.22,.16,2.34),
    eye:paint(hero?0x75fdfa:0xffb865,.17,.12,3.65),
    edge:paint(brass?0xf9d991:0xd4b6a4,.28,.49),
    gold:paint(hero?0xe3a752:brass?0xd39648:0xa16c54,.32,.57),
    bone:paint(hero?0xfff2d6:0xdfccb2,.41,.23),
    slate:tint(plate,.46),
    metal:paint(hero?0x8194a7:priest?0xebd9b4:0x888295,.26,.57),
    abyss:paint(0x100f1a,.86,.03),
    cloth:paint(hero?0x222638:0x251929,.81,.04),
    leather:paint(0x4a2b26,.63,.10),
    wood:paint(0x64382c,.53,.06)
  }
}

// The sallet's profile is built around a dark recessed eye-line. Temple
// feathers sweep backward, leaving the forehead clear even in silhouette.
function helm(w,p,kind,tier){
  if(p.role===1)return greatHelm(w,p,tier)
  const hood=p.light||p.robe||kind==='archer'||kind==='duelist'
  const tower=kind==='maul'
  const shape=tower?1.1:hood?1.08:1
  const z=hood?.16:.155
  const lower=hood?p.abyss:p.slate
  w.loft(p.abyss,[[-.036,.084,.086],[.028,.123,.123,.026],[.132,.133,.153,.006],[.249,.103,.122]],10)
  w.loft((i,j)=>i===0?p.gold:hood?p.lining:j===9||j===0?p.metal:p.plate,
    [[.13,.143*shape,.164,.003],[.148,.149*shape,.172,.002],[.212,.145*shape,.164,-.007],
     [.265,.122*shape,.136,-.02],[.30,.081,.082,-.028],[.314,.025,.04,-.034]],10,0,
    (q,t,i)=>[q[0],q[1]+(i<2?.017*sin(t)**2:0),q[2]+(i<2?max(0,cos(t))**6*.033:0)])
  if(hood){
    // Cowl sweeps off the shoulders into a hooked peak.
    const tone=p.light?p.cloth:kind==='duelist'?p.cloak:p.lining
    w.loft((i,j)=>j===0||j===9?p.cloak:tone,
      [[-.026,.211,.183,-.066],[.082,.179,.181,-.056],[.218,.162,.174,-.036],
       [.294,.112,.141,-.031],[.335,.069,.083,-.049],[.39,.009,.027,-.167]],10,0,
      (q,t,i)=>[q[0],q[1]+max(0,cos(t))**4*[.01,.018,.015,.068,.014,0][i],
      q[2]+max(0,cos(t))**4*[-.068,-.069,.05,.114,.05,0][i]])
    for(const s of BOTH){
      const strip=[[.128*s,-.055,.123],[.141*s,.111,.113],[.111*s,.224,.14],[0,.334,.20]]
      w.sweep(p.gold,strip,[.018,.014,.019,.013],[.014,.016,.012,.013])
      w.sweep(tone,strip.map(([x,y,z])=>[x+s*.02,y,z-.026]),[.07,.055,.036,.02],[.053,.05,.052,.03])
    }
  }
  // Beaked face guard and swept-away neck lames.
  w.loft((i,j)=>j===0||j===9?(p.hero?p.plate:lower):lower,
    [[-.026,.048,.065,.045],[.013,.103,.109,.041],[.083,.136,.148,.018],[.095,.132,.141,.019]],10,0,
    (q,t,i)=>[q[0],q[1]-.014*cos(t)**4,q[2]+(i>0?.026:0)*max(0,cos(t))**5])
  for(const s of BOTH){
    const eye=[[0,.108,.18],[.053*s,.118,.163],[.108*s,.141,.121],[.133*s,.142,.072]]
    w.sweep(p.hot,eye,[.008,.015,.012,.003],[.013,.012,.012,.002])
    w.gem(p.eye,[.049*s,.118,.175],.029,.009,.007)
    if(!hood){
      const ridge=[[0,.138,.204],[.069*s,.153,.177],[.122*s,.17,.116],[.151*s,.162,.012]]
      w.sweep(p.edge,ridge,[.012,.009,.011,.006],[.007,.008,.007,.006])
      w.sweep(p.plate,[[.072*s,.001,.088],[.125*s,.055,.113],[.158*s,.139,.054],[.145*s,.17,-.033]],
        [.034,.037,.034,.025],[.04,.032,.03,.029])
      w.line(p.gold,[[.033*s,-.018,.095],[.106*s,.041,.119],[.127*s,.106,.11]],.007)
      for(let i=0;i<2;i++){
        const x=(.036+.026*i)*s
        w.rod(p.abyss,[x,.021,.16-i*.009],[x,.070,.18-i*.009],.005,.005,4)
      }
    }
  }
  w.gem(hood?p.gold:p.edge,[0,.107,.19],.016,.083,.013)
  if(!hood){
    w.loft(p.plate,[[-.024,.141,.133,-.04],[.03,.155,.157,-.038],[.124,.136,.144,-.038]],10,0,
      (q,t,i)=>[q[0],q[1],q[2]-(cos(t)>0?.053:0)])
    w.line(p.gold,[[0,.146,.202],[0,.22,.17],[0,.31,.05],[0,.32,-.085],[0,.24,-.164],[0,.055,-.188]],.012)
    w.gem(p.edge,[0,.209,.182],.035,.09,.02)
    w.gem(p.hot,[0,.199,.201],.019,.047,.012)
  }
  if(p.hero&&p.role!==0)return
  if(p.hero){
    // Ivory quills, inset with golden veins.
    for(const s of BOTH){
      const x=.147*s
      w.rod(p.gold,[.119*s,.144,-.007],[.169*s,.144,-.007],.059,.046,8)
      for(let i=0;i<3;i++){
        const a=.135-i*.011
        const path=[[x,a,.022-i*.013],[(.176+i*.005)*s,a+.085-i*.026,-.032],
          [(.206+.005*i)*s,a+.181-i*.052,-.111-i*.009],[(.232+.006*i)*s,a+.31-i*.096,-.166-i*.055]]
        const outer=[s,0,0]
        w.sweep((j,k)=>k===0||k===3?p.bone:tint(p.bone,.77),path,
          [.021,.048-i*.007,.035-i*.007,.0004],[.024,.019,.013,.0005],outer)
        w.line(p.gold,path.slice(0,3).map(q=>add(q,[s*.019,0,0])),.0055)
      }
      w.gem(p.hot,[.179*s,.142,-.006],.018,.027,.024)
    }
    w.sweep(p.gold,[[0,.148,-.187],[0,.074,-.20],[0,-.022,-.191]],[.028,.048,.003],[.015,.014,.01])
    w.gem(p.hot,[0,.083,-.215],.02,.046,.01)
    if(tier>=4){
      w.halo(p.gold,[0,.087,-.224],.061,.008,14)
      for(const s of BOTH)w.gem(p.hot,[s*.066,.087,-.224],.013,.027,.012)
    }
    if(tier>=3){
      for(const s of BOTH)w.sweep(p.gold,[[.067*s,.175,.17],[.089*s,.26,.111],[.113*s,.37,.064]],
        [.023,.023,.001],[.02,.016,.001])
    }
  }else if(p.priest){
    w.loft((i,j)=>j%3===0?p.edge:p.gold,[[.19,.159,.163],[.265,.14,.142],[.345,.169,.14],[.536,.074,.087],[.64,.005,.028]],8)
    w.gem(p.cloak,[0,.383,.132],.107,.207,.036)
    w.gem(p.edge,[0,.382,.17],.057,.153,.028)
    w.gem(p.hot,[0,.382,.193],.032,.087,.023)
  }else if(p.witch||p.king||p.elite){
    const spikes=p.witch?9:7
    for(let i=0;i<spikes;i++){
      const a=TAU*i/spikes
      const h=(p.king?.62:p.witch?.6:.44)-.11*abs(sin(a*1.5))
      const pt=(r,y)=>[r*sin(a),y,r*cos(a)]
      w.sweep((i,j)=>j%2?p.gold:p.edge,[pt(.149,.15),pt(.178,.253),pt(.193,.343),pt(.26,h)],
        [.033,.056,.031,.001],[.035,.019,.016,.001],[sin(a),0,cos(a)])
      w.gem(p.hot,pt(.192,.26),.027,.061,.026)
    }
    w.band(p.gold,.223,.178,.194,.056)
    if(p.witch){
      w.gem(p.gold,[0,.184,.222],.047,.083,.016)
      w.gem(p.hot,[0,.19,.237],.032,.057,.016)
      w.gem(p.eye,[0,.189,.252],.007,.035,.008)
    }
  }else if(!hood){
    // Split ram horns on infantry, anvil crest on the hammer bearer.
    for(const s of BOTH){
      const path=tower?[[.13*s,.109,0],[.208*s,.095,0],[.302*s,.196,.057],[.259*s,.361,.119]]:
        [[.119*s,.134,0],[.182*s,.206,-.018],[.192*s,.308,-.078],[.152*s,.41,-.145]]
      w.sweep((i,j)=>i===0?p.gold:j%2===0?p.metal:p.plate,path,
        [.043,.067,.035,.001],[.05,.048,.036,.001],[0,0,1],6)
    }
  }
}

function sun(w,p,x,y,z,size){
  const q=size
  w.gem(p.gold,[x,y,z],.093*q,.141*q,.033*q)
  w.gem(p.slate,[x,y,z+.013*q],.065*q,.116*q,.032*q)
  w.gem(p.hot,[x,y,z+.031*q],.037*q,.075*q,.024*q)
  w.gem(p.eye,[x,y,z+.051*q],.012*q,.039*q,.007*q)
  for(const s of BOTH){
    for(let i=0;i<3;i++){
      const h=y-i*.037*q
      const pt=(a,b,c)=>[x+s*q*a,h+q*b,z+q*c]
      w.sweep(i===0?p.edge:p.gold,[pt(.045,.012,.012),pt(.118-i*.014,.035,-.008),pt(.196-i*.038,.115-i*.017,-.052+i*.012)],
        [.014*q,.021*q,.0003],[.016*q,.012*q,.0003])
    }
  }
}
function body(w,p,kind){
  const slim=p.light||p.robe||kind==='duelist'||kind==='archer'
  const broad=p.role===1||kind==='maul'||p.king||p.priest
  const k=slim?.84:broad?1.16:1
  // Lames foreshorten toward the waist, under a strongly keeled breastplate.
  w.loft(p.cloth,[[-.052,.153,.109],[.146,.176*k,.114],[.352,.255*k,.135],[.451,.201,.12],[.516,.129,.087]],9)
  if(!slim){
    for(let i=0;i<3;i++){
      const h=.036+i*.043,rx=.18*k+i*.009
      w.loft((j,k)=>j===0?p.gold:p.slate,[[h,rx,.127+i*.011],[h+.009,rx,.131+i*.011],[h+.087,rx*.93,.133+i*.008]],
        10,0,(q,t)=>[q[0],q[1]-.023*cos(t)**4,q[2]])
    }
  }
  const tone=slim?p.lining:p.plate
  w.loft((i,j)=>i===0?p.gold:i===3&&!slim?p.metal:j<=1||j>=10?tone:tint(tone,.74),
    [[.115,.186*k,.144],[.133,.201*k,.151],[.273,.243*k,.192,.005],[.387,.256*k,.187,.008],
    [.467,.215*k,.133],[.527,.131,.102]],12,0,
    (q,t,i)=>[q[0],q[1]-(i<2?.065:i===2?.021:0)*cos(t)**4,q[2]+(i<4?.022:0)*max(0,cos(t))**4])
  if(slim){
    w.line(p.leather,[[-.201,.436,.081],[-.141,.367,.166],[.018,.243,.217],[.138,.126,.129],[.147,.042,.089]],.037,5)
    w.gem(p.gold,[.004,.241,.246],.052,.059,.022)
    w.gem(p.hot,[.004,.241,.261],.029,.034,.012)
    if(p.robe) sun(w,p,0,.394,.213,.82)
  }else{
    for(const s of BOTH){
      w.line(p.gold,[[.02*s,.081,.172],[.122*k*s,.147,.129],[.206*k*s,.239,.108],[.23*k*s,.371,.098]],.009)
      w.line(p.metal,[[0,.077,.168],[.038*s,.223,.212],[.054*s,.327,.212]],.012)
    }
    sun(w,p,0,.28,.22,k*.99)
  }
  // Layered scarf sweeps around the rim of the gorget.
  const c=p.hero||slim?p.cloak:p.slate
  w.loft(c,[[.395,.205,.165],[.467,.221,.17],[.537,.179,.137],[.579,.126,.112]],12,0,
    (q,t,i)=>[q[0],q[1]-.034*cos(t)+.023*sin(t+i*1.4),q[2]])
  w.band(p.hero?p.silk:p.gold,.475,.228,.19,.055,0,0,12,(q,t)=>[q[0],q[1]-.035*cos(t)+.018*sin(t),q[2]])
  w.band(c,.536,.196,.166,.081,0,0,12,(q,t)=>[q[0],q[1]-.019*sin(2*t+.3),q[2]])
  w.gem(p.gold,[.168,.431,.114],.054,.066,.038)
  w.gem(p.hot,[.172,.439,.144],.032,.042,.024)
}

function belt(w,p){
  w.loft(p.cloth,[[-.124,.179,.137],[-.021,.224,.163],[.081,.171,.141]],10)
  w.loft(p.leather,[[.039,.21,.157],[.095,.192,.147],[.121,.192,.141]],10)
  for(const y of [.034,.114])w.band(p.gold,y,y<.1?.216:.202,y<.1?.163:.151,.014,0,0,10)
  for(const s of BOTH){
    for(let i=1;i<4;i++){
      const a=s*i*.572
      w.rod(p.gold,[.201*sin(a),.045,.158*cos(a)],[.194*sin(a),.102,.149*cos(a)],.014,.014,5)
    }
    if(!p.robe){
      // Hip satchel.
      const x=.207*s
      w.loft(p.wood,[[-.103,.051,.061,-.04,x],[-.085,.063,.079,-.04,x],[.031,.062,.072,-.04,x]],6)
      w.band(p.leather,.014,.069,.091,.069,-.04,x,6)
      w.gem(p.edge,[x+.061*s,-.02,-.04],.018,.03,.023)
    }
  }
  w.gem(p.gold,[0,.067,.166],.081,.074,.031)
  w.gem(p.slate,[0,.067,.18],.056,.051,.026)
  w.gem(p.hot,[0,.067,.201],.028,.032,.011)
}

function shoulder(w,p,kind,tier,s){
  const grand=p.role===1||p.king||p.priest||kind==='maul'
  const slight=p.light||p.robe||kind==='archer'||kind==='duelist'
  const flourish=(p.hero&&s===1)||p.elite||p.boss
  const k=(grand?1.23:slight?.82:1)+(flourish?.095:0)
  const m=slight?p.lining:p.plate
  // The overhang follows the arm at a fraction of its travel.
  const slice=(v,t,i)=>[v[0]+.017*s,v[1]-.034*s*sin(t)+.021*cos(t*2),v[2]]
  for(let i=0;i<(slight?1:2);i++){
    const h=-.155+i*.064,x=.044*s,a=.122*k
    w.loft((l,j)=>l===0?p.gold:p.slate,[[h,a,.126*k,0,x],[h+.014,a,.127*k,0,x],[h+.092,a*.93,.127*k,0,x]],
      8,0,slice)
  }
  w.loft((l,j)=>l===0?p.edge:l===1?p.gold:l===3&&!slight?p.metal:m,
    [[-.049,.167*k,.179*k],[-.036,.177*k,.187*k],[-.019,.174*k,.184*k],
    [.079,.14*k,.151*k],[.118,.084*k,.1*k],[.125,.031,.046]],10,0,slice)
  for(const f of BOTH){
    w.gem(p.gold,[.058*s,.018,.167*k*f],.066*k,.086*k,.025*k)
    w.gem(m,[.058*s,.015,.179*k*f],.046*k,.061*k,.021*k)
    w.gem(flourish?p.hot:p.edge,[.058*s,.017,.192*k*f],.022*k,.041*k,.017*k)
  }
  if(p.hero)pauldronTrim(w,p,s,k)
  if(p.hero&&p.role>0){
    shoulderCrest(w,p,s)
  }else if(p.king){
    for(let i=0;i<4;i++){
      const y=.104-.044*i
      const path=[[.066*s,y,.062],[.211*s,y+.081,.021],[.39*s,y+.167-.028*i,-.106],[s*(.45+i*.021),y+.36-i*.079,-.234]]
      w.sweep((l,j)=>j===0||j===3?p.plate:p.gold,path,[.054,.054,.033,.0002],[.032,.028,.022,.0001])
      if(i%2===0)w.line(p.hot,path.slice(1,3).map(([x,y,z])=>[x,y+.023,z+.019]),.008)
    }
  }else if(p.hero||p.priest){
    for(let i=0;i<(flourish?3:1);i++){
      const x=.044+i*.032
      const path=[[x*s,.083-i*.034,.064],[(x+.066)*s,.13-i*.038,.003],
        [(.193+i*.024)*s,.192-i*.048,-.075],[(.231+i*.03+tier*.009)*s,.269-i*.072+tier*.01,-.152-i*.019]]
      w.sweep((a,j)=>j%2?p.gold:p.edge,path,[.034,.055,.034,.0005],[.032,.026,.024,.001])
      w.sweep(p.plate,path.slice(0,3).map(([x,y,z])=>[x,y,z-.022]),[.016,.031,.002],[.01,.01,.001])
    }
  }else if(kind!=='archer'){
    const count=grand?4:p.elite?3:2
    for(let i=0;i<count;i++){
      const a=i/(count-1),o=(a-.5)*.21
      w.sweep((k,j)=>j%2?p.metal:p.plate,[[.07*s,.044,o],[.138*s,.118,o],[s*(.26+.09*a),.29-a*.175,o*1.8-.04]],
        [.064,.043,.001],[.051,.041,.001])
      w.gem(p.gold,[.111*s,.088,o],.046,.035,.051)
    }
  }
}

function arm(w,p,s){
  w.loft(p.cloth,[[-.345,.076,.073],[-.16,.101,.108],[-.084,.106,.107],[0,.077,.084]])
  for(let i=0;i<3;i++){
    const y=-.257+i*.045,x=.083+i*.008
    w.band(i===2?p.gold:p.slate,y,x,x,.056)
  }
}
function gauntlet(w,p,s,kind){
  const wrist=.307
  w.loft(p.leather,[[-wrist,.056,.059],[-.188,.078,.081],[-.034,.091,.087],[.048,.055,.061]])
  const m=p.robe?p.cloak:p.plate
  w.loft((i,j)=>i===0||i===3?p.gold:m,
    [[-.285,.072,.073],[-.25,.077,.079],[-.157,.087,.093],[-.072,.105,.098],[-.052,.094,.096]],8,0,
    (q,t,i)=>[q[0],q[1]+max(sin(t)*s,0)**2*(i===4?.08:i===3?.07:0),q[2]])
  w.band(p.gold,-.198,.087,.09,.016)
  w.gem(p.metal,[s*.087,-.144,0],.023,.102,.059)
  if(s>0&&p.role===0){
    // Narrow shield fixed to the outside of the forearm.
    const frame=[[.01,0],[-.074,.135],[-.21,.106],[-.377,0],[-.21,-.106],[-.074,-.135]]
    const ring=(r,x)=>frame.map(([y,z])=>[x,(y+.166)*r-.166,z*r])
    w.rings((i,j)=>i===1?p.gold:i===2?p.edge:p.plate,[ring(.86,.054),ring(1,.092),ring(.91,.112),ring(.81,.121),ring(.01,.15)])
    w.gem(p.gold,[.158,-.146,0],.021,.131,.048)
    w.gem(p.hot,[.169,-.134,0],.019,.062,.026)
  }else if(!p.robe&&kind!=='archer'){
    w.gem(p.edge,[s*.099,-.123,0],.019,.077,.036)
  }
}
function fist(w,p,s,open){
  // The palm encloses the grip. Four ridges catch alternating strips of light.
  const glove=p.robe?p.slate:p.leather
  w.loft(glove,[[-.085,.04,.046],[-.046,.072,.058],[.045,.063,.07],[.081,.037,.05]],6)
  for(let i=0;i<4;i++){
    const y=.056-.037*i
    const x=s*(.052-abs(y)*.31)
    const z=open?-.043:.029
    w.rod(p.plate,[x,y,-.028],[x,y,z+.041],.022,.019,5)
    if(open){
      const q=[.039*s,y+.007,.065],t=[.012*s,.007+y*1.2,.127-i*.009],v=[-.023*s,y*1.21,.16-i*.014]
      w.rod(p.metal,[x,y,0],q,.017,.016,5)
      w.rod(p.gold,q,t,.017,.011,5)
      w.rod(p.edge,t,v,.012,.001,4)
    }else w.rod(p.metal,[x,y,.06],[-.021*s,y,.053],.022,.016,4)
  }
  w.rod(p.gold,[-.041*s,.043,-.025],[-.054*s,.014,.056],.027,.022,5)
}

function thigh(w,p,s,slim){
  w.loft(p.cloth,[[-.454,.073,.082],[-.347,.092,.099],[-.183,.113,.126],[-.051,.117,.144],[.044,.098,.102]],8)
  w.band(p.leather,-.294,.105,.112,.04)
  if(p.robe)return
  const plate=slim?p.lining:p.plate
  // Tassets flare away from the upper leg. The slit runs down the inside.
  for(let i=0;i<(slim?1:3);i++){
    const y=-.264+i*.069
    w.loft((l,j)=>l===0?p.gold:l===1?p.slate:plate,
      [[y,.119,.143,0,.023*s],[y+.012,.124,.15,0,.021*s],[y+.034,.123,.153,0,.019*s],[y+.13,.107,.145,0,.014*s]],
      9,0,(v,t,l)=>[v[0],v[1]+.041*max(-sin(t)*s,0)-.026*max(cos(t),0)**6,v[2]])
    w.gem(p.edge,[.025*s,y+.018,.151],.017,.027,.012)
  }
}
function shin(w,p,s,slim){
  w.loft(p.leather,[[-.428,.063,.079],[-.251,.081,.097,-.014],[-.1,.093,.093,-.011],[.033,.079,.09]],8)
  w.loft((i,j)=>i===0||i===3?p.gold:slim?p.slate:j===0||j===7?p.metal:p.plate,
    [[-.39,.074,.091],[-.362,.076,.094],[-.222,.087,.107,-.009],[-.09,.101,.102],[-.073,.096,.107]],8,0,
    (v,t,i)=>[v[0],v[1]+(i>2?.04:0)*cos(t),v[2]+.018*max(cos(t),0)**4])
  w.band(p.slate,-.314,.082,.103,.034)
  w.gem(p.gold,[0,-.011,.086],.105,.134,.043)
  w.gem(p.plate,[0,-.007,.106],.087,.116,.045)
  w.gem(p.metal,[0,-.009,.138],.029,.098,.021)
  if(!slim)w.sweep(p.gold,[[.059*s,-.095,.055],[.094*s,.008,.062],[.124*s,.1,.023]],
    [.018,.043,.001],[.016,.022,.0001])
}
function boot(w,p){
  w.loft((i,j)=>i===0?p.abyss:i===1?p.gold:i===2?p.slate:p.plate,
    [[-.096,.084,.163,.061],[-.067,.088,.17,.063],[-.061,.091,.171,.064],[-.013,.089,.163,.056],
      [.026,.076,.128,.046],[.054,.064,.079]],8,0,(v,t,i)=>[v[0],v[1],v[2]+max(0,cos(t))**4*(i===2||i===3?.018:0)])
  for(let i=0;i<2;i++){
    const h=.036-i*.028,z=.101+i*.056
    w.line(i===0?p.metal:p.slate,[[-.078,h-.055,z],[0,h,z+.026],[.078,h-.055,z]],.015)
  }
}

// Cloth vertices interpolate along a chain through their rest coordinates.
// Topology and heraldic inlays share the same deformation in the shader.
function chain(w,parent,name,start,step,count){
  const slots=[]
  for(let i=0;i<count;i++){
    const j=w.joint(i?slots[i-1]:parent,name+i,i?step:start)
    slots.push(j)
  }
  w.on(parent)
  return (xyz,t)=>{
    const v=min(1,max(0,t))*(count-1)
    const i=min(count-2,Math.floor(v))
    return [...xyz,slots[i],slots[i+1],v-i]
  }
}

function mantle(w,p,body,kind,tier){
  const full=p.role===1||p.priest||p.king||p.witch
  const long=full||p.hero||p.robe
  const span=p.light?.935:full?1.186:p.role===4?1.207:p.hero?1.126:long?1.32:.82
  const skin=chain(w,body,'mantle',[0,.5,-.146],[0,-span/3,-.071],4)
  const n=full?28:long?22:12
  const ink=p.role>0?p.cloth:full?p.lining:p.cloak
  const trim=p.hero?p.edge:full?p.gold:paint(0xf6bb62,.54,.21,.07)
  const edge=(u)=>abs(u)**2*(p.hero?.173:.08)+max(0,1-abs(u+.49)*18)*.209+
    max(0,1-abs(u-.66)*25)*.151+.035*sin(u*19.377+5)+.038*sin(u*43)+
    (p.role===4?max(0,1-abs(u)*4)*.492:p.role===0?.109*(.5+.5*sin(u*69)):0)
  const pt=(u,t,raise=0)=>{
    const hem=edge(u)*t**6
    const pleat=.022*sin(u*17.8+t*2.3)+.011*cos(u*27-t*3)
    const wind=t*t*.09*cos(2.85*u+1.45)+.045*t*Math.sin(t*6+u*1.35)
    const z=-.22-.107*sin(t*PI*.8)-t*.169+pleat*(.62+t*1.14)+wind+
      u*u*(.055*(1-t)-.01)-raise
    const width=p.light?.152+.101*t:full?.285+.363*t:p.hero?.218+.174*t:.205+.091*t
    const x=u*width+(p.light?.155+.084*t:p.role===1||p.role===4?.022*sin(5*t):p.hero?.095+.073*t+.032*sin(6*t):.068*t)
    const y=.514-span*t + hem - abs(u)*.054*(1-t) + .031*(p.hero?u:0)
    return skin([x,y,z],t)
  }
  // Deep, asymmetric folds get darker at the hem and gather under the clasp.
  const rows=[0,.046,.155,.258,.411,.569,.708,.819,.883,.899,.923,.94,1]
  const strips=rows.map(t=>Array.from({length:n+1},(_,j)=>pt(j*2/n-1,t)))
  w.rings((i,j)=>{
    const t=rows[i],u=(j+.5)*2/n-1
    let tone=ink
    if(j===0||j===n-1)tone=p.silk
    if(p.role>0&&abs(u)>.58&&abs(u)<.84)tone=p.cloak
    if((long&&i===8)||(full&&i===10))tone=trim
    if(full&&j===1||full&&j===n-2)tone=trim
    return tint(tone,(1.15-.68*t+.19*sin(u*17.8+t*2))*(i===0?.45:1))
  },strips,false,false)
  if(long){
    // A long-tailed sun in thread, built as ribbons over the same pleats.
    const stroke=(path,width=.016,c=trim)=>{
      const rows=path.map(([u,t,k=1],i)=>{
        const a=path[max(i-1,0)],b=path[min(i+1,path.length-1)]
        const dx=b[0]-a[0],dy=(b[1]-a[1])*3
        const q=width*k/(Math.hypot(dx,dy)||1)
        return [pt(u-dy*q,t+dx*q/3,.017),pt(u+dy*q,t-dx*q/3,.017)]
      })
      w.rings(c,rows,false,false)
    }
    if(p.role===1){
      for(const s of BOTH){
        stroke([[0,.087,.11],[s*.098,.31],[s*.044,.411],[0,.802,.13]],.039)
        stroke([[0,.292],[s*.277,.274],[s*.536,.313,.07]],.069)
        stroke([[0,.489,.08],[s*.301,.356],[s*.422,.259,.012]],.027)
      }
    }else if(p.role===2||p.role===4){
      for(const s of BOTH){
        stroke([[0,.185,.001],[s*.254,.385],[0,.35]],.036)
        stroke([[0,.219],[0,.653],[s*.184,.732,.001]],.024)
        for(let i=0;i<2;i++)stroke([[0,.476+.087*i],[s*.37,.356+.087*i,.13]],.041)
      }
    }else for(const s of BOTH){
      stroke([[0,.103,.15],[.102*s,.218],[.239*s,.316],[.185*s,.375],[0,.536,.36]],.023)
      stroke([[0,.169,.01],[.081*s,.287],[.055*s,.347],[0,.462,.1]],.046)
      for(let j=0;j<3;j++){
        const a=.31+.047*j
        stroke([[s*.177,a,.5],[s*(.34-.01*j),a-.009],[s*(.49-.045*j),a-.037],[s*(.65-.064*j),a-.1,0]],.027)
      }
      stroke([[0,.553,.001],[.065*s,.601],[0,.734,.001]],.031)
    }
    if(p.role===0&&tier>=1){
      for(const s of BOTH)stroke([[0,.569,.02],[s*.036,.601],[0,.672,.001]],.029,p.hot)
    }
    if(tier>=2||full){
      for(const s of BOTH){
        const pt=[]
        for(let i=0;i<=12;i++)pt.push([s*(.826+.026*cos(i*PI)),.08+.068*i,i===0?.01:1])
        stroke(pt,.021)
      }
    }
  }
}

function streamers(w,p,body){
  const skin=chain(w,body,'ribbon',[.095,.487,-.143],[.111,-.115,-.18],5)
  for(let j=0;j<2;j++){
    const long=j===0
    const rows=[]
    for(let i=0;i<=16;i++){
      const t=i/16,angle=t*8.65+j*1.85
      const x=.095+t*(long?.608:.516)+.06*sin(t*5.61)+j*t*.116
      const y=.49+t*(long?-.508:-.34)+.075*sin(t*6.75)-j*.014
      const z=-.15-t*(long?.729:.51)-.056*sin(angle+4)
      const wave=.5*sin(angle)+.11
      const row=[]
      for(const u of [-1,-.81,.09,.79,1]){
        const h=(long?.065:.037)*u
        const rip=i===16&&abs(u)<.8?.096:0
        row.push(skin([x+h*wave-rip*.35,y+h+rip*.25,z-h*wave+rip],t))
      }
      rows.push(row)
    }
    w.rings((i,j)=>i===13?p.gold:j===0||j===3?p.silk:tint(p.cloak,j===1?.81:1.12),rows,false,false)
  }
}

function gown(w,p,hips){
  const skin=chain(w,hips,'gown',[0,.094,0],[0,-.303,0],4)
  const loops=[.0,.106,.239,.53,.725,.815,.851,.9,1]
  const n=24
  const rows=loops.map(t=>Array.from({length:n+1},(_,j)=>{
    const a=TAU*j/n
    const zig=.088*(j%2)+.035*sin(189*j)+.021*cos(21*j)
    const r=.189+.18*t+cos(a*8+t*.51)*(.012+.028*t)
    return skin([r*sin(a),.135-t*(p.witch?1.158:1.006)+t**8*zig,r*.76*cos(a)-.15*t*t],t)
  }))
  w.rings((i,j)=>i===5?p.gold:j%6===0?p.cloak:j%3===0?p.slate:p.lining,rows,false,false)
  for(const s of BOTH){
    // A spectral tail floats beneath the heavy outer hem.
    w.sweep(p.hot,[[.104*s,-.22,0],[.089*s,-.527,-.032],[.147*s,-.832,-.14],[.211*s,-1.10,-.226]],
      [.053,.052,.035,.001],[.045,.043,.02,.001])
  }
}
function halo(w,p,body,kind){
  const y=.744
  w.joint(body,'crown',[0,y,-.239])
  const size=p.king?.517:p.witch?.422:p.priest?.46:.317
  const facets=p.boss?16:8
  const scale=p.boss?1:.58
  const ink=p.witch?p.hot:p.gold
  w.halo(ink,[0,0,0],size,.013,40)
  w.halo(p.gold,[0,0,-.007],size+.042,.006,40)
  if(p.king){
    const dark=paint(0x170e29,.91,.04)
    w.rod(dark,[0,0,-.046],[0,0,-.037],size-.074,size-.077,32)
    w.halo(p.hot,[0,0,-.031],size-.073,.019,40)
    for(let i=0;i<10;i++)w.halo(p.gold,[0,0,-.012],size-.037,.017,6,i*TAU/10,i*TAU/10+.42)
  }
  for(let i=0;i<facets;i++){
    const a=i*TAU/facets
    const pt=r=>[r*sin(a),r*cos(a),0]
    const h=i%4===0?.254:i%2===0?.175:.104
    const c=i%2?p.gold:ink
    w.sweep(c,[pt(size-.031),pt(size+.043),pt(size+h*scale)],
      [.001,.026*scale,.001],[.001,.026*scale,.001])
    if(i%2===0)w.gem(p.hot,pt(size+.034),.018,.023,.029)
  }
}
function widowWings(w,p,body,s){
  // Two pairs of spindle-thin limbs arc up behind the spectral veil.
  for(let j=0;j<2;j++){
    const joint=w.joint(body,'spindle'+s+':'+j,[s*.154,.41-j*.1,-.147])
    const path=[[0,0,0],[.22*s,.045,-.147],[.48*s,.263-j*.136,-.193],[.66*s,.581-j*.385,-.235]]
    w.sweep((i,j)=>j%2?p.plate:p.metal,path,[.074,.071,.051,.036],[.08,.062,.041,.019])
    for(const i of [1,3]){
      w.gem(p.gold,path[i],.07,.081,.058)
      w.gem(p.hot,add(path[i],[0,0,.048]),.039,.044,.031)
    }
    w.joint(joint,'talon'+s+':'+j,path[3])
    const hook=[[0,0,0],[.151*s,-.076,.045],[.221*s,-.315,.198],[.207*s,-.52,.317],[.139*s,-.705,.399]]
    w.sweep((i,k)=>k%2?p.edge:p.plate,hook,[.06,.077,.056,.037,.001],[.043,.05,.032,.019,.001])
    w.line(p.hot,hook.slice(1).map(q=>add(q,[.028*s,0,0])),.009)
  }
}
function quiver(w,p){
  const a=[.092,.078,-.24], b=[-.217,.529,-.238]
  w.rod(p.wood,a,b,.078,.112,8)
  w.rod(p.gold,[-.199,.493,-.238],b,.112,.116,8)
  for(let i=0;i<5;i++){
    const t=TAU*i/5
    const c=[b[0]+.066*sin(t),b[1],b[2]+.061*cos(t)]
    const d=add(c,[-.116,.19+i*.009,0])
    w.rod(p.edge,c,d,.008,.008,4)
    w.rod(p.cloak,add(d,[.045,-.079,0]),d,.013,.033,4)
  }
}

// Masks carry the most legible class cue when a foe is closing from the front.
function mask(w,p,kind){
  if(kind==='seer'){
    // A faceless porcelain shell with a vertical, floating eye.
    w.loft(p.abyss,[[-.032,.016,.033,.129],[.053,.109,.059,.162],
      [.153,.148,.069,.16],[.206,.11,.046,.147],[.254,.046,.018,.14]],8)
    w.gem(p.gold,[0,.127,.225],.066,.13,.024)
    w.gem(p.hot,[0,.128,.244],.051,.094,.019)
    w.gem(p.abyss,[0,.131,.261],.014,.074,.01)
    for(const s of BOTH){
      w.line(p.edge,[[0,.021,.19],[s*.095,.131,.213],[s*.078,.217,.186]],.007)
      w.gem(p.eye,[s*.098,.131,.214],.012,.018,.01)
    }
  }else if(kind==='duelist'){
    // Twin bone mandibles and swept blade-like cheek guards.
    for(const s of BOTH){
      const strip=[[.012*s,.007,.199],[.088*s,.064,.179],[.158*s,.116,.129],[.242*s,.224,.05]]
      w.sweep(p.bone,strip,[.013,.033,.036,.001],[.006,.017,.019,.001])
      w.sweep(p.gold,strip.map(([x,y,z])=>[x*1.05,y-.034,z-.02]),[.016,.025,.022,.001],[.008,.013,.014,.001])
      w.rod(p.bone,[s*.079,.049,.194],[s*.054,-.064,.176],.023,.001)
      w.sweep(p.bone,[[0,.146,.199],[.083*s,.179,.155],[.147*s,.216,.118]],
        [.013,.037,.001],[.011,.016,.001])
    }
    w.gem(p.hot,[0,.193,.192],.018,.052,.017)
  }else if(kind==='maul'){
    // A furnace grate over a deep ember bed.
    const shade=tint(p.hot,.29)
    w.loft(p.slate,[[.006,.123,.166,.029],[.082,.157,.183,.03],[.211,.151,.184,.014]],8)
    w.band(p.gold,.014,.134,.173,.033,.043)
    w.band(p.metal,.194,.165,.2,.04,.014)
    for(let i=-2;i<=2;i++){
      const x=i*.045,z=.22-.012*abs(i)
      const a=[x,.041+.006*abs(i),z],b=[x,.169,z]
      w.rod(shade,a,b,.016,.015,5)
      w.gem(p.hot,[x,.132,z+.012],.012,.036,.013)
    }
    w.band(p.gold,.247,.156,.171,.025)
  }else if(kind==='archer'){
    // Slender bird mask and an asymmetric quill.
    w.sweep(p.metal,[[0,.125,.204],[0,.067,.21],[0,.017,.255],[0,-.056,.251]],
      [.02,.051,.025,.001],[.014,.016,.021,.001])
    w.sweep(p.gold,[[.106,.128,.114],[.193,.192,.032],[.236,.333,-.083],[.228,.467,-.117]],
      [.015,.031,.037,.001],[.016,.016,.015,.001])
  }else if(p.witch){
    for(const s of BOTH){
      w.gem(p.hot,[.082*s,.075,.171],.019,.034,.014)
      w.gem(p.hot,[.119*s,.041,.135],.011,.019,.017)
      w.sweep(p.edge,[[.066*s,.043,.155],[.046*s,-.041,.188],[.014*s,-.094,.165]],
        [.011,.013,.001],[.008,.009,.001])
    }
  }
}

function pendant(w,p,kind){
  if(kind==='maul'){
    for(const s of BOTH){
      w.line(p.gold,[[.149*s,.437,.131],[.168*s,.292,.162],[.136*s,.155,.147]],.021,5)
      for(let j=0;j<3;j++){
        w.gem(p.edge,[s*(.129+j*.018),.174+.078*j,.171],.031,.031,.026)
      }
    }
  }else if(p.priest){
    for(const s of BOTH){
      const a=[.194*s,.452,.139],b=[.161*s,.297,.18],c=[.133*s,.146,.143],d=[.113*s,.003,.142]
      w.sweep(p.cloak,[a,b,c,d],[.053,.048,.046,.044],[.018,.016,.024,.021])
      w.line(p.edge,[a,b,c,d].map(([x,y,z])=>[x,y,z+.019]),.009)
      w.gem(p.gold,add(b,[0,0,.021]),.047,.059,.019)
      for(let i=0;i<6;i++){
        const u=(i+.36)/6
        w.gem(p.edge,[.19*s*u,.106+.173*u*u,.171+.026*sin(u*PI)],.019,.022,.021)
      }
    }
    w.gem(p.hot,[0,.103,.18],.033,.042,.021)
  }else if(p.king){
    const path=[[-.226,.35,.102],[-.119,.248,.19],[0,.163,.21],[.112,.214,.202],[.247,.371,.093]]
    w.line(p.gold,path,.017,6)
    for(const [x,y,z] of path)w.gem(p.hot,[x,y,z+.013],.029,.053,.021)
  }
}

function tabard(w,p,hips,kind){
  const long=p.role===1||p.boss||kind==='maul'
  const span=long?.615:.337,width=long?.116:.086
  const cloth=kind==='maul'?p.leather:p.hero?p.cloak:p.lining
  w.joint(hips,'tabard',[0,.034,.176])
  const sections=[0,.15,.45,.729,.759,.887,1]
  const rows=sections.map(t=>[-1,-.875,0,.875,1].map(u=>[
    width*u*(1+t*.163),-.004-t*span+.094*abs(u)*t**7,
    .033*t-.019*abs(u)+.012*cos(t*4+u)
  ]))
  w.rings((i,j)=>i===3||j===0||j===3?p.gold:tint(cloth,.854-.051*i),rows,false,false)
  w.gem(p.gold,[0,-.322*span,.035],width*.38,span*.178,.011)
  w.gem(p.slate,[0,-.322*span,.041],width*.237,span*.123,.009)
}

function flask(w,p){
  const potion=paint(0xff3523,.14,.11,1.46)
  w.loft(potion,[[-.064,.043],[-.039,.07],[.039,.07],[.092,.033]],8)
  w.band(p.gold,-.061,.059,.059,.037)
  w.rod(p.edge,[0,.075,0],[0,.149,0],.031,.026)
  w.band(p.gold,.137,.035,.035,.024)
  for(const s of BOTH)w.gem(p.gold,[s*.071,-.002,0],.011,.06,.026)
}

function targe(w,p){
  const rings=[.06,.107,.147,.173,.181,.178,.19].map((x,i)=>{
    const radius=[.17,.272,.276,.239,.222,.123,.01][i]
    return Array.from({length:12},(_,j)=>{
      const a=j*TAU/12
      return [x,-.137+cos(a)*radius,sin(a)*radius]
    })
  })
  w.rings((i,j)=>i===2?p.gold:i===3?p.edge:i===5?p.metal:j%2?p.plate:p.slate,rings)
  for(let i=0;i<8;i++){
    const a=TAU*i/8
    w.gem(p.gold,[.179,-.137+cos(a)*.193,sin(a)*.193],.017,.024,.023)
  }
  w.gem(p.gold,[.187,-.137,0],.043,.151,.118)
  w.gem(p.hot,[.217,-.137,0],.036,.094,.06)
}

export function tailor(options){
  const {kind,tier,weapon,role=0}=options
  const base=dyes(options),w=new Workshop()
  if(base.hero)livery(base,role)
  const dressing=slot=>outfitPaint(base,finish(options.gear?.[slot],slot,role))
  const p=dressing('chest'),head=dressing('helm'),feet=dressing('boots'),armament=dressing('weapon')
  const slim=p.light||p.robe||kind==='duelist'||kind==='archer'
  const broad=p.role===1||kind==='maul'||p.king||p.priest
  const sh=broad?.298:slim?.247:.271
  const spaulder=.434
  Object.assign(w.data,{sh,spaulder,floating:p.robe})
  const hips=w.joint(null,'hips',[0,.975,0])
  belt(w,p)
  if(p.hero)charm(w,dressing('charm'))
  if(p.hero&&!p.light||p.priest||p.king||kind==='maul')tabard(w,p,hips,kind)
  if(p.hero){
    w.joint(hips,'bottle',[.226,-.022,.086])
    flask(w,p)
  }
  if(p.robe)gown(w,p,hips)
  const spine=w.joint(hips,'body',[0,.082,0])
  body(w,p,kind)
  if(p.hero)insignia(w,p,tier)
  pendant(w,p,kind)
  if(p.role===1)aureole(w,p,tier)
  if(p.role===2)huntingQuiver(w,p)
  if(kind==='archer')quiver(w,p)
  else if(p.role===3)streamers(w,p,spine)
  else if(kind!=='duelist'&&kind!=='maul')mantle(w,p,spine,kind,tier)
  if(p.role===0||kind==='duelist')streamers(w,p,spine)
  if(p.boss||p.elite||p.robe)halo(w,p,spine,kind)
  w.joint(spine,'head',[0,.57,0])
  helm(w,head,kind,tier)
  if(p.hero)coronet(w,head)
  if(p.hero&&role!==1)headgear(w,head,tier)
  mask(w,head,kind)
  for(const s of BOTH){
    if(p.witch)widowWings(w,p,spine,s)
    if(!p.robe){
      w.joint(hips,'thigh'+s,[.114*s,0,0])
      thigh(w,p,s,slim)
      w.joint(w.current,'shin'+s,[0,-.455,0])
      shin(w,feet,s,slim)
      if(p.hero)greave(w,feet,s)
      w.joint(w.current,'foot'+s,[0,-.425,0])
      boot(w,feet)
    }
    w.joint(spine,'plate'+s,[s*sh,spaulder,0])
    shoulder(w,p,kind,tier,s)
    w.joint(spine,'arm'+s,[s*sh,spaulder,0])
    arm(w,p,s)
    w.joint(w.current,'elbow'+s,[0,-.327,0])
    gauntlet(w,p,s,kind)
    if(s===1&&kind==='guard')targe(w,p)
    const hand=w.joint(w.current,'hand'+s,[0,-.32,0])
    const equipped=s===-1||kind==='duelist'
    fist(w,p,s,p.robe&&!equipped)
    if(p.role===2){
      if(s===1)Object.assign(w.data,recurve(w,armament,weapon,tier))
    }else if(p.role===3){
      const spec=knife(w,armament,weapon,tier,s)
      if(s===-1)Object.assign(w.data,spec,{weaponBone:'hand-1'})
      else w.data.offhand=spec
    }else if(p.role===1){
      if(s===-1)Object.assign(w.data,warhammer(w,armament,weapon,tier),{weaponBone:'hand-1'})
      else kite(w,p,tier)
    }else if(p.role===4){
      if(s===-1)Object.assign(w.data,lance(w,armament,weapon,tier),{weaponBone:'hand-1'})
    }else if(equipped){
      const spec=arsenal(w,armament,kind,weapon,tier,s)
      if(s===-1)Object.assign(w.data,spec,{weaponBone:'hand-1'})
    }else if(p.robe){
      w.gem(p.hot,[0,.21,0],.109,.154,.096)
      w.halo(p.gold,[0,.21,0],.144,.011,20)
      w.halo(p.hot,[0,.21,0],.149,.009,20,0,TAU,1.06)
    }
    if(p.hero&&s===1){
      w.joint(hand,'flask')
      flask(w,p)
    }
  }
  return w.finish()
}
