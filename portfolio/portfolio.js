'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const tau = 2 * Math.PI;

function paintSky() {
  const stars = $('#stars'), lights = $('#lights');
  const rnd = randomSource(784);
  stars.width = 1600; stars.height = 900;
  const ctx = bitmap(stars);
  for (let i=0;i<1050;i++) {
    const x = rnd()*1600, y = rnd()*900, r = .45+1.8*rnd()**5;
    disc(ctx,x,y,r,`rgba(244,250,255,${rnd()*.7+.3})`);
    if (r>2.08) {
      path(ctx,[[x-6,y],[x+6,y]],'#edfaff99');
      path(ctx,[[x,y-7],[x,y+7]],'#edfaff99');
    }
  }
  lights.width = 1350; lights.height = 500;
  const aurora = bitmap(lights);
  for (let layer=0;layer<3;layer++) {
    for (let x=0;x<1350;x++) {
      const t=x/1350, phase=t*8+layer;
      const y=230+60*Math.sin(phase)+24*Math.cos(phase*2.5)+55*layer;
      const g=aurora.createLinearGradient(x+60, y-245, x,y);
      const hue=165+45*Math.sin(phase*1.42)+layer*18;
      g.addColorStop(0,'transparent');
      g.addColorStop(.64,`hsla(${hue+30},83%,67%,.18)`);
      g.addColorStop(.89,`hsla(${hue},89%,65%,.7)`);
      g.addColorStop(1,'transparent');
      aurora.globalAlpha = (.55+.35*Math.sin(t*22+layer))*(.68+rnd()*.32);
      path(aurora,[[x+60,y-245],[x,y]],g,1.6);
    }
  }
}

// The opaque sticky header hides the last strip of the hero at Projects.
// Account for that strip and any artwork spilling past the observed box.
function watchScene(element,change) {
  const header=$('header');
  let observer,margin,height,spill=0;
  function measure() {
    if(height===undefined) return;
    const top=spill-height;
    if(top===margin) return;
    margin=top;
    observer?.disconnect();
    observer=new IntersectionObserver(([entry],source)=>{
      if(source===observer) change(entry.isIntersecting);
    },{rootMargin:`${top}px 0px 0px`});
    observer.observe(element);
  }
  new ResizeObserver(()=>{
    height=Math.floor(header.getBoundingClientRect().height);
    measure();
  }).observe(header);
  return depth=>{spill=depth;measure();};
}

// Wrap particles horizontally after wind displacement so even a tall, narrow
// scene stays covered. The lower edge catches rain and sheds larger droplets.
function weather(controls) {
  const layer=$('.weather'), ctx=layer.getContext('2d');
  const hero=$('.hero');
  let fieldVisible=true;
  // A few dangling droplets can remain visible after the sky has gone.
  watchScene(hero,on=>{fieldVisible=on;});
  // Print the soft rim and white centre once. Each particle keeps its
  // own size, wind, opacity and position without tracing two new arcs.
  const flake=document.createElement('canvas');
  flake.width=flake.height=12;
  const crystal=bitmap(flake);
  disc(crystal,6,6,6,'#a3c2db99');
  disc(crystal,6,6,4.5,'#fff');
  const rnd=randomSource(484);
  const particles=Array.from({length:1250},()=>({
    x:rnd(), y:rnd(), size:.45+.7*rnd(), phase:rnd()*tau
  }));
  let w,h,visible=false,frame,last=0,time=0,drift=0,amount=0,snow=false,wind=0;
  function paint() {
    ctx.clearRect(0,0,w,h+180);
    if (!amount) return;
    const night=document.documentElement.classList.contains('night');
    const wide=document.body.classList.contains('immersed');
    const count=fieldVisible || !controls.motion.checked
      ? Math.min(particles.length,Math.ceil(w*h*amount/(snow?1900:970))) : 0;
    const ink=night?'#bde8ff':'#6594b5';
    ctx.lineCap='round';
    ctx.save();
    ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
    for(let i=0;i<count;i++) {
      const p=particles[i], r=p.size;
      const speed=(snow?72:815)*r;
      const y=(p.y*(h+70)+time*speed)%(h+70)-35;
      const sway=snow?Math.sin(p.phase+time*1.9)*17:0;
      const x=((p.x*(w+90)-drift*speed*.58+sway)%(w+90)+w+90)%(w+90)-45;
      const fade=wide?1:Math.max(.13,Math.min(1,w<=680?(y-h+Math.min(.79*w,435))/(w*.32):(x/w-.3)*3));
      ctx.globalAlpha=fade*r*(snow ? .86 : .61);
      if (snow) {
        ctx.drawImage(flake,x-3*r,y-3*r,6*r,6*r);
      } else {
        const len=23*r;
        path(ctx,[[x,y],[x-wind*.58*len,y+len]],i%3?ink:'#d0eeff',1.45*r);
      }
    }
    ctx.restore();
    if (wide) return;
    // A scalloped snow bank, or beads that stretch, detach and splash.
    if (snow) {
      ctx.beginPath();ctx.moveTo(0,h);
      for(let x=0;x<=w+4;x+=4) {
        ctx.lineTo(x,h+amount*(11+4*Math.cos(x*.05)+3*Math.sin(x*.115)));
      }
      ctx.lineTo(w,h);ctx.fillStyle=night?'#a8cce1':'#deedf6';ctx.fill();
    }
    const n=Math.ceil(w*amount/(snow?11:24));
    for(let i=0;i<n;i++) {
      const p=particles[i%particles.length];
      const u=(time*(snow ? .24 : .49)*p.size+p.y)%1;
      const x=p.x*w, depth=(32+136*amount)*p.size*.83;
      ctx.globalAlpha=.72;
      if(snow) {
        const sx=x+Math.sin(u*tau+p.phase)*14-u*wind*35;
        const sy=h+u*depth;
        ctx.globalAlpha*=1-u**3;
        ctx.save();ctx.translate(sx,sy);ctx.rotate(u*4+p.phase);
        const size=6*p.size;
        for(let k=0;k<3;k++) {
          ctx.rotate(Math.PI/3);
          path(ctx,[[0,-size],[0,size]],night?'#fff':'#83accb',1.6);
        }
        ctx.restore();
      } else {
        const width=(1.7+amount*2.7)*p.size;
        const tail=depth*.17*(u<.44?u/.44:Math.max(0,1-(u-.44)*9));
        ctx.beginPath();ctx.moveTo(x-width*3,h);
        ctx.quadraticCurveTo(x-width,h,x-width*.6,h+tail);
        ctx.lineTo(x+width*.6,h+tail);
        ctx.quadraticCurveTo(x+width,h,x+width*3,h);
        ctx.fillStyle=ink;ctx.fill();
        if(u<.81) {
          const y=h+(u<.44?tail:depth*(.17+.83*((u-.44)/.37)**2));
          disc(ctx,x,y,width,ink);disc(ctx,x-width*.28,y-1,width*.3,'white');
        } else {
          const f=(u-.81)/.19;
          ctx.globalAlpha=.65*(1-f);
          ctx.beginPath();ctx.ellipse(x,h+depth,2+f*23,1+f*4,0,0,tau);
          ctx.strokeStyle=ink;ctx.lineWidth=1.4;ctx.stroke();
          for(const s of [-1,1]) disc(ctx,x+s*f*16,h+depth-48*f*(1-f),1.7,ink);
        }
      }
    }
    ctx.globalAlpha=1;
  }
  function loop(now) {
    if(now-last>=32) {
      const dt=Math.min(.06,(now-last)/1000);
      time+=dt;
      drift+=dt*wind;
      last=now;
      paint();
    }
    frame=requestAnimationFrame(loop);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    snow=controls.season.value==='Winter';
    $('#precipitation').textContent=snow?'Snow':'Rain';
    amount=controls.rain.value/100;
    wind=controls.wind.value/100;
    layer.hidden=!amount;
    if(!amount) return;
    w=layer.clientWidth; h=layer.clientHeight-180;
    if(!w || h<=0) return;
    const scale=Math.min(devicePixelRatio,1.5,Math.sqrt(1650000/(w*(h+180))));
    if(layer.width!==Math.round(w*scale) || layer.height!==Math.round((h+180)*scale)) {
      layer.width=Math.round(w*scale);layer.height=Math.round((h+180)*scale);
    }
    ctx.setTransform(scale,0,0,scale,0,0);
    paint();
    if(visible && controls.motion.checked && !document.hidden) frame=requestAnimationFrame(loop);
  }
  const watchWeather=watchScene(hero,on=>{
    visible=on;
    refresh();
  });
  document.addEventListener('visibilitychange',refresh);
  layer.addEventListener('contextrestored',refresh);
  return ()=>{
    refresh();
    // Maximum depth, including the flake tips or splash beneath each bead.
    watchWeather(Math.ceil((32+136*amount)*1.15*.83+7));
  };
}

const AudioEngine=window.AudioContext || window.webkitAudioContext;
let soundContext,master,space,spaceAmount=0,siteVolume,muted=false;
function instrumentAudio() {
  if(!soundContext) {
    soundContext=new AudioEngine();
    master=soundContext.createDynamicsCompressor();
    master.threshold.value=-14;
    master.ratio.value=5;
    master.attack.value=.003;
    siteVolume=soundContext.createGain();
    siteVolume.gain.value=muted?0:1;
    master.connect(siteVolume).connect(soundContext.destination);
    space=instrumentEffects(soundContext,master);
  }
  return soundContext;
}

// Composite only the small patch under the pointer. Sample the printed layers,
// not passing rain, the cursor, or the previous hit's firework.
function landscapeSampler(scene) {
  const size=13,half=size>>1;
  const tile=document.createElement('canvas');
  tile.width=tile.height=size;
  const strip=document.createElement('canvas');
  strip.width=size;
  strip.height=7*size;
  const pen=bitmap(tile),batch=bitmap(strip),sky=$('.sky',scene);
  function capture(canvas) {
    const rect=canvas.getBoundingClientRect();
    if(!rect.width || !rect.height) return ()=>{};
    const sx=canvas.width/rect.width,sy=canvas.height/rect.height;
    const style=getComputedStyle(canvas);
    const filter=style.filter,opacity=Number(style.opacity),screen=style.mixBlendMode==='screen';
    return (x,y)=>{
      pen.save();
      pen.filter=filter;
      pen.globalAlpha*=opacity;
      pen.globalCompositeOperation=screen?'screen':'source-over';
      pen.drawImage(canvas,(x-rect.left-half)*sx,(y-rect.top-half)*sy,size*sx,size*sy,0,0,size,size);
      pen.restore();
    };
  }
  function fill(colour) {
    pen.fillStyle=colour;
    pen.fillRect(0,0,size,size);
  }
  function patch(x,y,box,{paper,opacity,stars,lights,terrain,forest,shade}) {
    const u=(x-box.left)/box.width,v=(y-box.top)/box.height;
    fill(paper);
    if(opacity) {
      // Match the night sky's gradient, twilight glow and responsive mask.
      const fade=document.body.classList.contains('immersed')?1:innerWidth<=680?v/.26:(u-.26)/.39;
      pen.globalAlpha=opacity*Math.max(0,Math.min(1,fade));
      const gradient=pen.createLinearGradient(0,half-v*box.height,0,half+(1-v)*box.height);
      gradient.addColorStop(0,'#070e26');
      gradient.addColorStop(.44,'#10385c');
      gradient.addColorStop(.78,'#ec7951');
      fill(gradient);
      pen.save();
      pen.globalAlpha*=Math.max(0,1-Math.hypot((u-.66)/.66,(v-.73)/.73)/(.53*Math.SQRT2));
      fill('#864473');
      pen.restore();
      stars(x,y);
      lights(x,y);
      pen.globalAlpha=1;
    }
    terrain(x,y);
    forest(x,y);
    pen.globalAlpha=shade*Math.max(0,(u-.31)/.69);
    fill('#415672');
  }
  // All seven candidate drum colours share one layout snapshot and pixel
  // readback. Take a fresh snapshot per hit so moving artwork still matters.
  return (x,ys,box)=>{
    const opacity=Number(getComputedStyle(sky).opacity);
    const layers={
      paper:getComputedStyle(document.documentElement).getPropertyValue('--paper').trim(),
      opacity,stars:opacity && capture($('#stars')),lights:opacity && capture($('#lights')),
      terrain:capture($('#terrain')),forest:capture($('#forest')),
      shade:Number(getComputedStyle(scene,'::after').opacity)
    };
    // Render at the same origin for every patch: translating the gradient
    // changes the night sky's pixel dithering and therefore the drum timbre.
    ys.forEach((y,j)=>{
      pen.globalAlpha=1;
      patch(x,y,box,layers);
      if(ys.length>1) batch.drawImage(tile,0,j*size);
    });
    const pixels=(ys.length>1?batch:pen).getImageData(0,0,size,size*ys.length).data;
    const stride=size*size*4;
    return ys.map((_,j)=>{
      let r=0,g=0,b=0;
      for(let i=j*stride;i<(j+1)*stride;i+=4) {
        r+=pixels[i];g+=pixels[i+1];b+=pixels[i+2];
      }
      return [r,g,b].map(channel=>channel/(255*size*size));
    });
  };
}

function landscapeDrums() {
  let bus,noise;
  return ([r,g,b],when,volume=1)=>{
    if(!AudioEngine) return;
    const audio=instrumentAudio();
    if(audio.state!=='running') audio.resume().catch(()=>{});
    if(spaceAmount) space.apply(spaceAmount);
    if(!bus) {
      bus=audio.createDynamicsCompressor();
      bus.threshold.value=-12;
      bus.attack.value=.002;
      bus.connect(space.input);
      // Reuse the same noise attack so identical colours have identical hits.
      noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.45),audio.sampleRate);
      const data=noise.getChannelData(0),rnd=randomSource(713);
      for(let i=0;i<data.length;i++) data[i]=rnd()*2-1;
    }
    const light=.213*r+.715*g+.072*b;
    // Crossfade drum components rather than quantising the seasonal palettes.
    const warm=Math.tanh(6*Math.max(0,r-b));
    const green=Math.tanh(10*Math.max(0,g-(r+b)/2));
    const cool=Math.tanh(5*Math.max(0,b-r));
    const hat=light**4,low=(1-light)**2,mid=4*light*(1-light);
    const start=when ?? audio.currentTime+.003;
    function strike(source,level,decay,filter=null) {
      const env=audio.createGain();
      env.gain.setValueAtTime(0,start);
      env.gain.linearRampToValueAtTime(level*volume,start+.0015);
      env.gain.exponentialRampToValueAtTime(.00001,start+decay);
      if(filter) source.connect(filter).connect(env);
      else source.connect(env);
      env.connect(bus);
      source.start(start);
      source.stop(start+decay);
    }
    function skin(hz,sweep,level,decay) {
      const tone=audio.createOscillator();
      tone.frequency.setValueAtTime(hz*sweep,start);
      tone.frequency.exponentialRampToValueAtTime(hz,start+.012+.048*low);
      strike(tone,level,decay);
    }
    // Pitched kick/tom, a hollow wooden attack for ochres and a ringing
    // second drumhead for greens. Blue brings out the snare wires.
    const base=44+225*light**1.65+85*green+65*warm;
    skin(base,1.22+2.8*low,.44*low+.21*mid,.17+.27*low);
    skin(base*(1.56+.18*g),1.18,.15*green+.055*mid,.11+.28*green);
    skin(390+590*r,1.08,.23*warm+.025*hat,.045+.085*warm);
    skin(3150+3400*b,1.03,.045*hat,.055+.07*hat);
    const hiss=audio.createBufferSource(),band=audio.createBiquadFilter();
    hiss.buffer=noise;
    band.type='bandpass';
    band.frequency.value=650+7400*light**2+950*cool;
    band.Q.value=.65+1.8*warm+.5*green;
    strike(hiss,(.035+.21*hat+mid*(.12+.23*cool))*(1-.65*warm),.08+.17*mid+.095*hat,band);
  };
}

// Keep the flock's slow glide on the compositor, but draw all seven
// silhouettes together instead of animating each SVG limb in the DOM.
function drawFlock(flock,controls) {
  const template=$('template',flock);
  const [far,body,near]=all('path',template.content).map(el=>new Path2D(el.getAttribute('d')));
  const canvas=document.createElement('canvas'),ctx=bitmap(canvas);
  flock.replaceChildren(canvas);
  const birds=[[2,45,-9],[33,8,12],[46,78,5],[67,32,-14],[84,54,8],[18,99,-5],[100,21,14]];
  const ease=t=>.5-.5*Math.cos(Math.PI*t);
  function wing(t) {
    if(t<.48) return .66;
    if(t<.6) return .66+.42*ease((t-.48)/.12);
    if(t<.84) return 1.08-1.62*ease((t-.6)/.12);
    return 1.08-.42*ease((t-.84)/.16);
  }
  let w,h,size,frame,glide,ink,duration;
  function paint() {
    const time=(glide?.currentTime??0)/1000;
    ctx.clearRect(-16,-26,w+76,h+70);
    ctx.fillStyle=ink;
    birds.forEach(([x,y,bank],i)=>{
      const soar=ease((time+1.3*i)/4.8);
      const beat=time+.39*i,period=1.45+(i*7%5)*.16;
      // Bank at each end of the glide and turn the body through a
      // foreshortened silhouette without flipping the spread wings.
      const leg=Math.max(0,(time-(i-3)*.05)/duration-.04)%2;
      const turn=Math.max(0,(leg%1-.92)/.08);
      const roll=Math.sin(turn*Math.PI);
      const scale=size/80*(1-i*.078);
      ctx.save();
      ctx.translate(w*x/100+size*(.5+.08*soar),h*y/100+size*.65*(.5-.24*soar));
      ctx.scale(scale,scale);
      ctx.rotate((bank+9*soar)*Math.PI/180);
      ctx.translate(0,2);
      ctx.rotate((leg<1?-1:1)*roll*roll*23*Math.PI/180);
      ctx.save();
      ctx.scale(1,wing((beat+.04)/period%1));
      ctx.translate(-40,-28);
      ctx.globalAlpha=.88;
      ctx.fill(far);
      ctx.restore();
      ctx.save();
      ctx.rotate(-148*(leg<1?ease(turn):1-ease(turn))*Math.PI/180);
      ctx.scale(1-.4*roll*roll,1);
      ctx.translate(-40,-28);
      ctx.fill(body);
      ctx.restore();
      ctx.scale(1,wing(beat/period%1));
      ctx.translate(-40,-28);
      ctx.fill(near);
      ctx.restore();
    });
  }
  function flockFrame() {
    paint();
    frame=requestAnimationFrame(flockFrame);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if(!w || document.hidden || flock.parentElement.classList.contains('offscreen')) return;
    glide=flock.getAnimations()[0];
    duration=glide?.effect.getTiming().duration/1000 || 14;
    ink=getComputedStyle(flock).getPropertyValue('--ink').trim();
    paint();
    if(controls.motion.checked) frame=requestAnimationFrame(flockFrame);
  }
  new ResizeObserver(([entry])=>{
    ({width:w,height:h}=entry.contentRect);
    size=Math.max(21,Math.min(40,w*.26));
    const dpr=Math.min(devicePixelRatio,2.5);
    canvas.width=Math.ceil((w+76)*dpr);
    canvas.height=Math.ceil((h+70)*dpr);
    ctx.setTransform(dpr,0,0,dpr,16*dpr,26*dpr);
    sync();
  }).observe(flock);
  const motion=new MutationObserver(sync);
  for(const node of [flock.parentElement,document.documentElement])
    motion.observe(node,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',sync);
  return sync;
}

// Keep the previous picture visible while the next pair of layers is etched.
// A resize or slider drag can replace the pending job, never build up a queue.
function landscapePrinter(canvas,controls) {
  const forest=$('#forest');
  let worker,submitted,pending,idle;
  let supported=typeof Worker!=='undefined' && typeof OffscreenCanvas!=='undefined'
    && 'transferToImageBitmap' in OffscreenCanvas.prototype;
  function release() {
    worker?.terminate();
    worker=null;
  }
  function fallback() {
    release();
    submitted=null;
    supported=false;
    drawScene(canvas,forest,pending);
  }
  function print() {
    clearTimeout(idle);
    if(!worker) {
      try { worker=new Worker('terrain.js'); }
      catch { return fallback(); }
      worker.onerror=fallback;
      worker.onmessageerror=fallback;
      worker.onmessage=({data:layers})=>{
        for(const [i,target] of [canvas,forest].entries()) {
          const image=layers[i];
          target.width=image.width;
          target.height=image.height;
          bitmap(target).drawImage(image,0,0);
          image.close();
        }
        if(pending!==submitted) print();
        else {
          submitted=null;
          idle=setTimeout(release,5000);
        }
      };
    }
    submitted=pending;
    worker.postMessage(submitted);
  }
  return (force=false)=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w || !h) return;
    const next={w,h,dpr:Math.min(devicePixelRatio,2,Math.sqrt(2300000/(w*h))),
      mobile:matchMedia('(max-width: 680px)').matches || document.body.classList.contains('immersed'),
      season:controls.season.value,elevation:Number(controls.height.value)/100};
    if(!force && pending && Object.keys(next).every(k=>next[k]===pending[k])) return;
    // Print the first view locally so the opening animation never waits
    // for a worker to start. Subsequent prints can overlap interaction.
    const first=!pending;
    pending=next;
    if(first || !supported) drawScene(canvas,forest,pending);
    else if(!submitted) print();
  };
}

function landscape() {
  const canvas = $('#terrain'), panel = $('#settings'), toggle = $('.scene-toggle');
  const controls = panel.elements;
  const printLandscape=landscapePrinter(canvas,controls);
  const systemNight = matchMedia('(prefers-color-scheme: dark)');
  const season = ['Winter','Spring','Summer','Autumn'][Math.floor((new Date().getMonth()+1)%12/3)];
  for (const option of controls.season.options) option.defaultSelected = option.value===season;
  controls.night.defaultChecked = systemNight.matches;
  let followSystem = true;
  systemNight.addEventListener('change',e=>{
    controls.night.defaultChecked = e.matches;
    if (followSystem) dayNight(e.matches);
  });
  const refreshWeather=weather(controls);
  const scene = $('.landscape');
  const orb = $('.orb'), theme = $('.theme'), hero = $('.hero'), full = $('.immersive');
  const root = document.documentElement;
  controls.motion.defaultChecked = !reduced.matches;
  let timer, skyReady = false, sunX, sunY, drag, moved = false;
  const refreshFlock=drawFlock($('.birds'),controls);
  function dayNight(night) {
    controls.night.checked = night;
    if (night && !skyReady) { paintSky(); skyReady = true; }
    root.classList.toggle('night',night);
    refreshWeather();
    const label = night ? 'Switch to day' : 'Switch to night';
    theme.setAttribute('aria-label',label);
    theme.title = label;
    $('use',theme).setAttribute('href',night?'#sun':'#moon');
    orb.setAttribute('aria-pressed',String(night));
    orb.setAttribute('aria-label',`Drag the ${night?'moon':'sun'}, or press to ${label.toLowerCase()}`);
  }
  function positionSun() {
    const wide = innerWidth<=680 || document.body.classList.contains('immersed');
    const sunlight = Number(controls.sunlight.value)/100;
    orb.style.left = `${sunX ?? (wide?52:69.5)}%`;
    orb.style.top = `${sunY ?? (48-16*sunlight)}%`;
    orb.style.setProperty('--sun',palettes[controls.season.value][1]);
    orb.style.setProperty('--brightness',.52+.6*sunlight);
    scene.style.setProperty('--cloud',Math.max(0,.8-sunlight));
  }
  theme.onclick = () => {
    followSystem=false;
    dayNight(!controls.night.checked);
  };
  orb.onpointerdown = e => {
    const bounds = scene.getBoundingClientRect(), rect=orb.getBoundingClientRect();
    drag = {bounds,x:e.clientX,y:e.clientY,dx:rect.left+rect.width/2-e.clientX,dy:rect.top+rect.height/2-e.clientY};
    moved = false;
    orb.setPointerCapture(e.pointerId);
    orb.classList.add('dragging');
  };
  orb.onpointermove = e => {
    if (!drag || !orb.hasPointerCapture(e.pointerId)) return;
    if (!moved && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4) return;
    moved = true;
    const {bounds,dx,dy} = drag;
    const wide = innerWidth<=680 || document.body.classList.contains('immersed');
    sunX = Math.min(91,Math.max(wide?10:54,(e.clientX+dx-bounds.left)/bounds.width*100));
    sunY = Math.min(44,Math.max(10,(e.clientY+dy-bounds.top)/bounds.height*100));
    controls.sunlight.value = (44-sunY)/.34;
    positionSun();
  };
  orb.onlostpointercapture = () => { drag=null; orb.classList.remove('dragging'); };
  orb.onclick = e => {
    if (moved && e.detail) { moved=false; return; }
    theme.click();
  };
  function immerse(on) {
    document.body.classList.toggle('immersed',on);
    full.setAttribute('aria-pressed',String(on));
    full.title = on ? 'Leave landscape' : 'Expand landscape';
    full.setAttribute('aria-label',full.title);
    $('use',full).setAttribute('href',on?'#close':'#expand');
    for (const el of all('header,.intro,main > section:not(.hero),footer')) el.inert = on;
    sunX = sunY = undefined;
    positionSun();
    full.focus({preventScroll:true});
  }
  full.onclick = () => immerse(!document.body.classList.contains('immersed'));
  // Only the three moving planes need pointer coordinates. Inheriting
  // these from the scene invalidates the whole animated flock as well.
  const planes=[canvas,$('#forest'),$('.cable')];
  function parallax(x,y) {
    for(const plane of planes) {
      plane.style.setProperty('--dx',`${x}px`);
      plane.style.setProperty('--dy',`${y}px`);
    }
  }
  // Register the otter's geometry read before parallax writes styles on
  // the same pointer event, avoiding a forced style update between them.
  const showOtter=lakeOtter(scene,controls);
  hero.onpointermove = e => {
    if (e.pointerType!=='mouse' || !controls.motion.checked || drag) return;
    const dx = (e.clientX/innerWidth-.5)*2;
    const dy = e.clientY/innerHeight-.5;
    parallax(dx*12,dy*14);
  };
  hero.onpointerleave = () => parallax(0,0);
  const sample=landscapeSampler(scene),drum=landscapeDrums();
  scene.addEventListener('click', e => {
    if (e.target.closest('button')) return;
    const box=scene.getBoundingClientRect();
    drum(sample(e.clientX,[e.clientY],box)[0]);
    if(!controls.motion.checked) return;
    signal(e.clientX-box.left,e.clientY-box.top);
  });
  cableRide(immerse);
  function update(event) {
    const name = event?.target?.name;
    if (name==='night') followSystem=false;
    root.classList.toggle('still',!controls.motion.checked);
    if (name==='night' || !name) dayNight(controls.night.checked);
    if (name==='sunlight') sunY=undefined;
    positionSun();
    if (['rain','wind','season','motion'].includes(name)) refreshWeather();
    scene.style.setProperty('--duration', `${45/(1+controls.wind.value/12)}s`);
    if(name==='wind' || !name) refreshFlock();
    if (name && !['height','season'].includes(name)) return;
    clearTimeout(timer);
    timer = setTimeout(()=>printLandscape(event?.type==='contextrestored'),45);
  }
  function expand(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  }
  toggle.onclick = () => {
    expand(panel.hidden);
    if (!panel.hidden) $('.scene').scrollIntoView({block:'nearest'});
  };
  document.addEventListener('pointerdown', e => {
    if (!panel.hidden && !e.target.closest('.scene')) expand(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!panel.hidden) { expand(false); toggle.focus(); }
    else if (document.body.classList.contains('immersed')) immerse(false);
  });
  panel.oninput = update;
  for (const layer of [canvas,$('#forest')]) layer.addEventListener('contextrestored', update);
  for (const layer of [$('#lights'),$('#stars')]) layer.addEventListener('contextrestored',paintSky);
  panel.onreset = () => { followSystem=true; sunX=sunY=undefined; requestAnimationFrame(update); };
  new ResizeObserver(update).observe(canvas);
  watchScene(scene,on=>{
    scene.classList.toggle('offscreen',!on);
    showOtter(on);
  });
  update();
  // Sweep across the actual artwork. Rank a column by luminance so even
  // moonlit scenes have a low, middle and high voice of their own.
  return (hit,index,when)=>{
    const box=scene.getBoundingClientRect();
    if(!box.width || !box.height) return;
    if(typeof hit==='object') {
      const x=hit.u*box.width,y=hit.v*box.height;
      drum(sample(box.left+x,[box.top+y],box)[0],when,.55);
      if(controls.motion.checked && !scene.classList.contains('offscreen')) signal(x,y);
      return;
    }
    const mobile=innerWidth<=680;
    const x=box.width*((mobile ? .12 : .48)+(index*.618%1)*(mobile ? .76 : .46));
    const heights=[.19,.39,.54,.62,.71,.79,.87].map(v=>v*box.height);
    const patches=sample(box.left+x,heights.map(y=>box.top+y),box).map((colour,i)=>{
      const y=heights[i];
      const [r,g,b]=colour;
      return {y,colour,light:.213*r+.715*g+.072*b};
    }).sort((a,b)=>a.light-b.light);
    const {y,colour}=patches[{L:0,M:3,H:6}[hit]];
    drum(colour,when,.42);
    if(controls.motion.checked && !scene.classList.contains('offscreen')) signal(x,y);
  };
}

// Cache short mono textures on first use. The animation loops never have
// to queue sounds or generate samples, even during a long scroll.
const soundBuffers=new Map();
function soundTexture(name,seconds,sample) {
  if(!soundBuffers.has(name)) {
    const rate=24000,random=randomSource(351);
    const sound=soundContext.createBuffer(1,Math.round(rate*seconds),rate);
    const data=sound.getChannelData(0);
    for(let i=0;i<data.length;i++) data[i]=sample(i/rate,2*random()-1);
    soundBuffers.set(name,sound);
  }
  return soundBuffers.get(name);
}
function wheelNoise() {
  let low=0,mid=0;
  return soundTexture('rollers',1.5,(t,n)=>{
    // Uneven wheel loading modulates the much finer vibration from the
    // twisted strands. A little phase wander keeps it from sounding tuned.
    low+=.045*(n-low);
    mid+=.23*(n-mid);
    const wheel=tau*12*t+.18*Math.sin(tau*2*t);
    const load=.7+.15*Math.cos(wheel)+.15*Math.cos(wheel*2.5);
    const strand=wheel*17+.65*Math.sin(3*wheel);
    return load*(1.45*low+.35*mid+.085*Math.sin(strand)+.034*Math.sin(2*strand+.7));
  });
}
function metalKnock() {
  return soundTexture('knock',.42,(t,n)=>{
    const attack=Math.min(1,t*1300);
    const mode=(hz,decay)=>Math.sin(tau*hz*t)*Math.exp(-t/decay);
    return attack*(.52*mode(107,.047)+.24*mode(283,.035)+.12*mode(762,.06)
      +.055*mode(1621,.068)+.036*mode(2588,.041)+.41*n*Math.exp(-t/.009));
  });
}

// A dry, independently cancellable mix per animation. Keep the piano's
// reverb and pitch controls out of the mechanical sounds.
function motionAudio() {
  if(!AudioEngine || $('.still') || document.hidden) return;
  const audio=instrumentAudio();
  if(audio.state!=='running') audio.resume().catch(()=>{});
  const output=audio.createGain(),pan=audio.createStereoPanner();
  pan.connect(output).connect(master);
  const air=soundTexture('air',1.8,(_,n)=>n),knock=metalKnock();
  const start=audio.currentTime+.008;
  const sources=[];
  function play(source,at,end) {
    sources.push(source);
    source.start(at);
    if(end) source.stop(end);
  }
  function layer(buffer,level,at,rate,loop=false) {
    const source=audio.createBufferSource(),volume=audio.createGain();
    source.buffer=buffer;
    source.playbackRate.value=rate;
    source.loop=loop;
    volume.gain.value=level;
    source.connect(volume);
    play(source,at);
    return {source,volume};
  }
  function filter(type,hz,q) {
    const node=audio.createBiquadFilter();
    node.type=type;
    node.frequency.value=hz;
    node.Q.value=q;
    return node;
  }
  function stop() {
    const now=audio.currentTime;
    output.gain.setTargetAtTime(0,now,.005);
    for(const source of sources) source.stop(now+.03);
  }
  return {audio,pan,air,knock,start,play,layer,filter,stop};
}

function soundRide(samples) {
  const mix=motionAudio();
  if(!mix) return;
  const {pan,air,knock,start,layer,filter}=mix;
  const rollers=wheelNoise(),arrival=start+samples.at(-1).t;
  const roll=layer(rollers,0,start,1,true),wind=layer(air,0,start,1,true);
  const gust=filter('lowpass',350,-3),ring=filter('bandpass',540,8);
  wind.volume.connect(gust).connect(pan);
  roll.volume.connect(pan);
  roll.volume.connect(ring).connect(pan);
  // Automate against exactly the same travel times as the cabin. Wind
  // pressure rises faster than wheel noise, especially below the tower.
  for(const {t,velocity,x} of samples) {
    const when=start+t,v=Math.min(1,velocity/760);
    const fade=Math.min(1,t/.09);
    roll.source.playbackRate.linearRampToValueAtTime(.29+v*1.65,when);
    roll.volume.gain.linearRampToValueAtTime(fade*(.035+.17*v),when);
    ring.frequency.linearRampToValueAtTime(540+v*1390,when);
    wind.volume.gain.linearRampToValueAtTime(fade*.26*v*v,when);
    gust.frequency.linearRampToValueAtTime(350+v*1650,when);
    pan.pan.linearRampToValueAtTime(Math.max(-.65,Math.min(.65,(x/innerWidth-.5)*1.5)),when);
  }
  roll.volume.gain.linearRampToValueAtTime(0,arrival+.04);
  wind.volume.gain.linearRampToValueAtTime(0,arrival+.18);
  roll.source.stop(arrival+.05);
  wind.source.stop(arrival+.19);
  function clack(at,rate,level) {
    layer(knock,level,at,rate).volume.connect(pan);
  }
  const tower=samples[60],impact=Math.min(1,samples.at(-1).velocity/650);
  if(tower.t>.08) {
    clack(start+tower.t,1.38,.065);
    clack(start+tower.t+Math.min(.09,14/tower.velocity),1.56,.044);
  }
  clack(arrival,.85,.12+.14*impact);
  clack(arrival+.063,1.23,.09*impact);
  clack(arrival+.146,1.65,.038*impact);
  return mix.stop;
}

