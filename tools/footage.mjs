// Deterministic in-engine b-roll for checking animation and effects.
// Requires the separate test build. Sample the actual WebGL framebuffer at
// a fixed interval so slow software GPU playback cannot change combat timing.
import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {writeFile, mkdir} from 'node:fs/promises'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const out=resolve('tests/output/footage')
await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,
  args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const width=+(process.env.W||960),height=Math.round(width*9/16)
import {fps,scenes} from './reel.mjs'
const selected=new Set(process.argv.slice(2))
const gameImports=await build({stdin:{contents:`
  import * as D from './web/descent.js'
  import * as C from './web/classes.js'
  import * as A from './web/armory.js'
  import * as M from './web/maze.js'
  import {createAudio} from './web/audio.js'
  window.library={D,A,M,C,createAudio}`,resolveDir:process.cwd()},bundle:true,format:'iife',write:false})
try{
  const page=await browser.newPage({offline:true,viewport:{width,height},deviceScaleFactor:1})
  page.setDefaultTimeout(90000)
  const errors=[]
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error'){console.warn(m.text().slice(0,150));errors.push(m.text().slice(0,200))}})
  const url='http://127.0.0.1:8137/'
  await page.route(url,r=>r.fulfill({path:resolve('dist/Test.html'),contentType:'text/html'}))
  await page.goto(url)
  await page.addScriptTag({content:gameImports.outputFiles[0].text})
  await page.evaluate(async()=>{
    const game=window.__game
    game.manual=true
    game.setOption('muted',true)
    game.setOption('shake',.39)
    await document.fonts.ready
    window.cues=[]
    game.audio.sfx=(...args)=>window.cues.push([window.frame,...args])
    window.frame=0
    const {A,D,M,C}=window.library
    window.scene=async key=>{
      game.title()
      const m=key==='ways',crypt=key==='crypt',boss=key==='throne'
      const seed=m?3:crypt?2:4455
      const depth=m?2:crypt?6:boss?12:1
      game.save=D.newSave(seed)
      C.switchRole(game.save,({cloister:0,briar:2,ways:4,crypt:3,throne:1})[key])
      game.save.settings.muted=true
      game.save.settings.shake=.38
      game.save.settings.quality=2
      game.watchCareer()
      const arm=game.save.armory
      const weapon=crypt?1:boss?2:0
      A.equip(arm,arm.bag.find(i=>i.weapon===weapon).id)
      const r=D.createRun(game.save,seed)
      Object.assign(r,{depth,type:m?'hunt':crypt?'horde':boss?'boss':'entry',
        claimed:m,route:Array.from({length:depth-1},(_,i)=>D.routes(seed,i+1)[0])})
      if(m)M.startMaze(r)
      if(crypt||boss)r.energy=100
      await game.enter()
      if(game.screen!=='play')throw Error('scene failed')
      game.view.zoom=boss?-.52:crypt?.1:key==='briar'?-.55:-.25
      window.cues.length=0
      window.nowKey=key
    }
    window.stepFrame=(i,dt)=>{
      const g=game,d=g.data,h=d.hero,key=window.nowKey
      window.frame=i
      const alives=d.foes.filter(f=>f.hp>0&&f.enemy)
      const dist=f=>Math.hypot(f.x-h.x,f.z-h.z)
      const f=alives.sort((a,b)=>dist(a)-dist(b))[0]
      const range=f?dist(f):99
      let dx=f?(f.x-h.x)/range:0,dz=f?(f.z-h.z)/range:-1
      let mx=range>1.85?dx:0,mz=range>1.85?dz:0,buttons=0
      if(key==='ways'){
        mx=0;mz=i>66?0:-1
        buttons=i<36?128:0
        g.view.yaw=Math.sin(i*.053)*.16
      }else if(key==='cloister'){
        if(i<24){mx=0;mz=-1}
        if(i===24)buttons=16
        if(i>=46&&i<51)buttons=256
        if(i>=61)buttons=1
      }else if(key==='briar'){
        mx=i<21?-.33:i<42?.5:0;mz=0
        if(i===1)buttons=512
        if(i>=7&&i<=29)buttons=2
        if(i>31&&i<53)buttons=1
        if(i>=54&&i<=58)buttons=256
        if(i>=69)buttons=1
        g.view.yaw=-.035+.035*Math.cos(i*.052)
      }else if(key==='crypt'){
        if(i<19){mx=0;mz=-1;buttons=128}
        if(i===2)buttons=512
        if(i>=19&&i<=22)buttons=256
        if(i>29&&i<48)buttons=1
        if(i>=48&&i<54)buttons=32
        if(i>=60)buttons=1
      }else{
        if(i<34){buttons=128}
        if(i===8)buttons=512
        if(i===34)buttons=16
        if(i>=56&&i<60)buttons=256
        if(i>=68&&i<75)buttons=32
        if(i>=76)buttons=1
      }
      const cam=g.view.direction()
      g.play(dt,{mx,mz,dx,dz,buttons,camX:cam.x,camZ:cam.z})
      if(g.screen!=='play')throw Error('unexpected scene end '+g.screen)
      return g.canvas.toDataURL('image/jpeg',.966).split(',')[1]
    }
  })
  await page.screenshot({path:out+'/title.png',animations:'disabled'})
  for(const [key,count] of scenes){
    if(selected.size&&!selected.has(key))continue
    console.log('Loading',key)
    await page.evaluate(key=>window.scene(key),key)
    const start=Date.now()
    for(let j=0;j<count;j++){
      const data=await page.evaluate(({j,fps})=>window.stepFrame(j,1/fps),{j,fps})
      assert.ok(data.length>15000,'bad frame')
      await writeFile(out+'/'+key+'-'+String(j).padStart(3,'0')+'.jpg',Buffer.from(data,'base64'))
      if((j+1)%30===0||j+1===count)console.log(key,j+1,'frames',Math.round((Date.now()-start)/1000)+'s')
    }
    const cues=await page.evaluate(()=>window.cues)
    await writeFile(out+'/'+key+'.json',JSON.stringify(cues))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
