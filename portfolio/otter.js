'use strict';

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
  const mirror=document.createElement('canvas');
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

function lakeOtter(scene,controls) {
  const button=$('.otter',scene),canvas=$('canvas',button),ctx=canvas.getContext('2d');
  const root=document.documentElement;
  const clamp=x=>Math.min(1,Math.max(0,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
  const mix=(a,b,u)=>a+(b-a)*u;
  let w,h,scale,left,right,water,range,visible=false,frame,last=0;
  let time=0,phase=0,from=.68,to=.13,x=.68,dir=1;
  let depthFrom=.3,depthTo=-.86,z=depthFrom,arc=0,diveRoll=0,diveSwim=0;
  const perspective=depth=>mix(.46,1,clamp((depth+1)/2));
  let distance=0;
  let diving=false,clicked=false,pebble=1,turn=0,look=0,tilt=0,near=false,stopSound;
  const reflection=document.createElement('canvas');
  const mirror=reflection.getContext('2d');
  const coat=otterCoat();
  let roll=0,swim=0,side=1,gaze=0,nod=0;
  const still=()=>!controls.motion.checked;
  const paused=()=>!visible || document.hidden;
  function resize() {
    w=scene.clientWidth;h=scene.clientHeight;
    const wide=innerWidth<=680 || document.body.classList.contains('immersed');
    const depth=lakeDepth(h);
    scene.style.setProperty('--lake-depth',`${depth}px`);
    scale=Math.min(1.24,Math.max(.66,w/1300),depth/93);
    const edge=scene.getBoundingClientRect().left;
    const room=$('.scene').getBoundingClientRect().left-edge;
    const links=$('.intro .socials span').getBoundingClientRect().right-edge;
    // Use the open water between the fading left bank and the foreground
    // pines. The expanded lake has no introduction to steer around.
    left=wide?Math.max(38*scale,24):Math.max(w*.425,links+44);
    right=Math.max(left,Math.min(w*(wide?.65:.775)-16*scale,room-Math.max(41,36*scale)));
    water=h-depth*.54;
    range=depth*.34;
    if(!diving && phase<5.9) measureRoute();
    const ratio=Math.min(2.5,window.devicePixelRatio||1);
    canvas.style.width=`${360*scale}px`;
    canvas.style.height=`${158*scale}px`;
    canvas.width=Math.round(360*scale*ratio);
    canvas.height=Math.round(158*scale*ratio);
    reflection.width=canvas.width;reflection.height=Math.ceil(canvas.height*42/158);
    ctx.setTransform(canvas.width/360,0,0,canvas.height/158,0,0);
    ctx.lineCap=ctx.lineJoin='round';
    draw(0);
  }
  function sound(returning) {
    stopSound?.();
    stopSound=otterSound(mix(left,right,x)/w,returning);
  }
  function measureRoute() {
    // Foreshortening hides most of the distance along the lake. Unproject
    // the two ends so crossing the far bank takes longer than the near one.
    const a=perspective(depthFrom),b=perspective(depthTo);
    const across=((to-.5)/b-(from-.5)/a)*(right-left)/scale;
    const along=(1/b-1/a)*340;
    distance=Math.hypot(across,along);
  }
  // Normalised waypoints survive resizing and expanding the landscape.
  // Leave enough distance to see a swim, even on the narrow phone lake.
  function destination() {
    from=x;depthFrom=z;
    do {
      to=Math.random();
      depthTo=Math.random()*2-1;
    } while(Math.hypot(to-x,(depthTo-z)*.52)<.27);
    arc=(Math.random()-.5)*.64;
    measureRoute();
  }
  function travel(t) {
    // Project constant progress through the water back onto the screen.
    t=t*perspective(depthFrom)/mix(perspective(depthTo),perspective(depthFrom),t);
    x=mix(from,to,t);
    const mid=clamp(.5+(depthFrom+depthTo)/4+arc)*2-1;
    z=mix(mix(depthFrom,mid,t),mix(mid,depthTo,t),t);
  }
  function dive(user) {
    if(diving) return;
    diving=true;clicked=user;phase=0;
    diveRoll=roll;diveSwim=swim;
    destination();
    if(user) sound(false);
  }
  button.onclick=()=>{
    if(still()) {pebble=pebble?0:1;draw(0);}
    else dive(true);
  };
  scene.parentElement.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch' || still() || paused()) return;
    const rect=scene.getBoundingClientRect();
    const dx=e.clientX-rect.left-mix(left,right,x),dy=e.clientY-rect.top-water-z*range+24*scale*perspective(z);
    near=Math.hypot(dx,dy)<155*scale;
    turn=Math.max(-1,Math.min(1,dx/(65*scale)));
    gaze=Math.max(-1,Math.min(1,dy/(60*scale)));
  });
  scene.parentElement.addEventListener('pointerleave',()=>near=false);

  function draw(dt) {
    time+=dt;
    phase+=dt;
    const idle=still();
    let drop=0,splash=-1,crossing=0;
    if(idle) {
      x=.58;z=.3;look=tilt=swim=nod=0;roll=side=1;
    } else if(diving) {
      // A quick tuck, a submerged crossing, then eyes first above the water.
      crossing=Math.min(5.8,.95+distance/104);
      const surface=.65+crossing;
      drop=smooth((phase-.09)/.55)-smooth((phase-surface)/.85);
      splash=phase;
      roll=diveRoll*(1-smooth(phase/.65));
      swim=diveSwim*(1-smooth(phase/.72));
      travel(smooth((phase-.65)/crossing));
      if(phase>.65+crossing*.5) {dir=to>.5?1:-1;side=dir;}
      if(phase>surface+.21 && clicked) {clicked=false;sound(true);}
      if(phase>=surface+1) {
        pebble=pebble===1?2:1;
        diving=false;phase=0;destination();
      }
    } else {
      const duration=Math.min(17,3.4+distance/33);
      const arrival=5.9+duration;
      travel(smooth((phase-5.9)/duration));
      swim=smooth((phase-5.6)/1.45)*(1-smooth((phase-arrival+.8)/1.45));
      roll=smooth((phase-.25)/1.55)*(1-smooth((phase-4)/1.55));
      if(phase>5.55) dir=to>from?1:-1;
      if(phase>arrival+.65) dir=to>.5?1:-1;
      side+=(dir-side)*(1-Math.exp(-dt*5));
      if(phase>arrival+1.6) {
        if(Math.floor(time/15)%3===2) dive(false);
        else {destination();phase=0;}
      }
    }
    const interest=near&&!diving;
    const target=interest?turn:dir*(.13+.76*swim)+.19*Math.sin(time*1.34);
    look+=(target-look)*(1-Math.exp(-dt*6));
    nod+=((interest?gaze:0)-nod)*(1-Math.exp(-dt*6));
    tilt+=((interest?-.17*dir:0)-tilt)*(1-Math.exp(-dt*5));
    const bob=idle?0:Math.sin(time*3.1)*1.45+Math.sin(time*5.7)*.52;
    const size=scale*perspective(z);
    const px=mix(left,right,x),py=water+range*z+size*2*Math.sin(time*1.25);
    // Scale the illustration, not the keyboard/touch target.
    const offset=Math.max(13*size,py+26-h);
    button.style.transform=`translate3d(${px-43}px,${py-26-offset}px,0)`;
    button.style.setProperty('--body-x',`${Math.round(-side*(roll*55+swim*35)*size)}px`);
    button.style.pointerEvents=drop>.9?'none':'';
    ctx.clearRect(0,0,360,158);
    ctx.save();
    ctx.translate(180,79+offset/scale);
    ctx.scale(perspective(z),perspective(z));
    const origin=(from-x)*(right-left)/size;
    const originY=(depthFrom-z)*range/size;
    otterFrame(ctx,mirror,{time,side,swim,roll,drop,splash,crossing,bob,look,nod,tilt,pebble,idle,origin,originY},coat);
    ctx.restore();
  }
  function loop(now) {
    if(last && now-last<1000/60-1) {frame=requestAnimationFrame(loop);return;}
    draw(last?Math.min(.065,(now-last)/1000):0);
    last=now;
    frame=requestAnimationFrame(loop);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last=0;
    stopSound?.();stopSound=null;
    button.setAttribute('aria-label',still()?'Toggle the Asian small-clawed otter’s pebble':'Send the Asian small-clawed otter diving');
    if(still()) {
      diving=clicked=false;phase=0;from=.58;to=.13;depthFrom=.3;depthTo=-.86;arc=0;
      measureRoute();
      draw(0);
    } else if(!paused()) frame=requestAnimationFrame(loop);
  }
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(scene);
  const observer=new ResizeObserver(resize);
  observer.observe(scene);observer.observe($('.scene'));
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',sync);
  resize();
}