function cableRide(immerse) {
  const car=$('.gondola'),cabin=$('svg',car),home=car.parentElement;
  const work=$('#work'),letter=$('.cable-stop',work),hero=$('.hero');
  const wire=$('.wire path',home),label=car.getAttribute('aria-label');
  const glow=$('#grip-heat',car);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.classList.add('extension');
  svg.setAttribute('aria-hidden','true');
  svg.innerHTML='<path/><path/><circle r="4"/>';
  const [line,mast,brake]=svg.children;
  let frame,follow,parked=false,sway,rideTime,previousY,stopRide;
  function quiet() {
    stopRide?.();
    stopRide=null;
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden) quiet();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape') quiet();});
  let tilt=0,speed=0,lastFrame,grab,dragged=false;
  let stroke=0,direction=0,reversals=0,lastScroll=0,lastStroke=0;
  let freeSwing=false,scrollLoop;
  const clamp=v=>Math.min(1,Math.max(0,v));
  const ease=v=>v*v*(3-2*v);
  const observer=new ResizeObserver(()=>{if(parked) dock();});
  function anchors() {
    // Share one geometry snapshot across all samples of the quadratic wire.
    const matrix=wire.getScreenCTM(),box=work.getBoundingClientRect(),l=letter.getBoundingClientRect();
    function track(u) {
      const point=new DOMPoint(600*u,125*(1-u)**2+216*(1-u)*u).matrixTransform(matrix);
      return {x:point.x-box.left,y:point.y-box.top};
    }
    const a=track(0);
    const x=l.left+l.width*.62-box.left,top=l.top+l.height*.19-box.top;
    // Extend the ascender into a short support, leaving the word readable.
    const y=top-car.offsetHeight-4;
    const sag=Math.min(25,Math.abs(a.x-x)*.06);
    line.setAttribute('d',`M${a.x} ${a.y} Q${(a.x+x)/2} ${(a.y+y)/2+sag} ${x} ${y}`);
    mast.setAttribute('d',`M${x} ${y}V${top}m-6 0h12`);
    brake.setAttribute('cx',x);brake.setAttribute('cy',y);
    return {a,x,y,sag,track};
  }
  function place(x,y,angle,heat) {
    car.style.left=`${x}px`;
    car.style.top=`${y}px`;
    cabin.style.rotate=`${angle}deg`;
    glow.setAttribute('r',.01+heat*42);
    car.style.setProperty('--glow',`${heat*6}px`);
    car.style.setProperty('--radiance',clamp((heat-.43)/.57));
  }
  function dock() {
    quiet();
    const {x,y}=anchors();
    place(x,y,tilt,0);
    parked=true;
    car.classList.add('docked');
    car.setAttribute('aria-label','Drag to swing or throw · Click to return to the mountain');
    previousY=scrollY;
  }
  function reset() {
    quiet();
    parked=follow=false;
    observer.disconnect();
    cancelAnimationFrame(frame);
    cancelAnimationFrame(sway);
    sway=tilt=speed=stroke=direction=reversals=lastScroll=lastStroke=0;
    grab=scrollLoop=null;
    freeSwing=false;
    svg.remove();
    home.style.removeProperty('transform');
    home.append(car);
    car.classList.remove('riding','docked','held');
    car.removeAttribute('style');
    cabin.style.removeProperty('rotate');
    car.setAttribute('aria-label',label);
    const ride=car.getAnimations().find(a=>a.animationName==='ride');
    if(ride) ride.currentTime=rideTime;
  }
  for(const event of ['wheel','pointerdown','keydown']) {
    window.addEventListener(event,()=>{follow=false;},{passive:true});
  }
  function swing() {
    if(sway) return;
    lastFrame=performance.now();
    sway=requestAnimationFrame(jiggle);
  }
  function jiggle(now) {
    let dt=clamp((now-lastFrame)/50)*.05;
    lastFrame=now;
    if(scrollLoop) {
      const t=clamp((now-scrollLoop.start)/820);
      tilt=scrollLoop.from+scrollLoop.distance*(t+.34*Math.sin(t*tau)/tau);
      if(t===1) {
        speed=scrollLoop.distance*1.34/.82;
        tilt=0;
        scrollLoop=null;
      }
      dt=0;
    }
    while(dt>0) {
      const step=Math.min(dt,1/120);
      // Throws can rotate freely. Scroll nudges use a firmer spring.
      if(freeSwing) {
        const drag=Math.abs(speed)<300?3.8:1.65;
        speed-=(4100*Math.sin(tilt*Math.PI/180)+speed*drag)*step;
      } else speed-=(tilt*165+speed*6.5)*step;
      tilt+=speed*step;
      dt-=step;
    }
    const rest=Math.round(tilt/360)*360;
    if($('.still') || (!scrollLoop && Math.abs(tilt-rest)+Math.abs(speed)/60<.03)) {
      scrollLoop=null;
      freeSwing=false;
      sway=tilt=speed=0;
    } else sway=requestAnimationFrame(jiggle);
    cabin.style.rotate=`${tilt}deg`;
  }
  window.addEventListener('scroll',()=>{
    if(!parked) return;
    const delta=scrollY-previousY;
    previousY=scrollY;
    if(!delta || grab || scrollLoop || $('.still')) return;
    const rect=car.getBoundingClientRect();
    if(rect.bottom<0 || rect.top>innerHeight) {
      stroke=direction=reversals=0;
      return;
    }
    // Let a throw finish before handing the cabin back to the scroll spring.
    if(freeSwing) {
      const offset=tilt-Math.round(tilt/360)*360;
      if(Math.abs(speed)>265 || Math.abs(offset)>30) return;
      tilt=offset;
      freeSwing=false;
    }
    const now=performance.now(),sign=Math.sign(delta);
    if(now-lastScroll>480) stroke=direction=reversals=0;
    lastScroll=now;
    stroke=sign===Math.sign(stroke)?stroke+delta:delta;
    if(Math.abs(stroke)>=40 && sign!==direction) {
      reversals=direction && now-lastStroke<550 ? reversals+1 : 0;
      lastStroke=now;
      direction=sign;
      if(reversals===3) {
        scrollLoop={start:now,from:tilt,distance:sign*360-tilt};
        stroke=direction=reversals=0;
      } else if(reversals) speed=sign*(300+reversals*210);
    }
    const limit=265+reversals*240;
    speed=Math.max(-limit,Math.min(limit,speed+delta*5));
    swing();
  },{passive:true});
  function pointerAngle(e) {
    const box=car.getBoundingClientRect();
    return Math.atan2(box.left+box.width/2-e.clientX,e.clientY-box.top-box.height*.04)*180/Math.PI;
  }
  car.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0) return;
    dragged=false;
    if(!parked || $('.still')) return;
    cancelAnimationFrame(sway);
    sway=stroke=direction=reversals=0;
    scrollLoop=null;
    freeSwing=true;
    grab={id:e.pointerId,x:e.clientX,y:e.clientY,angle:pointerAngle(e),time:e.timeStamp};
    car.setPointerCapture(e.pointerId);
    car.classList.add('held');
  };
  car.onpointermove=e=>{
    if(grab?.id!==e.pointerId) return;
    if(!dragged && Math.hypot(e.clientX-grab.x,e.clientY-grab.y)<5) return;
    const angle=pointerAngle(e);
    // Unwrap the angle as the pointer crosses the top of the cable.
    const delta=(angle-grab.angle+540)%360-180;
    const dt=Math.max(8,e.timeStamp-grab.time);
    const velocity=delta*1000/dt;
    speed=dragged && dt<90 ? speed*.55+velocity*.45 : velocity;
    dragged=true;
    tilt+=delta;
    cabin.style.rotate=`${tilt}deg`;
    grab.angle=angle;
    grab.time=e.timeStamp;
  };
  function drop(e) {
    if(grab?.id!==e.pointerId) return;
    const age=e.timeStamp-grab.time;
    grab=null;
    car.classList.remove('held');
    if(e.type!=='pointerup' || age>110) speed=0;
    else if(Math.abs(speed)>230) {
      speed=Math.sign(speed)*Math.min(2550,1250+Math.abs(speed)*.6);
    }
    swing();
  }
  car.onpointerup=car.onpointercancel=car.onlostpointercapture=drop;
  car.onclick=e=>{
    if(dragged && e.detail) return;
    if(car.classList.contains('riding')) return reset();
    if(document.body.classList.contains('immersed')) immerse(false);
    home.style.transform=getComputedStyle(home).transform;
    const cable=home.getBoundingClientRect(),cab=car.getBoundingClientRect();
    const u=(cab.left+cab.width/2-cable.left)/cable.width;
    rideTime=car.getAnimations().find(a=>a.animationName==='ride')?.currentTime ?? 0;
    car.classList.add('riding');
    car.setAttribute('aria-label','Return cable car to the mountain');
    work.append(svg,car);
    observer.observe(hero);
    observer.observe(work);
    const scrollStart=scrollY;
    const distance=Math.max(0,work.getBoundingClientRect().top-$('header').offsetHeight-52);
    // Integrate travel time over short lengths of cable. Steeper segments
    // have a higher target speed; inertia smooths the change at the tower.
    const initial=anchors(),start=performance.now();
    let prev=initial.track(u),velocity=85,segment=1;
    const samples=[{t:0,heat:0,velocity,x:prev.x}];
    for(let i=1;i<=120;i++) {
      const s=(i-60)/60,{a,x,y,sag,track}=initial;
      const next=s<0?track(-s*u):{x:a.x+(x-a.x)*s,y:a.y+(y-a.y)*s+2*sag*s*(1-s)};
      const dy=next.y-prev.y,length=Math.hypot(next.x-prev.x,dy);
      const slope=Math.asin(clamp(dy/(length || 1)))/(Math.PI/2);
      const target=140+Math.min(1250,innerWidth)*1.55*slope;
      velocity+=(target-velocity)*(1-Math.exp(-length/70));
      samples.push({t:samples[i-1].t+length/velocity,velocity,x:next.x,heat:clamp((velocity-85)/650+slope*.48)});
      prev=next;
    }
    const arrival=samples.at(-1).t;
    stopRide=soundRide(samples);
    follow=true;
    function travel(now) {
      if($('.still')) {
        if(follow) window.scrollTo({top:scrollStart+distance,behavior:'instant'});
        return dock();
      }
      const t=Math.max(0,(now-start)/1000);
      while(segment<120 && samples[segment].t<t) segment++;
      const from=samples[segment-1],to=samples[segment];
      const f=clamp((t-from.t)/(to.t-from.t || 1));
      const progress=(segment-1+f)/60,impact=t-arrival;
      const p=clamp(progress),s=clamp(progress-1);
      const {a,x,y,sag,track}=anchors();
      if(follow && impact<.4) {
        const scroll=.24*ease(p)+.76*ease(s);
        window.scrollTo({top:scrollStart+distance*scroll,behavior:'instant'});
      }
      if(impact>=0) {
        // The grip stops dead. Momentum carries the cabin over the axle
        // once, then gravity takes over with successively smaller swings.
        const loop=clamp(impact/.78);
        const angle=360*loop-26*(1-loop);
        place(x,y,angle,samples.at(-1).heat*(1-clamp(impact/1.25)));
        if(loop===1) {
          dock();
          freeSwing=true;
          speed=576;
          return swing();
        }
      } else {
        const pos=p<1?track(u*(1-p)):{x:a.x+(x-a.x)*s,y:a.y+(y-a.y)*s+2*sag*s*(1-s)};
        place(pos.x,pos.y,-12*p-14*s,from.heat+(to.heat-from.heat)*f);
      }
      frame=requestAnimationFrame(travel);
    }
    travel(start);
  };
}

// Keep the ring in CSS, but composite the 22 rays together instead of
// animating height and box-shadow on up to 110 separate elements.
const signal=(()=>{
  const active=[],pool=[],trails=$('.trails');
  const directions=Array.from({length:22},(_,i)=>[Math.cos(i*tau/22),Math.sin(i*tau/22)]);
  let frame;
  function makeBurst() {
    const spark=document.createElement('i'),canvas=document.createElement('canvas');
    spark.className='signal';
    spark.append(canvas);
    return {spark,canvas,ctx:canvas.getContext('2d'),lengths:new Float64Array(22)};
  }
  // CSS ease-out: solve the time coordinate of cubic-bezier(0,0,.58,1).
  function ease(t) {
    let u=Math.sqrt(t);
    for(let i=0;i<4 && u;i++) u-=(u*u*(1.74-.74*u)-t)/(u*(3.48-2.22*u));
    return u*u*(3-2*u);
  }
  function draw({ctx,lengths,scale},t,orange) {
    const travel=ease(t),glow=t<.3?ease(t/.3):1-ease((t-.3)/.7);
    const h=t<.3?2+12*glow:1+13*glow;
    ctx.resetTransform();
    ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
    ctx.globalAlpha=1-travel;
    ctx.shadowBlur=9*glow*scale;
    const alpha=Math.round(255*glow).toString(16).padStart(2,'0');
    const warm=orange+alpha,light='#ffe4b4'+alpha;
    for(let i=0;i<directions.length;i++) {
      const [c,s]=directions[i],distance=lengths[i]*travel;
      ctx.setTransform(c*scale,s*scale,-s*scale,c*scale,
        (133-s*distance)*scale,(132+h/2+38*travel+c*distance)*scale);
      ctx.fillStyle=i%2?orange:'#ffedb6';
      ctx.shadowColor=i%2?warm:light;
      ctx.beginPath();
      ctx.ellipse(0,0,1,h/2,0,0,tau);
      ctx.fill();
    }
  }
  function paint(now) {
    const orange=getComputedStyle(document.documentElement).getPropertyValue('--orange').trim();
    for(let i=active.length-1;i>=0;i--) {
      const burst=active[i],t=Math.max(0,(now-burst.start)/1500);
      if(t<1) draw(burst,t,orange);
      else {
        burst.spark.remove();
        active.splice(i,1);
        pool.push(burst);
      }
    }
    frame=active.length?requestAnimationFrame(paint):null;
  }
  return (x,y)=>{
    const burst=active.length===5?active.shift():pool.pop() ?? makeBurst();
    const {spark,canvas,lengths}=burst;
    spark.remove();
    if(burst.scale!==devicePixelRatio) {
      burst.scale=devicePixelRatio;
      canvas.width=Math.round(266*burst.scale);
      canvas.height=Math.round(304*burst.scale);
    } else {
      burst.ctx.resetTransform();
      burst.ctx.clearRect(0,0,canvas.width,canvas.height);
    }
    for(let i=0;i<lengths.length;i++) lengths[i]=30+Math.random()*85;
    spark.style.left=`${x}px`;
    spark.style.top=`${y}px`;
    burst.start=performance.now();
    active.push(burst);
    trails.append(spark);
    if(!frame) frame=requestAnimationFrame(paint);
  };
})();

// Three small illustrations using the same paper texture as the landscape.
function artwork(id, background, paint) {
  const canvas = $(id);
  canvas.oncontextrestored = () => artwork(id,background,paint);
  canvas.width = 960;
  canvas.height = 676;
  const ctx = bitmap(canvas);
  ctx.scale(2,2);
  ctx.fillStyle = background;
  ctx.fillRect(0,0,480,338);
  ctx.save();
  paint(ctx,randomSource(333));
  ctx.restore();
  texture(ctx,.95);
}

artwork('#circuit','#ff693a',(ctx,rnd) => {
  ctx.translate(240,170);
  ctx.rotate(-.55);
  for (let i=0;i<120;i++) {
    const x = rnd()*700-350, y = rnd()*500-250;
    path(ctx,[[x,y],[x+220*rnd(),y]],'#ffe5ba88',rnd()*2);
  }
  for (const y of [-114,114]) {
    path(ctx,[[-420,y],[420,y]],'#f7eaca',6);
    ctx.setLineDash([34,34]);
    path(ctx,[[-420,y],[420,y]],'#202935',6);
    ctx.setLineDash([]);
  }
  formulaCar(ctx);
});

// Use the same chassis on the cover and for the car that leaves the heading.
function formulaCar(ctx,paint='#fff3da',trim='#fc5929') {
  function rect(x,y,w,h,c,r=3) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill();
  }
  const dark='#152231', white=paint;
  rect(-152,-12,286,24,dark);
  for (const side of [-1,1]) {
    ctx.save(); ctx.scale(1,side);
    for (const axle of [-94,88]) {
      path(ctx,[[axle-22,0],[axle,52],[axle+25,0]],dark,6);
      rect(axle-24,36,48,29,dark,7);
      for (let n=0;n<3;n++) rect(axle-21,42+n*7,42,1,'#687177');
    }
    rect(-54,0,99,40,white,12);
    rect(-35,28,70,5,trim);
    rect(126,0,22,64,white);
    rect(130,0,4,60,dark);
    rect(123,60,30,6,dark);
    ctx.restore();
  }
  rect(-150,-51,24,102,dark);
  rect(-142,-48,4,96,white);
  rect(-119,-19,169,38,white,16);
  rect(38,-9,110,18,white);
  rect(-36,-15,71,30,dark,15);
  disc(ctx,13,0,12,trim);
  rect(17,-10,5,20,dark);
  rect(-107,-5,63,10,trim);
}

artwork('#streets','#a1bac9',(ctx,rnd) => {
  ctx.translate(240,168);
  ctx.rotate(-.35);
  for (let j=-8;j<8;j++) for (let i=-9;i<9;i++) {
    const x = i*45 + (j%2)*18, y = j*36;
    ctx.fillStyle = rnd()<.1 ? '#81a99e' : '#cbd5d6';
    ctx.fillRect(x,y,42,33);
    ctx.fillStyle = '#a7bfc9';
    for (let k=0;k<6;k++) ctx.fillRect(x+4+12*(k%3),y+4+14*Math.floor(k/3),9,6+rnd()*6);
  }
  for (let i=0;i<10;i++) {
    const a=i*.628;
    const road = [[0,0],[90*Math.cos(a),90*Math.sin(a)],[290*Math.cos(a+.24),310*Math.sin(a+.24)]];
    path(ctx,road,'#8299a6',11);
    path(ctx,road,'#fcf7e9',8);
  }
  ctx.strokeStyle='#faf3df';ctx.lineWidth=7;
  ctx.beginPath();ctx.ellipse(0,0,130,106,.2,0,tau);ctx.stroke();
  for (let i=0;i<90;i++) {
    const a=rnd()*tau, r=90+rnd()*32;
    disc(ctx,r*Math.cos(a)*1.2,r*Math.sin(a),rnd()*4+1,'#223849ba');
  }
  ctx.rotate(.35);
  for (const [x,y] of [[-124,55],[84,-94],[143,72]]) {
    disc(ctx,x,y,14,'#fe5c2b55');disc(ctx,x,y,7,'#fa5621');
  }
  ctx.fillStyle='#152637';
  ctx.beginPath();ctx.arc(0,-19,42,Math.PI*.8,Math.PI*2.2);
  ctx.lineTo(0,51);ctx.closePath();ctx.fill();
  disc(ctx,0,-19,17,'#ff6435');
});

artwork('#cup','#b3c4a0',(ctx,rnd) => {
  ctx.translate(240,169);
  for (let i=0;i<36;i++) {
    const a=i*tau/36, r=135+rnd()*100;
    const x=r*Math.cos(a),y=r*Math.sin(a);
    path(ctx,[[0,0],[x,y],[x*2.4,y]],'#28484999');
    disc(ctx,x,y,i%3 ? 4 : 7,i%3 ? '#314f4d':'#ff6335');
  }
  disc(ctx,10,14,114,'#657a67');
  disc(ctx,0,0,114,'#f5ebcd');
  disc(ctx,0,0,100,'#d3c7a5');
  disc(ctx,0,0,97,'#fff4d6');
  ctx.rotate(.48);
  ctx.lineCap='round';
  path(ctx,[[60,0],[119,0]],'#ebdcbb',28);
  disc(ctx,3,7,80,'#b7aa8d');
  disc(ctx,0,0,80,'#fff9dd');
  disc(ctx,0,0,71,'#895334');
  disc(ctx,1,-3,67,'#412a25');
  for (let i=0;i<110;i++) {
    const a=rnd()*tau,r=57+rnd()*9;
    disc(ctx,r*Math.cos(a),r*Math.sin(a),rnd()*2,'#d7a568aa');
  }
  ctx.strokeStyle='#e9c490'; ctx.lineWidth=4;
  ctx.beginPath();ctx.arc(0,0,57,3,4.6);ctx.stroke();
});

const playLandscapeHit=landscape();

function navigation() {
  const nav = $('nav'), menu = $('.menu');
  function open(show) {
    nav.classList.toggle('open',show);
    menu.setAttribute('aria-expanded',String(show));
  }
  menu.onclick = () => {
    open(!nav.classList.contains('open'));
    if (nav.classList.contains('open')) $('a',nav).focus({preventScroll:true});
  };
  document.addEventListener('click', e => {
    if (!menu.contains(e.target)) open(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      open(false);
      menu.focus();
    }
  });
  $('header').addEventListener('focusout', e => {
    if (e.relatedTarget && !$('header').contains(e.relatedTarget)) open(false);
  });
  const links = all('a',nav);
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const link = links.find(a => a.hash === `#${entry.target.id}`);
      if (entry.isIntersecting) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
  }, {rootMargin:'-25% 0px -65% 0px'});
  links.forEach(a => observer.observe($(a.hash)));
}

function buildCV() {
  for (const article of all('.timeline article:not(.milestone)')) {
    const item = document.createElement('p');
    const title = document.createElement('b');
    title.textContent = `${$('h3',article).textContent} · ${$('small',article).textContent}`;
    const role = $('b',article);
    item.append(title, ' — ', role ? `${role.textContent}. ` : '', $('p',article).textContent);
    $('#cv-jobs').append(item);
  }
  $('#cv-tools').textContent = all('#skills li').map(item => item.textContent).join(' · ');
  for (const award of all('.awards a')) {
    const copy = award.cloneNode(true);
    all('svg,span',copy).forEach(el => el.remove());
    $('#cv-awards').append(copy);
  }
  for (const social of all('.socials a')) {
    const link = social.cloneNode(true);
    link.append(social.getAttribute('aria-label'));
    $('.footer-links').append(link);
  }
  // Chromium omits the modal top layer when paginating. Print in document flow.
  let previousDialog;
  window.addEventListener('beforeprint', () => {
    previousDialog = $('dialog[open]');
    previousDialog?.close();
  });
  window.addEventListener('afterprint', () => {
    previousDialog?.showModal();
    previousDialog = null;
  });
  $('.print').onclick = () => window.print();
}

function roadCar(ctx,ink) {
  ctx.fillStyle=ink;ctx.beginPath();ctx.roundRect(-37,-19,74,38,8);ctx.fill();
  ctx.fillStyle='#142535';ctx.fillRect(-21,-15,42,30);
  ctx.fillStyle=ink;ctx.fillRect(-14,-13,24,26);
  ctx.fillStyle='white';ctx.fillRect(30,-15,5,10);ctx.fillRect(30,5,5,10);
  ctx.fillStyle='#ee3720';ctx.fillRect(-36,-14,4,9);ctx.fillRect(-36,5,4,9);
}

function drawScrollCup(canvas,progress) {
  const ctx=canvas.getContext('2d');
  ctx.setTransform(5,0,0,5,0,0);
  ctx.clearRect(0,0,40,40);
  ctx.lineWidth=3;
  ctx.strokeStyle='#b89d7e';
  ctx.beginPath();ctx.roundRect(24,10,13,16,6);ctx.stroke();
  ctx.fillStyle='#fff1d7';ctx.strokeStyle='#805938';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.roundRect(3,5,26,30,[3,3,8,8]);ctx.fill();ctx.stroke();
  ctx.save();
  ctx.beginPath();ctx.roundRect(5,7,22,26,[2,2,6,6]);ctx.clip();
  const level=33-25*progress;
  ctx.fillStyle='#64351d';ctx.fillRect(5,level,22,26);
  ctx.fillStyle='#d78b44';ctx.fillRect(5,level,22,2);
  ctx.fillStyle='#ffffff70';ctx.fillRect(7,9,2,19);
  ctx.restore();
  return level/40;
}

function coffeeStream(dialog,rail) {
  const canvas=document.createElement('canvas');
  canvas.className='coffee-stream';
  canvas.setAttribute('aria-hidden','true');
  rail.append(canvas);
  const ctx=canvas.getContext('2d');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let frame, width, height, surface;
  function paint(now) {
    if (!dialog.open || rail.hidden) return;
    const still=reduced.matches || $('.still');
    const time=still ? 0 : now/1000;
    ctx.clearRect(0,0,width,height);
    const edge=[], shine=[];
    // A continuous jet in free fall. Use rail widths as the length unit.
    const gravity=45*width, initialSpeed=5*width;
    let landing, radius;
    ctx.beginPath();
    const steps=Math.ceil((surface-12)/3);
    for (let i=0;i<=steps;i++) {
      const y=12+(surface-12)*i/steps;
      const speed=Math.sqrt(initialSpeed**2+2*gravity*(y-12));
      const flight=(speed-initialSpeed)/gravity;
      const emitted=time-flight;
      // Each parcel keeps the small sideways velocity it had at the nozzle.
      const drift=.095*Math.sin(4.8*emitted)+.043*Math.sin(9.6*emitted+.8)
        +.01*Math.sin(16.5*emitted+1.9);
      const x=width*(.4+flight*drift);
      // Conservation of volume: flow rate = cross-sectional area × speed.
      const flow=1+.06*Math.sin(7*emitted)+.03*Math.sin(12.5*emitted);
      const half=width*.082*Math.sqrt(flow*initialSpeed/speed);
      ctx.lineTo(x-half,y);
      edge.push([x+half,y]);
      shine.push([x-half*.45,y]);
      landing=x;
      radius=half;
    }
    for (let i=edge.length-1;i>=0;i--) ctx.lineTo(...edge[i]);
    ctx.fillStyle='#904621';
    ctx.fill();
    path(ctx,shine,'#e29a54',width*.021);
    // A small patch of crema spreads where the jet strikes the liquid.
    ctx.fillStyle='#e7a55c';
    ctx.beginPath();
    ctx.ellipse(landing,surface,radius*1.65,.75,0,0,tau);
    ctx.fill();
    if (!still) frame=requestAnimationFrame(paint);
  }
  dialog.addEventListener('close',()=>cancelAnimationFrame(frame));
  return (y,level)=>{
    width=rail.clientWidth;
    height=rail.clientHeight;
    surface=y+level*width+1;
    const scale=Math.min(devicePixelRatio,3);
    if (canvas.width!==Math.round(width*scale) || canvas.height!==Math.round(height*scale)) {
      canvas.width=Math.round(width*scale);
      canvas.height=Math.round(height*scale);
      ctx.scale(scale,scale);
    }
    cancelAnimationFrame(frame);
    paint(performance.now());
  };
}

function projectScrollbar(dialog) {
  const crash=dialog.id==='collisions';
  const coffee=dialog.id==='coffee';
  const inset=coffee?23:0;
  const anchor=document.createElement('div'), rail=document.createElement('div');
  anchor.className='road-anchor';
  rail.className=coffee?'scroll-road coffee-pour':'scroll-road';
  rail.tabIndex=0;
  rail.setAttribute('role','scrollbar');
  rail.setAttribute('aria-controls',dialog.id);
  rail.setAttribute('aria-label',coffee?'Scroll Caffeine Recommender with the cup':
    crash?'Scroll RoadStrata with either car':'Scroll IBM SHUmachers with the race car');
  rail.setAttribute('aria-orientation','vertical');
  rail.setAttribute('aria-valuenow','0');
  anchor.append(rail);
  dialog.classList.add('road-dialog');
  dialog.prepend(anchor);

  const thumbs=(crash?[1,-1]:[1]).map(direction=>{
    const car=document.createElement('canvas');
    car.setAttribute('aria-hidden','true');
    rail.append(car);
    if (coffee) {
      car.width=car.height=200;
      return car;
    }
    car.width=180; car.height=crash?350:400;
    const ctx=car.getContext('2d');
    ctx.translate(90,car.height/2);
    ctx.rotate(direction*Math.PI/2);
    if (crash) {
      ctx.scale(180/38,180/38);
      roadCar(ctx,direction===1?'#ff6733':'#99e3e0');
    } else {
      ctx.scale(1.29,1.29);
      formulaCar(ctx,'#ff5722','#fff3cf');
    }
    return car;
  });

  const pour=coffee && coffeeStream(dialog,rail);
  function sparks(speed) {
    if ($('.still') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const power=Math.min(1,speed/1.8);
    const plume=document.createElement('span');
    plume.className='impact-sparks';
    rail.append(plume);
    for(let i=0;i<6+Math.round(power*20);i++) {
      const spark=document.createElement('i');
      plume.append(spark);
      const angle=Math.random()*360, reach=(12+power*40)*(.45+Math.random()*.55);
      const burst=spark.animate([
        {transform:`rotate(${angle}deg) translateX(0)`,opacity:1},
        {transform:`rotate(${angle}deg) translateX(${reach}px) scaleX(.2)`,opacity:0}
      ],{duration:200+power*300,easing:'ease-out'});
      if (i===0) burst.onfinish=()=>plume.remove();
    }
  }

  let progress=0, last=0, velocity=0, drag=null, travel=0, armed=false;
  function sync() {
    if (!dialog.open) return;
    const max=dialog.scrollHeight-dialog.clientHeight;
    rail.hidden=max<=0;
    if (max<=0) return;
    const height=rail.clientHeight, size=thumbs[0].getBoundingClientRect().height;
    travel=height/thumbs.length-size-inset;
    const next=dialog.scrollTop>=max-1 ? 1 : Math.max(0,dialog.scrollTop/max);
    const now=performance.now(), elapsed=Math.max(8,now-last);
    if (next!==progress) {
      velocity=Math.max((next-progress)*1000/elapsed,velocity*Math.exp(-elapsed/80));
      last=now;
    }
    if (next<.97) armed=true;
    if (crash && armed && dialog.scrollTop>=max-1) {
      sparks(velocity);
      armed=false;
    }
    progress=next;
    const y=inset+travel*progress;
    thumbs[0].style.transform=`translateY(${y}px)`;
    if (crash) thumbs[1].style.transform=`translateY(${height-size-y}px)`;
    if (coffee) pour(y,drawScrollCup(thumbs[0],progress));
    rail.setAttribute('aria-valuenow',Math.round(progress*100));
  }
  function resize() {
    if (!dialog.open) return;
    const pad=parseFloat(getComputedStyle(dialog).paddingTop);
    rail.style.height=`${dialog.clientHeight-2*pad}px`;
    sync();
  }
  new ResizeObserver(resize).observe(dialog);
  dialog.addEventListener('scroll',sync,{passive:true});
  dialog.addEventListener('toggle',()=>{
    drag=null; velocity=0; armed=false; last=performance.now();
    resize();
  });
  function move(event) {
    if (!drag || event.pointerId!==drag.id || travel<=0) return;
    const y=(event.clientY-drag.start)*drag.direction;
    const fraction=Math.max(0,Math.min(1,drag.progress+y/travel));
    dialog.scrollTop=fraction*(dialog.scrollHeight-dialog.clientHeight);
  }
  rail.addEventListener('pointerdown',event=>{
    if (event.button!==0 || drag || travel<=0) return;
    event.preventDefault();
    rail.setPointerCapture(event.pointerId);
    const y=event.clientY-rail.getBoundingClientRect().top;
    const reverse=crash && y>rail.clientHeight/2;
    const distance=(reverse?rail.clientHeight-y:y)-inset;
    const half=thumbs[0].offsetHeight/2;
    const onThumb=Math.abs(distance-travel*progress-half)<half+5;
    drag={id:event.pointerId,start:event.clientY,direction:reverse?-1:1,
      progress:onThumb?progress:(distance-half)/travel};
    move(event);
  });
  rail.addEventListener('pointermove',move);
  rail.addEventListener('lostpointercapture',()=>{drag=null;});
  rail.addEventListener('keydown',event=>{
    const page=dialog.clientHeight*.85;
    const delta={ArrowDown:40,ArrowUp:-40,PageDown:page,PageUp:-page,Home:-Infinity,End:Infinity}[event.key];
    if (delta===undefined) return;
    event.preventDefault();
    dialog.scrollTop=Math.max(0,Math.min(dialog.scrollHeight,dialog.scrollTop+delta));
  });
}

function notebooks() {
  for (const dialog of all('dialog')) {
    const close = document.createElement('button');
    close.className = 'close';
    close.setAttribute('aria-label','Close');
    close.innerHTML = '<svg><use href="#close"/></svg>';
    close.onclick = () => dialog.close();
    dialog.prepend(close);
    if (['racing','collisions','coffee'].includes(dialog.id)) {
      close.autofocus=true;
      projectScrollbar(dialog);
    }
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
  }
  for (const button of all('[data-open]')) {
    button.setAttribute('aria-haspopup','dialog');
    button.onclick = () => {
      const dialog = document.getElementById(button.dataset.open);
      dialog.showModal();
      dialog.scrollTop = 0;
    };
  }
}

// Both replays are functions of time, so dragging backwards reconstructs the
// exact same positions, trails and particles without replaying earlier frames.
function replay(selector, paint, rate, labels) {
  const demo = $(selector), canvas = $('canvas',demo), ctx = canvas.getContext('2d');
  const button = $('button',demo), slider = $('.scrub',demo), output = $('output',demo);
  const duration = Number(slider.max);
  canvas.width = 1280;
  canvas.height = 680;
  let frame, last, time = 0;
  const render = () => {
    slider.value = time;
    ctx.setTransform(2,0,0,2,0,0);
    ctx.save();
    output.value = paint(ctx,time);
    ctx.restore();
  };
  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    button.textContent = time===0 ? labels[0] : time>=duration ? 'Replay' : labels[2];
  }
  function run(now) {
    time = Math.min(duration,time+Math.max(0,now-last)*rate());
    last = now;
    render();
    if (time>=duration) pause();
    else frame = requestAnimationFrame(run);
  }
  button.onclick = () => {
    if (frame) return pause();
    if (time>=duration) time=0;
    last = performance.now();
    button.textContent = labels[1];
    frame = requestAnimationFrame(run);
  };
  slider.oninput = () => { time = Number(slider.value); pause(); render(); };
  const dialog = demo.closest('dialog');
  dialog.addEventListener('close',pause);
  canvas.addEventListener('contextrestored',render);
  document.addEventListener('visibilitychange',() => { if (document.hidden && frame) pause(); });
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting && frame) pause();
  }).observe(canvas);
  render();
  return render;
}

function polygon(ctx, points, fill) {
  ctx.beginPath();
  for (const [x,y] of points) ctx.lineTo(x,y);
  ctx.fillStyle = fill;
  ctx.fill();
}

function raceBackdrop() {
  const layer = document.createElement('canvas');
  layer.width=900; layer.height=156;
  const ctx = bitmap(layer);
  const sky=ctx.createLinearGradient(0,0,0,145);
  sky.addColorStop(0,'#243e62'); sky.addColorStop(.55,'#f6b488'); sky.addColorStop(1,'#ffeab6');
  ctx.fillStyle=sky; ctx.fillRect(0,0,900,156);
  disc(ctx,568,84,51,'#ffe6aa');
  const rnd = randomSource(573);
  for (let i=0;i<3;i++) {
    const ridge=[[0,156]];
    for (let x=0;x<=900;x+=3) {
      ridge.push([x,85+25*i+Math.sin(x*.027+i)*12+Math.sin(x*.078)*5+rnd()*8]);
    }
    ridge.push([900,156]);
    polygon(ctx,ridge,['#9d7774','#594f5a','#24373d'][i]);
  }
  return layer;
}

// Walk the Béziers once, then interpolate successive distances in order.
// SVG getPointAtLength would walk the path again for every sample.
function drivingRoute(x,y,segments) {
  const track=new Path2D();
  track.moveTo(x,y);
  let length=0;
  const points=[{x,y,length}];
  function append(px,py) {
    length+=Math.hypot(px-x,py-y);
    x=px;y=py;
    points.push({x,y,length});
  }
  for(const segment of segments) {
    if(segment.length===2) {
      track.lineTo(...segment);
      append(...segment);
      continue;
    }
    track.bezierCurveTo(...segment);
    const x0=x,y0=y,[x1,y1,x2,y2,x3,y3]=segment;
    for(let i=1;i<=256;i++) {
      const t=i/256,u=1-t,a=u*u*u,b=3*u*u*t,c=3*u*t*t,d=t*t*t;
      append(a*x0+b*x1+c*x2+d*x3,a*y0+b*y1+c*y2+d*y3);
    }
  }
  function sample(steps,includeEnd=false) {
    let j=1;
    return Array.from({length:steps+Number(includeEnd)},(_,i)=>{
      const distance=length*i/steps;
      while(j<points.length-1 && points[j].length<distance) j++;
      const a=points[j-1],b=points[j];
      const t=(distance-a.length)/(b.length-a.length||1);
      return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
    });
  }
  return {track,length,sample};
}

// All views use the same arc-length samples. Positive offsets are to the
// driver's right, including when the car travels left across the map.
function buildCircuit() {
  const course=drivingRoute(135,66,[
    [0,63,14,330,169,278],[313,227],[385,200,459,342,552,236],
    [645,130,536,23,463,77],[337,183,269,70,135,66]
  ]);
  const track=course.track;
  track.closePath();
  const count = 640;
  const at = i => samples[(i%count+count)%count];
  const samples=course.sample(count);
  // Signed change in heading, smoothed over approximately one track width.
  for (let i=0;i<count;i++) {
    const a=at(i-10), b=at(i+10), p=at(i);
    const dx=b.x-a.x, dy=b.y-a.y, norm=Math.hypot(dx,dy);
    p.nx=-dy/norm; p.ny=dx/norm;
    p.turn=((a.x+b.x-2*p.x)*p.nx+(a.y+b.y-2*p.y)*p.ny)*4/norm;
  }
  // Set up wide before a turn, clip the inside apex, then unwind on exit.
  // A weighted window avoids jumps where two Bézier segments meet.
  let duration=0;
  for (let i=0;i<count;i++) {
    const p=at(i);
    let aim=0, bend=0;
    for (let k=-15;k<=15;k++) {
      const weight=(16-Math.abs(k))/256;
      aim+=weight*(at(i+k).turn-.54*at(i+k+37).turn-.42*at(i+k-35).turn);
      bend+=weight*Math.abs(at(i+k+8).turn);
    }
    p.lane=10.8*Math.tanh(aim*3.9);
    p.rx=p.x+p.lane*p.nx; p.ry=p.y+p.lane*p.ny;
    p.speed=246-122*Math.tanh(1.6*bend);
    p.time=duration;
    duration+=1/p.speed;
  }
  const line=new Path2D();
  for (const p of samples) {
    p.time/=duration;
    line.lineTo(p.rx,p.ry);
  }
  line.closePath();
  function position(t) {
    let lo=0, hi=count;
    while(hi-lo>1) {
      const mid=(lo+hi)>>1;
      if(at(mid).time<=t) lo=mid;
      else hi=mid;
    }
    return lo+(t-at(lo).time)/((hi===count?1:at(hi).time)-at(lo).time);
  }
  function sample(i) {
    const j=Math.floor(i), f=i-j, a=at(j), b=at(j+1);
    const mix=key=>a[key]+(b[key]-a[key])*f;
    return {x:mix('x'),y:mix('y'),rx:mix('rx'),ry:mix('ry'),nx:mix('nx'),ny:mix('ny'),speed:mix('speed'),turn:mix('turn')};
  }
  return {track,line,position,sample,at,count};
}

