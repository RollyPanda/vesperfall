import * as T from 'three'
import {createActor} from './actors.js'
import {gearKey} from './actor-wardrobe.js'
import {DYES} from './descent.js'
import {skin,softwareStudio} from './portrait-software.js'

const angles=[.3,-.19,-.54,.53,-.26]
const pitch=.068,ground=.9

function pose(actor,elapsed=0,delta=0){
  actor.update({action:'portrait',time:2.08+elapsed*.73},delta)
  // Tip the lancer's long spear forward and clear of the visor. Rotate the
  // grip after the arm solver so the fingers stay wrapped around the shaft.
  if(actor.role===4)actor.hilt.parent.rotateX(.39).rotateZ(.15)
}

function studio(){
  const scene=new T.Scene()
  function light(color,power,x,y,z){
    const l=new T.DirectionalLight(color,power)
    l.position.set(x,y,z)
    scene.add(l)
  }
  scene.add(new T.HemisphereLight(0xc1d6ff,0xa37369,1.03))
  light(0xffdfb9,2.84,-4.5,6,5)
  light(0x77b4f5,1.26,4,1,1.5)
  light(0x8ac8ff,4.15,2,3,-4)
  light(0xffb758,2.47,-3,1,-6)
  return scene
}

// Size each silhouette in its presentation stance, including long weapons.
// Keep the floor fixed while turning. Measure in a single reference pose so
// a ripple of the cape cannot make the camera bob.
function measure(actor){
  pose(actor)
  actor.root.updateMatrixWorld(true)
  const p=skin(actor.mesh,new Float32Array(actor.mesh.geometry.attributes.position.array.length))
  let top=0
  for(let i=0;i<p.length;i+=3)top=Math.max(top,p[i+1]+pitch*Math.hypot(p[i],p[i+2]))
  return (camera,aspect,yaw)=>{
    const c=Math.cos(yaw),s=Math.sin(yaw)
    let left=0,right=0
    for(let i=0;i<p.length;i+=3){
      const x=c*p[i]+s*p[i+2]
      left=Math.min(x,left);right=Math.max(x,right)
    }
    const width=Math.max(aspect*top/.853,(right-left)/.918,Math.max(right,-left)/.575)
    const height=width/aspect
    const center=T.MathUtils.clamp((left+right)*.5,-width*.116,width*.116)
    actor.root.position.x=-center
    camera.left=-width*.5;camera.right=width*.5
    camera.top=height*ground;camera.bottom=camera.top-height
    camera.updateProjectionMatrix()
  }
}

