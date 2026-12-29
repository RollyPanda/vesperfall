import * as T from 'three'
import {cast} from './actor-mesh.js'
import {heightMap,tailor} from './actor-outfit.js'
import {humanMotion} from './actor-motion.js'
import {kennel,beastMotion} from './actor-beast.js'
import {gearKey} from './actor-wardrobe.js'

// Template geometry is immutable. Active copies own their material and skeleton,
// allowing independently timed hits, attacks and spectral echoes.
const templates=new Map()
const crowns={hero:2.03,guard:1.98,hound:1.08,archer:1.98,maul:1.96,seer:2.312,duelist:1.89,abbot:2.222,widow:2.516,regent:2.181}

function socket(bone,name,point){
  const node=new T.Object3D()
  node.name=name;node.position.fromArray(point)
  bone.add(node)
  return node
}

export function createActor(opts={}){
  const {kind='hero',biome=0,elite=false,weapon=0,tier=0,dye,ghost=false}=opts
  if(!Object.hasOwn(heightMap,kind))throw new Error('Unknown Vesperfall character '+kind)
  const hero=kind==='hero',beast=kind==='hound'
  const role=hero&&Number.isInteger(opts.role)&&opts.role>=0&&opts.role<=4?opts.role:0
  const gear=hero?opts.gear:null
  const options={kind,biome,elite,weapon,tier:hero?tier:0,dye,ghost,role,gear}
  const key=hero?[kind,role,weapon,tier,dye==null?'default':new T.Color(dye).getHexString(),gearKey(gear)].join('/'):
    [kind,biome,elite].join('/')
  let template=templates.get(key)
  if(!template){
    template=beast?kennel(options):tailor(options)
    templates.set(key,template)
  }
  template.refs++
  const root=new T.Group()
  root.name=kind
  const {mesh,b,skeleton,mat}=cast(template,root,kind)
  const height=heightMap[kind]*(elite&&!hero?1.072:1)
  mesh.scale.setScalar(height/crowns[kind])
  if(ghost){
    mat.dispose()
    mesh.material=new T.MeshBasicMaterial({
      color:0x61ffed,transparent:true,opacity:.36,depthWrite:false,
      blending:T.AdditiveBlending
    })
    mesh.castShadow=false
    mesh.receiveShadow=false
  }
  const {data}=template
  const hilt=socket(b[data.weaponBone],'hilt',data.hilt)
  const tip=socket(b[data.weaponBone],'tip',data.tip)
  const offTip=data.offhand?socket(b['hand1'],'offTip',data.offhand.tip):null
  const offHilt=data.offhand?socket(b['hand1'],'offHilt',data.offhand.hilt):null
  const motion=beast?beastMotion(b):humanMotion(b,options,data)
  let disposed=false,leftLead=false
  function update(state={},dt=0){
    motion(state,Math.max(0,Math.min(.125,dt)))
    leftLead=!!offTip&&state.action==='light'&&state.combo===1
    if(!ghost){
      const {hit=0,glow=0}=state
      const flash=hit*hit*1.44
      if(hero)mat.emissive.setRGB(flash+.014*glow,flash*.81+.224*glow,flash*.61+.257*glow)
      else mat.emissive.setRGB(flash+.246*glow,flash*.79+.036*glow,flash*.56+.01*glow)
    }
  }
  function dispose(){
    if(disposed)return
    disposed=true
    root.removeFromParent()
    skeleton.dispose()
    mesh.material.dispose()
    if(--template.refs===0){
      template.geometry.dispose()
      templates.delete(key)
    }
  }
  update()
  root.updateMatrixWorld(true)
  return {root,mesh,role,height,update,dispose,
    get tip(){return leftLead?offTip:tip},get hilt(){return leftLead?offHilt:hilt},
    offTip,offHilt}
}
