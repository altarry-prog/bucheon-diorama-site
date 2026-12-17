// 배경 소리: 자동 재생 없음. 단추를 눌렀을 때만 파일을 받고 튼다(휴대폰 부담 없게).
// 곡 목록은 TRACKS 에 더한다. 여러 곡이면 차례로 이어서 튼다.
(function () {
  var s = document.currentScript, base = s.getAttribute('data-base') || '', host = s.getAttribute('data-host'), css = s.getAttribute('data-style');
  var TRACKS = [
    { src: 'audio/bokssagol-bookmark.mp3', name: '복사골 책갈피 · Suno로 만든 곡', vol: 0.6 },
    { src: 'audio/bg-ambient.mp3', name: '빗소리와 피아노', vol: 0.45 }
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
  b.type = 'button'; b.id = 'music'; b.textContent = '♪'; b.style.fontSize = '17px';
  if (css) b.style.cssText += ';' + css;
  set(false);
  b.addEventListener('click', function () {
    if (!on) {
      if (!a) load(0);
      a.volume = 0; var p = a.play();
      set(true);
      (p && p.catch ? p : Promise.resolve()).then(function () { fade(TRACKS[i].vol); }).catch(function () { set(false); });
    } else {
      set(false); fade(0, function () { a.pause(); });
    }
  });
  document.addEventListener('visibilitychange', function () { if (a && on) { if (document.hidden) a.pause(); else a.play().catch(function () {}); } });
  function put() { var h = document.querySelector(host); if (h) css ? h.appendChild(b) : h.insertBefore(b, h.firstChild); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', put); else put();
})();
