'use strict';
const one=(s,parent=document)=>parent.querySelector(s)
const all=(s,parent=document)=>[...parent.querySelectorAll(s)]
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const icon=(name,dir='')=>'<svg aria-hidden="true" class="'+dir+'"><use href="#'+name+'"/></svg>'
const esc=text=>String(text).replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[v])
const header=one('header'),menu=one('.menu'),nav=one('nav')
function showMenu(open){
 header.classList.toggle('open',open)
 menu.setAttribute('aria-expanded',String(open))
}
menu.onclick=()=>{showMenu(!header.classList.contains('open'));if(header.classList.contains('open'))one('a',nav).focus({preventScroll:true})}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&header.classList.contains('open')){showMenu(false);menu.focus()}})
document.addEventListener('click',e=>{if(!menu.contains(e.target)&&!e.target.closest('a[href^="#"]'))showMenu(false)})
document.addEventListener('focusin',e=>{if(!header.contains(e.target))showMenu(false)})
const sections=all('main>section')
const links=all('nav a')
let ticking=false
function spy(){
 ticking=false
 const y=header.clientHeight+Math.min(190,innerHeight*.32)
 let idx=sections.findLastIndex?sections.findLastIndex(el=>el.getBoundingClientRect().top<=y):sections.filter(el=>el.getBoundingClientRect().top<=y).length-1
 if(innerHeight+scrollY>=document.documentElement.scrollHeight-4)idx=sections.length-1
 links.forEach((a,i)=>{if(i===Math.max(0,idx))a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})
 header.classList.toggle('solid',scrollY>45)
}
function queueSpy(){if(!ticking){ticking=true;requestAnimationFrame(spy)}}
window.addEventListener("hashchange",spy)
window.addEventListener("scrollend",spy)
window.addEventListener("pageshow",queueSpy)
window.addEventListener('scroll',queueSpy,{passive:true})
window.addEventListener('resize',()=>{if(innerWidth>980)showMenu(false);queueSpy()})
all('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
 if(e.ctrlKey||e.shiftKey||e.altKey||e.metaKey)return
 showMenu(false)
 const el=document.getElementById(a.hash.slice(1))
 if(el){
   if(motion.matches){
     e.preventDefault()
     if(location.hash!==a.hash)history.pushState(null,'',a.hash)
     el.scrollIntoView({behavior:'instant'})
     spy()
   }
   el.tabIndex=-1;el.focus({preventScroll:true});el.addEventListener('blur',()=>el.removeAttribute('tabindex'),{once:true})}
}))
// Sound consists of two short, damped interface transients, enabled only by a user gesture.
const sound=one('.audio'),AudioEngine=window.AudioContext||window.webkitAudioContext
let audio=null
function tick(low=false){
 if(!audio||audio.state!=='running'||document.hidden)return
 try{
  const time=audio.currentTime, tone=audio.createOscillator(),volume=audio.createGain()
  tone.frequency.setValueAtTime(low?530:1080,time)
  tone.frequency.exponentialRampToValueAtTime(low?130:380,time+.036)
  volume.gain.setValueAtTime(.0001,time)
  volume.gain.exponentialRampToValueAtTime(.045,time+.002)
  volume.gain.exponentialRampToValueAtTime(.0001,time+.055)
  tone.connect(volume).connect(audio.destination);tone.start();tone.stop(time+.062)
 }catch{silence()}
}
function silence(){
 const old=audio;audio=null
 if(old&&old.state!=='closed')old.close().catch(()=>{})
 sound.setAttribute('aria-pressed','false');sound.title='Включить звук'
}
if(!AudioEngine)sound.hidden=true
sound.onclick=async()=>{
 if(audio){silence();return}
 try{
 const ac=audio=new AudioEngine()
 await ac.resume()
 if(audio!==ac)return
 if(document.hidden||ac.state!=='running')throw Error()
 sound.setAttribute('aria-pressed','true');sound.title='Выключить звук';tick()
 }catch{silence();sound.title='Звук недоступен. Повторить попытку'}
}
document.addEventListener('click',e=>{
 const target=e.target.closest('button,a')
 if(target&&target!==sound)tick(target.id==='separate'||target.classList.contains('close'))
},true)
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()})
window.addEventListener('pagehide',silence)
const brief=one('#brief'), detail=one('#case'), form=one('form')
const zoom=one("#zoom")
const focusBefore=new WeakMap()
function openDialog(el){
 focusBefore.set(el,document.activeElement);showMenu(false);el.showModal();el.scrollTop=0
}
for(const modal of [brief,detail,zoom]){
 one('.close',modal).onclick=()=>modal.close()
 modal.onclick=e=>{if(e.target===modal)modal.close()}
 modal.addEventListener('close',()=>{const previous=focusBefore.get(modal);if(previous?.isConnected)previous.focus({preventScroll:true})})
}
// Projects come from a local, editable catalogue. Outbound links never carry brief data.
const data=window.portfolio.filter(p=>p.name&&p.images?.length&&/^https:\/\//.test(p.url))
const works=one('#works'),categories=['Все',...new Set(data.map(p=>p.group))]
const pathOf=im=>'assets/'+im[0]+'.webp'
const art=(im,lazy=false)=>'<img src="'+esc(pathOf(im))+'" alt="'+esc(im[1])+'" '+(lazy?'loading="lazy"':'')+' decoding="async">'
const site=(item,classes='link')=>'<a class="'+classes+'" target="_blank" rel="noopener noreferrer" href="'+esc(item.url)+'" aria-label="Открыть сайт — '+esc(item.name)+'">Открыть сайт '+icon('ne')+'</a>'
const label=item=>'<div class="eyebrow">'+esc(item.tag)+'<span>Демо</span></div>'
const round=(dir,caption)=>'<button class="circle '+dir+'" aria-label="'+caption+'">'+icon('arr',dir==='prev'?'left':'')+'</button>'
function reveal(el){
 if(motion.matches)return
 el.animate([{opacity:.42,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'})
}
function swipe(el,move){
 let start
 el.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true})
 el.addEventListener('touchend',e=>{
   if(!start)return
   const x=e.changedTouches[0].clientX-start.clientX,y=e.changedTouches[0].clientY-start.clientY
   if(Math.abs(x)>46&&Math.abs(x)>Math.abs(y)*1.5)move(x<0?1:-1)
   start=null
 },{passive:true})
}
function openCase(item,current){
 const images=item.images
 one('.caseContent').innerHTML='<div class="album"><button class="viewer" aria-label="Увеличить кадр" aria-haspopup="dialog"></button><div class="thumbs" role="group" aria-label="Кадры проекта">'+
 images.map((im,i)=>'<button aria-label="'+esc(im[1])+'">'+art(im)+'</button>').join('')+'</div></div>'+
 '<div class="caseCopy">'+label(item)+'<h2 id="caseTitle">'+esc(item.name)+'</h2><p>'+esc(item.summary)+'</p><p>'+esc(item.story)+'</p><small>'+esc(item.note)+'</small>'+
 (item.credit?'<small>3D-скан лица — <a href="https://github.com/mrdoob/three.js/tree/r180/examples/models/gltf/LeePerrySmith" target="_blank" rel="noopener noreferrer">Lee Perry-Smith / Infinite-Realities</a>, <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener noreferrer">CC BY 3.0</a>. Адаптированы масштаб, шея и материалы, добавлены волосы.</small>':'')+site(item,'btn blue')+'</div>'
 const btns=all('.thumbs button'),screen=one('.viewer')
 function choose(i){
   current=(i+images.length)%images.length
   screen.innerHTML=art(images[current])
   const img=one('img',screen)
   img.classList.toggle('tall',images[current][0].endsWith('-phone'))
   btns.forEach((el,k)=>el.setAttribute('aria-pressed',String(k===current)))
   reveal(img)
   if(zoom.open) bigImage()
 }
 function bigImage(){
   one('.big',zoom).innerHTML=art(images[current])
   one('span',zoom).textContent=(current+1)+' / '+images.length
 }
 screen.onclick=()=>{openDialog(zoom);bigImage()}
 zoom.onkeydown=e=>{
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();choose(current+(e.key==='ArrowRight'?1:-1))}
 }
 one('.prev',zoom).onclick=()=>choose(current-1)
 one('.next',zoom).onclick=()=>choose(current+1)
 detail.onkeydown=e=>{
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
   e.preventDefault();choose(current+(e.key==='ArrowRight'?1:-1));btns[current].focus({preventScroll:true})
  }
 }
 btns.forEach((btn,i)=>btn.onclick=()=>choose(i))
 swipe(screen,dir=>choose(current+dir));choose(current);openDialog(detail)
}
swipe(one('.big',zoom),dir=>one(dir<0?'.prev':'.next',zoom).click())
function card(item){
 const a=document.createElement('article')
 a.className='card'+(item.featured?' major':'')
 const images=item.images.filter(im=>!im[0].endsWith('-phone'))
 const multi=item.featured&&images.length>1
 const caption=esc(item.name)
 a.innerHTML='<div class="frame"><button class="shot" aria-label="Посмотреть проект '+caption+'" aria-haspopup="dialog">'+art(images[0],true)+'</button>'+
 (multi?'<div class="strip">'+round('prev','Предыдущий кадр — '+caption)+'<div class="dots">'+images.map((im,i)=>'<i class="'+(i?'':'on')+'"></i>').join('')+'</div>'+round('next','Следующий кадр — '+caption)+'</div>':'')+'</div>'+
 label(item)+'<h3>'+caption+'</h3><p>'+esc(item.summary)+'</p><div class="cardLinks">'+site(item)+'<button class="link" aria-label="Подробнее о проекте '+caption+'" aria-haspopup="dialog">Подробнее '+icon('arr')+'</button></div>'
 const thumb=one('.shot',a)
 let n=0
 if(multi){
   const image=one('img',thumb)
   const shift=step=>{
    n=(n+step+images.length)%images.length
    all('.dots i',a).forEach((el,k)=>el.classList.toggle('on',n===k))
    image.src=pathOf(images[n]);image.alt=images[n][1]
    thumb.setAttribute('aria-label',item.name+' — '+image.alt)
    reveal(image)
   }
   one('.prev',a).onclick=()=>shift(-1);one('.next',a).onclick=()=>shift(1)
   swipe(thumb,shift)
 }
 thumb.onclick=one('.cardLinks button',a).onclick=()=>openCase(item,n)
 return a
}
one('.filters').innerHTML=categories.map(title=>'<button aria-pressed="false">'+esc(title)+'</button>').join('')
const filters=all('.filters button')
one('#count').textContent=String(data.length).padStart(2,'0')
function filter(idx){
 const items=data.filter(p=>!idx||p.group===categories[idx])
 works.className='grid'+(items.length===1?' single':items.length===2?' small':'')
 works.replaceChildren(...items.map(card))
 one('#filterStatus').textContent='Проектов в подборке — '+items.length
 filters.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===idx)))
 queueSpy()
}
filters.forEach((el,k)=>el.onclick=()=>{
 if(el.getAttribute('aria-pressed')==='true')return
 filter(k);reveal(works)
})
filter(0)
const steps=all('.steps button'),stage=one('#stage'),back=one('#process .prev'),forward=one('#process .next')
let step=0
function showStep(k){
 step=Math.max(0,Math.min(steps.length-1,k))
 steps.forEach((t,i)=>{
  t.tabIndex=i===step?0:-1;t.setAttribute('aria-selected',String(i===step))
  stage.children[i].hidden=i!==step
 })
 stage.setAttribute('aria-labelledby',steps[step].id)
 one('.steps').style.setProperty('--along',(step*20+10)+'%')
 back.disabled=step===0;forward.disabled=step===steps.length-1
}
steps.forEach((el,i)=>{
 el.id='step-'+(i+1);el.setAttribute('aria-controls','stage')
 el.onclick=()=>showStep(i)
 el.onkeydown=e=>{
   let k={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:steps.length-1}[e.key]
   if(k!=null){e.preventDefault();showStep((k+steps.length)%steps.length);steps[step].focus()}
 }
})
back.onclick=()=>showStep(step-1);forward.onclick=()=>showStep(step+1)
swipe(stage,dir=>showStep(step+dir));showStep(0)
one('#compose').onclick=()=>openDialog(brief)
const result=one('#result'),manual=one('#manual'),goal=form.elements.goal,dm=one('#briefDM')
let revision=0
function clearResult(){
 revision++;dm.hidden=true;result.textContent='';manual.hidden=true;manual.value='';goal.setCustomValidity('')
}
function clearBrief(){form.reset();clearResult()}
form.oninput=clearResult
brief.addEventListener('close',clearBrief);window.addEventListener('pagehide',clearBrief)
form.onsubmit=async e=>{
 e.preventDefault()
 const values=Object.fromEntries(new FormData(form))
 if(!values.goal.trim()){goal.setCustomValidity('Опишите задачу');goal.reportValidity();return}
 const text=['Проект — '+values.kind,values.goal.trim(),values.budget.trim()&&'Бюджет — '+values.budget.trim(),values.time.trim()&&'Срок — '+values.time.trim()].filter(Boolean).join('\n')
 clearResult()
 const rev=revision
 try{
  await navigator.clipboard.writeText(text)
  if(rev!==revision||!brief.open)return
  result.textContent='Бриф скопирован. Откройте личный чат, вставьте текст и отправьте сообщение.'
 }catch{
  if(rev!==revision||!brief.open)return
  result.textContent='Скопируйте выделенный текст вручную. Затем откройте личный чат, вставьте текст и отправьте сообщение.'
  manual.hidden=false;manual.value=text;manual.focus({preventScroll:true});manual.select()
 }
 dm.hidden=false
 dm.scrollIntoView({block:'nearest',behavior:'instant'})
}
spy()
const three=document.createElement('script')
three.src='assets/mark.js'
three.fetchPriority='low'
document.head.append(three)


// Keep offscreen content in the document even with scripts or animations disabled.
if(!motion.matches&&'IntersectionObserver' in window){
 const enter=new IntersectionObserver((records,self)=>{
   for(const {target,isIntersecting,boundingClientRect:r} of records){
     if(!isIntersecting)continue
     self.unobserve(target)
     if(!motion.matches&&r.top>innerHeight*.54&&!target.contains(document.activeElement))
       target.animate([{opacity:.34,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:540,easing:'cubic-bezier(.15,.7,.25,1)'})
   }
 },{rootMargin:'0px 0px 16px'})
 all('.study,.bio .copy,.end,.grid .frame,.services article svg,.sectionHead').forEach(el=>enter.observe(el))
}

