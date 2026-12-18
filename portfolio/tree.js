'use strict';

// The stem, branches and leaf use the same curve. Its vertical coordinate
// stays linear, so dragging keeps pace with the native scroll position.
function pageTrail() {
  const root=document.documentElement;
  const rail=document.querySelector('.page-trail'),route=rail.querySelector('.route');
  const thumb=route.querySelector('.trail-thumb'),label=thumb.querySelector('span');
  const stops=Array.from(route.querySelectorAll('a'),link=>({
    link,section:document.querySelector(link.hash)
  }));
  const desktop=matchMedia('screen and (min-width:760px) and (min-height:440px) and (hover:hover) and (pointer:fine) and (forced-colors:none)');
  const hero=document.querySelector('.hero'),credentials=document.querySelector('#credentials');
  const trunk=route.querySelector('.trunk');
  const forestLayer=trunk.querySelector('.forest'),footerLayer=trunk.querySelector('.footer');
  let range,top,height,grab,header,forest,forestEnd,footer,galaxy;
  function x(y) {
    const i=stops.findIndex(stop=>stop.at>y);
    if(i<=0) return (i===0?stops[0]:stops.at(-1)).x;
    const start=stops[i-1];
    const t=(y-start.at)/(stops[i].at-start.at);
    const curve=.5-.5*Math.cos(Math.PI*t);
    return start.x+(stops[i].x-start.x)*curve+4*Math.sin(t*Math.PI)**2*Math.sin(y/25);
  }
  // Only the portions crossing the forest, galaxy or footer need pale bark.
  function contrast(y) {
    const a=Math.max(header,forest-y),b=forestEnd-y;
    const c=Math.max(header,(credentials.classList.contains('universe')?galaxy:footer)-y);
    forestLayer.style.clipPath=b>a?`inset(${a-top}px 0 ${height+top-b}px)`:'inset(50%)';
    footerLayer.style.clipPath=c<innerHeight?`inset(${c-top}px 0 -32px)`:'inset(50%)';
    for(const stop of stops) {
      const mid=top+stop.at-14;
      stop.link.classList.toggle('lit',(mid>=a && mid<b) || mid>=c);
    }
  }
  function update() {
    const y=Math.max(0,Math.min(range,scrollY));
    const fraction=y/range;
    const leaf=fraction*height;
    contrast(y);
    thumb.style.transform=`translate(${x(leaf)}px,${leaf}px)`;
    thumb.style.setProperty('--tilt',`${(x(leaf-9)-x(leaf+9))*7}deg`);
    const current=stops.findLast(stop=>stop.y<=y+1)??stops[0];
    const text=`${current.link.textContent} · ${Math.round(fraction*100)}%`;
    if(label.textContent!==text) label.textContent=text;
  }
  function measure() {
    if(!desktop.matches) return;
    range=Math.max(1,root.scrollHeight-innerHeight);
    ({top,height}=route.getBoundingClientRect());
    header=document.querySelector('header').offsetHeight;
    const landscape=hero.getBoundingClientRect();
    forestEnd=landscape.bottom+scrollY;
    forest=forestEnd-landscape.height*.51;
    footer=document.querySelector('footer').getBoundingClientRect().top+scrollY;
    galaxy=credentials.getBoundingClientRect().top+scrollY;
    for(const stop of stops) {
      const y=stop.section.getBoundingClientRect().top+scrollY-header;
      stop.y=Math.max(0,Math.min(range,y));
    }
    // Keep adjacent branches distinct even when two sections share the
    // last viewport. Alternate the side with the most space for leaves.
    for(let i=stops.length-1;i>=0;i--) {
      const stop=stops[i];
      stop.at=Math.min(height*stop.y/range,(stops[i+1]?.at??height+32)-32);
      stop.x=i%2?19:32;
      stop.link.style.top=`${stop.at}px`;
      stop.link.style.left=`${stop.x}px`;
      stop.link.classList.toggle('east',i%2===1);
    }
    // A tapered silhouette, from a fine tip to a slightly wider base.
    const left=[],right=[];
    for(let offset=0;offset<innerHeight+3;offset+=3) {
      const y=Math.min(offset,innerHeight)-top;
      const radius=.7+.65*(y+top)/innerHeight;
      const center=x(y);
      left.push(`${(center-radius).toFixed(2)} ${y}`);
      right.push(`${(center+radius).toFixed(2)} ${y}`);
    }
    trunk.querySelector('#tree-stem').setAttribute('d',`M${left.concat(right.reverse()).join('L')}Z`);
    update();
  }
  const observer=new ResizeObserver(measure);
  function toggle() {
    rail.hidden=!desktop.matches;
    root.classList.toggle('has-trail',desktop.matches);
    if(desktop.matches) {
      for(const el of document.querySelectorAll('body,header,main>section,footer')) observer.observe(el);
      window.addEventListener('scroll',update);
      window.addEventListener('resize',measure);
      measure();
    } else {
      observer.disconnect();
      window.removeEventListener('scroll',update);
      window.removeEventListener('resize',measure);
    }
  }
  function move(e) {
    if(!rail.hasPointerCapture(e.pointerId)) return;
    const position=(e.clientY-top-grab)/height;
    window.scrollTo({top:range*Math.max(0,Math.min(1,position)),behavior:'instant'});
  }
  rail.onpointerdown=e=>{
    if(e.button!==0 || !e.isPrimary || e.target.closest('a')) return;
    measure();
    grab=thumb.contains(e.target)?e.clientY-top-height*scrollY/range:0;
    rail.setPointerCapture(e.pointerId);
    rail.classList.add('descending');
    move(e);
  };
  rail.onpointermove=move;
  rail.onlostpointercapture=()=>rail.classList.remove('descending');
  desktop.onchange=toggle;
  toggle();
}
pageTrail();
