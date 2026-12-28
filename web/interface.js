import {challenge} from './echo.js'
import {embark,leaveMaze} from './expedition.js'
import {HUD} from './hud.js'
import {panels} from './panels.js'
import {arsenalEvent} from './arsenal.js'
import {icon,esc,button} from './glyphs.js'
import {decode} from './save.js'
import * as C from './classes.js'
import {BIOMES} from './descent.js'

const $=s=>document.querySelector(s)
const timers=new Set()
export class Interface {
  constructor(g){
    this.g=g;this.root=$('#ui');this.toast=$('#toasts')
    this.live=new HUD(g,$('#hud'))
    this.root.addEventListener('click',e=>{
      const b=e.target.closest('button[data-act]')
      if(!b||b.disabled)return
      const [act,id,arg]=b.dataset.act.split(':')
      if(act!=='back')g.audio.sfx('select')
      this.click(act,id,arg)
    })
    this.root.addEventListener('pointerover',e=>{
      const b=e.target.closest('button[data-act]')
      if(b&&!b.disabled&&!b.contains(e.relatedTarget))g.audio.sfx('hover')
    })
    this.root.addEventListener('input',e=>{
      const b=e.target
      if(!b.dataset.opt)return
      const val=Number(b.value)
      g.setOption(b.dataset.opt,val)
      const mult=b.max==='1'?100:1
      b.nextElementSibling.textContent=Number((mult*val).toFixed(2))+(mult===100?'%':b.dataset.opt==='fov'?'°':'×')
    })
    $('#import-file').addEventListener('change',async e=>{
      const file=e.target.files[0];e.target.value=''
      if(!file)return
      try{
        if(file.size>2000000)throw Error()
        const text=await file.text(),check=decode(text)
        if(!check)throw Error()
        this.confirm('Replace all characters?','Import the profile with a level '+check.save.armory.level+' '+C.current(check.save).name+'? This replaces every class, your current descent and the Chronicle. Export your current save first if you want to keep it.',()=>{
          g.save=g.vault.take(text);g.watchCareer()
          g.audio.settings(g.save.settings)
          if(g.view)g.view.options=g.save.settings
          g.title();this.notify(g.vault.warning||'Save imported',g.vault.warning?9000:2700)
        })
      }catch{this.notify('Invalid save file. Your character is unchanged.',4500)}
    })
    $('#motes').innerHTML=Array.from({length:43},(_,i)=>`<i style="--left:${(i*73)%101}%;--off:${i%3*10+4}px;--d:${9+i%11}s;--delay:${-((i*1.87)%18)}s"></i>`).join('')
  }
  show(screen,params={}){
    this.params=params
    const playing=screen==='play'
    document.body.dataset.page=screen
    document.body.classList.toggle('motion',this.g.save.settings.motion)
    document.body.classList.toggle('in-game',!!this.g.stage&&screen!=='loading')
    this.live.root.hidden=!playing
    this.live.root.classList.remove('dead')
    this.root.innerHTML=panels(this.g,screen,params)
    this.root.hidden=playing
    if(playing){
      this.live.setup()
      this.live.draw(this.g.data,this.g.stage,0)
    }
    if(screen==='loading'||screen==='title')this.toast.replaceChildren()
  }
  refresh(){
    const panel=this.root.querySelector('.panel-inner'),scroll=panel?.scrollTop||0
    const list=this.root.querySelector('.kit-scroll'),y=list?.scrollTop||0
    this.show(this.g.screen,this.params)
    const fresh=this.root.querySelector('.panel-inner')
    if(fresh)fresh.scrollTop=scroll
    const col=this.root.querySelector('.kit-scroll')
    if(col)col.scrollTop=y
  }
  confirm(heading,text,yes){this.g.panel('confirm',{heading,text,yes})}
  click(a,id,k){
    const g=this.g,p=this.params
    if(g.loading)return
    if(arsenalEvent(this,a,id))return
    switch(a){
      case 'mirror':
        if(g.screen==='result')g.title()
        if(g.save.book.remnant)g.panel('mirror')
        break
      case 'challenge':challenge(g);break
      case 'inherit':
        if(g.screen==='aftermath'&&p.reward?.relics.includes(id)){
          g.save.book.heirloom=id;g.store();this.refresh()
        }
        break
      case 'begin':case 'retry':g.newRun();break
      case 'continue':g.enter();break
      case 'classes':g.panel('classes',{role:C.roleOf(g.save)});break
      case 'view-role':p.role=+id;this.refresh();break
      case 'pick-role':{
        const picked=g.setRole(+id)
        g.back()
        if(picked)this.notify(C.current(g.save).name+'  ·  Level '+g.save.armory.level,1750,C.current(g.save).icon)
        break
      }
      case 'try-role':g.panel('practice',{role:+id});break
      case 'training-role':p.role=+id;this.refresh();break
      case 'tier':p.ascended=id==='max';this.refresh();break
      case 'spar':g.practice(id,p.ascended??g.hall?.ascended??false,p.role??C.roleOf(g.kit));break
      case 'practice':case 'armory':case 'options':case 'journal':case 'help':
      case 'map':case 'custom':case 'credits':g.panel(a);break
      case 'page':p.page=id;this.refresh();break
      case 'after-armory':g.title();g.panel('armory');break
      case 'resume':g.resume();break
      case 'back':g.audio.sfx('back');g.back();break
      case 'title':g.title();break
      case 'confirm':g.back();p.yes();break
      case 'retire':
        this.confirm('End this descent?','You will keep your permanent gear, talents and silver. Your current route and relics will be lost.',()=>g.retire());break
      case 'victory-exit':g.retire('victory');break
      case 'relic':if(g.pickRelic(id))this.refresh();break
      case 'trade':if(g.trade(id))this.refresh();break
      case 'accept':g.finish();break
      case 'delve':embark(g);break
      case 'retreat':this.confirm('Return to the gates?','You keep the silver you found. The maze will close for this chamber.',()=>leaveMaze(g));break
      case 'gate':g.nextRoom(+id);break
      case 'oath':p.oaths=p.oaths.includes(id)?p.oaths.filter(x=>x!==id):[...p.oaths,id];this.refresh();break
      case 'launch':case 'daily':g.newRun({oaths:p.oaths,daily:a==='daily'});break
      case 'mute':g.setOption('muted',!g.save.settings.muted);this.refresh();break
      case 'choose':g.setOption(id,id==='quality'?+k:k);this.refresh();break
      case 'toggle':g.setOption(id,!(g.save.settings[id]??(id==='guide')));this.refresh();break
      case 'test-audio':g.audio.sfx('chime',2);break
      case 'export':g.vault.download(g.save);break
      case 'import':$('#import-file').click();break
      case 'fullscreen':{
        const change=document.fullscreenElement?document.exitFullscreen?.():document.documentElement.requestFullscreen?.()
        change?.catch(()=>this.notify('Use your browser’s full screen command.'));break
      }
      case 'reload':location.reload();break
    }
  }
  shortcut(code,target){
    const g=this.g,screen=g.screen
    if(code==='Escape'){
      if(screen==='title'||screen==='loading'||screen==='error')return false
      if(screen==='victory'||screen==='result'){this.notify('Choose how to continue.');return true}
      if(screen==='reward'){g.resume();return true}
      if(screen==='pause')g.resume()
      else this.click('back')
      return true
    }
    if(screen==='title'){
      if(code==='Enter'&&target.tagName!=='BUTTON'){this.click(g.save.run?'continue':'begin');return true}
      if(code==='KeyI'||code==='KeyT'){g.panel('armory',{tab:code==='KeyT'?'talents':'kit'});return true}
      if(code==='KeyH'){g.panel('help');return true}
      if(code==='KeyB'){this.click('classes');return true}
    }
    if(screen==='classes'){
      if(code==='ArrowLeft'||code==='ArrowRight'){
        this.click('view-role',String((this.params.role+(code==='ArrowRight'?1:4))%5))
        return true
      }
      if(/^Digit[1-5]$/.test(code)){this.click('view-role',String(+code[5]-1));return true}
      if(code==='Enter'&&target.tagName!=='BUTTON'&&!g.save.run){this.click('pick-role',String(this.params.role));return true}
    }
    if(screen==='map'&&g.stage?.name==='gates'&&['Digit1','Digit2'].includes(code)){g.nextRoom(code==='Digit1'?0:1);return true}
    if(screen==='reward'&&/^Digit[1-3]$/.test(code)){this.click('relic',g.run.pending.offered[+code[5]-1]);return true}
    if((screen==='pause'&&code==='KeyP')||(['map','mirror'].includes(screen)&&code==='KeyM')||(screen==='armory'&&['KeyI','KeyB','KeyT'].includes(code))||(screen==='help'&&code==='KeyH')){
      this.click('back');return true
    }
    return false
  }
  notify(t,duration=2700,glyph='star'){
    const row=document.createElement('div')
    row.className='toast';row.innerHTML=icon(glyph,17)+'<span>'+esc(t)+'</span>'
    this.toast.append(row)
    if(this.toast.children.length>3)this.toast.firstElementChild.remove()
    const timer=setTimeout(()=>{row.remove();timers.delete(timer)},duration)
    timers.add(timer)
  }
  resize(){}
  status(){this.live.status()}
  arrival(){
    const r=this.g.room
    if(!r.boss)this.live.intro(r.name,r.interior?'The Undercroft':r.practice?'Training hall':'Chamber '+String(r.depth).padStart(2,'0'))
  }
  clear(grant,secret){
    this.live.intro(secret?'Perfect chime':'Chamber cleared','+'+grant.xp+' XP   ·   +'+grant.silver+' silver')
  }
  hud(d,s,dt){this.live.draw(d,s,dt)}
  error(message,e){
    this.g.screen='error'
    this.root.hidden=false;this.live.root.hidden=true
    this.root.innerHTML=`<section class="panel medium"><header><h2>Vesperfall</h2></header><div class="panel-inner">
      <p>${esc(message)}</p><p class="dim">${esc(e?.message||'')}</p>
      <div class="row">${button('export','Export save','download')+button('reload','Reload','reset','primary')}</div>
      </div></section>`
  }
}
