/* SHIFTI ERP 「업무 대시보드」 메뉴 — 2026-12-29 v1.1.0 (12-30: 자료 라이브러리 추가)
   사무실 PC 의 업무 대시보드(E:\메디센츠\Extensions\dashboard\index.html)와 자료 라이브러리(library.html)를 평일 08:25·18:25 루틴이
   gzip + AES-256-GCM 으로 암호화해 GitHub Pages(mediscent01-lang/work-dashboard)에 올린다(20261229_대시보드_웹게시.mjs).
   이 화면은 ERP 로그인 뒤 db.meta.workDashboard.key 로 그 파일을 내려받아 브라우저 안에서 풀어 iframe 에 그린다.
   - 읽기만 한다. ERP 에 아무것도 저장하지 않는다. 키가 ERP 안에 있으므로 로그인한 기기만 볼 수 있다.
   - 메뉴: 「경영 차트판」 바로 아래 「업무 대시보드」. 핵심 메뉴 목록(erp-menu-focus.js CORE)에 'work-dashboard' 가 있어야 보인다.
   - 화면 위 탭으로 대시보드 ↔ 자료 라이브러리를 오간다. 대시보드 안의 「자료 라이브러리」 링크, 라이브러리의 「← 대시보드」 링크도 탭을 바꾼다.
   - 그 밖의 로컬 파일 링크(../ 로 시작, 라이브러리 카드 등)는 웹에서 열 수 없으므로 눌러도 이동하지 않고 안내만 한다. 로컬 그림은 확장자 표시로 바꾼다.
   - 「로컬 파일로」 버튼은 사무실 PC 전용(mediscent://dashboard → 20261229_mediscent_링크열기.ps1).
   되돌리려면 index.html 에서 이 파일을 부르는 줄을 지운다. */
