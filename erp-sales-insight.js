/* ═══════════════════════════════════════════════════════
 * 매출분석 세분화 (2026-12-16) — erp-patch.js 매출분석 화면 위에 덧씌운다
 *  · KPI: 총매출 / 매장 / 온라인 / B2B·기타 / 판매수량 / 건당 평균
 *  · 매출 구성: 채널 그룹 → 세부 채널, 제품군 막대 (색으로 구분)
 *  · 채널별: 매장·온라인·B2B 묶음, 채널마다 많이 팔린 제품
 *  · 제품별: 제품 / 향 / 제품군 보기 전환, 제품마다 매장·온라인 나눠 보기
 *  · 월별: 채널 그룹 누적 막대 + 표
 * 데이터는 읽기만 한다 (저장 없음).
 * ═══════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var VER = '1.0.0';

  var GROUPS = [
    { key: '매장', color: '#187f65', soft: '#dcf3ea', ink: '#0f5a46' },
    { key: '온라인', color: '#2563eb', soft: '#dbeafe', ink: '#1e40af' },
    { key: 'B2B·기타', color: '#c8963e', soft: '#f8edd9', ink: '#8a5a12' }
  ];
  var GCOL = {}; GROUPS.forEach(function (g) { GCOL[g.key] = g; });

  var CH_COLOR = {
    '인사동 매장': '#187f65', '팝업·협업': '#5fae8f', '매장 온라인 예약': '#93c5fd',
    '카카오 선물하기': '#f2b705', '스마트스토어': '#16a34a', 'W컨셉': '#111827', '자사몰': '#2563eb',
    '도매(B2B)': '#c8963e', '미지정': '#94a3b8'
  };
  var CAT = [
    ['향수 10ml', '#38bdf8'], ['향수 30ml', '#187f65'], ['향수 50ml', '#7c3aed'], ['디스커버리 세트', '#db2777'],
    ['룸스프레이', '#f59e0b'], ['사쉐', '#e879f9'], ['키링', '#64748b'], ['클래스·체험', '#0ea5e9'],
    ['도자기·공예', '#a16207'], ['품목 미지정', '#cbd5e1']
  ];
  var CAT_COLOR = {}; CAT.forEach(function (c) { CAT_COLOR[c[0]] = c[1]; });
  var SCENT = { ANNE: 'AnnE', FOGGY: 'Foggy Study', WHOAMI: 'Who am I', GREAT: 'The Great', REDTARA: 'Red Tara', PIPPI: '말괄량이',
    SG: 'Secret Garden', VH: 'Violet Hill', SW: 'Sunlit Window', UF: 'Urban Forest', ARIRANG: 'Arirang', JANE: 'Jane',
    NEWLEAF: 'New Leaf', DISCOVERY: 'Discovery Set' };
  var CRAFT = /찻잔|컵|다완|다호|유호|접시|단지|호리병|계영배|참외|도자|공예/;

  function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function N(v) { var x = Number(v); return isFinite(x) ? x : 0; }
  function won(n) { return Math.round(n).toLocaleString('ko-KR') + '원'; }
  function man(n) { var v = n / 10000; return (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString('ko-KR'); }
  function pct(a, t) { return t > 0 ? (a / t * 100) : 0; }
  function pf(p) { return (p >= 10 ? p.toFixed(0) : p.toFixed(1)) + '%'; }

  /* ── 판매 한 줄 → 채널 ── */
  var NOTE_CH = [
    [/카카오/, '카카오 선물하기', '온라인'], [/스마트스토어|네이버/, '스마트스토어', '온라인'], [/W컨셉/i, 'W컨셉', '온라인'],
    [/자사몰|카페24|D2C/, '자사몰', '온라인'], [/쿠팡/, '쿠팡', '온라인'], [/팝업|현대백화점|스타필드/, '팝업·협업', '매장'],
    [/도매|B2B/, '도매(B2B)', 'B2B·기타'], [/인사동|쌈지길|매장|리테일|이지포스/, '인사동 매장', '매장']
  ];
  var CUST_CH = { '리테일': ['인사동 매장', '매장'], 'POPUP': ['팝업·협업', '매장'], 'D2C': ['자사몰', '온라인'],
    '카카오': ['카카오 선물하기', '온라인'], 'W컨셉': ['W컨셉', '온라인'], '스마트스토어': ['스마트스토어', '온라인'], 'B2B': ['도매(B2B)', 'B2B·기타'] };
  function chOf(r, custMap) {
    var note = String(r.note || '');
    if (/\]\s*\d{4}-\d{2}\s+온라인\s*\//.test(note)) return { name: '매장 온라인 예약', group: '온라인' };
    var c = custMap[String(r.customerId)];
    if (c) {
      var m = CUST_CH[c.channel];
      if (m) return { name: m[0], group: m[1] };
      return { name: c.name || c.channel || '미지정', group: 'B2B·기타' };
    }
    var mc = note.match(/채널:\s*([^\s/,]+)/); var src = mc ? mc[1] + ' ' + note : note;
    for (var i = 0; i < NOTE_CH.length; i++) if (NOTE_CH[i][0].test(src)) return { name: NOTE_CH[i][1], group: NOTE_CH[i][2] };
    return { name: '미지정', group: 'B2B·기타' };
  }

  /* ── 판매 한 줄 → 제품·향·제품군 ── */
  function noteItem(note) {
    var m = String(note || '').match(/\/\s*([^(\[]+)/);
    return m ? m[1].trim() : '';
  }
  function prdOf(r, prdMap) {
    var p = prdMap[String(r.productId)];
    if (p) {
      var code = String(p.code || '').toUpperCase(), parts = code.split('-'), cat, sk;
      if (/DISCOVERY/.test(code)) cat = '디스커버리 세트';
      else if (/^HS-RS/.test(code)) cat = '룸스프레이';
      else if (/^SC-/.test(code)) cat = '사쉐';
      else if (/KEY/.test(code) || /키링/.test(p.name)) cat = '키링';
      else if (/-10$/.test(code) || /10ml/i.test(p.name)) cat = '향수 10ml';
      else if (/-30$/.test(code) || /30ml/i.test(p.name)) cat = '향수 30ml';
      else if (/-50$/.test(code) || /50ml/i.test(p.name)) cat = '향수 50ml';
      else cat = '품목 미지정';
      if (/^HS-RS/.test(code)) sk = parts[2]; else if (/^SC-/.test(code)) sk = parts[1]; else sk = parts[1];
      var scent = SCENT[sk] || (cat === '키링' ? '키링(향 없음)' : String(p.name).replace(/\s*\d+\s*ml/i, '').trim());
      var name = /^WHOAMI-/i.test(p.name) ? 'Who am I ' + (p.name.match(/\d+ml/i) || [''])[0] : p.name;
      return { name: name, scent: scent, cat: cat };
    }
    var it = noteItem(r.note) || '품목 미지정';
    var cat2 = /클래스|체험/.test(it) ? '클래스·체험' : CRAFT.test(it) ? '도자기·공예' : '품목 미지정';
    var nm = cat2 === '클래스·체험' ? it.replace(/\s+/g, ' ') : cat2 === '도자기·공예' ? it : (it === '시프트아이 판매등록' ? '시프트아이(품목 미지정 판매)' : it);
    return { name: nm, scent: cat2 === '품목 미지정' ? '품목 미지정' : cat2, cat: cat2 };
  }

  function filtered() {
    var from = (document.getElementById('su-filter-from') || {}).value || '';
    var to = (document.getElementById('su-filter-to') || {}).value || '9999-12-31';
    return ((window.db && db.txn && db.txn.T_SALE) || []).filter(function (r) { var d = r.date || ''; return (!from || d >= from) && d <= to; });
  }

  function collect() {
    var custMap = {}; ((db.master && db.master.M_CUSTOMER) || []).forEach(function (c) { custMap[String(c.customerId)] = c; });
    var prdMap = {}; ((db.master && db.master.M_PRODUCT) || []).forEach(function (p) { prdMap[String(p.productId)] = p; });
    return filtered().map(function (r) {
      var c = chOf(r, custMap), p = prdOf(r, prdMap);
      return { r: r, date: r.date || '', amt: N(r.amount), qty: N(r.qty), ch: c.name, grp: c.group, prd: p.name, scent: p.scent, cat: p.cat };
    });
  }

  function agg(rows, keyFn) {
    var m = {};
    rows.forEach(function (x) {
      var k = keyFn(x); var o = m[k] || (m[k] = { key: k, amt: 0, qty: 0, cnt: 0, g: { '매장': 0, '온라인': 0, 'B2B·기타': 0 }, ch: {}, prd: {}, cat: x.cat, grp: x.grp });
      o.amt += x.amt; o.qty += x.qty; o.cnt++; o.g[x.grp] = (o.g[x.grp] || 0) + x.amt;
      o.ch[x.ch] = (o.ch[x.ch] || 0) + x.amt; o.prd[x.prd] = (o.prd[x.prd] || 0) + x.amt;
    });
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return b.amt - a.amt; });
  }

  /* 누적 막대 한 줄 */
  function stackBar(parts, total, height) {
    return '<div class="si-stack" style="height:' + (height || 14) + 'px">' + parts.filter(function (p) { return p.v > 0; }).map(function (p) {
      var w = pct(p.v, total);
      return '<span title="' + h(p.label + ' ' + won(p.v) + ' (' + pf(w) + ')') + '" style="width:' + w + '%;background:' + p.color + '"></span>';
    }).join('') + '</div>';
  }
  function legend(parts, total) {
    return '<div class="si-legend">' + parts.filter(function (p) { return p.v > 0; }).map(function (p) {
      return '<span class="si-leg"><i style="background:' + p.color + '"></i><b>' + h(p.label) + '</b> ' + man(p.v) + '만 <em>' + pf(pct(p.v, total)) + '</em></span>';
    }).join('') + '</div>';
  }
  function dot(color) { return '<i class="si-dot" style="background:' + color + '"></i>'; }
  function chColor(name) { return CH_COLOR[name] || '#94a3b8'; }

  /* ── 화면 틀 보강 ── */
  function ensureFrame() {
    var kpi = document.getElementById('su-channel-kpis');
    if (!kpi) return false;
    kpi.className = 'si-kpis p-4';
    if (!document.getElementById('su-mix')) {
      var mix = document.createElement('div');
      mix.id = 'su-mix'; mix.className = 'si-mix px-4 pb-4';
      kpi.parentNode.insertBefore(mix, kpi.nextSibling);
    }
    var prd = document.getElementById('su-apanel-prd');
    if (prd && !document.getElementById('si-prd-mode')) {
      prd.innerHTML = '<div class="si-toolbar px-4 pt-3 pb-2" id="si-prd-mode">' +
        '<div class="si-seg" role="tablist">' +
        ['prd:제품별', 'scent:향별(용량 합산)', 'cat:제품군별'].map(function (s) { var a = s.split(':'); return '<button data-m="' + a[0] + '" onclick="siPrdMode(\'' + a[0] + '\')">' + a[1] + '</button>'; }).join('') +
        '</div><select id="si-prd-cat" class="input-field" style="width:150px" onchange="siRender()"><option value="">제품군 전체</option>' +
        CAT.map(function (c) { return '<option>' + c[0] + '</option>'; }).join('') + '</select>' +
        '<span class="si-hint">막대 색: ' + GROUPS.map(function (g) { return dot(g.color) + g.key; }).join(' ') + '</span></div>' +
        '<div class="overflow-x-auto"><table class="si-table"><thead id="si-prd-head"></thead><tbody id="si-prd-body"></tbody></table></div>';
    }
    var ch = document.getElementById('su-apanel-ch');
    if (ch && !document.getElementById('si-ch-body')) {
      ch.innerHTML = '<div class="overflow-x-auto"><table class="si-table"><thead><tr>' +
        '<th class="pl-4">채널</th><th class="text-right">건수</th><th class="text-right">수량</th><th class="text-right">매출</th>' +
        '<th class="text-right">건당 평균</th><th style="min-width:160px">비중</th><th class="pr-4">많이 팔린 제품 (매출 순)</th>' +
        '</tr></thead><tbody id="si-ch-body"></tbody></table></div>';
    }
    var mon = document.getElementById('su-apanel-mon');
    if (mon && !document.getElementById('si-mon-chart')) {
      mon.innerHTML = '<div style="height:260px;position:relative"><canvas id="si-mon-chart"></canvas></div>' +
        '<div class="mt-4 overflow-x-auto"><table class="si-table"><thead><tr><th class="pl-4">월</th>' +
        GROUPS.map(function (g) { return '<th class="text-right">' + dot(g.color) + g.key + '</th>'; }).join('') +
        '<th class="text-right">합계</th><th class="text-right">수량</th><th class="text-right pr-4">전월 대비</th></tr></thead><tbody id="si-mon-body"></tbody></table></div>';
    }
    return true;
  }

  var prdMode = 'prd';
  window.siPrdMode = function (m) { prdMode = m; window.siRender(); };

  function renderKpis(rows, total) {
    var g = agg(rows, function (x) { return x.grp; }), gm = {}; g.forEach(function (o) { gm[o.key] = o.amt; });
    var qty = rows.reduce(function (s, x) { return s + x.qty; }, 0);
    var card = function (label, val, unit, color, sub) {
      return '<div class="si-kpi" style="--k:' + color + '"><div class="si-kpi-l">' + label + '</div><div class="si-kpi-v">' + val + '<small>' + unit + '</small></div>' + (sub ? '<div class="si-kpi-s">' + sub + '</div>' : '') + '</div>';
    };
    document.getElementById('su-channel-kpis').innerHTML =
      card('총 매출', man(total), '만원', '#0f2a23', rows.length.toLocaleString() + '건') +
      GROUPS.map(function (gg) { var v = gm[gg.key] || 0; return card(gg.key + ' 매출', man(v), '만원', gg.color, pf(pct(v, total)) + ' 차지'); }).join('') +
      card('판매 수량', qty.toLocaleString(), 'ea', '#7c3aed', '') +
      card('건당 평균', (rows.length ? Math.round(total / rows.length) : 0).toLocaleString(), '원', '#64748b', '');
  }

  function renderMix(rows, total) {
    var el = document.getElementById('su-mix'); if (!el) return;
    if (!rows.length) { el.innerHTML = ''; return; }
    var g = agg(rows, function (x) { return x.grp; });
    var gParts = GROUPS.map(function (gg) { var o = g.find(function (x) { return x.key === gg.key; }); return { label: gg.key, v: o ? o.amt : 0, color: gg.color }; });
    var on = rows.filter(function (x) { return x.grp === '온라인'; }), onT = on.reduce(function (s, x) { return s + x.amt; }, 0);
    var onParts = agg(on, function (x) { return x.ch; }).map(function (o) { return { label: o.key, v: o.amt, color: chColor(o.key) }; });
    var cParts = CAT.map(function (c) { var v = rows.filter(function (x) { return x.cat === c[0]; }).reduce(function (s, x) { return s + x.amt; }, 0); return { label: c[0], v: v, color: c[1] }; })
      .sort(function (a, b) { return b.v - a.v; });
    el.innerHTML =
      '<div class="si-mix-row"><div class="si-mix-h">채널 구성 <span>총 ' + man(total) + '만원</span></div>' + stackBar(gParts, total, 18) + legend(gParts, total) + '</div>' +
      (onT ? '<div class="si-mix-row si-sub"><div class="si-mix-h">' + dot(GCOL['온라인'].color) + '온라인 세부 <span>' + man(onT) + '만원</span></div>' + stackBar(onParts, onT, 12) + legend(onParts, onT) + '</div>' : '') +
      '<div class="si-mix-row"><div class="si-mix-h">제품군 구성</div>' + stackBar(cParts, total, 18) + legend(cParts, total) + '</div>';
  }

  function topList(obj, n) {
    return Object.keys(obj).map(function (k) { return [k, obj[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, n)
      .map(function (a) { return '<span class="si-chip">' + h(a[0]) + ' <b>' + man(a[1]) + '만</b></span>'; }).join('');
  }

  function renderChannels(rows, total) {
    var body = document.getElementById('si-ch-body'); if (!body) return;
    var html = '';
    GROUPS.forEach(function (gg) {
      var sub = rows.filter(function (x) { return x.grp === gg.key; }); if (!sub.length) return;
      var gt = sub.reduce(function (s, x) { return s + x.amt; }, 0), gq = sub.reduce(function (s, x) { return s + x.qty; }, 0);
      html += '<tr class="si-grp" style="--g:' + gg.color + ';--gs:' + gg.soft + ';--gi:' + gg.ink + '"><td class="pl-4">' + dot(gg.color) + gg.key + '</td>' +
        '<td class="text-right">' + sub.length.toLocaleString() + '건</td><td class="text-right">' + gq.toLocaleString() + '</td><td class="text-right">' + won(gt) + '</td>' +
        '<td class="text-right">' + won(sub.length ? gt / sub.length : 0) + '</td><td>' + bar(pct(gt, total), gg.color) + '</td><td class="pr-4"></td></tr>';
      agg(sub, function (x) { return x.ch; }).forEach(function (o) {
        html += '<tr><td class="pl-8">' + dot(chColor(o.key)) + '<b>' + h(o.key) + '</b></td><td class="text-right">' + o.cnt.toLocaleString() + '건</td>' +
          '<td class="text-right">' + o.qty.toLocaleString() + '</td><td class="text-right si-amt">' + won(o.amt) + '</td>' +
          '<td class="text-right si-mute">' + won(o.cnt ? o.amt / o.cnt : 0) + '</td><td>' + bar(pct(o.amt, total), chColor(o.key)) + '</td>' +
          '<td class="pr-4 si-chips">' + topList(o.prd, 3) + '</td></tr>';
      });
    });
    body.innerHTML = html || '<tr><td colspan="7" class="text-center py-5 si-mute">이 기간 매출이 없습니다</td></tr>';
  }
  function bar(p, color) {
    return '<div class="si-bar"><div><span style="width:' + Math.min(100, p) + '%;background:' + color + '"></span></div><b>' + pf(p) + '</b></div>';
  }

  function renderProducts(rows, total) {
    var head = document.getElementById('si-prd-head'), body = document.getElementById('si-prd-body'); if (!body) return;
    document.querySelectorAll('#si-prd-mode [data-m]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-m') === prdMode); });
    var catF = (document.getElementById('si-prd-cat') || {}).value || '';
    var src = catF ? rows.filter(function (x) { return x.cat === catF; }) : rows;
    var st = src.reduce(function (s, x) { return s + x.amt; }, 0);
    var keyFn = prdMode === 'scent' ? function (x) { return x.scent; } : prdMode === 'cat' ? function (x) { return x.cat; } : function (x) { return x.prd; };
    var list = agg(src, keyFn);
    var label = prdMode === 'scent' ? '향' : prdMode === 'cat' ? '제품군' : '제품';
    head.innerHTML = '<tr><th class="pl-4" style="width:34px">#</th><th>' + label + '</th>' + (prdMode === 'cat' ? '' : '<th>제품군</th>') +
      '<th class="text-right">수량</th><th class="text-right">매출</th>' +
      GROUPS.map(function (g) { return '<th class="text-right">' + dot(g.color) + g.key + '</th>'; }).join('') +
      '<th style="min-width:150px">채널 구성</th><th class="text-right pr-4">비중</th></tr>';
    body.innerHTML = list.map(function (o, i) {
      var catName = prdMode === 'cat' ? o.key : src.filter(function (x) { return keyFn(x) === o.key; }).reduce(function (m, x) { m[x.cat] = (m[x.cat] || 0) + x.amt; return m; }, {});
      var catCell = '';
      if (prdMode !== 'cat') {
        var cs = Object.keys(catName).sort(function (a, b) { return catName[b] - catName[a]; });
        catCell = '<td>' + cs.slice(0, 3).map(function (c) { return '<span class="si-cat" style="--c:' + (CAT_COLOR[c] || '#94a3b8') + '">' + h(c) + '</span>'; }).join(' ') + '</td>';
      }
      var parts = GROUPS.map(function (g) { return { label: g.key, v: o.g[g.key] || 0, color: g.color }; });
      var nameCell = prdMode === 'cat' ? '<span class="si-cat" style="--c:' + (CAT_COLOR[o.key] || '#94a3b8') + '">' + h(o.key) + '</span>' : '<b>' + h(o.key) + '</b>';
      return '<tr><td class="pl-4 si-rank' + (i < 3 ? ' top' : '') + '">' + (i + 1) + '</td><td>' + nameCell + '</td>' + catCell +
        '<td class="text-right">' + o.qty.toLocaleString() + '</td><td class="text-right si-amt">' + won(o.amt) + '</td>' +
        GROUPS.map(function (g) { var v = o.g[g.key] || 0; return '<td class="text-right ' + (v ? '' : 'si-zero') + '" style="color:' + (v ? g.ink : '') + '">' + (v ? man(v) + '만' : '–') + '</td>'; }).join('') +
        '<td>' + stackBar(parts, o.amt, 10) + '</td><td class="text-right pr-4"><b>' + pf(pct(o.amt, st)) + '</b></td></tr>';
    }).join('') || '<tr><td colspan="10" class="text-center py-5 si-mute">이 기간 매출이 없습니다</td></tr>';
    if (list.length) {
      body.innerHTML += '<tr class="si-total"><td class="pl-4"></td><td>합계 ' + list.length + '개</td>' + (prdMode === 'cat' ? '' : '<td></td>') +
        '<td class="text-right">' + src.reduce(function (s, x) { return s + x.qty; }, 0).toLocaleString() + '</td><td class="text-right">' + won(st) + '</td>' +
        GROUPS.map(function (g) { var v = src.filter(function (x) { return x.grp === g.key; }).reduce(function (s, x) { return s + x.amt; }, 0); return '<td class="text-right">' + man(v) + '만</td>'; }).join('') +
        '<td></td><td class="text-right pr-4">' + (catF ? pf(pct(st, total)) + ' (전체 중)' : '100%') + '</td></tr>';
    }
  }

  var monChart = null;
  function renderMonthly(rows) {
    var body = document.getElementById('si-mon-body'); if (!body) return;
    var m = {};
    rows.forEach(function (x) { var ym = x.date.slice(0, 7); if (!ym) return; var o = m[ym] || (m[ym] = { ym: ym, t: 0, q: 0, g: {} }); o.t += x.amt; o.q += x.qty; o.g[x.grp] = (o.g[x.grp] || 0) + x.amt; });
    var list = Object.keys(m).sort().map(function (k) { return m[k]; });
    body.innerHTML = list.slice().reverse().map(function (o) {
      var prev = m[prevYm(o.ym)], d = prev && prev.t ? (o.t - prev.t) / prev.t * 100 : null;
      if (o.ym === thisYm()) return monRow(o, '<span class="si-chip">이번 달 진행 중</span>');
      return monRow(o, d == null ? '<span class="si-mute">–</span>' : '<span class="si-delta ' + (d >= 0 ? 'up' : 'down') + '">' + (d >= 0 ? '▲ ' : '▼ ') + Math.abs(d).toFixed(0) + '%</span>');
    }).join('') || '<tr><td colspan="7" class="text-center py-5 si-mute">데이터 없음</td></tr>';
    var cv = document.getElementById('si-mon-chart');
    if (!cv || !window.Chart) return;
    if (monChart) { try { monChart.destroy(); } catch (e) {} }
    monChart = new window.Chart(cv.getContext('2d'), {
      type: 'bar',
      data: { labels: list.map(function (o) { return o.ym; }), datasets: GROUPS.map(function (g) { return { label: g.key, data: list.map(function (o) { return o.g[g.key] || 0; }), backgroundColor: g.color, borderRadius: 3, stack: 's' }; }) },
      options: { responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'top', labels: { font: { size: 12, weight: '600' }, color: '#1f2937' } },
          tooltip: { callbacks: { label: function (c) { return c.dataset.label + ' ' + won(c.parsed.y); } } } },
        scales: { x: { stacked: true, ticks: { color: '#334155', font: { size: 11 } } },
          y: { stacked: true, beginAtZero: true, ticks: { color: '#334155', callback: function (v) { return Math.round(v / 10000).toLocaleString() + '만'; } } } } }
    });
  }
  function monRow(o, deltaHtml) {
    return '<tr><td class="pl-4 mono"><b>' + o.ym + '</b></td>' + GROUPS.map(function (g) { var v = o.g[g.key] || 0; return '<td class="text-right ' + (v ? '' : 'si-zero') + '" style="color:' + (v ? g.ink : '') + '">' + (v ? won(v) : '–') + '</td>'; }).join('') +
      '<td class="text-right si-amt">' + won(o.t) + '</td><td class="text-right">' + o.q.toLocaleString() + '</td><td class="text-right pr-4">' + deltaHtml + '</td></tr>';
  }
  function thisYm() { var t = typeof window.todayISO === 'function' ? window.todayISO() : new Date(Date.now() + 324e5).toISOString().slice(0, 10); return t.slice(0, 7); }
  function prevYm(ym) { var y = +ym.slice(0, 4), mo = +ym.slice(5, 7) - 1; if (mo < 1) { mo = 12; y--; } return y + '-' + String(mo).padStart(2, '0'); }

  var activeTab = 'day';
  window.siRender = function () {
    if (!window.db || !ensureFrame()) return;
    var rows = collect(), total = rows.reduce(function (s, x) { return s + x.amt; }, 0);
    renderKpis(rows, total); renderMix(rows, total); renderChannels(rows, total); renderProducts(rows, total);
    if (activeTab === 'mon') renderMonthly(rows);
  };

  function hook() {
    var orig = window.suRenderChannelAnalysis, origTab = window.suAnalysisTab;
    if (!orig || orig.__si) return !!orig;
    window.suRenderChannelAnalysis = function () {
      try { orig.apply(this, arguments); } catch (e) { console.error(e); }
      try { window.siRender(); } catch (e) { console.error('[sales-insight]', e); }
    };
    window.suRenderChannelAnalysis.__si = true;
    window.suAnalysisTab = function (t) {
      activeTab = t;
      ['day', 'ch', 'prd', 'mon'].forEach(function (k) {
        var p = document.getElementById('su-apanel-' + k); if (p) p.classList.toggle('hidden', k !== t);
        var b = document.getElementById('su-atab-' + k); if (b) b.classList.toggle('active', k === t);
      });
      if (t === 'mon') { try { renderMonthly(collect()); } catch (e) { console.error(e); } }
    };
    window.suAnalysisTab.__orig = origTab;
    var lab = { ch: '채널별', prd: '제품별', mon: '월별 추이' };
    Object.keys(lab).forEach(function (k) { var b = document.getElementById('su-atab-' + k); if (b) b.textContent = lab[k]; });
    return true;
  }
  /* erp-patch.js 가 함수를 늦게 만들 수 있어 몇 번 시도한다 */
  var tries = 0;
  (function wait() { if (hook() || ++tries > 40) return; setTimeout(wait, 250); })();
  window.__ERP_SALES_INSIGHT__ = VER;
})();
