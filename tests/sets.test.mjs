import assert from 'node:assert/strict'
import test from 'node:test'
import * as A from '../web/armory.js'
import * as C from '../web/classes.js'
import * as D from '../web/descent.js'
import {arsenal,arsenalEvent,itemSummary} from '../web/arsenal.js'
import {decode,encode,validSave} from '../web/save.js'
import {createHall} from '../web/training.js'

// A single deterministic bag covers all 36 ordinary drop patterns. Use the
// same rolls for each role to separate class identity from the item keys.
function fullBag(role){
  const s=D.newSave(6)
  if(role)assert.ok(C.switchRole(s,role))
  s.armory=A.createArmory(6)
  A.grant(s.armory,{drops:140,minRarity:1})
  assert.ok(validSave(s))
  return s
}
const item=(s,key)=>s.armory.bag.find(i=>i.key===key)
const equip=(s,key)=>A.equip(s.armory,item(s,key).id)
const byKey=s=>[...new Map(s.armory.bag.map(i=>[i.key,i])).values()]

test('class catalogs cover all starters and drops without rewriting the saved items or advancing loot',()=>{
  const names=new Set(),lore=new Set()
  for(const [id,role] of C.ROLES.entries()){
    const s=fullBag(id),before=structuredClone(s)
    const bag=byKey(s)
    assert.equal(bag.length,43)
    for(const it of bag){
      const shown=C.gear(s,it)
      if(!id||it.slot==='charm')assert.equal(shown,it)
      if(it.slot==='charm')continue
      assert.deepEqual({...shown,name:it.name,description:it.description},it)
      assert.ok(shown.name&&shown.description,role.name+' '+it.key)
      assert.ok(!names.has(shown.name),shown.name)
      assert.ok(!lore.has(shown.description),shown.description)
      names.add(shown.name)
      lore.add(shown.description)
      if(it.starter||it.slot==='weapon')assert.equal(C.armorSet(s,it),null)
    }
    assert.equal(C.wornSets(s).size,0)
    assert.equal(role.sets.length,3)
    for(const set of role.sets)for(const slot of C.ARMOR_SLOTS){
      assert.equal(bag.filter(i=>i.slot===slot&&C.armorSet(s,i)===set).length,2)
    }
    assert.deepEqual(s,before)
    assert.deepEqual(A.grant(s.armory),A.grant(before.armory))
  }
  assert.equal(names.size,180)
  const archer=fullBag(2)
  assert.equal(C.gear(archer,item(archer,'wa')).name,'Siege Longbow')
})

for(const [id,role] of C.ROLES.entries()){
  test(role.name+' gets only the earned thresholds for every starter and armor set combination',()=>{
    const s=fullBag(id)
    const options=C.ARMOR_SLOTS.map(slot=>[null,...role.sets].map(set=>
      s.armory.bag.find(i=>i.slot===slot&&C.armorSet(s,i)===set)))
    for(const helm of options[0])for(const chest of options[1])for(const boots of options[2]){
      const worn=[helm,chest,boots]
      for(const it of worn)A.equip(s.armory,it.id)
      const expected=A.stats(s.armory)
      for(const set of role.sets){
        const n=worn.filter(i=>C.armorSet(s,i)===set).length
        assert.equal(C.wornSets(s).get(set)||0,n)
        set.bonuses.forEach((bonus,index)=>{
          if(n>=index+2)for(const [key,value] of Object.entries(bonus)){
            assert.ok(value>=2&&value<=5)
            expected[key]=Math.min(A.STAT_CAPS[key],expected[key]+value)
          }
        })
      }
      for(const [key,value] of Object.entries(role.stats))expected[key]=Number((expected[key]+value).toFixed(2))
      assert.deepEqual(D.sheet(s),{...expected,role:id})
    }
  })

  test(role.name+' preview equals equip through set gains, losses, same-family swaps and active relics',()=>{
    const s=fullBag(id),a=s.armory
    a.level=6
    assert.ok(C.chooseTalent(s,2,1))
    s.book.mastery=[40,12,220]
    a.slots.helm.rank=5
    a.runes.sight=7
    assert.ok(A.socket(a,'helm','sight'))
    D.createRun(s,44).relics.push('shell','wind','ink')
    for(const key of ['h1','c2','b5','h4','b0','c3','h3','s3','s4','s5','h2','c5','b3','wa','t4']){
      const it=item(s,key),before=JSON.stringify(s),preview=C.gear(s,it)
      const base=D.baseSheet(s,preview),next=D.sheet(s,preview)
      assert.equal(JSON.stringify(s),before)
      assert.ok(A.equip(a,it.id))
      assert.deepEqual(D.baseSheet(s),base,key)
      assert.deepEqual(D.sheet(s),next,key)
    }
    const current=C.armorSet(s,item(s,'b3'))
    assert.equal(C.wornSets(s).get(current),3)
    a.silver=200
    assert.ok(A.reforge(a,item(s,'b3').id))
    assert.equal(C.wornSets(s).get(current),3)
    const copy=decode(encode(s))?.save
    assert.deepEqual(copy,JSON.parse(JSON.stringify(s)))
    assert.deepEqual(D.sheet(copy),D.sheet(s))
  })
}

