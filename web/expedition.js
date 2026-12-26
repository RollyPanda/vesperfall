import {grant} from './armory.js'
import * as D from './descent.js'
import {cellAt,cellCenter,where,guardians,seals,startMaze,inMaze} from './maze.js'

export function embark(g){
  if(g.training||g.loading||!startMaze(g.run))return false
  g.store();g.audio.sfx('portal');return g.enter()
}
function checkpoint(g,cell,silver,heal){
  const r=g.run,h=g.data.hero,q=r.excursion
  D.logBattle(g.save,g.tally);g.tally=D.tally()
  q.safeCell=cell
  if(!q.visited.includes(cell))q.visited.push(cell)
  r.hp=Math.max(1,Math.min(h.max,h.hp+heal));r.energy=g.data.focus;r.flasks=g.data.flasks
  g.engine.wasm.control(3,0,0)
  if(silver){
    const m=grant(g.save.armory,{xp:0,silver,drops:0,runes:0})
    r.silver+=m.silver
  }
  g.engine.wasm.control(1,heal,0)
  g.store()
}
function startFight(g,cell,id,patrol=false){
  const s=g.stage
  if(s.skirmish)return
  s.skirmish={cell,id,patrol}
  for(const f of guardians(g.run,g.room,cell,id,patrol)){
    g.engine.spawn(f)
    g.view.fx.ring(f.x,f.z,1.17,0xff5555,.61)
  }
  g.engine.wasm.control(2,.65,0)
  g.audio.sfx('wind')
  g.soundscape()
  g.ui.notify(patrol?'A patrol found you':'Defeat the seal keepers',1800,'crossed')
}
export function tickMaze(g){
  const d=g.data,q=g.run.excursion,o=g.room,s=g.stage
  const cell=cellAt(d.hero)
  if(!q.visited.includes(cell))q.visited.push(cell)
  if(s.skirmish){
    if(d.foes.some(f=>f.enemy&&f.hp>0))return
    const {id,cell,patrol}=s.skirmish
    s.skirmish=null
    if(patrol){
      q.patrols.push(id)
      checkpoint(g,cell,8,4)
      g.ui.notify('Patrol defeated  ·  +8 silver',2400)
    }else{
      q.seals.push(id)
      const p=cellCenter(cell)
      g.view.fx.ring(p.x,p.z,4,0x6afdeb,.73)
      g.audio.sfx('chime',id+1)
      checkpoint(g,cell,16,11)
      g.ui.live?.intro(seals[id]+' seal restored',q.seals.length+' / 3   ·   +16 silver')
    }
    g.view.lock=0;g.soundscape();return
  }
  const i=o.patrols.indexOf(cell)
  if(i!==-1&&!q.patrols.includes(i)&&D.distance(d.hero,cellCenter(cell))<3.65)startFight(g,cell,i,true)
}
export function mazeInteract(g){
  const {goal,index,cell}=where(g),q=g.run.excursion
  if(goal==='battle')return
  if(goal==='seal')startFight(g,cell,index)
  else if(goal==='cache'){
    q.cache=true
    g.engine.wasm.vitals(g.stats.perks,g.data.hero.hp,g.data.focus,Math.min(4,g.data.flasks+1))
    g.engine.read()
    checkpoint(g,cell,36,16)
    g.ui.notify('Hidden reliquary  ·  +36 silver and a flask',3200,'gem')
    g.audio.sfx('treasure')
  }else if(goal==='exit'&&q.seals.length===3)return leaveMaze(g,true)
  else g.panel('map')
}
export function leaveMaze(g,win=false){
  const r=g.run
  if(!inMaze(r)||g.loading||g.stage.skirmish||g.stage.dead)return false
  const q=r.excursion
  if(win&&q.seals.length!==3)return false
  checkpoint(g,cellAt(g.data.hero),0,0)
  if(win){
    r.secrets++
    const before=D.sheet(g.save).hp
    const payout=grant(g.save.armory,{room:r.depth,drops:1,minRarity:3,runes:2,xp:125,silver:65})
    D.syncHealth(g.save,before)
    r.silver+=payout.silver
    r.pending={xp:payout.xp,silver:payout.silver,levels:payout.levels,healed:0,secret:false,excursion:true,
      items:payout.items.map(it=>it.id),runes:payout.runes,salvage:payout.autoSalvaged.length,
      offered:D.rollRelics(r),picked:[],traded:true}
    g.save.book.labyrinths=(g.save.book.labyrinths||0)+1
  }
  r.excursion={status:win?'done':'retreated'}
  g.store();g.audio.sfx(win?'secret':'portal')
  return g.enter()
}
