import * as A from './armory.js'
import * as D from './descent.js'
import {icon,art,itemArt,button,small,label,num} from './glyphs.js'

export const slotNames={weapon:'Weapon',helm:'Helm',chest:'Armor',boots:'Boots',charm:'Charm'}
const boots={weapon:'blade',helm:'helm',chest:'chest',boots:'boot',charm:'gem'}
const pathColors=['#f69867','#efca82','#76dedf']
const talentMarks=['flame','wind','bolt','blade','crossed','comet','shield','heart','helm','focus','flask','crown','boot','dodge','echo','leap','eclipse','star']
const find=(a,id)=>a.bag.find(t=>t.id===Number(id))
const color=(i)=>A.RARITY_COLORS[i]
const isWorn=(a,item)=>a.slots[item.slot].id===item.id
const description=(stats)=>A.statLines(stats).join('  ·  ')
const weaponInfo=w=>[
  'A nimble three-hit chain with a wide finishing cut.',
  'The longest reach and the quickest thrusts. Narrow against crowds.',
  'Deliberate swings. High impact against armor and tightly packed foes.'
][w]
export const itemTag=i=>`<span style="color:${color(i.rarity)}">${A.RARITIES[i.rarity]} · ${i.slot==='weapon'?A.WEAPONS[i.weapon]:slotNames[i.slot]}</span>`
function statSheet(s,next=s){
  return `<div class="sheet">${Object.keys(A.STAT_LABELS).map(k=>{
    const diff=num(next[k]-s[k])
    return `<div><span>${A.STAT_LABELS[k]}</span><b>${diff?`<em class="${diff>0?'pos':'neg'}">${diff>0?'+':''}${diff}</em>`:''}${num(s[k])}${A.STAT_UNITS[k]}</b></div>`
  }).join('')}</div>`
}
function delta(s,next){
  const changes=Object.keys(A.STAT_LABELS).filter(k=>num(next[k]-s[k])!==0)
  return changes.length?`<div class="changes">${changes.map(k=>{
    const n=num(next[k]-s[k])
    return `<span class="${n>0?'pos':'neg'}">${n>0?'+':''}${n}${A.STAT_UNITS[k]} ${A.STAT_LABELS[k]}</span>`
  }).join('')}</div>`:''
}
export function itemSummary(save,it,actions=true){
  const a=save.armory,on=isWorn(a,it)
  return `<article class="drop" style="--rarity:${color(it.rarity)}">${itemArt(it)}<div class="droptext">
    <div class="eyebrow">${itemTag(it)}</div><h4>${it.name}</h4>
    <p>${description(it.stats)||it.description}</p>
    ${it.perk===null?'':`<p class="gold">${A.PERKS[it.perk]}</p>`}
    ${on?'':delta(D.sheet(save),D.sheet(save,it))}
    </div>${actions?button('equip:'+it.id,on?'Equipped':'Equip',on?'check':'','compact',on):''}</article>`
}
function slots(a,sel){
  return `<section class="loadout"><h4 class="label">Equipment</h4>${A.SLOTS.map(slot=>{
    const it=A.equipped(a,slot),s=a.slots[slot]
    return `<button class="slot ${sel===slot?'selected':''}" style="--rarity:${color(it.rarity)}" data-act="slot:${slot}">${itemArt(it)}
      <span><small>${slotNames[slot]}${s.rune?'  ·  '+s.rune:''}</small><strong>${it.name}</strong></span>
      <b>${s.rank?'+'+s.rank:icon(boots[slot],15)}</b></button>`
  }).join('')}</section>`
}
function equipment(g,p){
  const a=g.kit.armory,slot=p.slot||'weapon',it=find(a,p.id)||A.equipped(a,slot),cell=a.slots[slot]
  const technique=it.weapon==null?null:g.technique(it.weapon)
  const on=isWorn(a,it),items=a.bag.filter(x=>x.slot===slot).sort((x,y)=>Number(isWorn(a,y))-Number(isWorn(a,x))||y.rarity-x.rarity||y.id-x.id)
  const next=A.upgradeCost(a,slot),forge=A.forgeStats(a,slot),re=A.reforgeCost(a,it.id)
  return `<div class="arsenal-grid">${slots(a,slot)}
    <section class="kit-list"><div class="row between"><h4 class="label">${slotNames[slot]}s</h4><span class="dim">${a.bag.length} / ${A.MAX_BAG} held</span></div>
    <div class="kit-scroll">${items.map(i=>`<button class="inventory-item ${it.id===i.id?'selected':''}" data-act="select:${i.id}" style="--rarity:${color(i.rarity)}">
      ${itemArt(i)}<span><strong>${i.name}</strong><small>${itemTag(i)}</small></span>
      ${isWorn(a,i)?icon('check',16):i.locked?icon('lock',16):''}</button>`).join('')}</div>
    ${button('bulk','Salvage spare Iron & Tempered gear','anvil','thin compact',!g.mutable)}</section>
    <section class="detail" style="--rarity:${color(it.rarity)}">
    <div class="item-show">${itemArt(it)}<div><div class="eyebrow">${itemTag(it)}</div><h3>${it.name}${cell.rank?' +'+cell.rank:''}</h3>
    <div class="dim">${it.description}</div></div></div>
    ${it.weapon!=null?`<p>${weaponInfo(it.weapon)}</p><div class="weapon-art">${icon(technique[2],22)}<span><b>${technique[0]} · R</b> ${technique[1]}</span></div>`:''}
    ${it.affix?`<p class="rarity">${it.affix.name} · ${description(it.affix.stats)}</p>`:''}
    ${it.perk==null?'':`<p class="gold">${A.PERKS[it.perk]}</p>`}
    <p class="bright">${description(it.stats)}</p>
    ${on?'':delta(D.sheet(g.kit),D.sheet(g.kit,it))}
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
  return `<div class="arsenal-grid rune-layout">${slots(a,slot)}<section class="rune-board">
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
  const a=g.kit.armory,s=g.stats,b=g.kit.book,dyes=D.unlockedDyes(b)
  return `<div class="character-grid"><section><h4>Combat attributes</h4><p class="dim">Includes current gear, talents, mastery and active relics.</p>${statSheet(s)}</section>
    <section><h4>Weapon mastery</h4><p class="dim">Each rank grants +0.7 damage and +2% posture damage while wielding that weapon.</p>
    ${b.mastery.map((n,i)=>{
      const rank=D.weaponRank(n),next=D.MASTERY[rank+1]
      return `<div class="mastery">${art(i)}<div><div class="row between"><strong>${A.WEAPONS[i]} · ${rank}</strong><small>${next?n+' / '+next:'Mastered'}</small></div>
        <div class="meter"><i style="width:${next?100*n/next:100}%"></i></div></div></div>`
    }).join('')}
    <h4>Cloak dyes</h4><div class="dyes">${D.DYES.map(([name,c,why],i)=>`<button data-act="dye:${i}" title="${why}" style="--swatch:${c}" class="${i===g.kit.settings.dye?'selected':''}" ${dyes[i]?'':'disabled'}><i></i>${name} ${!dyes[i]?icon('lock',14):i===g.kit.settings.dye?icon('check',14):''}</button>`).join('')}</div>
    <p class="dim">Hover over a locked dye for its challenge.</p></section></div>`
}
function arts(g){
  const equipped=g.stats.weapon
  const hint=g.training?'All arts are open for practice. Selections here reset when you leave the hall.':
    'Learn a second art after 12 kills with a weapon. Switch freely before combat or after clearing a chamber.'
  return `<div class="art-intro"><h3>Weapon arts</h3><p>${hint}</p></div>
    <section class="techniques">${A.WEAPONS.map((name,w)=>{
      const n=g.kit.book.mastery[w],rank=D.weaponRank(n),ready=D.skilled(g.kit,w)
      const selected=D.artChoice(g.kit,w,g.trial)
      const remaining=D.MASTERY[1]-n
      return `<div class="technique-row ${equipped===w?'current':''}">
        <div class="technique-weapon">${art(w)}
          <div>${label(equipped===w?'Equipped · R':'Mastery '+rank)}<h4>${name}</h4>
          <small>${ready?n+' kills':remaining+' more '+(remaining===1?'kill':'kills')}</small></div></div>
        ${[D.WEAPON_ARTS[w],D.MASTER_ARTS[w]].map(([name,desc,glyph],i)=>{
          const locked=i===1&&!ready&&!g.training,chosen=i===selected
          return `<button class="technique ${chosen?'selected':''} ${locked?'sealed':''}"
            data-act="tech:${w*2+i}" aria-pressed="${chosen}" ${!g.mutable||locked||chosen?'disabled':''}>
            <span class="sig">${icon(glyph,31)}</span><span><h4>${name}</h4><small>${desc}</small></span>
            ${icon(locked?'lock':chosen?'check':'plus',18)}
          </button>`
        }).join('')}
      </div>`
    }).join('')}</section>
    <div class="row between art-foot"><small>All arts cost 20 stamina. Sword 7.5 s · Glaive 6.5 s · Greatblade 8 s</small>
    ${button('armtab:kit','Equipment','shield','compact')}</div>`
}
export function arsenal(g,p){
  const a=g.kit.armory,key=p.tab||'kit',next=A.xpNext(a)
  return `<div class="equip-header"><div class="tabs">${[['kit','Equipment','bag'],['talents','Talents · '+A.points(a),'tree'],['runes','Runes','rune'],['arts','Arts','crossed'],['sheet','Character','helm']].map(([k,t,i])=>button('armtab:'+k,t,i,k===key?'selected':'')).join('')}</div>
    <div class="row"><span class="wallet">${art(9)} ${a.silver}</span><strong>Lv. ${a.level}</strong> <small>${next?a.xp+' / '+next+' XP':'MAX'}</small></div></div>
    ${g.mutable?'':'<p class="read-only">Clear the chamber to change your build.</p>'}
    ${({kit:equipment,talents,runes,arts,sheet})[key](g,p)}`
}
export function arsenalEvent(ui,act,id){
  const g=ui.g,a=g.kit.armory,p=ui.params,slot=p.slot||'weapon',it=find(a,id)
  const change=(fn,success,sound='equip')=>{
    if(g.modify(fn)){
      g.audio.sfx(sound)
      if(success)ui.notify(success)
      ui.refresh()
    }
  }
  switch(act){
    case 'tech':{
      const w=Math.floor(+id/2)
      if(g.setArt(w,+id%2)){
        ui.refresh()
        ui.notify(A.WEAPONS[w]+'  ·  '+g.technique(w)[0],1700,'crossed')
      }
      break
    }
    case 'armtab':p.tab=id;ui.refresh();break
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
