import { happyKoreanLessons, happyKoreanWordCount } from './textbook.js';

const WORDS_KEY = 'moa-korean-v1';
const BOOKS_KEY = 'moa-korean-collections-v1';
const SETTINGS_KEY = 'moa-korean-settings-v1';
const textbookWords = happyKoreanLessons.flatMap(group => group.words.map(word => ({ ...word, lessonTitle: group.title })));

const demoWords = [
  { word: '설레다', meaning: '心动；激动，悸动', level: 1, reviews: 2 },
  { word: '다정하다', meaning: '亲切，温柔，多情', level: 0, reviews: 0 },
  { word: '산책', meaning: '散步', level: 2, reviews: 3 }
].map(item => ({ ...item, id: crypto.randomUUID(), pronunciation: item.word, due: localDate(), createdAt: Date.now(), lapses: 0, bookIds: ['default'] }));

let books = loadBooks();
let words = migrateWords(loadWords());
let settings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{"dailyNew":10,"dailyReview":30}');
let route = location.hash.slice(1) || 'home';
let activeBookId = null;
let addTargetBookId = books[0].id;
let addQuery = '';
let filter = 'all';
let currentStudy = 0;
let revealed = false;

const app = document.querySelector('#app');
const navButtons = [...document.querySelectorAll('.bottom-nav button')];

