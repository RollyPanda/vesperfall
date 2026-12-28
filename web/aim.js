import {segment} from './maze.js'

// The simulation uses the horizontal plane. Intersect the *unshaken* camera
// ray with chest height so a shot passes through the point under the mouse.
// No body queries or magnification of enemy hitboxes are involved.
export function pointerDirection(camera,forward,hero,point){
  if(!camera||!point)return forward
  const lens=Math.tan(camera.fov*Math.PI/360)
  const right=(point.x*2-1)*camera.aspect*lens
  const up=(1-2*point.y)*lens
  const s=Math.sin(camera.pitch),c=Math.cos(camera.pitch)
  const ahead=c+up*s
  const t=Math.min(60,(camera.y-1.05)/Math.max(.001,s-up*c))
  const x=camera.x-hero.x+t*(forward.x*ahead-forward.z*right)
  const z=camera.z-hero.z+t*(forward.z*ahead+forward.x*right)
  const d=Math.hypot(x,z)
  return d>.18?{x:x/d,z:z/d}:forward
}

// Walk back along the aim ray when a wall forces the camera close. Moving a
// dot straight down in screen space could draw it over the wrong target.
export function visibleMark(project,length,height,width,screenHeight){
  const visible=p=>!p.behind&&p.x>=18&&p.x<=width-18&&p.y>=screenHeight*.11&&p.y<=screenHeight*.81
  let high=length,mark=project(length,0,height)
  if(visible(mark))return mark
  for(let step=1;step<=12;step++){
    let low=length*(12-step)/12
    mark=project(low,0,height)
    if(visible(mark)){
      for(let i=0;i<7;i++){
        const mid=(low+high)/2,p=project(mid,0,height)
        if(visible(p)){mark=p;low=mid}else high=mid
      }
      return {...mark,clipped:true}
    }
    high=low
  }
  return {x:width*.5,y:screenHeight*.11,clipped:true}
}

// Clip the targeting line against the same rectangular walls, round columns
// and arena limits used for movement. This function only draws a preview.
export function reach(room,h,d,length,radius=0){
  let max=length
  for(const axis of ['x','z'])if(Math.abs(d[axis])>1e-6){
    max=Math.min(max,(room['r'+axis]-radius-Math.sign(d[axis])*h[axis])/Math.abs(d[axis]))
  }
  for(const wall of room.walls||[]){
    const end={x:h.x+d.x*max,z:h.z+d.z*max}
    max*=segment(h,end,wall,Math.max(0,radius-.001))
  }
  for(const p of room.pillars){
    const x=p.x-h.x,z=p.z-h.z
    const along=x*d.x+z*d.z
    const chord=(p.r+Math.max(0,radius-.001))**2-(x*d.z-z*d.x)**2
    if(along>0&&chord>0)max=Math.min(max,along-Math.sqrt(chord))
  }
  return Math.max(0,max)
}
