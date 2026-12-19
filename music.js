// 배경 소리: ♪ 단추를 누를 때만 튼다(2026-12-17 사용자: 자동재생은 내부결재 뒤 결정, 지금은 꺼짐). 단추 옆에 곡 제목을 붙인다.
// 2026-12-19 사용자: 내려받기 단추는 빼고, 켬/끔과 재생 중 표시(움직이는 막대)만.
// 곡 목록은 TRACKS 에 더한다. 여러 곡이면 차례로 이어서 튼다.
(function () {
  var s = document.currentScript, base = s.getAttribute('data-base') || '', host = s.getAttribute('data-host'), css = s.getAttribute('data-style');
  var TRACKS = [
    { src: 'audio/bokssagol-bookmark.mp3', name: '복사골 책갈피 · Suno로 만든 곡', vol: 0.6 }
  ];
  var a = null, i = 0, on = false, fadeT = 0;
  function fade(to, done) {
    clearInterval(fadeT);
    fadeT = setInterval(function () {
      var v = a.volume + (to > a.volume ? 0.05 : -0.05);
      if (Math.abs(to - a.volume) <= 0.05) { a.volume = to; clearInterval(fadeT); done && done(); } else a.volume = Math.max(0, Math.min(1, v));
    }, 60);
  }
  function load(k) {
    if (!a) { a = new Audio(); a.preload = 'none'; a.loop = TRACKS.length === 1; a.addEventListener('ended', function () { load((i + 1) % TRACKS.length); a.volume = TRACKS[i].vol; set(on); a.play().catch(function () {}); }); }
    i = k; a.loop = TRACKS.length === 1; a.src = base + TRACKS[i].src;
  }
  function set(v) {
    on = v; b.setAttribute('aria-pressed', v ? 'true' : 'false'); b.classList.toggle('on', v);
    b.querySelector('.mz-t').textContent = v ? '켬' : '끔';
    b.title = v ? '음악 끄기 (' + TRACKS[i].name + ')' : '음악 켜기 (' + TRACKS[i].name + ')';
    b.setAttribute('aria-label', b.title);
  }
  // 모양: 끄면 ♪ + '끔', 켜면 움직이는 막대 셋 + '켬'(초록). 움직임 줄이기 설정이면 막대는 멈춘 채로.
  var st = document.createElement('style');
  st.textContent = '#music{display:inline-flex;align-items:center;gap:5px;width:auto;height:26px;min-height:26px;box-shadow:none;flex:none;padding:0 4px 0 10px;border-radius:13px;white-space:nowrap;font-size:12px;font-weight:600;letter-spacing:-.2px;color:#1d2b33;background:rgba(15,29,38,.07);border:0;cursor:pointer;pointer-events:auto;vertical-align:middle;line-height:1}'
    + '#music .mz-n{font-size:12px}#music .mz-i{display:inline-flex;align-items:flex-end;gap:2px;width:13px;height:12px}#music .mz-i i{display:block;width:3px;height:4px;border-radius:1px;background:currentColor;opacity:.55}'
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
  function start(quiet) {
    if (!a) load(0);
    a.volume = 0; var p = a.play();
    set(true);
    return (p && p.catch ? p : Promise.resolve()).then(function () { fade(TRACKS[i].vol); return true; }).catch(function () { set(false); return false; });
  }
  b.addEventListener('click', function (e) {
    e.stopPropagation(); unarm();
    if (!on) { mem('on'); start(); } else { mem('off'); set(false); fade(0, function () { a.pause(); }); }
  });
  // 자동 재생: 바로 시도, 막히면 첫 손길에 켬
  var EV = ['pointerup', 'touchend', 'click', 'keydown'];
  function kick(e) { if (e && e.target === b) return; unarm(); if (!on && mem() !== 'off') start(); }
  function arm() { EV.forEach(function (t) { document.addEventListener(t, kick, { capture: true, passive: true }); }); }
  function unarm() { EV.forEach(function (t) { document.removeEventListener(t, kick, { capture: true }); }); }
  document.addEventListener('visibilitychange', function () { if (a && on) { if (document.hidden) a.pause(); else a.play().catch(function () {}); } });
  function put() { var h = document.querySelector(host); if (!h) return; if (css) h.appendChild(b); else h.insertBefore(b, h.firstChild); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', put); else put();
})();
