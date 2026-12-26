import {Workshop,TAU,tint,paint,add} from './actor-mesh.js'
import {dyes} from './actor-outfit.js'

const {sin,cos,min,max,PI,acos,sqrt,atan2}=Math
const BOTH=[-1,1]
const clamp=x=>max(0,min(1,x))
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)}
const mix=(x,y,t)=>x+(y-x)*t

function muzzle(w,p){
  // Lobed skull, brow ridge, extended canine muzzle.
  const points=[[0,-.013,-.156],[0,.017,-.057],[0,.014,.073],[0,-.052,.174],[0,-.092,.334]]
  w.sweep((i,j)=>i===3?p.slate:j%3===0?p.plate:p.slate,points,
    [.132,.178,.173,.122,.085],[.122,.191,.149,.102,.066],[0,1,0],10)
  w.sweep(p.metal,[[0,.142,-.136],[0,.229,-.052],[0,.183,.095],[0,.034,.226],[0,-.042,.298]],
    [.014,.064,.051,.036,.017],[.01,.032,.024,.016,.006],[0,1,0])
  w.sweep(p.hot,[[0,.231,-.046],[0,.198,.101],[0,.047,.225]],
    [.016,.015,.001],[.011,.014,.001],[0,1,0])
  w.gem(p.abyss,[0,-.063,.337],.111,.066,.053)
  w.sweep(p.hot,[[0,-.104,.036],[0,-.145,.202],[0,-.148,.325]],
    [.085,.112,.05],[.039,.016,.008],[0,1,0])
  for(const s of BOTH){
    const a=[.103*s,.018,.162],b=[.152*s,.091,.061]
    w.sweep(p.hot,[a,[.137*s,.06,.114],b],[.001,.037,.002],[.014,.029,.011])
    w.gem(p.eye,[.149*s,.058,.125],.016,.03,.018)
    w.sweep(p.gold,[[.069*s,.062,.162],[.135*s,.124,.105],[.221*s,.144,-.044],[.218*s,.139,-.172]],
      [.01,.035,.029,.001],[.008,.022,.022,.001])
    w.sweep(p.slate,[[.076*s,.052,-.043],[.13*s,.178,-.083],[.176*s,.295,-.173]],
      [.051,.063,.001],[.049,.041,.001])
    w.sweep(p.hot,[[.106*s,.136,-.031],[.158*s,.201,-.082],[.174*s,.281,-.157]],
      [.021,.023,.001],[.009,.009,.001])
    // Saber teeth and cheek blades.
    const fang=[[.077*s,-.114,.289],[.083*s,-.212,.309],[.064*s,-.301,.276]]
    w.sweep(p.bone,fang,[.023,.023,.001],[.029,.029,.001],[0,0,1],6)
    w.rod(p.bone,[.087*s,-.112,.206],[.091*s,-.214,.232],.024,.001)
    w.sweep(p.plate,[[.116*s,-.054,.127],[.192*s,-.077,-.021],[.229*s,-.168,-.15]],
      [.047,.069,.001],[.033,.05,.001])
    if(p.elite){
      w.sweep((i,j)=>j%2?p.edge:p.gold,[[.129*s,.079,-.006],[.222*s,.132,.037],[.325*s,.287,-.106],[.347*s,.391,-.293]],
        [.063,.072,.049,.001],[.049,.057,.029,.001],[0,0,1],5)
    }
  }
  w.joint(w.current,'jaw',[0,-.116,.068])
  w.sweep(p.metal,[[0,-.013,0],[0,-.069,.086],[0,-.083,.21],[0,-.059,.263]],
    [.126,.099,.071,.051],[.056,.041,.033,.017],[0,1,0],8)
  for(const s of BOTH){
    w.rod(p.bone,[.059*s,-.074,.177],[.071*s,.01,.182],.023,.001)
  }
}
function claws(w,p){
  w.loft(p.plate,[[-.067,.072,.132,.04],[-.019,.086,.142,.051],[.053,.059,.072]],7)
  for(let j=-1;j<=1;j++){
    const x=j*.049
    w.sweep(p.bone,[[x,-.033,.106],[x,-.022,.162],[x*1.24,-.066,.218-j*j*.032]],
      [.021,.019,.001],[.027,.024,.001],[0,1,0])
  }
}

