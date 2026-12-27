import * as T from 'three'
import {createActor} from './actors.js'
import {buildMaze} from './world-maze.js'
import {blocked,segment} from './maze.js'
import {buildWorld} from './world.js'
import {Atmosphere} from './atmosphere.js'
import {Effects} from './effects.js'
import {Relics3D} from './props.js'
import {DYES,distance} from './descent.js'

const smooth=(s,dt)=>1-Math.exp(-s*dt)
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const shadowVert=`varying vec2 p;
void main(){p=(uv-.5)*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const shadowFrag=`varying vec2 p;
void main(){float d=length(p);
gl_FragColor=vec4(.005,.003,.015,.84*pow(max(0.,1.-d*d),2.9));}`

export class GameView{
  constructor(canvas,options){
    this.canvas=canvas
    this.options=options
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
    this.scene=new T.Scene()
    this.camera=new T.PerspectiveCamera(60,1,.072,240)
    this.camera.rotation.order='YXZ'
    this.projected=new T.Vector3()
    this.shadow=new T.ShaderMaterial({vertexShader:shadowVert,fragmentShader:shadowFrag,
      transparent:true,depthWrite:false,depthTest:true})
    this.patch=new T.PlaneGeometry(1,1)
    this.atmo=new Atmosphere(this.renderer,this.scene)
    this.fx=new Effects(this.scene)
    this.actors=new Map()
    this.yaw=0;this.pitch=0;this.zoom=0;this.lock=0
    this.life=0;this.time=0;this.free=0;this.shake=0;this.pain=0;this.stop=0
    this.autoScale=1
    this.w=innerWidth;this.h=innerHeight
    this.resize()
  }
  resize(){
    const w=this.w=this.canvas.clientWidth||innerWidth,h=this.h=this.canvas.clientHeight||innerHeight
    const q=this.options.quality
    const density=Math.min([1,1.45,2][q],devicePixelRatio||1)
    const scale=Math.min(density,Math.sqrt([930000,1860000,3630000][q]/(w*h)))*this.autoScale
    const width=Math.max(2,Math.round(w*scale/2)*2),height=Math.max(2,Math.round(h*scale/2)*2)
    this.renderer.setSize(width,height,false)
    this.atmo.size(width,height,q)
    this.fx.sparks.mat.uniforms.sizeScale.value=height
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix()
  }
  enter(room,look){
    this.clear()
    this.room=room;this.look=look
    this.fx.clear(room)
    this.world=(room.maze?buildMaze:buildWorld)(room,{quality:this.options.quality})
    this.scene.add(this.world.root);this.atmo.biome(room)
    this.props=new Relics3D(this.scene,room)
    this.yaw=0;this.pitch=0;this.lock=0;this.free=0;this.life=0;this.pain=0;this.shake=0
    this.eye=room.checkpoint?{...room.checkpoint}:{x:0,z:room.startZ};this.camDist=5
  }
  clear(){
    this.world?.dispose();this.props?.dispose()
    for(const id of this.actors.keys())this.drop(id)
    this.world=null;this.props=null
  }
  drop(id){
    const a=this.actors.get(id)
    if(!a)return
    a.dispose();a.shadow.removeFromParent()
    this.actors.delete(id);this.fx.release(id)
  }
  outfit(look){
    if(this.look.weapon===look.weapon&&this.look.dye===look.dye&&this.look.tier===look.tier)return
    this.look=look;this.drop(0);this.drop(99)
  }
  mesh(b,dt,t){
    const id=b.id,hero=id===0||id===99
    if(['urn','beacon'].includes(b.kind))return
    let a=this.actors.get(id)
    if(b.hp<=0&&id!==0&&b.elapsed>1.2){if(a)this.drop(id);return}
    if(!a){
      const rival=b.kind==='revenant'
      const {weapon,tier,dye}=rival?this.room.remnant:this.look
      a=createActor({kind:hero||rival?'hero':b.kind==='dummy'?'guard':b.kind,elite:!!b.elite,biome:this.room.biome,
        weapon,tier,dye:rival?0x7111a3:DYES[dye][1],ghost:id===99})
      if(rival){
        a.mesh.material.color.set(0xc289ff)
        a.mesh.material.emissive.set(0x671a87)
      }
      this.actors.set(id,a)
      a.shadow=new T.Mesh(this.patch,this.shadow)
      a.shadow.rotation.x=-Math.PI/2;a.shadow.renderOrder=1
      this.scene.add(a.root,a.shadow)
    }
    const death=id&&b.hp<=0?clamp((b.elapsed-.62)/.56,0,1):0
    a.root.position.set(b.x,b.y-death*1.33,b.z);a.root.rotation.y=b.yaw
    a.root.scale.setScalar(1-death*.54)
    a.shadow.position.set(b.x,.043,b.z)
    const s=(hero?.89:b.r*1.84)*(1+Math.max(0,b.y)*.19)*(1-death*.64)
    a.shadow.scale.set(s*2.1,s*1.72,1);a.shadow.visible=id!==99
    b.time=t
    b.glow=b.action==='charge'?b.phase:b.action==='windup'?b.phase:b.enraged?.35:hero?.13:0
    if(b.kind==='dummy'&&b.action==='idle')b.time=t*.32
    a.update(b,dt)
    if(b.kind==='revenant'){
      const heat=b.action==='windup'?b.phase:.13
      a.mesh.material.emissive.setRGB(.14+heat*.44+b.hit,.018+heat*.09+b.hit*.6,(b.enraged?.047:.34)+heat*.3+b.hit)
      if(b.hp>0){
        this.fx.stamp(b.x,b.z,1.11,b.enraged?0xff4856:0xde5aff,3,.7)
        this.fx.sparks.add(b.x+.47*Math.sin(t*7),.7,b.z+.5*Math.cos(t*7),0xf582ff,.24,.65,0,1.4,0)
      }
    }
    this.fx.trail(a,b,dt)
  }
  aim(deltaX,deltaY){
    this.yaw=wrap(this.yaw+deltaX*this.options.sensitivity)
    this.pitch=clamp(this.pitch+deltaY*this.options.sensitivity*(this.options.invert?-1:1),-.15,.58)
    this.free=2.3
  }
  direction(){
    return {x:Math.sin(this.yaw),z:-Math.cos(this.yaw)}
  }
  target(d,cycle=false){
    const {x,z}=this.direction(),b=d.hero
    const list=d.foes.filter(f=>f.hp>0&&f.kind!=='urn'&&!blocked(this.room,b,f))
    const score=f=>distance(f,b)*.5-((f.x-b.x)*x+(f.z-b.z)*z)*2.1/Math.max(1,distance(f,b))
    list.sort((a,b)=>score(a)-score(b))
    let i=list.findIndex(f=>f.id===this.lock)
    if(!list.length||i>=0&&!cycle)this.lock=0
    else this.lock=list[(i+1)%list.length].id
    this.free=0
    return this.lock
  }
  frame(d,dt){
    const camera=this.camera,b=d.hero,r=this.room
    this.free=Math.max(0,this.free-dt)
    let locked=d.foes[this.lock-1]
    if(!locked||locked.hp<=0){
      if(this.lock){
        this.lock=0
        if(this.options.assist)this.target(d)
      }
      locked=d.foes[this.lock-1]
    }
    const fighting=['light','heavy','charge','parry','leap','guard'].includes(b.action)
    if(locked&&blocked(r,b,locked)){locked=null;this.lock=0}
    let closest=null,best=1e6
    for(const f of d.foes){
      if(f.hp<=0||f.kind==='urn'||blocked(r,b,f))continue
      const dist=distance(f,b)
      if(dist<best){best=dist;closest=f}
    }
    const assist=this.options.assist&&!this.free&&best<6
    if(locked||assist&&fighting){
      const angle=locked?Math.atan2(locked.x-b.x,b.z-locked.z):Math.atan2(b.dx,-b.dz)
      const diff=wrap(angle-this.yaw)
      const goal=locked?diff:Math.sign(diff)*Math.max(0,Math.abs(diff)-.3)
      const change=goal*smooth(locked?6:3.1,dt)
      const max=dt*(locked?3.75:2.45)
      this.yaw=wrap(this.yaw+clamp(change,-max,max))
    }
    if(!this.free)this.pitch*=Math.exp(-dt*1.15)
    const {x:dx,z:dz}=this.direction()
    const close=clamp((8.2-best)/6,0,1),combat=locked?.85:close
    const motion=this.options.motion
    const chase=motion?smooth(24,dt):1
    this.eye.x+=(b.x-this.eye.x)*chase;this.eye.z+=(b.z-this.eye.z)*chase
    const side=.49+combat*.19
    let x=this.eye.x-side*dz,z=this.eye.z+side*dx
    const wantDist=4.55+this.zoom+combat*.68+(this.w/this.h<1.28?.71:0)
    let dist=wantDist
    // Clip the camera boom against columns instead of moving through the stone.
    for(const o of r.pillars){
      const px=x-o.x,pz=z-o.z
      const dot=px*dx+pz*dz
      if(dot<=0||dot>dist+o.r)continue
      const delta=(o.r+.36)**2-(px*px+pz*pz-dot*dot)
      if(delta>0)dist=Math.max(.86,Math.min(dist,dot-Math.sqrt(delta)))
    }
    if(dx>0.001)dist=Math.min(dist,(x+r.rx-.29)/dx)
    if(dx<-.001)dist=Math.min(dist,(x-r.rx+.29)/dx)
    if(dz>.001)dist=Math.min(dist,(z+r.rz-.39)/dz)
    if(dz<-.001)dist=Math.min(dist,(z-r.rz-1.12)/dz)
    if(r.maze){
      const origin={x:b.x,z:b.z},desired={x:x-dx*dist,z:z-dz*dist}
      let factor=1
      for(const w of r.walls)factor=Math.min(factor,segment(origin,desired,w,.39))
      if(factor<1){
        x=b.x+(x-b.x)*factor;z=b.z+(z-b.z)*factor
        dist*=factor
      }
      if(dz<-.001)dist=Math.min(dist,(z-r.rz+.26)/dz)
    }
    const min=Math.max(r.maze?.24:.94,dist)
    this.camDist=Math.min(min,this.camDist+(min-this.camDist)*smooth(9,dt))
    dist=this.camDist
    const tight=1-dist/wantDist
    const height=3.04+combat*1.44+this.pitch*3.15+this.zoom*.4+Math.max(0,b.y)*.23
    const pitch=Math.atan2(height-1.01,dist+.32)-.176+this.pitch*.47+combat*.072+tight*.14
    if(r.maze){
      // Clip the final shoulder offset as well as the main camera boom.
      const pos={x:x-dx*dist,z:z-dz*dist}
      let frac=1
      for(const w of r.walls)frac=Math.min(frac,segment(b,pos,w,.39))
      x=clamp(b.x+(pos.x-b.x)*frac,.4-r.rx,r.rx-.4)+dx*dist
      z=clamp(b.z+(pos.z-b.z)*frac,.4-r.rz,r.rz-.4)+dz*dist
    }
    const kick=this.shake*this.options.shake
    camera.position.set(x-dx*dist+kick*(Math.random()-.5),height+kick*(Math.random()-.5),z-dz*dist)
    camera.rotation.set(-pitch,-this.yaw,kick*(Math.random()-.5)*.12,'YXZ')
    const fov=this.options.fov+(b.action==='sprint'&&motion?5:0)+tight*13
    if(Math.abs(camera.fov-fov)>.01){
      camera.fov+=(fov-camera.fov)*smooth(7,dt)
      camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
    this.shake*=Math.exp(-dt*14);this.pain=Math.max(0,this.pain-dt*3.4)
  }
  project(x,y,z){
    const p=this.projected.set(x,y,z).project(this.camera)
    return {x:(p.x*.5+.5)*this.w,y:(.5-p.y*.5)*this.h,behind:p.z>=1||p.z< -1}
  }
  draw(d,stage,dt){
    this.time+=dt;this.life+=dt
    this.frame(d,dt)
    for(const e of d.events){
      let power=0
      switch(e.type){
        case 'hurt':this.pain=1;this.shake=.29;break
        case 'damage':this.shake=Math.max(this.shake,e.c?.145:e.a>31?.115:.064);power=e.c?12:4.5;break
        case 'burst':if(!e.c){this.shake=.125;power=14}break
        case 'parry':case 'phase':this.shake=.23;power=23;break
        case 'swing':if(e.c===8){this.shake=.28;power=25}break
        case 'echo':case 'heal':case 'shatter':power=12;break
      }
      if(power){
        const l=this.atmo.flare
        l.position.set(e.x,1.6,e.z)
        l.color.set(e.type==='parry'||e.type==='damage'?0xffb44e:0x65ffe4)
        l.intensity=power
      }
    }
    const t=this.time
    this.mesh(d.hero,dt,t)
    for(const f of d.foes)this.mesh(f,dt,t)
    if(d.ghost)this.mesh(d.ghost,dt,t)
    else if(this.actors.has(99))this.drop(99)
    this.world.update(t,dt,this.camera,d.hero)
    this.fx.update(d,dt,this.lock)
    this.props.update(d,t,stage,this.fx,this.camera.position)
    this.atmo.draw(this.camera,d,t,this.pain,dt)
  }
  dispose(){
    this.clear();this.fx.dispose();this.atmo.dispose()
    this.shadow.dispose();this.patch.dispose();this.renderer.dispose()
  }
}
