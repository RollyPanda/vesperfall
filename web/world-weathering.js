// One planar mask per chamber. Bake scratches, ash, old iron stains and
// contact shadows in world space so marks split at the real paving joints.
// Packing the four masks avoids both overlapping decal meshes and draw calls.
import * as THREE from 'three'
import {TAU,random,clamp} from './world-masonry.js'

const rust=0,cut=1,lip=2,dust=3
export function patina(room,sites=[]){
  const {rx,rz,seed,high}=room
  const extent=2*(Math.max(rx,rz)+3)
  const n=high?768:512
  const texels=n/extent
  const data=new Uint8Array(n*n*4)
  const rng=random((seed|0)^0x16edca3)
  // Independent surface grain keeps the layout deterministic across detail
  // levels, even when the sample count inside a brush changes.
  const noise=random((seed|0)^0xb2326fa)
  function stamp(channel,x,z,a,r,s,strength,edge=1,roughness=.23){
    const u=n*.5+x*texels,v=n*.5+z*texels
    const c=Math.cos(a),t=Math.sin(a)
    const w=Math.max(.85,r*texels),h=Math.max(.85,s*texels)
    const dx=Math.abs(w*c)+Math.abs(h*t),dy=Math.abs(w*t)+Math.abs(h*c)
    const l=Math.max(0,Math.floor(u-dx)),b=Math.max(0,Math.floor(v-dy))
    const R=Math.min(n,Math.ceil(u+dx)),T=Math.min(n,Math.ceil(v+dy))
    for(let j=b;j<T;j++){
      const q=j+.5-v
      for(let i=l;i<R;i++){
        const p=i+.5-u
        const A=(p*c+q*t)/w,B=(q*c-p*t)/h
        const falloff=1-A*A-B*B
        if(falloff<=0)continue
        const value=strength*clamp(falloff*edge+noise(-1,1)*roughness)
        const k=(j*n+i)*4+channel
        if(value*255>data[k])data[k]=clamp(value)*255
      }
    }
  }
  function smear(x,z,a,r){
    const c=Math.cos(a),s=Math.sin(a)
    const mark=(u,v,w,h,k)=>{
      const X=x+r*(u*c-v*s),Z=z+r*(v*c+u*s)
      stamp(rust,X,Z,a+rng(-.12,.12),w*r,h*r,k,1.98,.61)
    }
    stamp(dust,x,z,a,r*1.57,r*.85,.47,1.12,.29)
    for(let j=0;j<10;j++){
      const u=rng(-.31,.49),v=rng(-.254,.254)
      mark(u,v,rng(.25,.77),rng(.061,.274),rng(.58,1))
    }
    // Broken scrape lines and flecks extending away from the point of impact.
    for(let j=0;j<9;j++){
      mark(rng(.33,1.63),rng(-.24,.24),rng(.23,.8),rng(.022,.073),rng(.21,.86))
    }
    for(let j=0;j<39;j++){
      const d=rng(.47,1.81),u=d*Math.cos(j*2.4),v=.56*d*Math.sin(j*2.4)
      const rad=rng(.016,.073)
      mark(u,v,rad*rng(.77,2.12),rad,rng(.36,.88))
    }
  }
  function gouge(x,z,angle,length,width){
    const c=Math.cos(angle),s=Math.sin(angle)
    stamp(cut,x,z,angle,length,width,1,1.23,.21)
    stamp(lip,x-s*width*1.14,z+c*width*1.14,angle,length*.82,width*.72,.74)
    for(let j=0;j<6;j++){
      const u=rng(-length,length),v=rng(-2*width,2*width)
      stamp(cut,x+c*u-s*v,z+s*u+c*v,angle,rng(.06,.21),width*.56,rng(.27,.69))
    }
  }
  for(const {x,z,yaw,kind} of sites){
    smear(x,z,-yaw+.46,rng(.62,.99))
    const shield=kind==='shield'
    stamp(dust,x,z,-yaw,shield?.71:.32,shield?.91:1.1,.97,2,.05)
    if(shield)stamp(dust,x,z,-yaw,.84,1.12,.55,1.29,.18)
  }
  // Broken paths of soot along the edges with occasional marks across the
  // central dais. Never encode complete circles that could mimic a hazard.
  const count=Math.ceil(rx*rz*.28)
  for(let i=0;i<count;i++){
    let x=rng(-rx,rx),z=rng(-rz,rz)
    if(i%3===0)x=Math.sign(x)*(rx-rng(.6,2.3))
    if(i%3===1)z=Math.sign(z)*(rz-rng(.6,2.3))
    const a=rng(0,TAU)
    stamp(dust,x,z,a,rng(.6,2.4),rng(.47,1.26),rng(.29,.75),1,.38)
    if(i%6===0)smear(x,z,a,rng(.41,1.12))
    if(i%4===1){
      gouge(x,z,a,rng(.52,1.77),rng(.028,.065))
      if(rng()<.55)gouge(x+.12,z-.31,a+.14,rng(.27,1.23),.044)
    }
  }
  return {data,n,extent}
}

export function weatherFloor(g,material,sites){
  const {data,n,extent}=patina(g,sites)
  const map=new THREE.DataTexture(data,n,n)
  map.name='Burial ground / weathering'
  map.generateMipmaps=true
  map.minFilter=THREE.LinearMipmapLinearFilter
  map.magFilter=THREE.LinearFilter
  map.anisotropy=2
  map.needsUpdate=true
  const create=material.onBeforeCompile,key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+'Weather'
  material.onBeforeCompile=shader=>{
    create(shader)
    shader.uniforms.weathering={value:map}
    shader.uniforms.pavingWidth={value:extent}
    shader.vertexShader='varying vec2 pavingUV;uniform float pavingWidth;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\npavingUV=position.xz/pavingWidth+.5;')
    shader.fragmentShader='uniform sampler2D weathering;varying vec2 pavingUV;\n'+shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
      vec4 scars=texture2D(weathering,pavingUV);
      float patina=scars.r*smoothstep(.21,.88,Rock.r*.68+Rock.a*.32);
      diffuseColor.rgb*=1.-.71*scars.a;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.091,.009,.006)*(.41+.57*Rock.a),patina);
      diffuseColor.rgb*=1.-.84*scars.g;
      diffuseColor.rgb+=vec3(.062,.065,.068)*scars.b;
      roughnessFactor=clamp(roughnessFactor+.16*scars.a-.21*scars.b-.28*patina,.21,.96);`)
  }
  material.addEventListener('dispose',()=>map.dispose())
  return map
}
