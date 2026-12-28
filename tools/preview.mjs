// After tools/footage.mjs, recreate the Web Audio mix and encode an offline
// 24 fps gameplay reel. No web services or prerecorded sounds are needed.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {readFile,writeFile,stat,link,mkdtemp,rename} from 'node:fs/promises'
import {rmSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'

const dir=resolve('tests/output/footage')
import {fps,scenes as reel} from './reel.mjs'
const rate=44100,title=58
const draft=process.argv.includes('--draft')
const output=draft?dir+'/draft.mp4':resolve('../Vesperfall-Gameplay.mp4')
// FFmpeg may read beyond a trim point and reinitialize the whole graph
// when an older take has extra frames at another resolution.
const take=await mkdtemp(dir+'/take-')
process.once('exit',()=>rmSync(take,{recursive:true,force:true}))
const movie=take+'/mix.mp4'
const scenes=[...reel]
if(draft)scenes.splice(2)
const inputs=[],cuts=[],events=[]
let start=0
for(const [name,frames] of scenes){
  const file=dir+'/'+name
  for(let n=0;n<frames;n++){
    const path=file+'-'+String(n).padStart(3,'0')+'.jpg'
    assert.ok((await stat(path)).size>11000,path)
    await link(path,take+'/'+name+'-'+String(n).padStart(3,'0')+'.jpg')
  }
  inputs.push('-framerate',String(fps),'-start_number','0','-i',take+'/'+name+'-%03d.jpg')
  cuts.push(frames)
  events.push([Math.max(0,start-5),start?'portal':'start'])
  const cues=JSON.parse(await readFile(file+'.json','utf8'))
  for(const [frame,key,...args] of cues){
    assert.ok(Number.isInteger(frame)&&frame>=0&&frame<frames)
    events.push([start+frame,key,...args])
  }
  start+=frames
}
events.push([start,'victory'])
events.sort((a,b)=>a[0]-b[0])
inputs.push('-framerate',String(fps),'-loop','1','-t',String(title/fps),'-i',dir+'/title.png')
cuts.push(title)
const count=start+title
const seconds=count/fps
const entry=`import {createAudio} from './web/audio.js';window.makeAudio=createAudio`
const bundle=await build({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,format:'iife',write:false})
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true})
const chunks=[]
try{
  const page=await browser.newPage({offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  await page.exposeFunction('writePCM',str=>chunks.push(Buffer.from(str,'base64')))
  const stats=await page.evaluate(async({count,fps,rate,events})=>{
    const context=new OfflineAudioContext(2,Math.round(count*rate/fps),rate)
    const timers=new Set()
    const clock={setInterval(f){timers.add(f);return f},clearInterval(f){timers.delete(f)}}
    let seed=285
    const random=()=>((seed=Math.imul(seed,48271)>>>0)/4294967296)
    const audio=window.makeAudio({contextFactory:()=>context,clock,random,prewarm:false})
    audio.settings({music:.62,sound:.6})
    audio.scene({menu:false,combat:true,boss:true,biome:0})
    audio.unlock()
    let rendering,cursor=0
    for(let i=0;i<count;i++){
      if(i){
        const stop=context.suspend(i/fps)
        if(i===1)rendering=context.startRendering()
        else await context.resume()
        await stop
        for(const fn of timers)fn()
      }
      while(cursor<events.length&&events[cursor][0]===i){
        const [,name,...args]=events[cursor++]
        if(name==='victory')audio.settings({music:.21})
        audio.sfx(name,...args)
      }
    }
    await context.resume()
    const buffer=await rendering
    audio.dispose()
    const l=buffer.getChannelData(0),r=buffer.getChannelData(1)
    const pcm=new Int16Array(2*l.length)
    let peak=0,power=0
    for(let i=0;i<l.length;i++){
      peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
      power+=l[i]*l[i]+r[i]*r[i]
      pcm[2*i]=Math.round(l[i]*32767)
      pcm[2*i+1]=Math.round(r[i]*32767)
    }
    const bytes=new Uint8Array(pcm.buffer)
    for(let i=0;i<bytes.length;i+=32768){
      await window.writePCM(btoa(String.fromCharCode(...bytes.subarray(i,i+32768))))
    }
    return {peak,rms:Math.sqrt(power/pcm.length),cursor}
  },{count,fps,rate,events})
  assert.deepEqual(errors,[])
  assert.ok(stats.peak>.08&&stats.peak<.97&&stats.rms>.005)
  assert.equal(stats.cursor,events.length)
  console.log({frames:count,seconds,...stats})
}finally{await browser.close()}
const pcm=Buffer.concat(chunks)
assert.equal(pcm.length,Math.round(count*rate/fps)*4)
await writeFile(dir+'/sound.raw',pcm)
inputs.push('-f','s16le','-ar',String(rate),'-ac','2','-i',dir+'/sound.raw')
const graph=cuts.map((n,i)=>{
  const fade=i===cuts.length-1?13:4
  const [,,role,stage]=scenes[i]||[]
  const label=role?`drawtext=fontfile=art/Cinzel700.ttf:text='${role}':x=w*.04:y=h*.814:fontsize=h*.050:fontcolor=0xffe4b4:shadowcolor=black:shadowx=2:shadowy=2,drawtext=fontfile=art/DM600.ttf:text='${stage}':x=w*.04:y=h*.878:fontsize=h*.029:fontcolor=white:shadowcolor=black:shadowx=1:shadowy=2,`:''
  return `[${i}:v]trim=end_frame=${n},setpts=PTS-STARTPTS,setsar=1,format=yuv420p,${label}fade=in:s=0:n=4,fade=out:s=${n-fade}:n=${fade}[v${i}]`
})
graph.push(cuts.map((_,i)=>'[v'+i+']').join('')+`concat=n=${cuts.length}:v=1:a=0[v]`)
graph.push(`[${cuts.length}:a]afade=in:st=0:d=0.12,afade=out:st=${seconds-.72}:d=0.72[a]`)
const args=['-hide_banner','-loglevel','error','-y','-filter_complex_threads','2',...inputs,
  '-filter_complex',graph.join(';'),'-map','[v]','-map','[a]','-c:v','libx264','-threads','2',
  '-r',String(fps),'-crf','20','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart',
  '-t',String(seconds),movie]
const proc=spawnSync('ffmpeg',args,{stdio:'inherit'})
assert.equal(proc.status,0,proc.error?.message)
const probe=spawnSync('ffprobe',['-v','error','-of','json','-show_streams',movie],{encoding:'utf8'})
assert.equal(probe.status,0)
const {streams:[video,sound]}=JSON.parse(probe.stdout)
assert.equal(+video.nb_frames,count)
assert.equal(video.codec_name,'h264')
assert.equal(sound.codec_name,'aac')
assert.equal(sound.channels,2)
assert.ok(Math.abs(+sound.duration-seconds)<.02)
await rename(movie,output)
console.log('Verified',output,video.width+'×'+video.height,video.duration+'s',sound.sample_rate+' Hz')
