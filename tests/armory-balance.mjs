// Deterministic economy probe, run with `node tests/armory-balance.mjs`.
// Assumes full 12-room clears, only standard payouts and no stat rerolls.
// Replace with higher rarity, retain each Vestige, melt other unworn gear,
// socket matching runes, forge cheapest first. This does not model combat.
import * as A from '../web/armory.js'
import assert from 'node:assert/strict'

const bosses = {4:'abbot',8:'widow',12:'regent'}
const samples = 96
const rows = new Map()
const starting = A.stats(A.createArmory())
const effectiveHP = x=>x.hp/(1-x.armor/100)
const swing = x=>x.damage*(1+x.crit/100*(x.critDamage/100-1))*(1+x.haste/100)
function track(run,data) {
  if (!rows.has(run)) rows.set(run,[])
  rows.get(run).push(data)
}

for (let seed=0;seed<samples;seed++) {
  const s = A.createArmory(seed)
  const branch = seed%3
  const order = [branch,(branch+1)%3,(branch+2)%3].flatMap(p=>
    A.TALENTS.filter(t=>t.path===p).map(t=>t.id))
  let maxSkills, maxStones, maxForge
  for (let run=1;run<=50;run++) {
    let swaps=0, earned=0
    for (let room=1;room<=12;room++) {
      const reward = A.grant(s,{room,boss:bosses[room]})
      earned += reward.silver
      for (const item of reward.items) {
        const old = A.equipped(s,item.slot)
        if (old.starter || item.rarity>old.rarity) {
          A.equip(s,item.id)
          swaps++
        }
        if (item.rarity===4) {
          if (s.bag.some(it=>it.key===item.key && it.id!==item.id)) earned+=A.salvage(s,item.id)
        }
      }
      earned += A.salvageBulk(s,3)
      for (const id of order) A.learn(s,id)
      for (const {id,slot} of A.RUNES) {
        if (A.runeRank(s,id)>A.runeRank(s,s.slots[slot].rune)) A.socket(s,slot,id)
      }
      while (true) {
        const cheapest = A.SLOTS.reduce((a,b)=>s.slots[a].rank<=s.slots[b].rank ? a : b)
        if (!A.upgrade(s,cheapest)) break
      }
    }
    const x = A.stats(s)
    const forge = A.SLOTS.reduce((v,k)=>v+s.slots[k].rank,0)
    const runeRanks = A.RUNES.reduce((v,r)=>v+A.runeRank(s,r.id),0)
    if (s.level===A.MAX_LEVEL) maxSkills ??= run
    if (runeRanks===A.RUNES.length*A.RUNE_THRESHOLDS.length) maxStones ??= run
    if (forge===A.SLOTS.length*A.MAX_FORGE) maxForge ??= run
    if ([1,2,3,5,10,15,20,25,30,35,40,50].includes(run)) {
      assert.ok(A.validArmory(s))
      track(run,{level:s.level,swaps,earned,forge,runeRanks,
        swing:swing(x)/swing(starting),eHP:effectiveHP(x)/effectiveHP(starting)})
    }
    if (run===1) assert.ok(swaps>=5)
    if (run===3) for (const key of Object.values(bosses)) assert.ok(s.bag.some(it=>it.key===key))
  }
  track('caps',{maxSkills,maxStones,maxForge})
}

function percentile(list,p) {
  return list.toSorted((a,b)=>a-b)[Math.floor((list.length-1)*p)]
}
const table = {}
for (const [run,data] of rows) {
  const summary = {}
  for (const key of Object.keys(data[0])) {
    const values = data.map(x=>x[key])
    assert.ok(values.every(Number.isFinite))
    summary[key] = run==='caps'
      ? [0.1,0.5,0.9].map(p=>percentile(values,p)).join(' / ')
      : +(values.reduce((total,v)=>total+v,0)/samples).toFixed(2)
  }
  table[run] = summary
}
console.log('Mean values across',samples,'seeds, with swing and effective HP relative to a fresh character')
console.table(Object.fromEntries(Object.entries(table).filter(([k])=>k!=='caps')))
console.log('Clears to cap (10th / 50th / 90th percentiles)',table.caps)
