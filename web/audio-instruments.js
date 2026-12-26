// Single-note samples are built once and reused at different pitches. Keeping
// their rate independent of the output device makes the bank small and stable.
// Keep the bank self-contained. Its source also runs in a local Blob worker,
// even when the entire game is bundled into a single file for offline play.
function instrumentBank(){
  const sampleRate = 24000
  const tau = Math.PI * 2
  const hz = midi => 440 * 2 ** ((midi - 69) / 12)
  const clip = x => Math.max(0, Math.min(1, x))
  const smooth = x => (x = clip(x), x * x * (3 - 2 * x))
  const frames = seconds => new Float32Array(Math.ceil(seconds * sampleRate))
  const sinTable = Float32Array.from({length:4096}, (_,i) => Math.sin(tau*i/4096))
  const sine = phase => sinTable[(phase * 4096) & 4095]

  function noiseSource(seed){
    let x=seed|1
    return () => {
      x ^= x << 13
      x ^= x >>> 17
      x ^= x << 5
      return x / 2147483648
    }
  }

  function band(freq, q=1.7){
    const w = tau * Math.min(freq/sampleRate, .44)
    const a = Math.sin(w)/(2*q)
    const b0 = a/(1+a), a1 = 2*Math.cos(w)/(1+a), a2 = (a-1)/(1+a)
    let x1=0, x2=0, y1=0, y2=0
    return x => {
      const y = b0*(x-x2)+a1*y1+a2*y2
      x2=x1; x1=x; y2=y1; y1=y
      return y
    }
  }

  // Harmonic tables with different formants for bright and dark bow pressure,
  // and two vowel shapes for the choir. Vibrato phases differ between players.
  function harmonics(freq, strength){
    const table = new Float32Array(2048)
    for(let i=1; i<=32 && i*freq<6000; i++){
      const level=strength(i,i*freq)
      if(level<.0002)continue
      for(let j=0; j<table.length; j++)table[j]+=sine(i*j/table.length)*level
    }
    return table
  }
  function ensemble(type, length, midi, rand){
    const out=frames(length)
    const f=hz(midi)
    const lobe=(x,c,w)=>Math.exp(-((x-c)**2)/(2*w*w))
    const [n,attack,release,detune,breath,soft,loud] = {
      bow:[5,.22,.59,.004,.065,
        (i,x)=> (1.5+lobe(x,470,120)+1.2*lobe(x,1500,320))/(i**1.52),
        (i,x)=> (1.65+lobe(x,470,100)+1.6*lobe(x,2300,290))/(i**1.15)],
      pulse:[3,.024,.25,.004,.125,
        i=>1.7/i**1.6, (i,x)=>(1.6+1.2*lobe(x,460,180))/i**1.04],
      horn:[3,.12,.48,.0025,.034,
        i=>1/i**1.28, (i,x)=>(1.15+2*lobe(x,560,150))/i**.91],
      choir:[6,.39,.76,.006,.105,
        (i,x)=>(.12+2.1*lobe(x,330,110)+1.1*lobe(x,850,125)+.5*lobe(x,2110,220))/i**.9,
        (i,x)=>(.23+1.5*lobe(x,660,140)+1.45*lobe(x,1140,150)+.61*lobe(x,2480,230))/i**.9],
      reed:[2,.082,.42,.0018,.16,
        i=>i%2 ? 1/i**1.9 : .25/i**1.45,
        (i,x)=>(1.08+.55*lobe(x,1320,230))/i**1.55]
    }[type]
    const a=harmonics(f,soft), b=harmonics(f,loud)
    const air=band(type==='choir'?1330:type==='reed'?2810:1750,1.3)
    const cycles=type==='pulse'?1.28:type==='horn' ? .51:.313
    for(let part=0;part<n;part++){
      let phase=.5+.5*rand(),vphase=rand(),sphase=rand()
      const rate=f/sampleRate*(1+detune*rand())
      const vibrato=(4.75+.58*rand())/sampleRate
      const swells=(cycles+.065*rand())/sampleRate
      const delay=Math.floor((rand()+1)*sampleRate*attack*.24)
      for(let j=delay;j<out.length;j++){
        const t=(j-delay)/sampleRate
        const wobble=.0033*sine(vphase)+.00175*sine(sphase)
        phase+=rate*(1+wobble-.017*clip(1-t/.05))
        vphase+=vibrato
        sphase+=swells
        const p=(2048*phase)&2047
        const bright=(.55+.3*sine(sphase))*clip(t/attack)
        const level=smooth(t/attack)*(.85+.15*sine(sphase+.22))
        out[j]+=level*(a[p]+(b[p]-a[p])*bright)
      }
    }
    for(let j=0;j<out.length;j++){
      const t=j/sampleRate
      const env=smooth((length-t)/release)
      const rasp=air(rand())*breath*smooth(t/.04)
      out[j]=(out[j]/Math.sqrt(n)+rasp)*env
    }
    return out
  }

  // A plucked string's delay line starts as a displaced triangle. The averaging
  // tap takes energy out of the high harmonics as the bridge dissipates the note.
  function lyre(length,midi,rand){
    const out=frames(length)
    for(const offset of [-.03,.025]){
      const period=sampleRate/hz(midi+offset)
      const size=Math.floor(period-.5)
      const mix=period-size-.5
      const line=new Float32Array(size)
      const pick=.16+rand()*.03
      for(let j=0;j<size;j++){
        const t=j/size
        line[j]=2*Math.min(t/pick,(1-t)/(1-pick))-1+.18*rand()
      }
      let prev=line[size-1],older=line[size-2]
      for(let i=offset>0?77:0;i<out.length;i++){
        const j=i%size
        const x=line[j]
        line[j]=.4975*(prev+x+(older-x)*mix)
        out[i]+=x
        older=prev;prev=x
      }
    }
    const wood=band(760,.88)
    for(let i=0;i<out.length;i++)out[i]+=.38*wood(out[i])
    return out
  }

  // Independently damped modes model inharmonic metal or skin resonances.
  // A small strike delay per partial gives plates a little flex on impact.
  function modes(out,root,partials,rand,offset=0){
    for(const [multiple,strength,decay] of partials){
      const step=root*multiple/sampleRate
      const damp=Math.exp(-1/(sampleRate*decay))
      let amplitude=strength
      let phase=rand()*.19
      const first=Math.floor(offset*sampleRate+(rand()+1)*13)
      for(let j=first;j<out.length && amplitude>0.00005;j++){
        out[j]+=amplitude*sine(phase)
        phase+=step
        amplitude*=damp
      }
    }
    return out
  }

  function drum(kind,length,midi,rand){
    const body=frames(length)
    const [bottom,drop,fall,tail,edge,skin,noise] = {
      drum:[hz(midi),99,.017,.28,2200,680,.32],
      frame:[hz(midi),132,.014,.13,3170,850,.6],
      sub:[39,117,.043,.22,630,245,.11],
      slam:[79,210,.033,.083,2480,840,.96],
      boot:[102,95,.025,.045,2280,490,1.13],
      tap:[182,555,.007,.022,3950,970,1.1]
    }[kind]
    const skinBand=band(skin,.91), edgeBand=band(edge,1.1)
    let phase=0
    const bend=Math.exp(-1/(fall*sampleRate))
    const damp=Math.exp(-1/(sampleRate*tail))
    let pitch=drop, env=1, transient=1, ring=1
    for(let i=0;i<body.length;i++){
      phase+=(bottom+pitch)/sampleRate
      pitch*=bend
      const point=rand()
      const grit=skinBand(point)*ring+edgeBand(point)*transient
      const skinTone=sine(phase)+.29*sine(phase*1.47)+.18*sine(phase*2.08)
      body[i]=skinTone*env+grit*noise*1.65
      env*=damp
      transient*=.995
      ring*=.9991
    }
    if(kind==='drum'||kind==='frame'){
      modes(body,bottom,[[1.57,.27,tail*1.2],[2.29,.18,tail],[3.12,.12,tail*.72]],rand,.013)
    }
    if(kind==='boot'){
      modes(body,435,[[1,.19,.044],[3.761,.13,.027],[5.37,.075,.064]],rand,.046)
    }
    return body
  }

  function rush(name,length,midi,rand){
    const out=frames(length)
    const [start,end,edge,centre,soft,bright] = {
      blade:[220,1570,6250,.25,.37,.93],
      roll:[160,840,3000,.36,.91,.32],
      swell:[265,1560,4780,.91,.54,.48],
      spell:[740,2420,5530,.33,.28,.64],
      grit:[280,2290,4420,.08,.49,.8],
      thunder:[54,135,635,.21,1.2,.24],
      wind:[107,330,1800,.49,.96,.21],
      rattle:[1050,3250,5580,.16,.18,1.24],
      ember:[142,660,4200,.35,.73,.6]
    }[name]
    const low=band(start,1.18),mid=band(end,1.86),high=band(edge,1.45)
    let body=0, crackle=0
    const air=name==='wind'||name==='thunder'
    for(let i=0;i<out.length;i++){
      const t=i/sampleRate,x=i/out.length
      const e=x<centre ? smooth(x/centre) : smooth((1-x)/(1-centre))
      const r=rand()
      body=.955*body+.045*r
      const l=low(r),m=mid(r),h=high(r)
      const tail=name==='swell'?x:1-x
      const pulse=air ? .77+.19*sine(.45*t)+.12*sine(1.24*t):1
      let y=soft*(l*1.52+body)+m*(.24+.68*tail)+h*bright*tail*tail
      if(name==='rattle')y*=.56+.35*sine(34*t)+.29*sine(59*t+.25)
      if(name==='roll')y*=.69+.2*sine(8*t)+.2*sine(19*t)
      if(name==='ember'){
        if(rand()>.9989)crackle=1
        y=.26*l+.42*body+.08*m+crackle*(h+.42*m)
        crackle*=.979
      }
      out[i]=y*e*pulse
    }
    return out
  }

  function bells(kind,length,midi,rand){
    const out=frames(length)
    const shapes={
      bell:[[1,.86,.55],[2.005,.39,.43],[2.68,.33,.24],[4.09,.28,.19],[5.32,.11,.22],[7.7,.09,.09],[.501,.32,.86]],
      glass:[[1,1,.68],[1.006,.44,.58],[2.021,.35,.24],[3.96,.21,.13],[5.31,.09,.18]],
      ring:[[1,.59,.31],[1.49,.74,.45],[2.021,.61,.31],[2.79,.36,.12],[4.17,.35,.23],[6.48,.25,.18],[7.8,.16,.11],[9.53,.14,.06]],
      metal:[[1,.48,.085],[1.657,.79,.138],[2.87,.45,.16],[4.29,.34,.071],[6.97,.24,.089],[8.27,.25,.043]],
      anvil:[[1,.76,.33],[1.615,.35,.27],[2.411,.52,.26],[3.98,.58,.22],[6.779,.59,.15],[9.01,.28,.18],[13.5,.13,.09]]
    }
    modes(out,hz(midi),shapes[kind],rand)
    const hard=kind!=='bell'&&kind!=='glass'
    const hit=band(hard?3500:1620,.81)
    let strength=hard?1.28:.16
    for(let j=0;j<out.length;j++){
      out[j]+=strength*hit(rand())
      strength*=.996
    }
    return out
  }

  function fractures(length,rand){
    const out=frames(length)
    const partials=[[1,.45,.082],[1.671,.22,.041],[3.28,.13,.025]]
    for(let i=0;i<20;i++){
      const pitch=1450+1120*rand(), at=(rand()+1)*.21
      modes(out,pitch,partials,rand,at*at*2.2)
    }
    return out
  }

  function spectre(length,rand){
    const out=frames(length)
    const throat=band(435,2.3),lungs=band(156,.92)
    let phase=0
    for(let i=0;i<out.length;i++){
      const t=i/sampleRate, x=i/out.length
      phase+=(65+42*sine(.43*x)+6*sine(8*t)+4*rand())/sampleRate
      const buzz=phase-Math.floor(phase)-.5+.3*rand()
      const o=throat(buzz)+.84*lungs(buzz)+.15*sine(phase)
      out[i]=o*smooth(x/.18)*smooth((1-x)/.76)
    }
    return out
  }

  // Exposed for offline balance tests. The first three fields describe the
  // original pitch (MIDI), note length and synthesis family.
  const instruments={
    bow:[50,4.85,ensemble], choir:[57,5.5,ensemble], reed:[69,3.9,ensemble],
    horn:[46,3.2,ensemble], pulse:[45,.47,ensemble],
    bass:[36,4.9,(_,l,m,r)=>ensemble('bow',l,m,r)],
    brass:[60,3.1,(_,l,m,r)=>ensemble('horn',l,m,r)],
    soprano:[69,4.33,(_,l,m,r)=>ensemble('choir',l,m,r)],
    lyre:[62,2.75,(_,length,m,r)=>lyre(length,m,r)],
    bell:[69,3.28,bells], glass:[76,3.1,bells],
    drum:[34,1.45,drum], frame:[43,.68,drum], sub:[38,1.14,drum],
    slam:[42,.5,drum], boot:[48,.27,drum], tap:[56,.14,drum],
    metal:[73,.77,bells], ring:[77,1.95,bells], anvil:[59,1.89,bells],
    blade:[60,.33,rush], roll:[60,.44,rush], swell:[60,1.18,rush],
    thunder:[60,2.8,rush], spell:[60,.48,rush], grit:[60,.23,rush],
    rattle:[60,.24,rush], wind:[60,6.4,rush], ember:[60,4.6,rush],
    shards:[60,.91,(_,length,m,r)=>fractures(length,r)],
    spectre:[60,1.57,(_,length,m,r)=>spectre(length,r)]
  }

  function renderInstrument(name){
    const [root,duration,render]=instruments[name]
    const rand=noiseSource([...name].reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619),2166136261))
    const samples=render(name,duration,root,rand)
    // Remove subsonic drift, taper boundaries, reserve headroom.
    let y=0,x=0,peak=.00001
    for(let i=0;i<samples.length;i++){
      const v=samples[i]
      y=v-x+.995*y;x=v
      samples[i]=y*Math.min(1,i/35,(samples.length-1-i)/640)
      peak=Math.max(peak,Math.abs(samples[i]))
    }
    const gain=.87/peak
    for(let i=0;i<samples.length;i++)samples[i]*=gain
    return samples
  }

  function hallResponse(context){
    const rate=context.sampleRate
    const frames=Math.round(rate*2.05)
    const buf=context.createBuffer(2,frames,rate)
    for(let channel=0;channel<2;channel++){
      const rand=noiseSource(55159+channel*793)
      const output=buf.getChannelData(channel)
      let a=0,b=0
      for(let i=0;i<frames;i++){
        const t=i/rate
        a+=.27*(rand()-a);b+=.18*(a-b)
        output[i]=(.46*a+.54*b)*Math.exp(-3.48*t)*smooth((t-.027)/.025)
      }
      for(const [delay,level] of [[.018,.9],[.034,.72],[.053,.61],[.079,.5],[.134,.31]]){
        const index=Math.round((delay+.003*rand())*rate)
        output[index]+=level
        output[index+1]+=level*.61
      }
    }
    return buf
  }

  return {sampleRate,instruments,renderInstrument,hallResponse}
}

export const {sampleRate,instruments,renderInstrument,hallResponse}=instrumentBank()

export function warmInstruments(onSample,onDone){
  if(typeof Worker==='undefined'||typeof URL.createObjectURL!=='function')return null
  const source='const {renderInstrument}=('+instrumentBank.toString()+')();'+
    'onmessage=({data})=>{for(const name of data){const pcm=renderInstrument(name);'+
    'postMessage([name,pcm],[pcm.buffer])}postMessage(null)}'
  let url,worker
  function stop(){
    if(worker){worker.terminate();worker=null}
    if(url){URL.revokeObjectURL(url);url=null}
  }
  function finish(){
    stop()
    onDone()
  }
  try{
    url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
    worker=new Worker(url)
    worker.onmessage=({data})=>data ? onSample(...data):finish()
    worker.onerror=e=>{e.preventDefault();finish()}
    const priority=['tap','glass','metal','lyre','blade','slam','bow','choir','bass']
    worker.postMessage([...priority,...Object.keys(instruments).filter(k=>!priority.includes(k))])
    return stop
  }catch{
    stop()
    return null
  }
}
