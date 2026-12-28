// Lightweight cutaway architecture. A close camera can see the tops of
// obstructing walls. Collision and lines of sight still come from the room.
import {hash,random,ROUTES} from './descent.js'
import {cellCenter,blocked,segment} from './maze.js'

const TAU=Math.PI*2
const themes=[
  ['#0c1123','#567395','#ffb85c','#bc3e4d','#6fddee'],
  ['#071422','#487870','#ffc370','#118378','#88ffc6'],
  ['#1a0c1a','#a24637','#ffae4e','#9d1c2d','#ff8e49'],
  ['#100e2f','#604375','#f9bc77','#4b2164','#d8a0ff']
]
const rock=['#425367','#293445','#192337','#29374b','#394353','#526075','#607189','#313950']
const metal=['#dbab66','#6a482d','#8f5b36','#a87945','#bc9146','#ecc47b','#bb8b56','#967444']
const tile=['#283446','#313f53','#2e394b','#273449','#344156','#263247','#28354a','#364457']
const tones=['#ffc065','#7cfde4','#d7a6ff']

function pieces(room,rng){
  const walls=[],towers=[]
  const column=(x,z,side)=>towers.push({x,z,side,r:.54,h:6.2+rng()*1.7,flame:true})
  // Every bay has an inward-facing normal. A row of pillars brackets
  // the hanging pennants instead of obstructing travel along the edge.
  for(let side=0;side<4;side++){
    const axis=side%2,sign=side<2?1:-1
    const span=axis?room.rz:room.rx
    const segments=Math.ceil(span/2.6),half=span/segments
    const edge=(axis?room.rx:room.rz)+.34
    const xy=u=>axis?{x:-sign*edge,z:u}:{x:u,z:-sign*edge}
    for(let i=0;i<segments;i++){
      const p=xy((i*2+1)*half-span)
      walls.push({...p,axis,sign,half,wide:i%2===0})
      const q=xy(i*2*half-span)
      column(q.x,q.z,side)
    }
  }
  const stones=[]
  for(const part of room.walls||[]){
    const {x,z,hx,hz}=part,axis=hx<hz
    for(let i=0;i<3;i++){
      const f=(i-1)*2/3
      const u=x+(axis?0:hx*f),v=z+(axis?hz*f:0)
      stones.push({x:u,z:v,hx:axis?hx:hx/3,hz:axis?hz/3:hz,center:i===1,part})
    }
  }
  return {walls,towers,stones}
}

function bay(g,o,t){
  const {x,z,axis,sign,half:l}=o
  const p=(u,y,d=0)=>g.project(x+(axis?d*sign:u),y,z+(axis?u:d*sign))
  const a=p(0,2)
  if(a.depth<1||a.x< -g.focal*5/a.depth||a.x>g.w+g.focal*5/a.depth)return
  const panel=(w,h,base,depth,tone,edge)=>g.face([p(-w,base,depth),p(w,base,depth),
    p(w,h,depth),p(-w,h,depth)],tone,edge)
  const arch=(w,height,base,depth,fill,rim,width)=>{
    const q=[p(-w,base,depth),p(-w,height*.63,depth)]
    for(let i=-3;i<=3;i++){
      const f=i/4
      q.push(p(w*f,height*(1-.24*Math.abs(f)-.13*f*f),depth))
    }
    q.push(p(w,height*.63,depth),p(w,base,depth))
    g.face(q,fill,rim,width)
  }
  panel(l+.04,6.8,0,0,'#172335')
  panel(l,.76,0,.08,'#253040','#475573')
  panel(l,6.95,6.53,.13,'#3c4a63','#a17c51')
  arch(l*.87,6.43,.78,.12,'#243448','#3c5366',2)
  arch(l*.77,6.11,.81,.17,'#0b1221','#78634d',1.2)
  if(o.wide){
    arch(l*.46,5.81,1.32,.21,t[4]+'49',t[4],1)
    for(const i of [-1,0,1])g.line([p(i*l*.23,1.3,.22),p(i*l*.23,5.78-Math.abs(i)*.91,.22)],'#0b192c',1.7)
    for(const height of [2.2,3.75])g.line([p(-l*.47,height,.24),p(l*.47,height,.24)],'#10192c',1.4)
    g.glow(x,3.12,z,2.28,t[4],.19)
  }else{
    const w=l*.32
    g.face([p(-w,6,.25),p(w,6,.25),p(w,2.7,.25),p(0,2.1,.25),p(-w,2.7,.25)],t[3],'#b07c50',1)
    g.face([p(0,5.36,.27),p(.38,4.1,.27),p(0,3.14,.27),p(-.38,4.1,.27)],'#632433','#ffd88c',1)
    g.line([p(-.49,4.1,.3),p(.49,4.1,.3)],'#ffe39f',1)
  }
}

