// The hall always edits a copy. The live profile remains the only source
// for automatic saves, exports and the descent checkpoint.
import * as A from './armory.js'
import {roleOf,switchRole} from './classes.js'
import {artChoice} from './descent.js'

export function createHall(save,ascended=false,role=roleOf(save)){
  const kit=structuredClone({...save,run:null})
  if(role!==roleOf(kit))switchRole(kit,role)
  const a=kit.armory
  if(ascended){
    a.level=A.MAX_LEVEL
    a.xp=0
    for(const slot of A.SLOTS)a.slots[slot].rank=A.MAX_FORGE
    for(const r of A.RUNES)a.runes[r.id]=A.RUNE_THRESHOLDS.at(-1)
  }
  return {kit,ascended,arts:[0,1,2].map(w=>artChoice(kit,w))}
}

// Count only resolved damage events. A small, fixed five-second window
// prevents a single opening hit from producing an inflated damage rate.
export class PracticeMeter{
  constructor(){
    this.hits=0;this.total=0;this.peak=0;this.best=0
    this.recent=[];this.sum=0
  }
  advance(now){
    while(this.recent.length&&now-this.recent[0].time>=5)
      this.sum-=this.recent.shift().damage
  }
  hit(now,damage){
    this.advance(now)
    this.hits++;this.total+=damage;this.peak=Math.max(this.peak,damage)
    this.recent.push({time:now,damage})
    this.sum+=damage;this.best=Math.max(this.best,this.rate)
  }
  get rate(){return this.sum/5}
}
