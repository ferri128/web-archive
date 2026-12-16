(()=>{
 let openRecord,recordId,selectedQuestion,scroll=0,returnFocus,returnId;
 let observer,frame;
 const baseTitle=document.title;
 const reader=()=>document.querySelector('#reader'),main=()=>document.querySelector('#main');
 const isOpen=()=>!reader().hidden;
 const recordHash=(id,question)=>'#record/'+encodeURIComponent(id)+(question?'/q'+question:'');
 const tabs=()=>[...reader().querySelectorAll('.reader-question-nav button[data-jump-question]')];
 const questionElement=number=>reader().querySelector('#readQuestion'+number);
 function hide(){
  if(!isOpen())return;
  stopTracking();
  reader().hidden=true;
  main().hidden=false;
  document.title=baseTitle;
  window.scrollTo({top:scroll,behavior:'instant'});
  const card=[...main().querySelectorAll('.card[data-id]')].find(node=>node.dataset.id===returnId);
  (card?.querySelector('.card-link')||(returnFocus?.isConnected?returnFocus:null))?.focus({preventScroll:true});
  recordId=selectedQuestion=returnFocus=returnId=undefined;
 }
 function close(){
  hide();
  if(location.hash.startsWith('#record/'))history.replaceState(null,'',location.pathname+location.search);
 }
 function activate(number,keepVisible=false){
  selectedQuestion=number;
  const buttons=tabs();
  const progress=reader().querySelector('.reader-progress');
  if(progress)progress.textContent=(number??1)+' / '+buttons.length;
  for(const button of buttons){
   const active=Number(button.dataset.jumpQuestion)===(number??1);
   button.classList.toggle('active',active);
   if(active)button.setAttribute('aria-current','true');
   else button.removeAttribute('aria-current');
   if(active&&keepVisible)button.scrollIntoView?.({block:'nearest',inline:'nearest'});
  }
 }
 function jump(number,behavior){
  activate(number,!!number);
  if(number)questionElement(number)?.scrollIntoView({behavior,block:'start'});
 }
 function stopTracking(){
  observer?.disconnect();
  observer=undefined;
  window.removeEventListener('scroll',scheduleTracking);
  window.removeEventListener('resize',scheduleTracking);
  if(frame!==undefined)window.cancelAnimationFrame(frame);
  frame=undefined;
 }
 function scheduleTracking(){
  if(frame!==undefined)return;
  frame=window.requestAnimationFrame(()=>{
   frame=undefined;
   const nav=reader().querySelector('.reader-question-nav');
   if(!isOpen()||!nav)return;
   const line=Math.min(window.innerHeight-1,Math.max(0,nav.getBoundingClientRect().bottom)+24);
   const questions=[...reader().querySelectorAll('.bundle-question')];
   let current=1;
   for(const [index,question] of questions.entries()){
    if(question.getBoundingClientRect().top>line)break;
    current=index+1;
   }
   const scroller=document.scrollingElement;
   const atBottom=scroller?.scrollTop>0&&scroller.scrollTop+scroller.clientHeight>=scroller.scrollHeight-1;
   if(atBottom)current=questions.length;
   if(current!==(selectedQuestion??1))activate(current,true);
  });
 }
 function trackQuestions(){
  const questions=reader().querySelectorAll('.bundle-question');
  if(!tabs().length||!window.requestAnimationFrame)return;
  if(globalThis.IntersectionObserver){
   observer=new IntersectionObserver(scheduleTracking);
   questions.forEach(question=>observer.observe(question));
  }
  window.addEventListener('scroll',scheduleTracking,{passive:true});
  window.addEventListener('resize',scheduleTracking);
 }
 function open(id,number,trigger){
  stopTracking();
  if(!isOpen()){
   scroll=window.scrollY;
   returnFocus=trigger||document.activeElement;
   returnId=returnFocus?.closest?.('.card[data-id]')?.dataset.id||id;
  }
  recordId=id;
  main().hidden=true;
  reader().hidden=false;
  const hash=recordHash(id,number);
  if(location.hash!==hash)history.pushState(null,'',hash);
  const heading=reader().querySelector('.reader-title');
  document.title=(heading?.textContent?heading.textContent+' | ':'')+baseTitle;
  if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
  window.scrollTo({top:0,behavior:'instant'});
  jump(number,'instant');
  trackQuestions();
  for(const button of tabs())button.onclick=()=>{
   const next=Number(button.dataset.jumpQuestion);
   const target=recordHash(id,next);
   if(location.hash!==target)history.pushState(null,'',target);
   jump(next,'smooth');
  };
 }
 function route(){
  if(!location.hash.startsWith('#record/')){
   hide();
   return;
  }
  const path=location.hash.slice(8);
  const suffix=path.match(/\/q([1-9]\d*)$/);
  const number=suffix?Number(suffix[1]):undefined;
  let id;
  try{id=decodeURIComponent(suffix?path.slice(0,suffix.index):path);}catch{close();return;}
  if(!id||number!==undefined&&!Number.isSafeInteger(number)){close();return;}
  if(isOpen()&&id===recordId){
   if(!number)window.scrollTo({top:0,behavior:'instant'});
   jump(number,'instant');
  }else openRecord(id,number);
 }
 function start(callback){
  openRecord=callback;
  route();
  window.addEventListener('hashchange',route);
  document.addEventListener('click',event=>{
   if(isOpen()&&event.target.closest('.nav,[data-tree-filter],#clearFilter,.brand'))close();
  });
 }
 globalThis.ArchiveReader={open,close,hide,isOpen,start,recordHash,questionNumber:()=>selectedQuestion};
})();
