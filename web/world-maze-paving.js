import {NormalBlending} from 'three'
import {Frame,TAU,mix,mul,random} from './world-masonry.js'

// Narrow flooded courses link the burial courts. The same rock texture as
// the paving supplies two scales of moving ripples and a submerged bed.
function water(paint){
  const mat=paint.materials.mist
  mat.transparent=false;mat.depthWrite=true;mat.blending=NormalBlending
  mat.customProgramCacheKey=()=>'VesperMoonPools'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.tide=paint.clock
    shader.vertexShader='varying vec3 world;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nworld=position;')
    shader.fragmentShader='varying vec3 world;uniform float tide;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 u=world.xz*.16;
      float a=texture2D(map,u+vec2(.032,-.022)*tide).a;
      float b=texture2D(map,u.yx*1.67+vec2(-.02,.014)*tide).a;
      float c=texture2D(map,u.yx*.57-vec2(.01,.015)*tide).a;
      float rim=smoothstep(0.,.42,vMapUv.y);
      float lace=pow(clamp(1.-abs((a+b*.58)-.82),0.,1.),19.);
      float gleam=pow(clamp(1.-abs(a-b),0.,1.),16.)*smoothstep(.44,.96,c);
      vec3 glance=normalize(cameraPosition-world);
      vec3 reflection=reflect(-glance,normalize(vec3(a-.5,5.,b-.5)));
      float moon=pow(max(0.,dot(reflection,normalize(vec3(.1,.28,-1.)))),30.);
      diffuseColor.rgb*=.018+rim*(.036+.127*c+.139*lace+.79*gleam);
      diffuseColor.rgb+=vec3(.22,.41,.76)*(.104+.65*lace)*moon*rim;
    `)
  }
}

function slate(g,x,z,w,h,c){
  const {floor,rng,high}=g
  const L=x-w*.5+.011,R=x+w*.5-.011,B=z-h*.5+.011,F=z+h*.5-.011
  const b=Math.min(.35*w,.34*h,rng(.03,.19))
  const chipped=rng()<.35
  const path=(y,d)=>{
    const corners=[[L+d,y,F-d],[R-d,y,F-d],[R-d,y,B+d],[L+d,y,B+d]]
    if(chipped)corners.splice(2,1,[R-d,y,B+d+b],[R-d-b,y,B+d])
    return corners
  }
  const top=path(0,.018)
  if(high)floor.join(path(-.046,0),top,mul(c,.36),mul(c,1.23))
  floor.face(top,c)
}

function bridge(g,f,half,span,open){
  const {p,trim,bronze,mist,rng}=g
  g.put(f)
  const d=.96,h=half-d
  const rail=mul(mix(p.brass,p.soil,.5),.89)
  const brass=mul(p.brass,1.26),dark=mul(p.dark,.61)
  const strip=(m,a,b,v,w,y,c)=>m.quad([a,y,v],[b,y,v],[b,y,v+w],[a,y,v+w],c)
  const plank=(a,b)=>slate(g,(a+b)/2,half-.48,b-a,d,mul(p.stone,rng(.55,.97)))
  const n=Math.floor(span/1.2)
  strip(trim,-span,span,h-.141,.14,.003,dark)
  strip(bronze,-span,span,h-.123,.028,.01,brass)
  strip(bronze,-span,span,h-.045,.027,.01,rail)
  for(const s of [-1,1]){
    const end=open?1.65:0
    const a=s<0?-span:end,b=s<0?-end:span
    const face=(x,z)=>[x,-.019,z]
    mist.quad(face(a,h),face(b,h),face(b,half),face(a,half),p.magic,
      [[a,0],[b,0],[b,1],[a,1]])
    for(let j=1;j<=n;j++){
      const x=(j-.5)*span/n*s,Z=h-.072
      bronze.quad([x-.27,.011,Z],[x,.011,Z+.088],[x+.27,.011,Z],[x,.011,Z-.088],brass)
    }
  }
  if(!open)return
  for(let j=-2;j<2;j++)plank(j*.825,(j+1)*.825)
  for(const s of [-1,1]){
    const x=1.61*s
    strip(bronze,x-.041,x+.041,h,.96,.009,brass)
    strip(trim,x-.103,x+.103,half-.115,.115,.012,dark)
    bronze.tri([x-.074,.018,half],[x+.074,.018,half],[x,.018,half-.089],brass)
  }
}

function rosette(g){
  const {p,bronze,trim}=g
  const dark=mul(p.dark,.61),brass=mix(p.brass,p.soil,.28)
  trim.disc(0,.005,0,1.77,.157,dark,40)
  for(const r of [1.68,1.86])bronze.disc(0,.009,0,r,.032,p.brass,40)
  for(let i=0;i<8;i++){
    const t=i*TAU/8
    const at=(distance,angle=0,y=.014)=>[Math.sin(t+angle)*distance,y,Math.cos(t+angle)*distance]
    const end=at(i%2===0?2.26:2.08)
    bronze.tri(at(1.37),at(1.77,.051),end,brass)
    bronze.tri(at(1.37),at(1.77,-.051),end,mul(brass,.56))
    trim.quad(at(1.66,0,.02),at(1.77,.021,.02),at(1.88,0,.02),at(1.77,-.021,.02),p.magic)
    bronze.tri(at(.216),at(.62,.156),at(i%2===0?1.56:1.23),brass)
    bronze.tri(at(.216),at(.62,-.156),at(i%2===0?1.56:1.23),mul(brass,.69))
    trim.quad(at(1.78,.149),at(1.76,.149),at(1.76,.638),at(1.78,.638),dark)
  }
}

export function pavement(g,paint){
  const {rx,rz,floor,p,links,seed}=g
  water(paint)
  floor.quad([-rx,-.058,rz],[rx,-.058,rz],[rx,-.058,-rz],[-rx,-.058,-rz],mul(p.roof,.44))
  for(let i=0;i<25;i++){
    const x=(i%5-2)*9,z=(Math.floor(i/5)-2)*10
    const f=new Frame(x,0,z)
    const rng=g.rng=random((seed|0)^Math.imul(i+1,0x921679))
    g.put(f)
    const w=7.08/5,d=8.08/6
    for(let j=0;j<6;j++){
      const split=j%2
      let l=-3.54
      for(let k=0;k<5+split;k++){
        const r=Math.min(3.54,l+(split&&!k?.5:1)*w)
        const c=mul(mix(p.soil,p.stone,rng(.35,.86)),rng(.84,1.23))
        slate(g,(l+r)*.5,(j-2.5)*d,r-l,d,c)
        l=r
      }
    }
    if(i===22||i===2||i===12||g.seals.includes(i))rosette(g)
    for(const [turn,next] of [[0,i+5],[1,i+1],[2,i-5],[3,i-1]]){
      bridge(g,f.at(0,0,0,turn*TAU/4),turn%2?4.5:5,turn%2?4.04:4.5,links[i].includes(next))
    }
  }
}
