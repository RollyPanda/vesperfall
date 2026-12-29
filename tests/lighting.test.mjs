import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Atmosphere} from '../web/atmosphere.js'
import {lightingFor,chamberMap} from '../web/light-rig.js'
import {channel,apertureMap,projectAperture} from '../web/shafts.js'
import {newSave} from '../web/descent.js'
import {decode,encode,validSave} from '../web/save.js'

const renderer=(floating=true)=>({extensions:{has:name=>floating&&name==='EXT_color_buffer_float'},
  shadowMap:{},capabilities:{maxSamples:4}})
const rooms=[0,1,2,3].map(biome=>({biome,rz:14}))

test('each precinct has its own HDR panorama and a readable opposing rim',()=>{
  const maps=new Set(),ids=new Set()
  for(const base of rooms)for(const interior of [false,true]){
    const room={...base,interior},rig=lightingFor(room),classic=lightingFor(room,true)
    ids.add(rig.id)
    assert.deepEqual(rig,lightingFor(room))
    assert.equal(classic.id,'classic')
    assert.ok(rig.keyAt[0]*rig.rimAt[0]<0&&rig.keyAt[1]>rig.rimAt[1])
    assert.ok(rig.powers.every(v=>v>0)&&rig.lantern>0)
    const map=chamberMap(rig)
    assert.equal(map.mapping,T.EquirectangularReflectionMapping)
    assert.equal(map.type,T.HalfFloatType)
    const {width,height,data}=map.image
    assert.equal(width,2*height)
    assert.equal(data.length,width*height*4)
    let peak=0,light=0
    for(let i=0;i<data.length;i+=4){
      const r=T.DataUtils.fromHalfFloat(data[i]),g=T.DataUtils.fromHalfFloat(data[i+1]),b=T.DataUtils.fromHalfFloat(data[i+2])
      assert.ok(Math.min(r,g,b)>=0&&Number.isFinite(r+g+b))
      peak=Math.max(peak,r,g,b)
      light+=r+g+b
    }
    assert.ok(peak>1.5&&light>0)
    maps.add(light)
    map.dispose()
  }
  assert.equal(maps.size,8)
  assert.equal(ids.size,8)
  assert.equal(lightingFor({maze:true}).id,'passages')
})

test('window and floor projection stay on the light ray in rooms of varying depth',()=>{
  for(const rz of [10,13.5,18]){
    const room={biome:1,interior:true,rz},r=lightingFor(room),axis=channel(r,room)
    const pos=new T.Vector3(0,8.2,-rz-2.9),dir=new T.Vector3(...r.keyAt)
    for(const t of [-.82,-.305,0,.5]){
      const p=pos.clone().addScaledVector(dir,t)
      assert.ok(Math.abs(p.x/40-p.y*axis.x+axis.z-.5)<1e-6)
      assert.ok(Math.abs(p.z/40-p.y*axis.y+axis.w-.5)<1e-6)
    }
  }
  const a=apertureMap(true),b=apertureMap(true),c=apertureMap(false)
  assert.notEqual(a,b)
  assert.equal(a.image.data,b.image.data)
  assert.notEqual(a.image.data,c.image.data)
  const center=(a.image.width+1)*a.image.height*2
  assert.ok(a.image.data[center+2]>200)
  assert.equal(c.image.data[center],0)
  for(const m of [a,b,c])m.dispose()
})

