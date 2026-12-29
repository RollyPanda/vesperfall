import * as THREE from 'three'
import {clamp, lerp, random, mul, color, mix, plus} from './world-masonry.js'

// Authored palette in display color. Convert exactly once for vertex arithmetic.
const palettes = [
  // Vesper cloister. Cold slate and oxblood standards.
  {fog:'#37455f',key:'#ffdfbc',hemi:'#b2c6df',ground:'#4c4050',rim:'#8dceff',magic:'#62ecdf',fire:'#ff7725',
   stone:'#4c5160',dark:'#222533',roof:'#101521',trim:'#85848c',brass:'#c09359',soil:'#32343d',
   cloth:'#741021',leaf:'#771626',bud:'#ed5730',bark:'#2d1d25',grass:'#8f6d47',haze:'#52698a',abyss:'#111a27'},
  // Verdigris water garden. Dim green water and old bronze.
  {fog:'#28595c',key:'#ffe3ac',hemi:'#accfca',ground:'#414f50',rim:'#94f9dc',magic:'#7dffcf',fire:'#ff9c3b',
   stone:'#425754',dark:'#1d2d30',roof:'#132829',trim:'#899b89',brass:'#b89b63',soil:'#273c3d',
   cloth:'#103e3b',leaf:'#26684b',bud:'#9ebe6a',bark:'#24322e',grass:'#547047',haze:'#4ba19b',abyss:'#0f2026'},
  // Obsidian forge. Coals beneath a layer of cool grey ash.
  {fog:'#64343b',key:'#ffb084',hemi:'#bdb8cf',ground:'#8a3d36',rim:'#ff7047',magic:'#ffc967',fire:'#ff5119',
   stone:'#493e42',dark:'#221e24',roof:'#201920',trim:'#8a706d',brass:'#b86a3e',soil:'#302c32',
   cloth:'#5b101b',leaf:'#a2261f',bud:'#ff6921',bark:'#2c1925',grass:'#943a26',haze:'#a54e42',abyss:'#300e19'},
  // Astral sanctuary. Ink, amethyst and aged silver.
  {fog:'#493b62',key:'#d2e8ff',hemi:'#b5b5dc',ground:'#4b3b57',rim:'#f0a9f0',magic:'#75ecff',fire:'#f292c3',
   stone:'#535169',dark:'#272237',roof:'#27273b',trim:'#a5a7b1',brass:'#c8b390',soil:'#393850',
   cloth:'#472555',leaf:'#694583',bud:'#df6a9f',bark:'#392439',grass:'#837195',haze:'#7362a6',abyss:'#1d172d'}
]
export const worldPalette = b => palettes[b] || palettes[0]
export function linearPalette(b){
  return Object.fromEntries(Object.entries(worldPalette(b)).map(([k,c])=>[k,color(c)]))
}

