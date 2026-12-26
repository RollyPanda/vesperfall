import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {cellCenter} from './maze.js'
import {ROUTES} from './descent.js'

const gold=0xc89a50,bright=0xffde82,slate=0x242f47,silver=0xa4b3cf,dark=0x10192d,red=0x781331
const TAU=Math.PI*2
export const tones=[0xe6a75f,0x72ffe3,0xd99dff]
export const toneWords=['Sun','Tide','Dusk']

function prop(key,c){
  const root=new T.Group()
  const solid=[],light=[]
  function add(geo,x,y,z,color,rot=[0,0,0],glow=false){
    const g=geo.index?geo.toNonIndexed():geo
    if(geo.index)geo.dispose()
    g.deleteAttribute('uv')
    g.rotateX(rot[0]);g.rotateZ(rot[2]);g.rotateY(rot[1]);g.translate(x,y,z)
    const tint=new T.Color(color).multiplyScalar(glow?2.8:1)
    const numbers=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<numbers.length;i+=3)tint.toArray(numbers,i)
    g.setAttribute('color',new T.BufferAttribute(numbers,3))
    ;(glow?light:solid).push(g)
  }
  function cyl(y,r,top,h,color,n=10,glow=false){
    add(new T.CylinderGeometry(top,r,h,n),0,y,0,color,[0,0,0],glow)
  }
  function gem(y,r,h,color,glow=true,x=0,z=0){
    add(new T.OctahedronGeometry(r).scale(1,h,1),x,y,z,color,[0,Math.PI/4,0],glow)
  }
  function box(x,y,z,w,h,d,color,rz=0,glow=false){
    add(new T.BoxGeometry(w,h,d),x,y,z,color,[0,0,rz],glow)
  }
  function ring(y,r,s,color,ry=0,rz=0,glow=false){
    add(new T.TorusGeometry(r,s,5,28),0,y,0,color,[0,ry,rz],glow)
  }
  if(key==='urn'){
    cyl(.11,.31,.39,.22,slate);cyl(.38,.36,.45,.36,red);cyl(.74,.45,.25,.38,dark)
    cyl(.56,.46,.46,.052,gold);cyl(.18,.39,.39,.065,gold);cyl(.96,.3,.29,.1,gold)
    cyl(1,.25,.14,.11,c,10,true)
    for(let i=0;i<6;i++)gem(.58,.078,2.45,c,true,.44*Math.cos(i*TAU/6),.44*Math.sin(i*TAU/6))
  }else if(key==='chest'){
    box(0,.49,0,1.57,.78,.94,slate);box(0,.49,.474,1.44,.5,.038,red)
    add(new T.CylinderGeometry(.478,.478,1.57,12),0,.91,0,dark,[0,0,Math.PI*.5])
    for(const x of [-.68,-.49,.49,.68]){
      box(x,.52,0,.084,.86,1.,gold)
      add(new T.CylinderGeometry(.505,.505,.095,12),x,.91,0,gold,[0,0,Math.PI*.5])
    }
    box(0,.89,0,1.65,.065,1.03,c,0,true);box(0,.15,0,1.62,.105,1.014,gold)
    for(const x of [-.7,.7])for(const z of [-.42,.42])box(x,.09,z,.17,.18,.17,gold)
    box(0,.76,.564,.45,.45,.18,bright,Math.PI/4)
    box(0,.76,.67,.33,.33,.05,slate,Math.PI/4)
    gem(.76,.18,1.35,c,true,0,.72)
  }else{
    const beacon=key==='beacon',smith=key==='smith'
    cyl(.11,.78,.69,.22,dark,8);cyl(.25,.69,.69,.073,gold,8)
    cyl(.37,.58,.41,.24,slate,8);cyl(.73,.41,.34,.6,slate,8);cyl(.56,.47,.47,.072,gold,8)
    cyl(1.08,.34,.57,.28,dark,8);cyl(1.22,.61,.61,.091,gold,8)
    cyl(1.29,.53,.49,.044,c,8,true)
    if(smith){
      box(0,1.67,.06,.89,.28,.32,slate);box(0,1.47,0,.22,.34,.32,dark)
      box(0,1.84,0,1.01,.071,.4,silver)
      box(.08,2.08,0,.16,.83,.16,gold,-.77);box(-.22,1.97,0,.5,.23,.25,silver,-.77)
    }else{
      for(const s of [-1,1]){
        box(s*.51,1.42,0,.089,.81,.11,gold,-s*.42)
        gem(1.82,.089,2,gold,false,s*.668)
      }
      ring(2,.57,.034,gold)
      if(beacon){ring(2,.8,.045,bright,1.12);ring(2,.8,.045,gold,-1.12)}
      gem(2,.29,1.72,c)
      if(key==='tone'){
        for(let i=0;i<=tones.indexOf(c);i++)gem(.86,.073,1.55,c,true,(i-tones.indexOf(c)/2)*.19,.41)
      }
    }
  }
  for(const [parts,lit] of [[solid,false],[light,true]]){
    if(!parts.length)continue
    const merged=mergeGeometries(parts)
    for(const g of parts)g.dispose()
    const mat=lit?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:.55})
    const mesh=new T.Mesh(merged,mat)
    mesh.castShadow=!lit;mesh.receiveShadow=!lit
    root.add(mesh)
  }
  return root
}
function portal(c){
  const shader=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{tint:{value:new T.Color(c)},time:{value:0}},
    vertexShader:`varying vec2 coord;void main(){
      coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`uniform vec3 tint;uniform float time;varying vec2 coord;
      void main(){
        vec2 p=coord*2.-1.;
        float h=length(vec2(p.x*1.01,max(0.,p.y-.04)*1.07));
        float offset=.08*sin(p.y*4.-time*1.4)+.032*sin(9.*p.y+time*.8+7.*p.x);
        float drip=sin(32.*(p.x+offset)+p.y*1.3);
        float veil=pow(.5+.5*sin(24.*(p.x-offset)+2.*drip-time*.8),4.);
        float thread=pow(.5+.5*sin(105.*h-3.*p.y+drip+time*1.2),16.);
        float pulse=1.1+.22*sin(4.*p.y-time*2.+drip*.4);
        float rim=pow(max(0.,h),5.);
        float flick=sin(p.y*5.-time+sin(p.x*4.+time*.74)*2.);
        float power=(1.-smoothstep(.89,1.,h))*(.105+.039*flick+.033*drip+.13*veil+
          .079*thread+1.08*rim)*pulse;
        power+=pow(max(0.,1.-abs(p.y+1.)),4.)*.91;
        gl_FragColor=vec4(mix(tint*1.56,vec3(2.),rim*.35),max(0.,power));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const m=new T.Mesh(new T.PlaneGeometry(3.7,7.5),shader)
  m.position.y=3.65
  return m
}
export function disposeObject(o){
  o.removeFromParent()
  o.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
}

export class Relics3D{
  constructor(parent,room){
    this.root=new T.Group();parent.add(this.root)
    this.room=room;this.foes=new Map();this.specials=[];this.portals=[]
    if(room.maze){
      this.arch=portal(0x5fffee)
      this.arch.position.z=-24.25;this.root.add(this.arch)
    }
    for(const gate of room.gates){
      const m=portal(ROUTES[gate.type].color)
      m.position.x=gate.x;m.position.z=gate.z-.32;m.visible=false
      this.portals.push(m);this.root.add(m)
    }
  }
  place(kind,pos,c){
    const m=prop(kind,c)
    m.position.set(pos.x,0,pos.z);this.root.add(m);this.specials.push(m)
    return m
  }
  update(d,t,stage,effects,eye){
    for(const f of d.foes){
      if(f.kind!=='urn'&&f.kind!=='beacon')continue
      let m=this.foes.get(f.id)
      if(!m){
        m=prop(f.kind,f.kind==='urn'?0xff7621:0xd069ff)
        this.foes.set(f.id,m);this.root.add(m)
      }
      m.visible=f.hp>0
      if(m.visible){
        m.position.set(f.x,0,f.z);m.rotation.y=t*(f.kind==='beacon'?1.4:.3)
        if(f.kind==='beacon')effects.stamp(f.x,f.z,1.5,0xef83ff,3,.81)
      }
    }
    if(stage.name!==this.current){
      this.current=stage.name
      for(const m of this.specials)disposeObject(m)
      this.specials.length=0
      if(this.room.maze){
        this.room.seals.forEach((id,i)=>this.place('tone',cellCenter(id),tones[i]))
        this.place('chest',cellCenter(this.room.secret),0xffbd36)
      }
      if(stage.name==='puzzle')this.room.tones.forEach((p,i)=>this.place('tone',p,tones[i]))
      if(stage.name==='loot')this.place('chest',stage.loot,0xffc455)
      if(stage.name==='trader')this.place('smith',{x:0,z:1},0xffc455)
    }
    for(const [i,m] of this.specials.entries()){
      const {x,z}=m.position
      const tone=stage.name==='puzzle'||this.room.maze&&i<3
      const active=this.room.maze?stage.excursion.seals.includes(i):tone&&(stage.played||[]).includes(i)
      if(this.room.maze&&i===3&&stage.excursion.cache){m.visible=false;continue}
      // A shrine can sit between the camera and a moving fighter. Sink it
      // into the dais in that case, leaving its luminous floor rune visible.
      if(tone&&eye){
        const h=d.hero,dx=eye.x-h.x,dz=eye.z-h.z
        const u=Math.max(0,Math.min(1,((x-h.x)*dx+(z-h.z)*dz)/(dx*dx+dz*dz+.001)))
        const clearance=Math.hypot(x-h.x-dx*u,z-h.z-dz*u)
        const a=T.MathUtils.smoothstep(clearance,1,2.35)
        m.position.y=-2.53*(1-a)
      }
      const c=tone?tones[i]:0xffcc55
      effects.stamp(x,z,1.38,c,3,active?1.4:.64)
      if(!tone)m.rotation.y=Math.atan2(d.hero.x-x,d.hero.z-z)
      if(tone&&m.children[1])m.children[1].material.color.setScalar(active?3.3:1.)
      const a=t*2+i
      if(m.position.y>-.5)effects.sparks.add(x+Math.sin(a)*.83,1,z+Math.cos(a)*.83,c,.2,.93,0,1.4,0)
    }
    if(this.arch){
      this.arch.visible=stage.excursion.seals.length===3
      this.arch.material.uniforms.time.value=t
      effects.stamp(0,-22.5,1.75,this.arch.visible?0x6cfff4:0xc39bff,3,.92)
    }
    for(const [i,m] of this.portals.entries()){
      m.visible=stage.name==='gates'
      if(!m.visible)continue
      m.material.uniforms.time.value=t
      const gate=this.room.gates[i],c=ROUTES[gate.type].color
      effects.stamp(gate.x,gate.z+1.4,1.92,c,3,.89)
      effects.sparks.add(gate.x+Math.random()*3-1.5,Math.random()*4,gate.z+.5,c,.32,.86,0,1.93,0)
    }
  }
  dispose(){disposeObject(this.root);this.foes.clear()}
}
