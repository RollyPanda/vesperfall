import * as THREE from 'three'
import {clamp, lerp, random, mul, color, mix, plus} from './world-masonry.js'

// Authored palette in display color. Convert exactly once for vertex arithmetic.
const palettes = [
  // Vesper cloister
  {fog:'#43578c',key:'#ffe0ba',hemi:'#c2d8ff',ground:'#604d79',rim:'#75c6ff',magic:'#5af7e5',fire:'#ff842d',
   stone:'#575d7a',dark:'#24283d',roof:'#111a30',trim:'#9392a0',brass:'#d5a262',soil:'#333a56',
   cloth:'#961b33',leaf:'#a81538',bud:'#ff653d',bark:'#36203a',grass:'#aa8158',haze:'#607dd2',abyss:'#152242'},
  // Verdigris water garden
  {fog:'#346f76',key:'#fff1af',hemi:'#b2f1ec',ground:'#566774',rim:'#86ecd9',magic:'#7dffcf',fire:'#ffbd4c',
   stone:'#416163',dark:'#21383f',roof:'#153334',trim:'#a8baa0',brass:'#d6b66d',soil:'#284647',
   cloth:'#095e5e',leaf:'#328e5b',bud:'#b6e15d',bark:'#23433b',grass:'#6eac53',haze:'#64c3b8',abyss:'#142d39'},
  // Obsidian forge
  {fog:'#7c3d4d',key:'#ffa96f',hemi:'#c6b7f4',ground:'#ab4d52',rim:'#ff754d',magic:'#ffcc64',fire:'#ff5920',
   stone:'#4e4053',dark:'#241f30',roof:'#241c29',trim:'#95767b',brass:'#c27e47',soil:'#353144',
   cloth:'#70182c',leaf:'#be2525',bud:'#ff7022',bark:'#362031',grass:'#a34632',haze:'#b95859',abyss:'#411b36'},
  // Astral sanctuary
  {fog:'#5f4f94',key:'#c3e9ff',hemi:'#b8b6ff',ground:'#68547d',rim:'#f39aef',magic:'#66ecff',fire:'#f8a2ed',
   stone:'#645d8d',dark:'#292343',roof:'#373954',trim:'#bdc5d1',brass:'#efd6a4',soil:'#463f69',
   cloth:'#482b73',leaf:'#916bd6',bud:'#ff92c2',bark:'#433068',grass:'#9484d4',haze:'#9687e6',abyss:'#2f2151'}
]
export const worldPalette = b => palettes[b] || palettes[0]
export function linearPalette(b){
  return Object.fromEntries(Object.entries(worldPalette(b)).map(([k,c])=>[k,color(c)]))
}

