import bytes from '../target/wasm32-unknown-unknown/release/vesperfall.wasm'
import {Engine,TICK} from './engine.js'
import {createAudio} from './audio.js'
import {Vault} from './save.js'
import {prepareView,drawScene} from './presentation.js'
import {Controls} from './controls.js'
import * as D from './descent.js'
import * as A from './armory.js'
import * as C from './classes.js'
import {excursionRoom,inMaze,mayDelve} from './maze.js'
import {tickMaze,mazeInteract} from './expedition.js'
import * as Echo from './echo.js'
import {perilTick} from './peril.js'
import {Interface} from './interface.js'
import {createHall,PracticeMeter} from './training.js'

const freshSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]||1
const frames=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
const near=(p,points,max)=>points.findIndex(q=>D.distance(p,q)<max)
const quick=(a,b,c)=>Math.max(a,Math.min(b,c))

export class Game{
  constructor(){
    this.vault=new Vault();this.save=this.vault.read()
    this.canvas=document.querySelector('#world')
    this.audio=createAudio();this.audio.settings(this.save.settings)
    this.enginePromise=Engine.load(bytes).catch(e=>{this.failed=e;return null})
    this.view=null;this.stage=null;this.room=null;this.training=false
    this.screen='title';this.stack=[];this.loading=false
    this.ui=new Interface(this)
    this.input=new Controls(this,this.canvas)
    this.frame=this.frame.bind(this);this.next=0;this.last=0;this.bank=0;this.timeRate=1
    this.watchCareer()
    this.fps=60;this.samples=0;this.averaged=0
    this.unload=()=>{
      if(this.dirty)this.store()
    }
    window.addEventListener('pagehide',this.unload)
    window.addEventListener('resize',()=>this.resize())
    window.addEventListener('keydown',()=>this.audio.unlock(),{capture:true})
    window.addEventListener('pointerdown',()=>this.audio.unlock(),{capture:true})
    this.canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault()
      if(this.view?.software)return
      this.graphicsFailed=true
      if(this.loading||!this.stage)return
      this.input.release()
      try{
        if(this.screen==='play'&&!this.stage.dead)this.panel('pause')
        else if(this.screen==='lighting')this.back()
        prepareView(this,true)
        drawScene(this,0)
      }catch(error){
        this.ui.error('The display stopped. Reload to resume from your chamber checkpoint.',error)
      }
    })
    this.ui.show('title')
    this.soundscape()
    if(this.vault.warning)this.ui.notify(this.vault.warning,9000)
    this.next=requestAnimationFrame(this.frame)
  }
  get run(){return this.dueling?this.duelRun:this.training?this.practiceRun:this.save.run}
  get data(){return this.engine.data}
  get mutable(){return this.dueling?!!this.stage?.ready:!this.stage||this.training||this.run?.claimed&&!inMaze(this.run)||this.stage.ready}
  get kit(){return this.training?this.hall.kit:this.save}
  get stats(){return this.training?D.baseSheet(this.kit,null,this.trial):D.sheet(this.save)}
  get trial(){return this.training?this.hall.arts:null}
  technique(w){return D.technique(this.kit,w,this.trial)}
  setArt(w,choice){
    if(!this.mutable||!D.selectArt(this.kit,w,choice,this.trial))return false
    this.rebuild()
    if(!this.training)this.store()
    this.audio.sfx('learn')
    return true
  }
  get look(){return C.appearance(this.kit)}
  watchCareer(){
    this.mastery=this.save.book.mastery.slice()
    this.level=this.save.armory.level
  }
  setRole(role){
    if(this.stage||this.loading||!C.switchRole(this.save,role))return false
    this.watchCareer()
    this.store()
    this.audio.sfx('equip')
    return true
  }
  setPath(tier,choice){
    // Class and general talents must use the same missing-health scaling.
    if(!this.modify(()=>C.chooseTalent(this.kit,tier,choice)))return false
    this.audio.sfx('learn')
    return true
  }
  store(){
    if(this.mastery){
      const career=C.roleOf(this.save)!==0
      for(const w of career?[0]:[0,1,2]){
        const before=career?this.mastery.reduce((a,b)=>a+b,0):this.mastery[w]
        if(D.skilled(this.save,w)&&before<D.MASTERY[1]){
          const art=D.alternatives(this.save,w)[1]
          this.ui.notify(art[0]+' unlocked  ·  Armory → Arts',5600,art[2])
        }
      }
      const levels=this.save.armory.level-this.level
      if(levels>0){
        const choice=C.TIERS.some(t=>this.level<t&&this.save.armory.level>=t)
        const gain=levels*A.POINTS_PER_LEVEL+' skill points  ·  '+levels+' talent point'+(levels>1?'s':'')
        this.ui.notify('Level '+this.save.armory.level+'  ·  +'+gain+(choice?'  ·  Class choice ready':''),5200,C.current(this.save).icon,'level')
      }
      this.watchCareer()
    }
    const medals=D.medals(this.save)
    const ok=this.vault.store(this.save)
    this.dirty=!ok
    if(!ok&&!this.shownError){this.shownError=true;this.ui.notify(this.vault.warning,7000)}
    if(medals.length)this.ui.notify('Insignia earned  ·  '+medals.join('     '),4700,'crown')
  }
  resize(){
    this.view?.resize()
    this.ui.resize()
    if(this.screen==='lighting')this.ui.reviewLight()
  }
  soundscape(){
    this.audio.scene({menu:!this.stage,paused:this.screen!=='play'&&!!this.stage,biome:this.room?.biome||0,
      boss:this.room?.boss||false,combat:this.stage?.name==='fight'||!!this.stage?.skirmish||this.stage?.name==='duel'})
  }
  panel(screen,params={},remember=true){
    if(this.loading||this.stage?.dead&&screen!=='result')return
    if(remember)this.stack.push({screen:this.screen,params:this.ui.params})
    this.input.release()
    this.screen=screen;this.ui.show(screen,params);this.soundscape()
  }
  back(){
    if(this.loading)return
    const prev=this.stack.pop()
    if(prev)this.panel(prev.screen,prev.params,false)
    else if(this.stage)this.resume()
    else this.title()
  }
  resume(){
    if(!this.stage)return this.title()
    this.stack.length=0
    this.screen='play';this.ui.show('play');this.soundscape()
    this.last=0;this.bank=0
  }
  title(){
    this.training=false;this.hall=null;this.dueling=false;this.loading=false
    this.view?.clear();this.input.release()
    this.stage=null;this.room=null;this.stack.length=0
    this.screen='title';this.ui.show('title');this.soundscape()
  }
  setOption(k,v){
    if(k==='dye'&&this.training){
      this.kit.settings.dye=v
      this.view?.outfit(this.look)
      return
    }
    const o=this.save.settings
    o[k]=v
    this.audio.settings(o)
    if(this.view){
      this.view.options=o
      if(k==='quality'){this.view.autoScale=1;this.view.resize()}
      if(this.room&&k==='dye')this.view.outfit(this.look)
      if(k==='software'&&this.stage){
        if(!v)this.graphicsFailed=this.warnedGraphics=false
        prepareView(this,true)
        drawScene(this,0)
      }
    }
    this.store()
  }
  modify(change){
    if(!this.mutable){this.ui.notify('Clear the chamber to change equipment.');return false}
    if(this.training){
      if(!change(this.kit.armory))return false
      this.rebuild()
      return true
    }
    const pre=D.sheet(this.save).hp
    if(!change(this.save.armory))return false
    if(this.save.run){
      const max=D.sheet(this.save).hp
      this.save.run.hp=quick(1,1+(this.save.run.hp-1)/(pre-1)*(max-1),max)
    }
    this.rebuild()
    this.store()
    return true
  }
  rebuild(){
    if(!this.stage)return
    const s=this.stats,r=this.run
    if(this.training)this.stage.meter=new PracticeMeter()
    this.engine.equip(s,this.training||this.dueling?s.hp:r.hp,this.training?100:r.energy,this.training?3:r.flasks)
    this.engine.read()
    this.view.outfit(this.look);this.ui.status()
  }
  newRun(options={}){
    if(this.loading||this.save.run)return
    const {oaths=[],daily=false,seed}=options
    const dailySeed=D.hash('dawn',new Date().toISOString().slice(0,10))
    D.createRun(this.save,daily?dailySeed:seed||freshSeed(),oaths,this.save.settings.mode,daily)
    this.store();this.audio.sfx('start')
    return this.enter()
  }
  practice(kind='dummy',ascended=this.hall?.ascended??false,role=C.roleOf(this.kit)){
    if(this.loading)return
    if(!C.validRole(role))return
    if(!this.training||this.hall.ascended!==ascended||C.roleOf(this.kit)!==role)this.hall=createHall(this.save,ascended,role)
    this.training=true
    this.practiceKind=kind
    this.practiceRun={depth:1,seed:7354,type:'practice',mode:'normal',flasks:3,oaths:[],energy:100,claimed:false,relics:[]}
    return this.enter(true)
  }
  async enter(training=false,dueling=false){
    if(this.loading)return
    this.training=training;this.dueling=dueling
    if(!this.run)return this.title()
    this.input.release();this.loading=true;this.stack.length=0
    const r=this.run,room=this.room=dueling?Echo.mirrorRoom(r,this.save.book.remnant):inMaze(r)?excursionRoom(r):D.buildRoom(r)
    if(training&&this.practiceKind!=='dummy')room.spawns=[{kind:this.practiceKind,x:0,z:0}]
    this.screen='loading';this.ui.show('loading')
    try{
      this.engine=await this.enginePromise
      if(!this.engine)throw this.failed
      await frames()
      prepareView(this)
      const s=this.stats
      this.engine.room(room,s,training||dueling?s.hp:r.hp,r.energy,r.flasks)
      this.tally=D.tally()
      if(room.maze){this.engine.wasm.control(0,room.checkpoint.x,room.checkpoint.z);this.engine.read()}
      const name=dueling?'duel':room.maze?'maze':training?'practice':r.claimed?r.pending?'loot':'gates':room.type==='vault'?'puzzle':room.type==='trader'?'trader':'fight'
      this.stage={name,ready:dueling||room.maze||!r.claimed,excursion:room.maze?r.excursion:null,age:0,played:[],beat:-1,wave:0,cleared:false,ended:false,dead:false,loot:{x:0,z:room.startZ-3},
        delay:0,meteor:2.8,steps:0,hint:0,lastSafe:1}
      if(training)this.stage.meter=new PracticeMeter()
      drawScene(this,TICK)
      await frames()
      this.loading=false;this.resume()
      this.ui.arrival()
      if(room.curse&&!r.claimed)this.ui.notify(room.curse.name+'  ·  '+room.curse.text,4800,room.curse.icon)
      if(r.pending)this.panel('reward')
      else if(!dueling&&r.claimed&&r.depth===12)this.panel('victory')
      if(this.vault.warning)this.ui.notify(this.vault.warning,6800)
    }catch(e){
      console.error(e)
      this.loading=false;this.stage=null
      this.ui.error(this.failed?'The combat engine could not start. Open the downloaded game in current Chrome with WebAssembly enabled.':'This chamber could not open. Reload to try again from the saved checkpoint.',e)
    }
  }
  nextRoom(index){
    if(this.loading||this.training||!D.advance(this.save,index))return
    this.store();this.audio.sfx('portal')
    return this.enter()
  }
  finish(){
    if(!D.finishReward(this.save))return
    this.store();this.stage.name='gates';this.stage.age=0
    this.rebuild();this.resume();this.audio.sfx('portal')
    if(this.run.depth===12){
      this.audio.sfx('victory')
      this.panel('victory')
    }else this.ui.notify(mayDelve(this.run)?'A hidden path opened  ·  M to explore':'Two gates open  ·  Press M to choose a route',3700,'map')
  }
  pickRelic(id){
    if(!D.pickRelic(this.save,id))return false
    this.store();this.rebuild();this.audio.sfx('learn');return true
  }
  trade(id){
    if(!D.trade(this.save,id))return false
    this.store();this.rebuild();this.audio.sfx('forge');return true
  }
  retire(result='retired'){
    if(this.training)return this.title()
    D.endRun(this.save,result)
    this.store();this.title()
  }
  clear(secret=false){
    const r=this.run,s=this.stage,d=this.data
    if(this.training||r.claimed||d.hero.hp<=0)return
    const grant=D.claim(this.save,{hp:d.hero.hp,energy:d.focus,flasks:d.flasks},this.tally,secret)
    if(!grant)return
    this.store()
    this.engine.wasm.control(3,0,0)
    this.rebuild()
    s.age=0;s.name='loot';s.ready=false
    const p=d.hero,range=3
    const dx=this.view.direction(),o=this.room
    let prize
    for(let j=0;j<9;j++){
      const t=j*.72
      prize={x:quick(1.5-o.rx,o.rx-1.5,p.x+(dx.x*Math.cos(t)-dx.z*Math.sin(t))*range),
        z:quick(1.5-o.rz,o.rz-1.5,p.z+(dx.z*Math.cos(t)+dx.x*Math.sin(t))*range)}
      if(D.distance(p,prize)>1.72&&o.pillars.every(a=>D.distance(a,prize)>a.r+1.3))break
    }
    s.loot=prize
    this.view.fx.ring(prize.x,prize.z,2.4,0xffd058,.72)
    this.view.fx.sparks.burst(prize.x,.75,prize.z,0xffda61,38,3)
    this.audio.sfx(secret?'secret':'clear')
    this.soundscape()
    this.ui.clear(grant,secret)
  }
  recenter(){
    const {hero:h}=this.data
    this.view.yaw=Math.atan2(h.dx,-h.dz);this.view.pitch=0
  }
  number(k){
    const s=this.stage
    if(s.name==='puzzle')this.tone(k)
    else if(s.name==='gates'&&k<2)this.nextRoom(k)
    else if(this.training){
      if(k===2)this.engine.wasm.control(4,0,0)
      else this.practice(k===0?'guard':'archer')
    }
  }
  tone(index){
    const s=this.stage,o=this.room
    if(s.cue<3||s.cue==null)return
    this.audio.sfx('chime',index)
    if(index!==o.sequence[s.played.length]){
      this.ui.notify('A false note wakes the guard.',3400,'crossed')
      for(const f of o.trapSpawn())this.engine.spawn(f)
      s.name='fight';s.age=0;this.soundscape()
      return
    }
    s.played.push(index)
    const p=o.tones[index];this.view.fx.ring(p.x,p.z,2.6,0x87fef6,.6)
    if(s.played.length===3)this.clear(true)
  }
  interact(){
    const s=this.stage,o=this.room,h=this.data.hero
    if(!s||s.dead)return
    s.ready=false
    if(s.name==='maze'){mazeInteract(this);return}
    if(s.name==='loot'){this.audio.sfx('treasure');this.panel('reward');return}
    if(s.name==='gates'){
      const idx=near(h,o.gates,3.65)
      if(idx<0)this.panel('map')
      else this.nextRoom(idx)
    }
    if(s.name==='puzzle'){
      const i=near(h,o.tones,2.7)
      if(i>=0)this.tone(i)
      else{s.age=0;s.cue=-1;s.played=[]}
    }
    if(s.name==='trader'){this.clear();this.panel('reward')}
    if(s.name==='practice')this.panel('practice')
  }
  onEvent(e){
    const d=this.data,t=this.tally,b=d.hero
    const a=this.view.direction()
    const pan=quick(-1,1,((b.x-e.x)*a.z+(e.z-b.z)*a.x)/9)
    const sound=e.type==='kill'&&e.id===0?'death':e.type
    const value=e.type==='damage'?e.c:e.type==='swing'?(e.id===99?-1:e.c):e.a
    this.audio.sfx(sound,value,pan)
    if(this.run&&!this.training&&!this.dueling&&!this.stage.dead&&
        (this.stage.name==='fight'||this.stage.skirmish))Echo.remember(this.run,e)
    if(e.type==='damage'&&this.training&&d.foes[e.id-1]?.kind!=='urn')this.stage.meter.hit(d.time,e.a)
    if(e.type==='damage'&&e.c)t.crit++
    if(e.type==='parry')t.parries++
    if(e.type==='evade')t.evades++
    if(e.type==='echo')t.echo++
    if(e.type==='kill'&&e.id){
      const f=d.foes[e.id-1]
      if(f.enemy)t.kills[f.kind]=(t.kills[f.kind]||0)+1
    }
  }
  progress(dt){
    const s=this.stage,d=this.data,r=this.run
    s.age+=dt
    this.tally.best=Math.max(this.tally.best,d.streak)
    if(!s.dead&&(!r?.claimed||s.name==='maze'))this.tally.time+=dt
    const dead=d.hero.hp<=0
    if(dead&&!s.dead){
      s.dead=true;s.age=0;this.input.release()
      if(!this.training&&!this.dueling){
        Echo.capture(this.save)
        D.endRun(this.save,'fallen',this.tally)
        this.store()
      }
    }
    if(s.dead){
      if(s.age>1.22){
        if(this.dueling)return Echo.settle(this,false)
        if(this.training)return this.practice(this.practiceKind)
        this.panel('result',{},false)
      }
      return
    }
    if(s.name==='duel'&&d.foes.every(f=>f.hp<=0)){
      if(!s.cleared){
        s.cleared=true;s.age=0;this.engine.wasm.control(3,0,0)
        this.view.fx.ring(d.hero.x,d.hero.z,3.35,0xf59eff,.8)
      }
      if(s.age>.95)return Echo.settle(this,true)
    }
    if(s.name==='maze')tickMaze(this)
    // Safe rooms permit using a flask or spending focus. Persist only a
    // changed vital, and preserve the entry checkpoint during actual fights.
    if((s.name==='gates'||s.name==='loot')&&r&&
      (Math.fround(r.hp)!==d.hero.hp||r.flasks!==d.flasks||Math.fround(r.energy)!==d.focus)){
      r.hp=Math.max(1,d.hero.hp);r.flasks=d.flasks;r.energy=d.focus
      this.store()
    }
    if(s.name==='fight'){
      const alive=d.foes.filter(f=>f.hp>0&&f.enemy)
      if(alive.length)perilTick(this,alive,dt)
      if(alive.length===0){
        const wave=this.room.waves[s.wave]
        if(wave){
          if(!s.delay)this.ui.notify('Reinforcements approaching',1700,'crossed')
          s.delay+=dt
          if(s.delay>1.47){
            s.wave++;s.delay=0
            for(const unit of wave)this.engine.spawn(unit)
            this.engine.wasm.control(1,7,15)
          }
        }else this.clear()
      }else if(r.type==='meteor'){
        s.meteor-=dt
        if(s.meteor<=0){
          s.meteor=2.72
          const h=d.hero
          for(let i=0;i<3;i++){
            const a=d.time*1.94+i*2.37
            this.engine.wasm.hazard(0,h.x+(i?Math.cos(a)*3.5:0),h.z+(i?Math.sin(a)*3.5:0),2.1,this.room.trapPower,1.19+i*.14)
          }
        }
      }
    }
    if(s.name==='puzzle'){
      const beat=Math.floor((s.age-.5)/1.06)
      if(beat!==s.cue&&beat<4){
        s.cue=beat
        if(beat>=0&&beat<3){
          const index=this.room.sequence[beat],p=this.room.tones[index]
          this.audio.sfx('chime',index)
          this.view.fx.ring(p.x,p.z,3,0x8bfff7,1.)
        }
      }
    }
    if(s.name==='practice'){
      s.meter.advance(d.time)
      if(d.hero.hp<d.hero.max*.23)this.engine.wasm.control(1,1000,0)
      if(d.foes.every(f=>f.hp<=0)&&!s.ended){s.ended=true;this.ui.notify('Practice complete  ·  Press F for another opponent',4200)}
    }
    if(d.hero.speed>1.6&&['idle','sprint'].includes(d.hero.action)){
      s.steps+=dt*d.hero.speed
      if(s.steps>2.1){s.steps%=2.1;this.audio.sfx('step',d.hero.speed)}
    }
  }
  play(dt,input=null,render=true){
    const s=this.stage
    const i=input||this.input.sample(dt)
    if(this.screen!=='play')return
    if(s.ready&&(Math.abs(i.mx)+Math.abs(i.mz)>.05||i.buttons||s.name==='puzzle'))s.ready=false
    if(!s.ready){
      this.bank+=dt
      let first=true
      while(this.bank>=TICK){
        this.engine.tick(i)
        if(first)this.input.pulse=0
        first=false;this.bank-=TICK
      }
    }
    const d=this.engine.read()
    for(const e of d.events)this.onEvent(e)
    const events=d.events.slice()
    if(!s.ready)this.progress(dt)
    if(this.screen!=='play'||this.loading)return
    if(!d.events.length&&events.length)d.events=events
    if(render){
      drawScene(this,dt)
      this.ui.hud(d,s,dt)
    }
  }
  frame(now){
    this.next=requestAnimationFrame(this.frame)
    if(this.manual||document.hidden||this.screen!=='play'||this.loading)return
    const real=this.last?(now-this.last)*.001:1/60
    this.last=now
    const dt=Math.min(.115,real)
    if(!this.stage.ready){
      this.samples++;this.averaged+=real
      if(this.averaged>=2.6){
        this.fps=this.samples/this.averaged
        if(!this.view.software&&this.save.settings.quality===1&&this.view.autoScale>.63&&this.fps<38){
          this.view.autoScale=Math.max(.62,this.view.autoScale-.12);this.view.resize()
        }
        this.samples=0;this.averaged=0
      }
    }
    try{this.play(dt)}catch(e){
      console.error(e)
      this.input.release()
      this.screen='error'
      this.ui.error('Your checkpoint is safe. Reload to resume the current chamber.',e)
    }
  }
}
