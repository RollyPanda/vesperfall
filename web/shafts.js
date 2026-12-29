import * as T from 'three'

// Project a pattern of broken openings onto the ground along the key light.
// Its coordinates are shared by the floor material and the illuminated air.
const span=40
const smooth=(v)=>{
  v=Math.max(0,Math.min(1,v))
  return v*v*(3-2*v)
}
const masks=new Map()
function pattern(crypt){
  if(masks.has(crypt))return masks.get(crypt)
  const size=320,data=new Uint8Array(size*size*4)
  for(let j=0,i=0;j<size;j++)for(let k=0;k<size;k++,i+=4){
    const x=span*((k+.5)/size-.5),z=span*((j+.5)/size-.5)
    let r,g,b
    if(crypt){
      // Rose glass in the north apse. The long axis is foreshortened
      // because the projecting rays strike the floor at a low angle.
      const y=(z+x*.29)*.55,theta=Math.atan2(y,x)
      const dist=Math.hypot(x,y),petal=Math.cos(12*theta)
      const spokes=1-.86*smooth((.17-Math.abs(Math.sin(theta*6)))*10)
      const lead=1-.88*smooth((.16-Math.abs(dist-1.18))*9)
      const glass=smooth((3.45+.27*petal-dist)*1.48)*lead
      const heart=smooth((1.12-dist)*2)
      const shape=glass*(spokes*(1-heart)+heart)
      const warm=smooth(1.6*Math.sin(6*theta))
      const ice=smooth(.5+.5*Math.sin(3.6*dist+petal))
      r=shape*(.42+.45*warm+.11*heart)
      g=shape*(.38+.51*ice+.11*heart)
      b=shape
    }else{
      // Groups of narrow and broad openings with chipped edges. A quiet
      // patch through the middle keeps attack indicators free of hard lines.
      const u=x+.28*z,v=z-.14*x
      const broken=.13*Math.sin(v*2.1+Math.sin(u+v))+.064*Math.cos(v*4.7-u*2.1)
      const line=(center,w,start,length)=>smooth((w-Math.abs(u-center+broken))/.46+.5)*smooth(1.3-Math.abs(v-start)/length)
      const large=1.03*line(-6.35,1.12,-2.7,5.1)+.84*line(-4.55,.18,-3.25,4.6)+.61*line(-8.36,.39,-3,4.6)
      const small=.81*line(4.3,.81,-7.5,3.8)+.89*line(5.72,.27,-6.7,3.72)+.53*line(7.71,1.17,4.1,4.6)
      const fleck=.68+.32*smooth(Math.sin(2.3*u+v)*Math.cos(1.7*v-u*.3)+.52)
      const d=Math.min(1,(large+small+.31*line(-1.87,.81,8.63,2.4))*fleck)
      r=d;g=d;b=d
    }
    data[i]=Math.round(r*255);data[i+1]=Math.round(g*255);data[i+2]=Math.round(b*255);data[i+3]=255
  }
  const mask={data,size}
  masks.set(crypt,mask)
  return mask
}

export function apertureMap(crypt){
  const {data,size}=pattern(!!crypt)
  const map=new T.DataTexture(data,size,size,T.RGBAFormat)
  map.name=crypt?'Rose window':'Ruined arcade'
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

export function channel(rig,room){
  const [x,y,z]=rig.keyAt
  const scale=1/span
  const cx=rig.interior?-8.2*x/y:0
  const cz=rig.interior?-(room.rz+2.9)-8.2*z/y:0
  return new T.Vector4(x/y*scale,z/y*scale,.5-cx*scale,.5-cz*scale)
}

const windowGLSL=`
  uniform vec4 beamAxis;
  uniform sampler2D openings;
  uniform float volume;
  vec2 apertureUV(vec3 p){
    return p.xz/${span.toFixed(1)}-beamAxis.xy*p.y+beamAxis.zw;
  }
`
export function projectAperture(root,u){
  const floor=root.children.find(mesh=>mesh.name.endsWith(' / floor'))
  if(!floor)return
  const mat=floor.material,prior=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+'ProjectedGlass'
  mat.onBeforeCompile=shader=>{
    prior(shader)
    for(const name of ['beamAxis','openings','volume','shaftTint'])shader.uniforms[name]=u[name]
    shader.vertexShader='varying vec3 lightTile;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nlightTile=position;')
    shader.fragmentShader=windowGLSL+'varying vec3 lightTile; uniform vec3 shaftTint;\n'+shader.fragmentShader.replace(
      '#include <lights_fragment_end>',`#include <lights_fragment_end>
        if(volume>0.){
          vec3 spot=texture2D(openings,apertureUV(lightTile)).rgb*shaftTint;
          // Only direct light passes through the opening. Incidence,
          // surface roughness and shadowing still come from the PBR shader.
          reflectedLight.directDiffuse*=.86+spot*2.4;
          reflectedLight.directSpecular*=.88+spot*.53;
        }`)
  }
}

// For a perspective camera this world-space vector advances by one unit
// of eye-space depth. Linear interpolation across the quad is exact.
export const rayVertex=`varying vec2 tex;
  varying vec3 eyeRay;
  uniform mat3 viewAxes;
  uniform vec2 slope;
  void main(){
    tex=uv;
    eyeRay=viewAxes*vec3(position.xy*slope,-1.);
    gl_Position=vec4(position.xy,0.,1.);
  }`

// Single scattering. Each sample is checked against the key light's actual
// shadow map. Stop at the first opaque surface using the view depth buffer.
// No history buffer, no screen-space rays through the hero or foreground.
export const shaftGLSL=`
  #include <packing>
  ${windowGLSL}
  varying vec3 eyeRay;
  uniform sampler2D sceneZ,lightZ;
  uniform vec2 planes;
  uniform vec3 eye,shaftTint,fromLight;
  uniform mat4 sunSpace;
  uniform float drift;
  vec3 scattering(){
    float z=texture2D(sceneZ,tex).r;
    float reach=-perspectiveDepthToViewZ(z,planes.x,planes.y);
    float stopAt=min(34.,reach-.035);
    float startAt=1.7;
    if(stopAt<=startAt)return vec3(0.);
    vec3 travel=eyeRay*(stopAt-startAt);
    vec3 start=eye+eyeRay*startAt;
    vec3 lightStart=(sunSpace*vec4(start,1.)).xyz;
    vec3 lightSpan=(sunSpace*vec4(travel,0.)).xyz;
    vec2 patternStart=apertureUV(start);
    vec2 patternSpan=apertureUV(travel)-beamAxis.zw;
    // Static stratification prevents temporal shimmer when the camera rests.
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec3 haze=vec3(0.);
    for(int i=0;i<STEPS;i++){
      float f=(float(i)+.18+.64*jitter)/float(STEPS);
      vec3 query=lightStart+lightSpan*f;
      float unoccluded=step(query.z-.0012,unpackRGBAToDepth(texture2D(lightZ,query.xy)));
      vec3 xyz=start+travel*f;
      float density=smoothstep(.04,1.35,xyz.y)*(1.-smoothstep(7.,12.,xyz.y));
      float wisp=.88+.12*sin(dot(xyz,vec3(.54,.73,.36))+drift);
      vec3 mask=texture2D(openings,patternStart+patternSpan*f).rgb;
      haze+=mask*(unoccluded*density*wisp);
    }
    float angle=dot(normalize(eyeRay),fromLight);
    float phase=.77+.66*pow(max(0.,angle),3.);
    return haze*shaftTint*(volume*phase*length(travel)/float(STEPS));
  }
`