function racing() {
  const backdrop = raceBackdrop();
  const camera = $('.camera'), speed = $('.race select');
  let overhead = false;
  const {track,line,position,sample,at,count}=buildCircuit();
  // The circuit, grid and dashed racing line are fixed for the entire lap.
  // Build this layer only when the overhead camera is first selected.
  let circuit;
  camera.closest('dialog').addEventListener('close',()=>{circuit=null;});
  function drawCircuit() {
    const layer=document.createElement('canvas');
    layer.width=1280;layer.height=680;
    const ctx=layer.getContext('2d');
    ctx.scale(2,2);
    ctx.fillStyle='#132635';ctx.fillRect(0,0,640,340);
    for (let i=0;i<640;i+=24) {
      path(ctx,[[i,0],[i,340]],'#ffffff0e');
      path(ctx,[[0,i],[640,i]],'#ffffff0e');
    }
    for (const [width,ink] of [[47,'#9db8bc'],[44,'#14212c'],[38,'#344557']]) {
      ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.stroke(track);
    }
    ctx.setLineDash([4,5]); ctx.strokeStyle='#ffdcb29e';ctx.lineWidth=1.6;ctx.stroke(line);
    ctx.setLineDash([]);
    path(ctx,[[135,43],[135,89]],'#fff',6);
    layer.oncontextrestored=()=>{
      if(circuit!==layer) return;
      circuit=null;
      if(overhead) render();
    };
    return layer;
  }
  function map(ctx,t,index) {
    ctx.drawImage(circuit ??= drawCircuit(),0,0,640,340);
    for (const [step,ink] of [[position(t*.94),'#87d8dc'],[index,'#ff6337']]) {
      const p=sample(step);
      for (let j=1;j<28;j++) {
        const mark=sample(Math.max(0,step-j*1.4));
        ctx.globalAlpha=(28-j)/34;
        disc(ctx,mark.rx,mark.ry,4,ink);
      }
      ctx.globalAlpha=1;
      const next=sample(step+1);
      ctx.save();ctx.translate(p.rx,p.ry);ctx.rotate(Math.atan2(next.ry-p.ry,next.rx-p.rx));
      disc(ctx,0,0,10,'white');disc(ctx,0,0,8,ink);
      polygon(ctx,[[4,-4],[15,0],[4,4]],ink);
      ctx.restore();
    }
    ctx.fillStyle='#c4e2ed';ctx.fillText('● GHOST',508,315);
  }
  function chase(ctx,t,index) {
    const driver=sample(index), behind=sample(index-5), ahead=sample(index+5);
    const heading=Math.atan2(ahead.y-behind.y+.25*(ahead.ry-behind.ry),
      ahead.x-behind.x+.25*(ahead.rx-behind.rx));
    const fx=Math.cos(heading), fy=Math.sin(heading);
    const curve=driver.turn;
    const brake=driver.speed>ahead.speed+3;
    const cameraX=driver.x*.36+driver.rx*.64;
    const cameraY=driver.y*.36+driver.ry*.64;
    // Project both edges, not just the centre: the kerbs converge on the
    // actual next bend. Stop at the first section turning behind the camera.
    function project(p,offset=0) {
      const dx=p.x+p.nx*offset-cameraX, dy=p.y+p.ny*offset-cameraY;
      const depth=26+fx*dx+fy*dy;
      const scale=286/Math.max(2,depth);
      return [320+(fx*dy-fy*dx)*scale,139+12*scale,scale,depth];
    }
    ctx.fillStyle='#48604f'; ctx.fillRect(0,0,640,340);
    ctx.drawImage(backdrop,-130-115*Math.sin(heading),0);
    const start=Math.floor(index)-10;
    let end=Math.floor(index);
    while(end<index+136) {
      const p=at(end);
      if (p.ny*fx-p.nx*fy<.08) break;
      end++;
    }
    // Lay down the grass before any kerbs: on a bend, neighbouring road
    // segments overlap in depth, so a horizontal grass strip would cut them.
    for(let i=end;i>=start;i--) {
      const pa=project(at(i+1)),pb=project(at(i));
      ctx.fillStyle=Math.floor(i/3)%2?'#466353':'#496957';
      ctx.fillRect(0,pa[1],640,pb[1]-pa[1]+1);
    }
    for(let i=end;i>=start;i--) {
      const a=at(i+1),b=at(i),band=Math.floor(i/3);
      const pb=project(b);
      if(pb[1]>480) continue;
      function strip(left,right,ink) {
        const p=project(b,right),q=project(b,left);
        p[1]+=.8;q[1]+=.8;
        polygon(ctx,[project(a,left),project(a,right),p,q],ink);
      }
      strip(-19,19,band%2?'#393f49':'#3b414b');
      for(const side of [-1,1]) {
        strip(18.85*side,21*side,band%2?'#ff562a':'#f5eee2');
        strip(18.55*side,19*side,'#fdf8e9');
      }
      if ((band%4+4)%4>=2) strip(-.13,.13,'#d6dce1');
      if(i%count===0 || (i+1)%count===0) {
        for(let k=-9;k<9;k++) strip(k*2,k*2+2,(k+i)%2?'white':'#131927');
      }
      for(const side of [-1,1]) {
        strip(24*side,25*side,band%3?'#bdc0b6':'#263043');
        if(i%7===0) {
          const [x,y,z]=project(a,side*(31+4*Math.cos(i)));
          if (x< -6*z || x>640+6*z) continue;
          ctx.fillStyle='#332e29';ctx.fillRect(x-z*.5,y-4*z,z,4*z);
          for(let j=0;j<3;j++) {
            const r=(5-j)*z, base=y-(2+j*3)*z;
            polygon(ctx,[[x-r,base],[x,base-r*2],[x+r,base]],j===1?'#21433d':'#183836');
          }
        }
      }
    }
    const [carX]=project({x:driver.rx,y:driver.ry,nx:0,ny:0});
    ctx.save();
    ctx.translate(carX,272+Math.sin(t*400)*1.4);
    ctx.rotate(curve*.045);
    ctx.scale(.85,.93);
    ctx.fillStyle='#10152077';ctx.beginPath();ctx.ellipse(0,25,114,12,0,0,tau);ctx.fill();
    ctx.fillStyle='#17212a';ctx.fillRect(-96,5,192,23);
    for (const s of [-1,1]) {
      ctx.fillStyle='#111822';ctx.beginPath();ctx.roundRect(s*76-19,-23,38,53,7);ctx.fill();
      ctx.fillStyle='#303443';ctx.fillRect(s*76-15,-18,30,5);
      path(ctx,[[s*39,-29],[s*45,6]],'#152438',6);
    }
    polygon(ctx,[[-61,16],[-25,-36],[25,-36],[61,16]],'#ff5521');
    disc(ctx,0,-34,12,'#111d2a');disc(ctx,0,-35,8,'#ffc478');
    ctx.fillStyle='#152232';ctx.fillRect(-85,-35,170,21);
    ctx.fillStyle='white';ctx.font='bold 14px monospace';ctx.textAlign='center';
    ctx.fillText('S H U M A C H E R S',0,-20);
    ctx.fillStyle='#0b1220';ctx.fillRect(-47,5,94,20);
    ctx.shadowColor='#ff3911';ctx.shadowBlur=brake?26:7;
    ctx.fillStyle=brake?'#ffb575':'#ff4817';ctx.fillRect(-25,9,50,7);
    if (brake) {
      ctx.fillStyle='#ff3417';ctx.fillRect(-45,10,16,6);ctx.fillRect(29,10,16,6);
    }
    ctx.restore();
    const speedValue=Math.round(driver.speed);
    ctx.fillStyle='#101925cd';ctx.fillRect(16,250,135,75);
    ctx.fillStyle='white'; ctx.font='bold 33px monospace'; ctx.fillText(speedValue,29,292);
    ctx.font='15px monospace';ctx.fillText('KM/H',99,292);
    for(let i=0;i<14;i++) {
      ctx.fillStyle=i<speedValue/18?'#ff6435':'#495360';ctx.fillRect(30+i*8,304,6,6);
    }
    ctx.save();
    ctx.translate(467,10);ctx.scale(.25,.25);
    ctx.strokeStyle='#112536a8';ctx.lineWidth=26;ctx.stroke(track);
    ctx.strokeStyle='#fff';ctx.lineWidth=8;ctx.stroke(track);
    disc(ctx,driver.rx,driver.ry,23,'#ff5825');
    disc(ctx,driver.rx,driver.ry,10,'white');
    ctx.restore();
  }
  const render = replay('.race',(ctx,ms) => {
    ctx.font='bold 16px monospace';
    const t=ms/78000;
    const index=position(t);
    if (overhead) map(ctx,t,index); else chase(ctx,t,index);
    ctx.fillStyle='#0a1625cc';ctx.fillRect(15,14,173,31);
    ctx.fillStyle='#fff';ctx.font='bold 16px monospace';ctx.fillText(`SAC   LAP  ${String(Math.floor(100*t)).padStart(2,'0')}%`,25,35);
    const tenths=Math.floor(ms/100);
    return `${Math.floor(tenths/600)}:${String(Math.floor(tenths/10)%60).padStart(2,'0')}.${tenths%10}`;
  },()=>Number(speed.value),['Run lap','Pause lap','Resume lap']);
  camera.onclick = () => {
    overhead=!overhead;
    camera.textContent=overhead?'Chase view':'Track view';
    render();
  };
}

function collisions() {
  const [speed,offset] = all('.impact label input');
  const slow = $('.slow');
  const rnd = randomSource(12);
  const sparks=Array.from({length:64},()=>[rnd()*tau,30+rnd()*95,rnd()*.9+.22]);
  const render = replay('.impact',(ctx,ms) => {
    const v=Number(speed.value), gap=Number(offset.value);
    const t=(ms-1000)/1000, post=Math.max(0,t), roll=1-Math.exp(-2.1*post);
    const shake=Math.sin(t*95)*v*.32*Math.exp(-post*10);
    ctx.fillStyle='#162632';ctx.fillRect(0,0,640,340);
    if (t>0 && !$('.still')) ctx.translate(shake,shake);
    ctx.fillStyle='#303f4b'; ctx.fillRect(-8,65,656,210);
    for(const y of [73,267]) path(ctx,[[-10,y],[650,y]],'#93a4ab',2);
    ctx.setLineDash([22,22]);path(ctx,[[-10,170],[650,170]],'#f4ebd6a1',3);ctx.setLineDash([]);
    const position = (side,r) => side===1 ?
      [353+v*19*r,170+gap*(1+v*r*.5),-r*gap*.014*v] :
      [279+v*(22*Math.min(t,0)+4*r),170-gap*(1+v*r*.66),r*gap*.018*v];
    for (const side of [-1,1]) {
      const ink=side===1?'#99e3e0':'#ff6733';
      if(t>=0) {
        for (const wheel of [-14,14]) {
          const points=[];
          for(let j=0;j<=20;j++){
            const [x,y,a]=position(side,j*roll/20);
            points.push([x-Math.sin(a)*wheel,y+Math.cos(a)*wheel]);
          }
          path(ctx,points,'#152534b9',5);
        }
      }
      const [x,y,a] = position(side,roll);
      ctx.save();ctx.translate(x,y);ctx.rotate(a);
      roadCar(ctx,ink);
      ctx.restore();
    }
    if(t>=0 && t<1.2) {
      for(const [a,d,life] of sparks) {
        if(t>life) continue;
        const r=Math.sqrt(t)*d*v/9,dx=Math.cos(a),dy=Math.sin(a);
        ctx.globalAlpha=1-t/life;
        path(ctx,[[316+r*dx,170+r*dy],[316+(r+9)*dx,170+(r+9)*dy]],'#ffd58b',2);
      }
      ctx.globalAlpha=Math.max(0,1-t*2);
      ctx.strokeStyle='#ffb477';ctx.beginPath();ctx.arc(316,170,12+post*275,0,tau);ctx.stroke();
      ctx.globalAlpha=1;
    }
    ctx.font='bold 17px monospace';ctx.fillStyle='#ff814e';ctx.fillText('A   /   '+v.toFixed(1),24,39);
    ctx.fillStyle='#aeeae9';ctx.fillText(t<0?'B   /   AT REST':'B   /   IMPACT',454,39);
    ctx.fillStyle='#e2e9ec';ctx.fillText(t<0?'01  APPROACH':t<.4?'02  IMPACT':'03  ROLL-OUT',24,316);
    for (let i=0;i<=100;i++) {
      ctx.fillStyle=i/100<ms/3000?'#ff8b5b':'#48606d';
      const amp=4+Math.exp(-Math.abs(i-33)*.18)*33*Math.abs(Math.sin(i*1.3))*v/12;
      ctx.fillRect(221+i*3.9,317-amp,2,amp);
    }
    return `${t>=0?'+':''}${t.toFixed(2)} s`;
  },()=>slow.getAttribute('aria-pressed')==='true' ? .2 : 1,['Simulate','Pause','Resume']);
  slow.onclick=()=>slow.setAttribute('aria-pressed',String(slow.getAttribute('aria-pressed')!=='true'));
  speed.oninput = () => { $('.impact label output').value=Number(speed.value).toFixed(1); render(); };
  offset.oninput = render;
}

function setupEvaluation() {
  const panel = $('.evaluation');
  const buttons = all('.model-switch button', panel);
  const matrices = [
    [[0,11,158],[1,69,2170],[3,202,10977]],
    [[14,78,77],[76,603,1561],[135,1668,9379]]
  ];
  const count = n => n.toLocaleString('en-GB');
  const sum = values => values.reduce((a, b) => a + b, 0);
  const percent = value => (100 * value).toFixed(1) + '%';
  function show(index) {
    const matrix = matrices[index];
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
    const cells = matrix.flat();
    all('.matrix td', panel).forEach((cell, i) => cell.textContent = count(cells[i]));
    const [hits, errors] = all('.counts strong', panel);
    hits.textContent = count(matrix[1][1]);
    errors.textContent = count(matrix[0][1] + matrix[2][1]);
    const total = sum(cells);
    const classes = matrix.map((row, i) => {
      const actual = sum(row);
      const predicted = sum(matrix.map(r => r[i]));
      const correct = row[i];
      return { actual, correct, precision: correct / predicted, recall: correct / actual,
        f1: 2 * correct / (actual + predicted) };
    });
    const accuracy = sum(classes.map(c => c.correct)) / total;
    const macro = sum(classes.map(c => c.f1)) / classes.length;
    const weighted = sum(classes.map(c => c.actual * c.f1)) / total;
    const scores = [percent(accuracy), macro.toFixed(3), weighted.toFixed(3)];
    all('.scores td', panel).forEach((cell, i) => cell.textContent = scores[i]);
    const rates = classes.flatMap(c => [c.precision, c.recall]);
    all('.per-class td', panel).forEach((cell, i) => cell.textContent = percent(rates[i]));
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => show(i)));
  show(0);
}
setupEvaluation();

function setupWeights() {
  const slider = $('#rating-count');
  const [globalLabel, personalLabel] = all('.weight-labels b');
  function update() {
    const n = slider.valueAsNumber;
    const k = 10;
    const personal = n < 20 ? 0 : Math.round(1000 * n / (k + n)) / 10;
    const global = (100 - personal).toFixed(1).replace(/\.0$/, '');
    $('.weights strong').textContent = n;
    globalLabel.textContent = `${global}%`;
    personalLabel.textContent = `${personal}%`;
    $('.weight-bar').style.setProperty('--global', `${global}%`);
    slider.setAttribute('aria-valuetext', `${n} ratings, ${global}% global, ${personal}% personal`);
  }
  slider.addEventListener('input', update);
  update();
}
setupWeights();

let skillFrame;
let rod;
const physics = { pull: 58, speed: 5, tension: 14, bend: 0.18, damping: 0.85, angle: 27 };

// Draw a uniform cubic B-spline rather than the polygon connecting the masses.
// Mirrored end controls keep the tips on their guides, even during impact.
function renderStrip(ctx, nodes, unit) {
  const last = nodes.length - 1;
  ctx.beginPath();
  ctx.moveTo(nodes[0].x*unit,nodes[0].y*unit);
  let arc = 0;
  for (let i=1; i<=last; i++) {
    const a=nodes[i-1], b=nodes[i], c=nodes[i+1];
    const dx=b.x-a.x, dy=b.y-a.y;
    arc+=Math.hypot(dx,dy);
    const x = c ? b.x+(c.x-b.x-dx)/6 : b.x;
    const y = c ? b.y+(c.y-b.y-dy)/6 : b.y;
    ctx.bezierCurveTo((a.x+dx/3)*unit,(a.y+dy/3)*unit,
      (b.x-dx/3)*unit,(b.y-dy/3)*unit,x*unit,y*unit);
  }
  ctx.lineWidth=2/Math.sqrt(arc);
  ctx.stroke();
}

// Extensible elastic strip on sliding guides. Lengths are in tab widths,
// time in seconds, and linear mass density is one. No prescribed waveform.
function simulateSkillLine(path, index, finish) {
  const n = 32, h = 1 / n, dt = 1 / 1800;
  const axial = physics.speed ** 2, bending = physics.bend ** 2, preload = physics.tension/100;
  const direction = index ? 1 : -1;
  const tip = index ? n : 0;
  const unit = path.ownerSVGElement.getBoundingClientRect().width / 2;
  if (!unit) return finish();
  // Supersample just the strip, leaving the stationary underline as an SVG.
  const canvas=document.createElement('canvas');
  const scale=Math.min(4,Math.max(3,devicePixelRatio*2));
  const height=Math.ceil(unit*.48+12);
  canvas.className='strip-motion';
  canvas.width=Math.ceil((unit*2+4)*scale);
  canvas.height=Math.ceil(height*scale);
  canvas.style.height=`${height}px`;
  const ctx=canvas.getContext('2d');
  ctx.scale(canvas.width/(unit*2+4),canvas.height/height);
  ctx.translate(2,height/2);
  ctx.lineCap='round';
  ctx.strokeStyle=getComputedStyle(path).stroke;
  ctx.globalCompositeOperation='lighter';
  if (!rod) {
    const length = path.getTotalLength();
    rod = Array.from({length:n+1}, (_, i) => {
      const p = path.getPointAtLength(length * i / n);
      return {x:p.x / 100, y:(p.y - 16) / unit, vx:0, vy:0};
    });
  }
  path.ownerSVGElement.after(canvas);
  path.style.visibility='hidden';
  const nodes = rod;
  let latched = false;
  function step() {
    for (const p of nodes) { p.fx = 0; p.fy = 0; }
    // Hookean links with axial viscosity. Apply equal and opposite forces.
    for (let i=0; i<n; i++) {
      const a=nodes[i], b=nodes[i+1];
      const dx=b.x-a.x, dy=b.y-a.y, length=Math.max(1e-8,Math.hypot(dx,dy));
      const rate=((b.vx-a.vx)*dx+(b.vy-a.vy)*dy)/length;
      const tension=axial*(length/h-1+preload)+.012*rate/h;
      const fx=tension*dx/length, fy=tension*dy/length;
      a.fx+=fx; a.fy+=fy; b.fx-=fx; b.fy-=fy;
    }
    nodes[0].fx-=axial*preload;
    nodes[n].fx+=axial*preload;
    // Kelvin–Voigt bending: damp changes in curvature rather than slowing
    // the whole line. Short, high-frequency ripples lose energy fastest.
    const relaxation=.0015*physics.damping;
    const stiffness=bending/(h*h*h);
    for (let i=1; i<n; i++) {
      const a=nodes[i-1], b=nodes[i], c=nodes[i+1];
      const fx=stiffness*(a.x-2*b.x+c.x+relaxation*(a.vx-2*b.vx+c.vx));
      const fy=stiffness*(a.y-2*b.y+c.y+relaxation*(a.vy-2*b.vy+c.vy));
      a.fx-=fx; b.fx+=2*fx; c.fx-=fx;
      a.fy-=fy; b.fy+=2*fy; c.fy-=fy;
    }
    // Semi-implicit Euler, with a stronger drive near the leading end.
    const wasLatched=latched;
    for (let i=0; i<=n; i++) {
      const p=nodes[i], end=i===0 || i===n;
      const mass=end ? h/2 : h;
      const pull=physics.pull*(index+i*h-p.x);
      const lead=direction*(i*h-.5);
      const drive=wasLatched ? 0 : pull*lead;
      p.vx+=dt*(p.fx/mass+pull+drive-physics.damping*(wasLatched ? 13 : 6)*p.vx);
      p.vy+=dt*(p.fy/mass-9*physics.damping*p.vy-45*p.y);
      p.x+=dt*p.vx;
      p.y+=dt*p.vy;
      if (end) p.y=p.vy=0;
      if (i===tip && direction*(p.x-index*2)>=0) latched=true;
      if (i===tip && latched) { p.x=index*2; p.vx=0; }
      if (p.x<0 || p.x>2) { p.x=Math.min(2,Math.max(0,p.x)); p.vx=0; }
    }
    // A bevel at the stop redirects some incoming motion across the strip.
    // Rotate the velocity rather than injecting extra energy at impact.
    if (!wasLatched && latched) {
      for (let j=1; j<6; j++) {
        const p=nodes[tip-direction*j];
        // Taper the impulse smoothly to avoid exciting jagged short waves.
        const angle=-direction*physics.angle*Math.PI/180*Math.sin(Math.PI*j/6)**2;
        const c=Math.cos(angle), s=Math.sin(angle);
        [p.vx,p.vy]=[c*p.vx-s*p.vy,s*p.vx+c*p.vy];
      }
    }
  }
  let previous=performance.now(), remainder=0, time=0;
  function draw(now) {
    remainder+=Math.max(0,Math.min(.05,(now-previous)/1000));
    previous=now;
    // Average up to 7 ms of motion. Additive blending on transparent pixels
    // preserves full opacity where samples overlap and smooths fast edges.
    const steps=Math.floor(remainder/dt);
    if (steps) {
      const samples=Math.min(5,Math.ceil(steps/3));
      ctx.clearRect(-2,-height/2,unit*2+4,height);
      ctx.globalAlpha=1/samples;
      for (let remaining=steps-1;remaining>=0;remaining--) {
        step();
        if (remaining<samples*3 && remaining%3===0) renderStrip(ctx,nodes,unit);
      }
      remainder-=steps*dt;
      time+=steps*dt;
    }
    if (time>3 || nodes.every((p,i)=>Math.hypot(p.x-index-i*h,p.y)<.0006 && Math.hypot(p.vx,p.vy)<.012)) {
      rod=null;
      return finish();
    }
    skillFrame=requestAnimationFrame(draw);
  }
  skillFrame=requestAnimationFrame(draw);
}

function slideSkillLine(index) {
  const path = $('.skill-line path');
  cancelAnimationFrame(skillFrame);
  function clearMotion() {
    $('.strip-motion')?.remove();
    path.style.visibility='';
  }
  clearMotion();
  const finish = () => {
    clearMotion();
    rod = null;
    path.setAttribute('d', index ? 'M100 16H200' : 'M0 16H100');
    path.setAttribute('stroke-width', 2);
  };
  if ($('.still') || matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
  simulateSkillLine(path,index,finish);
}

function messageEditor(form) {
  const draft=$('#draft',form),preview=$('#draft-preview',form);
  const bar=$('.editor-bar',form),tools=$('.formatting',bar);
  const [write,view]=all('button',bar);
  const formats=[
    ['Heading','M5 5v14M19 5v14M5 12h14','## '],
    ['Bold','M6 4h7a4 4 0 0 1 0 8H6m0-8v16h8a4 4 0 0 0 0-8h-1','**','b'],
    ['Italic','M10 4h9M5 20h9M15 4 9 20','*','i'],
    ['Strikethrough','M18 7c-1-5-12-5-12 0 0 2 2 3 5 3m5 4c5 5-7 9-11 3M3 12h18','~~'],
    ['Quote','M4 5v14M9 8h11M9 12h11M9 16h7','> '],
    ['Code','m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16','`'],
    ['Link','M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2','[','k'],
    ['Bulleted list','M4 6h.5M4 12h.5M4 18h.5M9 6h12M9 12h12M9 18h12','- '],
    ['Numbered list','M3 5l2-1v6M3 15c0-3 5-3 3 0l-3 4h4M10 7h11M10 16h11','1. '],
    ['Task list','M3 5h6v6H3zM3 15l2 2 4-4M13 8h8M13 16h8','- [ ] ']
  ];
  function fit() {
    if(draft.hidden || CSS.supports('field-sizing','content')) return;
    draft.style.height='auto';
    draft.style.height=`${draft.scrollHeight}px`;
  }
  if(!CSS.supports('field-sizing','content')) {
    draft.addEventListener('input',fit);
    window.addEventListener('resize',fit);
  }
  function insert(start,end,replacement) {
    draft.setSelectionRange(start,end);
    // Native insertion keeps toolbar edits in the browser's undo history.
    // WebKit also deletes the preceding newline on an empty insertText.
    if(!replacement || !document.execCommand('insertText',false,replacement)) draft.setRangeText(replacement,start,end,'end');
    fit();
  }
  function format(mark) {
    let {value,selectionStart:start,selectionEnd:end}=draft;
    let text=value.slice(start,end),replacement,offset=0,length;
    if(mark.endsWith(' ')) {
      // Apply block commands to whole lines, excluding a trailing newline.
      start=value.slice(0,start).lastIndexOf('\n')+1;
      if(end>start && value[end-1]==='\n') end--;
      const next=value.indexOf('\n',end);
      end=next<0?value.length:next;
      const lines=value.slice(start,end).split('\n');
      const prefix=i=>mark==='1. '?`${i+1}. `:mark;
      const remove=lines.every((line,i)=>line.startsWith(prefix(i)));
      replacement=lines.map((line,i)=>remove?line.slice(prefix(i).length):prefix(i)+line).join('\n');
      if(lines.length===1 && !remove) offset=mark.length;
    } else if(mark==='[') {
      const url=/^https?:\/\/\S+$/i.test(text);
      const label=url?'link text':text||'link text';
      replacement=`[${label}](${url?text:'https://'})`;
      offset=text && !url?label.length+3:1;
      length=text && !url?8:label.length;
    } else {
      const block=mark==='`' && text.includes('\n');
      const open=block?'```\n':mark,close=block?'\n```':mark;
      if(value.slice(0,start).endsWith(open) && value.startsWith(close,end)) {
        start-=open.length;
        end+=close.length;
        replacement=text;
      } else {
        replacement=open+text+close;
        offset=open.length;
        length=text.length;
      }
    }
    draft.focus({preventScroll:true});
    insert(start,end,replacement);
    draft.setSelectionRange(start+offset,start+offset+(length??replacement.length-offset));
  }
  for(const [name,path,mark,key] of formats) {
    const button=document.createElement('button');
    button.type='button';
    button.title=key?`${name} (Ctrl/⌘+${key.toUpperCase()})`:name;
    button.setAttribute('aria-label',name);
    button.innerHTML=`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}" stroke-width="${mark==='**'?3:2}"/></svg>`;
    button.onmousedown=e=>e.preventDefault();
    button.onclick=()=>format(mark);
    tools.append(button);
  }
  draft.addEventListener('keydown',e=>{
    if(e.isComposing) return;
    // Continue lists on Enter. A second Enter on an empty item ends the list.
    if(e.key==='Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const {value,selectionStart:at,selectionEnd:end}=draft;
      if(at!==end || (value[at] && value[at]!=='\n')) return;
      const line=value.slice(0,at).split('\n').pop();
      const item=line.match(/^(\s*)([-+*] (?:\[[ xX]\] )?|(\d+)\. )(.*)$/);
      if(!item) return;
      e.preventDefault();
      const [,indent,marker,number,body]=item;
      const next=number?`${Number(number)+1}. `:marker.replace(/\[x\]/i,'[ ]');
      if(body.trim()) insert(at,at,`\n${indent}${next}`);
      else insert(at-line.length,at,'');
      return;
    }
    if(!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
    const item=formats.find(f=>f[3]===e.key.toLowerCase());
    if(item) {
      e.preventDefault();
      format(item[2]);
    }
  });
  let markdown;
  function mode(reading) {
    draft.hidden=tools.hidden=reading;
    preview.hidden=!reading;
    write.setAttribute('aria-pressed',String(!reading));
    view.setAttribute('aria-pressed',String(reading));
    fit();
  }
  function edit() {
    mode(false);
    draft.focus({preventScroll:true});
  }
  write.onclick=edit;
  $('label[for="draft"]',form).onclick=edit;
  draft.addEventListener('invalid',()=>mode(false));
  view.onclick=async()=>{
    mode(true);
    preview.textContent='Nothing to preview yet.';
    if(!draft.value.trim()) return;
    preview.textContent=draft.value;
    try {
      // Load only on demand. Keep raw HTML inert and never fetch remote images.
      if(!markdown) {
        const {default:Markdown}=await import('./vendor/markdown-it.min.js');
        markdown=new Markdown({html:false,breaks:true}).disable('image');
      }
      if(preview.hidden) return;
      preview.innerHTML=markdown.render(draft.value);
      for(const link of all('a',preview)) {
        link.target='_blank';
        link.rel='noopener noreferrer';
      }
      for(const item of all('li',preview)) {
        const node=(item.querySelector(':scope > p')||item).firstChild;
        if(node?.nodeType===Node.TEXT_NODE) node.data=node.data.replace(/^\[([ xX])\] /,(_,x)=>x===' '?'☐ ':'☑ ');
      }
    } catch {
      preview.textContent=draft.value;
    }
  };
  form.addEventListener('reset',()=>{
    preview.replaceChildren();
    mode(false);
    requestAnimationFrame(fit);
  });
  bar.hidden=false;
  fit();
}

function contact() {
  const form = $('#message');
  const button = $('[type="submit"]',form);
  messageEditor(form);
  const status = $('output',form);
  const key = form.dataset.key;
  let ready;
  function load() {
    if (!ready) ready = new Promise(resolve => {
      const script = document.createElement('script');
      script.src = `https://www.google.com/recaptcha/api.js?render=${key}`;
      script.onload = () => window.grecaptcha.ready(() => resolve(true));
      script.onerror = () => resolve(false);
      document.head.append(script);
    });
    return ready;
  }
  form.addEventListener('focusin',load,{once:true});
  form.onsubmit = async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    status.value = 'Sending…';
    try {
      const data = new FormData(form);
      if (await load()) {
        const token = await window.grecaptcha.execute(key,{action:'submit'});
        data.set('g-recaptcha-response',token);
      }
      const response = await fetch(form.action,{method:'POST',body:data,headers:{Accept:'application/json'}});
      if (!response.ok) throw new Error('Message rejected');
      // Preserve edits made while the request was in flight.
      if(['name','email','message'].every(key=>form.elements.namedItem(key).value===data.get(key))) form.reset();
      status.value = 'Message sent. I’ll get back to you soon!';
    } catch {
      status.value = 'Could not send your message. Please retry or contact me on LinkedIn.';
    } finally {
      button.disabled = false;
    }
  };
}

function experience() {
  const milestones = $('#milestones');
  function filter() {
    for (const item of all('.milestone')) item.hidden = !milestones.checked;
  }
  milestones.onchange = filter;
  filter();

}

let roomImpulse;
function concertRoom(audio) {
  if(!roomImpulse) {
    const buffer=audio.createBuffer(2,Math.floor(audio.sampleRate*2.8),audio.sampleRate);
    const random=randomSource(87);
    for(let i=0;i<2;i++) {
      const data=buffer.getChannelData(i);
      for(let j=0;j<data.length;j++) data[j]=(random()*2-1)*(1-j/data.length)**3;
      data[Math.floor(audio.sampleRate*(.04+i*.009))]+=12;
    }
    roomImpulse=buffer;
  }
  const reverb=audio.createConvolver();
  reverb.buffer=roomImpulse;
  return reverb;
}
function instrumentEffects(audio,master,roomOnly=false) {
  const input=audio.createGain(),volume=audio.createGain();
  input.connect(volume).connect(master);
  let room,echo,feedback,delay,delayTime=.32;
  function spaces() {
    const reverb=concertRoom(audio);
    room=audio.createGain();
    room.gain.value=0;
    input.connect(reverb).connect(room).connect(master);
    if(roomOnly) return;
    delay=audio.createDelay();
    delay.delayTime.value=delayTime;
    echo=audio.createGain();feedback=audio.createGain();
    echo.gain.value=feedback.gain.value=0;
    input.connect(delay).connect(echo).connect(master);
    delay.connect(feedback).connect(delay);
  }
  function apply(amount) {
    if(amount && !room) spaces();
    const set=(param,value)=>param.setTargetAtTime(value,audio.currentTime,.02);
    const left=Math.max(0,-amount),right=Math.max(0,amount);
    set(volume.gain,1-.45*Math.abs(amount));
    if(room) set(room.gain,left*1.65);
    if(echo) {
      set(echo.gain,right*.74);
      set(feedback.gain,right*.56);
    }
  }
  function tempo(bpm) {
    // Keep echoes on the eighth-note grid. Only change time between pieces.
    delayTime=bpm?Math.min(.95,30/bpm):.32;
    if(delay) delay.delayTime.value=delayTime;
  }
  return {input,apply,tempo};
}

const danceStart=20;
// Onset, frequency, duration, final pitch ratio, optional pickup ratio.
const whistlePhrase=[[0,1319,.17,1.03,.79],[.26,1245,.22,.96,1.02],[1.02,1047,1.14,.74,1.14]];
const whistleDelay=8.2;

// Two quick notes, a pause and a long falling whistle. Schedule
// the phrase on the instrument clock so it stays smooth between frames.
function robotWhistle(audio) {
  const tone=audio.createOscillator(),env=audio.createGain(),gate=audio.createGain();
  const start=audio.currentTime+whistleDelay, pitch=tone.frequency;
  tone.connect(env).connect(gate).connect(space.input);
  env.gain.value=0;
  function note(at,hz,length,fall,scoop=.91) {
    const t=start+at;
    const glide=Math.min(.2,length*.32);
    pitch.setValueAtTime(hz*scoop,t);
    pitch.exponentialRampToValueAtTime(hz*1.012,t+glide);
    pitch.exponentialRampToValueAtTime(hz,t+glide+.04);
    for(let dt=glide+.08;dt<length*.62;dt+=.04) {
      pitch.linearRampToValueAtTime(hz*(1+.006*Math.sin(tau*5.3*dt)),t+dt);
    }
    pitch.exponentialRampToValueAtTime(hz*fall,t+length);
    env.gain.setValueAtTime(0,t);
    env.gain.linearRampToValueAtTime(.034,t+.055);
    env.gain.linearRampToValueAtTime(.024,t+length*.7);
    env.gain.linearRampToValueAtTime(0,t+length);
  }
  for(const entry of whistlePhrase) note(...entry);
  const [last,,duration]=whistlePhrase.at(-1);
  tone.start(start);
  tone.stop(start+last+duration+.01);
  tone.onended=()=>gate.disconnect();
  return ()=>{
    gate.gain.setTargetAtTime(0,audio.currentTime,.005);
    tone.stop(audio.currentTime+.03);
  };
}

// Both appearances share one little face, down to the sprung antenna.
function robotArt(pen) {
  const ink='#112130',shell='#ffefce',steel='#8ca4ad',orange='#ff622b';
  function panel(x,y,w,h,r,fill,outline=ink) {
    pen.beginPath();
    pen.roundRect(x,y,w,h,r);
    pen.fillStyle=fill;pen.fill();
    if(outline) {pen.lineWidth=1.5;pen.strokeStyle=outline;pen.stroke();}
  }
  function helmet(bend,gaze,blink) {
    const top=-17+.075*bend*bend;
    pen.beginPath();
    pen.moveTo(0,-8);
    pen.quadraticCurveTo(0,-13,bend,top);
    pen.strokeStyle=steel;pen.lineWidth=1.8;pen.stroke();
    disc(pen,bend,top,2.5,ink);disc(pen,bend,top,1.8,orange);
    panel(-15,-4,30,9,3,orange);
    panel(-13,-9,26,18,5,shell);
    panel(-10.7,-6.6,21.4,13,3.8,ink,null);
    for(const s of [-1,1]) {
      const eye=s*4.5+gaze;
      if(blink) path(pen,[[eye-1.5,0],[eye+1.5,0]],'#91ebdf',1.4);
      else panel(eye-1.45,-3,2.9,5,1.4,'#a1fff0',null);
    }
  }
  return {ink,shell,steel,orange,panel,helmet};
}

function peekBot(dot) {
  const canvas=document.createElement('canvas'),pen=canvas.getContext('2d');
  const {ink,shell,steel,orange,helmet}=robotArt(pen);
  const still=!!$('.still'),start=performance.now();
  const rim=getComputedStyle(dot).color;
  const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  let frame,timer,scale,inverted;
  canvas.className='robot-peek';
  canvas.setAttribute('aria-hidden','true');
  dot.append(canvas);
  dot.classList.add('peeking');
  function size() {
    // On the narrowest headers peek down from underneath GP instead of
    // covering the theme switch. Anchor the canvas to the actual period.
    const box=dot.getBoundingClientRect();
    const room=$('.theme').getBoundingClientRect().left-box.x-box.width*.63;
    inverted=room<39;
    scale=inverted ? .71 : Math.min(1.06,room/52,(box.y+box.height*.77-3)/37);
    const ratio=Math.min(3,devicePixelRatio);
    canvas.width=canvas.height=Math.ceil(128*ratio);
    pen.setTransform(ratio,0,0,ratio,64*ratio,64*ratio);
    pen.lineCap=pen.lineJoin='round';
    if(still) draw(start);
  }
  function close() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    window.removeEventListener('resize',size);
    canvas.remove();
    dot.classList.remove('peeking');
  }
  function draw(now) {
    const t=still?3.1:(now-start)/1000;
    if(t>=5 || dot.classList.contains('dancing')) return close();
    const cue=(at,length)=>ease((t-at)/length);
    const open=cue(0,.37)*(1-cue(4.64,.36));
    // First just the aerial, then the eyes. Pause behind the rim before
    // committing to a wave, and leave the antenna last on the way down.
    const rise=cue(.3,.46)*11+cue(.83,.43)*10+cue(2.12,.4)*12
      -cue(3.9,.27)*7+cue(4.17,.13)*2-cue(4.3,.42)*28;
    const look=-cue(1.27,.16)+2*cue(1.72,.18)-cue(2.16,.19);
    const wave=cue(2.48,.32)*(1-cue(3.6,.32));
    const wag=wave*Math.sin((t-2.8)*tau*2.25);
    const tilt=.12*look-.16*wave+.045*wag;
    const blink=(t>1.57 && t<1.66) || (t>3.99 && t<4.1);
    const r=3.5/scale;
    const rx=r+(20-r)*open,ry=r+(4.4-r)*open;
    pen.clearRect(-64,-64,128,128);
    pen.save();
    pen.translate((inverted?-10:20)*scale*open,(inverted?5:0)*open);
    pen.scale(scale,scale);
    if(inverted) pen.rotate(Math.PI);
    pen.beginPath();pen.ellipse(0,0,rx,ry,0,0,tau);
    pen.fillStyle=rim;pen.fill();
    if(open>.05) {
      pen.beginPath();pen.ellipse(0,0,18*open,2.6*open,0,0,tau);
      pen.fillStyle=ink;pen.fill();
    }
    pen.save();
    pen.beginPath();pen.rect(-36,-48,72,49);pen.clip();
    pen.translate(1.7*look,20-rise);
    pen.rotate(tilt);
    path(pen,[[0,7],[0,15]],steel,6);
    const spring=t<1.26?0:3*Math.sin((t-1.26)*21)*Math.exp(-5*(t-1.26));
    helmet(spring-2*look+wag,2.2*look,blink);
    path(pen,[[-2,2.4],[0,3.6],[2,2.4]],shell,1);
    pen.restore();
    for(const s of [-1,1]) {
      const grip=cue(.57+s*.065,.16)*(1-cue(4.27+s*.06,.17));
      if(!grip) continue;
      const x=s*13,y=1.4;
      pen.save();pen.translate(x,y);pen.scale(grip,grip);
      if(s===1 && wave) {
        const elbow=[7*wave,-4*wave],hand=[(10+4*wag)*wave,-15*wave];
        const arm=[[-6,-2],elbow,hand];
        path(pen,arm,ink,4);path(pen,arm,steel,2);
        pen.translate(...hand);pen.rotate(wag*.55);
        path(pen,[[-2,0],[-4,-2*wave]],ink,3.2);
        path(pen,[[-2,0],[-4,-2*wave]],orange,1.6);
      }
      disc(pen,0,0,3.8,ink);disc(pen,0,0,2.6,orange);
      disc(pen,-.7,-1,.8,shell);
      pen.restore();
    }
    pen.restore();
    if(!still) frame=requestAnimationFrame(draw);
  }
  window.addEventListener('resize',size);
  size();
  if(still) timer=setTimeout(close,5000);
  else draw(start);
  return close;
}

