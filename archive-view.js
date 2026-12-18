(()=>{
 const $=selector=>document.querySelector(selector);
 const $$=selector=>[...document.querySelectorAll(selector)];
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const names={mid:'중간고사',final:'기말고사',note:'개념 노트',problem:'문제 풀이'};
 const fields=['year','semester','subject','exam'];
 const subjectTerms=(state,subject)=>{
  if(subject.year&&subject.semester)return [subject];
  const entries=state.entries.filter(entry=>entry.subject===subject.id);
  return entries.length?entries:[{year:1,semester:1}];
 };
 const inTerm=(state,subject,year,semester)=>subjectTerms(state,subject).some(term=>term.year===year&&term.semester===semester);
 const getPreference=key=>{try{return localStorage.getItem(key);}catch{return null;}};
 const setPreference=(key,value)=>{try{localStorage.setItem(key,value);}catch{}};
 const solutionKey='galpi_expand_solutions';
 const solutionsExpanded=()=>getPreference(solutionKey)==='true';
 function setSolutionsExpanded(expanded){
  $$('#readerContent .question-solution').forEach(details=>details.open=expanded);
  setPreference(solutionKey,String(expanded));
 }
 const systemTheme=globalThis.matchMedia?.('(prefers-color-scheme: dark)');
 let themeOverride=getPreference('galpi_theme');
 let theme;
 function applyTheme(){
  theme=themeOverride==='dark'||themeOverride==='light'?themeOverride:systemTheme?.matches?'dark':'light';
  if(document.documentElement)document.documentElement.dataset.theme=theme;
  $('meta[name="theme-color"]')?.setAttribute('content',theme==='dark'?'#191817':'#faf9f7');
  const toggle=$('#themeToggle');
  if(toggle){
   toggle.setAttribute?.('aria-pressed',String(theme==='dark'));
   toggle.setAttribute?.('aria-label',theme==='dark'?'라이트 모드 전환':'다크 모드 전환');
   toggle.textContent=theme==='dark'?'☀':'☾';
  }
 }
 applyTheme();
 if($('#themeToggle'))$('#themeToggle').onclick=()=>{
  themeOverride=theme==='dark'?'light':'dark';
  setPreference('galpi_theme',themeOverride);
  applyTheme();
 };
 systemTheme?.addEventListener?.('change',applyTheme);

 const normalize=value=>String(value??'').normalize('NFC').toLocaleLowerCase();
 const plain=value=>String(value??'').replace(/^\s*(?:#{1,6}\s+|[-+>]\s+|\d+\.\s+|\x60{3,}.*$)/gm,'')
  .replace(/\\(?:left|right)\b/g,'').replace(/\\([a-z]+)\s*/gi,' $1 ')
  .replace(/[{}$*\x60]|\\[()[\]]/g,'').replace(/\s+/g,' ').trim();
 const trimText=(value,length)=>value.length>length?value.slice(0,length).trimEnd()+'…':value;
 const tags=value=>String(value??'').split(',').map(tag=>tag.trim()).filter(Boolean);
 const tagMarkup=tag=>'<button type="button" class="tag tag-button" data-tag="'+esc(tag)+'">#'+esc(tag)+'</button>';
 const date=value=>{
  if(value==null||value==='')return '';
  const parsed=new Date(value);
  return isNaN(parsed)?'':parsed.toLocaleDateString('ko-KR',{year:'numeric',month:'2-digit',day:'2-digit'});
 };
 const searchText=values=>normalize(values.join(' ')+' '+values.map(plain).join(' '));
 const questionText=question=>searchText([question.body,question.solution]);
 const mathSymbols={int:'∫',iint:'∬',sum:'∑',sqrt:'√',infty:'∞',pi:'π',theta:'θ',times:'×',cdot:'·',le:'≤',ge:'≥'};
 const excerptText=value=>plain(String(value??'')
  .replace(/\\(?:begin|end)\{[^}]*\}/g,' ')
  .replace(/\\([a-z]+)\b/gi,(_,command)=>Object.hasOwn(mathSymbols,command)?mathSymbols[command]:' ')
  .replace(/[{}]/g,' ')).normalize('NFC');
 function snippet(question,words){
  const content=excerptText([question.body,question.solution].filter(Boolean).join(' · '));
  const terms=[...new Set(words.flatMap(word=>[word,excerptText(word)]).filter(Boolean))].sort((a,b)=>b.length-a.length);
  const pattern=new RegExp(terms.map(word=>word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'giu');
  const offset=content.search(pattern);
  const start=Math.max(0,offset-24);
  const context=(start?'…':'')+trimText(content.slice(start),90);
  let end=0,html='';
  for(const match of context.matchAll(pattern)){
   html+=esc(context.slice(end,match.index))+'<mark>'+esc(match[0])+'</mark>';
   end=match.index+match[0].length;
  }
  return html+esc(context.slice(end));
 }
 function create({getState,onAdd,onDelete,onStar,onEdit}){
  let filter=null,view='all',tagFilter='',searchTimer;
  const subject=id=>getState().subjects.find(item=>item.id===id)?.name||'과목 없음';
  const path=record=>[record.year&&record.year+'학년',record.semester&&record.semester+'학기',record.subject&&subject(record.subject),names[record.exam]].filter(Boolean);
  function sidebar(open){
   $('#sidebar').classList.toggle('open',open);
   $('#mobileMenu').setAttribute?.('aria-expanded',String(open));
   $('#mobileMenu').setAttribute?.('aria-label',open?'메뉴 닫기':'메뉴 열기');
   if($('#sidebarBackdrop'))$('#sidebarBackdrop').hidden=!open;
  }
  function renderTree(){
   const state=getState();
   const opened=new Set($$('#tree details[open]').map(node=>node.dataset.key));
   const years=[1,2,3,4,5,6].map(year=>({
    year,terms:[1,2].map(semester=>({
     semester,subjects:state.subjects.filter(item=>onEdit?inTerm(state,item,year,semester):
      state.entries.some(entry=>entry.subject===item.id&&entry.year===year&&entry.semester===semester)),
    })).filter(term=>term.subjects.length||filter?.year===year&&filter.semester===term.semester),
   })).filter(item=>item.terms.length||filter?.year===item.year);
   function filterButton(scope,label,className='tree-filter'){
    const active=fields.every(key=>filter?.[key]===scope[key]);
    const attributes=Object.entries(scope).map(([key,value])=>' data-'+key+'="'+esc(value)+'"').join('');
    return '<button type="button" class="'+className+(active?' active':'')+'" data-tree-filter'+attributes+' aria-pressed="'+active+'">'+label+'</button>';
   }
   const empty='<p class="muted tree-empty">등록된 과목이 없다.</p>';
   $('#tree').innerHTML=years.map(({year,terms},index)=>{
    const yearKey='y'+year;
    const count=state.entries.filter(entry=>entry.year===year).length;
    const yearLabel=year+'학년 <small class="muted">'+(count||'')+'</small>';
    return '<details class="tree-year" data-key="'+yearKey+'"'+(opened.has(yearKey)||filter?.year===year||!opened.size&&!index?' open':'')+'><summary>'+filterButton({year},yearLabel)+'</summary>'+ (terms.map(({semester,subjects})=>{
     const termKey=yearKey+'s'+semester;
     const term={year,semester};
     const selected=filter?.year===year&&filter.semester===semester;
     return '<details class="semester" data-key="'+termKey+'"'+(opened.has(termKey)||selected?' open':'')+'><summary>'+filterButton(term,semester+'학기')+'</summary>'+(subjects.map(item=>{
      const subjectKey=termKey+'p'+item.id;
      const scope={...term,subject:item.id};
      const exams=['mid','final'].map(exam=>{
       const examScope={...scope,exam};
       const count=state.entries.filter(entry=>fields.every(key=>entry[key]===examScope[key])).length;
       return onEdit||count?filterButton(examScope,names[exam]+' <small>'+count+'</small>','tree-exam'):'';
      }).join('');
      if(!exams)return filterButton(scope,esc(item.name),'subject-branch tree-filter');
      return '<details class="subject-branch" data-key="'+esc(subjectKey)+'"'+(opened.has(subjectKey)||selected&&filter.subject===item.id?' open':'')+'><summary>'+filterButton(scope,esc(item.name))+'</summary><div class="exam-buttons">'+exams+'</div></details>';
     }).join('')||empty)+'</details>';
    }).join('')||empty)+'</details>';
   }).join('')||empty;
   $$('[data-tree-filter]').forEach(button=>button.onclick=event=>{
    event.preventDefault();
    filter=Object.fromEntries(fields.filter(key=>button.dataset[key]!==undefined).map(key=>[key,key==='year'||key==='semester'?Number(button.dataset[key]):button.dataset[key]]));
    view='all';
    render();
    if(button.dataset.exam&&$('#mobileMenu').getAttribute?.('aria-expanded')==='true'){
     sidebar(false);
     $('#mobileMenu').focus();
    }else $$('[data-tree-filter]').find(node=>fields.every(key=>node.dataset[key]===button.dataset[key]))?.focus();
   });
  }
  function card(entry,matches){
   const bundle=!!entry.questions;
   const excerpt=[...(entry.questions||[]).map(question=>question.body),entry.body,entry.solution].map(excerptText).find(Boolean);
   const controls=onStar?'<div class="card-controls"><details class="card-menu"><summary aria-label="기록 메뉴">⋯</summary><div class="card-menu-panel"><button type="button" class="danger card-delete" data-delete-entry="'+esc(entry.id)+'" aria-label="'+esc(entry.title)+' 삭제">삭제</button></div></details><button type="button" class="star'+(entry.starred?' on':'')+'" data-star="'+esc(entry.id)+'" aria-label="'+(entry.starred?'책갈피 해제':'책갈피 추가')+'">'+(entry.starred?'★':'☆')+'</button></div>':entry.starred?'<span class="star on" aria-label="책갈피">★</span>':'';
   const matchChip=({number,context,kind})=>'<button type="button" class="match-chip" data-match-kind="'+kind+'" data-open-question="'+number+'">'+number+'번'+(context?' · '+context:'')+'</button>';
   const complete=matches.filter(match=>match.kind==='all').length;
   const summaries=[complete&&'전체 검색어 일치 '+complete+'개',matches.length>complete&&'일부 검색어 일치 '+(matches.length-complete)+'개'].filter(Boolean);
   const more=matches.slice(3);
   const matchMarkup=matches.length?'<div class="card-matches"><p class="match-summary" data-match-kind="'+(complete?'all':'partial')+'">'+summaries.join(' · ')+'</p>'+matches.slice(0,3).map(matchChip).join('')+
    (more.length?'<details class="match-more"><summary>일치 문항 '+more.length+'개 더 보기</summary><div>'+more.map(matchChip).join('')+'</div></details>':'')+'</div>':'';
   return '<article class="card" data-id="'+esc(entry.id)+'"><div class="card-top"><span class="pill '+esc(entry.type)+'">'+(bundle?'연도별 기출':names[entry.type])+'</span>'+controls+'</div><div class="card-head-meta"><h3><a class="card-link" href="'+ArchiveReader.recordHash(entry.id)+'">'+ArchiveContent.cardTitle(entry)+'</a></h3><div class="card-path">'+esc(path(entry).join(' · '))+'</div>'+(bundle?'<span class="card-count">문제 '+entry.questions.length+'개</span>':'')+'</div><div class="card-summary">'+
    (excerpt?'<p class="card-excerpt">'+esc(trimText(excerpt,130))+'</p>':'')+
    matchMarkup+'</div>'+
    '<div class="tags">'+tags(entry.tags).slice(0,4).map(tagMarkup).join('')+(entry.images?.length?'<span class="tag">이미지 '+entry.images.length+'</span>':'')+'</div><div class="card-bottom"><span>'+date(entry.updated)+'</span></div></article>';
  }
  function bindTags(container){
   $$(container+' [data-tag]').forEach(button=>button.onclick=()=>{
    tagFilter=button.dataset.tag;
    if(ArchiveReader.isOpen())ArchiveReader.close();
    render();
    $('#search').focus();
   });
  }
  function renderEntries(){
   clearTimeout(searchTimer);
   if(!onEdit){
    const types=new Set(getState().entries.map(entry=>entry.questions?'bundle':entry.type));
    for(const option of $$('#typeFilter option'))option.hidden=!!option.value&&!option.selected&&!types.has(option.value);
   }
   const query=normalize($('#search').value).trim(),type=$('#typeFilter').value,sort=$('#sort').value;
   const words=query?query.split(/\s+/):[];
   const entries=[];
   for(const entry of getState().entries){
    if(filter&&!Object.entries(filter).every(([key,value])=>entry[key]===value))continue;
    if(view==='star'&&!entry.starred)continue;
    if(type&&(type==='bundle'?!entry.questions:entry.questions||entry.type!==type))continue;
    if(tagFilter&&!tags(entry.tags).some(tag=>normalize(tag)===normalize(tagFilter)))continue;
    const matches=[];
    if(words.length){
     const metadata=searchText([entry.title,entry.examYear,entry.tags,...tags(entry.tags).map(tag=>"#"+tag),subject(entry.subject)]);
     const questions=(entry.questions||[]).map(questionText);
     const haystack=[metadata,questionText(entry),...questions].join(' ');
     const all=words.every(word=>haystack.includes(word));
     if(!all&&(!entry.questions||!words.some(word=>haystack.includes(word))))continue;
     const matching=questions.map((value,index)=>({value,index})).filter(({value})=>words.some(word=>value.includes(word)));
     for(const {value,index} of matching){
      const kind=words.every(word=>value.includes(word)||metadata.includes(word))?'all':'partial';
      matches.push({number:index+1,context:snippet(entry.questions[index],words),kind});
     }
     if(!all&&!matches.length)continue;
     matches.sort((a,b)=>Number(b.kind==='all')-Number(a.kind==='all'));
    }
    entries.push({entry,matches});
   }
   entries.sort(({entry:a},{entry:b})=>{
    if(sort==='title')return a.title.localeCompare(b.title,'ko');
    const newest=String(b.updated||'').localeCompare(String(a.updated||''));
    if(sort==='old')return -newest;
    if(sort==='examDesc')return (b.examYear||0)-(a.examYear||0)||newest||a.title.localeCompare(b.title,'ko');
    return newest;
   });
   const scope=filter?path(filter):[];
   const title=scope.length?scope.slice(filter?.subject?2:0).join(' · '):view==='star'?'책갈피':'모든 기록';
   $('#listTitle').innerHTML=esc(title)+' <span>'+entries.length+'</span>';
   $('#crumb').textContent=scope.length?scope.join(' / '):title;
   const chips=[
    ['scope',scope.join(' · ')],['type',type&&$('#typeFilter').selectedOptions?.[0]?.textContent],
    ['tag',tagFilter&&'#'+tagFilter],['search',query&&$('#search').value.trim()],
   ].filter(([,label])=>label);
   const actions={scope:()=>filter=null,type:()=>$('#typeFilter').value='',tag:()=>tagFilter='',search:()=>$('#search').value=''};
   $('#activeFilter').innerHTML=chips.map(([key,label])=>'<button type="button" class="filter-chip" data-clear-filter="'+key+'" aria-label="'+esc(label)+' 해제">'+esc(label)+' <span aria-hidden="true">×</span></button>').join('')+
    (chips.length?'<button type="button" id="clearFilter">전체 해제</button>':'');
   const clearAll=$('#clearFilter');
   if(clearAll)clearAll.onclick=()=>{Object.values(actions).forEach(clear=>clear());render();$('#search').focus();};
   $$('[data-clear-filter]').forEach(button=>button.onclick=()=>{actions[button.dataset.clearFilter]();render();($('#activeFilter button')||$('#search')).focus();});
   $('#entries').innerHTML=entries.length?entries.map(({entry,matches})=>card(entry,matches)).join(''):
    '<div class="empty"><h3>'+(chips.length?'찾는 기록이 없다.':view==='star'?'책갈피에 담은 기록이 없다.':'표시할 기록이 없다.')+'</h3>'+
    (chips.length?'<p>검색어나 필터를 바꿔 다시 찾는다.</p>':'')+(onAdd?'<button type="button" class="primary" id="emptyAdd">＋ 기록 남기기</button>':'')+'</div>';
   if(onAdd&&$('#emptyAdd'))$('#emptyAdd').onclick=onAdd;
   $$('.card').forEach(node=>{
    const link=node.querySelector('.card-link');
    node.onclick=event=>{if(!event.target.closest('a,button,.card-menu,.match-more'))openReader(node.dataset.id,undefined,link);};
    link.onclick=event=>{
     if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button>0)return;
     event.preventDefault();
     openReader(node.dataset.id,undefined,link);
    };
    node.querySelectorAll('[data-open-question]').forEach(button=>button.onclick=()=>openReader(node.dataset.id,Number(button.dataset.openQuestion),link));
   });
   $$('[data-delete-entry]').forEach(button=>button.onclick=()=>onDelete(button.dataset.deleteEntry));
   $$('[data-star]').forEach(button=>button.onclick=()=>onStar(button.dataset.star));
   bindTags('#entries');
  }
  function render(){
   $('#total').textContent=getState().entries.length;
   $$('.nav').forEach(button=>button.classList.toggle('active',button.dataset.view===view&&!filter));
   if(!onEdit){
    const {entries}=getState();
    const star=$('.nav[data-view="star"]');
    if(star&&!entries.some(entry=>entry.starred))star.remove();
   }
   renderTree();
   renderEntries();
  }
  function reset(){
   filter=null;
   view='all';
   tagFilter='';
  }
  function openReader(id,questionNumber,trigger){
   const entry=getState().entries.find(item=>item.id===id);
   const content=$('#readerContent');
   if(!entry){
    content.innerHTML='<section class="reader-missing"><h2 class="reader-title">기록을 찾을 수 없다.</h2><p>기록이 삭제됐거나 주소가 바뀌었을 수 있다.</p><button class="primary" id="closeReader">← 목록으로</button></section>';
   }else{
    const bundle=!!entry.questions;
    const questions=entry.questions||[entry];
    const expanded=solutionsExpanded();
    const label=bundle?'기출 묶음':'기록';
    const questionNav=bundle?'<nav class="question-tabs reader-question-nav" aria-label="문제 번호 바로가기">'+'<div class="reader-nav-status"><button type="button" class="reader-sticky-back">← 목록으로</button><span class="reader-progress">1 / '+questions.length+'</span></div><div class="reader-question-tabs">'+questions.map((_,index)=>'<button type="button" data-jump-question="'+(index+1)+'" aria-controls="readQuestion'+(index+1)+'">'+(index+1)+'번</button>').join('')+'</div></nav><div class="solution-controls"><button type="button" class="secondary" id="expandSolutions">풀이 전체 펼치기</button><button type="button" class="secondary" id="collapseSolutions">풀이 전체 접기</button></div>':'';
    content.innerHTML='<div class="dialog-head"><div class="reader-meta"><span class="pill '+esc(entry.type)+'">'+(bundle?esc(ArchiveContent.examTitle(entry).yearLabel)+' 기출':names[entry.type])+'</span>'+
     (bundle?'<span>문제 '+questions.length+'개</span>':date(entry.updated)?'<span>'+date(entry.updated)+' 수정</span>':'')+
     '</div><button type="button" class="reader-back" id="closeReader">← 목록으로</button></div><h2 class="reader-title">'+esc(entry.title)+'</h2><div class="reader-path">'+esc(path(entry).join(' / '))+'</div>'+questionNav+
     questions.map((question,index)=>'<section class="bundle-question" id="readQuestion'+(index+1)+'"><h3>'+(bundle?(index+1)+'번 문제':'문제 · 개념')+'</h3><div class="prose">'+ArchiveContent.markdown(question.body||'아직 작성한 내용이 없다.')+'</div><div class="reader-images">'+ArchiveImages.gallery(question.images,question.imageWidths,bundle?(index+1)+'번 문제 이미지':undefined)+'</div><details class="question-solution"'+(expanded?' open':'')+'><summary>'+(bundle?'풀이 · 정답':onEdit?'나의 풀이 · 생각':'풀이 · 생각')+'</summary><div class="prose">'+ArchiveContent.markdown(question.solution?.trim()||'아직 작성한 풀이가 없다.')+'</div></details></section>').join('')+
     '<div class="tags">'+tags(entry.tags).map(tagMarkup).join('')+'</div>'+
     (onEdit?'<div class="reader-actions"><button type="button" class="danger" id="deleteEntry">'+label+' 삭제</button><div><button type="button" class="secondary" id="readerStar">'+(entry.starred?'★ 책갈피 해제':'☆ 책갈피')+'</button><button type="button" class="primary" id="editEntry">'+label+' 수정 ↗</button></div></div>':'');
    if(bundle){
     $('.reader-sticky-back').onclick=()=>ArchiveReader.close();
     $('#expandSolutions').onclick=()=>setSolutionsExpanded(true);
     $('#collapseSolutions').onclick=()=>setSolutionsExpanded(false);
    }
    if(onEdit){
     $('#editEntry').onclick=()=>onEdit(id,ArchiveReader.questionNumber());
     $('#deleteEntry').onclick=()=>onDelete(id);
     const star=$('#readerStar');
     star.onclick=async()=>{
      if(await onStar(id)){
       const starred=getState().entries.find(item=>item.id===id)?.starred;
       star.textContent=starred?'★ 책갈피 해제':'☆ 책갈피';
      }
     };
    }
    bindTags('#readerContent');
    ArchivePrint.mount(entry,subject(entry.subject));
   }
   $('#closeReader').onclick=()=>ArchiveReader.close();
   ArchiveReader.open(id,questionNumber,trigger);
  }
  function start(){
   $$('.nav').forEach(button=>button.onclick=()=>{reset();view=button.dataset.view;render();sidebar(false);});
   $('#search').oninput=()=>{
    clearTimeout(searchTimer);
    searchTimer=setTimeout(renderEntries,100);
   };
   $('#typeFilter').onchange=$('#sort').onchange=renderEntries;
   for(const [selector,list] of [['#gridBtn',false],['#listBtn',true]]){
    $(selector).onclick=()=>{
     $('#entries').classList.toggle('list',list);
     $('#gridBtn').classList.toggle('selected',!list);
     $('#listBtn').classList.toggle('selected',list);
    };
   }
   $('#mobileMenu').onclick=()=>sidebar($('#mobileMenu').getAttribute?.('aria-expanded')!=='true');
   if($('#sidebarBackdrop'))$('#sidebarBackdrop').onclick=()=>{sidebar(false);$('#mobileMenu').focus();};
   document.addEventListener('click',event=>{
    $$('.card-menu[open]').forEach(menu=>{if(!menu.contains(event.target))menu.open=false;});
   });
   document.addEventListener('keydown',event=>{
    if(event.key==='Escape'){
     const menu=$('.card-menu[open]');
     if(menu){event.preventDefault();menu.open=false;menu.querySelector('summary').focus();return;}
    }
    if(event.key==='Escape'&&$('#mobileMenu').getAttribute?.('aria-expanded')==='true'){
     sidebar(false);
     $('#mobileMenu').focus();
    }
    if(event.key==='/'&&!event.target.matches('input,textarea,select,[contenteditable]')&&!ArchiveReader.isOpen()&&!$('dialog[open]')){
     event.preventDefault();
     $('#search').focus();
    }
   });
   render();
   ArchiveReader.start(openReader);
  }
  return {
   start,render,openReader,reset,get filter(){return filter;},
   clearScope(){filter=null;},
   moveSubjectScope(id,year,semester){
    if(filter?.subject===id){filter={...filter,year,semester};render();}
   },
  };
 }
 globalThis.ArchiveView={create,subjectTerms,inTerm,names,esc,solutionsExpanded,setSolutionsExpanded};
})();
