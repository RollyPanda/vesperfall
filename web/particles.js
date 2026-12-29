// Cosmetic particles use their own seeds and never write to the combat
// snapshot. Air and impacts each own part of a single instanced quad buffer.
import * as T from 'three'
import {random} from './descent.js'

const TAU=2*Math.PI,GROUND=.048,GRAVITY=12
const STREAK=0,CHIP=1,LEAF=2,MOTE=3,DUST=4,STAR=5
const drifting=[40,132,216],flying=[48,112,176],density=[.36,.77,1]
const stride=14
const color=(value,power=1)=>new T.Color(value).multiplyScalar(power)
const brass=color(0xffc867,4.1),steel=color(0xb9e3ff,3.7),hot=color(0xffedde,5.2)
const slate=color(0x737687),ochre=color(0xab8855),ash=color(0xc6b498)
const leaf=color(0xc5743f),nectar=color(0xbaf0a1,1.65),coal=color(0xffb657,2.55)
const moon=color(0xc6ddff,1.6),star=color(0xa0efff,2.3),wax=color(0xffdfae,1.4)

// Streaks follow projected velocity, including foreshortening for sparks
// coming towards the camera. The head stays on the simulated trajectory.
const vertex=`attribute vec3 center,velocity;
  attribute vec4 shape,ink;
  varying vec2 p;
  varying vec4 tint;
  varying float kind;
  void main(){
    vec4 eye=modelViewMatrix*vec4(center,1.);
    p=position.xy;
    kind=shape.w;
    tint=ink;
    float distanceToEye=-eye.z;
    tint.a*=smoothstep(.6,1.85,distanceToEye)*(1.-smoothstep(18.,33.,distanceToEye));
    vec2 axis=vec2(cos(shape.z),sin(shape.z));
    vec2 scale=shape.xy;
    if(kind<.5){
      vec3 v=mat3(modelViewMatrix)*velocity;
      vec2 screen=v.xy+v.z*eye.xy/max(.1,distanceToEye);
      float speed=length(screen);
      if(speed>.001)axis=screen/speed;
      float trail=min(.22,speed*.021);
      eye.xy-=axis*trail;
      scale.x+=trail;
      scale.y=max(scale.y,min(.026,distanceToEye*.0016));
    }
    eye.xy+=mat2(axis,vec2(-axis.y,axis.x))*(p*scale);
    gl_Position=projectionMatrix*eye;
  }`

// Premultiply after the display transform. Additive sparks and translucent
// debris share one draw without a second pass over the arena.
const fragment=`varying vec2 p;
  varying vec4 tint;
  varying float kind;
  void main(){
    vec3 shade=tint.rgb;
    float mask,opacity=0.;
    float r=dot(p,p);
    if(kind<.5){
      float along=p.x*.5+.5;
      float across=abs(p.y)/(.32+.68*along);
      mask=(1.-smoothstep(.06,1.,across))*along*(1.-smoothstep(.9,1.,p.x));
      shade*=.75+.9*along;
    }else if(kind<1.5){
      float edge=max(abs(p.x+.23*p.y),abs(p.y-.24*p.x)+.29*abs(p.x));
      mask=1.-smoothstep(.71,.88,edge);
      shade*=p.y>p.x*.65?1.12:.33;
      if(p.x<-.26&&p.y>-.24)shade*=1.67;
      opacity=.97;
    }else if(kind<2.5){
      float ridge=p.y-.23*(1.-p.x*p.x);
      mask=1.-smoothstep(.67,.89,abs(ridge)+p.x*p.x);
      shade*=ridge>0.?1.:.52;
      opacity=.88;
    }else if(kind<3.5){
      mask=(1.-smoothstep(.01,.21,r))*.84+.16*max(0.,1.-r);
    }else if(kind<4.5){
      mask=pow(max(0.,1.-r),2.);
      opacity=.76;
    }else{
      float ray=abs(p.x*p.y);
      mask=(1.-smoothstep(0.,.048,ray))*max(0.,1.-r);
    }
    gl_FragColor=vec4(shade,tint.a*mask);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb*=gl_FragColor.a;
    gl_FragColor.a*=opacity;
  }`

