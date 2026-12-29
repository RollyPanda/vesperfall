const strokes={
  bow:'M3 3l18 18M3 3c8 1 7 4 12 6 2 5 5 4 6 12M3 21L20 4m-5 0 6-1-1 6M4 16l1 3 3 1',
  blade:'M4 20l5-5M4 13l7 7M7 14L17 3l4-1-1 5-11 10M3 19l2 2',
  crossed:'M3 3l1 5 11 10 3-3L8 4zM13 20l7-7M17 17l4 4M3 21l4-4M4 13l7 7M9 14l-3 2m8-7 3-5 4-1-1 5-4 3',
  map:'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15',
  shield:'M12 2l8 4v6q0 6-8 10-8-4-8-10V6zM12 6v11M8 10h8',
  crown:'M3 6l5 5 4-8 4 8 5-5-2 11H5zM6 20h12M12 11l1.6 2-1.6 2-1.6-2z',
  echo:'M12 2L5 6 3 13l4 7 5 2-2-7 2-7 3 6-1 5 6-5-1-8zM4 8l-2-5 6 2m9 0 5-2-2 6',
  tree:'M12 3v18M9 21h6M12 10L5 7l-2-4M12 14l6-4 3-6M12 17l-7-3-2-3M12 7l4-3M5 7H2m16 3h4',
  settings:'M10 2h4l1 3 2 1 3-1 2 4-2 2v2l2 2-2 4-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-4 2-2v-2L2 9l2-4 3 1 2-1zM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  book:'M12 6Q7 2 2 4v15q5-2 10 1 5-3 10-1V4q-5-2-10 2v14M5 8l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1',
  sound:'M3 9h4l5-5v16l-5-5H3zM16 8q3 4 0 8m3-11q6 7 0 14',
  mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  heart:'M12 21L4 13C-2 6 7 0 12 7c5-7 14-1 8 6zM8 12h2l2-2 1 4 2-2h2',
  helm:'M5 19C2 9 5 4 12 3c7 1 10 6 7 16l-5 2 1-7 5-3-8 1-8-1 5 3 1 7zM12 3v6M5 8l-3-4M19 8l3-4',
  chest:'M7 3l5 4 5-4 5 3-2 7-3-2-1 5 1 4-5 2-5-2 1-4-1-5-3 2-2-7zM8 11l4 2 4-2M8 16l4 2 4-2M12 7v6',
  boot:'M10 3h9l-1 13 1 4H3v-3l6-3zM9 7h9m-8 4h4m-8 5 3 2',
  gem:'M12 2l9 9-9 11L3 11zM12 2l4 9-4 11-4-11zM3 11h18',
  flame:'M12 2c1 7-7 7-4 13-3-1-3-4-3-4C0 24 22 26 20 12c0-2-3-5-3-5 1 3-1 4-1 4 1-4-4-9-4-9zM12 21c-3-3 0-6 1-7 3 4 1 6 0 7',
  snow:'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 11l4-2-1-4m12 14-1-4 4-2M6 19l1-4-4-2m18-2-4-2 1-4',
  bolt:'M14 2L4 14h7l-1 8 10-13h-7z',
  wind:'M2 8h12q5-1 2-5-3-2-4 1M2 12h17q5-1 2-5M4 16h10q5 1 2 5-4 1-3-2',
  glaive:'M3 21L17 7M13 7l8-5-2 9-6 1 4-5M6 15l3 3',
  hammer:'M4 20l9-10M10 5l5-3 7 7-3 5zM3 18l3 3M6 5l3 4m5 7 4 3',
  leap:'M2 20l8-3 2-8 2 8 8 3M4 15l-2-4 6 4m8 0 6-4-2 4M7 8l5-6 5 6',
  dodge:'M2 7h11l-4-4h6l7 9-7 9H9l4-4H4m7-5H2m16 0-3-3m3 3-3 3',
  comet:'M2 12l1 6 7 3 5-2 7-16-7 8m1-8L6 12m2-8L2 12m9 4-3-3-2 3 3 2z',
  star:'M12 1l2.5 8.5L23 12l-8.5 2.5L12 23l-2.5-8.5L1 12l8.5-2.5zM5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2',
  eclipse:'M17 19A9 9 0 1 1 17 5a8 8 0 0 0 0 14zm0-12 1 4 4 1-4 1-1 4-1-4-4-1 4-1z',
  flask:'M9 3h6v6c10 8 4 12-3 12S-1 17 9 9zM6 14q4-2 6 0t6 0M8 3h8',
  anvil:'M2 6h20l-5 6h-3v3l4 4H6l4-4v-3C6 12 3 10 2 6zM3 9h16',
  focus:'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6M12 9l3 3-3 3-3-3z',
  minus:'M5 12h14',plus:'M5 12h14M12 5v14',close:'M5 5l14 14M5 19L19 5',back:'M10 5l-7 7 7 7M3 12h18',
  forward:'M14 5l7 7-7 7M21 12H3',check:'M4 13l5 5L20 6',chevron:'M9 4l8 8-8 8',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
  unlock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0m-4 7v3',
  download:'M12 2v13M6 9l6 6 6-6M3 15v5h18v-5',
  upload:'M12 15V2M6 8l6-6 6 6M3 15v5h18v-5',
  help:'M9 9c0-5 7-5 7 0 0 3-4 3-4 6m0 2v1M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  clock:'M12 6v6l4 3M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  bag:'M5 8h14l2 13H3zM8 9V6a4 4 0 1 1 8 0v3M12 11l3 4-3 4-3-4z',
  portal:'M4 21V10q0-4 8-8 8 4 8 8v11zm4 0V10q0-2 4-4 4 2 4 4v11M2 21h20',
  rune:'M12 2L4 7v10l8 5 8-5V7zM12 22V2l5 10-10 3 5-13',
  save:'M4 3h12l5 5v13H4zM8 3v6h7V3m1 18v-8H8v8',
  reset:'M5 7C12-1 23 7 20 15q-5 10-15 2M3 3v7h7',
  pause:'M6 4h4v16H6zM14 4h4v16h-4z',
  screen:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6'
}
export function icon(name,size=20){
  return `<svg aria-hidden="true" class="glyph" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="${strokes[name]||strokes.star}"/></svg>`
}
export function insignia(){
  return `<svg viewBox="0 0 136 108" fill="none" stroke="currentColor" aria-hidden="true">
    <circle cx="68" cy="51" r="35" stroke-width=".8" opacity=".72" stroke-dasharray="144 3 12 6 8 4"/>
    <circle cx="68" cy="51" r="30.5" stroke-width="1.8" stroke-dasharray="1 6"/>
    <path d="M68 1l4 21-4 65-4-65zM68 83l-4 9 4 14 4-14z" fill="currentColor"/>
    <path d="M42 29l26 6 26-6-26 11zM68 57L45 44 27 26q5 30 41 46 36-16 41-46L91 44 68 57z" fill="currentColor" opacity=".85"/>
    <path d="M1 27q14 27 34 36L18 58l33 17-11-12zM135 27q-14 27-34 36l17-5-33 17 11-12zM6 52l19 17 21 8M130 52l-19 17-21 8"/>
    <path d="M36 19l5 3-5 3-5-3zM100 19l5 3-5 3-5-3zM61 18L68 7l7 11-7 11z" fill="currentColor"/>
  </svg>`
}
export const art=(index,cls='')=>`<i aria-hidden="true" class="art ${cls}" style="background-position:${(index%4)*100/3}% ${Math.floor(index/4)*100/3}%"></i>`
export const itemArt=it=>art(it.perk!=null&&it.perk>=9?it.perk+3:it.slot==='weapon'?it.weapon:({helm:3,chest:4,boots:5,charm:6})[it.slot])
export const kbd=k=>`<kbd>${k}</kbd>`
export const time=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
export const num=n=>Number.isInteger(n)?n:Number(n.toFixed(2))
export const button=(action,label,ic='',cls='',disabled=false,extra='')=>`<button type="button" data-act="${action}" class="btn ${cls}" ${disabled?'disabled':''} ${extra}>${ic?icon(ic):''}<span>${label}</span></button>`
export const small=(action,ic,label,cls='')=>`<button type="button" data-act="${action}" class="ico ${cls}" aria-label="${label}" title="${label}">${icon(ic,21)}</button>`
export const rule=()=>`<div class="ornament">${icon('star',17)}</div>`
export const label=t=>`<span class="label">${t}</span>`
export const esc=s=>String(s).replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'})[c])