// Wrap a lattice at every octave so there is no seam on repeated samples.
// Two textures carry changing roughness and albedo, a tangent normal and
// structure for water/cloud/crystal animation. The byte arrays are CPU cached.
let mineralPixels
function minerals(){
  if(mineralPixels)return mineralPixels
  const N=512, len=N*N, rng=random(39280)
  const h=new Float32Array(len), delta=new Float32Array(len), detail=new Float32Array(len)
  const smooth=t=>t*t*(3-2*t)
  for(let f=4;f<=256;f*=2){
    const values=Float32Array.from({length:f*f},()=>rng(-.5,.5)), a=Math.pow(4/f,.63)
    for(let y=0,i=0;y<N;y++){
      const v=y*f/N, left=Math.floor(v)*f,right=(left+f)%(f*f), ty=smooth(v%1)
      for(let x=0;x<N;x++,i++){
        const u=x*f/N,k=Math.floor(u),l=(k+1)%f,tx=smooth(u%1)
        const n=lerp(lerp(values[left+k],values[left+l],tx),lerp(values[right+k],values[right+l],tx),ty)
        h[i]+=n*a
        if(f>16)detail[i]+=a*n
        if(f<=32)delta[i]+=a*n
      }
    }
  }
  const normal=new Uint8Array(len*4), rock=new Uint8Array(len*4)
  for(let i=0,j=0;i<len;i++,j+=4){
    const d=detail[i], value=h[i], salt=rng(-1,1)
    const vein=clamp(1-Math.abs(value+.1)*42)*clamp(.15+d*5)
    const stain=clamp(.25+value*.6)
    const pit=clamp(-d*8-.8)
    const shade=.86+.18*d+.094*value+.05*salt+.19*vein-.29*pit
    rock[j]=clamp(shade-.04*stain)*255
    rock[j+1]=clamp(shade)*255
    rock[j+2]=clamp(shade+.04*stain)*255
    rock[j+3]=clamp(.46+value*1.7+d)*255
    const dx=(h[i%N?i-1:i+N-1]-h[(i+1)%N?i+1:i-N+1])*5+salt*.04
    const dy=(h[(i+len-N)%len]-h[(i+N)%len])*5+salt*.04
    const mz=1/Math.sqrt(dx*dx+dy*dy+1)
    normal[j]=128+127*dx*mz; normal[j+1]=128+127*dy*mz
    normal[j+2]=128+127*mz; normal[j+3]=clamp(delta[i]*1.1+.5)*255
  }
  mineralPixels={rock,normal,size:N}
  return mineralPixels
}
function tileTexture(data,size){
  const t=new THREE.DataTexture(data,size,size,THREE.RGBAFormat)
  t.generateMipmaps=true;t.minFilter=THREE.LinearMipMapLinearFilter
  t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=THREE.RepeatWrapping
  t.anisotropy=2;t.needsUpdate=true
  return t
}
function halo(){
  const size=128,px=new Uint8Array(4*size*size)
  for(let i=0;i<size*size;i++){
    let r=Math.hypot(i%size+.5-size/2, (i/size|0)+.5-size/2)/(size*.5)
    const falloff=clamp(1-r)
    px.set([255,255,255,clamp(.79*falloff**3+.37*falloff**15)*255],4*i)
  }
  const t=new THREE.DataTexture(px,size,size)
  t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true
  return t
}
let fabricPixels
// Baked masks on a shared banner prevent embroidery from sliding off cloth
// when gusts deform vertices. Channels hold gold, enamel and thread shade.
function brocade(){
  const width=128,height=512
  const pixels=fabricPixels||new Uint8Array(width*height*4)
  const lines=[],stones=[]
  const line=(x,y,u,v,w=.012,arr=lines)=>arr.push([x,y,u-x,v-y,w,(x-u)**2+(y-v)**2])
  function gem(x,y,r,h,w,arr){
    line(x-r,y,x,y-h,w,arr);line(x,y-h,x+r,y,w,arr)
    line(x+r,y,x,y+h,w,arr);line(x,y+h,x-r,y,w,arr)
  }
  for(const s of [-1,1]){
    line(s*.442,0,s*.442,4,.015)
    line(s*.391,0,s*.391,4,.007)
    for(let j=0;j<8;j++){
      gem(s*.427,j*.512+.12,.047,.081,.01)
    }
    line(-.46,3.43,.46,3.43,.014)
    line(-.46,3.49,.46,3.49,.006)
    line(-.46,.23,.46,.23,.013)
    line(-.46,.3,.46,.3,.006)
    line(s*.06,1.25,s*.153,1.79,.011)
    line(s*.153,1.79,0,2.69,.011)
    line(s*.06,1.45,0,2.48,.019)
    line(s*.14,1.12,s*.31,.54,.009)
    line(s*.31,.54,0,.82,.009)
    gem(s*.31,.54,.023,.067,.01)
    line(s*.39,3.51,0,3.83,.012)
    line(s*.39,3.61,0,3.91,.011)
  }
  for(let j=0;j<12;j++){
    const a=j*Math.PI/6, x=Math.sin(a),y=Math.cos(a),r=j%3===0?.342:j%2===0?.26:.216
    line(x*.117-y*.034,y*.117+1.22+x*.034,x*r,1.22+y*r,.011)
    line(x*.117+y*.034,y*.117+1.22-x*.034,x*r,1.22+y*r,.011)
  }
  gem(0,1.22,.062,.116,.024,stones)
  gem(0,2.81,.061,.156,.015)
  gem(0,3.07,.041,.081,.01)
  gem(0,3.22,.023,.041,.01)
  if(!fabricPixels){
    // Rasterize short strokes in their bounding boxes, then generate mipmaps.
    for(const [channel,list] of [lines,stones].entries()){
      for(const [u,v,dx,dy,w,l] of list){
        const startX=Math.max(0,Math.floor((Math.min(u,u+dx)-w+.5)*width))
        const endX=Math.min(width,Math.ceil((Math.max(u,u+dx)+w+.5)*width))
        const startY=Math.max(0,Math.floor((Math.min(v,v+dy)-w)*height*.25))
        const endY=Math.min(height,Math.ceil((Math.max(v,v+dy)+w)*height*.25))
        for(let j=startY;j<endY;j++)for(let k=startX;k<endX;k++){
          const x=(k+.5)/width-.5-u,y=(j+.5)/height*4-v
          const t=clamp((x*dx+y*dy)/l)
          if((x-t*dx)**2+(y-t*dy)**2<w*w)pixels[(j*width+k)*4+channel]=255
        }
      }
    }
    for(let j=0,i=0;j<height;j++)for(let k=0;k<width;k++,i+=4){
      const grain=1-.085*((j^k)&1)-.06*Math.sin(k*.53+j*.056)
      pixels[i+2]=255*clamp(grain)
      pixels[i+3]=255
    }
  }
  fabricPixels=pixels
  const t=new THREE.DataTexture(pixels,width,height)
  t.generateMipmaps=true;t.minFilter=THREE.LinearMipMapLinearFilter;t.magFilter=THREE.LinearFilter
  t.needsUpdate=true
  return t
}

