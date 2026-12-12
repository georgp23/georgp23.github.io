'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const tau = 2 * Math.PI;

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
const paperCtx = paper.getContext('2d');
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
  const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(3200000 / (w * h)));
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const mobile = matchMedia('(max-width: 680px)').matches;
  const left = mobile ? -.57 : 0;
  const X = t => w * (left + t * (1 - left));
  const W = X(1) - X(0);
  const color = palettes[controls.season.value];
  const elevation = Number(controls.height.value) / 100;
  const sun = Number(controls.sunlight.value) / 100;
  const rnd = randomSource(1927);
  const noise = Array.from({length: 2048}, () => rnd() * 2 - 1);
  function wave(x) {
    const a = Math.floor(x), t = x - a;
    return noise[a & 2047] + (noise[(a+1) & 2047] - noise[a & 2047]) * t*t*(3-2*t);
  }
  function rough(x) {
    return wave(x)*.44 + wave(x*2.4)*.28 + wave(x*5.3)*.14 + wave(x*11)*.08 + wave(x*24)*.04 + wave(x*57)*.02;
  }
  const sx = X(.695), sy = h * (.53 - .265 * sun);
  const radius = Math.min(W * .103, h * .207);
  const sky = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius * 2.6);
  sky.addColorStop(0, `rgba(255,168,93,${sun * .24})`);
  sky.addColorStop(1, 'rgba(255,199,161,0)');
  ctx.fillStyle = sky;
  ctx.fillRect(0,0,w,h);

  // Survey grid and registration marks.
  ctx.setLineDash([2,5]);
  for (const v of [.49,.635,.78,.925]) path(ctx, [[X(v),0],[X(v),h]], '#20394e27', .7);
  for (const v of [.15,.43,.71]) path(ctx, [[X(.4),v*h],[w,v*h]], '#20394e26', .7);
  ctx.setLineDash([]);
  for (const x of [.49,.635,.78,.925]) for (const y of [.15,.43,.71]) {
    path(ctx, [[X(x)-4,y*h],[X(x)+4,y*h]], '#253b4e80', .9);
    path(ctx, [[X(x),y*h-4],[X(x),y*h+4]], '#253b4e80', .9);
  }
  ctx.globalAlpha = .4 + .6*sun;
  disc(ctx,sx,sy,radius,color[1]);
  ctx.globalAlpha = 1;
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
  ridge(7, [[0,1.18],[.32,1.04],[.47,.96],[.57,.915],[.67,.85],[.77,.78],[.87,.735],[1,.64]], .022, 38);
  ridge(8, [[0,1.2],[.4,1.09],[.59,1.015],[.68,.96],[.75,.9],[.81,.87],[.91,.81],[1,.725]], .015, 94);
  texture(ctx,.95);
  const offset = Math.max(0, Math.min(.14, (1300-w)/3500));
  const fade = ctx.createLinearGradient(X(.29+offset),h,X(.59+offset*.65),h*.78);
  fade.addColorStop(0,'#0000');
  fade.addColorStop(.38,'#0002');
  fade.addColorStop(.76,'#000c');
  fade.addColorStop(1,'#000');
  ctx.globalCompositeOperation = 'destination-in';
  if (!mobile) {
    ctx.fillStyle = fade;
    ctx.fillRect(0,0,w,h);
  }
}

function landscape() {
  const canvas = $('#terrain'), panel = $('#settings'), toggle = $('.scene-toggle');
  const controls = panel.elements;
  const scene = $('.landscape');
  controls.motion.defaultChecked = !reduced.matches;
  let timer;
  function update(event) {
    scene.classList.toggle('paused', !controls.motion.checked);
    scene.classList.toggle('raining', controls.rain.value > 0);
    $('.weather').style.opacity = controls.rain.value / 125;
    scene.style.setProperty('--duration', `${45/(1+controls.wind.value/12)}s`);
    if (['motion','rain','wind'].includes(event?.target?.name)) return;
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
    if (e.key === 'Escape' && !panel.hidden) { expand(false); toggle.focus(); }
  });
  panel.oninput = update;
  panel.onreset = () => requestAnimationFrame(update);
  new ResizeObserver(update).observe(canvas);
  new IntersectionObserver(([entry]) => {
    scene.classList.toggle('offscreen',!entry.isIntersecting);
  }).observe(canvas);
  update();
}

