/* 시민판 「질문에 답하는 지도」
   결정 #218(2026-12-18, 1안): 한 칸씩, 틀리지 않게. 지금은 1단계 '가까운 도서관 — 오늘 ○시까지' 목록 하나만 낸다.
   - 시간은 정기 휴관·운영시간·공휴일(규정)로만 계산한다. 임시 휴관은 사람이 확인한 표(closures.json)에 있는 것만 칠한다.
   - 휴관·휴실 공지는 제목 그대로 원문으로 잇기만 한다(날짜를 뽑아 칠하지 않음).
   - 프로그램(3단계)은 직원 시범·허락 뒤에 STEPS 에 더해 켠다(코드는 남겨 둠).
   - 책 찾기(2026-12-19 사용자 결정으로 시험판 앞당김): 이용자 브라우저가 통합 검색(alpasq.bcl.go.kr)의 검색 창구에
     바로 물어 지금 이 순간의 소장·대출 상태를 도서관별로 보여 주고 지도 이름표에 표시한다. 서버·저장 없음.
     누리집 내부 창구라 바뀌면 조용히 '누리집에서 보기' 연결로 물러난다. 빌리는 방법(직접·상호대차)은 이용자가 고른다.
   3D 자료 없이 ask.json(약 80KB)만 읽어 먼저 답한다. 내 위치는 단추를 누를 때만 묻고 저장하지 않는다.
   쓰는 법: <div data-ask-buttons></div> 를 두고 ask.js 를 읽으면 단추가 채워진다.
            window.AskUI.onLib = id => { ...지도에서 그 도서관 보여 주기... }  */
