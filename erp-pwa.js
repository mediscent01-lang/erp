/* SHIFTI ERP 설치형 앱(PWA) 연결 — 2026-12-14
   1) 서비스 워커 등록: 인터넷이 끊겼을 때 안내 화면만 담당한다(sw.js). ERP 화면·데이터는 저장하지 않는다.
   2) 설치할 수 있는 기기에서만 「앱으로 설치」 버튼을 보여준다(왼쪽 메뉴 맨 아래, 휴대폰은 상단 줄 아래 한 줄 안내, 로그인 창).
      화면을 덮는 창은 자동으로 띄우지 않는다.
   되돌리려면 index.html 의 PWA 묶음과 이 파일을 부르는 줄을 지운다. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.document || !window.navigator) return;
  var doc = window.document, nav = window.navigator;
  var deferred = null;          // 브라우저가 건네준 설치 창(안드로이드·PC 크롬/엣지/삼성 인터넷)
  var BTN_ID = 'pwa-install-btn', LOGIN_BTN_ID = 'pwa-install-login', GUIDE_ID = 'pwa-ios-guide';
  var STRIP_ID = 'pwa-install-strip', STRIP_KEY = 'shifti_pwa_strip_hidden_until';

  function isStandalone() {
    try {
      return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || nav.standalone === true;
    } catch (e) { return false; }
  }
  function isIOS() {
    var ua = nav.userAgent || '';
    return /iphone|ipad|ipod/i.test(ua) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  }
  function canInstall() { return !isStandalone() && (!!deferred || isIOS()); }

  /* ---------- 서비스 워커 ---------- */
  function registerWorker() {
    if (!('serviceWorker' in nav)) return;
    var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
    if (window.location.protocol !== 'https:' && !local) return;
    nav.serviceWorker.register('sw.js').catch(function (e) {
      if (window.console) console.warn('[PWA] 서비스 워커 등록 실패', e);
    });
  }

  /* ---------- 아이폰·아이패드 안내 ---------- */
  function showIOSGuide() {
    if (doc.getElementById(GUIDE_ID)) return;
    var d = doc.createElement('div');
    d.id = GUIDE_ID;
    d.setAttribute('role', 'dialog');
    d.setAttribute('aria-modal', 'true');
    d.setAttribute('aria-label', '앱 설치 방법');
    d.style.cssText = 'position:fixed;inset:0;z-index:10001;display:flex;align-items:center;justify-content:center;background:rgba(15,23,42,.72);padding:20px;box-sizing:border-box';
    d.innerHTML = '<div style="background:#fff;border-radius:16px;padding:26px 24px;width:100%;max-width:320px;font-family:Pretendard,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.4)">'
      + '<div style="font-size:16px;font-weight:900;color:#0f172a;margin-bottom:12px">홈 화면에 앱으로 추가</div>'
      + '<ol style="margin:0 0 18px;padding-left:20px;font-size:13px;line-height:1.9;color:#334155">'
      + '<li>화면 아래(또는 위)의 <b>공유 버튼</b>을 누릅니다</li>'
      + '<li><b>「홈 화면에 추가」</b>를 고릅니다</li>'
      + '<li>오른쪽 위 <b>「추가」</b>를 누릅니다</li>'
      + '</ol>'
      + '<button type="button" data-close style="width:100%;background:var(--color-accent,#0d9488);color:#fff;border:0;border-radius:8px;padding:11px;font-size:13px;font-weight:800;cursor:pointer">확인</button>'
      + '</div>';
    d.addEventListener('click', function (ev) {
      if (ev.target === d || (ev.target.hasAttribute && ev.target.hasAttribute('data-close'))) d.remove();
    });
    doc.body.appendChild(d);
    var b = d.querySelector('[data-close]');
    if (b && b.focus) b.focus();
  }

  /* ---------- 설치 ---------- */
  function install() {
    if (deferred) {
      var p = deferred;
      deferred = null;                       // 설치 창은 한 번만 쓸 수 있다
      p.prompt();
      if (p.userChoice && p.userChoice.then) p.userChoice.then(refresh, refresh);
      else refresh();
      return;
    }
    if (isIOS()) showIOSGuide();
  }

  /* ---------- 버튼 놓기 ---------- */
  /* 왼쪽 메뉴 맨 아래 묶음의 첫 줄. 상단 줄은 1280px 폭에서 이미 꽉 차 있어 버튼을 더하면 제목·날짜가 두 줄로 밀린다. */
  function sidebarButton() {
    var aside = doc.querySelector('aside');
    if (!aside) return;
    var b = doc.getElementById(BTN_ID);
    if (!canInstall()) { if (b) b.remove(); return; }
    if (b) return;
    var foot = aside.lastElementChild;
    if (!foot || foot.tagName === 'NAV') return;
    b = doc.createElement('button');
    b.id = BTN_ID;
    b.type = 'button';
    b.title = '이 기기에 SHIFTI ERP를 앱으로 설치합니다';
    b.style.cssText = 'display:block;width:100%;font-size:12px;font-weight:700;color:#fff;background:transparent;border:1px solid rgba(255,255,255,.4);border-radius:4px;padding:6px 0;cursor:pointer';
    b.textContent = '📲 앱으로 설치';
    b.addEventListener('click', install);
    foot.insertBefore(b, foot.firstChild);
  }
  function loginButton() {
    var login = doc.getElementById('sb-login');
    var b = doc.getElementById(LOGIN_BTN_ID);
    if (!login || !canInstall()) { if (b) b.remove(); return; }
    if (b) return;
    var card = login.firstElementChild;
    if (!card) return;
    b = doc.createElement('button');
    b.id = LOGIN_BTN_ID;
    b.type = 'button';
    b.style.cssText = 'width:100%;margin-top:14px;background:#fff;color:var(--color-text-accent,#0f766e);border:1px solid var(--color-accent,#0d9488);border-radius:8px;padding:10px;font-size:12px;font-weight:700;cursor:pointer';
    b.textContent = '📲 이 기기에 앱으로 설치';
    b.addEventListener('click', install);
    card.appendChild(b);
  }
  /* 휴대폰 화면(폭 768px 미만 — ERP 가 메뉴를 접는 기준과 같다)은 왼쪽 메뉴가 숨겨져 있으므로,
     그때만 상단 줄 바로 아래에 한 줄 안내를 둔다.
     화면을 덮지 않고(내용이 한 줄 아래로 밀릴 뿐), × 로 닫으면 30일 동안 다시 나오지 않는다. */
  function stripHidden() {
    try { return Number(window.localStorage.getItem(STRIP_KEY) || 0) > Date.now(); } catch (e) { return false; }
  }
  function isNarrow() { return window.innerWidth < 768; }
  function mobileStrip() {
    var s = doc.getElementById(STRIP_ID);
    var hdr = doc.querySelector('main > header');
    var need = !!hdr && canInstall() && isNarrow() && !stripHidden() && !doc.getElementById('sb-login');
    if (!need) { if (s) s.remove(); return; }
    if (s) return;
    s = doc.createElement('div');
    s.id = STRIP_ID;
    s.style.cssText = 'flex-shrink:0;display:flex;align-items:center;gap:8px;padding:8px 8px 8px 16px;background:var(--color-background-inverted,#0f2a23);color:#fff;font-family:Pretendard,sans-serif;font-size:13px;line-height:1.35';
    var t = doc.createElement('div');
    t.style.cssText = 'flex:1;min-width:0;font-weight:600';
    t.textContent = '홈 화면에 앱으로 추가할 수 있습니다';
    var go = doc.createElement('button');
    go.type = 'button';
    go.style.cssText = 'flex-shrink:0;min-height:40px;padding:0 16px;background:#fff;color:#0f2a23;border:0;border-radius:8px;font-size:13px;font-weight:800;cursor:pointer';
    go.textContent = '설치';
    go.addEventListener('click', install);
    var x = doc.createElement('button');
    x.type = 'button';
    x.setAttribute('aria-label', '설치 안내 닫기');
    x.style.cssText = 'flex-shrink:0;width:40px;height:40px;background:transparent;color:#b9c6c0;border:0;font-size:20px;line-height:1;cursor:pointer';
    x.textContent = '×';
    x.addEventListener('click', function () {
      try { window.localStorage.setItem(STRIP_KEY, String(Date.now() + 30 * 24 * 60 * 60 * 1000)); } catch (e) {}
      refresh();
    });
    s.appendChild(t); s.appendChild(go); s.appendChild(x);
    hdr.insertAdjacentElement('afterend', s);
  }
  function refresh() {
    try { sidebarButton(); loginButton(); mobileStrip(); } catch (e) { /* 버튼은 부가 기능 — ERP 동작을 막지 않는다 */ }
  }

  /* ---------- 시작 ---------- */
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();                      // 브라우저 기본 안내 대신 우리 버튼으로 설치한다
    deferred = e;
    refresh();
  });
  window.addEventListener('appinstalled', function () {
    deferred = null;
    refresh();
    if (typeof window.toast === 'function') { try { window.toast('앱이 설치되었습니다. 홈 화면의 SHIFTI ERP 아이콘으로 여세요.', 'success'); } catch (e) {} }
  });

  function start() {
    registerWorker();
    refresh();
    // 로그인 창은 나중에 만들어지므로 body 에 새로 붙는 요소를 지켜본다
    if (window.MutationObserver && doc.body) {
      try { new MutationObserver(refresh).observe(doc.body, { childList: true }); } catch (e) {}
    }
    // 창 폭이 바뀌면(휴대폰 ↔ PC 화면) 버튼 위치를 다시 정한다
    var timer = null;
    window.addEventListener('resize', function () {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(refresh, 200);
    });
  }
  if (doc.readyState === 'complete') start();
  else window.addEventListener('load', start);

  window.SHIFTI_PWA = { install: install, canInstall: canInstall, isStandalone: isStandalone };
})();
