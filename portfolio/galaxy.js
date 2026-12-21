'use strict';

function credentialGalaxy(section,dot) {
  const scope=$('.observatory',section),caption=$('.sky-view',scope);
  const telescope=$('.scope',scope);
  const original={title:scope.title,label:scope.getAttribute('aria-label')};
  const canvas=document.createElement('canvas'),viewer=document.createElement('dialog');
  const backdrop=document.createElement('canvas'),rim=document.createElement('div');
  backdrop.className='deep-space';
  backdrop.setAttribute('aria-hidden','true');
  rim.className='lens-rim';
  canvas.className='deep-space';
  canvas.setAttribute('aria-hidden','true');
  viewer.className='eyepiece';
  viewer.setAttribute('aria-label','Explore the galaxy');
  viewer.innerHTML=`
    <div class="optics" aria-hidden="true"><i></i></div>
    <div class="scope-top"><button class="sky-home" aria-label="Return to galaxy map" title="Return to galaxy map">Observatory</button><button aria-label="Close telescope" autofocus><svg><use href="#close"/></svg></button></div>
    <div class="scope-bottom">
      <div class="destinations"><button aria-label="Previous target">←</button><strong aria-live="polite"></strong><button aria-label="Next target">→</button></div>
      <div class="magnification"><button aria-label="Zoom out">−</button><output></output><button aria-label="Zoom in">+</button></div>
    </div>
    <div class="scope-guide">Select a credential · Drag to explore · Scroll or pinch to zoom</div>
    <div class="sky-labels"></div>
    <div class="sky-award" hidden><a target="_blank" rel="noopener"><small></small><strong></strong> ↗</a></div>`;
  const [home,exit,prev,next,out,into]=all('button',viewer);
  const label=$('strong',viewer),meter=$('output',viewer);
  let render,views,layout,frame=0,last=0,index=0,visible=false;
  const backgrounds=['Original','Perseus','Andromeda','Whirlpool','Sculptor','Fireworks','Milky Way',
    'Milky Way · Tilt','Milky Way · Model','Milky Way · Model tilt'];
  const preview=new URLSearchParams(location.search).has('galaxyDev');
  let variant=9,picker;
  if(preview) {
    picker=document.createElement('select');
    picker.className='galaxy-dev';
    picker.setAttribute('aria-label','Dev: galaxy background');
    backgrounds.forEach((name,i)=>picker.add(new Option(`${i} · ${name}`,i)));
    try { picker.value=sessionStorage.getItem('galaxy-dev')??String(variant); } catch {}
    if(picker.selectedIndex>=0) variant=picker.selectedIndex;
    else picker.selectedIndex=variant;
    picker.onchange=()=>{
      variant=picker.selectedIndex;
      try { sessionStorage.setItem('galaxy-dev',variant); } catch {}
      // All editions share the same coordinates and navigation stars.
      render.replace(galaxyCatalogue(variant).points);
      started=performance.now()-3400;
      request();
    };
    function shortcut(e) {
      if(!active() || (!viewer.open && !visible) || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat) return;
      const step=e.key==='['?-1:e.key===']'?1:0;
      if(!step && !/^[0-9]$/.test(e.key)) return;
      e.preventDefault();
      picker.selectedIndex=step?(variant+step+backgrounds.length)%backgrounds.length:Number(e.key);
      picker.onchange();
    }
    picker.onkeydown=e=>{e.stopPropagation();shortcut(e);};
    document.addEventListener('keydown',e=>{
      if(!e.target.matches('input,textarea,select,[contenteditable]')) shortcut(e);
    });
  }
  let camera,goal,pointer,clock=0,started=0;
  const detail=$('.sky-award',viewer);
  const awards=all('.awards a',section);
  const markers=awards.map((award,i)=>{
    const marker=document.createElement('button');
    const issuer=$('small',award).textContent;
    const title=award.childNodes[1].textContent.trim();
    marker.className='sky-marker';
    marker.setAttribute('aria-label',`Locate ${title}`);
    marker.title=title;
    marker.onclick=()=>{
      aim(i+1);
      $('a',detail).focus({preventScroll:true});
    };
    const name=document.createElement('span');
    name.dataset.id=`0${i+1}`;
    name.textContent=issuer.split(' · ')[0].replace('The Alan Turing Institute','Turing');
    marker.append(name);
    $('.sky-labels',viewer).append(marker);
    const pin=document.createElement('button');
    pin.className='sky-pin';
    pin.hidden=true;
    pin.title=title;
    pin.setAttribute('aria-label',`Observe ${title}`);
    pin.onclick=()=>observe(i+1);
    section.append(pin);
    for(const event of ['pointerenter','focus','pointerleave','blur']) {
      award.addEventListener(event,request);
      pin.addEventListener(event,request);
    }
    return {marker,pin,issuer,title,award};
  });
  function projectAwards(reveal) {
    const {cx,cy,w,h,size,pivotX,pivotY,offset}=layout;
    const selected=viewer.open?null:$('.sky-pin:hover,.awards a:hover',section) || $('.sky-pin:focus-visible,.awards a:focus-visible',section);
    function track(x,y) {
      const dx=x-pivotX,dy=y-pivotY,distance=Math.hypot(dx,dy);
      // Avoid spinning the barrel when crossing the pivot itself.
      if(distance<offset*2) return;
      // Keep the objective outside the tripod's downward arc. A small
      // dead band below the mount prevents repeated full swings at centre.
      if(dy>0 && Math.abs(dx)<distance*.1 && !selected) return;
      const angle=Math.atan2(dy,dx)+Math.asin(offset/distance);
      const stop=Math.PI/6;
      targetBearing=dx<0
        ? Math.max(-Math.PI-stop,angle>0?angle-tau:angle)
        : Math.min(stop,angle);
      // Reduce foreshortening near the stops so the rim clears the legs.
      const clearance=Math.max(0,Math.sin(targetBearing))*2;
      targetYaw=Math.min(Math.PI/3-.62*clearance,Math.atan2(size*.235,Math.hypot(dx,dy*.45)));
    }
    targetGlow=selected?1:0;
    if(!selected && pointer && !viewer.open) track(dome[0],dome[1]);
    markers.forEach(({marker,pin,award},i)=>{
      const obj=views[i+1],el=viewer.open?marker:pin;
      const x=cx+(obj.x-camera.x)*size*camera.zoom;
      const y=cy+(obj.y-camera.y)*size*camera.zoom;
      const lit=award===selected || pin===selected;
      pin.classList.toggle('lit',lit);
      if(lit) track(x,y);
      const hide=(!lit && reveal<.92) || x<18 || x>w-18 || y<20 || y>h-20 ||
        (viewer.open && (y<82 || y>h-(w<760?140:85) || (!detail.hidden && i+1===index)));
      el.hidden=hide;
      if(!hide) el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    });
  }
  const dome=new Float32Array(4),touches=new Map();
  const drag=new Float32Array(2);
  function resetDome() {
    pointer=null;
    dome[3]=0;
    drag.fill(0);
  }
  const active=()=>section.classList.contains('universe');
  let scrolling=0;
  function stopScroll() {
    cancelAnimationFrame(scrolling);
    scrolling=0;
  }
  for(const event of ['wheel','touchstart','pointerdown','keydown'])
    window.addEventListener(event,stopScroll,{passive:true});
  function centreSection() {
    const box=section.getBoundingClientRect(),header=$('header').getBoundingClientRect().bottom;
    // On short screens keep the heading and telescope visible above the list.
    const delta=box.top-header-Math.max(0,(innerHeight-header-box.height)/2);
    if(Math.abs(delta)<5 || $('.still')) return;
    const from=scrollY,start=performance.now();
    function scroll(now) {
      const t=Math.max(0,Math.min(1,(now-start)/850));
      window.scrollTo({top:from+delta*t*t*(3-2*t),behavior:'instant'});
      scrolling=t<1?requestAnimationFrame(scroll):0;
    }
    scrolling=requestAnimationFrame(scroll);
  }
  const observer=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    request();
  });
  const resize=new ResizeObserver(measure),motion=new MutationObserver(request);
  function request() {
    if(!frame && active() && (visible || viewer.open)) frame=requestAnimationFrame(draw);
  }
  function measure() {
    if(!active()) return;
    const host=viewer.open?viewer:section;
    const w=host.clientWidth,h=host.clientHeight;
    const density=Math.min(devicePixelRatio,2.5,Math.sqrt(3600000/(w*h)));
    const width=Math.floor(w*density),height=Math.floor(h*density);
    if(canvas.width!==width) canvas.width=width;
    if(canvas.height!==height) canvas.height=height;
    const bounds=section.getBoundingClientRect(),awards=$('.awards',section).getBoundingClientRect();
    const stacked=matchMedia('(max-width:820px)').matches;
    const top=awards.top-bounds.top;
    section.style.setProperty('--award-top',`${top}px`);
    let cx=stacked?w*.46:awards.left-bounds.left-w*.07;
    let cy=stacked?(scope.getBoundingClientRect().bottom-bounds.top+top)/2:h*.53;
    let size=stacked?Math.min(w*1.05,570):Math.min(w*.62,h*1.42);
    if(viewer.open) {
      cx=w/2;cy=h/2;
      size=Math.min(w*1.02,h*1.26);
    }
    const matrix=telescope.getScreenCTM();
    const pivot=new DOMPoint(142,139).matrixTransform(matrix);
    dome[2]=parseFloat(getComputedStyle(dot,'::after').width)*1.1;
    layout={w,h,cx,cy,size,density,pivotX:pivot.x-bounds.left,
      pivotY:pivot.y-bounds.top-section.clientTop,offset:5.5*matrix.a};
    request();
  }
  function draw(now) {
    frame=0;
    if(!active() || !(visible || viewer.open)) return;
    if(turningIn) {
      // Advance by rendered frames so a slow modal layout cannot skip the
      // first part of the rotation. Keep the star field frozen until it ends.
      const {angle}=turningIn;
      turningIn.elapsed+=Math.max(0,Math.min(32,now-turningIn.last));
      turningIn.last=now;
      drawBarrel(angle,Math.min(1,turningIn.elapsed/turnMs));
      if(turningIn.elapsed>=turnMs) {
        turningIn=null;
        throughLens(false);
      }
      request();
      return;
    }
    const still=!!$('.still'),dt=Math.min(.05,(now-last)/1000);
    last=now;
    if(!still) clock+=dt;
    if(travel.length) {
      const progress=travel[0].effect.getComputedTiming().progress;
      // The aperture is closed throughout the pivot. Keep the telescope
      // moving without drawing a second, invisible full-screen star field.
      if(drawPivot(progress)) {
        request();
        return;
      }
    }
    const ease=still?1:1-Math.exp(-dt*5);
    if(still || viewer.open) resetDome();
    if(pointer || dome[3]) {
      const relax=Math.exp(-dt*6.5);
      drag[0]*=relax;drag[1]*=relax;
      if(pointer) {
        const box=canvas.getBoundingClientRect();
        let x=pointer.x-box.left,y=pointer.y-box.top;
        // Friction pulls a little fabric along, then releases it under tension.
        if(dome[3] && Math.hypot(x-dome[0],y-dome[1])<4*dome[2]) {
          // Let the contact point trail the hand, bounded even on fast swipes.
          const dx=x-dome[0],dy=y-dome[1];
          const lag=Math.min(Math.exp(-dt*15),dome[2]*.65/Math.max(1,Math.hypot(dx,dy)));
          x-=dx*lag;y-=dy*lag;
          drag[0]+=(x-dome[0])*.57;
          drag[1]+=(y-dome[1])*.57;
          const limit=Math.max(1,Math.hypot(...drag)/(dome[2]*.62));
          drag[0]/=limit;drag[1]/=limit;
        }
        dome[0]=x;dome[1]=y;
      }
      dome[3]+=((pointer?1:0)-dome[3])*(1-Math.exp(-dt*21));
      if(!pointer && dome[3]<.001) dome[3]=0;
    }
    // Interpolate the visible span, so the point under a zoom gesture
    // stays anchored even while the camera is still catching up.
    for(const key of ['x','y']) camera[key]+=(goal[key]-camera[key])*ease;
    camera.zoom=1/((1-ease)/camera.zoom+ease/goal.zoom);
    // A sparse scattering first, then an exponential rush of individual stars.
    const t=Math.min(1,Math.max(0,(now-started-400)/2900));
    const reveal=still || viewer.open ? 1 : Math.expm1(t*5)/Math.expm1(5);
    render(layout,camera,dome,drag,clock,reveal);
    projectAwards(reveal);
    if(!viewer.open) restBarrel(false,still?1:1-Math.exp(-dt*5.5),still?Infinity:dt*2.25);
    if(viewer.open) {
      const text=`${camera.zoom.toFixed(1)}×`;
      if(meter.value!==text) meter.value=text;
    }
    if(!still) request();
  }
  function sweep(e) {
    if(!active() || viewer.open || $('.still') || e.pointerType==='touch') return;
    pointer={x:e.clientX,y:e.clientY};
  }
  section.addEventListener('pointermove',sweep);
  section.addEventListener('pointerleave',()=>pointer=null);
  function aim(i) {
    index=(i+views.length)%views.length;
    goal={...views[index]};
    label.textContent=goal.name;
    home.textContent=index?'← Galaxy map':'Observatory';
    detail.hidden=!index;
    if(index) {
      const {award,issuer,title}=markers[index-1];
      $('a',detail).href=award.href;
      $('small',detail).textContent=issuer;
      $('strong',detail).textContent=title;
    }
    request();
  }
  function move(x,y) {
    const edge=.68-.28/goal.zoom;
    goal.x=Math.max(-edge,Math.min(edge,x));
    goal.y=Math.max(-edge,Math.min(edge,y));
    label.textContent='Free view';
    home.textContent='← Galaxy map';
    detail.hidden=true;
    request();
  }
  function zoom(factor,x=layout.cx,y=layout.cy) {
    const old=goal.zoom;
    goal.zoom=Math.max(.8,Math.min(36,old*factor));
    const diff=(1/old-1/goal.zoom)/layout.size;
    move(goal.x+(x-layout.cx)*diff,goal.y+(y-layout.cy)*diff);
  }
  home.onclick=()=>aim(0);
  prev.onclick=()=>aim(index-1);
  next.onclick=()=>aim(index+1);
  exit.onclick=leave;
  viewer.oncancel=e=>{e.preventDefault();leave();};
  out.onclick=()=>zoom(1/1.65);
  into.onclick=()=>zoom(1.65);
  viewer.onkeydown=e=>{
    if(e.key==='ArrowLeft') prev.click();
    else if(e.key==='ArrowRight') next.click();
    else if(e.key==='+' || e.key==='=') into.click();
    else if(e.key==='-') out.click();
    else if(e.key==='Home') aim(0);
    else return;
    e.preventDefault();e.stopPropagation();
  };
  canvas.onwheel=e=>{
    if(!viewer.open) return;
    e.preventDefault();
    zoom(Math.exp(-e.deltaY*(e.deltaMode ? .04 : .002)),e.clientX,e.clientY);
  };
  let tap;
  function landmark(e) {
    const {cx,cy,size}=layout,span=size*camera.zoom;
    const x=(e.clientX-cx)/span+camera.x,y=(e.clientY-cy)/span+camera.y;
    return views.findIndex((view,i)=>i>0 && Math.hypot(view.x-x,view.y-y)<Math.max(.055,22/span));
  }
  canvas.onpointerdown=e=>{
    if(!viewer.open) return;
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId,e);
    tap=touches.size===1?e:null;
  };
  function gesture() {
    const [a,b=a]=touches.values();
    return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,
      d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};
  }
  canvas.onpointermove=e=>{
    if(!viewer.open) return;
    if(!touches.has(e.pointerId)) {
      canvas.style.cursor=landmark(e)>0?'zoom-in':'';
      return;
    }
    if(tap && Math.hypot(tap.clientX-e.clientX,tap.clientY-e.clientY)<5) return;
    tap=null;
    const a=gesture();
    touches.set(e.pointerId,e);
    const b=gesture();
    if(a.d && b.d) zoom(b.d/a.d,a.x,a.y);
    const span=layout.size*goal.zoom;
    move(goal.x+(a.x-b.x)/span,goal.y+(a.y-b.y)/span);
  };
  canvas.onpointerup=e=>{
    if(!viewer.open || !tap) return;
    const i=landmark(e);
    if(i>0 && camera.zoom<views[i].zoom*.9) aim(i);
    else zoom(1.8,e.clientX,e.clientY);
  };
  canvas.onlostpointercapture=e=>{touches.delete(e.pointerId);pointer=tap=null;};
  canvas.onwebglcontextrestored=()=>{
    render=galaxyRenderer(canvas,galaxyCatalogue(variant).points);
    request();
  };
  // Freeze the section while its live star field moves to the top layer.
  // WebGL's drawing buffer may have been discarded since the previous frame.
  function freezeSky() {
    backdrop.width=canvas.width;backdrop.height=canvas.height;
    resetDome();
    render(layout,camera,dome,drag,clock,1);
    backdrop.getContext('2d').drawImage(canvas,0,0);
    section.append(backdrop);
  }
  const turnMs=856;
  let travel=[],leaving=false,drawPivot,turningIn;
  const turning=document.createElement('canvas');
  turning.setAttribute('aria-hidden','true');
  turning.className='scope-model';
  turning.width=700;turning.height=456;
  const drawBarrel=pivotBarrel();
  const defaultYaw=.21*Math.PI/2;
  const defaultBearing=-34*Math.PI/180;
  let bearing=defaultBearing,targetBearing=bearing,restYaw=defaultYaw,targetYaw=defaultYaw;
  let lensGlow=0,targetGlow=0;
  function restBarrel(force=false,ease=0,maxStep=Infinity) {
    // Stay on one continuous arc, including when crossing the left horizon.
    const step=Math.max(-maxStep,Math.min(maxStep,(targetBearing-bearing)*ease));
    const yaw=restYaw+(targetYaw-restYaw)*ease;
    const glow=lensGlow+(targetGlow-lensGlow)*ease;
    if(force || glow>.002 || Math.abs(step)>.0001 || Math.abs(yaw-restYaw)>.0001 || Math.abs(glow-lensGlow)>.001) {
      bearing+=step;
      restYaw=yaw;
      lensGlow=glow;
      drawBarrel(bearing,0);
    }
  }
  scope.append(turning);
  drawBarrel(bearing,0);
  let returning=0;
  // Park the same model in normal view, then stop rendering.
  function returnToMap() {
    const start=performance.now(),angle=bearing,yaw=restYaw,glow=lensGlow;
    const turn=defaultBearing-angle;
    const duration=460+Math.abs(turn)*370;
    scope.classList.add('settling');
    function settle(now) {
      const t=$('.still')?1:Math.max(0,Math.min(1,(now-start)/duration));
      const u=t*t*(3-2*t);
      bearing=angle+turn*u;
      restYaw=yaw+(defaultYaw-yaw)*u;
      lensGlow=glow*(1-u);
      drawBarrel(bearing,0);
      if(t<1) {
        returning=requestAnimationFrame(settle);
      } else {
        returning=0;
        scope.classList.remove('settling');
      }
    }
    settle(start);
  }

  // Project successive circular sections of the tube onto the plane of the
  // original SVG. The eyepiece swings towards us, with the objective behind it.
  function pivotBarrel() {
    const ctx=turning.getContext('2d');
    const ease=t=>.5-.5*Math.cos(Math.PI*Math.min(1,t));
    return (angle,t)=>{
      // Linger at the three-quarter view instead of spending most of
      // the turn almost side-on or looking straight down the tube.
      const swing=.58*t+.42*ease(t);
      // Enter and leave the eyepiece from the current tracking pose.
      const yaw=restYaw+(Math.PI/2-restYaw)*swing;
      const depth=Math.sin(yaw),side=Math.cos(yaw);
      const perspective=depth/154;
      const scaleAt=x=>1/(1+x*depth*perspective);
      // Rotate about the side bearing on the tripod, not the tube's axis.
      // During the push into the eyepiece the camera centres on the glass.
      const wall=17,hingeScale=1/(1-wall*side*perspective);
      const hingeX=wall*depth*hingeScale,hingeY=5.5*hingeScale;
      ctx.setTransform(2,0,0,2,0,0);
      ctx.clearRect(0,0,350,228);
      ctx.translate(142,139);
      ctx.rotate(angle*(1-ease(t))-.13*Math.sin(Math.PI*t));
      ctx.translate(-hingeX*(1-swing),-hingeY+(hingeY-5.5)*swing);
      // Project the near half of a circular cross-section. Both ends of
      // each collar follow this curve, including the narrow painted bands.
      function arc(x,r,back) {
        for(let j=0;j<=20;j++) {
          const a=(j/20-.5)*Math.PI*(back?-1:1);
          const z=r*Math.cos(a),s=1/(1+(x*depth-z*side)*perspective);
          ctx.lineTo((x*side+z*depth)*s,r*Math.sin(a)*s);
        }
      }
      function face(x,r,fill) {
        if(depth+x*perspective<=0) return;
        const s=scaleAt(x);
        ctx.fillStyle=fill;
        ctx.beginPath();
        ctx.ellipse(x*side*s,0,r*(depth+x*perspective)*s*s,r*s,0,0,tau);
        ctx.fill();
      }
      function tube(a,b,r,paint,cap=paint) {
        if(cap) face(a,r,cap);
        ctx.fillStyle=paint;
        ctx.beginPath();
        arc(b,r,false);
        arc(a,r,true);
        ctx.closePath();
        ctx.fill();
      }
      function metal(r) {
        const shell=ctx.createLinearGradient(0,-r,0,r);
        const shade=Math.sin(yaw*1.55);
        shell.addColorStop(0,`rgb(${255-91*shade},${255-79*shade},${255-65*shade})`);
        shell.addColorStop(.23+.15*depth,'white');
        shell.addColorStop(.61,`rgb(${255-55*shade},${255-48*shade},${255-39*shade})`);
        shell.addColorStop(.91,`rgb(${255-172*shade},${255-153*shade},${255-131*shade})`);
        shell.addColorStop(1,'#d4dee9');
        return shell;
      }
      const shell=metal(18);
      if(lensGlow>.002 && t<.5) {
        // Cast light forward from the objective, behind the opaque rim.
        const pulse=.5-.5*Math.cos(clock*tau/3.4);
        const s=scaleAt(74),front=74*side*s;
        ctx.save();
        ctx.translate(front,0);
        ctx.globalAlpha=lensGlow*(1-2*t)*(.52+.48*pulse);
        // Keep the source inside the lens and let the light fan outward.
        ctx.scale((68+14*pulse)*side*s,(64+12*pulse)*s);
        const beam=ctx.createRadialGradient(0,0,0,.54,0,.61);
        beam.addColorStop(0,'#ffca76ed');
        beam.addColorStop(.24,'#ff963ab0');
        beam.addColorStop(.58,'#ff691b50');
        beam.addColorStop(1,'#ff550000');
        ctx.fillStyle=beam;
        ctx.fillRect(0,-1,1.2,2);
        ctx.restore();
      }
      // Paint from the orange objective rim back towards the observer.
      tube(69,74,20,'#fa582a');
      tube(60,69,21,shell);
      tube(-20,60,18,shell);
      for(const x of [53,-6,-11]) tube(x,x+1.6,18.1,'#15212c',null);
      face(-20,15,'#26323e');
      face(-20,13.5,'#cbd3db');
      // The face narrows in perspective around the same bearing centre.
      const visibleWidth=side-wall*perspective;
      if(visibleWidth>0) {
        const s=hingeScale;
        ctx.save();
        ctx.translate(hingeX,hingeY);
        ctx.transform(visibleWidth*s*s,-5.5*depth*perspective*s*s,0,s,0,0);
        disc(ctx,0,0,10,'#111820');disc(ctx,0,0,8.5,'white');
        disc(ctx,0,0,5,'#111820');disc(ctx,0,0,3.5,'white');
        ctx.restore();
      }
      tube(-53,-20,11,metal(13));
      tube(-47,-45,11,'#14202b',null);
      face(-53,9,'#273543');
      tube(-82,-53,5,metal(7));
      tube(-87,-82,5+depth*2,'#101822');
      face(-87,6.7,'#667584');
      face(-87,6.2,'#101822');
      face(-87,5,'#030609');
      const eye=-87*side*scaleAt(-87);
      const glass=ctx.createRadialGradient(eye-2,-3,0,eye,0,11);
      glass.addColorStop(0,'#769bb9');
      glass.addColorStop(.32,'#223446');
      glass.addColorStop(.8,'#04080e');
      glass.addColorStop(1,'#253d56');
      face(-87,4.7,glass);
    };
  }
  function finishTravel() {
    turningIn=null;
    viewer.style.removeProperty('clip-path');
    for(const animation of travel) animation.cancel();
    travel=[];
    viewer.classList.remove('travelling','returning');
    rim.remove();
    restBarrel(true);
    drawPivot=null;
  }
  function throughLens(reverse) {
    // Entry has already turned the barrel; exit ends with the reverse turn.
    const turn=reverse?turnMs:0;
    const duration=turn+(reverse?638:1610);
    const rotationEnd=turn/duration;
    const afterTurn=ms=>(turn+ms)/duration;
    const aperture=afterTurn(reverse?44:70);
    const glass=afterTurn(reverse?132:200);
    const push=afterTurn(reverse?231:355);
    const centre=afterTurn(reverse?506:1210);
    viewer.style.setProperty('--travel-time',`${duration}ms`);
    viewer.classList.toggle('returning',reverse);
    viewer.classList.add('travelling');
    viewer.append(rim);
    const matrix=telescope.getScreenCTM();
    const pivot=new DOMPoint(142,133.5).matrixTransform(matrix);
    const radius=16*matrix.a;
    const {w,h}=layout;
    const options={duration,direction:reverse?'reverse':'normal',fill:'both'};
    const animate=(el,keys)=>travel.push(el.animate(keys,options));
    const angle=bearing;
    drawPivot=progress=>{
      if(reverse) drawBarrel(angle,Math.min(1,progress/rotationEnd));
      return progress<rotationEnd;
    };
    drawPivot(reverse?1:0);
    // Meet the eyecup head-on before pushing through its narrow aperture.
    const reach=Math.hypot(w,h)*.86;
    const stops=[
      [0,pivot.x,pivot.y,0],
      [aperture,pivot.x,pivot.y,0],
      [glass,pivot.x,pivot.y,radius],
      [push,pivot.x,pivot.y,radius*3.2],
      [centre,w/2,h/2,Math.min(w,h)*.48],
      [1,w/2,h/2,reach]
    ];
    const keys=fn=>stops.map(([offset,x,y,r],i)=>{
      let easing='ease-in-out';
      if(i===3) easing=reverse?'cubic-bezier(.42,0,.25,1)':'cubic-bezier(.36,0,.62,.77)';
      if(i===4 && !reverse) easing='cubic-bezier(.36,.04,.34,1)';
      return {offset,easing,...fn(x,y,r)};
    });
    animate(viewer,keys((x,y,r)=>({clipPath:`circle(${r}px at ${x}px ${y}px)`})));
    animate(rim,keys((x,y,r)=>({transform:`translate(${x}px,${y}px) scale(${r/100})`})));
    animate(canvas,keys((x,y,r)=>({
      transform:`translate(${x-w/2}px,${y-h/2}px) scale(${Math.min(1,Math.max(.03,2*r/Math.min(w,h)))})`
    })));
    for(const el of all('.optics,.scope-top,.scope-bottom,.scope-guide,.sky-labels,.sky-award',viewer))
      animate(el,[{opacity:0},{opacity:0,offset:afterTurn(reverse?407:1009)},{opacity:1}]);
    travel[0].onfinish=()=>{
      finishTravel();
      if(reverse) viewer.close();
    };
  }
  function leave() {
    if(leaving) return;
    leaving=true;
    if(turningIn || travel.length || $('.still')) {
      finishTravel();
      viewer.close();
    } else throughLens(true);
  }
  scope.addEventListener('click',()=>observe(0));
  function observe(target) {
    if(!active()) return dot.click();
    if(viewer.open) return;
    stopScroll();
    leaving=false;
    if(!$('.still')) freezeSky();
    const gutter=innerWidth-document.documentElement.clientWidth;
    document.body.style.setProperty('--scope-gutter',`${gutter}px`);
    if(!viewer.isConnected) document.body.append(viewer);
    viewer.prepend(canvas);
    if(picker) viewer.append(picker);
    viewer.showModal();
    resetDome();
    camera={...views[0]};
    aim(target);
    measure();
    resize.observe(viewer);
    if(!$('.still')) {
      viewer.style.clipPath='circle(0px)';
      turningIn={angle:bearing,elapsed:0,last:performance.now()};
    }
  }
  viewer.onclose=()=>{
    document.body.style.removeProperty('--scope-gutter');
    finishTravel();
    backdrop.remove();
    backdrop.width=0;
    resize.unobserve(viewer);
    touches.clear();
    canvas.style.removeProperty('cursor');
    resetDome();
    section.append(canvas);
    if(picker) section.append(picker);
    camera={...views[0]};aim(0);
    measure();
  };
  dot.setAttribute('aria-pressed','false');
  dot.onclick=()=>{
    const open=section.classList.toggle('universe');
    dot.setAttribute('aria-pressed',String(open));
    dot.title=open?'Close the galaxy':'Explore the galaxy';
    dot.setAttribute('aria-label',dot.title);
    if(open) {
      if(!render) {
        const catalogue=galaxyCatalogue(variant);
        views=catalogue.views;
        render=galaxyRenderer(canvas,catalogue.points);
      }
      section.append(canvas);
      if(picker) section.append(picker);
      if(returning) {
        cancelAnimationFrame(returning);
        returning=0;
        scope.classList.remove('settling');
      }
      targetBearing=bearing;
      targetYaw=defaultYaw;
      targetGlow=0;
      restBarrel(true);
      started=performance.now();
      if(!$('.still')) canvas.animate([{opacity:0},{opacity:1}],{duration:1400,easing:'ease-in'});
      camera={...views[0]};
      aim(0);
      measure();
      centreSection();
      resize.observe(section);
      observer.observe(section);
      motion.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
      caption.textContent='Look through ↗';
      scope.title='Open full-screen telescope';
      scope.setAttribute('aria-label',scope.title);
    } else {
      stopScroll();
      cancelAnimationFrame(frame);
      frame=0;resetDome();
      resize.disconnect();observer.disconnect();motion.disconnect();
      section.style.removeProperty('--award-top');
      returnToMap();
      picker?.remove();
      canvas.remove();
      caption.textContent='';
      scope.title=original.title;
      scope.setAttribute('aria-label',original.label);
    }
  };
  if(preview) requestAnimationFrame(()=>{if(!active()) dot.click();});
}

