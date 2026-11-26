const STORAGE_KEY = 'moa-korean-v1';
const SETTINGS_KEY = 'moa-korean-settings-v1';

const demoWords = [
  { id: crypto.randomUUID(), word: '설레다', pronunciation: '설레다', pos: '动词', meaning: '心动；激动，悸动', example: '새로운 여행을 생각하면 마음이 설렌다.', exampleZh: '想到新的旅行，心里就很期待。', level: 1, due: today(), createdAt: Date.now() - 86400000 * 3, reviews: 2, lapses: 0 },
  { id: crypto.randomUUID(), word: '다정하다', pronunciation: '다정하다', pos: '形容词', meaning: '亲切，温柔，多情', example: '그는 누구에게나 다정하게 말한다.', exampleZh: '他对任何人说话都很亲切。', level: 0, due: today(), createdAt: Date.now() - 86400000, reviews: 0, lapses: 0 },
  { id: crypto.randomUUID(), word: '산책', pronunciation: '산책', pos: '名词', meaning: '散步', example: '저녁을 먹고 공원에서 산책했어요.', exampleZh: '吃过晚饭后在公园散步了。', level: 2, due: addDays(today(), 2), createdAt: Date.now() - 86400000 * 6, reviews: 3, lapses: 1 },
];

let words = loadWords();
let settings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{"dailyNew":10,"dailyReview":30}');
let route = location.hash.slice(1) || 'home';
let currentStudy = 0;
let revealed = false;
let filter = 'all';

const app = document.querySelector('#app');
const navButtons = [...document.querySelectorAll('.bottom-nav button')];

function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
function today() { return formatLocalDate(new Date()); }
function addDays(date, n) { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + n); return formatLocalDate(d); }
function loadWords() { const saved = localStorage.getItem(STORAGE_KEY); return saved ? JSON.parse(saved) : demoWords; }
function saveWords() { localStorage.setItem(STORAGE_KEY, JSON.stringify(words)); }
function dueWords() { return words.filter(w => w.due <= today()).sort((a,b) => a.due.localeCompare(b.due)); }
function masteredWords() { return words.filter(w => w.level >= 5); }
function escapeHtml(text = '') { const div = document.createElement('div'); div.textContent = text; return div.innerHTML; }
function showToast(message) { const toast = document.querySelector('#toast'); toast.textContent = message; toast.classList.add('show'); setTimeout(() => toast.classList.remove('show'), 1800); }
function speak(text) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = .82; speechSynthesis.speak(u); }

function navigate(next) {
  route = next;
  location.hash = next;
  currentStudy = 0;
  revealed = false;
  render();
}

