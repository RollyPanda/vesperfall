// Stage coordinates match art/cover.webp. The backing illustration is never
// sampled, warped or redrawn. All light, water and wind live on a separate layer.
const W=1672,H=941
const {sin,cos,PI}=Math
const loop=x=>x-Math.floor(x)
const smooth=x=>x*x*(3-2*x)
const fade=u=>sin(PI*u)**2
const seed=n=>loop(sin(n*41.81+7.1)*35213.17)

function sprite(w,h,painter){
  const tile=document.createElement('canvas')
  tile.width=w;tile.height=h
  painter(tile.getContext('2d'),w,h)
  return tile
}

function glow(rgb){
  return sprite(96,96,c=>{
    const brush=c.createRadialGradient(48,48,0,48,48,48)
    for(const [i,a] of [[0,1],[.14,.66],[.42,.22],[.72,.06],[1,0]])
      brush.addColorStop(i,'rgba('+rgb+','+a+')')
    c.fillStyle=brush
    c.fillRect(0,0,96,96)
  })
}

// A small cached cloud of softly layered noise. Drift the banks past one
// another instead of recomputing noise or blurring the scene every frame.
function mist(){
  return sprite(224,60,(c,w,h)=>{
    const samples=Float32Array.from({length:2048},(_,i)=>seed(i))
    function noise(x,y){
      const k=Math.floor(x)+64*Math.floor(y),u=smooth(loop(x)),v=smooth(loop(y))
      return (1-v)*((1-u)*samples[k]+u*samples[k+1])+v*((1-u)*samples[k+64]+u*samples[k+65])
    }
    const image=c.createImageData(w,h)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const nx=x/w,ny=y/h,i=4*(y*w+x)
      const v=ny+.24*noise(8*nx,ny)+.15*sin(12*nx)
      const value=.48*noise(6*nx,2*v+1)+.31*noise(14*nx,5*v+1)+.21*noise(42*nx,16*v+3)
      image.data[i]=161;image.data[i+1]=235;image.data[i+2]=240
      image.data[i+3]=Math.max(0,value-.28)*485*fade(nx)*fade(ny)
    }
    c.putImageData(image,0,0)
  })
}

const banks=[
  // center, span, depth, drift period, opacity
  [920,274,263,63,28,.29],[799,370,360,94,33,.20],
  [1037,435,215,80,27,.25],[864,561,350,102,23,.33],
  [742,702,410,125,21,.20],[993,689,322,95,24,.17],
  [1436,222,201,50,35,.21],[1497,565,187,58,23,.23]
]
const windows=[
  [1036,130,27],[1002,135,11],[988,177,23],[1060,229,71],
  [929,250,17],[1075,255,28],[783,398,17],[821,433,29],
  [874,447,10],[1028,398,17],[832,657,16]
]
const candles=[
  // painted wick, height
  [980,798,9],[987,805,7],[1005,788,16],[1028,804,8],[1091,738,8],
  [1499,737,12],[1522,719,18],[1501,660,10],[1532,613,9],[1569,590,9]
]

