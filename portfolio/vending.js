// A local, illustrative version of the recommender. The opening order is the
// example from the article. Other scenarios are authored, not API predictions.
function vendingMachine(dot) {
  const machine=$('#vendor'),dialog=$('#coffee'),brew=$('.vend-head button',machine);
  const grid=$('.vend-grid',machine),screen=$('.vend-screen',machine);
  const status=$('.vend-status',screen),tags=$('.vend-tags',screen);
  const [prev,next]=all('button',screen);
  const run=$('.vend-run',machine),result=$('.vend-result',machine);
  const ratings=$('.vend-stars',machine),reset=$('.vend-foot button',machine);
  const tray=$(':scope > canvas',machine);
  const drinks=[
    ['Decaf','#ffb982'],['Matcha','#badb79'],['Cold brew','#e6a270'],
    ['Green tea','#d7e88d'],['Energy drink','#ff8465'],['Coffee','#f2b57f'],
    ['Espresso','#ffa267'],['Yerba mate','#8cdbb5'],['Black tea','#ffce75']
  ];
  const orders=[
    ['I need to focus tonight, but I’m a bit anxious.', ['Focus','Night','Avoid anxiety'],[.960,.776,.774,.769,.764,.739,.630,.607,.587]],
    // Deliberate misses give the visitor something to correct. These are
    // starting scores, so feedback can still overturn the bad matches.
    ['I want iced coffee, but nothing fizzy.', ['Coffee','Cold','Still'],[.42,.51,.86,.36,.91,.69,.49,.41,.28]],
    ['I’m running late. I want one quick shot before work.', ['Energy','Morning','High urgency'],[.25,.52,.74,.32,.79,.81,.94,.57,.44]],
    ['Something leafy and light, please. No milk or foam.', ['Tea','Light','No foam'],[.34,.89,.47,.85,.19,.42,.28,.69,.66]],
    ['I want something green and creamy for a long study session.', ['Focus','Afternoon','Steady energy'],[.45,.92,.64,.77,.38,.65,.47,.75,.69]],
    ['It’s hot out. I want a chilled coffee for my afternoon shift.', ['Energy','Afternoon','Cold'],[.44,.63,.96,.48,.74,.78,.67,.57,.42]],
    ['I want a big coffee to sip through a meeting, not a tiny shot.', ['Coffee','Large cup','Slow sip'],[.58,.43,.72,.28,.34,.85,.88,.27,.44]],
    ['I’d like a gentle, light tea to wind down after work.', ['Relax','Evening','Gentle'],[.78,.67,.21,.93,.14,.24,.17,.48,.69]],
    ['I’m heading out early. Something fizzy I can grab and go?', ['Energy','Morning','On the go'],[.21,.42,.79,.37,.95,.64,.76,.62,.52]],
    ['A hot black tea, please. I really don’t like coffee.', ['Tea','Hot','No coffee'],[.28,.56,.96,.71,.24,.36,.22,.45,.84]],
    ['A slow Sunday morning. I want a big mug of hot coffee.', ['Mood','Weekend','Hot'],[.72,.44,.56,.52,.25,.95,.68,.49,.75]],
    ['I’d love a cold drink with ice and a straw.', ['Cold','Ice','Straw'],[.37,.52,.84,.41,.59,.26,.18,.88,.31]],
    ['I feel foggy. I want something herbal and a little different.', ['Focus','Foggy','Herbal'],[.39,.74,.64,.78,.46,.52,.47,.94,.56]],
    ['I want a proper espresso. No ice, no tea, just a shot.', ['Coffee','Hot','Short shot'],[.39,.29,.38,.90,.32,.68,.84,.37,.41]],
    ['I fancy a strong, classic cup of tea with breakfast.', ['Balance','Morning','Tea'],[.41,.58,.23,.74,.17,.68,.51,.62,.96]]
  ];
  const key='gp-brew-ratings-v1',still=()=>!!$('.still');
  let history=[],index=0,served,frame,stopSound;
  try {
    const data=JSON.parse(localStorage.getItem(key));
    if(Array.isArray(data)) history=data.filter(([id,n])=>drinks[id] && Number.isInteger(n) && n>=1 && n<=5);
  } catch {}
  function save() {
    try { localStorage.setItem(key,JSON.stringify(history)); } catch {}
    count();
  }
  function count() {
    $('.vend-foot b',machine).textContent=`${history.length} rating${history.length===1?'':'s'}`;
  }
  function scores() {
    return orders[index][2].map((base,id)=>{
      const own=history.filter(([drink])=>drink===id);
      if(!own.length) return base;
      // A running mean stands in for the personal regressor. Use the
      // article's 1–5 normalisation and k=10 adaptive weighting.
      const mean=own.reduce((sum,[,n])=>sum+n,0)/own.length;
      const alpha=1/(1+own.length/10);
      return alpha*base+(1-alpha)*(mean-3)/2;
    });
  }
  const cells=drinks.map(([name,colour],id)=>{
    const cell=document.createElement('button');
    cell.className='vend-cell';
    cell.style.setProperty('--drink',colour);
    cell.innerHTML=`<canvas width="160" height="144" aria-hidden="true"></canvas><span><b>${name}</b><em></em></span>`;
    const ctx=$('canvas',cell).getContext('2d');
    ctx.setTransform(3,0,0,3,80,123);
    ctx.lineJoin=ctx.lineCap='round';
    brewCup(ctx,id,1);
    cell.onclick=()=>vend(id);
    grid.append(cell);
    return cell;
  });
  const stars=Array.from({length:5},(_,i)=>{
    const star=document.createElement('button');
    star.setAttribute('aria-label',`Rate ${i+1} out of 5`);
    star.onclick=()=>{
      history.push([served,i+1]);
      save();
      stars.forEach((s,j)=>{
        s.disabled=true;
        s.textContent=j<=i?'★':'☆';
        s.classList.toggle('lit',j<=i);
      });
      const updated=scores();
      light(updated);
      const best=updated.indexOf(Math.max(...updated));
      const name=drinks[best][0];
      status.textContent='SAVED';
      result.textContent=best===served?`Rated ${i+1}/5. ${name} still leads for this request.`:`Rated ${i+1}/5. ${name} now leads for this request.`;
      if(!still()) brewChime(i);
    };
    ratings.append(star);
    return star;
  });
  new ResizeObserver(()=>{
    if(!dialog.open) return;
    const width=tray.clientWidth<390?660:1000;
    if(tray.width!==width) {
      tray.width=width;
      if(!run.disabled) brewScene(tray,served==null?0:6.5,served??0);
    }
  }).observe(machine);
  function light(values,through=8) {
    cells.forEach((cell,i)=>{
      const score=i<=through?values[i]:null;
      const label=score===null?`0${i+1}`:score.toFixed(2);
      $('em',cell).textContent=label;
      cell.style.setProperty('--power',score===null?0:(1+score)/2);
      cell.setAttribute('aria-label',`Try ${drinks[i][0]}${score===null?'':`, score ${label}`}`);
    });
  }
  function cancel() {
    cancelAnimationFrame(frame);
    stopSound?.();
    stopSound=null;
  }
  function vend(alternative,standby=false) {
    cancel();
    const [request,features]=orders[index];
    const values=scores(),best=values.indexOf(Math.max(...values));
    served=standby?null:alternative??best;
    $('.vend-line b',screen).textContent=`${String(index+1).padStart(2,'0')} / ${orders.length}`;
    $('.vend-request div',screen).textContent=`“${request}”`;
    tags.replaceChildren(...features.map(feature=>{
      const span=document.createElement('span');
      span.textContent=feature;
      if(!standby) span.style.visibility='hidden';
      return span;
    }));
    count();
    for(const cell of cells) {
      cell.disabled=!standby;
      cell.setAttribute('aria-pressed','false');
    }
    for(const star of stars) {
      star.disabled=true;
      star.textContent='☆';
      star.classList.remove('lit');
    }
    light(values,-1);
    brew.disabled=run.disabled=!standby;
    if(standby) {
      run.textContent='Next order';
      result.textContent='Press Recommend for a match, or choose a drink yourself.';
      status.textContent='STANDBY';
      brewScene(tray,0,0);
      return;
    }
    const name=drinks[served][0];
    let phase=-1;
    run.textContent='Brewing…';
    result.textContent='Matching the request to nine drink profiles…';
    status.textContent='READING';
    const box=machine.getBoundingClientRect(),view=dialog.getBoundingClientRect();
    if(box.top<view.top+8 || box.bottom>view.bottom-12) {
      const top=dialog.scrollTop+box.top-view.top-Math.max(8,(view.height-box.height-7)/2);
      dialog.scrollTo({top,behavior:still()?'instant':'smooth'});
    }
    const skip=still() || document.hidden;
    if(!skip) stopSound=brewSounds(served);
    const started=performance.now();
    function draw(now) {
      const t=skip || document.hidden || still()?6.5:Math.max(0,(now-started)/1000);
      const step=t>=2.26?12:t>=.96?3+Math.min(8,Math.floor((t-.96)/.12)):Math.floor(t/.32);
      if(step!==phase) {
    phase=step;
        Array.from(tags.children).forEach((tag,i)=>tag.style.visibility=step>=i?'visible':'hidden');
        light(values,step-3);
        if(step>=12) {
          cells[served].setAttribute('aria-pressed','true');
          status.textContent='DISPENSING';
          result.textContent=`${served===best?'Top match':'Your pick'}: ${name} · ${values[served].toFixed(2)} / 1`;
        } else if(step>=3) status.textContent='RANKING';
      }
      brewScene(tray,t,served);
      if(t<6.5) {
        frame=requestAnimationFrame(draw);
        return;
      }
      cancel();
      status.textContent='READY';
      brew.disabled=run.disabled=false;
      run.textContent='Next order';
      for(const item of [...cells,...stars]) item.disabled=false;
      result.textContent=`${name} served. Rate the match or tap another drink to try it.`;
      ratings.setAttribute('aria-label',`Rate ${name} for this scenario`);
    }
    draw(started);
  }
  function change(by) {
    index=(index+by+orders.length)%orders.length;
    vend();
  }
  dot.setAttribute('aria-controls','vendor');
  dot.onclick=brew.onclick=()=>vend();
  dialog.addEventListener('close',()=>vend(null,true));
  prev.onclick=()=>change(-1);
  next.onclick=()=>change(1);
  run.onclick=()=>change(1);
  reset.onclick=()=>{
    history=[];
    save();
    vend(null,true);
  };
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && dialog.open) {
      stopSound?.();
      stopSound=null;
    }
  });
  vend(null,true);
}

