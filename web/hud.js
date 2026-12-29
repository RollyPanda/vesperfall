import {cellCenter,where,blocked,mayDelve,seals} from './maze.js'
import {art,icon,kbd,insignia,label,num} from './glyphs.js'
import {BIOMES,ENEMIES,distance,ROUTES,routeName} from './descent.js'
import {toneWords} from './props.js'
import {current,pointsReady} from './classes.js'
import {reticle,drawGuide} from './guide.js'
import {covered,Threats} from './threat.js'
import {points,skillPoints,xpNext} from './armory.js'

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const field=(id,name)=>`<div class="pool ${id}"><i id="${id}-fill"></i><span id="${id}-value"></span><b>${name}</b></div>`
const action=(key,id,i,name)=>`<div class="ability ${id}" id="${id}"><div class="ability-face"><div>${i}</div><i></i><span></span></div>${kbd(key)}<small>${name}</small></div>`
const setText=(el,t)=>{t=String(t);if(el.textContent!==t)el.textContent=t}
const setHTML=(el,h)=>{if(el._html!==h){el.innerHTML=h;el._html=h}}
const tells={},badges={}
for(const kind of ['blade','bow','dodge']){
  const roll=kind==='dodge',word=roll?'ROLL':'NOW'
  const badge=`<svg class="rim" viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="18" pathLength="100"/>
    <path d="M8 -1 20 -12 32 -1 20 -5Z"/></svg>`
  badges[kind]=badge+icon(kind,19)+'<b>'+word+'</b>'
  const open=`<b class="tele${roll?' violet':''}">${icon(kind,15)}`
  tells[kind]=open+'</b>'
  tells[kind+'-now']=open+word+'</b>'
}
export class HUD{
  constructor(g,root){
    this.g=g;this.root=root;this.labels=new Map();this.pops=[]
    this.threats=new Threats();this.seen=new Set()
  }
  setup(){
    const g=this.g,r=g.room
    if(!r)return
    this.labels.clear();this.pops=[]
    const technique=g.technique(g.stats.weapon),role=current(g.kit)
    this.root.innerHTML=`<div class="hud-fade"></div>
    <div class="pools"><div class="crest"><svg class="xp-ring" viewBox="0 0 80 80" aria-hidden="true"><circle id="level-fill" cx="40" cy="40" r="37" pathLength="100"/></svg>${insignia()}<b id="lv">${g.kit.armory.level}</b></div>
      <div class="meters">${field('blood','HP')+field('vigor','STA')+field('spirit','FOCUS')}</div></div>
    <div class="class-flag" style="--accent:${role.color}">${icon(role.icon,15)}${role.name}<span id="class-buff"></span></div>
    <section class="chapter"><div><span>${r.remnant?'ECHO DUEL':r.practice?'TRAINING':(r.depth>12?'ENDLESS':'CHAMBER')+'  '+String(r.depth).padStart(2,'0')+(r.depth<=12?' / 12':'')}</span>
      <h3>${r.maze||r.remnant||r.practice?r.name:BIOMES[r.biome]}</h3><p id="objective"></p></div><div class="chapter-rune">${icon(r.route.icon,25)}</div></section>
    <div id="boss"></div><div id="world-labels"></div><div id="floats"></div><div id="prompt"></div>
    <div id="arrival"></div><div id="chain"></div><div id="cue"></div>
    <div class="bottom-left">
      <div class="flask-cell">${art(7)}<span id="flasks"></span>${kbd('C')}</div>
      <div><b>Vesper flask</b><small id="potion-heal"></small></div>
    </div>
    <div class="hotbar">
      ${action('Space','dodge',icon('dodge',26),'Roll')}
      ${action('E','leap',icon('leap',28),'Skyfall')}
      ${action('R','skill',icon(technique[2],28),technique[0])}
      ${action('G','power',icon(role.power[2],28),role.power[0])}
      ${action('Q','echo',icon('echo',27),'Echo')}
    </div>
    <div class="hotlinks"><div class="hero-shortcut">${kbd('U')} Character <span id="available"></span></div>${kbd('M')} ${r.remnant?'Moves':r.practice?'Practice':'Map'} ${kbd('I')} Armory <span id="unspent"></span> ${kbd('Esc')} Menu</div>
    <canvas class="radar" width="248" height="248"></canvas><div id="tutorial"></div>
    ${reticle}`
    this.el=Object.fromEntries([...this.root.querySelectorAll('[id]')].map(n=>[n.id,n]))
    this.map=this.root.querySelector('.radar')
    this.dot=this.root.querySelector('.reticle')
    this.status()
    this.heroTimer=0
    this.paintBars(g.data)
  }
  status(){
    if(!this.el||!this.g.room)return
    this.stats=this.g.stats
    const a=this.g.kit.armory,n=points(a)+pointsReady(a),free=skillPoints(a),next=xpNext(a)
    this.el['level-fill'].style.strokeDasharray=(next?a.xp/next*100:100)+' 100'
    setText(this.el.available,free?'+'+free:'')
    setText(this.el.unspent,n?'+'+n:'')
    setText(this.el['potion-heal'],'Restores '+num(this.stats.flask)+' HP')
    setText(this.el.lv,this.g.kit.armory.level)
  }
  intro(text,sub){
    if(!this.el)return
    const a=this.el.arrival
    a.innerHTML=`<div>${label(sub)}<h2>${text}</h2></div>`
    a.classList.remove('animate')
    void a.offsetWidth
    a.classList.add('animate')
  }
  paintBars(d){
    const s=this.stats,h=d.hero
    const put=(name,value,max)=>{
      this.el[name+'-fill'].style.transform='scaleX('+clamp(value/max,0,1)+')'
      setText(this.el[name+'-value'],Math.ceil(value)+(name==='blood'?' / '+Math.ceil(max):''))
    }
    put('blood',h.hp,h.max);put('vigor',d.stamina,s.stamina);put('spirit',d.focus,100)
    setText(this.el.flasks,d.flasks)
    const ability=(id,v,total,t=null)=>{
      const el=this.el[id]
      el.classList.toggle('ready',v<=.001)
      el.style.setProperty('--cool',clamp(v/total,0,1)*360+'deg')
      setText(el.querySelector('span'),v>.001?(t??Math.ceil(v)):'')
    }
    ability('leap',d.leap,6.2);ability('skill',d.skill,s.role?7.5:[7.5,6.5,8][s.weapon])
    ability('power',d.power,16)
    this.el.power.classList.toggle('empowered',d.buff>0)
    setText(this.el['class-buff'],d.buff>0?current(this.g.kit).power[0]+' · '+d.buff.toFixed(1)+' s':'')
    ability('dodge',d.roll,.69,'');ability('echo',100-d.focus,100,Math.floor(d.focus)+'%')
  }
  radar(d,stage){
    const ctx=this.map.getContext('2d'),a=this.g.view.direction(),b=d.hero,r=this.g.room
    const {width:w}=this.map
    ctx.clearRect(0,0,w,w);ctx.save();ctx.translate(w/2,w/2)
    ctx.beginPath();ctx.arc(0,0,114,0,Math.PI*2);ctx.clip()
    ctx.fillStyle='rgba(6,13,23,.64)';ctx.fillRect(-120,-120,240,240)
    ctx.lineWidth=1.6;ctx.strokeStyle='rgba(190,224,236,.15)'
    for(const radius of [50,98]){ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke()}
    ctx.rotate(-this.g.view.yaw)
    const k=6.95
    ctx.translate(-b.x*k,-b.z*k);ctx.fillStyle='rgba(111,150,187,.13)'
    ctx.fillRect(-r.rx*k,-r.rz*k,r.rx*k*2,r.rz*k*2)
    ctx.strokeStyle='rgba(225,208,182,.56)';ctx.lineWidth=2
    ctx.strokeRect(-r.rx*k,-r.rz*k,r.rx*k*2,r.rz*k*2)
    function dot(p,size,color,mark=false){
      const dist=distance(p,b)*k,s=Math.min(1,102/(dist||1))
      const x=(b.x+(p.x-b.x)*s)*k,z=(b.z+(p.z-b.z)*s)*k
      ctx.fillStyle=color;ctx.beginPath()
      if(mark){ctx.moveTo(x,z-size);ctx.lineTo(x+size,z);ctx.lineTo(x,z+size);ctx.lineTo(x-size,z);ctx.closePath()}
      else ctx.arc(x,z,size,0,2*Math.PI)
      ctx.fill();ctx.lineWidth=1.8;ctx.strokeStyle='rgba(6,13,23,.9)';ctx.stroke()
    }
    if(r.maze){
      ctx.fillStyle='#ccc4b2'
      for(const {x,z,hx,hz} of r.walls)ctx.fillRect((x-hx)*k,(z-hz)*k,2*hx*k,2*hz*k)
      r.seals.forEach((id,i)=>{if(!stage.excursion.seals.includes(i))dot(cellCenter(id),9,'#ffdc89',true)})
      if(stage.excursion.seals.length===3)dot(cellCenter(2),11,'#82fbff',true)
    }
    for(const p of r.pillars)dot(p,p.r*k,'#77828e')
    for(const f of d.foes)if(f.hp>0&&f.kind!=='urn')dot(f,f.boss?10:6,f.enemy?'#ff8677':'#df9bff',f.boss||f.elite)
    if(stage.name==='gates')for(const gate of r.gates)dot(gate,9,ROUTES[gate.type].color,true)
    if(stage.name==='loot')dot(stage.loot,9,'#ffdd72',true)
    if(stage.name==='puzzle')for(const p of r.tones)dot(p,7,'#8dfaea',true)
    ctx.restore();ctx.save();ctx.translate(124,124)
    ctx.strokeStyle='#d3c29b';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,115,0,Math.PI*2);ctx.stroke()
    ctx.fillStyle='#b5fff4';ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(10,9);ctx.lineTo(0,5);ctx.lineTo(-10,9);ctx.fill()
    ctx.fillStyle='#fff5dc';ctx.font='bold 21px sans-serif';ctx.textAlign='center'
    ctx.fillText('N',-a.x*98,a.z*98+7);ctx.restore()
  }
  mark(id,pt,html,cls,active){
    active.add(id)
    let m=this.labels.get(id)
    if(!m){m=document.createElement('div');this.el['world-labels'].append(m);this.labels.set(id,m)}
    if(m.className!==cls)m.className=cls
    m.style.left=pt.x.toFixed(1)+'px';m.style.top=pt.y.toFixed(1)+'px'
    setHTML(m,html)
    return m
  }
  paintWorld(d,s){
    const g=this.g,v=g.view,b=d.hero,r=g.room,seen=this.seen,threats=this.threats
    seen.clear()
    threats.begin(d,r,v,this.stats.parry||0,this.el.cue.hasChildNodes(),
      this.el.prompt.hasChildNodes()||this.el.tutorial.hasChildNodes())
    let boss=null
    for(const f of d.foes){
      if(f.hp<=0||f.kind==='urn')continue
      if(f.boss)boss=f
      if(covered(r,b,f))continue
      const ht=v.actors.get(f.id)?.height??2.45
      const point=v.project(f.x,ht+.39+f.y,f.z)
      const tell=threats.foe(f,point)
      if(point.behind||point.x<8||point.x>v.w-8||point.y<0||point.y>v.h)continue
      const distanceToHero=distance(f,b)
      const hp=f.hp/f.max*100,armor=f.poise/f.maxPoise*100
      const head=tell?tells[tell]:
        f.action==='stagger'?'<b class="down">STAGGER</b>':f.elite||f.kind==='beacon'?`<b>${f.elite?'Elite ':''}${ENEMIES[f.kind][0].split(',')[0]}</b>`:''
      const bars=!f.boss&&(f.hp<f.max||f.elite||distanceToHero<10)
      if(!bars&&!head)continue
      this.mark(f.id,point,head+(bars?`<div class="foe-meter"><i style="width:${hp}%"></i><u style="width:${armor}%"></u></div>`:''),'foe'+(f.elite?' elite':''),seen)
    }
    let n=0
    for(const t of threats.finish()){
      const cls='threat'+(t.kind==='dodge'?' violet':'')+(t.urgent?' urgent':'')+(t.floor?' floor':'')
      const m=this.mark('danger'+n++,t,badges[t.kind],cls,seen)
      m.style.width=threats.size+'px'
      m.style.setProperty('--turn',t.turn.toFixed(3)+'rad')
      m.style.setProperty('--wait',Math.round(t.time*100))
    }
    setHTML(this.el.boss,boss?`<h3>${ENEMIES[boss.kind][0]}</h3>
      <div><i style="width:${boss.hp/boss.max*100}%"></i><u style="width:${boss.poise/boss.maxPoise*100}%"></u></div>
      <span>${Math.ceil(boss.hp)} / ${Math.ceil(boss.max)}${boss.enraged?'  ·  ENRAGED':''}</span>`:'')
    const tag=(p,i,t,c,y=2.7)=>{
      if(blocked(r,b,p))return
      const pt=v.project(p.x,y,p.z)
      if(pt.behind||pt.y<40||pt.x<12||pt.x>v.w-12)return
      this.mark(60+i,pt,`<span style="color:${c}">${t}</span>`,'sign',seen)
    }
    if(r.maze){
      r.seals.forEach((id,i)=>{const p=cellCenter(id)
        if(distance(p,b)<14)tag(p,i,s.excursion.seals.includes(i)?'Restored':['I · Moon','II · Thorn','III · Ash'][i],'#ffdda4',3.04)
      })
      if(!s.excursion.cache&&distance(cellCenter(r.secret),b)<6.5)tag(cellCenter(r.secret),4,'Hidden reliquary','#ffe6b1',2.2)
      tag({x:0,z:-24},5,s.excursion.seals.length===3?'Unsealed':'The northern arch','#98e4eb',3.75)
    }
    if(s.name==='gates')r.gates.forEach((p,i)=>tag(p,i,kbd(i+1)+' '+routeName(p.type,r.depth+1),ROUTES[p.type].color,4.25))
    if(s.name==='loot')tag(s.loot,0,'Reliquary','#ffda86',1.91)
    if(s.name==='trader')tag({x:0,z:1},0,'Wandering smith','#ffda86')
    if(s.name==='puzzle')r.tones.forEach((p,i)=>tag(p,i,kbd(i+1)+' '+toneWords[i],['#ffc77b','#8dffed','#d8adff'][i],3.05))
    for(const [id,m] of this.labels)if(!seen.has(id)){m.remove();this.labels.delete(id)}
  }
  paintPrompt(d,s){
    const g=this.g,r=g.room,h=d.hero
    const alive=d.foes.filter(f=>f.enemy&&f.hp>0).length
    let prompt='',objective=r.route.label
    if(s.name==='maze'){
      const near=where(g)
      objective='Seals  ·  '+s.excursion.seals.length+' / 3'
      if(near.goal==='seal')prompt=kbd('F')+' Challenge the '+seals[near.index]+' keepers'
      else if(near.goal==='cache')prompt=kbd('F')+' Open the hidden reliquary'
      else if(near.goal==='battle')objective+='   ·   '+alive+' left'
      else if(near.goal==='exit'&&s.excursion.seals.length===3)prompt=kbd('F')+' Escape the Hollow Ways'
      else prompt=kbd('M')+' Map  ·  '+(s.excursion.seals.length===3?'Return to the north arch':'Find the numbered shrines')
    }
    if(s.name==='duel'){
      objective=d.foes[0].enraged?'The sequence reverses':'Break the reflection'
      if(s.cleared)objective='Echo silenced'
    }
    if(s.name==='fight')objective+=r.boss?'':'  ·  '+alive+(r.waves.length?'   /   Wave '+(s.wave+1):' left')
    if(s.name==='loot'){prompt=kbd('F')+' Open reliquary';objective='Collect your spoils'}
    if(s.name==='trader'){prompt=kbd('F')+' Visit the smith';objective='A moment of rest'}
    if(s.name==='gates'){
      const i=r.gates.findIndex(p=>distance(p,h)<3.65)
      prompt=kbd('F')+(i<0?' Choose your route':' Travel to '+routeName(r.gates[i].type,r.depth+1))
      objective=mayDelve(g.run)?'M  ·  Hidden passage found':'Enter a gate'
    }
    if(s.name==='practice'){
      const m=s.meter
      objective=m.hits?m.total+' damage  ·  '+m.rate.toFixed(1)+' DPS (5s)':'Try a weapon art with R'
      prompt=kbd('F')+' Training report'
    }
    if(s.name==='puzzle'){
      const ix=r.sequence[s.cue]
      prompt=s.cue<3?'Remember the chimes  ·  '+(ix!=null?toneWords[ix]:'Listen'):
        `Repeat the chimes  ${kbd('1')} ${kbd('2')} ${kbd('3')}  ·  ${s.played.length}/3   ${kbd('F')} Replay`
    }
    setHTML(this.el.prompt,prompt)
    const hints=g.save.settings.tips
    let text=''
    if(!prompt&&s.ready&&hints)text=`${kbd('W A S D')} Move  ·  Aim with mouse and click to strike  ·  ${kbd('V')} Mouse look  ·  ${kbd('H')} Controls`
    else if(!prompt&&hints&&r.depth===1&&s.age<13)text=`${kbd('Shift')} Parry ${kbd('Space')} Roll ${kbd('G')} Class power ${kbd('← →')} Turn`
    else if(!prompt&&hints&&r.type==='ward'&&s.age<6)text='Shatter the violet wardstone to remove enemy protection.'
    else if(!prompt&&hints&&r.type==='meteor'&&s.age<5)text='Step outside the violet circles before they burst.'
    else if(!prompt&&hints&&r.depth===2&&s.age<9)text=`${kbd('Tab')} Preview leap ${kbd('E')} Leap forward ${kbd('R')} Weapon art ${kbd('Q')} Echo`
    setHTML(this.el.tutorial,text)
    setText(this.el.objective,objective)
    drawGuide(this,d,s)
    setHTML(this.el.chain,d.streak>2&&d.streakTime>0?`<b>${d.streak}</b><span>HIT CHAIN</span><i style="transform:scaleX(${d.streakTime/2.8})"></i>`:'')
    const counter=d.counter>0?'Riposte ready':h.action==='charge'?(h.phase>=.95?'Fully charged':'Charging'):d.hero.hp<=d.hero.max*.22&&d.flasks?'C  ·  Heal':''
    setText(this.el.cue,counter)
  }
  effects(d,dt){
    const v=this.g.view
    for(const e of d.events){
      let style='',txt='',y=1.75
      if(e.type==='damage'&&this.g.save.settings.numbers){
        style=e.c?'crit':e.b===3?'spectral':''
        txt=Math.round(e.a)
      }else if(e.type==='heal'){style='heal';txt='+'+Math.round(e.a)}
      else if(e.type==='parry'){style='parry';txt='Perfect parry'}
      else if(e.type==='block'){style='block';txt='Guarded'}
      else if(e.type==='evade'){style='spectral';txt='Evaded'}
      else if(e.type==='hurt'){style='pain';txt='−'+Math.round(e.a)}
      else if(e.type==='break'){style='pain';txt='Guard broken'}
      else if(e.type==='rebound'){style='parry';txt='Riposte'}
      else if(e.type==='endure'){style='parry';txt='Last vow'}
      else if(e.type==='empty'){
        const t=performance.now()
        if(t-(this.warnTime||0)>1800){
          this.warnTime=t
          this.g.ui.notify(['Recover stamina','Fill your focus to call an Echo',d.flasks?'Health full':'No flasks remaining','Ability recharging'][e.a],1000)
        }
      }
      if(txt&&this.pops.length<32){
        const el=document.createElement('span')
        el.textContent=txt;el.className=style;this.el.floats.append(el)
        this.pops.push({el,x:e.x,z:e.z,y,dx:Math.random()*54-27,t:0})
      }
    }
    this.pops=this.pops.filter(p=>{
      p.t+=dt
      if(p.t>.88){p.el.remove();return false}
      const q=v.project(p.x,p.y+p.t*1.4,p.z)
      p.el.style.left=q.x+p.dx+'px';p.el.style.top=q.y+'px'
      p.el.style.opacity=q.behind?0:Math.min(1,(.88-p.t)*4)
      return true
    })
  }
  draw(d,s,dt){
    this.paintBars(d)
    if(s.dead){this.root.classList.add('dead');return}
    this.paintPrompt(d,s);this.paintWorld(d,s)
    this.radar(d,s);this.effects(d,dt)
  }
}
