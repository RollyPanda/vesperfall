// Offline visual smoke test. Run from the repository root with
// node tests/actors-preview.mjs hero roster attack
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {existsSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import path from 'node:path'

function preview(T,createActor,buildWorld,Atmosphere,GameView,Engine,newSave,sheet){
  const {PI}=Math
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  document.body.style.margin='0'
  document.body.appendChild(renderer.domElement)
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.08
  renderer.outputColorSpace=T.SRGBColorSpace
  const bg=new T.Color(0x192336)
  function view(w,h,direction=[0,.13,1],angle=0){
    const eye=new T.Vector3(...direction).normalize().multiplyScalar(9)
    const camera=new T.OrthographicCamera(-w/2,w/2,h/2,-h/2,.02,40)
    camera.position.copy(eye)
    camera.lookAt(0,0,0)
    return camera
  }
  function stage(){
    const scene=new T.Scene()
    scene.background=bg
    const light=(color,strength,x,y,z)=>{
      const o=new T.DirectionalLight(color,strength);o.position.set(x,y,z);scene.add(o)
    }
    scene.add(new T.HemisphereLight(0xadcbff,0x846871,1.1))
    light(0xffd6aa,2.15,4,5,5)
    light(0x669ae8,1.03,-4,1,1.5)
    light(0x568fff,3,-2,2,-3)
    const floor=new T.Mesh(new T.PlaneGeometry(250,250),new T.MeshStandardMaterial({color:0x202944}))
    floor.rotation.x=-PI*.5;floor.position.y=-.016;scene.add(floor)
    const grid=new T.GridHelper(180,180,0x48526d,0x333e59);scene.add(grid)
    scene.fog=new T.Fog(0x182233,9.6,17.4)
    return scene
  }
  const two={kind:'hero',tier:3},hero={kind:'hero'}
  const panels={
    hero:{w:560,h:594,n:3,list:[{rot:.35},{rot:PI-.4},{rot:PI,angle:.448},{...two,weapon:1,rot:-.43},{...two,weapon:2,rot:PI+.2,dye:0x2b7c87},{...two,weapon:0,rot:PI-.22,action:'sprint',speed:5.3,angle:.25}]},
    roster:{w:506,h:498,n:3,list:['guard','hound','archer','maul','seer','duelist','abbot','widow','regent'].map((kind,i)=>({kind,biome:i%4,rot:kind==='hound'?-1.13:.33}))},
    attack:{w:410,h:400,n:4,list:Array.from({length:12},(_,i)=>({...hero,action:'light',combo:Math.floor(i/4),phase:[.19,.4,.597,.76][i%4],rot:-.38}))},
    elite:{w:518,h:535,n:3,list:['guard','hound','archer','maul','seer','duelist'].map((kind,i)=>({kind,biome:i%4,elite:true,rot:kind==='hound'?-.38:.33}))},
    rear:{w:440,h:438,n:4,list:['idle','light','charge','guard','parry','leap','drink','dodge','echo','stagger','sprint','die'].map((action,i)=>({...hero,action,phase:i===1?.40:.51,angle:.51,speed:i===10?7:0,rot:PI}))},
    profile:{w:430,h:420,n:4,list:['idle','light','charge','guard','parry','leap','drink','dodge','echo','stagger','sprint','die'].map((action,i)=>({...hero,action,phase:i===1?.40:.51,speed:i===10?7:0,rot:1.57}))},
    idle:{w:700,h:800,n:2,list:[{rot:.13},{rot:PI+.08}]},
    hound:{w:520,h:426,n:3,list:[{rot:.12},{rot:1.376},{rot:2.472},{action:'attack',phase:.43},{action:'windup',phase:.72},{action:'sprint',speed:5}].map(d=>({...d,kind:'hound'}))},
    telegraph:{w:409,h:476,n:4,list:['guard','archer','seer','maul','duelist','regent','abbot','widow'].flatMap(kind=>[.8,.15].map((phase,i)=>({kind,action:i===0?'windup':(['archer','seer','widow'].includes(kind)?'cast':'attack'),pattern:kind==='regent'?'cleave':kind==='widow'?'siphon':undefined,phase,rot:-.5})))},
    finish:{w:394,h:398,n:4,list:Array.from({length:12},(_,i)=>({...hero,weapon:Math.floor(i/4),action:'light',combo:2,phase:[.19,.40,.61,.81][i%4],rot:PI-.44,angle:.477}))},
    enemy:{w:500,h:525,n:3,list:['guard','archer','seer','maul','duelist','regent'].map(kind=>({kind,action:kind==='archer'||kind==='seer'?'cast':'attack',phase:kind==='archer'||kind==='seer'?.53:.15,rot:.76}))}
  }
  function hall(name){
    const w=1420,h=810
    const biome=Number(name.at(-1))||0
    renderer.setSize(w,h);renderer.setScissorTest(false);renderer.setViewport(0,0,w,h)
    const scene=new T.Scene(),sky=new Atmosphere(renderer,scene)
    const room={biome,rx:12,rz:14,seed:91,gates:[{x:-4,z:-14},{x:4,z:-14}],pillars:[]}
    const world=buildWorld(room,{quality:2})
    scene.add(world.root)
    sky.biome(room);sky.size(w,h,2)
    const camera=new T.PerspectiveCamera(53,w/h,.07,215)
    camera.position.set(1.03,2.31,7.1)
    camera.lookAt(1,1.25,.4)
    const actors=[['hero',0,2.91,PI],['guard',2.86,-.51,-.52],['hound',-2.43,-1.41,.9],['abbot',.42,-4.16,-.2],['archer',4.75,-4.31,-.67]]
    for(const [kind,x,z,rot] of actors){
      const actor=createActor({kind,biome,tier:3})
      actor.root.position.set(x,0,z)
      actor.root.rotation.y=rot
      scene.add(actor.root)
      actor.update({time:1.56},.017)
    }
    const hero={x:0,y:0,z:2.91,hp:100,max:100}
    world.update(1.56,.017,camera,hero)
    sky.draw(camera,{hero},1.56,0,.017)
    return {width:w,height:h}
  }
  // Real deterministic simulation with live motion, shadows, trails and FX.
  // Only the final frame is submitted to WebGL to keep software rendering fast.
  let battle
  window.fight=async(index,base64)=>{
    renderer.domElement.style.display='none'
    const width=1392,height=784
    const save=newSave(42),stats=sheet(save),weapon=index%3
    if(!battle){
      const canvas=document.createElement('canvas')
      canvas.style.width=width+'px';canvas.style.height=height+'px'
      document.body.appendChild(canvas)
      battle=new GameView(canvas,{...save.settings,quality:2,shake:0})
    }
    const view=battle,engine=await Engine.load(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)))
    const room={biome:index%4,rx:13,rz:15,startZ:3,pace:1,seed:1846,delay:.02,
      gates:[{type:'hunt',x:-5,z:-15},{type:'elite',x:5,z:-15}],pillars:[],
      spawns:[{kind:index===2?'regent':'guard',x:.54,z:.58,hp:5},{kind:'archer',x:-3,z:-4},{kind:'duelist',x:4.6,z:-6}]}
    view.enter(room,{weapon,tier:index,dye:index})
    engine.room(room,{...stats,weapon},stats.hp,100,2)
    const count=[19,24,37,28,25,50][index]
    for(let i=0;i<count;i++){
      const buttons=[1,1,256,16,64,0][index]
      engine.tick({mx:0,mz:0,dx:0,dz:-1,buttons})
      const d=engine.read(),dt=1/90
      if(i===count-1){
        view.draw(d,{name:'fight'},dt)
        console.info('Frame '+index+' '+d.hero.action+' '+d.hero.phase.toFixed(3))
      }else{
        view.time+=dt;view.frame(d,dt)
        view.mesh(d.hero,dt,view.time)
        if(d.ghost)view.mesh(d.ghost,dt,view.time)
        for(const f of d.foes)view.mesh(f,dt,view.time)
        view.fx.update(d,dt,0)
      }
    }
    return {width,height}
  }
  window.render=(name)=>{
    if(battle){battle.canvas.remove();battle.dispose();battle=null;renderer.domElement.style.display=''}
    if(name.startsWith('hall'))return hall(name)
    const {w,h,n,list}=panels[name]
    const rows=Math.ceil(list.length/n)
    renderer.setSize(w*n,h*rows)
    renderer.setScissorTest(true)
    const scene=stage()
    for(const [i,options] of list.entries()){
      const actor=createActor(options)
      const {root,height}=actor
      const {rot=.41,angle=.154}=options
      root.rotation.y=rot
      scene.add(root)
      actor.update({time:2,action:options.action,phase:options.phase,speed:options.speed,combo:options.combo,pattern:options.pattern},.11)
      const units=options.kind==='hound'?2.21:height*(name==='idle'?1.235:1.49)
      const camera=view(units*w/h,units,[0,angle,1])
      camera.position.y+=height*.567
      const x=(i%n)*w,y=(rows-Math.floor(i/n)-1)*h
      renderer.setScissor(x,y,w,h)
      renderer.setViewport(x,y,w,h)
      renderer.render(scene,camera)
      actor.dispose()
    }
    scene.traverse(o=>{o.material?.dispose();o.geometry?.dispose()})
    return {width:w*n,height:h*rows}
  }
}
const bundle=await build({
  stdin:{contents:"import * as T from 'three';import {createActor} from './web/actors.js';import {buildWorld} from './web/world.js';import {Atmosphere} from './web/atmosphere.js';import {GameView} from './web/view.js';import {Engine} from './web/engine.js';import {newSave,sheet} from './web/descent.js';("+preview.toString()+")(T,createActor,buildWorld,Atmosphere,GameView,Engine,newSave,sheet)",resolveDir:process.cwd()},
  bundle:true,write:false,platform:'browser'
})
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  headless:true,args:['--enable-unsafe-swiftshader']
})
try{
  const page=await browser.newPage()
  let failed=false
  page.on('console',msg=>{if(msg.type()==='info')console.log(msg.text());if(msg.type()==='error'){failed=true;console.error(msg.text())}})
  page.on('pageerror',error=>{failed=true;console.error(error)})
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  for(const sample of process.argv.slice(2).length?process.argv.slice(2):['hero','roster','attack']){
    const size=sample.startsWith('fight')?await page.evaluate(([index,code])=>window.fight(index,code),[
      Number(sample.at(-1)),readFileSync('target/wasm32-unknown-unknown/release/vesperfall.wasm','base64')
    ]):await page.evaluate(name=>window.render(name),sample)
    await page.setViewportSize(size)
    const dest=path.join(tmpdir(),'vesper-actors-'+sample+'.png')
    await page.screenshot({path:dest})
    console.log(dest)
  }
  if(failed)process.exitCode=1
}finally{await browser.close()}
