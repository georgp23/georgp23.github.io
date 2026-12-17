'use strict';

// [label, minimum, maximum, step, default, unit]. The editor, renderer and
// downloadable performance all use the same parameter definitions.
const guitarControls={
  Performance:{
    velocity:['Velocity',0,1,.01,.85,'ratio'],
    attack:['Attack',1,30,.1,6,'ms'],
    vibratoDepth:['Vibrato depth',0,30,1,0,'cents'],
    vibratoRate:['Vibrato rate',0,8,.1,5,'Hz']
  },
  Strings:{
    hold:['Minimum hold',0,32,.25,0,'cells'],
    decay:['Decay',.2,8,.05,3,'s'],
    release:['Release',10,2000,5,300,'ms'],
    damping:['Damping',0,1,.01,.2,'ratio'],
    inharmonicity:['Inharmonicity',0,1,.001,.04,'ratio']
  },
  Technique:{
    pluckPosition:['Pluck position',0,1,.01,.5,'ratio'],
    nail:['Nail',0,1,.01,.4,'ratio'],
    stringNoise:['String noise',0,1,.001,.04,'ratio']
  },
  Tone:{
    brightness:['Brightness',0,1,.01,.5,'ratio'],
    bodyResonance:['Body resonance',0,1,.01,.65,'ratio'],
    bass:['Bass',-9,9,.1,0,'dB'],
    reverb:['Reverb',0,200,1,100,'%']
  }
};
const guitarSpecs=Object.assign({},...Object.values(guitarControls));
const guitarDefaults=Object.fromEntries(Object.entries(guitarSpecs).map(([key,s])=>[key,s[4]]));

function guitarProfile(score,edits={}) {
  const g=score.guitar ?? {};
  const base={...guitarDefaults,...g.preset,...edits.preset};
  const names=new Set(['treble',...Object.keys(g.voices??{}),...(g.pattern??[]),...Object.values(g.chords??{}).flat()]);
  if(score.bars && !score.tieLead) {names.add('thumb');names.add('accompaniment');}
  for(const note of g.notes??[]) if(note.voice) names.add(note.voice);
  const voices=Object.fromEntries([...names].map(name=>[name,{...base,...g.voices?.[name],...edits.voices?.[name]}]));
  const profile={base,voices,bend:edits.bend??g.bend??'latch'};
  // The Concert scores specify all 16 controls at every attack. Move the
  // written curves with the sliders instead of flattening them to one value.
  if(score.relativeTone) {
    profile.trims={};
    for(const [role,voice] of Object.entries(voices)) {
      const original=g.voices[role],trim={...g.trims?.[role]};
      for(const key of Object.keys(guitarSpecs)) {
        if(edits.preset?.[key]!=null && edits.voices?.[role]?.[key]==null) {
          const [,min,max]=guitarSpecs[key];
          const shifted=original[key]+(base[key]-g.preset[key]);
          voice[key]=Math.max(min,Math.min(max,Number(shifted.toFixed(6))));
        }
        const delta=voice[key]-original[key];
        if(delta) trim[key]=(trim[key]??0)+delta;
      }
      profile.trims[role]=trim;
    }
  }
  return profile;
}

// Dense single-cell automation can be indexed without changing the order
// of overrides. Keep the original scan for overlapping multi-cell phrases.
const guitarPhraseIndex=new WeakMap();
function guitarPhrases(phrases,cell) {
  if(!phrases) return [];
  if(!guitarPhraseIndex.has(phrases)) {
    let index=null;
    if(phrases.every(p=>Number.isInteger(p.from) && p.to===p.from+1)) {
      index=new Map();
      for(const phrase of phrases) {
        if(!index.has(phrase.from)) index.set(phrase.from,[]);
        index.get(phrase.from).push(phrase);
      }
    }
    guitarPhraseIndex.set(phrases,index);
  }
  const index=guitarPhraseIndex.get(phrases);
  return index?(index.get(Math.floor(cell))??[]):phrases;
}

