import * as T from 'three'

// One tile for the whole cast. RG stores the two slopes of beaten metal,
// B its polish, and A the crossing threads of a dyed cloak. Work in linear
// data so mip averaging damps relief as characters recede.
const N=256
let pixels,texture,users=0

function forge(){
  let state=832931
  const noise=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/2147483648-1)
  const at=(x,y)=>(x&(N-1))+N*(y&(N-1))
  const height=new Float32Array(N*N),wear=new Float32Array(N*N)
  // Hammer blows and scuffs cross both tile boundaries. The direction of
  // the finer marks follows the smith's file, with occasional deeper cuts.
  function mark(x,y,r,s,angle,depth,polish){
    const a=Math.cos(angle),b=Math.sin(angle)
    const w=Math.abs(a*r)+Math.abs(b*s),h=Math.abs(b*r)+Math.abs(a*s)
    for(let j=Math.ceil(y-h);j<=y+h;j++)for(let i=Math.ceil(x-w);i<=x+w;i++){
      const u=((i-x)*a+(j-y)*b)/r,v=((j-y)*a-(i-x)*b)/s
      const weight=1-u*u-v*v
      if(weight<=0)continue
      const k=at(i,j)
      height[k]-=depth*weight*weight
      wear[k]+=polish*weight
    }
  }
  for(let j=0;j<190;j++){
    const radius=8+10*(noise()+1)
    mark(N*noise(),N*noise(),radius,radius*.82,noise()*3,.56+.27*noise(),.31*noise())
  }
  for(let j=0;j<51;j++){
    const x=N*noise(),y=N*noise(),angle=j%4===0?noise()*2.3:noise()*.17-.24
    for(let i=0;i<=j%3;i++){
      mark(x+noise()*6,y+noise()*7,18+10*noise(),1.42+.52*noise(),
        angle+.08*noise(),.41+.15*noise(),i===0?.81:-.37)
    }
  }
  const data=new Uint8Array(N*N*4)
  const encode=n=>Math.round(127.5*(1+Math.max(-1,Math.min(1,n))))
  for(let y=0,k=0;y<N;y++)for(let x=0;x<N;x++,k++){
    const sx=height[at(x-1,y)]-height[at(x+1,y)]
    const sy=height[at(x,y-1)]-height[at(x,y+1)]
    const warp=Math.sin(x*Math.PI/4+.43*height[k]),weft=Math.sin(y*Math.PI/4)
    const yarn=.32*warp*weft+.16*warp+.25*Math.sin((x-y)*Math.PI/8)
    const grain=noise()
    data[k*4]=encode(sx*1.6)
    data[k*4+1]=encode(sy*1.6)
    data[k*4+2]=encode(wear[k]+.11*grain)
    data[k*4+3]=encode(yarn+.13*grain+.49*wear[k])
  }
  return data
}

function release({target}){
  target.removeEventListener('dispose',release)
  if(--users===0){
    const last=texture
    texture=null
    last.dispose()
  }
}

// Acquire at shader compilation, never when constructing a software
// portrait or a ghost. Multiple shadow/lighting variants share one lease.
export function actorSurface(material){
  if(!texture){
    pixels??=forge()
    texture=new T.DataTexture(pixels,N,N)
    texture.name='Vesperfall / steel and cloth'
    texture.generateMipmaps=true
    texture.minFilter=T.LinearMipmapLinearFilter
    texture.magFilter=T.LinearFilter
    texture.wrapS=texture.wrapT=T.RepeatWrapping
    texture.needsUpdate=true
  }
  if(!material.hasEventListener('dispose',release)){
    material.addEventListener('dispose',release)
    users++
  }
  return texture
}
