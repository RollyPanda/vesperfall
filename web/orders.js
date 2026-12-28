import * as C from './classes.js'
import * as A from './armory.js'
import {button,icon,label,kbd,art,itemArt,small} from './glyphs.js'

function iconCell(role,row){
  return `<i aria-hidden="true" class="art class-art" style="background-position:${(role-1)*100/3}% ${row*20}%"></i>`
}
export function gearArt(role,it){
  return !role||it.slot==='charm'?itemArt(it):iconCell(role,it.slot==='weapon'?it.weapon:A.SLOTS.indexOf(it.slot)+2)
}
export function weaponArt(role,w){
  return role?iconCell(role,w):art(w)
}
export const sets=(role,i)=>role?[
  'Balanced form. Reliable damage and recovery.',
  'Swift form. Faster attacks with less power per hit.',
  'Heavy form. Slower, more punishing strikes.'
][i]:[
  'A nimble three-hit chain with a wide finishing cut.',
  'The longest reach and the quickest thrusts. Narrow against crowds.',
  'Deliberate swings. High impact against armor and tightly packed foes.'
][i]
const figure=(id,meta)=>`<div class="effigy" aria-label="${meta.name} in ${meta.armor}" role="img">
  <div class="halo"></div><div class="pedestal"></div><div class="silhouette portrait-${id}"></div></div>`

export function gallery(g,p){
  const id=p.role??C.roleOf(g.save),current=C.roleOf(g.save),meta=C.ROLES[id]
  const active=current===id,kit=C.kitOf(g.save,id),locked=!!g.save.run
  const level=kit?.armory.level||1
  const base=A.stats(A.createArmory()),health=base.hp+(meta.stats.hp||0),speed=base.speed+(meta.stats.speed||0)
  const trait=(title,text,symbol,key='')=>`<div class="role-trait">${icon(symbol,22)}<div><h4>${title}${key?kbd(key):''}</h4><small>${text}</small></div></div>`
  return `<div class="shade"></div><section class="panel orders-panel" style="--accent:${meta.color}">
    <header><div>${label('Vesperfall  /  Company')}<h2>Choose a class</h2></div>
    <div class="row"><small>${locked?'Finish the descent to switch characters.':'Each class keeps its own gear and talents.'}</small>${small('back','close','Close')}</div></header>
    <div class="panel-inner gallery">
      <nav class="roster" aria-label="Classes">${C.ROLES.map((c,i)=>{
        const saved=C.kitOf(g.save,i)
        return `<button style="--c:${c.color}" data-act="view-role:${i}" aria-pressed="${i===id}">
          <i>${icon(c.icon,29)}</i><span><b>${c.name}</b><small>${saved?'Level '+saved.armory.level:'New character'}${current===i?'  ·  Active':''}</small></span>${i===id?icon('chevron',17):''}
        </button>`
      }).join('')}<small class="roster-keys">${kbd('←')}${kbd('→')} Browse classes</small></nav>
      <div class="display">
        ${figure(id,meta)}
        <div class="pedestal-label">${label(meta.armor)}<p>${meta.weapons.join('  ·  ')}</p></div>
      </div>
      <section class="role-info">
        ${label(meta.style+'  ·  Level '+level)}
        <h2>${meta.name}</h2>
        <p class="lore">${meta.story}</p>
        <div class="attributes"><span>${icon('heart',16)}${health} base HP</span><span>${icon('boot',16)}${Number(speed.toFixed(2))} m/s</span></div>
        ${trait(meta.passive[0],meta.passive[1],meta.icon)}
        ${trait(meta.power[0],meta.power[1],meta.power[2],'G')}
        ${trait(meta.arts?.[0][0]??'Crosswind',meta.arts?.[0][1]??'Spin through a group. The sword repeats the cut after a heartbeat.',meta.arts?.[0][2]??'wind','R')}
        <div class="role-choices">
          ${button('pick-role:'+id,active?'Keep '+meta.name:'Play as '+meta.name,active?'check':'blade','primary',locked&&!active)}
          ${button('try-role:'+id,'Train','crossed','practice-role')}
        </div>
      </section>
    </div></section>`
}
export function classPage(g){
  const save=g.kit,meta=C.current(save),a=save.armory
  return `<section class="disciplines" style="--accent:${meta.color}">
    <aside class="class-emblem">
      ${figure(C.roleOf(save),meta)}
      <div>${label(meta.style)}<h3>${meta.name}</h3></div>
    </aside>
    <div class="class-options"><div class="row between"><h3>Class talents</h3>${label(meta.armor)}</div>
    <p>One per row. Change your choices freely outside combat.</p>
    ${C.TIERS.map((level,tier)=>{
      const locked=level>a.level
      return `<div class="class-tier ${locked?'future':''}">
        <div>${icon(locked?'lock':a.path?.[tier]?'check':'plus',17)}<small>Lv. ${level}</small></div>
        ${meta.talents[tier].map(({name,stats},i)=>{
          const active=a.path?.[tier]===i+1
          return `<button class="path-choice" aria-pressed="${active}" data-act="path:${tier*2+i}" ${!g.mutable||locked?'disabled':''}>
            <div><h4>${name}</h4><small>${A.statLines(stats).join('  ·  ')}</small></div>${icon(active?'check':'plus',18)}</button>`
        }).join('')}</div>`
    }).join('')}
    <div class="order-notes"><div><h4>${meta.passive[0]} · Passive</h4><p>${meta.passive[1]}</p></div>
      <div><h4>${meta.power[0]} ${kbd('G')}</h4><p>${meta.power[1]} 16 s cooldown.</p></div></div></div></section>`
}
