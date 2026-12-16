(()=>{
 let openRecord,recordId,selectedQuestion,scroll=0,returnFocus,returnId;
 const baseTitle=document.title;
 const reader=()=>document.querySelector('#reader'),main=()=>document.querySelector('#main');
 const isOpen=()=>!reader().hidden;
 const recordHash=(id,question)=>'#record/'+encodeURIComponent(id)+(question?'/q'+question:'');
 const tabs=()=>[...reader().querySelectorAll('.reader-question-nav button[data-jump-question]')];
 const questionElement=number=>reader().querySelector('#readQuestion'+number);
 function hide(){
  if(!isOpen())return;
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
 function jump(number,behavior){
  selectedQuestion=number;
  for(const button of tabs()){
   const active=Number(button.dataset.jumpQuestion)===(number??1);
   button.classList.toggle('active',active);
   if(active)button.setAttribute('aria-current','true');
   else button.removeAttribute('aria-current');
  }
  if(number)questionElement(number)?.scrollIntoView({behavior,block:'start'});
 }
 function open(id,number,trigger){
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