// A seeded, three-dimensional point catalogue. Coordinates are in disc
// diameters; every star retains its position and colour across magnifications.
function galaxyCatalogue(variant=0) {
  const random=randomSource(72694);
  // Write directly into the renderer's eight-float vertex format. The
  // tilted Milky Way has ~343k points; leave room for other catalogues.
  let data=new Float32Array((variant>=8?350000:260000)*8),used=0;
  const normal=()=>Math.sqrt(-2*Math.log(random()))*Math.cos(tau*random());
  const ice=[.64,.78,1],blue=[.39,.57,.99],white=[1,.96,.87],gold=[1,.72,.46];
  const rose=[1,.36,.4];
  const views=[{name:'Spiral galaxy',x:0,y:0,zoom:1}];
  function point(x,y,z,color,r,light) {
    if(used===data.length) {
      const larger=new Float32Array(data.length+65536*8);
      larger.set(data);
      data=larger;
    }
    data[used++]=x;
    data[used++]=y;
    data[used++]=z;
    data[used++]=color[0];
    data[used++]=color[1];
    data[used++]=color[2];
    data[used++]=r;
    data[used++]=light;
  }
  function project(x,y,z=0) {
    return [.84*x+.54*y*.64,-.54*x+.84*y*.64,z];
  }
  function star(x,y,z,color,b=1) {
    const bright=random()**12;
    const [u,v]=project(x,y,z);
    point(u,v,z,color,.94+random()*.72+bright*1.12,b*(.18+random()*.31+bright*.51));
  }
  // Distant field, luminous foreground stars and diffraction spikes.
  for(let i=0;i<16000;i++) {
    const bright=random()**15;
    point(random()*2-1,random()*2-1,1+random(),random()<.22?gold:ice,
      .6+random()+bright*1.7,.16+random()*.42);
  }
  for(let i=0;i<115;i++) point(random()*2-1,random()*2-1,1+random(),random()<.4?gold:ice,9+random()*16,.95);
  // Coherent noise breaks up the two main arms into dusty filaments. Sample
  // it in disc coordinates so the gaps remain continuous across star clouds.
  const grid=Float32Array.from({length:65536},()=>random()*2-1);
  function noise(x,y) {
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
    const a=u*u*(3-2*u),b=v*v*(3-2*v),k=i+j*256;
    return (1-b)*((1-a)*grid[k&65535]+a*grid[(k+1)&65535])+
      b*((1-a)*grid[(k+256)&65535]+a*grid[(k+257)&65535]);
  }
  function spiral(r,arm) {
    return 3.85*Math.log(1+10*r)+arm*Math.PI+.17*Math.sin(21*r+arm*4);
  }
  function stream(x,y,color,brightness,gas) {
    const grain=noise(x*23,y*23)+.43*noise(x*73,y*73)+.14*noise(x*194,y*194);
    const extinction=Math.exp(-Math.max(0,grain+.16)*2.9);
    const level=brightness*extinction;
    star(x,y,normal()*.01,color,level);
    if(gas) point(...project(x,y),color,19+random()*23,.075*level);
  }
  const field={random,normal,noise,point,project,stream,star,spiral,white,gold,ice,rose,blue};
  if(variant>=8) milkyWay(field,variant===9);
  else if(variant) alternateGalaxy(variant,field);
  else originalGalaxy(field);
  // Each award is anchored to a real point in the disc, with a loose
  // population of fainter neighbours that resolves as the telescope zooms.
  const targets=[[-.07,-.26,6,white],[.27,-.105,9,ice],[-.24,.14,7,gold],[.082,.248,11,white]];
  targets.forEach(([x,y,zoom,color],i)=>{
    const [u,v]=project(x,y);
    views.push({name:`Credential 0${i+1}`,x:u,y:v,zoom});
    // Negative radius marks a fixed navigation star, immune to the dome.
    point(u,v,0,color,-32,1.45);
    for(let j=0;j<4800;j++) {
      const r=.003+.045*Math.abs(normal()),a=tau*random();
      stream(x+r*Math.cos(a),y+r*Math.sin(a),random()<.6?color:ice,variant>=8?.19:.46,j%9===0);
    }
  });
  return {points:data.subarray(0,used),views};
}