(function () {
  'use strict';
  const BASE = (document.currentScript && document.currentScript.src || location.href).replace(/[^/]*$/, '');
  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const DAY = '일월화수목금토';
  const STEPS = ['open', 'book', 'near'];
  let geoSeq = 0, geoNote = '', querySeq = 0, draft = '';
  let BK = { q: '', busy: false, err: '', groups: null, sel: 0, at: 0, total: 0 };
  let D = null, loading = null, here = null, hereName = '', sheet = null, lastFocus = null, view = 'open';

  // ---------- 모양 ----------
  const css = `
.askBtns{display:grid;gap:8px;margin:0 0 12px}
.askBtns button{display:flex;align-items:center;gap:12px;width:100%;min-height:56px;padding:10px 16px;border:0;border-radius:16px;background:#fff;color:#0f1d26;font:inherit;font-size:17px;font-weight:700;text-align:left;cursor:pointer;box-shadow:0 1px 3px rgba(15,29,38,.14)}
.askBtns button:hover{background:#eef4f7}.askBtns button span{font-size:13px;font-weight:400;color:#4a5f6a;display:block}
.askBtns i{font-style:normal;font-size:22px;width:28px;text-align:center;flex:none}
.askBtns.tiles{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.askBtns.tiles button{flex-direction:column;justify-content:center;gap:2px;min-height:70px;padding:8px 4px;font-size:14px;line-height:1.25;text-align:center;border-radius:14px;word-break:keep-all}.askBtns.tiles button span{display:none}
.askBtns.mini{display:flex;gap:6px;margin:0;flex-wrap:wrap}.askBtns.mini button{width:auto;min-height:40px;padding:0 11px;font-size:13.5px;border-radius:20px;gap:6px}.askBtns.mini button span{display:none}.askBtns.mini i{font-size:16px;width:auto}
#askSheet .ak-near{padding:12px 14px;margin:8px 0 12px;background:#ebf7f2;border:1px solid #a5d4c5;border-radius:16px;overflow-wrap:anywhere}
#askSheet .ak-near strong{display:block;color:#115b4b;font-size:1.1em}
#askSheet .ak-near .ak-go{position:static;display:block;margin-top:8px}
#askSheet .ak-near small{color:#215749;font-weight:700}
.askBtns.mini button[data-ask=near]{min-width:42px;justify-content:center}
@media(max-width:600px){
 .askBtns:not(.mini){grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
 .askBtns:not(.mini) button{flex-direction:column;justify-content:center;gap:2px;padding:6px 1px;font-size:14px;text-align:center;word-break:keep-all}
 .askBtns:not(.mini) button span,.askBtns.mini button[data-ask=near] div{display:none}
 #askDock.askBtns.mini button{padding:0 5px!important;gap:3px;white-space:nowrap}
}
@media(max-width:359px){#askDock button:not([data-ask=near]) i{display:none}}
#askSheet{position:fixed;z-index:40;top:0;right:0;bottom:0;width:min(440px,100vw);background:#fff;color:#0f1d26;box-shadow:-8px 0 30px rgba(0,0,0,.22);display:flex;flex-direction:column;font:16px/1.5 "IBM Plex Sans KR",-apple-system,"Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif;transform:translateX(105%);transition:transform .25s ease;visibility:hidden}
#askSheet.on{transform:none;visibility:visible}
#askSheet.big{font-size:20px}#askSheet.big .ak-sm{font-size:17px}
@media(max-width:600px){#askSheet{top:auto;left:0;width:auto;height:88dvh;border-radius:20px 20px 0 0;transform:translateY(105%)}}
#askSheet .ak-hd{display:flex;align-items:center;gap:8px;padding:14px 14px 10px 18px;border-bottom:1px solid #e3eaee}
#askSheet h2{flex:1;margin:0;font-size:1.15em;line-height:1.25}
#askSheet .ak-x,#askSheet .ak-big{border:0;background:#eef2f4;color:#0f1d26;border-radius:20px;min-height:40px;min-width:40px;padding:0 12px;font:inherit;font-size:15px;cursor:pointer}
#askSheet .ak-big[aria-pressed=true]{background:#0f1d26;color:#fff}
#askSheet .ak-tabs{display:flex;gap:4px;padding:8px 14px 0}#askSheet .ak-tabs[hidden]{display:none}
#askSheet .ak-tabs button{flex:1;border:0;background:#eef2f4;color:#3a4d58;border-radius:12px;min-height:44px;font:inherit;font-size:15px;white-space:nowrap;font-weight:600;cursor:pointer;padding:0 6px}
#askSheet .ak-tabs button[aria-selected=true]{background:#0f1d26;color:#fff}
#askSheet .ak-bd{flex:1;overflow-y:auto;padding:12px 16px max(20px,env(safe-area-inset-bottom));-webkit-overflow-scrolling:touch}
#askSheet .ak-where{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 10px}
#askSheet .ak-where button,#askSheet select,#askSheet input{font:inherit;font-size:.95em;min-height:44px;border-radius:12px;border:1px solid #cdd9df;background:#fff;color:#0f1d26;padding:0 12px}
/* 아이폰 사파리는 16px 보다 작은 입력칸·고르기 칸을 누르면 화면을 저절로 확대하고 그대로 둔다 → 닫은 뒤 지도가 먹통처럼 보임(2026-12-19) */
#askSheet select,#askSheet input{font-size:max(16px,.95em)}
#askSheet .ak-where button{background:#0f1d26;color:#fff;border:0;font-weight:600;cursor:pointer}
#askSheet .ak-here{font-size:.85em;color:#4a5f6a;width:100%}
#askSheet .ak-list{font-size:inherit;list-style:none;margin:0;padding:0;display:grid;gap:8px}
#askSheet .ak-it{border:1px solid #e3eaee;border-radius:14px;padding:10px 12px}
#askSheet .ak-it b{font-size:1.02em}
#askSheet .ak-st{display:inline-block;font-size:.8em;font-weight:700;border-radius:10px;padding:1px 8px;margin-right:6px}
#askSheet .ak-st.o{background:#dff3e7;color:#0d5a2e}#askSheet .ak-st.c{background:#eceff1;color:#3c4a53}#askSheet .ak-st.w{background:#fff1cc;color:#5b4300}
#askSheet .ak-sm{display:block;font-size:.85em;color:#4a5f6a;margin-top:2px}
#askSheet .ak-warn{display:block;font-size:.85em;color:#7a3d00;background:#fff4e0;border-radius:8px;padding:3px 8px;margin-top:5px}
#askSheet .ak-go{margin-top:6px;border:0;background:#eef2f4;color:#0f1d26;border-radius:10px;min-height:38px;padding:0 12px;font:inherit;font-size:.85em;font-weight:600;cursor:pointer}
#askSheet .ak-it a{color:#0f3d8a;font-weight:600}
#askSheet details{margin-top:12px}#askSheet summary{cursor:pointer;font-weight:600;min-height:40px;display:flex;align-items:center}#askSheet summary::before{content:"▸";margin-right:6px}#askSheet details[open]>summary::before{content:"▾"}
#askSheet .ak-foot{font-size:.78em;color:#5b6b75;margin-top:14px;line-height:1.55}
#askSheet .ak-foot a{color:#5b6b75}
#askSheet form{display:flex;gap:6px}#askSheet form input{flex:1}#askSheet form button{border:0;background:#0f1d26;color:#fff;border-radius:12px;min-height:44px;padding:0 16px;font:inherit;font-weight:700;cursor:pointer}
#askSheet .ak-h3{font-size:.95em;margin:16px 0 6px}
#askSheet .ak-day{font-size:.85em;font-weight:700;color:#2b4a5c;margin:12px 0 4px}
#askSheet .ak-chips{max-height:22vh;overflow:auto;display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}#askSheet .ak-chips button{border:1px solid #cdd9df;background:#fff;color:#0f1d26;border-radius:12px;min-height:40px;padding:4px 10px;font:inherit;font-size:.85em;text-align:left;cursor:pointer;max-width:100%}#askSheet .ak-chips button[aria-pressed=true]{background:#0f1d26;color:#fff;border-color:#0f1d26}
#askSheet .ak-bk{display:flex;gap:10px;align-items:flex-start;margin:10px 0}#askSheet .ak-bk img{width:54px;border-radius:4px;box-shadow:0 1px 3px rgba(0,0,0,.25);flex:none}
#askSheet .ak-map{width:100%;margin:6px 0 10px;border:0;background:#0f1d26;color:#fff;border-radius:12px;min-height:46px;font:inherit;font-weight:700;cursor:pointer}
#askSheet :focus-visible{outline:3px solid #ff2e7e;outline-offset:2px}
#askSheet #akBody:focus{outline:none}
#askScrim{position:fixed;inset:0;z-index:39;background:rgba(15,29,38,.28);display:none}#askScrim.on{display:block}
@media(prefers-reduced-motion:reduce){#askSheet{transition:none}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ---------- 시각(서울) ----------
  function kst(d) { const n = new Date((d || Date.now()) + 9 * 3600e3); return { ymd: n.toISOString().slice(0, 10), dow: n.getUTCDay(), h: n.getUTCHours() + n.getUTCMinutes() / 60 }; }
  const addDays = (ymd, k) => new Date(Date.parse(ymd + 'T00:00:00Z') + k * 864e5).toISOString().slice(0, 10);
  const dowOf = ymd => new Date(ymd + 'T00:00:00Z').getUTCDay();
  const hhmm = h => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
  const md = ymd => `${+ymd.slice(5, 7)}/${+ymd.slice(8, 10)}`;
  const fmtDay = ymd => `${md(ymd)}(${DAY[dowOf(ymd)]})`;

  // 그날 그 도서관: {st:'o'|'c'|'u', why, rng:[열,닫]}
  function dayInfo(l, ymd) {
    const cl = (l.closures || []).find(c => c.from <= ymd && ymd <= c.to);
    if (cl) return { st: 'c', why: `${cl.kind || '휴관'}${cl.reason ? '(' + cl.reason + ')' : ''}` };
    const dow = dowOf(ymd), hol = D.holidays[ymd];
    if (hol && dow !== 0 && /공휴일/.test(l.closed || '')) return { st: 'c', why: `공휴일 휴관(${hol})` };
    const S = l.sched;
    if (S) {
      if (S.off.includes(dow)) return { st: 'c', why: `정기 휴관(매주 ${DAY[dow]}요일)` };
      return { st: 'o', rng: (dow === 0 || dow === 6) ? S.we : S.wd };
    }
    if (l.open) {
      const m = /매주\s*([일월화수목금토](?:[,·\s]*[일월화수목금토])*)/.exec(l.closed || '');
      if (m && m[1].includes(DAY[dow])) return { st: 'c', why: `정기 휴관(매주 ${DAY[dow]}요일)` };
      return { st: 'o', rng: l.open, rough: true };
    }
    return { st: 'u' };
  }
  function nowInfo(l) {
    const t = kst(), d = dayInfo(l, t.ymd);
    if (d.st === 'o') {
      if (t.h < d.rng[0]) return { st: 'c', txt: `${hhmm(d.rng[0])}에 열어요`, rough: d.rough };
      if (t.h >= d.rng[1]) return { st: 'c', txt: `오늘은 ${hhmm(d.rng[1])}에 닫았어요`, rough: d.rough };
      return { st: 'o', txt: `지금 열림 · 오늘 ${hhmm(d.rng[1])}까지`, rough: d.rough };
    }
    if (d.st === 'c') return { st: 'c', txt: `오늘 쉼 · ${d.why}` };
    return { st: 'u', txt: '운영시간 자료 없음' };
  }
  // 앞으로 2주 안 임시 휴관·공휴일 알림
  function soon(l) {
    const t = kst(), out = [];
    (l.closures || []).forEach(c => { if (c.to >= t.ymd && c.from <= addDays(t.ymd, 21)) out.push(`${c.from === c.to ? fmtDay(c.from) : fmtDay(c.from) + '~' + fmtDay(c.to)} ${c.kind || '휴관'}${c.reason ? '(' + c.reason + ')' : ''}`); });
    if (/공휴일/.test(l.closed || '')) for (let k = 1; k <= 14; k++) { const y = addDays(t.ymd, k); if (D.holidays[y] && dowOf(y) !== 0 && !(l.closures || []).some(c => c.from <= y && y <= c.to)) out.push(`${fmtDay(y)} ${D.holidays[y]} 휴관`); }
    return out;
  }

  const nm = l => String(l.name || '').replace(/^부천시립/, '');
  // ---------- 거리 ----------
  function km(a, b) { const R = 6371, r = Math.PI / 180, dl = (b.lat - a.lat) * r, dg = (b.lng - a.lng) * r, x = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dg / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
  const kmTxt = k => k < 1 ? `${Math.round(k * 100) * 10} m` : `${k.toFixed(1)} km`;

  // ---------- 자료 ----------
  function load() {
    if (D) return Promise.resolve(D);
    if (!loading) loading = fetch(BASE + 'ask.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => (D = j)).catch(e => { loading = null; throw e; });
    return loading;
  }

  // ---------- 화면 ----------
  function ensureSheet() {
    if (sheet) return sheet;
    const sc = document.createElement('div'); sc.id = 'askScrim'; document.body.appendChild(sc); sc.onclick = close;
    sheet = document.createElement('section');
    sheet.id = 'askSheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-labelledby', 'akT');
    sheet.innerHTML = `<div class="ak-hd"><h2 id="akT">무엇을 찾으세요?</h2><button type="button" class="ak-big" aria-pressed="false" title="글씨 크게">가+</button><button type="button" class="ak-x" aria-label="닫기">✕</button></div>
<div class="ak-tabs" role="tablist"${STEPS.length < 2 ? ' hidden' : ''}>${STEPS.map(v => `<button type="button" role="tab" data-v="${v}">${{ open: '오늘 운영시간', prog: '이번 주 프로그램', book: '책 찾기', near: '📍 내 주변' }[v]}</button>`).join('')}</div>
<div class="ak-bd" id="akBody" role="tabpanel" tabindex="-1"></div>`;
    document.body.appendChild(sheet);
    sheet.querySelector('.ak-x').onclick = close;
    const big = sheet.querySelector('.ak-big');
    const setBig = on => { sheet.classList.toggle('big', on); big.setAttribute('aria-pressed', on); try { localStorage.setItem('askBig', on ? '1' : ''); } catch (e) { } };
    try { setBig(!!localStorage.getItem('askBig')); } catch (e) { }
    big.onclick = () => setBig(!sheet.classList.contains('big'));
    sheet.querySelector('.ak-tabs').onclick = e => { const b = e.target.closest('button'); if (b) { show(b.dataset.v); if (b.dataset.v === 'near') locate(); } };
    sheet.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      if (e.key === 'Tab') { const f = [...sheet.querySelectorAll('button,select,input,a[href],[tabindex="0"]')].filter(x => x.offsetParent !== null); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    });
    sheet.addEventListener('click', e => {
      const g = e.target.closest('[data-lib]'); if (g) { close(); const f = window.AskUI.onLib || window.__askGo; if (f) f(g.dataset.lib); else window.__askPending = g.dataset.lib; return; }
      const w = e.target.closest('[data-where]'); if (w) locate();
    });
    sheet.addEventListener('change', e => { if (e.target.id === 'akDong') { const d = D.dongs.find(x => x.n === e.target.value); if (d) { ++geoSeq; geoNote = ''; here = { lat: d.lat, lng: d.lng }; hereName = d.n; render(); } } });
    // 화면 위 3D 조작이 이 창 안의 끌기·휠을 먹지 않게
    ['pointerdown', 'wheel', 'touchstart', 'touchmove'].forEach(k => sheet.addEventListener(k, e => e.stopPropagation(), { passive: true }));
    return sheet;
  }
  function open(v) {
    ensureSheet(); lastFocus = document.activeElement;
    sheet.classList.add('on'); document.getElementById('askScrim').classList.add('on');
    show(STEPS.includes(v) ? v : STEPS.includes(view) ? view : STEPS[0]);
    setTimeout(() => (STEPS.length > 1 ? sheet.querySelector('.ak-tabs [aria-selected=true]') : sheet.querySelector('.ak-x'))?.focus(), 60);
  }
  // 휴대폰에서 화면이 확대된 채(입력칸 자동 확대·두 손가락 확대) 남아 있으면 지도 조작이 막힌 것처럼 보인다 → 닫을 때 원래 배율로
  function unzoom() {
    const vv = window.visualViewport; if (!vv || vv.scale <= 1.01) return;
    const m = document.querySelector('meta[name=viewport]'); if (!m) return;
    const c = m.getAttribute('content'); m.setAttribute('content', c + ',maximum-scale=1');
    setTimeout(() => m.setAttribute('content', c), 300);
  }
  function close() {
    if (!sheet) return; sheet.classList.remove('on'); document.getElementById('askScrim').classList.remove('on');
    if (document.activeElement && sheet.contains(document.activeElement)) document.activeElement.blur();
    unzoom();
    // 휴대폰은 닫은 뒤 단추로 초점을 돌리지 않는다(지도 위 단추에 초점이 남아 화면이 그쪽으로 밀리는 것 막기)
    if (!matchMedia('(pointer:coarse)').matches && lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus();
  }
  function show(v) {
    view = v; sheet.querySelector('#akBody').scrollTop = 0;
    sheet.querySelectorAll('.ak-tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.v === v));
    sheet.querySelector('#akT').textContent = { open: '가까운 도서관, 오늘 몇 시까지?', prog: '이번 주 우리 동네 프로그램', book: '이 책 어디 있어?', near: '내 주변 도서관' }[v];
    const bd = sheet.querySelector('#akBody');
    if (!D) { bd.innerHTML = '<p>도서관 자료를 받는 중…</p>'; load().then(render).catch(() => { bd.innerHTML = '<p>자료를 받지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.</p>'; }); return; }
    render();
  }
  function whereBar() {
    const opts = D.dongs.map(d => `<option${d.n === hereName ? ' selected' : ''}>${esc(d.n)}</option>`).join('');
    return `<div class="ak-where"><button type="button" data-where>📍 내 위치로 찾기</button><select id="akDong" aria-label="동 고르기"><option value="">동 고르기</option>${opts}</select>
<span class="ak-here" role="status">${geoNote ? esc(geoNote) : here ? `<b>${esc(hereName)}</b> 기준 · 직선거리순` : '위치를 저장하지 않아요. 동을 선택해도 됩니다.'}</span></div>`;
  }
  const located = l => l && Number.isFinite(l.lat) && Number.isFinite(l.lng);
  function locate() {
    const seq = ++geoSeq;
    here = null; hereName = '';
    const refresh = () => { if (D && sheet) render(); };
    const fail = () => {
      if (seq !== geoSeq) return;
      geoNote = '위치를 확인할 수 없어요. 동을 골라 주세요.'; refresh();
    };
    geoNote = '현재 위치를 확인하고 있어요…'; refresh();
    if (!navigator.geolocation) return fail();
    navigator.geolocation.getCurrentPosition(p => {
      if (seq !== geoSeq) return;
      here = { lat: p.coords.latitude, lng: p.coords.longitude };
      hereName = '내 위치'; geoNote = ''; refresh();
    }, fail, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  }
  const sorted = list => here ? list.map(l => [l, located(l) ? km(here, l) : null]).sort((a,b) => (a[1] ?? Infinity) - (b[1] ?? Infinity)) : list.map(l => [l, null]);
  function nearest(l, d, r, label) {
    const n = nowInfo(l);
    return `<section class="ak-near" aria-live="polite"><small>${label}</small>
      <strong>${esc(nm(l))} · ${kmTxt(d)}</strong>
      ${r ? `<b>대출 가능 ${r.ok}권</b> ${esc([...r.shelf].join(' · '))}` : ''}
      <span class="ak-sm">${n.st === 'c' ? '지금 닫힘 · ' : ''}${esc(n.txt)}${n.rough ? ' (참고용)' : ''}</span>
      <span class="ak-sm">${esc(l.address || '')}</span>${noticeLinks(l)}
      <button type="button" class="ak-go" data-lib="${esc(l.id)}">지도에서 보기</button></section>`;
  }
  function rNear() {
    let h = whereBar();
    if (!here) return h + '<p>부천 도서관 중 가장 가까운 곳과 운영시간을 확인하세요.</p>';
    const list = sorted(D.libs.filter(located));
    if (!list.length) return h + '<p>위치를 확인할 수 있는 도서관이 없어요.</p>';
    const [l,d] = list[0];
    h += nearest(l,d,null,'가장 가까운 도서관');
    const open = list.find(([a]) => nowInfo(a).st === 'o');
    if (open && open[0] !== l) h += nearest(...open,null,'운영시간 기준 · 문 연 곳 중 가장 가까운 곳');
    return h + '<h3 class="ak-h3">가까운 도서관 더 보기</h3><ul class="ak-list">' +
      list.slice(1).filter(([a]) => a !== open?.[0]).slice(0,5).map(([a,k]) => libItem(a,k)).join('') + '</ul>' + foot();
  }
  const foot = () => `<p class="ak-foot"><a href="${BASE}list/">지도 없이 목록으로만 보기</a></p><p class="ak-foot">운영시간은 누리집 ${esc(D.asof.hours || '')} 기준이고, 정기 휴관(매주 쉬는 날)과 법정 공휴일만 계산했어요. 임시 휴관은 사람이 공지 원문을 확인한 것만 표시해요(${esc(D.asof.closures || '')} 확인). 공지는 제목만 이어 드리니 날짜는 원문에서 확인해 주세요. 가기 전에 <a href="https://www.bcl.go.kr" target="_blank" rel="noopener">부천시립도서관 누리집</a>에서 한 번 더 확인해 주세요. 틀린 곳이 보이면 누리집 문의로 알려 주세요.<br>내 위치는 이 화면에서 거리 계산에만 쓰고 어디에도 보내거나 저장하지 않아요.</p>`;

  // 내용을 다시 그려도 창 안의 초점을 잃지 않게: 그리기 전 자리를 기억했다가 같은 것(없으면 본문)에 돌려준다
  function keepFocus(bd) {
    const el = document.activeElement; if (!el || el === bd || !bd.contains(el)) return () => { };
    const q = el.id ? '#' + el.id : el.name ? `[name="${el.name}"]` : el.type === 'submit' ? '[type=submit]' : null;
    const at = ['data-bkg', 'data-lib', 'data-where', 'href'].find(k => el.hasAttribute(k)), v = at && el.getAttribute(at);
    const s = el.name === 'q' ? [el.selectionStart, el.selectionEnd] : null;
    return () => {
      const n = q ? bd.querySelector(q) : at ? [...bd.querySelectorAll(`[${at}]`)].find(x => x.getAttribute(at) === v) : null;
      (n || bd).focus({ preventScroll: true }); if (n && s) n.setSelectionRange(...s);
    };
  }
  function render() {
    const bd = sheet.querySelector('#akBody'), refocus = keepFocus(bd);
    if (view === 'near') bd.innerHTML = rNear(); else if (view === 'open') bd.innerHTML = rOpen(); else if (view === 'prog') bd.innerHTML = rProg(); else bd.innerHTML = rBook();
    const f = bd.querySelector('form'); if (f) f.q.oninput = () => { draft = f.q.value; }; if (f) f.onsubmit = e => { e.preventDefault(); const q = f.q.value.trim(); if (!q) { f.q.focus(); return; } bd.focus({ preventScroll: true }); bookSearch(q); }; // 찾기 뒤 초점은 결과 본문으로(휴대폰 자판이 결과를 가리지 않게)
    bd.querySelectorAll('[data-bkg]').forEach(b => b.onclick = () => { BK.sel = +b.dataset.bkg; markMap(); render(); });
    const all = bd.querySelector('[data-bkmap]'); if (all) all.onclick = () => { close(); const f = window.__askBookFit; if (f) f(); };
    refocus();
  }
  // 그 관의 최근 휴관·휴실 공지: 제목 그대로 원문 연결 + 처음 본 날
  const nLink = n => `<a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.title)}</a> <span class="ak-sm" style="display:inline">(${esc(md(n.seen))} 올라옴)</span>`;
  function noticeLinks(l) {
    const ns = l.notices || []; if (!ns.length) return '';
    return `<span class="ak-warn">📢 휴관·휴실 공지 ${ns.length}건 — 가기 전에 확인<br>${ns.map(nLink).join('<br>')}</span>`;
  }
  function libItem(l, d, i) {
    const n = nowInfo(l), s = soon(l), cls = n.st === 'o' ? 'o' : n.st === 'c' ? 'c' : 'w';
    return `<li class="ak-it"><b>${esc(nm(l))}</b> ${d != null ? `<span class="ak-sm" style="display:inline">${kmTxt(d)}</span>` : ''}
