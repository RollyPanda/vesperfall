import * as C from './classes.js'
import {validExcursion} from './maze.js'
import {validArmory,RUNES} from './armory.js'
import {DYES,MEDALS,MASTERY,ENEMIES,ROUTES,OATHS,RELICS,hash,newSave,routes} from './descent.js'

const PREFIX='vesperfall.v1.'
const SLOTS=[PREFIX+'dawn',PREFIX+'dusk']
const ok=(n,low=0,high=Number.MAX_SAFE_INTEGER)=>Number.isFinite(n)&&n>=low&&n<=high
const ints=(n,low,high)=>Number.isInteger(n)&&ok(n,low,high)
const known=(a,set)=>Array.isArray(a)&&a.length<=set.length&&new Set(a).size===a.length&&a.every(v=>set.includes(v))
const trace=a=>Array.isArray(a)&&a.length<=6&&a.every(x=>ints(x,0,7))
const bool=v=>typeof v==='boolean'
const allowedOaths=OATHS.map(o=>o.id),loot=RELICS.map(r=>r.id)
const mode=x=>['normal','nightmare','story','abyss'].includes(x)
function validSummary(s){
  return s===null||(s&&(s.keptXP===undefined||ints(s.keptXP,1,60))&&ints(s.seed,1,0xffffffff)&&ints(s.depth,1)&&['fallen','retired','victory'].includes(s.result)&&
    known(s.oaths,allowedOaths)&&['rooms','kills','parries','time','silver','secrets'].every(k=>ok(s[k])))
}
function validKit(kit,role){
  if(!kit||!validArmory(kit.armory)||!C.validPath(kit.armory)||!ints(kit.dye,0,DYES.length-1))return false
  const {mastery,arts}=kit
  if(!Array.isArray(mastery)||mastery.length!==3||!mastery.every(n=>ints(n)))return false
  if(arts===undefined)return true
  if(!Array.isArray(arts)||arts.length!==3||!arts.every(i=>ints(i,0,1)))return false
  if(role===0)return arts.every((v,w)=>!v||mastery[w]>=MASTERY[1])
  return !arts[1]&&!arts[2]&&(!arts[0]||mastery.reduce((a,b)=>a+b,0)>=MASTERY[1])
}
export function validSave(s){
  try{
    if(s.version!==1||!C.validRole(s.role===undefined?0:s.role))return false
    const {book:b,settings:o,run:r}=s
    const role=C.roleOf(s)
    if(!validKit(C.kitOf(s,role),role))return false
    if(s.roster!==undefined){
      if(!Array.isArray(s.roster)||s.roster.length!==C.ROLES.length||s.roster[role]!==null||
        !s.roster.every((entry,i)=>entry===null||validKit(entry,i)))return false
    }else if(role!==0)return false
    if(o.guide!==undefined&&!bool(o.guide))return false
    if(o.software!==undefined&&!bool(o.software))return false
    if(o.shafts!==undefined&&!bool(o.shafts))return false
    if(o.lighting!==undefined&&!['moonlit','classic'].includes(o.lighting))return false
    if(o.exposure!==undefined&&!ok(o.exposure,.7,1.5))return false
    if(!ok(o.music,0,1)||!ok(o.sound,0,1)||!ints(o.quality,0,2)||!ints(o.dye,0,DYES.length-1)
      ||!ok(o.shake,0,1)||!ok(o.fov,50,85)||!ok(o.sensitivity,0.1,4)||!mode(o.mode)
      ||!['muted','numbers','tips','motion','invert'].every(k=>bool(o[k])))return false
    if(!['runs','wins','depth','parries','evades','crit','best','rooms','echo','secrets','oathWin','totalTime','fastest'].every(k=>ok(b[k]))
      ||!Array.isArray(b.mastery)||b.mastery.length!==3||!b.mastery.every(n=>ints(n))
      ||typeof b.kills!=='object'||Array.isArray(b.kills)||!Object.entries(b.kills).every(([k,v])=>Object.hasOwn(ENEMIES,k)&&ints(v))
      ||!known(b.medals,MEDALS.map(m=>m[0]))||!known(b.relics,loot)||!validSummary(b.lastRun))return false
    if(b.labyrinths!==undefined&&!ints(b.labyrinths))return false
    const f=b.remnant
    if(f!==undefined&&(!f||f.role!==undefined&&!C.validRole(f.role)||!ints(f.seed,1,0xffffffff)||!ints(f.depth,1,100000)||!ints(f.weapon,0,2)||
      !ints(f.tier,0,5)||!trace(f.moves)||!known(f.relics,loot)||f.relics.length>3))return false
    if(b.heirloom!==undefined&&!loot.includes(b.heirloom))return false
    if(r===null)return true
    if(r.trace!==undefined&&!trace(r.trace))return false
    if(!validExcursion(r))return false
    if(!ints(r.seed,1,0xffffffff)||!ints(r.depth,1,100000)||!known(r.oaths,allowedOaths)||!mode(r.mode)
      ||!known(r.relics,loot)||!bool(r.daily)||!bool(r.claimed)||!bool(r.won)||!ok(r.hp,1,1000)
      ||!ok(r.energy,0,100)||!ints(r.flasks,0,5)||!['kills','parries','time','silver','rooms','secrets'].every(k=>ok(r[k]))
      ||!Array.isArray(r.route)||r.route.length!==r.depth-1||!r.route.every(k=>Object.hasOwn(ROUTES,k))
      ||!routes(r.seed,r.depth).includes(r.type))return false
    const p=r.pending
    if(p!==null&&(!r.claimed||!known(p.offered,loot)||!known(p.picked,p.offered)||!p.picked.every(id=>r.relics.includes(id))
      ||!bool(p.secret)||!bool(p.traded)||!Array.isArray(p.runes)||!p.runes.every(id=>RUNES.some(r=>r.id===id))
      ||!Array.isArray(p.items)||!p.items.every(id=>ints(id))||
      !['xp','silver','levels','healed','salvage'].every(k=>ok(p[k]))))return false
    return true
  }catch{return false}
}
export function encode(save,sequence=0){
  const data=JSON.stringify(save)
  return JSON.stringify({game:'Vesperfall',sequence,data,checksum:hash(sequence,data)})
}
export function decode(text){
  if(typeof text!=='string'||text.length>2000000)return null
  try{
    const {game,data,checksum,sequence}=JSON.parse(text)
    if(game!=='Vesperfall'||!ints(sequence)||hash(sequence,data)!==checksum)return null
    const save=JSON.parse(data)
    return validSave(save)?{save,sequence}:null
  }catch{return null}
}
// Alternate slots. A failed write leaves the last complete snapshot intact.
// Reads prefer the highest verified revision, regardless of which slot it is in.
export class Vault{
  constructor(storage){
    this.seq=0;this.slot=1;this.warning='';this.blocked=false
    this.raw=[null,null];this.stale=false
    try{this.storage=storage??window.localStorage}catch{this.storage=null}
  }
  read(){
    this.seq=0;this.slot=1;this.warning='';this.stale=false;this.blocked=false
    let found=0,best=null
    try{
      SLOTS.forEach((key,index)=>{
        const source=this.raw[index]=this.storage.getItem(key)??null
        if(!source)return
        found++
        const file=decode(source)
        if(file&&file.sequence>this.seq){best=file;this.seq=file.sequence;this.slot=index}
        if(!file)this.warning='The last save was damaged. Loaded the previous checkpoint.'
      })
    }catch{this.warning='Browser storage is unavailable. Export your save before closing.'}
    if(!best&&found){this.blocked=true;this.warning='Could not verify either save. Import a backup or export this session manually.'}
    return best?.save||newSave(crypto.getRandomValues(new Uint32Array(1))[0])
  }
  store(s){
    if(this.blocked||this.stale)return false
    if(!validSave(s)){this.warning='Checkpoint could not be verified. Your previous save is safe.';return false}
    try{
      // Another tab may already have advanced the same character. Comparing
      // both byte strings also catches replacement by a different save at
      // the same revision. Never overwrite a newer checkpoint on pagehide.
      if(SLOTS.some((key,i)=>(this.storage.getItem(key)??null)!==this.raw[i])){
        this.stale=true
        this.warning='Progress changed in another tab. Export this session or reload for the latest save.'
        return false
      }
      const next=1-this.slot,key=SLOTS[next],data=encode(s,this.seq+1)
      this.storage.setItem(key,data)
      if(this.storage.getItem(key)!==data)throw Error('Storage failed')
      this.raw[next]=data;this.slot=next;this.seq++;this.warning=''
      return true
    }catch{
      this.warning='Autosave unavailable. Export your save before closing.'
      return false
    }
  }
  take(text){
    const file=decode(text)
    if(!file)return null
    // Confirmation explicitly replaces the current character. Base this
    // revision on the latest visible save, including changes from other tabs.
    this.read()
    this.blocked=false
    if(!this.store(file.save))this.warning='Imported for this session only. Export before closing.'
    return file.save
  }
  download(s){
    const url=URL.createObjectURL(new Blob([encode(s,this.seq)],{type:'application/json'}))
    const link=document.createElement('a')
    link.href=url;link.download='Vesperfall-level-'+s.armory.level+'-'+new Date().toISOString().slice(0,10)+'.json'
    document.body.append(link);link.click();link.remove()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
}
