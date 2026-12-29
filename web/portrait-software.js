// The character workshop bakes its bind pose at the identity matrix. Each
// vertex has at most two bone influences, stored as complementary bytes.
// Skeleton.update() therefore gives us world-space transforms directly.
export function skin(mesh,points){
  const {position,skinIndex,skinWeight}=mesh.geometry.attributes
  const p=position.array,joints=skinIndex.array,mix=skinWeight.array
  mesh.skeleton.update()
  const m=mesh.skeleton.boneMatrices
  for(let i=0,j=0;i<p.length;i+=3,j+=4){
    const x=p[i],y=p[i+1],z=p[i+2]
    let k=joints[j]*16
    const a=m[k]*x+m[k+4]*y+m[k+8]*z+m[k+12]
    const b=m[k+1]*x+m[k+5]*y+m[k+9]*z+m[k+13]
    const c=m[k+2]*x+m[k+6]*y+m[k+10]*z+m[k+14]
    const u=mix[j+1]/255
    if(!u){points[i]=a;points[i+1]=b;points[i+2]=c;continue}
    k=joints[j+1]*16
    points[i]=a+(m[k]*x+m[k+4]*y+m[k+8]*z+m[k+12]-a)*u
    points[i+1]=b+(m[k+1]*x+m[k+5]*y+m[k+9]*z+m[k+13]-b)*u
    points[i+2]=c+(m[k+2]*x+m[k+6]*y+m[k+10]*z+m[k+14]-c)*u
  }
  return points
}

// A small orthographic z-buffer for the equipment screen. It uses the same
// triangles, emissive markings, dye and pose as the WebGL portrait. A painter's
// sort would put spear shafts through palms and the bowstring through the bow.
function tone(x){
  const v=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14)
  return Math.min(255,255*Math.sqrt(v))
}

export function softwareStudio(canvas){
  const ctx=canvas.getContext('2d')
  let points,image,depth
  return function draw(mesh,camera){
    const {width:w,height:h}=canvas
    if(!image||image.width!==w||image.height!==h){
      image=ctx.createImageData(w,h)
      depth=new Float32Array(w*h)
    }
    const pixels=image.data
    pixels.fill(0);depth.fill(-Infinity)
    const {position,color,aSurface}=mesh.geometry.attributes
    if(points?.length!==position.array.length)points=new Float32Array(position.array.length)
    const p=skin(mesh,points),ink=color.array,mat=aSurface.array
    const scale=h/(camera.top-camera.bottom),ground=camera.top*scale
    for(let i=0;i<p.length;i+=3){
      p[i]=w*.5+p[i]*scale
      p[i+1]=ground-p[i+1]*scale
      p[i+2]*=scale
    }
    for(let i=0;i<p.length;i+=9){
      const x=p[i],y=p[i+1],z=p[i+2]
      const ax=p[i+3]-x,ay=p[i+4]-y,az=p[i+5]-z
      const bx=p[i+6]-x,by=p[i+7]-y,bz=p[i+8]-z
      const area=ax*by-ay*bx
      if(Math.abs(area)<.04)continue
      const left=Math.max(0,Math.ceil(x+Math.min(0,ax,bx)-.5))
      const right=Math.min(w-1,Math.floor(x+Math.max(0,ax,bx)-.5))
      const top=Math.max(0,Math.ceil(y+Math.min(0,ay,by)-.5))
      const bottom=Math.min(h-1,Math.floor(y+Math.max(0,ay,by)-.5))
      if(left>right||top>bottom)continue

      // Face the normal toward the camera. The game geometry is double sided.
      const dzdx=(az*by-bz*ay)/area,dzdy=(ax*bz-bx*az)/area
      const nz=1/Math.sqrt(1+dzdx*dzdx+dzdy*dzdy),nx=-dzdx*nz,ny=dzdy*nz
      const metal=mat[i+1]/255,shine=1-mat[i]/255
      const key=Math.max(0,-.50*nx+.64*ny+.585*nz)
      const fill=Math.max(0,.90*nx+.18*ny+.39*nz)
      const rim=(1-nz)*(1-nz)
      const glow=mat[i+2]/63.75
      const sky=.25+.11*ny+glow
      const spec=Math.pow(Math.max(0,-.28*nx+.36*ny+.89*nz),12+shine*52)
      const strip=Math.max(0,1-Math.abs(2*ny*nz-.38)*4)
      const polish=(spec+metal*strip*.43)*shine
      const edge=rim*(.06+.3*metal)
      const red=tone(ink[i]*(sky+key*.98+fill*.16)+polish*.89+edge*.55)
      const green=tone(ink[i+1]*(sky+key*.73+fill*.31)+polish*.80+edge*.79)
      const blue=tone(ink[i+2]*(sky+key*.56+fill*.66)+polish*.73+edge*1.25)
      // March the two barycentric coordinates along each scanline.
      const du=by/area,dv=-ay/area
      for(let py=top;py<=bottom;py++){
        let u=((left+.5-x)*by-(py+.5-y)*bx)/area
        let v=((py+.5-y)*ax-(left+.5-x)*ay)/area
        let k=py*w+left
        for(let px=left;px<=right;px++,u+=du,v+=dv,k++){
          if(u<0||v<0||u+v>1)continue
          const d=z+az*u+bz*v
          if(d<depth[k])continue
          depth[k]=d
          const j=k*4
          pixels[j]=red;pixels[j+1]=green;pixels[j+2]=blue;pixels[j+3]=255
        }
      }
    }
    ctx.putImageData(image,0,0)
  }
}