// Only the head's pose changes. Print its shading and 35 guard hairs once
// at the highest display scale, behind the independently animated face.
function otterCoat() {
  const canvas=document.createElement('canvas');
  canvas.width=56*4;canvas.height=42*4;
  const c=bitmap(canvas);
  c.setTransform(4,0,0,4,28*4,21*4);
  c.lineCap=c.lineJoin='round';
  const head=new Path2D('M-26 3 C-26-11-15-19 0-19 C15-19 26-11 26 3 C26 13 14 19 0 19 C-14 19-26 13-26 3Z');
  const coat=c.createLinearGradient(0,-19,0,18);
  ['#b68355','#795037','#4a3028','#34252a'].forEach((color,i)=>coat.addColorStop(i/3,color));
  c.fillStyle=coat;c.fill(head);
  c.lineWidth=1.1;c.strokeStyle='#201d24';c.stroke(head);
  c.strokeStyle='#e2b382';c.stroke(new Path2D('M-20 -10 Q-11 -20 5 -17 M9 -16 L14 -14'));
  for(let j=0;j<35;j++) {
    const x=Math.sin(j*19)*20,y=-15+(j*7%14)+x*x*.019+(j%5);
    path(c,[[x,y],[x+x*.12,y+1.8]],j%3?'#e9be823f':'#361c2145',.8);
  }
  return canvas;
}

