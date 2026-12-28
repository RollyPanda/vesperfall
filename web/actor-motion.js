import * as T from 'three'
import {TAU} from './actor-mesh.js'

const {PI,sin,cos,abs,max,min,sqrt,atan2}=Math
const DOWN=new T.Vector3(0,-1,0)
const UP_AXIS=new T.Vector3(0,1,0)
const clamp=t=>max(0,min(1,t))
const mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,t)=>{
  const k=clamp((t-a)/(b-a))
  return k*k*(3-2*k)
}

// Two-bone IK in the common parent's basis. Each extremity has a separately
// oriented socket, so thrusts, bow aim, and planted feet survive torso twist.
function limb(base,mid,end,a,b,s,leg=false){
  const origin=base.position
  const axis=new T.Vector3(),bend=new T.Vector3(),elbow=new T.Vector3(),dir=new T.Vector3()
  const q=new T.Quaternion(),inv=new T.Quaternion()
  return (target,rotation,out=s)=>{
    axis.subVectors(target,origin)
    const r=max(.001,axis.length())
    axis.multiplyScalar(1/r)
    const d=max(abs(a-b)+.001,min(a+b-.001,r))
    const x=(a*a-b*b+d*d)/(2*d)
    const h=sqrt(max(0,a*a-x*x))
    // Point knees ahead of the body and elbows away from the ribcage.
    if(leg)bend.set(.29*out,.08,1)
    else bend.set(.71*out,-.83,-.94)
    bend.addScaledVector(axis,-bend.dot(axis)).normalize()
    elbow.copy(axis).multiplyScalar(x).addScaledVector(bend,h)
    dir.copy(elbow).normalize()
    base.quaternion.setFromUnitVectors(DOWN,dir)
    dir.copy(axis).multiplyScalar(d).sub(elbow).normalize()
    q.setFromUnitVectors(DOWN,dir)
    mid.quaternion.copy(base.quaternion).invert().multiply(q)
    end.quaternion.copy(inv.copy(q).invert()).multiply(rotation)
  }
}

// Arm channels: palm x, y, z in ribcage space, azimuth, elevation, blade twist.
// Then torso yaw, pitch, lateral lean, pelvis drop, drive, lateral weight.
// The attack window is one continuous arc through the contact key.
const RAISE=[-.572,.548,-.036,-1.618,.516,-.71, -.60,-.118,.076,.086,-.112,-.049]
const STRIKE=[-.143,.293,.604,-.184,.089,-1.2, .178,.202,-.072,.091,.152,-.026]
const CUT=[.197,.133,.344,1.45,-.235,-1.47, .92,.188,-.16,.144,.178,.078]
const REVERSE=[.199,.093,.357,1.56,-.334,-1.54, .89,.197,-.126,.119,.024,.067]
const UP=[-.14,.22,.6,.17,.194,-1.12, -.186,.176,.068,.102,.17,-.006]
const LIFT=[-.619,.54,.081,-1.74,.427,-.52, -.662,-.125,.132,.06,.09,-.067]
const OVER=[-.235,.873,.126,-2.71,1.14,-.184, -.437,-.185,.118,.048,-.147,-.069]
const CHOP=[-.129,.323,.582,-.182,.14,.06, .183,.315,-.041,.093,.152,-.022]
const SMASH=[-.051,.074,.486,.038,-.084,.08, .193,.391,-.068,.234,.222,.046]
const THRUST=[-.46,.167,.039,.06,.191,.16, -.643,-.118,.113,.14,-.154,-.076]
const PIERCE=[-.184,.291,.601,-.342,.196,.15, .379,.254,-.053,.138,.245,-.027]
const THROUGH=[-.161,.221,.558,-.282,.301,.29,.39,.254,-.064,.177,.27,-.049]
const SWEEP=[-.509,.739,.021,-2.266,1.05,-.47, -.69,-.134,.108,.15,-.19,-.097]
const CLEAVE=[-.163,.378,.611,-.226,.079,-.78, .206,.257,-.11,.129,.238,-.058]
const END=[.106,.136,.48,1.099,-.166,-1.33, 1.167,.221,-.108,.167,.18,.109]
const CLIPS=[[RAISE,STRIKE,CUT],[REVERSE,UP,LIFT],[OVER,CHOP,SMASH],
  [THRUST,PIERCE,THROUGH],[SWEEP,CLEAVE,END]]
