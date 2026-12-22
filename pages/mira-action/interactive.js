// Only runs inside the Mira-action research detail. Eden supplies the video,
// author notes, navigation, article layout, citation block and footer.
export function mount(component) {
  const frame = component.closest('figure').querySelector('.frame');
  const film = frame.querySelector('video');
  const assetBase = component.dataset.assetBase || new URL('.', film.src).href;
  frame.id='video-player';
  film.id='project-video';
  film.width=1920;
  film.height=1080;
  film.setAttribute('aria-label','Mira-action project video');
  frame.insertAdjacentHTML('beforeend',"<div id=\"film-controls\" hidden>\n        <div class=\"film-timeline\">\n          <div id=\"film-parts\" role=\"group\" aria-label=\"Video chapters\"></div>\n          <div id=\"film-seek\" role=\"slider\" aria-label=\"Seek project video\" aria-controls=\"project-video\" tabindex=\"0\" aria-valuemin=\"0\" aria-valuemax=\"104.5\" aria-valuenow=\"0\"></div>\n          <span id=\"film-preview\" aria-hidden=\"true\" hidden></span>\n        </div>\n        <div class=\"film-toolbar\">\n          <button id=\"film-play\" aria-label=\"Play project video\" aria-controls=\"project-video\"><svg aria-hidden=\"true\"><use href=\"#play\"/></svg></button>\n          <span class=\"film-clock\"><span id=\"film-elapsed\">0:00</span> / <span id=\"film-total\">1:44</span></span>\n          <label class=\"film-picker\"><span id=\"film-scene\"></span><select id=\"film-scenes\" aria-label=\"Jump to a scene\"></select></label>\n          <select id=\"film-speed\" aria-label=\"Playback speed\">\n            <option value=\"0.5\">0.5×</option><option value=\"0.75\">0.75×</option><option value=\"1\" selected>1×</option>\n            <option value=\"1.25\">1.25×</option><option value=\"1.5\">1.5×</option><option value=\"2\">2×</option>\n          </select>\n          <button id=\"film-full\" aria-label=\"Enter fullscreen\"><svg aria-hidden=\"true\"><path d=\"M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6\"/></svg></button>\n        </div>\n      </div>");
  component.insertAdjacentHTML('beforeend',"<svg width=\"0\" height=\"0\" style=\"position:absolute\" aria-hidden=\"true\"><defs><symbol id=\"play\" viewBox=\"0 0 24 24\"><path d=\"M6 4.9c0-1.4 1.3-2.1 2.5-1.4l12 7.1c1.1.6 1.1 2.1 0 2.8l-12 7.1C7.3 21.2 6 20.5 6 19Z\" fill=\"currentColor\" stroke=\"none\"/></symbol>\n<symbol id=\"pause\" viewBox=\"0 0 24 24\"><path stroke=\"none\" fill=\"currentColor\" d=\"M5.5 4h4.4v16H5.5zm8.6 0h4.4v16h-4.4z\"/></symbol>\n<symbol id=\"close\" viewBox=\"0 0 24 24\"><path d=\"M5 5 19 19M5 19 19 5\"/></symbol>\n<symbol id=\"cite\" viewBox=\"0 0 24 24\"><rect x=\"8\" y=\"8\" width=\"13\" height=\"14\" rx=\"2\"/><path d=\"M16 5V4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h.3\"/></symbol></defs></svg>");
  const $=selector=>document.querySelector(selector);
  const all=selector=>[...document.querySelectorAll(selector)];
  const icon=id=>'<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#'+id+'"/></svg>';
  all('#video-player svg:not([viewBox]),.mira-block svg:not([viewBox])').forEach(node=>node.setAttribute('viewBox','0 0 24 24'));
  const lifetime=new AbortController(), observers=[], hiddenElements=[];
  const listen=(node,event,fn,capture=false)=>node.addEventListener(event,fn,{capture,signal:lifetime.signal});
  const observe=(callback,options)=>{
    const io=new IntersectionObserver(records=>{if(component.isConnected)callback(records)},options);
    observers.push(io);
    return io;
  };
  function isolatePlayer(on){
    if(!on){hiddenElements.splice(0).forEach(el=>el.inert=false);return}
    for(let node=frame;node&&node!==document.body;node=node.parentElement){
      for(const sibling of node.parentElement.children){
        if(sibling!==node&&!sibling.inert&&sibling instanceof HTMLElement){
          sibling.inert=true;
          hiddenElements.push(sibling);
        }
      }
    }
  }
  // Preserve the tapped part of Figure 1 when enlarging it on narrow screens.
  const overview=$('#figure-viewer'), figurePane=$('.figure-scroll'), fit=$('#figure-fit');
  function sizeFigure(fitted,x=.5,y=.5){
    figurePane.classList.toggle('fit',fitted);
    fit.textContent=fitted?'Enlarge':'Fit to width';
    figurePane.scrollLeft=x*figurePane.scrollWidth-figurePane.clientWidth/2;
    figurePane.scrollTop=y*figurePane.scrollHeight-figurePane.clientHeight/2;
  }
  function openFigure(e){
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!overview.showModal)return;
    e.preventDefault();
    // Use the full image bounds so taps on either row map to the original.
    const image=e.currentTarget.querySelector('img');
    const rect=image?.getBoundingClientRect();
    const panel=e.currentTarget.getBoundingClientRect();
    const x=e.detail?e.clientX:panel.left+panel.width/2;
    const y=e.detail?e.clientY:panel.top+panel.height/2;
    overview.showModal();
    if(rect)sizeFigure(false,(x-rect.left)/rect.width,(y-rect.top)/rect.height);
    else sizeFigure(false);
  }
  all('.mira-panel a, #zoom-figure').forEach(trigger=>trigger.addEventListener('click',openFigure));
  fit.onclick=()=>sizeFigure(!figurePane.classList.contains('fit'));
  $('#close-figure').onclick=()=>overview.close();
  overview.onclick=e=>{if(e.target===overview)overview.close()};

  // Only one video plays at a time.
  const tryPlay=v=>v.play().catch(()=>{});

  // Start the teaser in view and respect an explicit pause.
  const projectVideo=$('#project-video');
  function setupProjectFilm(video){
    // Each scene starts at a cut in V9. The optional third field starts a chapter.
    const scenes=[
      [0,"Opening","Intro"],
      [11,"Motivation"],
      [16,"Bridging vision and action"],
      [21.5,"Canonical coordinate maps","Representation"],
      [27.5,"Pointmaps vs. CCMs"],
      [32.5,"Model architecture"],
      [39,"Action decoding with a solver"],
      [45.5,"World modeling","Applications"],
      [53,"Action recovery · Neural decoder"],
      [61,"Robot policy · Without RGB–CCM pretraining"],
      [68.5,"Comparing visual actions"],
      [75,"RGB–CCM pretraining · Hammer the block","Pretraining"],
      [83,"Policy performance · Lift the pot"],
      [89,"Real-world manipulation","Real robot"],
      [96.5,"Zero-shot control on Franka","Generalization"],
    ];
    const player=$('#video-player'), parts=$('#film-parts'), seek=$('#film-seek');
    const play=$('#film-play'), picker=$('#film-scenes'), preview=$('#film-preview');
    const clock=$('#film-elapsed'), label=$('#film-scene'), full=$('#film-full');
    const compact=matchMedia('(max-width:540px)');
    const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
    const sceneAt=t=>scenes.findLastIndex(([start])=>start<=t);
    let chapters, duration=104.5, active=-1;
    for(const [start,name] of scenes)picker.add(new Option(stamp(start)+'  '+name,start));

    function jump(t){
      video.currentTime=t;
      update();
      tryPlay(video);
    }
    function layout(){
      // On phones, keep the policy rollouts within Applications. All cuts
      // remain directly accessible through the scene picker.
      const heads=scenes.filter(([,,name])=>name&&!(compact.matches&&['Pretraining','Real robot'].includes(name)));
      parts.replaceChildren();
      chapters=heads.map(([start,,name],i)=>{
        const end=heads[i+1]?.[0]??duration;
        const button=document.createElement('button');
        button.textContent=name;
        button.title=stamp(start)+' · '+name;
        button.setAttribute('aria-controls',video.id);
        button.style.setProperty('--length',end-start);
        button.onclick=()=>jump(start);
        parts.append(button);
        return {start,end,button};
      });
      update();
    }
    function update(){
      const t=video.currentTime, index=sceneAt(t);
      if(index!==active){
        active=index;
        picker.selectedIndex=index;
        label.textContent=scenes[index][1];
      }
      clock.textContent=stamp(t);
      seek.setAttribute('aria-valuenow',t.toFixed(1));
      seek.setAttribute('aria-valuetext',stamp(t)+' · '+scenes[index][1]);
      for(const {start,end,button} of chapters){
        if(t>=start&&t<end)button.setAttribute('aria-current','time');
        else button.removeAttribute('aria-current');
        const fraction=Math.max(0,Math.min(1,(t-start)/(end-start)));
        button.style.setProperty('--fill',fraction*100+'%');
      }
    }
    // Read each track's rendered bounds so the seek position matches its label
    // even when a short chapter needs extra room for its name.
    function position(e){
      const x=e.clientX;
      for(const {start,end,button} of chapters){
        const r=button.getBoundingClientRect();
        if(x<=r.right)return start+(end-start)*Math.max(0,(x-r.left)/r.width);
      }
      return duration-.04;
    }
    function scrub(e){
      const t=Math.min(position(e),duration-.04);
      if(seek.hasPointerCapture(e.pointerId))video.currentTime=t;
      const box=seek.getBoundingClientRect();
      preview.hidden=false;
      preview.textContent=stamp(t)+' · '+scenes[sceneAt(t)][1];
      const w=preview.offsetWidth;
      preview.style.left=Math.max(0,Math.min(box.width-w,e.clientX-box.left-w/2))+'px';
    }
    seek.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary)return;
      seek.setPointerCapture(e.pointerId);
      scrub(e);
    };
    seek.onpointermove=scrub;
    seek.onpointerleave=seek.onlostpointercapture=()=>{preview.hidden=true};
    seek.onkeydown=e=>{
      const t=video.currentTime;
      const next={ArrowLeft:t-1,ArrowRight:t+1,ArrowDown:t-1,ArrowUp:t+1,Home:0,End:duration,PageUp:t+5,PageDown:t-5}[e.key];
      if(next===undefined)return;
      e.preventDefault();
      video.currentTime=Math.min(duration-.04,Math.max(0,next));
    };
    picker.onchange=()=>jump(Number(picker.value));
    $('#film-speed').onchange=e=>{video.playbackRate=Number(e.target.value)};
    video.onclick=play.onclick=()=>video.paused?tryPlay(video):video.pause();
    function state(){
      play.setAttribute('aria-label',video.paused?'Play project video':'Pause project video');
      play.innerHTML=icon(video.paused?'play':'pause');
    }
    video.addEventListener('play',state);
    video.addEventListener('pause',state);
    video.addEventListener('timeupdate',update);
    video.addEventListener('seeking',update);
    function metadata(){
      if(Number.isFinite(video.duration))duration=video.duration;
      $('#film-total').textContent=stamp(duration);
      seek.setAttribute('aria-valuemax',duration);
      layout();
    }
    video.addEventListener('loadedmetadata',metadata);
    listen(compact,'change',layout);
    // Some embedded browsers only allow enlarging the film within the page.
    function updateSizeButton(){
      const expanded=player.classList.contains('expanded');
      const big=expanded||document.fullscreenElement===player;
      full.setAttribute('aria-label',expanded?'Close expanded view':big?'Exit fullscreen':'Enter fullscreen');
      full.querySelector('path').setAttribute('d',big
        ?'M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6'
        :'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6');
    }
    function expandInPage(on){
      player.classList.toggle('expanded',on);
      isolatePlayer(on);
      updateSizeButton();
      full.focus({preventScroll:true});
    }
    full.onclick=async()=>{
      if(player.classList.contains('expanded'))return expandInPage(false);
      if(document.fullscreenElement===player)return document.exitFullscreen();
      if(document.fullscreenEnabled){
        try{await player.requestFullscreen();return}catch{}
      }
      expandInPage(true);
    };
    listen(document,'fullscreenchange',updateSizeButton);
    listen(document,'keydown',e=>{
      if(e.key==='Escape'&&player.classList.contains('expanded'))expandInPage(false);
    });
    metadata();
    state();
    video.controls=false;
    $('#film-controls').hidden=false;
  }
  setupProjectFilm(projectVideo);
  let resumeTeaser=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  observe(([entry])=>{
    if(!entry.isIntersecting){
      if(!projectVideo.paused && !document.fullscreenElement){
        resumeTeaser=true;
        projectVideo.pause();
      }
    }else if(entry.intersectionRatio>=0.35 && resumeTeaser && !$('dialog[open]')){
      resumeTeaser=false;
      tryPlay(projectVideo);
    }
  },{threshold:[0,0.35]}).observe(projectVideo);


  listen(document,'play',e=>{
    if(e.target.tagName==='VIDEO')all('video').forEach(v=>{if(v!==e.target)v.pause()});
  },true);
  function choose(selector,key,fn){
    const group=$(selector);
    function set(btn,user=false){
      group.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
      fn(btn.dataset[key],user);
    }
    group.onclick=e=>{
      const b=e.target.closest('button');
      if(b&&b.getAttribute('aria-pressed')!=='true')set(b,true);
    };
    set(group.querySelector('button'));
  }

  // A single composite video keeps all six RGB / CCM views in sync.
  const clip=$('#source'), wipe=$('#wipe'), scrub=$('#seek'), wiper=$('#wiper');
  const cx=wiper.getContext('2d'), still=new Image();
  let camera=1, loop=0, ready;
  // Buffer the short comparison locally so seeking works even without HTTP ranges.
  function loadComparison(){
    if(ready)return ready;
    const source=clip.src;
    ready=(async()=>{
      if(location.protocol!=='file:'){
        try{
          const response=await fetch(source);
          if(response.ok&&clip.isConnected)clip.src=URL.createObjectURL(await response.blob());
        }catch{ /* Keep the ordinary media URL as a fallback. */ }
      }
      clip.preload='auto';
      if(!clip.readyState)await new Promise(resolve=>{
        clip.addEventListener('loadedmetadata',resolve,{once:true});
        clip.load();
      });
      clip.currentTime=Number(scrub.value)/15+.0001;
    })();
    return ready;
  }
  function compare(){
    const m=clip.readyState>=2?clip:still;
    if(m===still && !still.naturalWidth)return;
    const split=Math.round(wipe.value*6.4);
    cx.drawImage(m,camera*320,240,320,240,0,0,640,480);
    cx.save();cx.beginPath();cx.rect(0,0,split,480);cx.clip();
    cx.drawImage(m,camera*320,0,320,240,0,0,640,480);cx.restore();
    if(m===clip) scrub.value=Math.min(113,Math.floor(clip.currentTime*15+.001));
    $('#counter').textContent=String(+scrub.value+1).padStart(3,'0')+' / 114';
  }
  still.crossOrigin='anonymous';
  still.onload=compare;still.src=clip.poster;
  choose('#cameras','camera',c=>{camera=+c;compare()});
  wipe.oninput=()=>{wipe.parentElement.style.setProperty('--at',wipe.value+'%');compare()};
  async function seek(){
    clip.pause();
    const wanted=Number(scrub.value);
    await loadComparison();
    clip.currentTime=wanted/15+.0001;
  }
  scrub.oninput=seek;
  clip.addEventListener('seeked',compare);clip.addEventListener('loadeddata',compare);
  const lp=$('#liftplay');
  lp.onclick=async()=>{if(!clip.paused){clip.pause();return}await loadComparison();tryPlay(clip)};
  clip.onplay=()=>{
    lp.setAttribute('aria-label','Pause comparison');lp.innerHTML=icon('pause');
    const draw=()=>{compare();if(!clip.paused)loop=requestAnimationFrame(draw)};
    draw();
  };
  clip.onpause=()=>{cancelAnimationFrame(loop);lp.setAttribute('aria-label','Play comparison');lp.innerHTML=icon('play')};
  observe(([entry])=>{if(entry.isIntersecting)loadComparison();else clip.pause()},{rootMargin:'160px'}).observe(wiper);

  // Synchronized four-panel films. Stack pairs on narrow displays.
  const FOUR=['Executed RGB','Predicted RGB','Predicted CCM','Solver'];
  const narrow=matchMedia('(max-width:660px)');
  function strip(target,src,labels,note,user){
    const id=assetBase+src;
    const labelHTML=ls=>'<div class="labels">'+ls.map(l=>'<span>'+l+'</span>').join('')+'</div>';
    target.querySelector('video')?.pause();
    target.innerHTML=labelHTML(labels)+'<video controls crossorigin="anonymous" playsinline muted loop preload="none" class="media" poster="'+id+'.jpg" src="'+id+'.mp4" aria-label="'+note+'"></video>'+(target.id==='episode'?'<figcaption aria-live="polite">'+note+'</figcaption>':'');
    const v=target.querySelector('video');
    if(narrow.matches){
      const first=target.querySelector('.labels');
      first.outerHTML=labelHTML(labels.slice(0,2))+'<canvas class="media"></canvas>'+labelHTML(labels.slice(2))+'<canvas class="media"></canvas>';
      v.hidden=true;v.style.display='none';
      const canvases=[...target.querySelectorAll('canvas')];
      const thumb=new Image();let anim=0;
      function paint(){
        const f=v.readyState>=2?v:thumb;
        if(f===thumb&&!thumb.naturalWidth)return;
        const w=(v.videoWidth||thumb.naturalWidth)/2,h=v.videoHeight||thumb.naturalHeight;
        canvases.forEach((c,i)=>{
          if(c.width!==w||c.height!==h){c.width=w;c.height=h}
          c.getContext('2d').drawImage(f,i*w,0,w,h,0,0,w,h);
        });
      }
      thumb.crossOrigin='anonymous';
      thumb.onload=paint;thumb.src=v.poster;
      v.insertAdjacentHTML('afterend','<div class="transport"><button class="round" aria-label="Play comparison">'+icon('play')+'</button><input type="range" value="0" min="0" max="1000" aria-label="Video position"></div>');
      const button=target.querySelector('button'), range=target.querySelector('input');
      const update=()=>{
        paint();
        if(v.duration)range.value=1000*v.currentTime/v.duration;
        if(!v.paused&&v.isConnected)anim=requestAnimationFrame(update);
      };
      v.onseeked=paint;v.onloadeddata=paint;
      v.onplay=()=>{button.innerHTML=icon('pause');button.setAttribute('aria-label','Pause comparison');update()};
      v.onpause=()=>{cancelAnimationFrame(anim);button.innerHTML=icon('play');button.setAttribute('aria-label','Play comparison')};
      button.onclick=()=>v.paused?tryPlay(v):v.pause();
      range.oninput=()=>{v.pause();if(v.duration)v.currentTime=v.duration*range.value/1000};
      v.preload='metadata';
    }
    if(user)tryPlay(v);
  }
  const demos=[
    ['t09','Tower','Remove the top red block while leaving the rest of the tower upright.'],
    ['l05','Seesaw','Press the red button to launch the yellow ball.'],
    ['d45','Dominoes','Remove one red domino without knocking down its neighbors.'],
    ['h88','Basketball','Carry the ball to the rim and release it from close range.'],
    ['m15','Marble run','Place the red ball in the funnel so it travels down the spiral track.']
  ];
  const tasks=[
    ['adjust_bottle','Adjust bottle'],['beat_block_hammer','Hammer block'],['click_bell','Ring bell'],
    ['dump_bin_bigbin','Empty bin'],['move_playingcard_away','Move card'],['lift_pot','Lift pot'],
    ['place_burger_fries','Burger & fries'],['place_can_basket','Place can']
  ];
  // One successful trial per task from the same closed-loop evaluation.
  const episodes={
    adjust_bottle:{seed:6800080,cycles:4,successes:83},
    beat_block_hammer:{seed:6810026,cycles:4,successes:71},
    click_bell:{seed:6820055,cycles:2,successes:73},
    dump_bin_bigbin:{seed:6830229,cycles:4,successes:63},
    lift_pot:{seed:6850150,cycles:3,successes:33},
    move_playingcard_away:{seed:6840054,cycles:4,successes:88},
    place_burger_fries:{seed:6860076,cycles:6,successes:67},
    place_can_basket:{seed:6870059,cycles:8,successes:40}
  };
  $('#zero-select').innerHTML=demos.map(([id,label])=>
    '<button data-item="'+id+'" aria-controls="zero"><span class="task-thumb"><img src="'+assetBase+id+'.jpg" alt="" loading="lazy"></span>'+label+'</button>'
  ).join('');
  choose('#zero-select','item',(id,user)=>{
    const vid=$('#zero'), [,name,note]=demos.find(d=>d[0]===id);
    vid.pause();
    vid.poster=assetBase+id+'.jpg';
    vid.src=assetBase+id+'.mp4';
    vid.setAttribute('aria-label','Franka · '+name);
    $('#zero-note').textContent=note;
    if(user)tryPlay(vid);
  });

  const taskOptions=tasks.map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('');
  const rollouts=$('#task-list');
  rollouts.innerHTML=taskOptions;
  rollouts.value='place_can_basket';
  function setEpisode(id,user){
    rollouts.value=id;
    const item=tasks.find(t=>t[0]===id);
    const trial=episodes[id];
    const note=item[1]+' · Solver success '+trial.successes+'/100';
    strip($('#episode'),'robotwin/'+id,FOUR,note,user);
  }
  rollouts.onchange=()=>setEpisode(rollouts.value,true);
  const replay=$('#recovery-film video');
  const releaseButton=$('#jump-release');
  const playAtRelease=()=>{replay.currentTime=9};
  releaseButton.onclick=async()=>{
    const src=replay.src;
    // Some static servers send the whole file but expose no seekable range.
    if(/^https?:/.test(src) && (!replay.seekable.length || replay.seekable.end(0)<9)){
      releaseButton.disabled=true;
      try{
        const response=await fetch(src);
        if(response.ok){
          const movie=await response.blob();
          if(!replay.isConnected||replay.src!==src)return;
          replay.src=URL.createObjectURL(movie);
        }
      }catch{ /* Keep the native media URL if the browser blocks fetch. */ }
      finally{releaseButton.disabled=false}
    }
    if(replay.readyState>=1)playAtRelease();
    else replay.addEventListener('loadedmetadata',playAtRelease,{once:true});
    tryPlay(replay);
  };
  function renderFilms(){
    const file=assetBase+(narrow.matches?'recovery-reel':'recovery');
    if(replay.getAttribute('src')!==file+'.mp4'){
      const t=replay.currentTime,playing=!replay.paused;
      if(replay.src.startsWith('blob:'))URL.revokeObjectURL(replay.src);
      replay.removeEventListener('loadedmetadata',playAtRelease);
      replay.poster=file+'.jpg';
      replay.src=file+'.mp4';
      if(t)replay.currentTime=t;
      if(playing)tryPlay(replay);
    }
    setEpisode(rollouts.value,false);
  }
  renderFilms();
  listen(narrow,'change',renderFilms);
  const away = observe(entries=>{
    entries.forEach(e=>{if(!e.isIntersecting)e.target.querySelectorAll('video').forEach(v=>v.pause())});
  },{rootMargin:'120px'});
  all('.strip,.hardware figure,#zero-shot,.prediction').forEach(element=>away.observe(element));

  // Each group follows the paper’s row order. Mean success precedes the eight task scores.
  const latest=tasks.map(([key])=>episodes[key].successes);
  const latestOverall=latest.reduce((total,n)=>total+n,0)/tasks.length;
  const policyGroups={
    none:{title:'No robot data pretraining',precision:1,rows:[
      ['Fast-WAM',0.9,0,0,7,0,0,0,0,0],
      ['AHA-WAM',6,0,0,19,27,0,0,0,2],
      ['Mira-action · solver',13.5,7,4,51,15,6,5,17,3],
      ['Mira-action · neural',25.6,68,16,38,26,18,4,29,6],
    ]},
    robot:{title:'Robot data pretraining without CCMs',precision:1,rows:[
      ['X-WAM',23.5,13,21,52,40,11,0,36,15],
      ['WorldScape Policy 2.0',42,40,27,94,74,40,0,51,10],
      ['4D-WAM',45.6,36,28,77,57,35,9,72,51],
      ['OpenWAM',45.1,60,28,65,64,47,4,48,45],
      ['MVA · neural',25.5,40,20,31,16,37,5,51,4],
      ['Pointmap · solver',16.3,46,11,35,13,17,1,5,2],
      ['Pointmap · neural',31.9,45,14,47,27,29,16,55,22],
      ['Mira-action · solver',35.5,71,6,79,34,53,1,29,11],
      ['Mira-action · neural',48.1,75,50,61,46,52,16,62,23],
    ]},
    ccm:{title:'Additional RGB-CCM pretraining',precision:2,rows:[
      ['Mira-action · neural',60.75,86,40,66,69,85,37,81,22],
      ['Mira-action · solver',latestOverall,...latest],
    ]},
  };

  function table(target,caption,head,rows){
    const line=(values,header=false)=>'<tr>'+values.map((v,i)=>{
      if(header)return '<th scope="col">'+v+'</th>';
      if(!i)return '<th scope="row">'+v+'</th>';
      return '<td>'+v+'</td>';
    }).join('')+'</tr>';
    $(target).innerHTML='<div class="table-wrap" tabindex="0"><table aria-label="'+caption+'"><thead>'+line(head,true)+'</thead><tbody>'+rows.map(r=>line(r)).join('')+'</tbody></table></div>';
  }
  // Use the same measurements in the summary and the detailed tables.
  const videoScores=[['Mira-action','27.4462','0.8143','0.1153'],['Pointmap','27.2133','0.8111','0.1159'],['MVA','26.6289','0.8094','0.1094'],['Image-to-video','24.6573','0.7674','0.1658'],['Ctrl-World','24.2569','0.7481','0.2019']];
  table('#video-data','Action-conditioned world modeling metrics',['Method','PSNR (dB) ↑','SSIM ↑','LPIPS ↓'],videoScores);

  function scoreLine(name, label, maximum){
    const ours=name==='Mira-action';
    return '<div class="score-line'+(ours?' ours':'')+'"><span>'+name+'</span><b>'+label+'</b>'+
      bar(100*parseFloat(label)/maximum,ours?'solver':'neural')+'</div>';
  }
  $('#world-scores').innerHTML=videoScores
    .filter(([name])=>['Mira-action','Image-to-video','Ctrl-World'].includes(name))
    .map(([name,psnr])=>scoreLine(name,Number(psnr).toFixed(2),30)).join('');
  const zeroShot={
    aloha:[['Place Burger Fries','6%','22%'],['Click Bell','11%','43%'],['Dump Bin Bigbin','17%','24%'],['Overall','11.3%','29.7%']],
    piper:[['Place Burger Fries','0%','3%'],['Click Bell','2%','24%'],['Dump Bin Bigbin','6%','12%'],['Overall','2.7%','13.0%']]
  };
  for(const [key,name] of [['aloha','Aloha-AgileX'],['piper','Piper']]){
    const [,baseline,mira]=zeroShot[key].at(-1);
    $('#transfer-scores').insertAdjacentHTML('beforeend',
      '<figure><h4>'+name+'</h4>'+scoreLine('Mira-action',mira,30)+scoreLine('OpenWAM',baseline,30)+
      '<div class="score-axis" aria-hidden="true"><span>0%</span><span>10%</span><span>20%</span><span>30%</span></div></figure>');
    table('#transfer-'+key,'Success rates on held-out '+name,['Task','OpenWAM','Mira-action'],zeroShot[key]);
  }
  table('#mix-table','Pretraining samples by source',['Source','Hours','Windows'],[
    ['DROID','290.20','2,602,738'],['AgiBot World Beta','87.66','1,174,093'],['TableVerse Franka','100.43','898,005'],['TableVerse ALOHA','48.48','504,637'],['Total','526.77','5,179,473']
  ]);
  function bar(value,style=''){
    return '<div class="bar '+style+'" aria-hidden="true"><i style="--v:'+value+'%"></i></div>';
  }
  table('#replay-data','Action recovery on 800 demonstrations',['Method','Action MAE ↓','Replay success ↑'],[
    ['Mira-action','0.01653','88.5%'],
    ['Direct RGB','0.02229','78.5%'],
    ['Expert replay','—','93.0%']
  ]);
  const meanScore=(method,group='robot')=>policyGroups[group].rows.find(row=>row[0]===method)[1];
  const neuralBase=meanScore('Mira-action · neural');
  const solverBase=meanScore('Mira-action · solver');
  table('#representation-data','Mean success on eight tasks without RGB-CCM pretraining',['Visual action','Neural decoder ↑','Solver ↑'],[
    ['Mira-action',neuralBase+'%',solverBase+'%'],
    ['Pointmap',meanScore('Pointmap · neural')+'%',meanScore('Pointmap · solver')+'%'],
    ['RGB mask (MVA)',meanScore('MVA · neural')+'%','—']
  ]);
  // Keep the endpoints and gains at the precision used in the policy table.
  function drawPolicyGains(){
    const series=[
      {name:'Solver',key:'solver',before:solverBase,after:latestOverall},
      {name:'Neural decoder',key:'neural',before:neuralBase,after:meanScore('Mira-action · neural','ccm')}
    ];
    const delta=d=>(d.after-d.before).toFixed(2);
    const y=value=>12+(70-value)*5.3;
    const grid=[70,60,50,40,30].map(t=>
      `<g class="grid-tick"><line x1="34" x2="99%" y1="${y(t)}" y2="${y(t)}"/><text x="27" y="${y(t)+4}" text-anchor="end">${t}%</text></g>`
    ).join('');
    const legends=series.map(d=>
      `<div class="${d.key}"><span>${d.name}</span><strong>+${delta(d)} pp</strong></div>`
    ).join('');
    const label=series.map(d=>
      `${d.name} goes from ${d.before}% without RGB-CCM pretraining to ${d.after}% with it, up ${delta(d)} percentage points.`
    ).join(' ');
    const lines=series.map(d=>
      `<line class="trend ${d.key}" x1="24%" x2="80%" y1="${y(d.before)}" y2="${y(d.after)}"/>`
    ).join('');
    const markers=series.map(d=>[d.before,d.after].map((value,i)=>{
      const x=i?'80%':'24%',cy=y(value);
      const above=(d.key==='solver')===Boolean(i);
      const dot=d.key==='solver'
        ? `<circle cx="${x}" cy="${cy}" r="5"/>`
        : `<rect x="${x}" y="${cy}" width="10" height="10" transform="translate(-5 -5)" rx="1"/>`;
      return `<g class="point ${d.key}">${dot}<text x="${x}" y="${cy+(above?-11:21)}">${value}%</text></g>`;
    }).join('')).join('');
    $('#gain-data').innerHTML=`
      <div class="gain-key" aria-hidden="true">${legends}</div>
      <svg class="gain-plot" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">
        ${grid}${lines}${markers}
        <g class="gain-categories">
          <text x="24%" y="249">Without RGB-CCM<tspan x="24%" dy="15">pretraining</tspan></text>
          <text x="80%" y="249">With RGB-CCM<tspan x="80%" dy="15">pretraining</tspan></text>
        </g>
      </svg>`;
  }
  drawPolicyGains();

  const picker=$('#policy-task');
  picker.innerHTML='<option value="all">All eight tasks</option><option value="mean">Mean success</option>'+taskOptions;
  function renderPolicy(){
    const overview=picker.value==='all';
    const task=tasks.findIndex(([key])=>key===picker.value);
    const column=task+2; // Mean is column 1 for both summary views.
    const headings=overview ? ['Method','Mean',...tasks.map(([,label])=>label)] : ['Method','Success rate'];
    const header=headings.map(name=>'<th scope="col">'+name+'</th>').join('');
    const body=Object.values(policyGroups).map(({title,precision,rows})=>{
      const best=rows[0].map((_,i)=>i===0?null:Math.max(...rows.map(row=>row[i])));
      const ordered=overview?rows:[...rows].sort((a,b)=>b[column]-a[column]);
      const entries=ordered.map(row=>{
        const score=i=>row[i].toFixed(i===1?precision:0)+'%';
        const cellClass=i=>row[i]===best[i]?' class="best"':'';
        const cells=overview
          ? row.slice(1).map((_,j)=>'<td'+cellClass(j+1)+'>'+score(j+1)+'</td>').join('')
          : '<td'+cellClass(column)+'><div class="rate">'+bar(row[column])+'<span>'+score(column)+'</span></div></td>';
        return '<tr><th scope="row">'+row[0]+'</th>'+cells+'</tr>';
      }).join('');
      return '<tbody><tr class="group-title"><th scope="rowgroup" colspan="'+headings.length+'"><span>'+title+'</span></th></tr>'+entries+'</tbody>';
    }).join('');
    const grid='<table class="'+(overview?'scores':'ranking')+'" aria-label="RoboTwin 2.0 success by pretraining · '+picker.selectedOptions[0].text+'">'+
      '<thead><tr>'+header+'</tr></thead>'+body+'</table>';
    $('#data').innerHTML=overview ? '<div class="score-scroll" role="region" aria-label="All eight tasks by pretraining setting" tabindex="0">'+grid+'</div>' : grid;
    const demo=$('#see-task');
    demo.innerHTML=icon('play')+(task>=0?'Watch solver trial':'Watch demos');
    demo.onclick=()=>setEpisode(task>=0?tasks[task][0]:rollouts.value,true);
  }
  picker.onchange=renderPolicy;
  renderPolicy();

  // A plain fragment navigation can fire Eden's route handler, replacing the
  // whole article and losing the selection in the linked video. Keep same-page
  // links local to this mounted detail and leave cross-page routing to Eden.
  const main=$('#main');
  const aliases=new Map([
    ['#citation','#bibtex'],['#abstract-text','#abstract'],['#overview','#hero'],
    ['#top','#hero'],['#paper-title','#project-title'],['#idea','#hero .tldr'],['#resources','#hero .link-row']
  ]);
  const targetFor=hash=>aliases.has(hash)?main.querySelector(aliases.get(hash)):document.getElementById(hash.slice(1));
  const motion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
  const summary=main.querySelector('#abstract');
  const toggle=component.querySelector('#toggle-abstract');
  function setSummary(open){
    if(!summary)return;
    summary.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
  }
  if(summary){
    toggle.hidden=false;
    setSummary(targetFor(location.hash)===summary);
    listen(toggle,'click',()=>{
      setSummary(summary.hidden);
      if(!summary.hidden&&summary.getBoundingClientRect().top>window.innerHeight*0.5){
        component.scrollIntoView({behavior:motion()});
      }
    });
  }
  function jump(hash){
    const target=targetFor(hash);
    if(!target||!main.contains(target))return false;
    if(target===summary)setSummary(true);
    if(location.hash!==hash)history.pushState(null,'',hash);
    target.scrollIntoView({behavior:motion()});
    return true;
  }
  // Keep Eden's links and depth. Reuse the short labels in the mobile picker.
  const menuLabels=new Map([["#method","Action representation"],["#applications","Applications"],["#world","World modeling"],["#recovery","Action recovery"],["#joint","Robot policy"],["#pretraining","Data scaling"],["#demos","Robot demos"],["#transfer","Generalization"],["#held-out","Cross-embodiment"],["#zero-shot","Zero-shot on Franka"],["#outlook","Outlook"]]);
  const sections=component.querySelector('.mira-sections');
  for(const link of main.querySelectorAll('#toc a[href^="#"]')){
    const label=menuLabels.get(link.hash);
    if(label){
      link.textContent=label;
      link.dataset.label=label;
    }
    sections.add(new Option(link.textContent,link.hash));
  }
  sections.hidden=sections.options.length<2;
  listen(sections,'change',()=>{
    jump(sections.value);
    sections.selectedIndex=0;
  });
  listen(main,'click',event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
    const a=event.target.closest('a[href^="#"]');
    if(a&&!a.target&&jump(a.hash))event.preventDefault();
  });
  // On a cached reload the module may arrive before the caption stylesheet.
  // Wait for that stylesheet before measuring the charts above the anchor.
  const initial=location.hash;
  if(initial){
    const stylesheet=component.querySelector('link[rel="stylesheet"]');
    const positionSection=()=>document.fonts.ready.then(()=>requestAnimationFrame(()=>{
      const target=targetFor(initial);
      if(component.isConnected&&location.hash===initial&&target&&main.contains(target)){
        target.scrollIntoView({behavior:'instant'});
      }
    }));
    if(!stylesheet||stylesheet.sheet)positionSection();
    else {
      listen(stylesheet,'load',positionSection);
      listen(stylesheet,'error',positionSection);
    }
  }
  // Native route changes replace the hero and sections. Release media and observers.
  const media = [film,...all('.mira-block video')];
  return ()=>{
    lifetime.abort();
    observers.forEach(io=>io.disconnect());
    isolatePlayer(false);
    cancelAnimationFrame(loop);
    media.forEach(video=>{
      video.pause();
      if(video.src.startsWith('blob:'))URL.revokeObjectURL(video.src);
    });
  };
}
