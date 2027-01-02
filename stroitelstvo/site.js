/* Контур. Только клиентская логика. Источник каталога встроен в страницу. */
(() => {
  'use strict';
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => Array.from(root.querySelectorAll(s));
  const by = id => document.getElementById(id);
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const set = (id, value) => { by(id).textContent = value; };
  const {projects, packages:tiers, materials, media, deckRate, canopy:carport} =
    JSON.parse(by('catalog').textContent);
  const find = id => projects.find(h => h.id===id);
  const nf = new Intl.NumberFormat('ru-RU',{useGrouping:true});
  const money = n => nf.format(n).replaceAll(' ','\u00a0')+' ₽';
  const sqm = n => n+' м²';
  const rate = (h,t) => h.shell+tiers[t].price;
  const price = (h,t) => rate(h,t)*h.area;
  const plural = n => n+' '+(n===1?'проект':(n>=2&&n<=4?'проекта':'проектов'));
  const root = document.documentElement;
  const fits = query => window.matchMedia(query);
  const compact = fits('(max-width: 760px)');
  const narrowMenu = fits('(max-width: 960px)');
  const reduce = fits('(prefers-reduced-motion: reduce)');
  const setImg = (img,id,alt,sizes) => {
    const asset = media[id];
    img.alt = alt;
    if(sizes) img.sizes = sizes;
    img.width = asset.w;
    img.height = asset.h;
    img.srcset = asset.set;
    img.src = asset.src;
  };
  const focusAt = node => { if (node?.isConnected) node.focus({preventScroll:true}); };
  const goto = (anchor, replace=false) => {
    const section = by(anchor);
    if(location.hash!=='#'+anchor){
      try {history[replace?'replaceState':'pushState'](null, '', '#'+anchor);}
      catch {location.hash=anchor;}
    }
    focusAt(section);
    section.scrollIntoView({behavior:reduce.matches?'instant':'smooth',block:'start'});
  };
  const plainClick = (ev) => !ev.defaultPrevented && ev.button===0 && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey && !ev.altKey;

  // Compact navigation remains part of the header. No overlay or nested scrolling.
  const menu=$('#menu'), menuToggle=$('.menu-toggle');
  function setMenu(open, restore=false) {
    menu.classList.toggle('open',open);
    menuToggle.setAttribute('aria-expanded',String(open));
    menuToggle.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню');
    if(restore) focusAt(menuToggle);
  }
  menuToggle.addEventListener('click',()=>{
    const open=!menu.classList.contains('open');
    setMenu(open);
    if(open) focusAt($('a',menu));
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && menu.classList.contains('open')) {
      e.preventDefault(); setMenu(false,true);
    }
  });
  document.addEventListener('click',e=>{
    if(!menuToggle.contains(e.target) && menu.classList.contains('open')) setMenu(false);
  });
  document.addEventListener('focusin',e=>{
    if(!$('.mast').contains(e.target) && menu.classList.contains('open')) setMenu(false);
  });
  narrowMenu.addEventListener('change',()=>setMenu(false));

  // Facades change only in response to a gesture. Idle visits only load one panorama.
  const hero=by('hero-img'), featured=by('featured');
  let heroIndex=0;
  function pair(){
    const h=projects[heroIndex];
    const room=by('hero-room'), twin=heroIndex!==0 && !compact.matches;
    $('.hero').classList.toggle('alternate',!!heroIndex);
    room.hidden=!twin;
    if(twin) setImg(room,h.id+'-room',h.inside,'46vw');
  }
  compact.addEventListener('change',pair);
  function showHero(delta){
    heroIndex=(heroIndex+delta+projects.length)%projects.length;
    const h=projects[heroIndex];
    by('mobile-hero').srcset=media[h.id==='step'?'step-mobile':h.id].set;
    setImg(hero,h.id,h.alt,heroIndex===0?'100vw':'(max-width: 760px) 100vw, 69vw');
    pair();
    hero.dataset.id=h.id;
    set('featured-name',h.name+', '+sqm(h.area));
    featured.dataset.show=h.id;
    featured.href='#project-'+h.id;
  }
  $('.prev').addEventListener('click',()=>showHero(-1));
  $('.next').addEventListener('click',()=>showHero(1));
  function onSwipe(node, change){
    let start=null;
    node.addEventListener('pointerdown', e=>{
      if(!e.isPrimary){start=null;return;}
      if(e.pointerType==='touch') start={x:e.clientX,y:e.clientY,id:e.pointerId};
    }, {passive:true});
    node.addEventListener('pointercancel',()=>start=null);
    node.addEventListener('pointerup',e=>{
      if(!start||start.id!==e.pointerId)return;
      const dx=e.clientX-start.x,dy=e.clientY-start.y;
      start=null;
      if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.6) change(dx>0?-1:1);
    }, {passive:true});
  }
  onSwipe($('.hero-frame'),showHero);

  // The six articles are server-independent. Filtering moves the original nodes.
  const filterForm=by('filters'), sort=by('sort'), cards=by('cards'), fButton=by('filters-toggle');
  const originals=$$('.house',cards).map(node=>({node,h:find(node.dataset.house)}));
  const filters=$$('select',filterForm);
  const filterValues=()=>Object.fromEntries(filters.map(s=>[s.id.split('-')[0],s.value]));
  const sorts = {
    cheap:(a,b)=>price(a.h,2)-price(b.h,2),costly:(a,b)=>price(b.h,2)-price(a.h,2),
    small:(a,b)=>a.h.area-b.h.area,big:(a,b)=>b.h.area-a.h.area
  };
  function passes(h,f){
    if(f.area==='s' && h.area>120 || f.area==='m' && (h.area<=120 || h.area>150) || f.area==='l' && h.area<=150) return false;
    if(f.floor && Number(f.floor)!==h.stories || f.bed && Number(f.bed)!==h.beds) return false;
    if(f.wall && f.wall!==h.material) return false;
    if(!f.price) return true;
    return f.price==='more' ? price(h,2)>15000000 : price(h,2)<=Number(f.price);
  }
  function filter(){
    const f=filterValues(), nSelected=filters.filter(s=>s.value).length;
    const sorted=originals.slice();
    if(sorts[sort.value]) sorted.sort(sorts[sort.value]);
    let n=0;
    sorted.forEach(({h,node},i)=>{
      node.hidden=!passes(h,f);
      if(!node.hidden)n++;
      if(cards.children[i]!==node)cards.insertBefore(node,cards.children[i]);
    });
    $$('select',filterForm).forEach(s=>s.closest('label').classList.toggle('active',!!s.value));
    const reset=$('.reset',filterForm);
    reset.disabled=!nSelected && !sort.value;
    $('.reset-inline').hidden=reset.disabled;
    set('result-count',n?plural(n):'Нет совпадений');
    $('span',fButton).textContent='Фильтры'+(nSelected?' · '+nSelected:'');
    by('show-filtered').firstChild.nodeValue=n?'Показать '+plural(n)+' ':'К результатам ';
    by('empty').hidden=!!n;
    cards.hidden=!n;
    $('.catalog-note').hidden=!n;
  }
  const toggleFilters = open=>{
    fButton.setAttribute('aria-expanded',String(open));
    filterForm.hidden=!open;
  };
  const layoutFilters=()=>toggleFilters(!compact.matches);
  layoutFilters();
  compact.addEventListener('change', layoutFilters);
  fButton.addEventListener('click',()=>toggleFilters(filterForm.hidden));
  by('show-filtered').addEventListener('click',()=>{
    toggleFilters(false);focusAt(fButton);
    fButton.scrollIntoView({block:'start',behavior:reduce.matches?'instant':'smooth'});
  });
  filterForm.addEventListener('change',filter);
  sort.addEventListener('change',filter);
  function resetFilter(material=''){
    filterForm.reset();sort.value='';by('wall-filter').value=material;filter();
  }
  $$('[data-reset]').forEach(btn=>btn.addEventListener('click',()=>{
    resetFilter();
    focusAt(compact.matches && filterForm.hidden? fButton:filters[0]);
    if(btn.closest('.empty'))goto('houses');
  }));
  filter();

  // Two structural systems and their actual matching projects.
  $$('[data-tech]').forEach(b=>b.addEventListener('click',()=>{
    const key=b.dataset.tech;
    $$('[data-tech]').forEach(other=>{
      other.setAttribute('aria-pressed',String(other===b));
      by('tech-'+other.dataset.tech).hidden=other!==b;
    });
    const stone=key==='block';
    setImg(by('material-img'),stone?'masonry':'wood',stone?'Клинкерный кирпич рядом с оконной рамой':'Светлая лиственница на вентилируемом фасаде');
    set('material-caption',stone?'Визуализация фасада из клинкерного кирпича':'Визуализация фасада из лиственницы');
  }));
  $$('[data-pick-tech]').forEach(b=>b.addEventListener('click',()=>{
    resetFilter(b.dataset.pickTech);layoutFilters();goto('houses');
  }));

  // Cost comparison and brief share a project and one set of rates.
  const comparison=by('compare-house'), chosen=by('chosen'), calc=by('calc');
  const metres=by('metres'), deck=by('deck'), canopy=by('canopy');
  const amount=()=>/^\d{1,3}$/.test(metres.value.trim())?Number(metres.value):0;
  const chosenTier=()=>Number(calc.elements.namedItem('pack').value);
  const selected=()=>find(chosen.value);
  const totalOf=(h,t,a)=>a*rate(h,t)+(deck.checked?h.deck*deckRate:0)+(canopy.checked?carport:0);
  const dlRow=(root,label,value)=>{
    const row=el('div');row.append(el('dt',label),el('dd',value));root.append(row);
  };
  function compare(h,a=h.area){
    comparison.value=h.id;
    $$('[data-price]').forEach(n=>n.textContent=money(rate(h,Number(n.dataset.price))*a));
    set('table-caption','Пример сравнения комплектаций дома «'+h.name+'», '+sqm(a));
    set('comparison-label',a===h.area?materials[h.material]+' · '+sqm(h.area)+' без террасы':'По ставке проекта для '+sqm(a)+' без террасы и навеса');
    by('comparison-default').hidden=a===h.area;
  }
  function renderCost(){
    const h=selected(),t=chosenTier(),a=amount(),valid=a>=40&&a<=500;
    const changed=h.area!==a, rateValue=rate(h,t);
    metres.setAttribute('aria-invalid',String(!valid));
    set('metres-error',valid?'':'Введите целое число от 40 до 500.');
    by('original-area').hidden=!changed;
    compare(h,valid?a:h.area);
    by('change-hint').hidden=!valid||!changed;
    set('pack-desc',tiers[t].desc);
    set('deck-area',sqm(h.deck));
    set('deck-price','+ '+money(h.deck*deckRate));
    set('canopy-price','+ '+money(carport));
    set('bill-name',h.name);
    set('bill-tier',tiers[t].name);
    const pic=by('bill-img');
    if(pic.dataset.id!==h.id){
      setImg(pic,h.id,'');pic.dataset.id=h.id;
    }
    const parts=by('bill-parts');parts.replaceChildren();
    dlRow(parts,(valid?sqm(a)+' × ':'')+money(rateValue)+'/м²',valid?money(a*rateValue):'—');
    if(deck.checked)dlRow(parts,'Терраса '+sqm(h.deck),money(h.deck*deckRate));
    if(canopy.checked)dlRow(parts,'Навес',money(carport));
    set('bill-total', valid?money(totalOf(h,t,a)):'Уточните площадь');
    by('bill-total').classList.toggle('invalid',!valid);
    $('.phone-total').hidden=!valid;
    set('quick-price',valid?money(totalOf(h,t,a)):'');
    return valid;
  }
  function setProject(id,t, restoreArea=true){
    const h=find(id);if(!h)return;
    chosen.value=id;
    if(restoreArea)metres.value=String(h.area);
    if(t!==undefined)calc.elements.namedItem('pack').value=String(t);
    renderCost();
  }
  comparison.addEventListener('change',()=>setProject(comparison.value));
  by('comparison-default').addEventListener('click',()=>{setProject(comparison.value);focusAt(comparison);});
  chosen.addEventListener('change',()=>setProject(chosen.value));
  metres.addEventListener('input',renderCost);
  by('original-area').addEventListener('click',()=>{metres.value=String(selected().area);renderCost();focusAt(metres)});
  $$('input[type="radio"], input[type="checkbox"]',calc).forEach(n=>n.addEventListener('change',renderCost));
  $$('[data-tier]').forEach(b=>b.addEventListener('click',e=>{
    if(!plainClick(e))return;
    e.preventDefault();setProject(comparison.value,Number(b.dataset.tier),comparison.value!==chosen.value || amount()<40 || amount()>500);goto('brief');
  }));
  $$('[data-estimate]').forEach(a=>a.addEventListener('click',e=>{
    if(!plainClick(e))return;
    e.preventDefault();setProject(a.dataset.estimate,2);goto('brief');
  }));
  setProject(chosen.value||projects[0].id,undefined,false);

  // Only public catalog IDs are used in fragments. No brief text or form fields in URLs.
  const project=by('project'), summary=by('summary'), zoom=by('zoom');
  const tour=by('tour'),guide=by('tour-guide');
  const dialogSet=[project,zoom,summary];
  let shown=null,view='front',returnTo=null,origin=null;
  const syncLock=()=>root.classList.toggle('locked',tour.open || dialogSet.some(d=>d.open));
  const openDialog=d=>{
    if(!d.open)d.showModal();
    d.scrollTop=0;syncLock();
  };
  const dismiss=d=>{
    if(d.open)d.close();
    syncLock();
  };
  const viewButtons=$$('.view-controls button');
  const fragment=(h,v)=>'#project-'+h.id+(v==='front'?'':'-'+v);
  function paintView(v){
    const h=shown;
    if(!h)return;
    view=v==='2'&&h.stories===1?'1':v;
    const floor=Number(view),isPlan=!!floor;
    viewButtons.forEach(b=>{
      b.hidden=b.dataset.view==='2' && h.stories===1;
      b.setAttribute('aria-pressed',String(b.dataset.view===view));
      if(b.dataset.view==='1')b.textContent=h.stories===1?'Планировка':'1 этаж';
    });
    by('view-intro').hidden=isPlan;
    by('level').hidden=!isPlan;
    const img=by('project-img');
    const stage=$('.view-stage');
    stage.classList.toggle('is-plan',isPlan);
    if(isPlan){
      const f=h.floors[floor-1];
      img.removeAttribute('srcset');img.removeAttribute('sizes');
      img.removeAttribute('width');img.removeAttribute('height');
      img.alt='План дома «'+h.name+'», '+floor+'-й этаж. Номера соответствуют списку помещений.';
      img.src='assets/plans/'+h.id+'-'+floor+'.svg';
      set('project-caption','Эскизная планировка. Расположение проёмов и террасы уточняется под участок.');
      set('level-title',(h.stories===1?'Помещения':floor+'-й этаж')+' · '+sqm(f.area));
      const rooms=by('rooms');
      rooms.replaceChildren();
      f.rooms.forEach(([name,a])=>{
        const item=el('li');item.append(el('span',name),el('strong',sqm(a)));rooms.append(item);
      });
      set('deck-info',floor===1?'Терраса '+sqm(h.deck)+' считается отдельно.':'Всего на двух этажах '+sqm(h.area)+' без террасы.');
    }else{
      const inside=view==='room';
      setImg(img,inside?h.id+'-room':h.id==='step'?'step-mobile':h.id,inside?h.inside:h.alt,'(max-width: 860px) 96vw, 680px');
      set('project-caption',inside?'Вариант интерьера. Мебель и декор не входят в расчёт.':'Визуализация проекта. Терраса и благоустройство показаны для примера.');
      set('view-title',h.lead);
      set('view-copy',h.copy);
      const spec=by('spec');spec.replaceChildren();
      dlRow(spec,'Этажей',h.stories);
      dlRow(spec,'Комнат / спален',h.rooms+' / '+h.beds);
      dlRow(spec,'Санузлов',h.baths);
      dlRow(spec,'Стены',materials[h.material]);
      dlRow(spec,'Фасад',h.front);
      dlRow(spec,'Кровля',h.roof);
      dlRow(spec,'Терраса отдельно',sqm(h.deck));
    }
    by('zoom-open').setAttribute('aria-label','Увеличить '+(isPlan?'планировку этажа '+floor:'визуализацию '+(view==='room'?'интерьера':'фасада')));
    const title=h.name+' · '+sqm(h.area);
    set('project-title',title);
    by('project-tour').setAttribute('aria-label','3D-тур по дому «'+h.name+'»');
    set('zoom-title',h.name+' · '+(isPlan?floor+'-й этаж':view==='room'?'Интерьер':'Фасад'));
    set('project-price',money(price(h,2)));
  }
  function showProject(h,v='front',from=null){
    if(!h)return;
    if(from || !project.open){
      origin=from?{pos:scrollY,hash:location.hash}:history.state?.backSpot||null;
      returnTo=from||$('.house[data-house="'+h.id+'"] .open-shot');
    }
    shown=h;
    paintView(v);
    openDialog(project);
    project.scrollTop=0;
    $('.dialog-body',project).scrollTop=0;
  }
  function clearProject(restore=true){
    if(zoom.open)dismiss(zoom);
    if(!project.open)return;
    dismiss(project);
    if(restore){
      const target=returnTo && returnTo.getClientRects().length?returnTo:by('houses');
      const pos=origin?.pos;
      const restoreViewport=()=>{
        if(tour.open || project.open || summary.open || !target.isConnected) return;
        if(Number.isFinite(pos))window.scrollTo({top:pos,behavior:'instant'});
        focusAt(target);
        const box=target.getBoundingClientRect();
        if(box.bottom<$('.mast').clientHeight || box.top>innerHeight) target.scrollIntoView({block:'center',behavior:'instant'});
      };
      restoreViewport();
      requestAnimationFrame(restoreViewport);
    }
    shown=returnTo=origin=null;
  }
  function closeProject(){
    if(history.state?.konturProject===true && history.length>1){
      history.back();
    }else{
      clearProject(false);
      try {history.replaceState(null,'','#houses');}catch{location.hash='houses';}
      by('houses').scrollIntoView({block:'start',behavior:'instant'});
      focusAt(by('houses'));
    }
  }
  function fromHash(){
    if(tour.open)finishTour(false);
    if(summary.open){dismiss(summary);resetCopy();}
    const match=/^#project-([a-z]+)(?:-(room|1|2))?$/.exec(location.hash);
    const h=match && find(match[1]);
    if(h){
      if(zoom.open)dismiss(zoom);
      showProject(h,match[2]||'front');
    }else if(project.open)clearProject();
  }
  window.addEventListener('hashchange',fromHash);
  $$('a[data-show]').forEach(a=>a.addEventListener('click',e=>{
    if(!plainClick(e))return;
    e.preventDefault();
    const h=find(a.dataset.show),v=a.dataset.view||'front';
    const spot={pos:scrollY,hash:location.hash};
    try{history.pushState({konturProject:true,backSpot:spot},'',fragment(h,v));}catch{location.hash=fragment(h,v);}
    showProject(h,v,a);
    origin=spot;
  }));
  function changeView(next){
    paintView(next);
    try{history.replaceState(history.state,'',fragment(shown,view));}catch{}
  }
  viewButtons.forEach(b=>b.addEventListener('click',()=>changeView(b.dataset.view)));
  const jumpTo=(id,t)=>{
    const h=shown;
    clearProject(false);setProject(h.id,t);goto(id,true);
  };
  by('project-estimate').addEventListener('click',e=>{
    if(!plainClick(e))return;
    e.preventDefault();jumpTo('brief',2);
  });
  by('project-compare').addEventListener('click',e=>{
    if(!plainClick(e))return;
    e.preventDefault();jumpTo('packages',2);
  });

  // No tour code, model or texture is requested before an explicit visit.
  // Local classic scripts also let the same package run from file:// without fetch.
  let visit=null;
  function resource(file,signal,css=false){
    return new Promise((resolve,reject)=>{
      if(signal.aborted){reject(Error('exit'));return;}
      if(css&&by('walk-style')?.sheet){resolve();return;}
      const tag=document.createElement(css?'link':'script');
      const url=new URL('tour/'+file,document.baseURI).href;
      if(css){tag.rel='stylesheet';tag.id='walk-style';tag.href=url}
      else {tag.src=url;tag.async=true;}
      const end=(ok=false)=>{
        tag.onerror=tag.onload=null;
        signal.removeEventListener('abort',cancel);
        const value=tag.kt;
        if(!css||!ok){tag.kt=null;tag.remove()}
        if(ok&&(css||value))resolve(value);
        else reject(Error('asset'));
      };
      const cancel=()=>end(false);
      signal.addEventListener('abort',cancel,{once:true});
      tag.onload=()=>end(true);
      tag.onerror=cancel;
      document.head.append(tag);
    });
  }
  function stopView(){
    if(!visit)return;
    const run=visit.run;
    visit.run=null;
    if(guide.open)guide.close();
    if(run){
      run.control.abort();
      for(const remove of run.free.reverse())try{remove();}catch{}
      run.free.length=0;
    }
    by('tour-screen').replaceChildren();
    by('tour-hud').hidden=by('tour-help').hidden=by('tour-reset').hidden=true;
    by('mini').replaceChildren();
    by('big-plan').replaceChildren();
    by('guide-rooms').replaceChildren();
    $('.guide-levels').replaceChildren();
    set('tour-note','');
    set('tour-storey','');
    by('tour-storey').hidden=true;
    set('tour-room','3D-тур');
  }
  function restoreTourSpot(old){
    if(visit||summary.open||zoom.open||!old.trigger?.isConnected)return;
    const target=old.trigger;
    if(project.open!==(target===by('project-tour')))return;
    if(!project.open)window.scrollTo({top:old.pos,behavior:'instant'});
    if(target.getClientRects().length)focusAt(target);
    else if(!project.open)focusAt(by('houses'));
  }
  function finishTour(restore=true){
    if(!visit)return;
    const old=visit;
    stopView();
    visit=null;
    dismiss(tour);
    if(restore){
      restoreTourSpot(old);
      requestAnimationFrame(()=>restoreTourSpot(old));
    }
  }
  function leaveTour(){
    if(!visit)return;
    const current=visit;
    finishTour();
    if(current.history && history.state?.konturWalk){
      // Fragment navigation may refocus #houses just after the popstate callback.
      window.addEventListener('popstate',()=>requestAnimationFrame(()=>restoreTourSpot(current)),{once:true});
      history.back();
    }
  }
  async function loadWalk(){
    stopView();
    const stage=by('tour-screen'), msg=by('tour-message'), wait=by('tour-pending'), err=by('tour-error');
    msg.hidden=wait.hidden=false;
    err.hidden=true;
    by('tour-heading').textContent='3D-тур по дому «'+visit.house.name+'»';
    by('tour-home').textContent=visit.house.name;
    focusAt(by('tour-exit'));
    const control=new AbortController(), {signal}=control,free=[];
    visit.run={control,free};
    const fail=text=>{
      if(signal.aborted)return;
      stopView();
      msg.hidden=err.hidden=false;
      wait.hidden=true;
      set('tour-why',text);
      focusAt(by('tour-plan-alt'));
    };
    const failLoad=()=>fail('Не удалось загрузить интерьер');
    try{
      const h=visit.house;
      const canvas=el('canvas');
      canvas.tabIndex=0;
      canvas.setAttribute('aria-label','Осмотр дома «'+h.name+'»');
      canvas.setAttribute('aria-describedby','tour-controls');
      canvas.setAttribute('role','application');
      stage.append(canvas);
      const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,stencil:false,preserveDrawingBuffer:false});
      if(!gl || typeof DecompressionStream!=='function'){
        if(gl)gl.getExtension('WEBGL_lose_context')?.loseContext();
        return fail('В этом браузере 3D-тур недоступен');
      }
      free.push(()=>{if(!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext()});
      canvas.addEventListener('webglcontextlost',()=>fail('Показ интерьера прервался'),{signal});
      const limit=setTimeout(failLoad,25000);
      free.push(()=>clearTimeout(limit));
      const [mount,model,textures]=await Promise.all([
        resource('walk.js',signal),resource('maps/'+h.id+'.js',signal),
        resource('finishes.js',signal),resource('walk.css',signal,true)
      ]);
      if(signal.aborted)return;
      if(h.id!==model.id||model.floors.length!==h.stories)throw Error('wrong plan');
      await mount({gl,canvas,model,textures,signal,free,fail:failLoad,guide,tour});
      clearTimeout(limit);
      if(signal.aborted)return;
      msg.hidden=true;
      by('tour-hud').hidden=by('tour-help').hidden=by('tour-reset').hidden=false;
      if(document.activeElement===by('tour-exit'))focusAt(canvas);
    }catch{failLoad();}
  }
  function startTour(h,trigger,add=true){
    if(!h||visit||zoom.open||summary.open)return;
    visit={house:h,trigger,pos:scrollY,history:!add};
    if(add){
      try{
        const prev=history.state;
        history.pushState({konturWalk:h.id,prior:prev,fromProject:project.open},'',location.href);
        visit.history=true;
      }catch{}
    }
    openDialog(tour);
    loadWalk();
  }
  if(history.state?.konturWalk){
    try{history.replaceState(history.state.prior||null,'',location.href)}catch{}
  }
  $$('button[data-tour]').forEach(b=>b.addEventListener('click',()=>startTour(find(b.dataset.tour),b)));
  by('project-tour').addEventListener('click',e=>startTour(shown,e.currentTarget));
  by('tour-exit').addEventListener('click',leaveTour);
  tour.addEventListener('cancel',e=>{e.preventDefault();leaveTour()});
  tour.addEventListener('close',()=>{if(!tour.open && visit)leaveTour()});
  by('tour-retry').addEventListener('click',()=>{if(visit)loadWalk()});
  by('tour-plan-alt').addEventListener('click',()=>{
    if(!visit)return;
    const {house:h,pos,trigger,history:extra}=visit;
    if(project.open){
      leaveTour();
      // Replace the project view only after restoring the previous history entry.
      if(extra){
        window.addEventListener('popstate',()=>{if(shown===h&&project.open)changeView('1')},{once:true});
      }else changeView('1');
      return;
    }
    const backSpot={pos,hash:location.hash};
    finishTour(false);
    try{history[extra?'replaceState':'pushState']({konturProject:true,backSpot},'',fragment(h,'1'))}catch{location.hash=fragment(h,'1')}
    showProject(h,'1',trigger);
    origin=backSpot;
  });
  window.addEventListener('popstate',e=>{
    if(visit)finishTour();
    if(e.state?.konturWalk){
      const h=find(e.state.konturWalk);
      if(h)startTour(h,e.state.fromProject?by('project-tour'):$('.house[data-house="'+h.id+'"] .tour-launch'),false);
    }
  });
  window.addEventListener('pagehide',()=>{if(visit)finishTour(false)});

  // Independent full-window view keeps the plan readable at small widths.
  const magnify=by('magnify'), zoomScroll=$('.zoom-scroll'),zoomImg=by('zoom-img');
  function scaleZoom(big){
    zoom.classList.toggle('large',big);
    magnify.setAttribute('aria-pressed',String(big));
    $('span',magnify).textContent=big?'Уместить целиком':'Увеличить';
    zoomScroll.scrollTo({top:big?(zoomScroll.scrollHeight-zoomScroll.clientHeight)/2:0,
                         left:big?(zoomScroll.scrollWidth-zoomScroll.clientWidth)/2:0,behavior:'instant'});
  }
  by('zoom-open').addEventListener('click',()=>{
    const img=by('project-img');
    zoomImg.alt=img.alt;
    zoomImg.src=Number(view)?img.src:media[shown.id+(view==='room'?'-room':'')].set.split(', ').at(-1).split(' ')[0];
    zoom.classList.toggle('drawing',!!Number(view));
    scaleZoom(false);openDialog(zoom);
  });
  magnify.addEventListener('click',()=>{
    scaleZoom(!zoom.classList.contains('large'));
    if(zoom.classList.contains('large'))focusAt(zoomScroll);
  });

  // The text remains in memory. A rejected Clipboard API request leaves the selection visible.
  const draft=by('draft'), copy=by('copy');
  let lastBrief='',copyVersion=0;
  const buildBrief=()=>{
    const h=selected(),t=chosenTier(),a=amount(),custom=h.area!==a,notes=by('notes').value.trim();
    const lines=[
      'Черновик брифа · демопроект «Контур»',
      'Проект «'+h.name+'»'+(custom?' с изменением площади. Исходная площадь '+sqm(h.area):''),
      'Площадь дома без террасы — '+sqm(a),
      custom?'Планировку, число комнат и санузлов нужно уточнить.':'Этажей — '+h.stories+'. Спален — '+h.beds+'. Санузлов — '+h.baths+'.',
      'Стены — '+materials[h.material]+'. Фасад — '+h.front+'.',
      'Комплектация «'+tiers[t].name+'». '+tiers[t].desc,
      'Участок — '+by('land').value+'. Начало работ — '+by('start').value.toLowerCase()+'.',
      '',
      'Дом — '+sqm(a)+' × '+money(rate(h,t))+'/м² = '+money(a*rate(h,t)),
      deck.checked?'Терраса — '+sqm(h.deck)+' × '+money(deckRate)+'/м² = '+money(h.deck*deckRate):'Терраса не включена',
      canopy.checked?'Навес на 1 машину — '+money(carport):'Навес не включён',
      'Примерный итог — '+money(totalOf(h,t,a)),
      'Отдельно оплачиваются участок, изыскания, проектирование, доставка, внешние сети, благоустройство, мебель и техника.'
    ];
    if(notes) lines.push('','Пожелания',notes);
    lines.push('','Цены условные. Компания вымышленная. Этот текст никуда не отправлен.');
    return lines.join('\n');
  };
  const resetCopy=()=>{
    ++copyVersion;
    copy.disabled=!draft.value.trim();
    set('copy-status','');
  };
  calc.addEventListener('submit',e=>{
    e.preventDefault();
    if(!renderCost()){
      metres.focus();metres.select();return;
    }
    const next=buildBrief();
    if(next!==lastBrief||!draft.value.trim())draft.value=next;
    lastBrief=next;
    resetCopy();
    openDialog(summary);
    draft.scrollTop=0;
  });
  draft.addEventListener('input',resetCopy);
  copy.addEventListener('click',async()=>{
    if(!draft.value.trim())return;
    const tag=++copyVersion;
    copy.disabled=true;
    try{
      await navigator.clipboard.writeText(draft.value);
      if(tag===copyVersion)set('copy-status','Бриф скопирован. Отправки нет.');
    }catch{
      if(tag===copyVersion && summary.open){
        draft.focus();draft.select();draft.setSelectionRange(0,draft.value.length);
        set('copy-status','Браузер запретил копирование. Текст выделен, выберите «Копировать» или нажмите Ctrl+C.');
      }
    }finally{if(tag===copyVersion)copy.disabled=false;}
  });
  for(const d of dialogSet){
    const close=()=>{
      if(d===project)closeProject();
      else {
        dismiss(d);
        if(d===summary){resetCopy();focusAt(by('make-brief'));}
        if(d===zoom)focusAt(by('zoom-open'));
      }
    };
    $$('[data-close]',d).forEach(button=>button.addEventListener('click',close));
    d.addEventListener('cancel',e=>{e.preventDefault();close();});
    let downOutside=false;
    const outside=e=>{
      const r=d.getBoundingClientRect();
      return e.target===d && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom);
    };
    d.addEventListener('pointerdown',e=>{downOutside=outside(e);});
    d.addEventListener('click',e=>{if(downOutside && outside(e))close();downOutside=false;});
  }
  $$('a[data-show]').forEach(a=>a.href=fragment(find(a.dataset.show),a.dataset.view||'front'));
  if(location.protocol==='file:')by('back-home').href='https://matveydigital.ru/';
  root.classList.remove('no-js');
  fromHash();
  // Restore consistency after a back/forward cache return.
  window.addEventListener('pageshow',()=>{
    filter();
    if(selected()){compare(selected());renderCost();}
  });
})();
