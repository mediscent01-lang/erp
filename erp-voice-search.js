/* SHIFTI ERP 음성 검색줄 (2026-12-04)
 * 모든 화면 위쪽에 검색줄을 둔다. 🎙 를 누르고 말하면 받아 적어 바로 찾는다.
 *  - "선릿윈도우 30미리 재고" → 제품·원료·포장재·고객·LOT·메뉴를 찾아 재고와 함께 보여준다.
 *    한글 발음(선릿윈도우·아리랑·앤…)은 영문 제품명으로 바꿔 찾는다.
 *  - "이번달 매출 보여줘"처럼 ~알려줘/보여줘/해줘 로 끝나면 AI 업무비서(shiftiRunCommand)로 넘긴다.
 * 데이터는 읽기만 한다.
 */
(function () {
  'use strict';

  /* 한글 발음 → 영문 이름 (공백 없이 비교) */
  var ALIAS = [
    [/(선릿|썬릿|선리트|썬리트)\s*(윈도우|윈도)?/g, 'sunlitwindow'],
    [/시크릿\s*가든|시크릿가든/g, 'secretgarden'],
    [/바이올렛\s*힐|바이올렛힐|바이올릿\s*힐/g, 'violethill'],
    [/어반\s*포레스트|어번\s*포레스트/g, 'urbanforest'],
    [/포기\s*스터디|퍼기\s*스터디|포그\s*스터디/g, 'foggystudy'],
    [/후\s*엠\s*아이|후\s*앰\s*아이|후엠아이|후아마이/g, 'whoami'],
    [/더\s*그레이트|그레이트/g, 'great'],
    [/레드\s*타라|레드타라/g, 'redtara'],
    [/아리랑/g, 'arirang'],
    [/뉴\s*리프|뉴리프/g, 'newleaf'],
    [/제인/g, 'jane'],
    [/룸\s*스프레이|룸스프레이/g, 'roomspray'],
    [/디스커버리/g, 'discovery'],
    [/네이처스\s*브레스|네이처\s*브레스/g, 'naturesbreath'],
    [/에탄올|주정/g, 'ethanol'],
    [/로터스/g, 'lotus'],
    [/글룸\s*우드|글로엄\s*우드|글롬\s*우드/g, 'gloamwood'],
    [/시트러스\s*우디/g, 'citruswoody'],
    [/블루\s*히노키/g, 'bluehinoki'],
    [/아쿠아\s*오렌지/g, 'aquaorange'],
    [/포트레이트\s*레이디/g, 'portraitlady'],
    [/브라이트\s*조이/g, 'brightjoy'],
    [/슈퍼\s*시더/g, 'supercedar'],
    [/(^|\s)(앤|애니|아네|안네)(\s|$)/g, ' anne '],
    [/밀리리터|밀리|미리|엠엘/g, 'ml']
  ];
  /* 검색어에서 뺄 말 */
  var FILLER = /(찾아\s*줘|찾아\s*봐|찾아|검색\s*해\s*줘|검색\s*해|검색|좀)/g;
  /* 맞지 않아도 되는 말 (있으면 좋고 없어도 됨) */
  var SOFT = ['재고', '수량', '몇개', '얼마', '어디', '있어', '남은', '남았어', '현재', '지금', '제품', '원료', '향료'];
  /* 이 말로 끝나면 AI 업무비서에게 넘긴다 */
  var ASK = /(알려\s*줘|보여\s*줘|잡아\s*줘|열어\s*줘|만들어\s*줘|뽑아\s*줘|해\s*줘|계산해|얼마야|몇\s*개야|어때)\s*[?.!]*$/;

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) {
    return String(s || '').toLowerCase().replace(/['’`·\-_\s()[\]/.,]/g, '');
  }
  function fmt(n) { n = Number(n) || 0; return n.toLocaleString('ko-KR'); }

  /* 검색어 → 비교할 낱말 목록 */
  function tokens(q) {
    var s = ' ' + String(q || '').toLowerCase().replace(/[?.!,]/g, ' ') + ' ';
    s = s.replace(FILLER, ' ');
    ALIAS.forEach(function (a) { s = s.replace(a[0], function () { return ' ' + a[1] + ' '; }); });
    var out = [];
    s.split(/\s+/).forEach(function (w) {
      if (!w) return;
      /* "sunlitwindow30ml" 처럼 붙은 말은 글자·숫자 단위로 나눈다 */
      (w.match(/\d+ml|\d+|[a-z']+|[가-힣]+/g) || []).forEach(function (t) {
        t = norm(t); if (t) out.push(t);
      });
    });
    return out;
  }

  function stock(kind, id) {
    try { return typeof window.totalStock === 'function' ? window.totalStock(kind, id) : null; } catch (e) { return null; }
  }

  function candidates() {
    var d = window.db || {}, M = d.master || {}, S = d.stock || {}, out = [];
    /* 완제품: 위치별 전체 수량(불합격 제외) + 출고 가능 수량 */
    var fgt = {};
    (S.FGT_LOT || []).forEach(function (l) {
      if (String(l.status || 'OK').toUpperCase() === 'FAIL') return;
      var k = String(l.productId), loc = l.location || '공장';
      var f = fgt[k] || (fgt[k] = { all: 0, loc: {} });
      f.all += Number(l.remaining) || 0;
      f.loc[loc] = (f.loc[loc] || 0) + (Number(l.remaining) || 0);
    });
    (M.M_PRODUCT || []).forEach(function (p) {
      var f = fgt[String(p.productId)] || { all: 0, loc: {} };
      var ok = stock('FGT', p.productId);
      var locs = Object.keys(f.loc).filter(function (k) { return f.loc[k] > 0; }).map(function (k) { return k + ' ' + fmt(f.loc[k]); }).join('·');
      var sub = (p.code || '') + ' · 재고 ' + fmt(f.all) + '개' + (locs ? ' (' + locs + ')' : '') + (ok != null && ok !== f.all ? ' · 출고가능 ' + fmt(ok) : '');
      out.push({ k: '제품', t: p.name, s: sub, hay: (p.code || '') + ' ' + (p.name || '') + ' ' + (p.spec || ''), go: 'master-product', w: 1 });
    });
    (M.M_RAW || []).forEach(function (r) {
      var st = stock('RAW', r.rawId);
      out.push({ k: '원료', t: r.name, s: (r.code || '') + (st != null ? ' · 재고 ' + fmt(st) + (r.unit ? ' ' + r.unit : '') : ''), hay: (r.code || '') + ' ' + (r.name || '') + ' ' + (r.inci || ''), go: 'master-raw', w: 2 });
    });
    (M.M_PACK || []).forEach(function (r) {
      var st = stock('PACK', r.packId);
      out.push({ k: '포장재', t: r.name, s: (r.code || '') + (st != null ? ' · 재고 ' + fmt(st) : ''), hay: (r.code || '') + ' ' + (r.name || '') + ' ' + (r.spec || ''), go: 'master-pack', w: 3 });
    });
    (M.M_CUSTOMER || []).forEach(function (c) {
      out.push({ k: '고객', t: c.name, s: c.channel || '', hay: (c.name || '') + ' ' + (c.code || '') + ' ' + (c.channel || ''), go: 'master-cust', w: 4 });
    });
    ['RAW_LOT', 'PACK_LOT', 'BULK_LOT', 'FGT_LOT'].forEach(function (key) {
      (S[key] || []).forEach(function (l) {
        if (!l.lotNo) return;
        out.push({ k: 'LOT', t: l.lotNo, s: '잔량 ' + fmt(l.remaining) + ' · ' + (l.status || 'OK') + (l.location ? ' · ' + l.location : ''), hay: l.lotNo, go: key === 'BULK_LOT' ? 'bulk-maturation' : 'stock', w: 5 });
      });
    });
    [].slice.call(document.querySelectorAll('.nav-item[id^="nav-"]')).forEach(function (v) {
      var title = (v.textContent || '').trim().replace(/\s+/g, ' ');
      if (title) out.push({ k: '메뉴', t: title, s: '화면 이동', hay: title, go: v.id.replace(/^nav-/, ''), w: 6 });
    });
    return out;
  }

  function search(q) {
    var tk = tokens(q);
    if (!tk.length) return [];
    var hard = tk.filter(function (t) { return SOFT.indexOf(t) < 0; });
    if (!hard.length) hard = tk;
    var res = [];
    candidates().forEach(function (c) {
      var h = norm(c.hay);
      if (!hard.every(function (t) { return h.indexOf(t) >= 0; })) return;
      var soft = tk.filter(function (t) { return hard.indexOf(t) < 0 && h.indexOf(t) >= 0; }).length;
      res.push({ c: c, score: soft * 10 - c.w });
    });
    res.sort(function (a, b) { return b.score - a.score; });
    return res.slice(0, 30).map(function (r) { return r.c; });
  }

  /* ── 화면 ── */
  function injectStyle() {
    if (document.getElementById('vs-style')) return;
    var s = document.createElement('style');
    s.id = 'vs-style';
    s.textContent =
      '#vs-wrap{position:relative;padding:8px 20px;background:#fff;border-bottom:1px solid #e2e8f0;flex:0 0 auto;z-index:40}' +
      '#vs-row{display:flex;gap:6px;align-items:center;max-width:760px}' +
      '#vs-q{flex:1;min-width:0;border:1px solid #cbd5e1;border-radius:999px;padding:9px 14px;font-size:14px;font-family:inherit;background:#f8fafc}' +
      '#vs-q:focus{outline:none;border-color:#0d9488;background:#fff}' +
      '#vs-mic,#vs-go{flex:0 0 auto;border:0;border-radius:999px;cursor:pointer;font-family:inherit;font-weight:800}' +
      '#vs-mic{width:42px;height:40px;font-size:19px;background:#ccfbf1;color:#0f766e}' +
      '#vs-mic.on{background:#ef4444;color:#fff;animation:vsPulse 1s infinite}' +
      '#vs-go{height:40px;padding:0 16px;font-size:13px;background:#0d9488;color:#fff}' +
      '@keyframes vsPulse{50%{box-shadow:0 0 0 6px rgba(239,68,68,.25)}}' +
      '#vs-msg{font-size:11.5px;color:#64748b;margin-top:5px;max-width:760px;min-height:0}' +
      '#vs-res{position:absolute;left:20px;right:20px;top:100%;max-width:760px;max-height:60vh;overflow:auto;background:#fff;border:1px solid #e2e8f0;border-radius:12px;box-shadow:0 18px 40px rgba(15,23,42,.18);display:none}' +
      '#vs-res.on{display:block}' +
      '#vs-res .r{display:flex;gap:10px;align-items:center;padding:11px 14px;border-bottom:1px solid #f1f5f9;cursor:pointer}' +
      '#vs-res .r:hover{background:#f0fdfa}' +
      '#vs-res .k{font-size:10px;font-weight:800;color:#0f766e;background:#ccfbf1;padding:2px 8px;border-radius:999px;min-width:46px;text-align:center;flex:0 0 auto}' +
      '#vs-res .k.ai{background:#ede9fe;color:#6d28d9}' +
      '#vs-res .t{font-size:13px;font-weight:700;color:#0f172a}' +
      '#vs-res .s{font-size:11.5px;color:#64748b}' +
      '#vs-res .none{padding:14px;font-size:12px;color:#94a3b8}' +
      '@media (max-width:640px){#vs-wrap{padding:8px 10px}#vs-q{font-size:16px}#vs-mic{width:46px;height:44px;font-size:21px}#vs-go{height:44px}#vs-res{left:10px;right:10px}}' +
      '@media print{#vs-wrap{display:none!important}}';
    document.head.appendChild(s);
  }

  function el(id) { return document.getElementById(id); }
  function msg(t) { var m = el('vs-msg'); if (m) m.textContent = t || ''; }

  function render(q, list) {
    var box = el('vs-res'); if (!box) return;
    var html = list.map(function (c, i) {
      return '<div class="r" data-i="' + i + '"><span class="k">' + esc(c.k) + '</span><span><span class="t">' + esc(c.t) + '</span><br><span class="s">' + esc(c.s) + '</span></span></div>';
    }).join('');
    if (!list.length) html = '<div class="none">찾은 항목이 없습니다. 다른 이름이나 LOT 번호로 말해 보세요.</div>';
    if (typeof window.shiftiRunCommand === 'function') {
      html += '<div class="r" data-ai="1"><span class="k ai">AI 비서</span><span><span class="t">「' + esc(q) + '」 AI 업무비서에게 보내기</span><br><span class="s">매출·생산·부족 원료 같은 질문과 요청</span></span></div>';
    }
    box.innerHTML = html;
    box.classList.add('on');
    [].slice.call(box.querySelectorAll('.r')).forEach(function (r) {
      r.onclick = function () {
        if (r.dataset.ai) { ask(q); return; }
        var c = list[Number(r.dataset.i)];
        close();
        if (c && typeof window.goPage === 'function') window.goPage(c.go);
      };
    });
  }
  function close() { var b = el('vs-res'); if (b) b.classList.remove('on'); }

  function ask(q) {
    close();
    if (typeof window.shiftiRunCommand !== 'function') { msg('AI 업무비서가 아직 준비되지 않았습니다. 로그인 후 다시 시도해 주세요.'); return; }
    if (typeof window.goPage === 'function') window.goPage('shifti-ai');
    var inp = el('shifti-command-input'); if (inp) inp.value = q;
    msg('AI 업무비서에게 보냈습니다: ' + q);
    setTimeout(function () { window.shiftiRunCommand(q); }, 150);
  }

  function run(q, fromVoice) {
    q = String(q || '').trim();
    if (!q) { close(); return; }
    if (ASK.test(q) && typeof window.shiftiRunCommand === 'function' && !/찾아/.test(q)) {
      if (fromVoice) { ask(q); return; }
    }
    var list = search(q);
    render(q, list);
    msg(list.length ? list.length + '건 찾음' : '');
  }

  var rec = null;
  function listen() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { msg('이 브라우저는 음성 입력을 지원하지 않습니다. 휴대폰 키보드의 🎤 버튼으로 말해도 됩니다.'); el('vs-q').focus(); return; }
    if (rec) { try { rec.stop(); } catch (e) {} return; }
    rec = new SR();
    rec.lang = 'ko-KR';
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    var finalText = '';
    el('vs-mic').classList.add('on');
    el('vs-mic').textContent = '⏹';
    msg('듣고 있습니다… 말을 마치면 자동으로 찾습니다.');
    rec.onresult = function (e) {
      var t = '';
      for (var i = 0; i < e.results.length; i++) {
        t += e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText = t;
      }
      el('vs-q').value = t;
    };
    rec.onerror = function (e) {
      msg(e.error === 'not-allowed' || e.error === 'service-not-allowed'
        ? '마이크 권한이 꺼져 있습니다. 주소창 자물쇠(또는 ⓘ) → 마이크 → 허용으로 바꿔 주세요.'
        : e.error === 'no-speech' ? '음성이 들리지 않았습니다. 다시 눌러 말해 주세요.'
          : '음성 인식 오류: ' + e.error);
    };
    rec.onend = function () {
      rec = null;
      el('vs-mic').classList.remove('on');
      el('vs-mic').textContent = '🎙';
      var q = (finalText || el('vs-q').value || '').trim();
      if (q) run(q, true);
    };
    try { rec.start(); } catch (e) { rec = null; el('vs-mic').classList.remove('on'); el('vs-mic').textContent = '🎙'; }
  }

  function build() {
    if (el('vs-wrap')) return true;
    var main = el('main-content');
    if (!main || !main.parentNode) return false;
    injectStyle();
    var w = document.createElement('div');
    w.id = 'vs-wrap';
    w.innerHTML =
      '<div id="vs-row">' +
      '<input id="vs-q" type="search" enterkeyhint="search" autocomplete="off" placeholder="🎙 눌러 말하거나 입력 · 예: 선릿윈도우 30 재고" aria-label="ERP 검색">' +
      '<button id="vs-mic" type="button" aria-label="음성으로 검색" onclick="ERPVoiceSearch.listen()">🎙</button>' +
      '<button id="vs-go" type="button" onclick="ERPVoiceSearch.run(document.getElementById(\'vs-q\').value)">찾기</button>' +
      '</div><div id="vs-msg"></div><div id="vs-res" role="listbox"></div>';
    main.parentNode.insertBefore(w, main);
    var q = el('vs-q');
    q.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); run(q.value, false); }
      else if (e.key === 'Escape') close();
    });
    q.addEventListener('input', function () { if (!q.value.trim()) { close(); msg(''); } });
    document.addEventListener('click', function (e) { if (!w.contains(e.target)) close(); });
    return true;
  }

  window.ERPVoiceSearch = { listen: listen, run: run, search: search, tokens: tokens, ask: ask };
  function init() { if (!build()) setTimeout(init, 300); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
