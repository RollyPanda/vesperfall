import * as T from 'three'
import {worldPalette} from './world-materials.js'
import {lightingFor,chamberMap} from './light-rig.js'
import {apertureMap,channel,projectAperture,rayVertex,shaftGLSL} from './shafts.js'

export function createSky(){
  const mat=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,depthTest:false,
    uniforms:{
      time:{value:0},sun:{value:new T.Vector3(0,0.27,-1).normalize()},
      horizon:{value:new T.Color()},upper:{value:new T.Color()},water:{value:new T.Color()},fire:{value:new T.Color()},
    },
    vertexShader:`varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;
      uniform float time;
      uniform vec3 horizon,upper,sun,water,fire;
      float hash(vec2 p){
        vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      float noise(vec2 p){
        vec2 a=floor(p); vec2 u=fract(p);u=u*u*(3.-2.*u);
        return mix(mix(hash(a),hash(a+vec2(1.,0.)),u.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),u.x),u.y);
      }
      float clouds(vec2 p){
        float t=.0; float v=.52;
        for(int i=0;i<5;i++){t+=noise(p)*v;p=mat2(1.86,1.17,-1.17,1.86)*p+11.4;v*=.48;}
        return t;
      }
      void main(){
        vec3 d=normalize(dir);
        float up=smoothstep(-.035,.57,d.y);
        float a=clamp(dot(d,sun),.0,1.);
        vec3 col=mix(horizon*.88,upper*.34,up);
        vec2 p=d.xz/(.26+max(.0,d.y))*2.4+vec2(time*.005,time*.002);
        float n=clouds(p);
        float fog=smoothstep(.32,.72,n);
        float glow=pow(a,6.0);
        vec3 m=mix(water*.044,fire*.18,glow*glow);
        // A broken silver lining and a bank of soot drift across the halo.
        // The shadowed gap is outside the ring of the architectural seal.
        float ember=pow(a,35.);
        float lining=smoothstep(.36,.49,n)*(1.-smoothstep(.48,.59,n));
        col=mix(col,col*.17+upper*.08+m*fog,fog*.92);
        col+=lining*(water*.023+ember*fire*.118);
        col+=smoothstep(.45,.59,n)*(1.-smoothstep(.57,.77,n))*glow*m*1.27;
        vec2 st=d.xz/max(.05,.45+d.y)*185.;
        float h=hash(floor(st));
        float star=1.-smoothstep(.02,.185,length(fract(st)-.5));
        col+=vec3(.97,.97,1.4)*smoothstep(.96,.999,h)*star*(1.-fog)*up*(1.7+sin(h*220.+time));
        col+=pow(a,51.)*fire*(.32-.18*fog)+pow(a,11.)*water*.039;
        col=mix(upper*.23,col,smoothstep(-.32,.04,d.y));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const sphere=new T.Mesh(new T.SphereGeometry(160,48,24),mat)
  sphere.renderOrder=-100
  sphere.frustumCulled=false
  return {sphere,update(t,pos){mat.uniforms.time.value=t;sphere.position.copy(pos)},
    biome(i){
      const p=worldPalette(i),u=mat.uniforms
      u.horizon.value.set(p.fog);u.upper.value.set(p.abyss);u.water.value.set(p.magic)
      u.fire.value.set(p.fire).lerp(new T.Color(p.key),0.44)
    },
    dispose(){sphere.geometry.dispose();mat.dispose()}}
}

// A small high dynamic range environment for the facets in the plate armor.
// Three prefilters it once into roughness levels using its PMREM generator.
export function reflectionMap(){
  const W=256,H=128,pixels=new Uint16Array(W*H*4)
  const ray=new T.Vector3(),tint=new T.Color()
  const soft=new T.Vector3(0.5,0.7,-0.5).normalize()
  const rim=new T.Vector3(-0.4,0.2,0.67).normalize()
  const put=T.DataUtils.toHalfFloat
  for(let y=0,i=0;y<H;y++){
    const phi=(y/H-0.5)*Math.PI
    for(let x=0;x<W;x++){
      const a=(x/W-0.5)*Math.PI*2
      ray.set(Math.cos(a)*Math.cos(phi),Math.sin(phi),Math.sin(a)*Math.cos(phi))
      const u=Math.max(0,ray.dot(soft))**32*2.4,v=Math.max(0,ray.dot(rim))**70*3.8
      const z=0.12+0.38*Math.max(0,ray.y)+0.46*Math.max(0,1-Math.abs(ray.y*5))
      const s=ray.y>0.1&&ray.y<0.66&&Math.cos(a*8)>0.64?0.51:0
      tint.setRGB(z*0.65+u*0.53+v+s,z*0.85+u*0.8+v*0.75+s,z*1.4+u+v*0.43+s)
      pixels[i++]=put(tint.r);pixels[i++]=put(tint.g);pixels[i++]=put(tint.b);pixels[i++]=put(1)
    }
  }
  const t=new T.DataTexture(pixels,W,H,T.RGBAFormat,T.HalfFloatType)
  t.mapping=T.EquirectangularReflectionMapping
  t.needsUpdate=true
  return t
}

const vertex=`varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`
const down=`varying vec2 tex;
  uniform vec2 stepUV;
  uniform sampler2D src;
  uniform float extract;
  void main(){
    vec2 d=stepUV*.75;
    vec3 rgb=texture2D(src,tex).rgb*.2;
    rgb+=(texture2D(src,tex+d).rgb+texture2D(src,tex-d).rgb+
      texture2D(src,tex+vec2(-d.x,d.y)).rgb+texture2D(src,tex+vec2(d.x,-d.y)).rgb)*.2;
    float intensity=dot(rgb,vec3(.3,.57,.13));
    gl_FragColor=vec4(min(vec3(8.),rgb)*mix(1.,smoothstep(.59,1.46,intensity),extract),1.);
  }`
// Balanced gathers glow and depth-tested scattering at half resolution. It
// keeps the original scene, filmic mapping,
// damage cues and grain always run at full display resolution.
const illumination=`${shaftGLSL}
  uniform sampler2D blurA,blurB,blurC;
  uniform vec2 px,lightCenter;
  uniform float shaft;
  // Five taps approximate the wider footprint of the radiance pyramid.
  vec3 soft(sampler2D src,vec2 d){
    vec3 c=texture2D(src,tex).rgb*.25;
    c+=(texture2D(src,tex+d).rgb+texture2D(src,tex-d).rgb+
      texture2D(src,tex+vec2(d.x,-d.y)).rgb+texture2D(src,tex-vec2(d.x,-d.y)).rgb)*.1875;
    return c;
  }
  vec3 lighting(){
    vec3 bloom=soft(blurA,px*2.)*.25+soft(blurB,px*5.)*.41+soft(blurC,px*10.)*.63;
    if(shaft>.01){
      vec2 d=(lightCenter-tex)*.033;
      vec3 ray=vec3(0.);
      for(int i=1;i<=12;i++) ray+=texture2D(blurB,tex+d*float(i)).rgb;
      bloom+=ray*(.016*shaft);
    }
    if(volume>0.)bloom+=scattering()*(1./.35);
    return bloom;
  }`
const gather=`varying vec2 tex;
  ${illumination}
  void main(){gl_FragColor=vec4(lighting(),1.);}`
const compose=`varying vec2 tex;
  uniform sampler2D colorTex;
  uniform float time,hit,low,cinematic,exposure;
  uniform vec3 shadowTint,lightTint;
  // Tonal split before ACES keeps the bright range available for fire,
  // reflective metal and attack cues. The DOM interface is never graded.
  vec3 grade(vec3 c){
    float y=dot(c,vec3(.2126,.7152,.0722));
    float mids=smoothstep(.016,.19,y);
    vec3 tint=mix(shadowTint,lightTint,mids);
    float signal=smoothstep(.54,1.85,max(c.r,max(c.g,c.b)));
    vec3 film=mix(vec3(y),c,.89+.15*mids);
    film*=tint*(.94+.10*mids);
    return max(vec3(0.),mix(film,c,signal*.88));
  }
  #ifdef LIGHT_FIELD
    uniform sampler2D glowTex;
    uniform vec2 px;
    // Blend isolated high-contrast pixels at the native scene resolution.
    // Reject coherent edges so the weapon and floor markings stay sharp.
    vec3 subpixel(vec3 c){
      vec3 lx=texture2D(colorTex,tex-vec2(px.x,0.)).rgb;
      vec3 rx=texture2D(colorTex,tex+vec2(px.x,0.)).rgb;
      vec3 ly=texture2D(colorTex,tex-vec2(0.,px.y)).rgb;
      vec3 ry=texture2D(colorTex,tex+vec2(0.,px.y)).rgb;
      vec3 w=vec3(.27,.61,.12),mean=(lx+rx+ly+ry)*.25;
      float delta=abs(dot(c-mean,w)),gradient=abs(dot(lx-rx,w))+abs(dot(ly-ry,w));
      float mixIn=.39*smoothstep(.031,.29,delta/(.14+dot(mean,w)))*delta/(delta+.52*gradient+.0001);
      return mix(c,min(mean,c*1.92+.095),mixIn);
    }
  #else
    ${illumination}
  #endif
  void main(){
    vec3 hdr=texture2D(colorTex,tex).rgb;
    vec2 delta=(tex-.5)*vec2(.91,1.1);
    float vig=dot(delta,delta);
    #ifdef LIGHT_FIELD
      if(cinematic>.5)hdr=subpixel(hdr);
      vec3 bloom=texture2D(glowTex,tex).rgb;
    #else
      vec3 bloom=lighting();
    #endif
    hdr+=bloom*.35;
    if(cinematic>.5)hdr=grade(hdr)*exposure;
    hdr*=1.05-smoothstep(.04,.54,vig)*.42;
    hdr+=vec3(1.5,.029,.007)*max(0.,vig-.035)*(hit*2.7+low*(.58+.18*sin(time*4.)));
    gl_FragColor=vec4(hdr,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+time*.04));
    gl_FragColor.rgb+=vec3((grain-.5)*.007);
  }`

export class Atmosphere{
  constructor(renderer,scene){
    this.r=renderer;this.scene=scene
    this.sky=createSky()
    this.maps=new Map()
    this.masks=new Map()
    this.quiet=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
    this.weatherTime=0
    this.light=new T.DirectionalLight(0xffffff,2.18)
    this.light.position.set(8,16,5)
    this.rim=new T.DirectionalLight(0xd5e6ff,1.04)
    this.rim.position.set(-4,6,-9)
    this.fill=new T.HemisphereLight(0xc2d8ff,0x604d79,1.24)
    this.lantern=new T.PointLight(0xffba79,5.8,5.4,1.75)
    this.flare=new T.PointLight(0x88ffee,0,6,1.6)
    scene.add(this.sky.sphere,this.light,this.rim,this.fill,this.lantern,this.flare)
    this.r.toneMapping=T.ACESFilmicToneMapping;this.r.toneMappingExposure=1.0
    this.r.shadowMap.type=T.PCFSoftShadowMap
    const shadow=this.light.shadow
    shadow.normalBias=.021;shadow.bias=-.00031
    Object.assign(shadow.camera,{left:-23,right:23,top:23,bottom:-23,near:.1,far:49})
    shadow.camera.updateProjectionMatrix()
    this.ext=renderer.extensions.has('EXT_color_buffer_float')
    this.plane=new T.PlaneGeometry(2,2)
    this.blur=new T.ShaderMaterial({uniforms:{src:{value:null},extract:{value:1},stepUV:{value:new T.Vector2()}},
      vertexShader:vertex,fragmentShader:down,depthTest:false,depthWrite:false})
    this.end=new T.ShaderMaterial({defines:{STEPS:12},uniforms:{
      sceneZ:{value:null},lightZ:{value:null},openings:{value:null},sunSpace:{value:this.light.shadow.matrix},
      beamAxis:{value:new T.Vector4()},viewAxes:{value:new T.Matrix3()},slope:{value:new T.Vector2()},
      planes:{value:new T.Vector2()},eye:{value:new T.Vector3()},fromLight:{value:new T.Vector3()},
      shaftTint:{value:new T.Color()},shadowTint:{value:new T.Vector3()},lightTint:{value:new T.Vector3()},
      exposure:{value:1},cinematic:{value:0},drift:{value:0},volume:{value:0},
      colorTex:{value:null},blurA:{value:null},blurB:{value:null},blurC:{value:null},
      lightCenter:{value:new T.Vector2()},px:{value:new T.Vector2()},time:{value:0},hit:{value:0},low:{value:0},shaft:{value:0}},
      vertexShader:rayVertex,fragmentShader:compose,depthTest:false,depthWrite:false})
    const shared=this.end.uniforms
    shared.glowTex={value:null}
    this.gather=new T.ShaderMaterial({uniforms:shared,defines:{STEPS:7},vertexShader:rayVertex,
      fragmentShader:gather,depthTest:false,depthWrite:false})
    this.balanced=new T.ShaderMaterial({uniforms:shared,defines:{LIGHT_FIELD:1},
      vertexShader:vertex,fragmentShader:compose,depthTest:false,depthWrite:false})
    this.mesh=new T.Mesh(this.plane,this.blur)
    this.mesh.frustumCulled=false
    this.cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
    this.sun=new T.Vector3();this.tmp=new T.Vector3()
    this.bloom=[]
  }
  biome(room,options={},root){
    this.room=room
    if(root)projectAperture(root,this.end.uniforms)
    this.relight(options)
  }
  relight(options){
    const room=this.room
    if(!room)return
    const rig=this.rig=lightingFor(room,options.lighting==='classic')
    this.interior=rig.interior
    this.scene.background=new T.Color(rig.fog)
    this.scene.fog=new T.FogExp2(rig.fog,rig.density)
    this.sky.biome(rig.region)
    if(!rig.classic)this.sky.sphere.material.uniforms.horizon.value.set(rig.fog)
    this.light.color.set(rig.key)
    this.light.position.set(...rig.keyAt)
    this.rim.color.set(rig.rim)
    this.rim.position.set(...rig.rimAt)
    this.fill.color.set(rig.sky);this.fill.groundColor.set(rig.ground)
    this.light.intensity=rig.powers[0];this.rim.intensity=rig.powers[1];this.fill.intensity=rig.powers[2]
    if(rig.maze)this.sun.set(0,13.6,-37)
    else if(rig.interior)this.sun.set(0,8.2,-room.rz-2.9)
    else this.sun.set(0,room.boss?10.92:9.61,-room.rz-9.74)
    const u=this.end.uniforms
    u.beamAxis.value.copy(channel(rig,room))
    u.fromLight.value.copy(this.light.position).normalize()
    u.shaftTint.value.set(rig.shaftTint)
    u.shadowTint.value.fromArray(rig.shadows)
    u.lightTint.value.fromArray(rig.lights)
    u.exposure.value=rig.strength
    u.cinematic.value=rig.classic?0:1
    this.environment()
  }
  environment(){
    const rig=this.rig
    if(!rig||!this.hdr){
      this.scene.environment=null
      this.end.uniforms.volume.value=0
      return
    }
    // Reuse the courtyard and crypt when alternating between them. Eviction
    // disposes the texture, including its Three.js prefiltered radiance map.
    let source=this.maps.get(rig.id)
    if(!source)source=rig.classic?reflectionMap():chamberMap(rig)
    this.maps.delete(rig.id)
    this.maps.set(rig.id,source)
    if(this.maps.size>2){
      const oldest=this.maps.keys().next().value
      this.maps.get(oldest).dispose()
      this.maps.delete(oldest)
    }
    this.scene.environment=source
    this.scene.environmentIntensity=rig.reflection
    if(!rig.classic&&!this.masks.has(rig.interior))this.masks.set(rig.interior,apertureMap(rig.interior))
    this.end.uniforms.openings.value=this.masks.get(rig.interior)??null
  }
  size(w,h,quality){
    this.quality=quality
    this.hdr=quality>0&&this.ext
    const shadow=this.light.shadow
    const size=quality===2?2048:1536
    if(shadow.mapSize.x!==size){shadow.map?.dispose();shadow.map=null;shadow.mapSize.set(size,size)}
    this.r.shadowMap.enabled=quality>0
    this.light.castShadow=quality>0
    this.environment()
    if(!this.hdr||quality!==1){
      this.lightField?.dispose();this.lightField=null
      this.end.uniforms.glowTex.value=null
    }
    if(!this.hdr){
      this.main?.dispose();this.main=null
      for(const target of this.bloom)target.dispose()
      this.bloom=[]
      for(const name of ['colorTex','blurA','blurB','blurC','sceneZ','lightZ'])this.end.uniforms[name].value=null
      return
    }
    if(quality===1){
      this.lightField??=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
      this.lightField.setSize(Math.max(1,w>>1),Math.max(1,h>>1))
      this.end.uniforms.glowTex.value=this.lightField.texture
    }
    if(!this.main){
      this.main=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:true,depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)})
      this.bloom=[0,1,2].map(()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}))
    }
    const samples=quality===2?Math.min(4,this.r.capabilities.maxSamples):0
    if(samples!==this.main.samples){this.main.dispose();this.main.samples=samples}
    this.main.setSize(w,h)
    for(const [i,target] of this.bloom.entries())target.setSize(Math.max(1,w>>(i+1)),Math.max(1,h>>(i+1)))
    const u=this.end.uniforms
    u.colorTex.value=this.main.texture;u.sceneZ.value=this.main.depthTexture
    u.blurA.value=this.bloom[0].texture;u.blurB.value=this.bloom[1].texture;u.blurC.value=this.bloom[2].texture
    u.px.value.set(1/w,1/h)
  }
  draw(cam,d,t,pain,dt,options={}){
    const b=d.hero,c=this.end.uniforms
    if((options.lighting==='classic')!==this.rig.classic)this.relight(options)
    const rig=this.rig
    if(options.motion!==false&&!this.quiet?.matches)this.weatherTime=t
    this.sky.update(this.weatherTime,cam.position)
    if(rig.classic)this.lantern.position.set(b.x-.75,b.y+2.7,b.z+1.7)
    else{
      // Keep a warm fill on the camera side of the hero while orbiting.
      const m=cam.matrixWorld.elements
      this.lantern.position.set(b.x-.77*m[0]+1.35*m[8],b.y+2.58,b.z-.77*m[2]+1.35*m[10])
    }
    this.lantern.intensity=rig.lantern+Math.sin(this.weatherTime*4)*.15
    this.r.toneMappingExposure=(options.exposure??1)*(this.hdr?1:rig.strength)
    c.volume.value=this.hdr&&!rig.classic&&options.shafts!==false?(rig.interior?.012:rig.maze?.006:.013):0
    this.flare.intensity=Math.max(0,this.flare.intensity-dt*70)
    const r=this.r
    if(!this.hdr){r.render(this.scene,cam);return}
    const saveAuto=r.info.autoReset
    r.info.autoReset=false;r.info.reset()
    r.setRenderTarget(this.main)
    r.render(this.scene,cam)
    this.mesh.material=this.blur
    const u=this.blur.uniforms
    let from=this.main
    for(const target of this.bloom){
      r.setRenderTarget(target)
      u.src.value=from.texture;u.stepUV.value.set(1/from.width,1/from.height)
      u.extract.value=from===this.main?1:0
      this.blur.uniformsNeedUpdate=true
      r.render(this.mesh,this.cam)
      from=target
    }
    const pt=this.tmp.copy(this.sun).project(cam)
    c.eye.value.copy(cam.position)
    c.viewAxes.value.setFromMatrix4(cam.matrixWorld)
    c.slope.value.set(1/cam.projectionMatrix.elements[0],1/cam.projectionMatrix.elements[5])
    c.planes.value.set(cam.near,cam.far)
    c.lightZ.value=this.light.shadow.map?.texture??null
    if(!c.lightZ.value)c.volume.value=0
    c.drift.value=this.weatherTime*.48
    c.time.value=this.weatherTime;c.hit.value=pain;c.low.value=Math.max(0,1-b.hp/b.max*3)
    c.lightCenter.value.set(.5+.5*pt.x,.5+.5*pt.y)
    c.shaft.value=rig.classic&&pt.z<1?Math.max(0,1-Math.abs(pt.x))*.9:0
    if(this.lightField){
      r.setRenderTarget(this.lightField)
      this.mesh.material=this.gather
      r.render(this.mesh,this.cam)
      this.mesh.material=this.balanced
    }else this.mesh.material=this.end
    r.setRenderTarget(null)
    r.render(this.mesh,this.cam)
    r.info.autoReset=saveAuto
  }
  dispose(){
    this.main?.dispose();for(const b of this.bloom)b.dispose()
    this.sky.dispose();this.light.shadow.dispose();this.plane.dispose();this.blur.dispose();this.end.dispose()
    this.gather.dispose();this.balanced.dispose();this.lightField?.dispose()
    this.scene.environment=null
    for(const map of [...this.maps.values(),...this.masks.values()])map.dispose()
    this.maps.clear();this.masks.clear()
  }
}
