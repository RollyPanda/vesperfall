// A loss leaves a readable combat signature. The Rust actor reacts to live
// positions and threats, using the recorded actions as a fighting style.
import * as D from './descent.js'
import * as A from './armory.js'

export const MOVES=['Strike','Heavy blow','Skyfall','Weapon art','Parry','Echo','Roll','Power']
export function remember(r,e){
  let id
  if(e.type==='swing'&&e.id===0)id=({0:0,1:1,2:2,4:3})[Math.floor(e.c/4)]
  else if(e.type==='parry')id=4
  else if(e.type==='echo')id=5
  else if(e.type==='dodge')id=6
  else if(e.type==='skill'&&e.id===0&&e.a===3)id=7
  if(id===undefined)return
  r.trace??=[]
  if(r.trace.length===6)r.trace.shift()
  r.trace.push(id)
}
export function capture(save){
  const r=save.run
  if(!r)return
  const arm=save.armory,item=A.equipped(arm,'weapon')
  save.book.remnant={
    seed:r.seed,depth:r.depth,weapon:item.weapon,role:save.role??0,
    tier:Math.min(5,item.rarity+Math.floor(arm.slots.weapon.rank/3)),
    moves:(r.trace||[]).slice(-6),relics:r.relics.slice(-3)
  }
}
export function challenge(g){
  const f=g.save.book.remnant
  if(!f||g.loading||g.save.run)return false
  g.duelRun={seed:D.hash(f.seed,'mirror',f.depth),depth:12,type:'boss',claimed:true,oaths:[],
    level:g.save.armory.level,mode:g.save.settings.mode,energy:50,flasks:1,relics:[],hp:D.sheet(g.save).hp}
  g.audio.sfx('start')
  return g.enter(false,true)
}
export function mirrorRoom(run,f){
  const room=D.buildRoom(run)
  room.remnant=f
  room.curse=null;room.escort=null
  room.name='The Mirror Court'
  room.boss='revenant'
  room.gates=[]
  room.route={icon:'echo',label:'Defeat your former self'}
  room.startZ=7.4
  const difficulty=run.mode==='abyss'?1.66:run.mode==='nightmare'?1.39:run.mode==='story'?.72:1.1
  const depth=Math.min(12,f.depth-1)
  room.spawns=[{kind:'revenant',x:0,z:-4,hp:(1.3+.064*depth+.043*(run.level-1))*Math.sqrt(difficulty),power:(1+.038*depth)*difficulty}]
  return room
}
export function encodeMoves(moves){
  return moves.reduce((value,move,i)=>value|(move<<(3*i)),0)
}
export function collect(save){
  const b=save.book,f=b.remnant
  if(!f||save.run)return false
  const m=A.grant(save.armory,{room:f.depth,silver:52+Math.min(12,f.depth)*4,xp:0,drops:0,runes:1})
  delete b.remnant
  b.kills.revenant=(b.kills.revenant||0)+1
  if(f.relics.length)b.heirloom=f.relics.at(-1)
  return {silver:m.silver,rune:m.runes[0],relics:f.relics,first:b.kills.revenant===1}
}
export function settle(g,win){
  const reward=win?collect(g.save):null
  if(reward)g.store()
  g.audio.sfx(win?'victory':'back')
  g.title()
  g.panel('aftermath',{reward})
}
