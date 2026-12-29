import * as A from './armory.js'
import * as C from './classes.js'
import * as D from './descent.js'
import {gearArt} from './orders.js'
import {icon,art,button,small,num,esc} from './glyphs.js'

const names={weapon:'Weapon',helm:'Helm',chest:'Armor',boots:'Boots',charm:'Charm'}
const signed=n=>(n>0?'+':'')+num(n)
const value=(k,n)=>num(n)+A.STAT_UNITS[k]
const deltas=(s,next)=>Object.keys(A.STAT_LABELS).map(key=>{
  const n=num(next[key]-s[key])
  return n?`<span class="${n>0?'pos':'neg'}">${signed(n)}${A.STAT_UNITS[key]} ${A.STAT_LABELS[key]}</span>`:''
}).join('')

export function xpMeter(a){
  const next=A.xpNext(a),fraction=next?a.xp/next:1
  return `<div class="career"><div><strong>Level ${a.level}</strong>
    <span>${next?a.xp+' / '+next+' XP':'Max level'}</span></div>
    <div class="xp-line" role="progressbar" aria-label="Level experience" aria-valuenow="${Math.round(fraction*100)}">
      <i style="width:${fraction*100}%"></i></div></div>`
}
export function armoryHeader(g){
  const role=C.current(g.kit),a=g.kit.armory
  const info=g.training?(g.hall.ascended?'Ascended practice':'Practice')+' · Temporary build':role.title
  return `<header class="build-head" style="--accent:${role.color}">
    <div class="class-mark">${icon(role.icon,26)}</div>
    <div class="build-name"><h2>${role.name}</h2><small>${esc(info)}</small></div>
    ${xpMeter(a)}
    <span class="wallet" title="Silver">${art(9)} ${a.silver}</span>${small('back','close','Close')}</header>`
}
export function fitting(g,p){
  return p.tab==='sheet'&&p.fitting?g.kit.armory.bag.find(t=>t.id===p.tryId&&t.slot===p.fitting):null
}
export function comparison(g,item){
  return !item?g.stats:g.training?D.baseSheet(g.kit,item,g.trial):D.sheet(g.kit,item)
}
function rack(g,p,item,s){
  const save=g.kit,a=save.armory,role=C.roleOf(save),slot=p.fitting
  if(!slot)return `<div class="worn-kit">
    <div class="build-label">Equipped<button data-act="armtab:kit">Forge ${icon('anvil',15)}</button></div>
    <div class="regalia">${A.SLOTS.map(slot=>{
      const it=C.gear(save,A.equipped(a,slot)),cell=a.slots[slot]
      const details=[A.RARITIES[it.rarity],C.armorSet(save,it)?.name,A.RUNES.find(r=>r.id===cell.rune)?.name].filter(Boolean).join(' · ')
      const qty=a.bag.filter(x=>x.slot===slot).length-1
      return `<button class="worn-piece" data-act="fit:${slot}" style="--rarity:${A.RARITY_COLORS[it.rarity]}" title="${esc(it.name+' · '+details+' · '+(qty?qty+' alternatives':'Inspect'))}">
        <span class="piece-art">${gearArt(role,it)}</span><span class="piece-label">
        <small>${names[slot]}${cell.rank?'  +'+cell.rank:''}${cell.rune?' '+icon('rune',12):''}</small>
        <b>${esc(it.name)}</b><em>${esc(details)}</em></span>
        <span class="piece-count">${qty||''}${icon('chevron',14)}</span></button>`
    }).join('')}</div>
    <div class="rack-tip">Choose a slot to try on gear</div></div>`
  const current=A.equipped(a,slot),focus=item||current,view=C.gear(save,focus),diff=deltas(g.stats,s)
  const form=focus.weapon===null?'':D.technique(save,focus.weapon,g.trial)[0]
  const items=a.bag.filter(i=>i.slot===slot).sort((x,y)=>
    (y===current)-(x===current)||y.rarity-x.rarity||y.id-x.id)
  return `<div class="fitting-room">
    <div class="build-label"><button data-act="unfit">${icon('back',16)} All gear</button>${names[slot]}</div>
    <div class="fit-list">${items.map(i=>{
      const it=C.gear(save,i)
      return `<button class="fit-item ${i===focus?'selected':''}" data-act="try:${it.id}" style="--rarity:${A.RARITY_COLORS[it.rarity]}" aria-pressed="${i===focus}">
        ${gearArt(role,it)}<span>${esc(it.name)}<small>${A.RARITIES[it.rarity]}${it.affix?' · '+esc(it.affix.name):''}${i===current?' · Equipped':''}</small></span>${i===current?icon('check',15):''}</button>`
    }).join('')}</div>
    <div class="fit-info">
      <strong>${esc(view.name)}</strong>
      ${form?`<small>${esc(C.current(save).weapons[focus.weapon])} · ${esc(form)} (R)</small>`:''}
      <div>${item?diff||(form&&focus.weapon!==current.weapon?'Same stats · Different weapon form':'No change to combat stats'):esc(A.statLines(view.stats).join(' · ')||view.description)}</div>
      ${view.perk!=null?`<small>${esc(A.PERKS[view.perk])}</small>`:''}
    </div>
    <div class="fit-choices">${button('inspect:'+focus.id,'Inspect','anvil','compact')}
      ${button('wear:'+focus.id,item?'Equip':'Equipped',item?'plus':'check','primary compact',!item||!g.mutable)}</div>
    </div>`
}