// Confine the entire light show to the empty strip between GP and the nav.
// The song's frame loop drives it; the ball has no timer of its own.
function mirrorBall({x,right,edge,floor,scale},bpm) {
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const left=Math.floor(x+2),anchor=right-left+46*scale;
  const ballScale=scale*5/6;
  const w=Math.ceil(Math.min(edge-left-3,anchor+112)),h=Math.ceil(floor);
  const dpr=Math.min(devicePixelRatio,2);
  canvas.className='mirror-ball';
  canvas.setAttribute('aria-hidden','true');
  canvas.width=Math.ceil(w*dpr);canvas.height=Math.ceil(h*dpr);
  canvas.style.cssText=`left:${left}px;width:${w}px;height:${h}px`;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  $('header').append(canvas);
  const random=randomSource(572);
  const flecks=Array.from({length:28},()=>({
    phase:random(),level:random(),speed:.024+random()*.025,size:1.3+random()*1.8
  }));
  const palette=[['#ff793e','#1aa0ba','#9861de','#fa684a'],['#ffa475','#70e5ff','#c4afff','#ff9793']];
  const spots=palette.map(colors=>colors.map(color=>{
    const spot=document.createElement('canvas'),c=spot.getContext('2d');
    spot.width=spot.height=32;
    const glow=c.createRadialGradient(16,16,0,16,16,16);
    glow.addColorStop(0,color);glow.addColorStop(.24,color+'aa');glow.addColorStop(1,color+'00');
    disc(c,16,16,16,glow);disc(c,16,16,3.5,color);
    return spot;
  }));
  const silver=['#34445f','#536280','#7587a6','#97aac1','#bdcfe2','#dfedf9','#fff'];
  const glints=['#ffc491','#94ecf7','#d9c3ff','#ff967c'];
  const halo=ctx.createRadialGradient(0,0,11,0,0,Math.min(38,(w-anchor)/ballScale));
  halo.addColorStop(0,'#85cfff66');halo.addColorStop(1,'#85cfff00');
  // Project the corners of each mirror onto the sphere. Only the front
  // hemisphere is visible. Reuse the latitude rings and tile colours.
  const rings=Array.from({length:10},(_,i)=>{
    const a=(i/9-.5)*Math.PI;
    return {y:16*Math.sin(a),r:16*Math.cos(a)};
  });
  // A rotation repeats every column. Cache one atlas cell per new phase
  // on demand, rather than painting 99 facets on every frame.
  const tiles=document.createElement('canvas'),tile=tiles.getContext('2d');
  const phases=20,cell=72,painted=new Uint8Array(phases);
  tiles.width=phases*cell;tiles.height=cell;
  function paintTile(ctx,index) {
    painted[index]=1;
    ctx.setTransform(2,0,0,2,(index+.5)*cell,cell/2);
    ctx.strokeStyle='#1b2b41';ctx.lineWidth=.55;
    disc(ctx,0,0,16.6,'#27374b');
    for(let j=0;j<11;j++) {
      const lon=(j-6+index/phases)*Math.PI/10;
      const a=Math.max(-Math.PI/2,lon),b=Math.min(Math.PI/2,lon+Math.PI/10);
      const u=Math.sin(a),v=Math.sin(b),p=Math.cos(a),q=Math.cos(b);
      for(let i=0;i<9;i++) {
        const top=rings[i],bottom=rings[i+1];
        const nx=(u+v)*(top.r+bottom.r)/64,ny=(top.y+bottom.y)/32;
        const nz=(p+q)*(top.r+bottom.r)/64;
        const gleam=Math.max(0,1-5*((nx+.38)**2+(ny+.4)**2),
          1-8*((nx-.54)**2+(ny-.19)**2));
        const shine=gleam*4.5+2.5*nz-ny*1.3+Math.sin(19*nx+31*ny)*1.25;
        const tint=Math.sin(13*nx-18*ny);
        ctx.fillStyle=shine>5.5?'#fff':tint>.8 && shine>1?glints[i%4]:
          silver[Math.min(6,Math.max(0,Math.round(shine)))];
        ctx.beginPath();
        ctx.moveTo(top.r*u,top.y+top.r*p*.13);
        ctx.lineTo(top.r*v,top.y+top.r*q*.13);
        ctx.lineTo(bottom.r*v,bottom.y+bottom.r*q*.13);
        ctx.lineTo(bottom.r*u,bottom.y+bottom.r*p*.13);
        ctx.closePath();ctx.fill();ctx.stroke();
      }
    }
  }
  function sphere(beat) {
    const index=Math.floor(beat*.31*phases)%phases;
    if(!painted[index]) paintTile(tile,index);
    disc(ctx,0,0,38,halo);
    ctx.rotate(.17);
    ctx.drawImage(tiles,index*cell,0,cell,cell,-18,-18,36,36);
    for(const [x,y,phase] of [[-8,-7,0],[10,5,.5]]) {
      const r=2+5*Math.max(0,Math.cos(tau*(beat/4+phase)))**6;
      ctx.fillStyle='#fff';
      ctx.beginPath();
      ctx.moveTo(x-r,y);ctx.lineTo(x-1,y-1);ctx.lineTo(x,y-r*1.22);
      ctx.lineTo(x+1,y-1);ctx.lineTo(x+r,y);ctx.lineTo(x+1,y+1);
      ctx.lineTo(x,y+r*1.22);ctx.lineTo(x-1,y+1);ctx.fill();
    }
  }
  let last=-1;
  function draw(beat,hit) {
    // One redraw per 1/30 s of audio, even on high refresh displays.
    const frame=Math.floor(beat*30*60/bpm);
    if(frame===last) return;
    last=frame;
    const night=document.documentElement.classList.contains('night');
    const down=Math.min(1,beat/2),up=Math.max(0,(beat-30)/3);
    const swing=Math.max(0,beat-2);
    const cx=anchor+scale*5*Math.sin(swing*1.65)*Math.exp(-swing*.24);
    const cy=-20+(floor*.42+20)*(down*down-up*up)
      +9*Math.sin(swing*3.3)*Math.exp(-swing*1.55);
    const light=Math.min(1,Math.max(0,beat-1.6),Math.max(0,31.5-beat))*(.8+.2*hit);
    ctx.clearRect(0,0,w,h);
    ctx.save();
    if(light) {
      const colors=palette[+night],lights=spots[+night];
      // Soft fans sweep across the dance floor. Small reflected tiles
      // travel in shallow arcs, fading at either edge rather than wrapping.
      for(let i=0;i<3;i++) {
        const tx=w*(.14+i*.32+.16*Math.sin(beat*.31+i*2));
        const spread=w*(.065+.024*Math.sin(beat*.45+i));
        const ray=ctx.createLinearGradient(cx,cy,tx,floor);
        ray.addColorStop(0,colors[i]+'00');
        ray.addColorStop(.3,colors[i]+'aa');ray.addColorStop(1,colors[i]+'22');
        ctx.globalAlpha=light*(night ? .31 : .22);
        ctx.fillStyle=ray;
        ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(tx-spread,floor);
        ctx.lineTo(tx+spread,floor);ctx.fill();
        ctx.fillStyle=colors[i];
        ctx.beginPath();ctx.ellipse(tx,floor-2,spread,2,0,0,tau);ctx.fill();
      }
      for(let i=0;i<flecks.length;i++) {
        const f=flecks[i],u=(beat*f.speed+f.phase)%1;
        const x=w*u,y=(h-14)*f.level+7+5*Math.sin(u*tau+f.level*4);
        const r=f.size*2.7;
        ctx.globalAlpha=light*(night ? .95 : .68)*Math.sin(Math.PI*u)*(.62+.38*Math.cos(beat*1.4+i));
        ctx.drawImage(lights[i%4],x-r,y-r*.7,2*r,1.4*r);
      }
    }
    ctx.globalAlpha=1;
    path(ctx,[[anchor,0],[cx,cy]],night?'#a5b4cb':'#637184',1);
    ctx.translate(cx,cy);ctx.scale(ballScale,ballScale);
    ctx.fillStyle='#647388';ctx.fillRect(-3,-19,6,4);
    sphere(beat);
    ctx.restore();
  }
  return {draw,remove:()=>canvas.remove()};
}

// A tiny guest performer. All choreography is in song beats, including the
// landing and the foot swings, so a dropped frame never puts it out of time.
function beatBot(bpm) {
  const logo=$('.logo .dot'),seat=$('.eyebrow i');
  const button=document.createElement('button');
  button.className='bot-button';
  button.type='button';
  button.setAttribute('aria-label','Dismiss the dancing robot');
  const canvas=document.createElement('canvas'),pen=canvas.getContext('2d');
  canvas.className='beat-bot';
  canvas.setAttribute('aria-hidden','true');
  button.append(canvas);
  button.onclick=e=>{if(!dragged || !e.detail) stop();};
  const {ink,shell,steel,orange,panel,helmet}=robotArt(pen);
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  let route,lastX,lastY,retired=false,freeFrame,freeStart,disco;
  function measure() {
    const dot=logo.getBoundingClientRect(),rail=seat.getBoundingClientRect();
    const floor=$('header').getBoundingClientRect().bottom-1;
    const scale=Math.min(.88,(rail.top+scrollY-floor-10)/59);
    const x=dot.left+dot.width*.63,y=dot.top+dot.height*.77;
    const end=rail.left+rail.width/2;
    const edge=($('#navigation').getBoundingClientRect().left || $('.theme').getBoundingClientRect().left);
    const label=$('.song span').getBoundingClientRect();
    // Choose a clear vertical lane through both the nav and the song label.
    const right=Math.max(x+7,Math.min(edge-72*scale,(label.width?label.left:$('.song').getBoundingClientRect().left)-30*scale,x+174*scale));
    const size=96*scale;
    lastX=lastY=null;
    canvas.width=canvas.height=Math.ceil(size*devicePixelRatio);
    canvas.style.width=canvas.style.height=`${size}px`;
    pen.lineCap=pen.lineJoin='round';
    return {x,y,end,right,edge,scale,floor,seatY:rail.top+1+scrollY};
  }
  function clearDisco() {
    disco?.remove();
    disco=null;
  }
  function invalidate() { clearDisco();cancelFetch();route=null; }
  function stop() {
    retired=true;
    clearDisco();
    cancelFetch();
    cancelAnimationFrame(freeFrame);
    button.remove();
    logo.classList.remove('dancing');
    window.removeEventListener('resize',invalidate);
    window.removeEventListener('scroll',wake);
    window.removeEventListener('resize',wake);
    route=null;
  }
  function wake() {
    if(!freeFrame && !retired) freeFrame=requestAnimationFrame(coast);
  }
  function coast(now) {
    freeFrame=null;
    draw((now-freeStart)/1000);
    if(freeStart!=null && !button.hidden) wake();
  }
  function finish() {
    if(!button.isConnected) return;
    clearDisco();
    freeStart=performance.now()-pulse*1000;
    window.addEventListener('scroll',wake,{passive:true});
    window.addEventListener('resize',wake);
    wake();
  }
  // The trip belongs to a single explicit stop. Use the existing idle clock
  // for the wait, the walk and the handoff to the audio clock.
  const player=$('.song'),sleeves=$('.song-picker');
  let trip,grab,dragged=false,replaying=false,perched=false,returnX,returnDeck;
  function cancelFetch() {
    if(!trip) return;
    trip.stopWhistle?.();
    trip.disc?.remove();
    player.classList.remove('cueing');
    player.style.removeProperty('--cue-angle');
    sleeves.classList.remove('fetching');
    button.classList.remove('fetching');
    trip=null;
    grab=null;
  }
  function fetchRecord(restart) {
    if(retired || !button.isConnected || button.hidden || document.hidden) return;
    const settling=route && (Math.abs(lastX-route.end)>2 || Math.abs(lastY+scrollY-route.seatY)>3);
    trip={since:pulse,start:pulse+11,restart,settling,fromX:lastX,fromY:lastY+scrollY,
      stopWhistle:soundContext && robotWhistle(soundContext)};
    perched=true;
    button.classList.add('fetching');
  }
  button.onpointerdown=e=>{
    dragged=false;
    if(!trip || e.button!==0) return;
    grab={x:e.clientX,y:e.clientY,dx:lastX-e.clientX,dy:lastY-e.clientY};
    button.setPointerCapture(e.pointerId);
  };
  button.onpointermove=e=>{
    if(!grab) return;
    if(!dragged && Math.hypot(e.clientX-grab.x,e.clientY-grab.y)<5) return;
    if(!dragged) trip.stopWhistle?.();
    dragged=true;
    button.style.transform=`translate3d(${e.clientX+grab.dx}px,${e.clientY+grab.dy}px,0)`;
  };
  button.onlostpointercapture=()=>{
    if(!grab) return;
    grab=null;
    if(dragged) {
      perched=true;
      cancelFetch();
      lastX=null;
    }
  };
  function errand(t,rail,scale) {
    if(!trip.disc) {
      const stack=sleeves.getBoundingClientRect(),deck=player.getBoundingClientRect();
      const disc=document.createElement('b');
      disc.className='vinyl carried';
      disc.style.setProperty('--label',player.style.getPropertyValue('--label'));
      disc.hidden=true;
      document.body.append(disc);
      Object.assign(trip,{disc,stack:stack.left+stack.width/2,deck:deck.left+deck.width/2,
        x:lastX,y:lastY-rail});
      perched=true;
    }
    const {disc,stack,deck,x,y}=trip;
    // Freeze halfway for a furtive glance back at the seat.
    const glance=ease((t-2.4)/.25)*ease((3.35-t)/.25);
    // Stretch the last eight steps and let the final tiptoes slow to a stop.
    const approach=Math.min(1,Math.max(0,(t-3.15)/3.5));
    const walk=.5*(ease((t-.55)/2)+ease(approach*(1.45-.45*approach)));
    const pickup=t-6.75;
    const rise=ease(t/.65),carry=ease((pickup-.75)/1.6);
    const lift=ease(pickup/.85),place=ease((pickup-1.95)/.65),needle=ease((pickup-2.9)/.95);
    const steps=walk*16+carry*2;
    const sneak=Math.sqrt(Math.sin(Math.PI*walk))+Math.sqrt(Math.sin(Math.PI*carry));
    const bob=Math.sin(steps*Math.PI);
    const px=mix(x,stack-6,walk)-carry*(stack-deck-17);
    const py=rail+mix(y,-26-3*bob*bob,rise);
    const discX=mix(stack,deck,carry),discY=rail-22*lift*(1-place);
    if(pickup>=0 && pickup<2.6) {
      sleeves.classList.add('fetching');
      disc.hidden=false;
      disc.style.transform=`translate(${discX-18}px,${discY-18}px) scale(${.5+.5*lift})`;
    }
    if(pickup>=2.6) {
      disc.hidden=true;
      player.classList.add('cueing');
      player.style.setProperty('--cue-angle',`${-49+43*needle}deg`);
    }
    if(pickup>=3.85) {
      const restart=trip.restart;
      cancelFetch();
      cancelAnimationFrame(freeFrame);
      window.removeEventListener('scroll',wake);
      window.removeEventListener('resize',wake);
      freeStart=null;
      replaying=true;
      returnX=px;
      returnDeck=deck;
      hits.fill(-1);
      restart();
      return;
    }
    const reach=ease((pickup+.3)/.4);
    const handX=mix(discX+10,deck+13+17*(1-needle),place);
    const handY=mix(discY-9,rail-6+10*needle,place);
    return {px,py,steps,sneak,bob,rise,reach,glance,deck:pickup>=2.6?deck:null,
      handX:(handX-px)/scale,handY:(handY-py)/scale};
  }
  function joint(points) {
    path(pen,points,ink,4.2);
    path(pen,points,steel,2);
    disc(pen,...points[1],2.3,ink);
    disc(pen,...points[1],1, shell);
  }
  // Beat, torso tilt, head tilt, then left and right elbow/hand positions.
  // Pairs of matching poses hold a lock; staggered joints pass the wave across.
  const arms=[
    [0,0,0, -11,-5,-13,0, 11,-5,13,0],
    [1.8,0,0, -11,-5,-13,0, 11,-5,13,0],
    [2,-.05,0, -14,-10,-22,-10, 11,-5,13,0],
    [2.5,-.12,.08, -14,-11,-20,-18, 12,-6,14,-1],
    [3,-.06,.14, -15,-16,-22,-11, 13,-8,19,-6],
    [3.5,.04,-.16, -14,-10,-22,-9, 14,-10,22,-9],
    [4,.09,-.14, -12,-7,-18,-4, 15,-16,22,-11],
    [4.5,.12,-.05, -11,-5,-13,0, 14,-11,20,-18],
    [5,-.18,.12, -13,-5,-7,-3, 15,-16,21,-24],
    [5.55,-.18,.12, -13,-5,-7,-3, 15,-16,21,-24],
    [6,.08,0, -12,-5,-9,-1, 12,-6,16,-11],
    [9.75,.08,0, -12,-5,-9,-1, 12,-6,16,-11],
    [10,0,0, -15,-10,-15,-18, 15,-10,15,-2],
    [10.65,0,0, -15,-10,-15,-18, 15,-10,15,-2],
    [11,.12,-.12, -15,-10,-15,-2, 15,-10,15,-18],
    [11.65,.12,-.12, -15,-10,-15,-2, 15,-10,15,-18],
    [12,-.12,.12, -15,-10,-15,-18, 15,-10,15,-2],
    [12.65,-.12,.12, -15,-10,-15,-18, 15,-10,15,-2],
    [13,0,0, -14,-10,-21,-10, 14,-10,21,-10],
    [13.85,.18,-.08, -11,-3,-14,1, 11,-3,14,1],
    [14.25,-.1,0, -14,-13,-18,-19, 14,-13,18,-19],
    [14.7,0,0, -11,-4,-8,2, 11,-4,8,2],
    [15.3,0,0, -11,-4,-8,2, 11,-4,8,2],
    [15.87,0,0, -14,-10,-21,-13, 14,-10,21,-13],
    [16.2,-.17,.1, -11,-4,-16,0, 13,-8,20,-10],
    [17,-.16,.1, -13,-6,-18,-2, 15,-12,15,-21],
    [21.6,-.16,.1, -13,-6,-18,-2, 15,-12,15,-21],
    [22.5,.19,-.18, -15,-15,-22,-22, 13,-6,9,-2],
    [23.4,.19,-.18, -15,-15,-22,-22, 13,-6,9,-2],
    [24,0,0, -12,-5,-16,-3, 12,-5,16,-3],
    [26,0,0, -10,-5,-12,0, 10,-5,12,0]
  ];
  const poseAt=new Float64Array(11);
  const hits=[-1,-1,-1];
  let tapRail=0,stand=0,solo=0,accent=0,pulse=0;
  let tip=0,velocity=0,lastTime=-1;
  function antenna(lean,tilt) {
    // Let the tip follow the helmet with a short, damped overshoot.
    const anchor=22*Math.sin(lean)+17*Math.sin(lean+tilt);
    let dt=pulse-lastTime;
    lastTime=pulse;
    if(dt>.1 || dt<0) {
      tip=anchor;
      velocity=0;
    } else while(dt>0) {
      const step=Math.min(dt,1/120);
      velocity+=((anchor-tip)*200-velocity*12)*step;
      tip+=velocity*step;
      dt-=step;
    }
    return Math.max(-4,Math.min(4,tip-anchor));
  }
  function hit(code,seconds) {
    hits['LMH'.indexOf(code)]=seconds;
  }
  function chest() {
    panel(-5,-10,10,7,2,orange,null);
    for(let i=0;i<3;i++) {
      const h=1.6+3.7*ease(1-(pulse-hits[i])/.32);
      panel(-3.4+i*2.7,-4-h,1.6,h,.6,ink,null);
    }
  }
  let cue=0;
  function pose(b,dir,air,sit,drop,height,stride,sway,nod,blink,tripPose) {
    while(cue<arms.length-2 && b>=arms[cue+1][0]) cue++;
    const a=arms[cue],z=arms[cue+1],f=ease((b-a[0])/(z[0]-a[0]));
    for(let i=1;i<poseAt.length;i++) poseAt[i]=mix(a[i],z[i],f);
    const swing=Math.sin(Math.PI*b/2),groove=(1-sit)*(1-air);
    const run=ease(b-5.5)*ease(10-b),slide=ease(b-16)*ease(23-b);
    // Two quarter notes per dance count. Alternate the forward boot on
    // the beat, then let the weight shift reach the shoulders a little later.
    const seated=sit*(1-stand)*(1-(tripPose?.rise??0)),rhythm=tau*b;
    const strength=seated*(.8+.2*Math.cos(rhythm/8))*(freeStart && sit===1 ? .55 : 1);
    const dangle=strength*Math.cos(rhythm);
    const rock=strength*Math.cos(rhythm-.36);
    const lean=tripPose ? tripPose.rise*(dir*.22+tripPose.bob*.06)*(1-tripPose.reach)
      : poseAt[1]+groove*swing*.045+stand*Math.sin(Math.PI*b)*.12-.037*rock;
    for(const s of [-1,1]) {
      if(tripPose) {
        const {bob,sneak,steps,rise}=tripPose;
        const high=Math.max(0,s*bob)*sneak;
        const toe=s*5+dir*s*7*Math.cos(Math.PI*steps)*sneak;
        const foot=12+rise*(2-8*high);
        joint([[s*3,0],[toe*.5+s*3+dir*(3+5*high)*rise,5-6*high],[toe,foot]]);
        pen.save();pen.translate(toe,foot);pen.rotate(dir*rise*(.55+.35*high));
        panel(-3.5,-1.5,7,3.6,1.6,orange);
        pen.restore();
        continue;
      }
      // One boot stays planted while the other travels. Raise the knee on
      // the running man; roll onto the toe for the backwards glide.
      const phase=(b+(s===1?.5:0))%1;
      const lift=stride && phase>.5?Math.sin(tau*(phase-.5)):0;
      const tap=Math.max(0,-s*swing)*ease(b-1)*ease(6-b);
      const kick=s===1?ease((b-22)*2)*ease((23.8-b)*2):0;
      const reach=stride*(Math.abs(phase-.5)-.25)*2;
      const heel=stand*Math.max(0,s*Math.sin(Math.PI*b));
      const forward=Math.max(0,s*dangle);
      const toe=mix(s*(5+2*tap+kick*9)+reach-sway,s*(5+heel*2)+2.2*dangle,sit);
      const foot=mix(height-2-lift*(3+5*run-slide)-1.6*tap-air*9-7*kick,
        mix(12-3.2*forward,height-2-heel*2,stand),sit);
      const knee=[mix(toe*.48+s*(3+3*air+4*drop)+run*lift*5,s*(4+stand*2+heel*2)+rock*.55,sit),
        mix(6-drop*3-lift*(2+5*run)-air*5,4+stand*2-forward,sit)];
      joint([[s*3,0],knee,[toe,foot]]);
      pen.save();pen.translate(toe,foot);pen.rotate(s*(tap*.25+air*.35+heel*.35)+lift*(slide*.8-run*.45)-kick*.5+dangle*.14);
      panel(-3.5,-1.5,7,3.6,1.6,orange);
      pen.restore();
    }
    // Mask only the legs behind the platter. The hand still reaches over
    // the vinyl to lower the needle, and the boots pass behind it on exit.
    if(tripPose?.deck!=null && Math.abs(tripPose.deck-tripPose.px)<36) {
      const {deck,px,py}=tripPose;
      pen.save();
      pen.globalCompositeOperation='destination-out';
      disc(pen,(deck-px)/route.scale,(route.seatY-scrollY-py)/route.scale,18/route.scale,ink);
      pen.restore();
    }
    pen.save();
    pen.rotate(lean);
    for(const s of [-1,1]) {
      const i=s<0?3:7,pump=run*s*Math.sin(tau*b);
      const elbow=[poseAt[i]+pump*3,poseAt[i+1]-pump*3];
      const hand=[poseAt[i+2]+pump*4,poseAt[i+3]-pump*6];
      if(s===-1) {
        hand[1]-=tapRail*4;
        elbow[1]-=tapRail*1.5;
      }
      if(stand) {
        const roll=stand*(1+s*Math.sin(Math.PI*b));
        elbow[0]+=s*3*stand;
        elbow[1]-=roll*2;
        hand[0]+=s*4*stand;
        hand[1]-=stand*3+roll*5;
        if(s===1) {
          hand[0]+=4*accent;
          hand[1]-=9*accent;
          elbow[1]-=5*accent;
        }
        // Play along with the keyboard solo, alternating the wrists.
        if(solo) {
          hand[0]=mix(hand[0],s*10,solo);
          hand[1]=mix(hand[1],-3+s*2.5*Math.sin(tau*b),solo);
        }
      }
      if(tripPose) {
        const {rise,bob,reach,handX,handY}=tripPose;
        elbow[0]=s*12;
        elbow[1]=-5-rise*3;
        hand[0]=s*14+dir*rise*3;
        hand[1]=rise*(-14+s*bob*4);
        if(s===1) {
          hand[0]=mix(hand[0],handX,reach);
          hand[1]=mix(hand[1],handY,reach);
          elbow[0]=mix(elbow[0],handX*.55+6,reach);
          elbow[1]=mix(elbow[1],handY*.5-4,reach);
        }
      }
      joint([[s*6,-10],elbow,hand]);
      disc(pen,...hand,3.3,ink);disc(pen,...hand,2.3,orange);
    }
    panel(-7,-13,14,14,4,shell);
    chest();
    pen.translate(0,-22+.7*(groove+nod)*Math.cos(Math.PI*(b-.12))+.32*rock*rock);
    // A disapproving double shake, two increasingly intent looks, then
    // conspicuous innocence. Leave a quiet beat between each reaction.
    const wait=trip?pulse-trip.since:0;
    let shake=0,peek=0,whistle=0;
    if(trip && wait<11) {
      const no=wait-(trip.settling?1.25:.28);
      shake=ease(no/.24)*ease((1.48-no)/.38)*Math.sin(tau*no/.74);
      peek=ease((wait-3.35)/.26)*ease((4.32-wait)/.29)
        +ease((wait-5.35)/.32)*ease((7.14-wait)/.36);
      whistle=ease((wait-7.94)/.4)*ease((10.72-wait)/.44);
    }
    pen.translate(1.9*shake,0);
    const tilt=poseAt[2]+.05*nod*swing-.017*rock-.35*(tripPose?.glance??0)+.15*peek-.23*whistle+.085*shake;
    pen.rotate(tilt);
    const gaze=dir*1.6+sit*1.3-5*(tripPose?.glance??0)+2.3*peek-4.8*whistle+2.1*shake;
    helmet(antenna(lean,tilt),gaze,blink);
    if(whistle>.1) {
      disc(pen,-4,3,1.15,shell);
      disc(pen,-4,3,.53,ink);
      for(let i=0;i<whistlePhrase.length;i++) {
        const [at]=whistlePhrase[i];
        const pair=whistlePhrase[i+1]?.[0]-at<.38;
        if(pair) i++;
        const u=(wait-whistleDelay-at)/1.15;
        if(u<=0 || u>=1) continue;
        pen.save();
        pen.globalAlpha=ease(u*4)*ease((1-u)*3)*whistle;
        pen.translate(-6-25*u,3-13*u-9*u*u);
        pen.rotate(.23+.12*Math.sin(tau*u));
        pen.scale(.55+.55*ease(u*2),.55+.55*ease(u*2));
        pen.fillStyle=orange;
        pen.beginPath();
        pen.ellipse(0,0,2.8,1.85,-.4,0,tau);
        if(pair) {
          pen.moveTo(7,-1.5);
          pen.ellipse(7,-1.5,2.8,1.85,-.4,0,tau);
        }
        pen.fill();
        pen.beginPath();
        pen.moveTo(2,-.5);pen.lineTo(2,-10);
        if(pair) {
          pen.lineTo(9,-11.5);pen.lineTo(9,-2);
          pen.moveTo(2,-8.6);pen.lineTo(9,-10.1);
        } else {
          pen.bezierCurveTo(2,-7,8,-7,5.5,-3.8);
        }
        pen.strokeStyle=orange;pen.lineWidth=1.65;pen.stroke();
        pen.restore();
      }
    } else path(pen,[[-1.5,2.7],[0,3.5],[1.5,2.7]],shell,1);
    pen.restore();
  }
  function draw(seconds) {
    if(retired || (!replaying && seconds<danceStart)) return;
    if(document.documentElement.classList.contains('still')) return stop();
    if(!button.isConnected) {
      document.body.append(button);
      window.addEventListener('resize',invalidate);
    }
    const {x,y,end,right,scale,floor,seatY}=route ??= measure();
    // Dance in half-time: each choreographed count spans two song beats.
    const b=perched?26+seconds*bpm/120:(seconds-danceStart)*bpm/120;
    const open=ease(b/2),jump=Math.min(1,Math.max(0,(b-14)/2));
    const air=4*jump*(1-jump),sit=ease((b-24)/2);
    const crouch=ease((b-13.35)/.4)*ease((14-b)/.25);
    const impact=ease((b-16)/.23)*ease((16.94-b)/.71);
    const drop=.72*crouch+impact;
    const rail=seatY-scrollY;
    const hidden=rail<floor+30*scale || document.body.classList.contains('immersed') || $('#navigation').classList.contains('open');
    if(button.hidden!==hidden) button.hidden=hidden;
    logo.classList.toggle('dancing',!hidden);
    if(!hidden && !freeStart && !perched && b>=.5 && b<17) {
      disco ??=mirrorBall(route,bpm);
      disco.draw(2*b-1,ease(1-(seconds-Math.max(...hits))/.28));
    } else if(disco) clearDisco();
    if(hidden) {cancelFetch();pulse=seconds;return;}
    if(grab) return;
    // Keep the seated groove on the song clock, including on high-refresh displays.
    if(sit===1 && seconds-pulse<(freeStart?1/30:1/60)-.001 && rail-scale===lastY) return;
    pulse=seconds;
    let tripPose;
    if(trip && seconds>=trip.start) {
      tripPose=errand(seconds-trip.start,rail,scale);
      if(!tripPose) return;
    } else if(trip?.settling && seconds-trip.since<1.4) {
      // An early stop can catch the dancer anywhere along the header.
      const settle=ease((seconds-trip.since)/1.4);
      const hop=Math.min(1,Math.hypot(trip.fromX-end,trip.fromY-seatY)/40)*Math.sin(Math.PI*settle);
      tripPose={px:mix(trip.fromX,end,settle),py:mix(trip.fromY-scrollY,rail-scale,settle)-hop*14,
        steps:0,bob:0,rise:hop,sneak:0,reach:0,handX:0,handY:0};
    } else if(replaying && seconds<3.5) {
      const walk=ease(seconds/3),steps=walk*16,rise=ease((3.5-seconds)/.6);
      const bob=Math.sin(steps*Math.PI);
      tripPose={px:mix(returnX,end,walk),py:rail-mix(scale,26+3*bob*bob,rise),deck:returnDeck,
        steps,bob,rise,sneak:Math.sqrt(Math.sin(Math.PI*walk)),reach:0,handX:0,handY:0};
    }
    // Score measures are one-based, four beats each. Rise on the pickup
    // so the first heel lands on the downbeat, then settle back on the rail.
    const bar=1+seconds*bpm/240;
    const phrase=(from,to)=>ease((bar-from)*4+1)*ease((to-bar)*4);
    const chorus=(replaying?phrase(22,24):0)+phrase(49,51)+phrase(73,76);
    solo=freeStart?0:phrase(56,58);
    stand=freeStart?0:chorus+phrase(29,31)+phrase(45,46)+solo+phrase(63,65);
    accent=freeStart?0:chorus*Math.max(0,Math.sin(Math.PI*b));
    tapRail=freeStart?0:(phrase(37,39)+phrase(72,73))*(.5-.5*Math.cos(tau*b*(bar>=72?4:2)));
    const nod=freeStart?0:(replaying?phrase(20,22):0)+phrase(26,28)+phrase(41,44)+phrase(53,55)+phrase(60,62)+phrase(69,72);
    const blink=b%12>11.76 || drop>.8;
    const dir=ease((b-4)/2)-2*ease((b-13)/2)+2*ease(b-16)-ease(b-22);
    const first=Math.min(right,x+32*scale);
    const returning=b>=16;
    // Plant both feet before takeoff and give the knees a beat to recover.
    const count=Math.min(7,Math.max(0,b-(returning?17:6)));
    const distance=returning?end-right:right-first;
    const stride=distance/(7*scale)*ease(count*2)*ease((7-count)*2);
    const sway=1.7*Math.sin(b*Math.PI/2)*(1-sit)*(ease(14-b)+ease(b-16));
    const base=(returning?right:first)+count*distance/7;
    const px=tripPose?.px ?? mix(x,base+sway*scale,open);
    const height=15-.65*(1+Math.cos(tau*b))-6*drop+1.5*Math.sin(tau*b)*ease(b-6)*ease(10-b);
    const ground=mix(floor,rail-10*(1-sit),jump*jump)-air*scale*18;
    const py=tripPose?.py ?? mix(y,ground-scale*mix(height,1,sit*(1-stand)),open)-Math.sin(open*Math.PI)*4;
    if(px!==lastX || py!==lastY) {
      lastX=px;lastY=py;
      button.style.transform=`translate3d(${px}px,${py}px,0)`;
    }
    const k=canvas.width/96;
    pen.setTransform(k,0,0,k,48*k,48*k);
    pen.clearRect(-48,-48,96,96);
    if(open<1) disc(pen,0,0,(1-open)*4/scale,orange);
    if(open>0) {
      pen.scale(open,open);
      if(jump>0 && jump<1) {
        pen.translate(0,-10);
        pen.rotate(-tau*ease((jump-.1)/.8));
        pen.translate(0,10);
      }
      pose(tripPose?26:b,tripPose?(replaying?-1:1):dir,tripPose?0:air,tripPose?1:sit,drop,height,stride,sway,nod,blink,tripPose);
    }
  }
  return {draw,stop,hit,finish,fetchRecord,cancelFetch};
}