// One short, cancellable audio timeline per order. Schedule the moving
// parts and liquid on the audio clock, including when frames are dropped.
function brewSounds(id) {
  const mix=motionAudio();
  if(!mix) return;
  const {audio,start,air,knock,pan,play,layer,filter}=mix;
  function impact(at,volume,rate) {
    layer(knock,volume,start+at,rate).volume.connect(pan);
  }
  function motor(from,to,hz,level) {
    const gain=audio.createGain(),hum=audio.createOscillator();
    hum.type='triangle';
    hum.frequency.setValueAtTime(hz*.56,start+from);
    hum.frequency.exponentialRampToValueAtTime(hz,start+from+.09);
    hum.frequency.exponentialRampToValueAtTime(hz*.67,start+to);
    gain.gain.setValueAtTime(0,start+from);
    gain.gain.linearRampToValueAtTime(level,start+from+.05);
    gain.gain.setValueAtTime(level,start+to-.07);
    gain.gain.linearRampToValueAtTime(0,start+to);
    hum.connect(gain).connect(pan);
    play(hum,start+from,start+to);
  }
  function airBurst(from,seconds,level,hz) {
    const at=start+from;
    const {volume,source}=layer(air,0,at,1);
    volume.connect(filter('bandpass',hz,.8)).connect(pan);
    volume.gain.linearRampToValueAtTime(level,at+.035);
    volume.gain.exponentialRampToValueAtTime(.0001,at+seconds);
    source.stop(at+seconds);
  }
  motor(0,2.34,97,.014);
  for(let j=0;j<3;j++) impact(.32*j,.034,3.2+j*.6);
  for(let j=0;j<9;j++) impact(.96+.12*j,.024,4+j*.18);
  impact(2.26,.115,1.4);
  motor(2.3,2.84,216,.032);
  impact(2.8,.15,id===4?1.7:2.4);
  if(id===4) {
    impact(3.22,.105,3.3);
    airBurst(3.23,.95,.14,4350);
  } else {
    motor(2.92,4.21,128,.023);
    const pour=soundTexture('brew-pour',1.13,(t,n)=>{
      // Overlapping, resonant droplets get higher as the cup fills.
      const a=t*131%1,b=t*83%1;
      const bubble=(p,k)=>Math.sin(tau*p*(k+3*t+1.3*p))*Math.sin(Math.PI*p)**2;
      return (.32*n+.21*bubble(a,5)+.24*bubble(b,9))*Math.min(1,t*12,(1.13-t)*8);
    });
    const stream=layer(pour,.13,start+3.03,1);
    stream.volume.connect(filter('lowpass',2900,-2)).connect(pan);
    airBurst(4.09,.32,.052,2200);
  }
  impact(4.36,.062,2.7);
  motor(4.39,5.04,284,.016);
  airBurst(5.21,.38,.045,970);
  brewChime(id===4 || id===6?3:1,mix,5.84);
  return mix.stop;
}