// A calibrated astrolabe behind the actual animated actor. Its rotation is
// independent of the hero so inspecting a silhouette never moves the controls.
function astrolabe(){
  return `<svg class="astrolabe" viewBox="-160 -160 320 320" fill="none" stroke="currentColor" stroke-width=".85" aria-hidden="true">
    <circle r="143"/><circle r="138" opacity=".46"/><circle r="119" stroke-dasharray="1 4"/>
    <circle r="113" stroke-width=".6"/><circle r="96" opacity=".35"/>
    ${Array.from({length:12},(_,i)=>`<g transform="rotate(${i*30})">
      <path d="M0 -156 4 -139 0 -128 -4 -139Z" fill="#132432"/>
      <path d="M0 -133V-105 M-13 -127H13 M-15 -121 -8 -124 0 -121 8 -124 15 -121"/>
      <path d="M-32 -112 0 -104 32 -112 -0 -96Z" opacity=".64"/>
      <circle cy="-140" r="1.9" fill="currentColor"/>
      <path d="M0 -139V-133 M11 -139V-132 M22 -137V-131 M33 -135V-129 M43 -131V-126 M54 -127V-121"/>
    </g>`).join('')}
    <path d="M0 -113 98 56H-98Z M0 113 98 -56H-98Z" opacity=".35"/>
  </svg>`
}
function dais(g,item){
  const unlocked=D.unlockedDyes(g.kit.book),dye=g.kit.settings.dye
  return `<div class="dais">
    <div class="hero-frame">
      <div class="aurora"></div>${astrolabe()}
      <i class="plinth"></i><div class="portrait-stage"></div>
      <div class="turntable">${small('turn:left','chevron','Rotate left')}<span>${item?'Preview':'Drag to rotate'}</span>${small('turn:right','chevron','Rotate right')}</div>
    </div>
    <div class="palette"><span>Cloak</span>${D.DYES.map(([name,c,why],i)=>{
      const text=esc(name+(unlocked[i]?'':' · '+why))
      return `<button data-act="dye:${i}" style="--swatch:${c}" aria-label="${text}" title="${text}" aria-pressed="${dye===i}" ${unlocked[i]?'':'disabled'}><i>${!unlocked[i]?icon('lock',12):i===dye?icon('check',13):''}</i></button>`
    }).join('')}</div></div>`
}
const units={damage:'DMG',armor:'DR',hp:'HP',speed:'',crit:'Crit',stamina:'STA',focus:'Focus'}
function effectHint(field,effect,next,training){
  if(!training&&next[field]>=D.COMBAT_CAPS[field]){
    return 'At cap · '+A.statLines({...effect,[field]:0}).join('')
  }
  return A.statLines(effect).join(' · ')
}
// Attribute hover and the full ledger use the same accounting. Compare
// against the same untrained kit to handle run caps and temporary practice.
export function sources(g,item,next=comparison(g,item)){
  const save=g.kit,role=C.current(save),gear=C.gearBonuses(save,item)
  const bare={...save,armory:{...save.armory,skills:undefined}}
  const untrained=g.training?D.baseSheet(bare,item,g.trial):D.sheet(bare,item)
  const rows={}
  for(const k of Object.keys(A.STAT_LABELS)){
    const base=num(A.BASE[k]+(role.stats[k]||0)),worn=gear[k]||0
    rows[k]={base,worn,skills:num(next[k]-untrained[k]),other:num(untrained[k]-base-worn),total:num(next[k])}
  }
  return rows
}
export function ledger(g,item){
  const rows=sources(g,item),s=g.stats
  const cell=n=>n?signed(n):'<span class="nil">–</span>'
  const title=item?'Preview · '+esc(C.gear(g.kit,item).name):'Combat attributes'
  return `<h4>${title}</h4>
    <p class="dim">Base includes your class. Gear includes sets, forging and runes. Other bonuses come from talents, mastery and relics.</p>
    <div class="stat-scroll"><table class="sheet">
      <thead><tr><th>Attribute</th><th>Base</th><th>Gear</th><th>Skills</th><th>Other</th><th>Total</th></tr></thead>
      <tbody>${Object.entries(rows).map(([k,r])=>{
        const change=num(r.total-s[k])
        return `<tr data-stat="${k}"><th scope="row">${A.STAT_LABELS[k]}</th><td>${r.base}</td>
          <td>${cell(r.worn)}</td><td>${cell(r.skills)}</td><td>${cell(r.other)}</td>
          <td>${value(k,r.total)}${change?`<em class="${change>0?'pos':'neg'}">${signed(change)}</em>`:''}</td></tr>`
      }).join('')}</tbody></table></div>`
}
function attributes(g,p,item,next){
  const a=g.kit.armory,points=A.skillPoints(a),s=g.stats
  const selected=p.attribute||A.ATTRIBUTES[0].id,rows=sources(g,item,next)
  return `<div class="attribute-book">
    <div class="build-label">Attributes<span class="points-available ${points?'ready':''}" aria-live="polite">${icon('star',15)} ${points} skill point${points===1?'':'s'}</span></div>
    <div class="attribute-list">${A.ATTRIBUTES.map(({id,name,color,field:k,icon:glyph,effect})=>{
      const rank=A.rankOf(a,id),diff=num(next[k]-s[k])
      const hint=effectHint(k,effect,next,g.training)
      const action=(invest,disabled)=>`<button class="change-rank ${invest?'invest':'refund'}" aria-label="${invest?'Raise':'Refund'} ${name}" title="${invest?hint:'Refund one point'}" data-act="${invest?'invest':'refund'}:${id}" ${disabled||!g.mutable?'disabled':''}>${icon(invest?'plus':'minus',15)}</button>`
      return `<div data-attribute="${id}" class="attribute ${id===selected?'studied':''}" style="--affinity:${color}">
        <button class="study" data-act="study:${id}" aria-label="${name} rank ${rank} of ${A.MAX_RANK}, ${value(k,next[k])} ${A.STAT_LABELS[k]}">
          ${icon(glyph,21)}<span><b>${name}</b><span class="ranks">${Array.from({length:A.MAX_RANK},(_,i)=>`<i class="${rank>i?'lit':''}"></i>`).join('')}</span></span>
          <span class="attribute-value"><strong>${value(k,next[k])}</strong>
          ${diff?`<em class="${diff>0?'pos':'neg'}">${signed(diff)}</em>`:`<small>${units[k]}</small>`}</span>
        </button>${action(false,!rank)}${action(true,!points||rank>=A.MAX_RANK)}
        </div>`
    }).join('')}</div>
    <div class="rank-footer">${A.ATTRIBUTES.map(({id,name,color,field:k,effect})=>{
      const rank=A.rankOf(a,id),{worn,skills:invested}=rows[k]
      const note=effectHint(k,effect,next,g.training)+' per rank'
      return `<div class="rank-info" data-info="${id}" style="--affinity:${color}" ${selected===id?'':'hidden'}>
        <div><strong>${name} · ${rank}/${A.MAX_RANK}</strong><span>${A.STAT_LABELS[k]}</span></div>
        <p>${note}</p>
        <div class="sources"><span>Base &amp; other <b>${value(k,next[k]-worn-invested)}</b></span>
          <span>Gear <b>${signed(worn)+A.STAT_UNITS[k]}</b></span>
          <span>Skills <b>${signed(invested)+A.STAT_UNITS[k]}</b></span></div>
      </div>`
    }).join('')}</div>
    <div class="refund-note"><small>${A.POINTS_PER_LEVEL} points per level</small>
      <button data-act="refund-all" ${!g.mutable||!A.spentPoints(a)?'disabled':''}>${icon('reset',14)} Reset for free</button></div>
    </div>`
}
export function character(g,p){
  const item=fitting(g,p),next=comparison(g,item)
  return `<div class="character" ${item?'data-preview':''}>
      ${rack(g,p,item,next)}${dais(g,item)}${attributes(g,p,item,next)}</div>
    <button class="ledger-link" data-act="records">${icon('book',17)} Combat stats, sets &amp; mastery ${icon('chevron',14)}</button>`
}

