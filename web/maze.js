import {MODES} from './peril.js'
import {random,hash,shuffled,pick} from './descent.js'

// Kruskal's algorithm gives a connected dungeon with several extra loops.
// The same closed edges feed the renderer, radar and Rust collision system.
export const cellCenter=id=>({x:(id%5-2)*9,z:(Math.floor(id/5)-2)*10})
export const cellAt=({x,z})=>Math.max(0,Math.min(4,Math.floor((x+22.5)/9)))+5*Math.max(0,Math.min(4,Math.floor((z+25)/10)))
export const mayDelve=run=>!!run&&run.claimed&&!run.pending&&run.depth%3===2&&!run.excursion
export function mazeRoom(seed,biome){
  const rng=random(hash(seed,'sable')),edges=[],links=Array.from({length:25},()=>[])
  const groups=Array.from({length:25},(_,i)=>i)
  function root(i){
    while(i!==groups[i])i=groups[i]
    return i
  }
  for(let i=0;i<25;i++){
    if(i%5<4)edges.push([i,i+1])
    if(i<20)edges.push([i,i+5])
  }
  const walls=[]
  for(const [a,b] of shuffled(rng,edges)){
    if(root(a)!==root(b)||rng()<.2){
      links[a].push(b);links[b].push(a)
      groups[root(a)]=root(b)
    }else{
      const p=cellCenter(a),q=cellCenter(b)
      walls.push({x:(p.x+q.x)*.5,z:(p.z+q.z)*.5,hx:b===a+1?.4:4.78,hz:b===a+1?5.28:.4})
    }
  }
  const seals=[pick(rng,[0,5,10,15,6,11]),pick(rng,[4,9,14,19,8,13]),pick(rng,[3,1,7,12])]
  const alcoves=shuffled(rng,groups.map((_,i)=>i).filter(i=>![...seals,22,2,17].includes(i)))
  const free=alcoves.filter(id=>links[id].length===1)
  const secret=free.length?pick(rng,free):alcoves[0]
  const patrols=alcoves.filter(i=>i!==secret).slice(0,3)
  return {seed,biome,maze:true,rx:22.5,rz:25,startZ:20,walls,pillars:[],gates:[],spawns:[],waves:[],
    boss:false,home:false,seals,secret,patrols,links,exit:2,name:'The Hollow Ways',delay:.37,
    type:'maze',route:{icon:'map',label:'Find the three seals'}}
}

