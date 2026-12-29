/* SHIFTI ERP 전성분관리 전체 목록 — 2026-12-29
   예전 화면은 제품을 하나 골라야만 나오고, 그것도 BOM 원료 이름(에탄올+향료)만 이어 붙였다.
   여기서는 db.master.M_FULLCOMP(원료목록 보고에 제출한 품목별 전성분)를 전부 나열한다.
   한 줄 = 한 품목(처방). 용량별 SKU 는 codePrefix + '-10/30/50' 으로 자동 연결한다.
   이 파일에는 성분 데이터를 넣지 않는다(공개 저장소). 읽기 전용이며 저장하지 않는다.
   되돌리려면 index.html 에서 이 파일을 부르는 줄을 지운다. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.document) return;
  var doc = window.document, PAGE = 'dev-fullcomp', BOX = 'fcx-list';

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }
  function master(k) { var d = window.db; return (d && d.master && Array.isArray(d.master[k])) ? d.master[k] : []; }
  function hasPct(i) { return i.pct !== null && i.pct !== undefined && i.pct !== '' && isFinite(Number(i.pct)); }
  function pctText(i) { return hasPct(i) ? String(Number(Number(i.pct).toFixed(5))) : '-'; }

  /* 표시용 순서: 함량 많은 순, 함량을 모르는 성분은 맨 뒤(원래 순서 유지) */
  function labelItems(r) {
    return (r.items || []).map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) {
      var ha = hasPct(a.x), hb = hasPct(b.x);
      if (ha !== hb) return ha ? -1 : 1;
      return (ha ? Number(b.x.pct) - Number(a.x.pct) : 0) || a.i - b.i;
    }).map(function (o) { return o.x; });
  }
  function labelText(r) { return labelItems(r).map(function (x) { return x.name; }).join(', '); }

  function matches(r, p) {
    var m = /^(.+)-(\d+)$/.exec(String(p.code || ''));
    return !!m && m[1].toUpperCase() === String(r.codePrefix || '').toUpperCase();
  }
  function skus(r) { return master('M_PRODUCT').filter(function (p) { return matches(r, p); }); }
  function recordOf(p) { return p ? master('M_FULLCOMP').find(function (r) { return matches(r, p); }) || null : null; }
  /* 원료 배합이 있는데 전성분 기록이 없는 제품 (룸스프레이·디스커버리 세트 등) */
  function missing() {
    return master('M_PRODUCT').filter(function (p) {
      return (p.bom || []).some(function (b) { return b.type === 'RAW'; }) && !recordOf(p);
    });
  }

  function copy(text, msg) {
    var say = function (m, t) { if (typeof window.toast === 'function') window.toast(m, t); };
    if (!window.navigator.clipboard) { say('이 브라우저에서는 복사할 수 없습니다', 'error'); return; }
    window.navigator.clipboard.writeText(text).then(function () { say(msg, 'success'); }, function () { say('복사하지 못했습니다', 'error'); });
  }
  function copyAll() {
    var rows = [['품목', 'SKU', '향료', '전성분(함량순)', '보고일']];
    master('M_FULLCOMP').forEach(function (r) {
      rows.push([r.name, skus(r).map(function (p) { return p.code; }).join(' / '), r.fragrance || '', labelText(r), (r.report || {}).date || '']);
    });
    copy(rows.map(function (a) { return a.join('\t'); }).join('\n'), '전체 전성분 복사 완료 (엑셀에 붙여넣기)');
  }

  function renderList() {
    var page = doc.getElementById('page-' + PAGE); if (!page) return;
    var box = doc.getElementById(BOX);
    if (!box) {
      box = doc.createElement('div'); box.id = BOX; box.className = 'space-y-4';
      var h = page.querySelector('h2');
      page.insertBefore(box, h ? h.nextSibling : page.firstChild);
      box.addEventListener('click', function (ev) {
        var b = ev.target.closest && ev.target.closest('[data-fcx]'); if (!b) return;
        var act = b.getAttribute('data-fcx');
        if (act === 'all') { copyAll(); return; }
        var r = master('M_FULLCOMP').find(function (x) { return String(x.id) === b.getAttribute('data-id'); }); if (!r) return;
        if (act === 'copy') { copy(labelText(r), r.name + ' 전성분 복사 완료'); return; }
        var sel = doc.getElementById('fc-product'), p = skus(r)[0];
        if (sel && p) { sel.value = String(p.productId); window.renderFullComp(); var t = doc.getElementById('fc-result'); if (t && t.scrollIntoView) t.scrollIntoView({ block: 'center' }); }
      });
    }
    var list = master('M_FULLCOMP'), none = missing();
    var total = list.reduce(function (s, r) { return s + (r.items || []).length; }, 0);
    var html = '<div class="card"><div class="card-header" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
      '<h3 class="font-bold text-slate-700 text-sm">전체 전성분 목록 · ' + list.length + '품목 / 성분 ' + total + '행</h3>' +
      (list.length ? '<button type="button" class="btn btn-secondary btn-sm" data-fcx="all">📋 전체 복사</button>' : '') + '</div>' +
      '<div style="overflow-x:auto"><table style="min-width:860px"><thead><tr><th class="pl-3">품목 · SKU</th><th>향료</th><th>전성분 (함량 많은 순)</th>' +
      '<th class="text-center">성분 수</th><th>원료목록 보고</th><th class="pr-3"></th></tr></thead><tbody>';
    html += list.map(function (r) {
      var rep = r.report || {}, s = skus(r);
      return '<tr><td class="pl-3 text-xs" style="vertical-align:top;white-space:nowrap"><b>' + esc(r.name) + '</b><div class="text-slate-500" style="font-size:11px">' +
        (s.length ? s.map(function (p) { return esc(p.code); }).join('<br>') : '연결된 SKU 없음') + '</div></td>' +
        '<td class="text-xs" style="vertical-align:top">' + esc(r.fragrance) + '</td>' +
        '<td class="text-xs" style="vertical-align:top;white-space:normal;line-height:1.7;min-width:280px">' + esc(labelText(r)) +
        (r.labelNote ? '<div style="color:#92400e;font-size:11px;margin-top:3px">라벨 확인: ' + esc(r.labelNote) + '</div>' : '') + '</td>' +
        '<td class="text-center text-xs" style="vertical-align:top">' + (r.items || []).length + '</td>' +
        '<td class="text-xs" style="vertical-align:top;white-space:nowrap">' + (rep.date ? '제출 ' + esc(rep.date) + '<div class="text-slate-500" style="font-size:11px">접수번호 ' + esc(rep.receiptNo || '미입력') + '</div>' : '미보고') + '</td>' +
        '<td class="pr-3" style="vertical-align:top;white-space:nowrap"><button type="button" class="btn btn-secondary btn-sm" data-fcx="copy" data-id="' + esc(r.id) + '">복사</button> ' +
        '<button type="button" class="btn btn-secondary btn-sm" data-fcx="view" data-id="' + esc(r.id) + '">함량</button></td></tr>';
    }).join('') || '<tr><td colspan="6" class="text-center py-4 text-slate-400">등록된 전성분이 없습니다.</td></tr>';
    html += '</tbody></table></div></div>';
    if (none.length) html += '<div class="card p-4 text-xs" style="line-height:1.7"><b>전성분 미등록 제품 ' + none.length + '개</b> · ' +
      none.map(function (p) { return esc(p.name) + ' (' + esc(p.code) + ')'; }).join(', ') + '</div>';
    box.innerHTML = html;
  }

  /* 제품을 고르면: 등록된 전성분이 있으면 그것을, 없으면 예전처럼 BOM 원료를 보여 준다 */
  var bomRender = window.renderFullComp;
  function heading(text) {
    var t = doc.getElementById('tbl-fullcomp'), card = t && t.closest('.card'), h = card && card.querySelector('h3');
    if (h) h.textContent = text;
  }
  window.renderFullComp = function () {
    var sel = doc.getElementById('fc-product'), id = sel && sel.value, out = doc.getElementById('fc-result'), tb = doc.getElementById('tbl-fullcomp');
    if (!out || !tb) return;
    if (!id) { out.innerText = '제품을 선택하세요.'; tb.innerHTML = ''; return; }
    var p = master('M_PRODUCT').find(function (x) { return String(x.productId) === String(id); }), r = recordOf(p);
    if (!r) {
      out.innerText = '(등록된 원료가 없습니다)'; tb.innerHTML = '';
      heading('BOM 상세 (INCI 기준) · 전성분 미등록 제품');
      if (typeof bomRender === 'function') bomRender();
      return;
    }
    heading('성분별 함량 · ' + r.name);
    out.innerText = labelText(r);
    tb.innerHTML = labelItems(r).map(function (x, i) {
      return '<tr><td class="pl-3 text-center">' + (i + 1) + '</td><td class="font-bold text-xs">' + esc(x.name) + '</td><td class="text-xs text-slate-500">' + esc(x.note || '') +
        '</td><td class="text-right mono">' + pctText(x) + (hasPct(x) ? '%' : '') + '</td><td class="text-center">' + (x.allergen ? '<span class="text-orange-500 font-bold">⚠</span>' : '-') +
        '</td><td class="text-center pr-3 text-[10px]">-</td></tr>';
    }).join('');
  };

  function hook() {
    var prev = window.goPage; if (typeof prev !== 'function' || prev.__fullcomp) return;
    var f = function (id) { var out = prev.apply(this, arguments); if (id === PAGE) { try { renderList(); } catch (e) { console.error('[fullcomp]', e); } } return out; };
    Object.keys(prev).forEach(function (k) { f[k] = prev[k]; });
    f.__fullcomp = true; window.goPage = f;
  }
  hook();
  window.addEventListener('load', hook);
  window.ERPFullComp = { render: renderList, labelText: labelText, recordOf: recordOf, missing: missing, version: '1.0.0' };
})();
