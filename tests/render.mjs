import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {mkdir} from 'node:fs/promises'
const output='tests/output'
await mkdir(output,{recursive:true})
const result=await build({entryPoints:['tests/render-app.js'],write:false,bundle:true,format:'iife',loader:{'.wasm':'binary'}})
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:Number(process.env.W||1280),height:Number(process.env.H||720)}})
  page.on('console',m=>console.log(m.text().slice(0,1500)))
  page.on('pageerror',e=>console.error(e.stack))
  await page.addScriptTag({content:result.outputFiles[0].text})
  await page.waitForFunction(()=>window.take)
  for(const mode of process.argv.slice(2)){
    console.log(mode,await page.evaluate(mode=>window.take(mode),mode))
    await page.screenshot({path:output+'/'+mode+'.png'})
  }
}finally{await browser.close()}
