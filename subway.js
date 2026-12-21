// 지하철 열차: 시간표대로 철로 위를 움직인다(실시간 위치 아님, 지연은 반영하지 않음).
// 시간표: 서울 열린데이터광장 역별 열차 시간표(gov-lib-data subway_timetable) → src/prep_subway.py 가 subway_tt_<요일>.json 으로.
// 역 사이 움직임(가속·감속)은 연출. PC 3D 화면과 휴대폰 지도가 함께 쓴다: Subway.start({base}) → Subway.trains() 로 열차별 칸 자리.
(function () {
  'use strict';
  var CARL = 20;
  var R = null, TT = {}, S = { ok: false, on: false, err: null, day: null, src: null }, base = '';
  var off = new URLSearchParams(location.search).get('subway') === 'off';

  function prepRoutes(j) {
    var out = {};
    Object.keys(j.lines).forEach(function (ref) {
      var L = j.lines[ref], D = {};
      Object.keys(L.dirs).forEach(function (d) {
        var r = L.dirs[d], p = r.path, cum = [0];
        for (var i = 2; i < p.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
        D[d] = { p: p, cum: cum, len: cum[cum.length - 1] };
      });
      out[ref] = { name: L.name, colour: L.colour, cars: L.cars, under: L.under, dirs: D };
    });
    return out;
  }
  function at(rt, s) {
    var c = rt.cum, p = rt.p, lo = 0, hi = c.length - 1;
    if (s <= 0) s = 0; if (s >= rt.len) s = rt.len;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; }
    var k = c[hi] > c[lo] ? (s - c[lo]) / (c[hi] - c[lo]) : 0, ax = p[lo * 2], ay = p[lo * 2 + 1], bx = p[hi * 2], by = p[hi * 2 + 1];
    return [ax + (bx - ax) * k, ay + (by - ay) * k, Math.atan2(by - ay, bx - ax)];
  }
  // 한국 시각: [요일 구분 '1' 평일·'2' 토·'3' 일요일(공휴일은 구분 못 함), 그날 0시부터 초]
  function kst(ms) {
    var d = new Date(ms + 9 * 3600e3), dow = d.getUTCDay();
    return [dow === 6 ? '2' : dow === 0 ? '3' : '1', d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds() + d.getUTCMilliseconds() / 1000];
  }
  // 운행 하나의 지금 자리(길 위 거리). 역에 서 있거나 두 역 사이(부드럽게 출발·정차). 운행 밖이면 null
  function posOf(f, t) {
    var n = f.length / 3, A = function (i) { var a = f[i * 3 + 1]; return a >= 0 ? a : f[i * 3 + 2]; }, D = function (i) { var d = f[i * 3 + 2]; return d >= 0 ? d : f[i * 3 + 1]; };
    if (t < A(0) - 1 || t > D(n - 1) + 1) return null;
    for (var i = 0; i < n; i++) {
      if (t <= D(i)) {
        if (t >= A(i) || i === 0) return f[i * 3];
        var t0 = D(i - 1), t1 = A(i), k = t1 > t0 ? (t - t0) / (t1 - t0) : 1;
        k = k * k * (3 - 2 * k);
        return f[(i - 1) * 3] + (f[i * 3] - f[(i - 1) * 3]) * k;
      }
    }
    return null;
  }
  function trains(nowMs) {
    var out = []; if (!R) return out;
    var q = kst(nowMs == null ? Date.now() : nowMs), day = q[0], t = q[1], sets = [[day, t]];
    if (t < 3 * 3600) sets.push([kst((nowMs == null ? Date.now() : nowMs) - 86400e3)[0], t + 86400]); // 자정 넘어 다니는 전날 열차
    sets.forEach(function (st) {
      var tt = TT[st[0]]; if (!tt) { load(st[0]); return; }
      Object.keys(tt.lines).forEach(function (ref) {
        var L = R[ref]; if (!L) return;
        Object.keys(tt.lines[ref]).forEach(function (d) {
          var rt = L.dirs[d]; if (!rt) return;
          tt.lines[ref][d].forEach(function (tr) {
            var s = posOf(tr[3], st[1]); if (s == null) return;
            var cars = [];
            for (var c = 0; c < L.cars; c++) { var sc = s - c * CARL - CARL / 2; if (sc >= 0 && sc <= rt.len) cars.push(at(rt, sc)); }
            if (cars.length) out.push({ id: ref + ':' + tr[0], l: ref, name: L.name, colour: L.colour, under: L.under, x: tr[1], e: tr[2], cars: cars });
          });
        });
      });
    });
    return out;
  }
  var loading = {};
  function load(day) {
    if (loading[day]) return; loading[day] = 1;
    fetch(base + 'subway_tt_' + day + '.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { TT[day] = j; S.ok = true; S.src = j.src; }).catch(function (e) { S.err = String(e); setTimeout(function () { loading[day] = 0; }, 60000); });
  }
  function start(opt) {
    if (off || S.on) return Promise.resolve(S);
    S.on = true; base = (opt && opt.base) || '';
    return fetch(base + 'subway.json').then(function (r) { return r.json(); }).then(function (j) {
      R = prepRoutes(j); S.day = kst(Date.now())[0]; load(S.day); return S;
    }).catch(function (e) { S.err = String(e); return S; });
  }
  window.Subway = { start: start, trains: trains, status: S, enabled: function () { return !off; },
    _prep: prepRoutes, _pos: posOf, _kst: kst, _set: function (routes, day, tt) { R = prepRoutes(routes); TT[day] = tt; S.ok = true; } };
})();
