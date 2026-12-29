import * as T from 'three'
import {worldPalette} from './world-materials.js'

// One light owns the shadow map. A broad sky fill and an opposing grazing
// light give readable silhouettes even when the hero faces away from the key.
// Colors here are display swatches. Grade multipliers operate in linear RGB.
const courts=[
  {key:0xc0d9ff,rim:0x82d5ff,sky:0x91a5c4,ground:0x46323d,fog:0x233652,
    powers:[1.76,1.14,.72],azimuth:-12,shaftTint:0x94d8ff,
    shadows:[.83,.96,1.07],lights:[1.08,1.01,.95],strength:.91},
  {key:0xb9e4e9,rim:0x77ffcc,sky:0x94c2bf,ground:0x313b46,fog:0x15383e,
    powers:[1.68,1.21,.69],azimuth:12,shaftTint:0x94ffe6,
    shadows:[.82,1.02,1.04],lights:[1.08,1.02,.89],strength:.88},
  {key:0xd7dffc,rim:0xff753b,sky:0xa099bb,ground:0x9b4334,fog:0x442534,
    powers:[1.38,1.63,.74],azimuth:-14,shaftTint:0xffb273,
    shadows:[.89,.88,1.13],lights:[1.12,.97,.86],strength:.94},
  {key:0xc7d9ff,rim:0xe597fd,sky:0xaba0d1,ground:0x463254,fog:0x302447,
    powers:[1.56,1.42,.74],azimuth:11,shaftTint:0xc4afff,
    shadows:[.92,.86,1.11],lights:[1.04,1,1.04],strength:.89}
]
export function lightingFor(room={},classic=false){
  const interior=!!room.interior,maze=!!room.maze
  const region=maze?0:room.biome||0,p=worldPalette(region),c=courts[region]||courts[0]
  if(classic)return {
    id:'classic',classic,interior,maze,region,
    key:maze?0xc6dbff:p.key,rim:maze?0x72beff:p.rim,sky:maze?0x9cabd0:p.hemi,ground:maze?0x4c374e:p.ground,
    keyAt:interior?[6,14,-8]:[8,16,5],rimAt:interior?[-5,5,6]:[-4,6,-9],
    powers:interior?[1.18,1.21,.78]:[1.84,1.32,.9],
    fog:maze?0x293247:interior?0x14182b:p.fog,density:maze?.018:interior?.021:.019,
    reflection:interior?.14:.23,lantern:interior?5.9:4.6,shaftTint:0xffffff,
    shadows:[1,1,1],lights:[1,1,1],strength:1
  }
  const rig={...c,classic,interior,maze,region,id:'court-'+region,
    keyAt:[c.azimuth,16,-9],rimAt:[c.azimuth<0?7:-7,4.8,-9],
    lantern:5.35,density:.021,reflection:.31}
  if(maze)Object.assign(rig,{id:'passages',fog:0x24334c,density:.017,
    key:0xc6dbff,sky:0x9cabd0,rim:0x72beff,lantern:5.8,powers:[1.87,1.24,.82]})
  if(interior)Object.assign(rig,{id:'crypt-'+region,
    key:0xc3dcff,sky:0x909ccc,ground:0x5b354b,fog:0x111930,
    keyAt:[-4.3,10,-17],rimAt:[6,5,5],powers:[1.22,1.07,.68],
    lantern:6.1,density:.022,reflection:.23,shaftTint:0x82cfff,strength:.96})
  return rig
}

// Build a small linear HDR panorama locally. Direction and height determine
// where the window, sky and floor meet. Three prefilters the result with
// PMREM, so a polished blade resolves windows while rough stone blends them.
export function chamberMap(rig){
  const w=256,h=w/2,texels=new Uint16Array(w*h*4)
  const {interior,region}=rig, palette=worldPalette(region)
  const key=new T.Vector3(...rig.keyAt).normalize(),rim=new T.Vector3(...rig.rimAt).normalize()
  const col=v=>new T.Color(v)
  const sun=col(rig.key),sky=col(rig.sky),edge=col(rig.rim),floor=col(rig.ground)
  const torch=col(palette.fire),glass=col(palette.magic),d=new T.Vector3()
  const rgb=new T.Color(),put=T.DataUtils.toHalfFloat
  function add(c,s){rgb.r+=c.r*s;rgb.g+=c.g*s;rgb.b+=c.b*s}
  for(let j=0,i=0;j<h;j++){
    const latitude=((j+.5)/h-.5)*Math.PI,up=Math.sin(latitude),rad=Math.cos(latitude)
    const archHeight=interior?.74:.5
    for(let u=0;u<w;u++){
      const theta=((u+.5)/w-.5)*Math.PI*2
      d.set(rad*Math.cos(theta),up,rad*Math.sin(theta))
      const bay=theta*(interior?12:16),offset=Math.abs(Math.sin(bay*.5))
      const crown=archHeight*(1-.55*offset*offset)
      const open=offset<.82&&up>.04&&up<crown
      const window=open&&offset>.11&&Math.abs(up-.22)>.018
      const horizon=Math.max(0,1-Math.abs(up)*3.5)
      const arc=up<0?.06:interior?.06:(open||up>crown?.31+.61*up:.055)
      rgb.copy(floor).multiplyScalar(up<0?.44:.08)
      add(sky,arc+horizon*.18)
      if(interior&&window){
        const pane=Math.cos(37*up+2*bay)>.5?edge:glass
        add(pane,.72+.22*Math.cos(7*bay))
      }
      const flare=Math.max(0,1-17*Math.abs(up-.085))*Math.max(0,1-offset*3.2)
      add(torch,flare*flare*6.4+Math.pow(horizon,5)*.24)
      add(sun,Math.pow(Math.max(0,d.dot(key)),interior?72:46)*4.7)
      add(edge,Math.pow(Math.max(0,d.dot(rim)),70)*4.1)
      texels[i++]=put(rgb.r);texels[i++]=put(rgb.g);texels[i++]=put(rgb.b);texels[i++]=put(1)
    }
  }
  const map=new T.DataTexture(texels,w,h,T.RGBAFormat,T.HalfFloatType)
  map.name='Vesperfall / '+rig.id
  map.mapping=T.EquirectangularReflectionMapping
  map.minFilter=map.magFilter=T.LinearFilter
  map.wrapS=T.RepeatWrapping
  map.needsUpdate=true
  return map
}