function brewChime(index,mix=motionAudio(),delay=0) {
  if(!mix) return;
  const {audio,start,pan,play}=mix;
  for(const [i,multiplier] of [1,1.5].entries()) {
    const tone=audio.createOscillator(),gain=audio.createGain();
    const at=start+delay+i*.095;
    tone.frequency.value=multiplier*440*2**(index/12);
    gain.gain.setValueAtTime(0,at);
    gain.gain.linearRampToValueAtTime(.037,at+.009);
    gain.gain.exponentialRampToValueAtTime(.0001,at+.28);
    tone.connect(gain).connect(pan);
    play(tone,at,at+.29);
  }
}

const brewSizes=[
  [13,24,12,'#ffc175','#622f20','#e8af70'],
  [19,19,8,'#f3e4bd','#729337','#cce886'],
  [12,31,9,'#aedce3','#753820','#d68d51'],
  [15,20,9,'#b8e1d3','#91b544','#e5eb8d'],
  [10,34,10,'#ff6034','#ff6034','#ffc56a'],
  [14,31,10,'#ffedca','#63311d','#cd8c4e'],
  [11,15,7,'#f8eee0','#421c12','#d78540'],
  [11,25,8,'#b56939','#719331','#bad861'],
  [15,21,10,'#ffd498','#a54818','#f2a346']
];

