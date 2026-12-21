'use strict';

// The page and the landscape worker share one deterministic drawing routine.
const artCanvas=()=>typeof document==='undefined'
  ? new OffscreenCanvas(1,1) : document.createElement('canvas');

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
  ctx.arc(x, y, radius, 0, 2*Math.PI);
  ctx.fill();
}

// A reusable, small print texture rather than a full-screen pixel pass.
const paper = artCanvas();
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

function drawScene(canvas,foreground,{w,h,dpr,mobile,season,elevation}) {
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  let ctx = bitmap(canvas);
  ctx.scale(dpr, dpr);
  const left = mobile ? -.57 : 0;
  const X = t => w * (left + t * (1 - left));
  const W = X(1) - X(0);
  const color = palettes[season];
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

  // Borrow the foreground bitmap until its own pass. Clipping thousands
  // of strokes against a jagged ridge is much slower than clipping a
  // single print of the completed etching.
  foreground.width = canvas.width;
  foreground.height = canvas.height;
  const pen = bitmap(foreground);
  pen.scale(dpr,dpr);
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
      pen.clearRect(0,0,w+1,h+1);
      const spacing = mobile ? 2.2 : 3.1;
      const depth = Math.ceil(h*.48/spacing);
      for (let row=0;row<depth;row++) {
        const t = row / depth;
        pen.beginPath();
        for (let i=0;i<=count;i+=2) {
          const x = i/count;
          const shift = row * spacing * (.76 + .28 * wave(x*17 + layer) + .09*wave(x*49));
          const y = heights[i] + shift + row * .15 * wave(i*.07 + t*4);
          pen.lineTo(x*w - shift*.42, y);
        }
        pen.strokeStyle = `rgba(248,247,242,${(.48-.32*t)*(layer===4?1:.66)})`;
        pen.lineWidth = .65 + rnd()*.55;
        pen.stroke();
      }
      // Parallel cuts create illuminated and shadowed facets along steep slopes.
      for (let i=0;i<count;i++) {
        const x = w*i/count, y = heights[i];
        if (y > h) continue;
        const slope = (heights[Math.min(i+6,count)] - heights[Math.max(i-6,0)]) / 17;
        const len = h * (.04 + rnd()*.18) * Math.min(1,Math.abs(slope));
        const shade = slope < 0 ? '#fffaf099' : '#0b263855';
        if (rnd() < .7) path(pen, [[x,y],[x-len*.52,y+len*.65],[x-len*.95,y+len]],shade,.4+rnd()*.85);
      }
      ctx.resetTransform();
      ctx.drawImage(foreground,0,0);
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
  ctx = pen;
  ctx.clearRect(0,0,w+1,h+1);
  ridge(7, [[0,1.18],[.32,1.04],[.47,.96],[.57,.915],[.67,.85],[.77,.78],[.87,.735],[1,.64]], .022, 38);
  drawLake(ctx,canvas,w,h,dpr,color,mobile);
  ridge(8, [[0,1.2],[.6,1.17],[.72,1.13],[.765,1.02],[.82,.92],[.91,.81],[1,.725]], .015, 94);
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

function lakeDepth(h) {
  return Math.min(h*.21,Math.max(72,h*.17));
}

// Print the lake into the foreground once per landscape redraw. Reflect
// both mountain and pine layers in broken, progressively wider strips.
function drawLake(ctx,terrain,w,h,dpr,colours,wide) {
  const depth=lakeDepth(h),shore=h-depth,rnd=randomSource(337);
  const start=wide?0:w*.29;
  ctx.save();
  const edge=x=>shore-depth*(.02+.012*Math.sin(x*.03)+.018*Math.sin(x*.012));
  for(let x=start;x<w;x+=1.5) {
    const y=edge(x);
    ctx.fillStyle=colours[6];
    ctx.fillRect(x,y,2,shore-y+2);
    const size=depth*(.012+rnd()**3*.10)*(.7+.4*Math.cos(x*.041));
    path(ctx,[[x,y+2],[x,y-size]],colours[6],1);
    path(ctx,[[x,y+1],[x,y-size*.54]],colours[6],2.3);
  }
  const mirror=artCanvas();
  mirror.width=terrain.width;
  mirror.height=Math.ceil(depth*dpr);
  const m=bitmap(mirror);
  const sy=Math.round(shore*dpr);
  for(const layer of [terrain,ctx.canvas]) {
    m.drawImage(layer,0,sy-mirror.height,mirror.width,mirror.height,0,0,mirror.width,mirror.height);
  }
  const gradient=ctx.createLinearGradient(0,shore,0,h);
  gradient.addColorStop(0,colours[3]);
  gradient.addColorStop(.28,colours[2]);
  gradient.addColorStop(.76,colours[5]);
  gradient.addColorStop(1,colours[7]);
  ctx.fillStyle=gradient;
  ctx.fillRect(start,shore,w-start,depth);
  for(let y=0;y<depth;y+=1) {
    const t=y/depth,dx=(rnd()-.5)*(2+12*t)+Math.sin(y*.5)*2;
    ctx.globalAlpha=.56-.4*t;
    ctx.drawImage(mirror,start*dpr,Math.max(0,mirror.height-1-y*dpr),mirror.width-start*dpr,dpr,
      start+dx,shore+y,w-start,1.1);
  }
  ctx.lineCap='round';
  for(let i=0;i<(w-start)*depth/42;i++) {
    const x=start+rnd()*(w-start),t=rnd(),y=shore+depth*t;
    const shine=Math.abs(x/w-(wide?.52:.695))<rnd()*.075;
    ctx.globalAlpha=(.12+rnd()*.44)*(shine?1:.75);
    path(ctx,[[x,y],[x+(.3+t)*rnd()*32,y+(rnd()-.5)*.8]],
      shine && i%3?'#ffe0ae':i%2?'#fffef3':colours[7],.35+rnd()*.86);
  }
  ctx.restore();
}

if(typeof document==='undefined') {
  self.onmessage=({data})=>{
    const terrain=artCanvas(),forest=artCanvas();
    drawScene(terrain,forest,data);
    const layers=[terrain.transferToImageBitmap(),forest.transferToImageBitmap()];
    self.postMessage(layers,layers);
  };
}
