import {pointerDirection} from './aim.js'
import {KEY} from './engine.js'

const actions={
  KeyJ:KEY.light,KeyK:KEY.heavy,KeyL:KEY.guard,ShiftLeft:KEY.guard,ShiftRight:KEY.guard,
  Space:KEY.dodge,KeyE:KEY.leap,KeyQ:KEY.echo,KeyG:KEY.power,KeyR:KEY.skill,KeyC:KEY.drink,
  ControlLeft:KEY.sprint,ControlRight:KEY.sprint,KeyX:KEY.sprint
}
const moveKeys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
export class Controls{
  constructor(game,canvas){
    this.game=game;this.canvas=canvas
    this.held=new Set();this.mouse=0;this.pulse=0;this.drag=false
    this.out={mx:0,mz:0,dx:0,dz:-1,buttons:0,camX:0,camZ:-1}
    this.pointer=null
    const updatePointer=e=>{
      if(document.pointerLockElement===canvas||this.drag){this.pointer=null;return}
      const box=canvas.getBoundingClientRect()
      this.pointer={x:(e.clientX-box.left)/box.width,y:(e.clientY-box.top)/box.height}
    }
    this.padPrev=[];this.lastPad=false
    window.addEventListener('keydown',e=>this.key(e))
    window.addEventListener('keyup',e=>this.held.delete(e.code))
    window.addEventListener('blur',()=>this.stop())
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.stop()})
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    canvas.addEventListener('mousedown',e=>{
      if(!this.active)return
      e.preventDefault()
      if(e.button===1){this.drag=true;this.pointer=null;return}
      updatePointer(e)
      const bit=e.button===2||e.ctrlKey?KEY.heavy:KEY.light
      this.mouse|=bit;this.pulse|=bit
      this.lastPad=false
    })
    window.addEventListener('mouseup',e=>{
      if(e.button===1){this.drag=false;return}
      if(e.button===2||e.ctrlKey)this.mouse&=~KEY.heavy
      if(e.button===0)this.mouse&=~KEY.light
      if(!e.buttons)this.mouse=0
    })
    window.addEventListener('mousemove',e=>{
      if(!this.active)return
      this.lastPad=false
      if(!this.drag&&document.pointerLockElement!==canvas){updatePointer(e);return}
      if(Math.abs(e.movementX)+Math.abs(e.movementY)>550)return
      this.pointer=null
      this.game.view.aim(e.movementX*.0038,e.movementY*.003)
    })
    canvas.addEventListener('wheel',e=>{
      if(!this.active)return
      e.preventDefault()
      const v=this.game.view;v.zoom=Math.max(-1.12,Math.min(2.18,v.zoom+e.deltaY*.004))
    },{passive:false})
    document.addEventListener('pointerlockchange',()=>{
      this.pointer=null
      if(!document.pointerLockElement)this.release()
    })
  }
  get active(){return this.game.screen==='play'&&!this.game.loading}
  release(){
    this.held.clear();this.mouse=0;this.pulse=0;this.drag=false;this.pointer=null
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
    if(code==='Tab'){e.preventDefault();this.held.add(code);return}
    if(actions[code]||moveKeys.includes(code)){
      e.preventDefault()
      this.held.add(code)
      if(actions[code]&&!e.repeat)this.pulse|=actions[code]
      this.lastPad=false;return
    }
    if(e.repeat)return
    if(code==='Escape'||code==='KeyP')g.panel('pause')
    else if(code==='KeyF')g.interact()
    else if(code==='KeyM'){
      if(g.dueling)g.panel('mirror')
      else if(g.training)g.panel('practice')
      else g.panel('map')
    }
    else if(code==='KeyI'||code==='KeyB')g.panel('armory')
    else if(code==='KeyU')g.panel('armory',{tab:'sheet'})
    else if(code==='KeyT')g.panel('armory',{tab:'talents'})
    else if(code==='KeyH'||code==='Slash')g.panel('help')
    else if(code==='KeyV'){
      if(document.pointerLockElement===this.canvas)document.exitPointerLock()
      else{
        try{this.canvas.requestPointerLock()?.catch(()=>g.ui.notify('Middle-drag or use the arrow keys to turn.'))}
        catch{g.ui.notify('Use the arrow keys to turn.')}
      }
    }
    else if(code==='KeyZ'){this.pointer=null;g.recenter()}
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
      for(const [i,mask] of [[2,1],[7,2],[4,4],[1,8],[5,16],[3,32],[12,64],[10,128],[6,256],[11,512]]){
        if(push(i))buttons|=mask
      }
      if(edge(0))g.interact()
      if(edge(9))g.panel('pause')
      if(turn||tilt||axis(0)||axis(1)||pad.buttons.some(b=>b.pressed)){this.lastPad=true;this.pointer=null}
      this.padPrev=pad.buttons.map(b=>b.pressed)
    }
    if(turn||tilt){this.pointer=null;v.aim(turn*dt*2.7,tilt*dt*1.3)}
    const a=v.direction()
    o.mx=-a.z*x+a.x*z;o.mz=a.x*x+a.z*z
    const aim=pointerDirection(v.sight,a,g.data.hero,this.pointer)
    o.dx=aim.x;o.dz=aim.z;o.buttons=buttons
    o.camX=a.x;o.camZ=a.z
    return o
  }
}
