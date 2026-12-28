// The field order mirrors src/api.rs. The view into WebAssembly memory lives
// only as long as this synchronous decode, so memory growth is harmless.
import {encodeMoves} from './echo.js'
export const KINDS = ['hero','guard','hound','archer','maul','seer','duelist','abbot','widow','regent','urn','dummy','beacon','revenant']
export const ACTIONS = ['idle','light','heavy','charge','guard','parry','dodge','leap','echo','stagger','die','windup','attack','recover','cast','drink','sprint']
export const PATTERNS = ['slash','rush','arrow','crush','orbs','riposte','nova','rain','fan','summon','spiral','cleave','siphon']
export const EFFECTS = ['swing','damage','kill','hurt','block','parry','dodge','heal','shatter','wind','strike','shot','burst','echo','endure','break','phase','chain','skill','empty','rebound','evade','spawn','mark']
export const STATS = ['weapon','hp','damage','armor','haste','crit','critDamage','stamina','regen','speed','stagger','dodge','parry','leap','echo','focus','flask','lifesteal','thorns','role']
export const KEY = {light:1,heavy:2,guard:4,dodge:8,leap:16,echo:32,drink:64,sprint:128,skill:256,power:512}
export const TICK = 1/90
export class Engine {
  static async load(bytes) {
    const {instance} = await WebAssembly.instantiate(bytes)
    return new Engine(instance.exports)
  }
  constructor(wasm) {
    this.wasm=wasm
    this.data={hero:{},foes:[],shots:[],zones:[],events:[]}
  }
  room(room,stats,hp,energy,flasks){
    this.wasm.reset(room.seed,room.rx,room.rz,room.startZ,room.pace||1)
    this.equip(stats,hp,energy,flasks)
    for(const o of room.pillars)this.wasm.pillar(o.x,o.z,o.r)
    if(room.walls?.length){
      for(const w of room.walls)this.wasm.wall(w.x,w.z,w.hx,w.hz)
      this.wasm.control(5,0,0)
    }
    if(room.remnant){
      const {weapon,moves}=room.remnant
      this.wasm.revenant(weapon,encodeMoves(moves),moves.length,room.remnant.role??0)
    }
    for(const spawn of room.spawns)this.spawn(spawn)
    this.wasm.control(2,room.delay??0.6,0)
    return this.read()
  }
  equip(stats,hp,energy,flasks){
    STATS.forEach((k,i)=>this.wasm.stat(i,stats[k]||0))
    this.wasm.vitals(stats.perks,hp??stats.hp,energy??50,flasks??2)
  }
  spawn({kind,x,z,hp=1,power=1,elite=false}){
    return this.wasm.spawn(KINDS.indexOf(kind),x,z,hp,power,elite?1:0)
  }
  tick(input){this.wasm.step(input.mx,input.mz,input.dx,input.dz,input.buttons,input.camX??input.dx,input.camZ??input.dz)}
  read(){
    const p=this.wasm.snapshot()
    const mem=this.wasm.memory.buffer
    const f=new Float32Array(mem,p,new Float32Array(mem,p,1)[0])
    const d=this.data
    d.time=f[1];d.freeze=f[7];d.stamina=f[8];d.focus=f[9];d.flasks=f[10];d.invul=f[11]
    d.leap=f[12];d.skill=f[13];d.roll=f[14];d.counter=f[15];d.charge=f[16];d.streak=f[17]
    d.streakTime=f[18];d.history=f[19];d.guardLock=f[20];d.delay=f[21]
    d.power=f[22];d.buff=f[23]
    let j=24
    function body(o,id){
      o.id=id;o.x=f[j++];o.z=f[j++];o.y=f[j++];o.dx=f[j++];o.dz=f[j++]
      o.hp=f[j++];o.max=f[j++];o.vx=f[j++];o.vz=f[j++];o.hit=f[j++]
      o.action=ACTIONS[f[j++]];o.phase=f[j++];o.combo=f[j++];o.elapsed=f[j++]
      o.speed=Math.hypot(o.vx,o.vz)
      o.yaw=Math.atan2(o.dx,o.dz)
      o.forward=o.speed>0.01?(o.vx*o.dx+o.vz*o.dz)/o.speed:0
      o.strafe=o.speed>0.01?(-o.vx*o.dz+o.vz*o.dx)/o.speed:0
      return o
    }
    body(d.hero,0)
    d.ghost=f[6]?body(d.ghost||{},99):null
    d.foes.length=f[2]
    for(let i=0;i<d.foes.length;i++){
      const b=body(d.foes[i]??={},i+1)
      b.kind=KINDS[f[j++]];b.elite=!!f[j++];b.r=f[j++];b.poise=f[j++];b.maxPoise=f[j++]
      b.enraged=!!f[j++];b.pattern=PATTERNS[f[j++]];b.range=f[j++];b.arc=f[j++]
      b.tx=f[j++];b.tz=f[j++];b.burn=f[j++];b.slow=f[j++];b.mark=f[j++]
      b.boss=['abbot','widow','regent','revenant'].includes(b.kind)
      b.enemy=!['urn','dummy','beacon'].includes(b.kind)
    }
    d.shots.length=f[3]
    for(let i=0;i<d.shots.length;i++){
      const s=d.shots[i]??={}
      s.id=f[j++];s.kind=f[j++];s.x=f[j++];s.z=f[j++];s.dx=f[j++];s.dz=f[j++];s.r=f[j++];s.age=f[j++];s.speed=f[j++]
    }
    d.zones.length=f[4]
    for(let i=0;i<d.zones.length;i++){
      const a=d.zones[i]??={}
      a.id=f[j++];a.kind=f[j++];a.x=f[j++];a.z=f[j++];a.r=f[j++];a.time=f[j++];a.delay=f[j++]
    }
    d.events.length=0
    for(let i=0;i<f[5];i++){
      d.events.push({type:EFFECTS[f[j++]],id:f[j++],x:f[j++],z:f[j++],dx:f[j++],dz:f[j++],a:f[j++],b:f[j++],c:f[j++]})
    }
    if(j!==f.length)throw Error('Combat snapshot version mismatch.')
    return d
  }
}