// The selector illustrations and the drink in the robot's hand share the
// same little vessels. Origin at the base, liquid clipped to the inner wall.
function brewCup(c,id,fill) {
  const {panel,ink,shell,orange}=robotArt(c);
  const line=(points,colour,width)=>path(c,points,colour,width);
  const oval=(x,y,w,h,colour)=>{
    c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=colour;c.fill();
  };
  const [width,height,base,body,drink,foam]=brewSizes[id];
  c.save();
  const top=-height;
  oval(0,-.4,width+3,2,'#0006');
  if(id===4) {
    panel(-10,-34,20,34,4,'#a6c2cc');
    panel(-10,-31,20,28,2,orange,null);
    line([[-8,-34],[8,-34]],'#e9f7fe',2);
    line([[-7,-28],[-7,-8]],'#ffb490',2);
    polygon(c,[[-9,-10],[9,-25],[9,-14],[-9,-4]],'#d22c24');
    polygon(c,[[1,-28],[-6,-15],[-1,-15],[-4,-6],[6,-19],[1,-19],[5,-28]],'#fff0a2');
    c.restore();
    return;
  }
  if([0,3,6,8].includes(id)) {
    oval(width+1,top*.56,6,height*.29,body);
    oval(width+1,top*.56,3,height*.16,ink);
  }
  if(id===6) {
    oval(1,-1,18,3,shell);
    oval(0,-2,13,1.8,'#b9bdba');
  }
  const form=new Path2D();
  form.moveTo(-width,top);
  const mid=id===7?21:width;
  form.bezierCurveTo(-mid,top*.45,-base-2,-1,-base,0);
  form.lineTo(base,0);
  form.bezierCurveTo(base+2,-1,mid,top*.45,width,top);
  form.closePath();
  c.fillStyle=body;c.fill(form);
  c.lineWidth=1.3;c.strokeStyle=ink;c.stroke(form);
  c.save();c.clip(form);
  if(id===2 || id===8) {
    c.fillStyle=drink;c.fillRect(-width,top*fill,width*2,height*fill);
    if(id===2 && fill>.5) {
      for(const [x,y,a] of [[-5,-21,.34],[4,-24,-.32],[2,-14,.22],[-5,-7,-.2]]) {
        c.save();c.translate(x,y);c.rotate(a);
        panel(-3,-3,7,7,1,'#fee2b490','#fff1d57a');
        c.restore();
      }
    }
  }
  if(id===5) {
    panel(-15,-23,30,17,1,'#c4723e',null);
    c.save();c.translate(0,-15);c.rotate(.55);
    oval(0,0,3.6,6,'#542b24');line([[0,-5],[-1,0],[1,4]],'#e99c56',1.2);c.restore();
  }
  if(id===1 || id===7) {
    for(let i=-18;i<20;i+=5) line([[i,-12],[i+2.5,-8],[i+5,-12]],id===7?'#ffcc78':'#21878a',1.7);
    line([[-17,-6],[17,-6]],id===7?'#ffcc78':'#21878a',1.3);
  }
  if(id===0) {
    disc(c,1,-11,6,'#9b491e');disc(c,3,-13,5,'#ffc175');
    disc(c,5,-14,1,'#9b491e');
  }
  const shade=c.createLinearGradient(-width,0,width,0);
  for(const [stop,col] of [[0,'#06192966'],[.14,'#fff6'],[.28,'#fff1'],[.65,'#fff0'],[1,'#35151366']]) shade.addColorStop(stop,col);
  c.fillStyle=shade;c.fillRect(-width,top,width*2,height);
  c.restore();
  oval(0,top,width,3.6,body);
  oval(0,top,width-1.5,2.5,'#6b6862');
  if(fill) {
    oval(0,top,width-1.5,2.6*fill,foam);
    oval(0,top+.35,(width-3)*fill,1.9*fill,drink);
    for(let j=0;j<5;j++) disc(c,Math.sin(j*14)*width*.62,top+Math.cos(j)*.9,.55*fill,foam);
  }
  if(id===7 || id===2) {
    line([[3,top],[8,-36],[14,-39]],ink,3.6);
    line([[3,top],[8,-36],[14,-39]],id===7?'#d2e2e1':'#ff9963',2);
  }
  if(id===3 || id===8) {
    line([[-3,top],[-10,top-1],[-12,-12]],shell,1);
    panel(-15,-12,6,7,1,id===3?'#338771':'#f17632',null);
  }
  c.restore();
}

