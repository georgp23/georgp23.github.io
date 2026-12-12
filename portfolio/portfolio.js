'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const tau = 2 * Math.PI;

// Keep the etched artwork in CPU-backed bitmaps. The browser composites the
// finished layers; thousands of static strokes don't need GPU render targets.
const bitmap = canvas => canvas.getContext('2d',{willReadFrequently:true});

// The same seed keeps the ridgelines stable through resizes and weather changes.
function randomSource(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

function path(ctx, points, color, width = 1) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function disc(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.fill();
}

// A reusable, small print texture rather than a full-screen pixel pass.
const paper = document.createElement('canvas');
paper.width = paper.height = 180;
const paperCtx = bitmap(paper);
const grain = paperCtx.createImageData(180, 180);
const grainRandom = randomSource(731);
for (let i = 0; i < grain.data.length; i += 4) {
  const tone = grainRandom() > .52 ? 255 : 0;
  grain.data.set([tone, tone, tone, grainRandom() * 34], i);
}
paperCtx.putImageData(grain, 0, 0);

function texture(ctx, alpha) {
  ctx.save();
  ctx.resetTransform();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = ctx.createPattern(paper, 'repeat');
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

const palettes = {
  Summer: ['#f8f7f2','#ff5722','#ccd3d2','#9fadb3','#748999','#435f73','#28475b','#162e41','#0f2232'],
  Autumn: ['#f8f7f2','#f27923','#e6c7a9','#c99d7e','#af785e','#8c5341','#623e36','#432f31','#251f29'],
  Winter: ['#f8f7f2','#f5ab83','#d9e3e8','#c7d4df','#adbdce','#818faa','#506780','#32495e','#1c2b43'],
  Spring: ['#f8f7f2','#ff8052','#d2dfcc','#9ebdb0','#7faba2','#467f76','#2e615c','#214641','#102f33']
};

function drawScene(canvas, controls) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(2300000 / (w * h)));
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  let ctx = bitmap(canvas);
  ctx.scale(dpr, dpr);
  const mobile = matchMedia('(max-width: 680px)').matches || document.body.classList.contains('immersed');
  const left = mobile ? -.57 : 0;
  const X = t => w * (left + t * (1 - left));
  const W = X(1) - X(0);
  const color = palettes[controls.season.value];
  const elevation = Number(controls.height.value) / 100;
  const rnd = randomSource(1927);
  const noise = Array.from({length: 2048}, () => rnd() * 2 - 1);
  function wave(x) {
    const a = Math.floor(x), t = x - a;
    return noise[a & 2047] + (noise[(a+1) & 2047] - noise[a & 2047]) * t*t*(3-2*t);
  }
  function rough(x) {
    return wave(x)*.44 + wave(x*2.4)*.28 + wave(x*5.3)*.14 + wave(x*11)*.08 + wave(x*24)*.04 + wave(x*57)*.02;
  }
  // Survey grid and registration marks.
  ctx.setLineDash([2,5]);
  for (const v of [.49,.635,.78,.925]) path(ctx, [[X(v),0],[X(v),h]], '#20394e27', .7);
  for (const v of [.15,.43,.71]) path(ctx, [[X(.4),v*h],[w,v*h]], '#20394e26', .7);
  ctx.setLineDash([]);
  for (const x of [.49,.635,.78,.925]) for (const y of [.15,.43,.71]) {
    path(ctx, [[X(x)-4,y*h],[X(x)+4,y*h]], '#253b4e80', .9);
    path(ctx, [[X(x),y*h-4],[X(x),y*h+4]], '#253b4e80', .9);
  }
  // Fine horizontal streaks break up the sun like ink on uncoated stock.
  for (const [x,y,len] of [[.54,.366,.12],[.86,.244,.12],[.61,.407,.09],[.78,.352,.11],[.435,.53,.08],[.92,.305,.13]]) {
    for (let j=0;j<26;j++) {
      const offset = rnd()-.5;
      const px = X(x + len * offset*.55);
      const py = h*y + offset * h * .022;
      path(ctx, [[px,py],[px+W*len*rnd(),py]], j%4 ? '#fffdf6ab' : '#868e9140', rnd()*.95+.2);
    }
  }

  function pine(x, base, size, ink) {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(x,base-size);
    for (const dir of [1,-1]) {
      for (let i=1;i<=13;i++) {
        const t = i/13;
        ctx.lineTo(x+dir*(.07+rnd()*.14)*t*size, base-size*(1-t));
        ctx.lineTo(x+dir*t*size*.035, base-size*(1-t+.08));
      }
      ctx.lineTo(x,base);
      ctx.moveTo(x,base-size);
    }
    ctx.fill();
  }

  // Sample a mountain silhouette, then sweep etched contour lines down its face.
  function ridge(layer, knots, amplitude, trees = 0) {
    const count = Math.ceil(w / 1.4);
    const heights = new Float32Array(count+1);
    const ink = color[layer];
    let segment = 1;
    for (let i=0;i<=count;i++) {
      const t = (i/count-left)/(1-left);
      while (knots[segment][0] < t && segment < knots.length-1) segment++;
      const [u,a] = knots[segment-1], [v,b] = knots[segment];
      const base = a + (b-a) * (t-u)/(v-u);
      const top = base + amplitude * rough(t*65+layer*44);
      heights[i] = h * (1 - (1-top) * elevation);
    }
    ctx.beginPath();
    ctx.moveTo(0,h);
    heights.forEach((y,i) => ctx.lineTo(w*i/count,y));
    ctx.lineTo(w,h);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
    if (layer <= 6) {
      ctx.save();
      ctx.clip();
      const spacing = mobile ? 2.2 : 3.1;
      const depth = Math.ceil(h*.48/spacing);
      for (let row=0;row<depth;row++) {
        const t = row / depth;
        ctx.beginPath();
        for (let i=0;i<=count;i+=2) {
          const x = i/count;
          const shift = row * spacing * (.76 + .28 * wave(x*17 + layer) + .09*wave(x*49));
          const y = heights[i] + shift + row * .15 * wave(i*.07 + t*4);
          ctx.lineTo(x*w - shift*.42, y);
        }
        ctx.strokeStyle = `rgba(248,247,242,${(.48-.32*t)*(layer===4?1:.66)})`;
        ctx.lineWidth = .65 + rnd()*.55;
        ctx.stroke();
      }
      // Parallel cuts create illuminated and shadowed facets along steep slopes.
      for (let i=0;i<count;i++) {
        const x = w*i/count, y = heights[i];
        if (y > h) continue;
        const slope = (heights[Math.min(i+6,count)] - heights[Math.max(i-6,0)]) / 17;
        const len = h * (.04 + rnd()*.18) * Math.min(1,Math.abs(slope));
        const shade = slope < 0 ? '#fffaf099' : '#0b263855';
        if (rnd() < .7) path(ctx, [[x,y],[x-len*.52,y+len*.65],[x-len*.95,y+len]],shade,.4+rnd()*.85);
      }
      ctx.restore();
    }
    if (trees) {
      for (let i=0;i<count;i++) {
        if (heights[i] > h+trees || rnd()>.66) continue;
        const size = trees * (.13 + rnd()**3 * .9) * Math.min(1,h/620);
        pine(w*i/count, heights[i]+size*.14, size, ink);
      }
    }
  }
  ridge(2, [[0,1],[.37,.69],[.48,.54],[.52,.56],[.607,.40],[.69,.49],[.82,.34],[.9,.4],[1,.29]], .048);
  ridge(3, [[0,1],[.37,.76],[.495,.62],[.57,.51],[.6,.53],[.66,.43],[.71,.49],[.9,.39],[1,.46]], .046);
  ridge(4, [[0,1.15],[.4,.84],[.57,.67],[.68,.5],[.726,.44],[.766,.34],[.785,.35],[.818,.263],[.853,.35],[.875,.38],[.9,.45],[.94,.43],[1,.51]], .064);
  ridge(5, [[0,1.12],[.36,.94],[.46,.8],[.54,.715],[.64,.65],[.72,.56],[.78,.59],[.88,.47],[.94,.51],[1,.375]], .045, 9);
  ridge(6, [[0,1.22],[.4,.97],[.52,.9],[.59,.78],[.69,.71],[.78,.655],[.89,.69],[1,.52]], .026, 19);
  finishLayer(ctx);
  const foreground = $('#forest');
  foreground.width = canvas.width;
  foreground.height = canvas.height;
  ctx = bitmap(foreground);
  ctx.scale(dpr,dpr);
  ridge(7, [[0,1.18],[.32,1.04],[.47,.96],[.57,.915],[.67,.85],[.77,.78],[.87,.735],[1,.64]], .022, 38);
  ridge(8, [[0,1.2],[.4,1.09],[.59,1.015],[.68,.96],[.75,.9],[.81,.87],[.91,.81],[1,.725]], .015, 94);
  finishLayer(ctx);
  function finishLayer(layer) {
    texture(layer,.95);
    if (mobile) return;
    const offset = Math.max(0, Math.min(.14, (1300-w)/3500));
    const fade = layer.createLinearGradient(X(.29+offset),h,X(.59+offset*.65),h*.78);
    fade.addColorStop(0,'#0000');
    fade.addColorStop(.38,'#0002');
    fade.addColorStop(.76,'#000c');
    fade.addColorStop(1,'#000');
    layer.globalCompositeOperation = 'destination-in';
    layer.fillStyle = fade;
    layer.fillRect(0,0,w,h);
  }
}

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