// Resolve at the scheduled attack, never from a frame counter or pitch.
function guitarNote(score,profile,cell,slot,index,part,size) {
  const g=score.guitar??{};
  const note=g.notes?.find(n=>n.cell===cell && (n.slot??0)===slot &&
    (n.index??0)===index && (n.part??'lead')===part);
  const role=note?.voice ?? g.chords?.[size]?.[index] ?? (part==='lead'?g.pattern?.[cell%g.pattern.length]??'treble':
    part==='bass'?'thumb':'accompaniment');
  const settings={...profile.voices[role]};
  const fraction=score.bars?slot/score.bars[cell][1].trim().split(/\s+/).length:0;
  const at=cell+fraction;
  for(const phrase of guitarPhrases(g.phrases,cell)) {
    if(at<phrase.from || at>=phrase.to || (phrase.voice && role!==phrase.voice)) continue;
    Object.assign(settings,phrase.set);
    const mix=(at-phrase.from)/(phrase.to-phrase.from);
    for(const [key,end] of Object.entries(phrase.ramp??{})) settings[key]+=mix*(end-settings[key]);
  }
  if(profile.trims) {
    for(const [key,delta] of Object.entries(profile.trims[role])) settings[key]+=delta;
  }
  Object.assign(settings,note?.set);
  for(const [key,[,min,max]] of Object.entries(guitarSpecs)) {
    settings[key]=Number.isFinite(settings[key])?Math.min(max,Math.max(min,settings[key])):guitarDefaults[key];
  }
  return settings;
}

