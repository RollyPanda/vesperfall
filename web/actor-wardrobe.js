// The armor finish and ornaments are local to a slot. Bake them with the
// rest of the body so matching figures still share one geometry and one draw.
import {paint,tint,TAU} from './actor-mesh.js'
import {armorSet} from './classes.js'
import {MAX_FORGE,RARITY_COLORS,SLOTS} from './armory.js'

const sides=[-1,1]
export function gearKey(gear){
  if(!gear)return ''
  let key=''
  for(const slot of SLOTS){
    const item=gear[slot]
    key+=item?'|'+item.key+':'+(item.rarity||0)+':'+(item.rank||0)+':'+(item.rune||''):'|'
  }
  return key
}

// Shield, wind and Echo are the three two/three-piece set families. Their
// silhouettes vary by item, while the alloys can be recognized across classes.
const alloys={
  shield:[0x244570,0x7cadd3,0x46deff],
  wind:  [0x713033,0xd27a57,0xff7832],
  echo:  [0x483268,0xa884d3,0xca81ff],
  swift: [0x24534e,0x99c7af,0x57ffab]
}
const weaponFinish=['swift','shield','wind','echo']
const relics={
  s6:0xffb352,t0:0xff2d53,t1:0x87ddff,t2:0xff5f25,t3:0x42f5e5,
  t4:0xffcc58,t5:0xffedbb,abbot:0xff9d21,widow:0xf682ff,regent:0x8bfaff
}
const runes={
  cinder:0xff5725,fault:0xffcb45,sight:0x97f569,glass:0xa1f4ff,heart:0xff3861,
  briar:0x22cd7d,wing:0x72deff,comet:0x5282ff,song:0xf67bfa,tide:0x20ffdf
}
const trims=RARITY_COLORS.map(color=>parseInt(color.slice(1),16))

// Hex colors are also the source for the compatibility renderer's ramps.
export function finish(item,slot,role){
  if(!item?.key)return null
  const {key,rarity=0,rank=0,rune}=item
  const charm=slot==='charm'
  const starter=key[0]==='s'
  if(starter&&!rank&&!rune&&!charm)return null
  const pattern=starter||charm?-1:parseInt(key[1],12)
  const family=slot==='weapon'?weaponFinish[pattern%4]:armorSet({role},{key,slot})?.icon
  if(!starter&&!charm&&!family)return null
  const [plate,metal,glow]=alloys[family]||[]
  return {key,pattern,plate,metal,rank,rarity,trim:trims[rarity],light:runes[rune]||relics[key]||glow}
}

const mix=(a,b,n)=>a.map((v,i)=>v+(b[i]-v)*n)
export function outfitPaint(base,f){
  if(!f)return base
  const {plate,metal,pattern,rank,rarity,trim,light}=f
  const p={...base,finish:f}
  const burnish=Math.min(1,rank/MAX_FORGE)
  const gleam=1+burnish*.52
  // Keep the original dye, class underlayer and eye slits recognizable.
  if(plate){
    const alloy=paint(plate,.41-.12*burnish,.54)
    const silver=paint(metal,.33-.09*burnish,.55)
    const k=pattern>=3?.88:.7
    p.plate=mix(base.plate,alloy,k)
    p.metal=mix(base.metal,silver,k)
    p.slate=tint(p.plate,.42)
    p.cloth=mix(base.cloth,paint(plate,.86,.06),.42)
    p.lining=mix(base.lining,tint(p.cloth,.81),.82)
    p.leather=mix(base.leather,paint(plate,.72,.09),.5)
    p.wood=tint(p.leather,.9)
    p.bone=mix(base.bone,silver,.36)
    p.blade=mix(silver,paint(0xd4edfc,.24,.65),.36)
  }
  if(light)p.hot=paint(light,.23,.16,1.63+burnish*.7)
  p.hot=tint(p.hot,gleam)
  const trimColor=paint(trim,.32-.1*burnish,.57)
  p.edge=tint(mix(base.edge,trimColor,rarity?.85:.42),gleam)
  p.gold=tint(mix(base.gold,trimColor,rarity?.43:.17),gleam)
  return p
}