function originalGalaxy({random,normal,noise,point,project,stream,star,spiral,white,gold,ice,rose,blue}) {
  for(let i=0;i<147000;i++) {
    const r=.023+.52*random()**.86,arm=i%2;
    const spur=i%7<2 ? .9*Math.sin(9*r+arm*3) : 0;
    const a=spiral(r,arm)+spur+normal()*(i%3?.21:.65);
    const x=Math.cos(a)*r,y=Math.sin(a)*r;
    const light=Math.min(1,(.55-r)*5)*(.79+.33*noise(x*11,y*11));
    const color=random()<Math.exp(-r*8)?gold:random()<.31?white:random()<.55?blue:ice;
    stream(x,y,color,light,i%11===0);
  }
  // Older stars occupy a diffuse, warmer bulge behind the lanes of dust.
  for(let i=0;i<38000;i++) {
    const r=Math.abs(normal())*.127,a=random()*tau;
    const x=r*Math.cos(a),y=r*Math.sin(a);
    const light=.78*Math.exp(-r*4);
    const color=random()<.68?gold:white;
    if(i%3===0) star(x,y,normal()*.02,color,light*.52);
    else stream(x,y,color,light,i%8===0);
  }
  point(0,0,0,gold,143,1.1);
  point(0,0,0,white,47,1.4);
  for(let i=0;i<290;i++) {
    const r=.08+random()*.36,a=spiral(r,i%2)+.23*normal();
    const x=r*Math.cos(a),y=r*Math.sin(a),color=i%7?ice:rose;
    const width=.002+random()*.013;
    for(let j=0;j<65;j++) stream(x+normal()*width,y+normal()*width,color,.75,j%8===0);
    point(...project(x,y),color,10+width*850,.58);
  }
}