// Local coordinates: waterline at y=0, nose near x=0. The far end of the
// body swings under the surface as the otter turns to swim the other way.
function otterFrame(c,mirror,{time,side,swim,roll,drop,splash,crossing,bob,look,nod,tilt,pebble,idle,origin,originY},coat) {
  const sin=Math.sin,cos=Math.cos;
  const ink='#201d24',cream='#f6ddb0',white='#fff9df',fur='#60402f';
  const wet='#d6faff';
  function oval(x,y,w,h,fill,angle=0,edge=null) {
    c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);
    c.fillStyle=fill;c.fill();
    if(edge) {c.strokeStyle=edge;c.lineWidth=1;c.stroke();}
  }
  function shape(d,fill,edge=ink,width=1.1) {
    const p=new Path2D(d);
    c.fillStyle=fill;c.fill(p);
    if(edge) {c.strokeStyle=edge;c.lineWidth=width;c.stroke(p);}
  }
  function line(d,colour,width=1) {
    c.strokeStyle=colour;c.lineWidth=width;c.stroke(new Path2D(d));
  }
  function shade(y,h,...colours) {
    const g=c.createLinearGradient(0,y,0,y+h);
    colours.forEach((colour,i)=>g.addColorStop(i/(colours.length-1),colour));
    return g;
  }
  function ripple(x,y,w,h,a) {
    c.save();c.globalAlpha=a;
    for(let j=0;j<3;j++) {
      const start=.18+j*2.1+.15*sin(time*2+x+j);
      c.beginPath();c.ellipse(x,y,w,h,0,start,start+1.72);
      c.strokeStyle=j===2?'#aacdda':wet;c.lineWidth=1.12;c.stroke();
    }
    c.restore();
  }
  const up=1-drop;
  const facing=side<0?-1:1;
  const rear=-side*(roll*63+swim*39);
  const lift=roll*6+swim*3;
  const dive=splash<0?0:sin(Math.min(Math.PI,splash*5.2));
  if(up>.02) {
    const centre=rear*.61;
    oval(centre,2,up*(38+Math.abs(rear)*.68),6,'#081f395e');
    ripple(centre,2,up*(43+Math.abs(rear)*.68),7,.66*up);
    const t=time*.56%1;
    ripple(centre,2,up*(45+Math.abs(rear)*.7+t*23),7+t*6,(1-t)*.48*up);
    if(swim>.01) {
      c.save();c.scale(facing,1);c.globalAlpha=swim*up;
      for(let j=0;j<9;j++) {
        const k=(time*.83+j/9)%1;
        const x=14-k*149,y=(j%2?-1:1)*(2+k*11);
        path(c,[[x,y],[x-9-8*k,y+(j%2?-1:1)*1.6]],`rgba(231,254,255,${.87*(1-k)})`,1.5);
      }
      c.restore();
    }
    c.save();
    c.beginPath();c.rect(-180,-95,360,96);c.clip();
    c.translate(0,drop*59+bob);
    const chest=shade(-26,32,'#c49a70','#79513b','#34252a');
    // Sleek back, broad at the hips and narrowing into a muscular tail.
    c.save();
    c.scale(facing,1);
    const length=Math.abs(rear);
    c.translate(-length,1-lift);
    c.rotate(.06*sin(time*3.2)+.38*dive);
    const tail=4+6*sin(time*3.3);
    c.globalAlpha=Math.min(1,length/30);
    shape(`M-5 -6 Q-27 -6 -40 ${tail-3} Q-49 ${tail} -66 ${tail+3} Q-58 ${tail+6} -38 ${tail+6} Q-19 9 0 10Z`,fur);
    c.globalAlpha=1;
    oval(length/2,5,length/2+23,14+roll*4,chest,0,ink);
    if(roll>.05) {
      c.globalAlpha=roll;
      oval(length*.51,2,length*.47+5,11,shade(-9,20,'#e6bc89','#926044'));
      for(let j=0;j<2;j++) {
        c.save();c.translate(-12+j*9,-4+25*(1-roll)+2*sin(time*4+j*2));
        c.rotate(-.48+.3*sin(time*3+j));
        oval(0,-2,5,10,fur,0,ink);
        for(let i=-1;i<=1;i++) oval(i*2.8,-10+Math.abs(i),1.7,3,'#412e27');
        oval(0,-4,3,4,'#b1785a');
        c.restore();
      }
      c.globalAlpha=1;
    }
    c.restore();
    const headY=-23+swim*12+roll*2-4*dive;
    oval(0,headY+20,21,22,chest,0,ink);
    oval(-2*side,headY+20,14,17,shade(4+headY,24,cream,'#a77855'));
    c.save();
    c.translate(0,headY);
    c.rotate(tilt+.048*sin(time*2.6)+side*(.18*roll+.48*dive));
    // Small rounded ears set low against a wide, flattened skull.
    for(const s of [-1,1]) {
      oval(s*22-4*look,-8,6.1,6.6,'#986745',0,ink);
      oval(s*22-4*look,-7,3.8,4.7,'#38232a');
    }
    c.drawImage(coat,-28,-21,56,42);
    c.translate(look*7,nod*2.6);
    const blink=!idle && (time%4.17>4.02 || time%7.91>7.79 || dive>.5);
    for(const s of [-1,1]) {
      const x=s*11.3-look*1.6;
      oval(x,-1,5.2,4.4,'#442a25');
      if(blink) line(`M${x-3} -1 q3 2 6 0`,ink,1.9);
      else {
        oval(x,-1,3.55,3.8,'#100f17',0,'#29191a');
        disc(c,x+look-1,-2.35,1.24,white);
        disc(c,x+1.45,.3,.53,'#9bc8d6');
      }
    }
    c.translate(look*2.3,nod*1.1);
    oval(0,11,14.3,7.6,'#d6b18b');
    oval(0,12,6.5,2.8,ink);
    for(const s of [-1,1]) {
      c.save();c.scale(s,1);
      oval(6.4,7.7,9.4,6.1,shade(2,12,'#d5ae84','#ffe9bd'),.07);
      for(let j=0;j<3;j++) {
        const y=6+j*2.1;
        disc(c,8+j%2*2,y,.7,'#684231');
        line(`M${10+j%2*2} ${y} Q19 ${y-1.8} ${29+j*1.6} ${3+j*5+.7*bob}`,'#fff5d9db',.83);
      }
      c.restore();
    }
    shape('M-5 4 C-7 0 7 0 5 4 Q0 11 -5 4Z','#201920');
    line('M-3 2.7 L.5 2.4','#b79b90',1.1);
    line('M0 6.5 V10 Q-2 14 -6 12 M0 10 Q2 14 6 12','#4d2d26',1);
    c.restore();
    if(roll>.45) {
      // Both upper arms start just below the head and reach down the belly.
      // The far paw hooks behind the stone; the near paw cups its underside.
      c.save();c.scale(facing,1);
      const u=(roll-.45)/.55,raise=u*u*(3-2*u);
      const rock=sin(time*2.8);
      const px=-39+2*rock,py=11-33*raise+1.5*cos(time*3.1);
      function paw(far) {
        const x=px+(far?-7:6),y=py+(far?1-rock:5+rock);
        const arm=far
          ?`M-22 ${7-17*raise} Q${x-3} ${y+14} ${x} ${y}`
          :`M-16 ${9-11*raise} Q${x+1} ${y+17} ${x} ${y}`;
        line(arm,ink,10.5);
        line(arm,far?'#513327':fur,8.6);
        line(arm,far?'#724330':'#925c3c',4);
        c.save();c.translate(x,y);
        c.rotate((far?1.12:-.92)+.16*rock);
        oval(0,0,4.3,4.6,fur,0,ink);
        for(let j=-1;j<=1;j++) oval(j*2.5,-3+Math.abs(j),1.4,3,'#956240',0,'#412923');
        c.restore();
      }
      paw(true);
      if(pebble) {
        c.save();c.translate(px,py);c.rotate(.55*rock);
        const stone=pebble===1?shade(-6,12,'#ffb65a','#ff6b31','#a33719'):shade(-6,12,'#b4f4ea','#65bfb3','#28475b');
        oval(0,0,7.3,5.8,stone,0,ink);
        line('M-4 -3 L0 -4','#fff4c3',1.4);
        c.restore();
      }
      paw(false);
      c.restore();
    }
    c.restore();
    // A compressed, rippled mirror image of the animal alone.
    const transform=c.getTransform();
    const reflected=mirror.canvas;
    mirror.clearRect(0,0,reflected.width,reflected.height);
    mirror.drawImage(c.canvas,0,reflected.height-transform.f);
    c.save();c.resetTransform();
    for(let j=0;j<10;j++) {
      const y=transform.f,dx=sin(j*3.7+time*3)*j*.66;
      c.globalAlpha=(.31-j*.029)*up;
      c.drawImage(reflected,0,reflected.height-(j+1)*4*transform.d,c.canvas.width,4*transform.d,
        dx*transform.a,y+(2+j*1.83)*transform.d,c.canvas.width,1.6*transform.d);
    }
    c.restore();
    ripple(0,0,26*up,2.4,.91*up);
  }
  if(splash>=0) {
    for(let j=0;j<3;j++) {
      const k=(splash-.26-j*.18)/1.22;
      if(k>0 && k<1) ripple(origin,originY+1,12+59*k,3+9*k,1-k);
    }
    for(let j=0;j<Math.floor(crossing/.122);j++) {
      const k=(splash-.26-j*.122)/.88;
      if(k<=0 || k>=1) continue;
      c.save();c.globalAlpha=sin(k*Math.PI);
      const x=(j%2?-1:1)*(6+j%5*4)+5*sin(j+k*5);
      oval(x,13-23*k,1.4+j%3,1.2+j%3,'#b9eeff44',0,wet);
      c.restore();
    }
    for(let j=0;j<15;j++) {
      const k=(splash-.31-j%4*.038)/.56;
      if(k>0 && k<1) {
        const x=(j%2?-1:1)*(10+k*(27+j*2));
        oval(x,-k*(1-k)*(35+85*sin(j*7)**2),1,2,white,k-.5);
      }
    }
  }
}