// Wrap particles horizontally after wind displacement so even a tall, narrow
// scene stays covered. The lower edge catches rain and sheds larger droplets.
function weather(controls) {
  const layer=$('.weather'), ctx=layer.getContext('2d');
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
    const count=Math.min(particles.length,Math.ceil(w*h*amount/(snow?1900:970)));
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
        disc(ctx,x,y,3*r,'#a3c2db99');
        disc(ctx,x,y,2.25*r,'#fff');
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
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    refresh();
  },{rootMargin:'180px'}).observe($('.hero'));
  document.addEventListener('visibilitychange',refresh);
  layer.addEventListener('contextrestored',refresh);
  return refresh;
}

function landscape() {
  const canvas = $('#terrain'), panel = $('#settings'), toggle = $('.scene-toggle');
  const controls = panel.elements;
  const refreshWeather=weather(controls);
  const scene = $('.landscape');
  const orb = $('.orb'), theme = $('.theme'), hero = $('.hero'), full = $('.immersive');
  const root = document.documentElement;
  controls.motion.defaultChecked = !reduced.matches;
  let timer, skyReady = false, sunX, sunY, drag, moved = false;
  for (let i=0;i<7;i++) {
    const bird = document.createElement('i');
    bird.style.setProperty('--i',i);
    bird.style.left = `${[2,33,46,67,84,18,100][i]}%`;
    bird.style.top = `${[45,8,78,32,54,99,21][i]}%`;
    $('.birds').append(bird);
  }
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
  theme.onclick = () => dayNight(!controls.night.checked);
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
  hero.onpointermove = e => {
    if (e.pointerType!=='mouse' || !controls.motion.checked || drag) return;
    const dx = (e.clientX/innerWidth-.5)*2;
    const dy = e.clientY/innerHeight-.5;
    scene.style.setProperty('--dx',`${dx*12}px`);
    scene.style.setProperty('--dy',`${dy*14}px`);
  };
  hero.onpointerleave = () => {
    scene.style.setProperty('--dx','0px');
    scene.style.setProperty('--dy','0px');
  };
  scene.addEventListener('click', e => {
    if (e.target.closest('button') || !controls.motion.checked) return;
    const box=scene.getBoundingClientRect();
    signal(e.clientX-box.left,e.clientY-box.top);
  });
  const car = $('.gondola');
  car.onclick = () => {
    if (car.classList.contains('riding')) return;
    car.classList.add('riding');
    setTimeout(() => {
      if (document.body.classList.contains('immersed')) immerse(false);
      $('#work').scrollIntoView({behavior:controls.motion.checked?'smooth':'instant'});
      $('.project').focus({preventScroll:true});
      car.classList.remove('riding');
    },controls.motion.checked?900:0);
  };
  function update(event) {
    const name = event?.target?.name;
    root.classList.toggle('still',!controls.motion.checked);
    if (name==='night' || !name) dayNight(controls.night.checked);
    if (name==='sunlight') sunY=undefined;
    positionSun();
    if (['rain','wind','season','motion'].includes(name)) refreshWeather();
    scene.style.setProperty('--duration', `${45/(1+controls.wind.value/12)}s`);
    if (name && !['height','season'].includes(name)) return;
    clearTimeout(timer);
    timer = setTimeout(() => drawScene(canvas, controls), 45);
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
  panel.onreset = () => { sunX=sunY=undefined; requestAnimationFrame(update); };
  new ResizeObserver(update).observe(canvas);
  new IntersectionObserver(([entry]) => {
    scene.classList.toggle('offscreen',!entry.isIntersecting);
  }).observe(canvas);
  update();
}

function signal(x,y) {
  const trails = $('.trails');
  const spark = document.createElement('i');
  spark.className='signal';
  spark.style.left=`${x}px`;
  spark.style.top=`${y}px`;
  for (let i=0;i<22;i++) {
    const ray = document.createElement('b');
    ray.style.setProperty('--angle',`${i*360/22}deg`);
    ray.style.setProperty('--length',`${30+Math.random()*85}px`);
    spark.append(ray);
  }
  if (trails.childElementCount>=5) trails.firstElementChild.remove();
  trails.append(spark);
  setTimeout(()=>spark.remove(),1700);
}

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
  function rect(x,y,w,h,c,r=3) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill();
  }
  const dark='#152231', white='#fff3da';
  rect(-152,-12,286,24,dark);
  for (const side of [-1,1]) {
    ctx.save(); ctx.scale(1,side);
    for (const axle of [-94,88]) {
      path(ctx,[[axle-22,0],[axle,52],[axle+25,0]],dark,6);
      rect(axle-24,36,48,29,dark,7);
      for (let n=0;n<3;n++) rect(axle-21,42+n*7,42,1,'#687177');
    }
    rect(-54,0,99,40,white,12);
    rect(-35,28,70,5,'#fc5929');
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
  disc(ctx,13,0,12,'#ff5728');
  rect(17,-10,5,20,dark);
  rect(-107,-5,63,10,'#f05b32');
});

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

