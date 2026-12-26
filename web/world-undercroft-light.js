// The crypt has many small lights. Bake their local spill into the masonry
// and keep the renderer's dynamic lights available for the hero and combat.
import {TAU,clamp,color,mix,mul,plus} from './world-masonry.js'
import {glare} from './world-arcade.js'

export const gold=color('#edb670'),ember=color('#ff8b38'),ink=color('#0a0b1a')
const wick=color('#fff7b7'),wax=color('#ffcf83')

export function lighting(g,paint){
  const {floor,horizon,stone,rx,rz,pillars,p,high}=g
  const shade=(c,[x,y,z])=>{
    const dx=rx-Math.abs(x),dz=rz-Math.abs(z),wall=Math.min(dx,dz)
    let ao=.46+.54*clamp((wall+1.39)*.39+Math.max(0,y)*.61)
    let flame=0
    if(y<3.8){
      for(const a of pillars){
        const X=x-a.x,Z=z-a.z,d2=X*X+Z*Z
        if(d2>12)continue
        const d=Math.sqrt(d2)-a.r
        ao*=1-.78*clamp(1-y*.91)*clamp(1-d*.7)
        flame+=clamp(1-(d*d+(y-.88)**2)*.16)**3*.56
      }
      if(wall<3.2){
        flame+=clamp(1-((wall+.28)**2+(y-1.18)**2)*.136)**3*.164
      }
    }
    // Soft coloured bounce from the glazing, with colder shadows overhead.
    const back=Math.max(0,1-(x*x+(rz+z)**2*.29+(y-6.5)**2*.5)/70)
    const glow=mul(p.magic,(back*back*.138+.026*clamp(1-(dx+1.2)**2*.053))*ao)
    return plus(plus(mul(c,ao),glow),mul(ember,flame))
  }
  floor.shade=stone.shade=shade
  horizon.shade=(c,v,n)=>{
    const k=.32+.34*clamp(n[1]*.8+n[0]*.54+n[2]*.49)+.19*Math.abs(n[1])
    const f=k*(1-.53*clamp((v[1]-7.1)*.21))
    return shade([c[0]*f*.81,c[1]*f*.88,c[2]*f*1.18],v,n)
  }
  // The upper vault remains unlit geometry. Reuse the wall texture for its
  // surface grain without adding a shadow pass or another material batch.
  if(high){
    horizon.withUV=true
    horizon.reserve(horizon.capacity)
    const masonry=paint.materials.horizon
    masonry.map=paint.map
    masonry.customProgramCacheKey=()=>'VesperCryptStone'
    masonry.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        'vec4 stone=texture2D(map,vMapUv); diffuseColor.rgb*=stone.rgb*(.77+.44*stone.a);')
    }
  }
  // The same mineral normal map that roughens the floor breaks up the
  // reflected window. Intersect the reflection with the apse wall in world
  // space to keep the image anchored while moving and turning the camera.
  const mat=paint.materials.floor,prepare=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+'Undercroft'+(high?'High':'')
  mat.onBeforeCompile=shader=>{
    prepare(shader)
    shader.uniforms.apseZ={value:-rz-2.9}
    shader.uniforms.apseHue={value:p.magic}
    shader.vertexShader='varying vec3 tilePos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n tilePos=position;')
    shader.fragmentShader='varying vec3 tilePos; uniform float apseZ; uniform vec3 apseHue;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      float travel=max(0.,(tilePos.z-apseZ)/max(.08,-reflected.z));
      vec2 glass=tilePos.xy+travel*reflected.xy-vec2(0.,8.2);
      float dist2=dot(glass,glass);
      float aperture=max(0.,1.-dist2*.044);
      float refraction=pow(1.-Rock.a*.77,2.0)*smoothstep(.1,.46,-reflected.z);
      float frost=.5+.5*cos(glass.x*4.1)*cos(glass.y*3.4);
      outgoingLight+=mix(apseHue,vec3(.55,.23,1.),frost)*aperture*refraction*(.055+.31*edge);
      #include <opaque_fragment>`)
  }
  // A very small custom displacement on the taper tips stops the shared
  // brazier shader's larger gusts from tearing them off their wicks.
  const tapers=paint.materials.flame
  tapers.map=null
  tapers.customProgramCacheKey=()=>'VesperTapers'
  tapers.onBeforeCompile=shader=>{
    shader.uniforms.worldTime=paint.clock
    shader.vertexShader='uniform float worldTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=position.x*6.2+position.z*8.1;
      float flutter=sin(phase+worldTime*7.)+.46*sin(phase*2.7+worldTime*13.);
      transformed.y+=uv.y*.037*flutter;
      transformed.x+=uv.y*.019*flutter;
      transformed.z+=uv.y*.016*cos(phase+worldTime*9.);`)
  }
}

// A light pool is low and flat enough to keep the combat stamps legible.
function pool(g,x,y,z,r,c){
  g.halo.quad([x-r,y,z-r],[x+r,y,z-r],[x+r,y,z+r],[x-r,y,z+r],c,[[0,0],[1,0],[1,1],[0,1]])
}
export function votives(g,f,w,count,scale=1){
  const {trim,flame,halo,rng,high}=g
  g.put(f)
  const n=high?count:Math.ceil(count*.68)
  for(let i=0;i<n;i++){
    const x=w*((i+.5)/n-.5),z=rng(-.085,.085)*scale
    const h=rng(.156,.48)*scale,r=rng(.038,.074)*scale
    const tip=[x,h+.183*scale,z],base=[x,h,z],mid=h+.068*scale
    // One tapered shell, open underneath. A gradient replaces a second
    // band of geometry around each of the hundreds of backlit wax rims.
    const k=high?5:4,foot=[],rim=[]
    for(let j=0;j<k;j++){
      const a=TAU*j/k,dx=r*Math.sin(a),dz=r*Math.cos(a)
      foot.push([x+dx,0,z+dz]);rim.push([x+dx*.91,h,z+dz*.91])
    }
    trim.join(foot,rim,mul(wax,rng(.26,.52)),wax)
    trim.face(rim,wax)
    for(const a of [0,Math.PI*.5]){
      const u=Math.cos(a)*r*.56,v=Math.sin(a)*r*.56
      flame.quad(base,[x-u,mid,z-v],tip,[x+u,mid,z+v],
        [mul(wick,3),mul(ember,4),mul(ember,2),mul(wick,3)],[[0,0],[0,.23],[0,1],[0,.23]])
    }
    if(high)glare(halo,x,mid,z+.028,.64*scale,.83*scale,mul(ember,.88))
  }
  glare(halo,0,.36*scale,.14,w+2.1,2.5*scale,mul(ember,.46))
  glare(halo,0,.31*scale,.18,w+3.42,3.74*scale,mul(ember,.15))
  if(f.o[1]<2.6)pool(g,0,.008-f.o[1],.36,w*.54+2.32,mul(ember,.18))
}

// Hexagonal quartz with split facets. Side crystals lean away from the core.
export function quartz(g,f,S=1){
  const {p,light,halo,rng,high}=g
  g.put(f)
  const blue=mix(p.magic,color('#6972ff'),.44),white=mix(p.magic,color('#f8ecff'),.41)
  for(let i=0;i<(high?7:4);i++){
    const a=TAU*i/(high?6:3),x=Math.sin(a),z=Math.cos(a)
    const h=S*(i?rng(.37,.73):1.16),r=S*(i?rng(.066,.14):.17)
    const point=(k,t)=>{
      const leaning=i?S*(.14+.24*t):0
      return [x*leaning+r*Math.sin(k*TAU/6),h*t,z*leaning+r*Math.cos(k*TAU/6)]
    }
    const peak=[x*(i?.38*S:0),h,z*(i?.38*S:0)]
    for(let k=0;k<6;k++){
      const band=k%2?.59:.73,A=point(k,band),B=point(k+1,1.32-band)
      const ice=mul(blue,rng(.22,1.34)),glint=mul(white,rng(.74,2.36))
      light.quad(point(k,0),point(k+1,0),B,A,[ink,mul(blue,.15),ice,ice])
      light.tri(A,B,peak,[ice,glint,mul(white,1.87)])
    }
  }
  glare(halo,0,.72*S,.21*S,S*3.4,S*3.5,mul(blue,.46))
  pool(g,0,.014,.08,1.7*S,mul(blue,.31))
}
