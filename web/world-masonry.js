// Geometric drawing tools. All coordinates use meters. Roofs, columns and
// masonry share one indexed batch per material, not a scene node per block.
import * as THREE from 'three'
export const TAU = Math.PI * 2
export const clamp = (v,a=0,b=1) => Math.max(a,Math.min(b,v))
export const lerp = (a,b,t) => a + (b-a)*t
export const plus = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]]
export const mul = (a,t) => [a[0]*t,a[1]*t,a[2]*t]
export const mix = (a,b,t) => [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]
export const product = (a,b) => [a[0]*b[0],a[1]*b[1],a[2]*b[2]]
const diff = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const norm = a => mul(a, 1/(Math.hypot(...a)||1))
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const colorCache = new Map()
export function color(hex){
  if (Array.isArray(hex)) return hex
  if (!colorCache.has(hex)) colorCache.set(hex,new THREE.Color(hex).toArray())
  return colorCache.get(hex)
}
export function random(seed){
  let b = seed | 0
  return (low=0,high=1) => {
    let t = b = (b + 0x6D2B79F5) | 0
    t = Math.imul(t ^ t>>>15, t | 1)
    t ^= t + Math.imul(t ^ t>>>7,t | 61)
    return low + ((t ^ t>>>14)>>>0) / 4294967296 * (high-low)
  }
}
export class Frame {
  constructor(x=0,y=0,z=0,yaw=0){
    this.o=[x,y,z]; this.yaw=yaw; this.s=Math.sin(yaw); this.c=Math.cos(yaw)
  }
  point(x,y,z){
    return [this.o[0]+x*this.c+z*this.s,this.o[1]+y,this.o[2]+z*this.c-x*this.s]
  }
  at(x=0,y=0,z=0,yaw=0){return new Frame(...this.point(x,y,z),this.yaw+yaw)}
}
export const origin=new Frame()
// Map vertices through an optional color callback, e.g. ambient stone shadow,
// warm light around a nearby fire or hazy distance in the skyline.
// Stream into typed arrays once, including the index buffer. This avoids
// millions of boxed numbers and a second allocation at each room change.
// The hints only set an initial capacity. The arrays grow for larger rooms.
const vertexHint={
  floor:10000,stone:20000,bronze:16000,horizon:80000,far:15000,
  trim:28000,light:14000,foliage:48000,banner:5500,flame:520,
  halo:368,mist:580,seal:4400,sealGlow:128
}
export class Batch {
  constructor(shade,key,high){
    this.shade=shade
    this.frame=origin
    this.indexCount=0
    this.vertexCount=0
    this.withNormal=key==='floor'||key==='stone'||key==='bronze'
    this.withUV=this.withNormal||key==='flame'||key==='foliage'||key==='mist'||
      key==='banner'||key==='halo'||key==='sealGlow'
    const fraction=high?1:key==='foliage'?.28:key==='far'?.5:.86
    this.reserve(Math.ceil((vertexHint[key]||1024)*fraction))
  }
  reserve(n){
    const copy=(source,Type,size)=>{
      const data=new Type(size)
      if(source)data.set(source)
      return data
    }
    this.capacity=n
    this.p=copy(this.p,Float32Array,3*n)
    this.c=copy(this.c,Float32Array,3*n)
    if(this.withNormal)this.n=copy(this.n,Float32Array,3*n)
    if(this.withUV)this.uv=copy(this.uv,Float32Array,2*n)
    this.index=copy(this.index,n>65535?Uint32Array:Uint16Array,3*n)
  }
  put(frame){this.frame=frame;return this}
  face(list,col,st=null){
    const count=list.length,first=this.vertexCount
    this.vertexCount+=count
    if(this.vertexCount>this.capacity)this.reserve(Math.max(first+count,Math.ceil(this.capacity*1.39)))
    const f=this.frame,s=f.s,c=f.c,ox=f.o[0],oy=f.o[1],oz=f.o[2]
    let u=0,v=1,n=null
    if(this.withNormal||this.shade){
      const a=list[0],b=list[1],d=list[count-1]
      const ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2]
      const bx=d[0]-a[0],by=d[1]-a[1],bz=d[2]-a[2]
      const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx
      const inv=1/(Math.sqrt(x*x+y*y+z*z)||1)
      n=[(x*c+z*s)*inv,y*inv,(z*c-x*s)*inv]
      if(Math.abs(n[1])>.62)v=2
      else if(Math.abs(n[0])>Math.abs(n[2]))u=2
    }
    const ramp=Array.isArray(col[0])
    for(let j=0;j<count;j++){
      const q=list[j],k=3*(first+j)
      const x=ox+q[0]*c+q[2]*s,y=oy+q[1],z=oz+q[2]*c-q[0]*s
      this.p[k]=x;this.p[k+1]=y;this.p[k+2]=z
      if(this.withNormal){
        this.n[k]=n[0];this.n[k+1]=n[1];this.n[k+2]=n[2]
      }
      let rgb=ramp?col[j]:col
      if(this.shade)rgb=this.shade(rgb,[x,y,z],n)
      this.c[k]=rgb[0];this.c[k+1]=rgb[1];this.c[k+2]=rgb[2]
      if(this.withUV){
        const m=2*(first+j)
        this.uv[m]=st?st[j][0]:(u===0?x:z)*.27
        this.uv[m+1]=st?st[j][1]:(v===1?y:z)*.27
      }
    }
    for(let j=2;j<count;j++){
      this.index[this.indexCount++]=first
      this.index[this.indexCount++]=first+j-1
      this.index[this.indexCount++]=first+j
    }
  }
  quad(a,b,c,d,tint,st){this.face([a,b,c,d],tint,st)}
  tri(a,b,c,tint,st){this.face([a,b,c],tint,st)}
  join(a,b,col,hiCol=null){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      if(hiCol)this.quad(a[i],a[j],b[j],b[i],[col,col,hiCol,hiCol])
      else this.quad(a[i],a[j],b[j],b[i],col)
    }
  }
  // Block or truncated rectangular pyramid, from y to y+h.
  box(x,y,z,w,h,d,col,W=w,D=d,bottom=true){
    const a=[[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]]
    const b=[[x-W/2,y+h,z+D/2],[x+W/2,y+h,z+D/2],[x+W/2,y+h,z-D/2],[x-W/2,y+h,z-D/2]]
    if(bottom)this.face([...a].reverse(),col)
    this.join(a,b,col)
    this.face(b,col)
  }
  cyl(x,y,z,r,h,R,col,k=8,phase=0,caps=3){
    let a=[],b=[]
    for(let i=0;i<k;i++){
      const t=phase+TAU*i/k, s=Math.sin(t), c=Math.cos(t)
      a.push([x+s*r,y,z+c*r]);b.push([x+s*R,y+h,z+c*R])
    }
    if(!R){
      for(let i=0;i<k;i++)this.tri(a[i],a[(i+1)%k],b[i],col)
    }else if(!r){
      for(let i=0;i<k;i++)this.tri(a[i],b[(i+1)%k],b[i],col)
    }else this.join(a,b,col)
    if((caps&1)&&R)this.face(b,col)
    if((caps&2)&&r)this.face(a.reverse(),col)
  }
  shaft(a,b,r,R,col,k=5){
    const dir=norm(diff(b,a))
    const side=norm(cross(dir,Math.abs(dir[0])>.93?[0,1,0]:[1,0,0]))
    const up=cross(dir,side)
    let base=[],end=[]
    for(let j=0;j<k;j++){
      const angle=TAU*j/k, o=plus(mul(side,Math.cos(angle)),mul(up,Math.sin(angle)))
      base.push(plus(a,mul(o,r)))
      end.push(plus(b,mul(o,R)))
    }
    if(R)this.join(base,end,col)
    else for(let j=0;j<k;j++)this.tri(base[j],base[(j+1)%k],b,col)
  }
  // Extrude the strip between two polygonal curves in the vertical XY plane.
  // Left edge points run from bottom to top. The face towards +Z is visible.
  strip(left,right,z,depth,col,caps=true){
    const f=(v,w)=>[v[0],v[1],w]
    for(let i=1;i<left.length;i++){
      let a=left[i-1], b=right[i-1], c=right[i], d=left[i]
      this.quad(f(a,z),f(b,z),f(c,z),f(d,z),col)
      if(depth>0){
        const back=z-depth
        this.quad(f(d,back),f(c,back),f(b,back),f(a,back),col)
        this.quad(f(d,z),f(d,back),f(a,back),f(a,z),col)
        this.quad(f(b,z),f(b,back),f(c,back),f(c,z),col)
        if(caps&&i===1)this.quad(f(a,z),f(a,back),f(b,back),f(b,z),col)
        if(caps&&i===left.length-1)this.quad(f(c,z),f(c,back),f(d,back),f(d,z),col)
      }
    }
  }
  loop(x,y,z,r,w,c,k=32,start=0,end=TAU){
    const inner=[],outer=[]
    for(let i=0;i<=k;i++){
      const t=lerp(start,end,i/k), s=Math.sin(t), l=Math.cos(t)
      outer.push([x+(r+w*.5)*l,y+(r+w*.5)*s]);inner.push([x+(r-w*.5)*l,y+(r-w*.5)*s])
    }
    this.strip(inner,outer,z,0,c)
  }
  disc(x,y,z,r,w,c,k=48,start=0,end=TAU){
    let a,b
    const at=(t,r)=>[x+Math.sin(t)*r,y,z+Math.cos(t)*r]
    for(let i=0;i<=k;i++){
      const t=lerp(start,end,i/k), l=at(t,r+w*.5), m=at(t,r-w*.5)
      if(i)this.quad(a,l,m,b,c)
      a=l;b=m
    }
  }
  geometry(){
    const geo=new THREE.BufferGeometry()
    const attr=(data,size,length=this.vertexCount)=>new THREE.BufferAttribute(data.subarray(0,size*length),size)
    geo.setAttribute('position',attr(this.p,3))
    geo.setAttribute('color',attr(this.c,3))
    if(this.withNormal)geo.setAttribute('normal',attr(this.n,3))
    if(this.withUV)geo.setAttribute('uv',attr(this.uv,2))
    geo.setIndex(attr(this.index,1,this.indexCount))
    return geo
  }
}
