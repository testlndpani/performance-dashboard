// =========================================================================
// PANI GOLD PROJECT - L&D DASHBOARD CORE (UI, FORMULA, HE, MANPOWER, TRAINER)
// =========================================================================

let currentChipStatus = 'ALL';
let showComplianceExtraColumns = false;

    /**
     * Compute bounded percentages: Mandatory % uses Target; Extra % & Total % share the combined pool (Target + Extra).
     */
    function calcComplianceRates(target, done, extraDone, actualDone) {
      const t = Number(target || 0);
      const d = Number(done || 0);
      const e = Number(extraDone || 0);
      const a = actualDone != null ? Number(actualDone) : (d + e);
      const pool = t + e;
      return {
        mandatoryPct: t > 0 ? (d / t) * 100 : null,
        extraPct: pool > 0 ? (e / pool) * 100 : null,
        actualPct: pool > 0 ? (a / pool) * 100 : null,
        actualDone: a,
        pool
      };
    }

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
        btn.className = 'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-sans text-xs font-semibold transition-colors cursor-pointer ' +
          (visible
            ? 'border-[#3730a3] bg-[#3730a3] text-white hover:bg-[#312e81]'
            : 'border-indigo-200 bg-[#eef2ff] text-[#3730a3] hover:bg-[#e0e7ff]');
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
      const isExt = typeof activeTrainingMatrixTab !== 'undefined' && activeTrainingMatrixTab === 'external';
      syncComplianceExtraToggleBtn('tm-extra-toggle-btn', 'tm-extra-toggle-icon', 'tm-extra-toggle-label', show, isExt);
      syncComplianceExtraToggleBtn('ca-extra-toggle-btn', 'ca-extra-toggle-icon', 'ca-extra-toggle-label', show, false);
    }

    function setComplianceChip(status) {
      currentChipStatus = status;
      const statusSelect = document.getElementById('compliance-status-select');
      if (statusSelect) {
        statusSelect.value = status;
      }
      updateChipStyles();
      applyComplianceFilters();
    }

    function updateChipStyles() {
      const chips = document.querySelectorAll('.compliance-chip');
      chips.forEach(chip => {
        const chipVal = chip.getAttribute('data-chip-status');
        if (chipVal === currentChipStatus) {
          chip.className = 'compliance-chip px-2.5 py-1 rounded-full font-label-sm text-label-sm font-semibold transition-all bg-primary text-on-primary shadow-sm';
        } else {
          chip.className = 'compliance-chip px-2.5 py-1 rounded-full font-label-sm text-label-sm font-semibold transition-all bg-surface-container-high text-on-surface hover:bg-surface-variant';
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
      const statusSelect = document.getElementById('compliance-status-select');
      const categorySelect = document.getElementById('compliance-category-select');
      const topHeaderSelect = document.querySelector('select[aria-label="Departemen Operasional"]');

      if (searchInput) searchInput.value = '';
      if (statusSelect) statusSelect.value = 'ALL';
      if (categorySelect) categorySelect.value = 'ALL';
      if (topHeaderSelect) topHeaderSelect.value = 'ALL';
      document.getElementById('compliance-search-clear')?.classList.add('hidden');

      currentChipStatus = 'ALL';
      updateChipStyles();
      applyComplianceFilters();
    }

    function applyComplianceFilters() {
      const searchInput = document.getElementById('compliance-search-input');
      const statusSelect = document.getElementById('compliance-status-select');
      const categorySelect = document.getElementById('compliance-category-select');
      const clearBtn = document.getElementById('compliance-search-clear');

      const query = (searchInput?.value || '').toLowerCase().trim();
      const selectedStatus = statusSelect?.value || currentChipStatus || 'ALL';
      const selectedCategory = categorySelect?.value || 'ALL';

      if (clearBtn) {
        if (query.length > 0) {
          clearBtn.classList.remove('hidden');
        } else {
          clearBtn.classList.add('hidden');
        }
      }

      // Synchronize chip style if user changed dropdown directly
      if (selectedStatus !== currentChipStatus) {
        currentChipStatus = selectedStatus;
        updateChipStyles();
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

    // Hook header department selector to trigger table filter
    document.addEventListener('DOMContentLoaded', function() {
      const headerDeptSelect = document.querySelector('select[aria-label="Departemen Operasional"]');
      if (headerDeptSelect) {
        headerDeptSelect.addEventListener('change', function(e) {
          const val = e.target.value;
          const catSelect = document.getElementById('compliance-category-select');
          if (catSelect) {
            if (val === 'MIN' || val === 'PRO') catSelect.value = 'operations';
            else if (val === 'ENG') catSelect.value = 'engineering';
            else if (val === 'SHE') catSelect.value = 'she';
            else if (val === 'HCD') catSelect.value = 'support';
            else catSelect.value = 'ALL';
            applyComplianceFilters();
          }
        });
      }
    });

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
      4:  { panel: document.getElementById('panel-budget'),           btn: document.getElementById('tab-btn-4') },
      5:  { panel: document.getElementById('panel-operators'),        btn: document.getElementById('tab-btn-5') },
      6:  { panel: document.getElementById('panel-manpower'),         btn: document.getElementById('tab-btn-6') },
      9:  { panel: document.getElementById('panel-summary'),          btn: document.getElementById('tab-btn-9') },
      10: { panel: document.getElementById('panel-data'),             btn: document.getElementById('tab-btn-10') },
      11: { panel: document.getElementById('panel-trainer-activity'), btn: document.getElementById('tab-btn-11') },
      12: { panel: document.getElementById('panel-employee-matrix'),  btn: document.getElementById('tab-btn-12') }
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

  function filterBudgetTableRows(tbodyId, query) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return;
    const q = (query || '').toLowerCase().trim();
    Array.from(tbody.querySelectorAll('tr')).forEach(tr => {
      const text = tr.textContent.toLowerCase();
      tr.style.display = (q === '' || text.includes(q)) ? '' : 'none';
    });
  }

const FORMULA_REGISTRY = {
    'donut-mandatory': {
      title: 'Donut Chart: Status Tab Training Matrix',
      subtitle: 'Kepatuhan • Status pada Tab Aktif',
      desc: 'Safety dan All dihitung live dari JCS × Manpower Internal × Training Realization. External hanya menampilkan baris realisasi yang cocok judul; pending dan persentase tidak dihitung.',
      formula: 'Internal: Persentase selesai = jumlah selesai ÷ target peserta × 100%. External: persentase tidak dihitung karena realisasi belum dapat dipadankan ke peserta rencana.',
      sheet: 'COMPETENCY LIST × JOB_STANDART_X_COMPETENCY × Manpower Internal × Training Realization; Training Budget External',
      getDetail: () => {
        const activeTab = document.querySelector('[data-training-matrix-tab][aria-selected="true"]');
        const isExternal = activeTab?.dataset.trainingMatrixTab === 'external';
        const rate = document.getElementById('donut-safety-rate')?.textContent || '—';
        const target = isExternal
          ? document.querySelector('#training-matrix-summary > div:nth-child(2)')?.innerText.trim().replace(/\s+/g, ' ')
          : document.getElementById('compliance-mandatory-sub')?.textContent;
        const done = document.getElementById('donut-safety-done')?.textContent || '0';
        const pending = document.getElementById('donut-safety-pend')?.textContent || '—';
        return [
          { label: 'Tab Aktif', val: activeTab?.textContent.trim() || '-' },
          { label: isExternal ? 'Pendaftaran Rencana' : 'Target Peserta', val: target || '-' },
          { label: 'Selesai / Baris Realisasi', val: done },
          { label: 'Pending', val: pending },
          { label: 'Persentase', val: rate }
        ];
      }
    },
    'training-matrix-dept': {
      title: 'Pencapaian per Departemen pada Tab Aktif',
      subtitle: 'Kepatuhan • Data live JCS dan Manpower Internal',
      desc: 'Safety dihitung dari aturan JCS kategori Mandatory; All memakai modul terpetakan sesuai mode JCS aktif. Tabel dan grafik tab ini memakai hitungan live yang sama. External tidak menampilkan persentase karena pasangan peserta-kursus rencana belum dapat dipadankan secara valid dengan realisasi.',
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
    'kpi-budget-total': {
      title: 'Total Anggaran Pelatihan Disetujui',
      subtitle: 'Panel 2 • KPI Anggaran 1',
      desc: 'Total estimasi alokasi biaya seluruh program pelatihan yang diajukan dari Head Office.',
      formula: 'Total Anggaran = Σ (bersihkanRupiah(COST FROM HO)) pada seluruh baris rencana pelatihan',
      sheet: 'Training_Budget (Kolom: COST FROM HO, DIVISION/DEPARTMENT, TITLE/TOPIC)',
      getDetail: () => {
        const ang = document.getElementById('kpiAnggaran')?.textContent || 'Rp0';
        return [
          { label: 'Nominal Total Anggaran', val: ang },
          { label: 'Sumber Kolom', val: 'COST FROM HO (Tab Training_Budget)' }
        ];
      }
    },
    'kpi-budget-plan': {
      title: 'Total Rencana Learning',
      subtitle: 'Panel 2 • KPI Anggaran 2',
      desc: 'Jumlah seluruh program pembelajaran & pelatihan yang diusulkan oleh departemen.',
      formula: 'Total Rencana = Count(Baris di sheet Training_Budget)',
      sheet: 'Training_Budget (Kolom: NO, TITLE/TOPIC, DIVISION/DEPARTMENT)',
      getDetail: () => {
        const ren = document.getElementById('kpiRencana')?.textContent || '0';
        return [
          { label: 'Jumlah Rencana Program', val: ren + ' rencana' }
        ];
      }
    },
    'kpi-budget-avg': {
      title: 'Biaya Rata-rata per Program Pelatihan',
      subtitle: 'Panel 2 • KPI Anggaran 3',
      desc: 'Rata-rata alokasi biaya per kegiatan pelatihan.',
      formula: 'Biaya Rata-rata = Total Anggaran / Total Rencana Pelatihan',
      sheet: 'Training_Budget',
      getDetail: () => {
        const avg = document.getElementById('kpiRataRata')?.textContent || 'Rp0';
        const ang = document.getElementById('kpiAnggaran')?.textContent || 'Rp0';
        const ren = document.getElementById('kpiRencana')?.textContent || '0';
        return [
          { label: 'Biaya Rata-rata', val: avg },
          { label: 'Perhitungan', val: ang + ' / ' + ren + ' program' }
        ];
      }
    },
    'kpi-budget-dept': {
      title: 'Jumlah Departemen Pengusul Anggaran',
      subtitle: 'Panel 2 • KPI Anggaran 4',
      desc: 'Jumlah departemen unik yang mengajukan usulan anggaran pelatihan.',
      formula: 'Jumlah Dept = Count(Distinct DIVISION/DEPARTMENT)',
      sheet: 'Training_Budget (Kolom: DIVISION/DEPARTMENT)',
      getDetail: () => {
        const dept = document.getElementById('kpiDept')?.textContent || '0';
        return [
          { label: 'Departemen Terdaftar', val: dept + ' departemen' }
        ];
      }
    },
    'kpi-budget-topic': {
      title: 'Jumlah Topik Pelatihan',
      subtitle: 'Panel 2 • KPI Anggaran 5',
      desc: 'Jumlah judul topik pelatihan unik yang direncanakan.',
      formula: 'Jumlah Topik = Count(Distinct TITLE/TOPIC)',
      sheet: 'Training_Budget (Kolom: TITLE/TOPIC)',
      getDetail: () => {
        const top = document.getElementById('kpiTopik')?.textContent || '0';
        return [
          { label: 'Topik Pelatihan Unik', val: top + ' topik' }
        ];
      }
    },
    'budget-dept': {
      title: 'Alokasi Anggaran Top 14 Departemen',
      subtitle: 'Panel 2 • Tabel & Grafik Anggaran Departemen',
      desc: 'Distribusi nominal anggaran per departemen beserta konsentrasi alokasi pada 3 departemen teratas.',
      formula: 'Porsi Dept (%) = (Total Biaya Dept / Total Anggaran) × 100% | Konsentrasi Top 3 = (Σ Biaya Top 3 / Total Anggaran) × 100%',
      sheet: 'Training_Budget (Group by DIVISION/DEPARTMENT, Sum COST FROM HO)',
      getDetail: () => {
        const top3 = document.getElementById('budget-top3-label')?.textContent || '-';
        const val3 = document.getElementById('budget-top3-val')?.textContent || '-';
        return [
          { label: 'Konsentrasi 3 Dept Teratas', val: top3 },
          { label: 'Total Nominal Top 3', val: val3 }
        ];
      }
    },
    'budget-topic': {
      title: 'Alokasi Anggaran Top Topik & Regulasi ESDM',
      subtitle: 'Panel 2 • Tabel & Grafik Anggaran Topik',
      desc: 'Pemeringkatan topik pelatihan berdasarkan serapan biaya dan alokasi sertifikasi wajib pengawas operasional ESDM (POP/POM/POU).',
      formula: 'Porsi Topik (%) = (Biaya Topik / Total Anggaran) × 100% | ESDM = Σ Biaya topik dengan kata "POP", "POM", "POU"',
      sheet: 'Training_Budget (Group by TITLE/TOPIC)',
      getDetail: () => {
        const top1 = document.getElementById('budget-top1-topic')?.textContent || '-';
        const esdm = document.getElementById('budget-esdm-val')?.textContent || '-';
        return [
          { label: 'Topik Peringkat 1', val: top1 },
          { label: 'Alokasi Sertifikasi ESDM', val: esdm }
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
    'kpi-mp-total': {
      title: 'Total Tenaga Kerja Aktif (Manpower)',
      subtitle: 'Panel 4 • Demografi Manpower',
      desc: 'Jumlah personel unik aktif dari sheet Manpower Internal dan Mitra/External. ID yang muncul pada kedua sheet dihitung satu kali; data tanpa ID memakai pasangan Nama+Perusahaan dan ditandai sebagai inferensi.',
      formula: 'Total unik = personel berstatus Active/Aktif dengan ID valid atau pasangan Nama+Perusahaan untuk ID kosong; kecocokan lintas sheet dihitung sekali, Mitra diprioritaskan.',
      sheet: 'manpowerInternal + manpowerMitra',
      getDetail: () => [
        { label: 'Total Manpower Terdata', value: (window.allManpowerList || []).length.toLocaleString('id-ID'), note: 'ID unik + identitas Nama/Perusahaan inferensi' },
        { label: 'Cakupan Departemen', value: `${new Set((window.allManpowerList || []).map(row => getManpowerDeptMeta(row.department).key)).size.toLocaleString('id-ID')} Departemen`, note: 'Dihitung dari personel konsolidasi' },
        { label: 'Sumber Data', value: 'manpowerInternal + manpowerMitra', note: 'ID duplikat lintas sheet dihitung sekali' }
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
  const BASELINE = 48.0;   // ambang baseline kepatuhan (%) - SATU-SATUNYA tempat mengubahnya;
                           // semua teks, bar, dan garis grafik mengikuti nilai ini
  const SHEET_KEYS = ['trainingRealization', 'trainingBudget', 'manpowerInternal', 'manpowerMitra', 'competencyList', 'heRecord',
                      'jobStandards', 'jobCompetencyStandards', 'assessmentResults', 'simulatorResults', 'trainerActivity', 'summary', 'schedule'];
  const IDB_NAME = 'pani_dashboard', IDB_STORE = 'cache', CACHE_KEY = 'payloads_v7';

  // Pembersihan & Pemformatan Nilai Mata Uang & Angka
  function bersihkanRupiah(str) {
    if (typeof str === 'number') return str;
    if (!str) return 0;
    let t = str.toString().replace(/Rp|idr/gi, '').replace(/\s/g, '').trim();
    const negative = /^\(.*\)$/.test(t);
    t = t.replace(/[()]/g, '').replace(/'/g, '');
    if (!t) return 0;

    let normalized;
    if (t.includes(',') && t.includes('.')) {
      normalized = t.lastIndexOf(',') > t.lastIndexOf('.')
        ? t.replace(/\./g, '').replace(',', '.')
        : t.replace(/,/g, '');
    } else if (t.includes(',')) {
      const parts = t.split(',');
      normalized = parts.length === 2 && /^\d{1,2}$/.test(parts[1])
        ? parts[0].replace(/\D/g, '') + '.' + parts[1]
        : t.replace(/\D/g, '');
    } else if (t.includes('.')) {
      const parts = t.split('.');
      normalized = parts.length === 2 && /^\d{1,2}$/.test(parts[1])
        ? parts[0].replace(/\D/g, '') + '.' + parts[1]
        : t.replace(/\D/g, '');
    } else {
      normalized = t.replace(/[^\d.-]/g, '');
    }

    const value = parseFloat(normalized);
    if (!Number.isFinite(value)) return 0;
    return negative ? -value : value;
  }

  function formatIDR(num) {
    return 'Rp' + Math.round(Number(num) || 0).toLocaleString('id-ID');
  }

  function formatShortMillion(num) {
    if (num >= 1e9) return 'Rp' + (num / 1e9).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + ' M';
    if (num >= 1e6) return 'Rp' + Math.round(num / 1e6).toLocaleString('id-ID') + ' Jt';
    return formatIDR(num);
  }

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

  function matchDepartment(rawDept) {
    if (!rawDept) return null;
    const clean = String(rawDept).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    if (DEPT_MATCH_IGNORED.has(clean)) return null;

    // Pass 1: Cocok persis dengan key, name, shortName, atau alias
    for (const d of DEPT_DEFINITIONS) {
      if (getDeptCandidates(d).includes(clean)) return d;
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
    if (bestMatch) return bestMatch;

    // Pass 3: Cadangan sub-frasa multi-kata atau bentuk tunggal/jamak yang aman (menghindari kecocokan substring pendek seperti "IT" -> "pit")
    const words = clean.split(/[^a-z0-9]+/).filter(Boolean);
    if (words.length >= 2 && clean.length >= 8 && !words.every(w => DEPT_GENERIC_WORDS.has(w))) {
      for (const d of DEPT_DEFINITIONS) {
        for (const cand of getDeptCandidates(d)) {
          if (hasDeptPhrase(cand, clean) || cand === `${clean}s` || clean === `${cand}s`) {
            return d;
          }
        }
      }
    }
    return null;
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
  const years = Array.from(yearsSet).sort((a, b) => Number(b) - Number(a));
  const activeYear = (selectedYear && years.includes(selectedYear)) ? selectedYear : currentYear;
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
  if (!['refresh', 'training', 'assessment'].includes(tab)) return;
  activeOperatorSubTab = tab;
  ['refresh', 'training', 'assessment'].forEach(key => {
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

  // Populate Tahun dari seluruh heRecordAllRows + tahun berjalan
  const yearSet = new Set([curYear]);
  (heRecordAllRows || []).forEach(r => {
    const b = heRowDateBounds(r);
    if (!b) return;
    yearSet.add(String(b.min.getFullYear()));
    yearSet.add(String(b.max.getFullYear()));
  });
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

  // Sinkronkan add-on Jatuh Tempo Refresher Operator agar ikut menyesuaikan Master Filter
  try { window.dispatchEvent(new Event('he:filtered')); } catch (e) {}

  // Pastikan state sub-tab aktif sinkron
  switchOperatorSubTab(activeOperatorSubTab);
}
window.getHeMasterFilteredRows = function () {
  return heRecordAllRows.length || heMasterFilterIsActive() ? heRecordFilteredRows : null;
};
window.onHeMasterYmdChange = function () {
  heMasterFilter.year = document.getElementById('he-mf-year')?.value || 'ALL';
  heMasterFilter.month = document.getElementById('he-mf-month')?.value || 'ALL';
  heMasterFilter.day = document.getElementById('he-mf-day')?.value || 'ALL';
  heMasterFilter.dateFrom = '';
  heMasterFilter.dateTo = '';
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
    unitMap.set(u, (unitMap.get(u) || 0) + 1);

    const tr = heCleanText(r.trainerName);
    if (tr) {
      const tro = trainerMap.get(tr) || { count: 0, hours: 0 };
      tro.count++; tro.hours += hrs; trainerMap.set(tr, tro);
    }

    const co = heCleanText(r.company) || heCleanText(r.departmentGroup) || 'Lainnya';
    companyMap.set(co, (companyMap.get(co) || 0) + 1);
  });

  const sortedTypes = Array.from(typeMap.entries()).sort((a, b) => b[1].count - a[1].count);
  const sortedUnits = Array.from(unitMap.entries()).sort((a, b) => b[1] - a[1]);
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
    sortedUnits.slice(0, 10).map(([label, value]) => ({ label, value })),
    trainRows.length,
    (_, i) => i === 0 ? 'bg-primary text-on-primary' : 'bg-surface-tint text-on-primary'
  );

  setTxt('he-train-trainer-total', `${sortedTrainers.length} Trainer`);
  heRenderHorizontalBars(
    'he-train-trainer-bars',
    sortedTrainers.slice(0, 8).map(([label, o]) => ({ label, value: o.count, hours: o.hours })),
    trainRows.length,
    'bg-secondary text-on-secondary',
    item => item.hours > 0 ? `${item.hours.toLocaleString('id-ID', { maximumFractionDigits: 1 })} jam` : `${item.value} sesi`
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
    trainRows, heTrainTimelineYear, 'setHeTrainTimelineYear', 'Training HE', '#2B6CB0', true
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
    heTrainAllData, heTrainTimelineYear, 'setHeTrainTimelineYear', 'Training HE', '#2B6CB0', true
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
    tbody.innerHTML = '<tr><td colspan="14" class="text-center py-6 text-on-surface-variant">Belum ada data Training HE yang sesuai filter.</td></tr>';
    return;
  }
  tbody.innerHTML = pageRows.map((r, idx) => {
    const hrs = parseHeHours(r.durationHours);
    const hrsTxt = hrs > 0 ? hrs.toLocaleString('id-ID', { maximumFractionDigits: 1 }) : (heCleanText(r.durationHours) || '—');
    return `<tr class="hover:bg-surface-container-low transition-colors">
      <td class="py-2 px-3 font-mono text-on-surface-variant">${startIdx + idx + 1}</td>
      <td class="py-2 px-3 font-medium text-on-surface">${escHtml(heCleanText(r.employeeName) || '—')}</td>
      <td class="py-2 px-3 font-mono text-on-surface-variant">${escHtml(heCleanText(r.employeeId) || '—')}</td>
      <td class="py-2 px-3 text-on-surface-variant">${escHtml(heCleanText(r.position) || '—')}</td>
      <td class="py-2 px-3 text-on-surface">${escHtml(heCleanText(r.company) || '—')}</td>
      <td class="py-2 px-3 text-on-surface-variant">${escHtml(heCleanText(r.departmentGroup) || '—')}</td>
      <td class="py-2 px-3"><span class="px-2 py-0.5 rounded bg-secondary-fixed text-on-secondary-fixed font-label-sm font-medium">${escHtml(heCleanText(r.trainingType) || '—')}</span></td>
      <td class="py-2 px-3 font-semibold text-secondary">${escHtml(heCleanText(r.unitName) || '—')}</td>
      <td class="py-2 px-3 font-mono text-on-surface-variant">${escHtml(heFormatShortDate(r.startDate))}</td>
      <td class="py-2 px-3 font-mono text-on-surface-variant">${escHtml(heFormatShortDate(r.endDate))}</td>
      <td class="py-2 px-3 font-mono text-right text-on-surface">${escHtml(hrsTxt)}</td>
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

    const u = heCleanText(r.unitName) || 'Lainnya';
    const uo = unitMap.get(u) || { total: 0, pass: 0, eval: 0 };
    uo.total++;
    if (evalRes === 'pass') { uo.pass++; uo.eval++; }
    else if (evalRes === 'fail') { uo.eval++; }
    unitMap.set(u, uo);

    const co = heCleanText(r.company) || heCleanText(r.departmentGroup) || 'Lainnya';
    companyMap.set(co, (companyMap.get(co) || 0) + 1);

    const tr = heCleanText(r.trainerName);
    if (tr) trainerMap.set(tr, (trainerMap.get(tr) || 0) + 1);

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
  const sortedTrainers = Array.from(trainerMap.entries()).sort((a, b) => b[1] - a[1]);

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
    sortedUnits.slice(0, 10).map(([label, o]) => ({ label, value: o.total, pass: o.pass })),
    assessRows.length,
    (_, i) => i === 0 ? 'bg-primary text-on-primary' : 'bg-secondary text-on-secondary',
    item => `${item.pass} lulus`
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
    sortedTrainers.slice(0, 5).map(([label, value]) => ({ label, value })),
    assessRows.length,
    'bg-secondary text-on-secondary',
    item => `${item.value} uji`
  );

  heAssessTimelineYear = heRenderMonthlyLineSvg(
    'he-assess-timeline-chart', 'he-assess-timeline-title', 'he-assess-timeline-subtitle', 'he-assess-timeline-year',
    assessRows, heAssessTimelineYear, 'setHeAssessTimelineYear', 'Assessment HE', '#65A34E', false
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
    heAssessAllData, heAssessTimelineYear, 'setHeAssessTimelineYear', 'Assessment HE', '#65A34E', false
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
    tbody.innerHTML = '<tr><td colspan="13" class="text-center py-6 text-on-surface-variant">Belum ada data Assessment HE yang sesuai filter.</td></tr>';
    return;
  }
  tbody.innerHTML = pageRows.map((r, idx) => {
    const ak = heCleanText(r.assessmentKimper) || '—';
    const sk = heCleanText(r.statusKimper) || '—';
    const ev = heEvalPassStatus(r);
    const akBadge = ak === '—' ? '<span class="text-on-surface-variant">—</span>'
      : ev === 'pass' ? `<span class="px-2 py-0.5 rounded bg-surface-container-low text-on-tertiary-container border border-tertiary-fixed font-label-sm font-semibold">${escHtml(ak)}</span>`
      : ev === 'fail' ? `<span class="px-2 py-0.5 rounded bg-error-container text-on-error-container font-label-sm font-semibold">${escHtml(ak)}</span>`
      : `<span class="px-2 py-0.5 rounded bg-surface-container text-on-surface font-label-sm">${escHtml(ak)}</span>`;
    const skBadge = sk === '—' ? '<span class="text-on-surface-variant">—</span>'
      : heIsKimperActive(sk) ? `<span class="px-2 py-0.5 rounded bg-secondary-fixed text-on-secondary-fixed font-label-sm font-semibold">${escHtml(sk)}</span>`
      : `<span class="px-2 py-0.5 rounded bg-surface-container text-on-surface-variant font-label-sm">${escHtml(sk)}</span>`;
    return `<tr class="hover:bg-surface-container-low transition-colors">
      <td class="py-2 px-3 font-mono text-on-surface-variant">${startIdx + idx + 1}</td>
      <td class="py-2 px-3 font-medium text-on-surface">${escHtml(heCleanText(r.employeeName) || '—')}</td>
      <td class="py-2 px-3 font-mono text-on-surface-variant">${escHtml(heCleanText(r.employeeId) || '—')}</td>
      <td class="py-2 px-3 text-on-surface-variant">${escHtml(heCleanText(r.position) || '—')}</td>
      <td class="py-2 px-3 text-on-surface">${escHtml(heCleanText(r.company) || '—')}</td>
      <td class="py-2 px-3 text-on-surface-variant">${escHtml(heCleanText(r.departmentGroup) || '—')}</td>
      <td class="py-2 px-3 font-semibold text-secondary">${escHtml(heCleanText(r.unitName) || '—')}</td>
      <td class="py-2 px-3 font-mono text-on-surface-variant">${escHtml(heFormatDateRange(r))}</td>
      <td class="py-2 px-3">${akBadge}</td>
      <td class="py-2 px-3">${skBadge}</td>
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
    pieBody = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#E2E8F0"/><text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="${fontFam}" font-size="14" font-weight="600" fill="#64748B">—</text>`;
  } else if (done === total) {
    pieBody = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#65A34E"><title>${escHtml(title)} — Completed: ${done.toLocaleString('id-ID')} (100%)</title></circle>`
      + `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="${fontFam}" font-size="12" font-weight="700" fill="#FFFFFF">${escHtml(doneTxt)}</text>`;
  } else if (pending === total) {
    pieBody = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#C81414"><title>${escHtml(title)} — Not Yet: ${pending.toLocaleString('id-ID')} (100%)</title></circle>`
      + `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="${fontFam}" font-size="12" font-weight="700" fill="#FFFFFF">${escHtml(pendTxt)}</text>`;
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
      ? `<text x="${(cx + lr * Math.cos(midDone)).toFixed(1)}" y="${(cy + lr * Math.sin(midDone)).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${fontFam}" font-size="11.5" font-weight="700" fill="#FFFFFF" pointer-events="none">${escHtml(doneTxt)}</text>`
      : '';
    const lblPend = (1 - fDone) >= 0.08
      ? `<text x="${(cx + lr * Math.cos(midPend)).toFixed(1)}" y="${(cy + lr * Math.sin(midPend)).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${fontFam}" font-size="11.5" font-weight="700" fill="#FFFFFF" pointer-events="none">${escHtml(pendTxt)}</text>`
      : '';

    pieBody = `<path d="${pDone}" fill="#65A34E" stroke="#FFFFFF" stroke-width="1"><title>Completed: ${done.toLocaleString('id-ID')} (${donePct.toFixed(1)}%)</title></path>`
      + `<path d="${pPend}" fill="#C81414" stroke="#FFFFFF" stroke-width="1"><title>Not Yet: ${pending.toLocaleString('id-ID')} (${pendPct.toFixed(1)}%)</title></path>`
      + lblDone + lblPend;
  }

  const lx = 156;
  return `<div class="rounded-lg border border-surface-container bg-surface-container-low/40 p-3 flex flex-col items-center">
    <span class="font-body-sm text-body-sm font-semibold text-on-surface text-center mb-1">${escHtml(title)}</span>
    <svg viewBox="0 0 264 166" class="w-full max-w-[280px] h-auto" role="img" aria-label="${escHtml(title)}" xmlns="http://www.w3.org/2000/svg">
      ${pieBody}
      <circle cx="${lx}" cy="58" r="5" fill="#65A34E"/>
      <text x="${lx + 10}" y="58" dominant-baseline="central" font-family="${fontFam}" font-size="11" font-weight="600" fill="#0F172A">Completed</text>
      <text x="${lx + 10}" y="73" dominant-baseline="central" font-family="${fontFam}" font-size="10.5" fill="#475569">${done.toLocaleString('id-ID')} (${donePct.toFixed(1)}%)</text>
      <circle cx="${lx}" cy="98" r="5" fill="#C81414"/>
      <text x="${lx + 10}" y="98" dominant-baseline="central" font-family="${fontFam}" font-size="11" font-weight="600" fill="#0F172A">Not Yet</text>
      <text x="${lx + 10}" y="113" dominant-baseline="central" font-family="${fontFam}" font-size="10.5" fill="#475569">${pending.toLocaleString('id-ID')} (${pendPct.toFixed(1)}%)</text>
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
    svg += `<text x="${ml - 8}" y="${yCenter.toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${fontFam}" font-size="11" fill="#1E293B">${escHtml(shortName)}</text>`;
    svg += `<path d="${d}" fill="#2F528F"/>`;
    svg += `<text x="${(ml + w + 6).toFixed(1)}" y="${yCenter.toFixed(1)}" dominant-baseline="central" font-family="${fontFam}" font-size="10.5" font-weight="600" fill="#27477A">${item.count.toLocaleString('id-ID')}</text>`;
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
  const years = Array.from(yearsSet).sort((a, b) => Number(b) - Number(a));
  if (!opTimelineYear || !years.includes(opTimelineYear)) opTimelineYear = currentYear;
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
  svg += `<path d="${pathD}" fill="none" stroke="#2B6CB0" stroke-width="2.5" stroke-linecap="round"/>`;

  pts.forEach(p => {
    const px = p.x.toFixed(1), py = p.y.toFixed(1);
    const lblY = Math.max(mt - 6, p.y - 14).toFixed(1);
    svg += `<g><title>${escHtml(p.month)} ${escHtml(opTimelineYear)}: ${p.v.toLocaleString('id-ID')} operator</title>`;
    svg += `<line x1="${px}" x2="${px}" y1="${(p.y - 3).toFixed(1)}" y2="${(p.y - 10).toFixed(1)}" stroke="#CBD5E1" stroke-width="1"/>`;
    svg += `<circle cx="${px}" cy="${py}" r="3.5" fill="#2B6CB0" stroke="#FFFFFF" stroke-width="1.5"/>`;
    svg += `<text x="${px}" y="${lblY}" text-anchor="middle" font-family="${fontFam}" font-size="12" font-weight="600" fill="#2B6CB0">${p.v.toLocaleString('id-ID')}</text>`;
    svg += `<text x="${px}" y="${(baseY + 20).toFixed(1)}" text-anchor="middle" font-family="${fontFam}" font-size="11" fill="#1E293B">${escHtml(p.month)} ${escHtml(opTimelineYear)}</text>`;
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
    tbody.innerHTML = `<tr><td colspan="12" class="text-center py-6 text-on-surface-variant">Tidak ada data operator yang sesuai filter.</td></tr>`;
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

    return `
      <tr class="hover:bg-surface-container-low transition-colors">
        <td class="py-2 px-3 font-mono text-on-surface-variant">${startIdx + idx + 1}</td>
        <td class="py-2 px-3 font-medium text-on-surface">${escHtml(heCleanText(op.employeeName) || '—')}</td>
        <td class="py-2 px-3 font-mono text-on-surface-variant">${escHtml(heCleanText(op.employeeId) || '—')}</td>
        <td class="py-2 px-3 text-on-surface-variant">${escHtml(heCleanText(op.position) || '—')}</td>
        <td class="py-2 px-3 text-on-surface">${escHtml(heCleanText(op.company) || '—')}</td>
        <td class="py-2 px-3 font-semibold text-secondary">${escHtml(heCleanText(op.unitName || op.unitModel) || '—')}</td>
        <td class="py-2 px-3 text-on-surface-variant">${escHtml(heCleanText(op.departmentGroup || op.section) || '—')}</td>
        <td class="py-2 px-3 font-mono text-on-surface-variant">${escHtml(heFormatDateRange(op))}</td>
        <td class="py-2 px-3 font-mono text-right text-on-surface">${escHtml(hrsTxt)}</td>
        <td class="py-2 px-3">${badge}</td>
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

function normalizeManpowerIdentityValue(value) {
  return String(value == null ? '' : value).trim().toLowerCase().replace(/\s+/g, ' ');
}

function getManpowerSourceIdentity(row) {
  const id = String(row.employeeId || row.id || '').trim().toUpperCase();
  const genericIds = ['-', '0', 'N/A', 'TBA', 'NONE'];
  if (id && !genericIds.includes(id)) return { key: `id:${id}`, type: 'id' };

  const name = normalizeManpowerIdentityValue(row.employeeName || row.name);
  const company = normalizeManpowerIdentityValue(row.company);
  const placeholders = ['', '-', '0', 'n/a', 'tba', 'none'];
  if (placeholders.includes(name) || placeholders.includes(company)) return null;
  return { key: `name-company:${name}|${company}`, type: 'name-company' };
}

function normalizeManpowerSourceRows(rows, entity, source) {
  const grouped = new Map();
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

    const record = { ...m, entity, manpowerSource: source };
    const id = String(record.employeeId || record.id || '').trim().toUpperCase();
    const isGeneric = !id || ['-', '0', 'N/A', 'TBA', 'NONE'].includes(id);
    if (isGeneric) {
      missingIdCount++;
      const identity = getManpowerSourceIdentity(record);
      if (!identity) {
        unresolvedIdentityCount++;
        return;
      }
      record.manpowerIdentityType = 'name-company';
      if (!grouped.has(identity.key)) grouped.set(identity.key, { record, departments: new Set(), positions: new Set(), companies: new Set() });
    } else {
      const identityKey = `id:${id}`;
      if (!grouped.has(identityKey)) grouped.set(identityKey, { record, departments: new Set(), positions: new Set(), companies: new Set() });
      else {
        duplicateIdRowCount++;
        duplicateIdGroups.add(identityKey);
      }
    }

    const identity = getManpowerSourceIdentity(record);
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

  let departmentConflictCount = 0;
  let positionConflictCount = 0;
  const uniqueRows = Array.from(grouped.values()).map(group => {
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
    merged.entity = 'Labour Supply';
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
  const source = (m.manpowerSource || '').toString().toLowerCase();
  if (source === 'mitra') return true;
  if (source === 'internal') return false;

  const comp = (m.company || '').toString().toLowerCase();
  const ent = (m.entity || '').toString().toLowerCase();
  const id = (m.employeeId || m.id || '').toString().toUpperCase();

  if (comp.includes('sangati') || comp.includes('elabram') || comp.includes('labour') || comp.includes('supply') || comp.includes('mitra')) return true;
  if (comp.includes('gorontalo') || comp.includes('puncak') || comp.includes('gsm') || comp.includes('pets') || comp.includes('merdeka') || comp.includes('pbt') || comp.includes('pani') || comp.includes('panua') || comp.includes('mms') || comp.includes('mmi') || comp.includes('mmn') || comp.includes('pin')) return false;

  if (id.startsWith('SANGATI') || id.startsWith('ELABRAM') || id.startsWith('EL-CV') || id.startsWith('LS-')) return true;
  if (id.startsWith('GSM') || id.startsWith('PETS') || id.startsWith('MDKA') || id.startsWith('PBT')) return false;

  if (ent.includes('labour') || ent.includes('supply') || ent.includes('mitra') || ent.includes('sangati')) return true;
  if (ent.includes('organik') || ent.includes('mdka') || ent.includes('internal')) return false;
  return false;
};

function renderManpowerDemographicsDashboard(manpower, internalManpower, mitraManpower) {
  if (Array.isArray(manpower)) window.allManpowerList = manpower;
  if (Array.isArray(internalManpower)) window.internalManpowerList = internalManpower;
  if (Array.isArray(mitraManpower)) window.mitraManpowerList = mitraManpower;

  // Fallback hanya untuk pemanggil lama yang belum mengirim daftar sumber terpisah.
  if (!Array.isArray(internalManpower) && !Array.isArray(mitraManpower)) {
    window.internalManpowerList = (window.allManpowerList || []).filter(m => !window.isLabourSupplyMitra(m));
    window.mitraManpowerList = (window.allManpowerList || []).filter(m => window.isLabourSupplyMitra(m));
  }

  // Update badge count pada tombol sub-tab
  const bInt = document.getElementById('mp-tab-badge-internal');
  const bMit = document.getElementById('mp-tab-badge-mitra');
  const bAll = document.getElementById('mp-tab-badge-all');
  if (bInt) bInt.textContent = (window.internalManpowerList.length).toLocaleString('id-ID');
  if (bMit) bMit.textContent = (window.mitraManpowerList.length).toLocaleString('id-ID');
  if (bAll) bAll.textContent = (window.allManpowerList.length).toLocaleString('id-ID');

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
  let targetList = [];
  if (subTabKey === 'internal') {
    targetList = window.internalManpowerList || [];
  } else if (subTabKey === 'mitra') {
    targetList = window.mitraManpowerList || [];
  } else {
    targetList = window.allManpowerList || [];
  }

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
  if (elBanner) {
    if (subTabKey === 'internal') {
      elBanner.textContent = `${totalMp.toLocaleString('id-ID')} Internal • Sheet Manpower Internal • ${deptCountNum} Departemen${sourceQualityNote}`;
    } else if (subTabKey === 'mitra') {
      elBanner.textContent = `${totalMp.toLocaleString('id-ID')} Mitra • Sheet Mitra / External • ${deptCountNum} Departemen${sourceQualityNote}`;
    } else {
      const overlap = window.manpowerSourceOverlapCount || 0;
      const nameCompanyOverlap = window.manpowerSourceNameOverlapCount || 0;
      elBanner.textContent = `${totalMp.toLocaleString('id-ID')} Total unik • ${overlap.toLocaleString('id-ID')} ID dan ${nameCompanyOverlap.toLocaleString('id-ID')} pasangan Nama+Perusahaan cocok lintas sheet (dihitung sekali; Mitra diprioritaskan)${sourceQualityNote}`;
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
          <td colspan="9" class="py-8 text-center text-on-surface-variant font-mono text-xs">
            ${totalFiltered === 0 && (query || deptFilter) ? 'Tidak ditemukan personel dengan filter/pencarian yang dipilih.' : 'Belum ada data personel terdaftar. Klik "Refresh Data" di pojok kanan atas untuk memuat data live.'}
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
        const isLs = window.isLabourSupplyMitra ? window.isLabourSupplyMitra(m) : ((m.entity || '').toString().toLowerCase().includes('labour'));
        const entBadge = isLs
          ? '<span class="inline-flex items-center px-2 py-0.5 rounded text-[12px] font-medium bg-secondary-fixed text-on-secondary-fixed">Mitra</span>'
          : '<span class="inline-flex items-center px-2 py-0.5 rounded text-[12px] font-medium bg-tertiary-fixed text-on-tertiary-fixed font-semibold">Internal</span>';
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
            </td>
            <td class="py-2.5 px-3 font-medium text-on-surface">${escHtml(empName)}</td>
            <td class="py-2.5 px-3 text-on-surface-variant">${escHtml(pos)}</td>
            <td class="py-2.5 px-3 font-medium text-on-surface">${escHtml(dept)}</td>
            <td class="py-2.5 px-3 text-on-surface-variant text-xs">${escHtml(lvl)}</td>
            <td class="py-2.5 px-3 text-on-surface-variant text-xs">${escHtml(comp)}</td>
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
  renderManpowerRosterTable();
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
  if (elPendingShare) {
    const pendPct = totalTarget > 0 ? ((pending / totalTarget) * 100).toFixed(1) : '0.0';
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
    const pendPct = totalTarget > 0 ? (100 - parseFloat(rate)).toFixed(1) : '0.0';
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
  const manpowerChart = document.getElementById('summary-manpower-chart');
  if (manpowerChart) {
    if (!activeManpower.length) {
      manpowerChart.innerHTML = '<p class="py-4 text-center font-body-sm text-body-sm text-on-surface-variant">Data manpower aktif belum tersedia.</p>';
    } else {
      const maxTotal = Math.max(...topDepartments.map(item => item.total), 1);
      manpowerChart.innerHTML = topDepartments.map(item => {
        const totalWidth = (item.total / maxTotal) * 100;
        const internalWidth = item.total ? (item.internal / item.total) * totalWidth : 0;
        const mitraWidth = item.total ? (item.mitra / item.total) * totalWidth : 0;
        const share = (item.total / activeManpower.length) * 100;
        return `<div class="grid grid-cols-[minmax(9rem,14rem)_1fr_auto] items-center gap-x-3 font-body-sm text-body-sm" title="${escHtml(item.name)}: ${formatCount(item.total)} personel">
          <span class="truncate font-medium text-on-surface" title="${escHtml(item.name)}">${escHtml(item.name)}</span>
          <div class="h-5 overflow-hidden rounded bg-surface-container-high" role="progressbar" aria-label="${escHtml(item.name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${share.toFixed(1)}">
            <div class="flex h-full overflow-hidden rounded" style="width:${totalWidth.toFixed(1)}%">
              <div class="h-full shrink-0 bg-primary" style="width:${(internalWidth / totalWidth * 100 || 0).toFixed(1)}%"></div>
              <div class="h-full shrink-0 bg-secondary" style="width:${(mitraWidth / totalWidth * 100 || 0).toFixed(1)}%"></div>
            </div>
          </div>
          <span class="w-16 text-right font-mono text-label-sm text-on-surface">${formatCount(item.total)}</span>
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
  const safetyChart = document.getElementById('summary-safety-chart');
  if (safetyChart) {
    safetyChart.innerHTML = safetyRows.map(row => {
      const percent = row.target ? (row.done / row.target) * 100 : 0;
      const color = percent >= 75 ? 'bg-on-tertiary-container' : (percent >= 50 ? 'bg-yellow-500' : (percent >= 35 ? 'bg-orange-500' : 'bg-error'));
      const rateTextClass = percent >= 75 ? 'text-on-tertiary-container' : (percent >= 50 ? 'text-yellow-700' : (percent >= 35 ? 'text-orange-700' : 'text-error'));
      return `<div class="grid grid-cols-[minmax(12rem,24rem)_1fr_auto] items-center gap-x-3 font-body-sm text-body-sm" title="${escHtml(row.title)}: ${formatCount(row.done)} selesai dari ${formatCount(row.target)} wajib">
        <span class="leading-tight text-on-surface break-words" title="${escHtml(row.title)}">${escHtml(row.title)}</span>
        <div class="h-2.5 overflow-hidden rounded-full bg-surface-container-high" role="progressbar" aria-label="${escHtml(row.title)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent.toFixed(1)}">
          <div class="h-full rounded-full ${color}" style="width:${Math.min(100, percent).toFixed(1)}%"></div>
        </div>
        <span class="w-12 text-right font-mono text-label-sm font-semibold ${rateTextClass}">${percent.toFixed(1)}%</span>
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

  // KPI Anggaran untuk Ringkasan Eksekutif (diselaraskan dengan Panel Budget: sum hoCost + tahun dominan)
  const budgetRows = Array.isArray(source.trainingBudget) ? source.trainingBudget : [];
  let totalBudgetHo = 0;
  const budgetYearCounts = {};
  budgetRows.forEach(b => {
    const raw = b.hoCost;
    totalBudgetHo += typeof bersihkanRupiah === 'function' ? bersihkanRupiah(raw) : (Number(String(raw || 0).replace(/[^\d.-]/g, '')) || 0);
    const y = String(b.year || '').trim();
    if (/^\d{4}$/.test(y)) budgetYearCounts[y] = (budgetYearCounts[y] || 0) + 1;
  });
  const topBudgetYear = Object.entries(budgetYearCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
  if (budgetRows.length) {
    const budgetMiliar = totalBudgetHo / 1e9;
    const budgetJuta = totalBudgetHo / 1e6;
    const budgetText = budgetMiliar >= 1
      ? `Rp${budgetMiliar.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} M`
      : `Rp${budgetJuta.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} Jt`;
    setText('summary-budget-kpi', budgetText);
    setText('summary-budget-kpi-detail', `${formatCount(budgetRows.length)} program terencana${topBudgetYear ? ` • TA ${topBudgetYear}` : ''}`);
  } else {
    setText('summary-budget-kpi', '—');
    setText('summary-budget-kpi-detail', 'Menunggu data anggaran.');
  }

  // KPI Aktivitas Trainer untuk Ringkasan Eksekutif
  const trainerRows = Array.isArray(source.trainerActivity) ? source.trainerActivity : [];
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
  if (trainerRows.length) {
    setText('summary-trainer-kpi', `${formatCount(trainerRows.length)} sesi`);
    setText('summary-trainer-kpi-detail', `${formatCount(trainerNames.size)} trainer • ${totalTrainerHours > 0 ? `${thFmt(totalTrainerHours)} jam` : 'tercatat'}`);
  } else {
    setText('summary-trainer-kpi', '—');
    setText('summary-trainer-kpi-detail', 'Menunggu data trainer.');
  }

  renderSummaryScheduleTimeline(scheduleRows);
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
  if (!validTraining.length) {
    setText('summary-schedule-current-period', '0 training');
    setText('summary-schedule-range', 'Belum tersedia');
    if (chart) chart.innerHTML = '<p class="self-center py-8 font-body-sm text-body-sm text-on-surface-variant">Belum ada training dengan tanggal mulai yang valid.</p>';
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

  activeTrainingMatrixTab = ['safety', 'external', 'all'].includes(tab) ? tab : 'safety';
  const rateLegend = document.getElementById('training-matrix-rate-legend');
  if (rateLegend) rateLegend.classList.toggle('hidden', activeTrainingMatrixTab === 'external');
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
    ? 'bg-green-100 text-green-800'
    : value >= 50
      ? 'bg-yellow-100 text-yellow-900'
      : value >= 35
        ? 'bg-orange-100 text-orange-900'
        : 'bg-red-100 text-red-800';
  const completionRateBadge = value => value == null
    ? '—'
    : `<span class="inline-flex min-w-[4rem] justify-center rounded px-2 py-1 font-semibold ${completionRateClass(value)}">${value.toFixed(1)}%</span>`;
  const isExternalTab = activeTrainingMatrixTab === 'external';
  const showExtra = !isExternalTab && Boolean(showComplianceExtraColumns);
  const tmToggleWrap = document.getElementById('tm-extra-toggle-wrap');
  if (tmToggleWrap) tmToggleWrap.classList.toggle('hidden', isExternalTab);
  summary.className = `grid grid-cols-2 ${showExtra ? 'sm:grid-cols-3 lg:grid-cols-6' : 'sm:grid-cols-4'} gap-space-sm mt-space-md`;
  const headers = isExternalTab
    ? ['No', 'Kode Training', 'Judul Training', 'Executor', 'Category', 'Peserta-Kursus Rencana', 'Baris Realisasi', 'Belum Selesai', '% Selesai']
    : [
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
          { label: 'Selesai Lainnya', cls: 'text-right bg-[#e0e7ff] text-[#312e81]', title: 'Sudah selesai mengikuti pelatihan di luar target wajib tab ini (Non-Mandatory atau di luar JCS jabatan/level)' },
          { label: '% Lainnya', cls: 'text-right bg-[#e0e7ff] text-[#312e81]', title: 'Rumus: Selesai Lainnya ÷ (Total Wajib Ikut + Selesai Lainnya) × 100%' },
          { label: 'Total Selesai', cls: 'text-right bg-[#ccfbf1] text-[#115e59]', title: 'Gabungan Sudah Selesai Wajib + Selesai Lainnya' },
          { label: '% Total Selesai', cls: 'text-right bg-[#ccfbf1] text-[#115e59]', title: 'Rumus: Total Selesai ÷ (Total Wajib Ikut + Selesai Lainnya) × 100%' }
        ] : [])
      ];
  thead.innerHTML = '<tr>' + headers.map((header, index) => {
    if (typeof header === 'string') {
      return `<th scope="col" class="py-2 px-3 ${index > 4 ? 'text-right' : ''}">${header}</th>`;
    }
    return `<th scope="col" class="py-2 px-3 ${header.cls}"${header.title ? ` title="${escHtml(header.title)}"` : ''}>${header.label}</th>`;
  }).join('') + '</tr>';

  let rows = [];
  let totals = { target: 0, done: 0, pending: 0, extraDone: 0, actualDone: 0 };
  let summaryCards = [];
  if (isExternalTab) {
    const source = data || window.EXCEL_DATA || {};
    const budget = (source.trainingBudget || []).filter(row => String(row.type || '').trim().toLowerCase() === 'external');
    const realization = (source.trainingRealization || []).filter(row =>
      /external|eksternal/i.test(String(row.competencyType || '')) && isTrainingRealizationDone(row)
    );
    const normalize = value => String(value || '').replace(/\u00a0/g, ' ').trim().toLowerCase().replace(/\s+/g, ' ');
    const validId = value => {
      const id = String(value || '').trim().toUpperCase();
      return id && !['-', '0', 'N/A', 'NONE', 'TBA'].includes(id) ? id : '';
    };
    const groups = new Map();
    const plannedParticipantIds = new Set();
    budget.forEach(row => {
      const code = String(row.code || '').trim() || '-';
      const title = String(row.topicTitle || '').trim() || 'Judul belum tersedia';
      const key = normalize(code) + '|' + normalize(title);
      if (!groups.has(key)) groups.set(key, { code, title, categories: new Set(), targetIds: new Set(), matchedParticipantIds: new Set(), realizationRows: 0 });
      const group = groups.get(key);
      const category = String(row.category || '').trim();
      if (category) group.categories.add(category);
      const id = validId(row.employeeId);
      if (id) {
        group.targetIds.add(id);
        plannedParticipantIds.add(id);
      }
    });

    const groupsByTitle = new Map();
    groups.forEach(group => {
      const titleKey = normalize(group.title);
      if (!groupsByTitle.has(titleKey)) groupsByTitle.set(titleKey, []);
      groupsByTitle.get(titleKey).push(group);
    });
    let matchedRealizationRows = 0;
    const matchedCourseGroups = new Set();
    realization.forEach(row => {
      const matches = groupsByTitle.get(normalize(row.competencyTrainingTopic)) || [];
      if (matches.length !== 1) return;
      const group = matches[0];
      group.realizationRows++;
      matchedRealizationRows++;
      matchedCourseGroups.add(group);
      const id = validId(row.employeeId);
      if (id && group.targetIds.has(id)) group.matchedParticipantIds.add(id);
    });
    const matchedPlanParticipantIds = Array.from(matchedCourseGroups).reduce(
      (sum, group) => sum + group.matchedParticipantIds.size,
      0
    );

    rows = Array.from(groups.values()).sort((a, b) => a.title.localeCompare(b.title, 'id')).map((group, index) => ({
      no: index + 1,
      code: group.code,
      title: group.title,
      executor: 'External',
      category: Array.from(group.categories).sort().join(' / ') || '-',
      target: group.targetIds.size || null,
      done: group.realizationRows || null,
      pending: null,
      percent: null
    }));
    totals.target = rows.reduce((sum, row) => sum + (row.target || 0), 0);
    totals.done = rows.reduce((sum, row) => sum + (row.done || 0), 0);
    const uniqueCourses = rows.length;
    summaryCards = [
      summaryCard('Kursus External', formatCount(uniqueCourses)),
      summaryCard('Pendaftaran Peserta-Kursus', formatCount(totals.target)),
      summaryCard('Baris Realisasi Cocok Judul', formatCount(totals.done), 'text-on-tertiary-container'),
      summaryCard('Pending / Persentase', 'Tidak dihitung', 'text-on-surface-variant')
    ];
    const extScopeSuffix = getComplianceScopeSuffix();
    note.textContent = `${budget.length.toLocaleString('id-ID')} baris Anggaran bertipe External dikelompokkan menjadi ${uniqueCourses.toLocaleString('id-ID')} kursus. ${formatCount(totals.target)} pendaftaran peserta-kursus dihitung unik per kursus dari ${formatCount(plannedParticipantIds.size)} ID unik lintas kursus. ${matchedRealizationRows.toLocaleString('id-ID')} baris realisasi cocok judul pada ${matchedCourseGroups.size.toLocaleString('id-ID')} kursus; ${matchedPlanParticipantIds.toLocaleString('id-ID')} ID cocok dengan peserta rencana. Realisasi dihitung sebagai baris, bukan peserta tervalidasi, sehingga pending dan persentase tidak dihitung.`
      + (extScopeSuffix ? ` Catatan: filter (${extScopeSuffix.slice(3)}) hanya berlaku untuk tab Internal (Safety Mandatory & All).` : '');
    badge.textContent = 'Sumber: Anggaran External';
  } else {
    const liveMatrix = window.TRAINING_MATRIX_LIVE_ROWS?.[activeTrainingMatrixTab];
    rows = liveMatrix
      ? liveMatrix.rows.slice()
      : (activeTrainingMatrixTab === 'safety' ? TRAINING_MATRIX_INTERNAL.filter(row => row.safety) : TRAINING_MATRIX_INTERNAL.slice())
        .map(row => ({ ...row, target: null, done: null, pending: null, extraDone: 0, actualDone: 0, percent: null }));
    rows = rows.map(row => ({ ...row, executor: 'Internal' }));
    totals = rows.reduce((sum, row) => ({
      target: sum.target + (row.target || 0),
      done: sum.done + (row.done || 0),
      pending: sum.pending + (row.pending || 0),
      extraDone: sum.extraDone + (row.extraDone || 0),
      actualDone: sum.actualDone + (row.actualDone != null ? row.actualDone : ((row.done || 0) + (row.extraDone || 0)))
    }), { target: 0, done: 0, pending: 0, extraDone: 0, actualDone: 0 });
    const totalRates = calcComplianceRates(totals.target, totals.done, totals.extraDone, totals.actualDone);
    summaryCards = [
      summaryCard('% Selesai Wajib', formatCompliancePct(totalRates.mandatoryPct)),
      summaryCard('Sudah Selesai', formatCount(totals.done), 'text-on-tertiary-container'),
      summaryCard('Belum Selesai', formatCount(totals.pending), 'text-error'),
      summaryCard('Total Wajib Ikut', formatCount(totals.target)),
      ...(showExtra ? [
        summaryCard('Selesai Lainnya', `${formatCount(totals.extraDone)} <span class="text-sm font-semibold text-[#4338ca] ml-1">(${formatCompliancePct(totalRates.extraPct)})</span>`, 'text-[#3730a3]', 'bg-[#eef2ff] border border-[#c7d2fe]', 'text-[#312e81]'),
        summaryCard('Total Selesai Aktual', `${formatCount(totals.actualDone)} <span class="text-sm font-semibold text-[#0f766e] ml-1">(${formatCompliancePct(totalRates.actualPct)})</span>`, 'text-[#115e59]', 'bg-[#f0fdfa] border border-[#99f6e4]', 'text-[#134e4a]')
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
  const colSpanCount = isExternalTab ? 9 : (showExtra ? 13 : 9);
  tbody.innerHTML = pageRows.length
    ? pageRows.map(row => {
      const rowRates = calcComplianceRates(row.target, row.done, row.extraDone, row.actualDone);
      const extraCells = !showExtra ? '' : `
        <td class="py-2 px-3 text-right font-mono bg-[#eef2ff] text-[#3730a3] tabular-nums" title="Selesai Non-Mandatory / Di Luar JCS">${formatCount(row.extraDone || 0)}</td>
        <td class="py-2 px-3 text-right font-mono bg-[#eef2ff] text-[#3730a3] tabular-nums" title="% Lainnya = Selesai Lainnya ÷ (Total Wajib Ikut + Selesai Lainnya)">${formatCompliancePct(rowRates.extraPct)}</td>
        <td class="py-2 px-3 text-right font-mono font-semibold bg-[#f0fdfa] text-[#115e59] tabular-nums" title="Total Selesai Aktual = Sudah Selesai + Selesai Lainnya">${formatCount(rowRates.actualDone)}</td>
        <td class="py-2 px-3 text-right font-mono font-semibold bg-[#f0fdfa] text-[#115e59] tabular-nums" title="% Total Selesai = Total Selesai ÷ (Total Wajib Ikut + Selesai Lainnya)">${formatCompliancePct(rowRates.actualPct)}</td>`;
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
    : `Total (${rows.length} ${isExternalTab ? 'kursus' : 'training'})`;
  const footRates = calcComplianceRates(filteredTotals.target, filteredTotals.done, filteredTotals.extraDone, filteredTotals.actualDone);
  const footExtraCells = !showExtra ? '' : `
    <td class="py-2 px-3 text-right font-mono bg-[#e0e7ff] text-[#312e81] tabular-nums">${formatCount(filteredTotals.extraDone)}</td>
    <td class="py-2 px-3 text-right font-mono bg-[#e0e7ff] text-[#312e81] tabular-nums">${formatCompliancePct(footRates.extraPct)}</td>
    <td class="py-2 px-3 text-right font-mono font-semibold bg-[#ccfbf1] text-[#115e59] tabular-nums">${formatCount(filteredTotals.actualDone)}</td>
    <td class="py-2 px-3 text-right font-mono font-semibold bg-[#ccfbf1] text-[#115e59] tabular-nums">${formatCompliancePct(footRates.actualPct)}</td>`;
  tfoot.innerHTML = `<tr><td class="py-2 px-3" colspan="5">${totalLabel}</td>
    <td class="py-2 px-3 text-right">${formatCount(filteredTotals.target)}</td>
    <td class="py-2 px-3 text-right">${formatCount(filteredTotals.done)}</td>
    <td class="py-2 px-3 text-right">${isExternalTab ? '—' : formatCount(filteredTotals.pending)}</td>
    <td class="py-2 px-3 text-right">${isExternalTab ? '—' : completionRateBadge(footRates.mandatoryPct)}</td>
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
      const barColor = !has ? 'bg-outline' : (p >= 80.0 ? 'bg-on-tertiary-container' : (p >= 60.0 ? 'bg-secondary' : 'bg-error'));
      const diffClass = !has ? 'text-outline' : (above ? 'text-on-tertiary-container' : 'text-error');
      const diffSign = above ? '(+' + diff + '%)' : '(' + diff + '%)';
      return '<div class="flex flex-col gap-1">'
        + '<div class="flex items-center justify-between font-body-sm text-body-sm">'
        + '<span class="font-medium text-on-surface">' + (d.shortName || d.name) + '</span>'
        + '<span class="font-mono font-semibold text-on-surface">' + (has ? p.toFixed(1) + '%' : '—') + ' <span class="' + diffClass + ' text-label-sm">' + (has ? diffSign : 'Tanpa target') + '</span></span></div>'
        + '<div class="w-full h-3 rounded bg-surface-container overflow-hidden relative">'
        + (has ? '<div class="absolute top-0 bottom-0 w-0.5 bg-outline z-10" style="left:' + BASELINE + '%" title="Baseline ' + BASELINE.toFixed(1) + '%"></div>' : '')
        + '<div class="h-full ' + barColor + ' rounded transition-all duration-500" style="width: ' + Math.min(100, p) + '%;"></div></div></div>';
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
        ? '<td class="py-2.5 px-space-md text-center text-slate-400 font-bold text-xs" title="Tidak ada target modul terpetakan">-</td>'
        : (p >= 50.0
          ? '<td class="py-2.5 px-space-md text-center bg-[#ecfdf5] text-[#15803d] font-bold text-xs" title="Tingkat Kepatuhan Tinggi (≥ 50.0%)">High</td>'
          : (p >= 40.0
            ? '<td class="py-2.5 px-space-md text-center bg-[#fffbeb] text-[#b45309] font-bold text-xs" title="Tingkat Kepatuhan Sedang (40.0% – 49.9%)">Medium</td>'
            : '<td class="py-2.5 px-space-md text-center bg-[#fff1f2] text-[#e11d48] font-bold text-xs" title="Tingkat Kepatuhan Rendah (< 40.0%)">Low</td>'));
      const cell = (v, extraCls) => '<td class="py-2.5 px-space-md text-right font-mono font-medium ' + (extraCls || 'text-slate-800') + ' border-r border-slate-200">' + v + '</td>';
      return '<tr class="compliance-row hover:bg-slate-50 transition-colors border-b border-slate-200" data-category="' + d.cat + '" data-dept="' + (d.shortName || d.name).toLowerCase() + '" data-status="' + statusType + '" data-done="' + (s.done || 0) + '" data-pending="' + pending + '" data-total="' + (s.total || 0) + '" data-extra="' + extra + '" data-actual="' + actualDone + '">'
        + '<td class="py-2.5 px-space-md font-medium text-slate-800 border-r border-slate-200" title="Departemen: ' + d.name + '"><span class="dept-title">' + (d.shortName || d.name) + '</span></td>'
        + cell(fmt(s.done))
        + cell(fmt(pending))
        + cell(fmt(s.total))
        + cell(formatCompliancePct(rowRates.mandatoryPct))
        + extraCell(fmt(extra), 'bg-[#eef2ff] text-[#3730a3]')
        + extraCell(formatCompliancePct(rowRates.extraPct), 'bg-[#eef2ff] text-[#3730a3]')
        + extraCell(fmt(actualDone), 'bg-[#f0fdfa] text-[#115e59] font-semibold')
        + extraCell(formatCompliancePct(rowRates.actualPct), 'bg-[#f0fdfa] text-[#115e59] font-semibold')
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
      sharedRow = '<tr class="compliance-row hover:bg-slate-50 transition-colors border-b border-slate-200" data-category="support" data-dept="site shared & cross-divisional" data-status="' + sharedStatus + '" data-done="' + (shared.done || 0) + '" data-pending="' + (shared.pending || 0) + '" data-total="' + (shared.total || 0) + '" data-extra="' + shExtra + '" data-actual="' + shActual + '">'
        + '<td class="py-2.5 px-space-md font-medium border-r border-slate-200"><span class="dept-title">Site Shared & Cross-Divisional Modules</span></td>'
        + '<td class="py-2.5 px-space-md text-right font-mono font-medium border-r border-slate-200">' + fmt(shared.done) + '</td>'
        + '<td class="py-2.5 px-space-md text-right font-mono font-medium border-r border-slate-200">' + fmt(shared.pending) + '</td>'
        + '<td class="py-2.5 px-space-md text-right font-mono font-medium border-r border-slate-200">' + fmt(shared.total) + '</td>'
        + '<td class="py-2.5 px-space-md text-right font-mono font-medium border-r border-slate-200">' + formatCompliancePct(shRates.mandatoryPct) + '</td>'
        + extraCell(fmt(shExtra), 'bg-[#eef2ff] text-[#3730a3]')
        + extraCell(formatCompliancePct(shRates.extraPct), 'bg-[#eef2ff] text-[#3730a3]')
        + extraCell(fmt(shActual), 'bg-[#f0fdfa] text-[#115e59] font-semibold')
        + extraCell(formatCompliancePct(shRates.actualPct), 'bg-[#f0fdfa] text-[#115e59] font-semibold')
        + '<td class="py-2.5 px-space-md text-center bg-slate-100 text-slate-600 font-bold text-xs uppercase">Shared</td></tr>';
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

function renderCompletionTrend(tab) {
  const host = document.getElementById('completion-trend-chart');
  if (!host) return;
  const $ = id => document.getElementById(id);
  const fmtN = v => Number(v || 0).toLocaleString('id-ID');
  const label = tab === 'safety' ? 'Safety Mandatory' : (tab === 'all' ? 'All Internal Matrix' : 'External Training');
  if ($('completion-trend-title')) $('completion-trend-title').textContent = `${label} Completion Trend (Cumulative %)`;
  const sub = $('completion-trend-sub'), note = $('completion-trend-note');
  const message = text => { host.innerHTML = `<p class="py-10 text-center font-body-sm text-body-sm text-on-surface-variant">${text}</p>`; };
  if (tab === 'external') {
    if (sub) sub.textContent = '-';
    if (note) note.textContent = 'External: tren tidak dihitung karena realisasi belum dapat dipadankan ke peserta rencana.';
    message('Tren kumulatif tidak tersedia untuk External Training.');
    return;
  }
  const src = window.TRAINING_MATRIX_TREND && window.TRAINING_MATRIX_TREND[tab];
  if (!src) { message('Menunggu data live...'); return; }
  if (!src.target || !src.events.length) {
    if (sub) sub.textContent = '-';
    if (note) note.textContent = '';
    message('Belum ada realisasi selesai bertanggal untuk dihitung.');
    return;
  }
  const first = new Date(src.events[0]);
  const now = new Date();
  const lastMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  let cursor = new Date(first.getFullYear(), first.getMonth(), 1);
  const points = [];
  let k = 0;
  while (cursor <= lastMonth) {
    const monthEnd = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1).getTime();
    while (k < src.events.length && src.events[k] < monthEnd) k++;
    points.push({ date: new Date(cursor), count: k, pct: (k / src.target) * 100 });
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }
  const MAX_POINTS = 24;
  const trimmed = points.length > MAX_POINTS;
  const shown = trimmed ? points.slice(points.length - MAX_POINTS) : points;
  const n = shown.length;
  const W = 1000, H = 360, ml = 54, mr = 28, mt = 36, mb = 52;
  const iw = W - ml - mr, ih = H - mt - mb;
  const xAt = i => ml + (n === 1 ? iw / 2 : (i * iw) / (n - 1));
  const yAt = pct => mt + (1 - Math.max(0, Math.min(100, pct)) / 100) * ih;
  const mon = d => d.toLocaleDateString('id-ID', { month: 'short' }).replace('.', '');
  const monLabel = (p, i) => (i === 0 || p.date.getMonth() === 0) ? `${mon(p.date)} ${String(p.date.getFullYear()).slice(-2)}` : mon(p.date);
  const step = n > 26 ? 3 : (n > 14 ? 2 : 1);
  let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="${label} completion trend kumulatif per bulan" xmlns="http://www.w3.org/2000/svg">`;
  for (let g = 0; g <= 100; g += 20) {
    const y = yAt(g).toFixed(1);
    svg += `<line x1="${ml}" x2="${W - mr}" y1="${y}" y2="${y}" stroke="#D9DEE6" stroke-width="1"/>`;
    svg += `<text x="${ml - 8}" y="${y}" text-anchor="end" dominant-baseline="central" font-size="13" fill="#475569">${g}%</text>`;
  }
  svg += `<line x1="${ml}" x2="${ml}" y1="${mt}" y2="${mt + ih}" stroke="#94A3B8" stroke-width="1"/>`;
  svg += `<line x1="${ml}" x2="${W - mr}" y1="${mt + ih}" y2="${mt + ih}" stroke="#94A3B8" stroke-width="1"/>`;
  svg += `<polyline fill="none" stroke="#2F6EB5" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${shown.map((p, i) => `${xAt(i).toFixed(1)},${yAt(p.pct).toFixed(1)}`).join(' ')}"/>`;
  shown.forEach((p, i) => {
    const x = xAt(i).toFixed(1), y = yAt(p.pct).toFixed(1);
    const tip = `${p.date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}: ${p.pct.toFixed(1)}% (${fmtN(p.count)} dari ${fmtN(src.target)})`;
    svg += `<circle cx="${x}" cy="${y}" r="5" fill="#2F6EB5" stroke="#fff" stroke-width="1.5"><title>${tip}</title></circle>`;
    const showLabel = (i % step === 0) || i === n - 1;
    if (showLabel) {
      svg += `<text x="${x}" y="${(yAt(p.pct) - 12).toFixed(1)}" text-anchor="middle" font-size="14" fill="#0F172A">${Math.round(p.pct)}%</text>`;
      svg += `<text x="${x}" y="${mt + ih + 22}" text-anchor="middle" font-size="13" fill="#475569">${monLabel(p, i)}</text>`;
    }
  });
  svg += '</svg>';
  host.innerHTML = svg;
  const last = shown[n - 1];
  if (sub) sub.textContent = `${fmtN(last.count)} dari ${fmtN(src.target)} target peserta selesai • ${last.pct.toFixed(1)}% per ${last.date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}`;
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
  if (sub) sub.textContent = opts.isExternal
    ? `${fmtN(opts.target)} pendaftaran peserta-kursus`
    : `${fmtN(opts.done)} dari ${fmtN(opts.target)} target peserta`;
  const circDone = $('donut-completion-done'), circPend = $('donut-completion-pend');
  const lblDone = $('donut-completion-lbl-done'), lblPend = $('donut-completion-lbl-pend'), lblNone = $('donut-completion-lbl-none');
  const valDone = $('donut-completion-done-val'), valPend = $('donut-completion-pend-val'), note = $('donut-completion-note');
  const hasRate = !opts.isExternal && opts.target > 0;
  if (valDone) valDone.textContent = hasRate ? `${fmtN(opts.done)} (${opts.rate.toFixed(1)}%)` : fmtN(opts.done);
  if (valPend) valPend.textContent = hasRate ? `${fmtN(opts.pending)} (${(100 - opts.rate).toFixed(1)}%)` : '—';
  if (note) note.textContent = opts.isExternal
    ? 'External: persentase tidak dihitung karena realisasi belum dapat dipadankan ke peserta rencana.'
    : 'Mengikuti tab aktif Training Matrix.';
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
  const isExternal = tab === 'external';
  const isSafety = tab === 'safety';
  const target = totals.target || 0;
  const done = totals.done || 0;
  const pending = isExternal ? null : (totals.pending || 0);
  const rate = !isExternal && target > 0 ? (done / target) * 100 : null;
  const formatCount = value => Number(value || 0).toLocaleString('id-ID');
  const rateText = rate == null ? '—' : `${rate.toFixed(1)}%`;
  const restText = rate == null ? '—' : `${(100 - rate).toFixed(1)}%`;
  const setText = (id, value) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  };
  const waSuffix = !isExternal ? getComplianceScopeSuffix() : '';
  const tabLabel = isExternal ? 'External Training' : (isSafety ? 'Safety Mandatory' : 'All Internal Matrix');
  setText('compliance-banner-desc', isExternal
    ? `${rows.length.toLocaleString('id-ID')} kursus External • ${formatCount(target)} pendaftaran peserta-kursus • ${formatCount(done)} baris realisasi cocok judul; pending/% tidak dihitung`
    : `${tabLabel}${waSuffix} • ${rateText} selesai • ${formatCount(done)} / ${formatCount(target)} peserta`);
  setText('donut-safety-title', isExternal ? 'Status External Training' : `Status ${tabLabel}`);
  setText('compliance-mandatory-sub', isExternal
    ? `${formatCount(target)} pendaftaran peserta-kursus; ${formatCount(done)} baris realisasi cocok judul`
    : `${formatCount(target)} target peserta${waSuffix}`);
  setText('donut-safety-rate', rateText);
  setText('donut-safety-center-label', isExternal ? 'Tidak dihitung' : 'Selesai');
  setText('donut-safety-done', formatCount(done));
  setText('donut-safety-pend', pending == null ? '—' : formatCount(pending));
  setText('donut-safety-done-pct', isExternal ? 'Baris cocok judul' : `${rateText} dari target`);
  setText('donut-safety-pend-pct', isExternal ? 'Belum dapat dihitung' : `${restText} dari target`);
  setText('donut-safety-done-label', isExternal ? 'Realisasi Tercatat' : 'Sudah Selesai');
  setText('donut-safety-pend-label', isExternal ? 'Pending' : 'Belum Selesai');
  setText('donut-safety-total-label', isExternal ? 'Total Kursus:' : 'Total Training:');
  setText('donut-safety-module-count', isExternal ? `${rows.length.toLocaleString('id-ID')} Kursus External` : `${rows.length.toLocaleString('id-ID')} Training`);

  updateCompletionDonut({ isExternal, isSafety, label: tabLabel, done, target, pending, rate });
  renderCompletionTrend(tab);
  syncComplianceCardTimestamps();
  const statusCircles = document.querySelectorAll('#panel-compliance .donut-safety svg circle');
  if (statusCircles.length >= 3) {
    const clampedRate = rate == null ? 0 : Math.max(0, Math.min(100, rate));
    statusCircles[1].setAttribute('stroke-dasharray', rate == null ? '0 238.76' : '238.76 238.76');
    statusCircles[2].setAttribute('stroke-dasharray', rate == null ? '0 238.76' : `${((clampedRate / 100) * 238.76).toFixed(1)} 238.76`);
  }

  const departmentTitle = document.getElementById('training-matrix-dept-title');
  const departmentSubtitle = document.getElementById('training-matrix-dept-subtitle');
  const departmentSource = document.getElementById('training-matrix-dept-source');
  const departmentBars = document.getElementById('training-matrix-dept-bars');
  const departmentNote = document.getElementById('training-matrix-dept-note');
  const deptFilterWrap = document.getElementById('training-matrix-dept-filter-wrap');
  const deptHideCheckbox = document.getElementById('training-matrix-dept-hide-empty');
  const deptHideLabel = document.getElementById('training-matrix-dept-hide-label');
  if (departmentTitle) departmentTitle.textContent = `Pencapaian per Departemen — ${tabLabel}`;
  if (departmentSource) departmentSource.textContent = isExternal ? 'External' : 'Live JCS';
  if (deptFilterWrap) deptFilterWrap.classList.toggle('hidden', isExternal);
  if (deptHideCheckbox) deptHideCheckbox.checked = Boolean(window.HIDE_EMPTY_DEPT_CHART);
  if (isExternal) {
    if (departmentSubtitle) departmentSubtitle.textContent = 'Persentase External belum dapat dihitung tanpa pemadanan peserta-kursus yang valid.';
    if (departmentBars) {
      departmentBars.innerHTML = '<p class="rounded bg-surface-container-low p-space-md font-body-sm text-body-sm text-on-surface-variant">Grafik belum tersedia untuk tab External. Data rencana dan realisasi belum dapat dipadankan sebagai pasangan peserta-kursus berdasarkan ID dan judul/kode training; angka penyelesaian per departemen tidak ditampilkan agar tidak menyesatkan.</p>';
    }
    if (departmentNote) departmentNote.textContent = 'Jumlah pendaftaran rencana tidak diperlakukan sebagai pencapaian atau tingkat penyelesaian.';
  } else {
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
            svg += `<line x1="${ml}" x2="${W - mr}" y1="${y}" y2="${y}" stroke="${isZero ? '#475569' : '#D9DEE6'}" stroke-width="${isZero ? '1.25' : '1'}"/>`;
            svg += `<text x="${ml - 10}" y="${y}" text-anchor="end" dominant-baseline="central" font-family="${fontFam}" font-size="11.5" fill="#334155">${g}.0%</text>`;
          }
          svg += `<text x="20" y="${(mt + ih / 2).toFixed(1)}" text-anchor="middle" transform="rotate(-90 20 ${(mt + ih / 2).toFixed(1)})" font-family="${fontFam}" font-size="12" font-weight="500" fill="#334155">Completion %</text>`;

          items.forEach((item, idx) => {
            const cx = ml + idx * slotW + slotW / 2;
            const x = cx - barW / 2;
            const barH = item.hasTarget ? Math.max(0, (Math.min(yMax, item.percent) / yMax) * ih) : 0;
            const y = baseY - barH;
            const tip = `${item.fullName}: ${item.percentLabel} (${item.detail})`;

            svg += `<g><title>${esc(tip)}</title>`;
            if (item.hasTarget && barH > 0) {
              const r = Math.min(3, barW / 2, barH);
              const d = `M ${x.toFixed(1)},${(y + r).toFixed(1)} Q ${x.toFixed(1)},${y.toFixed(1)} ${(x + r).toFixed(1)},${y.toFixed(1)} L ${(x + barW - r).toFixed(1)},${y.toFixed(1)} Q ${(x + barW).toFixed(1)},${y.toFixed(1)} ${(x + barW).toFixed(1)},${(y + r).toFixed(1)} L ${(x + barW).toFixed(1)},${baseY.toFixed(1)} L ${x.toFixed(1)},${baseY.toFixed(1)} Z`;
              svg += `<path d="${d}" fill="#27477A"/>`;
              if (barH >= 24) {
                svg += `<text x="${cx.toFixed(1)}" y="${(y + 15).toFixed(1)}" text-anchor="middle" font-family="${fontFam}" font-size="10.5" font-weight="600" fill="#FFFFFF">${esc(item.percentLabel)}</text>`;
              } else {
                svg += `<text x="${cx.toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-family="${fontFam}" font-size="10.5" font-weight="600" fill="#0F172A">${esc(item.percentLabel)}</text>`;
              }
            } else {
              svg += `<rect x="${x.toFixed(1)}" y="${(baseY - 2).toFixed(1)}" width="${barW.toFixed(1)}" height="2" fill="#CBD5E1"/>`;
              svg += `<text x="${cx.toFixed(1)}" y="${(baseY - 8).toFixed(1)}" text-anchor="middle" font-family="${fontFam}" font-size="10.5" font-weight="600" fill="#64748B">${esc(item.percentLabel)}</text>`;
            }
            const lx = cx.toFixed(1), ly = (baseY + 12).toFixed(1);
            if (item.axisLines.length === 1) {
              svg += `<text x="${lx}" y="${ly}" text-anchor="end" transform="rotate(-35 ${lx} ${ly})" font-family="${fontFam}" font-size="11" fill="#1E293B">${esc(item.axisLines[0])}</text>`;
            } else {
              svg += `<text x="${lx}" y="${ly}" text-anchor="end" transform="rotate(-35 ${lx} ${ly})" font-family="${fontFam}" font-size="10.5" fill="#1E293B">`
                + `<tspan x="${lx}" dy="-3">${esc(item.axisLines[0])}</tspan>`
                + `<tspan x="${lx}" dy="12.5">${esc(item.axisLines[1])}</tspan>`
                + `</text>`;
            }
            svg += '</g>';
          });

          svg += `<text x="${(ml + iw / 2).toFixed(1)}" y="${H - 12}" text-anchor="middle" font-family="${fontFam}" font-size="11.5" font-weight="500" fill="#334155">Department</text>`;
          svg += '</svg>';
          departmentBars.innerHTML = svg;
        }
      }
    }
  }

  const departmentBenchmark = document.getElementById('compliance-department-benchmark');
  const departmentAudit = document.getElementById('compliance-audit-section');
  const departmentState = document.getElementById('matrix-department-state');
  if (isExternal) {
    if (departmentBenchmark) departmentBenchmark.classList.add('hidden');
    if (departmentAudit) departmentAudit.classList.add('hidden');
    if (departmentState) {
      departmentState.classList.remove('hidden');
      departmentState.textContent = 'Grafik benchmark dan tabel audit kepatuhan per departemen tidak ditampilkan pada tab External Training karena data rencana (Anggaran External) dan realisasi belum dapat dipadankan sebagai pasangan peserta-kursus berdasarkan ID dan kode/judul training.';
    }
  } else {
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
    if (departmentState) departmentState.classList.add('hidden');
  }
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
  renderTrainingMatrixTab(activeTrainingMatrixTab, window.EXCEL_DATA || {});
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
const trainerHoursState = { mode: 'all', period: '' };
const trainerHoursCache = { rows: null, comp: null, result: null };
let trainerHoursView = [];
const TH_MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const TH_MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function thNorm(v) { return String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

// Daftar trainer yang ditampilkan (nama dicocokkan tanpa memedulikan huruf besar/kecil, tanda baca, dan spasi ganda)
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
  'Learning & Development Leader & Other Trainers',
  'Processing Instructor',
  'Mobile Maintenance Instructor',
  'Heavy Equipment Instructor'
];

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

function thAggregate(rows) {
  const trainers = new Map();
  TH_TRAINER_ROSTER.forEach((t, order) => {
    const key = thNorm(t.name);
    trainers.set(key, { key, name: t.name, id: t.id, group: t.group, order, isOther: false, peserta: 0, jamPeserta: 0, sessions: new Map(), trainings: new Map() });
  });
  let missingTrainerRows = 0;
  let otherTrainerCount = 0;
  rows.forEach(r => {
    if (!r.trainerKey || r.trainerKey === '__missing__') {
      missingTrainerRows++;
      return;
    }
    let t = trainers.get(r.trainerKey);
    if (!t) {
      otherTrainerCount++;
      t = {
        key: r.trainerKey,
        name: r.trainer,
        id: 'Di luar roster resmi L&D',
        group: TH_OTHER_GROUP,
        order: TH_TRAINER_ROSTER.length + otherTrainerCount,
        isOther: true,
        peserta: 0,
        jamPeserta: 0,
        sessions: new Map(),
        trainings: new Map()
      };
      trainers.set(r.trainerKey, t);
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
    const idx = TH_GROUP_ORDER.indexOf(g);
    return idx === -1 ? TH_GROUP_ORDER.length : idx;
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
  return { list, rosterList, otherList, missingTrainerRows, otherTrainerCount };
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
  const agg = thAggregate(filtered);
  // Tabel utama menampilkan seluruh 4 kelompok roster resmi L&D dalam urutan baku
  const rosterList = agg.rosterList;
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
    const subFor = extra => otherAll.length ? `+ ${thFmt(extra)} di Trainer Lainnya` : '4 Kelompok Resmi L&amp;D';
    kpi.innerHTML = tile('Jam Peserta', thFmt(totalJamPeserta), subFor(oAllJamPeserta))
      + tile('Peserta', thFmt(totalPeserta), subFor(oAllPeserta))
      + tile('Sesi', thFmt(totalSesi), subFor(oAllSesi))
      + tile('Jam Mengajar', thFmt(totalJamMengajar), subFor(oAllJamMengajar));
  }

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
      return header + `<tr class="hover:bg-surface-container-low/60 transition-colors${t.peserta ? '' : ' text-on-surface-variant'}">
        <td class="py-2.5 px-3"><button type="button" class="flex items-center gap-2 text-left font-medium ${t.peserta ? 'text-on-surface' : 'text-on-surface-variant'} hover:text-primary transition-colors cursor-pointer" aria-expanded="false" data-th-toggle="${i}" onclick="toggleTrainerHoursDetail(${i})"><span aria-hidden="true" class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-surface-container text-xs font-mono text-on-surface-variant" data-th-chevron>+</span><span title="${escHtml(t.id)}">${escHtml(t.name)}</span><span class="rounded-full bg-surface-container px-2 py-0.5 font-label-sm text-[11px] font-normal text-on-surface-variant">${thFmt(moduleCount)} topik</span></button></td>
        <td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(t.peserta)}</td>
        <td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(t.sesi)}</td>
        <td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(t.jamMengajar)}</td>
        <td class="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">${thFmt(t.jamPeserta)}</td>
      </tr>
      <tr class="hidden bg-surface-container-low/50" id="trainer-hours-detail-${i}"><td colspan="5" class="px-4 py-3">${t.peserta ? thDetailMarkup(t) : '<span class="text-on-surface-variant">Belum ada training pada periode ini.</span>'}</td></tr>`;
    }).join('');
  }
  syncTrainerHoursToggleAllBtn();
  const foot = document.getElementById('trainer-hours-tfoot');
  if (foot) {
    foot.innerHTML = !rosterList.length ? '' : `<tr><td class="py-2.5 px-3">Total (4 Kelompok Resmi L&amp;D)</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(totalPeserta)}</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(totalSesi)}</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(totalJamMengajar)}</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(totalJamPeserta)}</td></tr>`;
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
      ? 'Tidak ada trainer di luar 4 kelompok roster resmi L&D pada periode ini.'
      : (oq
        ? `Menampilkan ${thFmt(otherList.length)} dari ${thFmt(otherAll.length)} trainer lainnya • ${thFmt(oPeserta)} peserta • ${thFmt(oJamPeserta)} jam peserta.`
        : `${thFmt(otherAll.length)} trainer di luar 4 kelompok roster resmi L&D • ${thFmt(oAllPeserta)} peserta • ${thFmt(oAllJamPeserta)} jam peserta.`);
  }
  const otherBody = document.getElementById('trainer-hours-other-tbody');
  if (otherBody) {
    otherBody.innerHTML = otherList.length
      ? otherList.map((t, i) => {
        const moduleCount = Array.from(t.trainings.values()).filter(tr => !tr.isUntitled).length;
        return `<tr class="hover:bg-surface-container-low/60 transition-colors">
          <td class="py-2.5 px-3"><button type="button" class="flex items-center gap-2 text-left font-medium text-on-surface hover:text-primary transition-colors cursor-pointer" aria-expanded="false" data-th-other-toggle="${i}" onclick="toggleTrainerHoursOtherDetail(${i})"><span aria-hidden="true" class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-surface-container text-xs font-mono text-on-surface-variant" data-th-other-chevron>+</span><span>${escHtml(t.name)}</span><span class="rounded-full bg-surface-container px-2 py-0.5 font-label-sm text-[11px] font-normal text-on-surface-variant">${thFmt(moduleCount)} topik</span></button></td>
          <td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(t.peserta)}</td>
          <td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(t.sesi)}</td>
          <td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(t.jamMengajar)}</td>
          <td class="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">${thFmt(t.jamPeserta)}</td>
        </tr>
        <tr class="hidden bg-surface-container-low/50" id="trainer-hours-other-detail-${i}"><td colspan="5" class="px-4 py-3">${thDetailMarkup(t)}</td></tr>`;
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

function thDetailMarkup(t) {
  const items = Array.from(t.trainings.values()).sort((a, b) =>
    (a.isUntitled ? 1 : 0) - (b.isUntitled ? 1 : 0) || b.jamPeserta - a.jamPeserta || b.peserta - a.peserta || a.label.localeCompare(b.label, 'id')
  );
  return `<div class="rounded-md border border-surface-container bg-surface-container-lowest overflow-hidden"><table class="w-full text-left font-body-sm text-body-sm"><thead class="bg-surface-container-low text-on-surface-variant font-label-sm text-label-sm uppercase border-b border-surface-container"><tr><th class="py-2 px-3">Training</th><th class="py-2 px-3 text-right w-20">Sesi</th><th class="py-2 px-3 text-right w-24">Peserta</th><th class="py-2 px-3 text-right w-28">Jam/Peserta</th><th class="py-2 px-3 text-right w-28">Jam Peserta</th></tr></thead><tbody class="divide-y divide-surface-container/70">`
    + items.map(x => {
      const titleCell = x.isUntitled
        ? `<span class="italic text-on-surface-variant">${escHtml(x.label)}</span> <span class="ml-1.5 inline-block rounded bg-surface-container px-1.5 py-0.5 font-label-sm text-[11px] text-on-surface-variant">Topik kosong di sumber</span>`
        : (!x.hours
          ? `<span>${escHtml(x.label)}</span> <span class="ml-1.5 inline-block rounded bg-secondary-fixed px-1.5 py-0.5 font-label-sm text-[11px] text-on-secondary-fixed">Belum ada durasi</span>`
          : escHtml(x.label));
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

    if (!hasHours) stats.noHours++;
    if (!date) stats.noDate++;
    stats.counted++;
    rows.push({
      trainerKey: trainer ? thNorm(trainer) : '__missing__',
      trainer: trainer || 'Nama Instruktur belum tersedia',
      iso,
      monthKey: iso ? iso.slice(0, 7) : '',
      weekKey: date ? thIso(thMonday(date)) : '',
      trainingKey,
      trainingLabel: activityLabel,
      hours,
      hasHours,
      isRefresh: !!cls.isRefresh,
      isTraining: !!cls.isTraining,
      isAssessment: !!cls.isAssessment
    });
  });

  return { rows, stats };
}

function heThAggregate(rows) {
  const trainers = new Map();
  TH_TRAINER_ROSTER.forEach((t, order) => {
    const key = thNorm(t.name);
    trainers.set(key, { key, name: t.name, id: t.id, group: t.group, order, isOther: false, peserta: 0, jamPeserta: 0, sessions: new Map(), trainings: new Map() });
  });
  let missingTrainerRows = 0;
  let otherTrainerCount = 0;

  rows.forEach(r => {
    if (!r.trainerKey || r.trainerKey === '__missing__') {
      missingTrainerRows++;
      return;
    }
    let t = trainers.get(r.trainerKey);
    if (!t) {
      otherTrainerCount++;
      t = {
        key: r.trainerKey,
        name: r.trainer,
        id: 'Instruktur HE / Di luar roster L&D',
        group: TH_OTHER_GROUP,
        order: TH_TRAINER_ROSTER.length + otherTrainerCount,
        isOther: true,
        peserta: 0,
        jamPeserta: 0,
        sessions: new Map(),
        trainings: new Map()
      };
      trainers.set(r.trainerKey, t);
    }
    t.peserta++;
    t.jamPeserta += r.hours;
    const sessionKey = (r.iso || 'nodate') + '|' + r.trainingKey;
    const prevSessHrs = t.sessions.has(sessionKey) ? t.sessions.get(sessionKey) : 0;
    t.sessions.set(sessionKey, Math.max(prevSessHrs, r.hours));

    if (!t.trainings.has(r.trainingKey)) {
      t.trainings.set(r.trainingKey, { label: r.trainingLabel, isUntitled: false, hours: r.hours, maxHours: r.hours, peserta: 0, jamPeserta: 0, sessions: new Set() });
    }
    const tr = t.trainings.get(r.trainingKey);
    tr.peserta++;
    tr.jamPeserta += r.hours;
    if (r.hours > tr.maxHours) tr.maxHours = r.hours;
    tr.hours = tr.peserta ? (tr.jamPeserta / tr.peserta) : tr.maxHours;
    tr.sessions.add(sessionKey);
  });

  const groupRank = g => {
    const idx = HE_TH_GROUP_ORDER.indexOf(g);
    return idx === -1 ? HE_TH_GROUP_ORDER.length : idx;
  };
  const list = Array.from(trainers.values()).map(t => {
    let jamMengajar = 0;
    t.sessions.forEach(h => { jamMengajar += h; });
    return { ...t, sesi: t.sessions.size, jamMengajar };
  }).sort((a, b) => groupRank(a.group) - groupRank(b.group) || b.jamPeserta - a.jamPeserta || b.peserta - a.peserta || a.order - b.order);

  return { list, missingTrainerRows, otherTrainerCount };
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
  const agg = heThAggregate(filtered);
  const list = agg.list.filter(t => t.peserta > 0);
  const namedRows = filtered.filter(r => r.trainerKey && r.trainerKey !== '__missing__');

  let totalPeserta = 0, totalJamPeserta = 0, totalSesi = 0, totalJamMengajar = 0;
  list.forEach(t => { totalPeserta += t.peserta; totalJamPeserta += t.jamPeserta; totalSesi += t.sesi; totalJamMengajar += t.jamMengajar; });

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
      const header = t.group !== lastGroup ? `<tr class="bg-surface-container-low/90"><td colspan="5" class="py-2 px-3 font-label-sm text-label-sm font-semibold uppercase tracking-wide text-on-surface-variant">${escHtml(t.group)}</td></tr>` : '';
      lastGroup = t.group;
      const activityCount = t.trainings.size;
      return header + `<tr class="hover:bg-surface-container-low/60 transition-colors">
        <td class="py-2.5 px-3"><button type="button" class="flex items-center gap-2 text-left font-medium text-on-surface hover:text-primary transition-colors cursor-pointer" aria-expanded="false" data-he-th-toggle="${i}" onclick="toggleHeTrainerHoursDetail(${i})"><span aria-hidden="true" class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-surface-container text-xs font-mono text-on-surface-variant" data-he-th-chevron>+</span><span title="${escHtml(t.id)}">${escHtml(t.name)}</span><span class="rounded-full bg-surface-container px-2 py-0.5 font-label-sm text-[11px] font-normal text-on-surface-variant">${thFmt(activityCount)} kegiatan</span></button></td>
        <td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(t.peserta)}</td>
        <td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(t.sesi)}</td>
        <td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(t.jamMengajar)}</td>
        <td class="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">${thFmt(t.jamPeserta)}</td>
      </tr>
      <tr class="hidden bg-surface-container-low/50" id="he-trainer-hours-detail-${i}"><td colspan="5" class="px-4 py-3">${thDetailMarkup(t)}</td></tr>`;
    }).join('') || `<tr><td class="py-6 px-3 text-center text-on-surface-variant" colspan="5">${heRows.length ? 'Belum ada kegiatan instruktur HE pada filter/periode ini.' : 'Belum ada data heRecord.'}</td></tr>`;
  }
  syncHeTrainerHoursToggleAllBtn();

  const foot = document.getElementById('he-trainer-hours-tfoot');
  if (foot) {
    foot.innerHTML = !list.length ? '' : `<tr><td class="py-2.5 px-3">Total</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(totalPeserta)}</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(totalSesi)}</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(totalJamMengajar)}</td><td class="py-2.5 px-3 text-right font-mono tabular-nums">${thFmt(totalJamPeserta)}</td></tr>`;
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

function renderTrainerActivityDashboard(data) {
  const source = data || {};
  const activityRows = Array.isArray(source.trainerActivity) ? source.trainerActivity : [];
  const realizationRows = Array.isArray(source.trainingRealization) ? source.trainingRealization : [];
  const activityTrainerName = row => String(row.instructorName || row.trainerName || row.trainer || row.instructor || '').trim();
  const realizationTrainerName = row => String(row.trainerName || row.instructorName || row.trainer || row.instructor || '').trim();
  const hasName = value => value && !['-', '—', '–', '0', 'N/A', 'NONE', 'TBA', 'TBD'].includes(value.trim().toUpperCase());
  const countText = value => Number(value || 0).toLocaleString('id-ID');
  const display = value => String(value == null || value === '' ? '—' : value);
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
      return `<tr class="bg-surface-container-low/80" data-trainer-source="${sourceName}" data-trainer-group-header="${groupId}">
        <td class="py-2 px-3" colspan="${columnCount}">
          <button type="button" class="flex w-full items-center gap-2 text-left text-on-surface hover:text-primary transition-colors cursor-pointer" data-trainer-source="${sourceName}" data-trainer-group="${groupId}" aria-expanded="false" onclick="toggleTrainerActivityGroup(this)">
            <span aria-hidden="true" class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-surface-container text-xs font-mono text-on-surface-variant" data-group-chevron>+</span>
            <span class="font-semibold">${escHtml(group.name)}</span>
            <span class="rounded-full bg-surface-container px-2 py-0.5 font-label-sm text-[11px] text-on-surface-variant">${countText(group.rows.length)} baris</span>
          </button>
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
        return `<tr data-trainer-source="activity" data-trainer-detail-group="${groupId}" class="hover:bg-surface-container-low/60">
          <td class="py-2 px-3 font-mono text-on-surface-variant tabular-nums">${index + 1}</td>
          <td class="py-2 px-3 whitespace-nowrap">${escHtml(thFmtDateDisplay(row.timestampInput))}</td>
          <td class="py-2 px-3 font-medium">${escHtml(display(activityTrainerName(row)))}</td>
          <td class="py-2 px-3 max-w-[260px] break-words">${escHtml(display(row.trainingProgram))}</td>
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
      ? renderTrainerGroups(filteredRealization, 'realization', 8, realizationTrainerName, (row, index, groupId) => `<tr data-trainer-source="realization" data-trainer-detail-group="${groupId}" class="hover:bg-surface-container-low/60">
          <td class="py-2 px-3 font-mono text-on-surface-variant tabular-nums">${index + 1}</td>
          <td class="py-2 px-3 font-medium">${escHtml(display(realizationTrainerName(row)))}</td>
          <td class="py-2 px-3 whitespace-nowrap">${escHtml(thFmtDateDisplay(row.trainingDate))}</td>
          <td class="py-2 px-3 font-mono whitespace-nowrap">${escHtml(display(row.employeeId))}</td>
          <td class="py-2 px-3">${escHtml(display(row.employeeName))}</td>
          <td class="py-2 px-3">${escHtml(display(row.department))}</td>
          <td class="py-2 px-3 max-w-[280px] break-words">${escHtml(display(row.competencyTrainingTopic))}</td>
          <td class="py-2 px-3 whitespace-nowrap">${escHtml(display(row.trainingCategory || row.competencyType))}</td>
        </tr>`)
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
      ? renderTrainerGroups(filteredHe, 'he', 10, heTrainerName, (row, index, groupId) => {
        const hrs = thParseHours(row.durationHours);
        const hrsCell = hrs != null ? thFmt(hrs) : (hasName(String(row.durationHours || '')) ? String(row.durationHours).trim() : '—');
        const activityTxt = [row.trainingType, row.sourceSheet].map(v => String(v || '').trim()).filter(hasName)[0] || 'Kegiatan HE';
        const statusParts = [row.refresherStatus, row.assessmentKimper, row.statusKimper, row.remarks]
          .map(v => String(v || '').trim()).filter(hasName);
        const statusTxt = statusParts.length ? Array.from(new Set(statusParts)).slice(0, 2).join(' • ') : '—';
        const dateTxt = typeof heFormatDateRange === 'function' ? heFormatDateRange(row) : thFmtDateDisplay(row.startDate || row.endDate || row.refresherDate);
        return `<tr data-trainer-source="he" data-trainer-detail-group="${groupId}" class="hover:bg-surface-container-low/60">
          <td class="py-2 px-3 font-mono text-on-surface-variant tabular-nums">${index + 1}</td>
          <td class="py-2 px-3 font-medium">${escHtml(display(heTrainerName(row)))}</td>
          <td class="py-2 px-3 whitespace-nowrap font-mono">${escHtml(dateTxt)}</td>
          <td class="py-2 px-3 font-mono whitespace-nowrap">${escHtml(display(row.employeeId))}</td>
          <td class="py-2 px-3">${escHtml(display(row.employeeName))}</td>
          <td class="py-2 px-3">${escHtml(display(row.company))}</td>
          <td class="py-2 px-3 font-semibold text-secondary whitespace-nowrap">${escHtml(display(row.unitName))}</td>
          <td class="py-2 px-3 max-w-[240px] break-words">${escHtml(activityTxt)}</td>
          <td class="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">${escHtml(hrsCell)}</td>
          <td class="py-2 px-3 max-w-[240px] break-words text-on-surface-variant">${escHtml(statusTxt)}</td>
        </tr>`;
      })
      : `<tr><td class="py-6 px-3 text-center text-on-surface-variant" colspan="10">${heQuery ? 'Tidak ada rekaman HE yang cocok dengan pencarian.' : 'Belum ada data pada sumber heRecord.'}</td></tr>`;
  }
  setText('he-trainer-records-result-count', heQuery
    ? `${countText(filteredHe.length)} dari ${countText(heRows.length)} baris cocok`
    : `${countText(heRows.length)} baris`);
  setText('he-trainer-records-groups-count', `${countText(trainerActivityGroupRegistry.he.length)} grup instruktur`);

  try { renderTrainerHoursSection(source); } catch (error) { console.error('Jam training trainer gagal dirender:', error); }
  try { renderHeTrainerHoursSection(source); } catch (error) { console.error('Jam kegiatan instruktur HE gagal dirender:', error); }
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