// The brow sits above the visor for all five head shapes. Side pieces sweep
// back from the temple so a helmet change never covers the eyes or the beak.
export function coronet(w,p){
  const type=p.finish?.pattern
  if(type==null||type<0)return
  const z=p.light?.231:p.role===1?.198:.175
  for(const s of sides){
    const branch=([x,y,d])=>[x*s,y,d]
    if(type===0||type===2){
      // Kestrel and moth crests. The longer pair has a second split tip.
      const wide=type===2
      const fan=[[.105,.207,.124],[.189,.262,.094],[wide?.269:.231,.312,.008],
        [wide?.341:.247,wide?.375:.496,-.084]].map(branch)
      w.sweep((i,j)=>j%2?p.metal:p.gold,fan,[.013,.056,.048,.001],[.022,.035,.017,.001])
      w.line(p.edge,fan.slice(1),.009)
      if(wide)w.sweep(p.metal,[[.151,.184,.074],[.23,.193,.059],[.303,.261,-.01]].map(branch),
        [.023,.043,.001],[.025,.02,.003])
    }else if(type===1||type===4){
      // A pair of lunar paths or a completely open three-tined thorn crown.
      const thorn=type===4
      const spine=[[0,.221,z],[.097,.224,z-.007],[.153,.259,.109],[.161,.286,.031]].map(branch)
      w.sweep(p.gold,spine,[.023,.034,.027,.009],[.025,.031,.026,.01])
      if(thorn){
        for(const x of [.077,.141]){
          const a=x>.1
          w.sweep(a?p.edge:p.metal,[[x,.232,a?.117:z],[x+.036,.337,.11],[x+.067,a?.447:.408,.11]].map(branch),
            [.021,.032,.001],[.015,.018,.001])
        }
      }else{
        w.sweep(p.edge,[[.055,.225,z],[.115,.309,.157],[.098,.404,.112],[.034,.469,.073]].map(branch),
          [.01,.034,.024,.001],[.012,.02,.012,.001])
      }
    }else if(type===3){
      // Thick crest and cheek bar on a siege mask.
      const guard=[[.127,.188,.106],[.196,.216,.062],[.248,.281,-.012],[.258,.359,.033]].map(branch)
      w.sweep((i,j)=>i===0?p.gold:j%2?p.plate:p.metal,guard,[.029,.079,.058,.002],[.037,.052,.041,.003])
      w.line(p.gold,[[.082,.011,.182],[.131,.076,.149],[.174,.117,.098]].map(branch),.017)
      w.gem(p.hot,branch([.162,.154,.117]),.017,.049,.015)
    }else{
      const jewel=[[.012,.253,z],[.087,.323,z-.012],[.125,.407,.119]].map(branch)
      w.sweep(p.gold,jewel,[.012,.045,.001],[.016,.024,.001])
      w.gem(p.hot,branch([.079,.322,z+.005]),.021,.04,.014)
    }
  }
  if(type!==3){
    const y=type===5?.34:.249
    w.gem(p.gold,[0,y,z+.013],.062,type===5?.13:.076,.035)
    w.gem(p.hot,[0,y,z+.035],.033,type===5?.094:.045,.027)
  }
}

// Each pauldron is mounted to its own articulated overhang.
export function pauldronTrim(w,p,s,k){
  const type=p.finish?.pattern
  if(type==null||type<0)return
  const pt=(x,y,z)=>[s*x*k,y*k,z*k]
  if(type===0||type===4){
    const fluted=type===4
    for(let i=0;i<(fluted?2:1);i++){
      const h=-.06-i*.057
      // Overlapping tassets protect the outside of the upper arm.
      const border=[[.068,.129],[.164,.087],[.193,0],[.164,-.087],[.068,-.129]]
      const row=(y,off)=>border.map(([x,z])=>pt(x+off,h+y-.027*(1-Math.abs(z)/.129),z))
      w.rings((j,l)=>j===1?p.edge:l===0||l===3?p.metal:p.plate,
        [row(.103,-.043),row(.015,.005),row(0,0)],false,false)
    }
    w.gem(p.hot,pt(.15,-.047,.112),.018,.039,.017)
  }else if(type===1){
    const c=pt(.071,.008,.204)
    w.halo(p.edge,c,.078*k,.012,12)
    for(const sign of sides)w.gem(p.hot,pt(.071+sign*.079,.008,.206),.01,.019,.01)
    w.gem(p.gold,pt(.071,-.088,.204),.021,.064,.018)
    w.gem(p.hot,pt(.071,-.094,.215),.016,.035,.016)
  }else if(type===2){
    for(let i=0;i<3;i++){
      const z=.109-i*.1,j=i*.024
      const barb=[pt(.074,.019,z),pt(.147,.069,z),pt(.24,.104+j,z-.049),pt(.273,.189+j,z-.15)]
      w.sweep((l,q)=>l===0?p.gold:q%2?p.plate:p.metal,barb,[.044,.051,.026,.001],[.039,.046,.027,.001])
      w.gem(p.hot,pt(.162,.067,z+.021),.017,.033,.018)
    }
  }else{
    for(let i=0;i<3;i++){
      const rise=type===3?.288:.17
      const fan=[pt(.083,.018,.138),pt(.181,.077-.033*i,.087),pt(.262+i*.009,rise*.63-.054*i,-.003),
        pt(.304+i*.024,rise-.089*i,-.117-i*.04)]
      w.sweep((j,l)=>j===0?p.gold:l%2?p.metal:i===0?p.edge:p.plate,fan,
        [.014,.044,.036,.001],[.013,.026,.019,.001])
      if(type===5)w.gem(p.hot,fan[2],.018,.037,.024)
    }
  }
}

