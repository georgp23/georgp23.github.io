'use strict';

// A miniature weather front anchored to the placement, even during a scroll.
let removeStormSky;
function metStorm(button,finish) {
  removeStormSky?.();
  removeStormSky=null;
  const article=button.parentElement,canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d'),still=!!$('.still');
  const duration=6.7,strikes=[.24,.46];
  const random=randomSource(742);
  const drops=Array.from({length:68},()=>({
    x:random()*122-61,start:random(),speed:2.1+random()*2.3,
    floor:132+random()*18,length:6+random()*10
  }));
  const clouds=[
    [-57,70,22],[-35,55,30],[-7,43,33],[27,53,31],[57,68,23],
    [14,72,27],[-21,72,24],[-44,76,17],[44,78,17]
  ];
  const forks=[
    [[[-14,71],[-29,101],[-12,98],[-23,116],[-16,114],[-37,143]],
     [[-20,111],[-39,116],[-46,130]],[[-26,95],[-41,91],[-52,101]]],
    [[[24,67],[6,96],[23,92],[12,110],[29,108],[13,142]],
     [[18,102],[37,97],[33,116],[48,124]],[[21,124],[7,121],[-5,133]]]
  ];
  canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:absolute;pointer-events:none;z-index:2;';
  canvas.width=560;canvas.height=332;
  article.append(canvas);
  function fit() {
    const box=article.getBoundingClientRect(),range=document.createRange();
    range.selectNodeContents($('small',article));
    const date=range.getBoundingClientRect();
    const room=box.right-date.right-6;
    let width=Math.min(248,room),bottom=$('b',article).getBoundingClientRect().top-3;
    // On phones, use the space above the dates opposite the CV link.
    if(room<145) {
      bottom=date.top-3;
      const label=$('.career label').getBoundingClientRect();
      width=Math.min(170,box.width*.58,(bottom-label.bottom)*280/166);
    }
    width=Math.max(64,width);
    const height=width*166/280;
    canvas.style.width=`${width}px`;
    canvas.style.height=`${height}px`;
    canvas.style.top=`${bottom-height-box.top}px`;
    canvas.style.right=`${Math.max(0,(room-width)*.5)}px`;
  }
  fit();
  const observer=new ResizeObserver(fit);
  observer.observe(article);
  const night=document.documentElement.classList.contains('night');
  const stopSound=still?null:soundStorm(duration,strikes);
  const start=performance.now();
  let frame,timer;
  function draw(now) {
    const t=Math.min(1,(now-start)/(duration*1000));
    if(!button.isConnected) return finish();
    const ease=(a,b)=>{
      const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
      return u*u*(3-2*u);
    };
    const clear=ease(.55,.81),exit=1-ease(.91,1);
    const rain=ease(.105,.23)*(1-ease(.55,.7));
    const light=strikes.map(at=>ease(at-.016,at+.003)*(1-ease(at+.015,at+.093)));
    const flash=Math.max(...light);
    const wind=Math.sin(t*16)*4;
    const mist=night?'#a7e5ff':'#4685aa';
    ctx.setTransform(2,0,0,2,280,0);
    ctx.clearRect(-140,0,280,166);
    ctx.lineCap=ctx.lineJoin='round';
    function glow(x,y,r,colour) {
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,colour);g.addColorStop(1,colour+'00');
      disc(ctx,x,y,r,g);
    }
    function arc(x,y,rx,ry,a,b,stroke,line) {
      ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,a,b);
      ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();
    }
    // A warm disc disappears into the cloud, then breaks through again.
    const sky=1-ease(.08,.25)+clear;
    ctx.globalAlpha=sky*ease(0,.08);
    const sunX=39-19*clear,sunY=56+6*clear;
    glow(sunX,sunY,50,night?'#74beed':'#ffb237');
    if(night) {
      ctx.beginPath();
      ctx.arc(sunX,sunY,20,-.18,4.53);
      ctx.bezierCurveTo(sunX-9,sunY+1,sunX+9,sunY+4,sunX+20,sunY-3);
      ctx.fillStyle='#fff1bc';ctx.fill();
      for(let i=0;i<12;i++) {
        const x=-86+i*16,y=20+(i*37)%78,r=2.2+1.1*Math.sin(i+30*t);
        if(Math.hypot(x-sunX,y-sunY)<25) continue;
        path(ctx,[[x-r,y],[x+r,y]],'#ffdfa1',1.2);
        path(ctx,[[x,y-r],[x,y+r]],'#fff5da',1.3);
      }
    } else {
      for(let i=0;i<12;i++) {
        const a=t*1.8+i*tau/12;
        path(ctx,[26,32].map(r=>[sunX+r*Math.cos(a),sunY+r*Math.sin(a)]),'#ff9426',2.7);
      }
      disc(ctx,sunX,sunY,19,'#ff782c');
    }
    // Curled streaks of wind trace the incoming and departing fronts.
    for(let i=0;i<3;i++) {
      const u=(t*3.15+i*.29)%1;
      ctx.globalAlpha=Math.sin(Math.PI*u)*.68*exit*(1-clear);
      ctx.save();ctx.translate(-100+176*u,51+24*i);
      ctx.beginPath();ctx.moveTo(-30,0);ctx.lineTo(15,0);
      ctx.bezierCurveTo(34,0,27,-19,19,-12);
      ctx.bezierCurveTo(14,-8,18,-5,20,-6);
      ctx.strokeStyle=mist;ctx.lineWidth=1.8;ctx.stroke();ctx.restore();
    }
    // Rain becomes an expanding ring and a pair of ballistic splashes.
    if(rain) for(const [i,d] of drops.entries()) {
      const u=(d.start+t*duration*d.speed)%1;
      const x=d.x-(19+wind)*Math.min(1,u/.8);
      const y=72+(d.floor-72)*u/.8;
      const colour=i%3?mist:'#40bcd6';
      ctx.globalAlpha=rain*(.38+i%5*.13);
      if(u<.8) path(ctx,[[x,y],[x+d.length*.31,y-d.length]],colour,i%3?1.45:2);
      else {
        const k=(u-.8)*5;
        ctx.globalAlpha*=1-k;
        arc(x,d.floor,1+9*k,.4+1.6*k,0,tau,colour,1.2);
        if(i%2) for(const side of [-1,1]) disc(ctx,x+side*k*6,d.floor-k*(1-k)*24,1.3,colour);
      }
    }
    // The wind shears the leading edge first. Let the higher billows
    // travel faster than the low scud and thin out into separate wisps.
    for(const [i,[x,y,r]] of clouds.entries()) {
      const side=x<0?-1:1;
      const u=ease(i*.006,.12+i*.009);
      if(!u) continue;
      const delay=(x+57)*.00066+(i%3)*.013;
      const drift=ease(.54+delay,.91+delay);
      const opacity=u*exit*(1-ease(.66+delay,.88+delay));
      if(!opacity) continue;
      const px=x+side*(1-u)*22+wind-drift*(125-y*.68);
      const py=y+Math.sin(t*21+i)*2+drift*(y*.72-27);
      const radius=r*u;
      ctx.save();
      ctx.translate(px,py);
      ctx.scale(1+drift*.74,1-.95*drift);
      ctx.translate(-px,-py);
      const g=ctx.createRadialGradient(px+.32*radius,py-.8*radius,0,px,py,radius*1.36);
      g.addColorStop(0,night?'#a7c7e9':'#b4d9e9');
      g.addColorStop(.32,i<5?'#6489a7':'#4b7495');
      g.addColorStop(.71,night?'#263c60':'#345471');
      g.addColorStop(1,'#1a304d');
      ctx.globalAlpha=opacity;
      disc(ctx,px,py,radius,g);
      ctx.globalAlpha*=.54;
      arc(px,py,radius*.94,radius*.94,4.69,5.65,'#d6f7ff',1.4);
      if(flash) {
        ctx.globalAlpha=flash*.7;
        arc(px,py,radius*.99,radius*.99,.38,2.52,'#acf2ff',2);
      }
      if(clear) {
        ctx.globalAlpha=opacity*clear*.84;
        const fair=ctx.createLinearGradient(px,py-radius,px,py+radius);
        fair.addColorStop(0,night?'#97b7d8':'#ffffff');
        fair.addColorStop(1,night?'#213b63':'#93b6cb');
        disc(ctx,px,py,radius,fair);
      }
      ctx.restore();
    }
    // Fine horizontal vapour trails echo the etched sky in the hero.
    for(let i=0;i<7;i++) {
      const k=ease(.62+.018*i,.90+.015*i);
      if(k===0 || k===1) continue;
      const x=30+i*8-k*132,y=62+(i*17)%44-7*k;
      const length=(28+i*5)*Math.sin(Math.PI*k);
      ctx.globalAlpha=.7*Math.sin(Math.PI*k)*exit;
      path(ctx,[[x-length,y],[x,y]],night?'#b8d3eb':'#879fb1',1.6);
      path(ctx,[[x-length*.8,y-2],[x+5,y-2]],'#fff6dc',1);
    }
    if(clear) {
      const edge=ctx.createLinearGradient(-140,0,-95,0);
      edge.addColorStop(0,'transparent');edge.addColorStop(1,'#000');
      ctx.save();
      ctx.globalCompositeOperation='destination-in';
      ctx.globalAlpha=1;
      ctx.fillStyle=edge;
      ctx.fillRect(-140,0,280,166);
      ctx.restore();
    }
    if(flash) {
      ctx.globalAlpha=flash*.84;
      glow(light[0]>0?-14:24,73,49,'#cbf3ff');
    }
    for(const [i,at] of strikes.entries()) {
      const age=t-at;
      if(age<0 || age>.15) continue;
      const power=1-ease(at+.024,at+.15);
      const [x,y]=forks[i][0].at(-1);
      ctx.globalAlpha=power;
      glow(x,y,22,'#ffae24');
      for(const [j,points] of forks[i].entries()) {
        ctx.globalAlpha=power*(j?.65:1);
        path(ctx,points,'#ff922e44',j?5:12);
        path(ctx,points,'#ffad30',j?2:5);
        path(ctx,points,'#fffad9',j?1:2.3);
      }
      const spread=1-(1-age/.15)**3;
      ctx.globalAlpha=power;
      arc(x,y,4+spread*31,1+spread*4,0,tau,'#ffae33',1.6);
      for(let k=0;k<9;k++) {
        const a=Math.PI*(1.05+k*.11);
        path(ctx,[13,22+k%3*6].map(r=>[x+Math.cos(a)*spread*r,y+Math.sin(a)*spread*r]),'#ffae33',2);
      }
    }
    if(t===1) {
      // Keep the sky from the theme in which the storm was triggered.
      canvas.className='storm-sky';
      removeStormSky=removeCanvas;
      finish();
    } else if(!still) frame=requestAnimationFrame(draw);
  }
  function removeCanvas() {
    observer.disconnect();
    canvas.remove();
  }
  if(still) {
    draw(start+duration*1000*(strikes[0]+.018));
    timer=setTimeout(()=>draw(start+duration*1000),1600);
  } else draw(start);
  return ()=>{
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    stopSound?.();
    if(removeStormSky!==removeCanvas) removeCanvas();
  };
}