const SPELLS=new Set(['rain','fan','arrow','orbs','summon','spiral','siphon'])
const MELEE={rush:3,crush:2,nova:2,cleave:4,riposte:1}
const INVOKE=[-.524,.838,.293,-.755,1.275,-.36,-.217,-.217,.127,.058,-.115,-.023]
const SPLIT=[-.729,.462,.035,-1.29,.537,-.51,.045,-.126,-.038,.119,-.137,.083]
const GUARD=[-.325,.194,.345,.73,.968,-.255,-.322,.181,.071,.122,-.015,-.03]
const SHIELD=[.169,.305,.511,-.15,1.18,-.273]
const LEAN=[.106,.24,.447,-.176,1.048,-.52]
const OPEN=[.669,.271,.031,1.24,.356,.17]
const FOLD=[-.304,.081,.406,-1.571,.0,-.085,.011,.893,-.021,.30,.023,0]
const AIM=[-.132,.513,.262,.227,.029,PI,-.22,.065,.025,.096,-.046,.026]
const MAGIC=[-.657,.632,.275,-.264,.954,.052,-.415,-.108,-.08,.06,-.141,-.09]
const RELEASE=[-.425,.293,.601,-.029,.402,.026,.107,.255,-.008,.053,.173,-.017]
const DRINK=[-.353,.024,.176,-1.43,-.321,.09,-.102,-.12,.015,.015,-.028,-.017]
// Alternate paired dagger cuts use mirrored shoulder and weight transfers.
const KNIVES=[
  [-.595,.371,-.257,-1.31,.257,-.76,-.744,-.078,.102,.148,-.112,-.084],
  [-.138,.267,.621,-.19,.097,-1.33,.232,.217,-.078,.166,.254,-.021],
  [.148,.091,.393,1.55,-.28,-1.31,.852,.338,-.126,.201,.222,.104]
]
const CROSS=[
  [-.563,.591,-.113,-1.131,.45,-.618,-.036,-.106,.064,.191,-.131,-.006],
  [-.151,.289,.615,.189,.166,-.935,0,.263,.001,.175,.245,.005],
  [.115,.081,.381,1.179,-.091,-1.211,.146,.367,-.113,.271,.25,.091]
]
const RETRACT=[-.463,.174,.311,-.806,.436,.423]
const PIKE=[
  [-.434,.139,.087,1.138,.209,.132,-.936,-.111,.124,.166,-.147,-.071],
  [-.014,.227,.259,1.039,.109,.103,-1.039,.161,-.041,.136,.263,.018],
  [.018,.203,.264,1.125,.07,.114,-1.137,.221,-.092,.211,.353,.036]
]
const AEGIS=[.431,.242,.402,.31,1.39,.409]
const BLOCK=[.147,.327,.583,.19,1.44,.37]
const BOWPOSE=[-.18,.346,.307,.181,.52,.235,-1.056,.016,.015,.087,.024,.024]
const BOWGRIP=[.597,.477,.518,0,0,0]
const REST=[.398,.117,.336,.413,1.397,.24]
const BATTLE_CRY=[
  [-.411,.771,.229,-.435,1.12,.29,-.318,-.172,.029,.108,-.041,-.056],
  [-.333,.642,.372,-.377,1.311,.079,-.477,-.107,.006,.136,-.113,-.031],
  [-.639,.356,.163,-1.461,.133,.02,-.517,-.121,.042,.114,-.054,.017],
  [-.612,.412,-.166,-1.883,.281,-.244,-.13,.453,.074,.317,-.11,-.013],
  [-.327,.265,.41,1.594,.829,.153,-.528,-.129,.063,.105,-.06,-.018]
]
// Display stances for the selection portraits use the exact in-game skeleton.
const PORTRAITS=[
  [-.341,.191,.328,-.577,1.183,-.144,-.167,.046,.028,.029,0,.023],
  [-.5,.194,.317,-.31,1.11,-.628,.016,.083,-.021,.077,-.04,.009],
  BOWPOSE,
  [-.457,.134,.234,-1.046,-.904,.083,-.395,.286,.086,.172,.04,-.035],
  [-.358,-.033,.235,.346,1.209,-.216,.021,.083,-.091,.053,-.056,.023]
]

