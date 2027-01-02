(function(){
'use strict';

/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl = u => { try { const x = new URL(String(u || '').trim()); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch (_) { return ''; } };
const pad = n => String(n).padStart(2, '0');
const sleepMs = ms => new Promise(r => setTimeout(r, ms));
// приложение свёрнуто — ждём, пока его снова откроют (но не дольше 10 минут)
const waitVisible = () => document.hidden ? new Promise(r => { const t = setTimeout(done, 600000); function done() { clearTimeout(t); document.removeEventListener('visibilitychange', on); r(); } function on() { if (!document.hidden) done(); } document.addEventListener('visibilitychange', on); }) : Promise.resolve();
const ds = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const pd = s => { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2], 12); };
const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ds(d); };
const daysBetween = (a, b) => Math.round((pd(b) - pd(a)) / 86400000);
const dow = s => pd(s).getDay();
const today = () => ds(new Date());
const mondayOf = s => addDays(s, -((dow(s) + 6) % 7));
const DOW_S = ['вс','пн','вт','ср','чт','пт','сб'];
const DOW_F = ['воскресенье','понедельник','вторник','среда','четверг','пятница','суббота'];
const MON_G = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const MON_N = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const MON_S = ['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'];
const dm = s => pad(pd(s).getDate()) + '.' + pad(pd(s).getMonth() + 1);
const short = s => DOW_S[dow(s)] + ' ' + dm(s);
const cap1 = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
const longDate = s => DOW_F[dow(s)] + ', ' + pd(s).getDate() + ' ' + MON_G[pd(s).getMonth()];
const dayName = s => { const t = today(); if (s === t) return 'Сегодня'; if (s === addDays(t, 1)) return 'Завтра'; if (s === addDays(t, -1)) return 'Вчера'; return cap1(DOW_F[dow(s)]); };
const monthKey = s => s.slice(0, 7);
const monthShift = (mk, n) => { const p = mk.split('-').map(Number); const d = new Date(p[0], p[1] - 1 + n, 1, 12); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const plural = (n, a, b, c) => { n = Math.abs(n); const m10 = n % 10, m100 = n % 100; if (m10 === 1 && m100 !== 11) return a; if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return b; return c; };
const dur = m => { m = Number(m) || 0; if (m < 60) return m + ' мин'; const h = m / 60; return String(Math.round(h * 100) / 100).replace('.', ',') + ' ч'; };
const nf = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const fmt = n => nf.format(Math.round((Number(n) || 0) * 100) / 100);
const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
const clone = o => JSON.parse(JSON.stringify(o));
const hhmm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
const numOrNull = v => { v = String(v == null ? '' : v).replace(',', '.').trim(); if (!v) return null; const n = Number(v); return isFinite(n) ? n : null; };
const HORIZON = 20;
const LET = 'АБВГДЕЖЗИК';
const DOTS = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="5" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="19" cy="12" r="1.7" fill="currentColor"/></svg>';
const LS = {
  get(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (_) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (_) {} }
};

const demo = () => !!LS.get('bj-demo');
// Полоса загрузки файлов: подготовка (кадры, сжатие) — до 40%, отправка — 40–98% по байтам, с оценкой времени.
const PROG = {
  start(title) { this.t0 = Date.now(); this.title = title; this.last = 0; clearTimeout(this.hT); this.set(0, ''); },
  step(stage, frac, detail) { frac = Math.max(0, Math.min(1, frac || 0)); this.set(stage === 'prep' ? frac * 40 : stage === 'up' ? 40 + frac * 58 : 99, detail); },
  set(pct, detail) {
    const el = document.getElementById('up-prog'); if (!el) return;
    pct = Math.max(this.last || 0, Math.min(100, pct)); this.last = pct;
    const sec = (Date.now() - (this.t0 || Date.now())) / 1000;
    let eta = '';
    if (pct > 3 && pct < 99 && sec > 2) { const left = Math.round(sec * (100 - pct) / pct); eta = left < 60 ? `≈ ${Math.max(1, left)} с` : `≈ ${Math.ceil(left / 60)} мин`; }
    if (typeof outTick === 'function') outTick(pct, detail, eta);
    el.hidden = false; el.classList.toggle('mini', !!this.mini);
    el.innerHTML = `<div class="upp-row"><b>${esc(this.title || 'Отправляю')}</b><span>${Math.round(pct)}%${eta ? ' · ' + eta : ''}</span></div><div class="upp-bar"><i style="width:${pct.toFixed(1)}%"></i></div>${detail ? `<div class="upp-d">${esc(detail)}</div>` : ''}`;
  },
  done(ok, note) {
    this.set(100, note || (ok ? 'готово' : 'не всё отправилось'));
    clearTimeout(this.hT);
    this.hT = setTimeout(() => { const el = document.getElementById('up-prog'); if (el) el.hidden = true; this.last = 0; }, ok ? 1200 : 4000);
  }
};
const demoBad = t => demo() && /кредит|долг|займ|ипотек/i.test(String(t || ''));
/* ---------- GitHub storage ---------- */
const GH = {
  cred: null, sha: {}, q: {}, docs: LS.get('bj-docs') || {},
  async req(method, path, body, extra) {
    const headers = Object.assign({ 'Authorization': 'Bearer ' + this.cred.token, 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, extra || {});
    if (body) headers['Content-Type'] = 'application/json';
    try { return await fetch('https://api.github.com' + path, { method, headers, cache: 'no-store', body: body ? JSON.stringify(body) : undefined }); }
    catch (_) { const e = new Error('offline'); e.code = 'offline'; throw e; }
  },
  fail(r) { const e = new Error('http ' + r.status); e.code = r.status === 401 ? 'auth' : r.status === 403 ? 'forbidden' : r.status === 404 ? 'notfound' : (r.status === 409 || r.status === 422) ? 'conflict' : 'http'; e.status = r.status; return e; },
  url(path) { return `/repos/${encodeURIComponent(this.cred.owner)}/${encodeURIComponent(this.cred.repo)}/contents/${path.split('/').map(encodeURIComponent).join('/')}`; },
  // Условный запрос: если файл не менялся, GitHub отвечает 304 без тела — быстрее и не тратит лимит.
  async getJSON(path) {
    const m = this.docs[path];
    const r = await this.req('GET', this.url(path), null, m && m.etag && m.text != null ? { 'If-None-Match': m.etag } : null);
    if (r.status === 304 && m && m.text != null) { this.sha[path] = m.sha; return JSON.parse(m.text); }
    if (r.status === 404) { delete this.sha[path]; if (!m || m.text != null) this.changed = (this.changed || 0) + 1; this.docs[path] = { etag: '', sha: null, text: null }; saveDocs(); return null; }
    if (!r.ok) throw this.fail(r);
    const j = await r.json();
    this.sha[path] = j.sha;
    const text = b64dec(j.content || '');
    if (!m || m.text !== text) this.changed = (this.changed || 0) + 1;
    this.docs[path] = { etag: r.headers.get('ETag') || '', sha: j.sha, text };
    saveDocs();
    return JSON.parse(text);
  },
  // Мгновенная проверка нового коммита ветки (40 байт, 304 = 0 расхода лимита, без 60-секундного кэша /contents/)
  async headSha(force) {
    const branch = this.branch || 'main';
    const extra = { 'Accept': 'application/vnd.github.sha' };
    if (!force && this.headEtag) extra['If-None-Match'] = this.headEtag;
    const r = await this.req('GET', `${this.base()}/commits/${encodeURIComponent(branch)}`, null, extra);
    if (r.status === 304) return { changed: false, sha: this.headCommit || '' };
    if (!r.ok) throw this.fail(r);
    const sha = (await r.text()).trim();
    const et = r.headers.get('ETag') || '';
    const changed = !!(sha && sha !== this.headCommit);
    this.headEtag = et; this.headCommit = sha;
    return { changed, sha };
  },
  // Чтение JSON строго с конкретного коммита (ref=SHA обходит кэш /contents/ и iOS Safari)
  async getJSONAt(path, ref) {
    const q = ref ? `?ref=${encodeURIComponent(ref)}` : `?_=${Date.now()}`;
    const r = await this.req('GET', this.url(path) + q);
    if (r.status === 404) return null;
    if (!r.ok) throw this.fail(r);
    const j = await r.json();
    const text = b64dec(j.content || '');
    if (!ref || ref === this.headCommit) {
      this.sha[path] = j.sha;
      this.docs[path] = { etag: r.headers.get('ETag') || '', sha: j.sha, text };
      saveDocs();
    }
    return JSON.parse(text);
  },
  async putRaw(path, b64, message, sha) {
    const body = { message, content: b64 };
    if (sha) body.sha = sha;
    const r = await this.req('PUT', this.url(path), body);
    if (!r.ok) throw this.fail(r);
    const j = await r.json();
    this.sha[path] = j.content && j.content.sha;
  },
  async list(path) {
    const r = await this.req('GET', this.url(path));
    if (r.status === 404) return [];
    if (!r.ok) throw this.fail(r);
    const j = await r.json();
    return Array.isArray(j) ? j : [];
  },
  async blob(path, type) {
    let r;
    try { r = await fetch('https://api.github.com' + this.url(path), { headers: { 'Authorization': 'Bearer ' + this.cred.token, 'Accept': 'application/vnd.github.raw', 'X-GitHub-Api-Version': '2022-11-28' } }); }
    catch (_) { const e = new Error('offline'); e.code = 'offline'; throw e; }
    if (!r.ok) throw this.fail(r);
    const b = await r.blob();
    return URL.createObjectURL(type ? new Blob([b], { type }) : b);
  },
  base() { return `/repos/${encodeURIComponent(this.cred.owner)}/${encodeURIComponent(this.cred.repo)}`; },
  baseOf(repo) { return `/repos/${encodeURIComponent(this.cred.owner)}/${encodeURIComponent(repo)}`; },
  async branchOf(repo) {
    this.branches = this.branches || {};
    if (this.branches[repo]) return this.branches[repo];
    const r = await this.req('GET', this.baseOf(repo)); if (!r.ok) throw this.fail(r);
    return (this.branches[repo] = (await r.json()).default_branch || 'main');
  },
  async rawIn(repo, path) {
    let r;
    try { r = await fetch('https://api.github.com' + this.baseOf(repo) + '/contents/' + path.split('/').map(encodeURIComponent).join('/'), { headers: { 'Authorization': 'Bearer ' + this.cred.token, 'Accept': 'application/vnd.github.raw', 'X-GitHub-Api-Version': '2022-11-28' } }); }
    catch (_) { const e = new Error('offline'); e.code = 'offline'; throw e; }
    if (!r.ok) throw this.fail(r);
    return await r.blob();
  },
  async putIn(repo, path, b64, message) {
    const r = await this.req('PUT', this.baseOf(repo) + '/contents/' + path.split('/').map(encodeURIComponent).join('/'), { message, content: b64 });
    if (!r.ok) throw this.fail(r);
  },
  async info() {
    const r = await this.req('GET', this.base());
    if (!r.ok) throw this.fail(r);
    const j = await r.json();
    this.branch = j.default_branch || 'main';
    return j;
  },
  // Несколько файлов одной фиксацией: blobs → tree → commit → ref (без force; при гонке — заново от свежей головы).
  // отправка с прогрессом по байтам (fetch этого не умеет)
  xhr(method, path, body, onUp) {
    return new Promise((res, rej) => {
      const x = new XMLHttpRequest();
      x.open(method, 'https://api.github.com' + path);
      x.setRequestHeader('Authorization', 'Bearer ' + this.cred.token);
      x.setRequestHeader('Accept', 'application/vnd.github+json');
      x.setRequestHeader('X-GitHub-Api-Version', '2022-11-28');
      x.setRequestHeader('Content-Type', 'application/json');
      if (onUp && x.upload) x.upload.onprogress = e => { if (e.lengthComputable) onUp(e.loaded, e.total); };
      x.onload = () => res({ ok: x.status >= 200 && x.status < 300, status: x.status, json: async () => JSON.parse(x.responseText || '{}') });
      x.onerror = () => { const e = new Error('offline'); e.code = 'offline'; rej(e); };
      x.send(JSON.stringify(body));
    });
  },
  async commitFiles(files, message, progress, repo) {
    const base = repo ? this.baseOf(repo) : this.base();
    if (!repo && !this.branch) await this.info();
    const branch = repo ? await this.branchOf(repo) : this.branch;
    const shas = [], tot = files.reduce((a, f) => a + f.b64.length, 0) || 1;
    let doneB = 0;
    for (let i = 0; i < files.length; i++) {
      if (progress) progress(i + 1, files.length, doneB, tot);
      const len = files[i].b64.length;
      // связь на телефоне рвётся (лифт, свернул приложение) — файл пробуем ещё раз, а не начинаем всё заново
      let r = null;
      for (let att = 0; att < 4; att++) {
        if (att) { await waitVisible(); await sleepMs(1500 * att); }
        try {
          r = progress
            ? await this.xhr('POST', base + '/git/blobs', { content: files[i].b64, encoding: 'base64' }, (l, t) => progress(i + 1, files.length, doneB + len * Math.min(1, l / Math.max(1, t)), tot))
            : await this.req('POST', base + '/git/blobs', { content: files[i].b64, encoding: 'base64' });
          if (r.ok || (r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429)) break;
        } catch (e) { r = null; if (att === 3) throw e; }
      }
      doneB += len;
      if (!r || !r.ok) throw r ? this.fail(r) : Object.assign(new Error('offline'), { code: 'offline' });
      shas.push((await r.json()).sha);
    }
    for (let attempt = 0; attempt < 4; attempt++) {
      let r = await this.req('GET', base + '/git/ref/heads/' + encodeURIComponent(branch));
      if (!r.ok) throw this.fail(r);
      const head = (await r.json()).object.sha;
      r = await this.req('GET', base + '/git/commits/' + head);
      if (!r.ok) throw this.fail(r);
      const baseTree = (await r.json()).tree.sha;
      r = await this.req('POST', base + '/git/trees', { base_tree: baseTree, tree: files.map((f, i) => ({ path: f.path, mode: '100644', type: 'blob', sha: shas[i] })) });
      if (!r.ok) throw this.fail(r);
      const tree = (await r.json()).sha;
      r = await this.req('POST', base + '/git/commits', { message, tree, parents: [head] });
      if (!r.ok) throw this.fail(r);
      const commit = (await r.json()).sha;
      r = await this.req('PATCH', base + '/git/refs/heads/' + encodeURIComponent(branch), { sha: commit, force: false });
      if (r.ok) { if (!repo) files.forEach(f => { delete this.sha[f.path]; }); return commit; }
      if (r.status !== 422 && r.status !== 409) throw this.fail(r);
    }
    const e = new Error('conflict'); e.code = 'conflict'; throw e;
  },
  mutate(path, fn, message, empty) {
    const run = (this.q[path] || Promise.resolve()).then(async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        const cur = (await this.getJSON(path)) || clone(empty || {});
        const next = fn(cur);
        if (next === undefined) return cur;
        try { await this.putRaw(path, b64enc(JSON.stringify(next, null, 2) + '\n'), message, this.sha[path]); this.docs[path] = { etag: '', sha: this.sha[path], text: JSON.stringify(next) }; saveDocs(); return next; }
        catch (e) { if (e.code === 'conflict' && attempt < 2) continue; throw e; }
      }
    });
    this.q[path] = run.catch(() => {});
    return run;
  }
};
let docsT = null;
function saveDocs() {
  clearTimeout(docsT);
  docsT = setTimeout(() => {
    const slim = {};
    for (const [k, v] of Object.entries(GH.docs || {})) {
      if (v && (v.text == null || v.text.length <= 60000)) slim[k] = v;
    }
    if (!LS.set('bj-docs', slim)) LS.del('bj-docs');
  }, 400);
}
function b64enc(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function b64dec(b64) {
  const bin = atob(String(b64).replace(/\s/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/* ---------- state ---------- */
const S = {
  ready: false, loading: false, lastLoad: 0,
  config: null, learned: {}, lessons: [], studyDays: {}, sportMoves: {}, sportExtra: [], events: [], recipes: [], meals: { days: {} }, requests: [],
  ideas: [], sleep: { days: {} }, curriculum: { blocks: [] }, ex: { cats: [], items: [], complexes: [] }, exCat: 'all', exQ: '', media: {}, notes: null, notesErr: null, notesLoading: false, noteCache: {},
  openCur: new Set(), touchedCur: new Set(), showAllDone: false,
  english: { cards: {}, sessions: [] }, benefits: { items: {} }, books: { books: [], progress: {}, listen: {} }, shop: LS.get('bj-shop') || { items: [] },
  money: {}, workouts: {}, fresh: new Set(), dirty: new Set(), tab: 'plan', open: new Set(), reviews: [], rev: null, portfolio: null, notesDays: LS.get('bj-notes-days'), duties: {}, absences: [], studyLog: [], body: { weight: {} }, quarters: {}, inbox: [], period: null, periodP: null, calMonth: monthKey(today()), planDate: today(), planDir: 0, deckCard: '', stripInit: false, foodDate: today(), img: {},
  shift: {}, cur: null, sportList: [], studyCache: null, lastToday: today(), slotsSig: '', pending: 0
};

const CATS_DEFAULT = ['Продукты','Кафе и доставка','Транспорт','Жильё и связь','Быт и гигиена','Спорт','Здоровье','Одежда','Техника и подписки','Учёба','Развлечения','Подарки','Другое'];
const KW = [
  ['Маркетплейсы', ['ozon','озон','wildberries','вайлдберриз','яндекс маркет','yandex market','market.yandex','aliexpress','алиэкспресс','мегамаркет','megamarket','lamoda','ламода']],
  ['Учёба', ['книг','курс','учеб','экзамен','ваучер','сертификац','лекци']],
  ['Транспорт', ['такси','бензин','топлив','заправк','азс','метро','автобус','проезд','электричк','поезд','ржд','парковк','мойк','шиномонт','каршер','uber','bolt','taxi','yandex go','yandex.go','яндекс go','troika','тройка','mosgortrans','azs','lukoil','лукойл','gazpromneft','газпромнефть','rosneft','роснефть','tatneft','авиа','самолет','маршрутк','трамва','троллейб','моторн']],
  ['Спорт', ['абонемент','бассейн','протеин','креатин','гейнер','спортпит','bcaa','гантел','гиря','гири','кроссов','перчат','бинты','скакалк','тренер','тренаж','спортзал','фитнес']],
  ['Здоровье', ['аптек','лекарств','витамин','врач','стомат','анализ','таблет','мазь','клиник','омега','магний','пластыр','apteka','rigla','ригла','asna','zdravcity','eapteka','gorzdrav','горздрав']],
  ['Техника и подписки', ['подписк','claude','chatgpt','vpn','впн','хостинг','домен','сервер','ноутбук','наушник','флешк','кабел','зарядк','мышк','клавиатур','ssd','роутер','steam','яндекс плюс','yandex plus','кинопоиск','kinopoisk','okko','apple.com','itunes','icloud']],
  ['Кафе и доставка', ['кафе','кофе','капучин','латте','ресторан','шаурм','шаверм','бургер','пицц','суши','ролл','доставк','обед','ужин','завтрак','столов','макдон','kfc','вкусно и точка','бизнес-ланч','чаевые','coffee','cafe','kafe','kofe','burger','rostic','vkusno','dodo','pizza','shaurm','shawarm','stolovaya','yandex eda','яндекс еда','delivery']],
  ['Жильё и связь', ['аренд','квартир','коммунал','жкх','электроэнерг','интернет','связь','мобильн','сотов','тариф','ипотек','билайн','мегафон','мтс','теле2','beeline','megafon','mts ','tele2']],
  ['Быт и гигиена', ['шампун','мыло','гель д','зубн','паст','порош','моющ','туалетн','салфет','бытов','посуд','губк','дезодор','бритв','станк','пакет','батарейк','fix price','fixprice','фикс прайс']],
  ['Одежда', ['одежд','футбол','штан','джинс','куртк','обув','носк','трус','шапк','худи','свитер','кофт','рубаш','ботин','шорт']],
  ['Развлечения', ['кино','игр','концерт','театр','музей','кальян','боулинг','бильярд','бар ']],
  ['Подарки', ['подар','цвет']],
  ['Продукты', ['продукт','хлеб','батон','молок','кефир','сыр','творог','йогурт','сметан','яйц','мясо','куриц','курин','филе','фарш','рыб','колбас','сосис','овощ','фрукт','яблок','банан','картош','картоф','помидор','огур','морков','круп','рис','греч','овсян','макарон','масло','сахар','соль','мука','вода','сок','чай','конфет','печен','шоколад','пиво','лаваш','магнит','пятероч','перекрест','ашан','лента','дикси','вкусвилл','самокат','pyaterochk','magnit','dixy','diksi','krasnoe','красное','lenta','vkusvill','perekrest','bristol','бристоль','chizhik','чижик','verny','верный','spar','samokat','biedronka','lidl','zabka','żabka','auchan','carrefour','kaufland']]
];
function cats() { return S.config && Array.isArray((S.config || {}).categories) && (S.config || {}).categories.length ? (S.config || {}).categories : CATS_DEFAULT; }
function otherCat() { const c = cats(); return c.includes('Другое') ? 'Другое' : c[c.length - 1]; }
function curSym() { return (S.config && S.config.currency) || '₽'; }
const kindOf = x => x.kind || 'spend';
const KIND_NAMES = { spend: 'Трата', income: 'Доход', transfer: 'Перевод', cash: 'Наличные' };
function catsFor(kind) {
  const m = (S.config && S.config.money) || {};
  if (kind === 'income') return m.incomeCategories || ['Зарплата', 'Поступления', 'Кэшбэк', 'Другое'];
  if (kind === 'transfer') return m.transferCategories || ['Переводы', 'Свои счета'];
  if (kind === 'cash') return ['Наличные'];
  return cats();
}
function categorize(name) {
  const n = norm(name) + ' ', list = cats(), learned = S.learned || {};
  const key = norm(name);
  if (learned[key] && list.includes(learned[key])) return { cat: learned[key], known: true };
  for (const [c, words] of KW) { if (!list.includes(c)) continue; if (words.some(w => n.includes(w))) return { cat: c, known: true }; }
  return { cat: otherCat(), known: false };
}
function catOptions(list, sel) { return list.map(c => `<option value="${esc(c)}"${c === sel ? ' selected' : ''}>${esc(c)}</option>`).join(''); }
function banks() { return ((S.config || {}).money || {}).banks || {}; }
function bankName(code) { return code ? (banks()[code] || code) : ''; }
function accounts() { return ((S.config || {}).money || {}).accounts || []; }
const ACCT_TYPE = { card: 'Карта', savings: 'Накопления', debt: 'Долг' };
function availableNow() {
  const cards = accounts().filter(a => a.type === 'card');
  const known = cards.filter(a => a.balance != null && a.balance !== '');
  const sum = known.reduce((s, a) => s + (Number(a.balance) || 0), 0);
  const since = Math.max(0, ...known.map(a => Number(a.ts) || 0));
  let delta = 0, n = 0;
  if (since) for (const mk of Object.keys(S.money)) for (const x of ((S.money[mk] || {}).items || [])) {
    if (String(x.src || '').startsWith('bank:') || !(Number(x.ts) > since)) continue;
    const k = kindOf(x), a = Number(x.amount) || 0;
    if (k === 'spend' || k === 'cash') { delta -= a; n++; }
    else if (k === 'income') { delta += a; n++; }
    else if (k === 'transfer' && x.cat !== 'Свои счета') { delta += x.dir === 'in' ? a : -a; n++; }
  }
  return { cards, known, sum, delta, n, missing: cards.filter(a => a.balance == null || a.balance === '') };
}
function accountsHtml() {
  const list = accounts(), cur = curSym(), av = availableNow();
  const full = av.cards.length && !av.missing.length;
  const rest = list.filter(a => a.type !== 'card' && !(demo() && a.type === 'debt'));
  const b = budgetNow();
  const dayPill = b
    ? `<span class="m-hero-day${b.left < 0 ? ' over' : b.perDay < 700 ? ' warn' : ''}">${b.left < 0 ? 'перерасход ' + fmt(Math.round(-b.left)) : fmt(Math.max(0, Math.floor(b.perDay))) + ' ' + esc(cur) + '/день'}</span>`
    : '';
  const hero = av.cards.length ? `<button type="button" class="m-hero" data-action="acct-cards"><span class="m-hero-top"><span class="h-k">Доступно на картах</span>${dayPill}</span><span class="h-v">${full ? fmt(Math.round(av.sum + av.delta)) + `<small>${esc(cur)}</small>` : '—'}</span><span class="h-s">${full ? esc(av.known.map(a => bankName(a.bank) || a.name).join(' + ')) + (b ? ` · до ${dm(b.end)} (${b.daysLeft} ${plural(b.daysLeft, 'день', 'дня', 'дней')})` : '') + (av.n ? ` · +${av.n} оп.` : '') : 'нажми и впиши остатки'}</span></button>` : '';
  const chips = `<div class="acc-chips">${rest.map(a => `<button type="button" class="acc-chip ${a.type}${a.type === 'debt' && !(Number(a.balance) > 0) ? ' zero' : ''}" data-action="acct" data-id="${esc(a.id)}"><span>${esc(a.name)}</span><b>${a.balance == null || a.balance === '' ? '?' : (a.type === 'debt' && Number(a.balance) > 0 ? '−' : '') + fmt(Math.round(a.balance))}</b></button>`).join('')}<button type="button" class="acc-chip add" data-action="acct-new" aria-label="${demo() ? 'Добавить карту или накопление' : 'Добавить карту, накопление или долг'}">+</button></div>`;
  return hero + chips;
}
function openCards() {
  const av = availableNow(), cur = curSym();
  S.cur = { type: 'cards' };
  openSheet(`<h2 class="sh-title">Остатки на картах</h2>
    
    ${av.cards.map(a => `<label class="fld" for="cb-${esc(a.id)}">${esc(a.name)}${a.asOf ? ` <span class="m">· было на ${dm(a.asOf)}: ${fmt(a.balance)} ${esc(cur)}</span>` : ''}</label><div class="two"><input id="cb-${esc(a.id)}" data-card="${esc(a.id)}" inputmode="decimal" value="${a.balance != null ? esc(a.balance) : ''}" placeholder="0" aria-label="Остаток"><input data-l4="${esc(a.id)}" inputmode="numeric" maxlength="14" value="${esc(a.last4 || '')}" placeholder="4 цифры" aria-label="Последние 4 цифры карты"></div>`).join('')}
    
    
    <div class="sh-acts"><button type="button" class="btn money block" data-action="cards-save">Сохранить</button><button type="button" class="btn block" data-action="acct-new">+ Другая карта</button></div>`);
}
async function cardsSave() {
  const vals = {};
  document.querySelectorAll('[data-card]').forEach(el => { const v = numOrNull(el.value); if (v != null) vals[el.dataset.card] = Math.round(v * 100) / 100; });
  const l4s = {};
  document.querySelectorAll('[data-l4]').forEach(el => { const v = String(el.value || '').split(/[,\s]+/).filter(x => /^\d{4}$/.test(x)).join(','); l4s[el.dataset.l4] = v; });
  if (!Object.keys(vals).length && !Object.values(l4s).some(Boolean)) { toast('Впиши хотя бы один остаток'); return; }
  const now = Date.now(), t = today();
  const ok = await writeConfig(cfg => { ((cfg.money || {}).accounts || []).forEach(a => {
    if (a.id in vals) { a.balance = vals[a.id]; a.asOf = t; a.ts = now; }
    if (a.id in l4s) { if (l4s[a.id]) a.last4 = l4s[a.id]; else delete a.last4; }
  }); }, 'Деньги: остатки на картах');
  if (ok) { sheetDone(); toast('Остатки обновлены'); }
}
function openAccount(id) {
  const a = id ? accounts().find(x => x.id === id) : { id: null, type: 'card', name: '', bank: '', balance: '' };
  if (!a) return;
  S.cur = { type: 'acct', a };
  const bk = banks();
  openSheet(`<h2 class="sh-title">${id ? esc(a.name) : 'Новая карта, накопление или долг'}</h2>
    ${id && a.asOf ? `<p class="sh-meta">Остаток на ${short(a.asOf)}</p>` : ''}
    <label class="fld" for="ac-name">Название</label><input id="ac-name" value="${esc(a.name)}" placeholder="Например: на машину">
    <div class="two"><div><label class="fld" for="ac-type">Что это</label><select id="ac-type">${Object.keys(ACCT_TYPE).map(k => `<option value="${k}"${a.type === k ? ' selected' : ''}>${ACCT_TYPE[k]}</option>`).join('')}</select></div>
    <div><label class="fld" for="ac-bank">Банк</label><select id="ac-bank"><option value="">—</option>${Object.keys(bk).map(k => `<option value="${esc(k)}"${a.bank === k ? ' selected' : ''}>${esc(bk[k])}</option>`).join('')}</select></div></div>
    <label class="fld" for="ac-bal">Сейчас, ${esc(curSym())}</label><input id="ac-bal" inputmode="decimal" value="${a.balance != null ? esc(a.balance) : ''}">
    <label class="fld" for="ac-l4">Последние 4 цифры карты <span class="m">— чтобы узнавать её SMS</span></label><input id="ac-l4" inputmode="numeric" maxlength="14" value="${esc(a.last4 || '')}" placeholder="1234">
    
    <div class="sh-acts"><button type="button" class="btn money block" data-action="acct-save">Сохранить</button>${id ? '<button type="button" class="btn danger block" data-action="acct-del">Удалить</button>' : ''}</div>`);
}
async function accountSave() {
  const c = S.cur; if (!c || c.type !== 'acct') return;
  const name = $('#ac-name').value.trim(), bal = numOrNull($('#ac-bal').value);
  if (!name || bal == null) { toast('Нужны название и сумма'); return; }
  const rec = { id: c.a.id || ('a' + rid().slice(0, 8)), type: $('#ac-type').value, name, balance: Math.round(bal * 100) / 100, asOf: today(), ts: Date.now() };
  const bank = $('#ac-bank').value; if (bank) rec.bank = bank;
  const l4 = ($('#ac-l4') ? $('#ac-l4').value : '').split(/[,\s]+/).filter(v => /^\d{4}$/.test(v)).join(',');
  if (l4) rec.last4 = l4;
  const ok = await writeConfig(cfg => { cfg.money = cfg.money || {}; const l = cfg.money.accounts = cfg.money.accounts || []; const k = l.findIndex(x => x.id === rec.id); if (k >= 0) l[k] = rec; else l.push(rec); }, `Деньги: ${name} = ${rec.balance}`);
  if (ok) { sheetDone(); toast('Сохранено'); }
}

/* ---------- parsing "хлеб 45, такси 320" ---------- */
// Числа, которые не суммы: «180 г», «0,5 л», «4 пачки», «по 180», «2 пива» (рядом с настоящей суммой) — остаются в названии.
// Прячем их цифры (полноширинные цифры не попадают в \d), после разбора возвращаем обычные.
const FW0 = 0xFF10;
const fwHide = s => s.replace(/\d/g, d => String.fromCharCode(FW0 + Number(d)));
const fwShow = s => String(s).replace(/[\uFF10-\uFF19]/g, c => String(c.charCodeAt(0) - FW0));
const UNIT_RE = /(\d+(?:[.,]\d+)?)(\s*(?:кг|гр|грамм[а-яё]*|г|мл|литр[а-яё]*|л|шт[а-яё.]*|штук[а-яё]*|пач[а-яё]*|бут[а-яё]*|бан[а-яё]*|упак[а-яё]*|уп|пак[а-яё]*)(?![а-яёa-z]))/gi;
const PO_RE = /((?:^|[^а-яёa-z])по\s+)(\d+(?:[.,]\d+)?)(?!\s*(?:к|k|тыс\.?)?\s*(?:руб|р\.|₽|р(?![а-яё])))/gi;
const COUNT_RE = /(^|[^\d.,])([1-9])(\s+(?!руб|р\.|р(?![а-яё])|к(?![а-яё])|тыс)[а-яё]{2,})/gi;
function spendProtect(t) {
  let s = t.replace(UNIT_RE, (m, n, u) => fwHide(n) + u).replace(PO_RE, (m, a, n) => a + fwHide(n));
  // «2 пива», «4 пачки» — счёт штук, если в тексте есть и настоящая сумма (≥ 10)
  if (/\d{2,}/.test(t)) s = s.replace(COUNT_RE, (m, a, n, w) => a + fwHide(n) + w);
  return s;
}
function parseSpend(text) {
  const r = parseSpendRaw(spendProtect(String(text || '')));
  r.items.forEach(x => { x.name = fwShow(x.name); });
  r.bad = r.bad.map(fwShow);
  return r;
}
function parseSpendRaw(text) {
  const items = [], bad = [];
  const src = String(text || '').replace(/(\d)\s(?=\d{3}(?!\d))/g, '$1');
  const chunks = src.split(/\n|;|,(?=\s*[^\d\uFF10-\uFF19\s])/).map(s => s.trim()).filter(Boolean);
  for (const ch of chunks) {
    const re = /([^\d]*?)(\d+(?:[.,]\d{1,2})?)(?:\s*(к|k|тыс\.?)(?![a-zа-яё]))?(?:\s*(?:руб(?:лей|ля|ль)?\.?|р\.?|₽|zł|zl|pln|eur|€|usd|\$)(?![a-zа-яё]))?/gi;
    let m, last = 0, found = 0;
    while ((m = re.exec(ch)) !== null) {
      const name = m[1].replace(/^[\s,.;:–—\-+=*]+|[\s,.;:–—\-+=*]+$/g, '').replace(/\s+(за|на|—)$/i, '').replace(/\s{2,}/g, ' ').trim();
      let amount = parseFloat(m[2].replace(',', '.'));
      if (m[3]) amount *= 1000;
      last = re.lastIndex;
      if (!(amount > 0)) continue;
      items.push({ name: cap1(name) || 'Без названия', amount: Math.round(amount * 100) / 100 });
      found++;
    }
    const rest = ch.slice(last).replace(/^[\s,.;:–—\-]+|[\s,.;:–—\-]+$/g, '');
    if (/[a-zа-яё]/i.test(rest)) {
      // «перевод 600 за алкоголь» — хвост после суммы это продолжение названия, а не новая покупка
      if (found) { const it = items[items.length - 1]; it.name = (it.name === 'Без названия' ? cap1(rest.replace(/^(на|за)\s+/i, '')) : it.name + ' ' + rest).replace(/\s{2,}/g, ' '); }
      else bad.push(rest);
    }
  }
  return { items, bad };
}

/* ---------- автозапись: Команда iOS → issue «В журнал» → записи ----------
   Команда на телефоне создаёт в journal-data issue с заголовком «В журнал» и текстом SMS (или тем, что продиктовал).
   Отдельный ключ Команды умеет только Issues — к файлам журнала доступа у него нет. Журнал при открытии
   разбирает такие issue в записи, обновляет остаток карты и закрывает issue. Непонятое — в inbox/quick.json для Claude. */
const QUICK_TITLE = 'В журнал';
const IDEA_TITLE = 'Идея'; // issue из «Поделиться» → GitHub Actions в journal-data делает из него идею и качает видео
const MERCH = [
  [/pyaterochk|пят[её]роч/i, 'Пятёрочка'], [/magnit|магнит/i, 'Магнит'], [/dixy|diksi|дикси/i, 'Дикси'], [/krasnoe|красное\s*(&|и)\s*белое/i, 'Красное & Белое'],
  [/\blenta\b|лента/i, 'Лента'], [/vkusvill|вкусвилл/i, 'ВкусВилл'], [/perekrest|перекр[её]ст/i, 'Перекрёсток'], [/auchan|ашан/i, 'Ашан'],
  [/chizhik|чижик/i, 'Чижик'], [/samokat|самокат/i, 'Самокат'], [/ozon|озон/i, 'Ozon'], [/wildberries|вайлдберр/i, 'Wildberries'],
  [/yandex[\s.*_-]*(go|taxi)|яндекс[\s.]*(go|такси)/i, 'Яндекс Go'], [/yandex[\s.*_-]*eda|яндекс[\s.]*еда/i, 'Яндекс Еда'],
  [/beeline|билайн/i, 'Билайн'], [/megafon|мегафон/i, 'МегаФон'], [/rostic|kfc/i, 'Rostic’s'], [/vkusno|вкусно\s*[-—]?\s*и\s*точка/i, 'Вкусно — и точка'],
  [/burger\s*king|бургер\s*кинг/i, 'Бургер Кинг'], [/dodo|додо/i, 'Додо Пицца'], [/bristol|бристоль/i, 'Бристоль'], [/fix\s*price|фикс\s*прайс/i, 'Fix Price']
];
const SUM_N = '(\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+|\\d+)(?:[.,](\\d{1,2}))?';
const CUR_T = '(?:₽|руб\\.?|р\\.?|rub|rur)(?![a-zа-яё])';
const MONEY_RE = new RegExp(SUM_N + '\\s?' + CUR_T, 'i');
const BAL_RE = new RegExp('(баланс|доступно|остаток|balans|dostupno|ostatok)\\s*:?\\s*(-?)\\s*' + SUM_N + '(?:\\s?' + CUR_T + ')?', 'i');
const CARD_RE = /(?:карт[аыу]|karta|card|сч[её]т[а-я]*|schet|mir|visa|ecmc|mc|maestro|мир)?[\s:-]*[*•]+\s?\d{4}|(?:mir|visa|ecmc|maestro|сч[её]т|сч|schet|мир)[\s-]?\d{4}(?!\d)/gi;
const toNum = (a, b) => parseFloat(String(a).replace(/[   ]/g, '') + (b ? '.' + b : ''));
const OPW = ['по номеру телефона','по номеру','номеру','номер','телефона','покупка','оплата услуг','оплата','списание','перевод по сбп','перевод по номеру телефона','перевод через сбп','перевод','зачисление','пополнение','поступление','выдача наличных','снятие наличных','снятие','выдача','возврат','входящий','исходящий','успешно','карта','karta','card','счет','счёт','schet','pokupka','oplata','spisanie','perevod','zachislenie','popolnenie','получатель','отправитель','от','для','по','сбп','sbp','rub','rur','руб','р','на','в'];
const OPW_RE = new RegExp('(^|[^а-яёa-z])(' + OPW.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![а-яёa-z])', 'gi');
function smsClean(t) {
  return String(t || '').replace(/[<>]/g, ' ').replace(/[\u0000-\u0008\u000b-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '').replace(/[  ]/g, ' ').replace(/\r/g, '').trim().slice(0, 600);
}
// телефоны — до последних 4 цифр, номер карты целиком — до ••последних 4
function maskRaw(t) {
  return String(t || '').replace(/(?:\+7|(?:^|[^\d])8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]?\d{2}[\s-]?\d{2}(?!\d)/g, m => (/^[^\d+]/.test(m) ? m[0] : '') + '…' + m.replace(/\D/g, '').slice(-4))
    .replace(/(^|[^\d])\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?(\d{4})(?!\d)/g, '$1••$2');
}
function merchantName(x) {
  let t = String(x || '').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  for (const [re, n] of MERCH) if (re.test(t)) return n;
  t = t.replace(/(^|\s)(g\.?\s?)?(moskva|moscow|msk|spb|sankt-peterburg|rus|ru|russia|москва|г\.)(?=\s|$)/gi, ' ').replace(/\d{3,}/g, ' ')
    .replace(/[*_#|;]+/g, ' ').replace(/\s{2,}/g, ' ').replace(/^[\s.,:\-–—]+|[\s.,:\-–—]+$/g, '').trim();
  if (!t || !/[a-zа-яё]{2}/i.test(t)) return '';
  if (!/[а-яё]/i.test(t) && t === t.toUpperCase()) t = t.toLowerCase().replace(/(^|[\s&.\-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
  return t.slice(0, 60);
}
function cleanWho(x) {
  return String(x || '').replace(OPW_RE, '$1 ').replace(/([^А-ЯЁA-Z])\./g, '$1 ').replace(/^\./, ' ').replace(/[,;:!]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
}
function cardBank(text) {
  const t = text.toLowerCase();
  if (/т-?банк|t-?bank|тинькофф|tinkoff/.test(t)) return 'tbank';
  if (/втб|vtb/.test(t)) return 'vtb';
  if (/сбер|sber/.test(t)) return 'sber';
  const l4 = (text.match(/(?:[*•]\s?|(?:mir|visa|ecmc|maestro|сч[её]т|сч|мир)[\s-]?)(\d{4})(?!\d)/i) || [])[1];
  if (l4) { const a = accounts().find(x => x.last4 && String(x.last4).split(/[,\s]+/).includes(l4)); if (a) return a.bank || ''; }
  return '';
}
// Остаток по SMS меняем только у карты, чьи последние 4 цифры есть в тексте: название банка в SMS может написать кто угодно,
// а «Доступно» по кредитке — это лимит, а не деньги на дебетовой карте.
function cardAcct(text) {
  const l4 = (text.match(/(?:[*•]\s?|(?:mir|visa|ecmc|maestro|сч[её]т|сч|мир)[\s-]?)(\d{4})(?!\d)/i) || [])[1];
  return l4 ? accounts().find(x => x.type === 'card' && x.last4 && String(x.last4).split(/[,\s]+/).includes(l4)) || null : null;
}
function looksLikeBankSms(t) {
  return BAL_RE.test(t) || /[*•]\s?\d{4}(?!\d)|(?:mir|visa|ecmc|сч[её]т)[\s-]?\d{4}(?!\d)/i.test(t)
    || (MONEY_RE.test(t) && /покупк|оплат|списан|зачислен|пополнен|перевод|снятие|выдача|pokupk|oplat|spisan|perevod/i.test(t));
}
// Разбор SMS банка. null — не понял; {ignore} — код или отказ, записывать нечего.
function ignoreReason(t) {
  const low = t.toLowerCase().replace(/ё/g, 'е');
  if (/никому|не сообщайте|не говорите|не передавайте|код подтвержд|код для|код:|одноразов|пароль|password|code:|parol/.test(low)) return 'code';
  if (/отказ|отклонен|недостаточно средств|declined|otkaz|не выполнен/.test(low)) return 'declined';
  return '';
}
function parseBankSms(text, ts) {
  const t = maskRaw(smsClean(text)), low = t.toLowerCase().replace(/ё/g, 'е');
  const ig = ignoreReason(t); if (ig) return { ignore: ig };
  let bal = null, rest = t;
  const bm = BAL_RE.exec(t);
  if (bm) { bal = (bm[2] === '-' ? -1 : 1) * toNum(bm[3], bm[4]); rest = t.slice(0, bm.index) + ' | ' + t.slice(bm.index + bm[0].length); }
  const clean = rest.replace(CARD_RE, ' ').replace(/(^|[^\d])\d{1,2}:\d{2}(?::\d{2})?(?!\d)/g, '$1 ').replace(/(^|[^\d])\d{1,2}\.\d{1,2}\.\d{2,4}(?!\d)/g, '$1 ');
  const am = MONEY_RE.exec(clean);
  if (!am) return null;
  const amount = Math.round(toNum(am[1], am[2]) * 100) / 100;
  if (!(amount > 0)) return null;
  let kind;
  if (/выдача|снятие|наличн|vydacha|snyatie|nalichn|банкомат/.test(low)) kind = 'cash';
  else if (/зачислен|пополнен|поступлен|зарплат|возврат|кэшбэк|кешбэк|cashback|входящ|перевод от|zachislen|popolnen|vozvrat|postuplen/.test(low)) kind = 'income';
  else if (/покупк|оплат|pokupk|oplat/.test(low)) kind = 'spend';
  else if (/перевод|perevod|сбп|sbp/.test(low)) kind = 'transfer';
  else if (/списан|spisan|платеж/.test(low)) kind = 'spend';
  else if (bal != null) kind = 'spend';
  else return null;
  const after = clean.slice(am.index + am[0].length).split('|')[0], before = clean.slice(0, am.index);
  const person = s => (s.match(/[А-ЯЁ][а-яё]+(?:\s[А-ЯЁ][а-яё]+)?\s[А-ЯЁ]\./) || [])[0];
  const whoRaw = cleanWho(after) || cleanWho(before);
  const phone = (t.match(/…\d{4}/) || [])[0];
  const who = person(after) || person(before) || merchantName(whoRaw) || (phone ? 'номер ' + phone : '');
  const date = ds(new Date(ts)), time = hhmm(new Date(ts));
  const bank = cardBank(t);
  const r = { date, time, amount, kind, src: 'auto:sms', raw: maskRaw(t).slice(0, 300), ts };
  if (bank) r.acc = bank;
  if (kind === 'transfer' && /ozon|озон/i.test(t) && !/перевод от/i.test(low)) { r.kind = 'spend'; r.name = 'Покупки на Ozon'; }
  else if (kind === 'spend') r.name = who || (/списан|spisan/.test(low) ? 'Списание' : /оплат|oplat/.test(low) ? 'Оплата' : 'Покупка');
  else if (kind === 'cash') { r.name = 'Снятие наличных'; r.cat = 'Наличные'; }
  else if (kind === 'income') {
    const ic = catsFor('income');
    if (/зарплат/.test(low)) { r.name = 'Зарплата'; r.cat = ic.includes('Зарплата') ? 'Зарплата' : ic[0]; }
    else if (/кэшбэк|кешбэк|cashback/.test(low)) { r.name = 'Кэшбэк'; r.cat = ic.includes('Кэшбэк') ? 'Кэшбэк' : ic[0]; }
    else { r.name = (/возврат|vozvrat/.test(low) ? 'Возврат' : 'Поступление') + (who ? ': ' + who : ''); r.cat = ic.includes('Поступления') ? 'Поступления' : ic[0]; }
  } else {
    const tc = catsFor('transfer');
    r.dir = 'out'; r.name = 'Перевод' + (who ? ': ' + who : ''); r.auto = true;
    r.cat = /между своими|себе|своих сч/.test(low) && tc.includes('Свои счета') ? 'Свои счета' : person(t) && tc.includes('Переводы людям') ? 'Переводы людям' : tc.includes('Не разобрано') ? 'Не разобрано' : tc[0];
  }
  if (r.kind === 'spend') { const c = categorize(r.name); r.cat = c.cat; if (!c.known) r.auto = true; }
  const ac = cardAcct(t);
  return { recs: [r], bal: bal != null && ac ? { id: ac.id, bank: ac.bank, value: Math.round(bal * 100) / 100, date, ts } : null };
}
// То, что Олег продиктовал или написал сам: «такси 320, кофе 150», «вчера потратил 300 на такси», «получил 5000».
function parseQuickText(text, ts) {
  let t = smsClean(text), date = ds(new Date(ts));
  const B = '(^|\\s)', E = '(?=\\s|$|[,.!])';
  if (new RegExp(B + 'позавчера' + E, 'i').test(t)) { date = addDays(date, -2); t = t.replace(new RegExp(B + 'позавчера' + E, 'ig'), ' '); }
  else if (new RegExp(B + 'вчера' + E, 'i').test(t)) { date = addDays(date, -1); t = t.replace(new RegExp(B + 'вчера' + E, 'ig'), ' '); }
  t = t.trim();
  let kind = 'spend';
  const vm = t.match(/^(потратил[аи]?|купил[аи]?|заплатил[аи]?|оплатил[аи]?|получил[аи]?|пришл[оаи]|перев[её]л[аи]?|скинул[аи]?|отправил[аи]?|снял[аи]?)(?=\s|$)\s*/i);
  if (vm) { const v = vm[1].toLowerCase(); kind = /^(получ|пришл)/.test(v) ? 'income' : /^(перев|скину|отправ)/.test(v) ? 'transfer' : /^снял/.test(v) ? 'cash' : 'spend'; t = t.slice(vm[0].length); }
  else if (/^(зарплата|аванс|кэшбэк|кешбэк)(?=\s|$|\d)/i.test(t)) kind = 'income';
  const res = parseSpend(t);
  const recs = res.items.map(x => {
    let name = cap1(String(x.name).replace(/^(на|за)\s+/i, '').trim()) || 'Без названия';
    const r = { date, time: hhmm(new Date(ts)), name, amount: x.amount, kind, src: 'auto:manual', raw: maskRaw(smsClean(text)).slice(0, 300), ts };
    if (kind === 'spend' || (kind === 'transfer' && /ozon|озон/i.test(name))) { r.kind = 'spend'; const c = categorize(name); r.cat = c.cat; if (!c.known) r.auto = true; }
    else if (kind === 'income') { const ic = catsFor('income'); r.cat = /зарплат|аванс/i.test(name) && ic.includes('Зарплата') ? 'Зарплата' : /кэшб|кешб/i.test(name) && ic.includes('Кэшбэк') ? 'Кэшбэк' : ic.includes('Поступления') ? 'Поступления' : ic[0]; }
    else if (kind === 'transfer') { const tc = catsFor('transfer'); r.dir = 'out'; r.cat = tc.includes('Переводы людям') ? 'Переводы людям' : tc[0]; }
    else r.cat = 'Наличные';
    return r;
  });
  return { recs, bad: res.bad };
}
function parseQuick(text, ts) {
  const t = smsClean(text);
  if (!t) return { recs: [] };
  const ig = ignoreReason(t); if (ig) return { ignore: ig, recs: [] };
  if (looksLikeBankSms(t)) return parseBankSms(t, ts) || { recs: [], bal: null };  // похоже на SMS банка, но не понял — отложить для Claude
  const m = parseQuickText(t, ts);
  return { recs: m.recs, bal: null };
}
// SMS о покупке, которую Олег уже записал руками: не дублируем, а дополняем его запись банком и текстом SMS.
function mergeSmsInto(items, r) {
  if (r.src !== 'auto:sms' || !['spend', 'cash'].includes(r.kind)) return false;
  let best = null, gap = 3 * 3600e3;
  for (const x of items) {
    if (x.qf || kindOf(x) !== r.kind || x.date !== r.date || Math.abs((Number(x.amount) || 0) - r.amount) > 0.009) continue;
    if (x.src && !String(x.src).startsWith('auto:manual')) continue;
    const g = Math.abs((Number(x.ts) || 0) - r.ts);
    if (g <= gap) { gap = g; best = x; }
  }
  if (!best) return false;
  best.qf = r.qf; if (r.acc && !best.acc) best.acc = r.acc; if (!best.raw) best.raw = r.raw; if (!best.time) best.time = r.time;
  return true;
}
const PHONE_RX = '(?:\\+7|8)[\\s(-]*\\d{3}[\\s)-]*\\d{3}[\\s-]?\\d{2}[\\s-]?(\\d{2})';
function copyRow(label, text, show) {
  return `<div class="cp-row"><div class="cp-k">${esc(label)}</div><code class="cp-v">${esc(show || text)}</code><button type="button" class="btn sm" data-action="copy" data-text="${esc(text)}">Копировать</button></div>`;
}
function openAutoSetup() {
  const o = GH.cred ? GH.cred.owner : 'gr0mbl4', r = GH.cred ? GH.cred.repo : 'journal-data';
  const url = `https://api.github.com/repos/${o}/${r}/issues`;
  const st = S.quickErr === 403 || S.quickErr === 404
    ? `<div class="callout">Ключ этого телефона пока не видит «issues», поэтому журнал не может забрать записи. GitHub → Settings → Developer settings → Fine-grained tokens → <b>journal-phone</b> → Edit → Permissions → <b>Issues: Read and write</b> → Update.</div>`
    : ``;
  S.cur = { type: 'auto' };
  openSheet(`<h2 class="sh-title">Автозапись трат</h2>${st}
    <h3 class="sec">1. Отдельный ключ для Команды</h3>
    <ol class="ing"><li>github.com → Settings → Developer settings → Fine-grained tokens → Generate new token.</li>
    <li>Имя <span class="mono">journal-shortcut</span>, срок 90 дней, Only select repositories → <b>${esc(r)}</b>.</li>
    <li>Permissions → <b>Issues: Read and write</b>. Больше ничего не включай — к файлам журнала у этого ключа доступа не будет.</li></ol>
    <h3 class="sec">2. Команда «В журнал»</h3>
    <ol class="ing">
      <li>Команды → + → назови «В журнал». Нажми ⓘ внизу → включи «Показывать в меню „Поделиться“». Вверху появится блок «Получать … из …»: тип — <b>Текст</b>, «Если нет входных данных» — <b>Запросить</b>.</li>
      <li>«Если»: <b>Входные данные команды</b> · содержит · <b>икому</b> → внутрь «Остановить эту команду». Так коды из SMS («никому не говорите») не уйдут никуда.</li>
      <li>«Заменить текст» в Входных данных команды, включи «Регулярное выражение»: найти ${copyRow('', PHONE_RX, 'телефон')} заменить на ${copyRow('', '…$1', '…$1')}</li>
      <li>«Получить содержимое URL»: ${copyRow('URL', url)} Метод <b>POST</b>. Заголовки: ${copyRow('Authorization', 'Bearer ', 'Bearer ␣ + ключ из шага 1')}${copyRow('Accept', 'application/vnd.github+json')} Текст запроса — <b>JSON</b>: ${copyRow('title', QUICK_TITLE)} и <b>body</b> — переменная «Измененный текст».</li>
      <li>Для проверки запусти команду и напиши «тест 1» — потом открой журнал.</li>
    </ol>
    <h3 class="sec">3. Автоматически из SMS банка</h3>
    <ol class="ing"><li>Команды → Автоматизация → + → <b>Сообщение</b> → «Сообщение содержит»: <b>Доступно</b> (так пишет Т-Банк; для ВТБ и Сбера — вторая автоматизация со словом <b>Баланс</b>). Обязательно укажи и «Отправитель» — контакт банка (сохрани номер, с которого приходят SMS, в Контакты). Без этого журнал примет SMS от кого угодно.</li>
    <li>«Запускать сразу» → Далее → «Новая пустая автоматизация» → действие «Запустить команду» → «В журнал», входные данные — <b>Входные данные команды</b>.</li>
    <li>SMS об операциях включаются в приложении банка и обычно платные — push-уведомления Команды читать не умеют.</li></ol>
    <h3 class="sec">4. Руками — двойным касанием по задней крышке</h3>
    <p class="note">Настройки → Универсальный доступ → Касание → Коснуться сзади → Двойное касание → «В журнал». Скажи или напиши «шоколадка 42», «вчера такси 320», «получил 5000».</p>
    <h3 class="sec" id="share-setup">5. Видео из Instagram — через «Поделиться»</h3>
    <ol class="ing">
      <li>Нужен ключ из п. 1 (<span class="mono">journal-shortcut</span>, только Issues). Нет ключа — сделай: ${copyRow('Ссылка', 'https://github.com/settings/personal-access-tokens/new', 'github.com → новый ключ')}</li>
      <li>Команды → <b>+</b> вверху справа. Нажми на название вверху → «Переименовать» → <b>В чат</b>.</li>
      <li>Внизу ⓘ → включи «Показывать в меню „Поделиться“» → Готово. Вверху появится «Получать … из Поделиться»: нажми на первое синее слово → оставь <b>URL</b> и <b>Текст</b>.</li>
      <li>Поиск действий внизу → <b>Получить содержимое URL</b>. Нажми синее «URL» и вставь: ${copyRow('URL', url)}</li>
      <li>Нажми стрелку › у действия: Метод — <b>POST</b>. Заголовки → «Добавить новый заголовок»: ${copyRow('Authorization', 'Bearer ', 'Bearer ␣ + ключ')}${copyRow('Accept', 'application/vnd.github+json')}</li>
      <li>«Текст запроса» — <b>JSON</b> → «Добавить новое поле» → Текст: ${copyRow('title', IDEA_TITLE)} Ещё поле → Текст: ключ <b>body</b>, значение — нажми и выбери переменную <b>Входные данные команды</b>.</li>
      <li>Пользоваться: в Instagram у рилса — самолётик → «Поделиться в…» / «Ещё» → <b>В чат</b>. Через 1–2 минуты кадры, подпись и речь появятся в чате журнала.</li>
    </ol>
    <p class="note">Ключ в Команде — только на Issues: к файлам журнала у неё доступа нет. Команду никому не пересылай.</p>
    <h3 class="sec">Проверить, как журнал поймёт текст</h3>
    <textarea id="aq-text" rows="3" placeholder="Вставь сюда SMS банка"></textarea>
    <div class="sh-acts"><button type="button" class="btn block" data-action="auto-test">Проверить</button></div>
    <div id="aq-out"></div>
    <p class="note">Команду никому не пересылай — в ней ключ.</p>`);
}
function autoTest() {
  const t = ($('#aq-text').value || '').trim(), out = $('#aq-out');
  if (!t) { out.innerHTML = ''; return; }
  const r = parseQuick(t, Date.now());
  if (r.ignore) { out.innerHTML = `<p class="note">${r.ignore === 'code' ? 'Это код подтверждения — журнал его пропустит и ничего не запишет.' : 'Это отказ по операции — записывать нечего.'}</p>`; return; }
  if (!r.recs || !r.recs.length) { out.innerHTML = '<p class="err">Не понял. Такой текст журнал отложит на разбор.</p>'; return; }
  out.innerHTML = `<div class="kv">${r.recs.map(x => `<span>${esc(x.name)}<br><small class="m">${esc(KIND_NAMES[x.kind] || '')} · ${esc(x.cat || '')}${x.acc ? ' · ' + esc(bankName(x.acc)) : ' · банк не определён'}</small></span><span class="v">${fmt(x.amount)}</span>`).join('')}${r.bal ? `<span>Остаток ${esc(bankName(r.bal.bank))}</span><span class="v">${fmt(r.bal.value)}</span>` : ''}</div>`
    + (!r.bal && looksLikeBankSms(t) ? '<p class="note">Остаток не обновится — впиши 4 последние цифры карты в «Доступно на картах».</p>' : '');
}
async function processQuick() {
  if (S.quickBusy || !GH.cred) return;
  S.quickBusy = true;
  try {
    const r = await GH.req('GET', GH.base() + '/issues?state=open&per_page=50&sort=created&direction=asc');
    if (!r.ok) { S.quickErr = r.status; return; }
    S.quickErr = null;
    const owner = String(GH.cred.owner || '').toLowerCase();
    const list = (await r.json()).filter(x => !x.pull_request && String(x.title || '').trim() === QUICK_TITLE && x.user && String(x.user.login || '').toLowerCase() === owner);
    if (!list.length) return;
    const recs = [], bals = {}, keep = [], close = [];
    for (const it of list) {
      const ts = Date.parse(it.created_at) || Date.now();
      const out = parseQuick(it.body || '', ts);
      close.push(it.number);
      if (out.ignore) continue;
      if (!out.recs || !out.recs.length) { keep.push({ n: it.number, ts, date: ds(new Date(ts)), text: maskRaw(smsClean(it.body)).slice(0, 600) }); continue; }
      out.recs.forEach((x, i) => { x.qf = 'issue:' + it.number + (i ? '/' + i : ''); x.id = rid(); recs.push(x); });
      if (out.bal && (!bals[out.bal.id] || bals[out.bal.id].ts < out.bal.ts)) bals[out.bal.id] = out.bal;
    }
    const byMonth = {};
    recs.forEach(x => { (byMonth[monthKey(x.date)] = byMonth[monthKey(x.date)] || []).push(x); });
    let added = 0, merged = 0, sum = 0;
    for (const mk of Object.keys(byMonth)) {
      let a = 0, m = 0, sm = 0;
      const next = await write('money/' + mk + '.json', d => {
        d.items = Array.isArray(d.items) ? d.items : []; a = 0; m = 0; sm = 0;
        for (const x of byMonth[mk]) {
          if (d.items.some(y => y.qf === x.qf)) continue;
          if (mergeSmsInto(d.items, x)) { m++; continue; }
          d.items.push(x); a++; if (x.kind === 'spend' || x.kind === 'cash') sm += x.amount;
        }
        return d;
      }, `Автозапись: ${byMonth[mk].length} ${plural(byMonth[mk].length, 'запись', 'записи', 'записей')}`, { items: [] });
      if (!next) return;
      S.money[mk] = next; added += a; merged += m; sum += sm;
    }
    const upd = Object.values(bals).filter(b => { const a = accounts().find(x => x.id === b.id && x.type === 'card'); return a && !(Number(a.ts) > b.ts); });
    if (upd.length) await writeConfig(cfg => { ((cfg.money || {}).accounts || []).forEach(a => { const b = upd.find(v => v.id === a.id); if (a.type === 'card' && b && !(Number(a.ts) > b.ts)) { a.balance = b.value; a.asOf = b.date; a.ts = b.ts + 1; } }); }, 'Автозапись: остаток по SMS');
    let kept = true;
    if (keep.length) kept = !!(await write('inbox/quick.json', d => { d.items = Array.isArray(d.items) ? d.items : []; keep.forEach(k => { if (!d.items.some(x => x.n === k.n)) d.items.push(k); }); return d; }, `Автозапись: не разобрал ${keep.length}`, { items: [] }));
    // закрываем только то, что сохранено; текст из issue стираем — он уже лежит в записи (с замаскированными номерами)
    for (const n of close) {
      if (!kept && keep.some(k => k.n === n)) continue;
      try { await GH.req('PATCH', GH.base() + '/issues/' + n, { state: 'closed', state_reason: 'completed', body: '' }); } catch (_) {}
    }
    cacheNow(); render();
    const bits = [];
    if (added) bits.push(`+${added} ${plural(added, 'запись', 'записи', 'записей')}${sum ? ' · ' + fmt(sum) + ' ' + curSym() : ''}`);
    if (merged) bits.push(`${merged} уже было — дополнил`);
    if (upd.length) bits.push('остаток обновлён');
    if (keep.length) bits.push(`${keep.length} не понял — уйдёт на разбор`);
    if (bits.length) toast('Автозапись: ' + bits.join(', '));
  } catch (e) { console.warn(e); }
  finally { S.quickBusy = false; }
}

/* ---------- money periods ---------- */
function pStartDay() { const p = Number(((S.config || {}).money || {}).periodStart || 1); return p >= 1 && p <= 28 ? p : 1; }
function periodOf(d) { const P = pStartDay(), x = pd(d); let m = x.getMonth(); if (x.getDate() < P) m -= 1; return ds(new Date(x.getFullYear(), m, P, 12)); }
function periodShift(start, n) { const x = pd(start); return ds(new Date(x.getFullYear(), x.getMonth() + n, x.getDate(), 12)); }
function periodEnd(start) { return addDays(periodShift(start, 1), -1); }
function periodLabel(start) {
  const x = pd(start);
  if (pStartDay() === 1) return MON_N[x.getMonth()] + ' ' + x.getFullYear();
  const e = pd(periodEnd(start));
  return `${x.getDate()} ${MON_S[x.getMonth()]} – ${e.getDate()} ${MON_S[e.getMonth()]}`;
}
function periodMonths(start) { const a = monthKey(start), b = monthKey(periodEnd(start)); return a === b ? [a] : [a, b]; }
function periodItems(start) {
  const end = periodEnd(start);
  let out = [];
  for (const mk of periodMonths(start)) { const d = S.money[mk]; if (d && Array.isArray(d.items)) out = out.concat(d.items.filter(x => x.date >= start && x.date <= end && !demoBad((x.cat || '') + ' ' + x.name))); }
  return out;
}
function ensurePeriod() {
  const P = pStartDay();
  if (!S.period || S.periodP !== P) { S.period = periodOf(today()); S.periodP = P; }
}

/* ---------- loading ---------- */
function setSync(text, isErr) { const el = $('#sync'); el.textContent = text || ''; el.classList.toggle('err', !!isErr); }
function syncLabel() { return S.lastLoad ? 'обновлено в ' + hhmm(new Date(S.lastLoad)) : ''; }
function errText(e) {
  const c = e && e.code;
  if (c === 'offline') return 'Нет связи. Показаны сохранённые данные.';
  if (c === 'auth') return 'Ключ не подошёл или истёк. Подключись заново.';
  if (c === 'forbidden') return 'Нет прав на запись. Проверь права ключа: Contents — Read and write.';
  if (c === 'notfound') return 'Репозиторий не найден. Проверь имя и доступ ключа.';
  if (c === 'conflict') return 'Данные только что изменились. Обнови и повтори.';
  return 'GitHub не ответил. Попробуй ещё раз.';
}
function applyData(d) {
  if ('config' in d) S.config = d.config || null;
  if (d.lessons) S.lessons = Array.isArray(d.lessons.lessons) ? d.lessons.lessons : [];
  if (d.plan) { S.studyDays = d.plan.studyDays || {}; S.sportMoves = d.plan.sportMoves || {}; S.sportExtra = Array.isArray(d.plan.sportExtra) ? d.plan.sportExtra : []; S.duties = d.plan.duties || {}; S.absences = Array.isArray(d.plan.absences) ? d.plan.absences : []; S.studyLog = Array.isArray(d.plan.studyLog) ? d.plan.studyLog : []; S.dayOrder = d.plan.dayOrder || {}; }
  if (d.body) S.body = d.body && d.body.weight ? d.body : { weight: {} };
  if (d.quarters) S.quarters = d.quarters;
  if (d.english) S.english = d.english;
  if (d.benefits) S.benefits = d.benefits;
  if (d.shop && !S.shopBusy) { S.shop = d.shop; LS.set('bj-shop', S.shop); }
  if (d.books) S.books = d.books;
  if (d.pages) S.pages = Array.isArray(d.pages.pages) ? d.pages.pages : [];
  if (d.deals) S.deals = d.deals && Array.isArray(d.deals.deals) ? d.deals : { deals: [] };
  if (d.quiz) S.quiz = d.quiz && Array.isArray(d.quiz.quizzes) ? d.quiz : { quizzes: [] };
  if (d.exercises) S.ex = d.exercises && Array.isArray(d.exercises.items) ? d.exercises : { cats: [], items: [], complexes: [] };
  if (d.ideas) S.ideas = Array.isArray(d.ideas.ideas) ? d.ideas.ideas : [];
  if (d.sleep) S.sleep = d.sleep && d.sleep.days ? d.sleep : { days: {} };
  if (d.curriculum) S.curriculum = d.curriculum && Array.isArray(d.curriculum.blocks) ? d.curriculum : { blocks: [] };
  if (d.learned) S.learned = d.learned.map || {};
  if (d.events) S.events = Array.isArray(d.events.events) ? d.events.events : [];
  if (d.recipes) S.recipes = Array.isArray(d.recipes.recipes) ? d.recipes.recipes : [];
  if (d.meals) S.meals = d.meals && d.meals.days ? d.meals : { days: {} };
  if (d.requests) S.requests = Array.isArray(d.requests.requests) ? d.requests.requests : [];
  if (d.reviews) S.reviews = Array.isArray(d.reviews.reviews) ? d.reviews.reviews : [];
  if (d.portfolio) S.portfolio = d.portfolio;
  if (d.money) S.money = Object.assign({}, S.money, d.money);
  if (d.workouts) S.workouts = Object.assign({}, S.workouts, d.workouts);
  if (Array.isArray(d.inbox)) S.inbox = d.inbox;
}
function cacheNow() {
  const snap = { config: S.config, lessons: { lessons: S.lessons }, plan: { studyDays: S.studyDays, sportMoves: S.sportMoves, sportExtra: S.sportExtra, duties: S.duties, absences: S.absences, studyLog: S.studyLog, dayOrder: S.dayOrder }, body: S.body, quarters: S.quarters, english: S.english, benefits: S.benefits, shop: S.shop, books: S.books, exercises: S.ex, quiz: S.quiz, pages: { pages: S.pages || [] }, deals: S.deals || { deals: [] }, learned: { map: S.learned }, events: { events: S.events }, recipes: { recipes: S.recipes }, meals: S.meals, requests: { requests: S.requests }, ideas: { ideas: S.ideas }, reviews: { reviews: S.reviews }, portfolio: S.portfolio, sleep: S.sleep, curriculum: S.curriculum, money: S.money, workouts: S.workouts, inbox: S.inbox, ts: S.lastLoad };
  if (LS.set('bj-cache', snap)) return;
  LS.del('bj-docs');
  if (LS.set('bj-cache', snap)) return;
  snap.requests = { requests: (S.requests || []).slice(-100) };
  snap.ideas = { ideas: (S.ideas || []).slice(-80) };
  LS.set('bj-cache', snap);
}
async function fetchMonths(prefix, keys, empty) {
  const res = await Promise.all(keys.map(k => readDoc(prefix + k + '.json')));
  const out = {};
  keys.forEach((k, i) => { out[k] = res[i] || clone(empty); });
  return out;
}
async function loadAll(quiet) {
  if (S.loading || !GH.cred) return;
  S.loading = true; $('#btn-refresh').classList.add('busy');
  if (!quiet) setSync('обновляю…');
  S.skipRender = false;
  try {
    if (queueCount()) await flushQueue();
    GH.changed = 0;
    GH.info().then(j => { if (j && j.private === false) { toast('Внимание: репозиторий с данными стал открытым! Сделай его приватным.'); setSync('Репозиторий с данными открытый — сделай приватным', true); } }).catch(() => {});
    const [config, lessons, plan, learned, events, inbox, recipes, meals, requests, ideas, sleep, curriculum, reviews, portfolio, body, qgoals, english, benefits, shop, booksDoc, exDoc, quizDoc, pagesDoc, dealsDoc] = await Promise.all([
      readDoc('config.json'), readDoc('lessons.json'), readDoc('plan.json'), readDoc('learned.json'), readDoc('events.json'), Promise.all([GH.list('inbox/photos'), GH.list('inbox/receipts')]).then(([a, b]) => a.concat(b)),
      readDoc('recipes.json'), readDoc('meals.json'), readDoc('requests.json'), readDoc('ideas.json'), readDoc('sleep.json'), readDoc('curriculum.json'), readDoc('reviews.json'), readDoc('portfolio.json'), readDoc('body.json'), readDoc('goals.json'), readDoc('english.json'), readDoc('benefits.json'), readDoc('shop.json'), readDoc('books.json'), readDoc('exercises.json'), readDoc('quiz.json'), readDoc('pages.json'), readDoc('deals.json')
    ]);
    const inboxNames = inbox.filter(f => f.type === 'file' && !/^\./.test(f.name)).map(f => f.name);
    const quietSame = S.ready && !GH.changed && !queueCount() && inboxNames.join('|') === (S.inbox || []).join('|');
    if (!quietSame) applyData({ config, lessons: lessons || { lessons: [] }, plan: plan || {}, learned: learned || {}, events: events || { events: [] }, recipes: recipes || { recipes: [] }, meals: meals || { days: {} }, requests: requests || { requests: [] }, ideas: ideas || { ideas: [] }, sleep: sleep || { days: {} }, curriculum: curriculum || { blocks: [] }, reviews: reviews || { reviews: [] }, portfolio: portfolio || { projects: [], artifacts: [] }, body: body || { weight: {} }, quarters: (qgoals && qgoals.quarters) || {}, english: english || { cards: {}, sessions: [] }, benefits: benefits || { items: {} }, shop: shop || { items: [] }, books: booksDoc || { books: [], progress: {}, listen: {} }, exercises: exDoc || { cats: [], items: [], complexes: [] }, quiz: quizDoc || { quizzes: [] }, inbox: inbox.filter(f => f.type === 'file' && !/^\./.test(f.name)).map(f => f.name), pages: pagesDoc || { pages: [] }, deals: dealsDoc || { deals: [] } });
    ensurePeriod();
    const mks = Array.from(new Set(periodMonths(S.period).concat([monthKey(today())])));
    const wks = [monthKey(today()), monthShift(monthKey(today()), -1)];
    const [money, workouts] = await Promise.all([fetchMonths('money/', mks, { items: [] }), fetchMonths('workouts/', wks, { logs: {} })]);
    S.fresh = new Set(mks.map(k => 'money/' + k).concat(wks.map(k => 'workouts/' + k)));
    if (!quietSame || GH.changed) applyData({ money, workouts });
    S.skipRender = quietSame && !GH.changed;
    S.ready = true; S.lastLoad = Date.now();
    cacheNow();
    setSync(queueNote() || syncLabel());
    if (!$('#tab-lessons').hidden) { S.notes = S.notes || null; loadNotes(true); }
    processQuick();
    loadNews().then(() => { if (newsUnseen().length && !$('#tab-plan').hidden) renderTab('plan'); });
    checkNotesPushed();
    loadNotesDays();
    setTimeout(announceAchievements, 300);
  } catch (e) {
    if (e.code !== 'offline') console.warn(e);
    if (e.code === 'auth') showSetup('Ключ не подошёл или истёк. Вставь новый.');
    setSync(e.code === 'offline' && queueCount() ? queueNote() : errText(e), e.code !== 'offline');
  } finally {
    S.loading = false; $('#btn-refresh').classList.remove('busy');
    if (!S.skipRender) render(); else { renderClaudeBtn(); renderDayChip(); }
    S.skipRender = false;
    if (!chatPollT) chatPoll();
  }
}
// месяц считается свежим, только если в этой загрузке его уже скачали — иначе показывали бы старый кэш
async function ensureMoney(keys) {
  const miss = keys.filter(k => !S.fresh.has('money/' + k));
  if (!miss.length) return;
  try { applyData({ money: await fetchMonths('money/', miss, { items: [] }) }); miss.forEach(k => S.fresh.add('money/' + k)); }
  catch (e) { setSync(errText(e), true); miss.forEach(k => { if (!S.money[k]) S.money[k] = { items: [] }; }); }
}
async function ensureWorkouts(keys) {
  const miss = keys.filter(k => !S.fresh.has('workouts/' + k));
  if (!miss.length) return;
  try { applyData({ workouts: await fetchMonths('workouts/', miss, { logs: {} }) }); miss.forEach(k => S.fresh.add('workouts/' + k)); }
  catch (e) { miss.forEach(k => { if (!S.workouts[k]) S.workouts[k] = { logs: {} }; }); }
}

/* ---------- офлайн: очередь записей и слияние ---------- */
// Без сети запись применяется к сохранённой копии файла и ждёт в очереди.
// При появлении сети изменения накладываются на свежую версию с GitHub (трёхстороннее слияние: база → моё → их).
const OQ = {
  _mem: null,
  get() { return this._mem ? Object.assign({}, this._mem) : (LS.get('bj-queue') || {}); },
  set(q) {
    if (Object.keys(q).length) {
      this._mem = Object.assign({}, q);
      if (!LS.set('bj-queue', q)) {
        LS.del('bj-docs');
        LS.del('bj-cache');
        LS.set('bj-queue', q);
      }
    } else {
      this._mem = null;
      LS.del('bj-queue');
    }
  }
};
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const keyOf = x => isObj(x) && x.id != null ? 'id:' + x.id : 'j:' + JSON.stringify(x);
function merge3(base, local, remote) {
  if (same(local, base)) return remote;
  if (same(remote, base)) return local;
  if (isObj(base) && isObj(local) && isObj(remote)) {
    const out = {};
    for (const k of new Set(Object.keys(remote).concat(Object.keys(local), Object.keys(base)))) {
      const v = merge3(base[k], local[k], remote[k]);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  if (Array.isArray(local) && Array.isArray(remote)) {
    const b = Array.isArray(base) ? base : [];
    const bm = new Map(b.map(x => [keyOf(x), x])), lm = new Map(local.map(x => [keyOf(x), x])), rk = new Set(remote.map(keyOf));
    const out = [];
    for (const x of remote) {
      const k = keyOf(x);
      if (bm.has(k) && !lm.has(k)) { if (!same(bm.get(k), x)) out.push(x); continue; }
      out.push(lm.has(k) && bm.has(k) ? merge3(bm.get(k), lm.get(k), x) : lm.has(k) ? lm.get(k) : x);
    }
    for (const x of local) { const k = keyOf(x); if (!rk.has(k) && !bm.has(k)) out.push(x); }
    return out;
  }
  return local;
}
function queueCount() { const q = OQ.get(); return Object.values(q).reduce((a, e) => a + (e.n || 1), 0); }
function queueNote() { const n = queueCount(); return n ? `${S.offline ? 'без сети · ' : ''}${n} ${plural(n, 'изменение ждёт', 'изменения ждут', 'изменений ждут')} отправки` : ''; }
function kickFlush(ms) { clearTimeout(S.flushT); S.flushT = setTimeout(runFlush, ms == null ? 250 : ms); }
async function runFlush() {
  if (S.flushing) { S.flushAgain = true; return; }
  const ok = await flushQueue();
  if (ok && (S.flushAgain || queueCount())) { S.flushAgain = false; return kickFlush(50); }
  S.flushAgain = false;
  if (!queueCount()) setSync('сохранено в ' + hhmm(new Date()));
  else setSync(queueNote(), !S.offline);
}
function writeLocal(path, fn, msg, empty) {
  const q = OQ.get(), m = GH.docs[path];
  if (!q[path] && !m) return null;
  const baseText = q[path] ? q[path].base : (m.text != null ? m.text : JSON.stringify(empty || {}));
  const cur = JSON.parse(q[path] ? q[path].local : baseText);
  const next = fn(cur);
  if (next === undefined) return cur;
  q[path] = { base: baseText, local: JSON.stringify(next), msg: q[path] ? q[path].msg : msg, n: ((q[path] || {}).n || 0) + 1, empty: empty || {} };
  OQ.set(q);
  return next;
}
async function flushQueue() {
  const q = OQ.get(), paths = Object.keys(q);
  if (!paths.length || S.flushing || !GH.cred) return true;
  S.flushing = true; let ok = true;
  for (const p of paths) {
    const e = q[p];
    try {
      const base = JSON.parse(e.base), local = JSON.parse(e.local);
      await GH.mutate(p, remote => merge3(base, local, remote), (e.msg || 'Запись') + (e.n > 1 ? ` (+${e.n - 1})` : '') + (e.off ? ' (без сети)' : ''), e.empty);
      if (S.offline) { S.offline = false; }
      const q2 = OQ.get();
      if (q2[p] && q2[p].local === e.local) delete q2[p]; else if (q2[p]) { q2[p].base = e.local; q2[p].n = Math.max(1, (q2[p].n || 1) - (e.n || 1)); }
      OQ.set(q2);
    } catch (err) {
      ok = false;
      if (err.code === 'offline') {
        if (!S.offline) toast('Нет сети — сохранил на телефоне, отправлю при связи');
        S.offline = true;
        const q3 = OQ.get(); Object.values(q3).forEach(x => { x.off = true; }); OQ.set(q3);
        break;
      }
      console.warn(err);
      if (err.code === 'auth') { showSetup('Ключ не подошёл или истёк. Вставь новый.'); break; }
      if (!S.flushErrShown) { S.flushErrShown = true; toast('Не отправилось: ' + errText(err) + ' Повторю позже.'); setTimeout(() => { S.flushErrShown = false; }, 60000); }
    }
  }
  S.flushing = false;
  return ok;
}
// Чтение для экрана: свежая версия с GitHub плюс свои ещё не отправленные изменения.
async function readDoc(path) {
  const remote = await GH.getJSON(path), e = OQ.get()[path];
  if (!e) return remote;
  return merge3(JSON.parse(e.base), JSON.parse(e.local), remote == null ? clone(e.empty || {}) : remote);
}

/* ---------- writes ---------- */
// Запись сразу применяется к копии файла на телефоне (экран обновляется без ожидания),
// а на GitHub уходит в фоне — с тем же слиянием, что и офлайн-очередь.
async function write(path, fn, msg, empty) {
  NAV.ver++;
  if (GH.docs[path] || OQ.get()[path]) {
    const nx = writeLocal(path, fn, msg, empty);
    if (nx) { setSync(S.offline ? queueNote() : 'сохраняю…'); kickFlush(); return nx; }
  }
  S.pending++; setSync('сохраняю…');
  try {
    const next = await GH.mutate(path, fn, msg, empty);
    S.pending--;
    setSync(S.pending ? 'сохраняю…' : 'сохранено в ' + hhmm(new Date()));
    if (!S.pending && queueCount()) flushQueue().then(() => setSync(queueNote() || syncLabel()));
    return next || true;
  } catch (e) {
    S.pending--;
    if (e.code === 'offline') {
      const nx = writeLocal(path, fn, msg, empty);
      if (nx) { setSync(queueNote()); toast('Нет сети — сохранил на телефоне, отправлю при связи'); return nx; }
    }
    console.warn(e);
    if (e.code === 'auth') showSetup('Ключ не подошёл или истёк. Вставь новый.');
    setSync(errText(e), true);
    toast('Не сохранилось. ' + errText(e));
    return null;
  }
}
async function writePlan(fn, msg) {
  const next = await write('plan.json', p => { p.studyDays = p.studyDays || {}; p.sportMoves = p.sportMoves || {}; p.sportExtra = Array.isArray(p.sportExtra) ? p.sportExtra : []; fn(p); return p; }, msg, { studyDays: {}, sportMoves: {}, sportExtra: [] });
  if (next) { S.studyDays = next.studyDays; S.sportMoves = next.sportMoves; S.sportExtra = next.sportExtra || []; S.duties = next.duties || {}; S.absences = next.absences || []; S.studyLog = next.studyLog || []; S.dayOrder = next.dayOrder || {}; cacheNow(); render(); }
  return !!next;
}
async function writeIdeas(fn, msg) {
  const next = await write('ideas.json', d => { d.ideas = Array.isArray(d.ideas) ? d.ideas : []; fn(d.ideas); return d; }, msg, { ideas: [] });
  if (next) { S.ideas = next.ideas; cacheNow(); render(); }
  return !!next;
}
async function writeSleep(fn, msg) {
  const next = await write('sleep.json', d => { d.days = d.days || {}; fn(d.days); return d; }, msg, { days: {} });
  if (next) { S.sleep = next; cacheNow(); render(); }
  return !!next;
}
async function writeLessons(fn, msg) {
  const next = await write('lessons.json', d => { d.lessons = Array.isArray(d.lessons) ? d.lessons : []; fn(d.lessons); return d; }, msg, { lessons: [] });
  if (next) { S.lessons = next.lessons; cacheNow(); render(); }
  return !!next;
}
async function writeConfig(fn, msg) {
  const next = await write('config.json', c => { fn(c); return c; }, msg, {});
  if (next) { S.config = next; cacheNow(); render(); }
  return !!next;
}
async function writeEvents(fn, msg) {
  const next = await write('events.json', d => { d.events = Array.isArray(d.events) ? d.events : []; fn(d.events); return d; }, msg, { events: [] });
  if (next) { S.events = next.events; cacheNow(); render(); }
  return !!next;
}
async function writeRecipes(fn, msg) {
  const next = await write('recipes.json', d => { d.recipes = Array.isArray(d.recipes) ? d.recipes : []; fn(d.recipes); return d; }, msg, { recipes: [] });
  if (next) { S.recipes = next.recipes; cacheNow(); render(); }
  return !!next;
}
function stampMeal(day, meal) { day.t = day.t && typeof day.t === 'object' ? day.t : {}; day.t[meal] = hhmm(new Date()); }
async function writeMeals(fn, msg) {
  const next = await write('meals.json', d => { d.days = d.days || {}; fn(d.days); return d; }, msg, { days: {} });
  if (next) { S.meals = next; cacheNow(); render(); }
  return !!next;
}
async function writeRequests(fn, msg) {
  const next = await write('requests.json', d => { d.requests = Array.isArray(d.requests) ? d.requests : []; fn(d.requests); return d; }, msg, { requests: [] });
  if (next) { S.requests = next.requests; cacheNow(); render(); }
  return !!next;
}
async function writeMonth(mk, fn, msg) {
  const next = await write('money/' + mk + '.json', d => { d.items = fn(Array.isArray(d.items) ? d.items : []); return d; }, msg, { items: [] });
  if (next) { S.money[mk] = next; S.fresh.add('money/' + mk); cacheNow(); renderMoney(); }
  return !!next;
}
async function writeLearned(name, cat) {
  const next = await write('learned.json', d => { d.map = d.map || {}; d.map[norm(name)] = cat; return d; }, 'Категории: запомнил «' + name + '»', { map: {} });
  if (next) { S.learned = next.map; cacheNow(); }
}
function setMove(p, id, patch) {
  const cur = Object.assign({}, p.sportMoves[id] || {}, patch);
  Object.keys(cur).forEach(k => {
    const v = cur[k];
    if (v === undefined || v === null || v === '' || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length) || (Array.isArray(v) && !v.length)) delete cur[k];
  });
  if (Object.keys(cur).length) p.sportMoves[id] = cur; else delete p.sportMoves[id];
}

/* ---------- study planning ---------- */
const ord = l => { const o = Number(l.order != null ? l.order : l.n); return isNaN(o) ? 0 : o; };
function pendingSorted() { return S.lessons.filter(l => !l.done).sort((a, b) => ord(a) - ord(b) || (a.n || 0) - (b.n || 0)); }
function maxN() { return Math.max(10, ...S.lessons.map(l => Number(l.n) || 0)); }
function nextOrder() { return Math.max(0, ...S.lessons.map(ord)) + 1; }
function lessonTitle(L) { return 'Урок ' + L.n + (L.title ? ' · ' + L.title : ''); }
// Окна учёбы меняются, а прошлое — нет: study.slotHistory = [{until: "ГГГГ-ММ-ДД", slots}] — какие окна были по эту дату включительно.
function slotsOn(d) {
  const st = (S.config || {}).study || {}, h = Array.isArray(st.slotHistory) ? st.slotHistory.slice().sort((a, b) => a.until < b.until ? -1 : 1) : [];
  const old = h.find(x => d <= x.until);
  return old ? old.slots : st.slots;
}
// study.sportSlots = {"<день недели>": минуты} — окно в этот день, если в нём есть тренировка (не отменённая);
// без тренировки — обычное study.slots. Только для текущих окон (не для прошлых из slotHistory).
let spDaysCache = { moves: null, extra: null, cfg: null, set: null };
function sportDaysSet() {
  const c = spDaysCache;
  if (c.set && c.moves === S.sportMoves && c.extra === S.sportExtra && c.cfg === (S.config || {}).sport) return c.set;
  const t = today();
  const set = new Set(buildSport(addDays(t, -150), addDays(t, HORIZON + 90)).filter(i => i.state !== 'skipped').map(i => i.eff));
  spDaysCache = { moves: S.sportMoves, extra: S.sportExtra, cfg: (S.config || {}).sport, set };
  return set;
}
function studyCap(d, days) {
  days = days || S.studyDays;
  const st = (S.config || {}).study || {};
  const cur = slotsOn(d) || {}, k = String(dow(d));
  let base = Number(cur[k] || 0);
  if (cur === st.slots && st.sportSlots && st.sportSlots[k] != null && sportDaysSet().has(d)) base = Number(st.sportSlots[k]) || 0;
  const o = days[d];
  if (o && o.blocked) return { cap: 0, blocked: true, base };
  if (o && o.extra) return { cap: Number(o.extra), extra: true, base };
  return { cap: base, base };
}
function slotLabel(d, c) {
  if (c.extra || (((S.config || {}).study || {}).sportSlots || {})[String(dow(d))] != null) return dur(c.cap);
  const l = (((S.config || {}).study || {}).labels || {})[String(dow(d))];
  return l || dur(c.cap);
}
function excused(d) { return !!(dutyOn(d) || absenceOn(d) || ((S.studyDays || {})[d] || {}).auto === 'duty'); }
function activity(d) { return S.lessons.some(l => l.done === d || (Array.isArray(l.progressDates) && l.progressDates.includes(d))); }
function studyUsedToday(cap) {
  const t = today(); let used = 0;
  for (const l of S.lessons) {
    if (l.done === t) used += Number(l.need) || cap;
    else if (Array.isArray(l.progressDates) && l.progressDates.includes(t)) used += cap;
  }
  return used;
}
function buildStudy(days, endDate) {
  days = days || S.studyDays;
  const st = (S.config || {}).study || {};
  const t = today();
  let d = st.start && st.start > t ? st.start : t;
  const pending = pendingSorted().map(l => ({ key: l.id, doc: l, n: l.n, title: l.title || '', need: l.need ? Number(l.need) : null, rem: (Number(l.need) || 0) - (Number(l.progress) || 0), parts: 0 }));
  let nextN = maxN() + 1;
  const byDate = {}, first = {}, entries = [];
  let end = addDays(t, HORIZON);
  if (endDate && endDate > end) end = endDate;
  for (; d <= end; d = addDays(d, 1)) {
    const c = studyCap(d, days);
    if (c.blocked) { if (c.base > 0) (byDate[d] = byDate[d] || []).push({ blocked: true, date: d, cap: c.base }); continue; }
    // сегодняшнее окно уже занято уроком, который отмечен сегодня, — следующий урок не ставим поверх
    const cap = d === t ? c.cap - studyUsedToday(c.cap) : c.cap;
    if (cap <= 0) continue;
    if (!pending.length) { pending.push({ key: 'ph' + nextN, placeholder: true, n: nextN, title: '', need: null, rem: 0, parts: 0 }); nextN++; }
    const L = pending[0];
    L.parts++;
    const e = { date: d, L, cap, part: L.parts, extra: !!c.extra, last: false };
    if (L.need == null) { e.last = true; pending.shift(); }
    else { L.rem -= cap; if (L.rem <= 0) { e.last = true; pending.shift(); } }
    entries.push(e);
    (byDate[d] = byDate[d] || []).push(e);
    if (!first[L.key]) first[L.key] = d;
  }
  const tot = {};
  entries.forEach(e => { tot[e.L.key] = (tot[e.L.key] || 0) + 1; });
  entries.forEach(e => { e.total = tot[e.L.key]; });
  return { byDate, first, entries };
}
function studyTails(n) {
  const t = today(), st = ((S.config || {}).study || {}).start || t;
  const out = [];
  let d = addDays(t, -n); if (d < st) d = st;
  for (; d < t; d = addDays(d, 1)) { const c = studyCap(d); if (c.blocked || c.cap <= 0) continue; if (activity(d)) continue; out.push(d); }
  return out;
}

/* ---------- sport planning ---------- */
// template: {dow, key, alt?: [ключ А, ключ Б]} — варианты по очереди, неделя старта программы = первый
function altKey(tp, w, cfg) {
  if (!Array.isArray(tp.alt) || tp.alt.length < 2) return tp.key;
  const n = tp.alt.length, wi = Math.round(daysBetween(mondayOf(cfg.start), w) / 7);
  return tp.alt[((wi % n) + n) % n];
}
function buildSport(fromD, toD) {
  const cfg = (S.config || {}).sport || {};
  const t = today();
  const from = fromD || addDays(t, -35), to = toD || addDays(t, HORIZON + 8);
  const list = [];
  if (!cfg.start || !Array.isArray(cfg.template)) return list;
  // график менялся: sport.history = [{until, template}] — каким он был по эту дату включительно; прошлые недели не перестраиваются
  const hist = (Array.isArray(cfg.history) ? cfg.history : []).filter(h => h && h.until && Array.isArray(h.template)).sort((a, b) => a.until < b.until ? -1 : 1);
  const tplOn = d => { const h = hist.find(x => d <= x.until); return h ? h.template : cfg.template; };
  const tpls = [cfg.template].concat(hist.map(h => h.template));
  for (let w = mondayOf(from < cfg.start ? cfg.start : from); w <= to; w = addDays(w, 7)) {
    for (const tpl of tpls) for (const tp of tpl) {
      const orig = addDays(w, (Number(tp.dow) + 6) % 7);
      if (orig < cfg.start || tplOn(orig) !== tpl) continue;
      const key = altKey(tp, w, cfg);
      const s = (cfg.sessions || {})[key];
      if (!s) continue;
      const id = orig + '_' + key;
      const ov = S.sportMoves[id] || {};
      const inst = { id, key, orig, eff: ov.movedTo || orig, state: ov.state || null, note: ov.note || '', kind: s.kind, title: s.title || key, sub: s.sub || '', ov };
      if (ov.as && cfg.sessions[ov.as]) { inst.title = cfg.sessions[ov.as].title; inst.sub = 'вместо: ' + (s.title || key); inst.replaced = true; }
      else if (Array.isArray(ov.custom) && ov.custom.length) { inst.title = 'Своя тренировка'; inst.sub = ov.custom.join(' · '); inst.replaced = true; }
      list.push(inst);
    }
  }
  for (const x of S.sportExtra || []) {
    const ov = S.sportMoves[x.id] || {};
    const eff = ov.movedTo || x.date;
    if ((x.date < from || x.date > to) && (eff < from || eff > to)) continue;
    const s = (cfg.sessions || {})[x.key];
    const inst = { id: x.id, key: x.key, orig: x.date, eff, state: ov.state || null, note: ov.note || '', kind: s ? s.kind : 'other', title: s ? (s.title || x.key) : 'Своя тренировка', sub: s ? (s.sub || '') : '', ov, extra: true };
    if (ov.as && cfg.sessions[ov.as]) { inst.title = cfg.sessions[ov.as].title; inst.sub = 'вместо: ' + inst.title; inst.replaced = true; }
    else if (Array.isArray(ov.custom) && ov.custom.length) { inst.title = 'Своя тренировка'; inst.sub = ov.custom.join(' · '); inst.replaced = !!s; }
    inst.sub = (inst.sub ? inst.sub + ' · ' : '') + 'добавлена';
    list.push(inst);
  }
  return list;
}
function findInst(id) {
  let i = S.sportList.find(x => x.id === id);
  if (!i && /^\d{4}-\d{2}-\d{2}_/.test(id || '')) { const o = id.slice(0, 10); i = buildSport(addDays(o, -7), addDays(o, 7)).find(x => x.id === id); if (i) S.sportList.push(i); }
  return i || null;
}
function itemsToBlocks(items) { return (items || []).map(t => ({ ex: [{ name: String(t), log: 'check' }] })); }
function sessionFor(i) {
  const ses = ((S.config || {}).sport || {}).sessions || {};
  const ov = i.ov || {};
  let key = i.key, title = ses[i.key] ? ses[i.key].title : i.key, blocks, replaced = null;
  if (Array.isArray(ov.custom) && ov.custom.length) {
    blocks = ov.custom.map(n => ({ sets: 3, ex: [{ name: n, log: 'wr' }] }));
    title = 'Своя тренировка'; replaced = 'custom';
  } else {
    if (ov.as && ses[ov.as]) { key = ov.as; title = ses[ov.as].title; replaced = 'as'; }
    const s = ses[key] || {};
    blocks = clone(s.blocks || itemsToBlocks(s.items));
  }
  const swap = ov.swap || {};
  blocks.forEach((b, bi) => (b.ex || []).forEach((x, ei) => { const k = bi + '.' + ei; if (swap[k]) { x.orig = x.name; x.name = swap[k]; x.swapped = true; } }));
  return { key, title, blocks, replaced, note: (ses[key] || {}).note || '' };
}
// «Чистые» дни (config.restDays, номера дней JS: 6 = суббота): без учёбы и спорта, автопереносы туда не ставятся.
// Перенести вручную на конкретную дату по-прежнему можно.
function restDay(d) { const r = (S.config || {}).restDays; return Array.isArray(r) && r.map(Number).includes(dow(d)); }
function planMove(inst, target) {
  const list = S.sportList, t = today();
  const occ = (d, excl, virt) => list.filter(i => i.eff === d && i.state !== 'skipped' && !excl.includes(i.id)).concat(virt.filter(v => v.eff === d));
  const weekEnd = i => addDays(mondayOf(i.orig), 6);
  const find = (i, from, excl, virt) => {
    for (let d = from, k = 0; k < 14; d = addDays(d, 1), k++) {
      if (i.kind !== 'strength' && d > weekEnd(i)) return null;
      if (dutyOn(d) || restDay(d)) continue;
      const o = occ(d, excl, virt);
      if (!o.length) return { date: d };
      if (i.kind === 'strength' && o.every(x => x.kind !== 'strength')) return { date: d, bump: o.find(x => x.id) || null };
    }
    return null;
  };
  let res;
  if (target) {
    const o = occ(target, [inst.id], []);
    res = { date: target };
    if (inst.kind === 'strength') { const c = o.find(x => x.kind !== 'strength'); if (c) res.bump = c; }
  } else {
    let from = addDays(inst.eff, 1); if (from < t) from = t;
    res = find(inst, from, [inst.id], []);
    if (!res) return null;
  }
  if (res.bump) {
    const b = res.bump;
    let from = addDays(b.eff, 1); if (from < t) from = t;
    if (from <= res.date) from = addDays(res.date, 1);
    const bt = find(b, from, [inst.id, b.id], [{ eff: res.date, kind: inst.kind }]);
    res.bumpTo = bt ? bt.date : null;
  }
  return res;
}

/* ---------- workout logs ---------- */
function logFor(i) { const w = S.workouts[monthKey(i.eff)]; return (w && w.logs && w.logs[i.id]) || null; }
// Новый зал (sport.gym.since): у силовых упражнений «прошлый раз», шаг и подсказки — только по тренировкам с этой даты
function gymSince(name) {
  const sp = (S.config || {}).sport || {}, g = sp.gym; if (!g || !g.since) return '';
  const strength = Object.values(sp.sessions || {}).some(s => s && s.kind === 'strength' && (s.blocks || []).some(b => b.type !== 'Круг' && (b.ex || []).some(x => x.name === name)));
  return strength ? g.since : '';
}
function prevSets(key, name, before) {
  let best = null; const since = gymSince(name);
  for (const mk of Object.keys(S.workouts)) {
    const logs = (S.workouts[mk] || {}).logs || {};
    for (const id of Object.keys(logs)) {
      const L = logs[id];
      if (!L || !(L.date < before) || (since && before >= since && L.date < since)) continue;
      for (const b of L.blocks || []) for (const x of b.ex || []) {
        if (x.name === name && Array.isArray(x.sets) && x.sets.some(s => s && (s.w != null || s.r != null))) {
          if (!best || L.date > best.date) best = { date: L.date, sets: x.sets };
        }
      }
    }
  }
  return best;
}
const exSets = (x, b) => Number(x.sets || b.sets || 3);
const nowT = () => { const d = new Date(); return hhmm(d) + ':' + pad(d.getSeconds()); };
// шаг веса по истории упражнения: самая маленькая разница между весами, от 1 до 5 кг (по умолчанию 2,5; гантели — 2)
function wStep(name) {
  const g = ((S.config || {}).sport || {}).gym || {}, fixed = Number((g.steps || {})[name]);
  if (fixed > 0) return fixed;
  const ws = new Set(), since = gymSince(name);
  for (const mk of Object.keys(S.workouts)) for (const L of Object.values((S.workouts[mk] || {}).logs || {})) for (const b of (L && L.blocks) || []) for (const x of b.ex || []) {
    if (since && L.date < since) continue;
    if (x.name !== name || !Array.isArray(x.sets)) continue;
    x.sets.forEach(s => { if (s && s.w > 0) ws.add(Number(s.w)); (s && s.drops || []).forEach(d => { if (d && d.w > 0) ws.add(Number(d.w)); }); });
  }
  const v = Array.from(ws).sort((a, b) => a - b); let m = Infinity;
  for (let k = 1; k < v.length; k++) m = Math.min(m, Math.round((v[k] - v[k - 1]) * 100) / 100);
  // гантели у Олега идут через 2 кг (20, 22, 24…)
  if (/гантел/i.test(name)) return 2;
  return isFinite(m) && m > 0 ? Math.max(1, Math.min(5, m)) : 2.5;
}
function wkSrc(i) {
  const log = logFor(i), draft = LS.get('bj-draft-' + i.id);
  return { log, draft, src: (draft && draft.blocks) || (log && log.blocks) || null };
}
const exKey = (bi, ei) => bi + '-' + ei;
function exRows(c, x, b, bi, ei, v) {
  return Math.max(exSets(x, b), (v && Array.isArray(v.sets) ? v.sets.length : 0), (c.rows || {})[exKey(bi, ei)] || 0);
}
function stepper(id, val, ph, mode, label, k, f) {
  return `<span class="stp"><button type="button" class="sb" data-action="stp" data-k="${k}" data-f="${f}" data-d="-1" aria-label="${esc(label)}: меньше">−</button><input id="${id}" inputmode="${mode}" value="${esc(val)}" placeholder="${esc(ph)}" aria-label="${esc(label)}"><button type="button" class="sb" data-action="stp" data-k="${k}" data-f="${f}" data-d="1" aria-label="${esc(label)}: больше">+</button></span>`;
}
// порядок упражнений в тренировке: по программе или как Олег перетащил (черновик — в браузере, после сохранения — order в логе)
function wkOrder(i, ses) {
  const n = ses.blocks.length, ok = a => Array.isArray(a) && a.length === n && new Set(a).size === n && a.every(x => Number.isInteger(x) && x >= 0 && x < n);
  const ls = LS.get('bj-wkord-' + i.id), log = logFor(i);
  if (ok(ls)) return ls.slice();
  if (log && ok(log.order)) return log.order.slice();
  return ses.blocks.map((_, k) => k);
}
// подсказка у тренажёра: с чего начинал в прошлый раз (первый подход) и как шли остальные
function prevHint(x, before) {
  if (x.log !== 'wr' && x.log !== 'r') return '';
  const p = prevSets(null, x.name, before); if (!p) return '';
  const n = v => String(v).replace('.', ',');
  if (x.lr) {
    const list = p.sets.filter(s => s && (s.w != null || s.rL != null || s.rR != null || s.r != null));
    if (!list.length) return '';
    const oneLR = s => (s.w != null ? n(s.w) + ' кг × ' : '') + (s.rL != null || s.rR != null ? (s.rL != null ? s.rL : '–') + '/' + (s.rR != null ? s.rR : '–') : (s.r != null ? s.r : ''));
    const first = list[0], rest = list.slice(1).map(oneLR);
    return `<span class="ex-prev">Прошлый раз, ${esc(dm(p.date))}: начал с <b>${esc(oneLR(first))}</b>${rest.length ? ' · дальше ' + esc(rest.join(', ')) : ''}</span>`;
  }
  const one = s => s.w != null ? n(s.w) + (s.r != null ? ' × ' + s.r : ' кг') : (s.r != null ? s.r + ' повт' : '');
  const list = p.sets.filter(s => s && (s.w != null || s.r != null));
  if (!list.length) return '';
  const first = list[0], rest = list.slice(1).map(one);
  return `<span class="ex-prev">Прошлый раз, ${esc(dm(p.date))}: начал с <b>${esc(x.log === 'wr' && first.w != null ? n(first.w) + ' кг' : one(first))}</b>${x.log === 'wr' && first.w != null && first.r != null ? ' × ' + first.r : ''}${rest.length ? ' · дальше ' + esc(rest.join(', ')) : ''}</span>`;
}
// История упражнения по тренировкам (новые первыми): только рабочие подходы с весом/повторами, без дропов.
function exHistory(name, before, n) {
  const out = [], since = gymSince(name);
  for (const mk of Object.keys(S.workouts)) for (const L of Object.values((S.workouts[mk] || {}).logs || {})) {
    if (!L || !(L.date < before) || (since && before >= since && L.date < since)) continue;
    for (const b of L.blocks || []) for (const x of b.ex || []) {
      if (x.name !== name || !Array.isArray(x.sets)) continue;
      const sets = x.sets.filter(st => st && (Number(st.r) > 0)).map(st => ({ w: Number(st.w) > 0 ? Number(st.w) : null, r: Number(st.r) }));
      if (sets.length) out.push({ date: L.date, sets });
    }
  }
  return out.sort((a, b) => a.date < b.date ? 1 : -1).slice(0, n || 3);
}
// лучший подход тренировки: самый тяжёлый вес, на нём — больше всего повторов
function topSet(sets) {
  const ws = sets.filter(st => st.w != null);
  if (!ws.length) return { w: null, r: Math.max(...sets.map(st => st.r)) };
  const w = Math.max(...ws.map(st => st.w));
  return { w, r: Math.max(...ws.filter(st => st.w === w).map(st => st.r)) };
}
const better = (a, b) => (a.w || 0) > (b.w || 0) || ((a.w || 0) === (b.w || 0) && a.r > b.r);
// Автопрогрессия (двойная): дошёл до верха диапазона повторов на самом тяжёлом подходе — добавь вес;
// провалился ниже низа — сбавь; иначе — тот же вес и +1 повтор. Три тренировки без прогресса — лёгкая неделя.
function progTip(x, before, blockType) {
  if (blockType === 'Круг' || (x.log !== 'wr' && x.log !== 'r')) return '';
  const h = exHistory(x.name, before, 3); if (!h.length) return '';
  const last = topSet(h[0].sets), n = v => String(Math.round(v * 100) / 100).replace('.', ',');
  const high = h[0].sets.every(st => st.r >= 15), lo = high ? 15 : 8, hi = high ? 20 : 12; // пирамида: лёгкий первый подход на 15+ — ещё не «многоповторка»
  let tip;
  if (x.log === 'r' || last.w == null) tip = `сегодня: <b>${last.r + 1}+ повторов</b> в лучшем подходе (было ${last.r})`;
  else {
    const step = wStep(x.name);
    if (last.r >= hi) tip = `сегодня: <b>${n(last.w + step)} кг</b> на тяжёлом подходе — в прошлый раз ${last.r} повторов на ${n(last.w)} — диапазон ${lo}–${hi} пройден`;
    else if (last.r < lo - 2) tip = `сегодня: <b>${n(Math.max(step, last.w - step))} кг</b> или держи ${n(last.w)} — было всего ${last.r} повторов`;
    else tip = `сегодня: <b>${n(last.w)} кг × ${last.r + 1}+</b> — добивай повторы до ${hi}, потом вес`;
  }
  if (h.length >= 3) {
    const t = h.map(o => topSet(o.sets));
    if (!better(t[0], t[1]) && !better(t[1], t[2])) tip += ' · 3 тренировки без прогресса: сделай лёгкую неделю (−10% веса) или замени упражнение';
  }
  return `<span class="ex-prog">↗ ${tip}</span>`;
}
function workoutSetDone(x, s) {
  if (!s) return false;
  if (x && x.lr) return s.rL != null || s.rR != null || s.r != null;
  return s.r != null;
}
function workoutProgressStats(i, ses) {
  if (!i || !ses) return { done: 0, total: 0, pct: 0 };
  const { src } = wkSrc(i);
  let done = 0, total = 0;
  (ses.blocks || []).forEach((b, bi) => {
    const sb = (src && src[bi]) || null;
    if (b.type === 'Круг' && ses.replaced !== 'custom') {
      total++;
      const oldNote = (sb && sb.note) || (sb && Array.isArray(sb.ex) ? sb.ex.map(x => x && x.note).filter(Boolean).join('') : '');
      if ((sb && sb.done) || String(oldNote || '').trim()) done++;
      return;
    }
    (b.ex || []).forEach((x, ei) => {
      const v = (sb && sb.ex && sb.ex[ei]) || null;
      if (x.log === 'wr' || x.log === 'r') {
        const n = Math.max(exSets(x, b), (v && Array.isArray(v.sets) ? v.sets.length : 0));
        for (let r = 0; r < n; r++) {
          total++;
          if (workoutSetDone(x, v && v.sets && v.sets[r])) done++;
        }
      } else if (x.log === 'check') { total++; if (v && v.done) done++; }
      else if (x.log === 'note') { total++; if (v && v.note && String(v.note).trim()) done++; }
    });
  });
  return { done, total, pct: total ? Math.round(done / total * 100) : 0 };
}
function blocksHaveAnyValue(blocks, includeCx) {
  if (!Array.isArray(blocks)) return false;
  for (const b of blocks) {
    if (!b) continue;
    if (b.type === 'Круг') {
      if (b.done || (b.note && String(b.note).trim())) return true;
      if (includeCx && b.cxTouched) return true;
      continue;
    }
    for (const x of b.ex || []) {
      if (!x) continue;
      if (x.done) return true;
      if (x.note && String(x.note).trim()) return true;
      if (Array.isArray(x.sets)) {
        for (const s of x.sets) {
          if (!s) continue;
          if (s.w != null || s.r != null || s.rL != null || s.rR != null) return true;
          if (Array.isArray(s.drops) && s.drops.some(d => d && (d.w != null || d.r != null))) return true;
        }
      }
    }
  }
  return false;
}
// Тренировка считается начатой после первого введённого значения и остаётся сверху, пока не завершена
function workoutHasAnyValue(i) {
  if (!i || i.state) return false;
  const draft = LS.get('bj-draft-' + i.id);
  if (draft && blocksHaveAnyValue(draft.blocks, !!draft.touched)) return true;
  const log = logFor(i);
  if (log && blocksHaveAnyValue(log.blocks, false)) return true;
  return false;
}
function wkRoot() {
  const sh = $('#sheet');
  if (sh && !sh.hidden) { const w = sh.querySelector('#wk'); if (w) return w; }
  const ds = document.getElementById('deck-stage');
  return (ds && ds.querySelector('#wk')) || document.getElementById('wk');
}
function wkEl(id) {
  const r = wkRoot();
  if (r) { const el = r.querySelector('#' + CSS.escape(id)); if (el) return el; }
  return document.getElementById(id);
}
function activeSportCtx(wantId) {
  const sh = $('#sheet');
  if (sh && !sh.hidden && S.cur && S.cur.type === 'sport' && (!wantId || S.cur.id === wantId)) return S.cur;
  if (S.inlineSport && (!wantId || S.inlineSport.id === wantId)) return S.inlineSport;
  if (S.cur && S.cur.type === 'sport' && (!wantId || S.cur.id === wantId)) return S.cur;
  return null;
}
function syncInlineSportChrome(id, done, total) {
  const card = document.querySelector(`.dc-card.dc-sport[data-sport-card="${CSS.escape(id)}"]`);
  if (!card) return;
  const i = findInst(id);
  const ses = (S.inlineSport && S.inlineSport.id === id && S.inlineSport.ses) || (i ? sessionFor(i) : null);
  if (done == null || total == null) {
    const p = i && ses ? workoutProgressStats(i, ses) : { done: 0, total: 0, pct: 0 };
    done = p.done; total = p.total;
  }
  const pct = total ? Math.round(done / total * 100) : 0;
  const active = i ? workoutHasAnyValue(i) : false;
  card.classList.toggle('is-active', active);
  card.classList.toggle('is-complete', total > 0 && done >= total);
  const topProg = card.querySelector('.dc-wk-top .wk-prog');
  if (topProg) {
    topProg.classList.toggle('is-complete', total > 0 && done >= total);
    topProg.innerHTML = `<span class="wp-bar"><i style="width:${pct}%"></i></span><span class="wp-t">${done} из ${total}</span>`;
  }
  const badgeSlot = card.querySelector('[data-sp-badge]');
  if (badgeSlot && i && !i.state) {
    badgeSlot.innerHTML = active
      ? `<span class="dc-live"><span class="live-dot" aria-hidden="true"></span>Идёт · ${done}/${total}</span>`
      : (total ? `<span class="dc-cnt">${done}/${total}</span>` : '');
  }
  const colBtn = card.querySelector('[data-action="sport-collapse"]');
  if (colBtn) colBtn.hidden = active;
  const tab = document.querySelector(`#deck-tabs .dt-tab[data-card="sport-${CSS.escape(id)}"]`);
  if (tab) {
    const nEl = tab.querySelector('.dt-n');
    if (nEl) nEl.textContent = active ? `${done}/${total}` : (total ? String(total) : '');
    let dot = tab.querySelector('.live-dot');
    if (active && !dot) {
      dot = document.createElement('span'); dot.className = 'live-dot'; dot.setAttribute('aria-hidden', 'true');
      tab.insertBefore(dot, tab.firstChild);
    } else if (!active && dot) dot.remove();
  }
}
function workoutForm(i, ses) {
  const c = activeSportCtx(i.id) || { rows: {}, times: {} };
  c.rows = c.rows || {}; c.times = c.times || {};
  const { log, draft, src } = wkSrc(i);
  const val = (bi, ei) => (src && src[bi] && src[bi].ex && src[bi].ex[ei]) || null;
  // время подходов из сохранённого
  if (src) src.forEach((b, bi) => (b.ex || []).forEach((x, ei) => (x.sets || []).forEach((s, r) => { const k = bi + '-' + ei + '-' + (r + 1); if (s && s.t && !c.times[k]) c.times[k] = s.t; })));
  let prevDate = null;
  const anyOpen = ses.blocks.some((b, bi) => S.open.has('wk-' + i.id + '-' + bi));
  let firstOpen = -1;
  const ord = wkOrder(i, ses), moved = ord.some((x, k) => x !== k);
  const html = ord.map((bi, pos) => {
    const b = ses.blocks[bi];
    if (b.type === 'Круг' && ses.replaced !== 'custom') return cxBlockHtml(i, ses, b, bi, ord.slice(0, pos + 1).filter(z => ses.blocks[z].type === 'Круг').length, src);
    const ex = b.ex || [];
    const wrAll = ex.map((x, ei) => ({ x, ei, n: 0 })).filter(o => o.x.log === 'wr' || o.x.log === 'r');
    wrAll.forEach(o => { o.n = exRows(c, o.x, b, bi, o.ei, val(bi, o.ei)); });
    // в суперсете первым идёт упражнение, где подходов больше
    const order = ex.map((x, ei) => ({ x, ei, n: (wrAll.find(o => o.ei === ei) || {}).n || 0, ps: (x.log === 'wr' || x.log === 'r') ? exSets(x, b) : 0 })).sort((a, z) => z.ps - a.ps || a.ei - z.ei);
    const multi = ex.length > 1;
    const letter = new Map(order.map((o, k) => [o.ei, multi ? LET[k] : '']));
    const names = order.map(({ x, ei }) => `<div class="exl"><span class="let">${letter.get(ei)}</span><span class="rb"><span class="ex-name">${esc(x.name)}${x.swapped ? ' <span class="chip warn">замена</span>' : ''}</span>${x.hint ? `<span class="ex-hint">${esc(x.hint)}</span>` : ''}${prevHint(x, i.eff)}${progTip(x, i.eff, b.type)}${x.swapped && x.orig ? `<span class="ex-hint">по программе: ${esc(x.orig)}</span>` : ''}${(x.log === 'wr' || x.log === 'r') ? `<span class="ex-hint">${(wrAll.find(o => o.ei === ei) || {}).n} ${plural((wrAll.find(o => o.ei === ei) || {}).n, 'подход', 'подхода', 'подходов')}</span>` : ''}</span><span class="ex-acts">${exFind(x.name) ? `<button type="button" class="icon-btn sm ex-tech" data-action="ex-open" data-id="${esc(exFind(x.name).id)}" data-from="sport:${esc(i.id)}" aria-label="Техника: ${esc(x.name)}">${ico('play')}</button>` : ''}${ses.replaced === 'custom' ? '' : `<button type="button" class="icon-btn sm" data-action="ex-swap" data-b="${bi}" data-e="${ei}" aria-label="Заменить упражнение">⇄</button>`}</span></div>
      <div class="swap-form" id="swf-${bi}-${ei}" hidden><input id="swi-${bi}-${ei}" list="ex-dl" placeholder="Чем заменить (подсказки — из базы)" value="${esc(x.swapped ? x.name : '')}"><div class="two"><button type="button" class="btn sm" data-action="ex-swap-once" data-b="${bi}" data-e="${ei}">Только в этот раз</button><button type="button" class="btn sm" data-action="ex-swap-perm" data-b="${bi}" data-e="${ei}">В программе навсегда</button></div>${x.swapped ? `<button type="button" class="btn sm" data-action="ex-unswap" data-b="${bi}" data-e="${ei}">Вернуть по программе</button>` : ''}</div>`).join('');
    let body = '', filled = 0, total = 0;
    const wr = order.filter(o => o.x.log === 'wr' || o.x.log === 'r');
    if (wr.length) {
      const rounds = Math.max(...wr.map(o => o.n));
      for (let r = 1; r <= rounds; r++) {
        const inR = wr.filter(o => r <= o.n);
        body += '<div class="round">' + inR.map(o => {
          const v = val(bi, o.ei), s = (v && v.sets && v.sets[r - 1]) || {};
          const p = prevSets(ses.key, o.x.name, i.eff);
          if (p && (!prevDate || p.date > prevDate)) prevDate = p.date;
          const ps = (p && p.sets[r - 1]) || {};
          const k = bi + '-' + o.ei + '-' + r, lab = r + letter.get(o.ei), nm = o.x.name + ', подход ' + r;
          total++; if (workoutSetDone(o.x, s)) filled++;
          const rIn = stepper(`lg-${k}-r`, s.r != null ? s.r : '', ps.r != null ? ps.r : 'повт', 'numeric', nm + ', повторы', k, 'r');
          let row;
          if (o.x.lr) {
            const rlIn = stepper(`lg-${k}-rl`, s.rL != null ? s.rL : '', ps.rL != null ? ps.rL : 'Л', 'numeric', nm + ', повторы левой руки', k, 'rl');
            const rrIn = stepper(`lg-${k}-rr`, s.rR != null ? s.rR : '', ps.rR != null ? ps.rR : 'П', 'numeric', nm + ', повторы правой руки', k, 'rr');
            row = `<div class="set lr" data-k="${k}"><span class="sl">${lab}</span>${stepper(`lg-${k}-w`, s.w != null ? s.w : '', ps.w != null ? ps.w : 'кг', 'decimal', nm + ', вес', k, 'w')}<span class="u">×</span>${rlIn}<span class="u">/</span>${rrIn}</div>`;
          } else if (o.x.log === 'r') row = `<div class="set r" data-k="${k}"><span class="sl">${lab}</span>${rIn}<span class="u">повт</span></div>`;
          else row = `<div class="set" data-k="${k}"><span class="sl">${lab}</span>${stepper(`lg-${k}-w`, s.w != null ? s.w : '', ps.w != null ? ps.w : 'кг', 'decimal', nm + ', вес', k, 'w')}<span class="u">×</span>${rIn}<button type="button" class="sb drop" data-action="drop-add" data-k="${k}" aria-label="Добавить дроп-сет" title="Дроп-сет">↓<small>дроп</small></button></div>`;
          const drops = Array.isArray(s.drops) ? s.drops : [];
          const pd = Array.isArray(ps.drops) ? ps.drops : [];
          if (!o.x.lr) row += drops.map((dr, j) => { const kd = k + '-d' + j, pj = pd[j] || {}; return `<div class="set drop-row" data-k="${kd}"><span class="sl">↳</span>${stepper(`lg-${kd}-w`, dr && dr.w != null ? dr.w : '', pj.w != null ? pj.w : 'кг', 'decimal', nm + ', дроп, вес', kd, 'w')}<span class="u">×</span>${stepper(`lg-${kd}-r`, dr && dr.r != null ? dr.r : '', pj.r != null ? pj.r : 'повт', 'numeric', nm + ', дроп, повторы', kd, 'r')}<button type="button" class="sb" data-action="drop-del" data-k="${kd}" aria-label="Убрать дроп-сет">×</button></div>`; }).join('');
          return row;
        }).join('') + '</div>';
      }
      body += `<div class="set-add">${wr.map(o => `<button type="button" class="link-btn" data-action="set-add" data-bi="${bi}" data-ei="${o.ei}">+ подход${multi ? ' ' + letter.get(o.ei) : ''}</button>`).join('')}</div>`;
    }
    ex.forEach((x, ei) => {
      const v = val(bi, ei);
      if (x.log === 'check') { total++; if (v && v.done) filled++; body += `<label class="chk"><input type="checkbox" id="lg-${bi}-${ei}-c"${v && v.done ? ' checked' : ''}> ${multi ? letter.get(ei) + ': ' : ''}сделано</label>`; }
      else if (x.log === 'note') { total++; if (v && v.note) filled++; body += `<input class="note-in" id="lg-${bi}-${ei}-n" value="${esc((v && v.note) || '')}" placeholder="${esc(x.ph || 'заметка')}" aria-label="${esc(x.name)}">`; }
    });
    if (!wr.length) return `<div class="blk" data-bi="${bi}" data-sort-item>${b.type ? `<div class="blk-h">${esc(b.type)}</div>` : ''}${names}${body ? `<div class="sets">${body}</div>` : ''}</div>`;
    if (firstOpen < 0 && filled < total) firstOpen = bi;
    const key = 'wk-' + i.id + '-' + bi;
    const open = anyOpen ? S.open.has(key) : firstOpen === bi;
    if (!anyOpen && open) S.open.add(key);
    const title = (b.type || 'Упражнение') + (b.type ? ' ' + (ord.slice(0, pos + 1).filter(z => ses.blocks[z].type === b.type).length) : '');
    const shortNames = order.filter(o => o.x.log === 'wr' || o.x.log === 'r').map(o => o.x.name.split(/[ ,(]/)[0]).join(' · ');
    return `<details class="blk blk-f${filled >= total ? ' full' : ''}" data-bi="${bi}" data-k="${key}" data-sort-item${open ? ' open' : ''}><summary data-sort-handle><span class="bf-t">${esc(title)}</span><span class="bf-n">${esc(shortNames)}</span><span class="bf-c" data-c="${bi}">${filled}/${total}</span></summary>${names}<div class="sets">${body}</div></details>`;
  }).join('');
  const info = [];
  if (prevDate) info.push(`Серые цифры — прошлый раз, ${short(prevDate)}. «+» с пустого поля подставляет прошлое.`);
  if (moved) info.push('Порядок упражнений изменён.');
  info.push('Переставить упражнение — удерживай заголовок и тяни.');
  if (draft) info.push('Есть несохранённые подходы — они подставлены.');
  else if (log) info.push('Подходы сохранены ' + (log.ts ? hhmm(new Date(log.ts)) + ', ' : '') + short(log.date) + '.');
  const dl = exItems().length ? `<datalist id="ex-dl">${exItems().map(x => `<option value="${esc(x.name)}">`).join('')}</datalist>` : '';
  return `<div class="wk-prog" id="wk-prog"></div><div class="wk-list" data-sort="wk">${html}</div>` + dl + (info.length ? `<p class="note">${info.join(' ')}</p>` : '');
}
let lastWkDone = -1;
function wkProgress() {
  const box = wkRoot(); if (!box) return;
  let done = 0, total = 0;
  box.querySelectorAll('.blk').forEach(bl => {
    let bd = 0, bt = 0;
    if (bl.classList.contains('cxo')) {
      bt = 1;
      const ck = bl.querySelector('.cxo-chk input[type=checkbox]');
      const nt = bl.querySelector('.cxo-note');
      if ((ck && ck.checked) || (nt && nt.value.trim())) bd = 1;
      const cEl = bl.querySelector('.bf-c');
      if (cEl) {
        if (!cEl.dataset.def) cEl.dataset.def = cEl.textContent;
        cEl.textContent = bd ? '✓' : cEl.dataset.def;
      }
      bl.classList.toggle('full', bd >= bt);
      done += bd; total += bt;
      return;
    }
    // Прогресс-бар считает подход выполненным только после ввода повторений (а не веса)
    bl.querySelectorAll('.set:not(.drop-row)').forEach(row => {
      bt++;
      const repInputs = Array.from(row.querySelectorAll('input')).filter(x => /-(r|rl|rr)$/.test(x.id));
      const checkInputs = repInputs.length ? repInputs : Array.from(row.querySelectorAll('input'));
      if (checkInputs.some(x => x.value.trim() !== '')) bd++;
    });
    bl.querySelectorAll('input[type=checkbox]').forEach(x => { bt++; if (x.checked) bd++; });
    bl.querySelectorAll('.note-in').forEach(x => { bt++; if (x.value.trim()) bd++; });
    const cEl = bl.querySelector('.bf-c'); if (cEl) cEl.textContent = bd + '/' + bt;
    bl.classList.toggle('full', bt > 0 && bd >= bt);
    done += bd; total += bt;
  });
  const p = box.querySelector('#wk-prog') || document.getElementById('wk-prog');
  const pct = total ? Math.round(done / total * 100) : 0;
  if (p) {
    p.classList.toggle('is-complete', total > 0 && done >= total);
    p.innerHTML = `<span class="wp-bar"><i style="width:${pct}%"></i></span><span class="wp-t">${done} из ${total}</span>`;
    if (lastWkDone >= 0 && done !== lastWkDone) {
      const tEl = p.querySelector('.wp-t');
      if (tEl) { tEl.classList.remove('num-pop'); void tEl.offsetWidth; tEl.classList.add('num-pop'); }
    }
  }
  const inlineId = box.dataset && box.dataset.inlineSport;
  if (inlineId) syncInlineSportChrome(inlineId, done, total);
  lastWkDone = done;
}
function collectLog(ses) {
  let any = false;
  const c = activeSportCtx() || { times: {} };
  const num = id => { const el = wkEl(id); return el ? numOrNull(el.value) : null; };
  const inst = c.id ? findInst(c.id) : null;
  const blocks = ses.blocks.map((b, bi) => b.type === 'Круг' && wkEl(`cxp-${bi}-reps`) ? (() => {
    const cx = {}; CXP.forEach(([f]) => { const v = num(`cxp-${bi}-${f}`); if (v != null) cx[f] = v; });
    const noteEl = wkEl(`cxn-${bi}`), note = noteEl ? noteEl.value.trim() : '';
    const doneEl = wkEl(`cxd-${bi}`), done = !!(doneEl && doneEl.checked);
    if (Object.keys(cx).length || note || done) any = true;
    const ex = (b.ex || []).map(x => ({ name: x.name, log: 'cx' })).concat(cxOnce(inst).filter(o => o.bi === bi).map(o => ({ name: o.name, log: 'cx', once: true })));
    const o = { type: 'Круг', ex, cx }; if (b.title) o.title = b.title; if (note) o.note = note; if (done) o.done = true;
    if (c.cxTouched && c.cxTouched[bi]) o.cxTouched = true;
    return o;
  })() : ({ type: b.type || '', ex: (b.ex || []).map((x, ei) => {
    const o = { name: x.name, log: x.log || 'check' };
    if (o.log === 'wr' || o.log === 'r') {
      const sets = [];
      for (let r = 1; wkEl(`lg-${bi}-${ei}-${r}-r`) || wkEl(`lg-${bi}-${ei}-${r}-rl`); r++) {
        const k = `${bi}-${ei}-${r}`;
        const w = num(`lg-${k}-w`);
        const hasLr = !!wkEl(`lg-${k}-rl`);
        const rl = hasLr ? num(`lg-${k}-rl`) : null, rrh = hasLr ? num(`lg-${k}-rr`) : null;
        const rr = hasLr ? ((rl != null || rrh != null) ? (rl || 0) + (rrh || 0) : null) : num(`lg-${k}-r`);
        const drops = [];
        for (let j = 0; wkEl(`lg-${k}-d${j}-r`); j++) {
          const dw = num(`lg-${k}-d${j}-w`), dr = num(`lg-${k}-d${j}-r`);
          const d = {}; if (dw != null) d.w = dw; if (dr != null) d.r = dr; drops.push(d);
        }
        const keepDrops = drops.length && drops.some(d => d.w != null || d.r != null) ? drops : (drops.length ? drops : null);
        if (w == null && rr == null && rl == null && rrh == null && !keepDrops) sets.push(null);
        else {
          const s = {}; if (w != null) s.w = w; if (rr != null) s.r = rr;
          if (rl != null) s.rL = rl; if (rrh != null) s.rR = rrh;
          if (keepDrops) s.drops = keepDrops;
          if (w != null || rr != null) { any = true; s.t = (c.times || {})[k] || undefined; if (!s.t) delete s.t; }
          sets.push(s);
        }
      }
      while (sets.length && sets[sets.length - 1] == null) sets.pop();
      o.sets = sets;
    } else if (o.log === 'check') {
      const el = wkEl(`lg-${bi}-${ei}-c`); o.done = !!(el && el.checked); if (o.done) any = true;
    } else if (o.log === 'note') {
      const el = wkEl(`lg-${bi}-${ei}-n`); o.note = el ? el.value.trim() : ''; if (o.note) any = true;
    }
    return o;
  }) }));
  return { blocks, any };
}
function saveDraftNow(touched) {
  const c = activeSportCtx(); if (!c || !c.ses) return;
  clearTimeout(draftT);
  if (touched) c.touched = true;
  const prev = LS.get('bj-draft-' + c.id) || {};
  const lg = collectLog(c.ses);
  const wasActive = !!prev.touched;
  const isTouched = !!(touched || c.touched || prev.touched);
  // на сохранение драфта: пустые дропы оставляем, чтобы строка не пропала
  LS.set('bj-draft-' + c.id, { blocks: lg.blocks, touched: isTouched });
  if (isTouched) {
    if (!wasActive) { S.deckCard = 'sport-' + c.id; S.inlineOpen = c.id; }
    if (c.inline) syncInlineSportChrome(c.id);
    else S.dirty.add('plan');
  }
}
function markSetTime(k) {
  const c = activeSportCtx(); if (!c) return;
  const m = /^(\d+-\d+-\d+)/.exec(k || ''); if (!m) return;
  c.times = c.times || {};
  if (!c.times[m[1]]) c.times[m[1]] = nowT();
}
function rerenderWk() {
  const c = activeSportCtx(); if (!c) return;
  const i = findInst(c.id); if (!i) return;
  const box = wkRoot(); if (!box) return;
  box.innerHTML = workoutForm(i, c.ses);
  wkProgress();
  if (c.inline) wireCardScrollFades();
}
function stepBase(k, f) {
  const el = wkEl(`lg-${k}-${f}`); if (!el) return null;
  const m = /^(\d+)-(\d+)-(\d+)(?:-d(\d+))?$/.exec(k); if (!m) return null;
  const [, bi, ei, r, dj] = m;
  if (dj != null) {
    const main = numOrNull((wkEl(`lg-${bi}-${ei}-${r}-${f}`) || {}).value);
    if (f === 'w' && main != null) { const st = wStepFor(bi, ei); return Math.max(0, Math.round((main - Math.max(st, Math.round(main * 0.2 / st) * st)) * 100) / 100); }
    return numOrNull(el.placeholder);
  }
  const ph = numOrNull(el.placeholder);
  const prevRow = Number(r) > 1 ? numOrNull((wkEl(`lg-${bi}-${ei}-${Number(r) - 1}-${f}`) || {}).value) : null;
  if (f === 'w') return prevRow != null ? prevRow : ph;
  return ph != null ? ph : prevRow;
}
function wStepFor(bi, ei) {
  const c = activeSportCtx(); if (!c || !c.ses) return 2.5;
  const x = ((c.ses.blocks[bi] || {}).ex || [])[ei]; if (!x) return 2.5;
  c.steps = c.steps || {};
  if (c.steps[x.name] == null) c.steps[x.name] = wStep(x.name);
  return c.steps[x.name];
}
function stepSet(k, f, d) {
  const el = wkEl(`lg-${k}-${f}`); if (!el) return;
  let v = numOrNull(el.value);
  if (v == null) {
    const base = stepBase(k, f);
    v = base != null ? base : (f === 'w' ? 0 : 0) + (d > 0 ? (f === 'w' ? wStepFor(...k.split('-').slice(0, 2)) : 1) : 0);
  } else {
    const [bi, ei] = k.split('-');
    const st = (f === 'r' || f === 'rl' || f === 'rr') ? 1 : wStepFor(bi, ei);
    v = Math.max(0, Math.round((v + d * st) * 100) / 100);
  }
  el.value = String(v);
  const c = activeSportCtx();
  if (c) c.touched = true;
  markSetTime(k);
  clearTimeout(draftT); draftT = setTimeout(() => saveDraftNow(true), 250);
  wkProgress();
}

function cleanBlocks(blocks) {
  return blocks.map(b => Object.assign({}, b, { ex: b.ex.map(x => {
    if (!Array.isArray(x.sets)) return x;
    const sets = x.sets.map(st => {
      if (!st) return null;
      const o = Object.assign({}, st);
      if (Array.isArray(o.drops)) { o.drops = o.drops.filter(d => d && (d.w != null || d.r != null)); if (!o.drops.length) delete o.drops; }
      return o.w != null || o.r != null || o.drops ? o : null;
    });
    while (sets.length && sets[sets.length - 1] == null) sets.pop();
    return Object.assign({}, x, { sets });
  }) }));
}
function wkPhotosHtml(i) {
  const L = logFor(i), ph = (L && Array.isArray(L.photos)) ? L.photos : [];
  return `<div class="wk-photos">${ph.map(p => `<img data-gh="${esc(p)}" alt="Фото к тренировке">`).join('')}<label class="btn sm file-btn wk-ph-btn">${ico('cam')}${ph.length ? 'Ещё фото' : 'Фото (результат с дорожки и т. п.)'}<input type="file" id="wk-photo" accept="image/*" multiple aria-label="Фото к тренировке"></label></div>`;
}
async function wkPhotoUpload(files) {
  const c = S.cur; if (!c || c.type !== 'sport' || !files.length) return;
  const i = findInst(c.id); if (!i) return;
  const up = await uploadFiles(files, `workouts/img/${i.id}_${Date.now().toString(36).slice(-5)}`, 'Фото тренировки');
  if (!up.photos.length) { toast('Фото не загрузилось. Проверь связь и попробуй ещё раз.'); return; }
  const mk = monthKey(i.eff), ses = c.ses;
  const next = await write('workouts/' + mk + '.json', d => { d.logs = d.logs || {}; const L = d.logs[i.id] = d.logs[i.id] || { date: i.eff, key: ses.key, title: ses.title, blocks: [], ts: Date.now() }; L.photos = (Array.isArray(L.photos) ? L.photos : []).concat(up.photos); return d; }, `Тренировка ${i.eff}: фото (${up.photos.length})`, { logs: {} });
  if (next) { S.workouts[mk] = next; cacheNow(); toast('Фото добавлено к тренировке'); openSport(c.id, true); }
}
async function saveLog(i, ses, blocks) {
  blocks = cleanBlocks(blocks);
  const mk = monthKey(i.eff);
  const ord = wkOrder(i, ses), order = ord.some((x, k) => x !== k) ? ord : null;
  const next = await write('workouts/' + mk + '.json', d => { d.logs = d.logs || {}; const prev = d.logs[i.id] || {}; d.logs[i.id] = { date: i.eff, key: ses.key, title: ses.title, blocks, ts: Date.now() }; if (order) d.logs[i.id].order = order; if (Array.isArray(prev.photos) && prev.photos.length) d.logs[i.id].photos = prev.photos; return d; }, `Тренировка ${i.eff}: ${ses.title}`, { logs: {} });
  if (next) { S.workouts[mk] = next; LS.del('bj-draft-' + i.id); LS.del('bj-wkord-' + i.id); cacheNow(); }
  return !!next;
}

/* ---------- stats ---------- */
function calcStats(sport) {
  const t = today(), from = addDays(t, -27);
  const due = sport.filter(i => i.eff >= from && (i.eff < t || (i.eff === t && (i.state === 'done' || i.state === 'other'))));
  const done = due.filter(i => i.state === 'done' || i.state === 'other').length;
  const les = S.lessons.filter(l => l.done && l.done >= from && l.done <= t).length;
  let skips = 0;
  const st = ((S.config || {}).study || {}).start || t;
  for (let d = from > st ? from : st; d < t; d = addDays(d, 1)) {
    const c = studyCap(d);
    if (excused(d) && !activity(d)) continue;
    if (c.blocked) { if (c.base > 0) skips++; continue; }
    if (c.cap <= 0) continue;
    if (!activity(d)) skips++;
  }
  return { done, due: due.length, les, skips };
}

/* ---------- render ---------- */
function isReady() { return S.ready && S.config && S.config.study && (S.config || {}).sport; }
function bannerHtml() {
  if (!S.ready) return '<p class="loading"><span class="spin" aria-hidden="true"></span>Загружаю журнал…</p>';
  return '<div class="callout">Журнал ещё не настроен: в репозитории нет расписания (config.json). Настрой его через чат журнала.</div>';
}
// Рисуем только открытую вкладку, остальные — при переходе на них.
const RENDER = { plan: () => renderPlan(), cal: () => renderCal(), deals: () => renderDeals(), lessons: () => renderLessons(), sport: () => renderSportTab(), food: () => renderFood(), money: () => renderMoney() };
function renderTab(t) { S.dirty.delete(t); (RENDER[t] || RENDER.plan)(); }
function render() {
  const t = today();
  $('#today-label').textContent = DOW_S[dow(t)] + ', ' + pd(t).getDate() + ' ' + MON_G[pd(t).getMonth()];
  const cur = S.tab || 'plan';
  if (cur !== 'plan' && isReady()) { S.studyCache = buildStudy(); S.sportList = buildSport(); }
  Object.keys(RENDER).forEach(k => S.dirty.add(k));
  renderTab(cur);
  renderClaudeBtn();
  if (S.cur && S.cur.type === 'req') refreshFeed();
  renderDayChip();
  renderTimerChip();
}
const REP_EVERY1 = { day: 'каждый день', week: 'каждую неделю', month: 'каждый месяц', year: 'каждый год' };
const REP_FORMS = { day: ['день', 'дня', 'дней'], week: ['неделю', 'недели', 'недель'], month: ['месяц', 'месяца', 'месяцев'], year: ['год', 'года', 'лет'] };
function repeatLabel(rep) {
  if (!rep || !REP_FORMS[rep.unit]) return '';
  const n = Math.max(1, Number(rep.n) || 1);
  return n === 1 ? REP_EVERY1[rep.unit] : `раз в ${n} ${plural(n, ...REP_FORMS[rep.unit])}`;
}
function stepDate(base, unit, k) {
  if (unit === 'day') return addDays(base, k);
  if (unit === 'week') return addDays(base, 7 * k);
  const x = pd(base), months = unit === 'year' ? 12 * k : k;
  const y = x.getFullYear(), m = x.getMonth() + months;
  const last = new Date(y, m + 1, 0).getDate();
  return ds(new Date(y, m, Math.min(x.getDate(), last), 12));
}
function occurrences(ev, from, to) {
  if (!ev.date) return [];
  if (!ev.repeat || !REP_FORMS[ev.repeat.unit]) return ev.date >= from && ev.date <= to ? [ev.date] : [];
  const n = Math.max(1, Number(ev.repeat.n) || 1), out = [];
  for (let k = 0, d = ev.date; d <= to && k < 3000; k++, d = stepDate(ev.date, ev.repeat.unit, n * k)) {
    if (ev.until && d > ev.until) break;
    if (d >= from) out.push(d);
  }
  return out;
}
function nextOccurrence(ev, from) { const o = occurrences(ev, from, addDays(from, 3700)); return o[0] || null; }
// Не сделанное дело само переезжает на сегодня; отметка ставится на исходную дату.
// Разовое — до 30 дней назад. Повторяющееся — последний пропущенный повтор, пока не наступил следующий
// (дни рождения и «Начальник:» не переезжают).
const CARRY_DAYS = 30;
const noCarry = e => isBossEv(e) || /^\s*день рождения/i.test(e.title || '');
function lastPast(e, t) {
  if (e.date >= t) return null;
  const o = occurrences(e, e.date, addDays(t, -1));
  return o.length ? o[o.length - 1] : null;
}
function eventsOn(d) {
  const out = [], t = today();
  for (const e of S.events) if (occurrences(e, d, d).length) out.push({ ev: e, date: d, done: Array.isArray(e.done) && e.done.includes(d) });
  if (d === t) for (const e of S.events) {
    if (!e.date || e.date >= t) continue;
    let od;
    if (e.repeat) {
      if (noCarry(e) || occurrences(e, t, t).length) continue;
      od = lastPast(e, t);
    } else od = e.date >= addDays(t, -CARRY_DAYS) ? e.date : null;
    if (od) {
      const isDone = Array.isArray(e.done) && e.done.includes(od);
      const doneToday = isDone && e.doneOn && e.doneOn[od] === t;
      if (!isDone || doneToday) out.push({ ev: e, date: od, done: isDone, carried: true });
    }
  }
  return out.sort((a, b) => (a.ev.time || '') < (b.ev.time || '') ? -1 : (a.ev.time || '') > (b.ev.time || '') ? 1 : 0);
}
// УПД (фичи журнала и задачи на будущее): событие «УПД: …» в плане — просто «УПД», в календаре — зелёным
const isUpdEv = e => /^\s*упд(?![а-яё])/i.test((e && e.title) || '');
const evTitle = e => isUpdEv(e) ? 'УПД' : (e.title || '');
// Напоминания «Начальник: …» — не обычное серое событие, а акцентный цвет (как УПД — свой)
const isBossEv = e => /^\s*начальник:/i.test((e && e.title) || '');
// отметки событий в календаре: УПД — зелёная, сделанное — серая галочка, остальное — серая точка
function evMarks(d) {
  const evs = eventsOn(d).sort((a, b) => (a.done - b.done) || (isUpdEv(b.ev) - isUpdEv(a.ev)));
  return evs.slice(0, 2).map(o => `<span class="mk ev${isUpdEv(o.ev) ? ' upd' : ''}${o.done ? ' done' : ''}" title="${isUpdEv(o.ev) ? 'УПД' : 'Событие'}${o.done ? ' — сделано' : ''}">${o.done ? '✓' : ''}</span>`).join('');
}
function rowEvent(o) {
  const ev = o.ev, rep = repeatLabel(ev.repeat);
  return `<button type="button" class="row slim${o.done ? ' is-done' : ''}" data-action="event" data-id="${esc(ev.id)}" data-date="${o.date}"><span class="tag event${isUpdEv(ev) ? ' upd' : isBossEv(ev) ? ' boss' : ''}">${isUpdEv(ev) ? 'УПД' : 'Событие'}</span><span class="rb"><span class="t ev-t">${esc(evTitle(ev))}</span>${rep ? `<span class="m">↻ ${esc(rep)}</span>` : ''}</span><span class="s">${o.done ? '<span class="chip good">✓</span> ' : ''}${ev.time ? esc(ev.time) : 'весь день'}</span></button>`;
}
function rowStudy(e) {
  const L = e.L;
  const meta = [slotLabel(e.date, { cap: e.cap, extra: e.extra })];
  if (e.total > 1) meta.push('часть ' + e.part + ' из ' + e.total);
  if (e.extra) meta.push('доп. окно');
  if (L.placeholder) meta.push('тема не задана');
  const was = S.shift[L.key] && e.part === 1 && S.shift[L.key] !== e.date ? `<span class="chip warn">было ${short(S.shift[L.key])}</span>` : '';
  return `<button type="button" class="row" data-action="study" data-date="${e.date}" data-key="${esc(L.key)}" data-part="${e.part}"><span class="tag study">Учёба</span><span class="rb"><span class="t">${esc(lessonTitle(L))}</span><span class="m">${esc(meta.join(' · '))}</span></span><span class="s">${was}</span></button>`;
}
function rowBlocked(e) {
  return `<button type="button" class="row ghost" data-action="day" data-date="${e.date}"><span class="tag study dim">Учёба</span><span class="rb"><span class="t strike">Окно снято</span><span class="m">${esc(dur(e.cap))} · уроки ушли дальше</span></span><span class="s">вернуть</span></button>`;
}
function rowSport(i) {
  let chip = '', cls = '', meta = i.sub;
  if (i.state === 'done') { chip = '<span class="chip good">✓ сделано</span>'; cls = ' is-done'; }
  else if (i.state === 'other') { chip = '<span class="chip good">✓ другое</span>'; cls = ' is-done'; meta = i.note || 'сделал другое'; }
  else if (i.state === 'skipped') { chip = '<span class="chip">пропуск</span>'; cls = ' is-skipped'; }
  else if (i.eff !== i.orig) chip = `<span class="chip warn">с ${short(i.orig)}</span>`;
  else if (i.replaced) chip = '<span class="chip warn">замена</span>';
  return `<button type="button" class="row${cls}" data-action="sport" data-id="${esc(i.id)}"><span class="tag sport">Спорт</span><span class="rb"><span class="t">${esc(i.title)}</span><span class="m">${esc(meta)}</span></span><span class="s">${chip}</span></button>`;
}
function rowGhost(i) {
  return `<button type="button" class="row ghost" data-action="sport" data-id="${esc(i.id)}"><span class="tag sport dim">Спорт</span><span class="rb"><span class="t">${esc(i.title)}</span><span class="m">${i.state === 'skipped' ? 'перенесено и пропущено' : 'перенесено'}</span></span><span class="s"><span class="chip warn">→ ${short(i.eff)}</span></span></button>`;
}
function dayRows(d, study, sport) {
  const rows = scheduleRows(d);
  const evs = eventsOn(d);
  evs.filter(e => !e.ev.time).forEach(e => rows.push(rowEvent(e)));
  evs.filter(e => e.ev.time).forEach(e => rows.push(rowEvent(e)));
  if (d <= today()) S.lessons.filter(l => l.done === d).forEach(l => rows.push(`<button type="button" class="row is-done" data-action="lesson" data-id="${esc(l.id)}"><span class="tag study">Учёба</span><span class="rb"><span class="t">${esc(lessonTitle(l))}</span><span class="m">пройден${lessonActual(l.n) ? ' · ' + hmShort(lessonActual(l.n)) + ' по факту' : ''}</span></span><span class="s"><span class="chip good">✓</span></span></button>`));
  for (const e of (study.byDate[d] || [])) rows.push(e.blocked ? rowBlocked(e) : rowStudy(e));
  for (const i of sport) if (i.eff === d) rows.push(rowSport(i));
  for (const i of sport) if (i.orig === d && i.eff !== d) rows.push(rowGhost(i));
  regularRows(d).forEach(r => rows.push(r));
  plannedRows(d).forEach(r => rows.push(r));
  dateRows(d).concat(graceRows(d)).forEach(r => rows.push(r));
  if (restDay(d) && !rows.some(r => /data-action="(study|sport)"/.test(r))) rows.unshift(`<div class="row slim rest-day"><span class="tag rest">Отдых</span><span class="rb"><span class="t">Чистый день</span><span class="m">без учёбы и спорта — обнулиться</span></span></div>`);
  return rows;
}
/* ---------- sleep ---------- */
const MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
function toMin(hm) { const m = /^(\d{1,2}):(\d{2})$/.exec(hm || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }
function sleepMin(s) { if (!s) return null; const a = toMin(s.bed), b = toMin(s.wake); if (a == null || b == null) return null; return (b - a + 1440) % 1440 || null; }
function hm(min) { const h = Math.floor(min / 60), m = min % 60; return h + ' ч' + (m ? ' ' + m + ' мин' : ''); }
function sleepAvg(days) {
  const t = today(); let sum = 0, n = 0;
  for (let k = 0; k < days; k++) { const v = sleepMin((S.sleep.days || {})[addDays(t, -k)]); if (v) { sum += v; n++; } }
  return n ? { avg: Math.round(sum / n), n } : null;
}
function renderSleep() { const box = $('#plan-sleep'); if (box) box.innerHTML = ''; }
// Будни и выходные спит по-разному: подставляем его обычное время отдельно для каждого (медиана последних ночей того же типа).
function sleepKind(d) { const w = pd(d).getDay(); return w === 0 || w === 6 || holiday(d) ? 'we' : 'wd'; }
const SLEEP_DEF = { wd: { bed: '23:30', wake: '07:30' }, we: { bed: '00:30', wake: '09:00' } };
function sleepTypical(kind, before) {
  const days = S.sleep.days || {};
  const ks = Object.keys(days).filter(d => (!before || d < before) && sleepKind(d) === kind).sort().slice(-21);
  const med = a => { a = a.slice().sort((x, y) => x - y); const n = a.length; return n ? (n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2) : null; };
  const r5 = v => ((Math.round(v / 5) * 5) % 1440 + 1440) % 1440;
  const clock = v => pad(Math.floor(v / 60)) + ':' + pad(v % 60);
  // время отбоя считаем от полудня, чтобы 23:50 и 00:10 не давали в среднем полдень
  const beds = ks.map(d => toMin(days[d].bed)).filter(v => v != null).map(v => (v + 720) % 1440);
  const wakes = ks.map(d => toMin(days[d].wake)).filter(v => v != null);
  const def = SLEEP_DEF[kind];
  if (ks.length < 3) return { bed: def.bed, wake: def.wake, n: ks.length, stat: false };
  return { bed: clock(r5(med(beds) - 720)), wake: clock(r5(med(wakes))), n: ks.length, stat: true };
}
function slStepper(f, label, val) {
  // крупные цифры всегда в 24-часовом виде; поверх — прозрачное системное поле: тап открывает колесо выбора времени
  return `<div class="sl-row"><span class="sl-lab">${label}</span><button type="button" class="sl-b" data-sl="${f}" data-d="-5" aria-label="${label}: на 5 минут раньше">−</button><label class="sl-val"><span id="sl-${f}-v" aria-hidden="true">${esc(val || '—')}</span><input type="time" id="sl-${f}" step="300" value="${esc(val)}" aria-label="${label}"></label><button type="button" class="sl-b" data-sl="${f}" data-d="5" aria-label="${label}: на 5 минут позже">+</button></div>`;
}
// После полуночи и до 5 утра новая ночь ещё не закончилась — сон по умолчанию пишется за вчера (день пробуждения).
function sleepTarget() { const t = today(); return new Date().getHours() < 5 && !(S.sleep.days || {})[t] ? addDays(t, -1) : t; }
function openSleep(d) {
  const s = (S.sleep.days || {})[d] || {};
  const kind = sleepKind(d), ty = sleepTypical(kind, s.bed ? null : d);
  S.cur = { type: 'sleep', d };
  const kindL = kind === 'we' ? 'в выходные' : 'в будни';
  const hint = ty.stat ? `Обычно ${kindL}: ${ty.bed} → ${ty.wake} (из ${ty.n} ${plural(ty.n, 'ночи', 'ночей', 'ночей')})${s.bed ? '' : ' — уже подставил'}.` : `${kindL[0].toUpperCase() + kindL.slice(1)} пока подставляю ${ty.bed} → ${ty.wake}; с трёх отмеченных ночей начну брать твоё обычное время.`;
  openSheet(`<h2 class="sh-title">Сон · ночь на ${esc(longDate(d))}</h2>
    <div class="sl-pick">${slStepper('bed', 'Лёг', s.bed || ty.bed)}${slStepper('wake', 'Встал', s.wake || ty.wake)}</div>
    <p class="note" id="sl-dur"></p>
    <label class="fld" for="sl-note">Заметка (необязательно)</label><input id="sl-note" value="${esc(s.note || '')}" placeholder="Например: просыпался, наряд">
    <p class="note">${esc(hint)} Кнопки — по 5 минут, если держать — быстрее.</p>
    <div class="sh-acts"><button type="button" class="btn study block" data-action="sleep-save">Сохранить</button>${s.bed ? '<button type="button" class="btn danger block" data-action="sleep-del">Удалить</button>' : ''}</div>`);
  sleepDurNote();
}
function slStep(f, d) {
  const el = $('#sl-' + f); if (!el) return;
  let v = toMin(el.value); if (v == null) v = toMin(SLEEP_DEF.wd[f]) || 0;
  v = ((Math.round(v / 5) * 5 + d) % 1440 + 1440) % 1440;
  el.value = pad(Math.floor(v / 60)) + ':' + pad(v % 60);
  sleepDurNote();
}
// Нажал — шаг 5 минут; держишь — повторяет, через пару секунд шагает по 15.
let slHold = 0, slHoldT0 = 0;
document.addEventListener('pointerdown', ev => {
  const b = ev.target.closest && ev.target.closest('[data-sl]'); if (!b) return;
  ev.preventDefault();
  const f = b.dataset.sl, d = Number(b.dataset.d);
  slStep(f, d); clearTimeout(slHold); slHoldT0 = Date.now();
  const rep = () => { const t = Date.now() - slHoldT0; if (t > 8000) return; slStep(f, t > 2200 ? d * 3 : d); slHold = setTimeout(rep, 140); };
  slHold = setTimeout(rep, 450);
});
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => clearTimeout(slHold)));
document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-sl]'); if (b && ev.detail === 0) slStep(b.dataset.sl, Number(b.dataset.d)); });
function sleepDurNote() {
  ['bed', 'wake'].forEach(f => { const i = $('#sl-' + f), v = $('#sl-' + f + '-v'); if (i && v) v.textContent = i.value || '—'; });
  const el = $('#sl-dur'); if (!el) return;
  const m = sleepMin({ bed: $('#sl-bed').value, wake: $('#sl-wake').value });
  if (!m) { el.textContent = 'Дата — день, когда проснулся.'; return; }
  const band = sleepBand(), tag = m < band.lo ? ' — меньше твоей нормы' : m > band.hi + 15 ? ' — больше нормы, может быть вялость' : ' — в норме';
  el.textContent = 'Получается ' + hm(m) + tag + '.';
}

/* ---------- праздники РФ (производственный календарь; 2027 — Постановление Правительства от 17.09.2026 № 1187) ---------- */
const HOLI = {
  '2026-11-04': 'День народного единства', '2026-12-31': 'Выходной',
  '2027-01-01': 'Новый год', '2027-01-02': 'Новогодние каникулы', '2027-01-03': 'Новогодние каникулы', '2027-01-04': 'Новогодние каникулы', '2027-01-05': 'Новогодние каникулы', '2027-01-06': 'Новогодние каникулы', '2027-01-07': 'Рождество', '2027-01-08': 'Новогодние каникулы',
  '2027-02-22': 'Выходной', '2027-02-23': 'День защитника Отечества', '2027-03-08': '8 Марта',
  '2027-05-01': 'Праздник Весны и Труда', '2027-05-03': 'Выходной', '2027-05-09': 'День Победы', '2027-05-10': 'Выходной',
  '2027-06-12': 'День России', '2027-06-14': 'Выходной', '2027-11-04': 'День народного единства', '2027-11-05': 'Выходной', '2027-12-31': 'Выходной'
};
const WORK_SAT = { '2027-02-20': true };
function holiday(d) { return HOLI[d] || null; }
function isWorkday(d) { if (WORK_SAT[d]) return true; const w = dow(d); return w >= 1 && w <= 5 && !HOLI[d]; }

/* ---------- наряды, отпуск, больничный и список вещей в наряд ---------- */
const DUTY_PACK_DEF = [
  'Книга',
  '2 контейнера еды',
  'Перекус',
  '2 яблока',
  'Беруши',
  'Маска для сна',
  'Вода 2 л',
  'Перевести будильники'
];
function dutyPackAll() { return LS.get('bj-duty-pack') || {}; }
function dutyPackRec(d) {
  const all = dutyPackAll();
  const r = all[d] || {};
  return { done: Array.isArray(r.done) ? r.done : [], extra: Array.isArray(r.extra) ? r.extra : [] };
}
function dutyPackItems(d) {
  const r = dutyPackRec(d);
  return DUTY_PACK_DEF.concat(r.extra);
}
function dutyPackStats(d) {
  const items = dutyPackItems(d), st = new Set(dutyPackRec(d).done);
  return { done: items.filter(t => st.has(t)).length, total: items.length };
}
function openDutyPack(d, keepScroll) {
  d = d || today();
  const items = dutyPackItems(d), doneSet = new Set(dutyPackRec(d).done);
  const doneCnt = items.filter(t => doneSet.has(t)).length, tot = items.length;
  const pct = tot ? Math.round(doneCnt / tot * 100) : 0;
  const allDone = tot > 0 && doneCnt >= tot;
  S.cur = { type: 'duty-pack', d };
  const mealNote = isWorkday(d) ? 'Обед в столовой, ужин взять с собой.' : 'Выходной: столовая закрыта — еду взять с собой на весь день.';
  openSheet(`<div class="sh-eyebrow"><span class="tag duty">Наряд · ${esc(short(d))}</span></div>
    <h2 class="sh-title">Список вещей в наряд</h2>
    <p class="sh-meta">${esc(mealNote)}</p>
    <div class="dp-prog${allDone ? ' all' : ''}"><span class="dp-bar"><i style="width:${pct}%"></i></span><span>${doneCnt} / ${tot}</span></div>
    ${allDone ? '<div class="callout ok" style="margin:0 0 10px">Всё собрано к наряду ✓</div>' : ''}
    <div class="dp-list">${items.map((txt, idx) => {
      const on = doneSet.has(txt);
      return `<button type="button" class="dp-item${on ? ' on' : ''}" data-action="dp-tog" data-date="${esc(d)}" data-idx="${idx}"><span class="dp-cb">${on ? '✓' : ''}</span><span class="dp-tx">${esc(txt)}</span></button>`;
    }).join('')}</div>
    <div class="dp-add"><input id="dp-new" placeholder="+ добавить вещь" autocapitalize="sentences"><button type="button" class="btn sm" data-action="dp-add" data-date="${esc(d)}">+</button></div>
    ${doneCnt ? `<div class="sh-acts"><button type="button" class="btn block" data-action="dp-reset" data-date="${esc(d)}">Сбросить отметки</button></div>` : ''}`, keepScroll);
}
function dutyPackSaveRec(d, rec) {
  const all = dutyPackAll();
  all[d] = rec;
  // Храним последние 12 дат
  Object.keys(all).sort().slice(0, -12).forEach(k => delete all[k]);
  LS.set('bj-duty-pack', all);
  if (S.tab === 'plan') refreshPlanStage();
}
function dutyOn(d) { return (S.duties || {})[d] || null; }
function afterDuty(d) { return !!dutyOn(addDays(d, -1)); }
// подготовка: накануне наряда с пн–пт (день перед ним), для наряда в сб или вс — пятница
function dutyPrep(d) {
  const n1 = addDays(d, 1), n2 = addDays(d, 2);
  if (dutyOn(n1)) { const w = dow(n1); if (w >= 1 && w <= 5) return n1; if (dow(d) === 5) return n1; }
  if (dow(d) === 5 && dutyOn(n2) && dow(n2) === 0) return n2;
  return null;
}
function absenceOn(d) { return (S.absences || []).find(a => d >= a.from && d <= a.to) || null; }
const ABS = { vacation: 'Отпуск', sick: 'Болею' };
function scheduleRows(d) {
  const rows = [], h = holiday(d), a = absenceOn(d), du = dutyOn(d), pr = dutyPrep(d);
  if (h) rows.push(`<div class="row slim"><span class="tag hol">Праздник</span><span class="rb"><span class="t">${esc(h)}</span></span></div>`);
  if (a) rows.push(`<button type="button" class="row slim" data-action="absence" data-id="${esc(a.id)}"><span class="tag abs">${ABS[a.type] || 'Отпуск'}</span><span class="rb"><span class="t">${dm(a.from)} – ${dm(a.to)}</span>${a.note ? `<span class="m">${esc(a.note)}</span>` : ''}</span></button>`);
  if (du) rows.push(`<button type="button" class="row slim" data-action="day" data-date="${d}"><span class="tag duty">Наряд</span><span class="rb"><span class="t">08:30 → 09:00 ${dm(addDays(d, 1))}</span><span class="m">${isWorkday(d) ? 'Обед в столовой, ужин взять с собой' : 'Столовая закрыта — еду с собой'}</span></span></button>`);
  if (pr) {
    const pk = dutyPackStats(pr);
    rows.push(`<button type="button" class="row slim duty-prep-btn" data-action="duty-pack" data-date="${pr}"><span class="tag duty soft">Подготовка</span><span class="rb"><span class="t">После обеда свободно · вещи в наряд</span><span class="m">Наряд ${short(pr)}${isWorkday(d) ? ' · пообедать в столовой и уйти' : ''}</span></span><span class="s">${pk.done}/${pk.total} ›</span></button>`);
  }
  if (afterDuty(d)) rows.push(`<div class="row slim"><span class="tag duty soft">После наряда</span><span class="rb"><span class="t">Свободен с 09:00</span></span></div>`);
  return rows;
}
async function setDuty(d, on) {
  const ok = await writePlan(p => {
    p.duties = p.duties || {};
    if (!on) {
      const rec = p.duties[d] || {}; delete p.duties[d];
      if (rec.study && p.studyDays[d] && p.studyDays[d].auto === 'duty') delete p.studyDays[d];
      Object.entries(rec.prev || {}).forEach(([id, prev]) => { const m = p.sportMoves[id]; if (m && m.auto === 'duty') { if (prev) p.sportMoves[id] = prev; else delete p.sportMoves[id]; } });
      return;
    }
    const rec = { prev: {} };
    const c = studyCap(d, p.studyDays);
    if (c.base > 0 && !p.studyDays[d]) { p.studyDays[d] = { blocked: true, reason: 'Наряд', auto: 'duty' }; rec.study = true; }
    S.duties = Object.assign({}, p.duties, { [d]: rec });
    S.sportList = buildSport();
    const keep = id => { if (!(id in rec.prev)) rec.prev[id] = p.sportMoves[id] ? clone(p.sportMoves[id]) : null; };
    for (const i of S.sportList.filter(x => x.eff === d && !x.state)) {
      const res = planMove(i);
      keep(i.id);
      if (!res) { setMove(p, i.id, { state: 'skipped', reason: 'Наряд — в эту неделю не влезает', auto: 'duty' }); continue; }
      setMove(p, i.id, { movedTo: res.date, reason: 'Наряд', auto: 'duty' });
      if (res.bump) { keep(res.bump.id); setMove(p, res.bump.id, res.bumpTo ? { movedTo: res.bumpTo, reason: 'Наряд', auto: 'duty' } : { state: 'skipped', reason: 'Наряд — кардио не влезло в неделю', auto: 'duty' }); }
    }
    p.duties[d] = rec;
  }, on ? `Наряд ${d}` : `Наряд ${d} снят`);
  if (ok) { sheetDone(); toast(on ? 'Наряд добавлен — план подстроен' : 'Наряд снят'); }
}
function openAbsence(id, d) {
  const a = id ? (S.absences || []).find(x => x.id === id) : { id: null, type: 'vacation', from: d || today(), to: d || today(), note: '' };
  if (!a) return;
  S.cur = { type: 'absence', a };
  openSheet(`<h2 class="sh-title">${id ? ABS[a.type] : 'Отпуск или больничный'}</h2>
    <div class="seg" role="group">${Object.keys(ABS).map(k => `<button type="button" data-action="abs-type" data-type="${k}" aria-pressed="${a.type === k}">${ABS[k]}</button>`).join('')}</div>
    <div class="two"><div><label class="fld" for="ab-from">С</label><input type="date" id="ab-from" value="${esc(a.from)}"></div><div><label class="fld" for="ab-to">По</label><input type="date" id="ab-to" value="${esc(a.to)}"></div></div>
    <label class="fld" for="ab-note">Заметка</label><input id="ab-note" value="${esc(a.note || '')}">
    <div class="sh-acts"><button type="button" class="btn block primary" data-action="abs-save">Сохранить</button>${id ? '<button type="button" class="btn danger block" data-action="abs-del">Удалить</button>' : ''}</div>`);
}
async function absenceSave(del) {
  const c = S.cur; if (!c || c.type !== 'absence') return;
  if (del) { if (await writePlan(p => { p.absences = (p.absences || []).filter(x => x.id !== c.a.id); }, 'Отпуск/больничный удалён')) { sheetDone(); toast('Удалено'); } return; }
  const from = $('#ab-from').value, to = $('#ab-to').value;
  if (!from || !to || to < from) { toast('Проверь даты'); return; }
  const rec = { id: c.a.id || 'a' + rid().slice(0, 6), type: c.a.type, from, to };
  const note = $('#ab-note').value.trim(); if (note) rec.note = note;
  if (await writePlan(p => { const l = p.absences = p.absences || []; const k = l.findIndex(x => x.id === rec.id); if (k >= 0) l[k] = rec; else l.push(rec); }, `${ABS[rec.type]} ${from}–${to}`)) { sheetDone(); toast('Сохранено'); }
}

/* ---------- столовая: наличные на обеды до зарплаты ---------- */
function canteenMeals(from, to) {
  let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (absenceOn(d)) continue;
    if (dutyOn(d)) { if (isWorkday(d)) n += 2; continue; }
    if (afterDuty(d)) continue;
    if (isWorkday(d)) n++;
  }
  return n;
}
function canteenInfo() {
  const cfg = moneyCfg().canteen; if (!cfg || !cfg.price) return null;
  const t = today(), start = periodOf(t), end = periodEnd(start);
  const meals = canteenMeals(t, end);
  const cash = sumAmt(periodItems(start).filter(x => kindOf(x) === 'cash'));
  const cashReg = regulars().filter(r => r.cash).reduce((a, r) => a + (Number(r.amount) || 0), 0);
  const eaten = canteenMeals(start, addDays(t, -1));
  const left = Math.max(0, cash - Math.min(cash, cashReg) - eaten * cfg.price);
  return { price: cfg.price, meals, need: meals * cfg.price, cashLeft: left, end };
}

/* ---------- учёба: реальные часы (RSS) против плана (VSZ) ---------- */
function studyLog() { return S.studyLog || []; }
function lessonActual(n) { return studyLog().filter(x => String(x.n) === String(n)).reduce((a, x) => a + (Number(x.min) || 0), 0); }
function studyMinutes(from, to) { return studyLog().filter(x => x.date >= from && x.date <= to).reduce((a, x) => a + (Number(x.min) || 0), 0); }
function plannedMinutes(from, to) {
  const t = today(), st = ((S.config || {}).study || {}).start || from; let m = 0;
  for (let d = from > st ? from : st; d <= to && d <= t; d = addDays(d, 1)) { const c = studyCap(d); if (!c.blocked) m += c.cap; }
  return m;
}
const hmShort = min => { min = Math.round(min); const h = Math.floor(min / 60), m = min % 60; return h ? h + ' ч' + (m ? ' ' + m : '') : m + ' мин'; };
function timerState() { return LS.get('bj-timer'); }
function renderTimerChip() {
  const el = $('#timer-chip'); if (!el) return;
  const tm = timerState();
  if (!tm) { el.hidden = true; return; }
  el.hidden = false;
  const s = Math.floor(timerElapsed(tm) / 1000);
  const txt = `${Math.floor(s / 3600) ? Math.floor(s / 3600) + ':' : ''}${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  el.textContent = (tm.paused ? '⏸ ' : '⏱ ') + txt;
  const ft = document.getElementById('fc-time'); if (ft) ft.textContent = txt;
  if (!tm.paused && !document.hidden && !timerIv) timerIv = setInterval(timerTick, 1000);
}
let timerIv = null;
function timerTick() {
  const tm = timerState();
  if (!tm || tm.paused || document.hidden) { clearInterval(timerIv); timerIv = null; }
  renderTimerChip();
}
function timerStart(n, focus) { if (!timerState()) LS.set('bj-timer', { start: Date.now(), n: n || null, pausedMs: 0 }); renderTimerChip(); closeSheet(); if (focus) openFocus(); else toast('Время пошло'); }
function openTimerStop() {
  const tm = timerState(); if (!tm) return;
  const min = Math.max(1, Math.round(timerElapsed(tm) / 60000));
  S.cur = { type: 'timer', min, n: tm.n };
  openSheet(`<h2 class="sh-title">⏱ ${hmShort(min)}</h2>${tm.n ? `<p class="sh-meta">Урок ${esc(tm.n)}</p>` : ''}
    <div class="sh-acts"><button type="button" class="btn study block" data-action="timer-save" data-done="1">Сохранить и отметить урок</button><button type="button" class="btn block" data-action="timer-save">Только сохранить время</button><button type="button" class="btn danger block" data-action="timer-cancel">Сбросить</button></div>`);
}
async function logStudy(min, n, date, src) {
  return writePlan(p => { const l = p.studyLog = p.studyLog || []; l.push({ date: date || today(), n: n || null, min: Math.round(min), src: src || 'timer', at: hhmm(new Date()) }); }, `Учёба: ${Math.round(min)} мин по факту`);
}
// «Как зашёл урок» — оценка 1–5: интерес к теме, а не усталость (учёба вечером, уставать нормально). Claude смотрит это в разборах.
const FEEL = [[1, 'Мимо'], [2, 'Слабо'], [3, 'Норм'], [4, 'Хорошо'], [5, 'Огонь']];
const FEEL_OLD = { up: 5, ok: 3, down: 1 };
function feelVal(v) { return FEEL_OLD[v] || Number(v) || 0; }
function feelRowHtml(n) {
  const l = S.lessons.find(x => String(x.n) === String(n)), cur = feelVal(l && l.feel);
  return `<p class="fld">Как зашёл урок, 1–5? <span class="m">(интерес к теме, не усталость)</span></p><div class="feel-row">${FEEL.map(([v, t]) => `<button type="button" class="btn feel${cur === v ? ' on' : ''}" data-action="lesson-feel" data-n="${esc(n)}" data-v="${v}"><b>${v}</b><small>${t}</small></button>`).join('')}</div>`;
}
async function setFeel(n, v) {
  const l = S.lessons.find(x => String(x.n) === String(n)); v = Number(v); if (!l || !(v >= 1 && v <= 5)) return false;
  return writeLessons(list => { const x = list.find(y => y.id === l.id); if (x) x.feel = v; }, `Учёба: урок ${l.n} — ${v}/5`);
}
function openFeel(n) {
  S.cur = { type: 'feel', n };
  openSheet(`<h2 class="sh-title">Урок ${esc(n)} пройден</h2>${feelRowHtml(n)}<div class="sh-acts"><button type="button" class="btn block" data-action="close">Пропустить</button></div>`);
}
function openActual(n, date, planned) {
  S.cur = { type: 'actual', n, date };
  openSheet(`<h2 class="sh-title">Сколько по факту?</h2><p class="sh-meta">Урок ${esc(n)} · план ${hmShort(planned || 60)}</p>${feelRowHtml(n)}<p class="fld">Сколько ушло времени</p>
    <div class="chips-row">${[30, 45, 60, 75, 90, 120, 150].map(m => `<button type="button" class="btn" data-action="actual-set" data-min="${m}">${hmShort(m)}</button>`).join('')}</div>
    <div class="sh-acts"><button type="button" class="btn block" data-action="close">Пропустить</button></div>`);
}

/* ---------- вес тела ---------- */
function weights() { return (S.body && S.body.weight) || {}; }
function lastWeight(before) { const k = Object.keys(weights()).filter(d => !before || d <= before).sort(); return k.length ? { date: k[k.length - 1], kg: weights()[k[k.length - 1]] } : null; }
function openWeight(d) {
  d = d || today();
  const cur = weights()[d], lw = lastWeight();
  S.cur = { type: 'weight', d };
  openSheet(`<h2 class="sh-title">Вес тела · ${esc(dm(d))}</h2>${lw && lw.date !== d ? `<p class="sh-meta">Прошлый раз ${String(lw.kg).replace('.', ',')} кг · ${dm(lw.date)}</p>` : ''}
    <input id="bw-kg" inputmode="decimal" value="${cur != null ? String(cur).replace('.', ',') : ''}" placeholder="например, 78,4" aria-label="Вес, кг">
    <div class="sh-acts"><button type="button" class="btn sport block" data-action="weight-save">Сохранить</button>${cur != null ? '<button type="button" class="btn danger block" data-action="weight-del">Удалить</button>' : ''}</div>`);
}
async function weightSave(del) {
  const c = S.cur; if (!c || c.type !== 'weight') return;
  const kg = numOrNull($('#bw-kg') && $('#bw-kg').value);
  if (!del && !(kg > 30 && kg < 250)) { toast('Впиши вес в кг'); return; }
  const next = await write('body.json', b => { b.weight = b.weight || {}; if (del) delete b.weight[c.d]; else b.weight[c.d] = Math.round(kg * 10) / 10; return b; }, del ? 'Вес тела удалён' : `Вес тела ${kg} кг`, { weight: {} });
  if (next) { S.body = next; cacheNow(); sheetDone(); render(); toast('Сохранено'); }
}

/* ---------- будущие покупки ---------- */
function plannedBuys() { return moneyCfg().planned || []; }
function plannedRows(d) { return plannedBuys().filter(x => x.date === d && !x.done).map(x => `<button type="button" class="row slim" data-action="buy" data-id="${esc(x.id)}"><span class="tag pay">Покупка</span><span class="rb"><span class="t">${esc(x.name)}</span>${x.note ? `<span class="m">${esc(x.note)}</span>` : ''}</span><span class="s">${x.amount ? fmt(x.amount) + ' ' + esc(curSym()) : ''}</span></button>`); }
function openBuy(id) {
  const x = id ? plannedBuys().find(y => y.id === id) : { id: null, name: '', amount: '', date: '', note: '' };
  if (!x) return;
  S.cur = { type: 'buy', x };
  openSheet(`<h2 class="sh-title">${id ? esc(x.name) : 'Будущая покупка'}</h2>
    <label class="fld" for="by-name">Что</label><input id="by-name" value="${esc(x.name)}">
    <div class="two"><div><label class="fld" for="by-amount">Сумма</label><input id="by-amount" inputmode="decimal" value="${esc(x.amount || '')}"></div><div><label class="fld" for="by-date">Когда</label><input type="date" id="by-date" value="${esc(x.date || '')}"></div></div>
    <label class="fld" for="by-note">Заметка</label><input id="by-note" value="${esc(x.note || '')}">
    <div class="sh-acts"><button type="button" class="btn money block" data-action="buy-save">Сохранить</button>${id ? `<button type="button" class="btn block" data-action="buy-done">${x.done ? 'Вернуть в планы' : 'Купил ✓'}</button><button type="button" class="btn danger block" data-action="buy-del">Удалить</button>` : ''}</div>`);
}
async function buySave(mode) {
  const c = S.cur; if (!c || c.type !== 'buy') return;
  let ok;
  if (mode === 'del') ok = await writeConfig(cfg => { cfg.money.planned = (cfg.money.planned || []).filter(y => y.id !== c.x.id); }, `Покупки: удалено «${c.x.name}»`);
  else if (mode === 'done') ok = await writeConfig(cfg => { const y = (cfg.money.planned || []).find(z => z.id === c.x.id); if (y) { if (y.done) delete y.done; else y.done = today(); } }, `Покупки: «${c.x.name}»`);
  else {
    const name = $('#by-name').value.trim(), amount = numOrNull($('#by-amount').value), date = $('#by-date').value, note = $('#by-note').value.trim();
    if (!name) { toast('Напиши, что купить'); return; }
    const rec = Object.assign({}, c.x, { id: c.x.id || 'b' + rid().slice(0, 6), name });
    if (amount > 0) rec.amount = Math.round(amount); else delete rec.amount;
    if (date) rec.date = date; else delete rec.date;
    if (note) rec.note = note; else delete rec.note;
    ok = await writeConfig(cfg => { cfg.money = cfg.money || {}; const l = cfg.money.planned = cfg.money.planned || []; const k = l.findIndex(y => y.id === rec.id); if (k >= 0) l[k] = rec; else l.push(rec); }, `Покупки: «${name}»`);
  }
  if (ok) { sheetDone(); toast('Сохранено'); }
}
function plannedHtml() {
  const l = plannedBuys().filter(x => !x.done).sort((a, b) => (a.date || '9') < (b.date || '9') ? -1 : 1);
  const total = l.reduce((a, x) => a + (Number(x.amount) || 0), 0);
  return `<details class="regs" data-k="planned"${openAttr('planned')}><summary><span class="rs-t">Будущие покупки</span><span class="sec-note">${l.length ? fmt(total) + ' ' + esc(curSym()) : 'пусто'}</span></summary><div class="stack">${giftsBetween(today(), addDays(today(), 60)).map(o => `<button type="button" class="reg" data-action="dates"><span class="rn">${esc(o.x.title)}</span><span class="ra">${fmt(o.x.gift)} ${esc(curSym())}</span><span class="rw">${dm(o.d)} · через ${daysBetween(today(), o.d)} ${plural(daysBetween(today(), o.d), 'день', 'дня', 'дней')}</span></button>`).join('')}${l.map(x => `<button type="button" class="reg" data-action="buy" data-id="${esc(x.id)}"><span class="rn">${esc(x.name)}</span><span class="ra">${x.amount ? fmt(x.amount) + ' ' + esc(curSym()) : '—'}</span><span class="rw">${x.date ? dm(x.date) + (x.date >= today() ? ' · через ' + daysBetween(today(), x.date) + ' ' + plural(daysBetween(today(), x.date), 'день', 'дня', 'дней') : '') : 'без даты'}${x.note ? ' · ' + esc(x.note) : ''}</span></button>`).join('')}</div><div class="acct-links"><button type="button" class="link-btn" data-action="buy-new">+ Покупка</button><button type="button" class="link-btn" data-action="dates">Важные даты</button></div></details>`;
}
/* ---------- серия: дни подряд, когда запланированное сделано ---------- */
function dayPlanned(d, sport) { const c = S.config && S.config.study ? studyCap(d) : { cap: 0 }; return (c.cap > 0 && !c.blocked) || sport.some(i => i.eff === d); }
function dayDone(d, sport) { return activity(d) || sport.some(i => i.eff === d && (i.state === 'done' || i.state === 'other')); }
function streakInfo() {
  if (!isReady()) return null;
  const t = today(), st = [((S.config || {}).study || {}).start, ((S.config || {}).sport || {}).start].filter(Boolean).sort()[0] || t;
  const sport = buildSport(addDays(t, -120) < st ? st : addDays(t, -120), t);
  let cur = 0, best = 0, run = 0, broken = false, todayDone = false;
  for (let d = st; d <= t; d = addDays(d, 1)) {
    const done = dayDone(d, sport), planned = dayPlanned(d, sport);
    if (done) { run++; if (d === t) todayDone = true; }
    else if (planned && d < t && !excused(d)) run = 0;
    best = Math.max(best, run);
  }
  cur = run;
  return { cur, best, todayDone };
}
function streakChip() {
  const s = streakInfo(); if (!s) return '';
  return `<span class="streak${s.cur ? '' : ' off'}" title="Дни подряд, когда запланированное сделано">${ico('flame')} ${s.cur}${s.best > s.cur ? `<small> · рекорд ${s.best}</small>` : ''}</span>`;
}

/* ---------- цели на квартал ---------- */
function qKey(d) { const x = pd(d); return x.getFullYear() + '-Q' + (Math.floor(x.getMonth() / 3) + 1); }
function qRange(k) { const [y, q] = k.split('-Q').map(Number); const m = (q - 1) * 3; return { from: ds(new Date(y, m, 1, 12)), to: ds(new Date(y, m + 3, 0, 12)) }; }
function qNext(k) { const [y, q] = k.split('-Q').map(Number); return q === 4 ? (y + 1) + '-Q1' : y + '-Q' + (q + 1); }
function qShown() { const k = qKey(today()), r = qRange(k); return daysBetween(today(), r.to) < 7 ? qNext(k) : k; }
const QT = { lessons: 'Уроки', workouts: 'Тренировки по плану', hours: 'Часы учёбы (RSS)', debt: 'Закрыть долг', save: 'Накопить', manual: 'Своя цель' };
function qProgress(g, k) {
  const r = qRange(k), t = today();
  if (g.type === 'lessons') return { cur: S.lessons.filter(l => l.done && l.done >= r.from && l.done <= r.to).length, target: Number(g.target) || 1 };
  if (g.type === 'workouts') return { cur: buildSport(r.from, r.to < t ? r.to : t).filter(i => i.eff >= r.from && i.eff <= r.to && (i.state === 'done' || i.state === 'other')).length, target: Number(g.target) || 1 };
  if (g.type === 'hours') return { cur: Math.round(studyMinutes(r.from, r.to) / 6) / 10, target: Number(g.target) || 1 };
  const a = g.acc && acctById(g.acc);
  if (g.type === 'debt' && a) { const start = Number(g.start) || Number(a.balance) || 1; return { cur: Math.max(0, start - (Number(a.balance) || 0)), target: start, money: true }; }
  if (g.type === 'save' && a) return { cur: Number(a.balance) || 0, target: Number(g.target) || 1, money: true };
  return { cur: Number(g.current) || 0, target: Number(g.target) || 1 };
}
function openQuarter() {
  const k = qShown(), list = clone(((S.quarters || {})[k]) || []);
  while (list.length < 3) list.push({ id: 'q' + rid().slice(0, 6), type: 'manual', title: '', target: '' });
  S.cur = { type: 'quarter', k, list };
  const accs = accounts().filter(a => a.type !== 'card');
  openSheet(`<h2 class="sh-title">Цели на ${k.split('-Q')[1]}-й квартал ${k.slice(0, 4)}</h2>
    ${list.map((g, i) => `<div class="q-edit"><div class="two"><div><label class="fld" for="qt-${i}">Цель ${i + 1}</label><input id="qt-${i}" value="${esc(g.title || '')}" placeholder="${esc(QT[g.type] || '')}"></div><div><label class="fld" for="qy-${i}">Что считать</label><select id="qy-${i}">${Object.keys(QT).map(t => `<option value="${t}"${g.type === t ? ' selected' : ''}>${QT[t]}</option>`).join('')}</select></div></div>
      <div class="two"><div><label class="fld" for="qn-${i}">Цель (число)</label><input id="qn-${i}" inputmode="decimal" value="${esc(g.target || '')}"></div><div><label class="fld" for="qa-${i}">Счёт / сейчас</label>${g.type === 'manual' ? `<input id="qc-${i}" inputmode="decimal" value="${esc(g.current || '')}" placeholder="сейчас">` : `<select id="qa-${i}"><option value="">—</option>${accs.map(a => `<option value="${esc(a.id)}"${g.acc === a.id ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select>`}</div></div></div>`).join('')}
    <div class="sh-acts"><button type="button" class="btn primary block" data-action="q-save">Сохранить</button></div>`);
}
async function quarterSave() {
  const c = S.cur; if (!c || c.type !== 'quarter') return;
  const list = c.list.map((g, i) => {
    const o = { id: g.id, type: $('#qy-' + i).value, title: $('#qt-' + i).value.trim() };
    const n = numOrNull($('#qn-' + i).value); if (n != null) o.target = n;
    const ae = document.getElementById('qa-' + i), ce = document.getElementById('qc-' + i);
    if (ae && ae.value) { o.acc = ae.value; const a = acctById(o.acc); if (o.type === 'debt') o.start = g.acc === o.acc && g.start ? g.start : Number(a && a.balance) || 0; }
    if (ce) { const v = numOrNull(ce.value); if (v != null) o.current = v; }
    return o;
  }).filter(o => o.title || o.target != null || o.acc);
  const next = await write('goals.json', d => { d.quarters = d.quarters || {}; d.quarters[c.k] = list; return d; }, `Цели на квартал ${c.k}`, { quarters: {} });
  if (next) { S.quarters = next.quarters; cacheNow(); sheetDone(); render(); toast('Цели сохранены'); }
}

/* ---------- важные даты и подарки ---------- */
function importantDates() { return (S.config && S.config.dates) || []; }
function nextOcc(md, from) { const y = Number(from.slice(0, 4)); for (const yy of [y, y + 1]) { const d = yy + '-' + md; if (d >= from) return d; } return null; }
function dateRows(d) {
  const rows = [];
  for (const x of importantDates()) {
    const occ = nextOcc(x.md, d);
    if (occ === d) rows.push(`<button type="button" class="row slim" data-action="dates"><span class="tag gift">Дата</span><span class="rb"><span class="t">${esc(x.title)}</span></span>${x.gift ? `<span class="s">${fmt(x.gift)} ${esc(curSym())}</span>` : ''}</button>`);
    else if (occ === addDays(d, 7)) rows.push(`<button type="button" class="row slim" data-action="dates"><span class="tag gift">Через неделю</span><span class="rb"><span class="t">${esc(x.title)} · ${dm(occ)}</span><span class="m">${x.gift ? 'подарок ~' + fmt(x.gift) + ' ' + esc(curSym()) : 'подарок: впиши бюджет'}</span></span></button>`);
  }
  return rows;
}
function giftsBetween(from, to) { return importantDates().map(x => ({ x, d: nextOcc(x.md, from) })).filter(o => o.d && o.d <= to && o.x.gift); }
function openDates() {
  const list = clone(importantDates()); list.push({ id: null, title: '', md: '', gift: '' });
  S.cur = { type: 'dates', list };
  openSheet(`<h2 class="sh-title">Важные даты</h2>${list.map((x, i) => `<div class="q-edit"><label class="fld" for="dt-${i}">${x.id ? '' : 'Новая дата'}</label><input id="dt-${i}" value="${esc(x.title)}" placeholder="Например: ДР брата"><div class="two"><div><label class="fld" for="dd-${i}">Дата</label><input id="dd-${i}" value="${x.md ? x.md.split('-').reverse().join('.') : ''}" placeholder="дд.мм" inputmode="numeric"></div><div><label class="fld" for="dg-${i}">Подарок, ${esc(curSym())}</label><input id="dg-${i}" inputmode="numeric" value="${esc(x.gift || '')}"></div></div></div>`).join('')}
    <div class="sh-acts"><button type="button" class="btn money block" data-action="dates-save">Сохранить</button></div>`);
}
async function datesSave() {
  const c = S.cur; if (!c || c.type !== 'dates') return;
  const list = [];
  c.list.forEach((x, i) => {
    const title = $('#dt-' + i).value.trim(), m = /^(\d{1,2})[.\-/](\d{1,2})$/.exec($('#dd-' + i).value.trim());
    if (!title || !m) return;
    const o = { id: x.id || 'd' + rid().slice(0, 6), title, md: pad(Number(m[2])) + '-' + pad(Number(m[1])) };
    const g = numOrNull($('#dg-' + i).value); if (g > 0) o.gift = Math.round(g);
    list.push(o);
  });
  if (await writeConfig(cfg => { cfg.dates = list; }, 'Важные даты')) { sheetDone(); toast('Сохранено'); }
}

/* ---------- кредитки: льготный период и страховка ---------- */
function graceRows(d) {
  return accounts().filter(a => a.type === 'debt' && a.graceUntil && (Number(a.balance) || 0) > 0).filter(a => d === a.graceUntil || d === addDays(a.graceUntil, -7)).map(a => `<button type="button" class="row slim" data-action="goal" data-id="${esc((goals().find(g => g.acc === a.id) || {}).id || '')}"><span class="tag pay">${d === a.graceUntil ? 'Сегодня' : 'Через неделю'}</span><span class="rb"><span class="t">${esc(a.name)}: погасить без процентов</span><span class="m">до ${dm(a.graceUntil)} · ${fmt(a.balance)} ${esc(curSym())}</span></span></button>`);
}
function graceChip(a) {
  if (!a || !a.graceUntil || !((Number(a.balance) || 0) > 0)) return '';
  const n = daysBetween(today(), a.graceUntil);
  return `<span class="chip${n <= 7 ? ' bad' : ''}">${n < 0 ? 'льготный период закончился ' + dm(a.graceUntil) : 'без % до ' + dm(a.graceUntil) + ' · ' + n + ' ' + plural(n, 'день', 'дня', 'дней')}</span>`;
}

/* ---------- список покупок из меню ---------- */
function parseIng(s) {
  const m = /^(.+?)\s*[—–-]\s*([\d.,]+)\s*([^\d\s].*)?$/.exec(String(s).trim());
  if (!m) return { name: cap1(String(s).split(/[—–-]/)[0].trim()), qty: null, unit: '' };
  return { name: cap1(m[1].trim()), qty: parseFloat(m[2].replace(',', '.')), unit: (m[3] || '').trim() };
}
function shopList(days) {
  const t = today(), counts = {}, plain = {};
  for (let k = 0; k < days; k++) {
    const d = addDays(t, k), day = (S.meals.days || {})[d] || {};
    for (const meal of Object.keys(day)) if (Array.isArray(day[meal])) for (const e of day[meal]) {
      const r = recipeById(entryId(e)); if (!r) continue;
      if (meal === 'lunch' && isWorkday(d) && !absenceOn(d)) continue; // обед — в столовой
      const parts = isCombo(r) ? comboParts(r) : [r];
      for (const p of parts) { if (!p) continue; if (Array.isArray(p.ingredients) && p.ingredients.length) counts[p.id] = (counts[p.id] || 0) + 1; else plain[p.title] = (plain[p.title] || 0) + 1; }
    }
  }
  const agg = {};
  for (const id of Object.keys(counts)) {
    const r = recipeById(id), batches = Math.ceil(counts[id] / (Number(r.portions) || 1));
    for (const s of r.ingredients) {
      const g = parseIng(s), key = norm(g.name) + '|' + g.unit;
      const o = agg[key] = agg[key] || { name: g.name, unit: g.unit, qty: 0, loose: g.qty == null, from: new Set() };
      if (g.qty != null) o.qty += g.qty * batches; o.from.add(r.title);
    }
  }
  const items = Object.values(agg).map(o => ({ key: norm(o.name + ' ' + o.unit), label: o.name, amount: o.loose || !o.qty ? (o.unit || '') : (Math.round(o.qty * 10) / 10).toString().replace('.', ',') + ' ' + o.unit, from: Array.from(o.from).join(', ') }));
  Object.keys(plain).forEach(n => items.push({ key: norm(n), label: n, amount: plain[n] > 1 ? '× ' + plain[n] : '', from: '' }));
  (LS.get('bj-shop-extra') || []).forEach(n => items.push({ key: 'x:' + norm(n), label: n, amount: '', from: '', extra: true }));
  return items.sort((a, b) => a.label.localeCompare(b.label, 'ru'));
}
function openShop(days) {
  days = days || (S.cur && S.cur.type === 'shop' && S.cur.days) || 7;
  S.cur = { type: 'shop', days };
  const items = shopList(days), got = new Set(LS.get('bj-shop-got') || []);
  const todo = items.filter(x => !got.has(x.key)), done = items.filter(x => got.has(x.key));
  const row = x => `<button type="button" class="shop-i${got.has(x.key) ? ' got' : ''}" data-action="shop-tick" data-key="${esc(x.key)}"><span class="cb">${got.has(x.key) ? '✓' : ''}</span><span class="sn">${esc(x.label)}${x.from ? `<small>${esc(x.from)}</small>` : ''}</span><span class="sa">${esc(x.amount)}</span></button>`;
  openSheet(`<h2 class="sh-title">Список покупок</h2>
    <div class="seg" role="group">${[[3, '3 дня'], [7, 'Неделя']].map(([v, l]) => `<button type="button" data-action="shop-days" data-days="${v}" aria-pressed="${v === days}">${l}</button>`).join('')}</div>
    ${items.length ? `<div class="stack shop">${todo.map(row).join('')}${done.map(row).join('')}</div>` : '<p class="note">Выбери блюда на ближайшие дни — список соберётся сам.</p>'}
    <div class="form-row" style="margin-top:12px"><input id="shop-add" placeholder="Добавить своё"><button type="button" class="btn" data-action="shop-add">+</button></div>
    ${done.length ? '<div class="sh-acts"><button type="button" class="btn block" data-action="shop-clear">Убрать купленное</button></div>' : ''}`, true);
}

/* ---------- поиск по заметкам ---------- */
async function notesIndex() {
  if (!S.notes || !S.notes.shas) return null;
  const idx = LS.get('bj-nidx') || {}, src = notesSrc(), need = Object.entries(S.notes.shas).filter(([, sha]) => idx[sha] == null);
  for (let i = 0; i < need.length; i += 6) {
    await Promise.all(need.slice(i, i + 6).map(async ([, sha]) => {
      try { const r = await GH.req('GET', `/repos/${encodeURIComponent(src.owner)}/${encodeURIComponent(src.repo)}/git/blobs/${sha}`); if (r.ok) idx[sha] = b64dec((await r.json()).content || ''); } catch (_) {}
    }));
    const box = $('#notes-res'); if (box) box.innerHTML = `<p class="loading"><span class="spin" aria-hidden="true"></span>Читаю заметки: ${Math.min(i + 6, need.length)} из ${need.length}</p>`;
  }
  const keep = {}; Object.values(S.notes.shas).forEach(sha => { if (idx[sha] != null) keep[sha] = idx[sha]; });
  LS.set('bj-nidx', keep);
  return keep;
}
let notesQT = 0;
function notesSearch(q) {
  clearTimeout(notesQT);
  notesQT = setTimeout(async () => {
    const box = $('#notes-res'); if (!box) return;
    q = norm(q); if (q.length < 2) { box.innerHTML = ''; return; }
    const idx = await notesIndex(); if (!idx) { box.innerHTML = ''; return; }
    const res = [];
    for (const [path, sha] of Object.entries(S.notes.shas)) {
      const name = path.split('/').pop().replace(/\.md$/i, ''), flat = (idx[sha] || '').replace(/\s+/g, ' '), low = flat.toLowerCase().replace(/ё/g, 'е');
      const inName = norm(name).includes(q), at = low.indexOf(q);
      if (!inName && at < 0) continue;
      let snip = '';
      if (at >= 0) { const sp = flat.lastIndexOf(' ', Math.max(0, at - 30)); const s0 = sp > 0 ? sp + 1 : 0; snip = (s0 ? '…' : '') + flat.slice(s0, s0 + 120); }
      res.push({ path, name, snip, score: inName ? 0 : 1 });
    }
    res.sort((a, b) => a.score - b.score || a.name.localeCompare(b.name, 'ru'));
    const hl = s => { const e = esc(s), i = norm(e).indexOf(q); return i < 0 ? e : e.slice(0, i) + '<mark>' + e.slice(i, i + q.length) + '</mark>' + e.slice(i + q.length); };
    box.innerHTML = res.length ? `<div class="stack">${res.slice(0, 30).map(r => `<button type="button" class="nt-hit" data-action="note" data-path="${esc(r.path)}"><b>${hl(r.name)}</b>${r.snip ? `<small>${hl(r.snip)}</small>` : ''}</button>`).join('')}</div>` : '<p class="note">Ничего не нашлось.</p>';
  }, 250);
}

/* ---------- режим фокуса ---------- */
function timerElapsed(tm) { tm = tm || timerState(); if (!tm) return 0; return Math.max(0, (tm.paused || Date.now()) - tm.start - (tm.pausedMs || 0)); }
function openFocus() {
  const tm = timerState(); if (!tm) return;
  const L = tm.n ? S.lessons.find(l => String(l.n) === String(tm.n)) : null;
  const el = $('#focus');
  el.innerHTML = `<div class="fc-in"><div class="fc-top"><span class="tag study">Фокус</span><button type="button" class="sheet-x" data-action="focus-hide" aria-label="Свернуть">—</button></div>
    <div class="fc-title">${L ? esc(lessonTitle(L)) : 'Учёба'}</div><div class="fc-time" id="fc-time"></div>
    ${L && Array.isArray(L.goals) && L.goals.length ? `<ol class="fc-goals">${L.goals.map(g => `<li>${esc(g)}</li>`).join('')}</ol>` : ''}
    ${L && L.practice ? `<div class="fc-goals"><b>Практика · 10–15 мин</b><span>${esc(L.practice)}</span></div>` : ''}
    <div class="fc-acts"><button type="button" class="btn block" data-action="focus-pause">${tm.paused ? '▶ Продолжить' : '⏸ Пауза'}</button><button type="button" class="btn study block" data-action="timer-stop-real">■ Закончить</button></div></div>`;
  el.hidden = false; document.body.classList.add('locked');
  renderTimerChip();
}
function hideFocus() { const el = $('#focus'); if (el) { el.hidden = true; document.body.classList.remove('locked'); } }
/* ---------- план денег: бюджет «на жизнь», регулярные платежи, цели ---------- */
function moneyCfg() { return (S.config && S.config.money) || {}; }
function moneyPlan() { return moneyCfg().plan || null; }
function regulars() { return moneyCfg().regular || []; }
function goals() { return (moneyCfg().goals || []).filter(g => !(demo() && (g.type === 'debt' || demoBad(g.name)))); }
function acctById(id) { return accounts().find(a => a.id === id) || null; }
let regCache = { cfg: null, list: [] };
const regItem = new WeakMap();
function regMatchers() {
  const rg = regulars();
  if (regCache.cfg !== rg) regCache = { cfg: rg, list: rg.filter(r => !r.cash).map(r => ({ r, words: (r.match && r.match.length ? r.match : [r.name]).filter(Boolean).map(norm) })) };
  return regCache.list;
}
function regularOf(x) {
  const k = kindOf(x); if (k !== 'spend' && k !== 'transfer') return null;
  const ms = regMatchers(), hit = regItem.get(x);
  if (hit && hit.cfg === regCache.cfg) return hit.res;
  const n = norm((x.name || '') + ' ' + (x.raw || ''));
  const c = ms.filter(m => m.words.some(w => n.includes(w))).map(m => m.r);
  let res = c[0] || null;
  if (c.length > 1) { const amt = Number(x.amount) || 0; res = c.slice().sort((a, b) => Math.abs((Number(a.amount) || 0) - amt) - Math.abs((Number(b.amount) || 0) - amt))[0]; }
  regItem.set(x, { cfg: regCache.cfg, res });
  return res;
}
function isLiving(x) { const p = moneyPlan() || {}; if (kindOf(x) === 'cash') return true; return kindOf(x) === 'spend' && !(p.fixedCats || []).includes(x.cat) && !regularOf(x); }
const sumAmt = list => list.reduce((a, x) => a + (Number(x.amount) || 0), 0);
function regularTotal() { return regulars().reduce((a, r) => a + (Number(r.amount) || 0), 0); }
function budgetNow() {
  const p = moneyPlan(); if (!p || !p.living) return null;
  const t = today(), start = periodOf(t), end = periodEnd(start);
  if (!periodMonths(start).every(mk => S.money[mk])) return null;
  const items = periodItems(start).filter(isLiving);
  const cashReg = regulars().filter(r => r.cash).reduce((a, r) => a + (Number(r.amount) || 0), 0);
  const spent = sumAmt(items) - Math.min(cashReg, sumAmt(items.filter(x => kindOf(x) === 'cash'))), spentToday = sumAmt(items.filter(x => x.date === t && kindOf(x) !== 'cash'));
  const daysLeft = daysBetween(t, end) + 1;
  const todayCap = (p.living - (spent - spentToday)) / daysLeft;
  return { living: p.living, spent, left: p.living - spent, daysLeft, perDay: (p.living - spent) / daysLeft, todayCap, spentToday, start, end };
}
function renderDayChip() {
  const el = $('#day-chip'); if (!el) return;
  const b = S.ready ? budgetNow() : null;
  if (!b) { el.hidden = true; return; }
  el.hidden = false;
  const over = b.left < 0;
  el.classList.toggle('over', over);
  el.textContent = over ? `перерасход ${fmt(Math.round(-b.left))} ₽` : `${fmt(Math.max(0, Math.floor(b.perDay)))} ₽/день`;
  el.setAttribute('aria-label', over ? `Бюджет на жизнь превышен на ${fmt(Math.round(-b.left))} рублей` : `Можно тратить ${fmt(Math.floor(b.perDay))} рублей в день до ${dm(b.end)}`);
}
function nextDue(r, from) {
  if (!r.day) return null;
  const f = pd(from || today());
  for (let k = 0; k < 2; k++) {
    const y = f.getFullYear(), m = f.getMonth() + k;
    const last = new Date(y, m + 1, 0).getDate();
    const d = ds(new Date(y, m, Math.min(Number(r.day), last), 12));
    if (d >= (from || today())) return d;
  }
  return null;
}
function regularPaid(r) {
  const start = periodOf(today());
  if (r.cash) return periodItems(start).some(x => kindOf(x) === 'cash');
  return periodItems(start).some(x => regularOf(x) === r);
}
function freePerMonth() { const p = moneyPlan() || {}; return (Number(p.salary) || 0) - regularTotal() - (Number(p.living) || 0); }
// Помесячная прикидка: свободные деньги (+ ожидаемые разовые) идут сначала на кредитку, потом на долг Сбера, остальное — на цель накопления.
function simulatePlan() {
  const free = freePerMonth(); if (!(free > 0)) return null;
  const debts = goals().filter(g => g.type === 'debt').map(g => ({ g, a: acctById(g.acc) })).filter(o => o.a).map(o => ({ id: o.g.id, bal: Math.max(0, Number(o.a.balance) || 0), done: null }));
  const save = goals().filter(g => g.type === 'save').map(g => ({ g, a: acctById(g.acc) })).filter(o => o.a)[0];
  let car = save ? Number(save.a.balance) || 0 : 0, carDone = null;
  const exp = moneyCfg().expected || [];
  let pay = periodShift(periodOf(today()), 1);
  debts.forEach(d => { if (d.bal <= 0) d.done = today(); });
  for (let k = 0; k < 60; k++, pay = periodShift(pay, 1)) {
    const prev = periodShift(pay, -1);
    let cash = free + exp.filter(e => e.date && e.date > prev && e.date <= pay && e.date >= today()).reduce((a, e) => a + (Number(e.amount) || 0), 0)
      - plannedBuys().filter(x => !x.done && x.amount && (x.date ? x.date > prev && x.date <= pay && x.date >= today() : k === 0)).reduce((a, x) => a + Number(x.amount), 0)
      - giftsBetween(prev > today() ? addDays(prev, 1) : today(), pay).reduce((a, o) => a + Number(o.x.gift), 0);
    for (const d of debts) { const a = acctById((goals().find(g => g.id === d.id) || {}).acc); if (d.bal > 0 && a && a.insurance) d.bal += Number(a.insurance); }
    for (const d of debts) { if (d.bal <= 0) continue; const x = Math.min(d.bal, cash); d.bal -= x; cash -= x; if (d.bal <= 0.5 && !d.done) d.done = pay; }
    car += cash;
    if (save && save.g.target && !carDone && car >= save.g.target) carDone = pay;
    if (debts.every(d => d.done) && (!save || !save.g.target || carDone)) break;
  }
  return { free, debts, carDone, save };
}
const MON_P = ['январе','феврале','марте','апреле','мае','июне','июле','августе','сентябре','октябре','ноябре','декабре'];
const monthName = d => MON_P[pd(d).getMonth()] + (pd(d).getFullYear() !== pd(today()).getFullYear() ? ' ' + pd(d).getFullYear() : '');
function monthsUntil(d) { return Math.max(1, Math.round(daysBetween(today(), d) / 30.4)); }
function goalHtml(g, sim) {
  const a = acctById(g.acc); if (!a) return '';
  const cur = Number(a.balance) || 0, stale = a.asOf && daysBetween(a.asOf, today()) > (g.type === 'debt' ? 5 : 20);
  let pct = null, lines = [];
  if (g.type === 'debt') {
    if (g.start) { pct = Math.max(0, Math.min(100, (g.start - cur) / g.start * 100)); lines.push(`погашено ${fmt(g.start - cur)} из ${fmt(g.start)}`); }
    if (cur <= 0) lines.push(stale ? 'был закрыт' : 'закрыто ✓');
    else {
      const sd = sim && sim.debts.find(d => d.id === g.id);
      if (sd && sd.done) lines.push(`по плану закроется в ${monthName(sd.done)}`);
      if (g.by) lines.push(`чтобы к ${dm(g.by)} — по ${fmt(Math.ceil(cur / monthsUntil(g.by)))} ₽/мес`);
    }
  } else {
    if (g.target) {
      pct = Math.max(0, Math.min(100, cur / g.target * 100));
      lines.push(`${fmt(cur)} из ${fmt(g.target)}`);
      if (sim && sim.carDone) lines.push(`после долгов — к ${monthName(sim.carDone)}`);
      if (g.by && cur < g.target) lines.push(`чтобы к ${dm(g.by)} — по ${fmt(Math.ceil((g.target - cur) / monthsUntil(g.by)))} ₽/мес`);
    } else lines.push('задай сумму цели и срок');
  }
  if (a.insurance && cur > 0) lines.push(`страховка ${fmt(a.insurance)} ₽/мес`);
  if (stale) lines.push(`остаток на ${dm(a.asOf)} — обнови`);
  const gc = g.type === 'debt' ? graceChip(a) : '';
  const urgent = a.graceUntil && daysBetween(today(), a.graceUntil) <= 10 && cur > 0;
  return `<details class="goal ${g.type}" data-k="goal-${esc(g.id)}"${openAttr('goal-' + g.id)}><summary><span class="gt"><b>${esc(g.name)}</b><span class="gv">${g.type === 'debt' && cur > 0 ? '−' : ''}${fmt(cur)}</span></span>${pct != null ? `<span class="bar"><i style="width:${pct.toFixed(1)}%"></i></span>` : ''}${urgent ? gc : ''}</summary><div class="gd"><span class="gm">${esc(lines.join(' · '))}</span>${urgent ? '' : gc}<button type="button" class="btn sm" data-action="goal" data-id="${esc(g.id)}">Изменить</button></div></details>`;
}
function budgetHtml() {
  if (!S.ready || !S.config) return '';
  const p = moneyPlan(), b = budgetNow(), cur = esc(curSym());
  if (!p || !b) return '';
  const pct = Math.max(0, Math.min(100, b.spent / b.living * 100)), cn = canteenInfo();
  return `<details class="budget${b.left < 0 ? ' over' : ''}" data-k="budget"${openAttr('budget')}><summary><span class="gt"><b>На жизнь до ${dm(b.end)}</b><span class="gv">${b.left < 0 ? '−' + fmt(Math.round(-b.left)) : fmt(Math.max(0, Math.floor(b.perDay))) + '<small> ₽/день</small>'}</span></span><span class="bar"><i style="width:${pct.toFixed(1)}%"></i></span></summary><div class="gd"><span class="gm">потрачено ${fmt(Math.round(b.spent))} из ${fmt(b.living)} · осталось ${fmt(Math.round(b.left))} ${cur} на ${b.daysLeft} ${plural(b.daysLeft, 'день', 'дня', 'дней')}</span>${cn ? `<span class="gm">столовая до ${dm(cn.end)}: ${cn.meals} ${plural(cn.meals, 'обед', 'обеда', 'обедов')} ≈ ${fmt(cn.need)} ${cur} наличными${cn.cashLeft ? ` · на руках ~${fmt(cn.cashLeft)}` : ''}</span>` : ''}<button type="button" class="btn sm" data-action="budget">Настроить</button></div></details>`;
}
/* ---------- до зарплаты: хватит ли денег при нынешнем темпе ---------- */
const median = a => { const b = a.slice().sort((x, y) => x - y), n = b.length; return n ? (n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2) : 0; };
const bigLim = () => Math.max(2000, ((moneyPlan() || {}).living || 30000) * 0.07);
// Обычный темп «на жизнь» по карте (без наличных и без крупных разовых покупок) за последние ~2 недели.
function livingPace() {
  const t = today(), start = periodOf(t), from = daysBetween(start, t) >= 7 ? (addDays(t, -14) < start ? start : addDays(t, -14)) : addDays(t, -14);
  const to = addDays(t, -1), days = daysBetween(from, to) + 1;
  const mks = Array.from(new Set([monthKey(from), monthKey(to)]));
  if (days < 5 || !mks.every(mk => S.money[mk])) return null;
  const list = mks.flatMap(mk => (S.money[mk].items || [])).filter(x => x.date >= from && x.date <= to && kindOf(x) === 'spend' && isLiving(x));
  const big = purchases(list).filter(q => q.amount >= bigLim());
  const bigSum = sumAmt(big);
  return { perDay: Math.max(0, (sumAmt(list) - bigSum) / days), days, big: big.length, bigSum };
}
function paydayForecast() {
  const av = availableNow(), b = budgetNow();
  if (!b || !av.cards.length || av.missing.length) return null;
  const t = today(), end = b.end, days = b.daysLeft, have = av.sum + av.delta;
  const regs = regulars().filter(r => !r.cash && !regularPaid(r)).map(r => ({ r, d: nextDue(r) })).filter(o => o.d && o.d <= end);
  const buys = plannedBuys().filter(x => !x.done && Number(x.amount) > 0 && x.date && x.date >= t && x.date <= end);
  const cn = canteenInfo(), cashNeed = cn ? Math.max(0, cn.need - cn.cashLeft) : 0;
  const pace = livingPace(), perDay = pace ? pace.perDay : b.living / (daysBetween(b.start, end) + 1);
  const regSum = regs.reduce((a, o) => a + (Number(o.r.amount) || 0), 0), buySum = sumAmt(buys);
  const free = have - regSum - buySum - cashNeed;
  const stale = av.known.some(a => a.asOf && daysBetween(a.asOf, t) > 5);
  return { have, regs, regSum, buys, buySum, cashNeed, cn, pace, perDay, days, end, payday: addDays(end, 1), free, projected: free - perDay * days, safe: free / days, stale };
}
function forecastHtml() {
  if (!S.ready || !S.config) return '';
  const f = paydayForecast(); if (!f) return '';
  const bad = f.projected < 0, cur = esc(curSym());
  const head = bad ? `не хватит ~${fmt(Math.round(-f.projected / 100) * 100)} ${cur}` : `хватит, останется ~${fmt(Math.round(f.projected / 100) * 100)} ${cur}`;
  const sub = f.free <= 0 ? 'денег на картах уже меньше, чем нужно на платежи до зарплаты'
    : bad ? `чтобы дотянуть без кредитки — не больше ${fmt(Math.floor(f.safe / 10) * 10)} ${cur}/день (сейчас ~${fmt(Math.round(f.perDay / 10) * 10)})`
    : `при темпе ~${fmt(Math.round(f.perDay / 10) * 10)} ${cur}/день`;
  return `<button type="button" class="budget fc${bad ? ' over' : ''}" data-action="fc"><span class="gt"><b>До зарплаты ${f.days} ${plural(f.days, 'день', 'дня', 'дней')}</b><span class="gv">${esc(head)}</span></span><span class="gm">${esc(sub)}${f.stale ? ' · остатки на картах давно не обновлялись' : ''}</span></button>`;
}
function openForecast() {
  const f = paydayForecast(); if (!f) return;
  const cur = esc(curSym()), sig = v => (v < 0 ? '−' : '') + fmt(Math.abs(Math.round(v)));
  S.cur = { type: 'fc' };
  openSheet(`<h2 class="sh-title">До зарплаты ${dm(f.payday)}</h2>
    <div class="big-num">${f.projected < 0 ? '−' + fmt(Math.round(-f.projected)) : fmt(Math.round(f.projected))}<small> ${cur} ${f.projected < 0 ? 'не хватит' : 'останется'}</small></div>
    <div class="kv"><span>Сейчас на картах</span><span class="v">${fmt(Math.round(f.have))}</span>
    ${f.regs.map(o => `<span>${esc(o.r.name)} · ${dm(o.d)}</span><span class="v">−${fmt(o.r.amount)}</span>`).join('')}
    ${f.buys.map(x => `<span>${esc(x.name)} · ${dm(x.date)}</span><span class="v">−${fmt(x.amount)}</span>`).join('')}
    ${f.cashNeed ? `<span>Наличные на столовую (${f.cn.meals} ${plural(f.cn.meals, 'обед', 'обеда', 'обедов')})</span><span class="v">−${fmt(Math.round(f.cashNeed))}</span>` : ''}
    <span>Обычные траты: ${f.days} ${plural(f.days, 'день', 'дня', 'дней')} × ~${fmt(Math.round(f.perDay))}</span><span class="v">−${fmt(Math.round(f.perDay * f.days))}</span>
    <span class="sum">К зарплате</span><span class="v sum${f.projected >= 0 ? ' pos' : ''}">${sig(f.projected)}</span></div>
    <p class="note">${f.free > 0 ? `Чтобы дотянуть до ${dm(f.payday)} без кредитки, тратить на жизнь по карте не больше <b>${fmt(Math.floor(f.safe))} ${cur} в день</b>.` : 'Денег на картах не хватает даже на платежи до зарплаты: что-то из них придётся перенести или закрыть из накоплений, а не кредиткой.'}
    ${f.pace ? ` Темп посчитан по последним ${f.pace.days} ${plural(f.pace.days, 'дню', 'дням', 'дням')}${f.pace.big ? `, без ${f.pace.big} ${plural(f.pace.big, 'крупной покупки', 'крупных покупок', 'крупных покупок')} на ${fmt(Math.round(f.pace.bigSum))} ${cur}` : ''}.` : ' Темп пока взят из бюджета на жизнь: данных за последние дни мало.'}
    ${f.stale ? ' Остатки на картах давно не обновлялись — прогноз точнее, если вписать их заново.' : ''}</p>
    <div class="sh-acts"><button type="button" class="btn block" data-action="acct-cards">Обновить остатки на картах</button></div>`);
}

/* ---------- лимиты по категориям (бюджетный месяц, только траты «на жизнь») ---------- */
function limits() { const L = moneyCfg().limits || {}; const o = {}; Object.keys(L).forEach(c => { if (Number(L[c]) > 0) o[c] = Number(L[c]); }); return o; }
function livingByCat(start) {
  const out = {};
  periodItems(start).filter(x => kindOf(x) === 'spend' && isLiving(x)).forEach(x => { const c = x.cat || otherCat(); out[c] = (out[c] || 0) + (Number(x.amount) || 0); });
  return out;
}
function limitsNow() {
  const L = limits(); if (!Object.keys(L).length) return null;
  const t = today(), start = periodOf(t), end = periodEnd(start);
  if (!periodMonths(start).every(mk => S.money[mk])) return null;
  const by = livingByCat(start), len = daysBetween(start, end) + 1, k = daysBetween(start, t) + 1;
  const rows = Object.entries(L).map(([c, lim]) => {
    const v = by[c] || 0, pace = lim * k / len;
    return { c, lim, v, st: v > lim ? 'over' : v > lim * 0.4 && v > pace * 1.15 ? 'fast' : 'ok' };
  }).sort((a, b) => b.v / b.lim - a.v / a.lim);
  const loose = Object.entries(by).filter(([c]) => !(c in L)).sort((a, b) => b[1] - a[1]);
  return { rows, loose, k, len, end };
}
function limitsHtml() {
  if (!S.ready || !S.config || !moneyPlan()) return '';
  const ln = limitsNow(), cur = esc(curSym());
  if (!ln) return Object.keys(limits()).length ? '' : `<button type="button" class="anom lim-ask" data-action="lim"><span class="an-ic">${ico('warn')}</span><span class="an-t">Задай лимиты по категориям — увидишь, где уходят деньги</span><span class="an-go">›</span></button>`;
  const over = ln.rows.filter(r => r.st === 'over').length, fast = ln.rows.filter(r => r.st === 'fast').length;
  const note = over || fast ? [over ? `${over} ${plural(over, 'превышен', 'превышено', 'превышено')}` : '', fast ? `${fast} быстрее плана` : ''].filter(Boolean).join(' · ') : 'всё в пределах';
  const row = r => `<button type="button" class="reg lim ${r.st}" data-action="lim"><span class="rn">${esc(r.c)}</span><span class="ra">${fmt(Math.round(r.v))} <small>из ${fmt(r.lim)}</small></span><span class="bar"><i style="width:${Math.max(2, Math.min(100, r.v / r.lim * 100)).toFixed(1)}%"></i></span><span class="rw">${r.st === 'over' ? `перерасход ${fmt(Math.round(r.v - r.lim))} ${cur}` : `осталось ${fmt(Math.round(r.lim - r.v))} ${cur}` + (r.st === 'fast' ? ' · тратится быстрее, чем идёт месяц' : '')}</span></button>`;
  return `<details class="regs lims${over ? ' bad' : ''}" data-k="lims"${openAttr('lims')}><summary><span class="rs-t">Лимиты по категориям</span><span class="sec-note">${esc(note)}</span></summary><div class="stack">${ln.rows.map(row).join('')}</div>${ln.loose.length ? `<p class="note">Без лимита: ${esc(ln.loose.map(([c, v]) => c + ' ' + fmt(Math.round(v))).join(', '))} ${cur}</p>` : ''}<button type="button" class="link-btn" data-action="lim">Изменить лимиты</button></details>`;
}
function fullPeriodsBefore(start, n) {
  const since = moneyCfg().since, out = [];
  for (let p = periodShift(start, -1), k = 0; k < n; p = periodShift(p, -1), k++) {
    if (since && p < periodOf(since)) break;
    if (!periodMonths(p).every(mk => S.money[mk])) break;
    out.push(p);
  }
  return out;
}
// Подсказка: средние траты по категориям за прошлые месяцы, ужатые до бюджета «на жизнь» минус обычные наличные.
// Крупные разовые покупки в подсказку не идут: лимит — про обычные траты, а не про разовый телефон.
function livingByCatUsual(start, to) {
  const list = periodItems(start).filter(x => kindOf(x) === 'spend' && isLiving(x) && (!to || x.date <= to)), out = {};
  purchases(list).filter(q => q.amount < bigLim()).forEach(q => { out[q.cat] = (out[q.cat] || 0) + q.amount; });
  return out;
}
function suggestLimits() {
  const p = moneyPlan() || {}, t = today(), cur = periodOf(t), ps = fullPeriodsBefore(cur, 3);
  const k = daysBetween(cur, t), len = daysBetween(cur, periodEnd(cur)) + 1;
  const src = ps.map(q => ({ by: livingByCatUsual(q), w: 1, cash: sumAmt(periodItems(q).filter(x => kindOf(x) === 'cash')) }));
  if (k >= 7) src.push({ by: Object.fromEntries(Object.entries(livingByCatUsual(cur, addDays(t, -1))).map(([c, v]) => [c, v * len / k])), w: 1, cash: null });
  if (!src.length) return null;
  const avg = {};
  src.forEach(o => Object.entries(o.by).forEach(([c, v]) => { avg[c] = (avg[c] || 0) + v / src.length; }));
  const cs = src.filter(o => o.cash != null), cashAvg = cs.length ? cs.reduce((a, o) => a + o.cash, 0) / cs.length : 0;
  const target = Math.max(0, (Number(p.living) || 0) - cashAvg), total = Object.values(avg).reduce((a, v) => a + v, 0);
  const sc = total > target && total > 0 ? target / total : 1, out = {};
  Object.entries(avg).forEach(([c, v]) => { const x = Math.floor(v * sc / 100) * 100; if (x >= 300) out[c] = x; });
  return { limits: out, cashAvg: Math.round(cashAvg), target: Math.round(target), total: Math.round(total), periods: src.length };
}
async function openLimits() {
  const start = periodOf(today()), since = moneyCfg().since;
  const need = Array.from(new Set([1, 2, 3].flatMap(k => periodMonths(periodShift(start, -k))))).filter(mk => !since || mk >= monthKey(since));
  try { await ensureMoney(need); } catch (_) {}
  const L = limits(), sug = suggestLimits(), p = moneyPlan() || {}, cur = esc(curSym());
  const list = cats().filter(c => !(p.fixedCats || []).includes(c));
  S.cur = { type: 'limits', sug };
  openSheet(`<h2 class="sh-title">Лимиты на месяц</h2>
    <p class="sh-meta">Сколько можно потратить по категории за бюджетный месяц (с ${pStartDay()}-го). Аренда, связь и регулярные платежи сюда не входят. Пусто — без лимита.</p>
    ${sug ? `<button type="button" class="btn block" data-action="lim-suggest">Подставить по прошлым тратам</button><p class="note">Обычные траты на жизнь по карте (без крупных разовых покупок) — ~${fmt(sug.total)} ${cur} в месяц. Бюджет ${fmt(p.living || 0)} минус наличные ~${fmt(sug.cashAvg)} — на лимиты остаётся ${fmt(sug.target)} ${cur}${sug.total > sug.target ? ', поэтому подсказка урезана пропорционально' : ''}.</p>` : ''}
    <div class="lim-form">${list.map((c, i) => `<label class="lim-in" for="lm-${i}"><span>${esc(c)}</span><input id="lm-${i}" data-lim="${esc(c)}" inputmode="numeric" value="${esc(L[c] || '')}" placeholder="—"></label>`).join('')}</div>
    <p class="note" id="lim-sum"></p>
    <div class="sh-acts"><button type="button" class="btn money block" data-action="lim-save">Сохранить</button></div>`);
  limSum();
}
function limSum() {
  const el = document.getElementById('lim-sum'); if (!el) return;
  const p = moneyPlan() || {}, sug = S.cur && S.cur.sug, cur = curSym();
  let s = 0; document.querySelectorAll('[data-lim]').forEach(i => { s += numOrNull(i.value) || 0; });
  const room = (Number(p.living) || 0) - (sug ? sug.cashAvg : 0);
  el.textContent = `Сумма лимитов: ${fmt(Math.round(s))} ${cur}` + (p.living ? ` из ${fmt(Math.round(room))} ${cur} (бюджет на жизнь${sug ? ' минус наличные' : ''})` + (s > room ? ' — больше бюджета' : '') : '');
  el.classList.toggle('err', !!p.living && s > room);
}
document.addEventListener('input', e => { if (e.target && e.target.dataset && 'lim' in e.target.dataset) limSum(); });
function limSuggestFill() { const sug = S.cur && S.cur.sug; if (!sug) return; document.querySelectorAll('[data-lim]').forEach(i => { i.value = sug.limits[i.dataset.lim] || ''; }); limSum(); }
async function limitsSave() {
  const L = {}; document.querySelectorAll('[data-lim]').forEach(i => { const v = numOrNull(i.value); if (v > 0) L[i.dataset.lim] = Math.round(v); });
  const ok = await writeConfig(c => { c.money = c.money || {}; if (Object.keys(L).length) c.money.limits = L; else delete c.money.limits; }, `Деньги: лимиты по категориям (${Object.keys(L).length})`);
  if (ok) { sheetDone(); toast(Object.keys(L).length ? 'Лимиты сохранены' : 'Лимиты убраны'); }
}

/* ---------- похожее на регулярные платежи: повторы с той же суммой примерно в тот же день ---------- */
const recKey = x => norm(x.name).replace(/[0-9№#*•.,:;!?()«»"'\/\\+\-–—]+/g, ' ').replace(/\s+/g, ' ').trim();
function recurringGuess() {
  const since = moneyCfg().since || '0000', no = new Set(moneyCfg().notRegular || []);
  const list = Object.values(S.money).flatMap(m => (m && m.items) || []).filter(x => x.date >= since
    && (kindOf(x) === 'spend' || (kindOf(x) === 'transfer' && x.dir !== 'in' && !['Свои счета', 'Накопления', 'Долги'].includes(x.cat)))
    && !x.group && !regularOf(x));
  const by = {};
  list.forEach(x => { const k = recKey(x); if (k.length >= 3) (by[k] = by[k] || []).push(x); });
  const out = [];
  for (const [k, xs] of Object.entries(by)) {
    if (no.has(k) || xs.length < 2) continue;
    const per = {}; xs.forEach(x => { const p = periodOf(x.date); per[p] = (per[p] || 0) + 1; });
    const ps = Object.keys(per);
    if (ps.length < 2 || Object.values(per).some(n => n > 2)) continue;
    const amts = xs.map(x => Number(x.amount) || 0), med = median(amts);
    if (!(med >= 50) || amts.some(a => Math.abs(a - med) > Math.max(50, med * 0.15))) continue;
    const days = xs.map(x => pd(x.date).getDate()), dmed = Math.round(median(days));
    if (days.some(d => Math.min(Math.abs(d - dmed), 31 - Math.abs(d - dmed)) > 6)) continue;
    const last = xs.slice().sort((a, b) => a.date < b.date ? 1 : -1)[0];
    out.push({ k, name: last.name, amount: Math.round(med), day: dmed, cat: last.cat || otherCat(), n: xs.length, last: last.date });
  }
  return out.sort((a, b) => b.amount - a.amount).slice(0, 8);
}
function recurringHtml() {
  if (!S.ready || !S.config) return '';
  const l = S.recur = recurringGuess(); if (!l.length) return '';
  return `<button type="button" class="anom" data-action="rec"><span class="an-ic">${ico('warn')}</span><span class="an-t">${l.length} ${plural(l.length, 'платёж похож', 'платежа похожи', 'платежей похожи')} на подписку</span><span class="an-go">›</span></button>`;
}
function openRecurring() {
  const l = recurringGuess(), cur = esc(curSym());
  S.cur = { type: 'rec' };
  openSheet(`<h2 class="sh-title">Похоже на регулярные платежи</h2><p class="sh-meta">Одна и та же сумма примерно в один и тот же день в разные месяцы. Если это подписка — добавь в регулярные: она перестанет съедать бюджет на жизнь и появится в прогнозе. Если ненужная — самое время отменить.</p>
    <div class="stack" style="margin-top:12px">${l.length ? l.map(o => `<div class="an-row"><b>${esc(o.name)} — ~${fmt(o.amount)} ${cur}</b><span>около ${o.day}-го · ${o.n} ${plural(o.n, 'раз', 'раза', 'раз')}, последний ${esc(short(o.last))} · ${esc(o.cat)}</span><span class="acct-links"><button type="button" class="link-btn" data-action="rec-add" data-k="${esc(o.k)}">В регулярные</button><button type="button" class="link-btn" data-action="rec-no" data-k="${esc(o.k)}">Не регулярный</button></span></div>`).join('') : '<p class="note">Ничего похожего не нашёл.</p>'}</div>`);
}
async function recurringNo(k) {
  const ok = await writeConfig(c => { c.money = c.money || {}; const l = c.money.notRegular = c.money.notRegular || []; if (!l.includes(k)) l.push(k); }, 'Деньги: не регулярный платёж');
  if (ok) { const l = recurringGuess(); if (l.length) openRecurring(); else { sheetDone(); toast('Готово'); } }
}
function moneyPlanHtml() { return forecastHtml() + budgetHtml() + limitsHtml() + anomHtml(S.ready ? (S.anom = anomalies()) : []) + recurringHtml(); }
function goalsBlockHtml() {
  if (!S.ready || !S.config) return '';
  const sim = simulatePlan(), cur = esc(curSym());
  let h = '';
  const gl = goals();
  if (gl.length) h += `<div class="sec-row"><h2 class="sec">Цели</h2>${sim ? `<span class="sec-note">свободно ~${fmt(Math.round(sim.free))} ${cur}/мес</span>` : ''}</div><div class="stack">${gl.map(g => goalHtml(g, sim)).join('')}</div>`;
  const rg = regulars();
  h += plannedHtml();
  if (rg.length) {
    const t = today();
    const rows = rg.slice().sort((a, c) => (nextDue(a) || '9') < (nextDue(c) || '9') ? -1 : 1).map(r => {
      const nd = nextDue(r), paid = regularPaid(r);
      const when = paid ? 'оплачено ✓' : nd ? (nd === t ? 'сегодня' : daysBetween(t, nd) === 1 ? 'завтра' : `${dm(nd)} · через ${daysBetween(t, nd)} ${plural(daysBetween(t, nd), 'день', 'дня', 'дней')}`) : 'дата не задана';
      return `<button type="button" class="reg" data-action="reg" data-id="${esc(r.id)}"><span class="rn">${esc(r.name)}</span><span class="ra">${fmt(r.amount)} ${cur}</span><span class="rw${paid ? ' ok' : ''}">${r.day ? esc(r.day) + '-го · ' : ''}${esc(when)}</span></button>`;
    }).join('');
    const soon = rg.filter(r => { const nd = nextDue(r); return nd && !regularPaid(r) && daysBetween(t, nd) <= 3; }).length;
    h += `<details class="regs" data-k="regs"${openAttr('regs')}><summary><span class="rs-t">Регулярные платежи</span><span class="sec-note">${fmt(regularTotal())} ${cur}/мес${soon ? ` · ${soon} скоро` : ''}</span></summary><div class="stack">${rows}</div><button type="button" class="link-btn" data-action="reg-new">+ Платёж</button></details>`;
  }
  return h;
}
function openBudget() {
  const p = moneyPlan() || {}, b = budgetNow(), cur = esc(curSym());
  S.cur = { type: 'budget' };
  const reg = regularTotal(), free = freePerMonth();
  openSheet(`<h2 class="sh-title">Бюджет на жизнь</h2>
    ${b ? `<div class="big-num">${b.left < 0 ? '−' + fmt(Math.round(-b.left)) : fmt(Math.max(0, Math.floor(b.perDay)))}<small>${b.left < 0 ? ' ₽ перерасход' : ' ₽ в день до ' + dm(b.end)}</small></div>
    <div class="kv"><span>Бюджет на период</span><span class="v">${fmt(b.living)}</span><span>Потрачено</span><span class="v">${fmt(Math.round(b.spent))}</span><span>Осталось</span><span class="v">${fmt(Math.round(b.left))}</span><span>Дней до ${dm(b.end)}</span><span class="v">${b.daysLeft}</span><span>Сегодня потрачено</span><span class="v">${fmt(Math.round(b.spentToday))} из ${fmt(Math.max(0, Math.floor(b.todayCap)))}</span>${(() => { const cn = canteenInfo(); return cn ? `<span>Столовая до ${dm(cn.end)}</span><span class="v">${cn.meals} × ${fmt(cn.price)} ≈ ${fmt(cn.need)}</span><span>Наличных на руках, примерно</span><span class="v">${fmt(cn.cashLeft)}</span>` : ''; })()}</div>` : ''}
    
    <div class="two"><div><label class="fld" for="bg-living">На жизнь в месяц, ${cur}</label><input id="bg-living" inputmode="numeric" value="${esc(p.living || '')}"></div><div><label class="fld" for="bg-salary">Зарплата в месяц, ${cur}</label><input id="bg-salary" inputmode="numeric" value="${esc(p.salary || '')}"></div></div>
    <div class="kv"><span>Зарплата</span><span class="v">${fmt(p.salary || 0)}</span><span>Регулярные платежи</span><span class="v">−${fmt(reg)}</span><span>На жизнь</span><span class="v">−${fmt(p.living || 0)}</span><span class="sum">${demo() ? 'Свободно на цели' : 'Свободно на долги и цели'}</span><span class="v sum${free >= 0 ? ' pos' : ''}">${free >= 0 ? '' : '−'}${fmt(Math.abs(free))}</span></div>
    <div class="sh-acts"><button type="button" class="btn money block" data-action="budget-save">Сохранить</button></div>`);
}
async function budgetSave() {
  const living = numOrNull($('#bg-living').value), salary = numOrNull($('#bg-salary').value);
  if (!(living > 0)) { toast('Впиши сумму на жизнь'); return; }
  const ok = await writeConfig(c => { c.money = c.money || {}; c.money.plan = Object.assign({ fixedCats: ['Жильё и связь'] }, c.money.plan || {}, { living: Math.round(living) }, salary > 0 ? { salary: Math.round(salary) } : {}); }, `Деньги: бюджет на жизнь ${Math.round(living)}`);
  if (ok) { sheetDone(); toast('Бюджет сохранён'); }
}
function openRegular(id, preset) {
  const r = id ? regulars().find(x => x.id === id) : Object.assign({ id: null, name: '', amount: '', day: '', cat: otherCat() }, preset || {});
  if (!r) return;
  S.cur = { type: 'reg', r };
  openSheet(`<h2 class="sh-title">${id ? esc(r.name) : 'Новый регулярный платёж'}</h2>
    <label class="fld" for="rg-name">Название</label><input id="rg-name" value="${esc(r.name)}" placeholder="Например: Яндекс Плюс">
    <div class="two"><div><label class="fld" for="rg-amount">Сумма, ${esc(curSym())}</label><input id="rg-amount" inputmode="decimal" value="${esc(r.amount)}"></div><div><label class="fld" for="rg-day">Число месяца</label><input id="rg-day" inputmode="numeric" value="${esc(r.day || '')}" placeholder="—"></div></div>
    <label class="fld" for="rg-cat">Категория</label><select id="rg-cat">${catOptions(cats(), r.cat)}</select>
    
    <div class="sh-acts"><button type="button" class="btn money block" data-action="reg-save">Сохранить</button>${id ? '<button type="button" class="btn danger block" data-action="reg-del">Удалить</button>' : ''}</div>`);
}
async function regularSave(del) {
  const c = S.cur; if (!c || c.type !== 'reg') return;
  if (del) { if (await writeConfig(cfg => { cfg.money.regular = (cfg.money.regular || []).filter(x => x.id !== c.r.id); }, `Деньги: удалён платёж ${c.r.name}`)) { sheetDone(); toast('Удалено'); } return; }
  const name = $('#rg-name').value.trim(), amount = numOrNull($('#rg-amount').value), day = numOrNull($('#rg-day').value);
  if (!name || !(amount > 0)) { toast('Нужны название и сумма'); return; }
  const rec = Object.assign({}, c.r, { id: c.r.id || 'r' + rid().slice(0, 6), name, amount: Math.round(amount * 100) / 100, cat: $('#rg-cat').value });
  if (day >= 1 && day <= 31) rec.day = Math.round(day); else delete rec.day;
  if (!rec.match || !rec.match.length || (c.r.name && c.r.name !== name && rec.match.length === 1 && norm(rec.match[0]) === norm(c.r.name))) rec.match = [norm(name)];
  const ok = await writeConfig(cfg => { cfg.money = cfg.money || {}; const l = cfg.money.regular = cfg.money.regular || []; const k = l.findIndex(x => x.id === rec.id); if (k >= 0) l[k] = rec; else l.push(rec); }, `Деньги: платёж ${name}`);
  if (ok) { sheetDone(); toast('Сохранено'); }
}
function openGoal(id) {
  const g = goals().find(x => x.id === id); if (!g) return;
  const a = acctById(g.acc);
  S.cur = { type: 'goal', g };
  openSheet(`<h2 class="sh-title">${esc(g.name)}</h2>
    ${a ? `<p class="sh-meta">${g.type === 'debt' ? 'Остаток долга' : 'Сейчас на счёте'}: ${fmt(a.balance || 0)} ${esc(curSym())}${a.asOf ? ' на ' + dm(a.asOf) : ''}</p>` : ''}
    <label class="fld" for="gl-name">Название</label><input id="gl-name" value="${esc(g.name)}">
    ${g.type === 'save' ? `<label class="fld" for="gl-target">Сколько нужно, ${esc(curSym())}</label><input id="gl-target" inputmode="numeric" value="${esc(g.target || '')}" placeholder="например, 600000">` : `<label class="fld" for="gl-start">Долг в начале, ${esc(curSym())}</label><input id="gl-start" inputmode="numeric" value="${esc(g.start || '')}" placeholder="для полоски прогресса">`}
    <label class="fld" for="gl-by">К какой дате</label><input type="date" id="gl-by" value="${esc(g.by || '')}">
    <label class="fld" for="gl-bal">${g.type === 'debt' ? 'Остаток долга сейчас' : 'Сейчас на счёте'}, ${esc(curSym())}</label><input id="gl-bal" inputmode="decimal" value="${a ? esc(a.balance ?? '') : ''}">
    ${g.type === 'debt' ? `<div class="two"><div><label class="fld" for="gl-grace">Без процентов до</label><input type="date" id="gl-grace" value="${esc((a && a.graceUntil) || '')}"></div><div><label class="fld" for="gl-ins">Страховка, ₽/мес</label><input id="gl-ins" inputmode="decimal" value="${esc((a && a.insurance) || '')}"></div></div>` : ''}
    
    <div class="sh-acts"><button type="button" class="btn money block" data-action="goal-save">Сохранить</button></div>`);
}
async function goalSave() {
  const c = S.cur; if (!c || c.type !== 'goal') return;
  const name = $('#gl-name').value.trim() || c.g.name, by = $('#gl-by').value || null;
  const target = $('#gl-target') ? numOrNull($('#gl-target').value) : null, start = $('#gl-start') ? numOrNull($('#gl-start').value) : null, bal = numOrNull($('#gl-bal').value);
  const ok = await writeConfig(cfg => {
    const g = (cfg.money.goals || []).find(x => x.id === c.g.id); if (!g) return;
    g.name = name; if (by) g.by = by; else delete g.by;
    if ($('#gl-target')) { if (target > 0) g.target = Math.round(target); else delete g.target; }
    if ($('#gl-start')) { if (start > 0) g.start = Math.round(start); else delete g.start; }
    const a = (cfg.money.accounts || []).find(x => x.id === g.acc);
    if (a && bal != null && Number(a.balance) !== bal) { a.balance = Math.round(bal * 100) / 100; a.asOf = today(); a.ts = Date.now(); }
    if (a && $('#gl-grace')) { const gv = $('#gl-grace').value; if (gv) a.graceUntil = gv; else delete a.graceUntil; const iv = numOrNull($('#gl-ins').value); if (iv > 0) a.insurance = Math.round(iv * 100) / 100; else delete a.insurance; }
  }, `Деньги: цель «${name}»`);
  if (ok) { sheetDone(); toast('Сохранено'); }
}
function regularRows(d) {
  /* платёж виден только за день до срока и в день срока; прошедшие дни не показываем (правило Олега, 10.11) */
  const t = today(); if (d < t) return [];
  const nx = addDays(d, 1);
  const row = (r, soon) => `<button type="button" class="row slim" data-action="reg" data-id="${esc(r.id)}"><span class="tag pay">${soon ? 'Завтра платёж' : 'Платёж'}</span><span class="rb"><span class="t">${esc(r.name)}</span></span><span class="s">${fmt(r.amount)} ${esc(curSym())}</span></button>`;
  const out = [];
  regulars().forEach(r => {
    if (regularPaid(r) && d <= periodEnd(periodOf(t))) return;
    if (nextDue(r, d) === d) out.push(row(r, false));
    else if (nextDue(r, nx) === nx) out.push(row(r, true));
  });
  return out;
}
/* ---------- простые графики (одна серия, без легенды) ---------- */
const compact = v => Math.abs(v) >= 1000 ? (Math.round(v / 100) / 10).toString().replace('.', ',') + 'к' : String(Math.round(v));
function barChart(data, o) {
  o = o || {}; const W = 320, H = 150, pb = 22, pt = 18, n = data.length; if (n < 2) return '';
  const max = Math.max(...data.map(d => d.v), 1), gap = 14, bw = Math.min(46, (W - (n - 1) * gap) / n), x0 = (W - (n * bw + (n - 1) * gap)) / 2;
  const bars = data.map((d, i) => { const h = Math.max(2, (H - pb - pt) * d.v / max), x = x0 + i * (bw + gap), y = H - pb - h; return `<g><title>${esc(d.title || d.label + ': ' + fmt(d.v))}</title><path d="M${x},${H - pb} V${y + 4} Q${x},${y} ${x + 4},${y} H${x + bw - 4} Q${x + bw},${y} ${x + bw},${y + 4} V${H - pb} Z" class="ch-bar${d.hi ? ' hi' : ''}"/><text x="${x + bw / 2}" y="${y - 5}" class="ch-v" text-anchor="middle">${esc(o.fmt ? o.fmt(d.v) : compact(d.v))}</text><text x="${x + bw / 2}" y="${H - 6}" class="ch-l" text-anchor="middle">${esc(d.label)}</text></g>`; }).join('');
  return `<figure class="chart ${o.cls || ''}"><figcaption>${esc(o.title || '')}</figcaption><svg viewBox="0 -2 ${W} ${H + 2}" role="img" aria-label="${esc(o.title || '')}"><line x1="0" x2="${W}" y1="${H - pb}" y2="${H - pb}" class="ch-axis"/>${bars}</svg></figure>`;
}
function lineChart(data, o) {
  o = o || {}; const W = 320, H = 130, pl = 6, pr = 6, pt = 16, pb = 20, n = data.length; if (n < 2) return '';
  const ys = data.map(d => d.v), lo = o.min != null ? Math.min(o.min, ...ys) : Math.min(...ys), hi = Math.max(...ys), span = hi - lo || 1;
  const X = i => pl + (W - pl - pr) * i / (n - 1), Y = v => pt + (H - pt - pb) * (1 - (v - lo) / span);
  const pts = data.map((d, i) => `${X(i).toFixed(1)},${Y(d.v).toFixed(1)}`).join(' ');
  const last = data[n - 1], imax = ys.indexOf(hi);
  const lab = (i, above) => `<text x="${Math.min(W - 18, Math.max(18, X(i)))}" y="${Y(data[i].v) + (above ? -7 : 14)}" class="ch-v" text-anchor="middle">${esc(o.fmt ? o.fmt(data[i].v) : compact(data[i].v))}</text>`;
  return `<figure class="chart ${o.cls || ''}"><figcaption>${esc(o.title || '')}</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || '')}"><line x1="0" x2="${W}" y1="${H - pb}" y2="${H - pb}" class="ch-axis"/><polyline points="${pts}" class="ch-line"/>${data.map((d, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(d.v).toFixed(1)}" r="4" class="ch-dot"><title>${esc(d.label + ': ' + (o.fmt ? o.fmt(d.v) : fmt(d.v)))}</title></circle>`).join('')}${lab(n - 1, true)}${imax !== n - 1 ? lab(imax, true) : ''}<text x="${pl}" y="${H - 5}" class="ch-l">${esc(data[0].label)}</text><text x="${W - pr}" y="${H - 5}" class="ch-l" text-anchor="end">${esc(last.label)}</text></svg></figure>`;
}
function spendChartHtml() {
  const since = moneyCfg().since; if (!since) return '';
  const cur = periodOf(today()); const list = [];
  for (let p = periodOf(since), k = 0; p <= cur && k < 24; p = periodShift(p, 1), k++) list.push(p);
  const shown = list.slice(-6);
  const mks = Array.from(new Set(shown.flatMap(periodMonths)));
  if (!mks.every(mk => S.fresh.has('money/' + mk))) { if (!S.chartLoading) { S.chartLoading = true; ensureMoney(mks).then(() => { S.chartLoading = false; renderMoney(); }); } return ''; }
  const data = shown.map(p => { const it = periodItems(p); return { label: MON_S[pd(p).getMonth()] + (p === cur ? '*' : ''), v: sumAmt(it.filter(x => kindOf(x) === 'spend')), hi: p === S.period, title: periodLabel(p) + ': ' + fmt(sumAmt(it.filter(x => kindOf(x) === 'spend'))) + ' ₽' }; });
  return barChart(data, { title: 'Траты по месяцам бюджета' + (shown.includes(cur) ? ' · * — идёт сейчас' : ''), cls: 'money' });
}
/* ---------- портфолио NetDevOps: опыт, звания, ачивки ---------- */
const RANKS = ['Новобранец', 'Курсант', 'Рядовой терминала', 'Ефрейтор скриптов', 'Младший сержант Linux', 'Сержант Git', 'Старшина сетей', 'Прапорщик Python', 'Лейтенант контейнеров', 'Старший лейтенант CI/CD', 'Капитан Ansible', 'Майор Kubernetes', 'Подполковник наблюдаемости', 'Полковник инфраструктуры', 'Генерал NetDevOps'];
const lvlXp = n => 150 * n * (n - 1);
const XP = { lesson: 100, lesson90: 150, part: 40, artifact: 50, project: 250, block: 500, notes: 20 };
function curBlocks() { return (S.curriculum && S.curriculum.blocks) || []; }
function blockLessons(b) { return (b.topics || []).flatMap(t => t.lessons || []); }
function blockSize(b) { return (b.topics || []).reduce((a, t) => a + (t.lessons || []).length + (t.items || []).length, 0); }
function lessonDoneN(n) { const l = S.lessons.find(x => Number(x.n) === Number(n)); return !!(l && l.done); }
function blockClosed(b) { const ls = blockLessons(b); return ls.length > 0 && !(b.topics || []).some(t => (t.items || []).length) && ls.every(lessonDoneN); }
function pfStats() {
  const pf = S.portfolio || {}, projects = pf.projects || [], arts = pf.artifacts || [];
  const done = S.lessons.filter(l => l.done);
  const parts = S.lessons.filter(l => !l.done && (l.progressDates || []).length).reduce((a, l) => a + l.progressDates.length, 0);
  const pDone = projects.filter(p => p.status === 'done'), keyDone = pDone.filter(p => p.key);
  const blocks = curBlocks(), closed = blocks.filter(blockClosed);
  const total = blocks.reduce((a, b) => a + blockSize(b), 0) || 1;
  const topicsDone = blocks.reduce((a, b) => a + blockLessons(b).filter(lessonDoneN).length, 0);
  const notes = S.notesDays ? S.notesDays.length : 0;
  const xp = done.reduce((a, l) => a + (Number(l.need) >= 90 ? XP.lesson90 : XP.lesson), 0) + parts * XP.part + arts.length * XP.artifact + pDone.length * XP.project + closed.length * XP.block + notes * XP.notes;
  let lvl = 1; while (lvl < RANKS.length && xp >= lvlXp(lvl + 1)) lvl++;
  const from = lvlXp(lvl), to = lvl < RANKS.length ? lvlXp(lvl + 1) : xp;
  return { xp, lvl, rank: RANKS[lvl - 1], next: RANKS[lvl] || null, from, to, pctLvl: to > from ? (xp - from) / (to - from) * 100 : 100,
    lessons: done.length, parts, arts, projects, pDone: pDone.length, keyDone: keyDone.length, blocks, closed, total, topicsDone, pctPath: topicsDone / total * 100, notes, streak: studyStreakWeeks() };
}
// недели подряд (последние завершённые), где все учебные окна были использованы
function studyStreakWeeks() {
  if (!S.config || !(S.config || {}).study) return 0;
  const st = (S.config || {}).study.start; if (!st) return 0;
  let w = addDays(mondayOf(today()), -7), n = 0;
  while (w >= mondayOf(st)) {
    let win = 0, miss = 0;
    for (let k = 0; k < 7; k++) { const d = addDays(w, k); if (d < st || (excused(d) && !activity(d))) continue; const c = studyCap(d); if (c.blocked) { if (c.base > 0) { win++; miss++; } continue; } if (c.cap <= 0) continue; win++; if (!activity(d)) miss++; }
    if (!win || miss) break;
    n++; w = addDays(w, -7);
  }
  return n;
}
function achievements(c) {
  const proj = id => (c.projects.find(p => p.id === id) || {}).status === 'done';
  const list = [
    { id: 'l1', ic: '🎯', t: 'Первый шаг', d: 'Пройти первый урок', ok: c.lessons >= 1 },
    { id: 'lab', ic: '🖥️', t: 'Свой стенд', d: 'Поднять лабораторную виртуалку', ok: proj('linux1-1') },
    { id: 'script', ic: '📜', t: 'Первый скрипт', d: 'Написать первый bash-скрипт', ok: lessonDoneN(7) },
    { id: 'l10', ic: '🔟', t: 'Десятка', d: 'Пройти 10 уроков', ok: c.lessons >= 10 },
    { id: 'gitvault', ic: '🗂️', t: 'Конспект под git', d: 'Хранилище Obsidian в приватном репозитории', ok: proj('git-1') },
    { id: 'cron', ic: '⏰', t: 'Работает без меня', d: 'Первый скрипт по расписанию (cron)', ok: lessonDoneN(11) },
    { id: 'monitor', ic: '📡', t: 'Не стыдно выложить', d: 'Собрать monitor.sh — финал блока Bash', ok: lessonDoneN(12) },
    { id: 'n5', ic: '📝', t: 'Конспектёр', d: '5 дней с отправленными заметками', ok: c.notes >= 5 },
    { id: 'n30', ic: '📚', t: 'Летописец', d: '30 дней с отправленными заметками', ok: c.notes >= 30 },
    { id: 'wk1', ic: '🔥', t: 'Неделя без пропусков', d: 'Все учебные окна недели использованы', ok: c.streak >= 1 },
    { id: 'wk4', ic: '💪', t: 'Месяц без пропусков', d: '4 недели подряд без пропусков', ok: c.streak >= 4 },
    { id: 'l25', ic: '🥉', t: 'Четверть сотни', d: 'Пройти 25 уроков', ok: c.lessons >= 25 },
    { id: 'p1', ic: '🛠️', t: 'Строитель', d: 'Первый проект из плана', ok: c.pDone >= 1 },
    { id: 'p5', ic: '🏗️', t: 'Прораб', d: '5 проектов из плана', ok: c.pDone >= 5 },
    { id: 'key1', ic: '⭐', t: 'Сквозной проект', d: 'Закрыть первый сквозной проект', ok: c.keyDone >= 1 },
    { id: 'path25', ic: '🗺️', t: 'Четверть пути', d: '25% тем NetDevOps', ok: c.pctPath >= 25 },
    { id: 'l50', ic: '🥈', t: 'Полтинник', d: 'Пройти 50 уроков', ok: c.lessons >= 50 },
    { id: 'path50', ic: '🧭', t: 'Экватор', d: 'Половина пути NetDevOps', ok: c.pctPath >= 50 },
    { id: 'p15', ic: '🏛️', t: 'Портфолио', d: '15 проектов из плана', ok: c.pDone >= 15 },
    { id: 'path100', ic: '🥇', t: 'Весь путь', d: 'Все темы плана NetDevOps', ok: c.pctPath >= 99.9 }
  ];
  c.blocks.forEach(b => list.push({ id: 'b-' + b.id, ic: '🏅', t: b.title, d: 'Закрыть блок «' + b.title + '»', ok: blockClosed(b), block: true }));
  return list;
}
function pfCardHtml() {
  if (!S.ready || !S.curriculum || !curBlocks().length) return '';
  const c = pfStats(), ach = achievements(c);
  const fresh = newAchievements(ach).length;
  return `<button type="button" class="pf-card" data-action="pf-open"><span class="pf-top"><span class="pf-lvl">${c.lvl}</span>${fresh ? `<span class="pf-new">+${fresh} новых</span>` : ''}</span><span class="pf-rt"><b>${esc(c.rank)}</b><small>${fmt(c.xp)} XP${c.next ? ' · ещё ' + fmt(c.to - c.xp) : ''}</small></span><span class="bar pf-bar"><i style="width:${c.pctLvl.toFixed(1)}%"></i></span></button>`;
}
function newAchievements(ach) { const seen = new Set(LS.get('bj-ach') || []); return ach.filter(a => a.ok && !seen.has(a.id)); }
const PF_ST = { done: 'сделано', doing: 'в работе', todo: 'впереди' };
function openPortfolio(tab) {
  tab = tab || (S.cur && S.cur.type === 'pf' && S.cur.tab) || 'prog';
  S.cur = { type: 'pf', tab };
  const c = pfStats(), ach = achievements(c), fresh = new Set(newAchievements(ach).map(a => a.id));
  const seg = `<div class="seg4 seg-4" role="group" aria-label="Раздел">${[['prog', 'Прогресс'], ['ach', 'Ачивки'], ['proj', 'Проекты'], ['done', 'Сделано']].map(([k, l]) => `<button type="button" data-action="pf-tab" data-tab="${k}" aria-pressed="${k === tab}">${l}</button>`).join('')}</div>`;
  let body = '';
  if (tab === 'prog') {
    body = `<div class="pf-hero"><span class="pf-lvl big">${c.lvl}</span><span><b>${esc(c.rank)}</b><br><small>${fmt(c.xp)} XP${c.next ? ` · следующее звание «${esc(c.next)}» через ${fmt(c.to - c.xp)} XP` : ''}</small></span></div><span class="bar pf-bar"><i style="width:${c.pctLvl.toFixed(1)}%"></i></span>
      <div class="kv"><span>Уроки · ${c.lessons}</span><span class="v">+${fmt(S.lessons.filter(l => l.done).reduce((a, l) => a + (Number(l.need) >= 90 ? XP.lesson90 : XP.lesson), 0))}</span>${c.parts ? `<span>Части уроков · ${c.parts}</span><span class="v">+${fmt(c.parts * XP.part)}</span>` : ''}<span>Сделанные вещи · ${c.arts.length}</span><span class="v">+${fmt(c.arts.length * XP.artifact)}</span><span>Проекты · ${c.pDone}</span><span class="v">+${fmt(c.pDone * XP.project)}</span><span>Закрытые блоки · ${c.closed.length}</span><span class="v">+${fmt(c.closed.length * XP.block)}</span><span>Дни с конспектом · ${c.notes}</span><span class="v">+${fmt(c.notes * XP.notes)}</span></div>
      
      <h3 class="sec">Путь NetDevOps · ${Math.round(c.pctPath)}%</h3><div class="pf-blocks">${c.blocks.map(b => { const n = blockSize(b), d = blockLessons(b).filter(lessonDoneN).length; return `<div class="pf-b${blockClosed(b) ? ' ok' : ''}"><span class="bn">${esc(b.title)}</span><span class="bc">${blockClosed(b) ? '✓' : d + '/' + n}</span><span class="bar"><i style="width:${(n ? d / n * 100 : 0).toFixed(1)}%"></i></span></div>`; }).join('')}</div>`;
  } else if (tab === 'ach') {
    const got = ach.filter(a => a.ok).length;
    body = `<p class="sh-meta">Открыто ${got} из ${ach.length}</p><div class="ach-grid">${ach.map(a => `<div class="ach${a.ok ? ' ok' : ''}${fresh.has(a.id) ? ' fresh' : ''}"><span class="ai">${ico(a.ok ? 'star' : 'lock')}</span><span class="at">${esc(a.t)}</span><span class="ad">${esc(a.d)}</span></div>`).join('')}</div>`;
  } else if (tab === 'proj') {
    body = `<p class="sh-meta">★ — сквозной проект</p>` + c.blocks.map(b => { const ps = c.projects.filter(p => p.block === b.id); if (!ps.length) return ''; return `<h3 class="sec">${esc(b.title)} · ${ps.filter(p => p.status === 'done').length}/${ps.length}</h3><div class="stack">${ps.map(p => `<div class="pf-p ${p.status}"><span class="pn">${p.key ? '★ ' : ''}${esc(p.title)}</span><span class="chip${p.status === 'done' ? ' good' : p.status === 'doing' ? ' warn' : ''}">${PF_ST[p.status] || p.status}${p.date && p.status === 'done' ? ' ' + dm(p.date) : ''}</span>${p.note ? `<span class="pm">${esc(p.note)}</span>` : ''}</div>`).join('')}</div>`; }).join('');
  } else {
    const arts = c.arts.slice().sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1);
    const les = S.lessons.filter(l => l.done).sort((a, b) => b.done < a.done ? -1 : 1);
    body = `<h3 class="sec">Сделанные вещи</h3>${arts.length ? `<div class="stack">${arts.map(a => `<div class="pf-p done"><span class="pn">${esc(a.title)}</span><span class="chip good">${a.date ? dm(a.date) : '✓'}</span>${a.desc ? `<span class="pm">${esc(a.desc)}</span>` : ''}</div>`).join('')}</div>` : '<p class="note">Пока пусто — появятся после уроков.</p>'}
      <h3 class="sec">Навыки по урокам</h3><div class="stack">${les.map(l => `<div class="pf-p done"><span class="pn">Урок ${esc(l.n)} · ${esc(l.title || '')}</span><span class="chip good">${dm(l.done)}</span>${l.outcome ? `<span class="pm">${esc(l.outcome)}</span>` : ''}</div>`).join('')}</div>
      `;
  }
  openSheet(`<h2 class="sh-title">Портфолио NetDevOps</h2>${seg}${body}`, true);
  if (tab === 'ach' || fresh.size) { LS.set('bj-ach', ach.filter(a => a.ok).map(a => a.id)); renderLessons(); }
}
function announceAchievements() {
  if (!S.ready || !S.curriculum || !curBlocks().length) return;
  const c = pfStats(), ach = achievements(c), fresh = newAchievements(ach);
  void fresh;
  // сообщаем об ачивке один раз: запоминаем, о каких уже сказали
  const lv = LS.get('bj-lvl'), told = LS.get('bj-ach-told'), toldSet = new Set(told || []);
  const news = ach.filter(a => a.ok && !toldSet.has(a.id));
  if (lv != null && c.lvl > lv) toast(`Новое звание: ${c.rank}! Уровень ${c.lvl}`);
  else if (told && news.length) toast(news.length === 1 ? `Ачивка: ${news[0].t}` : `Новые ачивки: ${news.length} — загляни в портфолио`);
  LS.set('bj-ach-told', ach.filter(a => a.ok).map(a => a.id));
  LS.set('bj-lvl', c.lvl);
}
async function loadNotesDays() {
  const src = notesRepoSep(); if (!src) { S.notesDays = null; return; }
  const st = ((S.config || {}).study || {}).start || '2026-01-01';
  try {
    const r = await GH.req('GET', `/repos/${encodeURIComponent(src.owner)}/${encodeURIComponent(src.repo)}/commits?per_page=100&since=${encodeURIComponent(new Date(pd(st).setHours(0, 0, 0, 0)).toISOString())}`);
    if (!r.ok) return;
    const j = await r.json();
    S.notesDays = Array.from(new Set((j || []).filter(x => !/noreply@anthropic\.com/i.test(((x.commit || {}).author || {}).email || '')).map(x => ds(new Date(((x.commit || {}).author || {}).date || ((x.commit || {}).committer || {}).date)))));
    LS.set('bj-notes-days', S.notesDays);
    if (S.tab === 'lessons') renderLessons(); else S.dirty.add('lessons');
    announceAchievements();
  } catch (_) {}
}
/* ---------- итоги: неделя (пн–вс) / месяц (бюджетный, с periodStart) / год ----------
   Цифры журнал считает сам из своих данных; разбор словами пишет Claude в reviews.json. */
const REV_T = { week: 'Неделя', month: 'Месяц', year: 'Год' };
const REV_G = { week: 'недели', month: 'месяца', year: 'года' };
function revRange(type, anchor) {
  if (type === 'week') { const f = mondayOf(anchor); return { from: f, to: addDays(f, 6) }; }
  if (type === 'month') { const f = periodOf(anchor); return { from: f, to: periodEnd(f) }; }
  const y = anchor.slice(0, 4); return { from: y + '-01-01', to: y + '-12-31' };
}
function revShift(type, from, n) {
  if (type === 'week') return addDays(from, 7 * n);
  if (type === 'month') return periodShift(from, n);
  return (Number(from.slice(0, 4)) + n) + '-01-01';
}
function revLabel(type, r) {
  if (type === 'week') return `${pd(r.from).getDate()} ${MON_S[pd(r.from).getMonth()]} – ${pd(r.to).getDate()} ${MON_S[pd(r.to).getMonth()]}`;
  if (type === 'month') return periodLabel(r.from);
  return r.from.slice(0, 4) + ' год';
}
function monthsIn(from, to) { const out = []; for (let m = monthKey(from); m <= monthKey(to); m = monthShift(m, 1)) out.push(m); return out; }
function bedMin(s) { const v = toMin(s && s.bed); return v == null ? null : (v < 12 * 60 ? v + 1440 : v); }
function periodSummary(from, to) {
  const t = today(), end = to < t ? to : addDays(t, -1);
  const since = S.config && S.config.money && (S.config || {}).money.since || '0000';
  const R = { from, to, started: from <= t, over: to < t };
  // спорт
  const sp = buildSport(from, to).filter(i => i.eff >= from && i.eff <= to);
  const due = sp.filter(i => i.eff < t || i.state);
  const st = x => due.filter(i => i.state === x).length;
  R.sport = { due: due.length, done: st('done'), other: st('other'), skipped: st('skipped'), open: due.filter(i => !i.state).length, moved: sp.filter(i => i.eff !== i.orig).length, extra: sp.filter(i => i.extra).length,
    others: due.filter(i => i.state === 'other' && i.note).map(i => `${dm(i.eff)}: ${i.note}`),
    reasons: sp.filter(i => i.ov && i.ov.reason).map(i => `${dm(i.orig)} ${i.title}: ${i.ov.reason}`) };
  let logs = 0;
  for (const mk of monthsIn(from, to)) for (const lg of Object.values(((S.workouts[mk] || {}).logs) || {})) if (lg.date >= from && lg.date <= to) logs++;
  R.sport.logs = logs;
  const spStart = ((S.config || {}).sport || {}).start, stStart = ((S.config || {}).study || {}).start;
  R.sport.before = !!(spStart && to < spStart); R.sport.start = spStart;
  // учёба
  const ss = ((S.config || {}).study || {}).start || from;
  let win = 0, skips = 0; const sreasons = [];
  for (let d = from > ss ? from : ss; d <= end; d = addDays(d, 1)) {
    const c = studyCap(d);
    if (excused(d) && !activity(d)) { const o = S.studyDays[d] || {}; if (o.reason || dutyOn(d)) sreasons.push(`${dm(d)}: ${o.reason || 'наряд'}`); continue; }
    if (c.blocked) { if (c.base > 0) { win++; skips++; const o = S.studyDays[d] || {}; if (o.reason) sreasons.push(`${dm(d)}: ${o.reason}`); } continue; }
    if (c.cap <= 0) continue;
    win++; if (!activity(d)) skips++;
  }
  R.study = { vsz: plannedMinutes(from, to), rss: studyMinutes(from, to), before: !!(stStart && to < stStart), start: stStart, win, skips, lessons: S.lessons.filter(l => l.done && l.done >= from && l.done <= to).sort((a, b) => a.done < b.done ? -1 : 1), parts: S.lessons.filter(l => (l.progressDates || []).some(d => d >= from && d <= to) && !(l.done >= from && l.done <= to)).length, reasons: sreasons };
  const ws = Object.keys(weights()).filter(d => d >= from && d <= to).sort();
  R.weight = ws.length ? { last: weights()[ws[ws.length - 1]], first: weights()[ws[0]], pts: ws.map(d => ({ label: dm(d), v: weights()[d] })) } : null;
  // сон
  const nights = Object.keys(S.sleep.days || {}).filter(d => d >= from && d <= to).map(d => S.sleep.days[d]);
  const durs = nights.map(sleepMin).filter(Boolean), beds = nights.map(bedMin).filter(v => v != null);
  R.sleep = { n: durs.length, avg: durs.length ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) : null, bed: beds.length ? Math.round(beds.reduce((a, b) => a + b, 0) / beds.length) % 1440 : null, short: durs.filter(v => v < 7 * 60).length };
  // деньги
  let items = [];
  for (const mk of monthsIn(from, to)) items = items.concat((((S.money[mk] || {}).items) || []).filter(x => x.date >= from && x.date <= to));
  const sum = f => items.filter(f).reduce((a, x) => a + (Number(x.amount) || 0), 0);
  const cats = {}; items.filter(x => kindOf(x) === 'spend').forEach(x => { const c = x.cat || otherCat(); cats[c] = (cats[c] || 0) + (Number(x.amount) || 0); });
  let tr = 0; items.filter(x => kindOf(x) === 'transfer' && x.cat !== 'Свои счета').forEach(x => { tr += (x.dir === 'in' ? 1 : -1) * (Number(x.amount) || 0); });
  const spend = sum(x => kindOf(x) === 'spend'), income = sum(x => kindOf(x) === 'income'), cash = sum(x => kindOf(x) === 'cash');
  const big = items.filter(x => kindOf(x) === 'spend').sort((a, b) => b.amount - a.amount)[0];
  R.money = { tracked: to >= since, spend, income, cash, net: income - spend - cash + tr, cats: Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 5), big, n: items.length, unclear: items.filter(x => x.cat === 'Не разобрано').length };
  return R;
}
function revStatsHtml(R) {
  if (!R.started) return '<p class="note">Этот период ещё не начался.</p>';
  const cur = esc(curSym()), sp = R.sport, st = R.study, sl = R.sleep, m = R.money;
  const hmm = v => pad(Math.floor(v / 60) % 24) + ':' + pad(v % 60);
  let h = '<div class="rev-grid">';
  h += `<div class="rev-c"><div class="k">Спорт</div><div class="v">${sp.due ? `${sp.done + sp.other} из ${sp.due}` : '—'}</div><div class="m">${[sp.other ? `другое: ${sp.other}` : '', sp.skipped ? `пропуск: ${sp.skipped}` : '', sp.open ? `не отмечено: ${sp.open}` : '', sp.moved ? `переносов: ${sp.moved}` : '', sp.extra ? `сверх плана: ${sp.extra}` : ''].filter(Boolean).join(' · ') || (sp.due ? 'всё по плану' : sp.before ? 'план в журнале с ' + dm(sp.start) : 'тренировок не было')}${R.weight ? `<br>вес ${String(R.weight.last).replace('.', ',')} кг${R.weight.pts.length > 1 ? ` (${R.weight.last - R.weight.first >= 0 ? '+' : '−'}${String(Math.abs(Math.round((R.weight.last - R.weight.first) * 10) / 10)).replace('.', ',')})` : ''}` : ''}</div></div>`;
  h += `<div class="rev-c"><div class="k">Учёба</div><div class="v">${st.lessons.length} ${plural(st.lessons.length, 'урок', 'урока', 'уроков')}</div><div class="m">${st.win ? `окон: ${st.win} · пропусков: ${st.skips}` : st.before ? 'план окон с ' + dm(st.start) : 'окон не было'}${st.parts ? ` · частей: ${st.parts}` : ''}${st.rss || st.vsz ? `<br><span class="mono">VSZ ${hmShort(st.vsz)} · RSS ${hmShort(st.rss)}</span>` : ''}</div></div>`;
  h += `<div class="rev-c"><div class="k">Сон</div><div class="v">${sl.avg ? hm(sl.avg) : '—'}</div><div class="m">${sl.n ? `${sl.n} ${plural(sl.n, 'ночь', 'ночи', 'ночей')} · ложился ~${hmm(sl.bed)}${sl.short ? ` · меньше 7 ч: ${sl.short}` : ''}` : 'сон не отмечен'}</div></div>`;
  h += `<div class="rev-c"><div class="k">Деньги</div><div class="v">${m.tracked ? fmt(m.spend) + ' ' + cur : '—'}</div><div class="m">${m.tracked ? `потрачено · доход ${fmt(m.income)} · итог ${m.net >= 0 ? '+' : '−'}${fmt(Math.abs(m.net))}` : 'учёт с ' + dm((((S.config || {}).money || {}).since) || R.from)}</div></div>`;
  h += '</div>';
  const more = [];
  if (st.lessons.length) more.push(`<b>Пройдено:</b> ${st.lessons.map(l => `урок ${esc(l.n)}${l.title ? ' ' + esc(l.title) : ''}`).join(', ')}`);
  if (sp.others.length) more.push(`<b>Вместо тренировки:</b> ${sp.others.map(esc).join('; ')}`);
  if (sp.reasons.length || st.reasons.length) more.push(`<b>Причины переносов и пропусков:</b> ${sp.reasons.concat(st.reasons).map(esc).join('; ')}`);
  if (m.tracked && m.cats.length) more.push(`<b>Траты:</b> ${m.cats.map(([c, v]) => `${esc(c)} ${fmt(v)}`).join(' · ')}${m.big ? ` · самая крупная — ${esc(m.big.name)} ${fmt(m.big.amount)} ${cur}` : ''}${m.unclear ? ` · не разобрано переводов: ${m.unclear}` : ''}`);
  if (more.length) h += `<div class="rev-more">${more.map(x => `<p>${x}</p>`).join('')}</div>`;
  const nights = Object.keys(S.sleep.days || {}).filter(d => d >= R.from && d <= R.to).sort().map(d => ({ label: dm(d), v: (sleepMin(S.sleep.days[d]) || 0) / 60 })).filter(x => x.v > 0);
  if (R.weight && R.weight.pts.length >= 2) h += lineChart(R.weight.pts, { title: 'Вес тела, кг', fmt: v => String(v).replace('.', ','), cls: 'sport' });
  if (nights.length >= 2) h += lineChart(nights.slice(-31), { title: 'Сон, часов', fmt: v => String(Math.round(v * 10) / 10).replace('.', ','), cls: 'study' });
  const ex = {};
  for (const mk of monthsIn(R.from, R.to)) for (const lg of Object.values(((S.workouts[mk] || {}).logs) || {})) {
    if (!(lg.date >= R.from && lg.date <= R.to)) continue;
    for (const bl of lg.blocks || []) for (const e of bl.ex || []) {
      if (e.log !== 'wr' && e.log !== 'r') continue;
      const sets = (e.sets || []).filter(Boolean); if (!sets.length) continue;
      const best = e.log === 'wr' ? Math.max(...sets.map(x => Number(x.w) || 0)) : Math.max(...sets.map(x => Number(x.r) || 0));
      if (!(best > 0)) continue;
      (ex[e.name] = ex[e.name] || { unit: e.log === 'wr' ? 'кг' : 'повт.', pts: [] }).pts.push({ d: lg.date, v: best });
    }
  }
  Object.entries(ex).filter(([, o]) => o.pts.length >= 2).sort((a, b) => b[1].pts.length - a[1].pts.length).slice(0, 3)
    .forEach(([name, o]) => { h += lineChart(o.pts.sort((a, b) => a.d < b.d ? -1 : 1).map(x => ({ label: dm(x.d), v: x.v })), { title: `${name}, лучший подход (${o.unit})`, cls: 'sport' }); });
  return h;
}
function reviewFor(type, from) { return S.reviews.find(r => r.type === type && r.from === from) || null; }
function latestReview() { return S.reviews.slice().sort((a, b) => (b.to || '') < (a.to || '') ? -1 : (b.to || '') > (a.to || '') ? 1 : (b.created || '') < (a.created || '') ? -1 : 1)[0] || null; }
async function openReview(type, from) {
  type = type || (S.rev && S.rev.type) || 'week';
  const r = from ? { from, to: revRange(type, from).to } : revRange(type, today());
  S.rev = { type, from: r.from };
  S.cur = { type: 'rev' };
  const cv = demo() ? null : reviewFor(type, r.from);
  const seg = `<div class="seg" role="group" aria-label="Период">${Object.keys(REV_T).map(k => `<button type="button" data-action="rev-type" data-type="${k}" aria-pressed="${k === type}">${REV_T[k]}</button>`).join('')}</div>`;
  const nav = `<div class="cal-bar rev-nav"><button type="button" class="btn sm" data-action="rev-prev" aria-label="Раньше">‹</button><b>${esc(revLabel(type, r))}</b><button type="button" class="btn sm" data-action="rev-next" aria-label="Позже"${r.from > today() ? ' disabled' : ''}>›</button></div>`;
  const draw = loading => openSheet(`<h2 class="sh-title">Итоги</h2>${seg}${nav}
    ${cv ? `<div class="rev-claude"><div class="rev-h"><span class="cf-dot" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2.5c.5 4.6 2.4 6.5 7 7-4.6.5-6.5 2.4-7 7-.5-4.6-2.4-6.5-7-7 4.6-.5 6.5-2.4 7-7z" fill="currentColor"/></svg></span>Разбор ИИ</div><div class="md">${renderMd(cv.text || '')}</div>${cv.focus ? `<div class="rev-focus"><b>Фокус на ${esc(REV_G[type] === 'года' ? 'следующий год' : REV_G[type] === 'месяца' ? 'следующий месяц' : 'следующую неделю')}:</b> ${esc(cv.focus)}</div>` : ''}</div>` : (r.to < today() ? `<p class="note">Разбора пока нет.</p>` : `<p class="note">Период ещё идёт.</p>`)}
    <h3 class="sec">Цифры</h3>${loading ? '<p class="loading"><span class="spin" aria-hidden="true"></span>Считаю…</p>' : revStatsHtml(periodSummary(r.from, r.to))}`, true);
  draw(true);
  if (cv) { const seen = new Set(LS.get('bj-seen-rev') || []); if (!seen.has(cv.id)) { seen.add(cv.id); LS.set('bj-seen-rev', Array.from(seen)); renderPlan(); } }
  await Promise.all([ensureMoney(monthsIn(r.from, r.to)), ensureWorkouts(monthsIn(r.from, r.to))]);
  if (S.cur && S.cur.type === 'rev' && S.rev.from === r.from && S.rev.type === type) draw(false);
}
/* ---------- «Что нового»: короткие уведомления о новых фичах (news.json рядом с приложением, без личных данных) ----------
   Карточка на «Плане», пока не нажал «Понятно»; выключается в config.news = false (у Олега — он сам их заказывает). */
async function loadNews() {
  try { const r = await fetch('news.json?vcheck=' + Date.now(), { cache: 'no-store' }); if (r.ok) { const j = await r.json(); S.news = Array.isArray(j.items) ? j.items : []; } }
  catch (_) { /* нет сети — без новостей */ }
}
function newsUnseen() {
  if (!Array.isArray(S.news) || (S.config && S.config.news === false) || demo()) return [];
  const seen = new Set(LS.get('bj-news-seen') || []);
  return S.news.filter(x => x && x.id && !seen.has(x.id)).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}
function newsCardHtml() {
  const l = newsUnseen(); if (!l.length) return '';
  const top = l.slice(0, 3);
  return `<section class="news"><div class="news-h"><b>Новое в журнале</b>${l.length > 3 ? `<span class="m">ещё ${l.length - 3}</span>` : ''}</div>
    ${top.map(x => `<div class="news-i"><b>${esc(x.title)}</b><span>${esc(x.text || '')}</span>${x.tab ? `<button type="button" class="link-btn" data-action="tab" data-tab="${esc(x.tab)}">открыть</button>` : ''}</div>`).join('')}
    <div class="news-a"><button type="button" class="btn sm" data-action="news-ok">Понятно</button>${l.length > 3 ? '<button type="button" class="btn sm" data-action="news-all">Всё новое</button>' : ''}</div></section>`;
}
function openNews() {
  const l = (Array.isArray(S.news) ? S.news : []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  openSheet(`<h2 class="sh-title">Что нового</h2>${l.length ? `<div class="stack">${l.map(x => `<div class="news-i card"><small>${esc(x.date ? dm(x.date) : '')}</small><b>${esc(x.title)}</b><span>${esc(x.text || '')}</span></div>`).join('')}</div>` : '<p class="note">Пока пусто.</p>'}`);
}
function reviewCardHtml() {
  if (demo()) return '';
  const r = latestReview();
  const seen = new Set(LS.get('bj-seen-rev') || []);
  if (r && !seen.has(r.id) && daysBetween(r.to, today()) <= 10) {
    const first = String(r.text || '').replace(/[#*_>`]/g, '').split('\n').map(x => x.trim()).filter(Boolean)[0] || '';
    void first;
    return `<button type="button" class="pill-card rev" data-action="rev-open" data-type="${esc(r.type)}" data-from="${esc(r.from)}"><span class="cf-dot" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2.5c.5 4.6 2.4 6.5 7 7-4.6.5-6.5 2.4-7 7-.5-4.6-2.4-6.5-7-7 4.6-.5 6.5-2.4 7-7z" fill="currentColor"/></svg></span><span class="pc-t">Разбор ${esc(REV_G[r.type] || '')}</span><span class="pc-s">${esc(revLabel(r.type, r))}</span><span class="pc-go">›</span></button>`;
  }
  return '';
}
/* ---------- напоминание: отправить заметки Obsidian после урока ---------- */
function notesRepoSep() { const src = notesSrc(); return src.repo && GH.cred && src.repo !== GH.cred.repo ? src : null; }
async function checkNotesPushed() {
  const src = notesRepoSep(); if (!src) { S.notesPush = null; return; }
  const t = today(), since = new Date(pd(t).setHours(0, 0, 0, 0)).toISOString();
  try {
    const r = await GH.req('GET', `/repos/${encodeURIComponent(src.owner)}/${encodeURIComponent(src.repo)}/commits?since=${encodeURIComponent(since)}&per_page=20`);
    S.notesPush = r.ok ? { date: t, pushed: ((await r.json()) || []).some(x => !/noreply@anthropic\.com/i.test(((x.commit || {}).author || {}).email || '')) } : null;
  } catch (_) { S.notesPush = null; }
  if (S.ready) renderPlan();
}
function notesReminderHtml() {
  const t = today(), np = S.notesPush;
  if (!np || np.date !== t || np.pushed || LS.get('bj-notes-skip') === t) return '';
  const late = new Date().getHours() >= 21 && studyCap(t).cap > 0;
  if (!activity(t) && !late) return '';
  const L = S.lessons.find(l => l.done === t || (l.progressDates || []).includes(t));
  return `<div class="callout notes-rem"><b>Отправь заметки с урока</b><div class="acts" style="margin-top:8px"><button type="button" class="btn sm study" data-action="notes-check">Отправил</button><button type="button" class="btn sm" data-action="notes-skip">Сегодня без заметок</button></div><details class="how"><summary>как</summary>GitHub Desktop → <b>Summary</b> слева внизу («${L ? 'Урок ' + esc(L.n) + (L.title ? ' ' + esc(L.title) : '') : 'Урок'}») → <b>Commit to main</b> → вверху <b>Push origin</b>. Если там <b>Pull origin</b> — сначала её.</details></div>`;
}
function renderPlan() {
  const bn = $('#plan-banner'), st = $('#plan-stats'), tl = $('#plan-tails'), dy = $('#plan-days');
  renderSleep();
  if (!isReady()) { bn.innerHTML = bannerHtml(); st.innerHTML = tl.innerHTML = dy.innerHTML = ''; return; }
  const banners = newsCardHtml() + notesReminderHtml() + reviewCardHtml(); bn.innerHTML = '';
  const study = buildStudy(); S.studyCache = study;
  const sport = buildSport(); S.sportList = sport;
  const t = today();
  st.innerHTML = statsRowHtml(sport);
  const spT = sport.filter(i => !i.state && i.eff < t && i.eff >= addDays(t, -14));
  const stT = studyTails(7);
  if (spT.length || stT.length) {
    const items = stT.map(d => ({ d, type: 'st' })).concat(spT.map(i => ({ d: i.eff, type: 'sp', i }))).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
    tl.innerHTML = `<div class="sec-row tails-h"><h2 class="sec">Не отмечено</h2><span class="sec-note">${items.length}</span></div><div class="stack">${items.map(it => it.type === 'st'
      ? `<div class="tail"><span class="tag study">Учёба</span><span class="tl-t">Окно ${esc(slotLabel(it.d, studyCap(it.d)))}<small>${short(it.d)}</small></span><span class="tl-a"><button type="button" class="ib ok" data-action="st-tail-done" data-date="${it.d}" aria-label="Был урок">✓</button><button type="button" class="ib no" data-action="st-tail-skip" data-date="${it.d}" aria-label="Пропустил">✕</button></span></div>`
      : `<div class="tail"><span class="tag sport">Спорт</span><button type="button" class="tl-t" data-action="sport" data-id="${esc(it.i.id)}">${esc(it.i.title)}<small>${short(it.d)}</small></button><span class="tl-a"><button type="button" class="ib ok" data-action="sp-done" data-id="${esc(it.i.id)}" aria-label="Сделал">✓</button><button type="button" class="ib no" data-action="sp-skip" data-id="${esc(it.i.id)}" aria-label="Пропустил">✕</button></span></div>`).join('')}</div>`;
  } else tl.innerHTML = '';
  const dayHtml = (d, k) => {
    const rows = dayRows(d, study, sport);
    const dd = k <= 1 ? short(d) : dm(d);
    return `<section class="day${k === 0 ? ' is-today' : ''}${holiday(d) ? ' hol' : ''}"><div class="day-h"><span class="dn">${dayName(d)}</span><span class="dd">${dd}</span><button type="button" class="more" data-action="day" data-date="${d}" aria-label="День ${short(d)}">${DOTS}</button></div>${rows.length ? `<div class="stack">${rows.join('')}</div>` : '<p class="empty-day">Свободный день</p>'}</section>`;
  };
  let rest = '', next = '';
  for (let k = 1; k <= 5; k++) next += dayFoldHtml(addDays(t, k), study, sport, k);
  for (let k = 6; k <= HORIZON; k++) {
    const d = addDays(t, k);
    if (dow(d) === 1) rest += `<div class="week-sep"><span>Неделя ${dm(d)} – ${dm(addDays(d, 6))}</span></div>`;
    rest += dayHtml(d, k);
  }
  const end = addDays(t, HORIZON);
  if (!S.planDate) S.planDate = t;
  // сверху — свайп-лента дат + отдельная кнопка календаря справа; ниже — карточки дня (На работе / Дома / Тренировка)
  st.innerHTML += dateStripHtml(study, sport) + `<div id="plan-stage">${dayStageHtml(S.planDate, study, sport)}</div>`;
  dy.innerHTML = banners + `<div class="pd-list">${next}</div>`
    + `<div class="sec-row plan-acts"><span class="acts">${shopBtnHtml()}<button type="button" class="btn sm" data-action="ev-new" data-date="${S.planDate}">+ Событие</button></span></div>`
    + `<details class="fold days-more" data-k="plan-more"${openAttr('plan-more')}><summary><span>Дальше</span><span class="sec-note">${dm(addDays(t, 6))} – ${dm(end)}</span></summary>${rest}</details>`
    + `<details class="fold" data-k="plan-q"${openAttr('plan-q')}><summary><span>Цели квартала</span></summary>${quarterHtml()}</details>`;
  wireDateStrip(!S.stripInit);
  S.stripInit = true;
  wirePlanDeck();
  const selSports = sport.filter(i => i.eff === S.planDate);
  if (selSports.length) {
    const mks = [monthKey(S.planDate), monthShift(monthKey(S.planDate), -1)];
    if (mks.some(mk => !S.workouts[mk]) && !S.wkPrefetching) {
      S.wkPrefetching = true;
      ensureWorkouts(mks).then(() => { S.wkPrefetching = false; if (S.tab === 'plan') refreshPlanStage(); }).catch(() => { S.wkPrefetching = false; });
    }
  }
}

/* ---------- главный экран: свайп-календарь, карточки На работе / Дома / Тренировка и слайды ---------- */
function dateStripHtml(study, sport) {
  const t = today(), sel = S.planDate || t;
  let start = addDays(mondayOf(t), -14), end = addDays(mondayOf(t), 34);
  if (sel < start) start = addDays(mondayOf(sel), -7);
  if (sel > end) end = addDays(mondayOf(sel), 13);
  let cells = '';
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const dt = pd(d), num = dt.getDate();
    const isMon1 = num === 1 || d === start;
    const marks = sportMark(d, sport) + studyMark(d, study) + evMarks(d);
    const cls = ['wk-c'];
    if (d === t) cls.push('today');
    if (d === sel) cls.push('sel');
    if (d < t) cls.push('past');
    if (holiday(d)) cls.push('hol');
    if (restDay(d)) cls.push('rest');
    if (isMon1) cls.push('has-mon');
    cells += `<button type="button" class="${cls.join(' ')}" data-action="plan-day" data-date="${d}" aria-selected="${d === sel}" aria-label="${esc(longDate(d))}">${isMon1 ? `<span class="wk-mon">${MON_S[dt.getMonth()]}</span>` : ''}${dutyOn(d) ? '<i class="cal-duty">Н</i>' : ''}<span class="wk-dw">${DOW_S[dow(d)]}</span><span class="wk-n">${num}</span><span class="marks">${marks}</span></button>`;
  }
  return `<div class="wk-bar"><div class="wk-strip-shell"><div class="wk-strip-scroll" id="wk-strip" role="listbox" aria-label="Выбор дня свайпом">${cells}</div></div><button type="button" class="wk-cal-btn" data-action="cal-open" aria-label="Открыть календарь на месяц" title="Календарь на месяц">${ico('cal')}</button></div>`;
}
function wireDateStrip(centerOnSel) {
  const el = document.getElementById('wk-strip'); if (!el) return;
  if (S.stripScroll != null && !centerOnSel) el.scrollLeft = S.stripScroll;
  else {
    const cur = el.querySelector('.wk-c.sel') || el.querySelector('.wk-c.today');
    if (cur) {
      const target = cur.offsetLeft - (el.clientWidth - cur.offsetWidth) / 2;
      el.scrollLeft = Math.max(0, target);
      S.stripScroll = el.scrollLeft;
    }
  }
  if (el.dataset.wired) return;
  el.dataset.wired = '1';
  el.addEventListener('scroll', () => { S.stripScroll = el.scrollLeft; }, { passive: true });
  // плавный свайп мышью на ПК (на телефоне работает нативная инерция touch scroll)
  let down = false, x0 = 0, s0 = 0, moved = false;
  el.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    down = true; moved = false; x0 = e.clientX; s0 = el.scrollLeft;
    el.classList.add('grabbing');
  });
  window.addEventListener('mousemove', e => {
    if (!down) return;
    const dx = e.clientX - x0;
    if (Math.abs(dx) > 5) moved = true;
    el.scrollLeft = s0 - dx;
  });
  window.addEventListener('mouseup', () => {
    if (!down) return;
    down = false; el.classList.remove('grabbing');
    if (moved) S.stripSwipedAt = Date.now();
  });
}
function selectPlanDate(d) {
  if (!d) return;
  if (S.stripSwipedAt && Date.now() - S.stripSwipedAt < 250) return;
  const prev = S.planDate || today();
  S.planDir = d > prev ? 1 : d < prev ? -1 : 0;
  S.planDate = d;
  S.deckCard = '';
  const strip = document.getElementById('wk-strip');
  const pill = strip && strip.querySelector(`.wk-c[data-date="${CSS.escape(d)}"]`);
  if (strip && pill) {
    strip.querySelectorAll('.wk-c.sel').forEach(x => { x.classList.remove('sel'); x.setAttribute('aria-selected', 'false'); });
    pill.classList.add('sel'); pill.setAttribute('aria-selected', 'true');
    const left = pill.offsetLeft, right = left + pill.offsetWidth;
    if (left < strip.scrollLeft + 18 || right > strip.scrollLeft + strip.clientWidth - 18) {
      strip.scrollTo({ left: Math.max(0, left - (strip.clientWidth - pill.offsetWidth) / 2), behavior: 'smooth' });
    }
    const stage = document.getElementById('plan-stage');
    if (stage && isReady()) {
      const study = S.studyCache || buildStudy();
      const sport = S.sportList && S.sportList.length ? S.sportList : buildSport();
      stage.innerHTML = dayStageHtml(d, study, sport);
      stage.classList.remove('stage-anim-r', 'stage-anim-l');
      void stage.offsetWidth;
      if (S.planDir) stage.classList.add(S.planDir > 0 ? 'stage-anim-r' : 'stage-anim-l');
      wirePlanDeck();
      const addEvBtn = document.querySelector('.plan-acts [data-action="ev-new"]');
      if (addEvBtn) addEvBtn.dataset.date = d;
      return;
    }
  }
  S.stripInit = false;
  renderPlan();
}
// Классификация задач: явное поле place ('work' | 'home') или автоматическое определение по смыслу
const WORK_PLACE_RE = /(?:^|[\s,(«"'—–-])(на\s+работ[еу]|с\s+работ[ы]|рабоч(?:ий|ая|ем|ее|их|его)|служб[еуаы]|служебн|начальник|руководител|коллег|совещан|план[её]рк|рапорт|приказ|наряд|в\s+обед|кабинет|офис|распечата|принтер|документ|подпис|бухгалтер|казначейств|пропуск|дежурств|инструктаж|зач[её]т)/i;
const HOME_PLACE_RE = /(?:^|[\s,(«"'—–-])(дома|домой|вечером|перед\s+сном|квартир|посуд|готовк|уборк|глажк|стирк|постельн|цветок|полить|фильтр|сч[её]тчик|сериал|фильм|посмотреть|разобрать|обсидиан|журнал|ноутбук|компьютер|резерв|бэкап|бекап)/i;
function taskPlace(item) {
  if (!item) return 'home';
  if (item.k === 'sport') return 'sport';
  if (item.k === 'study') return 'home';
  const ev = item.ev;
  if (ev && (ev.place === 'work' || ev.place === 'home')) return ev.place;
  if (ev && isBossEv(ev)) return 'work';
  const txt = ((ev && ev.title) || item.title || '') + ' ' + ((ev && ev.note) || '');
  if (WORK_PLACE_RE.test(txt)) return 'work';
  if (HOME_PLACE_RE.test(txt)) return 'home';
  return 'home';
}
function taskItemHtml(x, keyPrefix) {
  const id = keyPrefix + '-' + x.key, open = S.open.has(id);
  const chk = x.done ? `<button type="button" class="td-c on" ${x.chk || x.open} aria-label="Снять отметку: ${esc(x.title)}">✓</button>`
    : x.skipped ? '<span class="td-c x">–</span>'
    : x.chk ? `<button type="button" class="td-c" ${x.chk} aria-label="Отметить: ${esc(x.title)}"></button>`
    : `<button type="button" class="td-c" ${x.open} aria-label="${esc(x.title)}"></button>`;
  const mainAct = x.ev ? `data-action="td-info" data-id="${esc(x.ev.id)}" data-date="${esc(x.evDate || '')}"` : x.open;
  return `<div class="td-i k-${x.k}${x.done ? ' done' : ''}${x.skipped ? ' skipped' : ''}" data-sort-item data-ok="${esc(x.ok)}"${x.ev ? ` data-ev-id="${esc(x.ev.id)}"` : ''} data-ev-date="${esc(x.evDate || '')}"><button type="button" class="td-m" ${mainAct} data-k="${esc(id)}"><span class="td-t">${esc(x.title)}</span>${x.sub ? `<span class="td-s">${esc(x.sub)}</span>` : ''}</button>${chk}</div>`;
}
const RAZBOR_RE = /^(?:разобрать|разбор)\s*:/i;
function isRazborEv(ev) {
  if (!ev) return false;
  const t = evTitle(ev) || '';
  return RAZBOR_RE.test(t) || /^evp\d+/.test(ev.id || '');
}
function isRazborItem(x) { return !!(x && isRazborEv(x.ev)); }
function razborCleanTitle(s) {
  return String(s || '').replace(RAZBOR_RE, '').replace(/\s*\(https?:\/\/[^)]+\)/gi, '').replace(/\s*https?:\/\/\S+/gi, '').trim() || String(s || '');
}
function allRazborItems() {
  return (S.events || []).filter(isRazborEv).map(ev => {
    const od = ev.date || today();
    const done = Array.isArray(ev.done) && (ev.done.includes(od) || ev.done.length > 0);
    return { ev, evDate: od, done };
  }).sort((a, b) => (a.done - b.done) || String(b.evDate).localeCompare(String(a.evDate)) || String(b.ev.id || '').localeCompare(String(a.ev.id || '')));
}
function openRazborSheet(keepScroll) {
  const list = allRazborItems();
  const doneCnt = list.filter(x => x.done).length, tot = list.length, openCnt = tot - doneCnt;
  const pct = tot ? Math.round(doneCnt / tot * 100) : 0;
  const allDone = tot > 0 && doneCnt >= tot;
  S.cur = { type: 'razbor' };
  const renderRow = x => {
    const ev = x.ev, od = x.evDate || today();
    const raw = [evTitle(ev), ev.note || ''].filter(Boolean).join('\n');
    const urls = extractUrls(raw);
    const title = razborCleanTitle(evTitle(ev));
    const sub = [short(od), urls[0] ? urls[0].replace(/^https?:\/\/(www\.)?/, '').slice(0, 40) : ''].filter(Boolean).join(' · ');
    return `<div class="rz-row${x.done ? ' on' : ''}">
      <button type="button" class="rz-chk" data-action="razbor-tog" data-id="${esc(ev.id)}" data-date="${esc(od)}" aria-label="${x.done ? 'Снять отметку' : 'Отметить разобранным'}">${x.done ? '✓' : ''}</button>
      <button type="button" class="rz-main" data-action="td-info" data-id="${esc(ev.id)}" data-date="${esc(od)}"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</button>
      ${urls[0] ? `<a class="rz-ext" href="${esc(urls[0])}" target="_blank" rel="noopener" aria-label="Открыть ссылку">${ico('ext')}</a>` : '<span></span>'}
    </div>`;
  };
  const openRows = list.filter(x => !x.done).map(renderRow).join('');
  const doneList = list.filter(x => x.done);
  const doneRows = doneList.slice(0, 15).map(renderRow).join('');
  const moreDone = doneList.length > 15 ? `<details class="rz-more"><summary>Ещё разобранные (${doneList.length - 15})</summary><div class="dp-list">${doneList.slice(15).map(renderRow).join('')}</div></details>` : '';
  openSheet(`<div class="sh-eyebrow"><span class="tag">Дела · Разборы</span></div>
    <h2 class="sh-title">Разборы</h2>
    <p class="sh-meta">${tot ? (openCnt ? `Осталось разобрать ${openCnt} · нажми на пункт, чтобы открыть выжимку и ссылки, или отметь галочкой.` : 'Все материалы разобраны — можно открыть любой для выжимки или ссылки.') : 'Пока нет постов и рилсов на разбор.'}</p>
    ${tot ? `<div class="dp-prog${allDone ? ' all' : ''}"><span class="dp-bar"><i style="width:${pct}%"></i></span><span>${doneCnt} / ${tot}</span></div>` : ''}
    ${allDone ? '<div class="callout ok" style="margin:0 0 10px">Все разборы закрыты ✓</div>' : ''}
    <div class="dp-list">${openRows}${openRows && doneRows ? '<div class="rz-sep">Разобрано</div>' : ''}${doneRows}</div>${moreDone}`, keepScroll);
}
function placeCardHtml(place, d, items, posIdx, isDeck, keyPrefix) {
  const isWork = place === 'work';
  const title = isWork ? 'На работе' : 'Дома';
  const icon = isWork ? 'briefcase' : 'home';
  const done = items.filter(x => x.done).length, tot = items.length;
  const pct = tot ? Math.round(done / tot * 100) : 0;
  const complete = tot > 0 && done >= tot;
  const ordered = items.slice().sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0));
  const rows = ordered.map(x => taskItemHtml(x, keyPrefix)).join('');
  const emptyHint = isWork ? 'На работе дел пока нет. Можно добавить ниже или перетащить задачу из «Дома».' : 'Дома дел пока нет. Можно добавить ниже или перетащить задачу из «На работе».';
  return `<section class="dc-card dc-${place}${isDeck ? ' deck-card' : ''}${complete ? ' is-complete' : ''}" data-card-id="${place}" data-place-card="${place}"${isDeck ? ` data-pos="${posIdx}"` : ''}>
    <div class="dc-h"><span class="dc-ic">${ico(icon)}</span><span class="dc-ht"><b>${title}</b><small>${tot ? `${done} из ${tot} сделано` : 'пусто'}</small></span><span class="dc-cnt">${done}/${tot}</span></div>
    ${tot ? `<div class="dc-bar"><i style="width:${pct}%"></i></div>` : ''}
    <div class="dc-scroll-wrap"><div class="dc-scroll"><div class="dc-list td-list" data-sort="td" data-date="${d}" data-place="${place}">${rows || `<div class="dc-empty-note">${emptyHint}</div>`}</div></div></div>
    <form class="td-add" data-date="${d}" data-place="${place}" autocomplete="off"><input class="td-add-in" placeholder="+ ${isWork ? 'на работе' : 'дома'}" enterkeyhint="done" autocapitalize="sentences" aria-label="Добавить задачу (${title})"></form>
  </section>`;
}
function sportCardHtml(i, posIdx, isDeck) {
  let ses = null, names = [];
  try {
    ses = sessionFor(i);
    (ses.blocks || []).forEach(b => (b.ex || []).forEach(x => { if (!/^бассейн$/i.test(x.name)) names.push(x.name); }));
  } catch (_) {}
  const active = workoutHasAnyValue(i);
  const isDone = i.state === 'done' || i.state === 'other';
  const isSkip = i.state === 'skipped';
  const expanded = isDeck && (active || S.inlineOpen === i.id);
  const prog = ses ? workoutProgressStats(i, ses) : { done: 0, total: 0, pct: 0 };
  const badge = active ? `<span class="dc-live"><span class="live-dot" aria-hidden="true"></span>Идёт · ${prog.done}/${prog.total}</span>`
    : isDone ? `<span class="dc-cnt">Готово ✓</span>`
    : isSkip ? `<span class="dc-cnt">Пропуск</span>`
    : prog.total ? `<span class="dc-cnt">${expanded ? `${prog.done}/${prog.total}` : `${prog.total} подх.`}</span>` : '';

  if (expanded && ses) {
    if (!S.inlineSport || S.inlineSport.id !== i.id || S.inlineSport.ses.key !== ses.key) {
      S.inlineSport = { type: 'sport', id: i.id, ses, rows: {}, times: {}, inline: true, touched: active };
    } else {
      S.inlineSport.ses = ses;
    }
    const pct = isDone ? 100 : prog.pct;
    const formHtml = workoutForm(i, ses);
    const footBtns = i.state === 'skipped'
      ? `<button type="button" class="btn sport dc-sport-go" data-action="sp-restore" data-id="${esc(i.id)}">Отметить сделанной</button>`
      : i.state
        ? `<button type="button" class="btn sport dc-sport-go" data-action="sp-save-log" data-id="${esc(i.id)}">Сохранить подходы</button>`
        : `<button type="button" class="btn sport dc-sport-go" data-action="sp-done" data-id="${esc(i.id)}">Закончить ✓</button><button type="button" class="btn sm" data-action="sp-save-log" data-id="${esc(i.id)}">Сохранить</button>`;
    return `<section class="dc-card dc-sport is-expanded${isDeck ? ' deck-card' : ''}${active ? ' is-active' : ''}${isDone ? ' is-complete' : ''}" data-card-id="sport-${esc(i.id)}" data-sport-card="${esc(i.id)}"${isDeck ? ` data-pos="${posIdx}"` : ''}>
      <div class="dc-h"><span class="dc-ic">${ico('dumb')}</span><span class="dc-ht"><b>${esc(sportShort(i))}</b><small>${esc(i.state === 'other' ? (i.note || 'сделал другое') : (i.sub || (ses && ses.title) || ''))}</small></span><span class="dc-sport-h-acts"><span data-sp-badge>${badge}</span><button type="button" class="btn sm dc-sport-opts" data-action="sport" data-id="${esc(i.id)}" aria-label="Настройки, перенос и фото">⋯</button><button type="button" class="dc-sport-col" data-action="sport-collapse" data-id="${esc(i.id)}" aria-label="Свернуть карточку"${active ? ' hidden' : ''}>▴</button></span></div>
      <div class="dc-wk-top"><div class="wk-prog${prog.total > 0 && prog.done >= prog.total ? ' is-complete' : ''}"><span class="wp-bar"><i style="width:${pct}%"></i></span><span class="wp-t">${prog.done} из ${prog.total}</span></div></div>
      <div class="dc-scroll-wrap"><div class="dc-scroll dc-wk-scroll"><div id="wk" data-inline-sport="${esc(i.id)}">${formHtml}</div></div></div>
      <div class="dc-sport-foot">${footBtns}</div>
    </section>`;
  }

  const chips = names.length ? `<div class="dc-sport-ex">${names.map(n => `<span class="dc-sport-chip">${esc(n)}</span>`).join('')}</div>` : '';
  const btnText = active ? 'Продолжить тренировку' : isDone ? 'Открыть результаты' : 'Начать тренировку';
  return `<section class="dc-card dc-sport${isDeck ? ' deck-card' : ''}${active ? ' is-active' : ''}${isDone ? ' is-complete' : ''}" data-card-id="sport-${esc(i.id)}" data-sport-card="${esc(i.id)}"${isDeck ? ` data-pos="${posIdx}"` : ''}>
    <div class="dc-h"><span class="dc-ic">${ico('dumb')}</span><span class="dc-ht"><b>${esc(sportShort(i))}</b><small>${esc(i.state === 'other' ? (i.note || 'сделал другое') : (i.sub || (ses && ses.title) || ''))}</small></span><span data-sp-badge>${badge}</span></div>
    ${(active || isDone) && prog.total ? `<div class="dc-bar"><i style="width:${isDone ? 100 : prog.pct}%"></i></div>` : ''}
    <div class="dc-scroll-wrap"><div class="dc-scroll">${chips}</div></div>
    <div class="dc-sport-foot"><button type="button" class="btn sport dc-sport-go" data-action="sport-inline" data-id="${esc(i.id)}">${btnText}</button><button type="button" class="btn sm dc-sport-opts" data-action="sport" data-id="${esc(i.id)}" aria-label="Настройки, перенос и фото">⋯</button>${!i.state ? `<button type="button" class="btn sm" data-action="sp-done" data-id="${esc(i.id)}" aria-label="Отметить тренировку сделанной">✓</button>` : ''}</div>
  </section>`;
}
async function expandInlineSport(id) {
  const i = findInst(id); if (!i) return;
  const stageBefore = document.getElementById('deck-stage');
  const hStage0 = stageBefore ? stageBefore.getBoundingClientRect().height : 0;
  const cardBefore = stageBefore && stageBefore.querySelector('.deck-card[data-pos="0"]');
  const hCard0 = cardBefore ? cardBefore.getBoundingClientRect().height : 0;
  S.inlineOpen = id;
  S.deckCard = 'sport-' + id;
  refreshPlanStage();
  // Плавное вертикальное раскрытие карточки и стопки из прежней высоты (без мгновенного скачка)
  const stageAfter = document.getElementById('deck-stage');
  const cardAfter = stageAfter && stageAfter.querySelector(`.dc-card.dc-sport[data-sport-card="${CSS.escape(id)}"][data-pos="0"]`);
  if (stageAfter && cardAfter && hStage0 && hCard0) {
    stageAfter.classList.add('no-trans'); cardAfter.classList.add('no-trans');
    stageAfter.style.height = hStage0 + 'px';
    cardAfter.style.height = hCard0 + 'px';
    void cardAfter.offsetHeight;
    stageAfter.classList.remove('no-trans'); cardAfter.classList.remove('no-trans');
    requestAnimationFrame(() => {
      stageAfter.style.height = '';
      cardAfter.style.height = '';
    });
  }
  const mks = [monthKey(i.eff), monthShift(monthKey(i.eff), -1)];
  if (mks.some(mk => !S.workouts[mk])) {
    await ensureWorkouts(mks);
    if (S.inlineOpen === id && S.tab === 'plan') refreshPlanStage();
  }
}
function collapseInlineSport(id) {
  const i = findInst(id);
  if (i && workoutHasAnyValue(i)) return;
  if (S.inlineSport && S.inlineSport.id === id) { try { saveDraftNow(false); } catch (_) {} }
  const stageBefore = document.getElementById('deck-stage');
  const hStage0 = stageBefore ? stageBefore.getBoundingClientRect().height : 0;
  const cardBefore = stageBefore && stageBefore.querySelector('.deck-card[data-pos="0"]');
  const hCard0 = cardBefore ? cardBefore.getBoundingClientRect().height : 0;
  S.inlineOpen = '';
  S.inlineSport = null;
  refreshPlanStage();
  const stageAfter = document.getElementById('deck-stage');
  const cardAfter = stageAfter && stageAfter.querySelector('.deck-card[data-pos="0"]');
  if (stageAfter && cardAfter && hStage0 && hCard0) {
    stageAfter.classList.add('no-trans'); cardAfter.classList.add('no-trans');
    stageAfter.style.height = hStage0 + 'px';
    cardAfter.style.height = hCard0 + 'px';
    void cardAfter.offsetHeight;
    stageAfter.classList.remove('no-trans'); cardAfter.classList.remove('no-trans');
    requestAnimationFrame(() => {
      stageAfter.style.height = '';
      cardAfter.style.height = '';
    });
  }
}
function syncDeckHeight(stage) {
  stage = stage || document.getElementById('deck-stage');
  if (!stage) return;
  const front = stage.querySelector('.deck-card[data-pos="0"]');
  const exp = !!(front && front.classList.contains('dc-sport') && front.classList.contains('is-expanded'));
  stage.classList.toggle('has-expanded-sport', exp);
  const ps = document.getElementById('plan-stage');
  if (ps) ps.classList.toggle('sport-expanded', exp);
}
function payStripHtml(d) {
  const payRows = regularRows(d).concat(plannedRows(d), graceRows(d));
  const otherRows = scheduleRows(d).concat(dateRows(d));
  const parts = payRows.slice();
  // Компактная строка «Платежи сегодня» / бюджет — всегда первой прямо под стопкой карточек
  if (d === today() && !payRows.length) {
    const b = budgetNow();
    const t = today();
    const upcoming = regulars().filter(r => !regularPaid(r)).map(r => ({ r, due: nextDue(r, t) })).filter(x => x.due).sort((a, z) => a.due < z.due ? -1 : 1)[0];
    if (b || upcoming) {
      const over = b && b.left < 0;
      const cur = esc(curSym());
      const main = b ? (over ? `Перерасход ${fmt(Math.round(-b.left))} ${cur}` : `Можно сегодня · ${fmt(Math.max(0, Math.floor(b.todayCap)))} ${cur}`) : 'Платежей сегодня нет';
      const sub = upcoming ? `Ближайший платёж: ${upcoming.r.name} · ${dm(upcoming.due)} (${fmt(upcoming.r.amount)} ${cur})` : (b ? `До конца периода ${b.daysLeft} ${plural(b.daysLeft, 'день', 'дня', 'дней')}` : '');
      const right = upcoming ? dm(upcoming.due) : (b ? fmt(Math.round(b.left)) + ' ' + cur : '');
      parts.push(`<button type="button" class="pay-mini${over ? ' over' : ''}" data-action="budget"><span class="pm-ic">${ico('wallet')}</span><span class="pm-b"><b>${esc(main)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="pm-v">${esc(right)}</span></button>`);
    }
  }
  parts.push(...otherRows);
  return parts.length ? `<div class="pay-strip">${parts.join('')}</div>` : '';
}
// Ведущая вкладка дня по времени суток и статусу тренировки:
// Пн/Ср: 08:45–15:00 Работа → после 15:00 Спорт (пока не отмечен) → Дома
// Вт/Чт: 08:45–18:00 Работа → остальное время Дома
// Пт:    08:45–16:45 Работа → после 16:45 Спорт (пока не отмечен) → Дома
// Всё остальное время (утро до 08:45, вечер после спорта, Сб/Вс, праздники) — Дома; начатая тренировка всегда сверху!
function deckScheduleLead(d, sports, activeSports) {
  if (activeSports.length) return 'sport';
  if (d !== today()) return 'work';
  if (holiday(d) || absenceOn(d)) return 'home';
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const w = dow(d);
  const hasPendingSport = sports.some(i => !i.state);
  if (w === 1 || w === 3) {
    if (mins >= 8 * 60 + 45 && mins < 15 * 60) return 'work';
    if (mins >= 15 * 60 && hasPendingSport) return 'sport';
    return 'home';
  }
  if (w === 2 || w === 4) {
    if (mins >= 8 * 60 + 45 && mins < 18 * 60) return 'work';
    return 'home';
  }
  if (w === 5) {
    if (mins >= 8 * 60 + 45 && mins < 16 * 60 + 45) return 'work';
    if (mins >= 16 * 60 + 45 && hasPendingSport) return 'sport';
    return 'home';
  }
  return 'home';
}
function dayStageHtml(d, study, sport) {
  const t = today();
  const items = todayItems(d, study, sport);
  const sports = sport.filter(i => i.eff === d);
  const nonSport = items.filter(x => x.k !== 'sport');
  const workItems = nonSport.filter(x => taskPlace(x) === 'work');
  const homeItems = nonSport.filter(x => taskPlace(x) !== 'work');
  const homeBadgeCnt = homeItems.filter(x => !x.done).length;
  const activeSports = sports.filter(i => workoutHasAnyValue(i));
  const pendingSports = sports.filter(i => !workoutHasAnyValue(i) && !i.state);
  const doneSports = sports.filter(i => !workoutHasAnyValue(i) && !!i.state);
  const orderedSports = activeSports.concat(pendingSports, doneSports);
  const keyPrefix = 'td-' + d;

  const makeSportEntry = i => {
    let prog = { done: 0, total: 0 };
    try { prog = workoutProgressStats(i, sessionFor(i)); } catch (_) {}
    const act = workoutHasAnyValue(i), dn = i.state === 'done' || i.state === 'other';
    return {
      id: 'sport-' + i.id, cls: 'dt-sport', icon: 'dumb', label: 'Спорт',
      live: act,
      badge: act ? `${prog.done}/${prog.total}` : dn ? '✓' : (prog.total ? String(prog.total) : ''),
      render: pos => sportCardHtml(i, pos, true)
    };
  };
  const workEntry = {
    id: 'work', cls: 'dt-work', icon: 'briefcase', label: 'Работа', dropPlace: 'work',
    badge: String(workItems.filter(x => !x.done).length),
    render: pos => placeCardHtml('work', d, workItems, pos, true, keyPrefix)
  };
  const homeEntry = {
    id: 'home', cls: 'dt-home', icon: 'home', label: 'Дома', dropPlace: 'home',
    badge: String(homeBadgeCnt),
    render: pos => placeCardHtml('home', d, homeItems, pos, true, keyPrefix)
  };
  const sportEntries = orderedSports.map(makeSportEntry);

  const lead = deckScheduleLead(d, sports, activeSports);
  if (d === t && S.lastDeckLead && S.lastDeckLead !== lead) S.deckCard = '';
  if (d === t) S.lastDeckLead = lead;

  const deck = [];
  if (lead === 'sport' && sportEntries.length) {
    deck.push(...sportEntries, homeEntry, workEntry);
  } else if (lead === 'home') {
    deck.push(homeEntry, workEntry, ...sportEntries);
  } else {
    deck.push(workEntry, ...sportEntries, homeEntry);
  }

  let curIdx = deck.findIndex(c => c.id === S.deckCard);
  if (curIdx < 0) { curIdx = 0; S.deckCard = deck[0].id; }

  const head = `<div class="day-bar"><div class="day-title"><b>${esc(dayName(d))}</b><small>${esc(longDate(d))}${restDay(d) ? ' · чистый' : ''}</small></div>${d !== t ? '<button type="button" class="day-back-btn" data-action="plan-today">← Сегодня</button>' : ''}<button type="button" class="more" data-action="day" data-date="${d}" aria-label="День ${short(d)}">${DOTS}</button></div>`;
  const tabs = `<div class="deck-tabs" id="deck-tabs" role="tablist" aria-label="Разделы дня"><span class="dt-pill" id="dt-pill" aria-hidden="true"></span>${deck.map((c, idx) => `<button type="button" class="dt-tab ${c.cls}${idx === curIdx ? ' on' : ''}" role="tab" data-action="deck-go" data-card="${esc(c.id)}"${c.dropPlace ? ` data-drop-place="${c.dropPlace}"` : ''} aria-selected="${idx === curIdx}">${c.live ? '<span class="live-dot" aria-hidden="true"></span>' : ''}<span class="dt-ic">${ico(c.icon)}</span><span class="dt-l">${esc(c.label)}</span>${c.badge ? `<span class="dt-n">${esc(c.badge)}</span>` : ''}</button>`).join('')}</div>`;
  const cardsHtml = deck.map((c, idx) => c.render((idx - curIdx + deck.length) % deck.length)).join('');
  const frontIsExp = !!(deck[curIdx] && deck[curIdx].id.startsWith('sport-') && (activeSports.some(s => 'sport-' + s.id === deck[curIdx].id) || ('sport-' + (S.inlineOpen || '')) === deck[curIdx].id));
  if (!sports.some(s => workoutHasAnyValue(s) || S.inlineOpen === s.id)) S.inlineSport = null;
  const stage = `<div class="deck-stage${frontIsExp ? ' has-expanded-sport' : ''}" id="deck-stage" data-deck-date="${d}">${cardsHtml}</div>`;
  return head + tabs + stage + payStripHtml(d);
}
function positionDeckPill(animate) {
  const bar = document.getElementById('deck-tabs'), pill = document.getElementById('dt-pill');
  if (!bar || !pill) return;
  const active = bar.querySelector('.dt-tab.on'); if (!active) return;
  const tint = active.classList.contains('dt-work') ? 'var(--work-tint)' : active.classList.contains('dt-home') ? 'var(--home-tint)' : 'var(--sport)';
  pill.style.setProperty('--pt', tint);
  const dx = active.offsetLeft - 4, sx = Math.max(0.1, active.offsetWidth / 100);
  if (!animate) pill.style.transition = 'none';
  pill.style.transform = `translate3d(${dx}px,0,0) scaleX(${sx.toFixed(4)})`;
  if (!animate) { void pill.offsetWidth; pill.style.transition = ''; }
}
function updateScrollFade(sc) {
  const wrap = sc && sc.parentElement;
  if (!wrap || !wrap.classList.contains('dc-scroll-wrap')) return;
  const overflow = sc.scrollHeight - sc.clientHeight > 6;
  wrap.classList.toggle('can-up', overflow && sc.scrollTop > 4);
  wrap.classList.toggle('can-down', overflow && sc.scrollTop < sc.scrollHeight - sc.clientHeight - 4);
}
function wireCardScrollFades() {
  document.querySelectorAll('.dc-scroll').forEach(sc => {
    updateScrollFade(sc);
    if (!sc.dataset.fadeWired) {
      sc.dataset.fadeWired = '1';
      sc.addEventListener('scroll', () => {
        if (sc._fadeRaf) return;
        sc._fadeRaf = requestAnimationFrame(() => { sc._fadeRaf = 0; updateScrollFade(sc); });
      }, { passive: true });
      // Надёжная передача скролла всей странице, когда список внутри карточки докручен до края (iOS Safari + Desktop)
      let ty0 = 0, ly = 0, atTop0 = false, atBot0 = false, handoff = false, vy = 0;
      sc.addEventListener('touchstart', e => {
        if (e.touches.length !== 1) return;
        ty0 = ly = e.touches[0].clientY; vy = 0; handoff = false;
        const maxS = sc.scrollHeight - sc.clientHeight;
        atTop0 = maxS <= 2 || sc.scrollTop <= 1;
        atBot0 = maxS <= 2 || sc.scrollTop >= maxS - 1;
      }, { passive: true });
      sc.addEventListener('touchmove', e => {
        if (e.touches.length !== 1 || DRAG.lift) return;
        const y = e.touches[0].clientY, dy = y - ly, totalDy = y - ty0;
        if (!handoff && Math.abs(totalDy) > 6) {
          if ((atBot0 && totalDy < 0) || (atTop0 && totalDy > 0)) handoff = true;
        }
        if (handoff) {
          if (e.cancelable) e.preventDefault();
          window.scrollBy(0, -dy);
          vy = -dy;
        }
        ly = y;
      }, { passive: false });
      sc.addEventListener('touchend', () => {
        if (handoff && Math.abs(vy) > 4) {
          try { window.scrollBy({ top: vy * 7, behavior: 'smooth' }); } catch (_) { window.scrollBy(0, vy * 5); }
        }
        handoff = false;
      }, { passive: true });
    }
  });
}
function setDeckTabUi(cardId) {
  document.querySelectorAll('#deck-tabs .dt-tab').forEach(b => {
    const on = b.dataset.card === cardId;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', String(on));
  });
  positionDeckPill(true);
}
function applyDeckPositions(stage, orderIds, activeId, flownOutEl) {
  const cards = Array.from(stage.querySelectorAll('.deck-card'));
  const N = orderIds.length;
  const curIdx = Math.max(0, orderIds.indexOf(activeId));
  S.deckCard = orderIds[curIdx];
  cards.forEach(el => {
    const idx = orderIds.indexOf(el.dataset.cardId);
    const pos = (idx - curIdx + N) % N;
    const isFlown = el === flownOutEl;
    if (isFlown) {
      // Улетевшую карточку ставим в конец стопки мгновенно невидимой, затем мягко проявляем — БЕЗ обратного пролёта через экран!
      el.classList.add('no-trans');
      el.classList.remove('swiping', 'fly-out', 'is-incoming');
      el.dataset.pos = String(pos);
      el.style.transform = '';
      el.style.opacity = '0';
      void el.offsetWidth;
      el.classList.remove('no-trans');
      requestAnimationFrame(() => { el.style.opacity = ''; });
    } else {
      el.classList.remove('swiping', 'fly-out', 'is-incoming', 'no-trans');
      el.dataset.pos = String(pos);
      el.style.transform = '';
      el.style.opacity = '';
    }
  });
  setDeckTabUi(S.deckCard);
  syncDeckHeight(stage);
  wireCardScrollFades();
}
function deckOrderOf(stage) {
  return Array.from(document.querySelectorAll('#deck-tabs .dt-tab')).map(b => b.dataset.card);
}
function flushDeckCommit() {
  if (typeof S.deckCommit === 'function') {
    const fn = S.deckCommit;
    S.deckCommit = null;
    clearTimeout(S.deckT); S.deckT = 0;
    fn();
  }
}
function deckGoTo(cardId, swipeDir) {
  const stage = document.getElementById('deck-stage'); if (!stage) return;
  flushDeckCommit();
  const order = deckOrderOf(stage);
  if (order.length < 2 || !order.includes(cardId)) return;
  if (cardId === S.deckCard) return;
  const curEl = stage.querySelector('.deck-card[data-pos="0"]');
  const nextEl = stage.querySelector(`.deck-card[data-card-id="${CSS.escape(cardId)}"]`);
  if (!curEl || !nextEl) { applyDeckPositions(stage, order, cardId); return; }
  const dir = swipeDir || (order.indexOf(cardId) > order.indexOf(S.deckCard) ? -1 : 1);
  setDeckTabUi(cardId);
  nextEl.classList.add('is-incoming');
  curEl.classList.add('fly-out');
  curEl.style.transform = `translate3d(${dir * 108}%,10px,0) rotate(${dir * 5}deg)`;
  curEl.style.opacity = '0';
  nextEl.style.transform = 'translate3d(0,0,0) scale(1)';
  nextEl.style.opacity = '1';
  const nextExp = nextEl.classList.contains('dc-sport') && nextEl.classList.contains('is-expanded');
  stage.classList.toggle('has-expanded-sport', nextExp);
  const ps = document.getElementById('plan-stage'); if (ps) ps.classList.toggle('sport-expanded', nextExp);
  S.deckCommit = () => applyDeckPositions(stage, order, cardId, curEl);
  S.deckT = setTimeout(flushDeckCommit, 275);
}
function wirePlanDeck() {
  const stage = document.getElementById('deck-stage');
  syncDeckHeight(stage);
  wireCardScrollFades();
  if (stage && stage.querySelector('#wk')) { lastWkDone = -1; wkProgress(); hydrateImages(stage); }
  requestAnimationFrame(() => positionDeckPill(false));
  if (!stage || stage.dataset.wired) return;
  stage.dataset.wired = '1';
  let x0 = 0, y0 = 0, t0 = 0, dx = 0, mode = null, front = null, incoming = null, third = null, order = [], curIdx = 0, startedOnIn = false;
  let cardNextL = null, cardNextR = null, cardThirdL = null, cardThirdR = null, rafId = 0, pendDx = 0;

  const paintDrag = () => {
    rafId = 0;
    if (!front || mode !== 'h') return;
    const d = pendDx;
    const nextEl = d < 0 ? cardNextL : cardNextR;
    const thirdEl = d < 0 ? cardThirdL : cardThirdR;
    if (incoming && incoming !== nextEl) {
      incoming.classList.remove('is-incoming', 'swiping');
      incoming.style.transform = ''; incoming.style.opacity = '';
    }
    if (nextEl && incoming !== nextEl) { nextEl.classList.add('is-incoming', 'swiping'); }
    incoming = nextEl;
    if (third && third !== thirdEl) {
      third.classList.remove('swiping'); third.style.transform = ''; third.style.opacity = '';
    }
    if (thirdEl && third !== thirdEl) { thirdEl.classList.add('swiping'); }
    third = thirdEl;

    const prog = Math.min(1, Math.abs(d) / 185);
    const ease = 1 - (1 - prog) * (1 - prog);
    const arcY = Math.min(14, Math.abs(d) * 0.036);
    const rot = Math.max(-7.5, Math.min(7.5, d * 0.024));
    front.style.transform = `translate3d(${d.toFixed(1)}px,${arcY.toFixed(1)}px,0) rotate(${rot.toFixed(2)}deg)`;
    front.style.opacity = (Math.max(0.55, 1 - ease * 0.38)).toFixed(3);
    if (incoming) {
      const sc = 0.955 + 0.045 * ease, ty = 14 * (1 - ease), op = 0.96 + 0.04 * ease;
      incoming.style.transform = `translate3d(0,${ty.toFixed(1)}px,0) scale(${sc.toFixed(4)})`;
      incoming.style.opacity = op.toFixed(3);
    }
    if (third) {
      const sc3 = 0.91 + 0.045 * ease, ty3 = 26 - 12 * ease, op3 = 0.84 + 0.12 * ease;
      third.style.transform = `translate3d(0,${ty3.toFixed(1)}px,0) scale(${sc3.toFixed(4)})`;
      third.style.opacity = op3.toFixed(3);
    }
  };
  const start = (cx, cy, target) => {
    if (DRAG.lift) return;
    if (target && target.closest && target.closest('textarea, select, button.td-c')) return;
    startedOnIn = !!(target && target.closest && target.closest('input, button.sb'));
    if (startedOnIn && !(target && target.closest && target.closest('.dc-sport.is-expanded'))) return;
    // Если прошлый быстрый свайп ещё не завершил 275мс таймер — мгновенно фиксируем его, чтобы серия свайпов не зависала!
    flushDeckCommit();
    order = deckOrderOf(stage);
    const N = order.length;
    if (N < 2) return;
    curIdx = Math.max(0, order.indexOf(S.deckCard));
    front = stage.querySelector('.deck-card[data-pos="0"]');
    if (!front) return;
    // Предварительно кешируем DOM-узлы на touchstart — 0 querySelector во время свайпа (120 Гц!)
    const byId = id => stage.querySelector(`.deck-card[data-card-id="${CSS.escape(id)}"]`);
    cardNextL = byId(order[(curIdx + 1) % N]);
    cardNextR = byId(order[(curIdx - 1 + N) % N]);
    cardThirdL = N > 2 ? byId(order[(curIdx + 2) % N]) : null;
    cardThirdR = N > 2 ? byId(order[(curIdx - 2 + N) % N]) : null;
    if (cardThirdL === front || cardThirdL === cardNextL) cardThirdL = null;
    if (cardThirdR === front || cardThirdR === cardNextR) cardThirdR = null;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    x0 = cx; y0 = cy; t0 = Date.now(); dx = 0; pendDx = 0; mode = null; incoming = null; third = null;
  };
  const move = (cx, cy, ev) => {
    if (!front || mode === 'v' || DRAG.lift) { if (DRAG.lift) cancel(); return; }
    const ddx = cx - x0, ddy = cy - y0;
    if (!mode) {
      const thresh = startedOnIn ? 20 : 8;
      const ratio = startedOnIn ? 1.45 : 1.15;
      if (Math.abs(ddx) < thresh && Math.abs(ddy) < 10) return;
      if (Math.abs(ddx) > Math.abs(ddy) * ratio && Math.abs(ddx) >= thresh) {
        mode = 'h';
        if (startedOnIn && document.activeElement && document.activeElement.blur) document.activeElement.blur();
        front.classList.add('swiping');
      } else if (Math.abs(ddy) >= 10) { mode = 'v'; return; }
      else return;
    }
    dx = pendDx = ddx;
    if (!rafId) rafId = requestAnimationFrame(paintDrag);
    if (ev && ev.cancelable) ev.preventDefault();
  };
  const cancel = () => {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (front) { front.classList.remove('swiping', 'fly-out'); front.style.transform = ''; front.style.opacity = ''; }
    if (incoming) { incoming.classList.remove('swiping', 'is-incoming'); incoming.style.transform = ''; incoming.style.opacity = ''; }
    if (third) { third.classList.remove('swiping'); third.style.transform = ''; third.style.opacity = ''; }
    front = null; incoming = null; third = null; cardNextL = cardNextR = cardThirdL = cardThirdR = null; mode = null; startedOnIn = false;
  };
  const end = ev => {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (!front) { cancel(); return; }
    const ct = ev && ev.changedTouches && ev.changedTouches[0];
    if (ct) {
      const fdx = ct.clientX - x0, fdy = ct.clientY - y0;
      if (mode === 'h') dx = fdx;
      else if (mode !== 'v' && Math.abs(fdx) > 22 && Math.abs(fdx) > Math.abs(fdy) * 1.1 && (Date.now() - t0) < 350) {
        mode = 'h'; dx = fdx;
      }
    }
    if (mode !== 'h') { cancel(); return; }
    const dt = Math.max(1, Date.now() - t0), vx = Math.abs(dx) / dt;
    const N = order.length;
    if (Math.abs(dx) > 40 || (Math.abs(dx) > 18 && vx > 0.22)) {
      const dir = dx < 0 ? -1 : 1;
      const nextIdx = dx < 0 ? (curIdx + 1) % N : (curIdx - 1 + N) % N;
      const nextId = order[nextIdx];
      const flown = front;
      const inc = dx < 0 ? cardNextL : cardNextR;
      const thd = dx < 0 ? cardThirdL : cardThirdR;
      setDeckTabUi(nextId);
      const nextExp = !!(inc && inc.classList.contains('dc-sport') && inc.classList.contains('is-expanded'));
      stage.classList.toggle('has-expanded-sport', nextExp);
      const ps = document.getElementById('plan-stage'); if (ps) ps.classList.toggle('sport-expanded', nextExp);
      flown.classList.remove('swiping'); flown.classList.add('fly-out');
      flown.style.transform = `translate3d(${dir * 108}%,10px,0) rotate(${dir * 6}deg)`;
      flown.style.opacity = '0';
      if (inc) {
        inc.classList.add('is-incoming'); inc.classList.remove('swiping');
        inc.style.transform = 'translate3d(0,0,0) scale(1)';
        inc.style.opacity = '1';
      }
      if (thd) {
        thd.classList.remove('swiping');
        thd.style.transform = 'translate3d(0,14px,0) scale(.955)';
        thd.style.opacity = '0.96';
      }
      S.deckSwipedAt = Date.now();
      const stRef = stage, ordRef = order.slice();
      front = null; incoming = null; third = null; cardNextL = cardNextR = cardThirdL = cardThirdR = null; mode = null; startedOnIn = false;
      S.deckCommit = () => applyDeckPositions(stRef, ordRef, nextId, flown);
      S.deckT = setTimeout(flushDeckCommit, 275);
    } else {
      front.classList.remove('swiping');
      front.style.transform = ''; front.style.opacity = '';
      if (incoming) { incoming.classList.remove('swiping', 'is-incoming'); incoming.style.transform = ''; incoming.style.opacity = ''; }
      if (third) { third.classList.remove('swiping'); third.style.transform = ''; third.style.opacity = ''; }
      front = null; incoming = null; third = null; cardNextL = cardNextR = cardThirdL = cardThirdR = null; mode = null; startedOnIn = false;
    }
  };
  stage.addEventListener('touchstart', e => { if (e.touches.length === 1) start(e.touches[0].clientX, e.touches[0].clientY, e.target); }, { passive: true });
  stage.addEventListener('touchmove', e => { if (e.touches.length === 1) move(e.touches[0].clientX, e.touches[0].clientY, e); }, { passive: false });
  stage.addEventListener('touchend', e => end(e));
  stage.addEventListener('touchcancel', cancel);
  stage.addEventListener('mousedown', e => { if (e.button === 0 && !e.sourceCapabilities?.firesTouchEvents) start(e.clientX, e.clientY, e.target); });
  window.addEventListener('mousemove', e => { if (front) move(e.clientX, e.clientY, e); });
  window.addEventListener('mouseup', () => { if (front) end(); });
  // Нажатие на карточку «Тренировка» раскрывает её прямо в стопке вверх и вниз (без всплывающего окна)
  stage.addEventListener('click', e => {
    if (S.deckSwipedAt && Date.now() - S.deckSwipedAt < 320) return;
    if (DRAG.until && Date.now() < DRAG.until) return;
    if (e.target.closest('button, a, input, textarea, select, summary, label')) return;
    const spCard = e.target.closest('.dc-card.dc-sport[data-pos="0"][data-sport-card]');
    if (spCard && !spCard.classList.contains('is-expanded') && spCard.dataset.sportCard) expandInlineSport(spCard.dataset.sportCard);
  });
}
function refreshPlanStage() {
  const stage = document.getElementById('plan-stage');
  if (!stage || !isReady()) return;
  const study = S.studyCache || buildStudy();
  const sport = S.sportList && S.sportList.length ? S.sportList : buildSport();
  stage.innerHTML = dayStageHtml(S.planDate || today(), study, sport);
  wirePlanDeck();
}
function dayTasksInSheetHtml(d) {
  const study = S.studyCache || buildStudy();
  const sport = S.sportList && S.sportList.length ? S.sportList : buildSport();
  const nonSport = todayItems(d, study, sport).filter(x => x.k !== 'sport');
  const workItems = nonSport.filter(x => taskPlace(x) === 'work');
  const homeItems = nonSport.filter(x => taskPlace(x) !== 'work');
  return `<div class="dc-deck" data-deck-date="${d}">${placeCardHtml('work', d, workItems, 0, false, 'sp-td-' + d)}${placeCardHtml('home', d, homeItems, 1, false, 'sp-td-' + d)}</div>`;
}
function wireSportSheetSwipe() {
  const vp = document.getElementById('sp-sw-vp'), track = document.getElementById('sp-sw-track');
  if (!vp || !track || vp.dataset.wired) return;
  vp.dataset.wired = '1';
  let x0 = 0, y0 = 0, dx = 0, mode = null;
  vp.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || DRAG.lift) return;
    if (e.target.closest('input, textarea, select, .sp-type, .cx-row, .ex-cats')) { mode = 'skip'; return; }
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; mode = null;
  }, { passive: true });
  vp.addEventListener('touchmove', e => {
    if (mode === 'skip' || mode === 'v' || DRAG.lift) return;
    const t = e.touches[0], ddx = t.clientX - x0, ddy = t.clientY - y0;
    if (!mode) {
      if (Math.abs(ddx) < 10 && Math.abs(ddy) < 10) return;
      if (Math.abs(ddx) > Math.abs(ddy) * 1.45) { mode = 'h'; track.classList.add('swiping'); }
      else { mode = 'v'; return; }
    }
    const isTasks = track.classList.contains('show-tasks');
    const w = vp.clientWidth + 24;
    // резиновый отскок на краях
    let eff = ddx;
    if ((!isTasks && ddx > 0) || (isTasks && ddx < 0)) eff = ddx * 0.24;
    dx = ddx;
    const base = isTasks ? -w : 0;
    track.style.transform = `translate3d(${base + eff}px,0,0)`;
    e.preventDefault();
  }, { passive: false });
  const end = () => {
    if (mode !== 'h') { mode = null; return; }
    track.classList.remove('swiping');
    track.style.transform = '';
    const isTasks = track.classList.contains('show-tasks');
    if (!isTasks && dx < -60) setSportSheetPane('tasks');
    else if (isTasks && dx > 60) setSportSheetPane('wk');
    mode = null;
  };
  vp.addEventListener('touchend', end);
  vp.addEventListener('touchcancel', end);
}
function setSportSheetPane(pane) {
  const track = document.getElementById('sp-sw-track'); if (!track) return;
  const showTasks = pane === 'tasks';
  track.classList.toggle('show-tasks', showTasks);
  document.querySelectorAll('[data-action="sp-pane"]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.pane === pane)));
  if (showTasks && S.cur && S.cur.type === 'sport') {
    const i = findInst(S.cur.id), box = document.getElementById('sp-tasks-box');
    if (i && box) box.innerHTML = dayTasksInSheetHtml(i.eff);
  }
}
function statsRowHtml(sport) {
  const t = today(), s = (S.sleep.days || {})[t], m = sleepMin(s);
  const r = readiness(t), st = streakInfo() || { cur: 0 }, w = weekProgress(sport);
  const it = [
    ['sleep', 'moon', m ? hmClock(m) : '—', 'сон', `data-date="${sleepTarget()}"`, 'c-sleep'],
    ['ready', 'bolt', String(r.score), 'готовность', '', 'lvl-' + r.level],
    ['streak', 'flame', String(st.cur), 'дней подряд', '', st.cur ? 'c-streak' : 'off'],
    ['rev-open', 'target', w.done + '/' + w.plan, 'дела недели', 'data-type="week"', 'c-week'],
  ];
  return `<div class="mini-stats">${it.map(([a, i, v, lab, ex, cls]) => `<button type="button" class="ms ${cls}" data-action="${a}" ${ex} aria-label="${esc(lab)}: ${esc(v)}">${ico(i)}<b>${esc(v)}</b></button>`).join('')}</div>`;
}
// дела дня: учёба, спорт, события-дела; крупно, по одному пункту, нажатие раскрывает подробности
function todayItems(d, study, sport) {
  const out = [];
  let si = 0; const sk = () => 'study' + (si++);
  S.lessons.filter(l => l.done === d).forEach(l => out.push({ k: 'study', ok: sk(), key: 'ld-' + l.id, title: 'Урок ' + l.n, sub: l.title || '', done: true, open: `data-action="lesson" data-id="${esc(l.id)}"`, more: lessonMore(l) }));
  (study.byDate[d] || []).filter(e => !e.blocked).forEach(e => out.push({ k: 'study', ok: sk(), key: 'st-' + e.L.key + '-' + e.part, title: e.L.placeholder ? 'Учёба' : 'Урок ' + e.L.n, sub: [e.L.title, slotLabel(e.date, { cap: e.cap, extra: e.extra }), e.total > 1 ? 'часть ' + e.part + ' из ' + e.total : ''].filter(Boolean).join(' · '), done: false,
    open: `data-action="study" data-date="${e.date}" data-key="${esc(e.L.key)}" data-part="${e.part}"`, openLabel: 'Открыть урок', more: e.L.doc ? lessonMore(e.L.doc) : '' }));
  sport.filter(i => i.eff === d).forEach(i => out.push({ k: 'sport', ok: 'sp-' + i.id, key: 'sp-' + i.id, title: sportShort(i), sub: i.state === 'other' ? (i.note || 'сделал другое') : i.sub, done: i.state === 'done' || i.state === 'other', skipped: i.state === 'skipped',
    open: `data-action="sport" data-id="${esc(i.id)}"`, openLabel: 'Открыть тренировку', chk: i.state ? '' : `data-action="sp-done" data-id="${esc(i.id)}"`, more: sportMore(i) }));
  eventsOn(d).filter(o => !isRazborEv(o.ev)).forEach(o => { const upd = isUpdEv(o.ev), od = o.date; out.push({ k: upd ? 'ev k-upd' : isBossEv(o.ev) ? 'ev k-boss' : 'ev', ev: o.ev, evDate: od, ok: 'ev-' + o.ev.id, key: 'ev-' + o.ev.id, title: evTitle(o.ev), sub: [o.carried ? '↪ перенесено с ' + short(od) : '', o.carried ? '' : o.ev.time || '', repeatLabel(o.ev.repeat) ? '↻ ' + repeatLabel(o.ev.repeat) : ''].filter(Boolean).join(' · '), done: o.done,
    open: upd ? 'data-action="upd-open"' : `data-action="event" data-id="${esc(o.ev.id)}" data-date="${od}"`, openLabel: upd ? 'Открыть УПД' : 'Изменить', chk: `data-action="td-ev" data-id="${esc(o.ev.id)}" data-date="${od}"` }); });
  out.forEach((x, n) => { x.n = n; });
  // свой порядок дня (перетащил удержанием): идёт как день, сделанное остаётся на месте; новое — в конец
  const ord = (S.dayOrder || {})[d];
  if (Array.isArray(ord) && ord.length) {
    const pos = new Map(ord.map((k, j) => [k, j])), at = x => pos.has(x.ok) ? pos.get(x.ok) : 1000 + x.n;
    return out.sort((a, b) => at(a) - at(b));
  }
  const rank = x => x.done || x.skipped ? 1 : 0;
  return out.sort((a, b) => rank(a) - rank(b) || a.n - b.n);
}
async function saveDayOrder(d, keys) {
  const lim = addDays(today(), -14);
  S.dayOrder = Object.assign({}, S.dayOrder, { [d]: keys });
  return writePlan(p => {
    const o = p.dayOrder = p.dayOrder || {};
    o[d] = keys;
    Object.keys(o).forEach(k => { if (k < lim) delete o[k]; });
  }, `Дела ${d}: свой порядок`);
}
function sportShort(i) { return i.kind === 'cardio' ? 'Спорт · кардио' : 'Спорт · ' + String(i.title || '').replace(/^Силовая\s*·\s*/i, '').replace(/\s*\(.*\)$/, ''); }
function lessonMore(l) {
  const g = Array.isArray(l.goals) ? l.goals.slice(0, 3) : [];
  return (l.outcome ? `<p>${esc(l.outcome)}</p>` : '') + (g.length ? `<ul>${g.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '') + (l.practice ? `<p><b>Практика:</b> ${esc(l.practice)}</p>` : '');
}
function sportMore(i) {
  try {
    const ses = sessionFor(i);
    const names = [];
    (ses.blocks || []).forEach(b => (b.ex || []).forEach(x => { if (!/^бассейн$/i.test(x.name)) names.push(x.name); }));
    return names.length ? `<ul>${names.slice(0, 8).map(n => `<li>${esc(n)}</li>`).join('')}${names.length > 8 ? `<li>и ещё ${names.length - 8}</li>` : ''}</ul>` : '';
  } catch (_) { return ''; }
}
// следующие дни — свёрнуто: только значки дел по цвету (учёба — оранжевый, спорт — синий, дела — серый, УПД — зелёный)
function dayIcons(items) {
  return items.map(x => {
    const k = /k-upd/.test(x.k) ? 'upd' : /k-boss/.test(x.k) ? 'boss' : x.k === 'study' ? 'study' : x.k === 'sport' ? 'sport' : 'ev';
    const ic = k === 'study' ? ico('book') : k === 'sport' ? ico('dumb') : k === 'upd' ? ico('rocket') : '';
    return `<span class="pd-i k-${k}${x.done ? ' done' : ''}${x.skipped ? ' skipped' : ''}" title="${esc(x.title)}">${ic}</span>`;
  }).join('');
}
function dayFoldHtml(d, study, sport, k) {
  const items = todayItems(d, study, sport), extra = scheduleRows(d).concat(regularRows(d), plannedRows(d), dateRows(d), graceRows(d));
  const label = k === 1 ? 'Завтра' : dayName(d);
  const tag = restDay(d) && !items.some(x => !/^ev/.test(x.k)) ? '<span class="pd-note">чистый</span>' : dutyOn(d) ? '<span class="pd-note">наряд</span>' : holiday(d) ? '<span class="pd-note">праздник</span>' : '';
  const list = items.map(x => {
    const chk = x.done ? '<span class="td-c on">✓</span>' : x.skipped ? '<span class="td-c x">–</span>' : x.chk ? `<button type="button" class="td-c" ${x.chk} aria-label="Отметить: ${esc(x.title)}"></button>` : `<button type="button" class="td-c" ${x.open} aria-label="${esc(x.title)}"></button>`;
    return `<div class="td-i k-${x.k}${x.done ? ' done' : ''}${x.skipped ? ' skipped' : ''}" data-sort-item data-ok="${esc(x.ok)}"><button type="button" class="td-m" ${x.open}><span class="td-t">${esc(x.title)}</span>${x.sub ? `<span class="td-s">${esc(x.sub)}</span>` : ''}</button>${chk}</div>`;
  }).join('');
  return `<details class="pd${holiday(d) ? ' hol' : ''}"><summary><span class="pd-d"><b>${esc(label)}</b><small>${esc(DOW_S[dow(d)])} ${pd(d).getDate()}</small></span><span class="pd-ics">${dayIcons(items)}${tag}</span><span class="pd-chev" aria-hidden="true"></span></summary>
    <div class="pd-body"><div class="td-list" data-sort="td" data-date="${d}">${list}</div>${items.length ? '' : '<p class="td-empty">Дел нет.</p>'}${extra.length ? `<div class="stack td-extra">${extra.join('')}</div>` : ''}
    <div class="pd-acts"><button type="button" class="btn sm" data-action="day" data-date="${d}">Весь день</button></div></div></details>`;
}
function todayCardHtml(d, study, sport, big) {
  const items = todayItems(d, study, sport);
  const done = items.filter(x => x.done).length;
  const extra = scheduleRows(d).concat(regularRows(d), plannedRows(d), dateRows(d), graceRows(d));
  const rest = restDay(d) && !items.some(x => !/^ev/.test(x.k));
  const key = 'td-' + d;
  const head = `<div class="td-h"><span class="td-d">${big ? 'Сегодня' : 'Завтра'}<small>${esc(longDate(d))}${restDay(d) ? ' · чистый день' : ''}</small></span>${items.length ? `<span class="td-n">${done} из ${items.length}</span>` : ''}<button type="button" class="more" data-action="day" data-date="${d}" aria-label="День ${short(d)}">${DOTS}</button></div>`;
  const bar = items.length && big ? `<div class="td-bar"><i style="width:${(done / items.length * 100).toFixed(0)}%"></i></div>` : '';
  const list = items.map(x => {
    const id = key + '-' + x.key, open = S.open.has(id);
    const chk = x.done ? '<span class="td-c on">✓</span>' : x.skipped ? '<span class="td-c x">–</span>' : x.chk ? `<button type="button" class="td-c" ${x.chk} aria-label="Отметить: ${esc(x.title)}"></button>` : `<button type="button" class="td-c" ${x.open} aria-label="${esc(x.title)}"></button>`;
    return `<div class="td-i k-${x.k}${x.done ? ' done' : ''}${x.skipped ? ' skipped' : ''}${open ? ' open' : ''}" data-sort-item data-ok="${esc(x.ok)}"><button type="button" class="td-m" data-action="td-x" data-k="${esc(id)}" aria-expanded="${open}"><span class="td-t">${esc(x.title)}</span>${x.sub ? `<span class="td-s">${esc(x.sub)}</span>` : ''}</button>${chk}
      <div class="td-more"${open ? '' : ' hidden'}>${x.more || ''}<button type="button" class="btn sm${x.k === 'sport' ? ' sport' : x.k === 'study' ? ' study' : ''}" ${x.open}>${esc(x.openLabel || 'Открыть')}</button></div></div>`;
  }).join('');
  const empty = !items.length ? `<p class="td-empty">${rest ? 'Чистый день — без учёбы и спорта. Обнулиться.' : 'Дел нет.'}</p>` : '';
  const add = big ? `<form class="td-add" data-date="${d}" autocomplete="off"><input class="td-add-in" placeholder="+ дело на сегодня" enterkeyhint="done" autocapitalize="sentences" aria-label="Новое дело на сегодня"></form>` : '';
  return `<section class="td${big ? ' big' : ''}">${head}${bar}<div class="td-list" data-sort="td" data-date="${d}">${list}</div>${empty}${add}${extra.length ? `<div class="stack td-extra">${extra.join('')}</div>` : ''}</section>`;
}
async function tdEventToggle(id, d, btn) {
  const e = S.events.find(x => x.id === id); if (!e) return;
  const was = Array.isArray(e.done) && e.done.includes(d);
  if (btn) {
    btn.classList.toggle('on', !was);
    btn.textContent = was ? '' : '✓';
    btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
    const row = btn.closest('.td-i'); if (row) row.classList.toggle('done', !was);
  }
  await writeEvents(list => {
    const x = list.find(y => y.id === id); if (!x) return;
    const set = new Set(x.done || []);
    const on = Object.assign({}, x.doneOn || {});
    if (set.has(d)) { set.delete(d); delete on[d]; }
    else { set.add(d); on[d] = today(); }
    x.done = Array.from(set).sort(); if (!x.done.length) delete x.done;
    if (Object.keys(on).length) x.doneOn = on; else delete x.doneOn;
  }, `Дела: «${e.title}» ${d} — ${was ? 'снята отметка' : 'сделано'}`);
  const box = document.getElementById('sp-tasks-box');
  if (box && S.cur && S.cur.type === 'sport') { const i = findInst(S.cur.id); if (i) box.innerHTML = dayTasksInSheetHtml(i.eff); }
}
async function tdAdd(d, title, place) {
  title = String(title || '').trim(); if (!title) return;
  const rec = { id: rid(), date: d, title };
  if (place === 'work' || place === 'home') rec.place = place;
  const ok = await writeEvents(list => { list.push(rec); }, `Дела на ${d}: ${title.slice(0, 50)}`);
  if (ok) {
    toast('Добавил: ' + title);
    const box = document.getElementById('sp-tasks-box');
    if (box && S.cur && S.cur.type === 'sport') { const i = findInst(S.cur.id); if (i) box.innerHTML = dayTasksInSheetHtml(i.eff); }
  }
}
async function moveTaskPlace(evId, d, newPlace, orderedKeys) {
  const e = S.events.find(x => x.id === evId);
  if (e) e.place = newPlace;
  const label = newPlace === 'work' ? 'На работе' : 'Дома';
  toast('Перенёс в «' + label + '»');
  if (Array.isArray(orderedKeys) && orderedKeys.length) saveDayOrder(d, orderedKeys);
  if (evId && e) {
    await writeEvents(list => { const x = list.find(y => y.id === evId); if (x) x.place = newPlace; }, `Дела: «${e.title}» → ${label}`);
  }
  const box = document.getElementById('sp-tasks-box');
  if (box && S.cur && S.cur.type === 'sport') { const i = findInst(S.cur.id); if (i) box.innerHTML = dayTasksInSheetHtml(i.eff); }
}

/* ---------- iOS-перетаскивание удержанием (как перенос выделенного текста в другое окно на iPhone) ---------- */
const DRAG = { st: null, lift: false, tm: 0, armTm: 0, springTm: 0, until: 0 };
function dragFind(t) {
  if (!t || !t.closest || t.closest('input, textarea, select, .sb, .td-c, .icon-btn, .btn, a, .swap-form')) return null;
  const item = t.closest('[data-sort-item]'); if (!item || item.hasAttribute('data-sort-fixed')) return null;
  const list = item.parentElement; if (!list || !list.hasAttribute('data-sort')) return null;
  if (item.querySelector('[data-sort-handle]') && !t.closest('[data-sort-handle]')) return null;
  return { item, list };
}
function dragDown(t, x, y) {
  dragReset();
  const f = dragFind(t); if (!f) return;
  DRAG.st = Object.assign(f, { x, y, cx: x, cy: y, lx: x, vx: 0 });
  DRAG.armTm = setTimeout(() => { if (DRAG.st && !DRAG.lift && DRAG.st.item) DRAG.st.item.classList.add('drag-arming'); }, 75);
  DRAG.tm = setTimeout(dragLift, 260);
}
function dragLift() {
  const s = DRAG.st; if (!s || !s.item.isConnected) { dragReset(); return; }
  s.item.classList.remove('drag-arming');
  const g0 = s.item.getBoundingClientRect();
  s.sc = s.list.closest('.dc-scroll, .sheet-panel') || document.scrollingElement || document.documentElement;
  const isTaskPlace = s.list.dataset.sort === 'td' && !!s.list.dataset.place && !!s.item.dataset.evId;
  if (isTaskPlace) {
    // iPhone-стиль: плавающая стеклянная капсула с наклоном, бейджем и spring-loading мини-вкладок!
    s.ios = true;
    s.origPlace = s.list.dataset.place;
    s.date = s.list.dataset.date;
    s.evId = s.item.dataset.evId;
    s.stage = s.list.closest('#deck-stage') || s.list.closest('.dc-deck');
    s.tabsBar = s.stage && s.stage.id === 'deck-stage' ? document.getElementById('deck-tabs') : null;
    s.hoverTab = null;
    s.springKey = '';
    const title = ((s.item.querySelector('.td-t') || {}).textContent || '').trim() || 'Задача';
    const pill = document.createElement('div');
    pill.className = 'ios-drag-pill';
    pill.style.setProperty('--dt', s.origPlace === 'work' ? 'var(--work-tint)' : 'var(--home-tint)');
    pill.innerHTML = `<span class="idp-dot"></span><span class="idp-t">${esc(title)}</span><span class="ios-drag-badge">→</span>`;
    document.body.appendChild(pill);
    const pr = pill.getBoundingClientRect();
    s.pill = pill;
    s.pw = pr.width; s.phH = pr.height;
    const ph = document.createElement('div');
    ph.className = 'drag-ph';
    ph.style.height = g0.height + 'px';
    s.ph = ph;
    s.item.classList.add('drag-origin');
    s.item.after(ph);
    if (s.tabsBar) s.tabsBar.classList.add('is-dragging');
    document.body.classList.add('is-cross-drag');
    DRAG.lift = true;
    try { if (navigator.vibrate) navigator.vibrate(15); } catch (_) {}
    dragIosMove(s.cx, s.cy);
    return;
  }
  s.sc.classList.add('no-anchor');
  s.list.classList.add('sorting');
  dragKeep(s.sc, s.item, g0.top);
  s.items = Array.from(s.list.children).filter(el => el.hasAttribute('data-sort-item'));
  if (s.items.length < 2) { dragReset(); return; }
  s.from = s.to = s.items.indexOf(s.item);
  s.rects = s.items.map(el => { const r = el.getBoundingClientRect(); return { top: r.top, h: r.height }; });
  s.grab = Math.max(8, Math.min(s.y - g0.top, s.rects[s.from].h - 8));
  const r0 = s.rects[0], r1 = s.rects[1];
  s.step = s.rects[s.from].h + Math.max(0, r1.top - (r0.top + r0.h));
  DRAG.lift = true;
  s.item.classList.add('lifted');
  try { if (navigator.vibrate) navigator.vibrate(12); } catch (_) {}
  dragMove(s.y);
}
function dragIosMove(x, y) {
  const s = DRAG.st; if (!s || !s.ios || !DRAG.lift || !s.pill) return;
  const vx = x - (s.lx || x);
  s.lx = x;
  s.vx = (s.vx || 0) * 0.65 + vx * 0.35;
  const rot = Math.max(-7.5, Math.min(7.5, s.vx * 0.55));
  const px = Math.max(10, Math.min(window.innerWidth - s.pw - 10, x - s.pw / 2));
  const py = Math.max(12, y - s.phH - 18);
  s.pill.style.left = px + 'px';
  s.pill.style.top = py + 'px';
  s.pill.style.transform = `rotate(${rot.toFixed(2)}deg)`;

  // 1. Проверяем наведение на мини-вкладки сверху (как перенос текста на другое окно на iPhone)
  let hitTab = null;
  if (s.tabsBar) {
    const tabs = Array.from(s.tabsBar.querySelectorAll('.dt-tab[data-drop-place]'));
    for (const tb of tabs) {
      const r = tb.getBoundingClientRect();
      if (x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 16 && y <= r.bottom + 18) { hitTab = tb; break; }
    }
    tabs.forEach(tb => tb.classList.toggle('tab-drop-hover', tb === hitTab));
  }
  s.hoverTab = hitTab;
  const activeStage = s.stage;
  const isStacked = activeStage && activeStage.id === 'deck-stage';

  // Если навели на мини-вкладку ДРУГОГО раздела — показываем iOS-бейдж «→», прячем внутрисписочный плейсхолдер и запускаем spring-loading (0.45 с → карточка перелистнётся сама)
  if (hitTab && hitTab.dataset.dropPlace !== s.origPlace) {
    const dest = hitTab.dataset.dropPlace;
    if (s.ph) s.ph.style.display = 'none';
    s.pill.classList.add('over-target');
    s.pill.classList.toggle('to-work', dest === 'work');
    s.pill.classList.toggle('to-home', dest === 'home');
    if (s.springKey !== 'tab:' + dest) {
      clearTimeout(DRAG.springTm);
      s.springKey = 'tab:' + dest;
      DRAG.springTm = setTimeout(() => {
        if (DRAG.st === s && s.hoverTab === hitTab && S.deckCard !== dest) {
          deckGoTo(dest);
          try { if (navigator.vibrate) navigator.vibrate(10); } catch (_) {}
        }
      }, 460);
    }
    return;
  }
  if (s.ph) s.ph.style.display = '';
  clearTimeout(DRAG.springTm);
  s.springKey = '';

  // 2. Определяем целевой список (внутри открытой карточки или второй карточки в шторке)
  let targetList = null;
  if (isStacked) {
    const front = activeStage.querySelector('.deck-card[data-pos="0"]');
    targetList = front && front.querySelector('.dc-list[data-sort="td"][data-place]');
    activeStage.querySelectorAll('.dc-card').forEach(c => c.classList.toggle('drop-hover', c === front && targetList && targetList.dataset.place !== s.origPlace));
  } else if (activeStage) {
    const lists = Array.from(activeStage.querySelectorAll('.dc-list[data-sort="td"][data-place]'));
    let bestD = Infinity;
    lists.forEach(lst => {
      const card = lst.closest('.dc-card'), r = (card || lst).getBoundingClientRect();
      const d = (y >= r.top - 14 && y <= r.bottom + 14) ? 0 : Math.min(Math.abs(y - r.top), Math.abs(y - r.bottom));
      if (d < bestD) { bestD = d; targetList = lst; }
    });
    lists.forEach(lst => { const c = lst.closest('.dc-card'); if (c) c.classList.toggle('drop-hover', lst === targetList && lst.dataset.place !== s.origPlace); });
  }
  const destPlace = targetList ? targetList.dataset.place : s.origPlace;
  const movingOther = destPlace && destPlace !== s.origPlace;
  s.pill.classList.toggle('over-target', !!movingOther);
  s.pill.classList.toggle('to-work', destPlace === 'work');
  s.pill.classList.toggle('to-home', destPlace === 'home');

  if (targetList && s.ph) {
    const sibs = Array.from(targetList.children).filter(el => el.hasAttribute('data-sort-item') && el !== s.item);
    let before = null;
    for (const el of sibs) {
      const r = el.getBoundingClientRect();
      if (y < r.top + r.height / 2) { before = el; break; }
    }
    const emptyNote = targetList.querySelector('.dc-empty-note');
    if (emptyNote) emptyNote.style.display = 'none';
    if (before) { if (s.ph.nextElementSibling !== before) targetList.insertBefore(s.ph, before); }
    else if (s.ph.parentElement !== targetList || s.ph.nextElementSibling !== null) targetList.appendChild(s.ph);
  }
}
function dragMove(y) {
  const s = DRAG.st; if (!s || !DRAG.lift) return;
  const me = s.rects[s.from], top = y - s.grab, mid = top + me.h / 2;
  let k = 0;
  s.rects.forEach((r, j) => { if (j !== s.from && r.top + r.h / 2 < mid) k++; });
  s.to = k;
  s.items.forEach((el, j) => {
    if (j === s.from) { el.style.transform = `translateY(${top - me.top}px) scale(1.02)`; return; }
    const sh = s.from < k && j > s.from && j <= k ? -s.step : k < s.from && j >= k && j < s.from ? s.step : 0;
    el.style.transform = sh ? `translateY(${sh}px)` : '';
  });
}
function dragKeep(sc, el, top0) {
  const d = el.getBoundingClientRect().top - top0;
  if (sc && d) sc.scrollTop += d;
}
function dragEnd() {
  const s = DRAG.st, lifted = DRAG.lift;
  clearTimeout(DRAG.armTm); clearTimeout(DRAG.springTm);
  if (lifted && s && s.ios) {
    DRAG.until = Date.now() + 450;
    const pill = s.pill, hoverTab = s.hoverTab, date = s.date, evId = s.evId, origPlace = s.origPlace;
    const tabDest = hoverTab && hoverTab.dataset.dropPlace ? hoverTab.dataset.dropPlace : '';
    const phParent = s.ph && s.ph.parentElement;
    const listDest = phParent && phParent.dataset.place ? phParent.dataset.place : origPlace;
    const finalPlace = (tabDest && tabDest !== origPlace) ? tabDest : listDest;
    const placeChanged = finalPlace !== origPlace;

    // Определяем точку приземления iOS-капсулы (в мини-вкладку или в слот списка)
    let destRect = null;
    if (tabDest && tabDest !== origPlace && hoverTab) destRect = hoverTab.getBoundingClientRect();
    else if (s.ph && s.ph.isConnected) destRect = s.ph.getBoundingClientRect();

    // Убираем подсветки
    if (s.tabsBar) {
      s.tabsBar.classList.remove('is-dragging');
      s.tabsBar.querySelectorAll('.dt-tab').forEach(tb => tb.classList.remove('tab-drop-hover'));
    }
    if (s.stage) s.stage.querySelectorAll('.dc-card').forEach(c => c.classList.remove('drop-hover'));
    document.body.classList.remove('is-cross-drag');

    // Обновляем DOM списка
    if (!tabDest || tabDest === origPlace) {
      if (s.ph && s.ph.parentElement) s.ph.replaceWith(s.item);
    } else if (s.ph) {
      s.ph.remove();
    }
    s.item.classList.remove('drag-origin', 'drag-arming');

    const allLists = s.stage ? Array.from(s.stage.querySelectorAll('.dc-list[data-sort="td"][data-place]')) : [s.list];
    const allKeys = allLists.flatMap(lst => Array.from(lst.children).filter(el => el.hasAttribute('data-sort-item')).map(el => el.dataset.ok));
    DRAG.st = null; DRAG.lift = false;

    // Плавный полёт iOS-капсулы в целевую вкладку/слот
    if (pill && destRect) {
      pill.classList.add('settling');
      pill.style.left = (destRect.left + destRect.width / 2 - s.pw / 2) + 'px';
      pill.style.top = (destRect.top + destRect.height / 2 - s.phH / 2) + 'px';
      pill.style.transform = tabDest && tabDest !== origPlace ? 'scale(.42)' : 'scale(.96)';
      pill.style.opacity = '0';
      setTimeout(() => pill.remove(), 210);
    } else if (pill) pill.remove();

    if (placeChanged && evId) {
      const flashTab = document.querySelector(`#deck-tabs .dt-tab[data-drop-place="${finalPlace}"]`);
      if (flashTab) { flashTab.classList.remove('tab-drop-flash'); void flashTab.offsetWidth; flashTab.classList.add('tab-drop-flash'); }
      moveTaskPlace(evId, date, finalPlace, allKeys).then(() => { if (S.tab === 'plan') refreshPlanStage(); });
      // Оптимистично перерисовываем сразу, чтобы бейджи на вкладках обновились мгновенно
      if (S.tab === 'plan') setTimeout(refreshPlanStage, 190);
    } else if (!tabDest) {
      saveDayOrder(date, allKeys);
    }
    return;
  }
  if (lifted && s) {
    DRAG.until = Date.now() + 450;
    const items = s.items.slice(); const [m] = items.splice(s.from, 1); items.splice(s.to, 0, m);
    if (s.to !== s.from) items.forEach(el => s.list.appendChild(el));
    const done = s.to !== s.from ? items : null, list = s.list, el = s.item, sc = s.sc;
    items.forEach(x => { x.style.transform = ''; });
    const t0 = el.getBoundingClientRect().top;
    dragReset();
    dragKeep(sc, el, t0);
    if (sc) sc.classList.add('no-anchor');
    if (done) dragDone(list, done);
    return;
  }
  dragReset();
}
function dragReset() {
  clearTimeout(DRAG.tm); clearTimeout(DRAG.armTm); clearTimeout(DRAG.springTm);
  const s = DRAG.st;
  if (s) {
    s.item && s.item.classList.remove('drag-arming', 'drag-origin');
    if (s.ios) {
      if (s.pill) s.pill.remove();
      if (s.ph && s.ph.parentElement) s.ph.remove();
      if (s.tabsBar) {
        s.tabsBar.classList.remove('is-dragging');
        s.tabsBar.querySelectorAll('.dt-tab').forEach(tb => tb.classList.remove('tab-drop-hover'));
      }
      if (s.stage) s.stage.querySelectorAll('.dc-card').forEach(c => c.classList.remove('drop-hover'));
      document.body.classList.remove('is-cross-drag');
    } else {
      (s.items || []).forEach(el => { el.style.transform = ''; el.classList.remove('lifted'); });
      s.list.classList.remove('sorting');
      if (s.sc && !DRAG.lift) s.sc.classList.remove('no-anchor');
    }
  }
  DRAG.st = null; DRAG.lift = false;
}
function dragDone(list, items) {
  const kind = list.dataset.sort;
  setTimeout(() => document.querySelectorAll('.no-anchor').forEach(x => x.classList.remove('no-anchor')), 600);
  if (kind === 'td') saveDayOrder(list.dataset.date, items.map(el => el.dataset.ok));
  else if (kind === 'cx') cxReorder(Number(list.dataset.bi), items);
  else if (kind === 'wk') {
    const c = S.cur; if (!c || c.type !== 'sport') return;
    clearTimeout(draftT); const lg = collectLog(c.ses); if (lg.any) LS.set('bj-draft-' + c.id, { blocks: lg.blocks, touched: true });
    LS.set('bj-wkord-' + c.id, items.map(el => Number(el.dataset.bi)));
    rerenderWk();
  }
}
document.addEventListener('touchstart', e => { if (e.touches.length !== 1) { dragReset(); return; } const t = e.touches[0]; dragDown(e.target, t.clientX, t.clientY); }, { passive: true });
document.addEventListener('touchmove', e => {
  const s = DRAG.st; if (!s) return;
  const t = e.touches[0];
  s.cx = t.clientX; s.cy = t.clientY;
  if (!DRAG.lift) { if (Math.abs(t.clientY - s.y) > 10 || Math.abs(t.clientX - s.x) > 10) dragReset(); return; }
  e.preventDefault();
  if (s.ios) dragIosMove(t.clientX, t.clientY); else dragMove(t.clientY);
}, { passive: false });
document.addEventListener('touchend', dragEnd);
document.addEventListener('touchcancel', dragReset);
document.addEventListener('mousedown', e => { if (e.button === 0 && !e.sourceCapabilities?.firesTouchEvents) dragDown(e.target, e.clientX, e.clientY); });
document.addEventListener('mousemove', e => {
  const s = DRAG.st; if (!s) return;
  s.cx = e.clientX; s.cy = e.clientY;
  if (!DRAG.lift) { if (Math.abs(e.clientY - s.y) > 10 || Math.abs(e.clientX - s.x) > 10) dragReset(); return; }
  e.preventDefault();
  if (s.ios) dragIosMove(e.clientX, e.clientY); else dragMove(e.clientY);
});
document.addEventListener('mouseup', () => { if (DRAG.st) dragEnd(); });
document.addEventListener('contextmenu', e => { if (DRAG.st) e.preventDefault(); });
// после перетаскивания или свайпа карточки не нажимать то, над чем отпустил палец
document.addEventListener('click', e => { if (Date.now() < DRAG.until || (S.deckSwipedAt && Date.now() - S.deckSwipedAt < 260) || (S.tabSwipedAt && Date.now() - S.tabSwipedAt < 260)) { e.preventDefault(); e.stopPropagation(); } }, true);

/* ---------- calendar ---------- */
function sportMark(d, list) {
  const on = list.filter(i => i.eff === d), away = list.filter(i => i.orig === d && i.eff !== d);
  if (on.some(i => i.state === 'done' || i.state === 'other')) return '<span class="mk sport" title="Тренировка сделана">✓</span>';
  if (on.some(i => i.state === 'skipped')) return '<span class="mk sport x" title="Тренировка пропущена">✕</span>';
  if (on.length) return d < today() ? '<span class="mk sport plan" title="Не отмечено">?</span>' : '<span class="mk sport plan" title="Тренировка по плану"></span>';
  if (away.length) return '<span class="mk sport plan" title="Тренировка перенесена">→</span>';
  return '';
}
function studyMark(d, plan) {
  if (activity(d)) return '<span class="mk study" title="Урок пройден">✓</span>';
  const c = studyCap(d), st = ((S.config || {}).study || {}).start || '';
  if (c.blocked && c.base > 0) return '<span class="mk study x" title="Учёба пропущена">✕</span>';
  if (d < today()) return c.cap > 0 && d >= st ? '<span class="mk study plan" title="Не отмечено">?</span>' : '';
  if ((plan.byDate[d] || []).some(e => !e.blocked)) return '<span class="mk study plan" title="Урок по плану"></span>';
  return '';
}
function renderCal() {
  const body = $('#cal-body');
  const p = S.calMonth.split('-').map(Number);
  $('#cal-label').textContent = MON_N[p[1] - 1] + ' ' + p[0];
  if (!isReady()) { body.innerHTML = bannerHtml(); return; }
  const first = S.calMonth + '-01';
  const gridStart = mondayOf(first);
  const last = ds(new Date(p[0], p[1], 0, 12));
  const gridEnd = addDays(mondayOf(last), 6);
  const sport = buildSport(addDays(gridStart, -7), addDays(gridEnd, 7));
  const plan = gridEnd >= today() ? buildStudy(null, gridEnd) : { byDate: {} };
  const t = today();
  let cells = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map(x => `<div class="cal-dow">${x}</div>`).join('');
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) {
    const marks = sportMark(d, sport) + studyMark(d, plan) + evMarks(d);
    const ab = absenceOn(d);
    cells += `<button type="button" class="cal-cell${monthKey(d) !== S.calMonth ? ' out' : ''}${d === t ? ' today' : ''}${holiday(d) ? ' hol' : ''}${ab ? ' abs-' + ab.type : ''}" data-action="day" data-date="${d}" aria-label="${esc(longDate(d))}${holiday(d) ? ', ' + esc(holiday(d)) : ''}"><span class="cal-num">${pd(d).getDate()}</span>${dutyOn(d) ? '<span class="cal-duty">Н</span>' : ''}<span class="marks">${marks}</span></button>`;
  }
  body.innerHTML = `<div class="cal-grid">${cells}</div>
    <details class="fold legend-f" data-k="cal-legend"${openAttr('cal-legend')}><summary><span>Обозначения</span></summary><div class="legend"><span><span class="mk sport">✓</span>сделано</span><span><span class="mk sport plan">→</span>перенесено</span><span><span class="mk sport x">✕</span>пропуск</span><span><span class="mk sport plan"></span>по плану</span><span><span class="mk study">✓</span>учёба</span><span><span class="mk ev"></span>событие</span><span><span class="mk ev done">✓</span>событие сделано</span><span><span class="mk ev upd"></span>УПД</span><span><span class="lg-hol">7</span>праздник</span><span><span class="cal-duty">Н</span>наряд</span><span><span class="mk sport plan">?</span>нет отметки</span></div></details>`;
}

function lessonRow(l, study) {
  const f = study.first[l.id];
  const meta = [Number(l.need) === 90 ? '1,5 ч' : Number(l.need) === 60 ? '1 ч' : 'одно окно'];
  if (l.progress) meta.push('сделано ' + dur(l.progress));
  if (Array.isArray(l.goals) && l.goals.length) meta.push(l.goals.length + ' ' + plural(l.goals.length, 'вопрос', 'вопроса', 'вопросов'));
  return `<button type="button" class="row" data-action="lesson" data-id="${esc(l.id)}"><span class="ln">${esc(l.n)}</span><span class="rb"><span class="t">${esc(l.title || 'Тема не задана')}</span><span class="m">${esc(meta.join(' · '))}</span></span><span class="s">${f ? short(f) : 'позже'}</span></button>`;
}
function renderLessons() {
  const nx = $('#lessons-next'), sl = $('#lessons-slots'), dn = $('#lessons-done'), bn = $('#lessons-banner');
  if (!isReady()) { bn.innerHTML = bannerHtml(); nx.innerHTML = sl.innerHTML = dn.innerHTML = ''; S.slotsSig = ''; return; }
  bn.innerHTML = '';
  const pfc = $('#pf-card'); if (pfc) pfc.innerHTML = pfCardHtml();
  const sch = $('#study-chart'); if (sch) sch.innerHTML = studyProgressHtml();
  const enc = $('#en-card'); if (enc) enc.innerHTML = enCardHtml();
  const bkc = $('#bk-card'); if (bkc) bkc.innerHTML = bookCardHtml();
  const qzc = $('#quiz-card'); if (qzc) qzc.innerHTML = quizCardHtml();
  const study = S.studyCache || buildStudy();
  const pend = pendingSorted();
  const hero = $('#lesson-hero');
  if (hero) {
    const L = pend[0], f = L ? study.first[L.id] : null, tm = timerState();
    hero.innerHTML = L ? `<div class="l-hero"><span class="lh-k">${tm ? 'Идёт урок' : 'Следующий урок' + (f ? ' · ' + (f === today() ? 'сегодня' : short(f)) : '')}</span><span class="lh-t"><b>${esc(L.n)}</b>${esc(L.title || 'Тема не задана')}</span><span class="lh-m">${esc([Number(L.need) === 90 ? '1,5 ч' : '1 ч', Array.isArray(L.goals) && L.goals.length ? L.goals.length + ' ' + plural(L.goals.length, 'вопрос', 'вопроса', 'вопросов') : '', L.progress ? 'сделано ' + dur(L.progress) : ''].filter(Boolean).join(' · '))}</span><span class="acts"><button type="button" class="btn study" data-action="focus-start" data-n="${esc(L.n)}">${ico('play')}${tm ? 'Вернуться' : 'Начать'}</button><button type="button" class="btn" data-action="lesson" data-id="${esc(L.id)}">Вопросы</button></span></div>` : '';
  }
  const rest = pend.slice(1);
  nx.innerHTML = rest.length
    ? rest.slice(0, 3).map(l => lessonRow(l, study)).join('')
      + (rest.length > 3 ? `<details class="fold" data-k="l-queue"${openAttr('l-queue')}><summary><span>Вся очередь</span><span class="sec-note">ещё ${rest.length - 3}</span></summary><div class="stack">${rest.slice(3).map(l => lessonRow(l, study)).join('')}</div></details>` : '')
    : '<p class="note">Дальше — уроки без темы.</p>';
  const slots = ((S.config || {}).study || {}).slots || {}, spS = ((S.config || {}).study || {}).sportSlots || {};
  const sig = JSON.stringify([slots, spS]);
  if (sig !== S.slotsSig) {
    S.slotsSig = sig;
    const order = [1, 2, 3, 4, 5, 6, 0];
    sl.innerHTML = `<div class="slots">${order.map(k => {
      const cur = Number(slots[k] || 0);
      const vals = [0, 30, 45, 60, 90, 120]; if (!vals.includes(cur)) vals.push(cur);
      return `<div class="slot"><label for="slot-${k}">${DOW_S[k]}</label><select id="slot-${k}" data-slot="${k}">${vals.sort((a, b) => a - b).map(v => `<option value="${v}"${v === cur ? ' selected' : ''}>${v || '—'}</option>`).join('')}</select></div>`;
    }).join('')}</div>` + (Object.keys(spS).length ? `<p class="note">В день с тренировкой: ${[1, 2, 3, 4, 5, 6, 0].filter(k => spS[k] != null).map(k => DOW_S[k] + ' — ' + dur(spS[k])).join(', ')}</p>` : '');
  }
  const done = S.lessons.filter(l => l.done).sort((a, b) => a.done < b.done ? 1 : a.done > b.done ? -1 : (b.n || 0) - (a.n || 0)).slice(0, 40);
  dn.innerHTML = done.length
    ? done.slice(0, S.showAllDone ? 40 : 4).map(l => `<button type="button" class="row is-done" data-action="lesson" data-id="${esc(l.id)}"><span class="ln">${esc(l.n)}</span><span class="rb"><span class="t">${esc(l.title || 'Урок ' + l.n)}</span>${lessonActual(l.n) ? `<span class="m">факт ${hmShort(lessonActual(l.n))} · план ${hmShort(l.need || 60)}</span>` : ''}</span><span class="s">${short(l.done)}</span></button>`).join('')
      + (done.length > 4 ? `<button type="button" class="link-btn" data-action="done-toggle">${S.showAllDone ? 'Свернуть' : `Показать все (${done.length})`}</button>` : '')
    : '<p class="note">Пока пусто.</p>';
  $('#study-ideas').innerHTML = ideasListHtml('study', 3);
  renderCurriculum(study);
  renderNotes();
}

/* ---------- curriculum ---------- */
function renderCurriculum(study) {
  const box = $('#curriculum');
  const blocks = (S.curriculum && S.curriculum.blocks) || [];
  if (!blocks.length) { box.innerHTML = '<p class="note">Пока пусто.</p>'; return; }
  const byN = {}; S.lessons.forEach(l => { byN[Number(l.n)] = l; });
  const firstPending = pendingSorted()[0];
  let nowFound = false;
  box.innerHTML = blocks.map(b => {
    let total = 0, done = 0, hasNext = false;
    const topics = (b.topics || []).map(tp => {
      const ls = (tp.lessons || []).map(n => byN[n]).filter(Boolean);
      const items = tp.items || [];
      total += ls.length + items.length;
      const dn = ls.filter(l => l.done).length; done += dn;
      const next = firstPending && ls.some(l => l.id === firstPending.id);
      if (next) hasNext = true;
      const li = ls.map(l => {
        const cls = l.done ? 'done' : (firstPending && l.id === firstPending.id ? 'next' : '');
        const when = l.done ? short(l.done) : (study.first[l.id] ? '→ ' + short(study.first[l.id]) : '');
        return `<button type="button" class="cur-li ${cls}" data-action="lesson" data-id="${esc(l.id)}"><span class="mk2">${l.done ? '✓' : esc(l.n)}</span><span class="ct">${esc(l.title || 'Урок ' + l.n)}</span><span class="cd">${esc(when)}</span></button>`;
      }).concat(items.map(x => `<div class="cur-li"><span class="mk2">·</span><span class="ct">${esc(x)}</span><span class="cd"></span></div>`)).join('');
      const cnt = ls.length ? `${dn}/${ls.length}` : 'план';
      const key = b.id + '/' + tp.title;
      const open = S.openCur.has(key) || (next && !S.touchedCur.has(key));
      return `<details class="cur-topic" data-key="${esc(key)}"${open ? ' open' : ''}><summary><span>${esc(tp.title)}</span><span class="cd mono">${cnt}</span></summary><div class="cur-list">${li}</div></details>`;
    }).join('');
    const isNow = hasNext && !nowFound; if (isNow) nowFound = true;
    const pct = total ? Math.round(done / total * 100) : 0;
    const open = S.openCur.has(b.id) || (isNow && !S.touchedCur.has(b.id));
    const state = done && done === total ? 'пройден' : isNow ? 'сейчас' : done ? `${done} из ${total}` : 'впереди';
    return `<details class="cur-block${isNow ? ' is-now' : ''}" data-key="${esc(b.id)}"${open ? ' open' : ''}><summary><span class="t">${esc(b.title)}</span><span class="chip${isNow ? ' warn' : done && done === total ? ' good' : ''}">${state}</span>${b.note ? `<span class="m" style="grid-column:1/-1">${esc(b.note)}</span>` : ''}<span class="cur-prog"><i style="width:${pct}%"></i></span></summary><div class="cur-body">${topics}</div></details>`;
  }).join('') + '';
}
document.addEventListener('toggle', ev => {
  const el = ev.target;
  if (!el.matches || !el.matches('details[data-key]')) return;
  const k = el.dataset.key;
  S.touchedCur.add(k);
  if (el.open) S.openCur.add(k); else S.openCur.delete(k);
}, true);

/* ---------- Obsidian notes ---------- */
function notesSrc() {
  const n = (S.config && S.config.notes) || {};
  const repo = n.repo || (GH.cred && GH.cred.repo) || '';
  const path = n.path != null ? n.path : (GH.cred && repo === GH.cred.repo ? 'notes' : '');
  return { owner: (GH.cred && GH.cred.owner) || '', repo, path: String(path).replace(/^\/+|\/+$/g, '') };
}
function repoUrl(src, p) { return `/repos/${encodeURIComponent(src.owner)}/${encodeURIComponent(src.repo)}/contents/${p.split('/').map(encodeURIComponent).join('/')}`; }
async function loadNotes(force) {
  if (!GH.cred || S.notesLoading) return;
  if (S.notes && !force) return;
  const src = notesSrc();
  S.notesLoading = true; S.notesErr = null; renderNotes();
  try {
    const r = await GH.req('GET', `/repos/${encodeURIComponent(src.owner)}/${encodeURIComponent(src.repo)}/git/trees/HEAD?recursive=1`);
    if (r.status === 404 || r.status === 409) { S.notes = { files: [] }; S.notesErr = r.status === 404 ? 'repo' : null; }
    else if (!r.ok) throw GH.fail(r);
    else {
      const j = await r.json();
      const pre = src.path ? src.path + '/' : '';
      const blobs = (j.tree || []).filter(x => x.type === 'blob' && /\.md$/i.test(x.path) && x.path.startsWith(pre) && !/(^|\/)\.(obsidian|trash|git)\//.test(x.path));
      const files = blobs.map(x => x.path), shas = {}; blobs.forEach(x => { shas[x.path] = x.sha; });
      S.notes = { files, pre, shas, src: src.repo + '/' + src.path };
      LS.set('bj-notes', S.notes);
    }
  } catch (e) { S.notesErr = e.code || 'http'; const c = LS.get('bj-notes'); if (c && !S.notes) S.notes = c; }
  S.notesLoading = false; renderNotes();
}
function renderNotes() {
  const box = $('#notes'); if (!box) return;
  const src = notesSrc();
  if (S.notesLoading && !S.notes) { box.innerHTML = '<p class="loading"><span class="spin" aria-hidden="true"></span>Загружаю заметки…</p>'; return; }
  if (S.notesErr === 'repo' || S.notesErr === 'notfound' || S.notesErr === 'forbidden') { box.innerHTML = `<div class="callout">Не вижу репозиторий <b>${esc(src.repo)}</b>. Проверь, что ключ на телефоне выдан и на него (Contents — Read).</div>`; return; }
  if (!S.notes) { box.innerHTML = '<p class="note">Открою, когда зайдёшь во вкладку.</p>'; return; }
  const files = S.notes.files || [];
  if (!files.length) { box.innerHTML = `<p class="note">Заметок пока нет в <span class="mono">${esc(src.repo)}${src.path ? '/' + esc(src.path) : ''}</span>. Нажми «Настроить» — там написано, как их туда положить.</p>`; return; }
  const tree = {};
  for (const f of files) {
    const parts = f.slice((S.notes.pre || '').length).split('/');
    let node = tree;
    parts.slice(0, -1).forEach(p => { node[p] = node[p] || {}; node = node[p]; });
    (node.__files = node.__files || []).push(f);
  }
  const coll = new Intl.Collator('ru', { numeric: true });
  const draw = (node, path) => Object.keys(node).filter(k => k !== '__files').sort(coll.compare).map(k => {
    const key = 'nt:' + path + '/' + k;
    return `<details class="nt-dir" data-key="${esc(key)}"${S.openCur.has(key) ? ' open' : ''}><summary>${esc(k)}</summary>${draw(node[k], path + '/' + k)}</details>`;
  }).join('') + (node.__files || []).sort(coll.compare).map(f => `<button type="button" class="nt-file" data-action="note" data-path="${esc(f)}">${esc(f.split('/').pop().replace(/\.md$/i, ''))}</button>`).join('');
  box.innerHTML = draw(tree, '') + `<p class="note">${files.length} ${plural(files.length, 'заметка', 'заметки', 'заметок')}${S.notesErr ? ' · показаны сохранённые, обновить не удалось' : ''} · <button type="button" class="link-btn" data-action="notes-reload">обновить</button></p>`;
}
function inlineMd(s) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
  s = esc(s);
  s = s.replace(/!\[\[([^\]]+)\]\]/g, (_, t) => `<span class="chip">вложение: ${t}</span>`);
  s = s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, t, a) => `<button type="button" class="wl" data-action="note-link" data-name="${t.trim().replace(/#/g, '&#35;')}">${(a || t).trim().replace(/#/g, '&#35;')}</button>`);
  s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, a) => `<span class="chip">картинка${a ? ': ' + a : ''}</span>`);
  s = s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, (_, t, u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/__([^_]+)__/g, '<b>$1</b>');
  s = s.replace(/(^|[^*\w])\*([^*\n]+)\*/g, '$1<i>$2</i>').replace(/(^|\s)_([^_\n]+)_/g, '$1<i>$2</i>');
  s = s.replace(/(^|\s)#([\wа-яё\-\/]+)/gi, '$1<span class="tag-h">#$2</span>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[Number(i)])}</code>`);
}
function renderMd(text) {
  const lines = String(text || '').replace(/\r/g, '').replace(/^---\n[\s\S]*?\n---\n?/, '').split('\n');
  let out = '', i = 0, para = [];
  const flush = () => { if (para.length) { out += '<p>' + para.map(inlineMd).join('<br>') + '</p>'; para = []; } };
  while (i < lines.length) {
    const l = lines[i];
    let m;
    if ((m = /^\s*(```|~~~)(.*)$/.exec(l))) {
      flush(); const fence = m[1], buf = []; i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence)) buf.push(lines[i++]);
      i++; out += `<pre><code>${esc(buf.join('\n'))}</code></pre>`; continue;
    }
    if ((m = /^(#{1,6})\s+(.*)$/.exec(l))) { flush(); const n = Math.min(4, m[1].length); out += `<h${n}>${inlineMd(m[2])}</h${n}>`; i++; continue; }
    if (/^\s*([-*_])\s*\1\s*\1[\s\1]*$/.test(l)) { flush(); out += '<hr>'; i++; continue; }
    if (/^\s*>/.test(l)) { flush(); const buf = []; while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, '')); out += `<blockquote>${renderMd(buf.join('\n'))}</blockquote>`; continue; }
    if (/^\s*\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      flush(); const row = s => s.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const head = row(l); i += 2; const body = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) body.push(row(lines[i++]));
      out += `<table><thead><tr>${head.map(c => `<th>${inlineMd(c)}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${r.map(c => `<td>${inlineMd(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`; continue;
    }
    if ((m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(l))) {
      flush(); const ordered = /\d/.test(m[2]); const items = [];
      while (i < lines.length && (m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(lines[i]))) {
        const ind = m[1].replace(/\t/g, '    ').length;
        let txt = m[3].replace(/^\[ \]\s*/, '☐ ').replace(/^\[x\]\s*/i, '☑ ');
        items.push(`<li${ind >= 2 ? ' style="margin-left:' + Math.min(3, Math.floor(ind / 2)) * 14 + 'px"' : ''}>${inlineMd(txt)}</li>`); i++;
      }
      out += ordered ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`; continue;
    }
    if (!l.trim()) { flush(); i++; continue; }
    para.push(l); i++;
  }
  flush();
  return out;
}
async function openNote(path) {
  const src = notesSrc();
  const name = path.split('/').pop().replace(/\.md$/i, '');
  const folder = path.slice((S.notes && S.notes.pre || '').length).split('/').slice(0, -1).join(' / ');
  S.cur = { type: 'note', path };
  const show = txt => openSheet(`<p class="sh-meta">${esc(folder || 'Заметки')}</p><h2 class="sh-title">${esc(name)}</h2><div class="md">${txt == null ? '<p class="loading"><span class="spin" aria-hidden="true"></span>Открываю…</p>' : renderMd(txt)}</div>`);
  if (S.noteCache[path] != null) { show(S.noteCache[path]); return; }
  show(null);
  try {
    const r = await GH.req('GET', repoUrl(src, path));
    if (!r.ok) throw GH.fail(r);
    const j = await r.json();
    S.noteCache[path] = b64dec(j.content || '');
    if (S.cur && S.cur.type === 'note' && S.cur.path === path) show(S.noteCache[path]);
  } catch (e) { if (S.cur && S.cur.path === path) openSheet(`<h2 class="sh-title">${esc(name)}</h2><p class="err">Не открылась: ${esc(errText(e))}</p>`); }
}
function openNotesSetup() {
  const src = notesSrc();
  S.cur = { type: 'notes-setup' };
  openSheet(`<h2 class="sh-title">Заметки Obsidian на телефоне</h2>
    
    <ol class="ing">
      <li>GitHub Desktop → войди как gr0mbl4 → File → Add local repository → выбери папку хранилища Obsidian → «create a repository» → Create repository.</li>
      <li>Repository → Repository settings → Ignored files: впиши <span class="mono">.obsidian/</span> и <span class="mono">.trash/</span> (настройки и корзину отправлять не нужно).</li>
      <li>Publish repository → имя <span class="mono">obsidian</span> → галочка <b>Keep this code private</b> → Publish.</li>
      <li>GitHub → Settings → Developer settings → Fine-grained tokens → <span class="mono">journal-phone</span> → Edit → Repository access → добавь <span class="mono">obsidian</span>. Права у ключа одни на все его репозитории.</li>
      <li>Убедись, что у ключа доступа открыт репозиторий <span class="mono">obsidian</span>.</li>
      <li>Ниже впиши <span class="mono">obsidian</span>, папку оставь пустой → Сохранить. После урока в GitHub Desktop: Commit to main → Push origin.</li>
    </ol>
    <label class="fld" for="nt-repo">Репозиторий с заметками</label><input id="nt-repo" autocapitalize="off" spellcheck="false" value="${esc(src.repo)}" placeholder="obsidian">
    <label class="fld" for="nt-path">Папка внутри (если заметки не в корне)</label><input id="nt-path" autocapitalize="off" spellcheck="false" value="${esc(src.path)}" placeholder="пусто — весь репозиторий">
    <div class="sh-acts"><button type="button" class="btn study block" data-action="notes-save">Сохранить</button></div>`);
}

const MONEY_QUICK_PRESETS = [
  { k: 'lunch', ic: '🍽', label: 'Обед 290', name: 'Обед', cat: 'Кафе и доставка', kind: 'spend', instant: true, amount: 290 },
  { k: 'magnit', ic: '🛒', label: 'Магнит', name: 'Магнит', cat: 'Продукты', kind: 'spend', presets: [300, 500, 800, 1200, 2000] },
  { k: 'pyat', ic: '🛒', label: 'Пятёрочка', name: 'Пятёрочка', cat: 'Продукты', kind: 'spend', presets: [300, 500, 800, 1200, 2000] },
  { k: 'taxi', ic: '🚕', label: 'Такси', name: 'Яндекс Такси', cat: 'Транспорт', kind: 'spend', presets: [150, 200, 250, 350, 500] },
  { k: 'ozon', ic: '📦', label: 'Ozon/WB', name: 'Покупки на Ozon / WB', cat: 'Маркетплейсы', kind: 'spend', presets: [500, 1000, 2000, 3000, 5000], allowCool: true },
  { k: 'cafe', ic: '☕', label: 'Кафе', name: 'Кафе', cat: 'Кафе и доставка', kind: 'spend', presets: [250, 400, 700, 1200, 2000] },
  { k: 'pharm', ic: '💊', label: 'Аптека', name: 'Аптека', cat: 'Здоровье', kind: 'spend', presets: [300, 500, 800, 1500] },
  { k: 'cash', ic: '💵', label: 'Наличные', name: 'Снятие наличных', cat: 'Наличные', kind: 'cash', presets: [1000, 2000, 3000, 5000] },
  { k: 'save', ic: '🏦', label: 'В копилку', name: 'В копилку (накопления)', cat: 'Накопления', kind: 'transfer', dir: 'out', presets: [5000, 10000, 20000, 30000] },
];

function moneySubtab() {
  if (!S.mSub) {
    const saved = LS.get('bj-msub', 'now');
    S.mSub = ['now', 'cool', 'plan'].includes(saved) ? saved : 'now';
  }
  return S.mSub;
}
function setMoneySubtab(k) {
  S.mSub = ['now', 'cool', 'plan'].includes(k) ? k : 'now';
  LS.set('bj-msub', S.mSub);
  renderMoneySubtabs();
}
function cooldownList() { return Array.isArray(moneyCfg().cooldown) ? moneyCfg().cooldown : []; }
function savedImpulseTotal() { return Number(moneyCfg().savedImpulse || 0); }

function renderMoneyQuick() {
  const el = $('#money-quick'); if (!el) return;
  const textOpen = !$('#money-add')?.hidden;
  el.innerHTML = MONEY_QUICK_PRESETS.map(p =>
    `<button type="button" class="mq-chip${p.instant ? ' one' : ''}${p.k === 'save' ? ' save' : ''}" data-action="mq-pick" data-k="${p.k}">${p.ic} ${esc(p.label)}</button>`
  ).join('')
    + `<button type="button" class="mq-chip" data-action="mq-photo">📷 Фото</button>`
    + `<button type="button" class="mq-chip${textOpen ? ' on' : ''}" data-action="mq-text">⌨ Текст</button>`;
}

function renderMoneySubtabs() {
  const bar = $('#money-subtabs'); if (!bar) return;
  const cur = moneySubtab();
  const cd = cooldownList();
  const tabs = [
    { k: 'now', label: 'Сейчас' },
    { k: 'cool', label: 'Подумать 24ч', badge: cd.length || 0 },
    { k: 'plan', label: 'План и история' },
  ];
  bar.innerHTML = tabs.map(t =>
    `<button type="button" class="m-subtab${cur === t.k ? ' on' : ''}" role="tab" aria-selected="${cur === t.k}" data-action="m-sub" data-k="${t.k}">${esc(t.label)}${t.badge ? `<span class="m-bdg">${t.badge}</span>` : ''}</button>`
  ).join('');
  const pNow = $('#m-pane-now'), pCool = $('#m-pane-cool'), pPlan = $('#m-pane-plan');
  if (pNow) pNow.hidden = cur !== 'now';
  if (pCool) pCool.hidden = cur !== 'cool';
  if (pPlan) pPlan.hidden = cur !== 'plan';
}

function renderMoneyCooldown() {
  const el = $('#money-cooldown'); if (!el) return;
  const cur = esc(curSym()), list = cooldownList(), saved = savedImpulseTotal(), now = Date.now();
  const pendingSum = list.reduce((a, x) => a + (Number(x.amount) || 0), 0);
  let h = `<div class="cd-hero"><div><span>Сэкономлено на импульсах</span><b>+${fmt(Math.round(saved))} ${cur}</b></div><button type="button" class="btn money sm" data-action="cd-add">+ На 24ч</button></div>`;
  if (!list.length) {
    h += `<div class="card" style="margin-top:10px"><p class="note" style="margin:0">Увидел что-то на Ozon/WB — закинь сюда вместо оплаты в тот же день. Через 24 часа либо купишь трезво, либо нажмёшь «Передумал» и сумма уйдёт в копилку экономии.</p></div>`;
  } else {
    h += `<div class="sec-row"><h2 class="sec">Остывают</h2><span class="sec-note">${list.length} · ${fmt(Math.round(pendingSum))} ${cur}</span></div><div class="stack">`;
    h += list.slice().sort((a, b) => (a.ts || 0) - (b.ts || 0)).map(x => {
      const waitMs = 24 * 3600 * 1000 - (now - (Number(x.ts) || now));
      const ready = waitMs <= 0;
      const hrs = Math.max(0, Math.floor(waitMs / 3600000)), mins = Math.max(0, Math.floor((waitMs % 3600000) / 60000));
      const status = ready ? '✓ 24ч прошло — решение трезвое' : `остывает · ещё ${hrs}ч ${mins}м`;
      return `<div class="cd-card"><div class="cd-top"><div><div class="cd-name">${esc(x.name)}</div>${x.note ? `<div class="cd-meta">${esc(x.note)}</div>` : ''}</div><div class="cd-amt">${fmt(Math.round(x.amount))} ${cur}</div></div><div class="cd-meta${ready ? ' ready' : ''}">${esc(status)}</div><div class="cd-acts"><button type="button" class="btn" data-action="cd-drop" data-id="${esc(x.id)}">Передумал ✓</button><button type="button" class="btn${ready ? ' money' : ''}" data-action="cd-buy" data-id="${esc(x.id)}">${ready ? 'Купил' : 'Купить сразу'}</button></div></div>`;
    }).join('') + `</div>`;
  }
  el.innerHTML = h;
}

async function openQuickSpend(key) {
  const p = MONEY_QUICK_PRESETS.find(x => x.k === key);
  if (!p) return;
  if (p.instant) {
    const d = today(), mk = monthKey(d), now = Date.now();
    const rec = { id: rid(), date: d, time: hhmm(new Date()), name: p.name, amount: p.amount, cat: p.cat, kind: p.kind, acc: 'tbank', ts: now, src: 'quick:1tap' };
    const ok = await writeMonth(mk, items => items.concat([rec]), `Быстро: ${p.name} ${p.amount} ₽`);
    if (ok) toast(`✓ ${p.name} −${fmt(p.amount)} ${curSym()}`);
    return;
  }
  S.cur = { type: 'mq', p };
  const presets = (p.presets || [300, 500, 1000, 2000]).map(v => `<button type="button" data-action="mq-preset" data-v="${v}">${fmt(v)}</button>`).join('');
  openSheet(`<h2 class="sh-title">${p.ic} ${esc(p.label)}</h2>
    <p class="sh-meta">${esc(p.cat)} · карта Т-Банк</p>
    <input id="mq-amt" class="mq-amt-in" type="text" inputmode="decimal" placeholder="0" aria-label="Сумма" style="width:100%;margin-top:10px">
    <div class="mq-presets">${presets}</div>
    <label class="fld" for="mq-note" style="margin-top:10px">Уточнение (необязательно)</label>
    <input id="mq-note" type="text" placeholder="${p.allowCool ? 'что именно берёшь?' : 'комментарий'}" style="width:100%">
    <div class="sh-acts${p.allowCool ? ' two' : ''}">
      <button type="button" class="btn money block" data-action="mq-save">Записать</button>
      ${p.allowCool ? `<button type="button" class="btn block" data-action="mq-cool">Подумать 24ч</button>` : ''}
    </div>`);
  setTimeout(() => { const inp = $('#mq-amt'); if (inp) inp.focus(); }, 120);
}

async function saveQuickSpend(asCooldown) {
  if (!S.cur || S.cur.type !== 'mq') return;
  const p = S.cur.p;
  const raw = ($('#mq-amt')?.value || '').replace(/\s+/g, '').replace(',', '.');
  const amt = Math.round(Number(raw) * 100) / 100;
  const note = ($('#mq-note')?.value || '').trim();
  if (!(amt > 0)) { toast('Введи сумму'); return; }
  if (asCooldown) {
    const title = note || p.name;
    const ok = await writeConfig(c => {
      c.money = c.money || {};
      c.money.cooldown = Array.isArray(c.money.cooldown) ? c.money.cooldown : [];
      c.money.cooldown.push({ id: rid(), name: title, amount: amt, cat: p.cat, ts: Date.now(), note: note ? p.name : '' });
    }, `Подумать 24ч: ${title} (${amt} ₽)`);
    if (ok) { closeSheet(); setMoneySubtab('cool'); toast(`⏳ Отложено на 24ч: ${fmt(amt)} ${curSym()}`); }
    return;
  }
  const d = today(), mk = monthKey(d), now = Date.now();
  const rec = {
    id: rid(), date: d, time: hhmm(new Date()),
    name: note ? `${p.name}: ${note}` : p.name,
    amount: amt, cat: p.cat, kind: p.kind,
    ...(p.dir ? { dir: p.dir } : {}),
    acc: 'tbank', ts: now, src: 'quick:chip',
  };
  const ok = await writeMonth(mk, items => items.concat([rec]), `Быстро: ${rec.name} ${amt} ₽`);
  if (ok) { closeSheet(); toast(`✓ ${rec.name} · ${fmt(amt)} ${curSym()}`); }
}

function openCooldownAdd() {
  S.cur = { type: 'cd-add' };
  openSheet(`<h2 class="sh-title">Отложить покупку на 24ч</h2>
    <label class="fld" for="cd-name">Что хочешь купить</label>
    <input id="cd-name" type="text" placeholder="Например: наушники на Ozon" style="width:100%">
    <label class="fld" for="cd-amt" style="margin-top:10px">Цена (${esc(curSym())})</label>
    <input id="cd-amt" type="text" inputmode="decimal" placeholder="2500" style="width:100%">
    <label class="fld" for="cd-note" style="margin-top:10px">Зачем / ссылка (необязательно)</label>
    <input id="cd-note" type="text" placeholder="если через сутки всё ещё надо — беру" style="width:100%">
    <div class="sh-acts"><button type="button" class="btn money block" data-action="cd-save">Поставить таймер 24ч</button></div>`);
  setTimeout(() => { const inp = $('#cd-name'); if (inp) inp.focus(); }, 120);
}

async function saveCooldownAdd() {
  const name = ($('#cd-name')?.value || '').trim();
  const amt = Math.round(Number(($('#cd-amt')?.value || '').replace(/\s+/g, '').replace(',', '.')) * 100) / 100;
  const note = ($('#cd-note')?.value || '').trim();
  if (!name || !(amt > 0)) { toast('Укажи название и цену'); return; }
  const ok = await writeConfig(c => {
    c.money = c.money || {};
    c.money.cooldown = Array.isArray(c.money.cooldown) ? c.money.cooldown : [];
    c.money.cooldown.push({ id: rid(), name, amount: amt, cat: 'Маркетплейсы', ts: Date.now(), note });
  }, `Подумать 24ч: ${name} (${amt} ₽)`);
  if (ok) { closeSheet(); toast(`⏳ Таймер 24ч запущен: ${name}`); }
}

async function cooldownBuy(id) {
  const item = cooldownList().find(x => x.id === id);
  if (!item) return;
  const d = today(), mk = monthKey(d);
  const rec = { id: rid(), date: d, time: hhmm(new Date()), name: item.name, amount: Number(item.amount), cat: item.cat || 'Маркетплейсы', kind: 'spend', acc: 'tbank', ts: Date.now(), src: 'quick:cooldown' };
  const ok1 = await writeMonth(mk, items => items.concat([rec]), `Куплено после 24ч: ${item.name} ${item.amount} ₽`);
  if (!ok1) return;
  await writeConfig(c => {
    c.money = c.money || {};
    c.money.cooldown = (c.money.cooldown || []).filter(x => x.id !== id);
  }, `Убрано из 24ч (куплено): ${item.name}`);
  toast(`✓ Записано в траты: ${item.name} (${fmt(item.amount)} ${curSym()})`);
}

async function cooldownDrop(id) {
  const item = cooldownList().find(x => x.id === id);
  if (!item) return;
  const amt = Number(item.amount) || 0;
  const ok = await writeConfig(c => {
    c.money = c.money || {};
    c.money.cooldown = (c.money.cooldown || []).filter(x => x.id !== id);
    c.money.savedImpulse = Math.round((Number(c.money.savedImpulse || 0) + amt) * 100) / 100;
  }, `Передумал (сэкономлено +${amt} ₽): ${item.name}`);
  if (ok) toast(`💪 Сэкономлено +${fmt(Math.round(amt))} ${curSym()}!`);
}

function renderMoney() {
  ensurePeriod();
  $('#m-label').textContent = periodLabel(S.period);
  $('#m-next').disabled = periodShift(S.period, 1) > today();
  const curSel = $('#m-cur');
  if (document.activeElement !== curSel) curSel.value = curSym();
  const perSel = $('#m-period');
  if (document.activeElement !== perSel) {
    const P = pStartDay();
    const opts = [1, 5, 10, 15, 20, 21, 25]; if (!opts.includes(P)) opts.push(P);
    perSel.innerHTML = opts.sort((a, b) => a - b).map(v => `<option value="${v}"${v === P ? ' selected' : ''}>${v === 1 ? 'с 1-го числа' : `с ${v}-го`}</option>`).join('');
  }
  const sm = $('#money-summary'), ls = $('#money-list'), ib = $('#money-inbox'), rc = $('#money-recent');
  $('#money-accounts').innerHTML = S.ready && S.config ? accountsHtml() : '';
  renderMoneyQuick();
  renderMoneySubtabs();
  renderMoneyCooldown();
  const mp = $('#money-plan'); if (mp) mp.innerHTML = moneyPlanHtml();
  const mg = $('#money-goals'); if (mg) mg.innerHTML = goalsBlockHtml();
  renderDayChip();
  ib.innerHTML = S.inbox.length ? `<div class="inbox">Фото ждут разбора: <b>${S.inbox.length}</b></div>` : '';
  const loaded = periodMonths(S.period).every(mk => S.money[mk]);
  if (!loaded) { sm.innerHTML = S.ready ? '<p class="loading"><span class="spin" aria-hidden="true"></span>Загружаю…</p>' : bannerHtml(); ls.innerHTML = ''; if (rc) rc.innerHTML = ''; return; }
  const items = periodItems(S.period);
  const cur = curSym();
  const sum = f => items.filter(f).reduce((a, x) => a + (Number(x.amount) || 0), 0);
  const internal = x => kindOf(x) === 'transfer' && x.cat === 'Свои счета';
  const spend = sum(x => kindOf(x) === 'spend'), income = sum(x => kindOf(x) === 'income');
  const cash = sum(x => kindOf(x) === 'cash');
  const trCats = {};
  items.filter(x => kindOf(x) === 'transfer' && !internal(x)).forEach(x => { const c = x.cat || 'Переводы'; trCats[c] = (trCats[c] || 0) + (x.dir === 'in' ? 1 : -1) * (Number(x.amount) || 0); });
  const trSum = Object.values(trCats).reduce((a, v) => a + v, 0);
  const bal = income - spend - cash + trSum;
  const trLabel = (c, v) => c === 'Накопления' ? (v < 0 ? 'Отложено в накопления' : 'Взял из накоплений') : c === 'Долги' ? (v < 0 ? 'Погашение долгов' : 'Взял в долг') : c;
  const t = today(), pEnd = periodEnd(S.period);
  const days = t >= S.period && t <= pEnd ? daysBetween(S.period, t) + 1 : daysBetween(S.period, pEnd) + 1;
  const byCat = {};
  items.filter(x => kindOf(x) === 'spend').forEach(x => { const c = x.cat || otherCat(); byCat[c] = (byCat[c] || 0) + (Number(x.amount) || 0); });
  const rows = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const max = rows.length ? rows[0][1] : 1;
  const byTr = {};
  items.filter(x => kindOf(x) === 'transfer' && x.dir !== 'in' && !internal(x)).forEach(x => { byTr[x.name] = (byTr[x.name] || 0) + (Number(x.amount) || 0); });
  const trRows = Object.entries(byTr).sort((a, b) => b[1] - a[1]).slice(0, 6);
  let html = `<div class="total-block"><div class="total-k">Потрачено</div><div class="total">${fmt(Math.round(spend))}<span class="cur">${esc(cur)}</span></div><div class="total-sub">${spend ? `в среднем ${fmt(Math.round(spend / Math.max(1, days)))} ${esc(cur)} в день` : 'трат пока нет'}</div></div>`;
  if (income || cash || Object.keys(trCats).length) {
    const sig = v => (v >= 0 ? '+' : '−') + fmt(Math.abs(v));
    html += `<details class="fold" data-k="m-kv"${openAttr('m-kv')}><summary><span>Доход и переводы</span><span class="sec-note${bal >= 0 ? ' pos' : ''}">итог ${sig(Math.round(bal))}</span></summary><div class="kv"><span>Доход</span><span class="v pos">+${fmt(income)}</span>`
      + `<span>Траты</span><span class="v">−${fmt(spend)}</span>`
      + (cash ? `<span>Наличные</span><span class="v">−${fmt(cash)}</span>` : '')
      + Object.entries(trCats).sort((a, b) => a[1] - b[1]).map(([c, v]) => `<span>${esc(trLabel(c, v))}</span><span class="v">${sig(v)}</span>`).join('')
      + `<span class="sum">Итог периода</span><span class="v sum${bal >= 0 ? ' pos' : ''}">${sig(bal)}</span></div></details>`
      + (trCats['Не разобрано'] ? '' : '')
      + '';
  }
  const catRow = ([c, v]) => `<div class="cat"><span class="cn">${esc(c)}</span><span class="ca">${fmt(Math.round(v))}<span class="pc">${Math.round(v / spend * 100)}%</span></span><span class="bar"><i style="width:${Math.max(2, v / max * 100).toFixed(1)}%"></i></span></div>`;
  if (rows.length && spend > 0) html += `<h2 class="sec">Траты по категориям</h2><div class="cats">${rows.slice(0, 5).map(catRow).join('')}</div>${rows.length > 5 ? `<details class="fold" data-k="m-cats"${openAttr('m-cats')}><summary><span>Остальные категории</span><span class="sec-note">${rows.length - 5}</span></summary><div class="cats">${rows.slice(5).map(catRow).join('')}</div></details>` : ''}`;
  html += spendChartHtml();
  if (trRows.length) html += `<details class="fold" data-k="m-tr"${openAttr('m-tr')}><summary><span>Куда ушли переводы</span><span class="sec-note">${trRows.length}</span></summary><div class="kv">${trRows.map(([n, v]) => `<span>${esc(n)}</span><span class="v">${fmt(v)}</span>`).join('')}</div></details>`;
  sm.innerHTML = html;
  if (!items.length) { ls.innerHTML = '<p class="note">В этом периоде записей нет.</p>'; return; }
  const groups = {};
  items.forEach(x => { (groups[x.date] = groups[x.date] || []).push(x); });
  const dates = Object.keys(groups).sort().reverse();
  const dayBlock = d => {
    const g = groups[d].slice().sort((a, b) => (b.ts || 0) - (a.ts || 0));
    const daySpend = g.filter(x => kindOf(x) === 'spend').reduce((a, x) => a + (Number(x.amount) || 0), 0);
    const rowOf = x => {
      const k = kindOf(x);
      const amt = k === 'income' ? `<span class="ma in">+${fmt(x.amount)}</span>` : k === 'transfer' ? `<span class="ma tr">${x.dir === 'in' ? '← ' : '→ '}${fmt(x.amount)}</span>` : k === 'cash' ? `<span class="ma tr">нал. ${fmt(x.amount)}</span>` : `<span class="ma">${fmt(x.amount)}</span>`;
      const bank = bankName(x.acc);
      const sub = (k === 'spend' ? (x.cat || otherCat()) : internal(x) ? 'Между своими счетами' : KIND_NAMES[k] + (x.cat && x.cat !== KIND_NAMES[k] ? ' · ' + x.cat : '')) + (bank ? ' · ' + bank : '') + (x.src === 'auto:sms' ? ' · из SMS' : '') + (x.auto ? ' · уточнится при разборе' : '') + (x.group ? ' · ' + x.group : '');
      return `<button type="button" class="mrow" data-action="mrow" data-id="${esc(x.id)}"><span class="mn">${esc(x.name)}</span><span class="mc">${esc(sub)}</span>${amt}</button>`;
    };
    const seen = new Set(); let body = '';
    for (const x of g) {
      if (x.group) {
        if (seen.has(x.group)) continue;
        seen.add(x.group);
        const gi = g.filter(y => y.group === x.group);
        if (gi.length > 1) {
          const key = 'rc-' + d + '-' + x.group, bank = bankName(x.acc);
          body += `<details class="rcpt" data-k="${esc(key)}"${openAttr(key)}><summary class="mrow"><span class="mn">${esc(x.group)}</span><span class="mc">чек · ${gi.length} ${plural(gi.length, 'позиция', 'позиции', 'позиций')}${bank ? ' · ' + esc(bank) : ''}</span><span class="ma">${fmt(Math.round(sumAmt(gi) * 100) / 100)}</span></summary><div class="rc-items">${gi.map(rowOf).join('')}</div></details>`;
          continue;
        }
      }
      body += rowOf(x);
    }
    return `<div class="mday"><div class="mday-h"><span>${short(d)}</span><span>${daySpend ? fmt(daySpend) + ' ' + esc(cur) : ''}</span></div>${body}</div>`;
  };
  ls.innerHTML = '<h2 class="sec">Записи</h2>' + dates.slice(0, 3).map(dayBlock).join('')
    + (dates.length > 3 ? `<details class="fold" data-k="m-all"${openAttr('m-all')}><summary><span>Ранее</span><span class="sec-note">${dates.length - 3} ${plural(dates.length - 3, 'день', 'дня', 'дней')}</span></summary>${dates.slice(3).map(dayBlock).join('')}</details>` : '');
  if (rc) {
    const soonRegs = regulars().filter(r => { const nd = nextDue(r); return nd && !regularPaid(r) && daysBetween(t, nd) <= 5; });
    const soonHtml = soonRegs.length
      ? `<div class="sec-row"><h2 class="sec">Скоро к оплате</h2><span class="sec-note">${soonRegs.length}</span></div><div class="stack">${soonRegs.map(r => {
          const nd = nextDue(r), dl = daysBetween(t, nd);
          const w = dl === 0 ? 'сегодня' : dl === 1 ? 'завтра' : `${dm(nd)} · через ${dl} ${plural(dl, 'день', 'дня', 'дней')}`;
          return `<button type="button" class="reg" data-action="reg" data-id="${esc(r.id)}"><span class="rn">${esc(r.name)}</span><span class="ra">${fmt(r.amount)} ${esc(cur)}</span><span class="rw">${esc(w)}</span></button>`;
        }).join('')}</div>` : '';
    rc.innerHTML = soonHtml + (dates.length ? '<h2 class="sec">Последние записи</h2>' + dates.slice(0, 2).map(dayBlock).join('') : '');
  }
}

/* ---------- for Claude: requests and ideas ---------- */
// Непрочитанные ответы: ключ — id + длина ответа, так новый или изменённый ответ снова подсвечивается.
function answerKeys() {
  return S.requests.filter(r => r.answer).map(r => 'q:' + r.id + ':' + String(r.answer).length)
    .concat(S.ideas.filter(x => x.answer).map(x => 'i:' + x.id + ':' + String(x.answer).length));
}
function unseenAnswers() { const seen = new Set(LS.get('bj-seen-ans') || []); return answerKeys().filter(k => !seen.has(k)).length; }
function markAnswersSeen() { LS.set('bj-seen-ans', answerKeys()); renderClaudeBtn(); }
function renderClaudeBtn() {
  const b = $('#claude-fab'), c = $('#req-count'); if (!b || !c) return;
  const n = unseenAnswers();
  c.textContent = n; c.hidden = !n;
  b.classList.toggle('has-new', n > 0);
  b.setAttribute('aria-label', 'Чат: запросы, идеи и ответы' + (n ? ` — новых ответов: ${n}` : ''));
  const sm = b.querySelector('small'); if (sm) sm.textContent = n ? (n === 1 ? 'есть ответ' : 'есть ответы') : 'запросы и идеи';
}
const byNewest = (a, b) => (b.ts || 0) - (a.ts || 0) || ((b.date || '') < (a.date || '') ? -1 : (b.date || '') > (a.date || '') ? 1 : 0);
const IDEA_AREA = { sport: 'спорт', study: 'учёба', food: 'еда', general: 'общее' };
function ideasListHtml(area, limit) {
  const list = S.ideas.filter(x => x.area === area).sort(byNewest);
  if (!list.length) return limit ? `<p class="note">Пока пусто.</p>` : '<p class="note">Пока пусто.</p>';
  const rows = list.slice(0, limit || 50).map(x => {
    const files = (x.media || []).length;
    const meta = [x.date ? short(x.date) : '', x.frames ? 'видео: ' + x.frames + ' ' + plural(x.frames, 'кадр', 'кадра', 'кадров') : files ? files + ' ' + plural(files, 'файл', 'файла', 'файлов') : '', x.failed ? 'не дошло файлов: ' + x.failed : '', x.link ? 'ссылка' : '', x.status === 'seen' ? 'разобрано' : 'ждёт'].filter(Boolean).join(' · ');
    return `<div class="req-item"><div>${esc(x.title || x.text || x.link || 'Без описания')}</div>${x.title && x.text ? `<div class="m">${esc(x.text)}</div>` : ''}${x.answer ? `<div class="ans">${esc(x.answer)}</div>` : ''}<div class="req-meta"><span>${esc(meta)}</span>${limit ? '' : `<button type="button" class="btn sm" data-action="idea-del" data-id="${esc(x.id)}">Удалить</button>`}</div></div>`;
  }).join('');
  return `<div class="stack">${rows}</div>` + (limit && list.length > limit ? `<button type="button" class="link-btn" data-action="ideas" data-area="${area}">Все идеи (${list.length})</button>` : '');
}
function seekTo(v, t) {
  return new Promise(res => {
    let to = 0;
    const h = () => { clearTimeout(to); v.removeEventListener('seeked', h); res(); };
    to = setTimeout(h, 5000);
    v.addEventListener('seeked', h);
    try { v.currentTime = t; } catch (_) { h(); }
  });
}
function blankFrame(ctx, w, h) {
  try { const d = ctx.getImageData(0, 0, w, h).data; let s = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 499) { s += d[i] + d[i + 1] + d[i + 2]; n++; } return n > 0 && s / n < 8; } catch (_) { return false; }
}
// Кадры из видео прямо на телефоне: Claude всё равно смотрит видео по кадрам, а оригинал бывает на сотни мегабайт и с геометкой.
function videoFrames(file, max, onFrame) {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file), v = document.createElement('video'), out = [];
    let done = false, kill = 0;
    const finish = () => { if (done) return; done = true; clearTimeout(kill); try { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); } catch (_) {} URL.revokeObjectURL(url); resolve(out); };
    kill = setTimeout(finish, 150000);
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = 'auto';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v.style.cssText = 'position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
    v.addEventListener('error', finish);
    v.addEventListener('loadedmetadata', async () => {
      try {
        try { await v.play(); v.pause(); } catch (_) {}
        const d = v.duration, W = v.videoWidth, H = v.videoHeight;
        if (!isFinite(d) || d <= 0 || !W || !H) return finish();
        const n = Math.max(1, Math.min(max, Math.ceil(d / 2)));
        const sc = Math.min(1, 1080 / Math.max(W, H));
        const c = document.createElement('canvas'); c.width = Math.round(W * sc); c.height = Math.round(H * sc);
        const ctx = c.getContext('2d', { willReadFrequently: true });
        for (let i = 0; i < n && !done; i++) {
          setSync(`кадры из видео: ${i + 1} из ${n}…`);
          if (onFrame) onFrame(i, n);
          await seekTo(v, Math.min(d - 0.05, d / n * (i + 0.5)));
          ctx.drawImage(v, 0, 0, c.width, c.height);
          if (blankFrame(ctx, c.width, c.height)) continue;
          const u = c.toDataURL('image/jpeg', 0.75);
          out.push({ t: Math.round(d / n * (i + 0.5) * 10) / 10, b64: u.slice(u.indexOf(',') + 1) });
        }
      } catch (_) {}
      finish();
    }, { once: true });
    document.body.appendChild(v);
    v.src = url; v.load();
  });
}
const isVideo = f => /^video\//.test(f.type || '') || /\.(mov|mp4|m4v|3gp)$/i.test(f.name || '');
// документы (приказы, ГОСТы, PDF) — уходят как есть, без сжатия: правовая база и другие файлы для Claude
const DOC_RE = /\.(pdf|docx?|rtf|txt|odt|xlsx?)$/i, DOC_MAX = 40 * 1024 * 1024;
const isDoc = f => !isVideo(f) && !/^image\//.test(f.type || '') && (DOC_RE.test(f.name || '') || /^application\/pdf$/.test(f.type || ''));
// Видео целиком, но маленькое: перекодируем на телефоне в 480p без звука (MediaRecorder с холста), чтобы Claude вырезал
// из него плавный клип техники вместо анимации из кадров. Видео в это время играет в маленьком окошке (iOS не даёт
// крутить невидимое видео). Не вышло или видео длиннее 2 минут — null, остаются только кадры.
async function videoSmall(file, onProg) {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return null;
  const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const type = (MediaRecorder.isTypeSupported ? types.find(t => MediaRecorder.isTypeSupported(t)) : '') || '';
  return new Promise(resolve => {
    const url = URL.createObjectURL(file), v = document.createElement('video');
    let done = false, mr = null, raf = 0, wd = 0, last = -1, lastT = Date.now();
    const finish = res => { if (done) return; done = true; cancelAnimationFrame(raf); clearInterval(wd); try { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); } catch (_) {} URL.revokeObjectURL(url); resolve(res); };
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = 'auto';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v.className = 'vs-prev';
    v.addEventListener('error', () => finish(null));
    v.addEventListener('loadedmetadata', async () => {
      const d = v.duration;
      if (!isFinite(d) || d <= 0 || d > 120 || !v.videoWidth) return finish(null);
      const sc = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight));
      const W = Math.max(2, Math.round(v.videoWidth * sc / 2) * 2), H = Math.max(2, Math.round(v.videoHeight * sc / 2) * 2);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d'), chunks = [];
      try { mr = new MediaRecorder(c.captureStream(25), type ? { mimeType: type, videoBitsPerSecond: 700000 } : { videoBitsPerSecond: 700000 }); } catch (_) { return finish(null); }
      mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = () => { const mt = (mr.mimeType || type || 'video/webm').split(';')[0]; const blob = new Blob(chunks, { type: mt }); finish(blob.size > 20000 ? { blob, ext: /mp4/.test(mt) ? 'mp4' : 'webm' } : null); };
      const draw = () => { if (done) return; try { ctx.drawImage(v, 0, 0, W, H); } catch (_) {} if (onProg) onProg(Math.min(1, v.currentTime / d)); raf = requestAnimationFrame(draw); };
      v.addEventListener('ended', () => { try { mr.stop(); } catch (_) { finish(null); } }, { once: true });
      try { ctx.drawImage(v, 0, 0, W, H); mr.start(1000); await v.play(); draw(); }
      catch (_) { try { mr.stop(); } catch (__) {} return finish(null); }
      // видео встало (свернули журнал и т. п.) — бросаем, хватит кадров
      wd = setInterval(() => { if (v.currentTime !== last) { last = v.currentTime; lastT = Date.now(); } else if (Date.now() - lastT > 6000) { done = true; try { mr.onstop = null; mr.stop(); } catch (_) {} done = false; finish(null); } }, 1000);
    }, { once: true });
    document.body.appendChild(v);
    v.src = url; v.load();
  });
}
// Все файлы уходят одной фиксацией (Git Data API). failed — номера файлов, которые не получилось подготовить или отправить.
// opts.small — у видео ещё и маленькая копия целиком (для клипов упражнений), пути — в out.video.
async function uploadFiles(files, prefix, label, opts) {
  const out = { media: [], photos: [], frames: 0, failed: [], video: [], docs: [] };
  const batch = [], N = files.length, vids = files.filter(isVideo).length;
  PROG.start(vids ? (N > 1 ? `Отправляю ${N} ${plural(N, 'файл', 'файла', 'файлов')}` : 'Отправляю видео') : (N > 1 ? `Отправляю ${N} фото` : 'Отправляю фото'));
  for (let k = 0; k < files.length; k++) {
    const f = files[k];
    setSync(`готовлю файл ${k + 1} из ${files.length}…`);
    PROG.step('prep', k / N, isVideo(f) ? `видео ${N > 1 ? (k + 1) + ' из ' + N + ' ' : ''}— нарезаю кадры` : `фото ${k + 1} из ${N} — сжимаю`);
    try {
      if (isDoc(f)) {
        if (f.size > DOC_MAX) { toast(`«${f.name}» больше 40 МБ — не отправить`); out.failed.push(k + 1); continue; }
        const ext = ((f.name || '').match(DOC_RE) || ['', 'pdf'])[1].toLowerCase();
        batch.push({ path: `${prefix}_${k + 1}.${ext}`, b64: await fileToBase64(f), doc: true, name: f.name || ('документ.' + ext), k: k + 1 });
        continue;
      }
      if (isVideo(f)) {
        const fr = await videoFrames(f, 24, (i, n) => PROG.step('prep', (k + (i + 1) / n) / N, `видео ${N > 1 ? (k + 1) + ' из ' + N + ' ' : ''}— кадр ${i + 1} из ${n}`));
        if (!fr.length) { out.failed.push(k + 1); continue; }
        fr.forEach((x, i) => batch.push({ path: `${prefix}_${k + 1}_f${pad(i + 1)}.jpg`, b64: x.b64, photo: true }));
        out.frames += fr.length;
        if (opts && opts.small) {
          const sm = await videoSmall(f, q => PROG.step('prep', (k + 0.5 + q * 0.5) / N, `сжимаю видео${N > 1 ? ' ' + (k + 1) + ' из ' + N : ''}`));
          if (sm) batch.push({ path: `${prefix}_${k + 1}.${sm.ext}`, b64: await fileToBase64(sm.blob), video: true });
        }
      } else {
        batch.push({ path: `${prefix}_${k + 1}.jpg`, b64: await resizeImage(f), photo: true, k: k + 1 });
      }
    } catch (_) { out.failed.push(k + 1); }
  }
  if (!batch.length) { PROG.done(false, 'файлы не прочитались'); return out; }
  try {
    await GH.commitFiles(batch, `${label}: ${batch.length} ${plural(batch.length, 'файл', 'файла', 'файлов')}`, (i, n, bd, bt) => { setSync(`отправляю ${i} из ${n}…`); PROG.step('up', bd / bt, `отправляю ${i} из ${n}`); });
    batch.forEach(b => { if (b.video) { out.video.push(b.path); return; } out.media.push(b.path); if (b.photo) out.photos.push(b.path); if (b.doc) out.docs.push(b.name); });
  } catch (e) {
    console.warn(e);
    // запасной путь — по одному файлу через Contents API
    for (const b of batch) {
      try { await GH.putRaw(b.path, b.b64, `${label}: ${b.path.split('/').pop()}`); if (b.video) out.video.push(b.path); else { out.media.push(b.path); if (b.photo) out.photos.push(b.path); if (b.doc) out.docs.push(b.name); } }
      catch (e2) { setSync(errText(e2), true); if (b.k && !out.failed.includes(b.k)) out.failed.push(b.k); }
    }
  }
  PROG.done(!out.failed.length && out.media.length === batch.length);
  setSync(syncLabel());
  return out;
}
function uploadReport(up, total) {
  const bits = [];
  if (up.frames) bits.push(`из видео — ${up.frames} ${plural(up.frames, 'кадр', 'кадра', 'кадров')}`);
  if (up.failed.length) bits.push(`не загрузилось: ${up.failed.length === total ? 'ни одного файла' : '№ ' + up.failed.join(', ')}`);
  return bits.join(' · ');
}
async function ideaSave(btn, area) {
  const text = ($('#id-text').value || '').trim(), link = ($('#id-link').value || '').trim();
  const files = Array.from(($('#id-files') && $('#id-files').files) || []);
  if (!text && !link && !files.length) { toast('Добавь описание, ссылку или файл'); return; }
  busy(btn, true);
  const id = 'i' + rid().slice(0, 10);
  const up = files.length ? await uploadFiles(files, `inbox/ideas/${id}`, 'Идея') : { media: [], photos: [], frames: 0, failed: [] };
  if (files.length && !up.media.length) {
    busy(btn, false);
    toast('Файлы не загрузились — идея не сохранена. Проверь связь и нажми ещё раз; видео дольше пары минут лучше обрезать.');
    return;
  }
  const rec = { id, area, date: today(), ts: Date.now(), status: 'new' };
  if (text) rec.text = text; if (link) rec.link = link; if (up.media.length) rec.media = up.media;
  if (up.frames) rec.frames = up.frames;
  if (up.failed.length) rec.failed = up.failed.length;
  const ok = await writeIdeas(list => { list.push(rec); }, `Идея (${IDEA_AREA[area]}): ${(text || link || 'файлы').slice(0, 50)}`);
  busy(btn, false);
  const rep = uploadReport(up, files.length);
  if (ok) { toast('Идея сохранена' + (rep ? ' · ' + rep : '') + '. Посмотрю, когда позовёшь.'); openRequests(area); }
}

/* ---------- sheet + toast ---------- */
/* Слои шторок: новая шторка поверх открытой кладётся в стек (NAV.stack), «×» / свайп / тап мимо — шаг назад,
   красный «×» — закрыть все. Экран узнаём по типу S.cur и заголовку: перерисовка того же экрана слой не добавляет,
   возврат к экрану, который уже есть в стеке, — снимает слои над ним. Известные экраны при возврате строятся заново
   (NAV_REOPEN), остальные — из снимка; снимок, сделанный до записи данных, устарел — такой слой пропускаем. */
const NAV = { stack: [], key: '', cur: null, ver: 0, noPush: false, top: null };
/* ---------- «Назад» телефона (Android, жест, браузер): шаг назад в шторке → закрыть шторку → на «План» → выход.
   Без этого Android по «Назад» сразу закрывал журнал. Открытая шторка и вкладка кроме «Плана» держат по записи в history. */
const HIST = { mute: 0, closing: false, tabPop: false };
function histPush(kind) { try { history.pushState({ bj: kind }, ''); } catch (_) {} }
window.addEventListener('popstate', () => {
  if (HIST.mute) { HIST.mute--; return; }
  const sh = document.getElementById('sheet');
  if (sh && !sh.hidden) {
    if (NAV.stack.length) { navBack(); if (!sh.hidden) histPush('sheet'); }
    else { HIST.closing = true; try { closeSheet(); } finally { HIST.closing = false; } }
    return;
  }
  if (S.tab && S.tab !== 'plan') { HIST.tabPop = true; try { setTab('plan'); } finally { HIST.tabPop = false; } }
});
const NAV_REOPEN = {
  ex: c => openExercise(c.exId),
  cx: c => openComplex(c.cxId),
  sport: c => openSport(c.id, true),
  recipe: c => c.r && openRecipe(c.r.id),
  req: () => openRequests('', true),
  // после записи (NAV.ver сменился) старый снимок экрана устарел — открываем экран заново со свежими данными,
  // а не пропускаем его: раньше «←» после любой правки перескакивал через экран или закрывал шторку целиком
  cards: () => openCards(),
  acct: c => c.a && c.a.id && openAccount(c.a.id),
  goal: c => c.g && openGoal(c.g.id),
  exp: c => c.x && openExpense(c.x.id),
  lesson: c => c.l && !c.ph && openLesson(c.l.id),
  event: c => c.ev && c.ev.id && openEvent(c.ev.id),
  weight: c => openWeight(c.d),
  sleep: c => openSleep(c.d),
  dates: () => openDates(),
  shop: c => openShop(c.days),
  fc: () => openForecast(),
  limits: () => openLimits(),
  rec: () => openRecurring(),
  budget: () => openBudget(),
  quarter: () => openQuarter(),
  pf: c => openPortfolio(c.tab),
  note: c => openNote(c.path),
  meal: c => openMealPick(c.meal),
  ftg: () => openFoodTargets(),
  books: () => openBooks(),
  book: c => openBook(c.id),
  page: c => openPage(c.id),
  razbor: () => openRazborSheet(),
  'duty-pack': c => openDutyPack(c.d)
};
const NAV_ALWAYS = new Set(['ex', 'cx', 'sport', 'recipe', 'req']);
function sheetKey(html) {
  const m = /<h2 class="sh-title[^"]*">([\s\S]*?)<\/h2>/.exec(html || '');
  return ((S.cur && S.cur.type) || '') + '|' + (m ? m[1].replace(/<[^>]*>/g, '').trim() : '');
}
function navSnap(panel) {
  const body = $('#sheet-body');
  const vals = Array.from(body.querySelectorAll('input,textarea,select')).map(el => el.type === 'file' ? null : el.type === 'checkbox' || el.type === 'radio' ? el.checked : el.value);
  return { key: NAV.key, cur: NAV.cur, html: body.innerHTML, vals, top: panel.scrollTop, chat: panel.classList.contains('chat-mode'), exBack: S.exBack, ver: NAV.ver, menu: /\|Меню$/.test(NAV.key) };
}
function navUi() {
  const sh = $('#sheet'); if (!sh) return;
  const n = NAV.stack.length;
  if (n) sh.dataset.depth = String(Math.min(n, 2)); else delete sh.dataset.depth;
  const xa = sh.querySelector('.sheet-xall'); if (xa) xa.hidden = !n;
  const bx = sh.querySelector('.sheet-x'); if (bx) { bx.textContent = n ? '←' : '×'; bx.setAttribute('aria-label', n ? 'Назад' : 'Закрыть'); }
}
function openSheet(html, keepScroll, mode) {
  const sh = $('#sheet');
  const panel = sh.querySelector('.sheet-panel');
  const top = panel.scrollTop;
  const wasHidden = sh.hidden, key = sheetKey(html), restoring = NAV.noPush;
  const isDrawer = mode === 'drawer';
  clearTimeout(S.sheetCloseT);
  sh.classList.remove('is-closing');
  panel.classList.remove('closing');
  NAV.noPush = false;
  if (wasHidden) { NAV.stack = []; histPush('sheet'); }
  else if (key !== NAV.key) {
    const at = NAV.stack.findIndex(e => e.key === key);
    if (at >= 0) NAV.stack.length = at;
    else if (!restoring) { NAV.stack.push(navSnap(panel)); if (NAV.stack.length > 8) NAV.stack.shift(); }
  }
  sh.classList.toggle('is-drawer', isDrawer);
  panel.classList.toggle('drawer-mode', isDrawer);
  panel.classList.toggle('chat-mode', mode === 'chat');
  $('#sheet-body').innerHTML = html;
  sh.hidden = false;
  document.body.classList.add('locked', 'sheet-depth');
  panel.scrollTop = restoring && NAV.top != null ? NAV.top : keepScroll && !wasHidden ? top : 0;
  NAV.top = null;
  if (wasHidden && panel.style) {
    panel.style.transform = ''; panel.style.opacity = ''; panel.style.transition = '';
    panel.classList.remove('drag', 'snap');
  }
  if (wasHidden) setTimeout(() => { if (panel.contains(document.activeElement) && document.activeElement !== panel) return; try { panel.focus({ preventScroll: true }); } catch (_) { panel.focus(); } }, 20);
  NAV.key = key; NAV.cur = S.cur;
  Promise.resolve().then(() => { if (NAV.key === key) NAV.cur = S.cur; });
  navUi();
  vvFit();
}
// уходим с текущего экрана шторки (не закрывая её)
function sheetLeave() {
  clearTimeout(chatPollT); chatPollT = 0;
  if (REC.mr) recStop(false);
  if (CXCFG.key) cxCfgFlush();
}
function navBack() {
  const sh = $('#sheet'), panel = sh.querySelector('.sheet-panel');
  let e = null;
  while (NAV.stack.length) {
    const x = NAV.stack.pop();
    const c = x.cur, re = c && NAV_REOPEN[c.type] && x.key.startsWith(c.type + '|');
    if (re || x.menu || x.ver === NAV.ver) { e = x; break; }
  }
  if (!e) { closeSheet(); return; }
  if (S.cur && S.cur.type === 'sport') { try { saveDraftNow(); } catch (_) {} }
  sheetLeave();
  if (panel && panel.style) { panel.style.transform = ''; panel.classList.remove('drag', 'snap'); }
  S.cur = e.cur; S.exBack = e.exBack;
  NAV.noPush = true; NAV.top = e.top;
  const c = e.cur;
  // ex/cx/sport/recipe/req открываем заново всегда; остальные — только если снимок устарел (после записи), иначе — снимок с введёнными полями
  if (c && NAV_REOPEN[c.type] && e.key.startsWith(c.type + '|') && (NAV_ALWAYS.has(c.type) || e.ver !== NAV.ver)) { NAV_REOPEN[c.type](c); return; }
  if (e.menu) { openMenu(); return; }
  openSheet(e.html, false, e.chat ? 'chat' : '');
  const els = $('#sheet-body').querySelectorAll('input,textarea,select');
  els.forEach((el, k) => { const v = e.vals[k]; if (v == null) return; if (el.type === 'checkbox' || el.type === 'radio') el.checked = v; else el.value = v; });
  panel.scrollTop = e.top;
  try { hydrateImages($('#sheet-body')); } catch (_) {}
}
// Сохранили на вложенном экране — вернуться на предыдущий (он откроется со свежими данными), а не закрывать всю шторку
function sheetDone() { if (NAV.stack.length) navBack(); else closeSheet(); }
function closeSheet(immediate) {
  const sh = $('#sheet'), p = document.querySelector('.sheet-panel');
  const wasSport = S.cur && S.cur.type === 'sport';
  if (wasSport) { try { saveDraftNow(false); } catch (_) {} }
  if (!HIST.closing && !sh.hidden && history.state && history.state.bj === 'sheet') { HIST.mute++; try { history.back(); } catch (_) { HIST.mute--; } }
  sheetLeave();
  NAV.stack = []; NAV.key = ''; NAV.cur = null; NAV.noPush = false; NAV.top = null; navUi();
  S.cur = null;
  document.body.classList.remove('locked', 'sheet-depth');
  const finish = () => {
    sh.hidden = true; sh.classList.remove('is-drawer', 'is-closing');
    if (p && p.style) { p.style.transform = ''; p.style.opacity = ''; p.style.transition = ''; p.classList.remove('drag', 'snap', 'chat-mode', 'drawer-mode', 'closing'); }
    vvFit();
    if (wasSport && S.tab === 'plan' && S.dirty.has('plan')) { S.dirty.delete('plan'); refreshPlanStage(); }
  };
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!immediate && !sh.hidden && p && !reduced && !p.classList.contains('snap')) {
    sh.classList.add('is-closing');
    p.classList.add('closing');
    clearTimeout(S.sheetCloseT);
    S.sheetCloseT = setTimeout(finish, 240);
  } else {
    finish();
  }
}
// чат: шторка подстраивается под экранную клавиатуру (iOS сдвигает только видимую область)
function vvFit() {
  const sh = $('#sheet'), vv = window.visualViewport; if (!sh) return;
  const on = vv && !sh.hidden && !!document.querySelector('.sheet-panel.chat-mode');
  sh.style.top = on ? vv.offsetTop + 'px' : '';
  sh.style.height = on ? vv.height + 'px' : '';
  sh.style.bottom = on ? 'auto' : '';
}
if (window.visualViewport) { window.visualViewport.addEventListener('resize', vvFit); window.visualViewport.addEventListener('scroll', vvFit); }
(function sheetSwipe() {
  const panel = document.querySelector('.sheet-panel');
  if (!panel || !panel.addEventListener) return;
  let y0 = 0, x0 = 0, dy = 0, dx = 0, mode = null, fromTop = false;
  panel.addEventListener('touchstart', e => {
    const t = e.touches[0]; y0 = t.clientY; x0 = t.clientX; dy = 0; dx = 0; mode = null;
    fromTop = !!(e.target.closest && e.target.closest('#sheet-top'));
    if (e.target.closest && e.target.closest('input,textarea,select,.rc-photos,.md pre,.md table')) mode = 'skip';
  }, { passive: true });
  panel.addEventListener('touchmove', e => {
    if (mode === 'skip' || mode === 'scroll') return;
    const t = e.touches[0], ddy = t.clientY - y0, ddx = t.clientX - x0;
    if (DRAG.lift) { mode = 'skip'; return; }
    if (DRAG.st && Math.abs(ddy) < 10 && Math.abs(ddx) < 10) return;
    const isDrawer = panel.classList.contains('drawer-mode');
    if (!mode) {
      if (Math.abs(ddy) < 6 && Math.abs(ddx) < 6) return;
      if (isDrawer && ddx > 0 && Math.abs(ddx) > Math.abs(ddy) * 1.2) { mode = 'drawer-drag'; panel.classList.add('drag'); panel.classList.remove('snap'); }
      else if (!isDrawer && ddy > 0 && Math.abs(ddy) > Math.abs(ddx) && (fromTop || (panel.scrollTop <= 0 && !panel.classList.contains('chat-mode')))) { mode = 'drag'; panel.classList.add('drag'); panel.classList.remove('snap'); }
      else { mode = 'scroll'; return; }
    }
    if (mode === 'drawer-drag') {
      dx = Math.max(0, ddx);
      panel.style.transform = `translateX(${dx}px)`;
      e.preventDefault();
      return;
    }
    dy = Math.max(0, ddy);
    panel.style.transform = `translateY(${dy}px)`;
    e.preventDefault();
  }, { passive: false });
  const end = () => {
    const sh = $('#sheet');
    if (mode === 'drawer-drag') {
      panel.classList.remove('drag'); panel.classList.add('snap');
      if (dx > 85) {
        if (sh) sh.classList.add('is-closing');
        panel.style.transform = 'translateX(106%)'; panel.style.opacity = '0';
        setTimeout(() => NAV.stack.length ? navBack() : closeSheet(true), 230);
      } else panel.style.transform = '';
      mode = null; return;
    }
    if (mode !== 'drag') { mode = null; return; }
    panel.classList.remove('drag'); panel.classList.add('snap');
    if (dy > 110) {
      if (sh) sh.classList.add('is-closing');
      panel.style.transform = 'translateY(100%)'; panel.style.opacity = '0';
      setTimeout(() => NAV.stack.length ? navBack() : closeSheet(true), 230);
    } else panel.style.transform = '';
    mode = null;
  };
  panel.addEventListener('touchend', end);
  panel.addEventListener('touchcancel', end);
})();
let toastT, toastHideT;
function toast(msg) {
  const el = $('#toast'); if (!el) return;
  clearTimeout(toastT); clearTimeout(toastHideT);
  el.classList.remove('out');
  el.textContent = msg; el.hidden = false;
  toastT = setTimeout(() => {
    el.classList.add('out');
    toastHideT = setTimeout(() => { el.hidden = true; el.classList.remove('out'); }, 220);
  }, String(msg).length > 70 ? 6200 : 3200);
}
function busy(btn, on) { if (btn) btn.disabled = on; }

/* ---------- study actions ---------- */
function lessonInfo(doc) {
  if (!doc) return '<p class="note">Вопросов пока нет.</p>';
  let h = '';
  if (doc.outcome) h += `<div class="outcome"><b>Чему научишься</b>${esc(doc.outcome)}</div>`;
  if (Array.isArray(doc.goals) && doc.goals.length) h += `<ul class="goals">${doc.goals.map(g => `<li>${esc(g)}</li>`).join('')}</ul>`;
  else h += '<p class="note">Вопросов пока нет.</p>';
  if (doc.practice) h += `<div class="outcome"><b>Практика · 10–15 мин в конце</b>${esc(doc.practice)}</div>`;
  return h;
}
function openStudy(d, key, part) {
  const pick = st => st.entries.find(x => x.date === d && x.L.key === key && x.part === part);
  let e = pick(S.studyCache || buildStudy());
  if (!e) e = pick(buildStudy(null, d));
  if (!e) return;
  S.cur = { type: 'study', e };
  const L = e.L, multi = e.total > 1;
  const doneLabel = (L.need == null || e.last) ? 'Сделал урок' : 'Сделал часть ' + e.part;
  openSheet(`<div class="sh-eyebrow"><span class="tag study">Учёба</span></div>
    <h2 class="sh-title">${esc(lessonTitle(L))}</h2>
    <p class="sh-meta">${esc(cap1(longDate(d)))} · ${esc(slotLabel(d, { cap: e.cap, extra: e.extra }))}${multi ? ` · часть ${e.part} из ${e.total}` : ''}</p>
    ${lessonInfo(L.doc)}
    ${multi ? `` : ''}
    <div class="sh-acts">
      <button type="button" class="btn study block" data-action="study-done">${doneLabel}</button>
      ${d === today() ? `<div class="two"><button type="button" class="btn" data-action="focus-start" data-n="${esc(L.n)}">Фокус</button>${!timerState() ? `<button type="button" class="btn" data-action="timer-start" data-n="${esc(L.n)}">▶ Засечь время</button>` : ''}</div>` : ''}
      ${L.placeholder ? `<button type="button" class="btn block" data-action="lesson-ph" data-n="${L.n}">Задать тему</button>` : `<button type="button" class="btn block" data-action="lesson" data-id="${esc(L.key)}">Изменить урок</button>`}
    </div>
    <details class="more-box"><summary>Не получится в этот день</summary>
      <label class="fld" for="st-reason" style="margin-top:0">Причина (я потом посмотрю)</label><textarea id="st-reason" rows="2" placeholder="Например: наряд, устал после смены"></textarea>
      <div class="sh-acts"><button type="button" class="btn block" data-action="study-block" data-date="${d}">Снять окно — урок уйдёт дальше</button></div>
    </details>`);
}
function reasonVal(id) { const el = document.getElementById(id); return el ? (el.value || '').trim() : ''; }
function openAddStudy(d) {
  const t = today(), pend = pendingSorted().slice(0, 6), c = (S.config || {}).study ? studyCap(d) : { cap: 0 };
  S.cur = { type: 'add-study', d };
  let h = `<h2 class="sh-title">Учёба · ${esc(longDate(d))}</h2>`;
  if (d <= t) {
    h += `<p class="sh-meta">Отметь, какой урок был в этот день.</p><div class="stack" style="margin-top:10px">${pend.map(l => `<button type="button" class="row slim" data-action="study-on" data-id="${esc(l.id)}" data-date="${d}"><span class="ln">${esc(l.n)}</span><span class="rb"><span class="t">${esc(l.title || 'Тема не задана')}</span></span><span class="s">✓</span></button>`).join('') || '<p class="note">Очередь пуста.</p>'}</div>`;
  }
  if (d >= t) {
    if (c.blocked) h += `<div class="sh-acts"><button type="button" class="btn study block" data-action="unblock" data-date="${d}">Вернуть окно (${dur(c.base)})</button></div>`;
    else if (c.cap > 0) h += `<p class="note">В этот день уже есть окно для учёбы (${esc(slotLabel(d, c))}). Урок стоит в плане.</p>`;
    else h += `<div class="sh-acts two"><button type="button" class="btn study" data-action="day-extra" data-date="${d}" data-min="60">+ окно 1 ч</button><button type="button" class="btn study" data-action="day-extra" data-date="${d}" data-min="90">+ окно 1,5 ч</button></div>`;
  }
  openSheet(h);
}
function openAddSport(d) {
  const ses = ((S.config || {}).sport || {}).sessions || {};
  S.cur = { type: 'add-sport', d };
  openSheet(`<h2 class="sh-title">Тренировка · ${esc(longDate(d))}</h2>
    
    <div class="sess-list" style="margin-top:12px">${Object.keys(ses).map(k => `<button type="button" class="btn block" data-action="add-sport-key" data-key="${esc(k)}" data-date="${d}">${esc(ses[k].title)}${ses[k].sub ? ` <span class="btn-sub">· ${esc(ses[k].sub)}</span>` : ''}</button>`).join('')}</div>
    <label class="fld" for="as-custom">Или своя — каждое упражнение с новой строки</label><textarea id="as-custom" rows="3" placeholder="Бег 5 км&#10;Подтягивания&#10;Планка"></textarea>
    <div class="sh-acts"><button type="button" class="btn sport block" data-action="add-sport-custom" data-date="${d}">Добавить свою</button></div>`);
}
async function addSport(d, key, custom) {
  const id = d + '_x' + rid().slice(0, 6);
  const ok = await writePlan(p => {
    p.sportExtra.push({ id, date: d, key: custom ? 'custom' : key });
    if (custom) setMove(p, id, { custom });
  }, `Спорт: добавлена тренировка ${d}`);
  if (ok) { toast('Тренировка добавлена'); openSport(id); }
}
async function studyOn(id, d) {
  const l = S.lessons.find(x => x.id === id); if (!l) return;
  let ok = await writeLessons(list => { const x = list.find(y => y.id === id); if (x) x.done = d; }, `Учёба: урок ${l.n} пройден ${d}`);
  if (ok && S.studyDays[d] && S.studyDays[d].blocked) ok = await writePlan(p => { delete p.studyDays[d]; }, `Учёба: окно ${d} восстановлено — урок был`);
  if (ok) { sheetDone(); toast(`Урок ${l.n} отмечен на ${short(d)} · +${XP.lesson} XP` + (d === today() && notesRepoSep() ? '. Не забудь заметки: GitHub Desktop → Commit → Push' : '')); if (d === today()) checkNotesPushed(); if (!S.skipActual) openActual(l.n, d, l.need || 60); else openFeel(l.n); S.skipActual = false; }
}
function createUpToIn(list, n, extra) {
  const nums = list.map(l => Number(l.n) || 0);
  const start = Math.max(10, ...nums) + 1;
  const base = Math.max(0, ...list.map(ord)) + 1;
  for (let k = start; k < n; k++) list.push({ id: 'l' + k, n: k, title: '', order: base + (k - start) });
  const existing = list.find(l => Number(l.n) === n);
  if (existing) Object.assign(existing, extra);
  else list.push(Object.assign({ id: 'l' + n, n, title: '', order: base + Math.max(0, n - start) }, extra));
}
async function studyDone(e, when) {
  const L = e.L;
  let ok;
  if (L.placeholder) ok = await writeLessons(list => createUpToIn(list, L.n, { done: when }), `Учёба: урок ${L.n} пройден ${when}`);
  else if (L.need != null && !e.last) ok = await writeLessons(list => { const x = list.find(l => l.id === L.key); if (x) { x.progress = (Number(x.progress) || 0) + e.cap; x.progressDates = (x.progressDates || []).concat([when]); } }, `Учёба: часть урока ${L.n} ${when}`);
  else ok = await writeLessons(list => { const x = list.find(l => l.id === L.key); if (x) x.done = when; }, `Учёба: урок ${L.n} пройден ${when}`);
  if (ok) { sheetDone(); toast((L.need != null && !e.last ? `Часть урока ${L.n} отмечена · +${XP.part} XP` : `Урок ${L.n} пройден · +${Number(L.need) >= 90 ? XP.lesson90 : XP.lesson} XP`) + (when === today() && notesRepoSep() ? '. Не забудь заметки: GitHub Desktop → Commit → Push' : '')); if (when === today()) checkNotesPushed(); if (L.need == null || e.last) { if (!S.skipActual) openActual(L.n, when, L.need || e.cap); else openFeel(L.n); } S.skipActual = false; }
}
async function blockFlow(d, reason) {
  const before = buildStudy();
  const after = buildStudy(Object.assign({}, S.studyDays, { [d]: { blocked: true } }));
  const byKey = {};
  before.entries.forEach(e => { byKey[e.L.key] = e.L; });
  const changes = Object.keys(before.first).filter(k => after.first[k] && after.first[k] !== before.first[k]).map(k => ({ L: byKey[k], from: before.first[k], to: after.first[k] })).sort((a, b) => a.from < b.from ? -1 : 1);
  const ok = await writePlan(p => { p.studyDays[d] = reason ? { blocked: true, reason } : { blocked: true }; }, `Учёба: окно ${d} снято${reason ? ' — ' + reason.slice(0, 40) : ''}`);
  if (!ok) return;
  changes.forEach(c => { if (!S.shift[c.L.key]) S.shift[c.L.key] = c.from; });
  render();
  openSheet(`<h2 class="sh-title">Окно на ${short(d)} снято</h2>
    ${changes.length ? `<p class="sh-meta">Уроки сдвинулись:</p><ul class="shift-list">${changes.slice(0, 6).map(c => `<li><b>Урок ${esc(c.L.n)}</b><span class="mono">${short(c.from)} → ${short(c.to)}</span></li>`).join('')}</ul>${changes.length > 6 ? `<p class="note">и ещё ${changes.length - 6}</p>` : ''}` : '<p class="sh-meta">В ближайшие три недели план не изменился.</p>'}
    <div class="sh-acts"><button type="button" class="btn primary block" data-action="close">Готово</button><button type="button" class="btn block" data-action="unblock" data-date="${d}">Отменить</button></div>`);
}
function openDay(d) {
  const t = today();
  const study = buildStudy(null, d);
  const sport = buildSport(addDays(d, -14), addDays(d, 14));
  const rows = scheduleRows(d);
  eventsOn(d).forEach(e => rows.push(rowEvent(e)));
  if (d >= t) for (const e of (study.byDate[d] || [])) rows.push(e.blocked ? rowBlocked(e) : rowStudy(e));
  else S.lessons.filter(l => l.done === d || (l.progressDates || []).includes(d)).forEach(l => rows.push(`<div class="row slim is-done"><span class="tag study">Учёба</span><span class="rb"><span class="t">Урок ${esc(l.n)}${l.title ? ' · ' + esc(l.title) : ''}</span><span class="m">${l.done === d ? 'пройден' : 'часть урока'}</span></span><span class="s">✓</span></div>`));
  for (const i of sport) if (i.eff === d) rows.push(rowSport(i));
  for (const i of sport) if (i.orig === d && i.eff !== d) rows.push(rowGhost(i));
  if (restDay(d) && !rows.some(r => /data-action="(study|sport)"/.test(r))) rows.unshift(`<div class="row slim rest-day"><span class="tag rest">Отдых</span><span class="rb"><span class="t">Чистый день</span><span class="m">без учёбы и спорта — обнулиться</span></span></div>`);
  S.sportList = Array.from(new Map(S.sportList.concat(sport).map(i => [i.id, i])).values());
  let studyBox = '';
  if ((S.config || {}).study) {
    const c = studyCap(d), blk = S.studyDays[d] || {};
    if (c.blocked) studyBox = `<div class="callout">Учёба в этот день снята${blk.reason ? ': ' + esc(blk.reason) : ''}.</div><div class="sh-acts">${d <= t ? `<button type="button" class="btn study block" data-action="add-study" data-date="${d}">Урок всё-таки был</button>` : ''}<button type="button" class="btn block" data-action="unblock" data-date="${d}">Вернуть окно (${dur(c.base)})</button></div>`;
    else if (d >= t && c.extra) studyBox = `<div class="sh-acts"><button type="button" class="btn block" data-action="day-unextra" data-date="${d}">Убрать доп. окно для учёбы</button></div>`;
    else if (d >= t && c.cap > 0) studyBox = `<details class="more-box"><summary>Не получится учиться</summary><label class="fld" for="dy-reason" style="margin-top:0">Причина (я потом посмотрю)</label><textarea id="dy-reason" rows="2" placeholder="Например: наряд"></textarea><div class="sh-acts"><button type="button" class="btn block" data-action="study-block" data-date="${d}">Снять окно — урок уйдёт дальше</button></div></details>`;
  }
  const sl = (S.sleep.days || {})[d], slm = sleepMin(sl);
  openSheet(`<h2 class="sh-title">${esc(cap1(longDate(d)))}</h2>
    ${slm ? `<p class="sh-meta">Сон: ${esc(sl.bed)} → ${esc(sl.wake)} · ${hm(slm)}</p>` : ''}
    ${rows.length ? `<div class="stack" style="margin-top:12px">${rows.join('')}</div>` : '<p class="sh-meta">Ничего не запланировано.</p>'}
    <div class="sh-acts"><div class="two"><button type="button" class="btn study" data-action="add-study" data-date="${d}">+ Учёба</button><button type="button" class="btn sport" data-action="add-sport" data-date="${d}">+ Спорт</button></div>
    <div class="two"><button type="button" class="btn" data-action="ev-new" data-date="${d}">+ Событие</button><button type="button" class="btn" data-action="sleep" data-date="${d}">${slm ? 'Сон' : '+ Сон'}</button></div>
    <div class="two"><button type="button" class="btn" data-action="${dutyOn(d) ? 'duty-off' : 'duty-on'}" data-date="${d}">${dutyOn(d) ? 'Снять наряд' : 'Наряд'}</button><button type="button" class="btn" data-action="abs-new" data-date="${d}">Отпуск / болею</button></div>
    ${(dutyOn(d) || dutyPrep(d)) ? `<button type="button" class="btn block" data-action="duty-pack" data-date="${dutyOn(d) ? d : dutyPrep(d)}">Список вещей в наряд</button>` : ''}
    <button type="button" class="btn block" data-action="weight" data-date="${d}">Вес тела${weights()[d] != null ? ' · ' + String(weights()[d]).replace('.', ',') + ' кг' : ''}</button></div>
    ${studyBox}`);
}

/* ---------- lesson edit ---------- */
function needSeg(need) {
  const opts = [['', 'Одно окно'], ['60', '1 ч'], ['90', '1,5 ч']];
  const cur = need == null ? '' : String(need);
  return `<div class="seg" role="group" aria-label="Длина урока">${opts.map(([v, l]) => `<button type="button" data-action="le-need" data-need="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;
}
function openLesson(id) {
  const l = S.lessons.find(x => x.id === id);
  if (!l) return;
  S.cur = { type: 'lesson', l, need: l.need ? Number(l.need) : null, ph: false };
  const pend = !l.done;
  openSheet(`<h2 class="sh-title">Урок ${esc(l.n)}${l.title ? ' · ' + esc(l.title) : ''}</h2>${l.done ? `<p class="sh-meta">Пройден ${short(l.done)}</p>` : ''}
    ${lessonInfo(l)}
    <label class="fld" for="le-title">Тема</label><input id="le-title" value="${esc(l.title || '')}" placeholder="Например: Docker — сети">
    ${pend ? `<span class="fld">Длина урока</span>${needSeg(S.cur.need)}` : ''}
    <div class="sh-acts">
      <button type="button" class="btn study block" data-action="le-save">Сохранить</button>
      ${pend ? '<div class="two"><button type="button" class="btn" data-action="le-up">Раньше</button><button type="button" class="btn" data-action="le-down">Позже</button></div>' : '<button type="button" class="btn block" data-action="le-undone">Вернуть в очередь</button>'}
      <button type="button" class="btn danger block" data-action="le-del">Удалить урок</button>
    </div>`);
}
function openLessonPh(n) {
  S.cur = { type: 'lesson', l: null, n, need: null, ph: true };
  openSheet(`<h2 class="sh-title">Урок ${n}</h2>
    <label class="fld" for="le-title">Тема</label><input id="le-title" placeholder="Например: Docker — сети">
    <span class="fld">Длина урока</span>${needSeg(null)}
    <div class="sh-acts"><button type="button" class="btn study block" data-action="le-save">Сохранить</button></div>`);
}
async function lessonSave() {
  const c = S.cur; if (!c || c.type !== 'lesson') return;
  const title = ($('#le-title').value || '').trim();
  let ok;
  if (c.ph) ok = await writeLessons(list => { const extra = { title }; if (c.need) extra.need = c.need; createUpToIn(list, c.n, extra); }, `Учёба: тема урока ${c.n}`);
  else ok = await writeLessons(list => { const x = list.find(l => l.id === c.l.id); if (!x) return; x.title = title; if (!x.done) { if (c.need) x.need = c.need; else delete x.need; } }, `Учёба: урок ${c.l.n} изменён`);
  if (ok) { sheetDone(); toast('Сохранено'); }
}
async function lessonMove(dir) {
  const l = S.cur && S.cur.l; if (!l) return;
  const p = pendingSorted();
  const k = p.findIndex(x => x.id === l.id), j = k + dir;
  if (k < 0 || j < 0 || j >= p.length) { toast(dir < 0 ? 'Урок уже первый' : 'Урок уже последний'); return; }
  const aId = p[k].id, bId = p[j].id;
  const ok = await writeLessons(list => {
    const a = list.find(x => x.id === aId), b = list.find(x => x.id === bId);
    if (!a || !b) return;
    let oa = ord(a), ob = ord(b);
    if (oa === ob) ob = oa + dir;
    a.order = ob; b.order = oa;
  }, `Учёба: порядок уроков ${p[k].n} и ${p[j].n}`);
  if (ok) { sheetDone(); toast('Порядок изменён'); }
}

/* ---------- sport ---------- */
async function openSport(id, keepScroll) {
  const i = findInst(id); if (!i) return;
  if (S.inlineSport && S.inlineSport.id === id) { try { saveDraftNow(false); } catch (_) {} }
  await ensureWorkouts([monthKey(i.eff), monthShift(monthKey(i.eff), -1)]);
  const ses = sessionFor(i);
  const auto = i.state ? null : planMove(i);
  S.cur = { type: 'sport', id, auto, ses, rows: {}, times: {} };
  const t = today();
  const sessions = ((S.config || {}).sport || {}).sessions || {};
  let status = '';
  const why = i.ov && i.ov.reason ? `<br><span class="m">Причина: ${esc(i.ov.reason)}</span>` : '';
  if (i.state === 'done') status = '<div class="callout ok">Отмечено: сделано.</div>';
  else if (i.state === 'other') status = `<div class="callout ok">Отмечено: сделал другое${i.note ? ' — ' + esc(i.note) : ''}.${why}</div>`;
  else if (i.state === 'skipped') status = `<div class="callout">Тренировка пропущена.${why}</div>`;
  else if (i.ov && i.ov.reason && i.eff !== i.orig) status = `<div class="callout">Перенесена с ${short(i.orig)}.${why}</div>`;
  let main;
  if (i.state === 'skipped') main = `<div class="sh-acts"><button type="button" class="btn sport block" data-action="sp-restore" data-id="${esc(i.id)}">Всё-таки была — отметить сделанной</button><button type="button" class="btn block" data-action="sp-clear" data-id="${esc(i.id)}">Вернуть в план</button></div>`;
  else if (i.state) main = `<div class="sh-acts"><button type="button" class="btn sport block" data-action="sp-save-log" data-id="${esc(i.id)}">Сохранить подходы</button><button type="button" class="btn block" data-action="sp-clear" data-id="${esc(i.id)}">Снять отметку</button></div>`;
  else main = `<div class="sh-acts"><button type="button" class="btn sport block" data-action="sp-done" data-id="${esc(i.id)}">Сделал</button><button type="button" class="btn block" data-action="sp-save-log" data-id="${esc(i.id)}">Сохранить подходы, отмечу позже</button></div>`;
  let moveBox = '';
  if (!i.state) {
    let mv;
    if (auto) {
      let sub = '';
      if (auto.bump) sub = auto.bumpTo ? `<span class="btn-sub">${esc(auto.bump.title)} ${short(auto.bump.eff)} уйдёт на ${short(auto.bumpTo)}</span>` : `<span class="btn-sub">${esc(auto.bump.title)} ${short(auto.bump.eff)} выпадет: на неделе нет свободного дня</span>`;
      mv = `<button type="button" class="btn block stacked" data-action="sp-move-auto" data-id="${esc(i.id)}"><span>Перенести на ${short(auto.date)}</span>${sub}</button>`;
    } else mv = '<p class="note">До конца недели свободного дня нет. Такое кардио лучше пропустить.</p>';
    moveBox = `<details class="more-box"><summary>Перенести или пропустить</summary><div class="sh-acts" style="margin-top:0">
      <div><label class="fld" for="sp-reason" style="margin-top:0">Причина (я потом посмотрю и оценю)</label><textarea id="sp-reason" rows="2" placeholder="Например: наряд, зачёт, болит плечо">${esc((i.ov && i.ov.reason) || '')}</textarea></div>
      ${mv}
      <div class="date-move"><label class="fld" for="sp-date">На другую дату</label><div class="form-row"><input type="date" id="sp-date" min="${t}" value="${auto ? auto.date : addDays(t, 1)}"><button type="button" class="btn" data-action="sp-move-date" data-id="${esc(i.id)}">Перенести</button></div></div>
      <button type="button" class="btn block" data-action="sp-skip" data-id="${esc(i.id)}">Пропустить</button>
      ${i.eff !== i.orig ? `<button type="button" class="btn block" data-action="sp-unmove" data-id="${esc(i.id)}">Вернуть на ${short(i.orig)}</button>` : ''}
    </div></details>
    <details class="more-box"><summary>Сделал другое</summary><div class="other-box"><label class="fld" for="sp-note" style="margin-top:0">Что сделал вместо программы</label><textarea id="sp-note" rows="2" placeholder="Например: бег 5 км, бокс 40 мин"></textarea><div class="sh-acts"><button type="button" class="btn block" data-action="sp-other" data-id="${esc(i.id)}">Отметить: сделал другое</button></div></div></details>`;
  }
  const others = Object.keys(sessions).filter(k => k !== ses.key && !sessions[k].once);
  const mainKeys = Object.keys(sessions).filter(k => !sessions[k].once || k === ses.key).sort((a, b) => (sessions[a].kind === 'strength' ? 0 : 1) - (sessions[b].kind === 'strength' ? 0 : 1) || String(sessions[a].title).localeCompare(String(sessions[b].title), 'ru'));
  const typeRow = ses.replaced === 'custom' ? '' : `<div class="chips sp-type" role="group" aria-label="Вид тренировки">${mainKeys.map(k => `<button type="button" class="chip-btn" data-action="sp-as" data-id="${esc(i.id)}" data-as="${esc(k)}" aria-pressed="${k === ses.key}">${esc(sessions[k].short || sessions[k].title)}</button>`).join('')}</div>`;
  const replaceBox = `<details class="more-box"><summary>Заменить всю тренировку</summary><div class="sh-acts" style="margin-top:0">
    <div class="sess-list">${others.map(k => `<button type="button" class="btn block" data-action="sp-as" data-id="${esc(i.id)}" data-as="${esc(k)}">${esc(sessions[k].title)}${sessions[k].sub ? ` <span class="btn-sub">· ${esc(sessions[k].sub)}</span>` : ''}</button>`).join('')}</div>
    <label class="fld" for="sp-custom">Или своя — каждое упражнение с новой строки</label><textarea id="sp-custom" rows="3" placeholder="Подтягивания&#10;Отжимания на брусьях&#10;Планка">${esc(ses.replaced === 'custom' ? (i.ov.custom || []).join('\n') : '')}</textarea>
    <button type="button" class="btn block" data-action="sp-custom" data-id="${esc(i.id)}">Заменить на свою</button>
    ${ses.replaced ? `<button type="button" class="btn block" data-action="sp-as-clear" data-id="${esc(i.id)}">Вернуть тренировку по программе</button>` : ''}
  </div></details>
  ${i.extra ? `<details class="more-box"><summary>Удалить добавленную тренировку</summary><div class="sh-acts" style="margin-top:0"><button type="button" class="btn danger block" data-action="sp-extra-del" data-id="${esc(i.id)}">Удалить</button></div></details>` : ''}
  <p class="note"><button type="button" class="link-btn" data-action="ideas" data-area="sport">+ Идея по спорту в чат</button></p>`;
  const taskCnt = eventsOn(i.eff).filter(o => !o.done).length;
  openSheet(`<div class="sp-sw-bar" role="tablist" aria-label="Тренировка или задачи дня"><button type="button" class="sp-sw-btn" role="tab" data-action="sp-pane" data-pane="wk" aria-selected="true">Тренировка</button><button type="button" class="sp-sw-btn" role="tab" data-action="sp-pane" data-pane="tasks" aria-selected="false">Задачи дня${taskCnt ? ` · ${taskCnt}` : ''}</button></div>
    <div class="sp-sw-vp" id="sp-sw-vp"><div class="sp-sw-track" id="sp-sw-track">
      <div class="sp-pane">
        <div class="sh-eyebrow"><span class="tag sport">Спорт</span></div>
        <h2 class="sh-title">${esc(ses.title)}</h2>
        <p class="sh-meta">${esc(cap1(longDate(i.eff)))}${i.eff !== i.orig ? ` · перенесено с ${short(i.orig)}` : ''}${ses.replaced === 'as' ? ` · вместо: ${esc((sessions[i.key] || {}).title || i.key)}` : ''}${ses.replaced === 'custom' ? ` · вместо: ${esc((sessions[i.key] || {}).title || i.key)}` : ''}</p>
        ${typeRow}
        ${status}
        <div id="wk">${workoutForm(i, ses)}</div>
        ${wkPhotosHtml(i)}
        ${ses.note ? `<p class="note">${esc(ses.note)}</p>` : ''}
        ${main}${moveBox}${replaceBox}
      </div>
      <div class="sp-pane sp-tasks-pane" id="sp-tasks-box">${dayTasksInSheetHtml(i.eff)}</div>
    </div></div>`, keepScroll);
  lastWkDone = -1;
  wkProgress();
  wireSportSheetSwipe();
  hydrateImages($('#sheet-body'));
}
async function commitMove(i, res, reason) {
  if (!res) return;
  let msg = `${i.title} → ${short(res.date)}`;
  const ok = await writePlan(p => {
    setMove(p, i.id, { movedTo: res.date === i.orig ? undefined : res.date, reason: reason || undefined });
    if (res.bump) {
      const b = res.bump;
      if (res.bumpTo) setMove(p, b.id, { movedTo: res.bumpTo === b.orig ? undefined : res.bumpTo });
      else setMove(p, b.id, { state: 'skipped' });
    }
  }, `Спорт: ${i.id} → ${res.date}`);
  if (!ok) return;
  if (res.bump) msg += res.bumpTo ? `, ${res.bump.title.toLowerCase()} → ${short(res.bumpTo)}` : `, ${res.bump.title.toLowerCase()} выпало`;
  sheetDone(); toast(msg);
}
async function setSportState(id, state, note, reason) {
  const i = findInst(id); if (!i) return false;
  const label = { done: 'сделано', other: 'другое', skipped: 'пропуск' }[state] || 'снята отметка';
  const patch = { state: state || undefined, note: state === 'other' ? note : undefined, at: state ? today() : undefined };
  if (reason !== undefined) patch.reason = reason || undefined;
  else if (state === 'done' || !state) patch.reason = undefined;
  const ok = await writePlan(p => setMove(p, id, patch), `Спорт: ${id} — ${label}${reason ? ' (' + reason.slice(0, 40) + ')' : ''}`);
  if (ok) { sheetDone(); toast(state === 'done' ? 'Отмечено' : state === 'other' ? 'Записал, что сделал другое' : state === 'skipped' ? 'Пропуск записан' : 'Вернул в план'); }
  return ok;
}
function sheetSport(id) { return activeSportCtx(id); }

/* ---------- events ---------- */
function repNote() {
  const u = $('#ev-unit') && $('#ev-unit').value, n = $('#ev-n') && $('#ev-n').value, d = $('#ev-date') && $('#ev-date').value;
  const el = $('#ev-rep-note'); if (!el) return;
  if (!u) { el.textContent = 'Без времени — событие на весь день.'; return; }
  const rep = { unit: u, n: Math.max(1, Number(n) || 1) };
  const ev = { date: d || today(), repeat: rep };
  const nx = occurrences(ev, today(), addDays(today(), 3700)).slice(0, 3).map(short);
  el.textContent = cap1(repeatLabel(rep)) + (nx.length ? '. Ближайшие: ' + nx.join(', ') + '.' : '.');
}
function openEvent(id, date) {
  const ev = id ? S.events.find(e => e.id === id) : { id: null, date: date || today(), title: '', time: '' };
  if (!ev) return;
  const occ = id ? (date || ev.date) : null;
  const done = !!(occ && Array.isArray(ev.done) && ev.done.includes(occ));
  const rep = ev.repeat || null;
  S.cur = { type: 'event', ev, occ, place: ev.place || '' };
  const units = [['', 'не повторять'], ['day', 'дни'], ['week', 'недели'], ['month', 'месяцы'], ['year', 'годы']];
  const places = [['', 'Авто'], ['work', 'На работе'], ['home', 'Дома']];
  openSheet(`<div class="sh-eyebrow"><span class="tag event${isBossEv(ev) ? ' boss' : ''}">${rep ? 'Напоминание' : 'Событие'}</span></div>
    <h2 class="sh-title">${id ? esc(ev.title) : 'Новое событие или напоминание'}</h2>
    ${id ? `<p class="sh-meta">${esc(cap1(longDate(occ)))}${ev.time ? ', ' + esc(ev.time) : ''}${rep ? ' · ↻ ' + esc(repeatLabel(rep)) : ''}</p>
      <div class="sh-acts"><button type="button" class="btn ${done ? '' : 'primary '}block" data-action="ev-done" data-date="${esc(occ)}">${done ? 'Снять отметку «сделано»' : 'Сделано ✓'}</button>${isUpdEv(ev) ? '<button type="button" class="btn block" data-action="upd-open">Список УПД</button>' : ''}</div>
      <details class="more-box"><summary>Изменить</summary>` : ''}
    <label class="fld" for="ev-title">Что</label><input id="ev-title" value="${esc(ev.title)}" placeholder="Например: смена фильтра, наряд, врач">
    <span class="fld">Карточка</span>
    <div class="seg ev-place-seg" role="group" aria-label="Карточка задачи">${places.map(([v, l]) => `<button type="button" data-action="ev-place" data-place="${v}" aria-pressed="${(ev.place || '') === v}">${l}</button>`).join('')}</div>
    <div class="two"><div><label class="fld" for="ev-date">${rep || !id ? 'Дата (первая)' : 'Дата'}</label><input type="date" id="ev-date" value="${esc(ev.date)}"></div><div><label class="fld" for="ev-time">Время</label><input type="time" id="ev-time" value="${esc(ev.time || '')}"></div></div>
    <label class="fld" for="ev-unit">Повторять</label>
    <div class="two"><select id="ev-unit">${units.map(([v, l]) => `<option value="${v}"${(rep ? rep.unit : '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select><input id="ev-n" type="number" inputmode="numeric" min="1" max="365" value="${esc(rep ? rep.n || 1 : 1)}" aria-label="Каждые сколько"></div>
    <p class="note" id="ev-rep-note"></p>
    <div class="sh-acts"><button type="button" class="btn ${id ? '' : 'primary '}block" data-action="ev-save">Сохранить</button>${id ? '<button type="button" class="btn danger block" data-action="ev-del">Удалить' + (rep ? ' все повторы' : '') + '</button>' : ''}</div>
    ${id ? '</details>' : ''}`);
  repNote();
}
async function eventSave() {
  const c = S.cur; if (!c || c.type !== 'event') return;
  const title = $('#ev-title').value.trim(), date = $('#ev-date').value, time = $('#ev-time').value;
  const unit = $('#ev-unit').value, n = Math.max(1, Math.min(365, Number($('#ev-n').value) || 1));
  if (!title) { toast('Напиши, что за событие'); const el = $('#ev-title'); if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); el.focus(); } return; }
  if (!date) { toast('Выбери дату'); return; }
  const id = c.ev.id, place = c.place || '';
  const ok = await writeEvents(list => {
    const old = list.find(e => e.id === id) || {};
    const rec = { id: id || rid(), date, title };
    if (time) rec.time = time;
    if (place === 'work' || place === 'home') rec.place = place;
    if (unit) rec.repeat = { unit, n };
    if (old.note) rec.note = old.note;
    if (Array.isArray(old.done) && old.done.length) rec.done = old.done;
    const k = list.findIndex(e => e.id === id);
    if (id && k >= 0) list[k] = rec; else list.push(rec);
    list.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  }, `События: ${title} ${date}${unit ? ' (' + repeatLabel({ unit, n }) + ')' : ''}`);
  if (ok) { sheetDone(); toast(id ? 'Сохранено' : unit ? 'Напоминание добавлено' : 'Событие добавлено'); }
}

/* ---------- food ---------- */
const MEALS = [['breakfast', 'Завтрак'], ['lunch', 'Обед'], ['dinner', 'Ужин'], ['snack', 'Перекус']];
const MEAL_NAME = Object.fromEntries(MEALS);
const MEAL_GEN = { breakfast: 'завтрак', lunch: 'обед', dinner: 'ужин', snack: 'перекус' };
function recipeById(id) { return S.recipes.find(r => r.id === id) || null; }
const isSimple = r => !!r && (r.kind === 'simple' || r.simple === true);
const isCombo = r => !!r && r.kind === 'combo';
function comboParts(r) { return (isCombo(r) && Array.isArray(r.parts) ? r.parts : []).map(recipeById).filter(Boolean); }
function dishNums(r) {
  if (!r) return null;
  if (isCombo(r)) {
    const ps = comboParts(r); let kcal = 0, protein = 0, fat = 0, carbs = 0, g = 0, known = 0;
    ps.forEach(p => { const n = dishNums(p); if (n) { known++; kcal += n.kcal; protein += n.protein; fat += n.fat || 0; carbs += n.carbs || 0; g += n.g || 0; } });
    return known ? { kcal, protein, fat, carbs, g: g || null, partial: known < ps.length, src: 'combo' } : null;
  }
  if (r.kcal || r.protein) return { kcal: Number(r.kcal) || 0, protein: Number(r.protein) || 0, fat: r.fat == null ? null : Number(r.fat) || 0, carbs: r.carbs == null ? null : Number(r.carbs) || 0, g: Number(r.g) || null, src: r.src || 'claude' };
  if (r.draft || r.est || !isSimple(r)) return null;
  const t = foodGuess(r.title); // старые блюда без цифр — по таблице продуктов
  return t ? { kcal: t.kcal, protein: t.p, fat: t.f, carbs: t.c, g: t.g, src: 'table' } : null;
}
function thumbHtml(r) {
  const src = isCombo(r) ? comboParts(r).find(p => Array.isArray(p.photos) && p.photos.length) : r;
  const p = src && Array.isArray(src.photos) && src.photos[0];
  const letter = isCombo(r) ? comboParts(r).map(x => (x.title || '?').trim().charAt(0).toUpperCase()).slice(0, 2).join('+') || '?' : ((r && r.title) || '?').trim().charAt(0).toUpperCase();
  return `<span class="thumb">${p ? `<img data-gh="${esc(p)}" alt="">` : esc(letter)}</span>`;
}
function recipeMeta(r) {
  const m = [];
  if (isCombo(r)) {
    m.push('из: ' + (comboParts(r).map(p => p.title.toLowerCase()).join(' + ') || '—'));
    const n = dishNums(r); if (n) m.push(`≈ ${Math.round(n.kcal)} ккал${n.partial ? ' (не всё)' : ''}`);
    return m.join(' · ');
  }
  if (r.time) m.push(r.time);
  const n = dishNums(r);
  if (n) m.push(`≈ ${Math.round(n.kcal)} ккал · Б ${Math.round(n.protein)}${n.fat != null ? ' Ж ' + Math.round(n.fat) : ''}${n.carbs != null ? ' У ' + Math.round(n.carbs) : ''}${n.g ? ' · ' + Math.round(n.g) + ' г' : ''}`);
  if (r.draft) m.push('ждёт разбора');
  else if (r.est) m.push('КБЖУ оценю при разборе');
  if (isSimple(r) && !r.draft && !n && !r.est) m.push('без рецепта');
  if (!m.length && Array.isArray(r.meals) && r.meals.length) m.push(r.meals.map(k => MEAL_NAME[k] || k).join(', '));
  return m.join(' · ');
}
const QTY_W = '(?:одн[оаи]|один|две|два|три|четыре|пять|пара|пару|немного|\\d+\\s*(?:шт\\.?|штук[иа]?)?)';
function splitNames(text) {
  const parts = String(text || '').split(/[,;\n+]|\.(?:\s+|$)|\s+и\s+|\s+с\s+собой/i).map(s => s.trim()).filter(Boolean);
  const out = [];
  for (const p of parts) p.split(new RegExp('\\s+(?=' + QTY_W + '\\s+[а-яёa-z])', 'i')).forEach(x => {
    const t = x.replace(new RegExp('^' + QTY_W + '\\s+', 'i'), '').trim().replace(/\s{2,}/g, ' ');
    if (t) out.push(cap1(t));
  });
  return out;
}
function ensureDishes(names, meal, fresh) {
  const ids = [];
  for (const n of names) {
    const ex = S.recipes.find(r => norm(r.title) === norm(n)) || fresh.find(r => norm(r.title) === norm(n));
    if (ex) { ids.push(ex.id); continue; }
    const rec = dishNumsFor({ id: 'd' + rid().slice(0, 10), title: cap1(n), kind: 'simple', meals: meal ? [meal] : [], added: today() });
    fresh.push(rec); ids.push(rec.id);
  }
  return ids;
}
async function quickDishes(meal, text) {
  const ok = await addFoodText(meal, text);
  if (ok) sheetDone();
  return ok;
}
/* ---------- питание: КБЖУ считается само ----------
   Блюдо (recipes.json) хранит КБЖУ на порцию: kcal, protein, fat, carbs; g — вес порции; src — откуда цифры:
   table — таблица ниже, off — Open Food Facts по штрихкоду, manual — с упаковки, claude — оценка Claude.
   Не нашлось в таблице — est: true, Claude оценит при разборе. Продукт со штрихкодом — ещё code и per100.
   Запись дня (meals.json) — id блюда (1 порция) или {id, x} — порций, или {id, g} — граммов. */
// [название, слова (регулярка; «е» вместо «ё»), ккал, белки, жиры, углеводы на 100 г, порция г, штука г, флаги]
// флаги: w — блюдо целиком («компот из яблок» — это компот, а не яблоко), l — жидкость (0,5 = пол-литра)
const FOODS = [
  // супы
  ['Борщ', 'борщ', 49, 1.1, 2.2, 6.7, 300, 0, 'w'],
  ['Щи', 'щи|щей', 35, 1.5, 2, 3, 300, 0, 'w'],
  ['Рыбный суп', 'рыбн[а-яa-z]* суп|уха|ухи|ушиц', 46, 3.5, 2, 3.5, 300, 0, 'w'],
  ['Куриный суп', 'курин[а-яa-z]* суп|суп[а-яa-z]* курин|суп[а-яa-z]* с куриц|суп[- ]лапш|лапша куриная|куриная лапша', 45, 3, 1.5, 5, 300, 0, 'w'],
  ['Гороховый суп', 'горохов', 66, 4.4, 2.2, 8, 300, 0, 'w'],
  ['Солянка', 'солянк', 69, 4.5, 4.5, 2.5, 300, 0, 'w'],
  ['Рассольник', 'рассольн', 42, 1, 2, 5, 300, 0, 'w'],
  ['Харчо', 'харчо', 64, 3.7, 3.5, 4.5, 300, 0, 'w'],
  ['Окрошка', 'окрошк', 60, 3, 3.5, 4, 300, 0, 'w'],
  ['Бульон', 'бульон', 15, 2, 0.6, 0.3, 300, 0, 'w'],
  ['Суп', 'суп|супчик', 40, 2, 1.8, 4.5, 300, 0, 'w'],
  // гарниры и каши
  ['Гречка', 'гречнев[а-яa-z]* каш|гречк|гречнев|греча', 110, 4.2, 1.1, 21.3, 180, 0, ''],
  ['Рис', 'рис(?!ов[а-яa-z]* (каш|молоч))', 116, 2.2, 0.5, 24.9, 180, 0, ''],
  ['Макароны', 'макарон|спагетти|рожки|ракушки|перья|паст[аы](?! арахис)|фунчоз', 112, 3.5, 0.4, 23.2, 200, 0, ''],
  ['Лапша быстрого приготовления', 'доширак|роллтон|лапш[а-яa-z]* быстр|бомж', 440, 9, 20, 58, 90, 90, 'w'],
  ['Лапша', 'лапш', 112, 3.5, 0.4, 23.2, 200, 0, ''],
  ['Пюре', 'пюре|толченк', 88, 2, 3.3, 13, 200, 0, ''],
  ['Картофель жареный', 'жарен[а-яa-z]* картош|жарен[а-яa-z]* картоф|картош[а-яa-z]* жарен|картоф[а-яa-z]* жарен|драник', 192, 2.8, 9.5, 23, 200, 0, ''],
  ['Картофель фри', 'фри', 312, 3.4, 15, 41, 110, 0, ''],
  ['Картофель', 'картош|картоф|картофел', 82, 2, 0.4, 17, 200, 0, ''],
  ['Перловка', 'перлов|перловк', 109, 3.1, 0.4, 22.2, 180, 0, ''],
  ['Булгур', 'булгур|кускус', 112, 3.6, 0.6, 22, 180, 0, ''],
  ['Пшёнка', 'пшен[а-яa-z]* каш|пшенк', 110, 3.5, 1.5, 21, 250, 0, ''],
  ['Овсянка', 'овсянк|овсян[а-яa-z]* каш|геркулес', 88, 3, 1.7, 15, 250, 0, ''],
  ['Каша молочная', 'манк|манн[а-яa-z]* каш|молочн[а-яa-z]* каш|рисов[а-яa-z]* каш', 98, 3, 3, 15, 250, 0, ''],
  ['Каша', 'каш', 100, 3, 2, 17, 250, 0, ''],
  ['Плов', 'плов', 160, 6, 6.5, 20, 250, 0, 'w'],
  ['Овощи тушёные', 'рагу|тушен[а-яa-z]* овощ|овощи', 60, 1.6, 3, 6.5, 200, 0, ''],
  ['Капуста тушёная', 'тушен[а-яa-z]* капуст|капуст[а-яa-z]* тушен|бигус', 75, 2, 3.5, 9, 200, 0, ''],
  // мясо, рыба, яйца
  ['Котлета', 'котлет|биточ|тефтел|фрикадел|зраз', 230, 15, 15, 9, 80, 80, ''],
  ['Рыбная котлета', 'рыбн[а-яa-z]* котлет|котлет[а-яa-z]* рыбн', 170, 13, 8, 11, 80, 80, ''],
  ['Отбивная', 'отбивн|шницел', 250, 20, 17, 6, 120, 120, ''],
  ['Курица', 'куриц|курин|курят|грудк|кура(?![а-яa-z])|индейк|индюш', 165, 31, 3.6, 0, 150, 0, ''],
  ['Окорочок', 'окороч|бедр|голен|крыл', 210, 24, 12.5, 0, 150, 0, ''],
  ['Наггетсы', 'наггетс|стрипс', 296, 15, 19, 17, 120, 0, ''],
  ['Свинина', 'свинин|свиная|шашлык|карбонад', 260, 23, 18, 0, 150, 0, ''],
  ['Говядина', 'говядин|говяж|телятин', 220, 26, 13, 0, 150, 0, ''],
  ['Гуляш', 'гуляш|бефстроган|тушен[а-яa-z]* мяс|мясо тушен|жаркое', 150, 13, 9, 5, 200, 0, 'w'],
  ['Тушёнка', 'тушенк', 220, 15, 17, 0.5, 125, 0, ''],
  ['Печень', 'печенк|печень(?![еяи])|печени(?![а-яa-z])', 165, 19, 7, 6, 150, 0, ''],
  ['Пельмени', 'пельмен|манты|хинкал', 275, 12, 13, 27, 250, 0, 'w'],
  ['Вареники', 'вареник', 200, 6, 5, 32, 250, 0, 'w'],
  ['Голубцы', 'голубц', 110, 6, 6, 8, 250, 0, 'w'],
  ['Сосиски', 'сосис|сардел', 260, 11, 23, 1.5, 100, 50, ''],
  ['Колбаса', 'колбас|салями|сервелат', 300, 13, 27, 1.5, 50, 0, ''],
  ['Ветчина', 'ветчин|бекон', 270, 14, 24, 0, 40, 0, ''],
  ['Сало', 'сало(?![а-яa-z])', 800, 2.4, 89, 0, 20, 0, ''],
  ['Рыба', 'рыб|минта|хек|треск|пикш|судак|тилапи|камбал', 140, 18, 6, 3, 150, 0, ''],
  ['Лосось', 'лосос|семг|форел|кижуч|горбуш|кета', 200, 21, 13, 0, 120, 0, ''],
  ['Скумбрия', 'скумбр', 220, 18, 16, 0, 120, 0, ''],
  ['Селёдка', 'сельд|селед|селедк', 250, 18, 20, 0, 80, 0, ''],
  ['Тунец', 'тунц|тунец', 116, 26, 1, 0, 100, 0, ''],
  ['Крабовые палочки', 'крабов', 88, 6, 1, 15, 100, 0, ''],
  ['Креветки', 'кревет', 95, 20, 1.5, 0, 100, 0, ''],
  ['Яичница', 'яичниц|глазун|скрембл', 196, 13, 15.5, 0.9, 110, 0, 'w'],
  ['Омлет', 'омлет', 154, 9.6, 12, 1.9, 150, 0, 'w'],
  ['Яйцо', 'яйц|яиц|яйк|яичк', 155, 12.7, 10.9, 0.7, 55, 55, ''],
  // молочное
  ['Творог', 'творог|творож(?!н[а-яa-z]* (запеканк|сырок|вафл))', 121, 17.2, 5, 1.8, 150, 0, ''],
  ['Сырники', 'сырник', 220, 15, 10, 18, 150, 50, 'w'],
  ['Творожная запеканка', 'запеканк', 168, 17, 4.5, 14, 150, 0, 'w'],
  ['Сырок глазированный', 'сырок|сырки|сырков', 410, 8.5, 27, 32, 45, 45, ''],
  ['Йогурт', 'йогурт|даниссимо|растишк|активиа', 85, 4, 2.5, 12, 130, 0, ''],
  ['Кефир', 'кефир', 50, 2.9, 2.5, 4, 250, 0, 'l'],
  ['Ряженка', 'ряженк|варенец', 67, 3, 4, 4.2, 250, 0, 'l'],
  ['Молоко', 'молок(?![а-яa-z]* шоколад)', 52, 2.8, 2.5, 4.7, 250, 0, 'l'],
  ['Сметана', 'сметан', 162, 2.6, 15, 3, 20, 0, ''],
  ['Сыр', 'сыр(?!ник|ок|ки|ков)', 350, 25, 27, 0, 30, 0, ''],
  ['Масло сливочное', 'сливочн[а-яa-z]* масл|масл[а-яa-z]* сливочн|масло(?![а-яa-z])', 717, 0.5, 81, 0.8, 10, 0, ''],
  // хлеб, выпечка, фастфуд
  ['Хлеб', 'хлеб|батон|бородинск|багет', 250, 8, 3, 48, 30, 30, ''],
  ['Лаваш', 'лаваш|тортиль', 275, 9, 1.2, 56, 60, 0, ''],
  ['Тост', 'тост|хлебц', 260, 8, 3.5, 48, 30, 30, ''],
  ['Бутерброд', 'бутер|сэндвич|сендвич|тартин', 260, 10, 13, 26, 80, 80, 'w'],
  ['Булочка', 'булочк|булк|плюшк|слойк|круассан|ватрушк|пончик|синнабон', 330, 7.5, 11, 51, 80, 80, 'w'],
  ['Пирожок', 'пирож(?!н)|беляш|чебурек|самса|пирог', 270, 7, 10, 37, 100, 100, 'w'],
  ['Блины', 'блин|блинчик', 233, 6, 12, 26, 120, 45, 'w'],
  ['Оладьи', 'олад|панкейк', 230, 6, 10, 30, 120, 40, 'w'],
  ['Пицца', 'пицц', 260, 11, 10, 31, 300, 0, 'w'],
  ['Шаурма', 'шаурм|шаверм|донер|буррито', 215, 10, 11, 19, 350, 0, 'w'],
  ['Бургер', 'бургер|чизбургер|биг мак|бигмак|воппер', 255, 13, 12, 25, 220, 220, 'w'],
  ['Хот-дог', 'хот[- ]?дог|френч[- ]?дог', 250, 9, 14, 22, 150, 150, 'w'],
  ['Роллы', 'ролл|суши', 150, 6, 4, 22, 250, 0, 'w'],
  // салаты и овощи
  ['Салат из моркови', 'морковн[а-яa-z]* сала|салат[а-яa-z]* из морков|салат[а-яa-z]* морков|морковь по[- ]корейск|морковч', 110, 1.5, 7, 9, 150, 0, 'w'],
  ['Оливье', 'оливье', 160, 5, 13, 6, 150, 0, 'w'],
  ['Винегрет', 'винегрет', 75, 1.5, 4.5, 7.5, 150, 0, 'w'],
  ['Салат из капусты', 'салат[а-яa-z]* из капуст|капустн[а-яa-z]* салат|салат[а-яa-z]* капуст|витаминн', 50, 1.5, 3, 5, 150, 0, 'w'],
  ['Цезарь', 'цезар', 200, 12, 14, 8, 200, 0, 'w'],
  ['Овощной салат', 'овощн[а-яa-z]* салат|салат[а-яa-z]* из огурц|салат[а-яa-z]* из помидор|греческ|шопск', 60, 1, 5, 3.5, 150, 0, 'w'],
  ['Салат', 'салат|селедк[а-яa-z]* под шуб|шуба|мимоз', 120, 3, 9, 7, 150, 0, 'w'],
  ['Огурец', 'огур', 15, 0.8, 0.1, 3, 100, 100, ''],
  ['Помидор', 'помидор|томат(?!н)|черри', 20, 0.9, 0.2, 3.9, 120, 120, ''],
  ['Морковь', 'морков', 35, 1.3, 0.1, 7, 80, 80, ''],
  ['Авокадо', 'авокадо', 160, 2, 15, 9, 100, 140, ''],
  // фрукты, ягоды, орехи
  ['Яблоко', 'яблок|яблочк', 47, 0.4, 0.4, 9.8, 180, 180, ''],
  ['Банан', 'банан', 96, 1.5, 0.2, 21.8, 120, 120, ''],
  ['Апельсин', 'апельсин', 43, 0.9, 0.2, 8.1, 150, 150, ''],
  ['Мандарин', 'мандарин', 38, 0.8, 0.2, 7.5, 70, 70, ''],
  ['Груша', 'груш', 47, 0.4, 0.3, 10.3, 170, 170, ''],
  ['Киви', 'киви', 47, 1, 0.5, 10.3, 75, 75, ''],
  ['Хурма', 'хурм', 67, 0.5, 0.4, 15.3, 200, 200, ''],
  ['Персик', 'персик|нектарин', 45, 0.9, 0.1, 9.5, 150, 150, ''],
  ['Гранат', 'гранат', 72, 0.7, 0.6, 14.5, 200, 200, ''],
  ['Виноград', 'виноград', 72, 0.6, 0.6, 15.4, 150, 0, ''],
  ['Слива', 'слив[аыу]?(?![а-яa-z])|сливы', 49, 0.8, 0.3, 9.6, 100, 30, ''],
  ['Арбуз', 'арбуз', 27, 0.6, 0.1, 5.8, 300, 0, ''],
  ['Дыня', 'дын[яиюе]', 35, 0.6, 0.3, 7.4, 300, 0, ''],
  ['Ягоды', 'ягод|клубник|малин|черник|голубик|смородин|вишн|черешн', 40, 0.8, 0.4, 7.5, 100, 0, ''],
  ['Сухофрукты', 'изюм|кураг|финик|чернослив|сухофрукт', 280, 3, 0.5, 66, 30, 0, ''],
  ['Орехи', 'орех|миндал|кешью|фундук|арахис(?![а-яa-z]* паст)|фисташ', 620, 18, 54, 13, 30, 0, ''],
  ['Арахисовая паста', 'арахисов[а-яa-z]* паст|паст[а-яa-z]* арахис', 600, 25, 50, 16, 20, 0, ''],
  ['Семечки', 'семечк', 580, 21, 52, 11, 50, 0, ''],
  // сладкое и снеки
  ['Протеиновый батончик', 'протеинов[а-яa-z]* батонч|батонч[а-яa-z]* протеин|протеинов[а-яa-z]* бар', 350, 30, 10, 35, 50, 50, ''],
  ['Шоколадный батончик', 'сникерс|snickers|марс|твикс|twix|баунти|батончик|кит[- ]?кат|kit ?kat|натс|пикник', 480, 7, 23, 60, 50, 50, ''],
  ['Шоколад', 'шоколад|шоколадк', 540, 6, 32, 56, 90, 90, ''],
  ['Конфеты', 'конфет|ирис|мармелад|зефир|пастил', 400, 3, 12, 70, 15, 15, ''],
  ['Овсяное печенье', 'овсян[а-яa-z]* печен|печен[а-яa-z]* овсян', 437, 6.5, 14.4, 71.8, 25, 25, ''],
  ['Печенье', 'печенье|печенья|печеньк|крекер', 450, 6.5, 17, 68, 30, 15, ''],
  ['Пряник', 'пряник', 365, 5.8, 6.5, 71.6, 40, 40, ''],
  ['Вафли', 'вафл', 530, 3, 30, 63, 30, 0, ''],
  ['Торт', 'торт|пирожн|чизкейк|эклер|медовик|наполеон|тирамису|брауни|маффин|кекс', 380, 5, 20, 45, 100, 0, 'w'],
  ['Фруктовый лёд', 'фруктов[а-яa-z]* (лед|льд)|эскимо фруктов', 100, 0.3, 0, 25, 70, 70, ''],
  ['Мороженое', 'морожен|пломбир|эскимо|рожок|стаканчик', 230, 3.5, 13, 23, 80, 80, ''],
  ['Сахар', 'сахар', 399, 0, 0, 99.8, 5, 5, ''],
  ['Мёд', 'мед(?![а-яa-z])|меда(?![а-яa-z])|медом(?![а-яa-z])', 329, 0.8, 0, 81.5, 20, 0, ''],
  ['Варенье', 'варень|джем|конфитюр|повидл', 265, 0.5, 0.3, 66, 20, 0, ''],
  ['Чипсы', 'чипс|лейс|прингл|прингльс', 540, 6.5, 33, 53, 70, 0, ''],
  ['Сухарики', 'сухарик|кириешк|гренк', 400, 11, 4, 77, 40, 0, ''],
  ['Попкорн', 'попкорн', 400, 7, 15, 60, 50, 0, ''],
  ['Мюсли', 'мюсли|гранол|хлопья|кукурузн[а-яa-z]* хлоп|подушечк', 380, 9, 7, 70, 50, 0, ''],
  ['Майонез', 'майонез', 630, 1, 67, 2.6, 15, 0, ''],
  ['Кетчуп', 'кетчуп|соус', 100, 1.8, 0.1, 22, 20, 0, ''],
  // напитки
  ['Протеин', 'протеин|сывороточн|whey|изолят', 380, 75, 6, 8, 30, 30, ''],
  ['Гейнер', 'гейнер', 380, 20, 4, 65, 100, 0, ''],
  ['Капучино', 'капучин|латте|раф(?![а-яa-z])|флэт|флет', 45, 2.5, 2, 4, 300, 0, 'wl'],
  ['Кофе с молоком', 'кофе[а-яa-z]* с молок|кофе с сахар', 35, 1, 1, 5, 250, 0, 'wl'],
  ['Кофе', 'кофе|кофей|американо|эспрессо', 2, 0.2, 0, 0.3, 200, 0, 'wl'],
  ['Какао', 'какао|горяч[а-яa-z]* шоколад', 70, 3, 2.5, 9, 250, 0, 'wl'],
  ['Чай', 'чай|чая|чаю|чаек', 1, 0, 0, 0.2, 250, 0, 'wl'],
  ['Компот', 'компот|кампот|морс|кисел', 60, 0.2, 0, 15, 200, 0, 'wl'],
  ['Сок', 'сок(?![а-яa-z])|сока(?![а-яa-z])|соку(?![а-яa-z])|нектар', 45, 0.5, 0.1, 10, 250, 0, 'wl'],
  ['Газировка без сахара', '(кол|пепси)[а-яa-z]* (зеро|zero|лайт|light|без сахар)|без сахара', 0, 0, 0, 0, 330, 0, 'wl'],
  ['Газировка', 'кол[аыу](?![а-яa-z])|пепси|спрайт|фанта|газировк|лимонад|тархун|буратин', 42, 0, 0, 10.6, 330, 0, 'wl'],
  ['Энергетик', 'энергетик|адреналин|red ?bull|ред булл|монстр|burn|берн|флеш|торнадо|литэнерджи', 45, 0, 0, 11, 450, 0, 'wl'],
  ['Квас', 'квас', 27, 0.2, 0, 5.2, 500, 0, 'wl'],
  ['Пиво', 'пив', 43, 0.5, 0, 3.6, 500, 0, 'wl'],
  ['Смузи', 'смузи|коктейл|шейк', 60, 1, 0.5, 13, 300, 0, 'wl'],
  ['Вода', 'вода|воды|минералк', 0, 0, 0, 0, 300, 0, 'wl'],
];
const FOOD_RE = FOODS.map(f => new RegExp('(^|[^а-яa-z0-9])(?:' + f[1] + ')', 'g'));
const FG_NUM = { одн: 1, один: 1, одна: 1, одно: 1, одну: 1, два: 2, две: 2, двух: 2, двумя: 2, пара: 2, пару: 2, три: 3, трех: 3, тремя: 3, четыре: 4, четырех: 4, пять: 5, пяти: 5, шесть: 6, пол: 0.5, половина: 0.5, половину: 0.5, половинку: 0.5, полтора: 1.5, полторы: 1.5 };
const fgNorm = s => norm(s).replace(/[«»"“”'!?()]/g, ' ').replace(/(\d),(\d)/g, '$1.$2').replace(/\s+/g, ' ').trim();
// сколько: «2 яйца», «200 г гречки», «гречка 200 г», «кефир 0,5», «два яблока»
function fgQty(before, after, f) {
  const unit = (n, u) => !u ? null : /^(г|гр|грам)/.test(u) || u === 'мл' ? { g: n } : u === 'кг' || u === 'л' ? { g: n * 1000 } : /^шт/.test(u) ? { n } : null;
  let m = /(\d+(?:\.\d+)?)\s*(г|гр|грамм?[а-я]*|мл|кг|л|шт[а-я]*)?\.?\s*$/.exec(before);
  if (m) { const n = Number(m[1]), u = unit(n, m[2]); if (u) return u; if (n > 0) return n >= 20 ? { g: n } : { n }; }
  m = /([а-я]+)\s*(шт[а-я]*)?\s*$/.exec(before);
  if (m && FG_NUM[m[1]] != null) return { n: FG_NUM[m[1]] };
  m = /^[а-яa-z-]*\s*(?:по\s*)?(\d+(?:\.\d+)?)\s*(г|гр|грамм?[а-я]*|мл|кг|л|шт[а-я]*)?(?![а-я%\d.])/.exec(after.replace(/\d+(?:\.\d+)?\s*%/g, ' '));
  if (m) {
    const n = Number(m[1]), u = unit(n, m[2]); if (u) return u;
    if (f[8].includes('l') && n > 0 && n <= 3) return { g: n * 1000 };
    if (n > 0) return n >= 20 ? { g: n } : { n };
  }
  return null;
}
const FG_CACHE = new Map();
// КБЖУ по названию: одно блюдо или сумма частей («гречка с двумя котлетами»)
function foodGuess(title) {
  const t = fgNorm(title); if (!t) return null;
  if (FG_CACHE.has(t)) return FG_CACHE.get(t);
  const hits = [];
  FOODS.forEach((f, i) => { const re = FOOD_RE[i]; re.lastIndex = 0; let m; while ((m = re.exec(t))) { const st = m.index + m[1].length; let en = st + m[0].length - m[1].length; while (en < t.length && /[а-яa-z]/.test(t[en])) en++; hits.push({ f, st, en, len: m[0].length - m[1].length }); if (re.lastIndex === m.index) re.lastIndex++; } });
  let pick = [];
  const whole = hits.filter(h => h.f[8].includes('w'));
  if (whole.length) { whole.sort((a, b) => b.len - a.len || a.st - b.st); pick = [whole[0]]; }
  else {
    hits.sort((a, b) => b.len - a.len || a.st - b.st); hits.forEach(h => { if (!pick.some(p => h.st < p.en && p.st < h.en)) pick.push(h); }); pick.sort((a, b) => a.st - b.st);
    // «картофельное пюре», «куриная грудка»: прилагательное перед другим продуктом — это его описание, не отдельная еда
    pick = pick.filter((h, k) => !(k + 1 < pick.length && /(ое|ая|ый|ий|ой|ые|ую|ого|ом|ым|ыми|ых)$/.test(t.slice(h.st, h.en)) && pick[k + 1].st - h.en <= 1));
  }
  if (!pick.length) { FG_CACHE.set(t, null); return null; }
  let kcal = 0, p = 0, fat = 0, c = 0, g = 0, qty = null;
  const parts = pick.map((h, k) => {
    const f = h.f, q = fgQty(t.slice(k ? pick[k - 1].en : 0, h.st), t.slice(h.en, k + 1 < pick.length ? pick[k + 1].st : t.length), f);
    const grams = q && q.g ? q.g : q && q.n ? q.n * (f[7] || f[6]) : f[6];
    if (pick.length === 1) qty = q;
    kcal += f[2] * grams / 100; p += f[3] * grams / 100; fat += f[4] * grams / 100; c += f[5] * grams / 100; g += grams;
    return { name: f[0], g: grams, f };
  });
  const r = { kcal: Math.round(kcal), p: Math.round(p * 10) / 10, f: Math.round(fat * 10) / 10, c: Math.round(c * 10) / 10, g: Math.round(g), parts, qty };
  FG_CACHE.set(t, r);
  return r;
}
// блюдо по названию: КБЖУ из таблицы (src: table) или пометка est — оценит Claude
function dishNumsFor(rec, name) {
  const t = foodGuess(name || rec.title);
  if (t) Object.assign(rec, { kcal: t.kcal, protein: t.p, fat: t.f, carbs: t.c, g: t.g, src: 'table' });
  else rec.est = true;
  return rec;
}
const r1 = v => Math.round((Number(v) || 0) * 10) / 10;
const entryId = e => e && typeof e === 'object' ? e.id : e;
// КБЖУ одной записи дня: порция блюда × x или по граммам
function entryNums(e) {
  const r = recipeById(entryId(e)), n = r && dishNums(r); if (!n) return null;
  const o = e && typeof e === 'object' ? e : {};
  const k = o.g && n.g ? o.g / n.g : (Number(o.x) || 1);
  return { kcal: n.kcal * k, protein: n.protein * k, fat: n.fat == null ? null : n.fat * k, carbs: n.carbs == null ? null : n.carbs * k, g: n.g ? n.g * k : (o.g || null), src: n.src, partial: n.partial, k };
}
function portionLabel(e) {
  const o = e && typeof e === 'object' ? e : {};
  if (o.g) return o.g + ' г';
  const x = Number(o.x) || 1;
  return (x === 0.5 ? '½' : x === 1.5 ? '1½' : String(x).replace('.', ',')) + ' порц.';
}
function dayFood(d) {
  const day = (S.meals.days || {})[d] || {}, out = { kcal: 0, p: 0, f: 0, c: 0, n: 0, known: 0, est: 0, meals: {} };
  MEALS.forEach(([k]) => (Array.isArray(day[k]) ? day[k] : []).forEach(e => {
    const r = recipeById(entryId(e)); if (!r) return;
    out.n++;
    const v = entryNums(e);
    if (!v) { if (r.est || r.draft) out.est++; return; }
    out.known++; out.kcal += v.kcal; out.p += v.protein; out.f += v.fat || 0; out.c += v.carbs || 0;
    out.meals[k] = (out.meals[k] || 0) + v.kcal;
  }));
  return out;
}
function foodTargets() { const t = ((S.config || {}).food || {}).targets; return t && Number(t.kcal) ? t : null; }
// по умолчанию приём пищи — по времени суток
function mealByTime() { const h = new Date().getHours(); return h < 11 ? 'breakfast' : h < 15 ? 'lunch' : h < 17 ? 'snack' : h < 22 ? 'dinner' : 'snack'; }
function fBar(label, v, max, unit) {
  const pct = max ? Math.min(100, v / max * 100) : 0, over = max && v > max * 1.08;
  return `<div class="fz-m${over ? ' over' : ''}"><span class="fz-l">${label}</span><span class="fz-v">${Math.round(v)}${max ? `<small> / ${Math.round(max)}</small>` : ''} ${unit}</span>${max ? `<span class="fz-bar"><i style="width:${pct.toFixed(1)}%"></i></span>` : ''}</div>`;
}
function foodWeek(d) {
  let days = 0, kcal = 0, p = 0;
  for (let k = 1; k <= 7; k++) { const x = dayFood(addDays(d, -k)); if (x.known >= 2) { days++; kcal += x.kcal; p += x.p; } }
  return days ? { days, kcal: kcal / days, p: p / days } : null;
}
function foodSumHtml(d) {
  const x = dayFood(d), tg = foodTargets(), wk = foodWeek(d);
  const left = tg ? Math.round(tg.kcal - x.kcal) : null;
  return `<div class="fz">
    <div class="fz-h"><span class="fz-k"><b>${fmt(Math.round(x.kcal))}</b> ккал${tg ? `<small> из ${fmt(tg.kcal)}</small>` : ''}</span><button type="button" class="link-btn" data-action="food-targets">${tg ? 'цели' : 'поставить цели'}</button></div>
    ${tg ? `<span class="fz-bar big${x.kcal > tg.kcal * 1.08 ? ' over' : ''}"><i style="width:${Math.min(100, x.kcal / tg.kcal * 100).toFixed(1)}%"></i></span><p class="fz-left">${left >= 0 ? 'осталось ' + fmt(left) + ' ккал' : 'сверх цели ' + fmt(-left) + ' ккал'}</p>` : ''}
    <div class="fz-ms">${fBar('Белки', x.p, tg && tg.protein, 'г')}${fBar('Жиры', x.f, tg && tg.fat, 'г')}${fBar('Углеводы', x.c, tg && tg.carbs, 'г')}</div>
    <p class="fz-note">${x.n ? `≈ по таблице и оценкам${x.est ? ` · ${x.est} ${plural(x.est, 'блюдо', 'блюда', 'блюд')} без КБЖУ — оценю при разборе` : ''}` : 'Пока ничего не записано.'}${wk ? ` · за 7 дней в среднем ${fmt(Math.round(wk.kcal))} ккал, белок ${Math.round(wk.p)} г (${wk.days} ${plural(wk.days, 'день', 'дня', 'дней')})` : ''}</p>
  </div>`;
}
// частое: что Олег ест в этот приём пищи за последний месяц
function foodFav(meal) {
  const cnt = {}, days = S.meals.days || {}, from = addDays(today(), -45);
  Object.keys(days).filter(d => d >= from).forEach(d => (Array.isArray(days[d][meal]) ? days[d][meal] : []).forEach(e => { const id = entryId(e); if (recipeById(id)) cnt[id] = (cnt[id] || 0) + 1; }));
  return Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, 8).map(recipeById);
}
function foodQuickHtml() {
  const meal = S.fqMeal || mealByTime(), fav = foodFav(meal);
  return `<div class="fq">
    <div class="chips fq-meals">${MEALS.map(([k, l]) => `<button type="button" class="chip-btn" data-action="fq-meal" data-meal="${k}" aria-pressed="${k === meal}">${l}</button>`).join('')}</div>
    <div class="form-row"><input id="fq-text" placeholder="Что съел? борщ, 2 яйца, гречка 200 г" autocomplete="off" enterkeyhint="done" value="${esc(S.fqText || '')}"><button type="button" class="btn study" data-action="fq-add">Добавить</button></div>
    <div id="fq-prev" class="fq-prev">${fqPrevHtml(S.fqText || '')}</div>
    <div class="fq-acts"><label class="btn sm file-btn">${ico('scan')}Штрихкод<input type="file" accept="image/*" capture="environment" id="fq-code"></label><label class="btn sm file-btn">Фото еды<input type="file" accept="image/*" data-food-photo="${meal}"></label><button type="button" class="btn sm" data-action="meal-pick" data-meal="${meal}">Из моих блюд</button></div>
    ${fav.length ? `<div class="fq-fav"><span class="fq-fl">Часто на ${MEAL_GEN[meal]}:</span>${fav.map(r => { const n = dishNums(r); return `<button type="button" class="chip-btn" data-action="fq-fav" data-id="${esc(r.id)}">${esc(r.title)}${n ? ` <small>${Math.round(n.kcal)}</small>` : ''}</button>`; }).join('')}</div>` : ''}
  </div>`;
}
// разбор строки «борщ, 2 яйца, гречка 200 г» → блюда и порции
function fqItems(text) {
  const raw = String(text || '').split(/,(?!\d)|[;\n+]|\s+и\s+|\.(?:\s+|$)/i).map(s => s.trim()).filter(s => s && /[а-яёa-z]/i.test(s));
  return raw.map(s => {
    const t = foodGuess(s), clean = cap1(s.replace(/\s{2,}/g, ' '));
    if (t && t.parts.length === 1 && t.qty) {
      const f = t.parts[0].f, name = f[0];
      const ex = S.recipes.find(r => norm(r.title) === norm(name));
      const one = foodGuess(name), portion = ex && dishNums(ex) && dishNums(ex).g || (one && one.g) || f[6];
      const entry = t.qty.g ? { g: t.qty.g } : t.qty.n && f[7] && Math.abs(portion - f[7]) < 1 ? { x: t.qty.n } : { g: t.g };
      return { name, entry, nums: t, raw: s };
    }
    return { name: clean, entry: null, nums: t, raw: s };
  });
}
function fqPrevHtml(text) {
  const it = fqItems(text); if (!it.length) return '';
  return it.map(x => {
    const ex = S.recipes.find(r => norm(r.title) === norm(x.name)), n = ex && !x.entry ? dishNums(ex) : null, v = n || (x.nums && { kcal: x.nums.kcal, protein: x.nums.p, fat: x.nums.f, carbs: x.nums.c, g: x.nums.g });
    return `<div class="fq-it${v ? '' : ' est'}"><span>${esc(x.name)}${x.entry ? ` <small>${x.entry.g ? x.entry.g + ' г' : '× ' + String(x.entry.x).replace('.', ',')}</small>` : v && v.g ? ` <small>${Math.round(v.g)} г</small>` : ''}</span><span>${v ? `${Math.round(v.kcal)} ккал · Б ${Math.round(v.protein)} Ж ${Math.round(v.fat || 0)} У ${Math.round(v.carbs || 0)}` : 'нет в таблице — оценю при разборе'}</span></div>`;
  }).join('');
}
async function addFoodText(meal, text) {
  const it = fqItems(text);
  if (!it.length) { toast('Напиши, что съел'); return false; }
  const d = S.foodDate, fresh = [], patch = [], entries = [];
  for (const x of it) {
    let r = S.recipes.find(y => norm(y.title) === norm(x.name)) || fresh.find(y => norm(y.title) === norm(x.name));
    if (!r) { r = dishNumsFor({ id: 'd' + rid().slice(0, 10), title: x.name, kind: 'simple', meals: [meal], added: today() }, x.entry ? x.name : x.raw); fresh.push(r); }
    else if (isSimple(r) && !r.kcal && !r.protein && !r.est && !r.draft) patch.push(r.id);
    entries.push(x.entry ? Object.assign({ id: r.id }, x.entry) : r.id);
  }
  let ok = true;
  if (fresh.length || patch.length) ok = await writeRecipes(list => {
    fresh.forEach(r => { if (!list.some(y => y.id === r.id)) list.push(r); });
    patch.forEach(id => { const r = list.find(y => y.id === id); if (r && !r.kcal && !r.protein) dishNumsFor(r); });
  }, `Еда: ${[...fresh.map(r => r.title), ...patch.map(id => (recipeById(id) || {}).title)].join(', ').slice(0, 60)}${fresh.some(r => r.est) ? ' (КБЖУ оценит ИИ)' : ''}`);
  if (ok) ok = await writeMeals(days => { const day = days[d] = days[d] || {}; const arr = day[meal] = Array.isArray(day[meal]) ? day[meal] : []; entries.forEach(e => arr.push(e)); stampMeal(day, meal); }, `Еда ${d}: ${MEAL_NAME[meal]} — ${it.map(x => x.name).join(', ').slice(0, 60)}`);
  if (ok) toast(`${MEAL_NAME[meal]}: ${it.map(x => x.name).join(', ')}`.slice(0, 90));
  return ok;
}
// порция записи: ½, 1, 1½, 2 или граммы
function openPortion(meal, idx) {
  const day = (S.meals.days || {})[S.foodDate] || {}, e = (day[meal] || [])[idx], r = e && recipeById(entryId(e)); if (!r) return;
  const o = typeof e === 'object' ? e : {}, n = dishNums(r);
  S.cur = { type: 'portion', meal, idx, id: r.id };
  openSheet(`<h2 class="sh-title">${esc(r.title)}</h2>
    <p class="sh-meta">${MEAL_NAME[meal]} · ${esc(dayName(S.foodDate).toLowerCase())}, ${dm(S.foodDate)}${n ? ` · порция ≈ ${Math.round(n.kcal)} ккал${n.g ? ', ' + Math.round(n.g) + ' г' : ''}` : ''}</p>
    <span class="fld">Сколько съел</span>
    <div class="chips">${[0.5, 1, 1.5, 2, 3].map(x => `<button type="button" class="chip-btn" data-action="portion-x" data-x="${x}" aria-pressed="${!o.g && (Number(o.x) || 1) === x}">${x === 0.5 ? '½' : x === 1.5 ? '1½' : x} порц.</button>`).join('')}</div>
    ${n && n.g ? `<label class="fld" for="pt-g">Или граммы</label><div class="form-row"><input id="pt-g" type="number" inputmode="numeric" min="1" max="3000" value="${o.g || ''}" placeholder="${Math.round(n.g)}"><button type="button" class="btn" data-action="portion-g">Сохранить</button></div>` : ''}
    ${n ? `<p class="note">${n.src === 'table' ? 'КБЖУ — по таблице продуктов, примерно.' : n.src === 'off' ? 'КБЖУ — с упаковки (Open Food Facts).' : n.src === 'manual' ? 'КБЖУ — с упаковки.' : 'КБЖУ — оценка ИИ, примерно.'} Порцию по умолчанию можно поменять в самом блюде.</p>` : '<p class="note">КБЖУ пока нет — оценю при разборе.</p>'}
    <div class="sh-acts"><button type="button" class="btn block" data-action="recipe" data-id="${esc(r.id)}">Открыть блюдо</button></div>`);
}
async function portionSave(patch) {
  const c = S.cur; if (!c || c.type !== 'portion') return;
  const ok = await writeMeals(days => {
    const day = days[S.foodDate], arr = day && day[c.meal]; if (!Array.isArray(arr) || entryId(arr[c.idx]) !== c.id) return;
    const e = { id: c.id }; if (patch.g) e.g = patch.g; else if (patch.x && patch.x !== 1) e.x = patch.x;
    arr[c.idx] = e.g || e.x ? e : c.id;
  }, `Еда ${S.foodDate}: порция — ${(recipeById(c.id) || {}).title || ''}`);
  if (ok) { sheetDone(); toast('Порция сохранена'); }
}
// цели на день
function openFoodTargets() {
  const t = foodTargets() || {}, lw = lastWeight(), w = lw || (((S.config || {}).food || {}).kg ? { kg: (S.config || {}).food.kg } : null);
  S.cur = { type: 'ftg', goal: (((S.config || {}).food || {}).goal) || 'keep' };
  openSheet(`<h2 class="sh-title">Цели по еде на день</h2>
    <div class="ftg-grid">${[['kcal', 'Ккал'], ['protein', 'Белки, г'], ['fat', 'Жиры, г'], ['carbs', 'Углеводы, г']].map(([k, l]) => `<label class="fld" for="ftg-${k}">${l}</label><input id="ftg-${k}" type="number" inputmode="numeric" min="0" max="9000" value="${t[k] || ''}">`).join('')}</div>
    <h3 class="sec">Подобрать по весу</h3>
    <div class="form-row"><input id="ftg-w" type="number" inputmode="decimal" min="30" max="250" placeholder="вес, кг" value="${w ? w.kg : ''}"><button type="button" class="btn" data-action="ftg-calc">Подобрать</button></div>
    <div class="chips">${[['cut', 'Сбросить'], ['keep', 'Держать'], ['gain', 'Набрать']].map(([k, l]) => `<button type="button" class="chip-btn" data-action="ftg-goal" data-goal="${k}" aria-pressed="${S.cur.goal === k}">${l}</button>`).join('')}</div>
    <p class="note">Прикидка для тренирующегося 4–5 раз в неделю: держать — ~32 ккал на кг, сбросить — на 15% меньше, набрать — на 10% больше; белок 1,8–2 г на кг, жиры ~0,9 г на кг, остальное — углеводы. Точнее подстроишь по весу за 2–3 недели.</p>
    <div class="sh-acts"><button type="button" class="btn primary block" data-action="ftg-save">Сохранить</button></div>`);
}
function ftgCalc() {
  const kg = numOrNull(($('#ftg-w') || {}).value); if (!kg || kg < 30) { toast('Впиши вес'); return; }
  const g = (S.cur && S.cur.goal) || 'keep', kcal = Math.round(kg * 32 * (g === 'cut' ? 0.85 : g === 'gain' ? 1.1 : 1) / 10) * 10;
  const p = Math.round(kg * (g === 'cut' ? 2 : 1.8)), f = Math.round(kg * 0.9), c = Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4));
  [['kcal', kcal], ['protein', p], ['fat', f], ['carbs', c]].forEach(([k, v]) => { const el = $('#ftg-' + k); if (el) el.value = v; });
}
async function ftgSave(btn) {
  const v = k => { const n = numOrNull(($('#ftg-' + k) || {}).value); return n && n > 0 ? Math.round(n) : null; };
  const t = { kcal: v('kcal'), protein: v('protein'), fat: v('fat'), carbs: v('carbs') };
  if (!t.kcal) { toast('Впиши калории'); return; }
  Object.keys(t).forEach(k => { if (t[k] == null) delete t[k]; });
  busy(btn, true);
  const kg = numOrNull(($('#ftg-w') || {}).value);
  const ok = await writeConfig(c => { c.food = c.food || {}; c.food.targets = t; c.food.goal = (S.cur && S.cur.goal) || 'keep'; if (kg && kg >= 30) c.food.kg = kg; }, `Еда: цели — ${t.kcal} ккал, белок ${t.protein || '—'} г`);
  busy(btn, false);
  if (ok) { sheetDone(); toast('Цели сохранены'); }
}
/* ---------- штрихкод: фото упаковки → EAN-13/EAN-8 → КБЖУ из Open Food Facts ----------
   На Android есть встроенный распознаватель (BarcodeDetector), на iPhone его нет — тогда свой разбор по строкам фото.
   В Open Food Facts уходит только номер штрихкода. Продукт сохраняется в «Мои блюда» (code) — второй раз без сети. */
const EAN_L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map(s => s.split('').map(Number));
const EAN_G = EAN_L.map(p => p.slice().reverse());
const EAN_FIRST = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
function eanCheck(code) { const d = code.split('').map(Number), n = d.length; let s = 0; for (let k = 0; k < n - 1; k++) s += d[n - 2 - k] * (k % 2 ? 1 : 3); return (10 - s % 10) % 10 === d[n - 1]; }
function eanDigit(ws, i, tabs) {
  const w = [ws[i], ws[i + 1], ws[i + 2], ws[i + 3]], T = w[0] + w[1] + w[2] + w[3]; let best = null;
  tabs.forEach((tab, ti) => tab.forEach((p, dg) => { let e = 0; for (let k = 0; k < 4; k++) e += Math.abs(w[k] * 7 / T - p[k]); if (!best || e < best.e) best = { d: dg, e, t: ti }; }));
  return best && best.e < 1.4 ? Object.assign(best, { T }) : null;
}
const near = (a, b, tol) => a > b * (1 - tol) && a < b * (1 + tol);
// ws — ширины полос по очереди (чётные индексы от start — тёмные)
function eanFromRuns(ws, start) {
  const out = [];
  for (let i = start; i + 43 <= ws.length; i += 2) {
    const m = (ws[i] + ws[i + 1] + ws[i + 2]) / 3;
    if (m < 0.7 || Math.max(ws[i], ws[i + 1], ws[i + 2]) > Math.min(ws[i], ws[i + 1], ws[i + 2]) * 2.6) continue;
    if (i > 0 && ws[i - 1] < m * 2.5) continue; // перед штрихкодом — светлое поле
    // EAN-13: 3 + 6×4 + 5 + 6×4 + 3
    if (i + 59 <= ws.length) {
      let ok = true, par = '', code = '';
      for (let k = 0; k < 6 && ok; k++) { const r = eanDigit(ws, i + 3 + 4 * k, [EAN_L, EAN_G]); if (!r || !near(r.T, 7 * m, 0.45)) ok = false; else { code += r.d; par += r.t ? 'G' : 'L'; } }
      const mid = ok && ws.slice(i + 27, i + 32).reduce((a, b) => a + b, 0);
      if (ok && near(mid, 5 * m, 0.5)) {
        for (let k = 0; k < 6 && ok; k++) { const r = eanDigit(ws, i + 32 + 4 * k, [EAN_L]); if (!r || !near(r.T, 7 * m, 0.45)) ok = false; else code += r.d; }
        const f = EAN_FIRST.indexOf(par);
        if (ok && f >= 0 && eanCheck(f + code)) out.push(f + code);
      }
    }
    // EAN-8: 3 + 4×4 + 5 + 4×4 + 3
    let ok = true, code = '';
    for (let k = 0; k < 4 && ok; k++) { const r = eanDigit(ws, i + 3 + 4 * k, [EAN_L]); if (!r || !near(r.T, 7 * m, 0.45)) ok = false; else code += r.d; }
    const mid = ok && ws.slice(i + 19, i + 24).reduce((a, b) => a + b, 0);
    if (ok && near(mid, 5 * m, 0.5)) {
      for (let k = 0; k < 4 && ok; k++) { const r = eanDigit(ws, i + 24 + 4 * k, [EAN_L]); if (!r || !near(r.T, 7 * m, 0.45)) ok = false; else code += r.d; }
      const end = ok && ws.slice(i + 40, i + 43);
      if (ok && eanCheck(code) && end.length === 3 && end.every(x => near(x, m, 0.6)) && (ws.length <= i + 43 || ws[i + 43] > m * 2.5)) out.push(code);
    }
  }
  return out;
}
// края полос по перепадам яркости — держится на размытом фото лучше, чем порог
function eanEdges(px) {
  const n = px.length, sm = new Float32Array(n);
  for (let k = 0; k < n; k++) sm[k] = (px[Math.max(0, k - 1)] + 2 * px[k] + px[Math.min(n - 1, k + 1)]) / 4;
  const g = new Float32Array(n); let mx = 0;
  for (let k = 1; k < n - 1; k++) { g[k] = sm[k + 1] - sm[k - 1]; if (Math.abs(g[k]) > mx) mx = Math.abs(g[k]); }
  const thr = mx * 0.1, ed = [];
  for (let k = 2; k < n - 2; k++) {
    const v = g[k]; if (Math.abs(v) < thr) continue;
    if (v < 0 ? !(v <= g[k - 1] && v < g[k + 1]) : !(v >= g[k - 1] && v > g[k + 1])) continue;
    const a = g[k - 1], c = g[k + 1], den = a - 2 * v + c, pos = k + (den ? 0.5 * (a - c) / den : 0);
    const last = ed[ed.length - 1];
    if (last && (last.v < 0) === (v < 0)) { if (Math.abs(v) > Math.abs(last.v)) ed[ed.length - 1] = { p: pos, v }; continue; }
    ed.push({ p: pos, v });
  }
  let i0 = ed.findIndex(e => e.v < 0); if (i0 < 0) return [];
  const ws = []; for (let k = i0 + 1; k < ed.length; k++) ws.push(ed[k].p - ed[k - 1].p);
  return eanFromRuns(ws, 0).concat(eanFromRuns(ws.slice().reverse(), ws.length % 2 ? 0 : 1));
}
function eanLine(px) {
  const n = px.length, out = eanEdges(px);
  const pre = new Float64Array(n + 1); for (let k = 0; k < n; k++) pre[k + 1] = pre[k] + px[k];
  let mn = 255, mx = 0; for (let k = 0; k < n; k++) { if (px[k] < mn) mn = px[k]; if (px[k] > mx) mx = px[k]; }
  if (mx - mn < 40) return out;
  for (const win of [Math.max(12, n >> 3), Math.max(8, n >> 5), Math.max(6, n >> 6), 0]) {
    const bits = new Uint8Array(n);
    for (let k = 0; k < n; k++) {
      let th = (mn + mx) / 2;
      if (win) { const a = Math.max(0, k - win), b = Math.min(n, k + win); th = (pre[b] - pre[a]) / (b - a); }
      bits[k] = px[k] < th - 3 ? 1 : 0;
    }
    const ws = [], col = [];
    for (let k = 0; k < n;) { let j = k; while (j < n && bits[j] === bits[k]) j++; ws.push(j - k); col.push(bits[k]); k = j; }
    const s0 = col[0] === 1 ? 0 : 1;
    eanFromRuns(ws, s0).forEach(c => out.push(c));
    const rws = ws.slice().reverse(), rcol = col.slice().reverse();
    eanFromRuns(rws, rcol[0] === 1 ? 0 : 1).forEach(c => out.push(c));
  }
  return out;
}
async function decodeBarcode(file) {
  const bmp = await createImageBitmap(file);
  if ('BarcodeDetector' in window) {
    try { const r = await new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] }).detect(bmp); if (r && r[0] && r[0].rawValue) return r[0].rawValue; } catch (_) { /* свой разбор ниже */ }
  }
  const votes = {};
  for (const side of [1600, 3000, 900]) {
    const sc = Math.min(1, side / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * sc), h = Math.round(bmp.height * sc);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bmp, 0, 0, w, h);
    const im = cx.getImageData(0, 0, w, h).data, lum = new Float32Array(w * h);
    for (let k = 0, j = 0; k < lum.length; k++, j += 4) lum[k] = im[j] * 0.299 + im[j + 1] * 0.587 + im[j + 2] * 0.114;
    for (let f = 0.12; f <= 0.88; f += 0.04) {
      const y = Math.round(h * f), row = new Float32Array(w);
      for (let x = 0; x < w; x++) row[x] = (lum[(y - 2) * w + x] + lum[(y - 1) * w + x] + lum[y * w + x] + lum[(y + 1) * w + x] + lum[(y + 2) * w + x]) / 5;
      eanLine(row).forEach(c => { votes[c] = (votes[c] || 0) + 1; });
      const xx = Math.round(w * f), col = new Float32Array(h);
      for (let y2 = 0; y2 < h; y2++) col[y2] = (lum[y2 * w + xx - 2] + lum[y2 * w + xx - 1] + lum[y2 * w + xx] + lum[y2 * w + xx + 1] + lum[y2 * w + xx + 2]) / 5;
      eanLine(col).forEach(c => { votes[c] = (votes[c] || 0) + 1; });
    }
    if (Object.keys(votes).length) break;
  }
  // EAN-8 короткий — случайное совпадение возможно: верим ему, только если прочитался хотя бы дважды и нет EAN-13
  const ks = Object.keys(votes).filter(c => c.length === 13 || votes[c] >= 2).sort((a, b) => (b.length - a.length) || votes[b] - votes[a]);
  return ks[0] || null;
}
async function offLookup(code) {
  let r;
  try { r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_ru,brands,nutriments,serving_quantity,product_quantity,quantity`, { cache: 'no-store', referrerPolicy: 'no-referrer' }); }
  catch (_) { const e = new Error('offline'); e.code = 'offline'; throw e; }
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('http ' + r.status);
  const j = await r.json(), p = j && j.product; if (!p || j.status === 0) return null;
  const n = p.nutriments || {}, num = v => v == null || v === '' || !isFinite(Number(v)) ? null : r1(v);
  const kcal = num(n['energy-kcal_100g']) != null ? num(n['energy-kcal_100g']) : n.energy_100g != null ? r1(n.energy_100g / 4.184) : null;
  return { code, title: String(p.product_name_ru || p.product_name || '').trim(), brand: String(p.brands || '').split(',')[0].trim(), per100: { kcal, p: num(n.proteins_100g), f: num(n.fat_100g), c: num(n.carbohydrates_100g) }, serving: num(p.serving_quantity), pack: num(p.product_quantity) };
}
async function scanCode(file) {
  setSync('читаю штрихкод…');
  let code = null;
  try { code = await decodeBarcode(file); } catch (_) { code = null; }
  setSync(syncLabel());
  if (!code) { openProduct({ code: '', notFound: false, failed: true }); return; }
  await productByCode(code);
}
async function productByCode(code) {
  code = String(code || '').replace(/\D/g, '');
  if (code.length < 8) { toast('Штрихкод — 8 или 13 цифр под полосками'); return; }
  const mine = S.recipes.find(r => r.code === code);
  if (mine) { openProduct({ code, dish: mine }); return; }
  setSync('ищу продукт…');
  let p = null, err = '';
  try { p = await offLookup(code); } catch (e) { err = e.code === 'offline' ? 'нет связи' : 'база продуктов не ответила'; }
  setSync(syncLabel());
  openProduct(p && p.per100.kcal != null ? p : { code, notFound: !err, err, title: p ? p.title : '', brand: p ? p.brand : '' });
}
function openProduct(p) {
  const meal = S.fqMeal || mealByTime(), d = p.dish;
  const per = d ? (d.per100 || (d.g ? { kcal: r1(d.kcal / d.g * 100), p: r1(d.protein / d.g * 100), f: r1((d.fat || 0) / d.g * 100), c: r1((d.carbs || 0) / d.g * 100) } : null)) : p.per100;
  const g = d ? (d.g || 100) : (p.serving && p.serving <= 600 ? p.serving : p.pack && p.pack <= 600 ? p.pack : 100);
  S.cur = { type: 'product', p, meal };
  const head = p.failed ? '<h2 class="sh-title">Штрихкод не прочитался</h2><p class="note">Сфотографируй ближе и ровнее, чтобы полоски были чёткими и на весь кадр, — или впиши цифры под ними.</p>'
    : `<h2 class="sh-title">${esc(d ? d.title : p.title || 'Продукт')}</h2><p class="sh-meta">${esc([d ? d.brand : p.brand, 'штрихкод ' + p.code].filter(Boolean).join(' · '))}</p>`;
  const known = per && per.kcal != null;
  openSheet(`${head}
    ${p.failed || p.err ? `<label class="fld" for="pr-code">Цифры штрихкода</label><div class="form-row"><input id="pr-code" inputmode="numeric" placeholder="4600000000000" value="${esc(p.code || '')}"><button type="button" class="btn" data-action="pr-find">Найти</button></div>${p.err ? `<p class="note">Не нашёл: ${esc(p.err)}. Попробуй ещё раз или впиши с упаковки ниже.</p>` : ''}` : ''}
    ${known ? `<div class="macro"><span class="chip">${esc(String(per.kcal).replace('.', ','))} ккал</span><span class="chip">Б ${esc(String(per.p ?? '—').replace('.', ','))}</span><span class="chip">Ж ${esc(String(per.f ?? '—').replace('.', ','))}</span><span class="chip">У ${esc(String(per.c ?? '—').replace('.', ','))}</span><span class="m">на 100 г</span></div>`
      : !p.failed ? `<p class="note">${p.notFound ? 'В базе Open Food Facts этого продукта нет.' : ''} Впиши КБЖУ с упаковки (на 100 г) — запомню, в следующий раз найдётся сразу.</p>` : ''}
    ${!known && !p.failed ? `<label class="fld" for="pr-title">Название</label><input id="pr-title" value="${esc(p.title || '')}" placeholder="Например: творог Простоквашино 5%">
      <div class="ftg-grid">${[['kcal', 'Ккал'], ['p', 'Белки'], ['f', 'Жиры'], ['c', 'Углеводы']].map(([k, l]) => `<label class="fld" for="pr-${k}">${l} / 100 г</label><input id="pr-${k}" type="number" inputmode="decimal" min="0" max="900">`).join('')}</div>` : ''}
    ${!p.failed ? `<label class="fld" for="pr-g">Сколько съел, г</label><input id="pr-g" type="number" inputmode="numeric" min="1" max="3000" value="${Math.round(g)}">
      <div class="chips">${MEALS.map(([k, l]) => `<button type="button" class="chip-btn" data-action="pr-meal" data-meal="${k}" aria-pressed="${k === meal}">${l}</button>`).join('')}</div>
      <div class="sh-acts"><button type="button" class="btn primary block" data-action="pr-save">Добавить в «${MEAL_NAME[meal]}»</button></div>
      ${!d && known ? '<p class="note">Данные — Open Food Facts (открытая база, бывают неточности).</p>' : ''}` : ''}`);
}
async function productSave(btn) {
  const c = S.cur; if (!c || c.type !== 'product') return;
  const p = c.p, d = p.dish, g = numOrNull(($('#pr-g') || {}).value);
  if (!g || g <= 0) { toast('Впиши, сколько граммов'); return; }
  let per = d ? null : p.per100, title = d ? d.title : p.title, src = 'off';
  if (!d && (!per || per.kcal == null)) {
    const v = k => numOrNull(($('#pr-' + k) || {}).value);
    per = { kcal: v('kcal'), p: v('p'), f: v('f'), c: v('c') }; title = (($('#pr-title') || {}).value || '').trim(); src = 'manual';
    if (per.kcal == null) { toast('Впиши калории на 100 г'); return; }
    if (!title) { toast('Впиши название'); return; }
  }
  const id = d ? d.id : 'p' + rid().slice(0, 10), meal = c.meal;
  busy(btn, true);
  let ok = true;
  if (!d) {
    const base = 100, rec = { id, title: cap1(title || 'Продукт ' + p.code), kind: 'simple', code: p.code, per100: per, g: base, kcal: r1(per.kcal), protein: r1(per.p), fat: r1(per.f), carbs: r1(per.c), src, meals: [meal], added: today() };
    if (p.brand) rec.brand = p.brand;
    ok = await writeRecipes(list => { if (!list.some(x => x.code === p.code)) list.push(rec); }, `Еда: продукт «${rec.title}» (штрихкод)`);
  }
  if (ok) ok = await writeMeals(days => { const day = days[S.foodDate] = days[S.foodDate] || {}; (day[meal] = Array.isArray(day[meal]) ? day[meal] : []).push({ id: (S.recipes.find(x => x.code === p.code) || { id }).id, g: Math.round(g) }); stampMeal(day, meal); }, `Еда ${S.foodDate}: ${MEAL_NAME[meal]} — ${title} ${Math.round(g)} г`);
  busy(btn, false);
  if (ok) { sheetDone(); toast(`${MEAL_NAME[meal]}: ${title}, ${Math.round(g)} г`); }
}

function hydrateImages(root) {
  if (!root || !GH.cred) return;
  root.querySelectorAll('img[data-gh]').forEach(async img => {
    if (img.getAttribute('src')) return;
    const p = img.dataset.gh;
    try { S.img[p] = S.img[p] || GH.blob(p); img.src = await S.img[p]; }
    catch (_) { delete S.img[p]; img.alt = 'фото не загрузилось'; }
  });
}
function dishCard(r, action, extra) {
  return `<button type="button" class="dish card-like" data-action="${action}" data-id="${esc(r.id)}"${extra || ''}>${thumbHtml(r)}<span class="rb"><span class="t">${esc(r.title)}</span><span class="m">${esc(recipeMeta(r))}</span></span></button>`;
}
function renderFood() {
  const d = S.foodDate;
  $('#food-label').textContent = dayName(d) + ', ' + dm(d);
  const box = $('#food-day'), list = $('#food-recipes');
  if (!S.ready) { box.innerHTML = bannerHtml(); list.innerHTML = ''; return; }
  const day = (S.meals.days || {})[d] || {};
  const keepFocus = document.activeElement && document.activeElement.id === 'fq-text';
  if (keepFocus) S.fqText = document.activeElement.value;
  box.innerHTML = foodSumHtml(d) + foodQuickHtml() + '<div class="meals">' + MEALS.map(([k, l]) => {
    const ents = Array.isArray(day[k]) ? day[k] : [];
    let sum = 0;
    const rows = ents.map((e, idx) => {
      const r = recipeById(entryId(e));
      if (!r) return '';
      const v = entryNums(e); if (v) sum += v.kcal;
      const meta = v ? `≈ ${Math.round(v.kcal)} ккал · Б ${Math.round(v.protein)}${v.fat != null ? ' Ж ' + Math.round(v.fat) : ''}${v.carbs != null ? ' У ' + Math.round(v.carbs) : ''}` : r.draft ? 'фото — разберу' : r.est ? 'КБЖУ оценю при разборе' : recipeMeta(r);
      return `<div class="dish-row"><button type="button" class="dish" data-action="recipe" data-id="${esc(r.id)}">${thumbHtml(r)}<span class="rb"><span class="t">${esc(r.title)}</span><span class="m">${esc(meta)}</span></span></button><button type="button" class="pt-btn" data-action="meal-portion" data-meal="${k}" data-idx="${idx}" aria-label="Порция">${esc(portionLabel(e))}</button><button type="button" class="icon-btn sm" data-action="meal-remove" data-meal="${k}" data-idx="${idx}" aria-label="Убрать из: ${l}">×</button></div>`;
    }).join('');
    return `<div class="meal"><div class="meal-h"><b>${l}${sum ? ` <small class="meal-k">${fmt(Math.round(sum))} ккал</small>` : ''}</b><span class="acts"><button type="button" class="btn sm" data-action="meal-pick" data-meal="${k}">+ Добавить</button></span></div>${rows || '<p class="empty-day">Ничего не записано</p>'}</div>`;
  }).join('') + '</div>';
  if (keepFocus) { const el = $('#fq-text'); if (el) { el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (_) {} } }
  const all = S.recipes.slice().sort((a, b) => (a.title || '').localeCompare(b.title || '', 'ru'));
  const combos = all.filter(isCombo), recipes = all.filter(r => !isCombo(r) && !isSimple(r)), simple = all.filter(r => isSimple(r) && !r.code), prods = all.filter(r => r.code);
  list.innerHTML = (combos.length ? `<h3 class="sec">Составные</h3><div class="stack">${combos.map(r => dishCard(r, 'recipe')).join('')}</div>` : '')
    + `<h3 class="sec">С рецептом</h3>` + (recipes.length ? `<div class="stack">${recipes.map(r => dishCard(r, 'recipe')).join('')}</div>` : '<p class="note">Рецептов пока нет.</p>')
    + (prods.length ? `<h3 class="sec">Продукты по штрихкоду</h3><div class="stack">${prods.map(r => dishCard(r, 'recipe')).join('')}</div>` : '')
    + (simple.length ? `<h3 class="sec">Без рецепта</h3><div class="stack">${simple.map(r => dishCard(r, 'recipe')).join('')}</div>` : '');
  hydrateImages($('#tab-food'));
}
function openMealPick(meal) {
  const byNew = (a, b) => (b.added || '') < (a.added || '') ? -1 : (b.added || '') > (a.added || '') ? 1 : (a.title || '').localeCompare(b.title || '', 'ru');
  const fit = S.recipes.filter(r => Array.isArray(r.meals) && r.meals.includes(meal)).sort((a, b) => (isCombo(b) - isCombo(a)) || byNew(a, b));
  const rest = S.recipes.filter(r => !fit.includes(r)).sort(byNew);
  S.cur = { type: 'meal', meal, sel: [] };
  openSheet(`<h2 class="sh-title">${MEAL_NAME[meal]} · ${esc(dayName(S.foodDate).toLowerCase())}, ${dm(S.foodDate)}</h2>
    <label class="fld" for="mp-name">Просто название — без рецепта</label>
    <div class="form-row"><input id="mp-name" placeholder="Например: борщ, котлета с пюре, компот" autocomplete="off"><button type="button" class="btn study" data-action="meal-quick" data-meal="${meal}">Добавить</button></div>
    
    <div class="sh-acts two"><button type="button" class="btn" data-action="combo-new" data-meal="${meal}">+ Составное</button><button type="button" class="btn" data-action="rc-new" data-meal="${meal}">+ Рецепт</button></div>
    <p class="note">Отметь всё, что ел, и нажми «Добавить».</p>
    ${fit.length ? `<h3 class="sec">Для: ${MEAL_GEN[meal]}</h3><div class="stack">${fit.map(r => dishCard(r, 'meal-sel', ` data-meal="${meal}"`)).join('')}</div>` : ''}
    ${rest.length ? `<h3 class="sec">${fit.length ? 'Остальные' : 'Все блюда'}</h3><div class="stack">${rest.map(r => dishCard(r, 'meal-sel', ` data-meal="${meal}"`)).join('')}</div>` : ''}
    <div class="mp-bar" id="mp-bar" hidden><button type="button" class="btn study block" data-action="meal-add-sel" data-meal="${meal}">Добавить</button></div>`);
  hydrateImages($('#sheet-body'));
}
function openCombo(id, meal) {
  const r = id ? recipeById(id) : null;
  const sel = new Set(r ? (r.parts || []) : []);
  const pool = S.recipes.filter(x => !isCombo(x)).sort((a, b) => (a.title || '').localeCompare(b.title || '', 'ru'));
  S.cur = { type: 'combo', id: r ? r.id : null, meal: meal || null, parts: sel, meals: new Set(r ? (r.meals || []) : (meal ? [meal] : ['lunch', 'dinner'])) };
  openSheet(`<h2 class="sh-title">${r ? 'Изменить составное блюдо' : 'Составное блюдо'}</h2>
    
    <span class="fld">Из чего (нажми, чтобы выбрать)</span>
    <div class="chips" id="cb-parts">${pool.map(x => `<button type="button" class="chip-btn" data-action="combo-part" data-id="${esc(x.id)}" aria-pressed="${sel.has(x.id)}">${esc(x.title)}</button>`).join('') || '<span class="note">Пока нет ни одной части — впиши их ниже.</span>'}</div>
    <label class="fld" for="cb-new">Новые части — через запятую</label><input id="cb-new" placeholder="Например: гречка, курица" autocomplete="off">
    <label class="fld" for="cb-title">Название (необязательно)</label><input id="cb-title" value="${esc(r ? r.title : '')}" placeholder="Соберётся само: «Гречка с курицей»">
    <span class="fld">Когда подходит</span><div class="chips">${MEALS.map(([k, l]) => `<button type="button" class="chip-btn" data-action="combo-meal" data-meal="${k}" aria-pressed="${S.cur.meals.has(k)}">${l}</button>`).join('')}</div>
    <div class="sh-acts"><button type="button" class="btn primary block" data-action="combo-save">${r ? 'Сохранить' : meal ? 'Сохранить и добавить в «' + MEAL_NAME[meal] + '»' : 'Сохранить'}</button>${r ? '<button type="button" class="btn danger block" data-action="rc-del">Удалить составное блюдо</button>' : ''}</div>`);
}
function comboTitle(parts) {
  const t = parts.map(p => p.title);
  if (!t.length) return 'Составное блюдо';
  if (t.length === 1) return t[0];
  const low = t.slice(1).map(x => x.toLowerCase());
  const inst = w => w.replace(/а$/, 'ой').replace(/я$/, 'ей').replace(/ка$/, 'кой');
  return t.length === 2 ? `${t[0]} с ${inst(low[0])}` : `${t[0]} + ${low.join(' + ')}`;
}
async function comboSave(btn) {
  const c = S.cur; if (!c || c.type !== 'combo') return;
  const fresh = [];
  const newIds = ensureDishes(splitNames($('#cb-new').value), null, fresh);
  fresh.forEach(f => { f.meals = Array.from(c.meals); });
  const partIds = Array.from(new Set(Array.from(c.parts).concat(newIds)));
  if (partIds.length < 2) { toast('Выбери или впиши хотя бы две части'); return; }
  const parts = partIds.map(id => recipeById(id) || fresh.find(f => f.id === id)).filter(Boolean);
  const title = ($('#cb-title').value || '').trim() || comboTitle(parts);
  const id = c.id || 'c' + rid().slice(0, 10);
  busy(btn, true);
  let ok = await writeRecipes(list => {
    fresh.forEach(f => { if (!list.some(x => x.id === f.id)) list.push(f); });
    const k = list.findIndex(x => x.id === id);
    const rec = Object.assign(k >= 0 ? list[k] : { id, added: today() }, { title, kind: 'combo', parts: partIds, meals: Array.from(c.meals) });
    if (k < 0) list.push(rec);
  }, `Еда: составное блюдо «${title}»`);
  if (ok && c.meal && !c.id) ok = await writeMeals(days => { const d = S.foodDate, day = days[d] = days[d] || {}; (day[c.meal] = Array.isArray(day[c.meal]) ? day[c.meal] : []).push(id); stampMeal(day, c.meal); }, `Еда ${S.foodDate}: ${MEAL_NAME[c.meal]} — ${title}`);
  busy(btn, false);
  if (ok) { sheetDone(); toast(c.meal && !c.id ? `${MEAL_NAME[c.meal]}: ${title}` : 'Сохранено'); }
}
function openRecipe(id) {
  const r = recipeById(id); if (!r) return;
  S.cur = { type: 'recipe', r };
  if (isCombo(r)) {
    const ps = comboParts(r), n = dishNums(r);
    openSheet(`<h2 class="sh-title">${esc(r.title)}</h2>
      <p class="sh-meta">Составное блюдо${Array.isArray(r.meals) && r.meals.length ? ' · ' + esc(r.meals.map(k => MEAL_NAME[k] || k).join(', ')) : ''}</p>
      ${n ? `<div class="macro"><span class="chip">≈ ${Math.round(n.kcal)} ккал</span><span class="chip">белок ${Math.round(n.protein)} г</span></div><p class="note">Сумма по частям${n.partial ? ', у некоторых частей оценки ещё нет' : ''}. Примерно.</p>` : ''}
      <h3 class="sec">Части — нажми, чтобы открыть рецепт</h3><div class="stack">${ps.map(p => dishCard(p, 'recipe')).join('') || '<p class="note">Частей нет.</p>'}</div>
      <h3 class="sec">Добавить на ${esc(dayName(S.foodDate).toLowerCase())}, ${dm(S.foodDate)}</h3>
      <div class="chips">${MEALS.map(([k, l]) => `<button type="button" class="chip-btn" data-action="meal-add" data-meal="${k}" data-id="${esc(r.id)}">${l}</button>`).join('')}</div>
      <div class="sh-acts"><button type="button" class="btn block" data-action="combo-edit" data-id="${esc(r.id)}">Изменить состав</button></div>`);
    hydrateImages($('#sheet-body'));
    return;
  }
  const photos = Array.isArray(r.photos) ? r.photos : [];
  const usedIn = S.recipes.filter(x => isCombo(x) && (x.parts || []).includes(r.id));
  const nn = dishNums(r);
  const macro = [r.portions ? r.portions + ' ' + plural(Number(r.portions) || 0, 'порция', 'порции', 'порций') : '', r.time || '', nn ? '≈ ' + Math.round(nn.kcal) + ' ккал' : '', nn ? 'белок ' + r1(nn.protein) + ' г' : '', nn && nn.fat != null ? 'жиры ' + r1(nn.fat) + ' г' : '', nn && nn.carbs != null ? 'углеводы ' + r1(nn.carbs) + ' г' : '', nn && nn.g ? 'порция ' + Math.round(nn.g) + ' г' : ''].filter(Boolean);
  openSheet(`<h2 class="sh-title">${esc(r.title)}</h2>
    ${Array.isArray(r.meals) && r.meals.length ? `<p class="sh-meta">${esc(r.meals.map(k => MEAL_NAME[k] || k).join(', '))}</p>` : ''}
    ${r.video ? `<div class="ex-media rc-vid" id="rc-vid">${r.videoPoster ? `<img data-gh="${esc(r.videoPoster)}" alt="">` : ''}<button type="button" class="rc-play" data-action="rc-play">${ico('play')}<span>Видео рецепта${r.videoDur ? ' · ' + (r.videoDur >= 60 ? Math.floor(r.videoDur / 60) + ' мин ' + pad(r.videoDur % 60) + ' с' : r.videoDur + ' с') : ''}</span></button></div>` : safeUrl(r.link) && !r.videoErr ? '<p class="note">Видео из источника подтянется после ближайшего разбора.</p>' : ''}
    ${photos.length ? `<div class="rc-photos">${photos.map(p => `<img data-gh="${esc(p)}" alt="">`).join('')}</div>` : ''}
    ${macro.length ? `<div class="macro">${macro.map(m => `<span class="chip">${esc(m)}</span>`).join('')}</div>${nn ? `<p class="note">КБЖУ на порцию — ${nn.src === 'table' ? 'по таблице продуктов' : nn.src === 'off' ? 'с упаковки (Open Food Facts)' : nn.src === 'manual' ? 'вписано вручную' : 'оценка ИИ'}, примерно. Поправить — «Изменить» внизу.</p>` : ''}` : ''}
    ${r.est && !nn ? '<div class="callout">КБЖУ нет в таблице — оценю при разборе. Знаешь цифры — впиши в «Изменить».</div>' : ''}
    ${r.draft ? '<div class="callout">Ждёт разбора: ингредиенты и шаги заполню, когда позовёшь.</div>' : ''}
    ${isSimple(r) && !r.draft ? `<div class="callout">Без рецепта — только название.</div><div class="sh-acts"><button type="button" class="btn block" data-action="rc-attach" data-id="${esc(r.id)}">Добавить рецепт: фото, видео, текст</button></div>` : ''}
    ${usedIn.length ? `<p class="note">Входит в: ${esc(usedIn.map(x => x.title).join(', '))}.</p>` : ''}
    ${Array.isArray(r.ingredients) && r.ingredients.length ? `<h3 class="sec">Ингредиенты</h3><ul class="ing">${r.ingredients.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${Array.isArray(r.steps) && r.steps.length ? `<h3 class="sec">Как готовить</h3><ol class="ing">${r.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
    ${r.note ? `<p class="note">${esc(r.note)}</p>` : ''}
    ${r.text && r.draft ? `<p class="note">Текст: ${esc(r.text)}</p>` : ''}
    ${safeUrl(r.link) ? `<p class="note"><a href="${esc(safeUrl(r.link))}" target="_blank" rel="noopener noreferrer">Открыть источник</a></p>` : ''}
    <h3 class="sec">Добавить на ${esc(dayName(S.foodDate).toLowerCase())}, ${dm(S.foodDate)}</h3>
    <div class="chips">${MEALS.map(([k, l]) => `<button type="button" class="chip-btn" data-action="meal-add" data-meal="${k}" data-id="${esc(r.id)}">${l}</button>`).join('')}</div>
    <div class="sh-acts"><button type="button" class="btn block" data-action="combo-with" data-id="${esc(r.id)}">Собрать блюдо с этим</button></div>
    <details class="more-box"><summary>Изменить или удалить</summary>
      <label class="fld" for="rc-title">Название</label><input id="rc-title" value="${esc(r.title)}">
      <span class="fld">КБЖУ на порцию</span><div class="ftg-grid five">${[['g', 'Порция, г', nn && nn.g], ['kcal', 'Ккал', nn && nn.kcal], ['protein', 'Белки', nn && nn.protein], ['fat', 'Жиры', nn && nn.fat], ['carbs', 'Углев.', nn && nn.carbs]].map(([k, l, v]) => `<label class="fld" for="rn-${k}">${l}</label><input id="rn-${k}" type="number" inputmode="decimal" min="0" max="5000" value="${v == null ? '' : r1(v)}">`).join('')}</div>
      <span class="fld">Когда подходит</span><div class="chips">${MEALS.map(([k, l]) => `<button type="button" class="chip-btn" data-action="rc-meal" data-meal="${k}" aria-pressed="${Array.isArray(r.meals) && r.meals.includes(k)}">${l}</button>`).join('')}</div>
      <div class="sh-acts"><button type="button" class="btn primary block" data-action="rc-edit-save">Сохранить</button><button type="button" class="btn danger block" data-action="rc-del">Удалить</button></div>
    </details>`);
  hydrateImages($('#sheet-body'));
}
function openRecipeNew(meal, baseId) {
  const base = baseId ? recipeById(baseId) : null;
  S.cur = { type: 'recipe-new', baseId: base ? base.id : null, meals: new Set(base ? (base.meals || []) : (meal ? [meal] : [])) };
  openSheet(`<h2 class="sh-title">${base ? 'Рецепт для «' + esc(base.title) + '»' : 'Новый рецепт'}</h2>
    
    <label class="fld" for="rc-title">Название</label><input id="rc-title" value="${esc(base ? base.title : '')}" placeholder="Например: омлет с курицей">
    <span class="fld">Когда подходит</span><div class="chips">${MEALS.map(([k, l]) => `<button type="button" class="chip-btn" data-action="rc-meal" data-meal="${k}" aria-pressed="${S.cur.meals.has(k)}">${l}</button>`).join('')}</div>
    <label class="fld" for="rc-files">Скриншоты или видео</label>
    <label class="btn block file-btn" id="rc-files-btn"><span id="rc-files-label">Выбрать фото или видео</span><input type="file" id="rc-files" accept="image/*,video/*" multiple aria-label="Скриншоты или видео рецепта"></label>
    <p class="note">Голос за кадром не разберу — добавь скриншот описания.</p>
    <label class="fld" for="rc-link">Ссылка (необязательно)</label><input id="rc-link" type="url" inputmode="url" placeholder="https://…">
    <label class="fld" for="rc-text">Текст рецепта (если есть)</label><textarea id="rc-text" rows="3" placeholder="Можно вставить описание из поста или написать, как готовишь"></textarea>
    <div class="sh-acts"><button type="button" class="btn primary block" data-action="rc-save">Сохранить рецепт</button></div>`);
}
async function foodPhoto(meal, file) {
  const d = S.foodDate, id = 'r' + rid().slice(0, 10);
  setSync('загружаю фото…');
  const up = await uploadFiles([file], `inbox/recipes/${id}`, 'Фото еды');
  if (!up.photos.length) return;
  const rec = { id, title: 'Фото: ' + MEAL_GEN[meal] + ' ' + dm(d), meals: [meal], draft: true, from: 'photo', photos: up.photos, media: up.media, added: today(), eaten: d };
  let ok = await writeRecipes(list => { list.push(rec); }, `Фото еды: ${MEAL_NAME[meal]} ${d}`);
  if (ok) ok = await writeMeals(days => { const day = days[d] = days[d] || {}; (day[meal] = Array.isArray(day[meal]) ? day[meal] : []).push(id); stampMeal(day, meal); }, `Еда ${d}: ${MEAL_NAME[meal]} — фото`);
  if (ok) toast('Фото сохранено. Разберу, что это, и добавлю в рецепты.');
}
function fileToBase64(file) {
  return new Promise((resolve, reject) => { const fr = new FileReader(); fr.onload = () => { const s = String(fr.result); resolve(s.slice(s.indexOf(',') + 1)); }; fr.onerror = () => reject(fr.error); fr.readAsDataURL(file); });
}
async function recipeSave(btn) {
  const c = S.cur; if (!c || c.type !== 'recipe-new') return;
  const title = $('#rc-title').value.trim(), link = $('#rc-link').value.trim(), text = $('#rc-text').value.trim();
  const files = Array.from(($('#rc-files') && $('#rc-files').files) || []);
  if (!title && !files.length && !link && !text) { toast('Добавь хотя бы фото, видео, ссылку или текст'); return; }
  const id = c.baseId || 'r' + rid().slice(0, 10);
  busy(btn, true);
  const up = files.length ? await uploadFiles(files, `inbox/recipes/${id}_${Date.now().toString(36).slice(-4)}`, 'Рецепт') : { media: [], photos: [], frames: 0, failed: [] };
  if (files.length && !up.media.length && !link && !text) { busy(btn, false); toast('Файлы не загрузились — проверь связь и нажми ещё раз.'); return; }
  const ok = await writeRecipes(list => {
    const k = list.findIndex(x => x.id === id);
    const rec = k >= 0 ? list[k] : { id, added: today() };
    rec.title = title || rec.title || 'Новый рецепт';
    rec.meals = Array.from(c.meals);
    if (files.length || link || text) rec.draft = true;
    delete rec.kind; delete rec.simple;
    if (up.photos.length) rec.photos = (rec.photos || []).concat(up.photos);
    if (up.media.length) rec.media = (rec.media || []).concat(up.media);
    if (link) rec.link = link;
    if (text) rec.text = text;
    if (k < 0) list.push(rec);
  }, `Рецепт: ${title || 'новый'}`);
  busy(btn, false);
  const rep = files.length ? uploadReport(up, files.length) : '';
  if (ok) { sheetDone(); toast('Рецепт сохранён' + (rep ? ' · ' + rep : '') + '. Разберу, когда позовёшь — а выбрать его можно уже сейчас.'); }
}

/* ---------- money ---------- */
function findExpense(id) {
  for (const mk of Object.keys(S.money)) { const x = ((S.money[mk] || {}).items || []).find(v => v.id === id); if (x) return x; }
  return null;
}
function expenseCatBlock(kind, cat, dir) {
  return `<label class="fld" for="me-cat">Категория</label><select id="me-cat">${catOptions(catsFor(kind), cat)}</select>
    <div id="me-dir-row"${kind === 'transfer' ? '' : ' hidden'}><label class="fld" for="me-dir">Направление</label><select id="me-dir"><option value="out"${dir !== 'in' ? ' selected' : ''}>Отправил</option><option value="in"${dir === 'in' ? ' selected' : ''}>Получил</option></select></div>`;
}
function openExpense(id) {
  const x = findExpense(id); if (!x) return;
  S.cur = { type: 'exp', x };
  const k = kindOf(x);
  openSheet(`<h2 class="sh-title">Запись</h2>
    <label class="fld" for="me-name">Что</label><input id="me-name" value="${esc(x.name)}">
    <div class="two"><div><label class="fld" for="me-amount">Сумма, ${esc(curSym())}</label><input id="me-amount" inputmode="decimal" value="${esc(x.amount)}"></div><div><label class="fld" for="me-date">Дата</label><input type="date" id="me-date" value="${esc(x.date)}"></div></div>
    <label class="fld" for="me-kind">Тип</label><select id="me-kind">${Object.keys(KIND_NAMES).map(v => `<option value="${v}"${v === k ? ' selected' : ''}>${KIND_NAMES[v]}</option>`).join('')}</select>
    <div id="me-catbox">${expenseCatBlock(k, x.cat || catsFor(k)[0], x.dir)}</div>
    <label class="fld" for="me-acc">Банк</label><select id="me-acc"><option value="">—</option>${Object.keys(banks()).map(b => `<option value="${esc(b)}"${x.acc === b ? ' selected' : ''}>${esc(bankName(b))}</option>`).join('')}</select>
    ${x.raw ? `<p class="note">Из выписки: ${esc(x.raw)}${x.time ? ', ' + esc(x.time) : ''}</p>` : ''}
    ${x.group ? `<p class="note">Из чека: ${esc(x.group)}</p>` : ''}
    
    <div class="sh-acts"><button type="button" class="btn money block" data-action="me-save">Сохранить</button><button type="button" class="btn danger block" data-action="me-del">Удалить</button></div>`);
}
async function expenseSave() {
  const c = S.cur; if (!c || c.type !== 'exp') return;
  const old = c.x;
  const name = $('#me-name').value.trim(), amount = numOrNull($('#me-amount').value), date = $('#me-date').value || old.date;
  const kind = $('#me-kind').value, cat = $('#me-cat').value, dirEl = $('#me-dir');
  if (!name || !(amount > 0)) { toast('Нужны название и сумма больше нуля'); return; }
  const upd = Object.assign({}, old, { name, amount: Math.round(amount * 100) / 100, cat, date, kind });
  delete upd.auto;
  if (kind === 'transfer') upd.dir = dirEl ? dirEl.value : 'out'; else delete upd.dir;
  const accEl = $('#me-acc'); if (accEl) { if (accEl.value) upd.acc = accEl.value; else delete upd.acc; }
  let ok;
  if (monthKey(date) === monthKey(old.date)) ok = await writeMonth(monthKey(old.date), items => items.map(x => x.id === old.id ? upd : x), `Деньги: изменена запись «${name}»`);
  else {
    ok = await writeMonth(monthKey(old.date), items => items.filter(x => x.id !== old.id), `Деньги: запись «${name}» перенесена в ${monthKey(date)}`);
    if (ok) ok = await writeMonth(monthKey(date), items => items.concat([upd]), `Деньги: запись «${name}» перенесена из ${monthKey(old.date)}`);
  }
  if (!ok) return;
  sheetDone(); toast('Сохранено');
  if (kind === 'spend' && cat !== old.cat) writeLearned(name, cat);
}
function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const maxSide = 2000;
      const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      const dataUrl = cv.toDataURL('image/jpeg', 0.85);
      resolve(dataUrl.slice(dataUrl.indexOf(',') + 1));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
    img.src = url;
  });
}
async function uploadReceipts(files) {
  const list = Array.from(files || []);
  if (!list.length) return;
  const date = $('#m-date').value || today();
  const now = new Date();
  const stamp = pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds());
  const btn = $('#m-photo-btn');
  btn.classList.add('busy');
  PROG.start(list.length > 1 ? `Отправляю ${list.length} фото` : 'Отправляю фото');
  let ok = 0; const failed = [];
  for (let k = 0; k < list.length; k++) {
    setSync(list.length > 1 ? `загружаю фото ${k + 1} из ${list.length}…` : 'загружаю фото…');
    PROG.step('up', k / list.length, list.length > 1 ? `фото ${k + 1} из ${list.length}` : '');
    const name = `${date}_${stamp}_${k + 1}of${list.length}_${Math.random().toString(36).slice(2, 6)}.jpg`;
    let b64 = null, lastErr = null;
    try { b64 = await resizeImage(list[k]); }
    catch (_) { try { b64 = await fileToBase64(list[k]); } catch (e) { lastErr = e; } }
    if (b64) {
      for (let attempt = 0; attempt < 2 && b64; attempt++) {
        try { await GH.putRaw('inbox/photos/' + name, b64, `Фото: ${date} (${k + 1}/${list.length})`); S.inbox = S.inbox.concat([name]); ok++; lastErr = null; break; }
        catch (e) { lastErr = e; if (e.code === 'auth' || e.code === 'forbidden') break; await new Promise(r => setTimeout(r, 1200)); }
      }
    }
    if (lastErr || !b64) failed.push(k + 1);
  }
  btn.classList.remove('busy');
  PROG.done(!failed.length);
  cacheNow(); renderMoney();
  if (!failed.length) { setSync('сохранено в ' + hhmm(new Date())); toast(ok > 1 ? `Загружено фото: ${ok}. Разберу, когда позовёшь.` : 'Фото сохранено. Разберу, когда позовёшь.'); }
  else { setSync(`не загрузились фото № ${failed.join(', ')}`, true); toast(`Загружено ${ok} из ${list.length}. Не дошли № ${failed.join(', ')} — выбери их ещё раз.`); }
}

/* ---------- setup ---------- */
function showSetup(msg) {
  $('#setup').hidden = false; $('#app').hidden = true; $('#tabs').hidden = true; $('#claude-fab').hidden = true;
  const err = $('#su-err');
  if (msg) { err.textContent = msg; err.hidden = false; } else err.hidden = true;
}
function showApp() { $('#setup').hidden = true; $('#app').hidden = false; $('#tabs').hidden = false; $('#claude-fab').hidden = false; }
$('#setup-form').addEventListener('submit', async ev => {
  ev.preventDefault();
  const token = $('#su-token').value.trim();
  let repo = $('#su-repo').value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/+$/, '');
  const err = $('#su-err'), btn = $('#su-btn');
  const fail = m => { err.textContent = m; err.hidden = false; btn.disabled = false; btn.textContent = 'Подключить'; };
  if (!token) return fail('Вставь ключ доступа.');
  if (!repo) return fail('Укажи репозиторий с данными.');
  btn.disabled = true; btn.textContent = 'Проверяю…'; err.hidden = true;
  const tmp = { token, owner: '', repo: '' };
  GH.cred = tmp;
  try {
    let owner;
    if (repo.includes('/')) { [owner, repo] = repo.split('/'); }
    else {
      const u = await GH.req('GET', '/user');
      if (u.status === 401) return fail('Ключ не подошёл. Проверь, что скопировал его целиком.');
      if (!u.ok) return fail('GitHub не ответил. Попробуй ещё раз.');
      owner = (await u.json()).login;
    }
    tmp.owner = owner; tmp.repo = repo;
    const r = await GH.req('GET', `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`);
    if (r.status === 401) return fail('Ключ не подошёл. Проверь, что скопировал его целиком.');
    if (r.status === 404 || r.status === 403) return fail(`Не вижу репозиторий ${owner}/${repo}. Проверь имя и что ключ выдан именно на него.`);
    if (!r.ok) return fail('GitHub не ответил. Попробуй ещё раз.');
    const info = await r.json();
    if (!info.private) return fail('Этот репозиторий открытый — данные увидят все. Сделай его приватным в настройках GitHub и попробуй снова.');
    if (info.permissions && info.permissions.push === false) return fail('У ключа нет права записи. Дай ему Contents — Read and write.');
    LS.set('bj-cred', tmp);
    $('#su-token').value = '';
    btn.disabled = false; btn.textContent = 'Подключить';
    showApp(); render(); loadAll();
  } catch (e) { fail(e.code === 'offline' ? 'Нет связи с GitHub.' : 'Не получилось подключиться. Попробуй ещё раз.'); }
});
function openSettings() {
  const c = GH.cred;
  openSheet(`<h2 class="sh-title">Подключение</h2>
    ${c ? `<p class="sh-meta">Данные: <span class="mono">${esc(c.owner)}/${esc(c.repo)}</span></p><p class="note">${esc(syncLabel() || 'ещё не загружено')}</p>` : '<p class="sh-meta">Не подключено.</p>'}
    <div class="sh-acts">
      <button type="button" class="btn block" data-action="refresh">Обновить данные</button>
      ${LS.get('bj-pult') ? '<button type="button" class="btn block" data-action="pult-set">Пульт ноутбука — сменить адрес</button>' : ''}
      <button type="button" class="btn block" data-action="demo-toggle">${demo() ? 'Демо-режим включён — выключить' : 'Демо-режим (скрыть долги и кредиты)'}</button>
      ${c ? '<button type="button" class="btn danger block" data-action="logout">Отключить это устройство</button>' : ''}
    </div>
    <p class="note">«Отключить» удаляет ключ и сохранённые данные только с этого устройства. Сам ключ отзывается на GitHub: Settings → Developer settings → Personal access tokens.</p>`);
}


/* ---------- спорт: неделя, комплексы, база упражнений ----------
   exercises.json собирает Claude из присланных видео: упражнения по категориям, техника, дозировка,
   клип (кусок исходного ролика, режет GitHub Actions) или анимация из кадров. */
const exNorm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[«»"'().,:;!?—–-]+/g, ' ').replace(/\s+/g, ' ').trim();
function exItems() { return (S.ex && Array.isArray(S.ex.items)) ? S.ex.items : []; }
function exById(id) { return exItems().find(x => x.id === id) || null; }
function exCx() { return (S.ex && Array.isArray(S.ex.complexes)) ? S.ex.complexes : []; }
function exCatName(id) { const c = ((S.ex || {}).cats || []).find(x => x.id === id); return c ? c.title : ''; }
function exFind(name) {
  const n = exNorm(name); if (!n) return null;
  return exItems().find(x => exNorm(x.name) === n || (x.aka || []).some(a => exNorm(a) === n)) || null;
}
// где упражнение стоит в программе: «Кардио · пн»
function exInProgram(it) {
  const cfg = (S.config || {}).sport || {}, ses = cfg.sessions || {}, out = [];
  const names = [it.name].concat(it.aka || []).map(exNorm);
  for (const [key, s] of Object.entries(ses)) {
    if (!(s.blocks || []).some(b => (b.ex || []).some(x => names.includes(exNorm(x.name))))) continue;
    const days = (cfg.template || []).filter(t => t.key === key || (t.alt || []).includes(key)).map(t => DOW_S[Number(t.dow)]);
    out.push((s.title || key) + (days.length ? ' · ' + days.join(', ') : ''));
  }
  return out;
}
function cxInProgram(c) {
  const cfg = (S.config || {}).sport || {};
  if (!c.program || !(cfg.sessions || {})[c.program]) return '';
  const days = (cfg.template || []).filter(t => t.key === c.program).map(t => DOW_S[Number(t.dow)]);
  return 'в программе' + (days.length ? ': ' + days.join(', ') : '');
}
// видео из приватного репозитория: Cache Storage, чтобы второй раз открывалось сразу и без сети
async function rcPlay() {
  const r = S.cur && S.cur.type === 'recipe' ? S.cur.r : null, box = document.getElementById('rc-vid');
  if (!r || !r.video || !box) return;
  const b = box.querySelector('.rc-play'); if (b) { b.disabled = true; const t = b.querySelector('span'); if (t) t.textContent = 'загружаю видео…'; }
  try {
    const url = await mediaUrl(r.video);
    if (!S.cur || S.cur.r !== r) return;
    box.innerHTML = `<video controls playsinline autoplay preload="auto" class="on"></video>`;
    const v = box.querySelector('video'); v.src = url; v.play().catch(() => {});
  } catch (_) { if (b) { b.disabled = false; const t = b.querySelector('span'); if (t) t.textContent = 'не загрузилось — нажми ещё раз'; } }
}
async function mediaUrl(path) {
  if (S.media[path]) return S.media[path];
  const key = 'https://media.local/' + path;
  let blob = null;
  try { const c = await caches.open('bj-media'); const hit = await c.match(key); if (hit) blob = await hit.blob(); } catch (_) {}
  if (!blob) {
    blob = await GH.rawIn(GH.cred.repo, path);
    try { const c = await caches.open('bj-media'); await c.put(key, new Response(blob, { headers: { 'Content-Type': /\.mp4$/.test(path) ? 'video/mp4' : 'image/jpeg' } })); } catch (_) {}
  }
  return (S.media[path] = URL.createObjectURL(blob));
}
// add: 'add' — кнопка «+» (в ближайший комплекс), 'in' — уже там, 'pick' — карточка целиком добавляет в выбранный комплекс
function exCard(it, add) {
  const prog = exInProgram(it).length;
  const plus = add === 'add' ? `<span class="ex-add" role="button" data-action="cx-add" data-id="${esc(it.id)}" aria-label="В комплекс: ${esc(it.name)}">+</span>` : add === 'in' ? '<span class="ex-add on" aria-label="Уже в комплексе">✓</span>' : '';
  return `<button type="button" class="ex-card" data-action="${add === 'pick' ? 'cx-pick-add' : 'ex-open'}" data-id="${esc(it.id)}"><span class="ph">${it.poster ? `<img data-gh="${esc(it.poster)}" alt="" loading="lazy">` : ''}${it.clip && add !== 'pick' ? `<span class="pl">${ico('play')}</span>` : ''}${prog ? '<span class="in-prog">в программе</span>' : ''}${plus}</span><span class="t">${esc(it.name)}</span><span class="m">${esc([exCatName(it.cat), it.dose].filter(Boolean).join(' · '))}</span></button>`;
}
function cxCard(c) {
  const first = exById((c.items[0] || {}).ex) || {}, pr = cxInProgram(c);
  const meta = [c.items.length + ' ' + plural(c.items.length, 'упражнение', 'упражнения', 'упражнений'), c.rounds ? c.rounds + ' ' + plural(c.rounds, 'круг', 'круга', 'кругов') : ''].filter(Boolean).join(' · ');
  return `<button type="button" class="cx-card" data-action="cx-open" data-id="${esc(c.id)}"><span class="ph">${first.poster ? `<img data-gh="${esc(first.poster)}" alt="" loading="lazy">` : ''}</span><span class="cx-b"><span class="t">${esc(c.title)}</span><span class="m">${esc(meta)}</span>${pr ? `<span class="in-prog">${esc(pr)}</span>` : ''}</span></button>`;
}
function exFiltered() {
  const q = exNorm(S.exQ), cat = S.exCat || 'all';
  return exItems().filter(x => (cat === 'all' || x.cat === cat || (cat === 'prog' && exInProgram(x).length)) &&
    (!q || exNorm([x.name, (x.aka || []).join(' '), exCatName(x.cat), x.eq, (x.how || []).join(' ')].join(' ')).includes(q)));
}
/* ---------- графики прогресса: спорт и учёба ---------- */
const wkLabel = f => pd(f).getDate() + ' ' + MON_S[pd(f).getMonth()];
function lastWeeks(n, start) {
  const mon = mondayOf(today()), out = [];
  for (let k = n - 1; k >= 0; k--) { const f = addDays(mon, -7 * k); if (start && addDays(f, 6) < start) continue; out.push(f); }
  return out;
}
// лучший подход каждой тренировки по упражнению (вес; без веса — повторы), за всё загруженное время
function exSeries() {
  const ex = {};
  for (const mk of Object.keys(S.workouts)) for (const L of Object.values((S.workouts[mk] || {}).logs || {})) {
    if (!L || !L.date) continue;
    for (const b of L.blocks || []) for (const x of b.ex || []) {
      if (!Array.isArray(x.sets)) continue;
      const sets = x.sets.filter(st => st && Number(st.r) > 0).map(st => ({ w: Number(st.w) > 0 ? Number(st.w) : null, r: Number(st.r) }));
      if (!sets.length) continue;
      const t = topSet(sets), o = ex[x.name] = ex[x.name] || { pts: [], kg: false };
      if (t.w != null) o.kg = true;
      o.pts.push({ d: L.date, w: t.w, r: t.r });
    }
  }
  Object.values(ex).forEach(o => { o.pts.sort((a, b) => a.d < b.d ? -1 : 1); if (o.kg) o.pts = o.pts.filter(p => p.w != null); });
  return ex;
}
function exChartHtml(name, o) {
  if (!o || !o.pts.length) return '';
  const n = v => String(v).replace('.', ',');
  const last = o.pts[o.pts.length - 1], first = o.pts[0];
  const cap = o.kg ? `${name}: лучший подход, кг · сейчас ${n(last.w)}×${last.r}` : `${name}: лучший подход, повторы · сейчас ${last.r}`;
  if (o.pts.length < 2) return `<p class="note">${esc(name)}: пока одна тренировка (${esc(o.kg ? n(last.w) + ' × ' + last.r : last.r + ' повт')}) — график появится после второй.</p>`;
  const delta = o.kg ? last.w - first.w : last.r - first.r;
  return lineChart(o.pts.map(p => ({ label: dm(p.d), v: o.kg ? p.w : p.r })), { title: cap + (delta ? ` · ${delta > 0 ? '+' : '−'}${n(Math.abs(Math.round(delta * 10) / 10))} с ${dm(first.d)}` : ''), fmt: v => n(v), cls: 'sport' });
}
function sportProgressHtml(flat) {
  const st = ((S.config || {}).sport || {}).start, weeks = lastWeeks(8, st); if (!weeks.length) return '';
  const all = buildSport(weeks[0], addDays(weeks[weeks.length - 1], 6)), mon = mondayOf(today());
  const per = weeks.map(f => ({ label: wkLabel(f), v: all.filter(i => i.eff >= f && i.eff <= addDays(f, 6) && (i.state === 'done' || i.state === 'other')).length, hi: f === mon }));
  const ex = exSeries(), names = Object.keys(ex).sort((a, b) => ex[b].pts.length - ex[a].pts.length || a.localeCompare(b, 'ru'));
  const sel = names.includes(S.pgEx) ? S.pgEx : names[0];
  const ws = Object.keys(weights()).sort(), wpts = ws.map(d => ({ label: dm(d), v: weights()[d] }));
  let h = per.length >= 2 ? barChart(per, { title: 'Тренировок в неделю' + (per.some(x => x.hi) ? ' · последняя — текущая' : ''), fmt: v => String(v), cls: 'sport-bars' }) : '';
  if (wpts.length >= 2) h += lineChart(wpts.slice(-30), { title: 'Вес тела, кг', fmt: v => String(v).replace('.', ','), cls: 'sport' });
  if (names.length) h += `<label class="fld" for="pg-ex">Упражнение</label><select id="pg-ex">${names.map(nm => `<option value="${esc(nm)}"${nm === sel ? ' selected' : ''}>${esc(nm)} (${ex[nm].pts.length})</option>`).join('')}</select><div id="pg-chart">${exChartHtml(sel, ex[sel])}</div>`;
  if (flat) return h;
  return h ? `<details class="fold" data-k="sp-prog"${openAttr('sp-prog')}><summary><span>Прогресс</span><span class="sec-note">графики</span></summary>${h}</details>` : '';
}
function studyProgressHtml() {
  const st = ((S.config || {}).study || {}).start, weeks = lastWeeks(8, st); if (weeks.length < 2) return '';
  const mon = mondayOf(today());
  const data = weeks.map(f => { const to = addDays(f, 6), m = studyMinutes(f, to); return { label: wkLabel(f), v: Math.round(m / 6) / 10, hi: f === mon, title: `${wkLabel(f)}: ${hmShort(m)} из ${hmShort(plannedMinutes(f, to < today() ? to : today()))} по плану` }; });
  if (!data.some(x => x.v > 0)) return '';
  return barChart(data, { title: 'Часов учёбы в неделю (по таймеру и отметкам)', fmt: v => String(v).replace('.', ','), cls: 'study-bars' });
}
// Спорт — «домино»: сверху одна строка «сегодня / дальше», всё остальное свёрнуто и раскрывается по шагу
function sportRowHtml(i, t) {
  let chip = '';
  if (i.state === 'done') chip = '<span class="chip good">✓</span>';
  else if (i.state === 'other') chip = '<span class="chip good">✓ другое</span>';
  else if (i.state === 'skipped') chip = '<span class="chip">пропуск</span>';
  else if (i.eff === t) chip = '<span class="chip warn">сегодня</span>';
  else if (i.eff !== i.orig) chip = `<span class="chip warn">с ${short(i.orig)}</span>`;
  return `<button type="button" class="row${i.state === 'done' || i.state === 'other' ? ' is-done' : i.state === 'skipped' ? ' is-skipped' : ''}" data-action="sport" data-id="${esc(i.id)}"><span class="tag sport">${DOW_S[pd(i.eff).getDay()]} ${pd(i.eff).getDate()}</span><span class="rb"><span class="t">${esc(i.title)}</span><span class="m">${esc(i.state === 'other' ? (i.note || 'сделал другое') : i.sub)}</span></span><span class="s">${chip}</span></button>`;
}
function exRow(it) {
  const m = [it.dose, exInProgram(it).length ? 'в программе' : ''].filter(Boolean).join(' · ');
  return `<button type="button" class="row ex-row" data-action="ex-open" data-id="${esc(it.id)}"><span class="thumb">${it.poster ? `<img data-gh="${esc(it.poster)}" alt="" loading="lazy">` : ''}</span><span class="rb"><span class="t">${esc(it.name)}</span><span class="m">${esc(m)}</span></span><span class="s">›</span></button>`;
}
function cxRow(c) {
  const first = exById((c.items[0] || {}).ex) || {};
  const meta = ['комплекс', c.items.length + ' ' + plural(c.items.length, 'упражнение', 'упражнения', 'упражнений'), c.rounds ? c.rounds + ' ' + plural(c.rounds, 'круг', 'круга', 'кругов') : '', cxInProgram(c) ? 'в программе' : ''].filter(Boolean).join(' · ');
  return `<button type="button" class="row ex-row" data-action="cx-open" data-id="${esc(c.id)}"><span class="thumb cx">${first.poster ? `<img data-gh="${esc(first.poster)}" alt="" loading="lazy">` : ''}</span><span class="rb"><span class="t">${esc(c.title)}</span><span class="m">${esc(meta)}</span></span><span class="s">›</span></button>`;
}
function exListHtml() {
  const q = exNorm(S.exQ);
  if (q) {
    const l = exFiltered();
    return l.length ? `<div class="stack">${l.map(exRow).join('')}</div>` : '<p class="note">Ничего не нашлось.</p>';
  }
  if (!exItems().length) return '<p class="note">База пока пустая — шли ролики через «Поделиться» или в чат.</p>';
  const cats = ((S.ex || {}).cats || []).filter(c => exItems().some(x => x.cat === c.id) || exCx().some(x => x.cat === c.id));
  return cats.map(c => {
    const its = exItems().filter(x => x.cat === c.id), cxs = exCx().filter(x => x.cat === c.id), k = 'sp-cat-' + c.id;
    return `<details class="fold sub" data-k="${k}"${openAttr(k)}><summary><span>${esc(c.title)}</span><span class="sec-note">${its.length}${cxs.length ? ' · ' + cxs.length + ' ' + plural(cxs.length, 'комплекс', 'комплекса', 'комплексов') : ''}</span></summary>
      <div class="stack">${cxs.map(cxRow).join('')}${its.map(exRow).join('')}</div></details>`;
  }).join('');
}
function renderExGrid(pick) {
  const g = $(pick ? '#exp-list' : '#ex-list'); if (!g) return;
  const cat = (pick ? S.expCat : S.exCat) || 'all', q = exNorm(pick ? S.expQ : S.exQ);
  const tg = pick ? null : cxTarget();
  const inCx = new Set();
  if (tg) cxBlocks(tg.ses).forEach(({ b, bi }) => { (b.ex || []).forEach(x => inCx.add(x.name)); cxOnce(tg.i).filter(o => o.bi === bi).forEach(o => inCx.add(o.name)); });
  const cxs = !pick && (cat === 'cx' || (cat === 'all' && q)) ? exCx().filter(c => !q || exNorm(c.title + ' ' + c.items.map(x => (exById(x.ex) || {}).name || '').join(' ')).includes(q)) : [];
  const its = cat === 'cx' ? [] : exItems().filter(x => (cat === 'all' || x.cat === cat || (cat === 'prog' && exInProgram(x).length)) &&
    (!q || exNorm([x.name, (x.aka || []).join(' '), exCatName(x.cat), x.eq, (x.how || []).join(' ')].join(' ')).includes(q)));
  const html = cxs.map(cxCard).join('') + its.map(it => exCard(it, pick ? 'pick' : tg ? (inCx.has(it.name) ? 'in' : 'add') : '')).join('');
  g.innerHTML = html || `<p class="note">${exItems().length ? 'Ничего не нашлось.' : 'База пока пустая — шли ролики через «Поделиться» или в чат.'}</p>`;
  hydrateImages(g);
}
// Спорт: три раздела сверху — тренировки недели, база упражнений (узнавать по картинке), прогресс
const SP_SEG = [['train', 'Тренировки'], ['ex', 'Упражнения'], ['prog', 'Прогресс']];
function renderSportTab() {
  const box = $('#tab-sport'); if (!box) return;
  if (!S.ready) { box.innerHTML = bannerHtml(); return; }
  if (!SP_SEG.some(x => x[0] === S.spSeg)) S.spSeg = SP_SEG.some(x => x[0] === LS.get('bj-sp-seg')) ? LS.get('bj-sp-seg') : 'train';
  const seg = S.spSeg;
  const head = `<div class="seg sp-seg" role="group" aria-label="Спорт">${SP_SEG.map(([k, l]) => `<button type="button" data-action="sp-seg" data-seg="${k}" aria-pressed="${k === seg}">${l}</button>`).join('')}</div>`;
  const body = seg === 'ex' ? spExHtml('ex') : seg === 'prog' ? spProgHtml() : spTrainHtml();
  box.innerHTML = head + body + `<p class="note sp-foot"><button type="button" class="link-btn" data-action="ideas" data-area="sport">+ Идея или ролик в чат</button></p>`;
  if (seg === 'ex') renderExGrid();
  hydrateImages(box);
}
function spTrainHtml() {
  const t = today(), from = mondayOf(t), to = addDays(from, 6);
  const week = buildSport(addDays(from, -7), addDays(to, 7)).filter(i => i.eff >= from && i.eff <= to).sort((a, b) => a.eff < b.eff ? -1 : a.eff > b.eff ? 1 : 0);
  const done = week.filter(i => i.state === 'done' || i.state === 'other').length, planned = week.filter(i => i.state !== 'skipped').length;
  // «Сегодня» — только то, что ещё в силе; пропущенная сегодня не загораживает следующую (и на следующей неделе тоже)
  const now = week.filter(i => i.eff === t && i.state !== 'skipped');
  const next = week.find(i => i.eff > t && !i.state) || buildSport(addDays(t, 1), addDays(t, 14)).filter(i => i.eff > t && !i.state).sort((a, b) => a.eff < b.eff ? -1 : 1)[0];
  const top = now.length ? now : next ? [next] : [];
  const tg = cxTarget();
  return `<div class="sec-row"><h2 class="sec">${now.length ? 'Сегодня' : next ? 'Дальше' : 'Неделя'}</h2><span class="sec-n">${done} из ${planned} за неделю</span></div>
    <div class="stack">${top.length ? top.map(i => sportRowHtml(i, t)).join('') : '<p class="note">До конца недели тренировок нет.</p>'}</div>
    ${tg ? cxPreviewHtml(tg) : ''}
    ${week.length ? `<h2 class="sec">Неделя · ${dm(from)} – ${dm(to)}</h2><div class="stack">${week.map(i => sportRowHtml(i, t)).join('')}</div>` : ''}`;
}
// ближайший комплекс: что в рамке и что добавлено разово
function cxPreviewHtml(tg) {
  const once = cxOnce(tg.i);
  return cxBlocks(tg.ses).map(({ b, bi }, n) => {
    const add = once.filter(o => o.bi === bi);
    const thumbs = (b.ex || []).map(x => x.name).concat(add.map(o => o.name)).slice(0, 7).map(nm => { const it = exFind(nm); return `<span class="cxv-ph">${it && it.poster ? `<img data-gh="${esc(it.poster)}" alt="">` : ''}</span>`; }).join('');
    return `<button type="button" class="cxv" data-action="sport" data-id="${esc(tg.i.id)}"><span class="cxv-h"><b>${esc(b.title || 'Комплекс ' + (n + 1))}</b><small>${esc(short(tg.i.eff))} · ${(b.ex || []).length} в комплексе${add.length ? ' + ' + add.length + ' разово' : ''}</small></span><span class="cxv-row">${thumbs}</span></button>`;
  }).join('');
}
function spProgHtml() {
  const h = sportProgressHtml(true);
  return h || '<p class="note">Графики появятся, когда будет хотя бы две недели тренировок с записанными подходами.</p>';
}
// база упражнений: поиск, категории, сетка картинок. mode 'ex' — вкладка, 'pick' — выбор упражнения в комплекс тренировки
function spExHtml(mode) {
  const pick = mode === 'pick', cats = ((S.ex || {}).cats || []).filter(c => exItems().some(x => x.cat === c.id));
  const cat = (pick ? S.expCat : S.exCat) || 'all', q = pick ? S.expQ : S.exQ;
  const chips = [['all', 'Все']].concat(pick ? [] : [['cx', 'Комплексы']], cats.map(c => [c.id, c.title]), [['prog', 'В программе']]);
  const tg = pick ? null : cxTarget();
  return `<input id="${pick ? 'exp-q' : 'ex-q'}" type="search" class="notes-q" placeholder="Поиск: название или как делается" value="${esc(q || '')}" autocomplete="off" autocapitalize="off">
    <div class="chips ex-cats" role="group" aria-label="Категории">${chips.map(([k, l]) => `<button type="button" class="chip-btn" data-action="${pick ? 'exp-cat' : 'ex-cat'}" data-cat="${k}" aria-pressed="${k === cat}">${esc(l)}</button>`).join('')}</div>
    ${pick ? '<p class="note">Нажми на картинку — упражнение встанет в комплекс на эту тренировку.</p>' : tg ? `<p class="note">«+» на картинке — в ближайший комплекс (${esc(short(tg.i.eff))}).</p>` : ''}
    <div id="${pick ? 'exp-list' : 'ex-list'}" class="ex-grid"></div>`;
}
function exMediaHtml(it) {
  if (!it.poster && !it.clip) return '';
  return `<div class="ex-media">${it.poster ? `<img data-gh="${esc(it.poster)}" alt="" class="ex-poster">` : ''}${it.clip ? `<video id="ex-vid" muted loop playsinline autoplay preload="auto"></video><span class="ex-load" id="ex-load">загружаю видео…</span>` : ''}</div>`;
}
async function exLoadVideo(it) {
  if (!it.clip) return;
  try {
    const url = await mediaUrl(it.clip);
    const v = $('#ex-vid'); if (!v || !S.cur || S.cur.exId !== it.id) return;
    v.src = url; v.muted = true;
    v.addEventListener('playing', () => { v.classList.add('on'); const l = $('#ex-load'); if (l) l.remove(); }, { once: true });
    v.addEventListener('error', () => { const l = $('#ex-load'); if (l) l.textContent = 'видео не открылось — смотри кадр'; }, { once: true });
    try { await v.play(); } catch (_) {}
  } catch (_) { const l = $('#ex-load'); if (l) l.textContent = 'видео не загрузилось'; }
}
function backBtnHtml() {
  const b = S.exBack; if (!b) return '';
  const label = b.type === 'sport' ? 'К тренировке' : b.type === 'cx' ? 'К комплексу' : 'Назад';
  return `<button type="button" class="link-btn ex-back" data-action="ex-back">← ${label}</button>`;
}
function openExercise(id, back) {
  const it = exById(id); if (!it) return;
  if (back !== undefined) S.exBack = back;
  S.cur = { type: 'ex', exId: it.id };
  const prog = exInProgram(it), cxs = exCx().filter(c => c.items.some(x => x.ex === it.id));
  const src = (it.src || []).filter((s, k, a) => a.findIndex(z => (z.author || '') === (s.author || '') && (z.link || '') === (s.link || '')) === k);
  const linkless = it.clipKind === 'frames' && !(it.src || []).some(s => s.link);
  openSheet(`${backBtnHtml()}${exMediaHtml(it)}
    <h2 class="sh-title ex-title">${esc(it.name)}</h2>
    <div class="chips ex-tags"><span class="chip">${esc(exCatName(it.cat))}</span>${it.eq ? `<span class="chip">${esc(it.eq)}</span>` : ''}${prog.map(p => `<span class="chip good">${esc(p)}</span>`).join('')}</div>
    ${it.dose ? `<div class="ex-dose"><span>Сколько</span><b>${esc(it.dose)}</b></div>` : ''}
    ${cxAddBtnHtml(it)}
    ${(it.how || []).length ? `<h3 class="sec">Техника</h3><ol class="ing">${it.how.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
    ${(it.tips || []).length ? `<h3 class="sec">Важно</h3><ul class="ing">${it.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${cxs.length ? `<h3 class="sec">В комплексах</h3><div class="stack">${cxs.map(c => `<button type="button" class="row cx-in" data-action="cx-open" data-id="${esc(c.id)}"><span class="rb"><span class="t">${esc(c.title)}</span><span class="m">${esc((c.items.find(x => x.ex === it.id) || {}).dose || '')}</span></span><span class="s">›</span></button>`).join('')}</div>` : ''}
    ${src.length ? `<p class="note ex-src">Из роликов: ${src.map(s => s.link ? `<a href="${esc(s.link)}" target="_blank" rel="noopener">${esc(s.author || 'видео')}</a>` : esc(s.author || 'видео')).join(', ')}${linkless ? '. Здесь анимация из кадров — пришли этот ролик через «Поделиться», будет настоящее видео.' : ''}</p>` : ''}`);
  hydrateImages($('#sheet-body'));
  exLoadVideo(it);
}
function openComplex(id, back) {
  const c = exCx().find(x => x.id === id); if (!c) return;
  if (back !== undefined) S.exBack = back;
  S.cur = { type: 'cx', cxId: c.id };
  const pr = cxInProgram(c);
  openSheet(`${backBtnHtml()}<h2 class="sh-title">${esc(c.title)}</h2>
    <div class="chips ex-tags">${c.rounds ? `<span class="chip">${c.rounds} ${plural(c.rounds, 'круг', 'круга', 'кругов')}</span>` : ''}${c.rest ? `<span class="chip">отдых ${esc(c.rest)}</span>` : ''}${pr ? `<span class="chip good">${esc(pr)}</span>` : ''}</div>
    ${c.note ? `<p class="note">${esc(c.note)}</p>` : ''}
    <div class="stack cx-list">${c.items.map((x, k) => { const it = exById(x.ex) || { name: x.ex }; return `<button type="button" class="row cx-ex" data-action="ex-open" data-id="${esc(x.ex)}" data-from="cx:${esc(c.id)}"><span class="cx-n">${k + 1}</span><span class="thumb">${it.poster ? `<img data-gh="${esc(it.poster)}" alt="">` : ''}</span><span class="rb"><span class="t">${esc(it.name)}</span><span class="m">${esc(x.dose || it.dose || '')}</span></span><span class="s">›</span></button>`; }).join('')}</div>
    ${c.src && c.src.author ? `<p class="note">Источник: ${esc(c.src.author)}</p>` : ''}`);
  hydrateImages($('#sheet-body'));
}
function exBack() {
  if (NAV.stack.length) { navBack(); return; }
  const b = S.exBack; S.exBack = null;
  if (!b) { closeSheet(); return; }
  if (b.type === 'sport') openSport(b.id, true);
  else if (b.type === 'cx') openComplex(b.id, null);
  else closeSheet();
}

/* ---------- комплексы (кардио с гирей) ----------
   «Овал» — постоянный комплекс: блок type "Круг" в config.sport.sessions (ex — упражнения, параметры на весь комплекс:
   reps — повторы, kg — гиря, time — общее время, мин, rest — отдых между кругами, с, sets — круги).
   Разовые упражнения — plan.sportMoves[id].cxAdd = [{bi, name, ex}]: стоят под овалом этой тренировки и
   относятся к нему; на следующей неделе их нет. Перетащил в овал — упражнение остаётся в комплексе навсегда. */
const CXP = [['reps', 'повторы', '', 1], ['kg', 'гиря', 'кг', 2], ['time', 'время', 'мин', 1], ['rest', 'отдых', 'с', 15], ['rounds', 'круги', '', 1]];
function cxBlocks(ses) { return ((ses && ses.blocks) || []).map((b, bi) => ({ b, bi })).filter(o => o.b.type === 'Круг'); }
function cxOnce(i) { const a = i && i.ov && Array.isArray(i.ov.cxAdd) ? i.ov.cxAdd : []; return a; }
// ближайшая тренировка с комплексом (сегодня тоже, если ещё не отмечена)
function cxTarget() {
  if (!isReady()) return null;
  const t = today();
  const list = buildSport(addDays(t, -7), addDays(t, 21)).filter(i => i.eff >= t && !i.state).sort((a, b) => a.eff < b.eff ? -1 : a.eff > b.eff ? 1 : 0);
  for (const i of list) { const ses = sessionFor(i); if (cxBlocks(ses).length) return { i, ses }; }
  return null;
}
function cxAddBtnHtml(it) {
  const tg = cxTarget(); if (!tg) return '';
  const there = cxBlocks(tg.ses).some(({ b, bi }) => (b.ex || []).some(x => x.name === it.name) || cxOnce(tg.i).some(o => o.bi === bi && o.name === it.name));
  return there ? `<p class="note">✓ Уже в комплексе на ${esc(short(tg.i.eff))}.</p>` : `<button type="button" class="btn sport block ex-cx-add" data-action="cx-add" data-id="${esc(it.id)}">+ В комплекс · ${esc(short(tg.i.eff))}</button>`;
}
async function cxAddTo(i, bi, it) {
  const ses = sessionFor(i), b = ses.blocks[bi]; if (!b) return false;
  if ((b.ex || []).some(x => x.name === it.name) || cxOnce(i).some(o => o.bi === bi && o.name === it.name)) { toast('«' + it.name + '» уже в этом комплексе'); return false; }
  const ok = await writePlan(p => { const cur = ((p.sportMoves[i.id] || {}).cxAdd || []).slice(); cur.push({ bi, name: it.name, ex: it.id }); setMove(p, i.id, { cxAdd: cur }); }, `Спорт: ${i.id} — в комплекс «${it.name}»`);
  if (ok) toast(`В комплекс на ${short(i.eff)}: ${it.name}`);
  return ok;
}
async function cxAddNearest(exId, bi) {
  const it = exById(exId); if (!it) return;
  const tg = cxTarget(); if (!tg) { toast('Ближайших тренировок с комплексом нет'); return; }
  const cxs = cxBlocks(tg.ses);
  if (bi == null && cxs.length > 1) {
    openSheet(`<h2 class="sh-title">В какой комплекс?</h2><p class="sh-meta">${esc(it.name)} · ${esc(cap1(longDate(tg.i.eff)))}</p><div class="stack">${cxs.map(({ b, bi: k }, n) => `<button type="button" class="row" data-action="cx-add" data-id="${esc(it.id)}" data-bi="${k}"><span class="rb"><span class="t">${esc(b.title || 'Комплекс ' + (n + 1))}</span><span class="m">${(b.ex || []).map(x => x.name).slice(0, 4).map(esc).join(' · ')}</span></span><span class="s">›</span></button>`).join('')}</div>`);
    return;
  }
  const ok = await cxAddTo(tg.i, bi == null ? cxs[0].bi : bi, it);
  if (!ok) return;
  if (S.cur && S.cur.type === 'ex' && S.cur.exId === it.id) openExercise(it.id);
  else if (!S.cur && !$('#sheet').hidden) closeSheet();
  if (S.tab === 'sport') renderSportTab();
}
function cxParams(ses, bi, src) {
  const b = ses.blocks[bi] || {}, lg = src && src[bi] && src[bi].cx;
  return Object.assign({ reps: b.reps, kg: b.kg, time: b.time, rest: b.rest, rounds: b.sets }, lg || {});
}
function cxBlockHtml(i, ses, b, bi, n, src) {
  const pv = cxParams(ses, bi, src), once = cxOnce(i).map((o, oi) => ({ o, oi })).filter(z => z.o.bi === bi);
  const sb = (src && src[bi]) || {};
  const oldNote = sb.note || (Array.isArray(sb.ex) ? sb.ex.map(x => x && x.note).filter(Boolean).join('; ') : '');
  const cxDone = !!(sb.done || String(oldNote || '').trim());
  const item = (name, hint, exId, attrs, cls, extra) => {
    const it = (exId && exById(exId)) || exFind(name);
    return `<div class="cxi ${cls}" data-sort-item ${attrs}${it ? ` data-action="ex-open" data-id="${esc(it.id)}" data-from="sport:${esc(i.id)}"` : ''}><span class="cxi-ph">${it && it.poster ? `<img data-gh="${esc(it.poster)}" alt="">` : ''}</span><span class="cxi-b"><span class="cxi-t">${esc(name)}</span>${hint ? `<span class="cxi-h">${esc(hint)}</span>` : ''}</span>${extra || ''}</div>`;
  };
  const hintOf = x => String(x.hint || '').replace(/^\s*\d+\s*(·\s*)?/, '').trim();  // повторы — в параметрах комплекса
  const perm = (b.ex || []).map((x, ei) => item(x.name, hintOf(x), null, `data-kind="p" data-ei="${ei}"`, 'perm', '')).join('');
  const par = `<div class="cxo-par" data-sort-item data-sort-fixed>${CXP.map(([f, l, u]) => `<div class="cxp"><span class="cxp-l">${l}${u ? ', ' + u : ''}</span><span class="cxp-c stp"><button type="button" class="sb" data-action="cxp" data-bi="${bi}" data-f="${f}" data-d="-1" aria-label="${l}: меньше">−</button><input id="cxp-${bi}-${f}" inputmode="numeric" value="${pv[f] != null ? esc(pv[f]) : ''}" placeholder="—" aria-label="${l}"><button type="button" class="sb" data-action="cxp" data-bi="${bi}" data-f="${f}" data-d="1" aria-label="${l}: больше">+</button></span></div>`).join('')}</div>`;
  const ones = once.map(({ o, oi }) => item(o.name, 'на этот раз', o.ex, `data-kind="o" data-oi="${oi}"`, 'once', `<button type="button" class="icon-btn sm cxi-x" data-action="cx-once-del" data-oi="${oi}" aria-label="Убрать «${esc(o.name)}»">×</button>`)).join('');
  // Комплекс («Грудь в огне» и др.) по умолчанию свёрнут в одну компактную строку — разворачивается по тапу
  const key = 'wk-' + i.id + '-cx-' + bi;
  const open = S.open.has(key);
  const metaParts = [(b.ex || []).length + ' упр'];
  if (pv.kg != null) metaParts.push(pv.kg + ' кг');
  if (pv.rounds != null) metaParts.push(pv.rounds + '×' + (pv.reps != null ? pv.reps : ''));
  const badge = metaParts.join(' · ');
  return `<details class="blk blk-f cxo${cxDone ? ' full' : ''}" data-bi="${bi}" data-k="${key}" data-sort-item${open ? ' open' : ''}><summary data-sort-handle><span class="bf-t">Круг</span><span class="bf-n">${esc(b.title || 'Комплекс ' + n)}</span><span class="bf-c" data-c="${bi}" data-def="${esc(badge)}">${cxDone ? '✓' : esc(badge)}</span></summary>
    <label class="chk cxo-chk"><input type="checkbox" id="cxd-${bi}"${sb.done ? ' checked' : ''}> Круг выполнен</label>
    <div class="cxo-list" data-sort="cx" data-bi="${bi}">${perm}${par}${ones}</div>
    <input class="note-in cxo-note" id="cxn-${bi}" value="${esc(oldNote)}" placeholder="Заметка: сколько кругов сделал, что было тяжело" aria-label="Заметка к комплексу">
    <div class="cxo-acts"><button type="button" class="link-btn" data-action="cx-pick" data-bi="${bi}">+ упражнение из базы</button></div>
    <p class="cxo-tip">В рамке — комплекс. Ниже — только на эту тренировку; перетащи в рамку, чтобы осталось. Порядок — удержанием.</p></details>`;
}
// параметры комплекса: черновик тренировки сразу, программа (config) — через 1,5 с после последнего нажатия
const CXCFG = { key: '', vals: {}, t: 0 };
function cxParamChanged(bi) {
  const c = activeSportCtx(); if (c) { c.cxTouched = c.cxTouched || {}; c.cxTouched[bi] = true; }
  clearTimeout(draftT); draftT = setTimeout(() => saveDraftNow(true), 250);
  if (!c || !c.ses) return;
  if (CXCFG.key && CXCFG.key !== c.ses.key) cxCfgFlush();
  CXCFG.key = c.ses.key;
  const v = {}; CXP.forEach(([f]) => { const el = wkEl(`cxp-${bi}-${f}`); if (el) v[f] = numOrNull(el.value); });
  CXCFG.vals[bi] = v;
  clearTimeout(CXCFG.t); CXCFG.t = setTimeout(cxCfgFlush, 1500);
}
function cxCfgFlush() {
  clearTimeout(CXCFG.t);
  const key = CXCFG.key, vals = CXCFG.vals; CXCFG.key = ''; CXCFG.vals = {};
  if (!key || !Object.keys(vals).length) return;
  writeConfig(cfg => {
    const s = cfg.sport && cfg.sport.sessions && cfg.sport.sessions[key]; if (!s) return;
    Object.keys(vals).forEach(bi => {
      const b = (s.blocks || [])[bi]; if (!b || b.type !== 'Круг') return;
      const v = vals[bi];
      ['reps', 'kg', 'time', 'rest'].forEach(f => { if (v[f] == null) delete b[f]; else b[f] = v[f]; });
      if (v.rounds != null) b.sets = v.rounds;
    });
  }, `Спорт: параметры комплекса (${key})`);
}
function cxStep(bi, f, d) {
  const el = wkEl(`cxp-${bi}-${f}`); if (!el) return;
  const st = (CXP.find(x => x[0] === f) || [0, 0, 0, 1])[3];
  let v = numOrNull(el.value);
  const start = { reps: 10, kg: 8, time: 10, rest: 30, rounds: 3 };  // с пустого поля «+» ставит разумное начало
  if (v == null) v = d > 0 ? start[f] : 0; else v = Math.max(0, Math.round((v + d * st) * 100) / 100);
  el.value = String(v);
  cxParamChanged(bi);
}
// перетащил в овале / из овала / под овалом
async function cxReorder(bi, items) {
  const c = activeSportCtx(); if (!c) return;
  const i = findInst(c.id); if (!i) return;
  const key = c.ses.key, cfgB = (((((S.config || {}).sport || {}).sessions || {})[key] || {}).blocks || [])[bi];
  if (!cfgB || c.ses.replaced === 'custom') return;
  const once = cxOnce(i), pi = items.findIndex(el => el.classList.contains('cxo-par'));
  const exOf = el => el.dataset.kind === 'p' ? clone(cfgB.ex[Number(el.dataset.ei)]) : { name: once[Number(el.dataset.oi)].name, log: 'r' };
  const onceOf = el => el.dataset.kind === 'o' ? Object.assign({}, once[Number(el.dataset.oi)], { bi }) : (x => ({ bi, name: x.name, ex: (exFind(x.name) || {}).id }))(cfgB.ex[Number(el.dataset.ei)]);
  const perm = items.slice(0, pi).map(exOf), ones = items.slice(pi + 1).map(onceOf);
  ones.forEach(o => { if (!o.ex) delete o.ex; });
  const names = a => JSON.stringify(a.map(x => x.name));
  const permCh = names(perm) !== names(cfgB.ex || []), onceCh = names(ones) !== names(once.filter(o => o.bi === bi));
  if (!permCh && !onceCh) return;
  const lg = collectLog(c.ses); if (lg.any) LS.set('bj-draft-' + i.id, { blocks: lg.blocks, touched: true });
  const up = perm.length > (cfgB.ex || []).length, down = perm.length < (cfgB.ex || []).length;
  let ok = true;
  if (permCh) ok = await writeConfig(cfg => { const b = (((cfg.sport || {}).sessions || {})[key] || {}).blocks; if (b && b[bi]) b[bi].ex = perm; }, `Спорт: комплекс ${key} — ${up ? 'добавил в комплекс' : down ? 'убрал из комплекса' : 'порядок'}`);
  if (ok && onceCh) ok = await writePlan(p => { const cur = ((p.sportMoves[i.id] || {}).cxAdd || []).filter(o => o.bi !== bi); setMove(p, i.id, { cxAdd: cur.concat(ones) }); }, `Спорт: ${i.id} — разовые упражнения в комплексе`);
  if (ok) toast(up ? 'Упражнение теперь в комплексе — каждую неделю' : down ? 'Убрал из комплекса — осталось только на этот раз' : 'Порядок сохранён');
  const ni = findInst(i.id);
  if (ni && S.cur && S.cur.type === 'sport' && S.cur.id === i.id) openSport(i.id, true);
  else if (ni && c.inline) refreshPlanStage();
}
async function cxOnceDel(oi) {
  const c = activeSportCtx(); if (!c) return;
  const i = findInst(c.id); if (!i) return;
  const o = cxOnce(i)[oi]; if (!o) return;
  const lg = collectLog(c.ses); if (lg.any) LS.set('bj-draft-' + i.id, { blocks: lg.blocks, touched: true });
  if (await writePlan(p => { const cur = ((p.sportMoves[i.id] || {}).cxAdd || []).filter((x, k) => !(k === oi && x.name === o.name)); setMove(p, i.id, { cxAdd: cur }); }, `Спорт: ${i.id} — убрал «${o.name}» из комплекса`)) {
    if (c.inline) refreshPlanStage(); else openSport(i.id, true);
  }
}
function openExPicker(instId, bi) {
  const c = activeSportCtx(instId);
  if (c) saveDraftNow();
  S.cur = { type: 'expick', inst: instId, bi };
  openSheet(`<button type="button" class="link-btn ex-back" data-action="sport" data-id="${esc(instId)}">← К тренировке</button><h2 class="sh-title">Упражнение в комплекс</h2>${spExHtml('pick')}`);
  renderExGrid(true);
}

/* ---------- events wiring ---------- */
const TABS = ['plan', 'cal', 'deals', 'lessons', 'sport', 'food', 'money'];
const NAV_ORDER = ['plan', 'deals', 'sport', 'food', 'money'];
function moveNavPill(nav, animate) {
  const pill = document.getElementById('tabs-pill'); if (!pill) return;
  const idx = NAV_ORDER.indexOf(nav);
  if (idx < 0) { pill.style.opacity = '0'; return; }
  pill.style.opacity = '1';
  S.navIdx = idx;
  if (!animate) pill.style.transition = 'none';
  pill.style.transform = `translate3d(${idx * 100}%,0,0)`;
  if (!animate) { void pill.offsetWidth; pill.style.transition = ''; }
}
(function wireBendingTabs() {
  const bar = document.getElementById('tabs'); if (!bar) return;
  const bend = (e) => {
    const btn = e.target && e.target.closest && e.target.closest('.tab-btn'); if (!btn) return;
    const r = bar.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const rel = Math.max(-1, Math.min(1, ((cx - r.left) / Math.max(1, r.width) - 0.5) * 2));
    bar.style.setProperty('--tap-x', ((cx - r.left) / Math.max(1, r.width) * 100).toFixed(1) + '%');
    bar.classList.add('bending');
    bar.style.transform = `perspective(560px) rotateY(${(rel * 1.8).toFixed(2)}deg) rotateX(1.1deg) translateY(0.5px)`;
  };
  const release = () => {
    if (!bar.classList.contains('bending')) return;
    bar.classList.remove('bending');
    bar.style.transform = '';
  };
  bar.addEventListener('pointerdown', bend, { passive: true });
  bar.addEventListener('pointerup', release, { passive: true });
  bar.addEventListener('pointercancel', release, { passive: true });
  bar.addEventListener('pointerleave', release, { passive: true });
})();
function setTab(t, userAction, swipeDir) {
  if (!TABS.includes(t)) t = 'plan';
  const prevTab = S.tab;
  const sheetOpen = !$('#sheet').hidden, st = history.state && history.state.bj;
  if (!HIST.tabPop && !sheetOpen) {
    if (t !== 'plan' && st !== 'tab') histPush('tab');
    else if (t === 'plan' && st === 'tab') { HIST.mute++; try { history.back(); } catch (_) { HIST.mute--; } }
  }
  S.tab = t;
  document.body.dataset.tab = t;
  if (S.dirty.has(t)) renderTab(t);
  TABS.forEach(x => {
    const sec = $('#tab-' + x);
    if (!sec) return;
    sec.hidden = x !== t;
    sec.classList.remove('tab-enter', 'tab-enter-l', 'tab-enter-r', 'cal-expand', 'tab-swiping');
    sec.style.transform = '';
    sec.style.opacity = '';
  });
  const activeSec = $('#tab-' + t);
  if (activeSec && prevTab && prevTab !== t) {
    let dir = swipeDir;
    if (!dir && t !== 'cal' && prevTab !== 'cal') {
      const pi = NAV_ORDER.indexOf(prevTab), ni = NAV_ORDER.indexOf(t);
      if (pi >= 0 && ni >= 0 && pi !== ni) dir = ni > pi ? 'l' : 'r';
    }
    void activeSec.offsetWidth;
    const cls = t === 'cal' ? 'cal-expand' : dir === 'l' ? 'tab-enter-l' : dir === 'r' ? 'tab-enter-r' : 'tab-enter';
    activeSec.classList.add(cls);
  }
  const nav = t === 'cal' ? 'plan' : (t === 'lessons' ? 'deals' : t);
  document.querySelectorAll('.tab-btn').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === nav)));
  moveNavPill(nav, !!(userAction && prevTab && prevTab !== t));
  LS.set('bj-tab', t);
  window.scrollTo(0, 0);
  if (t === 'plan') requestAnimationFrame(() => { positionDeckPill(false); syncDeckHeight(); wireCardScrollFades(); });
  if (t === 'lessons' && S.ready) loadNotes();
}
/* Шёлково-плавные 120 Гц свайпы влево/вправо между основными разделами журнала (rAF-синхронизация) */
(function wireTabSwipes() {
  let x0 = 0, y0 = 0, t0 = 0, dx = 0, mode = null, activeSec = null, curIdx = -1, tabRaf = 0, pendDx = 0;
  const skipTarget = el => {
    if (!el || !el.closest) return false;
    if (el.closest('#deck-stage, .deck-tabs, #wk-strip, .wk-strip-shell, .rc-photos, table, pre, select, [data-sort-handle], #sheet, #focus')) return true;
    const fld = el.closest('input, textarea');
    return !!(fld && document.activeElement === fld);
  };
  const paintTab = () => {
    tabRaf = 0;
    if (!activeSec || mode !== 'h' || curIdx < 0) return;
    const d = pendDx;
    const atEdge = (curIdx === 0 && d > 0) || (curIdx === NAV_ORDER.length - 1 && d < 0);
    const damped = Math.sign(d) * Math.pow(Math.abs(d), 0.86) * (atEdge ? 0.16 : 0.52);
    const shift = Math.max(-96, Math.min(96, damped));
    activeSec.style.transform = `translate3d(${shift.toFixed(1)}px,0,0)`;
    if (!atEdge) activeSec.style.opacity = (Math.max(0.72, 1 - Math.abs(shift) / 300)).toFixed(3);
  };
  const onStart = e => {
    if (e.touches.length !== 1 || DRAG.lift) return;
    if (!$('#sheet').hidden || !$('#focus').hidden || $('#app').hidden) return;
    const idx = NAV_ORDER.indexOf(S.tab);
    if (idx < 0) return;
    const fromBar = !!(e.target && e.target.closest && e.target.closest('#tabs'));
    if (!fromBar && skipTarget(e.target)) return;
    if (tabRaf) { cancelAnimationFrame(tabRaf); tabRaf = 0; }
    curIdx = idx;
    activeSec = $('#tab-' + S.tab);
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); dx = 0; pendDx = 0; mode = null;
  };
  const onMove = e => {
    if (curIdx < 0 || e.touches.length !== 1 || DRAG.lift || mode === 'v') return;
    const ddx = e.touches[0].clientX - x0, ddy = e.touches[0].clientY - y0;
    if (!mode) {
      if (Math.abs(ddx) < 10 && Math.abs(ddy) < 10) return;
      if (Math.abs(ddx) > Math.abs(ddy) * 1.18) {
        mode = 'h';
        if (activeSec) {
          activeSec.classList.remove('tab-enter', 'tab-enter-l', 'tab-enter-r');
          activeSec.classList.add('tab-swiping');
        }
      } else { mode = 'v'; return; }
    }
    dx = pendDx = ddx;
    if (!tabRaf) tabRaf = requestAnimationFrame(paintTab);
    if (e.cancelable) e.preventDefault();
  };
  const onEnd = e => {
    if (tabRaf) { cancelAnimationFrame(tabRaf); tabRaf = 0; }
    const ct = e && e.changedTouches && e.changedTouches[0];
    if (curIdx >= 0 && ct) {
      const fdx = ct.clientX - x0, fdy = ct.clientY - y0;
      if (mode === 'h') dx = fdx;
      else if (mode !== 'v' && Math.abs(fdx) > 24 && Math.abs(fdx) > Math.abs(fdy) * 1.1 && (Date.now() - t0) < 350) {
        mode = 'h'; dx = fdx;
      }
    }
    if (mode === 'h' && curIdx >= 0) {
      const dt = Math.max(1, Date.now() - t0), vx = Math.abs(dx) / dt;
      const nextIdx = dx < 0 ? curIdx + 1 : curIdx - 1;
      const canSwitch = nextIdx >= 0 && nextIdx < NAV_ORDER.length && (Math.abs(dx) > 44 || (Math.abs(dx) > 20 && vx > 0.24));
      if (canSwitch) {
        S.tabSwipedAt = Date.now();
        setTab(NAV_ORDER[nextIdx], true, dx < 0 ? 'l' : 'r');
      } else if (activeSec) {
        activeSec.classList.remove('tab-swiping');
        activeSec.style.transform = '';
        activeSec.style.opacity = '';
      }
    } else if (activeSec) {
      activeSec.classList.remove('tab-swiping');
      activeSec.style.transform = '';
      activeSec.style.opacity = '';
    }
    curIdx = -1; activeSec = null; mode = null; dx = 0;
  };
  document.addEventListener('touchstart', onStart, { passive: true });
  document.addEventListener('touchmove', onMove, { passive: false });
  document.addEventListener('touchend', e => onEnd(e), { passive: true });
  document.addEventListener('touchcancel', e => onEnd(e), { passive: true });
})();

/* ---------- Выжимка по делу при клике на задачу дня (с копированием и ссылками) ---------- */
function extractUrls(txt) {
  const m = String(txt || '').match(/https?:\/\/[^\s)»"'>]+/gi) || [];
  return Array.from(new Set(m.map(u => u.replace(/[.,;:!?]+$/, ''))));
}
async function copyText(txt) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(txt); toast('Текст скопирован'); return; }
  } catch (_) {}
  const ta = document.createElement('textarea');
  ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0;left:-9999px';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); toast('Текст скопирован'); } catch (_) { toast('Выдели текст и скопируй'); }
  ta.remove();
}
function cleanCopyNote(raw) {
  let s = String(raw || '').trim();
  if (!s) return '';
  s = s.replace(/^(?:Antigravity|Claude)\s*\|\s*/i, '');
  s = s.replace(/^(?:из\s+[^\n|]*?по\s+просьбе\s+Олега)\s*\|\s*/i, '');
  s = s.replace(/^(?:поставлено\s+\d{1,2}\.\d{1,2}(?:\.\d{2,4})?\s+по\s+просьбе\s+Олега|со\s+слов\s+Олега\s+\d{1,2}\.\d{1,2}(?:\.\d{2,4})?)\s*/i, '');
  s = s.replace(/^\((?:[^()]*?(?:без\s+уведомлени|на\s+январск|по\s+просьбе)[^()]*)\)\s*[.,;:-]?\s*/i, '');
  s = s.replace(/^[\s.,;:|—–-]+/, '').trim();
  const m = /^\(([^()]+)\)\.?$/.exec(s);
  if (m) s = m[1].trim();
  return s;
}
function openTaskDetail(evId, evDate) {
  const ev = S.events.find(e => e.id === evId);
  if (!ev) return;
  const d = evDate || ev.date || today();
  const done = Array.isArray(ev.done) && ev.done.includes(d);
  const place = taskPlace({ ev, title: ev.title });
  const placeLabel = place === 'work' ? 'На работе' : 'Дома';
  const title = evTitle(ev);
  const rawNote = String(ev.note || '').trim();
  const note = cleanCopyNote(rawNote);
  const fullText = [title, note].filter(Boolean).join('\n\n');
  const urls = extractUrls([title, rawNote].filter(Boolean).join('\n'));
  // Ищем связанное дело из deals.json, если задача относится к проекту
  const low = ([title, rawNote].join(' ')).toLowerCase();
  const relatedDeal = ((S.deals && S.deals.deals) || []).find(dl =>
    (dl.id === 'iishka' && /иишечк|aione|rag|wol|openwrt/.test(low)) ||
    (dl.id === 'ai-hub' && /офлайн-хаб|ии-хаб|миш|tinyasr|crm/.test(low)) ||
    (dl.id === 'whale' && /кит|паяльн|муфт/.test(low))
  );
  S.cur = { type: 'td-info', evId, d, copyTxt: fullText };
  const upd = isUpdEv(ev);
  const isDutyPack = /^duty-pack-/.test(ev.id || '') || /перед\s+нарядом/i.test(title);
  openSheet(`<div class="td-info-head">
      <span class="tag${place === 'work' ? ' study' : ''}">${esc(placeLabel)}</span>
      <span class="chip">${esc(short(d))}${ev.time ? ' · ' + esc(ev.time) : ''}</span>
      ${done ? '<span class="chip good">Сделано ✓</span>' : ''}
    </div>
    <h2 class="sh-title">Информация по делу</h2>
    <div class="td-info-box"><b>${esc(title)}</b>${note ? `<p>${esc(note).replace(/\n/g, '<br>')}</p>` : '<p>Нажми «Скопировать текст» или выдели нужную часть прямо здесь.</p>'}</div>
    ${urls.length ? `<div class="td-info-links">${urls.map(u => `<a class="td-info-link" href="${esc(u)}" target="_blank" rel="noopener">${ico('ext')}<span>${esc(u.replace(/^https?:\/\//, ''))}</span></a>`).join('')}</div>` : ''}
    ${isDutyPack ? `<button type="button" class="btn sport block" style="margin-bottom:8px" data-action="duty-pack" data-date="${esc(d)}">Открыть чек-лист вещей в наряд</button>` : ''}
    ${relatedDeal ? `<button type="button" class="btn block" style="margin-bottom:8px" data-action="deal-open" data-id="${esc(relatedDeal.id)}">Открыть раздел: ${esc(relatedDeal.title)} →</button>` : ''}
    <button type="button" class="btn primary block" data-action="td-copy">${ico('copy')} Скопировать текст</button>
    <div class="td-info-acts">
      <button type="button" class="btn${done ? '' : ' money'}" data-action="td-info-done" data-id="${esc(ev.id)}" data-date="${esc(d)}">${done ? 'Вернуть в план' : '✓ Сделано'}</button>
      ${upd ? '<button type="button" class="btn" data-action="upd-open">Открыть УПД</button>' : `<button type="button" class="btn" data-action="event" data-id="${esc(ev.id)}" data-date="${esc(d)}">Изменить</button>`}
    </div>`);
}

/* ---------- Вкладка «Дела»: проекты, направления, прогресс-бары и встроенная CRM ---------- */
function dealsList() { return (S.deals && Array.isArray(S.deals.deals)) ? S.deals.deals : []; }
function dealRecalc(dl) {
  const secs = Array.isArray(dl.sections) ? dl.sections : [];
  const pcts = [];
  secs.forEach(sec => {
    const ts = Array.isArray(sec.tasks) ? sec.tasks : [];
    if (ts.length) {
      const done = ts.filter(t => t.done).length;
      const inProg = ts.filter(t => !t.done && t.crmStatus === 'in_progress').length;
      sec.progress = Math.max(0, Math.min(100, Math.round((done + inProg * 0.35) / ts.length * 100)));
    }
    pcts.push(Number(sec.progress) || 0);
  });
  if (pcts.length) dl.progress = Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length);
}
function renderDeals() {
  const box = $('#tab-deals'); if (!box) return;
  if (!S.ready) { box.innerHTML = bannerHtml(); return; }
  const list = dealsList();
  const raz = allRazborItems();
  const rTot = raz.length, rDone = raz.filter(x => x.done).length, rOpen = rTot - rDone;
  const rPct = rTot ? Math.round(rDone / rTot * 100) : 100;
  const razCard = `<button type="button" class="dl-card dl-card-razbor" style="--dc:#0EA5E9" data-action="razbor-open">
    <div class="dl-top"><span class="dl-ic">${ico('book')}</span><span class="dl-pct">${rOpen ? `${rOpen} нов.` : '✓'}</span></div>
    <div class="dl-t"><b>Разборы</b><small>Посты и рилсы из TG</small></div>
    <div class="dl-foot">
      <div class="dl-submeta"><span>${rOpen ? `Осталось: ${rOpen}` : 'Всё разобрано'}</span><b>${rDone}/${rTot}</b></div>
      <div class="dl-bar"><i style="width:${rTot ? Math.max(4, rPct) : 100}%"></i></div>
    </div>
  </button>`;
  const upd = (S.deals && S.deals.updatedAt) ? dm(S.deals.updatedAt) : '';
  const avg = list.length ? Math.round(list.reduce((a, d) => a + (Number(d.progress) || 0), 0) / list.length) : 0;
  box.innerHTML = `<div class="dl-head"><div><h2>Дела</h2><small>${list.length} ${plural(list.length, 'проект', 'проекта', 'проектов')} · общий прогресс ${avg}%${upd ? ' · синхр. ' + esc(upd) : ''}</small></div><button type="button" class="btn sm" data-action="refresh">Синхр.</button></div>
    <div class="dl-grid">${razCard}${list.map(dl => {
      const secs = Array.isArray(dl.sections) ? dl.sections : [];
      const tTot = secs.reduce((a, s) => a + ((s.tasks || []).length), 0);
      const tDone = secs.reduce((a, s) => a + ((s.tasks || []).filter(t => t.done).length), 0);
      const hasCrm = !!(dl.crm && dl.crm.enabled);
      const sub = hasCrm ? 'CRM синхронизирована' : (dl.statusLabel || (dl.subtitle || ''));
      return `<button type="button" class="dl-card" style="--dc:${esc(dl.color || '#2563EB')}" data-action="deal-open" data-id="${esc(dl.id)}">
        <div class="dl-top"><span class="dl-ic">${ico(dl.icon || 'briefcase')}</span><span class="dl-pct">${Number(dl.progress) || 0}%</span></div>
        <div class="dl-t"><b>${esc(dl.title)}</b><small>${esc(sub)}</small></div>
        <div class="dl-foot">
          <div class="dl-submeta"><span>${secs.length} ${plural(secs.length, 'разд.', 'разд.', 'разд.')} · ${tDone}/${tTot}</span>${hasCrm ? '<span class="dl-pill-tag crm">CRM</span>' : ''}</div>
          <div class="dl-bar"><i style="width:${Math.max(4, Number(dl.progress) || 0)}%"></i></div>
        </div>
      </button>`;
    }).join('')}</div>${!list.length ? '<p class="note" style="margin-top:10px">Проекты ещё не загружены. Нажми «Синхр.» справа сверху.</p>' : ''}`;
}
function openDeal(id, keepScroll) {
  const dl = dealsList().find(x => x.id === id); if (!dl) return;
  S.cur = { type: 'deal', id };
  const col = dl.color || '#2563EB';
  const secs = Array.isArray(dl.sections) ? dl.sections : [];
  const planTasks = Array.isArray(dl.planTasks) ? dl.planTasks : [];
  const crm = dl.crm && dl.crm.enabled ? dl.crm : null;
  const crmBtn = crm ? `<button type="button" class="dl-crm-btn" data-action="deal-crm" data-id="${esc(dl.id)}"><div><b>${esc(crm.label || 'Открыть CRM проекта')}</b><small>${crm.tasks ? crm.tasks.length + ' задач · ' + (crm.leads || []).length + ' пилотов' : 'Синхронизировано'}${crm.updatedAt ? ' · ' + esc(crm.updatedAt) : ''}</small></div><span>→</span></button>` : '';
  const planBlock = planTasks.length ? `<details class="dl-sec" style="--dc:${esc(col)}"><summary><span class="dl-sec-t">Открыто в плане дня</span><span class="dl-sec-b">${planTasks.length}</span></summary><div class="dl-sec-body"><div class="dl-tasks" style="margin-top:8px">${planTasks.map(pt => `<button type="button" class="dl-task" data-action="td-info" data-id="${esc(pt.id)}" data-date="${esc(pt.date)}"><span class="dl-cb">•</span><span class="dl-tx">${esc(pt.title)} <small style="color:var(--muted)">(${esc(dm(pt.date))})</small></span></button>`).join('')}</div></div></details>` : '';
  const secHtml = secs.map((sec, idx) => {
    const tasks = Array.isArray(sec.tasks) ? sec.tasks : [];
    const ideas = Array.isArray(sec.ideas) ? sec.ideas : [];
    const links = Array.isArray(sec.links) ? sec.links : [];
    const done = tasks.filter(t => t.done).length;
    const pct = Number(sec.progress) || 0;
    return `<details class="dl-sec" style="--dc:${esc(col)}" data-k="dl-${esc(dl.id)}-${esc(sec.id)}"${idx === 0 ? ' open' : openAttr('dl-' + dl.id + '-' + sec.id)}>
      <summary>
        <span class="dl-sec-t">${esc(sec.title)}</span>
        <span class="dl-sec-b">${sec.badge ? esc(sec.badge) + ' · ' : ''}${pct}%</span>
        <span class="dl-sec-bar"><i style="width:${Math.max(2, pct)}%"></i></span>
      </summary>
      <div class="dl-sec-body">
        ${sec.desc ? `<p class="dl-sec-desc">${esc(sec.desc)}</p>` : ''}
        ${tasks.length ? `<div class="dl-subh">Задачи (${done}/${tasks.length})</div><div class="dl-tasks">${tasks.map((t, ti) => `<button type="button" class="dl-task${t.done ? ' done' : ''}" data-action="deal-task" data-id="${esc(dl.id)}" data-sec="${esc(sec.id)}" data-ti="${ti}"><span class="dl-cb">${t.done ? '✓' : ''}</span><span class="dl-tx">${esc(t.text)}${t.note ? `<br><small style="color:var(--muted)">${esc(t.note)}</small>` : ''}</span></button>`).join('')}</div>` : ''}
        ${ideas.length ? `<div class="dl-subh">Идеи и заметки</div><ul class="dl-ideas">${ideas.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${links.length ? `<div class="dl-subh">Ссылки</div><div class="dl-links">${links.map(lk => `<a class="dl-link" href="${esc(lk.url)}" target="_blank" rel="noopener">${esc(lk.label)} ↗</a>`).join('')}</div>` : ''}
        <form class="dl-add-row" data-deal-add="${esc(dl.id)}" data-sec="${esc(sec.id)}" autocomplete="off"><input placeholder="+ задача или идея в раздел" enterkeyhint="done"><button type="submit" class="btn sm">+</button></form>
      </div>
    </details>`;
  }).join('');
  openSheet(`<div style="--dc:${esc(col)}">
    <div class="td-info-head"><span class="dl-pct">${Number(dl.progress) || 0}%</span>${dl.statusLabel ? `<span class="chip">${esc(dl.statusLabel)}</span>` : ''}</div>
    <h2 class="sh-title">${esc(dl.title)}</h2>
    ${dl.summary ? `<p class="sh-meta" style="line-height:1.45;margin-top:6px;user-select:text;-webkit-user-select:text">${esc(dl.summary)}</p>` : ''}
    <div class="dl-bar" style="margin-top:10px"><i style="width:${Math.max(2, Number(dl.progress) || 0)}%"></i></div>
    ${crmBtn}
    ${planBlock}
    ${secHtml}
  </div>`, !!keepScroll);
}
function openDealCrm(id, tab) {
  const dl = dealsList().find(x => x.id === id); if (!dl || !dl.crm) return;
  const crm = dl.crm;
  tab = tab || 'kanban';
  S.cur = { type: 'deal-crm', id, tab };
  const tasks = Array.isArray(crm.tasks) ? crm.tasks : [];
  const leads = Array.isArray(crm.leads) ? crm.leads : [];
  const acts = Array.isArray(crm.activity) ? crm.activity : [];
  const byOwner = owner => tasks.filter(t => (t.owner || 'Вместе') === owner);
  let body = '';
  if (tab === 'kanban') {
    const groups = [['Олег', byOwner('Олег')], ['Миша', byOwner('Миша')], ['Вместе', byOwner('Вместе')]];
    body = groups.filter(([, arr]) => arr.length).map(([own, arr]) => `<h3 class="sec">${esc(own)} · ${arr.filter(x => x.status === 'done').length}/${arr.length}</h3><div class="dl-tasks">${arr.map(t => `<div class="dl-task${t.status === 'done' ? ' done' : ''}" style="cursor:default"><span class="dl-cb">${t.status === 'done' ? '✓' : t.status === 'in_progress' ? '•' : ''}</span><span class="dl-tx"><b>${esc(t.stage || '')}</b> · ${esc(t.title)}${t.note ? `<br><small style="color:var(--muted)">${esc(t.note)}</small>` : ''}</span></div>`).join('')}</div>`).join('');
  } else if (tab === 'leads') {
    body = `<p class="sh-meta">${esc(crm.bomEstimate || '')}</p><div class="stack" style="margin-top:10px">${leads.map(l => `<div class="crm-lead"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(l.name)}</b><span class="chip">${esc(l.stage || '')}</span></div><small>${esc(l.useCase || '')}</small><small><b>${esc(l.price || '')}</b>${l.note ? ' · ' + esc(l.note) : ''}</small></div>`).join('')}</div>`;
  } else {
    body = `<div class="crm-act" style="margin-top:10px">${acts.map(a => `<div class="crm-act-i"><b>${esc(a.date)} · ${esc(a.who)}</b>${esc(a.text)}</div>`).join('')}</div>`;
  }
  const extLink = crm.url ? `<a class="btn primary block" style="margin-top:10px;text-align:center;text-decoration:none" href="${esc(crm.url)}" target="_blank" rel="noopener">Открыть веб-CRM ↗</a>` : `<p class="note" style="margin-top:10px">Синхронизировано с <span class="mono">${esc(crm.localPath || 'ai-hub-shared/crm')}</span> (${esc(crm.updatedAt || '')}). Как только поднимем веб-ссылку CRM — она откроется прямо отсюда.</p>`;
  openSheet(`<h2 class="sh-title">CRM · ${esc(dl.title)}</h2>
    <div class="seg" role="group" style="margin-top:10px">${[['kanban', 'Олег / Миша'], ['leads', 'Пилоты / BOM'], ['act', 'Лента']].map(([k, l]) => `<button type="button" data-action="crm-tab" data-id="${esc(id)}" data-tab="${k}" aria-pressed="${k === tab}">${l}</button>`).join('')}</div>
    ${body}
    ${extLink}`, true);
}
async function dealToggleTask(dealId, secId, ti) {
  const dl = dealsList().find(x => x.id === dealId); if (!dl) return;
  const sec = (dl.sections || []).find(s => s.id === secId); if (!sec || !sec.tasks || !sec.tasks[ti]) return;
  sec.tasks[ti].done = !sec.tasks[ti].done;
  dealRecalc(dl);
  cacheNow();
  openDeal(dealId, true);
  if (S.tab === 'deals') renderDeals();
  const next = await write('deals.json', d => {
    const x = (d.deals || []).find(y => y.id === dealId);
    const sc = x && (x.sections || []).find(s => s.id === secId);
    if (sc && sc.tasks && sc.tasks[ti]) { sc.tasks[ti].done = sec.tasks[ti].done; dealRecalc(x); d.updatedAt = today(); }
    return d;
  }, `Дела: ${dl.title} — отметка задачи`, S.deals || { deals: [] });
  if (next) { S.deals = next; cacheNow(); }
}
async function dealAddTask(dealId, secId, text) {
  text = String(text || '').trim(); if (!text) return;
  const dl = dealsList().find(x => x.id === dealId); if (!dl) return;
  const sec = (dl.sections || []).find(s => s.id === secId); if (!sec) return;
  sec.tasks = Array.isArray(sec.tasks) ? sec.tasks : [];
  const item = { id: 'dt' + rid().slice(0, 7), text: cap1(text), done: false };
  sec.tasks.push(item);
  dealRecalc(dl);
  cacheNow();
  openDeal(dealId, true);
  if (S.tab === 'deals') renderDeals();
  const next = await write('deals.json', d => {
    const x = (d.deals || []).find(y => y.id === dealId);
    const sc = x && (x.sections || []).find(s => s.id === secId);
    if (sc) { sc.tasks = Array.isArray(sc.tasks) ? sc.tasks : []; sc.tasks.push(item); dealRecalc(x); d.updatedAt = today(); }
    return d;
  }, `Дела: ${dl.title} + задача`, S.deals || { deals: [] });
  if (next) { S.deals = next; cacheNow(); }
}
async function shiftPeriod(delta) {
  const k = periodShift(S.period, delta);
  if (k > today()) return;
  S.period = k; renderMoney();
  await ensureMoney(periodMonths(k)); renderMoney();
}
document.addEventListener('submit', ev => {
  const fm = ev.target && ev.target.closest && ev.target.closest('form[data-deal-add]');
  if (!fm) return;
  ev.preventDefault();
  const inp = fm.querySelector('input'); if (!inp) return;
  const v = inp.value.trim(); if (!v) return;
  inp.value = '';
  dealAddTask(fm.dataset.dealAdd, fm.dataset.sec, v);
});
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-action]'); if (!b) return;
  const a = b.dataset.action, d = b.dataset.date, id = b.dataset.id;
  if (b.disabled) return;
  if (a === 'day' && S.swipedAt && Date.now() - S.swipedAt < 400) return;
  switch (a) {
    case 'tab': if (!$('#sheet').hidden) closeSheet(); setTab(b.dataset.tab, true); break;
    case 'cal-open': S.calMonth = monthKey(S.planDate || today()); S.dirty.add('cal'); setTab('cal', true); break;
    case 'deal-open': if (id) openDeal(id); break;
    case 'deal-crm': if (id) openDealCrm(id); break;
    case 'crm-tab': if (id) openDealCrm(id, b.dataset.tab); break;
    case 'deal-task': if (id && b.dataset.sec) dealToggleTask(id, b.dataset.sec, Number(b.dataset.ti)); break;
    case 'td-info': if (id) openTaskDetail(id, d); break;
    case 'td-copy': if (S.cur && S.cur.copyTxt) copyText(S.cur.copyTxt); break;
    case 'td-info-done': {
      if (id) {
        busy(b, true);
        await tdEventToggle(id, d, b);
        busy(b, false);
        renderDeals();
        openTaskDetail(id, d);
      }
      break;
    }
    case 'plan-day': selectPlanDate(d); break;
    case 'plan-today': selectPlanDate(today()); break;
    case 'deck-go': if (b.dataset.card) deckGoTo(b.dataset.card); break;
    case 'sp-pane': setSportSheetPane(b.dataset.pane || 'wk'); break;
    case 'ev-place': {
      if (S.cur && S.cur.type === 'event') {
        S.cur.place = b.dataset.place || '';
        document.querySelectorAll('[data-action="ev-place"]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      }
      break;
    }
    case 'sp-seg': S.spSeg = b.dataset.seg; LS.set('bj-sp-seg', S.spSeg); renderSportTab(); window.scrollTo(0, 0); break;
    case 'cx-add': {
      busy(b, true);
      await cxAddNearest(id, b.dataset.bi != null && b.dataset.bi !== '' ? Number(b.dataset.bi) : null);
      busy(b, false); break;
    }
    case 'cxp': cxStep(Number(b.dataset.bi), b.dataset.f, Number(b.dataset.d)); break;
    case 'cx-once-del': cxOnceDel(Number(b.dataset.oi)); break;
    case 'cx-pick': { const c = activeSportCtx(); if (c) openExPicker(c.id, Number(b.dataset.bi)); break; }
    case 'cx-pick-add': {
      const c = S.cur; if (!c || c.type !== 'expick') break;
      const i = findInst(c.inst), it = exById(id); if (!i || !it) break;
      busy(b, true);
      if (await cxAddTo(i, c.bi, it)) openSport(c.inst, true);
      busy(b, false); break;
    }
    case 'exp-cat': S.expCat = b.dataset.cat; document.querySelectorAll('[data-action="exp-cat"]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.cat === S.expCat))); renderExGrid(true); break;
    case 'td-x': {
      const k = b.dataset.k, box = b.closest('.td-i'), more = box && box.querySelector('.td-more');
      if (!more) break;
      const on = more.hidden; more.hidden = !on; box.classList.toggle('open', on); b.setAttribute('aria-expanded', String(on));
      if (on) S.open.add(k); else S.open.delete(k);
      break;
    }
    case 'td-ev': { busy(b, true); await tdEventToggle(id, d, b); busy(b, false); break; }
    case 'razbor-open': openRazborSheet(); break;
    case 'razbor-tog': {
      busy(b, true);
      await tdEventToggle(id, d, null);
      busy(b, false);
      renderDeals();
      if (S.cur && S.cur.type === 'razbor') openRazborSheet(true);
      break;
    }
    case 'ex-cat': S.exCat = b.dataset.cat; document.querySelectorAll('[data-action="ex-cat"]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.cat === S.exCat))); renderExGrid(); break;
    case 'ex-open': {
      const from = b.dataset.from || '';
      let back = null;
      if (from.startsWith('cx:')) back = { type: 'cx', id: from.slice(3) };
      else if (from.startsWith('sport:')) { if (S.cur && S.cur.type === 'sport') saveDraftNow(); back = { type: 'sport', id: from.slice(6) }; }
      openExercise(id, back); break;
    }
    case 'cx-open': openComplex(id, null); break;
    case 'ex-back': exBack(); break;
    case 'stp': stepSet(b.dataset.k, b.dataset.f, Number(b.dataset.d)); break;
    case 'set-add': {
      const c = activeSportCtx(); if (!c) return;
      const bi = Number(b.dataset.bi), ei = Number(b.dataset.ei), bl = c.ses.blocks[bi], x = bl.ex[ei];
      saveDraftNow();
      const d = LS.get('bj-draft-' + c.id), v = d && d.blocks[bi] && d.blocks[bi].ex[ei];
      c.rows[exKey(bi, ei)] = exRows(c, x, bl, bi, ei, v) + 1;
      rerenderWk(); break;
    }
    case 'drop-add': case 'drop-del': {
      const c = activeSportCtx(); if (!c) return;
      const m = /^(\d+)-(\d+)-(\d+)(?:-d(\d+))?$/.exec(b.dataset.k || ''); if (!m) return;
      const bi = Number(m[1]), ei = Number(m[2]), r = Number(m[3]);
      let base = null;
      if (a === 'drop-add') { const mw = numOrNull((wkEl(`lg-${bi}-${ei}-${r}-w`) || {}).value), st = wStepFor(bi, ei); if (mw != null) base = Math.max(0, Math.round((mw - Math.max(st, Math.round(mw * 0.2 / st) * st)) * 100) / 100); }
      saveDraftNow();
      const d = LS.get('bj-draft-' + c.id); if (!d) return;
      const x = d.blocks[bi].ex[ei]; x.sets = x.sets || [];
      while (x.sets.length < r) x.sets.push(null);
      const st = x.sets[r - 1] = x.sets[r - 1] || {};
      st.drops = Array.isArray(st.drops) ? st.drops : [];
      if (a === 'drop-add') st.drops.push(base != null ? { w: base } : {});
      else { st.drops.splice(Number(m[4]), 1); if (!st.drops.length) delete st.drops; }
      c.rows[exKey(bi, ei)] = Math.max(c.rows[exKey(bi, ei)] || 0, x.sets.length);
      LS.set('bj-draft-' + c.id, d);
      rerenderWk(); break;
    }
    case 'shop-tog': shopToggle(id); break;
    case 'books': openBooks(); break;
    case 'bk-check': busy(b, true); await booksRepoCheck(); busy(b, false); if (S.booksRepo === 'ok') toast('Репозиторий для книг на месте'); openBooks(); break;
    case 'bk-open': openBook(id); break;
    case 'bk-resume': unlockAudio(); bkResume(id); break;
    case 'bk-ch': { unlockAudio(); const k = Number(b.dataset.k), p = bkPos(id); bkPlay(id, k, k === p.ch ? p.pos : 0); openPlayer(); break; }
    case 'bk-player': openPlayer(); break;
    case 'bk-toggle': { const au = AU(); if (!S.play || !au) return; if (S.play.loading) return; if (au.paused) au.play().catch(() => {}); else au.pause(); break; }
    case 'bk-back': { const au = AU(); if (au && S.play) au.currentTime = Math.max(0, au.currentTime - 15); break; }
    case 'bk-fwd': { const au = AU(); if (au && S.play) au.currentTime = Math.min(au.duration || 1e9, au.currentTime + 30); break; }
    case 'bk-prev': bkStep(-1); break;
    case 'bk-next': bkStep(1); break;
    case 'bk-speed': { const v = Number(b.dataset.v) || 1; LS.set('bj-bk-speed', v); const au = AU(); if (au) au.playbackRate = v; renderPlayer(); break; }
    case 'bk-stop': { const au = AU(); if (au) au.pause(); bkSave(false); if (S.play && S.play.url) URL.revokeObjectURL(S.play.url); S.play = null; renderMini(); break; }
    case 'shop-clean': shopClean(); break;
    case 'shop-menu': shopFromMenu(); break;
    case 'msg-area': if (S.cur && S.cur.type === 'req') { const was = S.cur.area; S.cur.area = b.dataset.area; if ((was === 'books') !== (S.cur.area === 'books')) { S.cur.draft = ($('#msg-text') || {}).value || ''; openRequests('new', true); } else document.querySelectorAll('[data-action="msg-area"]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.area === S.cur.area))); } break;
    case 'msg-send': await sendMsg(b); break;
    case 'menu': openMenu(); break;
    case 'cl-refresh': {
      b.classList.add('busy');
      await chatPollNow(true);
      b.classList.remove('busy');
      break;
    }
    case 'cu-cal': openUsageCal(); break;
    case 'cu-cal-save': {
      const ps = numOrNull(($('#cu-ps') || {}).value), pw = numOrNull(($('#cu-pw') || {}).value);
      const rd = ($('#cu-rd') || {}).value, rt = ($('#cu-rt') || {}).value || '09:00';
      if (rd != null && rd !== '') { S.config = S.config || {}; S.config.claude = Object.assign({}, (S.config || {}).claude, { weekReset: { dow: Number(rd), hm: rt } }); }
      const s5 = cuSum(cuHours(5)), wk = cuSum(cuWeek()), ok = v => v != null && v > 0 && v <= 100;
      if (!ok(ps) && !ok(pw)) { toast('Впиши хотя бы один процент — от 1 до 100'); break; }
      if (ok(ps) && !s5) { toast('За последние 5 часов журнал ничего не записал — сессию сверим позже'); if (!ok(pw)) break; }
      if (ok(pw) && !wk) { toast('За неделю расход ещё не записан — сверим позже'); if (!ok(ps) || !s5) break; }
      busy(b, true);
      if (await writeConfig(c => { c.claude = c.claude || {}; if (ok(ps) && s5) c.claude.sessionMax = Math.round(s5 / (ps / 100)); if (ok(pw) && wk) c.claude.weekMax = Math.round(wk / (pw / 100)); c.claude.calAt = today(); if (rd != null && rd !== '') c.claude.weekReset = { dow: Number(rd), hm: rt }; }, `Расход ИИ: сверка — ${[ok(ps) ? 'сессия ' + ps + '%' : '', ok(pw) ? 'неделя ' + pw + '%' : ''].filter(Boolean).join(', ')}`)) { toast('Сверил: полоски — доля от лимитов аккаунта'); openMenu(); }
      busy(b, false); break;
    }
    case 'ready': openReadiness(); break;
    case 'streak': openStreak(); break;
    case 'anom': openAnomalies(); break;
    case 'rc-play': await rcPlay(); break;
    case 'fc': openForecast(); break;
    case 'lim': await openLimits(); break;
    case 'lim-suggest': limSuggestFill(); break;
    case 'lim-save': busy(b, true); await limitsSave(); busy(b, false); break;
    case 'm-sub': setMoneySubtab(b.dataset.k); break;
    case 'mq-pick': busy(b, true); await openQuickSpend(b.dataset.k); busy(b, false); break;
    case 'mq-photo': { const inp = $('#m-photo'); if (inp) inp.click(); break; }
    case 'mq-text': { const f = $('#money-add'); if (f) { f.hidden = !f.hidden; renderMoneyQuick(); if (!f.hidden) { const ta = $('#m-text'); if (ta) ta.focus(); } } break; }
    case 'mq-preset': { const inp = $('#mq-amt'); if (inp) { inp.value = b.dataset.v || ''; inp.focus(); } break; }
    case 'mq-save': busy(b, true); await saveQuickSpend(false); busy(b, false); break;
    case 'mq-cool': busy(b, true); await saveQuickSpend(true); busy(b, false); break;
    case 'cd-add': openCooldownAdd(); break;
    case 'cd-save': busy(b, true); await saveCooldownAdd(); busy(b, false); break;
    case 'cd-buy': busy(b, true); await cooldownBuy(b.dataset.id); busy(b, false); break;
    case 'cd-drop': busy(b, true); await cooldownDrop(b.dataset.id); busy(b, false); break;
    case 'rec': openRecurring(); break;
    case 'rec-add': { const o = (S.recur || recurringGuess()).find(x => x.k === b.dataset.k); if (o) openRegular(null, { name: o.name, amount: o.amount, day: o.day, cat: cats().includes(o.cat) ? o.cat : otherCat(), match: [o.k] }); break; }
    case 'rec-no': busy(b, true); await recurringNo(b.dataset.k); busy(b, false); break;
    case 'en-open': openEnglish(); break;
    case 'en-start': enStart(); break;
    case 'en-ans': enAnswer(Number(b.dataset.k)); break;
    case 'qz-open': openQuiz(b.dataset.id); break;
    case 'qz-ans': qzAnswer(Number(b.dataset.k)); break;
    case 'qz-next': if (S.cur && S.cur.type === 'qz') { S.cur.i++; qzShow(); } break;
    case 'en-next': if (S.cur && S.cur.type === 'en') { S.cur.i++; enShow(); } break;
    case 'ben-open': openBenefits(); break;
    case 'upd-open': await updLoad(); openUpd(); break;
    case 'pult-open': { const u = LS.get('bj-pult'); if (u) { window.open(u, '_blank'); break; } pultSetup(); break; }
    case 'pult-set': pultSetup(); break;
    case 'pult-save': {
      const v = (($('#pult-url') || {}).value || '').trim();
      if (!/^http:\/\/[\w.-]+:\d+\/\?k=[\w-]+$/i.test(v)) { toast('Вставь адрес из окна setup.ps1 целиком: http://…:8787/?k=…'); break; }
      LS.set('bj-pult', v); sheetDone(); toast('Пульт сохранён — открываю'); window.open(v, '_blank'); break;
    }
    case 'news-ok': { const seen = new Set(LS.get('bj-news-seen') || []); (S.news || []).forEach(x => x && x.id && seen.add(x.id)); LS.set('bj-news-seen', Array.from(seen)); render(); break; }
    case 'news-all': openNews(); { const seen = new Set(LS.get('bj-news-seen') || []); (S.news || []).forEach(x => x && x.id && seen.add(x.id)); LS.set('bj-news-seen', Array.from(seen)); render(); } break;
    case 'news-open': openNews(); break;
    case 'pg-open': openPage(b.dataset.id); break;
    case 'pg-check': await pageMark(b.dataset.id, b.dataset.k, v => !v); break;
    case 'pg-count': await pageMark(b.dataset.id, b.dataset.k, v => Math.max(0, (Number(v) || 0) + Number(b.dataset.d || 1))); break;
    case 'upd-st': busy(b, true); await updSet(id, { st: b.dataset.st }); busy(b, false); break;
    case 'upd-add': {
      const t = (($('#upd-t') || {}).value || '').trim();
      if (!t) { toast('Впиши, что сделать'); break; }
      const it = { id: rid(), title: t, size: ($('#upd-size') || {}).value || 'm', who: ($('#upd-who') || {}).value || 'oleg', st: 'todo', added: today() };
      const n = (($('#upd-n') || {}).value || '').trim(); if (n) it.note = n;
      busy(b, true);
      const next = await write('upd.json', d => { d.items = Array.isArray(d.items) ? d.items : []; d.items.push(it); return d; }, 'УПД: ' + t, { items: [] });
      busy(b, false);
      if (next) { S.upd = next; S.updAdd = false; openUpd(); }
      break;
    }
    case 'upd-new': S.updAdd = !S.updAdd; openUpd(); break;
    case 'upd-send': {
      const x = ((S.upd && S.upd.items) || []).find(i => i.id === id); if (!x) return;
      const c = (($('#upd-c-' + CSS.escape(id)) || {}).value || '').trim();
      const text = `УПД: ${x.title}${x.note ? '\n' + x.note : ''}${c ? '\n\nКомментарий: ' + c : ''}`;
      busy(b, true);
      const ok = await writeRequests(list => { list.push({ id: 'q' + rid().slice(0, 10), text, date: today(), ts: Date.now(), status: 'new', upd: x.id }); }, 'Чат: УПД — ' + x.title.slice(0, 40));
      if (ok) { await write('upd.json', d => { d.items = Array.isArray(d.items) ? d.items : []; const y = d.items.find(i => i.id === id); if (y) { y.sent = today(); if (y.st === 'todo') y.st = 'doing'; } return d; }, 'УПД: отправлено в чат', { items: [] }).then(nx => { if (nx) S.upd = nx; }); toast('Отправлено в чат — ответ придёт туда'); openUpd(); }
      busy(b, false); break;
    }
    case 'ben-st': busy(b, true); await benSet(id, b.dataset.st); busy(b, false); break;
    case 'close': case 'close-all': closeSheet(); break;
    case 'back': navBack(); break;
    case 'refresh': closeSheet(); loadAll(); checkVersion(true); break;
    case 'app-force-update': closeSheet(); toast('Обновляю оболочку журнала…'); applyAppUpdate(String(Date.now())); break;
    case 'settings': openSettings(); break;
    case 'logout': try { Object.keys(localStorage).filter(k => k.startsWith('bj-')).forEach(k => localStorage.removeItem(k)); } catch (_) {} GH.cred = null; closeSheet(); location.reload(); break;
    case 'study': openStudy(d, b.dataset.key, Number(b.dataset.part)); break;
    case 'study-done': if (S.cur && S.cur.type === 'study') { busy(b, true); const e = S.cur.e; await studyDone(e, e.date < today() ? e.date : today()); busy(b, false); } break;
    case 'study-block': busy(b, true); await blockFlow(d, reasonVal('st-reason') || reasonVal('dy-reason')); busy(b, false); break;
    case 'add-study': openAddStudy(d); break;
    case 'add-sport': openAddSport(d); break;
    case 'add-sport-key': busy(b, true); await addSport(d, b.dataset.key); busy(b, false); break;
    case 'add-sport-custom': {
      const lines = (($('#as-custom') && $('#as-custom').value) || '').split('\n').map(s => s.trim()).filter(Boolean);
      if (!lines.length) { toast('Впиши упражнения, каждое с новой строки'); return; }
      busy(b, true); await addSport(d, null, lines); busy(b, false); break;
    }
    case 'study-on': busy(b, true); await studyOn(id, d); busy(b, false); break;
    case 'sleep': openSleep(d || today()); break;
    case 'sleep-save': {
      const c = S.cur; if (!c || c.type !== 'sleep') return;
      const bed = $('#sl-bed').value, wake = $('#sl-wake').value, note = ($('#sl-note').value || '').trim();
      if (!bed || !wake) { toast('Укажи, во сколько лёг и встал'); return; }
      busy(b, true);
      if (await writeSleep(days => { const rec = { bed, wake }; if (note) rec.note = note; days[c.d] = rec; }, `Сон ${c.d}: ${bed}–${wake}`)) { sheetDone(); toast('Сон записан: ' + hm(sleepMin({ bed, wake }))); }
      busy(b, false); break;
    }
    case 'sleep-del': { const c = S.cur; if (!c || c.type !== 'sleep') return; busy(b, true); if (await writeSleep(days => { delete days[c.d]; }, `Сон ${c.d}: удалён`)) { sheetDone(); toast('Удалено'); } busy(b, false); break; }
    case 'sp-restore': busy(b, true); await setSportState(id, 'done'); busy(b, false); break;
    case 'sp-extra-del': {
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Нажми ещё раз, чтобы удалить'; return; }
      busy(b, true);
      if (await writePlan(p => { p.sportExtra = p.sportExtra.filter(x => x.id !== id); delete p.sportMoves[id]; }, `Спорт: удалена добавленная тренировка ${id}`)) { S.sportList = S.sportList.filter(x => x.id !== id); sheetDone(); toast('Тренировка удалена'); }
      busy(b, false); break;
    }
    case 'done-toggle': S.showAllDone = !S.showAllDone; renderLessons(); break;
    case 'ideas': S.cur = null; openRequests('new', false, b.dataset.area || 'sport'); break;
    case 'req-tab': openRequests(b.dataset.tab); break;
    case 'cl-tap': {
      if (!(S.cur && S.cur.type === 'req') || (ev.target.closest && ev.target.closest('a'))) break;
      S.cur.sel = S.cur.sel === id ? null : id; refreshFeed();
      const row = b.closest('.cl-row'); if (S.cur.sel && row) { const ch = $('#cl-chat'), el = document.getElementById(row.id); if (ch && el && el.getBoundingClientRect().bottom > ch.getBoundingClientRect().bottom) el.scrollIntoView({ block: 'end', behavior: 'smooth' }); }
      break;
    }
    case 'cl-goto': {
      const el = document.getElementById(b.dataset.to); if (!el) { toast('Это сообщение выше — нажми «Показать раньше»'); break; }
      el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
      break;
    }
    case 'cl-reply': {
      if (!(S.cur && S.cur.type === 'req')) break;
      S.cur.re = id; S.cur.reMe = !!b.dataset.me; S.cur.sel = null;
      clCtxRefresh(); refreshFeed();
      const t = $('#msg-text'); if (t) try { t.focus({ preventScroll: true }); } catch (_) { t.focus(); }
      break;
    }
    case 'cl-pick': {
      const x = clItems().find(y => y.id === id), k = Number(b.dataset.k), t = x && x.choices[k]; if (!t) break;
      busy(b, true);
      await writeRequests(list => { list.push({ id: 'q' + rid().slice(0, 10), text: t, date: today(), ts: Date.now(), status: 'new', re: id, pick: k }); }, 'Ответ в чат: ' + t.slice(0, 50));
      busy(b, false); clScrollEnd(); break;
    }
    case 'cl-copy': {
      const a2 = id.startsWith('a:'), x = clItems().find(y => y.id === (a2 ? id.slice(2) : id)); if (!x) break;
      try { await navigator.clipboard.writeText(a2 ? x.answer : (x.text || x.transcript || '')); toast('Скопировано'); } catch (_) { toast('Не получилось скопировать'); }
      if (S.cur) { S.cur.sel = null; refreshFeed(); } break;
    }
    case 'cl-reply-x': if (S.cur && S.cur.type === 'req') { S.cur.re = null; S.cur.reMe = false; clCtxRefresh(); } break;
    case 'cl-files-x': { const f = $('#msg-files'); if (f) f.value = ''; clCtxRefresh(); clBarState(); break; }
    case 'cl-area-x': if (S.cur && S.cur.type === 'req') { S.cur.area = ''; clCtxRefresh(); } break;
    case 'cl-more': {
      if (!(S.cur && S.cur.type === 'req')) break;
      const ch = $('#cl-chat'), fromEnd = ch ? ch.scrollHeight - ch.scrollTop : 0;
      S.cur.limit = (S.cur.limit || 60) + 60; refreshFeed();
      if (ch) ch.scrollTop = ch.scrollHeight - fromEnd; break;
    }
    case 'cl-rec': recStart(); break;
    case 'cl-rec-x': recStop(false); break;
    case 'cl-rec-send': recStop(true); break;
    case 'cl-play': voicePlay(b.dataset.path, b); break;
    case 'cl-strip': if (S.cur && S.cur.type === 'req') { S.cur.strip = S.cur.strip === id ? null : id; refreshFeed(); } break;
    case 'out-retry': { const j = OUT.jobs.find(x => x.id === b.dataset.id); if (j) { j.st = 'wait'; j.err = ''; refreshFeed(); outRun(); } break; }
    case 'out-drop': { const j = OUT.jobs.find(x => x.id === b.dataset.id); if (j && j.voice && !confirm('Удалить это голосовое? Оно ещё не отправлено.')) break; OUT.jobs = OUT.jobs.filter(x => x.id !== b.dataset.id); if (j && j.voice) VQ.del(j.id); refreshFeed(); break; }
    case 'idea-save': await ideaSave(b, b.dataset.area); break;
    case 'idea-del': {
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Точно?'; return; }
      busy(b, true);
      if (await writeIdeas(list => { const k = list.findIndex(x => x.id === id); if (k >= 0) list.splice(k, 1); }, 'Идея удалена')) refreshFeed();
      busy(b, false); break;
    }
    case 'rq-edit': if (S.cur && S.cur.type === 'req') { S.cur.editId = id; S.cur.sel = null; refreshFeed(); const t = $('#rq-edit'); if (t && t.focus) t.focus(); } break;
    case 'rq-edit-cancel': if (S.cur && S.cur.type === 'req') { S.cur.editId = null; refreshFeed(); } break;
    case 'rq-edit-save': {
      const text = (($('#rq-edit') && $('#rq-edit').value) || '').trim();
      if (!text) { toast('Запрос пустой — лучше удали его'); return; }
      busy(b, true);
      if (await writeRequests(list => { const r = list.find(x => x.id === id); if (r) { r.text = text; r.edited = today(); } }, 'Сообщение в чате изменено')) { if (S.cur && S.cur.type === 'req') S.cur.editId = null; toast('Сохранено'); refreshFeed(); }
      busy(b, false); break;
    }
    case 'note': openNote(b.dataset.path); break;
    case 'note-link': {
      const name = norm(b.dataset.name || '').split('#')[0];
      const f = ((S.notes && S.notes.files) || []).find(p => norm(p.split('/').pop().replace(/\.md$/i, '')) === name);
      if (f) openNote(f); else toast('Такой заметки нет в репозитории');
      break;
    }
    case 'notes-setup': openNotesSetup(); break;
    case 'notes-reload': S.noteCache = {}; loadNotes(true); break;
    case 'notes-save': {
      const repo = ($('#nt-repo').value || '').trim().replace(/^.*github\.com\//, '').replace(/^[^/]+\//, '').replace(/\.git$/, ''), path = ($('#nt-path').value || '').trim().replace(/^\/+|\/+$/g, '');
      if (!repo) { toast('Впиши имя репозитория'); return; }
      busy(b, true);
      if (await writeConfig(c => { c.notes = { repo, path }; }, `Заметки: ${repo}${path ? '/' + path : ''}`)) { closeSheet(); S.notes = null; S.noteCache = {}; loadNotes(true); toast('Сохранено'); }
      busy(b, false); break;
    }
    case 'acct-cards': openCards(); break;
    case 'auto-setup': openAutoSetup(); break;
    case 'budget': openBudget(); break;
    case 'demo-toggle': if (demo()) LS.del('bj-demo'); else LS.set('bj-demo', 1); sheetDone(); render(); toast(demo() ? 'Демо-режим: долги и кредиты скрыты' : 'Демо-режим выключен'); break;
    case 'q-edit': openQuarter(); break;
    case 'q-save': busy(b, true); await quarterSave(); busy(b, false); break;
    case 'dates': openDates(); break;
    case 'dates-save': busy(b, true); await datesSave(); busy(b, false); break;
    case 'shop': openShopChat(); break;
    case 'shop-days': openShop(Number(b.dataset.days)); break;
    case 'shop-tick': { const got = new Set(LS.get('bj-shop-got') || []), k = b.dataset.key; if (got.has(k)) got.delete(k); else got.add(k); LS.set('bj-shop-got', Array.from(got)); openShop(); break; }
    case 'shop-add': { const v = ($('#shop-add').value || '').trim(); if (v) { LS.set('bj-shop-extra', (LS.get('bj-shop-extra') || []).concat([v])); openShop(); } break; }
    case 'shop-clear': { const got = new Set(LS.get('bj-shop-got') || []); LS.set('bj-shop-extra', (LS.get('bj-shop-extra') || []).filter(n => !got.has('x:' + norm(n)))); LS.set('bj-shop-got', []); openShop(); break; }
    case 'focus-start': timerStart(b.dataset.n, true); break;
    case 'focus-hide': hideFocus(); break;
    case 'focus-pause': { const tm = timerState(); if (!tm) break; if (tm.paused) { tm.pausedMs = (tm.pausedMs || 0) + (Date.now() - tm.paused); delete tm.paused; } else tm.paused = Date.now(); LS.set('bj-timer', tm); openFocus(); break; }
    case 'timer-stop-real': hideFocus(); openTimerStop(); break;
    case 'duty-on': busy(b, true); await setDuty(d, true); busy(b, false); break;
    case 'duty-off': busy(b, true); await setDuty(d, false); busy(b, false); break;
    case 'duty-pack': openDutyPack(d); break;
    case 'dp-tog': {
      const items = dutyPackItems(d), txt = items[Number(b.dataset.idx)]; if (!txt) break;
      const r = dutyPackRec(d), set = new Set(r.done);
      if (set.has(txt)) set.delete(txt); else set.add(txt);
      r.done = Array.from(set);
      dutyPackSaveRec(d, r);
      openDutyPack(d, true);
      break;
    }
    case 'dp-add': {
      const inp = $('#dp-new'), txt = (inp && inp.value || '').trim();
      if (!txt) { if (inp) inp.focus(); break; }
      const r = dutyPackRec(d);
      if (!dutyPackItems(d).includes(txt)) r.extra.push(txt);
      dutyPackSaveRec(d, r);
      openDutyPack(d, true);
      break;
    }
    case 'dp-reset': {
      const r = dutyPackRec(d); r.done = [];
      dutyPackSaveRec(d, r);
      openDutyPack(d, true);
      break;
    }
    case 'abs-new': openAbsence(null, d); break;
    case 'absence': openAbsence(b.dataset.id); break;
    case 'abs-type': if (S.cur && S.cur.type === 'absence') { S.cur.a = Object.assign({}, S.cur.a, { type: b.dataset.type, from: $('#ab-from').value || S.cur.a.from, to: $('#ab-to').value || S.cur.a.to, note: $('#ab-note').value }); openAbsence(S.cur.a.id, null); if (!S.cur.a.id) { $('#ab-from').value = S.cur.a.from; } } break;
    case 'abs-save': busy(b, true); await absenceSave(false); busy(b, false); break;
    case 'abs-del': busy(b, true); await absenceSave(true); busy(b, false); break;
    case 'timer-start': timerStart(b.dataset.n); break;
    case 'timer-stop': openFocus(); break;
    case 'timer-cancel': LS.del('bj-timer'); renderTimerChip(); hideFocus(); closeSheet(); break;
    case 'timer-save': {
      const c = S.cur; if (!c || c.type !== 'timer') break;
      busy(b, true);
      const ok = await logStudy(c.min, c.n, today(), 'timer');
      busy(b, false);
      if (!ok) break;
      LS.del('bj-timer'); renderTimerChip();
      if (b.dataset.done) {
        const st = buildStudy(); const e = st.entries.find(x => x.date === today() && (!c.n || String(x.L.n) === String(c.n)));
        S.skipActual = true;
        if (e) await studyDone(e, today()); else { S.skipActual = false; openAddStudy(today()); }
      } else { sheetDone(); toast('Время сохранено: ' + hmShort(c.min)); }
      break;
    }
    case 'actual-set': { const c = S.cur; if (!c || c.type !== 'actual') break; busy(b, true); const ok = await logStudy(Number(b.dataset.min), c.n, c.date, 'manual'); busy(b, false); if (ok) { sheetDone(); toast('Записал: ' + hmShort(Number(b.dataset.min))); } break; }
    case 'lesson-feel': {
      busy(b, true); const ok = await setFeel(b.dataset.n, b.dataset.v); busy(b, false);
      if (ok) { document.querySelectorAll('[data-action="lesson-feel"]').forEach(x => x.classList.toggle('on', x === b)); if (S.cur && S.cur.type === 'feel') { sheetDone(); toast('Записал: ' + b.dataset.v + '/5'); } }
      break;
    }
    case 'weight': openWeight(d); break;
    case 'weight-save': busy(b, true); await weightSave(false); busy(b, false); break;
    case 'weight-del': busy(b, true); await weightSave(true); busy(b, false); break;
    case 'buy': openBuy(b.dataset.id); break;
    case 'buy-new': openBuy(null); break;
    case 'buy-save': busy(b, true); await buySave(); busy(b, false); break;
    case 'buy-done': busy(b, true); await buySave('done'); busy(b, false); break;
    case 'buy-del': busy(b, true); await buySave('del'); busy(b, false); break;
    case 'budget-save': busy(b, true); await budgetSave(); busy(b, false); break;
    case 'reg': openRegular(b.dataset.id); break;
    case 'reg-new': openRegular(null); break;
    case 'reg-save': busy(b, true); await regularSave(false); busy(b, false); break;
    case 'reg-del': busy(b, true); await regularSave(true); busy(b, false); break;
    case 'goal': openGoal(b.dataset.id); break;
    case 'goal-save': busy(b, true); await goalSave(); busy(b, false); break;
    case 'pf-open': openPortfolio('prog'); break;
    case 'pf-tab': openPortfolio(b.dataset.tab); break;
    case 'rev-open': openReview(b.dataset.type || 'week', b.dataset.from || null); break;
    case 'rev-type': openReview(b.dataset.type, null); break;
    case 'rev-prev': if (S.rev) openReview(S.rev.type, revShift(S.rev.type, S.rev.from, -1)); break;
    case 'rev-next': if (S.rev) openReview(S.rev.type, revShift(S.rev.type, S.rev.from, 1)); break;
    case 'notes-check': busy(b, true); await checkNotesPushed(); busy(b, false); toast(S.notesPush && S.notesPush.pushed ? 'Заметки за сегодня на месте ✓' : 'Пока не вижу отправленных заметок за сегодня'); break;
    case 'notes-skip': LS.set('bj-notes-skip', today()); renderPlan(); break;
    case 'auto-test': autoTest(); break;
    case 'copy': {
      const t = b.dataset.text || '';
      try { await navigator.clipboard.writeText(t); toast('Скопировано'); } catch (_) { toast('Не скопировалось — выдели текст и скопируй вручную'); }
      break;
    }
    case 'cards-save': busy(b, true); await cardsSave(); busy(b, false); break;
    case 'unblock': busy(b, true); if (await writePlan(p => { delete p.studyDays[d]; }, `Учёба: окно ${d} возвращено`)) { S.shift = {}; sheetDone(); toast('Окно вернул'); render(); } busy(b, false); break;
    case 'day': openDay(d); break;
    case 'day-extra': busy(b, true); if (await writePlan(p => { p.studyDays[d] = { extra: Number(b.dataset.min) }; }, `Учёба: доп. окно ${d}`)) { S.shift = {}; sheetDone(); toast('Окно добавлено, уроки подтянулись'); } busy(b, false); break;
    case 'day-unextra': busy(b, true); if (await writePlan(p => { delete p.studyDays[d]; }, `Учёба: доп. окно ${d} убрано`)) { sheetDone(); toast('Окно убрано'); } busy(b, false); break;
    case 'cal-prev': calShift(-1); break;
    case 'cal-next': calShift(1); break;
    case 'ev-new': openEvent(null, d); break;
    case 'event': openEvent(id); break;
    case 'ev-save': busy(b, true); await eventSave(); busy(b, false); break;
    case 'ev-del': {
      const e = S.cur && S.cur.ev; if (!e || !e.id) return;
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Нажми ещё раз, чтобы удалить'; return; }
      busy(b, true); if (await writeEvents(list => { const k = list.findIndex(x => x.id === e.id); if (k >= 0) list.splice(k, 1); }, `События: удалено «${e.title}»`)) { sheetDone(); toast('Событие удалено'); } busy(b, false); break;
    }
    case 'sport': openSport(id); break;
    case 'sport-inline': await expandInlineSport(id); break;
    case 'sport-collapse': collapseInlineSport(id); break;
    case 'sp-done': {
      busy(b, true);
      const c = sheetSport(id);
      if (c) { const lg = collectLog(c.ses); if (lg.any) { const i = findInst(id); if (i && !(await saveLog(i, c.ses, lg.blocks))) { busy(b, false); return; } } }
      if (S.inlineOpen === id) S.inlineOpen = '';
      if (S.inlineSport && S.inlineSport.id === id) S.inlineSport = null;
      S.deckCard = ''; S.lastDeckLead = '';
      await setSportState(id, 'done'); busy(b, false); break;
    }
    case 'sp-save-log': {
      const c = sheetSport(id), i = findInst(id); if (!c || !i) return;
      const lg = collectLog(c.ses);
      if (!lg.any) { toast('Пока нечего сохранять: впиши вес или повторы'); return; }
      busy(b, true);
      if (await saveLog(i, c.ses, lg.blocks)) {
        toast('Подходы сохранены');
        if (!c.inline) openSport(id, true);
        else refreshPlanStage();
      }
      busy(b, false); break;
    }
    case 'sp-skip': {
      busy(b, true);
      if (S.inlineOpen === id) S.inlineOpen = '';
      if (S.inlineSport && S.inlineSport.id === id) S.inlineSport = null;
      S.deckCard = ''; S.lastDeckLead = '';
      await setSportState(id, 'skipped', undefined, sheetSport(id) ? reasonVal('sp-reason') : undefined);
      busy(b, false); break;
    }
    case 'sp-clear': busy(b, true); S.deckCard = ''; S.lastDeckLead = ''; await setSportState(id, null); busy(b, false); break;
    case 'sp-other': {
      const note = (($('#sp-note') && $('#sp-note').value) || '').trim();
      if (!note) { toast('Напиши, что сделал вместо программы'); if ($('#sp-note')) $('#sp-note').focus(); return; }
      busy(b, true);
      if (S.inlineOpen === id) S.inlineOpen = '';
      if (S.inlineSport && S.inlineSport.id === id) S.inlineSport = null;
      S.deckCard = ''; S.lastDeckLead = '';
      await setSportState(id, 'other', note, reasonVal('sp-reason') || undefined); busy(b, false); break;
    }
    case 'sp-unmove': { const i = findInst(id); if (!i) return; busy(b, true); if (await writePlan(p => setMove(p, id, { movedTo: undefined }), `Спорт: ${id} возвращено`)) { sheetDone(); toast('Вернул на ' + short(i.orig)); } busy(b, false); break; }
    case 'sp-move-auto': { const i = findInst(id); if (i && S.cur && S.cur.auto) { busy(b, true); await commitMove(i, S.cur.auto, reasonVal('sp-reason')); busy(b, false); } break; }
    case 'sp-move-date': {
      const i = findInst(id); const v = $('#sp-date') && $('#sp-date').value;
      if (!i || !v) return;
      if (v < today()) { toast('Выбери сегодня или позже'); return; }
      if (v === i.eff) { closeSheet(); return; }
      busy(b, true); await commitMove(i, planMove(i, v), reasonVal('sp-reason')); busy(b, false); break;
    }
    case 'sp-as': {
      const i = findInst(id); if (!i) return;
      const k = b.dataset.as;
      if (k === ((i.ov && i.ov.as) || i.key) && !(i.ov && i.ov.custom)) return;
      busy(b, true);
      if (await writePlan(p => setMove(p, id, { as: k === i.key ? undefined : k, custom: undefined, swap: undefined }), `Спорт: ${id} заменена на ${k}`)) { LS.del('bj-draft-' + id); LS.del('bj-wkord-' + id); toast('Тренировка заменена'); const ni = findInst(id); if (ni) openSport(id); }
      busy(b, false); break;
    }
    case 'sp-custom': {
      const lines = (($('#sp-custom') && $('#sp-custom').value) || '').split('\n').map(s => s.trim()).filter(Boolean);
      if (!lines.length) { toast('Впиши упражнения, каждое с новой строки'); return; }
      busy(b, true);
      if (await writePlan(p => setMove(p, id, { custom: lines, as: undefined, swap: undefined }), `Спорт: ${id} — своя тренировка`)) { LS.del('bj-draft-' + id); LS.del('bj-wkord-' + id); toast('Тренировка заменена'); openSport(id); }
      busy(b, false); break;
    }
    case 'sp-as-clear': busy(b, true); if (await writePlan(p => setMove(p, id, { as: undefined, custom: undefined, swap: undefined }), `Спорт: ${id} — по программе`)) { LS.del('bj-draft-' + id); LS.del('bj-wkord-' + id); toast('Вернул тренировку по программе'); openSport(id); } busy(b, false); break;
    case 'ex-swap': { const f = wkEl(`swf-${b.dataset.b}-${b.dataset.e}`); if (f) { f.hidden = !f.hidden; if (!f.hidden) { const inp = f.querySelector('input'); if (inp) inp.focus(); } } break; }
    case 'ex-swap-once': case 'ex-swap-perm': case 'ex-unswap': {
      const c = activeSportCtx(); if (!c) return;
      const bi = Number(b.dataset.b), ei = Number(b.dataset.e), key = bi + '.' + ei;
      const inp = wkEl(`swi-${bi}-${ei}`);
      const name = inp ? inp.value.trim() : '';
      const i = findInst(c.id); if (!i) return;
      const lg = collectLog(c.ses); if (lg.any) LS.set('bj-draft-' + i.id, { blocks: lg.blocks, touched: true });
      busy(b, true);
      let ok = false;
      if (a === 'ex-unswap') ok = await writePlan(p => { const sw = Object.assign({}, (p.sportMoves[i.id] || {}).swap || {}); delete sw[key]; setMove(p, i.id, { swap: sw }); }, `Спорт: ${i.id} — вернул упражнение`);
      else if (!name) { toast('Впиши, чем заменить'); busy(b, false); return; }
      else if (a === 'ex-swap-once') ok = await writePlan(p => { const sw = Object.assign({}, (p.sportMoves[i.id] || {}).swap || {}); sw[key] = name; setMove(p, i.id, { swap: sw }); }, `Спорт: ${i.id} — замена упражнения`);
      else {
        const sk = c.ses.key;
        ok = await writeConfig(cfg => { const s = cfg.sport.sessions[sk]; if (!s.blocks) s.blocks = itemsToBlocks(s.items); const x = s.blocks[bi] && s.blocks[bi].ex[ei]; if (x) x.name = name; }, `Программа ${sk}: ${name}`);
        if (ok && i.ov && i.ov.swap && i.ov.swap[key]) ok = await writePlan(p => { const sw = Object.assign({}, (p.sportMoves[i.id] || {}).swap || {}); delete sw[key]; setMove(p, i.id, { swap: sw }); }, `Спорт: ${i.id} — замена в программе`);
      }
      busy(b, false);
      if (ok) {
        toast(a === 'ex-swap-perm' ? 'Упражнение заменено в программе' : a === 'ex-unswap' ? 'Вернул упражнение' : 'Заменил на этот раз');
        if (c.inline) refreshPlanStage(); else openSport(i.id, true);
      }
      break;
    }
    case 'st-tail-done': { const st = S.studyCache || buildStudy(); const e0 = st.entries[0]; if (e0) { busy(b, true); await studyDone(Object.assign({}, e0, { last: true }), d); busy(b, false); } break; }
    case 'st-tail-skip': busy(b, true); if (await writePlan(p => { p.studyDays[d] = { blocked: true }; }, `Учёба: пропуск ${d}`)) toast('Пропуск записан'); busy(b, false); break;
    case 'lesson': openLesson(id); break;
    case 'lesson-ph': openLessonPh(Number(b.dataset.n)); break;
    case 'le-need': if (S.cur) { S.cur.need = b.dataset.need === '' ? null : Number(b.dataset.need); document.querySelectorAll('[data-action="le-need"]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); } break;
    case 'le-save': busy(b, true); await lessonSave(); busy(b, false); break;
    case 'le-up': busy(b, true); await lessonMove(-1); busy(b, false); break;
    case 'le-down': busy(b, true); await lessonMove(1); busy(b, false); break;
    case 'le-undone': { const l = S.cur && S.cur.l; if (!l) return; busy(b, true); if (await writeLessons(list => { const x = list.find(y => y.id === l.id); if (x) { delete x.done; delete x.progress; delete x.progressDates; } }, `Учёба: урок ${l.n} снова в очереди`)) { sheetDone(); toast(`Урок ${l.n} снова в очереди`); } busy(b, false); break; }
    case 'le-del': {
      const l = S.cur && S.cur.l; if (!l) return;
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Нажми ещё раз, чтобы удалить'; return; }
      busy(b, true); if (await writeLessons(list => { const k = list.findIndex(y => y.id === l.id); if (k >= 0) list.splice(k, 1); }, `Учёба: урок ${l.n} удалён`)) { sheetDone(); toast(`Урок ${l.n} удалён`); } busy(b, false); break;
    }
    case 'req': S.cur = null; openRequests('new'); break;
    case 'rq-add': {
      const text = (($('#rq-text') && $('#rq-text').value) || '').trim();
      if (!text) { toast('Напиши, что сделать'); if ($('#rq-text')) $('#rq-text').focus(); return; }
      busy(b, true);
      if (await writeRequests(list => { list.push({ id: 'q' + rid().slice(0, 10), text, date: today(), ts: Date.now(), status: 'new' }); }, 'Чат: ' + text.slice(0, 50))) { toast('Отправлено в чат.'); openRequests(); }
      busy(b, false); break;
    }
    case 'rq-del': {
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Точно?'; return; }
      busy(b, true);
      if (await writeRequests(list => { const k = list.findIndex(r => r.id === id); if (k >= 0) list.splice(k, 1); }, 'Сообщение в чате удалено')) refreshFeed();
      busy(b, false); break;
    }
    case 'ev-done': {
      const c = S.cur; if (!c || c.type !== 'event' || !c.ev.id) return;
      const e = c.ev, occ = d || c.occ;
      const wasDone = Array.isArray(e.done) && e.done.includes(occ);
      busy(b, true);
      if (await writeEvents(list => {
        const x = list.find(y => y.id === e.id); if (!x) return;
        const set = new Set(x.done || []);
        const on = Object.assign({}, x.doneOn || {});
        if (set.has(occ)) { set.delete(occ); delete on[occ]; }
        else { set.add(occ); on[occ] = today(); }
        x.done = Array.from(set).sort(); if (!x.done.length) delete x.done;
        if (Object.keys(on).length) x.doneOn = on; else delete x.doneOn;
      }, `События: «${e.title}» ${occ} — ${wasDone ? 'снята отметка' : 'сделано'}`)) {
        closeSheet();
        const nx = e.repeat ? nextOccurrence(e, addDays(occ, 1)) : null;
        toast(wasDone ? 'Отметка снята' : nx ? `Отмечено. Следующий раз: ${short(nx)}` : 'Отмечено');
      }
      busy(b, false); break;
    }
    case 'food-prev': S.foodDate = addDays(S.foodDate, -1); renderFood(); break;
    case 'food-next': S.foodDate = addDays(S.foodDate, 1); renderFood(); break;
    case 'meal-pick': openMealPick(b.dataset.meal); break;
    case 'fq-meal': S.fqMeal = b.dataset.meal; S.fqText = ($('#fq-text') || {}).value || S.fqText || ''; renderFood(); break;
    case 'fq-add': {
      const el = $('#fq-text'), text = el ? el.value : '';
      busy(b, true);
      if (await addFoodText(S.fqMeal || mealByTime(), text)) { S.fqText = ''; if (el) el.value = ''; renderFood(); }
      busy(b, false); break;
    }
    case 'fq-fav': {
      const r = recipeById(id), meal = S.fqMeal || mealByTime(); if (!r) return;
      busy(b, true);
      if (await writeMeals(days => { const day = days[S.foodDate] = days[S.foodDate] || {}; (day[meal] = Array.isArray(day[meal]) ? day[meal] : []).push(r.id); stampMeal(day, meal); }, `Еда ${S.foodDate}: ${MEAL_NAME[meal]} — ${r.title}`)) toast(`${MEAL_NAME[meal]}: ${r.title}`);
      busy(b, false); break;
    }
    case 'meal-portion': openPortion(b.dataset.meal, Number(b.dataset.idx)); break;
    case 'portion-x': busy(b, true); await portionSave({ x: Number(b.dataset.x) }); busy(b, false); break;
    case 'portion-g': { const g = numOrNull(($('#pt-g') || {}).value); if (!g || g <= 0) { toast('Впиши граммы'); break; } busy(b, true); await portionSave({ g: Math.round(g) }); busy(b, false); break; }
    case 'food-targets': openFoodTargets(); break;
    case 'ftg-goal': if (S.cur && S.cur.type === 'ftg') { S.cur.goal = b.dataset.goal; document.querySelectorAll('[data-action="ftg-goal"]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); ftgCalc(); } break;
    case 'ftg-calc': ftgCalc(); break;
    case 'ftg-save': await ftgSave(b); break;
    case 'pr-find': await productByCode(($('#pr-code') || {}).value); break;
    case 'pr-meal': if (S.cur && S.cur.type === 'product') { S.cur.meal = b.dataset.meal; document.querySelectorAll('[data-action="pr-meal"]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); const sv = document.querySelector('[data-action="pr-save"]'); if (sv) sv.textContent = `Добавить в «${MEAL_NAME[b.dataset.meal]}»`; } break;
    case 'pr-save': await productSave(b); break;
    case 'meal-quick': busy(b, true); await quickDishes(b.dataset.meal, $('#mp-name') && $('#mp-name').value); busy(b, false); break;
    case 'meal-sel': {
      const c = S.cur; if (!c || c.type !== 'meal') return;
      const k = c.sel.indexOf(id); if (k >= 0) c.sel.splice(k, 1); else c.sel.push(id);
      document.querySelectorAll(`.dish[data-action="meal-sel"][data-id="${CSS.escape(id)}"]`).forEach(x => x.classList.toggle('sel', k < 0));
      const bar = $('#mp-bar'); if (bar) { bar.hidden = !c.sel.length; const bt = bar.querySelector('button'); if (bt) bt.textContent = `Добавить ${c.sel.length > 1 ? c.sel.length + ' ' + plural(c.sel.length, 'блюдо', 'блюда', 'блюд') : c.sel.length ? '«' + ((recipeById(c.sel[0]) || {}).title || '') + '»' : ''}`; }
      break;
    }
    case 'meal-add-sel': {
      const c = S.cur; if (!c || c.type !== 'meal' || !c.sel.length) return;
      const meal = b.dataset.meal, ids = c.sel.slice(), names = ids.map(x => (recipeById(x) || {}).title).filter(Boolean);
      busy(b, true);
      if (await writeMeals(days => { const day = days[S.foodDate] = days[S.foodDate] || {}; const arr = day[meal] = Array.isArray(day[meal]) ? day[meal] : []; ids.forEach(x => arr.push(x)); stampMeal(day, meal); }, `Еда ${S.foodDate}: ${MEAL_NAME[meal]} — ${names.join(', ').slice(0, 60)}`)) { sheetDone(); toast(`${MEAL_NAME[meal]}: ${names.join(', ')}`.slice(0, 90)); }
      busy(b, false); break;
    }
    case 'meal-add': {
      const meal = b.dataset.meal, r = recipeById(id); if (!r) return;
      busy(b, true);
      if (await writeMeals(days => { const day = days[S.foodDate] = days[S.foodDate] || {}; (day[meal] = Array.isArray(day[meal]) ? day[meal] : []).push(id); stampMeal(day, meal); }, `Еда ${S.foodDate}: ${MEAL_NAME[meal]} — ${r.title}`)) { sheetDone(); toast(`${MEAL_NAME[meal]}: ${r.title}`); }
      busy(b, false); break;
    }
    case 'meal-remove': {
      const meal = b.dataset.meal, idx = Number(b.dataset.idx);
      busy(b, true);
      await writeMeals(days => { const day = days[S.foodDate]; if (day && Array.isArray(day[meal])) { day[meal].splice(idx, 1); if (!day[meal].length) { delete day[meal]; if (day.t) delete day.t[meal]; if (day.t && !Object.keys(day.t).length) delete day.t; } if (!Object.keys(day).length) delete days[S.foodDate]; } }, `Еда ${S.foodDate}: убрано из «${MEAL_NAME[meal]}»`);
      busy(b, false); break;
    }
    case 'recipe': openRecipe(id); break;
    case 'rc-new': openRecipeNew(b.dataset.meal); break;
    case 'rc-meal': {
      const c = S.cur; if (!c) return;
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(on));
      if (c.type === 'recipe-new') { if (on) c.meals.add(b.dataset.meal); else c.meals.delete(b.dataset.meal); }
      break;
    }
    case 'rc-save': await recipeSave(b); break;
    case 'rc-edit-save': {
      const c = S.cur; if (!c || c.type !== 'recipe') return;
      const title = $('#rc-title').value.trim() || c.r.title;
      const meals = Array.from(document.querySelectorAll('[data-action="rc-meal"][aria-pressed="true"]')).map(x => x.dataset.meal);
      busy(b, true);
      const nv = k => { const el = $('#rn-' + k); return el ? numOrNull(el.value) : undefined; };
      const nums = { g: nv('g'), kcal: nv('kcal'), protein: nv('protein'), fat: nv('fat'), carbs: nv('carbs') }, was = dishNums(c.r) || {};
      const changed = ['g', 'kcal', 'protein', 'fat', 'carbs'].some(k => nums[k] !== undefined && (nums[k] == null ? was[k] != null : was[k] == null || Math.abs(r1(was[k]) - nums[k]) > 0.05));
      if (await writeRecipes(list => { const x = list.find(r => r.id === c.r.id); if (x) { x.title = title; x.meals = meals; if (changed && nums.kcal != null) { ['g', 'kcal', 'protein', 'fat', 'carbs'].forEach(k => { if (nums[k] != null) x[k] = nums[k]; else delete x[k]; }); x.src = 'manual'; delete x.est; if (x.per100 && x.g) x.per100 = { kcal: r1(x.kcal / x.g * 100), p: r1((x.protein || 0) / x.g * 100), f: r1((x.fat || 0) / x.g * 100), c: r1((x.carbs || 0) / x.g * 100) }; } } }, `Рецепт: ${title}${changed ? ' — КБЖУ' : ''}`)) { sheetDone(); toast('Сохранено'); }
      busy(b, false); break;
    }
    case 'rc-del': {
      const c = S.cur; if (!c || (c.type !== 'recipe' && c.type !== 'combo')) return;
      const rid0 = c.type === 'combo' ? c.id : c.r.id, r0 = recipeById(rid0); if (!r0) return;
      const usedIn = S.recipes.filter(x => isCombo(x) && (x.parts || []).includes(rid0));
      if (usedIn.length) { toast(`Нельзя удалить: входит в «${usedIn[0].title}». Сначала убери из составного.`); return; }
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Нажми ещё раз, чтобы удалить'; return; }
      busy(b, true);
      if (await writeRecipes(list => { const k = list.findIndex(r => r.id === rid0); if (k >= 0) list.splice(k, 1); }, `Еда: удалено «${r0.title}»`)) { sheetDone(); toast('Удалено'); }
      busy(b, false); break;
    }
    case 'rc-attach': openRecipeNew(null, id); break;
    case 'combo-new': openCombo(null, b.dataset.meal); break;
    case 'combo-edit': openCombo(id); break;
    case 'combo-with': { openCombo(null, null); if (S.cur && S.cur.type === 'combo') { S.cur.parts.add(id); const chip = document.querySelector(`#cb-parts [data-id="${id}"]`); if (chip) chip.setAttribute('aria-pressed', 'true'); } break; }
    case 'combo-part': { const c = S.cur; if (!c || c.type !== 'combo') return; const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); if (on) c.parts.add(id); else c.parts.delete(id); break; }
    case 'combo-meal': { const c = S.cur; if (!c || c.type !== 'combo') return; const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); if (on) c.meals.add(b.dataset.meal); else c.meals.delete(b.dataset.meal); break; }
    case 'combo-save': await comboSave(b); break;
    case 'acct': openAccount(id); break;
    case 'acct-new': openAccount(null); break;
    case 'acct-save': busy(b, true); await accountSave(); busy(b, false); break;
    case 'acct-del': {
      const c = S.cur; if (!c || c.type !== 'acct' || !c.a.id) return;
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Нажми ещё раз, чтобы удалить'; return; }
      busy(b, true);
      if (await writeConfig(cfg => { const l = ((cfg.money || {}).accounts) || []; const k = l.findIndex(x => x.id === c.a.id); if (k >= 0) l.splice(k, 1); }, `Деньги: удалено «${c.a.name}»`)) { sheetDone(); toast('Удалено'); }
      busy(b, false); break;
    }
    case 'm-prev': shiftPeriod(-1); break;
    case 'm-next': shiftPeriod(1); break;
    case 'mrow': openExpense(id); break;
    case 'me-save': busy(b, true); await expenseSave(); busy(b, false); break;
    case 'me-del': {
      const x = S.cur && S.cur.x; if (!x) return;
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Нажми ещё раз, чтобы удалить'; return; }
      busy(b, true); if (await writeMonth(monthKey(x.date), items => items.filter(y => y.id !== x.id), `Деньги: удалена запись «${x.name}»`)) { sheetDone(); toast('Запись удалена'); } busy(b, false); break;
    }
  }
});
function calShift(d) {
  S.calMonth = monthShift(S.calMonth, d); renderCal();
  const g = document.querySelector('#cal-body .cal-grid');
  if (g && g.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) g.animate([{ transform: `translateX(${d * 28}px)`, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'ease-out' });
}
(function calSwipe() {
  const el = document.getElementById('tab-cal'); if (!el) return;
  let x0 = 0, y0 = 0, t0 = 0;
  el.addEventListener('touchstart', e => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); }, { passive: true });
  el.addEventListener('touchend', e => {
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - t0 < 800) { S.swipedAt = Date.now(); calShift(dx < 0 ? 1 : -1); }
  }, { passive: true });
})();
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('#sheet').hidden) navBack(); });
document.addEventListener('submit', ev => {
  if (ev.target && ev.target.classList && ev.target.classList.contains('td-add')) {
    ev.preventDefault(); const inp = ev.target.querySelector('input'); const v = inp ? inp.value : '';
    if (!String(v || '').trim()) { if (inp) { inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake'); inp.focus(); } return; }
    if (inp) inp.value = '';
    tdAdd(ev.target.dataset.date, v, ev.target.dataset.place || ''); return;
  }
  if (ev.target && ev.target.id === 'shop-form') { ev.preventDefault(); const inp = $('#shop-in'); if (inp && inp.value.trim()) { shopAdd(inp.value); inp.value = ''; } if (inp) inp.focus(); }
});
let draftT;
$('#notes-q').addEventListener('input', ev => notesSearch(ev.target.value));
document.addEventListener('input', ev => {
  if (ev.target && ev.target.id === 'ex-q') { S.exQ = ev.target.value; renderExGrid(); }
  if (ev.target && ev.target.id === 'exp-q') { S.expQ = ev.target.value; renderExGrid(true); }
  const cxm = ev.target && ev.target.id && /^cxp-(\d+)-/.exec(ev.target.id); if (cxm) cxParamChanged(Number(cxm[1]));
  if (ev.target && ev.target.id && /^cxn-\d+$/.test(ev.target.id)) { const c = activeSportCtx(); if (c) c.touched = true; clearTimeout(draftT); draftT = setTimeout(() => saveDraftNow(true), 400); wkProgress(); }
  if (ev.target && ev.target.id && ev.target.id.startsWith('lg-')) {
    const c = activeSportCtx();
    if (c) {
      c.touched = true;
      const m = /^lg-(\d+-\d+-\d+)/.exec(ev.target.id);
      if (m && ev.target.value.trim()) markSetTime(m[1]);
      clearTimeout(draftT);
      draftT = setTimeout(() => saveDraftNow(true), 300);
      wkProgress();
    }
  }
  if (ev.target && ev.target.id === 'msg-text') { clGrow(); if (S.cur && S.cur.type === 'req') S.cur.draft = ev.target.value; }
  if (ev.target && ev.target.id === 'fq-text') { S.fqText = ev.target.value; clearTimeout(S.fqT); S.fqT = setTimeout(() => { const pv = $('#fq-prev'); if (pv) pv.innerHTML = fqPrevHtml(S.fqText); }, 150); }
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Enter' && ev.target && ev.target.id === 'fq-text') { ev.preventDefault(); const bt = document.querySelector('[data-action="fq-add"]'); if (bt && !bt.disabled) bt.click(); }
  if (ev.key === 'Enter' && ev.target && ev.target.id === 'dp-new') { ev.preventDefault(); const bt = document.querySelector('[data-action="dp-add"]'); if (bt) bt.click(); }
});
$('#sheet').addEventListener('input', ev => {
  if (ev.target.id === 'ev-n') repNote();
  if (ev.target.id === 'sl-bed' || ev.target.id === 'sl-wake') sleepDurNote();
});
document.addEventListener('change', async ev => {
  const el = ev.target;
  if (el.id === 'pg-ex') { S.pgEx = el.value; const box = document.getElementById('pg-chart'); if (box) box.innerHTML = exChartHtml(el.value, exSeries()[el.value]); return; }
  if (el.id && (el.id.startsWith('lg-') || /^cxd-\d+$/.test(el.id)) && el.type === 'checkbox') {
    const c = activeSportCtx(); if (c) { saveDraftNow(true); wkProgress(); }
    return;
  }
  if (el.matches && el.matches('[data-slot]')) {
    const k = el.dataset.slot, v = Number(el.value);
    if (await writeConfig(c => {
      c.study = c.study || {}; c.study.slots = c.study.slots || {};
      // старые окна остаются в силе для прошлых дней
      const y = addDays(today(), -1), h = Array.isArray(c.study.slotHistory) ? c.study.slotHistory : [];
      if (!h.some(x => x.until >= y)) { h.push({ until: y, slots: Object.assign({}, c.study.slots) }); c.study.slotHistory = h; }
      c.study.slots[k] = v; if (c.study.labels) delete c.study.labels[k];
    }, `Учёба: окно ${DOW_S[Number(k)]} = ${v} мин`)) { S.shift = {}; toast(`${DOW_S[Number(k)]}: ${v ? dur(v) : 'без учёбы'}`); }
  } else if (el.id === 'm-cur') {
    if (await writeConfig(c => { c.currency = el.value; }, 'Валюта: ' + el.value)) toast('Валюта: ' + el.value);
  } else if (el.id === 'm-period') {
    const v = Number(el.value);
    if (await writeConfig(c => { c.money = c.money || {}; c.money.periodStart = v; }, `Деньги: месяц бюджета с ${v}-го`)) { S.period = null; ensurePeriod(); await ensureMoney(periodMonths(S.period)); renderMoney(); toast(v === 1 ? 'Месяц бюджета — календарный' : `Месяц бюджета начинается ${v}-го`); }
  } else if (el.id === 'm-photo') {
    const files = el.files ? Array.from(el.files) : []; el.value = '';
    if (files.length) uploadReceipts(files);
  } else if (el.id === 'me-kind') {
    const box = $('#me-catbox'); const x = S.cur && S.cur.x;
    if (box) box.innerHTML = expenseCatBlock(el.value, x && kindOf(x) === el.value ? x.cat : catsFor(el.value)[0], x && x.dir);
  } else if (el.id === 'ev-unit' || el.id === 'ev-n' || el.id === 'ev-date') {
    repNote();
  } else if (el.id === 'wk-photo') {
    const files = Array.from(el.files || []); el.value = '';
    if (files.length) wkPhotoUpload(files);
  } else if (el.id === 'msg-files') {
    clCtxRefresh(); clBarState();
  } else if (el.id === 'rc-files' || el.id === 'id-files') {
    const n = el.files ? el.files.length : 0, lab = $(el.id === 'rc-files' ? '#rc-files-label' : '#id-files-label');
    if (lab) lab.textContent = n ? `Выбрано файлов: ${n}` : (el.id === 'rc-files' ? 'Выбрать фото или видео' : 'Добавить фото или видео');
  } else if (el.id === 'fq-code') {
    const f = el.files && el.files[0]; el.value = '';
    if (f) scanCode(f);
  } else if (el.dataset && el.dataset.foodPhoto) {
    const f = el.files && el.files[0], meal = el.dataset.foodPhoto; el.value = '';
    if (f) foodPhoto(meal, f);
  } else if (el.id === 'sl-bed' || el.id === 'sl-wake') {
    sleepDurNote();
  }
});
$('#lesson-add').addEventListener('submit', async ev => {
  ev.preventDefault();
  const inp = $('#la-title'), title = inp.value.trim();
  if (!title) { inp.focus(); return; }
  let n = 0;
  const ok = await writeLessons(list => { n = Math.max(10, ...list.map(l => Number(l.n) || 0)) + 1; list.push({ id: 'l' + n, n, title, order: Math.max(0, ...list.map(ord)) + 1 }); }, 'Учёба: новый урок в очереди');
  if (ok) { inp.value = ''; toast(`Урок ${n} добавлен в очередь`); }
});
$('#money-add').addEventListener('submit', async ev => {
  ev.preventDefault();
  const ta = $('#m-text'), err = $('#m-err'), btn = $('#m-submit');
  const date = $('#m-date').value || today();
  const kind = $('#m-kind').value || 'spend';
  const res = parseSpend(ta.value);
  if (!res.items.length) {
    err.textContent = ta.value.trim() ? 'Не нашёл суммы. Пиши так: хлеб 45, такси 320.' : 'Напиши, что и за сколько.';
    err.hidden = false; return;
  }
  const now = Date.now();
  const recs = res.items.map((x, k) => {
    const r = { id: rid(), date, time: hhmm(new Date()), name: x.name, amount: x.amount, kind, acc: 'tbank', ts: now + k };
    if (kind === 'spend') { const c = categorize(x.name); r.cat = c.cat; if (!c.known) r.auto = true; }
    else { r.cat = catsFor(kind)[0]; if (kind === 'transfer') r.dir = 'out'; }
    return r;
  });
  btn.disabled = true;
  const mk = monthKey(date);
  const ok = await writeMonth(mk, items => items.concat(recs), `Деньги: +${recs.length} (${date})`);
  btn.disabled = false;
  if (!ok) return;
  if (res.bad.length) { ta.value = res.bad.join(', '); err.textContent = 'Для этого не нашёл сумму. Допиши и добавь ещё раз.'; err.hidden = false; }
  else { ta.value = ''; err.hidden = true; }
  toast(`Записал: ${recs.length} · ${fmt(recs.reduce((a, x) => a + x.amount, 0))} ${curSym()}`);
  if (date < S.period || date > periodEnd(S.period)) { S.period = periodOf(date); await ensureMoney(periodMonths(S.period)); }
  renderMoney();
});

/* ---------- v2: иконки, раскрытие, плитки ---------- */
const ICP = {
  rocket: '<path d="M12 15c-1.5-1.5-2.5-3-3-5 1.5-4 4.5-6.5 9-7-.5 4.5-3 7.5-7 9"/><path d="M9 10H5.5L4 13l3.5 1M14 15v3.5L11 20l-1-3.5"/><path d="M6 18c-1 .5-1.5 1.5-2 2 .5-.5 1.5-1 2-2"/><circle cx="14.5" cy="9.5" r="1.3"/>',
  menu: '<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>',
  bolt: '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>',
  flame: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.7 1.2 2.6 2.5 3 .4-3-.4-5.4 0-8z"/>',
  check: '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.2 2.3 2.3 4.7-4.8"/>',
  bars: '<path d="M5 20V11M12 20V4M19 20v-7"/>',
  star: '<path d="m12 3 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
  shield: '<path d="M12 3 20 6v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  scale: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 10a5 5 0 0 1 7 0L13 13"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M12 9v11M4 13h16M12 9c-2-4-6-4-6-1.5S10 9 12 9zm0 0c2-4 6-4 6-1.5S14 9 12 9z"/>',
  sms: '<path d="M4 5h16v11H9l-5 4z"/><path d="m13 7-3 4h4l-3 4"/>',
  film: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M2.5 12h3M18.5 12h3M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1"/>',
  cart: '<path d="M3 4h2l2.4 11h10.2L20 8H6.2"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  play: '<path d="M8 5.5v13l10-6.5z"/>',
  clip: '<path d="M20 11.5 12.2 19.3a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/>',
  send: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="5" height="7" rx="2"/><rect x="16" y="14" width="5" height="7" rx="2"/>',
  cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  book: '<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5z"/><path d="M5 20.5A2.5 2.5 0 0 1 7.5 18H19v3H7.5"/>',
  dumb: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  scan: '<path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4"/><path d="M8 8v8M11 8v8M14 8v8M17 8v8"/>',
  warn: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4M12 17h.01"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  briefcase: '<rect x="3" y="7.5" width="18" height="12.5" rx="2.5"/><path d="M8.5 7.5V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5v2M3 12.5h18"/>',
  home: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9.5V19.5a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5"/><path d="M9.5 20.5v-6h5v6"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.5h17M8 3v3.5M16 3v3.5"/><circle cx="8.5" cy="13.5" r="1"/><circle cx="12" cy="13.5" r="1"/><circle cx="15.5" cy="13.5" r="1"/><circle cx="8.5" cy="17" r="1"/><circle cx="12" cy="17" r="1"/>',
  wallet: '<rect x="3.5" y="6" width="17" height="13" rx="2.5"/><path d="M3.5 10h17M15.5 14.5h2"/>',
  layers: '<rect x="4" y="4" width="16" height="6.5" rx="2"/><rect x="4" y="13.5" width="16" height="6.5" rx="2"/>',
  slides: '<rect x="3" y="5" width="12.5" height="14" rx="2.5"/><path d="M18.5 7.5v9"/>',
  cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  compass: '<circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  ext: '<path d="M14 4h6v6M10 14 20 4"/><path d="M20 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h4"/>'
};
const ico = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICP[n] || ''}</svg>`;
const openAttr = k => S.open.has(k) ? ' open' : '';
document.addEventListener('toggle', e => { const el = e.target; if (el && el.dataset && el.dataset.k) { if (el.open) S.open.add(el.dataset.k); else S.open.delete(el.dataset.k); } }, true);
function ring(pct, size, cls) {
  const r = (size - 6) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, pct || 0));
  return `<svg class="ring ${cls || ''}" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="rg-bg"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="rg-fg" stroke-dasharray="${(c * v / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
}
const hmClock = m => Math.floor(m / 60) + ':' + pad(m % 60);

/* ---------- индекс готовности: сон + нагрузка + наряды ---------- */
// личная норма сна: config.sleepNorm = {from: "7:15", to: "8:15"}
function sleepBand() { const n = (S.config && S.config.sleepNorm) || {}; const lo = toMin(n.from) || 435, hi = toMin(n.to) || 495; return { lo: Math.max(300, lo), hi: Math.max(lo, hi) }; }
function readiness(d) {
  d = d || today();
  const days = S.sleep.days || {}, reasons = [];
  const ab = absenceOn(d);
  if (ab && ab.type === 'sick') return { score: 15, level: 'low', label: 'Отдых', reasons: ['больничный — тренировки и тяжёлые темы подождут'] };
  const last = sleepMin(days[d]);
  const prev = [1, 2].map(k => sleepMin(days[addDays(d, -k)])).filter(Boolean);
  let sleepScore = 60;
  const band = sleepBand();
  if (last) {
    const cap = x => Math.min(x, band.lo);
    const avg = (cap(last) * 2 + prev.reduce((a, b) => a + cap(b), 0)) / (2 + prev.length);
    sleepScore = Math.max(0, Math.min(100, (avg - 300) / (band.lo - 300) * 100));
    reasons.push(`сон ${hmClock(last)}${prev.length ? `, до этого ${prev.map(hmClock).join(' и ')}` : ''} (твоя норма ${hmClock(band.lo)}–${hmClock(band.hi)})`);
    if (last > band.hi + 15) { sleepScore -= Math.min(35, Math.round((last - band.hi) / 60 * 20)); reasons.push('спал дольше нормы — по твоим наблюдениям после такого весь день вялый'); }
    if (/просып/i.test(days[d].note || '')) { sleepScore -= 10; reasons.push('сон с пробуждениями'); }
    const bm = bedMin(days[d]);
    if (bm != null && bm > 25 * 60) { sleepScore -= 10; reasons.push(`лёг в ${days[d].bed} — поздно`); }
  } else reasons.push('сон этой ночи не отмечен');
  const week = sleepAvg(7);
  if (week && week.n >= 4 && week.avg < 390) { sleepScore -= 10; reasons.push(`за неделю недосып: в среднем ${hmClock(week.avg)}`); }
  let load = 100;
  const sport = buildSport(addDays(d, -3), d).filter(i => i.state === 'done' || i.state === 'other');
  const on = k => sport.filter(i => i.eff === addDays(d, -k));
  if (on(1).some(i => i.kind === 'strength')) { load -= 35; reasons.push('вчера силовая'); }
  else if (on(1).length) { load -= 15; reasons.push('вчера кардио'); }
  if (on(2).some(i => i.kind === 'strength')) { load -= 15; reasons.push('позавчера силовая'); }
  let score = sleepScore * 0.6 + load * 0.4;
  if (dutyOn(addDays(d, -1))) { score -= 25; reasons.push('после наряда'); }
  if (dutyOn(d)) { score -= 10; reasons.push('сегодня наряд'); }
  score = Math.round(Math.max(0, Math.min(100, score)));
  const level = score >= 75 ? 'good' : score >= 55 ? 'mid' : 'low';
  return { score, level, label: { good: 'Можно тяжёлую', mid: 'Обычный день', low: 'Лёгкий день' }[level], reasons };
}
function openReadiness() {
  const r = readiness(), t = today();
  const sp = (S.sportList || []).filter(i => i.eff === t && !i.state);
  const hasStr = sp.some(i => i.kind === 'strength'), hasCardio = sp.some(i => i.kind === 'cardio'), study = studyCap(t);
  const tips = [];
  if (r.level === 'low') {
    if (hasStr) tips.push('Силовая сегодня — лёгкая версия: на подход меньше, веса −10%. Или перенеси на завтра.');
    if (hasCardio) tips.push('Кардио — спокойный темп 20–30 минут.');
    if (study.cap > 0 && !study.blocked) tips.push('Учёба — повторение и заметки вместо новой тяжёлой темы.');
    tips.push('Лечь до 23:30.');
  } else if (r.level === 'mid') tips.push(hasStr ? 'Силовая по плану, без рекордов.' : 'Всё по плану.');
  else tips.push(hasStr ? 'Хороший день, чтобы прибавить вес или повторы.' : 'Хороший день для сложной темы или тяжёлой тренировки.');
  openSheet(`<div class="rd-hero lvl-${r.level}">${ring(r.score, 112, 'rd')}<div class="rd-n"><b>${r.score}</b><span>${esc(r.label)}</span></div></div>
    <h2 class="sh-title">Готовность на сегодня</h2>
    <ul class="rd-list">${r.reasons.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <div class="rd-tip lvl-${r.level}">${tips.map(x => `<p>${esc(x)}</p>`).join('')}</div>
    <p class="note">Считается из сна за 2–3 ночи, тренировок за 2 дня и нарядов. Это подсказка, а не приговор.</p>
    <div class="sh-acts"><button type="button" class="btn block" data-action="sleep" data-date="${sleepTarget()}">Отметить сон</button></div>`);
}
function weekProgress(sport) {
  const t = today(), from = mondayOf(t), to = addDays(from, 6);
  let plan = 0, done = 0;
  for (const i of sport) if (i.eff >= from && i.eff <= to && i.state !== 'skipped') { plan++; if (i.state === 'done' || i.state === 'other') done++; }
  const st = ((S.config || {}).study || {}).start || from;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (d < st) continue;
    const c = studyCap(d);
    if (activity(d)) { plan++; done++; } else if (c.cap > 0 && !c.blocked) plan++;
  }
  return { plan, done };
}
function tilesHtml(sport) {
  const t = today(), s = (S.sleep.days || {})[t], m = sleepMin(s), a = sleepAvg(7);
  const r = readiness(t), st = streakInfo() || { cur: 0, best: 0 }, w = weekProgress(sport);
  const wp = w.plan ? w.done / w.plan * 100 : 0;
  return `<div class="tiles">
    <button type="button" class="tile t-sleep" data-action="sleep" data-date="${sleepTarget()}"><span class="ti">${ico('moon')}</span><span class="tv">${m ? hmClock(m) : '—'}</span><span class="tk">${m ? 'сон' + (a && a.n > 1 ? ' · ср ' + hmClock(a.avg) : '') : 'отметь сон'}</span></button>
    <button type="button" class="tile t-ready lvl-${r.level}" data-action="ready"><span class="ti">${ico('bolt')}</span><span class="tv">${r.score}</span><span class="tk">${{ good: 'в форме', mid: 'обычный день', low: 'полегче' }[r.level]}</span></button>
    <button type="button" class="tile t-streak${st.cur ? '' : ' off'}" data-action="streak"><span class="ti">${ico('flame')}</span><span class="tv">${st.cur}</span><span class="tk">${plural(st.cur, 'день', 'дня', 'дней')} подряд</span></button>
    <button type="button" class="tile t-week" data-action="rev-open" data-type="week"><span class="ti tr">${ring(wp, 34, 'wk')}</span><span class="tv">${w.done}<small>/${w.plan}</small></span><span class="tk">дела недели</span></button>
  </div>`;
}
function openStreak() {
  const s = streakInfo() || { cur: 0, best: 0, todayDone: false };
  openSheet(`<div class="rd-hero lvl-streak"><span class="big-ic">${ico('flame')}</span><div class="rd-n"><b>${s.cur}</b><span>${plural(s.cur, 'день', 'дня', 'дней')} подряд</span></div></div>
    <h2 class="sh-title">Серия</h2>
    <p class="sh-meta">Рекорд — ${s.best} ${plural(s.best, 'день', 'дня', 'дней')}.${s.todayDone ? ' Сегодня уже засчитан.' : ' Сегодня ещё не засчитан.'}</p>
    <p class="note">День засчитывается за урок или тренировку. Пустые дни, наряд, отпуск и больничный серию не рвут — рвёт только пропуск запланированного.</p>`);
}

/* ---------- цели квартала: кольца ---------- */
function qShort(g) {
  if (g.type === 'lessons') return 'Уроки';
  if (g.type === 'workouts') return 'Тренировки';
  if (g.type === 'hours') return 'Часы';
  const t = String(g.title || QT[g.type] || '').replace(/^(закрыть|накопить|пройти)\s+/i, '');
  return cap1(t.length > 16 ? t.slice(0, 15) + '…' : t);
}
function quarterHtml() {
  if (!isReady()) return '';
  const k = qShown(), list = (((S.quarters || {})[k]) || []).filter(g => !(demo() && (g.type === 'debt' || demoBad(g.title)))), r = qRange(k);
  const left = daysBetween(today(), r.to) + 1, q = k.split('-Q')[1];
  if (!list.length) return `<button type="button" class="q-card empty" data-action="q-edit">+ Три цели на ${q}-й квартал</button>`;
  const cols = ['c1', 'c2', 'c3'];
  return `<button type="button" class="q-rings" data-action="q-edit"><span class="qr-h"><b>${q}-й квартал</b><span>${today() < r.from ? 'с ' + dm(r.from) : 'ещё ' + left + ' ' + plural(left, 'день', 'дня', 'дней')}</span></span><span class="qr-row">${list.slice(0, 3).map((g, i) => {
    const p = qProgress(g, k), pct = p.cur / p.target * 100;
    const val = p.money ? Math.round(pct) + '%' : String(p.cur).replace('.', ',') + '/' + String(p.target).replace('.', ',');
    return `<span class="qr"><span class="qr-ring">${ring(pct, 58, cols[i])}<span class="qr-v">${esc(val)}</span></span><span class="qr-t">${esc(qShort(g))}</span></span>`;
  }).join('')}</span></button>`;
}

/* ---------- меню ---------- */
function enStats() {
  const cards = ((S.english || {}).cards) || {}, t = today();
  const seen = WORDS.filter(w => cards[w[0]]);
  return { total: WORDS.length, learned: seen.filter(w => cards[w[0]].b >= 4).length, due: seen.filter(w => cards[w[0]].due <= t).length, fresh: WORDS.length - seen.length };
}
/* ---------- расход Claude: кто сколько «ест» из общего лимита подписки ----------
   usage.json пишет сам Claude в конце каждой сессии с журналом (tools/usage_log.py): по дням, кто (oleg / friend),
   «условные токены» w. Процент от максимума — после сверки: Олег вписывает недельный % со страницы claude.ai. */
function cuPeople() { const c = (S.config || {}).claude || {}; return Array.isArray(c.people) && c.people.length ? c.people : [{ id: 'oleg', name: 'Я' }, { id: 'friend', name: 'Друг' }]; }
// Лимиты подписки Claude: 5-часовое окно сессии и неделя (Settings → Usage). Дневного лимита у Claude нет.
function cuLog() { return (S.usage && Array.isArray(S.usage.log)) ? S.usage.log : []; }
function cuSums(days) {
  const from = addDays(today(), -(days - 1)), out = {};
  cuLog().filter(x => x.d >= from).forEach(x => { out[x.who] = (out[x.who] || 0) + (Number(x.w) || 0); });
  return out;
}
// за последние N часов — по часовым корзинам hw (час по Москве; usage_log пишет их с 08.10)
function cuHours(n) {
  const now = Date.now(), from = now - n * 3600e3, out = {};
  cuLog().forEach(x => {
    if (!x.hw || !x.d) return;
    for (const [h, w] of Object.entries(x.hw)) {
      const st = Date.parse(`${x.d}T${String(h).padStart(2, '0')}:00:00+03:00`);
      if (st + 3600e3 > from && st <= now) out[x.who] = (out[x.who] || 0) + (Number(w) || 0);
    }
  });
  return out;
}
// неделя у Claude — не скользящие 7 дней, а с момента сброса (claude.ai: «Resets Thursday 9:00 AM»): config.claude.weekReset {dow, hm}
const MSK_MS = 3 * 3600e3;
function cuWeekStart() {
  const r = ((S.config || {}).claude || {}).weekReset; if (!r || r.dow == null) return null;
  const [hh, mm] = String(r.hm || '00:00').split(':').map(Number), now = Date.now(), m = new Date(now + MSK_MS);
  let t = Date.UTC(m.getUTCFullYear(), m.getUTCMonth(), m.getUTCDate(), hh || 0, mm || 0) - MSK_MS;
  t -= ((m.getUTCDay() - Number(r.dow) + 7) % 7) * 864e5;
  if (t > now) t -= 7 * 864e5;
  return t;
}
function cuWeek() {
  const st = cuWeekStart(); if (st == null) return cuSums(7);
  const out = {}, d0 = new Date(st + MSK_MS).toISOString().slice(0, 10);
  cuLog().forEach(x => {
    if (!x.d || x.d < d0) return;
    let w = 0;
    if (x.hw) for (const [h, v] of Object.entries(x.hw)) { if (Date.parse(`${x.d}T${String(h).padStart(2, '0')}:00:00+03:00`) + 3600e3 > st) w += Number(v) || 0; }
    else w = Number(x.w) || 0; // старые записи без часов: день сброса считаем целиком
    out[x.who] = (out[x.who] || 0) + w;
  });
  return out;
}
const cuFmt = w => w >= 1e6 ? (Math.round(w / 1e5) / 10).toString().replace('.', ',') + ' млн' : Math.round(w / 1e3) + ' тыс.';
const cuSum = o => Object.values(o).reduce((a, b) => a + b, 0);
function cuCell(v, max, has) {
  if (!has) return '<span class="cu-c off"><span class="cu-bar"><i style="width:0"></i></span><span class="cu-v">—</span></span>';
  if (!max) return `<span class="cu-c"><span class="cu-bar none"></span><span class="cu-v">${esc(cuFmt(v))}</span></span>`;
  const pct = v / max * 100, cls = pct >= 90 ? ' hot' : pct >= 70 ? ' warm' : '';
  return `<span class="cu-c${cls}"><span class="cu-bar"><i style="width:${Math.min(100, pct).toFixed(1)}%"></i></span><span class="cu-v"><b>${pct < 1 && v ? '<1' : Math.round(pct)}%</b> · ${esc(cuFmt(v))}</span></span>`;
}
function usageHtml() {
  if (!S.usage) return '<div class="cu"><div class="cu-h"><b>Расход Claude</b><span class="m">загружаю…</span></div></div>';
  const c = (S.config || {}).claude || {}, wMax = Number(c.weekMax) || 0, sMax = Number(c.sessionMax) || 0;
  const wk = cuWeek(), s5 = cuHours(5), people = cuPeople(), ws = cuWeekStart();
  const row = (name, s, w, has, cls) => `<div class="cu-r${cls || ''}"><span class="cu-n">${esc(name)}</span>${cuCell(s, sMax, has)}${cuCell(w, wMax, has)}</div>`;
  const rows = people.map(p => row(p.name, s5[p.id] || 0, wk[p.id] || 0, cuLog().some(x => x.who === p.id), '')).join('')
    + (people.length > 1 ? row('Всего', cuSum(s5), cuSum(wk), true, ' tot') : '');
  const cal = wMax || sMax;
  return `<div class="cu"><div class="cu-h"><b>Расход Claude</b><button type="button" class="link-btn" data-action="cu-cal">${cal ? 'сверить' : 'сверить с лимитом'}</button></div>
    <div class="cu-r cu-hd"><span></span><span>5 часов</span><span>${ws ? 'неделя с ' + esc(DOW_S[new Date(ws + MSK_MS).getUTCDay()]) + ' ' + esc(new Date(ws + MSK_MS).toISOString().slice(11, 16)) : 'неделя'}</span></div>${rows}
    <p class="cu-note">${cal ? `Доля от лимитов аккаунта: окно сессии (5 ч) и неделя — по сверке${c.calAt ? ' ' + esc(dm(c.calAt)) : ''}. ` : 'Сверь один раз с claude.ai — и здесь будет доля от лимитов аккаунта: окна сессии (5 ч) и недели. Пока — только токены. '}Считаются разборы журналов и разговоры о журнале; другие чаты с Claude — нет, поэтому это оценка снизу.</p></div>`;
}
async function usageLoad() {
  try { const d = await readDoc('usage.json'); S.usage = d && Array.isArray(d.log) ? d : { log: [] }; }
  catch (_) { S.usage = S.usage || { log: [] }; }
  // у человека со своим репозиторием (config.claude.people[].repo) расход лежит там — в его usage.json
  // друг со своим GitHub (Юра): Claude пишет его расход сюда же, в файл p.file (friends/<имя>.json → usage, без who)
  for (const p of cuPeople().filter(p => p.file)) {
    try {
      const d = await readDoc(p.file);
      const rows = (d && Array.isArray(d.usage) ? d.usage : []).map(x => Object.assign({}, x, { who: p.id }));
      if (d && d.limits) p.limits = d.limits;
      S.usage.log = S.usage.log.filter(x => x.who !== p.id).concat(rows);
    } catch (_) { /* файла ещё нет */ }
  }
  for (const p of cuPeople().filter(p => p.repo && p.repo !== GH.cred.repo)) {
    try {
      const d = JSON.parse(await (await GH.rawIn(p.repo, 'usage.json')).text());
      const rows = (Array.isArray(d.log) ? d.log : []).filter(x => x.who === p.id);
      S.usage.log = S.usage.log.filter(x => x.who !== p.id).concat(rows);
    } catch (_) { /* нет доступа токену или файла ещё нет — полоска останется пустой */ }
  }
  const box = document.getElementById('cu-box'); if (box) box.innerHTML = usageHtml();
  const tk = document.getElementById('cu-today'); if (tk) tk.outerHTML = cuTodayHtml();
}
// метка на «Плане»: сколько Claude потратил сегодня — на кого (правило Олега 08.11: «метка токенов для него и для меня»)
function cuTodayHtml() {
  if (!S.usage) return '<div id="cu-today" hidden></div>';
  const t = new Date(Date.now() + MSK_MS).toISOString().slice(0, 10), c = (S.config || {}).claude || {};
  const sum = {}; cuLog().filter(x => x.d === t).forEach(x => { sum[x.who] = (sum[x.who] || 0) + (Number(x.w) || 0); });
  const ppl = cuPeople().filter(p => p.file || p.id === 'oleg' || p.id === 'yura' || sum[p.id]);
  if (!ppl.length) return '<div id="cu-today" hidden></div>';
  const lim = p => Number((p.limits || (p.id === 'yura' ? c.limits : null) || {}).dayW) || 0;
  return `<button type="button" id="cu-today" class="cu-today" data-action="menu"><span class="m">Claude сегодня</span>${ppl.map(p => { const v = sum[p.id] || 0, L = lim(p);
    return `<span class="cu-tk${L && v >= L * 0.9 ? ' hot' : ''}"><b>${esc(p.name)}</b> ${esc(v ? cuFmt(v) : '0')}${L ? ' из ' + esc(cuFmt(L)) : ''}</span>`; }).join('')}</button>`;
}
function openUsageCal() {
  const wk = cuSum(cuWeek()), s5 = cuSum(cuHours(5));
  S.cur = { type: 'cucal' };
  openSheet(`<h2 class="sh-title">Сверить с лимитом</h2>
    <p class="note">Открой <b>claude.ai/settings/usage</b> (в приложении Claude: Настройки → Использование). Там две полоски: <b>текущая сессия</b> (окно 5 часов) и <b>неделя</b>. Впиши проценты — журнал посчитает, сколько условных токенов составляют 100%.</p>
    <div class="two"><div><label class="fld" for="cu-ps">Сессия (5 ч), %</label><input id="cu-ps" inputmode="decimal" placeholder="например, 40"></div>
    <div><label class="fld" for="cu-pw">Неделя, %</label><input id="cu-pw" inputmode="decimal" placeholder="например, 25"></div></div>
    <p class="note">Журнал записал: за 5 часов — ${esc(cuFmt(s5))}, за неделю — ${esc(cuFmt(wk))}. Сверяй, когда Claude в эти часы был занят в основном журналом (например, сразу после разговора о журнале): другие чаты тоже едят лимит, но журнал их не видит. Можно заполнить только одно поле.</p>
    <span class="fld">Когда обнуляется неделя (на той же странице: «Resets …»)</span>
    <div class="two"><select id="cu-rd">${[1, 2, 3, 4, 5, 6, 0].map(d => `<option value="${d}"${(((S.config || {}).claude || {}).weekReset || { dow: 4 }).dow == d ? ' selected' : ''}>${DOW_S[d]}</option>`).join('')}</select><input id="cu-rt" type="time" value="${esc((((S.config || {}).claude || {}).weekReset || {}).hm || '09:00')}"></div>
    <div class="sh-acts"><button type="button" class="btn primary block" data-action="cu-cal-save">Сохранить</button></div>`);
}
/* ---------- свои разделы (pages.json): страницы, которые собирает Claude по просьбе человека ----------
   {pages: [{id, title, icon?, daily?, blocks: [{type: "text", md} | {type: "check", items: [{id, text}]} | {type: "counter", id, label, goal?, step?, unit?} | {type: "list", items: [текст]}], state: {...} | {"ГГГГ-ММ-ДД": {...}}}]}
   daily — отметки и счётчики обнуляются каждый день (state по датам). Меняет только отметки; страницы пишет Claude. */
function myPages() { return (Array.isArray(S.pages) ? S.pages : []).filter(p => p && p.id && Array.isArray(p.blocks)); }
const PG_ICONS = ['rocket', 'bolt', 'flame', 'check', 'bars', 'star', 'target', 'chat', 'shield', 'scale', 'gift', 'film', 'cart', 'moon', 'play', 'book', 'dumb', 'headphones'];
function pgIcon(p) { return PG_ICONS.includes(p.icon) ? p.icon : 'star'; }
function pgState(p) { const st = p.state || {}; return p.daily ? (st[today()] || {}) : st; }
function pgMd(t) {
  return String(t || '').split('\n').map(l => {
    const h = /^#{1,3}\s+(.*)$/.exec(l), li = /^\s*[-•]\s+(.*)$/.exec(l);
    const fmt = x => esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    return h ? `<h3 class="sec">${fmt(h[1])}</h3>` : li ? `<div class="pg-li">• ${fmt(li[1])}</div>` : l.trim() ? `<p class="note">${fmt(l)}</p>` : '';
  }).join('');
}
function pagesCardHtml() {
  const l = myPages(); if (!l.length) return '';
  return `<section class="pg-row">${l.map(p => { const st = pgState(p), ch = p.blocks.filter(b => b.type === 'check').flatMap(b => b.items || []), dn = ch.filter(i => st[i.id]).length;
    return `<button type="button" class="pg-chip" data-action="pg-open" data-id="${esc(p.id)}"><span class="mi-ic">${ico(pgIcon(p))}</span><span>${esc(p.title || 'Раздел')}</span>${ch.length ? `<small>${dn}/${ch.length}</small>` : ''}</button>`; }).join('')}</section>`;
}
function openPage(id) {
  const p = myPages().find(x => x.id === id); if (!p) { toast('Раздела нет — обнови журнал'); return; }
  const st = pgState(p);
  S.cur = { type: 'page', id };
  const body = p.blocks.map((b, k) => {
    if (b.type === 'text') return pgMd(b.md);
    if (b.type === 'list') return `<div class="stack">${(b.items || []).map(t => `<div class="pg-li">• ${esc(t)}</div>`).join('')}</div>`;
    if (b.type === 'check') return `<div class="stack">${(b.items || []).map(i => `<button type="button" class="pg-ck${st[i.id] ? ' on' : ''}" data-action="pg-check" data-id="${esc(p.id)}" data-k="${esc(i.id)}"><span class="pg-box">${st[i.id] ? ico('check') : ''}</span><span>${esc(i.text)}</span></button>`).join('')}</div>`;
    if (b.type === 'counter') { const v = Number(st[b.id]) || 0, g = Number(b.goal) || 0;
      return `<div class="pg-cnt"><span class="pg-cl">${esc(b.label || '')}</span><button type="button" class="btn sm" data-action="pg-count" data-id="${esc(p.id)}" data-k="${esc(b.id)}" data-d="-${Number(b.step) || 1}">−</button><b>${v}${g ? ' / ' + g : ''}${b.unit ? ' ' + esc(b.unit) : ''}</b><button type="button" class="btn sm" data-action="pg-count" data-id="${esc(p.id)}" data-k="${esc(b.id)}" data-d="${Number(b.step) || 1}">+</button></div>`; }
    return '';
  }).join('');
  openSheet(`<h2 class="sh-title">${esc(p.title || 'Раздел')}</h2>${p.daily ? `<p class="sh-meta">Отметки на сегодня, ${esc(dm(today()))}</p>` : ''}${body || '<p class="note">Пусто.</p>'}
    <p class="note">Поменять раздел — напиши в чат: «в разделе ${esc(p.title || '')} добавь …».</p>`, true);
}
async function pageMark(id, key, fn) {
  const t = today();
  const next = await write('pages.json', d => {
    d.pages = Array.isArray(d.pages) ? d.pages : [];
    const p = d.pages.find(x => x && x.id === id); if (!p) return d;
    p.state = p.state || {};
    const st = p.daily ? (p.state[t] = p.state[t] || {}) : p.state;
    st[key] = fn(st[key]);
    if (p.daily) Object.keys(p.state).filter(k => /^\d{4}-\d\d-\d\d$/.test(k) && k < addDays(t, -60)).forEach(k => delete p.state[k]);
    return d;
  }, 'Раздел: отметка', { pages: [] });
  if (next) { S.pages = next.pages; cacheNow(); if (S.cur && S.cur.type === 'page' && S.cur.id === id) openPage(id); if (S.tab === 'plan') renderTab('plan'); }
}
function openMenu() {
  const e = enStats(), bs = benStats(), rd = S.ready && isReady() ? readiness() : null;
  const items = myPages().map(p => ['pg-open', pgIcon(p), p.title || 'Раздел', 'мой раздел', 'c-teal', `data-id="${esc(p.id)}"`]).concat([
    ['rev-open', 'bars', 'Итоги', 'неделя · месяц · год', 'c-blue', 'data-type="week"'],
    ['pf-open', 'star', 'Портфолио', S.ready && curBlocks().length ? 'ур. ' + pfStats().lvl : '', 'c-violet'],
    ['books', 'headphones', 'Книги', (() => { const l = books(); return l.length ? l.length + ' ' + plural(l.length, 'книга', 'книги', 'книг') : 'аудио по главам'; })(), 'c-amber'],
    ['en-open', 'chat', 'English', e.due ? e.due + ' к повторению' : e.learned + ' из ' + e.total, 'c-indigo'],
    ['ready', 'bolt', 'Готовность', rd ? rd.score + ' · ' + rd.label.toLowerCase() : '', 'c-green'],
    ['q-edit', 'target', 'Цели квартала', '', 'c-orange'],
    ['upd-open', 'rocket', 'УПД', '', 'c-green'],
    ['pult-open', 'play', 'Пульт ноутбука', LS.get('bj-pult') ? 'фильм с кровати' : 'настроить', 'c-indigo'],
    ['news-open', 'star', 'Что нового', 'новые фичи', 'c-blue'],
    ['ben-open', 'shield', 'Льготы', bs.done + ' из ' + bs.total + ' оформлено', 'c-teal'],
    ['weight', 'scale', 'Вес', (() => { const w = lastWeight(); return w ? String(w.kg).replace('.', ',') + ' кг' : ''; })(), 'c-pink'],
    ['dates', 'gift', 'Важные даты', '', 'c-rose'],
    ['shop', 'cart', 'Покупки', (() => { const n = shopItems().filter(x => !x.done).length; return n ? n + ' в списке' : 'список'; })(), 'c-orange'],
    ['auto-setup', 'sms', 'Автозапись', 'SMS банка', 'c-gray'],
    ['demo-toggle', 'film', demo() ? 'Демо: вкл' : 'Демо-режим', demo() ? 'нажми, чтобы выключить' : 'скрыть долги', demo() ? 'c-red' : 'c-gray'],
    ['tab', 'book', 'Учёба (архив)', 'уроки и заметки', 'c-gray', 'data-tab="lessons"'],
    ['settings', 'gear', 'GitHub', S.lastLoad ? 'обновлено ' + hhmm(new Date(S.lastLoad)) : 'подключение', 'c-gray'],
    ['app-force-update', 'bolt', 'Обновить версию', APP_VER ? 'v ' + APP_VER : 'сбросить кэш', 'c-blue']
  ]);
  openSheet(`<h2 class="sh-title">Меню</h2><div class="menu-grid">${items.map(([a, i, t, sub, c, extra]) => `<button type="button" class="mi ${c}" data-action="${a}" ${extra || ''}><span class="mi-ic">${ico(i)}</span><span class="mi-t">${esc(t)}</span>${sub ? `<span class="mi-s">${esc(sub)}</span>` : ''}</button>`).join('')}</div>`, false, 'drawer');
}

/* ---------- пульт ноутбука (03.11.2026) ----------
   Сам пульт отдаёт скрипт на ноутбуке (D:\\projects\\noutpult\\remote.ps1) по домашнему Wi-Fi.
   Встроить кнопки прямо в журнал нельзя: журнал открыт по https, а ноутбук отвечает по http — браузер такие запросы блокирует.
   Поэтому журнал хранит адрес пульта (только на этом телефоне, в нём ключ) и открывает его одной кнопкой. */
function pultSetup() {
  const u = LS.get('bj-pult') || '';
  openSheet(`<h2 class="sh-title">Пульт ноутбука</h2>
    <p class="sh-meta">Пауза, громкость и перемотка фильма на ноутбуке с телефона — по домашнему Wi-Fi.</p>
    <ol class="setup-steps"><li>На ноутбуке запусти <b>D:\\projects\\noutpult\\setup.ps1</b> (правой кнопкой → «Выполнить с помощью PowerShell»).</li><li>Скопируй жёлтый адрес из окна — вида <span class="mono">http://192.168.…:8787/?k=…</span> — и вставь сюда.</li></ol>
    <input id="pult-url" class="mono" type="url" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="http://192.168.1.10:8787/?k=…" value="${esc(u)}">
    <div class="sh-acts"><button type="button" class="btn block" data-action="pult-save">Сохранить и открыть</button></div>
    <p class="note">Адрес хранится только на этом устройстве. Сменился адрес ноутбука — снова запусти setup.ps1 и вставь новый.</p>`);
}

/* ---------- аномалии в тратах ---------- */
function purchases(list) {
  const out = [], by = {};
  for (const x of list) {
    const c = x.cat || otherCat(), a = Number(x.amount) || 0;
    if (x.group) {
      const k = x.date + '|' + x.group;
      if (!by[k]) { by[k] = { id: x.id, name: x.group, date: x.date, cat: c, amount: 0, cats: {} }; out.push(by[k]); }
      by[k].amount += a; by[k].cats[c] = (by[k].cats[c] || 0) + a;
    } else out.push({ id: x.id, name: x.name, date: x.date, cat: c, amount: a });
  }
  out.forEach(p => { if (p.cats) p.cat = Object.entries(p.cats).sort((a, b) => b[1] - a[1])[0][0]; });
  return out;
}
function anomalies() {
  const t = today(), start = periodOf(t), prevStart = periodShift(start, -1);
  if (!periodMonths(start).every(mk => S.money[mk])) return [];
  const since = moneyCfg().since || '0000';
  const living = x => kindOf(x) === 'spend' && isLiving(x);
  const havePrev = prevStart >= periodOf(since) && periodMonths(prevStart).every(mk => S.money[mk]);
  if (!havePrev) return [];
  const cur = periodItems(start).filter(living), prev = periodItems(prevStart).filter(living);
  if (!prev.length) return [];
  const k = daysBetween(start, t) + 1, prevLen = daysBetween(prevStart, addDays(start, -1)) + 1;
  const sameEnd = addDays(prevStart, k - 1);
  const byCat = list => list.reduce((m, x) => { const c = x.cat || otherCat(); m[c] = (m[c] || 0) + (Number(x.amount) || 0); return m; }, {});
  const bc = byCat(cur), bp = byCat(prev), bw = byCat(prev.filter(x => x.date <= sameEnd));
  const out = [];
  for (const [c, v] of Object.entries(bc)) {
    const pf = bp[c] || 0, exp = Math.max(pf * k / prevLen, bw[c] || 0);
    if (v >= 2000 && v > exp * 1.6 + 1000) out.push({ kind: 'pace', cat: c, v, pf, exp, sev: v / Math.max(1, exp) });
  }
  const lim = Math.max(2000, ((moneyPlan() || {}).living || 30000) * 0.07);
  const pmax = {};
  purchases(prev).forEach(p => { pmax[p.cat] = Math.max(pmax[p.cat] || 0, p.amount); });
  purchases(cur).filter(p => p.amount >= lim).sort((a, b) => b.amount - a.amount).forEach(p => {
    const m = pmax[p.cat] || 0;
    if (p.amount > m * 1.2) out.push({ kind: 'big', x: p, prevMax: m, sev: p.amount });
  });
  const bigs = out.filter(o => o.kind === 'big');
  return out.filter(o => !(o.kind === 'pace' && bigs.some(b => b.x.cat === o.cat && b.x.amount >= o.v * 0.5)))
    .sort((a, b) => a.kind === b.kind ? b.sev - a.sev : a.kind === 'pace' ? -1 : 1).slice(0, 5);
}
function anomHtml(list) {
  if (!list || !list.length) return '';
  return `<button type="button" class="anom" data-action="anom"><span class="an-ic">${ico('warn')}</span><span class="an-t">${list.length} ${plural(list.length, 'заметное отклонение', 'заметных отклонения', 'заметных отклонений')} в тратах</span><span class="an-go">›</span></button>`;
}
function openAnomalies() {
  const list = anomalies(), cur = esc(curSym()), t = today(), k = daysBetween(periodOf(t), t) + 1;
  openSheet(`<h2 class="sh-title">Отклонения в тратах</h2><p class="sh-meta">Период ${esc(periodLabel(periodOf(t)))}, день ${k}. Сравнение с прошлым периодом, без аренды и регулярных платежей.</p>
    <div class="stack" style="margin-top:12px">${list.length ? list.map(o => o.kind === 'pace'
      ? `<div class="an-row"><b>${esc(o.cat)}</b><span>${fmt(Math.round(o.v))} ${cur} за ${k} ${plural(k, 'день', 'дня', 'дней')}${!o.pf ? ' — в прошлом периоде таких трат не было' : o.v > o.pf ? ' — уже больше, чем за весь прошлый период' : ` — в ${String(Math.round(o.sev * 10) / 10).replace('.', ',')} раза больше обычного к этому дню`}</span>${o.pf ? `<small>прошлый период: ${fmt(Math.round(o.pf))} ${cur} за месяц, к ${k}-му дню ~${fmt(Math.round(o.exp))}</small>` : ''}</div>`
      : `<button type="button" class="an-row" data-action="mrow" data-id="${esc(o.x.id)}"><b>${esc(o.x.name)} — ${fmt(Math.round(o.x.amount))} ${cur}</b><span>${esc(short(o.x.date))} · ${esc(o.x.cat)}</span><small>${o.prevMax ? `крупнее любой покупки в этой категории за прошлый период (там максимум ${fmt(Math.round(o.prevMax))} ${cur})` : 'в прошлом периоде таких покупок не было'}</small></button>`).join('') : '<p class="note">Всё в пределах обычного.</p>'}</div>
    <p class="note">Если трата была запланирована — просто прими к сведению. Если нет — это первое место, где можно сэкономить до зарплаты.</p>`);
}

/* ---------- English для IT: карточки по Лейтнеру, тест из 10 вопросов ---------- */
// [английский, русский, тема]
const WORDS = [
  ['file system', 'файловая система', 'linux'], ['permission', 'право доступа', 'linux'], ['ownership', 'владелец файла (права владения)', 'linux'], ['directory', 'каталог', 'linux'],
  ['path', 'путь (к файлу)', 'linux'], ['process', 'процесс', 'linux'], ['daemon', 'фоновая служба', 'linux'], ['kernel', 'ядро', 'linux'], ['shell', 'оболочка (командная)', 'linux'],
  ['mount', 'монтировать', 'linux'], ['package', 'пакет', 'linux'], ['dependency', 'зависимость', 'linux'], ['log', 'журнал (лог)', 'linux'], ['environment variable', 'переменная окружения', 'linux'],
  ['root privileges', 'права суперпользователя', 'linux'], ['symbolic link', 'символическая ссылка', 'linux'], ['pipe', 'конвейер (|)', 'linux'], ['redirect', 'перенаправить (вывод)', 'linux'],
  ['exit code', 'код возврата', 'linux'], ['boot', 'загрузка системы', 'linux'], ['swap', 'подкачка', 'linux'], ['disk usage', 'занятое место на диске', 'linux'], ['scheduled job', 'задание по расписанию', 'linux'],
  ['router', 'маршрутизатор', 'net'], ['switch', 'коммутатор', 'net'], ['gateway', 'шлюз', 'net'], ['subnet mask', 'маска подсети', 'net'], ['routing table', 'таблица маршрутизации', 'net'],
  ['latency', 'задержка', 'net'], ['bandwidth', 'пропускная способность', 'net'], ['throughput', 'фактическая скорость передачи', 'net'], ['packet loss', 'потеря пакетов', 'net'],
  ['handshake', 'рукопожатие (установка соединения)', 'net'], ['port forwarding', 'проброс портов', 'net'], ['firewall', 'межсетевой экран', 'net'], ['access list', 'список доступа (ACL)', 'net'],
  ['trunk port', 'магистральный порт', 'net'], ['broadcast', 'широковещательная рассылка', 'net'], ['hop', 'переход (узел на пути)', 'net'], ['name resolution', 'разрешение имён', 'net'],
  ['lease', 'аренда адреса (DHCP)', 'net'], ['uplink', 'восходящий канал', 'net'], ['redundancy', 'резервирование', 'net'], ['failover', 'переключение на резерв', 'net'], ['outage', 'отказ (авария связи)', 'net'],
  ['loopback', 'петлевой интерфейс', 'net'], ['encapsulation', 'инкапсуляция', 'net'], ['tunnel', 'туннель', 'net'], ['peer', 'сосед (узел-партнёр)', 'net'], ['static route', 'статический маршрут', 'net'],
  ['default route', 'маршрут по умолчанию', 'net'], ['link aggregation', 'агрегирование каналов', 'net'], ['jitter', 'дрожание задержки', 'net'],
  ['repository', 'репозиторий', 'git'], ['commit', 'фиксация изменений (коммит)', 'git'], ['branch', 'ветка', 'git'], ['merge', 'слияние', 'git'], ['merge conflict', 'конфликт слияния', 'git'],
  ['pull request', 'запрос на слияние', 'git'], ['staging area', 'область подготовки (индекс)', 'git'], ['revert', 'отменить обратным коммитом', 'git'], ['rebase', 'перебазировать', 'git'],
  ['tag', 'метка (тег)', 'git'], ['fork', 'своя копия чужого репозитория', 'git'], ['clone', 'склонировать', 'git'], ['upstream', 'исходный (вышестоящий) репозиторий', 'git'], ['diff', 'разница между версиями', 'git'], ['stash', 'отложить изменения', 'git'],
  ['deployment', 'развёртывание', 'ops'], ['pipeline', 'конвейер CI/CD', 'ops'], ['build', 'сборка', 'ops'], ['artifact', 'результат сборки (артефакт)', 'ops'], ['rollback', 'откат', 'ops'],
  ['container', 'контейнер', 'ops'], ['image', 'образ', 'ops'], ['orchestration', 'оркестрация', 'ops'], ['provisioning', 'подготовка ресурсов', 'ops'], ['configuration drift', 'расхождение конфигурации', 'ops'],
  ['idempotent', 'идемпотентный (повтор даёт тот же результат)', 'ops'], ['inventory', 'список хостов (инвентарь)', 'ops'], ['playbook', 'сценарий Ansible', 'ops'], ['template', 'шаблон', 'ops'],
  ['secret', 'секрет (пароль, ключ)', 'ops'], ['monitoring', 'мониторинг', 'ops'], ['alert', 'оповещение', 'ops'], ['metrics', 'метрики', 'ops'], ['uptime', 'время безотказной работы', 'ops'],
  ['health check', 'проверка работоспособности', 'ops'], ['load balancer', 'балансировщик нагрузки', 'ops'], ['scaling', 'масштабирование', 'ops'], ['staging environment', 'тестовая среда (предпрод)', 'ops'],
  ['production', 'боевая среда (прод)', 'ops'], ['incident', 'инцидент', 'ops'], ['root cause', 'первопричина', 'ops'], ['postmortem', 'разбор инцидента', 'ops'], ['runbook', 'инструкция по действиям', 'ops'],
  ['downtime', 'время простоя', 'ops'], ['release', 'выпуск (релиз)', 'ops'],
  ['variable', 'переменная', 'code'], ['loop', 'цикл', 'code'], ['function', 'функция', 'code'], ['argument', 'аргумент', 'code'], ['return value', 'возвращаемое значение', 'code'],
  ['exception', 'исключение', 'code'], ['library', 'библиотека', 'code'], ['module', 'модуль', 'code'], ['string', 'строка', 'code'], ['integer', 'целое число', 'code'], ['dictionary', 'словарь', 'code'],
  ['parse', 'разобрать (текст, вывод)', 'code'], ['script', 'скрипт', 'code'], ['endpoint', 'точка доступа API', 'code'], ['request', 'запрос', 'code'], ['response', 'ответ', 'code'],
  ['timeout', 'время ожидания (тайм-аут)', 'code'], ['retry', 'повторная попытка', 'code'], ['regular expression', 'регулярное выражение', 'code'], ['virtual environment', 'виртуальное окружение', 'code'],
  ['debug', 'отлаживать', 'code'], ['deprecated', 'устаревший, не рекомендуется', 'code'],
  ['troubleshoot', 'искать и устранять неисправность', 'work'], ['workaround', 'обходное решение', 'work'], ['up and running', 'запущено и работает', 'work'], ['out of the box', 'сразу, без настройки', 'work'],
  ['backward compatible', 'обратно совместимый', 'work'], ['bottleneck', 'узкое место', 'work'], ['edge case', 'редкий крайний случай', 'work'], ['overhead', 'накладные расходы', 'work'],
  ['requirement', 'требование', 'work'], ['sanity check', 'быстрая проверка на здравый смысл', 'work'], ['heads-up', 'заблаговременное предупреждение', 'work'], ['hands-on', 'практический', 'work'],
  ['best practice', 'лучшая практика', 'work'], ['single point of failure', 'единая точка отказа', 'work'], ['maintenance window', 'окно обслуживания', 'work'], ['hardening', 'усиление защиты', 'work'],
  ['least privilege', 'принцип минимальных прав', 'work'], ['on-call', 'дежурство', 'work']
];
const EN_TOPIC = { linux: 'Linux', net: 'Сети', git: 'Git', ops: 'DevOps', code: 'Код', work: 'Рабочие фразы' };
const EN_GAP = [0, 1, 3, 7, 16, 35];
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function enQuiz(n) {
  const cards = ((S.english || {}).cards) || {}, t = today();
  const due = shuffle(WORDS.filter(w => cards[w[0]] && cards[w[0]].due <= t)).sort((a, b) => cards[a[0]].b - cards[b[0]].b);
  const fresh = shuffle(WORDS.filter(w => !cards[w[0]]));
  let pick = due.slice(0, n);
  pick = pick.concat(fresh.slice(0, Math.max(0, n - pick.length)));
  if (pick.length < n) pick = pick.concat(shuffle(WORDS.filter(w => !pick.includes(w))).sort((a, b) => ((cards[a[0]] || {}).b || 0) - ((cards[b[0]] || {}).b || 0)).slice(0, n - pick.length));
  return shuffle(pick).map(w => {
    const box = (cards[w[0]] || {}).b || 0;
    const dir = box >= 2 && Math.random() < 0.5 ? 'ru' : 'en';
    const pool = WORDS.filter(x => x !== w && x[2] === w[2]), wrong = shuffle(pool.length >= 3 ? pool : WORDS.filter(x => x !== w)).slice(0, 3);
    const opts = shuffle([w].concat(wrong)).map(x => dir === 'en' ? x[1] : x[0]);
    return { w, dir, q: dir === 'en' ? w[0] : w[1], opts, right: dir === 'en' ? w[1] : w[0] };
  });
}
function enCardHtml() {
  if (!S.ready) return '';
  const e = enStats();
  return `<button type="button" class="en-card" data-action="en-open"><span class="en-ic">${ico('chat')}</span><span class="rb"><span class="t">English для IT</span><span class="m">${e.due ? e.due + ' к повторению · ' : ''}выучено ${e.learned} из ${e.total}</span></span><span class="en-go">Тест</span></button>`;
}
function openEnglish() {
  const e = enStats(), cards = ((S.english || {}).cards) || {}, sess = ((S.english || {}).sessions) || [];
  const byT = Object.keys(EN_TOPIC).map(k => { const l = WORDS.filter(w => w[2] === k); return { k, n: l.length, ok: l.filter(w => (cards[w[0]] || {}).b >= 4).length }; });
  const last = sess[sess.length - 1];
  openSheet(`<h2 class="sh-title">English для IT</h2>
    <p class="sh-meta">${e.total} слов из Linux, сетей, Git и DevOps. Верный ответ отодвигает слово на 1 → 3 → 7 → 16 → 35 дней, ошибка возвращает к началу.</p>
    <div class="en-top">${ring(e.learned / e.total * 100, 76, 'en')}<div><b>${e.learned}</b> выучено<br><span class="sec-note">${e.due} к повторению · ${e.fresh} новых</span>${last ? `<br><span class="sec-note">последний тест ${esc(dm(last.date))}: ${last.ok} из ${last.n}</span>` : ''}</div></div>
    <div class="en-topics">${byT.map(x => `<span class="chip">${esc(EN_TOPIC[x.k])} ${x.ok}/${x.n}</span>`).join('')}</div>
    <div class="sh-acts"><button type="button" class="btn study block" data-action="en-start">Тест · 10 вопросов</button></div>`);
}
function enStart() { S.cur = { type: 'en', qs: enQuiz(10), i: 0, res: [] }; enShow(); }
function enShow() {
  const c = S.cur; if (!c || c.type !== 'en') return;
  if (c.i >= c.qs.length) return enFinish();
  const q = c.qs[c.i], ans = c.res[c.i];
  openSheet(`<div class="en-prog"><span style="width:${(c.i / c.qs.length * 100).toFixed(0)}%"></span></div>
    <p class="sh-meta">${c.i + 1} из ${c.qs.length} · ${esc(EN_TOPIC[q.w[2]])} · ${q.dir === 'en' ? 'перевод на русский' : 'как по-английски'}</p>
    <h2 class="en-q">${esc(q.q)}</h2>
    <div class="en-opts">${q.opts.map((o, k) => {
      const cls = ans == null ? '' : o === q.right ? ' ok' : k === ans ? ' bad' : ' dim';
      return `<button type="button" class="en-o${cls}" data-action="en-ans" data-k="${k}"${ans != null ? ' disabled' : ''}>${esc(o)}</button>`;
    }).join('')}</div>
    ${ans != null ? `<div class="sh-acts"><button type="button" class="btn study block" data-action="en-next">${c.i + 1 < c.qs.length ? 'Дальше' : 'Итог'}</button></div>` : ''}`, true);
}
function enAnswer(k) { const c = S.cur; if (!c || c.type !== 'en' || c.res[c.i] != null) return; c.res[c.i] = k; enShow(); }
async function enFinish() {
  const c = S.cur, t = today();
  const res = c.qs.map((q, i) => ({ w: q.w[0], ok: q.opts[c.res[i]] === q.right, q }));
  const ok = res.filter(r => r.ok).length;
  const bad = res.filter(r => !r.ok);
  openSheet(`<div class="rd-hero lvl-${ok >= 8 ? 'good' : ok >= 5 ? 'mid' : 'low'}">${ring(ok * 10, 112, 'rd')}<div class="rd-n"><b>${ok}/10</b><span>${ok >= 8 ? 'Отлично' : ok >= 5 ? 'Неплохо' : 'Повторим'}</span></div></div>
    ${bad.length ? `<h2 class="sh-title">Ошибки</h2><div class="stack">${bad.map(r => `<div class="en-miss"><b>${esc(r.q.w[0])}</b><span>${esc(r.q.w[1])}</span></div>`).join('')}</div>` : '<p class="sh-meta">Без ошибок.</p>'}
    <p class="note" id="en-save-st">Сохраняю прогресс…</p>
    <div class="sh-acts"><button type="button" class="btn study block" data-action="en-start">Ещё 10</button><button type="button" class="btn block" data-action="close">Закрыть</button></div>`);
  const next = await write('english.json', d => {
    d.cards = d.cards || {}; d.sessions = Array.isArray(d.sessions) ? d.sessions : [];
    for (const r of res) {
      const cur = d.cards[r.w] || { b: 0 };
      const b = r.ok ? Math.min(5, (cur.b || 0) + 1) : 1;
      d.cards[r.w] = { b, due: addDays(t, r.ok ? EN_GAP[b] : 1), ok: (cur.ok || 0) + (r.ok ? 1 : 0), bad: (cur.bad || 0) + (r.ok ? 0 : 1) };
    }
    d.sessions.push({ date: t, n: res.length, ok });
    if (d.sessions.length > 200) d.sessions = d.sessions.slice(-200);
    return d;
  }, `English: тест ${ok}/10`, { cards: {}, sessions: [] });
  if (next) { S.english = next; cacheNow(); }
  const st = document.getElementById('en-save-st'); if (st) st.textContent = next ? 'Прогресс сохранён.' : 'Прогресс не сохранился — проверь связь.';
  if (S.tab === 'lessons') renderLessons();
}

/* ---------- мини-тест недели: вопросы по пройденным урокам (quiz.json пишет Claude по понедельникам) ---------- */
function quizzes() { return ((S.quiz || {}).quizzes || []).filter(q => Array.isArray(q.questions) && q.questions.length); }
function quizCardHtml() {
  if (!S.ready) return '';
  const l = quizzes().slice().sort((a, b) => (a.id < b.id ? 1 : -1)), open = l.find(q => !q.done), last = l.find(q => q.done);
  if (open) return `<button type="button" class="en-card quiz-card new" data-action="qz-open" data-id="${esc(open.id)}"><span class="en-ic">${ico('chat')}</span><span class="rb"><span class="t">Мини-тест недели</span><span class="m">${open.questions.length} ${plural(open.questions.length, 'вопрос', 'вопроса', 'вопросов')} · ${esc(open.title || 'по пройденным урокам')}</span></span><span class="pc-go">›</span></button>`;
  if (last) return `<button type="button" class="en-card quiz-card" data-action="qz-open" data-id="${esc(last.id)}"><span class="en-ic">${ico('chat')}</span><span class="rb"><span class="t">Мини-тест: ${last.done.score} из ${last.questions.length}</span><span class="m">${esc(dm(last.done.at || last.id))} · следующий в понедельник вечером</span></span><span class="pc-go">›</span></button>`;
  return '';
}
function openQuiz(id) {
  const q = quizzes().find(x => x.id === id); if (!q) return;
  if (q.done) return quizResult(q, q.done.picks || []);
  S.cur = { type: 'qz', id, i: 0, res: [] };
  qzShow();
}
function qzShow() {
  const c = S.cur; if (!c || c.type !== 'qz') return;
  const qz = quizzes().find(x => x.id === c.id); if (!qz) return;
  if (c.i >= qz.questions.length) return qzFinish(qz);
  const q = qz.questions[c.i], ans = c.res[c.i];
  openSheet(`<div class="en-prog"><span style="width:${(c.i / qz.questions.length * 100).toFixed(0)}%"></span></div>
    <p class="sh-meta">${c.i + 1} из ${qz.questions.length}${q.topic ? ' · ' + esc(q.topic) : ''}</p>
    <h2 class="en-q qz-q">${esc(q.q)}</h2>
    <div class="en-opts">${(q.o || []).map((o, k) => {
      const cls = ans == null ? '' : k === q.a ? ' ok' : k === ans ? ' bad' : ' dim';
      return `<button type="button" class="en-o${cls}" data-action="qz-ans" data-k="${k}"${ans != null ? ' disabled' : ''}>${esc(o)}</button>`;
    }).join('')}</div>
    ${ans != null && q.why ? `<p class="note qz-why">${ans === q.a ? '✓ ' : '✗ '}${esc(q.why)}</p>` : ''}
    ${ans != null ? `<div class="sh-acts"><button type="button" class="btn study block" data-action="qz-next">${c.i + 1 < qz.questions.length ? 'Дальше' : 'Итог'}</button></div>` : ''}`, true);
}
function qzAnswer(k) { const c = S.cur; if (!c || c.type !== 'qz' || c.res[c.i] != null) return; c.res[c.i] = k; qzShow(); }
function quizResult(qz, picks) {
  const ok = qz.questions.filter((q, i) => picks[i] === q.a).length, n = qz.questions.length, pct = Math.round(ok / n * 100);
  const bad = qz.questions.map((q, i) => ({ q, p: picks[i] })).filter(o => o.p !== o.q.a);
  S.cur = { type: 'qz-res', id: qz.id };
  openSheet(`<div class="rd-hero lvl-${pct >= 80 ? 'good' : pct >= 50 ? 'mid' : 'low'}">${ring(pct, 112, 'rd')}<div class="rd-n"><b>${ok}/${n}</b><span>${pct >= 80 ? 'Отлично' : pct >= 50 ? 'Неплохо' : 'Повторим'}</span></div></div>
    <p class="sh-meta">${esc(qz.title || 'Мини-тест недели')}</p>
    ${bad.length ? `<h2 class="sh-title">Что повторить</h2><div class="stack qz-miss">${bad.map(o => `<div class="en-miss"><b>${esc(o.q.q)}</b><span>Верно: ${esc((o.q.o || [])[o.q.a] || '')}${o.q.why ? ' — ' + esc(o.q.why) : ''}</span></div>`).join('')}</div>` : '<p class="sh-meta">Без ошибок.</p>'}
    <p class="note" id="qz-save-st"></p>
    <div class="sh-acts"><button type="button" class="btn block" data-action="close">Закрыть</button></div>`);
}
async function qzFinish(qz) {
  const c = S.cur, picks = c.res.slice(), ok = qz.questions.filter((q, i) => picks[i] === q.a).length;
  quizResult(qz, picks);
  const st = document.getElementById('qz-save-st'); if (st) st.textContent = 'Сохраняю результат…';
  const next = await write('quiz.json', d => {
    d.quizzes = Array.isArray(d.quizzes) ? d.quizzes : [];
    const x = d.quizzes.find(y => y.id === qz.id); if (x && !x.done) x.done = { at: today(), score: ok, picks };
    return d;
  }, `Мини-тест ${qz.id}: ${ok}/${qz.questions.length}`, { quizzes: [] });
  if (next) { S.quiz = next; cacheNow(); }
  const st2 = document.getElementById('qz-save-st'); if (st2) st2.textContent = next ? 'Результат сохранён — разберу ошибки в недельном разборе.' : 'Результат не сохранился — проверь связь.';
  if (S.tab === 'lessons') renderLessons();
}

/* ---------- льготы и вычеты военнослужащего ---------- */
const BENEFITS = [
  { id: 'rent', t: 'Компенсация за наём жилья', v: 'каждый месяц · без НДФЛ', d: 'Если служебное жильё не дали и снимаешь квартиру — часть аренды возвращают в пределах нормы по региону.', s: ['Рапорт о признании нуждающимся в служебном жилье (жилищная комиссия части → Росжилкомплекс).', 'Договор найма с собственником и выписка ЕГРН на квартиру.', 'Рапорт на выплату компенсации, дальше — ежемесячно.'] },
  { id: 'nis', t: 'НИС — накопления на жильё', v: '≈411 тыс. ₽ в год (2026)', d: 'Взносы идут на именной счёт с включения в реестр участников. Через 3 года участия — целевой заём на ипотеку.', s: ['Проверь уведомление о включении в реестр НИС (кадры/строевая).', 'Через 3 года — рапорт на целевой жилищный заём.', 'Уволишься раньше срока без льготных оснований — накопления придётся вернуть.'] },
  { id: 'fizo', t: 'Надбавка за физподготовку', v: '15–70% оклада', d: 'Зависит от квалификационного уровня на проверке физподготовленности; подтверждается каждый год.', s: ['Узнай нормативы своей категории и дату сдачи.', 'Подтяни слабые упражнения в программе журнала — это прямые деньги.'] },
  { id: 'class', t: 'Классная квалификация', v: '5–30% оклада', d: '3-й класс — 5%, 2-й — 10%, 1-й — 20%, мастер — 30%. Для связиста — сдача на класс по специальности.', s: ['Спроси у начальника, когда ближайшая сдача на 3-й класс и какой нужен стаж в должности.'] },
  { id: 'matpom', t: 'Материальная помощь', v: '1 оклад содержания в год', d: 'Раз в год, не меньше одного оклада денежного содержания (по должности + по званию).', s: ['Рапорт командиру — обычно к отпуску.', 'Если в этом году ещё не получал — успей до конца года.'] },
  { id: 'ndfl', t: 'Вычет: учёба, лечение, спорт', v: 'до 19 500 ₽ в год', d: '13% от расходов, лимит 150 000 ₽ в год: курсы с лицензией, лечение, фитнес-клуб из перечня Минспорта.', s: ['Сохраняй договоры и чеки — фото в журнале подойдут.', 'Декларация 3-НДФЛ в личном кабинете ФНС или на Госуслугах — можно за 3 прошлых года.'] },
  { id: 'gto', t: 'Вычет за знак ГТО', v: '2 340 ₽ в год', d: 'Стандартный вычет 18 000 ₽ в год, если есть действующий знак ГТО и пройдена диспансеризация в этом году.', s: ['Сдай ГТО своей ступени и пройди диспансеризацию.', 'Заявление в финчасть — или вычет через декларацию.'] }
];
const BEN_ST = { todo: 'не начато', doing: 'в процессе', done: 'оформлено', na: 'не подходит' };
function benState(id) { return ((((S.benefits || {}).items) || {})[id]) || {}; }
function benStats() { const l = BENEFITS.filter(b => benState(b.id).st !== 'na'); return { total: l.length, done: l.filter(b => benState(b.id).st === 'done').length }; }
function openBenefits() {
  openSheet(`<h2 class="sh-title">Льготы и вычеты</h2><p class="sh-meta">Суммы и порядок уточняй в финчасти — правила меняются.</p>
    <div class="stack" style="margin-top:12px">${BENEFITS.map(b => { const st = benState(b.id).st || 'todo'; return `<details class="ben st-${st}" data-k="ben-${b.id}"${openAttr('ben-' + b.id)}><summary><span class="ben-h"><b>${esc(b.t)}</b><span class="ben-v">${esc(b.v)}</span></span><span class="chip ben-st">${BEN_ST[st]}</span></summary><div class="ben-d"><p>${esc(b.d)}</p><ol>${b.s.map(x => `<li>${esc(x)}</li>`).join('')}</ol><div class="seg4 seg-4 ben-seg">${['todo', 'doing', 'done', 'na'].map(k => `<button type="button" data-action="ben-st" data-id="${b.id}" data-st="${k}" aria-pressed="${st === k}">${BEN_ST[k]}</button>`).join('')}</div></div></details>`; }).join('')}</div>`, true);
}
async function benSet(id, st) {
  const next = await write('benefits.json', d => { d.items = d.items || {}; d.items[id] = Object.assign({}, d.items[id], { st, at: today() }); return d; }, `Льготы: ${BENEFITS.find(b => b.id === id).t} — ${BEN_ST[st]}`, { items: {} });
  if (next) { S.benefits = next; cacheNow(); openBenefits(); }
}

/* ---------- УПД: фичи журнала и задачи на будущее (upd.json) ---------- */
const UPD_SIZE = [['s', 'Мелочи'], ['m', 'Фичи журнала'], ['l', 'Проекты'], ['xl', 'Большое']];
const UPD_ST = { todo: 'идея', doing: 'в работе', done: 'сделано', na: 'отложено' };
const updPeople = () => { const l = ((S.config || {}).claude || {}).people; const fr = Array.isArray(l) && l.find(p => p.id === 'friend'); return [['oleg', 'Я'], ['misha', (fr && fr.name) || 'Миша']]; };
async function updLoad() {
  try { const d = await readDoc('upd.json'); S.upd = d && Array.isArray(d.items) ? d : { items: [] }; }
  catch (_) { S.upd = S.upd || { items: [] }; }
}
function openUpd() {
  const items = (S.upd && S.upd.items) || [], who = Object.fromEntries(updPeople());
  const meta = x => [x.order ? 'следующая' : '', x.who && x.who !== 'oleg' ? 'от: ' + (who[x.who] || x.who) : '', x.st === 'done' && x.doneAt ? 'сделано ' + dm(x.doneAt) : ''].filter(Boolean).join(' · ');
  const row = x => {
    const st = UPD_ST[x.st] ? x.st : 'todo', done = st === 'done', m = meta(x);
    return `<div class="upd-r${done ? ' done' : ''}"><details class="ben st-${st}${x.order ? ' next' : ''}" data-k="upd-${esc(x.id)}"${openAttr('upd-' + x.id)}><summary><span class="ben-h"><b>${esc(x.title)}</b>${m ? `<span class="ben-v">${esc(m)}</span>` : ''}</span>${st === 'doing' || st === 'na' ? `<span class="chip ben-st">${UPD_ST[st]}</span>` : ''}</summary>
      <div class="ben-d">${x.note ? `<p>${esc(x.note).replace(/\n/g, '<br>')}</p>` : ''}${done ? '' : `<div class="upd-send"><textarea id="upd-c-${esc(x.id)}" rows="2" placeholder="Комментарий — необязательно"></textarea><button type="button" class="btn sm study" data-action="upd-send" data-id="${esc(x.id)}">${ico('send')}Отправить в чат</button></div>${x.sent ? `<p class="upd-sent">отправлено в чат ${esc(dm(x.sent))}</p>` : ''}<div class="seg4 ben-seg upd-seg">${['todo', 'doing', 'na'].map(k => `<button type="button" data-action="upd-st" data-id="${esc(x.id)}" data-st="${k}" aria-pressed="${st === k}">${UPD_ST[k]}</button>`).join('')}</div>`}</div></details>
      <button type="button" class="upd-c${done ? ' on' : ''}" data-action="upd-st" data-id="${esc(x.id)}" data-st="${done ? 'todo' : 'done'}" aria-label="${done ? 'Вернуть в работу' : 'Сделано'}: ${esc(x.title)}">${done ? '✓' : ''}</button></div>`;
  };
  const ord = { doing: 1, todo: 2, na: 3 }, sz = { s: 0, m: 1, l: 2, xl: 3 };
  const open = items.filter(x => x.st !== 'done').sort((a, b) => (a.order || 99) - (b.order || 99) || (ord[a.st] ?? 2) - (ord[b.st] ?? 2) || (sz[a.size || 'm'] ?? 1) - (sz[b.size || 'm'] ?? 1));
  const done = items.filter(x => x.st === 'done').sort((a, b) => (b.doneAt || '') < (a.doneAt || '') ? -1 : 1);
  const form = S.updAdd ? `<label class="fld" for="upd-t">Что доработать в журнале</label><input id="upd-t" placeholder="Например: мониторинг машин">
    <label class="fld" for="upd-n">Подробности</label><textarea id="upd-n" rows="2" placeholder="необязательно"></textarea>
    <div class="two"><div><label class="fld" for="upd-size">Масштаб</label><select id="upd-size">${UPD_SIZE.slice(0, 2).map(([k, t]) => `<option value="${k}"${k === 'm' ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
    <div><label class="fld" for="upd-who">Чья идея</label><select id="upd-who">${updPeople().map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select></div></div>
    <div class="sh-acts"><button type="button" class="btn primary block" data-action="upd-add">Добавить</button></div>` : `<div class="sh-acts"><button type="button" class="btn block" data-action="upd-new">+ Доработка</button></div>`;
  openSheet(`<h2 class="sh-title">УПД</h2><p class="sh-meta">Доработки журнала · ${open.length}</p>
    ${open.length ? `<div class="stack">${open.map(row).join('')}</div>` : '<p class="note">Всё сделано.</p>'}
    ${done.length ? `<details class="fold" data-k="upd-done"${openAttr('upd-done')}><summary><span>Сделано</span><span class="sec-note">${done.length}</span></summary><div class="stack">${done.map(row).join('')}</div></details>` : ''}
    ${form}`, true);
}
async function updSet(id, patch) {
  const next = await write('upd.json', d => { d.items = Array.isArray(d.items) ? d.items : []; const x = d.items.find(i => i.id === id); if (x) { Object.assign(x, patch); if (patch.st === 'done') { x.doneAt = today(); delete x.order; } else if (patch.st) delete x.doneAt; } return d; }, 'УПД: ' + (patch.st === 'done' ? 'сделано' : 'статус'), { items: [] });
  if (next) { S.upd = next; openUpd(); }
}

/* ---------- покупки: список как чат, сразу на телефоне, отправка в фоне ---------- */
function shopItems() { return (S.shop && Array.isArray(S.shop.items)) ? S.shop.items : []; }
function shopBtnHtml() {
  const n = shopItems().filter(x => !x.done).length;
  return `<button type="button" class="btn sm shop-chip" id="shop-chip" data-action="shop">${ico('cart')}<span>Покупки</span>${n ? `<b>${n}</b>` : ''}</button>`;
}
function shopMsg(x) {
  const t = x.ts ? hhmm(new Date(x.ts)) : '';
  return `<button type="button" class="msg${x.done ? ' done' : ''}" data-action="shop-tog" data-id="${esc(x.id)}"><span class="m-cb">${x.done ? '✓' : ''}</span><span class="m-t">${esc(x.text)}</span><span class="m-time">${t}</span></button>`;
}
function shopChatHtml() {
  const l = shopItems();
  return l.length ? l.map(shopMsg).join('') : '<p class="note chat-empty">Пиши, что купить. Можно через запятую: «молоко, яйца 10, курица».</p>';
}
function shopActsHtml() {
  const l = shopItems();
  return `${l.some(x => x.done) ? '<button type="button" class="link-btn" data-action="shop-clean">Убрать купленное</button>' : ''}<button type="button" class="link-btn" data-action="shop-menu">+ из меню на неделю</button>`;
}
function openShopChat() {
  S.cur = { type: 'shopc' };
  openSheet(`<h2 class="sh-title">Покупки</h2>
    <div class="chat" id="shop-chat">${shopChatHtml()}</div>
    <div class="chat-acts" id="shop-acts">${shopActsHtml()}</div>
    <form class="chat-in" id="shop-form" autocomplete="off"><input id="shop-in" placeholder="Что купить" enterkeyhint="send" autocapitalize="sentences"><button type="submit" class="send" aria-label="Добавить">${ico('play')}</button></form>`, false, 'chat');
  // шторка на всю высоту; клавиатура — только по нажатию на поле, иначе она закрывает список
  const ch = document.getElementById('shop-chat'); if (ch) ch.scrollTop = ch.scrollHeight;
}
function renderShopUI() {
  const chip = document.getElementById('shop-chip');
  if (chip) chip.outerHTML = shopBtnHtml();
  if (S.cur && S.cur.type === 'shopc') {
    const ch = document.getElementById('shop-chat'), ac = document.getElementById('shop-acts');
    if (ch) { const atEnd = ch.scrollHeight - ch.scrollTop - ch.clientHeight < 40; ch.innerHTML = shopChatHtml(); if (atEnd) ch.scrollTop = ch.scrollHeight; }
    if (ac) ac.innerHTML = shopActsHtml();
  }
}
function shopOp(apply, msg) {
  S.shop = S.shop && Array.isArray(S.shop.items) ? S.shop : { items: [] };
  apply(S.shop.items);
  LS.set('bj-shop', S.shop);
  renderShopUI();
  S.shopBusy = (S.shopBusy || 0) + 1;
  write('shop.json', d => { d.items = Array.isArray(d.items) ? d.items : []; apply(d.items); return d; }, msg, { items: [] })
    .then(next => { S.shopBusy--; if (next && next.items && !S.shopBusy) { S.shop = next; LS.set('bj-shop', S.shop); renderShopUI(); } })
    .catch(() => { S.shopBusy--; });
}
function shopAdd(text) {
  const parts = String(text || '').split(/[,;\n]+/).map(s => cap1(s.trim())).filter(Boolean);
  if (!parts.length) return;
  const now = Date.now();
  const items = parts.map((t, k) => ({ id: 's' + rid().slice(0, 9), text: t, ts: now + k }));
  shopOp(list => { items.forEach(it => { if (!list.some(y => y.id === it.id)) list.push(Object.assign({}, it)); }); }, 'Покупки: + ' + parts.join(', ').slice(0, 60));
}
function shopToggle(id) {
  const x = shopItems().find(y => y.id === id); if (!x) return;
  const done = !x.done, at = Date.now();
  shopOp(list => { const y = list.find(z => z.id === id); if (y) { if (done) { y.done = true; y.doneAt = at; } else { delete y.done; delete y.doneAt; } } }, `Покупки: ${done ? 'куплено' : 'снова нужно'} — ${x.text.slice(0, 40)}`);
}
function shopClean() {
  const ids = new Set(shopItems().filter(x => x.done).map(x => x.id)); if (!ids.size) return;
  shopOp(list => { for (let k = list.length - 1; k >= 0; k--) if (ids.has(list[k].id)) list.splice(k, 1); }, `Покупки: убрано купленное (${ids.size})`);
}
function shopFromMenu() {
  const have = new Set(shopItems().filter(x => !x.done).map(x => norm(x.text)));
  const add = shopList(7).map(x => x.label + (x.amount ? ' ' + x.amount : '')).filter(t => !have.has(norm(t)));
  if (!add.length) { toast(shopList(7).length ? 'Всё из меню уже в списке' : 'В меню на неделю пока нет блюд с ингредиентами'); return; }
  shopAdd(add.join('\n'));
  toast(`Добавил из меню: ${add.length}`);
}

/* ---------- связь с Claude: чат как в Telegram ----------
   Справа — мои сообщения: текст → requests.json, файлы и ссылки на видео → ideas.json.
   Слева — ответы Claude (answer) с цитатой сообщения, на которое он отвечает; время ответа — answerTs.
   Если Claude спрашивает (status "waiting" или choices) — под ответом кнопки; нажатие или «Ответить»
   пишет новый запрос с re = id сообщения (reMe — если дополняю своё же сообщение). */
const MSG_AREA = [['general', 'Общее'], ['sport', 'Спорт'], ['study', 'Учёба'], ['food', 'Еда'], ['books', 'Книги']];
const AREA_WORDS = [
  ['books', /(^|[^а-яё])(книг|аудиокниг)/i],
  ['food', /(^|[^а-яё])(рецепт|блюд|готовк|приготов|завтрак|обед|ужин|перекус|протеин|ккал|калори)/i],
  ['sport', /(^|[^а-яё])(трен|упражн|зал([^а-яё]|$)|бег([^а-яё]|$)|присед|жим|гир[яиюе]|скакал|кардио|пресс|кор([^а-яё]|$)|мышц|отжим|подтяг|растяж|бокс|удар|плаван|бассейн|спорт|комплекс)/i],
  ['study', /(^|[^а-яё])(урок|уч[её]б|курс|сет[ьи]([^а-яё]|$)|linux|линукс|python|питон|ansible|docker|git|cisco|vlan|ospf|bgp|netdevops|программир|скрипт|английск)/i]
];
const AREA_SHORT = { sport: 'спорт', study: 'учёба', food: 'еда', books: 'книги', general: '' };
function guessArea(text) { const t = String(text || ''); const m = AREA_WORDS.find(([, re]) => re.test(t)); return m ? m[0] : 'general'; }
const tsDay = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const clSnip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); n = n || 90; return s.length > n ? s.slice(0, n - 1) + '…' : s; };
function clFmt(s) {
  return esc(String(s || '').trim()).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/(https?:\/\/[^\s<]+[^\s<.,!?»)])/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, '<br>');
}
function clItems() {
  const ts = x => x.ts || Date.parse((x.date || today()) + 'T12:00:00') || 0;
  const rq = S.requests.filter(r => !demoBad(r.text + ' ' + (r.answer || ''))).map(r => ({ kind: 'rq', id: r.id, src: r, text: r.text || '', area: r.area || 'general', ts: ts(r), date: r.date, status: r.status || 'new',
    answer: r.answer, answerTs: r.answerTs, choices: Array.isArray(r.choices) ? r.choices : [], re: r.re, reMe: r.reMe, edited: r.edited, media: [], audio: [], via: r.via }));
  const id = S.ideas.map(x => ({ kind: 'idea', id: x.id, src: x, text: x.text || x.title || '', area: x.area || 'general', ts: ts(x), date: x.date, status: x.status === 'seen' ? 'done' : (x.status || 'new'),
    answer: x.answer, answerTs: x.answerTs, choices: Array.isArray(x.choices) ? x.choices : [], re: x.re, reMe: x.reMe, link: x.link, media: x.media || [], frames: x.frames, audio: x.audio || [], names: x.names || [], docs: x.docs || [],
    fetching: linkPending(x), fetchErr: x.status !== 'seen' ? x.fetchErr : null, source: x.source, caption: x.caption, failed: x.failed, via: x.via,
    voice: x.voice, dur: x.dur, transcript: x.voice ? x.transcript : null, voiceErr: x.voiceErr }));
  return rq.concat(id);
}
function clSnippet(x) {
  if (x.voice) return (x.transcript ? x.transcript : 'Голосовое ' + mmss(x.dur || 0));
  if (x.text) return x.text;
  if (x.frames) return 'Видео';
  if (x.media && x.media.length) return x.media.length > 1 ? 'Фото · ' + x.media.length : 'Фото';
  if (x.audio && x.audio.length) return 'Аудио · ' + x.audio.length;
  if (x.link) return x.link;
  return 'Сообщение';
}
function clDay(d) {
  const t = today();
  if (d === t) return 'Сегодня';
  if (d === addDays(t, -1)) return 'Вчера';
  const x = pd(d);
  return x.getDate() + ' ' + MON_G[x.getMonth()] + (d.slice(0, 4) !== t.slice(0, 4) ? ' ' + d.slice(0, 4) : '');
}
const clImgTag = (p, cls) => `<img${cls ? ` class="${cls}"` : ''} data-ghl="${esc(p)}"${S.imgUrl && S.imgUrl[p] ? ` src="${S.imgUrl[p]}"` : ''} alt="">`;
function clMediaHtml(x) {
  const imgs = (x.media || []).filter(p => /\.(jpe?g|png|webp|gif|heic)$/i.test(p));
  let h = '';
  if (imgs.length) {
    const strip = S.cur && S.cur.strip === x.id;
    if (x.frames) h += `<button type="button" class="cl-media" data-action="cl-strip" data-id="${esc(x.id)}" aria-label="Кадры видео">${clImgTag(imgs[Math.min(imgs.length - 1, 1)])}<span class="cl-badge">▶ видео · ${x.frames} ${plural(x.frames, 'кадр', 'кадра', 'кадров')}</span></button>`;
    else if (imgs.length === 1) h += `<button type="button" class="cl-media photo" data-action="cl-strip" data-id="${esc(x.id)}" aria-label="Фото">${clImgTag(imgs[0])}</button>`;
    else h += `<button type="button" class="cl-grid" data-action="cl-strip" data-id="${esc(x.id)}" aria-label="Фото">${imgs.slice(0, 4).map((p, k) => k === 3 && imgs.length > 4 ? `<span class="cl-more-ph">${clImgTag(p)}<b>+${imgs.length - 3}</b></span>` : clImgTag(p)).join('')}</button>`;
    if (strip) h += `<div class="cl-strip">${imgs.map(p => clImgTag(p)).join('')}</div>`;
  }
  const docs = (x.media || []).filter(p => DOC_RE.test(p));
  if (docs.length) h += `<div class="cl-up">${docs.length} ${plural(docs.length, 'документ', 'документа', 'документов')}${x.docs && x.docs.length ? ': ' + esc(clSnip(x.docs.join(', '), 80)) : ''}</div>`;
  if (x.audio && x.audio.length) h += `<div class="cl-up">${ico('headphones')} ${x.audio.length} ${plural(x.audio.length, 'файл', 'файла', 'файлов')}${x.names && x.names.length ? ': ' + esc(clSnip(x.names.join(', '), 60)) : ''}</div>`;
  if (x.failed) h += `<div class="cl-up">не дошло файлов: ${x.failed}</div>`;
  return h;
}
function clLinkHtml(x) {
  let host = 'ссылка'; try { host = new URL(x.link).hostname.replace(/^www\./, ''); } catch (_) {}
  const st = x.fetching ? 'скачиваю видео…' : x.fetchErr ? 'не скачалось: ' + x.fetchErr : '';
  return `<a class="cl-link" href="${esc(x.link)}" target="_blank" rel="noopener"><b>${esc(x.source ? '@' + String(x.source).replace(/^@/, '') : host)}</b>${x.caption ? `<span>${esc(clSnip(x.caption, 140))}</span>` : `<span>${esc(clSnip(x.link, 60))}</span>`}${st ? `<i>${esc(st)}</i>` : ''}</a>`;
}
function clIsReel(x) {
  return !!(x && x.kind === 'idea' && (x.frames || (x.link && isVideoLink(x.link))));
}
function clReelHtml(x) {
  const imgs = (x.media || []).filter(p => /\.(jpe?g|png|webp|gif|heic)$/i.test(p));
  const strip = S.cur && S.cur.strip === x.id;
  let host = 'видео';
  if (x.link) { try { host = new URL(x.link).hostname.replace(/^www\./, ''); } catch (_) {} }
  const author = x.source ? '@' + String(x.source).replace(/^@/, '') : host;
  const sub = x.fetching ? 'скачиваю…'
    : x.fetchErr ? 'ошибка: ' + clSnip(x.fetchErr, 36)
    : x.frames ? `${x.frames} ${plural(x.frames, 'кадр', 'кадра', 'кадров')}`
    : '';
  const thumb = imgs.length
    ? `<button type="button" class="cl-reel-th" data-action="cl-strip" data-id="${esc(x.id)}" aria-label="Кадры видео">${clImgTag(imgs[Math.min(imgs.length - 1, 1)])}<i>▶</i></button>`
    : `<span class="cl-reel-ic" aria-hidden="true">▶</span>`;
  const title = x.caption ? clSnip(x.caption, 68) : (x.link ? clSnip(x.link.replace(/^https?:\/\/(www\.)?/, ''), 40) : 'Видео');
  const info = x.link
    ? `<a class="cl-reel-in" href="${esc(x.link)}" target="_blank" rel="noopener"><b>${esc(author)}${sub ? ` <em>· ${esc(sub)}</em>` : ''}</b><span>${esc(title)}</span></a>`
    : `<button type="button" class="cl-reel-in" data-action="cl-strip" data-id="${esc(x.id)}"><b>${esc(author)}${sub ? ` <em>· ${esc(sub)}</em>` : ''}</b><span>${esc(title)}</span></button>`;
  return `<div class="cl-reel">${thumb}${info}</div>${strip && imgs.length ? `<div class="cl-strip">${imgs.map(p => clImgTag(p)).join('')}</div>` : ''}`;
}
function clMeHtml(x, byId) {
  const c = S.cur || {}, sel = c.sel === x.id;
  if (c.editId === x.id && x.kind === 'rq') return `<div class="cl-row me" id="cl-m-${esc(x.id)}"><div class="cl-edit"><textarea id="rq-edit" rows="3">${esc(x.text)}</textarea><div class="cl-acts"><button type="button" class="btn sm" data-action="rq-edit-cancel">Отмена</button><button type="button" class="btn sm study" data-action="rq-edit-save" data-id="${esc(x.id)}">Сохранить</button></div></div></div>`;
  const p = x.re && byId.get(x.re);
  const q = p ? (x.reMe ? `<span class="cl-q" data-action="cl-goto" data-to="cl-m-${esc(p.id)}"><b>Ты</b><span>${esc(clSnip(clSnippet(p)))}</span></span>`
    : `<span class="cl-q" data-action="cl-goto" data-to="cl-a-${esc(p.id)}"><b>Ассистент</b><span>${esc(clSnip(p.answer || clSnippet(p)))}</span></span>`) : '';
  const tick = x.fetching || voicePending(x) ? '<i class="cl-tk">⏳</i>' : x.answer ? '<i class="cl-tk read">✓✓</i>' : '<i class="cl-tk">✓</i>';
  const tag = x.area && AREA_SHORT[x.area] ? `<span class="cl-tag">#${esc(AREA_SHORT[x.area])}</span>` : '';
  const empty = !x.text && !(x.media || []).length && !x.link && !(x.audio || []).length && !x.voice;
  const via = x.via === 'alice' ? '<span class="cl-via">через Алису</span>' : '';
  const reel = clIsReel(x);
  const body = q + via + (x.voice ? clVoiceHtml(x) : '') + (reel ? clReelHtml(x) : clMediaHtml(x) + (x.link ? clLinkHtml(x) : '')) + (x.text || empty ? `<div class="cl-t">${x.text ? clFmt(x.text) : '…'}</div>` : '');
  const canDel = !x.answer && x.status === 'new';
  const acts = sel ? `<div class="cl-acts"><button type="button" class="btn sm" data-action="cl-reply" data-id="${esc(x.id)}" data-me="1">Дополнить</button>${x.text || x.transcript ? `<button type="button" class="btn sm" data-action="cl-copy" data-id="${esc(x.id)}">Копировать</button>` : ''}${x.kind === 'rq' && canDel ? `<button type="button" class="btn sm" data-action="rq-edit" data-id="${esc(x.id)}">Изменить</button><button type="button" class="btn sm" data-action="rq-del" data-id="${esc(x.id)}">Удалить</button>` : ''}${x.kind === 'idea' && canDel ? `<button type="button" class="btn sm" data-action="idea-del" data-id="${esc(x.id)}">Удалить</button>` : ''}</div>` : '';
  return `<div class="cl-row me${sel ? ' sel' : ''}" id="cl-m-${esc(x.id)}"><div class="cl-b me" role="button" tabindex="0" data-action="cl-tap" data-id="${esc(x.id)}">${body}<span class="cl-meta">${tag}${x.edited ? 'изм. ' : ''}${hhmm(new Date(x.ts))}${tick}</span></div>${acts}</div>`;
}
function clAsked(x, replies) {
  const asked = x.status === 'waiting' || x.choices.length > 0;
  return asked && !(replies.get(x.id) || []).some(r => !r.reMe);
}
function clClHtml(x, replies) {
  const c = S.cur || {}, sel = c.sel === 'a:' + x.id, open = clAsked(x, replies);
  const q = `<span class="cl-q" data-action="cl-goto" data-to="cl-m-${esc(x.id)}"><b>Ты</b><span>${esc(clSnip(clSnippet(x)))}</span></span>`;
  const kb = open ? `<div class="cl-kb">${x.choices.map((t, k) => `<button type="button" class="cl-k" data-action="cl-pick" data-id="${esc(x.id)}" data-k="${k}">${esc(t)}</button>`).join('')}<button type="button" class="cl-k alt" data-action="cl-reply" data-id="${esc(x.id)}">${x.choices.length ? '✎ Другое' : '✎ Ответить'}</button></div>` : '';
  const acts = sel ? `<div class="cl-acts"><button type="button" class="btn sm" data-action="cl-reply" data-id="${esc(x.id)}">Ответить</button><button type="button" class="btn sm" data-action="cl-copy" data-id="a:${esc(x.id)}">Копировать</button></div>` : '';
  const time = x.answerTs ? hhmm(new Date(x.answerTs)) : '';
  return `<div class="cl-row cl${sel ? ' sel' : ''}" id="cl-a-${esc(x.id)}"><div class="cl-b cl" role="button" tabindex="0" data-action="cl-tap" data-id="a:${esc(x.id)}">${q}<div class="cl-t">${clFmt(x.answer)}</div><span class="cl-meta">${open ? '<span class="cl-wait">ждёт твоего ответа</span>' : ''}${time}</span></div>${kb}${acts}</div>`;
}
function clOutHtml(j) {
  const err = j.st === 'err' || j.st === 'net', n = j.files.length + j.audio.length;
  const what = j.voice ? `${ico('mic')} голосовое ${mmss(j.voice.dur)}` : `${ico('clip')} ${n} ${plural(n, 'файл', 'файла', 'файлов')}`;
  return `<div class="cl-row me"><div class="cl-b me out${err ? ' err' : ''}" data-out="${esc(j.id)}">${j.text ? `<div class="cl-t">${clFmt(j.text)}</div>` : ''}<div class="cl-up">${what} · <span data-od>${esc(outLabel(j))}</span></div>${err ? '' : `<div class="upp-bar"><i data-ob style="width:${(j.pct || 0).toFixed(1)}%"></i></div>`}<span class="cl-meta">${hhmm(new Date(j.ts))}<i class="cl-tk">${err ? '!' : '…'}</i></span></div>${err ? `<div class="cl-acts"><button type="button" class="btn sm" data-action="out-drop" data-id="${esc(j.id)}">Убрать</button><button type="button" class="btn sm study" data-action="out-retry" data-id="${esc(j.id)}">${j.st === 'net' ? 'Отправить' : 'Повторить'}</button></div>` : ''}</div>`;
}
function clChatHtml() {
  const items = clItems(), byId = new Map(items.map(x => [x.id, x])), replies = new Map();
  items.forEach(x => { if (x.re) { if (!replies.has(x.re)) replies.set(x.re, []); replies.get(x.re).push(x); } });
  const ev = [];
  items.forEach(x => { ev.push({ t: x.ts, w: 0, x }); if (x.answer) ev.push({ t: x.answerTs || x.ts + 1, w: 1, x }); });
  OUT.jobs.forEach(j => ev.push({ t: j.ts, w: 2, j }));
  ev.sort((a, z) => a.t - z.t || a.w - z.w);
  const lim = (S.cur && S.cur.limit) || 60, shown = ev.slice(-lim);
  let html = ev.length > shown.length ? `<button type="button" class="cl-older" data-action="cl-more">Показать раньше · ${ev.length - shown.length}</button>` : '';
  if (!ev.length) html += '<p class="cl-empty">Пиши сюда задачи, вопросы и идеи, прикрепляй фото, видео и ссылки на ролики — отвечу здесь же.</p>';
  let day = '';
  shown.forEach(e => {
    const d = e.j ? today() : tsDay(e.w ? (e.x.answerTs || e.x.ts) : e.x.ts);
    if (d !== day) { day = d; html += `<div class="cl-day"><span>${esc(clDay(d))}</span></div>`; }
    html += e.j ? clOutHtml(e.j) : e.w ? clClHtml(e.x, replies) : clMeHtml(e.x, byId);
  });
  return html;
}
function clCtxHtml() {
  const c = S.cur && S.cur.type === 'req' ? S.cur : {}, out = [];
  if (c.re) {
    const x = clItems().find(y => y.id === c.re);
    if (x) out.push(`<div class="cl-ctx-i"><span class="cl-q"><b>${c.reMe ? 'Дополняю своё' : 'Ответ'}</b><span>${esc(clSnip(c.reMe ? clSnippet(x) : (x.answer || clSnippet(x))))}</span></span><button type="button" class="cl-x" data-action="cl-reply-x" aria-label="Не отвечать на это">×</button></div>`);
  }
  const f = $('#msg-files'), n = f && f.files ? f.files.length : 0;
  if (n) out.push(`<div class="cl-ctx-i">${ico('clip')}<span class="cl-fn">${n} ${plural(n, 'файл', 'файла', 'файлов')}: ${esc(clSnip(Array.from(f.files).map(z => z.name).join(', '), 60))}</span><button type="button" class="cl-x" data-action="cl-files-x" aria-label="Убрать файлы">×</button></div>`);
  if (c.area && AREA_SHORT[c.area]) out.push(`<div class="cl-ctx-i"><span class="cl-fn">Тема: #${esc(AREA_SHORT[c.area])}</span><button type="button" class="cl-x" data-action="cl-area-x" aria-label="Без темы">×</button></div>`);
  return out.join('');
}
function clCtxRefresh() { const el = $('#cl-ctx'); if (el) el.innerHTML = clCtxHtml(); }
function clScrollEnd() { const ch = $('#cl-chat'); if (ch) ch.scrollTop = ch.scrollHeight; }
let clObs = null;
async function clImg(img) {
  const p = img.dataset.ghl; if (!p || img.getAttribute('src')) return;
  try { S.img[p] = S.img[p] || GH.blob(p); const u = await S.img[p]; S.imgUrl = S.imgUrl || {}; S.imgUrl[p] = u; img.src = u; }
  catch (_) { delete S.img[p]; img.classList.add('bad'); }
}
function clLazy() {
  const root = $('#cl-chat'); if (!root || !GH.cred) return;
  const imgs = root.querySelectorAll('img[data-ghl]:not([src])');
  if (!('IntersectionObserver' in window)) { imgs.forEach(clImg); return; }
  if (!clObs || clObs.root !== root) { if (clObs) clObs.disconnect(); clObs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { clObs.unobserve(e.target); clImg(e.target); } }), { root, rootMargin: '400px 0px' }); }
  imgs.forEach(i => clObs.observe(i));
}
function openRequests(tab, keepScroll, area) {
  const prev = S.cur && S.cur.type === 'req' ? S.cur : {};
  const fresh = !keepScroll && !prev.type;
  if (['sport', 'study', 'food', 'books'].includes(tab)) area = tab;
  S.cur = { type: 'req', area: area || prev.area || '', limit: prev.limit || 60, sel: null, editId: null, re: prev.re || null, reMe: prev.reMe || false, strip: null, draft: prev.draft || '' };
  const sub = S.chatSyncAt ? 'обновлено в ' + hhmm(new Date(S.chatSyncAt)) : 'автообновление включено';
  openSheet(`<div class="cl-head"><span class="cf-dot" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2.5c.5 4.6 2.4 6.5 7 7-4.6.5-6.5 2.4-7 7-.5-4.6-2.4-6.5-7-7 4.6-.5 6.5-2.4 7-7z" fill="currentColor"/></svg></span><span class="cl-hn"><b>Ассистент</b><small id="cl-sub">${esc(sub)}</small></span><button type="button" class="icon-btn sm cl-ref" data-action="cl-refresh" aria-label="Обновить чат"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-4.6L4 8"/><path d="M4 3.5V8h4.5"/><path d="M4 13a8 8 0 0 0 14.5 4.6L20 16"/><path d="M20 20.5V16h-4.5"/></svg></button></div>
    <div class="cl-chat" id="cl-chat" aria-live="polite">${clChatHtml()}</div>
    <div class="cl-in"><div id="cl-ctx">${clCtxHtml()}</div>
      <div class="cl-bar"><label class="cl-att file-btn" aria-label="Прикрепить фото, видео, аудио или документ">${ico('clip')}<input type="file" id="msg-files" accept="image/*,video/*,audio/*,.mp3,.m4a,.m4b,.pdf,.doc,.docx,.rtf,.txt,.odt,.xls,.xlsx,application/pdf" multiple></label><textarea id="msg-text" rows="1" placeholder="Сообщение" aria-label="Сообщение в чат" autocapitalize="sentences">${esc(S.cur.draft)}</textarea><button type="button" class="cl-send" data-action="msg-send" aria-label="Отправить">${ico('send')}</button><button type="button" class="cl-mic" data-action="cl-rec" aria-label="Записать голосовое">${ico('mic')}</button></div>
      <div class="cl-recbar"><button type="button" class="cl-x" data-action="cl-rec-x" aria-label="Удалить запись">${ico('trash')}</button><span class="cl-rec-dot" aria-hidden="true"></span><span id="cl-rec-t">0:00</span><span class="cl-rec-h">Идёт запись</span><button type="button" class="cl-send" data-action="cl-rec-send" aria-label="Отправить голосовое">${ico('send')}</button></div>
    </div>`, false, 'chat');
  clScrollEnd(); clLazy(); clGrow(); clBarState();
  // клавиатура — только по нажатию на поле (Олег: при открытии чата не нужна)
  markAnswersSeen();
  chatPollNow(true);
}
function clGrow() { const t = $('#msg-text'); if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 140) + 'px'; clBarState(); }
// пустое поле — микрофон, есть текст или файлы — стрелка «отправить» (как в Telegram)
function clBarState() {
  const bar = document.querySelector('.cl-bar'), t = $('#msg-text'), f = $('#msg-files'); if (!bar) return;
  bar.classList.toggle('has-text', !!((t && t.value.trim()) || (f && f.files && f.files.length)));
  const inp = document.querySelector('.cl-in'); if (inp) inp.classList.toggle('rec', !!REC.mr);
}

/* ---------- голосовые в чате ----------
   Микрофон включается только по кнопке и выключается сразу после записи (дорожка останавливается) — ничего не слушает в фоне.
   Запись → inbox/voice/<id>.m4a (iPhone) или .webm → GitHub Actions расшифровывает (whisper) → transcript в идее. */
const REC = { mr: null, stream: null, chunks: [], t0: 0, tm: 0, mime: '', max: 300 };
const recOk = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
async function recStart() {
  if (REC.mr || REC.starting) return;
  if (!recOk()) { toast('Здесь запись голоса не работает — надиктуй текст микрофоном на клавиатуре'); return; }
  REC.starting = true;
  try { REC.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1 } }); }
  catch (e) { REC.starting = false; toast(e && e.name === 'NotAllowedError' ? 'Нет доступа к микрофону — разреши его журналу в настройках' : 'Микрофон не включился'); return; }
  REC.starting = false;
  if (!(S.cur && S.cur.type === 'req')) { REC.stream.getTracks().forEach(t => t.stop()); REC.stream = null; return; }
  const types = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
  REC.mime = (MediaRecorder.isTypeSupported ? types.find(t => MediaRecorder.isTypeSupported(t)) : '') || '';
  REC.chunks = [];
  try { REC.mr = new MediaRecorder(REC.stream, REC.mime ? { mimeType: REC.mime, audioBitsPerSecond: 96000 } : {}); }
  catch (_) { REC.mr = new MediaRecorder(REC.stream); }
  REC.mr.ondataavailable = e => { if (e.data && e.data.size) REC.chunks.push(e.data); };
  REC.mr.start(1000);
  REC.t0 = Date.now();
  REC.tm = setInterval(recTick, 250);
  recTick(); clBarState();
}
function recTick() { const sec = (Date.now() - REC.t0) / 1000, el = $('#cl-rec-t'); if (el) el.textContent = mmss(sec); if (sec >= REC.max) recStop(true); }
function recStop(send) {
  const mr = REC.mr; if (!mr) return;
  clearInterval(REC.tm);
  const dur = Math.round((Date.now() - REC.t0) / 100) / 10;
  let fired = false;
  const done = () => {
    if (fired) return; fired = true;
    try { REC.stream.getTracks().forEach(t => t.stop()); } catch (_) {}  // микрофон выключен
    const type = (mr.mimeType || REC.mime || 'audio/mp4').split(';')[0];
    const blob = new Blob(REC.chunks, { type });
    REC.mr = null; REC.stream = null; REC.chunks = [];
    clBarState();
    if (!send) return;
    if (dur < 1 || blob.size < 800) { toast('Слишком коротко — говори хотя бы секунду'); return; }
    voiceSend(blob, type, dur);
  };
  mr.onstop = done;
  try { if (mr.state !== 'inactive') mr.stop(); else done(); } catch (_) { done(); }
  setTimeout(done, 1500);
}
function voiceSend(blob, type, dur) {
  const c = S.cur && S.cur.type === 'req' ? S.cur : null;
  const ext = /mp4|m4a|aac/.test(type) ? 'm4a' : /ogg/.test(type) ? 'ogg' : 'webm';
  const job = { id: 'i' + rid().slice(0, 10), area: c && c.area && AREA_SHORT[c.area] ? c.area : 'general', text: '', link: '', files: [], audio: [], voice: { blob, ext, type, dur }, st: 'wait', pct: 0, ts: Date.now(), re: (c && c.re) || null, reMe: !!(c && c.reMe) };
  OUT.jobs.push(job);
  if (c) { c.re = null; c.reMe = false; }
  clCtxRefresh(); refreshFeed(); clScrollEnd();
  VQ.put(job).catch(() => {}).then(() => outRun());
}
/* Голосовые без сети: запись сначала сохраняется на телефоне (IndexedDB) и лежит там, пока не уйдёт на GitHub.
   Нет сети — ждёт; появилась сеть, или журнал снова открыли — уходит сама. Закрыть журнал можно, запись не пропадёт. */
const VQ = {
  db: null,
  open() {
    if (!this.db) {
      this.db = new Promise((res, rej) => {
        if (!window.indexedDB) return rej(new Error('no idb'));
        const r = indexedDB.open('bj-voice', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('v', { keyPath: 'id' });
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      });
      this.db.catch(() => { this.db = null; });
    }
    return this.db;
  },
  async run(mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => { const t = db.transaction('v', mode), r = fn(t.objectStore('v')); t.oncomplete = () => res(r && r.result); t.onerror = t.onabort = () => rej(t.error); });
  },
  async put(j) {
    const buf = await (j.voice.blob.arrayBuffer ? j.voice.blob.arrayBuffer() : new Response(j.voice.blob).arrayBuffer());
    const v = j.voice;
    return this.run('readwrite', s => s.put({ id: j.id, area: j.area, ts: j.ts, re: j.re || null, reMe: !!j.reMe, ext: v.ext, type: v.type, dur: v.dur, buf }));
  },
  del(id) { return this.run('readwrite', s => s.delete(id)).catch(() => {}); },
  all() { return this.run('readonly', s => s.getAll()).catch(() => []); }
};
// у голосового любая ошибка, кроме ключа и прав, — «ждёт сеть» (в «белых списках» сеть вроде есть, а GitHub не пускает)
const offlineErr = e => !navigator.onLine || !(e && /^(auth|forbidden|notfound)$/.test(e.code || ''));
setInterval(() => { if (!document.hidden && !OUT.busy && OUT.jobs.some(j => j.st === 'net')) vqResume(); }, 60000);
async function vqResume() {
  const list = await VQ.all();
  (list || []).forEach(r => {
    if (OUT.jobs.some(x => x.id === r.id)) return;
    OUT.jobs.push({ id: r.id, area: r.area || 'general', text: '', link: '', files: [], audio: [], voice: { blob: new Blob([r.buf], { type: r.type }), ext: r.ext, type: r.type, dur: r.dur }, st: 'wait', pct: 0, ts: r.ts, re: r.re, reMe: r.reMe });
  });
  OUT.jobs.forEach(j => { if (j.st === 'net') j.st = 'wait'; });
  if (OUT.jobs.some(j => j.st === 'wait')) { refreshFeed(); if (GH.cred && navigator.onLine !== false) outRun(); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden && REC.mr) { recStop(true); toast('Журнал свернули — запись сохранена'); } });
const voicePending = x => !!(x && x.voice && !x.transcript && !x.voiceErr && Date.now() - (x.ts || 0) < 30 * 60000);
const voiceType = p => /\.webm$/i.test(p) ? 'audio/webm' : /\.ogg$/i.test(p) ? 'audio/ogg' : 'audio/mp4';
const VOICE = { a: null, path: '' };
function clVoiceHtml(x) {
  const on = VOICE.path === x.voice && VOICE.a && !VOICE.a.paused;
  const tr = x.transcript ? `<div class="cl-tr">${clFmt(x.transcript)}</div>` : x.voiceErr ? `<div class="cl-tr err">${esc(x.voiceErr)}</div>` : '<div class="cl-tr wait">расшифровываю…</div>';
  return `<div class="cl-voice"><button type="button" class="cl-play" data-action="cl-play" data-path="${esc(x.voice)}" aria-label="${on ? 'Пауза' : 'Послушать'}">${on ? '❚❚' : '▶'}</button><span class="cl-vbar"><i data-vp="${esc(x.voice)}"></i></span><span class="cl-vd">${mmss(x.dur || 0)}</span></div>${tr}`;
}
async function voicePlay(path, btn) {
  if (!VOICE.a) {
    VOICE.a = new Audio();
    ['play', 'pause', 'ended', 'timeupdate'].forEach(e => VOICE.a.addEventListener(e, voiceUi));
  }
  if (VOICE.path === path && !VOICE.a.paused) { VOICE.a.pause(); return; }
  if (VOICE.path !== path) {
    S.voiceUrl = S.voiceUrl || {};
    if (!S.voiceUrl[path]) {
      busy(btn, true);
      try { S.voiceUrl[path] = await GH.blob(path, voiceType(path)); }
      catch (_) { busy(btn, false); toast('Голосовое не загрузилось'); return; }
      busy(btn, false);
    }
    VOICE.a.src = S.voiceUrl[path]; VOICE.path = path;
  }
  try { await VOICE.a.play(); } catch (_) { toast('Не получилось воспроизвести'); }
}
function voiceUi() {
  const a = VOICE.a; if (!a) return;
  document.querySelectorAll('[data-action="cl-play"]').forEach(b => { const on = b.dataset.path === VOICE.path && !a.paused; b.textContent = on ? '❚❚' : '▶'; });
  document.querySelectorAll('[data-vp]').forEach(el => { el.style.width = el.dataset.vp === VOICE.path && a.duration && isFinite(a.duration) ? (a.currentTime / a.duration * 100).toFixed(1) + '%' : '0'; });
}
async function sendMsg(btn) {
  const c = S.cur && S.cur.type === 'req' ? S.cur : {};
  const ta = $('#msg-text');
  let text = ((ta && ta.value) || '').trim(), link = '';
  // ссылку на видео достаём из текста — её скачает GitHub (см. .github/workflows в journal-data)
  const m = /https?:\/\/\S+/i.exec(text);
  if (m && isVideoLink(m[0])) { link = m[0].replace(/[),.!?»]+$/, ''); text = text.replace(m[0], ' ').replace(/[ \t]+/g, ' ').trim(); }
  const files = Array.from(($('#msg-files') && $('#msg-files').files) || []);
  if (!text && !link && !files.length) { if (ta) ta.focus(); return; }
  const re = c.re || null, reMe = !!c.reMe;
  if (!link && !files.length) {
    const rec = { id: 'q' + rid().slice(0, 10), text, date: today(), ts: Date.now(), status: 'new' };
    if (re) { rec.re = re; if (reMe) rec.reMe = true; }
    if (c.area && AREA_SHORT[c.area]) rec.area = c.area;
    msgClear();
    const ok = await writeRequests(list => { list.push(rec); }, 'Чат: ' + text.slice(0, 50));
    if (ok) chatPoll(3000);
    else if (ta && !ta.value) { ta.value = text; clGrow(); }
    return;
  }
  const audio = files.filter(isAudio), other = files.filter(f => !isAudio(f));
  if (audio.length) {
    const big = audio.find(f => f.size > AUDIO_MAX);
    if (big) { toast(`«${big.name}» больше 45 МБ. Скачай книгу по главам или раздели файл.`); return; }
    if (S.booksRepo !== 'ok') { busy(btn, true); const okR = await booksRepoCheck(); busy(btn, false); if (!okR) { toast('Сначала нужен репозиторий для книг — открываю инструкцию'); openBooks(); return; } }
  }
  const area = audio.length ? 'books' : (c.area && AREA_SHORT[c.area] ? c.area : guessArea(text));
  const job = { id: 'i' + rid().slice(0, 10), area, text, link, files: other, audio, st: 'wait', pct: 0, ts: Date.now(), re, reMe };
  if (!files.length) {
    msgClear();
    const ok = await writeIdeas(list => { list.push(outRec(job)); }, `Идея (${IDEA_AREA[job.area] || job.area}): ${(text || link).slice(0, 50)}`);
    if (ok) chatPoll(); else if (ta && !ta.value) { ta.value = (text + ' ' + link).trim(); clGrow(); }
    return;
  }
  // файлы — в фоне: поле сразу свободно, можно писать дальше
  OUT.jobs.push(job);
  msgClear();
  outRun();
}
// очистить поле ввода, не перерисовывая окно
function msgClear() {
  const c = S.cur && S.cur.type === 'req' ? S.cur : null;
  if (c) { c.draft = ''; c.re = null; c.reMe = false; c.sel = null; }
  const t = $('#msg-text'), f = $('#msg-files');
  if (t) { t.value = ''; clGrow(); } if (f) f.value = '';
  clCtxRefresh(); refreshFeed(); clScrollEnd();
}
function outRec(j, up, au) {
  const rec = { id: j.id, area: j.area, date: today(), ts: j.ts || Date.now(), status: 'new' };
  if (j.text) rec.text = j.text; if (j.link) rec.link = j.link;
  if (j.re) { rec.re = j.re; if (j.reMe) rec.reMe = true; }
  if (up && up.media.length) rec.media = up.media;
  if (au && au.media.length) { rec.audio = au.media; rec.names = au.names; rec.repo = booksRepo(); }
  if (up && up.frames) rec.frames = up.frames;
  if (up && up.video && up.video.length) rec.video = up.video;
  if (up && up.docs && up.docs.length) rec.docs = up.docs;
  const failed = ((up && up.failed.length) || 0) + ((au && au.failed.length) || 0);
  if (failed) rec.failed = failed;
  return rec;
}

/* ---------- фоновые отправки ----------
   Файлы идут по очереди, по одной отправке за раз; прогресс — в ленте чата и тонкой полоской сверху.
   Пока журнал открыт (на любой вкладке), загрузка идёт; если свернуть — продолжит, когда вернёшься. */
const OUT = { jobs: [], busy: false, cur: null };
const outName = j => j.voice ? 'голосовое ' + mmss(j.voice.dur) : j.text || j.link || (j.files.length + j.audio.length > 1 ? (j.files.length + j.audio.length) + ' ' + plural(j.files.length + j.audio.length, 'файл', 'файла', 'файлов') : ((j.files[0] || j.audio[0] || {}).name || 'файл'));
function outLabel(j) {
  if (j.st === 'err') return 'не отправилось' + (j.err ? ' · ' + j.err : '');
  if (j.st === 'net') return 'нет сети · сохранено на телефоне, уйдёт само';
  if (j.st === 'wait') return 'в очереди';
  return (j.detail ? j.detail + ' · ' : '') + Math.round(j.pct || 0) + '%' + (j.eta ? ' · ' + j.eta : '');
}
// прогресс текущей отправки (зовётся из PROG.set)
function outTick(pct, detail, eta) {
  const j = OUT.cur; if (!j) return;
  j.pct = pct; j.detail = detail || ''; j.eta = eta || '';
  const el = document.querySelector(`[data-out="${j.id}"]`); if (!el) return;
  const b = el.querySelector('[data-ob]'), d = el.querySelector('[data-od]');
  if (b) b.style.width = pct.toFixed(1) + '%';
  if (d) d.textContent = outLabel(j);
}
async function outRun() {
  if (OUT.busy) return; OUT.busy = true;
  try {
    for (let j; (j = OUT.jobs.find(x => x.st === 'wait'));) {
      j.st = 'up'; j.pct = 0; j.err = ''; OUT.cur = j; refreshFeed();
      let ok = false, ex = null;
      try { ok = await outSend(j); } catch (e) { ex = e; j.err = errText(e); }
      OUT.cur = null;
      if (ok) {
        OUT.jobs = OUT.jobs.filter(x => x !== j);
        if (j.voice) VQ.del(j.id);
        toast('Отправил: ' + outName(j).slice(0, 40) + (j.rep ? ' · ' + j.rep : ''));
      } else if (j.voice && offlineErr(ex || j.ex)) { j.st = 'net'; PROG.mini = false; toast('Нет сети — голосовое сохранено, уйдёт само');
      } else { j.st = 'err'; toast('Не отправилось: ' + outName(j).slice(0, 40) + ' — в чате кнопка «Повторить»'); }
      refreshFeed();
    }
  } finally { OUT.busy = false; PROG.mini = false; }
}
async function outSend(j) {
  PROG.mini = true;
  if (j.voice) {
    const path = `inbox/voice/${j.id}.${j.voice.ext}`;
    if ((S.ideas || []).some(x => x.id === j.id && x.voice)) return true;  // уже ушло (журнал закрыли до того, как стёрли копию)
    PROG.start('Голосовое');
    try {
      const b64 = await fileToBase64(j.voice.blob);
      await GH.commitFiles([{ path, b64 }], 'Голосовое: ' + mmss(j.voice.dur), (i, n, bd, bt) => PROG.step('up', bt ? bd / bt : 0, 'отправляю'));
    } catch (e) { PROG.done(false, 'не отправилось'); j.err = errText(e); j.ex = e; return false; }
    PROG.done(true);
    S.voiceUrl = S.voiceUrl || {}; S.voiceUrl[path] = URL.createObjectURL(j.voice.blob);  // своё можно слушать сразу
    const rec = outRec(j); rec.voice = path; rec.dur = j.voice.dur;
    return !!(await writeIdeas(list => { const i = list.findIndex(x => x.id === j.id); if (i >= 0) list[i] = rec; else list.push(rec); }, `Идея (голос): ${mmss(j.voice.dur)}`));
  }
  const small = true; // видео из чата — всегда ещё и целиком (сжатая копия до 2 мин): клипы упражнений режутся из настоящего видео, а не из кадров
  const up = j.files.length ? await uploadFiles(j.files, `inbox/ideas/${j.id}`, 'Идея', { small }) : { media: [], photos: [], frames: 0, failed: [], video: [] };
  const au = j.audio.length ? await uploadAudio(j.audio, j.id) : { media: [], names: [], failed: [] };
  if (!up.media.length && !au.media.length) { j.err = up.failed.length ? 'файлы не прочитались или нет связи' : 'нет связи'; return false; }
  const rec = outRec(j, up, au);
  const ok = await writeIdeas(list => { const i = list.findIndex(x => x.id === j.id); if (i >= 0) list[i] = rec; else list.push(rec); }, `Идея (${IDEA_AREA[j.area] || j.area}): ${(j.text || j.link || 'файлы').slice(0, 50)}`);
  j.rep = uploadReport(up, j.files.length);
  return !!ok;
}
// обновить ленту в открытом чате, не трогая поле ввода и выбранные файлы
function refreshFeed() {
  const ch = $('#cl-chat'); if (!ch || !(S.cur && S.cur.type === 'req')) return;
  const atEnd = ch.scrollHeight - ch.scrollTop - ch.clientHeight < 80, top = ch.scrollTop;
  ch.innerHTML = clChatHtml();
  ch.scrollTop = atEnd ? ch.scrollHeight : top;
  clLazy();
  if (unseenAnswers()) markAnswersSeen();
  if (!chatPollT) chatPoll();
}
// Автообновление чата в реальном времени через проверку HEAD SHA ветки (0 расхода лимита при 304, без 60с кэша /contents/)
const isVideoLink = u => /^https?:\/\/([a-z0-9-]+\.)*(instagram\.com|instagr\.am|tiktok\.com|youtube\.com|youtu\.be|vk\.com|vkvideo\.ru|rutube\.ru|x\.com|twitter\.com|pinterest\.[a-z.]+|pin\.it)\//i.test(u || '');
const linkPending = x => x.link && isVideoLink(x.link) && x.status !== 'seen' && !(x.media && x.media.length) && !x.fetchErr && Date.now() - (x.ts || 0) < 30 * 60000;
let chatPollT = 0, chatPolling = false;
function setChatSub(txt) { const el = document.getElementById('cl-sub'); if (el) el.textContent = txt; }
function mergeWithQueue(path, remote) {
  const e = OQ.get()[path];
  if (!e) return remote;
  return merge3(JSON.parse(e.base), JSON.parse(e.local), remote == null ? clone(e.empty || {}) : remote);
}
function chatPoll(customMs) {
  clearTimeout(chatPollT); chatPollT = 0;
  if (!GH.cred || document.hidden || chatPolling) return;
  const open = !!(S.cur && S.cur.type === 'req');
  const fastLink = (S.ideas || []).some(x => linkPending(x) || voicePending(x));
  const waiting = clItems().filter(x => !x.answer && x.status !== 'done');
  const lastTs = Math.max(0, ...waiting.map(x => x.ts || 0));
  const recentWait = fastLink || (waiting.length > 0 && Date.now() - lastTs < 15 * 60000);
  const ms = customMs != null ? customMs : (open ? (recentWait ? 3500 : 7000) : (recentWait ? 5000 : waiting.length ? 15000 : 30000));
  chatPollT = setTimeout(() => chatPollNow(false), ms);
}
async function chatPollNow(force) {
  clearTimeout(chatPollT); chatPollT = 0;
  if (chatPolling || document.hidden || !GH.cred) return;
  chatPolling = true;
  const open = !!(S.cur && S.cur.type === 'req');
  try {
    if (!S.pending && !queueCount() && !S.loading) {
      let head = { changed: true, sha: '' };
      try { head = await GH.headSha(!!force); } catch (_) { head = { changed: true, sha: '' }; }
      if (force || head.changed) {
        if (open) setChatSub('обновляю…');
        const before = unseenAnswers();
        const [rqRaw, idRaw] = await Promise.all([
          head.sha ? GH.getJSONAt('requests.json', head.sha) : readDoc('requests.json'),
          head.sha ? GH.getJSONAt('ideas.json', head.sha) : readDoc('ideas.json')
        ]);
        const q = head.sha ? mergeWithQueue('requests.json', rqRaw) : rqRaw;
        const i = head.sha ? mergeWithQueue('ideas.json', idRaw) : idRaw;
        let ch = false;
        if (q && Array.isArray(q.requests) && JSON.stringify(q.requests) !== JSON.stringify(S.requests)) { S.requests = q.requests; ch = true; }
        if (i && Array.isArray(i.ideas) && JSON.stringify(i.ideas) !== JSON.stringify(S.ideas)) { S.ideas = i.ideas; ch = true; }
        S.chatSyncAt = Date.now();
        if (ch) {
          cacheNow(); renderClaudeBtn();
          if (S.cur && S.cur.type === 'req') refreshFeed();
          else if (unseenAnswers() > before) toast('Пришёл ответ — открой чат');
        }
      } else {
        S.chatSyncAt = Date.now();
      }
      if (S.cur && S.cur.type === 'req') setChatSub('онлайн · ' + hhmm(new Date(S.chatSyncAt || Date.now())));
    }
  } catch (_) {}
  chatPolling = false;
  chatPoll();
}
// вернулся в журнал или переключил вкладку — сразу проверить ответы и актуальную вкладку по времени суток
function checkDeckScheduleTick() {
  if (!isReady() || S.tab !== 'plan' || (S.planDate && S.planDate !== today())) return;
  const sport = S.sportList && S.sportList.length ? S.sportList : buildSport();
  const sports = sport.filter(i => i.eff === today());
  const lead = deckScheduleLead(today(), sports, sports.filter(i => workoutHasAnyValue(i)));
  if (S.lastDeckLead && lead !== S.lastDeckLead) {
    S.deckCard = '';
    refreshPlanStage();
  }
}
setInterval(() => { if (!document.hidden) checkDeckScheduleTick(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.ready) { checkDeckScheduleTick(); if (GH.cred) chatPollNow(false); } });
window.addEventListener('focus', () => { if (!document.hidden && S.ready) { checkDeckScheduleTick(); if (GH.cred) chatPollNow(false); } });
const linkPoll = chatPoll;

/* ---------- книги: аудио по главам, плеер с памятью позиции ----------
   Аудио лежит в отдельном приватном репозитории (config.books.repo, по умолчанию journal-books),
   чтобы journal-data оставался лёгким. Список книг и прогресс — journal-data/books.json. */
const AUDIO_RE = /\.(mp3|m4a|m4b|aac|ogg|opus|wav|flac)$/i;
const isAudio = f => /^audio\//.test(f.type || '') || AUDIO_RE.test(f.name || '');
const AUDIO_MAX = 45 * 1024 * 1024;
function booksRepo() { return ((S.config || {}).books || {}).repo || 'journal-books'; }
function books() { return ((S.books || {}).books || []).filter(b => Array.isArray(b.chapters) && b.chapters.length); }
function bookById(id) { return books().find(b => b.id === id) || null; }
function bkLocal() { return LS.get('bj-bk-pos') || {}; }
function bkPos(id) {
  const loc = bkLocal()[id], rem = (((S.books || {}).progress) || {})[id];
  if (loc && (!rem || (loc.ts || 0) >= Date.parse(rem.at || 0))) return loc;
  return rem ? { ch: rem.ch || 0, pos: rem.pos || 0, done: rem.done || [], ts: Date.parse(rem.at || 0) || 0 } : { ch: 0, pos: 0, done: [] };
}
const mmss = sec => { sec = Math.max(0, Math.floor(sec || 0)); const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(s); };
function bookPct(b) {
  const p = bkPos(b.id), tot = b.chapters.reduce((a, c) => a + (Number(c.dur) || 0), 0) || 1;
  let heard = 0; b.chapters.forEach((c, k) => { if ((p.done || []).includes(k) || k < p.ch) heard += Number(c.dur) || 0; else if (k === p.ch) heard += Math.min(Number(c.dur) || 0, p.pos || 0); });
  return Math.max(0, Math.min(100, heard / tot * 100));
}
const bookInit = t => String(t || '?').replace(/[«»"]/g, '').split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
function bookCardHtml() {
  const l = books(); if (!l.length) return '';
  const cur = l.slice().sort((a, b) => (bkPos(b.id).ts || 0) - (bkPos(a.id).ts || 0))[0], p = bkPos(cur.id), ch = cur.chapters[p.ch] || cur.chapters[0];
  return `<div class="bk-card"><button type="button" class="bk-main" data-action="bk-open" data-id="${esc(cur.id)}"><span class="bk-cov">${esc(bookInit(cur.title))}</span><span class="rb"><span class="t">${esc(cur.title)}</span><span class="m">${esc(ch.title || 'Глава ' + (p.ch + 1))}${p.pos ? ' · ' + mmss(p.pos) : ''}</span><span class="bar"><i style="width:${bookPct(cur).toFixed(1)}%"></i></span></span></button><button type="button" class="bk-play" data-action="bk-resume" data-id="${esc(cur.id)}" aria-label="Слушать">${ico('play')}</button></div>`;
}
async function booksRepoCheck() {
  if (!GH.cred) return false;
  try {
    const r = await GH.req('GET', GH.baseOf(booksRepo()));
    if (!r.ok) { S.booksRepo = 'none'; return false; }
    const j = await r.json();
    if (j.private === false) { S.booksRepo = 'public'; return false; }
    const c = await GH.req('GET', GH.baseOf(booksRepo()) + '/commits?per_page=1');
    if (c.status === 409) await GH.putIn(booksRepo(), 'README.md', b64enc('Аудиокниги для «Бортового журнала».\n'), 'Книги: начало');
    S.booksRepo = 'ok'; return true;
  } catch (_) { S.booksRepo = 'err'; return false; }
}
function booksSetupHtml() {
  const st = S.booksRepo;
  if (st === 'ok' || !st) return '';
  const name = esc(booksRepo());
  return `<div class="callout"><b>${st === 'public' ? 'Репозиторий для книг открытый — сделай его приватным.' : 'Нужен приватный репозиторий для книг'}</b>
    <ol class="setup-steps"><li>GitHub → <b>New repository</b> → имя <span class="mono">${name}</span> → <b>Private</b> → галочка <b>Add a README</b> → Create.</li><li>Settings → Developer settings → Fine-grained tokens → ключ журнала → <b>Repository access</b> → добавь <span class="mono">${name}</span> → Save.</li><li>Вернись сюда и нажми «Проверить».</li></ol>
    <button type="button" class="btn sm study" data-action="bk-check">Проверить</button></div>`;
}
async function openBooks() {
  S.cur = { type: 'books' };
  const l = books();
  const render = () => {
    const rows = l.map(b => { const p = bkPos(b.id), pct = bookPct(b); return `<button type="button" class="bk-row" data-action="bk-open" data-id="${esc(b.id)}"><span class="bk-cov">${esc(bookInit(b.title))}</span><span class="rb"><span class="t">${esc(b.title)}</span><span class="m">${esc([b.author, b.chapters.length + ' ' + plural(b.chapters.length, 'глава', 'главы', 'глав'), pct >= 99 ? 'прослушана' : pct > 0 ? 'глава ' + (p.ch + 1) : ''].filter(Boolean).join(' · '))}</span><span class="bar"><i style="width:${pct.toFixed(1)}%"></i></span></span></button>`; }).join('');
    const min = Object.values(((S.books || {}).listen) || {}).reduce((a, v) => a + (Number(v) || 0), 0);
    openSheet(`<h2 class="sh-title">Книги</h2>${min ? `<p class="sh-meta">Прослушано всего ${hmShort(min)}</p>` : ''}
      ${booksSetupHtml()}
      ${l.length ? `<div class="stack" style="margin-top:12px">${rows}</div>` : '<p class="note">Пока пусто.</p>'}
      <details class="fold" data-k="bk-how"${l.length ? openAttr('bk-how') : ' open'}><summary><span>Как добавить книгу</span></summary><ol class="setup-steps"><li>Кнопка чата → тема <b>Книги</b> → скрепка → выбери MP3 (главы по отдельности или одним файлом, до 45 МБ каждый).</li><li>В тексте — название и автор, если в именах файлов их нет.</li><li>После разбора книга разложится по главам и появится здесь.</li></ol></details>`, true);
  };
  render();
  if (!S.booksRepo) { await booksRepoCheck(); if (S.cur && S.cur.type === 'books') render(); }
}
function openBook(id) {
  const b = bookById(id); if (!b) return;
  S.cur = { type: 'book', id };
  const p = bkPos(id), done = new Set(p.done || []);
  const ch = b.chapters[p.ch] || b.chapters[0];
  openSheet(`<div class="bk-hero"><span class="bk-cov big">${esc(bookInit(b.title))}</span><div><h2 class="sh-title">${esc(b.title)}</h2>${b.author ? `<p class="sh-meta">${esc(b.author)}</p>` : ''}<span class="bar"><i style="width:${bookPct(b).toFixed(1)}%"></i></span></div></div>
    <div class="sh-acts"><button type="button" class="btn study block" data-action="bk-resume" data-id="${esc(id)}">${ico('play')}${p.pos || p.ch ? `Продолжить: ${esc(ch.title || 'глава ' + (p.ch + 1))} · ${mmss(p.pos)}` : 'Слушать'}</button></div>
    ${b.note ? `<p class="note">${esc(b.note)}</p>` : ''}
    <div class="stack bk-chs" style="margin-top:12px">${b.chapters.map((c, k) => `<button type="button" class="bk-ch${k === p.ch ? ' cur' : ''}${done.has(k) ? ' done' : ''}" data-action="bk-ch" data-id="${esc(id)}" data-k="${k}"><span class="bk-n">${done.has(k) ? '✓' : k + 1}</span><span class="t">${esc(c.title || 'Глава ' + (k + 1))}</span><span class="s">${c.dur ? mmss(c.dur) : ''}</span></button>`).join('')}</div>`);
}

/* плеер */
const AU = () => document.getElementById('bk-audio');
function silentWav() {
  // 0,05 с тишины — чтобы iPhone «разрешил» звук прямо в нажатии, пока глава качается
  const n = 400, buf = new ArrayBuffer(44 + n), v = new DataView(buf), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}
function unlockAudio() {
  const a = AU(); if (!a || S.audioUnlocked) return;
  try { a.src = silentWav(); const p = a.play(); if (p && p.catch) p.catch(() => {}); S.audioUnlocked = true; } catch (_) {}
}
const AKEY = (repo, file) => 'https://journal.local/audio/' + encodeURIComponent(repo) + '/' + file.split('/').map(encodeURIComponent).join('/');
async function audioBlob(repo, file) {
  let cache = null;
  try { cache = await caches.open('bj-audio'); const hit = await cache.match(AKEY(repo, file)); if (hit) return await hit.blob(); } catch (_) {}
  const blob = await GH.rawIn(repo, file);
  if (cache) {
    try {
      await cache.put(AKEY(repo, file), new Response(blob, { headers: { 'Content-Type': blob.type || 'audio/mpeg' } }));
      const keys = await cache.keys();
      for (const k of keys.slice(0, Math.max(0, keys.length - 8))) await cache.delete(k);
    } catch (_) {}
  }
  return blob;
}
async function bkPlay(id, k, pos) {
  const b = bookById(id); if (!b) return;
  const c = b.chapters[k]; if (!c) return;
  const a = AU(); if (!a) return;
  unlockAudio();
  S.play = { id, k, loading: true };
  renderMini(); renderPlayer();
  try {
    const blob = await audioBlob(b.repo || booksRepo(), c.file);
    if (!S.play || S.play.id !== id || S.play.k !== k) return;
    if (S.play.url) URL.revokeObjectURL(S.play.url);
    const url = URL.createObjectURL(blob);
    S.play = { id, k, url, loading: false };
    a.src = url;
    a.playbackRate = Number(LS.get('bj-bk-speed')) || 1;
    const start = pos || 0;
    const go = () => { if (start) { try { a.currentTime = start; } catch (_) {} } a.play().catch(() => { toast('Нажми ▶, чтобы начать'); }); };
    if (a.readyState >= 1) go(); else a.addEventListener('loadedmetadata', go, { once: true });
    mediaMeta(b, c);
    S.bkNextLoaded = false;
  } catch (e) {
    S.play = null; renderMini();
    toast(e && e.code === 'offline' ? 'Нет сети, а глава ещё не скачана' : 'Глава не загрузилась. Проверь доступ к репозиторию книг.');
  }
  renderMini(); renderPlayer();
}
function mediaMeta(b, c) {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: c.title || b.title, artist: b.author || '', album: b.title });
    const a = AU();
    const on = (n, f) => { try { navigator.mediaSession.setActionHandler(n, f); } catch (_) {} };
    on('play', () => a.play()); on('pause', () => a.pause());
    on('seekbackward', () => { a.currentTime = Math.max(0, a.currentTime - 15); });
    on('seekforward', () => { a.currentTime = Math.min(a.duration || 1e9, a.currentTime + 30); });
    on('previoustrack', () => bkStep(-1)); on('nexttrack', () => bkStep(1));
  } catch (_) {}
}
function bkStep(d) { const p = S.play; if (!p) return; const b = bookById(p.id); if (!b) return; const k = p.k + d; if (k < 0 || k >= b.chapters.length) return; bkSave(true); bkPlay(p.id, k, 0); }
function bkResume(id) { const p = bkPos(id); bkPlay(id, p.ch || 0, p.pos || 0); openPlayer(); }
// позиция: в телефоне — каждые 5 с, в журнал — на паузе, в конце главы и при сворачивании
function bkTick(force) {
  const p = S.play, a = AU(); if (!p || p.loading || !a || !a.src) return;
  const now = Date.now();
  if (!force && now - (S.bkLastLoc || 0) < 5000) return;
  if (S.bkPlayedFrom) S.bkListen = (S.bkListen || 0) + (now - S.bkPlayedFrom) / 1000;
  S.bkPlayedFrom = a.paused ? 0 : now;
  S.bkLastLoc = now;
  const all = bkLocal(), cur = all[p.id] || bkPos(p.id);
  all[p.id] = { ch: p.k, pos: Math.floor(a.currentTime || 0), done: cur.done || [], ts: now };
  LS.set('bj-bk-pos', all);
  S.bkDirty = true;
}
function bkSave(chapterDone) {
  const p = S.play; if (!p) return;
  bkTick(true);
  const all = bkLocal(), cur = all[p.id]; if (!cur) return;
  if (chapterDone && !cur.done.includes(p.k)) { cur.done.push(p.k); cur.done.sort((x, y) => x - y); LS.set('bj-bk-pos', all); }
  if (!S.bkDirty && !chapterDone) return;
  S.bkDirty = false;
  const min = Math.round((S.bkListen || 0) / 60 * 10) / 10; S.bkListen = 0;
  const t = today(), id = p.id, rec = { ch: cur.ch, pos: cur.pos, done: cur.done.slice(), at: new Date(cur.ts).toISOString() };
  write('books.json', d => {
    d.books = Array.isArray(d.books) ? d.books : []; d.progress = d.progress || {}; d.listen = d.listen || {};
    d.progress[id] = rec;
    if (min > 0) d.listen[t] = Math.round(((Number(d.listen[t]) || 0) + min) * 10) / 10;
    return d;
  }, `Книги: ${(bookById(id) || {}).title || id} — глава ${rec.ch + 1}, ${mmss(rec.pos)}`, { books: [], progress: {}, listen: {} })
    .then(next => { if (next && next.books) { S.books = next; cacheNow(); } });
  const bkc = document.getElementById('bk-card'); if (bkc && S.tab === 'lessons') bkc.innerHTML = bookCardHtml();
}
function renderMini() {
  const el = document.getElementById('bk-mini'); if (!el) return;
  const p = S.play, b = p && bookById(p.id);
  if (!p || !b) { el.hidden = true; document.body.classList.remove('has-mini'); return; }
  const a = AU(), c = b.chapters[p.k] || {};
  el.hidden = false; document.body.classList.add('has-mini');
  el.innerHTML = `<button type="button" class="mini-pp" data-action="bk-toggle" aria-label="${a && !a.paused ? 'Пауза' : 'Играть'}">${p.loading ? '<span class="spin" aria-hidden="true"></span>' : a && !a.paused ? '❚❚' : ico('play')}</button><button type="button" class="mini-t" data-action="bk-player"><b>${esc(c.title || 'Глава ' + (p.k + 1))}</b><small>${esc(b.title)}</small></button><button type="button" class="mini-x" data-action="bk-stop" aria-label="Закрыть плеер">×</button>`;
}
const SPEEDS = [1, 1.25, 1.5, 1.75, 2];
function playerHtml() {
  const p = S.play, b = p && bookById(p.id); if (!b) return '<p class="note">Ничего не играет.</p>';
  const a = AU(), c = b.chapters[p.k] || {}, dur = (a && isFinite(a.duration) && a.duration) || c.dur || 0, t = (a && a.currentTime) || 0, sp = Number(LS.get('bj-bk-speed')) || 1;
  return `<div class="bk-hero"><span class="bk-cov big">${esc(bookInit(b.title))}</span><div><h2 class="sh-title">${esc(c.title || 'Глава ' + (p.k + 1))}</h2><p class="sh-meta">${esc(b.title)}${b.author ? ' · ' + esc(b.author) : ''} · ${p.k + 1} из ${b.chapters.length}</p></div></div>
    <input type="range" id="bk-seek" class="bk-seek" min="0" max="${Math.max(1, Math.floor(dur))}" step="1" value="${Math.floor(t)}" aria-label="Позиция"${p.loading ? ' disabled' : ''}>
    <div class="bk-times"><span id="bk-t">${mmss(t)}</span><span id="bk-left">−${mmss(Math.max(0, dur - t))}</span></div>
    <div class="bk-ctl"><button type="button" class="bk-b" data-action="bk-prev" aria-label="Предыдущая глава"${p.k ? '' : ' disabled'}>⏮</button><button type="button" class="bk-b" data-action="bk-back" aria-label="Назад 15 секунд">−15</button><button type="button" class="bk-b main" data-action="bk-toggle" aria-label="Играть или пауза">${p.loading ? '<span class="spin" aria-hidden="true"></span>' : a && !a.paused ? '❚❚' : ico('play')}</button><button type="button" class="bk-b" data-action="bk-fwd" aria-label="Вперёд 30 секунд">+30</button><button type="button" class="bk-b" data-action="bk-next" aria-label="Следующая глава"${p.k + 1 < b.chapters.length ? '' : ' disabled'}>⏭</button></div>
    <div class="chips bk-speed">${SPEEDS.map(v => `<button type="button" class="chip-btn" data-action="bk-speed" data-v="${v}" aria-pressed="${v === sp}">${String(v).replace('.', ',')}×</button>`).join('')}</div>
    <button type="button" class="link-btn" data-action="bk-open" data-id="${esc(b.id)}">Все главы</button>`;
}
function openPlayer() { S.cur = { type: 'player' }; openSheet(playerHtml()); }
function renderPlayer() { if (S.cur && S.cur.type === 'player' && !$('#sheet').hidden) openSheet(playerHtml(), true); }
function playerTime() {
  if (!(S.cur && S.cur.type === 'player')) return;
  const a = AU(), sk = document.getElementById('bk-seek'); if (!a || !sk) return;
  if (document.activeElement !== sk) { if (isFinite(a.duration)) sk.max = Math.floor(a.duration); sk.value = Math.floor(a.currentTime || 0); }
  const t = document.getElementById('bk-t'), l = document.getElementById('bk-left');
  if (t) t.textContent = mmss(a.currentTime); if (l && isFinite(a.duration)) l.textContent = '−' + mmss(a.duration - a.currentTime);
}
async function bkPreloadNext() {
  const p = S.play, a = AU(); if (!p || S.bkNextLoaded || !a || !isFinite(a.duration) || a.currentTime < a.duration * 0.8) return;
  S.bkNextLoaded = true;
  const b = bookById(p.id), c = b && b.chapters[p.k + 1]; if (!c) return;
  try { await audioBlob(b.repo || booksRepo(), c.file); } catch (_) { S.bkNextLoaded = false; }
}
(function audioWire() {
  const a = AU(); if (!a) return;
  let lastUi = 0;
  a.addEventListener('timeupdate', () => { bkTick(false); bkPreloadNext(); const n = Date.now(); if (n - lastUi > 900) { lastUi = n; playerTime(); } });
  a.addEventListener('play', () => { if (S.play && !S.play.loading) { S.bkPlayedFrom = Date.now(); renderMini(); renderPlayer(); } });
  a.addEventListener('pause', () => { if (S.play && !S.play.loading) { bkSave(false); renderMini(); renderPlayer(); } });
  a.addEventListener('ended', () => { const p = S.play; if (!p || p.loading) return; bkSave(true); const b = bookById(p.id); if (b && p.k + 1 < b.chapters.length) bkPlay(p.id, p.k + 1, 0); else { toast('Книга дослушана'); renderMini(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && S.play) bkSave(false); });
  document.addEventListener('input', ev => { if (ev.target && ev.target.id === 'bk-seek') { const t = document.getElementById('bk-t'); if (t) t.textContent = mmss(Number(ev.target.value)); } });
  document.addEventListener('change', ev => { if (ev.target && ev.target.id === 'bk-seek') { try { a.currentTime = Number(ev.target.value); } catch (_) {} bkTick(true); } });
})();
async function uploadAudio(files, id) {
  const repo = booksRepo(), out = { media: [], names: [], failed: [] }, N = files.length;
  const totB = files.reduce((a, f) => a + (f.size || 0), 0) || 1; let doneB = 0;
  PROG.start(N > 1 ? `Отправляю книгу: ${N} ${plural(N, 'файл', 'файла', 'файлов')}` : 'Отправляю аудио');
  for (let k = 0; k < files.length; k++) {
    const f = files[k], ext = ((f.name || '').match(AUDIO_RE) || ['.mp3'])[0].toLowerCase();
    const path = `inbox/${id}_${pad(k + 1)}${ext}`;
    try {
      setSync(`книга: файл ${k + 1} из ${files.length} — читаю…`);
      PROG.step('prep', 0.3 + 0.7 * doneB / totB, `файл ${k + 1} из ${N} — читаю`);
      const b64 = await fileToBase64(f);
      await GH.commitFiles([{ path, b64 }], `Книги: ${f.name || path}`.slice(0, 120), (i, n, bd, bt) => { setSync(`книга: отправляю файл ${k + 1} из ${files.length}…`); PROG.step('up', (doneB + (f.size || 0) * bd / bt) / totB, `файл ${k + 1} из ${N} · ${Math.round((f.size || 0) * bd / bt / 1048576)} из ${Math.round((f.size || 0) / 1048576)} МБ`); }, repo);
      doneB += f.size || 0;
      out.media.push(path); out.names.push(f.name || '');
    } catch (e) { console.warn(e); out.failed.push(k + 1); doneB += f.size || 0; if (e.code === 'offline') break; }
  }
  PROG.done(!out.failed.length);
  setSync(syncLabel());
  return out;
}

/* ---------- boot ---------- */
function boot() {
  setTab('plan');
  $('#m-date').value = today();
  const cred = LS.get('bj-cred');
  if (!cred || !cred.token) { showSetup(); render(); return; }
  GH.cred = cred;
  showApp();
  const cache = LS.get('bj-cache');
  if (cache && cache.config) {
    applyData(cache);
    S.ready = true; S.lastLoad = cache.ts || 0;
    setSync(S.lastLoad ? 'показаны данные на ' + hhmm(new Date(S.lastLoad)) : '');
  }
  render();
  loadAll(!!cache);
  setTimeout(vqResume, 2000);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  renderTimerChip();
  if (GH.cred && Date.now() - S.lastLoad > 120000) loadAll(true);
  vqResume();
});
window.addEventListener('online', () => { if (GH.cred) { S.offline = false; if (queueCount()) runFlush(); loadAll(true); vqResume(); } });
window.addEventListener('offline', () => setSync(queueNote() || 'нет сети · показаны сохранённые данные'));
if (/[?&]_r=/.test(location.search)) {
  try {
    const u = new URL(location.href); u.searchParams.delete('_r');
    history.replaceState(null, '', u.pathname + (u.search || '') + (u.hash || ''));
  } catch (_) {}
}
const APP_VER = ((document.querySelector('script[src*="app.js"]') || {}).src || '').replace(/^.*[?&]v=([^&]+).*$/, '$1');
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('sw.js?v=' + encodeURIComponent(APP_VER || '1'), { updateViaCache: 'none' }).catch(() => {});
}
// Новая версия журнала: сверяем app.js?v=… из свежего index.html с текущим и обновляем оболочку.
let verSeen = 0, verNew = '', verApplying = false;
async function applyAppUpdate(ver) {
  if (verApplying) return;
  verApplying = true;
  try {
    if (window.caches) {
      for (const k of await caches.keys()) {
        if (k.startsWith('bj-shell-')) await caches.delete(k);
      }
    }
    if (navigator.serviceWorker) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister().catch(() => {})));
    }
  } catch (_) {}
  const u = new URL(location.href);
  u.searchParams.set('_r', (ver || '') + '_' + Date.now());
  location.replace(u.toString());
}
async function checkVersion(manual) {
  if (!APP_VER || verApplying) return;
  if (!manual && (verNew || Date.now() - verSeen < 30000)) return;
  verSeen = Date.now();
  try {
    const res = await fetch('index.html?vcheck=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return;
    const html = await res.text(), m = html.match(/app\.js\?v=([^"'&]+)/);
    if (!m || m[1] === APP_VER) return;
    verNew = m[1];
    if (manual) {
      toast('Найдена новая версия · обновляю…');
      await applyAppUpdate(verNew);
      return;
    }
    if (document.getElementById('ver-upd-btn')) return;
    const el = document.createElement('button');
    el.id = 'ver-upd-btn';
    el.type = 'button';
    el.textContent = 'Новая версия журнала · Обновить';
    el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(10px + env(safe-area-inset-top,0px));z-index:70;background:var(--ink);color:var(--on-ink);border:0;border-radius:999px;padding:11px 18px;font:inherit;font-size:14px;font-weight:600;white-space:nowrap;box-shadow:var(--shadow);max-width:calc(100% - 32px)';
    el.addEventListener('click', () => {
      el.textContent = 'Обновляю…'; el.disabled = true;
      applyAppUpdate(verNew);
    });
    document.body.appendChild(el);
  } catch (e) {}
}
setTimeout(() => checkVersion(false), 1200);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(false); });
setInterval(() => {
  const t = today();
  if (t !== S.lastToday) {
    const md = $('#m-date');
    if (md.value === S.lastToday) md.value = t;
    if (S.planDate === S.lastToday) S.planDate = t;
    S.lastToday = t;
    render();
  }
}, 60000);
// Жёсткая фиксация масштаба на iOS Safari/PWA (блокируем pinch-zoom и случайный горизонтальный сдвиг)
['gesturestart', 'gesturechange', 'gestureend'].forEach(ev =>
  document.addEventListener(ev, e => e.preventDefault(), { passive: false })
);
document.addEventListener('touchmove', e => {
  if (e.touches && e.touches.length > 1) e.preventDefault();
}, { passive: false });
window.addEventListener('scroll', () => {
  if (window.scrollX) window.scrollTo(0, window.scrollY);
}, { passive: true });
boot();
})();
