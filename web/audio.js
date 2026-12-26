import {instruments,sampleRate,renderInstrument,hallResponse,warmInstruments} from './audio-instruments.js'
import {scoreBar,transpose} from './audio-score.js'
import {cue,spacing,duck} from './audio-cues.js'

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value))
const finite=(n,fallback=0)=>Number.isFinite(n)?n:fallback
const defaultScene={menu:true,paused:false,biome:0,boss:false,combat:false}
const important=new Set(['parry','death','victory','hurt','echo','phase','endure','clear','wind'])
const musicKey=s=>s.menu?'menu':(s.boss?'boss':'hall')+s.biome

// contextFactory, clock and page allow offline rendering and deterministic
// tests. The production entry point only needs createAudio().
export function createAudio(options={}){
  const clock=options.clock??globalThis
  const page=options.page??globalThis.document
  const Native=globalThis.AudioContext||globalThis.webkitAudioContext
  let disabled=!(options.contextFactory||Native)
  let context,mix,track,timer,cancelWarm
  let disposed=false
  let sceneState={...defaultScene}
  const levels={music:.35,sound:.65,muted:false}
  const samples=new Map()
  const buffers=new Map()
  const cursor=new Map()
  const voices=new Set()
  const lastCue=new Map()
  const hidden=()=>!!page?.hidden
  const audible=()=>context&&!disposed&&!disabled&&!hidden()&&!levels.muted
  const wantMusic=()=>audible()&&levels.music>0

  if(!disabled&&options.prewarm!==false){
    cancelWarm=warmInstruments((name,pcm)=>{
      if(!disposed&&!buffers.has(name))samples.set(name,pcm)
    },()=>{
      cancelWarm=null
      if(!disposed&&wantMusic())pump()
    })
  }
  function gain(value,destination){
    const node=context.createGain()
    node.gain.value=value
    if(destination)node.connect(destination)
    return node
  }
  function ease(param,value,seconds=.023){
    const now=context.currentTime
    param.cancelScheduledValues(now)
    param.setTargetAtTime(value,now,seconds)
  }
  function mixer(){
    const master=gain(levels.muted||hidden()?0:.92,context.destination)
    const compression=context.createDynamicsCompressor()
    compression.threshold.value=-12
    compression.knee.value=10
    compression.ratio.value=5.7
    compression.attack.value=.0038
    compression.release.value=.187
    // Keep the ordinary mix linear. The soft knee catches only unusually
    // dense stacks of transients at maximum volume.
    if(typeof context.createWaveShaper==='function'){
      const ceiling=context.createWaveShaper()
      const curve=new Float32Array(2049)
      for(let i=0;i<curve.length;i++){
        const x=i/1024-1
        curve[i]=Math.abs(x)<=.81?x:Math.sign(x)*(.81+.19*Math.tanh((Math.abs(x)-.81)/.19))
      }
      ceiling.curve=curve
      compression.connect(ceiling)
      ceiling.connect(master)
    }else compression.connect(master)
    const bassCut=context.createBiquadFilter()
    bassCut.type='highpass'
    bassCut.frequency.value=25
    bassCut.Q.value=.64
    bassCut.connect(compression)

    const sound=gain(levels.sound,bassCut)
    const music=gain(levels.music,bassCut)
    const tone=context.createBiquadFilter()
    tone.type='lowpass'
    tone.frequency.value=15400
    tone.Q.value=.51
    tone.connect(music)
    const duck=gain(1,tone)
    // One shared stereo room with a small early reflection on each side.
    if(typeof context.createConvolver==='function'){
      const room=context.createConvolver()
      room.buffer=hallResponse(context)
      music.connect(gain(.47,room))
      sound.connect(gain(.266,room))
      room.connect(bassCut)
    }
    return {master,sound,music,tone,duck}
  }
  function getBuffer(name){
    if(buffers.has(name))return buffers.get(name)
    const pcm=samples.get(name)??renderInstrument(name)
    const buffer=context.createBuffer(1,pcm.length,sampleRate)
    buffer.getChannelData(0).set(pcm)
    buffers.set(name,buffer)
    samples.delete(name)
    return buffer
  }
  function schedule(note,start,channel,owner=null){
    const {name,pitch,pan,length}=note
    const buffer=getBuffer(name)
    start=Math.max(start,context.currentTime)
    const speed=2**((pitch-instruments[name][0])/12)
    const natural=buffer.duration/speed
    const duration=length?Math.min(natural,length):natural
    const source=context.createBufferSource()
    source.buffer=buffer
    source.playbackRate.value=speed
    const amp=gain(note.gain)
    source.connect(amp)
    let stereo
    if(Math.abs(pan)>.008&&typeof context.createStereoPanner==='function'){
      stereo=context.createStereoPanner()
      stereo.pan.value=clamp(pan,-1,1)
      amp.connect(stereo)
      stereo.connect(channel)
    }else amp.connect(channel)
    if(duration<natural){
      const fade=Math.min(duration*.44,owner ? .43 : .16)
      amp.gain.setValueAtTime(note.gain,start+duration-fade)
      amp.gain.linearRampToValueAtTime(0,start+duration)
    }
    const handle={source,owner,end:start+duration}
    voices.add(handle)
    source.onended=()=>{
      voices.delete(handle)
      source.disconnect()
      amp.disconnect()
      stereo?.disconnect()
    }
    source.start(start)
    source.stop(handle.end)
  }
  function fadeOut(old,seconds){
    if(!old)return
    const end=context.currentTime+seconds
    ease(old.out.gain,0,seconds/5)
    for(const v of voices){
      if(v.owner===old&&v.end>end){
        v.end=end
        v.source.stop(end)
      }
    }
  }
  function layerLevels(){
    if(!track)return
    const paused=sceneState.paused&&!sceneState.menu
    const intense=sceneState.combat||sceneState.boss
    ease(mix.tone.frequency,paused?2200:15400,.15)
    ease(track.score.gain,paused ? .56:intense ? .81:1,.16)
    ease(track.battle.gain,paused||!intense?0:1,.14)
  }
  function enter(){
    const key=musicKey(sceneState)
    if(track?.key===key)return
    fadeOut(track,.92)
    const out=gain(0,mix.duck)
    track={
      key,out,score:gain(1,out),battle:gain(0,out),
      next:context.currentTime+.045,bar:cursor.get(key)||0,queue:[]
    }
    ease(out.gain,1,.217)
    layerLevels()
  }
  function pump(){
    if(!wantMusic()||cancelWarm&&context.currentTime<4)return
    enter()
    const now=context.currentTime
    // Use the audio clock for note times. If a background tab has been frozen,
    // discard expired beats rather than playing a burst on the next frame.
    if(track.next<now-.75){
      track.next=now+.035
      track.queue.length=0
    }
    const horizon=now+.52
    while(track.next<horizon){
      const {notes,duration}=scoreBar(sceneState,track.bar++)
      cursor.set(track.key,track.bar)
      for(const n of notes){
        n.time+=track.next
        track.queue.push(n)
      }
      track.next+=duration
    }
    while(track.queue.length&&track.queue[0].time<horizon){
      const n=track.queue.shift()
      if(n.time<now-.12)continue
      schedule(n,n.time,track[n.lane],track)
    }
  }
  function stopClock(){
    if(timer!==undefined){clock.clearInterval(timer);timer=undefined}
  }
  function sync(){
    if(!context||disabled||disposed)return
    if(!wantMusic()){
      stopClock()
      fadeOut(track,.12)
      track=null
      return
    }
    pump()
    if(timer===undefined)timer=clock.setInterval(pump,105)
  }
  function wake(){
    if(context.state==='suspended'||context.state==='interrupted'){
      try{context.resume()?.catch(()=>{})}catch{}
    }
  }
  function visibility(){
    if(!context||disabled||disposed)return
    if(hidden()){
      stopClock()
      try{context.suspend()?.catch(()=>{})}catch{}
    }else{
      ease(mix.master.gain,levels.muted?0:.92)
      wake()
      sync()
    }
  }
  function unlock(){
    if(disabled||disposed)return false
    try{
      if(!context){
        context=options.contextFactory?.()??new Native({latencyHint:'interactive'})
        mix=mixer()
        page?.addEventListener?.('visibilitychange',visibility)
        sync()
      }
      if(!hidden())wake()
      return true
    }catch{
      disabled=true
      dispose()
      return false
    }
  }
  function settings(next={}){
    const music=clamp(finite(next.music,levels.music),0,1)
    const sound=clamp(finite(next.sound,levels.sound),0,1)
    const muted=!!(next.muted??levels.muted)
    if(music===levels.music&&sound===levels.sound&&muted===levels.muted)return
    Object.assign(levels,{music,sound,muted})
    if(!mix||disposed)return
    ease(mix.music.gain,music)
    ease(mix.sound.gain,sound)
    ease(mix.master.gain,muted||hidden()?0:.92,.011)
    if(muted||sound===0){
      const end=context.currentTime+.09
      for(const v of voices)if(!v.owner&&v.end>end){v.end=end;v.source.stop(end)}
    }
    sync()
  }
  function scene(next={}){
    const s={...sceneState,...next}
    s.biome=clamp(Math.trunc(finite(s.biome)),0,3)
    for(const k of ['menu','boss','paused','combat'])s[k]=!!s[k]
    if(Object.keys(defaultScene).every(k=>sceneState[k]===s[k]))return
    sceneState=s
    if(!wantMusic())return
    pump()
    layerLevels()
  }
  function sfx(name,value=0,pan=0){
    if(!audible()||!levels.sound)return
    const now=context.currentTime
    const key=name==='steps'?'step':name==='swing'&&value<0?'ghost':name
    if(now-(lastCue.get(key)??-Infinity)<(spacing[key] ?? .045))return
    let active=0
    for(const v of voices)if(!v.owner&&v.end>now)active++
    if(active>=(important.has(name)?56:38))return
    const notes=cue(name,finite(value),transpose(sceneState),options.random)
    if(!notes.length)return
    lastCue.set(key,now)
    const depth=duck[name]
    if(depth&&track){
      ease(mix.duck.gain,depth,.025)
      mix.duck.gain.setTargetAtTime(1,now+.114,.275)
    }
    const position=clamp(finite(pan),-1,1)
    for(const n of notes){
      n.pan+=position*.83
      schedule(n,now+n.time+.003,mix.sound)
    }
  }
  function dispose(){
    if(disposed)return
    disposed=true
    stopClock()
    cancelWarm?.()
    cancelWarm=null
    page?.removeEventListener?.('visibilitychange',visibility)
    for(const {source} of voices){
      try{source.stop();source.disconnect()}catch{}
    }
    voices.clear()
    samples.clear()
    buffers.clear()
    try{context?.close?.()?.catch(()=>{})}catch{}
    context=mix=track=null
  }
  return {unlock,settings,scene,sfx,dispose}
}