test('the reward and equipment comparison identify both set effects and the net change',()=>{
  const s=fullBag(2)
  for(const key of ['h1','c2','b0'])equip(s,key)
  const it=item(s,'c3')
  const g={kit:s,mutable:false,stats:D.sheet(s)}
  const gear=arsenal(g,{slot:'chest',id:it.id})
  const drop=itemSummary(s,it)
  for(const html of [gear,drop]){
    assert.match(html,/Osprey Harness/)
    assert.match(html,/Falcon set\s+<span>1 → 2 \/ 3/)
    assert.match(html,/Hart 2 → 1 · −2% damage reduction/)
    assert.match(html,/Net change.*\+3% attack speed/)
    // This piece's stronger base armor cancels the lost set bonus.
    const net=html.split('Net change')[1].split('</div>')[0]
    assert.doesNotMatch(net,/damage reduction/)
  }
  assert.match(gear,/class="active"><b>2 pc<\/b> \+3% attack speed/)
  assert.match(gear,/data-act="equip:\d+"[^>]*disabled/)
  assert.match(gear,/Hart set · 2\/3/)
  const starter=arsenal(g,{slot:'helm',id:item(s,'s3').id})
  assert.match(starter,/Hart 2 → 1/)
  const empty=D.newSave()
  const first=arsenal({kit:empty,stats:D.sheet(empty)},{tab:'sheet'})
  assert.match(first,/Rampart · Helm · Missing/)
  assert.doesNotMatch(first,/data-act="setpiece:/)
})

test('practice set inspection and equipment use the temporary character, including their dormant gear',()=>{
  const save=fullBag(2)
  equip(save,'h1')
  equip(save,'c2')
  assert.ok(C.switchRole(save,4))
  D.createRun(save,37)
  const before=structuredClone(save)
  const {kit,arts}=createHall(save,true,2)
  const g={kit,save,training:true,trial:arts,mutable:true,modify:fn=>fn(kit.armory),audio:{sfx(){}},
    get stats(){return D.baseSheet(kit,null,arts)}}
  const ui={g,params:{},refresh(){},notify(){}}
  assert.ok(arsenalEvent(ui,'setview'))
  assert.equal(ui.params.tab,'sheet')
  const sheet=arsenal(g,ui.params)
  assert.match(sheet,/Hart · Helm · Equipped · Buckskin Cap/)
  assert.doesNotMatch(sheet,/Ironclad|Wyvern/)
  const boots=sheet.match(/data-act="setpiece:(\d+)"[^>]*Hart · Boots · Inspect/)[1]
  assert.ok(arsenalEvent(ui,'setpiece',boots))
  assert.deepEqual(ui.params,{tab:'kit',slot:'boots',id:Number(boots)})
  const choice=arsenal(g,ui.params)
  assert.match(choice,/2 → 3 \/ 3/)
  assert.match(choice,/class="active"><b>3 pc<\/b> \+5% roll cost reduction/)
  assert.ok(arsenalEvent(ui,'equip',boots))
  assert.equal(C.wornSets(kit).get(C.current(kit).sets[0]),3)
  assert.deepEqual(save,before)
})

test('item identity is canonical on import and untrusted set metadata is ignored',()=>{
  const s=fullBag(0)
  const invalid='<img src=x onerror=alert(1)>'
  s.armory.sets=[{name:invalid,bonuses:[{armor:999}]}]
  const copy=decode(encode(s)).save
  assert.equal(C.wornSets(copy).size,0)
  assert.doesNotMatch(arsenal({kit:copy,stats:D.sheet(copy)},{tab:'sheet'}),/<img/)
  for(const key of ['name','description','key','set']){
    const forged=structuredClone(s)
    item(forged,'h4')[key]=invalid
    assert.equal(decode(encode(forged)),null)
  }
  const damaged=item(s,'h4')
  damaged.name=damaged.description=damaged.affix.name=invalid
  const detail=arsenal({kit:s,mutable:true},{slot:'helm',id:damaged.id})
  assert.doesNotMatch(detail+itemSummary(s,damaged),/<img/)
  assert.match(detail,/&lt;img/)
})

test('set bonuses stop at the permanent ceiling before class and mastery bonuses',()=>{
  const s=fullBag(1)
  for(const key of ['h1','c0','b5'])equip(s,key)
  const capped={...A.stats(s.armory),armor:A.STAT_CAPS.armor-1,thorns:A.STAT_CAPS.thorns}
  const sheet=C.modifyStats(s,capped)
  assert.equal(sheet.armor,A.STAT_CAPS.armor+C.current(s).stats.armor)
  assert.equal(sheet.thorns,A.STAT_CAPS.thorns)
})
