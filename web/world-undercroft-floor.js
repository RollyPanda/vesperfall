import {TAU,mix,mul,Frame,origin} from './world-masonry.js'
import {gold,ink} from './world-undercroft-light.js'

export function pavement(g){
  const {floor,p,horizon,rng,bronze,trim,light}=g
  const X=g.rx+2.56,Z=g.rz+2.9
  // Courses of blue marble, bevelled to catch the light at the joints.
  const nx=Math.round(X/1.34),nz=Math.round(Z/1.34),w=X/nx,d=Z/nz
  for(let j=-nz;j<nz;j++)for(let i=-nx;i<nx;i++){
    const x=(i+.5)*w,z=(j+.5)*d
    const c=mul(mix(p.dark,p.stone,(i+j)&1?.34:.64),rng(.73,1.15))
    const tile=(y,t)=>[[x-w*.5+t,y,z+d*.5-t],[x+w*.5-t,y,z+d*.5-t],
      [x+w*.5-t,y,z-d*.5+t],[x-w*.5+t,y,z-d*.5+t]]
    // Keep the mortar in small patches as well. A chamber-wide coplanar
    // underlay can win the depth test at grazing angles on mobile GPUs.
    horizon.face(tile(-.079,0),ink)
    const top=tile(0,.018)
    floor.join(tile(-.05,.009),top,mul(c,.27),mul(c,1.19))
    floor.face(top,c)
    if(rng()<.34){
      let v=[x+rng(-.51,.51),.002,z-d*.5+.018]
      const slope=rng(-.25,.25)
      for(let k=0;k<4;k++){
        const u=[v[0]+slope*.25+rng(-.072,.072),.002,v[2]+rng(.03,.205)]
        const t=(4-k)*.005
        trim.quad(v,[v[0]+t,.002,v[2]],[u[0]+t*.72,.002,u[2]],u,mul(c,.22))
        v=u
      }
    }
  }
  const darkGold=mul(gold,.28)
  const at=(r,t,y=.014)=>[Math.sin(t)*r,y,Math.cos(t)*r]
  // Inlaid bronze quatrefoil echoing the eight ribs above the crossing.
  const R=3.56
  trim.disc(0,.008,0,R,.354,ink,72)
  for(const [r,k] of [[R+.34,.026],[R+.192,.064],[R-.199,.046],[R-.31,.027],[.91,.043],[.61,.08]]){
    bronze.disc(0,.012,0,r,k,gold,72)
  }
  for(let j=0;j<24;j++){
    const a=j*TAU/24
    trim.disc(0,.015,0,R,.039,darkGold,4,a+.039,a+TAU/24-.039)
    bronze.quad(at(R-.139,a),at(R,a+.023),at(R+.139,a),at(R,a-.023),gold)
    if(j%3)continue
    for(const s of [-1,1]){
      const point=(r,t,y)=>at(r,a+t*s,y)
      bronze.tri(point(.394,0),point(1.41,.239),point(2.95,0),s===1?p.brass:darkGold)
      trim.tri(point(.68,0,.016),point(1.42,.165,.016),point(2.58,0,.016),ink)
      light.tri(point(.93,0,.019),point(1.43,.053,.019),point(2.13,0,.019),mul(p.magic,s===1?.21:.47))
      for(let k=0;k<9;k++){
        const path=(t,d)=>point(.56+2.59*t,Math.sin(t*Math.PI)*.471+d,.018)
        bronze.quad(path(k/9,.016),path(k/9,-.016),path((k+1)/9,-.016),path((k+1)/9,.016),gold)
      }
    }
  }
  for(let i=0;i<4;i++){
    g.put(new Frame(0,0,0,i*TAU/4))
    const r=i%2?g.rx:g.rz
    for(const s of [-1,1]){
      const x=s*1.89
      for(const d of [-.089,.087]){
        trim.quad([x+d,.013,3.48],[x+d+.023,.013,3.48],[x+d+.023,.013,r],[x+d,.013,r],darkGold)
      }
      for(let z=3.96;z<r;z+=1.67){
        bronze.quad([x-.084,.016,z],[x,.016,z+.19],[x+.084,.016,z],[x,.016,z-.19],gold)
      }
    }
  }
  g.put(origin)
  // Fragments of fallen glass accumulate along the wall and column bases.
  for(let i=0;i<(g.high?72:32);i++){
    const a=rng(0,TAU),edge=i%3!==0
    const x=edge?Math.sin(a)*g.rx:rng(-g.rx,g.rx),z=edge?Math.cos(a)*g.rz:rng(-g.rz,g.rz)
    const axis=Math.abs(x/g.rx)>Math.abs(z/g.rz)
    const u=edge&&axis?Math.sign(x)*(g.rx-.63):x,v=edge&&!axis?Math.sign(z)*(g.rz-.63):z
    for(let j=0;j<(edge?15:7);j++){
      const X=u+rng(-1,1),Z=v+rng(-1,1)
      const w=rng(.014,.072),s=rng(0,TAU),dx=w*Math.cos(s),dz=w*Math.sin(s)
      const c=mul(mix(gold,p.magic,rng()),rng(.24,.78))
      trim.tri([X-dx,.002,Z-dz],[X+dz*.54,.009,Z-dx*.54],[X+dx,.004,Z+dz],c)
    }
  }
}