(function () {
'use strict';
if (window.ERPWorkDashboard) return;
const PAGE = 'work-dashboard';
const DEFAULT_URL = 'https://mediscent01-lang.github.io/work-dashboard/dashboard.enc.json';
const LOCAL_URL = 'mediscent://dashboard';
const DOCS = {
  dashboard: { label: '업무 대시보드', file: 'dashboard.enc.json', local: 'mediscent://dashboard' },
  library: { label: '자료 라이브러리', file: 'library.enc.json', local: 'mediscent://library' },
};
let ui = null, current = 'dashboard';
const cache = {};   // doc → { html, info }
const loading = {}; // doc → true

/* ---------- 복호화 ---------- */
function b64(s) { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
async function gunzip(u8) {
  if (typeof DecompressionStream !== 'function') throw new Error('이 브라우저는 압축 해제를 지원하지 않습니다 (iOS 16.4 이상, 최신 크롬·엣지 필요)');
  const s = new Response(u8).body.pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
async function decrypt(pack, keyB64) {
  if (!pack || pack.alg !== 'A256GCM') throw new Error('알 수 없는 파일 형식');
  if (!window.crypto || !crypto.subtle) throw new Error('이 브라우저는 복호화를 지원하지 않습니다 (HTTPS·최신 브라우저 필요)');
  const key = await crypto.subtle.importKey('raw', b64(keyB64), { name: 'AES-GCM' }, false, ['decrypt']);
  let plain;
  try { plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(pack.iv), tagLength: 128 }, key, b64(pack.ct))); }
  catch (e) { throw new Error('키가 맞지 않습니다. 사무실 PC 에서 대시보드 키를 다시 등록하세요'); }
  if (pack.gz) plain = await gunzip(plain);
  const TD = window.TextDecoder || (typeof TextDecoder === 'function' ? TextDecoder : null);
  if (!TD) throw new Error('TextDecoder 없음');
  return new TD().decode(plain);
}

/* 대시보드·라이브러리 HTML 을 iframe 용으로 손본다: 로컬 파일 링크는 이동하지 않게, 서로 가는 링크는 탭 전환, 나머지 링크는 새 탭 */
function prepare(html) {
  html = html.replace(/href="((?:\.\.?\/|[^"]*\.(?:html|md|csv|json|xlsx|pdf))(?:[^"]*)?)"/g, function (m, h) {
    if (/^(https?:|mailto:|#|javascript:|mediscent:)/i.test(h)) return m;
    return 'href="#" data-local="' + h + '"';
  });
  /* 안에 끼워 넣는 로컬 화면(AI 사무실 등)은 웹에 없으므로 안내 화면으로 바꾼다. srcdoc 이 있으면 src 는 무시된다 */
  const notice = function (src) {
    return "<p style='font:14px/1.7 sans-serif;color:#b7c4bd;background:#111214;margin:0;height:100vh;display:grid;place-items:center;text-align:center'>이 화면은 사무실 PC 에서만 보입니다<br><small style='color:#7d818b'>" + src.replace(/[<>&\"']/g, '') + "</small></p>";
  };
  html = html.replace(/(<iframe\b[^>]*?)\s(data-src|src)="(\.\.?\/[^"]*)"/g, function (m, pre, attr, src) {
    return pre + ' ' + attr + '="about:blank" srcdoc="' + notice(src) + '"';
  });
  const inject = '<base target="_blank"><script>' +
    'document.addEventListener("click",function(e){var a=e.target&&e.target.closest?e.target.closest("a[href]"):null;if(!a)return;' +
      'var h=a.getAttribute("data-local")||a.getAttribute("href")||"";if(/^(https?:|mailto:|#|javascript:|mediscent:)/i.test(h)&&!a.hasAttribute("data-local"))return;' +
      'e.preventDefault();e.stopPropagation();var n=h.replace(/[?#].*$/,"");' +
      'if(/(^|\\/)library\\.html$/.test(n)){parent.postMessage({shiftiDoc:"library"},"*");return}' +
      'if(/^(\\.\\/)?index\\.html$/.test(n)){parent.postMessage({shiftiDoc:"dashboard"},"*");return}' +
      'var s=h;try{s=decodeURIComponent(h)}catch(x){}alert("사무실 PC 에서만 열리는 파일입니다:\\n"+s)},true);' +
    'document.addEventListener("error",function(e){var t=e.target;if(!t||t.tagName!=="IMG")return;var s=t.getAttribute("src")||"";' +
      'if(/^(https?:|data:|blob:)/i.test(s))return;var x=document.createElement("span");x.className="x";x.textContent=(s.match(/\\.([a-z0-9]{2,5})(?:[?#].*)?$/i)||[,"IMG"])[1].toUpperCase();t.replaceWith(x)},true);' +
    '<\/script>';
  if (/<head[^>]*>/i.test(html)) html = html.replace(/<head[^>]*>/i, function (m) { return m + inject; });
  else html = inject + html;
  return html;
}

/* ---------- 설정(키·주소) ---------- */
function settings() {
  const d = window.db; const w = d && d.meta && d.meta.workDashboard;
  if (!w || !w.key) return null;
  const url = String(w.url || DEFAULT_URL);
  const base = url.replace(/[^/]*$/, '');
  const urls = { dashboard: url, library: String(w.libraryUrl || base + DOCS.library.file) };
  return { key: String(w.key), url: url, urls: urls };
}
function waitReady(ms) {
  return new Promise(function (res) {
    const t0 = Date.now();
    (function tick() {
      const rt = window.ERPRuntime;
      if (window.db && window.db.meta && (!rt || !rt.state || rt.state.ready)) return res(true);
      if (Date.now() - t0 > ms) return res(false);
      setTimeout(tick, 300);
    })();
  });
}

/* ---------- 화면 ---------- */
const $ = (id) => document.getElementById(id);
function status(msg, kind) {
  if (!ui) return;
  ui.status.textContent = msg;
  ui.status.style.color = kind === 'err' ? '#b91c1c' : kind === 'ok' ? '#15803d' : '#64748b';
}
function ensureNav() {
  if ($('nav-' + PAGE)) return;
  const ref = $('nav-visual-board') || $('nav-dashboard');
  if (!ref || !ref.parentNode) return;
  const n = document.createElement('div');
  n.id = 'nav-' + PAGE; n.className = 'nav-item'; n.setAttribute('onclick', "goPage('" + PAGE + "')");
  n.innerHTML = '<i data-lucide="layout-grid" class="w-4 h-4 shrink-0"></i> 업무 대시보드';
  ref.parentNode.insertBefore(n, ref.nextSibling);
  try { if (window.lucide && lucide.createIcons) lucide.createIcons(); } catch (e) {}
}
function ensurePage() {
  if (ui) return true;
  const ref = $('page-dashboard');
  if (!ref || !ref.parentNode) return false;
  const s = document.createElement('section');
  s.id = 'page-' + PAGE; s.className = 'page-section space-y-3';
  s.innerHTML =
    '<div class="flex items-center justify-between flex-wrap gap-2">' +
      '<div class="flex items-center gap-3 flex-wrap">' +
        '<h2 class="text-lg font-black text-slate-800">업무 대시보드</h2>' +
        '<div id="wd-tabs" class="flex gap-1" role="tablist">' +
          '<button type="button" data-doc="dashboard" class="btn btn-sm btn-primary" role="tab" aria-selected="true">대시보드</button>' +
          '<button type="button" data-doc="library" class="btn btn-sm btn-secondary" role="tab" aria-selected="false">자료 라이브러리</button>' +
        '</div>' +
      '</div>' +
      '<div class="flex gap-2 flex-wrap">' +
        '<button id="wd-reload" type="button" class="btn btn-secondary btn-sm" title="GitHub 에 올라온 최신본을 다시 내려받습니다">🔄 새로고침</button>' +
        '<button id="wd-popout" type="button" class="btn btn-secondary btn-sm" title="지금 보는 화면만 새 탭에 크게 엽니다">↗ 새 창으로</button>' +
        '<button id="wd-local" type="button" class="btn btn-secondary btn-sm" title="사무실 PC 전용: 원본 파일을 기본 브라우저로 엽니다">💻 로컬 파일로</button>' +
      '</div></div>' +
    '<p id="wd-status" class="text-xs text-slate-500">불러오는 중…</p>' +
    '<iframe id="wd-frame" title="업무 대시보드" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-modals" ' +
      'style="width:100%;height:calc(100vh - 190px);min-height:520px;border:1px solid #e2e8f0;border-radius:8px;background:#fff"></iframe>';
  ref.parentNode.appendChild(s);
  ui = { section: s, status: s.querySelector('#wd-status'), frame: s.querySelector('#wd-frame'), tabs: s.querySelector('#wd-tabs') };
  s.querySelector('#wd-reload').addEventListener('click', function () { load(current, true); });
  s.querySelector('#wd-popout').addEventListener('click', popout);
  s.querySelector('#wd-local').addEventListener('click', function () { try { window.location.href = DOCS[current].local || LOCAL_URL; } catch (e) {} });
  ui.tabs.addEventListener('click', function (e) { const b = e.target.closest('button[data-doc]'); if (b) show(b.getAttribute('data-doc')); });
  window.addEventListener('message', function (e) {
    if (!ui || e.source !== ui.frame.contentWindow) return;
    const d = e.data && e.data.shiftiDoc;
    if (DOCS[d]) show(d);
  });
  return true;
}
function paintTabs() {
  if (!ui) return;
  ui.tabs.querySelectorAll('button[data-doc]').forEach(function (b) {
    const on = b.getAttribute('data-doc') === current;
    b.classList.toggle('btn-primary', on); b.classList.toggle('btn-secondary', !on); b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
}
function paintStatus(doc) {
  const c = cache[doc]; if (!c) return;
  status(DOCS[doc].label + ' · 생성 ' + c.info.generated + ' · 게시 ' + c.info.published + ' · ' + Math.round(c.info.bytes / 1024) + ' KB · 평일 08:25·18:25 갱신', 'ok');
}
function show(doc) {
  if (!DOCS[doc] || !ensurePage()) return;
  current = doc; paintTabs();
  if (cache[doc]) { ui.frame.setAttribute('srcdoc', cache[doc].html); paintStatus(doc); }
  else load(doc, false);
}
function popout() {
  const c = cache[current];
  if (!c) { status('먼저 불러온 뒤 새 창으로 열 수 있습니다', 'err'); return; }
  try {
    const u = URL.createObjectURL(new Blob([c.html], { type: 'text/html;charset=utf-8' }));
    const w = window.open(u, '_blank');
    if (!w) status('팝업이 막혔습니다. 브라우저에서 팝업을 허용해 주세요', 'err');
    setTimeout(function () { try { URL.revokeObjectURL(u); } catch (e) {} }, 60000);
  } catch (e) { status('새 창 열기 실패: ' + e.message, 'err'); }
}
async function load(doc, force) {
  doc = DOCS[doc] ? doc : current;
  if (!ensurePage() || loading[doc]) return;
  if (cache[doc] && !force) { if (doc === current) show(doc); return; }
  loading[doc] = true;
  try {
    status('ERP 설정을 읽는 중…');
    if (!(await waitReady(15000))) throw new Error('ERP 자료를 아직 못 읽었습니다. 로그인 상태를 확인하고 새로고침하세요');
    const cfg = settings();
    if (!cfg) throw new Error('ERP 에 대시보드 키가 없습니다. 사무실 PC 에서 20261229_대시보드_웹키_ERP등록.mjs 를 한 번 실행하세요');
    const url = cfg.urls[doc];
    status(DOCS[doc].label + '를 내려받는 중…');
    const r = await fetch(url + (url.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error(DOCS[doc].label + ' 내려받기 실패 (' + r.status + '). 아직 게시되지 않았거나 주소가 바뀌었습니다');
    const pack = await r.json();
    status('푸는 중…');
    const html = await decrypt(pack, cfg.key);
    cache[doc] = { html: prepare(html), info: { generated: pack.generated || '', published: pack.published || '', bytes: pack.bytes || html.length } };
    if (doc === current) { ui.frame.setAttribute('srcdoc', cache[doc].html); paintStatus(doc); }
  } catch (e) {
    console.error('[work-dashboard]', doc, e);
    status(e.message || String(e), 'err');
  } finally { loading[doc] = false; }
}
function open() { if (!ensurePage()) return; show(current); }
function hook() {
  const prev = window.goPage;
  if (typeof prev !== 'function' || prev.__workDashboard) return;
  const f = function (id) { const r = prev.apply(this, arguments); if (id === PAGE) { try { open(); } catch (e) { console.error(e); } } return r; };
  Object.keys(prev).forEach(function (k) { f[k] = prev[k]; });
  f.__workDashboard = true; window.goPage = f;
}
window.ERPWorkDashboard = { open: open, show: show, load: load, decrypt: decrypt, prepare: prepare, docs: DOCS, version: '1.1.0', url: DEFAULT_URL };
function boot() { ensureNav(); ensurePage(); hook(); [800, 2000, 4000, 8000].forEach(function (t) { setTimeout(function () { ensureNav(); ensurePage(); hook(); }, t); }); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