// Records supply the timing and articulation; the instrument is shared with
// the keyboard. A preset copies a starting sound, never the score's events.
function liveInstrument(box) {
  const simple=$('.tone-simple',box),menu=$('.tone-menu',box);
  const picker=$('.tone-preset select',simple),voice=$('.tone-voice',menu),bend=$('.tone-bend',menu);
  const panel=box.closest('.loop'),heading=$('.loop-tools strong',panel),back=$('.loop-back',panel);
  const voices={
    treble:{brightness:.64,pluckPosition:.37,nail:.52},
    thumb:{brightness:.32,pluckPosition:.65,bass:2,nail:.1},
    accompaniment:{velocity:.65,damping:.45,release:180}
  };
  const presets=[{title:'Standard',guitar:{preset:{reverb:0},voices}},{title:'Classical guitar',guitar:{voices}}];
  if(typeof recuerdos!=='undefined') presets.push(recuerdos);
  if(typeof laCatedral!=='undefined') presets.push(...laCatedral);
  presets.forEach((p,i)=>picker.add(new Option(p.title,i)));
  const controls=[];
  let settings,profile,bank,page=simple,trigger,custom=false,edits;
  const specs={...guitarSpecs,hold:['Minimum hold',0,4000,1,0,'ms']};
  function show(next,focus) {
    page.hidden=true;
    page=next;
    page.hidden=false;
    heading.textContent=page.dataset.title || (page===simple?'Instrument':'Advanced');
    $('span',back).textContent=page===simple?'Beats':page===menu?'Sound':'Menu';
    if(focus) focus.focus({preventScroll:true});
  }
  function refresh() {
    const base=profile.voices[voice.value]??profile.base;
    for(const {input,key} of controls) {
      const value=settings[key],unit=specs[key][5];
      input.value=value;
      input.style.setProperty('--level',`${100*(value-input.min)/(input.max-input.min)}%`);
      const text=unit==='ratio'?`${Math.round(value*1000)/10}%`:`${value}${unit==='cents'?' ct':unit}`;
      input.nextElementSibling.textContent=text;
      input.setAttribute('aria-valuetext',text);
      input.parentElement.classList.toggle('edited',base[key]!==value);
    }
  }
  function sliders(container,keys) {
    for(const key of keys) {
      const [label,min,max,step]=specs[key];
      const row=document.createElement('label');
      row.innerHTML=`${label}<input type="range" min="${min}" max="${max}" step="${step}" name="${key}"><span aria-hidden="true"></span>`;
      const input=$('input',row);
      input.oninput=()=>{
        custom=true;
        settings[key]=input.valueAsNumber;
        refresh();
      };
      controls.push({input,key});
      container.append(row);
    }
  }
  sliders($('.tone-sliders',simple),['brightness','decay','reverb']);
  $('.tone-advanced',simple).onclick=()=>show(menu,back);
  for(const button of all('.tone-groups button',menu)) {
    const name=button.textContent;
    const group=document.createElement('div');
    group.className='tone-page tone-sliders';
    group.dataset.title=name;
    group.hidden=true;
    sliders(group,Object.keys(guitarControls[name]));
    box.append(group);
    button.onclick=()=>{trigger=button;show(group,back);};
  }
  voice.onchange=()=>{
    const base=profile.voices[voice.value]??profile.base;
    settings=edits[voice.value]??={...base};
    custom=picker.selectedIndex!==0 || !!voice.value || Object.keys(base).some(key=>base[key]!==settings[key]);
    refresh();
  };
  picker.onchange=()=>{
    const preset=presets[picker.selectedIndex];
    profile=guitarProfile(preset);
    edits={};
    // The record counts minimum hold in score cells. Copy the actual
    // duration once so changing the beat tempo cannot change the timbre.
    for(const sound of [profile.base,...Object.values(profile.voices)]) {
      sound.hold=Math.round(sound.hold*60000*(preset.beats??1)/(preset.bpm??120));
    }
    voice.replaceChildren(new Option('Default',''));
    for(const name of Object.keys(preset.guitar?.voices??{}))
      voice.add(new Option(name[0].toUpperCase()+name.slice(1),name));
    voice.disabled=voice.options.length===1;
    bend.value=preset.guitar?.bend??'continuous';
    voice.onchange();
  };
  picker.onchange();
  $('.tone-reset',panel).onclick=()=>{
    picker.selectedIndex=0;
    picker.onchange();
  };
  $('.tone-export',menu).onclick=()=>{
    const data={format:'gp-instrument',version:1,preset:picker.selectedOptions[0].text,
      voice:voice.value,bend:bend.value,engine:custom?'expressive':'standard',settings,
      room:presets[picker.selectedIndex].space??-.26,
      units:Object.fromEntries(Object.entries(specs).map(([key,spec])=>[key,spec[5]]))};
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));
    link.download='instrument.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };
  return {
    home(){show(simple);},
    back(){
      if(page===simple) return false;
      if(page===menu) show(simple,$('.tone-advanced',simple));
      else show(menu,trigger);
      return true;
    },
    get custom(){return custom;},
    get continuous(){return bend.value==='continuous';},
    pluck(audio,output,hz,cents,at,energy) {
      if(!bank) {
        const room=concertRoom(audio);
        room.connect(output);
        bank=guitarStrings(audio,output,room);
      }
      const preset=presets[picker.selectedIndex];
      return bank.pluck(hz,cents,at,energy,settings,settings.hold/1000,preset.space??-.26);
    },
    bend(value){if(bend.value==='continuous') bank?.bend(value);},
    stop(){bank?.stop();}
  };
}

// Keep the complete arrangement export available to score authors, separate
// from the small, portable instrument preset in the loop maker.
function classicalSnapshot(pieces,sampleRate=null) {
  return {
    format:'gp-classical-sound',version:2,engine:'expressive',
    current:pieces[0].title,sampleRate,
    units:Object.fromEntries(Object.entries(guitarSpecs).map(([key,spec])=>[key,spec[5]])),
    defaults:guitarDefaults,
    pieces:pieces.map(score=>({score,edits:{},resolved:guitarProfile(score)}))
  };
}

