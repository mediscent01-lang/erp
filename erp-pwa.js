/* SHIFTI ERP 설치형 앱(PWA) 연결 — 2026-12-14
   1) 서비스 워커 등록: 인터넷이 끊겼을 때 안내 화면만 담당한다(sw.js). ERP 화면·데이터는 저장하지 않는다.
   2) 「앱으로 설치」 버튼: 왼쪽 메뉴 맨 아래, 휴대폰은 상단 줄 아래 한 줄 안내, 로그인 창.
      이미 앱으로 열려 있을 때만 숨긴다. 브라우저가 설치 창을 주면 그 창을 띄우고,
      설치 창을 주지 않는 브라우저(앱 안에 들어 있는 브라우저, 아이폰 등)에서는 설치 방법을 안내한다.
      화면을 덮는 창은 자동으로 띄우지 않는다.
   되돌리려면 index.html 의 PWA 묶음과 이 파일을 부르는 줄을 지운다. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.document || !window.navigator) return;
  var doc = window.document, nav = window.navigator;
  var deferred = null;          // 브라우저가 건네준 설치 창(안드로이드·PC 크롬/엣지/삼성 인터넷)
  var BTN_ID = 'pwa-install-btn', LOGIN_BTN_ID = 'pwa-install-login', GUIDE_ID = 'pwa-install-guide';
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
  function isAndroid() { return /android/i.test(nav.userAgent || ''); }
  function canInstall() { return !isStandalone(); }   // 이미 앱으로 열려 있으면 버튼이 필요 없다

  /* ---------- 서비스 워커 ---------- */
  function registerWorker() {
    if (!('serviceWorker' in nav)) return;
    var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
    if (window.location.protocol !== 'https:' && !local) return;
    nav.serviceWorker.register('sw.js').catch(function (e) {
      if (window.console) console.warn('[PWA] 서비스 워커 등록 실패', e);
    });
  }

  /* ---------- 설치 방법 안내 (브라우저가 설치 창을 주지 않을 때) ---------- */
  // 아이폰 공유 버튼 모양(네모에서 화살표가 올라감). 글로만 설명하면 찾기 어려워 그림으로 보여 준다
  var SHARE_ICON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#187f65" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-2px" aria-hidden="true"><path d="M12 15V3"/><path d="M8 7l4-4 4 4"/><path d="M8 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2"/></svg>';

  function guideContent() {
    var host = String(window.location.host || 'erp.mediscent.co.kr').replace(/[^\w.:-]/g, '');
    if (isIOS()) {
      return { title: '아이폰·아이패드에 설치', lead: '', steps: [
        '<b>사파리</b>에서 ' + host + ' 을 엽니다',
        // 사파리는 버전·설정에 따라 공유 버튼 자리가 다르다: 아래 버튼 줄 가운데, 또는 주소창 오른쪽 ⋯ 안
        '<b>공유 아이콘</b> ' + SHARE_ICON + ' 을 누릅니다 — 아이폰은 화면 맨 아래 가운데에 있습니다<br><span style="color:#64748b">없으면 주소창 오른쪽 <b>⋯</b> → <b>「공유」</b>를 누릅니다</span>',
        '목록을 아래로 내려 <b>「홈 화면에 추가」</b> → <b>「추가」</b>를 누릅니다'
      ], note: '버튼 줄이 안 보이면 화면 아래의 작은 주소 글자를 한 번 누르세요.<br>카카오톡·네이버 앱 안에서 연 화면이면 사파리로 다시 열어 주세요.' };
    }
    if (isAndroid()) {
      return { title: '휴대폰에 설치', lead: '이 화면에서는 설치 창을 바로 띄울 수 없습니다.', steps: [
        '<b>크롬</b>이나 <b>삼성 인터넷</b>에서 ' + host + ' 을 엽니다',
        '브라우저 <b>메뉴(⋮ 또는 ≡)</b>를 누릅니다',
        '<b>「앱 설치」</b> 또는 <b>「홈 화면에 추가」</b>를 고릅니다'
      ], note: '카카오톡·네이버 앱 안에서 연 화면이면 크롬으로 다시 열어 주세요.' };
    }
    return { title: 'PC에 설치', lead: '이 창에서는 설치 창을 바로 띄울 수 없습니다.', steps: [
      '<b>크롬</b>이나 <b>엣지</b>에서 ' + host + ' 을 엽니다',
      '주소창 오른쪽 끝의 <b>설치 아이콘</b>을 누릅니다',
      '<b>「설치」</b>를 누릅니다'
    ], note: '아이콘이 없으면 브라우저 메뉴(⋮ 또는 ⋯)에서 「앱으로 설치」를 찾으세요.' };
  }
  function showGuide() {
    if (doc.getElementById(GUIDE_ID)) return;
    var c = guideContent();
    var d = doc.createElement('div');
    d.id = GUIDE_ID;
    d.setAttribute('role', 'dialog');
    d.setAttribute('aria-modal', 'true');
    d.setAttribute('aria-label', '앱 설치 방법');
    d.style.cssText = 'position:fixed;inset:0;z-index:10001;display:flex;align-items:center;justify-content:center;background:rgba(15,23,42,.72);padding:20px;box-sizing:border-box';
    d.innerHTML = '<div style="background:#fff;border-radius:16px;padding:26px 24px;width:100%;max-width:340px;font-family:Pretendard,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.4);word-break:keep-all">'
      + '<div style="font-size:16px;font-weight:900;color:#0f172a;margin-bottom:8px">' + c.title + '</div>'
      + (c.lead ? '<div style="font-size:12.5px;line-height:1.5;color:#64748b;margin-bottom:10px">' + c.lead + ' 아래 순서로 설치하세요.</div>' : '')
      + '<ol style="margin:0 0 12px;padding-left:20px;font-size:13px;line-height:1.9;color:#334155;list-style:decimal">'
      + c.steps.map(function (s) { return '<li>' + s + '</li>'; }).join('')
      + '</ol>'
      + '<div style="font-size:12px;line-height:1.6;color:#64748b;margin-bottom:18px">'
      + (c.note ? c.note + '<br>' : '')
      + '이미 설치했다면 홈 화면(바탕 화면)의 SHIFTI ERP 아이콘으로 여세요.</div>'
      + '<button type="button" data-close style="width:100%;background:var(--color-accent,#0d9488);color:#fff;border:0;border-radius:8px;padding:11px;font-size:13px;font-weight:800;cursor:pointer">확인</button>'
      + '</div>';
    d.addEventListener('click', function (ev) {
      if (ev.target === d || (ev.target.hasAttribute && ev.target.hasAttribute('data-close'))) d.remove();
    });
    d.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') d.remove(); });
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
      return;
    }
    showGuide();
  }

  /* ---------- 버튼 놓기 ---------- */
  /* 왼쪽 메뉴 맨 아래 묶음의 첫 줄. 상단 줄은 1280px 폭에서 이미 꽉 차 있어 버튼을 더하면 제목·날짜가 두 줄로 밀린다.
     글자에 text-xs 를 붙여 두면 메뉴가 좁게 접히는 폭(768~1023px)에서 다른 버튼처럼 글자가 숨고 아이콘만 남는다. */
  /* 메뉴 맨 아래 묶음(div.p-3)을 찾는다. 다른 스크립트가 로드 뒤에 메뉴 항목을 옮기므로
     "마지막 자식"으로 찾으면 엉뚱한 메뉴 항목 안에 들어간다 — 반드시 이 묶음을 직접 찾는다. */
  function sidebarFoot(aside) {
    var kids = aside.children, foot = null;
    for (var i = 0; i < kids.length; i++) {
      if (kids[i].tagName === 'DIV' && kids[i].classList && kids[i].classList.contains('p-3')) foot = kids[i];
    }
    return foot;
  }
  function sidebarButton() {
    var aside = doc.querySelector('aside');
    if (!aside) return;
    var b = doc.getElementById(BTN_ID);
    if (!canInstall()) { if (b) b.remove(); return; }
    var foot = sidebarFoot(aside);
    if (!foot) { if (b) b.remove(); return; }
    if (b) {                                  // 이미 있으면 자리만 확인한다
      if (b.parentNode !== foot) foot.insertBefore(b, foot.firstChild);
      return;
    }
    b = doc.createElement('button');
    b.id = BTN_ID;
    b.type = 'button';
    b.title = '이 기기에 SHIFTI ERP를 앱으로 설치합니다';
    b.setAttribute('aria-label', '앱으로 설치');
    b.style.cssText = 'display:flex;align-items:center;justify-content:center;width:100%;min-height:30px;white-space:nowrap;overflow:hidden;font-weight:700;color:#fff;background:transparent;border:1px solid rgba(255,255,255,.4);border-radius:4px;padding:6px 0;cursor:pointer';
    var ico = doc.createElement('span');
    ico.setAttribute('aria-hidden', 'true');
    ico.style.cssText = 'font-size:13px;line-height:1';
    ico.textContent = '📲';
    var label = doc.createElement('span');
    label.className = 'text-xs';
    label.textContent = ' 앱으로 설치';
    b.appendChild(ico); b.appendChild(label);
    b.addEventListener('click', function (ev) { ev.stopPropagation(); install(); });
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
    var g = doc.getElementById(GUIDE_ID);
    if (g) g.remove();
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
    // 다른 스크립트가 로드 뒤에 메뉴를 다시 짜므로 조금 뒤에 자리를 한 번 더 확인한다
    window.setTimeout(refresh, 1500);
    window.setTimeout(refresh, 5000);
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