function soundControls(toggle) {
  if(!AudioEngine) {
    toggle.hidden=true;
    return;
  }
  // Leave the original in the layout: the piano waveform uses its offsets.
  const header=$('header'),dock=toggle.cloneNode(true);
  dock.hidden=true;
  $('.theme',header).before(dock);
  // Move the live player and picker together. Empty slots preserve the
  // waveform's origin and prevent the observer from moving its own target.
  const player=$('.song'),picker=$('.song-picker');
  const slots=[player,picker].map(control=>{
    const slot=document.createElement('span');
    slot.className=`${control.className}-slot`;
    slot.setAttribute('aria-hidden','true');
    return {control,slot};
  });
  function dockPlayer(docked,focused) {
    for(const {control,slot} of slots) {
      if(control.hidden) continue;
      if(docked) control.before(slot);
      const anchor=docked?dock:slot;
      const parent=anchor.parentNode;
      // Moving a focused subtree with moveBefore makes Chrome scroll it
      // back into view. Restore focus explicitly without scrolling instead.
      if(parent.moveBefore && !control.contains(focused)) parent.moveBefore(control,anchor);
      else parent.insertBefore(control,anchor);
      if(!docked) slot.remove();
    }
    if(focused===(docked?toggle:dock)) (docked?dock:toggle).focus({preventScroll:true});
    else if(player===focused || picker.contains(focused)) focused.focus({preventScroll:true});
  }
  let observer;
  function observe() {
    observer?.disconnect();
    observer=new IntersectionObserver(([entry])=>{
      const docked=!entry.isIntersecting && entry.boundingClientRect.top<header.offsetHeight;
      if(dock.hidden!==docked) return;
      const focused=document.activeElement;
      dock.hidden=!docked;
      toggle.style.visibility=docked?'hidden':'';
      dockPlayer(docked,focused);
    },{rootMargin:`-${header.offsetHeight}px 0px 0px 0px`});
    observer.observe(toggle);
  }
  new ResizeObserver(observe).observe(header);
  // Header playback controls shouldn't interrupt a guided camera move.
  for(const button of [toggle,dock,player,picker]) {
    for(const event of ['pointerdown','touchstart','keydown']) {
      button.addEventListener(event,e=>{
        if(event!=='keydown' || e.key===' ' || e.key==='Enter') e.stopPropagation();
      },{passive:true});
    }
  }
  for(const button of [toggle,dock]) {
    button.onclick=()=>{
      muted=!muted;
      if(!muted) {
        const audio=instrumentAudio();
        if(audio.state!=='running') audio.resume().catch(()=>{});
      }
      if(siteVolume) siteVolume.gain.setTargetAtTime(muted?0:1,soundContext.currentTime,.008);
      for(const control of [toggle,dock]) {
        control.setAttribute('aria-pressed',String(!muted));
        control.title=muted?'Unmute all sounds':'Mute all sounds';
      }
    };
  }
}

function piano(title) {
  const glideSeconds=.23;
  const toggle=$('.piano'), keys=all('i',title),hero=title.closest('.hero');
  const midi=[48,52,55,57,60,62,64,67,69,72,74,76];
  const pitch=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
  const noteName=n=>pitch[n%12]+(Math.floor(n/12)-1);
  const notes=midi.map(noteName);
  const frequencies=midi.map(n=>440*2**((n-69)/12));
  const chart=document.createElement('canvas'),ctx=chart.getContext('2d');
  const ripple=document.createElement('canvas'),waves=ripple.getContext('2d');
  const caption=document.createElement('div'),name=document.createTextNode(''),fine=document.createElement('span');
  caption.className='pitch-name';
  caption.append(name,fine);
  chart.className='note-waves';
  chart.setAttribute('aria-hidden','true');
  ripple.className='note-waves';
  ripple.setAttribute('aria-hidden','true');
  // Latches and short attacks have independent lifetimes, even on the same key.
  const voices=new Map(),accents=new Map();
  let updateDotHint,updateDotContrast,stopSong,maker,restoreDot;
  let playerVisible=true;
  let frame,bend=0,drag,ignoreHoverUntil=0;
  const shapes=new Map([
    ['0,4,7',' major'],['0,3,7',' minor'],['0,2,7','sus2'],['0,5,7','sus4'],
    ['0,4,7,9','6'],['0,3,7,10','m7'],['0,4,7,10','7'],['0,4,7,11','maj7'],
    ['0,2,4,7','add9'],['0,2,3,7','m(add9)'],['0,2,4,7,9','6/9'],
    ['0,2,3,7,10','m9'],['0,5,7,10','7sus4'],['0,2,7,10','9(no 3)']
  ]);
  function harmony(indices=new Set([...voices.keys(),...accents.keys()]),cents=bend) {
    const shift=Math.round(cents/100);
    const sounding=[...indices].map(i=>midi[i]+shift).sort((a,b)=>a-b);
    if(sounding.length<=2) return sounding.map(noteName).join(' + ');
    const classes=[...new Set(sounding.map(n=>n%12))],bass=classes[0];
    if(classes.length===1) return `${pitch[bass]} octaves`;
    // Test the bass first, then inversions. Never guess a missing chord tone.
    for(const root of classes) {
      const intervals=classes.map(n=>(n-root+12)%12).sort((a,b)=>a-b);
      const suffix=shapes.get(intervals.join(','));
      if(suffix) return pitch[root]+suffix+(root===bass?'':`/${pitch[bass]}`);
    }
    return classes.map(n=>pitch[n]).join(' · ');
  }
  function describe() {
    if(!playerVisible) return;
    if(!voices.size && !accents.size) return;
    const cents=Math.round(bend-100*Math.round(bend/100));
    const chord=harmony(),tuning=cents?`${cents>0?'+':'−'}${Math.abs(cents)}¢`:'';
    if(name.data!==chord || fine.textContent!==tuning) {
      name.data=chord;
      fine.textContent=tuning;
      waveLayout=null;
    }
  }
  let audio,previous;
  const inks=['#ff612a','#ffb343','#42baca'];
  soundControls(toggle);
  function enable(hover=false) {
    if(!AudioEngine) return;
    audio ??= instrumentAudio();
    if(audio.state!=='running') {
      if(hover && !navigator.userActivation?.hasBeenActive) return;
      audio.resume().catch(()=>{});
    }
  }
  function highlight(letters) {
    if($('.still') || $('dialog[open]')) return;
    letters.forEach(key=>key.classList.remove('playing'));
    void title.offsetWidth;
    for(const key of letters) {
      key.classList.add('playing');
      key.animate([{translate:'0 0'},{translate:'0 -8%',color:'var(--orange)',offset:.25},{translate:'0 0'}],{duration:530,id:'note-flash'});
    }
  }
  // Each trace spans 3.43 m of air. Slow the travelling phase, not the pitch
  // ratios, so doubling the frequency still halves the wavelength.
  function phase(i,voice,now,still) {
    const elapsed=still ? 0 : Math.max(0,voice.bus ? audio.currentTime-voice.start :
      (now-voice.created)/1000)/200;
    const hz=frequencies[i]*2**(bend/1200);
    // Integrate phase across bends instead of jumping to a new time origin.
    voice.phase+=tau*hz*(elapsed-voice.elapsed);
    voice.elapsed=elapsed;
    return {cycles:tau*3.43/(343/hz),offset:voice.phase};
  }
  let waveInk,waveLeft,waveSpan,taper,waveLayout;
  const invalidateWave=()=>{waveLayout=null;};
  const waveResize=new ResizeObserver(invalidateWave);
  for(const el of [hero,toggle.parentElement,caption]) waveResize.observe(el);
  window.addEventListener('resize',invalidateWave);
  function measureWave(width) {
    const mobile=width<=680;
    const origin=mobile ? width*.06 : toggle.offsetLeft+toggle.offsetWidth+5;
    // Reserve the same wavelength span for a single note and a named chord.
    const tail=origin+caption.offsetWidth+10;
    const left=Math.max(tail,origin+(mobile?115:138));
    const span=width-left-(mobile ? width*.06 : 0);
    const top=mobile ? toggle.parentElement.offsetTop/2 : toggle.offsetTop+toggle.offsetHeight/2;
    caption.style.left=`${origin}px`;
    caption.style.top=`${top}px`;
    chart.style.top=`${top-90}px`;
    const amplitude=mobile ? 16 : Math.min(44,top*.58);
    return {width,mobile,tail,left,span,amplitude};
  }
  function combinedWave(width,now,still) {
    const {mobile,tail,left,span,amplitude}=waveLayout ??= measureWave(width);
    if(!chart.isConnected) return;
    const tones=Array.from(voices,([i,voice])=>({
      ...phase(i,voice,now,still),
      gain:still ? 1 : Math.min(1,(now-voice.created)/160)
    }));
    // Blend the short attack into the same trace. Fade its weight as well as
    // its amplitude so a sustained chord returns smoothly to its own level.
    let weight=voices.size;
    if(!ripple.isConnected) {
      for(const [i,voice] of accents) {
        const age=now-voice.created;
        const gain=still || voice.bending ? 1 : Math.min(1,age/55)*Math.max(0,1-age/1800)**2;
        tones.push({...phase(i,voice,now,still),gain});
        weight+=gain;
      }
    }
    const scale=amplitude/Math.max(1,weight);
    ctx.globalAlpha=voices.size?1:Math.min(1,weight*3);
    if(left!==waveLeft || span!==waveSpan) {
      waveLeft=left;
      waveSpan=span;
      waveInk=ctx.createLinearGradient(left,0,left+span,0);
      waveInk.addColorStop(0,'#ff612a');
      waveInk.addColorStop(.35,'#ff823e');
      waveInk.addColorStop(.57,'#ffbd65');
      waveInk.addColorStop(.83,'#36b6c0');
      waveInk.addColorStop(1,'#36b6c000');
    }
    // Add signed displacements before drawing: peaks reinforce and opposite
    // phases cancel. The shared taper lets the line grow out of the icon.
    const samples=Math.max(200,Math.ceil(span/2));
    if(taper?.length!==samples+1) {
      taper=new Float64Array(samples+1);
      for(let j=0;j<=samples;j++) taper[j]=Math.sin(Math.PI*(j/samples))**.65;
    }
    ctx.beginPath();
    ctx.moveTo(tail,90);
    for(let j=0;j<=samples;j++) {
      const u=j/samples;
      let sum=0;
      for(const tone of tones) sum+=tone.gain*Math.sin(tone.cycles*u-tone.offset);
      ctx.lineTo(left+span*u,90+scale*taper[j]*sum);
    }
    ctx.strokeStyle=waveInk;
    ctx.lineWidth=mobile?1.8:2.4;
    ctx.stroke();
  }
  function prepare(layer,pen) {
    const width=innerWidth,scale=Math.min(devicePixelRatio,2);
    if(layer.width!==Math.round(width*scale) || layer.height!==Math.round(180*scale)) {
      layer.width=Math.round(width*scale);layer.height=Math.round(180*scale);
      pen.setTransform(scale,0,0,scale,0,0);
    }
    pen.clearRect(0,0,width,180);
  }
  function plot() {
    if(!playerVisible && !ripple.isConnected) return;
    const width=waveLayout?.width ?? innerWidth,still=document.documentElement.classList.contains('still'),now=performance.now();
    if(!still && (chart.isConnected || ripple.isConnected)) frame=requestAnimationFrame(plot);
    if(chart.isConnected) prepare(chart,ctx);
    if(caption.isConnected) combinedWave(width,now,still);
    if(ripple.isConnected) drawRipples(waves,width,now,still);
  }
  function dotCentre(dot) {
    const box=dot.getBoundingClientRect();
    const [x,y]=getComputedStyle(dot).transformOrigin.split(' ').map(parseFloat);
    return {x:box.left+x,y:box.top+y};
  }
  function drawRipples(ctx,width,now,still) {
    prepare(ripple,ctx);
    const first=accents.values().next().value;
    const origin=dotCentre(first.origin);
    const cx=origin.x,cy=90;
    ripple.style.top=`${origin.y-cy}px`;
    let k=0;
    for(const [i,voice] of accents) {
      const {cycles,offset}=phase(i,voice,now,still);
      const t=still ? .5 : Math.min(voice.bending ? .5 : 1,(now-voice.created)/1800);
      const size=Math.sin(Math.PI*t);
      const reach=width*Math.sqrt(t);
      if(!reach) continue;
      const amplitude=size*(15+8*(k%5));
      ctx.beginPath();
      for(let x=Math.max(0,cx-reach);x<=Math.min(width,cx+reach);x+=2) {
        const angle=cycles*(x-cx)/width-offset;
        const taper=Math.cos(Math.PI*(x-cx)/(2*reach));
        ctx.lineTo(x,cy+Math.sin(angle)*amplitude*taper);
      }
      ctx.strokeStyle=inks[k++%3];ctx.lineWidth=1.45;ctx.stroke();
    }
    if(first.chord) {
      const t=still ? .5 : Math.min(1,(now-first.created)/1800);
      const radius=Math.min(width*.29,137)*t;
      ctx.globalAlpha=Math.min(1,(1-t)*5);
      for(let i=0;i<12;i++) {
        const a=i*tau/12+t,b=cx+radius*1.6*Math.cos(a),c=cy+radius*Math.sin(a);
        polygon(ctx,[[b-7,c],[b-2,c-2],[b,c-7],[b+2,c-2],[b+7,c],[b+2,c+2],[b,c+7],[b-2,c+2]],inks[i%2]);
      }
      ctx.globalAlpha=1;
    }
  }
  function sync() {
    cancelAnimationFrame(frame);
    if(!playerVisible && (stopSong || maker?.playing)) return;
    updateDotHint?.();
    updateDotContrast?.();
    const dialog=$('dialog[open]');
    const burst=accents.values().next().value?.chord;
    if(!voices.size && (!accents.size || burst)) chart.remove();
    else if(!chart.isConnected) hero.append(chart);
    if(!burst) ripple.remove();
    else if(!ripple.isConnected) (dialog || document.body).append(ripple);
    if(!voices.size && !accents.size) return caption.remove();
    if(!dialog && !caption.isConnected) hero.append(caption);
    describe();
    plot();
  }
  const guitar=classicalInstrument(),instrument=liveInstrument($('#classical-sound'));
  let classical=false;
  function release(i,group=voices,when) {
    const voice=group.get(i);
    if(!voice) return;
    clearTimeout(voice.timer);
    if(voice.pluck) voice.pluck.release(when??audio.currentTime);
    if(voice.bus) {
      const now=when ?? audio.currentTime;
      const tail=voice.part ? .052 : .025;
      voice.bus.gain.setTargetAtTime(0,now,tail);
      voice.strings.forEach(string=>string.stop(now+7*tail));
    }
    if(group===voices) keys[i].ariaPressed='false';
    group.delete(i);
  }
  function clearAccents() {
    for(const i of accents.keys()) release(i,accents);
  }
  let resident;
  function silence(manual=false) {
    resident?.cancelFetch();
    drag=null;
    maker?.pause();
    clearAccents();
    for(const i of voices.keys()) release(i);
    instrument.stop();
    // Put the dot back after lifting the keys, so the final chord rings
    // out in its own key rather than sliding to the user's previous tuning.
    stopSong?.(manual===true);
    space?.apply(0);
    sync();
  }
  // Reuse the instrument definition across attacks, including large chords.
  const partials=[[1,.105,1.8],[1.002,.048,1.4],[2.001,.054,.95],[3.004,.024,.6],[4.01,.019,.31],[6.04,.016,.12]];
  function sound(i,held,start,dot=null,bending=false,part=null,velocity=1) {
    const group=held?voices:accents;
    release(i,group);
    const origin=dot || keys[i];
    const voice={start,part,bending,origin,chord:!!dot,strings:[],phase:0,elapsed:0,created:performance.now()};
    if(!voices.size && !accents.size && spaceAmount) space?.apply(spaceAmount);
    group.set(i,voice);
    if(held) keys[i].ariaPressed='true';
    else if(!bending) voice.timer=setTimeout(()=>{release(i,accents);sync();},1800);
    if(!audio) return;
    const hz=frequencies[i],volume=dot ? .21 : velocity;
    if(!part && instrument.custom) {
      voice.pluck=instrument.pluck(audio,space.input,hz,bend,start,volume);
      return;
    }
    voice.bus=audio.createGain();
    voice.bus.connect(classical && part?guitar.original:space.input);
    // A finger pluck near a quarter of the string suppresses the fourth
    // harmonic. The upper harmonics die away well before the warm body tone.
    for(const [ratio,level,decay] of partials) {
      const string=audio.createOscillator(), env=audio.createGain();
      string.frequency.value=hz*ratio;
      string.detune.value=bend;
      const sustain=(held || bending) && ratio<=2.01;
      env.gain.setValueAtTime(0,start);
      // Softer strokes lose upper partials first. Let the accompaniment
      // die away under the melody rather than sustaining like an organ.
      const attack=level*volume*(part && ratio>2 ? Math.min(1,velocity) : 1);
      env.gain.linearRampToValueAtTime(attack,start+.006);
      if(part) env.gain.exponentialRampToValueAtTime(attack*.48,start+.11);
      env.gain.exponentialRampToValueAtTime(sustain?attack*(part ? .13 : .36):.0001,start+decay);
      string.connect(env).connect(voice.bus);
      string.start(start);
      voice.strings.push(string);
      if(!sustain) string.stop(start+decay);
    }
  }
  function preview(i) {
    if(i<0 || accents.size>1 || drag) return;
    clearAccents();
    highlight([keys[i]]);
    sound(i,false,audio?.currentTime ?? 0);
    sync();
  }
  function latch(i) {
    if(stopSong) silence();
    enable();
    if(maker?.open && !maker.settings) return maker.note(i);
    clearAccents();
    if(voices.has(i)) release(i);
    else sound(i,true,audio?.currentTime ?? 0);
    sync();
  }
  keys.forEach((key,i)=>{
    key.dataset.note=notes[i];
    key.title=`${notes[i]} · Click to hold or release`;
    key.setAttribute('role','button');
    key.setAttribute('aria-label',`${key.textContent} · ${notes[i]}`);
    key.ariaPressed='false';
    key.tabIndex=i===0?0:-1;
    key.onpointerenter=e=>{
      if(e.pointerType!=='mouse' || performance.now()<ignoreHoverUntil) return;
      enable(true);
      preview(i);
    };
    key.onpointerdown=()=>{previous=key;};
    key.onclick=()=>latch(i);
    key.onkeydown=e=>{
      if(['Enter',' '].includes(e.key)) {
        e.preventDefault();
        if(!e.repeat) latch(i);
      }
      if(!['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      const j=(i+(e.key==='ArrowRight'?1:-1)+keys.length)%keys.length;
      key.tabIndex=-1;keys[j].tabIndex=0;keys[j].focus();
      enable();preview(j);
    };
  });
  title.onpointermove=e=>{
    if(e.pointerType==='mouse' || !e.buttons || drag) return;
    const key=document.elementFromPoint(e.clientX,e.clientY);
    if(key!==previous) preview(keys.indexOf(key));
    previous=key;
  };
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape') return;
    if(maker?.open && !maker.playing) maker.close();
    else silence();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden) silence();});
  window.addEventListener('pagehide',silence);
  new IntersectionObserver(([entry])=>{
    // Release manually held notes on scroll, but keep scheduled music running.
    if(!entry.isIntersecting && !stopSong && !maker?.playing && !ripple.closest('dialog')) silence();
  }).observe(title);
  new IntersectionObserver(([entry])=>{
    playerVisible=entry.isIntersecting;
    if(playerVisible && (stopSong || maker?.playing)) {
      restoreDot?.();
      sync();
    }
  }).observe(hero);
  new ResizeObserver(()=>{if(caption.isConnected) sync();}).observe(hero);
  for(const dialog of all('dialog')) {
    dialog.addEventListener('beforetoggle',silence);
    dialog.addEventListener('close',()=>{if(dialog.contains(ripple)) silence();});
  }
  // One audio clock edge for the entire chord, with headroom for all 12 voices.
  let lastChord=-Infinity;
  function burst(dot,bending=false) {
    if (!bending && performance.now()-lastChord<180) return;
    lastChord=performance.now();
    if(bending) clearAccents();
    else silence();
    enable();
    const when=(audio?.currentTime ?? 0)+.035;
    keys.forEach((_,i)=>sound(i,false,when,dot,bending));
    sync();
    highlight(keys);
  }
  function songPlayer(moveDot) {
    const button=$('.song',hero),season=$('#settings').elements.season;
    if(!AudioEngine || typeof seasonalSongs==='undefined') return;
    const picker=$('.song-picker',hero),choose=$('button',picker),records=$('#records',picker);
    const arm=$('.stylus g',button),arrangements=new WeakMap();
    let selection='season';
    function addRecord(value,title,detail,colour) {
      const record=document.createElement('button');
      record.type='button';
      record.value=value;
      record.style.setProperty('--label',colour);
      record.innerHTML='<b class="vinyl" aria-hidden="true"></b><span></span><em></em>';
      $('span',record).textContent=title;
      $('em',record).textContent=detail;
      record.onclick=()=>{
        selection=value;
        showRecords(false);
        button.focus({preventScroll:true});
        play();
      };
      records.append(record);
    }
    function showRecords(open) {
      if(open) resident?.cancelFetch();
      records.hidden=!open;
      choose.setAttribute('aria-expanded',String(open));
      if(open) $('[aria-current=true]',records).focus({preventScroll:true});
    }
    if(typeof laCatedral!=='undefined') {
      addRecord('season','','Seasonal song','var(--orange)');
      addRecord('zombies',shesNotThere.title,shesNotThere.artist,'#ce95c0');
      if(typeof recuerdos!=='undefined') addRecord('recuerdos',recuerdos.title,recuerdos.artist,'#e38b55');
      addRecord('all','La Catedral','All three movements','#edbb58');
      const colours=['#71b8b2','#ec947d','#90a9d3'];
      laCatedral.forEach(({title},i)=>addRecord(String(i),title,'La Catedral',colours[i]));
      picker.hidden=false;
      choose.onclick=()=>showRecords(records.hidden);
      picker.onkeydown=e=>{
        if(records.hidden) return;
        if(e.key==='Escape') {
          e.stopPropagation();
          showRecords(false);
          choose.focus({preventScroll:true});
        } else if(e.key==='ArrowUp' || e.key==='ArrowDown') {
          e.preventDefault();
          const items=all('button',records),delta=e.key==='ArrowUp'?-1:1;
          items[(items.indexOf(e.target)+delta+items.length)%items.length].focus();
        }
      };
      function dismiss(e) {
        if(!records.hidden && !picker.contains(e.target)) showRecords(false);
      }
      document.addEventListener('pointerdown',dismiss,true);
      document.addEventListener('focusin',dismiss);
    }
    const seasonal=()=>selection==='season';
    function current() {
      if(seasonal()) return seasonalSongs[season.value];
      if(selection==='zombies') return shesNotThere;
      if(selection==='recuerdos') return recuerdos;
      return laCatedral[selection==='all'?0:selection];
    }
    let movement;
    const danceStage=matchMedia('(min-width: 681px) and (hover: hover) and (pointer: fine)');
    danceStage.addEventListener('change',()=>{
      if(!danceStage.matches) resident?.stop();
    });
    function label() {
      const score=movement ?? current();
      button.hidden=!score;
      if(!score) return;
      const name=seasonal()?`${season.value} · ${score.title}`:
        selection==='all' && !movement?'La Catedral':score.title;
      for(const record of records.children) {
        const selected=record.value===selection;
        record.setAttribute('aria-current',String(selected));
        if(selected) button.style.setProperty('--label',record.style.getPropertyValue('--label'));
        if(record.value==='season') $('span',record).textContent=`${season.value} · ${seasonalSongs[season.value].title}`;
      }
      $('span',button).textContent=name;
      button.setAttribute('aria-pressed',String(!!stopSong));
      button.title=`${stopSong?'Stop':'Play'} ${name}${score.artist?' by '+score.artist:''}`;
      button.setAttribute('aria-label',button.title);
    }
    function readNote(name) {
      const index=notes.indexOf(name);
      if(index<0) throw new Error(`Unknown piano key: ${name}. Use ${notes.join(', ')}`);
      return index;
    }
    function arrange(score,[chord,melody,drums='',effect=0,shift=0,pattern='main']) {
      const tones=(score.chords?.[chord] ?? chord).split('+').map(readNote);
      const [bass,keys]=score.patterns?.[pattern] ?? ['0',''];
      const lead=melody.trim().split(/\s+/);
      const steps=[];
      lead.forEach((token,i)=>{
        // Omit empty subdivisions in the merged instrumental score.
        if(score.tieLead && i && token==='-' && drums[i]==='.') return;
        const parts={};
        for(const [part,code] of [['bass',bass[i]],['keys',keys[i]]]) {
          if(!code || code==='-') continue;
          parts[part]=code==='.'?[]:code==='*'?tones.slice(1):[tones[Number(code)]];
        }
        if(!score.patterns && !i) parts.keys=tones.slice(1);
        if(token!=='-') parts.lead=token==='.'?[]:token.split('+').map(readNote);
        const offset=i%2 && lead.length%2===0 ? (score.swing ?? 0) : 0;
        steps.push({at:(i+offset)/lead.length,parts,hit:drums[i],slot:i});
      });
      const [from,to]=Array.isArray(shift)?shift:[shift,shift];
      return {steps,space:effect/100,from:from*100,to:to*100};
    }
    function playParts(parts,when,step,energy,cell) {
      const accent=step===0 ? 1.09 : step%2 ? .86 : 1;
      for(const [part,keys] of Object.entries(parts)) {
        const level=part==='lead' ? 1 : part==='bass' ? .78 : .46;
        for(const [j,key] of keys.entries()) {
          if(part!=='lead' && (voices.has(key) || parts.lead?.includes(key))) continue;
          const velocity=level*energy*accent*(midi[key]+bend/100>76 ? .88 : 1);
          const at=when+j*.009;
          sound(key,true,at,null,false,part,velocity);
          if(classical) voices.get(key).pluck=guitar.pluck(frequencies[key],bend,at,velocity,cell,step,j,part,keys.length,spaceAmount);
        }
      }
    }
    function replay() { play(true); }
    function play(automatic=false) {
      if(maker?.open && !maker.settings) maker.close();
      silence();
      const score=current();
      if(!score) return;
      enable();
      classical=!!(score.guitar || score.events);
      if(classical) guitar.start(audio,master,score,spaceAmount);
      if(score.bars && !arrangements.has(score)) {
        arrangements.set(score,score.bars.map(row=>arrange(score,row)));
      }
      const start=audio.currentTime+.035,originalSpace=spaceAmount,originalBend=bend;
      let dancer=automatic?resident:null;
      let clock,cueTimer,barIndex=-1,stepIndex=-1,hits=0;
      stopSong=manual=>{
        if(classical) guitar.stop();
        classical=false;
        cancelAnimationFrame(clock);
        clearTimeout(cueTimer);
        dancer?.finish();
        if(manual && !automatic && selection==='zombies') dancer?.fetchRecord(replay);
        stopSong=null;
        movement=null;
        space.tempo();
        arm.style.removeProperty('--remaining');
        moveDot(originalSpace,originalBend);
        label();
      };
      label();
      if(score.events) {
        const suite=selection==='all'?laCatedral:[score];
        const length=suite.reduce((sum,s)=>sum+s.cells*60/s.bpm,0);
        let section=0,offset=0,next=0,releaseAt=Infinity;
        // A cell can be shorter than two frames. Schedule every crossed attack
        // and release on the audio clock, leaving held keys alone between them.
        function perform() {
          const elapsed=audio.currentTime+.035-start;
          while(section<suite.length) {
            const piece=suite[section],cell=60/piece.bpm;
            if(movement!==piece) {
              movement=piece;
              guitar.select(piece);
              space.tempo(piece.bpm);
              label();
            }
            const position=(elapsed-offset)/cell;
            const time=at=>start+offset+at*cell;
            let changed=false;
            while(true) {
              if(releaseAt<=position) {
                for(const i of voices.keys()) release(i,voices,time(releaseAt));
                releaseAt=Infinity;
                changed=true;
              }
              const event=piece.events[next];
              if(!event || event[0]>position) break;
              const [at,chord,shift,end]=event;
              next++;
              if(time(end)<=audio.currentTime) continue;
              if(spaceAmount!==piece.space || bend!==shift*100) moveDot(piece.space,shift*100);
              const when=Math.max(audio.currentTime,time(at));
              playParts({lead:chord.split('+').map(readNote)},when,0,piece.dynamics?.[Math.floor(at/4)] ?? 1,at);
              releaseAt=end;
              changed=true;
            }
            if(changed) sync();
            if(position<piece.cells) break;
            offset+=piece.cells*cell;
            section++;
            next=0;
          }
          if(section===suite.length) return silence();
          arm.style.setProperty('--remaining',1-elapsed/length);
          clock=requestAnimationFrame(perform);
        }
        return perform();
      }
      const bars=arrangements.get(score);
      space.tempo(score.bpm);
      const duration=60*score.beats/score.bpm;
      function update(index,step,progress) {
        const bar=bars[index];
        const previous=bars[index-1]?.space ?? 0;
        const glide=(1-Math.cos(Math.PI*Math.min(1,progress*duration/glideSeconds)))/2;
        const fade=index===bars.length-1?Math.min(1,(1-progress)*duration/glideSeconds):1;
        const effect=score.tieLead?bar.space:(previous+(bar.space-previous)*glide)*fade;
        const {at,parts,hit,slot}=bar.steps[step];
        const when=Math.max(audio.currentTime,start+(index+at)*duration);
        const attack=index!==barIndex || step!==stepIndex;
        const held=score.tieLead && !parts.lead;
        // Lift the previous keys before moving the shared pitch control.
        if(attack && !held) {
          for(const [i,voice] of voices) {
            if(index!==barIndex || voice.part in parts) release(i,voices,when);
          }
        }
        const pitch=bar.to+(bar.from-bar.to)*Math.max(0,1-progress*duration/glideSeconds)**2;
        // One visual destination per bar, even while the audio envelope changes.
        if(index!==barIndex) moveDot(effect,pitch,[bar.space,bar.to]);
        else if(Math.abs(spaceAmount-effect)>.0001 || bend!==Math.round(pitch)) moveDot(effect,pitch,null);
        if(attack) {
          // A tied cell can still carry percussion but the existing voices
          // and their running waveform need no new attack or redraw.
          if(!held) {
            const energy=score.dynamics?.[Math.floor(index/4)] ?? 1;
            playParts(parts,when,slot,energy,index);
          }
          if(hit && 'LMH'.includes(hit)) {
            playLandscapeHit(hit,hits++,when);
            dancer?.hit(hit,when-start);
          }
          if(!held) sync();
          barIndex=index;
          stepIndex=step;
        }
      }
      // Audio deadlines are independent of the screen refresh rate. Wake just
      // before each attack; frames only animate the arm and continuous bends.
      let nextBar=0,nextStep=0;
      function cue() {
        while(nextBar<bars.length) {
          const steps=bars[nextBar].steps;
          const at=steps[nextStep].at;
          const wait=start+(nextBar+at)*duration-audio.currentTime-.03;
          if(wait>.001) {
            cueTimer=setTimeout(cue,wait*1000);
            return;
          }
          update(nextBar,nextStep,at);
          if(++nextStep===steps.length) {
            nextBar++;
            nextStep=0;
          }
        }
      }
      function tick() {
        const time=Math.max(0,(audio.currentTime+.03-start)/duration);
        if(time>=bars.length) return silence();
        if(score.danceBpm && danceStage.matches) {
          const elapsed=audio.currentTime-start;
          if(!dancer && elapsed>=danceStart) {
            resident?.stop();
            resident=dancer=beatBot(score.danceBpm);
          }
          dancer?.draw(elapsed);
        } else dancer=null;
        if(!score.tieLead && barIndex===Math.floor(time)) update(barIndex,stepIndex,time-barIndex);
        arm.style.setProperty('--remaining',1-time/bars.length);
        clock=requestAnimationFrame(tick);
      }
      cue();
      tick();
    }
    button.onclick=()=>stopSong?silence(true):play();
    function changeSong() {
      if(seasonal() && stopSong) play();
      else label();
    }
    season.addEventListener('input',changeSong);
    season.form.addEventListener('reset',()=>requestAnimationFrame(changeSong));
    label();
  }
  function loopMaker(dot,moveDot) {
    const panel=$('#loop'),lead=$('.lead',hero),row=$('.beats',panel);
    const play=$('.loop-play',panel),clear=$('.loop-clear',panel),tempo=$('input',panel);
    const help=$('.loop-help',panel),scene=$('.landscape',hero);
    const settings=$('#classical-sound',panel),gear=$('.loop-settings',panel),back=$('.loop-back',panel);
    const heading=$('.loop-tools strong',panel),reset=$('.tone-reset',panel);
    $('.tone-preview',panel).onclick=()=>{
      enable();
      preview(0);
    };
    function showSettings(open) {
      for(const item of [play,tempo.parentElement,clear,row,help]) item.hidden=open;
      gear.hidden=open;
      settings.hidden=back.hidden=heading.hidden=reset.hidden=!open;
      if(open) instrument.home();
      gear.setAttribute('aria-expanded',String(open));
      panel.setAttribute('aria-label',open?'Instrument settings':'Loop maker');
    }
    gear.onclick=()=>{
      showSettings(true);
      back.focus({preventScroll:true});
    };
    back.onclick=()=>{
      if(instrument.back()) return;
      showSettings(false);
      gear.focus({preventScroll:true});
    };
    const empty=()=>({keys:new Set(),drums:[],space:0,cents:0});
    const beats=Array.from({length:8},empty);
    const filled=beat=>beat.keys.size || beat.drums.length;
    let selected=0,playing=false,clock;
    const cells=beats.map((_,i)=>{
      const cell=document.createElement('button');
      cell.type='button';
      cell.onclick=()=>{
        silence();
        selected=i;
        pick();
      };
      row.append(cell);
      return cell;
    });
    function renderBeat(beat,i) {
      const cell=cells[i],name=harmony(beat.keys,beat.cents);
      const drums=beat.drums.length;
      cell.textContent=name || (drums?'✳':i+1);
      const content=[name,drums && (drums===1?'drum':`${drums} drums`)].filter(Boolean).join(' + ');
      cell.title=`Beat ${i+1} · ${content || 'Rest'}`;
      cell.setAttribute('aria-label',cell.title);
      cell.setAttribute('aria-pressed',String(i===selected));
      cell.classList.toggle('empty',!filled(beat));
      cell.classList.toggle('drum',!!drums && !!name);
    }
    function render() {
      beats.forEach(renderBeat);
      play.disabled=!beats.some(filled);
      clear.disabled=!filled(beats[selected]);
      help.textContent=playing?'Tap letters or scenery to record · Drag to bend':
        play.disabled?`Tap the letters above to write beat ${selected+1}.`:
        'Tap letters for notes · Tap the scene for drums';
      keys.forEach((key,i)=>key.classList.toggle('in-beat',!playing && beats[selected].keys.has(i)));
      updateDotContrast();
    }
    function lift(when) {
      for(const i of voices.keys()) release(i,voices,when);
    }
    function hold(beat=beats[selected],when=(audio?.currentTime ?? 0)+.015) {
      // Keep common tones ringing as the visitor edits the chord.
      if(!playing) clearAccents();
      for(const i of voices.keys()) if(!beat.keys.has(i)) release(i);
      for(const i of beat.keys) if(!voices.has(i)) sound(i,true,when,null,false,null,.92);
      sync();
    }
    function strike(beat,when) {
      lift(when);
      // Only a live gesture writes automation. Replaying the saved position
      // must never overwrite another beat or fight an ongoing drag.
      if(playing && drag?.recording) tune(spaceAmount,bend);
      else moveDot(beat.space,beat.cents);
      hold(beat,when);
      for(const drum of beat.drums) playLandscapeHit(drum,0,when);
    }
    function pick() {
      const beat=beats[selected];
      if(filled(beat)) enable();
      strike(beat,(audio?.currentTime ?? 0)+.015);
      render();
    }
    function pause() {
      if(!playing) return;
      cancelAnimationFrame(clock);
      lift();
      playing=false;
      space.tempo();
      cells.forEach(cell=>cell.classList.remove('current'));
      play.setAttribute('aria-pressed','false');
      $('span',play).textContent='Play loop';
      const beat=beats[selected];
      moveDot(beat.space,beat.cents);
      render();
    }
    function close() {
      if(!classical) silence();
      panel.hidden=true;
      showSettings(false);
      lead.hidden=false;
      dot.setAttribute('aria-expanded','false');
      keys.forEach(key=>key.classList.remove('in-beat'));
      if(!classical) moveDot(0,0);
    }
    function toggleMaker() {
      if(!panel.hidden) return close();
      // A playing record can be adjusted live without seeding a beat
      // with its notes or interrupting the performance.
      if(!classical) {
        if(!beats.some(filled)) beats[selected].keys=new Set(voices.keys());
        silence();
      }
      panel.hidden=false;
      lead.hidden=true;
      dot.setAttribute('aria-expanded','true');
      if(classical) {
        render();
        showSettings(true);
      } else pick();
    }
    function note(i) {
      const chord=beats[selected].keys;
      if(playing) {
        release(i,accents);
        chord.add(i);
      } else if(!chord.delete(i)) chord.add(i);
      hold();
      render();
    }
    function tune(horizontal,cents) {
      if(panel.hidden || !settings.hidden || classical) return;
      const beat=beats[selected];
      if(beat.space===horizontal && beat.cents===cents) return;
      beat.space=horizontal;
      beat.cents=cents;
      renderBeat(beat,selected);
    }
    const bpm=()=>Math.max(50,Math.min(200,tempo.valueAsNumber || 112));
    tempo.onchange=()=>{
      tempo.value=bpm();
      if(playing) space.tempo(bpm());
    };
    play.onclick=()=>{
      if(playing) return silence();
      silence();
      enable();
      playing=true;
      space.tempo(bpm());
      play.setAttribute('aria-pressed','true');
      $('span',play).textContent='Stop loop';
      render();
      let next=audio.currentTime+.025,index=0;
      function tick() {
        if(audio.currentTime+.03>=next) {
          const when=Math.max(next,audio.currentTime);
          // The visible playhead is also the destination for live edits.
          selected=index;
          cells.forEach((cell,i)=>{
            cell.classList.toggle('current',i===selected);
            cell.setAttribute('aria-pressed',String(i===selected));
          });
          clear.disabled=!filled(beats[selected]);
          strike(beats[selected],when);
          next=when+60/bpm();
          index=(index+1)%beats.length;
        }
        clock=requestAnimationFrame(tick);
      }
      tick();
    };
    clear.onclick=()=>{
      silence();
      beats[selected]=empty();
      pick();
    };
    $('.loop-close',panel).onclick=()=>{close();dot.focus({preventScroll:true});};
    scene.addEventListener('click',e=>{
      if(panel.hidden || !settings.hidden || classical || e.target.closest('button')) return;
      const box=scene.getBoundingClientRect();
      const point={u:(e.clientX-box.left)/box.width,v:(e.clientY-box.top)/box.height};
      const drums=beats[selected].drums;
      if(!playing) drums.length=0;
      if(!drums.some(d=>Math.hypot((d.u-point.u)*box.width,(d.v-point.v)*box.height)<6)) drums.push(point);
      render();
    });
    dot.setAttribute('aria-controls',panel.id);
    dot.setAttribute('aria-expanded','false');
    return {toggleMaker,note,tune,pause,close,hold,get open(){return !panel.hidden;},
      get settings(){return !settings.hidden;},get playing(){return playing;}};
  }
  function bind(dot) {
    const hint=dot.title;
    let discovered=false,hintTimer;
    function stopHint() {
      clearTimeout(hintTimer);
      hintTimer=null;
      dot.classList.remove('hinting');
    }
    function dismissHint() {
      stopHint();
      discovered=true;
    }
    // The initial wait and the pause between groups of three are both 2s.
    // Overlapping notes keep the current cycle running.
    updateDotHint=()=>{
      if(!voices.size || stopSong || $('.still')) return stopHint();
      if(discovered || hintTimer || dot.classList.contains('hinting')) return;
      hintTimer=setTimeout(()=>{
        hintTimer=null;
        if(!voices.size || $('.still') || document.hidden) return;
        dot.classList.add('hinting');
      },2000);
    };
    dot.addEventListener('animationend',e=>{
      if(e.animationName!=='piano-ripple') return;
      dot.classList.remove('hinting');
      updateDotHint();
    });
    dot.addEventListener('pointerdown',dismissHint);
    dot.addEventListener('click',dismissHint);
    let moved=false,x=0,y=0,animation;
    // Clip copies of the active glyphs to the disc and ring. Counters and spaces
    // between strokes stay orange, even if two letters cross the dot at once.
    const disc=document.createElement('span');
    disc.className='dot-disc';
    disc.setAttribute('aria-hidden','true');
    dot.append(disc);
    const glyphs=keys.map(key=>{
      const glyph=document.createElement('span');
      glyph.dataset.glyph=key.textContent;
      return glyph;
    });
    let contrastFrame;
    updateDotContrast=(dx=x,dy=y)=>{
      cancelAnimationFrame(contrastFrame);
      if(!dx && !dy) {
        if(disc.childElementCount) disc.replaceChildren();
        return;
      }
      const box=disc.getBoundingClientRect();
      // Measure before moving the dot, then project the new mask position.
      const left=box.left+dx-x,top=box.top+dy-y;
      let moving=false;
      const positions=keys.map(key=>{
        const active=key.ariaPressed==='true' || key.classList.contains('in-beat');
        const flash=key.classList.contains('playing') && key.getAnimations().some(a=>a.id==='note-flash');
        if(!active && !flash) return;
        const r=key.getBoundingClientRect();
        if(r.right+r.height*.1<left || r.left>left+2*box.width) return;
        if(flash) moving=true;
        return r;
      });
      positions.forEach((r,i)=>{
        const glyph=glyphs[i];
        if(!r) return glyph.remove();
        glyph.style.translate=`${r.left-left}px ${r.top-top}px`;
        if(!glyph.parentNode) disc.append(glyph);
      });
      if(moving) contrastFrame=requestAnimationFrame(()=>updateDotContrast());
    };
    // Apply resistance along the radius so diagonal pulls have the same reach.
    function offset(horizontal,cents) {
      const origin=dotCentre(dot).x-x;
      const limit=Math.max(0,Math.min(86,innerWidth*.22,origin-19,innerWidth-origin-19));
      const radius=Math.hypot(horizontal,cents/1200);
      const travel=limit*(1.45-.45*radius);
      return [horizontal*travel,-cents/1200*travel];
    }
    function place(dx,dy) {
      const wasVisible=x || y;
      if(wasVisible) updateDotContrast(dx,dy);
      x=dx;
      y=dy;
      dot.classList.toggle('bending',!!(x || y));
      dot.style.translate=`${x}px ${y}px`;
      dot.style.setProperty('--stretch',Math.hypot(x,y)/86);
      dot.style.setProperty('--angle',`${Math.atan2(-y,-x)}rad`);
      if(!wasVisible) updateDotContrast();
    }
    function adjust(horizontal,cents,record=true) {
      const scale=Math.max(1,Math.hypot(horizontal,cents/1200));
      const value=horizontal/scale;
      if(spaceAmount!==value) {
        spaceAmount=value;
        space?.apply(value);
        if(classical) guitar.space(value);
        caption.dataset.effect=value?`${value<0?'Reverb':'Delay'} ${Math.round(Math.abs(value)*100)}%`:'';
      }
      const pitch=Math.round(cents/scale);
      if(bend!==pitch) {
        bend=pitch;
        if(classical) guitar.bend(bend);
        instrument.bend(bend);
        for(const group of [voices,accents]) {
          for(const voice of group.values()) {
            if(!voice.part && !instrument.continuous) continue;
            for(const string of voice.strings) string.detune.setTargetAtTime(bend,audio.currentTime,.012);
          }
        }
        describe();
        if($('.still') && (voices.size || accents.size)) plot();
      }
      const shifted=!!(spaceAmount || bend);
      dot.title=classical?(maker?.open?'Close loop maker':'Instrument settings'):
        shifted?`${caption.dataset.effect || 'Pitch'} · ${bend}¢ · Tap to centre`:maker?.open?'Close loop maker':hint;
      dot.setAttribute('aria-label',dot.title);
      if(record) maker?.tune(spaceAmount,bend);
      if(record) place(...offset(spaceAmount,bend));
    }
    restoreDot=()=>{ if(!$('.still')) place(...offset(spaceAmount,bend)); };
    function moveDot(horizontal,cents,target=[horizontal,cents]) {
      adjust(horizontal,cents,false);
      if(!playerVisible && (stopSong || maker.playing)) return;
      if(!target) {
        if(!animation && !$('.still')) place(...offset(spaceAmount,bend));
        return;
      }
      cancelAnimationFrame(animation);
      animation=null;
      if($('.still')) {
        if(!stopSong && !maker?.playing) place(...offset(spaceAmount,bend));
        return;
      }
      // Interpolate the actual on-screen position, not the oscillator tuning.
      // A long jump and a small nudge both arrive after the same interval.
      const [tx,ty]=offset(...target);
      const sx=x,sy=y,start=performance.now();
      if(Math.hypot(tx-sx,ty-sy)<.1) return place(tx,ty);
      function glide(now) {
        const t=Math.max(0,Math.min(1,(now-start)/(1000*glideSeconds)));
        const ease=t*t*(3-2*t);
        place(sx+(tx-sx)*ease,sy+(ty-sy)*ease);
        animation=t<1?requestAnimationFrame(glide):null;
      }
      animation=requestAnimationFrame(glide);
    }
    maker=loopMaker(dot,moveDot);
    songPlayer(moveDot);
    function centre() {
      cancelAnimationFrame(animation);
      ignoreHoverUntil=performance.now()+300;
      const from=spaceAmount,cents=bend,start=performance.now();
      if($('.still') || maker.playing) return adjust(0,0);
      function tick(now) {
        const remaining=Math.max(0,1-(now-start)/260)**3;
        adjust(from*remaining,cents*remaining);
        if(remaining) animation=requestAnimationFrame(tick);
      }
      animation=requestAnimationFrame(tick);
    }
    function audition() {
      if(maker.playing) {
        drag.recording=true;
        return;
      }
      if(maker.open) return maker.hold();
      if(voices.size) return;
      if(accents.size===1) {
        sound(accents.keys().next().value,false,audio?.currentTime ?? 0,null,true);
        sync();
      } else burst(dot,true);
    }
    function finish() {
      ignoreHoverUntil=Math.max(ignoreHoverUntil,performance.now()+80);
      drag=null;
      if(accents.values().next().value?.bending) {
        clearAccents();
        sync();
      }
    }
    window.addEventListener('resize',()=>{
      if(spaceAmount || bend || x || y) place(...offset(spaceAmount,bend));
    });
    dot.onpointerdown=e=>{
      if(!e.isPrimary || e.button!==0) return;
      if(stopSong && !classical) silence();
      cancelAnimationFrame(animation);
      enable();
      moved=false;
      drag={id:e.pointerId,sx:e.clientX,sy:e.clientY,amount:spaceAmount,bend};
      dot.setPointerCapture(e.pointerId);
    };
    dot.onpointermove=e=>{
      if(drag?.id!==e.pointerId) return;
      const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;
      if(!moved) {
        if(Math.hypot(dx,dy)<6) return;
        moved=true;
        if(classical) {
          const gesture=drag;
          silence();
          drag=gesture;
        }
        audition();
      }
      // Shorten only the side facing a nearby screen edge. Each end is
      // reachable on a phone, and picking the dot up again resumes in place.
      function axis(start,delta,origin,size) {
        if(!delta) return start;
        const end=Math.sign(delta),remaining=Math.abs(end-start);
        const room=(delta>0?size-origin:origin)-6;
        const travel=Math.max(1,Math.min(260*remaining,room));
        return start+delta*remaining/travel;
      }
      adjust(axis(drag.amount,dx,drag.sx,innerWidth),-1200*axis(-drag.bend/1200,dy,drag.sy,innerHeight));
    };
    dot.onpointerup=e=>{
      if(drag?.id!==e.pointerId || moved || classical || !(spaceAmount || bend)) return;
      // Touch browsers can omit the click when the hit area is the dot's halo.
      moved=true;
      centre();
    };
    dot.onlostpointercapture=e=>{
      if(drag?.id===e.pointerId) finish();
    };
    dot.onkeydown=e=>{
      if(stopSong && (e.key==='Home' || e.key.startsWith('Arrow'))) silence();
      if(e.key==='Home') {
        dismissHint();
        e.preventDefault();
        centre();
        return;
      }
      if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) return;
      dismissHint();
      e.preventDefault();
      cancelAnimationFrame(animation);
      if(!drag) {
        enable();
        drag={keyboard:true};
        audition();
      }
      const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
      const dy=Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown');
      adjust(Math.round(spaceAmount*100+dx*(e.shiftKey?1:5))/100,bend+dy*(e.shiftKey?1:100));
    };
    dot.onkeyup=dot.onblur=()=>{if(drag?.keyboard) finish();};
    return e=>{
      if(e.detail && moved) return;
      if(classical && !e.shiftKey) return maker.toggleMaker();
      if(stopSong) silence();
      if(spaceAmount || bend) centre();
      else if(e.shiftKey) {
        if(maker.open) maker.close();
        burst(dot);
      }
      else maker.toggleMaker();
    };
  }
  function bumper(i) {
    enable();
    if(audio && i!==undefined) sound(i,false,audio.currentTime,null,false,null,.42);
  }
  return {bind,burst,bumper};
}

