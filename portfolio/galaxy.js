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
  let camera,goal,pan={x:0,y:0},pointer,clock=0,started=0;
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
    const pin=document.createElement('span');
    pin.className='sky-pin';
    pin.setAttribute('aria-hidden','true');
    section.append(pin);
    for(const event of ['pointerenter','focus','pointerleave','blur']) award.addEventListener(event,request);
    return {marker,pin,issuer,title,award};
  });
  function projectAwards(reveal) {
    const {cx,cy,w,h,size}=layout;
    const selected=viewer.open?null:$('.awards a:hover',section) || $('.awards a:focus-visible',section);
    markers.forEach(({marker,pin,award},i)=>{
      const obj=views[i+1],el=viewer.open?marker:pin;
      const x=cx+(obj.x-camera.x)*size*camera.zoom+pan.x*19.2;
      const y=cy+(obj.y-camera.y)*size*camera.zoom+pan.y*19.2;
      const lit=award===selected;
      pin.classList.toggle('lit',lit);
      if(lit) {
        const {pivotX,pivotY,offset}=layout;
        const dx=x-pivotX,dy=y-pivotY;
        // The optical axis runs just above the telescope's pivot.
        const bearing=Math.atan2(dy,dx)+Math.asin(Math.min(1,offset/Math.hypot(dx,dy)));
        telescope.style.setProperty('--bearing',`${bearing.toFixed(4)}rad`);
        // Perspective into the disc: shorter projected spans show more
        // of the eyecup. Allow for elevation when the scope is above the map.
        targetYaw=Math.min(Math.PI/3,Math.atan2(size*.235,Math.hypot(dx,dy*.45)));
      }
      const hide=(!lit && reveal<.92) || x<18 || x>w-18 || y<20 || y>h-20 ||
        (viewer.open && (y<82 || y>h-(w<760?140:85) || (!detail.hidden && i+1===index)));
      el.hidden=hide;
      if(!hide) el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    });
  }
  const wake=new Float32Array(24),touches=new Map();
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
    const {w,h}=layout;
    const parallax=pointer && !still && !viewer.open;
    pan.x+=((parallax ? .5-pointer.x/w : 0)-pan.x)*ease;
    pan.y+=((parallax ? .5-pointer.y/h : 0)-pan.y)*ease;
    // Interpolate the visible span, so the point under a zoom gesture
    // stays anchored even while the camera is still catching up.
    for(const key of ['x','y']) camera[key]+=(goal[key]-camera[key])*ease;
    camera.zoom=1/((1-ease)/camera.zoom+ease/goal.zoom);
    for(let i=0;i<wake.length;i+=4) {
      wake[i+2]*=still?0:Math.exp(-dt*4.2);
      wake[i+3]*=still?0:Math.exp(-dt*4.2);
    }
    // A sparse scattering first, then an exponential rush of individual stars.
    const t=Math.min(1,Math.max(0,(now-started-400)/2900));
    const reveal=still || viewer.open ? 1 : Math.expm1(t*5)/Math.expm1(5);
    render(layout,camera,pan,wake,clock,reveal);
    projectAwards(reveal);
    if(!viewer.open) restBarrel(false,still?1:1-Math.exp(-dt*9));
    if(viewer.open) {
      const text=`${camera.zoom.toFixed(1)}×`;
      if(meter.value!==text) meter.value=text;
    }
    if(!still) request();
  }
  function sweep(e) {
    if(!active() || viewer.open || $('.still')) return;
    const box=canvas.getBoundingClientRect();
    const x=e.clientX-box.left,y=e.clientY-box.top;
    if(pointer && !touches.size) {
      const dx=x-pointer.x,dy=y-pointer.y,d=Math.hypot(dx,dy);
      if(d>0) {
        const speed=Math.min(64,d*1.8)/d;
        wake.copyWithin(4,0,20);
        wake.set([x,y,dx*speed,dy*speed]);
      }
    }
    pointer={x,y};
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
    render=galaxyRenderer(canvas,galaxyCatalogue().points);
    request();
  };
  // Freeze the section while its live star field moves to the top layer.
  // WebGL's drawing buffer may have been discarded since the previous frame.
  function freezeSky() {
    backdrop.width=canvas.width;backdrop.height=canvas.height;
    render(layout,camera,pan,wake,clock,1);
    backdrop.getContext('2d').drawImage(canvas,0,0);
    section.append(backdrop);
  }
  const turnMs=856;
  let travel=[],leaving=false,drawPivot,turningIn;
  const turning=document.createElement('canvas'),barrel=$('.barrel[fill]',telescope);
  turning.setAttribute('aria-hidden','true');
  turning.className='scope-model';
  turning.width=700;turning.height=456;
  const drawBarrel=pivotBarrel();
  const defaultYaw=.21*Math.PI/2;
  let bearing,restYaw=defaultYaw,targetYaw=defaultYaw;
  function restBarrel(force=false,ease=0) {
    // The SVG still supplies the tracking angle and its eased transition.
    const rotation=new DOMMatrix(getComputedStyle(barrel).transform);
    const angle=Math.atan2(rotation.b,rotation.a);
    const yaw=restYaw+(targetYaw-restYaw)*ease;
    if(force || angle!==bearing || Math.abs(yaw-restYaw)>.0001) {
      restYaw=yaw;
      drawBarrel(angle,0);
    }
    bearing=angle;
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
      ctx.setTransform(2,0,0,2,0,0);
      ctx.clearRect(0,0,350,228);
      ctx.translate(142,139);
      ctx.rotate(angle*(1-ease(t))-.13*Math.sin(Math.PI*t));
      ctx.translate(0,-5.5);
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
      // Paint from the orange objective rim back towards the observer.
      tube(69,74,20,'#fa582a');
      tube(60,69,21,shell);
      tube(-20,60,18,shell);
      for(const x of [53,-6,-11]) tube(x,x+1.6,18.1,'#15212c',null);
      face(-20,15,'#26323e');
      face(-20,13.5,'#cbd3db');
      if(side>.25) {
        ctx.globalAlpha=Math.min(1,(side-.25)*4);
        disc(ctx,0,5.5,10,'#111820');disc(ctx,0,5.5,8.5,'white');
        disc(ctx,0,5.5,5,'#111820');disc(ctx,0,5.5,3.5,'white');
        ctx.globalAlpha=1;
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
  scope.addEventListener('click',()=>{
    if(!active()) return dot.click();
    stopScroll();
    leaving=false;
    if(!$('.still')) freezeSky();
    const gutter=innerWidth-document.documentElement.clientWidth;
    document.body.style.setProperty('--scope-gutter',`${gutter}px`);
    if(!viewer.isConnected) document.body.append(viewer);
    viewer.prepend(canvas);
    viewer.showModal();
    pointer=null;pan.x=pan.y=0;wake.fill(0);
    camera={...views[0]};
    aim(0);
    measure();
    resize.observe(viewer);
    if(!$('.still')) {
      viewer.style.clipPath='circle(0px)';
      turningIn={angle:bearing,elapsed:0,last:performance.now()};
    }
  });
  viewer.onclose=()=>{
    document.body.style.removeProperty('--scope-gutter');
    finishTravel();
    backdrop.remove();
    backdrop.width=0;
    resize.unobserve(viewer);
    touches.clear();
    canvas.style.removeProperty('cursor');
    pointer=null;wake.fill(0);
    section.append(canvas);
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
        const catalogue=galaxyCatalogue();
        views=catalogue.views;
        render=galaxyRenderer(canvas,catalogue.points);
      }
      section.append(canvas);
      scope.append(turning);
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
      frame=0;pointer=null;wake.fill(0);
      resize.disconnect();observer.disconnect();motion.disconnect();
      section.style.removeProperty('--award-top');
      telescope.style.removeProperty('--bearing');
      restYaw=targetYaw=defaultYaw;
      turning.remove();
      canvas.remove();
      caption.textContent='';
      scope.title=original.title;
      scope.setAttribute('aria-label',original.label);
    }
  };
}

