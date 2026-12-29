/* SHIFTI ERP 로컬 도구 연결 — 2026-12-29
   왼쪽 메뉴 맨 아래(「전체 메뉴 보기」 버튼 위)에 「업무 대시보드」 항목을 더한다.
   누르면 이 PC에 등록된 mediscent:// 연결 프로그램이 E:\메디센츠\Extensions\dashboard\index.html 을 기본 브라우저로 연다.
   (HTTPS 페이지는 file:// 링크를 바로 열 수 없어서 연결 프로그램을 거친다.)
   연결 프로그램 등록(이 PC에서 한 번): E:\메디센츠\.claude\scripts\20261229_mediscent_프로토콜_등록.ps1
   등록되지 않은 기기(휴대폰·노트북)에서는 1.5초 안에 화면이 다른 창으로 넘어가지 않으면 안내 토스트만 띄운다.
   id 는 nav- 로 시작하지 않는다: 메뉴 정리 스크립트(erp-menu-focus.js)의 「핵심 메뉴만 보기」에서도 숨지 않게.
   되돌리려면 index.html 에서 이 파일을 부르는 줄을 지운다. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.document) return;
  var doc = window.document;
  var ID = 'local-dashboard-link', LABEL_ID = 'local-tools-label';
  var URL = 'mediscent://dashboard';
  var PATH = 'E:\\메디센츠\\Extensions\\dashboard\\index.html';

  function say(m, t) {
    if (typeof window.toast === 'function') { try { window.toast(m, t); return; } catch (e) {} }
    try { window.alert(m); } catch (e) {}
  }

  /* 연결 프로그램이 있으면 브라우저가 "열기" 창을 띄우거나 다른 창으로 넘어가 이 창이 초점을 잃는다.
     아무 일도 없으면(등록 안 된 기기) 안내만 한다. */
  function open(ev) {
    if (ev) { ev.stopPropagation(); ev.preventDefault(); }
    var left = false;
    function gone() { left = true; }
    window.addEventListener('blur', gone);
    doc.addEventListener('visibilitychange', gone);
    window.setTimeout(function () {
      window.removeEventListener('blur', gone);
      doc.removeEventListener('visibilitychange', gone);
      if (!left && !doc.hidden) say('업무 대시보드는 사무실 PC에서만 열립니다 (mediscent:// 연결 프로그램 미등록). 파일: ' + PATH, 'warning');
    }, 1500);
    try { window.location.href = URL; } catch (e) { say('열 수 없습니다: ' + PATH, 'error'); }
  }

  function place() {
    var nav = doc.querySelector('aside nav');
    if (!nav) return;
    var label = doc.getElementById(LABEL_ID), item = doc.getElementById(ID);
    var toggle = doc.getElementById('mf-toggle');            // 메뉴 정리 스크립트의 「전체 메뉴 보기」 버튼은 항상 맨 아래
    var ref = (toggle && toggle.parentNode === nav) ? toggle : null;

    if (!label) {
      label = doc.createElement('div');
      label.id = LABEL_ID;
      label.className = 'nav-label';
      label.textContent = '로컬 도구 · 사무실 PC';
    }
    if (!item) {
      item = doc.createElement('div');
      item.id = ID;
      item.className = 'nav-item';
      item.setAttribute('role', 'link');
      item.tabIndex = 0;
      item.title = '업무 대시보드(' + PATH + ')를 기본 브라우저로 엽니다 — 사무실 PC 전용';
      var ico = doc.createElement('span');
      ico.className = 'w-4 h-4 shrink-0';
      ico.setAttribute('aria-hidden', 'true');
      ico.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;font-size:13px;line-height:1';
      ico.textContent = '📊';
      var txt = doc.createElement('span');
      txt.className = 'nav-item-text';
      txt.textContent = ' 업무 대시보드';
      item.appendChild(ico);
      item.appendChild(txt);
      item.addEventListener('click', open);
      item.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') open(ev); });
    }
    /* 자리가 맞으면 건드리지 않는다(감시가 다시 깨어나 반복되지 않게). 순서: 기존 메뉴 → 라벨 → 항목 → (전체 메뉴 보기) */
    var labelOk = label.parentNode === nav && label.nextElementSibling === item;
    var itemOk = item.parentNode === nav && (ref ? item.nextElementSibling === ref : item.nextElementSibling === null);
    if (labelOk && itemOk) return;
    nav.insertBefore(label, ref);
    nav.insertBefore(item, ref);
  }

  var timer = null;
  function schedule() { if (timer) window.clearTimeout(timer); timer = window.setTimeout(place, 60); }

  function start() {
    place();
    var nav = doc.querySelector('aside nav');
    if (nav && window.MutationObserver) {
      try { new MutationObserver(schedule).observe(nav, { childList: true }); } catch (e) {}
    }
    // 다른 스크립트가 로드 뒤에 메뉴를 다시 짜므로 조금 뒤에 자리를 한 번 더 확인한다
    window.setTimeout(place, 1500);
    window.setTimeout(place, 5000);
  }
  if (doc.readyState === 'complete') start();
  else window.addEventListener('load', start);

  window.SHIFTI_LOCAL_LINKS = { open: open, place: place, url: URL, path: PATH };
})();
