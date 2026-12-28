import * as A from './armory.js'
import * as C from './classes.js'
import {classPage,gearArt,weaponArt,sets} from './orders.js'
import * as D from './descent.js'
import {icon,art,button,small,label,num,esc} from './glyphs.js'

export const slotNames={weapon:'Weapon',helm:'Helm',chest:'Armor',boots:'Boots',charm:'Charm'}
const boots={weapon:'blade',helm:'helm',chest:'chest',boots:'boot',charm:'gem'}
const pathColors=['#f69867','#efca82','#76dedf']
const talentMarks=['flame','wind','bolt','blade','crossed','comet','shield','heart','helm','focus','flask','crown','boot','dodge','echo','leap','eclipse','star']
const find=(a,id)=>a.bag.find(t=>t.id===Number(id))
const color=(i)=>A.RARITY_COLORS[i]
const isWorn=(a,item)=>a.slots[item.slot].id===item.id
const description=(stats)=>A.statLines(stats).join('  ·  ')
export function itemTag(i,save,inList=false){
  const set=inList&&C.armorSet(save,i)
  const type=i.slot==='weapon'?C.current(save).weapons[i.weapon]:set?set.name+' set':slotNames[i.slot]
  return `<span style="color:${color(i.rarity)}">${A.RARITIES[i.rarity]} · ${type}</span>`
}
function setBonuses(set,count){
  return `<div class="set-bonuses">${set.bonuses.map((stats,i)=>
    `<span class="${count>=i+2?'active':''}"><b>${i+2} pc</b> ${description(stats)}</span>`
  ).join('')}</div>`
}
function setPreview(save,it,compact=false){
  if(!C.ARMOR_SLOTS.includes(it.slot))return ''
  const set=C.armorSet(save,it),old=C.armorSet(save,A.equipped(save.armory,it.slot))
  const worn=C.wornSets(save),before=worn.get(set)||0,after=C.wornSets(save,it).get(set)||0
  const lost=old!==set&&worn.get(old)>=2?worn.get(old):0
  if(!set&&!lost)return ''
  return `<div class="set-preview">
    ${set?`<div class="set-title">${icon(set.icon,16)} ${set.name} set
      <span>${before===after?'':before+' → '}${after} / 3${isWorn(save.armory,it)?' worn':''}</span></div>
      ${compact?'':setBonuses(set,after)}`:''}
    ${lost?`<small class="neg">${old.name} ${lost} → ${lost-1} · ${description(old.bonuses[lost-2]).replace('+','−')}</small>`:''}
  </div>`
}
function setCollection(save){
  const a=save.armory,worn=C.wornSets(save)
  return `<div class="armor-sets"><h4>Armor sets</h4>
    <p class="dim">Match two or three pieces for bonuses. Select a piece to inspect it. Checks mark equipped gear.</p>
    ${C.current(save).sets.map(set=>{
      const count=worn.get(set)||0
      return `<div class="set-row">
        <div class="set-title">${icon(set.icon,18)} ${set.name} <span>${count} / 3 worn</span>
          <div class="set-pieces">${C.ARMOR_SLOTS.map(slot=>{
            // Prefer the worn piece, then the newest of the best rarity held.
            const it=a.bag.filter(i=>i.slot===slot&&C.armorSet(save,i)===set).sort(byQuality(a))[0]
            const on=it&&isWorn(a,it)
            const title=set.name+' · '+slotNames[slot]+' · '+(it?(on?'Equipped · ':'Inspect · ')+C.gear(save,it).name:'Missing')
            return `<button ${it?'data-act="setpiece:'+it.id+'"':'disabled'} class="${on?'worn':''}" aria-label="${esc(title)}" title="${esc(title)}">${icon(boots[slot],17)}${on?icon('check',12):''}</button>`
          }).join('')}</div>
        </div>${setBonuses(set,count)}
      </div>`
    }).join('')}</div>`
}
const byQuality=a=>(x,y)=>Number(isWorn(a,y))-Number(isWorn(a,x))||y.rarity-x.rarity||y.id-x.id
function statSheet(s,next=s){
  return `<div class="sheet">${Object.keys(A.STAT_LABELS).map(k=>{
    const diff=num(next[k]-s[k])
    return `<div><span>${A.STAT_LABELS[k]}</span><b>${diff?`<em class="${diff>0?'pos':'neg'}">${diff>0?'+':''}${diff}</em>`:''}${num(s[k])}${A.STAT_UNITS[k]}</b></div>`
  }).join('')}</div>`
}
function delta(s,next){
  const changes=Object.keys(A.STAT_LABELS).filter(k=>num(next[k]-s[k])!==0)
  return changes.length?`<div class="changes"><b>Net change</b>${changes.map(k=>{
    const n=num(next[k]-s[k])
    return `<span class="${n>0?'pos':'neg'}">${n>0?'+':''}${n}${A.STAT_UNITS[k]} ${A.STAT_LABELS[k]}</span>`
  }).join('')}</div>`:''
}
export function itemSummary(save,it,actions=true){
  const a=save.armory,on=isWorn(a,it)
  it=C.gear(save,it)
  return `<article class="drop" style="--rarity:${color(it.rarity)}">${gearArt(C.roleOf(save),it)}<div class="droptext">
    <div class="eyebrow">${itemTag(it,save)}</div><h4>${esc(it.name)}</h4>
    <p>${description(it.stats)||esc(it.description)}</p>
    ${it.perk===null?'':`<p class="gold">${A.PERKS[it.perk]}</p>`}
    ${setPreview(save,it,true)}
    ${on?'':delta(D.sheet(save),D.sheet(save,it))}
    </div>${actions?button('equip:'+it.id,on?'Equipped':'Equip',on?'check':'','compact',on):''}</article>`
}
function slots(save,sel){
  const a=save.armory
  const active=[...C.wornSets(save)].find(([,n])=>n>=2)
  return `<section class="loadout"><h4 class="label">Equipment</h4>${A.SLOTS.map(slot=>{
    const it=C.gear(save,A.equipped(a,slot)),s=a.slots[slot],set=C.armorSet(save,it)
    return `<button class="slot ${sel===slot?'selected':''}" style="--rarity:${color(it.rarity)}" data-act="slot:${slot}">${gearArt(C.roleOf(save),it)}
      <span><small>${esc([slotNames[slot],set?.name,s.rune].filter(Boolean).join(' · '))}</small><strong>${esc(it.name)}</strong></span>
      <b>${s.rank?'+'+s.rank:icon(boots[slot],15)}</b></button>`
  }).join('')}
  ${button('setview',active?active[0].name+' set · '+active[1]+'/3':'Armor sets',active?.[0].icon||'shield','thin compact set-link')}</section>`
}
function equipment(g,p){
  const a=g.kit.armory,slot=p.slot||'weapon',it=C.gear(g.kit,find(a,p.id)||A.equipped(a,slot)),cell=a.slots[slot]
  const technique=it.weapon==null?null:g.technique(it.weapon)
  const on=isWorn(a,it),items=a.bag.filter(x=>x.slot===slot).sort(byQuality(a))
  const next=A.upgradeCost(a,slot),forge=A.forgeStats(a,slot),re=A.reforgeCost(a,it.id)
  const compare=item=>g.training?D.baseSheet(g.kit,item,g.trial):D.sheet(g.kit,item)
  return `<div class="arsenal-grid">${slots(g.kit,slot)}
    <section class="kit-list"><div class="row between"><h4 class="label">${slotNames[slot]}${slot==='boots'||slot==='chest'?'':'s'}</h4><span class="dim">${a.bag.length} / ${A.MAX_BAG} held</span></div>
    <div class="kit-scroll">${items.map(i=>`<button class="inventory-item ${it.id===i.id?'selected':''}" data-act="select:${i.id}" style="--rarity:${color(i.rarity)}">
      ${gearArt(C.roleOf(g.kit),i)}<span><strong>${esc(C.gear(g.kit,i).name)}</strong><small>${itemTag(i,g.kit,true)}</small></span>
      ${isWorn(a,i)?icon('check',16):i.locked?icon('lock',16):''}</button>`).join('')}</div>
    ${button('bulk','Salvage spare Iron & Tempered gear','anvil','thin compact',!g.mutable)}</section>
    <section class="detail" style="--rarity:${color(it.rarity)}">
    <div class="item-show">${gearArt(C.roleOf(g.kit),it)}<div><div class="eyebrow">${itemTag(it,g.kit)}</div><h3>${esc(it.name)}${cell.rank?' +'+cell.rank:''}</h3>
    <div class="dim">${esc(it.description)}</div></div></div>
    ${it.weapon!=null?`<p>${sets(C.roleOf(g.kit),it.weapon)}</p><div class="weapon-art">${icon(technique[2],22)}<span><b>${technique[0]} · R</b> ${technique[1]}</span></div>`:''}
    ${it.affix?`<p class="rarity">${esc(it.affix.name)} · ${description(it.affix.stats)}</p>`:''}
    ${it.perk==null?'':`<p class="gold">${A.PERKS[it.perk]}</p>`}
    <p class="bright">${description(it.stats)}</p>
    ${setPreview(g.kit,it)}
    ${on?'':delta(compare(),compare(it))}
    <div class="row wrap">${button('equip:'+it.id,on?'Equipped':'Equip',on?'check':'blade','primary compact',on||!g.mutable)}
      ${it.starter?'':small('pin:'+it.id,it.locked?'lock':'unlock',it.locked?'Unlock item':'Protect from salvage')}
      ${it.starter?'':button('melt:'+it.id,'Salvage · '+A.salvageValue(it),'','compact',!g.mutable||on||it.locked)}
      ${re!==null?button('reforge:'+it.id,'Reroll affix · '+re,'reset','compact',!g.mutable||re>a.silver):''}</div>
    <div class="forge-box"><div class="row">${art(8)}<div><h4>${slotNames[slot]} forge · +${cell.rank}</h4><small>Upgrades stay in this slot when you swap gear.</small></div></div>
    <div class="pips">${Array.from({length:A.MAX_FORGE},(_,i)=>`<i class="${i<cell.rank?'lit':''}"></i>`).join('')}</div>
    <small>${description(forge)||'Unforged'} ${next==null?'':` → ${description(A.forgeStats(a,slot,1))}`}</small>
    <div class="row">${button('upgrade:'+slot,next==null?'Maximum rank':'Temper · '+next+' silver','anvil','golden compact',!g.mutable||next===null||a.silver<next)}
    ${button('armtab:runes',cell.rune?'Rune · '+cell.rune:'Socket rune','rune','compact')}</div></div>
    </section></div>`
}
function runes(g,p){
  const a=g.kit.armory,slot=p.slot||'weapon',cell=a.slots[slot]
  return `<div class="arsenal-grid rune-layout">${slots(g.kit,slot)}<section class="rune-board">
    <div class="row between"><h4>${slotNames[slot]} socket</h4>${cell.rune?button('socket:none','Remove '+cell.rune,'close','compact',!g.mutable):''}</div>
    <p>Each rune can bind to one slot. Match its favored slot for an extra rank. Copies raise its rank at 3, 7 and 15 fragments.</p>
    <div class="runes">${A.RUNES.map((r,i)=>{
      const rank=A.runeRank(a,r.id),inSlot=A.SLOTS.find(k=>a.slots[k].rune===r.id),next=A.RUNE_THRESHOLDS[rank]
      return `<button data-act="socket:${r.id}" class="rune ${cell.rune===r.id?'selected':''}" ${!rank||!g.mutable?'disabled':''}>
      <i style="--h:${i*33}deg">${art(10)}</i><span><b>${r.name} ${rank?'· '+rank:''}</b>
      <small>${rank?description(A.runeStats(a,r.id,slot)):description(r.stats)}</small>
      <small class="${slot===r.slot?'gold':''}">${slotNames[r.slot]} affinity · ${inSlot?'On '+slotNames[inSlot]:!rank?'Unfound':'Free'}</small></span>
      <em>${rank?next?a.runes[r.id]+'/'+next:'MAX':icon('lock',15)}</em></button>`
    }).join('')}</div></section></div>`
}
function talents(g,p){
  const a=g.kit.armory,t=A.TALENTS.find(x=>x.id===p.talent)||A.TALENTS[0]
  return `<div class="talent-grid"><div class="grove">
    ${A.PATHS.map((path,i)=>{
      const entries=A.TALENTS.filter(n=>n.path===i)
      return `<div class="branch" style="--path:${pathColors[i]}"><h3>${path}</h3><div class="boughs">
        <svg class="connectors" viewBox="0 0 200 400" preserveAspectRatio="none" fill="none" stroke-width="1.5">
          ${[0,1].map((j)=>`<path d="M100 50L${j?148:52} 150" stroke="${a.talents.includes(entries[0].id)?'currentColor':'#46505a'}"/>
          <path d="M${j?148:52} 150v100" stroke="${a.talents.includes(entries[1+j].id)?'currentColor':'#46505a'}"/>
          <path d="M${j?148:52} 250L100 350" stroke="${a.talents.includes(entries[3+j].id)?'currentColor':'#46505a'}"/>`).join('')}</svg>
        ${entries.map((n,j)=>{
          const learned=a.talents.includes(n.id),open=A.canLearn(a,n.id)
          return `<button data-act="node:${n.id}" title="${n.name} · ${n.description}" class="talent ${learned?'learned':open?'available':''} ${n.id===t.id?'selected':''}" style="grid-area:${n.tier+1} / ${j===0||j===5?'1 / auto / 3':j%2===1?1:2}">
            <span>${icon(talentMarks[i*6+j],23)}</span><b>${n.name}</b></button>`
        }).join('')}
      </div></div>`
    }).join('')}</div>
    <aside class="talent-info" style="--path:${pathColors[t.path]}">
      ${label('Available points')}<div class="big-value">${A.points(a)}</div>
      <div class="node-title">${icon(talentMarks[A.TALENTS.indexOf(t)],36)}<h3>${t.name}</h3></div>
      <div class="eyebrow">${A.PATHS[t.path]}  ·  ${t.tier===3?'Keystone':'Tier '+(t.tier+1)}</div>
      <p>${t.description}</p>
      ${t.requires.length?`<small>Requires ${t.requires.map(id=>A.TALENTS.find(n=>n.id===id).name).join(' or ')}</small>`:''}
      ${button('learn:'+t.id,a.talents.includes(t.id)?'Learned':'Learn · '+t.cost+' point'+(t.cost===1?'':'s'),'plus','primary',!g.mutable||!A.canLearn(a,t.id))}
      <p class="dim">Gain a point each level. Respecialize for free.</p>${button('respec','Reset talents','reset','compact thin',!g.mutable||!a.talents.length)}
    </aside></div>`
}
function sheet(g){
  const s=g.stats,b=g.kit.book,dyes=D.unlockedDyes(b)
  return `<div class="character-grid"><section><h4>Combat attributes</h4><p class="dim">Includes gear, set bonuses, talents, mastery and active relics.</p>${statSheet(s)}
    <h4>Cloak dyes</h4><div class="dyes">${D.DYES.map(([name,c,why],i)=>`<button data-act="dye:${i}" title="${why}" style="--swatch:${c}" class="${i===g.kit.settings.dye?'selected':''}" ${dyes[i]?'':'disabled'}><i></i>${name} ${!dyes[i]?icon('lock',14):i===g.kit.settings.dye?icon('check',14):''}</button>`).join('')}</div>
    <p class="dim">Hover over a locked dye for its challenge.</p></section>
    <section>${setCollection(g.kit)}<h4>Weapon mastery</h4><p class="dim">Each rank grants +0.7 damage and +2% posture damage while wielding that weapon.</p>
    ${b.mastery.map((n,i)=>{
      const rank=D.weaponRank(n),next=D.MASTERY[rank+1]
      return `<div class="mastery">${weaponArt(C.roleOf(g.kit),i)}<div><div class="row between"><strong>${C.current(g.kit).weapons[i]} · ${rank}</strong><small>${next?n+' / '+next:'Mastered'}</small></div>
        <div class="meter"><i style="width:${next?100*n/next:100}%"></i></div></div></div>`
    }).join('')}
    </section></div>`
}
function arts(g){
  const equipped=g.stats.weapon,role=C.roleOf(g.kit),meta=C.current(g.kit)
  const hint=g.training?'All arts are open for practice. Selections here reset when you leave the hall.':
    role?'Learn a second art after 12 kills with this class. All three weapon forms share it.':
    'Learn a second art after 12 kills with a weapon. Switch freely before combat or after clearing a chamber.'
  return `<div class="art-intro"><h3>Weapon arts</h3><p>${hint}</p></div>
    <section class="techniques">${meta.weapons.map((name,w)=>{
      if(role&&w!==equipped)return ''
      const n=D.masteryCount(g.kit,w),rank=D.weaponRank(n),ready=D.skilled(g.kit,w)
      const selected=D.artChoice(g.kit,w,g.trial)
      const remaining=D.MASTERY[1]-n
      return `<div class="technique-row ${equipped===w?'current':''}">
        <div class="technique-weapon">${weaponArt(role,w)}
          <div>${label(equipped===w?'Equipped · R':'Mastery '+rank)}<h4>${name}</h4>
          <small>${ready?n+' kills':remaining+' more '+(remaining===1?'kill':'kills')}</small></div></div>
        ${D.alternatives(g.kit,w).map(([name,desc,glyph],i)=>{
          const locked=i===1&&!ready&&!g.training,chosen=i===selected
          return `<button class="technique ${chosen?'selected':''} ${locked?'sealed':''}"
            data-act="tech:${w*2+i}" aria-pressed="${chosen}" ${!g.mutable||locked||chosen?'disabled':''}>
            <span class="sig">${icon(glyph,31)}</span><span><h4>${name}</h4><small>${desc}</small></span>
            ${icon(locked?'lock':chosen?'check':'plus',18)}
          </button>`
        }).join('')}
      </div>`
    }).join('')}</section>
    ${role?`<div class="order-notes"><div><h4>${meta.passive[0]} · Passive</h4><p>${meta.passive[1]}</p></div><div><h4>${meta.power[0]} · G</h4><p>${meta.power[1]}</p></div></div>`:''}
    <div class="row between art-foot"><small>All arts cost 20 stamina. ${role?'7.5 s cooldown':'Sword 7.5 s · Glaive 6.5 s · Greatblade 8 s'}</small>
    ${button('armtab:kit','Equipment','shield','compact')}</div>`
}
export function arsenal(g,p){
  const a=g.kit.armory,key=p.tab||'kit',next=A.xpNext(a)
  return `<div class="equip-header"><div class="tabs">${[['kit','Equipment','bag'],['talents','Talents · '+A.points(a),'tree'],['runes','Runes','rune'],['arts','Arts','crossed'],['discipline','Class'+(C.pointsReady(a)?' · '+C.pointsReady(a):''),'crown'],['sheet','Character','helm']].map(([k,t,i])=>button('armtab:'+k,t,i,k===key?'selected':'')).join('')}</div>
    <div class="row"><span class="wallet">${art(9)} ${a.silver}</span><strong>Lv. ${a.level}</strong> <small>${next?a.xp+' / '+next+' XP':'MAX'}</small></div></div>
    ${g.mutable?'':'<p class="read-only">Clear the chamber to change your build.</p>'}
    ${({kit:equipment,talents,runes,arts,discipline:classPage,sheet})[key](g,p)}`
}
export function arsenalEvent(ui,act,id){
  const g=ui.g,a=g.kit.armory,p=ui.params,slot=p.slot||'weapon',it=find(a,id)?C.gear(g.kit,find(a,id)):null
  const change=(fn,success,sound='equip')=>{
    if(g.modify(fn)){
      g.audio.sfx(sound)
      if(success)ui.notify(success)
      ui.refresh()
    }
  }
  switch(act){
    case 'path':{
      const tier=Math.floor(+id/2),pick=(+id%2)+1
      if(g.setPath(tier,a.path?.[tier]===pick?0:pick))ui.refresh()
      break
    }
    case 'tech':{
      const w=Math.floor(+id/2)
      if(g.setArt(w,+id%2)){
        ui.refresh()
        ui.notify(C.current(g.kit).weapons[w]+'  ·  '+g.technique(w)[0],1700,'crossed')
      }
      break
    }
    case 'armtab':p.tab=id;ui.refresh();break
    case 'setview':
      p.tab='sheet';ui.refresh()
      ui.root?.querySelector('.armor-sets')?.scrollIntoView({block:'nearest'})
      break
    case 'setpiece':
      if(!C.armorSet(g.kit,it))break
      p.tab='kit';p.slot=it.slot;p.id=it.id;ui.refresh()
      ui.root?.querySelector('.inventory-item.selected')?.scrollIntoView({block:'nearest'})
      ui.root?.querySelector('.detail')?.scrollIntoView({block:'nearest'})
      break
    case 'slot':p.slot=id;p.id=null;ui.refresh();break
    case 'select':p.id=Number(id);ui.refresh();break
    case 'node':p.talent=id;ui.refresh();break
    case 'learn':change(a=>A.learn(a,id),'Talent learned','learn');break
    case 'respec':change(a=>A.respec(a),'Points refunded','learn');break
    case 'socket':change(a=>A.socket(a,slot,id==='none'?null:id),id==='none'?'Rune removed':'Rune bound','learn');break
    case 'dye':if(D.unlockedDyes(g.kit.book)[+id]){g.setOption('dye',+id);ui.refresh()}break
    case 'equip':change(a=>A.equip(a,+id),'Equipped '+it.name);break
    case 'pin':change(a=>A.toggleLock(a,+id));break
    case 'upgrade':change(a=>A.upgrade(a,id),slotNames[id]+' tempered','forge');break
    case 'reforge':change(a=>A.reforge(a,+id),'New affix rolled','forge');break
    case 'bulk':case 'melt':{
      const bulk=act==='bulk'
      const copy=structuredClone(a),val=bulk?A.salvageBulk(copy):A.salvage(copy,+id)
      if(!val){ui.notify('No spare gear to salvage.');break}
      ui.confirm('Salvage gear?',(bulk?'Melt all unequipped, unlocked Iron and Tempered gear':'Melt '+it.name)+' for '+val+' silver? This cannot be undone.',()=>{
        p.id=null;change(a=>bulk?A.salvageBulk(a):A.salvage(a,+id),'Received '+val+' silver','forge')
      })
      break
    }
    default:return false
  }
  return true
}