function landscape(c,art,t,x,y){
  for(let i=0;i<banks.length;i++){
    const [cx,cy,w,h,period,alpha]=banks[i]
    for(let side=0;side<2;side++){
      const u=loop(t/period+seed(i)+side*.5)
      const wind=(u-.5)*w*.74,depth=cy/100
      c.globalAlpha=alpha*fade(u)
      c.drawImage(art.mist,cx-w*.5+wind+x*depth,cy-h*.5+h*.11*sin(7*u+i)+y*depth,w,h)
    }
  }
  for(const [wx,wy,r] of windows){
    const glimmer=.55+.21*sin(t*1.63+wx)+.14*sin(t*3.06+wy)+.1*sin(t*4.4+wx)
    light(c,art.gold,wx,wy,r*.89,r,glimmer*.4)
    light(c,art.fire,wx,wy,r*1.33,r*1.75,glimmer*.23)
  }
  waterfall(c,art,t,908,464,9,113,9)
  waterfall(c,art,t,1043,410,-4,63,6)
}
function light(c,sprite,x,y,rx,ry,a){
  c.globalAlpha=a
  c.drawImage(sprite,x-rx,y-ry,2*rx,2*ry)
}
function waterfall(c,art,t,x,y,dx,h,w){
  light(c,art.ice,x,y+1,w*2.6,w*.87,.21+.12*sin(t*4+x)**2)
  c.strokeStyle='#beffff'
  for(let n=0;n<16;n++){
    const u=loop(t*(.56+seed(31*n)*.36)+seed(n*5))
    const p=u*u,q=Math.max(0,p-.2*seed(n+10))
    const left=x+w*(2*seed(n)-1)
    c.globalAlpha=(.13+.43*seed(3*n))*(1-p)
    c.lineWidth=.58+seed(n+5)*1.35
    c.beginPath()
    c.moveTo(left+dx*Math.sqrt(q),y+q*h)
    c.lineTo(left+dx*u,y+p*h)
    c.stroke()
  }
  light(c,art.ice,x+dx,y+h,w*5.4,w*3,.23+.11*sin(t*2.6+x))
  for(let n=0;n<5;n++){
    const u=loop(.47*t+.2*n)
    light(c,art.mist,x+dx+w*(2.3*seed(n)-1),y+h-20*u,19+u*17,8+7*u,.44*fade(u))
  }
}

function glint(c,x,y,r,a){
  c.globalAlpha=a;c.fillStyle='#fffde7'
  c.beginPath()
  c.moveTo(x-r,y);c.lineTo(x-.8,y-.8);c.lineTo(x,y-r*.72);c.lineTo(x+.8,y-.8)
  c.lineTo(x+r,y);c.lineTo(x+.8,y+.8);c.lineTo(x,y+r*.72);c.lineTo(x-.8,y+.8)
  c.fill()
}
function eclipse(c,art,t){
  const pulse=.5+.5*cos(t*.92)
  light(c,art.gold,1478,80,113,107,.16+pulse*.21)
  light(c,art.fire,1217,110,49,54,.13+.14*sin(t*.66)**2)
  // A single gleam rolls along the illuminated lip and dies in the fracture.
  const u=loop(t/16+.31),angle=3.48+2.19*u
  const px=1352+138*cos(angle),py=152+138*sin(angle)
  light(c,art.gold,px,py,55,49,.47*fade(u))
  glint(c,px,py,10,fade(u))
  for(let n=0;n<33;n++){
    const q=loop(t*(.1+.09*seed(n))+seed(n*8))
    const a=3.48+2.94*seed(n+23)
    const r=139+seed(3*n+4)*14+22*q
    const fx=1352+r*cos(a)+11*q,fy=152+r*sin(a)-15*q
    const s=seed(n*13)
    light(c,art.gold,fx,fy,3+5*s,3+6*s,fade(q)*.42)
    glint(c,fx,fy,1+s*2,fade(q)*.89)
  }
}

function birds(c,t,x,y){
  c.fillStyle='#091926'
  // Each group alternates between beating wings and gliding on thermals.
  for(let i=0;i<7;i++){
    const near=i<4
    const u=loop(t/(near?16:20)+(near?.48:.19)-.033*i)
    const px=(near?1096+509*u:947-306*u)+5*x
    const py=(near?126-63*sin(PI*u):136+60*u)+12*sin(i*4+6*u)+y*3
    const roll=.29*cos(8*u+i)+.14*sin(17*u)
    const s=near?8+5*seed(i):5+2*seed(i)
    const flap=sin(12*t+2.84*i)*smooth(Math.max(0,sin(2.13*t+i)))*.75
    c.save()
    c.translate(px,py);c.rotate(roll);c.scale(near?s:-s,s)
    c.globalAlpha=(near?.88:.58)*Math.min(1,3*fade(u))
    c.beginPath()
    c.moveTo(-1,flap-.35)
    c.quadraticCurveTo(-.24,flap*.43-.46,0,-.04)
    c.quadraticCurveTo(.46,flap*.68-.44,1,flap-.27)
    c.quadraticCurveTo(.48,flap*.67-.29,.17,.04)
    c.lineTo(.25,.1);c.lineTo(.05,.12);c.lineTo(-.18,.25)
    c.lineTo(-.13,.045)
    c.quadraticCurveTo(-.35,flap*.39-.24,-1,flap-.35)
    c.fill();c.restore()
  }
}

