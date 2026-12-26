import {TAU,Frame,origin,mul,mix,plus,clamp,color,lerp} from './world-masonry.js'
import {glare} from './world-arcade.js'

const sides=[-1,1]
const st=[[0,0],[1,.43],[.5,1]]
// Each terminal limb ends in its own wind-swept, two-tone crown. The
// clustered tips break the outline without thousands of separate meshes.
function canopy(g,center,w,h){
  const {p,rng,foliage:b,high}=g
  const [cx,cy,cz]=center
  const moon=mix(p.roof,p.haze,.084)
  const warmth=clamp(.53+cy*.057+cx*.023)
  const sunset=mix(moon,mix(p.leaf,p.bud,rng(.02,.46)),warmth*.77)
  const shade=mix(p.leaf,moon,.84)
  const k=high?9:6
  const ring=[]
  const sky=mul(mix(sunset,p.bud,.14),rng(1.12,1.62))
  for(let j=0;j<k;j++){
    const a=TAU*j/k,r=rng(.69,1.01)*w
    ring.push([cx+r*Math.sin(a),cy+rng(-.22,.21)*h,cz+.78*r*Math.cos(a)])
  }
  for(let j=0;j<k;j++){
    const a=ring[j],c=ring[(j+1)%k]
    const tint=mul(mix(shade,sunset,.59),rng(.47,1.35))
    b.tri(a,c,[cx+w*.19,cy+h*.61,cz-h*.12],[tint,tint,sky],[[0,.5],[1,.51],[.5,.27]])
    b.tri(c,a,[cx-w*.076,cy-h*.59,cz],[shade,tint,mul(p.bark,1.09)],[[0,.53],[1,.54],[.5,.15]])
  }
  const n=high?61:24
  for(let j=0;j<n;j++){
    const a=rng(0,TAU),e=rng(-.72,1.19),r=w*Math.cos(e)*rng(.72,1.26)
    const dx=Math.sin(a),dz=Math.cos(a),d=w*rng(.062,.23)
    const x=cx+dx*r,y=cy+h*Math.sin(e),z=cz+dz*r*.81
    const tint=mul(mix(shade,sunset,clamp((e+.86)*.61)),rng(.58,1.44))
    const light=mix(tint,sky,rng(.08,.51))
    b.tri([x-dz*d,y,z+dx*d],[x+dz*d,y+d*.19,z-dx*d],
      [x+dx*d*1.19,y+d*rng(-1.54,1.27),z+dz*d*1.19],[tint,tint,light],st)
    if(j%2===0){
      const X=x+dx*d,Y=y+d*.56,Z=z+dz*d
      b.tri([X-.49*d,Y,Z],[X+.51*d,Y,Z],[X,Y-.92*d,Z+.42*d],[light,tint,tint],st)
    }
  }
}
function tree(g,f,scale){
  const {p,rng,horizon:b,biome,high}=g
  g.put(f)
  const P=(x,y,z)=>[scale*x,scale*y,scale*z]
  const root=P(0,-.51,0),t0=P(-.29,.85,.06),t1=P(.31,2.11,.13),t2=P(.16,2.97,-.12)
  const bark=mul(p.bark,1.64)
  const limb=(a,c,r,R)=>b.shaft(a,c,scale*r,scale*R,bark,6)
  limb(root,t0,.73,.447);limb(t0,t1,.467,.304);limb(t1,t2,.354,.23)
  for(let j=0;j<6;j++){
    const a=TAU*j/6
    const L=rng(.93,1.53),x=Math.sin(a),z=Math.cos(a)
    const node=P(x*L,0,z*L)
    limb(t0,node,.223,.137);limb(node,P(x*L*1.44,-.14,z*L*1.56),.147,0)
  }
  const n=high?8:6
  for(let j=0;j<n;j++){
    const a=TAU*j*.38197
    const x=Math.sin(a),z=Math.cos(a)
    const fork=j<3?t1:t2
    const lateral=j<4?rng(1.56,2.18):rng(.71,1.41)
    const level=2.43+j*.39+rng(-.23,.26)
    const first=P(x*lateral*.58+.29,level-.31,z*lateral*.89)
    const second=P(x*lateral*1.15-.07,level+.442,z*lateral)
    const end=P(x*lateral*1.48,level+1.33,z*lateral*1.32)
    limb(fork,first,.177,.121);limb(first,second,.129,.067)
    limb(second,end,.079,.034)
    canopy(g,end,scale*rng(.91,1.38),scale*rng(.56,.93))
    if(high||j%2===0){
      const spur=P(x*lateral+z*.96,level+rng(.03,.89),z*lateral-x*.83)
      limb(first,spur,.073,.031)
      canopy(g,spur,scale*rng(.78,1.32),scale*rng(.49,.98))
    }
  }
  g.put(origin)
}
function vine(g,x,y,z,h){
  const {p,rng,foliage:b}=g
  const n=Math.ceil(h/.197)
  let prev=[x,y,z]
  const bend=rng(-.62,.68)
  for(let j=1;j<=n;j++){
    const t=j/n,X=x+bend*t+.061*Math.sin(t*9+x),Y=y-h*t,Z=z+Math.cos(t*9+x)*.082
    const base=[X,Y,Z],sign=j%2===0?-1:1
    const w=rng(.09,.19)*(1.13-.51*t)
    const c=mul(mix(p.leaf,p.grass,rng(.03,.73)),rng(.49,1.41))
    const b1=[0,t],b2=[1,t+.31]
    b.tri(prev,[prev[0]+.046,prev[1],prev[2]],base,p.bark,[b1,b1,b1])
    b.quad(base,[X+w*sign,Y+.011,Z+w*.26],[X+w*1.72*sign,Y-w*1.37,Z+w*.73],[X+w*.33*sign,Y-w*.91,Z+w*.62],[p.dark,c,mul(c,1.71),c],[b1,b2,b2,b2])
    prev=base
  }
}
function crystal(g,f,r,h,hot=false){
  const {p,rng,horizon:m,halo,light}=g
  g.put(f)
  const N=5
  const points=[]
  const bright=hot?p.fire:p.magic
  const base=hot?mix(p.roof,p.leaf,.19):mix(p.roof,p.leaf,.42)
  const offset=rng(-.83,.83)
  const cap=[r*offset,h+.51*r,0],bottom=[-r*offset,-h*.34,.21*r]
  for(let j=0;j<N;j++){
    const a=j*TAU/N
    points.push([Math.cos(a)*r+r*offset*.53,h*.75+rng(-.25,.21)*r,Math.sin(a)*r])
  }
  for(let j=0;j<N;j++){
    const a=points[j],b=points[(j+1)%N]
    const c=mix(bright,base,rng(.1,.86))
    const top=mul(c,2.06)
    light.tri(a,b,cap,[c,c,top])
    light.tri(b,a,bottom,[c,mul(c,.58),base])
    light.tri(a,[a[0]+.031*r,a[1],a[2]+.015*r],cap,mul(bright,2.13))
  }
  glare(halo,0,h*.76,r,4*r,6*r,mul(bright,.43))
  g.put(origin)
}
function cascade(g,f,w,h){
  const {rng,p,mist:m,halo,biome}=g
  g.put(f)
  const c=biome===1?mix(p.haze,p.magic,.65):p.fire
  for(let j=0;j<19;j++){
    const x=rng(-.45,.45)*w,a=rng(.018,.129)*w,y=rng(-.37,.18)
    const z=rng(-.18,.17),dx=rng(-.21,.21)
    const color=mul(c,rng(.12,.57))
    m.quad([x,y,z],[x+a,y,z],[x+a+dx,-h,z+.43],[x+dx,-h,z+.43],
      [color,color,mul(color,.06),mul(color,.06)],[[x,0],[x+a,0],[x+a,3],[x,3]])
  }
  glare(halo,0,-.5,.24,w*3.2,w*4.9,mul(c,.44))
  g.put(origin)
}
function foundry(g){
  const {p,rx,rz,rng,horizon:m,trim,light,high}=g
  for(const s of sides){
    for(let j=0;j<3;j++){
      const ground=new Frame(s*(rx+7),.11,(j-1)*rz*.73,-s*Math.PI*.5)
      g.put(ground)
      m.box(0,-33,0,3.7,39,3.7,p.roof,3.4,3.4)
      for(let k=0;k<4;k++){
        m.cyl(0,6+k*2,0,1.76,2.16,1.49,p.roof,8)
        trim.cyl(0,6+k*2,0,1.89,.213,1.89,p.brass,8)
        light.cyl(0,6.23+k*2,0,1.78,.161,1.76,mul(p.fire,2.17),8)
      }
      cascade(g,ground.at(0,5.73,1.81),1.66,21)
      // Sagging iron links hanging from the foundry's hoist beams.
      g.put(ground)
      const d=rz*.31
      for(let a=-d;a<d;a+=.34){
        const y=8.93-3.46*(1-(a/d)**2)
        trim.loop(a,y,3.11,.24,.082,p.dark,8)
      }
    }
    for(let j=0;j<9;j++){
      const f=new Frame(s*(rx+rng(1.43,3.1)),0,rng(-rz,rz),-s*1.571)
      crystal(g,f,.52,rng(1.13,3.39),true)
    }
  }
}
function ether(g){
  const {p,rx,rz,rng,horizon:m,light,high}=g
  for(const s of sides){
    for(let j=0;j<(high?9:5);j++){
      const r=rng(.47,1.73),h=r*rng(2.16,4.23)
      const f=new Frame(s*(rx+rng(2.5,12)),rng(3,15),rng(-rz*1.34,rz*1.62),-s*.97)
      crystal(g,f,r,h)
      g.put(f)
      const c=mul(p.brass,1.31)
      trimOrbit(g,f,r)
    }
    for(let j=0;j<4;j++){
      const f=new Frame(s*(rx+1.83),0,(j-1.5)*rz*.48,-s*1.571)
      crystal(g,f,.647,rng(2.4,4.1))
    }
  }
  g.put(origin)
}
function trimOrbit(g,f,r){
  const {p,trim,light}=g
  g.put(f)
  trim.disc(0,0,0,r*1.31,.072,mul(p.brass,1.41),24)
  light.disc(0,.164,0,r*1.52,.016,mul(p.magic,1.41),24)
  g.put(origin)
}
export function gardens(g){
  const {p,rx,rz,biome,rng,boss,home,high,horizon:m}=g
  if(biome===2)foundry(g)
  else{
    for(const s of sides){
      // Framing crowns flank the two apertures, roots over the outside dais.
      const f=new Frame(s*Math.min(rx-.42,10.68),.67,-rz-1.1,-s*.78)
      // Root terraces fill the gap behind the nave parapet.
      g.put(f)
      m.cyl(0,-22,0,2.31,21.84,1.86,p.dark,8)
      m.cyl(0,-.29,0,1.91,.27,2.07,p.stone,8)
      tree(g,f,rng(.97,1.29))
      for(let i=0;i<(high?3:2);i++){
        const z=(i===2?.9:i?.37:-.44)*rz+rng(-.71,.71)
        const t=new Frame(s*(rx+2.41),-.02,z,-s*1.57)
        g.put(t)
        m.box(0,-27,0,3.02,27,3.33,p.dark)
        m.box(0,-.39,0,3.47,.42,3.51,p.stone)
        tree(g,t,rng(.66,biome===1?1.36:1.12))
      }
      if(biome===1){
        for(let i=0;i<(high?27:13);i++){
          const t=new Frame(s*(rx+4.1),0,0,-s*1.571)
          g.put(t)
          const z=rng(-rz*1.14,rz*1.14)
          vine(g,z,rng(7,11),1.23,rng(2,6))
        }
        for(let i=0;i<3;i++){
          const f=new Frame(s*(rx+5.1),rng(4.26,9.33),rz*(i-1)*.93,-s*1.571)
          g.put(f)
          m.box(0,-.74,0,2.44,.74,2.91,p.stone)
          cascade(g,f.at(0,0,1.57),1.84,22)
        }
      }
    }
    if(biome===3)ether(g)
  }
  g.put(origin)
}
