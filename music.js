// 선택한 도서관의 곡을 복사골 책갈피 다음에 재생한다. 처음 화면을 그릴 때는 소리를 내지 않는다.
(function () {
  var s = document.currentScript, base = s.getAttribute('data-base') || '', host = s.getAttribute('data-host'), css = s.getAttribute('data-style');
  var titles = ["복사골 책갈피","책으로 연결되는 도시","오늘도 상동에서","별빛을 빌려줄게","시가 되는 오후","도서관이 잠든 밤","한 장 더","작은 도시의 하루","내일의 나에게","책 속으로 풍덩","우리 동네에 가을이 오면"];
  var songs = {
    상동:2, 별빛마루:3, 수주:4, 꿈빛:8, 꿈여울:10, 도당:7, 동화:9, 북부:1,
    송내:6, 심곡:10, 역곡:7, 역곡밝은:8, 오정:1, 원미:5, 책마루:9, 한울빛:5
  };
  var a = null, i = 0, next = 1, on = false, attempt = 0;
  function select(l, user) {
    var name = (l.name || '').replace(/^부천시립/, '').replace(/도서관.*$/, '').trim();
    next = songs[name] || 1;
    if (i && i !== next) {
      if (on && !document.hidden) play(next);
      else { i = next; if (a) a.removeAttribute('src'); }
    }
    if (user && !document.hidden && !on && mem() !== 'off') play(i);
    set(on);
  }
  window.selectLibraryMusic = select;
  function play(k) {
    var token = ++attempt;
    if (!a) {
      a = new Audio();
      a.preload = 'none';
      a.volume = 0.6;
      a.addEventListener('ended', function () { if (on) play(i ? 0 : next); });
    }
    if (k !== i || !a.getAttribute('src') || a.error) {
      i = k;
      a.src = base + (i ? 'audio/lib-' + String(i).padStart(2, '0') + '.mp3' : 'audio/bokssagol-bookmark.mp3');
    }
    set(true);
    a.play().catch(function () { if (attempt === token) set(false); });
  }
  function set(v) {
    on = v; b.setAttribute('aria-pressed', v ? 'true' : 'false'); b.classList.toggle('on', v);
    b.querySelector('.mz-t').textContent = v ? '켬' : '끔';
    b.querySelector('.mz-n').textContent = titles[i];
    b.title = (v ? '음악 끄기' : '음악 켜기') + ' (' + titles[i] + ' · 다음 곡 ' + titles[i ? 0 : next] + ' · Suno)';
    b.setAttribute('aria-label', b.title);
  }
  // 모양: 끄면 ♪ + '끔', 켜면 움직이는 막대 셋 + '켬'(초록). 움직임 줄이기 설정이면 막대는 멈춘 채로.
  var st = document.createElement('style');
  st.textContent = '#music{display:inline-flex;align-items:center;gap:5px;width:auto;height:26px;min-height:26px;box-shadow:none;flex:none;padding:0 4px 0 10px;border-radius:13px;white-space:nowrap;font-size:12px;font-weight:600;letter-spacing:-.2px;color:#1d2b33;background:rgba(15,29,38,.07);border:0;cursor:pointer;pointer-events:auto;vertical-align:middle;line-height:1}'
    + '#music .mz-n{font-size:12px;max-width:12em;overflow:hidden;text-overflow:ellipsis}#music .mz-i{display:inline-flex;align-items:flex-end;gap:2px;width:13px;height:12px}#music .mz-i i{display:block;width:3px;height:4px;border-radius:1px;background:currentColor;opacity:.55}'
    + '#music .mz-q{font-size:13px;font-style:normal}#music.on .mz-q{display:none}#music:not(.on) .mz-i{display:none}'
    + '#music .mz-t{display:inline-block;min-width:22px;padding:3px 6px;border-radius:9px;background:#fff;color:#5b6b75;font-size:11px;font-weight:700;text-align:center}'
    + '#music.on{background:rgba(31,157,87,.14);color:#0d5a2e}#music.on .mz-t{background:#1f9d57;color:#fff}#music.on .mz-i i{opacity:1;animation:mzb .9s ease-in-out infinite alternate}'
    + '#music.on .mz-i i:nth-child(2){animation-delay:-.3s}#music.on .mz-i i:nth-child(3){animation-delay:-.6s}'
    + '@keyframes mzb{from{height:3px}to{height:12px}}@media(prefers-reduced-motion:reduce){#music.on .mz-i i{animation:none;height:9px}}'
    + '@media(max-width:600px){#music .mz-n{display:none}#music{padding-left:8px}}';
  document.head.appendChild(st);
  var b = document.createElement('button');
  b.type = 'button'; b.id = 'music';
  if (css) b.style.cssText += ';' + css;
  b.innerHTML = '<i class="mz-q" aria-hidden="true">♪</i><span class="mz-i" aria-hidden="true"><i></i><i></i><i></i></span><span class="mz-n">복사골 책갈피</span><span class="mz-t">끔</span>';
  set(false);
  var KEY = 'dioMusic';
  function mem(v) { try { if (v === undefined) return localStorage.getItem(KEY); localStorage.setItem(KEY, v); } catch (e) { return null; } }
  b.addEventListener('click', function (e) {
    e.stopPropagation();
    mem(on ? 'off' : 'on');
    if (!on) play(i);
    else { ++attempt; a.pause(); set(false); }
  });
  document.addEventListener('visibilitychange', function () {
    if (!a || !on) return;
    if (document.hidden) { ++attempt; a.pause(); } else play(i);
  });
  if (window.dioMusicChoice) select(window.dioMusicChoice, false);
  function put() { var h = document.querySelector(host); if (!h) return; if (css) h.appendChild(b); else h.insertBefore(b, h.firstChild); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', put); else put();
})();
