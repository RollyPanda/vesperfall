import test from 'node:test'
import assert from 'node:assert/strict'
import {buildRoom,createRun,newSave} from '../web/descent.js'
import {dialRadius} from '../web/world-floor.js'
import {Batch,origin} from '../web/world-masonry.js'
import {linearPalette} from '../web/world-materials.js'
import {outskirts} from '../web/world-outskirts.js'
import {relicSites} from '../web/world-remains.js'
import {scatter,scatterSites} from '../web/world-scatter.js'

function drawing(biome,high,keys){
  const g={biome,seed:26451,rx:13,rz:15,high,p:linearPalette(biome),
    gates:[-5,5].map(x=>({x,z:-15})),
    pillars:[-5.7,5.7].flatMap(x=>[-5.8,5.8].map(z=>({x,z,r:.94}))),
    rng(){assert.fail('Scenery must own its random stream')}}
  for(const key of keys)g[key]=new Batch(null,key,high)
  g.put=frame=>{for(const key of keys)g[key].put(frame)}
  g.check=fn=>{
    let count=0
    for(const key of keys){
      const b=g[key]
      assert.equal(b.frame,origin)
      count+=b.indexCount/3
      for(let i=0;i<b.vertexCount*3;i+=3)fn(b.p[i],b.p[i+1],b.p[i+2])
    }
    return count
  }
  return g
}

function checkClear(room,relics,x,z,r=0){
  assert.ok(Math.abs(x)>2.15+r)
  assert.ok(Math.hypot(x,z)>dialRadius(room)+.84+r)
  for(const gate of room.gates)assert.ok(Math.hypot(x-gate.x,z-gate.z)>2.38+r)
  for(const item of relics)assert.ok(Math.hypot(x-item.x,z-item.z)>1.19+r)
}

test('room seeds anchor the same drifts at both qualities and protect the route',()=>{
  let feet=0
  for(let seed=1;seed<=8;seed++){
    const run=createRun(newSave(21),seed*49)
    for(let depth=1;depth<=12;depth++){
      run.depth=depth
      run.type=depth===1?'entry':depth%4===0?'boss':'hunt'
      const room=buildRoom(run)
      if(room.interior)continue
      const relics=relicSites(room)
      const sites=scatterSites({...room,high:true},relics)
      assert.ok(sites.length)
      assert.deepEqual(sites,scatterSites({...room,high:false},relics))
      assert.notEqual(sites[0].x,scatterSites({...room,seed:room.seed+1},relics)[0].x)
      for(const {x,z,r,foot} of sites){
        checkClear(room,relics,x,z,r)
        if(z>room.rz-3)assert.ok(Math.abs(x)>5+r)
        if(foot){
          assert.ok(room.pillars.some(p=>Math.abs(Math.hypot(x-p.x,z-p.z)-p.r-.23)<1e-6))
          feet++
        }else assert.ok(room.rx-Math.abs(x)<.7||room.rz-Math.abs(z)<.7)
      }
    }
  }
  assert.ok(feet)
})

test('drifts, shards and foliage stay low and clear of the combat dial and relics',()=>{
  for(let biome=0;biome<4;biome++){
    let last=0
    for(const high of [false,true]){
      const g=drawing(biome,high,['trim','stone','foliage'])
      const relics=relicSites(g)
      scatter(g,relics)
      assert.ok(g.stone.vertexCount&&g.trim.vertexCount)
      assert.equal(g.foliage.vertexCount>0,biome<2)
      const count=g.check((x,y,z)=>{
        assert.ok(y>-.03&&y<.46)
        checkClear(g,relics,x,z)
      })
      assert.ok(count>last)
      last=count
    }
  }
})

test('distant landmarks connect to both flights and leave the seal in front',()=>{
  for(let biome=0;biome<4;biome++)for(const high of [false,true]){
    const g=drawing(biome,high,['horizon','trim','light','mist'])
    outskirts(g)
    const exits=new Set()
    const count=g.check((x,y,z)=>{
      assert.ok(Math.abs(x)>g.rx+8||z>g.rz+8||z<-g.rz-7)
      if(z<-g.rz-7){
        assert.ok(Math.abs(x)>3)
        if(z>-g.rz-9.74)assert.ok(y<4.6)
        if(Math.abs(z+g.rz+7.191)<.001&&Math.abs(y-3.098)<.001)exits.add(Math.sign(x))
      }
    })
    assert.equal(exits.size,2)
    assert.equal(g.mist.vertexCount>0,biome===1||biome===2)
    assert.ok(count<4200)
  }
})