function classicalInstrument() {
  let score,profile,engine;
  function select(piece) {
    score=piece;
    profile=guitarProfile(piece);
  }
  return {
    start(audio,master,piece,amount) {
      select(piece);
      engine=guitarEngine(audio,master,true);
      engine.space(amount);
    },
    select,
    get original(){return engine.original;},
    space(amount){engine.space(amount);},
    bend(cents){if(profile.bend==='continuous') engine.bend(cents);},
    pluck(hz,bend,at,energy,cell,slot,index,part,size,amount) {
      const settings=guitarNote(score,profile,cell,slot,index,part,size);
      const minimum=Math.max(0,settings.hold||0)*60*(score.beats??1)/score.bpm;
      return engine.pluck(hz,bend,at,energy,settings,minimum,amount);
    },
    stop(){engine.stop();engine=null;}
  };
}

function guitarGain(audio,value,destination) {
  const node=audio.createGain();
  node.gain.value=value;
  node.connect(destination);
  return node;
}
function guitarEngine(audio,master,expressive) {
  const gain=(value,destination)=>guitarGain(audio,value,destination);
  // Both buses run from the same note events. Meter before the faders so
  // switching doesn't need a seek, a warm-up, or a second playback clock.
  function bus(level) {
    const fader=gain(level,master),meter=audio.createAnalyser();
    meter.fftSize=8192;
    const trim=gain(1,fader);
    meter.connect(trim);
    return {fader,meter,trim};
  }
  const a=bus(+!expressive),b=bus(+expressive);
  const original=instrumentEffects(audio,a.meter,true);
  const room=concertRoom(audio);
  room.connect(b.meter);
  const samples=new Float32Array(a.meter.fftSize);
  function power(meter) {
    meter.getFloatTimeDomainData(samples);
    let total=0;
    for(const s of samples) total+=s*s;
    return total/samples.length;
  }
  let reference=0,model=0;
  const timer=setInterval(()=>{
    const left=power(a.meter),right=power(b.meter);
    if(left<1e-7 || right<1e-7) return;
    reference=.9*reference+left;
    model=.9*model+right;
    const ratio=Math.sqrt(reference/model);
    b.trim.gain.setTargetAtTime(Math.min(2,Math.max(.5,ratio)),audio.currentTime,.45);
  },150);
  function fade(bus,value) {
    const now=audio.currentTime,param=bus.fader.gain;
    const level=param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(level,now);
    param.linearRampToValueAtTime(value,now+.04);
  }
  const bank=guitarStrings(audio,b.meter,room);
  return {
    original:original.input,rate:audio.sampleRate,space:original.apply,pluck:bank.pluck,bend:bank.bend,
    compare(useB){fade(a,+!useB);fade(b,+useB);},
    stop() {
      clearInterval(timer);
      fade(a,0);fade(b,0);
      bank.stop();
      setTimeout(()=>{
        a.fader.disconnect();b.fader.disconnect();
        room.disconnect();original.input.disconnect();
      },100);
    }
  };
}

