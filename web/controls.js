import {KEY} from './engine.js'

const actions={
  KeyJ:KEY.light,KeyK:KEY.heavy,KeyL:KEY.guard,ShiftLeft:KEY.guard,ShiftRight:KEY.guard,
  Space:KEY.dodge,KeyE:KEY.leap,KeyQ:KEY.echo,KeyR:KEY.skill,KeyC:KEY.drink,
  ControlLeft:KEY.sprint,ControlRight:KEY.sprint,KeyX:KEY.sprint
}
const moveKeys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
export class Controls{
  constructor(game,canvas){
    this.game=game;this.canvas=canvas
    this.held=new Set();this.mouse=0;this.pulse=0;this.drag=false
    this.out={mx:0,mz:0,dx:0,dz:-1,buttons:0,lock:0}
    this.padPrev=[];this.lastPad=false
    window.addEventListener('keydown',e=>this.key(e))
    window.addEventListener('keyup',e=>this.held.delete(e.code))
    window.addEventListener('blur',()=>this.stop())
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.stop()})
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    canvas.addEventListener('mousedown',e=>{
      if(!this.active)return
      e.preventDefault()
      if(e.button===1){this.game.lock();return}
      const bit=e.button===2||e.ctrlKey?KEY.heavy:KEY.light
      this.mouse|=bit;this.pulse|=bit
      this.drag=true
      this.lastPad=false
    })
    window.addEventListener('mouseup',e=>{
      if(e.button===2)this.mouse&=~KEY.heavy
      else this.mouse=0
      this.drag=!!this.mouse
    })
    window.addEventListener('mousemove',e=>{
      if(!this.active||(!this.drag&&document.pointerLockElement!==canvas))return
      if(Math.abs(e.movementX)+Math.abs(e.movementY)>550)return
      if((Math.abs(e.movementX)+Math.abs(e.movementY))>4)this.game.view.lock=0
      this.game.view.aim(e.movementX*.0038,e.movementY*.003)
    })
    canvas.addEventListener('wheel',e=>{
      if(!this.active)return
      e.preventDefault()
      const v=this.game.view;v.zoom=Math.max(-1.12,Math.min(2.18,v.zoom+e.deltaY*.004))
    },{passive:false})
    document.addEventListener('pointerlockchange',()=>{
      if(!document.pointerLockElement)this.release()
    })
  }
  get active(){return this.game.screen==='play'&&!this.game.loading}
  release(){
    this.held.clear();this.mouse=0;this.pulse=0;this.drag=false
    if(document.pointerLockElement===this.canvas)document.exitPointerLock()
  }
  stop(){
    this.release()
    if(this.active&&!this.game.stage?.dead)this.game.panel('pause')
  }
  key(e){
    if(e.metaKey||e.altKey)return
    if(e.ctrlKey&&['KeyR','Equal','Minus','Digit0','KeyP','KeyO','KeyW','KeyT'].includes(e.code))return
    const g=this.game
    if(e.target.tagName==='INPUT'&&e.code!=='Escape')return
    if(!this.active){
      if(e.repeat||g.loading)return
      if(g.ui.shortcut(e.code,e.target)){e.preventDefault();return}
      return
    }
    if(g.stage?.dead)return
    const code=e.code
    if(actions[code]||moveKeys.includes(code)){
      e.preventDefault()
      this.held.add(code)
      if(actions[code]&&!e.repeat)this.pulse|=actions[code]
      this.lastPad=false;return
    }
    if(e.repeat)return
    if(code==='Escape'||code==='KeyP')g.panel('pause')
    else if(code==='Tab'){e.shiftKey?g.lock(true):g.lock()}
    else if(code==='KeyF')g.interact()
    else if(code==='KeyM'){
      if(g.dueling)g.panel('mirror')
      else if(g.training)g.panel('practice')
      else g.panel('map')
    }
    else if(code==='KeyG'&&g.stage.name==='gates')g.panel('map')
    else if(code==='KeyI'||code==='KeyB')g.panel('armory')
    else if(code==='KeyT')g.panel('armory',{tab:'talents'})
    else if(code==='KeyH'||code==='Slash')g.panel('help')
    else if(code==='KeyV'){
      if(document.pointerLockElement===this.canvas)document.exitPointerLock()
      else{
        try{this.canvas.requestPointerLock()?.catch(()=>g.ui.notify('Drag on the arena or use the arrow keys to turn.'))}
        catch{g.ui.notify('Use the arrow keys to turn.')}
      }
    }
    else if(code==='KeyZ')g.recenter()
    else if(/^Digit[1-3]$/.test(code))g.number(Number(code[5])-1)
    else return
    e.preventDefault()
  }
  sample(dt){
    const g=this.game,v=g.view,o=this.out
    const down=code=>Number(this.held.has(code))
    let x=down('KeyD')-down('KeyA'),z=Math.max(down('KeyW'),down('ArrowUp'))-Math.max(down('KeyS'),down('ArrowDown'))
    let turn=down('ArrowRight')-down('ArrowLeft'),tilt=0
    let buttons=this.mouse|this.pulse
    for(const k of this.held)buttons|=actions[k]||0
    const pad=navigator.getGamepads?.()?.[0]
    if(pad?.connected){
      const axis=i=>Math.abs(pad.axes[i])>.18?pad.axes[i]:0
      const push=i=>pad.buttons[i]?.pressed,edge=i=>push(i)&&!this.padPrev[i]
      x+=axis(0);z-=axis(1);turn+=axis(2);tilt+=axis(3)
      for(const [i,mask] of [[2,1],[7,2],[4,4],[1,8],[5,16],[3,32],[12,64],[10,128],[6,256]]){
        if(push(i))buttons|=mask
      }
      if(edge(0))g.interact()
      if(edge(9))g.panel('pause')
      if(edge(11))g.lock()
      if(turn||x||z||buttons)this.lastPad=true
      this.padPrev=pad.buttons.map(b=>b.pressed)
    }
    if(turn||tilt){v.lock=0;v.aim(turn*dt*2.7,tilt*dt*1.3)}
    const a=v.direction()
    o.mx=-a.z*x+a.x*z;o.mz=a.x*x+a.z*z
    o.dx=a.x;o.dz=a.z;o.buttons=buttons;o.lock=v.lock
    return o
  }
}
