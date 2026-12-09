/**
 * SHIFTI ERP Patch v3.2-fixed
 * 
 * 적용 방법: index.html 의 </body> 태그 바로 앞에 아래 한 줄을 추가하세요.
 * <script src="erp-patch.js"></script>
 * 
 * 수정 내역:
 * 1. loadDB() 데이터 초기화 버그 수정 (Critical)
 * 2. saveDB() Supabase sync 복원 (Critical)
 * 3. 세션 만료 후 로컬 폴백 강화
 * 4. renderAll 안전 실행 래퍼
 * 5. channel-sales 섹션 → 매출 업로드 모듈 통합
 */

(function () {
  'use strict';

  /* 엑셀·업로드 값은 화면에 그리기 전에 HTML 이스케이프 (2026-12-02) */
  const _h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ─────────────────────────────────────────────
   * PATCH 1: loadDB — 완전 재작성
   *   · 로컬 데이터 먼저 적용 → 즉시 UI 사용 가능
   *   · Supabase는 8초 타임아웃 적용
   *   · 빈 응답·실패·타임아웃 어떤 경우에도
   *     _hideLoader() 반드시 호출 (finally 보장)
   *   · window.db 가 null/undefined 일 때 방어
   * ───────────────────────────────────────────── */
  window.loadDB = async function () {
    const rt=window.ERPRuntime;
    const session=await rt.session();
    if(!session){rt.complete(null,'로그인 필요');if(window._hideLoader)window._hideLoader();return false;}
    const key=window.STORAGE_KEY||'shifti_erp_v2';
    let timer;
    try {
      const controller=new AbortController();
      timer=setTimeout(()=>controller.abort(),8000);
      const r=await fetch(window.SB_URL+'/rest/v1/erp_data?id=eq.'+encodeURIComponent(window.SB_ROW||'shifti_erp_main')+'&select=data,updated_at',{
        headers:{apikey:window.SB_KEY,Authorization:'Bearer '+session.access_token},signal:controller.signal
      });
      if(!r.ok)throw new Error('클라우드 조회 실패 HTTP '+r.status);
      const rows=await r.json();
      if(rows.length!==1||!rows[0].data)throw new Error('운영 데이터 행이 없습니다. 자동 생성하지 않습니다.');
      const incoming=rows[0].data;
      const issues=ERPCore.validate(incoming);
      if(issues.some(x=>x.kind==='INVALID_REMAINING'||x.kind==='MISSING_ID'))throw new Error('운영 재고 데이터 오류: 관리자 점검이 필요합니다.');
      /* 기기 사본은 보조 캐시다. 저장공간이 가득 차도 클라우드 불러오기는 막지 않는다 (2026-11-18) */
      try{
        const previous=localStorage.getItem(key);
        if(previous&&previous!==JSON.stringify(incoming))localStorage.setItem(key+'_recovery',previous);
      }catch(e){try{localStorage.removeItem(key+'_recovery');}catch(_){}}
      window.db=incoming;
      try{localStorage.setItem(key,JSON.stringify(incoming));}
      catch(e){console.warn('[SB] 기기 사본 저장 생략:',e.message);try{localStorage.removeItem(key);}catch(_){}}
      const cfg=await fetch(window.SB_URL+'/rest/v1/erp_config?id=eq.doc_config&select=data,updated_at',{
        headers:{apikey:window.SB_KEY,Authorization:'Bearer '+session.access_token},signal:controller.signal
      });
      if(!cfg.ok)throw new Error('회사정보 조회 실패 HTTP '+cfg.status);
      const configs=await cfg.json();
      try{
        if(configs[0]?.data){localStorage.setItem('shifti_doc_cfg',JSON.stringify(configs[0].data));localStorage.setItem('shifti_doc_cfg_at',configs[0].updated_at||'');}
        else {localStorage.removeItem('shifti_doc_cfg');localStorage.removeItem('shifti_doc_cfg_at');}
      }catch(e){console.warn('[SB] 회사정보 기기 사본 저장 생략:',e.message);}
      rt.complete(rows[0].updated_at);
      if(window._setCS)window._setCS('☁️','불러오기 완료');
    } catch(e) {
      rt.complete(null,e.message);
      console.warn('[SB] load:',e.message);
      if(window._setCS)window._setCS('⚠️','불러오기 실패 · 기록 차단');
      return false;
    } finally {clearTimeout(timer);if(window._hideLoader)window._hideLoader();}

    /* ── Step 3: DB 구조 보정 ── */
    const db = window.db;
    if (!db.master)      db.master = {};
    if (!db.stock)       db.stock  = {};
    if (!db.txn)         db.txn    = {};
    if (!db.logs)        db.logs   = [];
    if (!db.costHistory) db.costHistory = [];

    /* master 하위 */
    ['M_RAW','M_PACK','M_PRODUCT','M_CUSTOMER',
     'M_FORMULA','M_MATURATION','M_SAFETY_STOCK','M_SUPPLIER'].forEach(k => {
      if (!Array.isArray(db.master[k])) db.master[k] = [];
    });
    if (!db.master.M_CHANNEL_TAGS || typeof db.master.M_CHANNEL_TAGS !== 'object') {
      db.master.M_CHANNEL_TAGS = {};
    }

    /* stock 하위 */
    ['RAW_LOT','PACK_LOT','BULK_LOT','FGT_LOT'].forEach(k => {
      if (!Array.isArray(db.stock[k])) db.stock[k] = [];
    });

    /* txn 하위 */
    ['T_GOODS_IN','T_BULK','T_BATCH','T_FILL','T_SALE','T_QC','T_ADJ',
     'T_PO','T_SO','T_RETURN','T_CLAIM','T_NCR','T_CAPA',
     'T_PROD_PLAN','T_WORK_ORDER','T_QC_PROD','T_DEV_NOTE'].forEach(k => {
      if (!Array.isArray(db.txn[k])) db.txn[k] = [];
    });

    try { if (typeof window.autoExpireLots  === 'function') window.autoExpireLots(); }  catch(e) {}
    try { if (typeof window.ensureNewTables === 'function') window.ensureNewTables(); } catch(e) {}
  };

  /* ─────────────────────────────────────────────
   * PATCH 2: saveDB - Supabase sync 복원
   *          (2번째 IIFE의 덮어쓰기 문제 수정)
   * ───────────────────────────────────────────── */
  // The suite owns the only cloud save engine. Fail closed if it does not load.
  window.saveDB = function () { return Promise.resolve({ok:false,error:'SAVE_ENGINE_NOT_READY'}); };

  /* ─────────────────────────────────────────────
   * PATCH 3: resetDB - 안전 초기화
   * ───────────────────────────────────────────── */
  window.resetDB = function () { if(window.toast)window.toast('운영 전체 삭제는 관리자 백업·검토가 필요합니다.','error'); return false; };

  /* ─────────────────────────────────────────────
   * PATCH 4: channel-sales 섹션 → 매출 업로드 모듈
   * ───────────────────────────────────────────── */

  function buildSalesUploadSection() {
    const sec = document.getElementById('page-channel-sales');
    if (!sec) return;

    sec.innerHTML = `
<div class="space-y-5">
  <!-- 헤더 -->
  <div class="flex items-center justify-between">
    <h2 class="text-lg font-black text-slate-800">매출 업로드 &amp; 채널별 분석</h2>
    <span class="badge-teal">온라인 · 오프라인 통합</span>
  </div>

  <!-- 업로드 탭 카드 -->
  <div class="card p-5">
    <div class="flex gap-0 border-b border-slate-200 mb-5">
      <button id="su-tab-excel" class="tab-btn active" onclick="suTab('excel')">📊 엑셀 업로드</button>
      <button id="su-tab-image" class="tab-btn" onclick="suTab('image')">📷 이미지 OCR</button>
      <button id="su-tab-manual" class="tab-btn" onclick="suTab('manual')">✏️ 직접 입력</button>
    </div>

    <!-- 엑셀 탭 -->
    <div id="su-panel-excel" class="space-y-4">
      <div class="grid grid-cols-2 gap-3 mb-2">
        <div id="su-ch-online" onclick="suToggleCh(this,'online')"
          class="border rounded-lg p-3 cursor-pointer border-teal-400 bg-teal-50 transition">
          <div class="flex items-center gap-2">
            <span class="text-lg">🌐</span>
            <div><div class="text-xs font-black">온라인</div><div class="text-[10px] text-slate-500">스마트스토어·쿠팡·자사몰</div></div>
            <span class="ml-auto text-teal-500 font-black text-xs">✓</span>
          </div>
        </div>
        <div id="su-ch-offline" onclick="suToggleCh(this,'offline')"
          class="border rounded-lg p-3 cursor-pointer border-slate-200 transition hover:border-slate-400">
          <div class="flex items-center gap-2">
            <span class="text-lg">🏪</span>
            <div><div class="text-xs font-black">오프라인</div><div class="text-[10px] text-slate-500">팝업·백화점·매장</div></div>
            <span class="ml-auto text-slate-300 text-xs">✓</span>
          </div>
        </div>
      </div>
      <div id="su-drop-excel"
        class="border-2 border-dashed border-slate-300 rounded-xl p-10 text-center cursor-pointer hover:border-teal-400 hover:bg-teal-50 transition"
        onclick="document.getElementById('su-file-excel').click()"
        ondragover="event.preventDefault();this.classList.add('border-teal-400','bg-teal-50')"
        ondragleave="this.classList.remove('border-teal-400','bg-teal-50')"
        ondrop="suHandleExcelDrop(event)">
        <div class="text-3xl mb-2">📊</div>
        <div class="font-black text-sm text-slate-700">엑셀 파일을 드래그하거나 클릭해서 선택</div>
        <div class="text-xs text-slate-400 mt-1">날짜·채널·제품명·수량·단가·총액 열 자동 매핑</div>
        <div class="flex justify-center gap-2 mt-3">
          <span class="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-500">.xlsx</span>
          <span class="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-500">.xls</span>
          <span class="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-500">.csv</span>
        </div>
      </div>
      <input type="file" id="su-file-excel" accept=".xlsx,.xls,.csv" class="hidden" onchange="suHandleExcelFile(this)">
      <div id="su-excel-preview" class="hidden space-y-3">
        <div class="flex items-center gap-2">
          <span id="su-fname" class="text-xs px-2 py-1 rounded bg-slate-100 text-slate-600 font-mono"></span>
          <button onclick="suResetExcel()" class="btn btn-secondary btn-sm">초기화</button>
        </div>
        <div id="su-col-map" class="space-y-1"></div>
        <div class="border rounded-lg overflow-hidden">
          <div class="bg-slate-50 px-3 py-2 text-[10.5px] font-bold text-slate-500 flex justify-between">
            <span>미리보기 (상위 5행)</span><span id="su-row-count" class="badge-soft">0행</span>
          </div>
          <div class="overflow-x-auto"><table id="su-preview-tbl" class="w-full text-xs"></table></div>
        </div>
        <div id="su-summary-grid" class="grid grid-cols-3 gap-3"></div>
        <div id="su-status-list" class="space-y-1"></div>
        <div class="flex justify-end gap-2">
          <button id="su-excel-confirm" onclick="suConfirmExcel()" class="btn btn-primary hidden">
            📥 ERP 매출 반영
          </button>
        </div>
      </div>
    </div>

    <!-- 이미지 탭 -->
    <div id="su-panel-image" class="hidden space-y-4">
      <div id="su-drop-img"
        class="border-2 border-dashed border-slate-300 rounded-xl p-10 text-center cursor-pointer hover:border-teal-400 hover:bg-teal-50 transition"
        onclick="document.getElementById('su-file-img').click()"
        ondragover="event.preventDefault();this.classList.add('border-teal-400','bg-teal-50')"
        ondragleave="this.classList.remove('border-teal-400','bg-teal-50')"
        ondrop="suHandleImgDrop(event)">
        <div class="text-3xl mb-2">📷</div>
        <div class="font-black text-sm text-slate-700">영수증·주문내역 이미지 업로드</div>
        <div class="text-xs text-slate-400 mt-1">스마트스토어 캡처, POS 영수증, 판매 스크린샷 등</div>
        <div class="flex justify-center gap-2 mt-3">
          <span class="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-500">.jpg</span>
          <span class="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-500">.png</span>
          <span class="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-500">.webp</span>
        </div>
      </div>
      <input type="file" id="su-file-img" accept="image/*" class="hidden" onchange="suHandleImgFile(this)">
      <div id="su-img-preview" class="hidden space-y-3">
        <img id="su-img-thumb" class="max-h-48 rounded-lg border border-slate-200 mx-auto block" src="" alt="업로드 이미지">
        <div class="flex gap-2">
          <button onclick="suRunOCR()" class="btn btn-primary">🔍 AI 분석</button>
          <button onclick="suResetImg()" class="btn btn-secondary">다시 선택</button>
        </div>
      </div>
      <div id="su-ocr-section" class="hidden space-y-3">
        <div class="bg-slate-50 border border-slate-200 rounded-lg p-3 min-h-14" id="su-ocr-result">
          <div class="flex items-center gap-2 text-slate-400 text-xs">
            <div class="w-3 h-3 border-2 border-slate-300 border-t-teal-500 rounded-full animate-spin"></div>
            AI 분석 중…
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">판매일자</label><input type="date" id="su-ocr-date" class="input-field"></div>
          <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">채널</label>
            <select id="su-ocr-ch" class="input-field">
              <option>스마트스토어</option><option>쿠팡</option><option>자사몰</option>
              <option>팝업스토어</option><option>현대백화점</option><option>기타</option>
            </select>
          </div>
          <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">제품명</label><input id="su-ocr-product" class="input-field" placeholder="제품명"></div>
          <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">수량</label><input type="number" id="su-ocr-qty" class="input-field" placeholder="0" oninput="suCalcOcrTotal()"></div>
          <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">단가 (원)</label><input type="number" id="su-ocr-price" class="input-field" placeholder="0" oninput="suCalcOcrTotal()"></div>
          <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">총액 (원)</label><input id="su-ocr-total" class="input-field bg-slate-50" readonly placeholder="자동 계산"></div>
        </div>
        <div class="flex justify-end gap-2">
          <button onclick="suResetImg()" class="btn btn-secondary">다시 업로드</button>
          <button onclick="suConfirmOCR()" class="btn btn-primary">📥 ERP 매출 반영</button>
        </div>
      </div>
    </div>

    <!-- 직접 입력 탭 -->
    <div id="su-panel-manual" class="hidden space-y-3">
      <div class="grid grid-cols-2 gap-3">
        <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">판매일자</label><input type="date" id="su-m-date" class="input-field"></div>
        <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">채널</label>
          <select id="su-m-ch" class="input-field">
            <option value="스마트스토어">스마트스토어</option><option value="쿠팡">쿠팡</option>
            <option value="자사몰">자사몰 (SHIFTI)</option><option value="팝업스토어">팝업스토어</option>
            <option value="현대백화점">현대백화점</option><option value="스타필드">스타필드</option>
            <option value="도매/B2B">도매/B2B</option><option value="기타">기타</option>
          </select>
        </div>
      </div>
      <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">제품 선택</label>
        <select id="su-m-product" class="input-field"></select>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">수량</label><input type="number" id="su-m-qty" class="input-field" placeholder="0" oninput="suCalcManual()"></div>
        <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">단가 (원)</label><input type="number" id="su-m-price" class="input-field" placeholder="0" oninput="suCalcManual()"></div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">할인 (원)</label><input type="number" id="su-m-disc" class="input-field" placeholder="0" oninput="suCalcManual()"></div>
        <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">순매출 (원)</label><input id="su-m-net" class="input-field bg-slate-50" readonly placeholder="자동 계산"></div>
      </div>
      <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">비고</label><input id="su-m-note" class="input-field" placeholder="주문번호, 고객명 등 (선택)"></div>
      <div class="flex justify-end gap-2">
        <button onclick="suClearManual()" class="btn btn-secondary">초기화</button>
        <button onclick="suConfirmManual()" class="btn btn-primary">📥 ERP 매출 반영</button>
      </div>
    </div>
  </div>

  <!-- 채널별 분석 -->
  <div class="card">
    <div class="card-header">
      <h3 class="font-bold text-slate-700 text-sm">채널별 매출 분석</h3>
      <button onclick="suRenderChannelAnalysis()" class="btn btn-secondary btn-sm">🔄 새로고침</button>
    </div>

    <!-- 기간 필터 -->
    <div class="px-4 pt-3 pb-2 border-b border-slate-100 flex flex-wrap items-center gap-2">
      <span class="text-[10.5px] font-bold text-slate-500">기간</span>
      <input type="date" id="su-filter-from" class="input-field w-36 text-xs">
      <span class="text-slate-300 text-xs">~</span>
      <input type="date" id="su-filter-to" class="input-field w-36 text-xs">
      <div class="flex gap-1 ml-1">
        <button onclick="suSetPeriod(7)"   class="btn btn-secondary btn-sm text-[10.5px]">7일</button>
        <button onclick="suSetPeriod(30)"  class="btn btn-secondary btn-sm text-[10.5px]">30일</button>
        <button onclick="suSetPeriod(90)"  class="btn btn-secondary btn-sm text-[10.5px]">90일</button>
        <button onclick="suSetPeriod(365)" class="btn btn-secondary btn-sm text-[10.5px]">1년</button>
        <button onclick="suSetPeriod(0)"   class="btn btn-secondary btn-sm text-[10.5px]">전체</button>
      </div>
      <button onclick="suRenderChannelAnalysis()" class="btn btn-primary btn-sm ml-auto">조회</button>
    </div>

    <!-- KPI -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-3 p-4" id="su-channel-kpis"></div>

    <!-- 분석 탭 -->
    <div class="flex gap-0 border-b border-slate-200 px-4">
      <button id="su-atab-day" class="tab-btn active text-xs" onclick="suAnalysisTab('day')">일별 매출</button>
      <button id="su-atab-ch"  class="tab-btn text-xs"        onclick="suAnalysisTab('ch')">채널별</button>
      <button id="su-atab-prd" class="tab-btn text-xs"        onclick="suAnalysisTab('prd')">제품별</button>
      <button id="su-atab-mon" class="tab-btn text-xs"        onclick="suAnalysisTab('mon')">월별 추이</button>
    </div>

    <!-- 일별 매출 (2026-12-09): 날짜별 합계, 날짜를 누르면 그날 판매 내역 -->
    <div id="su-apanel-day" class="overflow-x-auto">
      <div class="px-4 pt-2 text-[11px] text-slate-400">날짜를 누르면 그날 판 제품이 펼쳐집니다. 기간은 위에서 바꿉니다.</div>
      <table><thead><tr>
        <th class="pl-4">일자</th><th>요일</th>
        <th class="text-right">판매건수</th><th class="text-right">판매수량</th>
        <th class="text-right">매출합계</th><th class="pr-4">채널</th>
      </tr></thead><tbody id="tbl-daily-sales2"></tbody></table>
    </div>

    <!-- 채널별 테이블 -->
    <div id="su-apanel-ch" class="hidden overflow-x-auto">
      <table><thead><tr>
        <th class="pl-4">채널</th><th>고객수</th>
        <th class="text-right">출고건수</th><th class="text-right">출고수량</th>
        <th class="text-right">매출합계</th><th class="text-right">평균단가</th>
        <th class="text-right pr-4">비중</th>
      </tr></thead><tbody id="tbl-channel-sales2"></tbody></table>
    </div>

    <!-- 제품별 테이블 -->
    <div id="su-apanel-prd" class="hidden overflow-x-auto">
      <table><thead><tr>
        <th class="pl-4">제품</th>
        <th class="text-right">출고건수</th><th class="text-right">출고수량</th>
        <th class="text-right">매출합계</th><th class="text-right">평균단가</th>
        <th class="text-right pr-4">비중</th>
      </tr></thead><tbody id="tbl-product-sales2"></tbody></table>
    </div>

    <!-- 월별 추이 -->
    <div id="su-apanel-mon" class="hidden p-4">
      <div style="height:240px;position:relative"><canvas id="su-monthly-chart"></canvas></div>
      <div class="mt-4 overflow-x-auto">
        <table><thead><tr>
          <th class="pl-4">월</th>
          <th class="text-right">출고건수</th><th class="text-right">출고수량</th>
          <th class="text-right pr-4">매출합계</th>
        </tr></thead><tbody id="tbl-monthly-sales2"></tbody></table>
      </div>
    </div>
  </div>

  <!-- 매출 등록 이력 -->
  <div class="card">
    <div class="card-header">
      <h3 class="font-bold text-slate-700 text-sm">매출 등록 이력 (최신 날짜순)</h3>
      <div class="flex items-center gap-2">
        <input id="su-sale-q" class="input-field" style="width:190px" placeholder="날짜·제품·채널·메모 검색" oninput="suFilterSales(this.value)">
        <span class="badge-soft" id="su-sale-count">0</span>
      </div>
    </div>
    <div class="scroll-card-lg">
      <table><thead><tr>
        <th class="pl-4">일자</th><th>채널</th><th>고객</th><th>제품</th><th>LOT</th>
        <th class="text-right">수량</th><th class="text-right">매출</th>
        <th class="text-center pr-4">관리</th>
      </tr></thead><tbody id="tbl-all-sales"></tbody></table>
    </div>
  </div>
</div>

<!-- 매출 수정 모달 -->
<div id="su-edit-modal" style="display:none;position:fixed;inset:0;z-index:9000;background:rgba(15,23,42,.55);align-items:center;justify-content:center;">
  <div class="card p-5 space-y-3" style="width:420px;max-width:95vw;">
    <div class="flex items-center justify-between border-b border-slate-100 pb-2">
      <h3 class="font-bold text-slate-800 text-sm">매출 수정</h3>
      <button onclick="suCloseEditModal()" class="text-slate-400 hover:text-slate-700 text-lg leading-none">×</button>
    </div>
    <input type="hidden" id="su-edit-id">
    <div class="grid grid-cols-2 gap-3">
      <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">판매일자</label>
        <input type="date" id="su-edit-date" class="input-field"></div>
      <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">채널</label>
        <select id="su-edit-ch" class="input-field">
          <option>D2C</option><option>리테일</option><option>POPUP</option><option>B2B</option>
          <option>스마트스토어</option><option>쿠팡</option><option>자사몰</option>
          <option>팝업스토어</option><option>현대백화점</option><option>스타필드</option>
          <option>도매/B2B</option><option>기타</option>
        </select></div>
    </div>
    <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">제품</label>
      <select id="su-edit-product" class="input-field"></select></div>
    <div class="grid grid-cols-2 gap-3">
      <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">수량</label>
        <input type="number" id="su-edit-qty" class="input-field" oninput="suCalcEditTotal()"></div>
      <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">단가 (원)</label>
        <input type="number" id="su-edit-price" class="input-field" oninput="suCalcEditTotal()"></div>
    </div>
    <div class="grid grid-cols-2 gap-3">
      <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">LOT</label>
        <input id="su-edit-lot" class="input-field font-mono" placeholder="LOT번호 (선택)"></div>
      <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">총액 (원)</label>
        <input type="number" id="su-edit-amount" class="input-field"></div>
    </div>
    <div><label class="block text-[10.5px] font-bold text-slate-500 mb-1">비고</label>
      <input id="su-edit-note" class="input-field" placeholder="메모"></div>
    <div class="flex justify-end gap-2 pt-1">
      <button onclick="suCloseEditModal()" class="btn btn-secondary">취소</button>
      <button onclick="suSaveEdit()" class="btn btn-primary">저장</button>
    </div>
  </div>
</div>`;

    /* 날짜 기본값 */
    const today = (typeof window.todayISO === 'function') ? window.todayISO() : new Date(Date.now()+324e5).toISOString().split('T')[0];
    ['su-ocr-date', 'su-m-date'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = today;
    });

    /* 기간 필터 기본값 — 최근 30일 */
    const fromEl = document.getElementById('su-filter-from');
    const toEl   = document.getElementById('su-filter-to');
    if (fromEl && !fromEl.value) {
      const d = new Date(today); d.setDate(d.getDate() - 30);
      fromEl.value = d.toISOString().split('T')[0];
    }
    if (toEl && !toEl.value) toEl.value = today;

    /* 제품 선택 채우기 */
    suFillProductSelect();
    suRenderChannelAnalysis();
    suRenderAllSales();
  }

  /* ───── 탭 전환 ───── */
  window.suTab = function (t) {
    ['excel','image','manual'].forEach(k => {
      document.getElementById('su-panel-' + k)?.classList.toggle('hidden', k !== t);
      document.getElementById('su-tab-' + k)?.classList.toggle('active', k === t);
    });
  };

  /* ───── 채널 토글 ───── */
  window.suToggleCh = function (el) { el.classList.toggle('border-teal-400'); el.classList.toggle('bg-teal-50'); };

  /* ───── 제품 셀렉트 ───── */
  function suFillProductSelect() {
    const el = document.getElementById('su-m-product');
    if (!el) return;
    el.innerHTML = '<option value="">제품 선택</option>' +
      (window.db?.master?.M_PRODUCT || []).map(p =>
        `<option value="${p.productId}">${p.name}</option>`
      ).join('');
  }

  /* ─────────────────────────────────────────────
   * EXCEL 업로드
   * ───────────────────────────────────────────── */
  const SU_COL_MAP = {
    '날짜':  ['date','날짜','일자','판매일','판매일자','order date'],
    '채널':  ['channel','채널','판매채널','플랫폼'],
    '제품명': ['product','제품명','상품명','item','품목'],
    '수량':  ['qty','수량','quantity','판매수량'],
    '단가':  ['price','단가','unit price','판매가'],
    '총액':  ['total','총액','합계','결제금액','주문금액']
  };
  function suDetectCol(headers, candidates) {
    return headers.find(h => candidates.some(c =>
      h.toLowerCase().replace(/\s/g,'').includes(c.toLowerCase().replace(/\s/g,''))
    )) || null;
  }

  window.suHandleExcelDrop = function (e) {
    e.preventDefault();
    document.getElementById('su-drop-excel')?.classList.remove('border-teal-400','bg-teal-50');
    const f = e.dataTransfer.files[0];
    if (f) suProcessExcel(f);
  };
  window.suHandleExcelFile = function (inp) {
    if (inp.files[0]) suProcessExcel(inp.files[0]);
  };

  function suProcessExcel(file) {
    document.getElementById('su-fname').textContent = file.name;
    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const wb = XLSX.read(e.target.result, { type: 'binary' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json(ws, { defval: '' });
        suRenderExcelPreview(json);
        window.__suExcelData = json;
      } catch (err) {
        if (typeof window.toast === 'function') window.toast('파일 읽기 실패: ' + err.message, 'error');
      }
    };
    reader.readAsBinaryString(file);
  }

  function suRenderExcelPreview(data) {
    if (!data.length) { if (typeof window.toast === 'function') window.toast('데이터가 없습니다', 'error'); return; }
    const headers = Object.keys(data[0]);

    /* 열 매핑 */
    let mapHtml = '<div class="grid grid-cols-1 gap-1.5">';
    for (const [label, candidates] of Object.entries(SU_COL_MAP)) {
      const detected = suDetectCol(headers, candidates);
      const opts = '<option value="">— 선택 —</option>' + headers.map(h =>
        `<option${h === detected ? ' selected' : ''} value="${_h(h)}">${_h(h)}</option>`
      ).join('');
      mapHtml += `<div class="flex items-center gap-2 text-xs">
        <span class="w-20 text-slate-500 font-bold shrink-0">${label}</span>
        <span class="text-slate-300">→</span>
        <select data-label="${label}" class="input-field flex-1 text-xs">${opts}</select>
      </div>`;
    }
    mapHtml += '</div>';
    document.getElementById('su-col-map').innerHTML = mapHtml;

    /* 미리보기 테이블 */
    const tbl = document.getElementById('su-preview-tbl');
    const head = '<thead><tr>' + headers.map(h => `<th>${_h(h)}</th>`).join('') + '</tr></thead>';
    const rows = data.slice(0,5).map(r =>
      '<tr>' + headers.map(h => `<td>${_h(r[h])}</td>`).join('') + '</tr>'
    ).join('');
    tbl.innerHTML = head + '<tbody>' + rows + '</tbody>';
    document.getElementById('su-row-count').textContent = data.length + '행';

    /* 요약 */
    const totalCol = suDetectCol(headers, SU_COL_MAP['총액']);
    const qtyCol   = suDetectCol(headers, SU_COL_MAP['수량']);
    const totalSales = totalCol ? data.reduce((s,r) => s + (parseFloat(String(r[totalCol]).replace(/[^0-9.]/g,'')) || 0), 0) : 0;
    const totalQty   = qtyCol   ? data.reduce((s,r) => s + (parseFloat(r[qtyCol]) || 0), 0) : 0;
    document.getElementById('su-summary-grid').innerHTML = `
      <div class="card p-3"><div class="text-[10px] text-slate-400 uppercase font-bold">총 행수</div><div class="text-xl font-black mt-1">${data.length}<span class="text-xs font-normal text-slate-400 ml-1">건</span></div></div>
      <div class="card p-3"><div class="text-[10px] text-slate-400 uppercase font-bold">총 수량</div><div class="text-xl font-black mt-1">${totalQty.toLocaleString()}<span class="text-xs font-normal text-slate-400 ml-1">ea</span></div></div>
      <div class="card p-3"><div class="text-[10px] text-slate-400 uppercase font-bold">총 매출</div><div class="text-xl font-black mt-1">${totalSales ? Math.round(totalSales/10000).toLocaleString() : '—'}<span class="text-xs font-normal text-slate-400 ml-1">${totalSales?'만원':''}</span></div></div>`;

    /* 상태 */
    const missing = Object.entries(SU_COL_MAP)
      .filter(([l,c]) => !suDetectCol(headers, c)).map(([l]) => l);
    let statusHtml = '';
    if (!missing.length) {
      statusHtml += `<div class="flex items-center gap-2 text-xs text-emerald-600"><span class="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>모든 필수 열이 자동 감지되었습니다</div>`;
    } else {
      statusHtml += `<div class="flex items-center gap-2 text-xs text-amber-600"><span class="w-2 h-2 rounded-full bg-amber-500 inline-block"></span>자동 감지 실패: <strong>${missing.join(', ')}</strong> — 위 매핑에서 직접 선택해주세요</div>`;
    }
    statusHtml += `<div class="flex items-center gap-2 text-xs text-blue-600"><span class="w-2 h-2 rounded-full bg-blue-400 inline-block"></span>${data.length}건 중 상위 5행이 미리보기에 표시됩니다</div>`;
    document.getElementById('su-status-list').innerHTML = statusHtml;

    document.getElementById('su-excel-preview').classList.remove('hidden');
    document.getElementById('su-excel-confirm').classList.remove('hidden');
  }

  window.suResetExcel = function () {
    document.getElementById('su-excel-preview').classList.add('hidden');
    document.getElementById('su-excel-confirm').classList.add('hidden');
    document.getElementById('su-file-excel').value = '';
    window.__suExcelData = null;
  };

  window.suConfirmExcel = function () {
    const data = window.__suExcelData;
    if (!data || !data.length) { if (typeof window.toast === 'function') window.toast('업로드된 데이터가 없습니다', 'error'); return; }

    /* 채널 매핑 셀렉트 값 수집 */
    const colMap = {};
    document.querySelectorAll('#su-col-map select[data-label]').forEach(sel => {
      colMap[sel.dataset.label] = sel.value;
    });

    /* T_SALE에 삽입 */
    let added = 0;
    data.forEach(row => {
      const date    = row[colMap['날짜']]  || window.todayISO?.() || new Date(Date.now()+324e5).toISOString().split('T')[0];
      const channel = row[colMap['채널']]  || '기타';
      const product = row[colMap['제품명']] || '';
      const qty     = parseFloat(row[colMap['수량']] ) || 0;
      const price   = parseFloat(row[colMap['단가']] ) || 0;
      const total   = parseFloat(String(row[colMap['총액']] || '').replace(/[^0-9.]/g,'')) || (qty * price);
      if (!qty && !total) return;

      /* 제품 매핑 시도 */
      const prd = (window.db.master.M_PRODUCT || []).find(p =>
        p.name && product && (p.name.toLowerCase().includes(product.toLowerCase()) || product.toLowerCase().includes(p.name.toLowerCase()))
      );
      const uid = 'SALE-UP-' + Date.now() + '-' + added;
      window.db.txn.T_SALE.push({
        id: uid, date: String(date).slice(0,10), customerId: null,
        productId: prd?.productId || null, lotNo: '',
        qty, unitPrice: price, amount: total,
        note: '[업로드] 채널: ' + channel + (product ? ' / ' + product : '')
      });
      added++;
    });

    if (typeof window.logEvent === 'function') window.logEvent('매출 엑셀 업로드: ' + added + '건');
    if (typeof window.saveDB  === 'function') window.saveDB();
    if (typeof window.toast   === 'function') window.toast('✓ ' + added + '건 ERP 매출에 반영되었습니다', 'success');
    suRenderChannelAnalysis();
    suRenderAllSales();
    window.suResetExcel();
  };

  /* ─────────────────────────────────────────────
   * 이미지 OCR
   * ───────────────────────────────────────────── */
  window.suHandleImgDrop = function (e) {
    e.preventDefault();
    document.getElementById('su-drop-img')?.classList.remove('border-teal-400','bg-teal-50');
    const f = e.dataTransfer.files[0];
    if (f) suProcessImg(f);
  };
  window.suHandleImgFile = function (inp) { if (inp.files[0]) suProcessImg(inp.files[0]); };

  function suProcessImg(file) {
    window.__suImgFile = file;
    const reader = new FileReader();
    reader.onload = function (e) {
      window.__suImgBase64 = e.target.result;
      document.getElementById('su-img-thumb').src = e.target.result;
      document.getElementById('su-img-preview').classList.remove('hidden');
      document.getElementById('su-drop-img').classList.add('hidden');
    };
    reader.readAsDataURL(file);
  }

  window.suResetImg = function () {
    window.__suImgFile = null; window.__suImgBase64 = null;
    document.getElementById('su-file-img').value = '';
    document.getElementById('su-img-preview').classList.add('hidden');
    document.getElementById('su-ocr-section').classList.add('hidden');
    document.getElementById('su-drop-img').classList.remove('hidden');
  };

  window.suRunOCR = async function () {
    document.getElementById('su-ocr-section').classList.remove('hidden');
    document.getElementById('su-ocr-result').innerHTML =
      '<div class="flex items-center gap-2 text-slate-400 text-xs"><div class="w-3 h-3 border-2 border-slate-300 border-t-teal-500 rounded-full animate-spin"></div>AI가 이미지를 분석 중…</div>';
    ['su-ocr-date','su-ocr-ch','su-ocr-product','su-ocr-qty','su-ocr-price','su-ocr-total'].forEach(id => {
      const el = document.getElementById(id); if (el && el.tagName === 'INPUT') el.value = '';
    });

    if (!window.__suImgBase64) { if (typeof window.toast === 'function') window.toast('이미지를 먼저 선택해주세요', 'error'); return; }

    try {
      const base64data  = window.__suImgBase64.split(',')[1];
      const mediaType   = window.__suImgFile?.type || 'image/jpeg';

      // 2026-10-20: 브라우저에서 Anthropic을 직접 부르지 않고 Supabase 함수(shifti-ai?action=ocr)를 거친다. AI 키는 서버에만 있다.
      const res = await fetch(window.SB_URL + '/functions/v1/shifti-ai?action=ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: window.SB_KEY, Authorization: 'Bearer ' + window.SB_KEY },
        body: JSON.stringify({ image: base64data, mediaType })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.message || ('서버 응답 ' + res.status));
      const parsed = data.result || {};
      const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

      document.getElementById('su-ocr-result').innerHTML =
        '<div class="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs">' +
        Object.entries(parsed).filter(([,v]) => v !== null).map(([k,v]) =>
          `<div class="text-slate-400">${esc(k)}</div><div class="font-bold">${esc(v)}</div>`
        ).join('') + '</div>';

      const today = window.todayISO?.() || new Date(Date.now()+324e5).toISOString().split('T')[0];
      if (parsed.date)    document.getElementById('su-ocr-date').value    = parsed.date;
      else                document.getElementById('su-ocr-date').value    = today;
      if (parsed.channel) document.getElementById('su-ocr-ch').value      = parsed.channel;
      if (parsed.product) document.getElementById('su-ocr-product').value = parsed.product;
      if (parsed.qty)     document.getElementById('su-ocr-qty').value     = parsed.qty;
      if (parsed.price)   document.getElementById('su-ocr-price').value   = parsed.price;
      const tot = parsed.total || ((parsed.qty||0) * (parsed.price||0));
      if (tot) document.getElementById('su-ocr-total').value = Number(tot).toLocaleString() + '원';

    } catch (err) {
      document.getElementById('su-ocr-result').innerHTML =
        `<span class="text-red-500 text-xs">분석 오류: ${err.message}</span>`;
    }
  };

  window.suCalcOcrTotal = function () {
    const q = parseFloat(document.getElementById('su-ocr-qty')?.value) || 0;
    const p = parseFloat(document.getElementById('su-ocr-price')?.value) || 0;
    if (q && p) document.getElementById('su-ocr-total').value = (q * p).toLocaleString() + '원';
  };

  window.suConfirmOCR = function () {
    const prod    = document.getElementById('su-ocr-product')?.value;
    const qty     = parseFloat(document.getElementById('su-ocr-qty')?.value) || 0;
    const price   = parseFloat(document.getElementById('su-ocr-price')?.value) || 0;
    const date    = document.getElementById('su-ocr-date')?.value || window.todayISO?.() || new Date(Date.now()+324e5).toISOString().split('T')[0];
    const channel = document.getElementById('su-ocr-ch')?.value || '기타';
    if (!qty) { if (typeof window.toast === 'function') window.toast('수량을 확인해주세요', 'error'); return; }
    const prd = (window.db.master.M_PRODUCT || []).find(p =>
      p.name && prod && (p.name.toLowerCase().includes(prod.toLowerCase()) || prod.toLowerCase().includes(p.name.toLowerCase()))
    );
    const total = qty * price;
    window.db.txn.T_SALE.push({
      id: 'SALE-OCR-' + Date.now(), date, customerId: null,
      productId: prd?.productId || null, lotNo: '',
      qty, unitPrice: price, amount: total,
      note: '[OCR] 채널: ' + channel + (prod ? ' / ' + prod : '')
    });
    if (typeof window.logEvent === 'function') window.logEvent('매출 OCR 등록: ' + channel + ' / ' + (prod||'') + ' / ' + qty + 'ea');
    if (typeof window.saveDB  === 'function') window.saveDB();
    if (typeof window.toast   === 'function') window.toast('✓ OCR 매출 반영 완료', 'success');
    suRenderChannelAnalysis();
    suRenderAllSales();
    window.suResetImg();
  };

  /* ─────────────────────────────────────────────
   * 직접 입력
   * ───────────────────────────────────────────── */
  window.suCalcManual = function () {
    const q = parseFloat(document.getElementById('su-m-qty')?.value) || 0;
    const p = parseFloat(document.getElementById('su-m-price')?.value) || 0;
    const d = parseFloat(document.getElementById('su-m-disc')?.value) || 0;
    const net = q * p - d;
    const el = document.getElementById('su-m-net');
    if (el) el.value = net > 0 ? net.toLocaleString() + '원' : '';
  };
  window.suClearManual = function () {
    ['su-m-qty','su-m-price','su-m-disc','su-m-net','su-m-note'].forEach(id => {
      const el = document.getElementById(id); if (el) el.value = '';
    });
  };
  window.suConfirmManual = function () {
    const qty     = parseFloat(document.getElementById('su-m-qty')?.value) || 0;
    const price   = parseFloat(document.getElementById('su-m-price')?.value) || 0;
    const disc    = parseFloat(document.getElementById('su-m-disc')?.value) || 0;
    const date    = document.getElementById('su-m-date')?.value || window.todayISO?.() || new Date(Date.now()+324e5).toISOString().split('T')[0];
    const channel = document.getElementById('su-m-ch')?.value || '기타';
    const prodId  = document.getElementById('su-m-product')?.value;
    const note    = document.getElementById('su-m-note')?.value?.trim() || '';
    if (!qty) { if (typeof window.toast === 'function') window.toast('수량을 입력해주세요', 'error'); return; }
    const net = qty * price - disc;
    window.db.txn.T_SALE.push({
      id: 'SALE-M-' + Date.now(), date, customerId: null,
      productId: prodId ? Number(prodId) : null, lotNo: '',
      qty, unitPrice: price, amount: net,
      note: '[직접입력] 채널: ' + channel + (note ? ' / ' + note : '')
    });
    const prd = window.db.master.M_PRODUCT?.find(p => String(p.productId) === String(prodId));
    if (typeof window.logEvent === 'function') window.logEvent('매출 직접입력: ' + channel + ' / ' + (prd?.name||'') + ' / ' + qty + 'ea');
    if (typeof window.saveDB  === 'function') window.saveDB();
    if (typeof window.toast   === 'function') window.toast('✓ 매출 반영 완료', 'success');
    suRenderChannelAnalysis();
    suRenderAllSales();
    window.suClearManual();
  };

  /* ─────────────────────────────────────────────
   * 채널별 분석 — 기간 필터 + 탭(채널/제품/월별)
   * ───────────────────────────────────────────── */

  /* 현재 활성 분석 탭 상태 */
  let _suActiveTab = 'day';
  let _suMonthlyChart = null;

  /* 기간 단축 버튼 */
  window.suSetPeriod = function (days) {
    const today = (typeof window.todayISO === 'function') ? window.todayISO() : new Date(Date.now()+324e5).toISOString().split('T')[0];
    const toEl   = document.getElementById('su-filter-to');
    const fromEl = document.getElementById('su-filter-from');
    if (toEl)   toEl.value = today;
    if (fromEl) {
      if (days === 0) { fromEl.value = '2000-01-01'; }
      else {
        const d = new Date(today); d.setDate(d.getDate() - days);
        fromEl.value = d.toISOString().split('T')[0];
      }
    }
    suRenderChannelAnalysis();
  };

  /* 분석 탭 전환 */
  window.suAnalysisTab = function (t) {
    _suActiveTab = t;
    ['day','ch','prd','mon'].forEach(k => {
      document.getElementById('su-apanel-' + k)?.classList.toggle('hidden', k !== t);
      document.getElementById('su-atab-'   + k)?.classList.toggle('active', k === t);
    });
    if (t === 'mon') suRenderMonthlyChart();
  };

  /* 필터링된 매출 배열 반환 */
  function suFilteredSales () {
    const from = document.getElementById('su-filter-from')?.value || '';
    const to   = document.getElementById('su-filter-to')?.value   || '9999-12-31';
    return (window.db?.txn?.T_SALE || []).filter(r => {
      const d = r.date || '';
      return (!from || d >= from) && d <= to;
    });
  }

  /* 채널 추출 헬퍼 */
  function suGetChannel (r) {
    const cust = (window.db?.master?.M_CUSTOMER || []).find(c => String(c.customerId) === String(r.customerId));
    if (cust?.channel) return cust.channel;
    if (r.note) { const m = r.note.match(/채널:\s*([^\s/,]+)/); if (m) return m[1]; }
    return '기타';
  }

  /* ── 일별 매출 (2026-12-09) ── 기간 필터 안의 판매를 날짜별로 묶는다. 최신 날짜가 위. */
  const _suDayOpen = new Set();
  let _suDayShow = 60;
  window.suToggleDay = function (d) { _suDayOpen.has(d) ? _suDayOpen.delete(d) : _suDayOpen.add(d); suRenderDailySales(); };
  window.suMoreDays = function (all) { _suDayShow = all ? Infinity : _suDayShow + 120; suRenderDailySales(); };
  function suRenderDailySales (salesIn) {
    const tbody = document.getElementById('tbl-daily-sales2');
    if (!tbody) return;
    const sales = salesIn || suFilteredSales();
    const prdMap = new Map((window.db?.master?.M_PRODUCT || []).map(p => [String(p.productId), p]));
    const custCh = new Map((window.db?.master?.M_CUSTOMER || []).map(c => [String(c.customerId), c.channel]));
    const chOf = r => custCh.get(String(r.customerId)) || suGetChannel(r);
    const dayMap = new Map();
    sales.forEach(r => {
      const d = r.date || '(일자 없음)';
      let o = dayMap.get(d);
      if (!o) { o = { d, cnt: 0, qty: 0, amount: 0, ch: {}, rows: [] }; dayMap.set(d, o); }
      const a = Number(r.amount) || 0;
      o.cnt++; o.qty += Number(r.qty) || 0; o.amount += a; o.rows.push(r);
      const c = chOf(r); o.ch[c] = (o.ch[c] || 0) + a;
    });
    const days = [...dayMap.values()].sort((a, b) => b.d.localeCompare(a.d));
    const shown = days.slice(0, _suDayShow);
    const yoil = ['일', '월', '화', '수', '목', '금', '토'];
    const won = n => Math.round(n).toLocaleString() + '원';
    let html = shown.map(o => {
      const open = _suDayOpen.has(o.d);
      const t = new Date(o.d + 'T00:00:00');
      const w = isNaN(t) ? '-' : yoil[t.getDay()];
      const wCls = w === '일' ? 'text-rose-500' : w === '토' ? 'text-blue-500' : 'text-slate-500';
      const chTxt = Object.entries(o.ch).sort((a, b) => b[1] - a[1]).map(([c, a]) => Object.keys(o.ch).length > 1 ? c + ' ' + won(a) : c).join(' · ');
      let row = `<tr onclick="suToggleDay('${_h(o.d)}')" style="cursor:pointer" class="${open ? 'bg-slate-50' : ''}">
        <td class="pl-4 text-xs font-bold mono">${open ? '▾' : '▸'} ${_h(o.d)}</td>
        <td class="text-xs ${wCls}">${w}</td>
        <td class="text-right">${o.cnt}건</td>
        <td class="text-right">${o.qty.toLocaleString()}</td>
        <td class="text-right font-bold">${won(o.amount)}</td>
        <td class="text-xs text-slate-500 pr-4">${_h(chTxt)}</td>
      </tr>`;
      if (open) {
        const items = o.rows.slice().sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0));
        row += `<tr class="bg-slate-50"><td colspan="6" class="pl-8 pr-4 pb-3 pt-1">
          <table style="width:100%"><thead><tr>
            <th class="pl-2">제품</th><th>채널</th><th class="text-right">수량</th><th class="text-right">단가</th><th class="text-right pr-2">매출</th>
          </tr></thead><tbody>${items.map(r => {
            const prd = prdMap.get(String(r.productId));
            const q = Number(r.qty) || 0, a = Number(r.amount) || 0;
            return `<tr>
              <td class="pl-2 text-xs font-bold">${_h(prd?.name || (r.note?.split('/')[1]?.trim() || '제품 미지정'))}</td>
              <td class="text-xs">${_h(chOf(r))}</td>
              <td class="text-right text-xs">${q}</td>
              <td class="text-right text-xs">${q ? Math.round(a / q).toLocaleString() : '-'}</td>
              <td class="text-right text-xs font-bold pr-2">${won(a)}</td>
            </tr>`;
          }).join('')}</tbody></table>
        </td></tr>`;
      }
      return row;
    }).join('');
    if (days.length > shown.length) {
      html += `<tr><td colspan="6" class="text-center py-3">
        <span class="text-xs text-slate-500 mr-2">${shown.length} / ${days.length}일 표시</span>
        <button onclick="suMoreDays()" class="btn btn-secondary btn-sm">더 보기 (+120일)</button>
        <button onclick="suMoreDays(true)" class="btn btn-secondary btn-sm">전체 보기</button>
      </td></tr>`;
    }
    tbody.innerHTML = html || '<tr><td colspan="6" class="text-center py-5 text-slate-400">데이터 없음</td></tr>';
  }

  window.suRenderChannelAnalysis = function () {
    const sales = suFilteredSales();
    suRenderDailySales(sales);
    const totalRevenue = sales.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const totalQty     = sales.reduce((s, r) => s + (Number(r.qty)    || 0), 0);

    /* KPI */
    const kpiEl = document.getElementById('su-channel-kpis');
    if (kpiEl) {
      const avgOrder = sales.length ? Math.round(totalRevenue / sales.length) : 0;
      const chSet = new Set(sales.map(r => suGetChannel(r)));
      kpiEl.innerHTML = `
        <div class="card p-3"><div class="text-[10px] uppercase font-bold text-slate-400">총 매출</div>
          <div class="text-xl font-black mt-1">${Math.round(totalRevenue/10000).toLocaleString()}<span class="text-xs font-normal text-slate-400 ml-1">만원</span></div></div>
        <div class="card p-3"><div class="text-[10px] uppercase font-bold text-slate-400">출고건수</div>
          <div class="text-xl font-black mt-1">${sales.length}<span class="text-xs font-normal text-slate-400 ml-1">건</span></div></div>
        <div class="card p-3"><div class="text-[10px] uppercase font-bold text-slate-400">총 출고수량</div>
          <div class="text-xl font-black mt-1">${totalQty.toLocaleString()}<span class="text-xs font-normal text-slate-400 ml-1">ea</span></div></div>
        <div class="card p-3"><div class="text-[10px] uppercase font-bold text-slate-400">평균 주문금액</div>
          <div class="text-xl font-black mt-1">${avgOrder.toLocaleString()}<span class="text-xs font-normal text-slate-400 ml-1">원</span></div></div>`;
    }

    /* ── 채널별 테이블 ── */
    const chMap = {};
    sales.forEach(r => {
      const ch = suGetChannel(r);
      if (!chMap[ch]) chMap[ch] = { ch, custSet: new Set(), cnt: 0, qty: 0, amount: 0 };
      if (r.customerId) chMap[ch].custSet.add(r.customerId);
      chMap[ch].cnt++;
      chMap[ch].qty    += Number(r.qty)    || 0;
      chMap[ch].amount += Number(r.amount) || 0;
    });
    const tbody = document.getElementById('tbl-channel-sales2');
    if (tbody) {
      tbody.innerHTML = Object.values(chMap).sort((a,b) => b.amount - a.amount).map(r => {
        const pct = totalRevenue > 0 ? (r.amount / totalRevenue * 100).toFixed(1) : '0';
        const avg = r.cnt > 0 ? Math.round(r.amount / r.cnt) : 0;
        return `<tr>
          <td class="pl-4 font-bold">${_h(r.ch)}</td>
          <td class="text-xs">${r.custSet.size}명</td>
          <td class="text-right">${r.cnt}건</td>
          <td class="text-right">${r.qty.toLocaleString()}</td>
          <td class="text-right font-bold">${Math.round(r.amount).toLocaleString()}원</td>
          <td class="text-right text-slate-500">${avg.toLocaleString()}원</td>
          <td class="text-right pr-4">
            <div class="flex items-center justify-end gap-2">
              <div class="bg-teal-100 rounded-full h-1.5 w-16 overflow-hidden">
                <div class="bg-teal-500 h-full rounded-full" style="width:${pct}%"></div>
              </div>
              <span class="text-xs font-bold text-slate-600">${pct}%</span>
            </div>
          </td>
        </tr>`;
      }).join('') || '<tr><td colspan="7" class="text-center py-5 text-slate-400">출고 데이터가 없습니다</td></tr>';
    }

    /* ── 제품별 테이블 ── */
    const prdMap = {};
    sales.forEach(r => {
      const prd = (window.db?.master?.M_PRODUCT || []).find(p => String(p.productId) === String(r.productId));
      const key = prd?.name || (r.note?.match(/\/\s*(.+)/)?.[1]?.trim() || '기타');
      if (!prdMap[key]) prdMap[key] = { name: key, cnt: 0, qty: 0, amount: 0 };
      prdMap[key].cnt++;
      prdMap[key].qty    += Number(r.qty)    || 0;
      prdMap[key].amount += Number(r.amount) || 0;
    });
    const prdBody = document.getElementById('tbl-product-sales2');
    if (prdBody) {
      prdBody.innerHTML = Object.values(prdMap).sort((a,b) => b.amount - a.amount).map(r => {
        const pct = totalRevenue > 0 ? (r.amount / totalRevenue * 100).toFixed(1) : '0';
        const avg = r.qty > 0 ? Math.round(r.amount / r.qty) : 0;
        return `<tr>
          <td class="pl-4 font-bold text-xs">${_h(r.name)}</td>
          <td class="text-right">${r.cnt}건</td>
          <td class="text-right">${r.qty.toLocaleString()}</td>
          <td class="text-right font-bold">${Math.round(r.amount).toLocaleString()}원</td>
          <td class="text-right text-slate-500">${avg.toLocaleString()}원</td>
          <td class="text-right pr-4">
            <div class="flex items-center justify-end gap-2">
              <div class="bg-violet-100 rounded-full h-1.5 w-16 overflow-hidden">
                <div class="bg-violet-400 h-full rounded-full" style="width:${pct}%"></div>
              </div>
              <span class="text-xs font-bold text-slate-600">${pct}%</span>
            </div>
          </td>
        </tr>`;
      }).join('') || '<tr><td colspan="6" class="text-center py-5 text-slate-400">출고 데이터가 없습니다</td></tr>';
    }

    /* 현재 탭이 월별이면 차트도 갱신 */
    if (_suActiveTab === 'mon') suRenderMonthlyChart();
  };

  /* ── 월별 추이 차트 + 테이블 ── */
  function suRenderMonthlyChart () {
    const sales = suFilteredSales();

    /* 월별 집계 */
    const monMap = {};
    sales.forEach(r => {
      const ym = (r.date || '').slice(0, 7);
      if (!ym) return;
      if (!monMap[ym]) monMap[ym] = { ym, cnt: 0, qty: 0, amount: 0 };
      monMap[ym].cnt++;
      monMap[ym].qty    += Number(r.qty)    || 0;
      monMap[ym].amount += Number(r.amount) || 0;
    });
    const rows = Object.values(monMap).sort((a, b) => a.ym.localeCompare(b.ym));

    /* 테이블 */
    const tbody = document.getElementById('tbl-monthly-sales2');
    if (tbody) {
      tbody.innerHTML = rows.map(r =>
        `<tr>
          <td class="pl-4 font-bold mono text-xs">${r.ym}</td>
          <td class="text-right">${r.cnt}건</td>
          <td class="text-right">${r.qty.toLocaleString()}</td>
          <td class="text-right font-bold pr-4">${Math.round(r.amount).toLocaleString()}원</td>
        </tr>`
      ).join('') || '<tr><td colspan="4" class="text-center py-5 text-slate-400">데이터 없음</td></tr>';
    }

    /* 차트 */
    const canvas = document.getElementById('su-monthly-chart');
    if (!canvas || !window.Chart) return;
    if (_suMonthlyChart) { try { _suMonthlyChart.destroy(); } catch(e) {} }
    try {
      _suMonthlyChart = new window.Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: rows.map(r => r.ym),
          datasets: [
            {
              label: '매출 (원)',
              data: rows.map(r => r.amount),
              backgroundColor: 'rgba(13,148,136,.75)',
              borderRadius: 4,
              yAxisID: 'yAmt'
            },
            {
              label: '수량',
              data: rows.map(r => r.qty),
              type: 'line',
              borderColor: '#f59e0b',
              backgroundColor: 'transparent',
              tension: 0.3,
              pointRadius: 4,
              yAxisID: 'yQty'
            }
          ]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { position: 'top', labels: { font: { size: 11 } } } },
          scales: {
            yAmt: { position: 'left',  beginAtZero: true, ticks: { callback: v => (v/10000).toFixed(0)+'만', font: { size: 10 } } },
            yQty: { position: 'right', beginAtZero: true, grid: { drawOnChartArea: false }, ticks: { font: { size: 10 } } }
          }
        }
      });
    } catch(e) { console.warn('chart error', e); }
  }

  /* ─────────────────────────────────────────────
   * 매출 등록 이력 — 수정/삭제 버튼 포함
   * ───────────────────────────────────────────── */
  /* 매출이 수천 건이라 한 번에 다 그리면 화면 전환이 수 초 걸린다 (2026-12-04):
   * 최신 날짜순 100건만 그리고 「더 보기」로 늘린다. 검색은 전체 건에서 찾는다. */
  let _suShow = 100;
  let _suQ = '';
  window.suFilterSales = function (q) { _suQ = String(q || '').trim().toLowerCase(); _suShow = 100; window.suRenderAllSales(); };
  window.suMoreSales = function (all) { _suShow = all ? Infinity : _suShow + 200; window.suRenderAllSales(); };

  window.suRenderAllSales = function () {
    const tbody = document.getElementById('tbl-all-sales');
    const cntEl = document.getElementById('su-sale-count');
    if (!tbody) return;
    const prdMap = new Map((window.db?.master?.M_PRODUCT || []).map(p => [String(p.productId), p]));
    const custMap = new Map((window.db?.master?.M_CUSTOMER || []).map(c => [String(c.customerId), c]));
    /* 날짜 최신순, 같은 날짜면 나중에 입력한 것 먼저 */
    let sales = (window.db?.txn?.T_SALE || []).map((r, i) => ({ r, i }))
      .sort((a, b) => String(b.r.date || '').localeCompare(String(a.r.date || '')) || b.i - a.i)
      .map(x => x.r);
    const total = sales.length;
    if (_suQ) {
      sales = sales.filter(r => {
        const prd = prdMap.get(String(r.productId)), cust = custMap.get(String(r.customerId));
        return [r.date, r.note, r.lotNo, r.id, prd?.name, prd?.code, cust?.name, suGetChannel(r)]
          .some(v => String(v || '').toLowerCase().includes(_suQ));
      });
    }
    const matched = sales.length;
    const shown = sales.slice(0, _suShow);
    if (cntEl) cntEl.textContent = _suQ ? `${matched.toLocaleString()} / ${total.toLocaleString()}건` : `${total.toLocaleString()}건`;
    const more = matched > shown.length
      ? `<tr><td colspan="8" class="text-center py-3">
          <span class="text-xs text-slate-500 mr-2">${shown.length.toLocaleString()} / ${matched.toLocaleString()}건 표시</span>
          <button onclick="suMoreSales()" class="btn btn-secondary btn-sm">더 보기 (+200)</button>
          <button onclick="suMoreSales(true)" class="btn btn-secondary btn-sm">전체 보기</button>
        </td></tr>`
      : '';
    tbody.innerHTML = shown.map(r => {
      const prd  = prdMap.get(String(r.productId));
      const cust = custMap.get(String(r.customerId));
      const ch   = suGetChannel(r);
      const safeId = String(r.id).replace(/'/g, "\\'");
      return `<tr>
        <td class="pl-4 text-xs">${_h(r.date || '-')}</td>
        <td class="text-xs"><span class="badge-soft">${_h(ch)}</span></td>
        <td class="text-xs">${_h(cust?.name || '-')}</td>
        <td class="text-xs font-bold">${_h(prd?.name || (r.note?.split('/')[1]?.trim() || '-'))}</td>
        <td><span class="lot-badge fgt text-[9px]">${_h(r.lotNo || '-')}</span></td>
        <td class="text-right">${r.qty || 0}</td>
        <td class="text-right font-bold">${Math.round(r.amount || 0).toLocaleString()}원</td>
        <td class="text-center pr-4">
          <div class="flex justify-center gap-1">
            <button onclick="suOpenEditModal('${safeId}')"
              class="btn btn-secondary btn-sm">수정</button>
            <button onclick="suDeleteSale('${safeId}')"
              class="btn btn-danger btn-sm">삭제</button>
          </div>
        </td>
      </tr>`;
    }).join('') + more || `<tr><td colspan="8" class="text-center py-5 text-slate-400">${_suQ ? '검색 결과가 없습니다' : '매출 이력이 없습니다'}</td></tr>`;
  };

  /* ─────────────────────────────────────────────
   * 수정 모달
   * ───────────────────────────────────────────── */
  window.suOpenEditModal = function (saleId) {
    const r = (window.db?.txn?.T_SALE || []).find(x => String(x.id) === String(saleId));
    if (!r) return;

    /* 제품 셀렉트 채우기 */
    const prdSel = document.getElementById('su-edit-product');
    if (prdSel) {
      prdSel.innerHTML = '<option value="">제품 선택</option>' +
        (window.db?.master?.M_PRODUCT || []).map(p =>
          `<option value="${_h(p.productId)}">${_h(p.name)}</option>`
        ).join('');
    }

    /* 값 세팅 */
    document.getElementById('su-edit-id').value      = r.id;
    document.getElementById('su-edit-date').value    = r.date  || '';
    document.getElementById('su-edit-qty').value     = r.qty   || '';
    document.getElementById('su-edit-price').value   = r.unitPrice || '';
    document.getElementById('su-edit-amount').value  = r.amount || '';
    document.getElementById('su-edit-lot').value     = r.lotNo || '';
    document.getElementById('su-edit-note').value    = r.note  || '';
    if (prdSel) prdSel.value = r.productId || '';

    /* 채널 세팅 */
    const chSel = document.getElementById('su-edit-ch');
    if (chSel) chSel.value = suGetChannel(r);

    /* 모달 표시 */
    const modal = document.getElementById('su-edit-modal');
    if (modal) modal.style.display = 'flex';
  };

  window.suCloseEditModal = function () {
    const modal = document.getElementById('su-edit-modal');
    if (modal) modal.style.display = 'none';
  };

  window.suCalcEditTotal = function () {
    const q = parseFloat(document.getElementById('su-edit-qty')?.value) || 0;
    const p = parseFloat(document.getElementById('su-edit-price')?.value) || 0;
    if (q && p) document.getElementById('su-edit-amount').value = q * p;
  };

  /* ── 매출 ↔ 재고 연동 (2026-11-18) ──
   *  LOT 번호가 있는 매출은 저장할 때 FGT_LOT 잔량을 깎았다.
   *  삭제·수정할 때는 같은 행에 수량을 되돌린다.
   *  LOT 번호가 없는 매출(엑셀 업로드·OCR·직접입력)은 재고를 깎지 않았으므로 되돌리지 않는다. */
  function suSaleLoc(r) {
    const m = String(r && r.note || '').match(/\((매장|물류센터|택배|공장)[^)]*\)/);
    if (!m) return null;
    return m[1] === '택배' ? '물류센터' : m[1];
  }
  function suSaleSource(lotNo, productId, preferLoc) {
    if (!lotNo) return null;
    const rows = (window.db?.stock?.FGT_LOT || []).filter(l =>
      String(l.lotNo) === String(lotNo) && String(l.productId) === String(productId) &&
      String(l.status || '').toUpperCase() !== 'VOID');
    if (!rows.length) return null;
    const loc = l => l.location || '공장';
    return (preferLoc && rows.find(l => loc(l) === preferLoc)) || rows.find(l => loc(l) === '공장') || rows[0];
  }
  function suNum(v) { const x = Number(v); return Number.isFinite(x) ? x : 0; }

  window.suSaveEdit = function () {
    const saleId = document.getElementById('su-edit-id')?.value;
    const idx = (window.db?.txn?.T_SALE || []).findIndex(x => String(x.id) === String(saleId));
    if (idx < 0) { if (typeof window.toast === 'function') window.toast('데이터를 찾을 수 없습니다', 'error'); return; }

    const r = window.db.txn.T_SALE[idx];
    const ch      = document.getElementById('su-edit-ch')?.value      || '';
    const prodId  = document.getElementById('su-edit-product')?.value || null;
    const qty     = parseFloat(document.getElementById('su-edit-qty')?.value)    || r.qty;
    const price   = parseFloat(document.getElementById('su-edit-price')?.value)  || r.unitPrice;
    const amount  = parseFloat(document.getElementById('su-edit-amount')?.value) || (qty * price);
    const newPid  = prodId ? Number(prodId) : r.productId;
    const newLot  = String(document.getElementById('su-edit-lot')?.value || '').trim() || r.lotNo;
    if (!(qty > 0)) { window.toast?.('수량은 0보다 커야 합니다', 'error'); return; }

    /* note에서 채널 부분 업데이트 */
    let note = document.getElementById('su-edit-note')?.value || r.note || '';
    note = note.replace(/채널:\s*[^\s/,]+/, '채널: ' + ch);
    if (!note.includes('채널:')) note = '[수정] 채널: ' + ch + (note ? ' / ' + note : '');

    /* 재고 반영: 원래 LOT에서 깎인 매출만 대상. 수량·LOT·제품이 바뀌면 원래 행에 되돌리고 새 행에서 다시 깎는다 */
    let stockMsg = '';
    const stockChanged = r.lotNo && (String(newLot) !== String(r.lotNo) || String(newPid) !== String(r.productId) || suNum(qty) !== suNum(r.qty));
    if (stockChanged) {
      const oldSrc = suSaleSource(r.lotNo, r.productId, suSaleLoc(r));
      if (!oldSrc) { window.toast?.('원래 LOT(' + r.lotNo + ')를 재고에서 찾을 수 없어 수량·LOT·제품은 바꿀 수 없습니다. 날짜·단가·메모만 수정하세요.', 'error'); return; }
      const sameRow = String(newLot) === String(r.lotNo) && String(newPid) === String(r.productId);
      let newSrc = oldSrc;
      if (!sameRow) {
        const cands = (window.db.stock.FGT_LOT || []).filter(l => String(l.lotNo) === String(newLot) && String(l.productId) === String(newPid) && !window.ERPCore?.blockReason(l));
        newSrc = cands.find(l => (l.location || '공장') === (oldSrc.location || '공장')) || cands.find(l => suNum(l.remaining) >= qty) || cands[0];
        if (!newSrc) { window.toast?.('새 LOT(' + newLot + ')에 출고 가능한(검사 합격·기한 내) 재고가 없습니다.', 'error'); return; }
      }
      const avail = suNum(newSrc.remaining) + (newSrc === oldSrc ? suNum(r.qty) : 0);
      if (avail < qty) { window.toast?.('재고 부족: ' + newLot + ' 출고 가능 ' + avail + 'ea', 'error'); return; }
      oldSrc.remaining = suNum(oldSrc.remaining) + suNum(r.qty);
      newSrc.remaining = suNum(newSrc.remaining) - qty;
      stockMsg = ' / 재고 ' + r.lotNo + ' +' + r.qty + ', ' + newLot + ' -' + qty;
    }

    window.db.txn.T_SALE[idx] = {
      ...r,
      date:       document.getElementById('su-edit-date')?.value || r.date,
      productId:  newPid,
      qty, unitPrice: price, amount,
      lotNo:      newLot,
      note
    };

    if (typeof window.logEvent === 'function') window.logEvent('매출 수정: ' + saleId + stockMsg);
    if (typeof window.saveDB   === 'function') window.saveDB();
    if (typeof window.toast    === 'function') window.toast('✓ 수정 완료', 'success');
    window.suCloseEditModal();
    suRenderChannelAnalysis();
    suRenderAllSales();
  };

  /* ── 삭제 ── */
  window.suDeleteSale = function (saleId) {
    const r = (window.db?.txn?.T_SALE || []).find(x => String(x.id) === String(saleId));
    if (!r) return;
    const prd  = (window.db?.master?.M_PRODUCT || []).find(p => String(p.productId) === String(r.productId));
    const label = (prd?.name || '') + ' ' + (r.qty || '') + 'ea ' + (r.date || '');
    /* LOT에서 깎인 매출이면 같은 LOT 행으로 수량을 되돌린다 */
    const src = r.lotNo ? suSaleSource(r.lotNo, r.productId, suSaleLoc(r)) : null;
    const guide = !r.lotNo ? '\n\n(LOT 없는 매출이라 재고는 변하지 않습니다)'
      : src ? '\n\n재고 복원: ' + r.lotNo + (src.location ? ' [' + src.location + ']' : '') + ' +' + r.qty + 'ea'
      : '\n\n⚠ 원래 LOT(' + r.lotNo + ')가 재고에 없어 수량을 되돌리지 못합니다.';
    if (!confirm(`매출 [${label.trim()}] 을 삭제하시겠습니까?` + guide)) return;
    if (src) src.remaining = suNum(src.remaining) + suNum(r.qty);
    window.db.txn.T_SALE = window.db.txn.T_SALE.filter(x => String(x.id) !== String(saleId));
    window.db.txn.T_SALE_DELETED = window.db.txn.T_SALE_DELETED || [];
    window.db.txn.T_SALE_DELETED.push({ ...r, deletedAt: new Date().toISOString(), stockRestored: !!src });
    if (typeof window.logEvent === 'function') window.logEvent('매출 삭제: ' + saleId + (src ? ' / 재고 복원 ' + r.lotNo + ' +' + r.qty : ''));
    if (typeof window.saveDB   === 'function') window.saveDB();
    if (typeof window.toast    === 'function') window.toast(src ? '삭제 완료 · 재고 ' + r.qty + 'ea 복원' : '삭제 완료', 'success');
    suRenderChannelAnalysis();
    suRenderAllSales();
  };

  /* 모달 바깥 클릭 시 닫기 */
  document.addEventListener('click', function (e) {
    const modal = document.getElementById('su-edit-modal');
    if (modal && modal.style.display === 'flex' && e.target === modal) {
      window.suCloseEditModal();
    }
  });

  /* ─────────────────────────────────────────────
   * PATCH 5: initNewPage 확장 - channel-sales 라우팅
   * ───────────────────────────────────────────── */
  const __patchInitNewPage = window.initNewPage;
  window.initNewPage = function (pageId) {
    try { if (typeof __patchInitNewPage === 'function') __patchInitNewPage(pageId); } catch (e) { console.error(e); }
    if (pageId === 'channel-sales') {
      buildSalesUploadSection();
    }
  };

  /* ─────────────────────────────────────────────
   * PATCH 6: goPage 확장 - channel-sales 라우팅
   * ───────────────────────────────────────────── */
  const __patchGoPage = window.goPage;
  window.goPage = function (id) {
    const r = typeof __patchGoPage === 'function' ? __patchGoPage.apply(this, arguments) : undefined;
    if (id === 'channel-sales') {
      setTimeout(() => {
        buildSalesUploadSection();
      }, 50);
    }
    return r;
  };

  /* ─────────────────────────────────────────────
   * PATCH 7: 다른 탭 실시간 동기화 안전 처리
   *          (storage 이벤트에서 빈 데이터 덮어쓰기 방지)
   * ───────────────────────────────────────────── */
  // 다른 탭의 브라우저 캐시로 현재 작업을 덮어쓰지 않습니다.

  /* ─────────────────────────────────────────────
   * 초기화: 페이지 로드 후 적용
   * ───────────────────────────────────────────── */
  window.addEventListener('load', function () {
    setTimeout(() => {
      /* 현재 활성 섹션이 channel-sales라면 바로 빌드 */
      const active = document.querySelector('.page-section.active');
      if (active && active.id === 'page-channel-sales') {
        buildSalesUploadSection();
      }
      /* 매출 분석 메뉴 클릭 시 바로 빌드되도록 nav 이벤트 보강 */
      const navBtn = document.getElementById('nav-channel-sales');
      if (navBtn) {
        navBtn.addEventListener('click', function () {
          setTimeout(buildSalesUploadSection, 60);
        });
      }
    }, 300);
  });

  /* ═══════════════════════════════════════════════════════
   * ALLERGEN → ERP 원료 업로드 CSV 변환기
   * 원료마스터 페이지에 변환 도구 패널 삽입
   * ═══════════════════════════════════════════════════════ */

  function buildAllergenConverter () {
    /* 이미 삽입됐으면 스킵 */
    if (document.getElementById('allergen-converter-panel')) return;

    const sec = document.getElementById('page-master-raw');
    if (!sec) return;

    const panel = document.createElement('div');
    panel.id = 'allergen-converter-panel';
    panel.className = 'card p-4 space-y-3';
    panel.style.borderLeft = '4px solid #0d9488';
    panel.innerHTML = `
      <div class="flex items-center justify-between">
        <div>
          <h3 class="font-bold text-slate-700 text-sm">알레르겐 성분표 → 원료 CSV 변환기</h3>
          <p class="text-[10.5px] text-slate-400 mt-0.5">㈜한빛향료 등 공급사의 ALLERGEN 26 엑셀 파일을 ERP 원료 업로드 양식으로 자동 변환합니다</p>
        </div>
        <span class="badge-teal text-[10px]">XLS → CSV</span>
      </div>

      <!-- 드롭존 -->
      <div id="ac-drop"
        class="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center cursor-pointer hover:border-teal-400 hover:bg-teal-50 transition"
        onclick="document.getElementById('ac-file').click()"
        ondragover="event.preventDefault();this.classList.add('border-teal-400','bg-teal-50')"
        ondragleave="this.classList.remove('border-teal-400','bg-teal-50')"
        ondrop="acHandleDrop(event)">
        <div class="text-3xl mb-2">🧪</div>
        <div class="font-black text-sm text-slate-700">알레르겐 파일을 드래그하거나 클릭</div>
        <div class="text-xs text-slate-400 mt-1">ALLERGEN_26_*.xls / *.xlsx 형식</div>
        <div class="flex justify-center gap-2 mt-2">
          <span class="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-500">.xls</span>
          <span class="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-500">.xlsx</span>
        </div>
      </div>
      <input type="file" id="ac-file" accept=".xls,.xlsx" class="hidden" onchange="acHandleFile(this)">

      <!-- 변환 결과 -->
      <div id="ac-result" class="hidden space-y-3">
        <!-- 향료 정보 요약 -->
        <div id="ac-info" class="bg-teal-50 border border-teal-200 rounded-lg p-3 text-xs space-y-1"></div>

        <!-- 변환 옵션 -->
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-[10.5px] font-bold text-slate-500 mb-1">변환 모드</label>
            <select id="ac-mode" class="input-field text-xs" onchange="acRenderPreview()">
              <option value="fragrance">향료 원료 1개로 등록 (추천)</option>
              <option value="components">알레르겐 성분 개별 등록</option>
              <option value="both">향료 + 성분 모두 등록</option>
            </select>
          </div>
          <div>
            <label class="block text-[10.5px] font-bold text-slate-500 mb-1">표준단가 (원/kg)</label>
            <input type="number" id="ac-stdcost" class="input-field text-xs" placeholder="0" value="0" oninput="acRenderPreview()">
          </div>
        </div>

        <!-- 미리보기 테이블 -->
        <div class="border rounded-lg overflow-hidden">
          <div class="bg-slate-50 px-3 py-2 text-[10.5px] font-bold text-slate-500 flex justify-between items-center">
            <span>변환 미리보기</span>
            <span id="ac-row-count" class="badge-soft">0행</span>
          </div>
          <div class="overflow-x-auto max-h-56">
            <table id="ac-preview-tbl" class="w-full text-xs"></table>
          </div>
        </div>

        <!-- 알레르겐 플래그 요약 -->
        <div id="ac-allergen-summary" class="text-[10.5px] text-slate-500 bg-amber-50 border border-amber-200 rounded p-2"></div>

        <!-- 버튼 -->
        <div class="flex gap-2 justify-end">
          <button onclick="acReset()" class="btn btn-secondary btn-sm">초기화</button>
          <button onclick="acDownloadCSV()" class="btn btn-secondary btn-sm">📥 CSV 다운로드</button>
          <button onclick="acImportDirect()" class="btn btn-primary btn-sm">⚡ ERP 직접 반영</button>
        </div>
      </div>
    `;

    /* 페이지 상단 h2 다음에 삽입 */
    const h2 = sec.querySelector('h2');
    if (h2 && h2.nextSibling) {
      sec.insertBefore(panel, h2.nextSibling);
    } else {
      sec.prepend(panel);
    }
  }

  /* ── 드롭/파일 핸들러 ── */
  window.acHandleDrop = function (e) {
    e.preventDefault();
    document.getElementById('ac-drop')?.classList.remove('border-teal-400','bg-teal-50');
    const f = e.dataTransfer.files[0];
    if (f) acProcessFile(f);
  };
  window.acHandleFile = function (inp) {
    if (inp.files[0]) acProcessFile(inp.files[0]);
  };

  /* ── 파일 파싱 ── */
  function acProcessFile (file) {
    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        if (!window.XLSX) throw new Error('SheetJS 미로드');
        const wb   = XLSX.read(e.target.result, { type: 'binary' });
        const ws   = wb.Sheets[wb.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

        /* 메타 추출 */
        let fragName = '', vendor = '', customer = '';
        data.forEach(row => {
          const r = row.map(c => String(c).trim());
          if (r[0] === 'Fragrance Name:') fragName  = r[1] || '';
          if (r[0] === 'Vendor:')          vendor    = r[1] || '';
          if (r[0] === 'Customer Name:')   customer  = r[1] || '';
        });

        /* 헤더 행 찾기 */
        let headerIdx = -1;
        data.forEach((row, i) => {
          if (String(row[0]).trim() === 'INGREDIENT NAME') headerIdx = i;
        });
        if (headerIdx < 0) throw new Error('INGREDIENT NAME 헤더를 찾을 수 없습니다');

        /* 성분 파싱 */
        const components = [];
        for (let i = headerIdx + 1; i < data.length; i++) {
          const row  = data[i];
          const name = String(row[0] || '').trim().replace(/\n/g, ' ');
          const cas  = String(row[1] || '').trim();
          const pct  = parseFloat(row[2]) || 0;
          if (!name || !cas || name.startsWith('Title') || name.startsWith('Name') || name.startsWith('Signature')) continue;
          components.push({ name, cas, pct, isAllergen: true });
        }

        /* EU 26 알레르겐 중 함량 > 0 인 것 */
        const active = components.filter(c => c.pct > 0);

        window.__acData = { fragName, vendor, customer, components, active, fileName: file.name };
        acRenderInfo();
        acRenderPreview();
        document.getElementById('ac-result').classList.remove('hidden');
        document.getElementById('ac-drop').classList.add('hidden');

      } catch (err) {
        if (typeof window.toast === 'function') window.toast('파일 파싱 실패: ' + err.message, 'error');
        console.error(err);
      }
    };
    reader.readAsBinaryString(file);
  }

  /* ── 정보 요약 ── */
  function acRenderInfo () {
    const d = window.__acData; if (!d) return;
    const el = document.getElementById('ac-info'); if (!el) return;
    el.innerHTML = `
      <div class="grid grid-cols-2 gap-x-6 gap-y-0.5">
        <div><span class="text-slate-400">향료명</span> <strong>${d.fragName || '-'}</strong></div>
        <div><span class="text-slate-400">공급사</span> <strong>${d.vendor || '-'}</strong></div>
        <div><span class="text-slate-400">고객사</span> <strong>${d.customer || '-'}</strong></div>
        <div><span class="text-slate-400">전체 성분</span> <strong>${d.components.length}종</strong>
          · 함량 있음 <strong class="text-amber-600">${d.active.length}종</strong></div>
      </div>`;
  }

  /* ── 변환 로우 생성 ── */
  function acBuildRows () {
    const d    = window.__acData; if (!d) return [];
    const mode = document.getElementById('ac-mode')?.value || 'fragrance';
    const cost = document.getElementById('ac-stdcost')?.value || '0';
    const rows = [];

    /* 향료 원료 1행 */
    const fragranceRow = {
      code:        'RM-FRG-' + (d.fragName.replace(/[^A-Z0-9]/gi,'').toUpperCase().slice(0,12) || 'UNKNOWN'),
      name:        d.fragName,
      inci:        'Fragrance',
      unit:        'kg',
      supplier:    d.vendor,
      shelf_days:  '730',
      std_cost:    cost,
      storage:     '실온',
      ifra_category: '4',
      ifra_limit:  '25',
      is_allergen: d.active.length > 0 ? '1' : '0',
      cas:         '',
      allergen_pct:'',
      note:        'EU26 알레르겐 함유: ' + d.active.map(c => c.name + '(' + c.pct + '%)').join(', ')
    };

    /* 알레르겐 개별 성분 행 */
    const componentRows = d.active.map((c, i) => ({
      code:         'RM-ALC-' + c.cas.replace(/[^0-9]/g,''),
      name:         c.name,
      inci:         c.name,
      unit:         'kg',
      supplier:     d.vendor,
      shelf_days:   '730',
      std_cost:     '0',
      storage:      '실온',
      ifra_category:'',
      ifra_limit:   '',
      is_allergen:  '1',
      cas:          c.cas,
      allergen_pct: String(c.pct),
      note:         '알레르겐 / 향료: ' + d.fragName + ' 내 ' + c.pct + '%'
    }));

    if (mode === 'fragrance') rows.push(fragranceRow);
    else if (mode === 'components') rows.push(...componentRows);
    else { rows.push(fragranceRow); rows.push(...componentRows); }

    return rows;
  }

  /* ── 미리보기 ── */
  window.acRenderPreview = function () {
    const rows = acBuildRows();
    const tbl  = document.getElementById('ac-preview-tbl'); if (!tbl) return;
    const cntEl = document.getElementById('ac-row-count');
    if (cntEl) cntEl.textContent = rows.length + '행';

    const COLS = ['code','name','inci','unit','supplier','std_cost','is_allergen','cas','allergen_pct'];
    const HEAD = ['코드','원료명','INCI명','단위','공급사','표준단가','알레르겐','CAS #','알레르겐 함량(%)'];

    tbl.innerHTML =
      '<thead><tr>' + HEAD.map(h => `<th>${h}</th>`).join('') + '</tr></thead>' +
      '<tbody>' + rows.map(r =>
        '<tr>' + COLS.map(c => `<td>${_h(r[c] || '-')}</td>`).join('') + '</tr>'
      ).join('') + '</tbody>';

    /* 알레르겐 요약 */
    const d = window.__acData;
    const sumEl = document.getElementById('ac-allergen-summary');
    if (sumEl && d) {
      sumEl.innerHTML = `⚠️ 함량 있는 EU26 알레르겐 ${d.active.length}종: `
        + d.active.map(c => `<strong>${_h(c.name)}</strong> ${_h(c.pct)}%`).join(' · ');
    }
  };

  /* ── CSV 다운로드 ── */
  window.acDownloadCSV = function () {
    const rows = acBuildRows();
    if (!rows.length) return;
    const COLS = ['code','name','inci','unit','supplier','shelf_days','std_cost','storage',
                  'ifra_category','ifra_limit','is_allergen','cas','allergen_pct','note'];
    const HEAD = ['code','name','inci','unit','supplier','shelf_days','std_cost','storage',
                  'ifra_category','ifra_limit','is_allergen','cas','allergen_pct','note'];
    const csv  = [HEAD.join(','), ...rows.map(r =>
      COLS.map(c => '"' + String(r[c] || '').replace(/"/g,'""') + '"').join(',')
    )].join('\n');

    const d    = window.__acData;
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = 'raw_upload_' + (d?.fragName || 'allergen').replace(/\s/g,'_') + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    if (typeof window.toast === 'function') window.toast('CSV 다운로드 완료', 'success');
  };

  /* ── ERP 직접 반영 ── */
  window.acImportDirect = function () {
    const d = window.__acData;
    if (!d) {
      if (typeof window.toast === 'function') window.toast('먼저 파일을 업로드하세요', 'error');
      return;
    }
    if (!window.db || !window.db.master || !window.db.master.M_RAW) {
      if (typeof window.toast === 'function') window.toast('DB가 준비되지 않았습니다', 'error');
      return;
    }

    const mode = document.getElementById('ac-mode') ? document.getElementById('ac-mode').value : 'fragrance';
    const stdCost = parseFloat(document.getElementById('ac-stdcost') ? document.getElementById('ac-stdcost').value : '0') || 0;
    let created = 0, updated = 0;

    function upsertRaw(payload, idx) {
      const codeLC = (payload.code || '').toLowerCase();
      const nameLC = (payload.name || '').toLowerCase();
      const casVal = (payload.cas || '').toLowerCase();
      const existing = window.db.master.M_RAW.find(x =>
        (codeLC && String(x.code||'').toLowerCase() === codeLC) ||
        (casVal && String(x.cas||'').toLowerCase() === casVal) ||
        (!codeLC && !casVal && nameLC && String(x.name||'').toLowerCase() === nameLC)
      );
      if (existing) {
        Object.assign(existing, payload);
        updated++;
      } else {
        payload.rawId = Date.now() + idx + Math.floor(Math.random() * 1000);
        window.db.master.M_RAW.push(payload);
        created++;
      }
    }

    /* 향료 원료 1행 */
    if (mode === 'fragrance' || mode === 'both') {
      const fragCode = 'RM-FRG-' + (d.fragName || '').replace(/[^A-Z0-9]/gi,'').toUpperCase().slice(0,12);
      upsertRaw({
        code:         fragCode,
        name:         d.fragName || 'Unknown Fragrance',
        inci:         'Fragrance',
        unit:         'kg',
        supplier:     d.vendor || '',
        shelfDays:    730,
        stdCost:      stdCost,
        storage:      '실온',
        ifraCategory: '4',
        ifraLimit:    25,
        isAllergen:   d.active.length > 0,
        cas:          '',
        allergenPct:  0,
        note:         'EU26 알레르겐 함유: ' + d.active.map(c => c.name + '(' + c.pct + '%)').join(', ')
      }, 0);
    }

    /* 알레르겐 성분 개별 행 */
    if (mode === 'components' || mode === 'both') {
      d.active.forEach((c, i) => {
        upsertRaw({
          code:         'RM-ALC-' + c.cas.replace(/[^0-9]/g,''),
          name:         c.name,
          inci:         c.name,
          unit:         'kg',
          supplier:     d.vendor || '',
          shelfDays:    730,
          stdCost:      0,
          storage:      '실온',
          ifraCategory: '',
          ifraLimit:    0,
          isAllergen:   true,
          cas:          c.cas,
          allergenPct:  c.pct,
          note:         '알레르겐 / 향료: ' + d.fragName + ' 내 ' + c.pct + '%'
        }, i + 10);
      });
    }

    if (typeof window.logEvent === 'function') window.logEvent('알레르겐 변환 반영: 신규 ' + created + ' / 수정 ' + updated);
    if (typeof window.saveDB   === 'function') window.saveDB();
    if (typeof window.renderRaw === 'function') window.renderRaw();
    if (typeof window.toast    === 'function') window.toast('✓ ERP 반영 완료 — 신규 ' + created + '건 / 수정 ' + updated + '건', 'success');
    window.acReset();
  };

  /* ── 초기화 ── */
  window.acReset = function () {
    window.__acData = null;
    document.getElementById('ac-file').value  = '';
    document.getElementById('ac-result')?.classList.add('hidden');
    document.getElementById('ac-drop')?.classList.remove('hidden');
  };

  /* ── 원료 마스터 페이지 진입 시 변환기 삽입 ── */
  /* document 전체 클릭 델리게이션 — goPage 래핑 불필요 */
  document.addEventListener('click', function (e) {
    const navBtn = e.target.closest('#nav-master-raw');
    if (navBtn) {
      setTimeout(buildAllergenConverter, 200);
    }
  }, true);  /* capture phase — goPage보다 먼저 실행 */

  /* page-master-raw 가 active 클래스 얻는 순간 MutationObserver 감지 */
  (function watchRawPage () {
    function attach () {
      const target = document.getElementById('page-master-raw');
      if (!target) return;
      new MutationObserver(function (mutations) {
        mutations.forEach(function (m) {
          if (m.attributeName === 'class' && target.classList.contains('active')) {
            setTimeout(buildAllergenConverter, 80);
          }
        });
      }).observe(target, { attributes: true, attributeFilter: ['class'] });
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', attach);
    } else {
      attach();
    }
  })();

  window.addEventListener('load', function () {
    setTimeout(function () {
      /* 현재 원료 페이지가 활성화돼 있으면 바로 삽입 */
      const active = document.querySelector('.page-section.active');
      if (active && active.id === 'page-master-raw') buildAllergenConverter();
    }, 600);
  });

  console.log('[SHIFTI ERP Patch v3.2-fixed] 로드 완료 — 데이터 초기화 버그, saveDB 복원, 매출 업로드 모듈 통합, 알레르겐 변환기 추가');

})();