// The young blue population follows spiral density waves. Dust collects
// along their leading edges; the older, warmer disc fills the gaps.
function alternateGalaxy(id,{random,normal,noise,point,project,star,white,gold,ice}) {
  // Reproject the same stellar catalogue without changing its random sequence.
  const tilted=id===7;
  if(tilted) id=6;
  const [arms,pitch,phase,radius,flatten,width,exposure,cold,hot]=[
    [2,3.82,.42,.49,.99,.21,1.01,[.28,.56,1],[1,.62,.31]],
    [2,5.15,1.6,.55,.65,.29,.81,[.45,.7,1],[1,.64,.36]],
    [2,-4.18,1.94,.407,1.24,.22,1.06,[.25,.63,1],[1,.78,.53]],
    [2,-4.35,.53,.463,1.04,.23,1.04,[.51,.49,1],[1,.51,.26]],
    [4,2.77,1.7,.47,1.24,.16,1.18,[.31,.65,1],[1,.74,.42]],
    [4,4.33,.44,.49,1.13,.21,1.32,[.43,.65,1],[1,.68,.39]]
  ][id-1];
  const offset=id*31,hydrogen=[1,.19,.31];
  const height=randomSource(5082);
  const stretch=tilted?1.09:1,squash=tilted?.59:1;
  function emit(x,y,color,level,gas=false) {
    if(tilted) {
      const z=(height()+height()+height()-1.5)*(.012+.038*Math.exp(-90*(x*x+y*y)));
      x*=stretch;y=y*squash+z;
      level*=.84-.44*Math.exp(-((y-.043+.014*noise(28*x,9))**2)/.00032);
    }
    star(x,y,0,color,level);
    if(gas) point(...project(x,y),color,19+random()*17,.063*level);
  }
  function discPoint(r,a) {
    const x=r*Math.cos(a),y=r*Math.sin(a);
    const tide=id===3?-.025*(r/radius)**3:0;
    return [x+tide+.009*noise(14*x,14*y+offset),y*flatten+.011*noise(15*y+offset,15*x)];
  }
  // Milky Way: external view, ~15.5 kpc disc radius, ~4.7 kpc half-bar,
  // two major and two fainter arms with a logarithmic pitch near 13°.
  const home=id===6,kpc=radius/15.5;
  const bar=home?4.7*kpc:id===4?.096:.035;
  for(let i=0;i<140000;i++) {
    const u=random()**.81,r=bar+(radius-bar)*u,arm=i%arms;
    const winding=pitch*Math.log(home?r/bar:(.085+r)/(.085+bar))+phase+tau*arm/arms;
    const wander=.13*Math.sin(19*r+arm*3)+.05*Math.sin(38*r-arm);
    const spur=random()<.24?.76*Math.sin(11*r+arm*2):0;
    const scatter=normal()*(random()<.24?.51:width)+spur;
    const [x,y]=discPoint(r,winding+wander+scatter);
    const cloud=noise(15*x+offset,15*y)+.58*noise(44*x,44*y)+.34*noise(123*x,123*y);
    const lane=scatter+.24+.12*noise(21*x,21*y);
    const dust=(1-.89*Math.exp(-lane*lane*58))*Math.exp(-2.1*Math.max(0,cloud+.21));
    const weight=home && arm%2?.55:1;
    const light=exposure*(id===3?.12+.85*dust:dust)*Math.min(1,(1-u)*5)*Math.min(1,(r+.015)*6.5)*weight;
    const color=random()<.18?white:random()<.54?cold:ice;
    emit(x,y,color,light,i%9===0);
    if(i%457===0 && u>.09) {
      const w=.002+.01*random(),tint=random()<(id===5?.37:.23)?hydrogen:ice;
      point(...project(x*stretch,y*squash),tint,17+w*1150,light*1.2);
      for(let j=0;j<64;j++) emit(x+w*normal(),y+w*normal(),j%3?tint:white,light*.79,j%7===0);
    }
  }
  for(let i=0;i<55000;i++) {
    const r=Math.abs(normal())*(i%3?.23:.094),a=random()*tau;
    const x=r*Math.cos(a),y=r*Math.sin(a)*flatten;
    const dark=noise(x*29+offset,y*29)+.4*noise(91*x,91*y);
    const level=(.44+.23*Math.min(1,r*8))*Math.exp(-r*3.2-1.3*Math.max(0,dark));
    emit(x,y,random()<.5?hot:random()<.6?white:gold,level,i%8===0);
  }
  if(id===4 || home) for(let i=0;i<18000;i++) {
    const x=(random()-.5)*bar*2.1,y=normal()*(home?.034:.022);
    emit(x*Math.cos(phase)-y*Math.sin(phase),(x*Math.sin(phase)+y*Math.cos(phase))*flatten,
      random()<.6?hot:white,.55,i%11===0);
  }
  if(home) {
    // The local Orion spur lies between the main arms, with the Sun
    // roughly 8.2 kpc from the Galactic Centre.
    const sol=8.2*kpc,angle=phase+pitch*Math.log(sol/bar)+Math.PI/4;
    for(let i=0;i<6200;i++) {
      const t=normal()*.24,r=sol*Math.exp(t/pitch)+.008*normal();
      emit(r*Math.cos(angle+t),flatten*r*Math.sin(angle+t),random()<.65?ice:white,.44,i%9===0);
    }
    point(...project(sol*Math.cos(angle)*stretch,flatten*sol*Math.sin(angle)*squash),white,25,1.38);
  }
  if(id===3) {
    // Stripped stars bridge the gap to a small, warm companion.
    const cx=-.194,cy=-.37;
    for(let i=0;i<5800;i++) {
      const t=random(),w=.01+.021*t;
      emit(cx-.123*t+w*normal(),cy+.286*t*t+w*normal(),i%4?ice:white,.46,i%8===0);
    }
    for(let i=0;i<9500;i++) {
      const r=.062*Math.abs(normal()),a=random()*tau;
      emit(cx+r*Math.cos(a),cy+.94*r*Math.sin(a),random()<.67?gold:white,.48,i%8===0);
    }
    point(...project(cx,cy),gold,67,1.15);
  }
  point(0,0,0,hot,164,1.65);
  point(0,0,0,white,38,1.6);
}

