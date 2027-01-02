// =========================================================================
// PANI GOLD PROJECT - L&D DASHBOARD CORE (UI, FORMULA, HE, MANPOWER, TRAINER)
// =========================================================================

let currentChipStatus = 'ALL';
let showComplianceExtraColumns = false;

    /**
     * Compute bounded percentages: Mandatory % uses Target; Extra % & Total % share the combined pool (Target + Extra).
     */
    /**
     * Split rounded percentages so Done% + Pending% === 100.0% always,
     * never exceeds [0, 100], and never displays 100.0% when pending > 0 (or 0.0% when done > 0).
     */
    function calcSplitPct(done, total) {
      const t = Number(total || 0);
      const d = Math.max(0, Math.min(t, Number(done || 0)));
      if (!(t > 0)) return { raw: null, donePct: null, pendPct: null, doneText: '—', pendText: '—' };
      const raw = Math.max(0, Math.min(100, (d / t) * 100));
      let donePct = Math.round(raw * 10) / 10;
      if (d < t && donePct >= 100) donePct = 99.9;
      if (d > 0 && donePct <= 0) donePct = 0.1;
      const pendPct = Math.max(0, Math.round((100 - donePct) * 10) / 10);
      return {
        raw,
        donePct,
        pendPct,
        doneText: donePct.toFixed(1) + '%',
        pendText: pendPct.toFixed(1) + '%'
      };
    }

    function calcComplianceRates(target, done, extraDone, actualDone) {
      const t = Math.max(0, Number(target || 0));
      const d = Math.max(0, Number(done || 0));
      const e = Math.max(0, Number(extraDone || 0));
      const a = actualDone != null ? Math.max(0, Number(actualDone)) : (d + e);
      const pool = t + e;
      const clamp100 = v => Math.max(0, Math.min(100, v));
      return {
        mandatoryPct: t > 0 ? clamp100((d / t) * 100) : null,
        extraPct: pool > 0 ? clamp100((e / pool) * 100) : null,
        actualPct: pool > 0 ? clamp100((a / pool) * 100) : null,
        actualDone: a,
        pool
      };
    }

const __uiDebounceTimers = Object.create(null);
function debounceUi(key, fn, delay) {
  clearTimeout(__uiDebounceTimers[key]);
  __uiDebounceTimers[key] = setTimeout(fn, delay == null ? 140 : delay);
}
window.debounceUi = debounceUi;
window.applyComplianceFiltersDebounced = () => debounceUi('compSearch', applyComplianceFilters, 140);
window.filterOperatorTableDebounced = () => debounceUi('opSearch', filterOperatorTable, 140);
window.filterHeTrainingTableDebounced = () => debounceUi('heTrainSearch', () => window.filterHeTrainingTable && window.filterHeTrainingTable(), 140);
window.filterHeAssessmentTableDebounced = () => debounceUi('heAssessSearch', () => window.filterHeAssessmentTable && window.filterHeAssessmentTable(), 140);
window.setHeScoreSearchDebounced = val => debounceUi('heScoreSearch', () => window.setHeScoreSearch && window.setHeScoreSearch(val), 140);

    function formatCompliancePct(val) {
      return val == null || !Number.isFinite(val) ? '—' : `${val.toFixed(1)}%`;
    }

    function syncComplianceExtraToggleBtn(btnId, iconId, labelId, visible, disabled) {
      const btn = document.getElementById(btnId);
      const icon = document.getElementById(iconId);
      const label = document.getElementById(labelId);
      if (btn) {
        btn.setAttribute('aria-pressed', String(visible));
        btn.disabled = Boolean(disabled);
        btn.className = 'inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ' +
          (visible
            ? 'border-[#243B53] bg-[#243B53] text-white hover:bg-[#334E68]'
            : 'border-[#D4DDE8] bg-[#F2F5F9] text-[#364D66] hover:bg-[#E7EEF5]');
      }
      if (icon) icon.textContent = visible ? 'visibility_off' : 'visibility';
      if (label) label.textContent = visible ? 'Sembunyikan Lainnya & Total' : 'Tampilkan Selesai Lainnya & Total';
    }

    function applyComplianceExtraVisibility() {
      const show = Boolean(showComplianceExtraColumns);
      document.querySelectorAll('#compliance-table [data-extra-col]').forEach(el => {
        el.classList.toggle('hidden', !show);
      });
      const span = show ? '10' : '6';
      ['compliance-loading-placeholder', 'compliance-empty-state'].forEach(id => {
        const td = document.querySelector(`#${id} td`);
        if (td) td.setAttribute('colspan', span);
      });
      syncComplianceExtraToggleBtn('tm-extra-toggle-btn', 'tm-extra-toggle-icon', 'tm-extra-toggle-label', show, false);
      syncComplianceExtraToggleBtn('ca-extra-toggle-btn', 'ca-extra-toggle-icon', 'ca-extra-toggle-label', show, false);
    }

    function setComplianceChip(status) {
      currentChipStatus = status;
      updateChipStyles();
      applyComplianceFilters();
    }

    function updateChipStyles() {
      const chips = document.querySelectorAll('.compliance-chip');
      chips.forEach(chip => {
        const chipVal = chip.getAttribute('data-chip-status');
        if (chipVal === currentChipStatus) {
          chip.className = 'compliance-chip px-2.5 py-1 rounded font-label-sm text-label-sm font-medium transition-colors bg-primary text-on-primary';
        } else {
          chip.className = 'compliance-chip px-2.5 py-1 rounded font-label-sm text-label-sm font-medium transition-colors bg-surface-container-high text-on-surface hover:bg-surface-variant';
        }
      });
    }

    function clearSearchInput() {
      const input = document.getElementById('compliance-search-input');
      if (input) {
        input.value = '';
        document.getElementById('compliance-search-clear')?.classList.add('hidden');
        applyComplianceFilters();
      }
    }

    function resetComplianceFilters() {
      const searchInput = document.getElementById('compliance-search-input');
      const topHeaderSelect = document.querySelector('select[aria-label="Departemen Operasional"]');

      if (searchInput) searchInput.value = '';
      if (topHeaderSelect) topHeaderSelect.value = 'ALL';
      document.getElementById('compliance-search-clear')?.classList.add('hidden');

      currentChipStatus = 'ALL';
      updateChipStyles();
      applyComplianceFilters();
    }

    function applyComplianceFilters() {
      const searchInput = document.getElementById('compliance-search-input');
      const clearBtn = document.getElementById('compliance-search-clear');

      const query = (searchInput?.value || '').toLowerCase().trim();
      const selectedStatus = currentChipStatus || 'ALL';
      const selectedCategory = 'ALL';

      if (clearBtn) {
        if (query.length > 0) {
          clearBtn.classList.remove('hidden');
        } else {
          clearBtn.classList.add('hidden');
        }
      }

      const rows = document.querySelectorAll('#compliance-table-body .compliance-row');
      let visibleCount = 0;
      let totalDone = 0;
      let totalPending = 0;
      let totalMandatory = 0;
      let totalExtra = 0;
      let totalActualDone = 0;

      rows.forEach(row => {
        const deptName = (row.getAttribute('data-dept') || '').toLowerCase();
        const rowStatus = row.getAttribute('data-status') || '';
        const rowCategory = row.getAttribute('data-category') || '';

        const matchesQuery = query === '' || deptName.includes(query);
        const matchesStatus = selectedStatus === 'ALL' || rowStatus === selectedStatus;
        const matchesCategory = selectedCategory === 'ALL' || rowCategory === selectedCategory;

        if (matchesQuery && matchesStatus && matchesCategory) {
          row.style.display = '';
          visibleCount++;

          // Extract metrics from row attributes (or cells fallback for compact mocks)
          const parseIntAttr = attr => {
            const raw = row.getAttribute(attr);
            return raw != null && raw !== '' ? (parseInt(raw, 10) || 0) : null;
          };
          const attrDone = parseIntAttr('data-done');
          if (attrDone != null) {
            const pVal = parseIntAttr('data-pending') || 0;
            const tVal = parseIntAttr('data-total') || 0;
            const eVal = parseIntAttr('data-extra') || 0;
            const aVal = parseIntAttr('data-actual');
            totalDone += attrDone;
            totalPending += pVal;
            totalMandatory += tVal;
            totalExtra += eVal;
            totalActualDone += aVal != null ? aVal : (attrDone + eVal);
          } else {
            const cells = row.querySelectorAll('td');
            if (cells.length >= 4) {
              const dVal = parseInt(cells[1].textContent.replace(/[^0-9]/g, ''), 10) || 0;
              const pVal = parseInt(cells[2].textContent.replace(/[^0-9]/g, ''), 10) || 0;
              const tVal = parseInt(cells[3].textContent.replace(/[^0-9]/g, ''), 10) || 0;
              totalDone += dVal;
              totalPending += pVal;
              totalMandatory += tVal;
              if (cells.length >= 10) {
                const eVal = parseInt(cells[5].textContent.replace(/[^0-9]/g, ''), 10) || 0;
                const aVal = parseInt(cells[7].textContent.replace(/[^0-9]/g, ''), 10) || (dVal + eVal);
                totalExtra += eVal;
                totalActualDone += aVal;
              } else {
                totalActualDone += dVal;
              }
            }
          }
        } else {
          row.style.display = 'none';
        }
      });

      // Empty State handling
      const emptyRow = document.getElementById('compliance-empty-state');
      const foot = document.getElementById('compliance-table-foot');
      if (emptyRow) {
        if (rows.length > 0 && visibleCount === 0) {
          emptyRow.classList.remove('hidden');
          if (foot) foot.classList.add('hidden');
        } else {
          emptyRow.classList.add('hidden');
          if (foot && rows.length > 0) foot.classList.remove('hidden');
        }
      }

      // Update Count Badge
      const countBadge = document.getElementById('compliance-count-badge');
      if (countBadge) {
        countBadge.textContent = 'Menampilkan ' + visibleCount + ' dari ' + rows.length + ' departemen';
      }

      // Update Dynamic Footer metrics
      const footRates = calcComplianceRates(totalMandatory, totalDone, totalExtra, totalActualDone);
      const setFoot = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
      setFoot('foot-done', totalDone.toLocaleString('id-ID'));
      setFoot('foot-pending', totalPending.toLocaleString('id-ID'));
      setFoot('foot-total', totalMandatory.toLocaleString('id-ID'));
      setFoot('foot-rate', formatCompliancePct(footRates.mandatoryPct));
      setFoot('foot-extra', totalExtra.toLocaleString('id-ID'));
      setFoot('foot-extra-rate', formatCompliancePct(footRates.extraPct));
      setFoot('foot-actual-done', totalActualDone.toLocaleString('id-ID'));
      setFoot('foot-actual-rate', formatCompliancePct(footRates.actualPct));
    }

    // Update summary footer helper

function showToastNotification(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'pointer-events-auto flex items-center gap-2 px-4 py-3 rounded-lg bg-primary text-on-primary shadow-lg font-body-sm text-body-sm transition-all duration-300 opacity-0 translate-y-2';
    toast.innerHTML = `<span class="material-symbols-outlined text-[18px] text-tertiary-fixed">check_circle</span><span>${message}</span>`;
    container.appendChild(toast);
    requestAnimationFrame(() => {
      toast.classList.remove('opacity-0', 'translate-y-2');
    });
    setTimeout(() => {
      toast.classList.add('opacity-0', 'translate-y-2');
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  }

  // ---- Pembantu umum: motion dan render panel malas ----
  function motionBehavior() {
    return (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth';
  }
  // Render panel hanya saat tabnya dibuka; data baru hanya menandai panel "kotor".
  const LAZY = { cur: 9, fns: {}, dirty: {} };
  function runLazy(fn) { try { fn(); } catch (e) { console.error('Render panel gagal:', e); } }
  function lazyPanel(tab, fn, key) {
    key = key || 'main';
    (LAZY.fns[tab] = LAZY.fns[tab] || {})[key] = fn;
    if (LAZY.cur === tab) { LAZY.dirty[tab + ':' + key] = false; runLazy(fn); }
    else LAZY.dirty[tab + ':' + key] = true;
  }
  function flushLazyPanel(tab) {
    LAZY.cur = tab;
    const group = LAZY.fns[tab];
    if (!group) return false;
    Object.keys(group).forEach(k => {
      if (LAZY.dirty[tab + ':' + k]) { LAZY.dirty[tab + ':' + k] = false; runLazy(group[k]); }
    });
    return true;
  }
  window.lazyPanel = lazyPanel; window.flushLazyPanel = flushLazyPanel;

  function switchDashboardTab(tabIndex) {
    const tabMap = {
      1:  { panel: document.getElementById('panel-compliance'),       btn: document.getElementById('tab-btn-1') },
      5:  { panel: document.getElementById('panel-operators'),        btn: document.getElementById('tab-btn-5') },
      6:  { panel: document.getElementById('panel-manpower'),         btn: document.getElementById('tab-btn-6') },
      9:  { panel: document.getElementById('panel-summary'),          btn: document.getElementById('tab-btn-9') },
      10: { panel: document.getElementById('panel-data'),             btn: document.getElementById('tab-btn-10') },
      11: { panel: document.getElementById('panel-trainer-activity'), btn: document.getElementById('tab-btn-11') },
      12: { panel: document.getElementById('panel-employee-matrix'),  btn: document.getElementById('tab-btn-12') },
      13: { panel: document.getElementById('panel-report'),           btn: document.getElementById('tab-btn-13') },
      14: { panel: document.getElementById('panel-mitra'),            btn: document.getElementById('tab-btn-14') },
      15: { panel: document.getElementById('panel-mekanikal'),        btn: document.getElementById('tab-btn-15') }
    };
    const targetId = tabMap[tabIndex] ? tabIndex : 9;
    const activeClasses = ['border-primary', 'text-on-surface', 'font-semibold'];
    const inactiveClasses = ['border-transparent', 'text-on-surface-variant', 'font-medium'];

    Object.entries(tabMap).forEach(([key, entry]) => {
      const p = entry.panel;
      if (!p) return;
      if (Number(key) === targetId) p.classList.remove('hidden');
      else p.classList.add('hidden');
    });

    const hasLazy = flushLazyPanel(targetId);
    if (!hasLazy && targetId === 1 && typeof renderTrainingMatrixTab === 'function') {
      renderTrainingMatrixTab(activeTrainingMatrixTab, window.EXCEL_DATA || {});
    }
    if (!hasLazy && targetId === 9 && typeof renderExecutiveSummary === 'function') {
      renderExecutiveSummary(window.EXCEL_DATA || {});
    }
    if (targetId === 10 && typeof renderExplorer === 'function') {
      renderExplorer();
    }
    if (!hasLazy && targetId === 11 && typeof renderTrainerActivityDashboard === 'function') {
      renderTrainerActivityDashboard(window.EXCEL_DATA || {});
    }
    if (!hasLazy && targetId === 12 && typeof renderEmployeeMatrixDashboard === 'function') {
      renderEmployeeMatrixDashboard(window.EXCEL_DATA || {});
    }
    if (!hasLazy && targetId === 13 && typeof renderReportDashboard === 'function') {
      renderReportDashboard(window.EXCEL_DATA || {});
    }
    if (!hasLazy && targetId === 14 && typeof renderMitraDashboard === 'function') {
      renderMitraDashboard(window.EXCEL_DATA || {});
    }
    if (!hasLazy && targetId === 15 && typeof renderMekanikalDashboard === 'function') {
      renderMekanikalDashboard(window.EXCEL_DATA || {});
    }

    Object.entries(tabMap).forEach(([key, entry]) => {
      const b = entry.btn;
      if (!b) return;
      const isActive = Number(key) === targetId;
      if (b.classList.contains('monitor-tab')) {
        b.setAttribute('aria-selected', isActive ? 'true' : 'false');
        b.classList.toggle('bg-primary', isActive);
        b.classList.toggle('text-on-primary', isActive);
        b.classList.toggle('border-primary', isActive);
        b.classList.toggle('font-semibold', isActive);
        b.classList.toggle('text-on-surface-variant', !isActive);
        b.classList.toggle('border-surface-container', !isActive);
        b.classList.toggle('font-medium', !isActive);
      }
      const icon = b.querySelector('.material-symbols-outlined');
      const badge = b.querySelector('span[id]');
      if (isActive) {
        if (!b.classList.contains('monitor-tab')) {
          b.setAttribute('aria-selected', 'true');
          b.classList.remove(...inactiveClasses);
          b.classList.add(...activeClasses);
        }
        if (icon) {
          icon.classList.remove('text-on-surface-variant', 'text-primary');
          icon.classList.add(b.classList.contains('monitor-tab') ? 'text-on-primary' : 'text-primary');
        }
        if (badge) {
          badge.classList.remove('bg-surface-container', 'text-on-surface-variant');
          badge.classList.add('bg-neutral-900', 'text-white');
        }
      } else {
        if (!b.classList.contains('monitor-tab')) {
          b.setAttribute('aria-selected', 'false');
          b.classList.remove(...activeClasses);
          b.classList.add(...inactiveClasses);
        }
        if (icon) {
          icon.classList.remove('text-primary', 'text-on-primary');
          icon.classList.add('text-on-surface-variant');
        }
        if (badge) {
          badge.classList.remove('bg-neutral-900', 'text-white');
          badge.classList.add('bg-surface-container', 'text-on-surface-variant');
        }
      }
    });

    // Auto-scroll active tab into center view if navigation overflows
    const activeBtn = tabMap[targetId]?.btn;
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: motionBehavior(), block: 'nearest', inline: 'center' });
    }
    if (typeof updateTabScrollIndicators === 'function') {
      setTimeout(updateTabScrollIndicators, 200);
    }
    window.dispatchEvent(new CustomEvent('dash:tabchange', { detail: { tab: targetId } }));
  }
  window.switchDashboardTab = switchDashboardTab;

  // =========================================================================
  // Header Navigation: Visibility & Scroll Controls
  // =========================================================================

  // Sembunyikan / tampilkan header (tersimpan di perangkat)
  function applyHeaderVisibility(hidden) {
    document.body.classList.toggle('hdr-hidden', !!hidden);
    const btn = document.getElementById('btn-toggle-header');
    if (btn) btn.setAttribute('aria-expanded', hidden ? 'false' : 'true');
    const reveal = document.getElementById('header-reveal-btn');
    if (reveal) reveal.setAttribute('aria-hidden', hidden ? 'false' : 'true');
    setTimeout(() => { if (typeof updateTabScrollIndicators === 'function') updateTabScrollIndicators(); }, 250);
  }

  function toggleHeaderVisibility() {
    const hidden = !document.body.classList.contains('hdr-hidden');
    applyHeaderVisibility(hidden);
    try { localStorage.setItem('header_hidden', hidden ? '1' : '0'); } catch (e) {}
  }
  window.toggleHeaderVisibility = toggleHeaderVisibility;

  (function initHeaderVisibility() {
    const run = () => {
      let saved = false;
      try { saved = localStorage.getItem('header_hidden') === '1'; } catch (e) {}
      if (saved) applyHeaderVisibility(true);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
    else run();
  })();

  function scrollHeaderTabs(direction) {
    const nav = document.getElementById('dashboard-tab-bar');
    if (!nav) return;
    const amount = direction === 'left' ? -220 : 220;
    nav.scrollBy({ left: amount, behavior: motionBehavior() });
    setTimeout(updateTabScrollIndicators, 250);
  }

  function updateTabScrollIndicators() {
    const nav = document.getElementById('dashboard-tab-bar');
    const leftBtn = document.getElementById('tab-scroll-left');
    const rightBtn = document.getElementById('tab-scroll-right');
    const leftFade = document.getElementById('tab-fade-left');
    const rightFade = document.getElementById('tab-fade-right');
    if (!nav) return;

    const hasOverflow = nav.scrollWidth > nav.clientWidth + 4;
    const canScrollLeft = nav.scrollLeft > 6;
    const canScrollRight = nav.scrollLeft < (nav.scrollWidth - nav.clientWidth - 6);

    if (leftBtn) {
      if (hasOverflow && canScrollLeft) {
        leftBtn.classList.remove('opacity-0', 'pointer-events-none');
        leftBtn.classList.add('opacity-100', 'pointer-events-auto');
      } else {
        leftBtn.classList.add('opacity-0', 'pointer-events-none');
        leftBtn.classList.remove('opacity-100', 'pointer-events-auto');
      }
    }
    if (rightBtn) {
      if (hasOverflow && canScrollRight) {
        rightBtn.classList.remove('opacity-0', 'pointer-events-none');
        rightBtn.classList.add('opacity-100', 'pointer-events-auto');
      } else {
        rightBtn.classList.add('opacity-0', 'pointer-events-none');
        rightBtn.classList.remove('opacity-100', 'pointer-events-auto');
      }
    }
    if (leftFade) {
      leftFade.style.opacity = (hasOverflow && canScrollLeft) ? '1' : '0';
    }
    if (rightFade) {
      rightFade.style.opacity = (hasOverflow && canScrollRight) ? '1' : '0';
    }
  }

  window.scrollHeaderTabs = scrollHeaderTabs;
  window.updateTabScrollIndicators = updateTabScrollIndicators;

  document.addEventListener('DOMContentLoaded', () => {
    const nav = document.getElementById('dashboard-tab-bar');
    if (nav) {
      nav.addEventListener('scroll', updateTabScrollIndicators, { passive: true });
    }
    window.addEventListener('resize', updateTabScrollIndicators, { passive: true });
    setTimeout(updateTabScrollIndicators, 300);
  });

  // Table Sorting for Compliance Audit Table
  let currentSortCol = null;
  let currentSortAsc = true;

  function toggleSortCompliance(col) {
    const tbody = document.getElementById('compliance-table-body');
    if (!tbody) return;

    if (currentSortCol === col) {
      currentSortAsc = !currentSortAsc;
    } else {
      currentSortCol = col;
      currentSortAsc = col === 'dept';
    }

    ['dept', 'done', 'pending', 'total', 'pencapaian', 'extra', 'extraPct', 'actual', 'actualPct'].forEach(key => {
      const icon = document.getElementById('sort-icon-' + key);
      const colKey = key === 'actual' ? 'actualDone' : key;
      if (icon) {
        if (colKey === col) {
          icon.textContent = currentSortAsc ? 'keyboard_arrow_up' : 'keyboard_arrow_down';
          icon.classList.add('text-secondary');
        } else {
          icon.textContent = 'keyboard_arrow_down';
          icon.classList.remove('text-secondary');
        }
      }
    });

    const NUMERIC_SORT_COLS = {
      done: [1, false],
      pending: [2, false],
      total: [3, false],
      pencapaian: [4, true],
      extra: [5, false],
      extraPct: [6, true],
      actualDone: [7, false],
      actualPct: [8, true]
    };

    const rows = Array.from(tbody.querySelectorAll('.compliance-row'));
    rows.sort((a, b) => {
      if (col === 'dept') {
        const valA = (a.getAttribute('data-dept') || '').toLowerCase();
        const valB = (b.getAttribute('data-dept') || '').toLowerCase();
        return currentSortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      const spec = NUMERIC_SORT_COLS[col];
      if (!spec) return 0;
      const cellsA = a.querySelectorAll('td');
      const cellsB = b.querySelectorAll('td');
      const [idx, isFloat] = spec;
      if (cellsA.length <= idx || cellsB.length <= idx) return 0;
      const parseCell = cell => {
        const raw = cell.textContent.trim();
        if (!raw || raw === '—') return -1;
        return isFloat ? (parseFloat(raw.replace(/[^0-9.]/g, '')) || 0) : (parseInt(raw.replace(/[^0-9]/g, ''), 10) || 0);
      };
      const valA = parseCell(cellsA[idx]);
      const valB = parseCell(cellsB[idx]);
      return currentSortAsc ? valA - valB : valB - valA;
    });

    const emptyRow = document.getElementById('compliance-empty-state');
    rows.forEach(r => tbody.insertBefore(r, emptyRow));
  }

const FORMULA_REGISTRY = {
    'donut-mandatory': {
      title: 'Donut Chart: Status Tab Training Matrix',
      subtitle: 'Kepatuhan • Status pada Tab Aktif',
      desc: 'Safety dan All dihitung live dari JCS × Manpower Internal × Training Realization.',
      formula: 'Persentase selesai = jumlah selesai ÷ target peserta × 100%.',
      sheet: 'COMPETENCY LIST × JOB_STANDART_X_COMPETENCY × Manpower Internal × Training Realization',
      getDetail: () => {
        const activeTab = document.querySelector('[data-training-matrix-tab][aria-selected="true"]');
        const rate = document.getElementById('donut-safety-rate')?.textContent || '—';
        const target = document.getElementById('compliance-mandatory-sub')?.textContent;
        const done = document.getElementById('donut-safety-done')?.textContent || '0';
        const pending = document.getElementById('donut-safety-pend')?.textContent || '—';
        return [
          { label: 'Tab Aktif', val: activeTab?.textContent.trim() || '-' },
          { label: 'Target Peserta', val: target || '-' },
          { label: 'Sudah Selesai', val: done },
          { label: 'Belum Selesai', val: pending },
          { label: 'Persentase', val: rate }
        ];
      }
    },
    'training-matrix-dept': {
      title: 'Pencapaian per Departemen pada Tab Aktif',
      subtitle: 'Kepatuhan • Data live JCS dan Manpower Internal',
      desc: 'Safety dihitung dari aturan JCS kategori Mandatory; All memakai modul terpetakan sesuai mode JCS aktif. Tabel dan grafik tab ini memakai hitungan live yang sama.',
      formula: 'Pencapaian departemen (%) = modul JCS selesai ÷ total modul JCS yang diwajibkan untuk personel Internal pada departemen terpetakan × 100%; hanya training tab yang berkode dan terpetakan yang dihitung.',
      sheet: 'COMPETENCY LIST × JOB_STANDART_X_COMPETENCY × Manpower Internal × Training Realization',
      getDetail: () => {
        const activeTab = document.querySelector('[data-training-matrix-tab][aria-selected="true"]');
        const note = document.getElementById('training-matrix-dept-note');
        return [
          { label: 'Tab Aktif', val: activeTab?.textContent.trim() || '-' },
          { label: 'Cakupan / batasan', val: note?.textContent.trim() || '-' }
        ];
      }
    },
    'benchmark-dept': {
      title: 'Tabel Audit & Benchmark Kepatuhan 16 Departemen',
      subtitle: 'Panel 1 • Audit Kepatuhan Departemen (Live Data JCS)',
      desc: 'Audit kepatuhan pemenuhan standar kompetensi per departemen operasional Pani Gold Project. Cakupan mengikuti tab Training Matrix serta filter Work Area & Level yang sedang aktif.',
      formula: 'Completion % = (Sudah Selesai Wajib ÷ Total Target Wajib Tab Aktif) × 100%\n% Lainnya = Selesai Lainnya ÷ (Total Target Wajib + Selesai Lainnya) × 100%\n% Total Selesai = Total Selesai ÷ (Total Target Wajib + Selesai Lainnya) × 100%',
      sheet: 'Manpower Internal × JOB_STANDART_X_COMPETENCY × COMPETENCY LIST × trainingRealization',
      getDetail: () => {
        const footDone = document.getElementById('foot-done')?.textContent || '0';
        const footPending = document.getElementById('foot-pending')?.textContent || '0';
        const footTotal = document.getElementById('foot-total')?.textContent || '0';
        const footRate = document.getElementById('foot-rate')?.textContent || '—';
        const footExtra = document.getElementById('foot-extra')?.textContent || '0';
        const footExtraRate = document.getElementById('foot-extra-rate')?.textContent || '—';
        const footActual = document.getElementById('foot-actual-done')?.textContent || footDone;
        const footActualRate = document.getElementById('foot-actual-rate')?.textContent || '—';
        const auditTitle = document.getElementById('compliance-audit-title')?.textContent?.trim() || 'Tabel Audit Departemen';
        const sourceText = document.getElementById('compliance-audit-source')?.textContent?.replace(/^Sumber data live:\s*/i, '').trim()
          || 'Manpower Internal × JOB_STANDART_X_COMPETENCY × Realisasi Training';
        const totalLabel = document.querySelector('#sort-th-total span')?.textContent?.trim() || 'Total Mandatory';
        return [
          { label: 'Cakupan Aktif', val: auditTitle },
          { label: 'Sumber Data', val: sourceText },
          { label: 'Kolom Selesai (Target)', val: `Realisasi Done atas target tab (Total: ${footDone})` },
          { label: 'Kolom Belum Selesai', val: `Selisih Target - Selesai (Total: ${footPending})` },
          { label: `Kolom ${totalLabel}`, val: `JCS (jabatan, Dept×Level, & lintas dept) × Manpower (Total: ${footTotal})` },
          { label: 'Kolom Completion % Wajib', val: `Persentase khusus target wajib: ${footRate}` },
          { label: 'Kolom Selesai Lainnya', val: `${footExtra} selesai Non-Mandatory / luar JCS (${footExtraRate} dari pool)` },
          { label: 'Kolom Total Selesai', val: `${footActual} selesai aktual (${footActualRate} dari pool)` },
          { label: 'Kriteria Status', val: 'High: ≥ 50.0% | Medium: 40.0% – 49.9% | Low: < 40.0%' }
        ];
      }
    },
    'op-telemetry': {
      title: 'Telemetri Operator Mining & Engineering',
      subtitle: 'Panel 1 • Telemetri Operasional 1',
      desc: 'Kepatuhan pelatihan penyegaran (refresher) unit alat berat untuk operator tambang & engineering.',
      formula: 'Persentase Selesai (%) = (Operator Refresh Selesai / Total Operator) × 100%',
      sheet: 'Operator Data Mining & Engineer (Kolom: Refresh Status, CREW, UNIT_Name)',
      getDetail: () => {
        const tot = document.getElementById('op-total-count')?.textContent || '0';
        const comp = document.getElementById('op-completed-val')?.textContent || '0';
        const pend = document.getElementById('op-pending-val')?.textContent || '0';
        const crew = document.getElementById('op-crew-summary')?.textContent || '-';
        return [
          { label: 'Total Operator', val: tot },
          { label: 'Operator Selesai Refresher', val: comp },
          { label: 'Operator Belum Refresher', val: pend },
          { label: 'Distribusi Crew', val: crew }
        ];
      }
    },
    'interview-telemetry': {
      title: 'Telemetri Assessment HE & KIMPER',
      subtitle: 'Panel Ringkasan • Telemetri Operasional 2',
      desc: 'Tingkat kelulusan dan kompetensi operator HE (termasuk rekap interview yang dilebur) dari tab heRecord.',
      formula: 'Kelulusan (%) = (Status Teks Kompeten/Lulus / Total Terevaluasi) × 100%',
      sheet: 'heRecord (Kolom: ASSESSMENT KIMPER, STATUS KIMPER, KETERANGAN, Unit)',
      getDetail: () => {
        const tot = document.getElementById('interview-total-count')?.textContent || '0';
        const komp = document.getElementById('interview-kompeten-val')?.textContent || '0';
        const tidak = document.getElementById('interview-tidak-val')?.textContent || '0';
        const units = document.getElementById('interview-top-units')?.textContent || '-';
        return [
          { label: 'Total Assessment HE', val: tot },
          { label: 'Kompeten / Lulus', val: komp },
          { label: 'Tidak / Belum Kompeten', val: tidak },
          { label: 'Unit Terbanyak Diuji', val: units }
        ];
      }
    },
    'job-standards': {
      title: 'Standarisasi Jabatan & Matriks Kompetensi',
      subtitle: 'Panel 1 • Telemetri Operasional 3',
      desc: 'Struktur posisi jabatan dan aturan kebutuhan kompetensi JCS 3 lapis (Jabatan, Departemen×Level, dan Lintas Departemen).',
      formula: 'Aturan Karyawan = Jabatan (Dept + Job Title) ∪ Umum Dept×Level ∪ Umum Lintas Dept (Level)',
      sheet: 'JOB STANDART × JOB_STANDART_X_COMPETENCY × COMPETENCY LIST',
      getDetail: () => {
        const pos = document.getElementById('job-standards-count')?.textContent || '-';
        const rules = document.getElementById('job-matrix-rules')?.textContent || '-';
        const comp = document.getElementById('job-competency-count')?.textContent || '-';
        const mp = document.getElementById('job-manpower-count')?.textContent || '-';
        const rs = window.JCS_RULE_SUMMARY;
        const rows = [
          { label: 'Posisi Jabatan', val: pos },
          { label: 'Pemetaan Aturan JCS', val: rules },
          { label: 'Standar Modul Terdaftar', val: comp },
          { label: 'Total Karyawan Terkait', val: mp }
        ];
        if (rs && rs.total) {
          rows.push({
            label: 'Rincian 3 Lapis JCS',
            val: `${Number(rs.position || 0).toLocaleString('id-ID')} per jabatan • ${Number(rs.deptLevel || 0).toLocaleString('id-ID')} Dept×Level • ${Number(rs.siteWide || 0).toLocaleString('id-ID')} lintas dept`
          });
        }
        return rows;
      }
    },
    'assess-telemetry': {
      title: 'Telemetri Hasil Asesmen Online',
      subtitle: 'Panel 1 • Telemetri Operasional 4',
      desc: 'Hasil ujian daring dan sertifikasi modul karyawan.',
      formula: 'Kelulusan (%) = (Ujian Lulus / Total Ujian) × 100% | Rata-rata = Σ finalScore / Jumlah Nilai Valid',
      sheet: 'Hasil Asesmen (Kolom: Pass Status, finalScore, certificateModuleName)',
      getDetail: () => {
        const tot = document.getElementById('assess-total')?.textContent || '0';
        const pass = document.getElementById('assess-pass')?.textContent || '-';
        const avg = document.getElementById('assess-avg')?.textContent || '-';
        const top = document.getElementById('assess-top')?.textContent || '-';
        return [
          { label: 'Total Ujian', val: tot },
          { label: 'Kelulusan Ujian', val: pass },
          { label: 'Rata-rata Nilai', val: avg },
          { label: 'Modul Teratas Diikuti', val: top }
        ];
      }
    },
    'sim-telemetry': {
      title: 'Telemetri Sesi Simulator',
      subtitle: 'Panel 1 • Telemetri Operasional 5',
      desc: 'Pencatatan jam terbang dan materi pelatihan simulator alat berat.',
      formula: 'Peserta Unik = Count(Distinct employeeId) | Total Sesi = Count(Baris Sesi Simulator)',
      sheet: 'Hasil Simulator (Kolom: employeeId, simulatorType, simulatorMaterial)',
      getDetail: () => {
        const tot = document.getElementById('sim-total')?.textContent || '0';
        const ppl = document.getElementById('sim-people')?.textContent || '-';
        const typ = document.getElementById('sim-types')?.textContent || '-';
        const top = document.getElementById('sim-top')?.textContent || '-';
        return [
          { label: 'Total Sesi Simulator', val: tot },
          { label: 'Peserta Unik Terlatih', val: ppl + ' orang' },
          { label: 'Jenis Simulator', val: typ },
          { label: 'Materi Teratas', val: top }
        ];
      }
    },
    'kpi-op-total': {
      title: 'Total Operator Refresh',
      subtitle: 'Panel Operator • Dashboard Refresh',
      desc: 'Jumlah seluruh rekaman operator refresh dari tab heRecord (subset Refresh Operator).',
      formula: 'Total Operator Refresh = Count(Baris Refresh di heRecord)',
      sheet: 'heRecord (Sheet Asal / Refresh Status)',
      getDetail: () => [
        { label: 'Total Operator Refresh', value: document.getElementById('opKpiTotal')?.textContent || '0', note: 'Subset Refresh' },
        { label: 'Sebaran Kelompok', value: document.getElementById('opKpiCrews')?.textContent || '-', note: 'Departemen / Crew' },
        { label: 'Sumber Data', value: 'Google Sheets: heRecord', note: 'Data operasional HE' }
      ]
    },
    'kpi-op-refresher': {
      title: 'Tingkat Penyelesaian Refresher Operator',
      subtitle: 'Panel Operator • Dashboard Refresh',
      desc: 'Persentase operator yang telah menyelesaikan pembelajaran penyegaran (refresher learning) unit alat berat.',
      formula: 'Refresher Rate (%) = (Operator Status Completed / Total Operator Refresh) × 100%',
      sheet: 'heRecord (Kolom Refresh Status)',
      getDetail: () => [
        { label: 'Tingkat Refresher', value: document.getElementById('opKpiRefresherPct')?.textContent || '0%', note: 'Selesai refresher' },
        { label: 'Rincian Status', value: document.getElementById('opKpiRefresherCounts')?.textContent || '-', note: 'Selesai vs Belum' },
        { label: 'Kriteria Lulus', value: 'Completed / Selesai / Sudah / OK', note: 'Standar evaluasi lapangan' }
      ]
    },
    'kpi-op-fleet': {
      title: 'Populasi Model Armada Fleet Unit',
      subtitle: 'Panel Operator • Dashboard Refresh',
      desc: 'Distribusi model alat berat yang dioperasikan di Pani Gold Project.',
      formula: 'Populasi Model = Count(Operator per Unit)',
      sheet: 'heRecord (Kolom Unit)',
      getDetail: () => [
        { label: 'Model Terbanyak', value: document.getElementById('opKpiTopUnit')?.textContent || '-', note: 'Dump Truck & Hauler' },
        { label: 'Konsentrasi Teratas', value: document.getElementById('opKpiTopUnitSub')?.textContent || '-', note: 'Unit armada' },
        { label: 'Total Varian Alat', value: document.getElementById('opKpiUnitModels')?.textContent || '-', note: 'Model terdaftar' }
      ]
    },
    'kpi-op-refresh-hours': {
      title: 'Total Durasi & Trainer Refresh',
      subtitle: 'Panel Operator • Dashboard Refresh',
      desc: 'Akumulasi jam pelatihan refresher dari kolom Durasi/ Jam serta jumlah trainer dan company yang terlibat.',
      formula: 'Total Jam = Sum(Durasi/ Jam pada baris Refresh)',
      sheet: 'heRecord (Kolom Durasi/ Jam & Nama Trainer/INSTRUCTUR)',
      getDetail: () => [
        { label: 'Total Jam Refresh', value: document.getElementById('opKpiRefreshHours')?.textContent || '0 Jam', note: 'Akumulasi durasi' },
        { label: 'Trainer & Company', value: document.getElementById('opKpiRefreshMeta')?.textContent || '-', note: 'Cakupan pelaksanaan' }
      ]
    },
    'kpi-he-train-sessions': {
      title: 'Total Peserta Training HE',
      subtitle: 'Panel Operator • Dashboard Training HE',
      desc: 'Jumlah rekaman pelatihan Heavy Equipment (non-refresh) dari tab heRecord beserta jumlah operator unik.',
      formula: 'Total Rekaman = Count(Baris Training HE di heRecord)',
      sheet: 'heRecord (Kolom Sheet Asal & JENIS TRAINING)',
      getDetail: () => [
        { label: 'Total Rekaman', value: document.getElementById('heTrainKpiTotal')?.textContent || '0', note: 'Peserta / sesi' },
        { label: 'Operator Unik', value: document.getElementById('heTrainKpiUnique')?.textContent || '-', note: 'Berdasarkan ID / Nama' }
      ]
    },
    'kpi-he-train-hours': {
      title: 'Total Jam Training HE',
      subtitle: 'Panel Operator • Dashboard Training HE',
      desc: 'Akumulasi durasi pelatihan Heavy Equipment berdasarkan kolom Durasi/ Jam.',
      formula: 'Total Jam = Sum(Durasi/ Jam pada baris Training HE)',
      sheet: 'heRecord (Kolom Durasi/ Jam)',
      getDetail: () => [
        { label: 'Total Jam', value: document.getElementById('heTrainKpiHours')?.textContent || '0 Jam', note: 'Akumulasi durasi' },
        { label: 'Rata-rata', value: document.getElementById('heTrainKpiAvgHours')?.textContent || '-', note: 'Per rekaman berisi durasi' }
      ]
    },
    'kpi-he-train-types': {
      title: 'Variasi Jenis Training HE',
      subtitle: 'Panel Operator • Dashboard Training HE',
      desc: 'Jumlah kategori pelatihan pada kolom JENIS TRAINING beserta jenis training terbanyak dan variasi unit.',
      formula: 'Jenis Training = CountUnique(JENIS TRAINING)',
      sheet: 'heRecord (Kolom JENIS TRAINING & Unit)',
      getDetail: () => [
        { label: 'Jumlah Jenis Training', value: document.getElementById('heTrainKpiTypes')?.textContent || '0', note: 'Kategori unik' },
        { label: 'Jenis Terbanyak', value: document.getElementById('heTrainKpiTopType')?.textContent || '-', note: 'Paling sering dijalankan' },
        { label: 'Varian Unit', value: document.getElementById('heTrainKpiUnits')?.textContent || '-', note: 'Model alat berat' }
      ]
    },
    'kpi-he-train-trainers': {
      title: 'Trainer & Perusahaan Training HE',
      subtitle: 'Panel Operator • Dashboard Training HE',
      desc: 'Jumlah instruktur/trainer unik yang mengajar Training HE serta jumlah company peserta.',
      formula: 'Trainer Aktif = CountUnique(Nama Trainer/INSTRUCTUR)',
      sheet: 'heRecord (Kolom Nama Trainer/INSTRUCTUR & Company)',
      getDetail: () => [
        { label: 'Trainer Aktif', value: document.getElementById('heTrainKpiTrainers')?.textContent || '0', note: 'Instruktur unik' },
        { label: 'Company Terlibat', value: document.getElementById('heTrainKpiCompanies')?.textContent || '-', note: 'Perusahaan peserta' }
      ]
    },
    'kpi-he-assess-total': {
      title: 'Total Assessment HE & KIMPER',
      subtitle: 'Panel Operator • Dashboard Assessment HE',
      desc: 'Jumlah seluruh rekaman evaluasi/assessment HE dan KIMPER dari tab heRecord.',
      formula: 'Total Assessment = Count(Baris Assessment HE / KIMPER di heRecord)',
      sheet: 'heRecord (Kolom ASSESSMENT KIMPER, STATUS KIMPER, Sheet Asal)',
      getDetail: () => [
        { label: 'Total Assessment', value: document.getElementById('heAssessKpiTotal')?.textContent || '0', note: 'Rekaman evaluasi' },
        { label: 'Operator Unik', value: document.getElementById('heAssessKpiUnique')?.textContent || '-', note: 'Peserta unik' }
      ]
    },
    'kpi-he-assess-pass': {
      title: 'Tingkat Kompeten / Lulus Assessment HE',
      subtitle: 'Panel Operator • Dashboard Assessment HE',
      desc: 'Persentase hasil lulus/kompeten berdasarkan kolom ASSESSMENT KIMPER (dan cadangan KETERANGAN/STATUS KIMPER).',
      formula: 'Pass Rate (%) = (Lulus/Kompeten / Total Terevaluasi) × 100%',
      sheet: 'heRecord (Kolom ASSESSMENT KIMPER)',
      getDetail: () => [
        { label: 'Tingkat Kelulusan', value: document.getElementById('heAssessKpiPassRate')?.textContent || '0%', note: 'Kompeten / Lulus' },
        { label: 'Rincian Hasil', value: document.getElementById('heAssessKpiPassDetail')?.textContent || '-', note: 'Lulus vs Tidak/Belum' }
      ]
    },
    'kpi-he-assess-kimper': {
      title: 'Status KIMPER Aktif / Terbit',
      subtitle: 'Panel Operator • Dashboard Assessment HE',
      desc: 'Jumlah rekaman dengan STATUS KIMPER aktif/terbit/valid/completed pada tab heRecord.',
      formula: 'KIMPER Aktif = Count(STATUS KIMPER Aktif/Terbit/Valid)',
      sheet: 'heRecord (Kolom STATUS KIMPER)',
      getDetail: () => [
        { label: 'KIMPER Aktif', value: document.getElementById('heAssessKpiKimperActive')?.textContent || '0', note: 'Status aktif/terbit' },
        { label: 'Rincian Status', value: document.getElementById('heAssessKpiKimperDetail')?.textContent || '-', note: 'Cakupan data' },
        { label: 'Varian Unit', value: document.getElementById('heAssessKpiUnits')?.textContent || '-', note: 'Unit alat berat' }
      ]
    },
    'kpi-he-assess-units': {
      title: 'Cakupan Assessor, Company & Unit Assessment HE',
      subtitle: 'Panel Operator • Dashboard Assessment HE',
      desc: 'Jumlah trainer/assessor unik, perusahaan peserta, dan variasi unit alat berat yang tercatat pada subset Assessment HE (termasuk interview yang dilebur) di tab heRecord.',
      formula: 'Assessor Aktif = CountUnique(Nama Trainer/INSTRUCTUR pada baris Assessment HE)',
      sheet: 'heRecord (Kolom Nama Trainer/INSTRUCTUR, Company, Unit)',
      getDetail: () => [
        { label: 'Assessor / Trainer Aktif', value: document.getElementById('heAssessKpiTrainers')?.textContent || '0', note: 'Instruktur / penguji unik' },
        { label: 'Cakupan Company & Unit', value: document.getElementById('heAssessKpiCompanies')?.textContent || '-', note: 'Perusahaan & model alat' },
        { label: 'Sumber Data', value: 'heRecord', note: 'Seluruh data Assessment & Interview dilebur' }
      ]
    },
    'kpi-he-assess-scores': {
      title: 'Nilai Pre-Test & Post-Test Assessment HE',
      subtitle: 'Panel Operator • Dashboard Assessment HE',
      desc: 'Rata-rata skor Pre-Test dan Post-Test dari kolom Nilai Pre-Test & Nilai Post-Test pada tab heRecord.',
      formula: 'Avg Pre/Post = Total Nilai ÷ Jumlah Rekaman Bernilai',
      sheet: 'heRecord (Kolom Nilai Pre-Test & Nilai Post-Test)',
      getDetail: () => [
        { label: 'Rata-rata Pre-Test', value: document.getElementById('heScoreKpiPre')?.textContent || '—', note: 'Skor awal sebelum pelatihan/uji' },
        { label: 'Rata-rata Post-Test', value: document.getElementById('heScoreKpiPost')?.textContent || '—', note: 'Skor akhir pasca evaluasi' },
        { label: 'Cakupan Data Nilai', value: document.getElementById('heScoreKpiCoverage')?.textContent || '0', note: 'Rekaman bernilai' }
      ]
    },
    'kpi-mp-total': {
      title: 'Total Tenaga Kerja Aktif (Manpower)',
      subtitle: 'Panel 4 • Demografi Manpower',
      desc: 'Jumlah personel unik aktif dari sheet Manpower Internal dan Mitra/External. Baris digabung hanya bila ID valid dan Nama sama; ID sama dengan nama berbeda tetap dihitung sebagai orang terpisah. Data tanpa ID memakai pasangan Nama+Perusahaan.',
      formula: 'Total unik = personel berstatus Active/Aktif (kunci: ID+Nama untuk ID valid, Nama+Perusahaan untuk ID kosong/generik). Kategori entity mengikuti kolom Status ke-2/entity di sheet bila tersedia.',
      sheet: 'manpowerInternal + manpowerMitra',
      getDetail: () => [
        { label: 'Total Manpower Terdata', value: (window.allManpowerList || []).length.toLocaleString('id-ID'), note: 'ID+Nama unik + identitas Nama/Perusahaan inferensi' },
        { label: 'Cakupan Departemen', value: `${new Set((window.allManpowerList || []).map(row => getManpowerDeptMeta(row.department).key)).size.toLocaleString('id-ID')} Departemen`, note: 'Dihitung dari personel konsolidasi' },
        { label: 'Sumber Data', value: 'manpowerInternal + manpowerMitra', note: 'ID+Nama sama (dalam maupun lintas sheet) digabung; ID bentrok beda nama dipisah' }
      ]
    },
    'kpi-mp-entity': {
      title: 'Proporsi Tenaga Kerja Mitra',
      subtitle: 'Panel 4 • Demografi Manpower',
      desc: 'Persentase personel dari sheet Mitra/External terhadap total personel unik konsolidasi. Mitra diprioritaskan jika identitas tercatat di kedua sheet.',
      formula: 'Mitra (%) = (personel sheet Mitra dalam konsolidasi / total personel unik konsolidasi) × 100%',
      sheet: 'manpowerMitra / manpower_external',
      getDetail: () => [
        { label: 'Proporsi Mitra', value: document.getElementById('mpKpiLsPct')?.textContent || '0%', note: 'Porsi tenaga kerja' },
        { label: 'Jumlah Karyawan Mitra', value: document.getElementById('mpKpiLsCount')?.textContent || '-', note: 'ID unik + identitas Nama/Perusahaan inferensi' },
        { label: 'Karakteristik', value: 'Mayoritas operasional lapangan & non-staff', note: 'Komposisi terbesar di site' }
      ]
    },
    'kpi-mp-mdka': {
      title: 'Proporsi Manpower Internal',
      subtitle: 'Panel 4 • Demografi Manpower',
      desc: 'Persentase personel dari sheet Manpower Internal terhadap total personel unik konsolidasi.',
      formula: 'Internal (%) = (personel sheet Internal dalam konsolidasi / total personel unik konsolidasi) × 100%',
      sheet: 'manpowerInternal',
      getDetail: () => [
        { label: 'Proporsi Internal', value: document.getElementById('mpKpiMdkaPct')?.textContent || '0%', note: 'Sumber sheet internal' },
        { label: 'Jumlah Manpower Internal', value: document.getElementById('mpKpiMdkaCount')?.textContent || '-', note: 'ID unik + identitas Nama/Perusahaan inferensi' },
        { label: 'Sumber', value: 'Manpower Internal', note: 'Kategori ditentukan sheet sumber' }
      ]
    },
    'kpi-mp-level': {
      title: 'Struktur Jenjang Piramida Non-Staff',
      subtitle: 'Panel 4 • Demografi Manpower',
      desc: 'Rasio tenaga kerja jenjang Non-Staff (operator, teknisi, helper, kru lapangan) dibandingkan jenjang Staff & Pengawas.',
      formula: 'Non-Staff (%) = (Jumlah Non-Staff / Total Manpower) × 100%',
      sheet: 'manpowerInternal + manpowerMitra (kolom level)',
      getDetail: () => [
        { label: 'Persentase Non-Staff', value: document.getElementById('mpKpiNonStaffPct')?.textContent || '0%', note: 'Dominan lapangan' },
        { label: 'Komposisi Riil', value: document.getElementById('mpKpiNonStaffCount')?.textContent || '-', note: 'Non-Staff vs Staff+' },
        { label: 'Piramida Organisasi', value: 'Dasar piramida operasi tambang & pabrik', note: 'Target utama TNA operasional' }
      ]
    }
  };

  window.openFormulaModal = function(key) {
    const item = FORMULA_REGISTRY[key];
    if (!item) return;

    document.getElementById('formula-modal-title').textContent = item.title;
    document.getElementById('formula-modal-subtitle').textContent = item.subtitle || 'Formula matematis & angka riil';
    document.getElementById('formula-modal-desc').textContent = item.desc;
    document.getElementById('formula-modal-formula').textContent = item.formula;
    document.getElementById('formula-modal-sheet').textContent = item.sheet;

    const rowsContainer = document.getElementById('formula-modal-rows');
    rowsContainer.innerHTML = '';
    const details = item.getDetail ? item.getDetail() : [];
    details.forEach(d => {
      const row = document.createElement('div');
      row.className = 'flex items-center justify-between p-2 rounded bg-surface-container-low font-body-sm text-body-sm';
      const label = document.createElement('span');
      label.className = 'text-on-surface-variant font-medium';
      label.textContent = `${d.label || '-'}:`;
      const valueWrap = document.createElement('span');
      valueWrap.className = 'flex flex-col items-end gap-0.5';
      const value = document.createElement('span');
      value.className = 'font-mono font-semibold text-on-surface text-right';
      value.textContent = String(d.val ?? d.value ?? '-');
      valueWrap.appendChild(value);
      if (d.note) {
        const note = document.createElement('span');
        note.className = 'text-right text-[12px] text-on-surface-variant';
        note.textContent = String(d.note);
        valueWrap.appendChild(note);
      }
      row.append(label, valueWrap);
      rowsContainer.appendChild(row);
    });

    const modal = document.getElementById('formula-modal');
    if (modal) modal.classList.remove('hidden');
  };

  window.closeFormulaModal = function() {
    const modal = document.getElementById('formula-modal');
    if (modal) modal.classList.add('hidden');
  };

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') window.closeFormulaModal();
  });

// ===== HELPER BERSAMA (aman dipakai semua fungsi render) =====
  function escHtml(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function isRefresherDone(raw) {
    const s = String(raw == null ? '' : raw).toLowerCase().trim();
    if (!s) return false;
    if (/\bnot\b|belum|tidak|pending|overdue|expired|proses/.test(s)) return false;
    return /complet|selesai|sudah|\bdone\b|^ok$|lulus|\bpass/.test(s);
  }
  function isPassStatus(raw) {
    const s = String(raw == null ? '' : raw).toLowerCase().trim();
    if (!s) return false;
    if (/tidak|belum|gagal|fail|false|remidi|remedial|\bnot\b/.test(s)) return false;
    return /lulus|\bpass|^ok$|^true$/.test(s);
  }
  function parseScore(v) {
    if (v == null || v === '') return NaN;
    if (typeof v === 'number') return v;
    return parseFloat(String(v).trim().replace(',', '.'));
  }
  function crewLetter(raw) {
    const m = String(raw == null ? '' : raw).toUpperCase().match(/(?:^|[^A-Z])([A-D])(?:$|[^A-Z])/);
    return m ? m[1] : '';
  }
  function isInactiveStatus(raw) {
    return /resign|non.?aktif|non.?active|inactive|tidak aktif|terminat|pensiun|\bphk\b|keluar|end of contract|\beoc\b/.test(String(raw == null ? '' : raw).toLowerCase());
  }
  function classifyLevel(raw) {
    const s = String(raw == null || raw === '' ? 'Non-Staff' : raw).toLowerCase().trim();
    if (/\bnon\b|non-|operator|helper|kru|crew/.test(s)) return { std: 'Non-Staff', bucket: 'non' };
    if (/\bgm\b|general manager|exec|director|direktur|\bc[eofi]o\b/.test(s)) return { std: 'Executive & GM', bucket: 'spv' };
    if (/superintendent|\bsi\b|\bsupt\b/.test(s)) return { std: 'Superintendent', bucket: 'spv' };
    if (/\basst\b|assistant|asisten/.test(s) && /manager|mgr/.test(s)) return { std: 'Asst Manager', bucket: 'spv' };
    if (/manager|mgr/.test(s)) return { std: 'Manager', bucket: 'spv' };
    if (/supervisor|\bspv\b|foreman|leader|\blead\b/.test(s)) return { std: 'Supervisor', bucket: 'spv' };
    if (/officer|staff/.test(s)) return { std: 'Officer / Staff', bucket: 'staff' };
    return { std: 'Officer / Staff', bucket: 'staff' };   // jenjang tak dikenal: anggap staf
  }
  function parseDateSafe(raw) {
    if (!raw) return null;
    if (typeof raw === 'number') {
      const d = new Date(Math.round((raw - 25569) * 86400 * 1000));
      const y = d.getFullYear();
      if (y >= 2015 && y <= 2040) return d;
      return null;
    }
    const s = raw.toString().trim();
    if (/^\d{5}$/.test(s)) {
      const n = parseInt(s, 10);
      if (n >= 42005 && n <= 51501) {
        return new Date(Math.round((n - 25569) * 86400 * 1000));
      }
    }
    const isoM = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (isoM) {
      const y = parseInt(isoM[1], 10);
      const m = parseInt(isoM[2], 10) - 1;
      const day = parseInt(isoM[3], 10);
      if (y >= 2015 && y <= 2040 && m >= 0 && m < 12 && day >= 1 && day <= 31) {
        return new Date(y, m, day);
      }
    }
    const dmyM = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
    if (dmyM) {
      const day = parseInt(dmyM[1], 10);
      const m = parseInt(dmyM[2], 10) - 1;
      const y = parseInt(dmyM[3], 10);
      if (y >= 2015 && y <= 2040 && m >= 0 && m < 12 && day >= 1 && day <= 31) {
        return new Date(y, m, day);
      }
    }
    return null;
  }

  function isFutureTrainingRealization(record, asOfDate = new Date()) {
    const date = parseDateSafe(record && record.trainingDate);
    if (!date) return false;
    const endOfToday = new Date(asOfDate.getFullYear(), asOfDate.getMonth(), asOfDate.getDate(), 23, 59, 59, 999);
    return date > endOfToday;
  }

  const REALIZATION_CANCEL_RE = /\b(?:cancel(?:led|ed)?|void|batal)\b/i;
  const REALIZATION_NEGATIVE_RE = /\b(?:not|belum|pending|in\s+progress|ongoing|incomplete|failed?|gagal|tidak|absent|no\s+show|overdue|expired|proses|remedial|remidi|batal|void|cancel(?:led|ed)?)\b/i;
  const REALIZATION_POSITIVE_RE = /\b(?:ok|done|pass|passed|complete|completed|selesai|lulus|sudah|kompeten|competent|hadir|attended)\b|^100(?:[.,]0+)?%$/i;

  /** Classify training realization completion status consistently across KPIs and trainer hours. */
  function classifyRealizationStatus(record) {
    const statuses = [
      record && record.completionStatus,
      record && record.trainingStatus,
      record && record.trainingResult,
      record && record.result
    ].map(value => String(value == null ? '' : value).trim().toLowerCase()).filter(Boolean);

    if (!statuses.length) return 'unmarked';
    if (statuses.some(status => REALIZATION_CANCEL_RE.test(status))) return 'cancelled';
    if (statuses.some(status => REALIZATION_NEGATIVE_RE.test(status))) return 'incomplete';
    if (statuses.some(status => REALIZATION_POSITIVE_RE.test(status))) return 'done';
    return 'incomplete';
  }

  /** Parse integer participant counts with Indonesian/English thousands separators. */
  function parseParticipantCount(raw) {
    if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0;
    const s = String(raw == null ? '' : raw).replace(/\u00a0/g, ' ').trim();
    if (!s || /^[-—–]+$/.test(s)) return 0;
    const m = s.match(/\d+(?:[.,]\d+)*/);
    if (!m) return 0;
    const tok = m[0];
    let num;
    if (/^\d{1,3}(?:\.\d{3})+$/.test(tok)) num = Number(tok.replace(/\./g, ''));
    else if (/^\d{1,3}(?:,\d{3})+$/.test(tok)) num = Number(tok.replace(/,/g, ''));
    else if (tok.includes('.') && tok.includes(',')) {
      num = tok.lastIndexOf(',') > tok.lastIndexOf('.')
        ? parseFloat(tok.replace(/\./g, '').replace(',', '.'))
        : parseFloat(tok.replace(/,/g, ''));
    } else {
      num = parseFloat(tok.replace(',', '.'));
    }
    return Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
  }

  function isTrainingRealizationDone(record) {
    if (isFutureTrainingRealization(record)) return false;

    const statusKind = classifyRealizationStatus(record);
    if (statusKind === 'done') return true;
    if (statusKind !== 'unmarked') return false;

    const rawDate = String((record && record.trainingDate) || '').trim();
    const date = parseDateSafe(rawDate);
    return Boolean(
      String((record && record.employeeId) || '').trim()
      && String((record && record.competencyTrainingTopic) || '').trim()
      && rawDate
      && date
      && !Number.isNaN(date.getTime())
    );
  }

// =========================================================================
  // KONFIGURASI (satu-satunya yang perlu diubah)
  // =========================================================================
  const GAS_URL  = 'https://script.google.com/macros/s/AKfycbxqEEuvJ9R95w206NxTFZQYNMhTBSnOwl4YmzhHHhmHib_wYxsAsEAsUpFqsMwFpp9bwA/exec'; // URL Web App Apps Script
  const SPREADSHEET_ID = '1RE8UpWaGAL_PHEuP0PguZlUkFR9AA4cF_n44GJ-ghr4';
  const BASELINE = 48.0;   // ambang baseline kepatuhan (%) - SATU-SATUNYA tempat mengubahnya;
                           // semua teks, bar, dan garis grafik mengikuti nilai ini
  const SHEET_KEYS = ['trainingRealization', 'manpowerInternal', 'manpowerMitra', 'competencyList', 'heRecord',
                      'jobStandards', 'jobCompetencyStandards', 'assessmentResults', 'simulatorResults', 'trainerActivity', 'trainingEvaluation', 'lndTrainerList', 'unitList', 'mechanicalResult', 'summary', 'schedule'];
  const IDB_NAME = 'pani_dashboard', IDB_STORE = 'cache', CACHE_KEY = 'payloads_v9';

  // Pemetaan Standar 16 Departemen Pani Gold Project (Sesuai Manpower Internal)
  const DEPT_DEFINITIONS = [
    { key: 'Mining', name: 'Mining', shortName: 'Mining', cat: 'operations', focus: 'Sertifikasi POP Pengawas Pit & SIO Alat Berat Fleet', aliases: ['mining', 'mining operations', 'mining operations (pit & fleet)'] },
    { key: 'Commercial', name: 'Commercial', shortName: 'Commercial', cat: 'support', focus: 'Site Services, Camp Facilities & Dukungan Komersial Operasional', aliases: ['commercial', 'commercial & supply chain'] },
    { key: 'Compliance & Government Relation', name: 'Compliance & Government Relation', shortName: 'Compliance & Government Relation', cat: 'support', focus: 'Kepatuhan Regulasi ESDM, Legal & Perizinan Tambang', aliases: ['compliance & government relation', 'compliance & legal regulatory', 'compliance', 'legal'] },
    { key: 'Technical Services', name: 'Technical Services', shortName: 'Technical Services', cat: 'engineering', focus: 'Geotechnical Slope Stability, KJL Peledakan & Software MinePlan', aliases: ['technical services', 'technical services & geology', 'tech services'] },
    { key: 'Environmental', name: 'Environmental', shortName: 'Environmental', cat: 'she', focus: 'AMDAL, RKL-RPL, Reklamasi Pasca-Tambang & Water Treatment', aliases: ['environmental', 'environment', 'environment & rehabilitation', 'lingkungan'] },
    { key: 'Management', name: 'Management', shortName: 'Management', cat: 'support', focus: 'Enterprise Governance, Site Management & Leadership', aliases: ['management', 'management & general affair'] },
    { key: 'Engineering', name: 'Engineering', shortName: 'Engineering', cat: 'engineering', focus: 'K3 Listrik Tegangan Tinggi, SIO Boiler & Infrastructure Engineering', aliases: ['engineering', 'engineering & infrastructure'] },
    { key: 'Human Resources', name: 'Human Resources', shortName: 'Human Resources', cat: 'support', focus: 'Pengembangan SDM, SKKNI & Manajemen Kompetensi', aliases: ['human resources', 'human resources & learning', 'hr', 'hrd'] },
    { key: 'Corporate Social Responsibility', name: 'Corporate Social Responsibility', shortName: 'Corporate Social Responsibility (CSR)', cat: 'support', focus: 'Program Pengembangan & Pemberdayaan Masyarakat (PPM)', aliases: ['corporate social responsibility', 'corporate social responsibility (csr)', 'csr'] },
    { key: 'Occupational Health & Safety', name: 'Occupational Health & Safety', shortName: 'Occupational Health & Safety (OHS)', cat: 'she', focus: 'Emergency Response Team (ERT), Bantuan Hidup Dasar (BHD) & CRM', aliases: ['occupational health & safety', 'occupational health & safety (ohs)', 'occupational health and safety', 'health & safety', 'safety', 'ohs', 'k3'] },
    { key: 'Processing', name: 'Processing', shortName: 'Processing', cat: 'operations', focus: 'Prosedur ICMC Sianida, Isolasi LOTO, Ruang Terbatas (Confined Space)', aliases: ['processing', 'processing plant', 'processing plant (heap leach / adr)', 'heap leach', 'adr'] },
    { key: 'Fixed Plant Maintenance', name: 'Fixed Plant Maintenance', shortName: 'Fixed Plant Maintenance', cat: 'operations', focus: 'Pemeliharaan Crusher, ADR, OPP, Instrumentasi & Mekanikal Pabrik Pengolahan', aliases: ['fixed plant maintenance', 'fpm'] },
    { key: 'Project Execution', name: 'Project Execution', shortName: 'Project Execution', cat: 'operations', focus: 'Konstruksi Sipil, Earthworks, Heavy Equipment Project & Infrastruktur Tambang', aliases: ['project execution'] },
    { key: 'Geoscience', name: 'Geoscience', shortName: 'Geoscience', cat: 'engineering', focus: 'Eksplorasi Geologi, Pemboran (Drilling), Core Handling & Database Spasial', aliases: ['geoscience', 'geology'] },
    { key: 'SCM', name: 'SCM', shortName: 'SCM', cat: 'support', focus: 'Manajemen Pergudangan (Warehouse), Logistik, Material Control & Inventori', aliases: ['scm', 'supply chain management', 'supply chain'] },
    { key: 'Asset Protection', name: 'Asset Protection', shortName: 'Asset Protection', cat: 'she', focus: 'Pengamanan Aset Vital, Keamanan Fisik Site & Manajemen Akses Kawasan', aliases: ['asset protection', 'security', 'pengamanan'] }
  ];

  const DEPT_MATCH_IGNORED = new Set(['', '-', '—', '–', '0', 'n/a', 'na', 'none', 'null', 'tba', 'tbd', 'lainnya', 'perlu verifikasi']);
  const DEPT_GENERIC_WORDS = new Set(['operations', 'operation', 'services', 'service', 'maintenance', 'management', 'relation', 'relations', 'protection', 'resources', 'resource', 'project', 'support', 'division', 'department', 'dept']);
  const escDeptRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const hasDeptPhrase = (haystack, needle) => {
    if (!haystack || !needle) return false;
    return new RegExp(`(?:^|[^a-z0-9])${escDeptRegex(needle)}(?:$|[^a-z0-9])`).test(haystack);
  };
  const getDeptCandidates = d => Array.from(new Set(
    [d.key, d.name, d.shortName, ...(d.aliases || [])]
      .map(v => String(v || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase())
      .filter(Boolean)
  ));

  const __matchDepartmentCache = new Map();
  function matchDepartment(rawDept) {
    if (!rawDept) return null;
    const rawKey = typeof rawDept === 'string' ? rawDept : String(rawDept);
    if (__matchDepartmentCache.has(rawKey)) return __matchDepartmentCache.get(rawKey);
    const save = val => {
      if (__matchDepartmentCache.size >= 5000) __matchDepartmentCache.clear();
      __matchDepartmentCache.set(rawKey, val);
      return val;
    };
    const clean = rawKey.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    if (DEPT_MATCH_IGNORED.has(clean)) return save(null);

    // Pass 1: Cocok persis dengan key, name, shortName, atau alias
    for (const d of DEPT_DEFINITIONS) {
      if (getDeptCandidates(d).includes(clean)) return save(d);
    }

    // Pass 2: Frasa alias/nama muncul utuh pada batas kata (pilih frasa terpanjang agar lebih spesifik)
    let bestMatch = null;
    let bestScore = 0;
    for (const d of DEPT_DEFINITIONS) {
      for (const cand of getDeptCandidates(d)) {
        if (hasDeptPhrase(clean, cand) && cand.length > bestScore) {
          bestMatch = d;
          bestScore = cand.length;
        }
      }
    }
    if (bestMatch) return save(bestMatch);

    // Pass 3: Cadangan sub-frasa multi-kata atau bentuk tunggal/jamak yang aman (menghindari kecocokan substring pendek seperti "IT" -> "pit")
    const words = clean.split(/[^a-z0-9]+/).filter(Boolean);
    if (words.length >= 2 && clean.length >= 8 && !words.every(w => DEPT_GENERIC_WORDS.has(w))) {
      for (const d of DEPT_DEFINITIONS) {
        for (const cand of getDeptCandidates(d)) {
          if (hasDeptPhrase(cand, clean) || cand === `${clean}s` || clean === `${cand}s`) {
            return save(d);
          }
        }
      }
    }
    return save(null);
  }

  // Pembantu penyelesaian data merentas pelbagai nama helaian (camelCase, Bahasa Melayu & Excel asal)
  function getSheetData(data, ...candidates) {
    if (!data) return [];
    for (const name of candidates) {
      if (data[name] && Array.isArray(data[name]) && data[name].length > 0) {
        return data[name];
      }
    }
    return [];
  }

  window.COMPLIANCE_MODE = 'all';

  // =========================================================================
// JAVASCRIPT HYDRATION FOR 4 NEW PANELS (OPERATOR, MANPOWER, ASSESSMENT, STANDARDS)
// =========================================================================

// --- 1. OPERATOR & HEAVY EQUIPMENT (heRecord: REFRESH, TRAINING HE, ASSESSMENT HE) ---
let activeOperatorSubTab = 'refresh';
let heRecordAllRows = [];
let heRecordFilteredRows = [];
const heMasterFilter = { year: 'ALL', month: 'ALL', day: 'ALL', dateFrom: '', dateTo: '' };
let operatorTableData = [];
let operatorFilteredData = [];
let opCurrentPage = 1;
const OP_PAGE_SIZE = 10;

let heTrainAllData = [];
let heTrainFilteredData = [];
let heTrainPage = 1;
let heTrainTimelineYear = '';

let heAssessAllData = [];
let heAssessFilteredData = [];
let heAssessPage = 1;
let heAssessTimelineYear = '';

const HE_INVALID_VALUES = new Set(['', '-', '—', '–', '0', 'N/A', 'NA', 'NONE', 'NULL', 'TBA', 'TBD']);
function heIsFilled(v) {
  const s = String(v == null ? '' : v).trim();
  return !!s && !HE_INVALID_VALUES.has(s.toUpperCase());
}
function heCleanText(v) {
  const s = String(v == null ? '' : v).trim();
  return HE_INVALID_VALUES.has(s.toUpperCase()) ? '' : s;
}
function parseHeHours(raw) {
  if (raw == null || raw === '') return 0;
  if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 ? raw : 0;
  const s = String(raw).toLowerCase().replace(/\u00a0/g, ' ').trim();
  if (!s || HE_INVALID_VALUES.has(s.toUpperCase())) return 0;
  let m = s.match(/^(\d{1,3}):(\d{2})(?::(\d{2}))?$/);
  if (m) return (+m[1]) + (+m[2]) / 60 + (m[3] ? (+m[3]) / 3600 : 0);
  m = s.match(/(\d+(?:[.,]\d+)?)\s*(hari|day|days|d|jam|j|hr|hrs|hour|hours|h|menit|mnt|min|mins|minute|minutes|m)?/i);
  if (!m) return 0;
  const n = parseFloat(m[1].replace(',', '.'));
  if (!(n > 0)) return 0;
  const u = (m[2] || '').toLowerCase();
  if (/^(hari|day|days|d)$/.test(u)) return n * 8;
  if (/^(menit|mnt|min|mins|minute|minutes|m)$/.test(u)) return n / 60;
  return n;
}
function heRowDate(row) {
  return parseDateSafe(row && (row.refresherDate || row.endDate || row.startDate));
}
function heFormatShortDate(raw) {
  const d = parseDateSafe(raw);
  if (!d) return heCleanText(raw) || '—';
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}
function heFormatDateRange(row) {
  const s = heCleanText(row.startDate);
  const e = heCleanText(row.endDate);
  const r = heCleanText(row.refresherDate);
  if (s && e && s !== e) return `${heFormatShortDate(s)} – ${heFormatShortDate(e)}`;
  if (e) return heFormatShortDate(e);
  if (s) return heFormatShortDate(s);
  if (r) return heFormatShortDate(r);
  return '—';
}
function heEvalPassStatus(row) {
  const raw = heCleanText(row.assessmentKimper) || heCleanText(row.remarks) || heCleanText(row.statusKimper);
  if (!raw) return 'other';
  const low = raw.toLowerCase();
  if (/tidak|belum|gagal|fail|false|remidi|remedial|reject|ditolak|batal|cancel|\bnot\b/.test(low)) return 'fail';
  if (/kompeten|lulus|\bpass\b|passed|\bok\b|layak|direkomendasi|recommend|completed|selesai|disetujui|approved|\bya\b|\byes\b/.test(low)) return 'pass';
  return 'other';
}
function heIsKimperActive(raw) {
  const s = heCleanText(raw).toLowerCase();
  if (!s) return false;
  if (/tidak|non[\s-]?aktif|inactive|expired|kadaluarsa|kedaluwarsa|mati|cabut|revoked|belum|proses|pending|reject|ditolak|gagal|fail|\bnot\b/.test(s)) return false;
  return /aktif|active|terbit|issued|valid|\bok\b|completed|selesai|approved|disetujui|lulus|kompeten|done|sudah/.test(s);
}
function hePersonKey(row) {
  const id = heCleanText(row.employeeId).toUpperCase();
  if (id) return 'id:' + id;
  const nm = heCleanText(row.employeeName).toLowerCase().replace(/\s+/g, ' ');
  return nm ? 'nm:' + nm : '';
}
function classifyHeRow(row) {
  const r = row || {};
  const sheet = String(r.sourceSheet || '').trim().toLowerCase();
  const tType = String(r.trainingType || '').trim().toLowerCase();
  const hasRefSt = heIsFilled(r.refresherStatus || r.status);
  const hasTrainType = heIsFilled(r.trainingType);
  const hasHours = parseHeHours(r.durationHours) > 0;
  const hasAssess = heIsFilled(r.assessmentKimper);
  const hasKimperSt = heIsFilled(r.statusKimper);

  const sheetExplicitRefresh = /refresh|refresher/i.test(sheet);
  const sheetAssess = /assess|asses|kimper|eval|uji|test|\btes\b|interview|komisi|commissioning/i.test(sheet);
  const sheetTrain = /train|pelatihan|skill[\s_-]*up|induksi|ojt|praktik|teori|upgrade|basic|he[\s_-]*tr/i.test(sheet);
  const sheetOperatorMining = /operator.*mining|mining.*eng/i.test(sheet);

  const typeRefresh = /refresh/i.test(tType);
  const typeAssess = /assess|asses|kimper|eval|uji|test|\btes\b|interview/i.test(tType);

  let category = 'unclassified';
  if (sheetExplicitRefresh) category = 'refresh';
  else if (sheetAssess) category = 'assessment';
  else if (sheetTrain) category = 'training';
  else if (sheetOperatorMining) category = 'refresh';
  else if (typeRefresh) category = 'refresh';
  else if (typeAssess) category = 'assessment';
  else if (hasTrainType) category = 'training';
  else if (hasRefSt) category = 'refresh';
  else if (hasAssess || hasKimperSt) category = 'assessment';
  else if (hasHours) category = 'training';

  return {
    category,
    isRefresh: category === 'refresh',
    isTraining: category === 'training',
    isAssessment: category === 'assessment',
    isUnclassified: category === 'unclassified'
  };
}
function splitHeRecords(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const refresh = [], training = [], assessment = [], unclassified = [];
  const srcAll = new Set(), srcRef = new Set(), srcTr = new Set(), srcAs = new Set(), srcUn = new Set();
  list.forEach(row => {
    const sh = heCleanText(row && row.sourceSheet);
    if (sh) srcAll.add(sh);
    const c = classifyHeRow(row);
    if (c.category === 'refresh') { refresh.push(row); if (sh) srcRef.add(sh); }
    else if (c.category === 'training') { training.push(row); if (sh) srcTr.add(sh); }
    else if (c.category === 'assessment') { assessment.push(row); if (sh) srcAs.add(sh); }
    else { unclassified.push(row); if (sh) srcUn.add(sh); }
  });
  return {
    all: list,
    refresh,
    training,
    assessment,
    unclassified,
    sourceSheets: {
      all: Array.from(srcAll),
      refresh: Array.from(srcRef),
      training: Array.from(srcTr),
      assessment: Array.from(srcAs),
      unclassified: Array.from(srcUn)
    }
  };
}
function hePopulateSelect(id, values, allLabel) {
  const el = document.getElementById(id);
  if (!el) return;
  const prev = el.value || 'ALL';
  const sorted = Array.from(new Set(values.map(heCleanText).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'id'));
  el.innerHTML = `<option value="ALL">${escHtml(allLabel)}</option>` + sorted.map(v => `<option value="${escHtml(v)}">${escHtml(v)}</option>`).join('');
  el.value = sorted.includes(prev) ? prev : 'ALL';
}
function heRenderHorizontalBars(containerId, entries, totalForPct, colorClass, rightFormatter) {
  const el = document.getElementById(containerId);
  if (!el) return;
  if (!entries.length) {
    el.innerHTML = '<p class="py-4 text-center font-body-sm text-body-sm text-on-surface-variant">Belum ada data pada kategori ini.</p>';
    return;
  }
  const maxVal = Math.max(...entries.map(e => e.value), 1);
  el.innerHTML = entries.map((item, idx) => {
    const wPct = Math.max(4, (item.value / maxVal) * 100).toFixed(1);
    const cls = typeof colorClass === 'function' ? colorClass(item, idx) : colorClass;
    const rightTxt = rightFormatter ? rightFormatter(item, totalForPct) : `${totalForPct ? ((item.value / totalForPct) * 100).toFixed(1) : '0.0'}%`;
    return `<div class="flex items-center gap-2 font-body-sm text-body-sm">
      <span class="w-40 truncate text-on-surface font-medium" title="${escHtml(item.label)}">${escHtml(item.label)}</span>
      <div class="flex-1 bg-surface-container h-5 rounded overflow-hidden">
        <div class="${cls} h-full rounded flex items-center justify-end pr-2 font-mono text-[11px] font-semibold" style="width:${wPct}%;">${item.value.toLocaleString('id-ID')}</div>
      </div>
      <span class="font-mono text-label-sm text-on-surface-variant w-20 text-right shrink-0">${escHtml(rightTxt)}</span>
    </div>`;
  }).join('');
}
function heRenderMonthlyLineSvg(hostId, titleId, subId, yearSelId, rows, selectedYear, onYearChangeRef, labelNoun, strokeColor, includeHours) {
  const host = document.getElementById(hostId);
  const titleEl = document.getElementById(titleId);
  const subEl = document.getElementById(subId);
  const yearSel = document.getElementById(yearSelId);
  if (!host) return selectedYear;

  const yearsSet = new Set();
  const dated = [];
  (rows || []).forEach(r => {
    const d = parseDateSafe(r.startDate) || parseDateSafe(r.endDate) || parseDateSafe(r.refresherDate);
    if (!d) return;
    const y = String(d.getFullYear());
    yearsSet.add(y);
    dated.push({ year: y, month: d.getMonth(), hours: includeHours ? parseHeHours(r.durationHours) : 0 });
  });
  const currentYear = String(new Date().getFullYear());
  yearsSet.add(currentYear);
  const globalYr = (typeof window !== 'undefined' && window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL')
    ? String(window.GLOBAL_YEAR_FILTER)
    : '';
  if (globalYr) yearsSet.add(globalYr);
  const years = Array.from(yearsSet).sort((a, b) => Number(b) - Number(a));
  const activeYear = (globalYr && years.includes(globalYr))
    ? globalYr
    : ((selectedYear && years.includes(selectedYear)) ? selectedYear : currentYear);
  if (yearSel) {
    yearSel.innerHTML = years.map(y => `<option value="${escHtml(y)}"${y === activeYear ? ' selected' : ''}>${escHtml(y)}</option>`).join('');
    yearSel.value = activeYear;
  }
  if (titleEl) titleEl.textContent = `Timeline ${labelNoun} (Per Bulan ${activeYear})`;

  const counts = new Array(12).fill(0);
  const hours = new Array(12).fill(0);
  let yearTotal = 0, yearHours = 0;
  dated.forEach(item => {
    if (item.year === activeYear) {
      counts[item.month]++;
      hours[item.month] += item.hours;
      yearTotal++;
      yearHours += item.hours;
    }
  });
  if (subEl) {
    subEl.textContent = includeHours
      ? `${yearTotal.toLocaleString('id-ID')} rekaman • ${yearHours.toLocaleString('id-ID', { maximumFractionDigits: 1 })} jam tercatat pada tahun ${activeYear}.`
      : `${yearTotal.toLocaleString('id-ID')} rekaman bertanggal pada tahun ${activeYear}.`;
  }
  const renderHeWeekly = () => {
    const wkHostId = hostId === 'he-train-timeline-chart'
      ? 'he-train-timeline-weekly-chart'
      : (hostId === 'he-assess-timeline-chart' ? 'he-assess-timeline-weekly-chart' : '');
    const wkSubId = hostId === 'he-train-timeline-chart'
      ? 'he-train-timeline-weekly-subtitle'
      : (hostId === 'he-assess-timeline-chart' ? 'he-assess-timeline-weekly-subtitle' : '');
    const wkHost = wkHostId ? document.getElementById(wkHostId) : null;
    if (!wkHost || !window.LndWeeklyTimeline) return;
    const isAssess = hostId === 'he-assess-timeline-chart';
    const tl = window.LndWeeklyTimeline.buildCountTimeline({
      items: rows || [],
      getDate: r => parseDateSafe(r.startDate) || parseDateSafe(r.endDate) || parseDateSafe(r.refresherDate),
      getValues: () => [1],
      getHours: includeHours ? (r => parseHeHours(r.durationHours)) : null,
      series: [{ key: 'total', label: isAssess ? 'Jumlah Peserta Assessment' : 'Jumlah Peserta Training HE', color: strokeColor || (isAssess ? '#2E7D62' : '#3B6694') }],
      unitLabel: 'peserta',
      showHours: Boolean(includeHours),
      showPct: false,
      yearFilter: globalYr || '',
      highlight: activeYear ? { mode: 'year', period: activeYear } : null
    });
    wkHost.innerHTML = window.LndWeeklyTimeline.renderSvg(tl, {
      ariaLabel: `Timeline Lengkap ${labelNoun} Per Minggu (Minggu · Bulan · Tahun)`,
      emptyText: `Belum ada data ${labelNoun} bertanggal untuk timeline mingguan.`
    });
    const wkSub = wkSubId ? document.getElementById(wkSubId) : null;
    if (wkSub) wkSub.textContent = window.LndWeeklyTimeline.summaryText(tl, { emptyText: `Belum ada data ${labelNoun} bertanggal.` });

    const dyHostId = hostId === 'he-train-timeline-chart'
      ? 'he-train-timeline-daily-chart'
      : (hostId === 'he-assess-timeline-chart' ? 'he-assess-timeline-daily-chart' : '');
    if (dyHostId && window.LndDailyTimeline && document.getElementById(dyHostId)) {
      const dyTl = window.LndDailyTimeline.build({
        items: rows || [],
        getDate: r => parseDateSafe(r.startDate) || parseDateSafe(r.endDate) || parseDateSafe(r.refresherDate),
        getCount: () => 1,
        getDone: r => {
          const st = String(r.status || r.refresherStatus || '').toLowerCase();
          return (st && /(not|belum|fail|gagal|tidak)/i.test(st)) ? 0 : 1;
        },
        getHours: includeHours ? (r => parseHeHours(r.durationHours)) : (() => 0),
        getTopic: r => [r.trainingType || labelNoun, r.unitName || ''].filter(Boolean).join(' — '),
        getTrainer: r => r.trainerName || '',
        getSource: () => labelNoun,
        getSessionKey: r => `${String(r.trainingType || labelNoun).trim().toLowerCase()}|${String(r.trainerName || '').trim().toLowerCase()}`,
        yearFilter: globalYr || '',
        unitLabel: 'peserta',
        barColor: strokeColor || (isAssess ? '#2E7D62' : '#3B6694'),
        splitDoneUndone: true
      });
      window.LndDailyTimeline.renderInto(dyHostId, dyTl, {
        title: `${labelNoun} — Jumlah Peserta & Sesi per Hari`,
        emptyText: `Belum ada data ${labelNoun} harian bertanggal.`
      });
    }
  };
  renderHeWeekly();

  if (yearTotal === 0) {
    host.innerHTML = `<p class="py-8 text-center font-body-sm text-body-sm text-on-surface-variant">Belum ada data ${escHtml(labelNoun)} bertanggal di tahun ${escHtml(activeYear)}.</p>`;
    return activeYear;
  }

  const maxVal = Math.max(...counts, 0);
  const step = maxVal <= 15 ? 5 : maxVal <= 45 ? 10 : maxVal <= 90 ? 20 : 25;
  const yMax = Math.max(step * 2, Math.ceil((maxVal + 1) / step) * step);
  const W = 1120, H = 290, ml = 52, mr = 52, mt = 32, mb = 44;
  const iw = W - ml - mr, ih = H - mt - mb;
  const baseY = mt + ih;
  const xAt = i => ml + (i * iw) / 11;
  const yAt = v => mt + (1 - Math.max(0, Math.min(yMax, v)) / yMax) * ih;
  const pts = counts.map((v, i) => ({ x: xAt(i), y: yAt(v), v, h: hours[i], month: TH_MONTHS[i] }));
  const fontFam = 'IBM Plex Sans, system-ui, sans-serif';

  let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="Timeline ${escHtml(labelNoun)} ${escHtml(activeYear)}" xmlns="http://www.w3.org/2000/svg">`;
  for (let g = 0; g <= yMax; g += step) {
    const y = yAt(g).toFixed(1);
    const isZero = g === 0;
    svg += `<line x1="${ml}" x2="${W - mr}" y1="${y}" y2="${y}" stroke="${isZero ? '#334155' : '#D9DEE6'}" stroke-width="${isZero ? '1.25' : '1'}"/>`;
    svg += `<text x="${ml - 8}" y="${y}" text-anchor="end" dominant-baseline="central" font-family="${fontFam}" font-size="11.5" fill="#475569">${g}</text>`;
  }
  svg += `<path d="${catmullRomClampedPath(pts, mt, baseY)}" fill="none" stroke="${strokeColor}" stroke-width="2.5" stroke-linecap="round"/>`;
  pts.forEach(p => {
    const px = p.x.toFixed(1), py = p.y.toFixed(1);
    const lblY = Math.max(mt - 6, p.y - 14).toFixed(1);
    const tip = includeHours
      ? `${p.month} ${activeYear}: ${p.v.toLocaleString('id-ID')} rekaman (${p.h.toLocaleString('id-ID', { maximumFractionDigits: 1 })} jam)`
      : `${p.month} ${activeYear}: ${p.v.toLocaleString('id-ID')} rekaman`;
    svg += `<g><title>${escHtml(tip)}</title>`;
    svg += `<line x1="${px}" x2="${px}" y1="${(p.y - 3).toFixed(1)}" y2="${(p.y - 10).toFixed(1)}" stroke="#CBD5E1" stroke-width="1"/>`;
    svg += `<circle cx="${px}" cy="${py}" r="3.5" fill="${strokeColor}" stroke="#FFFFFF" stroke-width="1.5"/>`;
    svg += `<text x="${px}" y="${lblY}" text-anchor="middle" font-family="${fontFam}" font-size="12" font-weight="600" fill="${strokeColor}">${p.v.toLocaleString('id-ID')}</text>`;
    svg += `<text x="${px}" y="${(baseY + 20).toFixed(1)}" text-anchor="middle" font-family="${fontFam}" font-size="11" fill="#1E293B">${escHtml(p.month)} ${escHtml(activeYear)}</text>`;
    svg += '</g>';
  });
  svg += '</svg>';
  host.innerHTML = svg;
  return activeYear;
}

window.switchOperatorSubTab = function (tab) {
  if (!['refresh', 'training', 'assessment', 'fleet'].includes(tab)) return;
  activeOperatorSubTab = tab;
  ['refresh', 'training', 'assessment', 'fleet'].forEach(key => {
    const active = key === tab;
    const panel = document.getElementById('op-subpanel-' + key);
    if (panel) panel.classList.toggle('hidden', !active);
    const btn = document.getElementById('op-subtab-btn-' + key);
    if (btn) {
      btn.setAttribute('aria-selected', String(active));
      btn.className = 'inline-flex items-center gap-2 px-3.5 py-2 rounded-md font-label-md text-label-md cursor-pointer transition-colors ' + (active
        ? 'font-semibold bg-primary text-on-primary shadow-xs'
        : 'font-medium text-on-surface-variant hover:bg-surface-container');
      const badge = document.getElementById('op-subtab-count-' + key);
      if (badge) {
        badge.className = 'font-mono text-[11px] px-1.5 py-0.5 rounded ' + (active ? 'bg-white/20 text-on-primary' : 'bg-surface-container-high text-on-surface-variant');
      }
    }
  });
  window.dispatchEvent(new CustomEvent('dash:tabchange', { detail: { subtab: tab } }));
};

function heMasterFilterIsActive() {
  return heMasterFilter.year !== 'ALL' || heMasterFilter.month !== 'ALL' || heMasterFilter.day !== 'ALL'
    || !!heMasterFilter.dateFrom || !!heMasterFilter.dateTo;
}
function heNormMidnight(d) {
  return d ? new Date(d.getFullYear(), d.getMonth(), d.getDate()) : null;
}
function heRowDateBounds(row) {
  if (!row) return null;
  const dStart = heNormMidnight(parseDateSafe(row.startDate));
  const dEnd = heNormMidnight(parseDateSafe(row.endDate));
  const dRef = heNormMidnight(parseDateSafe(row.refresherDate));
  if (dStart && dEnd) {
    return dStart <= dEnd
      ? { min: dStart, max: dEnd, dates: [dStart, dEnd] }
      : { min: dEnd, max: dStart, dates: [dEnd, dStart] };
  }
  const single = dStart || dEnd || dRef;
  return single ? { min: single, max: single, dates: [single] } : null;
}
function heRowMatchesMasterFilter(row) {
  if (!heMasterFilterIsActive()) return true;
  const b = heRowDateBounds(row);
  if (!b) return false;

  if (heMasterFilter.dateFrom || heMasterFilter.dateTo) {
    let f = heNormMidnight(parseDateSafe(heMasterFilter.dateFrom));
    let t = heNormMidnight(parseDateSafe(heMasterFilter.dateTo));
    if (f && t && f > t) { const tmp = f; f = t; t = tmp; }
    if (f && b.max < f) return false;
    if (t && b.min > t) return false;
    return true;
  }

  const y = heMasterFilter.year !== 'ALL' ? parseInt(heMasterFilter.year, 10) : null;
  const m = heMasterFilter.month !== 'ALL' ? parseInt(heMasterFilter.month, 10) : null;
  const d = heMasterFilter.day !== 'ALL' ? parseInt(heMasterFilter.day, 10) : null;

  if (y != null && (m != null || d == null)) {
    const winStart = m != null
      ? new Date(y, m - 1, d != null ? d : 1)
      : new Date(y, 0, 1);
    const winEnd = m != null
      ? (d != null ? new Date(y, m - 1, d) : new Date(y, m, 0))
      : new Date(y, 11, 31);
    return b.min <= winEnd && b.max >= winStart;
  }

  const spanDays = Math.round((b.max - b.min) / 86400000);
  if (spanDays <= 366) {
    for (let offset = 0; offset <= spanDays; offset++) {
      const cur = new Date(b.min.getFullYear(), b.min.getMonth(), b.min.getDate() + offset);
      if ((y == null || cur.getFullYear() === y)
        && (m == null || (cur.getMonth() + 1) === m)
        && (d == null || cur.getDate() === d)) {
        return true;
      }
    }
    return false;
  }
  return b.dates.some(cur =>
    (y == null || cur.getFullYear() === y)
    && (m == null || (cur.getMonth() + 1) === m)
    && (d == null || cur.getDate() === d)
  );
}
function heMasterFilterLabel() {
  if (!heMasterFilterIsActive()) return 'Semua Periode';
  if (heMasterFilter.dateFrom || heMasterFilter.dateTo) {
    let f = heNormMidnight(parseDateSafe(heMasterFilter.dateFrom));
    let t = heNormMidnight(parseDateSafe(heMasterFilter.dateTo));
    if (f && t && f > t) { const tmp = f; f = t; t = tmp; }
    if (f && t) {
      return f.getTime() === t.getTime()
        ? heFormatShortDate(f)
        : `${heFormatShortDate(f)} s/d ${heFormatShortDate(t)}`;
    }
    if (f) return `Mulai ${heFormatShortDate(f)}`;
    if (t) return `Sampai ${heFormatShortDate(t)}`;
  }
  const y = heMasterFilter.year !== 'ALL' ? heMasterFilter.year : '';
  const mIdx = heMasterFilter.month !== 'ALL' ? parseInt(heMasterFilter.month, 10) - 1 : -1;
  const mName = mIdx >= 0 && mIdx < 12 ? TH_MONTHS[mIdx] : '';
  const d = heMasterFilter.day !== 'ALL' ? String(parseInt(heMasterFilter.day, 10)) : '';
  if (y && mName && d) return `${d} ${mName} ${y}`;
  if (y && mName) return `${mName} ${y}`;
  if (y && d) return `Tgl ${d} (${y})`;
  if (y) return `Tahun ${y}`;
  if (mName && d) return `${d} ${mName} (Semua Tahun)`;
  if (mName) return `Bulan ${mName} (Semua Tahun)`;
  if (d) return `Tanggal ${d} (Semua Bulan & Tahun)`;
  return 'Semua Periode';
}
function heTargetYearFromMasterFilter() {
  if (heMasterFilter.year !== 'ALL') return heMasterFilter.year;
  if (heMasterFilter.dateFrom || heMasterFilter.dateTo) {
    const f = parseDateSafe(heMasterFilter.dateFrom);
    const t = parseDateSafe(heMasterFilter.dateTo);
    if (f && t && f.getFullYear() === t.getFullYear()) return String(f.getFullYear());
    if (f && !t) return String(f.getFullYear());
    if (t && !f) return String(t.getFullYear());
  }
  return '';
}
function heSyncMasterFilterControls() {
  const now = new Date();
  const curYear = String(now.getFullYear());
  const curMonth = String(now.getMonth() + 1);
  const todayIso = `${curYear}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  // Populate Tahun dari seluruh heRecord mentah + tahun global + tahun berjalan
  const yearSet = new Set([curYear]);
  const rawHeForYears = (window.EXCEL_DATA_RAW && Array.isArray(window.EXCEL_DATA_RAW.heRecord) && window.EXCEL_DATA_RAW.heRecord.length)
    ? window.EXCEL_DATA_RAW.heRecord
    : (heRecordAllRows || []);
  rawHeForYears.forEach(r => {
    const b = heRowDateBounds(r);
    if (!b) return;
    yearSet.add(String(b.min.getFullYear()));
    yearSet.add(String(b.max.getFullYear()));
  });
  if (typeof window.getAvailableYears === 'function') {
    window.getAvailableYears().forEach(y => yearSet.add(String(y)));
  }
  if (heMasterFilter.year !== 'ALL') yearSet.add(heMasterFilter.year);
  const years = Array.from(yearSet).sort((a, b) => Number(b) - Number(a));

  const yearEl = document.getElementById('he-mf-year');
  if (yearEl) {
    yearEl.innerHTML = '<option value="ALL">Semua Tahun</option>'
      + years.map(y => `<option value="${escHtml(y)}"${y === heMasterFilter.year ? ' selected' : ''}>${escHtml(y)}</option>`).join('');
    yearEl.value = heMasterFilter.year;
  }

  const monthEl = document.getElementById('he-mf-month');
  if (monthEl) monthEl.value = heMasterFilter.month;

  // Populate Tanggal 1..maxDay sesuai Tahun & Bulan terpilih
  const maxDay = (heMasterFilter.year !== 'ALL' && heMasterFilter.month !== 'ALL')
    ? new Date(parseInt(heMasterFilter.year, 10), parseInt(heMasterFilter.month, 10), 0).getDate()
    : 31;
  if (heMasterFilter.day !== 'ALL' && parseInt(heMasterFilter.day, 10) > maxDay) {
    heMasterFilter.day = String(maxDay);
  }
  const dayEl = document.getElementById('he-mf-day');
  if (dayEl) {
    let opts = '<option value="ALL">Semua Tanggal</option>';
    for (let i = 1; i <= maxDay; i++) {
      const v = String(i);
      opts += `<option value="${v}"${v === heMasterFilter.day ? ' selected' : ''}>${String(i).padStart(2, '0')}</option>`;
    }
    dayEl.innerHTML = opts;
    dayEl.value = heMasterFilter.day;
  }

  const fromEl = document.getElementById('he-mf-date-from');
  if (fromEl) fromEl.value = heMasterFilter.dateFrom;
  const toEl = document.getElementById('he-mf-date-to');
  if (toEl) toEl.value = heMasterFilter.dateTo;

  // Highlight preset aktif & tombol Reset
  const active = heMasterFilterIsActive();
  let activePreset = '';
  if (!active) activePreset = 'all';
  else if (heMasterFilter.dateFrom === todayIso && heMasterFilter.dateTo === todayIso) activePreset = 'today';
  else if (!heMasterFilter.dateFrom && !heMasterFilter.dateTo && heMasterFilter.year === curYear && heMasterFilter.month === curMonth && heMasterFilter.day === 'ALL') activePreset = 'this_month';
  else if (!heMasterFilter.dateFrom && !heMasterFilter.dateTo && heMasterFilter.year === curYear && heMasterFilter.month === 'ALL' && heMasterFilter.day === 'ALL') activePreset = 'this_year';

  document.querySelectorAll('[data-he-mf-preset]').forEach(btn => {
    const isOn = btn.getAttribute('data-he-mf-preset') === activePreset;
    btn.className = 'px-2.5 py-1 rounded-md font-label-sm text-label-sm cursor-pointer transition-colors ' + (isOn
      ? 'font-semibold bg-primary text-on-primary'
      : 'font-medium bg-surface-container-low text-on-surface-variant hover:bg-surface-container');
    btn.setAttribute('aria-pressed', String(isOn));
  });
  const resetBtn = document.getElementById('he-mf-reset');
  if (resetBtn) resetBtn.classList.toggle('hidden', !active);
}
function applyHeMasterFilterAndRender(syncTimelineYear) {
  heSyncMasterFilterControls();
  const active = heMasterFilterIsActive();
  let undatedExcluded = 0;
  if (!active) {
    heRecordFilteredRows = heRecordAllRows.slice();
  } else {
    heRecordFilteredRows = [];
    heRecordAllRows.forEach(r => {
      if (heRowMatchesMasterFilter(r)) heRecordFilteredRows.push(r);
      else if (!heRowDateBounds(r)) undatedExcluded++;
    });
  }

  if (syncTimelineYear) {
    const targetY = heTargetYearFromMasterFilter();
    opTimelineYear = targetY;
    heTrainTimelineYear = targetY;
    heAssessTimelineYear = targetY;
  }

  const split = splitHeRecords(heRecordFilteredRows);
  const refreshRows = split.refresh;
  const trainRows = split.training;
  const assessRows = split.assessment;
  const filterLabel = heMasterFilterLabel();

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const summaryEl = document.getElementById('he-mf-summary');
  if (summaryEl) {
    if (!active) {
      summaryEl.textContent = `Semua Periode • ${heRecordAllRows.length.toLocaleString('id-ID')} rekaman`;
      summaryEl.className = 'rounded-full bg-surface-container px-2.5 py-0.5 font-mono text-[11px] text-on-surface-variant';
    } else {
      const undatedTxt = undatedExcluded ? ` • ${undatedExcluded.toLocaleString('id-ID')} tanpa tanggal dikecualikan` : '';
      summaryEl.textContent = `${filterLabel} • ${heRecordFilteredRows.length.toLocaleString('id-ID')} dari ${heRecordAllRows.length.toLocaleString('id-ID')} rekaman${undatedTxt}`;
      summaryEl.className = 'rounded-full bg-secondary-fixed px-2.5 py-0.5 font-mono text-[11px] font-semibold text-on-secondary-fixed';
    }
  }

  // Update badge jumlah per sub-tab & header banner
  setTxt('op-subtab-count-refresh', refreshRows.length.toLocaleString('id-ID'));
  setTxt('op-subtab-count-training', trainRows.length.toLocaleString('id-ID'));
  setTxt('op-subtab-count-assessment', assessRows.length.toLocaleString('id-ID'));
  const unclassifiedNote = split.unclassified.length
    ? ` • Belum Terklasifikasi ${split.unclassified.length.toLocaleString('id-ID')}`
    : '';
  setTxt('op-banner-desc', active
    ? `${heRecordFilteredRows.length.toLocaleString('id-ID')} / ${heRecordAllRows.length.toLocaleString('id-ID')} Rekaman HE (${filterLabel}) • Refresh ${refreshRows.length.toLocaleString('id-ID')} • Training ${trainRows.length.toLocaleString('id-ID')} • Assessment ${assessRows.length.toLocaleString('id-ID')}${unclassifiedNote}`
    : `${heRecordAllRows.length.toLocaleString('id-ID')} Rekaman HE • Refresh ${refreshRows.length.toLocaleString('id-ID')} • Training ${trainRows.length.toLocaleString('id-ID')} • Assessment ${assessRows.length.toLocaleString('id-ID')}${unclassifiedNote}`);
  setTxt('op-subtab-source-summary', split.sourceSheets.all.length
    ? `Sheet Asal: ${split.sourceSheets.all.slice(0, 4).join(', ')}${split.sourceSheets.all.length > 4 ? ` (+${split.sourceSheets.all.length - 4})` : ''}`
    : (active ? `Filter aktif: ${filterLabel}` : 'Sumber: Google Sheets heRecord'));

  // 1) DASHBOARD REFRESH
  renderHeRefreshDashboard(refreshRows, split.sourceSheets.refresh, active ? filterLabel : '');

  // 2) DASHBOARD TRAINING HE
  renderHeTrainingDashboard(trainRows, split.sourceSheets.training, active ? filterLabel : '');

  // 3) DASHBOARD ASSESSMENT HE (termasuk data interview yang sudah dilebur ke heRecord)
  renderHeAssessmentDashboard(assessRows, split.sourceSheets.assessment, active ? filterLabel : '');

  // 4) POPULASI ARMADA (unit_List) x KESIAPAN OPERATOR HE
  renderHeUnitListDashboard(refreshRows, trainRows, assessRows, active ? filterLabel : '');

  // 5) ANALISIS NILAI PRE-TEST & POST-TEST HE (Assessment, Training, Refresh)
  renderHeScoreAnalyticsCard();

  // Sinkronkan add-on Jatuh Tempo Refresher Operator agar ikut menyesuaikan Master Filter
  try { window.dispatchEvent(new Event('he:filtered')); } catch (e) {}

  // Pastikan state sub-tab aktif sinkron
  switchOperatorSubTab(activeOperatorSubTab);
}
window.__syncHeMasterYearFromGlobal = function (nextYear) {
  const y = (!nextYear || String(nextYear).toUpperCase() === 'ALL') ? 'ALL' : String(nextYear);
  heMasterFilter.year = y;
  if (y !== 'ALL' && (heMasterFilter.dateFrom || heMasterFilter.dateTo)) {
    heMasterFilter.dateFrom = '';
    heMasterFilter.dateTo = '';
  }
  const targetY = y === 'ALL' ? '' : y;
  opTimelineYear = targetY;
  heTrainTimelineYear = targetY;
  heAssessTimelineYear = targetY;
};
window.getHeMasterFilteredRows = function () {
  return heRecordAllRows.length || heMasterFilterIsActive() ? heRecordFilteredRows : null;
};
window.onHeMasterYmdChange = function () {
  const prevYear = heMasterFilter.year;
  heMasterFilter.year = document.getElementById('he-mf-year')?.value || 'ALL';
  heMasterFilter.month = document.getElementById('he-mf-month')?.value || 'ALL';
  heMasterFilter.day = document.getElementById('he-mf-day')?.value || 'ALL';
  heMasterFilter.dateFrom = '';
  heMasterFilter.dateTo = '';
  if (heMasterFilter.year !== prevYear && typeof window.setGlobalYearFilter === 'function' && window.GLOBAL_YEAR_FILTER !== heMasterFilter.year) {
    window.setGlobalYearFilter(heMasterFilter.year, { fromHeMaster: true });
    return;
  }
  applyHeMasterFilterAndRender(true);
};
window.onHeMasterRangeChange = function () {
  heMasterFilter.dateFrom = document.getElementById('he-mf-date-from')?.value || '';
  heMasterFilter.dateTo = document.getElementById('he-mf-date-to')?.value || '';
  if (heMasterFilter.dateFrom || heMasterFilter.dateTo) {
    heMasterFilter.year = 'ALL';
    heMasterFilter.month = 'ALL';
    heMasterFilter.day = 'ALL';
  }
  applyHeMasterFilterAndRender(true);
};
window.applyHeMasterPreset = function (preset) {
  const now = new Date();
  const y = String(now.getFullYear());
  const m = String(now.getMonth() + 1);
  const d = String(now.getDate()).padStart(2, '0');
  const todayIso = `${y}-${m.padStart(2, '0')}-${d}`;
  if (preset === 'today') {
    heMasterFilter.year = 'ALL'; heMasterFilter.month = 'ALL'; heMasterFilter.day = 'ALL';
    heMasterFilter.dateFrom = todayIso; heMasterFilter.dateTo = todayIso;
  } else if (preset === 'this_month') {
    heMasterFilter.year = y; heMasterFilter.month = m; heMasterFilter.day = 'ALL';
    heMasterFilter.dateFrom = ''; heMasterFilter.dateTo = '';
  } else if (preset === 'this_year') {
    heMasterFilter.year = y; heMasterFilter.month = 'ALL'; heMasterFilter.day = 'ALL';
    heMasterFilter.dateFrom = ''; heMasterFilter.dateTo = '';
  } else {
    heMasterFilter.year = 'ALL'; heMasterFilter.month = 'ALL'; heMasterFilter.day = 'ALL';
    heMasterFilter.dateFrom = ''; heMasterFilter.dateTo = '';
  }
  if (typeof window.setGlobalYearFilter === 'function' && window.GLOBAL_YEAR_FILTER !== heMasterFilter.year && preset !== 'today') {
    window.setGlobalYearFilter(heMasterFilter.year, { fromHeMaster: true });
    return;
  }
  applyHeMasterFilterAndRender(true);
};
window.resetHeMasterFilter = function () {
  window.applyHeMasterPreset('all');
};

function renderOperatorFleetDashboard(heRows) {
  if (!heRows) heRows = [];
  heRecordAllRows = heRows;
  applyHeMasterFilterAndRender(false);
}

function renderHeRefreshDashboard(operators, sourceSheets, filterBadge) {
  operatorTableData = operators || [];
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const fSuffix = filterBadge ? ` • Periode: ${filterBadge}` : '';

  setTxt('op-refresh-source-badge', (sourceSheets && sourceSheets.length
    ? `Dashboard Refresh • ${operators.length.toLocaleString('id-ID')} rekaman • Sheet Asal: ${sourceSheets.join(', ')}`
    : `Dashboard Refresh • ${operators.length.toLocaleString('id-ID')} rekaman dari tab heRecord`) + fSuffix);

  let crewA = 0, crewB = 0, crewC = 0, crewD = 0;
  let opCompleted = 0, opPending = 0, totalHours = 0;
  const unitCounts = {};
  const trainerCounts = {};
  const deptCounts = {};
  const companySet = new Set();

  operators.forEach(op => {
    const cl = crewLetter(op.crew);
    if (cl === 'A') crewA++; else if (cl === 'B') crewB++; else if (cl === 'C') crewC++; else if (cl === 'D') crewD++;

    const st = (op.refresherStatus || op.status || '').toString().toLowerCase();
    if (isRefresherDone(st)) opCompleted++; else opPending++;

    totalHours += parseHeHours(op.durationHours);

    const u = heCleanText(op.unitName || op.unitModel || op.unit) || 'Lainnya';
    unitCounts[u] = (unitCounts[u] || 0) + 1;

    const tr = heCleanText(op.trainerName || op.trainer);
    if (tr) trainerCounts[tr] = (trainerCounts[tr] || 0) + 1;

    const dp = heCleanText(op.departmentGroup || op.department || op.section) || 'Lainnya';
    deptCounts[dp] = (deptCounts[dp] || 0) + 1;

    const co = heCleanText(op.company);
    if (co) companySet.add(co);
  });

  const totalOps = operators.length;
  const opPct = totalOps > 0 ? ((opCompleted / totalOps) * 100).toFixed(1) : '0.0';
  const hasCrew = (crewA + crewB + crewC + crewD) > 0;
  const sortedDepts = Object.entries(deptCounts).sort((a, b) => b[1] - a[1]);

  // KPI 1
  setTxt('opKpiTotal', totalOps.toLocaleString('id-ID'));
  if (hasCrew) {
    setTxt('opKpiCrews', `Crew A: ${crewA} | B: ${crewB} | C: ${crewC}` + (crewD ? ` | D: ${crewD}` : ''));
    setTxt('opKpiGroupTag', 'Rotasi Crew');
  } else {
    setTxt('opKpiCrews', sortedDepts.length ? sortedDepts.slice(0, 3).map(([d, c]) => `${d}: ${c}`).join(' | ') : 'Belum ada data departemen');
    setTxt('opKpiGroupTag', 'Departemen');
  }

  // KPI 2
  setTxt('opKpiRefresherPct', `${opPct}%`);
  setTxt('opKpiRefresherCounts', `${opCompleted.toLocaleString('id-ID')} Selesai • ${opPending.toLocaleString('id-ID')} Belum`);

  // KPI 3
  const sortedUnits = Object.entries(unitCounts).sort((a, b) => b[1] - a[1]);
  const elTopUnit = document.getElementById('opKpiTopUnit');
  if (elTopUnit) {
    if (sortedUnits.length > 0) {
      const top1 = sortedUnits[0][0];
      const top2 = sortedUnits.length > 1 ? ` & ${sortedUnits[1][0]}` : '';
      elTopUnit.textContent = `${top1}${top2}`;
      elTopUnit.title = elTopUnit.textContent;
    } else {
      elTopUnit.textContent = '-';
    }
  }
  if (sortedUnits.length > 0) {
    const top1Sum = sortedUnits[0][1] + (sortedUnits.length > 1 ? sortedUnits[1][1] : 0);
    setTxt('opKpiTopUnitSub', `${top1Sum} Unit ${sortedUnits[0][0]}${sortedUnits.length > 1 ? ' & ' + sortedUnits[1][0] : ''}`);
  } else {
    setTxt('opKpiTopUnitSub', '0 Unit');
  }
  setTxt('opKpiUnitModels', `${sortedUnits.length} Model Fleet`);

  // KPI 4: Durasi & Trainer Refresh
  const trainerCountTotal = Object.keys(trainerCounts).length;
  setTxt('opKpiRefreshHours', `${totalHours.toLocaleString('id-ID', { maximumFractionDigits: 1 })} Jam`);
  setTxt('opKpiRefreshMeta', `${trainerCountTotal} Trainer • ${companySet.size} Company`);

  // Chart 1: Populasi Fleet Bars
  setTxt('op-chart-fleet-total', `${totalOps.toLocaleString('id-ID')} Operator`);
  heRenderHorizontalBars(
    'op-chart-fleet-bars',
    sortedUnits.slice(0, 8).map(([label, value]) => ({ label, value })),
    totalOps,
    (_, idx) => idx === 0 ? 'bg-primary text-on-primary' : (idx < 3 ? 'bg-secondary text-on-secondary' : 'bg-surface-tint text-on-primary')
  );

  // Chart 2: Crew OR Department Cards
  const crewCardsContainer = document.getElementById('op-crew-cards');
  if (crewCardsContainer) {
    if (hasCrew) {
      setTxt('op-crew-card-title', 'Rotasi Crew & Trainer Pembina');
      setTxt('op-crew-card-tag', 'Shift Crew');
      setTxt('op-crew-sub-label', 'Keseimbangan Jumlah per Shift Crew:');
      const crewTotal = crewA + crewB + crewC + crewD || 1;
      crewCardsContainer.innerHTML = [
        { name: 'Crew A', count: crewA, color: 'text-primary' },
        { name: 'Crew B', count: crewB, color: 'text-secondary' },
        { name: 'Crew C', count: crewC, color: 'text-on-tertiary-container' }
      ].concat(crewD ? [{ name: 'Crew D', count: crewD, color: 'text-on-surface-variant' }] : []).map(c => `
        <div class="bg-surface-container-low p-2 rounded border border-surface-container flex flex-col items-center">
          <span class="font-label-md text-label-md font-bold ${c.color}">${c.name}</span>
          <span class="font-headline-sm text-headline-sm font-bold text-on-surface mt-0.5">${c.count.toLocaleString('id-ID')}</span>
          <span class="font-mono text-[12px] text-on-surface-variant">${((c.count / crewTotal) * 100).toFixed(1)}%</span>
        </div>`).join('');
    } else {
      setTxt('op-crew-card-title', 'Sebaran Departemen & Trainer Pembina');
      setTxt('op-crew-card-tag', 'Kelompok Departemen');
      setTxt('op-crew-sub-label', 'Komposisi per Kelompok Departemen:');
      const palette = ['text-primary', 'text-secondary', 'text-on-tertiary-container', 'text-on-surface', 'text-on-surface-variant', 'text-primary'];
      crewCardsContainer.innerHTML = sortedDepts.length
        ? sortedDepts.slice(0, 6).map(([dName, count], i) => `
          <div class="bg-surface-container-low p-2 rounded border border-surface-container flex flex-col items-center">
            <span class="font-label-sm text-label-sm font-bold ${palette[i % palette.length]} truncate max-w-full" title="${escHtml(dName)}">${escHtml(dName)}</span>
            <span class="font-headline-sm text-headline-sm font-bold text-on-surface mt-0.5">${count.toLocaleString('id-ID')}</span>
            <span class="font-mono text-[11px] text-on-surface-variant">${totalOps ? ((count / totalOps) * 100).toFixed(1) : '0.0'}%</span>
          </div>`).join('')
        : '<p class="col-span-3 py-3 text-center font-body-sm text-on-surface-variant">Belum ada data departemen.</p>';
    }
  }

  // Trainer Workload Bars
  const sortedTrainers = Object.entries(trainerCounts).sort((a, b) => b[1] - a[1]);
  setTxt('op-trainer-count', `${sortedTrainers.length} Trainer`);
  heRenderHorizontalBars(
    'op-trainer-bars',
    sortedTrainers.slice(0, 5).map(([label, value]) => ({ label, value })),
    totalOps,
    'bg-secondary text-on-secondary',
    item => `${item.value.toLocaleString('id-ID')} op`
  );

  // Grafik Refresher: 3 Pie Status, Rasio Unit Mining & Processing, dan Timeline Bulanan
  renderOperatorRefresherVisuals(operators);

  // Dropdown filter & tabel Refresh
  hePopulateSelect('op-dept-filter', operators.map(o => o.departmentGroup || o.department || o.section), 'Semua Departemen');
  hePopulateSelect('op-company-filter', operators.map(o => o.company), 'Semua Company');
  filterOperatorTable();
}

function renderHeTrainingDashboard(trainRows, sourceSheets, filterBadge) {
  heTrainAllData = trainRows || [];
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const fSuffix = filterBadge ? ` • Periode: ${filterBadge}` : '';

  setTxt('he-train-source-badge', (sourceSheets && sourceSheets.length
    ? `Dashboard Training HE • ${trainRows.length.toLocaleString('id-ID')} rekaman • Sheet Asal: ${sourceSheets.join(', ')}`
    : `Dashboard Training HE • ${trainRows.length.toLocaleString('id-ID')} rekaman dari tab heRecord`) + fSuffix);

  const uniquePeople = new Set();
  const typeMap = new Map();
  const unitMap = new Map();
  const trainerMap = new Map();
  const companyMap = new Map();
  let totalHours = 0, rowsWithHours = 0;

  trainRows.forEach(r => {
    const pk = hePersonKey(r);
    if (pk) uniquePeople.add(pk);
    const hrs = parseHeHours(r.durationHours);
    if (hrs > 0) { totalHours += hrs; rowsWithHours++; }

    const tt = heCleanText(r.trainingType) || 'Lainnya';
    const to = typeMap.get(tt) || { count: 0, hours: 0 };
    to.count++; to.hours += hrs; typeMap.set(tt, to);

    const u = heCleanText(r.unitName) || 'Lainnya';
    const uo = unitMap.get(u) || { count: 0, postSum: 0, postCnt: 0 };
    uo.count++;
    const scTr = heExtractPrePost(r);
    if (scTr.post != null) { uo.postSum += scTr.post; uo.postCnt++; }
    unitMap.set(u, uo);

    const tr = heCleanText(r.trainerName);
    if (tr) {
      const tro = trainerMap.get(tr) || { count: 0, hours: 0, postSum: 0, postCnt: 0 };
      tro.count++; tro.hours += hrs;
      if (scTr.post != null) { tro.postSum += scTr.post; tro.postCnt++; }
      trainerMap.set(tr, tro);
    }

    const co = heCleanText(r.company) || heCleanText(r.departmentGroup) || 'Lainnya';
    companyMap.set(co, (companyMap.get(co) || 0) + 1);
  });

  const sortedTypes = Array.from(typeMap.entries()).sort((a, b) => b[1].count - a[1].count);
  const sortedUnits = Array.from(unitMap.entries()).sort((a, b) => b[1].count - a[1].count);
  const sortedTrainers = Array.from(trainerMap.entries()).sort((a, b) => b[1].hours - a[1].hours || b[1].count - a[1].count);
  const sortedCompanies = Array.from(companyMap.entries()).sort((a, b) => b[1] - a[1]);

  setTxt('heTrainKpiTotal', trainRows.length.toLocaleString('id-ID'));
  setTxt('heTrainKpiUnique', `${uniquePeople.size.toLocaleString('id-ID')} Operator Unik`);
  setTxt('heTrainKpiHours', `${totalHours.toLocaleString('id-ID', { maximumFractionDigits: 1 })} Jam`);
  setTxt('heTrainKpiAvgHours', rowsWithHours ? `Rata-rata ${(totalHours / rowsWithHours).toFixed(1)} jam/rekaman` : 'Belum ada data Durasi/ Jam');
  setTxt('heTrainKpiTypes', sortedTypes.length.toLocaleString('id-ID'));
  setTxt('heTrainKpiTopType', sortedTypes.length ? `Terbanyak: ${sortedTypes[0][0]}` : 'Terbanyak: -');
  setTxt('heTrainKpiUnits', `${sortedUnits.length} Unit`);
  setTxt('heTrainKpiTrainers', sortedTrainers.length.toLocaleString('id-ID'));
  setTxt('heTrainKpiCompanies', `${sortedCompanies.length} Company terlibat`);

  setTxt('he-train-type-total', `${trainRows.length.toLocaleString('id-ID')} Rekaman`);
  heRenderHorizontalBars(
    'he-train-type-bars',
    sortedTypes.slice(0, 10).map(([label, o]) => ({ label, value: o.count, hours: o.hours })),
    trainRows.length,
    (_, i) => i === 0 ? 'bg-primary text-on-primary' : 'bg-secondary text-on-secondary',
    item => item.hours > 0 ? `${item.hours.toLocaleString('id-ID', { maximumFractionDigits: 1 })} jam` : `${trainRows.length ? ((item.value / trainRows.length) * 100).toFixed(1) : '0.0'}%`
  );

  setTxt('he-train-unit-total', `${sortedUnits.length} Unit`);
  heRenderHorizontalBars(
    'he-train-unit-bars',
    sortedUnits.slice(0, 10).map(([label, o]) => ({ label, value: o.count, avgPost: o.postCnt ? o.postSum / o.postCnt : null })),
    trainRows.length,
    (_, i) => i === 0 ? 'bg-primary text-on-primary' : 'bg-surface-tint text-on-primary',
    item => item.avgPost != null ? `Post ${item.avgPost.toFixed(1)}` : `${trainRows.length ? ((item.value / trainRows.length) * 100).toFixed(1) : '0.0'}%`
  );

  setTxt('he-train-trainer-total', `${sortedTrainers.length} Trainer`);
  heRenderHorizontalBars(
    'he-train-trainer-bars',
    sortedTrainers.slice(0, 8).map(([label, o]) => ({ label, value: o.count, hours: o.hours, avgPost: o.postCnt ? o.postSum / o.postCnt : null })),
    trainRows.length,
    'bg-secondary text-on-secondary',
    item => {
      const base = item.hours > 0 ? `${item.hours.toLocaleString('id-ID', { maximumFractionDigits: 1 })} jam` : `${item.value} sesi`;
      return item.avgPost != null ? `${base} • ${item.avgPost.toFixed(0)}` : base;
    }
  );

  setTxt('he-train-company-total', `${sortedCompanies.length} Company`);
  heRenderHorizontalBars(
    'he-train-company-bars',
    sortedCompanies.slice(0, 8).map(([label, value]) => ({ label, value })),
    trainRows.length,
    'bg-primary text-on-primary'
  );

  heTrainTimelineYear = heRenderMonthlyLineSvg(
    'he-train-timeline-chart', 'he-train-timeline-title', 'he-train-timeline-subtitle', 'he-train-timeline-year',
    trainRows, heTrainTimelineYear, 'setHeTrainTimelineYear', 'Training HE', '#3B6694', true
  );

  hePopulateSelect('he-train-type-filter', trainRows.map(r => r.trainingType), 'Semua Jenis Training');
  hePopulateSelect('he-train-company-filter', trainRows.map(r => r.company), 'Semua Company');
  hePopulateSelect('he-train-sheet-filter', trainRows.map(r => r.sourceSheet), 'Semua Sheet Asal');
  filterHeTrainingTable();
}

window.setHeTrainTimelineYear = function (year) {
  heTrainTimelineYear = String(year || '');
  heTrainTimelineYear = heRenderMonthlyLineSvg(
    'he-train-timeline-chart', 'he-train-timeline-title', 'he-train-timeline-subtitle', 'he-train-timeline-year',
    heTrainAllData, heTrainTimelineYear, 'setHeTrainTimelineYear', 'Training HE', '#3B6694', true
  );
};

window.filterHeTrainingTable = function () {
  const q = (document.getElementById('he-train-search')?.value || '').toLowerCase().trim();
  const typeF = document.getElementById('he-train-type-filter')?.value || 'ALL';
  const compF = document.getElementById('he-train-company-filter')?.value || 'ALL';
  const sheetF = document.getElementById('he-train-sheet-filter')?.value || 'ALL';

  heTrainFilteredData = heTrainAllData.filter(r => {
    if (typeF !== 'ALL' && heCleanText(r.trainingType) !== typeF) return false;
    if (compF !== 'ALL' && heCleanText(r.company) !== compF) return false;
    if (sheetF !== 'ALL' && heCleanText(r.sourceSheet) !== sheetF) return false;
    if (!q) return true;
    const s = `${r.employeeName || ''} ${r.employeeId || ''} ${r.position || ''} ${r.company || ''} ${r.unitName || ''} ${r.trainingType || ''} ${r.trainerName || ''} ${r.remarks || ''}`.toLowerCase();
    return s.includes(q);
  });
  heTrainPage = 1;
  renderHeTrainingTablePage();
};

function renderHeTrainingTablePage() {
  const tbody = document.getElementById('he-training-tbody');
  const countEl = document.getElementById('he-train-table-count');
  const pageEl = document.getElementById('he-train-pagination-info');
  const prevBtn = document.getElementById('he-train-prev-btn');
  const nextBtn = document.getElementById('he-train-next-btn');

  if (countEl) countEl.textContent = `Menampilkan ${heTrainFilteredData.length.toLocaleString('id-ID')} dari ${heTrainAllData.length.toLocaleString('id-ID')}`;
  const totalPages = Math.max(1, Math.ceil(heTrainFilteredData.length / OP_PAGE_SIZE));
  if (heTrainPage > totalPages) heTrainPage = totalPages;
  if (heTrainPage < 1) heTrainPage = 1;
  if (pageEl) pageEl.textContent = `Halaman ${heTrainPage} dari ${totalPages}`;
  if (prevBtn) prevBtn.disabled = heTrainPage <= 1;
  if (nextBtn) nextBtn.disabled = heTrainPage >= totalPages;
  if (!tbody) return;

  const startIdx = window.__csvAll ? 0 : (heTrainPage - 1) * OP_PAGE_SIZE;
  const pageRows = heTrainFilteredData.slice(startIdx, window.__csvAll ? undefined : startIdx + OP_PAGE_SIZE);
  if (!pageRows.length) {
    tbody.innerHTML = '<tr><td colspan="17" class="text-center py-6 text-on-surface-variant">Belum ada data Training HE yang sesuai filter.</td></tr>';
    return;
  }
  tbody.innerHTML = pageRows.map((r, idx) => {
    const hrs = parseHeHours(r.durationHours);
    const hrsTxt = hrs > 0 ? hrs.toLocaleString('id-ID', { maximumFractionDigits: 1 }) : (heCleanText(r.durationHours) || '—');
    const person = heResolvePerson(r);
    const sc = heExtractPrePost(r);
    return `<tr class="hover:bg-surface-container-low transition-colors">
      <td class="py-2 px-3 font-mono text-on-surface-variant">${startIdx + idx + 1}</td>
      <td class="py-2 px-3 font-medium text-on-surface">${escHtml(person.name || '—')}</td>
      <td class="py-2 px-3 font-mono text-on-surface-variant">${escHtml(person.id || '—')}</td>
      <td class="py-2 px-3 text-on-surface-variant">${escHtml(heCleanText(r.position) || '—')}</td>
      <td class="py-2 px-3 text-on-surface">${escHtml(heCleanText(r.company) || '—')}</td>
      <td class="py-2 px-3 text-on-surface-variant">${escHtml(heCleanText(r.departmentGroup) || '—')}</td>
      <td class="py-2 px-3"><span class="px-2 py-0.5 rounded bg-secondary-fixed text-on-secondary-fixed font-label-sm font-medium">${escHtml(heCleanText(r.trainingType) || '—')}</span></td>
      <td class="py-2 px-3 font-semibold text-secondary">${escHtml(heCleanText(r.unitName) || '—')}</td>
      <td class="py-2 px-3 font-mono text-on-surface-variant">${escHtml(heFormatShortDate(r.startDate))}</td>
      <td class="py-2 px-3 font-mono text-on-surface-variant">${escHtml(heFormatShortDate(r.endDate))}</td>
      <td class="py-2 px-3 font-mono text-right text-on-surface">${escHtml(hrsTxt)}</td>
      <td class="py-2 px-3 font-mono text-right ${heScoreToneClass(sc.pre)}">${heFormatScoreVal(sc.pre)}</td>
      <td class="py-2 px-3 font-mono text-right ${heScoreToneClass(sc.post)}">${heFormatScoreVal(sc.post)}</td>
      <td class="py-2 px-3 font-mono text-right">${heDeltaBadgeHtml(sc.delta)}</td>
      <td class="py-2 px-3 text-on-surface-variant">${escHtml(heCleanText(r.trainerName) || '—')}</td>
      <td class="py-2 px-3 max-w-[220px] truncate text-on-surface-variant" title="${escHtml(heCleanText(r.remarks))}">${escHtml(heCleanText(r.remarks) || '—')}</td>
      <td class="py-2 px-3 font-mono text-[11px] text-on-surface-variant">${escHtml(heCleanText(r.sourceSheet) || '—')}</td>
    </tr>`;
  }).join('');
}
window.changeHeTrainPage = function (delta) { heTrainPage += delta; renderHeTrainingTablePage(); };

function renderHeAssessmentDashboard(assessRows, sourceSheets, filterBadge) {
  heAssessAllData = assessRows || [];
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const fSuffix = filterBadge ? ` • Periode: ${filterBadge}` : '';

  setTxt('he-assess-source-badge', (sourceSheets && sourceSheets.length
    ? `Dashboard Assessment HE & KIMPER • ${assessRows.length.toLocaleString('id-ID')} rekaman • Sheet Asal: ${sourceSheets.join(', ')}`
    : `Dashboard Assessment HE & KIMPER • ${assessRows.length.toLocaleString('id-ID')} rekaman dari tab heRecord`) + fSuffix);

  const uniquePeople = new Set();
  let passCnt = 0, failCnt = 0, kimperActiveCnt = 0, kimperFilledCnt = 0;
  const assessValMap = new Map();
  const kimperValMap = new Map();
  const unitMap = new Map();
  const companyMap = new Map();
  const trainerMap = new Map();
  const sheetGroupMap = new Map();

  assessRows.forEach(r => {
    const pk = hePersonKey(r);
    if (pk) uniquePeople.add(pk);

    const evalRes = heEvalPassStatus(r);
    if (evalRes === 'pass') passCnt++;
    else if (evalRes === 'fail') failCnt++;

    const ak = heCleanText(r.assessmentKimper) || '(Belum diisi)';
    assessValMap.set(ak, (assessValMap.get(ak) || 0) + 1);

    const skRaw = heCleanText(r.statusKimper);
    if (skRaw) {
      kimperFilledCnt++;
      if (heIsKimperActive(skRaw)) kimperActiveCnt++;
    }
    const sk = skRaw || '(Belum diisi)';
    kimperValMap.set(sk, (kimperValMap.get(sk) || 0) + 1);

    const scAs = heExtractPrePost(r);
    const u = heCleanText(r.unitName) || 'Lainnya';
    const uo = unitMap.get(u) || { total: 0, pass: 0, eval: 0, postSum: 0, postCnt: 0 };
    uo.total++;
    if (evalRes === 'pass') { uo.pass++; uo.eval++; }
    else if (evalRes === 'fail') { uo.eval++; }
    if (scAs.post != null) { uo.postSum += scAs.post; uo.postCnt++; }
    unitMap.set(u, uo);

    const co = heCleanText(r.company) || heCleanText(r.departmentGroup) || 'Lainnya';
    companyMap.set(co, (companyMap.get(co) || 0) + 1);

    const tr = heCleanText(r.trainerName);
    if (tr) {
      const tro = trainerMap.get(tr) || { count: 0, postSum: 0, postCnt: 0 };
      tro.count++;
      if (scAs.post != null) { tro.postSum += scAs.post; tro.postCnt++; }
      trainerMap.set(tr, tro);
    }

    const sh = heCleanText(r.sourceSheet) || 'Assessment HE';
    const sho = sheetGroupMap.get(sh) || { total: 0, pass: 0, eval: 0 };
    sho.total++;
    if (evalRes === 'pass') { sho.pass++; sho.eval++; }
    else if (evalRes === 'fail') { sho.eval++; }
    sheetGroupMap.set(sh, sho);
  });

  const evalTotal = passCnt + failCnt;
  const passRate = evalTotal > 0 ? ((passCnt / evalTotal) * 100).toFixed(1) : '0.0';

  setTxt('heAssessKpiTotal', assessRows.length.toLocaleString('id-ID'));
  setTxt('heAssessKpiUnique', `${uniquePeople.size.toLocaleString('id-ID')} Operator Unik`);
  setTxt('heAssessKpiPassRate', evalTotal ? `${passRate}%` : '—');
  setTxt('heAssessKpiPassDetail', `${passCnt.toLocaleString('id-ID')} Lulus • ${failCnt.toLocaleString('id-ID')} Tidak/Belum`);
  setTxt('heAssessKpiKimperActive', kimperActiveCnt.toLocaleString('id-ID'));
  setTxt('heAssessKpiKimperDetail', `${kimperFilledCnt.toLocaleString('id-ID')} Terdata STATUS KIMPER`);
  setTxt('heAssessKpiUnits', `${unitMap.size} Unit`);
  setTxt('heAssessKpiTrainers', trainerMap.size.toLocaleString('id-ID'));
  setTxt('heAssessKpiCompanies', `${companyMap.size} Company • ${unitMap.size} Unit`);

  const sortedAssess = Array.from(assessValMap.entries()).sort((a, b) => b[1] - a[1]);
  const sortedKimper = Array.from(kimperValMap.entries()).sort((a, b) => b[1] - a[1]);
  const sortedUnits = Array.from(unitMap.entries()).sort((a, b) => b[1].total - a[1].total);
  const sortedCompanies = Array.from(companyMap.entries()).sort((a, b) => b[1] - a[1]);
  const sortedTrainers = Array.from(trainerMap.entries()).sort((a, b) => b[1].count - a[1].count);

  setTxt('he-assess-result-total', `${assessRows.length.toLocaleString('id-ID')} Rekaman`);
  heRenderHorizontalBars(
    'he-assess-result-bars',
    sortedAssess.slice(0, 8).map(([label, value]) => ({ label, value })),
    assessRows.length,
    item => {
      const ev = heEvalPassStatus({ assessmentKimper: item.label });
      return ev === 'pass' ? 'bg-on-tertiary-container text-white' : (ev === 'fail' ? 'bg-error text-on-error' : 'bg-secondary text-on-secondary');
    }
  );

  setTxt('he-assess-kimper-total', `${assessRows.length.toLocaleString('id-ID')} Rekaman`);
  heRenderHorizontalBars(
    'he-assess-kimper-bars',
    sortedKimper.slice(0, 8).map(([label, value]) => ({ label, value })),
    assessRows.length,
    item => heIsKimperActive(item.label)
      ? 'bg-on-tertiary-container text-white'
      : (/expired|mati|cabut|reject|gagal|tidak|non/i.test(item.label) ? 'bg-error text-on-error' : 'bg-primary text-on-primary')
  );

  setTxt('he-assess-unit-total', `${sortedUnits.length} Unit`);
  heRenderHorizontalBars(
    'he-assess-unit-bars',
    sortedUnits.slice(0, 10).map(([label, o]) => ({ label, value: o.total, pass: o.pass, avgPost: o.postCnt ? o.postSum / o.postCnt : null })),
    assessRows.length,
    (_, i) => i === 0 ? 'bg-primary text-on-primary' : 'bg-secondary text-on-secondary',
    item => item.avgPost != null ? `${item.pass} lulus • ${item.avgPost.toFixed(0)}` : `${item.pass} lulus`
  );

  setTxt('he-assess-company-total', `${sortedCompanies.length} Company`);
  heRenderHorizontalBars(
    'he-assess-company-bars',
    sortedCompanies.slice(0, 6).map(([label, value]) => ({ label, value })),
    assessRows.length,
    'bg-primary text-on-primary'
  );
  heRenderHorizontalBars(
    'he-assess-trainer-bars',
    sortedTrainers.slice(0, 5).map(([label, o]) => ({ label, value: o.count, avgPost: o.postCnt ? o.postSum / o.postCnt : null })),
    assessRows.length,
    'bg-secondary text-on-secondary',
    item => item.avgPost != null ? `${item.value} uji • ${item.avgPost.toFixed(0)}` : `${item.value} uji`
  );

  heAssessTimelineYear = heRenderMonthlyLineSvg(
    'he-assess-timeline-chart', 'he-assess-timeline-title', 'he-assess-timeline-subtitle', 'he-assess-timeline-year',
    assessRows, heAssessTimelineYear, 'setHeAssessTimelineYear', 'Assessment HE', '#2E7D62', false
  );

  // Ringkasan Kelulusan per Sheet Asal (jika >1 sumber) atau per Top 3 Unit Assessment HE
  const elGroupBreak = document.getElementById('he-assess-group-breakdown');
  setTxt('he-assess-group-tag', `${assessRows.length.toLocaleString('id-ID')} Rekaman`);
  const useSheetGroups = sheetGroupMap.size > 1;
  setTxt('he-assess-group-title', useSheetGroups
    ? 'Ringkasan Kelulusan per Sheet Asal (Assessment HE & Interview)'
    : 'Ringkasan Kelulusan per Top Unit (Assessment HE)');
  if (elGroupBreak) {
    const groupEntries = (useSheetGroups ? Array.from(sheetGroupMap.entries()) : sortedUnits)
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, 6);
    elGroupBreak.innerHTML = groupEntries.length
      ? groupEntries.map(([gLabel, st]) => {
        const denom = st.eval || st.total;
        const rate = denom > 0 ? ((st.pass / denom) * 100).toFixed(1) : '0.0';
        return `<div class="bg-surface-container-low p-3 rounded-lg border border-surface-container flex flex-col justify-between">
          <div class="flex items-center justify-between gap-2">
            <span class="font-label-md text-label-md font-semibold text-on-surface truncate" title="${escHtml(gLabel)}">${escHtml(gLabel)}</span>
            <span class="font-mono text-label-sm font-semibold text-on-tertiary-container shrink-0">${st.eval ? rate + '%' : '—'}</span>
          </div>
          <div class="w-full bg-surface-container h-2 rounded-full overflow-hidden mt-2">
            <div class="bg-on-tertiary-container h-full rounded-full" style="width:${st.eval ? rate : 0}%;"></div>
          </div>
          <div class="flex items-center justify-between text-label-sm font-mono text-on-surface-variant mt-1.5">
            <span>${st.pass.toLocaleString('id-ID')} Kompeten/Lulus</span>
            <span>${st.total.toLocaleString('id-ID')} Total</span>
          </div>
        </div>`;
      }).join('')
      : '<p class="md:col-span-3 py-4 text-center font-body-sm text-on-surface-variant">Belum ada data Assessment HE pada tab heRecord.</p>';
  }

  hePopulateSelect('he-assess-result-filter', assessRows.map(r => r.assessmentKimper), 'Semua Assessment KIMPER');
  hePopulateSelect('he-assess-kimper-filter', assessRows.map(r => r.statusKimper), 'Semua Status KIMPER');
  hePopulateSelect('he-assess-company-filter', assessRows.map(r => r.company), 'Semua Company');
  hePopulateSelect('he-assess-sheet-filter', assessRows.map(r => r.sourceSheet), 'Semua Sheet Asal');
  filterHeAssessmentTable();
}

window.setHeAssessTimelineYear = function (year) {
  heAssessTimelineYear = String(year || '');
  heAssessTimelineYear = heRenderMonthlyLineSvg(
    'he-assess-timeline-chart', 'he-assess-timeline-title', 'he-assess-timeline-subtitle', 'he-assess-timeline-year',
    heAssessAllData, heAssessTimelineYear, 'setHeAssessTimelineYear', 'Assessment HE', '#2E7D62', false
  );
};

window.filterHeAssessmentTable = function () {
  const q = (document.getElementById('he-assess-search')?.value || '').toLowerCase().trim();
  const resF = document.getElementById('he-assess-result-filter')?.value || 'ALL';
  const kmpF = document.getElementById('he-assess-kimper-filter')?.value || 'ALL';
  const compF = document.getElementById('he-assess-company-filter')?.value || 'ALL';
  const sheetF = document.getElementById('he-assess-sheet-filter')?.value || 'ALL';

  heAssessFilteredData = heAssessAllData.filter(r => {
    if (resF !== 'ALL' && heCleanText(r.assessmentKimper) !== resF) return false;
    if (kmpF !== 'ALL' && heCleanText(r.statusKimper) !== kmpF) return false;
    if (compF !== 'ALL' && heCleanText(r.company) !== compF) return false;
    if (sheetF !== 'ALL' && heCleanText(r.sourceSheet) !== sheetF) return false;
    if (!q) return true;
    const s = `${r.employeeName || ''} ${r.employeeId || ''} ${r.position || ''} ${r.company || ''} ${r.unitName || ''} ${r.assessmentKimper || ''} ${r.statusKimper || ''} ${r.trainerName || ''} ${r.remarks || ''}`.toLowerCase();
    return s.includes(q);
  });
  heAssessPage = 1;
  renderHeAssessmentTablePage();
};

function renderHeAssessmentTablePage() {
  const tbody = document.getElementById('he-assessment-tbody');
  const countEl = document.getElementById('he-assess-table-count');
  const pageEl = document.getElementById('he-assess-pagination-info');
  const prevBtn = document.getElementById('he-assess-prev-btn');
  const nextBtn = document.getElementById('he-assess-next-btn');

  if (countEl) countEl.textContent = `Menampilkan ${heAssessFilteredData.length.toLocaleString('id-ID')} dari ${heAssessAllData.length.toLocaleString('id-ID')}`;
  const totalPages = Math.max(1, Math.ceil(heAssessFilteredData.length / OP_PAGE_SIZE));
  if (heAssessPage > totalPages) heAssessPage = totalPages;
  if (heAssessPage < 1) heAssessPage = 1;
  if (pageEl) pageEl.textContent = `Halaman ${heAssessPage} dari ${totalPages}`;
  if (prevBtn) prevBtn.disabled = heAssessPage <= 1;
  if (nextBtn) nextBtn.disabled = heAssessPage >= totalPages;
  if (!tbody) return;

  const startIdx = window.__csvAll ? 0 : (heAssessPage - 1) * OP_PAGE_SIZE;
  const pageRows = heAssessFilteredData.slice(startIdx, window.__csvAll ? undefined : startIdx + OP_PAGE_SIZE);
  if (!pageRows.length) {
    tbody.innerHTML = '<tr><td colspan="16" class="text-center py-6 text-on-surface-variant">Belum ada data Assessment HE yang sesuai filter.</td></tr>';
    return;
  }
  tbody.innerHTML = pageRows.map((r, idx) => {
    const ak = heCleanText(r.assessmentKimper) || '—';
    const sk = heCleanText(r.statusKimper) || '—';
    const ev = heEvalPassStatus(r);
    const person = heResolvePerson(r);
    const sc = heExtractPrePost(r);
    const akBadge = ak === '—' ? '<span class="text-on-surface-variant">—</span>'
      : ev === 'pass' ? `<span class="px-2 py-0.5 rounded bg-surface-container-low text-on-tertiary-container border border-tertiary-fixed font-label-sm font-semibold">${escHtml(ak)}</span>`
      : ev === 'fail' ? `<span class="px-2 py-0.5 rounded bg-error-container text-on-error-container font-label-sm font-semibold">${escHtml(ak)}</span>`
      : `<span class="px-2 py-0.5 rounded bg-surface-container text-on-surface font-label-sm">${escHtml(ak)}</span>`;
    const skBadge = sk === '—' ? '<span class="text-on-surface-variant">—</span>'
      : heIsKimperActive(sk) ? `<span class="px-2 py-0.5 rounded bg-secondary-fixed text-on-secondary-fixed font-label-sm font-semibold">${escHtml(sk)}</span>`
      : `<span class="px-2 py-0.5 rounded bg-surface-container text-on-surface-variant font-label-sm">${escHtml(sk)}</span>`;
    return `<tr class="hover:bg-surface-container-low transition-colors">
      <td class="py-2 px-3 font-mono text-on-surface-variant">${startIdx + idx + 1}</td>
      <td class="py-2 px-3 font-medium text-on-surface">${escHtml(person.name || '—')}</td>
      <td class="py-2 px-3 font-mono text-on-surface-variant">${escHtml(person.id || '—')}</td>
      <td class="py-2 px-3 text-on-surface-variant">${escHtml(heCleanText(r.position) || '—')}</td>
      <td class="py-2 px-3 text-on-surface">${escHtml(heCleanText(r.company) || '—')}</td>
      <td class="py-2 px-3 text-on-surface-variant">${escHtml(heCleanText(r.departmentGroup) || '—')}</td>
      <td class="py-2 px-3 font-semibold text-secondary">${escHtml(heCleanText(r.unitName) || '—')}</td>
      <td class="py-2 px-3 font-mono text-on-surface-variant">${escHtml(heFormatDateRange(r))}</td>
      <td class="py-2 px-3">${akBadge}</td>
      <td class="py-2 px-3">${skBadge}</td>
      <td class="py-2 px-3 font-mono text-right ${heScoreToneClass(sc.pre)}">${heFormatScoreVal(sc.pre)}</td>
      <td class="py-2 px-3 font-mono text-right ${heScoreToneClass(sc.post)}">${heFormatScoreVal(sc.post)}</td>
      <td class="py-2 px-3 font-mono text-right">${heDeltaBadgeHtml(sc.delta)}</td>
      <td class="py-2 px-3 text-on-surface-variant">${escHtml(heCleanText(r.trainerName) || '—')}</td>
      <td class="py-2 px-3 max-w-[220px] truncate text-on-surface-variant" title="${escHtml(heCleanText(r.remarks))}">${escHtml(heCleanText(r.remarks) || '—')}</td>
      <td class="py-2 px-3 font-mono text-[11px] text-on-surface-variant">${escHtml(heCleanText(r.sourceSheet) || '—')}</td>
    </tr>`;
  }).join('');
}
window.changeHeAssessPage = function (delta) { heAssessPage += delta; renderHeAssessmentTablePage(); };

let opTimelineScope = 'mining';
let opTimelineYear = '';

function opDeptBucket(op) {
  const g = String(op?.departmentGroup || op?.department || '').toLowerCase();
  if (/process|plant|pabrik/.test(g)) return 'processing';
  if (/mining|tambang/.test(g)) return 'mining';
  return 'other';
}

function opPieChartMarkup(title, done, pending, labelMode) {
  const total = done + pending;
  const donePct = total > 0 ? (done / total) * 100 : 0;
  const pendPct = total > 0 ? 100 - donePct : 0;
  const fontFam = 'IBM Plex Sans, system-ui, sans-serif';
  const cx = 78, cy = 84, r = 64;
  const doneTxt = labelMode === 'count' ? done.toLocaleString('id-ID') : `${donePct.toFixed(1)}%`;
  const pendTxt = labelMode === 'count' ? pending.toLocaleString('id-ID') : `${pendPct.toFixed(1)}%`;

  let pieBody = '';
  if (total === 0) {
    pieBody = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#E5E9F0"/><text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="${fontFam}" font-size="14" font-weight="600" fill="#7B8794">—</text>`;
  } else if (done === total) {
    pieBody = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#2E7D62"><title>${escHtml(title)} — Completed: ${done.toLocaleString('id-ID')} (100%)</title></circle>`
      + `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="${fontFam}" font-size="12" font-weight="600" fill="#FFFFFF">${escHtml(doneTxt)}</text>`;
  } else if (pending === total) {
    pieBody = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#B84A4A"><title>${escHtml(title)} — Not Yet: ${pending.toLocaleString('id-ID')} (100%)</title></circle>`
      + `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="${fontFam}" font-size="12" font-weight="600" fill="#FFFFFF">${escHtml(pendTxt)}</text>`;
  } else {
    const fDone = done / total;
    const a1 = -Math.PI / 2;
    const a2 = a1 + fDone * 2 * Math.PI;
    const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
    const x2 = cx + r * Math.cos(a2), y2 = cy + r * Math.sin(a2);
    const lgDone = fDone > 0.5 ? 1 : 0;
    const lgPend = (1 - fDone) > 0.5 ? 1 : 0;
    const pDone = `M ${cx},${cy} L ${x1.toFixed(2)},${y1.toFixed(2)} A ${r},${r} 0 ${lgDone},1 ${x2.toFixed(2)},${y2.toFixed(2)} Z`;
    const pPend = `M ${cx},${cy} L ${x2.toFixed(2)},${y2.toFixed(2)} A ${r},${r} 0 ${lgPend},1 ${x1.toFixed(2)},${y1.toFixed(2)} Z`;

    const midDone = a1 + fDone * Math.PI;
    const midPend = a2 + (1 - fDone) * Math.PI;
    const lr = r * 0.56;
    const lblDone = fDone >= 0.08
      ? `<text x="${(cx + lr * Math.cos(midDone)).toFixed(1)}" y="${(cy + lr * Math.sin(midDone)).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${fontFam}" font-size="11.5" font-weight="600" fill="#FFFFFF" pointer-events="none">${escHtml(doneTxt)}</text>`
      : '';
    const lblPend = (1 - fDone) >= 0.08
      ? `<text x="${(cx + lr * Math.cos(midPend)).toFixed(1)}" y="${(cy + lr * Math.sin(midPend)).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${fontFam}" font-size="11.5" font-weight="600" fill="#FFFFFF" pointer-events="none">${escHtml(pendTxt)}</text>`
      : '';

    pieBody = `<path d="${pDone}" fill="#2E7D62" stroke="#FFFFFF" stroke-width="1.5"><title>Completed: ${done.toLocaleString('id-ID')} (${donePct.toFixed(1)}%)</title></path>`
      + `<path d="${pPend}" fill="#B84A4A" stroke="#FFFFFF" stroke-width="1.5"><title>Not Yet: ${pending.toLocaleString('id-ID')} (${pendPct.toFixed(1)}%)</title></path>`
      + lblDone + lblPend;
  }

  const lx = 156;
  return `<div class="rounded border border-outline-variant bg-surface-container-low/60 p-3 flex flex-col items-center">
    <span class="font-body-sm text-body-sm font-semibold text-on-surface text-center mb-1">${escHtml(title)}</span>
    <svg viewBox="0 0 264 166" class="w-full max-w-[280px] h-auto" role="img" aria-label="${escHtml(title)}" xmlns="http://www.w3.org/2000/svg">
      ${pieBody}
      <circle cx="${lx}" cy="58" r="4.5" fill="#2E7D62"/>
      <text x="${lx + 10}" y="58" dominant-baseline="central" font-family="${fontFam}" font-size="11.5" font-weight="600" fill="#1D2939">Completed</text>
      <text x="${lx + 10}" y="73" dominant-baseline="central" font-family="${fontFam}" font-size="11" fill="#526071">${done.toLocaleString('id-ID')} (${donePct.toFixed(1)}%)</text>
      <circle cx="${lx}" cy="98" r="4.5" fill="#B84A4A"/>
      <text x="${lx + 10}" y="98" dominant-baseline="central" font-family="${fontFam}" font-size="11.5" font-weight="600" fill="#1D2939">Not Yet</text>
      <text x="${lx + 10}" y="113" dominant-baseline="central" font-family="${fontFam}" font-size="11" fill="#526071">${pending.toLocaleString('id-ID')} (${pendPct.toFixed(1)}%)</text>
    </svg>
  </div>`;
}

function opUnitBarChartMarkup(title, opsList) {
  if (!opsList.length) {
    return '<p class="py-8 text-center font-body-sm text-body-sm text-on-surface-variant">Belum ada data operator pada kelompok ini.</p>';
  }
  const counts = new Map();
  opsList.forEach(op => {
    const u = String(op.unitName || op.unitModel || op.unit || 'Lainnya').trim() || 'Lainnya';
    counts.set(u, (counts.get(u) || 0) + 1);
  });
  const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'id'));
  const TOP_N = 15;
  const items = sorted.slice(0, TOP_N).map(([name, count]) => ({ name, count }));
  if (sorted.length > TOP_N) {
    const othersCount = sorted.slice(TOP_N).reduce((sum, [, c]) => sum + c, 0);
    items.push({ name: 'Lainnya (Others)', count: othersCount });
  }

  const maxCount = Math.max(...items.map(x => x.count), 1);
  const step = maxCount <= 20 ? 5 : maxCount <= 45 ? 10 : maxCount <= 120 ? 25 : 50;
  const xMax = Math.max(step, Math.ceil(maxCount / step) * step);
  const W = 560, ml = 166, mr = 38, mt = 10, mb = 26, rowH = 22;
  const H = mt + items.length * rowH + mb;
  const iw = W - ml - mr;
  const xAt = v => ml + (Math.min(xMax, Math.max(0, v)) / xMax) * iw;
  const fontFam = 'IBM Plex Sans, system-ui, sans-serif';

  let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="${escHtml(title)}" xmlns="http://www.w3.org/2000/svg">`;
  for (let t = 0; t <= xMax; t += step) {
    const x = xAt(t).toFixed(1);
    svg += `<line x1="${x}" x2="${x}" y1="${mt}" y2="${H - mb}" stroke="${t === 0 ? '#94A3B8' : '#E2E8F0'}" stroke-width="1"/>`;
    svg += `<text x="${x}" y="${H - mb + 14}" text-anchor="middle" font-family="${fontFam}" font-size="10.5" fill="#475569">${t.toLocaleString('id-ID')}</text>`;
  }

  items.forEach((item, idx) => {
    const yCenter = mt + idx * rowH + rowH / 2;
    const barH = 14;
    const y = yCenter - barH / 2;
    const w = Math.max(2, xAt(item.count) - ml);
    const shortName = item.name.length > 24 ? item.name.slice(0, 22).trimEnd() + '...' : item.name;
    const pct = opsList.length ? ((item.count / opsList.length) * 100).toFixed(1) : '0.0';
    const r = Math.min(2.5, barH / 2, w);
    const d = `M ${ml},${y.toFixed(1)} L ${(ml + w - r).toFixed(1)},${y.toFixed(1)} Q ${(ml + w).toFixed(1)},${y.toFixed(1)} ${(ml + w).toFixed(1)},${(y + r).toFixed(1)} L ${(ml + w).toFixed(1)},${(y + barH - r).toFixed(1)} Q ${(ml + w).toFixed(1)},${(y + barH).toFixed(1)} ${(ml + w - r).toFixed(1)},${(y + barH).toFixed(1)} L ${ml},${(y + barH).toFixed(1)} Z`;

    svg += `<g><title>${escHtml(item.name)}: ${item.count.toLocaleString('id-ID')} operator (${pct}%)</title>`;
    svg += `<text x="${ml - 8}" y="${yCenter.toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${fontFam}" font-size="11" fill="#1D2939">${escHtml(shortName)}</text>`;
    svg += `<path d="${d}" fill="#3B6694"/>`;
    svg += `<text x="${(ml + w + 6).toFixed(1)}" y="${yCenter.toFixed(1)}" dominant-baseline="central" font-family="${fontFam}" font-size="11" font-weight="600" fill="#243B53">${item.count.toLocaleString('id-ID')}</text>`;
    svg += '</g>';
  });
  svg += '</svg>';
  return svg;
}

function catmullRomClampedPath(pts, minY, maxY) {
  if (!pts.length) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  const clampY = y => Math.max(minY, Math.min(maxY, y));
  let d = `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);
    d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

function renderOperatorTimelineChart() {
  const operators = operatorTableData || [];
  const host = document.getElementById('op-refresher-timeline-chart');
  const titleEl = document.getElementById('op-timeline-title');
  const subEl = document.getElementById('op-timeline-subtitle');
  const yearSel = document.getElementById('op-timeline-year');
  if (!host) return;

  document.querySelectorAll('[data-op-tl-scope]').forEach(btn => {
    const active = btn.getAttribute('data-op-tl-scope') === opTimelineScope;
    btn.setAttribute('aria-pressed', String(active));
    btn.className = 'rounded-md px-2.5 py-1 font-sans text-xs cursor-pointer transition-colors ' + (active
      ? 'font-semibold bg-primary text-on-primary shadow-xs'
      : 'font-medium text-on-surface-variant hover:bg-surface-container-high');
  });

  const scopedOps = opTimelineScope === 'all'
    ? operators
    : operators.filter(op => opDeptBucket(op) === opTimelineScope);

  const yearsSet = new Set();
  const datedOps = [];
  scopedOps.forEach(op => {
    const d = heRowDate(op);
    if (!d) return;
    const y = String(d.getFullYear());
    yearsSet.add(y);
    datedOps.push({ year: y, month: d.getMonth(), done: isRefresherDone(op.refresherStatus || op.status) });
  });
  const currentYear = String(new Date().getFullYear());
  yearsSet.add(currentYear);
  const globalYr = (typeof window !== 'undefined' && window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL')
    ? String(window.GLOBAL_YEAR_FILTER)
    : '';
  if (globalYr) yearsSet.add(globalYr);
  const years = Array.from(yearsSet).sort((a, b) => Number(b) - Number(a));
  if (globalYr && years.includes(globalYr)) opTimelineYear = globalYr;
  else if (!opTimelineYear || !years.includes(opTimelineYear)) opTimelineYear = currentYear;
  if (yearSel) {
    yearSel.innerHTML = years.map(y => `<option value="${escHtml(y)}"${y === opTimelineYear ? ' selected' : ''}>${escHtml(y)}</option>`).join('');
    yearSel.value = opTimelineYear;
  }

  const scopeTitle = opTimelineScope === 'mining' ? 'Mining' : opTimelineScope === 'processing' ? 'Processing' : 'Semua Operator';
  if (titleEl) titleEl.textContent = `Timeline Refresher ${scopeTitle} (Per Bulan ${opTimelineYear})`;

  const counts = new Array(12).fill(0);
  let yearTotal = 0;
  datedOps.forEach(item => {
    if (item.year === opTimelineYear) {
      counts[item.month]++;
      yearTotal++;
    }
  });
  if (subEl) {
    subEl.textContent = `${yearTotal.toLocaleString('id-ID')} operator tercatat bertanggal refresher pada tahun ${opTimelineYear} (${scopeTitle}).`;
  }

  const wkHost = document.getElementById('op-refresher-timeline-weekly-chart');
  const wkTitleEl = document.getElementById('op-timeline-weekly-title');
  const wkSubEl = document.getElementById('op-timeline-weekly-subtitle');
  if (wkTitleEl) wkTitleEl.textContent = `Timeline Lengkap Refresher ${scopeTitle} Per Minggu (Minggu · Bulan · Tahun)`;
  if (wkHost && window.LndWeeklyTimeline) {
    const opTl = window.LndWeeklyTimeline.buildCountTimeline({
      items: scopedOps,
      getDate: op => heRowDate(op),
      getValues: () => [1],
      series: [
        { key: 'total', label: 'Jumlah Operator', color: '#3B6694' }
      ],
      unitLabel: 'operator',
      showPct: false,
      yearFilter: globalYr || '',
      highlight: opTimelineYear ? { mode: 'year', period: opTimelineYear } : null
    });
    wkHost.innerHTML = window.LndWeeklyTimeline.renderSvg(opTl, {
      ariaLabel: `Timeline Lengkap Refresher ${scopeTitle} Per Minggu (Minggu · Bulan · Tahun)`,
      emptyText: `Belum ada data refresher bertanggal untuk ${scopeTitle}.`
    });
    if (wkSubEl) wkSubEl.textContent = window.LndWeeklyTimeline.summaryText(opTl, { emptyText: `Belum ada data refresher bertanggal untuk ${scopeTitle}.` });
  }
  if (window.LndDailyTimeline && document.getElementById('op-refresher-timeline-daily-chart')) {
    const opDyTl = window.LndDailyTimeline.build({
      items: scopedOps,
      getDate: op => heRowDate(op),
      getCount: () => 1,
      getDone: op => isRefresherDone(op.refresherStatus || op.status) ? 1 : 0,
      getHours: op => parseHeHours(op.durationHours),
      getTopic: op => `Refresh — ${op.unitName || op.departmentGroup || 'Operator'}`,
      getTrainer: op => op.trainerName || '',
      getSource: () => `Refresh ${scopeTitle}`,
      getSessionKey: op => `ref|${String(op.unitName || '').trim().toLowerCase()}|${String(op.trainerName || '').trim().toLowerCase()}`,
      yearFilter: globalYr || '',
      unitLabel: 'operator',
      barColor: '#3B6694',
      splitDoneUndone: true
    });
    window.LndDailyTimeline.renderInto('op-refresher-timeline-daily-chart', opDyTl, {
      title: `Refresher ${scopeTitle} — Operator & Sesi per Hari`,
      emptyText: `Belum ada data refresher harian bertanggal untuk ${scopeTitle}.`
    });
  }

  if (yearTotal === 0) {
    host.innerHTML = `<p class="py-8 text-center font-body-sm text-body-sm text-on-surface-variant">Belum ada data refresher bertanggal untuk ${escHtml(scopeTitle)} di tahun ${escHtml(opTimelineYear)}.</p>`;
    return;
  }

  const maxVal = Math.max(...counts, 0);
  const step = maxVal <= 15 ? 5 : maxVal <= 45 ? 10 : maxVal <= 90 ? 20 : 25;
  const yMax = Math.max(step * 2, Math.ceil((maxVal + 1) / step) * step);
  const W = 1120, H = 310, ml = 52, mr = 52, mt = 32, mb = 44;
  const iw = W - ml - mr, ih = H - mt - mb;
  const baseY = mt + ih;
  const xAt = i => ml + (i * iw) / 11;
  const yAt = v => mt + (1 - Math.max(0, Math.min(yMax, v)) / yMax) * ih;
  const pts = counts.map((v, i) => ({ x: xAt(i), y: yAt(v), v, month: TH_MONTHS[i] }));
  const fontFam = 'IBM Plex Sans, system-ui, sans-serif';

  let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="Timeline Refresher ${escHtml(scopeTitle)} ${escHtml(opTimelineYear)}" xmlns="http://www.w3.org/2000/svg">`;
  for (let g = 0; g <= yMax; g += step) {
    const y = yAt(g).toFixed(1);
    const isZero = g === 0;
    svg += `<line x1="${ml}" x2="${W - mr}" y1="${y}" y2="${y}" stroke="${isZero ? '#334155' : '#D9DEE6'}" stroke-width="${isZero ? '1.25' : '1'}"/>`;
    svg += `<text x="${ml - 8}" y="${y}" text-anchor="end" dominant-baseline="central" font-family="${fontFam}" font-size="11.5" fill="#475569">${g}</text>`;
  }

  const pathD = catmullRomClampedPath(pts, mt, baseY);
  svg += `<path d="${pathD}" fill="none" stroke="#3B6694" stroke-width="2.25" stroke-linecap="round"/>`;

  pts.forEach(p => {
    const px = p.x.toFixed(1), py = p.y.toFixed(1);
    const lblY = Math.max(mt - 6, p.y - 14).toFixed(1);
    svg += `<g><title>${escHtml(p.month)} ${escHtml(opTimelineYear)}: ${p.v.toLocaleString('id-ID')} operator</title>`;
    svg += `<line x1="${px}" x2="${px}" y1="${(p.y - 3).toFixed(1)}" y2="${(p.y - 10).toFixed(1)}" stroke="#D5DCE6" stroke-width="1"/>`;
    svg += `<circle cx="${px}" cy="${py}" r="3.5" fill="#3B6694" stroke="#FFFFFF" stroke-width="1.5"/>`;
    svg += `<text x="${px}" y="${lblY}" text-anchor="middle" font-family="${fontFam}" font-size="11.5" font-weight="600" fill="#243B53">${p.v.toLocaleString('id-ID')}</text>`;
    svg += `<text x="${px}" y="${(baseY + 20).toFixed(1)}" text-anchor="middle" font-family="${fontFam}" font-size="11" fill="#526071">${escHtml(p.month)} ${escHtml(opTimelineYear)}</text>`;
    svg += '</g>';
  });
  svg += '</svg>';
  host.innerHTML = svg;
}

window.setOperatorTimelineScope = scope => {
  if (!['mining', 'processing', 'all'].includes(scope)) return;
  opTimelineScope = scope;
  renderOperatorTimelineChart();
};
window.setOperatorTimelineYear = year => {
  opTimelineYear = String(year || '');
  renderOperatorTimelineChart();
};

function renderOperatorRefresherVisuals(operators) {
  const ops = Array.isArray(operators) ? operators : [];
  const countStats = list => {
    let done = 0, pending = 0;
    list.forEach(op => {
      if (isRefresherDone(op.refresherStatus || op.status)) done++;
      else pending++;
    });
    return { done, pending };
  };
  const miningOps = ops.filter(op => opDeptBucket(op) === 'mining');
  const processingOps = ops.filter(op => opDeptBucket(op) === 'processing');

  const piesGrid = document.getElementById('op-refresher-pies-grid');
  if (piesGrid) {
    const allSt = countStats(ops);
    const minSt = countStats(miningOps);
    const procSt = countStats(processingOps);
    piesGrid.innerHTML =
      opPieChartMarkup('Status: All Operators (Mining & Processing)', allSt.done, allSt.pending, 'count')
      + opPieChartMarkup('Status Refresher: Mining', minSt.done, minSt.pending, 'percent')
      + opPieChartMarkup('Status Refresher: Processing', procSt.done, procSt.pending, 'percent');
  }

  const miningEl = document.getElementById('op-unit-ratio-mining');
  const miningTot = document.getElementById('op-unit-mining-total');
  if (miningTot) miningTot.textContent = `${miningOps.length.toLocaleString('id-ID')} Operator`;
  if (miningEl) miningEl.innerHTML = opUnitBarChartMarkup('Rasio Jenis Alat Operasional: Mining', miningOps);

  const procEl = document.getElementById('op-unit-ratio-processing');
  const procTot = document.getElementById('op-unit-processing-total');
  if (procTot) procTot.textContent = `${processingOps.length.toLocaleString('id-ID')} Operator`;
  if (procEl) procEl.innerHTML = opUnitBarChartMarkup('Rasio Jenis Alat Operasional: Processing', processingOps);

  renderOperatorTimelineChart();
  if (typeof syncComplianceCardTimestamps === 'function') syncComplianceCardTimestamps();
}

function filterOperatorTable() {
  const q = (document.getElementById('op-table-search')?.value || '').toLowerCase().trim();
  const deptFilter = document.getElementById('op-dept-filter')?.value || 'ALL';
  const statusFilter = document.getElementById('op-status-filter')?.value || 'ALL';
  const companyFilter = document.getElementById('op-company-filter')?.value || 'ALL';

  operatorFilteredData = operatorTableData.filter(op => {
    const dp = heCleanText(op.departmentGroup || op.department || op.section);
    if (deptFilter !== 'ALL' && dp !== deptFilter) return false;
    const co = heCleanText(op.company);
    if (companyFilter !== 'ALL' && co !== companyFilter) return false;
    if (statusFilter !== 'ALL') {
      const done = isRefresherDone(op.refresherStatus || op.status);
      if (statusFilter === 'DONE' && !done) return false;
      if (statusFilter === 'PENDING' && done) return false;
    }
    if (!q) return true;
    const s = `${op.employeeName || ''} ${op.employeeId || ''} ${op.position || ''} ${op.company || ''} ${op.unitName || ''} ${op.trainerName || ''} ${op.departmentGroup || ''} ${op.remarks || ''}`.toLowerCase();
    return s.includes(q);
  });

  opCurrentPage = 1;
  renderOperatorTablePage();
}

function renderOperatorTablePage() {
  const tbody = document.getElementById('operator-table-tbody');
  const countEl = document.getElementById('op-table-count');
  const pageEl = document.getElementById('op-pagination-info');
  const prevBtn = document.getElementById('op-prev-btn');
  const nextBtn = document.getElementById('op-next-btn');

  if (countEl) countEl.textContent = `Menampilkan ${operatorFilteredData.length.toLocaleString('id-ID')} dari ${operatorTableData.length.toLocaleString('id-ID')}`;

  const totalPages = Math.max(1, Math.ceil(operatorFilteredData.length / OP_PAGE_SIZE));
  if (opCurrentPage > totalPages) opCurrentPage = totalPages;
  if (opCurrentPage < 1) opCurrentPage = 1;

  if (pageEl) pageEl.textContent = `Halaman ${opCurrentPage} dari ${totalPages}`;
  if (prevBtn) prevBtn.disabled = opCurrentPage <= 1;
  if (nextBtn) nextBtn.disabled = opCurrentPage >= totalPages;

  if (!tbody) return;

  const startIdx = window.__csvAll ? 0 : (opCurrentPage - 1) * OP_PAGE_SIZE;
  const pageRows = operatorFilteredData.slice(startIdx, window.__csvAll ? undefined : startIdx + OP_PAGE_SIZE);

  if (pageRows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="14" class="text-center py-6 text-on-surface-variant">Tidak ada data operator yang sesuai filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = pageRows.map((op, idx) => {
    const st = (op.refresherStatus || op.status || '').toString().toLowerCase();
    const isDone = isRefresherDone(st);
    const badge = isDone
      ? `<span class="px-2 py-0.5 rounded bg-surface-container-low text-on-tertiary-container border border-tertiary-fixed font-label-sm font-semibold">Completed</span>`
      : `<span class="px-2 py-0.5 rounded bg-surface-container text-on-surface-variant font-label-sm">Not yet</span>`;
    const hrs = parseHeHours(op.durationHours);
    const hrsTxt = hrs > 0 ? hrs.toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jam' : '—';
    const person = heResolvePerson(op);
    const sc = heExtractPrePost(op);

    return `
      <tr class="hover:bg-surface-container-low transition-colors">
        <td class="py-2 px-3 font-mono text-on-surface-variant">${startIdx + idx + 1}</td>
        <td class="py-2 px-3 font-medium text-on-surface">${escHtml(person.name || '—')}</td>
        <td class="py-2 px-3 font-mono text-on-surface-variant">${escHtml(person.id || '—')}</td>
        <td class="py-2 px-3 text-on-surface-variant">${escHtml(heCleanText(op.position) || '—')}</td>
        <td class="py-2 px-3 text-on-surface">${escHtml(heCleanText(op.company) || '—')}</td>
        <td class="py-2 px-3 font-semibold text-secondary">${escHtml(heCleanText(op.unitName || op.unitModel) || '—')}</td>
        <td class="py-2 px-3 text-on-surface-variant">${escHtml(heCleanText(op.departmentGroup || op.section) || '—')}</td>
        <td class="py-2 px-3 font-mono text-on-surface-variant">${escHtml(heFormatDateRange(op))}</td>
        <td class="py-2 px-3 font-mono text-right text-on-surface">${escHtml(hrsTxt)}</td>
        <td class="py-2 px-3">${badge}</td>
        <td class="py-2 px-3 font-mono text-right ${heScoreToneClass(sc.pre)}">${heFormatScoreVal(sc.pre)}</td>
        <td class="py-2 px-3 font-mono text-right ${heScoreToneClass(sc.post)}">${heFormatScoreVal(sc.post)}</td>
        <td class="py-2 px-3 text-on-surface-variant">${escHtml(heCleanText(op.trainerName) || '—')}</td>
        <td class="py-2 px-3 max-w-[220px] truncate text-on-surface-variant" title="${escHtml(heCleanText(op.remarks))}">${escHtml(heCleanText(op.remarks) || '—')}</td>
      </tr>
    `;
  }).join('');
}

function changeOpPage(delta) {
  opCurrentPage += delta;
  renderOperatorTablePage();
}
window.filterOperatorTable = filterOperatorTable;
window.changeOpPage = changeOpPage;

// =========================================================================
// INTEGRASI SHEET unit_List (POPULASI ARMADA FISIK x HE OPERATION)
// Dipakai bersama oleh Halaman HE Operation & Laporan Mingguan/Bulanan
// =========================================================================
const UNIT_FLEET_FAMILIES = [
  { key: 'adt',       label: 'Articulated Dump Truck (ADT)', isOps: true,  order: 1 },
  { key: 'excavator', label: 'Excavator & Rock Breaker',     isOps: true,  order: 2 },
  { key: 'dt',        label: 'Dump Truck (DT / Hino)',       isOps: true,  order: 3 },
  { key: 'support',   label: 'Support Truck & Lowboy',       isOps: true,  order: 4 },
  { key: 'hd',        label: 'HD Truck Komatsu (HD785)',     isOps: true,  order: 5 },
  { key: 'lifting',   label: 'Forklift, Crane & Manitou',    isOps: true,  order: 6 },
  { key: 'compactor', label: 'Compactor',                    isOps: true,  order: 7 },
  { key: 'dozer',     label: 'Dozer / Bulldozer',            isOps: true,  order: 8 },
  { key: 'wl',        label: 'Wheel Loader',                 isOps: true,  order: 9 },
  { key: 'drilling',  label: 'Drilling',                     isOps: true,  order: 10 },
  { key: 'grader',    label: 'Grader',                       isOps: true,  order: 11 },
  { key: 'auxiliary', label: 'Peralatan Pendukung (Non-Op)', isOps: false, order: 12 }
];
const UNIT_FLEET_FAM_MAP = new Map(UNIT_FLEET_FAMILIES.map(f => [f.key, f]));

function classifyUnitFleetFamily(rawText) {
  const s = String(rawText == null ? '' : rawText).replace(/\u00a0/g, ' ').trim();
  if (!s || /^[-—–]+$/.test(s)) return null;
  if (/lighting\s*plant|mega\s*tower|welding\s*machine|air\s*compressor|air\s*tank|bejana\s*tekan|crusher|\bgenset\b/i.test(s)) return 'auxiliary';
  if (/\bdrill(?:ing)?\b|epiroc|sandvic?k|zega|d50kx|d490a|\bt50\b/i.test(s)) return 'drilling';
  if (/\bexc(?:avator|a)?\b|rock\s*breaker|\bbreaker\b|\brb\b|pc\s*2000|pc\s*300|pc\s*200|ec\s*480|ex\s*1200|zx\s*470|zx\s*350|zx\s*210|zx\s*200|cat\s*3(?:20|30|45|90)|345gc|330gc|320gx|6015|h130gc|hb140|hx210|swe210|ze370|e6210/i.test(s)) return 'excavator';
  if (/\bhd[\s-]*78[567]\b|\bhd\s*truck\b|komatsu\s*hd|hd\s*kom|(^|\b)785(\b|$)|\boht\b|cat[\s-]*773/i.test(s)) return 'hd';
  if (/articulated|\badt\b|volvo\s*a?\s*(?:40|60)|bell\s*b?\s*(?:45|50|60)|\ba60[hj]\b|\ba40[gj]\b|\bb45e?\b|\bb50e?\b|\bb60e?\b|cat\s*745/i.test(s)) return 'adt';
  if (/support\s*truck|lowboy|water\s*truck|\bwt\b|fuel\s*truck|service\s*truck|manhaul|\bmh\b|renault|fire\s*truck|crane\s*truck|hino\s*500|fm280|canter|mixer\s*truck|bagong|iveco\s*(?:trakker|682)|medium\s*st|\bmmu\b/i.test(s)) return 'support';
  if (/dump\s*truck|\bdt\b|hino\s*700|hino700|hino\s*zy|howo|sany\s*380|faw|tonly|sach?man/i.test(s)) return 'dt';
  if (/forklift|\bcrane\b|manitou|franna|bobcat|telehandler|dp30|fd30|src900|s570/i.test(s)) return 'lifting';
  if (/wheel\s*loader|\bwl\b|cat\s*966|(^|\b)966h?(\b|$)|wa\s*500|wa\s*600|sy956|956\s*h/i.test(s)) return 'wl';
  if (/bulldozer|\bdozer\b|\bd65\b|\bd85|\bd155|\bd375|\bd8t\b|zd260/i.test(s)) return 'dozer';
  if (/\bgrader\b|14m3|gd755|755[\s-]*5r|stg230/i.test(s)) return 'grader';
  if (/compactor|vibro|ssr\s*120|ssr\s*220/i.test(s)) return 'compactor';
  return null;
}

function parseUnitListRows(data) {
  const src = data || (typeof window !== 'undefined' && window.EXCEL_DATA) || {};
  const raw = typeof getSheetData === 'function'
    ? getSheetData(src, 'unitList', 'unit_List', 'unit_list')
    : (Array.isArray(src.unitList) ? src.unitList : []);
  const units = [];
  raw.forEach((r, idx) => {
    if (!r || typeof r !== 'object') return;
    const cat = heCleanText(r.unitCategory || r['KATEGORI UNIT'] || r.kategoriUnit);
    const hull = heCleanText(r.hullNo || r['NO. LAMBUNG'] || r.noLambung);
    const desc = heCleanText(r.unitDescription || r['DESKRIPSI UNIT'] || r.deskripsiUnit);
    const mfgRaw = String(r.manufacturer || r['MANUFAKTUR'] || r.manufaktur || '').replace(/\u00a0/g, ' ').trim();
    const mfg = (!mfgRaw || /^[-—–]+$/.test(mfgRaw)) ? 'Lainnya / -' : mfgRaw;
    if (!cat && !hull && !desc) return;
    if (/total\s*keseluruhan/i.test(cat + ' ' + desc + ' ' + mfgRaw)) return;
    const famKey = classifyUnitFleetFamily(cat + ' ' + desc) || 'auxiliary';
    const fam = UNIT_FLEET_FAM_MAP.get(famKey) || UNIT_FLEET_FAMILIES[UNIT_FLEET_FAMILIES.length - 1];
    units.push({
      no: heCleanText(r.no || r.NO) || String(units.length + 1),
      category: cat || 'Kategori Lainnya',
      hullNo: hull || '—',
      description: desc || cat || '—',
      manufacturer: mfg,
      familyKey: fam.key,
      familyLabel: fam.label,
      isOps: fam.isOps
    });
  });
  return units;
}

function buildUnitListCombo(data, refreshRows, trainRows, assessRows) {
  const units = parseUnitListRows(data);
  const catMap = new Map();
  const mfgMap = new Map();
  const famMap = new Map();

  UNIT_FLEET_FAMILIES.forEach(f => {
    famMap.set(f.key, {
      key: f.key,
      label: f.label,
      isOps: f.isOps,
      order: f.order,
      unitCount: 0,
      categories: new Map(),
      manufacturers: new Map(),
      refreshTotal: 0,
      refreshDone: 0,
      refreshUndone: 0,
      trainTotal: 0,
      trainDone: 0,
      assessTotal: 0,
      assessPass: 0
    });
  });

  let opsUnitTotal = 0;
  let auxUnitTotal = 0;
  units.forEach(u => {
    catMap.set(u.category, (catMap.get(u.category) || 0) + 1);
    if (u.manufacturer && u.manufacturer !== 'Lainnya / -') {
      mfgMap.set(u.manufacturer, (mfgMap.get(u.manufacturer) || 0) + 1);
    } else {
      mfgMap.set('-', (mfgMap.get('-') || 0) + 1);
    }
    const fm = famMap.get(u.familyKey);
    if (fm) {
      fm.unitCount++;
      fm.categories.set(u.category, (fm.categories.get(u.category) || 0) + 1);
      if (u.manufacturer && u.manufacturer !== 'Lainnya / -') {
        fm.manufacturers.set(u.manufacturer, (fm.manufacturers.get(u.manufacturer) || 0) + 1);
      }
    }
    if (u.isOps) opsUnitTotal++;
    else auxUnitTotal++;
  });

  const heUnitText = r => [r && r.unit, r && r.unitName, r && r.unitModel].filter(Boolean).join(' ');
  const isRowRefreshDone = r => {
    if (typeof r?.isDone === 'boolean') return r.isDone;
    return isRefresherDone(r?.refresherStatus || r?.status);
  };
  const isRowAssessPass = r => {
    if (typeof r?.isDone === 'boolean') return r.isDone;
    return heEvalPassStatus(r) === 'pass';
  };

  let unmatchedRefresh = 0;
  (refreshRows || []).forEach(r => {
    const fk = classifyUnitFleetFamily(heUnitText(r));
    if (!fk || !famMap.has(fk)) { unmatchedRefresh++; return; }
    const fm = famMap.get(fk);
    fm.refreshTotal++;
    if (isRowRefreshDone(r)) fm.refreshDone++;
    else fm.refreshUndone++;
  });

  (trainRows || []).forEach(r => {
    const fk = classifyUnitFleetFamily(heUnitText(r));
    if (!fk || !famMap.has(fk)) return;
    const fm = famMap.get(fk);
    fm.trainTotal++;
    if (typeof r?.isDone === 'boolean' ? r.isDone : true) fm.trainDone++;
  });

  (assessRows || []).forEach(r => {
    const fk = classifyUnitFleetFamily(heUnitText(r));
    if (!fk || !famMap.has(fk)) return;
    const fm = famMap.get(fk);
    fm.assessTotal++;
    if (isRowAssessPass(r)) fm.assessPass++;
  });

  const familyRows = Array.from(famMap.values())
    .filter(f => f.unitCount > 0 || f.refreshTotal > 0 || f.trainTotal > 0 || f.assessTotal > 0)
    .map(f => {
      const topMfgs = Array.from(f.manufacturers.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'id'))
        .slice(0, 3)
        .map(([m, c]) => `${m} (${c})`);
      return {
        key: f.key,
        label: f.label,
        isOps: f.isOps,
        order: f.order,
        unitCount: f.unitCount,
        topMfgText: topMfgs.join(', ') || '—',
        refreshTotal: f.refreshTotal,
        refreshDone: f.refreshDone,
        refreshUndone: f.refreshUndone,
        refreshPct: f.refreshTotal > 0 ? (f.refreshDone / f.refreshTotal) * 100 : 0,
        trainTotal: f.trainTotal,
        trainDone: f.trainDone,
        assessTotal: f.assessTotal,
        assessPass: f.assessPass,
        ratioDonePerUnit: f.unitCount > 0 && f.isOps ? (f.refreshDone / f.unitCount) : null,
        ratioTotalPerUnit: f.unitCount > 0 && f.isOps ? (f.refreshTotal / f.unitCount) : null
      };
    })
    .sort((a, b) => (a.isOps === b.isOps ? (b.unitCount - a.unitCount || b.refreshTotal - a.refreshTotal || a.order - b.order) : (a.isOps ? -1 : 1)));

  const opsFamilies = familyRows.filter(f => f.isOps);
  const opsRefreshTotal = opsFamilies.reduce((s, f) => s + f.refreshTotal, 0);
  const opsRefreshDone = opsFamilies.reduce((s, f) => s + f.refreshDone, 0);
  const opsRefreshUndone = opsFamilies.reduce((s, f) => s + f.refreshUndone, 0);
  const opsTrainTotal = familyRows.reduce((s, f) => s + f.trainTotal, 0);
  const opsAssessTotal = familyRows.reduce((s, f) => s + f.assessTotal, 0);
  const opsAssessPass = familyRows.reduce((s, f) => s + f.assessPass, 0);

  const categoryCounts = Array.from(catMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'id'));
  const manufacturerCounts = Array.from(mfgMap.entries())
    .filter(([label]) => label !== '-')
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'id'));

  return {
    hasData: units.length > 0,
    totalUnits: units.length,
    opsUnitTotal,
    auxUnitTotal,
    categoryCount: categoryCounts.length,
    manufacturerCount: manufacturerCounts.length,
    opsRefreshTotal,
    opsRefreshDone,
    opsRefreshUndone,
    opsRefreshPct: opsRefreshTotal > 0 ? (opsRefreshDone / opsRefreshTotal) * 100 : 0,
    opsTrainTotal,
    opsAssessTotal,
    opsAssessPass,
    overallRatioDone: opsUnitTotal > 0 ? (opsRefreshDone / opsUnitTotal) : null,
    unmatchedRefresh,
    topCategory: categoryCounts[0] || null,
    topManufacturer: manufacturerCounts[0] || null,
    units,
    familyRows,
    opsFamilies,
    categoryCounts,
    manufacturerCounts
  };
}

function svgUnitListComboBars(combo, opts) {
  const o = opts || {};
  const list = (combo && combo.opsFamilies ? combo.opsFamilies : []).filter(f => f.unitCount > 0 || f.refreshTotal > 0);
  if (!list.length) {
    return '<p class="py-8 text-center text-xs text-[#6B7280]">Data unit_List belum termuat atau belum ada armada HE tercatat.</p>';
  }
  const maxVal = Math.max(...list.map(f => Math.max(f.unitCount, f.refreshTotal)), 1);
  const rowH = o.rowH || 38, padTop = o.padTop != null ? o.padTop : 10, padBot = o.padBot != null ? o.padBot : 10, labelW = o.labelW || 178, valW = o.valW || 156, W = o.width || 720;
  const barH = rowH <= 32 ? 9.5 : 11;
  const barGap = rowH <= 32 ? 3 : 3;
  const barTopOff = (rowH - (barH * 2 + barGap)) / 2;
  const barBotOff = barTopOff + barH + barGap;
  const barMaxW = W - labelW - valW - 14;
  const H = padTop + list.length * rowH + padBot;
  const fontFam = 'IBM Plex Sans, system-ui, sans-serif';
  const gid = 'ulCmb' + Math.abs(String(o.idPrefix || 'op').split('').reduce((a, ch) => ((a << 5) - a + ch.charCodeAt(0)) | 0, 0));

  let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="Perbandingan Unit Fisik vs Operator Refresh" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="${gid}U" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#D6A43C"/><stop offset="100%" stop-color="#B8862D"/></linearGradient>
      <linearGradient id="${gid}D" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#22A06B"/><stop offset="100%" stop-color="#15803D"/></linearGradient>
      <linearGradient id="${gid}P" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#E5A5A5"/><stop offset="100%" stop-color="#C83232"/></linearGradient>
    </defs>`;

  [0.25, 0.5, 0.75, 1].forEach(frac => {
    const gx = (labelW + barMaxW * frac).toFixed(1);
    svg += `<line x1="${gx}" x2="${gx}" y1="${padTop - 2}" y2="${H - padBot}" stroke="#ECE8E0" stroke-width="1"/>`;
  });

  list.forEach((f, i) => {
    const y = padTop + i * rowH;
    const unitW = f.unitCount > 0 ? Math.max(3, (f.unitCount / maxVal) * barMaxW) : 0;
    const opTotW = f.refreshTotal > 0 ? (f.refreshTotal / maxVal) * barMaxW : 0;
    const doneW = f.refreshDone > 0 ? Math.max(3, (f.refreshDone / Math.max(f.refreshTotal, 1)) * opTotW) : 0;
    const undW = f.refreshUndone > 0 ? Math.max(3, opTotW - doneW) : 0;
    const ratio = f.ratioDonePerUnit;
    const ratioTxt = ratio != null ? `${ratio.toFixed(1)}× op/unit` : '—';
    const ratioClr = ratio == null ? '#6B7280' : ratio >= 2 ? '#15803D' : ratio >= 1 ? '#B8862D' : '#C83232';
    const shortLbl = f.label.length > 26 ? f.label.slice(0, 25) + '…' : f.label;
    const tip = `${f.label}: ${f.unitCount} unit fisik (${f.topMfgText}) · Operator Refresh: ${f.refreshDone} Done, ${f.refreshUndone} Undone (Total ${f.refreshTotal}, ${f.refreshPct.toFixed(1)}%) · Training HE: ${f.trainTotal} · KIMPER Pass: ${f.assessPass}/${f.assessTotal} · Rasio Op Done/Unit: ${ratioTxt}`;

    svg += `<g><title>${escHtml(tip)}</title>`;
    svg += `<text x="${labelW - 10}" y="${(y + rowH / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${fontFam}" font-size="11.5" font-weight="600" fill="#1F2937">${escHtml(shortLbl)}</text>`;
    // Track + Bar atas: Unit Fisik (unit_List)
    svg += `<rect x="${labelW}" y="${(y + barTopOff).toFixed(1)}" width="${barMaxW.toFixed(1)}" height="${barH}" rx="2.5" fill="#F1EFEA"/>`;
    if (unitW > 0) {
      svg += `<rect x="${labelW}" y="${(y + barTopOff).toFixed(1)}" width="${unitW.toFixed(1)}" height="${barH}" rx="2.5" fill="url(#${gid}U)"/>`;
    }
    // Track + Bar bawah: Operator Refresh (Done + Undone)
    svg += `<rect x="${labelW}" y="${(y + barBotOff).toFixed(1)}" width="${barMaxW.toFixed(1)}" height="${barH}" rx="2.5" fill="#F1EFEA"/>`;
    if (doneW > 0) {
      svg += `<rect x="${labelW}" y="${(y + barBotOff).toFixed(1)}" width="${doneW.toFixed(1)}" height="${barH}" rx="2.5" fill="url(#${gid}D)"/>`;
    }
    if (undW > 0) {
      svg += `<rect x="${(labelW + doneW).toFixed(1)}" y="${(y + barBotOff).toFixed(1)}" width="${undW.toFixed(1)}" height="${barH}" rx="2" fill="url(#${gid}P)"/>`;
    }
    // Label nilai sisi kanan (2 baris ringkas)
    svg += `<text x="${W - 4}" y="${(y + barTopOff + barH / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${fontFam}" font-size="10.5" font-weight="600" fill="#2B190B">${f.unitCount.toLocaleString('id-ID')} unit · <tspan fill="#15803D">${f.refreshDone.toLocaleString('id-ID')}</tspan>/<tspan fill="#4B5563">${f.refreshTotal.toLocaleString('id-ID')} op</tspan></text>`;
    svg += `<text x="${W - 4}" y="${(y + barBotOff + barH / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${fontFam}" font-size="10" font-weight="700" fill="${ratioClr}">${escHtml(ratioTxt)}</text>`;
    svg += '</g>';
  });
  svg += '</svg>';
  return svg;
}

function svgUnitListMfgBars(items, totalUnits, opts) {
  const o = opts || {};
  const list = (items || []).slice(0, o.limit || 10);
  if (!list.length) {
    return '<p class="py-8 text-center text-xs text-[#6B7280]">Belum ada data manufaktur dari sheet unit_List.</p>';
  }
  const maxVal = Math.max(...list.map(x => x.count), 1);
  const rowH = o.rowH || 26, padTop = o.padTop != null ? o.padTop : 6, padBot = o.padBot != null ? o.padBot : 6, labelW = o.labelW || 128, valW = o.valW || 86, W = o.width || 440;
  const mfgBarH = Math.min(14, Math.max(10, rowH - 10));
  const mfgBarOff = (rowH - mfgBarH) / 2;
  const barMaxW = W - labelW - valW - 12;
  const H = padTop + list.length * rowH + padBot;
  const fontFam = 'IBM Plex Sans, system-ui, sans-serif';
  const gid = 'ulMfg' + Math.abs(String(o.idPrefix || 'mfg').split('').reduce((a, ch) => ((a << 5) - a + ch.charCodeAt(0)) | 0, 0));

  let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="Top Manufaktur Armada unit_List" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="${gid}B" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#4A2C11"/><stop offset="100%" stop-color="#2B190B"/></linearGradient>
    </defs>`;
  list.forEach((it, i) => {
    const y = padTop + i * rowH;
    const bw = Math.max(4, (it.count / maxVal) * barMaxW);
    const pct = totalUnits > 0 ? ((it.count / totalUnits) * 100).toFixed(1) : '0.0';
    const shortLbl = it.label.length > 17 ? it.label.slice(0, 16) + '…' : it.label;
    svg += `<g><title>${escHtml(it.label)}: ${it.count.toLocaleString('id-ID')} unit (${pct}%)</title>`;
    svg += `<text x="${labelW - 8}" y="${(y + rowH / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${fontFam}" font-size="11" font-weight="500" fill="#1F2937">${escHtml(shortLbl)}</text>`;
    svg += `<rect x="${labelW}" y="${(y + mfgBarOff).toFixed(1)}" width="${barMaxW.toFixed(1)}" height="${mfgBarH}" rx="2.5" fill="#F1EFEA"/>`;
    svg += `<rect x="${labelW}" y="${(y + mfgBarOff).toFixed(1)}" width="${bw.toFixed(1)}" height="${mfgBarH}" rx="2.5" fill="url(#${gid}B)"/>`;
    svg += `<text x="${W - 4}" y="${(y + rowH / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${fontFam}" font-size="10.5" font-weight="600" fill="#1F2937">${it.count.toLocaleString('id-ID')} <tspan font-weight="400" fill="#6B7280">(${pct}%)</tspan></text>`;
    svg += '</g>';
  });
  svg += '</svg>';
  return svg;
}

window.UNIT_FLEET_FAMILIES = UNIT_FLEET_FAMILIES;
window.classifyUnitFleetFamily = classifyUnitFleetFamily;
window.parseUnitListRows = parseUnitListRows;
window.buildUnitListCombo = buildUnitListCombo;
window.svgUnitListComboBars = svgUnitListComboBars;
window.svgUnitListMfgBars = svgUnitListMfgBars;

let fleetDirAllUnits = [];
let fleetDirFiltered = [];
let fleetDirPage = 1;
const FLEET_DIR_PAGE_SIZE = 20;

function renderFleetDirectoryPage() {
  const tbody = document.getElementById('op-fleet-dir-tbody');
  const countEl = document.getElementById('op-fleet-dir-count');
  const pageInfo = document.getElementById('op-fleet-dir-page-info');
  const prevBtn = document.getElementById('op-fleet-dir-prev-btn');
  const nextBtn = document.getElementById('op-fleet-dir-next-btn');
  if (!tbody) return;

  const total = fleetDirFiltered.length;
  const totalPages = Math.max(1, Math.ceil(total / FLEET_DIR_PAGE_SIZE));
  if (fleetDirPage > totalPages) fleetDirPage = totalPages;
  if (fleetDirPage < 1) fleetDirPage = 1;
  const start = (fleetDirPage - 1) * FLEET_DIR_PAGE_SIZE;
  const slice = fleetDirFiltered.slice(start, start + FLEET_DIR_PAGE_SIZE);

  if (countEl) countEl.textContent = `Menampilkan ${total.toLocaleString('id-ID')} dari ${fleetDirAllUnits.length.toLocaleString('id-ID')} unit`;
  if (pageInfo) pageInfo.textContent = `Halaman ${fleetDirPage} dari ${totalPages}`;
  if (prevBtn) prevBtn.disabled = fleetDirPage <= 1;
  if (nextBtn) nextBtn.disabled = fleetDirPage >= totalPages;

  tbody.innerHTML = slice.length
    ? slice.map(u => `<tr class="hover:bg-surface-container-low/60 transition-colors">
        <td class="py-2 px-3 font-mono text-on-surface-variant">${escHtml(u.no)}</td>
        <td class="py-2 px-3 font-mono font-semibold text-primary">${escHtml(u.hullNo)}</td>
        <td class="py-2 px-3 font-medium text-on-surface">${escHtml(u.category)}</td>
        <td class="py-2 px-3 text-on-surface">${escHtml(u.description)}</td>
        <td class="py-2 px-3 text-on-surface-variant">${escHtml(u.manufacturer)}</td>
        <td class="py-2 px-3"><span class="inline-flex px-2 py-0.5 rounded text-[11px] font-medium ${u.isOps ? 'bg-secondary-fixed text-on-secondary-fixed' : 'bg-surface-container text-on-surface-variant'}">${escHtml(u.familyLabel)}</span></td>
      </tr>`).join('')
    : `<tr><td colspan="6" class="py-6 text-center text-on-surface-variant">${fleetDirAllUnits.length ? 'Tidak ada unit yang cocok dengan filter pencarian.' : 'Data sheet unit_List belum termuat.'}</td></tr>`;
}

function filterFleetDirectory() {
  const q = (document.getElementById('op-fleet-search')?.value || '').toLowerCase().trim();
  const fam = document.getElementById('op-fleet-fam-filter')?.value || 'ALL';
  const cat = document.getElementById('op-fleet-cat-filter')?.value || 'ALL';
  const mfg = document.getElementById('op-fleet-mfg-filter')?.value || 'ALL';

  fleetDirFiltered = fleetDirAllUnits.filter(u => {
    if (fam !== 'ALL' && u.familyLabel !== fam) return false;
    if (cat !== 'ALL' && u.category !== cat) return false;
    if (mfg !== 'ALL' && u.manufacturer !== mfg) return false;
    if (!q) return true;
    return (u.hullNo + ' ' + u.category + ' ' + u.description + ' ' + u.manufacturer + ' ' + u.familyLabel).toLowerCase().includes(q);
  });
  fleetDirPage = 1;
  renderFleetDirectoryPage();
}
window.filterFleetDirectory = filterFleetDirectory;
window.filterFleetDirectoryDebounced = () => debounceUi('fleetDirSearch', filterFleetDirectory, 140);
window.changeFleetDirPage = delta => {
  fleetDirPage += Number(delta || 0);
  renderFleetDirectoryPage();
};

function renderHeUnitListDashboard(refreshRows, trainRows, assessRows, filterBadge) {
  const combo = buildUnitListCombo(window.EXCEL_DATA || {}, refreshRows, trainRows, assessRows);
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

  setTxt('op-subtab-count-fleet', combo.totalUnits.toLocaleString('id-ID'));

  // A. Kartu ringkas di Sub-tab 1 (Dashboard Refresh)
  const refBadge = document.getElementById('op-refresh-unitlist-badge');
  if (refBadge) {
    refBadge.textContent = combo.hasData
      ? `${combo.totalUnits.toLocaleString('id-ID')} Unit Fisik (${combo.opsUnitTotal} HE Ops) • Rasio ${combo.overallRatioDone != null ? combo.overallRatioDone.toFixed(2) + '×' : '—'}`
      : 'Menunggu data sheet unit_List...';
  }
  const refChart = document.getElementById('op-refresh-unitlist-chart');
  if (refChart) refChart.innerHTML = svgUnitListComboBars(combo, { idPrefix: 'opRef', width: 860, labelW: 196, valW: 162 });

  // B. Sub-tab 4 (Populasi Armada unit_List)
  setTxt(
    'op-fleet-source-badge',
    combo.hasData
      ? `Sumber: Google Sheets unit_List (${combo.totalUnits.toLocaleString('id-ID')} unit fisik · ${combo.categoryCount} kategori · ${combo.manufacturerCount} manufaktur) × heRecord${filterBadge ? ' (' + filterBadge + ')' : ''}`
      : 'Sheet unit_List belum termuat. Pastikan tab unit_List tersedia di spreadsheet.'
  );
  setTxt('opFleetKpiTotal', combo.totalUnits.toLocaleString('id-ID'));
  setTxt('opFleetKpiTotalSub', `${combo.opsUnitTotal.toLocaleString('id-ID')} HE Operasional • ${combo.auxUnitTotal.toLocaleString('id-ID')} Pendukung`);
  setTxt('opFleetKpiCatMfg', `${combo.categoryCount} / ${combo.manufacturerCount}`);
  setTxt('opFleetKpiCatMfgSub', `${combo.categoryCount} Kategori Unit • ${combo.manufacturerCount} Manufaktur`);
  setTxt('opFleetKpiRatio', combo.overallRatioDone != null ? `${combo.overallRatioDone.toFixed(2)}×` : '—');
  setTxt('opFleetKpiRatioSub', `${combo.opsRefreshDone.toLocaleString('id-ID')} Op Done ÷ ${combo.opsUnitTotal.toLocaleString('id-ID')} Unit HE Ops`);
  setTxt('opFleetKpiTop', combo.topCategory ? `${combo.topCategory.label} (${combo.topCategory.count})` : '—');
  setTxt('opFleetKpiTopSub', combo.topManufacturer ? `Top Manufaktur: ${combo.topManufacturer.label} (${combo.topManufacturer.count} unit)` : 'Top Manufaktur: —');

  setTxt(
    'op-fleet-combo-sub',
    combo.hasData
      ? `${combo.opsUnitTotal.toLocaleString('id-ID')} unit HE operasional vs ${combo.opsRefreshDone.toLocaleString('id-ID')} operator Done & ${combo.opsRefreshUndone.toLocaleString('id-ID')} Undone (${combo.auxUnitTotal.toLocaleString('id-ID')} unit pendukung seperti Lighting Plant/Welding dipisahkan di tabel bawah).`
      : 'Menunggu data sheet unit_List.'
  );
  const comboEl = document.getElementById('op-fleet-combo-chart');
  if (comboEl) comboEl.innerHTML = svgUnitListComboBars(combo, { idPrefix: 'opFleet', width: 900, labelW: 200, valW: 165 });

  setTxt('op-fleet-cat-total', `${combo.totalUnits.toLocaleString('id-ID')} Unit`);
  heRenderHorizontalBars(
    'op-fleet-cat-chart',
    combo.categoryCounts.slice(0, 15).map(c => ({ label: c.label, value: c.count })),
    combo.totalUnits,
    'bg-primary text-on-primary',
    (item, tot) => `${tot ? ((item.value / tot) * 100).toFixed(1) : '0.0'}%`
  );

  setTxt('op-fleet-mfg-total', `${combo.manufacturerCount} Merek`);
  heRenderHorizontalBars(
    'op-fleet-mfg-chart',
    combo.manufacturerCounts.slice(0, 12).map(m => ({ label: m.label, value: m.count })),
    combo.totalUnits,
    'bg-secondary text-on-secondary',
    (item, tot) => `${tot ? ((item.value / tot) * 100).toFixed(1) : '0.0'}%`
  );

  setTxt('op-fleet-matrix-count', `${combo.familyRows.length} rumpun • ${combo.totalUnits.toLocaleString('id-ID')} unit`);
  const mBody = document.getElementById('op-fleet-matrix-tbody');
  const mFoot = document.getElementById('op-fleet-matrix-tfoot');
  if (mBody) {
    mBody.innerHTML = combo.familyRows.length
      ? combo.familyRows.map(f => {
          const rTxt = f.ratioDonePerUnit != null ? `${f.ratioDonePerUnit.toFixed(2)}×` : (f.isOps ? '—' : 'Non-Op');
          const rCls = f.ratioDonePerUnit == null ? 'text-on-surface-variant'
            : f.ratioDonePerUnit >= 2 ? 'text-success font-bold'
            : f.ratioDonePerUnit >= 1 ? 'text-warning font-bold'
            : 'text-error font-bold';
          const pctTxt = f.refreshTotal > 0 ? f.refreshPct.toFixed(1) + '%' : '—';
          return `<tr class="hover:bg-surface-container-low/60 transition-colors${!f.isOps ? ' bg-surface-container-low/40' : ''}">
            <td class="py-2 px-3 font-semibold text-on-surface">${escHtml(f.label)}</td>
            <td class="py-2 px-3 text-right font-mono font-bold text-primary tabular-nums">${f.unitCount.toLocaleString('id-ID')}</td>
            <td class="py-2 px-3 text-xs text-on-surface-variant">${escHtml(f.topMfgText)}</td>
            <td class="py-2 px-3 text-right font-mono tabular-nums">${f.refreshTotal.toLocaleString('id-ID')}</td>
            <td class="py-2 px-3 text-right font-mono font-semibold text-success tabular-nums">${f.refreshDone.toLocaleString('id-ID')}</td>
            <td class="py-2 px-3 text-right font-mono font-semibold text-error tabular-nums">${f.refreshUndone.toLocaleString('id-ID')}</td>
            <td class="py-2 px-3 text-right font-mono tabular-nums">${pctTxt}</td>
            <td class="py-2 px-3 text-right font-mono tabular-nums">${f.trainTotal.toLocaleString('id-ID')}</td>
            <td class="py-2 px-3 text-right font-mono tabular-nums">${f.assessTotal > 0 ? `${f.assessPass.toLocaleString('id-ID')}/${f.assessTotal.toLocaleString('id-ID')}` : '—'}</td>
            <td class="py-2 px-3 text-right font-mono tabular-nums ${rCls}">${rTxt}</td>
          </tr>`;
        }).join('')
      : '<tr><td colspan="10" class="py-6 text-center text-on-surface-variant">Belum ada data armada untuk ditampilkan.</td></tr>';
  }
  if (mFoot) {
    mFoot.innerHTML = combo.familyRows.length ? `<tr>
      <td class="py-2.5 px-3">Total Keseluruhan (${combo.opsUnitTotal.toLocaleString('id-ID')} HE Ops + ${combo.auxUnitTotal.toLocaleString('id-ID')} Pendukung)</td>
      <td class="py-2.5 px-3 text-right font-mono tabular-nums">${combo.totalUnits.toLocaleString('id-ID')}</td>
      <td class="py-2.5 px-3 text-xs">${combo.manufacturerCount} Manufaktur</td>
      <td class="py-2.5 px-3 text-right font-mono tabular-nums">${combo.opsRefreshTotal.toLocaleString('id-ID')}</td>
      <td class="py-2.5 px-3 text-right font-mono text-success tabular-nums">${combo.opsRefreshDone.toLocaleString('id-ID')}</td>
      <td class="py-2.5 px-3 text-right font-mono text-error tabular-nums">${combo.opsRefreshUndone.toLocaleString('id-ID')}</td>
      <td class="py-2.5 px-3 text-right font-mono tabular-nums">${combo.opsRefreshTotal > 0 ? combo.opsRefreshPct.toFixed(1) + '%' : '—'}</td>
      <td class="py-2.5 px-3 text-right font-mono tabular-nums">${combo.opsTrainTotal.toLocaleString('id-ID')}</td>
      <td class="py-2.5 px-3 text-right font-mono tabular-nums">${combo.opsAssessTotal > 0 ? `${combo.opsAssessPass.toLocaleString('id-ID')}/${combo.opsAssessTotal.toLocaleString('id-ID')}` : '—'}</td>
      <td class="py-2.5 px-3 text-right font-mono tabular-nums">${combo.overallRatioDone != null ? combo.overallRatioDone.toFixed(2) + '×' : '—'}</td>
    </tr>` : '';
  }

  // Direktori 336 unit
  fleetDirAllUnits = combo.units;
  hePopulateSelect('op-fleet-fam-filter', combo.units.map(u => u.familyLabel), 'Semua Rumpun');
  hePopulateSelect('op-fleet-cat-filter', combo.units.map(u => u.category), 'Semua Kategori');
  hePopulateSelect('op-fleet-mfg-filter', combo.units.map(u => u.manufacturer), 'Semua Manufaktur');
  filterFleetDirectory();
}
window.renderHeUnitListDashboard = renderHeUnitListDashboard;

// =========================================================================
// ENGINE NILAI PRE-TEST & POST-TEST HE (heRecord)
// Dipakai bersama oleh HE Operation (Peserta/Unit/Dept/Crew/Company/Pelatih),
// Aktivitas Instruktur HE, dan Laporan Mingguan & Bulanan
// =========================================================================
function parseHeTestScore(raw) {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'number') return Number.isFinite(raw) && raw >= 0 && raw <= 100 ? raw : null;
  const s = String(raw).replace(/\u00a0/g, ' ').trim();
  if (!s || /^(-|—|–|n\/a|na|none|null|tba|tbd|#(n\/a|ref!|value!|div\/0!|name\?|num!|null!|error!))$/i.test(s)) return null;
  const clean = s.replace('%', '').replace(',', '.').trim();
  if (!/^\d+(?:\.\d+)?$/.test(clean)) return null;
  const n = parseFloat(clean);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
}

function heResolvePerson(row) {
  const r = row || {};
  let id = heCleanText(r.employeeId != null ? r.employeeId : r.empId);
  let name = heCleanText(r.employeeName != null ? r.employeeName : r.empName);
  // Deteksi baris tertukar antara kolom ID & NAME (mis. pada sheet asal Training Record HE)
  const idLooksLikeName = id && !/\d/.test(id) && /^[A-Za-zÀ-ÿ.'\-\s]{3,}$/.test(id) && /\s/.test(id);
  const nameLooksLikeId = name && !/\s/.test(name) && /\d/.test(name) && /^[A-Za-z0-9._-]{3,}$/.test(name);
  if (idLooksLikeName && nameLooksLikeId) {
    const tmp = id; id = name; name = tmp;
  }
  const key = id ? ('id:' + id.toUpperCase()) : (name ? ('nm:' + name.toLowerCase().replace(/\s+/g, ' ')) : '');
  return { id, name: name || id || '—', key };
}

function heExtractPrePost(row) {
  const r = row || {};
  const pre = parseHeTestScore(
    r.preTestScore != null ? r.preTestScore
      : (r['Nilai Pre-Test'] != null ? r['Nilai Pre-Test']
        : (r.preTest != null ? r.preTest : r.nilaiPreTest))
  );
  const post = parseHeTestScore(
    r.postTestScore != null ? r.postTestScore
      : (r['Nilai Post-Test'] != null ? r['Nilai Post-Test']
        : (r.postTest != null ? r.postTest : r.nilaiPostTest))
  );
  const delta = (pre != null && post != null) ? (post - pre) : null;
  return { pre, post, delta, hasAny: pre != null || post != null, hasBoth: pre != null && post != null };
}

function heScoreToneClass(score) {
  if (score == null || !Number.isFinite(score)) return 'text-on-surface-variant';
  if (score >= 80) return 'text-[#15803D] font-semibold';
  if (score >= 65) return 'text-[#B45309] font-semibold';
  return 'text-[#C83232] font-semibold';
}

function heFormatScoreVal(score) {
  if (score == null || !Number.isFinite(score)) return '—';
  return Number.isInteger(score) ? String(score) : Number(score).toFixed(1);
}

function heDeltaBadgeHtml(delta) {
  if (delta == null || !Number.isFinite(delta)) return '<span class="text-on-surface-variant">—</span>';
  const sign = delta > 0 ? '+' : '';
  const txt = sign + (Number.isInteger(delta) ? String(delta) : delta.toFixed(1));
  if (delta > 0) return `<span class="inline-block px-1.5 py-0.5 rounded bg-[#EBF7EE] text-[#15803D] font-mono text-[11px] font-semibold">${escHtml(txt)}</span>`;
  if (delta < 0) return `<span class="inline-block px-1.5 py-0.5 rounded bg-[#FCEAEA] text-[#C83232] font-mono text-[11px] font-semibold">${escHtml(txt)}</span>`;
  return `<span class="inline-block px-1.5 py-0.5 rounded bg-surface-container text-on-surface-variant font-mono text-[11px]">0</span>`;
}

function buildHePrePostAnalytics(rows) {
  const list = Array.isArray(rows) ? rows : [];
  let preSum = 0, preCnt = 0, postSum = 0, postCnt = 0, deltaSum = 0, deltaCnt = 0;
  let minPre = null, maxPre = null, minPost = null, maxPost = null;
  let scoredRows = 0, pass80Count = 0;
  let hasCrewCol = false;
  const uniquePeople = new Set();

  list.forEach(r => {
    if (r && (crewLetter(r.crew) || heCleanText(r.crew))) hasCrewCol = true;
  });

  const makeAcc = (key, label, subLabel) => ({
    key,
    label,
    subLabel: subLabel || '',
    empId: '',
    position: '',
    department: '',
    company: '',
    unitsSet: new Set(),
    trainersSet: new Set(),
    totalRows: 0,
    scoredRows: 0,
    preSum: 0,
    preCount: 0,
    postSum: 0,
    postCount: 0,
    deltaSum: 0,
    deltaCount: 0,
    minPost: null,
    maxPost: null,
    pass80Count: 0
  });

  const unitMap = new Map();
  const deptMap = new Map();
  const crewMap = new Map();
  const companyMap = new Map();
  const trainerMap = new Map();
  const operatorMap = new Map();

  const pushBucket = (map, key, label, subLabel, sc, extra) => {
    let b = map.get(key);
    if (!b) {
      b = makeAcc(key, label, subLabel);
      map.set(key, b);
    }
    b.totalRows++;
    if (extra) {
      if (extra.empId && !b.empId) b.empId = extra.empId;
      if (extra.position && !b.position) b.position = extra.position;
      if (extra.department && !b.department) b.department = extra.department;
      if (extra.company && !b.company) b.company = extra.company;
      if (extra.unit) b.unitsSet.add(extra.unit);
      if (extra.trainer) b.trainersSet.add(extra.trainer);
    }
    if (!sc.hasAny) return;
    b.scoredRows++;
    if (sc.pre != null) { b.preSum += sc.pre; b.preCount++; }
    if (sc.post != null) {
      b.postSum += sc.post; b.postCount++;
      if (b.minPost == null || sc.post < b.minPost) b.minPost = sc.post;
      if (b.maxPost == null || sc.post > b.maxPost) b.maxPost = sc.post;
      if (sc.post >= 80) b.pass80Count++;
    }
    if (sc.delta != null) { b.deltaSum += sc.delta; b.deltaCount++; }
  };

  list.forEach(r => {
    if (!r || typeof r !== 'object') return;
    const sc = heExtractPrePost(r);
    const person = heResolvePerson(r);
    const unit = heCleanText(r.unitName || r.unit || r.unitModel) || 'Unit Lainnya';
    const dept = heCleanText(r.departmentGroup || r.areaLabel || r.department || r.section) || 'Departemen Lainnya';
    const cl = crewLetter(r.crew);
    const crewRaw = cl ? ('Crew ' + cl) : heCleanText(r.crew);
    const pos = heCleanText(r.position);
    const crewLabel = hasCrewCol
      ? (crewRaw || pos || 'Tanpa Crew')
      : (pos || 'Posisi Lainnya');
    const company = heCleanText(r.company) || 'Tanpa Company';
    const trainer = heCleanText(r.trainerName || r.trainer || r.instructorName) || 'Belum ada nama pelatih';

    if (sc.hasAny) {
      scoredRows++;
      if (person.key) uniquePeople.add(person.key);
      if (sc.pre != null) {
        preSum += sc.pre; preCnt++;
        if (minPre == null || sc.pre < minPre) minPre = sc.pre;
        if (maxPre == null || sc.pre > maxPre) maxPre = sc.pre;
      }
      if (sc.post != null) {
        postSum += sc.post; postCnt++;
        if (minPost == null || sc.post < minPost) minPost = sc.post;
        if (maxPost == null || sc.post > maxPost) maxPost = sc.post;
        if (sc.post >= 80) pass80Count++;
      }
      if (sc.delta != null) { deltaSum += sc.delta; deltaCnt++; }
    }

    const extra = {
      empId: person.id,
      position: pos,
      department: dept !== 'Departemen Lainnya' ? dept : '',
      company: company !== 'Tanpa Company' ? company : '',
      unit: unit !== 'Unit Lainnya' ? unit : '',
      trainer: trainer !== 'Belum ada nama pelatih' ? trainer : ''
    };
    pushBucket(unitMap, unit.toLowerCase(), unit, '', sc, extra);
    pushBucket(deptMap, dept.toLowerCase(), dept, '', sc, extra);
    pushBucket(crewMap, crewLabel.toLowerCase(), crewLabel, '', sc, extra);
    pushBucket(companyMap, company.toLowerCase(), company, '', sc, extra);
    pushBucket(trainerMap, trainer.toLowerCase(), trainer, '', sc, extra);
    if (person.key) {
      pushBucket(operatorMap, person.key, person.name, person.id, sc, extra);
    }
  });

  const finalize = map => Array.from(map.values())
    .filter(b => b.scoredRows > 0)
    .map(b => {
      const avgPre = b.preCount > 0 ? b.preSum / b.preCount : null;
      const avgPost = b.postCount > 0 ? b.postSum / b.postCount : null;
      const avgDelta = b.deltaCount > 0 ? b.deltaSum / b.deltaCount : (avgPre != null && avgPost != null ? avgPost - avgPre : null);
      const unitsArr = Array.from(b.unitsSet);
      const trainersArr = Array.from(b.trainersSet);
      return {
        key: b.key,
        label: b.label,
        subLabel: b.subLabel,
        empId: b.empId,
        position: b.position,
        department: b.department,
        company: b.company,
        unitsText: unitsArr.slice(0, 3).join(', ') + (unitsArr.length > 3 ? ` (+${unitsArr.length - 3})` : ''),
        trainersText: trainersArr.slice(0, 2).join(', ') + (trainersArr.length > 2 ? ` (+${trainersArr.length - 2})` : ''),
        totalRows: b.totalRows,
        scoredRows: b.scoredRows,
        preCount: b.preCount,
        postCount: b.postCount,
        pairedCount: b.deltaCount,
        avgPre,
        avgPost,
        avgDelta,
        minPost: b.minPost,
        maxPost: b.maxPost,
        pass80Count: b.pass80Count,
        pass80Pct: b.postCount > 0 ? (b.pass80Count / b.postCount) * 100 : null
      };
    })
    .sort((a, b) => (b.avgPost ?? -1) - (a.avgPost ?? -1) || b.scoredRows - a.scoredRows || a.label.localeCompare(b.label, 'id'));

  const avgPre = preCnt > 0 ? preSum / preCnt : null;
  const avgPost = postCnt > 0 ? postSum / postCnt : null;
  const avgDelta = deltaCnt > 0 ? deltaSum / deltaCnt : (avgPre != null && avgPost != null ? avgPost - avgPre : null);

  return {
    hasData: scoredRows > 0,
    totalRows: list.length,
    scoredRows,
    preCount: preCnt,
    postCount: postCnt,
    pairedCount: deltaCnt,
    avgPre,
    avgPost,
    avgDelta,
    minPre,
    maxPre,
    minPost,
    maxPost,
    pass80Count,
    pass80Pct: postCnt > 0 ? (pass80Count / postCnt) * 100 : null,
    uniqueScoredPeople: uniquePeople.size,
    hasCrewCol,
    crewDimLabel: hasCrewCol ? 'Shift Crew' : 'Crew / Posisi',
    byUnit: finalize(unitMap),
    byDepartment: finalize(deptMap),
    byCrew: finalize(crewMap),
    byCompany: finalize(companyMap),
    byTrainer: finalize(trainerMap),
    byOperator: finalize(operatorMap)
  };
}

function svgHePrePostBars(items, opts) {
  const list = Array.isArray(items) ? items.slice(0, (opts && opts.maxRows) || 12) : [];
  if (!list.length) {
    return '<div class="py-7 text-center text-xs text-on-surface-variant">Belum ada data nilai Pre-Test / Post-Test pada cakupan ini.</div>';
  }
  const W = (opts && opts.width) || 760;
  const labelW = (opts && opts.labelW) || 190;
  const valW = (opts && opts.valW) || 170;
  const barW = Math.max(120, W - labelW - valW - 14);
  const rowH = (opts && opts.rowH) || 34;
  const padT = (opts && opts.padT != null) ? opts.padT : 16;
  const padB = (opts && opts.padB != null) ? opts.padB : 22;
  const preH = rowH <= 28 ? 7 : 8;
  const postH = rowH <= 28 ? 9.5 : 11;
  const preOff = Math.max(2.5, (rowH - preH - postH - 3) / 2);
  const postOff = preOff + preH + 3;
  const H = padT + list.length * rowH + padB;
  const fontFam = 'IBM Plex Sans, system-ui, sans-serif';
  const xAt = v => labelW + (Math.max(0, Math.min(100, Number(v || 0))) / 100) * barW;

  const grid = [0, 25, 50, 75, 80, 100].map(v => {
    const x = xAt(v).toFixed(1);
    const isPassLine = v === 80;
    return `<line x1="${x}" y1="${padT - 4}" x2="${x}" y2="${H - padB}" stroke="${isPassLine ? '#15803D' : '#E6E2DA'}" stroke-width="${isPassLine ? 1.1 : 1}" ${isPassLine ? 'stroke-dasharray="3,2"' : ''}/>`
      + (v !== 75 ? `<text x="${x}" y="${H - 6}" text-anchor="middle" font-family="${fontFam}" font-size="9.5" fill="${isPassLine ? '#15803D' : '#6B7280'}" font-weight="${isPassLine ? '600' : '400'}">${v}</text>` : '');
  }).join('');

  const rowsSvg = list.map((item, idx) => {
    const y0 = padT + idx * rowH;
    const preY = y0 + preOff;
    const postY = y0 + postOff;
    const shortLbl = item.label.length > 26 ? item.label.slice(0, 24).trimEnd() + '…' : item.label;
    const preW = item.avgPre != null ? Math.max(2, (item.avgPre / 100) * barW) : 0;
    const postW = item.avgPost != null ? Math.max(2, (item.avgPost / 100) * barW) : 0;
    const postClr = item.avgPost == null ? '#CBD5E1' : (item.avgPost >= 80 ? '#15803D' : (item.avgPost >= 65 ? '#B8862D' : '#C83232'));
    const preTxt = item.avgPre != null ? item.avgPre.toFixed(1) : '—';
    const postTxt = item.avgPost != null ? item.avgPost.toFixed(1) : '—';
    const tip = `${item.label} • Pre-Test: ${preTxt} • Post-Test: ${postTxt} (${item.scoredRows} data nilai)`;

    return `<g>
      <title>${escHtml(tip)}</title>
      <text x="${labelW - 8}" y="${(y0 + rowH / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${fontFam}" font-size="11" font-weight="500" fill="#2B190B">${escHtml(shortLbl)}</text>
      <rect x="${labelW}" y="${preY.toFixed(1)}" width="${barW}" height="${preH}" rx="2" fill="#F3EFE8"/>
      ${preW > 0 ? `<rect x="${labelW}" y="${preY.toFixed(1)}" width="${preW.toFixed(1)}" height="${preH}" rx="2" fill="#B8862D" opacity="0.72"/>` : ''}
      <rect x="${labelW}" y="${postY.toFixed(1)}" width="${barW}" height="${postH}" rx="2.5" fill="#F3EFE8"/>
      ${postW > 0 ? `<rect x="${labelW}" y="${postY.toFixed(1)}" width="${postW.toFixed(1)}" height="${postH}" rx="2.5" fill="${postClr}"/>` : ''}
      <text x="${(labelW + barW + 8).toFixed(1)}" y="${(preY + preH / 2 + 1).toFixed(1)}" dominant-baseline="central" font-family="${fontFam}" font-size="10" fill="#6B7280">Pre <tspan font-weight="600" fill="#8A6421">${escHtml(preTxt)}</tspan></text>
      <text x="${(labelW + barW + 8).toFixed(1)}" y="${(postY + postH / 2 + 1).toFixed(1)}" dominant-baseline="central" font-family="${fontFam}" font-size="10.5" fill="#2B190B">Post <tspan font-weight="700" fill="${postClr}">${escHtml(postTxt)}</tspan></text>
    </g>`;
  }).join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="Grafik Perbandingan Nilai Pre-Test dan Post-Test HE" xmlns="http://www.w3.org/2000/svg">${grid}${rowsSvg}</svg>`;
}

window.parseHeTestScore = parseHeTestScore;
window.heResolvePerson = heResolvePerson;
window.heExtractPrePost = heExtractPrePost;
window.heScoreToneClass = heScoreToneClass;
window.heFormatScoreVal = heFormatScoreVal;
window.heDeltaBadgeHtml = heDeltaBadgeHtml;
window.buildHePrePostAnalytics = buildHePrePostAnalytics;
window.svgHePrePostBars = svgHePrePostBars;

// State & Renderer untuk Kartu Analisis Nilai Pre-Test & Post-Test di Halaman HE Operation
const heScoreUiState = { scope: 'auto', dim: 'unit', search: '' };

function heGetScoreScopeRows(scope) {
  const assessHas = (heAssessAllData || []).some(r => heExtractPrePost(r).hasAny);
  if (scope === 'assessment') return { rows: heAssessAllData || [], resolvedScope: 'assessment', label: 'Khusus Assessment HE' };
  if (scope === 'training') return { rows: heTrainAllData || [], resolvedScope: 'training', label: 'Khusus Training HE' };
  if (scope === 'refresh') return { rows: operatorTableData || [], resolvedScope: 'refresh', label: 'Khusus Refresh Operator' };
  if (scope === 'all') return { rows: heRecordFilteredRows || [], resolvedScope: 'all', label: 'Semua Rekaman HE (heRecord)' };
  // Mode auto: prioritaskan Assessment HE jika sudah ada nilai; jika belum, tampilkan semua heRecord bernilai agar langsung informatif
  if (assessHas) return { rows: heAssessAllData || [], resolvedScope: 'assessment', label: 'Assessment HE (Auto)' };
  return { rows: heRecordFilteredRows || [], resolvedScope: 'all', label: 'Semua heRecord Bernilai (Auto)' };
}

function renderHeScoreAnalyticsCard() {
  const card = document.getElementById('he-assess-score-card');
  if (!card) return;
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

  const scopeSel = document.getElementById('he-assess-score-scope');
  if (scopeSel && scopeSel.value !== heScoreUiState.scope) scopeSel.value = heScoreUiState.scope;

  const assessCnt = (heAssessAllData || []).filter(r => heExtractPrePost(r).hasAny).length;
  const trainCnt = (heTrainAllData || []).filter(r => heExtractPrePost(r).hasAny).length;
  const refreshCnt = (operatorTableData || []).filter(r => heExtractPrePost(r).hasAny).length;
  const scoped = heGetScoreScopeRows(heScoreUiState.scope);
  const analytics = buildHePrePostAnalytics(scoped.rows);

  const scopeNote = heScoreUiState.scope === 'auto' && assessCnt === 0 && (trainCnt + refreshCnt) > 0
    ? `Assessment HE belum memiliki nilai (${assessCnt} data); otomatis menampilkan seluruh baris bernilai di heRecord (Training HE: ${trainCnt.toLocaleString('id-ID')}${refreshCnt ? ', Refresh: ' + refreshCnt.toLocaleString('id-ID') : ''}).`
    : `Cakupan aktif: ${scoped.label} • Assessment: ${assessCnt.toLocaleString('id-ID')} • Training HE: ${trainCnt.toLocaleString('id-ID')} • Refresh: ${refreshCnt.toLocaleString('id-ID')} rekaman bernilai.`;
  setTxt('he-assess-score-scope-note', scopeNote);

  setTxt('heScoreKpiPre', analytics.avgPre != null ? analytics.avgPre.toFixed(1) : '—');
  setTxt('heScoreKpiPreSub', analytics.preCount ? `${analytics.preCount.toLocaleString('id-ID')} nilai • Min ${heFormatScoreVal(analytics.minPre)} / Max ${heFormatScoreVal(analytics.maxPre)}` : 'Belum ada data Nilai Pre-Test');
  setTxt('heScoreKpiPost', analytics.avgPost != null ? analytics.avgPost.toFixed(1) : '—');
  setTxt('heScoreKpiPostSub', analytics.postCount ? `${analytics.postCount.toLocaleString('id-ID')} nilai • ${analytics.pass80Count.toLocaleString('id-ID')} (≥80)` : 'Belum ada data Nilai Post-Test');
  setTxt('heScoreKpiCoverage', analytics.scoredRows.toLocaleString('id-ID'));
  setTxt('heScoreKpiCoverageSub', `${analytics.uniqueScoredPeople.toLocaleString('id-ID')} peserta unik dari ${analytics.totalRows.toLocaleString('id-ID')} baris`);

  // Update label tab Crew dinamis (Shift Crew vs Crew / Posisi) & highlight tab aktif
  const crewBtn = document.querySelector('[data-he-score-dim="crew"]');
  if (crewBtn) crewBtn.textContent = analytics.hasCrewCol ? 'Per Crew' : 'Per Crew / Posisi';

  document.querySelectorAll('[data-he-score-dim]').forEach(btn => {
    const active = btn.getAttribute('data-he-score-dim') === heScoreUiState.dim;
    btn.setAttribute('aria-pressed', String(active));
    btn.className = 'px-2.5 py-1.5 rounded-md font-label-sm text-label-sm cursor-pointer transition-colors ' + (active
      ? 'font-semibold bg-primary text-on-primary shadow-xs'
      : 'font-medium bg-surface-container-low text-on-surface-variant hover:bg-surface-container');
  });

  const dimMeta = {
    unit:       { title: 'Unit Alat Berat', list: analytics.byUnit },
    department: { title: 'Departemen', list: analytics.byDepartment },
    crew:       { title: analytics.crewDimLabel, list: analytics.byCrew },
    company:    { title: 'Company / Mitra', list: analytics.byCompany },
    trainer:    { title: 'Pelatih / Instruktur / Assessor', list: analytics.byTrainer },
    operator:   { title: 'Operator / Peserta', list: analytics.byOperator }
  }[heScoreUiState.dim] || { title: 'Unit Alat Berat', list: analytics.byUnit };

  const q = (heScoreUiState.search || '').toLowerCase().trim();
  const rows = q
    ? dimMeta.list.filter(item => `${item.label} ${item.empId || ''} ${item.position || ''} ${item.department || ''} ${item.company || ''} ${item.unitsText || ''} ${item.trainersText || ''}`.toLowerCase().includes(q))
    : dimMeta.list;

  setTxt('he-assess-score-chart-sub', `Rata-rata Nilai Pre-Test vs Post-Test berdasarkan ${dimMeta.title} (${rows.length.toLocaleString('id-ID')} grup bernilai)`);
  const chartEl = document.getElementById('he-assess-score-chart');
  if (chartEl) {
    chartEl.innerHTML = svgHePrePostBars(rows, { width: 820, labelW: 196, valW: 130, maxRows: 14 });
  }

  setTxt('he-assess-score-table-count', `${rows.length.toLocaleString('id-ID')} ${dimMeta.title}`);
  const theadEl = document.getElementById('he-assess-score-thead');
  const tbodyEl = document.getElementById('he-assess-score-tbody');
  const tfootEl = document.getElementById('he-assess-score-tfoot');
  const isOp = heScoreUiState.dim === 'operator';
  if (theadEl) {
    theadEl.innerHTML = isOp
      ? `<tr>
          <th class="py-2 px-3">No</th>
          <th class="py-2 px-3">Nama Operator / Peserta</th>
          <th class="py-2 px-3">ID</th>
          <th class="py-2 px-3">Crew / Posisi</th>
          <th class="py-2 px-3">Departemen</th>
          <th class="py-2 px-3">Unit</th>
          <th class="py-2 px-3">Pelatih</th>
          <th class="py-2 px-3 text-right">Uji</th>
          <th class="py-2 px-3 text-right">Avg Pre</th>
          <th class="py-2 px-3 text-right">Avg Post</th>
        </tr>`
      : `<tr>
          <th class="py-2 px-3">No</th>
          <th class="py-2 px-3">${escHtml(dimMeta.title)}</th>
          <th class="py-2 px-3 text-right">Data Nilai</th>
          <th class="py-2 px-3 text-right">Total Baris</th>
          <th class="py-2 px-3 text-right">Avg Pre-Test</th>
          <th class="py-2 px-3 text-right">Avg Post-Test</th>
          <th class="py-2 px-3 text-right">Min–Max Post</th>
          <th class="py-2 px-3 text-right">≥ 80</th>
        </tr>`;
  }
  if (tbodyEl) {
    if (!rows.length) {
      tbodyEl.innerHTML = `<tr><td colspan="${isOp ? 10 : 8}" class="py-6 text-center text-on-surface-variant">Belum ada data Nilai Pre-Test / Post-Test untuk ${escHtml(dimMeta.title)}${q ? ' yang cocok dengan pencarian' : ''}.</td></tr>`;
    } else if (isOp) {
      tbodyEl.innerHTML = rows.map((r, i) => `<tr class="hover:bg-surface-container-low transition-colors">
        <td class="py-2 px-3 font-mono text-on-surface-variant">${i + 1}</td>
        <td class="py-2 px-3 font-medium text-on-surface">${escHtml(r.label)}</td>
        <td class="py-2 px-3 font-mono text-on-surface-variant">${escHtml(r.empId || '—')}</td>
        <td class="py-2 px-3 text-on-surface-variant">${escHtml(r.position || '—')}</td>
        <td class="py-2 px-3 text-on-surface-variant">${escHtml(r.department || '—')}</td>
        <td class="py-2 px-3 font-semibold text-secondary">${escHtml(r.unitsText || '—')}</td>
        <td class="py-2 px-3 text-on-surface-variant">${escHtml(r.trainersText || '—')}</td>
        <td class="py-2 px-3 font-mono text-right tabular-nums">${r.scoredRows.toLocaleString('id-ID')}</td>
        <td class="py-2 px-3 font-mono text-right tabular-nums ${heScoreToneClass(r.avgPre)}">${r.avgPre != null ? r.avgPre.toFixed(1) : '—'}</td>
        <td class="py-2 px-3 font-mono text-right tabular-nums ${heScoreToneClass(r.avgPost)}">${r.avgPost != null ? r.avgPost.toFixed(1) : '—'}</td>
      </tr>`).join('');
    } else {
      tbodyEl.innerHTML = rows.map((r, i) => `<tr class="hover:bg-surface-container-low transition-colors">
        <td class="py-2 px-3 font-mono text-on-surface-variant">${i + 1}</td>
        <td class="py-2 px-3 font-medium text-on-surface">${escHtml(r.label)}</td>
        <td class="py-2 px-3 font-mono text-right tabular-nums font-semibold text-on-surface">${r.scoredRows.toLocaleString('id-ID')}</td>
        <td class="py-2 px-3 font-mono text-right tabular-nums text-on-surface-variant">${r.totalRows.toLocaleString('id-ID')}</td>
        <td class="py-2 px-3 font-mono text-right tabular-nums ${heScoreToneClass(r.avgPre)}">${r.avgPre != null ? r.avgPre.toFixed(1) : '—'}</td>
        <td class="py-2 px-3 font-mono text-right tabular-nums ${heScoreToneClass(r.avgPost)}">${r.avgPost != null ? r.avgPost.toFixed(1) : '—'}</td>
        <td class="py-2 px-3 font-mono text-right tabular-nums text-on-surface-variant">${r.minPost != null && r.maxPost != null ? `${heFormatScoreVal(r.minPost)}–${heFormatScoreVal(r.maxPost)}` : '—'}</td>
        <td class="py-2 px-3 font-mono text-right tabular-nums text-on-surface">${r.postCount > 0 ? `${r.pass80Count}/${r.postCount}` : '—'}</td>
      </tr>`).join('');
    }
  }
  if (tfootEl) {
    if (!rows.length) {
      tfootEl.innerHTML = '';
    } else {
      let fPreS = 0, fPreC = 0, fPostS = 0, fPostC = 0, fSc = 0, fTot = 0, fPass = 0;
      rows.forEach(r => {
        fSc += r.scoredRows; fTot += r.totalRows; fPass += r.pass80Count;
        if (r.avgPre != null && r.preCount) { fPreS += r.avgPre * r.preCount; fPreC += r.preCount; }
        if (r.avgPost != null && r.postCount) { fPostS += r.avgPost * r.postCount; fPostC += r.postCount; }
      });
      const totPre = fPreC ? fPreS / fPreC : null;
      const totPost = fPostC ? fPostS / fPostC : null;
      tfootEl.innerHTML = isOp
        ? `<tr class="bg-surface-container-high font-semibold text-on-surface">
            <td class="py-2 px-3" colspan="7">Total / Rata-rata Tertimbang (${rows.length.toLocaleString('id-ID')} Peserta)</td>
            <td class="py-2 px-3 font-mono text-right tabular-nums">${fSc.toLocaleString('id-ID')}</td>
            <td class="py-2 px-3 font-mono text-right tabular-nums ${heScoreToneClass(totPre)}">${totPre != null ? totPre.toFixed(1) : '—'}</td>
            <td class="py-2 px-3 font-mono text-right tabular-nums ${heScoreToneClass(totPost)}">${totPost != null ? totPost.toFixed(1) : '—'}</td>
          </tr>`
        : `<tr class="bg-surface-container-high font-semibold text-on-surface">
            <td class="py-2 px-3" colspan="2">Total / Rata-rata Tertimbang (${rows.length.toLocaleString('id-ID')} ${escHtml(dimMeta.title)})</td>
            <td class="py-2 px-3 font-mono text-right tabular-nums">${fSc.toLocaleString('id-ID')}</td>
            <td class="py-2 px-3 font-mono text-right tabular-nums">${fTot.toLocaleString('id-ID')}</td>
            <td class="py-2 px-3 font-mono text-right tabular-nums ${heScoreToneClass(totPre)}">${totPre != null ? totPre.toFixed(1) : '—'}</td>
            <td class="py-2 px-3 font-mono text-right tabular-nums ${heScoreToneClass(totPost)}">${totPost != null ? totPost.toFixed(1) : '—'}</td>
            <td class="py-2 px-3 font-mono text-right tabular-nums text-on-surface-variant">${analytics.minPost != null && analytics.maxPost != null ? `${heFormatScoreVal(analytics.minPost)}–${heFormatScoreVal(analytics.maxPost)}` : '—'}</td>
            <td class="py-2 px-3 font-mono text-right tabular-nums">${fPostC > 0 ? `${fPass}/${fPostC}` : '—'}</td>
          </tr>`;
    }
  }
}

window.setHeScoreScope = scope => {
  if (!['auto', 'assessment', 'training', 'refresh', 'all'].includes(scope)) return;
  heScoreUiState.scope = scope;
  renderHeScoreAnalyticsCard();
};
window.setHeScoreDim = dim => {
  if (!['unit', 'department', 'crew', 'company', 'trainer', 'operator'].includes(dim)) return;
  heScoreUiState.dim = dim;
  renderHeScoreAnalyticsCard();
};
window.setHeScoreSearch = val => {
  heScoreUiState.search = String(val || '');
  renderHeScoreAnalyticsCard();
};
window.renderHeScoreAnalyticsCard = renderHeScoreAnalyticsCard;



// =========================================================================
// MANPOWER DEMOGRAPHICS (INTERNAL, MITRA, KONSOLIDASI) HYDRATION & TABS
// =========================================================================

window.allManpowerList = [];
window.internalManpowerList = [];
window.mitraManpowerList = [];
window.manpowerSourceOverlapCount = 0;
window.manpowerSourceNameOverlapCount = 0;
window.manpowerSourceQuality = { internal: {}, mitra: {} };
window.activeManpowerSubTab = 'internal';
window.manpowerRosterCurrentPage = 1;
window.manpowerRosterPageSize = 15;
window.manpowerRosterSearchQuery = '';
window.manpowerRosterDeptFilter = '';

// Daftar tunggal ID generik/placeholder (sinkron dengan GENERIC_IDS_ di google-apps-script.js)
const GENERIC_MANPOWER_IDS = ['-', '0', 'N/A', 'NA', 'N/P', 'NP', 'NONE', 'NULL', 'TBA', 'TBD'];
const GENERIC_MANPOWER_ID_SET = new Set(GENERIC_MANPOWER_IDS);

function isGenericManpowerId(rawId) {
  const id = String(rawId == null ? '' : rawId).trim().toUpperCase();
  return !id || GENERIC_MANPOWER_ID_SET.has(id);
}

function normalizeManpowerEntityValue(raw, fallback) {
  const s = String(raw == null ? '' : raw).replace(/[\u00A0\u200B\uFEFF]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return fallback || '';
  const low = s.toLowerCase();
  if (low === 'labour supply' || low === 'labor supply') return 'Labour Supply';
  if (low === 'contractor' || low === 'kontraktor') return 'Contractor';
  if (low === 'pani') return 'PANI';
  if (low === 'organik mdka' || low === 'organik') return 'Organik MDKA';
  return s;
}

function normalizeManpowerIdentityValue(value) {
  return String(value == null ? '' : value).trim().toLowerCase().replace(/\s+/g, ' ');
}

function getManpowerSourceIdentity(row) {
  const id = String(row.employeeId || row.id || '').trim().toUpperCase();
  const name = normalizeManpowerIdentityValue(row.employeeName || row.name);
  if (id && !GENERIC_MANPOWER_ID_SET.has(id)) {
    // ID valid digabung hanya bila nama sama (menghindari penggabungan orang berbeda dengan ID bersama).
    const key = name ? `id-name:${id}|${name}` : `id:${id}`;
    return { key, type: 'id', id, name };
  }

  const company = normalizeManpowerIdentityValue(row.company);
  const placeholders = ['', '-', '0', 'n/a', 'na', 'n/p', 'np', 'tba', 'tbd', 'none', 'null'];
  if (placeholders.includes(name) || placeholders.includes(company)) return null;
  return { key: `name-company:${name}|${company}`, type: 'name-company', id: '', name };
}

function normalizeManpowerSourceRows(rows, entity, source) {
  const grouped = new Map();
  const idNamesMap = new Map();
  const valueKey = normalizeManpowerIdentityValue;
  let unverifiedStatusCount = 0;
  let missingIdCount = 0;
  let unresolvedIdentityCount = 0;
  let duplicateIdRowCount = 0;
  const duplicateIdGroups = new Set();
  let companyConflictCount = 0;

  (rows || []).forEach(m => {
    const status = String(m.status || '').trim().toLowerCase();
    if (isInactiveStatus(status)) return;
    if (status !== 'active' && status !== 'aktif') {
      unverifiedStatusCount++;
      return;
    }

    const resolvedEntity = normalizeManpowerEntityValue(m.entity, entity);
    const record = { ...m, entity: resolvedEntity, manpowerSource: source };
    const id = String(record.employeeId || record.id || '').trim().toUpperCase();
    const isGeneric = isGenericManpowerId(id);
    const identity = getManpowerSourceIdentity(record);

    if (isGeneric) {
      missingIdCount++;
      if (!identity) {
        unresolvedIdentityCount++;
        return;
      }
      record.manpowerIdentityType = 'name-company';
      if (!grouped.has(identity.key)) grouped.set(identity.key, { record, departments: new Set(), positions: new Set(), companies: new Set() });
    } else {
      if (!idNamesMap.has(id)) idNamesMap.set(id, new Set());
      idNamesMap.get(id).add(identity.name || '(tanpa nama)');
      if (!grouped.has(identity.key)) grouped.set(identity.key, { record, departments: new Set(), positions: new Set(), companies: new Set() });
      else {
        duplicateIdRowCount++;
        duplicateIdGroups.add(identity.key);
      }
    }

    const group = grouped.get(identity.key);
    const department = String(m.department || '').trim();
    const position = String(m.position || '').trim();
    const company = String(m.company || '').trim();
    if (department) group.departments.add(valueKey(department));
    if (position) group.positions.add(valueKey(position));
    if (company) group.companies.add(valueKey(company));
    if (record !== group.record) {
      Object.keys(record).forEach(key => {
        if ((group.record[key] == null || group.record[key] === '') && record[key] != null && record[key] !== '') {
          group.record[key] = record[key];
        }
      });
    }
  });

  const collisionIds = new Set();
  idNamesMap.forEach((names, id) => {
    if (names.size > 1) collisionIds.add(id);
  });

  let departmentConflictCount = 0;
  let positionConflictCount = 0;
  let idCollisionRowCount = 0;
  const uniqueRows = Array.from(grouped.values()).map(group => {
    const recId = String(group.record.employeeId || group.record.id || '').trim().toUpperCase();
    if (recId && collisionIds.has(recId)) {
      group.record.idCollision = true;
      idCollisionRowCount++;
    }
    if (group.departments.size > 1) {
      group.record.department = 'Perlu Verifikasi';
      group.record.departmentConflict = true;
      departmentConflictCount++;
    }
    if (group.positions.size > 1) {
      group.record.position = 'Perlu Verifikasi';
      group.record.positionConflict = true;
      positionConflictCount++;
    }
    if (group.companies.size > 1) {
      group.record.company = 'Perlu Verifikasi';
      group.record.companyConflict = true;
      companyConflictCount++;
    }
    return group.record;
  });
  const sourceCompanyMismatchCount = source === 'internal'
    ? uniqueRows.filter(row => /sangati|elabram|labour|supply|mitra/i.test(String(row.company || ''))).length
    : 0;

  return {
    rows: uniqueRows,
    departmentConflictCount,
    positionConflictCount,
    companyConflictCount,
    unverifiedStatusCount,
    missingIdCount,
    inferredIdentityCount: uniqueRows.filter(row => row.manpowerIdentityType === 'name-company').length,
    unresolvedIdentityCount,
    duplicateIdRowCount,
    duplicateIdGroupCount: duplicateIdGroups.size,
    idCollisionGroupCount: collisionIds.size,
    idCollisionRowCount,
    sourceCompanyMismatchCount
  };
}

function consolidateManpowerSources(internalRows, mitraRows) {
  const byIdentity = new Map();
  const withoutIdentity = [];
  let overlapCount = 0;
  let nameCompanyOverlapCount = 0;

  internalRows.forEach(row => {
    const identity = getManpowerSourceIdentity(row);
    if (!identity) withoutIdentity.push({ ...row });
    else if (!byIdentity.has(identity.key)) byIdentity.set(identity.key, { ...row });
  });
  mitraRows.forEach(row => {
    const identity = getManpowerSourceIdentity(row);
    if (!identity) {
      withoutIdentity.push({ ...row });
      return;
    }
    const existing = byIdentity.get(identity.key);
    if (!existing) {
      byIdentity.set(identity.key, { ...row });
      return;
    }

    const merged = { ...existing };
    Object.keys(row).forEach(key => {
      if (row[key] != null && row[key] !== '') merged[key] = row[key];
    });
    merged.entity = normalizeManpowerEntityValue(row.entity || existing.entity, 'Labour Supply');
    merged.manpowerSource = 'mitra';
    merged.sourceOverlap = true;
    byIdentity.set(identity.key, merged);
    if (identity.type === 'id') overlapCount++;
    else nameCompanyOverlapCount++;
  });
  return {
    rows: Array.from(byIdentity.values()).concat(withoutIdentity),
    overlapCount,
    nameCompanyOverlapCount
  };
}

window.isLabourSupplyMitra = function(m) {
  if (!m) return false;
  // Prioritaskan nilai entity eksplisit (mis. kolom K: PANI / Labour Supply / Contractor).
  const ent = (m.entity || '').toString().toLowerCase().trim();
  if (ent.includes('labour') || ent.includes('labor') || ent.includes('supply') || ent.includes('mitra') || ent.includes('sangati') || ent.includes('contractor') || ent.includes('kontraktor')) return true;
  if (ent.includes('organik') || ent.includes('mdka') || ent.includes('internal') || ent === 'pani') return false;

  const source = (m.manpowerSource || '').toString().toLowerCase();
  if (source === 'mitra') return true;
  if (source === 'internal') return false;

  const comp = (m.company || '').toString().toLowerCase();
  const id = (m.employeeId || m.id || '').toString().toUpperCase();

  if (comp.includes('sangati') || comp.includes('elabram') || comp.includes('labour') || comp.includes('supply') || comp.includes('mitra')) return true;
  if (comp.includes('gorontalo') || comp.includes('puncak') || comp.includes('gsm') || comp.includes('pets') || comp.includes('merdeka') || comp.includes('pbt') || comp.includes('pani') || comp.includes('panua') || comp.includes('mms') || comp.includes('mmi') || comp.includes('mmn') || comp.includes('pin')) return false;

  if (id.startsWith('SANGATI') || id.startsWith('ELABRAM') || id.startsWith('EL-CV') || id.startsWith('LS-')) return true;
  if (id.startsWith('GSM') || id.startsWith('PETS') || id.startsWith('MDKA') || id.startsWith('PBT')) return false;

  return false;
};

function getManpowerYearFilteredList(list) {
  const arr = Array.isArray(list) ? list : [];
  if (typeof window.isManpowerHireFilterActive === 'function' && window.isManpowerHireFilterActive()) {
    return typeof window.filterManpowerByHireDate === 'function'
      ? window.filterManpowerByHireDate(arr, window.GLOBAL_HIRE_YEAR, window.GLOBAL_HIRE_MONTH)
      : arr;
  }
  const yr = window.GLOBAL_YEAR_FILTER || 'ALL';
  if (yr === 'ALL') return arr;
  if (typeof window.filterRowsByYear === 'function') {
    return window.filterRowsByYear('manpower', arr, yr);
  }
  return arr;
}

function renderManpowerDemographicsDashboard(manpower, internalManpower, mitraManpower) {
  if (Array.isArray(manpower)) window.allManpowerList = manpower;
  if (Array.isArray(internalManpower)) window.internalManpowerList = internalManpower;
  if (Array.isArray(mitraManpower)) window.mitraManpowerList = mitraManpower;

  // Fallback hanya untuk pemanggil lama yang belum mengirim daftar sumber terpisah.
  if (!Array.isArray(internalManpower) && !Array.isArray(mitraManpower)) {
    window.internalManpowerList = (window.allManpowerList || []).filter(m => !window.isLabourSupplyMitra(m));
    window.mitraManpowerList = (window.allManpowerList || []).filter(m => window.isLabourSupplyMitra(m));
  }

  // Update badge count pada tombol sub-tab (mengikuti Filter Tahun Masuk jika aktif)
  const bInt = document.getElementById('mp-tab-badge-internal');
  const bMit = document.getElementById('mp-tab-badge-mitra');
  const bAll = document.getElementById('mp-tab-badge-all');
  if (bInt) bInt.textContent = getManpowerYearFilteredList(window.internalManpowerList).length.toLocaleString('id-ID');
  if (bMit) bMit.textContent = getManpowerYearFilteredList(window.mitraManpowerList).length.toLocaleString('id-ID');
  if (bAll) bAll.textContent = getManpowerYearFilteredList(window.allManpowerList).length.toLocaleString('id-ID');

  // Render sub-tab aktif (default ke 'internal')
  switchManpowerSubTab(window.activeManpowerSubTab || 'internal');
}

function switchManpowerSubTab(subTabKey) {
  window.activeManpowerSubTab = subTabKey || 'internal';
  window.manpowerRosterCurrentPage = 1;

  const btnInt = document.getElementById('mp-subtab-btn-internal');
  const btnMit = document.getElementById('mp-subtab-btn-mitra');
  const btnAll = document.getElementById('mp-subtab-btn-all');
  const indDot = document.getElementById('mp-subtab-indicator-dot');
  const indText = document.getElementById('mp-subtab-indicator-text');

  function setBtnStyle(btn, isActive, activeBorder, activeRing) {
    if (!btn) return;
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    if (isActive) {
      btn.className = `mp-subtab-btn flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-md font-sans text-xs font-semibold transition-all cursor-pointer bg-surface-container-lowest text-on-surface shadow-xs border ${activeBorder} ring-1 ${activeRing}`;
    } else {
      btn.className = 'mp-subtab-btn flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-md font-sans text-xs font-semibold transition-all cursor-pointer text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/40 border border-transparent';
    }
  }

  setBtnStyle(btnInt, subTabKey === 'internal', 'border-primary/40', 'ring-primary/20');
  setBtnStyle(btnMit, subTabKey === 'mitra', 'border-secondary/40', 'ring-secondary/20');
  setBtnStyle(btnAll, subTabKey === 'all', 'border-outline/40', 'ring-outline/20');

  if (subTabKey === 'internal') {
    if (indDot) indDot.className = 'w-2 h-2 rounded-full bg-on-tertiary-container animate-pulse';
    if (indText) indText.textContent = 'Sumber: Sheet Manpower Internal';
  } else if (subTabKey === 'mitra') {
    if (indDot) indDot.className = 'w-2 h-2 rounded-full bg-secondary animate-pulse';
    if (indText) indText.textContent = 'Sumber: Sheet Mitra / External';
  } else {
    if (indDot) indDot.className = 'w-2 h-2 rounded-full bg-primary animate-pulse';
    if (indText) indText.textContent = 'Konsolidasi Seluruh Site';
  }

  renderManpowerSubTabData(subTabKey);
}

function getManpowerDeptMeta(rawDepartment) {
  const raw = (rawDepartment || '').toString().replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim() || 'Lainnya';
  const standard = matchDepartment(raw);
  return {
    key: standard ? `std:${standard.key.toLowerCase()}` : `raw:${normalizeManpowerIdentityValue(raw) || 'lainnya'}`,
    label: standard ? standard.shortName : raw,
    raw
  };
}

function renderManpowerSubTabData(subTabKey) {
  let rawTargetList = [];
  if (subTabKey === 'internal') {
    rawTargetList = window.internalManpowerList || [];
  } else if (subTabKey === 'mitra') {
    rawTargetList = window.mitraManpowerList || [];
  } else {
    rawTargetList = window.allManpowerList || [];
  }
  const activeMpYear = window.GLOBAL_YEAR_FILTER || 'ALL';
  const targetList = getManpowerYearFilteredList(rawTargetList);

  const totalMp = targetList.length;
  let lsCount = 0, mdkaCount = 0;
  let nonStaffCount = 0, staffCount = 0, spvCount = 0;
  const deptCounts = {};
  const levelCounts = {};
  const deptDetails = {};
  const deptLabels = {};
  const deptVariants = new Map();

  targetList.forEach(m => {
    const isLs = window.isLabourSupplyMitra ? window.isLabourSupplyMitra(m) : ((m.entity || '').toString().toLowerCase().includes('labour'));
    if (isLs) lsCount++; else mdkaCount++;

    const lc = classifyLevel(m.level);
    if (lc.bucket === 'non') nonStaffCount++; else if (lc.bucket === 'spv') spvCount++; else staffCount++;
    levelCounts[lc.std] = (levelCounts[lc.std] || 0) + 1;

    const deptMeta = getManpowerDeptMeta(m.department);
    const deptKey = deptMeta.key;
    if (!deptCounts[deptKey]) {
      deptCounts[deptKey] = 0;
      deptLabels[deptKey] = deptMeta.label;
    }
    deptCounts[deptKey]++;
    if (!deptVariants.has(deptKey)) deptVariants.set(deptKey, new Set());
    deptVariants.get(deptKey).add(deptMeta.raw);

    if (!deptDetails[deptKey]) {
      deptDetails[deptKey] = { total: 0, nonStaff: 0, staff: 0, spvPlus: 0, ls: 0, mdka: 0 };
    }
    deptDetails[deptKey].total++;
    if (isLs) deptDetails[deptKey].ls++; else deptDetails[deptKey].mdka++;
    if (lc.bucket === 'non') deptDetails[deptKey].nonStaff++;
    else if (lc.bucket === 'spv') deptDetails[deptKey].spvPlus++;
    else deptDetails[deptKey].staff++;
  });

  const lsPct = totalMp > 0 ? ((lsCount / totalMp) * 100).toFixed(1) : '0.0';
  const mdkaPct = totalMp > 0 ? ((mdkaCount / totalMp) * 100).toFixed(1) : '0.0';
  const nonStaffPct = totalMp > 0 ? ((nonStaffCount / totalMp) * 100).toFixed(1) : '0.0';
  const staffPct = totalMp > 0 ? (((staffCount + spvCount) / totalMp) * 100).toFixed(1) : '0.0';

  // Update Headings & Banner
  const elBanner = document.getElementById('mp-banner-desc');
  const deptCountNum = Object.keys(deptCounts).length;
  const departmentVariantCount = Array.from(deptVariants.values()).filter(variants => variants.size > 1).length;
  const deptConflictCount = targetList.filter(m => m.departmentConflict).length;
  const positionConflictCount = targetList.filter(m => m.positionConflict).length;
  const qualitySources = subTabKey === 'internal'
    ? [window.manpowerSourceQuality.internal]
    : (subTabKey === 'mitra' ? [window.manpowerSourceQuality.mitra] : [
      window.manpowerSourceQuality.internal,
      window.manpowerSourceQuality.mitra
    ]);
  const qualityTotal = key => qualitySources.reduce((sum, quality) => sum + (quality?.[key] || 0), 0);
  const unverifiedStatusCount = qualityTotal('unverifiedStatusCount');
  const missingIdCount = qualityTotal('missingIdCount');
  const inferredIdentityCount = qualityTotal('inferredIdentityCount');
  const unresolvedIdentityCount = qualityTotal('unresolvedIdentityCount');
  const duplicateIdRowCount = qualityTotal('duplicateIdRowCount');
  const duplicateIdGroupCount = qualityTotal('duplicateIdGroupCount');
  const sourceCompanyMismatchCount = qualityTotal('sourceCompanyMismatchCount');
  const companyConflictCount = qualityTotal('companyConflictCount');
  const sourceQualityNotes = [];
  if (deptConflictCount) sourceQualityNotes.push(`${deptConflictCount.toLocaleString('id-ID')} ID beda departemen`);
  if (positionConflictCount) sourceQualityNotes.push(`${positionConflictCount.toLocaleString('id-ID')} ID beda jabatan`);
  if (companyConflictCount) sourceQualityNotes.push(`${companyConflictCount.toLocaleString('id-ID')} ID beda perusahaan`);
  if (departmentVariantCount) sourceQualityNotes.push(`${departmentVariantCount.toLocaleString('id-ID')} variasi penulisan departemen digabung di grafik`);
  if (unverifiedStatusCount) sourceQualityNotes.push(`${unverifiedStatusCount.toLocaleString('id-ID')} status bukan Active/Aktif tidak dihitung`);
  if (missingIdCount) sourceQualityNotes.push(`${missingIdCount.toLocaleString('id-ID')} baris aktif tanpa ID; ${inferredIdentityCount.toLocaleString('id-ID')} identitas inferensi dari Nama+Perusahaan`);
  if (unresolvedIdentityCount) sourceQualityNotes.push(`${unresolvedIdentityCount.toLocaleString('id-ID')} baris tanpa identitas memadai tidak dihitung`);
  if (duplicateIdRowCount) sourceQualityNotes.push(`${duplicateIdRowCount.toLocaleString('id-ID')} baris berulang dari ${duplicateIdGroupCount.toLocaleString('id-ID')} ID digabungkan`);
  if (sourceCompanyMismatchCount) sourceQualityNotes.push(`${sourceCompanyMismatchCount.toLocaleString('id-ID')} data Internal memakai nama perusahaan vendor; kategori tetap mengikuti sheet`);
  const sourceQualityNote = sourceQualityNotes.length ? ` • ${sourceQualityNotes.join(', ')} perlu verifikasi` : '';
  const hireFilterLbl = typeof window.formatManpowerHireFilterLabel === 'function' ? window.formatManpowerHireFilterLabel() : '';
  const mpYearPrefix = hireFilterLbl
    ? `Date Cut-Off ${hireFilterLbl} (Kapasitas ${totalMp.toLocaleString('id-ID')} personel) • `
    : (activeMpYear !== 'ALL'
      ? `Tahun Masuk ${activeMpYear} (${totalMp.toLocaleString('id-ID')} dari ${rawTargetList.length.toLocaleString('id-ID')}) • `
      : '');
  if (elBanner) {
    if (subTabKey === 'internal') {
      elBanner.textContent = `${mpYearPrefix}${totalMp.toLocaleString('id-ID')} Internal • Sheet Manpower Internal • ${deptCountNum} Departemen${sourceQualityNote}`;
    } else if (subTabKey === 'mitra') {
      elBanner.textContent = `${mpYearPrefix}${totalMp.toLocaleString('id-ID')} Mitra • Sheet Mitra / External • ${deptCountNum} Departemen${sourceQualityNote}`;
    } else {
      const overlap = window.manpowerSourceOverlapCount || 0;
      const nameCompanyOverlap = window.manpowerSourceNameOverlapCount || 0;
      elBanner.textContent = `${mpYearPrefix}${totalMp.toLocaleString('id-ID')} Total unik • ${overlap.toLocaleString('id-ID')} ID dan ${nameCompanyOverlap.toLocaleString('id-ID')} pasangan Nama+Perusahaan cocok lintas sheet (dihitung sekali; Mitra diprioritaskan)${sourceQualityNote}`;
    }
  }

  // KPI 1: Headcount
  const elTotalLabel = document.getElementById('mpKpiTotalLabel');
  const elTotal = document.getElementById('mpKpiTotal');
  const elTotalSub = document.getElementById('mpKpiTotalSub');
  const elActiveStatus = document.getElementById('mpKpiActiveStatus');
  if (elTotalLabel) {
    elTotalLabel.textContent = subTabKey === 'internal' ? 'Manpower Internal' : (subTabKey === 'mitra' ? 'Manpower Mitra' : 'Total Manpower');
  }
  if (elTotal) elTotal.textContent = totalMp.toLocaleString('id-ID');
  if (elActiveStatus) elActiveStatus.textContent = subTabKey === 'internal' ? 'Status Aktif Terdaftar' : (subTabKey === 'mitra' ? 'Status Aktif Mitra' : '100% Status Aktif');
  if (elTotalSub) elTotalSub.textContent = `${deptCountNum} Departemen`;

  // KPI 2: Entitas / Proporsi
  const elCard2Label = document.getElementById('mpKpiCard2Label');
  const elLsPct = document.getElementById('mpKpiLsPct');
  const elLsCount = document.getElementById('mpKpiLsCount');
  const elCard2Sub = document.getElementById('mpKpiCard2Sub');
  if (subTabKey === 'internal') {
    if (elCard2Label) elCard2Label.textContent = 'Sumber Data';
    if (elLsPct) elLsPct.textContent = '100%';
    if (elLsCount) elLsCount.textContent = 'Manpower Internal';
    if (elCard2Sub) elCard2Sub.textContent = 'Sheet sumber internal';
  } else if (subTabKey === 'mitra') {
    if (elCard2Label) elCard2Label.textContent = 'Sumber Data';
    if (elLsPct) elLsPct.textContent = '100%';
    if (elLsCount) elLsCount.textContent = 'Manpower Mitra';
    if (elCard2Sub) elCard2Sub.textContent = 'Sheet Mitra / External';
  } else {
    if (elCard2Label) elCard2Label.textContent = 'Manpower Mitra';
    if (elLsPct) elLsPct.textContent = `${lsPct}%`;
    if (elLsCount) elLsCount.textContent = `${lsCount.toLocaleString('id-ID')} personel dari sheet Mitra`;
    if (elCard2Sub) elCard2Sub.textContent = 'ID ganda dihitung sekali';
  }

  // KPI 3: Non-Staff (Lapangan)
  const elCard3Label = document.getElementById('mpKpiCard3Label');
  const elMdkaPct = document.getElementById('mpKpiMdkaPct');
  const elMdkaCount = document.getElementById('mpKpiMdkaCount');
  const elCard3Sub = document.getElementById('mpKpiCard3Sub');
  if (subTabKey === 'internal') {
    if (elCard3Label) elCard3Label.textContent = 'Porsi Non-Staff';
    if (elMdkaPct) elMdkaPct.textContent = `${nonStaffPct}%`;
    if (elMdkaCount) elMdkaCount.textContent = `${nonStaffCount.toLocaleString('id-ID')} Non-Staff Internal`;
    if (elCard3Sub) elCard3Sub.textContent = 'Operator & Kru Inti';
  } else if (subTabKey === 'mitra') {
    if (elCard3Label) elCard3Label.textContent = 'Porsi Non-Staff';
    if (elMdkaPct) elMdkaPct.textContent = `${nonStaffPct}%`;
    if (elMdkaCount) elMdkaCount.textContent = `${nonStaffCount.toLocaleString('id-ID')} Operator & Crew Mitra`;
    if (elCard3Sub) elCard3Sub.textContent = 'Mayoritas Operasional';
  } else {
    if (elCard3Label) elCard3Label.textContent = 'Manpower Internal';
    if (elMdkaPct) elMdkaPct.textContent = `${mdkaPct}%`;
    if (elMdkaCount) elMdkaCount.textContent = `${mdkaCount.toLocaleString('id-ID')} personel dari sheet Internal`;
    if (elCard3Sub) elCard3Sub.textContent = 'Kategori sumber internal';
  }

  // KPI 4: Staff & Leadership
  const elCard4Label = document.getElementById('mpKpiCard4Label');
  const elNonStaffPct = document.getElementById('mpKpiNonStaffPct');
  const elNonStaffCount = document.getElementById('mpKpiNonStaffCount');
  const elCard4Sub = document.getElementById('mpKpiCard4Sub');
  if (subTabKey === 'internal') {
    if (elCard4Label) elCard4Label.textContent = 'Staff & Leadership';
    if (elNonStaffPct) elNonStaffPct.textContent = `${staffPct}%`;
    if (elNonStaffCount) elNonStaffCount.textContent = `${(staffCount + spvCount).toLocaleString('id-ID')} Staff & Pengawas`;
    if (elCard4Sub) elCard4Sub.textContent = 'Piramida Supervisi';
  } else if (subTabKey === 'mitra') {
    if (elCard4Label) elCard4Label.textContent = 'Staff & Pengawas Mitra';
    if (elNonStaffPct) elNonStaffPct.textContent = `${staffPct}%`;
    if (elNonStaffCount) elNonStaffCount.textContent = `${(staffCount + spvCount).toLocaleString('id-ID')} Staff & Lead Mitra`;
    if (elCard4Sub) elCard4Sub.textContent = 'Pengawas Lapangan';
  } else {
    if (elCard4Label) elCard4Label.textContent = 'Porsi Non-Staff';
    if (elNonStaffPct) elNonStaffPct.textContent = `${nonStaffPct}%`;
    if (elNonStaffCount) elNonStaffCount.textContent = `${nonStaffCount.toLocaleString('id-ID')} Non-Staff • ${(staffCount + spvCount).toLocaleString('id-ID')} Staff+`;
    if (elCard4Sub) elCard4Sub.textContent = 'Piramida Lapangan';
  }

  // Chart 1: Departemen Bars
  const deptTitle = document.getElementById('mp-dept-chart-title');
  const deptBadge = document.getElementById('mp-dept-total-badge');
  const deptBarsContainer = document.getElementById('mp-dept-bars');
  if (deptTitle) {
    deptTitle.textContent = subTabKey === 'internal'
      ? 'Distribusi Headcount Internal per Departemen'
      : (subTabKey === 'mitra' ? 'Distribusi Headcount Mitra per Departemen' : 'Distribusi Headcount per Departemen');
  }
  if (deptBadge) deptBadge.textContent = `${deptCountNum} Departemen`;

  const sortedDepts = Object.entries(deptCounts)
    .map(([key, count]) => [deptLabels[key], count, key])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'id'));
  if (deptBarsContainer) {
    if (sortedDepts.length === 0) {
      deptBarsContainer.innerHTML = '<div class="py-6 text-center text-on-surface-variant font-mono text-xs">Tidak ada data departemen untuk kategori ini.</div>';
    } else {
      const maxDept = sortedDepts[0][1];
      deptBarsContainer.innerHTML = sortedDepts.map(([dName, count], idx) => {
        const pct = totalMp > 0 ? ((count / totalMp) * 100).toFixed(1) : '0.0';
        const wPct = maxDept > 0 ? ((count / maxDept) * 100).toFixed(1) : '0';
        const barColor = idx === 0 ? 'bg-primary text-on-primary' : (idx < 3 ? 'bg-secondary text-on-secondary' : 'bg-surface-tint text-on-primary');
        return `
          <div class="flex items-center gap-2 font-body-sm text-body-sm">
            <span class="w-36 sm:w-40 truncate text-on-surface font-medium text-xs sm:text-body-sm" title="${escHtml(dName)}">${escHtml(dName)}</span>
            <div class="flex-1 bg-surface-container h-5 rounded overflow-hidden">
              <div class="${barColor} h-full rounded flex items-center justify-end pr-2 font-mono text-[12px] font-semibold transition-all duration-300" style="width: ${wPct}%;">
                ${count > 0 ? count : ''}
              </div>
            </div>
            <span class="font-mono text-label-sm text-on-surface-variant w-14 text-right">${pct}%</span>
          </div>
        `;
      }).join('');
    }
  }

  // Chart 2: Piramida Hierarchy Bars
  const lvlTitle = document.getElementById('mp-level-chart-title');
  if (lvlTitle) {
    lvlTitle.textContent = subTabKey === 'internal'
      ? 'Piramida Jenjang Jabatan — Internal'
      : (subTabKey === 'mitra' ? 'Piramida Jenjang Jabatan — Mitra' : 'Piramida Jenjang Jabatan (Levels)');
  }

  const pyramidOrder = ['Executive & GM', 'Manager', 'Asst Manager', 'Superintendent', 'Supervisor', 'Officer / Staff', 'Non-Staff'];
  const levelBarsContainer = document.getElementById('mp-level-bars');
  if (levelBarsContainer) {
    const maxLvl = Math.max(...Object.values(levelCounts), 1);
    levelBarsContainer.innerHTML = pyramidOrder.map((lvlName, idx) => {
      const count = levelCounts[lvlName] || 0;
      const pct = totalMp > 0 ? ((count / totalMp) * 100).toFixed(1) : '0.0';
      const wPct = maxLvl > 0 ? Math.max(count > 0 ? 8 : 0, (count / maxLvl) * 100).toFixed(1) : '0';
      const color = idx === pyramidOrder.length - 1 ? 'bg-primary text-on-primary' : (idx >= pyramidOrder.length - 3 ? 'bg-secondary text-on-secondary' : 'bg-surface-tint text-on-primary');
      return `
        <div class="flex items-center gap-2 font-body-sm text-body-sm">
          <span class="w-32 sm:w-36 truncate text-on-surface text-right pr-2 text-xs font-medium">${lvlName}</span>
          <div class="flex-1 bg-surface-container h-4 rounded overflow-hidden">
            <div class="${color} h-full rounded flex items-center justify-end pr-1 font-mono text-[12px] font-semibold transition-all duration-300" style="width: ${wPct}%;">
              ${count > 0 ? count : ''}
            </div>
          </div>
          <span class="font-mono text-label-sm text-on-surface-variant w-12 text-right">${pct}%</span>
        </div>
      `;
    }).join('');
  }

  // Entity Breakdown Card
  const elEntityTitle = document.getElementById('mp-entity-card-title');
  const elEntityTag = document.getElementById('mp-entity-ratio-tag');
  const elLsBar = document.getElementById('mp-ls-bar');
  const elMdkaBar = document.getElementById('mp-mdka-bar');
  const elEntityLegend = document.getElementById('mp-entity-card-legend');

  if (subTabKey === 'internal') {
    if (elEntityTitle) elEntityTitle.textContent = 'Kategori Sumber:';
    if (elEntityTag) elEntityTag.textContent = '100% Internal';
    if (elLsBar) elLsBar.style.width = '0%';
    if (elMdkaBar) elMdkaBar.style.width = '100%';
    if (elEntityLegend) {
      elEntityLegend.innerHTML = `
        <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-on-tertiary-container"></span> Sheet Manpower Internal (${totalMp.toLocaleString('id-ID')})</span>
        <span class="font-mono text-on-surface-variant">Sumber Internal</span>
      `;
    }
  } else if (subTabKey === 'mitra') {
    if (elEntityTitle) elEntityTitle.textContent = 'Kategori Sumber:';
    if (elEntityTag) elEntityTag.textContent = '100% Mitra';
    if (elLsBar) elLsBar.style.width = '100%';
    if (elMdkaBar) elMdkaBar.style.width = '0%';
    if (elEntityLegend) {
      elEntityLegend.innerHTML = `
        <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-secondary"></span> Sheet Mitra / External (${totalMp.toLocaleString('id-ID')})</span>
        <span class="font-mono text-on-surface-variant">Sumber Mitra</span>
      `;
    }
  } else {
    if (elEntityTitle) elEntityTitle.textContent = 'Rasio Sumber Mitra vs Internal:';
    if (elEntityTag) elEntityTag.textContent = `${lsPct}% vs ${mdkaPct}%`;
    if (elLsBar) elLsBar.style.width = `${lsPct}%`;
    if (elMdkaBar) elMdkaBar.style.width = `${mdkaPct}%`;
    if (elEntityLegend) {
      elEntityLegend.innerHTML = `
        <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-secondary"></span> Mitra (${lsCount.toLocaleString('id-ID')})</span>
        <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-tertiary-fixed-dim"></span> Internal (${mdkaCount.toLocaleString('id-ID')})</span>
      `;
    }
  }

  // Department Table
  const tableTitle = document.getElementById('mp-table-title');
  const tableInfo = document.getElementById('mp-table-info');
  if (tableTitle) {
    tableTitle.textContent = subTabKey === 'internal'
      ? 'Tabel Komposisi Departemen — Manpower Internal'
      : (subTabKey === 'mitra' ? 'Tabel Komposisi Departemen — Manpower Mitra' : 'Tabel Komposisi Departemen & Entitas');
  }
  if (tableInfo) tableInfo.textContent = `${deptCountNum} Departemen Terdata`;

  const deptTbody = document.getElementById('manpower-summary-tbody');
  if (deptTbody) {
    if (sortedDepts.length === 0) {
      deptTbody.innerHTML = '<tr><td colspan="8" class="py-6 text-center text-on-surface-variant font-mono text-xs">Belum ada data tenaga kerja. Klik "Refresh Data" untuk menyinkronkan dari Google Sheets.</td></tr>';
    } else {
      deptTbody.innerHTML = sortedDepts.map(([dName, count, deptKey]) => {
        const dt = deptDetails[deptKey] || { nonStaff: 0, staff: 0, spvPlus: 0, ls: 0, mdka: 0 };
        const pct = totalMp > 0 ? ((count / totalMp) * 100).toFixed(1) : '0.0';
        return `
          <tr class="hover:bg-surface-container-low transition-colors">
            <td class="py-2.5 px-3 font-medium text-on-surface">${escHtml(dName)}</td>
            <td class="py-2.5 px-3 text-right font-mono font-semibold">${count.toLocaleString('id-ID')}</td>
            <td class="py-2.5 px-3 text-right font-mono">${pct}%</td>
            <td class="py-2.5 px-3 text-right font-mono text-on-surface-variant">${dt.nonStaff.toLocaleString('id-ID')}</td>
            <td class="py-2.5 px-3 text-right font-mono text-on-surface-variant">${dt.staff.toLocaleString('id-ID')}</td>
            <td class="py-2.5 px-3 text-right font-mono font-semibold text-secondary">${dt.spvPlus.toLocaleString('id-ID')}</td>
            <td class="py-2.5 px-3 text-right font-mono text-secondary">${dt.ls.toLocaleString('id-ID')}</td>
            <td class="py-2.5 px-3 text-right font-mono text-on-tertiary-container">${dt.mdka.toLocaleString('id-ID')}</td>
          </tr>
        `;
      }).join('');
    }
  }

  // Populate Department Filter in Roster Section
  const deptSelect = document.getElementById('mp-roster-dept-filter');
  if (deptSelect) {
    const prevVal = deptSelect.value;
    deptSelect.innerHTML = '<option value="">Semua Departemen</option>' +
      sortedDepts.map(([dName, count, deptKey]) => `<option value="${escHtml(deptKey)}">${escHtml(dName)} (${count})</option>`).join('');
    if (sortedDepts.some(([, , deptKey]) => deptKey === prevVal)) {
      deptSelect.value = prevVal;
      window.manpowerRosterDeptFilter = prevVal;
    } else {
      deptSelect.value = '';
      window.manpowerRosterDeptFilter = '';
    }
  }

  // Roster Subtitle & Heading
  const rosterTitle = document.getElementById('mp-roster-title');
  const rosterSubtitle = document.getElementById('mp-roster-subtitle');
  if (rosterTitle) {
    rosterTitle.textContent = subTabKey === 'internal'
      ? 'Direktori Personel — Internal'
      : (subTabKey === 'mitra' ? 'Direktori Personel — Mitra' : 'Direktori Personel (Konsolidasi)');
  }
  if (rosterSubtitle) {
    rosterSubtitle.textContent = subTabKey === 'internal'
      ? 'Daftar personel yang tercatat di sheet Manpower Internal.'
      : (subTabKey === 'mitra' ? 'Daftar personel yang tercatat di sheet Mitra / External.' : 'Daftar personel unik aktif dari kedua sheet.');
  }

  renderManpowerRosterTable();
}

function renderManpowerRosterTable() {
  const subTabKey = window.activeManpowerSubTab || 'internal';
  let sourceList = [];
  if (subTabKey === 'internal') {
    sourceList = window.internalManpowerList || [];
  } else if (subTabKey === 'mitra') {
    sourceList = window.mitraManpowerList || [];
  } else {
    sourceList = window.allManpowerList || [];
  }
  sourceList = getManpowerYearFilteredList(sourceList);

  const query = (window.manpowerRosterSearchQuery || '').toLowerCase().trim();
  const rawDeptFilter = String(window.manpowerRosterDeptFilter || '').trim();
  const targetDeptKey = rawDeptFilter
    ? (/^(std|raw):/.test(rawDeptFilter) ? rawDeptFilter : getManpowerDeptMeta(rawDeptFilter).key)
    : '';

  let filtered = sourceList.filter(m => {
    if (targetDeptKey && getManpowerDeptMeta(m.department).key !== targetDeptKey) return false;
    if (query) {
      const id = (m.employeeId || m.id || '').toString().toLowerCase();
      const name = (m.employeeName || m.name || '').toString().toLowerCase();
      const pos = (m.position || '').toString().toLowerCase();
      const dept = (m.department || '').toString().toLowerCase();
      const lvl = (m.level || '').toString().toLowerCase();
      const comp = (m.company || '').toString().toLowerCase();
      if (!id.includes(query) && !name.includes(query) && !pos.includes(query) && !dept.includes(query) && !lvl.includes(query) && !comp.includes(query)) {
        return false;
      }
    }
    return true;
  });

  const totalFiltered = filtered.length;
  const pageSize = window.manpowerRosterPageSize || 15;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  if (window.manpowerRosterCurrentPage > totalPages) window.manpowerRosterCurrentPage = totalPages;
  if (window.manpowerRosterCurrentPage < 1) window.manpowerRosterCurrentPage = 1;

  const startIdx = window.__csvAll ? 0 : (window.manpowerRosterCurrentPage - 1) * pageSize;
  const endIdx = window.__csvAll ? totalFiltered : Math.min(totalFiltered, startIdx + pageSize);
  const pageItems = filtered.slice(startIdx, endIdx);

  const tbody = document.getElementById('manpower-roster-tbody');
  if (tbody) {
    if (pageItems.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="10" class="py-8 text-center text-on-surface-variant font-mono text-xs">
            ${totalFiltered === 0 && (query || rawDeptFilter || (typeof window.isManpowerHireFilterActive === 'function' && window.isManpowerHireFilterActive())) ? 'Tidak ditemukan personel dengan filter/pencarian yang dipilih.' : 'Belum ada data personel terdaftar. Klik "Refresh Data" di pojok kanan atas untuk memuat data live.'}
          </td>
        </tr>
      `;
    } else {
      tbody.innerHTML = pageItems.map((m, idx) => {
        const rowNo = startIdx + idx + 1;
        const empId = m.employeeId || m.id || '-';
        const empName = m.employeeName || m.name || '-';
        const pos = m.position || '-';
        const dept = m.department || '-';
        const lvl = m.level || 'Non-Staff';
        const comp = m.company || (m.entity ? m.entity : '-');
        const hireInfo = typeof window.extractHireYearMonth === 'function' ? window.extractHireYearMonth(m) : null;
        const hireDisp = hireInfo && hireInfo.display ? hireInfo.display : (String(m.hireDate || m.dateOfHire || m.additionDate || '').trim() || '—');
        const isLs = window.isLabourSupplyMitra ? window.isLabourSupplyMitra(m) : ((m.entity || '').toString().toLowerCase().includes('labour'));
        const entLabel = String(m.entity || '').trim() || (isLs ? 'Mitra' : 'Internal');
        const entBadge = isLs
          ? `<span class="inline-flex items-center px-2 py-0.5 rounded text-[12px] font-medium bg-secondary-fixed text-on-secondary-fixed">${escHtml(entLabel)}</span>`
          : `<span class="inline-flex items-center px-2 py-0.5 rounded text-[12px] font-medium bg-tertiary-fixed text-on-tertiary-fixed font-semibold">${escHtml(entLabel)}</span>`;
        const st = (m.status || 'Active').toString();
        const isActive = !/tidak|non|inact|keluar|resign/.test(st.toLowerCase());
        const statusBadge = isActive
          ? '<span class="inline-flex items-center px-1.5 py-0.5 rounded-full text-[12px] font-mono bg-on-tertiary-container/10 text-on-tertiary-container font-medium">Active</span>'
          : '<span class="inline-flex items-center px-1.5 py-0.5 rounded-full text-[12px] font-mono bg-error-container text-on-error-container font-medium">Inactive</span>';

        return `
          <tr class="hover:bg-surface-container-low transition-colors font-body-sm text-body-sm">
            <td class="py-2.5 px-3 font-mono text-on-surface-variant text-xs">${rowNo}</td>
            <td class="py-2.5 px-3 font-mono font-medium text-primary">
              <div>${escHtml(empId)}</div>
              ${m.manpowerIdentityType === 'name-company' ? '<span class="text-[12px] font-sans font-normal text-error">ID kosong · identitas inferensi</span>' : ''}
              ${m.idCollision ? '<span class="text-[12px] font-sans font-normal text-warning">ID dipakai beberapa orang</span>' : ''}
            </td>
            <td class="py-2.5 px-3 font-medium text-on-surface">${escHtml(empName)}</td>
            <td class="py-2.5 px-3 text-on-surface-variant">${escHtml(pos)}</td>
            <td class="py-2.5 px-3 font-medium text-on-surface">${escHtml(dept)}</td>
            <td class="py-2.5 px-3 text-on-surface-variant text-xs">${escHtml(lvl)}</td>
            <td class="py-2.5 px-3 text-on-surface-variant text-xs">${escHtml(comp)}</td>
            <td class="py-2.5 px-3 font-mono text-on-surface-variant text-xs whitespace-nowrap">${escHtml(hireDisp)}</td>
            <td class="py-2.5 px-3 text-center">${entBadge}</td>
            <td class="py-2.5 px-3 text-center">${statusBadge}</td>
          </tr>
        `;
      }).join('');
    }
  }

  // Update Page Controls
  const pageInfo = document.getElementById('mp-roster-page-info');
  const pageNum = document.getElementById('mp-roster-page-num');
  const prevBtn = document.getElementById('mp-roster-prev-btn');
  const nextBtn = document.getElementById('mp-roster-next-btn');

  if (pageInfo) {
    pageInfo.textContent = totalFiltered > 0
      ? `Menampilkan ${(startIdx + 1).toLocaleString('id-ID')} - ${endIdx.toLocaleString('id-ID')} dari ${totalFiltered.toLocaleString('id-ID')} personel`
      : 'Menampilkan 0 - 0 dari 0 personel';
  }
  if (pageNum) pageNum.textContent = `Hal ${window.manpowerRosterCurrentPage} / ${totalPages}`;
  if (prevBtn) prevBtn.disabled = window.manpowerRosterCurrentPage <= 1;
  if (nextBtn) nextBtn.disabled = window.manpowerRosterCurrentPage >= totalPages;
}

function onManpowerSearchInput(val) {
  window.manpowerRosterSearchQuery = val;
  window.manpowerRosterCurrentPage = 1;
  debounceUi('mpSearch', renderManpowerRosterTable, 140);
}

function onManpowerDeptFilterChange(val) {
  window.manpowerRosterDeptFilter = val;
  window.manpowerRosterCurrentPage = 1;
  renderManpowerRosterTable();
}

function changeManpowerRosterPage(delta) {
  window.manpowerRosterCurrentPage += delta;
  renderManpowerRosterTable();
}

window.renderManpowerDemographicsDashboard = renderManpowerDemographicsDashboard;
window.switchManpowerSubTab = switchManpowerSubTab;
window.renderManpowerSubTabData = renderManpowerSubTabData;
window.renderManpowerRosterTable = renderManpowerRosterTable;
window.onManpowerSearchInput = onManpowerSearchInput;
window.onManpowerDeptFilterChange = onManpowerDeptFilterChange;
window.changeManpowerRosterPage = changeManpowerRosterPage;


// --- 3. ASSESSMENT & SIMULATOR HYDRATION ---
function hasAssessmentResultFields(assessment) {
  return [
    assessment.examId, assessment.submitTime, assessment.moduleId, assessment.certificateModuleName,
    assessment.finalScore, assessment.passStatus, assessment.answered, assessment.correct,
    assessment.participantAnswersJson, assessment.certificateNo
  ].some(value => value != null && String(value).trim() !== '');
}

// =========================================================================
window.PENDING_LISTS = window.PENDING_LISTS || { '': [], '-int': [], '-mit': [] };
window.PENDING_PAGE_IDX = window.PENDING_PAGE_IDX || { '': 0, '-int': 0, '-mit': 0 };
window.PENDING_SEARCH_QUERY = window.PENDING_SEARCH_QUERY || { '': '', '-int': '', '-mit': '' };

function onPendingSearchInput(suffix) {
  const input = document.getElementById('pending-search-input' + suffix);
  window.PENDING_SEARCH_QUERY[suffix] = input ? input.value.trim().toLowerCase() : '';
  window.PENDING_PAGE_IDX[suffix] = 0;
  renderPendingTable(suffix);
}

function changePendingPage(suffix, delta) {
  const list = getFilteredPendingList(suffix);
  const maxPage = Math.max(0, Math.ceil(list.length / 10) - 1);
  let newPage = (window.PENDING_PAGE_IDX[suffix] || 0) + delta;
  if (newPage < 0) newPage = 0;
  if (newPage > maxPage) newPage = maxPage;
  window.PENDING_PAGE_IDX[suffix] = newPage;
  renderPendingTable(suffix);
}

function getFilteredPendingList(suffix) {
  const raw = window.PENDING_LISTS[suffix] || [];
  const q = window.PENDING_SEARCH_QUERY[suffix] || '';
  if (!q) return raw;
  return raw.filter(r => {
    return (r.employeeName && r.employeeName.toLowerCase().includes(q)) ||
           (r.employeeId && r.employeeId.toLowerCase().includes(q)) ||
           (r.position && r.position.toLowerCase().includes(q)) ||
           (r.department && r.department.toLowerCase().includes(q)) ||
           (r.trainingTopic && r.trainingTopic.toLowerCase().includes(q));
  });
}

function renderPendingTable(suffix) {
  const tbody = document.getElementById('pending-training-tbody' + suffix);
  const pageInfo = document.getElementById('pending-page-info' + suffix);
  if (!tbody) return;

  const filtered = getFilteredPendingList(suffix);
  const pageSize = 10;
  const maxPage = Math.max(0, Math.ceil(filtered.length / pageSize) - 1);
  const page = Math.min(window.PENDING_PAGE_IDX[suffix] || 0, maxPage);
  window.PENDING_PAGE_IDX[suffix] = page;
  const start = page * pageSize;
  const slice = filtered.slice(start, start + pageSize);

  if (pageInfo) {
    pageInfo.textContent = filtered.length > 0
      ? `Baris ${start + 1} - ${Math.min(filtered.length, start + pageSize)} dari ${filtered.length.toLocaleString('id-ID')} defisit`
      : '0 defisit ditemukan';
  }

  if (slice.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="py-6 text-center text-on-surface-variant font-medium">Tidak ada modul defisit yang cocok.</td></tr>`;
    return;
  }

  tbody.innerHTML = slice.map(item => `
    <tr class="hover:bg-surface-container-low transition-colors">
      <td class="py-2.5 px-3">
        <div class="flex flex-col">
          <span class="font-medium text-on-surface">${escHtml(item.employeeName)}</span>
          <span class="font-mono text-[12px] text-on-surface-variant">${escHtml(item.employeeId)}</span>
        </div>
      </td>
      <td class="py-2.5 px-3">
        <div class="flex flex-col">
          <span class="text-on-surface font-medium">${escHtml(item.department)}</span>
          <span class="text-xs text-on-surface-variant">${escHtml(item.position)}</span>
        </div>
      </td>
      <td class="py-2.5 px-3">
        <span class="text-xs font-semibold text-error bg-error-container/40 px-2 py-0.5 rounded border border-error/20 inline-block">${escHtml(item.trainingTopic)}</span>
      </td>
      <td class="py-2.5 px-3 text-center">
        <button type="button" class="px-2 py-1 rounded bg-secondary-fixed text-on-secondary-fixed font-semibold text-xs hover:bg-secondary hover:text-white transition-colors" title="Jadwalkan Pelatihan">Jadwalkan</button>
      </td>
    </tr>
  `).join('');
}

// =========================================================================
// RENDER PANEL KEPATUHAN (MENDUKUNG KONSOLIDASI, INTERNAL, DAN MITRA)
// =========================================================================
function renderCompliancePanel(suffix, stats, compList, complianceMode) {
  const elBannerDesc = document.getElementById('compliance-banner-desc' + suffix);
  const elRate = document.getElementById('kpiMandatoryRate' + suffix);
  const elInner = document.getElementById('kpiMandatoryInner' + suffix);
  const elCircle = document.getElementById('kpiMandatoryCircle' + suffix);
  const elGap = document.getElementById('kpiMandatoryGap' + suffix);
  const elCompleted = document.getElementById('kpiCompleted' + suffix);
  const elSafetyShare = document.getElementById('kpiSafetyShare' + suffix);
  const elPending = document.getElementById('kpiPending' + suffix);
  const elPendingShare = document.getElementById('kpiPendingShare' + suffix);
  const elManpower = document.getElementById('kpiManpower' + suffix);

  const totalMp = stats.count;
  const totalTarget = stats.totalTarget;
  const totalDone = stats.totalDone;
  const pending = stats.pending;
  const rate = stats.rate;
  const scopeName = suffix === '-int' ? 'Internal' : (suffix === '-mit' ? 'Mitra' : '');

  const elDonutTitle = document.getElementById('donut-safety-title' + suffix);
  if (elDonutTitle) elDonutTitle.textContent = complianceMode === 'mandatory' ? 'Status Mandatori' : 'Status Seluruh Standar';
  const elDonutTargetLabel = document.getElementById('donut-safety-target-label' + suffix);
  if (elDonutTargetLabel) {
    const targetLabel = complianceMode === 'mandatory' ? 'Target Mandatori' : 'Target Seluruh Standar';
    elDonutTargetLabel.textContent = `${targetLabel}${scopeName ? ` ${scopeName}` : ''}:`;
  }

  if (elRate) elRate.textContent = `${rate}%`;
  if (elInner) elInner.textContent = `${rate}%`;
  if (elCircle) {
    const circPct = totalTarget > 0 ? Math.min(88, (parseFloat(rate) / 100) * 88) : 0;
    elCircle.setAttribute('stroke-dashoffset', (88 - circPct).toFixed(1));
  }
  if (elGap) {
    if (totalTarget === 0) {
      elGap.textContent = `0.0% vs baseline ${BASELINE.toFixed(1)}%`;
      elGap.parentElement.classList.remove('text-on-tertiary-container');
      elGap.parentElement.classList.add('text-error');
      const icon = elGap.parentElement.querySelector('.material-symbols-outlined');
      if (icon) icon.textContent = 'trending_down';
    } else {
      const diff = (parseFloat(rate) - BASELINE).toFixed(1);
      elGap.textContent = `${parseFloat(diff) >= 0 ? '+' : ''}${diff}% vs baseline ${BASELINE.toFixed(1)}%`;
      const up = parseFloat(diff) >= 0;
      elGap.parentElement.classList.remove('text-error', 'text-on-tertiary-container');
      elGap.parentElement.classList.add(up ? 'text-on-tertiary-container' : 'text-error');
      const icon = elGap.parentElement.querySelector('.material-symbols-outlined');
      if (icon) icon.textContent = up ? 'trending_up' : 'trending_down';
    }
  }
  if (elCompleted) elCompleted.textContent = totalDone.toLocaleString('id-ID');
  if (elSafetyShare) elSafetyShare.textContent = totalTarget > 0 ? `${rate}% target terpenuhi` : '0.0% target terpenuhi';
  if (elPending) elPending.textContent = pending.toLocaleString('id-ID');
  const splitMain = calcSplitPct(totalDone, totalTarget);
  if (elPendingShare) {
    const pendPct = splitMain.pendPct != null ? splitMain.pendPct.toFixed(1) : '0.0';
    elPendingShare.textContent = `${pendPct}% defisit kebutuhan`;
  }
  if (elManpower) elManpower.textContent = totalMp.toLocaleString('id-ID');

  if (elBannerDesc) {
    const modeLabel = complianceMode === 'mandatory' ? 'Khusus Mandatory' : 'Semua Standar';
    const identityNote = stats.identityUnverifiedManpowerCount
      ? ` • perhitungan memakai ${stats.complianceManpowerCount.toLocaleString('id-ID')} personel ber-ID; ${stats.identityUnverifiedManpowerCount.toLocaleString('id-ID')} personel tanpa ID tidak dipadankan ke realisasi`
      : '';
    elBannerDesc.textContent = totalMp > 0
      ? `${rate}% selesai • ${totalDone.toLocaleString('id-ID')} dari ${totalTarget.toLocaleString('id-ID')} target kebutuhan (${modeLabel}) • ${stats.unmappedManpowerCount || 0} manpower tanpa standar jabatan${identityNote}`
      : `0.0% selesai • 0 Manpower ber-ID • 0 Target Kebutuhan${identityNote}`;
  }

  // Donut 1: Safety Mandatori
  const doneCirc = totalTarget > 0 ? (parseFloat(rate) / 100) * 238.76 : 0;
  const safetyCircles = document.querySelectorAll('#' + compliancePanelId(suffix) + ' .donut-safety svg circle');
  if (safetyCircles.length >= 3) {
    safetyCircles[1].setAttribute('stroke-dasharray', totalTarget > 0 ? '238.76 238.76' : '0 238.76');
    safetyCircles[2].setAttribute('stroke-dasharray', `${doneCirc.toFixed(1)} 238.76`);
  }
  const elDonutRate = document.getElementById('donut-safety-rate' + suffix);
  if (elDonutRate) elDonutRate.textContent = `${rate}%`;
  const elDonutDone = document.getElementById('donut-safety-done' + suffix);
  if (elDonutDone) elDonutDone.textContent = totalDone.toLocaleString('id-ID');
  const elDonutDonePct = document.getElementById('donut-safety-done-pct' + suffix);
  if (elDonutDonePct) elDonutDonePct.textContent = `${rate}% dari target`;
  const elDonutPend = document.getElementById('donut-safety-pend' + suffix);
  if (elDonutPend) elDonutPend.textContent = pending.toLocaleString('id-ID');
  const elDonutPendPct = document.getElementById('donut-safety-pend-pct' + suffix);
  if (elDonutPendPct) {
    const pendPct = splitMain.pendPct != null ? splitMain.pendPct.toFixed(1) : '0.0';
    elDonutPendPct.textContent = `${pendPct}% dari target`;
  }
  const elDonutTotal = document.getElementById('donut-safety-total' + suffix);
  if (elDonutTotal) elDonutTotal.textContent = `${totalTarget.toLocaleString('id-ID')} Target Kebutuhan`;
  const elDonutModuleCount = document.getElementById('donut-safety-module-count' + suffix);
  if (elDonutModuleCount) elDonutModuleCount.textContent = `${compList.length.toLocaleString('id-ID')} Modul Kompetensi`;

  // Donut 2: Jenis Kompetensi (Eksternal vs Internal vs Non-Mandatory)
  let extCount = 0, intCount = 0, nonCount = 0;
  compList.forEach(c => {
    const jenis = (c.competencyType || c.trainingType || '').toString().toUpperCase();
    if (jenis.includes('EXTERNAL') || jenis.includes('EXT') || jenis.includes('EKS')) extCount++;
    else if (jenis.includes('INTERNAL') || jenis.includes('INT')) intCount++;
    else nonCount++;
  });
  const totalC = compList.length;
  const extPct = totalC > 0 ? ((extCount / totalC) * 100).toFixed(1) : '0.0';
  const intPct = totalC > 0 ? ((intCount / totalC) * 100).toFixed(1) : '0.0';
  const nonPct = totalC > 0 ? ((nonCount / totalC) * 100).toFixed(1) : '0.0';

  const compCircles = document.querySelectorAll('#' + compliancePanelId(suffix) + ' .donut-comp svg circle');
  if (compCircles.length >= 4) {
    const extCirc = totalC > 0 ? (extCount / totalC) * 238.76 : 0;
    const intCirc = totalC > 0 ? (intCount / totalC) * 238.76 : 0;
    const nonCirc = totalC > 0 ? (nonCount / totalC) * 238.76 : 0;
    compCircles[1].setAttribute('stroke-dasharray', `${extCirc.toFixed(2)} 238.76`);
    compCircles[2].setAttribute('stroke-dasharray', `${intCirc.toFixed(2)} 238.76`);
    compCircles[2].setAttribute('stroke-dashoffset', `${(-extCirc).toFixed(2)}`);
    compCircles[3].setAttribute('stroke-dasharray', `${nonCirc.toFixed(2)} 238.76`);
    compCircles[3].setAttribute('stroke-dashoffset', `${(-(extCirc + intCirc)).toFixed(2)}`);
  }
  const elDonutCompRate = document.getElementById('donut-comp-rate' + suffix);
  if (elDonutCompRate) elDonutCompRate.textContent = `${extPct}%`;
  const elDonutCompExt = document.getElementById('donut-comp-ext' + suffix);
  if (elDonutCompExt) elDonutCompExt.textContent = `${extPct}% (${extCount})`;
  const elDonutCompInt = document.getElementById('donut-comp-int' + suffix);
  if (elDonutCompInt) elDonutCompInt.textContent = `${intPct}% (${intCount})`;
  const elDonutCompNon = document.getElementById('donut-comp-non' + suffix);
  if (elDonutCompNon) elDonutCompNon.textContent = `${nonPct}% (${nonCount})`;

  // Benchmark Bars Departemen (Sesuai Manpower Internal)
  const deptCountBadge = document.getElementById('dept-compliance-count' + suffix);
  if (deptCountBadge) deptCountBadge.textContent = `${DEPT_DEFINITIONS.length} Departemen`;

  const barsContainer = document.getElementById('compliance-benchmark-bars' + suffix);
  if (barsContainer) {
    const mid = Math.ceil(DEPT_DEFINITIONS.length / 2);
    const col1 = DEPT_DEFINITIONS.slice(0, mid);
    const col2 = DEPT_DEFINITIONS.slice(mid);
    function renderGroup(depts) {
      return depts.map(d => {
        const s = stats.deptStats[d.key] || { total: 0, done: 0, pending: 0, mp: 0 };
        const hasTarget = s.total > 0;
        const p = hasTarget ? (s.done / s.total) * 100 : 0;
        const pStr = p.toFixed(1);
        const diff = (p - BASELINE).toFixed(1);
        const isAbove = p >= BASELINE;
        const barColor = !hasTarget ? 'bg-outline' : (p >= 80.0 ? 'bg-on-tertiary-container' : (p >= 60.0 ? 'bg-secondary' : 'bg-error'));
        const diffClass = !hasTarget ? 'text-outline' : (isAbove ? 'text-on-tertiary-container' : 'text-error');
        const diffSign = isAbove ? `(+${diff}%)` : `(${diff}%)`;

        return `<div class="flex flex-col gap-1">
          <div class="flex items-center justify-between text-body-sm">
            <span class="font-medium text-on-surface truncate max-w-[200px]" title="${d.name}">${d.shortName}</span>
            <div class="flex items-center gap-1.5 font-mono">
              <span class="font-semibold text-on-surface">${hasTarget ? `${pStr}%` : '—'}</span>
              <span class="${diffClass} text-label-sm">${hasTarget ? diffSign : 'Tanpa target'}</span>
            </div>
          </div>
          <div class="w-full h-3 rounded bg-surface-container overflow-hidden relative">
            ${hasTarget ? `<div class="absolute top-0 bottom-0 w-0.5 bg-outline z-10" style="left:${BASELINE}%" title="Baseline ${BASELINE.toFixed(1)}%"></div>` : ''}
            <div class="h-full ${barColor} rounded transition-all duration-500" style="width: ${Math.min(100, p)}%;"></div>
          </div>
        </div>`;
      }).join('');
    }
    barsContainer.innerHTML = `
      <div class="flex flex-col gap-space-sm">${renderGroup(col1)}</div>
      <div class="flex flex-col gap-space-sm">${renderGroup(col2)}</div>
    `;
  }

  // Dept Compliance Table
  const deptTbody = document.getElementById('dept-compliance-tbody' + suffix);
  if (deptTbody) {
    deptTbody.innerHTML = DEPT_DEFINITIONS.map(d => {
      const s = stats.deptStats[d.key] || { total: 0, done: 0, pending: 0, mp: 0 };
      const hasTarget = s.total > 0;
      const p = hasTarget ? (s.done / s.total) * 100 : 0;
      const rateLabel = hasTarget ? `${p.toFixed(1)}%` : '—';
      const dotColor = !hasTarget ? (s.mp > 0 && !(complianceMode === 'mandatory' && s.mappedNoTargetMp >= s.mp) ? 'bg-secondary' : 'bg-outline') : (p >= 80.0 ? 'bg-on-tertiary-container' : (p >= 60.0 ? 'bg-secondary' : 'bg-error'));
      const badgeClass = !hasTarget
        ? (s.mp > 0 && !(complianceMode === 'mandatory' && s.mappedNoTargetMp >= s.mp) ? 'bg-secondary-fixed text-on-secondary-fixed' : 'bg-surface-container-high text-on-surface-variant')
        : (p >= 80.0 ? 'bg-surface-container-low text-on-tertiary-container border border-tertiary-fixed' : (p >= 60.0 ? 'bg-secondary-fixed text-on-secondary-fixed' : 'bg-error-container text-on-error-container'));
      const badgeText = !hasTarget
        ? (s.mp > 0
          ? (complianceMode === 'mandatory' && s.mappedNoTargetMp >= s.mp ? 'Tidak Ada Target Mandatory' : 'Belum Dipetakan')
          : 'Tidak Ada Manpower')
        : (p >= 80.0 ? 'Prima' : (p >= 60.0 ? 'Moderat' : 'Defisit'));

      return `<tr class="hover:bg-surface-container-low transition-colors">
        <td class="py-3 px-space-md font-medium">
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full ${dotColor}"></span>
            <span>${d.name}</span>
          </div>
        </td>
        <td class="py-3 px-space-md text-center font-mono font-semibold">${s.mp}</td>
        <td class="py-3 px-space-md text-right font-mono font-semibold">${s.total.toLocaleString('id-ID')}</td>
        <td class="py-3 px-space-md text-right font-mono text-on-tertiary-container font-semibold">${s.done.toLocaleString('id-ID')}</td>
        <td class="py-3 px-space-md text-right font-mono text-error font-semibold">${s.pending.toLocaleString('id-ID')}</td>
        <td class="py-3 px-space-md text-center font-mono font-bold">${rateLabel}</td>
        <td class="py-3 px-space-md text-center">
          <span class="px-2 py-0.5 rounded font-label-sm font-semibold uppercase ${badgeClass}">${badgeText}</span>
        </td>
      </tr>`;
    }).join('');
  }
}

window.onPendingSearchInput = onPendingSearchInput;
window.changePendingPage = changePendingPage;
window.renderPendingTable = renderPendingTable;
window.renderCompliancePanel = renderCompliancePanel;

// Daftar training matriks (kode, judul, kategori). Angka target/selesai TIDAK disimpan di sini:
// dihitung live dari JCS × Manpower Internal × Training Realization (lihat TRAINING_MATRIX_LIVE_ROWS).
const TRAINING_MATRIX_INTERNAL = [
  { no: 1, code: 'PGP-IND-001', title: 'General OHSE Induction', category: '-', safety: false },
  { no: 2, code: 'PGP-IND-002', title: 'HR Induction', category: '-', safety: false },
  { no: 3, code: 'PGP-SAF-001', title: 'Baseline Risk & Opportunity Assessment (BROA)', category: 'Safety Mandatory', safety: true },
  { no: 4, code: 'PGP-ERT-001', title: 'Basic Fire Fighting Training', category: 'Safety Mandatory', safety: true },
  { no: 5, code: 'PGP-ERT-002', title: 'Basic First Aid Training', category: 'Safety Mandatory', safety: true },
  { no: 6, code: 'MCG-SYS-008', title: 'Critical Risk Management (CRM) - PERIKSA', category: 'Safety Mandatory', safety: true },
  { no: 7, code: '-', title: 'Defensive Driving Training - DT & Manhaul Training', category: 'Safety Mandatory', safety: false },
  { no: 8, code: 'MCG-SAF-013', title: 'Defensive Driving Training - Light Vehicle Training', category: 'Safety Mandatory', safety: false },
  { no: 9, code: 'MCG-SAF-005', title: 'Fatigue Management & Fit to Work Awareness', category: 'Safety Mandatory', safety: true },
  { no: 10, code: 'PGP-SAF-003', title: 'Geotechnical Hazard Awareness', category: 'Safety Mandatory', safety: true },
  { no: 11, code: 'MCG-SAF-007', title: 'Hand Injury Prevention Awareness', category: 'Safety Mandatory', safety: true },
  { no: 12, code: 'MCG-SAF-001', title: 'Hazard Awareness (Radiasi, Chemical)', category: 'Safety Mandatory', safety: true },
  { no: 13, code: 'MCG-ENV-003', title: 'Hazardous Material & Waste Management Training', category: 'Safety Mandatory', safety: true },
  { no: 14, code: 'MCG-SAF-020', title: 'ICAM - Basic Investigator - Internal', category: 'Health & Safety', safety: false },
  { no: 15, code: 'MCG-SAF-021', title: 'ICAM - Lead Investigator - External', category: 'Health & Safety', safety: false },
  { no: 16, code: 'MCG-CRS-007', title: 'Isolation and Lock Out Tag Out (LOTO 1) Training', category: 'Safety Mandatory', safety: true },
  { no: 17, code: 'PGP-CRS-002', title: 'Isolation and Lock Out Tag Out (LOTO 2) Training', category: 'Safety Mandatory', safety: true },
  { no: 18, code: 'PGP-SAF-006', title: 'Manual Handling & Ergonomic Training', category: 'Safety Mandatory', safety: true },
  { no: 19, code: 'MCG-ENV-004', title: 'Safety Data Sheet (SDS) Awareness', category: 'Safety Mandatory', safety: true },
  { no: 20, code: 'MCG-SAF-014', title: 'Safety Leadership Training', category: 'Safety Mandatory', safety: false },
  { no: 21, code: '-', title: 'Sertifikasi Community Development Officer (CDO)', category: 'Lisensi/Sertifikasi', safety: false },
  { no: 22, code: 'MCG-SAF-009', title: 'Spotter & Blindspot Awareness', category: 'Safety Mandatory', safety: true },
  { no: 23, code: 'PGP-SAF-004', title: 'Traffic Management Training', category: 'Safety Mandatory', safety: true },
  { no: 24, code: 'MCG-CRS-004', title: 'Working at Confined Space Training', category: 'Safety Mandatory', safety: true },
  { no: 25, code: 'MCG-CRS-013', title: 'Working at Height Training', category: 'Safety Mandatory', safety: true },
  { no: 26, code: 'MCG-CRS-014', title: 'Working at Near Water Training', category: 'Safety Mandatory', safety: true }
];

let summarySchedulePeriod = 'month';

function renderExecutiveSummary(data) {
  const source = data || {};
  const formatCount = value => Number(value || 0).toLocaleString('id-ID');
  const setText = (id, value) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  };
  const activeSummaryYear = window.GLOBAL_YEAR_FILTER || 'ALL';
  setText('summary-year-scope-note', activeSummaryYear !== 'ALL'
    ? `Menampilkan data Tahun ${activeSummaryYear} di seluruh sheet (Realisasi, HE, Aktivitas Trainer, Asesmen, Simulator, & Schedule)`
    : 'Menampilkan seluruh periode lintas semua sheet');
  const manpowerRows = Array.isArray(source.manpower) ? source.manpower : [];
  const activeManpower = manpowerRows.filter(row => ['active', 'aktif'].includes(String(row.status || '').trim().toLowerCase()));
  const sourceCounts = { internal: 0, mitra: 0 };
  const departments = new Map();
  activeManpower.forEach(row => {
    const sourceKey = String(row.manpowerSource || '').trim().toLowerCase() === 'mitra' ? 'mitra' : 'internal';
    sourceCounts[sourceKey]++;
    const deptMeta = getManpowerDeptMeta(row.department);
    const departmentKey = deptMeta.key;
    if (!departments.has(departmentKey)) {
      departments.set(departmentKey, {
        name: deptMeta.label,
        internal: 0,
        mitra: 0
      });
    }
    departments.get(departmentKey)[sourceKey]++;
  });
  setText('summary-manpower-kpi', `${formatCount(activeManpower.length)} personel`);
  setText('summary-manpower-kpi-detail', `${formatCount(sourceCounts.internal)} Internal • ${formatCount(sourceCounts.mitra)} Mitra • ${formatCount(departments.size)} departemen`);

  const sortedDepartments = Array.from(departments.values())
    .map(item => ({ ...item, total: item.internal + item.mitra }))
    .sort((first, second) => second.total - first.total || first.name.localeCompare(second.name, 'id'));
  const topDepartments = sortedDepartments;
  window.__lndSummaryManpowerRows = topDepartments.map(item => ({
    name: item.name,
    internal: item.internal,
    mitra: item.mitra,
    total: item.total,
    share: activeManpower.length ? (item.total / activeManpower.length) * 100 : 0,
    grandTotal: activeManpower.length
  }));
  const manpowerChart = document.getElementById('summary-manpower-chart');
  if (manpowerChart) {
    if (!activeManpower.length) {
      manpowerChart.innerHTML = '<p class="py-4 text-center font-body-sm text-body-sm text-on-surface-variant">Data manpower aktif belum tersedia.</p>';
    } else {
      const maxTotal = Math.max(...topDepartments.map(item => item.total), 1);
      manpowerChart.innerHTML = topDepartments.map((item, idx) => {
        const totalWidth = (item.total / maxTotal) * 100;
        const internalPct = item.total ? (item.internal / item.total) * 100 : 0;
        const mitraPct = item.total ? (item.mitra / item.total) * 100 : 0;
        const share = (item.total / activeManpower.length) * 100;
        return `<div class="lnd-gbar-row is-mp cursor-pointer" role="button" tabindex="0" onclick="jumpToEmpMatrixDept(${JSON.stringify(item.name).replace(/"/g, '&quot;')})" title="${escHtml(item.name)}: ${formatCount(item.total)} personel (${formatCount(item.internal)} Int · ${formatCount(item.mitra)} Mitra)">
          <button type="button" class="lnd-eye-btn" onclick="event.stopPropagation(); if(window.openLndEyeDetail) openLndEyeDetail('manpower', ${idx})" title="Lihat detail ${escHtml(item.name)}" aria-label="Detail ${escHtml(item.name)}"><span class="material-symbols-outlined">visibility</span></button>
          <span class="lnd-gbar-name" title="${escHtml(item.name)}">${escHtml(item.name)}</span>
          <div class="lnd-gbar-track" role="progressbar" aria-label="${escHtml(item.name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${share.toFixed(1)}">
            <div class="flex h-full overflow-hidden rounded-full" style="width:${Math.max(2, totalWidth).toFixed(1)}%">
              <div class="h-full shrink-0 bg-primary" style="width:${internalPct.toFixed(1)}%"></div>
              <div class="h-full shrink-0 bg-secondary" style="width:${mitraPct.toFixed(1)}%"></div>
            </div>
          </div>
          <span class="lnd-gbar-val text-on-surface">${formatCount(item.total)}</span>
        </div>`;
      }).join('');
    }
  }
  setText('summary-manpower-chart-note', activeManpower.length
    ? `Personel dihitung unik dari konsolidasi Internal + Mitra.`
    : 'Grafik belum tersedia sebelum data manpower aktif dimuat.');

  const liveSafety = window.SUMMARY_SAFETY_LIVE_ROWS || window.TRAINING_MATRIX_LIVE_ROWS?.safety;
  const safetyRows = liveSafety ? liveSafety.rows.filter(row => row.mapped && row.target > 0) : [];
  const safetyTotals = safetyRows.reduce((totals, row) => ({
    target: totals.target + row.target,
    done: totals.done + row.done
  }), { target: 0, done: 0 });
  const safetyPending = Math.max(0, safetyTotals.target - safetyTotals.done);
  const safetyRate = safetyTotals.target ? (safetyTotals.done / safetyTotals.target) * 100 : 0;
  setText('summary-safety-kpi', `${safetyRate.toFixed(1)}% selesai`);
  setText('summary-safety-kpi-detail', `${formatCount(safetyTotals.done)} selesai • ${formatCount(safetyPending)} belum • ${formatCount(safetyRows.length)} modul`);
  setText('summary-safety-chart-total', `${formatCount(safetyRows.length)} modul`);
  window.__lndSummarySafetyRows = safetyRows.map(row => ({
    code: row.code || '',
    title: row.title || '',
    target: row.target || 0,
    done: row.done || 0,
    undone: Math.max(0, (row.target || 0) - (row.done || 0)),
    pct: row.target ? (row.done / row.target) * 100 : 0,
    deptBreakdown: Array.isArray(row.deptBreakdown) ? row.deptBreakdown : []
  }));
  const safetyChart = document.getElementById('summary-safety-chart');
  if (safetyChart) {
    safetyChart.innerHTML = safetyRows.map((row, idx) => {
      const percent = row.target ? (row.done / row.target) * 100 : 0;
      const color = percent >= 75 ? 'bg-success' : (percent >= 50 ? 'bg-[#C2923E]' : (percent >= 35 ? 'bg-[#C57842]' : 'bg-error'));
      const rateTextClass = percent >= 75 ? 'text-success' : (percent >= 50 ? 'text-warning' : (percent >= 35 ? 'text-[#A05A2C]' : 'text-error'));
      return `<div class="lnd-gbar-row cursor-pointer" role="button" tabindex="0" onclick="jumpToComplianceSearch(${JSON.stringify(row.title).replace(/"/g, '&quot;')})" title="${escHtml(row.title)}: ${percent.toFixed(1)}% (${formatCount(row.done)}/${formatCount(row.target)})">
        <button type="button" class="lnd-eye-btn" onclick="event.stopPropagation(); if(window.openLndEyeDetail) openLndEyeDetail('summary-safety', ${idx})" title="Lihat detail ${escHtml(row.title)}" aria-label="Detail ${escHtml(row.title)}"><span class="material-symbols-outlined">visibility</span></button>
        <span class="lnd-gbar-name" title="${escHtml(row.title)}">${escHtml(row.title)}</span>
        <div class="lnd-gbar-track" role="progressbar" aria-label="${escHtml(row.title)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent.toFixed(1)}">
          <div class="lnd-gbar-fill ${color}" style="width:${Math.min(100, Math.max(percent > 0 ? 2 : 0, percent)).toFixed(1)}%"></div>
        </div>
        <span class="lnd-gbar-val ${rateTextClass}">${percent.toFixed(1)}%</span>
      </div>`;
    }).join('');
  }
  setText('summary-safety-chart-note', liveSafety
    ? `Live JCS × Manpower Internal • ${formatCount(safetyTotals.done)} dari ${formatCount(safetyTotals.target)} target • ${formatCount(safetyPending)} belum selesai${liveSafety.unmappedCount ? ` • ${liveSafety.unmappedCount} modul belum terpetakan` : ''}.`
    : 'Menunggu data live JCS, Manpower Internal, dan Training Realization.');

  const heAllSummary = getSheetData(source, 'heRecord', 'refreshOperator', 'miningEngineeringOperators');
  const heSplitSummary = splitHeRecords(heAllSummary);
  const operators = heSplitSummary.refresh;
  const completedOperators = operators.filter(row => isRefresherDone(row.refresherStatus || row.status)).length;
  const pendingOperators = Math.max(0, operators.length - completedOperators);
  const operatorRate = operators.length ? (completedOperators / operators.length) * 100 : 0;
  setText('summary-operator-kpi', `${operatorRate.toFixed(1)}% selesai`);
  const heUnclassifiedNote = heSplitSummary.unclassified.length ? ` • Belum terklasifikasi ${formatCount(heSplitSummary.unclassified.length)}` : '';
  setText('summary-operator-kpi-detail', `${formatCount(completedOperators)} selesai • ${formatCount(pendingOperators)} belum • Training HE ${formatCount(heSplitSummary.training.length)} • Assessment HE ${formatCount(heSplitSummary.assessment.length)}${heUnclassifiedNote}`);

  const crewCounts = { A: 0, B: 0, C: 0, D: 0, unknown: 0 };
  const deptCountsSummary = new Map();
  const unitCounts = new Map();
  const unitSource = operators.length ? operators : heAllSummary;
  unitSource.forEach(row => {
    const crew = crewLetter(row.crew);
    if (crew && Object.prototype.hasOwnProperty.call(crewCounts, crew)) crewCounts[crew]++;
    else crewCounts.unknown++;
    const deptName = heCleanText(row.departmentGroup || row.department || row.company) || 'Lainnya';
    deptCountsSummary.set(deptName, (deptCountsSummary.get(deptName) || 0) + 1);
    const unitName = heCleanText(row.unitName || row.unitModel || row.unit) || 'Lainnya';
    unitCounts.set(unitName, (unitCounts.get(unitName) || 0) + 1);
  });
  const crewChart = document.getElementById('summary-operator-crew-chart');
  const crewTitle = document.getElementById('summary-operator-crew-title');
  if (crewChart) {
    const hasCrewSummary = (crewCounts.A + crewCounts.B + crewCounts.C + crewCounts.D) > 0;
    const total = unitSource.length || 1;
    if (hasCrewSummary) {
      if (crewTitle) crewTitle.textContent = 'Distribusi Crew Operator';
      const crewRows = ['A', 'B', 'C', 'D'].map(crew => ({ name: `Crew ${crew}`, count: crewCounts[crew] }));
      if (crewCounts.unknown) crewRows.push({ name: 'Crew tidak tercatat', count: crewCounts.unknown });
      crewChart.innerHTML = crewRows.map(item => `<div class="grid grid-cols-[7rem_1fr_auto] items-center gap-2 font-body-sm text-body-sm">
          <span class="text-on-surface">${item.name}</span>
          <div class="h-4 overflow-hidden rounded bg-surface-container-high" role="progressbar" aria-label="${item.name}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${((item.count / total) * 100).toFixed(1)}">
            <div class="h-full rounded ${item.name === 'Crew tidak tercatat' ? 'bg-outline' : 'bg-secondary'}" style="width:${((item.count / total) * 100).toFixed(1)}%"></div>
          </div>
          <span class="w-14 text-right font-mono text-label-sm text-on-surface">${formatCount(item.count)}</span>
        </div>`).join('');
    } else {
      if (crewTitle) crewTitle.textContent = 'Distribusi Operator per Departemen';
      const topDepts = Array.from(deptCountsSummary.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
      crewChart.innerHTML = topDepts.length
        ? topDepts.map(([name, count]) => `<div class="grid grid-cols-[minmax(7rem,10rem)_1fr_auto] items-center gap-2 font-body-sm text-body-sm">
            <span class="truncate text-on-surface" title="${escHtml(name)}">${escHtml(name)}</span>
            <div class="h-4 overflow-hidden rounded bg-surface-container-high" role="progressbar" aria-label="${escHtml(name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${((count / total) * 100).toFixed(1)}">
              <div class="h-full rounded bg-secondary" style="width:${((count / total) * 100).toFixed(1)}%"></div>
            </div>
            <span class="w-14 text-right font-mono text-label-sm text-on-surface">${formatCount(count)}</span>
          </div>`).join('')
        : '<p class="py-3 text-center font-body-sm text-body-sm text-on-surface-variant">Data operator belum tersedia.</p>';
    }
  }
  const fleetChart = document.getElementById('summary-operator-fleet-chart');
  if (fleetChart) {
    const topUnits = Array.from(unitCounts.entries()).sort((first, second) => second[1] - first[1]).slice(0, 8);
    if (!topUnits.length) {
      fleetChart.innerHTML = '<p class="py-3 text-center font-body-sm text-body-sm text-on-surface-variant">Data unit operator belum tersedia.</p>';
    } else {
      const maxUnit = topUnits[0][1] || 1;
      fleetChart.innerHTML = topUnits.map(([name, count]) => `<div class="grid grid-cols-[minmax(7rem,10rem)_1fr_auto] items-center gap-2 font-body-sm text-body-sm">
        <span class="truncate text-on-surface" title="${escHtml(name)}">${escHtml(name)}</span>
        <div class="h-4 overflow-hidden rounded bg-surface-container-high" role="progressbar" aria-label="${escHtml(name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${((count / maxUnit) * 100).toFixed(1)}">
          <div class="h-full rounded bg-primary" style="width:${((count / maxUnit) * 100).toFixed(1)}%"></div>
        </div>
        <span class="w-12 text-right font-mono text-label-sm text-on-surface">${formatCount(count)}</span>
      </div>`).join('');
    }
  }

  const scheduleRows = Array.isArray(source.schedule) ? source.schedule : [];
  const validTrainingSchedule = scheduleRows.map(row => ({ row, date: parseDateSafe(row.tanggalMulai) }))
    .filter(item => item.date && !/agenda\s*di?\s*luar\s*training/i.test(String(item.row.tipePelatihan || '')));
  const today = new Date();
  const upcomingTraining = validTrainingSchedule.filter(item =>
    item.date >= new Date(today.getFullYear(), today.getMonth(), today.getDate())
  ).length;
  setText('summary-schedule-kpi', `${formatCount(validTrainingSchedule.length)} training`);
  setText('summary-schedule-kpi-detail', `${formatCount(upcomingTraining)} mulai hari ini atau berikutnya • sumber: Schedule`);

  // KPI Aktivitas Trainer untuk Ringkasan Eksekutif
  const trainerRows = Array.isArray(source.trainerActivity) ? source.trainerActivity : [];
  const evalSummaryRows = Array.isArray(source.trainingEvaluation) ? source.trainingEvaluation : [];
  const trainerNames = new Set();
  let totalTrainerHours = 0;
  trainerRows.forEach(r => {
    const name = String(r.instructorName || r.trainerName || r.trainer || r.instructor || '').trim();
    if (name && !['-', '—', '–', '0', 'N/A', 'NA', 'NONE', 'NULL', 'TBA', 'TBD'].includes(name.toUpperCase())) {
      trainerNames.add(name.toLowerCase());
    }
    const rawDur = r.durationHours ?? r.hours ?? r.durasi ?? '';
    const dur = typeof thParseHours === 'function'
      ? (thParseHours(rawDur) || 0)
      : (Number(String(rawDur).replace(',', '.')) || 0);
    totalTrainerHours += dur > 0 ? dur : 0;
  });
  let evalScoreSum = 0, evalScoreCount = 0;
  evalSummaryRows.forEach(r => {
    const sc = parseFloat(String(r.averageRating == null ? '' : r.averageRating).replace(',', '.'));
    if (Number.isFinite(sc) && sc > 0 && sc <= 5) { evalScoreSum += sc; evalScoreCount++; }
  });
  const evalSuffix = evalScoreCount
    ? ` • ★ ${(evalScoreSum / evalScoreCount).toFixed(2)} (${formatCount(evalSummaryRows.length)} eval)`
    : '';
  if (trainerRows.length) {
    setText('summary-trainer-kpi', `${formatCount(trainerRows.length)} sesi`);
    setText('summary-trainer-kpi-detail', `${formatCount(trainerNames.size)} trainer • ${totalTrainerHours > 0 ? `${thFmt(totalTrainerHours)} jam` : 'tercatat'}${evalSuffix}`);
  } else if (evalScoreCount) {
    setText('summary-trainer-kpi', `★ ${(evalScoreSum / evalScoreCount).toFixed(2)}`);
    setText('summary-trainer-kpi-detail', `${formatCount(evalSummaryRows.length)} evaluasi pelatihan`);
  } else {
    setText('summary-trainer-kpi', '—');
    setText('summary-trainer-kpi-detail', 'Menunggu data trainer.');
  }

  renderSummaryScheduleTimeline(scheduleRows);
  if (typeof window.renderSummaryExecutiveScorecard === 'function') {
    try { window.renderSummaryExecutiveScorecard(source); } catch (e) { console.error('Executive Scorecard gagal dirender:', e); }
  }
}

function renderSummaryScheduleTimeline(scheduleRows) {
  const period = summarySchedulePeriod;
  const formatCount = value => Number(value || 0).toLocaleString('id-ID');
  const setText = (id, value) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  };
  document.querySelectorAll('[data-summary-schedule-period]').forEach(button => {
    const active = button.dataset.summarySchedulePeriod === period;
    button.setAttribute('aria-pressed', String(active));
    button.className = 'rounded-md px-3 py-1.5 font-label-sm text-label-sm ' +
      (active ? 'bg-surface-container-lowest font-semibold text-on-surface shadow-sm' : 'text-on-surface-variant hover:bg-surface-container-high');
  });

  const allRows = Array.isArray(scheduleRows) ? scheduleRows : [];
  const parsedRows = allRows.map(row => ({ row, date: parseDateSafe(row.tanggalMulai) }));
  const invalidDateCount = parsedRows.filter(item => !item.date).length;
  const validTraining = parsedRows.filter(item =>
    item.date && !/agenda\s*di?\s*luar\s*training/i.test(String(item.row.tipePelatihan || ''))
  );
  const excludedAgendaCount = parsedRows.filter(item =>
    item.date && /agenda\s*di?\s*luar\s*training/i.test(String(item.row.tipePelatihan || ''))
  ).length;
  setText('summary-schedule-total', `${formatCount(validTraining.length)} training`);

  const chart = document.getElementById('summary-schedule-chart');
  const wkChart = document.getElementById('summary-schedule-weekly-chart');
  if (!validTraining.length) {
    setText('summary-schedule-current-period', '0 training');
    setText('summary-schedule-range', 'Belum tersedia');
    if (chart) chart.innerHTML = '<p class="self-center py-8 font-body-sm text-body-sm text-on-surface-variant">Belum ada training dengan tanggal mulai yang valid.</p>';
    if (wkChart) wkChart.innerHTML = '<p class="py-6 text-center font-body-sm text-body-sm text-on-surface-variant">Belum ada training bertanggal untuk timeline mingguan.</p>';
    setText('summary-schedule-weekly-sub', 'Belum ada training dengan tanggal mulai yang valid.');
    setText('summary-schedule-note', `${formatCount(invalidDateCount)} baris Schedule tanpa tanggal mulai valid.`);
    return;
  }

  const startOfPeriod = date => {
    const value = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    if (period === 'week') value.setDate(value.getDate() - ((value.getDay() + 6) % 7));
    else if (period === 'month') value.setDate(1);
    else value.setMonth(0, 1);
    return value;
  };
  const nextPeriod = date => {
    const value = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    if (period === 'week') value.setDate(value.getDate() + 7);
    else if (period === 'month') value.setMonth(value.getMonth() + 1, 1);
    else value.setFullYear(value.getFullYear() + 1, 0, 1);
    return value;
  };
  const bucketKey = date => period === 'year'
    ? String(date.getFullYear())
    : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}${period === 'week' ? `-${String(date.getDate()).padStart(2, '0')}` : ''}`;
  const monthShort = date => date.toLocaleDateString('id-ID', { month: 'short' });
  const formatDate = date => date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  const periodLabel = date => {
    if (period === 'year') return String(date.getFullYear());
    if (period === 'month') return `${monthShort(date)} ${date.getFullYear()}`;
    const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 6);
    return `${date.getDate()}–${end.getDate()} ${monthShort(date)}`;
  };
  const periodTitle = date => {
    if (period === 'year') return `Tahun ${date.getFullYear()}`;
    if (period === 'month') return date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 6);
    return `${formatDate(date)} – ${formatDate(end)}`;
  };
  const binsByKey = new Map();
  validTraining.forEach(item => {
    const bucket = startOfPeriod(item.date);
    const key = bucketKey(bucket);
    if (!binsByKey.has(key)) binsByKey.set(key, { key, date: bucket, internal: 0, external: 0, other: 0, total: 0 });
    const bin = binsByKey.get(key);
    const type = String(item.row.tipePelatihan || '').trim().toLowerCase();
    if (type.includes('internal')) bin.internal++;
    else if (type.includes('eksternal') || type.includes('external')) bin.external++;
    else bin.other++;
    bin.total++;
  });
  const sortedDates = validTraining.map(item => item.date).sort((first, second) => first - second);
  const firstPeriod = startOfPeriod(sortedDates[0]);
  const lastPeriod = startOfPeriod(sortedDates[sortedDates.length - 1]);
  const bins = [];
  for (let cursor = firstPeriod; cursor <= lastPeriod; cursor = nextPeriod(cursor)) {
    const key = bucketKey(cursor);
    bins.push(binsByKey.get(key) || { key, date: new Date(cursor), internal: 0, external: 0, other: 0, total: 0 });
  }
  const currentKey = bucketKey(startOfPeriod(new Date()));
  const currentBin = binsByKey.get(currentKey);
  setText('summary-schedule-current-period', `${formatCount(currentBin ? currentBin.total : 0)} training • ${periodLabel(startOfPeriod(new Date()))}`);
  setText('summary-schedule-range', `${formatDate(sortedDates[0])} – ${formatDate(sortedDates[sortedDates.length - 1])}`);

  if (chart) {
    const maxTotal = Math.max(...bins.map(bin => bin.total), 1);
    chart.innerHTML = bins.map(bin => {
      const height = bin.total ? Math.max(4, (bin.total / maxTotal) * 100) : 1;
      const title = `${periodTitle(bin.date)} • ${formatCount(bin.total)} training (Internal ${formatCount(bin.internal)}, Eksternal ${formatCount(bin.external)}, Tipe lain ${formatCount(bin.other)})`;
      const internalHeight = bin.total ? (bin.internal / bin.total) * 100 : 0;
      const externalHeight = bin.total ? (bin.external / bin.total) * 100 : 0;
      const otherHeight = bin.total ? (bin.other / bin.total) * 100 : 0;
      return `<div class="flex w-14 shrink-0 flex-col items-center gap-1" title="${escHtml(title)}" aria-label="${escHtml(title)}">
        <span class="font-mono text-label-sm font-semibold text-on-surface">${formatCount(bin.total)}</span>
        <div class="flex h-36 w-10 items-end rounded bg-surface-container-low p-0.5">
          <div class="flex w-full flex-col-reverse overflow-hidden rounded" style="height:${height.toFixed(1)}%">
            <div class="w-full bg-primary" style="height:${internalHeight.toFixed(1)}%"></div>
            <div class="w-full bg-secondary" style="height:${externalHeight.toFixed(1)}%"></div>
            <div class="w-full bg-outline" style="height:${otherHeight.toFixed(1)}%"></div>
          </div>
        </div>
        <span class="whitespace-nowrap font-label-sm text-label-sm text-on-surface-variant">${periodLabel(bin.date)}</span>
      </div>`;
    }).join('');
  }
  if (wkChart && window.LndWeeklyTimeline) {
    const schedYr = (typeof window !== 'undefined' && window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL')
      ? String(window.GLOBAL_YEAR_FILTER)
      : '';
    const schedTl = window.LndWeeklyTimeline.buildCountTimeline({
      items: validTraining,
      getDate: item => item.date,
      getValues: item => {
        const type = String(item.row.tipePelatihan || '').trim().toLowerCase();
        if (type.includes('internal')) return [1, 0, 0];
        if (type.includes('eksternal') || type.includes('external')) return [0, 1, 0];
        return [0, 0, 1];
      },
      series: [
        { key: 'internal', label: 'Internal', color: '#243B53' },
        { key: 'external', label: 'Eksternal', color: '#9A7B3E' },
        { key: 'other', label: 'Tipe lain', color: '#7B8794' }
      ],
      unitLabel: 'training',
      showPct: false,
      yearFilter: schedYr
    });
    wkChart.innerHTML = window.LndWeeklyTimeline.renderSvg(schedTl, {
      ariaLabel: 'Timeline Lengkap Schedule Per Minggu (Minggu · Bulan · Tahun)',
      emptyText: 'Belum ada data jadwal training bertanggal.'
    });
    setText('summary-schedule-weekly-sub', window.LndWeeklyTimeline.summaryText(schedTl, { emptyText: 'Belum ada data jadwal training bertanggal.' }));
  }
  setText('summary-schedule-note', `${bins.length.toLocaleString('id-ID')} periode ditampilkan. ${formatCount(excludedAgendaCount)} agenda di luar training dikecualikan; ${formatCount(invalidDateCount)} baris tidak dihitung karena tanggal mulai tidak valid.`);
}

window.setSummarySchedulePeriod = period => {
  if (!['week', 'month', 'year'].includes(period)) {
    console.error(`Periode timeline Schedule tidak valid: ${period}`);
    return;
  }
  summarySchedulePeriod = period;
  renderSummaryScheduleTimeline(window.EXCEL_DATA && window.EXCEL_DATA.schedule);
};

let activeTrainingMatrixTab = 'safety';
let trainingMatrixSearch = '';
let trainingMatrixPage = 1;
const TRAINING_MATRIX_PAGE_SIZE = 50;
let activeComplianceWorkArea = 'ALL';
let activeComplianceLevels = new Set();
let complianceKnownLevelKeys = [];
let complianceScopeMeta = {
  workAreaKey: 'ALL', workAreaLabel: '', hasWorkAreaCol: false,
  levelKeys: [], levelLabels: [], total: 0, filtered: 0
};
const SCOPE_VALUE_PLACEHOLDERS = new Set(['', '-', '—', '–', '0', 'n/a', 'na', 'none', 'null', 'tba', 'tbd']);

function normalizeScopedValue(raw) {
  const label = String(raw == null ? '' : raw).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  const key = label.toLowerCase();
  if (!key || SCOPE_VALUE_PLACEHOLDERS.has(key)) return { key: '', label: '' };
  return { key, label };
}

function complianceLevelRank(label) {
  const s = String(label || '').toLowerCase();
  if (/non[\s-]*staff|operator|helper|kru|crew/.test(s)) return 1;
  if (/officer|staff/.test(s)) return 2;
  if (/supervisor|\bspv\b|foreman|lead/.test(s)) return 3;
  if (/superintendent|\bsupt\b|\bsi\b/.test(s)) return 4;
  if (/asst.*manager|assistant.*manager/.test(s)) return 5;
  if (/manager|\bmgr\b/.test(s)) return 6;
  if (/\bgm\b|general manager|exec|director|direktur/.test(s)) return 7;
  return 8;
}

function getComplianceScopeSuffix(meta) {
  const m = meta || complianceScopeMeta;
  const parts = [];
  if (m.workAreaKey && m.workAreaKey !== 'ALL') parts.push(`Work Area: ${m.workAreaLabel}`);
  if (m.levelLabels && m.levelLabels.length) parts.push(`Level: ${m.levelLabels.join(', ')}`);
  return parts.length ? ` • ${parts.join(' • ')}` : '';
}

function refreshComplianceScopeView() {
  if (typeof window.__applyComplianceScopeFilters === 'function') {
    window.__applyComplianceScopeFilters();
  }
  renderTrainingMatrixTab(activeTrainingMatrixTab, window.EXCEL_DATA || {});
}

window.setComplianceWorkArea = value => {
  activeComplianceWorkArea = String(value || 'ALL');
  refreshComplianceScopeView();
};

window.toggleComplianceLevel = key => {
  const k = String(key || 'ALL');
  if (k === 'ALL') {
    activeComplianceLevels.clear();
  } else {
    if (activeComplianceLevels.has(k)) activeComplianceLevels.delete(k);
    else activeComplianceLevels.add(k);
    if (complianceKnownLevelKeys.length > 0 && activeComplianceLevels.size >= complianceKnownLevelKeys.length) {
      activeComplianceLevels.clear();
    }
  }
  refreshComplianceScopeView();
};

window.resetComplianceScopeFilters = () => {
  activeComplianceWorkArea = 'ALL';
  activeComplianceLevels.clear();
  refreshComplianceScopeView();
};

function renderTrainingMatrixTab(tab, data) {
  const summary = document.getElementById('training-matrix-summary');
  const note = document.getElementById('training-matrix-note');
  const badge = document.getElementById('training-matrix-source-badge');
  const thead = document.getElementById('training-matrix-thead');
  const tbody = document.getElementById('training-matrix-tbody');
  const tfoot = document.getElementById('training-matrix-tfoot');
  const searchInput = document.getElementById('training-matrix-search');
  if (!summary || !note || !badge || !thead || !tbody || !tfoot) return;

  activeTrainingMatrixTab = ['safety', 'all'].includes(tab) ? tab : 'safety';
  const rateLegend = document.getElementById('training-matrix-rate-legend');
  if (rateLegend) rateLegend.classList.remove('hidden');
  document.querySelectorAll('[data-training-matrix-tab]').forEach(button => {
    const active = button.getAttribute('data-training-matrix-tab') === activeTrainingMatrixTab;
    button.setAttribute('aria-selected', String(active));
    button.className = 'training-matrix-tab rounded px-3 py-1.5 font-sans text-xs ' +
      (active ? 'font-semibold bg-neutral-900 text-white' : 'font-medium text-on-surface-variant hover:bg-surface-container-high');
  });

  const formatCount = value => Number(value || 0).toLocaleString('id-ID');
  const summaryCard = (label, value, valueClass, cardClass, labelClass) =>
    `<div class="rounded p-space-sm ${cardClass || 'bg-surface-container-low'}"><div class="font-label-sm text-label-sm uppercase ${labelClass || 'text-on-surface-variant'}">${label}</div><div class="font-headline-md text-headline-md font-bold ${valueClass || 'text-on-surface'} mt-1">${value}</div></div>`;
  const completionRateClass = value => value >= 75
    ? 'bg-[#ECF6F2] text-[#1E5643]'
    : value >= 50
      ? 'bg-[#FBF5E8] text-[#6E4B15]'
      : value >= 35
        ? 'bg-[#FDF3EC] text-[#7C431C]'
        : 'bg-[#FDF2F2] text-[#7D2D2D]';
  const completionRateBadge = value => value == null
    ? '—'
    : `<span class="inline-flex min-w-[3.75rem] justify-center rounded px-2 py-0.5 font-semibold ${completionRateClass(value)}">${value.toFixed(1)}%</span>`;
  const showExtra = Boolean(showComplianceExtraColumns);
  summary.className = `grid grid-cols-2 ${showExtra ? 'sm:grid-cols-3 lg:grid-cols-6' : 'sm:grid-cols-4'} gap-space-sm mt-space-md`;
  const headers = [
    { label: 'No', cls: '' },
    { label: 'Kode Training', cls: '' },
    { label: 'Judul Training', cls: '' },
    { label: 'Executor', cls: '' },
    { label: 'Category', cls: '' },
    { label: 'Total Wajib Ikut', cls: 'text-right' },
    { label: 'Sudah Selesai', cls: 'text-right' },
    { label: 'Belum Selesai', cls: 'text-right' },
    { label: '% Selesai Wajib', cls: 'text-right', title: 'Persentase dihitung khusus dari kewajiban JCS: Sudah Selesai ÷ Total Wajib Ikut × 100%' },
    ...(showExtra ? [
      { label: 'Selesai Lainnya', cls: 'text-right bg-[#EAEFF5] text-[#364D66]', title: 'Sudah selesai mengikuti pelatihan di luar target wajib tab ini (Non-Mandatory atau di luar JCS jabatan/level)' },
      { label: '% Lainnya', cls: 'text-right bg-[#EAEFF5] text-[#364D66]', title: 'Rumus: Selesai Lainnya ÷ (Total Wajib Ikut + Selesai Lainnya) × 100%' },
      { label: 'Total Selesai', cls: 'text-right bg-[#E6F2EE] text-[#235F4B]', title: 'Gabungan Sudah Selesai Wajib + Selesai Lainnya' },
      { label: '% Total Selesai', cls: 'text-right bg-[#E6F2EE] text-[#235F4B]', title: 'Rumus: Total Selesai ÷ (Total Wajib Ikut + Selesai Lainnya) × 100%' }
    ] : [])
  ];
  thead.innerHTML = '<tr>' + headers.map(header =>
    `<th scope="col" class="py-2 px-3 ${header.cls}"${header.title ? ` title="${escHtml(header.title)}"` : ''}>${header.label}</th>`
  ).join('') + '</tr>';

  const liveMatrix = window.TRAINING_MATRIX_LIVE_ROWS?.[activeTrainingMatrixTab];
  let rows = liveMatrix
    ? liveMatrix.rows.slice()
    : (activeTrainingMatrixTab === 'safety' ? TRAINING_MATRIX_INTERNAL.filter(row => row.safety) : TRAINING_MATRIX_INTERNAL.slice())
      .map(row => ({ ...row, target: null, done: null, pending: null, extraDone: 0, actualDone: 0, percent: null }));
  rows = rows.map(row => ({ ...row, executor: 'Internal' }));
  const totals = rows.reduce((sum, row) => ({
    target: sum.target + (row.target || 0),
    done: sum.done + (row.done || 0),
    pending: sum.pending + (row.pending || 0),
    extraDone: sum.extraDone + (row.extraDone || 0),
    actualDone: sum.actualDone + (row.actualDone != null ? row.actualDone : ((row.done || 0) + (row.extraDone || 0)))
  }), { target: 0, done: 0, pending: 0, extraDone: 0, actualDone: 0 });
  const totalRates = calcComplianceRates(totals.target, totals.done, totals.extraDone, totals.actualDone);
  const summaryCards = [
    summaryCard('% Selesai Wajib', formatCompliancePct(totalRates.mandatoryPct)),
    summaryCard('Sudah Selesai', formatCount(totals.done), 'text-on-tertiary-container'),
    summaryCard('Belum Selesai', formatCount(totals.pending), 'text-error'),
    summaryCard('Total Wajib Ikut', formatCount(totals.target)),
    ...(showExtra ? [
      summaryCard('Selesai Lainnya', `${formatCount(totals.extraDone)} <span class="text-xs font-semibold text-[#4B6584] ml-1">(${formatCompliancePct(totalRates.extraPct)})</span>`, 'text-[#364D66]', 'bg-[#F2F5F9] border border-[#D4DDE8]', 'text-[#4B6584]'),
      summaryCard('Total Selesai Aktual', `${formatCount(totals.actualDone)} <span class="text-xs font-semibold text-[#2E7D62] ml-1">(${formatCompliancePct(totalRates.actualPct)})</span>`, 'text-[#235F4B]', 'bg-[#EEF6F3] border border-[#CBE3D8]', 'text-[#235F4B]')
    ] : [])
  ];
  if (activeTrainingMatrixTab === 'safety') {
    const additionalSafetyRows = TRAINING_MATRIX_INTERNAL.filter(row =>
      !row.safety && /safety mandatory/i.test(row.category)
    );
    note.textContent = liveMatrix
      ? `Data live JCS × Manpower Internal × Training Realization: ${liveMatrix.mappedCount} dari ${rows.length} modul terpetakan ke kompetensi JCS Mandatory${liveMatrix.unmappedCount ? `; ${liveMatrix.unmappedCount} modul belum terpetakan ditampilkan "—" dan tidak masuk %` : ''}. Kolom "Selesai Lainnya" menampilkan realisasi selesai Non-Mandatory/di luar JCS secara terpisah (tanpa mengubah % Selesai wajib). Tab All juga memuat ${additionalSafetyRows.length} baris berkategori Safety Mandatory di luar daftar 18 modul ini.`
      : 'Menunggu data live JCS, Manpower Internal, dan Training Realization.';
    badge.textContent = 'Internal · 18 Safety Mandatory · Live';
  } else {
    const extraJcsNote = window.JCS_EXTRA_TOPIC_COUNT > 0
      ? ` Selain ${rows.length} modul ini, terdapat ${window.JCS_EXTRA_TOPIC_COUNT} topik JCS spesifik lain yang terpantau di Matriks Karyawan.`
      : '';
    note.textContent = liveMatrix
      ? `Data live JCS × Manpower Internal × Training Realization: ${liveMatrix.mappedCount} dari ${rows.length} training terpetakan${liveMatrix.unmappedCount ? `; ${liveMatrix.unmappedCount} belum terpetakan ditampilkan "—" dan tidak masuk %` : ''}. Persentase = Sudah Selesai ÷ Total Wajib Ikut; kolom "Selesai Lainnya" menghitung peserta selesai di luar JCS jabatan/level.${extraJcsNote}`
      : 'Menunggu data live JCS, Manpower Internal, dan Training Realization.';
    badge.textContent = 'Internal · All Matrix · Live';
  }

  summary.innerHTML = summaryCards.join('');
  if (searchInput && searchInput.value !== trainingMatrixSearch) searchInput.value = trainingMatrixSearch;
  const normalizedSearch = trainingMatrixSearch.trim().toLocaleLowerCase('id-ID');
  const filteredRows = normalizedSearch
    ? rows.filter(row => [row.code, row.title, row.category].some(value =>
      String(value || '').toLocaleLowerCase('id-ID').includes(normalizedSearch)
    ))
    : rows;
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / TRAINING_MATRIX_PAGE_SIZE));
  trainingMatrixPage = Math.min(Math.max(1, trainingMatrixPage), totalPages);
  const startIndex = (trainingMatrixPage - 1) * TRAINING_MATRIX_PAGE_SIZE;
  const pageRows = filteredRows.slice(startIndex, startIndex + TRAINING_MATRIX_PAGE_SIZE);
  const colSpanCount = showExtra ? 13 : 9;
  tbody.innerHTML = pageRows.length
    ? pageRows.map(row => {
      const rowRates = calcComplianceRates(row.target, row.done, row.extraDone, row.actualDone);
      const extraCells = !showExtra ? '' : `
        <td class="py-2 px-3 text-right font-mono bg-[#F4F7FA] text-[#364D66] tabular-nums" title="Selesai Non-Mandatory / Di Luar JCS">${formatCount(row.extraDone || 0)}</td>
        <td class="py-2 px-3 text-right font-mono bg-[#F4F7FA] text-[#364D66] tabular-nums" title="% Lainnya = Selesai Lainnya ÷ (Total Wajib Ikut + Selesai Lainnya)">${formatCompliancePct(rowRates.extraPct)}</td>
        <td class="py-2 px-3 text-right font-mono font-semibold bg-[#F0F7F4] text-[#235F4B] tabular-nums" title="Total Selesai Aktual = Sudah Selesai + Selesai Lainnya">${formatCount(rowRates.actualDone)}</td>
        <td class="py-2 px-3 text-right font-mono font-semibold bg-[#F0F7F4] text-[#235F4B] tabular-nums" title="% Total Selesai = Total Selesai ÷ (Total Wajib Ikut + Selesai Lainnya)">${formatCompliancePct(rowRates.actualPct)}</td>`;
      return `<tr class="hover:bg-surface-container-low">
        <td class="py-2 px-3">${esc(row.no)}</td>
        <td class="py-2 px-3 whitespace-nowrap">${esc(row.code || '-')}</td>
        <td class="py-2 px-3">${esc(row.title || '-')}</td>
        <td class="py-2 px-3">${esc(row.executor || '-')}</td>
        <td class="py-2 px-3">${esc(row.category || '-')}</td>
        <td class="py-2 px-3 text-right">${row.target == null ? '—' : formatCount(row.target)}</td>
        <td class="py-2 px-3 text-right">${row.done == null ? '—' : formatCount(row.done)}</td>
        <td class="py-2 px-3 text-right">${row.pending == null ? '—' : formatCount(row.pending)}</td>
        <td class="py-2 px-3 text-right">${completionRateBadge(row.percent)}</td>
        ${extraCells}
      </tr>`;
    }).join('')
    : `<tr><td class="py-6 px-3 text-center text-on-surface-variant" colspan="${colSpanCount}">${normalizedSearch ? `Tidak ada kursus/training yang cocok dengan "${esc(trainingMatrixSearch)}".` : 'Belum ada data pada sumber yang dimuat.'}</td></tr>`;

  const filteredTotals = filteredRows.reduce((sum, row) => ({
    target: sum.target + (row.target || 0),
    done: sum.done + (row.done || 0),
    pending: sum.pending + (row.pending || 0),
    extraDone: sum.extraDone + (row.extraDone || 0),
    actualDone: sum.actualDone + (row.actualDone != null ? row.actualDone : ((row.done || 0) + (row.extraDone || 0)))
  }), { target: 0, done: 0, pending: 0, extraDone: 0, actualDone: 0 });
  const totalLabel = normalizedSearch
    ? `Subtotal hasil (${filteredRows.length} dari ${rows.length})`
    : `Total (${rows.length} training)`;
  const footRates = calcComplianceRates(filteredTotals.target, filteredTotals.done, filteredTotals.extraDone, filteredTotals.actualDone);
  const footExtraCells = !showExtra ? '' : `
    <td class="py-2 px-3 text-right font-mono bg-[#EAEFF5] text-[#364D66] tabular-nums">${formatCount(filteredTotals.extraDone)}</td>
    <td class="py-2 px-3 text-right font-mono bg-[#EAEFF5] text-[#364D66] tabular-nums">${formatCompliancePct(footRates.extraPct)}</td>
    <td class="py-2 px-3 text-right font-mono font-semibold bg-[#E6F2EE] text-[#235F4B] tabular-nums">${formatCount(filteredTotals.actualDone)}</td>
    <td class="py-2 px-3 text-right font-mono font-semibold bg-[#E6F2EE] text-[#235F4B] tabular-nums">${formatCompliancePct(footRates.actualPct)}</td>`;
  tfoot.innerHTML = `<tr><td class="py-2 px-3" colspan="5">${totalLabel}</td>
    <td class="py-2 px-3 text-right">${formatCount(filteredTotals.target)}</td>
    <td class="py-2 px-3 text-right">${formatCount(filteredTotals.done)}</td>
    <td class="py-2 px-3 text-right">${formatCount(filteredTotals.pending)}</td>
    <td class="py-2 px-3 text-right">${completionRateBadge(footRates.mandatoryPct)}</td>
    ${footExtraCells}</tr>`;
  applyComplianceExtraVisibility();
  const resultCount = document.getElementById('training-matrix-result-count');
  if (resultCount) {
    resultCount.textContent = normalizedSearch
      ? `${filteredRows.length.toLocaleString('id-ID')} dari ${rows.length.toLocaleString('id-ID')} hasil cocok`
      : `${rows.length.toLocaleString('id-ID')} kursus/training`;
  }
  const paginationInfo = document.getElementById('training-matrix-pagination-info');
  if (paginationInfo) {
    const firstItem = filteredRows.length ? startIndex + 1 : 0;
    const lastItem = Math.min(startIndex + TRAINING_MATRIX_PAGE_SIZE, filteredRows.length);
    paginationInfo.textContent = filteredRows.length
      ? `Menampilkan ${firstItem.toLocaleString('id-ID')}–${lastItem.toLocaleString('id-ID')} dari ${filteredRows.length.toLocaleString('id-ID')} hasil • Halaman ${trainingMatrixPage} dari ${totalPages}`
      : `Tidak ada hasil • 0 dari ${rows.length.toLocaleString('id-ID')} kursus/training`;
  }
  const previousButton = document.getElementById('training-matrix-prev');
  const nextButton = document.getElementById('training-matrix-next');
  if (previousButton) previousButton.disabled = trainingMatrixPage <= 1;
  if (nextButton) nextButton.disabled = trainingMatrixPage >= totalPages;
  syncComplianceAnalyticsToTrainingMatrix(activeTrainingMatrixTab, rows, totals);
}

function updateComplianceChipCounts() {
  const rows = document.querySelectorAll('#compliance-table-body .compliance-row');
  const cc = { ALL: rows.length, kritis: 0, moderat: 0, aman: 0, unmapped: 0 };
  rows.forEach(r => { const s = r.getAttribute('data-status'); if (cc[s] !== undefined) cc[s]++; });
  document.querySelectorAll('[data-chip-count]').forEach(e => { e.textContent = '(' + cc[e.getAttribute('data-chip-count')] + ')'; });
}
window.updateComplianceChipCounts = updateComplianceChipCounts;

function renderComplianceDeptScope(scope) {
  if (!scope || !scope.deptStats) return;
  const ds = scope.deptStats;
  const shared = scope.shared && scope.shared.total > 0 ? scope.shared : null;
  const fmt = n => Number(n || 0).toLocaleString('id-ID');
  const titleB = document.getElementById('compliance-benchmark-title');
  const titleA = document.getElementById('compliance-audit-title');
  const srcA = document.getElementById('compliance-audit-source');
  if (titleB) titleB.textContent = 'Kepatuhan per Departemen (%)' + (scope.label ? ' — ' + scope.label : '');
  if (titleA) titleA.textContent = 'Tabel Audit Departemen' + (scope.label ? ' — ' + scope.label : '');
  if (srcA) {
    if (srcA.dataset.orig === undefined) srcA.dataset.orig = srcA.innerHTML;
    srcA.innerHTML = scope.source ? 'Sumber data live: <span class="font-semibold text-on-surface">' + scope.source + '</span>' : srcA.dataset.orig;
  }
  const isAllMixedMode = scope.tab === 'all' && window.COMPLIANCE_MODE !== 'mandatory';
  const setHeaderLabel = (thId, text) => {
    const span = document.querySelector(`#${thId} span`);
    if (span) span.textContent = text;
  };
  setHeaderLabel('sort-th-done', isAllMixedMode ? '# Done' : '# Done (D-M)');
  setHeaderLabel('sort-th-pending', isAllMixedMode ? '# Not Yet' : '# Not Yet (M)');
  setHeaderLabel('sort-th-total', isAllMixedMode ? 'Total Terpetakan' : 'Total Mandatory');
  setHeaderLabel('sort-th-extra', isAllMixedMode ? 'Selesai Luar JCS' : 'Selesai Lainnya');

  const bars = document.getElementById('compliance-benchmark-bars');
  if (bars) {
    const mid = Math.ceil(DEPT_DEFINITIONS.length / 2);
    const group = depts => depts.map(d => {
      const s = ds[d.key] || { total: 0, done: 0 };
      const has = s.total > 0;
      const p = has ? (s.done / s.total) * 100 : 0;
      const diff = (p - BASELINE).toFixed(1);
      const above = p >= BASELINE;
      const barColor = !has ? 'bg-outline' : (p >= 80.0 ? 'bg-success' : (p >= 60.0 ? 'bg-secondary' : 'bg-error'));
      const diffClass = !has ? 'text-outline' : (above ? 'text-success' : 'text-error');
      const diffSign = above ? '(+' + diff + '%)' : '(' + diff + '%)';
      const safeDeptArg = JSON.stringify(d.shortName || d.name).replace(/"/g, '&quot;');
      return '<div class="ds-clickable-row flex flex-col gap-1" role="button" tabindex="0" onclick="filterComplianceByDept(' + safeDeptArg + ')" title="Klik untuk memfilter Tabel Audit ke departemen ' + escHtml(d.shortName || d.name) + '">'
        + '<div class="flex items-center justify-between font-body-sm text-body-sm">'
        + '<span class="font-medium text-on-surface">' + (d.shortName || d.name) + '</span>'
        + '<span class="font-mono font-semibold text-on-surface">' + (has ? p.toFixed(1) + '%' : '—') + ' <span class="' + diffClass + ' text-label-sm">' + (has ? diffSign : 'Tanpa target') + '</span></span></div>'
        + '<div class="w-full h-2.5 rounded-sm bg-surface-container overflow-hidden relative">'
        + (has ? '<div class="absolute top-0 bottom-0 w-0.5 bg-outline z-10" style="left:' + BASELINE + '%" title="Baseline ' + BASELINE.toFixed(1) + '%"></div>' : '')
        + '<div class="h-full ' + barColor + ' rounded-sm transition-all duration-300" style="width: ' + Math.min(100, p) + '%;"></div></div></div>';
    }).join('');
    bars.innerHTML = '<div class="flex flex-col gap-space-sm">' + group(DEPT_DEFINITIONS.slice(0, mid)) + '</div>'
      + '<div class="flex flex-col gap-space-sm">' + group(DEPT_DEFINITIONS.slice(mid)) + '</div>';
  }

  const tbody = document.getElementById('compliance-table-body');
  if (tbody) {
    let tDone = 0, tTotal = 0, tExtra = 0;
    const extraHiddenCls = showComplianceExtraColumns ? '' : ' hidden';
    const extraCell = (v, cls) => '<td class="py-2.5 px-space-md text-right font-mono font-medium ' + cls + extraHiddenCls + ' border-r border-slate-200" data-extra-col="1">' + v + '</td>';
    const rows = DEPT_DEFINITIONS.slice().sort((a, b) => (a.shortName || a.name).localeCompare(b.shortName || b.name, 'id-ID', { sensitivity: 'base' })).map(d => {
      const s = ds[d.key] || { total: 0, done: 0, extraDone: 0 };
      const has = s.total > 0;
      const pending = Math.max(0, (s.total || 0) - (s.done || 0));
      const p = has ? (s.done / s.total) * 100 : 0;
      const extra = s.extraDone || 0;
      const actualDone = s.actualDone != null ? s.actualDone : ((s.done || 0) + extra);
      const rowRates = calcComplianceRates(s.total, s.done, extra, actualDone);
      tDone += s.done || 0; tTotal += s.total || 0; tExtra += extra;
      const statusType = !has ? 'unmapped' : (p >= 50.0 ? 'aman' : (p >= 40.0 ? 'moderat' : 'kritis'));
      const statusCell = !has
        ? '<td class="py-2.5 px-space-md text-center text-outline font-medium text-xs" title="Tidak ada target modul terpetakan">-</td>'
        : (p >= 50.0
          ? '<td class="py-2.5 px-space-md text-center bg-[#ECF6F2] text-[#1E5643] font-semibold text-xs" title="Tingkat Kepatuhan Tinggi (≥ 50.0%)">High</td>'
          : (p >= 40.0
            ? '<td class="py-2.5 px-space-md text-center bg-[#FBF5E8] text-[#6E4B15] font-semibold text-xs" title="Tingkat Kepatuhan Sedang (40.0% – 49.9%)">Medium</td>'
            : '<td class="py-2.5 px-space-md text-center bg-[#FDF2F2] text-[#7D2D2D] font-semibold text-xs" title="Tingkat Kepatuhan Rendah (< 40.0%)">Low</td>'));
      const cell = (v, extraCls) => '<td class="py-2.5 px-space-md text-right font-mono font-medium ' + (extraCls || 'text-on-surface') + ' border-r border-outline-variant">' + v + '</td>';
      const safeDeptKey = JSON.stringify(d.key).replace(/"/g, '&quot;');
      return '<tr class="compliance-row hover:bg-surface-container-low transition-colors border-b border-outline-variant" data-category="' + d.cat + '" data-dept="' + (d.shortName || d.name).toLowerCase() + '" data-status="' + statusType + '" data-done="' + (s.done || 0) + '" data-pending="' + pending + '" data-total="' + (s.total || 0) + '" data-extra="' + extra + '" data-actual="' + actualDone + '">'
        + '<td class="py-2.5 px-space-md font-medium text-on-surface border-r border-outline-variant"><button type="button" class="ds-dept-link dept-title" onclick="jumpToEmpMatrixDept(' + safeDeptKey + ')" title="Buka Matriks Kompetensi departemen ' + escHtml(d.name) + '">' + (d.shortName || d.name) + '</button></td>'
        + cell(fmt(s.done))
        + cell(fmt(pending))
        + cell(fmt(s.total))
        + cell(formatCompliancePct(rowRates.mandatoryPct))
        + extraCell(fmt(extra), 'bg-[#F4F7FA] text-[#364D66]')
        + extraCell(formatCompliancePct(rowRates.extraPct), 'bg-[#F4F7FA] text-[#364D66]')
        + extraCell(fmt(actualDone), 'bg-[#F0F7F4] text-[#235F4B] font-semibold')
        + extraCell(formatCompliancePct(rowRates.actualPct), 'bg-[#F0F7F4] text-[#235F4B] font-semibold')
        + statusCell + '</tr>';
    }).join('');
    let sharedRow = '';
    if (shared) {
      const shExtra = shared.extraDone || 0;
      const shActual = shared.actualDone != null ? shared.actualDone : (shared.done + shExtra);
      const shRates = calcComplianceRates(shared.total, shared.done, shExtra, shActual);
      tDone += shared.done; tTotal += shared.total; tExtra += shExtra;
      const sharedPct = shared.total > 0 ? (shared.done / shared.total) * 100 : 0;
      const sharedStatus = shared.total <= 0 ? 'unmapped' : (sharedPct >= 50.0 ? 'aman' : (sharedPct >= 40.0 ? 'moderat' : 'kritis'));
      sharedRow = '<tr class="compliance-row hover:bg-surface-container-low transition-colors border-b border-outline-variant" data-category="support" data-dept="site shared & cross-divisional" data-status="' + sharedStatus + '" data-done="' + (shared.done || 0) + '" data-pending="' + (shared.pending || 0) + '" data-total="' + (shared.total || 0) + '" data-extra="' + shExtra + '" data-actual="' + shActual + '">'
        + '<td class="py-2.5 px-space-md font-medium border-r border-outline-variant"><span class="dept-title">Site Shared & Cross-Divisional Modules</span></td>'
        + '<td class="py-2.5 px-space-md text-right font-mono font-medium border-r border-outline-variant">' + fmt(shared.done) + '</td>'
        + '<td class="py-2.5 px-space-md text-right font-mono font-medium border-r border-outline-variant">' + fmt(shared.pending) + '</td>'
        + '<td class="py-2.5 px-space-md text-right font-mono font-medium border-r border-outline-variant">' + fmt(shared.total) + '</td>'
        + '<td class="py-2.5 px-space-md text-right font-mono font-medium border-r border-outline-variant">' + formatCompliancePct(shRates.mandatoryPct) + '</td>'
        + extraCell(fmt(shExtra), 'bg-[#F4F7FA] text-[#364D66]')
        + extraCell(formatCompliancePct(shRates.extraPct), 'bg-[#F4F7FA] text-[#364D66]')
        + extraCell(fmt(shActual), 'bg-[#F0F7F4] text-[#235F4B] font-semibold')
        + extraCell(formatCompliancePct(shRates.actualPct), 'bg-[#F0F7F4] text-[#235F4B] font-semibold')
        + '<td class="py-2.5 px-space-md text-center bg-surface-container text-on-surface-variant font-semibold text-xs uppercase">Shared</td></tr>';
    }
    const empty = '<tr class="hidden" id="compliance-empty-state"><td class="py-8 px-space-md text-center bg-surface-container-low" colspan="' + (showComplianceExtraColumns ? 10 : 6) + '"><div class="flex flex-col items-center justify-center gap-2 py-4"><span class="material-symbols-outlined text-outline text-[36px]">search_off</span><span class="font-headline-sm text-headline-sm text-on-surface">Tidak ada data yang cocok</span><button class="mt-2 px-space-md py-1.5 rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold hover:bg-secondary transition-colors" onclick="resetComplianceFilters()" type="button">Reset Semua Filter</button></div></td></tr>';
    tbody.innerHTML = rows + sharedRow + empty;
    const totalRates = calcComplianceRates(tTotal, tDone, tExtra, tDone + tExtra);
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('foot-done', fmt(tDone));
    set('foot-pending', fmt(Math.max(0, tTotal - tDone)));
    set('foot-total', fmt(tTotal));
    set('foot-rate', formatCompliancePct(totalRates.mandatoryPct));
    set('foot-extra', fmt(tExtra));
    set('foot-extra-rate', formatCompliancePct(totalRates.extraPct));
    set('foot-actual-done', fmt(tDone + tExtra));
    set('foot-actual-rate', formatCompliancePct(totalRates.actualPct));
    applyComplianceExtraVisibility();
    updateComplianceChipCounts();
    if (typeof window.applyComplianceFilters === 'function') window.applyComplianceFilters();
  }
}
window.renderComplianceDeptScope = renderComplianceDeptScope;

function buildLndCumulativeTrendData(src, opts) {
  if (!src || !src.target || !Array.isArray(src.events) || !src.events.length) return null;
  const o = opts || {};
  const first = new Date(src.events[0]);
  const now = new Date();
  const activeYearNum = o.yearFilter
    ? parseInt(o.yearFilter, 10)
    : ((window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL') ? parseInt(window.GLOBAL_YEAR_FILTER, 10) : null);
  const lastMonth = (activeYearNum && Number.isFinite(activeYearNum))
    ? (activeYearNum === now.getFullYear() ? new Date(now.getFullYear(), now.getMonth(), 1) : new Date(activeYearNum, 11, 1))
    : new Date(now.getFullYear(), now.getMonth(), 1);
  let cursor = (activeYearNum && Number.isFinite(activeYearNum))
    ? new Date(activeYearNum, 0, 1)
    : new Date(first.getFullYear(), first.getMonth(), 1);
  const points = [];
  let k = 0;
  while (cursor <= lastMonth) {
    const monthEnd = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1).getTime();
    while (k < src.events.length && src.events[k] < monthEnd) k++;
    const pct = Math.max(0, Math.min(100, (k / src.target) * 100));
    points.push({ date: new Date(cursor), count: k, pct });
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }
  const maxPts = Number(o.maxPoints || 24);
  const trimmed = points.length > maxPts;
  const shown = trimmed ? points.slice(points.length - maxPts) : points;
  return { shown, trimmed, maxPts, target: src.target, undated: src.undated || 0, last: shown[shown.length - 1] };
}

function renderLndCumulativeTrendSvg(src, opts) {
  const o = opts || {};
  const data = buildLndCumulativeTrendData(src, o);
  if (!data || !data.shown.length) return '';
  const fmtN = v => Number(v || 0).toLocaleString('id-ID');
  const shown = data.shown;
  const n = shown.length;
  const W = Number(o.width || 1000);
  const H = Number(o.height || 310);
  const ml = 56, mr = 40, mt = 34, mb = 44;
  const iw = W - ml - mr, ih = H - mt - mb;
  const xAt = i => ml + (n === 1 ? iw / 2 : (i * iw) / (n - 1));
  const yAt = pct => mt + (1 - Math.max(0, Math.min(100, pct)) / 100) * ih;
  const mon = d => d.toLocaleDateString('id-ID', { month: 'short' }).replace('.', '');
  const monLabel = (p, i) => (i === 0 || p.date.getMonth() === 0) ? `${mon(p.date)} ${String(p.date.getFullYear()).slice(-2)}` : mon(p.date);
  const decimals = o.decimals == null ? 2 : Number(o.decimals);
  const fmtP = v => Number(v || 0).toFixed(decimals) + '%';
  const strokeClr = o.color || '#3B6694';
  const gid = (o.idPrefix || 'dsCum') + 'Grad';
  const step = n > 20 ? 3 : (n > 12 ? 2 : 1);
  const lblFs = Number(o.labelFontSize || (n > 16 ? 10.5 : 11.5));

  let svg = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" role="img" aria-label="${escHtml(o.ariaLabel || 'Completion trend kumulatif per bulan')}" xmlns="http://www.w3.org/2000/svg">`;
  svg += `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${strokeClr}" stop-opacity="0.16"/><stop offset="100%" stop-color="${strokeClr}" stop-opacity="0.01"/></linearGradient></defs>`;
  for (let g = 0; g <= 100; g += 20) {
    const y = yAt(g).toFixed(1);
    svg += `<line x1="${ml}" x2="${W - mr}" y1="${y}" y2="${y}" stroke="#E6EAF0" stroke-width="1"/>`;
    svg += `<text x="${ml - 8}" y="${y}" text-anchor="end" dominant-baseline="central" font-family="IBM Plex Sans, system-ui, sans-serif" font-size="11" fill="#526071">${g}%</text>`;
  }
  svg += `<line x1="${ml}" x2="${ml}" y1="${mt}" y2="${mt + ih}" stroke="#CBD3DF" stroke-width="1"/>`;
  svg += `<line x1="${ml}" x2="${W - mr}" y1="${mt + ih}" y2="${mt + ih}" stroke="#CBD3DF" stroke-width="1"/>`;
  const polyPts = shown.map((p, i) => `${xAt(i).toFixed(1)},${yAt(p.pct).toFixed(1)}`).join(' ');
  if (n > 1) {
    svg += `<polygon fill="url(#${gid})" points="${xAt(0).toFixed(1)},${(mt + ih).toFixed(1)} ${polyPts} ${xAt(n - 1).toFixed(1)},${(mt + ih).toFixed(1)}"/>`;
  }
  svg += `<polyline fill="none" stroke="${strokeClr}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" points="${polyPts}"/>`;
  // Pick label indices so last two points are both clearly shown when separated enough, without overlapping
  const labelIndices = new Set();
  for (let i = 0; i < n; i++) {
    if (i === 0 || i === n - 1 || (i % step === 0 && i < n - 2)) labelIndices.add(i);
  }
  if (n >= 2 && !labelIndices.has(n - 2)) {
    const dxLast = Math.abs(xAt(n - 1) - xAt(n - 2));
    if (dxLast >= 54) labelIndices.add(n - 2);
  }
  shown.forEach((p, i) => {
    const xNum = xAt(i), yNum = yAt(p.pct);
    const x = xNum.toFixed(1), y = yNum.toFixed(1);
    const tip = `${p.date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}: ${fmtP(p.pct)} (${fmtN(p.count)} dari ${fmtN(data.target)})`;
    svg += `<g class="ds-svg-hit"><title>${escHtml(tip)}</title><circle cx="${x}" cy="${y}" r="4" fill="${strokeClr}" stroke="#FFFFFF" stroke-width="1.5"/>`;
    if (labelIndices.has(i)) {
      const anchor = i === 0 ? 'start' : (i === n - 1 ? 'end' : 'middle');
      const lx = i === 0 ? (xNum + 3).toFixed(1) : (i === n - 1 ? (xNum + 10).toFixed(1) : x);
      let ly = yNum - 11;
      if (i === n - 2 && n >= 2 && Math.abs(xAt(n - 1) - xNum) < 88 && Math.abs(yAt(shown[n - 1].pct) - yNum) < 16) {
        ly = yNum + 17; // drop second-to-last label cleanly below the line when very close
      }
      ly = Math.max(14, Math.min(mt + ih - 6, ly));
      svg += `<text x="${lx}" y="${ly.toFixed(1)}" text-anchor="${anchor}" font-family="IBM Plex Sans, system-ui, sans-serif" font-size="${lblFs}" font-weight="600" fill="#1D2939">${fmtP(p.pct)}</text>`;
      svg += `<text x="${x}" y="${mt + ih + 20}" text-anchor="middle" font-family="IBM Plex Sans, system-ui, sans-serif" font-size="11" fill="#526071">${escHtml(monLabel(p, i))}</text>`;
    }
    svg += '</g>';
  });
  svg += '</svg>';
  return svg;
}
window.buildLndCumulativeTrendData = buildLndCumulativeTrendData;
window.renderLndCumulativeTrendSvg = renderLndCumulativeTrendSvg;

function renderCompletionTrend(tab) {
  const host = document.getElementById('completion-trend-chart');
  if (!host) return;
  const $ = id => document.getElementById(id);
  const fmtN = v => Number(v || 0).toLocaleString('id-ID');
  const label = tab === 'safety' ? 'Safety Mandatory' : 'All Internal Matrix';
  if ($('completion-trend-title')) $('completion-trend-title').textContent = `${label} Completion Trend (Cumulative %)`;
  if ($('completion-trend-weekly-title')) $('completion-trend-weekly-title').textContent = `${label} — Timeline Lengkap Per Minggu (Minggu · Bulan · Tahun)`;
  const sub = $('completion-trend-sub'), note = $('completion-trend-note');
  const wkHost = $('completion-trend-weekly-chart'), wkSub = $('completion-trend-weekly-sub');
  const message = text => {
    host.innerHTML = `<p class="py-10 text-center font-body-sm text-body-sm text-on-surface-variant">${text}</p>`;
    if (wkHost) wkHost.innerHTML = `<p class="py-6 text-center font-body-sm text-body-sm text-on-surface-variant">${text}</p>`;
  };
  const src = window.TRAINING_MATRIX_TREND && window.TRAINING_MATRIX_TREND[tab];
  if (!src) { message('Menunggu data live...'); return; }
  if (!src.target || !src.events.length) {
    if (sub) sub.textContent = '-';
    if (wkSub) wkSub.textContent = '-';
    if (note) note.textContent = '';
    message('Belum ada realisasi selesai bertanggal untuk dihitung.');
    return;
  }
  const activeYearNum = (window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL')
    ? parseInt(window.GLOBAL_YEAR_FILTER, 10)
    : null;
  const trendData = buildLndCumulativeTrendData(src, { maxPoints: 24 });
  if (!trendData || !trendData.shown.length) { message('Belum ada realisasi selesai bertanggal untuk dihitung.'); return; }
  host.innerHTML = renderLndCumulativeTrendSvg(src, {
    idPrefix: 'dsCompTr',
    width: 1000,
    height: 330,
    decimals: 2,
    ariaLabel: `${label} completion trend kumulatif per bulan`
  });
  const shown = trendData.shown, n = shown.length, trimmed = trendData.trimmed, MAX_POINTS = trendData.maxPts;
  if (wkHost && window.LndWeeklyTimeline) {
    const cumTl = window.LndWeeklyTimeline.buildCumulativeTimeline({
      events: src.events,
      target: src.target,
      seriesLabel: `${label} %`,
      color: '#3B6694',
      yearFilter: (activeYearNum && Number.isFinite(activeYearNum)) ? String(activeYearNum) : ''
    });
    wkHost.innerHTML = window.LndWeeklyTimeline.renderSvg(cumTl, {
      ariaLabel: `${label} Timeline Lengkap Per Minggu (Minggu · Bulan · Tahun)`,
      emptyText: 'Belum ada realisasi selesai bertanggal untuk timeline mingguan.'
    });
    if (wkSub) wkSub.textContent = window.LndWeeklyTimeline.summaryText(cumTl, { emptyText: 'Belum ada data bertanggal.' });
  }
  if (window.LndDailyTimeline && $('completion-trend-daily-chart')) {
    const realList = (window.EXCEL_DATA && Array.isArray(window.EXCEL_DATA.trainingRealization)) ? window.EXCEL_DATA.trainingRealization : [];
    const safetySet = new Set((window.SUMMARY_SAFETY_LIVE_ROWS?.rows || []).map(r => String(r.title || '').trim().toLowerCase()).filter(Boolean));
    const safetyCodes = new Set((window.SUMMARY_SAFETY_LIVE_ROWS?.rows || []).map(r => String(r.code || '').trim().toUpperCase()).filter(c => c && c !== '-'));
    const filteredReal = tab === 'safety'
      ? realList.filter(r => {
          const tp = String(r.competencyTrainingTopic || '').trim().toLowerCase();
          const cd = String(r.trainingCode || '').trim().toUpperCase();
          if (cd && safetyCodes.has(cd)) return true;
          if (tp && safetySet.has(tp)) return true;
          return /broa|fire fighting|first aid|crm|fatigue|geotech|hand injury|hazard|waste|loto|manual handling|sds|spotter|traffic|confined|height|near water/i.test(tp);
        })
      : realList;
    const compDyTl = window.LndDailyTimeline.build({
      items: filteredReal,
      getDate: r => parseDateSafe(r.trainingDate),
      getCount: () => 1,
      getDone: r => (typeof isTrainingRealizationDone === 'function' ? isTrainingRealizationDone(r) : true) ? 1 : 0,
      getHours: r => (typeof thParseHours === 'function' ? (thParseHours(r.durationHours) || 0) : 0),
      getTopic: r => r.competencyTrainingTopic || r.trainingCode || 'Pelatihan',
      getTrainer: r => r.trainerName || '',
      getSource: () => label,
      getSessionKey: r => String(r.competencyTrainingTopic || r.trainingCode || 'training').trim().toLowerCase(),
      yearFilter: (activeYearNum && Number.isFinite(activeYearNum)) ? String(activeYearNum) : '',
      unitLabel: 'peserta',
      barColor: '#3B6694',
      splitDoneUndone: true
    });
    if ($('completion-trend-daily-title')) $('completion-trend-daily-title').textContent = `${label} — Timeline Harian: Jumlah Peserta & Sesi per Hari`;
    window.LndDailyTimeline.renderInto('completion-trend-daily-chart', compDyTl, {
      title: `${label} — Peserta & Sesi Training per Hari`,
      emptyText: 'Belum ada realisasi pelatihan harian bertanggal.'
    });
  }
  const last = shown[n - 1];
  if (sub) sub.textContent = `${fmtN(last.count)} dari ${fmtN(src.target)} target peserta selesai • ${last.pct.toFixed(2)}% per ${last.date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}`;
  const notes = ['Dihitung dari tanggal realisasi training (Training Date): kumulatif selesai ÷ total target peserta.'];
  if (trimmed) notes.push(`Menampilkan ${MAX_POINTS} bulan terakhir; kumulatif tetap menghitung realisasi sebelumnya.`);
  if (src.undated > 0) notes.push(`${fmtN(src.undated)} pasangan selesai tanpa tanggal tidak masuk kurva.`);
  if (note) note.textContent = notes.join(' ');
}

function updateCompletionDonut(opts) {
  const $ = id => document.getElementById(id);
  const fmtN = v => Number(v || 0).toLocaleString('id-ID');
  const C = 238.76;
  const title = $('donut-completion-title');
  if (!title) return;
  title.textContent = opts.label + ' Completion';
  const sub = $('donut-completion-sub');
  if (sub) sub.textContent = `${fmtN(opts.done)} dari ${fmtN(opts.target)} target peserta`;
  const circDone = $('donut-completion-done'), circPend = $('donut-completion-pend');
  const lblDone = $('donut-completion-lbl-done'), lblPend = $('donut-completion-lbl-pend'), lblNone = $('donut-completion-lbl-none');
  const valDone = $('donut-completion-done-val'), valPend = $('donut-completion-pend-val'), note = $('donut-completion-note');
  const hasRate = opts.target > 0;
  const sp = calcSplitPct(opts.done, opts.target);
  if (valDone) valDone.textContent = hasRate ? `${fmtN(opts.done)} (${sp.doneText})` : fmtN(opts.done);
  if (valPend) valPend.textContent = hasRate ? `${fmtN(opts.pending)} (${sp.pendText})` : '—';
  if (note) note.textContent = 'Mengikuti tab aktif Training Matrix.';
  if (!hasRate) {
    circDone.setAttribute('stroke-dasharray', `0 ${C}`);
    circPend.setAttribute('stroke-dasharray', `0 ${C}`);
    [lblDone, lblPend].forEach(el => el && (el.style.display = 'none'));
    if (lblNone) lblNone.style.display = '';
    return;
  }
  if (lblNone) lblNone.style.display = 'none';
  const fDone = Math.max(0, Math.min(1, opts.rate / 100));
  circPend.setAttribute('stroke-dasharray', `${C} ${C}`);
  circDone.setAttribute('stroke-dasharray', `${(fDone * C).toFixed(2)} ${C}`);
  const place = (el, startFrac, frac, text) => {
    if (!el) return;
    if (frac < 0.03) { el.style.display = 'none'; return; }
    const ang = (startFrac + frac / 2) * 2 * Math.PI;
    el.setAttribute('x', (50 + 38 * Math.sin(ang)).toFixed(2));
    el.setAttribute('y', (50 - 38 * Math.cos(ang)).toFixed(2));
    el.textContent = text;
    el.style.display = '';
  };
  const donePctRound = Math.round(fDone * 100);
  const pendPctRound = 100 - donePctRound;
  place(lblDone, 0, fDone, `${donePctRound}%`);
  place(lblPend, fDone, 1 - fDone, `${pendPctRound}%`);
}

function getComplianceUpdatedDate() {
  if (window.__lastDataSyncDate instanceof Date && !isNaN(window.__lastDataSyncDate)) {
    return window.__lastDataSyncDate;
  }
  if (typeof PAYLOADS === 'object' && PAYLOADS) {
    let best = 0;
    ['trainingRealization', 'manpowerInternal', 'jobCompetencyStandards', 'competencyList'].forEach(k => {
      const ts = PAYLOADS[k]?.timestamp ? Date.parse(PAYLOADS[k].timestamp) : NaN;
      if (Number.isFinite(ts) && ts > best) best = ts;
    });
    if (best > 0) return new Date(best);
  }
  return new Date();
}

function syncComplianceCardTimestamps() {
  const d = getComplianceUpdatedDate();
  const shortText = 'Diperbarui ' + d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const fullText = 'Data diperbarui: ' + d.toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'medium' });
  const markup = `<span class="material-symbols-outlined text-[13px]" aria-hidden="true">schedule</span><span>${escHtml(shortText)}</span>`;
  ['donut-safety-updated', 'donut-completion-updated', 'training-matrix-dept-updated', 'op-pies-updated', 'op-timeline-updated'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.innerHTML = markup;
      el.title = fullText;
    }
  });
}

function syncComplianceAnalyticsToTrainingMatrix(tab, rows, totals) {
  const isSafety = tab === 'safety';
  const target = totals.target || 0;
  const done = totals.done || 0;
  const pending = totals.pending || 0;
  const spTab = calcSplitPct(done, target);
  const rate = spTab.raw;
  const formatCount = value => Number(value || 0).toLocaleString('id-ID');
  const rateText = spTab.doneText;
  const restText = spTab.pendText;
  const setText = (id, value) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  };
  const waSuffix = getComplianceScopeSuffix();
  const yearSuffix = (window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL') ? ` • Tahun ${window.GLOBAL_YEAR_FILTER}` : '';
  const tabLabel = isSafety ? 'Safety Mandatory' : 'All Internal Matrix';
  setText('compliance-banner-desc', `${tabLabel}${waSuffix}${yearSuffix} • ${rateText} selesai • ${formatCount(done)} / ${formatCount(target)} peserta`);
  setText('donut-safety-title', `Status ${tabLabel}`);
  setText('compliance-mandatory-sub', `${formatCount(target)} target peserta${waSuffix}`);
  setText('donut-safety-rate', rateText);
  setText('donut-safety-center-label', 'Selesai');
  setText('donut-safety-done', formatCount(done));
  setText('donut-safety-pend', formatCount(pending));
  setText('donut-safety-done-pct', `${rateText} dari target`);
  setText('donut-safety-pend-pct', `${restText} dari target`);
  setText('donut-safety-done-label', 'Sudah Selesai');
  setText('donut-safety-pend-label', 'Belum Selesai');
  setText('donut-safety-total-label', 'Total Training:');
  setText('donut-safety-module-count', `${rows.length.toLocaleString('id-ID')} Training`);

  updateCompletionDonut({ isSafety, label: tabLabel, done, target, pending, rate });
  renderCompletionTrend(tab);
  syncComplianceCardTimestamps();
  const statusCircles = document.querySelectorAll('#panel-compliance .donut-safety svg circle');
  if (statusCircles.length >= 3) {
    const clampedRate = rate == null ? 0 : Math.max(0, Math.min(100, rate));
    statusCircles[1].setAttribute('stroke-dasharray', rate == null ? '0 238.76' : '238.76 238.76');
    statusCircles[2].setAttribute('stroke-dasharray', rate == null ? '0 238.76' : `${((clampedRate / 100) * 238.76).toFixed(2)} 238.76`);
  }

  const departmentTitle = document.getElementById('training-matrix-dept-title');
  const departmentSubtitle = document.getElementById('training-matrix-dept-subtitle');
  const departmentSource = document.getElementById('training-matrix-dept-source');
  const departmentBars = document.getElementById('training-matrix-dept-bars');
  const departmentNote = document.getElementById('training-matrix-dept-note');
  const deptHideCheckbox = document.getElementById('training-matrix-dept-hide-empty');
  const deptHideLabel = document.getElementById('training-matrix-dept-hide-label');
  if (departmentTitle) departmentTitle.textContent = `Pencapaian per Departemen — ${tabLabel}`;
  if (departmentSource) departmentSource.textContent = 'Live JCS';
  if (deptHideCheckbox) deptHideCheckbox.checked = Boolean(window.HIDE_EMPTY_DEPT_CHART);
  const departmentData = window.TRAINING_MATRIX_DEPARTMENT_STATS?.[tab];
  const stats = departmentData?.stats;
  const sharedTotal = stats?.sharedSiteStats?.total || 0;
  const sharedDone = stats?.sharedSiteStats?.done || 0;
  if (departmentSubtitle) {
    departmentSubtitle.textContent = stats
      ? `Live JCS × Manpower Internal${waSuffix} • ${departmentData.mappedCourseCount}/${departmentData.courseCount} training • ${departmentData.mappedTopicCount} topik JCS`
      : 'Menunggu data JCS dan Manpower Internal.';
  }
  if (departmentNote) {
    departmentNote.textContent = stats
      ? `Sama dengan tabel di atas: dihitung untuk seluruh personel Internal ber-ID sesuai mode JCS aktif${sharedTotal ? ` (${formatCount(sharedDone)}/${formatCount(sharedTotal)} target berada di luar 16 departemen standar pada baris Site Shared di bawah)` : ''}.`
      : 'Pencapaian departemen belum tersedia sebelum data live selesai dimuat.';
  }
  if (departmentBars) {
    if (!stats) {
      departmentBars.innerHTML = '<p class="py-8 text-center font-body-sm text-body-sm text-on-surface-variant">Menyiapkan data departemen...</p>';
    } else {
      const wrapAxisLabel = name => {
        const s = String(name || '').trim();
        if (s.length <= 18) return [s];
        const words = s.split(/\s+/);
        let best = [s], bestDiff = Infinity;
        for (let i = 1; i < words.length; i++) {
          const a = words.slice(0, i).join(' ');
          const b = words.slice(i).join(' ');
          const diff = Math.max(a.length, b.length) * 10 + Math.abs(a.length - b.length);
          if (diff < bestDiff) { bestDiff = diff; best = [a, b]; }
        }
        return best;
      };
      const sortedDepts = DEPT_DEFINITIONS.slice().sort((a, b) =>
        (a.name || a.shortName).localeCompare(b.name || b.shortName, 'id-ID', { sensitivity: 'base' })
      );
      const allItems = sortedDepts.map(department => {
        const value = stats.deptStats[department.key] || { total: 0, done: 0, mp: 0 };
        const hasTarget = value.total > 0;
        const percent = hasTarget ? (value.done / value.total) * 100 : 0;
        const percentLabel = hasTarget ? `${percent.toFixed(1)}%` : '—';
        const detail = hasTarget
          ? `${formatCount(value.done)} selesai / ${formatCount(value.total)} target • ${formatCount(value.mp)} personel`
          : `${formatCount(value.mp)} personel • tidak ada target modul terpetakan`;
        const fullName = department.name || department.shortName;
        const axisLines = wrapAxisLabel(fullName);
        return { department, fullName, axisLines, hasTarget, percent, percentLabel, detail };
      });

      const emptyCount = allItems.filter(item => !item.hasTarget).length;
      if (deptHideLabel) {
        deptHideLabel.textContent = emptyCount > 0
          ? `Sembunyikan tanpa target (${emptyCount})`
          : 'Sembunyikan tanpa target';
      }
      const items = window.HIDE_EMPTY_DEPT_CHART ? allItems.filter(item => item.hasTarget) : allItems;
      if (!items.length) {
        departmentBars.innerHTML = '<p class="py-8 text-center font-body-sm text-body-sm text-on-surface-variant">Semua departemen belum memiliki target pada filter saat ini.</p>';
      } else {
        const maxVal = Math.max(...items.map(item => (item.hasTarget ? item.percent : 0)), 0);
        const yMax = maxVal > 80 ? 100 : 80;
        const W = 1140, H = 408, ml = 94, mr = 24, mt = 22, mb = 128;
        const iw = W - ml - mr, ih = H - mt - mb;
        const baseY = mt + ih;
        const yAt = pct => mt + (1 - Math.max(0, Math.min(yMax, pct)) / yMax) * ih;
        const slotW = iw / Math.max(1, items.length);
        const barW = Math.min(42, slotW * 0.62);
        const fontFam = 'IBM Plex Sans, system-ui, sans-serif';

        let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="Grafik pencapaian per departemen (${esc(tabLabel)})" xmlns="http://www.w3.org/2000/svg">`;
        for (let g = 0; g <= yMax; g += 20) {
          const y = yAt(g).toFixed(1);
          const isZero = g === 0;
          svg += `<line x1="${ml}" x2="${W - mr}" y1="${y}" y2="${y}" stroke="${isZero ? '#8C99AA' : '#E6EAF0'}" stroke-width="${isZero ? '1.1' : '1'}"/>`;
          svg += `<text x="${ml - 10}" y="${y}" text-anchor="end" dominant-baseline="central" font-family="${fontFam}" font-size="11.5" fill="#526071">${g}.0%</text>`;
        }
        svg += `<text x="20" y="${(mt + ih / 2).toFixed(1)}" text-anchor="middle" transform="rotate(-90 20 ${(mt + ih / 2).toFixed(1)})" font-family="${fontFam}" font-size="12" font-weight="500" fill="#526071">Completion %</text>`;

        items.forEach((item, idx) => {
          const cx = ml + idx * slotW + slotW / 2;
          const x = cx - barW / 2;
          const barH = item.hasTarget ? Math.max(0, (Math.min(yMax, item.percent) / yMax) * ih) : 0;
          const y = baseY - barH;
          const tip = `${item.fullName}: ${item.percentLabel} (${item.detail}) • Klik untuk filter tabel`;
          const clickAttr = `onclick="filterComplianceByDept(${JSON.stringify(item.department.shortName || item.department.name).replace(/"/g, '&quot;')})"`;

          svg += `<g class="ds-svg-hit" ${clickAttr}><title>${esc(tip)}</title>`;
          if (item.hasTarget && barH > 0) {
            const r = Math.min(2.5, barW / 2, barH);
            const d = `M ${x.toFixed(1)},${(y + r).toFixed(1)} Q ${x.toFixed(1)},${y.toFixed(1)} ${(x + r).toFixed(1)},${y.toFixed(1)} L ${(x + barW - r).toFixed(1)},${y.toFixed(1)} Q ${(x + barW).toFixed(1)},${y.toFixed(1)} ${(x + barW).toFixed(1)},${(y + r).toFixed(1)} L ${(x + barW).toFixed(1)},${baseY.toFixed(1)} L ${x.toFixed(1)},${baseY.toFixed(1)} Z`;
            svg += `<path d="${d}" fill="#3B6694"/>`;
            if (barH >= 24) {
              svg += `<text x="${cx.toFixed(1)}" y="${(y + 15).toFixed(1)}" text-anchor="middle" font-family="${fontFam}" font-size="10.5" font-weight="600" fill="#FFFFFF">${esc(item.percentLabel)}</text>`;
            } else {
              svg += `<text x="${cx.toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-family="${fontFam}" font-size="10.5" font-weight="600" fill="#1D2939">${esc(item.percentLabel)}</text>`;
            }
          } else {
            svg += `<rect x="${x.toFixed(1)}" y="${(baseY - 2).toFixed(1)}" width="${barW.toFixed(1)}" height="2" fill="#D5DCE6"/>`;
            svg += `<text x="${cx.toFixed(1)}" y="${(baseY - 8).toFixed(1)}" text-anchor="middle" font-family="${fontFam}" font-size="10.5" font-weight="600" fill="#7B8794">${esc(item.percentLabel)}</text>`;
          }
          const lx = cx.toFixed(1), ly = (baseY + 12).toFixed(1);
          if (item.axisLines.length === 1) {
            svg += `<text x="${lx}" y="${ly}" text-anchor="end" transform="rotate(-35 ${lx} ${ly})" font-family="${fontFam}" font-size="11" fill="#1D2939">${esc(item.axisLines[0])}</text>`;
          } else {
            svg += `<text x="${lx}" y="${ly}" text-anchor="end" transform="rotate(-35 ${lx} ${ly})" font-family="${fontFam}" font-size="10.5" fill="#1D2939">`
              + `<tspan x="${lx}" dy="-3">${esc(item.axisLines[0])}</tspan>`
              + `<tspan x="${lx}" dy="12.5">${esc(item.axisLines[1])}</tspan>`
              + `</text>`;
          }
          svg += '</g>';
        });

        svg += `<text x="${(ml + iw / 2).toFixed(1)}" y="${H - 12}" text-anchor="middle" font-family="${fontFam}" font-size="11.5" font-weight="500" fill="#526071">Department</text>`;
        svg += '</svg>';
        departmentBars.innerHTML = svg;
      }
    }
  }

  const departmentBenchmark = document.getElementById('compliance-department-benchmark');
  const departmentAudit = document.getElementById('compliance-audit-section');
  const scopeStats = window.TRAINING_MATRIX_DEPARTMENT_STATS?.[tab]?.stats;
  if (scopeStats) {
    renderComplianceDeptScope({
      tab,
      deptStats: scopeStats.deptStats,
      shared: scopeStats.sharedSiteStats || null,
      label: tabLabel + waSuffix,
      source: `Manpower Internal${waSuffix} × JCS × Realisasi Training (${tabLabel})`
    });
  } else if (window.COMPLIANCE_DEFAULT_SCOPE) {
    renderComplianceDeptScope(window.COMPLIANCE_DEFAULT_SCOPE);
  }
  if (departmentBenchmark) departmentBenchmark.classList.remove('hidden');
  if (departmentAudit) departmentAudit.classList.remove('hidden');
}

window.setHideEmptyDeptChart = checked => {
  window.HIDE_EMPTY_DEPT_CHART = Boolean(checked);
  renderTrainingMatrixTab(activeTrainingMatrixTab, window.EXCEL_DATA || {});
};

window.setTrainingMatrixTab = tab => {
  trainingMatrixPage = 1;
  renderTrainingMatrixTab(tab, window.EXCEL_DATA || {});
};

window.toggleComplianceExtraColumns = forceState => {
  showComplianceExtraColumns = typeof forceState === 'boolean' ? forceState : !showComplianceExtraColumns;
  renderTrainingMatrixTab(activeTrainingMatrixTab, window.EXCEL_DATA || {});
  if (typeof window.__applyComplianceScopeFilters === 'function') {
    window.__applyComplianceScopeFilters();
  } else if (window.COMPLIANCE_DEFAULT_SCOPE) {
    renderComplianceDeptScope(window.COMPLIANCE_DEFAULT_SCOPE);
  } else {
    applyComplianceExtraVisibility();
  }
};

window.setTrainingMatrixSearch = value => {
  trainingMatrixSearch = String(value || '');
  trainingMatrixPage = 1;
  debounceUi('tmSearch', () => renderTrainingMatrixTab(activeTrainingMatrixTab, window.EXCEL_DATA || {}), 140);
};

window.changeTrainingMatrixPage = direction => {
  trainingMatrixPage += Number(direction) || 0;
  renderTrainingMatrixTab(activeTrainingMatrixTab, window.EXCEL_DATA || {});
};

const TRAINER_ACTIVITY_GROUP_PAGE_SIZE = 50;
const trainerActivityPageState = {
  activity: { search: '' },
  realization: { search: '' },
  he: { search: '' }
};
const trainerActivitySearchTimers = { activity: null, realization: null, he: null };
const trainerActivityGroupRegistry = { activity: [], realization: [], he: [] };

// =========================================================================
// JAM TRAINING PER TRAINER (Training Realization x Competency List)
// Jam peserta = jumlah peserta x durasi training. Hanya menambah tampilan;
// tidak mengubah perhitungan lain di dashboard.
// =========================================================================
const TRAINER_HOURS_PER_DAY = 8; // dipakai bila durasi di Competency List tertulis "n hari"
const trainerHoursState = { mode: 'all', period: '', group: 'all' };
const trainerHoursCache = { rows: null, comp: null, result: null };
let trainerHoursView = [];
const TH_MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const TH_MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function thNorm(v) { return String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

// Daftar fallback sementara apabila sheet Lnd_Trainer_List belum termuat atau kosong dari server
const TH_TRAINER_ROSTER = [
  { group: 'Learning & Development Leader & Other Trainers', id: 'PGP260073', name: 'Yeni Ikawati' },
  { group: 'Learning & Development Leader & Other Trainers', id: 'PGP260105', name: 'Arif Sudarmanto' },
  { group: 'Learning & Development Leader & Other Trainers', id: 'GSM220028', name: 'Sarifudin Mohi' },
  { group: 'Learning & Development Leader & Other Trainers', id: 'PGP260122', name: 'Ahmad Faqih Imaduddin' },
  { group: 'Learning & Development Leader & Other Trainers', id: 'PGP260062', name: 'Leo Haryo Jagad Wijoyo' },
  { group: 'Learning & Development Leader & Other Trainers', id: 'CV2046272', name: 'Nur Fadhilah H. Adam' },
  { group: 'Processing Instructor', id: 'PBT260008', name: 'Gatut Teguh Tetuko' },
  { group: 'Processing Instructor', id: 'PBT260023', name: 'Yoel Mekki' },
  { group: 'Processing Instructor', id: 'PBT260042', name: 'Muhammad Ali' },
  { group: 'Heavy Equipment Instructor', id: 'PGP260015', name: 'Nasruddin Patahu' },
  { group: 'Heavy Equipment Instructor', id: 'PGP260016', name: 'Kristian Lomba' },
  { group: 'Heavy Equipment Instructor', id: 'PGP260014', name: 'Martzel Victor Ratag' },
  { group: 'Heavy Equipment Instructor', id: 'PGP260017', name: 'Ridwan Haryadi' },
  { group: 'Heavy Equipment Instructor', id: 'PGP260075', name: 'Jonly Mukuan' },
  { group: 'Heavy Equipment Instructor', id: 'PGP260078', name: 'Edi Budianto' },
  { group: 'Heavy Equipment Instructor', id: 'PGP260093', name: 'Bangun Manik' },
  { group: 'Heavy Equipment Instructor', id: 'PGP260098', name: 'Ken Cilik Neptu Dhumadi' },
  { group: 'Heavy Equipment Instructor', id: 'PGP260104', name: 'Dedi Iskandar' },
  { group: 'Heavy Equipment Instructor', id: 'MCG', name: 'Harjoni' },
  { group: 'Mobile Maintenance Instructor', id: 'MMI260004', name: 'Yanick Dody Andrias' },
  { group: 'Mobile Maintenance Instructor', id: 'MMI260016', name: 'Febrianto Aditya Nugroho' }
];
const TH_ROSTER_MAP = new Map(TH_TRAINER_ROSTER.map(t => [thNorm(t.name), t]));
const TH_GROUP_ORDER = [
  'Learning & Development Leader',
  'Operation',
  'Safety',
  'Processing',
  'Heavy Equipment',
  'Mobile Maintenance',
  'Learning & Development Leader & Other Trainers',
  'Processing Instructor',
  'Mobile Maintenance Instructor',
  'Heavy Equipment Instructor'
];
const TH_LND_GROUP_DEFAULTS = [
  'Learning & Development Leader',
  'Operation',
  'Safety',
  'Processing',
  'Heavy Equipment',
  'Mobile Maintenance'
];
const TH_ROSTER_INVALID = new Set(['', '-', '—', '–', '0', 'N/A', 'NA', 'NONE', 'NULL', 'TBA', 'TBD']);
const lndTrainerRosterCache = { rawRef: null, rawLen: -1, result: null };

function thCleanRosterText(v) {
  const s = String(v == null ? '' : v).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  return TH_ROSTER_INVALID.has(s.toUpperCase()) ? '' : s;
}

function thCompactTrainerId(v) {
  const s = thCleanRosterText(v).toUpperCase().replace(/[^A-Z0-9]/g, '');
  // Abaikan ID kosong / terlalu pendek / kode entitas non-ID tanpa angka (mis. baris tanpa ID_Employee seperti Harjoni)
  if (!s || s.length < 3 || !/\d/.test(s)) return '';
  return s;
}

function thCanonicalGroupKey(rawGroup) {
  const k = thNorm(rawGroup);
  if (!k) return '';
  if (k.startsWith('learning development leader') || k.startsWith('l d leader') || k.startsWith('lnd leader')) return 'learning development leader';
  if (k === 'processing instructor' || k === 'processing') return 'processing';
  if (k === 'heavy equipment instructor' || k === 'heavy equipment' || k === 'he instructor') return 'heavy equipment';
  if (k === 'mobile maintenance instructor' || k === 'mobile maintenance') return 'mobile maintenance';
  return k;
}

function thMatchTrainerGroup(trainerObj, filterKey) {
  if (!trainerObj || !filterKey) return false;
  const fNorm = thCanonicalGroupKey(filterKey);
  const gRaw = thNorm(trainerObj.group);
  const gCanon = thCanonicalGroupKey(trainerObj.group);
  return gRaw === thNorm(filterKey) || gCanon === fNorm;
}

function buildDynamicLndRoster(rawRows) {
  const srcRows = Array.isArray(rawRows) ? rawRows : [];
  const parsed = [];
  const byName = new Map();
  const byId = new Map();

  srcRows.forEach(r => {
    if (!r || typeof r !== 'object') return;
    const name = thCleanRosterText(r.employeeName || r.Employee_Name || r['Employee Name'] || r.name || r.nama);
    if (!name) return;
    const nameKey = thNorm(name);
    if (!nameKey) return;

    const id = thCleanRosterText(r.employeeId || r.ID_Employee || r['ID Employee'] || r.id);
    const idKey = thCompactTrainerId(id);
    const positionTitle = thCleanRosterText(r.positionTitle || r.Position_Title || r['Position Title'] || r.position);
    const lndTitle = thCleanRosterText(r.lndTitle || r['LnD Title'] || r.LnD_Title || r['L&D Title']);
    const level = thCleanRosterText(r.level || r.Level);
    const department = thCleanRosterText(r.department || r.Department);
    const dateOfHire = thCleanRosterText(r.dateOfHire || r.Date_Of_Hire || r['Date Of Hire']);
    const group = thCleanRosterText(r.trainer || r.Trainer || r.trainerCategory || r.group) || lndTitle || 'Learning & Development';
    const groupKey = thCanonicalGroupKey(group);
    const isHeInstructor = /heavy\s*equipment|mobile\s*maintenance/i.test(group + ' ' + lndTitle + ' ' + positionTitle);

    if (byName.has(nameKey)) {
      const ex = byName.get(nameKey);
      if (!ex.id && id) { ex.id = id; ex.idKey = idKey; if (idKey && !byId.has(idKey)) byId.set(idKey, ex); }
      if (!ex.positionTitle && positionTitle) ex.positionTitle = positionTitle;
      if (!ex.lndTitle && lndTitle) ex.lndTitle = lndTitle;
      if (!ex.level && level) ex.level = level;
      if (!ex.department && department) ex.department = department;
      if (!ex.dateOfHire && dateOfHire) ex.dateOfHire = dateOfHire;
      return;
    }

    const entry = {
      order: parsed.length,
      id,
      idKey,
      name,
      nameKey,
      positionTitle,
      lndTitle,
      level,
      department,
      dateOfHire,
      group,
      groupKey,
      isHeInstructor,
      source: 'Lnd_Trainer_List'
    };
    parsed.push(entry);
    byName.set(nameKey, entry);
    if (idKey && !byId.has(idKey)) byId.set(idKey, entry);
  });

  const isLive = parsed.length > 0;
  if (!isLive) {
    TH_TRAINER_ROSTER.forEach((t, idx) => {
      const name = thCleanRosterText(t.name);
      const nameKey = thNorm(name);
      if (!nameKey || byName.has(nameKey)) return;
      const id = thCleanRosterText(t.id);
      const idKey = thCompactTrainerId(id);
      const group = thCleanRosterText(t.group) || 'Learning & Development';
      const entry = {
        order: idx,
        id,
        idKey,
        name,
        nameKey,
        positionTitle: '',
        lndTitle: group,
        level: '',
        department: 'Human Resources',
        dateOfHire: '',
        group,
        groupKey: thCanonicalGroupKey(group),
        isHeInstructor: /heavy\s*equipment|mobile\s*maintenance/i.test(group),
        source: 'TH_TRAINER_ROSTER'
      };
      parsed.push(entry);
      byName.set(nameKey, entry);
      if (idKey && !byId.has(idKey)) byId.set(idKey, entry);
    });
  }

  const orderNorm = TH_GROUP_ORDER.map(g => thNorm(g));
  const groupRank = g => {
    const k = thNorm(g);
    const ck = thCanonicalGroupKey(g);
    let idx = orderNorm.indexOf(k);
    if (idx === -1) idx = orderNorm.indexOf(ck);
    return idx === -1 ? orderNorm.length : idx;
  };
  const groupSet = new Map();
  parsed.forEach(t => {
    const gk = thNorm(t.group);
    if (gk && !groupSet.has(gk)) groupSet.set(gk, t.group);
  });
  const groups = Array.from(groupSet.values()).sort((a, b) => groupRank(a) - groupRank(b) || a.localeCompare(b, 'id'));

  return {
    isLive,
    sourceLabel: isLive ? 'Lnd_Trainer_List' : 'Fallback TH_TRAINER_ROSTER',
    list: parsed,
    byName,
    byId,
    groups,
    groupOrder: groups
  };
}

function getLndTrainerRoster(data) {
  const src = data || (typeof window !== 'undefined' && window.EXCEL_DATA) || {};
  const rawList = typeof getSheetData === 'function'
    ? getSheetData(src, 'lndTrainerList', 'Lnd_Trainer_List', 'lnd_trainer_list')
    : (Array.isArray(src.lndTrainerList) ? src.lndTrainerList : []);
  const rawLen = Array.isArray(rawList) ? rawList.length : 0;

  if (lndTrainerRosterCache.result && lndTrainerRosterCache.rawRef === rawList && lndTrainerRosterCache.rawLen === rawLen) {
    return lndTrainerRosterCache.result;
  }
  const built = buildDynamicLndRoster(rawList);
  lndTrainerRosterCache.rawRef = rawList;
  lndTrainerRosterCache.rawLen = rawLen;
  lndTrainerRosterCache.result = built;

  // Sinkronkan TH_ROSTER_MAP dan reference global agar kompatibel dengan pemanggil lain
  TH_ROSTER_MAP.clear();
  built.byName.forEach((entry, k) => TH_ROSTER_MAP.set(k, entry));
  if (typeof window !== 'undefined') window.ACTIVE_LND_ROSTER = built;
  return built;
}

function lookupLndTrainer(nameOrKey, trainerId, data) {
  const roster = getLndTrainerRoster(data);
  const nKey = thNorm(nameOrKey);
  if (nKey && roster.byName.has(nKey)) return roster.byName.get(nKey);
  const tidKey = thCompactTrainerId(trainerId);
  if (tidKey && roster.byId.has(tidKey)) return roster.byId.get(tidKey);
  const nameAsId = thCompactTrainerId(nameOrKey);
  if (nameAsId && roster.byId.has(nameAsId)) return roster.byId.get(nameAsId);
  return null;
}

window.getLndTrainerRoster = getLndTrainerRoster;
window.lookupLndTrainer = lookupLndTrainer;
window.thMatchTrainerGroup = thMatchTrainerGroup;
window.thCanonicalGroupKey = thCanonicalGroupKey;
window.thCompactTrainerId = thCompactTrainerId;

function thParseHours(raw) {
  if (raw == null) return null;
  if (typeof raw === 'number') return isFinite(raw) && raw > 0 ? raw : null;
  const s = String(raw).toLowerCase().replace(/\u00a0/g, ' ').trim();
  if (!s || s === '-') return null;
  let m = s.match(/^(\d{1,3}):(\d{2})(?::(\d{2}))?$/);
  if (m) return ((+m[1]) + (+m[2]) / 60 + (m[3] ? (+m[3]) / 3600 : 0)) || null;
  m = s.match(/^(\d+(?:[.,]\d+)?)\s*([a-z]*)\.?$/);
  if (!m) return null;
  const n = parseFloat(m[1].replace(',', '.'));
  if (!(n > 0)) return null;
  const u = m[2];
  if (!u || /^(j|jam|h|hr|hrs|hour|hours)$/.test(u)) return n;
  if (/^(m|mnt|menit|min|mins|minute|minutes)$/.test(u)) return n / 60;
  if (/^(hari|day|days|d)$/.test(u)) return n * TRAINER_HOURS_PER_DAY;
  return null;
}

function thMakeDate(y, mo, d) {
  if (y < 2015 || y > 2040 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, mo - 1, d);
  return dt.getMonth() === mo - 1 ? dt : null;
}

function thParseDate(raw) {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'number') {
    if (raw < 30000 || raw > 80000) return null;
    const d = new Date(Math.round((raw - 25569) * 86400000));
    return thMakeDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  const s = String(raw).trim();
  let m = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
  if (m) return thMakeDate(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/);
  if (m) return thMakeDate(+m[3], +m[2], +m[1]);
  return null;
}

function thPad(n) { return (n < 10 ? '0' : '') + n; }
function thIso(d) { return d.getFullYear() + '-' + thPad(d.getMonth() + 1) + '-' + thPad(d.getDate()); }
function thMonday(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)); }
function thMonthLabel(key) { const p = key.split('-'); return TH_MONTHS[+p[1] - 1] + ' ' + p[0]; }
function thWeekLabel(key) {
  const p = key.split('-').map(Number);
  const a = new Date(p[0], p[1] - 1, p[2]);
  const b = new Date(p[0], p[1] - 1, p[2] + 6);
  const left = a.getDate() + ' ' + TH_MON_SHORT[a.getMonth()] + (a.getFullYear() !== b.getFullYear() ? ' ' + a.getFullYear() : '');
  return left + ' – ' + b.getDate() + ' ' + TH_MON_SHORT[b.getMonth()] + ' ' + b.getFullYear();
}
function thFmt(n) { return Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 }); }

function thBaseNorm(v) { return thNorm(v).replace(/\s+(training|pelatihan)$/g, '').trim(); }
function thFmtDateDisplay(raw) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return '—';
  const d = thParseDate(s);
  if (!d) return s;
  return `${thPad(d.getDate())} ${TH_MON_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

function thBuild(realizationRows, compRows) {
  const hoursByCode = new Map();
  const hoursByName = new Map();
  const nameByCode = new Map();
  const labelByCode = new Map(), labelByName = new Map();
  const baseTarget = new Map();
  const baseAmbiguous = new Set();
  let durationFilled = 0;
  let durationParsed = 0;
  compRows.forEach(c => {
    const label = String(c.competencyName || '').trim();
    const name = thNorm(label);
    if (label && name) {
      if (!labelByName.has(name)) labelByName.set(name, label);
      ['paniCompetencyCode', 'mdkaCompetencyCode'].forEach(f => {
        const code = String(c[f] || '').trim().toUpperCase();
        if (code && code !== '-') {
          if (!labelByCode.has(code)) labelByCode.set(code, label);
          if (!nameByCode.has(code)) nameByCode.set(code, name);
        }
      });
      const base = thBaseNorm(label);
      if (base && base !== name) {
        if (!baseTarget.has(base)) baseTarget.set(base, name);
        else if (baseTarget.get(base) !== name) baseAmbiguous.add(base);
      }
    }
    const rawDuration = c.trainingDuration;
    if (rawDuration != null && String(rawDuration).trim() !== '') durationFilled++;
    const hours = thParseHours(rawDuration);
    if (hours == null) return;
    durationParsed++;
    ['paniCompetencyCode', 'mdkaCompetencyCode'].forEach(field => {
      const code = String(c[field] || '').trim().toUpperCase();
      if (code && code !== '-' && !hoursByCode.has(code)) hoursByCode.set(code, hours);
    });
    if (name && !hoursByName.has(name)) hoursByName.set(name, hours);
  });

  const nameByBase = new Map();
  baseTarget.forEach((targetName, base) => {
    if (!baseAmbiguous.has(base)) nameByBase.set(base, targetName);
  });

  const invalidNames = ['', '-', '—', '–', '0', 'N/A', 'NA', 'NONE', 'NULL', 'TBA', 'TBD'];
  const cleanField = v => {
    const s = String(v == null ? '' : v).trim();
    return invalidNames.includes(s.toUpperCase()) ? '' : s;
  };
  const UNTITLED_KEY = '__untitled__';
  const now = new Date();
  const endToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const stats = { total: realizationRows.length, future: 0, cancelled: 0, incomplete: 0, duplicates: 0, noDate: 0, noHours: 0, untitled: 0, counted: 0,
    competencyRows: compRows.length, durationFilled, durationParsed };
  const rows = [];
  const seen = new Set();
  const unmatchedTopics = new Map();

  realizationRows.forEach(r => {
    const date = thParseDate(r.trainingDate);
    if (date && date > endToday) { stats.future++; return; }
    const statusKind = classifyRealizationStatus(r);
    if (statusKind === 'cancelled') { stats.cancelled++; return; }
    if (statusKind === 'incomplete') { stats.incomplete++; return; }

    const trainer = cleanField(r.trainerName || r.instructorName || r.trainer || r.instructor);
    const trainerId = cleanField(r.trainerId || r.instructorId || r.idTrainer || r.trainerEmployeeId);
    const code = cleanField(r.trainingCode).toUpperCase();
    const topic = cleanField(r.competencyTrainingTopic || r.trainingTopic || r.trainingName || r.topicTitle || r.trainingProgram);
    const empId = cleanField(r.employeeId).toUpperCase();
    const empName = cleanField(r.employeeName);
    const personKey = empId || thNorm(empName);
    const topicNorm = thNorm(topic);
    const topicBase = thBaseNorm(topic);
    const resolvedFromCode = code ? nameByCode.get(code) : '';
    const resolvedFromTopic = topicNorm
      ? (labelByName.has(topicNorm) ? topicNorm : (nameByBase.get(topicBase) || topicNorm))
      : '';
    const hasTraining = Boolean(resolvedFromCode || resolvedFromTopic || code);

    // Baris tanpa topik/kode maupun identitas peserta tidak dihitung sebagai sesi/peserta
    if (!hasTraining && !personKey) { stats.incomplete++; return; }

    const trainingKey = resolvedFromCode || resolvedFromTopic || code || UNTITLED_KEY;
    const isUntitled = trainingKey === UNTITLED_KEY;
    const iso = date ? thIso(date) : '';
    if (personKey) {
      const dedupe = [thNorm(trainer), iso, personKey, trainingKey].join('|');
      if (seen.has(dedupe)) { stats.duplicates++; return; }
      seen.add(dedupe);
    }

    let hours = code ? hoursByCode.get(code) : undefined;
    if (hours == null && resolvedFromTopic) hours = hoursByName.get(resolvedFromTopic);
    if (hours == null && topicBase && nameByBase.has(topicBase)) hours = hoursByName.get(nameByBase.get(topicBase));
    if (isUntitled) stats.untitled++;
    if (hours == null) {
      stats.noHours++;
      const label = topic || code || 'Topik belum diisi';
      unmatchedTopics.set(label, (unmatchedTopics.get(label) || 0) + 1);
    }
    if (!date) stats.noDate++;
    stats.counted++;
    rows.push({
      trainerKey: trainer ? thNorm(trainer) : '__missing__',
      trainer: trainer || 'Nama Trainer belum tersedia',
      trainerId,
      iso,
      monthKey: iso ? iso.slice(0, 7) : '',
      weekKey: date ? thIso(thMonday(date)) : '',
      trainingKey,
      isUntitled,
      trainingLabel: (code && labelByCode.get(code)) || (resolvedFromTopic && labelByName.get(resolvedFromTopic)) || topic || code || 'Topik belum diisi',
      hours: hours == null ? 0 : hours,
      hasHours: hours != null
    });
  });

  const months = new Set();
  const weeks = new Set();
  rows.forEach(r => { if (r.monthKey) months.add(r.monthKey); if (r.weekKey) weeks.add(r.weekKey); });
  const topUnmatched = Array.from(unmatchedTopics.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return {
    rows, stats, topUnmatched,
    months: Array.from(months).sort().reverse(),
    weeks: Array.from(weeks).sort().reverse()
  };
}

const TH_OTHER_GROUP = 'Trainer Lainnya';

function thAggregate(rows, data) {
  const roster = getLndTrainerRoster(data);
  const trainers = new Map();
  roster.list.forEach((t, order) => {
    trainers.set(t.nameKey, {
      key: t.nameKey,
      name: t.name,
      id: t.id,
      group: t.group,
      groupKey: t.groupKey,
      positionTitle: t.positionTitle || '',
      lndTitle: t.lndTitle || '',
      order,
      isOther: false,
      peserta: 0,
      jamPeserta: 0,
      sessions: new Map(),
      trainings: new Map()
    });
  });
  let missingTrainerRows = 0;
  let otherTrainerCount = 0;
  rows.forEach(r => {
    if ((!r.trainerKey || r.trainerKey === '__missing__') && !r.trainerId) {
      missingTrainerRows++;
      return;
    }
    const matchedRoster = lookupLndTrainer(r.trainerKey !== '__missing__' ? r.trainer : '', r.trainerId, data);
    const resolvedKey = matchedRoster ? matchedRoster.nameKey : r.trainerKey;
    if (!resolvedKey || resolvedKey === '__missing__') {
      missingTrainerRows++;
      return;
    }
    let t = trainers.get(resolvedKey);
    if (!t) {
      otherTrainerCount++;
      t = {
        key: resolvedKey,
        name: r.trainer,
        id: 'Di luar Lnd_Trainer_List',
        group: TH_OTHER_GROUP,
        groupKey: thNorm(TH_OTHER_GROUP),
        order: roster.list.length + otherTrainerCount,
        isOther: true,
        peserta: 0,
        jamPeserta: 0,
        sessions: new Map(),
        trainings: new Map()
      };
      trainers.set(resolvedKey, t);
    }
    t.peserta++;
    t.jamPeserta += r.hours;
    const sessionKey = r.iso + '|' + r.trainingKey;
    if (!r.isUntitled) {
      const prevSessHrs = t.sessions.has(sessionKey) ? t.sessions.get(sessionKey) : 0;
      t.sessions.set(sessionKey, Math.max(prevSessHrs, r.hours));
    }
    if (!t.trainings.has(r.trainingKey)) t.trainings.set(r.trainingKey, { label: r.trainingLabel, isUntitled: r.isUntitled, hours: r.hours, peserta: 0, jamPeserta: 0, sessions: new Set() });
    const tr = t.trainings.get(r.trainingKey);
    tr.peserta++;
    tr.jamPeserta += r.hours;
    if (r.iso || !r.isUntitled) tr.sessions.add(sessionKey);
  });
  const groupRank = g => {
    const idx = roster.groupOrder.indexOf(g);
    return idx === -1 ? roster.groupOrder.length : idx;
  };
  const all = Array.from(trainers.values()).map(t => {
    let jamMengajar = 0;
    t.sessions.forEach(h => { jamMengajar += h; });
    return { ...t, sesi: t.sessions.size, jamMengajar };
  });
  const rosterList = all.filter(t => !t.isOther)
    .sort((a, b) => groupRank(a.group) - groupRank(b.group) || b.jamPeserta - a.jamPeserta || b.peserta - a.peserta || a.order - b.order);
  const otherList = all.filter(t => t.isOther && t.peserta > 0)
    .sort((a, b) => b.jamPeserta - a.jamPeserta || b.peserta - a.peserta || a.name.localeCompare(b.name, 'id'));
  const list = rosterList.concat(otherList);
  return { list, rosterList, otherList, missingTrainerRows, otherTrainerCount, roster };
}

function syncTrainerHoursToggleAllBtn() {
  const btn = document.getElementById('trainer-hours-toggle-all');
  if (!btn) return;
  const toggles = Array.from(document.querySelectorAll('#trainer-hours-tbody [data-th-toggle]'));
  btn.classList.toggle('hidden', !toggles.length);
  if (!toggles.length) return;
  const allOpen = toggles.every(b => b.getAttribute('aria-expanded') === 'true');
  btn.textContent = allOpen ? 'Tutup semua' : 'Buka semua';
}

function syncTrainerHoursOtherToggleAllBtn() {
  const btn = document.getElementById('trainer-hours-other-toggle-all');
  if (!btn) return;
  const toggles = Array.from(document.querySelectorAll('#trainer-hours-other-tbody [data-th-other-toggle]'));
  btn.classList.toggle('hidden', !toggles.length);
  if (!toggles.length) return;
  const allOpen = toggles.every(b => b.getAttribute('aria-expanded') === 'true');
  btn.textContent = allOpen ? 'Tutup semua' : 'Buka semua';
}

let trainerHoursOtherSearch = '';
let trainerHoursOtherTimer = null;

function renderTrainerHoursSection(data) {
  const section = document.getElementById('trainer-hours-section');
  if (!section) return;
  const source = data || {};
  const realizationRows = Array.isArray(source.trainingRealization) ? source.trainingRealization : [];
  const compRows = Array.isArray(source.competencyList) ? source.competencyList : [];
  if (trainerHoursCache.rows !== realizationRows || trainerHoursCache.comp !== compRows) {
    trainerHoursCache.rows = realizationRows;
    trainerHoursCache.comp = compRows;
    trainerHoursCache.result = thBuild(realizationRows, compRows);
  }
  const built = trainerHoursCache.result;
  const state = trainerHoursState;

  const periods = state.mode === 'month' ? built.months : state.mode === 'week' ? built.weeks : [];
  if (state.mode !== 'all' && !periods.includes(state.period)) state.period = periods[0] || '';

  const select = document.getElementById('trainer-hours-period');
  if (select) {
    select.disabled = state.mode === 'all' || !periods.length;
    select.innerHTML = state.mode === 'all'
      ? '<option value="">Semua periode</option>'
      : (periods.length
        ? periods.map(p => `<option value="${escHtml(p)}"${p === state.period ? ' selected' : ''}>${escHtml(state.mode === 'month' ? thMonthLabel(p) : thWeekLabel(p))}</option>`).join('')
        : '<option value="">Tidak ada tanggal valid</option>');
  }
  document.querySelectorAll('[data-th-mode]').forEach(btn => {
    const active = btn.getAttribute('data-th-mode') === state.mode;
    btn.className = 'rounded-md px-3 py-1.5 font-label-sm text-label-sm ' + (active
      ? 'bg-surface-container-lowest font-semibold text-on-surface shadow-sm'
      : 'font-medium text-on-surface-variant');
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });

  const filtered = state.mode === 'all'
    ? built.rows
    : built.rows.filter(r => (state.mode === 'month' ? r.monthKey : r.weekKey) === state.period);
  const agg = thAggregate(filtered, source);
  const rosterMeta = agg.roster;

  // Sinkronkan filter kelompok Trainer L&D secara dinamis dari kolom Trainer (Kolom H) Lnd_Trainer_List
  const groupSelect = document.getElementById('trainer-hours-group');
  const dynamicGroups = rosterMeta.groups.length ? rosterMeta.groups : TH_LND_GROUP_DEFAULTS;
  const validGroupVals = new Set(['all', ...dynamicGroups.map(g => 'cat:' + thCanonicalGroupKey(g))]);
  if (!validGroupVals.has(state.group)) state.group = 'all';
  if (groupSelect) {
    groupSelect.innerHTML = '<option value="all">Semua Trainer L&amp;D</option>'
      + dynamicGroups.map(g => {
        const val = 'cat:' + thCanonicalGroupKey(g);
        return `<option value="${escHtml(val)}"${state.group === val ? ' selected' : ''}>${escHtml(g)}</option>`;
      }).join('');
    groupSelect.value = state.group;
  }

  const thSubEl = document.getElementById('trainer-hours-subtitle');
  if (thSubEl) {
    thSubEl.textContent = rosterMeta.isLive
      ? `Sumber roster dinamis: Lnd_Trainer_List (${thFmt(rosterMeta.list.length)} trainer dalam ${thFmt(rosterMeta.groups.length)} kelompok); Trainer Non-L&D ditampilkan pada tabel terpisah di bawah.`
      : `Sumber roster fallback (Lnd_Trainer_List belum termuat · ${thFmt(rosterMeta.list.length)} trainer); Trainer Non-L&D ditampilkan pada tabel terpisah di bawah.`;
  }

  // Tabel utama menampilkan seluruh kelompok resmi dari Lnd_Trainer_List (atau sesuai filter kategori Kolom H)
  const activeCatKey = state.group && state.group.startsWith('cat:') ? state.group.slice(4) : '';
  const rosterList = activeCatKey
    ? agg.rosterList.filter(t => thMatchTrainerGroup(t, activeCatKey))
    : agg.rosterList;
  const otherAll = agg.otherList;
  const namedRows = filtered.filter(r => r.trainerKey && r.trainerKey !== '__missing__');
  trainerHoursView = rosterList;

  let totalPeserta = 0, totalJamPeserta = 0, totalSesi = 0, totalJamMengajar = 0;
  const groupTotals = new Map();
  rosterList.forEach(t => {
    totalPeserta += t.peserta; totalJamPeserta += t.jamPeserta; totalSesi += t.sesi; totalJamMengajar += t.jamMengajar;
    const gt = groupTotals.get(t.group) || { count: 0, peserta: 0, sesi: 0, jamMengajar: 0, jamPeserta: 0 };
    gt.count++; gt.peserta += t.peserta; gt.sesi += t.sesi; gt.jamMengajar += t.jamMengajar; gt.jamPeserta += t.jamPeserta;
    groupTotals.set(t.group, gt);
  });

  let oAllPeserta = 0, oAllJamPeserta = 0, oAllSesi = 0, oAllJamMengajar = 0;
  otherAll.forEach(t => { oAllPeserta += t.peserta; oAllJamPeserta += t.jamPeserta; oAllSesi += t.sesi; oAllJamMengajar += t.jamMengajar; });

  const kpi = document.getElementById('trainer-hours-kpi');
  if (kpi) {
    const tile = (label, value, sub) => `<div class="rounded bg-surface-container-low p-space-sm"><span class="font-label-sm text-label-sm text-on-surface-variant">${label}</span><p class="font-headline-sm text-headline-sm font-semibold text-on-surface mt-1 tabular-nums">${value}</p>${sub ? `<span class="block font-mono text-[11px] text-on-surface-variant mt-0.5">${sub}</span>` : ''}</div>`;
    const subFor = extra => otherAll.length ? `+ ${thFmt(extra)} di Non-L&amp;D / Lainnya` : `${escHtml(rosterMeta.sourceLabel)} (${thFmt(rosterMeta.groups.length)} kelompok)`;
    kpi.innerHTML = tile('Jam Peserta', thFmt(totalJamPeserta), subFor(oAllJamPeserta))
      + tile('Peserta', thFmt(totalPeserta), subFor(oAllPeserta))
      + tile('Sesi', thFmt(totalSesi), subFor(oAllSesi))
      + tile('Jam Mengajar', thFmt(totalJamMengajar), subFor(oAllJamMengajar));
  }

  const linkIndex = getTrainerEvaluationLinkIndex(source);
  const sumTrainerMatchedEval = t => {
    let sum = 0, count = 0, sessions = 0;
    const seenSess = new Set();
    t.trainings.forEach(tr => {
      if (!tr || tr.isUntitled) return;
      tr.sessions.forEach(sessStr => {
        const iso = String(sessStr || '').split('|')[0];
        if (!iso || iso === 'nodate') return;
        const key = teSessionKey(iso, tr.label, t.name);
        if (!key || seenSess.has(key)) return;
        seenSess.add(key);
        const ev = linkIndex.evalBySession.get(key);
        if (ev) { sum += ev.sumRating; count += ev.count; sessions++; }
      });
    });
    return count ? { count, avg: sum / count, sessions } : null;
  };
  const renderTrainerEvalPill = (trainerName, stats) => stats
    ? `<button type="button" data-eval-date="${escHtml(state.mode === 'month' ? state.period : '')}" data-eval-module="" data-eval-trainer="${escHtml(trainerName)}" onclick="openEvaluationFromButton(this)" class="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer transition-colors" title="Lihat ${stats.count.toLocaleString('id-ID')} evaluasi terhubung (${stats.sessions} sesi)">★ ${stats.avg.toFixed(2)} (${stats.count.toLocaleString('id-ID')})</button>`
    : '';

  const body = document.getElementById('trainer-hours-tbody');
  if (body) {
    let lastGroup = '';
    body.innerHTML = rosterList.map((t, i) => {
      let header = '';
      if (t.group !== lastGroup) {
        const gt = groupTotals.get(t.group) || { count: 0, peserta: 0, sesi: 0, jamMengajar: 0, jamPeserta: 0 };
        header = `<tr class="bg-surface-container-low/90"><td colspan="5" class="py-2 px-3"><div class="flex flex-wrap items-center justify-between gap-2"><span class="font-label-sm text-label-sm font-semibold uppercase tracking-wide text-on-surface-variant">${escHtml(t.group)}</span><span class="font-mono text-[11px] text-on-surface-variant">${thFmt(gt.count)} trainer • ${thFmt(gt.peserta)} peserta • ${thFmt(gt.sesi)} sesi • ${thFmt(gt.jamMengajar)} jam mengajar • ${thFmt(gt.jamPeserta)} jam peserta</span></div></td></tr>`;
        lastGroup = t.group;
      }
      const moduleCount = Array.from(t.trainings.values()).filter(tr => !tr.isUntitled).length;
      const evalStats = sumTrainerMatchedEval(t);
      return header + `<tr class="hover:bg-surface-container-low/60 transition-colors${t.peserta ? '' : ' text-on-surface-variant'}">
        <td class="py-2.5 px-3"><div class="flex flex-wrap items-center gap-1.5"><button type="button" class="flex items-center gap-2 text-left font-medium ${t.peserta ? 'text-on-surface' : 'text-on-surface-variant'} hover:text-primary transition-colors cursor-pointer" aria-expanded="false" data-th-toggle="${i}" onclick="toggleTrainerHoursDetail(${i})"><span aria-hidden="true" class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-surface-container text-xs font-mono text-on-surface-variant" data-th-chevron>+</span><span title="${escHtml(t.id)}">${escHtml(t.name)}</span><span class="rounded-full bg-surface-container px-2 py-0.5 font-label-sm text-[11px] font-normal text-on-surface-variant">${thFmt(moduleCount)} topik</span></button>${renderTrainerEvalPill(t.name, evalStats)}</div></td>
        <td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(t.peserta)}</td>
        <td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(t.sesi)}</td>
        <td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(t.jamMengajar)}</td>
        <td class="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">${thFmt(t.jamPeserta)}</td>
      </tr>
      <tr class="hidden bg-surface-container-low/50" id="trainer-hours-detail-${i}"><td colspan="5" class="px-4 py-3">${t.peserta ? thDetailMarkup(t, linkIndex) : '<span class="text-on-surface-variant">Belum ada training pada periode ini.</span>'}</td></tr>`;
    }).join('');
  }
  syncTrainerHoursToggleAllBtn();
  const foot = document.getElementById('trainer-hours-tfoot');
  if (foot) {
    const totalLbl = activeCatKey
      ? `Total (${escHtml(dynamicGroups.find(g => thCanonicalGroupKey(g) === activeCatKey) || 'Kelompok Terpilih')})`
      : `Total Trainer L&amp;D (${escHtml(rosterMeta.sourceLabel)})`;
    foot.innerHTML = !rosterList.length ? '' : `<tr><td class="py-2.5 px-3">${totalLbl}</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(totalPeserta)}</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(totalSesi)}</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(totalJamMengajar)}</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(totalJamPeserta)}</td></tr>`;
  }

  // Tabel terpisah khusus Trainer Lainnya (tanpa header kelompok, datar & bisa dicari)
  const otherInput = document.getElementById('trainer-hours-other-search');
  if (otherInput && otherInput.value !== trainerHoursOtherSearch) otherInput.value = trainerHoursOtherSearch;
  const oq = trainerHoursOtherSearch.trim().toLocaleLowerCase('id-ID');
  const otherList = oq ? otherAll.filter(t => t.name.toLocaleLowerCase('id-ID').includes(oq)) : otherAll;

  let oPeserta = 0, oJamPeserta = 0, oSesi = 0, oJamMengajar = 0;
  otherList.forEach(t => { oPeserta += t.peserta; oJamPeserta += t.jamPeserta; oSesi += t.sesi; oJamMengajar += t.jamMengajar; });

  const otherCountEl = document.getElementById('trainer-hours-other-count');
  if (otherCountEl) {
    otherCountEl.textContent = oq
      ? `${thFmt(otherList.length)} dari ${thFmt(otherAll.length)} trainer`
      : `${thFmt(otherAll.length)} trainer`;
  }
  const otherSubEl = document.getElementById('trainer-hours-other-subtitle');
  if (otherSubEl) {
    otherSubEl.textContent = !otherAll.length
      ? `Tidak ada trainer di luar ${rosterMeta.sourceLabel} pada periode ini.`
      : (oq
        ? `Menampilkan ${thFmt(otherList.length)} dari ${thFmt(otherAll.length)} trainer Non-L&D • ${thFmt(oPeserta)} peserta • ${thFmt(oJamPeserta)} jam peserta.`
        : `${thFmt(otherAll.length)} trainer di luar ${rosterMeta.sourceLabel} • ${thFmt(oAllPeserta)} peserta • ${thFmt(oAllJamPeserta)} jam peserta.`);
  }
  const otherBody = document.getElementById('trainer-hours-other-tbody');
  if (otherBody) {
    otherBody.innerHTML = otherList.length
      ? otherList.map((t, i) => {
        const moduleCount = Array.from(t.trainings.values()).filter(tr => !tr.isUntitled).length;
        const evalStats = sumTrainerMatchedEval(t);
        return `<tr class="hover:bg-surface-container-low/60 transition-colors">
          <td class="py-2.5 px-3"><div class="flex flex-wrap items-center gap-1.5"><button type="button" class="flex items-center gap-2 text-left font-medium text-on-surface hover:text-primary transition-colors cursor-pointer" aria-expanded="false" data-th-other-toggle="${i}" onclick="toggleTrainerHoursOtherDetail(${i})"><span aria-hidden="true" class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-surface-container text-xs font-mono text-on-surface-variant" data-th-other-chevron>+</span><span>${escHtml(t.name)}</span><span class="rounded-full bg-surface-container px-2 py-0.5 font-label-sm text-[11px] font-normal text-on-surface-variant">${thFmt(moduleCount)} topik</span></button>${renderTrainerEvalPill(t.name, evalStats)}</div></td>
          <td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(t.peserta)}</td>
          <td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(t.sesi)}</td>
          <td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(t.jamMengajar)}</td>
          <td class="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">${thFmt(t.jamPeserta)}</td>
        </tr>
        <tr class="hidden bg-surface-container-low/50" id="trainer-hours-other-detail-${i}"><td colspan="5" class="px-4 py-3">${thDetailMarkup(t, linkIndex)}</td></tr>`;
      }).join('')
      : `<tr><td class="py-4 px-3 text-center text-on-surface-variant" colspan="5">${oq ? 'Tidak ada nama trainer lainnya yang cocok dengan pencarian.' : 'Belum ada Trainer Lainnya pada periode ini.'}</td></tr>`;
  }
  syncTrainerHoursOtherToggleAllBtn();
  const otherFoot = document.getElementById('trainer-hours-other-tfoot');
  if (otherFoot) {
    otherFoot.innerHTML = !otherList.length ? '' : `<tr><td class="py-2.5 px-3">Total (${oq ? 'Hasil Filter' : 'Trainer Lainnya'})</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(oPeserta)}</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(oSesi)}</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(oJamMengajar)}</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(oJamPeserta)}</td></tr>`;
  }

  const s = built.stats;
  const noteParts = [];
  let noteTitle = '';
  if (!s.competencyRows) noteParts.push('Data Competency List belum termuat.');
  else if (!s.durationParsed) noteParts.push('Kolom durasi Competency List belum terbaca.');
  else {
    const unmatchedRows = namedRows.filter(r => !r.hasHours);
    if (unmatchedRows.length) {
      const counts = new Map();
      unmatchedRows.forEach(r => counts.set(r.trainingLabel, (counts.get(r.trainingLabel) || 0) + 1));
      noteParts.push(`${thFmt(unmatchedRows.length)} peserta tanpa durasi (dihitung 0 jam).`);
      noteTitle = Array.from(counts.entries()).sort((a, c) => c[1] - a[1]).slice(0, 8).map(x => x[0]).join('\n');
    }
    if (agg.missingTrainerRows > 0) {
      noteParts.push(`${thFmt(agg.missingTrainerRows)} baris tanpa nama trainer tidak dimasukkan ke rincian per trainer.`);
    }
  }
  const noteText = noteParts.join(' ');
  const note = document.getElementById('trainer-hours-note');
  if (note) { note.textContent = noteText; note.title = noteTitle; note.classList.toggle('hidden', !noteText); }
}

function thDetailMarkup(t, linkIndex) {
  const items = Array.from(t.trainings.values()).sort((a, b) =>
    (a.isUntitled ? 1 : 0) - (b.isUntitled ? 1 : 0) || b.jamPeserta - a.jamPeserta || b.peserta - a.peserta || a.label.localeCompare(b.label, 'id')
  );
  return `<div class="rounded-md border border-surface-container bg-surface-container-lowest overflow-hidden"><table class="w-full text-left font-body-sm text-body-sm"><thead class="bg-surface-container-low text-on-surface-variant font-label-sm text-label-sm uppercase border-b border-surface-container"><tr><th class="py-2 px-3">Training</th><th class="py-2 px-3 text-right w-20">Sesi</th><th class="py-2 px-3 text-right w-24">Peserta</th><th class="py-2 px-3 text-right w-28">Jam/Peserta</th><th class="py-2 px-3 text-right w-28">Jam Peserta</th></tr></thead><tbody class="divide-y divide-surface-container/70">`
    + items.map(x => {
      let evalBadge = '';
      if (linkIndex && !x.isUntitled && x.sessions && x.sessions.size) {
        let eSum = 0, eCnt = 0;
        const seenEv = new Set();
        x.sessions.forEach(sessStr => {
          const iso = String(sessStr || '').split('|')[0];
          const k = teSessionKey(iso, x.label, t.name);
          if (!k || seenEv.has(k)) return;
          seenEv.add(k);
          const ev = linkIndex.evalBySession.get(k);
          if (ev) { eSum += ev.sumRating; eCnt += ev.count; }
        });
        if (eCnt > 0) {
          evalBadge = ` <button type="button" data-eval-date="" data-eval-module="${escHtml(x.label)}" data-eval-trainer="${escHtml(t.name)}" onclick="openEvaluationFromButton(this)" class="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer transition-colors" title="Lihat ${eCnt.toLocaleString('id-ID')} evaluasi terhubung untuk topik ini">★ ${(eSum / eCnt).toFixed(2)} (${eCnt.toLocaleString('id-ID')})</button>`;
        }
      }
      const titleCell = x.isUntitled
        ? `<span class="italic text-on-surface-variant">${escHtml(x.label)}</span> <span class="ml-1.5 inline-block rounded bg-surface-container px-1.5 py-0.5 font-label-sm text-[11px] text-on-surface-variant">Topik kosong di sumber</span>`
        : (!x.hours
          ? `<span>${escHtml(x.label)}</span> <span class="ml-1.5 inline-block rounded bg-secondary-fixed px-1.5 py-0.5 font-label-sm text-[11px] text-on-secondary-fixed">Belum ada durasi</span>${evalBadge}`
          : `${escHtml(x.label)}${evalBadge}`);
      const sesiCell = x.sessions.size ? thFmt(x.sessions.size) : '—';
      return `<tr class="${x.isUntitled ? 'bg-surface-container-low/40 text-on-surface-variant' : 'hover:bg-surface-container-low/50'}"><td class="py-2 px-3">${titleCell}</td><td class="py-2 px-3 text-right font-mono tabular-nums">${sesiCell}</td><td class="py-2 px-3 text-right font-mono tabular-nums">${thFmt(x.peserta)}</td><td class="py-2 px-3 text-right font-mono tabular-nums">${x.hours ? thFmt(x.hours) : '—'}</td><td class="py-2 px-3 text-right font-mono tabular-nums ${x.jamPeserta ? 'font-semibold text-on-surface' : 'text-on-surface-variant'}">${thFmt(x.jamPeserta)}</td></tr>`;
    }).join('')
    + '</tbody></table></div>';
}

window.toggleTrainerHoursDetail = index => {
  const row = document.getElementById('trainer-hours-detail-' + index);
  const button = document.querySelector(`[data-th-toggle="${index}"]`);
  if (!row || !button) return;
  const open = row.classList.contains('hidden');
  row.classList.toggle('hidden', !open);
  button.setAttribute('aria-expanded', String(open));
  const chevron = button.querySelector('[data-th-chevron]');
  if (chevron) chevron.textContent = open ? '−' : '+';
  syncTrainerHoursToggleAllBtn();
};
window.toggleAllTrainerHoursDetails = () => {
  const toggles = Array.from(document.querySelectorAll('#trainer-hours-tbody [data-th-toggle]'));
  if (!toggles.length) return;
  const shouldOpen = !toggles.every(b => b.getAttribute('aria-expanded') === 'true');
  toggles.forEach(button => {
    const index = button.getAttribute('data-th-toggle');
    const row = document.getElementById('trainer-hours-detail-' + index);
    if (!row) return;
    row.classList.toggle('hidden', !shouldOpen);
    button.setAttribute('aria-expanded', String(shouldOpen));
    const chevron = button.querySelector('[data-th-chevron]');
    if (chevron) chevron.textContent = shouldOpen ? '−' : '+';
  });
  syncTrainerHoursToggleAllBtn();
};
window.setTrainerHoursMode = mode => {
  if (!['all', 'month', 'week'].includes(mode)) return;
  trainerHoursState.mode = mode;
  trainerHoursState.period = '';
  renderTrainerHoursSection(window.EXCEL_DATA || {});
};
window.setTrainerHoursPeriod = value => {
  trainerHoursState.period = String(value || '');
  renderTrainerHoursSection(window.EXCEL_DATA || {});
};
window.setTrainerHoursGroup = value => {
  trainerHoursState.group = String(value || 'all');
  renderTrainerHoursSection(window.EXCEL_DATA || {});
};
window.toggleTrainerHoursOtherDetail = index => {
  const row = document.getElementById('trainer-hours-other-detail-' + index);
  const button = document.querySelector(`[data-th-other-toggle="${index}"]`);
  if (!row || !button) return;
  const open = row.classList.contains('hidden');
  row.classList.toggle('hidden', !open);
  button.setAttribute('aria-expanded', String(open));
  const chevron = button.querySelector('[data-th-other-chevron]');
  if (chevron) chevron.textContent = open ? '−' : '+';
  syncTrainerHoursOtherToggleAllBtn();
};
window.toggleAllTrainerHoursOtherDetails = () => {
  const toggles = Array.from(document.querySelectorAll('#trainer-hours-other-tbody [data-th-other-toggle]'));
  if (!toggles.length) return;
  const shouldOpen = !toggles.every(b => b.getAttribute('aria-expanded') === 'true');
  toggles.forEach(button => {
    const index = button.getAttribute('data-th-other-toggle');
    const row = document.getElementById('trainer-hours-other-detail-' + index);
    if (!row) return;
    row.classList.toggle('hidden', !shouldOpen);
    button.setAttribute('aria-expanded', String(shouldOpen));
    const chevron = button.querySelector('[data-th-other-chevron]');
    if (chevron) chevron.textContent = shouldOpen ? '−' : '+';
  });
  syncTrainerHoursOtherToggleAllBtn();
};
window.setTrainerHoursOtherSearch = value => {
  trainerHoursOtherSearch = String(value || '');
  clearTimeout(trainerHoursOtherTimer);
  trainerHoursOtherTimer = setTimeout(() => renderTrainerHoursSection(window.EXCEL_DATA || {}), 180);
};

// =========================================================================
// JAM KEGIATAN & TRAINING INSTRUKTUR HE (Sumber: heRecord / Operator & Armada)
// Skenario selaras dengan Jam Training per Trainer (Semua / Bulan / Minggu,
// Jam Peserta, Peserta, Sesi, Jam Mengajar, dan rincian expandable per instruktur)
// =========================================================================
const heTrainerHoursState = { mode: 'all', period: '', scope: 'all' };
const heTrainerHoursCache = { rows: null, result: null };
const HE_TH_GROUP_ORDER = [
  'Heavy Equipment',
  'Mobile Maintenance',
  'Processing',
  'Operation',
  'Safety',
  'Learning & Development Leader',
  'Heavy Equipment Instructor',
  'Mobile Maintenance Instructor',
  'Processing Instructor',
  'Learning & Development Leader & Other Trainers'
];

function heThBuild(heRows) {
  const list = Array.isArray(heRows) ? heRows : [];
  const invalidNames = ['', '-', '—', '–', '0', 'N/A', 'NA', 'NONE', 'NULL', 'TBA', 'TBD'];
  const cleanField = v => {
    const s = String(v == null ? '' : v).trim();
    return invalidNames.includes(s.toUpperCase()) ? '' : s;
  };
  const now = new Date();
  const endToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const stats = { total: list.length, future: 0, cancelled: 0, pendingRefresh: 0, duplicates: 0, noDate: 0, noHours: 0, counted: 0 };
  const rows = [];
  const seen = new Set();

  list.forEach(r => {
    const date = thParseDate(r.startDate) || thParseDate(r.endDate) || thParseDate(r.refresherDate);
    if (date && date > endToday) { stats.future++; return; }
    const remStatus = [r.remarks, r.refresherStatus, r.statusKimper].map(v => String(v == null ? '' : v).toLowerCase()).join(' ');
    if (REALIZATION_CANCEL_RE.test(remStatus)) { stats.cancelled++; return; }

    const cls = typeof classifyHeRow === 'function' ? classifyHeRow(r) : { isRefresh: true, isTraining: false, isAssessment: false };
    const parsedHrs = thParseHours(r.durationHours);
    const hasHours = parsedHrs != null && parsedHrs > 0;
    const hours = hasHours ? parsedHrs : 0;

    // Baris Refresh yang masih berstatus belum selesai (Not yet) tidak dihitung sebagai jam terlaksana
    const isPendingRefreshOnly = cls.isRefresh
      && cleanField(r.refresherStatus) && typeof isRefresherDone === 'function' && !isRefresherDone(r.refresherStatus);
    if (isPendingRefreshOnly) { stats.pendingRefresh++; return; }

    const trainer = cleanField(r.trainerName || r.instructorName || r.trainer || r.instructor);
    const trainerId = cleanField(r.trainerId || r.instructorId || r.idTrainer || r.trainerEmployeeId);
    const empId = cleanField(r.employeeId).toUpperCase();
    const empName = cleanField(r.employeeName);
    const personKey = empId || thNorm(empName);
    const baseActivity = cleanField(r.trainingType)
      || cleanField(r.sourceSheet)
      || (cls.isAssessment ? 'Assessment HE' : (cls.isTraining ? 'Training HE' : (cls.isRefresh ? 'Refresh Operator' : 'Kegiatan HE Lainnya')));
    const unit = cleanField(r.unitName || r.unitModel || r.unit);
    const activityLabel = unit ? `${baseActivity} — ${unit}` : baseActivity;
    const trainingKey = thNorm(activityLabel) || '__he_activity__';
    const iso = date ? thIso(date) : '';

    if (personKey) {
      const dedupe = [thNorm(trainer), iso, personKey, trainingKey].join('|');
      if (seen.has(dedupe)) { stats.duplicates++; return; }
      seen.add(dedupe);
    }

    const sc = typeof heExtractPrePost === 'function' ? heExtractPrePost(r) : { pre: null, post: null, delta: null };
    if (!hasHours) stats.noHours++;
    if (!date) stats.noDate++;
    stats.counted++;
    rows.push({
      trainerKey: trainer ? thNorm(trainer) : '__missing__',
      trainer: trainer || 'Nama Instruktur belum tersedia',
      trainerId,
      iso,
      monthKey: iso ? iso.slice(0, 7) : '',
      weekKey: date ? thIso(thMonday(date)) : '',
      trainingKey,
      trainingLabel: activityLabel,
      hours,
      hasHours,
      preTestScore: sc.pre,
      postTestScore: sc.post,
      scoreDelta: sc.delta,
      isRefresh: !!cls.isRefresh,
      isTraining: !!cls.isTraining,
      isAssessment: !!cls.isAssessment
    });
  });

  return { rows, stats };
}

function heThAggregate(rows, data) {
  const roster = getLndTrainerRoster(data);
  const trainers = new Map();
  roster.list.forEach((t, order) => {
    trainers.set(t.nameKey, { key: t.nameKey, name: t.name, id: t.id, group: t.group, order, isOther: false, peserta: 0, jamPeserta: 0, preSum: 0, preCnt: 0, postSum: 0, postCnt: 0, deltaSum: 0, deltaCnt: 0, sessions: new Map(), trainings: new Map() });
  });
  let missingTrainerRows = 0;
  let otherTrainerCount = 0;

  rows.forEach(r => {
    if ((!r.trainerKey || r.trainerKey === '__missing__') && !r.trainerId) {
      missingTrainerRows++;
      return;
    }
    const matchedRoster = lookupLndTrainer(r.trainerKey !== '__missing__' ? r.trainer : '', r.trainerId, data);
    const resolvedKey = matchedRoster ? matchedRoster.nameKey : r.trainerKey;
    if (!resolvedKey || resolvedKey === '__missing__') {
      missingTrainerRows++;
      return;
    }
    let t = trainers.get(resolvedKey);
    if (!t) {
      otherTrainerCount++;
      t = {
        key: resolvedKey,
        name: r.trainer,
        id: 'Instruktur HE / Di luar Lnd_Trainer_List',
        group: TH_OTHER_GROUP,
        order: roster.list.length + otherTrainerCount,
        isOther: true,
        peserta: 0,
        jamPeserta: 0,
        preSum: 0,
        preCnt: 0,
        postSum: 0,
        postCnt: 0,
        deltaSum: 0,
        deltaCnt: 0,
        sessions: new Map(),
        trainings: new Map()
      };
      trainers.set(resolvedKey, t);
    }
    t.peserta++;
    t.jamPeserta += r.hours;
    if (r.preTestScore != null) { t.preSum += r.preTestScore; t.preCnt++; }
    if (r.postTestScore != null) { t.postSum += r.postTestScore; t.postCnt++; }
    if (r.scoreDelta != null) { t.deltaSum += r.scoreDelta; t.deltaCnt++; }
    const sessionKey = (r.iso || 'nodate') + '|' + r.trainingKey;
    const prevSessHrs = t.sessions.has(sessionKey) ? t.sessions.get(sessionKey) : 0;
    t.sessions.set(sessionKey, Math.max(prevSessHrs, r.hours));

    if (!t.trainings.has(r.trainingKey)) {
      t.trainings.set(r.trainingKey, { label: r.trainingLabel, isUntitled: false, hours: r.hours, maxHours: r.hours, peserta: 0, jamPeserta: 0, preSum: 0, preCnt: 0, postSum: 0, postCnt: 0, deltaSum: 0, deltaCnt: 0, sessions: new Set() });
    }
    const tr = t.trainings.get(r.trainingKey);
    tr.peserta++;
    tr.jamPeserta += r.hours;
    if (r.preTestScore != null) { tr.preSum += r.preTestScore; tr.preCnt++; }
    if (r.postTestScore != null) { tr.postSum += r.postTestScore; tr.postCnt++; }
    if (r.scoreDelta != null) { tr.deltaSum += r.scoreDelta; tr.deltaCnt++; }
    if (r.hours > tr.maxHours) tr.maxHours = r.hours;
    tr.hours = tr.peserta ? (tr.jamPeserta / tr.peserta) : tr.maxHours;
    tr.sessions.add(sessionKey);
  });

  const heOrderNorm = HE_TH_GROUP_ORDER.map(g => thNorm(g));
  const groupRank = g => {
    let idx = heOrderNorm.indexOf(thNorm(g));
    if (idx === -1) idx = heOrderNorm.indexOf(thCanonicalGroupKey(g));
    return idx === -1 ? heOrderNorm.length : idx;
  };
  const list = Array.from(trainers.values()).map(t => {
    let jamMengajar = 0;
    t.sessions.forEach(h => { jamMengajar += h; });
    const avgPre = t.preCnt > 0 ? t.preSum / t.preCnt : null;
    const avgPost = t.postCnt > 0 ? t.postSum / t.postCnt : null;
    const avgDelta = t.deltaCnt > 0 ? t.deltaSum / t.deltaCnt : (avgPre != null && avgPost != null ? avgPost - avgPre : null);
    return { ...t, sesi: t.sessions.size, jamMengajar, avgPre, avgPost, avgDelta };
  }).sort((a, b) => groupRank(a.group) - groupRank(b.group) || b.jamPeserta - a.jamPeserta || b.peserta - a.peserta || a.order - b.order);

  return { list, missingTrainerRows, otherTrainerCount, roster };
}

function heThDetailMarkup(t) {
  const items = Array.from(t.trainings.values()).sort((a, b) =>
    b.jamPeserta - a.jamPeserta || b.peserta - a.peserta || a.label.localeCompare(b.label, 'id')
  );
  return `<div class="rounded-md border border-surface-container bg-surface-container-lowest overflow-hidden"><table class="w-full text-left font-body-sm text-body-sm"><thead class="bg-surface-container-low text-on-surface-variant font-label-sm text-label-sm uppercase border-b border-surface-container"><tr><th class="py-2 px-3">Kegiatan / Unit HE</th><th class="py-2 px-3 text-right w-16">Sesi</th><th class="py-2 px-3 text-right w-20">Peserta</th><th class="py-2 px-3 text-right w-24">Jam/Peserta</th><th class="py-2 px-3 text-right w-24">Jam Peserta</th><th class="py-2 px-3 text-right w-20">Avg Pre</th><th class="py-2 px-3 text-right w-20">Avg Post</th></tr></thead><tbody class="divide-y divide-surface-container/70">`
    + items.map(x => {
      const avgPre = x.preCnt > 0 ? x.preSum / x.preCnt : null;
      const avgPost = x.postCnt > 0 ? x.postSum / x.postCnt : null;
      const sesiCell = x.sessions.size ? thFmt(x.sessions.size) : '—';
      return `<tr class="hover:bg-surface-container-low/50">
        <td class="py-2 px-3">${escHtml(x.label)}</td>
        <td class="py-2 px-3 text-right font-mono tabular-nums">${sesiCell}</td>
        <td class="py-2 px-3 text-right font-mono tabular-nums">${thFmt(x.peserta)}</td>
        <td class="py-2 px-3 text-right font-mono tabular-nums">${x.hours ? thFmt(x.hours) : '—'}</td>
        <td class="py-2 px-3 text-right font-mono tabular-nums ${x.jamPeserta ? 'font-semibold text-on-surface' : 'text-on-surface-variant'}">${thFmt(x.jamPeserta)}</td>
        <td class="py-2 px-3 text-right font-mono tabular-nums ${heScoreToneClass(avgPre)}">${avgPre != null ? avgPre.toFixed(1) : '—'}</td>
        <td class="py-2 px-3 text-right font-mono tabular-nums ${heScoreToneClass(avgPost)}">${avgPost != null ? avgPost.toFixed(1) : '—'}</td>
      </tr>`;
    }).join('')
    + '</tbody></table></div>';
}

function syncHeTrainerHoursToggleAllBtn() {
  const btn = document.getElementById('he-trainer-hours-toggle-all');
  if (!btn) return;
  const toggles = Array.from(document.querySelectorAll('#he-trainer-hours-tbody [data-he-th-toggle]'));
  btn.classList.toggle('hidden', !toggles.length);
  if (!toggles.length) return;
  const allOpen = toggles.every(b => b.getAttribute('aria-expanded') === 'true');
  btn.textContent = allOpen ? 'Tutup semua' : 'Buka semua';
}

function renderHeTrainerHoursSection(data) {
  const section = document.getElementById('he-trainer-hours-section');
  if (!section) return;
  const source = data || {};
  const heRows = getSheetData(source, 'heRecord', 'refreshOperator', 'miningEngineeringOperators');
  if (heTrainerHoursCache.rows !== heRows) {
    heTrainerHoursCache.rows = heRows;
    heTrainerHoursCache.result = heThBuild(heRows);
  }
  const built = heTrainerHoursCache.result;
  const state = heTrainerHoursState;

  const scopedRows = state.scope === 'all'
    ? built.rows
    : built.rows.filter(r => state.scope === 'refresh' ? r.isRefresh : state.scope === 'training' ? r.isTraining : r.isAssessment);

  const monthSet = new Set(), weekSet = new Set();
  scopedRows.forEach(r => { if (r.monthKey) monthSet.add(r.monthKey); if (r.weekKey) weekSet.add(r.weekKey); });
  const months = Array.from(monthSet).sort().reverse();
  const weeks = Array.from(weekSet).sort().reverse();

  const periods = state.mode === 'month' ? months : state.mode === 'week' ? weeks : [];
  if (state.mode !== 'all' && !periods.includes(state.period)) state.period = periods[0] || '';

  const scopeSel = document.getElementById('he-trainer-hours-scope');
  if (scopeSel && scopeSel.value !== state.scope) scopeSel.value = state.scope;

  const select = document.getElementById('he-trainer-hours-period');
  if (select) {
    select.disabled = state.mode === 'all' || !periods.length;
    select.innerHTML = state.mode === 'all'
      ? '<option value="">Semua periode</option>'
      : (periods.length
        ? periods.map(p => `<option value="${escHtml(p)}"${p === state.period ? ' selected' : ''}>${escHtml(state.mode === 'month' ? thMonthLabel(p) : thWeekLabel(p))}</option>`).join('')
        : '<option value="">Tidak ada tanggal valid</option>');
  }
  document.querySelectorAll('[data-he-th-mode]').forEach(btn => {
    const active = btn.getAttribute('data-he-th-mode') === state.mode;
    btn.className = 'rounded-md px-3 py-1.5 font-label-sm text-label-sm ' + (active
      ? 'bg-surface-container-lowest font-semibold text-on-surface shadow-sm'
      : 'font-medium text-on-surface-variant');
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });

  const filtered = state.mode === 'all'
    ? scopedRows
    : scopedRows.filter(r => (state.mode === 'month' ? r.monthKey : r.weekKey) === state.period);
  const agg = heThAggregate(filtered, source);
  const list = agg.list.filter(t => t.peserta > 0);
  const namedRows = filtered.filter(r => r.trainerKey && r.trainerKey !== '__missing__');

  let totalPeserta = 0, totalJamPeserta = 0, totalSesi = 0, totalJamMengajar = 0;
  let totalPreSum = 0, totalPreCnt = 0, totalPostSum = 0, totalPostCnt = 0;
  list.forEach(t => {
    totalPeserta += t.peserta; totalJamPeserta += t.jamPeserta; totalSesi += t.sesi; totalJamMengajar += t.jamMengajar;
    totalPreSum += (t.preSum || 0); totalPreCnt += (t.preCnt || 0);
    totalPostSum += (t.postSum || 0); totalPostCnt += (t.postCnt || 0);
  });
  const totAvgPre = totalPreCnt > 0 ? totalPreSum / totalPreCnt : null;
  const totAvgPost = totalPostCnt > 0 ? totalPostSum / totalPostCnt : null;

  const kpi = document.getElementById('he-trainer-hours-kpi');
  if (kpi) {
    const tile = (label, value) => `<div class="rounded bg-surface-container-low p-space-sm"><span class="font-label-sm text-label-sm text-on-surface-variant">${label}</span><p class="font-headline-sm text-headline-sm font-semibold text-on-surface mt-1 tabular-nums">${value}</p></div>`;
    kpi.innerHTML = tile('Jam Peserta', thFmt(totalJamPeserta))
      + tile('Peserta', thFmt(totalPeserta))
      + tile('Sesi', thFmt(totalSesi))
      + tile('Jam Mengajar', thFmt(totalJamMengajar));
  }

  const body = document.getElementById('he-trainer-hours-tbody');
  if (body) {
    let lastGroup = '';
    body.innerHTML = list.map((t, i) => {
      const header = t.group !== lastGroup ? `<tr class="bg-surface-container-low/90"><td colspan="7" class="py-2 px-3 font-label-sm text-label-sm font-semibold uppercase tracking-wide text-on-surface-variant">${escHtml(t.group)}</td></tr>` : '';
      lastGroup = t.group;
      const activityCount = t.trainings.size;
      const postTitle = t.postCnt ? `${t.postCnt} nilai Post-Test` : 'Belum ada nilai Post-Test';
      return header + `<tr class="hover:bg-surface-container-low/60 transition-colors">
        <td class="py-2.5 px-3"><button type="button" class="flex items-center gap-2 text-left font-medium text-on-surface hover:text-primary transition-colors cursor-pointer" aria-expanded="false" data-he-th-toggle="${i}" onclick="toggleHeTrainerHoursDetail(${i})"><span aria-hidden="true" class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-surface-container text-xs font-mono text-on-surface-variant" data-he-th-chevron>+</span><span title="${escHtml(t.id)}">${escHtml(t.name)}</span><span class="rounded-full bg-surface-container px-2 py-0.5 font-label-sm text-[11px] font-normal text-on-surface-variant">${thFmt(activityCount)} kegiatan</span></button></td>
        <td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(t.peserta)}</td>
        <td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(t.sesi)}</td>
        <td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(t.jamMengajar)}</td>
        <td class="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">${thFmt(t.jamPeserta)}</td>
        <td class="py-2.5 px-3 text-right font-mono tabular-nums ${heScoreToneClass(t.avgPre)}" title="${t.preCnt ? t.preCnt + ' nilai Pre-Test' : 'Belum ada nilai Pre-Test'}">${t.avgPre != null ? t.avgPre.toFixed(1) : '—'}</td>
        <td class="py-2.5 px-3 text-right font-mono tabular-nums ${heScoreToneClass(t.avgPost)}" title="${escHtml(postTitle)}">${t.avgPost != null ? t.avgPost.toFixed(1) : '—'}</td>
      </tr>
      <tr class="hidden bg-surface-container-low/50" id="he-trainer-hours-detail-${i}"><td colspan="7" class="px-4 py-3">${heThDetailMarkup(t)}</td></tr>`;
    }).join('') || `<tr><td class="py-6 px-3 text-center text-on-surface-variant" colspan="7">${heRows.length ? 'Belum ada kegiatan instruktur HE pada filter/periode ini.' : 'Belum ada data heRecord.'}</td></tr>`;
  }
  syncHeTrainerHoursToggleAllBtn();

  const foot = document.getElementById('he-trainer-hours-tfoot');
  if (foot) {
    foot.innerHTML = !list.length ? '' : `<tr><td class="py-2.5 px-3">Total</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(totalPeserta)}</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(totalSesi)}</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(totalJamMengajar)}</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(totalJamPeserta)}</td><td class="py-2.5 px-3 text-right font-mono tabular-nums ${heScoreToneClass(totAvgPre)}">${totAvgPre != null ? totAvgPre.toFixed(1) : '—'}</td><td class="py-2.5 px-3 text-right font-mono tabular-nums ${heScoreToneClass(totAvgPost)}">${totAvgPost != null ? totAvgPost.toFixed(1) : '—'}</td></tr>`;
  }

  const noteParts = [];
  const noDurRows = namedRows.filter(r => !r.hasHours).length;
  if (noDurRows > 0) noteParts.push(`${thFmt(noDurRows)} rekaman instruktur belum memiliki kolom Durasi/ Jam (dihitung 0 jam, tetap masuk hitungan peserta & sesi).`);
  if (agg.missingTrainerRows > 0) noteParts.push(`${thFmt(agg.missingTrainerRows)} rekaman tanpa nama instruktur tidak masuk rincian per instruktur.`);
  if (built.stats.pendingRefresh > 0) noteParts.push(`${thFmt(built.stats.pendingRefresh)} baris Refresh berstatus belum selesai dikecualikan dari jam terlaksana.`);
  const noteText = noteParts.join(' ');
  const note = document.getElementById('he-trainer-hours-note');
  if (note) { note.textContent = noteText; note.classList.toggle('hidden', !noteText); }
}

window.toggleHeTrainerHoursDetail = index => {
  const row = document.getElementById('he-trainer-hours-detail-' + index);
  const button = document.querySelector(`[data-he-th-toggle="${index}"]`);
  if (!row || !button) return;
  const open = row.classList.contains('hidden');
  row.classList.toggle('hidden', !open);
  button.setAttribute('aria-expanded', String(open));
  const chevron = button.querySelector('[data-he-th-chevron]');
  if (chevron) chevron.textContent = open ? '−' : '+';
  syncHeTrainerHoursToggleAllBtn();
};
window.toggleAllHeTrainerHoursDetails = () => {
  const toggles = Array.from(document.querySelectorAll('#he-trainer-hours-tbody [data-he-th-toggle]'));
  if (!toggles.length) return;
  const shouldOpen = !toggles.every(b => b.getAttribute('aria-expanded') === 'true');
  toggles.forEach(button => {
    const index = button.getAttribute('data-he-th-toggle');
    const row = document.getElementById('he-trainer-hours-detail-' + index);
    if (!row) return;
    row.classList.toggle('hidden', !shouldOpen);
    button.setAttribute('aria-expanded', String(shouldOpen));
    const chevron = button.querySelector('[data-he-th-chevron]');
    if (chevron) chevron.textContent = shouldOpen ? '−' : '+';
  });
  syncHeTrainerHoursToggleAllBtn();
};
window.setHeTrainerHoursMode = mode => {
  if (!['all', 'month', 'week'].includes(mode)) return;
  heTrainerHoursState.mode = mode;
  heTrainerHoursState.period = '';
  renderHeTrainerHoursSection(window.EXCEL_DATA || {});
};
window.setHeTrainerHoursPeriod = value => {
  heTrainerHoursState.period = String(value || '');
  renderHeTrainerHoursSection(window.EXCEL_DATA || {});
};
window.setHeTrainerHoursScope = scope => {
  if (!['all', 'refresh', 'training', 'assessment'].includes(scope)) return;
  heTrainerHoursState.scope = scope;
  heTrainerHoursState.period = '';
  renderHeTrainerHoursSection(window.EXCEL_DATA || {});
};

let activeTrainerActivitySubTab = 'activity';
const TE_ASPECTS = [
  { key: 'kesesuaianPelatihan', label: 'Kesesuaian Pelatihan', short: 'Kesesuaian', group: 'program' },
  { key: 'kualitasMateri', label: 'Kualitas Materi', short: 'Kualitas Materi', group: 'program' },
  { key: 'metodePembelajaran', label: 'Metode Pembelajaran', short: 'Metode', group: 'program' },
  { key: 'fasilitasPelatihan', label: 'Fasilitas Pelatihan', short: 'Fasilitas', group: 'program' },
  { key: 'manfaatPelatihan', label: 'Manfaat Pelatihan', short: 'Manfaat', group: 'program' },
  { key: 'penguasaanMateri', label: 'Penguasaan Materi', short: 'Penguasaan Materi', group: 'trainer' },
  { key: 'komunikasiPelatih', label: 'Komunikasi Pelatih', short: 'Komunikasi', group: 'trainer' },
  { key: 'kompetensiPelatih', label: 'Kompetensi & Pemahaman', short: 'Kompetensi', group: 'trainer' },
  { key: 'keterlibatanPeserta', label: 'Keterlibatan Peserta', short: 'Keterlibatan', group: 'trainer' },
  { key: 'responsivitasPelatih', label: 'Responsivitas Pelatih', short: 'Responsivitas', group: 'trainer' }
];
const TE_SESSIONS_PAGE_SIZE = 15;
const TE_ROWS_PAGE_SIZE = 25;
const trainingEvalState = {
  search: '',
  month: 'ALL',
  trainer: 'ALL',
  module: 'ALL',
  link: 'all',
  dateIso: '',
  rankMode: 'trainer',
  viewMode: 'sessions',
  sessionsPage: 1,
  rowsPage: 1,
  expandedSessions: new Set(),
  showAllFeedbackSessions: new Set()
};
let trainingEvalSearchTimer = null;
const trainerEvalLinkCache = { evalRef: null, realRef: null, actRef: null, heRef: null, compRef: null, result: null };

function teTopicMatchKey(v) {
  return thNorm(v)
    .replace(/\b(at|di|in|on|the|and|dan|for|untuk)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s+(training|pelatihan)$/g, '')
    .trim();
}
function teSessionKey(iso, topic, trainer) {
  const d = String(iso || '').trim();
  const m = teTopicMatchKey(topic);
  const t = thNorm(trainer);
  return (d && m && t) ? `${d}|${m}|${t}` : '';
}
function teParseScore(raw) {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 && raw <= 5 ? raw : null;
  const n = parseFloat(String(raw).replace(',', '.').trim());
  return Number.isFinite(n) && n > 0 && n <= 5 ? n : null;
}
function teCleanText(raw) {
  const s = String(raw == null ? '' : raw).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  return s;
}
function teIsMeaningfulComment(raw) {
  const s = teCleanText(raw);
  if (!s) return false;
  const alnum = s.replace(/[^a-zA-Z0-9]/g, '');
  return alnum.length >= 3;
}
function teScoreBadgeClass(score) {
  if (score == null) return 'bg-surface-container text-on-surface-variant border-outline-variant/50';
  if (score >= 4.5) return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (score >= 4.0) return 'bg-sky-50 text-sky-900 border-sky-200';
  return 'bg-amber-50 text-amber-800 border-amber-200';
}
function teBarColor(score) {
  if (score == null) return 'bg-outline-variant';
  if (score >= 4.7) return 'bg-primary';
  if (score >= 4.2) return 'bg-tertiary';
  return 'bg-warning';
}
function teStarsMarkup(score) {
  if (score == null || !Number.isFinite(score)) return '';
  let html = '';
  for (let i = 1; i <= 5; i++) {
    const icon = score >= i - 0.25 ? 'star' : (score >= i - 0.75 ? 'star_half' : 'star_border');
    html += `<span class="material-symbols-outlined text-[16px]" style="color:#C8A55F">${icon}</span>`;
  }
  return html;
}
function tePickDisplayLabel(freqMap, fallback) {
  let best = fallback || '', bestCnt = -1;
  freqMap.forEach((cnt, label) => {
    if (cnt > bestCnt) { best = label; bestCnt = cnt; }
  });
  return best;
}

function getTrainerEvaluationLinkIndex(data) {
  const source = data || {};
  const evalRowsRaw = Array.isArray(source.trainingEvaluation) ? source.trainingEvaluation : [];
  const realRowsRaw = Array.isArray(source.trainingRealization) ? source.trainingRealization : [];
  const actRowsRaw = Array.isArray(source.trainerActivity) ? source.trainerActivity : [];
  const heRowsRaw = getSheetData(source, 'heRecord', 'refreshOperator', 'miningEngineeringOperators');
  const compRowsRaw = Array.isArray(source.competencyList) ? source.competencyList : [];

  if (
    trainerEvalLinkCache.result
    && trainerEvalLinkCache.evalRef === evalRowsRaw
    && trainerEvalLinkCache.realRef === realRowsRaw
    && trainerEvalLinkCache.actRef === actRowsRaw
    && trainerEvalLinkCache.heRef === heRowsRaw
    && trainerEvalLinkCache.compRef === compRowsRaw
  ) {
    return trainerEvalLinkCache.result;
  }

  const invalidNames = new Set(['', '-', '—', '–', '0', 'N/A', 'NA', 'NONE', 'NULL', 'TBA', 'TBD']);
  const cleanField = v => {
    const s = teCleanText(v);
    return invalidNames.has(s.toUpperCase()) ? '' : s;
  };

  // Parse all evaluation rows first so we know which dates need cross-referencing in large sheets
  const evalDateSet = new Set();
  const parsedEvalRows = evalRowsRaw.map((raw, idx) => {
    const dt = thParseDate(raw.trainingDate);
    const dateIso = dt ? thIso(dt) : '';
    if (dateIso) evalDateSet.add(dateIso);
    const monthKey = dateIso ? dateIso.slice(0, 7) : '';
    const company = cleanField(raw.company);
    const moduleRaw = cleanField(raw.trainingModule || raw.competencyTrainingTopic || raw.trainingTopic);
    const trainerRaw = cleanField(raw.trainerName || raw.instructorName || raw.trainer);
    const moduleKey = teTopicMatchKey(moduleRaw);
    const trainerKey = thNorm(trainerRaw);

    const scores = {};
    let allSum = 0, allCnt = 0, progSum = 0, progCnt = 0, trnSum = 0, trnCnt = 0;
    TE_ASPECTS.forEach(a => {
      const sc = teParseScore(raw[a.key]);
      scores[a.key] = sc;
      if (sc != null) {
        allSum += sc; allCnt++;
        if (a.group === 'program') { progSum += sc; progCnt++; }
        else { trnSum += sc; trnCnt++; }
      }
    });
    const avgFromCol = teParseScore(raw.averageRating);
    const averageRating = avgFromCol != null ? avgFromCol : (allCnt ? allSum / allCnt : null);
    const programAvg = progCnt ? progSum / progCnt : null;
    const trainerAvg = trnCnt ? trnSum / trnCnt : null;

    const sessionKey = teSessionKey(dateIso, moduleRaw, trainerRaw);
    const groupKey = `${dateIso || 'nodate'}|${moduleKey || 'nomod'}|${trainerKey || 'notrainer'}`;
    return {
      idx,
      dateIso,
      dateLabel: thFmtDateDisplay(raw.trainingDate),
      monthKey,
      company: company || '—',
      moduleRaw: moduleRaw || 'Modul belum diisi',
      trainerRaw: trainerRaw || 'Trainer belum diisi',
      moduleKey,
      trainerKey,
      sessionKey,
      groupKey,
      scores,
      averageRating,
      programAvg,
      trainerAvg,
      sudahBagus: teCleanText(raw.sudahBagus),
      perluDitingkatkan: teCleanText(raw.perluDitingkatkan)
    };
  });

  // Lookup competency durations (192 rows)
  const compDurationByTopic = new Map();
  compRowsRaw.forEach(c => {
    const k = teTopicMatchKey(c.competencyName);
    const dur = cleanField(c.trainingDuration);
    if (k && dur && !compDurationByTopic.has(k)) compDurationByTopic.set(k, dur);
  });

  // Cross-reference only on dates present in trainingEvaluation for O(N) fast scanning
  const realizationIndex = new Map();
  const activityIndex = new Map();
  const heIndex = new Map();

  if (evalDateSet.size > 0) {
    realRowsRaw.forEach(r => {
      const dt = thParseDate(r.trainingDate);
      if (!dt) return;
      const iso = thIso(dt);
      if (!evalDateSet.has(iso)) return;
      if (typeof classifyRealizationStatus === 'function' && classifyRealizationStatus(r) === 'cancelled') return;
      const trainer = cleanField(r.trainerName || r.instructorName || r.trainer || r.instructor);
      const topic = cleanField(r.competencyTrainingTopic || r.trainingTopic || r.trainingName || r.topicTitle);
      const key = teSessionKey(iso, topic, trainer);
      if (!key) return;

      let entry = realizationIndex.get(key);
      if (!entry) {
        entry = {
          dateIso: iso,
          topicLabel: topic,
          trainerName: trainer,
          participantKeys: new Set(),
          rowCount: 0,
          departments: new Map(),
          categories: new Set(),
          durationLabel: compDurationByTopic.get(teTopicMatchKey(topic)) || ''
        };
        realizationIndex.set(key, entry);
      }
      const empId = cleanField(r.employeeId).toUpperCase();
      const empName = cleanField(r.employeeName);
      const personKey = empId || thNorm(empName);
      if (personKey) {
        if (entry.participantKeys.has(personKey)) return;
        entry.participantKeys.add(personKey);
      }
      entry.rowCount++;
      const dept = cleanField(r.department);
      if (dept) entry.departments.set(dept, (entry.departments.get(dept) || 0) + 1);
      const cat = cleanField(r.trainingCategory || r.competencyType);
      if (cat) entry.categories.add(cat);
    });

    actRowsRaw.forEach(r => {
      const dt = thParseDate(r.timestampInput);
      if (!dt) return;
      const iso = thIso(dt);
      if (!evalDateSet.has(iso)) return;
      const trainer = cleanField(r.instructorName || r.trainerName || r.trainer || r.instructor);
      const topic = cleanField(r.trainingProgram);
      const key = teSessionKey(iso, topic, trainer);
      if (!key) return;
      if (!activityIndex.has(key)) activityIndex.set(key, []);
      activityIndex.get(key).push({
        idLaporan: cleanField(r.iDLaporan),
        shift: cleanField(r.shift),
        location: cleanField(r.location),
        totalPeserta: cleanField(r.totalPeserta),
        remark: cleanField(r.remark),
        docUrl: cleanField(r.linkDokumentasiGDrive),
        trainerName: trainer,
        trainingProgram: topic
      });
    });

    heRowsRaw.forEach(r => {
      const dt = thParseDate(r.startDate) || thParseDate(r.endDate) || thParseDate(r.refresherDate);
      if (!dt) return;
      const iso = thIso(dt);
      if (!evalDateSet.has(iso)) return;
      const trainer = cleanField(r.trainerName || r.instructorName || r.trainer || r.instructor);
      const topic = cleanField(r.trainingType || r.sourceSheet);
      const key = teSessionKey(iso, topic, trainer);
      if (!key) return;
      if (!heIndex.has(key)) heIndex.set(key, []);
      heIndex.get(key).push({
        unitName: cleanField(r.unitName),
        company: cleanField(r.company),
        durationHours: cleanField(r.durationHours),
        status: cleanField(r.refresherStatus || r.statusKimper || r.remarks),
        trainerName: trainer,
        trainingType: topic
      });
    });
  }

  // Group evaluation rows into sessions & attach connections
  const sessionMap = new Map();
  const evalBySession = new Map();
  const evalByTrainer = new Map();
  const trainerLabelFreq = new Map();
  const moduleLabelFreq = new Map();

  parsedEvalRows.forEach(row => {
    if (row.trainerKey) {
      if (!trainerLabelFreq.has(row.trainerKey)) trainerLabelFreq.set(row.trainerKey, new Map());
      const fm = trainerLabelFreq.get(row.trainerKey);
      fm.set(row.trainerRaw, (fm.get(row.trainerRaw) || 0) + 1);
    }
    if (row.moduleKey) {
      if (!moduleLabelFreq.has(row.moduleKey)) moduleLabelFreq.set(row.moduleKey, new Map());
      const fm = moduleLabelFreq.get(row.moduleKey);
      fm.set(row.moduleRaw, (fm.get(row.moduleRaw) || 0) + 1);
    }

    const linkedReal = row.sessionKey ? (realizationIndex.get(row.sessionKey) || null) : null;
    const linkedAct = row.sessionKey ? (activityIndex.get(row.sessionKey) || null) : null;
    const linkedHe = row.sessionKey ? (heIndex.get(row.sessionKey) || null) : null;
    row.linkedRealization = linkedReal;
    row.linkedActivity = linkedAct;
    row.linkedHe = linkedHe;
    row.isLinked = Boolean(linkedReal || linkedAct || linkedHe);

    let sess = sessionMap.get(row.groupKey);
    if (!sess) {
      sess = {
        key: row.groupKey,
        sessionKey: row.sessionKey,
        dateIso: row.dateIso,
        dateLabel: row.dateLabel,
        monthKey: row.monthKey,
        moduleKey: row.moduleKey,
        trainerKey: row.trainerKey,
        moduleLabel: row.moduleRaw,
        trainerLabel: row.trainerRaw,
        rows: [],
        companies: new Set(),
        sumRating: 0,
        ratingCount: 0,
        aspectSums: Object.fromEntries(TE_ASPECTS.map(a => [a.key, 0])),
        aspectCounts: Object.fromEntries(TE_ASPECTS.map(a => [a.key, 0])),
        linkedRealization: linkedReal,
        linkedActivity: linkedAct,
        linkedHe: linkedHe,
        isLinked: row.isLinked
      };
      sessionMap.set(row.groupKey, sess);
    }
    sess.rows.push(row);
    if (row.company && row.company !== '—') sess.companies.add(row.company);
    if (row.averageRating != null) { sess.sumRating += row.averageRating; sess.ratingCount++; }
    TE_ASPECTS.forEach(a => {
      const sc = row.scores[a.key];
      if (sc != null) { sess.aspectSums[a.key] += sc; sess.aspectCounts[a.key]++; }
    });
  });

  const evalSessions = Array.from(sessionMap.values()).map(s => {
    const moduleLabel = s.moduleKey ? tePickDisplayLabel(moduleLabelFreq.get(s.moduleKey), s.moduleLabel) : s.moduleLabel;
    const trainerLabel = s.trainerKey ? tePickDisplayLabel(trainerLabelFreq.get(s.trainerKey), s.trainerLabel) : s.trainerLabel;
    const avgRating = s.ratingCount ? s.sumRating / s.ratingCount : null;
    const aspectAvgs = {};
    TE_ASPECTS.forEach(a => {
      aspectAvgs[a.key] = s.aspectCounts[a.key] ? s.aspectSums[a.key] / s.aspectCounts[a.key] : null;
    });
    const out = {
      ...s,
      moduleLabel,
      trainerLabel,
      count: s.rows.length,
      avgRating,
      aspectAvgs
    };
    if (out.sessionKey) evalBySession.set(out.sessionKey, out);
    if (out.trainerKey) {
      let trAgg = evalByTrainer.get(out.trainerKey);
      if (!trAgg) {
        trAgg = { key: out.trainerKey, name: trainerLabel, count: 0, sumRating: 0, ratingCount: 0, sessions: 0, linkedSessions: 0 };
        evalByTrainer.set(out.trainerKey, trAgg);
      }
      trAgg.count += out.count;
      trAgg.sumRating += out.sumRating;
      trAgg.ratingCount += out.ratingCount;
      trAgg.sessions++;
      if (out.isLinked) trAgg.linkedSessions++;
    }
    return out;
  }).sort((a, b) => (b.dateIso || '').localeCompare(a.dateIso || '') || b.count - a.count || a.moduleLabel.localeCompare(b.moduleLabel, 'id'));

  // Standardize canonical display labels on parsedEvalRows too
  parsedEvalRows.forEach(r => {
    if (r.trainerKey && trainerLabelFreq.has(r.trainerKey)) r.trainerLabel = tePickDisplayLabel(trainerLabelFreq.get(r.trainerKey), r.trainerRaw);
    else r.trainerLabel = r.trainerRaw;
    if (r.moduleKey && moduleLabelFreq.has(r.moduleKey)) r.moduleLabel = tePickDisplayLabel(moduleLabelFreq.get(r.moduleKey), r.moduleRaw);
    else r.moduleLabel = r.moduleRaw;
  });

  const linkedSessionCount = evalSessions.filter(s => s.isLinked).length;
  const linkedRowCount = parsedEvalRows.filter(r => r.isLinked).length;
  const result = {
    evalRows: parsedEvalRows,
    evalSessions,
    evalBySession,
    evalByTrainer,
    trainerLabelFreq,
    moduleLabelFreq,
    linkedSessionCount,
    linkedRowCount
  };
  trainerEvalLinkCache.evalRef = evalRowsRaw;
  trainerEvalLinkCache.realRef = realRowsRaw;
  trainerEvalLinkCache.actRef = actRowsRaw;
  trainerEvalLinkCache.heRef = heRowsRaw;
  trainerEvalLinkCache.compRef = compRowsRaw;
  trainerEvalLinkCache.result = result;
  return result;
}

window.switchTrainerActivitySubTab = tab => {
  if (!['activity', 'evaluation'].includes(tab)) return;
  activeTrainerActivitySubTab = tab;
  ['activity', 'evaluation'].forEach(key => {
    const active = key === tab;
    const panel = document.getElementById('ta-subpanel-' + key);
    if (panel) panel.classList.toggle('hidden', !active);
    const btn = document.getElementById('ta-subtab-btn-' + key);
    if (btn) {
      btn.setAttribute('aria-selected', String(active));
      btn.className = 'inline-flex items-center gap-2 px-3.5 py-2 rounded-md font-label-md text-label-md cursor-pointer transition-colors ' + (active
        ? 'font-semibold bg-primary text-on-primary shadow-xs'
        : 'font-medium text-on-surface-variant hover:bg-surface-container');
      const badge = document.getElementById('ta-subtab-count-' + key);
      if (badge) {
        badge.className = 'font-mono text-[11px] px-1.5 py-0.5 rounded ' + (active ? 'bg-white/20 text-on-primary' : 'bg-surface-container-high text-on-surface-variant');
      }
    }
  });
  if (tab === 'evaluation') {
    try { renderTrainingEvaluationSection(window.EXCEL_DATA || {}); } catch (err) { console.error('Evaluasi pelatihan gagal dirender:', err); }
  }
  window.dispatchEvent(new CustomEvent('dash:tabchange', { detail: { subtab: tab } }));
};

window.openEvaluationFromButton = button => {
  if (!button || !button.dataset) return;
  const evalDate = String(button.dataset.evalDate || '').trim();
  const evalModule = String(button.dataset.evalModule || '').trim();
  const evalTrainer = String(button.dataset.evalTrainer || '').trim();

  trainingEvalState.search = '';
  trainingEvalState.link = 'all';
  trainingEvalState.viewMode = 'sessions';
  trainingEvalState.sessionsPage = 1;
  trainingEvalState.rowsPage = 1;
  if (/^\d{4}-\d{2}-\d{2}$/.test(evalDate)) {
    trainingEvalState.dateIso = evalDate;
    trainingEvalState.month = 'ALL';
  } else if (/^\d{4}-\d{2}$/.test(evalDate)) {
    trainingEvalState.month = evalDate;
    trainingEvalState.dateIso = '';
  } else {
    trainingEvalState.month = 'ALL';
    trainingEvalState.dateIso = '';
  }
  trainingEvalState.trainer = evalTrainer ? thNorm(evalTrainer) : 'ALL';
  trainingEvalState.module = evalModule ? teTopicMatchKey(evalModule) : 'ALL';

  const exactKey = (trainingEvalState.dateIso && evalModule && evalTrainer)
    ? `${trainingEvalState.dateIso}|${teTopicMatchKey(evalModule)}|${thNorm(evalTrainer)}`
    : '';
  if (exactKey) trainingEvalState.expandedSessions.add(exactKey);

  if (typeof switchDashboardTab === 'function') switchDashboardTab(11);
  window.switchTrainerActivitySubTab('evaluation');
  const target = document.getElementById('ta-subpanel-evaluation');
  if (target) target.scrollIntoView({ behavior: motionBehavior(), block: 'start' });
};

window.openTrainerActivityFromButton = button => {
  if (!button || !button.dataset) return;
  const sourceTarget = String(button.dataset.taTarget || 'realization');
  const trainerName = String(button.dataset.taTrainer || '').trim();
  const query = String(button.dataset.taQuery || trainerName || '').trim();
  if (!trainerActivityPageState[sourceTarget]) return;

  trainerActivityPageState[sourceTarget].search = query;
  window.switchTrainerActivitySubTab('activity');
  renderTrainerActivityDashboard(window.EXCEL_DATA || {});

  const bodyId = sourceTarget === 'activity' ? 'trainer-activity-tbody'
    : sourceTarget === 'he' ? 'he-trainer-records-tbody'
    : 'training-realization-tbody';
  const body = document.getElementById(bodyId);
  if (body && trainerName) {
    const groups = trainerActivityGroupRegistry[sourceTarget] || [];
    const targetNorm = thNorm(trainerName);
    const idx = groups.findIndex(g => thNorm(g.name) === targetNorm);
    if (idx !== -1) {
      const btn = body.querySelector(`button[data-trainer-source="${sourceTarget}"][data-trainer-group="${idx}"]`);
      if (btn && btn.getAttribute('aria-expanded') !== 'true') window.toggleTrainerActivityGroup(btn);
    }
  }
  const titleId = sourceTarget === 'activity' ? 'trainer-activity-source-title'
    : sourceTarget === 'he' ? 'he-trainer-records-title'
    : 'training-realization-source-title';
  const el = document.getElementById(titleId);
  if (el) el.scrollIntoView({ behavior: motionBehavior(), block: 'start' });
};

let lastTeFilteredRows = [];
let lastTeFilteredSessions = [];

function renderTrainingEvaluationRowsTable() {
  const tbody = document.getElementById('training-evaluation-tbody');
  if (!tbody) return;
  const rows = lastTeFilteredRows;
  const countText = v => Number(v || 0).toLocaleString('id-ID');
  const total = rows.length;
  const pageCount = Math.max(1, Math.ceil(total / TE_ROWS_PAGE_SIZE));
  trainingEvalState.rowsPage = Math.min(Math.max(1, trainingEvalState.rowsPage), pageCount);
  const start = window.__csvAll ? 0 : (trainingEvalState.rowsPage - 1) * TE_ROWS_PAGE_SIZE;
  const slice = window.__csvAll ? rows : rows.slice(start, start + TE_ROWS_PAGE_SIZE);

  tbody.innerHTML = slice.length
    ? slice.map((r, i) => {
      const linkBadge = r.isLinked
        ? `<span class="inline-flex items-center gap-1 rounded-full bg-success-container text-on-success-container px-2 py-0.5 font-label-sm text-[11px] font-semibold">Terhubung</span>`
        : `<span class="inline-flex items-center rounded-full bg-surface-container text-on-surface-variant px-2 py-0.5 font-label-sm text-[11px]">Belum</span>`;
      const scoreTxt = r.averageRating != null ? r.averageRating.toFixed(1) : '—';
      const bagusTxt = r.sudahBagus ? escHtml(r.sudahBagus) : '<span class="text-on-surface-variant">—</span>';
      const kurangTxt = r.perluDitingkatkan ? escHtml(r.perluDitingkatkan) : '<span class="text-on-surface-variant">—</span>';
      return `<tr class="hover:bg-surface-container-low/60">
        <td class="py-2 px-3 font-mono text-on-surface-variant tabular-nums">${start + i + 1}</td>
        <td class="py-2 px-3 whitespace-nowrap font-mono">${escHtml(r.dateLabel)}</td>
        <td class="py-2 px-3 max-w-[180px] break-words">${escHtml(r.company)}</td>
        <td class="py-2 px-3 max-w-[220px] break-words font-medium">${escHtml(r.moduleLabel)}</td>
        <td class="py-2 px-3 max-w-[180px] break-words">${escHtml(r.trainerLabel)}</td>
        <td class="py-2 px-3 whitespace-nowrap">${linkBadge}</td>
        <td class="py-2 px-3 text-right font-mono font-semibold tabular-nums"><span class="inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 text-xs ${teScoreBadgeClass(r.averageRating)}">★ ${scoreTxt}</span></td>
        <td class="py-2 px-3 max-w-[260px] break-words">${bagusTxt}</td>
        <td class="py-2 px-3 max-w-[260px] break-words text-on-surface-variant">${kurangTxt}</td>
      </tr>`;
    }).join('')
    : `<tr><td class="py-6 px-3 text-center text-on-surface-variant" colspan="9">Tidak ada responden evaluasi yang cocok dengan filter.</td></tr>`;

  const rangeEl = document.getElementById('te-rows-range');
  const infoEl = document.getElementById('te-rows-page-info');
  const prevBtn = document.getElementById('te-rows-prev');
  const nextBtn = document.getElementById('te-rows-next');
  const end = Math.min(start + slice.length, total);
  if (rangeEl) rangeEl.textContent = total ? `Menampilkan ${countText(start + 1)}–${countText(end)} dari ${countText(total)} responden` : '0 responden';
  if (infoEl) infoEl.textContent = `${trainingEvalState.rowsPage} / ${pageCount}`;
  if (prevBtn) prevBtn.disabled = trainingEvalState.rowsPage <= 1;
  if (nextBtn) nextBtn.disabled = trainingEvalState.rowsPage >= pageCount;
}

function teBuildSessionDetailHtml(s) {
  const countText = v => Number(v || 0).toLocaleString('id-ID');
  let linkHtml = '';
  if (s.isLinked) {
    const cards = [];
    if (s.linkedRealization) {
      const lr = s.linkedRealization;
      const pCount = lr.rowCount;
      const covPct = pCount > 0 ? Math.min(999, (s.count / pCount) * 100).toFixed(0) : null;
      const topDepts = Array.from(lr.departments.entries()).sort((a, b) => b[1] - a[1]).slice(0, 4)
        .map(([d, n]) => `${d} (${n})`).join(', ');
      cards.push(`<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div class="text-body-sm text-on-surface">
          <span class="font-semibold text-emerald-900">Realisasi Training:</span>
          <span class="font-mono font-semibold">${countText(pCount)}</span> peserta tercatat vs <span class="font-mono font-semibold">${countText(s.count)}</span> responden evaluasi${covPct ? ` <span class="text-emerald-800 font-mono text-xs">(${covPct}% rasio)</span>` : ''}
          ${lr.durationLabel ? ` • Durasi standar: <span class="font-medium">${escHtml(lr.durationLabel)}</span>` : ''}
          ${topDepts ? `<span class="block text-xs text-on-surface-variant mt-0.5">Departemen: ${escHtml(topDepts)}</span>` : ''}
        </div>
        <button type="button" data-ta-target="realization" data-ta-trainer="${escHtml(s.trainerLabel)}" data-ta-query="${escHtml(s.dateIso || s.trainerLabel)}" onclick="openTrainerActivityFromButton(this)" class="shrink-0 inline-flex items-center gap-1 rounded border border-emerald-300 bg-white px-2.5 py-1 font-label-sm text-[11px] font-semibold text-emerald-900 hover:bg-emerald-50 cursor-pointer transition-colors">
          <span>Lihat di Realisasi</span><span class="material-symbols-outlined text-[14px]">arrow_forward</span>
        </button>
      </div>`);
    }
    if (s.linkedActivity && s.linkedActivity.length) {
      const acts = s.linkedActivity.map(a => {
        const meta = [a.shift ? `Shift ${a.shift}` : '', a.location, a.totalPeserta ? `${a.totalPeserta} peserta log` : ''].filter(Boolean).join(' • ');
        const docBtn = /^https?:\/\//i.test(a.docUrl)
          ? ` <a href="${escHtml(a.docUrl)}" target="_blank" rel="noopener noreferrer" class="underline font-semibold text-primary ml-1">Dokumentasi</a>`
          : '';
        return `${escHtml(meta)}${a.remark ? ` — "${escHtml(a.remark)}"` : ''}${docBtn}`;
      }).join(' | ');
      cards.push(`<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1.5 border-t border-emerald-200/70">
        <div class="text-body-sm text-on-surface"><span class="font-semibold text-emerald-900">Log Aktivitas Trainer:</span> ${acts}</div>
        <button type="button" data-ta-target="activity" data-ta-trainer="${escHtml(s.trainerLabel)}" data-ta-query="${escHtml(s.dateIso || s.trainerLabel)}" onclick="openTrainerActivityFromButton(this)" class="shrink-0 inline-flex items-center gap-1 rounded border border-emerald-300 bg-white px-2.5 py-1 font-label-sm text-[11px] font-semibold text-emerald-900 hover:bg-emerald-50 cursor-pointer transition-colors">
          <span>Lihat Log</span><span class="material-symbols-outlined text-[14px]">arrow_forward</span>
        </button>
      </div>`);
    }
    if (s.linkedHe && s.linkedHe.length) {
      const units = Array.from(new Set(s.linkedHe.map(h => h.unitName).filter(Boolean))).slice(0, 4).join(', ');
      cards.push(`<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1.5 border-t border-emerald-200/70">
        <div class="text-body-sm text-on-surface"><span class="font-semibold text-emerald-900">Rekaman HE:</span> ${countText(s.linkedHe.length)} rekaman${units ? ` (Unit: ${escHtml(units)})` : ''}</div>
        <button type="button" data-ta-target="he" data-ta-trainer="${escHtml(s.trainerLabel)}" data-ta-query="${escHtml(s.dateIso || s.trainerLabel)}" onclick="openTrainerActivityFromButton(this)" class="shrink-0 inline-flex items-center gap-1 rounded border border-emerald-300 bg-white px-2.5 py-1 font-label-sm text-[11px] font-semibold text-emerald-900 hover:bg-emerald-50 cursor-pointer transition-colors">
          <span>Lihat HE</span><span class="material-symbols-outlined text-[14px]">arrow_forward</span>
        </button>
      </div>`);
    }
    linkHtml = `<div class="rounded-md border border-emerald-200 bg-emerald-50/50 px-3 py-2.5 flex flex-col gap-1.5">
      <div class="flex items-center justify-between gap-2">
        <span class="inline-flex items-center gap-1 font-label-sm text-[11px] font-semibold uppercase tracking-wide text-emerald-900"><span class="material-symbols-outlined text-[15px]">link</span>Terhubung dengan Aktivitas Trainer</span>
        <span class="font-mono text-[11px] text-emerald-800">Cocok: Tanggal • Pelatihan • Trainer</span>
      </div>
      ${cards.join('')}
    </div>`;
  } else {
    linkHtml = `<div class="rounded-md border border-surface-container bg-surface-container-low/70 px-3 py-2 text-xs text-on-surface-variant flex items-center gap-1.5">
      <span class="material-symbols-outlined text-[15px]">link_off</span>
      <span>Belum ditemukan catatan Tanggal, Nama Pelatihan, dan Trainer yang sama pada Realisasi Training, Log Aktivitas Trainer, atau HE Record.</span>
    </div>`;
  }

  const aspectChips = TE_ASPECTS.map(a => {
    const val = s.aspectAvgs[a.key];
    return `<div class="rounded border border-surface-container bg-surface-container-lowest px-2 py-1.5 flex items-center justify-between gap-2">
      <span class="text-[11px] text-on-surface-variant truncate" title="${escHtml(a.label)}">${escHtml(a.short)}</span>
      <span class="font-mono text-xs font-semibold tabular-nums ${val != null && val < 4.2 ? 'text-warning' : 'text-on-surface'}">${val != null ? val.toFixed(2) : '—'}</span>
    </div>`;
  }).join('');

  const meaningful = [];
  let minimalCount = 0;
  s.rows.forEach(r => {
    const hasPos = teIsMeaningfulComment(r.sudahBagus);
    const hasImp = teIsMeaningfulComment(r.perluDitingkatkan);
    if (hasPos || hasImp) meaningful.push({ r, hasPos, hasImp });
    else minimalCount++;
  });
  meaningful.sort((a, b) => (a.r.averageRating || 5) - (b.r.averageRating || 5));
  const showAll = trainingEvalState.showAllFeedbackSessions.has(s.key);
  const visibleComments = showAll ? meaningful : meaningful.slice(0, 10);

  const commentsHtml = visibleComments.length
    ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-2">${visibleComments.map(({ r, hasPos, hasImp }) => `
        <div class="rounded border border-surface-container bg-surface-container-lowest p-2.5 flex flex-col gap-1.5 text-xs">
          <div class="flex items-center justify-between gap-2">
            <span class="font-medium text-on-surface truncate">${escHtml(r.company)}</span>
            <span class="shrink-0 rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${teScoreBadgeClass(r.averageRating)}">★ ${r.averageRating != null ? r.averageRating.toFixed(1) : '—'}</span>
          </div>
          ${hasPos ? `<div class="flex items-start gap-1.5 text-on-surface"><span class="material-symbols-outlined text-[15px] text-success shrink-0 mt-0.5">thumb_up</span><span class="break-words">${escHtml(r.sudahBagus)}</span></div>` : ''}
          ${hasImp ? `<div class="flex items-start gap-1.5 text-on-surface-variant"><span class="material-symbols-outlined text-[15px] text-warning shrink-0 mt-0.5">edit_note</span><span class="break-words">${escHtml(r.perluDitingkatkan)}</span></div>` : ''}
        </div>`).join('')}</div>`
    : '<p class="text-xs text-on-surface-variant italic">Belum ada catatan komentar tertulis pada sesi ini.</p>';

  const moreCommentsBtn = meaningful.length > 10
    ? `<button type="button" data-te-more-key="${escHtml(s.key)}" onclick="toggleTrainingEvaluationSessionComments(this)" class="text-xs font-semibold text-primary hover:underline cursor-pointer">${showAll ? 'Sembunyikan sebagian komentar' : `Tampilkan semua ${countText(meaningful.length)} komentar`}</button>`
    : '';
  const minimalNote = minimalCount > 0
    ? `<span class="text-[11px] text-on-surface-variant">+ ${countText(minimalCount)} responden memberi rating tanpa catatan tambahan.</span>`
    : '';

  return `<div class="flex flex-col gap-3 pt-2.5">
    ${linkHtml}
    <div>
      <span class="block font-label-sm text-[11px] uppercase font-semibold text-on-surface-variant mb-1.5">Skor 10 Aspek Sesi Ini</span>
      <div class="grid grid-cols-2 sm:grid-cols-5 gap-1.5">${aspectChips}</div>
    </div>
    <div>
      <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
        <span class="font-label-sm text-[11px] uppercase font-semibold text-on-surface-variant">Umpan Balik Peserta (${countText(meaningful.length)} catatan)</span>
        ${moreCommentsBtn}
      </div>
      ${commentsHtml}
      ${minimalNote ? `<div class="mt-1.5">${minimalNote}</div>` : ''}
    </div>
  </div>`;
}

function syncTrainingEvaluationToggleAllBtn() {
  const btn = document.getElementById('te-sessions-toggle-all');
  if (!btn) return;
  const visibleBtns = Array.from(document.querySelectorAll('#te-sessions-list [data-te-sess-toggle]'));
  const show = trainingEvalState.viewMode === 'sessions' && visibleBtns.length > 0;
  btn.classList.toggle('hidden', !show);
  if (!show) return;
  const allOpen = visibleBtns.every(b => b.getAttribute('aria-expanded') === 'true');
  btn.textContent = allOpen ? 'Tutup semua' : 'Buka semua';
}

function renderTrainingEvaluationSessionsList() {
  const host = document.getElementById('te-sessions-list');
  if (!host) return;
  const sessions = lastTeFilteredSessions;
  const countText = v => Number(v || 0).toLocaleString('id-ID');
  const total = sessions.length;
  const pageCount = Math.max(1, Math.ceil(total / TE_SESSIONS_PAGE_SIZE));
  trainingEvalState.sessionsPage = Math.min(Math.max(1, trainingEvalState.sessionsPage), pageCount);
  const start = (trainingEvalState.sessionsPage - 1) * TE_SESSIONS_PAGE_SIZE;
  const slice = sessions.slice(start, start + TE_SESSIONS_PAGE_SIZE);

  host.innerHTML = slice.length
    ? slice.map(s => {
      const open = trainingEvalState.expandedSessions.has(s.key);
      const linkParts = [];
      if (s.linkedRealization) linkParts.push(`Realisasi (${countText(s.linkedRealization.rowCount)})`);
      if (s.linkedActivity) linkParts.push(`Log (${countText(s.linkedActivity.length)})`);
      if (s.linkedHe) linkParts.push(`HE (${countText(s.linkedHe.length)})`);
      const linkPill = s.isLinked
        ? `<span class="inline-flex items-center gap-1 rounded-full bg-success-container text-on-success-container px-2.5 py-0.5 font-label-sm text-[11px] font-semibold"><span class="material-symbols-outlined text-[13px]">link</span>${escHtml(linkParts.join(' • '))}</span>`
        : `<span class="inline-flex items-center rounded-full bg-surface-container text-on-surface-variant px-2.5 py-0.5 font-label-sm text-[11px]">Belum terhubung</span>`;
      const scoreLabel = s.avgRating != null ? s.avgRating.toFixed(2) : '—';
      const compMeta = s.companies.size ? ` • ${countText(s.companies.size)} perusahaan` : '';

      return `<div class="rounded-lg border border-surface-container bg-surface-container-low/40 px-3 py-2.5 transition-colors">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <button type="button" data-te-sess-toggle="${escHtml(s.key)}" aria-expanded="${open}" onclick="toggleTrainingEvaluationSession(this)" class="flex items-start sm:items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer group">
            <span aria-hidden="true" class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-surface-container text-xs font-mono text-on-surface-variant mt-0.5 sm:mt-0" data-te-sess-chevron>${open ? '−' : '+'}</span>
            <span class="shrink-0 rounded bg-surface-container px-2 py-0.5 font-mono text-[11px] font-medium text-on-surface">${escHtml(s.dateLabel)}</span>
            <div class="min-w-0 flex-1">
              <span class="font-semibold text-on-surface group-hover:text-primary transition-colors block truncate" title="${escHtml(s.moduleLabel)}">${escHtml(s.moduleLabel)}</span>
              <span class="text-xs text-on-surface-variant block truncate">${escHtml(s.trainerLabel)}${escHtml(compMeta)}</span>
            </div>
          </button>
          <div class="flex flex-wrap items-center gap-2 pl-7 sm:pl-0 shrink-0">
            ${linkPill}
            <span class="rounded-full bg-surface-container px-2.5 py-0.5 font-mono text-[11px] text-on-surface-variant">${countText(s.count)} resp</span>
            <span class="inline-flex items-center gap-0.5 rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold ${teScoreBadgeClass(s.avgRating)}">★ ${scoreLabel}</span>
          </div>
        </div>
        <div class="${open ? '' : 'hidden'} mt-2 border-t border-surface-container/70" data-te-sess-body="${escHtml(s.key)}">${open ? teBuildSessionDetailHtml(s) : ''}</div>
      </div>`;
    }).join('')
    : '<p class="py-8 text-center text-on-surface-variant font-body-sm">Tidak ada sesi evaluasi yang cocok dengan filter saat ini.</p>';

  const rangeEl = document.getElementById('te-sessions-range');
  const infoEl = document.getElementById('te-sessions-page-info');
  const prevBtn = document.getElementById('te-sessions-prev');
  const nextBtn = document.getElementById('te-sessions-next');
  const end = Math.min(start + slice.length, total);
  if (rangeEl) rangeEl.textContent = total ? `Menampilkan ${countText(start + 1)}–${countText(end)} dari ${countText(total)} sesi` : '0 sesi';
  if (infoEl) infoEl.textContent = `${trainingEvalState.sessionsPage} / ${pageCount}`;
  if (prevBtn) prevBtn.disabled = trainingEvalState.sessionsPage <= 1;
  if (nextBtn) nextBtn.disabled = trainingEvalState.sessionsPage >= pageCount;
  syncTrainingEvaluationToggleAllBtn();
}

function renderTrainingEvaluationSection(data) {
  const source = data || {};
  const linkIndex = getTrainerEvaluationLinkIndex(source);
  const allRows = linkIndex.evalRows;
  const countText = v => Number(v || 0).toLocaleString('id-ID');

  // Populate filter dropdowns from full dataset
  const monthMap = new Map();
  const trainerMap = new Map();
  const moduleMap = new Map();
  allRows.forEach(r => {
    if (r.monthKey) monthMap.set(r.monthKey, (monthMap.get(r.monthKey) || 0) + 1);
    if (r.trainerKey) {
      const cur = trainerMap.get(r.trainerKey) || { key: r.trainerKey, label: r.trainerLabel, count: 0 };
      cur.count++;
      trainerMap.set(r.trainerKey, cur);
    }
    if (r.moduleKey) {
      const cur = moduleMap.get(r.moduleKey) || { key: r.moduleKey, label: r.moduleLabel, count: 0 };
      cur.count++;
      moduleMap.set(r.moduleKey, cur);
    }
  });

  if (trainingEvalState.month !== 'ALL' && !monthMap.has(trainingEvalState.month)) trainingEvalState.month = 'ALL';
  if (trainingEvalState.trainer !== 'ALL' && !trainerMap.has(trainingEvalState.trainer)) trainingEvalState.trainer = 'ALL';
  if (trainingEvalState.module !== 'ALL' && !moduleMap.has(trainingEvalState.module)) trainingEvalState.module = 'ALL';

  const monthSel = document.getElementById('te-month-select');
  if (monthSel) {
    const months = Array.from(monthMap.entries()).sort((a, b) => b[0].localeCompare(a[0]));
    monthSel.innerHTML = '<option value="ALL">Semua Periode</option>'
      + months.map(([m, n]) => `<option value="${escHtml(m)}"${m === trainingEvalState.month ? ' selected' : ''}>${escHtml(thMonthLabel(m))} (${countText(n)})</option>`).join('');
  }
  const trainerSel = document.getElementById('te-trainer-select');
  if (trainerSel) {
    const trainers = Array.from(trainerMap.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'id'));
    trainerSel.innerHTML = '<option value="ALL">Semua Trainer</option>'
      + trainers.map(t => `<option value="${escHtml(t.key)}"${t.key === trainingEvalState.trainer ? ' selected' : ''}>${escHtml(t.label)} (${countText(t.count)})</option>`).join('');
  }
  const moduleSel = document.getElementById('te-module-select');
  if (moduleSel) {
    const modules = Array.from(moduleMap.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'id'));
    moduleSel.innerHTML = '<option value="ALL">Semua Modul</option>'
      + modules.map(m => `<option value="${escHtml(m.key)}"${m.key === trainingEvalState.module ? ' selected' : ''}>${escHtml(m.label)} (${countText(m.count)})</option>`).join('');
  }
  const searchEl = document.getElementById('te-search');
  if (searchEl && searchEl.value !== trainingEvalState.search) searchEl.value = trainingEvalState.search;

  document.querySelectorAll('[data-te-link]').forEach(btn => {
    const active = btn.getAttribute('data-te-link') === trainingEvalState.link;
    btn.setAttribute('aria-pressed', String(active));
    btn.className = 'rounded-full px-3 py-1 font-label-sm text-label-sm cursor-pointer transition-colors ' + (active
      ? 'font-semibold bg-primary text-on-primary shadow-xs'
      : 'font-medium bg-surface-container text-on-surface-variant hover:bg-surface-container-high');
  });
  document.querySelectorAll('[data-te-rank]').forEach(btn => {
    const active = btn.getAttribute('data-te-rank') === trainingEvalState.rankMode;
    btn.setAttribute('aria-pressed', String(active));
    btn.className = 'rounded-md px-3 py-1 font-label-sm text-label-sm cursor-pointer ' + (active
      ? 'bg-surface-container-lowest font-semibold text-on-surface shadow-sm'
      : 'font-medium text-on-surface-variant');
  });
  document.querySelectorAll('[data-te-view]').forEach(btn => {
    const active = btn.getAttribute('data-te-view') === trainingEvalState.viewMode;
    btn.setAttribute('aria-pressed', String(active));
    btn.className = 'rounded-md px-3 py-1 font-label-sm text-label-sm cursor-pointer ' + (active
      ? 'bg-surface-container-lowest font-semibold text-on-surface shadow-sm'
      : 'font-medium text-on-surface-variant');
  });

  // Apply filters
  const q = trainingEvalState.search.trim().toLocaleLowerCase('id-ID');
  const filteredRows = allRows.filter(r => {
    if (trainingEvalState.month !== 'ALL' && r.monthKey !== trainingEvalState.month) return false;
    if (trainingEvalState.trainer !== 'ALL' && r.trainerKey !== trainingEvalState.trainer) return false;
    if (trainingEvalState.module !== 'ALL' && r.moduleKey !== trainingEvalState.module) return false;
    if (trainingEvalState.dateIso && r.dateIso !== trainingEvalState.dateIso) return false;
    if (trainingEvalState.link === 'linked' && !r.isLinked) return false;
    if (trainingEvalState.link === 'unlinked' && r.isLinked) return false;
    if (q) {
      const hay = [r.dateLabel, r.dateIso, r.company, r.moduleLabel, r.trainerLabel, r.sudahBagus, r.perluDitingkatkan].join(' ').toLocaleLowerCase('id-ID');
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const filteredKeySet = new Set(filteredRows.map(r => r.idx));
  const filteredSessions = [];
  linkIndex.evalSessions.forEach(s => {
    const matching = s.rows.filter(r => filteredKeySet.has(r.idx));
    if (!matching.length) return;
    let sum = 0, cnt = 0;
    const aspectSums = {}, aspectCounts = {};
    TE_ASPECTS.forEach(a => { aspectSums[a.key] = 0; aspectCounts[a.key] = 0; });
    const companies = new Set();
    matching.forEach(r => {
      if (r.company && r.company !== '—') companies.add(r.company);
      if (r.averageRating != null) { sum += r.averageRating; cnt++; }
      TE_ASPECTS.forEach(a => {
        const sc = r.scores[a.key];
        if (sc != null) { aspectSums[a.key] += sc; aspectCounts[a.key]++; }
      });
    });
    const aspectAvgs = {};
    TE_ASPECTS.forEach(a => { aspectAvgs[a.key] = aspectCounts[a.key] ? aspectSums[a.key] / aspectCounts[a.key] : null; });
    filteredSessions.push({
      ...s,
      rows: matching,
      companies,
      count: matching.length,
      sumRating: sum,
      ratingCount: cnt,
      avgRating: cnt ? sum / cnt : null,
      aspectAvgs
    });
  });

  lastTeFilteredRows = filteredRows;
  lastTeFilteredSessions = filteredSessions;

  const isFiltered = Boolean(
    q || trainingEvalState.month !== 'ALL' || trainingEvalState.trainer !== 'ALL'
    || trainingEvalState.module !== 'ALL' || trainingEvalState.link !== 'all' || trainingEvalState.dateIso
  );
  const resetBtn = document.getElementById('te-reset-btn');
  if (resetBtn) resetBtn.classList.toggle('hidden', !isFiltered);
  const sumEl = document.getElementById('te-filter-summary');
  if (sumEl) {
    const dateTag = trainingEvalState.dateIso ? ` • Tanggal ${thFmtDateDisplay(trainingEvalState.dateIso)}` : '';
    sumEl.textContent = `${countText(filteredRows.length)} responden • ${countText(filteredSessions.length)} sesi${dateTag}`;
  }

  // Compute KPI metrics
  let avgSum = 0, avgCnt = 0, satisfiedCnt = 0;
  let progSum = 0, progCnt = 0, trnSum = 0, trnCnt = 0;
  const aspectTotals = Object.fromEntries(TE_ASPECTS.map(a => [a.key, { sum: 0, cnt: 0 }]));
  const uniqModules = new Set(), uniqTrainers = new Set();

  filteredRows.forEach(r => {
    if (r.moduleKey) uniqModules.add(r.moduleKey);
    if (r.trainerKey) uniqTrainers.add(r.trainerKey);
    if (r.averageRating != null) {
      avgSum += r.averageRating;
      avgCnt++;
      if (r.averageRating >= 4.0) satisfiedCnt++;
    }
    if (r.programAvg != null) { progSum += r.programAvg; progCnt++; }
    if (r.trainerAvg != null) { trnSum += r.trainerAvg; trnCnt++; }
    TE_ASPECTS.forEach(a => {
      const sc = r.scores[a.key];
      if (sc != null) { aspectTotals[a.key].sum += sc; aspectTotals[a.key].cnt++; }
    });
  });

  const overallAvg = avgCnt ? avgSum / avgCnt : null;
  const progAvg = progCnt ? progSum / progCnt : null;
  const trnAvg = trnCnt ? trnSum / trnCnt : null;
  const satPct = avgCnt ? (satisfiedCnt / avgCnt) * 100 : null;
  const linkedSessions = filteredSessions.filter(s => s.isLinked).length;
  const linkedRows = filteredRows.filter(r => r.isLinked).length;
  const linkedPct = filteredSessions.length ? (linkedSessions / filteredSessions.length) * 100 : 0;

  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setText('te-kpi-avg', overallAvg != null ? overallAvg.toFixed(2) : '—');
  const starsEl = document.getElementById('te-kpi-stars');
  if (starsEl) starsEl.innerHTML = teStarsMarkup(overallAvg);
  setText('te-kpi-avg-sub', overallAvg != null
    ? `${satPct.toFixed(1)}% memberi skor ≥ 4.0 • ${countText(avgCnt)} evaluasi`
    : 'Belum ada data evaluasi pelatihan.');
  setText('te-kpi-count', countText(filteredRows.length));
  setText('te-kpi-count-sub', `${countText(filteredSessions.length)} sesi • ${countText(uniqModules.size)} modul • ${countText(uniqTrainers.size)} trainer`);
  setText('te-kpi-program', progAvg != null ? progAvg.toFixed(2) : '—');
  setText('te-kpi-trainer', trnAvg != null ? trnAvg.toFixed(2) : '—');

  const aspectAvgsList = TE_ASPECTS.map(a => {
    const st = aspectTotals[a.key];
    return { ...a, avg: st.cnt ? st.sum / st.cnt : null, cnt: st.cnt };
  });
  const lowestAspect = aspectAvgsList.filter(a => a.avg != null).sort((a, b) => a.avg - b.avg)[0];
  setText('te-kpi-split-sub', lowestAspect
    ? `Aspek terendah: ${lowestAspect.label} (${lowestAspect.avg.toFixed(2)})`
    : '—');
  setText('te-kpi-linked', `${countText(linkedSessions)} / ${countText(filteredSessions.length)}`);
  setText('te-kpi-linked-pct', `${linkedPct.toFixed(0)}%`);
  setText('te-kpi-linked-sub', filteredRows.length
    ? `${countText(linkedRows)} dari ${countText(filteredRows.length)} responden terhubung ke data trainer`
    : 'Cocok tanggal, pelatihan & trainer');

  // Render 10 Aspects Bars
  const aspectsEl = document.getElementById('te-aspects-container');
  if (aspectsEl) {
    if (!filteredRows.length) {
      aspectsEl.innerHTML = '<p class="py-6 text-center text-on-surface-variant font-body-sm">Tidak ada data aspek untuk filter ini.</p>';
    } else {
      const renderGroup = (title, items) => `<div>
        <span class="block font-label-sm text-[11px] uppercase font-semibold text-on-surface-variant mb-2">${escHtml(title)}</span>
        <div class="flex flex-col gap-2">${items.map(a => {
          const pct = a.avg != null ? Math.max(0, Math.min(100, (a.avg / 5) * 100)) : 0;
          return `<div class="flex items-center gap-2.5 text-xs">
            <span class="w-40 sm:w-44 truncate text-on-surface" title="${escHtml(a.label)}">${escHtml(a.label)}</span>
            <div class="flex-1 h-2 rounded-full bg-surface-container overflow-hidden">
              <div class="h-full rounded-full ${teBarColor(a.avg)} transition-all" style="width:${pct.toFixed(1)}%"></div>
            </div>
            <span class="w-9 text-right font-mono font-semibold tabular-nums text-on-surface">${a.avg != null ? a.avg.toFixed(2) : '—'}</span>
          </div>`;
        }).join('')}</div>
      </div>`;
      aspectsEl.innerHTML = renderGroup('Pelatihan & Fasilitas', aspectAvgsList.filter(a => a.group === 'program'))
        + '<div class="border-t border-surface-container/70 pt-2.5">'
        + renderGroup('Kompetensi & Penyampaian Trainer', aspectAvgsList.filter(a => a.group === 'trainer'))
        + '</div>';
    }
  }

  // Render Breakdown Table (Per Trainer / Per Modul)
  const rankMode = trainingEvalState.rankMode;
  const theadEl = document.getElementById('te-breakdown-thead');
  const tbodyEl = document.getElementById('te-breakdown-tbody');
  if (theadEl) {
    theadEl.innerHTML = `<th class="py-2 px-3">${rankMode === 'trainer' ? 'Nama Trainer' : 'Nama Modul'}</th><th class="py-2 px-3 text-right">Sesi</th><th class="py-2 px-3 text-right">Responden</th><th class="py-2 px-3 text-right">Rata-Rata</th>`;
  }
  if (tbodyEl) {
    const map = new Map();
    filteredSessions.forEach(s => {
      const key = rankMode === 'trainer' ? s.trainerKey : s.moduleKey;
      const label = rankMode === 'trainer' ? s.trainerLabel : s.moduleLabel;
      const k = key || label;
      let item = map.get(k);
      if (!item) {
        item = { key, label, sessions: 0, linkedSessions: 0, count: 0, sumRating: 0, ratingCount: 0 };
        map.set(k, item);
      }
      item.sessions++;
      if (s.isLinked) item.linkedSessions++;
      item.count += s.count;
      item.sumRating += s.sumRating;
      item.ratingCount += s.ratingCount;
    });
    const list = Array.from(map.values()).sort((a, b) => b.count - a.count || ((b.ratingCount ? b.sumRating / b.ratingCount : 0) - (a.ratingCount ? a.sumRating / a.ratingCount : 0)));
    tbodyEl.innerHTML = list.length
      ? list.map(item => {
        const avg = item.ratingCount ? item.sumRating / item.ratingCount : null;
        const isSelected = rankMode === 'trainer'
          ? (item.key && trainingEvalState.trainer === item.key)
          : (item.key && trainingEvalState.module === item.key);
        const linkNote = item.linkedSessions > 0
          ? `<span class="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-success-container text-on-success-container px-1.5 py-0.5 font-mono text-[10px] font-semibold" title="${item.linkedSessions} dari ${item.sessions} sesi terhubung ke Aktivitas Trainer">${item.linkedSessions} link</span>`
          : '';
        return `<tr class="${isSelected ? 'bg-primary/10 font-semibold' : 'hover:bg-surface-container-low/60'} transition-colors">
          <td class="py-2 px-3">
            <button type="button" data-te-pick-kind="${rankMode}" data-te-pick-key="${escHtml(item.key || '')}" onclick="toggleTrainingEvaluationPick(this)" class="text-left hover:text-primary cursor-pointer inline-flex flex-wrap items-center gap-1">
              <span>${escHtml(item.label)}</span>${linkNote}
            </button>
          </td>
          <td class="py-2 px-3 text-right font-mono tabular-nums">${countText(item.sessions)}</td>
          <td class="py-2 px-3 text-right font-mono tabular-nums">${countText(item.count)}</td>
          <td class="py-2 px-3 text-right font-mono tabular-nums"><span class="inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 text-xs font-semibold ${teScoreBadgeClass(avg)}">★ ${avg != null ? avg.toFixed(2) : '—'}</span></td>
        </tr>`;
      }).join('')
      : '<tr><td class="py-6 px-3 text-center text-on-surface-variant" colspan="4">Tidak ada data evaluasi pada filter ini.</td></tr>';
  }

  // Render active view mode (Per Sesi / Semua Responden)
  const sessView = document.getElementById('te-sessions-view');
  const rowsView = document.getElementById('te-respondents-view');
  if (sessView) sessView.classList.toggle('hidden', trainingEvalState.viewMode !== 'sessions');
  if (rowsView) rowsView.classList.toggle('hidden', trainingEvalState.viewMode !== 'rows');
  if (trainingEvalState.viewMode === 'sessions') renderTrainingEvaluationSessionsList();
  else renderTrainingEvaluationRowsTable();
  syncTrainingEvaluationToggleAllBtn();
}

window.setTrainingEvaluationFilter = (field, value) => {
  if (field === 'search') {
    trainingEvalState.search = String(value || '');
    trainingEvalState.sessionsPage = 1;
    trainingEvalState.rowsPage = 1;
    clearTimeout(trainingEvalSearchTimer);
    trainingEvalSearchTimer = setTimeout(() => renderTrainingEvaluationSection(window.EXCEL_DATA || {}), 180);
    return;
  }
  if (field === 'month') trainingEvalState.month = String(value || 'ALL');
  else if (field === 'trainer') trainingEvalState.trainer = String(value || 'ALL');
  else if (field === 'module') trainingEvalState.module = String(value || 'ALL');
  else if (field === 'link') trainingEvalState.link = String(value || 'all');
  trainingEvalState.dateIso = '';
  trainingEvalState.sessionsPage = 1;
  trainingEvalState.rowsPage = 1;
  renderTrainingEvaluationSection(window.EXCEL_DATA || {});
};
window.resetTrainingEvaluationFilters = () => {
  trainingEvalState.search = '';
  trainingEvalState.month = 'ALL';
  trainingEvalState.trainer = 'ALL';
  trainingEvalState.module = 'ALL';
  trainingEvalState.link = 'all';
  trainingEvalState.dateIso = '';
  trainingEvalState.sessionsPage = 1;
  trainingEvalState.rowsPage = 1;
  renderTrainingEvaluationSection(window.EXCEL_DATA || {});
};
window.__resetTrainerPeriodsForYearChange = () => {
  trainerHoursState.period = '';
  heTrainerHoursState.period = '';
  trainingEvalState.month = 'ALL';
  trainingEvalState.dateIso = '';
  trainingEvalState.sessionsPage = 1;
  trainingEvalState.rowsPage = 1;
};
window.setTrainingEvaluationRankMode = mode => {
  if (!['trainer', 'module'].includes(mode)) return;
  trainingEvalState.rankMode = mode;
  renderTrainingEvaluationSection(window.EXCEL_DATA || {});
};
window.setTrainingEvaluationViewMode = mode => {
  if (!['sessions', 'rows'].includes(mode)) return;
  trainingEvalState.viewMode = mode;
  renderTrainingEvaluationSection(window.EXCEL_DATA || {});
};
window.toggleTrainingEvaluationPick = btn => {
  const kind = btn && btn.dataset ? btn.dataset.tePickKind : '';
  const key = btn && btn.dataset ? btn.dataset.tePickKey : '';
  if (!key) return;
  if (kind === 'trainer') trainingEvalState.trainer = trainingEvalState.trainer === key ? 'ALL' : key;
  else if (kind === 'module') trainingEvalState.module = trainingEvalState.module === key ? 'ALL' : key;
  trainingEvalState.dateIso = '';
  trainingEvalState.sessionsPage = 1;
  trainingEvalState.rowsPage = 1;
  renderTrainingEvaluationSection(window.EXCEL_DATA || {});
};
window.toggleTrainingEvaluationSession = btn => {
  const key = btn && btn.dataset ? btn.dataset.teSessToggle : '';
  if (!key) return;
  const card = btn.closest('.rounded-lg');
  const body = card ? card.querySelector('[data-te-sess-body]') : null;
  const chevron = btn.querySelector('[data-te-sess-chevron]');
  const open = !trainingEvalState.expandedSessions.has(key);
  if (open) trainingEvalState.expandedSessions.add(key);
  else trainingEvalState.expandedSessions.delete(key);
  btn.setAttribute('aria-expanded', String(open));
  if (chevron) chevron.textContent = open ? '−' : '+';
  if (body) {
    if (open && !body.innerHTML) {
      const sess = lastTeFilteredSessions.find(s => s.key === key);
      if (sess) body.innerHTML = teBuildSessionDetailHtml(sess);
    }
    body.classList.toggle('hidden', !open);
  }
  syncTrainingEvaluationToggleAllBtn();
};
window.toggleAllTrainingEvaluationSessions = () => {
  const visibleBtns = Array.from(document.querySelectorAll('#te-sessions-list [data-te-sess-toggle]'));
  if (!visibleBtns.length) return;
  const shouldOpen = !visibleBtns.every(b => b.getAttribute('aria-expanded') === 'true');
  visibleBtns.forEach(btn => {
    const key = btn.getAttribute('data-te-sess-toggle');
    if (!key) return;
    if (shouldOpen) trainingEvalState.expandedSessions.add(key);
    else trainingEvalState.expandedSessions.delete(key);
  });
  renderTrainingEvaluationSessionsList();
};
window.toggleTrainingEvaluationSessionComments = btn => {
  const key = btn && btn.dataset ? btn.dataset.teMoreKey : '';
  if (!key) return;
  if (trainingEvalState.showAllFeedbackSessions.has(key)) trainingEvalState.showAllFeedbackSessions.delete(key);
  else trainingEvalState.showAllFeedbackSessions.add(key);
  const sess = lastTeFilteredSessions.find(s => s.key === key);
  const card = btn.closest('[data-te-sess-body]');
  if (sess && card) card.innerHTML = teBuildSessionDetailHtml(sess);
};
window.changeTrainingEvaluationPage = (mode, delta) => {
  if (mode === 'sessions') {
    trainingEvalState.sessionsPage = Math.max(1, trainingEvalState.sessionsPage + (Number(delta) || 0));
    renderTrainingEvaluationSessionsList();
  } else {
    trainingEvalState.rowsPage = Math.max(1, trainingEvalState.rowsPage + (Number(delta) || 0));
    renderTrainingEvaluationRowsTable();
  }
};

function renderTrainerActivityDashboard(data) {
  const source = data || {};
  const activityRows = Array.isArray(source.trainerActivity) ? source.trainerActivity : [];
  const realizationRows = Array.isArray(source.trainingRealization) ? source.trainingRealization : [];
  const linkIndex = getTrainerEvaluationLinkIndex(source);
  const activityTrainerName = row => String(row.instructorName || row.trainerName || row.trainer || row.instructor || '').trim();
  const realizationTrainerName = row => String(row.trainerName || row.instructorName || row.trainer || row.instructor || '').trim();
  const hasName = value => value && !['-', '—', '–', '0', 'N/A', 'NONE', 'TBA', 'TBD'].includes(value.trim().toUpperCase());
  const countText = value => Number(value || 0).toLocaleString('id-ID');
  const display = value => String(value == null || value === '' ? '—' : value);
  const renderRowEvalPill = (dateRaw, topicRaw, trainerRaw) => {
    const dt = thParseDate(dateRaw);
    const iso = dt ? thIso(dt) : '';
    const key = teSessionKey(iso, topicRaw, trainerRaw);
    const ev = key ? linkIndex.evalBySession.get(key) : null;
    if (!ev || ev.avgRating == null) return '';
    return `<div><button type="button" data-eval-date="${escHtml(ev.dateIso)}" data-eval-module="${escHtml(ev.moduleLabel)}" data-eval-trainer="${escHtml(ev.trainerLabel)}" onclick="openEvaluationFromButton(this)" class="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer transition-colors" title="Terhubung ke ${countText(ev.count)} evaluasi peserta (klik untuk buka)">★ ${ev.avgRating.toFixed(2)} (${countText(ev.count)} eval)</button></div>`;
  };
  const renderTrainerGroups = (rows, sourceName, columnCount, getTrainerName, renderRow) => {
    const groups = new Map();
    rows.forEach((row, index) => {
      const trainerName = String(getTrainerName(row) || '').trim();
      const key = hasName(trainerName) ? trainerName.toLocaleLowerCase('id-ID') : '__missing__';
      if (!groups.has(key)) groups.set(key, { key, name: hasName(trainerName) ? trainerName : 'Nama Trainer belum tersedia', rows: [] });
      groups.get(key).rows.push({ row, index });
    });
    const orderedGroups = Array.from(groups.values()).sort((first, second) => {
      if (first.key === '__missing__') return second.key === '__missing__' ? 0 : 1;
      if (second.key === '__missing__') return -1;
      return first.name.localeCompare(second.name, 'id-ID', { sensitivity: 'base' });
    });
    trainerActivityGroupRegistry[sourceName] = orderedGroups.map(group => ({
      ...group,
      renderRow,
      page: 1
    }));
    trainerActivityGroupRegistry[sourceName].forEach((group, groupIndex) => {
      group.renderContent = () => renderTrainerGroupContent(group, sourceName, String(groupIndex), columnCount);
    });
    return orderedGroups.map((group, groupIndex) => {
      const groupId = String(groupIndex);
      const trEval = group.key !== '__missing__' ? linkIndex.evalByTrainer.get(thNorm(group.name)) : null;
      const trEvalBtn = trEval && trEval.ratingCount
        ? `<button type="button" data-eval-date="" data-eval-module="" data-eval-trainer="${escHtml(group.name)}" onclick="openEvaluationFromButton(this)" class="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer transition-colors" title="Buka ${countText(trEval.count)} evaluasi peserta untuk ${escHtml(group.name)}">★ ${(trEval.sumRating / trEval.ratingCount).toFixed(2)} (${countText(trEval.count)} eval)</button>`
        : '';
      let heScorePill = '';
      if (sourceName === 'he' && typeof heExtractPrePost === 'function') {
        let pSum = 0, pCnt = 0, poSum = 0, poCnt = 0;
        group.rows.forEach(({ row }) => {
          const sc = heExtractPrePost(row);
          if (sc.pre != null) { pSum += sc.pre; pCnt++; }
          if (sc.post != null) { poSum += sc.post; poCnt++; }
        });
        if (pCnt || poCnt) {
          const preT = pCnt ? (pSum / pCnt).toFixed(1) : '—';
          const postT = poCnt ? (poSum / poCnt).toFixed(1) : '—';
          heScorePill = `<span class="inline-flex items-center gap-1 rounded-full bg-[#EBF7EE] border border-[#BBF7D0] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#15803D]" title="Rata-rata Nilai Pre-Test & Post-Test peserta (${Math.max(pCnt, poCnt)} data)">Pre ${preT} → Post ${postT}</span>`;
        }
      }
      return `<tr class="bg-surface-container-low/80" data-trainer-source="${sourceName}" data-trainer-group-header="${groupId}">
        <td class="py-2 px-3" colspan="${columnCount}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <button type="button" class="flex items-center gap-2 text-left text-on-surface hover:text-primary transition-colors cursor-pointer" data-trainer-source="${sourceName}" data-trainer-group="${groupId}" aria-expanded="false" onclick="toggleTrainerActivityGroup(this)">
              <span aria-hidden="true" class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-surface-container text-xs font-mono text-on-surface-variant" data-group-chevron>+</span>
              <span class="font-semibold">${escHtml(group.name)}</span>
              <span class="rounded-full bg-surface-container px-2 py-0.5 font-label-sm text-[11px] text-on-surface-variant">${countText(group.rows.length)} baris</span>
            </button>
            <div class="flex flex-wrap items-center gap-1.5">${heScorePill}${trEvalBtn}</div>
          </div>
        </td>
      </tr>`;
    }).join('');
  };
  const renderTrainerGroupContent = (group, sourceName, groupId, columnCount) => {
    const pageCount = Math.max(1, Math.ceil(group.rows.length / TRAINER_ACTIVITY_GROUP_PAGE_SIZE));
    group.page = Math.min(Math.max(1, group.page), pageCount);
    const start = (group.page - 1) * TRAINER_ACTIVITY_GROUP_PAGE_SIZE;
    const pageRows = group.rows.slice(start, start + TRAINER_ACTIVITY_GROUP_PAGE_SIZE);
    const rowsMarkup = pageRows.map(({ row }, offset) => group.renderRow(row, start + offset, groupId)).join('');
    const end = Math.min(start + pageRows.length, group.rows.length);
    const pagination = pageCount > 1
      ? `<div class="flex items-center gap-2">
          <button type="button" data-trainer-source="${sourceName}" data-trainer-group="${groupId}" onclick="changeTrainerActivityGroupPage(this, -1)" ${group.page <= 1 ? 'disabled' : ''} class="rounded bg-surface-container px-3 py-1.5 font-label-sm text-label-sm text-on-surface disabled:opacity-40">Sebelumnya</button>
          <button type="button" data-trainer-source="${sourceName}" data-trainer-group="${groupId}" onclick="changeTrainerActivityGroupPage(this, 1)" ${group.page >= pageCount ? 'disabled' : ''} class="rounded bg-surface-container px-3 py-1.5 font-label-sm text-label-sm text-on-surface disabled:opacity-40">Berikutnya</button>
        </div>`
      : '';
    const footer = `<tr class="bg-surface-container-low/40" data-trainer-source="${sourceName}" data-trainer-detail-group="${groupId}">
      <td class="py-2 px-3" colspan="${columnCount}">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
          <span class="font-label-sm text-label-sm text-on-surface-variant">Menampilkan ${countText(start + 1)}–${countText(end)} dari ${countText(group.rows.length)} baris</span>
          ${pagination}
        </div>
      </td>
    </tr>`;
    return rowsMarkup + footer;
  };
  const activityNames = new Set(activityRows.map(activityTrainerName).filter(hasName).map(name => name.toLocaleLowerCase('id-ID')));
  const activityParticipantsTotal = activityRows.reduce((sum, row) => sum + parseParticipantCount(row.totalPeserta), 0);
  const activityDocsCount = activityRows.filter(row => /^https?:\/\//i.test(String(row.linkDokumentasiGDrive || '').trim())).length;
  const realizationNamedRows = realizationRows.filter(row => hasName(realizationTrainerName(row))).length;
  const realizationMissingTrainerRows = Math.max(0, realizationRows.length - realizationNamedRows);
  const realizationTopicCount = new Set(
    realizationRows.map(row => thNorm(row.competencyTrainingTopic || row.trainingTopic || '')).filter(Boolean)
  ).size;

  const setText = (id, value) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  };
  setText('trainer-activity-total', countText(activityRows.length));
  setText('trainer-activity-trainer-count', countText(activityNames.size));
  setText('trainer-activity-participants', countText(activityParticipantsTotal));
  setText('trainer-activity-docs-count', countText(activityDocsCount));
  setText('training-realization-total', countText(realizationRows.length));
  setText('training-realization-trainer-count', countText(realizationNamedRows));
  setText('training-realization-missing-trainer-count', countText(realizationMissingTrainerRows));
  setText('training-realization-topic-count', countText(realizationTopicCount));
  setText('training-realization-trainer-note', realizationRows.length && !realizationNamedRows
    ? 'Nama trainer belum tersedia pada kolom sumber Realisasi Training yang dimuat.'
    : `${countText(realizationNamedRows)} dari ${countText(realizationRows.length)} baris memiliki nama trainer langsung dari sheet Training Realization.`);

  const activityState = trainerActivityPageState.activity;
  const activityInput = document.getElementById('trainer-activity-search');
  if (activityInput && activityInput.value !== activityState.search) activityInput.value = activityState.search;
  const activityQuery = activityState.search.trim().toLocaleLowerCase('id-ID');
  const filteredActivity = activityQuery
    ? activityRows.filter(row => Object.values(row).some(value => String(value == null ? '' : value).toLocaleLowerCase('id-ID').includes(activityQuery)))
    : activityRows;
  const activityBody = document.getElementById('trainer-activity-tbody');
  if (activityBody) {
    activityBody.innerHTML = filteredActivity.length
      ? renderTrainerGroups(filteredActivity, 'activity', 9, activityTrainerName, (row, index, groupId) => {
        const docUrl = String(row.linkDokumentasiGDrive || '').trim();
        const documentation = /^https?:\/\//i.test(docUrl)
          ? `<a href="${escHtml(docUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 rounded bg-secondary-fixed px-2 py-0.5 font-label-sm text-label-sm font-medium text-on-secondary-fixed hover:bg-secondary hover:text-white transition-colors">Buka</a>`
          : `<span class="text-on-surface-variant">${escHtml(display(docUrl))}</span>`;
        const trainerVal = activityTrainerName(row);
        const evalPill = renderRowEvalPill(row.timestampInput, row.trainingProgram, trainerVal);
        return `<tr data-trainer-source="activity" data-trainer-detail-group="${groupId}" class="hover:bg-surface-container-low/60">
          <td class="py-2 px-3 font-mono text-on-surface-variant tabular-nums">${index + 1}</td>
          <td class="py-2 px-3 whitespace-nowrap">${escHtml(thFmtDateDisplay(row.timestampInput))}</td>
          <td class="py-2 px-3 font-medium">${escHtml(display(trainerVal))}</td>
          <td class="py-2 px-3 max-w-[260px] break-words">${escHtml(display(row.trainingProgram))}${evalPill}</td>
          <td class="py-2 px-3 whitespace-nowrap">${escHtml(display(row.shift))}</td>
          <td class="py-2 px-3 max-w-[180px] break-words">${escHtml(display(row.location))}</td>
          <td class="py-2 px-3 text-right font-mono tabular-nums">${escHtml(display(row.totalPeserta))}</td>
          <td class="py-2 px-3 max-w-[240px] break-words text-on-surface-variant">${escHtml(display(row.remark))}</td>
          <td class="py-2 px-3 whitespace-nowrap">${documentation}</td>
        </tr>`;
      })
      : `<tr><td class="py-6 px-3 text-center text-on-surface-variant" colspan="9">${activityQuery ? 'Tidak ada aktivitas trainer yang cocok dengan pencarian.' : 'Belum ada data pada sumber Trainer Activity.'}</td></tr>`;
  }
  setText('trainer-activity-result-count', activityQuery
    ? `${countText(filteredActivity.length)} dari ${countText(activityRows.length)} baris cocok`
    : `${countText(activityRows.length)} baris`);
  setText('trainer-activity-groups-count', `${countText(trainerActivityGroupRegistry.activity.length)} grup trainer`);

  const realizationState = trainerActivityPageState.realization;
  const realizationInput = document.getElementById('training-realization-search');
  if (realizationInput && realizationInput.value !== realizationState.search) realizationInput.value = realizationState.search;
  const realizationQuery = realizationState.search.trim().toLocaleLowerCase('id-ID');
  const filteredRealization = realizationQuery
    ? realizationRows.filter(row => [
      realizationTrainerName(row), row.trainingDate, row.employeeId, row.employeeName,
      row.department, row.competencyTrainingTopic, row.trainingCategory, row.competencyType
    ].some(value => String(value == null ? '' : value).toLocaleLowerCase('id-ID').includes(realizationQuery)))
    : realizationRows;
  const realizationBody = document.getElementById('training-realization-tbody');
  if (realizationBody) {
    realizationBody.innerHTML = filteredRealization.length
      ? renderTrainerGroups(filteredRealization, 'realization', 8, realizationTrainerName, (row, index, groupId) => {
        const trainerVal = realizationTrainerName(row);
        const evalPill = renderRowEvalPill(row.trainingDate, row.competencyTrainingTopic, trainerVal);
        return `<tr data-trainer-source="realization" data-trainer-detail-group="${groupId}" class="hover:bg-surface-container-low/60">
          <td class="py-2 px-3 font-mono text-on-surface-variant tabular-nums">${index + 1}</td>
          <td class="py-2 px-3 font-medium">${escHtml(display(trainerVal))}</td>
          <td class="py-2 px-3 whitespace-nowrap">${escHtml(thFmtDateDisplay(row.trainingDate))}</td>
          <td class="py-2 px-3 font-mono whitespace-nowrap">${escHtml(display(row.employeeId))}</td>
          <td class="py-2 px-3">${escHtml(display(row.employeeName))}</td>
          <td class="py-2 px-3">${escHtml(display(row.department))}</td>
          <td class="py-2 px-3 max-w-[280px] break-words">${escHtml(display(row.competencyTrainingTopic))}${evalPill}</td>
          <td class="py-2 px-3 whitespace-nowrap">${escHtml(display(row.trainingCategory || row.competencyType))}</td>
        </tr>`;
      })
      : `<tr><td class="py-6 px-3 text-center text-on-surface-variant" colspan="8">${realizationQuery ? 'Tidak ada realisasi training yang cocok dengan pencarian.' : 'Belum ada data pada sumber Training Realization.'}</td></tr>`;
  }
  setText('training-realization-result-count', realizationQuery
    ? `${countText(filteredRealization.length)} dari ${countText(realizationRows.length)} baris cocok`
    : `${countText(realizationRows.length)} baris`);
  setText('training-realization-groups-count', `${countText(trainerActivityGroupRegistry.realization.length)} grup trainer`);

  // Rekaman Operator & Armada per Instruktur (sumber: heRecord)
  const heRows = getSheetData(source, 'heRecord', 'refreshOperator', 'miningEngineeringOperators');
  const heTrainerName = row => String(row.trainerName || row.instructorName || row.trainer || row.instructor || '').trim();
  const heNamedRows = heRows.filter(row => hasName(heTrainerName(row))).length;
  const heMissingRows = Math.max(0, heRows.length - heNamedRows);
  const heBuilt = (heTrainerHoursCache.rows === heRows && heTrainerHoursCache.result)
    ? heTrainerHoursCache.result
    : (heTrainerHoursCache.rows = heRows, heTrainerHoursCache.result = heThBuild(heRows));
  const heTotalHours = heBuilt.rows.reduce((sum, row) => sum + (row.hours || 0), 0);

  setText('he-trainer-records-total', countText(heRows.length));
  setText('he-trainer-records-named-count', countText(heNamedRows));
  setText('he-trainer-records-missing-count', countText(heMissingRows));
  setText('he-trainer-records-hours-total', `${thFmt(heTotalHours)} Jam`);
  setText('he-trainer-records-note', heRows.length && !heNamedRows
    ? 'Nama instruktur belum tersedia pada kolom sumber heRecord yang dimuat.'
    : `${countText(heNamedRows)} dari ${countText(heRows.length)} rekaman heRecord memiliki nama instruktur (Refresh, Training HE, & Assessment HE).`);

  const heState = trainerActivityPageState.he;
  const heInput = document.getElementById('he-trainer-records-search');
  if (heInput && heInput.value !== heState.search) heInput.value = heState.search;
  const heQuery = heState.search.trim().toLocaleLowerCase('id-ID');
  const filteredHe = heQuery
    ? heRows.filter(row => [
      heTrainerName(row), row.startDate, row.endDate, row.employeeId, row.employeeName,
      row.company, row.unitName, row.trainingType, row.sourceSheet, row.refresherStatus,
      row.assessmentKimper, row.statusKimper, row.remarks
    ].some(value => String(value == null ? '' : value).toLocaleLowerCase('id-ID').includes(heQuery)))
    : heRows;
  const heBody = document.getElementById('he-trainer-records-tbody');
  if (heBody) {
    heBody.innerHTML = filteredHe.length
      ? renderTrainerGroups(filteredHe, 'he', 12, heTrainerName, (row, index, groupId) => {
        const hrs = thParseHours(row.durationHours);
        const hrsCell = hrs != null ? thFmt(hrs) : (hasName(String(row.durationHours || '')) ? String(row.durationHours).trim() : '—');
        const activityTxt = [row.trainingType, row.sourceSheet].map(v => String(v || '').trim()).filter(hasName)[0] || 'Kegiatan HE';
        const statusParts = [row.refresherStatus, row.assessmentKimper, row.statusKimper, row.remarks]
          .map(v => String(v || '').trim()).filter(hasName);
        const statusTxt = statusParts.length ? Array.from(new Set(statusParts)).slice(0, 2).join(' • ') : '—';
        const dateTxt = typeof heFormatDateRange === 'function' ? heFormatDateRange(row) : thFmtDateDisplay(row.startDate || row.endDate || row.refresherDate);
        const trainerVal = heTrainerName(row);
        const evalPill = renderRowEvalPill(row.startDate || row.endDate || row.refresherDate, row.trainingType || row.sourceSheet, trainerVal);
        const person = typeof heResolvePerson === 'function' ? heResolvePerson(row) : { id: display(row.employeeId), name: display(row.employeeName) };
        const sc = typeof heExtractPrePost === 'function' ? heExtractPrePost(row) : { pre: null, post: null };
        return `<tr data-trainer-source="he" data-trainer-detail-group="${groupId}" class="hover:bg-surface-container-low/60">
          <td class="py-2 px-3 font-mono text-on-surface-variant tabular-nums">${index + 1}</td>
          <td class="py-2 px-3 font-medium">${escHtml(display(trainerVal))}</td>
          <td class="py-2 px-3 whitespace-nowrap font-mono">${escHtml(dateTxt)}</td>
          <td class="py-2 px-3 font-mono whitespace-nowrap">${escHtml(person.id || '—')}</td>
          <td class="py-2 px-3">${escHtml(person.name || '—')}</td>
          <td class="py-2 px-3">${escHtml(display(row.company))}</td>
          <td class="py-2 px-3 font-semibold text-secondary whitespace-nowrap">${escHtml(display(row.unitName))}</td>
          <td class="py-2 px-3 max-w-[240px] break-words">${escHtml(activityTxt)}${evalPill}</td>
          <td class="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">${escHtml(hrsCell)}</td>
          <td class="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap ${heScoreToneClass(sc.pre)}">${heFormatScoreVal(sc.pre)}</td>
          <td class="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap ${heScoreToneClass(sc.post)}">${heFormatScoreVal(sc.post)}</td>
          <td class="py-2 px-3 max-w-[240px] break-words text-on-surface-variant">${escHtml(statusTxt)}</td>
        </tr>`;
      })
      : `<tr><td class="py-6 px-3 text-center text-on-surface-variant" colspan="12">${heQuery ? 'Tidak ada rekaman HE yang cocok dengan pencarian.' : 'Belum ada data pada sumber heRecord.'}</td></tr>`;
  }
  setText('he-trainer-records-result-count', heQuery
    ? `${countText(filteredHe.length)} dari ${countText(heRows.length)} baris cocok`
    : `${countText(heRows.length)} baris`);
  setText('he-trainer-records-groups-count', `${countText(trainerActivityGroupRegistry.he.length)} grup instruktur`);

  // Update Sub-Tab badges & connection summary
  const taYearTag = (window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL') ? `Tahun ${window.GLOBAL_YEAR_FILTER} • ` : '';
  setText('ta-subtab-count-activity', countText(activityRows.length + realizationNamedRows + heNamedRows));
  setText('ta-subtab-count-evaluation', countText(linkIndex.evalRows.length));
  setText('ta-banner-summary', taYearTag + (linkIndex.evalRows.length
    ? `${countText(linkIndex.evalRows.length)} evaluasi • ${countText(linkIndex.linkedSessionCount)} sesi terhubung`
    : `${countText(activityRows.length)} log aktivitas trainer`));
  const linkDot = document.getElementById('ta-subtab-link-dot');
  const linkStatus = document.getElementById('ta-subtab-link-status');
  if (linkDot) {
    linkDot.className = 'w-2 h-2 rounded-full ' + (linkIndex.linkedSessionCount > 0 ? 'bg-success' : (linkIndex.evalRows.length ? 'bg-warning' : 'bg-surface-container-highest'));
  }
  if (linkStatus) {
    linkStatus.textContent = !linkIndex.evalRows.length
      ? 'Menunggu data trainingEvaluation'
      : `${countText(linkIndex.linkedSessionCount)} dari ${countText(linkIndex.evalSessions.length)} sesi evaluasi terhubung ke Aktivitas Trainer`;
  }

  try { renderTrainerHoursSection(source); } catch (error) { console.error('Jam training trainer gagal dirender:', error); }
  try { renderHeTrainerHoursSection(source); } catch (error) { console.error('Jam kegiatan instruktur HE gagal dirender:', error); }
  try { renderTrainingEvaluationSection(source); } catch (error) { console.error('Evaluasi pelatihan gagal dirender:', error); }
}

window.toggleTrainerActivityGroup = button => {
  const source = button && button.dataset ? button.dataset.trainerSource : '';
  const groupId = button && button.dataset ? button.dataset.trainerGroup : '';
  const groupIndex = Number(groupId);
  const group = trainerActivityGroupRegistry[source] && /^\d+$/.test(groupId || '')
    ? trainerActivityGroupRegistry[source][groupIndex]
    : null;
  const bodyId = source === 'activity' ? 'trainer-activity-tbody' : source === 'realization' ? 'training-realization-tbody' : source === 'he' ? 'he-trainer-records-tbody' : '';
  if (!group || !bodyId) {
    console.error('Grup trainer tidak valid.');
    return;
  }
  const body = document.getElementById(bodyId);
  const headerRow = button.closest('tr');
  if (!body || !headerRow) {
    console.error(`Tabel untuk grup trainer "${source}" tidak ditemukan.`);
    return;
  }
  const expand = button.getAttribute('aria-expanded') !== 'true';
  body.querySelectorAll(`tr[data-trainer-source="${source}"][data-trainer-detail-group="${groupId}"]`).forEach(row => row.remove());
  if (expand) headerRow.insertAdjacentHTML('afterend', group.renderContent());
  else group.page = 1;
  button.setAttribute('aria-expanded', String(expand));
  const chevron = button.querySelector('[data-group-chevron]');
  if (chevron) chevron.textContent = expand ? '−' : '+';
};

window.changeTrainerActivityGroupPage = (button, direction) => {
  const source = button && button.dataset ? button.dataset.trainerSource : '';
  const groupId = button && button.dataset ? button.dataset.trainerGroup : '';
  const groupIndex = Number(groupId);
  const group = trainerActivityGroupRegistry[source] && /^\d+$/.test(groupId || '')
    ? trainerActivityGroupRegistry[source][groupIndex]
    : null;
  const body = document.getElementById(source === 'activity' ? 'trainer-activity-tbody' : source === 'realization' ? 'training-realization-tbody' : source === 'he' ? 'he-trainer-records-tbody' : '');
  if (!group || !body) {
    console.error('Grup trainer tidak valid.');
    return;
  }
  const headerRow = body.querySelector(`tr[data-trainer-source="${source}"][data-trainer-group-header="${groupId}"]`);
  if (!headerRow || headerRow.querySelector('button')?.getAttribute('aria-expanded') !== 'true') {
    console.error('Grup trainer tidak sedang dibuka.');
    return;
  }
  const pageCount = Math.max(1, Math.ceil(group.rows.length / TRAINER_ACTIVITY_GROUP_PAGE_SIZE));
  group.page = Math.min(Math.max(1, group.page + (Number(direction) || 0)), pageCount);
  body.querySelectorAll(`tr[data-trainer-source="${source}"][data-trainer-detail-group="${groupId}"]`).forEach(row => row.remove());
  headerRow.insertAdjacentHTML('afterend', group.renderContent());
};

window.setTrainerActivitySearch = (source, value) => {
  if (!trainerActivityPageState[source]) return;
  trainerActivityPageState[source].search = String(value || '');
  clearTimeout(trainerActivitySearchTimers[source]);
  trainerActivitySearchTimers[source] = setTimeout(() => renderTrainerActivityDashboard(window.EXCEL_DATA || {}), 180);
};

// =========================================================================
// INTERAKTIVITAS LINTAS PANEL, TOOLTIP GRAFIK INSTAN & NAVIGASI KEYBOARD
// =========================================================================
window.jumpToEmpMatrixDept = function (deptName) {
  const raw = String(deptName || '').trim();
  if (!raw) return;
  switchDashboardTab(12);
  const sel = document.getElementById('emp-matrix-dept-select');
  if (sel) {
    const matched = typeof matchDepartment === 'function' ? matchDepartment(raw) : null;
    const targetKey = matched ? matched.key : raw;
    const opt = Array.from(sel.options).find(o => o.value.toLowerCase() === targetKey.toLowerCase());
    if (opt) {
      sel.value = opt.value;
      if (typeof window.onEmpMatrixFilterChange === 'function') window.onEmpMatrixFilterChange();
      showToastNotification(`Matriks Kompetensi difilter: ${opt.textContent.trim()}`);
      return;
    }
    const search = document.getElementById('emp-matrix-search');
    if (search) {
      sel.value = 'ALL';
      search.value = raw;
      if (typeof window.onEmpMatrixFilterChange === 'function') window.onEmpMatrixFilterChange();
      if (typeof window.onEmpMatrixSearch === 'function') window.onEmpMatrixSearch(raw);
      showToastNotification(`Mencari departemen "${raw}" di Matriks Kompetensi`);
    }
  }
};

window.jumpToComplianceSearch = function (query) {
  const q = String(query || '').trim();
  switchDashboardTab(1);
  if (typeof window.setTrainingMatrixTab === 'function') window.setTrainingMatrixTab('safety');
  const inp = document.getElementById('training-matrix-search');
  if (inp) {
    inp.value = q;
    trainingMatrixSearch = q;
    trainingMatrixPage = 1;
    renderTrainingMatrixTab(activeTrainingMatrixTab, window.EXCEL_DATA || {});
    inp.scrollIntoView({ behavior: motionBehavior(), block: 'center' });
    showToastNotification(`Menampilkan modul "${q}"`);
  }
};

window.filterComplianceByDept = function (deptName) {
  const q = String(deptName || '').trim();
  if (!q) return;
  const inp = document.getElementById('compliance-search-input');
  if (!inp) return;
  const same = inp.value.trim().toLowerCase() === q.toLowerCase();
  inp.value = same ? '' : q;
  currentChipStatus = 'ALL';
  updateChipStyles();
  applyComplianceFilters();
  const auditEl = document.getElementById('compliance-audit-section');
  if (auditEl && !same) auditEl.scrollIntoView({ behavior: motionBehavior(), block: 'nearest' });
  showToastNotification(same ? 'Filter departemen direset' : `Tabel Audit difilter: ${q}`);
};

// =========================================================================
// SHARED ENGINE: TIMELINE LENGKAP PER MINGGU (KELOMPOK MINGGU · BULAN · TAHUN)
// Dipakai lintas seluruh panel (Kepatuhan, Operator/HE, Ringkasan Eksekutif,
// Laporan & Ekspor, Mitra Kontraktor, dan Mekanikal) beserta ekspor PDF/Excel/CSV.
// =========================================================================
(function initLndWeeklyTimelineEngine() {
  const MON_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const FONT_FAM = 'IBM Plex Sans, system-ui, sans-serif';
  let uidCounter = 1;

  const pad2 = n => (n < 10 ? '0' : '') + n;
  const isoDate = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const fmtInt = n => Math.round(Number(n || 0)).toLocaleString('id-ID');
  const fmtHrs = n => Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 });
  const esc = v => (typeof escHtml === 'function'
    ? escHtml(v)
    : String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

  function safeDate(raw) {
    if (!raw) return null;
    if (raw instanceof Date) {
      if (isNaN(raw)) return null;
      const y = raw.getFullYear();
      if (y < 2015 || y > 2040) return null;
      return new Date(y, raw.getMonth(), raw.getDate());
    }
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      const d = new Date(raw);
      if (isNaN(d)) return null;
      const y = d.getFullYear();
      if (y < 2015 || y > 2040) return null;
      return new Date(y, d.getMonth(), d.getDate());
    }
    if (typeof parseDateSafe === 'function') {
      const d = parseDateSafe(raw);
      if (d && !isNaN(d)) {
        const y = d.getFullYear();
        if (y >= 2015 && y <= 2040) return new Date(y, d.getMonth(), d.getDate());
      }
    }
    const s = String(raw).trim();
    const m = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (m) {
      const y = +m[1];
      if (y >= 2015 && y <= 2040) return new Date(y, +m[2] - 1, +m[3]);
    }
    return null;
  }

  function resolveMonthSpan(minDate, maxDate, yearFilter, opts) {
    const o = opts || {};
    const now = new Date();
    let startY, startM, endY, endM;
    const yf = (yearFilter && /^\d{4}$/.test(String(yearFilter))) ? parseInt(String(yearFilter), 10) : null;
    if (yf) {
      startY = yf;
      startM = 1;
      endY = yf;
      if (o.capCurrentMonth && yf === now.getFullYear()) {
        endM = Math.max(now.getMonth() + 1, maxDate && maxDate.getFullYear() === yf ? maxDate.getMonth() + 1 : 1);
      } else {
        endM = 12;
      }
    } else if (minDate && maxDate) {
      startY = minDate.getFullYear();
      startM = minDate.getMonth() + 1;
      endY = maxDate.getFullYear();
      endM = maxDate.getMonth() + 1;
      if (o.extendToCurrentMonth) {
        const curY = now.getFullYear(), curM = now.getMonth() + 1;
        if (curY > endY || (curY === endY && curM > endM)) {
          endY = curY;
          endM = curM;
        }
      }
      if (o.completeCurrentYear) {
        const rawMonths = (endY - startY) * 12 + (endM - startM) + 1;
        if (rawMonths > 12 && endY === now.getFullYear() && endM < 12) {
          endM = 12;
        }
      }
    } else {
      return null;
    }

    const totalMonths = (endY - startY) * 12 + (endM - startM) + 1;
    let trimmed = false;
    const maxMonths = o.maxMonths || 60;
    if (totalMonths > maxMonths) {
      trimmed = true;
      const shift = totalMonths - maxMonths;
      const startTotal = startY * 12 + (startM - 1) + shift;
      startY = Math.floor(startTotal / 12);
      startM = (startTotal % 12) + 1;
    }
    return { startY, startM, endY, endM, trimmed };
  }

  function buildSkeleton(span, seriesLen, highlight) {
    const weeks = [];
    const weekMap = new Map();
    const months = [];
    const years = [];
    let curY = span.startY, curM = span.startM;
    let activeYearObj = null;

    const now = new Date();
    const curCalYear = now.getFullYear();
    const curCalMonth = now.getMonth() + 1;
    const curCalWeekNum = Math.min(5, Math.floor((now.getDate() - 1) / 7) + 1);
    const curCalMonthKey = `${curCalYear}-${pad2(curCalMonth)}`;
    const curCalWeekKey = `${curCalMonthKey}-W${curCalWeekNum}`;

    let hlMode = '', hlStart = '', hlEnd = '', hlMonth = '', hlYear = '';
    if (highlight && highlight.mode && highlight.mode !== 'all' && highlight.period) {
      hlMode = highlight.mode;
      const p = String(highlight.period);
      if (hlMode === 'week' && /^\d{4}-\d{2}-\d{2}$/.test(p)) {
        const parts = p.split('-').map(Number);
        const s = new Date(parts[0], parts[1] - 1, parts[2]);
        const e = new Date(parts[0], parts[1] - 1, parts[2] + 6);
        hlStart = isoDate(s);
        hlEnd = isoDate(e);
      } else if (hlMode === 'month' && /^\d{4}-\d{2}$/.test(p)) {
        hlMonth = p;
      } else if (hlMode === 'year' && /^\d{4}$/.test(p)) {
        hlYear = p;
      }
    }

    while (curY < span.endY || (curY === span.endY && curM <= span.endM)) {
      const mKey = `${curY}-${pad2(curM)}`;
      const lastDay = new Date(curY, curM, 0).getDate();
      const mStartIdx = weeks.length;
      const mIsHl = hlMode === 'month' && hlMonth === mKey;

      if (!activeYearObj || activeYearObj.year !== curY) {
        if (activeYearObj) {
          activeYearObj.endIdx = weeks.length - 1;
          activeYearObj.weekCount = activeYearObj.endIdx - activeYearObj.startIdx + 1;
        }
        activeYearObj = {
          year: curY,
          label: String(curY),
          startIdx: weeks.length,
          endIdx: weeks.length,
          weekCount: 0,
          monthCount: 0,
          vals: new Array(seriesLen).fill(0),
          total: 0,
          pct: 0,
          hours: 0,
          added: 0,
          isCurrentYear: curY === curCalYear,
          isHighlighted: hlMode === 'year' && hlYear === String(curY)
        };
        years.push(activeYearObj);
      }

      const monthObj = {
        year: curY,
        month: curM,
        monthKey: mKey,
        shortLabel: MON_SHORT[curM - 1],
        fullLabel: `${MON_NAMES[curM - 1]} ${curY}`,
        startIdx: mStartIdx,
        endIdx: mStartIdx,
        weekCount: 0,
        weeks: [],
        vals: new Array(seriesLen).fill(0),
        total: 0,
        pct: 0,
        hours: 0,
        added: 0,
        isCurrentMonth: mKey === curCalMonthKey,
        isHighlighted: mIsHl
      };

      for (let w = 1; w <= 5; w++) {
        const d1 = (w - 1) * 7 + 1;
        if (d1 > lastDay) break;
        const d2 = w === 5 ? lastDay : Math.min(lastDay, d1 + 6);
        const startIso = `${curY}-${pad2(curM)}-${pad2(d1)}`;
        const endIso = `${curY}-${pad2(curM)}-${pad2(d2)}`;
        const endTs = new Date(curY, curM - 1, d2, 23, 59, 59, 999).getTime();
        const startTs = new Date(curY, curM - 1, d1, 0, 0, 0, 0).getTime();
        const key = `${mKey}-W${w}`;
        const wIsHl = mIsHl || (hlMode === 'week' && hlStart && hlEnd && startIso <= hlEnd && endIso >= hlStart);
        const wObj = {
          index: weeks.length,
          key,
          year: curY,
          month: curM,
          monthKey: mKey,
          weekNum: w,
          d1, d2,
          startIso, endIso,
          startTs, endTs,
          shortLabel: `W${w}`,
          dateRangeLabel: `${d1}–${d2} ${MON_SHORT[curM - 1]} ${curY}`,
          fullLabel: `${MON_NAMES[curM - 1]} ${curY} · Minggu ${w} (${d1}–${d2} ${MON_SHORT[curM - 1]})`,
          vals: new Array(seriesLen).fill(0),
          total: 0,
          pct: 0,
          hours: 0,
          added: 0,
          isCurrentWeek: key === curCalWeekKey,
          isHighlighted: wIsHl
        };
        weeks.push(wObj);
        monthObj.weeks.push(wObj);
        weekMap.set(key, wObj);
      }

      monthObj.endIdx = weeks.length - 1;
      monthObj.weekCount = monthObj.endIdx - monthObj.startIdx + 1;
      months.push(monthObj);
      activeYearObj.monthCount++;

      curM++;
      if (curM > 12) { curM = 1; curY++; }
    }

    if (activeYearObj) {
      activeYearObj.endIdx = weeks.length - 1;
      activeYearObj.weekCount = activeYearObj.endIdx - activeYearObj.startIdx + 1;
    }

    // Pastikan tahun yang memuat minggu/bulan aktif ikut disorot, dan saat default (tanpa filter spesifik)
    // otomatis sorot TAHUN BERJALAN & MINGGU BERJALAN agar fokus tampilan langsung di periode sekarang.
    const anyWeekHl = weeks.some(w => w.isHighlighted);
    const anyYearHl = years.some(y => y.isHighlighted);

    if (anyWeekHl) {
      const hlYears = new Set(weeks.filter(w => w.isHighlighted).map(w => w.year));
      years.forEach(yr => { if (hlYears.has(yr.year)) yr.isHighlighted = true; });
    } else if (anyYearHl) {
      // Mode tahun terpilih: jika tahun berjalan sedang disorot, ikut sorot minggu berjalan di dalamnya
      const curW = weekMap.get(curCalWeekKey);
      const curYrObj = years.find(y => y.year === curCalYear && y.isHighlighted);
      if (curYrObj && curW) {
        curW.isHighlighted = true;
      }
    } else if (years.length) {
      // Default: sorot tahun berjalan + minggu berjalan (fallback ke tahun & minggu terakhir jika di luar rentang)
      const targetYr = years.find(y => y.year === curCalYear) || years[years.length - 1];
      targetYr.isHighlighted = true;
      const curW = weekMap.get(curCalWeekKey);
      if (curW && curW.year === targetYr.year) {
        curW.isHighlighted = true;
      } else if (weeks[targetYr.endIdx]) {
        weeks[targetYr.endIdx].isHighlighted = true;
      }
    }

    return { weeks, weekMap, months, years };
  }

  function buildCountTimeline(opts) {
    const o = opts || {};
    const series = Array.isArray(o.series) && o.series.length
      ? o.series
      : [{ key: 'total', label: 'Jumlah', color: '#3B6694' }];
    const items = Array.isArray(o.items) ? o.items : [];
    const getDate = typeof o.getDate === 'function' ? o.getDate : (it => it && it.date);
    const getValues = typeof o.getValues === 'function' ? o.getValues : (() => [1]);
    const getHours = typeof o.getHours === 'function' ? o.getHours : null;
    const yf = o.yearFilter && o.yearFilter !== 'ALL' ? String(o.yearFilter) : '';

    const parsedItems = [];
    let minDate = null, maxDate = null;
    for (let i = 0; i < items.length; i++) {
      const d = safeDate(getDate(items[i]));
      if (!d) continue;
      if (yf && String(d.getFullYear()) !== yf) continue;
      const vals = getValues(items[i]);
      if (!vals || !vals.length) continue;
      let rowSum = 0;
      for (let s = 0; s < series.length; s++) rowSum += Number(vals[s] || 0);
      if (rowSum <= 0) continue;
      const hrs = getHours ? Number(getHours(items[i]) || 0) : 0;
      if (!minDate || d < minDate) minDate = d;
      if (!maxDate || d > maxDate) maxDate = d;
      parsedItems.push({ d, vals, hrs });
    }

    const span = resolveMonthSpan(minDate, maxDate, yf, { maxMonths: o.maxMonths || 60, completeCurrentYear: true });
    if (!span) {
      return {
        kind: 'count',
        series,
        unitLabel: o.unitLabel || 'rekaman',
        showHours: Boolean(o.showHours),
        showPct: o.showPct !== false && series.length >= 2,
        pctSeriesIndex: o.pctSeriesIndex || 0,
        pctDenomIndices: o.pctDenomIndices || null,
        weeks: [], months: [], years: [],
        totals: { vals: new Array(series.length).fill(0), total: 0, pct: 0, hours: 0 },
        rangeLabel: 'Belum ada data bertanggal',
        trimmed: false
      };
    }

    const sk = buildSkeleton(span, series.length, o.highlight);
    const { weeks, weekMap, months, years } = sk;

    for (let i = 0; i < parsedItems.length; i++) {
      const it = parsedItems[i];
      const y = it.d.getFullYear(), m = it.d.getMonth() + 1, day = it.d.getDate();
      const w = Math.min(5, Math.floor((day - 1) / 7) + 1);
      const bucket = weekMap.get(`${y}-${pad2(m)}-W${w}`);
      if (!bucket) continue;
      for (let s = 0; s < series.length; s++) {
        bucket.vals[s] += Number(it.vals[s] || 0);
      }
      bucket.hours += it.hrs;
    }

    const pctIdx = o.pctSeriesIndex || 0;
    const calcBucketPct = vals => {
      if (Array.isArray(o.pctDenomIndices) && o.pctDenomIndices.length) {
        const denom = o.pctDenomIndices.reduce((a, idx) => a + Number(vals[idx] || 0), 0);
        return denom > 0 ? (Number(vals[pctIdx] || 0) / denom) * 100 : 0;
      }
      const tot = vals.reduce((a, v) => a + v, 0);
      return tot > 0 ? (Number(vals[pctIdx] || 0) / tot) * 100 : 0;
    };

    weeks.forEach(w => {
      w.total = w.vals.reduce((a, v) => a + v, 0);
      w.pct = calcBucketPct(w.vals);
    });

    months.forEach(m => {
      for (let i = m.startIdx; i <= m.endIdx; i++) {
        const w = weeks[i];
        for (let s = 0; s < series.length; s++) m.vals[s] += w.vals[s];
        m.hours += w.hours;
      }
      m.total = m.vals.reduce((a, v) => a + v, 0);
      m.pct = calcBucketPct(m.vals);
    });

    const grandVals = new Array(series.length).fill(0);
    let grandHours = 0;
    years.forEach(yr => {
      for (let i = yr.startIdx; i <= yr.endIdx; i++) {
        const w = weeks[i];
        for (let s = 0; s < series.length; s++) yr.vals[s] += w.vals[s];
        yr.hours += w.hours;
      }
      yr.total = yr.vals.reduce((a, v) => a + v, 0);
      yr.pct = calcBucketPct(yr.vals);
      for (let s = 0; s < series.length; s++) grandVals[s] += yr.vals[s];
      grandHours += yr.hours;
    });

    const grandTotal = grandVals.reduce((a, v) => a + v, 0);
    const firstM = months[0], lastM = months[months.length - 1];
    const rangeLabel = firstM && lastM
      ? (firstM.monthKey === lastM.monthKey ? firstM.fullLabel : `${MON_SHORT[firstM.month - 1]} ${firstM.year} – ${MON_SHORT[lastM.month - 1]} ${lastM.year}`)
      : '—';

    return {
      kind: 'count',
      series,
      unitLabel: o.unitLabel || 'rekaman',
      showHours: Boolean(o.showHours),
      showPct: o.showPct !== false && series.length >= 2,
      pctLabel: o.pctLabel || (series[pctIdx] ? `% ${series[pctIdx].label}` : '%'),
      pctSeriesIndex: pctIdx,
      pctDenomIndices: o.pctDenomIndices || null,
      weeks, months, years,
      totals: { vals: grandVals, total: grandTotal, pct: calcBucketPct(grandVals), hours: grandHours },
      rangeLabel,
      trimmed: span.trimmed
    };
  }

  function buildCumulativeTimeline(opts) {
    const o = opts || {};
    const target = Number(o.target || 0);
    const rawEvents = Array.isArray(o.events) ? o.events : [];
    const validTs = rawEvents
      .map(t => (t instanceof Date ? t.getTime() : Number(t)))
      .filter(t => Number.isFinite(t))
      .filter(t => { const y = new Date(t).getFullYear(); return y >= 2015 && y <= 2040; })
      .sort((a, b) => a - b);

    const series = [{ key: 'pct', label: o.seriesLabel || 'Completion %', color: o.color || '#3B6694' }];
    if (!target || !validTs.length) {
      return {
        kind: 'cumulative',
        series,
        target,
        unitLabel: 'target',
        weeks: [], months: [], years: [],
        totals: { vals: [0], total: 0, pct: 0, added: 0, target },
        rangeLabel: 'Belum ada data bertanggal',
        trimmed: false
      };
    }

    const yf = o.yearFilter && o.yearFilter !== 'ALL' ? String(o.yearFilter) : '';
    const minDate = new Date(validTs[0]);
    const maxDate = new Date(validTs[validTs.length - 1]);
    const span = resolveMonthSpan(minDate, maxDate, yf, {
      capCurrentMonth: true,
      extendToCurrentMonth: !yf,
      maxMonths: o.maxMonths || 36
    });
    if (!span) {
      return {
        kind: 'cumulative', series, target, unitLabel: 'target',
        weeks: [], months: [], years: [],
        totals: { vals: [0], total: 0, pct: 0, added: 0, target },
        rangeLabel: '—', trimmed: false
      };
    }

    const sk = buildSkeleton(span, 1, o.highlight);
    const { weeks, months, years } = sk;

    let k = 0;
    const firstStartTs = weeks.length ? weeks[0].startTs : 0;
    while (k < validTs.length && validTs[k] < firstStartTs) k++;
    let prevK = k;

    weeks.forEach(w => {
      while (k < validTs.length && validTs[k] <= w.endTs) k++;
      const added = k - prevK;
      prevK = k;
      w.total = k;
      w.added = added;
      w.pct = target > 0 ? Math.min(100, (k / target) * 100) : 0;
      w.vals[0] = w.pct;
    });

    months.forEach(m => {
      const lastW = weeks[m.endIdx];
      let added = 0;
      for (let i = m.startIdx; i <= m.endIdx; i++) added += weeks[i].added;
      m.added = added;
      m.total = lastW ? lastW.total : 0;
      m.pct = lastW ? lastW.pct : 0;
      m.vals[0] = m.pct;
    });

    years.forEach(yr => {
      const lastW = weeks[yr.endIdx];
      let added = 0;
      for (let i = yr.startIdx; i <= yr.endIdx; i++) added += weeks[i].added;
      yr.added = added;
      yr.total = lastW ? lastW.total : 0;
      yr.pct = lastW ? lastW.pct : 0;
      yr.vals[0] = yr.pct;
    });

    const lastW = weeks[weeks.length - 1];
    const firstM = months[0], lastM = months[months.length - 1];
    const rangeLabel = firstM && lastM
      ? (firstM.monthKey === lastM.monthKey ? firstM.fullLabel : `${MON_SHORT[firstM.month - 1]} ${firstM.year} – ${MON_SHORT[lastM.month - 1]} ${lastM.year}`)
      : '—';

    return {
      kind: 'cumulative',
      series,
      target,
      unitLabel: 'target',
      weeks, months, years,
      totals: {
        vals: [lastW ? lastW.pct : 0],
        total: lastW ? lastW.total : 0,
        pct: lastW ? lastW.pct : 0,
        added: weeks.reduce((a, w) => a + w.added, 0),
        target
      },
      rangeLabel,
      trimmed: span.trimmed
    };
  }

  const MOUNT_SPECS = new Map();
  let mountSeq = 1;
  let isRefitting = false;

  function pruneMountSpecs() {
    if (typeof document === 'undefined' || MOUNT_SPECS.size < 24) return;
    for (const id of MOUNT_SPECS.keys()) {
      if (!document.querySelector(`[data-wt-id="${id}"]`)) {
        MOUNT_SPECS.delete(id);
      }
    }
  }

  function estimateViewportWidth(ml) {
    let baseW = 1180;
    if (typeof document !== 'undefined') {
      const visPanel = document.querySelector('main section[role="tabpanel"]:not(.hidden)');
      const mainEl = document.querySelector('main');
      const measured = (visPanel && visPanel.clientWidth) || (mainEl && mainEl.clientWidth) || (typeof window !== 'undefined' && window.innerWidth ? window.innerWidth - 48 : 0);
      if (measured > 320) baseW = measured - 56;
    } else if (typeof window !== 'undefined' && window.innerWidth) {
      baseW = window.innerWidth - 96;
    }
    return Math.max(760, Math.min(1440, Math.floor(baseW - ml)));
  }

  function getBoxCw(box) {
    if (!box) return 0;
    if (typeof box.getBoundingClientRect === 'function') {
      const r = box.getBoundingClientRect();
      if (r && r.width > 0) return Math.floor(r.width);
    }
    return Math.floor(box.clientWidth || 0);
  }

  function buildTimelineMarkup(tl, opts, targetCw) {
    const o = opts || {};
    const weeks = tl.weeks, months = tl.months, years = tl.years, series = tl.series;
    const N = weeks.length;
    const isPdf = Boolean(o.pdf);
    const isCum = tl.kind === 'cumulative';
    const uid = 'wt' + (uidCounter++);

    const ml = o.ml || 50;
    const mt = o.mt || (isPdf ? 20 : 24);
    const ih = o.plotHeight || (isPdf ? 132 : 172);
    const hWeek = 20, hMonth = 28, hYear = 24;
    const mb = hWeek + hMonth + hYear + 6;
    const baseY = mt + ih;
    const H = baseY + mb;

    const minSlotW = o.minSlotW || 13.5;
    const wLeft = new Array(N);
    const wWidth = new Array(N);
    const yrPos = [];
    let plotSvgW, gridRight, xOff, usePinnedAxis, pageW = 0, needsScroll = false;

    if (isPdf) {
      const mr = o.mr || 14;
      const targetPdfW = o.width || (N <= 65 ? 920 : Math.min(1380, ml + mr + N * 12.5));
      const W = Math.max(820, Math.round(targetPdfW));
      const iw = W - ml - mr;
      const uniSlot = iw / N;
      usePinnedAxis = false;
      xOff = ml;
      plotSvgW = W;
      gridRight = W - mr;
      for (let i = 0; i < N; i++) {
        wLeft[i] = xOff + i * uniSlot;
        wWidth[i] = uniSlot;
      }
      years.forEach(yr => {
        const xs = wLeft[yr.startIdx];
        const xe = wLeft[yr.endIdx] + wWidth[yr.endIdx];
        yrPos.push({ year: yr.year, label: yr.label, xStart: xs, xEnd: xe, xWidth: xe - xs, monthCount: yr.monthCount, weekCount: yr.weekCount, isCurrentYear: yr.isCurrentYear, isHighlighted: yr.isHighlighted });
      });
    } else {
      usePinnedAxis = true;
      xOff = 0;
      pageW = Math.max(300, Math.floor(targetCw || estimateViewportWidth(ml)));
      const baseSlotW = Math.max(minSlotW, pageW / 59);
      const fitAllInOne = months.length <= 12;

      if (fitAllInOne) {
        const uniSlot = Math.max(minSlotW, pageW / N);
        const totalW = (N * uniSlot <= pageW + 0.5) ? pageW : Math.round(N * uniSlot);
        const exactSlot = totalW / N;
        for (let i = 0; i < N; i++) {
          wLeft[i] = i * exactSlot;
          wWidth[i] = exactSlot;
        }
        years.forEach(yr => {
          const xs = wLeft[yr.startIdx];
          const xe = wLeft[yr.endIdx] + wWidth[yr.endIdx];
          yrPos.push({ year: yr.year, label: yr.label, xStart: xs, xEnd: xe, xWidth: xe - xs, monthCount: yr.monthCount, weekCount: yr.weekCount, isCurrentYear: yr.isCurrentYear, isHighlighted: yr.isHighlighted });
        });
        plotSvgW = Math.round(totalW);
      } else {
        // Multi-tahun: setiap tahun penuh (12 bulan, baik 59 maupun 60 minggu kabisat)
        // dibuat PAS 100% lebar viewport (pageW) agar tahun dan minggu tidak pernah terpotong!
        let curX = 0;
        years.forEach(yr => {
          const yrW = yr.monthCount >= 12
            ? Math.max(Math.round(yr.weekCount * minSlotW), pageW)
            : Math.max(Math.round(yr.weekCount * minSlotW), Math.round(yr.weekCount * baseSlotW));
          const yrSlot = yrW / yr.weekCount;
          for (let k = 0; k < yr.weekCount; k++) {
            const idx = yr.startIdx + k;
            wLeft[idx] = curX + k * yrSlot;
            wWidth[idx] = yrSlot;
          }
          yrPos.push({ year: yr.year, label: yr.label, xStart: curX, xEnd: curX + yrW, xWidth: yrW, monthCount: yr.monthCount, weekCount: yr.weekCount, isCurrentYear: yr.isCurrentYear, isHighlighted: yr.isHighlighted });
          curX += yrW;
        });
        plotSvgW = Math.round(curX);
      }
      gridRight = plotSvgW - 0.5;
      needsScroll = plotSvgW > pageW + 1;
    }

    const xLeft = idx => wLeft[idx];
    const xCenter = idx => wLeft[idx] + wWidth[idx] / 2;

    let yMax, yStep;
    if (isCum) {
      yMax = 100;
      yStep = 20;
    } else {
      const maxVal = Math.max(...weeks.map(w => w.total), 1);
      yStep = maxVal <= 5 ? 1 : maxVal <= 12 ? 2 : maxVal <= 25 ? 5 : maxVal <= 60 ? 10
        : maxVal <= 150 ? 25 : maxVal <= 400 ? 50 : Math.ceil(maxVal / 5 / 50) * 50;
      yMax = Math.max(yStep * 2, Math.ceil((maxVal * 1.18) / yStep) * yStep);
    }
    const yAt = v => mt + (1 - Math.max(0, Math.min(yMax, v)) / yMax) * ih;

    const yWeekTop = baseY;
    const yMonthTop = baseY + hWeek;
    const yYearTop = baseY + hWeek + hMonth;
    const yBottom = yYearTop + hYear;

    // Hitung koordinat fokus scroll (tahun & minggu berjalan / periode aktif)
    const focusYearIdx = years.findIndex(y => y.isHighlighted);
    const focusYear = focusYearIdx >= 0 ? years[focusYearIdx] : years[years.length - 1];
    const focusYearPos = focusYearIdx >= 0 ? yrPos[focusYearIdx] : yrPos[yrPos.length - 1];
    const hlWeeks = weeks.filter(w => w.isHighlighted);
    const focusWeek = hlWeeks.length ? hlWeeks[hlWeeks.length - 1] : (weeks[focusYear.endIdx] || weeks[weeks.length - 1]);
    const focusStartX = focusYearPos.xStart;
    const focusEndX = focusYearPos.xEnd;
    const focusWeekX = xCenter(focusWeek.index);

    const plotStyle = isPdf
      ? 'width:100%;height:auto;display:block'
      : `width:${plotSvgW}px;min-width:${plotSvgW}px;height:${H}px;display:block`;

    let svg = `<svg viewBox="0 0 ${plotSvgW} ${H}" style="${plotStyle}" role="img" aria-label="${esc(o.ariaLabel || 'Timeline Lengkap Per Minggu (Minggu · Bulan · Tahun)')}" xmlns="http://www.w3.org/2000/svg">`;

    // Defs (gradient untuk kumulatif)
    if (isCum) {
      const clr = series[0].color || '#3B6694';
      svg += `<defs><linearGradient id="${uid}Area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${clr}" stop-opacity="0.18"/><stop offset="100%" stop-color="${clr}" stop-opacity="0.01"/></linearGradient></defs>`;
    }

    // 1. Alternating subtle month shading di plot area & band bulan
    months.forEach((m, mi) => {
      const mx = wLeft[m.startIdx];
      const mw = (wLeft[m.endIdx] + wWidth[m.endIdx]) - mx;
      const alt = mi % 2 === 1;
      const bgPlot = m.isHighlighted ? 'rgba(184,134,45,0.09)' : (alt ? '#FAF8F4' : '#FFFFFF');
      svg += `<rect x="${mx.toFixed(1)}" y="${mt}" width="${mw.toFixed(1)}" height="${ih}" fill="${bgPlot}"/>`;
      if (m.isHighlighted) {
        svg += `<rect x="${mx.toFixed(1)}" y="${mt}" width="${mw.toFixed(1)}" height="2.5" fill="#B8862D"/>`;
      }
    });

    // Highlight individual active/current week
    weeks.forEach(w => {
      if (!w.isHighlighted) return;
      const wx = wLeft[w.index];
      const sw = wWidth[w.index];
      svg += `<rect x="${wx.toFixed(1)}" y="${mt}" width="${sw.toFixed(1)}" height="${ih}" fill="rgba(184,134,45,0.16)"/>`;
      svg += `<rect x="${wx.toFixed(1)}" y="${mt}" width="${sw.toFixed(1)}" height="3" fill="#B8862D"/>`;
    });

    // 2. Horizontal gridlines (+ Y-axis labels bila single SVG PDF)
    for (let g = 0; g <= yMax; g += yStep) {
      const y = yAt(g).toFixed(1);
      const isZero = g === 0;
      svg += `<line x1="${xOff}" x2="${gridRight.toFixed(1)}" y1="${y}" y2="${y}" stroke="${isZero ? '#B8AFA0' : '#ECE8E0'}" stroke-width="${isZero ? '1.2' : '0.9'}"${isZero ? '' : ' stroke-dasharray="3 3"'}/>`;
      if (!usePinnedAxis) {
        svg += `<text x="${ml - 7}" y="${y}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="${isPdf ? 9.5 : 10.5}" fill="#6B7280">${isCum ? (g + '%') : fmtInt(g)}</text>`;
      }
    }

    // 3. Vertical Month & Year separators inside plot area
    months.forEach((m, mi) => {
      if (mi === 0) return;
      const x = wLeft[m.startIdx].toFixed(1);
      const isYearStart = m.year !== months[mi - 1].year;
      svg += `<line x1="${x}" x2="${x}" y1="${mt}" y2="${baseY}" stroke="${isYearStart ? '#A8997E' : '#E2DDD3'}" stroke-width="${isYearStart ? '1.4' : '0.85'}"${isYearStart ? '' : ' stroke-dasharray="2 2"'}/>`;
    });

    // Left vertical Y-axis spine (PDF) + right frame
    if (!usePinnedAxis) {
      svg += `<line x1="${ml}" x2="${ml}" y1="${mt}" y2="${yBottom}" stroke="#CFC8BA" stroke-width="1"/>`;
    }
    svg += `<line x1="${gridRight.toFixed(1)}" x2="${gridRight.toFixed(1)}" y1="${mt}" y2="${yBottom}" stroke="#E2DDD3" stroke-width="1"/>`;

    // 4. Data Bars OR Cumulative Area-Line
    if (isCum) {
      const clr = series[0].color || '#3B6694';
      const pts = weeks.map(w => ({ x: xCenter(w.index), y: yAt(w.pct), sw: wWidth[w.index], w }));
      const poly = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      if (pts.length > 1) {
        svg += `<polygon fill="url(#${uid}Area)" points="${pts[0].x.toFixed(1)},${baseY.toFixed(1)} ${poly} ${pts[pts.length - 1].x.toFixed(1)},${baseY.toFixed(1)}"/>`;
        svg += `<polyline fill="none" stroke="${clr}" stroke-width="${isPdf ? 2 : 2.3}" stroke-linejoin="round" stroke-linecap="round" points="${poly}"/>`;
      }
      const monthEndSet = new Set(months.map(m => m.endIdx));
      pts.forEach(p => {
        const w = p.w;
        const sw = p.sw;
        const dotR = sw >= 18 ? 3.2 : (sw >= 12 ? 2.5 : 1.9);
        const isMonthEnd = monthEndSet.has(w.index);
        const curTag = w.isCurrentWeek ? ' [Minggu Berjalan]' : '';
        const tip = `${w.fullLabel}${curTag}: Kumulatif ${w.pct.toFixed(1)}% (${fmtInt(w.total)}/${fmtInt(tl.target)} target)${w.added > 0 ? ` · +${fmtInt(w.added)} selesai di minggu ini` : ''}`;
        svg += `<g><title>${esc(tip)}</title>`;
        svg += `<rect x="${xLeft(w.index).toFixed(1)}" y="${mt}" width="${sw.toFixed(1)}" height="${ih + hWeek}" fill="transparent"/>`;
        svg += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${isMonthEnd || w.isHighlighted ? (dotR + 0.8).toFixed(1) : dotR.toFixed(1)}" fill="${w.isHighlighted ? '#B8862D' : clr}" stroke="#FFFFFF" stroke-width="1.2"/>`;
        if ((isMonthEnd && (sw >= 10 || w.index === N - 1)) || N <= 20 || w.isHighlighted) {
          const ly = Math.max(mt - 4, p.y - 8);
          svg += `<text x="${p.x.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="${isPdf ? 8.5 : 9.2}" font-weight="${w.isHighlighted ? '700' : '600'}" fill="${w.isHighlighted ? '#8A5F0F' : '#1D2939'}">${Math.round(w.pct)}%</text>`;
        }
        svg += '</g>';
      });
    } else {
      weeks.forEach(w => {
        const sw = wWidth[w.index];
        const barW = Math.max(4, Math.min(28, sw * 0.68));
        const cx = xCenter(w.index);
        const bx = cx - barW / 2;
        const parts = series.map((s, si) => `${s.label} ${fmtInt(w.vals[si])}`);
        const pctPart = tl.showPct && w.total > 0 ? ` (${w.pct.toFixed(1)}%)` : '';
        const hrsPart = tl.showHours && w.hours > 0 ? ` · ${fmtHrs(w.hours)} jam` : '';
        const mParent = months.find(m => m.monthKey === w.monthKey);
        const mInfo = mParent ? ` | Total ${mParent.shortLabel} ${mParent.year}: ${fmtInt(mParent.total)}` : '';
        const curTag = w.isCurrentWeek ? ' [Minggu Berjalan]' : '';
        const tip = `${w.fullLabel}${curTag}: Total ${fmtInt(w.total)} ${tl.unitLabel}${pctPart}${series.length > 1 ? ' · ' + parts.join(' · ') : ''}${hrsPart}${mInfo}`;

        svg += `<g><title>${esc(tip)}</title>`;
        svg += `<rect x="${xLeft(w.index).toFixed(1)}" y="${mt}" width="${sw.toFixed(1)}" height="${ih + hWeek}" fill="transparent"/>`;
        if (w.total <= 0) {
          svg += `<rect x="${bx.toFixed(1)}" y="${(baseY - 2).toFixed(1)}" width="${barW.toFixed(1)}" height="2" rx="1" fill="${w.isHighlighted ? '#B8862D' : '#E2DDD3'}"/>`;
        } else {
          let cursor = baseY;
          let drewPrev = false;
          for (let si = 0; si < series.length; si++) {
            const v = w.vals[si];
            if (!(v > 0)) continue;
            const rawH = (v / yMax) * ih;
            const segH = Math.max(2.5, rawH);
            cursor -= segH;
            const segFill = (series.length === 1 && w.isHighlighted) ? '#B8862D' : series[si].color;
            svg += `<rect x="${bx.toFixed(1)}" y="${cursor.toFixed(1)}" width="${barW.toFixed(1)}" height="${segH.toFixed(1)}" rx="1.8" fill="${segFill}"/>`;
            if (drewPrev) {
              svg += `<line x1="${bx.toFixed(1)}" x2="${(bx + barW).toFixed(1)}" y1="${(cursor + segH).toFixed(1)}" y2="${(cursor + segH).toFixed(1)}" stroke="#FFFFFF" stroke-width="0.9"/>`;
            }
            drewPrev = true;
          }
          if (sw >= 13 && w.total > 0) {
            const valTxt = fmtInt(w.total);
            const len = valTxt.length;
            let topFont;
            if (sw >= 22) topFont = len >= 5 ? 8.5 : 9.5;
            else if (sw >= 18) topFont = len >= 5 ? 7.6 : (len >= 4 ? 8.2 : 9.0);
            else if (sw >= 15) topFont = len >= 5 ? 6.8 : (len >= 4 ? 7.4 : 8.2);
            else topFont = len >= 5 ? 6.2 : (len >= 4 ? 6.8 : 7.5);
            const ly = Math.max(11, cursor - 4);
            svg += `<text x="${cx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="${topFont}" font-weight="${w.isHighlighted ? '700' : '600'}" fill="${w.isHighlighted ? '#8A5F0F' : '#1F2937'}">${valTxt}</text>`;
          }
        }
        svg += '</g>';
      });
    }

    // 5. THREE-TIER GROUPED X-AXIS BANDS: MINGGU -> BULAN -> TAHUN
    if (!usePinnedAxis) {
      svg += `<rect x="0" y="${yWeekTop}" width="${ml}" height="${hWeek}" fill="#F8F6F1"/>`;
      svg += `<rect x="0" y="${yMonthTop}" width="${ml}" height="${hMonth}" fill="#F4F0E8"/>`;
      svg += `<rect x="0" y="${yYearTop}" width="${ml}" height="${hYear}" fill="#EAE3D4"/>`;
      svg += `<text x="${ml - 7}" y="${(yWeekTop + hWeek / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="8.5" font-weight="700" fill="#57534E">MINGGU</text>`;
      svg += `<text x="${ml - 7}" y="${(yMonthTop + hMonth / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="8.5" font-weight="700" fill="#2B190B">BULAN</text>`;
      svg += `<text x="${ml - 7}" y="${(yYearTop + hYear / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="8.5" font-weight="700" fill="#2B190B">TAHUN</text>`;
    }

    // Tier 1: Minggu cells
    weeks.forEach(w => {
      const wx = wLeft[w.index];
      const sw = wWidth[w.index];
      const cx = xCenter(w.index);
      const wkFont = sw >= 18 ? 9.5 : (sw >= 15 ? 8.4 : 7.4);
      const lbl = sw < 12.5 ? String(w.weekNum) : w.shortLabel;
      if (w.isHighlighted) {
        svg += `<rect x="${wx.toFixed(1)}" y="${yWeekTop}" width="${sw.toFixed(1)}" height="${hWeek}" fill="#F8E7BF"/>`;
        svg += `<rect x="${(wx + 0.5).toFixed(1)}" y="${(yWeekTop + 0.5).toFixed(1)}" width="${Math.max(1, sw - 1).toFixed(1)}" height="${(hWeek - 1).toFixed(1)}" fill="none" stroke="#B8862D" stroke-width="1"/>`;
      }
      if (sw >= 9.2) {
        svg += `<text x="${cx.toFixed(1)}" y="${(yWeekTop + hWeek / 2 + 0.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="${wkFont}" font-weight="${w.isHighlighted ? '700' : '500'}" fill="${w.isHighlighted ? '#7A5208' : '#4B5563'}">${lbl}</text>`;
      } else if (w.weekNum === 1 || w.weekNum === 3) {
        svg += `<line x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${yWeekTop + 4}" y2="${yWeekTop + hWeek - 4}" stroke="${w.isHighlighted ? '#B8862D' : '#D5CEC0'}" stroke-width="0.8"/>`;
      }
    });

    // Tier 2: Bulan merged bands
    months.forEach((m, mi) => {
      const mx = wLeft[m.startIdx];
      const mw = (wLeft[m.endIdx] + wWidth[m.endIdx]) - mx;
      const mcx = mx + mw / 2;
      const hasHlWeek = m.weeks.some(w => w.isHighlighted);
      const bg = m.isHighlighted ? '#F8ECD0' : (hasHlWeek ? '#FBF5E6' : (mi % 2 === 1 ? '#F7F4EC' : '#FDFCFA'));
      const mTip = isCum
        ? `${m.fullLabel}: Akhir bulan ${m.pct.toFixed(1)}% (${fmtInt(m.total)}/${fmtInt(tl.target)} target · +${fmtInt(m.added)} di bulan ini)`
        : `${m.fullLabel}: Total ${fmtInt(m.total)} ${tl.unitLabel}${tl.showPct && m.total > 0 ? ` (${m.pct.toFixed(1)}%)` : ''}${tl.showHours && m.hours > 0 ? ` · ${fmtHrs(m.hours)} jam` : ''}`;
      svg += `<g><title>${esc(mTip)}</title>`;
      svg += `<rect x="${mx.toFixed(1)}" y="${yMonthTop}" width="${mw.toFixed(1)}" height="${hMonth}" fill="${bg}"/>`;
      if (mi > 0) {
        svg += `<line x1="${mx.toFixed(1)}" x2="${mx.toFixed(1)}" y1="${yWeekTop}" y2="${yYearTop}" stroke="#D5CEC0" stroke-width="1"/>`;
      }
      const mFont = mw >= 56 ? 10.5 : (mw >= 38 ? 9.5 : 8.2);
      const subTxt = isCum ? `${Math.round(m.pct)}%` : fmtInt(m.total);
      const mActive = m.isHighlighted || hasHlWeek;
      if (mw >= 34) {
        svg += `<text x="${mcx.toFixed(1)}" y="${(yMonthTop + 10.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="${mFont}" font-weight="700" fill="${mActive ? '#8A5F0F' : '#2B190B'}">${esc(m.shortLabel)}</text>`;
        svg += `<text x="${mcx.toFixed(1)}" y="${(yMonthTop + 21.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="${mw >= 48 ? 8.8 : 7.8}" font-weight="${m.total > 0 ? '600' : '400'}" fill="${mActive ? '#8A5F0F' : (m.total > 0 ? '#57534E' : '#9CA3AF')}">${esc(subTxt)}</text>`;
      } else {
        svg += `<text x="${mcx.toFixed(1)}" y="${(yMonthTop + hMonth / 2).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="8" font-weight="700" fill="#2B190B">${esc(m.shortLabel.slice(0, 3))}</text>`;
      }
      svg += '</g>';
    });

    // Tier 3: Tahun merged bands
    years.forEach((yr, yi) => {
      const yp = yrPos[yi];
      const yx = yp.xStart;
      const yw = yp.xWidth;
      const ycx = yx + yw / 2;
      const bg = yr.isHighlighted ? '#EFE2BE' : (yi % 2 === 1 ? '#E7E0D0' : '#F0EBE0');
      const curYrTag = yr.isCurrentYear ? ' [Tahun Berjalan]' : '';
      const yrTip = isCum
        ? `Tahun ${yr.label}${curYrTag} (${yr.monthCount} bulan, ${yr.weekCount} minggu): Capaian akhir ${yr.pct.toFixed(1)}% (${fmtInt(yr.total)}/${fmtInt(tl.target)}) · +${fmtInt(yr.added)} di tahun ini`
        : `Tahun ${yr.label}${curYrTag} (${yr.monthCount} bulan, ${yr.weekCount} minggu): Total ${fmtInt(yr.total)} ${tl.unitLabel}${tl.showPct && yr.total > 0 ? ` (${yr.pct.toFixed(1)}%)` : ''}${tl.showHours && yr.hours > 0 ? ` · ${fmtHrs(yr.hours)} jam` : ''}`;
      svg += `<g><title>${esc(yrTip)}</title>`;
      svg += `<rect x="${yx.toFixed(1)}" y="${yYearTop}" width="${yw.toFixed(1)}" height="${hYear}" fill="${bg}"/>`;
      if (yr.isHighlighted) {
        svg += `<rect x="${yx.toFixed(1)}" y="${yYearTop}" width="${yw.toFixed(1)}" height="2" fill="#B8862D"/>`;
      }
      if (yi > 0) {
        svg += `<line x1="${yx.toFixed(1)}" x2="${yx.toFixed(1)}" y1="${yWeekTop}" y2="${yBottom}" stroke="#A8997E" stroke-width="1.5"/>`;
      }
      let yrText = yr.label;
      if (yw >= 310) {
        yrText = isCum
          ? `TAHUN ${yr.label} · Capaian ${yr.pct.toFixed(1)}% (${yr.monthCount} Bln / ${yr.weekCount} Mgg)`
          : `TAHUN ${yr.label} · Total ${fmtInt(yr.total)} ${tl.unitLabel} (${yr.monthCount} Bln / ${yr.weekCount} Mgg)`;
      } else if (yw >= 165) {
        yrText = isCum ? `${yr.label} · ${yr.pct.toFixed(1)}% (${yr.monthCount} Bln)` : `${yr.label} · ${fmtInt(yr.total)} pst (${yr.monthCount} Bln)`;
      } else if (yw >= 85) {
        yrText = isCum ? `${yr.label} · ${yr.pct.toFixed(1)}%` : `${yr.label} · ${fmtInt(yr.total)}`;
      }
      svg += `<text x="${ycx.toFixed(1)}" y="${(yYearTop + hYear / 2 + 0.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="${yw >= 165 ? 10 : 9.2}" font-weight="700" fill="${yr.isHighlighted ? '#5E3D06' : '#2B190B'}">${esc(yrText)}</text>`;
      svg += '</g>';
    });

    // Horizontal tier borders
    svg += `<line x1="0" x2="${gridRight.toFixed(1)}" y1="${yWeekTop}" y2="${yWeekTop}" stroke="#B8AFA0" stroke-width="1.2"/>`;
    svg += `<line x1="0" x2="${gridRight.toFixed(1)}" y1="${yMonthTop}" y2="${yMonthTop}" stroke="#D5CEC0" stroke-width="1"/>`;
    svg += `<line x1="0" x2="${gridRight.toFixed(1)}" y1="${yYearTop}" y2="${yYearTop}" stroke="#B8AFA0" stroke-width="1.2"/>`;
    svg += `<line x1="0" x2="${gridRight.toFixed(1)}" y1="${yBottom}" y2="${yBottom}" stroke="#B8AFA0" stroke-width="1.2"/>`;
    if (!usePinnedAxis) {
      svg += `<line x1="0" x2="0" y1="${yWeekTop}" y2="${yBottom}" stroke="#CFC8BA" stroke-width="1"/>`;
    }
    svg += '</svg>';

    if (isPdf) return { innerHtml: svg, renderedCw: 0 };

    // Pinned left Y-axis + MINGGU/BULAN/TAHUN headers agar selalu terbaca saat scroll ke tahun berjalan/sebelumnya
    let axisSvg = `<svg viewBox="0 0 ${ml} ${H}" style="width:${ml}px;height:${H}px;display:block" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">`;
    axisSvg += `<rect x="0" y="0" width="${ml}" height="${baseY}" fill="#FFFFFF"/>`;
    for (let g = 0; g <= yMax; g += yStep) {
      const y = yAt(g).toFixed(1);
      axisSvg += `<text x="${ml - 7}" y="${y}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="10.5" fill="#6B7280">${isCum ? (g + '%') : fmtInt(g)}</text>`;
    }
    axisSvg += `<rect x="0" y="${yWeekTop}" width="${ml}" height="${hWeek}" fill="#F8F6F1"/>`;
    axisSvg += `<rect x="0" y="${yMonthTop}" width="${ml}" height="${hMonth}" fill="#F4F0E8"/>`;
    axisSvg += `<rect x="0" y="${yYearTop}" width="${ml}" height="${hYear}" fill="#EAE3D4"/>`;
    axisSvg += `<text x="${ml - 7}" y="${(yWeekTop + hWeek / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="8.5" font-weight="700" fill="#57534E">MINGGU</text>`;
    axisSvg += `<text x="${ml - 7}" y="${(yMonthTop + hMonth / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="8.5" font-weight="700" fill="#2B190B">BULAN</text>`;
    axisSvg += `<text x="${ml - 7}" y="${(yYearTop + hYear / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="8.5" font-weight="700" fill="#2B190B">TAHUN</text>`;
    axisSvg += `<line x1="0" x2="${ml}" y1="${yWeekTop}" y2="${yWeekTop}" stroke="#B8AFA0" stroke-width="1.2"/>`;
    axisSvg += `<line x1="0" x2="${ml}" y1="${yMonthTop}" y2="${yMonthTop}" stroke="#D5CEC0" stroke-width="1"/>`;
    axisSvg += `<line x1="0" x2="${ml}" y1="${yYearTop}" y2="${yYearTop}" stroke="#B8AFA0" stroke-width="1.2"/>`;
    axisSvg += `<line x1="0" x2="${ml}" y1="${yBottom}" y2="${yBottom}" stroke="#B8AFA0" stroke-width="1.2"/>`;
    axisSvg += `<line x1="0" x2="0" y1="${yWeekTop}" y2="${yBottom}" stroke="#CFC8BA" stroke-width="1"/>`;
    axisSvg += `<line x1="${ml - 0.5}" x2="${ml - 0.5}" y1="${mt}" y2="${yBottom}" stroke="#CFC8BA" stroke-width="1"/>`;
    axisSvg += '</svg>';

    // Navigasi cepat lompat antar tahun (pas 1 tahun penuh per layar) bila timeline multi-tahun & scrollable
    let navBarHtml = '';
    if (needsScroll && years.length > 1) {
      const yrBtns = yrPos.map(yp => {
        const isFocus = yp.year === focusYearPos.year;
        const btnCls = isFocus
          ? 'background:#EFE2BE;border-color:#B8862D;color:#5E3D06;font-weight:700'
          : 'background:#FAF8F4;border-color:#DDD6C8;color:#4B5563;font-weight:500';
        return `<button type="button" data-wt-year="${yp.year}" data-wt-jump-start="${yp.xStart.toFixed(1)}" data-wt-jump-end="${yp.xEnd.toFixed(1)}" data-wt-months="${yp.monthCount}" onclick="window.LndWeeklyTimeline && window.LndWeeklyTimeline.jumpToYear(this)" style="${btnCls};border:1px solid;border-radius:4px;padding:1.5px 7px;font-size:10.5px;cursor:pointer;line-height:1.4;white-space:nowrap">${esc(yp.label)}${yp.isCurrentYear ? ' • Berjalan' : ''}</button>`;
      }).join('');
      const stepStyle = 'background:#FAF8F4;border:1px solid #DDD6C8;color:#4B5563;border-radius:4px;padding:1.5px 6px;font-size:11px;font-weight:700;cursor:pointer;line-height:1.35';
      navBarHtml = `<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;margin-bottom:5px;font-size:11px;color:#6B7280">
        <span>Tampilan pas 1 tahun · Geser kiri untuk tahun sebelumnya · Fokus: <b style="color:#5E3D06">${esc(focusWeek.fullLabel)}</b></span>
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px">
          <button type="button" title="Tahun sebelumnya" onclick="window.LndWeeklyTimeline && window.LndWeeklyTimeline.stepYear(this,-1)" style="${stepStyle}">‹</button>
          ${yrBtns}
          <button type="button" title="Tahun berikutnya" onclick="window.LndWeeklyTimeline && window.LndWeeklyTimeline.stepYear(this,1)" style="${stepStyle}">›</button>
        </div>
      </div>`;
    }

    // Track scroll-snap halus per batas tahun bila layar cukup lebar memuat 1 tahun utuh
    const snapEnabled = needsScroll && years.length > 1 && pageW >= Math.ceil(60 * minSlotW);
    let snapTrackHtml = '';
    if (snapEnabled) {
      const segs = yrPos.map(yp => `<div style="flex:0 0 ${Math.round(yp.xWidth)}px;scroll-snap-align:start"></div>`).join('');
      snapTrackHtml = `<div aria-hidden="true" style="display:flex;width:${plotSvgW}px;height:1px;margin-bottom:-1px;opacity:0;pointer-events:none">${segs}</div>`;
    }
    const yearsMetaJson = esc(JSON.stringify(yrPos.map(yp => [yp.year, Math.round(yp.xStart), Math.round(yp.xEnd)])));
    const bodyStyle = `flex:1 1 auto;min-width:0;overflow-x:auto;overflow-y:hidden${snapEnabled ? ';scroll-snap-type:x proximity' : ''}`;

    const innerHtml = `${navBarHtml}
      <div class="wt-scroll-shell" style="display:flex;align-items:stretch;width:100%;max-width:100%">
        <div style="flex:0 0 ${ml}px;width:${ml}px;background:#FFFFFF;z-index:2;box-shadow:2px 0 4px rgba(43,25,11,.05)">${axisSvg}</div>
        <div class="wt-scroll-body" data-wt-scroll-box="1" data-wt-focus-year="${focusYearPos.year}" data-wt-focus-start="${focusStartX.toFixed(1)}" data-wt-focus-end="${focusEndX.toFixed(1)}" data-wt-focus-months="${focusYearPos.monthCount}" data-wt-focus-x="${focusWeekX.toFixed(1)}" data-wt-years="${yearsMetaJson}" style="${bodyStyle}">${snapTrackHtml}${svg}</div>
      </div>`;
    return { innerHtml, renderedCw: pageW };
  }

  function renderSvg(tl, opts) {
    const o = opts || {};
    if (!tl || !Array.isArray(tl.weeks) || !tl.weeks.length) {
      return `<p class="py-6 text-center text-xs text-[#6B7280]">${esc(o.emptyText || 'Belum ada data bertanggal untuk timeline mingguan.')}</p>`;
    }
    if (o.pdf) {
      return buildTimelineMarkup(tl, o, 0).innerHtml;
    }
    const ml = o.ml || 50;
    const initCw = o._exactCw || estimateViewportWidth(ml);
    const built = buildTimelineMarkup(tl, o, initCw);
    const wtId = 'wtm-' + (mountSeq++);
    pruneMountSpecs();
    MOUNT_SPECS.set(wtId, { tl, opts: Object.assign({}, o), renderedCw: built.renderedCw, ml, refitCount: 0 });
    scheduleSyncScroll();
    return `<div class="wt-scroll-wrap" data-wt-id="${wtId}" data-wt-cw="${built.renderedCw}" style="width:100%">${built.innerHtml}</div>`;
  }

  function setYearPillHighlight(wrap, activeYear) {
    if (!wrap || !wrap.querySelectorAll || !activeYear) return;
    const yStr = String(activeYear);
    wrap.querySelectorAll('[data-wt-year]').forEach(b => {
      const on = b.getAttribute('data-wt-year') === yStr;
      b.style.background = on ? '#EFE2BE' : '#FAF8F4';
      b.style.borderColor = on ? '#B8862D' : '#DDD6C8';
      b.style.color = on ? '#5E3D06' : '#4B5563';
      b.style.fontWeight = on ? '700' : '500';
    });
  }

  function wirePassiveScrollSync(box) {
    if (!box || !box.addEventListener || (box.dataset && box.dataset.wtScrollWired === '1')) return;
    if (box.dataset) box.dataset.wtScrollWired = '1';
    let rafId = 0;
    box.addEventListener('scroll', () => {
      if (rafId) return;
      const run = () => {
        rafId = 0;
        const raw = box.getAttribute && box.getAttribute('data-wt-years');
        if (!raw) return;
        let list;
        try { list = JSON.parse(raw); } catch (e) { return; }
        if (!Array.isArray(list) || list.length < 2) return;
        const cw = getBoxCw(box);
        const mid = (box.scrollLeft || 0) + cw / 2;
        let hit = list[list.length - 1][0];
        for (let i = 0; i < list.length; i++) {
          if (mid >= list[i][1] && mid <= list[i][2]) { hit = list[i][0]; break; }
        }
        if (box.dataset) box.dataset.wtActiveYear = String(hit);
        const wrap = box.closest && box.closest('.wt-scroll-wrap');
        if (wrap) setYearPillHighlight(wrap, hit);
      };
      if (typeof requestAnimationFrame === 'function') rafId = requestAnimationFrame(run);
      else run();
    }, { passive: true });
  }

  let scrollSyncTimer = null;
  let resizeRefitTimer = null;

  function computeYearScrollLeft(yStart, yEnd, yMonths, cw, sw, focusX) {
    const maxLeft = Math.max(0, sw - cw);
    if (maxLeft <= 1) return 0;
    const yearW = Math.max(0, yEnd - yStart);
    let target;
    if (yMonths >= 12 && yearW <= cw + 2) {
      // Pas tepat di tepi kiri Jan W1 hingga tepi kanan Des W5 (1 tahun penuh tanpa terpotong)
      target = yStart;
    } else if (yearW <= cw + 2) {
      target = (yEnd >= sw - 4) ? (sw - cw) : yStart;
    } else {
      const fx = Number.isFinite(focusX) ? focusX : yEnd;
      target = fx - cw * 0.72;
      if (fx + 40 > target + cw) target = fx + 40 - cw;
      if (target < yStart) target = yStart;
      if (target > yEnd - cw) target = Math.max(yStart, yEnd - cw);
    }
    return Math.max(0, Math.min(maxLeft, Math.round(target)));
  }

  function applyScrollBoxFocus(box, force) {
    if (!box) return;
    wirePassiveScrollSync(box);
    if (!force && box.dataset && box.dataset.wtScrolled === '1') return;
    const cw = getBoxCw(box);
    const sw = box.scrollWidth || 0;
    if (cw <= 0) return;
    if (sw <= cw + 1) {
      box.scrollLeft = 0;
      if (box.dataset) box.dataset.wtScrolled = '1';
      return;
    }
    const fStart = parseFloat((box.dataset && box.dataset.wtFocusStart) || '0');
    const fEnd = parseFloat((box.dataset && box.dataset.wtFocusEnd) || String(sw));
    const fMonths = parseInt((box.dataset && box.dataset.wtFocusMonths) || '12', 10);
    const fX = parseFloat((box.dataset && box.dataset.wtFocusX) || String(fEnd));
    const fYear = (box.dataset && box.dataset.wtFocusYear) || '';
    box.scrollLeft = computeYearScrollLeft(fStart, fEnd, fMonths, cw, sw, fX);
    if (box.dataset) {
      box.dataset.wtScrolled = '1';
      if (fYear) box.dataset.wtActiveYear = fYear;
    }
    const wrap = box.closest && box.closest('.wt-scroll-wrap');
    if (wrap && fYear) setYearPillHighlight(wrap, fYear);
  }

  function syncScroll(root, force) {
    if (typeof document === 'undefined' && (!root || !root.querySelectorAll)) return;
    const scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll('[data-wt-scroll-box="1"]').forEach(box => {
      const actualCw = getBoxCw(box);
      if (actualCw <= 0) return;

      const wrap = box.closest && box.closest('.wt-scroll-wrap');
      const wtId = wrap && wrap.getAttribute && wrap.getAttribute('data-wt-id');
      const spec = wtId ? MOUNT_SPECS.get(wtId) : null;

      if (spec && Math.abs(actualCw - spec.renderedCw) >= 2 && (force || spec.refitCount < 4)) {
        const wasScrolled = Boolean(box.dataset && box.dataset.wtScrolled === '1');
        const prevYear = (box.dataset && box.dataset.wtActiveYear) || '';
        spec.renderedCw = actualCw;
        spec.refitCount = (spec.refitCount || 0) + 1;
        const rebuilt = buildTimelineMarkup(spec.tl, spec.opts, actualCw);
        isRefitting = true;
        try {
          if (wrap.setAttribute) wrap.setAttribute('data-wt-cw', String(actualCw));
          wrap.innerHTML = rebuilt.innerHtml;
        } finally {
          isRefitting = false;
        }
        const newBox = wrap.querySelector && wrap.querySelector('[data-wt-scroll-box="1"]');
        if (!newBox) return;
        if (wasScrolled && prevYear) {
          const btn = wrap.querySelector && wrap.querySelector(`[data-wt-year="${prevYear}"]`);
          if (btn) {
            const yStart = parseFloat(btn.getAttribute('data-wt-jump-start') || '0');
            const yEnd = parseFloat(btn.getAttribute('data-wt-jump-end') || '0');
            const yMonths = parseInt(btn.getAttribute('data-wt-months') || '12', 10);
            const swNew = newBox.scrollWidth || actualCw;
            newBox.scrollLeft = computeYearScrollLeft(yStart, yEnd, yMonths, actualCw, swNew, yEnd);
            if (newBox.dataset) {
              newBox.dataset.wtScrolled = '1';
              newBox.dataset.wtActiveYear = prevYear;
            }
            setYearPillHighlight(wrap, prevYear);
            wirePassiveScrollSync(newBox);
            return;
          }
        }
        applyScrollBoxFocus(newBox, true);
        return;
      }

      applyScrollBoxFocus(box, force);
    });
  }

  function scheduleSyncScroll() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (isRefitting || scrollSyncTimer) return;
    const run = () => {
      scrollSyncTimer = null;
      syncScroll(document, false);
    };
    if (typeof requestAnimationFrame === 'function') {
      scrollSyncTimer = requestAnimationFrame(() => requestAnimationFrame(run));
    } else {
      scrollSyncTimer = setTimeout(run, 30);
    }
  }

  function jumpToYear(btn) {
    if (!btn || !btn.closest) return;
    const wrap = btn.closest('.wt-scroll-wrap');
    const box = wrap && wrap.querySelector('[data-wt-scroll-box="1"]');
    if (!box) return;
    const yStart = parseFloat(btn.getAttribute('data-wt-jump-start') || '0');
    const yEnd = parseFloat(btn.getAttribute('data-wt-jump-end') || '0');
    const yMonths = parseInt(btn.getAttribute('data-wt-months') || '12', 10);
    const yrVal = btn.getAttribute('data-wt-year') || '';
    const cw = getBoxCw(box);
    const sw = box.scrollWidth || 0;
    const left = computeYearScrollLeft(yStart, yEnd, yMonths, cw, sw, yEnd);
    if (typeof box.scrollTo === 'function') {
      box.scrollTo({ left, behavior: (typeof motionBehavior === 'function' ? motionBehavior() : 'smooth') });
    } else {
      box.scrollLeft = left;
    }
    if (box.dataset) {
      box.dataset.wtScrolled = '1';
      if (yrVal) box.dataset.wtActiveYear = yrVal;
    }
    if (yrVal) setYearPillHighlight(wrap, yrVal);
  }

  function stepYear(btn, dir) {
    if (!btn || !btn.closest) return;
    const wrap = btn.closest('.wt-scroll-wrap');
    const box = wrap && wrap.querySelector('[data-wt-scroll-box="1"]');
    if (!wrap || !box) return;
    const btns = Array.from(wrap.querySelectorAll('[data-wt-year]'));
    if (!btns.length) return;
    const curYr = (box.dataset && box.dataset.wtActiveYear) || (box.dataset && box.dataset.wtFocusYear) || '';
    let idx = btns.findIndex(b => b.getAttribute('data-wt-year') === curYr);
    if (idx < 0) idx = btns.length - 1;
    const nextIdx = Math.max(0, Math.min(btns.length - 1, idx + (Number(dir) || 0)));
    jumpToYear(btns[nextIdx]);
  }

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    window.addEventListener('dash:tabchange', () => scheduleSyncScroll());
    window.addEventListener('resize', () => {
      clearTimeout(resizeRefitTimer);
      resizeRefitTimer = setTimeout(() => {
        MOUNT_SPECS.forEach(s => { s.refitCount = 0; });
        syncScroll(document, false);
      }, 110);
    }, { passive: true });
    const wireScrollObserver = () => {
      const main = document.querySelector('main');
      if (!main || typeof MutationObserver !== 'function') return;
      const obs = new MutationObserver(() => {
        if (!isRefitting) scheduleSyncScroll();
      });
      obs.observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireScrollObserver);
    else wireScrollObserver();
  }

  function summaryText(tl, opts) {
    const o = opts || {};
    if (!tl || !tl.weeks || !tl.weeks.length) return o.emptyText || 'Belum ada data bertanggal.';
    const spanPart = `${fmtInt(tl.weeks.length)} minggu · ${fmtInt(tl.months.length)} bulan · ${fmtInt(tl.years.length)} tahun (${tl.rangeLabel})`;
    if (tl.kind === 'cumulative') {
      return `${spanPart} · Capaian akhir ${tl.totals.pct.toFixed(1)}% (${fmtInt(tl.totals.total)}/${fmtInt(tl.target)} target).`;
    }
    const parts = [spanPart, `Total ${fmtInt(tl.totals.total)} ${tl.unitLabel}`];
    if (tl.series.length >= 2) {
      tl.series.forEach((s, i) => {
        if (i === 0 && tl.showPct && tl.totals.total > 0) {
          parts.push(`${s.label} ${fmtInt(tl.totals.vals[i])} (${tl.totals.pct.toFixed(1)}%)`);
        } else if (tl.totals.vals[i] > 0 || i < 2) {
          parts.push(`${s.label} ${fmtInt(tl.totals.vals[i])}`);
        }
      });
    }
    if (tl.showHours && tl.totals.hours > 0) parts.push(`${fmtHrs(tl.totals.hours)} jam`);
    return parts.join(' · ') + '.';
  }

  // Tabel matriks ringkas (Tahun | Bulan | W1 | W2 | W3 | W4 | W5 | Total | Detail) untuk PDF
  function renderRecapMatrixHtml(tl, opts) {
    const o = opts || {};
    if (!tl || !tl.months || !tl.months.length) {
      return '<div class="mute" style="text-align:center;padding:8px">Belum ada data mingguan bertanggal.</div>';
    }
    const isCum = tl.kind === 'cumulative';
    const hasTwo = !isCum && tl.series.length >= 2;
    const showExtraCol = isCum || hasTwo || Boolean(tl.showHours);
    const s0 = tl.series[0], s1 = tl.series[1];
    const fmtCell = w => {
      if (!w) return '<span class="mute">—</span>';
      if (isCum) return `${w.pct.toFixed(1)}%`;
      if (w.total <= 0) return '<span class="mute">0</span>';
      return fmtInt(w.total);
    };
    const monthList = Array.isArray(o.months) ? o.months : tl.months;
    const showFooter = o.showFooter !== false;
    const rowsHtml = monthList.map((m, idx) => {
      const showYear = idx === 0 || m.year !== monthList[idx - 1].year;
      const byW = {};
      m.weeks.forEach(w => { byW[w.weekNum] = w; });
      const detailCol = isCum
        ? `<b>${m.pct.toFixed(1)}%</b> <span class="mute">(+${fmtInt(m.added)})</span>`
        : (hasTwo
          ? `<span class="done">${fmtInt(m.vals[0])}</span> / <span class="undone">${fmtInt(m.vals[1])}</span>${m.total > 0 && tl.showPct ? ` <span class="mute">(${m.pct.toFixed(0)}%)</span>` : ''}`
          : `${fmtHrs(m.hours)}j`);
      return `<tr${m.isHighlighted ? ' style="background:#FBF6EA"' : ''}>
        <td style="font-weight:700;color:#2B190B">${showYear ? esc(m.year) : ''}</td>
        <td style="font-weight:600">${esc(MON_NAMES[m.month - 1])}</td>
        <td class="num">${fmtCell(byW[1])}</td>
        <td class="num">${fmtCell(byW[2])}</td>
        <td class="num">${fmtCell(byW[3])}</td>
        <td class="num">${fmtCell(byW[4])}</td>
        <td class="num">${fmtCell(byW[5])}</td>
        <td class="num" style="font-weight:700">${isCum ? (m.pct.toFixed(1) + '%') : fmtInt(m.total)}</td>
        ${showExtraCol ? `<td class="num">${detailCol}</td>` : ''}
      </tr>`;
    }).join('');

    const footDetail = isCum
      ? `${tl.totals.pct.toFixed(1)}% (${fmtInt(tl.totals.total)}/${fmtInt(tl.target)})`
      : (hasTwo
        ? `${fmtInt(tl.totals.vals[0])} / ${fmtInt(tl.totals.vals[1])}${tl.totals.total > 0 && tl.showPct ? ` (${tl.totals.pct.toFixed(1)}%)` : ''}`
        : `${fmtHrs(tl.totals.hours)}j`);

    const lastColTitle = isCum ? 'Capaian (+Bln)' : (hasTwo ? `${s0.label} / ${s1.label}` : 'Jam');
    const tblCls = o.tableClass || 'pdf-tbl';
    const footHtml = showFooter ? `<tfoot><tr class="tot-row">
        <td colspan="7">Total Lengkap (${fmtInt(tl.years.length)} Tahun · ${fmtInt(tl.months.length)} Bulan · ${fmtInt(tl.weeks.length)} Minggu)</td>
        <td class="num">${isCum ? (tl.totals.pct.toFixed(1) + '%') : fmtInt(tl.totals.total)}</td>
        ${showExtraCol ? `<td class="num">${footDetail}</td>` : ''}
      </tr></tfoot>` : '';
    return `<table class="${esc(tblCls)}">
      <thead><tr>
        <th style="width:48px">Tahun</th>
        <th>Bulan</th>
        <th class="num">W1 (1–7)</th>
        <th class="num">W2 (8–14)</th>
        <th class="num">W3 (15–21)</th>
        <th class="num">W4 (22–28)</th>
        <th class="num">W5 (29–Akhir)</th>
        <th class="num">Total Bln</th>
        ${showExtraCol ? `<th class="num">${esc(lastColTitle)}</th>` : ''}
      </tr></thead>
      <tbody>${rowsHtml}</tbody>
      ${footHtml}
    </table>`;
  }

  function toExcelData(tl, opts) {
    const o = opts || {};
    const round1 = n => Math.round(Number(n || 0) * 10) / 10;
    const series = (tl && tl.series) || [];
    const showHours = Boolean(tl && tl.showHours);
    const showPct = Boolean(tl && tl.showPct);
    const totalHdr = o.totalLabel || (series.length === 1 && series[0].label ? series[0].label : 'Total');
    const headers = ['Tahun', 'Bulan', 'Minggu', 'Rentang Tanggal', totalHdr];
    if (series.length > 1) series.forEach(s => headers.push(s.label));
    if (showPct) headers.push(tl.pctLabel || '%');
    if (showHours) headers.push(o.hoursLabel || 'Jam');

    const rows = (tl && tl.weeks || []).map(w => {
      const r = [w.year, MON_NAMES[w.month - 1], `Minggu ${w.weekNum} (${w.shortLabel})`, w.dateRangeLabel, w.total];
      if (series.length > 1) series.forEach((_, si) => r.push(w.vals[si]));
      if (showPct) r.push(w.total > 0 ? round1(w.pct) : 0);
      if (showHours) r.push(round1(w.hours));
      return r;
    });

    const totalRow = [
      'TOTAL',
      `${(tl && tl.months ? tl.months.length : 0)} Bulan`,
      `${(tl && tl.weeks ? tl.weeks.length : 0)} Minggu`,
      (tl && tl.rangeLabel) || '-',
      tl ? tl.totals.total : 0
    ];
    if (series.length > 1) series.forEach((_, si) => totalRow.push(tl ? tl.totals.vals[si] : 0));
    if (showPct) totalRow.push(tl && tl.totals.total > 0 ? round1(tl.totals.pct) : 0);
    if (showHours) totalRow.push(tl ? round1(tl.totals.hours) : 0);

    const monthHeaders = ['Tahun', 'Bulan', 'W1 (1–7)', 'W2 (8–14)', 'W3 (15–21)', 'W4 (22–28)', 'W5 (29–Akhir)', 'Total Bulan'];
    if (series.length > 1) series.forEach(s => monthHeaders.push(s.label));
    if (showPct) monthHeaders.push(tl.pctLabel || '%');
    if (showHours) monthHeaders.push(o.hoursLabel || 'Jam');

    const monthRows = (tl && tl.months || []).map(m => {
      const byW = {};
      m.weeks.forEach(w => { byW[w.weekNum] = w.total; });
      const r = [m.year, MON_NAMES[m.month - 1], byW[1] || 0, byW[2] || 0, byW[3] || 0, byW[4] || 0, byW[5] != null ? byW[5] : '', m.total];
      if (series.length > 1) series.forEach((_, si) => r.push(m.vals[si]));
      if (showPct) r.push(m.total > 0 ? round1(m.pct) : 0);
      if (showHours) r.push(round1(m.hours));
      return r;
    });

    return { headers, rows, totalRow, monthHeaders, monthRows };
  }

  window.LndWeeklyTimeline = {
    MON_NAMES,
    MON_SHORT,
    buildCountTimeline,
    buildCumulativeTimeline,
    renderSvg,
    summaryText,
    renderRecapMatrixHtml,
    toExcelData,
    syncScroll,
    jumpToYear,
    stepYear
  };
})();

(function initDashboardInteractivity() {
  const setup = () => {
    // 1. Tooltip mengambang instan untuk seluruh elemen SVG dengan <title>
    const tip = document.getElementById('chart-float-tip');
    const main = document.querySelector('main');
    if (tip && main) {
      let activeHost = null;
      const moveTip = e => {
        const pad = 12;
        const tw = tip.offsetWidth || 180;
        const th = tip.offsetHeight || 36;
        let x = e.clientX + pad;
        let y = e.clientY - th - pad;
        if (x + tw > window.innerWidth - 8) x = Math.max(8, e.clientX - tw - pad);
        if (y < 8) y = e.clientY + pad + 6;
        tip.style.left = x + 'px';
        tip.style.top = y + 'px';
      };
      const findTipHost = el => {
        let cur = el;
        while (cur && cur !== main) {
          if (cur.namespaceURI === 'http://www.w3.org/2000/svg') {
            if (cur.dataset && cur.dataset.tip) return cur;
            const t = cur.querySelector(':scope > title');
            if (t && t.textContent.trim()) {
              cur.setAttribute('data-tip', t.textContent.trim());
              t.remove();
              return cur;
            }
          }
          cur = cur.parentNode;
        }
        return null;
      };
      main.addEventListener('mouseover', e => {
        const host = findTipHost(e.target);
        if (!host) return;
        activeHost = host;
        tip.textContent = host.getAttribute('data-tip') || '';
        tip.classList.add('is-visible');
        tip.setAttribute('aria-hidden', 'false');
        moveTip(e);
      });
      main.addEventListener('mousemove', e => {
        if (activeHost) moveTip(e);
      });
      main.addEventListener('mouseout', e => {
        if (!activeHost) return;
        if (!e.relatedTarget || !activeHost.contains(e.relatedTarget)) {
          activeHost = null;
          tip.classList.remove('is-visible');
          tip.setAttribute('aria-hidden', 'true');
        }
      });
    }

    // 2. Aksesibilitas keyboard: Enter/Space pada [role="button"], panah tab, dan "/" fokus cari
    document.addEventListener('keydown', e => {
      const target = e.target;
      const isField = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      if ((e.key === 'Enter' || e.key === ' ') && target && target.getAttribute && target.getAttribute('role') === 'button' && target.tagName !== 'BUTTON') {
        e.preventDefault();
        target.click();
        return;
      }
      if (!isField && e.key === '/') {
        const visiblePanel = document.querySelector('main section[role="tabpanel"]:not(.hidden)');
        const search = visiblePanel && visiblePanel.querySelector('input[type="search"], input[type="text"]');
        if (search) {
          e.preventDefault();
          search.focus();
          search.select();
        }
      }
    });

    const tabBar = document.getElementById('dashboard-tab-bar');
    if (tabBar) {
      tabBar.addEventListener('keydown', e => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const tabs = Array.from(tabBar.querySelectorAll('[role="tab"]'));
        const idx = tabs.indexOf(document.activeElement);
        if (idx === -1) return;
        e.preventDefault();
        const next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        next.focus();
        next.click();
      });
    }

    // 3. Tombol Kembali ke Atas (passive scroll)
    const topBtn = document.getElementById('scroll-top-btn');
    if (topBtn) {
      let ticking = false;
      const syncScrollBtn = () => {
        topBtn.classList.toggle('is-visible', window.scrollY > 360);
        ticking = false;
      };
      window.addEventListener('scroll', () => {
        if (!ticking) { ticking = true; requestAnimationFrame(syncScrollBtn); }
      }, { passive: true });
      syncScrollBtn();
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();

// =========================================================================
// TIMELINE HARIAN KHUSUS: JUMLAH PESERTA & SESI TRAINING PER HARI
// Menampilkan rincian per hari (Peserta + Jumlah Sesi), fokus otomatis ke
// BULAN BERJALAN terlebih dahulu, bisa pilih bulan maupun scroll horizontal,
// klik batang hari untuk melihat rincian topik & trainer hari tersebut.
// =========================================================================
(function () {
  'use strict';

  const MON_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const DAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const DAY_FULL = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const FONT_FAM = 'IBM Plex Sans, system-ui, sans-serif';

  const pad2 = n => (n < 10 ? '0' : '') + n;
  const isoOf = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const fmtInt = n => Math.round(Number(n || 0)).toLocaleString('id-ID');
  const fmtHrs = n => Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 });
  const esc = v => (typeof escHtml === 'function'
    ? escHtml(v)
    : String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

  function safeDate(raw) {
    if (!raw) return null;
    if (raw instanceof Date) {
      if (isNaN(raw)) return null;
      const y = raw.getFullYear();
      return (y >= 2015 && y <= 2040) ? new Date(y, raw.getMonth(), raw.getDate()) : null;
    }
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      const d = new Date(raw);
      if (isNaN(d)) return null;
      const y = d.getFullYear();
      return (y >= 2015 && y <= 2040) ? new Date(y, d.getMonth(), d.getDate()) : null;
    }
    if (typeof parseDateSafe === 'function') {
      const d = parseDateSafe(raw);
      if (d && !isNaN(d)) {
        const y = d.getFullYear();
        if (y >= 2015 && y <= 2040) return new Date(y, d.getMonth(), d.getDate());
      }
    }
    const m = String(raw).trim().match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (m) {
      const y = +m[1];
      if (y >= 2015 && y <= 2040) return new Date(y, +m[2] - 1, +m[3]);
    }
    return null;
  }

  const INSTANCES = {};
  const MODE_PREFS = {}; // per hostId: 'active' (hari ada sesi) | 'all' (kalender 1-31)
  const SELECTED_MONTH = {}; // per hostId: user-jumped YYYY-MM (cleared if focusMonth changes)
  let seqId = 1;

  function build(opts) {
    const o = opts || {};
    const items = Array.isArray(o.items) ? o.items : [];
    const getDate = o.getDate || (it => it && it.date);
    const getCount = o.getCount || (it => (it && it.count != null ? Number(it.count) : 1));
    const getDone = o.getDone || (it => (it && it.done != null ? Number(it.done) : getCount(it)));
    const getUndone = o.getUndone || (it => (it && it.undone != null ? Number(it.undone) : Math.max(0, getCount(it) - getDone(it))));
    const getHours = o.getHours || (it => (it && it.hours != null ? Number(it.hours) : 0));
    const getTopic = o.getTopic || (it => (it && (it.topic || it.label || it.training || it.unit)) || 'Pelatihan');
    const getTrainer = o.getTrainer || (it => (it && it.trainer) || '');
    const getSource = o.getSource || (it => (it && it.source) || '');
    const getSessionKey = o.getSessionKey || (it => `${String(getTopic(it) || '').trim().toLowerCase()}|${String(getSource(it) || '').trim().toLowerCase()}`);

    const yf = (o.yearFilter && /^\d{4}$/.test(String(o.yearFilter))) ? parseInt(String(o.yearFilter), 10) : null;
    const now = new Date();
    const todayIso = isoOf(now);
    const curMonthKey = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;

    const dayMap = new Map();
    const monthSet = new Set();

    items.forEach(it => {
      const dt = safeDate(getDate(it));
      if (!dt) return;
      if (yf && dt.getFullYear() !== yf) return;
      const iso = isoOf(dt);
      const mKey = iso.slice(0, 7);
      const cnt = Number(getCount(it) || 0);
      if (cnt <= 0) return;
      const dn = Math.max(0, Number(getDone(it) || 0));
      const ud = Math.max(0, Number(getUndone(it) || 0));
      const hrs = Math.max(0, Number(getHours(it) || 0));
      const topic = String(getTopic(it) || 'Pelatihan').trim() || 'Pelatihan';
      const trainer = String(getTrainer(it) || '').trim();
      const source = String(getSource(it) || '').trim();
      const sKey = String(getSessionKey(it) || `${topic.toLowerCase()}|${source.toLowerCase()}`);

      monthSet.add(mKey);
      let dayObj = dayMap.get(iso);
      if (!dayObj) {
        dayObj = {
          iso,
          monthKey: mKey,
          year: dt.getFullYear(),
          month: dt.getMonth() + 1,
          day: dt.getDate(),
          dow: dt.getDay(),
          dayShort: DAY_SHORT[dt.getDay()],
          fullDateLabel: `${DAY_FULL[dt.getDay()]}, ${dt.getDate()} ${MON_NAMES[dt.getMonth()]} ${dt.getFullYear()}`,
          isToday: iso === todayIso,
          total: 0,
          done: 0,
          undone: 0,
          hours: 0,
          sessionMap: new Map()
        };
        dayMap.set(iso, dayObj);
      }
      dayObj.total += cnt;
      dayObj.done += dn;
      dayObj.undone += ud;
      dayObj.hours += hrs;

      let sObj = dayObj.sessionMap.get(sKey);
      if (!sObj) {
        sObj = { key: sKey, topic, trainers: new Set(), source, total: 0, done: 0, undone: 0, hours: 0 };
        dayObj.sessionMap.set(sKey, sObj);
      }
      if (trainer) sObj.trainers.add(trainer);
      sObj.total += cnt;
      sObj.done += dn;
      sObj.undone += ud;
      sObj.hours += hrs;
    });

    // Pastikan Bulan Berjalan ikut tersedia bila cocok dengan filter tahun
    if (!yf || yf === now.getFullYear()) {
      if (dayMap.size > 0) monthSet.add(curMonthKey);
    }
    const focusParam = (o.focusMonth && /^\d{4}-\d{2}$/.test(String(o.focusMonth))) ? String(o.focusMonth) : '';
    if (focusParam && (!yf || Number(focusParam.slice(0, 4)) === yf)) {
      if (dayMap.size > 0) monthSet.add(focusParam);
    }

    const sortedMonthKeys = Array.from(monthSet).sort();
    const months = sortedMonthKeys.map(mKey => {
      const [y, m] = mKey.split('-').map(Number);
      const lastDay = new Date(y, m, 0).getDate();
      const activeDays = [];
      const allDays = [];
      let total = 0, done = 0, undone = 0, sessions = 0, hours = 0;

      for (let d = 1; d <= lastDay; d++) {
        const iso = `${y}-${pad2(m)}-${pad2(d)}`;
        const existing = dayMap.get(iso);
        if (existing) {
          const sessionList = Array.from(existing.sessionMap.values())
            .map(s => ({
              topic: s.topic,
              trainer: Array.from(s.trainers).join(', '),
              source: s.source,
              total: s.total,
              done: s.done,
              undone: s.undone,
              hours: s.hours
            }))
            .sort((a, b) => b.total - a.total || a.topic.localeCompare(b.topic, 'id'));
          const finalized = {
            iso: existing.iso,
            monthKey: mKey,
            year: y,
            month: m,
            day: d,
            dow: existing.dow,
            dayShort: existing.dayShort,
            fullDateLabel: existing.fullDateLabel,
            isToday: existing.isToday,
            total: existing.total,
            done: existing.done,
            undone: existing.undone,
            hours: existing.hours,
            sessions: sessionList.length,
            sessionList
          };
          activeDays.push(finalized);
          allDays.push(finalized);
          total += finalized.total;
          done += finalized.done;
          undone += finalized.undone;
          sessions += finalized.sessions;
          hours += finalized.hours;
        } else {
          const dt = new Date(y, m - 1, d);
          allDays.push({
            iso,
            monthKey: mKey,
            year: y,
            month: m,
            day: d,
            dow: dt.getDay(),
            dayShort: DAY_SHORT[dt.getDay()],
            fullDateLabel: `${DAY_FULL[dt.getDay()]}, ${d} ${MON_NAMES[m - 1]} ${y}`,
            isToday: iso === todayIso,
            total: 0,
            done: 0,
            undone: 0,
            hours: 0,
            sessions: 0,
            sessionList: []
          });
        }
      }

      return {
        monthKey: mKey,
        year: y,
        month: m,
        shortLabel: `${MON_SHORT[m - 1]} ${String(y).slice(-2)}`,
        fullLabel: `${MON_NAMES[m - 1]} ${y}`,
        isCurrentMonth: mKey === curMonthKey,
        activeDays,
        allDays,
        activeDayCount: activeDays.length,
        total,
        done,
        undone,
        sessions,
        hours
      };
    });

    // Prioritas fokus awal:
    // 1. Jika bulan spesifik dipilih (mode Monthly) -> tampilkan bulan itu
    // 2. Jika tidak -> PASTIKAN BULAN BERJALAN DULU (curMonthKey) jika ada dalam daftar bulan!
    // 3. Fallback -> bulan terakhir yang memiliki data
    let defaultMonthKey = '';
    if (focusParam && months.some(m => m.monthKey === focusParam)) {
      defaultMonthKey = focusParam;
    } else if (months.some(m => m.monthKey === curMonthKey)) {
      defaultMonthKey = curMonthKey;
    } else if (months.length) {
      const withData = months.filter(m => m.activeDayCount > 0);
      defaultMonthKey = (withData.length ? withData[withData.length - 1] : months[months.length - 1]).monthKey;
    }

    const totalParticipants = months.reduce((s, m) => s + m.total, 0);
    const totalSessions = months.reduce((s, m) => s + m.sessions, 0);
    const totalActiveDays = months.reduce((s, m) => s + m.activeDayCount, 0);

    return {
      months,
      dayByIso: new Map(months.flatMap(m => m.activeDays.map(d => [d.iso, d]))),
      curMonthKey,
      defaultMonthKey,
      totalParticipants,
      totalSessions,
      totalActiveDays,
      unitLabel: o.unitLabel || 'peserta',
      barColor: o.barColor || '#1D3B2F',
      splitDoneUndone: false,
      highlightWeekStart: o.highlightWeekStart || '',
      highlightWeekEnd: o.highlightWeekEnd || ''
    };
  }

  function niceAxis(maxVal) {
    const raw = Math.max(1, maxVal);
    const rough = raw / 3;
    const pow = Math.pow(10, Math.floor(Math.log10(rough)));
    const mult = rough / pow;
    const step = (mult <= 1 ? 1 : mult <= 2 ? 2 : mult <= 5 ? 5 : 10) * pow;
    const yMax = Math.max(step * 3, Math.ceil((raw * 1.12) / step) * step);
    return { yMax, step };
  }

  function renderInto(hostId, tl, opts) {
    const host = typeof hostId === 'string' ? document.getElementById(hostId) : hostId;
    if (!host) return;
    const id = host.id || ('lnd_daily_' + (seqId++));
    const o = opts || {};

    if (!tl || !tl.months || !tl.months.length || tl.totalActiveDays === 0) {
      host.innerHTML = `<p class="py-6 text-center font-body-sm text-xs text-[#6B7280]">${esc(o.emptyText || 'Belum ada data harian bertanggal untuk ditampilkan.')}</p>`;
      return;
    }

    // Preserve user mode toggle; reset selected month when defaultMonthKey changes (e.g., user changed period filter)
    const prevInst = INSTANCES[id];
    const mode = MODE_PREFS[id] || 'active'; // 'active' (hari ada sesi) | 'all' (1-31)
    let focusKey = tl.defaultMonthKey;
    if (prevInst && prevInst.defaultMonthKey === tl.defaultMonthKey && SELECTED_MONTH[id] && tl.months.some(m => m.monthKey === SELECTED_MONTH[id])) {
      focusKey = SELECTED_MONTH[id];
    } else {
      SELECTED_MONTH[id] = focusKey;
    }

    INSTANCES[id] = { id, hostId: id, tl, opts: o, defaultMonthKey: tl.defaultMonthKey };

    // Build flat day columns across all months (in 'active' mode, keep 1 placeholder slot for an empty current month so user still sees Bulan Berjalan!)
    const cols = [];
    const monthBounds = [];
    tl.months.forEach(m => {
      const list = mode === 'all' ? m.allDays : (m.activeDays.length ? m.activeDays : (m.monthKey === focusKey || m.isCurrentMonth ? [{
        iso: `${m.monthKey}-00`, monthKey: m.monthKey, year: m.year, month: m.month, day: 0, dayShort: '—',
        fullDateLabel: `${m.fullLabel} (Belum ada sesi)`, isToday: false, isEmptyMonth: true,
        total: 0, done: 0, undone: 0, hours: 0, sessions: 0, sessionList: []
      }] : []));
      if (!list.length) return;
      const startIdx = cols.length;
      list.forEach(d => cols.push(d));
      const endIdx = cols.length - 1;
      monthBounds.push({ m, startIdx, endIdx, count: endIdx - startIdx + 1 });
    });

    if (!cols.length) {
      host.innerHTML = `<p class="py-6 text-center font-body-sm text-xs text-[#6B7280]">${esc(o.emptyText || 'Belum ada data harian.')}</p>`;
      return;
    }

    const focusBound = monthBounds.find(b => b.m.monthKey === focusKey) || monthBounds[monthBounds.length - 1];
    const hostW = Math.max(640, (host.clientWidth || 980) - 54);
    const minSlot = mode === 'all' ? 32 : 44;
    // Scale focused month comfortably to fit cleanly without squishing; scroll smoothly to earlier months
    const focusCols = Math.max(1, focusBound.count);
    const idealSlot = Math.min(62, Math.max(minSlot, Math.floor(hostW / Math.max(focusCols, mode === 'all' ? 28 : 14))));
    const slotW = idealSlot;
    const ml = 50;
    const plotW = Math.max(hostW, cols.length * slotW);

    const mt = 24, ih = 134, baseY = mt + ih;
    const hSesi = 22, hDay = 22, hMonth = 28;
    const ySesi = baseY;
    const yDay = ySesi + hSesi;
    const yMonth = yDay + hDay;
    const H = yMonth + hMonth + 2;

    const maxP = Math.max(1, ...cols.map(c => c.total || 0));
    const { yMax, step } = niceAxis(maxP);
    const yAt = v => mt + (1 - Math.max(0, Math.min(yMax, v)) / yMax) * ih;
    const barW = Math.min(26, Math.max(12, slotW * 0.56));

    // Plot SVG
    let svg = `<svg viewBox="0 0 ${plotW} ${H}" style="width:${plotW}px;height:${H}px;display:block" role="img" aria-label="${esc(o.ariaLabel || 'Timeline Harian Peserta dan Sesi Training')}" xmlns="http://www.w3.org/2000/svg">`;

    // Horizontal grid lines
    for (let g = 0; g <= yMax; g += step) {
      const y = yAt(g).toFixed(1);
      svg += `<line x1="0" x2="${plotW}" y1="${y}" y2="${y}" stroke="${g === 0 ? '#B8AFA0' : '#ECE8E0'}" stroke-width="${g === 0 ? '1.1' : '1'}"/>`;
    }

    // Subtle alternating month backdrops in plot area + vertical month separators
    monthBounds.forEach((b, bi) => {
      const mx = b.startIdx * slotW;
      const mw = b.count * slotW;
      const isFocus = b.m.monthKey === focusBound.m.monthKey;
      if (isFocus) {
        svg += `<rect x="${mx}" y="${mt}" width="${mw}" height="${ih}" fill="#FBF7EB" opacity="0.72"/>`;
      } else if (bi % 2 === 1) {
        svg += `<rect x="${mx}" y="${mt}" width="${mw}" height="${ih}" fill="#FAF9F5" opacity="0.65"/>`;
      }
      if (bi > 0) {
        svg += `<line x1="${mx}" x2="${mx}" y1="${mt}" y2="${yMonth + hMonth}" stroke="#C9C0B0" stroke-width="1.2" stroke-dasharray="3,2"/>`;
      }
    });

    // Day bars + SESI row + TANGGAL row
    cols.forEach((d, i) => {
      const x0 = i * slotW;
      const cx = x0 + slotW / 2;
      const hasData = d.total > 0 && !d.isEmptyMonth;
      const inHlWeek = Boolean(tl.highlightWeekStart && tl.highlightWeekEnd && d.iso >= tl.highlightWeekStart && d.iso <= tl.highlightWeekEnd);

      const tip = d.isEmptyMonth
        ? `${d.fullDateLabel}`
        : hasData
          ? `${d.fullDateLabel} • ${fmtInt(d.total)} ${tl.unitLabel} (${fmtInt(d.sessions)} sesi${d.hours > 0 ? ' · ' + fmtHrs(d.hours) + ' jam' : ''}) — Klik untuk rincian sesi hari ini`
          : `${d.fullDateLabel} • Tidak ada sesi training`;

      const clickAttr = hasData
        ? ` class="ds-svg-hit" onclick="window.LndDailyTimeline && window.LndDailyTimeline.openDay('${esc(id)}','${esc(d.iso)}')"`
        : '';

      svg += `<g${clickAttr}><title>${esc(tip)}</title>`;

      if (hasData) {
        // Clickable transparent column hit area
        svg += `<rect x="${x0}" y="${mt}" width="${slotW}" height="${yMonth - mt}" fill="transparent"/>`;
        const totH = Math.max(3, (d.total / yMax) * ih);
        const bx = cx - barW / 2;
        if (tl.splitDoneUndone && d.undone > 0) {
          const doneH = (d.done / d.total) * totH;
          const undH = totH - doneH;
          if (doneH > 0) {
            svg += `<rect x="${bx.toFixed(1)}" y="${(baseY - doneH).toFixed(1)}" width="${barW.toFixed(1)}" height="${doneH.toFixed(1)}" rx="2" fill="#15803D"/>`;
          }
          if (undH > 0) {
            svg += `<rect x="${bx.toFixed(1)}" y="${(baseY - totH).toFixed(1)}" width="${barW.toFixed(1)}" height="${undH.toFixed(1)}" rx="2" fill="#C83232"/>`;
          }
        } else {
          svg += `<rect x="${bx.toFixed(1)}" y="${(baseY - totH).toFixed(1)}" width="${barW.toFixed(1)}" height="${totH.toFixed(1)}" rx="2.5" fill="${d.isToday ? '#8A5F0F' : tl.barColor}"/>`;
        }
        // Jumlah Peserta di atas batang
        svg += `<text x="${cx.toFixed(1)}" y="${Math.max(12, baseY - totH - 5).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="10" font-weight="700" fill="#1D3B2F">${fmtInt(d.total)}</text>`;

        // Tier 1: SESI (jumlah sesi per hari)
        svg += `<rect x="${(x0 + 3).toFixed(1)}" y="${(ySesi + 3).toFixed(1)}" width="${(slotW - 6).toFixed(1)}" height="${hSesi - 6}" rx="4" fill="#F8ECD0" stroke="#DFC994" stroke-width="0.75"/>`;
        svg += `<text x="${cx.toFixed(1)}" y="${(ySesi + hSesi / 2 + 0.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="9.5" font-weight="700" fill="#7A5208">${fmtInt(d.sessions)}s</text>`;
      } else {
        svg += `<text x="${cx.toFixed(1)}" y="${(ySesi + hSesi / 2 + 0.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="9" fill="#CBD5E1">${d.isEmptyMonth ? '0 sesi' : '·'}</text>`;
      }

      // Tier 2: TANGGAL
      if (d.isToday || inHlWeek) {
        svg += `<rect x="${(x0 + 1).toFixed(1)}" y="${yDay + 1}" width="${(slotW - 2).toFixed(1)}" height="${hDay - 2}" rx="3" fill="${d.isToday ? '#DCFCE7' : '#FEF3C7'}"/>`;
      }
      const dLabel = d.isEmptyMonth ? '—' : (slotW >= 40 ? `${d.dayShort} ${d.day}` : String(d.day));
      svg += `<text x="${cx.toFixed(1)}" y="${(yDay + hDay / 2 + 0.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="${slotW >= 40 ? '9.5' : '9'}" font-weight="${hasData || d.isToday ? '600' : '400'}" fill="${d.isToday ? '#14532D' : (hasData ? '#1F2937' : '#9CA3AF')}">${esc(dLabel)}</text>`;
      svg += '</g>';
    });

    // Tier 3: BULAN merged bands
    monthBounds.forEach((b, bi) => {
      const mx = b.startIdx * slotW;
      const mw = b.count * slotW;
      const mcx = mx + mw / 2;
      const isFocus = b.m.monthKey === focusBound.m.monthKey;
      const bg = isFocus ? '#EFE2BE' : (bi % 2 === 1 ? '#ECE7DC' : '#F4F1E8');
      svg += `<rect x="${mx}" y="${yMonth}" width="${mw}" height="${hMonth}" fill="${bg}"/>`;
      if (isFocus) svg += `<rect x="${mx}" y="${yMonth}" width="${mw}" height="2" fill="#B8862D"/>`;
      let mTxt = b.m.shortLabel;
      if (mw >= 210) {
        mTxt = `${b.m.fullLabel}${b.m.isCurrentMonth ? ' (Berjalan)' : ''} · ${fmtInt(b.m.activeDayCount)} hari · ${fmtInt(b.m.sessions)} sesi · ${fmtInt(b.m.total)} ${tl.unitLabel}`;
      } else if (mw >= 115) {
        mTxt = `${b.m.shortLabel} · ${fmtInt(b.m.sessions)}s · ${fmtInt(b.m.total)}`;
      }
      svg += `<text x="${mcx.toFixed(1)}" y="${(yMonth + hMonth / 2 + 0.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="10" font-weight="700" fill="${isFocus ? '#5E3D06' : '#2B190B'}">${esc(mTxt)}</text>`;
    });

    // Tier border lines
    svg += `<line x1="0" x2="${plotW}" y1="${ySesi}" y2="${ySesi}" stroke="#B8AFA0" stroke-width="1.1"/>`;
    svg += `<line x1="0" x2="${plotW}" y1="${yDay}" y2="${yDay}" stroke="#DDD6C8" stroke-width="1"/>`;
    svg += `<line x1="0" x2="${plotW}" y1="${yMonth}" y2="${yMonth}" stroke="#B8AFA0" stroke-width="1.1"/>`;
    svg += `<line x1="0" x2="${plotW}" y1="${yMonth + hMonth}" y2="${yMonth + hMonth}" stroke="#B8AFA0" stroke-width="1.1"/>`;
    svg += '</svg>';

    // Pinned left Y-axis SVG
    let axisSvg = `<svg viewBox="0 0 ${ml} ${H}" style="width:${ml}px;height:${H}px;display:block" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">`;
    axisSvg += `<rect x="0" y="0" width="${ml}" height="${baseY}" fill="#FFFFFF"/>`;
    for (let g = 0; g <= yMax; g += step) {
      const y = yAt(g).toFixed(1);
      axisSvg += `<text x="${ml - 7}" y="${y}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="10" fill="#6B7280">${fmtInt(g)}</text>`;
    }
    axisSvg += `<rect x="0" y="${ySesi}" width="${ml}" height="${hSesi}" fill="#FBF5E6"/>`;
    axisSvg += `<rect x="0" y="${yDay}" width="${ml}" height="${hDay}" fill="#F8F6F1"/>`;
    axisSvg += `<rect x="0" y="${yMonth}" width="${ml}" height="${hMonth}" fill="#EAE3D4"/>`;
    axisSvg += `<text x="${ml - 6}" y="${(ySesi + hSesi / 2 + 0.5).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="8.5" font-weight="700" fill="#7A5208">SESI</text>`;
    axisSvg += `<text x="${ml - 6}" y="${(yDay + hDay / 2 + 0.5).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="8.5" font-weight="700" fill="#4B5563">TGL</text>`;
    axisSvg += `<text x="${ml - 6}" y="${(yMonth + hMonth / 2 + 0.5).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="8.5" font-weight="700" fill="#2B190B">BULAN</text>`;
    axisSvg += `<line x1="0" x2="${ml}" y1="${ySesi}" y2="${ySesi}" stroke="#B8AFA0" stroke-width="1.1"/>`;
    axisSvg += `<line x1="0" x2="${ml}" y1="${yDay}" y2="${yDay}" stroke="#DDD6C8" stroke-width="1"/>`;
    axisSvg += `<line x1="0" x2="${ml}" y1="${yMonth}" y2="${yMonth}" stroke="#B8AFA0" stroke-width="1.1"/>`;
    axisSvg += `<line x1="0" x2="${ml}" y1="${yMonth + hMonth}" y2="${yMonth + hMonth}" stroke="#B8AFA0" stroke-width="1.1"/>`;
    axisSvg += `<line x1="${ml - 0.5}" x2="${ml - 0.5}" y1="${mt}" y2="${yMonth + hMonth}" stroke="#CFC8BA" stroke-width="1"/>`;
    axisSvg += '</svg>';

    // Month meta for jump & scroll tracking
    const monthsMeta = monthBounds.map(b => ({
      key: b.m.monthKey,
      label: b.m.fullLabel,
      shortLabel: b.m.shortLabel,
      isCur: b.m.isCurrentMonth,
      xStart: b.startIdx * slotW,
      xEnd: (b.endIdx + 1) * slotW,
      days: b.m.activeDayCount,
      sessions: b.m.sessions,
      total: b.m.total
    }));
    INSTANCES[id].monthsMeta = monthsMeta;

    const fm = focusBound.m;
    const focusStartX = focusBound.startIdx * slotW;
    const focusEndX = (focusBound.endIdx + 1) * slotW;
    const monthOptions = monthsMeta.map(mm =>
      `<option value="${esc(mm.key)}"${mm.key === fm.monthKey ? ' selected' : ''}>${esc(mm.label)}${mm.isCur ? ' (Berjalan)' : ''} — ${fmtInt(mm.sessions)} sesi · ${fmtInt(mm.total)}</option>`
    ).join('');
    const hasCurBtn = monthsMeta.some(mm => mm.isCur);
    const curBtnHtml = hasCurBtn
      ? `<button type="button" onclick="window.LndDailyTimeline && window.LndDailyTimeline.jumpMonth('${esc(id)}','${esc(tl.curMonthKey)}')" class="px-2 py-1 rounded border text-[10.5px] font-semibold cursor-pointer ${fm.isCurrentMonth ? 'bg-[#EFE2BE] border-[#B8862D] text-[#5E3D06]' : 'bg-[#FAF8F4] border-[#DDD6C8] text-[#4B5563] hover:bg-[#F3F1EC]'}" title="Fokus ke Bulan Berjalan">Bulan Berjalan</button>`
      : '';

    const showTbl = Boolean(o.showTable !== false && TABLE_PREFS[id]);
    const dataBtnCls = showTbl
      ? 'bg-[#EFE2BE] border-[#B8862D] text-[#5E3D06]'
      : 'bg-[#FAF8F4] border-[#DDD6C8] text-[#1D3B2F] hover:bg-[#F3F1EC]';
    const navHtml = `<div class="flex flex-wrap items-center justify-between gap-2 mb-1.5 text-[11px]">
      <div class="flex flex-wrap items-center gap-1.5 text-[#4B5563]" data-dt-summary="${esc(id)}">
        <span class="px-2 py-0.5 rounded bg-[#EFE2BE] border border-[#D8BE7A] font-bold text-[#5E3D06]">${esc(fm.fullLabel)}${fm.isCurrentMonth ? ' · Berjalan' : ''}</span>
        <span class="font-semibold text-[#1D3B2F] tabular-nums">${fmtInt(fm.activeDayCount)} hari</span>
        <span>·</span>
        <span class="font-bold text-[#8A5F0F] tabular-nums">${fmtInt(fm.sessions)} sesi</span>
        <span>·</span>
        <span class="font-bold text-[#1D3B2F] tabular-nums">${fmtInt(fm.total)} ${esc(tl.unitLabel)}</span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <div class="lnd-card-seg" role="group" aria-label="Mode hari timeline">
          <button type="button" class="lnd-card-seg-btn${mode === 'active' ? ' is-active' : ''}" onclick="window.LndDailyTimeline && window.LndDailyTimeline.setMode('${esc(id)}','active')">Ada Sesi</button>
          <button type="button" class="lnd-card-seg-btn${mode === 'all' ? ' is-active' : ''}" onclick="window.LndDailyTimeline && window.LndDailyTimeline.setMode('${esc(id)}','all')">1–31</button>
        </div>
        <button type="button" data-dt-table-btn="${esc(id)}" aria-pressed="${String(showTbl)}" onclick="window.LndDailyTimeline && window.LndDailyTimeline.toggleTable('${esc(id)}')" class="inline-flex items-center gap-1 px-2 py-1 rounded border text-[10.5px] font-semibold cursor-pointer ${dataBtnCls}" title="Tampilkan atau sembunyikan tabel data harian">
          <span class="material-symbols-outlined text-[13px]">table_rows</span>
          <span>Data</span>
        </button>
        ${curBtnHtml}
        <div class="inline-flex items-center gap-1">
          <button type="button" title="Bulan sebelumnya" onclick="window.LndDailyTimeline && window.LndDailyTimeline.stepMonth('${esc(id)}',-1)" class="w-6 h-6 rounded border border-[#DDD6C8] bg-[#FAF8F4] hover:bg-[#F3F1EC] text-[#4B5563] font-bold flex items-center justify-center cursor-pointer">‹</button>
          <select data-dt-month-select="${esc(id)}" onchange="window.LndDailyTimeline && window.LndDailyTimeline.jumpMonth('${esc(id)}',this.value)" aria-label="Pilih bulan timeline harian" class="h-6 px-1.5 rounded border border-[#DDD6C8] bg-white text-[11px] font-semibold text-[#1D3B2F] min-w-[215px] max-w-[300px] cursor-pointer">${monthOptions}</select>
          <button type="button" title="Bulan berikutnya" onclick="window.LndDailyTimeline && window.LndDailyTimeline.stepMonth('${esc(id)}',1)" class="w-6 h-6 rounded border border-[#DDD6C8] bg-[#FAF8F4] hover:bg-[#F3F1EC] text-[#4B5563] font-bold flex items-center justify-center cursor-pointer">›</button>
        </div>
      </div>
    </div>`;

    const tblHtml = `<div data-dt-table-wrap="${esc(id)}" data-dt-month-key="${esc(fm.monthKey)}" class="${showTbl ? '' : 'hidden '}mt-2 rounded border border-[#E7E2D6] overflow-x-auto">${renderDailyTableHtml(fm, tl)}</div>`;

    host.innerHTML = `${navHtml}
      <div style="display:flex;align-items:stretch;width:100%;max-width:100%;border:1px solid #E7E2D6;border-radius:7px;overflow:hidden;background:#FFFFFF">
        <div style="flex:0 0 ${ml}px;width:${ml}px;background:#FFFFFF;z-index:2;box-shadow:2px 0 4px rgba(43,25,11,.05)">${axisSvg}</div>
        <div data-dt-scroll="${esc(id)}" data-dt-focus-start="${focusStartX}" data-dt-focus-end="${focusEndX}" style="flex:1 1 auto;min-width:0;overflow-x:auto;overflow-y:hidden">${svg}</div>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2 mt-1 text-[10px] text-[#6B7280]">
        <div class="flex flex-wrap items-center gap-3">
          <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2 rounded-xs" style="background:${esc(tl.barColor)}"></span>Jumlah ${esc(tl.unitLabel)}</span>
          <span class="inline-flex items-center gap-1"><span class="px-1 rounded bg-[#F8ECD0] border border-[#DFC994] text-[9px] font-bold text-[#7A5208]">Ns</span>Jumlah sesi/hari</span>
        </div>
        <span>Geser kiri/kanan untuk bulan lain · Klik batang hari untuk lihat rincian sesi &amp; topik</span>
      </div>${tblHtml}`;

    // Wire smooth horizontal scroll -> update month dropdown & summary pill automatically
    const box = host.querySelector(`[data-dt-scroll="${id}"]`);
    if (box) {
      let rafScroll = 0;
      box.addEventListener('scroll', () => {
        if (rafScroll) return;
        rafScroll = requestAnimationFrame(() => {
          rafScroll = 0;
          const centerX = box.scrollLeft + box.clientWidth * 0.5;
          const hit = monthsMeta.find(mm => centerX >= mm.xStart && centerX <= mm.xEnd);
          if (!hit) return;
          const sel = host.querySelector(`[data-dt-month-select="${id}"]`);
          if (sel && sel.value !== hit.key) sel.value = hit.key;
          const sum = host.querySelector(`[data-dt-summary="${id}"]`);
          if (sum) {
            sum.innerHTML = `<span class="px-2 py-0.5 rounded bg-[#EFE2BE] border border-[#D8BE7A] font-bold text-[#5E3D06]">${esc(hit.label)}${hit.isCur ? ' · Berjalan' : ''}</span>
              <span class="font-semibold text-[#1D3B2F] tabular-nums">${fmtInt(hit.days)} hari</span><span>·</span>
              <span class="font-bold text-[#8A5F0F] tabular-nums">${fmtInt(hit.sessions)} sesi</span><span>·</span>
              <span class="font-bold text-[#1D3B2F] tabular-nums">${fmtInt(hit.total)} ${esc(tl.unitLabel)}</span>`;
          }
          const wrap = host.querySelector(`[data-dt-table-wrap="${id}"]`);
          if (wrap && wrap.getAttribute('data-dt-month-key') !== hit.key) {
            const mObj = (tl.months || []).find(x => x.monthKey === hit.key);
            if (mObj) {
              wrap.innerHTML = renderDailyTableHtml(mObj, tl);
              wrap.setAttribute('data-dt-month-key', hit.key);
            }
          }
        });
      }, { passive: true });
    }

    // Auto-scroll to Bulan Berjalan immediately when a hidden tab/sub-tab becomes visible
    if (box && typeof IntersectionObserver !== 'undefined') {
      const obs = new IntersectionObserver(entries => {
        if (entries.some(e => e.isIntersecting) && box.clientWidth > 0) {
          if (box.dataset.dtPositioned !== '1') scrollBoxToFocus(box, false);
          obs.disconnect();
        }
      }, { threshold: 0.05 });
      obs.observe(box);
    }

    syncScroll(host, true);
  }

  function scrollBoxToFocus(box, smooth) {
    if (!box || box.clientWidth <= 0) return;
    const xStart = parseFloat(box.getAttribute('data-dt-focus-start') || '0');
    const xEnd = parseFloat(box.getAttribute('data-dt-focus-end') || '0');
    const spanW = Math.max(0, xEnd - xStart);
    const maxScroll = Math.max(0, box.scrollWidth - box.clientWidth);
    const target = spanW <= box.clientWidth
      ? Math.max(0, Math.min(maxScroll, xEnd - box.clientWidth))
      : Math.max(0, Math.min(maxScroll, xStart));
    try {
      box.scrollTo({ left: target, behavior: smooth ? 'smooth' : 'auto' });
    } catch (e) {
      box.scrollLeft = target;
    }
    box.dataset.dtPositioned = '1';
  }

  function syncScroll(root, force) {
    const scope = root && root.querySelectorAll ? root : document;
    requestAnimationFrame(() => {
      scope.querySelectorAll('[data-dt-scroll]').forEach(box => {
        if (box.clientWidth <= 0) return;
        if (!force && box.dataset.dtPositioned === '1') return;
        scrollBoxToFocus(box, false);
      });
    });
  }

  const TABLE_PREFS = {
    'rpt-trend-daily-chart': true,
    'rpt-mek-trend-daily': true,
    'mitra-trend-daily-chart': true
  };
  function renderDailyTableHtml(monthObj, tl, opts) {
    const o = opts || {};
    const cls = o.tableClass || 'w-full text-left text-xs';
    const days = (monthObj && monthObj.activeDays) || [];
    if (!days.length) return '<div class="p-3 text-center text-[11px] text-[#6B7280]">Belum ada sesi training pada bulan ini.</div>';
    const rows = days.map(d => {
      const topics = (d.sessionList || []).slice(0, 4).map(s => `${s.topic} (${fmtInt(s.total)})`).join(' · ')
        + ((d.sessionList || []).length > 4 ? ` +${d.sessionList.length - 4}` : '');
      return `<tr>
        <td class="py-1.5 px-2 font-semibold whitespace-nowrap">${esc(d.dayShort)}, ${d.day} ${esc(MON_SHORT[d.month - 1])} ${d.year}</td>
        <td class="py-1.5 px-2 num text-right font-mono font-bold text-[#8A5F0F]">${fmtInt(d.sessions)}</td>
        <td class="py-1.5 px-2 num text-right font-mono font-bold text-[#1D3B2F]">${fmtInt(d.total)}</td>
        <td class="py-1.5 px-2 num text-right font-mono text-[#4B5563]">${d.hours > 0 ? fmtHrs(d.hours) + 'j' : '—'}</td>
        <td class="py-1.5 px-2 text-[#4B5563]">${esc(topics)}</td>
      </tr>`;
    }).join('');
    return `<table class="${esc(cls)}">
      <thead class="bg-[#F6F4EC] text-[10px] uppercase text-[#4B5563]">
        <tr><th class="py-1.5 px-2">Tanggal</th><th class="py-1.5 px-2 num text-right">Sesi</th><th class="py-1.5 px-2 num text-right">${esc(tl.unitLabel || 'Peserta')}</th><th class="py-1.5 px-2 num text-right">Jam</th><th class="py-1.5 px-2">Topik / Sesi Hari Ini</th></tr>
      </thead>
      <tbody class="divide-y divide-[#F1EEE6]">${rows}</tbody>
      <tfoot class="bg-[#F5F2EA] font-bold text-[#1D3B2F] border-t border-[#DED7C6]">
        <tr><td class="py-1.5 px-2">Total ${esc(monthObj.fullLabel)} (${fmtInt(days.length)} hari)</td><td class="py-1.5 px-2 num text-right font-mono">${fmtInt(monthObj.sessions)}</td><td class="py-1.5 px-2 num text-right font-mono">${fmtInt(monthObj.total)}</td><td class="py-1.5 px-2 num text-right font-mono">${monthObj.hours > 0 ? fmtHrs(monthObj.hours) + 'j' : '—'}</td><td></td></tr>
      </tfoot>
    </table>`;
  }

  function toggleTable(id) {
    TABLE_PREFS[id] = !TABLE_PREFS[id];
    const on = Boolean(TABLE_PREFS[id]);
    const wrap = document.querySelector(`[data-dt-table-wrap="${id}"]`);
    if (wrap) wrap.classList.toggle('hidden', !on);
    const btn = document.querySelector(`[data-dt-table-btn="${id}"]`);
    if (btn) {
      btn.classList.toggle('bg-[#EFE2BE]', on);
      btn.classList.toggle('border-[#B8862D]', on);
      btn.classList.toggle('text-[#5E3D06]', on);
      btn.classList.toggle('bg-[#FAF8F4]', !on);
      btn.classList.toggle('border-[#DDD6C8]', !on);
      btn.classList.toggle('text-[#1D3B2F]', !on);
      btn.setAttribute('aria-pressed', String(on));
    }
  }

  function renderStaticSvg(tl, monthKey, opts) {
    if (!tl || !tl.months || !tl.months.length) return '';
    const o = opts || {};
    const m = tl.months.find(x => x.monthKey === (monthKey || tl.defaultMonthKey)) || tl.months[tl.months.length - 1];
    if (!m) return '';
    const mode = o.mode === 'all' ? 'all' : 'active';
    const cols = mode === 'all' ? (m.allDays || []) : (m.activeDays || []);
    if (!cols.length) return '';

    const ml = 46, mr = 12, mt = 24;
    const ih = Number(o.plotHeight || 138);
    const baseY = mt + ih;
    const hSesi = 22, hDay = 22, hMonth = 26;
    const ySesi = baseY;
    const yDay = ySesi + hSesi;
    const yMonth = yDay + hDay;
    const H = yMonth + hMonth + 2;

    const minW = Number(o.width || 900);
    const plotW = Math.max(minW - ml - mr, cols.length * (mode === 'all' ? 28 : 42));
    const W = ml + plotW + mr;
    const slotW = plotW / cols.length;
    const barW = Math.min(30, Math.max(10, slotW * 0.56));
    const barColor = o.barColor || tl.barColor || '#1D3B2F';
    const unitLbl = tl.unitLabel || 'peserta';

    const maxP = Math.max(1, ...cols.map(c => c.total || 0));
    const { yMax, step } = niceAxis(maxP);
    const yAt = v => mt + (1 - Math.max(0, Math.min(yMax, v)) / yMax) * ih;

    let svg = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" role="img" aria-label="${esc(o.ariaLabel || ('Grafik Timeline Harian ' + m.fullLabel))}" xmlns="http://www.w3.org/2000/svg">`;
    svg += `<rect x="0" y="0" width="${W}" height="${H}" rx="4" fill="#FFFFFF" stroke="#E7E2D6" stroke-width="1"/>`;
    // Soft highlight plot backdrop
    svg += `<rect x="${ml}" y="${mt}" width="${plotW}" height="${ih}" fill="#FBF7EB" opacity="0.55"/>`;

    // Horizontal grid & Y-axis labels
    for (let g = 0; g <= yMax; g += step) {
      const y = yAt(g).toFixed(1);
      svg += `<line x1="${ml}" x2="${ml + plotW}" y1="${y}" y2="${y}" stroke="${g === 0 ? '#B8AFA0' : '#EAE4D8'}" stroke-width="${g === 0 ? '1.1' : '1'}"/>`;
      svg += `<text x="${ml - 7}" y="${y}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="9.5" fill="#6B7280">${fmtInt(g)}</text>`;
    }

    // Bars + SESI + TGL
    cols.forEach((d, i) => {
      const x0 = ml + i * slotW;
      const cx = x0 + slotW / 2;
      const hasData = d.total > 0 && !d.isEmptyMonth;
      const inHlWeek = Boolean(tl.highlightWeekStart && tl.highlightWeekEnd && d.iso >= tl.highlightWeekStart && d.iso <= tl.highlightWeekEnd);

      if (hasData) {
        const totH = Math.max(3, (d.total / yMax) * ih);
        const bx = cx - barW / 2;
        svg += `<rect x="${bx.toFixed(1)}" y="${(baseY - totH).toFixed(1)}" width="${barW.toFixed(1)}" height="${totH.toFixed(1)}" rx="2.5" fill="${d.isToday ? '#8A5F0F' : barColor}"/>`;
        svg += `<text x="${cx.toFixed(1)}" y="${Math.max(12, baseY - totH - 5).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="${slotW >= 34 ? '9.5' : '8.5'}" font-weight="700" fill="#1D3B2F">${fmtInt(d.total)}</text>`;

        const pillPad = slotW >= 30 ? 3 : 1.5;
        const pillW = Math.max(14, slotW - pillPad * 2);
        svg += `<rect x="${(x0 + (slotW - pillW) / 2).toFixed(1)}" y="${(ySesi + 3).toFixed(1)}" width="${pillW.toFixed(1)}" height="${hSesi - 6}" rx="3.5" fill="#F8ECD0" stroke="#DFC994" stroke-width="0.75"/>`;
        svg += `<text x="${cx.toFixed(1)}" y="${(ySesi + hSesi / 2 + 0.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="${slotW >= 32 ? '9' : '8'}" font-weight="700" fill="#7A5208">${fmtInt(d.sessions)}s</text>`;
      } else {
        svg += `<text x="${cx.toFixed(1)}" y="${(ySesi + hSesi / 2 + 0.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="8.5" fill="#CBD5E1">·</text>`;
      }

      if (d.isToday || inHlWeek) {
        svg += `<rect x="${(x0 + 1).toFixed(1)}" y="${yDay + 1}" width="${Math.max(4, slotW - 2).toFixed(1)}" height="${hDay - 2}" rx="2.5" fill="${d.isToday ? '#DCFCE7' : '#FEF3C7'}"/>`;
      }
      const dLabel = d.isEmptyMonth ? '—' : (slotW >= 42 ? `${d.dayShort} ${d.day}` : String(d.day));
      svg += `<text x="${cx.toFixed(1)}" y="${(yDay + hDay / 2 + 0.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="${slotW >= 42 ? '9' : '8.5'}" font-weight="${hasData || d.isToday ? '600' : '400'}" fill="${d.isToday ? '#14532D' : (hasData ? '#1F2937' : '#9CA3AF')}">${esc(dLabel)}</text>`;
    });

    // Left axis tier labels
    svg += `<rect x="1" y="${ySesi}" width="${ml - 1}" height="${hSesi}" fill="#FBF5E6"/>`;
    svg += `<rect x="1" y="${yDay}" width="${ml - 1}" height="${hDay}" fill="#F8F6F1"/>`;
    svg += `<rect x="1" y="${yMonth}" width="${ml - 1}" height="${hMonth}" fill="#EAE3D4"/>`;
    svg += `<text x="${ml - 6}" y="${(ySesi + hSesi / 2 + 0.5).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="8.5" font-weight="700" fill="#7A5208">SESI</text>`;
    svg += `<text x="${ml - 6}" y="${(yDay + hDay / 2 + 0.5).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="8.5" font-weight="700" fill="#4B5563">TGL</text>`;
    svg += `<text x="${ml - 6}" y="${(yMonth + hMonth / 2 + 0.5).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="8.5" font-weight="700" fill="#2B190B">BULAN</text>`;

    // Bottom month summary band
    svg += `<rect x="${ml}" y="${yMonth}" width="${plotW}" height="${hMonth}" fill="#EFE2BE"/>`;
    svg += `<rect x="${ml}" y="${yMonth}" width="${plotW}" height="2" fill="#B8862D"/>`;
    const mBandTxt = `${m.fullLabel}${m.isCurrentMonth ? ' (Berjalan)' : ''} · ${fmtInt(m.activeDayCount)} hari aktif · ${fmtInt(m.sessions)} sesi · ${fmtInt(m.total)} ${unitLbl}${m.hours > 0 ? ' · ' + fmtHrs(m.hours) + ' jam' : ''}`;
    svg += `<text x="${(ml + plotW / 2).toFixed(1)}" y="${(yMonth + hMonth / 2 + 0.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="9.5" font-weight="700" fill="#5E3D06">${esc(mBandTxt)}</text>`;

    // Structural dividers
    svg += `<line x1="${ml}" x2="${ml}" y1="${mt}" y2="${yMonth + hMonth}" stroke="#CFC8BA" stroke-width="1"/>`;
    svg += `<line x1="1" x2="${ml + plotW}" y1="${ySesi}" y2="${ySesi}" stroke="#B8AFA0" stroke-width="1.1"/>`;
    svg += `<line x1="1" x2="${ml + plotW}" y1="${yDay}" y2="${yDay}" stroke="#DDD6C8" stroke-width="1"/>`;
    svg += `<line x1="1" x2="${ml + plotW}" y1="${yMonth}" y2="${yMonth}" stroke="#B8AFA0" stroke-width="1.1"/>`;
    svg += '</svg>';
    return svg;
  }

  function renderDailyRecapTableHtml(tl, monthKey, opts) {
    if (!tl || !tl.months || !tl.months.length) return '';
    const m = tl.months.find(x => x.monthKey === (monthKey || tl.defaultMonthKey)) || tl.months[tl.months.length - 1];
    return renderDailyTableHtml(m, tl, opts);
  }

  function toExcelRows(tl) {
    if (!tl || !tl.months || !tl.months.length) return [];
    const rows = [['Tanggal', 'Hari', 'Bulan', 'Jumlah Sesi', `Jumlah ${tl.unitLabel || 'Peserta'}`, 'Jam Belajar', 'Rincian Sesi / Topik']];
    tl.months.forEach(m => {
      (m.activeDays || []).forEach(d => {
        const topics = (d.sessionList || []).map(s => `${s.topic} (${s.total})`).join('; ');
        rows.push([d.iso, d.dayShort, m.fullLabel, d.sessions, d.total, Math.round(d.hours * 10) / 10, topics]);
      });
    });
    return rows;
  }

  function setMode(id, nextMode) {
    const inst = INSTANCES[id];
    if (!inst) return;
    MODE_PREFS[id] = nextMode === 'all' ? 'all' : 'active';
    renderInto(id, inst.tl, inst.opts);
  }

  function jumpMonth(id, monthKey) {
    const inst = INSTANCES[id];
    if (!inst || !monthKey) return;
    SELECTED_MONTH[id] = monthKey;
    renderInto(id, inst.tl, inst.opts);
    const box = document.querySelector(`[data-dt-scroll="${id}"]`);
    if (box) requestAnimationFrame(() => scrollBoxToFocus(box, true));
  }

  function stepMonth(id, delta) {
    const inst = INSTANCES[id];
    if (!inst || !inst.monthsMeta || !inst.monthsMeta.length) return;
    const sel = document.querySelector(`[data-dt-month-select="${id}"]`);
    const cur = (sel && sel.value) || SELECTED_MONTH[id] || inst.defaultMonthKey;
    const idx = inst.monthsMeta.findIndex(m => m.key === cur);
    const nextIdx = Math.max(0, Math.min(inst.monthsMeta.length - 1, (idx === -1 ? inst.monthsMeta.length - 1 : idx) + Number(delta || 0)));
    jumpMonth(id, inst.monthsMeta[nextIdx].key);
  }

  function openDay(id, iso) {
    const inst = INSTANCES[id];
    if (!inst || !inst.tl) return;
    const dayObj = inst.tl.dayByIso.get(iso);
    if (!dayObj) return;
    if (typeof window.openLndEyeDetail === 'function') {
      window.openLndEyeDetail('daily-day', { day: dayObj, unitLabel: inst.tl.unitLabel, title: inst.opts && inst.opts.title });
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('dash:tabchange', () => syncScroll(document, false));
    window.addEventListener('resize', () => syncScroll(document, false));
  }

  window.LndDailyTimeline = {
    build,
    renderInto,
    syncScroll,
    setMode,
    toggleTable,
    renderStaticSvg,
    renderDailyRecapTableHtml,
    toExcelRows,
    jumpMonth,
    stepMonth,
    openDay
  };
})();