// A lazily created studio. It never draws into, or shares the camera of,
// the paused dungeon. DOM redraws can move the same canvas to a new host.
export function createPortrait(){
  let scene,camera,canvas,renderer,software,actor,frame,host,fit
  let observer,reduced,forced=false,failed=false,ambient=false
  let key,role,drag,yaw=0,elapsed=0,last=0,dirty=false

  function release(){
    if(!canvas)return
    canvas.removeEventListener('webglcontextlost',lost)
    canvas.remove()
    if(renderer){
      renderer.dispose()
      if(!failed)renderer.forceContextLoss()
    }
    renderer=null;software=null;canvas=null;drag=null
  }
  function lost(event){
    event.preventDefault()
    failed=true
    release()
    if(host){surface();redraw()}
  }
  function surface(){
    if(canvas&&!!software!==(forced||failed))release()
    if(canvas)return
    canvas=document.createElement('canvas')
    if(!forced&&!failed){
      const opts={alpha:true,antialias:true,powerPreference:'low-power'}
      try{
        const context=canvas.getContext('webgl2',opts)
        if(!context)throw Error('WebGL unavailable')
        renderer=new T.WebGLRenderer({canvas,context,...opts})
        renderer.toneMapping=T.ACESFilmicToneMapping
        renderer.toneMappingExposure=1.18
        renderer.setClearColor(0,0)
        renderer.debug.onShaderError=()=>{throw Error('Portrait shader failed')}
        canvas.addEventListener('webglcontextlost',lost)
      }catch{
        release();failed=true
        canvas=document.createElement('canvas')
      }
    }
    if(!renderer)software=softwareStudio(canvas)
    canvas.dataset.portrait=software?'canvas':'webgl'
    canvas.tabIndex=0
    canvas.setAttribute('aria-label','Equipped character. Drag or use the arrow keys to rotate. Home resets the view.')
    Object.assign(canvas.style,{width:'100%',height:'100%',display:'block',position:'absolute',
      inset:'0',touchAction:'pan-y',cursor:'grab',userSelect:'none',pointerEvents:'auto'})
    canvas.onpointerdown=e=>{
      if(e.button!==0||drag)return
      canvas.setPointerCapture(e.pointerId)
      drag={id:e.pointerId,x:e.clientX}
      canvas.style.cursor='grabbing'
    }
    canvas.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return
      turn((e.clientX-drag.x)*Math.PI/Math.max(80,canvas.clientWidth*.76))
      drag.x=e.clientX
    }
    canvas.onlostpointercapture=e=>{
      if(e.currentTarget!==canvas||drag?.id!==e.pointerId)return
      drag=null;canvas.style.cursor='grab'
    }
    canvas.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','Home'].includes(e.key))return
      e.preventDefault();e.stopPropagation()
      turn(e.key==='Home'?angles[role]-yaw:e.key==='ArrowLeft'?-.28:.28)
    }
    host.append(canvas)
  }
  function animated(){return ambient&&!reduced.matches}
  function queue(){
    if(host&&!document.hidden&&!frame)frame=requestAnimationFrame(draw)
  }
  function redraw(){dirty=true;queue()}
  function draw(now){
    frame=0
    if(!host?.isConnected||document.hidden)return
    const w=host.clientWidth,h=host.clientHeight
    if(!w||!h)return
    const motion=animated(),delta=last?Math.min(.12,(now-last)*.001):0
    if(!dirty&&motion&&delta<(software?.074:.038)){queue();return}
    if(motion)elapsed+=delta
    last=now;dirty=false
    const density=Math.min(Math.max(1.4,window.devicePixelRatio||1),2,
      Math.sqrt((software?320000:530000)/(w*h)))
    const width=Math.round(w*density),height=Math.round(h*density)
    if(canvas.width!==width||canvas.height!==height){
      if(renderer)renderer.setSize(width,height,false)
      else{canvas.width=width;canvas.height=height}
    }
    const heading=yaw+.025*Math.sin(elapsed*.63)
    pose(actor,elapsed,delta)
    actor.root.rotation.set(pitch,heading,0,'XYZ')
    fit(camera,w/h,heading)
    actor.root.updateMatrixWorld(true)
    // Transparent edges let the character panel own the floor and backdrop.
    const x=Math.round(w*(.5+actor.root.position.x/(camera.right-camera.left)))
    const r=Math.round(h*.65/(camera.top-camera.bottom))
    canvas.style.backgroundImage='radial-gradient(ellipse '+r+'px '+Math.max(4,h*.045)+'px at '+x+'px 90%,#000d,#0008 50%,transparent 100%)'
    if(renderer){
      try{renderer.render(scene,camera)}
      catch{failed=true;release();surface();redraw();return}
    }else software(actor.mesh,camera)
    if(motion)queue()
  }
  function turn(delta){
    if(!host||!Number.isFinite(delta))return
    yaw=(yaw+delta)%(2*Math.PI);redraw()
  }
  function show(target,look,{software:low=false,motion=true}={}){
    if(!scene){
      scene=studio()
      camera=new T.OrthographicCamera(-1,1,1,-1,.05,20)
      camera.position.z=7
      reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
      observer=new ResizeObserver(redraw)
    }
    if(!host){
      reduced.addEventListener('change',redraw)
      document.addEventListener('visibilitychange',redraw)
    }
    if(host!==target){
      observer.disconnect();host=target;observer.observe(host)
      drag=null
    }
    forced=!!low;ambient=!!motion
    surface()
    if(canvas.parentElement!==host){host.append(canvas);canvas.style.cursor='grab'}
    const {role:id=0,weapon=0,tier=0,dye=0,gear}=look
    if(id!==role){role=id;yaw=angles[role]??angles[0];elapsed=0}
    const next=[role,weapon,tier,dye,gearKey(gear)].join('/')
    if(key!==next){
      actor?.dispose()
      actor=createActor({role,weapon,tier,dye:(DYES[dye]||DYES[0])[1],gear})
      fit=measure(actor)
      scene.add(actor.root)
      key=next
    }
    redraw()
  }
  function hide(){
    if(!host)return
    if(frame)cancelAnimationFrame(frame)
    reduced.removeEventListener('change',redraw)
    document.removeEventListener('visibilitychange',redraw)
    observer.disconnect()
    canvas?.remove()
    actor?.dispose()
    renderer?.renderLists.dispose()
    host=actor=key=fit=drag=null
    frame=0;last=0
  }
  function dispose(){
    hide();release()
    observer=scene=camera=reduced=null
    failed=false;role=undefined
  }
  return {show,hide,turn,dispose}
}