export function study(ui,id){
  if(!id||!A.ATTRIBUTES.some(t=>t.id===id))return
  ui.params.attribute=id
  for(const n of ui.root.querySelectorAll('[data-attribute]'))n.classList.toggle('studied',n.dataset.attribute===id)
  for(const n of ui.root.querySelectorAll('[data-info]'))n.hidden=n.dataset.info!==id
}
export function clearFitting(p){
  delete p.fitting;delete p.tryId;delete p.records
}
export function characterEvent(ui,act,id){
  const {g,params:p}=ui
  if(p.tab!=='sheet')return false
  const a=g.kit.armory
  const update=()=>{
    ui.refresh()
    const scroller=ui.root?.querySelector('.panel-inner')
    if(scroller)scroller.scrollTop=0
  }
  switch(act){
    case 'turn':ui.portrait.turn(id==='left'?-.47:.47);break
    case 'records':p.records=true;update();break
    case 'overview':delete p.records;update();break
    case 'study':study(ui,id);break
    case 'fit':
      if(A.SLOTS.includes(id)){
        p.fitting=id;delete p.tryId;ui.refresh()
      }
      break
    case 'unfit':clearFitting(p);ui.refresh();break
    case 'try':{
      const it=a.bag.find(t=>t.id===+id&&t.slot===p.fitting)
      if(!it)break
      if(it.id===a.slots[it.slot].id)delete p.tryId
      else p.tryId=it.id
      ui.refresh();break
    }
    case 'wear':{
      const it=fitting(g,p)
      if(it?.id===+id&&g.modify(a=>A.equip(a,it.id))){
        g.audio.sfx('equip')
        clearFitting(p);ui.refresh()
        ui.notify('Equipped '+C.gear(g.kit,it).name,1700,'shield')
      }
      break
    }
    case 'inspect':{
      const it=a.bag.find(t=>t.id===+id&&t.slot===p.fitting)
      if(!it)break
      clearFitting(p)
      p.tab='kit';p.slot=it.slot;p.id=it.id;update()
      ui.root?.querySelector('.inventory-item.selected')?.scrollIntoView({block:'nearest'})
      break
    }
    case 'invest':case 'refund':
      if(g.modify(a=>A.train(a,id,act==='invest'?1:-1))){
        p.attribute=id
        g.audio.sfx(act==='invest'?'learn':'back')
        ui.refresh()
      }
      break
    case 'refund-all':
      if(g.modify(A.refundSkills)){g.audio.sfx('back');ui.refresh()}
      break
    default:return false
  }
  return true
}