function candlesAndEmbers(c,art,t,x,y){
  for(const [wx,wy,h] of candles){
    const wind=sin(t*6.1+wx)*.9+sin(t*3.58+wy)+.6*sin(t*14.2+wx)
    const flicker=.62+.22*sin(6*t+wy)+.16*sin(11.8*t+wx)
    const w=h*.23,top=wy-h*(.88+flicker*.42)
    light(c,art.fire,wx,wy-h*.5,h*2.6,h*2.85,.35+flicker*.47)
    light(c,art.gold,wx,wy-h*.32,h*.95,h*1.23,.5+.39*flicker)
    c.fillStyle='#fff7c8';c.globalAlpha=.94
    c.beginPath();c.moveTo(wx+wind,top)
    c.bezierCurveTo(wx+wind+1,wy-h*.48,wx+2*w,wy,wx,wy)
    c.bezierCurveTo(wx-1.8*w,wy,wx-wind,wy-h*.52,wx+wind,top)
    c.fill()
  }
  light(c,art.fire,1122,925,74,17,.25+.08*sin(t*5.1))
  for(let n=0;n<37;n++){
    const [cx,cy]=candles[n%candles.length]
    const u=loop(t*(.115+.116*seed(61+n))+seed(n))
    const s=.5+.85*seed(n+3)
    const ex=cx+u*(60*seed(n*8)-26+x*14)+sin(t*1.95+n)*6*u
    const ey=cy-8-u*(50+147*seed(21*n))+y*7*u
    const a=fade(u)*(.65+.31*sin(n+t*4.6))
    light(c,art.fire,ex,ey,6*s,6*s,a*.81)
    c.fillStyle='#ffde8c';c.globalAlpha=a
    c.fillRect(ex-s*.5,ey-s*.5,s,s*1.84)
  }
}
function sword(c,art,t){
  const u=loop(.126*t+.49)
  const sx=1095-237*u,sy=543+198*u
  light(c,art.ice,sx,sy,48,40,.66*fade(u))
  glint(c,sx,sy,11,fade(u))
  for(let n=1;n<=17;n++){
    const p=loop(.31*t+seed(13*n)),q=seed(n)*.56+.23
    const x=1094-239*q+8*sin(n+t*2.85)*p,y=535+199*q-36*p
    light(c,art.ice,x,y,5,7,.72*fade(p))
    c.globalAlpha=.83*fade(p);c.fillStyle='#b5ffff'
    c.fillRect(x,y,1.37,1.54)
  }
}

// Red petals follow the wind above the steps. Their folds catch different
// amounts of light as they turn, with larger petals closer to the viewer.
function petals(c,t,x,y){
  for(let i=1;i<=11;i++){
    const p=loop(t*(.043+.032*seed(i))+seed(71*i))
    const sway=t*(1.15+.4*seed(5*i))+i
    const scale=5+8*seed(11*i)
    const px=702+937*p+2.1*x*scale+12*sin(sway)
    const py=826-203*seed(17*i)-117*sin(PI*p)+26*sin(sway*.82)+y*scale
    c.save()
    c.globalAlpha=.96*Math.min(1,5*fade(p))
    c.translate(px,py)
    c.rotate(.57*sin(sway)+.24*sin(sway*1.4)-.23)
    c.scale(scale,scale*(.57*sin(2.23*sway)+.21))
    c.fillStyle='#620f20'
    c.beginPath();c.moveTo(-1,0)
    c.bezierCurveTo(-.12,-.14,-.46,-1.13,.94,-.48)
    c.quadraticCurveTo(.46,.89,-1,0);c.fill()
    c.fillStyle=i%3===0?'#e44040':'#b32433'
    c.beginPath();c.moveTo(-.88,-.02)
    c.quadraticCurveTo(.21,-.28,.93,-.48)
    c.bezierCurveTo(.3,-.35,-.06,.38,-.88,-.02);c.fill()
    c.restore()
  }
}

