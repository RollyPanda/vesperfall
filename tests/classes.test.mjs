import assert from 'node:assert/strict'
import test from 'node:test'
import * as A from '../web/armory.js'
import * as C from '../web/classes.js'
import * as D from '../web/descent.js'
import {createHall} from '../web/training.js'
import {validSave,encode,decode} from '../web/save.js'
import {pointerDirection,reach,visibleMark} from '../web/aim.js'
import {affliction,MODES,perilTick} from '../web/peril.js'

const check=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' differs from '+b)
const fresh=id=>{const s=D.newSave(387);C.switchRole(s,id);return s}
const roundTrip=s=>decode(encode(s,44))?.save

test('legacy saves keep the Warrior, mastery, career and mid-run checkpoint',()=>{
  const s=fresh(0)
  delete s.settings.guide
  s.settings.assist=true
  s.armory.silver=318
  s.book.mastery[1]=14
  assert.ok(D.selectArt(s,1,1))
  D.createRun(s,777)
  const saved=roundTrip(s)
  assert.deepEqual(saved,s)
  assert.equal(C.roleOf(saved),0)
  assert.equal(D.artChoice(saved,1),1)
  for(const role of [-1,0,1,2,3,4,5,1.1,null,NaN])assert.equal(C.switchRole(saved,role),false)
  assert.deepEqual(saved,s)
})

test('five independent characters preserve equipment, wallet, class path, dye and mastery across reload',()=>{
  let s=fresh(0)
  const snapshots=[]
  const shared=s.book
  for(let i=0;i<5;i++){
    if(i)assert.ok(C.switchRole(s,i))
    assert.equal(s.book,shared)
    assert.equal(s.armory.silver,0)
    assert.deepEqual(s.book.mastery,[0,0,0])
    assert.equal(s.armory.level,1)
    assert.equal(s.armory.path,undefined)
    assert.equal(s.settings.arts,undefined)
    s.armory.silver=203*i
    s.armory.level=2+i
    s.armory.slots.chest.rank=i
    s.book.mastery[i%3]=12+i
    s.settings.dye=i
    assert.ok(C.chooseTalent(s,0,1+i%2))
    if(i!==2)assert.ok(D.selectArt(s,i%3,1))
    assert.ok(validSave(s))
    snapshots.push(JSON.stringify(C.kitOf(s,i)))
  }
  s.book.parries=88
  for(const i of [2,3,0,4,1,2]){
    s=roundTrip(s)
    assert.ok(C.switchRole(s,i))
    assert.equal(s.book.parries,88)
    assert.equal(s.roster[i],null)
    for(let j=0;j<5;j++)assert.equal(JSON.stringify(C.kitOf(s,j)),snapshots[j])
  }
})

test('save validation rejects malformed active and resting class builds',()=>{
  const s=fresh(4)
  assert.ok(validSave(s))
  for(const change of [
    a=>a.role=1.2,a=>a.role=null,a=>a.role=6,a=>a.roster=[],
    a=>a.roster[4]=a.roster[0],a=>a.roster[0].dye=-1,
    a=>a.roster[0].mastery=[14,-1,0],a=>a.roster[0].arts=[0,0,1],
    a=>a.roster[0].armory.path=[0,2,0],a=>a.armory.path=[3,0,0],
    a=>a.armory.path=[1,0,0],a=>a.armory.path=[0,0],a=>a.settings.guide='yes',
    a=>a.settings.arts=[1,0,0],a=>{a.book.mastery=[12,12,12];a.settings.arts=[0,1,0]}
  ]){
    const t=structuredClone(s)
    change(t)
    assert.equal(validSave(t),false,String(change))
    assert.equal(roundTrip(t),undefined)
  }
})

for(const [id,role] of C.ROLES.entries()){
  test(role.name+' has its own gear, base stats, mutually exclusive class talents and training build',()=>{
    const s=fresh(id)
    const a=s.armory
    assert.equal(C.current(s),role)
    assert.equal(D.sheet(s).role,id)
    for(const [stat,amount] of Object.entries(role.stats))check(D.sheet(s)[stat],A.stats(a)[stat]+amount)
    const gear=a.bag.map(it=>C.gear(s,it))
    if(id)assert.deepEqual(gear.slice(0,6).map(i=>i.name),role.starter)
    assert.equal(new Set(gear.map(i=>i.name)).size,7)
    assert.equal(C.pointsReady(a),0)
    for(const [tier,level] of C.TIERS.entries()){
      a.level=level-1
      assert.equal(C.chooseTalent(s,tier,1),false)
      a.level=level
      assert.equal(C.pointsReady(a),1)
      const base=D.baseSheet(s)
      for(const [side,trait] of role.talents[tier].entries()){
        assert.ok(C.chooseTalent(s,tier,side+1))
        const now=D.baseSheet(s)
        for(const [k,v] of Object.entries(trait.stats))check(now[k],base[k]+v)
        assert.equal(C.pointsReady(a),0)
        assert.equal(C.chooseTalent(s,tier,side+1),false)
        assert.ok(validSave(s))
      }
      assert.ok(C.chooseTalent(s,tier,0))
      assert.deepEqual(D.baseSheet(s),base)
      assert.ok(C.chooseTalent(s,tier,1))
    }
    for(const bad of [0.5,-1,3,null,NaN])assert.equal(C.chooseTalent(s,1,bad),false)
    D.createRun(s,41)
    const before=structuredClone(s)
    const hall=createHall(s,true,(id+1)%5)
    assert.equal(C.roleOf(hall.kit),(id+1)%5)
    assert.equal(hall.kit.armory.level,A.MAX_LEVEL)
    hall.kit.armory.silver=10000
    assert.ok(C.chooseTalent(hall.kit,2,2))
    assert.ok(D.selectArt(hall.kit,0,1,hall.arts))
    assert.deepEqual(s,before)
    assert.deepEqual(roundTrip(s),JSON.parse(JSON.stringify(s)))
  })
  if(id)test(role.name+' shares its alternate art across all three forms at 12 class kills',()=>{
    const s=fresh(id)
    s.book.mastery=[3,4,4]
    assert.equal(D.selectArt(s,0,1),false)
    s.book.mastery[1]++
    assert.ok(D.selectArt(s,2,1))
    for(let w=0;w<3;w++){
      assert.equal(D.technique(s,w),role.arts[1])
      assert.equal(D.artChoice(roundTrip(s),w),1)
    }
    assert.ok(C.switchRole(s,0))
    assert.equal(D.artChoice(s,2),0)
    assert.equal(D.skilled(s,0),false)
  })
}

