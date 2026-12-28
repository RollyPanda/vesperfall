import {instruments} from './audio-instruments.js'

// Limits apply per cue. A fan of projectiles hitting at once still sounds
// like a single volley, and an overlapping player parry always comes through.
export const spacing={
  hover:.072,step:.105,steps:.105,charge:.28,damage:.041,kill:.083,hurt:.115,
  shot:.094,strike:.07,wind:.082,block:.073,swing:.045,burst:.071,spawn:.18,
  chain:.093,shatter:.126,empty:.25,heal:.16,heartbeat:.55,loot:.078,
  ghost:.095,mark:.12
}
export const duck={
  parry:.47,hurt:.61,echo:.51,endure:.44,phase:.53,shatter:.7,kill:.77,
  clear:.47,victory:.31,death:.39,portal:.68,treasure:.65,secret:.65,break:.69
}

// Levels are linear. Pitches for impacts are offsets from the recorded root,
// while tonal cues are transposed to the current score's key.
export function cue(name,value=0,shift=0,random=Math.random){
  const notes=[]
  const jitter=(random()-.5)*1.9
  function play(inst,gain,delta=0,time=0,pan=0){
    const pitch=instruments[inst][0]+delta+jitter
    notes.push({name:inst,time,pitch,gain,pan})
  }
  function tune(inst,pitch,gain,time=0,pan=0,length=0){
    notes.push({name:inst,pitch:pitch+shift,time,gain,pan,length})
  }
  function flourish(pitches,volume,spacing=.095){
    pitches.forEach((pitch,i)=>{
      tune('glass',pitch,volume*(1-.055*i),i*spacing,i%2 ? .29:-.29)
    })
  }
  switch(name){
    case 'hover':
      play('tap',.081,10)
      tune('lyre',74,.057,.004,0,.21)
      break
    case 'select':
      play('metal',.111,2);play('tap',.213,1)
      tune('lyre',69,.175,.012,0,.5)
      break
    case 'back':
      play('tap',.162,-3);play('roll',.073,7)
      tune('lyre',62,.114,.02,0,.32)
      break
    case 'start':
      play('drum',.42,3);play('swell',.139,4)
      tune('bell',62,.238,.054,-.15);tune('glass',81,.123,.163,.19)
      break
    case 'equip':
      play('rattle',.18,-4);play('metal',.32,-9,.085);play('boot',.25,-4,.1)
      break
    case 'loot':
      play('metal',.136,5);play('rattle',.115,5,.035)
      tune('glass',74,.14,.035)
      if(value>1)tune('glass',81,.14,.124)
      break
    case 'forge':
      play('anvil',.477,-2);play('slam',.48);play('shards',.109,1,.129)
      tune('bell',74,.146,.205)
      break
    case 'learn':
      flourish([69,74,77,81],.144,.082);play('spell',.109,1)
      tune('lyre',62,.253,.046)
      break
    case 'skill':
      if(value===3){
        play('drum',.4,-5);play('swell',.23,2);play('sub',.2,-3)
        flourish([50,57,62],.09,.075)
        break
      }
      play('swell',.184,value===1?8:11)
      play('sub',.196,5);play('blade',.159,5)
      tune('glass',value===1?69:74,.122)
      break
    case 'charge':
      play('swell',.198,6);play('rattle',.116,-9)
      tune('bell',62,.092,.023)
      break
    case 'step':
    case 'steps':
      if(value>0&&value<.7)break
      play('boot',value>6 ? .245:.159,1)
      play('rattle',value>6 ? .096:.057,-7,.019)
      break
    case 'heartbeat':
      play('sub',.231,8);play('sub',.145,11,.204)
      break
    case 'swing':
      if(value<0){
        play('spell',.23,-2);play('blade',.127,4,.006)
        break
      }
      if(value>=8&&value<12){
        play('drum',.53,-2);play('sub',.4);play('shards',.19,-10,.01)
        play('grit',.24,-5,.045);break
      }
      if(value>=4){
        play('blade',.57,-5,0,.14)
        play('sub',.314,6);play('metal',.126,-11,.067)
        if(value>=16)play('spell',.204,-4,.041,-.34)
      }else{
        const side=value===1?1:-1
        play('blade',.423,value===2?-2:2,0,side*.19)
        play('rattle',.121,-3,.014,-side*.23)
        if(value===2)play('sub',.143,7)
      }
      break
    case 'damage':
      play('slam',value ? .62:.473,value?-2:2)
      play('metal',value ? .352:.218,value?-4:-7,.006)
      play('grit',.184,3,.006)
      if(value){play('sub',.253,3);play('ring',.164,2,.019)}
      break
    case 'kill':
      if(value===10){play('shards',.366,-7);play('slam',.3);break}
      play('slam',.342,-8);play('roll',.262,-4,.022)
      play('shards',.18,-8,.078)
      if(value===2)play('spectre',.18,7)
      else if(value>=7&&value<=9){
        play('spectre',.29,-7)
        play('thunder',.351,1,.114)
        tune('bell',62,.264,.29)
      }
      break
    case 'hurt':
      play('sub',.539,-1);play('slam',.586,-5)
      play('grit',.28,-9,.006);play('metal',.138,-16,.029)
      break
    case 'block':
      play('metal',.448,-7);play('slam',.407,2);play('rattle',.128,-12,.055)
      break
    case 'parry':
      play('anvil',.488,3);play('slam',.414,2);play('sub',.446,1)
      play('ring',.318,-1,.012,-.17);play('shards',.19,3,.028,.23)
      tune('glass',81,.162,.101)
      break
    case 'dodge':
      play('roll',.417,-1);play('rattle',.13,-5,.068)
      play('boot',.223,-5,.247)
      break
    case 'evade':
      play('spell',.199,-6);flourish([74,81],.093,.089)
      break
    case 'heal':
    case 'flask':
      play('spell',.167,-9)
      flourish([69,74,77],.122,.092)
      break
    case 'shatter':
      play('shards',.419,-2);play('anvil',.261,-4);play('sub',.31,5)
      break
    case 'break':
      play('sub',.377,-4);play('shards',.462,-9,.032)
      play('anvil',.306,-8)
      break
    case 'wind':
      // A lower scrape warns of unblockable red arcs.
      if(value===6||value===11){
        play('spectre',.233,5);play('anvil',.219,-9)
      }else{
        play('metal',.154,-8);play('swell',.141,value===5?14:9)
      }
      break
    case 'strike':
      if(value===3||value===6||value===11){
        play('slam',.412,-9);play('sub',.396,-1);play('grit',.244,-7)
      }else if(value===0||value===1||value===5){
        play('blade',.326,value===1?1:-3);play('rattle',.119,-5)
      }else play('spell',.18,-8)
      break
    case 'shot':
      if(value>=7){
        play('blade',.13,value===9?-6:12);play('tap',.21,4)
        tune('lyre',value===8?62:55,.14,.003,0,.17)
        break
      }
      play(value===0?'blade':'spell',.225,value===0?9:5)
      if(value===0)play('tap',.234,-4)
      if(value===4)play('ring',.125,1)
      break
    case 'burst':
      if(value<1){
        play('grit',.133,5);play('metal',.122,-3)
      }else{
        play('sub',.385,3);play('grit',.223,-6)
        play('thunder',.214,7);play('shards',.145,1)
      }
      break
    case 'echo':
      play('swell',.21,5);play('sub',.347,1)
      tune('soprano',74,.25,0,-.21,1.86)
      tune('choir',69,.19,.183,.21,1.57)
      flourish([62,69,74,81],.147,.13)
      break
    case 'endure':
      play('sub',.366,1);play('ring',.286,-7)
      tune('bell',62,.262,.16)
      tune('choir',65,.2,.05,.12,1.7)
      break
    case 'phase':
      play('thunder',.369,-3);play('spectre',.353,-2)
      play('drum',.411,-2,.084)
      tune('horn',50,.213,0,-.21,1.6)
      tune('horn',51,.16,.211,.21,1.34)
      break
    case 'chain':
      play('grit',.26,6);play('shards',.196,6,.032)
      play('spell',.173,7,.066)
      break
    case 'empty':
      play('tap',.167,-6);play('metal',.081,-12,.05)
      break
    case 'rebound':
      play('blade',.293,2);play('ring',.188,-4)
      break
    case 'spawn':
      play('spell',.182,-10);play('spectre',.126,8)
      break
    case 'mark':
      play('ring',.132,3);tune('glass',77,.109,.042)
      break
    case 'clear':
      tune('lyre',50,.254)
      tune('bell',69,.204,.026)
      flourish([74,77,81,86],.151,.124)
      break
    case 'victory':
      play('drum',.461,3);play('shards',.143,2,.106)
      tune('brass',62,.185,0,.16,2.86)
      tune('choir',69,.182,.117,-.16,2.53)
      tune('soprano',78,.161,.325,.33,2.29)
      flourish([62,69,74,78,81,86],.181,.15)
      tune('bell',74,.264,.748)
      break
    case 'death':
      play('sub',.47,-4);play('thunder',.29,-5)
      tune('bell',57,.31,.086)
      tune('choir',62,.205,.061,-.22,3.7)
      tune('bow',53,.172,.29,.22,2.88)
      tune('lyre',50,.193,1.23)
      break
    case 'portal':
      play('swell',.212,6);play('sub',.299,-1,.536)
      tune('choir',57,.231,0,.22,1.81)
      tune('glass',74,.147,.535,-.35)
      break
    case 'treasure':
      play('boot',.214,-8);play('rattle',.251,-4,.132)
      play('metal',.169,1,.051)
      flourish([69,74,77,81,86],.129,.117)
      break
    case 'secret':
      tune('bell',69,.22)
      tune('reed',74,.116,.12,-.2,.92)
      tune('reed',77,.149,.63,.2,1.4)
      flourish([74,81,86],.098,.157)
      break
    case 'chime':
      tune('bell',62+([0,5,7,12,15,19][value]??0),.236)
      break
  }
  return notes
}
