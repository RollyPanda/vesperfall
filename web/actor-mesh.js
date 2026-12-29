// Vesperfall character workshop. All distances are metres in the bind pose.
// Every ornament, weapon and cloth panel is baked into the same skinned mesh.
// No material groups: one submission per visible character and shadow pass.
import * as T from 'three'
import {actorSurface} from './actor-surface.js'

export const add = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]]
export const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const mul = (a,k) => [a[0]*k,a[1]*k,a[2]*k]
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const normal = a => mul(a,1/(Math.hypot(...a)||1))
export const lerp3 = (a,b,t) => add(a,mul(sub(b,a),t))
const {cos,sin,PI}=Math
export const TAU=PI*2

export function paint(hex,roughness=.48,metalness=.34,glow=0){
  const {r,g,b}=new T.Color(hex)
  return [r,g,b,roughness,metalness,glow]
}
export function tint(c,k){return [c[0]*k,c[1]*k,c[2]*k,c[3],c[4],c[5]]}

// Reuse a single staging area across builds. The final attribute buffers are
// independent copies sized for each template, with normalized byte skin data.
function staging(n){
  return {
    points:new Float32Array(n*3),colors:new Float32Array(n*3),
    surfaces:new Uint8Array(n*3),soft:new Float32Array(n*3),
    slots:new Uint8Array(n*4),mix:new Uint8Array(n*4)
  }
}
let spare
export class Workshop {
  constructor(){
    this.buffers=spare||staging(24576)
    spare=null
    this.count=0
    this.joints=[]
    this.origin=[0,0,0]
    this.data={}
  }
  joint(parent,name,pos=[0,0,0]){
    const id=this.joints.length
    const offset=parent===null ? pos : add(this.joints[parent].offset,pos)
    this.joints.push({parent,name,pos,offset})
    this.on(id)
    return id
  }
  on(j){
    this.current=j
    this.origin=this.joints[j].offset
    return this
  }
  // Coordinates optionally carry two skin joints and a blend weight.
  vertex(p,mat){
    const o=this.origin,n=this.count++
    if(n*3===this.buffers.points.length){
      const next=staging(n*2)
      for(const k in next)next[k].set(this.buffers[k])
      this.buffers=next
    }
    const {points,colors,surfaces,soft,slots,mix}=this.buffers
    const a=n*3,b=n*4
    const normal=p.soft
    for(let i=0;i<3;i++){
      points[a+i]=p[i]+o[i]
      colors[a+i]=mat[i]
      soft[a+i]=normal?normal[i]:0
    }
    surfaces[a]=Math.round(mat[3]*255)
    surfaces[a+1]=Math.round(mat[4]*255)
    surfaces[a+2]=Math.round(mat[5]*63.75)
    if(p.length===6){
      slots[b]=p[3];slots[b+1]=p[4]
      mix[b+1]=Math.round(p[5]*255);mix[b]=255-mix[b+1]
    }else{
      slots[b]=this.current;slots[b+1]=0
      mix[b]=255;mix[b+1]=0
    }
  }
  tri(m,a,b,c){
    this.vertex(a,m);this.vertex(b,m);this.vertex(c,m)
  }
  quad(m,a,b,c,d){
    this.tri(m,a,b,c);this.tri(m,a,c,d)
  }
  rings(m,loops,cap=true,closed=true){
    let n=loops[0].length
    // Preserve forged creases on narrow parts. Blend a fraction of neighboring
    // normals into large curved plates and the gathers of folded cloth.
    const smooth=(n>=7||(!closed&&n>=4))&&loops.length>=2
    if(smooth)for(let i=0;i<loops.length;i++){
      const row=loops[i],prev=loops[i-1]||row,next=loops[i+1]||row
      for(let j=0;j<n;j++){
        const left=row[j-1]||(closed?row[n-1]:row[0])
        const right=row[j+1]||(closed?row[0]:row[n-1])
        row[j].soft=normal(cross(sub(right,left),sub(next[j],prev[j])))
      }
    }
    for(let i=1;i<loops.length;i++){
      const a=loops[i-1],b=loops[i]
      for(let j=0;j<(closed?n:n-1);j++){
        const k=(j+1)%n
        this.quad(typeof m==='function'?m(i-1,j):m,a[j],a[k],b[k],b[j])
      }
    }
    if(smooth)for(const row of loops)for(const p of row)p.soft=undefined
    if(cap)for(let i=1;i<n-1;i++){
      const a=loops[0],b=loops[loops.length-1]
      this.tri(typeof m==='function'?m(0,i):m,a[0],a[i+1],a[i])
      this.tri(typeof m==='function'?m(loops.length-2,i):m,b[0],b[i],b[i+1])
    }
  }
  // Elliptical horizontal sections [height, width radius, depth radius, center z, center x].
  loft(m,sections,n=8,phase=0,warp=null){
    const rings=sections.map(([y,rx,rz=rx,z=0,x=0],i)=>{
      const points=[]
      for(let j=0;j<n;j++){
        const ang=j*TAU/n+phase
        const p=[x+sin(ang)*rx,y,z+cos(ang)*rz]
        points.push(warp?warp(p,ang,i,j):p)
      }
      return points
    })
    this.rings(m,rings)
  }
  // A raised metal band, tapered along the same imaginary ellipse as its support.
  band(m,y,rx,rz,h=.023,z=0,x=0,n=8,warp=null){
    this.loft(m,[[y-h/2,rx*.97,rz*.97,z,x],[y,rx,rz,z,x],[y+h/2,rx*.97,rz*.97,z,x]],n,0,warp)
  }
  // Faceted spindle with constant or varying radius. The end caps are optional.
  rod(m,a,b,r,r2=r,n=6,cap=true){
    const dir=normal(sub(b,a))
    const u=normal(cross(dir,Math.abs(dir[1])>.97?[0,0,1]:[0,1,0]))
    const v=cross(dir,u), start=[],end=[]
    for(let j=0;j<n;j++){
      const t=j*TAU/n
      const d=add(mul(u,cos(t)),mul(v,sin(t)))
      start.push(add(a,mul(d,r)))
      end.push(add(b,mul(d,r2)))
    }
    this.rings(m,[start,end],cap)
  }
  line(m,path,r=.008,n=4){
    for(let i=1;i<path.length;i++)this.rod(m,path[i-1],path[i],r,r,n,false)
  }
  // Sweep an edge along a polyline. Useful for fluted blades, feathers and horns.
  // The normal axis is the direction facing the broad side of the blade.
  sweep(m,points,widths,depths,axis=[0,0,1],sides=4){
    let u
    const rings=points.map((p,i)=>{
      const dir=normal(sub(points[Math.min(points.length-1,i+1)],points[Math.max(0,i-1)]))
      const v0=cross(dir,axis)
      u=Math.hypot(...v0)>.0001 ? normal(v0) : u||[1,0,0]
      const v=cross(dir,u)
      const ring=[]
      for(let j=0;j<sides;j++){
        const t=j*TAU/sides
        ring.push(add(p,add(mul(u,cos(t)*widths[i]),mul(v,sin(t)*depths[i]))))
      }
      return ring
    })
    this.rings(m,rings)
  }
  gem(m,c,rx,ry=rx,rz=rx){
    const [x,y,z]=c
    const points=[[x+rx,y,z],[x,y+ry,z],[x-rx,y,z],[x,y-ry,z]]
    for(let i=0;i<4;i++){
      this.tri(m,[x,y,z+rz],points[i],points[(i+1)%4])
      this.tri(m,[x,y,z-rz],points[(i+1)%4],points[i])
    }
  }
  halo(m,c,r,thick=.008,n=24,start=0,end=TAU,lean=0){
    const a=[],b=[]
    for(let j=0;j<=n;j++){
      const t=start+(end-start)*j/n
      const d=[sin(t),cos(t)*cos(lean),cos(t)*sin(lean)]
      a.push(add(c,mul(d,r-thick*.5)))
      b.push(add(c,mul(d,r+thick*.5)))
    }
    this.rings(m,[a,b],false,false)
  }
  finish(){
    const g=new T.BufferGeometry()
    const attr=(name,key,width,normalized=false)=>{
      const values=this.buffers[key].slice(0,width*this.count)
      g.setAttribute(name,new T.BufferAttribute(values,width,normalized))
    }
    attr('position','points',3)
    attr('color','colors',3)
    attr('aSurface','surfaces',3,true)
    attr('skinIndex','slots',4)
    attr('skinWeight','mix',4,true)
    g.computeVertexNormals()
    const n=g.getAttribute('normal').array,s=this.buffers.soft
    for(let i=0;i<n.length;i+=3){
      const dot=n[i]*s[i]+n[i+1]*s[i+1]+n[i+2]*s[i+2]
      if(dot<.34)continue
      const a=.59
      const x=n[i]*(1-a)+s[i]*a,y=n[i+1]*(1-a)+s[i+1]*a,z=n[i+2]*(1-a)+s[i+2]*a
      const inv=1/Math.hypot(x,y,z)
      n[i]=x*inv;n[i+1]=y*inv;n[i+2]=z*inv
    }
    spare=this.buffers
    this.buffers=null
    return {geometry:g,joints:this.joints,data:this.data,refs:0}
  }
}

