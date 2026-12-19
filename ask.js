/* 시민판 「질문에 답하는 지도」
   결정 #218(2026-12-18, 1안): 한 칸씩, 틀리지 않게. 지금은 1단계 '가까운 도서관 — 오늘 ○시까지' 목록 하나만 낸다.
   - 시간은 정기 휴관·운영시간·공휴일(규정)로만 계산한다. 임시 휴관은 사람이 확인한 표(closures.json)에 있는 것만 칠한다.
   - 휴관·휴실 공지는 제목 그대로 원문으로 잇기만 한다(날짜를 뽑아 칠하지 않음).
   - 프로그램(3단계)·책 찾기(4단계)는 직원 시범·허락 뒤에 STEPS 에 더해 켠다(코드는 남겨 둠).
   3D 자료 없이 ask.json(약 80KB)만 읽어 먼저 답한다. 내 위치는 단추를 누를 때만 묻고 저장하지 않는다.
   쓰는 법: <div data-ask-buttons></div> 를 두고 ask.js 를 읽으면 단추가 채워진다.
            window.AskUI.onLib = id => { ...지도에서 그 도서관 보여 주기... }  */
(function () {
  'use strict';
  const BASE = (document.currentScript && document.currentScript.src || location.href).replace(/[^/]*$/, '');
  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const DAY = '일월화수목금토';
  const STEPS = ['open'];
  let D = null, loading = null, here = null, hereName = '', sheet = null, lastFocus = null, view = 'open';

  // ---------- 모양 ----------
  const css = `
.askBtns{display:grid;gap:8px;margin:0 0 12px}
.askBtns button{display:flex;align-items:center;gap:12px;width:100%;min-height:56px;padding:10px 16px;border:0;border-radius:16px;background:#fff;color:#0f1d26;font:inherit;font-size:17px;font-weight:700;text-align:left;cursor:pointer;box-shadow:0 1px 3px rgba(15,29,38,.14)}
.askBtns button:hover{background:#eef4f7}.askBtns button span{font-size:13px;font-weight:400;color:#4a5f6a;display:block}
.askBtns i{font-style:normal;font-size:22px;width:28px;text-align:center;flex:none}
.askBtns.tiles{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.askBtns.tiles button{flex-direction:column;justify-content:center;gap:2px;min-height:70px;padding:8px 4px;font-size:14px;line-height:1.25;text-align:center;border-radius:14px;word-break:keep-all}.askBtns.tiles button span{display:none}
.askBtns.mini{display:flex;gap:6px;margin:0;flex-wrap:wrap}.askBtns.mini button{width:auto;min-height:40px;padding:0 11px;font-size:13.5px;border-radius:20px;gap:6px}.askBtns.mini button span{display:none}.askBtns.mini i{font-size:16px;width:auto}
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
#askSheet :focus-visible{outline:3px solid #ff2e7e;outline-offset:2px}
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
<div class="ak-tabs" role="tablist"${STEPS.length < 2 ? ' hidden' : ''}>${STEPS.map(v => `<button type="button" role="tab" data-v="${v}">${{ open: '오늘 운영시간', prog: '이번 주 프로그램', book: '책 찾기' }[v]}</button>`).join('')}</div>
<div class="ak-bd" id="akBody" role="tabpanel" tabindex="-1"></div>`;
    document.body.appendChild(sheet);
    sheet.querySelector('.ak-x').onclick = close;
    const big = sheet.querySelector('.ak-big');
    const setBig = on => { sheet.classList.toggle('big', on); big.setAttribute('aria-pressed', on); try { localStorage.setItem('askBig', on ? '1' : ''); } catch (e) { } };
    try { setBig(!!localStorage.getItem('askBig')); } catch (e) { }
    big.onclick = () => setBig(!sheet.classList.contains('big'));
    sheet.querySelector('.ak-tabs').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.v); };
    sheet.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      if (e.key === 'Tab') { const f = [...sheet.querySelectorAll('button,select,input,a[href],[tabindex="0"]')].filter(x => x.offsetParent !== null); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    });
    sheet.addEventListener('click', e => {
      const g = e.target.closest('[data-lib]'); if (g) { close(); const f = window.AskUI.onLib || window.__askGo; if (f) f(g.dataset.lib); else window.__askPending = g.dataset.lib; return; }
      const w = e.target.closest('[data-where]'); if (w) locate();
    });
    sheet.addEventListener('change', e => { if (e.target.id === 'akDong') { const d = D.dongs.find(x => x.n === e.target.value); if (d) { here = { lat: d.lat, lng: d.lng }; hereName = d.n; render(); } } });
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
  function close() {
    if (!sheet) return; sheet.classList.remove('on'); document.getElementById('askScrim').classList.remove('on');
    if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus();
  }
  function show(v) {
    view = v;
    sheet.querySelectorAll('.ak-tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.v === v));
    sheet.querySelector('#akT').textContent = { open: '가까운 도서관, 오늘 몇 시까지?', prog: '이번 주 우리 동네 프로그램', book: '이 책 어디 있어?' }[v];
    const bd = sheet.querySelector('#akBody');
    if (!D) { bd.innerHTML = '<p>도서관 자료를 받는 중…</p>'; load().then(render).catch(() => { bd.innerHTML = '<p>자료를 받지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.</p>'; }); return; }
    render();
  }
  function whereBar() {
    const opts = D.dongs.map(d => `<option${d.n === hereName ? ' selected' : ''}>${esc(d.n)}</option>`).join('');
    return `<div class="ak-where"><button type="button" data-where>📍 내 위치로</button><select id="akDong" aria-label="동 고르기"><option value="">동 고르기</option>${opts}</select>
<span class="ak-here">${here ? `<b>${esc(hereName)}</b>에서 가까운 순` : '내 위치(저장하지 않음)나 동을 고르면 가까운 순으로 보여 드려요.'}</span></div>`;
  }
  function locate() {
    const hb = sheet.querySelector('.ak-here');
    if (!navigator.geolocation) { if (hb) hb.textContent = '이 기기에서는 위치를 쓸 수 없어요. 동을 골라 주세요.'; return; }
    if (hb) hb.textContent = '위치를 찾는 중…';
    navigator.geolocation.getCurrentPosition(p => {
      here = { lat: p.coords.latitude, lng: p.coords.longitude }; hereName = '내 위치';
      const near = D.dongs.reduce((a, d) => km(here, d) < km(here, a) ? d : a, D.dongs[0]);
      if (km(here, near) > 8) hereName = '내 위치(부천 밖)';
      render();
    }, () => { if (hb) hb.textContent = '위치를 받지 못했어요(허락하지 않았거나 신호 없음). 동을 골라 주세요.'; }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  }
  const sorted = list => here ? list.map(l => [l, km(here, l)]).sort((a, b) => a[1] - b[1]) : list.map(l => [l, null]);
  const foot = () => `<p class="ak-foot">운영시간은 누리집 ${esc(D.asof.hours || '')} 기준이고, 정기 휴관(매주 쉬는 날)과 법정 공휴일만 계산했어요. 임시 휴관은 사람이 공지 원문을 확인한 것만 표시해요(${esc(D.asof.closures || '')} 확인). 공지는 제목만 이어 드리니 날짜는 원문에서 확인해 주세요. 가기 전에 <a href="https://www.bcl.go.kr" target="_blank" rel="noopener">부천시립도서관 누리집</a>에서 한 번 더 확인해 주세요. 틀린 곳이 보이면 누리집 문의로 알려 주세요.<br>내 위치는 이 화면에서 거리 계산에만 쓰고 어디에도 보내거나 저장하지 않아요.</p>`;

  function render() {
    const bd = sheet.querySelector('#akBody');
    if (view === 'open') bd.innerHTML = rOpen(); else if (view === 'prog') bd.innerHTML = rProg(); else bd.innerHTML = rBook();
    const f = bd.querySelector('form'); if (f) f.onsubmit = e => { e.preventDefault(); const q = f.q.value.trim(); if (!q) { f.q.focus(); return; } window.open(D.book + encodeURIComponent(q), '_blank', 'noopener'); };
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
  function rBook() {
    return `<form role="search"><input name="q" type="search" placeholder="책 제목이나 지은이" aria-label="책 제목이나 지은이" enterkeyhint="search" autocomplete="off"><button type="submit">찾기</button></form>
<p class="ak-sm" style="margin-top:8px">부천시립도서관 누리집의 소장 자료 검색이 새 창으로 열려요. 어느 도서관에 있는지, 지금 빌릴 수 있는지 거기서 바로 보여요.</p>
<h3 class="ak-h3">가까운 도서관에 없으면</h3>
<ul class="ak-list"><li class="ak-it"><b>상호대차</b><span class="ak-sm">다른 시립도서관 책을 내가 고른 도서관에서 받을 수 있어요. 누리집에 로그인해 신청합니다. 한 사람 5권까지이고, 받을 도서관에 같은 책이 있으면 신청할 수 없어요.</span></li>
<li class="ak-it"><b>모두 대출 중이면</b><span class="ak-sm">누리집에서 예약해 두면 반납될 때 알려 줘요.</span></li>
<li class="ak-it"><b>부천에 없는 책이면</b><span class="ak-sm">희망도서 신청이나 책바다(다른 지역 도서관에서 빌리기)를 안내데스크에 물어보세요.</span></li></ul>
<p class="ak-foot">회원 한도·연체 여부는 도서관 안내데스크에서 확인해 드려요. 검색어는 누리집으로만 넘어가고 이 화면은 저장하지 않아요.</p>`;
  }

  // ---------- 단추 ----------
  const BTN = [['open', '🕘', '가까운 도서관, 오늘 몇 시까지?', '정기 휴관·운영시간 기준 · 휴관 공지 연결'], ['prog', '📅', '이번 주 우리 동네 프로그램', '강좌·행사, 가까운 도서관 순'], ['book', '📖', '이 책 어디 있어?', '시립도서관 소장 검색·상호대차']].filter(b => STEPS.includes(b[0]));
  function fill(el) {
    const mini = el.classList.contains('mini'), tiles = el.classList.contains('tiles');
    el.classList.add('askBtns'); el.setAttribute('role', 'group'); el.setAttribute('aria-label', '자주 찾는 것');
    el.innerHTML = BTN.map(([k, i, t, s]) => `<button type="button" data-ask="${k}"><i aria-hidden="true">${i}</i><div>${mini ? { open: '오늘 운영시간', prog: '이번 주 프로그램', book: '책 찾기' }[k] : tiles ? { open: '가까운 도서관 오늘 몇 시까지?', prog: '이번 주 프로그램', book: '이 책 어디 있어?' }[k] : t}<span>${s}</span></div></button>`).join('');
    ['pointerdown', 'touchstart', 'wheel'].forEach(k => el.addEventListener(k, e => e.stopPropagation(), { passive: true }));
  }
  // 첫 화면 단추는 HTML 에 이미 있으므로, 문서 전체에서 누름을 받아 화면이 다 뜨기 전에도 바로 답한다
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-ask]'); if (b) { e.preventDefault(); e.stopPropagation(); open(STEPS.includes(b.dataset.ask) ? b.dataset.ask : STEPS[0]); } }, true);
  function init() {
    document.querySelectorAll('[data-ask-buttons]').forEach(fill);
    // 첫 화면이 뜬 뒤 쉬는 틈에 자료를 미리 받는다(작음)
    (window.requestIdleCallback || (f => setTimeout(f, 1500)))(() => load().catch(() => { }));
  }
  window.AskUI = { open, close, load, onLib: null, _t: { dayInfo, nowInfo, soon, kst } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