test('pointer aim is independent of nearby bodies and camera-forward fallback is stable',()=>{
  const camera={x:0,y:4,z:5,aspect:1.6,fov:60,pitch:.34}
  const h={x:0,z:0},forward={x:0,z:-1}
  assert.deepEqual(pointerDirection(camera,forward,h,null),forward)
  const at=(x,y)=>pointerDirection(camera,forward,h,{x,y})
  check(at(.5,.5).x,0)
  check(at(.5,.5).z,-1)
  check(at(.1,.5).x,-at(.9,.5).x)
  assert.ok(at(.9,.5).x>.6)
  assert.ok(at(.5,.98).z>.9)
  for(const x of [0,.25,.5,.75,1])for(const y of [0,.5,1]){
    const d=at(x,y)
    check(Math.hypot(d.x,d.z),1)
  }
})

test('leap preview is clipped by boundaries, walls and pillars along the chosen ray',()=>{
  const room={rx:14,rz:16,pillars:[],walls:[]},h={x:0,z:0},d={x:0,z:-1}
  check(reach(room,h,d,5.8,.4),5.8)
  check(reach(room,{x:0,z:-14},d,5.8,.4),1.6)
  room.walls.push({x:0,z:-4,hx:1,hz:.5})
  check(reach(room,h,d,5.8,.4),3.101)
  room.pillars.push({x:0,z:-3,r:.75})
  check(reach(room,h,d,5.8,.4),1.851)
  check(reach(room,h,{x:1,z:0},5.8,.4),5.8)
})

test('escalating difficulty preserves predictable gate previews and safe noncombat rooms',()=>{
  const ids=new Set()
  const modes=['story','normal','nightmare','abyss']
  for(const [i,mode] of modes.entries()){
    if(i){
      const p=MODES[modes[i-1]],q=MODES[mode]
      assert.ok(p.power<q.power&&p.hp<q.hp&&p.pace<q.pace&&p.heal>q.heal)
    }
    const s=fresh(0),r=D.createRun(s,712,[],mode)
    const entry=D.buildRoom(r)
    assert.equal(entry.spawns.filter(f=>f.kind!=='urn').length,mode==='story'?2:3)
    for(let depth=1;depth<24;depth++){
      r.depth=depth;r.type=D.routes(r.seed,depth)[0]
      const room=D.buildRoom(r)
      if(room.boss)assert.equal(room.escort?.length||0,[0,1,2,2][i])
      for(const g of room.gates){
        const next=D.buildRoom({...r,depth:depth+1,type:g.type})
        assert.deepEqual(next.curse,g.curse)
        if(mode==='story')assert.equal(g.curse,null)
        if(g.curse)ids.add(g.curse.id)
      }
      for(const t of ['entry','trader','vault','practice'])assert.equal(affliction(1,mode,depth,t),null)
    }
  }
  assert.equal(ids.size,3)
})

test('the second phase gives warning and calls one escort exactly once',()=>{
  const arcs=[],spawns=[],boss={boss:true,enraged:false}
  const g={room:{escort:[{x:0,z:-11},{x:4,z:-11}]},stage:{},data:{hero:{}},
    ui:{notify(){}},view:{fx:{ring(...a){arcs.push(a)}}},engine:{spawn(f){spawns.push(f)}},audio:{sfx(){}}}
  for(let i=0;i<10;i++)perilTick(g,[boss],.1)
  assert.equal(arcs.length,0)
  boss.enraged=true
  perilTick(g,[boss],.1)
  assert.equal(arcs.length,2)
  assert.equal(spawns.length,0)
  for(let i=0;i<60;i++)perilTick(g,[boss],.1)
  assert.deepEqual(spawns,g.room.escort)
  assert.equal(arcs.length,2)
})

test('a compressed chase camera keeps its reticle on the true projected ray',()=>{
  const at=(d,side,y)=>({x:510+d*8,y:440-d*100+y*4,behind:false})
  const mark=visibleMark(at,11,1.05,1280,800)
  assert.equal(mark.clipped,true)
  assert.ok(mark.y>=88&&mark.y<89)
  check(mark.x,510+(444.2-mark.y)*.08)
  const center=visibleMark(at,2,1.05,1280,800)
  assert.deepEqual(center,at(2,0,1.05))
  const hidden=visibleMark(()=>({behind:true,x:Infinity,y:NaN}),6,1.05,1280,800)
  assert.ok(Number.isFinite(hidden.x)&&Number.isFinite(hidden.y)&&hidden.clipped)
})
