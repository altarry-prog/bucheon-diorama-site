// 배경 소리: ♪ 단추를 누를 때만 튼다(2026-12-17 사용자: 자동재생은 내부결재 뒤 결정, 지금은 꺼짐). 단추 옆에 곡 제목을 붙인다.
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
    on = v; b.setAttribute('aria-pressed', v ? 'true' : 'false');
    b.style.opacity = v ? '1' : '.5'; b.title = v ? '배경 소리 끄기 (' + TRACKS[i].name + ')' : '배경 소리 켜기';
    b.setAttribute('aria-label', b.title);
  }
  var b = document.createElement('button');
  b.type = 'button'; b.id = 'music'; b.style.fontSize = '14px';
  if (css) b.style.cssText += ';' + css;
  b.innerHTML = '♪<span style="font-size:11.5px;font-weight:600;margin-left:4px;letter-spacing:-.2px">복사골 책갈피</span>';
  b.style.width = 'auto'; b.style.padding = '0 12px'; b.style.borderRadius = '19px'; b.style.whiteSpace = 'nowrap'; b.style.display = 'inline-flex'; b.style.alignItems = 'center';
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
  // 곡 내려받기(2026-12-19 사용자 요청): ♪ 단추 바로 옆 작은 ⤓
  var dl = document.createElement('a');
  dl.href = base + TRACKS[0].src; dl.setAttribute('download', 'bokssagol-bookmark.mp3'); dl.id = 'musicDl';
  dl.textContent = '⤓'; dl.title = '「복사골 책갈피」 MP3 내려받기 (Suno로 만든 곡, 비영리)'; dl.setAttribute('aria-label', dl.title);
  dl.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;margin-left:4px;border-radius:13px;background:rgba(15,29,38,.07);color:#1d2b33;text-decoration:none;font-size:14px;font-weight:600;vertical-align:middle;pointer-events:auto';
  dl.addEventListener('click', function (e) { e.stopPropagation(); });
  function put() { var h = document.querySelector(host); if (!h) return; if (css) { h.appendChild(b); h.appendChild(dl); } else { h.insertBefore(dl, h.firstChild); h.insertBefore(b, dl); } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', put); else put();
})();