export function greave(w,p,s){
  const type=p.finish?.pattern
  if(type==null||type<0)return
  const map=path=>path.map(([x,y,z])=>[x*s,y,z])
  if(type===0||type===4){
    // A raised heel spur on the upper shoe.
    for(let i=0;i<2;i++){
      const y=type===0?-.267:-.364
      const v=map([[.061,y,.047],[.092,y+.026,-.033],[.098,y+.066+i*.029,-.135],[.119,y+.111+i*.069,-.241+i*.046]])
      w.sweep(i?p.edge:p.metal,v,[.018,.037,.034,.001],[.024,.025,.013,.001],[1,0,0])
    }
    w.gem(p.hot,[.091*s,type===0?-.244:-.34,-.012],.018,.03,.023)
  }else if(type===1||type===3){
    const rib=type===3
    w.band(p.edge,-.186,.101,.128,.045,-.005,0,6)
    w.gem(p.gold,[0,-.205,.121],.049,rib?.15:.089,.019)
    w.gem(p.hot,[0,-.205,.133],.021,rib?.116:.048,.013)
    if(rib)w.line(p.metal,map([[.044,-.093,.079],[.043,-.216,.095],[.031,-.34,.095]]),.014)
  }else{
    const ridge=type===2
    w.sweep((i,j)=>j%2?p.metal:p.plate,map([[.07,-.243,.062],[.107,-.103,.063],[.132,.018,.025],
      ridge?[.179,.184,-.075]:[.126,.088,-.044]]),[.015,.054,.046,.001],[.019,.037,.029,.001])
    w.gem(p.gold,[0,-.02,.165],.064,.09,.014)
    w.gem(p.hot,[0,-.018,.176],.029,.057,.014)
    if(!ridge)w.band(p.metal,-.266,.095,.121,.067,0,0,6)
  }
}

// A small guard at the ferrule, below the striking part of the weapon. The
// same smith's mark appears at both ends of a bow and on paired knives.
export function quillon(w,p,y,k=1,vertical=1){
  const type=p.finish?.pattern
  if(type==null||type<0)return
  for(const s of sides){
    const pt=(x,dy,z=0)=>[s*k*x,y+vertical*k*dy,z*k]
    switch(type%4){
      case 0:{
        const barb=[pt(.026,0),pt(.142,.039),pt(.224,.129),pt(.251,.233)]
        w.sweep((i,j)=>i===0?p.gold:j%2?p.metal:p.edge,barb,
          [.028*k,.041*k,.024*k,.002],[.038*k,.033*k,.019*k,.002])
        w.line(p.hot,barb.slice(1),.006*k)
        break
      }
      case 1:{
        const rim=[pt(.021,.018),pt(.109,.063),pt(.156,.026),pt(.173,-.059),pt(.095,-.163)]
        w.sweep(p.gold,rim,[.017*k,.03*k,.027*k,.02*k,.001],[.019*k,.036*k,.021*k,.016*k,.001])
        w.gem(p.hot,rim[2],.027*k,.052*k,.033*k)
        break
      }
      case 2:{
        const wedge=[pt(.034,.002),pt(.138,.03),pt(.209,.026),pt(.247,.145)]
        w.sweep((i,j)=>i===1?p.gold:j%2?p.plate:p.edge,wedge,
          [.023*k,.068*k,.062*k,.001],[.038*k,.061*k,.043*k,.001])
        w.gem(p.hot,wedge[1],.031*k,.047*k,.068*k)
        break
      }
      case 3:{
        const prong=[pt(.017,.012),pt(.12,.044),pt(.157,.124),pt(.096,.248)]
        w.sweep(p.edge,prong,[.013*k,.022*k,.025*k,.001],[.017*k,.028*k,.022*k,.001])
        w.gem(p.hot,pt(.107,.163),.024*k,.065*k,.026*k)
      }
    }
  }
}