export function kennel(options){
  const w=new Workshop(),p=dyes(options)
  const roots=w.joint(null,'hips',[0,.607,0])
  const fur=paint(0x292239,.62,.17)
  w.sweep((i,j)=>j<3?fur:p.slate,
    [[0,-.013,-.51],[0,.032,-.342],[0,.032,-.091],[0,-.021,.18],[0,.014,.341],[0,.131,.476]],
    [.109,.194,.165,.223,.224,.141],[.166,.243,.185,.261,.281,.146],[0,1,0],10)
  // Stops of light between the back plates.
  for(let i=0;i<6;i++){
    const z=.353-i*.121,y=i===0?.27:.244-.023*sin(.9*i)
    w.sweep((j,k)=>k%2?p.plate:p.metal,[[0,y-.1,z],[0,y+.046,z-.068],[0,y+.166-i*.014,z-.219]],
      [.127,.051,.001],[.093,.05,.001])
    w.sweep(p.hot,[[0,y+.008,z+.021],[0,y+.064,z-.025],[0,y+.166-i*.014,z-.212]],
      [.025,.022,.001],[.015,.011,.001])
  }
  for(const s of BOTH){
    w.on(roots)
    for(let i=0;i<4;i++){
      const z=.22-i*.082,x=s*(.207-i*.009)
      w.sweep(p.plate,[[x*.57,.197,z],[x,.124,z-.031],[x*1.04,-.036,z-.16],[x*.79,-.123,z-.201]],
        [.043,.067,.04,.001],[.05,.044,.02,.001],[s,0,0])
      w.rod(p.hot,[x*1.14,.095,z-.007],[x*1.11,-.061,z-.113],.014,.002,5)
    }
    for(let i=0;i<3;i++){
      const h=.192-i*.079
      w.sweep((i,j)=>j%2?p.slate:p.plate,[[.076*s,h,.453],[.212*s,h+.081,.312],[.286*s,h+.159,.107]],
        [.087,.094,.001],[.067,.072,.001])
    }
    for(const front of BOTH){
      const name=front+':'+s
      const dir=front===1?-1:1
      w.joint(roots,'haunch'+name,[s*(front>0?.177:.159),-.002,.326*front])
      w.loft(fur,[[-.277,.055,.061],[-.118,.087,.113],[.012,.13,.149],[.112,.068,.071]],8)
      w.loft((i,j)=>i===0?p.gold:j%4?p.plate:p.metal,
        [[-.128,.123,.121],[-.099,.135,.139],[.041,.143,.162],[.119,.098,.092],[.146,.026,.041]],
        8,0,(v,t,i)=>[v[0],v[1]-.061*cos(t)*(i===0?1:.55),v[2]+.006*dir])
      w.gem(p.gold,[s*.136,.012,0],.026,.104,.079)
      w.gem(p.hot,[s*.153,.012,0],.024,.066,.047)
      w.joint(w.current,'hock'+name,[0,-.281,0])
      w.loft(p.cloth,[[-.306,.057,.064],[-.141,.048,.067],[-.034,.072,.078],[.016,.063,.063]],7)
      w.loft((i,j)=>i===0?p.gold:p.plate,[[-.281,.061,.068],[-.253,.072,.079],[-.13,.071,.082],[-.046,.084,.09]],7)
      w.band(p.gold,-.116,.079,.091,.023,0,0,7)
      if(front<0)w.gem(p.metal,[0,-.072,-.062],.05,.051,.112)
      w.joint(w.current,'paw'+name,[0,-.302,0])
      claws(w,p)
    }
  }
  w.joint(roots,'head',[0,.145,.526])
  muzzle(w,p)
  Object.assign(w.data,{weaponBone:'head',tip:[0,-.12,.366],hilt:[0,0,.07]})
  let prev=roots
  for(let i=0;i<4;i++){
    prev=w.joint(prev,'tail'+i,i?[0,0,-.176]:[0,.093,-.406])
    const width=.079-.011*i
    w.sweep((j,k)=>k%2?p.plate:p.slate,[[0,0,.022],[0,0,-.111],[0,0,-.223]],
      [width*.66,width,i===3?.001:width*.52],[width,width*1.06,i===3?.001:width*.7],[0,1,0],6)
    w.sweep(p.hot,[[0,width*.85,-.043],[0,width+.032,-.13],[0,.057,-.247]],
      [.021,.016,.001],[.015,.015,.001],[0,1,0])
  }
  return w.finish()
}

export function beastMotion(b){
  let cycle=0
  return function update(state,dt){
    const {speed=0,time:t=0,action,phase=0,forward=1}=state
    const h=clamp(phase),run=clamp(speed/4.66)
    cycle=(cycle+(speed>.05?dt*(9.21+speed*1.31):0))%TAU
    let spring=0,crouch=0,snap=0,dead=0,stagger=0
    if(action==='windup')crouch=ease(h/.69)
    else if(action==='attack'||action==='leap'){
      crouch=1-ease(h/.217)
      spring=sin(PI*ease(h))
      snap=sin(PI*clamp(h/.54))
    }else if(action==='recover')crouch=.47*(1-ease(h))
    else if(action==='stagger')stagger=sin(h*PI)
    else if(action==='die')dead=ease(h/.876)
    const breath=sin(t*4.64),stride=sin(cycle)
    const {hips,head,jaw}=b
    const height=.588+.011*breath+.051*run*stride-.155*crouch+.247*spring-.28*dead
    const drive=.175*snap-.121*crouch-.152*stagger
    const pitch=.117*stride*run+.172*crouch-.248*stagger-.095*spring
    hips.position.set(.014*sin(cycle)*run,height,drive)
    hips.rotation.set(pitch,-.133*stagger,.131*dead)
    head.rotation.set(-.7*pitch+.055*breath-.216*crouch+.193*snap+.312*dead,.112*cos(t*1.67),.05*sin(t*2.46))
    jaw.rotation.x=.102+.029*breath+.439*crouch+.245*snap+.151*dead
    for(let i=0;i<4;i++)b['tail'+i].rotation.set(
      (i===0?-.366:.296)+.176*sin(t*4.1-i)+.16*run*stride,
      .179*sin(t*3.47-i*.6),.028*cos(2.1*t))
    for(const s of BOTH)for(const front of BOTH){
      const name=front+':'+s,a=cycle-(front<0?1.51:0)+s*.348
      const swing=max(0,-cos(a))*run
      const leg=max(.138,mix(height-.072-swing*.153-front*pitch*.326,.195,dead))
      const z=(front>0?.023:-.063)+.26*sin(a)*run*forward-drive+front*.324*spring
      const d=min(.582,sqrt(z*z+leg*leg))
      // Canine elbows point backward and stifles forward.
      const k=acos(max(-1,min(1,(d*d+.281*.281-.302*.302)/(.562*d))))*front
      const j=acos(max(-1,min(1,(d*d+.302*.302-.281*.281)/(.604*d))))*front
      const az=-atan2(z,leg)-pitch
      b['haunch'+name].rotation.set(az+k,0,s*(.031+dead*.12))
      b['hock'+name].rotation.x=-j-k
      b['paw'+name].rotation.x=-az+j-pitch+.421*swing
    }
  }
}
