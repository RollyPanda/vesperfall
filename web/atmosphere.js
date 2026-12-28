import * as T from 'three'
import {worldPalette} from './world.js'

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
// Glow and shafts only read the downsampled light pyramid. Balanced
// evaluates them at half width and height. Shading, filmic mapping,
// damage cues and grain always run at full display resolution.
const illumination=`uniform sampler2D blurA,blurB,blurC;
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
    return bloom;
  }`
const gather=`varying vec2 tex;
  ${illumination}
  void main(){gl_FragColor=vec4(lighting(),1.);}`
const compose=`varying vec2 tex;
  uniform sampler2D colorTex;
  uniform float time,hit,low;
  #ifdef LIGHT_FIELD
    uniform sampler2D glowTex;
  #else
    ${illumination}
  #endif
  void main(){
    vec3 hdr=texture2D(colorTex,tex).rgb;
    vec2 delta=(tex-.5)*vec2(.91,1.1);
    float vig=dot(delta,delta);
    #ifdef LIGHT_FIELD
      vec3 bloom=texture2D(glowTex,tex).rgb;
    #else
      vec3 bloom=lighting();
    #endif
    hdr+=bloom*.35;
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
    this.end=new T.ShaderMaterial({uniforms:{colorTex:{value:null},blurA:{value:null},blurB:{value:null},blurC:{value:null},
      lightCenter:{value:new T.Vector2()},px:{value:new T.Vector2()},time:{value:0},hit:{value:0},low:{value:0},shaft:{value:0}},
      vertexShader:vertex,fragmentShader:compose,depthTest:false,depthWrite:false})
    const shared=this.end.uniforms
    shared.glowTex={value:null}
    this.gather=new T.ShaderMaterial({uniforms:shared,vertexShader:vertex,
      fragmentShader:gather,depthTest:false,depthWrite:false})
    this.balanced=new T.ShaderMaterial({uniforms:shared,defines:{LIGHT_FIELD:1},
      vertexShader:vertex,fragmentShader:compose,depthTest:false,depthWrite:false})
    this.mesh=new T.Mesh(this.plane,this.blur)
    this.mesh.frustumCulled=false
    this.cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
    this.sun=new T.Vector3();this.tmp=new T.Vector3()
    this.rays=0;this.bloom=[]
  }
  biome(room){
    const p=worldPalette(room.biome)
    this.scene.background=new T.Color(p.fog)
    this.scene.fog=new T.FogExp2(p.fog,.019)
    this.sky.biome(room.biome)
    this.light.color.set(p.key)
    this.rim.color.set(p.rim)
    this.fill.color.set(p.hemi);this.fill.groundColor.set(p.ground)
    this.interior=!!room.interior
    this.light.intensity=this.interior?1.18:1.84
    this.rim.intensity=this.interior?1.21:1.32
    this.fill.intensity=this.interior?.78:.9
    this.scene.environmentIntensity=this.interior?.14:.23
    if(this.interior){
      this.light.position.set(6,14,-8)
      this.rim.position.set(-5,5,6)
      this.scene.fog.color.set(0x14182b)
      this.scene.fog.density=.021
      this.sun.set(0,8.2,-room.rz-2.9)
    }else{
      this.light.position.set(8,16,5)
      this.rim.position.set(-4,6,-9)
      this.sun.set(0,room.boss?10.92:9.61,-room.rz-9.74)
      if(room.maze){
        this.sky.biome(0)
        this.scene.fog.color.set(0x293247);this.scene.fog.density=.018
        this.sun.set(0,13.6,-37)
        this.light.color.set(0xc6dbff);this.rim.color.set(0x72beff)
        this.fill.color.set(0x9cabd0);this.fill.groundColor.set(0x4c374e)
      }
    }
  }
  size(w,h,quality){
    this.quality=quality
    this.hdr=quality>0&&this.ext
    const shadow=this.light.shadow
    const size=quality===2?2048:1536
    if(shadow.mapSize.x!==size){shadow.map?.dispose();shadow.map=null;shadow.mapSize.set(size,size)}
    this.r.shadowMap.enabled=quality>0
    this.light.castShadow=quality>0
    if(quality>0&&this.ext&&!this.env)this.env=reflectionMap()
    this.scene.environment=quality>0&&this.env?this.env:null
    this.scene.environmentIntensity=this.interior?.14:.23
    if(!this.hdr||quality!==1){
      this.lightField?.dispose();this.lightField=null
      this.end.uniforms.glowTex.value=null
    }
    if(!this.hdr){
      this.main?.dispose();this.main=null
      for(const target of this.bloom)target.dispose()
      this.bloom=[]
      for(const name of ['colorTex','blurA','blurB','blurC'])this.end.uniforms[name].value=null
      return
    }
    if(quality===1){
      this.lightField??=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
      this.lightField.setSize(Math.max(1,w>>1),Math.max(1,h>>1))
      this.end.uniforms.glowTex.value=this.lightField.texture
    }
    if(!this.main){
      this.main=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:true})
      this.bloom=[0,1,2].map(()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}))
    }
    const samples=quality===2?Math.min(4,this.r.capabilities.maxSamples):0
    if(samples!==this.main.samples){this.main.dispose();this.main.samples=samples}
    this.main.setSize(w,h)
    for(const [i,target] of this.bloom.entries())target.setSize(Math.max(1,w>>(i+1)),Math.max(1,h>>(i+1)))
    const u=this.end.uniforms
    u.colorTex.value=this.main.texture
    u.blurA.value=this.bloom[0].texture;u.blurB.value=this.bloom[1].texture;u.blurC.value=this.bloom[2].texture
    u.px.value.set(1/w,1/h)
  }
  draw(cam,d,t,pain,dt){
    const b=d.hero
    this.sky.update(t,cam.position)
    this.lantern.position.set(b.x-.75,b.y+2.7,b.z+1.7)
    this.lantern.intensity=(this.interior?5.9:4.6)+Math.sin(t*4)*.15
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
    const c=this.end.uniforms
    c.time.value=t;c.hit.value=pain;c.low.value=Math.max(0,1-b.hp/b.max*3)
    c.lightCenter.value.set(.5+.5*pt.x,.5+.5*pt.y)
    c.shaft.value=pt.z<1?Math.max(0,1-Math.abs(pt.x))*.9:0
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
    this.env?.dispose()
  }
}