<span class="ak-sm"><span class="ak-st ${cls}">${n.st === 'o' ? '● 열림' : n.st === 'c' ? '○ 닫힘' : '? 모름'}</span>${esc(n.txt)}${n.rough ? ' (표준데이터 시간)' : ''}</span>
${s.length ? `<span class="ak-warn">⚠ ${esc(s.join(' · '))}</span>` : ''}
${noticeLinks(l)}
<span class="ak-sm">${esc(l.address || '')}</span>
<button type="button" class="ak-go" data-lib="${esc(l.id)}">지도에서 보기</button></li>`;
  }
  function rOpen() {
    const known = D.libs.filter(l => l.sched || l.open), unk = D.libs.filter(l => !l.sched && !l.open);
    const all = sorted(known), on = all.filter(([l]) => nowInfo(l).st === 'o'), off = all.filter(([l]) => nowInfo(l).st !== 'o');
    const t = kst(), gen = (D.notices || []).filter(n => !n.lib);
    return whereBar() +
      `<p class="ak-sm" style="margin:0 0 8px">지금 ${fmtDay(t.ymd)} ${hhmm(t.h)} · 문 연 곳 <b>${on.length}</b> / 운영시간을 아는 ${known.length}곳 <span style="white-space:nowrap">(정기 휴관·운영시간 기준)</span></p>` +
      ((D.notices || []).length ? `<details><summary>최근 휴관·휴실 공지 ${D.notices.length}건 (${esc(D.asof.notices || '')} 확인)</summary><ul class="ak-list">${D.notices.map(n => { const l = D.libs.find(x => x.id === n.lib); return `<li class="ak-it">${l ? `<b>${esc(nm(l))}</b><br>` : ''}${nLink(n)}</li>`; }).join('')}</ul>${gen.length ? '<p class="ak-sm">도서관 이름이 제목에 없는 공지는 원문에서 어느 곳인지 확인해 주세요.</p>' : ''}</details>` : '') +
      (on.length ? `<ul class="ak-list">${on.slice(0, here ? 8 : 40).map(([l, d], i) => libItem(l, d, i)).join('')}</ul>` : '<p>지금은 문 연 도서관이 없어요.</p>') +
      (here && on.length > 8 ? `<details><summary>문 연 곳 ${on.length - 8}곳 더</summary><ul class="ak-list">${on.slice(8).map(([l, d]) => libItem(l, d)).join('')}</ul></details>` : '') +
      (off.length ? `<details><summary>지금 닫힌 곳 ${off.length}곳</summary><ul class="ak-list">${off.map(([l, d]) => libItem(l, d)).join('')}</ul></details>` : '') +
      (unk.length ? `<details><summary>운영시간 자료가 없는 작은도서관 ${unk.length}곳</summary><p class="ak-sm">가기 전에 전화나 누리집으로 확인해 주세요.</p><ul class="ak-list">${sorted(unk).map(([l, d]) => `<li class="ak-it"><b>${esc(nm(l))}</b> ${d != null ? `<span class="ak-sm" style="display:inline">${kmTxt(d)}</span>` : ''}<span class="ak-sm">${esc(l.address || '')}</span>${noticeLinks(l)}<button type="button" class="ak-go" data-lib="${esc(l.id)}">지도에서 보기</button></li>`).join('')}</ul></details>` : '') +
      foot();
  }
  function rProg() {
    const t = kst(), end = addDays(t.ymd, 6), byId = Object.fromEntries(D.libs.map(l => [l.id, l]));
    const live = D.programs.filter(p => byId[p.lib] && !/종료/.test(p.status || '') && (p.end || p.start || '') >= t.ymd);
    const canApply = p => /신청/.test(p.status || '') && !/마감/.test(p.status || '') && !(p.apply_end && p.apply_end < t.ymd);
    const wk = live.filter(p => (p.start || '') >= t.ymd && (p.start || '') <= end);
    const ap = live.filter(p => canApply(p) && !wk.includes(p));
    const dist = p => here ? km(here, byId[p.lib]) : 0;
    const srt = a => a.sort((x, y) => (here ? dist(x) - dist(y) : 0) || (x.start || '').localeCompare(y.start || ''));
    const stTxt = p => {
      if (p.apply_start && p.apply_start > t.ymd) return ['w', `${fmtDay(p.apply_start)}부터 신청`];
      if (canApply(p)) return ['o', p.apply_end ? `신청 ${fmtDay(p.apply_end)}까지` : (p.status || '신청중')];
      if (p.apply_end && p.apply_end < t.ymd) return ['c', `신청 ${fmtDay(p.apply_end)} 마감`];
      return ['c', /교육중/.test(p.status || '') ? '진행 중(신청 끝)' : (p.status || '')];
    };
    const item = p => { const l = byId[p.lib], d = here ? km(here, l) : null, [c, sx] = stTxt(p);
      return `<li class="ak-it"><a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a>
