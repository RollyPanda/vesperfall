import test from 'node:test'
import assert from 'node:assert/strict'
import {createAudio} from '../web/audio.js'
import {EFFECTS} from '../web/engine.js'
import {cue} from '../web/audio-cues.js'
import {scoreBar,transpose,pieceFor} from '../web/audio-score.js'
import {sampleRate,instruments,renderInstrument} from '../web/audio-instruments.js'

test('music and sound unlock only from an input and safely decline unavailable devices',()=>{
  let calls=0
  const audio=createAudio({contextFactory(){
    calls++
    throw new Error('no audio output')
  },prewarm:false})
  audio.settings({music:.4,sound:.9})
  audio.scene({menu:false,combat:true,biome:2})
  audio.sfx('damage')
  assert.equal(calls,0)
  assert.equal(audio.unlock(),false)
  assert.equal(audio.unlock(),false)
  assert.equal(calls,1)
  audio.settings({muted:true})
  audio.sfx('hurt')
  audio.dispose()
  audio.dispose()
  assert.equal(createAudio().unlock(),false)
})

test('rendered instruments are finite, bounded and have clean edges',()=>{
  let bytes=0
  for(const [name,[,duration]] of Object.entries(instruments)){
    const pcm=renderInstrument(name)
    assert.equal(pcm.length,Math.ceil(duration*sampleRate),name)
    assert.equal(Math.abs(pcm[0]),0)
    assert.equal(Math.abs(pcm.at(-1)),0)
    let total=0,energy=0,peak=0
    for(const frame of pcm){
      total+=frame
      energy+=frame*frame
      peak=Math.max(peak,Math.abs(frame))
    }
    assert.ok(Math.abs(total/pcm.length)<.004,name)
    assert.ok(peak>.8&&peak<.9,name)
    assert.ok(Math.sqrt(energy/pcm.length)>.024,name)
    bytes+=pcm.byteLength
  }
  assert.ok(bytes<7*1024*1024)
  assert.deepEqual(renderInstrument('ring'),renderInstrument('ring'))
})

function check(note){
  assert.ok(Object.hasOwn(instruments,note.name),note.name)
  assert.ok(note.time>=0&&note.time<10,note.name)
  assert.ok(note.gain>0&&note.gain<1,note.name)
  assert.ok(Math.abs(note.pan)<=1,note.name)
  if(note.length!=null)assert.ok(note.length>=0&&note.length<10,note.name)
  const speed=2**((note.pitch-instruments[note.name][0])/12)
  assert.ok(speed>.34&&speed<3.25,note.name+' playback '+speed)
}

test('all Rust events and game cues resolve to valid instruments',()=>{
  const extra=['hover','select','back','start','equip','loot','forge','learn','charge','step','steps',
    'heartbeat','flask','clear','victory','death','portal','treasure','secret','chime']
  for(const fx of [...EFFECTS,...extra]){
    for(const value of [-1,0,1,2,4,6,8,11,16,42]){
      const notes=cue(fx,value,0,()=>.5)
      assert.ok(notes.length<=12,fx)
      assert.ok(notes.length||['step','steps'].includes(fx))
      for(const note of notes)check(note)
    }
  }
  assert.equal(cue('unknown').length,0)
  assert.notDeepEqual(cue('swing',1,0,()=>.5),cue('swing',8,0,()=>.5))
  assert.notDeepEqual(cue('damage',0,0,()=>.5),cue('damage',1,0,()=>.5))
  const scale=Array.from({length:6},(_,i)=>cue('chime',i)[0].pitch)
  assert.deepEqual(scale,[62,67,69,74,77,81])
})

test('each biome and the boss have a distinct continuous score',()=>{
  const themes=new Set()
  for(const scene of [{menu:true},...Array.from({length:8},(_,i)=>({biome:i%4,boss:i>3}))]){
    themes.add(pieceFor(scene).name)
    assert.ok(Number.isFinite(transpose(scene)))
    for(let bar=0;bar<32;bar++){
      const {notes,duration}=scoreBar(scene,bar)
      assert.ok(notes.length>=6)
      assert.ok(notes.some(n=>n.lane==='battle')!==!!scene.menu)
      let prev=0
      for(const note of notes){
        check(note)
        assert.ok(note.time>=prev&&note.time<duration)
        prev=note.time
      }
    }
    assert.deepEqual(scoreBar(scene,13),scoreBar(scene,13))
    assert.notDeepEqual(scoreBar(scene,0),scoreBar(scene,8))
  }
  assert.equal(themes.size,6)
})