export function paletteMaterials(p,biome,high){
  const {rock,normal,size}=minerals()
  const map=tileTexture(rock,size),relief=tileTexture(normal,size),corona=halo()
  const clock={value:0},cloth=brocade()
  // Mapped rock. Alpha carries mineral patches, not transparency. On the
  // polished floor use world reflection direction to pick a broad sky lobe
  // and a darker band for the repeating arches above the horizon.
  const stone=(floor)=>{
    const wet=biome===1&&floor
    const material=new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:floor?.64:.93,metalness:floor?.18:.04})
    if(high){
      material.normalMap=relief
      const amt=floor?.42:.73
      material.normalScale.set(amt,amt)
    }
    material.onBeforeCompile=program=>{
      const u=program.uniforms
      u.worldTime=clock
      u.highSky={value:new THREE.Color(...p.hemi)}
      u.lowSky={value:new THREE.Color(...p.haze)}
      program.fragmentShader='uniform float worldTime;\nuniform vec3 highSky;\nuniform vec3 lowSky;\n'+program.fragmentShader.replace(
        '#include <map_fragment>',
        'vec4 Rock = texture2D(map,vMapUv); diffuseColor.rgb *= Rock.rgb;'
      ).replace('#include <roughnessmap_fragment>',floor?
        'float roughnessFactor = mix('+(wet?'0.21,0.63':'0.37,0.87')+', Rock.a);':
        'float roughnessFactor = 0.68 + 0.3 * Rock.a;'
      )
      if(!floor)return
      if(wet&&high)program.fragmentShader=program.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec2 rip = texture2D(map,vMapUv.yx * 1.4 + worldTime * vec2(.04,.018)).aa;
        rip.y = texture2D(map,vMapUv * .92 + worldTime * vec2(-.045,.016)).a;
        normal=normalize(normal+(viewMatrix*vec4(rip.x-.5,0.,rip.y-.5,0.)).xyz*.09*(1.-Rock.a));
        diffuseColor.rgb += vec3(.015,.052,.04) * pow(clamp(1.-abs(rip.x-rip.y)*3.,0.,1.),4.);`
      )
      program.fragmentShader=program.fragmentShader.replace(
        '#include <opaque_fragment>',
        `vec3 sight=normalize(vViewPosition);
        vec3 reflected=inverseTransformDirection(reflect(-sight,normal),viewMatrix);
        float edge=pow(1.-clamp(dot(sight,normal),0.,1.),4.);
        vec3 glow=mix(lowSky,highSky,clamp(reflected.y+.2,0.,1.));
        glow*=smoothstep(-.04,.36,reflected.y-.07*sin(12.*reflected.x));
        float skyLobe=pow(max(dot(normalize(vec3(.3,.48,-1.)),reflected),0.),35.);
        outgoingLight+=(glow*(edge*.33+.04)+highSky*skyLobe*.23)*
          pow(1.-Rock.a*.8,2.)*${wet?'1.28':'0.54'};
        #include <opaque_fragment>`
      )
    }
    material.customProgramCacheKey=()=>floor?'VesperRockFloor'+(wet?'Wet':''):'VesperWall'
    return material
  }
  const makeBasic=(side=THREE.FrontSide,options={})=>new THREE.MeshBasicMaterial({vertexColors:true,side,...options})
  const animate=(mat,key,code)=>{
    mat.onBeforeCompile=program=>{
      program.uniforms.worldTime=clock
      program.vertexShader='uniform float worldTime;\n'+program.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\n${code}`)
    }
    mat.customProgramCacheKey=()=>key
    return mat
  }
  const materials={
    floor:stone(true),stone:stone(false),
    bronze:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.41,metalness:.53,emissive:0x351f0c,emissiveIntensity:.34,side:THREE.DoubleSide}),
    // Vertex lighting is precomputed for the distant skyline and fine trim.
    horizon:makeBasic(THREE.DoubleSide),far:makeBasic(THREE.DoubleSide,{fog:false}),
    trim:makeBasic(THREE.DoubleSide),light:makeBasic(THREE.DoubleSide),
    foliage:animate(makeBasic(THREE.DoubleSide),'VesperBoughs',`
      float gust=sin(position.x*.47 + position.z*.29 + worldTime*1.5);
      transformed.x+=uv.y*(.095*gust+.03*sin(4.*worldTime+position.y));
      transformed.y+=uv.y*.036*sin(position.x+worldTime*2.5);`),
    banner:animate(makeBasic(THREE.DoubleSide,{map:cloth}),'VesperBanners',`
      float wave=worldTime*2.6+position.x*2.4+position.y*.75;
      transformed.z+=uv.y*(.16*sin(wave)+.03*sin(wave*3.));
      transformed.x+=uv.y*.10*cos(wave+.5);`),
    flame:animate(makeBasic(THREE.DoubleSide,{map,transparent:true,depthWrite:false}),'VesperFlame',`
      if(uv.y > 1.01){
        float spark=fract(uv.x+worldTime*(.53+.18*sin(uv.x*11.)));
        vMapUv.y=2.+spark;
        transformed.y+=spark*2.33;
        transformed.x+=spark*(.47*sin(spark*3.43+uv.x*20.)+.21);
        transformed.z+=spark*.31*cos(spark*5.+uv.x*16.);
      }else{
        float gust=sin(worldTime*4.+position.z*.67+position.x*.51);
        transformed.x+=uv.y*uv.y*(.15*gust+.054*cos(worldTime*9.3));
        transformed.z+=uv.y*.111*cos(worldTime*7.6+position.x*.58);
        transformed.y+=uv.y*uv.y*.174*gust;
      }`),
    halo:makeBasic(THREE.DoubleSide,{map:corona,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,fog:false}),
    mist:makeBasic(THREE.DoubleSide,{map,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})
  }
  const tongues=materials.flame.onBeforeCompile
  materials.flame.onBeforeCompile=program=>{
    tongues(program)
    program.fragmentShader='uniform float worldTime;\n'+program.fragmentShader
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>',`#include <color_fragment>
        if (vMapUv.y>1.01){
          diffuseColor.a=1.-smoothstep(.43,1.,vMapUv.y-2.);
          diffuseColor.rgb*=3.;
        }else{
          vec2 uv=vMapUv;
          float fireRise=worldTime*.57;
          float curl=texture2D(map,uv*vec2(.66,.39)+vec2(.029*worldTime,-fireRise)).a-.5;
          float wisps=texture2D(map,uv*vec2(1.54,.86)+vec2(-.031*worldTime,-fireRise*1.39)).a-.5;
          float drift=(uv.y*.34+.036)*(curl+.47*wisps);
          float across=abs(uv.x-.5+drift)*2.;
          float heart=1.-uv.y-pow(across,1.38)+(.161+.59*uv.y)*curl+.172*wisps;
          float fade=(1.-smoothstep(.69,.99,uv.y))*(1.-smoothstep(.84,1.,abs(uv.x-.5)*2.));
          diffuseColor.a=smoothstep(.092,.29,heart)*fade*.93;
          diffuseColor.rgb=mix(diffuseColor.rgb*1.45,vec3(3.1,1.71,.44),smoothstep(.18,.92,heart));
        }`)
  }
  materials.mist.customProgramCacheKey=()=>'VesperCascades'
  materials.mist.onBeforeCompile=program=>{
    program.uniforms.worldTime=clock
    program.fragmentShader='uniform float worldTime;\n'+program.fragmentShader
      .replace('#include <map_fragment>',`
        vec2 streamUv=vMapUv;
        float stream=texture2D(map,streamUv*vec2(1.32,.65)-vec2(0.,worldTime*.193)).a;
        float veil=texture2D(map,streamUv*.31+vec2(.01,-worldTime*.31)).a;
        diffuseColor.a=(.22+.54*stream+.14*veil)*(1.-smoothstep(1.,3.,streamUv.y));`)
  }
  for(const mat of [materials.halo,materials.mist,materials.flame])mat.forceSinglePass=true
  const drape=materials.banner.onBeforeCompile
  materials.banner.onBeforeCompile=program=>{
    drape(program)
    program.uniforms.stitch={value:new THREE.Color(...p.brass)}
    program.uniforms.enamel={value:new THREE.Color(...p.magic)}
    program.fragmentShader='uniform vec3 stitch; uniform vec3 enamel;\n'+program.fragmentShader
      .replace('#include <map_fragment>', 'vec4 cloth=texture2D(map,vMapUv);')
      .replace('#include <color_fragment>',`#include <color_fragment>
      float fold=.88+.17*sin(vMapUv.x*11. + vMapUv.y*3.);
      diffuseColor.rgb=mix(diffuseColor.rgb,stitch*fold,cloth.r);
      diffuseColor.rgb=mix(diffuseColor.rgb,enamel,cloth.g)*cloth.b;`)
  }
  return {clock,map,relief,materials,dispose(){
    for(const mat of Object.values(materials))mat.dispose()
    map.dispose();relief.dispose();corona.dispose();cloth.dispose()
  }}
}

// Soft directional value for large static shapes. Avoid expensive per-pixel
// light evaluation on architecture past the gameplay surface.
export function staticTint(c,p,n){
  const y=p[1],sky=Math.max(0,n[1])
  const falloff=.27+.73*clamp((y+6)*.073)
  const moon=(.24+.48*Math.max(0,.56*n[0]+.79*n[1]+.2*n[2])+.33*sky+.16*Math.max(0,-n[2]))*falloff
  // Cold bounce from the cloud layer and moonlit edges on the roofs.
  return [c[0]*moon*.74,c[1]*moon*.88,c[2]*moon*1.21]
}