<span class="ak-sm">${esc(nm(l))}${d != null ? ' · ' + kmTxt(d) : ''}</span>
<span class="ak-sm">${esc(p.start === p.end ? fmtDay(p.start) : fmtDay(p.start) + '~' + fmtDay(p.end))} ${esc(p.time || '')}</span>
<span class="ak-sm">${esc(p.target || '')}${sx ? ` <span class="ak-st ${c}">${esc(sx)}</span>` : ''}</span>
<button type="button" class="ak-go" data-lib="${esc(l.id)}">도서관 지도에서 보기</button></li>`; };
    const block = (arr, n) => { const a = srt(arr.slice()), top = here ? a.slice(0, n) : a; return `<ul class="ak-list">${top.map(item).join('')}</ul>` + (a.length > top.length ? `<details><summary>${a.length - top.length}건 더</summary><ul class="ak-list">${a.slice(top.length).map(item).join('')}</ul></details>` : ''); };
    let h = whereBar();
    h += `<h3 class="ak-h3" style="margin-top:4px">${fmtDay(t.ymd)}~${fmtDay(end)} 시작하는 강좌·행사 ${wk.length}건</h3>`;
    h += wk.length ? block(wk, 10) : '<p class="ak-sm">이번 주에 새로 시작하는 것은 목록에 없어요.</p>';
    if (ap.length) h += `<h3 class="ak-h3">지금 신청 받는 것 ${ap.length}건${here ? ' (가까운 순)' : ''}</h3>` + block(ap, 10);
    h += `<p class="ak-foot">시립도서관 누리집 강좌 목록 ${esc(D.asof.programs || '')} 기준이에요. 신청 상태는 바뀔 수 있으니 제목을 눌러 누리집에서 확인하고 신청해 주세요. 작은도서관 자체 행사는 아직 들어 있지 않아요.</p>`;
    return h;
  }
  // ---------- 책 찾기(실시간) ----------
  // 통합 검색 도서관 이름(관리 코드) → 지도 자료 이름. 이름이 크게 다른 곳만 따로 적는다.
  const BK_ALIAS = { '중앙공원숲속작은': '숲속작은', '신나는가족작은': '약대신나는가족', '시온고등학교열린작은': '시온열린작은', '상동어울마당작은': '상동어울마당작은', '행복한작은': '행복한작은' };
  const nk = t => String(t || '').replace(/^부천시립|^부천시/, '').replace(/\s+/g, '').replace(/도서관$/, '').replace(/작은$/, '작은');
  function libOf(name) {
    if (/^스마트도서관/.test(name)) return null;   // 역 안 무인 대출기: 지도 자리 없음
    const want = nk(name), a = BK_ALIAS[want] || want;
    const exact = D.libs.find(l => nk(l.name) === a);
    if (exact) return exact;
    const matches = D.libs.filter(l => nk(l.name).replace(/작은$/, '') === a.replace(/작은$/, ''));
    return matches.length === 1 ? matches[0] : null;
  }
  let LIBNAMES = null;   // 관리 코드 → 정식 이름(통합 검색이 알려 줌, 한 번만)
  async function libNames() {
    if (LIBNAMES) return LIBNAMES;
    try { const j = await (await fetch('https://alpasq.bcl.go.kr/api/common/libraryInfo?nationYn=N')).json(); LIBNAMES = Object.fromEntries((j.contents.libList || []).map(x => [x.manageCode, x.libName])); }
    catch (e) { LIBNAMES = {}; }
    return LIBNAMES;
  }
  const clean = t => String(t || '').replace(/<[^>]+>/g, '').trim();
  // 다른 권이나 판본의 재고를 잘못 추천하지 않도록 권 번호와 서지 식별자를 보존한다.
  const baseTitle = t => clean(t).replace(/\s+/g, ' ').trim();
  const baseAuthor = a => clean(a).replace(/[\[\]()]/g, ' ').split(/[,;]/)[0].replace(/\s+(지음|글|저|공저|지은이|옮김|그림|엮음|원작|제작|외)(\s.*)?$/, '').replace(/\s+/g, ' ').trim();
  const dueTxt = d => d ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : '';
  async function bookSearch(q) {
    const seq = ++querySeq; draft = q;
    BK = { q, busy: true, err: '', groups: null, sel: 0, at: 0, total: 0 }; render();
    try {
      const [res, names] = await Promise.all([
        fetch('https://alpasq.bcl.go.kr/api/search', { method: 'POST', body: new URLSearchParams({ searchKeyword: q, display: '200' }) }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }),
        libNames()]);
      if (seq !== querySeq) return;
      if (!res || !res.contents || res.result?.code !== 'Y') throw new Error(res?.result?.message || '응답 모양이 다름');
      const list = (res.contents.bookList || []).filter(b => !/^E[BE]$/.test(b.pubFormCode || ''));
      // 제목과 지은이뿐 아니라 ISBN·권차도 있으면 구분한다.
      const G = new Map();
      list.forEach(b => {
        const work = baseTitle(b.originalTitle || b.title).replace(/\s/g, '') + '|' + baseAuthor(b.originalAuthor || b.author).replace(/\s/g, '');
        const ident = clean(b.isbn || b.isbn13).replace(/[- ]/g, '');
        const volume = clean(b.volTitle || b.vol || b.volume);
        const key = [work,ident,volume,clean(b.originalPublisher || b.publisher)].join('|');
        const label = baseTitle(b.originalTitle || b.title);
        const title = volume && !label.endsWith(volume) ? label + ' · ' + volume : label;
        if (!G.has(key)) G.set(key, { title, ident, author: baseAuthor(b.originalAuthor || b.author), publisher: clean(b.originalPublisher || b.publisher), cover: b.coverYn === 'Y' ? b.coverUrl : '', items: [] });
        G.get(key).items.push(b);
      });
      const groups = [...G.values()].sort((a, b) => b.items.length - a.items.length);
      groups.forEach(g => {
        const byLib = new Map();
        g.items.forEach(b => {
          const full = names[b.manageCode] || b.libName, k = b.manageCode || b.libName;
          if (!byLib.has(k)) byLib.set(k, { name: full, short: b.libName, group: b.groupName, lib: libOf(full), ok: 0, out: 0, other: 0, due: '', why: new Set(), shelf: new Set() });
          const r = byLib.get(k);
          if (b.loanStatus === '대출가능') { r.ok++; if (b.shelfLocName) r.shelf.add(b.shelfLocName); }
          else if (b.returnPlanDate) { r.out++; const d = b.returnPlanDate.replace(/\./g, '-'); if (!r.due || d < r.due) r.due = d; }
          else { r.other++; if (b.workingStatus) r.why.add(b.workingStatus); }
        });
        g.libs = [...byLib.values()];
      });
      BK = { q, busy: false, err: '', groups, sel: 0, at: Date.now(), total: res.contents.totalCount || list.length };
    } catch (e) { if (seq !== querySeq) return; BK = { q, busy: false, err: String(e && e.message || e), groups: null, sel: 0, at: 0, total: 0 }; }
    markMap(); if (sheet && view === 'book') render();
  }
  // 지도 이름표에 표시: {도서관 id: {ok, out, due}}
  function markMap() {
    const f = window.__askBook; if (!f) return;
    const g = BK.groups && BK.groups[BK.sel]; if (!g) { f(null); return; }
    const h = {}; g.libs.forEach(r => { if (r.lib) h[r.lib.id] = { ok: r.ok, out: r.out, due: r.due }; }); f(h, g.title, { ok: g.libs.filter(r => r.ok).length, all: g.libs.length });
  }
  function rBook() {
    const t = kst();
    let h = `<form role="search"><input name="q" type="search" value="${esc(draft)}" placeholder="책 제목이나 지은이" aria-label="책 제목이나 지은이" enterkeyhint="search" autocomplete="off"><button type="submit">찾기</button></form>`;
    const offLink = BK.q ? `<a href="${esc(D.book + encodeURIComponent(BK.q))}" target="_blank" rel="noopener">누리집 검색에서 보기 ↗</a>` : '';
    if (!BK.groups?.length) h += whereBar();
    if (BK.busy) h += '<p>도서관마다 찾아보는 중…</p>';
    else if (BK.err) h += `<p class="ak-warn">지금은 바로 확인하지 못했어요. ${offLink || ''}</p>`;
    else if (BK.groups && !BK.groups.length) h += `<p>부천시립도서관 통합 검색에 「${esc(BK.q)}」 책이 없어요. 제목을 줄이거나 지은이로 찾아보세요.</p>`;
    else if (BK.groups) {
      const gs = BK.groups, g = gs[BK.sel], at = new Date(BK.at + 9 * 3600e3);
      if (gs.length > 1) h += `<p class="ak-sm" style="margin:10px 0 0">어느 책인가요? (${gs.length}종${BK.total > 200 ? ', 앞 200권 안에서' : ''})</p><div class="ak-chips">${gs.map((x, i) => `<button type="button" data-bkg="${i}" aria-pressed="${i === BK.sel}">${esc(x.title)}<span class="ak-sm" style="display:inline;color:inherit;opacity:.75"> · ${esc(x.author.slice(0, 14))} · ${esc(x.publisher)} ${esc(x.ident)} · ${x.items.length}권</span></button>`).join('')}</div>`;
      const ok = g.libs.filter(r => r.ok), out = g.libs.filter(r => !r.ok);
      const dist = r => here && located(r.lib) ? km(here, r.lib) : null;
      const srt = a => a.map(r => [r, dist(r)]).sort((x, y) => (x[1] ?? Infinity) - (y[1] ?? Infinity) || (y[0].group === '시립도서관') - (x[0].group === '시립도서관'));
      const item = ([r, d]) => `<li class="ak-it"><b>${esc(r.lib ? nm(r.lib) : r.name)}</b> ${d != null ? `<span class="ak-sm" style="display:inline">${kmTxt(d)}</span>` : ''}