function guitarStrings(audio,output,room) {
  const active=new Set();
  const gain=(value,destination)=>guitarGain(audio,value,destination);
  function pluck(hz,cents,at,energy,p,minimum,amount) {
    if(!p.velocity || !energy) return;
    const pitch=Math.round(1200*Math.log2(hz)+cents);
    const same=[...active].filter(v=>v.pitch===pitch);
    if(same.length>=3) same[0].retire(at);
    if(active.size>=16) active.values().next().value.retire(at);
    const wet=Math.min(1,Math.max(0,-amount*p.reverb/100));
    const gate=gain(1,gain(1-.45*wet,output));
    if(wet) gate.connect(gain(1.65*wet,room));
    const envelope=gain(1,gate);
    let input=envelope;
    if(p.bass) {
      const shelf=audio.createBiquadFilter();
      shelf.type='lowshelf';shelf.frequency.value=240;shelf.gain.value=p.bass;
      shelf.connect(input);input=shelf;
    }
    const force=energy*p.velocity;
    const attack=p.attack/1000;
    const position=.055+.395*p.pluckPosition;
    const players=[],strings=[];
    let modulation;
    if(p.vibratoDepth && p.vibratoRate) {
      const lfo=audio.createOscillator();
      lfo.frequency.value=p.vibratoRate;
      modulation=audio.createGain();
      modulation.gain.setValueAtTime(0,at);
      modulation.gain.linearRampToValueAtTime(p.vibratoDepth,at+.18);
      lfo.connect(modulation);
      players.push(lfo);
    }
    // A triangularly displaced string has nodes at sin(n*pi*x)=0.
    // Evaluate two broad soundboard modes at each partial's frequency.
    const body=f=>1+p.bodyResonance*(.47/(1+((f-105)/23)**2)+.32/(1+((f-205)/46)**2));
    const stiffness=.001*p.inharmonicity;
    for(let n=1;n<=9;n++) {
      const ratio=n*Math.sqrt((1+stiffness*n*n)/(1+stiffness));
      const frequency=hz*ratio*2**(cents/1200);
      const shape=Math.sin(Math.PI*n*position)/Math.sin(Math.PI*position);
      const colour=n**(-2.17+.83*p.brightness+.25*Math.min(1,force));
      const peak=.138*force*Math.abs(shape)*colour*body(frequency);
      if(peak<.00005 || frequency>=audio.sampleRate*.47) continue;
      const osc=audio.createOscillator(),amp=gain(0,input);
      osc.frequency.value=hz*ratio;
      osc.detune.value=cents;
      modulation?.connect(osc.detune);
      const rise=attack/(1+(n-1)*.12*(p.nail+Math.min(1,force)));
      const decay=p.decay/(1+(n-1)*(.35+1.6*p.damping));
      amp.gain.setValueAtTime(0,at);
      amp.gain.linearRampToValueAtTime(peak*(1+p.nail*(n-1)*.16),at+rise);
      amp.gain.exponentialRampToValueAtTime(peak*.76,at+rise+.025);
      amp.gain.exponentialRampToValueAtTime(peak*.001,at+rise+.025+decay);
      osc.connect(amp);
      strings.push(osc);players.push(osc);
    }
    if(p.nail || p.stringNoise) {
      const noise=audio.createBufferSource(),filter=audio.createBiquadFilter();
      noise.buffer=soundTexture('guitar-finger',.13,(t,s)=>s);
      filter.type='bandpass';
      filter.frequency.value=1100+p.nail*3900;
      filter.Q.value=.7;
      const contact=gain(0,input);
      contact.gain.setValueAtTime(0,at);
      contact.gain.linearRampToValueAtTime(force*(.045*p.nail+.07*p.stringNoise),at+.001);
      contact.gain.exponentialRampToValueAtTime(.00001,at+.011+.11*p.stringNoise);
      noise.connect(filter).connect(contact);
      players.push(noise);
    }
    if(!strings.length) return;
    const end=at+p.decay+attack+.03;
    const voice={
      pitch,strings,
      release(when) {
        if(!active.has(voice)) return;
        const off=Math.max(at+minimum,when);
        if(off>=end) return;
        const tail=p.release/1000;
        envelope.gain.setTargetAtTime(0,off,tail/7);
        for(const node of players) node.stop(Math.min(end,off+tail));
      },
      retire(when) {
        active.delete(voice);
        gate.gain.setTargetAtTime(0,when,.004);
        for(const node of players) node.stop(when+.028);
      }
    };
    active.add(voice);
    for(const node of players) {node.start(at);node.stop(end);}
    strings[0].onended=()=>{active.delete(voice);gate.disconnect();};
    return voice;
  }
  return {
    pluck,
    bend(cents) {
      for(const voice of active) for(const osc of voice.strings)
        osc.detune.setTargetAtTime(cents,audio.currentTime,.012);
    },
    stop() {
      for(const voice of active) voice.retire(audio.currentTime);
    }
  };
}
