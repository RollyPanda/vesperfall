import {icon,insignia,button,small,time,kbd,label,itemArt,art,num,esc,rule} from './glyphs.js'
import * as A from './armory.js'
import * as D from './descent.js'
import {MOVES} from './echo.js'
import {drawMap,mayDelve,inMaze} from './maze.js'
import {arsenal,itemSummary} from './arsenal.js'

const fmt=n=>String(n).padStart(2,'0')
const tally=(list)=>`<div class="figures">${list.map(([key,n])=>`<div>${label(key)}<strong>${n}</strong></div>`).join('')}</div>`
const part=(eyebrow,title,inner,extra='',back='back')=>`<div class="shade"></div>
  <section class="panel ${extra}"><header><div>${label(eyebrow)}<h2>${title}</h2></div>
  ${back?small(back,'close','Close'):''}</header><div class="panel-inner">${inner}</div></section>`
const select=(key,name,value,options)=>`<div class="setting"><b>${name}</b><div class="selects">${options.map(([k,t])=>
  button('choose:'+key+':'+k,t,'',value===k?'chosen':'')).join('')}</div></div>`
function title(g){
  const {run:r,armory:a,book:b}=g.save
  const spare=A.points(a)
  const choices=[['armory','Armory','shield'],['journal','Chronicle','book'],['practice','Training hall','crossed']]
  return `<div class="welcome">
    <div class="brand"><div class="sigil">${insignia()}</div>
    <h1>Vesperfall</h1><div class="subtitle">Echoes of the Crown</div></div>
    <nav class="start-list">
      <button data-act="${r?'continue':'begin'}" class="start"><i>${icon(r?'portal':'blade',26)}</i><span>${r?'Continue':'Begin descent'}${r?`<small>Chamber ${fmt(r.depth)}  ·  ${D.BIOMES[D.biomeOf(r.depth)]}</small>`:''}</span>${icon('chevron',19)}</button>
      ${!r&&b.remnant?`<button data-act="mirror" class="menu-entry challenge">${icon('echo',21)}<span>Unquiet Echo</span></button>`:''}
      ${choices.map(([key,name,i])=>`<button data-act="${key}" class="menu-entry">${icon(i,21)}<span>${name}</span>${key==='armory'&&spare?`<b class="notify-dot" title="Unspent talent points">${spare}</b>`:''}</button>`).join('')}
      <button data-act="${r?'retire':'custom'}" class="menu-entry">${icon(r?'reset':'eclipse',21)}<span>${r?'End descent':'Oaths & daily run'}</span></button>
    </nav>
    </div>
    <div class="home-foot"><div class="row">
      ${small('options','settings','Options') + small('mute',g.save.settings.muted?'mute':'sound','Toggle sound') + small('help','help','How to play')}
      <span>${g.vault.warning?'Manual saves only':b.heirloom&&!r?'Inherited · '+D.relic(b.heirloom).name:b.rooms?'Level '+a.level+'   ·   '+b.rooms+' chambers cleared':'Local save'}</span></div>
      <div class="row"><span class="home-ver">v1.0</span>${small('fullscreen','screen','Toggle full screen')}</div></div>`
}
function pause(g){
  const s=g.save
  return part(g.dueling?'The Mirror Court':g.training?'Training hall':'Chamber '+fmt(g.room.depth)+'  ·  '+D.BIOMES[g.room.biome],'Paused',`<div class="menu-column">
    ${button('resume','Resume','blade','primary')}
    ${button('armory','Armory','shield')}
    ${g.dueling?button('mirror','Echo sequence','echo'):g.training?button('practice','Sparring partner','crossed'):button('map','Descent map','map')}
    ${button('help','How to play','help')}
    ${button('options','Options','settings')}
    ${button('title','Return to title','back')}
    <p class="dim">${g.dueling?'Return to the title to restart this duel later.':g.training?'Practice has no cost.':inMaze(s.run)?'Your last maze checkpoint is saved.':s.run?.claimed?'Rewards are saved.':'Your checkpoint is the entrance of this chamber.'}</p></div>`,'slim','resume')
}
function settings(g,p){
  const s=g.save.settings
  const tabs=[['general','Play','blade'],['picture','Graphics','star'],['sound','Audio','sound'],['data','Saves','save']]
  const tab=p.page||'general'
  const range=(key,name,min=0,max=1,step=.01,unit='%')=>`<label class="setting"><b>${name}</b><input type="range" min="${min}" max="${max}" step="${step}" value="${s[key]}" data-opt="${key}"><output>${num(s[key]*(unit==='%'?100:1))}${unit}</output></label>`
  const toggle=(key,name)=>`<div class="setting"><b>${name}</b><button class="switch" role="switch" data-act="toggle:${key}" aria-checked="${s[key]}" aria-label="${name}"><i></i></button></div>`
  const descriptions={
    story:'A gentler first descent with reduced enemy health and damage.',
    normal:'Standard enemy health, attack power and rewards.',
    nightmare:'Harder hits and sturdier opponents. Earn 30% more silver and experience.'
  }
  return part('Vesperfall','Options',`<div class="tabs">${tabs.map(([id,t,i])=>button('page:'+id,t,i,tab===id?'selected':'')).join('')}</div>
    <div class="options">
    ${tab==='general'?`${select('mode','Difficulty',s.mode,[['story','Story'],['normal','Normal'],['nightmare','Nightmare']])}
    <p class="dim">${descriptions[s.mode]} ${g.save.run?'Applies to your next descent.':''}</p>
    ${toggle('assist','Auto-turn toward nearby threats')+toggle('tips','Training hints')+toggle('invert','Invert vertical look')+range('sensitivity','Look speed',.25,2.5,.05,'×')}`:
    tab==='picture'?`${select('quality','Detail',s.quality,[[0,'Performance'],[1,'Balanced'],[2,'High']])}
    <p class="dim">Balanced uses adaptive resolution. Performance reduces lighting effects. Scenery detail updates in the next room.</p>
    ${range('fov','Field of view',50,80,1,'°')+range('shake','Camera shake')+toggle('numbers','Damage numbers')+toggle('motion','Ambient motion')}
    ${button('fullscreen','Toggle full screen','screen','compact')}`:
    tab==='sound'?`${toggle('muted','Mute all audio')+range('music','Music')+range('sound','Sound effects')}${button('test-audio','Play chime','sound','compact')}`:
    `<h3>Local checkpoint</h3>
    <p>Progress saves at chamber entrances, after each victory and when you change equipment. Closing during combat restarts that chamber. Your gear and talents survive defeat.</p>
    <p>Opening another copy, changing browsers or switching between a file and localhost may use a separate save. Export before moving or clearing browser data.</p>
    <div class="row">${button('export','Export save','download','primary')+button('import','Import save','upload')}</div>
    ${g.vault.warning?`<p class="danger">${esc(g.vault.warning)}</p>`:`<p class="pos">${g.vault.seq?'Saved locally  ·  Revision '+g.vault.seq:'Ready for your first descent'}</p>`}
    ${button('credits','Credits & licenses','book','compact thin')}`}
    </div>`,'medium')
}
function help(g,p){
  const page=p.page||'fight'
  const keyList=arr=>`<div class="key-guide">${arr.map(([keys,t])=>`<div><div>${keys.split(' / ').map(kbd).join(' ')}</div><span>${t}</span></div>`).join('')}</div>`
  return part('Field manual','How to play',`<div class="tabs">${[['fight','Combat'],['move','Movement'],['build','Progression'],['pad','Gamepad']].map(([k,t])=>button('page:'+k,t,'',k===page?'selected':'')).join('')}</div><div class="manual">${
    page==='fight'?keyList([
      ['LMB / J','Light strike. Hold for a three-hit combo. The last hit knocks enemies back.'],
      ['RMB / K','Hold and release a heavy blow. More charge deals more posture damage.'],
      ['Shift / L','Hold to guard. Raise your guard just before impact to parry. Follow up with a strike for a riposte.'],
      ['Space','Roll in your movement direction. Roll through violet attacks, which pierce guard.'],
      ['E','Leap toward a target and slam down with an area attack.'],
      ['R','Weapon art. Each weapon has two techniques. Unlock the second with 12 kills or try it free in the Training hall.'],
      ['Q','Echo. Fill focus with hits and parries. Your double repeats your last four attacks.'],
      ['C','Drink a flask. A hit can interrupt you. Boss victories replenish flasks.']
    ]):page==='move'?keyList([
      ['W A S D','Move relative to the camera. Hold X to sprint.'],
      ['← / →','Turn the camera. Drag while striking or use V for mouse look. Scroll to zoom.'],
      ['Tab / MMB','Lock onto a target. Shift + Tab cycles targets. Z faces the way your knight is looking.'],
      ['F','Use a shrine, open loot or travel. Once gates open you can press 1 or 2 to travel directly.'],
      ['I / T','Equipment and talent trees. Change gear before a fight or after clearing a room.'],
      ['M','Open the map. After chambers 2, 5, 8 and 11, look for the optional Hollow Ways.'],
      ['Esc / P','Pause. H opens this manual.']
    ]):page==='build'?`<h3>Break the crown</h3><p>Choose a route through twelve chambers. Each fourth chamber holds a sovereign. After the final victory, retire or descend into harder cycles.</p>
    <h3>Equipment lasts</h3><p>Forge a slot with silver. Its rank and rune carry over when you equip something new. Lock gear to keep it safe from salvage. Duplicates strengthen rune types.</p>
    <h3>Experiment between fights</h3><p>Earn talent points by leveling. Each path offers a keystone. Reset a tree for free. Weapon kills build mastery and permanent bonuses.</p>
    <h3>Relics last one descent</h3><p>Each reward lets you choose a relic. Synergies stack until you fall. At the next descent your gear, silver, talents, discoveries and dyes remain.</p>`:
    keyList([['LS / RS','Move and look. Click the left stick to sprint. Click the right stick to lock on.'],['X / RT','Light and charged heavy strikes.'],['LB / B','Guard and dodge.'],['RB / LT','Leap and weapon art.'],['Y / ↑','Echo and flask.'],['A / Start','Interact and pause. Use the mouse or keyboard in menus.']])}
    </div>`,'medium')
}
function custom(g,p){
  p.oaths??=[]
  const bonus=D.rewardBonus(p)
  return part('Optional challenges','Oaths of descent',`<p>Select any combination. Each oath increases silver and experience for this descent.</p>
    <div class="oaths">${D.OATHS.map(o=>`<button class="toggle-card ${p.oaths.includes(o.id)?'selected':''}" data-act="oath:${o.id}">
      ${icon(p.oaths.includes(o.id)?'check':'eclipse',28)}<span><b>${o.name}</b><small>${o.desc}</small></span><strong>+${o.reward}%</strong></button>`).join('')}</div>
    <div class="row between"><p>${label('Bonus rewards')} <b class="gold">+${bonus}%</b></p><span class="dim">${g.save.settings.mode} difficulty</span></div>
    <div class="row">${button('launch','Begin descent','blade','primary')+button('daily','Daily route','eclipse')}</div>
    <p class="dim">Daily routes use the same chamber seed until midnight UTC. Gear drops follow your character’s own history.</p>`,'medium')
}
function reward(g){
  const r=g.run,p=r.pending,a=g.save.armory
  const extra=!p.excursion&&r.type==='shrine',need=!p.picked.length&&p.offered.length>0
  const choices=p.offered.map(id=>{
    const t=D.relic(id),chosen=p.picked.includes(id)
    const price=extra&&p.picked.length===1?Math.ceil(g.stats.hp*.2):0
    const can=!chosen&&(need||price&&r.hp>price)
    return `<button class="relic ${chosen?'selected':''}" data-act="relic:${id}" ${can?'':'disabled'}>
      <span>${icon(chosen?'check':t.icon,29)}</span><h4>${t.name}</h4><p>${t.desc}</p>${price&&!chosen?`<small class="neg">Offer ${price} HP</small>`:''}</button>`
  }).join('')
  const trade=!p.excursion&&r.type==='trader'?`<h4>Wandering smith · ${p.traded?'Trade complete':a.silver+' silver'}</h4><div class="row wrap trades">${D.TRADES.map(([id,name,price])=>button('trade:'+id,name+' · '+price,'','compact',p.traded||price>a.silver)).join('')}</div>`:''
  const runes=p.runes.map(id=>A.RUNES.find(r=>r.id===id).name).join(', ')
  return part('Chamber '+fmt(r.depth)+'  ·  '+(p.excursion?'Hollow Ways':p.secret?'Perfect chime':'Cleared'),p.levels?'Level '+a.level+' reached':'The reliquary',`
    <div class="payout row wrap"><b>+${p.silver} silver</b><span>+${p.xp} XP</span><span class="pos">+${Math.round(p.healed)} HP</span>
    ${runes?`<span>Rune · ${runes}</span>`:''}${p.salvage?`<span>Bag full · ${p.salvage} auto-salvaged</span>`:''}</div>
    <div class="drops">${p.items.map(id=>a.bag.find(it=>it.id===id)).filter(Boolean).map(it=>itemSummary(g.save,it)).join('')}</div>
    ${trade}
    ${choices?`<div class="row between"><h4>${need?'Choose a relic':extra&&p.picked.length===1?'Blood altar · optional second relic':'Relic bound'}</h4><span class="dim">Lasts this descent</span></div>
    <div class="offers">${choices}</div>`:'<p>Every relic in the court is yours.</p>'}
    <div class="row between end-row">${button('armory','Armory'+(A.points(a)?' · '+A.points(a)+' pts':''),'shield')}
    ${button('accept',r.depth===12?'Claim victory':'Open gates','portal','primary',!!need)}</div>`,'reward','')
}
function atlas(g){
  const r=g.run
  if(!r)return ''
  if(inMaze(r)){
    const q=r.excursion
    return part('Optional expedition','The Hollow Ways',`<div class="maze-layout">${drawMap(g.room,q,g.data.hero)}
      <section><h3>${q.seals.length} of 3 seals</h3><p>Reach each numbered shrine. Press F to challenge its keepers. Light all three to unseal the north arch.</p>
      <p>Each victory saves a checkpoint. Death ends your descent.</p><div class="maze-legend"><p>▲ Your knight  ·  North is up</p><p>I, II, III  ·  Seal shrines</p><p>✦ Northern arch</p><p>✓ Restored seal</p></div>
      <p class="gold">An Exalted item, two runes and a relic await beyond the arch.</p>
      ${button('back','Keep exploring','map','primary')}
      ${button('retreat','Return to gates','back','thin compact',!!g.stage.skirmish)}
      <small>Retreat is available outside combat.</small></section></div>`,'wide')
  }
  const gates=g.room.gates,open=g.stage.name==='gates'
  const first=r.depth-D.cycleOf(r.depth)+1
  return part('Chamber '+fmt(r.depth)+'  ·  Seed '+r.seed,'Descent map',`<div class="route-line">${Array.from({length:12},(_,idx)=>{
    const depth=first+idx,here=r.depth===depth,done=r.depth>depth||(here&&r.claimed)
    const name=depth===r.depth?r.type:r.route[depth-1]
    return `<div class="waypoint ${here?'here':''} ${done?'done':''}" title="${name?D.ROUTES[name].name:'Chamber '+depth}"><i>${icon(D.bossOf(depth)?'crown':name?D.ROUTES[name].icon:'star',20)}</i><small>${fmt(depth)}</small></div>`
  }).join('')}</div><h3>${open?'Choose your next chamber':'Beyond this chamber'}</h3>
  <div class="routes">${gates.map(({type},i)=>{
    const route=D.ROUTES[type]
    return `<button data-act="gate:${i}" class="route" style="--path:${route.color}" ${open?'':'disabled'}>${icon(route.icon,28)}
      <span><b>${D.routeName(type,r.depth+1)}</b><small>${route.desc}</small></span>${kbd(i+1)}</button>`
  }).join('')}</div>
  ${mayDelve(r)?`<button data-act="delve" class="side-route">${icon('eclipse',32)}<span><b>The Hollow Ways · Optional</b><small>Explore a maze and recover three seals. Risk your descent for Exalted gear, two runes and a relic.</small></span>${icon('forward',22)}</button>`:''}
  <h4>Bound relics · ${r.relics.length}</h4><div class="bound">${r.relics.map(id=>{
    const t=D.relic(id)
    return `<div>${icon(t.icon)}<span><b>${t.name}</b><small>${t.desc}</small></span></div>`
  }).join('')||'<p class="dim">Clear a chamber to discover a relic.</p>'}</div>
  <div class="row between end-row"><small>${r.oaths.length?'Oaths · '+r.oaths.map(id=>D.OATHS.find(o=>o.id===id).name).join(', '):'No oaths'} · ${r.mode}</small>${button('back','Return','back','compact')}</div>`,'wide')
}
function journal(g,p){
  const b=g.save.book,key=p.page||'medals'
  const tabs=[['medals','Insignia','crown'],['foes','Bestiary','crossed'],['finds','Relics','gem']]
  const found=key==='medals'?D.MEDALS.map(([id,n,s,i])=>[b.medals.includes(id),n,s,i]):key==='foes'?
    Object.entries(D.ENEMIES).filter(([id])=>!['dummy','urn','beacon'].includes(id)).map(([id,[name,s]])=>[b.kills[id],name,s,D.BOSSES.includes(id)?'crown':'helm']):
    D.RELICS.map(r=>[b.relics.includes(r.id),r.name,r.desc,r.icon])
  return part('The archive','Chronicle',`${tally([['Descents',b.runs],['Wins',b.wins],['Deepest',b.depth],['Perfect parries',b.parries],['Best streak',b.best],['Fastest win',b.fastest?time(b.fastest):'—']])}
    <div class="tabs">${tabs.map(([id,n,i])=>button('page:'+id,n,i,key===id?'selected':'')).join('')}</div>
    <div class="journal">${found.map(([yes,name,s,i])=>`<article class="entry ${yes?'earned':''}">${icon(yes?i:'lock',24)}
      <div><h4>${yes||key==='medals'?name:'Undiscovered'} ${yes&&key==='foes'?' · '+yes:''}</h4>
      <p>${yes||key==='medals'?s:key==='foes'?'Defeat this enemy to record its tactics.':'Bind this relic in a descent.'}</p></div></article>`).join('')}</div>`,'wide')
}
function ending(g,win){
  const r=win?g.run:g.save.book.lastRun
  return part(win?'The last sovereign':'The echo fades',win?'The crown lies empty':'Fallen in chamber '+r.depth,`
    <div class="end-crest">${insignia()}</div>
    <p>${win?'Your blade rests where a crown once stood. Far below the empty throne, another bell begins to ring.':'Your relics return to the court. You keep your gear, silver, mastery and talents.'}</p>
    ${tally([['Chambers',r.rooms],['Enemies',r.kills],['Parries',r.parries],['Silver',r.silver],['Time',time(r.time)]])}
    <div class="row center wrap">${win?button('gate:0','Enter Endless','eclipse','primary')+button('victory-exit','Retire victorious','crown'):
      (g.save.book.remnant?button('mirror','Face your Echo','echo','challenge'):'')+button('retry','New descent','reset','primary')+button('after-armory','Armory','shield')+button('title','Title','back')}</div>`,'medium result','')
}
function mirror(g){
  const f=g.save.book.remnant
  const actions=f.moves.length?f.moves:[6,0,1,3]
  return part('The Mirror Court · Chamber '+fmt(f.depth),'Unquiet Echo',`
    <div class="reflection"><div class="shade-sigil">${icon('echo',60)}</div>
      <div><h3>${A.WEAPONS[f.weapon]}  ·  ${g.save.settings.mode}</h3>
      <p>Your fallen self wields your old weapon. Each move below becomes an attack. At half health, the Echo turns your sequence against you in reverse.</p></div></div>
    <h4>${f.moves.length?'Last moves':'The silent opening'}</h4>
    <div class="memory-line">${actions.map((n,i)=>`<div><span>${i+1}</span>${icon(['blade','crossed','leap','flame','shield','echo','dodge'][n],26)}<b>${MOVES[n]}</b></div>`).join('')}</div>
    <p>You enter at full health with one flask. Retry freely. A new fall replaces this Echo.</p>
    <p class="gold">Victory earns silver, a rune${g.save.book.kills.revenant?'':' and the Night Orchid cloak dye'}.${f.relics.length?' Take one lost relic into your next standard descent.':''}</p>
    <div class="row center wrap">${g.dueling?button('back','Return to duel','blade','primary'):
      button('challenge','Enter the mirror','echo','primary')+button('armory','Armory','shield')}</div>`,'medium')
}
function aftermath(g,p){
  const m=p.reward
  if(!m)return part('The Mirror Court','The Echo endures',`<p>Your reflection keeps the same moves. Dodge through its violet ring, then break its guard with a charged blow.</p>
    <div class="row wrap center">${button('challenge','Try again','echo','primary')+button('mirror','Study its moves','book')+button('title','Title','back')}</div>`,'medium result','title')
  const has=m.relics.length>0
  return part('The Mirror Court','The Echo bows',`
    <div class="shade-sigil">${icon('echo',55)}</div>
    <h3>+${m.silver} silver ${m.rune?' · '+A.RUNES.find(r=>r.id===m.rune).name+' rune':''}</h3>
    ${m.first?'<p class="gold">Night Orchid dye unlocked in the Armory.</p>':''}
    ${has?`<p>Choose one relic to bring into your next descent. Daily routes leave this gift untouched.</p>
      <div class="offers">${m.relics.map(id=>{
        const t=D.relic(id),chosen=id===g.save.book.heirloom
        return `<button class="relic ${chosen?'selected':''}" data-act="inherit:${id}"><span>${icon(chosen?'check':t.icon,28)}</span><h4>${t.name}</h4><p>${t.desc}</p></button>`
      }).join('')}</div>`:''}
    <div class="row wrap center end-row">${button('begin',has?'Carry into descent':'Begin descent','blade','primary')+button('armory','Armory','shield')+button('title','Title','back')}</div>`,'medium result','title')
}
function practice(g,p){
  const ascended=p.ascended??g.hall?.ascended??false
  const tier=(id,name,on)=>button('tier:'+id,name,'',on?'chosen':'')
  const m=g.stage?.meter
  const report=m?tally([['Damage',m.total],['Best hit',m.peak],['Best 5s DPS',m.best.toFixed(1)],['Hits',m.hits],['Parries',g.tally.parries]]):''
  const desc=ascended?'Level 18 with every rune at full power and all five forge slots at +12. Spend points in Talents to try a build.':
    'Practice with a copy of your gear. Press I to try all six weapon arts. Changes here stay in the hall.'
  const opponents=['dummy','guard','archer','duelist','maul','seer','hound','abbot','widow','regent']
  return part('Hall of Measures','Training hall',`${report}
    <div class="setting"><b>Practice build</b><div class="selects">${tier('own','My gear',!ascended)}${tier('max','Ascended',ascended)}</div></div>
    <p>${desc}</p><h4>Choose a sparring partner</h4>
    <div class="opponents">${opponents.map(k=>button('spar:'+k,D.ENEMIES[k][0].split(',')[0],D.BOSSES.includes(k)?'crown':'blade','compact')).join('')}</div>
    <p class="dim">${g.training?'Starting a new round resets the report. Changing builds resets your practice gear.':'Your real character, silver and descent are safe.'}</p>`,'medium')
}
export function panels(g,screen,p){
  switch(screen){
    case 'mirror':return mirror(g)
    case 'aftermath':return aftermath(g,p)
    case 'title':return title(g)
    case 'play':return ''
    case 'pause':return pause(g)
    case 'practice':return practice(g,p)
    case 'armory':return part(g.training?(g.hall.ascended?'Ascended practice':'Training hall')+'  ·  Temporary build':'Permanent progression','Armory',arsenal(g,p),'armory-panel')
    case 'options':return settings(g,p)
    case 'help':return help(g,p)
    case 'custom':return custom(g,p)
    case 'reward':return reward(g)
    case 'journal':return journal(g,p)
    case 'map':return atlas(g)
    case 'victory':case 'result':return ending(g,screen==='victory')
    case 'confirm':return part('Vesperfall',p.heading,`<p>${esc(p.text)}</p><div class="row center">${button('back','Cancel')+button('confirm','Confirm','check','primary')}</div>`,'medium')
    case 'loading':return `<div class="loading"><div class="sigil">${insignia()}</div>${label(D.BIOMES[g.room.biome])}<h2>${g.room.name}</h2>${rule()}</div>`
    case 'credits':return part('Vesperfall','Credits & licenses',`<p>Original models, levels and adaptive score for Vesperfall. The combat simulation uses Rust and WebAssembly. Rendering uses Three.js. The interface uses Cinzel and DM Sans. The cover and inventory paintings were created with OpenAI image generation.</p><pre>${esc(document.querySelector('#licenses').textContent)}</pre>`,'medium')
    default:return ''
  }
}