// A slot for jewelry on the hip opposite the flask. Follow the rigid belt,
// keeping the charm clear of the moving tabard and the swinging forearm.
export function charm(w,p){
  if(!p.finish)return
  const key=p.finish.key
  const x=-.143,y=-.062,z=.227
  const pt=(dx,dy,dz=0)=>[x+dx,y+dy,z+dz]
  const shape=(color,rows,n=6)=>w.loft(color,rows.map(([v,r,d=r])=>[y+v,r,d,z,x]),n)
  w.line(p.gold,[[-.141,.093,.099],[-.133,.052,.17],pt(0,.062)],.014)
  w.gem(p.edge,pt(0,.061),.023,.027,.022)
  if(key==='s6'||key==='abbot'){
    // Copper bell and its much larger, firelit reliquary counterpart.
    const boss=key==='abbot'
    const copper=boss?p.gold:paint(0xc47a54,.37,.7)
    shape((i,j)=>i===1?p.edge:i===3?p.gold:boss&&j%2?p.plate:copper,
      [[-.057,.059],[-.047,.067],[-.034,.055],[.019,.043],[.044,.029],[.051,.012]])
    w.gem(p.hot,pt(0,-.006,.049),.019,.029,.013)
    if(boss){
      w.gem(p.hot,pt(0,-.067),.024,.047,.027)
      for(const s of sides)w.sweep(p.edge,[pt(.024*s,.027),pt(.072*s,.048),pt(.096*s,.118)],
        [.022,.029,.001],[.016,.017,.001])
    }
  }else if(key==='t1'){
    w.rod(p.metal,pt(0,-.124),pt(0,.034),.015,.017,5)
    for(const s of sides){
      w.line(p.edge,[pt(0,.036),pt(.036*s,.015),pt(.036*s,-.065)],.014,5)
      w.gem(p.hot,pt(.036*s,-.066),.017,.031,.017)
    }
  }else if(key==='t3'){
    shape((i,j)=>i===1||i===2?p.hot:p.gold,[
      [-.082,.047],[-.066,.046],[-.007,.009],[.05,.045],[.063,.048]
    ])
    for(const s of sides)w.rod(p.edge,pt(.044*s,.051),pt(.044*s,-.072),.009,.009,4)
  }else if(key==='t5'){
    w.sweep(p.bone,[pt(0,.038),pt(0,-.012),pt(.012,-.073),pt(.062,-.118)],
      [.037,.046,.028,.001],[.032,.037,.022,.001])
    shape(p.gold,[[.015,.052],[.042,.05],[.058,.019]])
    w.gem(p.hot,pt(0,.029,.045),.017,.024,.012)
  }else if(key==='t2'||key==='t4'){
    const seal=key==='t2'
    w.rod(seal?paint(0xb22d28,.72,.01):p.gold,pt(0,0,-.018),pt(0,0,.016),.073,.066,10)
    w.halo(p.edge,pt(0,0,.018),.05,.009,12)
    w.gem(p.hot,pt(0,0,.021),.025,.041,.013)
    if(seal)for(const s of sides)w.sweep(p.cloak,[pt(0,-.028),pt(.025*s,-.081),pt(.046*s,-.128)],
      [.014,.022,.008],[.009,.008,.002])
  }else if(key==='regent'){
    shape(p.gold,[[-.059,.062],[-.046,.073],[-.031,.071],[.003,.052]])
    for(let i=0;i<5;i++){
      const a=TAU*i/5
      w.rod(p.edge,pt(.049*Math.sin(a),-.02,.049*Math.cos(a)),
        pt(.081*Math.sin(a),.081,.081*Math.cos(a)),.028,.002,4)
    }
    w.gem(p.hot,pt(0,.017),.041,.065,.041)
    w.gem(p.hot,pt(0,-.072),.024,.041,.027)
  }else{
    // A silver ring with two pins marks the Widow's spindle.
    if(key==='widow'){
      w.halo(p.edge,pt(0,-.016),.081,.009,16)
      for(const s of sides)w.gem(p.hot,pt(.082*s,-.016),.012,.022,.013)
    }
    w.gem(p.gold,pt(0,-.014),.072,.097,.033)
    w.gem(p.slate,pt(0,-.014,.018),.059,.078,.023)
    w.gem(p.hot,pt(0,-.014,.041),.04,.06,.019)
    w.gem(p.edge,pt(-.012,.002,.056),.009,.014,.007)
  }
}