export function createTwilight(scenery){
  const layer=document.createElement('canvas')
  layer.className='twilight';layer.hidden=true;layer.setAttribute('aria-hidden','true')
  const c=layer.getContext('2d')
  if(!c)return {setActive(){},dispose(){}}
  scenery.appendChild(layer)
  const quiet=matchMedia('(prefers-reduced-motion: reduce)')
  let art,frame=0,last=0,t=0,x=0,y=0,aimX=0,aimY=0,enabled=false,running=false

  function resize(){
    const w=scenery.clientWidth,h=scenery.clientHeight
    if(!w||!h)return
    const size=Math.max(w/W,h/H)
    const anchor=parseFloat(getComputedStyle(scenery).backgroundPositionX)/100
    const originX=(w-W*size)*anchor,originY=(h-H*size)*.5
    // Skip unused pixels behind the title and cap the backing store even
    // on Retina displays. Keep the exact cover transform at every aspect.
    const left=Math.max(0,Math.floor(originX+520*size)),width=w-left
    const d=Math.min(devicePixelRatio||1,1300/width,1000/h)
    layer.width=Math.round(width*d);layer.height=Math.round(h*d)
    layer.style.width=width+'px'
    const dx=layer.width/width,dy=layer.height/h
    c.setTransform(size*dx,0,0,size*dy,(originX-left)*dx,originY*dy)
    paint()
  }
  function paint(){
    c.clearRect(0,0,W,H)
    landscape(c,art,t,x,y)
    eclipse(c,art,t)
    birds(c,t,x,y)
    candlesAndEmbers(c,art,t,x,y)
    sword(c,art,t)
    petals(c,t,x,y)
  }
  function loopFrame(now){
    frame=requestAnimationFrame(loopFrame)
    if(last&&now-last<1000/25-1)return
    const dt=last?Math.min(.1,(now-last)*.001):0
    last=now;t+=dt
    const response=1-Math.exp(-dt*3.5)
    x+=(aimX-x)*response;y+=(aimY-y)*response
    paint()
  }
  function pointer(e){
    aimX=e.clientX/innerWidth*2-1;aimY=e.clientY/innerHeight*2-1
  }
  function center(){aimX=aimY=0}
  function sync(){
    const live=enabled&&!quiet.matches&&!document.hidden
    if(live===running)return
    running=live;layer.hidden=!live
    if(live){
      art??={mist:mist(),ice:glow('65,245,248'),gold:glow('255,220,132'),fire:glow('255,136,35')}
      resize();last=0;frame=requestAnimationFrame(loopFrame)
      window.addEventListener('resize',resize)
      window.addEventListener('pointermove',pointer,{passive:true})
      document.documentElement.addEventListener('pointerleave',center)
    }else{
      cancelAnimationFrame(frame)
      window.removeEventListener('resize',resize)
      window.removeEventListener('pointermove',pointer)
      document.documentElement.removeEventListener('pointerleave',center)
      center()
    }
  }
  quiet.addEventListener('change',sync)
  document.addEventListener('visibilitychange',sync)
  return {
    setActive(title,motion){enabled=!!(title&&motion);sync()},
    dispose(){
      enabled=false;sync();layer.remove()
      quiet.removeEventListener('change',sync)
      document.removeEventListener('visibilitychange',sync)
    }
  }
}