function render() {
  navButtons.forEach(b => b.classList.toggle('active', b.dataset.route === route));
  const views = { home: renderHome, add: renderAdd, book: renderBook, progress: renderProgress };
  (views[route] || views.home)();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderHome() {
  const due = dueWords();
  const current = due[currentStudy];
  app.innerHTML = `
    <section class="hero">
      <span class="eyebrow">${new Intl.DateTimeFormat('zh-CN',{month:'long',day:'numeric',weekday:'short'}).format(new Date())}</span>
      <h1>${due.length ? '今天，也和韩语见个面吧' : '今天的任务完成啦'}</h1>
      <p class="hero-copy">每天一点点，比偶尔学很多更容易记得久。</p>
    </section>
    <div class="streak"><div><small>连续学习</small><strong>${getStreak()} 天</strong><small>${due.length ? `还有 ${due.length} 个词等你复习` : '今天很棒，明天见'}</small></div><div class="flame">🔥</div></div>
    ${current ? studyCard(current, currentStudy + 1, due.length) : emptyStudy()}
    <div class="mini-grid">
      <div class="mini-card"><strong>${words.length}</strong><span>词本总词数</span></div>
      <div class="mini-card"><strong>${masteredWords().length}</strong><span>已熟练掌握</span></div>
    </div>`;

  document.querySelectorAll('[data-speak]').forEach(b => b.onclick = () => speak(b.dataset.speak));
  const revealBtn = document.querySelector('#reveal');
  if (revealBtn) revealBtn.onclick = () => { revealed = true; renderHome(); };
  document.querySelectorAll('[data-rating]').forEach(b => b.onclick = () => rateWord(current.id, b.dataset.rating));
  const addBtn = document.querySelector('#emptyAdd');
  if (addBtn) addBtn.onclick = () => navigate('add');
}

function studyCard(word, index, total) {
  return `<article class="study-card">
    <div><span class="count">今日复习 ${index} / ${total}</span><h3>${escapeHtml(word.word)}</h3><span class="pronunciation">${word.pos || '韩语'} · ${escapeHtml(word.pronunciation || word.word)}</span></div>
    ${revealed ? `<div class="answer"><div class="meaning">${escapeHtml(word.meaning)}</div>${word.example ? `<div class="example"><b>${escapeHtml(word.example)}</b><br>${escapeHtml(word.exampleZh || '')}</div>` : ''}<div class="ratings"><button class="rating again" data-rating="again">忘记了<small>今天</small></button><button class="rating hard" data-rating="hard">有点难<small>1天</small></button><button class="rating good" data-rating="good">记得<small>${nextInterval(word,'good')}天</small></button><button class="rating easy" data-rating="easy">很熟<small>${nextInterval(word,'easy')}天</small></button></div></div>` : `<div class="card-bottom"><button class="speaker" data-speak="${escapeHtml(word.word)}" aria-label="朗读">♬</button><button class="primary" id="reveal">显示答案</button></div>`}
  </article>`;
}

function emptyStudy() { return `<div class="study-card empty"><div class="emoji">🌿</div><h3>今天已经复习完了</h3><p>可以添加新单词，或者去词本看看。</p><button class="primary" id="emptyAdd">添加单词</button></div>`; }
function nextInterval(word, rating) { const table = [1,2,4,7,15,30,60,120]; const base = table[Math.min(word.level || 0, table.length - 1)]; return rating === 'easy' ? Math.max(2, Math.round(base * 1.8)) : base; }
function rateWord(id, rating) {
  const word = words.find(w => w.id === id);
  const days = rating === 'again' ? 0 : rating === 'hard' ? 1 : nextInterval(word, rating);
  word.level = rating === 'again' ? Math.max(0, word.level - 1) : word.level + (rating === 'easy' ? 2 : 1);
  word.due = days === 0 ? today() : addDays(today(), days);
  word.reviews = (word.reviews || 0) + 1;
  if (rating === 'again') word.lapses = (word.lapses || 0) + 1;
  word.lastReviewed = today();
  saveWords();
  revealed = false;
  if (rating === 'again') currentStudy += 1; else currentStudy = Math.min(currentStudy, Math.max(0, dueWords().length - 1));
  showToast(rating === 'again' ? '没关系，稍后再见一次' : `下次复习：${word.due}`);
  renderHome();
}

function renderAdd() {
  app.innerHTML = `<div class="section-head"><div><span class="eyebrow">NEW WORD</span><h1>收进你的词本</h1><p>输入韩语，自动查询后仍可手动修改。</p></div></div>
    <div class="lookup-row"><label class="field"><span>韩语单词</span><input id="wordInput" lang="ko" placeholder="例如：설레다" autocomplete="off"></label><button class="secondary" id="lookup">联网查询</button></div>
    <div class="lookup-note">查询不到也没关系，你可以完全手动录入。</div>
    <form class="form-card" id="wordForm">
      <label class="field"><span>读音</span><input name="pronunciation" placeholder="例如：설레다"></label>
      <label class="field"><span>词性</span><input name="pos" placeholder="例如：动词"></label>
      <label class="field"><span>中文释义 *</span><textarea name="meaning" required placeholder="这个词是什么意思？"></textarea></label>
      <label class="field"><span>韩语例句</span><textarea name="example" lang="ko" placeholder="写一句让你有印象的话"></textarea></label>
      <label class="field"><span>例句翻译</span><textarea name="exampleZh" placeholder="例句的中文翻译"></textarea></label>
      <button class="primary" type="submit" style="width:100%">保存到词本</button>
    </form>`;
  document.querySelector('#lookup').onclick = lookupWord;
  document.querySelector('#wordForm').onsubmit = addWord;
}

const localDictionary = {
  '설레다': { pronunciation:'설레다', pos:'动词', meaning:'心动；激动，悸动', example:'새로운 여행을 생각하면 마음이 설렌다.', exampleZh:'想到新的旅行，心里就很期待。' },
  '행복': { pronunciation:'행복', pos:'名词', meaning:'幸福，幸运', example:'작은 일상에서 행복을 찾았어요.', exampleZh:'从小小的日常中找到了幸福。' },
  '사랑하다': { pronunciation:'사랑하다', pos:'动词', meaning:'爱，热爱', example:'나는 우리 가족을 사랑해요.', exampleZh:'我爱我的家人。' },
  '고맙다': { pronunciation:'고ː맙따', pos:'形容词', meaning:'感谢，感激', example:'도와줘서 정말 고마워요.', exampleZh:'真的谢谢你帮助我。' },
};

async function lookupWord() {
  const word = document.querySelector('#wordInput').value.trim();
  if (!word) return showToast('先输入一个韩语单词');
  const button = document.querySelector('#lookup');
  button.disabled = true; button.textContent = '查询中…';
  let result;
  try {
    const res = await fetch(`/api/lookup?q=${encodeURIComponent(word)}`);
    if (res.ok) result = await res.json();
  } catch (_) {}
  result ||= localDictionary[word];
  button.disabled = false; button.textContent = '联网查询';
  if (!result) return showToast('暂未查到，请手动填写或配置 API Key');
  const form = document.querySelector('#wordForm');
  for (const key of ['pronunciation','pos','meaning','example','exampleZh']) if (result[key]) form.elements[key].value = result[key];
  showToast(result.source ? '已从韩国语基础词典补全' : '已用内置示例补全');
}

function addWord(event) {
  event.preventDefault();
  const word = document.querySelector('#wordInput').value.trim();
  if (!word) return showToast('请输入韩语单词');
  if (words.some(w => w.word === word)) return showToast('这个词已经在词本里了');
  const data = Object.fromEntries(new FormData(event.currentTarget));
  words.unshift({ id: crypto.randomUUID(), word, ...data, level: 0, due: today(), createdAt: Date.now(), reviews: 0, lapses: 0 });
  saveWords();
  showToast('已加入词本，今天就会遇见它');
  setTimeout(() => navigate('book'), 450);
}

function renderBook() {
  const query = '';
  app.innerHTML = `<div class="section-head"><div><span class="eyebrow">MY WORDS</span><h1>我的词本</h1><p>${words.length} 个自己遇见的词</p></div><button class="secondary" id="goAdd">＋ 添加</button></div>
    <div class="chip-row"><button class="chip ${filter==='all'?'active':''}" data-filter="all">全部</button><button class="chip ${filter==='due'?'active':''}" data-filter="due">待复习</button><button class="chip ${filter==='new'?'active':''}" data-filter="new">未学习</button><button class="chip ${filter==='mastered'?'active':''}" data-filter="mastered">已掌握</button></div>
    <div class="search"><input id="searchWords" placeholder="搜索单词或释义" value="${query}"></div><div class="word-list" id="wordList"></div>`;
  document.querySelector('#goAdd').onclick = () => navigate('add');
  document.querySelectorAll('[data-filter]').forEach(b => b.onclick = () => { filter = b.dataset.filter; renderBook(); });
  document.querySelector('#searchWords').oninput = renderWordList;
  renderWordList();
}

function renderWordList() {
  const query = (document.querySelector('#searchWords')?.value || '').toLowerCase();
  const filtered = words.filter(w => {
    const hit = `${w.word} ${w.meaning}`.toLowerCase().includes(query);
    if (filter === 'due') return hit && w.due <= today();
    if (filter === 'new') return hit && !w.reviews;
    if (filter === 'mastered') return hit && w.level >= 5;
    return hit;
  });
  const list = document.querySelector('#wordList');
  list.innerHTML = filtered.length ? filtered.map(w => `<article class="word-row"><div><h3>${escapeHtml(w.word)}</h3><p>${escapeHtml(w.meaning)}</p><div class="meta">${w.reviews ? `已复习 ${w.reviews} 次 · 下次 ${w.due}` : '新词 · 等待第一次学习'}</div></div><div class="row-actions"><button data-speak="${escapeHtml(w.word)}" aria-label="朗读">♬</button><button data-delete="${w.id}" aria-label="删除">×</button></div></article>`).join('') : `<div class="empty"><div class="emoji">📖</div><h3>这里还没有单词</h3><p>换个筛选条件，或者添加一个新词。</p></div>`;
  list.querySelectorAll('[data-speak]').forEach(b => b.onclick = () => speak(b.dataset.speak));
  list.querySelectorAll('[data-delete]').forEach(b => b.onclick = () => { if (confirm('确定从词本删除这个词吗？')) { words = words.filter(w => w.id !== b.dataset.delete); saveWords(); renderBook(); } });
}

function renderProgress() {
  const totalReviews = words.reduce((n,w) => n + (w.reviews || 0), 0);
  const mastery = words.length ? Math.round(masteredWords().length / words.length * 100) : 0;
  app.innerHTML = `<div class="section-head"><div><span class="eyebrow">PROGRESS</span><h1>慢慢积累，也很了不起</h1><p>记录每一次和单词的重逢。</p></div></div>
    <div class="progress-ring" style="--p:${mastery}"><div><strong>${mastery}%</strong><span class="muted">掌握进度</span></div></div>
    <div class="stats-list"><div class="stat-row"><span>词本总数</span><strong>${words.length}</strong></div><div class="stat-row"><span>累计复习</span><strong>${totalReviews} 次</strong></div><div class="stat-row"><span>已掌握</span><strong>${masteredWords().length} 个</strong></div><div class="stat-row"><span>今日待复习</span><strong>${dueWords().length} 个</strong></div></div>`;
}

function getStreak() {
  const dates = new Set(words.map(w => w.lastReviewed).filter(Boolean));
  if (!dates.size) return 0;
  let streak = 0; let cursor = today();
  if (!dates.has(cursor)) cursor = addDays(cursor, -1);
  while (dates.has(cursor)) { streak++; cursor = addDays(cursor, -1); }
  return streak;
}

function openSettings() {
  const layer = document.createElement('div');
  layer.className = 'modal-backdrop';
  layer.innerHTML = `<section class="modal"><div class="modal-head"><div><span class="eyebrow">SETTINGS</span><h2>学习设置</h2></div><button id="closeModal">×</button></div>
    <label class="field"><span>每日新词上限</span><input id="dailyNew" type="number" min="1" max="100" value="${settings.dailyNew}"></label>
    <label class="field"><span>每日复习上限</span><input id="dailyReview" type="number" min="1" max="300" value="${settings.dailyReview}"></label>
    <p class="lookup-note">联网词典：部署时设置服务器环境变量 <code>KRDICT_API_KEY</code>。密钥不会保存在浏览器。</p>
    <button class="primary" id="saveSettings" style="width:100%">保存设置</button>
    <button class="danger" id="resetDemo" style="width:100%;margin-top:12px">恢复示例数据</button></section>`;
  document.body.appendChild(layer);
  layer.onclick = e => { if (e.target === layer) layer.remove(); };
  layer.querySelector('#closeModal').onclick = () => layer.remove();
  layer.querySelector('#saveSettings').onclick = () => { settings = { dailyNew:+layer.querySelector('#dailyNew').value, dailyReview:+layer.querySelector('#dailyReview').value }; localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); layer.remove(); showToast('设置已保存'); };
  layer.querySelector('#resetDemo').onclick = () => { if (confirm('这会覆盖当前词本，确定继续吗？')) { words = structuredClone(demoWords); saveWords(); layer.remove(); render(); } };
}

document.querySelectorAll('[data-route]').forEach(b => b.onclick = () => navigate(b.dataset.route));
document.querySelector('#settingsButton').onclick = openSettings;
window.addEventListener('hashchange', () => { route = location.hash.slice(1) || 'home'; render(); });
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js'));
render();
