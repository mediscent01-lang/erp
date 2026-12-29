/* SHIFTI ERP 메뉴 정리 (2026-12-02)
 * 1인 운영에 쓰는 핵심 메뉴만 사이드바에 보이고, 나머지는 숨긴다.
 * 숨긴 메뉴는 지워지지 않는다. 사이드바 아래 「전체 메뉴 보기」로 언제든 다시 펼친다.
 * 선택은 이 브라우저에 저장된다(localStorage 'shifti_menu_mode': focus | all).
 */
(function () {
  'use strict';

  var CORE = [
    'dashboard', 'visual-board', 'work-dashboard', 'quick-log',                         // 홈 · 간편 기록(간편 생산)
    'master-raw', 'master-pack', 'master-product',    // 기준정보
    't-goods-in',                                     // 원료·부자재 입고
    't-qc', 'qc-prod',                                // 수입검사 · 완제품 QC
    'stock', 'stock-adj',                             // 재고 현황 · 실사/조정
    't-sale', 'channel-sales',                        // 출고/판매 · 매출 업로드/분석
    'sample',                                         // 샘플
    'oem-quote', 'doc-label',                         // OEM 원가 견적 · 라벨
    'report', 'data-check', 'guide'                   // 백업 · 데이터 점검 · 가이드
  ].map(function (id) { return 'nav-' + id; });

  var KEY = 'shifti_menu_mode';
  var HIDE = 'mf-hidden';

  function mode() {
    try { return localStorage.getItem(KEY) === 'all' ? 'all' : 'focus'; } catch (e) { return 'focus'; }
  }

  function injectStyle() {
    if (document.getElementById('mf-style')) return;
    var s = document.createElement('style');
    s.id = 'mf-style';
    s.textContent = '.' + HIDE + '{display:none!important}' +
      '#mf-toggle{display:block;width:calc(100% - 24px);margin:10px 12px 6px;padding:7px 8px;font-size:11px;font-weight:700;' +
      'color:#5eead4;background:transparent;border:1px dashed #0f766e;border-radius:6px;cursor:pointer;text-align:center}' +
      '#mf-toggle:hover{background:rgba(20,184,166,.08)}';
    document.head.appendChild(s);
  }

  function apply() {
    var nav = document.querySelector('aside nav');
    if (!nav) return;
    var focus = mode() === 'focus';
    var hiddenCount = 0;

    nav.querySelectorAll('.nav-item[id^="nav-"]').forEach(function (el) {
      var hide = focus && CORE.indexOf(el.id) < 0;
      el.classList.toggle(HIDE, hide);
      if (hide) hiddenCount++;
    });

    /* 보이는 메뉴가 하나도 없는 구분 제목은 같이 숨긴다 */
    nav.querySelectorAll('.nav-label').forEach(function (label) {
      var shown = 0;
      var sib = label.nextElementSibling;
      while (sib && !sib.classList.contains('nav-label')) {
        if (sib.classList.contains('nav-item') && !sib.classList.contains(HIDE)) shown++;
        sib = sib.nextElementSibling;
      }
      label.classList.toggle(HIDE, focus && !shown);
      /* 구분 제목 옆 메뉴 개수(접기 기능이 붙인 숫자)를 보이는 개수로 맞춘다 */
      var cnt = label.querySelector('.nose-cnt');
      if (cnt) {
        if (!cnt.hasAttribute('data-mf-all')) cnt.setAttribute('data-mf-all', cnt.textContent);
        var txt = focus ? String(shown) : cnt.getAttribute('data-mf-all');
        if (cnt.textContent !== txt) cnt.textContent = txt;
      }
    });

    var btn = document.getElementById('mf-toggle');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'mf-toggle';
      btn.type = 'button';
      /* 다른 스크립트가 메뉴를 복제·재생성해도 동작하도록 속성으로 연결 */
      btn.setAttribute('onclick', 'ERPMenuFocus.toggle()');
    }
    if (nav.lastElementChild !== btn) nav.appendChild(btn);
    /* 같은 글자를 다시 쓰면 감시(MutationObserver)가 또 깨어나 무한 반복되므로 바뀔 때만 쓴다 */
    var label = focus ? '전체 메뉴 보기 (' + hiddenCount + '개 숨김)' : '핵심 메뉴만 보기';
    if (btn.textContent !== label) btn.textContent = label;
  }

  var timer = null;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(apply, 50);
  }

  function init() {
    injectStyle();
    apply();
    /* 다른 스크립트가 나중에 메뉴를 추가해도(업무도구·문서센터·OEM 견적) 다시 적용 */
    var nav = document.querySelector('aside nav');
    if (nav && window.MutationObserver) {
      new MutationObserver(function (list) {
        for (var i = 0; i < list.length; i++) {
          if (list[i].type === 'childList') { schedule(); return; }
        }
      }).observe(nav, { childList: true, subtree: true });
    }
  }

  function toggle() {
    try { localStorage.setItem(KEY, mode() === 'focus' ? 'all' : 'focus'); } catch (e) {}
    apply();
  }

  window.ERPMenuFocus = { apply: apply, toggle: toggle, core: CORE.slice() };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