function rangedControl(b,data){
  // Solve the grip first in ribcage space. Its transform gives the nocking
  // point for the other palm and the two dynamic bowstring segments.
  const orient=new T.Euler(0,0,0,'YXZ'),rot=new T.Quaternion(),aiming=new T.Quaternion()
  const target=new T.Vector3(),reach=new T.Vector3()
  const shoulder=b.arm1.position
  const rest=data.bowRest
  return (xHand,xQ,yHand,yQ,lift,draw,recoil,released,flask,tuck,sway)=>{
    const cant=.019+sway*.12
    orient.set(-.173-.59*tuck,.403,.423+1.03*tuck,'YXZ')
    rot.setFromEuler(orient)
    yQ.copy(rot)
    // Compensate the ribcage twist so the shaft is parallel to the shot
    // direction at full draw even while the player is sidestepping.
    orient.set(-.087*recoil,0,cant,'YXZ')
    rot.copy(b.hips.quaternion).multiply(b.body.quaternion).invert()
    aiming.setFromEuler(orient)
    yQ.slerp(rot.multiply(aiming),lift)
    reach.subVectors(yHand,shoulder).clampLength(0,.646)
    yHand.copy(shoulder).add(reach)
    b.bow.scale.setScalar(Math.max(.0001,1-flask))
    b.arrow.scale.setScalar(released?.0001:Math.max(.0001,lift))
    b.nock.position.z=mix(rest,-.701,draw)
    b.bowLimb1.rotation.x=-draw*.155
    b['bowLimb-1'].rotation.x=draw*.155
    target.copy(b.nock.position).applyQuaternion(yQ).add(yHand)
    // The string springs home before the draw hand follows it.
    if(recoil>0){
      reach.set(-.08*recoil,.036*recoil,-.585*recoil).applyQuaternion(yQ)
      target.add(reach)
    }
    xHand.lerp(target,lift)
    xQ.slerp(yQ,lift)
  }
}

function pose(to,source,w){
  for(let i=0;i<source.length;i++)to[i]=mix(to[i],source[i],w)
}
function arc(to,keys,t,w=1){
  const [a,b,c]=keys
  const j=t<.5?0:1
  const z=clamp(t*2-j)
  const k=z*z*(3-2*z)
  // Continuous speed through the middle key. Keep the outer poses still.
  const velocity=j ? z*(1-z)*(1-z) : -z*z*(1-z)
  for(let i=0;i<a.length;i++){
    const v=mix(keys[j][i],keys[j+1][i],k)+.58*(c[i]-a[i])*velocity
    to[i]=mix(to[i],v,w)
  }
}

function hanging(b,pitch,swirl,t,run,cast){
  const air=run+cast*.55
  for(let i=0;i<4;i++){
    const v=b['mantle'+i]
    if(v)v.rotation.set(
      i===0?-.06-.68*pitch+.486*air+.044*cos(3.1*t):
        (.048+.084*air)*sin(t*4.46-i*1.22)-.037,
      i===0?-.19*swirl:.093*cos(3*t-i*.87),
      i===0?.114*sin(t*1.83)+.34*swirl:.067*sin(4.1*t-.84*i))
    const q=b['gown'+i]
    if(q)q.rotation.set(.059*cos(2.17*t-i)*(.4+run),.046*sin(t*2.35-i),.038*sin(t*2.55-i))
  }
  if(b.ribbon0)for(let j=0;j<5;j++){
    const z=4.44*t-j*1.11
    b['ribbon'+j].rotation.set(
      j===0?.023-.57*pitch+.587*air+.144*sin(z):.168*sin(z),
      j===0?.249*sin(2.13*t)+.287*swirl:.109*cos(z),
      j===0?.068*sin(2.35*t)+.128*swirl:.118*sin(z+.95))
  }
}

function legControl(b,s){
  const bone=b['thigh'+s],shin=b['shin'+s],boot=b['foot'+s]
  const solve=limb(bone,shin,boot,.455,.425,s,true)
  const foot=new T.Vector3()
  const orient=new T.Quaternion()
  const e=new T.Euler(0,0,0,'YXZ')
  const aux=new T.Quaternion()
  return (hips,inv,a,run,f,l,stance,drive,tuck,air,dead,speed)=>{
    const stride=sin(a)*(.232+.133*clamp(speed/5.4))*run
    const swing=max(0,-cos(a))**1.48*run
    const back=max(0,-sin(a))*swing
    const ankle=.124*stride-.95*back+.231*run*sin(a-.71)
    const high=.097+swing*(.136+speed*.014)+max(0,ankle)*.206+max(0,-ankle)*.065
    const width=.212+stance*.063-.082*run
    const x=width*s+stride*l
    const z=(.183+.047*stance)*s*(1-run)+stride*f+drive*.23
    foot.set(x,high,z).sub(hips.position).applyQuaternion(inv)
    e.set(ankle,.141*s+.322*l*run,0)
    orient.copy(inv).multiply(aux.setFromEuler(e))
    if(air>0){
      const h=clamp(air)
      foot.x=mix(foot.x,.218*s,h)
      foot.y=mix(foot.y,s>0?-.356:-.576,h)
      foot.z=mix(foot.z,s>0?.148:-.338,h)
      orient.slerp(aux.setFromEuler(e.set(.741,.137*s,0)),h)
    }
    if(tuck>0){
      foot.x=mix(foot.x,.208*s,tuck)
      foot.y=mix(foot.y,-.443,tuck)
      foot.z=mix(foot.z,-.179,tuck)
      orient.slerp(aux.setFromEuler(e.set(.81,.18*s,0)),tuck)
    }
    if(dead>0){
      foot.x=mix(foot.x,s*.254,dead)
      foot.y=mix(foot.y,s<0?-.284:-.456,dead)
      foot.z=mix(foot.z,s<0?-.407:.427,dead)
      orient.slerp(aux.setFromEuler(e.set(s<0?1.25:0,s*.243,0)),dead)
    }
    solve(foot,orient,s+.35*l*run)
  }
}
function armControl(b,s){
  const plate=b['plate'+s],arm=b['arm'+s]
  const solve=limb(arm,b['elbow'+s],b['hand'+s],.327,.32,s,false)
  return (target,orient)=>{
    solve(target,orient)
    // Floating pauldrons damp joint motion, preserving shoulder silhouette
    // at the extreme reach of a thrust.
    plate.quaternion.identity().slerp(arm.quaternion,.224)
  }
}

