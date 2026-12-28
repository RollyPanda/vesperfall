// Atmospheric lighting reference scenes. No WebAssembly or simulation hooks.
// node tests/ruins-render.mjs [label] [entry,canal,ember,spire,crypt,maze,edge,close]
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const label=process.argv[2]||'current'
if(!/^[\w-]{1,40}$/.test(label))throw Error('Expected a short filename label')
const names=(process.argv[3]||'entry,canal,ember,spire,crypt,maze,edge,close').split(',')
for(const name of names)assert.ok(/^(entry|canal|ember|spire|crypt|maze|edge|close)$/.test(name))
const out='tests/output/ruins-'+label
await mkdir(out,{recursive:true})
const src=`
import * as THREE from 'three'
import {Atmosphere} from './web/atmosphere.js'
import {buildWorld} from './web/world.js'
import {mazeRoom} from './web/maze.js'
import {buildMaze} from './web/world-maze.js'
import {createActor} from './web/actors.js'
import {Effects} from './web/effects.js'

const scene=new THREE.Scene()
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false})
const atmo=new Atmosphere(renderer,scene)
const camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.072,240)
const hero={x:0,y:0,z:10.5,hp:100,max:100,action:'idle'}
renderer.setSize(innerWidth,innerHeight)
camera.rotation.order='YXZ'
window.preview=(name,quality)=>{
  const biome=({entry:0,canal:1,ember:2,spire:3,crypt:1,maze:0,edge:0,close:0})[name]
  const pillars=biome===0?[]:[-5.7,5.7].flatMap(x=>[-5.8,5.8].map(z=>({x,z,r:.94})))
  const room=name==='maze'?mazeRoom(18,0):{biome,seed:26451,rx:13,rz:15,pillars,boss:biome>0&&name!=='crypt',home:!biome,interior:name==='crypt'}
  const world=(name==='maze'?buildMaze:buildWorld)(room,{quality})
  scene.add(world.root);atmo.biome(room);atmo.size(innerWidth,innerHeight,quality)
  const actors=[]
  function actor(kind,x,z,yaw,action='idle'){
    const a=createActor({kind,weapon:0,dye:0x992735,tier:1,biome})
    a.root.position.set(x,0,z);a.root.rotation.y=yaw
    a.update({action,t:5,phase:.33,elapsed:1.5},1/60)
    actors.push(a);scene.add(a.root)
  }
  const effects=new Effects(scene)
  let x=0,z=name==='maze'?19.8:10.5,yaw=0
  if(name==='edge'){x=-8;z=3.1;yaw=-.92}
  if(name==='close'){x=-.8;z=6.8;yaw=0}
  hero.x=x;hero.z=z
  const dx=Math.sin(yaw),dz=-Math.cos(yaw)
  const h=name==='close'?4.3:3.04
  const dist=name==='maze'?4.2:4.8
  const pitch=Math.atan2(h-1.01,dist+.32)-.176+(name==='close'?.07:0)
  camera.position.set(x-.49*dz-dx*dist,h,z+.49*dx-dz*dist)
  camera.rotation.set(-pitch,-yaw,0,'YXZ')
  camera.updateMatrixWorld()
  actor('hero',x,z,Math.atan2(dx,dz))
  if(name==='entry'){
    actor('guard',-1.75,1.25,0)
    actor('guard',2.9,-3.7,0)
  }else if(name==='close'){
    actor('guard',.8,4.9,-.4,'windup')
    actor('maul',-2.8,2.8,.3,'windup')
    effects.update({time:5,events:[],shots:[],hero,ghost:null,zones:[{x:-2.8,z:2.8,time:.4,delay:1.5,r:2.2,kind:0}],
      foes:[{id:1,hp:50,x:.8,z:4.9,r:.48,yaw:-.4,action:'windup',pattern:'slash',range:2.5,phase:.73,arc:1.15}]},1/60,0)
  }else if(name!=='maze'&&name!=='edge')actor(({canal:'abbot',crypt:'duelist',ember:'widow',spire:'regent'})[name],0,-2,0)
  world.update(5,1/60,camera,hero)
  atmo.draw(camera,{hero},5,0,1/60)
  const {calls,triangles}=renderer.info.render
  const image=renderer.domElement.toDataURL('image/png').split(',')[1]
  for(const a of actors)a.dispose()
  effects.dispose()
  world.dispose()
  return {name,quality,calls,triangles,image}
}
window.release=()=>{atmo.dispose();renderer.dispose()}
`
const bundle=await build({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,format:'iife',write:false})
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  const errors=[]
  const width=Number(process.env.W||960)
  const page=await browser.newPage({offline:true,viewport:{width,height:Math.round(width*9/16)}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const quality=Number(process.env.Q??1)
  for(const name of names){
    const {image,...stats}=await page.evaluate(([n,q])=>window.preview(n,q),[name,quality])
    console.log(stats)
    const data=Buffer.from(image,'base64')
    assert.ok(data.length>30000)
    await writeFile(out+'/'+name+'-'+quality+'.png',data)
  }
  await page.evaluate(()=>window.release())
  assert.deepEqual(errors,[])
}finally{await browser.close()}
