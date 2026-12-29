import * as T from 'three'
import {random} from './descent.js'
import {ParticleField} from './particles.js'

const TAU=Math.PI*2,white=0xfff9cc,amber=0xffb448,blue=0x4afffb,pink=0xea73ff,scarlet=0xff371d
const rgb=new T.Color()
const cap=x=>Math.min(1,Math.max(0,x))
const additive={transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}
const glowColor=(c,n=2)=>new T.Color(c).multiplyScalar(n)

const planeVert=`varying vec2 coord;void main(){
  coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fxFragment=`varying vec2 coord;
  uniform vec3 tint;
  uniform float time,phase,angle,mode,alpha;
  float band(float dist,float r,float w){return 1.-smoothstep(0.,w,abs(dist-r));}
  void main(){
    vec2 p=(coord-.5)*2.;
    float r=length(p),a=atan(p.x,-p.y),power=.0;
    if(mode<.5){
      float aa=abs(a);
      float edge=angle>3.13?0.:band(aa,angle,.022);
      float mask=(1.-smoothstep(angle,angle+.015,aa))*(1.-smoothstep(.974,1.,r));
      float sweep=band(r,.13+phase*.82,.09);
      power=mask*(.087+phase*.17+band(r,.939,.022)*.95+band(r,.866,.008)*.39
         +edge*.81+sweep*.44+smoothstep(.0,.35,cos(a*32.))*band(r,.9,.03)*.3);
      power*=.93+.07*sin(time*20.);
    }else if(mode<1.5){
      float x=abs(p.x);
      power=(.10+band(x,.9,.067)*.68+band(x,.0,.02)*.2+.05*phase)*(1.-smoothstep(.91,.99,x));
      power+=band(p.y,phase*2.-1.,.15)*.52+band(p.y-x*.14,.0,.036)*.3;
    }else if(mode<2.5){
      power=band(r,.93,.041)*.94+band(r,.84,.028)*.27+band(r,.95,.25)*.24;
      power+=band(r,.61,.009)*.28;
      power*=1.-smoothstep(.955,1.,r);
      power*=.64+.36*cos(a*5.+time*2.);
    }else if(mode<3.5){
      power=(.26*band(r,.86,.2)+band(r,.88,.035)+.46*band(r,.77,.015));
      float u=mod(a+time*.85+3.141593,1.5707963)-.7854;
      power+=band(abs(u)*.53+abs(r-.82),.11,.022)*.74;
      power+=band(r,.67,.025)*smoothstep(.0,.4,sin(a*24.+time*3.))*.35;
    }else if(mode<4.5){
      power=pow(max(0.,1.-r*r),2.8);
    }else{
      power=band(r,.72,.12)+band(r,.5,.24)*.55+.44*band(r,.34,.6);
    }
    gl_FragColor=vec4(tint,power*alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
function decal(geometry,mode,shade){
  const material=new T.ShaderMaterial({...additive,
    uniforms:{tint:{value:glowColor(shade)},time:{value:0},phase:{value:0},angle:{value:Math.PI},mode:{value:mode},alpha:{value:1}},
    vertexShader:planeVert,fragmentShader:fxFragment})
  const m=new T.Mesh(geometry,material)
  m.rotation.order='YXZ';m.rotation.x=-Math.PI/2
  m.renderOrder=2
  return m
}

class Sparks{
  constructor(root,max=1250){
    this.max=max
    this.live=Array.from({length:max},()=>({life:0}))
    const geo=new T.BufferGeometry()
    this.geo=geo
    for(const [key,n] of [['position',3],['light',3],['size',1]]){
      const data=new T.BufferAttribute(new Float32Array(n*max),n).setUsage(T.DynamicDrawUsage)
      geo.setAttribute(key,data)
    }
    this.mat=new T.ShaderMaterial({...additive,uniforms:{sizeScale:{value:640}},
      vertexShader:`attribute vec3 light;attribute float size;varying vec3 tint;uniform float sizeScale;
      void main(){
        tint=light;vec4 view=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(sizeScale*size/max(.3,-view.z),1.,80.);
      }`,
      fragmentShader:`varying vec3 tint;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=length(p);
        float w=pow(max(0.,1.-r),3.);
        w+=.6*pow(max(0.,1.-abs(p.x)*1.7-abs(p.y)),4.);
        gl_FragColor=vec4(tint,w);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`})
    const dots=this.dots=new T.Points(geo,this.mat);dots.frustumCulled=false;dots.renderOrder=6;root.add(dots)
    this.clear(0)
  }
  clear(seed){
    this.rng=random(seed^0x77da2e)
    this.count=0;this.oldest=0
    this.dots.visible=false;this.geo.setDrawRange(0,0)
  }
  add(x,y,z,c,r,life,vx,vy,vz,g=0,str=2.9){
    const p=this.live[this.count<this.max?this.count++:this.oldest++%this.max]
    rgb.set(c).multiplyScalar(str)
    p.x=x;p.y=y;p.z=z;p.r=r;p.life=life;p.max=life;p.g=g
    p.vx=vx;p.vy=vy;p.vz=vz;p.red=rgb.r;p.green=rgb.g;p.blue=rgb.b
  }
  burst(x,y,z,c,n,force,r=0.16,spread=0){
    const rand=this.rng
    for(let i=0;i<n;i++){
      const a=rand()*TAU,s=force*(.25+rand()*.75)
      const u=Math.cos(a),v=Math.sin(a)
      this.add(x+spread*u,y,z+spread*v,i%6?c:white,r*(.55+rand()),.22+rand()*.48,
        u*s,(rand()-.23)*s*1.35,v*s,7.1,5)
    }
  }
  update(dt){
    const a=this.geo.attributes
    // Keep a dense active prefix. A quiet room no longer scans or uploads
    // the entire pool reserved for simultaneous boss and weapon effects.
    for(let n=0;n<this.count;){
      const p=this.live[n]
      p.life-=dt
      if(p.life<=0){
        this.live[n]=this.live[--this.count]
        this.live[this.count]=p
        continue
      }
      const fade=cap(p.life/p.max)
      p.vy-=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
      if(p.y<.05&&p.vy<0){p.vy*=-.43;p.y=.05}
      a.position.setXYZ(n,p.x,p.y,p.z)
      a.light.setXYZ(n,p.red*fade,p.green*fade,p.blue*fade)
      a.size.setX(n,p.r*(.35+.65*fade));n++
    }
    this.dots.visible=this.count>0
    this.geo.setDrawRange(0,this.count)
    if(this.count)for(const attr of Object.values(a)){
      attr.clearUpdateRanges()
      attr.addUpdateRange(0,this.count*attr.itemSize)
      attr.needsUpdate=true
    }
  }
  dispose(){this.dots.removeFromParent();this.geo.dispose();this.mat.dispose()}
}

// The path of the blade is taken from the skinned weapon sockets every frame.
class Ribbon{
  constructor(root,c){
    const g=this.g=new T.BufferGeometry()
    this.points=Array.from({length:13},()=>({a:new T.Vector3(),b:new T.Vector3(),life:0}))
    this.t=0
    const idx=[]
    for(let i=0;i<this.points.length*2-2;i+=2)idx.push(i,i+1,i+2,i+1,i+3,i+2)
    g.setIndex(idx)
    for(const k of ['position','color'])g.setAttribute(k,new T.BufferAttribute(new Float32Array(this.points.length*6),3).setUsage(T.DynamicDrawUsage))
    const m=new T.MeshBasicMaterial({...additive,color:glowColor(c,1.8),vertexColors:true})
    this.mesh=new T.Mesh(g,m)
    this.mesh.renderOrder=4;this.mesh.frustumCulled=false;root.add(this.mesh)
  }
  update(actor,active,dt){
    if(!active&&this.t<=0){this.mesh.visible=false;return}
    this.t-=dt
    const path=this.points
    for(const p of path)p.life-=dt
    if(active){
      this.t=.16
      const p=path.pop()
      actor.tip.getWorldPosition(p.a);actor.hilt.getWorldPosition(p.b)
      p.b.lerp(p.a,.18);p.life=this.t;path.unshift(p)
    }
    const {position,color}=this.g.attributes
    let n=0
    for(const p of path){
      if(p.life<=0)break
      const s=p.life/.16
      position.setXYZ(n,p.a.x,p.a.y,p.a.z);position.setXYZ(n+1,p.b.x,p.b.y,p.b.z)
      color.setXYZ(n,s,s,s);color.setXYZ(n+1,0,0,0)
      n+=2
    }
    this.mesh.visible=n>2
    this.g.setDrawRange(0,Math.max(0,(n-2)*3))
    position.needsUpdate=color.needsUpdate=true
  }
  dispose(){this.mesh.removeFromParent();this.mesh.material.dispose();this.g.dispose()}
}

function swoosh(){
  const g=new T.BufferGeometry(),indices=[],positions=[],uv=[]
  for(let i=0;i<=48;i++){
    positions.push(0,0,0,0,0,0);uv.push(i/48,0,i/48,1)
    const n=i*2
    if(i)indices.push(n-2,n-1,n,n,n-1,n+1)
  }
  g.setIndex(indices);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const m=new T.ShaderMaterial({...additive,uniforms:{tint:{value:new T.Color()},alpha:{value:1}},vertexShader:planeVert,
    fragmentShader:`varying vec2 coord;uniform vec3 tint;uniform float alpha;
    void main(){
      float side=sin(coord.x*3.141592);
      float v=1.-abs(coord.y-.72);
      float beam=(pow(v,17.)*1.6+.58*pow(v,2.8))*max(0.,side);
      gl_FragColor=vec4(tint,beam*alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})
  const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=5
  return mesh
}

const colors=[0xff7d4d,0xffdc73,0x68ffba,0xc088ff,0x83cfff]
// The slender head and fletching read as an arrow even without bloom.
// All shots share this geometry and the existing pool of mesh materials.
function arrowGeometry(){
  const vertices=[]
  const tri=(a,b,c)=>vertices.push(...a,...b,...c)
  for(let i=0;i<6;i++){
    const pt=(n,r,z)=>[Math.cos(n*TAU/6)*r,Math.sin(n*TAU/6)*r,z]
    const a=pt(i,.017,-.47),b=pt(i+1,.017,-.47),c=pt(i,.017,.24),d=pt(i+1,.017,.24)
    tri(a,b,c);tri(c,b,d)
    tri(pt(i,.068,.21),pt(i+1,.068,.21),[0,0,.55])
    tri(pt(i,.068,.21),pt(i,.017,.13),pt(i+1,.068,.21))
    if(i%2===0){
      const fin=pt(i,.067,-.51),tip=pt(i,.017,-.25)
      tri(a,fin,tip);tri(tip,fin,pt(i,.057,-.34))
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  return geo
}

export class Effects{
  constructor(parent){
    this.root=new T.Group();parent.add(this.root)
    this.plane=new T.PlaneGeometry(1,1)
    this.marks=[];this.rings=[];this.curves=[];this.shots=[];this.ribbons=new Map()
    this.sparks=new Sparks(this.root)
    this.field=new ParticleField(this.root)
    this.quiet=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
    this.bolt=new T.OctahedronGeometry(1,1)
    this.arrow=arrowGeometry()
    this.rng=random(17355)
  }
  clear(room){
    this.rng=random(room.seed+315)
    this.sparks.clear(room.seed)
    this.field.clear(room)
    for(const m of this.rings.concat(this.curves,this.marks,this.shots)){m.visible=false;m.life=0}
    for(const r of this.ribbons.values())r.dispose()
    this.ribbons.clear()
  }
  trail(actor,state,dt){
    let ribbon=this.ribbons.get(state.id)
    const t=state.phase
    const active=((['light','heavy'].includes(state.action)&&t>.17&&t<.7)||
      (state.action==='attack'&&t<.49)||(state.action==='leap'&&t>.31&&t<.85))
    if(active&&!ribbon){
      ribbon=new Ribbon(this.root,state.id===0?blue:state.id===99?0x899afd:scarlet)
      this.ribbons.set(state.id,ribbon)
    }
    ribbon?.update(actor,active,dt)
  }
  release(id){
    this.ribbons.get(id)?.dispose()
    this.ribbons.delete(id)
  }
  stamp(x,z,r,c,mode=0,alpha=1,y=.047){
    let m=this.marks[this.count]
    if(!m){
      m=decal(this.plane,mode,c)
      this.root.add(m);this.marks.push(m)
    }
    this.count++
    m.visible=true;m.position.set(x,y,z);m.scale.set(2*r,2*r,1);m.rotation.y=0
    const u=m.material.uniforms
    u.angle.value=Math.PI;u.mode.value=mode;u.phase.value=0;u.time.value=this.t;u.alpha.value=alpha;u.tint.value.set(c).multiplyScalar(1.9)
    return m
  }
  ring(x,z,r,c,length=.42,y=.095){
    let m=this.rings.find(x=>x.life<=0)
    if(!m){m=decal(this.plane,2,c);this.root.add(m);this.rings.push(m)}
    m.position.set(x,y,z);m.scale.setScalar(.12);m.life=length;m.max=length;m.radius=r
    m.material.uniforms.tint.value.set(c).multiplyScalar(2.2)
    m.visible=true
  }
  slash(x,y,z,range,arc,yaw,tilt,c,n=.28){
    let m=this.curves.find(x=>x.life<=0)
    if(!m){m=swoosh();this.root.add(m);this.curves.push(m)}
    m.life=m.max=n;m.visible=true;m.position.set(x,y,z);m.radius=range
    m.rotation.set(0,yaw,tilt,'YXZ')
    const attr=m.geometry.attributes.position
    for(let i=0;i<=48;i++){
      const a=(i/24-1)*arc
      const dx=Math.sin(a),dz=Math.cos(a)
      const r=.95+Math.sin(i/48*Math.PI)*.06
      attr.setXYZ(i*2,dx*r*.68,0,dz*r*.68)
      attr.setXYZ(i*2+1,dx*r,0,dz*r)
    }
    attr.needsUpdate=true
    m.material.uniforms.tint.value.set(c).multiplyScalar(2.1)
  }
  event(e){
    const {x,z,a,b,c,id,dx=0,dz=0}=e,p=this.sparks,yaw=Math.atan2(dx,dz)
    switch(e.type){
      case 'skill':{
        if(a===3){
          const color=colors[b]??amber
          this.ring(x,z,2.55,color,.47)
          for(let i=0;i<36;i++){
            const angle=TAU*i/36,dx=Math.cos(angle),dz=Math.sin(angle)
            p.add(x+dx*.68,.14,z+dz*.68,color,.18,.52,dx*.32,1.9+this.rng()*2.5,dz*.32,0,3.1)
          }
        }
        break
      }
      case 'swing':{
        if(a<.05||b<.01)break
        const color=id?0x998aff:c>=4?amber:blue
        if(c===8){p.burst(x,.38,z,color,27,5.6,.18,1.35);this.ring(x,z,a,color);break}
        this.slash(x,1.04,z,a*.96,b,yaw,c%2?.18:-.22,color)
        break
      }
      case 'damage':
        if(b===5&&!dx&&!dz)p.burst(x,.84,z,amber,3,1.4,.10)
        else p.burst(x,1,z,c?white:a>32?amber:0x9aeefa,c?11:6,3.6,.135)
        break
      case 'heal':case 'endure':this.ring(x,z,2.3,0x6bffa7);p.burst(x,1,z,0x68ff92,20,1.6,.3);break
      case 'shatter':case 'mark':this.ring(x,z,1.75,amber);p.burst(x,1.4,z,amber,22,4.4);break
      case 'kill':p.burst(x,.78,z,id?0xffaf44:scarlet,25,4.2,.2,.39);break
      // Put the flash at weapon contact, leaving the hero's silhouette clear.
      case 'parry':this.ring(x,z,3.1,amber,.38);p.burst(x-dx*.56,1.25,z-dz*.56,amber,18,6,.145);break
      case 'block':p.burst(x-dx*.56,1.25,z-dz*.56,amber,9,4,.13);break
      case 'rebound':p.burst(x,1.34,z,amber,14,4,.19);break
      case 'dodge':case 'evade':p.burst(x,.4,z,blue,14,2.5,.23);break
      case 'echo':case 'phase':case 'spawn':this.ring(x,z,4,id?pink:blue,.65);p.burst(x,.7,z,id?pink:blue,24,4.7,.33);break
      case 'burst':{
        const color=c?amber:b===2?blue:b===3?amber:b===4?0x74ff9c:pink
        p.burst(x,c?1:.22,z,color,c?5:28,c?1.4:3.4,.26,a*.45);if(!c)this.ring(x,z,a*1.05,color)
        break
      }
      case 'strike':{
        if(a===6)this.ring(x,z,b,pink,.32)
        else if([0,3,5,11].includes(a))this.slash(x,1,z,b,c,yaw,-.11,a===11?pink:scarlet,.24)
        break
      }
      case 'chain':{
        for(let i=0;i<38;i++){
          const t=i/37
          p.add(x+(e.dx-x)*t,1+this.rng()*.28,z+(e.dz-z)*t,blue,.42,.28,0,0,0,0,4.2)
        }break
      }
    }
  }
  update(d,dt,role=0,options={}){
    this.t=d.time;this.count=0
    this.field.update(d,dt,options.quality??1,options.motion!==false&&!this.quiet?.matches)
    for(const e of d.events)this.event(e)
    for(const f of d.foes){
      if(f.hp<=0)continue
      if(f.kind==='revenant')this.stamp(f.x,f.z,1.11,f.enraged?0xff4856:0xde5aff,3,.7)
      if(f.action==='windup'){
        const line=f.pattern==='rush'||f.pattern==='arrow'
        const skip=['rain','siphon','summon','spiral'].includes(f.pattern)
        const shade=['nova','cleave','rain','siphon'].includes(f.pattern)?pink:scarlet
        const isSweep=f.pattern==='fan'||f.pattern==='orbs'
        const r=skip?1.6:isSweep?Math.min(7,f.range):f.range
        const m=this.stamp(f.x,f.z,r,shade,line?1:0,1,.079)
        m.rotation.y=f.yaw
        if(line){
          m.position.x+=f.dx*r*.5;m.position.z+=f.dz*r*.5
          m.scale.set(f.pattern==='rush'?f.arc*2:.68,r,1)
        }
        const u=m.material.uniforms
        u.phase.value=f.phase;u.angle.value=skip?Math.PI:f.arc
      }
      if(f.burn>0||f.slow>0||f.mark>0){
        const c=f.burn>0?amber:f.mark>0?pink:blue
        this.sparks.add(f.x+this.rng()-.5,.4+this.rng(),f.z+this.rng()-.5,c,.27,.44,0,1.3,0)
      }
    }
    for(const a of d.zones){
      const c=[pink,pink,blue,amber,0x6cffa1,pink,pink][a.kind]
      const m=this.stamp(a.x,a.z,a.r,c,0,.92,.061)
      m.material.uniforms.phase.value=1-a.time/a.delay
    }
    if(['parry','guard','charge','echo'].includes(d.hero.action))
      this.stamp(d.hero.x,d.hero.z,1.2,d.hero.action==='charge'?amber:blue,3,.58,.08)
    for(let i=this.count;i<this.marks.length;i++)this.marks[i].visible=false
    for(const m of this.rings){
      if(!m.visible)continue
      m.life-=dt
      if(m.life<=0){m.visible=false;continue}
      const t=m.life/m.max
      m.scale.setScalar((1-t*t*t)*m.radius*2)
      m.material.uniforms.alpha.value=t
      m.material.uniforms.time.value=d.time
    }
    for(const m of this.curves){
      if(!m.visible)continue
      m.life-=dt
      if(m.life<=0){m.visible=false;continue}
      const t=m.life/m.max
      m.scale.setScalar((1-.28*t*t)*m.radius);m.material.uniforms.alpha.value=t*t
    }
    for(let i=0;i<d.shots.length;i++){
      const s=d.shots[i]
      let m=this.shots[i]
      if(!m){
        m=new T.Mesh(this.bolt,new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}))
        this.root.add(m);this.shots.push(m)
      }
      m.visible=true
      const arrow=s.kind>=7
      const c=[0xff872b,0xff4093,blue,0xb4faff,white,scarlet,pink,role===3?0xe49bff:0xffdfa0,0x77ffbb,0x82d3ff][s.kind]
      m.geometry=arrow?this.arrow:this.bolt
      m.position.set(s.x,1.05,s.z)
      m.material.color.set(c).multiplyScalar(3.7)
      m.scale.set(s.r,s.r,s.r*1.1+.33)
      m.rotation.y=Math.atan2(s.dx,s.dz)
      if(s.kind===2)m.scale.set(s.r*1.4,.085,.31)
      if(arrow){
        m.scale.set(1,1,s.kind===9?1.86:role===3?.57:1.03)
        m.material.color.set(c).multiplyScalar(s.kind===7?1.8:2.7)
        for(let n=0;n<3;n++){
          const l=(.3+n*.27)
          this.sparks.add(s.x-s.dx*l,1.05,s.z-s.dz*l,c,.16,.15,0,0,0,0,1.65)
        }
      }else this.sparks.add(s.x,1,s.z,c,s.r*2,.23,-s.dx,0,-s.dz,0,3.5)
    }
    for(let i=d.shots.length;i<this.shots.length;i++)this.shots[i].visible=false
    if(d.buff>0){
      const a=d.time*6.2,x=.61*Math.cos(a),z=.61*Math.sin(a)
      this.sparks.add(d.hero.x+x,.63,d.hero.z+z,colors[role],.18,.4,-z,1.2,x,0,2.6)
    }
    if(d.ghost)this.sparks.add(d.ghost.x,.35+this.rng(),d.ghost.z,blue,.53,.5,0,.62,0)
    if(d.hero.action==='dodge')this.sparks.add(d.hero.x,.31,d.hero.z,blue,.9,.28,0,.22,0)
    this.sparks.update(dt)
  }
  dispose(){
    this.root.removeFromParent();this.field.dispose();this.sparks.dispose();this.plane.dispose();this.bolt.dispose();this.arrow.dispose()
    for(const r of this.ribbons.values())r.dispose()
    for(const m of this.curves)m.geometry.dispose()
    for(const m of [...this.curves,...this.rings,...this.marks,...this.shots])m.material.dispose()
  }
}