export function humanMotion(b,options,data){
  const {kind,weapon,role=0}=options
  const hero=kind==='hero',paladin=role===1,ranger=role===2,assassin=role===3,lancer=role===4
  const twin=kind==='duelist'||assassin
  const hammer=kind==='maul'||kind==='abbot'
  const great=hero&&role===0&&weapon===2||kind==='regent'
  const spear=hero&&role===0&&weapon===1
  const bow=kind==='archer'
  const caster=data.floating
  const two=bow||spear||great||hammer||lancer
  const {hips,body,head}=b
  const right=armControl(b,-1), left=armControl(b,1)
  const legs=caster?null:[legControl(b,-1),legControl(b,1)]
  const xHand=new T.Vector3(),yHand=new T.Vector3(),anchor=new T.Vector3()
  const xQ=new T.Quaternion(),yQ=new T.Quaternion(),inv=new T.Quaternion()
  const e=new T.Euler(0,0,0,'YXZ')
  const aux=new T.Quaternion()
  const drawBow=ranger?rangedControl(b,data):null
  const r=new Float32Array(12),l=new Float32Array(6)
  const priorR=new Float32Array(12),priorL=new Float32Array(6)
  let cycle=0,prior='idle',charged=0,art=false,enemyClip=0
  let fade=0,fadeTime=0,previousHold=0,fadeHold=0
  const spellDefault=bow?'arrow':caster?'orbs':hammer?'crush':twin?'riposte':'slash' 
  return function human(state,dt){
    const {time:t=0,action='idle',phase=0,speed=0,combo=0,strafe=0,forward=1}=state
    const {pattern=spellDefault,hit=0,enraged=false}=state
    const h=clamp(phase)
    const ready=action==='windup',release=action==='attack',recover=action==='recover'
    const enemy=ready||release||recover
    const spell=action==='cast'||(!hero&&(ready||recover)&&SPELLS.has(pattern))
    if(prior!==action){
      // Preserve the last target when a guard, parry or dodge cancels a strike.
      // Never delay a hit window to blend the animation.
      fadeTime=(action==='guard'||action==='parry'||action==='dodge')?.073:
        action==='idle'&&prior==='guard'?.126:0
      fade=h<.22?fadeTime:0
      if(fade){priorR.set(r);priorL.set(l);fadeHold=previousHold}
      if(action==='heavy')art=hero&&combo===2&&prior!=='charge'&&!options.ghost
      if(action!=='heavy'&&action!=='charge')charged=0
    }
    let run=clamp(speed/4.34)
    const sprint=action==='sprint'?1:clamp((speed-4.53)/2.57)
    const u=sin(2.91*t+.32),v=cos(1.48*t+.42)
    const pace=7.97+min(speed,7.4)*1.28
    cycle=(cycle+(speed>.024?dt*pace:0))%TAU
    const pump=sin(cycle),step=pump*run
    const later=-strafe
    const scale=Math.hypot(later,forward)||1
    const f=forward/scale,lateral=later/scale
    let tuck=0,roll=0,air=0,dead=0,spin=0,glide=0,cast=0
    let draw=0,liftBow=0,recoilBow=0,released=false
    let neck=0,twist=0,stance=0,hold=two?1:0,ground=0,shield=0,flask=.0001
    const w=.013*u+.024*step
    // Neutral guard. Each class carries its centre of mass differently.
    if(paladin)r.set([-.519,.232+w,.261,-.532,.864+.08*u,-.831])
    else if(lancer)r.set([-.331,.073+w,.291,1.076,.438-.074*step,.087])
    else if(ranger)r.set([-.368,.024+w,.173-.11*step,-1.291,-.347,.34])
    else if(assassin)r.set([-.512,.034+w,.119-.16*step,-1.045,-.366,.76])
    else if(bow)r.set([-.177,.223+w,.33,.566,.537+.076*u,PI-.45])
    else if(caster)r.set([-.587-.077*v,.188+.063*u,.257,-.57,1.356+.064*v,.082])
    else if(spear)r.set([-.332,.061+w,.235,1.031,.486-.092*step,.068])
    else if(great||hammer)r.set([-.193,.224+w,.381,-2.355,.474-.066*step,.078])
    else if(twin)r.set([-.557,.031+w,.13,-1.51,-.218,.804])
    else if(hero)r.set([-.421-.071*run,-.071+w+.029*run,.261+.122*step,-1.331-.524*run+.08*v,-.453+.033*u+.154*run,.565+.151*step])
    else r.set([-.492,.081+w,.293+.102*step,-.611-.432*run,.463+.087*u,.643])

    r[6]=(two?-.184:twin?.301:-.278)-.221*step
    r[7]=.102+.024*u+.147*run+.087*sprint+(twin?.174:0)
    r[8]=.012*v-.114*lateral*run-.048*step
    r[9]=(twin?.097:.036)+.025*run
    r[10]=-.013+.009*v
    r[11]=.019*u-.027*step+.022*(1-run)
    if(paladin){l.set(AEGIS);l[1]+=w;l[2]-=.123*step}
    else if(ranger){l.set(REST);l[1]+=w;l[2]-=.122*step}
    else if(assassin)l.set([.477,.13-w,.331+.136*step,1.214,.438,-.761])
    else if(caster)l.set([.48+.067*sin(1.96*t),.236+.091*v,.319,.065,1.39,.007])
    else if(twin)l.set([.444,.17-w,.412,.216,.666,-.92])
    else if(hero)l.set([.319+.116*run,.061+.186*max(0,-step)+.029*v,.372-.222*step,.197,1.321,.195])
    else l.set([.314+.056*run,.238+.116*max(0,-step)+.024*v,.414-.218*step,.197,1.16,.123])
    if(hero&&action==='portrait'){
      r.set(PORTRAITS[role])
      if(paladin){l.set(AEGIS);shield=.657}
      if(ranger){l.set(BOWGRIP);liftBow=draw=1}
      if(assassin)l.set([.291,.226,.49,.133,.946,.612])
      if(lancer)hold=0
      stance=.52
    }else if(ranger&&(ready||action==='cast'||recover)){
      // Fallen Archers loose their arrows 15% into Cast. Carry the
      // bowstring through windup, release and recovery as one movement.
      liftBow=ready?smooth(0,.48,h):recover?1-smooth(0,.9,h):1
      draw=ready?smooth(.06,.93,h):recover?0:1-smooth(.12,.2,h)
      released=recover||(!ready&&h>=.15)
      recoilBow=released&&!recover?sin(PI*clamp((h-.15)/.61)):0
      pose(r,BOWPOSE,liftBow);pose(l,BOWGRIP,liftBow)
      l[2]-=.057*recoilBow;r[7]-=.043*recoilBow
      if(pattern==='rain')r[7]-=.39*liftBow
      stance=liftBow;cast=recoilBow
    }else if(ranger&&(action==='charge'||action==='light'||action==='heavy')){
      const drawTime=action==='charge',heavy=action==='heavy'
      if(drawTime)charged=smooth(0,.37,h)
      const carry=heavy?charged:0
      const loose=drawTime?0:smooth(.397,.461,h)
      const lower=drawTime?0:smooth(.658,1,h)
      liftBow=(drawTime?charged:mix(smooth(0,.246,h),1,carry))*(1-lower)
      draw=drawTime?smooth(.055,.928,h):mix(smooth(.073,.378,h),1,carry)*(1-loose)
      recoilBow=loose*(1-lower)
      released=!drawTime&&h>=.4
      pose(r,BOWPOSE,liftBow);pose(l,BOWGRIP,liftBow)
      l[1]+=.016*recoilBow;l[2]-=.062*recoilBow
      r[9]+=.033*recoilBow;r[7]-=.043*recoilBow
      neck=-.02*liftBow
      stance=liftBow;cast=recoilBow
    }else if(action==='charge'){
      charged=smooth(0,.487,h)
      pose(r,lancer?PIKE[0]:assassin?CROSS[0]:OVER,charged)
      if(assassin){
        pose(l,[.563,.591,-.113,1.131,.45,.618],charged)
      }else if(!paladin)pose(l,LEAN,.93*charged)
      r[4]+=.028*sin(t*29)*charged
      r[9]+=.059*charged*sin(PI*h)
      stance=.79*charged
      if(spear)hold*=1-charged
    }else if(spell){
      // Rust launches every projectile on the first 15% of its release.
      // The aim pose is already complete at the end of the warning.
      const w=ready?smooth(0,.831,h):recover?1-smooth(0,.833,h):1
      const n=(ready?0:recover?1:smooth(0,.221,h))*w
      cast=w
      if(bow){
        pose(r,AIM,w)
        const kick=ready||recover?0:sin(PI*clamp((h-.15)/.414))
        r[2]-=.132*kick
        r[4]+=.261*kick
        r[8]+=(pattern==='fan'?.223:.036)*w
        neck=.077*w
      }else{
        const sky=pattern==='rain'||pattern==='summon'
        const broad=pattern==='spiral'||pattern==='summon'
        const pull=pattern==='siphon'
        const sign=broad?[.739,.579,.092,.612,.754,.026]:[.229,.703,.325,-.136,.72,.06]
        const send=pull?[.012,.212,.314,-.39,1.238,.196]:[.206,.421,.618,-.268,.141,.014]
        pose(r,sky?INVOKE:broad?SPLIT:MAGIC,w)
        pose(r,sky?SPLIT:RELEASE,n)
        pose(l,sign,w)
        pose(l,send,n)
        if(pull)r[7]-=.334*n
        if(broad){
          r[6]+=.416*w-.916*n
          r[8]+=.181*w-.18*n
        }
        neck=sky?-.286*w+.269*n:0
        glide=.132*w+.043*sin(12*t)*w
        hold*=1-w
      }
    }else if(action==='light'||action==='heavy'||enemy){
      const heavy=action==='heavy'
      // Recover carries combo=0 in the snapshot. Remember the actual arc.
      if(enemy&&!recover)enemyClip=MELEE[pattern]??(combo===1?1:0)
      const index=enemy?enemyClip:lancer?3:paladin?(heavy?2:combo%3):heavy?(art&&spear?3:art&&!great?4:2):
        combo===2?4:(spear&&combo===0?3:combo%3)
      const keys=CLIPS[index]||CLIPS[0]
      let x=0,w=1
      if(ready)w=smooth(0,.804,h)
      else if(release)x=h<.15?.5*h/.15:.5+.5*clamp((h-.15)/.49)
      else if(recover){
        x=1
        w=1-smooth(.07,1,h)
      }else{
        // Hero contact at 40%, including the weapon arts.
        x=h<.4?.5*clamp((h-.171)/.229):.5+.5*clamp((h-.4)/.207)
        w=mix(smooth(0,.171,h),1,charged)*(1-smooth(.632,1,h))
      }
      if(lancer){
        arc(r,PIKE,x,w)
        const low=combo===1?-.146:combo===2?.075:0
        r[1]+=low*w
        r[9]+=w*(heavy?.081:.026)*sin(x*PI)
      }else if(assassin){
        const crossing=heavy||combo===2,offhand=combo===1&&!heavy
        arc(r,crossing?CROSS:KNIVES,x,w)
        pose(l,[.463,.174,.311,.806,.436,-.423],w)
        if(crossing){
          for(let i=0;i<6;i++)l[i]=mix(l[i],r[i]*(i===0||i===3||i===5?-1:1),w)
        }else if(offhand){
          for(let i=0;i<6;i++){
            const palm=r[i]
            r[i]=mix(palm,RETRACT[i],w)
            l[i]=mix(l[i],palm*(i===0||i===3||i===5?-1:1),w)
          }
          for(const i of [6,8,11])r[i]*=1-2*w
        }
      }else{
        arc(r,keys,x,w)
        if(index===2)ground=w*smooth(.526,1,x)
        if(!paladin){
          pose(l,index===1?OPEN:LEAN,w)
          if(index===0||index===1||index===4)pose(l,OPEN,smooth(.19,.56,x)*w)
        }
      }
      if(twin&&!assassin){
        pose(l,[.457,.09,.218,1.423,.295,.92],w)
        pose(l,[.151,.274,.601,.026,-.101,.82],w*sin(PI*x))
      }
      if(spear){
        if(index===0||index===1)r[4]+=.126*w
        hold*=1-w
      }
      stance=w;cast=w*sin(PI*x)
      if(index===4&&hero&&!assassin){
        // Spin on the lead foot through the follow-through, carrying the
        // scarf and free hand in a broad counterbalance.
        spin=TAU*smooth(.437,.957,h)
        cast=max(cast,sin(PI*clamp((h-.386)/.61)))
        hold*=1-w
      }
      if(enemy){
        const tension=ready?smooth(.16,1,h):release?1-smooth(0,.14,h):0
        r[9]+=.071*tension
        r[7]-=.042*tension
        if(pattern==='rush'){
          r[7]+=.113*w
          r[9]+=.06*w
          r[10]-=.136*tension
          if(release)r[10]+=.101*sin(h*PI)
        }else if(pattern==='nova'){
          r[4]-=.291*tension
          r[9]+=.085*tension
          cast+=.55*tension
        }
      }
      if(recover)r[9]+=.036*w*sin(PI*h)
    }else if(action==='guard'||action==='parry'){
      const parry=action==='parry'
      const w=parry?smooth(0,.207,h)*(1-smooth(.57,1,h)):smooth(0,.84,h)
      pose(r,GUARD,w)
      pose(l,paladin?BLOCK:SHIELD,w)
      if(parry){
        const reach=sin(PI*h)*w
        l[2]+=.156*reach
        r[6]-=.294*reach
        r[10]+=.143*reach
        r[2]+=.124*reach
      }
      hold*=1-w;stance=w;shield=w
    }else if(action==='leap'){
      const lift=smooth(0,.228,h)
      const fall=smooth(.536,.805,h)
      const recover=smooth(.816,1,h)
      air=lift*(1-smooth(.569,.79,h))
      pose(r,OVER,lift)
      arc(r,CLIPS[2],fall,fall)
      pose(l,OPEN,air)
      if(recover){
        pose(r,[-.391,-.104,.193,-1.623,-.417,.56,-.143,.048,0,.008,0,0],recover)
      }
      r[9]+=.115*sin(PI*clamp(h/.221))+.077*fall*(1-recover)
      stance=fall*(1-recover);cast=air;ground=fall*(1-recover)
      if(spear||lancer)hold*=1-lift*(1-recover)
    }else if(action==='echo'){
      const w=smooth(0,.182,h)*(1-smooth(.631,1,h))
      if(hero&&combo===3){
        pose(r,BATTLE_CRY[role],w)
        pose(l,paladin?BLOCK:OPEN,w)
        neck=-.108*w
      }else if(hero){
        pose(r,[-.655,.286,.313,-1.397,.016,-1.09,.126,.031,.082,.097,.076,.01],w)
        pose(l,OPEN,w)
        spin=TAU*smooth(.062,.852,h)
      }else{
        pose(r,SPLIT,w)
        pose(l,[.746,.618,.132,.42,1.16,.03],w)
        neck=-.286*w;glide=.292*w
      }
      cast=w;hold*=1-w
    }else if(action==='drink'){
      const w=smooth(0,.331,h)*(1-smooth(.65,1,h))
      pose(r,DRINK,w)
      pose(l,[.066,.593,.347,-2.79,.621,-.08],w)
      neck=-.199*w;hold*=1-w
      flask=max(.0001,smooth(.017,.154,h)*(1-smooth(.787,.974,h)))
    }else if(action==='dodge'){
      tuck=smooth(0,.219,h)*(1-smooth(.731,1,h))
      pose(r,FOLD,tuck)
      pose(l,[.193,.214,.461,.244,1.073,-.089],tuck)
      roll=TAU*smooth(.074,.901,h)
      twist=atan2(lateral,f||.0001)
      neck=.975*tuck;cast=tuck;hold*=1-tuck
      run*=1-tuck
    }else if(action==='stagger'){
      const w=smooth(0,.212,h)*(1-smooth(.279,1,h))
      pose(r,[-.593,.161,-.176,-1.981,-.141,.2,-.382,-.334,.196,.136,-.204,.095],w)
      pose(l,OPEN,w)
      neck=-.24*w;hold*=1-w
    }else if(action==='die'){
      dead=smooth(.026,.851,h)
      pose(r,[-.548,.039,.259,-1.422,-.126,-.157,-.104,.576,-.071,caster?.054:.381,-.192,.054],dead)
      pose(l,[.016,.179,.261,1.236,.44,.07],dead)
      neck=.784*dead;hold*=1-dead; run*=1-dead
    }
    prior=action
    if(fade>0){
      fade=max(0,fade-dt)
      const w=smooth(0,fadeTime,fade)
      pose(r,priorR,w);pose(l,priorL,w);hold=mix(hold,fadeHold,w)
    }
    previousHold=hold
    if(b.flask){
      b.flask.scale.setScalar(flask)
      b.bottle.scale.setScalar(max(.0001,1-flask))
    }
    if(b.tabard)b.tabard.rotation.set(-.089-.265*run-.212*stance+.083*step,.24*r[6],-.23*r[6]+.115*sin(3.42*t))
    if(kind==='guard')shield=.746+.287*stance
    // Brief head snap and shoulder recoil on non-staggering impacts.
    if(hit>0&&action!=='die'){
      const kick=sin(PI*clamp(hit)*.849)
      const recoil=kick*(action==='idle'||action==='sprint'?.139:.042)
      r[7]-=recoil;r[8]+=recoil*.46
      r[10]-=recoil*.47;neck-=.187*kick
    }
    // Land each weapon at the flagstones with its own reach.
    if(ground>0){
      const rise=hammer?.231:lancer?.241:spear?.168:great?.133:0
      r[4]+=(rise+.014)*ground
    }
    const sway=run*step*.117
    const hipYaw=.301*r[6]+sway
    const float=caster?.417+.061*sin(2.24*t)+glide:0
    const vault=tuck*(.113+.449*max(0,-cos(roll+.62))+.097*sin(PI*tuck))
    const height=.937+.009*u+.024*run*cos(2*cycle)-r[9]+float+vault
    hips.position.set(r[11],height,r[10])
    hips.rotation.set(roll,hipYaw+spin+twist*tuck,0)
    body.rotation.set(r[7],r[6]-hipYaw,r[8])
    head.rotation.set(-r[7]*.636+neck+.013*v,-r[6]*.722+.038*v,-r[8]*.634)
    inv.setFromEuler(e.set(roll,hipYaw,0)).invert()
    if(legs){
      legs[0](hips,inv,cycle,run,f,lateral,stance,r[10],tuck,air,dead,speed)
      legs[1](hips,inv,cycle+PI,run,f,lateral,stance,r[10],tuck,air,dead,speed)
    }

    xHand.fromArray(r)
    xQ.setFromEuler(e.set(PI/2-r[4],r[3],0)).multiply(aux.setFromAxisAngle(UP_AXIS,r[5]))
    yHand.fromArray(l)
    yQ.setFromEuler(e.set(PI/2-l[4],l[3],0)).multiply(aux.setFromAxisAngle(UP_AXIS,l[5]))
    if(hold>.001){
      const separation=bow?.279:lancer?.487:spear?.523:hammer?-.29:-.241
      anchor.set(0,separation,0).applyQuaternion(xQ).add(xHand)
      yHand.lerp(anchor,hold)
      yQ.slerp(xQ,hold)
    }
    if(paladin){
      // Keep the shield facing outwards as the hammer passes over the arm.
      const side=1-shield
      const cant=.733*side-.076*step
      const shieldQ=aux.copy(hips.quaternion).multiply(body.quaternion).invert()
      yQ.copy(shieldQ).multiply(inv.setFromEuler(e.set(-.174*side,cant,-.118*side)))
      b.kite.scale.setScalar(max(.0001,1-flask))
    }
    if(drawBow)drawBow(xHand,xQ,yHand,yQ,liftBow,draw,recoilBow,released,flask,tuck,u)
    right(xHand,xQ)
    left(yHand,yQ)
    if(shield>0&&!paladin){
      aux.setFromAxisAngle(UP_AXIS,-1.075*shield)
      b.elbow1.quaternion.multiply(aux)
      b.hand1.quaternion.premultiply(aux.invert())
    }
    hanging(b,r[7],r[6]+lateral*.3,t,run,cast+dead*.85)
    if(b.plume)b.plume.rotation.set(
      .277*run+.126*cast+.074*sin(4.6*t),.168*cos(2.72*t)-.253*r[6],-.046*v+.17*step)
    if(b.crown){
      b.crown.rotation.set(.113*sin(t*1.2),.163*cos(t*1.34),t*.158+cast*.313+(enraged?t*.583:0))
    }
    if(b['spindle1:0'])for(const s of [-1,1])for(let i=0;i<2;i++){
      const v=cos(1.82*t+i*2+s*.3)
      b['spindle'+s+':'+i].rotation.set(.058*v,-s*(.149*v+.317*cast),s*(.111*v+.155*cast))
      b['talon'+s+':'+i].rotation.set(.166*sin(t*2.17+i)+.513*cast,.161*v,s*.137*v)
    }
  }
}