function pool(size){
  return Array.from({length:size},()=>({
    x:0,y:0,z:0,vx:0,vy:0,vz:0,lift:0,angle:0,spin:0,kind:0,shade:moon,size:0,age:0,life:0,bounces:0
  }))
}

export class ParticleField{
  constructor(root){
    this.air=pool(drifting[2])
    this.debris=pool(flying[2])
    const geo=new T.InstancedBufferGeometry()
    this.data=new T.InstancedInterleavedBuffer(
      new Float32Array((this.air.length+this.debris.length)*stride),stride).setUsage(T.DynamicDrawUsage)
    geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
    geo.setIndex([0,1,2,0,2,3])
    for(const [name,n,i] of [['center',3,0],['velocity',3,3],['shape',4,6],['ink',4,10]]){
      geo.setAttribute(name,new T.InterleavedBufferAttribute(this.data,n,i))
    }
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.CustomBlending,
      blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
      vertexShader:vertex,fragmentShader:fragment
    })
    this.mesh=new T.Mesh(geo,mat)
    // Draw behind warning decals, slashes, arrow shafts and weapon ribbons.
    this.mesh.renderOrder=1
    this.mesh.frustumCulled=false
    root.add(this.mesh)
    this.clear({})
  }
  clear(room){
    this.rx=room.rx??13;this.rz=room.rz??15
    this.biome=room.interior?4:room.maze?0:room.biome??0
    this.weather=random(room.seed^0x6938a5)
    this.impact=random(room.seed^0x3af14)
    this.time=0;this.next=0;this.airCount=0;this.limit=0
    this.mesh.visible=false
    this.mesh.geometry.instanceCount=0
  }
  drift(p,warm){
    const r=this.weather,b=this.biome
    p.x=(r()*2-1)*this.rx;p.z=(r()*2-1)*this.rz
    p.age=0;p.life=4+r()*5
    p.angle=r()*TAU;p.spin=(r()-.5)*5
    p.vx=0;p.vz=0;p.lift=0
    p.kind=MOTE;p.size=.026+r()*.043
    if(b===0){
      if(r()<.35){
        // Bronze leaves fall from the trees along the outer galleries.
        p.x=(r()<.5?-1:1)*this.rx*(.45+r()*.55)
        p.kind=LEAF;p.shade=leaf;p.size=.06+r()*.062
        p.vy=-.72-r()*.35
      }else{p.shade=moon;p.vy=-.09-r()*.31}
    }else if(b===1){
      p.shade=r()<.68?nectar:moon;p.vy=.11+r()*.34
    }else if(b===2){
      if(r()<.7){
        p.shade=coal;p.vy=.55+r()*.79
      }else{
        p.kind=LEAF;p.shade=ash;p.vy=-.33-r()*.43
      }
    }else if(b===3){
      p.kind=r()<.34?STAR:MOTE;p.shade=p.kind===STAR?star:moon
      if(p.kind===STAR)p.size*=1.38
      p.vy=r()*.56-.22;p.spin*=.3
    }else{
      p.shade=r()<.72?wax:moon;p.vy=r()*.34-.14;p.size*=.84
    }
    p.y=warm?.2+r()*6.8:p.kind===LEAF?6.8:p.shade===coal?.2:.44+r()*4.8
    if(warm)p.age=r()*.8*p.life
  }
  impulse(x,z,power){
    // A local pressure kick pushes airborne dust and leaves out of a landing.
    for(let i=0;i<this.airCount;i++){
      const p=this.air[i],dx=p.x-x,dz=p.z-z
      const w=1-(dx*dx+dz*dz+p.y*p.y)/21
      if(w<=0)continue
      p.vx+=dx*power*w;p.vz+=dz*power*w;p.lift+=1.25*w*power
    }
  }
  emit(x,y,z,dx,dz,n,force,kind,tint){
    // Impacts without a travel direction should radiate out from the point of contact.
    const r=this.impact,spread=kind===STREAK&&(dx||dz)?1.42:Math.PI
    const yaw=Math.atan2(dx,dz)
    const count=Math.ceil(n*this.density)
    for(let i=0;i<count;i++){
      const p=this.debris[this.next++%this.limit]
      // Jitter each sector of radial impacts, even on the lowest tier.
      const sample=spread===Math.PI?(i+r())/count:r()
      const a=yaw+(sample*2-1)*spread,u=Math.sin(a),v=Math.cos(a)
      const speed=force*(.36+r()*.64),radius=kind===STREAK?.08:r()*.62
      p.x=x+u*radius;p.y=y;p.z=z+v*radius
      p.vx=u*speed;p.vz=v*speed
      p.kind=kind;p.age=0;p.bounces=0
      p.angle=r()*TAU;p.spin=(r()-.5)*21
      if(kind===STREAK){
        p.life=.17+r()*.26;p.size=.009+r()*.014
        p.shade=i%4?tint:hot;p.vy=(r()-.32)*speed
      }else if(kind===CHIP){
        p.life=.72+r()*.58;p.size=.028+r()*.058
        p.shade=i%3?tint:ochre;p.vy=1.6+r()*2.8
      }else{
        p.life=.35+r()*.39;p.size=.29+r()*.39
        p.shade=tint;p.vy=.17+r()*.58;p.spin*=.14
      }
    }
  }
  event(e){
    const {x,z,dx=0,dz=0}=e
    if(e.type==='damage'){
      // Style 5 also covers reflected damage. Only the burn tick lacks a direction.
      if(e.b===5&&!dx&&!dz){
        this.emit(x,.84,z,0,0,4,2.6,STREAK,coal)
        return
      }
      const heavy=e.c||e.a>32
      this.emit(x-dx*.29,1,z-dz*.29,dx,dz,heavy?10:5,heavy?8:5,STREAK,heavy?brass:steel)
    }else if(e.type==='parry'||e.type==='block'){
      const perfect=e.type==='parry'
      this.emit(x-dx*.56,1.25,z-dz*.56,-dx,-dz,perfect?29:10,perfect?10:6,STREAK,brass)
    }else if(e.type==='shatter'||e.type==='kill'||e.type==='break'){
      this.emit(x,.72,z,dx,dz,12,3.6,CHIP,slate)
    }else if((e.type==='swing'&&e.c===8)||(e.type==='strike'&&(e.a===3||e.a===6))){
      const forward=e.type==='strike'&&e.a===3?1.33:0
      const u=x+dx*forward,v=z+dz*forward
      this.impulse(u,v,3)
      this.emit(u,.16,v,dx,dz,23,5.8,CHIP,slate)
      this.emit(u,.11,v,dx,dz,18,5.2,DUST,ash)
    }else if(e.type==='burst'&&!e.c&&e.b!==4){ // Mend has no ground impact.
      this.impulse(x,z,1.4)
      this.emit(x,.13,z,0,0,7,3.2,DUST,ash)
    }else if(e.type==='dodge'){
      this.emit(x,.12,z,dx,dz,4,1.9,DUST,slate)
    }
  }
  advance(p,dt){
    // Integrate linear drag over elapsed time. Dust rises while it slows.
    if(p.kind===DUST){
      const decay=Math.exp(-dt*1.8),travel=(1-decay)/1.8
      p.x+=p.vx*travel;p.y+=p.vy*dt;p.z+=p.vz*travel
      p.vx*=decay;p.vz*=decay
      p.angle+=p.spin*dt
      return
    }
    const drag=p.kind===CHIP?.78:2.9,terminal=GRAVITY/drag
    while(dt>0&&p.bounces<2){
      let step=dt,decay=Math.exp(-step*drag),travel=(1-decay)/drag
      const vy=p.vy+terminal
      const hit=p.y+vy*travel-terminal*step<=GROUND
      if(hit){
        // Find first contact, then spend the rest of a slow frame rebounding.
        // The trajectory is concave and starts on or above the floor.
        let lo=0
        for(let i=0;i<8;i++){
          const mid=(lo+step)*.5
          if(p.y+vy*(1-Math.exp(-mid*drag))/drag-terminal*mid>GROUND)lo=mid
          else step=mid
        }
        decay=Math.exp(-step*drag);travel=(1-decay)/drag
      }
      p.x+=p.vx*travel;p.z+=p.vz*travel;p.y+=vy*travel-terminal*step
      p.vx*=decay;p.vz*=decay;p.vy=vy*decay-terminal
      p.angle+=p.spin*step
      if(!hit)break
      p.y=GROUND;p.vx*=.56;p.vz*=.56;p.vy*=-.37;p.spin*=-.46
      if(++p.bounces===2)p.vx=p.vy=p.vz=p.spin=0
      dt-=step
    }
  }
  write(p,width,height,fade){
    const data=this.data.array
    let i=this.offset
    data[i++]=p.x;data[i++]=p.y;data[i++]=p.z
    data[i++]=p.vx;data[i++]=p.vy;data[i++]=p.vz
    data[i++]=width;data[i++]=height;data[i++]=p.angle;data[i++]=p.kind
    data[i++]=p.shade.r;data[i++]=p.shade.g;data[i++]=p.shade.b;data[i++]=fade
    this.offset=i
  }
  update(d,dt,quality=1,motion=true){
    const mesh=this.mesh
    if(!motion){
      mesh.visible=false;mesh.geometry.instanceCount=0
      this.limit=0;this.airCount=0
      return
    }
    if(quality!==0&&quality!==2)quality=1
    this.density=density[quality]
    this.offset=0
    this.time+=dt
    const count=drifting[quality],limit=flying[quality]
    for(let i=this.airCount;i<count;i++)this.drift(this.air[i],true)
    for(let i=this.limit;i<limit;i++)this.debris[i].life=0
    this.limit=limit;this.airCount=count
    for(const e of d.events)this.event(e)
    const t=this.time,mix=1-Math.exp(-dt*1.65)
    const wind=(this.biome===4?.12:.65)*(.75+Math.sin(t*.91)*.43)
    for(let i=0;i<count;i++){
      const p=this.air[i]
      p.age+=dt
      if(p.age>p.life||p.y<.1||p.y>8||Math.abs(p.x)>this.rx+1||Math.abs(p.z)>this.rz+1)this.drift(p,false)
      const gust=Math.sin(p.x*.56+p.z*.38+t*1.36)
      p.angle+=p.spin*dt
      p.vx+=(wind*(1+.71*gust)-p.vx)*mix
      p.vz+=(wind*(.4+Math.cos(p.x*.47+t*1.13))-p.vz)*mix
      p.x+=p.vx*dt;p.z+=p.vz*dt
      p.lift*=1-mix
      p.y+=(p.vy+p.lift+gust*.12)*dt
      const shimmer=.72+.23*Math.sin(p.angle+t*2.1)
      const fade=Math.min(1,p.age*2,(p.life-p.age)*1.5,(p.y-.1)*2,8-p.y)
      const height=p.kind===LEAF?p.size*(.36+.29*Math.sin(p.angle*1.62)):p.size
      this.write(p,p.size,height,Math.max(0,fade)*shimmer)
    }
    for(let i=0;i<this.limit;i++){
      const p=this.debris[i]
      if(p.life<=0)continue
      p.age+=dt
      if(p.age>=p.life){p.life=0;continue}
      this.advance(p,dt)
      const u=p.age/p.life
      if(p.kind===DUST){
        const size=p.size*(.65+u*1.45)
        this.write(p,size,size*.52,.19*(1-u))
      }else if(p.kind===STREAK){
        this.write(p,p.size,p.size,1-u)
      }else{
        this.write(p,p.size,p.size*(.48+.28*Math.sin(p.angle)),Math.min(1,(1-u)*3.2))
      }
    }
    mesh.visible=true;mesh.geometry.instanceCount=this.offset/stride
    this.data.clearUpdateRanges()
    this.data.addUpdateRange(0,this.offset)
    this.data.needsUpdate=true
  }
  dispose(){
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