// External reconstruction in kiloparsecs, not a map of individual stars.
// X points toward the Sun. The bar and disc scales are observational estimates;
// arm continuations on the far side and the small-scale dust are illustrative.
function milkyWay({random,normal,noise,project,point,star,white,ice,gold},tilted) {
  // Wegg et al. (arXiv:1504.01401): half-length 5.0 ± 0.2 kpc, angle 28–33°.
  const degree=Math.PI/180,scale=.031,bar=30*degree,cb=Math.cos(bar),sb=Math.sin(bar);
  const blue=[.32,.56,1],amber=[1,.63,.35],pink=[1,.24,.34];
  // Rotate the entire catalogue, retaining the disc thickness and outer warp.
  const tilt=tilted?65*degree:.55,cos=Math.cos(tilt),sin=Math.sin(tilt);
  function sky(x,y,z) {
    // Undo the shared oblique projection before applying our own inclination.
    return project(scale*x,scale*(y*cos+z*sin)/.64,z*scale);
  }
  function luminous(x,y,z,color,light,gas=false) {
    const clouds=noise(x*.78,y*.78)+.52*noise(x*2.6,y*2.6)+.28*noise(x*7,y*7);
    const extinction=Math.exp(-Math.max(0,clouds+.18)*1.85/(1+Math.exp(z*8)));
    const level=light*extinction*(tilted?.94:1.23);
    // star() applies the shared projection, so give it disc coordinates.
    star(scale*x,scale*(y*cos+z*sin)/.64,z*scale,color,level);
    if(gas) point(...sky(x,y,z),color,16+22*random(),.068*level);
  }
  // Jurić et al. (astro-ph/0510520), SDSS star-count scale lengths and
  // heights. Sample the radial exponential with the area element r dr.
  for(let i=0;i<87000;i++) {
    const thick=random()<.13;
    const r=-(thick?3.6:2.6)*Math.log(Math.max(1e-10,random()*random()));
    const a=tau*random(),x=r*Math.cos(a),y=r*Math.sin(a);
    const z=(thick?.9:.3)*Math.log(Math.max(1e-10,random()))*(random()<.5?-1:1);
    luminous(x,y,z,random()<(thick?.76:.44)?gold:white,thick?.28:.46,i%10===0);
  }
  // A vertically thick inner bulge, tapering into a thin, ~5 kpc half-bar.
  for(let i=0;i<32000;i++) {
    const l=(random()-.5)*10,inner=Math.exp(-l*l/5);
    const w=normal()*(.49+inner*.42);
    const height=random()<(Math.abs(l)/5)**2?.045:.18;
    const z=normal()*(height+.49*Math.exp(-((Math.abs(l)-1.25)**2)/1.9));
    const taper=1-(l/5)**4;
    luminous(l*cb-w*sb,l*sb+w*cb,z,random()<.65?amber:white,(.34+.27*inner)*taper,i%8===0);
  }
  // Central old stars and short inner gas lanes within the bar's ends.
  for(let i=0;i<11500;i++) {
    const r=Math.abs(normal())*.91,a=random()*tau;
    luminous(r*Math.cos(a),r*Math.sin(a),normal()*.35,random()<.7?gold:white,.54,i%7===0);
  }
  for(let i=0;i<8800;i++) {
    const a=random()*tau,r=3.4+.64*Math.cos(2*(a-bar))+.22*normal();
    luminous(r*Math.cos(a),r*Math.sin(a),normal()*.13,i%3?gold:ice,.32,i%9===0);
  }
  // Reid et al. (arXiv:1910.03357), Table 2. Measured azimuth range,
  // kink azimuth, radius, pitch on either side (degrees), width (kpc).
  const norma=[5,54,18,4.46,-1,19.5,.14];
  const scutum=[0,104,23,4.91,14.1,12.1,.23];
  const sagittarius=[2,97,24,6.04,17.1,1,.27];
  const local=[-8,34,9,8.26,11.4,11.4,.31];
  const perseus=[-23,115,40,8.87,10.3,8.7,.35];
  const outer=[-16,71,18,12.24,3,9.4,.65];
  function radius(arm,beta) {
    const [lo,hi,k,r,before,after]=arm;
    const b=Math.min(hi,Math.max(lo,beta));
    const pitch=Math.tan((b<k?before:after)*degree);
    // Extend beyond the data with a representative 13° pitch.
    return r*Math.exp(((k-b)*pitch+(b-beta)*Math.tan(13*degree))*degree);
  }
  // Join Norma to the Outer arm across the unobserved side in log radius.
  const innerEnd=radius(norma,norma[0]),outerEnd=radius(outer,outer[1]);
  function segment(arm,from,to,count,strength) {
    for(let i=0;i<count;i++) {
      const beta=from+(to-from)*random(),a=beta*degree;
      let r=radius(arm,beta);
      if(arm===norma && beta<norma[0]) {
        const t=(norma[0]-beta)/(norma[0]+360-outer[1]);
        r=innerEnd*(outerEnd/innerEnd)**t;
      }
      const width=arm[6]+.042*(r-arm[3]);
      const spread=normal()*width+(random()<.12?.88*Math.sin(a*2.5):0);
      const x=(r+spread)*Math.cos(a),y=(r+spread)*Math.sin(a);
      const fade=Math.min(1,(beta-from)/12,(to-beta)/12);
      association(x,y,r,a,spread,fade*strength,i);
    }
  }
  function association(x,y,r,a,spread,strength,i) {
    const warp=Math.max(0,r-9)**2*.023*Math.sin(a-.28);
    const z=warp+normal()*(.02+.036*Math.max(0,r-7));
    const lane=spread+.29+.15*noise(x,y);
    const dust=1-.86*Math.exp(-lane*lane/.046);
    const light=strength*dust*Math.max(0,Math.min(1,(16-r)*.37))*(1+.48*noise(.44*x,.44*y));
    luminous(x,y,z,random()<.45?blue:ice,light,i%9===0);
    if(i%601===0) {
      const tint=random()<.3?pink:ice;
      point(...sky(x,y,z),tint,17+random()*14,light*.87);
      for(let j=0;j<38;j++) luminous(x+.16*normal(),y+.16*normal(),z,tint,.76*light,j%6===0);
    }
  }
  segment(norma,outer[1]-360,54,24500,.78);
  segment(outer,-85,71,15300,.81);
  segment(scutum,-260,104,29000,1);
  segment(sagittarius,-204,97,23600,.82);
  segment(perseus,-135,235,29500,1);
  segment(local,-18,44,5400,.72);
  // GRAVITY (arXiv:2112.07478) R0; height relative to Reid's maser plane.
  point(...sky(8.277,0,.0055),white,23,1.25);
  point(0,0,0,amber,110,1.18);
  point(0,0,0,white,32,1.1);
}