<span class="ak-sm">${r.ok ? `<span class="ak-st o">● 대출 가능</span>${r.ok}권${r.shelf.size ? ' · ' + esc([...r.shelf].join(', ')) : ''}` : r.out ? `<span class="ak-st c">대출 중</span>${r.due ? `가장 빠른 반납 예정 ${esc(dueTxt(r.due))}` : ''}` : `<span class="ak-st w">지금 못 빌림</span>${esc([...r.why].join(', '))}`}${r.ok && r.out ? ` · 대출 중 ${r.out}권` : ''}</span>
${r.lib ? `<button type="button" class="ak-go" data-lib="${esc(r.lib.id)}">지도에서 보기</button>` : `<span class="ak-sm">${esc(r.group || '')} · 지도에 자리 없음</span>`}</li>`;
      h += `<div class="ak-bk">${g.cover ? `<img src="${esc(g.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<div><b>${esc(g.title)}</b><span class="ak-sm">${esc(g.author)} · ${esc(g.publisher)}</span>
<span class="ak-sm">${String(at.getUTCHours()).padStart(2, '0')}:${String(at.getUTCMinutes()).padStart(2, '0')} 지금 기준 · 빌릴 수 있는 곳 <b>${ok.length}</b> / 가진 곳 ${g.libs.length}</span></div></div>`;
      h += whereBar();
      if (here && ok.length) {
        const ranked = srt(ok).filter(([,d]) => d != null);
        if (ranked.length) {
          const [r,d] = ranked[0];
          h += nearest(r.lib,d,r,'검색 결과 중 가장 가까운 대출 가능 도서관');
          const open = ranked.find(([a]) => nowInfo(a.lib).st === 'o');
          if (open && open[0] !== r) h += nearest(open[0].lib,open[1],open[0],'문 연 곳 중 가장 가까운 대출 가능 도서관');
        }
        if (ranked.length < ok.length) h += '<p class="ak-sm">위치가 없는 곳은 거리 비교에서 제외했어요.</p>';
      }
      if (window.__askBookFit && g.libs.some(r => r.lib)) h += `<button type="button" class="ak-map" data-bkmap>📍 지도에서 이 책 있는 도서관 보기</button>`;
      h += ok.length ? `<ul class="ak-list">${srt(ok).map(item).join('')}</ul>` : '<p>검색 결과에 대출 가능한 책이 없어요.</p>';
      if (out.length) h += `<details${ok.length ? '' : ' open'}><summary>대출 중이거나 못 빌리는 곳 ${out.length}곳</summary><ul class="ak-list">${srt(out).map(item).join('')}</ul></details>`;
      h += `<p class="ak-sm" style="margin-top:10px">${offLink}</p>`;
    } else h += `<p class="ak-sm" style="margin-top:8px">제목이나 지은이를 넣으면 부천시립도서관(시립·작은·스마트도서관)에 지금 있는지, 빌릴 수 있는지 도서관마다 보여 드리고 지도에도 표시해요.</p>`;
    h += `<h3 class="ak-h3">빌리는 방법은 골라서</h3>
<ul class="ak-list"><li class="ak-it"><b>직접 가서 빌리기</b><span class="ak-sm">"대출 가능"은 검색한 순간 기준이에요. 가는 사이 다른 분이 빌릴 수 있어요.</span></li>
<li class="ak-it"><b>상호대차</b><span class="ak-sm">다른 시립도서관 책을 내가 고른 도서관에서 받을 수 있어요. 누리집에 로그인해 신청합니다. 한 사람 5권까지이고, 받을 도서관에 같은 책이 있으면 신청할 수 없어요.</span></li>
<li class="ak-it"><b>모두 대출 중이면</b><span class="ak-sm">누리집에서 예약해 두면 반납될 때 알려 줘요.</span></li>
<li class="ak-it"><b>부천에 없는 책이면</b><span class="ak-sm">희망도서 신청이나 책바다(다른 지역 도서관에서 빌리기)를 안내데스크에 물어보세요.</span></li></ul>
<p class="ak-foot">소장·대출 상태는 <a href="https://alpasq.bcl.go.kr" target="_blank" rel="noopener">부천시립도서관 통합 검색</a>에 이 기기가 직접 물어 받은 것이에요(시험판). 검색어는 통합 검색으로만 가고 이 사이트는 저장하지 않아요. 회원 한도·연체 여부는 안내데스크에서 확인해 드려요.</p>`;
    return h;
  }

  // ---------- 단추 ----------
  const BTN = [['open', '🕘', '가까운 도서관, 오늘 몇 시까지?', '정기 휴관·운영시간 기준 · 휴관 공지 연결'], ['prog', '📅', '이번 주 우리 동네 프로그램', '강좌·행사, 가까운 도서관 순'], ['book', '📖', '이 책 어디 있어?', '대출 가능한 도서관을 거리순으로'], ['near', '📍', '내 주변', '현재 위치에서 가까운 도서관 찾기']].filter(b => STEPS.includes(b[0]));
  function fill(el) {
    const mini = el.classList.contains('mini') || matchMedia('(max-width:600px)').matches, tiles = el.classList.contains('tiles');
    el.classList.add('askBtns'); el.setAttribute('role', 'group'); el.setAttribute('aria-label', '자주 찾는 것');
    el.innerHTML = BTN.map(([k, i, t, s]) => `<button type="button" data-ask="${k}"${k === 'near' ? ' aria-label="내 주변 도서관 찾기" title="내 주변 도서관 찾기"' : ''}><i aria-hidden="true">${i}</i><div>${mini ? { open: '오늘 운영시간', prog: '이번 주 프로그램', book: '책 찾기', near: '내 주변' }[k] : tiles ? { open: '가까운 도서관 오늘 몇 시까지?', prog: '이번 주 프로그램', book: '이 책 어디 있어?', near: '내 주변' }[k] : t}<span>${s}</span></div></button>`).join('');
    ['pointerdown', 'touchstart', 'wheel'].forEach(k => el.addEventListener(k, e => e.stopPropagation(), { passive: true }));
  }
  // 첫 화면 단추는 HTML 에 이미 있으므로, 문서 전체에서 누름을 받아 화면이 다 뜨기 전에도 바로 답한다
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-ask]'); if (b) { e.preventDefault(); e.stopPropagation(); open(STEPS.includes(b.dataset.ask) ? b.dataset.ask : STEPS[0]); if (b.dataset.ask === 'near') locate(); } }, true);
  function init() {
    document.querySelectorAll('[data-ask-buttons]').forEach(fill);
    // 첫 화면이 뜬 뒤 쉬는 틈에 자료를 미리 받는다(작음)
    (window.requestIdleCallback || (f => setTimeout(f, 1500)))(() => load().catch(() => { }));
  }
  window.AskUI = { open, close, load, onLib: null, bookSearch, _t: { dayInfo, nowInfo, soon, kst, libOf: n => libOf(n) } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