// The map stays intact beneath a removable layer of refracted glass.
function fracturedMap(map) {
  const glass=document.createElement('canvas'),ctx=glass.getContext('2d');
  glass.className='fracture';
  glass.setAttribute('aria-hidden','true');
  glass.width=map.width;glass.height=map.height;
  ctx.scale(2,2);ctx.translate(240,149);
  const rnd=randomSource(311),rays=[];
  for(let i=0;i<19;i++) {
    const angle=(i+rnd()*.6)*tau/19;
    const points=[[0,0]];
    for(const radius of [8,19,35,57,85,125,177,245,355]) {
      const a=angle+(rnd()-.5)*.19,r=radius*(.88+rnd()*.22);
      points.push([Math.cos(a)*r,Math.sin(a)*r]);
    }
    rays.push(points);
  }
  for(let i=0;i<rays.length;i++) {
    const ray=rays[i],next=rays[(i+1)%rays.length];
    ctx.save();
    ctx.beginPath();
    for(const [x,y] of [...ray,...next.slice().reverse()]) ctx.lineTo(x,y);
    ctx.clip();
    ctx.drawImage(map,-240+rnd()*12-6,-149+rnd()*10-5,480,338);
    const shine=ctx.createRadialGradient(0,0,0,0,0,190);
    shine.addColorStop(0,i%2?'#ffffff99':'#162b4077');
    shine.addColorStop(1,'#ffffff00');
    ctx.fillStyle=shine;ctx.fillRect(-240,-149,480,338);
    ctx.restore();
  }
  function crack(points,width) {
    path(ctx,points,'#102337cf',width);
    path(ctx,points.map(([x,y])=>[x+.9,y+.8]),'#ffffffed',width*.7);
  }
  for(let i=0;i<rays.length;i++) {
    const ray=rays[i],next=rays[(i+1)%rays.length];
    crack(ray,i%3===0?2.6:1.25);
    for(let j=1;j<=7;j++) {
      if(rnd()>1-j*.125) continue;
      const [x,y]=ray[j],[a,b]=next[j+(rnd()>.75?1:0)];
      crack([[x,y],[(x+a)*.46,(y+b)*.46],[a,b]],1);
    }
  }
  return glass;
}

function renderImpact(ctx,debris,x,y,time,size) {
  ctx.save();
  ctx.translate(x,y);
  if(time<.32) {
    const p=time/.32;
    ctx.globalAlpha=1-p;
    disc(ctx,0,0,size*(.4+p*.6),'#ffebbd88');
    ctx.beginPath();ctx.arc(0,0,size*(.2+p*1.1),0,tau);
    ctx.lineWidth=5-4*p;ctx.strokeStyle='#fff5cd';ctx.stroke();
  }
  debris.forEach(({angle,range,life},i)=>{
    const p=time/life;
    if(p>=1) return;
    const dx=Math.cos(angle),dy=Math.sin(angle);
    const r=range*(1-(1-p)**3);
    ctx.save();
    ctx.globalAlpha=1-p*p;
    ctx.translate(r*dx,r*dy+size*p*p*.77);
    if(i%3) {
      path(ctx,[[0,0],[dx*(1-p)*21,dy*(1-p)*21]],i%2?'#ff642e':'#fffed2',2.5);
    } else {
      ctx.rotate(angle+time*9);
      polygon(ctx,[[-5,-3],[9,1],[-3,5]],'#d8f4ff');
      path(ctx,[[-5,-3],[-3,5],[9,1]],'#39586a',1);
    }
    ctx.restore();
  });
  for(let i=0;i<9;i++) {
    const p=(time-i*.066)/1.1;
    if(p<0 || p>=1) continue;
    ctx.globalAlpha=.62*(1-p);
    disc(ctx,Math.sin(i*4+p*4)*size*.15,-size*p*.96,size*(.06+p*.22),i%2?'#f9f6ea':'#758595');
  }
  ctx.restore();
}

function soundDrive(duration,finish,point,inset,width) {
  const mix=motionAudio();
  if(!mix) return;
  const {audio,pan,air,knock,start,layer,filter,play}=mix;
  const launch=start+.42,hit=launch+duration;
  // Two slightly detuned banks. The fifth harmonic carries the ten-cylinder
  // firing note, with lower exhaust pulses still audible under the whine.
  const harmonics=new Float32Array([0,.31,.18,.12,.19,1,.13,.08,.06,.09,.39,.05,.04,.03,.02,.15]);
  const wave=audio.createPeriodicWave(new Float32Array(harmonics.length),harmonics);
  const throttle=audio.createGain(),exhaust=filter('lowpass',900,1);
  throttle.connect(exhaust).connect(pan);
  const banks=[-8,8].map(detune=>{
    const bank=audio.createOscillator();
    bank.setPeriodicWave(wave);
    bank.detune.value=detune;
    bank.connect(throttle);
    play(bank,start,hit+.06);
    return bank;
  });
  const tyres=layer(air,0,launch,1,true),road=layer(air,0,launch,.67,true);
  const scrub=filter('bandpass',1300,15);
  tyres.volume.connect(scrub).connect(pan);
  road.volume.connect(filter('lowpass',620,-2)).connect(pan);
  throttle.gain.setValueAtTime(0,start);
  throttle.gain.linearRampToValueAtTime(.027,start+.085);
  for(const bank of banks) {
    bank.frequency.setValueAtTime(67,start);
    bank.frequency.linearRampToValueAtTime(152,start+.23);
  }
  // Sample the same arc as the car. Its speed is the derivative of p^1.32;
  // heading changes load the tyres and briefly lift the throttle.
  for(let i=0;i<=120;i++) {
    const p=i/120,at=launch+duration*p,d=finish*p**1.32;
    const a=point(d-22),b=point(d),c=point(d+22);
    const turn=Math.atan2(c.y-b.y,c.x-b.x)-Math.atan2(b.y-a.y,b.x-a.x);
    const v=p**.32;
    const corner=i && i<120?Math.min(1,Math.abs(Math.sin(turn/2))*7)*v:0;
    const gear=p<.24?0:p<.56?1:2;
    const shift=Math.max(0,1-Math.min(Math.abs(p-.24),Math.abs(p-.56))/.022);
    const rpm=(105+v*245-gear*48-28*corner)*(1+.009*Math.sin(i*1.6));
    for(const bank of banks) bank.frequency.linearRampToValueAtTime(rpm,at);
    throttle.gain.linearRampToValueAtTime((.036+.029*v)*(1-.68*shift-.32*corner),at);
    exhaust.frequency.linearRampToValueAtTime(1000+v*3400-corner*1300,at);
    tyres.volume.gain.linearRampToValueAtTime(.24*corner,at);
    scrub.frequency.linearRampToValueAtTime(970+500*corner+75*Math.sin(i*.45),at);
    road.volume.gain.linearRampToValueAtTime(.12*v*v,at);
    pan.pan.linearRampToValueAtTime((b.x+inset)/width*1.5-.75,at);
  }
  throttle.gain.linearRampToValueAtTime(0,hit+.035);
  tyres.source.stop(hit+.03);
  // The shell crunches first; small, brighter fragments fall away as the
  // wheels freewheel down the margin with the same ease-out as the sprite.
  layer(knock,.32,hit,.66).volume.connect(pan);
  layer(knock,.16,hit+.045,1.24).volume.connect(pan);
  const crack=layer(air,0,hit,1.35);
  crack.volume.connect(filter('highpass',1450,-2)).connect(pan);
  crack.volume.gain.setValueAtTime(0,hit);
  crack.volume.gain.linearRampToValueAtTime(.14,hit+.003);
  crack.volume.gain.exponentialRampToValueAtTime(.0001,hit+.29);
  const random=randomSource(108);
  for(let i=0;i<12;i++) {
    const at=hit+.01+random()**2*.58;
    const shard=layer(knock,.07*(1-(at-hit)),at,1.6+random()*2.2);
    shard.volume.connect(filter('highpass',1650,1)).connect(pan);
  }
  road.volume.gain.linearRampToValueAtTime(0,hit+.075);
  road.volume.gain.setValueAtTime(0,hit+.48);
  road.volume.gain.linearRampToValueAtTime(.063,hit+.64);
  road.volume.gain.linearRampToValueAtTime(0,hit+4.68);
  road.source.playbackRate.setValueAtTime(.67,hit+.48);
  road.source.playbackRate.linearRampToValueAtTime(.18,hit+4.68);
  road.source.stop(hit+4.69);
  return mix.stop;
}

function projectDrive() {
  const work=$('#work'),map=$('#streets'),art=map.parentElement;
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  canvas.className='project-run';
  canvas.setAttribute('aria-hidden','true');
  const clamp=n=>Math.max(0,Math.min(1,n));
  const racer=document.createElement('button');
  racer.className='runaway';
  racer.setAttribute('aria-label','Return the race car and repair the map');
  racer.onclick=stop;
  let frame,glass,shake,follow,stopSound;
  function quiet() {
    stopSound?.();
    stopSound=null;
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden) quiet();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape') quiet();});
  function stop() {
    quiet();
    cancelAnimationFrame(frame);
    shake?.cancel();
    work.classList.remove('launched','crashed');
    racer.remove();
    racer.classList.remove('parked');
    racer.removeAttribute('style');
    canvas.remove();glass?.remove();
  }
  function park() {
    quiet();
    canvas.remove();
    work.classList.replace('launched','crashed');
    racer.removeAttribute('style');
    racer.classList.add('parked');
  }
  for(const event of ['wheel','pointerdown','keydown']) {
    window.addEventListener(event,()=>{follow=false;},{passive:true});
  }
  // Layout coordinates ignore the transient hover tilt and scroll reveal.
  function position(el) {
    let x=0,y=0;
    for(let node=el;node && node!==work;node=node.offsetParent) {
      x+=node.offsetLeft;y+=node.offsetTop;
    }
    return {x,y,w:el.offsetWidth,h:el.offsetHeight};
  }
  return button=>{
    if(racer.isConnected) return stop();
    stop();
    work.classList.add('launched');
    const dot=position(button),track=position($('#circuit')),target=position(map);
    const sx=dot.x+dot.w*.63,sy=dot.y+dot.h*.77;
    const mx=target.x+target.w/2,my=target.y+target.h*149/338;
    const width=document.documentElement.clientWidth,height=Math.ceil(my+target.h*.6+80);
    const scale=Math.min(devicePixelRatio,2,Math.sqrt(1500000/(width*height)));
    const inset=work.offsetLeft;
    canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
    Object.assign(canvas.style,{width:`${width}px`,height:`${height}px`,left:`${-inset}px`});
    ctx.setTransform(scale,0,0,scale,inset*scale,0);
    work.append(canvas);
    glass=fracturedMap(map);
    const still=!!$('.still');
    const stacked=target.y>track.y+track.h*.5;
    const size=Math.min(112,track.w*.27);
    const sprite=document.createElement('canvas');
    sprite.width=320;sprite.height=150;
    const paint=bitmap(sprite);
    paint.translate(160,75);
    formulaCar(paint,'#ff5722','#fff3cf');
    racer.replaceChildren(sprite);
    racer.style.left=racer.style.top='0';
    work.append(racer);
    const {x,y,w,h}=track;
    // Hook left from the heading, take a hairpin around the racing cover,
    // then either sprint across the gutter or drift down the stacked cards.
    const curves=[
      [sx-34,sy+60,x+w*.07,y-62,x+w*.08,y+h*.32],
      [x+w*.09,y+h*.64+62,x+w*.51,y+h*.93,x+w*.79,y+h*.65]
    ];
    if(stacked) curves.push(
      [x+w*1.07,y+h*.37,x+w*.94,y+h*.95,x+w*.94,y+h*1.13],
      [x+w*.94,y+h*1.31,x+w*1.03,my-h*.39,mx,my]
    );
    else curves.push([x+w*1.06,y+h*.38,mx-w*.34,my-h*.1,mx,my]);
    const route=drivingRoute(sx,sy,curves);
    const length=route.length;
    const finish=length-size*.49;
    // Sample once; the two tyre trails reuse the same arc-length table.
    const steps=Math.ceil(length/3);
    const samples=route.sample(steps,true);
    function point(d) {
      const t=clamp(d/length)*steps,i=Math.min(steps-1,Math.floor(t));
      const a=samples[i],b=samples[i+1];
      return {x:a.x+(b.x-a.x)*(t-i),y:a.y+(b.y-a.y)*(t-i)};
    }
    const scrollStart=window.scrollY;
    const scrollDistance=Math.max(0,work.getBoundingClientRect().top+my+Math.min(innerHeight*.33,target.h*.6+36)-innerHeight);
    follow=!still;
    if(still && scrollDistance>0) map.scrollIntoView({behavior:'instant',block:'center'});
    const debris=Array.from({length:54},(_,i)=>({
      angle:i*tau/54,range:size*(.45+Math.random()*1.42),life:.36+Math.random()*.56
    }));
    const duration=stacked?2.45:2.05;
    stopSound=soundDrive(duration,finish,point,inset,width);
    const start=performance.now();
    function run(now) {
      if(document.documentElement.clientWidth!==width) {
        if(!glass.isConnected) map.after(glass);
        glass.style.clipPath='';
        return park();
      }
      const time=$('.still') ? duration+6 : Math.max(0,(now-start)/1000);
      const progress=clamp((time-.42)/duration),impact=time-.42-duration;
      if(follow && scrollDistance>0 && progress<1) {
        const p=clamp(time/(.42+duration*.88));
        window.scrollTo({top:scrollStart+scrollDistance*p*p*(3-2*p),behavior:'instant'});
      }
      const distance=finish*progress**1.32;
      const car=point(distance),ahead=point(distance+4);
      const angle=Math.atan2(ahead.y-car.y,ahead.x-car.x);
      const u=clamp(impact/.55),bounce=1-(1-u)**3;
      const retreat=size*.24*bounce;
      const cx=car.x-Math.cos(angle)*retreat,cy=car.y-Math.sin(angle)*retreat;
      // Once the last smoke puff fades, only the car is still moving.
      // Retire the full-page effects surface for the rest of the coast.
      const smokeEnd=8*.066+1.1;
      if(impact<smokeEnd) ctx.clearRect(-inset,0,width,height);
      else if(canvas.isConnected) canvas.remove();
      if(impact>=0) {
        if(!glass.isConnected) {
          map.after(glass);
          if(!still) shake=art.animate([
            {translate:'0 0'},{translate:'8px -4px',rotate:'1.4deg'},
            {translate:'-6px 3px',rotate:'-1deg'},{translate:'4px 1px'},
            {translate:'-2px -1px'},{translate:'0 0'}
          ],{duration:335});
        }
        const spread=clamp(impact/.24)**.48;
        glass.style.clipPath=`circle(${spread*85}% at 50% ${149/338*100}%)`;
        if(impact<smokeEnd) renderImpact(ctx,debris,mx,my,impact,size);
      }
      if(distance>0 && impact<.44) {
        ctx.save();
        ctx.globalAlpha=1-clamp(impact/.44);
        ctx.lineCap='round';
        for(const side of [-1,1]) {
          const marks=[];
          for(let i=0;i<=30;i++) {
            const d=distance-size*(.34+i*.075);
            if(d<=0) break;
            const a=point(d),b=point(d+2),turn=Math.atan2(b.y-a.y,b.x-a.x);
            marks.push([a.x-Math.sin(turn)*side*size*.16,a.y+Math.cos(turn)*side*size*.16]);
          }
          if(marks.length>1) {
            path(ctx,marks,'#17253666',size*.045);
            path(ctx,marks.slice(0,15),'#ff6a24',size*.028);
            path(ctx,marks.slice(0,8),'#ffedb0',size*.019);
          }
        }
        ctx.restore();
      }
      const unfold=clamp(time/.38),roll=clamp((impact-.48)/4.2);
      if(roll===1) return park();
      // Coast along the incoming tangent before steering into the empty
      // margin above Experience. The camera stays at the impact site.
      const p=1-(1-roll)**2,q=1-p,side=stacked?-1:1;
      const endX=work.clientWidth*(stacked ? .16 : .89),endY=work.offsetHeight+19;
      const ax=cx+Math.cos(angle)*size,ay=cy+Math.sin(angle)*size;
      const bx=endX-side*55,by=endY-7;
      const curve=(a,b,c,d)=>q**3*a+3*q*q*p*b+3*q*p*p*c+p**3*d;
      const tangent=(a,b,c,d)=>q*q*(b-a)+2*p*q*(c-b)+p*p*(d-c);
      const heading=Math.atan2(tangent(cy,ay,by,endY),tangent(cx,ax,bx,endX));
      racer.style.translate=`calc(${curve(cx,ax,bx,endX)}px - 50%) calc(${curve(cy,ay,by,endY)}px - 50%)`;
      racer.style.rotate=`${heading+(1-unfold)*Math.PI+.32*Math.sin(u*Math.PI)}rad`;
      racer.style.scale=1-(1-unfold)**3;
      if(unfold<1) disc(ctx,cx,cy,5+9*Math.sin(Math.PI*unfold),'#ff5722');
      frame=requestAnimationFrame(run);
    }
    run(start);
  };
}

function ropeSound(x) {
  const mix=motionAudio();
  if(!mix) return;
  const {pan,start,layer,filter}=mix;
  pan.pan.value=(x/innerWidth-.5)*.8;
  // Coarse braid passing through a metal descender. Change the playback
  // rate with rope travel, but leave the hardware's resonances fixed.
  let fibre=0;
  const rope=soundTexture('rope',1.6,(t,n)=>{
    fibre+=.34*(n-fibre);
    const weave=tau*92*t+.82*Math.sin(tau*8*t)+.46*Math.sin(tau*23*t);
    return fibre*(.65+.25*Math.cos(weave)+.1*Math.cos(2*weave));
  });
  const slide=layer(rope,0,start,1,true);
  slide.volume.connect(filter('bandpass',1220,.85)).connect(pan);
  slide.volume.connect(filter('bandpass',3220,3.5)).connect(pan);
  return {slide,start,stop:mix.stop};
}

function soundRappel(descent,stops,x) {
  if(descent.length<2) return;
  const sound=ropeSound(x);
  if(!sound) return;
  const {slide,start}=sound;
  for(let i=1;i<descent.length;i++) {
    const from=descent[i-1]+.35,duration=descent[i]-from;
    const speed=(stops[i]-stops[i-1])/duration;
    for(let j=0;j<=16;j++) {
      const u=j/16,at=start+from+duration*u;
      // Derivative of the eased vertical position in descend().
      const v=Math.min(1,6*u*(1-u)*speed/430);
      slide.source.playbackRate.linearRampToValueAtTime(.36+v*1.28,at);
      slide.volume.gain.linearRampToValueAtTime(.105*v*(1+.17*Math.sin(13*u+i)),at);
    }
  }
  slide.source.stop(start+descent.at(-1)+.01);
  return sound.stop;
}

function soundClip(x) {
  const mix=motionAudio();
  if(!mix) return;
  const {pan,knock,start,layer,filter}=mix;
  pan.pan.value=(x/innerWidth-.5)*.8;
  const buckle=filter('highpass',1300,1);
  buckle.connect(pan);
  layer(knock,.096,start,2.08).volume.connect(buckle);
  layer(knock,.042,start+.042,2.65).volume.connect(buckle);
  return mix.stop;
}

