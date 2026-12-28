// Render the skinned game models locally. "portraits" writes transparent
// 684x912 class selector artwork. Other modes check silhouettes and motions.
// Run from the project root with node tests/orders-render.mjs [portraits|lineup|back|strike|bow|forms].
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'

const destination='tests/output/orders'
await mkdir(destination,{recursive:true})
function studio(T,createActor){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.19
  const scene=new T.Scene()
  function light(color,strength,x,y,z){
    const o=new T.DirectionalLight(color,strength)
    o.position.set(x,y,z)
    scene.add(o)
  }
  scene.add(new T.HemisphereLight(0xc4d2ee,0x846566,1.11))
  light(0xffddb1,2.64,-4.5,6,5)
  light(0x729ecd,1.38,4,1,1.5)
  light(0x82b2ff,3.87,2,3,-4)
  light(0xffa849,2.44,-3,1,-6)
  const roles=[0,1,2,3,4]
  const portraits=roles.map(role=>({role,action:'portrait',yaw:[.31,-.34,-.86,.39,-.48][role],pitch:.065}))
  const modes={
    lineup:{w:405,h:540,n:5,list:portraits},
    back:{w:438,h:456,n:5,list:roles.flatMap(role=>[{role,yaw:Math.PI-.18,pitch:.29},
      {role,yaw:Math.PI-.088,pitch:.39,action:'sprint',speed:7}]).sort((a,b)=>!!a.speed-!!b.speed)},
    strike:{w:456,h:376,n:5,list:['guard','charge','heavy','light','echo'].flatMap(action=>roles.map(role=>({
      role,action,combo:action==='echo'?3:action==='light'?1:0,phase:action==='charge'||action==='guard'?.97:.4,
      yaw:action==='guard'?.34:-1.16})))},
    forms:{w:456,h:490,n:5,list:[0,1,2].flatMap(weapon=>roles.map(role=>({role,weapon,yaw:.48,tier:4})))},
    bow:{w:442,h:506,n:4,list:[0,.1,.19,.24,.29,.35,.39,.49,.56,.7,.8,.92].map(phase=>({
      role:2,action:'light',phase,yaw:-1.57,pitch:.04} ))}
  }
  const bounds=new T.Box3(),center=new T.Vector3(),size=new T.Vector3()
  function draw(o,x,y,w,h){
    const {role,weapon=0,tier=1,yaw=.27,pitch=.114,action='idle',speed=0,combo=0,phase=0}=o
    const a=createActor({role,weapon,tier,dye:'#b81932'})
    a.update({time:2.08,action,phase,combo,speed,forward:1},1/16)
    a.root.rotation.set(pitch,yaw,0,'XYZ')
    scene.add(a.root)
    a.root.updateMatrixWorld(true);a.mesh.skeleton.update()
    bounds.setFromObject(a.root,true)
    bounds.getCenter(center);bounds.getSize(size)
    const height=Math.max(size.x*h/w,size.y)*(action==='portrait'?1.06:1.1)
    const width=height*w/h
    const camera=new T.OrthographicCamera(-width/2,width/2,height/2,-height/2,.05,24)
    camera.position.copy(center);camera.position.z+=9
    renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h)
    renderer.render(scene,camera)
    if(renderer.info.render.calls!==1)throw Error('Model no longer fits one draw')
    a.dispose()
  }
  window.renderOrders=(mode)=>{
    const portrait=typeof mode==='number'
    const {w,h,n,list}=portrait?{w:684,h:912,n:1,list:[portraits[mode]]}:modes[mode]
    const rows=Math.ceil(list.length/n)
    renderer.setSize(w*n,h*rows)
    renderer.setClearColor(portrait?0:0x131721,portrait?0:1)
    renderer.setScissorTest(true)
    list.forEach((opts,i)=>draw(opts,(i%n)*w,(rows-1-Math.floor(i/n))*h,w,h))
    return renderer.domElement.toDataURL('image/png').split(',')[1]
  }
}
const bundle=await build({stdin:{contents:`
  import * as T from 'three'
  import {createActor} from './web/actors.js'
  (${studio.toString()})(T,createActor)`,resolveDir:process.cwd()},bundle:true,write:false,format:'iife'})
const path=process.env.CHROME||['/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)
const browser=await chromium.launch({executablePath:path,headless:true,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  const page=await browser.newPage({offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,330))})
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const modes=process.argv.slice(2)
  if(!modes.length)modes.push('portraits','lineup','back','strike','bow','forms')
  for(const m of modes.flatMap(x=>x==='portraits'?[0,1,2,3,4]:[x])){
    assert.ok(typeof m==='number'||['lineup','back','strike','bow','forms'].includes(m))
    const image=await page.evaluate(mode=>window.renderOrders(mode),m)
    const data=Buffer.from(image,'base64')
    assert.ok(data.length>10000,'Empty portrait')
    assert.deepEqual(errors,[])
    const path=destination+'/'+m+'.png'
    await writeFile(path,data)
    console.log(path)
  }
}finally{await browser.close()}