// A seeded, three-dimensional point catalogue. Coordinates are in disc
// diameters; every star retains its position and colour across magnifications.
function galaxyCatalogue() {
  const random=randomSource(72694),data=[];
  const normal=()=>Math.sqrt(-2*Math.log(random()))*Math.cos(tau*random());
  const ice=[.64,.78,1],blue=[.39,.57,.99],white=[1,.96,.87],gold=[1,.72,.46];
  const rose=[1,.36,.4];
  const views=[{name:'Spiral galaxy',x:0,y:0,zoom:1}];
  function point(x,y,z,color,r,light) {
    data.push(x,y,z,...color,r,light);
  }
  function project(x,y,z=0) {
    return [.84*x+.54*y*.64,-.54*x+.84*y*.64,z];
  }
  function star(x,y,z,color,b=1) {
    const bright=random()**12;
    point(...project(x,y,z),color,.94+random()*.72+bright*1.12,b*(.18+random()*.31+bright*.51));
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
  // Each award is anchored to a real point in the disc, with a loose
  // population of fainter neighbours that resolves as the telescope zooms.
  const targets=[[-.07,-.26,6,white],[.27,-.105,9,ice],[-.24,.14,7,gold],[.082,.248,11,white]];
  targets.forEach(([x,y,zoom,color],i)=>{
    const [u,v]=project(x,y);
    views.push({name:`Credential 0${i+1}`,x:u,y:v,zoom});
    // Negative radius marks a fixed navigation star, immune to the wake.
    point(u,v,0,color,-32,1.45);
    for(let j=0;j<4800;j++) {
      const r=.003+.045*Math.abs(normal()),a=tau*random();
      stream(x+r*Math.cos(a),y+r*Math.sin(a),random()<.6?color:ice,.46,j%9===0);
    }
  });
  return {points:new Float32Array(data),views};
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
    uniform vec2 viewport, origin, pan, centre;
    uniform float size, zoom, time, density, reveal;
    uniform vec4 ripples[6];
    out vec3 colour;
    out float flare;
    void main() {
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
      p+=pan*depth*(sky?67.:32.);
      float energy=0.;
      // Keep the four navigation stars registered with their projected pins.
      for(int i=0;i<6 && star.x>0.;i++) {
        vec2 delta=p-ripples[i].xy;
        float falloff=max(0.,1.-dot(delta,delta)/26500.);
        vec2 impulse=ripples[i].zw*falloff*falloff;
        p+=impulse*depth*(.9+.4*sin(seed))+vec2(-delta.y,delta.x)*length(impulse)*.004;
        energy+=length(impulse)*.02;
      }
      gl_Position=vec4((p/viewport*2.-1.)*vec2(1,-1),0.,1.);
      float radius=abs(star.x);
      flare=step(8.,radius);
      float magnify=sky?1.:pow(zoom,.48)*mix(.72,1.31,smoothstep(300.,1120.,size));
      gl_PointSize=max(1.,density*radius*magnify);
      float twinkle=.96+.04*sin(time*1.2+seed);
      float birth=fract(float(gl_VertexID)*.61803399);
      float ignition=smoothstep(birth*.98,birth+.0005,reveal+.0005);
      twinkle*=ignition*(1.+1.6*sin(ignition*3.14159));
      float fade=sky?1.:mix(.14,1.15,smoothstep(330.,1400.,size*zoom));
      float glow=sky?1.:mix(.31,1.,smoothstep(320.,1050.,size));
      colour=tint*star.y*twinkle*mix(fade,glow,flare)*(1.+energy*.8);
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
  for(const name of ['viewport','origin','pan','centre','size','zoom','time','density','ripples','reveal'])
    loc[name]=gl.getUniformLocation(program,name);
  return ({w,h,cx,cy,size,density},camera,pan,wake,time,reveal)=>{
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(loc.viewport,w,h);
    gl.uniform2f(loc.origin,cx,cy);
    gl.uniform2f(loc.centre,camera.x,camera.y);
    gl.uniform2f(loc.pan,pan.x,pan.y);
    gl.uniform1f(loc.size,size);
    gl.uniform1f(loc.density,density);
    gl.uniform1f(loc.zoom,camera.zoom);
    gl.uniform1f(loc.time,time);
    gl.uniform1f(loc.reveal,reveal);
    gl.uniform4fv(loc.ripples,wake);
    gl.drawArrays(gl.POINTS,0,points.length/8);
  };
}

// Use a smaller sample of the same catalogue on devices without WebGL.
function simpleStars(canvas,points) {
  const ctx=canvas.getContext('2d',{alpha:false});
  return ({w,h,cx,cy,size,density},camera,pan,wake,time,reveal)=>{
    ctx.setTransform(density,0,0,density,0,0);
    ctx.globalCompositeOperation='source-over';
    ctx.fillStyle='black';ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<points.length;i+=8) {
      if((i/8*.61803399)%1>reveal) continue;
      const sky=points[i+2]>=1,flare=Math.abs(points[i+6])>8,fixed=points[i+6]<0;
      if(!flare && i%40) continue;
      let x=sky?w/2+points[i]*Math.max(w,h)*.65:cx+(points[i]-camera.x)*size*camera.zoom;
      let y=sky?h/2+points[i+1]*Math.max(w,h)*.65:cy+(points[i+1]-camera.y)*size*camera.zoom;
      x+=pan.x*19.2;y+=pan.y*19.2;
      if(x<0 || x>w || y<0 || y>h) continue;
      for(let j=0;j<wake.length && !fixed;j+=4) {
        const f=Math.max(0,1-((x-wake[j])**2+(y-wake[j+1])**2)/26500)**2;
        x+=wake[j+2]*f;y+=wake[j+3]*f;
      }
      const r=flare?3:points[i+6]*1.2;
      ctx.fillStyle=`rgba(${points[i+3]*255},${points[i+4]*255},${points[i+5]*255},${points[i+7]})`;
      ctx.fillRect(x,y,r,r);
    }
  };
}