function localDate(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`; }
function addDays(date, count) { const next = new Date(`${date}T12:00:00`); next.setDate(next.getDate()+count); return localDate(next); }
function loadWords() { const saved = localStorage.getItem(WORDS_KEY); return saved ? JSON.parse(saved) : demoWords; }
function loadBooks() { const saved = localStorage.getItem(BOOKS_KEY); return saved ? JSON.parse(saved) : [{ id:'default', name:'我的单词', createdAt:Date.now() }]; }
function migrateWords(items) { const result = items.map(word => ({ ...word, bookIds:word.bookIds?.length ? word.bookIds : ['default'] })); localStorage.setItem(WORDS_KEY,JSON.stringify(result)); return result; }
function saveWords() { localStorage.setItem(WORDS_KEY,JSON.stringify(words)); }
function saveBooks() { localStorage.setItem(BOOKS_KEY,JSON.stringify(books)); }
function getBook(id) { return books.find(book => book.id===id); }
function wordsInBook(id) { return words.filter(word => word.bookIds.includes(id)); }
function dueWords() { return words.filter(word => word.due<=localDate()).sort((a,b)=>a.due.localeCompare(b.due)); }
function masteredWords() { return words.filter(word => word.level>=5); }
function escapeHtml(value='') { const div=document.createElement('div'); div.textContent=value; return div.innerHTML; }
function showToast(message) { const toast=document.querySelector('#toast'); toast.textContent=message; toast.classList.add('show'); setTimeout(()=>toast.classList.remove('show'),1800); }
function speak(text) { speechSynthesis.cancel(); const utterance=new SpeechSynthesisUtterance(text); utterance.lang='ko-KR'; utterance.rate=.82; speechSynthesis.speak(utterance); }
function navigate(next) { route=next; location.hash=next; currentStudy=0; revealed=false; render(); }
function render() { navButtons.forEach(button=>button.classList.toggle('active',button.dataset.route===route)); ({home:renderHome,add:renderAdd,book:renderBooks,progress:renderProgress}[route]||renderHome)(); window.scrollTo({top:0,behavior:'smooth'}); }

function renderHome() {
  const due=dueWords(), current=due[currentStudy];
  app.innerHTML=`<section class="hero"><span class="eyebrow">${new Intl.DateTimeFormat('zh-CN',{month:'long',day:'numeric',weekday:'short'}).format(new Date())}</span><h1>${due.length?'今天，也和韩语见个面吧':'今天的任务完成啦'}</h1><p class="hero-copy">每天一点点，比偶尔学很多更容易记得久。</p></section><div class="streak"><div><small>连续学习</small><strong>${getStreak()} 天</strong><small>${due.length?`还有 ${due.length} 个词等你复习`:'今天很棒，明天见'}</small></div><div class="flame">🔥</div></div>${current?studyCard(current,currentStudy+1,due.length):`<div class="study-card empty"><div class="emoji">🌿</div><h3>今天已经复习完了</h3><p>可以从教材中添加新单词。</p><button class="primary" id="emptyAdd">添加单词</button></div>`}<div class="mini-grid"><div class="mini-card"><strong>${words.length}</strong><span>学习中的单词</span></div><div class="mini-card"><strong>${books.length}</strong><span>我的词本</span></div></div>`;
  document.querySelectorAll('[data-speak]').forEach(button=>button.onclick=()=>speak(button.dataset.speak));
  document.querySelector('#reveal')?.addEventListener('click',()=>{revealed=true;renderHome();});
  document.querySelectorAll('[data-rating]').forEach(button=>button.onclick=()=>rateWord(current.id,button.dataset.rating));
  document.querySelector('#emptyAdd')?.addEventListener('click',()=>navigate('add'));
}
function studyCard(word,index,total) { return `<article class="study-card"><div><span class="count">今日复习 ${index} / ${total}</span><h3>${escapeHtml(word.word)}</h3><span class="pronunciation">${escapeHtml(word.pronunciation||word.word)}</span></div>${revealed?`<div class="answer"><div class="meaning">${escapeHtml(word.meaning)}</div><div class="ratings"><button class="rating again" data-rating="again">忘记了<small>今天</small></button><button class="rating hard" data-rating="hard">有点难<small>1天</small></button><button class="rating good" data-rating="good">记得<small>${nextInterval(word,'good')}天</small></button><button class="rating easy" data-rating="easy">很熟<small>${nextInterval(word,'easy')}天</small></button></div></div>`:`<div class="card-bottom"><button class="speaker" data-speak="${escapeHtml(word.word)}">♬</button><button class="primary" id="reveal">显示答案</button></div>`}</article>`; }
function nextInterval(word,rating) { const table=[1,2,4,7,15,30,60,120], base=table[Math.min(word.level||0,table.length-1)]; return rating==='easy'?Math.max(2,Math.round(base*1.8)):base; }
function rateWord(id,rating) { const word=words.find(item=>item.id===id), days=rating==='again'?0:rating==='hard'?1:nextInterval(word,rating); word.level=rating==='again'?Math.max(0,word.level-1):word.level+(rating==='easy'?2:1); word.due=days?addDays(localDate(),days):localDate(); word.reviews=(word.reviews||0)+1; if(rating==='again')word.lapses=(word.lapses||0)+1; word.lastReviewed=localDate(); saveWords(); revealed=false; currentStudy=rating==='again'?currentStudy+1:Math.min(currentStudy,Math.max(0,dueWords().length-1)); showToast(rating==='again'?'稍后再复习一次':`下次复习：${word.due}`); renderHome(); }

function renderAdd() {
  app.innerHTML=`<div class="section-head"><div><span class="eyebrow">ADD WORDS</span><h1>添加单词</h1><p>选择词本，再从教材中搜索。</p></div></div><div class="target-book-card"><label class="field"><span>加入哪个词本</span><select id="targetBook">${bookOptions(addTargetBookId)}</select></label><button class="secondary" id="newBookFromAdd">＋ 新建词本</button></div><div class="search add-search"><input id="addSearch" placeholder="搜索韩语或中文，例如：학생 / 学生" value="${escapeHtml(addQuery)}" autofocus></div><div class="search-hint">搜索《快乐韩国语 1》的 ${happyKoreanWordCount} 个词</div><div id="addResults" class="add-results"></div><details class="manual-entry"><summary>教材里没有？手动添加</summary><form class="form-card" id="manualForm"><label class="field"><span>韩语单词 *</span><input name="word" lang="ko" required></label><label class="field"><span>中文释义 *</span><textarea name="meaning" required></textarea></label><button class="primary" type="submit" style="width:100%">添加到所选词本</button></form></details>`;
  const search=document.querySelector('#addSearch'), target=document.querySelector('#targetBook');
  search.oninput=()=>{addQuery=search.value;renderAddResults();}; target.onchange=()=>{addTargetBookId=target.value;renderAddResults();};
  document.querySelector('#newBookFromAdd').onclick=()=>createBook('add'); document.querySelector('#manualForm').onsubmit=addManualWord; renderAddResults();
}
function bookOptions(selected) { return books.map(book=>`<option value="${book.id}" ${book.id===selected?'selected':''}>${escapeHtml(book.name)}（${wordsInBook(book.id).length}）</option>`).join(''); }
function renderAddResults() {
  const container=document.querySelector('#addResults'), query=addQuery.trim().toLowerCase();
  if(!query){container.innerHTML=`<div class="add-empty"><span>⌕</span><b>输入单词开始搜索</b><p>可以搜索韩语或中文释义</p></div>`;return;}
  const matches=textbookWords.filter(item=>`${item.word} ${item.meaning}`.toLowerCase().includes(query)).slice(0,80);
  container.innerHTML=matches.length?matches.map(addResultRow).join(''):`<div class="add-empty"><span>🌱</span><b>教材中没有找到</b><p>可以在下方手动添加</p></div>`;
  container.querySelectorAll('[data-add-result]').forEach(button=>button.onclick=()=>addTextbookWord(button.dataset.addResult)); container.querySelectorAll('[data-speak]').forEach(button=>button.onclick=()=>speak(button.dataset.speak));
}
function findMatchingWord(item) { return words.find(word=>word.textbookId===item.id||(!word.textbookId&&word.word===item.word&&word.meaning===item.meaning)); }
function addResultRow(item) { const existing=findMatchingWord(item), added=existing?.bookIds.includes(addTargetBookId); return `<div class="add-result-row"><button class="mini-speaker" data-speak="${escapeHtml(item.word)}">♬</button><div><strong>${escapeHtml(item.word)}</strong><span>${escapeHtml(item.meaning)} · ${escapeHtml(item.lessonTitle)}</span></div><button class="result-add ${added?'added':''}" data-add-result="${item.id}" ${added?'disabled':''}>${added?'✓':'加入'}</button></div>`; }
function addTextbookWord(id) { const item=textbookWords.find(word=>word.id===id); if(!item)return; const existing=findMatchingWord(item); if(existing){if(existing.bookIds.includes(addTargetBookId))return;existing.bookIds.push(addTargetBookId);}else words.unshift({id:crypto.randomUUID(),textbookId:item.id,source:'快乐韩国语1',lesson:item.lessonTitle,word:item.word,pronunciation:item.word,meaning:item.meaning,bookIds:[addTargetBookId],level:0,due:localDate(),createdAt:Date.now(),reviews:0,lapses:0}); saveWords();showToast(`已加入「${getBook(addTargetBookId).name}」`);renderAddResults(); }
function addManualWord(event) { event.preventDefault(); const data=Object.fromEntries(new FormData(event.currentTarget)), text=data.word.trim(), meaning=data.meaning.trim(), existing=words.find(word=>word.word===text&&word.meaning===meaning); if(existing?.bookIds.includes(addTargetBookId))return showToast('这个词已经在所选词本里'); if(existing)existing.bookIds.push(addTargetBookId);else words.unshift({id:crypto.randomUUID(),word:text,pronunciation:text,meaning,bookIds:[addTargetBookId],level:0,due:localDate(),createdAt:Date.now(),reviews:0,lapses:0});saveWords();event.currentTarget.reset();showToast(`已加入「${getBook(addTargetBookId).name}」`); }

function createBook(destination='book') { const name=prompt('给新词本起一个名字'); if(!name?.trim())return; if(books.some(book=>book.name===name.trim()))return showToast('已经有同名词本了'); const book={id:crypto.randomUUID(),name:name.trim(),createdAt:Date.now()};books.push(book);saveBooks();if(destination==='add'){addTargetBookId=book.id;renderAdd();}else{activeBookId=book.id;renderBooks();}showToast('词本已创建'); }
function renderBooks() { activeBookId&&getBook(activeBookId)?renderActiveBook():renderBookShelf(); }
function renderBookShelf() { app.innerHTML=`<div class="section-head"><div><span class="eyebrow">MY BOOKS</span><h1>我的词本</h1><p>${books.length} 本词本 · ${words.length} 个不同单词</p></div><button class="secondary" id="createBook">＋ 新建</button></div><div class="book-shelf">${books.map(bookCard).join('')}</div>`; document.querySelector('#createBook').onclick=()=>createBook(); document.querySelectorAll('[data-open-book]').forEach(button=>button.onclick=()=>{activeBookId=button.dataset.openBook;renderBooks();}); document.querySelectorAll('[data-add-to-book]').forEach(button=>button.onclick=event=>{event.stopPropagation();addTargetBookId=button.dataset.addToBook;navigate('add');}); }
function bookCard(book) { const items=wordsInBook(book.id),due=items.filter(word=>word.due<=localDate()).length,preview=items.slice(0,4).map(word=>word.word).join(' · ')||'还没有单词'; return `<article class="collection-card"><button class="collection-main" data-open-book="${book.id}"><span class="book-icon">${escapeHtml(book.name.slice(0,1))}</span><span><b>${escapeHtml(book.name)}</b><small>${items.length} 个词 · ${due} 个待复习</small><em>${escapeHtml(preview)}</em></span><i>›</i></button><button class="collection-add" data-add-to-book="${book.id}">＋ 添加单词</button></article>`; }
function renderActiveBook() { const book=getBook(activeBookId); app.innerHTML=`<button class="back-button" id="backBooks">‹ 全部词本</button><div class="section-head"><div><span class="eyebrow">WORD BOOK</span><h1>${escapeHtml(book.name)}</h1><p>${wordsInBook(book.id).length} 个单词</p></div><button class="secondary" id="addCurrent">＋ 添加</button></div><div class="chip-row"><button class="chip ${filter==='all'?'active':''}" data-filter="all">全部</button><button class="chip ${filter==='due'?'active':''}" data-filter="due">待复习</button><button class="chip ${filter==='new'?'active':''}" data-filter="new">未学习</button><button class="chip ${filter==='mastered'?'active':''}" data-filter="mastered">已掌握</button></div><div class="search"><input id="searchWords" placeholder="搜索这个词本"></div><div class="word-list" id="wordList"></div>`; document.querySelector('#backBooks').onclick=()=>{activeBookId=null;renderBooks();};document.querySelector('#addCurrent').onclick=()=>{addTargetBookId=book.id;navigate('add');};document.querySelectorAll('[data-filter]').forEach(button=>button.onclick=()=>{filter=button.dataset.filter;renderActiveBook();});document.querySelector('#searchWords').oninput=renderWordList;renderWordList(); }
function renderWordList() { const query=(document.querySelector('#searchWords')?.value||'').toLowerCase(); const filtered=wordsInBook(activeBookId).filter(word=>{const hit=`${word.word} ${word.meaning}`.toLowerCase().includes(query);if(filter==='due')return hit&&word.due<=localDate();if(filter==='new')return hit&&!word.reviews;if(filter==='mastered')return hit&&word.level>=5;return hit;});const list=document.querySelector('#wordList');list.innerHTML=filtered.length?filtered.map(word=>`<article class="word-row"><div><h3>${escapeHtml(word.word)}</h3><p>${escapeHtml(word.meaning)}</p><div class="meta">${word.reviews?`已复习 ${word.reviews} 次 · 下次 ${word.due}`:'新词 · 等待第一次学习'}</div></div><div class="row-actions"><button data-speak="${escapeHtml(word.word)}">♬</button><button data-remove="${word.id}">×</button></div></article>`).join(''):`<div class="empty"><div class="emoji">📖</div><h3>这个词本还是空的</h3><p>点击右上角添加单词。</p></div>`;list.querySelectorAll('[data-speak]').forEach(button=>button.onclick=()=>speak(button.dataset.speak));list.querySelectorAll('[data-remove]').forEach(button=>button.onclick=()=>{if(!confirm('确定从这个词本移除该单词吗？'))return;const word=words.find(item=>item.id===button.dataset.remove);word.bookIds=word.bookIds.filter(id=>id!==activeBookId);if(!word.bookIds.length)words=words.filter(item=>item.id!==word.id);saveWords();renderWordList();}); }

function renderProgress() { const reviews=words.reduce((sum,word)=>sum+(word.reviews||0),0),mastery=words.length?Math.round(masteredWords().length/words.length*100):0;app.innerHTML=`<div class="section-head"><div><span class="eyebrow">PROGRESS</span><h1>慢慢积累，也很了不起</h1><p>记录每一次和单词的重逢。</p></div></div><div class="progress-ring" style="--p:${mastery}"><div><strong>${mastery}%</strong><span class="muted">掌握进度</span></div></div><div class="stats-list"><div class="stat-row"><span>词本数量</span><strong>${books.length}</strong></div><div class="stat-row"><span>不同单词</span><strong>${words.length}</strong></div><div class="stat-row"><span>累计复习</span><strong>${reviews} 次</strong></div><div class="stat-row"><span>已掌握</span><strong>${masteredWords().length} 个</strong></div></div>`; }
function getStreak(){const dates=new Set(words.map(word=>word.lastReviewed).filter(Boolean));if(!dates.size)return 0;let count=0,cursor=localDate();if(!dates.has(cursor))cursor=addDays(cursor,-1);while(dates.has(cursor)){count++;cursor=addDays(cursor,-1);}return count;}
function openSettings(){const layer=document.createElement('div');layer.className='modal-backdrop';layer.innerHTML=`<section class="modal"><div class="modal-head"><div><span class="eyebrow">SETTINGS</span><h2>学习设置</h2></div><button id="closeModal">×</button></div><label class="field"><span>每日新词上限</span><input id="dailyNew" type="number" min="1" max="100" value="${settings.dailyNew}"></label><label class="field"><span>每日复习上限</span><input id="dailyReview" type="number" min="1" max="300" value="${settings.dailyReview}"></label><button class="primary" id="saveSettings" style="width:100%">保存设置</button></section>`;document.body.appendChild(layer);layer.onclick=event=>{if(event.target===layer)layer.remove();};layer.querySelector('#closeModal').onclick=()=>layer.remove();layer.querySelector('#saveSettings').onclick=()=>{settings={dailyNew:+layer.querySelector('#dailyNew').value,dailyReview:+layer.querySelector('#dailyReview').value};localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings));layer.remove();showToast('设置已保存');};}

document.querySelectorAll('[data-route]').forEach(button=>button.onclick=()=>navigate(button.dataset.route));
document.querySelector('#settingsButton').onclick=openSettings;
window.addEventListener('hashchange',()=>{route=location.hash.slice(1)||'home';render();});
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js'));
render();