// Per-vertex PBR values keep cloth and jewels in the same draw. A restrained
// studio reflection keeps the cool edge of the plate readable in dark rooms.
function varnish(shader){
  shader.uniforms.forgeMap={value:actorSurface(this)}
  const varyings='varying vec3 vPlate,vWorkshop,vBindNormal;\n'
  shader.vertexShader='attribute vec3 aSurface;\n'+varyings+shader.vertexShader
    .replace('#include <color_vertex>','#include <color_vertex>\nvPlate=aSurface*vec3(1.,1.,4.); vWorkshop=position; vBindNormal=abs(normal);')
  shader.fragmentShader='uniform sampler2D forgeMap;\n'+varyings+shader.fragmentShader
    .replace('#include <roughnessmap_fragment>',`
      // The skinned mesh has no UV seams. Triplanar weights and coordinates
      // come from the bind pose, keeping the same nick on a moving blade.
      vec3 axes=vBindNormal*vBindNormal;
      axes*=axes;
      axes/=max(.001,axes.x+axes.y+axes.z);
      vec3 tile=vWorkshop*1.91;
      vec4 side=texture2D(forgeMap,tile.zy)*2.-1.;
      vec4 top=texture2D(forgeMap,tile.xz)*2.-1.;
      vec4 front=texture2D(forgeMap,tile.xy)*2.-1.;
      vec2 marks=side.ba*axes.x+top.ba*axes.y+front.ba*axes.z;
      float steel=smoothstep(.23,.48,vPlate.y);
      float woven=smoothstep(.49,.78,vPlate.x);
      float polish=steel*marks.x;
      float thread=woven*marks.y;
      float roughnessFactor=clamp(vPlate.x-.19*polish+.11*thread,.19,.98);
      diffuseColor.rgb*=1.+.35*polish+.26*thread;
    `)
    .replace('#include <metalnessmap_fragment>',`
      float metalnessFactor=clamp(vPlate.y+.14*polish,0.,1.);
    `)
    .replace('#include <normal_fragment_maps>',`
      // Project the metal relief into the deformed surface's tangent plane.
      // Limit slope at grazing angles and on strongly stretched skin.
      vec3 slope=vec3(0.,side.g,side.r)*axes.x+vec3(top.r,0.,top.g)*axes.y+
                 vec3(front.r,front.g,0.)*axes.z;
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 rx=cross(dy,normal),ry=cross(normal,dx);
      vec3 tilt=(rx*dot(dFdx(vWorkshop),slope)+ry*dot(dFdy(vWorkshop),slope)) /
                max(1.e-8,abs(dot(dx,rx)));
      normal=normalize(normal+tilt*(.13*steel*inversesqrt(1.+dot(tilt,tilt))));
    `)
    .replace('#include <opaque_fragment>',`
      vec3 plateEye = isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
      float rim = 1.0 - abs(dot(normal, plateEye));
      vec3 refl = reflect(-plateEye,normal);
      float angle = refl.y + .21*refl.x;
      float sheet = smoothstep(.04,.33,angle) * (1.0-smoothstep(.36,.69,angle));
      float strip = smoothstep(.81,.96,abs(refl.x)) * smoothstep(-.74,.15,angle);
      float edge = rim*rim;
      vec3 pale = vec3(.34,.65,1.0);
      vec3 temper = mix(vec3(.35,.36,.49),vec3(1.0,.79,.53),max(0.0,refl.x));
      outgoingLight += diffuseColor.rgb * (vPlate.z+.121);
      #ifdef USE_ENVMAP
        // Let the chamber's actual environment supply most of the highlights.
        float studio=.53;
      #else
        float studio=1.;
      #endif
      outgoingLight += (diffuseColor.rgb+.079) * sheet * vPlate.y * .97 * studio;
      outgoingLight += temper * strip * (.078+vPlate.y*.71) * studio;
      outgoingLight += (pale + diffuseColor.rgb) * edge * (.059+.31*vPlate.y);
      outgoingLight += diffuseColor.rgb * edge * smoothstep(.54,.92,vPlate.x) * .42;
      #include <opaque_fragment>
    `)
}

export function cast(template,root,name,reach=3.25){
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})
  mat.onBeforeCompile=varnish
  const mesh=new T.SkinnedMesh(template.geometry,mat)
  mesh.name=name
  mesh.castShadow=true;mesh.receiveShadow=true
  root.add(mesh)
  const named=Object.create(null)
  const bones=[]
  for(const def of template.joints){
    const b=named[def.name]=new T.Bone()
    b.position.fromArray(def.pos)
    b.rotation.order='YXZ'
    b.name=def.name
    if(def.parent===null)mesh.add(b)
    else bones[def.parent].add(b)
    bones.push(b)
  }
  mesh.updateMatrixWorld(true)
  const skeleton=new T.Skeleton(bones)
  mesh.bind(skeleton)
  // A conservative sphere covers the longest sword swing and cloth sweep.
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.95,0),reach)
  return {mesh,mat,b:named,skeleton}
}