// Wrap a lattice at every octave so there is no seam on repeated samples.
// Rock RGB stores albedo and alpha drives water, clouds and flames.
// Relief RGB stores a tangent normal, alpha exposes erosion and raised
// dry areas to the roughness shader. Both byte arrays are CPU cached.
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
    // Fractures follow the large mineral layers, breaking up near fine
    // inclusions. A pale lip and a recessed dark core share a height field.
    const distance=Math.abs(delta[i]+.085+d*.38)
    const band=clamp(.46+4*d)
    const seam=clamp(1-distance*39)*band
    const lip=clamp(1-Math.abs(distance-.041)*38)*band
    const stain=clamp(.25+value*.6)
    const pit=clamp(-d*8-.8)
    const shade=.85+.32*d+.16*value+.05*salt+.18*lip-.38*seam-.35*pit
    rock[j]=clamp(shade-.04*stain)*255
    rock[j+1]=clamp(shade)*255
    rock[j+2]=clamp(shade+.04*stain)*255
    rock[j+3]=clamp(.46+value*1.7+d)*255
    normal[j+3]=clamp(delta[i]*.94+.5+.46*seam+.29*pit-.24*lip)*255
    h[i]+=.025*lip-.075*seam-.037*pit
  }
  for(let i=0,j=0;i<len;i++,j+=4){
    const dx=(h[i%N?i-1:i+N-1]-h[(i+1)%N?i+1:i-N+1])*5
    const dy=(h[(i+len-N)%len]-h[(i+N)%len])*5
    const mz=1/Math.sqrt(dx*dx+dy*dy+1)
    normal[j]=128+127*dx*mz; normal[j+1]=128+127*dy*mz
    normal[j+2]=128+127*mz
  }
  mineralPixels={rock,normal,size:N}
  return mineralPixels
}
function tileTexture(data,size){
  const t=new THREE.DataTexture(data,size,size,THREE.RGBAFormat)
  t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter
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
      // Charred hem, torn stitching and two diagonal sword cuts. Keep the
      // losses in the same UVs as the embroidery during wind animation.
      const u=k/width,v=j/height
      const fringe=.93+.043*Math.sin(k*.22)+.028*Math.sin(k*.83)+.01*Math.cos(k*1.97)
      const tear=(x,y,m,w)=>Math.abs(v-y-m*(u-x))+Math.abs(u-x)*w
      const edge=Math.min(fringe-v,
        .84*Math.abs(u-.21)+.013*Math.sin(k*.53)+.80-v,
        tear(.847,.622,-.33,.066)-.016,
        tear(.085,.467,.183,.071)-.012,
        .83*Math.abs(u-.752)+.006*Math.cos(k*.713)+.79-v)
      const grain=1-.085*((j^k)&1)-.06*Math.sin(k*.53+j*.056)
      const heat=.28+.72*clamp(edge*56)
      pixels[i+2]=255*clamp(grain*heat)
      pixels[i+3]=edge>.001*Math.sin(k*13+j*8.21)?255:0
    }
  }
  fabricPixels=pixels
  const t=new THREE.DataTexture(pixels,width,height)
  t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter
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
    const material=new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:floor?.64:.93,metalness:.025})
    if(high){
      material.normalMap=relief
      const amt=floor?.48:.81
      material.normalScale.set(amt,amt)
    }
    material.onBeforeCompile=program=>{
      const u=program.uniforms
      u.worldTime=clock
      u.highSky={value:new THREE.Color(...p.hemi)}
      u.lowSky={value:new THREE.Color(...p.haze)}
      program.fragmentShader='uniform float worldTime;\nuniform vec3 highSky;\nuniform vec3 lowSky;\n'+program.fragmentShader.replace(
        '#include <map_fragment>',
        `vec4 Rock = texture2D(map,vMapUv);
        diffuseColor.rgb *= Rock.rgb;
        #ifdef USE_NORMALMAP
          vec4 stoneRelief=texture2D(normalMap,vNormalMapUv);
          float dry=mix(Rock.a,stoneRelief.a,.63);
        #else
          float dry=Rock.a;
        #endif`
      ).replace('#include <roughnessmap_fragment>',floor?
        `float film=1.-smoothstep(.12,.88,dry);
        diffuseColor.rgb*=1.-film*${wet?'.22':'.095'};
        float roughnessFactor=mix(${wet?'.68,.22':'.83,.4'},film);`:
        'float roughnessFactor = 0.65 + 0.31 * dry;'
      )
      if(high){
        // A water film fills fine pores, softening their normal response.
        // Use the relief texel already read for roughness.
        const ripples=wet?`
        vec2 rip = texture2D(map,vMapUv.yx * 1.4 + worldTime * vec2(.04,.018)).aa;
        rip.y = texture2D(map,vMapUv * .92 + worldTime * vec2(-.045,.016)).a;
        normal=normalize(normal+(viewMatrix*vec4(rip.x-.5,0.,rip.y-.5,0.)).xyz*.076*film);
        diffuseColor.rgb += vec3(.009,.039,.03) * film * pow(clamp(1.-abs(rip.x-rip.y)*3.,0.,1.),4.);`:''
        program.fragmentShader=program.fragmentShader.replace('#include <normal_fragment_maps>',`
          vec3 reliefN=stoneRelief.xyz*2.-1.;
          reliefN.xy*=normalScale${wet?'*(1.-.46*film)':''};
          normal=normalize(tbn*reliefN);
          ${ripples}`)
      }
      if(!floor)return
      program.fragmentShader=program.fragmentShader.replace(
        '#include <opaque_fragment>',
        `vec3 sight=normalize(vViewPosition);
        vec3 reflected=inverseTransformDirection(reflect(-sight,normal),viewMatrix);
        float edge=pow(1.-clamp(dot(sight,normal),0.,1.),4.);
        vec3 glow=mix(lowSky,highSky,clamp(reflected.y+.2,0.,1.));
        glow*=smoothstep(-.04,.36,reflected.y-.07*sin(12.*reflected.x));
        float skyLobe=pow(max(dot(normalize(vec3(.3,.48,-1.)),reflected),0.),35.);
        vec3 reflectedSky=(glow*(edge*.29+.03)+highSky*skyLobe*.172)*
          pow(1.-dry*.8,2.)*${wet?'1.28':'0.54'};
        #ifdef USE_ENVMAP
          reflectedSky*=.62;
        #endif
        outgoingLight+=reflectedSky;
        #include <opaque_fragment>`
      )
    }
    material.customProgramCacheKey=()=>floor?'VesperRockFloor'+(wet?'Wet':''):'VesperWall'
    return material
  }
  function bronze(){
    const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.41,metalness:.53,
      emissive:0x351f0c,emissiveIntensity:.34,side:THREE.DoubleSide})
    if(!high)return material
    // Use the same relief map at a finer scale. Oxide is dull, porous and
    // less metallic than the exposed alloy on the high parts of a fitting.
    material.normalMap=relief
    material.normalScale.set(.19,.19)
    material.customProgramCacheKey=()=>'VesperBronze'
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <roughnessmap_fragment>',`
          vec4 alloy=texture2D(normalMap,vNormalMapUv*2.47);
          float oxide=smoothstep(.49,.96,alloy.a);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.29,.68,.83)+vec3(.003,.026,.021),oxide*.65);
          float roughnessFactor=mix(.32,.77,oxide);`)
        .replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(.66,.17,oxide);')
        .replace('#include <normal_fragment_maps>',`
          vec3 nAlloy=alloy.xyz*2.-1.;
          nAlloy.xy*=normalScale*(.68+oxide);
          normal=normalize(tbn*nAlloy);`)
    }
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
    bronze:bronze(),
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
      .replace('#include <map_fragment>', 'vec4 cloth=texture2D(map,vMapUv);if(cloth.a<.53)discard;')
      .replace('#include <color_fragment>',`#include <color_fragment>
      float fold=.72+.18*sin(vMapUv.x*11. + vMapUv.y*3.);
      diffuseColor.rgb=mix(diffuseColor.rgb,stitch*fold,cloth.r);
      diffuseColor.rgb=mix(diffuseColor.rgb,enamel,cloth.g)*cloth.b;`)
  }
  let disposed=false
  return {clock,map,relief,materials,dispose(){
    if(disposed)return
    disposed=true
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