function tower(g,o,t,cut){
  const {x,z,r}=o,h=cut?.45:o.h
  g.column(x,z,r*1.18,0,.28,rock,8,'#52627b')
  g.column(x,z,r*1.07,.28,.34,metal,8,'#a78546')
  if(cut)return
  g.column(x,z,r,.34,h-.57,rock,8,'#334359',.82)
  g.column(x,z,r*.93,h-.57,h-.44,metal)
  g.column(x,z,r*.93,h-.44,h,rock,8,'#5f687a',1.37)
  g.column(x,z,r*.85,h,h+1.84,rock,8,null,0)
  if(!o.flame)return
  const side=o.side,sign=side<2?1:-1
  const u=x+(side%2?sign*.67:0),v=z+(side%2?0:sign*.67),y=2.1
  const wiggle=Math.sin(g.time*8+x)+Math.cos(g.time*11+z)
  g.column(u,v,.14,y-.7,y,metal,6,null,1.74)
  g.glow(u,y+.23,v,1.8+wiggle*.07,'#ff7839',.42)
  g.glow(u,y+.23,v,.89,'#ffcb50',.61)
  g.gem(u,y+.21,v,.135,.47+wiggle*.048,'#ffc352','#fff6d1',g.time*2)
}

function stone(g,o,t,cut){
  const {x,z,hx,hz}=o
  const h=cut?.42:3.25
  g.box(x,z,hx,hz,0,h,'#2c384d','#1c293a','#455169','#121d2b')
  g.box(x,z,hx+.022,hz+.022,h-.24,h-.15,'#9b7350','#675643','#d1a15d')
  g.box(x,z,hx+.06,hz+.06,h,h+.14,'#485871','#1d2538','#67738a','#142737')
  if(!cut&&o.center)g.gem(x,h+.38,z,.16,.36,t[4],'#ffefbd',g.time*.5)
}

function compass(g,x,z,size){
  const p=g.project
  g.arc(x,z,size,.02,'#030d1940','#805e3d',2)
  for(const f of [.9,.97])g.arc(x,z,size*f,.03,null,'#daaa69aa',.9)
  for(let i=0;i<16;i++){
    const a=TAU*i/16
    const at=(angle,r)=>p(x+Math.sin(angle)*size*r,.035,z+Math.cos(angle)*size*r)
    const tip=at(a,i%2?.46:.84),hub=p(x,.035,z)
    g.face([hub,at(a-.18,.18),tip],'#c59d64a1')
    g.face([hub,tip,at(a+.18,.18)],'#6657479e','#ae834ba6',.62)
    g.line([at(a,.89),at(a,.98)],'#f9d686',1.8)
  }
}

function portal(g,x,z,color,open){
  const p=g.project
  const frame=(w,h,fill,s,t)=>{
    const q=[p(x-w,0,z),p(x-w,h*.56,z),p(x-w*.76,h*.81,z),p(x,h,z),
      p(x+w*.76,h*.81,z),p(x+w,h*.56,z),p(x+w,0,z)]
    g.face(q,fill,s,t)
  }
  frame(1.77,4.02,'#0a1221','#c19755',3)
  frame(1.48,3.69,open?color+'73':'#1c1428',color,2)
  g.arc(x,z,1.69,.08,color+'25',color,2)
  g.gem(x,1.72+Math.sin(g.time*2)*.15,z,.34,.71,color,'#fff7d1',g.time)
  if(open)g.glow(x,1.6,z,2.95,color,.35)
}