function ascent() {
  const section=$('#experience'),timeline=$('.timeline',section);
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  canvas.className='ascent';
  canvas.setAttribute('aria-hidden','true');
  const navy='#122638',orange='#ff5d27',gold='#ffc15b',paper='#fff1d0';
  const clamp=v=>Math.min(1,Math.max(0,v));
  const ease=v=>{const u=clamp(v);return u*u*(3-2*u);};
  const mix=(a,b,u)=>a+(b-a)*u;

  const skin='#f5b67e',shirt='#338c89',hair='#52352b';
  function limb(points,ink,width) {
    path(ctx,points,navy,width+2);
    path(ctx,points,ink,width);
  }
  // Both poses use the same two-link limbs, solved from the hands and boots.
  function joint([x,y],[a,b],length,side) {
    const dx=a-x,dy=b-y,d=Math.max(.1,Math.hypot(dx,dy));
    const bend=side*Math.sqrt(Math.max(0,length*length-d*d/4))/d;
    return [x+dx/2-dy*bend,y+dy/2+dx*bend];
  }
  function rappel(kick,brace,extension,grip) {
    for(const side of [-1,1]) {
      // The hips move first: the soles stay on the wall until the legs
      // straighten. Bring the feet forward again before the next landing.
      const boot=6-4*brace+13*extension+side*1.5*kick;
      const sole=14-side*3-extension*(7+side*2)-3*brace;
      const ankle=[boot,sole],knee=joint([0,0],ankle,side<0?11:12,-1);
      limb([[0,0],knee,ankle],side<0?'#496072':'#30475b',4.5);
      limb([[boot-1,sole],[boot+3,sole-2]],gold,3);
      path(ctx,[[boot-2,sole+2],[boot+4,sole-1],[boot+4,sole-3]],navy,1.6);
    }
    const hand=[grip,-15+kick*3],shoulder=[-5,-12];
    limb([shoulder,joint(shoulder,hand,12,1),hand],skin,3.5);
    disc(ctx,...hand,2.6,skin);
    limb([[-8,-18],[-6,-12]],skin,4);
    limb([[-7,-12],[-1,-2]],shirt,10);
    path(ctx,[[-10,-14],[-1,-8],[2,-3]],paper,1.5);
    harness(kick);
    const root=[-10,-11],brake=[-9,-1],elbow=joint(root,brake,11,1);
    limb([root,elbow,brake],skin,3.5);
    limb([root,[mix(root[0],elbow[0],.48),mix(root[1],elbow[1],.48)]],shirt,5);
    disc(ctx,...brake,2.6,skin);
    ctx.translate(-8,-23+kick);
    ctx.rotate(.1+kick*.22);
    helmet();
  }
  // Hand and shoe positions are relative to the rope, not the moving hips.
  function climber(contacts,lean,push) {
    const hip=[lean,0],shoulder=[lean+2,-13];
    for(const [i,{foot}] of contacts.entries()) {
      const [x,y]=foot,ankle=[x-3,y-2];
      const knee=joint(hip,ankle,i?11:12,-1);
      limb([hip,knee,ankle],i?'#496072':'#30475b',4.5);
      limb([ankle,[x+1,y-1]],gold,3);
      path(ctx,[[x-4,y],[x+2,y],[x+2,y-1]],navy,1.6);
    }
    function arm({hand,release=0,flick=0},near) {
      const root=[shoulder[0]+(near?-2:2),shoulder[1]];
      const length=near?11:12;
      const elbow=joint(root,hand,length,hand[0]<root[0]?-1:1);
      if(release) {
        // Rotate both segments from the planted pose. Solving backwards
        // from a swinging wrist can flip the elbow as it passes the shoulder.
        const upper=Math.atan2(elbow[1]-root[1],elbow[0]-root[0]);
        const lower=Math.atan2(hand[1]-elbow[1],hand[0]-elbow[0]);
        const hang=Math.PI/2+(near?.17:-.07);
        const a=mix(upper,hang+.06+.03*flick,release);
        const b=mix(lower,hang-.08+.12*flick,release);
        const reach=mix(Math.hypot(elbow[0]-root[0],elbow[1]-root[1]),length,release);
        elbow[0]=root[0]+reach*Math.cos(a);
        elbow[1]=root[1]+reach*Math.sin(a);
        hand=[elbow[0]+reach*Math.cos(b),elbow[1]+reach*Math.sin(b)];
      }
      limb([root,elbow,hand],skin,3.5);
      limb([root,[mix(root[0],elbow[0],.48),mix(root[1],elbow[1],.48)]],shirt,5);
      disc(ctx,...hand,2.6,skin);
    }
    arm(contacts[0],false);
    ctx.translate(lean,0);
    limb([[2,-19],[2,-12]],skin,4);
    limb([[2,-12],[0,-2]],shirt,10);
    path(ctx,[[-2,-14],[3,-8],[4,-3]],paper,1.5);
    harness(push);
    ctx.translate(-lean,0);
    arm(contacts[1],true);
    ctx.translate(lean,-24);
    ctx.rotate(-.34+push*.09);
    helmet();
  }
  function harness(push) {
    // Waist belt, leg loop and a small rack of swinging carabiners.
    limb([[-6,1],[4,-4]],navy,3);
    path(ctx,[[2,5],[6,1]],orange,2);
    disc(ctx,4,-3,2.2,gold);
    for(let i=0;i<3;i++) {
      ctx.save();
      ctx.translate(-7+i*3,1-i*.8);ctx.rotate(.12+push*.4+i*.14);
      ctx.beginPath();ctx.roundRect(-1.6,0,3.2,6+i,1.6);
      ctx.lineWidth=2.6;ctx.strokeStyle=navy;ctx.stroke();
      ctx.lineWidth=1.3;ctx.strokeStyle=[gold,paper,orange][i];ctx.stroke();
      ctx.restore();
    }
  }
  function helmet(turn=0,blink=false) {
    // Rotate the features inside a constant-size shell. The far eye and
    // strap come into view as the nose passes inside the cheek.
    const profile=1-turn;
    disc(ctx,-profile,0,8,navy);
    disc(ctx,-2*profile,1,6.8,hair);
    disc(ctx,-6,4,2.8*profile,hair);
    if(turn>.45) disc(ctx,7.4,2,2*turn,skin);
    ctx.beginPath();
    ctx.moveTo(-3-4*turn,-3);ctx.lineTo(6+turn,-3);ctx.lineTo(6.5+.5*turn,1);
    ctx.lineTo(8.5-1.5*turn,3);ctx.lineTo(6.5,3.6);
    ctx.quadraticCurveTo(6,9,-profile,7.5);
    ctx.quadraticCurveTo(-3-3*turn,6,-4-3*turn,3);ctx.closePath();
    ctx.lineWidth=1.3;ctx.strokeStyle=navy;ctx.stroke();ctx.fillStyle=skin;ctx.fill();
    path(ctx,[[-4-3*turn,-1],[-2-4.5*turn,4],[1-3*turn,7]],navy,1.3);
    disc(ctx,-3-4.4*turn,2,2,skin);
    if(turn>.5) path(ctx,[[7,0],[6.5,4],[6-4*turn,7]],navy,1.3);
    for(const side of [-1,1]) {
      const eye=side===1?5.3-2.3*turn:4-7*turn;
      const visible=side===1?1:ease((turn-.24)/.35);
      if(blink) path(ctx,[[eye-1,1],[eye+1,1]],navy,1);
      else disc(ctx,eye,1,visible,navy);
    }
    path(ctx,[[3-5.4*turn,4.5],[4*profile,5.2],[5.5-3.1*turn,4.5]],hair,1);
    ctx.beginPath();
    ctx.moveTo(-9,1-2.5*turn);ctx.bezierCurveTo(-11,-12,6+3*turn,-13,8+turn,-3);
    ctx.lineTo(9,-1.5);ctx.lineTo(-3,-1-.5*turn);ctx.lineTo(-7,1-2.5*turn);ctx.closePath();
    ctx.lineWidth=1.5;ctx.strokeStyle=navy;ctx.stroke();ctx.fillStyle=orange;ctx.fill();
    path(ctx,[[-6,-5],[-3,-7],[0,-7.5]],gold,1.4);
    for(const x of [-4,turn*3]) path(ctx,[[x,-3.5],[x+1,-5]],navy,1.4);
  }

  function drawRope(points) {
    path(ctx,points,orange,2.8);
    ctx.setLineDash([2,6]);path(ctx,points,gold,1.3);ctx.setLineDash([]);
  }
  const snapTime=.73;
  // The upper carabiner stays on the bolt. The sling pivots as the
  // climber draws the rope through the bent gate of the lower carabiner.
  function quickdraw(x,y,scale,age) {
    const open=ease((age-.38)/.17)-ease((age-.65)/.08);
    const snap=clamp((age-snapTime)/.33);
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
    ctx.translate(0,-19);
    disc(ctx,0,-3,3.4,navy);disc(ctx,0,-3,1.7,paper);
    limb([[-3,-3],[-1,-5],[3,-4],[3,3],[1,5],[-2,4],[-3,-3]],'#8ba4b4',1.8);
    path(ctx,[[3,-3],[3,2]],paper,1.2);
    ctx.rotate(.12*open-.1*Math.sin(snap*tau)*(1-snap));
    limb([[0,4],[0,15]],orange,3.2);
    for(const v of [6,8,11,13]) path(ctx,[[-1,v],[1,v]],gold,.8);
    ctx.translate(0,19);
    limb([[-4,-3],[-2,-5],[2,-5],[4,3],[2,6],[-3,5],[-4,3]],age>=snapTime?gold:paper,2);
    limb([[-4,3],[-3+3*open,0],[-4+5*open,-3+2*open]],'#abbfc6',1.5);
    if(snap>0 && snap<1) {
      ctx.globalAlpha*=1-snap;
      for(let i=-2;i<=2;i++) {
        const a=i*.55,dx=-Math.cos(a),dy=Math.sin(a),r=8+4*snap;
        path(ctx,[[dx*r,dy*r],[dx*(r+4),dy*(r+4)]],i%2?gold:orange,2);
      }
    }
    ctx.restore();
  }
  const walkEnd=2.4,sitEnd=4.15;
  // Local origin is the centre of the dash, both during the turn and
  // after the canvas moves into the text. Only joints move, never scale.
  function sitDown(age,stride,rest=0) {
    const pivot=ease((age-.08)/.54),look=ease(age/.43);
    const squat=ease((age-.49)/.68),release=ease((age-.84)/.59);
    const weight=Math.sin(Math.PI*pivot),bend=Math.sin(Math.PI*squat);
    const settle=Math.sin(Math.PI*ease((age-1.12)/.38));
    const hipX=-2.2*weight-2.6*bend;
    const hipY=mix(-21,-4,squat)+1.2*settle;
    const pitch=.16*weight+.28*bend-.09*settle;
    const sx=hipX+13*Math.sin(pitch),sy=hipY-13*Math.cos(pitch);
    for(const side of [-1,1]) {
      // Step the trailing boot round first, then pivot on the other sole.
      const plant=ease((age-(side>0 ? .11 : .34))/.31);
      const swing=side*Math.sin(rest*2.25);
      const free=ease((age-(side>0 ? .85 : 1.01))/.57);
      const foot=[mix(-side*stride,side*4.3,plant)+free*1.7*swing,
        mix(-3*Math.sin(plant*Math.PI),hipY+18+1.6*swing,free)];
      const knee=[mix(2-side*stride*.5,side*4,pivot)+bend*(4+side*2),
        hipY+10-6*bend-2*Math.sin(plant*Math.PI)-release];
      limb([[hipX+side*2*pivot,hipY],knee,foot],side>0?'#496072':'#30475b',4.5);
      const toe=mix(4,side*3.4,plant);
      limb([foot,[foot[0]+toe,foot[1]-1]],gold,3);
      path(ctx,[[foot[0]-toe*.25,foot[1]+1],[foot[0]+toe*1.25,foot[1]]],navy,1.5);
    }
    function arm(side) {
      const reach=ease((age-(side<0 ? .42 : .56))/.55);
      const root=[sx+side*4*pivot,sy];
      const hand=[mix(side*7+2,side*10,reach),
        mix(hipY+1,-2,reach)-4*Math.sin(reach*Math.PI)];
      const elbow=[mix((hand[0]+sx)/2-4,sx+side*(8+2*bend),pivot),
        mix((hand[1]+sy)/2+2,sy+6,pivot)];
      limb([root,elbow,hand],skin,3.5);
      limb([root,[mix(root[0],elbow[0],.6),mix(root[1],elbow[1],.6)]],shirt,5);
      disc(ctx,...hand,2.4,skin);
    }
    arm(-1);
    ctx.save();ctx.translate(hipX,hipY);ctx.rotate(pitch);
    limb([[0,-18],[0,-12]],skin,4);
    limb([[0,-12],[0,-2]],shirt,10+pivot);
    path(ctx,[[-4,-14],[3,-7],[4,-3]],paper,1.5);
    harness(weight-bend+settle*.45);
    ctx.restore();
    arm(1);
    ctx.save();ctx.translate(sx+2*(1-look),sy-10);
    ctx.rotate(.2*weight-.16*bend+.045*Math.sin(rest*1.3));
    helmet(look,(age>.48 && age<.57) || rest%4.7>4.55);
    ctx.restore();
  }
  // The top of the date is the floor. Keep the leading palm planted on
  // its first letter until the knee is over the lip, then stand and walk.
  function topOut(time,x,y,scale,date,dash,leaving=false) {
    const rail=dash.top+dash.height*.5;
    const floor=mix(date.top+date.height*.22,rail,ease((time-1.92)/.48));
    const edge=date.left+3,seat=dash.left+dash.width/2;
    const pull=ease(time/.62),stand=ease((time-.56)/.52);
    const walk=clamp((time-1.08)/1.32);
    const steps=Math.max(2,Math.round((seat-edge)/(32*scale)));
    const phase=walk*steps*tau;
    const stride=(seat-edge-6*scale)/(steps*4*scale);
    if(time>=walkEnd) {
      const age=time-walkEnd;
      placeTarget(seat,mix(floor-29*scale,rail-12*scale,ease((age-.49)/.68)));
      ctx.save();ctx.translate(seat,rail);ctx.scale(leaving?-scale:scale,scale);
      sitDown(age,stride);
      ctx.restore();
      return;
    }
    const hipX=mix(mix(x-7*scale,edge,pull),edge+6*scale,stand)+(seat-edge-6*scale)*walk;
    const height=mix(mix((floor-y)/scale-20,7,pull),21,stand)+1.3*Math.sin(phase)**2;
    placeTarget(hipX,floor-(height+8)*scale);
    const pitch=.83*Math.sin(pull*Math.PI/2)*(1-stand);
    ctx.save();ctx.translate(hipX,floor-height*scale);ctx.scale(scale,scale);
    if(leaving && time>1.05) ctx.scale(-1,1);
    const lip=(edge-hipX)/scale;
    const shoulder=[13*Math.sin(pitch),-13*Math.cos(pitch)];
    for(const side of [-1,1]) {
      const lead=side===1;
      const cycle=phase+(lead?0:Math.PI);
      const swing=Math.sin(cycle),lift=Math.max(0,swing);
      const stepX=-stride*Math.cos(cycle);
      const knee=[mix(mix(8,lead?lip+6:0,pull),stepX*.5+2+lift*5,stand),
        mix(mix(4,lead?height-2:10,pull),10-lift*4,stand)];
      const foot=[mix(mix(11,lead?lip+3:-6,pull),stepX,stand),
        mix(mix(lead?10:22,lead?height:height+12,pull),height-lift*6,stand)];
      limb([[0,0],knee,foot],lead?'#496072':'#30475b',4.5);
      limb([foot,[foot[0]+4,foot[1]-1]],gold,3);
      path(ctx,[[foot[0]-1,foot[1]+1],[foot[0]+5,foot[1]]],navy,1.5);
    }
    function arm(side) {
      const reach=ease(time/.46);
      const px=mix(8,lip+(side===1?1:6),reach);
      const py=mix(-20,height,reach);
      const swing=side*Math.cos(phase)*7;
      const hand=[mix(px,swing+2,stand),mix(py,1,stand)];
      const elbow=[(hand[0]+shoulder[0])/2-4,(hand[1]+shoulder[1])/2+2];
      limb([shoulder,elbow,hand],skin,3.5);
      limb([shoulder,[mix(shoulder[0],elbow[0],.6),mix(shoulder[1],elbow[1],.6)]],shirt,5);
      disc(ctx,...hand,2.4,skin);
    }
    arm(-1);
    ctx.save();ctx.rotate(pitch);
    limb([[0,-18],[0,-12]],skin,4);
    limb([[0,-12],[0,-2]],shirt,10);
    path(ctx,[[-4,-14],[3,-7],[4,-3]],paper,1.5);
    harness(Math.sin(phase)*.5);
    ctx.restore();
    arm(1);
    ctx.translate(shoulder[0]+2,shoulder[1]-10);
    ctx.rotate(-.25*(1-pull)+.22*pitch);
    helmet();
    ctx.restore();
  }
  // At rest the canvas lives on the dash itself. Its hit target and artwork
  // then follow the text through scrolling, font changes and reflow.
  const dash=$('.summit',timeline),seat=document.createElement('button');
  seat.type='button';
  seat.setAttribute('aria-label','Dismiss the climber');
  seat.onclick=stop;
  function placeTarget(x,y) {
    seat.style.transform=`translate(${x}px,${y}px)`;
  }
  let frame,active,seatedAt;
  function sit(now) {
    const still=!!$('.still');
    const t=still?0:(now-seatedAt)/1000;
    ctx.clearRect(-20,-40,40,60);
    sitDown(sitEnd-walkEnd,0,t);
    if(!still) frame=requestAnimationFrame(sit);
  }
  const visibility=new IntersectionObserver(([entry])=>{
    if(!dash.contains(seat)) return;
    cancelAnimationFrame(frame);
    if(entry.isIntersecting) sit(performance.now());
  });
  function settle() {
    stop();
    seat.hidden=false;
    canvas.removeAttribute('style');
    canvas.classList.remove('ascent');
    canvas.width=160;canvas.height=240;
    ctx.setTransform(4,0,0,4,80,160);
    ctx.lineCap='round';ctx.lineJoin='round';
    seat.append(canvas);dash.append(seat);
    seatedAt=performance.now();
    sit(seatedAt);
    visibility.observe(seat);
  }
  let takeOver,stopRope,stopClip,detach,reflow;
  function stop() {
    detach?.();
    detach=null;
    stopRope?.();
    stopClip?.();
    stopRope=stopClip=null;
    takeOver=reflow=null;
    cancelAnimationFrame(frame);
    visibility.disconnect();
    seat.remove();
    seat.removeAttribute('style');
    seat.classList.remove('wall-climber');
    canvas.remove();
    section.classList.remove('climbing');
    active?.classList.remove('belay');
    active=null;
  }
  function highlight(row) {
    if(active===row) return;
    active?.classList.remove('belay');
    active=row;
    row.classList.add('belay');
  }
  function interrupt() { takeOver?.(); }
  document.addEventListener('visibilitychange',interrupt);
  $('#milestones').addEventListener('change',()=>reflow?.());
  for(const event of ['wheel','pointerdown','keydown']) {
    window.addEventListener(event,interrupt,{passive:true});
  }
  // iOS Safari commits programmatic scrolls asynchronously, so reading the
  // camera position back can trail the frame that requested it. Keep the
  // drift check for pointer devices, where a scrollbar drag is otherwise
  // invisible to us. Touch input hands off through pointerdown.
  const touchOnly=matchMedia('(hover: none) and (pointer: coarse)');
  return function animate(button,resume=null) {
    stop();
    const still=!!$('.still'),rows=all('article:not([hidden])',timeline);
    const width=document.documentElement.clientWidth,header=$('header').offsetHeight;
    const dot=button.getBoundingClientRect(),line=timeline.getBoundingClientRect();
    const startScroll=scrollY,sx=dot.left+dot.width*.63,sy=dot.top+dot.height*.77;
    const x=line.left+.5,stacked=sx>x;
    const scale=Number(getComputedStyle(section).getPropertyValue('--climber-scale'));
    // Use layout offsets so the entrance animation can't move a rope anchor.
    const pin=$('.beacon',timeline);
    const offset=parseFloat(getComputedStyle(pin).top)+pin.offsetHeight/2;
    const date=$('small',rows[0]);
    const stops=rows.map(row=>line.top+startScroll+row.offsetTop-rows[0].offsetTop+offset);
    const last=stops.length-1;
    const swing=stacked?Math.min(82,x+42):Math.min(84,Math.max(35,x-sx-42));
    const maxSwing=5*swing;
    const left=Math.max(0,Math.floor(Math.min(x-maxSwing-35*scale,sx-18)));
    const w=Math.ceil(Math.max(date.getBoundingClientRect().right+20,sx+18)-left),h=Math.max(innerHeight,screen.height);
    const dpr=Math.min(2,devicePixelRatio);
    function mount() {
      canvas.className='ascent';
      canvas.width=Math.ceil(w*dpr);canvas.height=Math.ceil(h*dpr);
      Object.assign(canvas.style,{left:`${left}px`,width:`${w}px`,height:`${h}px`});
      ctx.setTransform(dpr,0,0,dpr,-left*dpr,0);
      ctx.lineCap='round';ctx.lineJoin='round';
      seat.className='wall-climber';
      seat.hidden=false;
      section.append(canvas,seat);
      if(!still) section.classList.add('climbing');
    }

    // Build one alternating sequence of holds from Elanco to the Met Office.
    // The closest hold to each date doubles as a rest and clipping point.
    const distance=stops[last]-stops[0];
    const count=Math.max(1,Math.round(distance/(13*scale)));
    const stride=distance/count/scale;
    const stations=stops.map(y=>Math.round((stops[last]-y)/(stride*scale)));
    const focus=header+(innerHeight-header)*.49;
    // Leave room for the standing helmet and a slow scroll across the ledge.
    const clearance=62*scale+Math.min(110,innerHeight*.14);
    const summit=Math.max(0,line.top+startScroll-header-Math.max(header,clearance));
    const base=Math.max(summit,stops[last]-focus);
    // Express the caps in character space so even a large trackpad fling
    // has readable strides and a finite descent on a narrow screen.
    const maxDown=Math.min(516,430*scale),maxUp=165*scale;
    const entry=stacked?1.05:.75;
    const descent=[entry];
    for(let j=1;j<=last;j++) {
      const gap=stops[j]-stops[j-1];
      // Smoothstep reaches 1.5 times its average speed at mid-drop.
      descent.push(descent.at(-1)+.35+Math.max(.64+gap/600,1.5*gap/maxDown));
    }
    const launch=descent.at(-1)+.66;
    const steps=[];
    let finish=launch;
    for(let n=0;n<=count;n++) {
      const station=stations.indexOf(n);
      const wait=station<0?0:1.18;
      const duration=(.27+.035*Math.cos(n*1.7))*Math.max(.78,Math.min(1,Math.sqrt(46/count)));
      steps.push({at:finish,wait,duration,station});
      if(n<count) finish+=wait+duration;
    }
    const start=performance.now();
    let expectedScroll=startScroll,clipped=-1;
    // Snapshot the pose actually painted, rather than inferring it from the
    // camera. The camera can be stationary during a swing or a gate closure.
    const guided={pos:count,down:true,walk:0,kick:0,contact:count,entryTime:0};
    function handoff() {
      takeOver=null;
      cancelAnimationFrame(frame);
      stopRope?.();
      stopRope=null;
      rest(guided);
    }
    function abseil(cy,kick,brace,turn=0,u=1,pendulum=0) {
      const size=scale;
      const anchorY=stops[0]-scrollY-9*size;
      const inset=Math.max(0,27*size-x);
      let travel=(swing+inset)*kick;
      if(pendulum>0) {
        // Rotate the loaded harness about the summit without paying out rope.
        const dx=6*size-inset,dy=cy+18*size-anchorY;
        const length=Math.hypot(dx,dy),start=Math.atan2(dx,dy);
        const limit=Math.asin(Math.min(Math.sin(Math.PI/3),(dx+maxSwing)/length));
        const angle=mix(start,limit,pendulum);
        travel=length*Math.sin(angle)-dx;
        cy+=length*Math.cos(angle)-dy;
        kick=clamp(travel/(swing+inset));
      }
      // On phones tuck the resting pose just inside the screen, but let
      // the full outward arc carry the climber beyond the viewport.
      const grip=x+inset-travel;
      const hipX=grip+(-9+4*brace)*size,hipY=cy+(20+3*brace)*size;
      const beltX=hipX+3*size,beltY=hipY-2*size;
      const reach=clamp(13*size/Math.max(1,beltY-anchorY));
      const hand=3+(x-beltX)*reach/size;
      const px=mix(sx,grip,stacked?ease(u*2):ease(u));
      const py=mix(sy,cy,stacked?ease((u-.5)*2):ease(u))-Math.sin(u*Math.PI)*32;
      placeTarget(px-9*size*u,py+10*size*u);
      // One uninterrupted load strand from the summit, never a V between
      // adjacent markers. The free end hangs below the braking hand.
      if(u===1) {
        ctx.save();ctx.globalAlpha=1-turn;
        drawRope([[x,anchorY],[beltX,beltY]]);
        const tail=hipX-9*size;
        drawRope([[beltX,beltY],[tail,hipY],[tail-2*size,hipY+12*size],
          [tail+kick*11*size,hipY+34*size],[tail+kick*16*size,hipY+57*size]]);
        disc(ctx,x,anchorY,5.5,navy);disc(ctx,x,anchorY,3.6,gold);disc(ctx,x,anchorY,1.8,navy);
        ctx.restore();
      }
      const unfold=ease((u-.57)/.43);
      if(unfold<1) disc(ctx,px,py,5+unfold*4,orange);
      if(unfold>0) {
        ctx.save();ctx.translate(px,py);ctx.scale(size*unfold,size*unfold);
        ctx.translate(-9+4*brace,20+3*brace);ctx.rotate(-kick*.12+.33*turn);
        const extension=clamp((travel-inset)/(13*size))*(1-.22*kick);
        rappel(kick,brace,extension,Math.min(14,hand+kick*1.6));
        ctx.restore();
      }
    }
    function descend(t,manual=false) {
      const i=Math.max(0,descent.findLastIndex(a=>a<=t)),next=Math.min(last,i+1);
      const elapsed=t-descent[i],land=clamp(elapsed/.35);
      const drop=i===last?0:clamp((elapsed-.35)/(descent[next]-descent[i]-.35));
      const kick=4*drop*(1-drop),u=clamp(t/entry);
      const y=mix(stops[i],stops[next],ease(drop));
      const camera=mix(summit,base,(y-stops[0])/distance);
      if(!manual) {
        window.scrollTo({top:mix(startScroll,camera,ease(u)),behavior:'instant'});
        expectedScroll=scrollY;
        guided.entryTime=t;
        guided.pos=count*clamp((stops[last]-y)/distance);
        guided.kick=kick;
        guided.contact=Math.max(guided.pos,stations[i]);
      }
      if(t>=entry) highlight(rows[i]);
      const turn=ease((t-launch+.4)/.4);
      const cy=y-scrollY+7*Math.sin(land*tau)*(1-land);
      const brace=Math.sin(land*Math.PI)**2;
      abseil(cy,kick,brace,turn,u);
    }
    function draw(now) {
      if($('.still')) return settle();
      const t=Math.max(0,(now-start)/1000);
      const drifted=!touchOnly.matches && Math.abs(scrollY-expectedScroll)>2;
      if(width!==document.documentElement.clientWidth) return reflow();
      if(drifted || $('dialog[open]')) return handoff();
      ctx.clearRect(left,0,w,h);
      if(t<launch) {
        descend(t);
        frame=requestAnimationFrame(draw);
        return;
      }
      stopRope=null;
      drawClimb(t);
    }
    function drawClimb(t,manual=false,shake=0,freeHand=0) {
      const n=Math.max(0,steps.findLastIndex(step=>step.at<=t));
      const {at,wait,duration,station}=steps[n];
      const p=n===count?0:clamp((t-at-wait)/duration);
      const push=Math.sin(p*Math.PI);
      const rise=stride*(manual?p:.35*p+.65*ease((p-.16)/.84));
      const age=t-at;
      const clip=station>=0 && age<wait;
      if(clip && age>=snapTime && clipped!==station) {
        clipped=station;
        if(!still && stops[station]-scrollY>header && stops[station]-scrollY<innerHeight) stopClip=soundClip(x);
      }
      const grab=clip?ease(age/.24)-ease((age-.7)/.4):0;
      const loose=ease(shake/.24)*ease((1-shake)/.23);
      const lean=-7-1.8*Math.cos((n+p)*Math.PI)-1.5*push-grab*Math.min(8,x/scale-17)+loose*1.8;
      const y=stops[last]-(n*stride+rise)*scale;
      const topTime=t-finish-1.18;
      const fade=1-ease((topTime-.12)/.8);
      if(!still && !manual) {
        guided.down=false;
        guided.pos=n+rise/stride;
        guided.walk=Math.max(0,topTime);
        guided.clipAge=clip?age:null;
        guided.kick=0;
        // Track the route, not individual hip movements, to avoid camera bob.
        const camera=mix(base,summit,(n+p)/count);
        window.scrollTo({top:camera,behavior:'instant'});
        expectedScroll=scrollY;
      }
      if(station>=0) highlight(rows[station]);
      ctx.save();
      ctx.globalAlpha=fade;
      const cy=y-scrollY;
      const belt=[lean+4,18];
      const liftRope=ease((age-.24)/.4);
      const targetY=clip?(stops[station]-y)/scale:0;
      const loopX=mix(belt[0],0,liftRope),loopY=mix(belt[1],targetY,liftRope)-4*Math.sin(liftRope*Math.PI);
      const rope=[[x,stops[last]-scrollY+46*scale]];
      for(let j=last;j>=0;j--) {
        if(t>=steps[stations[j]].at+.64) rope.push([x,stops[j]-scrollY]);
      }
      if(clip && age<.64) rope.push([x+loopX*scale,cy+loopY*scale]);
      if(topTime<0) rope.push([x+belt[0]*scale,cy+belt[1]*scale]);
      drawRope(rope);
      // Each ledge is used first by a hand, then by a foot three moves later.
      for(let k=Math.max(0,n-3);k<=n+9;k++) {
        const dy=(k-n)*stride-rise;
        ctx.save();
        ctx.globalAlpha*=ease((t-launch+.25)*3)*ease((dy+32)/26)*ease((106-dy)/45);
        ctx.translate(x+(k%2?9:4)*scale,cy+(43-dy)*scale);
        ctx.scale(scale,scale);
        polygon(ctx,[[-4,1],[2,0],[4,2],[1,5],[-3,4]],'#677989');
        path(ctx,[[-4,1],[1,0],[3,1]],gold,1.6);
        ctx.restore();
      }
      for(let j=last;j>=0;j--) {
        const py=stops[j]-scrollY;
        if(py<0 || stations[j]>n) continue;
        quickdraw(x,py,scale,t-steps[stations[j]].at);
      }
      ctx.restore();
      if(topTime>=0) {
        if(topTime>=sitEnd) return rest();
        topOut(topTime,x,cy,scale,date.getBoundingClientRect(),dash.getBoundingClientRect());
        if(!manual) frame=requestAnimationFrame(draw);
        return;
      }
      // Keep the supporting hand and opposite foot fixed in world space
      // while the free pair lifts clear and reaches two holds higher.
      const contacts=[0,1].map(side=>{
        const moving=side===n%2;
        const reach=moving?ease(p/.9):.5;
        const lift=moving?.5:ease((p-.14)/.84);
        const holdX=side?4:9;
        return {
          hand:[holdX+(moving?3*Math.sin(reach*Math.PI):0),23+rise-stride*(3+2*reach)],
          foot:[holdX-(moving?0:5*Math.sin(lift*Math.PI)),23+rise-2*stride*lift]
        };
      });
      if(clip) {
        const hand=contacts[1].hand;
        contacts[0].hand[1]=mix(contacts[0].hand[1],-30,grab);
        hand[0]=mix(hand[0],loopX,grab);
        hand[1]=mix(hand[1],loopY-20,grab);
      } else if(loose) {
        contacts[freeHand].release=loose;
        contacts[freeHand].flick=Math.sin(tau*shake*4);
      }
      ctx.save();ctx.translate(x,cy);ctx.scale(scale*fade,scale*fade);
      ctx.translate(0,20);
      placeTarget(x+lean*scale,cy+10*scale);
      climber(contacts,lean,push);
      ctx.restore();
      if(clip && age>.24) {
        ctx.save();
        ctx.globalAlpha=1-ease((age-.92)/.26);
        drawRope([rope.at(-1),[x+loopX*scale,cy+loopY*scale]]);
        ctx.restore();
      }
      if(!manual) frame=requestAnimationFrame(draw);
    }
    // After the guided ride the camera belongs entirely to the visitor.
    // Follow in units of holds, using the same limb poses and clip times.
    function rest(state=null) {
      if(!state || $('.still')) settle();
      if(still || $('.still')) return;
      let raf,previous=performance.now(),changed=previous,wall=!!state;
      let down=state?.down??true,walk=state?.walk??sitEnd;
      let pos=state?.pos??count,contact=state?.contact??pos,landed=0,slideSound;
      let kick=state?.kick??0,lastDrop=kick?previous:0;
      let clipAt=state?.clipAge!=null?previous-state.clipAge*400:0;
      let entryTime=state?.entryTime??entry;
      let idleTimer,idleStart=0,freeHand=0,idleSwing=0,pendulum=0;
      const span=Math.max(distance*.67,base-summit);
      const topScroll=Math.ceil(summit);
      // Pin the new scroll mapping at the takeover frame. Preserve the
      // normal endpoints so neither direction needs a camera correction.
      const pivot=clamp((expectedScroll-topScroll)/span);
      const held=pos;
      function target() {
        const u=clamp((scrollY-topScroll)/span);
        if(!state || pivot===0 || pivot===1) return count*(1-u);
        return u<pivot?mix(count,held,u/pivot):mix(held,0,(u-pivot)/(1-pivot));
      }
      function wake() {
        if(!raf && !document.hidden) raf=requestAnimationFrame(follow);
      }
      function scroll() {
        clearTimeout(idleTimer);
        idleStart=0;
        changed=performance.now();
        if(wall || target()<count) wake();
      }
      reflow=()=>animate(button,{fraction:pos/count,down,walk,wall});
      function resize() {
        if(width!==document.documentElement.clientWidth) reflow();
        else scroll();
      }
      function silenceSlide() {
        slideSound?.stop();
        slideSound=null;
      }
      function visibilityChange() {
        if(document.hidden) {
          clearTimeout(idleTimer);
          silenceSlide();
        }
        else scroll();
      }
      detach=()=>{
        cancelAnimationFrame(raf);
        clearTimeout(idleTimer);
        silenceSlide();
        window.removeEventListener('scroll',scroll);
        window.removeEventListener('resize',resize);
        document.removeEventListener('visibilitychange',visibilityChange);
      };
      window.addEventListener('scroll',scroll,{passive:true});
      window.addEventListener('resize',resize);
      document.addEventListener('visibilitychange',visibilityChange);
      function follow(now) {
        raf=null;
        if($('.still')) return settle();
        const dt=Math.min(.05,(now-previous)/1000);
        previous=now;
        const goal=target(),top=stops[0]-scrollY;
        if(!wall) {
          if(goal===count) return;
          wall=true;
          // Skip the seated settling frames on departure.
          walk=walkEnd+1.58;
          visibility.disconnect();
          cancelAnimationFrame(frame);
          mount();
        }
        ctx.clearRect(left,0,w,h);
        // A fast page jump should not make the climber chase invisible
        // stations or play a backlog of sounds off screen.
        if(top+distance<header-90 || top>innerHeight+90) {
          silenceSlide();
          if(goal===count) return rest();
          pos=contact=walk=clipAt=kick=idleSwing=pendulum=0;
          clipped=-1;
          seat.hidden=true;
          return;
        }
        seat.hidden=false;
        if(entryTime<entry) {
          entryTime=Math.min(entry,entryTime+dt);
          descend(entryTime,true);
          wake();
          return;
        }
        const returning=goal===count && pos===count && !clipAt;
        if(walk>0 || returning) {
          walk=Math.max(0,Math.min(sitEnd,walk+dt*(returning?2.5:-3.2)));
          if(walk===sitEnd) return rest();
          const ledge=date.getBoundingClientRect(),perch=dash.getBoundingClientRect();
          topOut(walk,x,top,scale,ledge,perch,!returning);
          landed=now;
          wake();
          return;
        }
        const delta=goal-pos;
        if(!idleStart && pendulum>0) {
          pendulum=Math.max(0,pendulum-dt*2.4);
          abseil(stops[last]-pos*scale*stride-scrollY,0,0,0,1,pendulum);
          wake();
          return;
        }
        const idle=(now-changed)/1000;
        const was=pos;
        if(delta<0 && !down) {
          contact=pos;
          down=true;
          clipAt=0;
          clipped=-1;
        } else if(delta>0 && down) {
          silenceSlide();
          if(kick>.01) {
            // Reverse the vertical travel only once both boots have
            // returned to the wall. Preserve momentum through the turn.
            kick=Math.max(0,kick-dt*5);
            const cy=stops[last]-pos*scale*stride-scrollY;
            abseil(cy,kick,0);
            wake();
            return;
          }
          down=false;
          kick=0;
        }
        if(down && delta<0 && contact===pos && !landed) landed=now;
        const age=(now-landed)/1000;
        const cap=(down?maxDown:maxUp)/(stride*scale);
        const speed=Math.min(cap,Math.abs(delta)*10+1.5);
        if(down && delta<0 && age>.16) {
          // Never step past an anchor. Land, compress the knees, then
          // launch the next arc even if one wheel event crossed many dots.
          const next=stations.find(n=>n<pos)??0;
          pos=Math.max(goal,next,pos-speed*dt*ease((age-.16)/.16));
          if(pos===next) {
            contact=pos;
            landed=now;
          }
        } else if(!down && !clipAt && delta>0) {
          const next=stations.findLast(n=>n>pos)??count;
          pos=Math.min(goal,next,pos+speed*dt);
          if(pos===next) clipAt=now;
        }
        const y=stops[last]-pos*scale*stride,cy=y-scrollY;
        const visible=cy>header-50 && cy<innerHeight+40;
        const gestureDuration=down?980+idleSwing*850:1400;
        const gesture=idleStart?clamp((now-idleStart)/gestureDuration):0;
        if(down) {
          if(pos<was) {
            lastDrop=now;
            idleSwing=0;
          }
          const braking=clamp((now-lastDrop-45)/310);
          const i=Math.max(0,stations.findLastIndex(n=>n>=pos));
          const next=stations[Math.min(last,i+1)];
          const away=(contact-pos)*stride*scale,remaining=(pos-next)*stride*scale;
          // The brake hand arrests vertical motion first. Gravity brings
          // the feet back to the wall even after scroll events stop.
          const span=away+remaining;
          const arc=span>0?4*away*remaining/(span*span)*ease(span/110)*(1-ease(braking)):0;
          const spring=clamp((gesture-.2)/.62);
          pendulum=spring>0 && spring<1?idleSwing*Math.sin(Math.PI*spring):0;
          kick=Math.max(kick-dt*6,Math.min(arc,kick+dt*6));
          const brace=Math.max(Math.sin(Math.PI*clamp((now-landed)/290))**2,
            ease(away/72)*Math.sin(Math.PI*ease((braking-.7)/.3)),
            Math.sin(Math.PI*clamp(gesture/.22))**2,
            Math.sin(Math.PI*clamp((gesture-.8)/.2))**2);
          abseil(cy,kick,brace,0,1,pendulum);
          highlight(rows[i]);
          const v=clamp((was-pos)*stride*scale/(Math.max(dt,.001)*560));
          if(visible && v>.04) {
            slideSound??=ropeSound(x);
            if(slideSound) {
              const {source,volume}=slideSound.slide;
              source.playbackRate.setTargetAtTime(.36+v*1.28,soundContext.currentTime,.04);
              volume.gain.setTargetAtTime(.07*v,soundContext.currentTime,.035);
            }
          } else silenceSlide();
          if(braking===1 && pos===goal) {
            contact=pos;
            landed=0;
          }
        } else {
          const n=Math.floor(pos),step=steps[n];
          const clipAge=clipAt?(now-clipAt)/400:step.wait;
          drawClimb(step.at+Math.min(step.wait,clipAge)+(pos-n)*step.duration,true,gesture,freeHand);
          if(clipAt && clipAge>=step.wait) clipAt=0;
        }
        if(pos!==goal || clipAt || idle<.12 || now-lastDrop<370 || now-landed<300 ||
          (pos===count && !down) || (idleStart && gesture<1) || kick>0) return wake();
        // No frames between gestures, and no idle sounds on the wall.
        if(cy>header && cy<innerHeight && !document.hidden) {
          idleTimer=setTimeout(()=>{
            // Build toward a full kick only while resting at the same height.
            if(down) idleSwing=Math.min(1,idleSwing+.12);
            else freeHand=1-freeHand;
            idleStart=performance.now();
            wake();
          },3500);
        }
      }
      if(state) wake();
    }
    if(still) return settle();
    if(resume && !resume.wall) return rest();
    mount();
    if(resume) return rest({...resume,pos:resume.fraction*count});
    takeOver=handoff;
    reflow=()=>animate(button,{fraction:guided.pos/count,down:guided.down,walk:guided.walk,wall:true});
    stopRope=soundRappel(descent,stops,x);
    draw(start);
  };
}

