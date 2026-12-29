// Run with node tests/twilight.mjs. Standalone because an orbit of particles
// must be reproducible without advancing the gameplay or title animation clock.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {build} from 'esbuild'

const output='tests/output/twilight'
await mkdir(output,{recursive:true})
const styles=await build({stdin:{contents:'@import "./web/style.css"; @import "./web/twilight.css";',loader:'css',resolveDir:process.cwd()},
  loader:{'.ttf':'dataurl','.webp':'dataurl'},bundle:true,write:false})
const program=await build({entryPoints:['web/twilight.js'],bundle:true,write:false,globalName:'Twilight',format:'iife'})
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--disable-dev-shm-usage']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1672,height:941},deviceScaleFactor:2})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.setContent('<body class="motion" data-page="title"><div id="scenery"><div id="motes"></div></div></body>')
  await page.addStyleTag({content:styles.outputFiles[0].text})
  await page.addScriptTag({content:program.outputFiles[0].text})
  await page.evaluate(()=>{
    const pending=new Map()
    let serial=0,now=100
    window.requestAnimationFrame=fn=>{pending.set(++serial,fn);return serial}
    window.cancelAnimationFrame=id=>pending.delete(id)
    window.advance=n=>{
      for(let k=0;k<n;k++){
        const callbacks=Array.from(pending.values())
        pending.clear()
        now+=50
        for(const cb of callbacks)cb(now)
      }
      return pending.size
    }
    window.sky=Twilight.createTwilight(document.querySelector('#scenery'))
    window.sky.setActive(true,true)
    window.stage=document.querySelector('#scenery .twilight')
    window.pixels=()=>{
      const ctx=stage.getContext('2d')
      return ctx.getImageData(0,0,stage.width,stage.height).data
    }
  })
  const advance=n=>page.evaluate(n=>window.advance(n),n)
  const shot=name=>page.screenshot({path:output+'/'+name+'.png',scale:'css',animations:'disabled'})
  const check=async()=>{
    const measure=await page.evaluate(()=>{
      const box=stage.getBoundingClientRect()
      const scale=Math.max(innerWidth/1672,innerHeight/941)
      const originX=(innerWidth-1672*scale)*(innerWidth>innerHeight?.58:.71)
      const originY=(innerHeight-941*scale)*.5
      const pixels=window.pixels()
      const lights=[]
      for(const [x,y] of [[1005,784],[1522,715],[1060,229],[821,433],[908,467]]){
        const sx=Math.round((x*scale+originX-box.left)*stage.width/box.width)
        const sy=Math.round((y*scale+originY-box.top)*stage.height/box.height)
        if(sx<3||sy<3||sx>=stage.width-3||sy>=stage.height-3)continue
        let peak=0
        for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++)
          peak=Math.max(peak,pixels[(sx+dx+(sy+dy)*stage.width)*4+3])
        lights.push({x,y,peak})
      }
      return {lights,width:stage.width,height:stage.height,pointer:getComputedStyle(stage).pointerEvents}
    })
    assert.ok(measure.width<=1300&&measure.height<=1000)
    assert.equal(measure.pointer,'none')
    assert.ok(measure.lights.length>=2)
    for(const item of measure.lights)assert.ok(item.peak>15,JSON.stringify(item))
  }
  assert.equal(await advance(1),1)
  await check()
  await shot('cover')
  await page.evaluate(()=>{window.first=window.pixels()})
  await page.mouse.move(1500,403)
  assert.equal(await advance(75),1)
  await shot('wind')
  const changed=await page.evaluate(()=>{
    const second=window.pixels()
    let count=0,high=0
    for(let i=3;i<second.length;i+=4){
      const delta=Math.abs(second[i]-first[i])
      if(delta>8)count++
      if(delta>120)high++
    }
    return {count,high,total:second.length/4}
  })
  assert.ok(changed.count>2500&&changed.high>40&&changed.high<changed.total*.015)
  for(const [width,height] of [[1280,800],[1650,639],[570,775],[1920,1080]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>window.dispatchEvent(new Event('resize')))
    await advance(18)
    await check()
    await shot('scene-'+width)
  }
  for(const [active,motion] of [[false,true],[true,false],[true,true]]){
    await page.evaluate(([a,m])=>{sky.setActive(a,m);sky.setActive(a,m)},[active,motion])
    assert.equal(await advance(2),Number(active&&motion))
    assert.equal(await page.evaluate(()=>!stage.hidden),active&&motion)
  }
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.waitForFunction(()=>stage.hidden,null,{polling:50,timeout:5000})
  assert.equal(await advance(25),0)
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.waitForFunction(()=>!stage.hidden,null,{polling:50,timeout:5000})
  assert.equal(await advance(2),1)
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true})
    document.dispatchEvent(new Event('visibilitychange'))
  })
  assert.equal(await advance(2),0)
  await page.evaluate(()=>{
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  assert.equal(await advance(2),1)
  await page.evaluate(()=>sky.dispose())
  assert.equal(await advance(2),0)
  assert.equal(await page.locator('#scenery .twilight').count(),0)
  assert.deepEqual(errors,[])
  console.log('PASS cover alignment, moving lights, bounded canvas, visibility and motion preferences',changed)
}finally{await browser.close()}