export function prop(g,x,z,kind,color,active=false){
  if(kind==='urn'){
    g.column(x,z,.31,0,.6,rock,8,null,1.43)
    g.column(x,z,.443,.6,.7,metal)
    g.column(x,z,.43,.7,1.07,rock,8,'#111522',.65)
    g.column(x,z,.31,1.04,1.13,metal,8,'#161426')
    return
  }
  g.arc(x,z,1.24,.075,color+'21',color,1.55)
  if(kind==='chest'){
    g.box(x,z,.82,.45,0,.87,'#743438','#461a28','#ad5545','#dba456')
    g.box(x,z,.85,.49,.8,1.08,'#63312e','#3e1f25','#815344','#fcca67')
    for(const dx of [-.62,0,.62])g.box(x+dx,z,.06,.52,.04,1.1,'#f4d377','#9b582d','#ffda78')
    g.glow(x,.98,z,1.5,color,.35)
    return
  }
  g.column(x,z,.6,0,.26,rock,8,'#536078')
  g.column(x,z,.38,.26,1.04,rock,8,'#59617f',.88)
  g.column(x,z,.54,1,1.12,metal,8,'#86602a')
  const a=g.time*1.35
  const y=1.81+Math.sin(a*2)*.11
  g.gem(x,y,z,.28,.49,color,active?'#ffffff':'#dddad1',a)
  g.glow(x,y,z,active?2.47:1.39,color,active?.65:.36)
}