export const inMaze=r=>r?.excursion?.status==='inside'
export function excursionRoom(r){
  const o=mazeRoom(hash(r.seed,r.depth,'roads'),Math.floor(((r.depth-1)%12)/3))
  o.depth=r.depth
  o.pace=r.oaths.includes('haste')?1.18:1
  o.checkpoint=cellCenter(r.excursion.safeCell)
  return o
}
export function validExcursion(r){
  const q=r.excursion
  if(q===undefined||q===null)return true
  if(!r.claimed||r.depth%3!==2||typeof q!=='object')return false
  if(q.status==='done'||q.status==='retreated')return true
  if(q.status!=='inside'||r.pending||typeof q.cache!=='boolean')return false
  const ids=(arr,n)=>Array.isArray(arr)&&new Set(arr).size===arr.length&&arr.length<=n&&arr.every(i=>Number.isInteger(i)&&i>=0&&i<n)
  return ids(q.visited,25)&&ids(q.seals,3)&&ids(q.patrols,3)&&q.visited.includes(q.safeCell)
}
export function startMaze(r){
  if(!mayDelve(r))return false
  r.excursion={status:'inside',safeCell:22,seals:[],visited:[22],patrols:[],cache:false}
  return true
}
export const seals=['Moon','Thorn','Ash']
export function where(g){
  const r=g.room,h=g.data.hero,q=g.run.excursion,cell=cellAt(h)
  const p=cellCenter(cell),dist=Math.hypot(p.x-h.x,p.z-h.z)
  if(g.stage.skirmish)return {cell,goal:'battle'}
  if(cell===2&&dist<=4.85)return {cell,goal:'exit'}
  if(cell===r.secret&&dist<3&&!q.cache)return {cell,goal:'cache'}
  const i=r.seals.indexOf(cell)
  if(i>=0&&!q.seals.includes(i)&&dist<3.45)return {cell,goal:'seal',index:i}
  return {cell,goal:'walk'}
}
export function guardians(run,room,cell,id,patrol){
  const rand=random(hash(room.seed,cell,'foes'))
  const story=run.mode==='story',profile=MODES[run.mode]||MODES.normal
  const hp=(1+.035*(run.depth-1))*(story?.79:profile.hp)
  const power=(1+.031*(run.depth-1))*(story?.67:profile.power)*(run.oaths.includes('fury')?1.35:1)
  const p=cellCenter(cell)
  const party=patrol?[pick(rand,['hound','archer','guard'])]:
    [['guard','hound'],['archer','duelist'],['maul','seer']][id].slice()
  if(!patrol&&run.depth>=8)party.push(pick(rand,['guard','hound']))
  if(run.oaths.includes('eclipse')&&!patrol)party.push('guard')
  return party.map((kind,j)=>({
    kind,hp,power,elite:!patrol&&(id===2&&j===0||run.oaths.includes('eclipse')&&j===party.length-1),
    x:p.x+(j%2?-2.84:2.84),z:p.z+(j>1?2.98:-2.86)
  }))
}
export function blocked(room,a,b,margin=0){
  if(!room.walls)return false
  return room.walls.some(w=>segment(a,b,w,margin)<1)
}
export function segment(a,b,w,pad=.08){
  let lo=0,hi=1
  for(const axis of ['x','z']){
    const v=b[axis]-a[axis],x=a[axis]-w[axis],d=w['h'+axis]+pad
    if(Math.abs(v)<1e-6){if(Math.abs(x)>=d)return 1}
    else {
      const p=(-d-x)/v,q=(d-x)/v
      lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q))
      if(lo>=hi)return 1
    }
  }
  return lo
}
export function mazeSymbol(q,r,i){
  const n=r.seals.indexOf(i)
  if(n!==-1)return q.seals.includes(n)?'✓':['I','II','III'][n]
  if(i===r.exit)return '✦'
  if(i===r.secret&&q.visited.includes(i)&&!q.cache)return '◇'
  return ''
}
export function drawMap(r,q,hero){
  const map=Array.from({length:25},(_,id)=>{
    const {x,z}=cellCenter(id),label=mazeSymbol(q,r,id)
    return `<rect x="${x-4.45}" y="${z-4.95}" width="8.9" height="9.9" fill="${q.visited.includes(id)?'#273c4b':'#121e2d'}"/><text x="${x}" y="${z+1}" fill="${label==='✓'?'#7bf7d7':'#f6d89c'}">${label}</text>`
  }).join('')
  const walls=r.walls.map(w=>`<rect x="${w.x-w.hx}" y="${w.z-w.hz}" width="${w.hx*2}" height="${w.hz*2}" fill="#a4a6a2"/>`).join('')
  return `<svg class="maze-plan" role="img" aria-label="Hollow Ways map. North is up." viewBox="-23 -25.5 46 51" text-anchor="middle" font-size="3.1" font-weight="700">
    ${map}${walls}<rect x="-22.5" y="-25" width="45" height="50" fill="none" stroke="#ac9c80" stroke-width=".55"/>
    <g transform="translate(${hero.x} ${hero.z}) rotate(${Math.atan2(hero.dx,-hero.dz)*180/Math.PI})">
    <path d="M0 -1.6L1.11 1.2 0 .67-1.11 1.2Z" fill="#79fefd" stroke="#071111" stroke-width=".21"/></g></svg>`
}