function brewScene(canvas,t,id) {
  const c=canvas.getContext('2d');
  const {panel,ink,orange,shell,steel,helmet}=robotArt(c);
  const line=(points,colour,width)=>path(c,points,colour,width);
  const clamp=v=>Math.max(0,Math.min(1,v));
  const mix=(a,b,u)=>a+(b-a)*u;
  const cue=(at,len)=>{const v=clamp((t-at)/len);return v*v*(3-2*v);};
  const press=cue(2.23,.38)-cue(4.12,.38),fill=cue(3.03,1.12);
  const cold=[2,4].includes(id),pour=id!==4 && t>=3.03 && t<4.15;
  const mint='#9df8df';
  const compact=canvas.width===660;
  c.setTransform(2,0,0,2,compact?-170:0,0);
  c.lineCap=c.lineJoin='round';
  const back=c.createLinearGradient(0,0,0,108);
  back.addColorStop(0,'#091721');back.addColorStop(.8,'#254659');back.addColorStop(1,ink);
  c.fillStyle=back;c.fillRect(0,0,500,108);
  for(let i=0;i<2;i++) {
    const x=25+i*401;
    for(let j=0;j<9;j++) panel(x,16+j*7,49,3,1,'#081721',null);
  }
  // Copper feed lines, pressure gauge and the lit dispensing bay.
  for(const x of [93,147,384]) {
    panel(x,0,8,84,1,'#ab5d39');
    line([[x+2,0],[x+2,81]],'#eba264',2);
    for(const y of [7,68]) panel(x-2,y,12,7,1,steel);
  }
  disc(c,123,41,24,'#060e15');disc(c,123,41,22,steel);disc(c,123,41,19,shell);
  for(let i=0;i<13;i++) {
    const a=-3.76+i*.36;
    line([13,16].map(r=>[123+Math.cos(a)*r,41+Math.sin(a)*r]),i>9?orange:ink,1.6);
  }
  const angle=-3.58+press*(2.99+.08*Math.sin(t*32));
  line([[123,41],[123+14*Math.cos(angle),41+14*Math.sin(angle)]],'#cc461e',2);
  disc(c,123,41,2.8,ink);
  panel(169,-6,110,84,8,'#0a1520','#4c626e');
  const lamp=c.createRadialGradient(224,43,3,224,43,58);
  lamp.addColorStop(0,press?'#ffae485c':'#64e3da30');lamp.addColorStop(1,'#111d2800');
  c.fillStyle=lamp;c.fillRect(170,3,108,73);
  for(let j=0;j<2;j++) {
    panel(179+j*84,10,5,50,2,press?'#ffb95f':'#54b5ad',null);
    panel(180+j*84,11,2,47,1,'#fff9',null);
  }
  panel(351,13,23,48,4,'#0b1c28','#475a61');
  for(let i=0;i<6;i++) panel(357,19+i*6,11,3,1,i>=5-press*5?(i<2?orange:mint):'#304350',null);
  panel(-3,84,506,26,1,'#0b1722');
  line([[0,84],[500,84]],steel,3);
  for(let i=0;i<500;i+=13) line([[i,97],[i+6,97]],'#405567',2);
  panel(165,76,118,10,3,'#809aa4');
  for(let x=173;x<=276;x+=8) line([[x,79],[x-2,82]],ink,2);
  // The carriage drops the cup, then the piston extends and retracts.
  const slide=cue(2.3,.53);
  const nozzle=id===4?0:cue(2.72,.3)-cue(4.12,.32);
  if(pour) {
    const liquid=['#be7643','#bad965','#bb693a','#ceee8f','','#b67445','#db9247','#b8d77c','#ffb653'][id];
    const width=Math.sin(Math.PI*fill)**.35*3.6;
    line([[224,28],[224+Math.sin(t*43)*.7,42],[224,68]],liquid,width);
    line([[223,28],[223,60]],'#fff7',width*.26);
  }
  const walk=cue(.48,1.79),carry=cue(4.34,.67),sip=cue(5,.34)-cue(5.65,.45);
  const react=Math.sin(Math.PI*cue(5.73,.77));
  const buzz=[2,4,6].includes(id)?react:0;
  const stride=(walk*3-carry)*tau;
  const x=404-131*walk+carry*39+Math.sin(t*65)*buzz*1.5;
  const y=50+Math.sin(stride)**2*3+cue(4.1,.23)*4-4*carry-9*buzz;
  const reach=cue(3.9,.44);
  // Bring the rim (or straw tip) to the same point on the face for every
  // vessel. The hand follows a point on its side through the rotation.
  const [width,height]=brewSizes[id],straw=id===2 || id===7;
  const tilt=straw?0:.56,angleCup=tilt*sip;
  const lipX=straw?14:width*Math.cos(tilt)+height*Math.sin(tilt);
  const lipY=straw?39:height*Math.cos(tilt)-width*Math.sin(tilt);
  const cupX=mix(224,x-mix(29,10+.94*lipX,sip),carry);
  const cupY=mix(76,y+mix(19,.94*lipY-10,sip),carry)-4*Math.sin(carry*Math.PI);
  const bob=Math.sin(t*5);
  c.save();c.translate(x,y);c.scale(1.27,1.27);
  for(const s of [-1,1]) {
    const step=Math.sin(stride)*s;
    const foot=[s*5+step*7,(84-y)/1.27-2-5*Math.max(0,step)-buzz*8];
    line([[s*4,8],[foot[0]-2,14],foot],ink,5);
    line([[s*4,8],[foot[0]-2,14],foot],steel,2.7);
    panel(foot[0]-5,foot[1]-2,9,4,2,shell);
  }
  line([[7,-2],[14,4],[13+Math.sin(stride)*4,10-react*15]],steel,3.8);
  disc(c,13+Math.sin(stride)*4,10-react*15,3.5,orange);
  panel(-9,-7,18,19,5,shell);
  panel(-6,-3,12,10,1.8,ink,null);
  for(let j=0;j<3;j++) {
    const h=2+(2+2*Math.cos(t*6+j*2))*(.5+buzz);
    panel(-4+j*3,5-h,2,h,1,j===1?orange:mint,null);
  }
  c.save();c.translate(-1,-15+bob*.55);
  c.rotate(.13*Math.sin(stride)-.17*reach+.33*sip+.15*react);
  helmet(2*Math.sin(t*4)+2*buzz*Math.sin(t*45),-1.9+1.8*carry,sip>.72 || (t>1.1&&t<1.2) || (react>.5&&!buzz));
  c.restore();c.restore();
  if(t>=2.3) {
    c.save();
    c.beginPath();c.rect(0,10,500,98);c.clip();
    c.translate(cupX,cupY-77*(1-slide)+2*Math.sin(slide*3*Math.PI)*(1-slide));
    c.rotate(angleCup);
    c.scale(.94,.94);
    brewCup(c,id,id===4?1:fill);
    if(!cold && fill>.65 && t<5.3) {
      c.globalAlpha=.46*cue(3.8,.4)*(1-cue(4.9,.4));
      for(let j=0;j<3;j++) {
        const h=-height-4;
        const u=3*Math.sin(t*7+j);
        const v=j*6-6;
        c.beginPath();c.moveTo(v,h);c.bezierCurveTo(v+u*2,h-5,v-u*2,h-8,v,h-12);
        c.strokeStyle=shell;c.lineWidth=1.5;c.stroke();
      }
    }
    c.restore();
  }
  panel(219,-4,10,18+10*nozzle,2,steel);
  panel(213,11+10*nozzle,22,7,2,orange);
  panel(201,-4,46,13,2,'#496270');
  line([[206,5],[242,5]],'#add0d4',1.5);
  const gripX=mix(x-14-Math.sin(stride)*5,cupX+.84*width*Math.cos(angleCup)+9*Math.sin(angleCup),reach);
  const gripY=mix(y+11,cupY-9*Math.cos(angleCup)+.84*width*Math.sin(angleCup),reach);
  const arm=[[x-10,y-2],[mix(x-16,gripX,.34),mix(y+9,gripY,.52)],[gripX,gripY]];
  line(arm,ink,7);line(arm,steel,4);disc(c,gripX,gripY,5,ink);disc(c,gripX,gripY,3.8,orange);
  if(react>0) {
    c.save();c.translate(x+25,y-26);c.scale(react,react);
    if(buzz) polygon(c,[[0,-13],[-7,2],[-1,1],[-4,13],[8,-3],[2,-2],[6,-13]],'#ffbc4a');
    else {
      disc(c,-4,0,4.5,orange);disc(c,4,0,4.5,orange);
      polygon(c,[[-8,2],[8,2],[0,10]],orange);
    }
    c.restore();
  }
}