function galaxyRenderer(canvas,points) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false});
  if(!gl) return simpleStars(canvas,points);
  const program=gl.createProgram();
  function shader(type,source) {
    const s=gl.createShader(type);
    gl.shaderSource(s,'#version 300 es\n'+source);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
    gl.deleteShader(s);
  }
  shader(gl.VERTEX_SHADER,`
    in vec3 position, tint;
    in vec2 star;
    uniform vec2 viewport, origin, centre, drag;
    uniform float size, zoom, time, density, reveal;
    uniform vec4 dome;
    out vec3 colour;
    out float flare;
    void main() {
      // Unlit stars add nothing. Clip them before projecting and shading
      // their sprites during the exponential reveal.
      float birth=fract(float(gl_VertexID)*.61803399);
      if(reveal+.0005<=birth*.98) {
        gl_Position=vec4(2.,2.,2.,1.);
        gl_PointSize=1.;
        return;
      }
      float z=position.z;
      bool sky=z>=1.;
      float seed=position.x*4913.+position.y*1057.;
      float depth=sky?z-.9:.6+z*12.;
      vec2 p;
      if(sky) {
        p=viewport*.5+position.xy*max(viewport.x,viewport.y)*(.66+.014*zoom);
        p-=centre*size*.15*depth;
      } else {
        p=origin+(position.xy-centre)*size*zoom;
      }
      float shade=1.;
      // A rounded contact patch lifts the sheet. The surrounding fabric
      // draws inward over a much wider area, with no hard boundary.
      vec2 delta=p-dome.xy;
      float d2=dot(delta,delta);
      if(dome.w>0. && star.x>0. && d2<9.*dome.z*dome.z) {
        float q=d2/(dome.z*dome.z);
        float wrap=1.-q/9.;
        wrap*=wrap;
        float lift=wrap/(1.+.55*q+.38*q*q);
        vec2 slope=delta/dome.z*lift;
        p+=dome.w*(delta*(.79*lift-.24*wrap)
          +vec2(0.,-.38*dome.z)*lift+drag*wrap);
        shade+=dome.w*(.34*lift-dot(slope,vec2(1.,1.32)));
      }
      gl_Position=vec4((p/viewport*2.-1.)*vec2(1,-1),0.,1.);
      float radius=abs(star.x);
      flare=step(8.,radius);
      float magnify=sky?1.:pow(zoom,.48)*mix(.72,1.31,smoothstep(300.,1120.,size));
      gl_PointSize=max(1.,density*radius*magnify);
      float twinkle=.96+.04*sin(time*1.2+seed);
      float ignition=smoothstep(birth*.98,birth+.0005,reveal+.0005);
      twinkle*=ignition*(1.+1.6*sin(ignition*3.14159));
      float fade=sky?1.:mix(.14,1.15,smoothstep(330.,1400.,size*zoom));
      float glow=sky?1.:mix(.31,1.,smoothstep(320.,1050.,size));
      colour=tint*star.y*twinkle*mix(fade,glow,flare)*shade;
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision mediump float;
    in vec3 colour;
    in float flare;
    out vec4 pixel;
    void main(){
      vec2 p=abs(gl_PointCoord*2.-1.);
      float r=length(p);
      float light=1.-smoothstep(.1,1.,r);
      if(flare>.5) {
        float rays=exp(-min(p.x,p.y)*68.)*max(0.,1.-r);
        light=exp(-r*5.)+.16*rays+exp(-r*26.)*2.;
      }
      pixel=vec4(colour*light,1.);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
  for(const [name,count,offset] of [['position',3,0],['tint',3,3],['star',2,6]]) {
    const id=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(id);
    gl.vertexAttribPointer(id,count,gl.FLOAT,false,32,offset*4);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE);
  const loc={};
  for(const name of ['viewport','origin','centre','size','zoom','time','density','dome','drag','reveal'])
    loc[name]=gl.getUniformLocation(program,name);
  // At telescope magnifications most of the disc is outside the eyepiece.
  // Group original vertex IDs by sky tile once. Additive blending allows
  // tiles to draw in any order. The distant sky has its own projection.
  const side=64,maxDiameter=42;
  const tile=v=>Math.max(0,Math.min(side-1,Math.floor((v+.5)*side)));
  let selection,indices,tiles,offsets;
  function indexStars() {
    const n=points.length/8;
    indices=new Uint32Array(n);
    tiles=new Uint32Array(n);
    offsets=new Uint32Array(side*side+2);
    for(let i=0;i<n;i++) {
      // Keep unusually large flares (including the core) in the always-drawn
      // bucket so they don't inflate the margin around every tile.
      const always=points[i*8+2]>=1 || Math.abs(points[i*8+6])>maxDiameter;
      const cell=always?0:1+tile(points[i*8+1])*side+tile(points[i*8]);
      indices[i]=cell;
      offsets[cell+1]++;
    }
    for(let i=1;i<offsets.length;i++) offsets[i]+=offsets[i-1];
    const next=offsets.slice();
    for(let i=0;i<n;i++) tiles[next[indices[i]]++]=i;
    indices.set(tiles.subarray(0,offsets[1]));
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  function visibleStars(x,y,rx,ry) {
    if(selection && Math.abs(x-selection.x)+rx<=selection.rx &&
       Math.abs(y-selection.y)+ry<=selection.ry &&
       selection.rx<=3*rx && selection.ry<=3*ry) return selection.count;
    if(!indices) indexStars();
    rx*=1.25;ry*=1.25;
    let count=offsets[1];
    const left=tile(x-rx),right=tile(x+rx),bottom=tile(y+ry);
    for(let row=tile(y-ry);row<=bottom;row++) {
      const start=1+row*side;
      const range=tiles.subarray(offsets[start+left],offsets[start+right+1]);
      indices.set(range,count);
      count+=range.length;
    }
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices.subarray(0,count),gl.DYNAMIC_DRAW);
    selection={x,y,rx,ry,count};
    return count;
  }
  function render({w,h,cx,cy,size,density},camera,dome,drag,time,reveal) {
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(loc.viewport,w,h);
    gl.uniform2f(loc.origin,cx,cy);
    gl.uniform2f(loc.centre,camera.x,camera.y);
    gl.uniform1f(loc.size,size);
    gl.uniform1f(loc.density,density);
    gl.uniform1f(loc.zoom,camera.zoom);
    gl.uniform1f(loc.time,time);
    gl.uniform1f(loc.reveal,reveal);
    gl.uniform4fv(loc.dome,dome);
    gl.uniform2fv(loc.drag,drag);
    if(camera.zoom>=5.5 && !dome[3] && reveal===1) {
      const span=size*camera.zoom;
      // Match the shader's maximum point magnification in CSS pixels.
      const edge=1+maxDiameter*.5*1.31*camera.zoom**.48;
      const count=visibleStars(camera.x+(w/2-cx)/span,camera.y+(h/2-cy)/span,
        (w/2+edge)/span,(h/2+edge)/span);
      gl.drawElements(gl.POINTS,count,gl.UNSIGNED_INT,0);
    } else gl.drawArrays(gl.POINTS,0,points.length/8);
  }
  render.replace=next=>{
    points=next;
    selection=indices=tiles=offsets=null;
    gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
  };
  return render;
}

// Use a smaller sample of the same catalogue on devices without WebGL.
function simpleStars(canvas,points) {
  const ctx=canvas.getContext('2d',{alpha:false});
  let indices,image,previous;
  function prepare() {
    const visible=[];
    for(let i=0;i<points.length;i+=8) {
      if(i%40===0 || Math.abs(points[i+6])>8) visible.push(i);
    }
    indices=new Uint32Array(visible);
    previous=null;
  }
  prepare();
  function render(layout,camera,dome,drag,time,reveal) {
    // Unlike the WebGL shader the fallback has no time-dependent twinkle.
    // Leave the last frame on the canvas while the telescope moves over it.
    const state=[layout,camera.x,camera.y,camera.zoom,reveal];
    if(dome[3]) state.push(...dome,...drag);
    if(previous?.length===state.length && state.every((v,i)=>v===previous[i])) return;
    const {w,h,cx,cy,size,density}=layout;
    const {width,height}=canvas;
    if(!width || !height) return;
    if(image?.width!==width || image.height!==height) image=ctx.createImageData(width,height);
    const pixels=image.data;
    pixels.fill(0);
    const skyScale=Math.max(w,h)*.65,scale=size*camera.zoom,radius2=dome[2]**2;
    for(let j=0;j<indices.length;j++) {
      const i=indices[j];
      if(reveal<1 && (i/8*.61803399)%1>reveal) continue;
      const sky=points[i+2]>=1;
      let x=sky?w/2+points[i]*skyScale:cx+(points[i]-camera.x)*scale;
      let y=sky?h/2+points[i+1]*skyScale:cy+(points[i+1]-camera.y)*scale;
      if(x<0 || x>w || y<0 || y>h) continue;
      const dx=x-dome[0],dy=y-dome[1],d2=dx*dx+dy*dy;
      let shade=1;
      if(dome[3] && points[i+6]>0 && d2<9*radius2) {
        const q=d2/radius2,wrap=(1-q/9)**2,lift=wrap/(1+.55*q+.38*q*q);
        const stretch=.79*lift-.24*wrap;
        x+=dome[3]*(dx*stretch+drag[0]*wrap);
        y+=dome[3]*(dy*stretch-.38*dome[2]*lift+drag[1]*wrap);
        shade+=dome[3]*lift*(.34-(dx+1.32*dy)/dome[2]);
      }
      // Accumulate the old 'lighter' rectangles directly. Fractional pixel
      // coverage keeps small stars smooth when panning, without parsing a
      // CSS colour and issuing a canvas draw for every single star.
      const light=255*Math.min(1,Math.max(0,points[i+7]*shade));
      const red=Math.round(points[i+3]*light),green=Math.round(points[i+4]*light),blue=Math.round(points[i+5]*light);
      if(!(red || green || blue)) continue;
      const r=(Math.abs(points[i+6])>8?3:points[i+6]*1.2)*density;
      x*=density;y*=density;
      const right=Math.min(width,x+r),bottom=Math.min(height,y+r);
      const left=Math.max(0,Math.floor(x));
      for(let py=Math.max(0,Math.floor(y));py<bottom;py++) {
        const row=Math.min(py+1,bottom)-Math.max(py,y);
        for(let px=left;px<right;px++) {
          const amount=row*(Math.min(px+1,right)-Math.max(px,x));
          const k=(py*width+px)*4;
          pixels[k]+=red*amount;
          pixels[k+1]+=green*amount;
          pixels[k+2]+=blue*amount;
          pixels[k+3]=255;
        }
      }
    }
    ctx.putImageData(image,0,0);
    previous=state;
  }
  render.replace=next=>{points=next;prepare();};
  canvas.addEventListener('contextrestored',()=>{previous=null;});
  return render;
}