function languageFlip(button) {
  const pills=all('#skills li');
  const english=pills.map(pill=>pill.textContent);
  const labels=pills.map(pill=>{
    const slot=document.createElement('span'),label=document.createElement('span');
    label.textContent=pill.textContent;
    slot.append(label);
    pill.replaceChildren(slot);
    return label;
  });
  button.title='Flip skills through Spanish, Japanese, German, Greek and English';
  button.setAttribute('aria-controls','skills');
  button.onclick=async()=>{
    if(button.hasAttribute('aria-busy')) return;
    button.setAttribute('aria-busy','true');
    const still=!!$('.still');
    const flip=(from,to)=>Promise.all(labels.map(label=>
      label.animate({rotate:[`x ${from}deg`,`x ${to}deg`]},{duration:55,easing:'ease-in-out'}).finished
    ));
    const widths=labels.map(label=>label.getBoundingClientRect().width);
    labels.forEach((label,i)=>label.parentElement.style.width=`${widths[i]}px`);
    // Keep the original 1.61 s cycle, including the final flip to English.
    const start=performance.now();
    for(const [i,lang] of ['es','ja','de','el','en'].entries()) {
      if(!still) await flip(0,90);
      labels.forEach((label,i)=>{
        label.lang=lang;
        label.textContent=pills[i].dataset[lang] ?? english[i];
        label.style.transform='';
      });
      const scales=labels.map((label,i)=>Math.min(1,widths[i]/label.getBoundingClientRect().width));
      labels.forEach((label,i)=>label.style.transform=`scaleX(${scales[i]})`);
      if(!still) await flip(-90,0);
      if(lang!=='en') {
        const next=start+(i+1)*(still?275:375);
        await new Promise(resolve=>setTimeout(resolve,Math.max(0,next-performance.now())));
      }
    }
    labels.forEach(label=>{
      label.removeAttribute('lang');
      label.parentElement.style.width=label.style.transform='';
    });
    button.removeAttribute('aria-busy');
  };
}

// The periods share one short-lived drawing surface. Mount it in the current
// dialog when necessary so the trail appears above the browser's modal layer.
function skillPinball(chord,colors) {
  const skills=$('#skills');
  const board=document.createElement('div'),controls=document.createElement('div');
  board.className='pinball';
  board.innerHTML=`<canvas aria-hidden="true"></canvas><div class="paddles">
    <button aria-label="Left flipper" aria-keyshortcuts="ArrowLeft"></button>
    <button aria-label="Right flipper" aria-keyshortcuts="ArrowRight"></button></div>`;
  controls.className='pin-controls';
  controls.innerHTML='<output></output><button>Replay</button><button>Close</button>';
  const canvas=$('canvas',board),ctx=canvas.getContext('2d'),score=$('output',controls);
  const [replay,close]=all('button',controls);
  const keys=['ArrowLeft','ArrowRight'],radius=7;
  const bats=[1,-1].map(dir=>({dir,lift:0,rising:false,held:false}));
  let frame,button,targets,w,h,ball,points,last,start,playing;
  let flight,wind;
  function stopWind() {
    wind?.stop();
    wind=null;
  }
  function breeze(speed) {
    if(document.hidden || !playing) return stopWind();
    if(!wind) {
      const mix=motionAudio();
      if(!mix) return;
      const {volume}=mix.layer(mix.air,0,mix.start,1,true);
      const gust=mix.filter('lowpass',400,-3);
      volume.connect(mix.filter('highpass',170,.6)).connect(gust).connect(mix.pan);
      wind={gain:volume.gain,tone:gust.frequency,stop:mix.stop,audio:mix.audio};
    }
    const v=Math.min(1,speed/1650),now=wind.audio.currentTime;
    wind.gain.setTargetAtTime(.125*v,now,.045);
    wind.tone.setTargetAtTime(380+1250*v,now,.06);
  }
  function releaseCamera() {
    if(flight) flight.follow=false;
  }
  function endThrow() {
    flight?.marble.remove();
    flight=null;
    for(const event of ['wheel','touchstart','pointerdown','keydown']) window.removeEventListener(event,releaseCamera);
  }
  function toss(origin) {
    const box=canvas.getBoundingClientRect(),bottom=controls.getBoundingClientRect().bottom;
    const header=$('header').offsetHeight;
    const dx=origin.left+origin.width*.63-box.left-ball.x;
    const dy=origin.top+origin.height*.77-box.top-ball.y;
    // A constant-gravity throw, with its apex above both endpoints.
    const rise=Math.min(115,innerHeight*.13)+Math.max(0,dy);
    const arc=Math.sqrt(rise)+Math.sqrt(rise-dy),peak=Math.sqrt(rise)/arc;
    const duration=Math.max(.8,Math.min(1.35,arc/34));
    const marble=document.createElement('div');
    marble.style.cssText=`position:absolute;left:${ball.x-7}px;top:0;width:14px;height:14px;border-radius:50%;background:var(--orange);pointer-events:none`;
    // Sample the same parabola behind the marble so the slipstream bends
    // around the apex instead of rotating like a rigid set of speed lines.
    const wake=document.createElementNS('http://www.w3.org/2000/svg','svg');
    wake.setAttribute('aria-hidden','true');
    wake.style.cssText='position:absolute;inset:0;width:14px;height:14px;overflow:visible;fill:none;stroke-linecap:round';
    const streaks=[-1,1,-2,2].map((side,i)=>{
      const line=document.createElementNS(wake.namespaceURI,'path');
      line.setAttribute('stroke',i<2?'var(--orange)':'var(--ink)');
      line.setAttribute('stroke-width',i<2?1.7:1.15);
      wake.append(line);
      return {line,side};
    });
    marble.append(wake);
    board.append(marble);
    // Frame the whole board when it fits, favouring the paddles on short screens.
    const room=innerHeight-header-(bottom-box.top);
    const from=scrollY,to=from+box.top-header-Math.min(room/2,room-16);
    const high=Math.max(0,from-rise*.75-Math.max(0,header+70-origin.top));
    flight={marble,follow:true,duration,draw(t) {
      const offset=arc*(t-peak);
      marble.style.transform=`translate(${dx*(1-t)}px,${dy-rise+offset*offset}px)`;
      if(this.follow) {
        const u=t<peak?t/peak:(t-peak)/(1-peak);
        // Follow the accelerating fall, easing out only near the landing.
        const fall=u*u*(1.125-.125*u**16);
        const top=t<peak?from+(high-from)*u*(2-u):high+(to-high)*fall;
        window.scrollTo({top,behavior:'instant'});
      }
      const speed=Math.hypot(dx,2*arc*offset)/duration;
      breeze(speed);
      const rush=Math.min(1,speed/1400);
      wake.style.opacity=Math.min(1,t*12,(1-t)*14)*(.35+.65*rush);
      streaks.forEach(({line,side},i)=>{
        const phase=(t*duration*4+i*.37)%1;
        const gap=9+phase*(12+24*rush);
        const length=(i<2?76:46)*(.25+.75*rush);
        let d='';
        for(let j=0;j<=8;j++) {
          const u=j/8,lag=(gap+length*u)/Math.max(1,speed*duration);
          if(lag>t || lag*duration>.14) break;
          const vy=2*arc*arc*(t-lag-peak);
          const spread=side*(5+4*u+2*Math.sin(u*Math.PI))/(Math.hypot(dx,vy)||1);
          const x=7+dx*lag+vy*spread;
          const y=7+lag*(arc*arc*lag-2*arc*offset)+dx*spread;
          d+=`${j?'L':'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
        }
        line.setAttribute('d',d);
        line.style.opacity=(i<2?.68:.35)*Math.sin(Math.PI*phase);
      });
    }};
    for(const event of ['wheel','touchstart','pointerdown','keydown']) window.addEventListener(event,releaseCamera,{passive:true});
    flight.draw(0);
  }
  function reset() {
    if(!board.isConnected) return;
    endThrow();
    stopWind();
    cancelAnimationFrame(frame);
    observer.disconnect();
    document.removeEventListener('keydown',press);
    document.removeEventListener('keyup',release);
    window.removeEventListener('blur',release);
    document.removeEventListener('visibilitychange',stopWind);
    board.replaceWith(skills);
    controls.remove();
    button.classList.remove('in-play');
    button.setAttribute('aria-expanded','false');
    playing=false;
  }
  function flip(i) {
    bats[i].rising=true;
    if(!playing) {
      cancelAnimationFrame(frame);
      last=performance.now();
      frame=requestAnimationFrame(tick);
    }
  }
  function press(e) {
    if($('dialog[open]') || e.target.closest('input,textarea,select,[contenteditable]')) return;
    if(e.key==='Escape') return reset();
    const i=keys.indexOf(e.key);
    if(i<0 || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
    const box=board.getBoundingClientRect();
    if(box.bottom<0 || box.top>innerHeight) return;
    e.preventDefault();
    if(e.repeat) return;
    bats[i].held=true;
    flip(i);
  }
  function release(e) {
    bats.forEach((bat,i)=>{
      if(e.type==='blur' || keys[i]===e.key) bat.held=false;
    });
  }
  all('button',board).forEach((el,i)=>{
    el.onpointerdown=()=>flip(i);
    el.onclick=e=>{if(!e.detail) flip(i);};
  });
  close.onclick=reset;
  replay.onclick=()=>{
    launch();
    start+=650;
  };
  function measure() {
    const box=canvas.getBoundingClientRect(),scale=Math.min(devicePixelRatio,2);
    w=box.width;h=box.height;
    canvas.width=w*scale;canvas.height=h*scale;
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.lineCap='round';
    targets=all('li',skills).map(el=>{
      const r=el.getBoundingClientRect();
      return {el,x:r.left-box.left+12,y:r.top-box.top+r.height/2,ink:colors[el.dataset.kind],hit:0};
    });
  }
  const observer=new ResizeObserver(()=>{
    if(!board.isConnected) return;
    measure();
    if(!playing) { ball.x=w/2;ball.y=h-radius;draw(performance.now()); }
  });
  function gravity() { return Math.min(1150,h*2.4); }
  function launch() {
    cancelAnimationFrame(frame);
    endThrow();
    stopWind();
    chord.bumper();
    measure();
    points=0;
    for(const bat of bats) { bat.lift=0;bat.rising=false;bat.held=false; }
    score.value='← → or tap flippers';
    start=last=performance.now();
    playing=true;
    const first=targets[0];
    ball={x:first.x+24,y:radius,vx:-95,vy:80};
    frame=requestAnimationFrame(tick);
  }
  // Rendering and collision detection share the same rigid paddle endpoints.
  function geometry({dir,lift}) {
    const edge=dir===1?9:w-9,x=edge+dir*w*.22,y=h-39;
    const reach=Math.min(22,(w*.28-25)*.38);
    const dx=w*.28-25,length=Math.hypot(dx,reach);
    const angle=Math.atan2(reach,dx)*(1-2.3*lift);
    return {edge,x,y,tx:x+dir*length*Math.cos(angle),ty:y+length*Math.sin(angle),angle,dir};
  }
  // Resolve a sphere against a rounded segment in the contact point's frame.
  // Only closing velocity along the normal is reflected; glancing hits slide.
  function contact(x,y,tx,ty,thickness,omega,restitution) {
    const dx=tx-x,dy=ty-y;
    const u=Math.max(0,Math.min(1,((ball.x-x)*dx+(ball.y-y)*dy)/(dx*dx+dy*dy)));
    const rx=ball.x-x-u*dx,ry=ball.y-y-u*dy;
    const d=Math.hypot(rx,ry),gap=radius+thickness;
    if(d>=gap || !d) return;
    const nx=rx/d,ny=ry/d;
    ball.x+=nx*(gap-d);ball.y+=ny*(gap-d);
    const normal=(ball.vx+omega*u*dy)*nx+(ball.vy-omega*u*dx)*ny;
    if(normal>=0) return;
    const impulse=-(1+restitution)*normal;
    ball.vx+=impulse*nx;ball.vy+=impulse*ny;
  }
  function moveFlippers(dt,live) {
    for(const bat of bats) {
      const before=geometry(bat).angle;
      bat.lift=Math.min(1,Math.max(0,bat.lift+dt*(bat.rising || bat.held ? 12 : -5)));
      if(bat.lift===1) bat.rising=false;
      if(!live) continue;
      const {edge,x,y,tx,ty,angle,dir}=geometry(bat);
      const omega=dir*(angle-before)/dt;
      contact(edge,h-58,x,y-4,1,0,.15);
      contact(x,y,tx,ty,5,omega,.48);
    }
  }
  function step(dt,now) {
    if(!playing || now<start) return moveFlippers(dt,false);
    const b=ball;
    b.vy+=gravity()*dt;
    b.x+=b.vx*dt;b.y+=b.vy*dt;
    if(b.x<radius || b.x>w-radius) {
      b.x=Math.max(radius,Math.min(w-radius,b.x));
      b.vx*=-.92;
    }
    if(b.y<radius) { b.y=radius;b.vy=Math.abs(b.vy)*.68; }
    targets.forEach(({x,y,el,ink,hit},i)=>{
      const dx=b.x-x,dy=b.y-y,d=Math.hypot(dx,dy);
      if(d>=15 || !d) return;
      const nx=dx/d,ny=dy/d,speed=b.vx*nx+b.vy*ny;
      if(speed>=0) return;
      b.x=x+nx*15;b.y=y+ny*15;
      const kick=Math.hypot(speed*.84,155);
      b.vx+=(kick-speed)*nx;b.vy+=(kick-speed)*ny;
      if(now-hit<115) return;
      targets[i].hit=now;
      points+=100;
      score.value=`${points} pts · ← →`;
      chord.bumper(3+i%9);
      el.animate([{scale:1},{scale:1.07,boxShadow:`0 0 19px ${ink}99`,background:ink+'55'},{scale:1}],{duration:360});
    });
    moveFlippers(dt,true);
    if(b.y>=h-radius) {
      playing=false;
      b.y=h-radius;
      score.value=`${points} pts`;
    }
  }
  function draw(now) {
    ctx.clearRect(0,0,w,h);
    const ink=getComputedStyle(board).color;
    for(const bat of bats) {
      const {edge,x,y,tx,ty}=geometry(bat);
      path(ctx,[[edge,h-58],[x,y-4]],ink,2);
      path(ctx,[[x,y],[tx,ty]],'#ff612a',10);
      disc(ctx,x,y,3,ink);
    }
    for(const target of targets) {
      const t=(now-target.hit)/300;
      if(t>=1) continue;
      ctx.globalAlpha=1-t;
      ctx.strokeStyle=target.ink;ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(target.x,target.y,8+20*t,0,tau);ctx.stroke();
    }
    ctx.globalAlpha=1;
    if(now<start) return;
    disc(ctx,ball.x,ball.y,radius+1,ink);
    disc(ctx,ball.x,ball.y,radius,'#ff612a');
    disc(ctx,ball.x-2,ball.y-2,2,'#ffe4bf');
  }
  function tick(now) {
    if($('.still')) return reset();
    if(flight) {
      const t=1+(now-start)/(flight.duration*1000);
      flight.draw(Math.max(0,Math.min(1,t)));
      if(t>=1) endThrow();
    }
    let dt=Math.min(.05,(now-last)/1000);
    last=now;
    while(dt>0) {
      const slice=Math.min(dt,1/360);
      step(slice,now);dt-=slice;
    }
    draw(now);
    if(now>=start) breeze(Math.hypot(ball.vx,ball.vy));
    if(playing || bats.some(bat=>bat.lift || bat.rising)) frame=requestAnimationFrame(tick);
  }
  return trigger=>{
    if(board.isConnected) return reset();
    button=trigger;
    const origin=button.getBoundingClientRect();
    button.classList.add('in-play');
    button.setAttribute('aria-expanded','true');
    skills.before(board,controls);
    board.prepend(skills);
    document.addEventListener('keydown',press);
    document.addEventListener('keyup',release);
    window.addEventListener('blur',release);
    document.addEventListener('visibilitychange',stopWind);
    observer.observe(board);
    launch();
    toss(origin);
    start+=flight.duration*1000;
  };
}

function planeRoute(x,y,w,u) {
  const wave=Math.sin(u*tau*2);
  return [x+(w-x+50)*u-Math.min(w*.29,137)*.65*wave,y-105*Math.sin(u*Math.PI)+56*wave];
}

function soundPlane(x,w,duration) {
  const mix=motionAudio();
  if(!mix) return;
  const {pan,air,start,layer,filter}=mix;
  const at=t=>start+t*duration;
  const position=px=>Math.max(-.8,Math.min(.8,(px/w-.5)*1.6));
  pan.pan.value=position(x);

  // A brief, dry flick as each edge settles, with silence between folds.
  const flick=soundTexture('paper-flick',.115,(t,n)=>{
    const brush=Math.sin(Math.PI*t/.115)**2;
    const edge=Math.exp(-(((t-.079)/.009)**2));
    return n*(.32*brush+.76*edge);
  });
  const paper=filter('bandpass',3300,.85);
  paper.connect(pan);
  for(const [end,rate,level] of [[.17,1.08,.032],[.245,1.16,.03],[.345,.88,.04]]) {
    layer(flick,level,at(end)-.079/rate,rate).volume.connect(paper);
  }

  const wind=layer(air,0,at(.49),1,true);
  const gust=filter('lowpass',500,-2);
  wind.volume.connect(filter('highpass',160,.7)).connect(gust).connect(pan);
  // Use the same flight path as the canvas, scheduled on the audio clock.
  for(let i=0;i<=120;i++) {
    const u=i/120,time=at(.49+.51*u);
    const [a,b]=planeRoute(x,0,w,u),[c,d]=planeRoute(x,0,w,u+.001);
    const speed=Math.min(1,Math.hypot(c-a,d-b)*1000/(duration*.51*850));
    const fade=Math.min(1,u*24,(1-u)*4);
    const flutter=1+.09*Math.sin(tau*16*u)+.05*Math.sin(tau*29*u);
    wind.volume.gain.linearRampToValueAtTime(.155*speed*fade*flutter,time);
    gust.frequency.linearRampToValueAtTime(410+speed*1400,time);
    pan.pan.linearRampToValueAtTime(position(a),time);
  }
  wind.source.stop(at(1));
  return mix.stop;
}

function soundStorm(seconds,strikes) {
  const mix=motionAudio();
  if(!mix) return;
  const {start,air,layer,filter,pan}=mix;
  // The short gust and distant rolls share a noise texture, with different
  // playback rates and falling filter frequencies to soften each echo.
  function burst(at,rate,high,low,level,rise,length) {
    const {volume}=layer(air,0,at,rate);
    const band=filter('bandpass',high,.85);
    band.frequency.exponentialRampToValueAtTime(low,at+length);
    volume.connect(band).connect(pan);
    volume.gain.setValueAtTime(0,at);
    volume.gain.linearRampToValueAtTime(level,at+rise);
    volume.gain.exponentialRampToValueAtTime(.0001,at+length);
  }
  const rain=layer(air,0,start,.78,true).volume;
  rain.connect(filter('highpass',900,-2)).connect(filter('lowpass',4800,-3)).connect(pan);
  rain.gain.setValueAtTime(0,start);
  rain.gain.linearRampToValueAtTime(.038,start+seconds*.26);
  rain.gain.linearRampToValueAtTime(.026,start+seconds*.58);
  rain.gain.exponentialRampToValueAtTime(.0001,start+seconds*.79);
  burst(start,.72,620,1150,.048,.28,1.2);
  strikes.forEach((at,i)=>{
    const flash=start+seconds*at;
    burst(flash+.055,1.1,1450,310,i?.064:.09,.018,.27);
    burst(flash+.09,.46,225,65,i?.23:.32,.085,1.46);
    burst(flash+.34,.31,148,52,i?.16:.24,.16,1.28);
  });
  return mix.stop;
}

function punctuation(chord) {
  const colors={}, palette=['#e66833','#009c94','#478ddc','#a071d8','#c8981d'];
  const names={ML:'Machine learning',Data:'Scientific computing',LLMs:'AI systems',Tooling:'Infrastructure'};
  const switches=all('.skill-row .model-switch button');
  const views=[all('#skills li'),all('li',$('#methods').content)].map(tags=>{
    const kinds=[...new Set(tags.map(tag=>tag.dataset.kind))];
    const labels=kinds.map((kind,i)=>{
      const label=document.createElement(kind==='Languages'?'button':'span');
      if(kind==='Languages') languageFlip(label);
      label.textContent=names[kind] ?? kind;
      colors[kind]=palette[i];
      label.style.setProperty('--kind',colors[kind]);
      return label;
    });
    for(const tag of tags) {
      const kind=tag.dataset.kind;
      tag.style.setProperty('--kind',colors[kind]);
      tag.title=names[kind] ?? kind;
    }
    return {tags,labels};
  });
  function showSkills(index) {
    $('.pin-controls button:last-child')?.click();
    switches.forEach((button,i)=>button.setAttribute('aria-pressed',i===index));
    all('.skill-panels > div').forEach((panel,i)=>{
      const view=views[i===0 ? index : 1-index];
      $('.skill-key',panel).replaceChildren(...view.labels);
      $('.tags',panel).replaceChildren(...view.tags);
    });
  }
  switches.forEach((button,i)=>button.dataset.count=views[i].tags.length);
  switches.forEach((button,i)=>button.onclick=()=>{
    if (button.getAttribute('aria-pressed') === 'true') return;
    showSkills(i);
    slideSkillLine(i);
  });
  showSkills(0);
  const drive=projectDrive(), climb=ascent(),pinball=skillPinball(chord,colors);
  const actions=[
    ['.logo','Say hello to the little robot','peek'],
    ['#name','Make a loop · Drag ← reverb / delay → · ↕ pitch · Shift-click for all 12 notes','chord'],
    ['#work','Race from IBM SHUmachers to RoadStrata','projects'],
    ['#experience','Climb the experience timeline','timeline'],
    ['#about','Play skill pinball · Tap the flippers or use ← →','skills'],
    ['#credentials','Explore the galaxy','galaxy'],
    ['#contact','Launch a paper plane','plane'],
    ['#race-title','Wave the chequered flag','flag'],
    ['#map-title','Collide two comets','impact'],
    ['#coffee-title','Try the vending machine','vendor'],
    ['#cv-title','Play all 12 notes together','chord'],
    ['.timeline article','Summon a tiny storm','storm']
  ];
  const stage=document.createElement('canvas');
  stage.className='dot-stage';
  stage.setAttribute('aria-hidden','true');
  const ctx=stage.getContext('2d');
  let frame, timer,closePeek,stopEffect;
  function clear() {
    stopEffect?.();
    stopEffect=null;
    closePeek?.();
    closePeek=null;
    $('#contact .folding')?.classList.remove('folding');
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    stage.remove();
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && stopEffect) clear();
  });
  for(const [selector,label,effect] of actions) {
    const host=$(selector), button=document.createElement('button');
    button.type='button';
    button.className='dot';
    button.title=label;
    button.setAttribute('aria-label',label);
    if(effect==='storm') {
      button.classList.add('beacon');
      host.prepend(button);
    } else {
      button.textContent='.';
      $('span',host).replaceWith(button);
    }
    const playNotes=selector==='#name'?chord.bind(button):()=>chord.burst(button);
    if(effect==='galaxy') {
      credentialGalaxy(host,button);
      continue;
    }
    if(effect==='vendor') {
      vendingMachine(button);
      continue;
    }
    button.onclick=e=>{
      clear();
      if(effect==='peek') {
        closePeek=peekBot(button);
        return;
      }
      if(effect==='chord') return playNotes(e);
      if(effect==='projects') return drive(button);
      if(effect==='timeline') return climb(button);
      if(effect==='storm') {
        stopEffect=metStorm(button,clear);
        return;
      }
      if(effect==='skills' && !$('.still')) return pinball(button);
      play(button,effect);
    };
  }
  function play(button,effect) {
    const parent=button.closest('dialog') || document.body;
    parent.append(stage);
    const w=innerWidth,h=innerHeight;
    const scale=Math.min(devicePixelRatio,2,Math.sqrt(1750000/(w*h)));
    stage.width=Math.round(w*scale);stage.height=Math.round(h*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
    if(effect==='skills') {
      const bottom=$('#skills').getBoundingClientRect().bottom;
      const top=button.getBoundingClientRect().top;
      const room=top-$('header').offsetHeight-16;
      if(bottom>h && room>0) window.scrollBy({top:Math.min(room,bottom-h+20),behavior:'instant'});
    }
    const box=button.getBoundingClientRect();
    const x=box.left+box.width*.63,y=box.top+box.height*.77;
    const still=!!$('.still');
    const targets=effect==='skills' ? all('#skills li') : [];
    const destinations=targets.map(el=>{
      const b=el.getBoundingClientRect();
      return {el,ink:colors[el.dataset.kind],x:b.left+12,y:b.top+b.height/2};
    }).filter(p=>p.y<h && p.y>0);
    // On a stacked phone layout the targets can be several screens away.
    // Bring a compact fan of their labels to the period instead.
    if(targets.length && !destinations.length) {
      Object.entries(colors).forEach(([text,ink],i)=>{
        destinations.push({text,ink,x:w*.5+(i%2?1:-1)*Math.min(80,w*.22),
          y:y+(y>h/2?-1:1)*(57+i*38)});
      });
    }
    const duration=effect==='plane'?4300:2200;
    if(effect==='plane') {
      button.classList.add('folding');
      if(!still) stopEffect=soundPlane(x,w,duration/1000);
    }
    const start=performance.now();
    function draw(now) {
      const t=still ? .68 : Math.max(0,Math.min(1,(now-start)/duration));
      if(!button.getClientRects().length || t>=1) return clear();
      ctx.clearRect(0,0,w,h);
      ctx.save();
      ctx.lineCap='round';ctx.lineJoin='round';
      ctx.globalAlpha=Math.min(1,(1-t)*5);
      dotScene(ctx,effect,t,x,y,w,h,destinations,still);
      ctx.restore();
      if(still) timer=setTimeout(clear,1400);
      else frame=requestAnimationFrame(draw);
    }
    draw(start);
  }
}

function dotScene(ctx,effect,t,x,y,w,h,destinations,still) {
  const orange='#ff612a', gold='#ffb343', blue='#42baca';
  const clamp=n=>Math.max(0,Math.min(1,n));
  const r=Math.min(w*.29,137);
  const cx=Math.max(r+6,Math.min(w-r-6,x)),cy=Math.max(80,Math.min(h-85,y));
  function ring(a,b,radius,color,width=2) {
    ctx.beginPath();ctx.arc(a,b,radius,0,tau);
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  if(t<.3 && effect!=='plane') ring(x,y,4+110*t,orange,3-9*t);
  if(destinations.length) {
    destinations.forEach((target,i)=>{
      const {el,x:tx,y:ty,text,ink}=target;
      const u=clamp((t-i*.35/destinations.length)*2.6);
      if(!u) return;
      const points=[];
      for(let j=0;j<=24;j++) {
        const p=u*j/24;
        points.push([x+(tx-x)*p,y+(ty-y)*p-65*Math.sin(p*Math.PI)]);
      }
      path(ctx,points,ink+'77',1.5);
      path(ctx,points.slice(-5),ink,3);
      const [a,b]=points.at(-1);
      disc(ctx,a,b,5,ink);
      if(u===1) {
        ring(a,b,10+4*Math.sin(t*tau*3),ink);
        if(text) {
          ctx.font='bold 13px monospace';ctx.textAlign='center';
          const width=ctx.measureText(text).width+24;
          ctx.fillStyle='#102039';ctx.beginPath();
          ctx.roundRect(a-width/2,b-15,width,30,15);ctx.fill();
          ctx.strokeStyle=ink;ctx.lineWidth=2;ctx.stroke();
          ctx.fillStyle='white';ctx.fillText(text,a,b+5);
        } else if(!still && !target.pulsed) {
          target.pulsed=true;
          el.animate([{scale:1},{scale:1.06,boxShadow:`0 0 25px ${ink}88`},{scale:1}],
            {duration:580});
        }
      }
    });
  } else if(effect==='plane') {
    const route=u=>planeRoute(x,y,w,u);
    const flight=clamp((t-.49)/.51);
    const [a,b]=route(flight),[c,d]=route(flight+.001);
    const heading=Math.atan2(d-b,c-a);
    if(!flight) {
      const ease=v=>(1-Math.cos(Math.PI*clamp(v)))/2;
      const grow=ease(t/.09),crease=ease((t-.245)/.1),wings=ease((t-.345)/.145);
      ctx.translate(x,y);
      ctx.rotate(heading*wings);
      if(grow<1) {
        const half=5+15*grow;
        ctx.beginPath();
        ctx.roundRect(-1.25*half,-half,2.5*half,2*half,6*(1-grow));
        ctx.fillStyle=orange;ctx.fill();
        return;
      }
      // Each corner pivots around its diagonal. Projecting the half-turn
      // onto the sheet exposes the reverse face after the edge passes upright.
      for(const side of [-1,1]) {
        const v=ease((t-(side<0?.09:.165))/.08);
        const tip=[25+3*wings,0],tail=[-25+3*wings,side*(20-6*wings-7*Math.sin(wings*Math.PI))];
        const spine=[-25+13*wings,0];
        const hinge=[5+23*wings,side*20*(1-crease*.6)*(1-wings)];
        const corner=[25-20*v+23*wings,side*20*(1-v)];
        polygon(ctx,[spine,tail,hinge,tip],side<0?'#ff9854':orange);
        polygon(ctx,[hinge,tip,corner],v<.5?orange:side<0?'#ffc17e':'#df481e');
        path(ctx,[hinge,tip],'#b83b1877',.8);
        if(crease) polygon(ctx,[tail,hinge,[spine[0],side*crease*4*(1-wings)]],
          `rgba(164,49,10,${crease*(1-wings)*.42})`);
      }
      path(ctx,[[-25+13*wings,0],[25+3*wings,0]],'#b83b18',1);
      return;
    }
    ctx.setLineDash([6,7]);
    path(ctx,Array.from({length:100},(_,i)=>route(flight*i/99)),gold,2);
    ctx.translate(a,b);ctx.rotate(heading);
    polygon(ctx,[[-22,-14],[28,0],[-22,14],[-12,0]],'#ff9854');
    polygon(ctx,[[-12,0],[28,0],[-22,14]],orange);
  } else if(effect==='flag') {
    const size=r/9;
    for(let i=0;i<16;i++) for(let j=0;j<6;j++) {
      const wave=k=>Math.sin(k*.45-t*14)*size*.8;
      const a=cx+(i-8)*size,b=cy+(j-3)*size;
      const left=wave(i),right=wave(i+1);
      polygon(ctx,[[a,b+left],[a+size,b+right],[a+size,b+size+right],[a,b+size+left]],(i+j)%2?'#fff7e5':'#142938');
    }
    path(ctx,[[cx-r,cy+r*.5],[cx+r,cy+r*.5]],orange,4);
    disc(ctx,cx+r*(2*t-1),cy+r*.5,9,orange);
  } else if(effect==='impact') {
    const u=clamp((t-.37)*1.8);
    if(!u) {
      for(const s of [-1,1]) {
        const a=cx+s*r*(1-t/.37);
        path(ctx,[[a+s*70,cy],[a,cy]],s>0?blue:orange,6);
        disc(ctx,a,cy,13,s>0?blue:orange);
      }
    } else {
      ring(cx,cy,r*u,orange);
      for(let i=0;i<48;i++) {
        const a=i*tau/48,dist=r*Math.sqrt(u)*(1+.45*Math.sin(i*17));
        const point=d=>[cx+Math.cos(a)*d,cy+Math.sin(a)*d+u*u*40];
        path(ctx,[point(dist),point(dist+12)],i%2?gold:blue,3);
      }
    }
  }
}

function motionDetails() {
  const title = $('#name');
  title.setAttribute('aria-label','George Pedder');
  let index=0;
  for (const node of [...title.childNodes]) {
    if (node.nodeType!==Node.TEXT_NODE) continue;
    const letters=[...node.textContent].map(char=>{
      const el=document.createElement('i');
      el.textContent=char;
      el.style.setProperty('--delay',`${index++*34}ms`);
      return el;
    });
    node.replaceWith(...letters);
  }
  punctuation(piano(title));
  // Reveal once. The content is visible by default, including without JS.
  const reveal = new IntersectionObserver(entries=>{
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      reveal.unobserve(entry.target);
      if ($('.still')) continue;
      const item=entry.target;
      item.animate([{opacity:0,translate:'0 32px'},{opacity:1,translate:'0 0'}],
        {duration:720,delay:item.matches('.project') ? all('.project').indexOf(item)*95 : 0,
          easing:'cubic-bezier(.17,.78,.2,1)',fill:'backwards'});
    }
  },{threshold:.08});
  all('.project,.timeline article,.block h2,.principles,.awards a,#message').forEach(el=>reveal.observe(el));
  for (const card of all('.project')) {
    const art = $('.art',card);
    const overlay=document.createElement('i');
    overlay.className='preview';
    art.append(overlay);
    card.addEventListener('pointermove',e=>{
      if (e.pointerType!=='mouse' || $('.still')) return;
      const box=card.getBoundingClientRect();
      const x=(e.clientX-box.left)/box.width-.5;
      const y=(e.clientY-box.top)/box.height-.5;
      art.style.transform=`perspective(800px) rotateY(${x*14}deg) rotateX(${-y*12}deg)`;
    });
    card.onpointerleave=()=>art.style.transform='';
  }
}

navigation();
experience();
motionDetails();
buildCV();
notebooks();
racing();
collisions();
contact();