// Only a deliberate dive makes a sound. Use the site's shared mute and
// compressor, and cancel the whole gesture if the visitor leaves the scene.
function otterSound(position,returning) {
  const mix=motionAudio();
  if(!mix) return;
  const {audio,start,pan,air,layer,filter,play}=mix;
  pan.pan.value=(position-.5)*.8;
  function pip(delay,length,frequency,peak,end,level) {
    const t=start+delay,osc=audio.createOscillator(),gain=audio.createGain();
    osc.frequency.setValueAtTime(frequency,t);
    osc.frequency.exponentialRampToValueAtTime(peak,t+length*.47);
    osc.frequency.exponentialRampToValueAtTime(end,t+length);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(level,t+length*.25);
    gain.gain.exponentialRampToValueAtTime(.0001,t+length);
    osc.connect(gain).connect(pan);
    play(osc,t,t+length);
  }
  const t=start+(returning?0:.31);
  const {volume,source}=layer(air,0,t,.8);
  volume.connect(filter('bandpass',returning?1250:740,.64))
    .connect(filter('lowpass',2300,-3)).connect(pan);
  volume.gain.setValueAtTime(0,t);
  volume.gain.linearRampToValueAtTime(returning?.034:.095,t+.085);
  volume.gain.exponentialRampToValueAtTime(.0001,t+.88);
  source.stop(t+.9);
  if(returning) {
    pip(.56,.19,910,1450,1120,.011);
    pip(.74,.26,1010,1570,930,.008);
  } else {
    pip(.32,.31,260,130,86,.034);
    // A few uneven, overlapping bubbles instead of a rapid series of pips.
    for(const [delay,hz,level] of [[.45,328,.012],[.54,455,.01],[.68,375,.008],[.86,528,.005]])
      pip(delay,.15,hz,hz*1.24,hz*1.33,level);
  }
  return mix.stop;
}
