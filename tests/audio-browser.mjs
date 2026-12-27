// node tests/audio-browser.mjs [preview.wav]
// Exercises actual browser Web Audio nodes and the minified Blob worker offline.
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'

const entry=`
import {createAudio} from './web/audio.js'
import {instruments,warmInstruments} from './web/audio-instruments.js'
import {EFFECTS} from './web/engine.js'
window.checkWorker=()=>new Promise((resolve,reject)=>{
  const ready=[],start=performance.now()
  const cancel=warmInstruments((name,x)=>{
    if(!(x instanceof Float32Array)||!x.length)reject(Error('Missing PCM '+name))
    ready.push(name)
  },()=>resolve({loaded:ready.length,expected:Object.keys(instruments).length,warmMs:performance.now()-start}))
  if(!cancel)reject(Error('worker failed to start'))
})
window.makeGameAudio=createAudio
window.effects=EFFECTS
`
const bundle=await build({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,minify:true,write:false,format:'iife',target:'es2020'})
const path=process.env.CHROME_BIN||process.env.CHROME||['/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)
const browser=await chromium.launch({executablePath:path,headless:true})
try{
  const page=await browser.newPage({offline:true})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.setContent('<button>Start</button>')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const warmed=await page.evaluate(()=>window.checkWorker())
  console.log(warmed)
  assert.equal(warmed.loaded,warmed.expected)

  await page.evaluate(()=>{
    window.buttonAudio=window.makeGameAudio({contextFactory:()=>window.live=new AudioContext()})
    document.querySelector('button').onclick=()=>{
      window.buttonAudio.unlock()
      window.buttonAudio.sfx('select')
      window.buttonAudio.unlock()
    }
  })
  await page.click('button')
  await page.waitForFunction(()=>window.live?.state==='running')
  await page.evaluate(()=>window.buttonAudio.dispose())
  await page.waitForFunction(()=>window.live.state==='closed')

  const chunks=[]
  if(process.argv[2])await page.exposeFunction('writePCM',base64=>chunks.push(Buffer.from(base64,'base64')))
  const sampleRate=44100
  const report=await page.evaluate(async rate=>{
    const seconds=45
    const context=new OfflineAudioContext(2,seconds*rate,rate)
    const timers=new Set()
    const clock={
      setInterval(f){timers.add(f);return f},
      clearInterval(f){timers.delete(f)}
    }
    let seed=0x143
    const random=()=>((seed=Math.imul(seed,48271)>>>0)/4294967296)
    const audio=window.makeGameAudio({contextFactory:()=>context,clock,prewarm:false,random})
    const sfx=(...args)=>audio.sfx(...args)
    audio.settings({music:.35,sound:.65})
    audio.scene({menu:true,combat:false,biome:0})
    audio.unlock()
    audio.unlock()
    const sounds=['step','swing','damage','swing','damage','step','wind','parry','shatter',
      'rebound','damage','kill','heal','loot','skill','swing','burst','hurt','echo','chain','charge','swing','phase']
    let render
    let maxTimers=0
    for(let i=1;i<seconds*10;i++){
      const stop=context.suspend(i*.1)
      if(i===1)render=context.startRendering()
      else await context.resume()
      await stop
      for(const f of timers)f()
      maxTimers=Math.max(maxTimers,timers.size)
      if(i===73)sfx('start')
      if(i===80)audio.scene({menu:false,combat:false,biome:0})
      if(i===120)audio.scene({combat:true})
      if(i>=145&&i<145+sounds.length*3&&i%3===1){
        const index=(i-145)/3
        sfx(sounds[index],index%4,Math.sin(index*.78)*.8)
      }
      if(i===216)sfx('clear')
      if(i===222)audio.scene({biome:1,combat:false})
      if(i===247)audio.scene({biome:2,combat:true})
      if(i===269)audio.scene({biome:3,boss:true,combat:true})
      if(i===295)audio.settings({music:1,sound:1})
      if(i===302)for(const name of window.effects)for(let j=0;j<15;j++)sfx(name,j%3,j%2-.5)
      if(i===311)audio.settings({music:.35,sound:.65})
      if(i===321)sfx('victory')
      if(i===344)audio.scene({paused:true})
      if(i===357)audio.settings({muted:true})
      if(i===362)for(const name of window.effects)sfx(name)
      if(i===383)audio.settings({muted:false,music:0})
      if(i===386)sfx('parry',0,-1)
      if(i===406)sfx('parry',0,1)
      if(i===426)sfx('death')
    }
    await context.resume()
    const result=await render
    audio.dispose()
    const left=result.getChannelData(0),right=result.getChannelData(1)
    const waveform=new Int16Array(result.length*2)
    let peak=0,clipped=0,finite=true
    const rms=[]
    for(let j=0;j<seconds;j++){
      let l=0,r=0
      for(let i=j*rate;i<(j+1)*rate;i++){
        const a=left[i],b=right[i]
        l+=a*a;r+=b*b
        peak=Math.max(peak,Math.abs(a),Math.abs(b))
        if(Math.abs(a)>=1||Math.abs(b)>=1)clipped++
        if(!Number.isFinite(a+b))finite=false
        waveform[2*i]=Math.round(Math.max(-1,Math.min(1,a))*32767)
        waveform[2*i+1]=Math.round(Math.max(-1,Math.min(1,b))*32767)
      }
      rms.push([Math.sqrt(l/rate),Math.sqrt(r/rate)])
    }
    if(window.writePCM){
      const bytes=new Uint8Array(waveform.buffer)
      for(let i=0;i<bytes.length;i+=32768){
        await window.writePCM(btoa(String.fromCharCode(...bytes.subarray(i,i+32768))))
      }
    }
    return {peak,clipped,finite,rms,maxTimers,timers:timers.size}
  },sampleRate)
  const {peak,clipped,finite,rms,maxTimers,timers}=report
  console.log({peak,clipped,finite,maxTimers,timers})
  console.log('RMS by second, dBFS',rms.map(([l,r])=>(20*Math.log10((l+r)/2)).toFixed(1)).join(' '))
  if(process.argv[2]){
    const pcm=Buffer.concat(chunks),header=Buffer.alloc(44)
    header.write('RIFF',0);header.writeUInt32LE(pcm.length+36,4);header.write('WAVEfmt ',8)
    header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22)
    header.writeUInt32LE(sampleRate,24);header.writeUInt32LE(sampleRate*4,28)
    header.writeUInt16LE(4,32);header.writeUInt16LE(16,34);header.write('data',36)
    header.writeUInt32LE(pcm.length,40)
    await writeFile(process.argv[2],Buffer.concat([header,pcm]))
  }
  assert.deepEqual(errors,[])
  assert.ok(finite)
  assert.equal(clipped,0)
  assert.ok(peak>.12&&peak<.99)
  assert.equal(maxTimers,1)
  assert.equal(timers,0)
  assert.ok(rms[2][0]>.004)
  assert.ok(rms[37][0]+rms[37][1]<.0001)
  assert.ok(rms[38][0]>1.5*rms[38][1])
  assert.ok(rms[40][1]>1.5*rms[40][0])
}finally{await browser.close()}
