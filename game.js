// 미니게임 「책 도둑을 잡아라」(연출·놀이용).
// 책 5권을 등에 지고 달아난 책벌레를 책버스로 쫓아가 되찾는다. 길은 디오라마에 이미 실린 도로 선을 그대로 쓴다.
// 원칙: '책 도둑 잡기' 단추를 누르기 전엔 이 파일조차 받지 않는다. 끝나면 만든 도형·무늬·이벤트를 모두 치워 지도 속도가 그대로이게 한다.
// 캐릭터는 이 사이트에서 새로 만든 블록 모양이다(실존 캐릭터를 본뜨지 않음). 부천 핸썹이 공식 그림은 고치지 않고 안내 칸에만 넣는다(HANSUP).
(function () {
  'use strict';
  // 부천시 공식 캐릭터 부천핸썹 그림(사용자가 2026-12-17 제공). 공공누리 제4유형(출처표시·상업적 이용금지·변경금지): 색·모양을 고치지 않고 비율 그대로 보여 주기만 한다.
  var HANSUP = { front: 'game/hansup-front.png', wave: 'game/hansup-wave.png', credit: '캐릭터: 부천시 「부천핸썹」(공공누리 제4유형)' };
  // 시간: 45초로 시작해 책을 되찾을 때마다 +20초(공개 레이싱 게임의 구간 시간 추가 방식). ⏱ 상자 +3초
  var GOAL = 5, TIME = 45, PER_BOOK = 20, ITEM_T = 3, R_AREA = 900, CATCH = 13, COMBO_T = 14;
  // 책벌레 행동 단계(팩맨의 흩어지기·쫓기처럼): 어슬렁 6초 ↔ 도망 12초, 바뀌기 1초 전에 신호
  var PH = { roam: 6, flee: 12 };
  // 속도(m/s, 미니어처 연출): 버스·부스터, 책벌레 보통·가까울 때·잡힌 직후·돌발 질주
  var SPD = { bus: 24, nitro: 40, worm: 14, wormNear: 16.5, wormBoost: 26, wormDash: 30 };

  // ---------- 길 그물 ----------
  function buildGraph(c, cx, cy) {
    var map = new Map(), N = [];
    function node(x, y) { var k = Math.round(x / 4) + ',' + Math.round(y / 4), i = map.get(k); if (i == null) { i = N.length; map.set(k, i); N.push({ x: x, y: y, adj: [] }); } return i; }
    c.r.forEach(function (r) {
      var w = r[0], f = r[1], prev = -1;
      if (w < 3.5) return;
      for (var i = 0; i < f.length; i += 2) {
        var x = f[i], y = f[i + 1];
        if (Math.hypot(x - cx, y - cy) > R_AREA) { prev = -1; continue; }
        var n = node(x, y);
        if (prev >= 0 && prev !== n && !N[prev].adj.some(function (e) { return e.to === n; })) {
          var L = Math.hypot(N[n].x - N[prev].x, N[n].y - N[prev].y);
          N[prev].adj.push({ to: n, len: L }); N[n].adj.push({ to: prev, len: L });
        }
        prev = n;
      }
    });
    // 길 끝이 다른 길 한가운데에 닿는 T자 길(꼭짓점이 없음)과 몇 m 어긋난 끝을 이어 준다
    var segs = [], grid = new Map(), CELL = 40;
    function gkey(x, y) { return Math.floor(x / CELL) + ',' + Math.floor(y / CELL); }
    function addSeg(u, v) { var id = segs.length; segs.push([u, v, true]); var A = N[u], B = N[v], x0 = Math.min(A.x, B.x), x1 = Math.max(A.x, B.x), y0 = Math.min(A.y, B.y), y1 = Math.max(A.y, B.y);
      for (var gx = Math.floor(x0 / CELL); gx <= Math.floor(x1 / CELL); gx++) for (var gy = Math.floor(y0 / CELL); gy <= Math.floor(y1 / CELL); gy++) { var k = gx + ',' + gy, l = grid.get(k); if (!l) grid.set(k, l = []); l.push(id); } }
    function link(u, v) { if (u === v || N[u].adj.some(function (e) { return e.to === v; })) return; var L = Math.hypot(N[u].x - N[v].x, N[u].y - N[v].y); N[u].adj.push({ to: v, len: L }); N[v].adj.push({ to: u, len: L }); }
    function unlink(u, v) { N[u].adj = N[u].adj.filter(function (e) { return e.to !== v; }); N[v].adj = N[v].adj.filter(function (e) { return e.to !== u; }); }
    N.forEach(function (n, u) { n.adj.forEach(function (e) { if (e.to > u) addSeg(u, e.to); }); });
    var nEnds = N.length;
    for (var u0 = 0; u0 < nEnds; u0++) {
      if (N[u0].adj.length !== 1) continue;
      var P0 = N[u0], best0 = null, bd0 = 14, seen = new Set();
      for (var gx = Math.floor((P0.x - 14) / CELL); gx <= Math.floor((P0.x + 14) / CELL); gx++) for (var gy = Math.floor((P0.y - 14) / CELL); gy <= Math.floor((P0.y + 14) / CELL); gy++) {
        (grid.get(gx + ',' + gy) || []).forEach(function (id) {
          if (seen.has(id)) return; seen.add(id); var sg = segs[id]; if (!sg[2] || sg[0] === u0 || sg[1] === u0 || sg[0] === P0.adj[0].to || sg[1] === P0.adj[0].to) return;
          var A = N[sg[0]], B = N[sg[1]], dx = B.x - A.x, dy = B.y - A.y, L2 = dx * dx + dy * dy || 1e-6, t = Math.max(0, Math.min(1, ((P0.x - A.x) * dx + (P0.y - A.y) * dy) / L2)), qx = A.x + dx * t, qy = A.y + dy * t, d = Math.hypot(P0.x - qx, P0.y - qy);
          if (d < bd0) { bd0 = d; best0 = { id: id, t: t, x: qx, y: qy, L: Math.sqrt(L2) }; }
        });
      }
      if (!best0) continue;
      var sg0 = segs[best0.id];
      if (best0.t * best0.L < 4) link(u0, sg0[0]); else if ((1 - best0.t) * best0.L < 4) link(u0, sg0[1]);
      else { var m = N.length; N.push({ x: best0.x, y: best0.y, adj: [] }); sg0[2] = false; unlink(sg0[0], sg0[1]); link(sg0[0], m); link(m, sg0[1]); addSeg(sg0[0], m); addSeg(m, sg0[1]); link(u0, m); }
    }
    // 가장 큰 덩어리만 쓴다(끊긴 골목에 갇히지 않게)
    var comp = new Int32Array(N.length).fill(-1), best = -1, bestN = 0, ci = 0;
    for (var s = 0; s < N.length; s++) {
      if (comp[s] >= 0) continue; var st = [s], cnt = 0; comp[s] = ci;
      while (st.length) { var u = st.pop(); cnt++; N[u].adj.forEach(function (e) { if (comp[e.to] < 0) { comp[e.to] = ci; st.push(e.to); } }); }
      if (cnt > bestN) { bestN = cnt; best = ci; } ci++;
    }
    var keep = new Int32Array(N.length).fill(-1), out = [];
    N.forEach(function (n, i) { if (comp[i] === best) { keep[i] = out.length; out.push(n); } });
    out.forEach(function (n) { n.adj = n.adj.filter(function (e) { return keep[e.to] >= 0; }).map(function (e) { return { to: keep[e.to], len: e.len }; }); });
    return out;
  }
  // 한 점(또는 두 점)에서 모든 교차점까지 길 거리
  function dijkstra(N, seeds) {
    var D = new Float64Array(N.length).fill(1e9), h = [];
    function push(d, i) { h.push([d, i]); var k = h.length - 1; while (k > 0) { var p = (k - 1) >> 1; if (h[p][0] <= h[k][0]) break; var t = h[p]; h[p] = h[k]; h[k] = t; k = p; } }
    function pop() { var top = h[0], last = h.pop(); if (h.length) { h[0] = last; var k = 0; for (;;) { var l = 2 * k + 1, r = l + 1, m = k; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === k) break; var t = h[m]; h[m] = h[k]; h[k] = t; k = m; } } return top; }
    seeds.forEach(function (s) { if (s[1] < D[s[0]]) { D[s[0]] = s[1]; push(s[1], s[0]); } });
    while (h.length) { var t = pop(), d = t[0], u = t[1]; if (d > D[u]) continue; var a = N[u].adj; for (var j = 0; j < a.length; j++) { var nd = d + a[j].len; if (nd < D[a[j].to]) { D[a[j].to] = nd; push(nd, a[j].to); } } }
    return D;
  }
  var wrap = function (a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

  // ---------- 블록 모양 캐릭터 ----------
  function mats(THREE, bag) { return function (hex, o) { var m = new THREE.MeshStandardMaterial(Object.assign({ color: hex, roughness: .7 }, o || {})); bag.push(m); return m; }; }
  function cube(THREE, bag, w, h, d, m, x, y, z) { var g = new THREE.BoxGeometry(w, h, d); bag.push(g); var o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; return o; }
  function labelTex(THREE, bag, txt, bg, fg) {
    var cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; var x = cv.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, 128, 64); x.fillStyle = fg; x.font = 'bold 40px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 64, 34);
    var t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; bag.push(t); return t;
  }
  function makeBus(THREE, bag) {
    var M = mats(THREE, bag), g = new THREE.Group(), body = M(0x2bb673), cream = M(0xfff4d6), glass = M(0x23364a, { roughness: .15, metalness: .3 }), tyre = M(0x1d1f22), lamp = M(0xfff2b0, { emissive: 0xffe08a, emissiveIntensity: .8 });
    g.add(cube(THREE, bag, 9, 2.2, 3.6, body, 0, 1.9, 0), cube(THREE, bag, 8.6, 1.5, 3.5, cream, -.1, 3.75, 0), cube(THREE, bag, 7.4, 1.1, 3.62, glass, -.4, 3.7, 0), cube(THREE, bag, .2, 1.1, 3.0, glass, 4.45, 3.6, 0));
    [[3, 1.75], [3, -1.75], [-3, 1.75], [-3, -1.75]].forEach(function (p) { g.add(cube(THREE, bag, 1.4, 1.4, .6, tyre, p[0], .75, p[1])); });
    g.add(cube(THREE, bag, .2, .6, .7, lamp, 4.55, 1.9, 1.2), cube(THREE, bag, .2, .6, .7, lamp, 4.55, 1.9, -1.2));
    var sm = new THREE.MeshBasicMaterial({ map: labelTex(THREE, bag, '책버스', '#ffffff', '#1f8a55'), toneMapped: false }); bag.push(sm);
    var sg = new THREE.BoxGeometry(3.4, 1.4, .3); bag.push(sg); var sign = new THREE.Mesh(sg, [cream, cream, cream, cream, sm, sm]); sign.position.set(0, 5.2, 0); sign.rotation.y = Math.PI / 2; g.add(sign);
    g.scale.setScalar(1.15); return g;
  }
  var BOOKC = [0xe24a3b, 0x2f6fd6, 0xf2c12e, 0x8e5bd6, 0xf07f2e];
  function makeWorm(THREE, bag) {
    var M = mats(THREE, bag), root = new THREE.Group(), segs = [], g1 = M(0x7cc55a), g2 = M(0x9bd96f), white = M(0xffffff), black = M(0x1d1f22), pink = M(0xf59bb0), books = [];
    var head = new THREE.Group();
    head.add(cube(THREE, bag, 3.2, 3.2, 3.2, g1, 0, 1.9, 0));
    // 동그란 안경 대신 네모 안경(블록 느낌)과 눈
    [1, -1].forEach(function (s) {
      head.add(cube(THREE, bag, .2, 1.1, 1.1, black, 1.65, 2.3, .8 * s), cube(THREE, bag, .22, .7, .7, white, 1.68, 2.3, .8 * s), cube(THREE, bag, .24, .35, .35, black, 1.72, 2.25, .8 * s));
      head.add(cube(THREE, bag, .5, .9, .25, pink, 1.55, 1.25, 1.25 * s));
      head.add(cube(THREE, bag, .25, 1.4, .25, black, .2, 4.1, .7 * s), cube(THREE, bag, .5, .5, .5, M(0xf2c12e), .2, 4.9, .7 * s));
    });
    head.add(cube(THREE, bag, .22, .2, .7, black, 1.62, 2.3, 0), cube(THREE, bag, .25, .25, 1.3, M(0xc9472e), 1.66, 1.1, 0));
    root.add(head); segs.push(head);
    for (var i = 0; i < 4; i++) {
      var s = new THREE.Group(), sz = 2.8 - i * .25;
      s.add(cube(THREE, bag, sz, sz, sz, i % 2 ? g1 : g2, 0, sz / 2 + .2, 0));
      [1, -1].forEach(function (k) { s.add(cube(THREE, bag, .5, .5, .5, black, 0, .25, (sz / 2) * k)); });
      root.add(s); segs.push(s);
    }
    // 등에 진 책 더미(되찾을 때마다 한 권씩 줄어든다)
    var stack = new THREE.Group();
    for (var b = 0; b < GOAL; b++) { var bk = cube(THREE, bag, 2.2, .55, 1.6, M(BOOKC[b]), 0, 0, 0); bk.position.set((b % 2) * .25, 3.15 + b * .6, 0); bk.rotation.y = (b % 2 ? .18 : -.12); stack.add(bk); books.push(bk); }
    segs[1].add(stack);
    root.userData = { segs: segs, books: books, head: head };
    segs.forEach(function (g) { g.scale.setScalar(1.15); }); return root;
  }
  function makeArrow(THREE, bag) {
    var cv = document.createElement('canvas'); cv.width = cv.height = 128; var x = cv.getContext('2d');
    x.fillStyle = '#ffd23a'; x.strokeStyle = '#7a4b00'; x.lineWidth = 7; x.beginPath(); x.moveTo(64, 120); x.lineTo(18, 62); x.lineTo(44, 62); x.lineTo(44, 8); x.lineTo(84, 8); x.lineTo(84, 62); x.lineTo(110, 62); x.closePath(); x.fill(); x.stroke();
    var t = new THREE.CanvasTexture(cv); bag.push(t); var m = new THREE.SpriteMaterial({ map: t, depthTest: false, sizeAttenuation: false, toneMapped: false }); bag.push(m);
    var s = new THREE.Sprite(m); s.center.set(.5, 0); s.scale.set(.045, .045, 1); s.renderOrder = 20; return s;
  }

  // ---------- 화면(글자판·단추) ----------
  var CSS = 'body.gaming #ctl,body.gaming #zoom,body.gaming header,body.gaming #panelBtn,body.gaming #labels,body.gaming #side,body.gaming #hint,body.gaming #gameBtn,body.gaming #mapLeg,body.gaming #music,body.gaming #share{display:none!important}' +
    '#gm{position:fixed;inset:0;z-index:20;pointer-events:none;font-family:system-ui,-apple-system,"Malgun Gothic",sans-serif;color:#1d2b33}' +
    '#gm .bar{position:absolute;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);display:flex;gap:8px;align-items:center;padding:7px 14px;border-radius:999px;background:rgba(255,255,255,.92);box-shadow:0 4px 16px rgba(15,29,38,.18);font-weight:700;font-size:15px;white-space:nowrap}' +
    '#gm .bar .bk{letter-spacing:1px}#gm .bar .t{font-variant-numeric:tabular-nums}#gm .bar .t.low{color:#d23b2e}' +
    '#gm .dir{position:absolute;left:50%;top:calc(max(10px,env(safe-area-inset-top)) + 48px);transform:translateX(-50%);display:flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:rgba(29,43,51,.78);color:#fff;font-size:13px;font-weight:600}' +
    '#gm .dir i{display:inline-block;width:18px;height:18px;line-height:18px;text-align:center;font-style:normal;transition:transform .15s}' +
    '#gm .quit{position:absolute;right:max(10px,env(safe-area-inset-right));top:max(10px,env(safe-area-inset-top));pointer-events:auto;border:0;border-radius:999px;padding:8px 13px;background:#fff;font:600 14px system-ui;box-shadow:0 4px 16px rgba(15,29,38,.18);cursor:pointer}' +
    '#gm .pad{position:absolute;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);display:grid;grid-template-columns:repeat(3,62px);grid-template-rows:repeat(2,54px);gap:6px;pointer-events:auto}' +
    '#gm .pad button{border:0;border-radius:16px;background:rgba(255,255,255,.9);box-shadow:0 3px 10px rgba(15,29,38,.2);font:700 22px system-ui;color:#1d2b33;touch-action:manipulation;-webkit-user-select:none;user-select:none}' +
    '#gm .pad button.on{background:#2bb673;color:#fff}#gm .pad .u{grid-column:2}#gm .pad .l{grid-column:1;grid-row:2}#gm .pad .d{grid-column:2;grid-row:2}#gm .pad .r{grid-column:3;grid-row:2}' +
    '@media(pointer:fine) and (min-width:821px){#gm .pad{left:auto;right:18px;transform:none;opacity:.85}}' +
    '#gm .pop{position:absolute;left:50%;top:34%;transform:translate(-50%,-50%) scale(.8);padding:10px 18px;border-radius:14px;background:#fff;font-weight:800;font-size:20px;box-shadow:0 6px 24px rgba(15,29,38,.25);opacity:0;transition:opacity .2s,transform .25s}#gm .pop.show{opacity:1;transform:translate(-50%,-50%) scale(1)}' +
    '#gm .card{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(380px,calc(100vw - 32px));max-height:calc(100vh - 40px);overflow:auto;box-sizing:border-box;padding:20px 20px 16px;border-radius:20px;background:#fff;box-shadow:0 10px 40px rgba(15,29,38,.3);pointer-events:auto;text-align:center}' +
    '#gm .card h2{margin:4px 0 8px;font-size:22px}#gm .card p{margin:6px 0;font-size:15px;line-height:1.5;color:#33454f}#gm .card .keys{font-size:13px;color:#5b6d77;background:#f3f6f7;border-radius:12px;padding:8px 10px;margin:10px 0}' +
    '#gm .card .hs{display:flex;align-items:center;gap:10px;justify-content:center;margin:6px 0}#gm .card .hs img{width:88px;height:88px;object-fit:contain;flex:none}#gm .card .hs small{font-size:11px;color:#7a8a93;text-align:left}' +
    '#gm .card .row{display:flex;gap:8px;margin-top:12px}#gm .card .row button{flex:1;border:0;border-radius:12px;padding:12px 8px;font:700 15px system-ui;cursor:pointer;background:#eef2f4;color:#1d2b33}#gm .card .row button.go{background:#2bb673;color:#fff}' +
    '#gm .card .reward{margin-top:10px;padding:12px;border:2px dashed #2bb673;border-radius:14px;background:#f2fbf6;text-align:left}#gm .card .reward b{display:block;font-size:15px;margin-bottom:4px}#gm .card .reward p{font-size:13px;margin:2px 0}' +
    '#gm .art{font-size:44px;line-height:1}' +
    '#gm .lines{position:absolute;inset:0;opacity:0;transition:opacity .15s;background:repeating-conic-gradient(from 0deg at 50% 55%,rgba(255,255,255,0) 0deg 5deg,rgba(255,255,255,.55) 5.4deg 5.8deg,rgba(255,255,255,0) 6.2deg 11deg);-webkit-mask:radial-gradient(circle at 50% 55%,transparent 32%,#000 75%);mask:radial-gradient(circle at 50% 55%,transparent 32%,#000 75%);animation:gmspin .35s linear infinite}' +
    '@keyframes gmspin{to{transform:rotate(11deg) scale(1.02)}}' +
    '#gm .vig{position:absolute;inset:0;opacity:0;box-shadow:inset 0 0 120px 30px rgba(230,40,40,.75);transition:opacity .2s}#gm .vig.on{animation:gmpulse 1s ease-in-out infinite}@keyframes gmpulse{0%,100%{opacity:.25}50%{opacity:.85}}' +
    '#gm .count{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);font:900 120px/1 system-ui;color:#fff;-webkit-text-stroke:5px #1d2b33;text-shadow:0 8px 24px rgba(0,0,0,.35);opacity:0}#gm .count.show{animation:gmcount .9s ease-out}@keyframes gmcount{0%{opacity:0;transform:translate(-50%,-50%) scale(2.2)}25%{opacity:1;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-50%) scale(.8)}}' +
    '@media(max-width:600px){#gm .bar{left:10px;transform:none;font-size:14px;padding:6px 11px;gap:6px}#gm .dir{left:10px;transform:none}#gm .dir.near{animation:none}}' +
    '#gm .sc{color:#1d4fa8;font-variant-numeric:tabular-nums}#gm .combo{color:#e2611f;font-size:13px}' +
    '#gm .nb{position:absolute;left:50%;bottom:calc(max(14px,env(safe-area-inset-bottom)) + 124px);transform:translateX(-50%);width:150px;height:10px;border-radius:6px;background:rgba(255,255,255,.75);box-shadow:0 2px 8px rgba(0,0,0,.2);overflow:hidden}#gm .nb i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#ffb800,#ff5a1f);transform-origin:left}' +
    '@media(pointer:fine) and (min-width:821px){#gm .nb{left:auto;right:24px;transform:none;bottom:144px}}' +
    '#gm .dir.near{background:#d23b2e;animation:gmpulse2 .5s ease-in-out infinite}@keyframes gmpulse2{50%{transform:translateX(-50%) scale(1.08)}}' +
    '#gm .snd{position:absolute;right:max(10px,env(safe-area-inset-right));top:calc(max(10px,env(safe-area-inset-top)) + 46px);pointer-events:auto;border:0;border-radius:999px;width:38px;height:34px;background:#fff;box-shadow:0 4px 16px rgba(15,29,38,.18);font-size:16px;cursor:pointer}' +
    '#gm .pad .n{grid-column:3;grid-row:1;background:linear-gradient(180deg,#ffcf3a,#ff8a1f);color:#fff}#gm .pad .n.on{background:#ff5a1f}';

  function hansupHTML(kind, line) {
    if (!HANSUP) return '';
    return '<div class="hs"><img src="' + HANSUP[kind] + '" alt="부천핸썹"><small><b style="font-size:13px;color:#1d4fa8">' + line + '</b><br>' + HANSUP.credit + '</small></div>';
  }

  function start(D) {
    if (!D || !D.city || !D.city()) return;
    if (window.DioGame.running) return;
    var THREE = window.THREE, C = D.C, O = D.O, G = D.G, world = D.world, bag = [], ac = new AbortController(), sig = { signal: ac.signal };
    var mobile = !!D.mobile;
    // 상동도서관 둘레를 놀이터로
    var sd = (D.placed || []).find(function (l) { return /상동도서관/.test(l.name); });
    var cxy = sd ? D.P(sd.lng, sd.lat) : [O.target.x, -O.target.z];
    var N = buildGraph(D.city(), cxy[0], cxy[1]);
    if (N.length < 30) { alert('이 근처 길 자료가 모자라 게임을 열 수 없어요.'); return; }
    window.DioGame.running = true;
    var saved = { p: C.position.clone(), t: O.target.clone(), en: O.enabled, min: O.minDistance, ar: O.autoRotate, mp: O.maxPolarAngle };
    O.enabled = false; O.autoRotate = false; O.minDistance = 5; O.maxPolarAngle = 1.5;
    document.body.classList.add('gaming');
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var ui = document.createElement('div'); ui.id = 'gm'; document.body.appendChild(ui);

    var grp = new THREE.Group(); grp.name = 'game'; world.add(grp);
    var bus = makeBus(THREE, bag), worm = makeWorm(THREE, bag), arrow = makeArrow(THREE, bag);
    grp.add(bus, worm, arrow);
    // 반짝이(책을 되찾을 때)
    var SP = 60, spPos = new Float32Array(SP * 3), spVel = new Float32Array(SP * 3), spG = new THREE.BufferGeometry(); spG.setAttribute('position', new THREE.BufferAttribute(spPos, 3)); bag.push(spG);
    var spM = new THREE.PointsMaterial({ color: 0xffe066, size: 1.6, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }); bag.push(spM);
    var spark = new THREE.Points(spG, spM); spark.frustumCulled = false; grp.add(spark); var spT = 0;
    // 날아가는 책 한 권
    var flyM = new THREE.MeshStandardMaterial({ color: 0xffffff }); bag.push(flyM); var flyG = new THREE.BoxGeometry(2.2, .55, 1.6); bag.push(flyG); var fly = new THREE.Mesh(flyG, flyM); fly.visible = false; grp.add(fly); var flyT = 0, flyFrom = new THREE.Vector3();

    var Y = 1.75; // 도로 높이 위
    function posOf(e, out) { var a = N[e.a], b = N[e.b], k = e.len ? e.s / e.len : 0; out.x = a.x + (b.x - a.x) * k; out.y = a.y + (b.y - a.y) * k; return out; }
    function setEdge(e, a, b) { e.a = a; e.b = b; var A = N[a], B = N[b]; e.len = Math.hypot(B.x - A.x, B.y - A.y) || .01; e.h = Math.atan2(B.y - A.y, B.x - A.x); }
    function nearestNode(x, y) { var bi = 0, bd = 1e18; N.forEach(function (n, i) { var d = (n.x - x) * (n.x - x) + (n.y - y) * (n.y - y); if (d < bd && n.adj.length) { bd = d; bi = i; } }); return bi; }

    var P = {}, W = {}, D_ = null, dT = 0, state = 'intro', t0 = 0, left = TIME, got = 0, queue = null, safe = 0, boost = 0, lastNow = 0, camH = 0, trail = [], best = +(localStorage.getItem('dioGameBest') || 0);
    var bestScore = +(localStorage.getItem('dioGameScore') || 0), score = 0, combo = 0, lastCatch = -99, nitro = 1, held = false, nitroOn = false, dash = 0, dashCD = 6, hop = 0, shake = 0, countT = 0, lastSec = 99, fov0 = C.fov, muted = localStorage.getItem('dioGameMute') === '1', snd = null, items = [], phase = 'flee', phT = 0, warned = false, slow = 0, minD = 1e9, beatT = 0, elapsed = 0;
    function reset() {
      var s0 = nearestNode(cxy[0], cxy[1]); setEdge(P, s0, N[s0].adj[0].to); P.s = 0; camH = P.h;
      D_ = dijkstra(N, [[s0, 0]]);
      var cand = []; for (var i = 0; i < N.length; i++) if (D_[i] > 260 && D_[i] < 420 && N[i].adj.length) cand.push(i);
      var w0 = cand.length ? cand[(Math.random() * cand.length) | 0] : (N.length / 2) | 0;
      setEdge(W, w0, N[w0].adj[0].to); W.s = 0;
      got = 0; left = TIME; queue = null; safe = 0; boost = 0; trail = []; score = 0; combo = 0; lastCatch = -99; nitro = 1; held = false; dash = 0; dashCD = 6 + Math.random() * 4; hop = 0; shake = 0; lastSec = 99; phase = 'flee'; phT = PH.flee; warned = false; slow = 0; minD = 1e9; beatT = 0; elapsed = 0;
      placeItems(s0);
      worm.userData.books.forEach(function (b) { b.visible = true; });
      placeAll(0, true);
    }
    // 교차점에서 갈 길 고르기
    function choosePlayer(e) {
      var b = e.b, opts = N[b].adj.filter(function (x) { return x.to !== e.a; });
      if (!opts.length) return e.a;
      if (window.DioGame.autopilot) { var Dw = dijkstra(N, [[W.a, W.s], [W.b, W.len - W.s]]), bb = opts[0].to; N[b].adj.forEach(function (o) { if (Dw[o.to] < Dw[bb]) bb = o.to; }); return bb; }
      if (opts.length === 1) return opts[0].to;
      var hin = e.h, want = queue === 'L' ? Math.PI / 2 : queue === 'R' ? -Math.PI / 2 : 0, bi = null, bd = 9, si = null, sd2 = 9;
      opts.forEach(function (o) { var a = wrap(Math.atan2(N[o.to].y - N[b].y, N[o.to].x - N[b].x) - hin), d = Math.abs(wrap(a - want)); if (d < bd) { bd = d; bi = o.to; } if (Math.abs(a) < sd2) { sd2 = Math.abs(a); si = o.to; } });
      if (queue && bd < 1.05) { queue = null; padMark(); return bi; }
      return si;
    }
    function chooseWorm(e) {
      var b = e.b, opts = N[b].adj.filter(function (x) { return x.to !== e.a; });
      if (!opts.length) return e.a;
      var bi = opts[0].to, bs = -1;
      // 버스가 멀면 어슬렁거리고(무작위), 가까우면 먼 길로 달아난다
      var calm = phase === 'roam' || D_[b] > 220;
      opts.forEach(function (o) { var s = (calm ? 0 : D_[o.to]) + Math.random() * (calm ? 100 : 60); if (s > bs) { bs = s; bi = o.to; } });
      // 앞길이 버스 쪽이면 돌아선다
      if (phase === 'flee' && D_[e.a] > D_[bi] + 40 && D_[bi] < 160) return e.a;
      return bi;
    }
    function step(e, d, chooser) { e.s += d; var guard = 0; while (e.s >= e.len && guard++ < 20) { var over = e.s - e.len, nx = chooser(e); setEdge(e, e.b, nx); e.s = over; } }
    var v2 = { x: 0, y: 0 }, v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
    function placeAll(dt, snap) {
      posOf(P, v2); bus.position.set(v2.x, Y, -v2.y); var dh = wrap(P.h - (bus.userData.h == null ? P.h : bus.userData.h)); bus.userData.h = (bus.userData.h == null ? P.h : bus.userData.h) + dh * Math.min(1, dt * 10); bus.rotation.y = bus.userData.h;
      posOf(W, v2); trail.unshift([v2.x, v2.y, W.h]); if (trail.length > 120) trail.length = 120;
      var segs = worm.userData.segs, accum = 0, ti = 0; worm.position.set(0, 0, 0);
      for (var i = 0; i < segs.length; i++) {
        var need = i * 3.4; while (ti < trail.length - 1 && accum < need) { accum += Math.hypot(trail[ti + 1][0] - trail[ti][0], trail[ti + 1][1] - trail[ti][1]); ti++; }
        var p = trail[Math.min(ti, trail.length - 1)], bob = Math.abs(Math.sin(lastNow / (dash > 0 ? 70 : 140) + i * .9)) * (state === 'play' ? .6 : .2) + Math.sin(hop * Math.PI) * 4 * (1 - i * .15);
        segs[i].position.set(p[0], Y + bob, -p[1]); segs[i].rotation.y = p[2] + (phase === 'roam' && state === 'play' ? Math.sin(lastNow / 160 + i) * .35 : 0);
      }
      arrow.position.set(segs[0].position.x, Y + 13, segs[0].position.z);
      if (snap) bus.userData.h = P.h;
    }
    var spotOn = false;
    function camera(dt, snap) {
      camH += wrap(bus.userData.h - camH) * Math.min(1, dt * 2.2);
      var back = mobile ? 74 : 62, up = mobile ? 62 : 50, fx = Math.cos(camH), fz = -Math.sin(camH);
      v3.set(bus.position.x - fx * back, up, bus.position.z - fz * back); v4.set(bus.position.x + fx * 18, 0, bus.position.z + fz * 18);
      var k = snap ? 1 : 1 - Math.exp(-dt * 5); C.position.lerp(v3, k); O.target.lerp(v4, k);
    }

    // 길 위 아이템: ⏱ 시간 +5초, ⚡ 부스터 충전. 먹으면 10초 뒤 다른 곳에 다시 생긴다
    function itemMat(txt, bg) {
      var cv = document.createElement('canvas'); cv.width = cv.height = 64; var x = cv.getContext('2d');
      x.fillStyle = bg; x.fillRect(0, 0, 64, 64); x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(3, 3, 58, 58);
      x.fillStyle = '#fff'; x.font = 'bold 30px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 32, 35);
      var t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; bag.push(t); var m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); bag.push(m); return m;
    }
    var itemG = new THREE.BoxGeometry(3.4, 3.4, 3.4); bag.push(itemG);
    var IM = { t: itemMat('+5', '#2f6fd6'), n: itemMat('⚡', '#ff8a1f') };
    function spot(avoid) { for (var k = 0; k < 40; k++) { var i = (Math.random() * N.length) | 0; if (N[i].adj.length && (!D_ || D_[i] > 90) && !items.some(function (o) { return o.n === i; })) return i; } return (Math.random() * N.length) | 0; }
    function placeItems() {
      if (!items.length) for (var k = 0; k < 9; k++) { var m = new THREE.Mesh(itemG, k < 5 ? IM.t : IM.n); m.userData.kind = k < 5 ? 't' : 'n'; grp.add(m); items.push({ m: m, n: 0, wait: 0 }); }
      items.forEach(function (o) { o.n = spot(); o.wait = 0; o.m.visible = true; o.m.position.set(N[o.n].x, Y + 3, -N[o.n].y); });
    }
    // 효과음: 파일 없이 브라우저가 소리를 만든다(시작 단추를 누른 뒤에만 켬)
    function sound() {
      if (snd) return snd; var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      try {
        var c = new AC(), master = c.createGain(); master.gain.value = muted ? 0 : .9; master.connect(c.destination);
        var eng = c.createOscillator(), ef = c.createBiquadFilter(), eg = c.createGain(); eng.type = 'sawtooth'; eng.frequency.value = 55; ef.type = 'lowpass'; ef.frequency.value = 420; eg.gain.value = 0; eng.connect(ef); ef.connect(eg); eg.connect(master); eng.start();
        snd = { c: c, master: master, eng: eng, eg: eg };
      } catch (e) { snd = null; }
      return snd;
    }
    function beep(f, dur, type, vol, when, slide) {
      if (!snd || muted) return; var c = snd.c, t = c.currentTime + (when || 0), o = c.createOscillator(), g = c.createGain();
      o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(vol || .12, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(snd.master); o.start(t); o.stop(t + dur + .02);
    }
    function jingle(list, gap, type, vol) { list.forEach(function (f, i) { beep(f, gap * 1.6, type, vol, i * gap); }); }

    // 글자판
    var popT = 0;
    function hud() {
      ui.innerHTML = '<div class="bar"><span class="bk" id="gmB"></span><span class="t" id="gmT"></span></div><div class="dir">' + (HANSUP ? '<img src="' + HANSUP.wave + '" alt="" style="width:26px;height:26px;margin:-4px 0 -4px -6px;object-fit:contain">' : '') + '<i id="gmA">↑</i><span id="gmD"></span></div>' +
        '<button type="button" class="quit" id="gmQ">그만하기</button><div class="pop" id="gmP"></div>' +
        '<div class="lines" id="gmL"></div><div class="vig" id="gmV"></div><div class="count" id="gmC"></div><div class="nb"><i id="gmN"></i></div><button type="button" class="snd" id="gmS" aria-label="소리 켜기·끄기">🔊</button>' +
        '<div class="pad" aria-label="방향"><button type="button" class="u" data-k="U" aria-label="곧장 가기">▲</button><button type="button" class="n" data-k="N" aria-label="부스터(누르고 있기)">⚡</button><button type="button" class="l" data-k="L" aria-label="다음 갈림길에서 왼쪽">◀</button><button type="button" class="d" data-k="D" aria-label="돌아서기">▼</button><button type="button" class="r" data-k="R" aria-label="다음 갈림길에서 오른쪽">▶</button></div>';
      ui.querySelector('#gmQ').addEventListener('click', quit, sig);
      ui.querySelectorAll('.pad button').forEach(function (b) {
        if (b.dataset.k === 'N') { b.addEventListener('pointerdown', function (ev) { ev.preventDefault(); held = true; }, sig); ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (k) { b.addEventListener(k, function () { held = false; }, sig); }); return; }
        b.addEventListener('pointerdown', function (ev) { ev.preventDefault(); input(b.dataset.k); }, sig);
      });
      ui.querySelector('#gmS').addEventListener('click', function () { muted = !muted; this.textContent = muted ? '🔇' : '🔊'; try { localStorage.setItem('dioGameMute', muted ? '1' : ''); } catch (e) {} if (snd) snd.master.gain.value = muted ? 0 : .9; }, sig);
      ui.querySelector('#gmS').textContent = muted ? '🔇' : '🔊';
    }
    function padMark() { ui.querySelectorAll('.pad button').forEach(function (b) { if (b.dataset.k !== 'N') b.classList.toggle('on', b.dataset.k === queue); }); }
    function pop(txt) { var p = ui.querySelector('#gmP'); if (!p) return; p.textContent = txt; p.classList.add('show'); popT = 1.4; }
    function input(k) {
      if (state !== 'play') return;
      if (k === 'D') { var a = P.a; setEdge(P, P.b, a); P.s = P.len - P.s; queue = null; padMark(); return; }
      queue = k === 'U' ? null : k; padMark();
    }
    function card(html, buttons) {
      ui.innerHTML = '<div class="card">' + html + '<div class="row">' + buttons.map(function (b, i) { return '<button type="button" data-i="' + i + '" class="' + (b.go ? 'go' : '') + '">' + b.t + '</button>'; }).join('') + '</div></div>';
      ui.querySelectorAll('.card button').forEach(function (el) { el.addEventListener('click', function () { buttons[+el.dataset.i].f(); }, sig); });
      var g = ui.querySelector('.card .go'); if (g) g.focus();
    }
    function intro() {
      state = 'intro';
      card('<h2>책 도둑을 잡아라</h2>' + hansupHTML('front', '핸썹이: 책벌레를 같이 쫓아가요!') +
        '<p>장난꾸러기 <b>책벌레</b>가 상동도서관 책 ' + GOAL + '권을 등에 지고 골목으로 달아났어요!</p><p><b>책버스</b>로 바짝 따라붙으면 한 권씩 되찾아요. 시간은 <b>' + TIME + '초</b>, 책을 되찾을 때마다 <b>+' + PER_BOOK + '초</b>. 빨리 연달아 잡으면 점수가 곱절!</p><p style="font-size:13px">책벌레가 <b>한눈팔 때</b>가 기회예요. ❗가 뜨면 다시 도망가요.</p><p style="font-size:13px">길 위 <b style="color:#2f6fd6">+5</b> 상자는 시간 ' + ITEM_T + '초, <b style="color:#ff8a1f">⚡</b> 상자는 부스터 충전이에요.</p>' +
        '<div class="keys">' + (mobile ? '◀ ▶ 다음 갈림길에서 꺾기 · ▼ 돌아서기 · ⚡ 누르고 있으면 부스터<br>화면을 왼쪽·오른쪽으로 밀어도 돼요' : '← → (A D) 다음 갈림길에서 꺾기 · ↓ (S) 돌아서기 · ↑ (W) 곧장<br><b>스페이스바</b> 누르고 있으면 부스터 · 노란 화살표가 책벌레') + '</div>',
        [{ t: '지도로', f: quit }, { t: '시작!', go: true, f: play }]);
    }
    function play() { reset(); hud(); padMark(); sound(); if (snd && snd.c.state === 'suspended') snd.c.resume(); state = 'count'; countT = 3.2; lastSec = 99; }
    function countShow(n) { var el = ui.querySelector('#gmC'); if (!el) return; el.textContent = n; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
    function fmt(s) { s = Math.max(0, Math.ceil(s)); return (s / 60 | 0) + ':' + ('0' + s % 60).slice(-2); }
    function end(win) {
      state = 'end'; var used = elapsed; if (snd) snd.eg.gain.value = 0;
      if (win) score += Math.round(left) * 20;
      var newBest = score > bestScore; if (newBest) { bestScore = score; try { localStorage.setItem('dioGameScore', String(score)); } catch (e) {} }
      if (win) jingle([523, 659, 784, 1047, 1319], .11, 'square', .1); else jingle([440, 370, 311, 262], .16, 'triangle', .12);
      var scoreHTML = '<p style="font-size:26px;font-weight:900;margin:8px 0 2px;color:#1d4fa8">' + score.toLocaleString('ko-KR') + '점' + (newBest && score ? ' <span style="font-size:13px;color:#e2611f">최고 기록!</span>' : '') + '</p><p style="font-size:12px;color:#7a8a93">책 1권 100점 × 연속 잡기 배수' + (win ? ' + 남은 시간 1초 20점' : '') + ' · 내 최고 ' + bestScore.toLocaleString('ko-KR') + '점</p>';
      if (win && (!best || used < best)) { best = used; try { localStorage.setItem('dioGameBest', String(Math.round(used))); } catch (e) {} }
      var rec = best ? '<p style="font-size:13px;color:#5b6d77">내 최고 기록 ' + fmt(best) + '</p>' : '';
      var html = win
        ? hansupHTML('wave', '핸썹이: 고마워요, 책이 돌아왔어요!') + '<h2>미션 완료!</h2>' + scoreHTML + '<p>책 ' + GOAL + '권을 모두 되찾았어요. 걸린 시간 <b>' + fmt(used) + '</b></p>' + rec +
          '<div class="reward"><b>🎟 도서관 보상 (준비 중)</b><p>연체 해제·대출 연장 같은 혜택은 도서관 운영 규정과 도서관리시스템 연결이 정해진 뒤에 붙습니다.</p><p>지금은 시험판이라 실제 혜택은 없어요.</p></div>'
        : '<h2>아쉬워요!</h2>' + scoreHTML + '<p>책벌레가 시간 안에 달아났어요. 되찾은 책 <b>' + got + '권</b></p><p style="font-size:13px;color:#5b6d77">⚡ 부스터로 따라붙고, ⏱ 를 먹어 시간을 늘려 보세요. 막다른 골목으로 몰면 쉬워요.</p>' + rec;
      card(html, [{ t: '지도로', f: quit }, { t: '다시 하기', go: true, f: play }]);
    }

    // 키보드·밀기
    addEventListener('keydown', function (ev) {
      var k = { ArrowLeft: 'L', a: 'L', A: 'L', ArrowRight: 'R', d: 'R', D: 'R', ArrowDown: 'D', s: 'D', S: 'D', ArrowUp: 'U', w: 'U', W: 'U' }[ev.key];
      if (ev.key === 'Escape') { quit(); return; }
      if (ev.key === ' ' || ev.code === 'Space') { if (state === 'play' || state === 'count') { ev.preventDefault(); held = true; } return; }
      if (k && state === 'play') { ev.preventDefault(); input(k); }
    }, sig);
    addEventListener('keyup', function (ev) { if (ev.key === ' ' || ev.code === 'Space') held = false; }, sig);
    var sx = null, sy = 0;
    D.R.domElement.addEventListener('pointerdown', function (ev) { sx = ev.clientX; sy = ev.clientY; }, sig);
    D.R.domElement.addEventListener('pointerup', function (ev) {
      if (sx == null) return; var dx = ev.clientX - sx, dy = ev.clientY - sy; sx = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
      if (Math.abs(dx) > Math.abs(dy)) input(dx < 0 ? 'L' : 'R'); else input(dy > 0 ? 'D' : 'U');
    }, sig);

    function tick(now) {
      var dt = lastNow ? Math.max(0, Math.min(.1, (now - lastNow) / 1000)) : 0; lastNow = now;
      if (slow > 0) { slow -= dt; dt *= .2; } // 잡는 순간 잠깐 느린 화면
      if (state === 'count') {
        var sec = Math.ceil(countT - .2); if (sec !== lastSec) { lastSec = sec; if (sec > 0) { countShow(sec); beep(440, .18, 'square', .12); } else { countShow('출발!'); beep(880, .35, 'square', .14); } }
        countT -= dt; if (countT <= 0) { state = 'play'; t0 = lastNow; lastSec = 99; }
      }
      nitroOn = false;
      if (state === 'play') {
        left -= dt; elapsed += dt;
        dT -= dt; if (dT <= 0) { dT = .3; D_ = dijkstra(N, [[P.a, P.s], [P.b, P.len - P.s]]); }
        posOf(P, v2); var bx0 = v2.x, by0 = v2.y; posOf(W, v2); var dist0 = Math.hypot(v2.x - bx0, v2.y - by0);
        if (window.DioGame.autopilot) held = dist0 < 90 && nitro > .15;
        if (held && nitro > 0) { nitroOn = true; nitro = Math.max(0, nitro - dt / 2.2); } else nitro = Math.min(1, nitro + dt / 16);
        step(P, (nitroOn ? SPD.nitro : SPD.bus) * dt, choosePlayer);
        posOf(P, v2); var bx = v2.x, by = v2.y; posOf(W, v2); var dist = Math.hypot(v2.x - bx, v2.y - by);
        // 책벌레 돌발 질주(깡충): 버스가 가까우면 가끔 확 내뺀다
        dashCD -= dt; if (dashCD <= 0 && phase === 'flee' && dist < 160 && safe <= 0) { dash = 1.1; hop = 1; dashCD = 7 + Math.random() * 6; pop('책벌레가 전력 질주!'); beep(1200, .25, 'triangle', .08, 0, 500); }
        phT -= dt;
        if (!warned && phT < 1 && phase === 'roam') { warned = true; pop('책벌레가 눈치챘다! ❗'); beep(1400, .12, 'square', .09); beep(1400, .12, 'square', .09, .16); }
        if (phT <= 0) { phase = phase === 'roam' ? 'flee' : 'roam'; phT = PH[phase]; warned = false; if (phase === 'roam') pop('책벌레가 한눈파는 중… 지금이야!'); }
        var lastOne = got === GOAL - 1;
        var ws = (boost > 0 ? SPD.wormBoost : dash > 0 ? SPD.wormDash : phase === 'roam' ? SPD.worm * .78 : dist < 70 ? SPD.wormNear : SPD.worm) * (lastOne ? 1.15 : 1);
        step(W, ws * dt, chooseWorm);
        safe -= dt; boost -= dt; dash -= dt; hop = Math.max(0, hop - dt * 1.6);
        // 아이템 먹기
        items.forEach(function (o) {
          if (o.wait > 0) { o.wait -= dt; if (o.wait <= 0) { o.n = spot(); o.m.visible = true; o.m.position.set(N[o.n].x, Y + 3, -N[o.n].y); } return; }
          if (Math.hypot(N[o.n].x - bx, N[o.n].y - by) < 9) { o.m.visible = false; o.wait = 10; if (o.m.userData.kind === 't') { left += ITEM_T; pop('⏱ +' + ITEM_T + '초'); } else { nitro = Math.min(1, nitro + .6); pop('⚡ 부스터 충전'); } jingle([988, 1319], .07, 'square', .09); }
        });
        // 마지막 10초 째깍
        var sl = Math.ceil(left); if (sl <= 5 && sl !== lastSec && sl > 0) { lastSec = sl; beep(1500, .08, 'square', .09); }
        // 30 m 안: 심장 소리(가까울수록 빠르게), 잡기 범위 근처까지 갔다 놓치면 '아깝다!'
        if (dist < 30 && safe <= 0) { beatT -= dt; if (beatT <= 0) { beatT = .25 + dist / 30 * .45; beep(70, .12, 'sine', .25); beep(55, .1, 'sine', .2, .13); } }
        if (safe <= 0) { if (dist < minD) minD = dist; if (minD < CATCH * 1.5 && dist > CATCH * 2.2) { pop('아깝다!'); minD = 1e9; } if (dist > 60) minD = 1e9; }
        if (dist < CATCH && safe <= 0) {
          got++; safe = 2.2; boost = 1.6; shake = .45; slow = .14; minD = 1e9; left += got < GOAL ? PER_BOOK : 0; phase = 'flee'; phT = PH.flee; warned = false;
          combo = (lastNow - lastCatch) / 1000 < COMBO_T ? combo + 1 : 1; lastCatch = lastNow; score += 100 * combo;
          jingle([660, 880, 1320], .07, 'square', .11);
          var bk = worm.userData.books[GOAL - got]; if (bk) { bk.visible = false; flyM.color.copy(bk.material.color); }
          flyFrom.copy(worm.userData.segs[1].position); flyFrom.y += 5; flyT = .7; fly.visible = true;
          for (var i = 0; i < SP; i++) { spPos[i * 3] = flyFrom.x; spPos[i * 3 + 1] = flyFrom.y; spPos[i * 3 + 2] = flyFrom.z; spVel[i * 3] = (Math.random() - .5) * 26; spVel[i * 3 + 1] = Math.random() * 22 + 4; spVel[i * 3 + 2] = (Math.random() - .5) * 26; }
          spT = 1; spG.attributes.position.needsUpdate = true;
          pop(got >= GOAL ? '책을 모두 되찾았어요!' : got === GOAL - 1 ? '마지막 한 권! 책벌레가 더 빨라졌어요' : '책 되찾았다! +' + PER_BOOK + '초' + (combo > 1 ? ' · 연속 ×' + combo : ''));
          if (got >= GOAL) { state = 'won'; setTimeout(function () { if (state === 'won') end(true); }, 900); }
        }
        if (left <= 0 && state === 'play') end(false);
        var Lw = ui.querySelector('#gmL'); if (Lw) Lw.style.opacity = nitroOn ? '1' : '0';
        var Vg = ui.querySelector('#gmV'); if (Vg) { Vg.classList.toggle('on', left < 10 || got === GOAL - 1); Vg.style.boxShadow = left >= 10 && got === GOAL - 1 ? 'inset 0 0 110px 26px rgba(255,200,40,.75)' : ''; }
        var Nb = ui.querySelector('#gmN'); if (Nb) Nb.style.transform = 'scaleX(' + nitro.toFixed(3) + ')';
        var nbtn = ui.querySelector('.pad .n'); if (nbtn) nbtn.classList.toggle('on', nitroOn);
        var Dr = ui.querySelector('.dir'); if (Dr) Dr.classList.toggle('near', dist < 45);
        var B = ui.querySelector('#gmB'); if (B) { var s = ''; for (var j = 0; j < GOAL; j++) s += '<i style="display:inline-block;width:11px;height:16px;margin-right:3px;border-radius:2px;vertical-align:-3px;background:' + (j < got ? '#' + BOOKC[j].toString(16).padStart(6, '0') : '#d5dde1') + '"></i>'; B.innerHTML = '책 ' + s + ' <span class="sc">' + score.toLocaleString('ko-KR') + '</span>' + (combo > 1 && (lastNow - lastCatch) / 1000 < COMBO_T ? ' <span class="combo">×' + combo + '</span>' : ''); }
        var T = ui.querySelector('#gmT'); if (T) { T.textContent = fmt(left); T.classList.toggle('low', left < 10); }
        var Dd = ui.querySelector('#gmD'); if (Dd) Dd.textContent = '책벌레까지 ' + Math.round(dist) + ' m';
        var A = ui.querySelector('#gmA'); if (A) { var ang = wrap(Math.atan2(v2.y - by, v2.x - bx) - camH); A.style.transform = 'rotate(' + (-ang * 180 / Math.PI) + 'deg)'; }
      }
      if (popT > 0) { popT -= dt; if (popT <= 0) { var p = ui.querySelector('#gmP'); if (p) p.classList.remove('show'); } }
      // 버스 반짝임(쫓는 중 꼬리표)·책벌레 깜빡임(잠깐 못 잡음)
      worm.visible = !(safe > 0 && state === 'play' && Math.floor(now / 120) % 2 === 0);
      arrow.material.opacity = state === 'play' ? 1 : .0;
      if (flyT > 0) { flyT -= dt; var k = 1 - flyT / .7; fly.position.lerpVectors(flyFrom, bus.position, k); fly.position.y += Math.sin(k * Math.PI) * 12 + 4; fly.rotation.y += dt * 9; if (flyT <= 0) fly.visible = false; }
      if (spT > 0) { spT -= dt; for (var q = 0; q < SP; q++) { spVel[q * 3 + 1] -= 30 * dt; spPos[q * 3] += spVel[q * 3] * dt; spPos[q * 3 + 1] += spVel[q * 3 + 1] * dt; spPos[q * 3 + 2] += spVel[q * 3 + 2] * dt; } spG.attributes.position.needsUpdate = true; spM.opacity = Math.max(0, spT); }
      if (snd) { var sp = state === 'play' ? (nitroOn ? SPD.nitro : SPD.bus) : 0; snd.eng.frequency.value += ((sp ? 45 + sp * 2.6 : 40) - snd.eng.frequency.value) * Math.min(1, dt * 4); snd.eg.gain.value = muted ? 0 : (state === 'play' ? (nitroOn ? .07 : .04) : state === 'count' ? .02 : 0); }
      var fz = fov0 + (nitroOn ? 14 : 0); if (Math.abs(C.fov - fz) > .05) { C.fov += (fz - C.fov) * Math.min(1, dt * 5); C.updateProjectionMatrix(); }
      placeAll(dt, false); camera(dt, false);
      if (shake > 0) { shake -= dt; var a = shake * 5; C.position.x += (Math.random() - .5) * a; C.position.y += (Math.random() - .5) * a; C.position.z += (Math.random() - .5) * a; }
      items.forEach(function (o) { if (o.m.visible) { o.m.rotation.y += dt * 2; o.m.position.y = Y + 3 + Math.sin(lastNow / 300 + o.n) * .7; } });
    }

    function quit() {
      if (!window.DioGame.running) return;
      window.DioGame.running = false; state = 'off'; window.DioGame.dbg = null;
      G.gameTick = null; ac.abort();
      world.remove(grp);
      bag.forEach(function (x) { try { x.dispose(); } catch (e) {} }); bag.length = 0;
      N = null; D_ = null; trail = null;
      ui.remove(); st.remove(); document.body.classList.remove('gaming');
      O.enabled = saved.en; O.minDistance = saved.min; O.maxPolarAngle = saved.mp; C.fov = fov0; C.updateProjectionMatrix();
      if (snd) { try { snd.eng.stop(); snd.c.close(); } catch (e) {} snd = null; } items = null;
      C.position.copy(saved.p); O.target.copy(saved.t); O.update();
      var gb = document.getElementById('gameBtn'); if (gb) gb.focus();
    }
    reset(); placeAll(0, true); camera(0, true);
    G.gameTick = tick; intro();
    window.DioGame.quit = quit; window.DioGame._play = play;
    window.DioGame.dbg = function () { var a = { x: 0, y: 0 }, b = { x: 0, y: 0 }; posOf(P, a); posOf(W, b); return { got: got, safe: safe, left: left, state: state, score: score, nitro: nitro, dist: Math.hypot(a.x - b.x, a.y - b.y), nodes: N.length }; };
  }
  window.DioGame = { _t: { buildGraph: buildGraph, dijkstra: dijkstra }, start: start, running: false, quit: function () {} };
})();