test('floor keeps its existing material hook and shares live beam controls',()=>{
  const mesh=new T.Mesh(),other=new T.Mesh()
  mesh.name='Cloister / floor'
  const u={beamAxis:{},openings:{},volume:{value:1},shaftTint:{}}
  const untouched=other.material.onBeforeCompile
  mesh.material.onBeforeCompile=s=>{s.uniforms.stone={value:42}}
  const first=mesh.material.customProgramCacheKey()
  projectAperture({children:[other,mesh]},u)
  assert.equal(other.material.onBeforeCompile,untouched)
  assert.notEqual(mesh.material.customProgramCacheKey(),first)
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <lights_fragment_end>'}
  mesh.material.onBeforeCompile(shader)
  assert.equal(shader.uniforms.stone.value,42)
  assert.match(shader.vertexShader,/lightTile=position/)
  assert.match(shader.fragmentShader,/apertureUV\(lightTile\)/)
  u.volume.value=0
  assert.equal(shader.uniforms.volume.value,0)
  for(const o of [mesh,other]){o.material.dispose();o.geometry.dispose()}
})

test('render targets follow detail and the last two environment maps are reused and released',()=>{
  const r=renderer(),s=new T.Scene(),a=new Atmosphere(r,s)
  a.size(960,540,1)
  assert.equal(a.lightField.width,480)
  assert.equal(a.main.samples,0)
  assert.ok(a.main.depthTexture&&r.shadowMap.enabled)
  a.biome(rooms[0])
  const original=s.environment
  a.biome({...rooms[0],interior:true})
  const crypt=s.environment
  let released=0
  const track=v=>v.addEventListener('dispose',()=>released++)
  track(original);track(crypt)
  a.biome(rooms[0])
  assert.equal(s.environment,original)
  a.biome(rooms[1])
  track(s.environment)
  assert.equal(released,1)
  assert.equal(a.maps.size,2)
  assert.equal(a.masks.size,2)
  for(const mask of a.masks.values())track(mask)
  a.size(1280,720,2)
  assert.equal(a.lightField,null)
  assert.equal(a.main.samples,4)
  a.size(1280,720,0)
  assert.equal(s.environment,null)
  assert.equal(a.main,null)
  assert.equal(r.shadowMap.enabled,false)
  assert.equal(a.end.uniforms.sceneZ.value,null)
  assert.equal(a.bloom.length,0)
  a.size(1280,720,1)
  assert.ok(s.environment&&a.main.depthTexture)
  a.dispose()
  assert.equal(released,5)
  assert.equal(a.maps.size,0)
  assert.equal(s.environment,null)
})

test('no floating-point color targets keeps the 3D rig and skips the HDR passes',()=>{
  const r=renderer(false),a=new Atmosphere(r,new T.Scene())
  let draws=0
  r.render=()=>draws++
  a.size(920,512,2)
  a.biome(rooms[0])
  const d={hero:{x:0,y:0,z:0,hp:100,max:100}},cam=new T.PerspectiveCamera()
  a.draw(cam,d,11,0,0,{motion:false,exposure:1.2})
  assert.equal(a.weatherTime,0)
  assert.equal(a.maps.size,0)
  assert.ok(a.light.castShadow&&a.rim.intensity>0)
  assert.ok(!a.hdr&&!a.main&&!a.lightField)
  assert.equal(a.end.uniforms.volume.value,0)
  assert.equal(draws,1)
  a.draw(cam,d,12,0,0,{lighting:'classic',exposure:1.35})
  assert.ok(a.rig.classic)
  assert.equal(r.toneMappingExposure,1.35)
  assert.equal(draws,2)
  a.dispose()
})

test('lighting controls are optional on older saves and reject invalid imports',()=>{
  const save=newSave(13),o=save.settings
  for(const k of ['lighting','shafts','exposure'])delete o[k]
  assert.ok(validSave(save))
  for(const lighting of ['classic','moonlit'])for(const exposure of [.7,1,1.5]){
    Object.assign(o,{lighting,exposure,shafts:false})
    assert.deepEqual(decode(encode(save)).save.settings,o)
  }
  for(const [key,value] of [['lighting','fire'],['lighting',null],['exposure',1.55],['exposure',.69],
    ['exposure','1'],['shafts','false'],['shafts',0]]){
    const invalid=structuredClone(save)
    invalid.settings[key]=value
    assert.equal(decode(encode(invalid)),null)
  }
})