landscape();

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

function notebooks() {
  for (const dialog of all('dialog')) {
    const close = document.createElement('button');
    close.className = 'close';
    close.setAttribute('aria-label','Close');
    close.innerHTML = '<svg><use href="#close"/></svg>';
    close.onclick = () => dialog.close();
    dialog.prepend(close);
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

// All views use the same arc-length samples. Positive offsets are to the
// driver's right, including when the car travels left across the map.
function buildCircuit() {
  const course = document.createElementNS('http://www.w3.org/2000/svg','path');
  const route='M135 66C0 63 14 330 169 278L313 227C385 200 459 342 552 236C645 130 536 23 463 77C337 183 269 70 135 66Z';
  course.setAttribute('d',route);
  const length = course.getTotalLength();
  const track = new Path2D(route);
  const count = 640;
  const at = i => samples[(i%count+count)%count];
  const samples = Array.from({length:count},(_,i)=>{
    const {x,y} = course.getPointAtLength(length*i/count);
    return {x,y};
  });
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
  function map(ctx,t,index) {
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
      ctx.fillStyle=ink;ctx.beginPath();ctx.roundRect(-37,-19,74,38,8);ctx.fill();
      ctx.fillStyle='#142535';ctx.fillRect(-21,-15,42,30);
      ctx.fillStyle=ink;ctx.fillRect(-14,-13,24,26);
      ctx.fillStyle='white';ctx.fillRect(30,-15,5,10);ctx.fillRect(30,5,5,10);
      ctx.fillStyle='#ee3720'; ctx.fillRect(-36,-14,4,9);ctx.fillRect(-36,5,4,9);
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

function recommendations() {
  const ranking = $('#ranking');
  const drinks = ['Cold brew','Espresso','Matcha','Green tea','Decaf'].map((name,index) => {
    const row = document.createElement('div');
    const score = document.createElement('meter');
    score.setAttribute('aria-label',`${name} score`);
    score.max = 100;
    const label = document.createElement('b');
    label.textContent = name;
    const glass=document.createElement('i');
    glass.className='glass';
    glass.setAttribute('aria-hidden','true');
    row.style.setProperty('--brew',['#e39561','#b56643','#9bc579','#c3d782','#d49d76'][index]);
    row.append(glass,label,score);
    const stars = [];
    for (let n=1;n<=5;n++) {
      const star = document.createElement('button');
      star.setAttribute('aria-label',`${name}: ${n} out of 5`);
      star.onclick = () => {
        const positions = drinks.map(({row}) => [row,row.getBoundingClientRect().top]);
        score.value = Math.max(1, Math.min(99, score.value + 8*(n-3)));
        stars.forEach((el,i) => { el.textContent = i<n ? '★' : '☆'; });
        render();
        if (!$('.still')) {
          for (const [el,top] of positions) {
            const shift=top-el.getBoundingClientRect().top;
            if (shift) el.animate([{transform:`translateY(${shift}px)`},{transform:'none'}],
              {duration:510,easing:'cubic-bezier(.16,.9,.24,1.15)'});
          }
          star.animate([{scale:1},{scale:1.9},{scale:1}],{duration:400});
          glass.animate([{rotate:'0deg'},{rotate:'-17deg'},{rotate:'10deg'},{rotate:'-6deg'},{rotate:'0deg'}],
            {duration:720,easing:'ease-out'});
          for(let j=0;j<9;j++) {
            const bubble=document.createElement('i');
            glass.append(bubble);
            bubble.animate([{translate:'0 0',opacity:1},{translate:`${(j-4)*5}px ${-22-Math.random()*33}px`,opacity:0}],
              {duration:570,delay:j*33,fill:'both',easing:'ease-out'}).onfinish=()=>bubble.remove();
          }
        }
        if (name==='Espresso' && n===5) caffeinate();
        star.focus({preventScroll:true});
      };
      row.append(star);
      stars.push(star);
    }
    return {row,score,stars,initial:[84,78,72,61,42][index]};
  });
  function render() {
    drinks.sort((a,b) => b.score.value - a.score.value);
    for (const {row,score} of drinks) {
      row.style.setProperty('--level',`${score.value}%`);
      ranking.append(row);
    }
  }
  function reset() {
    for (const {score,initial,stars} of drinks) {
      score.value = initial;
      stars.forEach(el => { el.textContent = '☆'; });
    }
    render();
  }
  $('.drinks > button').onclick = reset;
  reset();
}

function contact() {
  const form = $('#message');
  const button = $('button',form);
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
      form.reset();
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

  const scope = $('.scope');
  let aimedAt;
  all('.awards a').forEach((award,index) => {
    const aim = () => {
      if (aimedAt===index) return;
      aimedAt=index;
      scope.style.setProperty('--angle', `${index*21-64}deg`);
      if ($('.still')) return;
      $('.sight',scope).animate([{opacity:0},{opacity:1,offset:.45},{opacity:0}],{duration:1250});
      $('.orbit-ring',scope).animate([{strokeDashoffset:355},{strokeDashoffset:0}],{duration:900});
    };
    // Scrolling to a keyboard-focused award can move others under a stationary pointer.
    award.addEventListener('pointermove',aim);
    award.addEventListener('focus',aim);
  });
}

function piano(title) {
  const toggle=$('.piano'), keys=all('i',title);
  const notes=['C3','E3','G3','A3','C4','D4','E4','G4','A4','C5','D5','E5'];
  const frequencies=[48,52,55,57,60,62,64,67,69,72,74,76].map(midi=>440*2**((midi-69)/12));
  const chart=document.createElement('canvas'),ctx=chart.getContext('2d');
  chart.className='note-waves';
  chart.setAttribute('aria-hidden','true');
  const voices=new Map();
  let frame;
  const Audio=window.AudioContext || window.webkitAudioContext;
  let audio,master,muted=false,previous;
  const inks=['#ff612a','#ffb343','#42baca'];
  toggle.hidden=!Audio;
  function enable(hover=false) {
    if(!Audio || muted) return;
    if(!audio) {
      audio=new Audio();
      master=audio.createDynamicsCompressor();
      master.threshold.value=-14;
      master.ratio.value=5;
      master.attack.value=.003;
      master.connect(audio.destination);
    }
    if(audio.state!=='running') {
      if(hover && !navigator.userActivation?.hasBeenActive) return;
      audio.resume().catch(()=>{});
    }
    toggle.setAttribute('aria-pressed','true');
    toggle.title='Mute piano';
  }
  function highlight(letters) {
    if($('.still') || $('dialog[open]')) return;
    letters.forEach(key=>key.classList.remove('playing'));
    void title.offsetWidth;
    for(const key of letters) {
      key.classList.add('playing');
      key.animate([{translate:'0 0'},{translate:'0 -8%',color:'var(--orange)',offset:.25},{translate:'0 0'}],{duration:530});
    }
  }
  // One viewport spans 3.43 m of air. Expand the envelope, never the spacing
  // between crests. Phase travels at 1/200 speed to avoid temporal aliasing.
  function plot() {
    const width=innerWidth,scale=Math.min(devicePixelRatio,2);
    if(chart.width!==Math.round(width*scale) || chart.height!==Math.round(180*scale)) {
      chart.width=Math.round(width*scale);chart.height=Math.round(180*scale);
      ctx.setTransform(scale,0,0,scale,0,0);
    }
    const still=!!$('.still'),first=voices.values().next().value;
    const origin=first.origin.getBoundingClientRect();
    const cx=origin.left+origin.width*.63,cy=90;
    chart.style.top=`${origin.top+origin.height*.77-cy}px`;
    ctx.clearRect(0,0,width,180);
    const now=performance.now();
    let k=0;
    for(const [i,voice] of voices) {
      const wavelength=343/frequencies[i];
      const elapsed=still ? 0 : Math.max(0,voice.bus ? audio.currentTime-voice.start :
        (now-voice.created)/1000)/200;
      const t=still ? .5 : Math.min(1,(now-voice.created)/1800);
      const size=voice.held ? Math.min(1,t*6) : Math.sin(Math.PI*t);
      const reach=width*Math.sqrt(voice.held ? Math.min(.62,t*3) : t);
      if(!reach) continue;
      const amplitude=size*(voices.size===1?33:15+8*(k%5));
      ctx.beginPath();
      for(let x=Math.max(0,cx-reach);x<=Math.min(width,cx+reach);x+=2) {
        const phase=tau*(3.43*(x-cx)/width/wavelength-frequencies[i]*elapsed);
        const taper=Math.cos(Math.PI*(x-cx)/(2*reach));
        ctx.lineTo(x,cy+Math.sin(phase)*amplitude*taper);
      }
      ctx.strokeStyle=inks[k++%3];ctx.lineWidth=voices.size>5?1.45:2;ctx.stroke();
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
    if(!still) frame=requestAnimationFrame(plot);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if(!voices.size) return chart.remove();
    const parent=$('dialog[open]') || document.body;
    if(chart.parentNode!==parent) parent.append(chart);
    plot();
  }
  function release(i) {
    const voice=voices.get(i);
    if(!voice) return;
    clearTimeout(voice.timer);
    if(voice.bus) {
      const now=audio.currentTime;
      voice.bus.gain.setTargetAtTime(0,now,.025);
      voice.strings.forEach(string=>string.stop(now+.18));
    }
    keys[i].ariaPressed='false';
    voices.delete(i);
  }
  function silence() {
    for(const i of voices.keys()) release(i);
    sync();
  }
  function sound(i,held,start,dot=null) {
    release(i);
    const origin=dot || (held ? $('.dot',title) : keys[i]);
    const voice={start,held,origin,chord:!!dot,strings:[],created:performance.now()};
    voices.set(i,voice);
    keys[i].ariaPressed=String(held);
    if(!held) voice.timer=setTimeout(()=>{ release(i);sync(); },1800);
    if(!audio || muted || toggle.getAttribute('aria-pressed')!=='true') return;
    voice.bus=audio.createGain();
    voice.bus.connect(master);
    const hz=frequencies[i],volume=dot ? .21 : 1;
    // Keep the piano attack and let only the lower partials sustain.
    for(const [ratio,level,decay] of [[1,.105,1.8],[1.002,.048,1.4],[2.001,.054,.95],[3.004,.024,.6],[4.01,.019,.31],[6.04,.016,.12]]) {
      const string=audio.createOscillator(), env=audio.createGain();
      string.frequency.value=hz*ratio;
      const sustain=held && ratio<=2.01;
      env.gain.setValueAtTime(0,start);
      env.gain.linearRampToValueAtTime(level*volume,start+.006);
      env.gain.exponentialRampToValueAtTime(sustain?level*.36:.0001,start+decay);
      string.connect(env).connect(voice.bus);
      string.start(start);
      if(sustain) voice.strings.push(string);
      else string.stop(start+decay);
    }
  }
  function preview(i) {
    if(i<0 || voices.size>1 || [...voices.values()].some(v=>v.held) || muted) return;
    silence();
    highlight([keys[i]]);
    sound(i,false,audio?.currentTime ?? 0);
    sync();
  }
  function latch(i) {
    if(muted) muted=false;
    enable();
    for(const [j,voice] of voices) if(!voice.held) release(j);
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
      if(e.pointerType!=='mouse') return;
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
    if(e.pointerType==='mouse' || !e.buttons) return;
    const key=document.elementFromPoint(e.clientX,e.clientY);
    if(key!==previous) preview(keys.indexOf(key));
    previous=key;
  };
  toggle.onclick=()=>{
    muted=toggle.getAttribute('aria-pressed')==='true';
    if(muted) {
      silence();
      toggle.setAttribute('aria-pressed','false');
      toggle.title='Enable piano · Hover or tap the letters';
    } else {
      enable();preview(4);
    }
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape') silence();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden) silence();});
  window.addEventListener('pagehide',silence);
  new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting && chart.parentNode===document.body) silence();
  }).observe(title);
  for(const dialog of all('dialog')) {
    dialog.addEventListener('beforetoggle',silence);
    dialog.addEventListener('close',()=>{if(dialog.contains(chart)) silence();});
  }
  // One audio clock edge for the entire chord, with headroom for all 12 voices.
  let lastChord=-Infinity;
  return dot => {
    if (performance.now()-lastChord<180) return;
    lastChord=performance.now();
    silence();enable();
    const when=(audio?.currentTime ?? 0)+.035;
    keys.forEach((_,i)=>sound(i,false,when,dot));
    sync();
    highlight(keys);
  };
}

// Each cover supplies nine actual pieces of artwork to the arcade.
function projectBreak() {
  const dialog=$('#breaker'),canvas=$('canvas',dialog),ctx=canvas.getContext('2d');
  const button=$('.transport button',dialog),status=$('output',dialog);
  const covers=all('.art canvas'),inks=['#ff7841','#68cfff','#8ce0ab'];
  let frame,last,state,tiles,ball,paddle,trail,shards,boosts,wide,lives,score,direction;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  function serve() {
    paddle=300;direction=wide=0;
    ball={x:300,y:329,vx:153,vy:-232};
    trail=[];boosts=[];
  }
  function reset() {
    lives=3;score=0;shards=[];tiles=[];
    covers.forEach((art,k)=>{
      for(let j=0;j<3;j++) for(let i=0;i<3;i++) {
        tiles.push({art,k,i,j,x:14+k*194+i*62,y:56+j*45,alive:true});
      }
    });
    serve();
  }
  function draw() {
    ctx.setTransform(2,0,0,2,0,0);
    ctx.fillStyle='#0c1829';ctx.fillRect(0,0,600,420);
    for(let i=0;i<=600;i+=25) {
      path(ctx,[[i,0],[i,420]],'#9bcaff0e');
      if(i<420) path(ctx,[[0,i],[600,i]],'#9bcaff0e');
    }
    ctx.font='bold 18px monospace';ctx.textAlign='center';
    ['01 / RACING','02 / MAPS','03 / COFFEE'].forEach((name,k)=>{
      ctx.fillStyle=inks[k];ctx.fillText(name,105+194*k,34);
    });
    for(const {art,k,i,j,x,y,alive} of tiles) {
      if(!alive) continue;
      ctx.drawImage(art,i*art.width/3,j*art.height/3,art.width/3,art.height/3,x,y,59,42);
      ctx.fillStyle=inks[k];ctx.fillRect(x,y+40,59,2);
    }
    for(const p of shards) {
      ctx.globalAlpha=p.life;
      ctx.fillStyle=inks[p.k];ctx.fillRect(p.x,p.y,5,5);
    }
    ctx.globalAlpha=1;
    for(const p of boosts) {
      disc(ctx,p.x,p.y,13,'#ffdb86');
      ctx.fillStyle='#172536';ctx.fillText('↔',p.x,p.y+5);
    }
    trail.forEach((p,i)=>disc(ctx,p.x,p.y,i*.37,'#ff713958'));
    ctx.save();
    ctx.shadowBlur=24;ctx.shadowColor='#ff783b';
    disc(ctx,ball.x,ball.y,9,'#ff782f');disc(ctx,ball.x,ball.y,5,'#fff2be');
    const width=wide>0?154:103;
    ctx.shadowColor='#72e1ff';ctx.fillStyle=wide>0?'#ffdb86':'#b9f3ff';
    ctx.beginPath();ctx.roundRect(paddle-width/2,372,width,13,7);ctx.fill();
    ctx.restore();
    for(let i=0;i<lives;i++) disc(ctx,22+i*16,402,5,'#ff8047');
    ctx.textAlign='right';ctx.fillStyle='#dae4ed';ctx.font='bold 15px monospace';
    ctx.fillText(`${score} / 27`,584,408);
    if(state!=='playing') {
      ctx.fillStyle='#122639ee';ctx.fillRect(0,229,600,64);
      ctx.fillStyle='white';ctx.font='bold 23px monospace';ctx.textAlign='center';
      ctx.fillText({ready:'TAP TO LAUNCH',paused:'PAUSED',won:'ALL PROJECTS CLEARED',lost:'GAME OVER'}[state],300,270);
    }
  }
  function setState(next) {
    cancelAnimationFrame(frame);
    state=next;direction=0;
    button.textContent={ready:'Play',playing:'Pause',paused:'Resume',won:'Play again',lost:'Try again'}[state];
    status.value=`${score} / 27 · ${lives} ${lives===1?'life':'lives'}`;
    draw();
    if(state==='playing') {
      last=performance.now();
      frame=requestAnimationFrame(run);
      canvas.focus({preventScroll:true});
    }
  }
  function step(dt) {
    wide=Math.max(0,wide-dt);
    const half=wide>0?77:51.5;
    paddle=clamp(paddle+direction*425*dt,half,600-half);
    for(const p of boosts) {
      p.y+=dt*154;
      if(Math.abs(p.y-375)<10 && Math.abs(p.x-paddle)<half+8) {
        wide=6;p.y=450;
      }
    }
    boosts=boosts.filter(p=>p.y<430);
    for(const p of shards) {
      p.x+=dt*p.vx;p.y+=dt*p.vy;p.vy+=480*dt;p.life-=1.7*dt;
    }
    shards=shards.filter(p=>p.life>0);
    const b=ball,oldX=b.x;
    b.x+=b.vx*dt;b.y+=b.vy*dt;
    if(b.x<9 || b.x>591) {b.x=clamp(b.x,9,591);b.vx*=-1;}
    if(b.y<9) {b.y=9;b.vy=Math.abs(b.vy);}
    if(b.vy>0 && b.y>=363 && b.y<=378 && Math.abs(b.x-paddle)<half+8) {
      const angle=clamp((b.x-paddle)/half,-1,1)*1.13;
      const speed=288+score*5;
      b.y=362;b.vx=speed*Math.sin(angle);b.vy=-speed*Math.cos(angle);
    }
    if(b.y>432) {
      if(--lives===0) return setState('lost');
      serve();status.value=`${score} / 27 · ${lives} left`;return;
    }
    for(const tile of tiles) {
      const {x,y,k}=tile;
      if(!tile.alive || b.x<x-9 || b.x>x+68 || b.y<y-9 || b.y>y+51) continue;
      tile.alive=false;
      if(oldX<x-9 || oldX>x+68) b.vx*=-1;
      else b.vy*=-1;
      score++;
      status.value=`${score} / 27 · ${lives} left`;
      if(score%4===1) boosts.push({x:x+30,y:y+20});
      for(let j=0;j<13;j++) shards.push({x:x+30,y:y+20,k,life:1,vx:Math.random()*280-140,vy:Math.random()*260-175});
      if(score===tiles.length) setState('won');
      break;
    }
  }
  function run(now) {
    // Substep so the ball can't jump through the paddle on slower machines.
    let dt=clamp((now-last)/1000,0,.05);last=now;
    while(dt>0 && state==='playing') {
      const slice=Math.min(dt,1/120);step(slice);dt-=slice;
    }
    if(state!=='playing') return;
    trail.push({x:ball.x,y:ball.y});if(trail.length>17) trail.shift();
    draw();frame=requestAnimationFrame(run);
  }
  button.onclick=()=>{
    if(state==='won' || state==='lost') reset();
    setState(state==='playing'?'paused':'playing');
  };
  canvas.onpointermove=e=>{
    if(state!=='playing') return;
    const box=canvas.getBoundingClientRect();
    paddle=(e.clientX-box.left)*600/box.width;
  };
  canvas.onpointerdown=e=>{
    if(state!=='playing') button.click();
    canvas.setPointerCapture(e.pointerId);
    canvas.onpointermove(e);
  };
  canvas.onkeydown=e=>{
    if(e.key==='ArrowLeft' || e.key==='ArrowRight') {
      e.preventDefault();direction=e.key==='ArrowLeft'?-1:1;
    } else if(e.code==='Space' && !e.repeat) {e.preventDefault();button.click();}
  };
  canvas.onkeyup=canvas.onblur=()=>{direction=0;};
  dialog.addEventListener('close',()=>cancelAnimationFrame(frame));
  document.addEventListener('visibilitychange',()=>{
    if(dialog.open && document.hidden && state==='playing') setState('paused');
  });
  return ()=>{dialog.showModal();dialog.scrollTop=0;reset();setState('ready');};
}

function careerExpress() {
  const dialog=$('#rail'),canvas=$('canvas',dialog),ctx=canvas.getContext('2d');
  const button=$('.transport button',dialog), scrub=$('input',dialog);
  const stops=all('.timeline article').reverse().map(article=>({
    name:$('h3',article).textContent.replace(' ↗',''),
    date:$('small',article).textContent,detail:$('p',article).textContent
  }));
  const last=stops.length-1,seconds=5;
  let frame,previous,time=0,current=-1;
  const controls=stops.map(({name,date},i)=>{
    const station=document.createElement('button');
    station.textContent=String(i+1).padStart(2,'0');
    station.title=`${name} · ${date}`;
    station.setAttribute('aria-label',station.title);
    station.onclick=()=>seek(i*seconds);
    $('.stations',dialog).append(station);
    return station;
  });
  const rnd=randomSource(77);
  const stars=Array.from({length:110},()=>[rnd()*600,rnd()*146,.4+rnd()*1.3]);
  const trees=Array.from({length:51},()=>20+rnd()*50);
  function rect(x,y,w,h,ink) {
    ctx.fillStyle=ink;ctx.fillRect(x,y,w,h);
  }
  function draw() {
    ctx.setTransform(2,0,0,2,0,0);
    const progress=time/(last*seconds),index=Math.min(last,Math.floor(time/seconds+.001));
    if(index!==current) {
      current=index;
      const {name,date,detail}=stops[index];
      $('h3',dialog).textContent=name;
      $('p',dialog).textContent=detail;
      $('output',dialog).value=date;
      controls.forEach((el,i)=>el.setAttribute('aria-current',String(i===index)));
    }
    scrub.value=progress*1000;
    const blue='#142638',red='#e74b25',cream='#ffedb9';
    const night=Math.max(0,Math.min(1,(progress-.54)*2.6));
    const sky=ctx.createLinearGradient(0,0,0,240);
    sky.addColorStop(0,'#74b4ce');sky.addColorStop(.67,'#ffcd93');sky.addColorStop(1,'#f48762');
    rect(0,0,600,330,sky);
    ctx.globalAlpha=night;
    const dusk=ctx.createLinearGradient(0,0,0,220);
    dusk.addColorStop(0,'#051028');dusk.addColorStop(.55,'#364376');dusk.addColorStop(1,'#e47c58');
    rect(0,0,600,330,dusk);
    for(const [x,y,r] of stars) disc(ctx,x,y,r,cream);
    disc(ctx,462,139-night*78,32,'#fff1c7');
    ctx.globalAlpha=1-night;
    disc(ctx,390-244*progress,137-86*Math.sin(progress*Math.PI*1.35),43,'#fff6c2');
    ctx.globalAlpha=1;
    for(let i=0;i<3;i++) {
      const ridge=[[-5,330]];
      for(let x=-5;x<=605;x+=5) {
        const p=x+time*(i+1)**2*3;
        ridge.push([x,117+i*39+Math.sin(p*.021+i)*24+Math.cos(p*.036)*12+Math.sin(p*.11)*4]);
      }
      ridge.push([605,330]);
      polygon(ctx,ridge,['#b78174','#58687a','#345464'][i]);
      ctx.globalAlpha=night*.63;
      polygon(ctx,ridge,blue);ctx.globalAlpha=1;
    }
    const travel=time*94;
    for(let i=0;i<44;i++) {
      const x=i*15-travel*.51%15;
      const high=trees[(i+Math.floor(travel*.51/15))%trees.length];
      polygon(ctx,[[x-17,238],[x,238-high],[x+17,238]],'#1c3d47');
    }
    // Masonry, sleepers and wheels share the same distance, including on a seek.
    for(let x=-100-travel%103;x<620;x+=103) {
      ctx.beginPath();ctx.moveTo(x,230);ctx.lineTo(x+104,230);ctx.lineTo(x+104,330);
      ctx.lineTo(x+93,330);ctx.arc(x+52,295,41,0,Math.PI,true);
      ctx.lineTo(x+11,330);ctx.lineTo(x,330);ctx.closePath();
      ctx.fillStyle=blue;ctx.fill();
      ctx.beginPath();ctx.arc(x+52,295,45,Math.PI,tau);ctx.lineWidth=3;ctx.strokeStyle='#475364';ctx.stroke();
      rect(x,260,4,70,'#394b58');
    }
    rect(0,228,600,13,'#2c3843');rect(0,228,600,2,'#d89665');
    for(let x=-travel%16;x<600;x+=16) rect(x,234,10,3,'#79645b');
    const engine=353+65*progress;
    ctx.save();ctx.translate(engine,0);
    for(let i=0;i<19;i++) {
      const age=(time*.48+i/19)%1;
      ctx.globalAlpha=.65*(1-age);
      disc(ctx,79-207*age,158-112*age+7*Math.sin(16*age),5+24*age,'#fff6da');
    }
    ctx.globalAlpha=1;
    function wheel(x,radius) {
      const y=228-radius;
      disc(ctx,x,y,radius,'#101d2a');disc(ctx,x,y,radius-2,'#bd4326');
      for(let i=0;i<8;i++) {
        const a=travel/radius+i*tau/8;
        path(ctx,[[x,y],[x+Math.cos(a)*(radius-3),y+Math.sin(a)*(radius-3)]],blue,2);
      }
      disc(ctx,x,y,3,cream);
    }
    for(let x=-480;x< -20;x+=148) {
      rect(x,180,142,32,'#904033');rect(x,180,142,5,'#e8ae6a');
      rect(x-2,175,146,6,blue);rect(x,207,150,7,blue);
      for(let j=0;j<8;j++) {
        rect(x+j*17+5,187,12,13,night>.45?'#ffe29b':'#b3d4db');
        rect(x+j*17+5,187,12,3,'#415368');
      }
      wheel(x+15,9);wheel(x+122,9);
    }
    rect(-36,162,50,45,red);rect(-41,157,60,7,blue);
    rect(-29,169,15,17,cream);rect(-10,169,15,17,cream);
    rect(14,179,81,26,blue);rect(14,184,81,3,'#556375');
    for(const x of [25,56,86]) rect(x,178,4,26,'#df9856');
    rect(71,160,15,20,blue);rect(67,155,23,7,blue);rect(69,162,19,3,red);
    rect(36,170,15,10,blue);rect(-40,202,146,8,red);
    polygon(ctx,[[91,208],[102,208],[115,224],[94,224]],red);
    ctx.font='bold 13px monospace';ctx.fillStyle=cream;ctx.fillText('GP',-22,199);
    wheel(-20,11);wheel(12,16);wheel(50,16);wheel(82,10);
    const dx=Math.cos(travel/16)*8,dy=Math.sin(travel/16)*8;
    path(ctx,[[12+dx,212+dy],[50+dx,212+dy],[77,203]],'#ead8bc',3);
    disc(ctx,97,187,5,cream);
    ctx.globalAlpha=.15+.24*night;
    polygon(ctx,[[97,184],[260,149],[260,225],[97,190]],cream);
    ctx.restore();
    // Each passing station has its own enamel number plate.
    const sign=475-(time%seconds)*138;
    rect(sign,248,6,95,'#101e2b');
    rect(sign-32,258,70,36,cream);rect(sign-29,261,64,30,'#19384a');
    ctx.fillStyle=cream;ctx.font='bold 19px monospace';
    ctx.fillText(`GP ${String(index+1).padStart(2,'0')}`,sign-25,282);
    rect(14,14,110,29,'#102334ce');ctx.fillStyle=cream;ctx.font='bold 14px monospace';
    ctx.fillText(`STOP ${index+1} / ${stops.length}`,26,34);
  }
  function seek(value) {
    cancelAnimationFrame(frame);frame=0;time=value;
    button.textContent=time>=last*seconds?'Replay':'Play';draw();
  }
  function run(now) {
    time+=Math.max(0,Math.min(.08,(now-previous)/1000));previous=now;
    if(time>=last*seconds) return seek(last*seconds);
    draw();frame=requestAnimationFrame(run);
  }
  button.onclick=()=>{
    if(frame) return seek(time);
    if(time>=last*seconds) time=0;
    previous=performance.now();button.textContent='Pause';frame=requestAnimationFrame(run);
  };
  scrub.oninput=()=>seek(Number(scrub.value)/1000*last*seconds);
  dialog.addEventListener('close',()=>{cancelAnimationFrame(frame);frame=0;});
  document.addEventListener('visibilitychange',()=>{if(document.hidden && frame) seek(time);});
  return ()=>{
    dialog.showModal();dialog.scrollTop=0;seek(0);
    if(!$('.still')) button.click();
  };
}

// The periods share one short-lived drawing surface. Mount it in the current
// dialog when necessary so the trail appears above the browser's modal layer.
function punctuation(chord) {
  const colors={Languages:'#e66833',ML:'#009c94',Data:'#478ddc',LLMs:'#a071d8',Tooling:'#c8981d'};
  for(const [kind,ink] of Object.entries(colors)) {
    const label=document.createElement('span');
    label.textContent=kind;
    label.style.setProperty('--kind',ink);
    $('.skill-key').append(label);
    for(const tag of all(`#skills [data-kind="${kind}"]`)) {
      tag.style.setProperty('--kind',ink);
      tag.title=kind;
    }
  }
  const arcade=projectBreak(), train=careerExpress();
  const actions=[
    ['.logo','Launch a miniature solar system','orbit'],
    ['#name','Play all 12 notes together','chord'],
    ['#work','Play Project Break','projects'],
    ['#experience','Ride the Career Express','timeline'],
    ['#about','Connect the skills','skills'],
    ['#credentials','Draw a constellation','stars'],
    ['#contact','Launch a paper plane','plane'],
    ['#race-title','Wave the chequered flag','flag'],
    ['#map-title','Collide two comets','impact'],
    ['#coffee-title','Pour a latte heart','heart'],
    ['#cv-title','Play all 12 notes together','chord'],
    ['#flight-title','Launch a meteor shower','meteors'],
    ['.timeline article','Summon a tiny storm','storm']
  ];
  const stage=document.createElement('canvas');
  stage.className='dot-stage';
  stage.setAttribute('aria-hidden','true');
  const ctx=stage.getContext('2d');
  let frame, timer;
  function clear() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    stage.remove();
  }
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
    button.onclick=()=>{
      clear();
      if(effect==='chord') return chord(button);
      if(effect==='projects') return arcade();
      if(effect==='timeline') return train();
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
    const start=performance.now();
    const duration=effect==='orbit'?3200:2200;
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
  function star(a,b,size,color) {
    polygon(ctx,[[a-size,b],[a-2,b-2],[a,b-size],[a+2,b-2],[a+size,b],[a+2,b+2],[a,b+size],[a-2,b+2]],color);
  }
  if(t<.3) ring(x,y,4+110*t,orange,3-9*t);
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
  } else if(effect==='orbit') {
    const a=x+75*clamp(t*6),b=y+60*clamp(t*6);
    disc(ctx,a,b,14,orange);
    for(let i=1;i<=4;i++) {
      const angle=t*tau*(5-i)+i;
      ctx.save();ctx.translate(a,b);ctx.rotate(-.5);
      ctx.beginPath();ctx.ellipse(0,0,27*i,11*i,0,0,tau);
      ctx.strokeStyle='#f2835599';ctx.lineWidth=1.4;ctx.stroke();
      disc(ctx,27*i*Math.cos(angle),11*i*Math.sin(angle),3+i,[orange,blue,gold,orange,'#8496bb'][i]);
      ctx.restore();
    }
  } else if(effect==='stars' || effect==='heart') {
    const heart=effect==='heart';
    const points=heart ? Array.from({length:91},(_,i)=>{
      const a=i*tau/90;
      return [16*Math.sin(a)**3,-13*Math.cos(a)+5*Math.cos(2*a)+2*Math.cos(3*a)+Math.cos(4*a)];
    }) : [[-3,-7],[-12,-7],[-16,-2],[-15,5],[-11,8],[-4,7],[-4,1],[-9,1],[2,8],[2,-7],[11,-7],[15,-3],[13,1],[2,1]];
    const visible=points.slice(0,1+Math.floor(clamp(t*1.65)*points.length))
      .map(([a,b])=>[cx+a*r/17,cy+b*r/22]);
    path(ctx,visible,'#13273999',6);
    path(ctx,visible,heart?'#ffc991':orange,3);
    if(!heart) visible.forEach(([a,b],i)=>star(a,b,7+3*Math.sin(i+t*15),i%2?blue:gold));
    else for(let i=1;i<=3;i++) {
      const f=1-i*.21;
      path(ctx,visible.map(([a,b])=>[cx+(a-cx)*f,cy+(b-cy)*f]),[orange,gold,'#bd7c51'][i-1],4);
    }
    disc(ctx,...visible.at(-1),6,orange);
  } else if(effect==='plane') {
    const route=u=>[x+(w-x+50)*u-r*.65*Math.sin(u*tau*2),y-105*Math.sin(u*Math.PI)+56*Math.sin(u*tau*2)];
    const [a,b]=route(t),[c,d]=route(t+.001);
    ctx.setLineDash([6,7]);
    path(ctx,Array.from({length:100},(_,i)=>route(t*i/99)),gold,2);
    ctx.translate(a,b);ctx.rotate(Math.atan2(d-b,c-a));
    polygon(ctx,[[-22,-14],[28,0],[-22,14],[-12,0]],'#fff4d2');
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
  } else if(effect==='storm') {
    const a=x+65,b=Math.max(45,y-55);
    for(let i=0;i<3;i++) disc(ctx,a+(i-1)*31,b+(i%2?-14:0),25+i*2,'#54758e');
    for(let i=0;i<24;i++) {
      const dx=a-45+i*4,dy=b+24+(t*240+i*17)%65;
      path(ctx,[[dx,dy],[dx-4,dy+10]],blue,2);
    }
    if(t>.22) polygon(ctx,[[a,b],[a+19,b],[a+3,b+27],[a+17,b+27],[a-19,b+72],[a-7,b+35],[a-21,b+35]],gold);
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
  } else {
    for(let i=0;i<22;i++) {
      const f=(t+i*.37)%1,a=w*((i*.618)%1)+110-f*250,b=cy-125+f*285;
      path(ctx,[[a+38,b-43],[a,b]],i%2?gold:blue,2);
      star(a,b,9,orange);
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

// The three discoveries work with either touch or a keyboard.
const discoveries = new Set();
let hintTimer;
function found(id) {
  const clues = ['Three taps on a familiar pair of initials.', 'A perfect shot of espresso.', 'Look closer at the telescope.'];
  const names = ['Close encounters', 'The night shift', 'Night flight'];
  discoveries.add(id);
  const toast=$('.discovery');
  const clue=clues.find((_,i)=>!discoveries.has(i));
  toast.textContent=`${discoveries.size}/3 · ${names[id]}  —  ${clue || 'All secrets found!'}`;
  ($('dialog[open]') || document.body).append(toast);
  toast.hidden=false;
  clearTimeout(hintTimer);
  hintTimer=setTimeout(()=>{ toast.hidden=true; document.body.append(toast); },4200);
}

let brewTimer;
function caffeinate() {
  const cat=$('.barista');
  cat.hidden=false;
  clearTimeout(brewTimer);
  brewTimer=setTimeout(()=>cat.hidden=true,4100);
  found(1);
}

function secrets() {
  const brand=$('.logo'), car=$('.gondola'), visitor=$('.visitor');
  let taps=0, lastTap=0;
  brand.addEventListener('click',event=>{
    const now=performance.now();
    taps = now-lastTap<850 ? taps+1 : 1;
    lastTap=now;
    if (taps<3 || visitor.classList.contains('arrived')) return;
    event.preventDefault();
    taps=0;
    found(0);
    if (!$('.night')) $('.theme').click();
    car.classList.add('captured');
    const scene=$('.landscape');
    scene.scrollIntoView({block:'end',behavior:$('.still')?'instant':'smooth'});
    const align = new ResizeObserver(()=>{
      const bounds=scene.getBoundingClientRect(), box=car.getBoundingClientRect();
      visitor.style.left=`${(box.left+box.width/2-bounds.left)/bounds.width*100}%`;
      visitor.style.top=`${(box.top-bounds.top)/bounds.height*100}%`;
    });
    align.observe(scene);
    visitor.classList.add('arrived');
    setTimeout(()=>{
      align.disconnect();
      visitor.classList.remove('arrived');
      car.classList.remove('captured');
    },6500);
  });
  const flight=$('#flight');
  function launch() {
    if ($('dialog[open]') || document.body.classList.contains('immersed')) return;
    flight.showModal();
    found(2);
  }
  $('.observatory').onclick=launch;
  const sequence=['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
  let step=0;
  document.addEventListener('keydown',e=>{
    if (e.repeat || e.target.closest('input,textarea,select,dialog')) return;
    if (e.key===sequence[step]) step++;
    else step=e.key===sequence[0]?1:0;
    if (step===sequence.length) { step=0; launch(); }
  });
  flightGame(flight);
}

function flightGame(dialog) {
  const canvas=$('canvas',dialog), ctx=canvas.getContext('2d');
  const button=$('.transport button',dialog), status=$('output',dialog);
  let best = 0;
  try { best=Number(localStorage.getItem('gp-air'))||0; } catch {}
  const sky=document.createElement('canvas');
  sky.width=600;sky.height=330;
  const bg=bitmap(sky), rnd=randomSource(44);
  const gradient=bg.createLinearGradient(0,0,0,330);
  gradient.addColorStop(0,'#071730');gradient.addColorStop(.65,'#396579');gradient.addColorStop(1,'#e77857');
  bg.fillStyle=gradient;bg.fillRect(0,0,600,330);
  for(let i=0;i<185;i++) disc(bg,rnd()*600,rnd()*240,rnd()*1.5,'#fdfbdbbb');
  disc(bg,465,94,49,'#ffe9b0');
  const peaks=Array.from({length:40},()=>rnd());
  let frame,last,y,vy,distance,points,gates,held=false,trail;
  function gate(x) {
    return {x,center:88+rnd()*148,gap:Math.max(48,81-points*.5),passed:false};
  }
  function reset() {
    points=distance=vy=0; y=165; trail=[]; gates=[gate(440),gate(690),gate(940)];
    status.value=`Best: ${best}`;
    draw();
  }
  function draw() {
    ctx.setTransform(2,0,0,2,0,0);
    ctx.drawImage(sky,0,0);
    for (let i=0;i<2;i++) {
      const ridge=[[-40,330]];
      const scroll=distance*(i+1)*.25;
      for(let j=0;j<19;j++){
        const h=peaks[(j+Math.floor(scroll/36))%40];
        ridge.push([j*36-scroll%36,285+i*26-h*(110-i*45)]);
      }
      ridge.push([640,330]);
      polygon(ctx,ridge,i?'#142a3b':'#244258');
    }
    for(const {x,center,gap,passed} of gates) {
      for(const s of [-1,1]){
        const edge=s<0?0:330, end=center+s*gap;
        path(ctx,[[x,edge],[x,end]],'#132434',7);
        path(ctx,[[x-14,end],[x+14,end]],'#ff743d',6);
        path(ctx,[[x,end-s*8],[x,center]],'#ffffff45');
      }
      if (!passed) {
        ctx.save();ctx.translate(x,center);ctx.rotate(distance*.013);
        for(let i=0;i<4;i++) {
          ctx.rotate(Math.PI/2);
          polygon(ctx,[[-4,0],[0,-14],[4,0]],'#ffdf84');
        }
        ctx.restore();
      }
    }
    for(let i=1;i<trail.length;i++) {
      path(ctx,[[trail[i-1].x,trail[i-1].y],[trail[i].x,trail[i].y]],'#fff4c6a0',i/8);
    }
    ctx.save();ctx.translate(118,y);ctx.rotate(vy*.0015);
    polygon(ctx,[[-21,-12],[25,0],[-20,13],[-10,1]],'#fff5d3');
    polygon(ctx,[[-10,1],[25,0],[-20,13]],'#ff6329');
    ctx.restore();
    ctx.fillStyle='white';ctx.font='bold 18px monospace';ctx.fillText(`GP AIR  /  ${String(points).padStart(3,'0')}`,18,28);
  }
  function stop(over) {
    cancelAnimationFrame(frame);
    frame=0;held=false;
    button.textContent=over?'Fly again':'Resume';
    if (over) {
      best=Math.max(points,best);
      try { localStorage.setItem('gp-air',String(best)); } catch {}
      status.value=`Score: ${points} · Best: ${best}`;
      ctx.fillStyle='#091829c4';ctx.fillRect(0,130,600,68);
      ctx.fillStyle='white';ctx.font='bold 25px monospace';ctx.fillText('FLIGHT COMPLETE',190,173);
    }
  }
  function run(now) {
    const dt=Math.max(0,Math.min(.035,(now-last)/1000)); last=now;
    const dx=Math.min(240,130+points*2)*dt;
    distance+=dx;
    vy=Math.max(-235,Math.min(235,vy+dt*(held?-610:410)));
    y+=vy*dt;
    trail.forEach(p=>p.x-=dx);
    trail.push({x:106,y});if(trail.length>34) trail.shift();
    let hit=y<9||y>321;
    for(const g of gates){
      g.x-=dx;
      const delta=Math.abs(g.center-y);
      if(Math.abs(g.x-118)<20 && delta>g.gap-7) hit=true;
      if(g.x<118 && !g.passed && !hit) {
        points+=delta<19?3:1;g.passed=true;
      }
    }
    if(gates[0].x< -20){ gates.shift(); gates.push(gate(gates.at(-1).x+250)); }
    draw();
    if(hit) stop(true);
    else frame=requestAnimationFrame(run);
  }
  button.onclick=()=>{
    if (frame) return stop(false);
    if (button.textContent!=='Resume') reset();
    button.textContent='Pause';
    last=performance.now();frame=requestAnimationFrame(run);
    canvas.focus({preventScroll:true});
  };
  canvas.onpointerdown=e=>{ canvas.setPointerCapture(e.pointerId);held=true; };
  canvas.onlostpointercapture=()=>held=false;
  canvas.onkeydown=e=>{ if(e.code==='Space'){e.preventDefault();held=true;} };
  canvas.onkeyup=e=>{ if(e.code==='Space') held=false; };
  dialog.addEventListener('close',()=>{stop(false);button.textContent='Start flight';reset();});
  canvas.addEventListener('contextrestored',draw);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden && frame) stop(false); });
  reset();
}

navigation();
experience();
motionDetails();
buildCV();
notebooks();
racing();
collisions();
recommendations();
contact();
secrets();