// Three small illustrations using the same paper texture as the landscape.
function artwork(id, background, paint) {
  const canvas = $(id);
  canvas.width = 960;
  canvas.height = 676;
  const ctx = canvas.getContext('2d');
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

function racing() {
  const course = $('#course'), car = $('#driver'), button = $('.race button');
  const length = course.getTotalLength();
  let frame, elapsed = 0;
  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    button.textContent = elapsed >= 7800 ? 'Run again' : 'Resume lap';
  }
  function draw() {
    const t = elapsed/7800;
    const point = course.getPointAtLength(length*((t+.946)%1));
    car.setAttribute('cx',point.x);
    car.setAttribute('cy',point.y);
    const seconds = t*78;
    $('.race output').textContent = `${Math.floor(seconds/60)}:${(seconds%60).toFixed(1).padStart(4,'0')}`;
  }
  button.onclick = () => {
    if (frame) return pause();
    if (elapsed >= 7800) elapsed = 0;
    const start = performance.now() - elapsed;
    button.textContent = 'Pause lap';
    function run(now) {
      elapsed = Math.min(7800,Math.max(0,now-start));
      draw();
      if (elapsed >= 7800) pause();
      else frame = requestAnimationFrame(run);
    }
    frame = requestAnimationFrame(run);
  };
  $('#racing').addEventListener('close', () => { if (frame) pause(); });
  draw();
}

function collisions() {
  const [a,b] = all('.impact rect');
  const speed = $('.impact input');
  speed.oninput = () => { $('.impact output').value = Number(speed.value).toFixed(1); };
  const reset = () => [a,b].forEach(car => car.getAnimations().forEach(anim => anim.cancel()));
  for (const car of [a,b]) {
    car.style.transformBox = 'fill-box';
    car.style.transformOrigin = 'center';
  }
  $('.impact button').onclick = () => {
    reset();
    const v = Number(speed.value);
    const approach = 2300/Math.sqrt(v);
    const hit = 'translateX(190px)';
    a.animate([{transform:'translateX(0)'},{transform:hit}],{duration:approach,fill:'forwards'});
    const after = {delay:approach,duration:1100,easing:'cubic-bezier(.2,.7,.2,1)',fill:'forwards'};
    a.animate([{transform:hit},{transform:`translate(${190+v*4}px,${-v*2}px) rotate(${-v*3}deg)`}],after);
    b.animate([{transform:'none'},{transform:`translate(${v*14}px,${v*2}px) rotate(${v*2.5}deg)`}],after);
  };
  $('#collisions').addEventListener('close',reset);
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
    row.append(label,score);
    const stars = [];
    for (let n=1;n<=5;n++) {
      const star = document.createElement('button');
      star.setAttribute('aria-label',`${name}: ${n} out of 5`);
      star.onclick = () => {
        score.value = Math.max(1, Math.min(99, score.value + 8*(n-3)));
        stars.forEach((el,i) => { el.textContent = i<n ? '★' : '☆'; });
        render();
        star.focus({preventScroll:true});
      };
      row.append(star);
      stars.push(star);
    }
    return {row,score,stars,initial:[84,78,72,61,42][index]};
  });
  function render() {
    drinks.sort((a,b) => b.score.value - a.score.value);
    for (const drink of drinks) ranking.append(drink.row);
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
  all('.awards a').forEach((award,index) => {
    const aim = () => scope.style.setProperty('--angle', `${index*21-64}deg`);
    award.addEventListener('pointerenter',aim);
    award.addEventListener('focus',aim);
  });
}

navigation();
experience();
buildCV();
notebooks();
racing();
collisions();
recommendations();
contact();
