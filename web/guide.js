import {reach,pointerDirection,visibleMark} from './aim.js'

const ranges=[[2.68,3.46,3.02],[2.52,2.87,2.66],[11,11,11],[1.82,2.16,1.96],[4.1,4.55,3.9]]
const point=(p)=>p.x.toFixed(1)+' '+p.y.toFixed(1)
export const reticle=`<svg class="bearing" aria-hidden="true">
  <path id="aim-line"/><path id="aim-head"/><path id="land-ring"/></svg>
  <div class="reticle"><svg viewBox="0 0 40 40" fill="none">
    <circle cx="20" cy="20" r="1.6" fill="currentColor"/>
    <path d="M2 20h9m18 0h9M20 2v9m0 18v9M14 14l-2-2m14 2 2-2m-2 14 2 2m-14-2-2 2" stroke="currentColor" stroke-width="1.6"/>
    <circle cx="20" cy="20" r="11.3" stroke="currentColor" stroke-opacity=".59" stroke-width="1"/>
  </svg></div>`

// The plotted direction is a projection of player intent. No enemy positions
// enter these calculations, including while drawing or previewing a leap.
export function drawGuide(hud,d,stage){
  const g=hud.g,v=g.view,h=d.hero,el=hud.el
  const input=g.input,mouse=input.pointer
  const preview=input.held.has('Tab')
  const guide=g.save.settings.guide!==false
  const combat=['fight','duel','maze','practice'].includes(stage.name)
  const forward=v.direction(),a=preview?forward:pointerDirection(v.sight,forward,h,mouse)
  const role=hud.stats.role||0
  let r=ranges[role][hud.stats.weapon]
  if(role===4&&d.buff>0)r+=1.4
  if(h.action==='charge'&&role!==2)r+=role===4?2.1:.5
  if(preview)r=5.8
  const length=reach(g.room,h,a,r,preview?.4:role===2?.13:.03)
  const project=(dist,side=0,y=.12)=>v.project(h.x+a.x*dist-a.z*side,y,h.z+a.z*dist+a.x*side)
  const mark=mouse&&!preview?{x:mouse.x*v.w,y:mouse.y*v.h}:
    visibleMark(project,preview?length:Math.max(6,r),preview?.2:1.05,v.w,v.h)
  const dot=hud.dot
  dot.hidden=!!mark.behind
  dot.style.left=mark.x+'px';dot.style.top=mark.y+'px'
  dot.classList.toggle('charged',h.action==='charge'&&d.charge>=.94)
  dot.classList.toggle('beyond',preview&&!!mark.clipped)
  const end=project(length),start=project(.58)
  const draw=(guide&&combat||preview)&&length>.74&&!start.behind&&!end.behind
  el['aim-line'].setAttribute('d',draw?'M'+point(start)+'L'+point(end):'')
  const size=role===2?.32:.18
  el['aim-head'].setAttribute('d',draw?'M'+point(project(length-.32,-size))+'L'+point(end)+'L'+point(project(length-.32,size)):'')
  let ring=''
  if(preview){
    for(let i=0;i<=48;i++){
      const angle=i/48*Math.PI*2
      const q=project(length+Math.sin(angle)*3.85,Math.cos(angle)*3.85)
      if(q.behind){ring='';break}
      ring+=(i?'L':'M')+point(q)
    }
  }
  el['land-ring'].setAttribute('d',ring)
  el['land-ring'].classList.toggle('spent',d.leap>0||d.stamina<18)
}
