'use strict';
const $ = s => document.querySelector(s);
const icon = name => `<svg class="ico" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateKey = (date=new Date()) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
const dayBefore = key => {const d=new Date(key+'T12:00:00');d.setDate(d.getDate()-1);return dateKey(d);};
const KEY = 'mana-progress-v1';
const INVITE_RE = /^[A-HJ-NP-Z2-9]{8}$/;
const normalizeInvite = value => String(value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const formatInvite = code => code ? `${code.slice(0,4)}-${code.slice(4)}` : '';
const newSecret = () => Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
const freshState = () => ({studentId:crypto.randomUUID(),syncSecret:newSecret(),name:'Peregrino',leaderCode:'',leaderName:'',theme:'light',goal:1,xp:0,completed:[],history:{},mistakes:[],correct:0,answered:0,devotionals:{},translation:'NVI'});
let state=freshState(), storageOK=true;
try {const s=JSON.parse(localStorage.getItem(KEY));if(s&&Array.isArray(s.completed)&&s.history&&typeof s.history==='object')state={...state,...s,studentId:typeof s.studentId==='string'&&s.studentId?s.studentId:state.studentId,syncSecret:typeof s.syncSecret==='string'&&/^[0-9a-f]{64}$/.test(s.syncSecret)?s.syncSecret:state.syncSecret,leaderCode:typeof s.leaderCode==='string'&&INVITE_RE.test(s.leaderCode)?s.leaderCode:'',leaderName:typeof s.leaderName==='string'?s.leaderName.slice(0,60):'',leader:undefined,theme:s.theme==='dark'?'dark':'light',completed:s.completed.filter(id=>LESSONS.some(l=>l.id===id)),goal:[1,2,3].includes(s.goal)?s.goal:1,mistakes:Array.isArray(s.mistakes)?s.mistakes.filter(m=>LESSONS.some(l=>l.id===m.id&&l.questions[m.index])):[],devotionals:(s.devotionals&&typeof s.devotionals==='object'&&!Array.isArray(s.devotionals))?s.devotionals:{},translation:typeof s.translation==='string'?s.translation:'NVI'};}catch(e){storageOK=false;}
function applyTheme(){if(document.documentElement?.setAttribute)document.documentElement.setAttribute('data-theme',state.theme==='dark'?'dark':'light');}
applyTheme();
// Envia o resumo do progresso ao líder vinculado pelo código de convite.
// O segredo prova que esta linha pertence a este navegador; sem ele, ninguém sobrescreve o progresso de outro aluno.
async function syncDiscipleship(retried=false){
 if(!state.leaderCode)return 'skipped';
 try{
  const r=await fetch('/api/discipleship/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({studentId:state.studentId,studentSecret:state.syncSecret,studentName:state.name.slice(0,40),inviteCode:state.leaderCode,xp:state.xp,streak:streak(),completedLessons:state.completed.length,devotionalsDone:Object.keys(state.devotionals||{}).length})});
  if(r.ok){const d=await r.json();if(d.leaderName&&d.leaderName!==state.leaderName){state.leaderName=d.leaderName;persist();}return 'linked';}
  if(r.status===403&&!retried){state.studentId=crypto.randomUUID();state.syncSecret=newSecret();persist();return syncDiscipleship(true);}
  if(r.status===429)return 'limited';
  if(r.status===400){const d=await r.json().catch(()=>({}));if(d.error==='invalid_invite')return 'invalid';}
  return 'error';
 }catch{return 'error';}
}
const SYNC_MESSAGES={linked:()=>`Pronto! ${state.leaderName||'Seu líder'} agora acompanha sua jornada.`,invalid:()=>'Esse código não foi encontrado. Confira com seu líder.',limited:()=>'Muitas tentativas. Tente novamente mais tarde.',error:()=>'Não foi possível falar com o servidor agora. Tentaremos de novo na próxima lição.'};
let activeUnit=0, currentPage='jornada', session=null, toastTimer, devotionalBookId=null, devotionalTestament='ALL', devotionalQuery='';
const unlocked = i => i===0 || state.completed.includes(LESSONS[i-1].id);
const nextLesson = () => LESSONS.find(l=>!state.completed.includes(l.id));
activeUnit=(nextLesson()||LESSONS[LESSONS.length-1]).unit;
function persist(){try{localStorage.setItem(KEY,JSON.stringify(state));storageOK=true;}catch(e){storageOK=false;toast('Não foi possível salvar. Seu progresso ficará apenas nesta sessão.');}}
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),4500);}
function streak(){let key=state.history[dateKey()]?dateKey():dayBefore(dateKey()),total=0;while(state.history[key]){total++;key=dayBefore(key);}return total;}
function bestStreak(){let best=0;for(const key of Object.keys(state.history)){let n=0,d=key;while(state.history[d]){n++;d=dayBefore(d);}best=Math.max(best,n);}return best;}
function activity(xp){const today=dateKey();state.history[today]=(state.history[today]||0)+1;state.xp+=xp;persist();}
function warning(){return storageOK?'':'<div class="storage-warning">O armazenamento está indisponível. O progresso será mantido apenas enquanto esta página estiver aberta.</div>';}
function updateChrome(){
 $('#top-xp').textContent=state.xp;$('#top-streak').textContent=streak();$('#profile-name').textContent=state.name;
 const initial=(state.name||'P').trim().charAt(0).toUpperCase();$('#avatar').textContent=initial;
 $('#review-dot').hidden=!state.mistakes.length;
 document.querySelectorAll('[data-nav]').forEach(a=>{a.classList.toggle('active',a.dataset.nav===currentPage);if(a.dataset.nav===currentPage)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
 renderRight();
}
function renderRight(){
 const today=dateKey(),count=state.history[today]||0,percent=Math.min(100,count/state.goal*100),d=new Date(),day=d.getDay();d.setDate(d.getDate()-((day+6)%7));
 const week=Array.from({length:7},(_,i)=>{const key=dateKey(d);const html=`<div class="weekday ${key===today?'today':''} ${state.history[key]?'done':''}" title="${key}${state.history[key]?' · Estudo concluído':''}"><span>${['S','T','Q','Q','S','S','D'][i]}</span><span class="day-dot">${state.history[key]?icon('check'):'·'}</span></div>`;d.setDate(d.getDate()+1);return html;}).join('');
 $('#rightbar').innerHTML=`<section class="side-card"><div class="side-card-title"><h3>Seu propósito de hoje</h3><button class="text-link" data-settings>Editar</button></div><div class="goal-row"><span class="goal-icon">${icon('spark')}</span><div><strong>${count>=state.goal?'Meta alcançada!':'Um passo por dia'}</strong><p>${state.goal} ${state.goal===1?'lição para cultivar':'lições para cultivar'} o hábito</p></div></div><div class="progress" role="progressbar" aria-label="Meta diária" aria-valuenow="${Math.min(count,state.goal)}" aria-valuemin="0" aria-valuemax="${state.goal}"><div class="progress-fill" style="width:${percent}%"></div></div><div class="goal-bottom"><span>${Math.min(count,state.goal)} de ${state.goal} ${state.goal===1?'lição':'lições'}</span><span>${Math.round(percent)}%</span></div></section>
 <section class="side-card streak-card"><div class="streak-head"><span class="streak-illustration">${icon('fire')}</span><div><div class="streak-number">${streak()} <small>${streak()===1?'dia de constância':'dias de constância'}</small></div><p>${streak()?'Sua jornada está florescendo.':'Todo hábito começa com um dia.'}</p></div></div><div class="week" aria-label="Estudos nesta semana">${week}</div><p class="streak-foot">${count?'Um passo dado. Um pouco mais perto.':'Hoje é um bom dia para começar.'}</p></section>
 <section class="side-card verse-card"><span class="eyebrow">PARA LEVAR COM VOCÊ</span><div class="verse-mark" aria-hidden="true">“</div><blockquote>A tua palavra ilumina meus passos e clareia o meu caminho.</blockquote><div class="verse-ref">Salmo 119:105</div><p class="verse-note">Paráfrase para reflexão</p></section><div class="bottom-tip">${icon('leaf')}<p>Não é sobre a pressa de terminar.<br>É sobre o que fica pelo caminho.</p></div>`;
}
function renderJourney(){
 const next=nextLesson(),unit=UNITS[activeUnit],lessons=LESSONS.filter(l=>l.unit===activeUnit),done=lessons.filter(l=>state.completed.includes(l.id)).length;
 $('#main').innerHTML=`<div class="fade-in"><div class="page-intro"><h1>${state.completed.length?'Bom ter você por aqui':'Uma nova jornada começa'} <span class="wave">${icon('sun')}</span></h1><p>Um pouco da Palavra, um novo olhar para o seu dia.</p></div>
 <section class="welcome-banner"><div class="banner-copy"><span class="eyebrow">RAÍZES NA PALAVRA. FRUTOS NA VIDA.</span><h2>Pequenos passos.<br>Grandes descobertas.</h2><p>Conheça a Bíblia e cultive um hábito que transforma de dentro para fora.</p><div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:15px"><span class="banner-pill" style="margin-top:0">${icon('clock')} Cerca de 3 minutos por lição</span><button class="btn secondary" style="min-height:32px;padding:6px 12px;font-size:11px" data-daily>${icon('spark')} Desafio do dia</button></div></div><img class="banner-lamb" src="lamb.svg" alt="Uma ovelhinha lendo um livro em um jardim"></section>
 <div class="section-heading"><h2>Sua trilha de descobertas</h2><span class="sub">${state.completed.length} de ${LESSONS.length} lições</span></div><div class="trail-tabs" role="tablist" aria-label="Unidades">${UNITS.map((u,i)=>`<button class="trail-tab ${i===activeUnit?'active':''}" role="tab" aria-selected="${i===activeUnit}" data-unit="${i}">${String(i+1).padStart(2,'0')} · ${u.short}</button>`).join('')}</div>
 <section aria-label="${unit.title}"><div class="unit-header"><span class="unit-emblem">${icon(unit.icon)}</span><div><span class="eyebrow">UNIDADE ${String(activeUnit+1).padStart(2,'0')}</span><h3>${unit.title}</h3><p>${unit.subtitle}</p></div><span class="unit-counter">${done} / 3</span></div><div class="path"><div class="path-line" aria-hidden="true"></div>${lessons.map(l=>{const i=LESSONS.indexOf(l),complete=state.completed.includes(l.id),locked=!unlocked(i),current=next?.id===l.id;return `<div class="lesson-stop ${current?'current':''}"><button class="node ${complete?'completed':locked?'locked':''}" data-lesson="${l.id}" aria-label="${esc(l.title)}${locked?' — bloqueada':complete?' — concluída, revisar':' — começar'}" ${locked?'aria-disabled="true"':''}>${icon(complete?'check':locked?'lock':l.icon)}</button>${current?'<span class="node-label">COMECE AQUI</span>':''}<span class="lesson-name">${l.title}</span></div>`;}).join('')}<span class="path-decoration" aria-hidden="true">${icon('leaf')}</span><div class="path-end">${icon(done===3?'check':'spark')} ${done===3?'Unidade concluída. Cada descoberta deixa raízes.':'Cada descoberta é uma semente. Vamos plantar?'}</div></div></section>${warning()}</div>`;
}
function renderLibrary(filter=''){
 const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const query=normalize(filter);
 const items=UNITS.map((u,i)=>{const found=LESSONS.filter(l=>l.unit===i&&normalize(l.title+' '+l.ref+' '+l.theme+' '+l.reading).includes(query));return found.length?`<section class="library-unit"><h2>${u.title}<small>UNIDADE ${i+1}</small></h2><div class="library-list">${found.map(l=>`<button class="library-item" data-reading="${l.id}"><span class="library-icon">${icon(l.icon)}</span><span><h3>${l.title}</h3><p>${l.ref} · ${l.theme}</p></span>${icon('chevron')}</button>`).join('')}</div></section>`:'';}).join('');
 if($('#library-results')){$('#library-results').innerHTML=items||'<p class="muted small">Nenhuma leitura encontrada. Tente “Gênesis”, “Jesus” ou “cuidado”.</p>';return;}
 $('#main').innerHTML=`<div class="fade-in"><div class="page-intro"><span class="eyebrow muted">UM LUGAR PARA VOLTAR</span><h1 style="margin-top:10px">Biblioteca de descobertas</h1><p>Leia, relembre e encontre um pouco de inspiração.</p></div><div class="search-wrap"><input id="library-search" type="search" placeholder="Buscar por história, tema ou referência…" aria-label="Buscar leituras bíblicas"></div><div id="library-results">${items}</div><p class="muted small">Os textos são resumos originais para estudo. As referências ajudam você a ler a passagem completa na tradução bíblica de sua preferência.</p></div>`;
 $('#library-search').addEventListener('input',e=>renderLibrary(e.target.value));
}
function renderReview(){
 const n=state.mistakes.length;
 $('#main').innerHTML=`<div class="fade-in"><div class="page-intro"><span class="eyebrow muted">APRENDER TAMBÉM É REVISITAR</span><h1 style="margin-top:10px">O que fica cria raízes.</h1><p>Volte às suas descobertas e pratique no seu ritmo.</p></div><div class="review-grid"><div class="metric"><strong>${state.completed.length}</strong><span>lições concluídas</span></div><div class="metric"><strong>${n}</strong><span>${n===1?'questão para revisar':'questões para revisar'}</span></div></div>${n?`<div class="intro-card">${icon('repeat')}<div><h3>Uma nova chance de descobrir</h3><p>Revise até 5 questões em que teve dificuldade. Uma resposta de cada vez.</p></div></div><button class="btn primary wide" data-review>Começar revisão · +10 XP ${icon('arrow')}</button>`:state.completed.length?`<div class="empty-state">${icon('check')}<h2>Tudo em dia por aqui!</h2><p>Você já reviu as questões pendentes. Pode revisitar uma lição para fortalecer o que aprendeu.</p><button class="btn secondary" data-repeat>Revisar uma lição ${icon('repeat')}</button></div>`:`<div class="empty-state">${icon('leaf')}<h2>Primeiro, plante uma semente.</h2><p>Conclua sua primeira lição. Depois, você encontrará aqui as questões que merecem um novo olhar.</p><a href="#jornada" class="btn primary">Ir para minha jornada ${icon('arrow')}</a></div>`}<p class="muted small" style="margin-top:25px">Errar faz parte. A revisão guarda as perguntas em que você teve dificuldade, mesmo após corrigi-las na lição.</p></div>`;
}
function getDevotionalStats(){
 const devs=state.devotionals||{};
 const books=typeof BIBLE_BOOKS!=='undefined'?BIBLE_BOOKS:[];
 let completedBooks=0, startedBooks=0;
 for(const b of books){
  let done=0;
  for(let c=1;c<=b.chapters;c++){if(devs[`${b.id}:${c}`])done++;}
  if(done>0)startedBooks++;
  if(done>=b.chapters)completedBooks++;
 }
 return {completedBooks,startedBooks,totalChaptersDone:Object.keys(devs).length,totalBooks:books.length||66};
}
function getAchievements(){
 const totalLessons=LESSONS.length;
 const completedUnits=UNITS.filter((_,u)=>LESSONS.filter(l=>l.unit===u).every(l=>state.completed.includes(l.id))).length;
 const dev=getDevotionalStats();
 return [
  ['leaf','A primeira semente','Conclua sua primeira lição.',state.completed.length>=1,`${Math.min(state.completed.length,1)} / 1 lição`],
  ['book','Raízes crescendo','Conclua 3 lições da jornada.',state.completed.length>=3,`${Math.min(state.completed.length,3)} / 3 lições`],
  ['spark','Luz no caminho','Acumule 100 pontos de experiência.',state.xp>=100,`${Math.min(state.xp,100)} / 100 XP`],
  ['fire','Um hábito floresce','Estude por 7 dias consecutivos.',bestStreak()>=7,`${Math.min(bestStreak(),7)} / 7 dias`],
  ['heart','Trilha completa','Conclua todas as lições da trilha.',state.completed.length>=totalLessons,`${state.completed.length} / ${totalLessons} lições`],
  ['cup','Colheita de descobertas','Acumule 300 pontos de experiência.',state.xp>=300,`${Math.min(state.xp,300)} / 300 XP`],
  ['spark','Mestre da Palavra','Acumule 600 pontos de experiência.',state.xp>=600,`${Math.min(state.xp,600)} / 600 XP`],
  ['book','Unidades concluídas','Complete todas as unidades disponíveis.',completedUnits>=UNITS.length,`${completedUnits} / ${UNITS.length} unidades`],
  ['book','Livro concluído','Conclua todos os capítulos de um livro no Devocional.',dev.completedBooks>=1,`${Math.min(dev.completedBooks,1)} / 1 livro`],
  ['cup','Toda a Escritura (Prime)','Faça devocionais em todos os 66 livros da Bíblia.',dev.startedBooks>=dev.totalBooks,`${dev.startedBooks} / ${dev.totalBooks} livros`]
 ];
}
function renderAchievements(){
 const badges=getAchievements();
 $('#main').innerHTML=`<div class="fade-in"><div class="page-intro"><span class="eyebrow muted">CELEBRE O CAMINHO</span><h1 style="margin-top:10px">Cada passo tem seu valor.</h1><p>Pequenos marcos de uma jornada que é só sua.</p></div><div class="achievement-grid">${badges.map(([ic,title,desc,earned,progress])=>`<section class="badge-card ${earned?'earned':''}"><div class="badge-medal">${icon(ic)}</div><h3>${title}</h3><p>${desc}</p><span class="badge-status">${earned?'✓ CONQUISTADO':progress}</span></section>`).join('')}</div>${warning()}</div>`;
}
function renderDevotional(){
 const books=typeof BIBLE_BOOKS!=='undefined'?BIBLE_BOOKS:[];
 const translations=typeof TRANSLATIONS!=='undefined'?TRANSLATIONS:[{id:'NVI',name:'Nova Versão Internacional'}];
 const devs=state.devotionals||{};
 if(devotionalBookId){
  const book=books.find(b=>b.id===devotionalBookId);
  if(!book){devotionalBookId=null;return renderDevotional();}
  const chapters=Array.from({length:book.chapters},(_,i)=>i+1);
  const doneCount=chapters.filter(c=>devs[`${book.id}:${c}`]).length;
  $('#main').innerHTML=`<div class="fade-in"><div class="page-intro"><button class="text-link" data-dev-back>← Voltar aos 66 livros</button><h1 style="margin-top:10px">${esc(book.name)}</h1><p>${doneCount} de ${book.chapters} ${book.chapters===1?"capítulo concluído":"capítulos concluídos"} · Tradução ${esc(state.translation)}</p></div><div class="chapter-grid">${chapters.map(c=>{const done=Boolean(devs[`${book.id}:${c}`]);return `<button class="chapter-btn ${done?'done':''}" data-chapter="${book.id}:${c}">${c}</button>`;}).join('')}</div>${warning()}</div>`;
  return;
 }
 function renderBooks() {
  const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const query = normalize(devotionalQuery);
  const matches = books.filter(book =>
   (devotionalTestament === 'ALL' || book.testament === devotionalTestament) && normalize(book.name).includes(query)
  );
  $('.book-grid').innerHTML = matches.map(book => {
   let done = 0;
   for (let chapter = 1; chapter <= book.chapters; chapter++) {
    if (devs[book.id + ":" + chapter]) done++;
   }
   const testament = book.testament === 'AT' ? 'Antigo Testamento' : 'Novo Testamento';
   return `<button class="library-item" data-book="${book.id}">
    <span class="library-icon">${icon("book")}</span>
    <span><h3>${esc(book.name)}</h3><p>${testament} · ${done}/${book.chapters} caps.</p></span>
    ${icon("chevron")}</button>`;
  }).join('') || '<p class="muted small">Nenhum livro encontrado.</p>';
 }
 const stats=getDevotionalStats();
 $('#main').innerHTML=`<div class="fade-in"><div class="page-intro"><span class="eyebrow muted">DEVOCIONAL POR CAPÍTULO</span><h1 style="margin-top:10px">Escolha um livro da Bíblia</h1><p>${stats.totalChaptersDone} ${stats.totalChaptersDone===1?"capítulo lido":"capítulos lidos"} · ${stats.startedBooks} de ${stats.totalBooks} livros iniciados.</p></div><div class="devotional-controls"><select id="dev-translation" aria-label="Tradução bíblica">${translations.map(t=>`<option value="${esc(t.id)}" ${state.translation===t.id?'selected':''}>${esc(t.id)} — ${esc(t.name)}</option>`).join('')}</select><div class="trail-tabs" style="margin:0">${[['ALL','Todos (66)'],['AT','Antigo (39)'],['NT','Novo (27)']].map(([id,label])=>`<button class="trail-tab ${devotionalTestament===id?'active':''}" data-testament="${id}">${label}</button>`).join('')}</div></div><div class="search-wrap"><input id="dev-search" type="search" value="${esc(devotionalQuery)}" placeholder="Buscar livro (ex.: Salmos, João, Atos)…" aria-label="Buscar livro da Bíblia"></div><div class="book-grid"></div>${warning()}</div>`;
 $('#dev-translation').addEventListener('change',e=>{state.translation=e.target.value;persist();toast(`Tradução alterada para ${state.translation}.`);});
 renderBooks();
 $('#dev-search').addEventListener('input', event => {
  devotionalQuery = event.target.value;
  renderBooks();
 });
}
function openChapterDevotional(bookId,chapter){
 const books=typeof BIBLE_BOOKS!=='undefined'?BIBLE_BOOKS:[];
 const book=books.find(b=>b.id===bookId);if(!book)return;
 const key=`${bookId}:${chapter}`;
 const existing=state.devotionals[key]||{};
 session={mode:'devotional',bookId,chapter};
 $('#lesson-content').innerHTML=`${topLesson(existing.date?100:50,'DEVOCIONAL')}<div class="lesson-body"><span class="eyebrow">${esc(book.name.toUpperCase())} · CAPÍTULO ${chapter} · ${esc(state.translation)}</span><h2 id="lesson-title">${esc(book.name)} ${chapter}</h2><p class="reading">Leia ${esc(book.name)} ${chapter} na sua Bíblia (${esc(state.translation)}) com calma. Depois, registre abaixo o que Deus falou com você neste capítulo.</p><label class="comment-label" for="dev-note">Sua reflexão ou anotação</label><textarea id="dev-note" class="devotional-note" rows="4" maxlength="1000" placeholder="O que mais chamou sua atenção hoje? Qual aplicação prática você leva?">${esc(existing.note||'')}</textarea></div><div class="lesson-footer"><span class="muted">${existing.date?`Concluído em ${existing.date}`:'Cada capítulo cultiva raízes.'}</span><button class="btn primary" data-save-dev="${key}">${existing.date?'Atualizar anotação':'Concluir devocional · +15 XP'} ${icon('check')}</button></div>`;
 $('#lesson-dialog').showModal();
}
function render(){updateChrome();({jornada:renderJourney,devocional:renderDevotional,biblioteca:renderLibrary,revisao:renderReview,conquistas:renderAchievements}[currentPage])();}
function navigate(){const page=location.hash.slice(1);currentPage=['jornada','devocional','biblioteca','revisao','conquistas'].includes(page)?page:'jornada';$('#main').innerHTML='';render();}
function settings(){$('#name').value=state.name;$('#goal').value=state.goal;if($('#leader'))$('#leader').value=formatInvite(state.leaderCode);if($('#leader-status'))$('#leader-status').textContent=state.leaderCode?(state.leaderName?`Acompanhado por ${state.leaderName}.`:'Código salvo. A conexão será confirmada no próximo envio.'):'Peça o código de convite ao seu líder.';if($('#theme'))$('#theme').value=state.theme||'light';$('#settings-storage').textContent=storageOK?'':'O navegador está impedindo o salvamento permanente.';$('#settings-dialog').showModal();}
function shuffle(arr){const out=[...arr];for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
function openLesson(id,readingOnly=false){
 const lesson=LESSONS.find(l=>l.id===id);if(!lesson)return;const index=LESSONS.indexOf(lesson);
 if(!readingOnly&&!unlocked(index)){toast('Conclua a lição anterior para abrir este próximo passo.');return;}
 session={sessionId:crypto.randomUUID(),startedAt:Date.now(),lesson,readingOnly,mode:'lesson',stage:'reading',queue:lesson.questions.map((question,index)=>({question,id,index})),position:0,...emptyAnswer(),checked:false,firstCorrect:0,attempted:new Set(),repeat:state.completed.includes(id),saved:false};
 drawSession();$('#lesson-dialog').showModal();
}
function startReview(){if(!state.mistakes.length)return;const queue=shuffle(state.mistakes).slice(0,5).map(m=>({question:LESSONS.find(l=>l.id===m.id).questions[m.index],id:m.id,index:m.index}));session={sessionId:crypto.randomUUID(),startedAt:Date.now(),lesson:LESSONS.find(l=>l.id===queue[0].id),mode:'review',stage:'question',queue,position:0,...emptyAnswer(),checked:false,firstCorrect:0,attempted:new Set(),saved:false};drawSession();$('#lesson-dialog').showModal();}
function startDailyChallenge(){const pool=LESSONS.flatMap(l=>l.questions.map((question,index)=>({question,id:l.id,index})));const queue=shuffle(pool).slice(0,4);session={sessionId:crypto.randomUUID(),startedAt:Date.now(),lesson:LESSONS.find(l=>l.id===queue[0].id),mode:'review',stage:'question',queue,position:0,...emptyAnswer(),checked:false,firstCorrect:0,attempted:new Set(),saved:false};drawSession();$('#lesson-dialog').showModal();}
const QUESTION_LABELS={choice:'ESCOLHA UMA RESPOSTA',complete:'COMPLETE A FRASE',truth:'VERDADEIRO OU FALSO',match:'LIGUE OS PARES',order:'ORGANIZE'};
const QUESTION_HINTS={match:'Toque em um item e depois no par dele.',order:'Toque em uma etapa para removê-la.'};
// Cada resposta começa vazia. Em "match", pairs guarda o lado direito escolhido para cada item da esquerda.
const emptyAnswer=()=>({selected:null,wordOrder:[],pairs:{},leftPick:null});
function answerReady(question,s){
 if(question.type==='order')return s.wordOrder.length===question.words.length;
 if(question.type==='match')return Object.keys(s.pairs).length===question.pairs.length;
 return s.selected!==null;
}
function answerRight(question,s){
 if(question.type==='order')return s.wordOrder.every((value,index)=>value===index);
 if(question.type==='match')return question.pairs.every((pair,index)=>s.pairs[index]===index);
 return s.selected===question.answer;
}
function questionBank(question){
 if(question.type==='order')return shuffle(question.words.map((word,i)=>({word,i})));
 if(question.type==='match')return shuffle(question.pairs.map((pair,i)=>i));
 return [];
}
function optionsHTML(question,s){
 return `<div class="choices">${question.options.map((option,i)=>`<button class="choice ${s.selected===i?'selected':''} ${s.checked&&i===question.answer?'correct':''} ${s.checked&&!s.isCorrect&&s.selected===i?'wrong':''}" data-choice="${i}" aria-pressed="${s.selected===i}" ${s.checked?'disabled':''}><span class="choice-key">${i+1}</span>${option}</button>`).join('')}</div>`;
}
function completeHTML(question,s){
 const filled=s.selected===null?'<span class="blank" aria-label="espaço para completar"></span>':`<span class="blank filled">${question.options[s.selected]}</span>`;
 return `<p class="verse-gap">${question.text.replace('___',filled)}</p>${optionsHTML(question,s)}`;
}
// Letras, porque números se confundiriam com itens como "3º dia".
const PAIR_MARKS='ABCDEF';
function matchHTML(question,s){
 const leftOf=right=>Object.keys(s.pairs).find(left=>s.pairs[left]===right);
 const item=(side,index,left,text)=>{
  const paired=left!==undefined,mark=s.checked?(s.pairs[left]===Number(left)?'correct':'wrong'):paired||side==='left'&&s.leftPick===index?'selected':'';
  return `<button class="choice match-item ${mark}" data-match-${side}="${index}" aria-pressed="${mark==='selected'}" ${s.checked?'disabled':''}><span class="choice-key">${paired?PAIR_MARKS[left]:''}</span><span>${text}${paired?`<span class="sr-only">, par ${PAIR_MARKS[left]}</span>`:''}</span></button>`;
 };
 return `<div class="match-board"><div class="match-column">${question.pairs.map((pair,i)=>item('left',i,s.pairs[i]===undefined?undefined:i,pair[0])).join('')}</div><div class="match-column">${s.bank.map(i=>item('right',i,leftOf(i),question.pairs[i][1])).join('')}</div></div>`;
}
function orderHTML(question,s){
 return `<div class="word-answer" aria-label="Sua sequência">${s.wordOrder.length?s.wordOrder.map((i,index)=>`<button class="word-chip" data-remove-word="${index}" ${s.checked?'disabled':''} aria-label="Remover ${question.words[i]}">${question.words[i]}</button>`).join(''):'<span class="word-placeholder">Toque nas etapas, na ordem em que aconteceram.</span>'}</div><div class="word-bank">${s.bank.map(({word,i})=>`<button class="word-chip" data-word="${i}" ${s.wordOrder.includes(i)||s.checked?'disabled':''}>${word}</button>`).join('')}</div>`;
}
const QUESTION_VIEWS={choice:optionsHTML,truth:optionsHTML,complete:completeHTML,match:matchHTML,order:orderHTML};
function pickMatch(side,index){
 const s=session;if(!s||s.checked)return;
 if(side==='left'){if(s.pairs[index]!==undefined)delete s.pairs[index];s.leftPick=s.leftPick===index?null:index;}
 else{
  const owner=Object.keys(s.pairs).find(left=>s.pairs[left]===index);
  if(owner!==undefined)delete s.pairs[owner];
  if(s.leftPick===null){if(owner===undefined)toast('Primeiro toque em um item da esquerda.');}
  else{s.pairs[s.leftPick]=index;s.leftPick=null;}
 }
 drawSession();
 const ready=answerReady(s.queue[s.position].question,s),side2=s.leftPick===null?'left':'right';
 (ready?$('[data-answer]'):$(`[data-match-${side2}]:not(.selected)`))?.focus({preventScroll:true});
}
function topLesson(progress,label){return `<div class="lesson-top"><button class="icon-button" data-close-lesson aria-label="Sair da lição">${icon('close')}</button><div class="progress" role="progressbar" aria-label="Progresso da lição" aria-valuenow="${Math.round(progress)}" aria-valuemin="0" aria-valuemax="100"><div class="progress-fill" style="width:${progress}%"></div></div><span>${label}</span></div>`;}
function feedbackForm(){
 return `<section class="quiz-feedback" aria-labelledby="feedback-title"><div class="feedback-heading"><span class="eyebrow">SUA OPINIÃO CULTIVA O MANÁ</span><h3 id="feedback-title">Como foi esse quiz para você?</h3><p>Leva só um instante e ajuda a melhorar as próximas descobertas.</p></div><form id="quiz-feedback-form"><fieldset><legend>A dificuldade estava…</legend><div class="difficulty-options">${[['very_easy','Muito fácil','☁'],['easy','Fácil','♧'],['balanced','Na medida','✧'],['hard','Difícil','△'],['very_hard','Muito difícil','◇']].map(([value,label,mark])=>`<label class="feedback-option"><input type="radio" name="difficulty" value="${value}" required><span><b aria-hidden="true">${mark}</b>${label}</span></label>`).join('')}</div></fieldset><fieldset><legend>Esse quiz foi útil para você? <small>(opcional)</small></legend><div class="helpful-options">${[['yes','Sim'],['partly','Em parte'],['no','Não']].map(([value,label])=>`<label class="feedback-option"><input type="radio" name="helpful" value="${value}"><span>${label}</span></label>`).join('')}</div></fieldset><label class="comment-label" for="feedback-comment">O que podemos melhorar? <small>(opcional)</small></label><textarea id="feedback-comment" name="comment" maxlength="1000" rows="3" placeholder="Alguma pergunta confusa, um problema ao usar ou uma ideia?"></textarea><label class="feedback-honeypot" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label><p class="feedback-privacy">Não pedimos nome ou e-mail. Evite dados pessoais no comentário.</p><div class="feedback-actions"><button class="btn primary" type="submit">Enviar opinião ${icon('arrow')}</button><button class="text-link" type="button" data-skip-feedback>Agora não</button></div><p class="feedback-status" role="status" aria-live="polite"></p></form></section>`;
}
async function sendFeedback(form){
 const s=session;if(!s||s.stage!=='result'||s.feedbackSending||s.feedbackSent)return;
 if(!form.reportValidity())return;
 const data=new FormData(form),button=form.querySelector('[type="submit"]'),status=form.querySelector('.feedback-status');
 const payload={sessionId:s.sessionId,lessonId:s.mode==='review'?'revisao':s.lesson.id,mode:s.mode==='review'?'review':s.repeat?'repeat':'lesson',difficulty:data.get('difficulty'),helpful:data.get('helpful')||null,comment:data.get('comment')||'',website:data.get('website')||'',score:s.firstCorrect,total:s.queue.length,durationSeconds:Math.min(7200,Math.max(0,Math.round((Date.now()-s.startedAt)/1000)))};
 s.feedbackSending=true;button.disabled=true;button.textContent='Enviando…';status.textContent='';
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
 try{
 const response=await fetch('/api/feedback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:controller.signal});
 if(!response.ok){if(response.status===429)throw new Error('limit');throw new Error('network');}
 const result=await response.json();if(result.saved!==true)throw new Error('network');
 s.feedbackSent=true;
 form.innerHTML=`<div class="feedback-thanks" role="status">${icon('check')}<div><strong>Opinião recebida. Obrigado!</strong><p>Seu olhar ajuda o Maná a crescer e a acolher melhor cada pessoa.</p></div></div>`;
 }catch(error){status.textContent=error.message==='limit'?'Recebemos muitas respostas desta conexão hoje. Tente novamente mais tarde.':'Não conseguimos enviar agora. Sua resposta continua aqui; tente novamente.';button.disabled=false;button.textContent='Tentar enviar novamente';}
 finally{clearTimeout(timeout);s.feedbackSending=false;}
}
document.addEventListener('submit',event=>{if(event.target.id==='quiz-feedback-form'){event.preventDefault();sendFeedback(event.target);}});
document.addEventListener('click',event=>{if(event.target.closest('[data-skip-feedback]')){const section=event.target.closest('.quiz-feedback');section.innerHTML='<p class="feedback-skipped">Tudo bem. Você pode deixar sua opinião ao concluir outro quiz.</p>';}});
function drawSession(){
 const s=session,l=s.lesson,c=$('#lesson-content');
 if(s.stage==='reading'){
 const complete=state.completed.includes(l.id),locked=!unlocked(LESSONS.indexOf(l));
 c.innerHTML=`${topLesson(0,s.readingOnly?'LEITURA':'LEITURA · 1 MIN')}<div class="lesson-body"><span class="eyebrow">${esc(UNITS[l.unit].title)} · ${esc(l.theme)}</span><h2 id="lesson-title">${l.title}</h2>${[].concat(l.reading).map(text=>`<p class="reading">${text}</p>`).join('')}<span class="reference-tag">${icon('book')}${l.ref}</span><p class="reading-note">Resumo original para estudo. Leia também a passagem completa na sua Bíblia.</p>${s.readingOnly?`<div class="answer-note"><strong>Para refletir</strong>${l.reflection}</div>`:''}</div><div class="lesson-footer"><span class="muted">${s.readingOnly?(locked?'Os exercícios abrem seguindo a ordem da trilha.':'Um novo olhar começa com uma leitura.'):complete?'Uma nova leitura. Raízes mais profundas.':`${l.questions.length} exercícios · até ${10+l.questions.length*10} XP`}</span><button class="btn primary" ${s.readingOnly&&locked?'data-close-lesson':'data-begin'}>${s.readingOnly&&locked?'Concluir leitura':complete?'Revisar · +10 XP':'Vamos descobrir'} ${icon('arrow')}</button></div>`;
 }else if(s.stage==='question'){
 const item=s.queue[s.position],question=item.question,lesson=LESSONS.find(l=>l.id===item.id),progress=(s.position+1)/s.queue.length*100;
 if(!s.bank)s.bank=questionBank(question);
 c.innerHTML=`${topLesson(progress,`${s.position+1} / ${s.queue.length}`)}<div class="lesson-body"><span class="eyebrow">${s.mode==='review'?'REVISÃO':lesson.theme} · ${QUESTION_LABELS[question.type]}</span><h2 id="lesson-title">${question.prompt}</h2>${QUESTION_VIEWS[question.type](question,s)}${s.checked?`<div class="answer-note ${s.isCorrect?'':'wrong'}" role="status"><strong>${s.isCorrect?'Uma descoberta a mais!':'Vamos olhar de novo.'}</strong>${question.explain}${!s.isCorrect&&question.type==='order'?`<br>Ordem: ${question.words.join(' → ')}.`:''}<br><small>${lesson.ref}</small></div>`:''}</div><div class="lesson-footer"><span class="muted">${s.checked?s.isCorrect?'Cada descoberta faz diferença.':'Você pode tentar novamente.':QUESTION_HINTS[question.type]||'Leia com calma. Você está no seu ritmo.'}</span><button class="btn primary" data-answer ${!s.checked&&!answerReady(question,s)?'disabled':''}>${s.checked?s.isCorrect?'Continuar':'Tentar de novo':'Verificar'} ${icon(s.checked?'arrow':'check')}</button></div>`;
 }else if(s.stage==='result'){
 c.innerHTML=`${topLesson(100,'CONCLUÍDO')}<div class="lesson-body result"><img src="lamb.svg" class="result-illustration" alt="Ovelhinha celebrando sua descoberta"><h2 id="lesson-title">${s.mode==='review'?'Raízes mais fortes!':'Um passo que floresce!'}</h2><p>${s.mode==='review'?'Você deu um novo olhar às suas descobertas. Continue cultivando esse hábito.':l.reflection}</p>${s.mode==='lesson'&&l.insight?`<div class="insight"><strong>Um olhar a mais</strong>${l.insight}</div>`:''}<div class="result-stats"><div class="result-stat"><small>EXPERIÊNCIA</small><strong>+${s.earned} XP</strong></div><div class="result-stat"><small>DE PRIMEIRA</small><strong>${s.firstCorrect}/${s.queue.length}</strong></div></div><div class="celebration">${state.history[dateKey()]>=state.goal?'✧ Meta diária alcançada. Um cuidado com você.':'✧ Mais uma semente plantada na sua jornada.'}</div>${feedbackForm()}${warning()}</div><div class="lesson-footer"><span class="muted">${streak()} ${streak()===1?'dia':'dias'} de constância. Continue cultivando.</span><button class="btn primary" data-finish>Voltar à jornada ${icon('arrow')}</button></div>`;
 }
 const focus=c.querySelector(s.stage==='question'?'.choice:not(:disabled),.word-chip:not(:disabled),[data-answer]':'.btn');if(focus)focus.focus({preventScroll:true});
}
function checkAnswer(){
 const s=session,item=s.queue[s.position],question=item.question;
 if(s.checked){s.checked=false;if(s.isCorrect){s.position++;Object.assign(s,emptyAnswer(),{bank:null});if(s.position>=s.queue.length){finishSession();return;}}
  // Ao tentar de novo, os pares certos continuam ligados.
  else Object.assign(s,emptyAnswer(),{pairs:Object.fromEntries(Object.entries(s.pairs).filter(([left,right])=>Number(left)===right))});
  drawSession();return;}
 if(!answerReady(question,s))return;
 s.isCorrect=answerRight(question,s);
 if(!s.attempted.has(s.position)){s.attempted.add(s.position);state.answered++;if(s.isCorrect){s.firstCorrect++;state.correct++;}}
 const match=m=>m.id===item.id&&m.index===item.index;
 if(!s.isCorrect&&!state.mistakes.some(match))state.mistakes.push({id:item.id,index:item.index});
 // A resposta errada permanece disponível para revisão futura após a lição.
 if(s.isCorrect&&s.mode==='review')state.mistakes=state.mistakes.filter(m=>!match(m));
 persist();s.checked=true;drawSession();
}
function finishSession(){
 const s=session;if(!s.saved){s.earned=s.mode==='review'||s.repeat?10:10+s.firstCorrect*10;if(s.mode==='lesson'&&!state.completed.includes(s.lesson.id))state.completed.push(s.lesson.id);activity(s.earned);syncDiscipleship();s.saved=true;}
 s.stage='result';render();drawSession();
}
function closeLesson(){const incomplete=session?.stage==='question';$('#lesson-dialog').close();session=null;if(incomplete)toast('Você pode recomeçar esta lição quando quiser.');render();}
function finishAndReturn(){$('#lesson-dialog').close();session=null;activeUnit=(nextLesson()||LESSONS[LESSONS.length-1]).unit;if(location.hash!=='#jornada')location.hash='jornada';else{currentPage='jornada';render();}$('#main').focus({preventScroll:true});}
document.addEventListener('click',e=>{
 const button=e.target.closest('button');if(!button)return;
 if(button.hasAttribute('data-settings')||['profile-button','top-profile'].includes(button.id)){settings();return;}
 if(button.dataset.unit!==undefined){activeUnit=Number(button.dataset.unit);renderJourney();return;}
 if(button.dataset.lesson){openLesson(button.dataset.lesson);return;}
 if(button.dataset.reading){openLesson(button.dataset.reading,true);return;}
 if(button.hasAttribute('data-review')){startReview();return;}
 if(button.hasAttribute('data-daily')){startDailyChallenge();return;}
 if(button.dataset.testament){devotionalTestament=button.dataset.testament;renderDevotional();return;}
 if(button.dataset.book){devotionalBookId=button.dataset.book;renderDevotional();return;}
 if(button.hasAttribute('data-dev-back')){devotionalBookId=null;renderDevotional();return;}
 if(button.dataset.chapter){const [bId,ch]=button.dataset.chapter.split(':');openChapterDevotional(bId,Number(ch));return;}
 if(button.dataset.saveDev){
  const key=button.dataset.saveDev;
  const note=($('#dev-note')?.value||'').trim();
  const isNew=!state.devotionals[key];
  state.devotionals[key]={note,translation:state.translation,date:dateKey()};
  if(isNew)activity(15);else persist();
  syncDiscipleship();
  $('#lesson-dialog').close();session=null;render();
  toast(isNew?'Devocional concluído! +15 XP':'Anotação atualizada!');
  return;
 }
 if(button.hasAttribute('data-repeat')){openLesson(state.completed[state.completed.length-1]);return;}
 if(button.hasAttribute('data-close-lesson')){closeLesson();return;}
 if(button.hasAttribute('data-begin')){if(!session)return;session.stage='question';session.readingOnly=false;drawSession();return;}
 if(button.dataset.choice!==undefined){session.selected=Number(button.dataset.choice);drawSession();return;}
 if(button.dataset.matchLeft!==undefined){pickMatch('left',Number(button.dataset.matchLeft));return;}
 if(button.dataset.matchRight!==undefined){pickMatch('right',Number(button.dataset.matchRight));return;}
 if(button.dataset.word!==undefined){session.wordOrder.push(Number(button.dataset.word));drawSession();return;}
 if(button.dataset.removeWord!==undefined){session.wordOrder.splice(Number(button.dataset.removeWord),1);drawSession();return;}
 if(button.hasAttribute('data-answer')){checkAnswer();return;}
 if(button.hasAttribute('data-finish'))finishAndReturn();
});
$('#settings-form').addEventListener('submit',e=>{e.preventDefault();state.name=$('#name').value.trim()||'Peregrino';state.goal=Number($('#goal').value);const code=normalizeInvite($('#leader')?.value);const badCode=Boolean(code)&&!INVITE_RE.test(code);const newCode=!badCode&&code!==state.leaderCode;const previous={leaderCode:state.leaderCode,leaderName:state.leaderName};if(!badCode){state.leaderCode=code;if(newCode)state.leaderName='';}state.theme=$('#theme')?.value==='dark'?'dark':'light';applyTheme();persist();$('#settings-dialog').close();render();if(badCode)toast('O código do líder tem 8 letras e números, como ABCD-2345.');else if(newCode&&code){toast('Conectando ao seu líder…');syncDiscipleship().then(r=>{if(r==='invalid'){Object.assign(state,previous);persist();}toast(SYNC_MESSAGES[r]());});}else{syncDiscipleship();toast(storageOK?'Preferências salvas. Vamos no seu ritmo.':'Preferências atualizadas para esta sessão.');}});
$('#settings-close').addEventListener('click',()=>$('#settings-dialog').close());
$('#lesson-dialog').addEventListener('cancel',e=>{e.preventDefault();closeLesson();});
$('#lesson-dialog').addEventListener('close',()=>{session=null;});
window.addEventListener('hashchange',navigate);
// Atualiza os indicadores quando o usuário volta ao aplicativo em outro dia.
window.addEventListener('focus',()=>{if(!session)render();});
navigate();