export function makeCourt(room){
  const rng=random(hash(room.seed,'low-court'))
  const theme=themes[room.biome]||themes[0]
  const {walls,towers,stones}=pieces(room,rng)
  const tiles=[]
  const cols=Math.ceil(room.rx),rows=Math.ceil(room.rz)
  const hx=room.rx/cols,hz=room.rz/rows
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
    const x=-room.rx+(j*2+1)*hx,z=-room.rz+(i*2+1)*hz
    tiles.push({x,z,color:tile[Math.floor(rng()*tile.length)],r:rng()})
  }
  const stars=Array.from({length:90},()=>[rng(),rng(),.5+rng()])
  const towersInDistance=Array.from({length:35},(_,i)=>[i/35,.07+rng()*.26,.01+rng()*.04])
  const sky=(g,yaw)=>{
    const {ctx:c,w,h}=g
    const horizon=h*.5-Math.tan(g.camera.pitch)*g.focal
    const backdrop=c.createLinearGradient(0,0,0,Math.max(120,horizon+h*.16))
    backdrop.addColorStop(0,theme[0]);backdrop.addColorStop(1,theme[1])
    c.fillStyle=backdrop;c.fillRect(0,0,w,h)
    const offset=yaw/TAU
    const wrap=x=>x-Math.floor(x)
    c.fillStyle='#fff9dfab'
    for(const [a,b,k] of stars)c.fillRect(w*wrap(a-offset),Math.max(0,horizon)*b,k,k)
    for(const [a,b,k] of towersInDistance){
      const x=w*(wrap(a-offset+.07)*1.2-.1),y=horizon-b*h
      c.fillStyle='#0a1524aa'
      c.beginPath();c.moveTo(x-k*w,horizon+h*.19)
      c.lineTo(x-k*w,y+.1*h);c.lineTo(x-k*w*.65,y+.1*h)
      c.lineTo(x,y);c.lineTo(x+k*w*.65,y+.1*h);c.lineTo(x+k*w,y+.1*h)
      c.lineTo(x+k*w,horizon+h*.19);c.fill()
    }
  }
  return (g,d,s,queue,yaw)=>{
    const {hero:b}=d,t=theme,p=g.project
    const span=room.maze?29:55,cam=g.camera
    sky(g,yaw)
    g.floor(0,0,room.rx+.4,room.rz+.4,-.03,'#111c2a')
    for(const q of tiles){
      const {x,z}=q
      if(room.maze&&Math.hypot(b.x-x,b.z-z)>span)continue
      const m=p(x,0,z)
      if(m.depth<.1||Math.abs(m.x-g.w*.5)*m.depth>g.w*.5*m.depth+g.focal*2.2)continue
      g.floor(x,z,hx-.014,hz-.014,0,q.color,'#111d2c',.85)
      g.line([p(x-hx+.04,.01,z-hz+.04),p(x+hx-.04,.01,z-hz+.04),
        p(x+hx-.04,.01,z+hz-.04)],'#aecad335',.78)
      if(q.r>.48){
        const u=x+hx-.32,v=z+hz-.32
        g.face([p(u,.012,v-.12),p(u+.12,.012,v),p(u,.012,v+.12),p(u-.12,.012,v)],'#b4834f82')
      }
    }
    if(room.maze){
      for(let i=0;i<25;i++){
        const {x,z}=cellCenter(i)
        if(Math.hypot(x-b.x,z-b.z)<13)compass(g,x,z,1.7)
      }
    }else{
      compass(g,0,0,Math.min(6,room.rx*.45))
      for(const side of [-1,1]){
        const x=side*2.38
        g.line([p(x,.02,room.rz),p(x,.02,5.47)],'#d8a85bcc',1.72)
        g.line([p(x,.02,-room.rz),p(x,.02,-5.47)],'#d8a85bcc',1.72)
        for(const z of [-room.rz+.9,room.rz-.9]){
          g.line([p(-room.rx,.02,z),p(room.rx,.02,z)],'#ebb66277',1.42)
        }
      }
    }
    const inner=(x,z)=>Math.hypot(x-b.x,z-b.z)<span
    // Keep the world edges behind gameplay. The cutaway also works when
    // the camera is outside the walkable court.
    for(const o of walls){
      if((o.axis?cam.x-o.x:cam.z-o.z)*o.sign>0&&inner(o.x,o.z))bay(g,o,t)
    }
    for(const o of towers){
      if(!inner(o.x,o.z))continue
      const m=p(o.x,2,o.z)
      if(m.depth<2||m.x< -g.w*.33||m.x>g.w*1.33)continue
      const sign=o.side<2?1:-1
      if((o.side%2?cam.x-o.x:cam.z-o.z)*sign<0)continue
      tower(g,o,t,false)
    }
    for(const o of stones){
      if(!inner(o.x,o.z))continue
      const short=segment(b,cam,o.part,.71)<1||p(o.x,0,o.z).depth<p(b.x,0,b.z).depth-1.5
      queue(o,()=>stone(g,o,t,short))
    }
    for(const o of room.pillars){
      const dx=cam.x-b.x,dz=cam.z-b.z
      const along=Math.max(0,Math.min(1,((o.x-b.x)*dx+(o.z-b.z)*dz)/(dx*dx+dz*dz)))
      const cut=Math.hypot(b.x+along*dx-o.x,b.z+along*dz-o.z)<o.r+.72
      g.arc(o.x,o.z,o.r*1.6,.01,'#060c187a',null)
      queue(o,()=>tower(g,{...o,h:6.7},t,cut))
    }
    const special=(o,kind,tint,lit=false)=>{
      if(!blocked(room,b,o))queue(o,()=>prop(g,o.x,o.z,kind,tint,lit))
    }
    if(s.name==='loot')special(s.loot,'chest','#ffd674')
    if(s.name==='trader')special({x:0,z:1},'smith','#ffbc65',true)
    if(s.name==='gates')for(const o of room.gates){
      if(cam.z>o.z)portal(g,o.x,o.z,ROUTES[o.type].color,true)
    }
    if(s.name==='puzzle')room.tones.forEach((o,i)=>special(o,'tone',tones[i],s.played.includes(i)))
    if(room.maze){
      room.seals.forEach((id,i)=>special(cellCenter(id),'tone',tones[i],s.excursion.seals.includes(i)))
      if(!s.excursion.cache)special(cellCenter(room.secret),'chest','#ffc44b')
      const exit={x:0,z:-24.25}
      if(!blocked(room,b,exit)&&cam.z>exit.z)portal(g,0,exit.z,'#64eedc',s.excursion.seals.length===3)
    }
  }
}
