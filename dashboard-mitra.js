// =========================================================================
// PANI GOLD PROJECT - HALAMAN KHUSUS MONITORING & LAPORAN MITRA / KONTRAKTOR
// Menggabungkan Labour Supply (manpower_mitra) + Kontraktor Eksternal
// di luar Internal Manpower dengan filter pemisah, KPI, grafik, tabel detail,
// serta ekspor Excel multi-sheet, CSV, Cetak/PDF, dan Salin Ringkasan.
// =========================================================================

(function () {
  'use strict';

  const MITRA_STATE = {
    mode: 'all',          // 'week' | 'month' | 'year' | 'all'
    period: '',           // 'YYYY-MM-DD' (Senin), 'YYYY-MM', atau 'YYYY'
    category: 'all',      // 'all' | 'labour_supply' | 'external_contractor'
    company: 'ALL',       // 'ALL' | canonical company key
    department: 'ALL',    // 'ALL' | department key
    search: '',
    heSubFilter: 'all',   // 'all' | 'refresh' | 'training' | 'assessment'
    hePage: 1,
    realPage: 1,
    pageSize: 25
  };

  const MITRA_CACHE = {
    realRef: null,
    compRef: null,
    heRef: null,
    evalRef: null,
    mpIntRef: null,
    mpMitRef: null,
    mpIntWinRef: null,
    mpMitWinRef: null,
    jcsRef: null,
    parsed: null
  };

  let lastMitraModel = null;
  let mitraSearchTimer = null;

  const FONT_FAM = 'IBM Plex Sans, system-ui, sans-serif';
  const CLR = {
    primary: '#1D3B2F',
    dark: '#2B190B',
    gold: '#B8862D',
    goldDeep: '#8A5F0F',
    done: '#15803D',
    undone: '#C83232',
    warn: '#B45309',
    blue: '#1D4ED8',
    slate: '#475569',
    ink: '#1F2937',
    mute: '#6B7280',
    grid: '#ECE8E0',
    track: '#F1EFEA'
  };

  const DAY_SHORT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  const MON_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const INVALID_VALS = new Set(['', '-', '—', '–', '0', 'N/A', 'NA', 'NONE', 'NULL', 'TBA', 'TBD']);
  const INTERNAL_COMPANY_RE = /\b(gorontalo|puncak|gsm|pets|merdeka|pbt|pani|panua|mms|mmi|mmn|pin|pgp|mdka|mgr)\b/i;
  const EXTERNAL_STATUS_RE = /\b(kontraktor|contractor|eksternal|external|mitra|vendor|labour\s*supply|labor\s*supply|subkon|subcontractor|outsource|outsourcing|partner|third\s*party|tamu|visitor)\b/i;
  const CANCEL_RE = /\b(cancel|cancelled|canceled|batal|dibatalkan|void|reschedule|rescheduled|ditunda|postpone|postponed)\b/i;
  const FAIL_RE = /\b(not\s*yet|not\s*competent|not\s*pass(?:ed)?|not\s*complet(?:ed|e)?|not\s*done|not\s*attend(?:ed)?|undone|absent|no\s*show|tidak\s*hadir|tidak\s*kompeten|belum|pending|incomplete|fail|failed|gagal|tidak\s*lulus|remedial|remidi|ongoing|in\s*progress|proses|overdue|expired)\b/i;
  const INDUCTION_RE = /induction|induksi|orientasi|orientation|site\s*induction|general\s*ohse/i;
  const HE_SCOPE_RE = /\b(heavy\s*equipment|alat\s*berat|he\s*training|kimper|excavator|bulldozer|dozer|dump\s*truck|articulated|\badt\b|motor\s*grader|grader|wheel\s*loader|compactor|mobile\s*crane|overhead\s*crane|tower\s*crane|crane\s*operator|forklift|telehandler|manhaul|water\s*truck|fuel\s*truck|service\s*truck|drill\s*rig|hauling\s*truck|backhoe|skid\s*steer|sio\s*(operator|alat|crane|forklift|rigger))\b/i;
  const FALLBACK_SAFETY_18 = [
    { code: 'PGP-SAF-001', title: 'Baseline Risk & Opportunity Assessment (BROA)' },
    { code: 'PGP-ERT-001', title: 'Basic Fire Fighting Training' },
    { code: 'PGP-ERT-002', title: 'Basic First Aid Training' },
    { code: 'MCG-SYS-008', title: 'Critical Risk Management (CRM) - PERIKSA' },
    { code: 'MCG-SAF-005', title: 'Fatigue Management & Fit to Work Awareness' },
    { code: 'PGP-SAF-003', title: 'Geotechnical Hazard Awareness' },
    { code: 'MCG-SAF-007', title: 'Hand Injury Prevention Awareness' },
    { code: 'MCG-SAF-001', title: 'Hazard Awareness (Radiasi, Chemical)' },
    { code: 'MCG-ENV-003', title: 'Hazardous Material & Waste Management Training' },
    { code: 'MCG-CRS-007', title: 'Isolation and Lock Out Tag Out (LOTO 1) Training' },
    { code: 'PGP-CRS-002', title: 'Isolation and Lock Out Tag Out (LOTO 2) Training' },
    { code: 'PGP-SAF-006', title: 'Manual Handling & Ergonomic Training' },
    { code: 'MCG-ENV-004', title: 'Safety Data Sheet (SDS) Awareness' },
    { code: 'MCG-SAF-009', title: 'Spotter & Blindspot Awareness' },
    { code: 'PGP-SAF-004', title: 'Traffic Management Training' },
    { code: 'MCG-CRS-004', title: 'Working at Confined Space Training' },
    { code: 'MCG-CRS-013', title: 'Working at Height Training' },
    { code: 'MCG-CRS-014', title: 'Working at Near Water Training' }
  ];

  const esc = typeof escHtml === 'function'
    ? escHtml
    : (v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const cleanText = v => {
    const s = String(v == null ? '' : v).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
    return INVALID_VALS.has(s.toUpperCase()) ? '' : s;
  };
  const normKey = v => String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const compactId = v => {
    const s = cleanText(v).toUpperCase().replace(/[^A-Z0-9]/g, '');
    return INVALID_VALS.has(s) ? '' : s;
  };
  const companyNormKey = raw => {
    const s = cleanText(raw);
    if (!s) return '__unlisted__';
    return s.toLowerCase()
      .replace(/\b(pt|cv|tbk|ltd|inc|co|corp)\b\.?/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim() || normKey(s) || '__unlisted__';
  };
  const pad2 = n => (n < 10 ? '0' : '') + n;
  const isoDate = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const mondayOf = d => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  const fmtInt = n => Math.round(Number(n || 0)).toLocaleString('id-ID');
  const fmtHrs = n => Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 });
  const calcPct = (d, t) => (Number(t || 0) > 0 ? (Number(d || 0) / Number(t)) * 100 : 0);
  const fmtPct = (p, hasT) => (hasT === false ? '—' : Number(p || 0).toFixed(1) + '%');

  function parseDateAny(raw) {
    if (raw == null || raw === '') return null;
    if (raw instanceof Date) return isNaN(raw) ? null : new Date(raw.getFullYear(), raw.getMonth(), raw.getDate());
    if (typeof thParseDate === 'function') {
      const d = thParseDate(raw);
      if (d) return d;
    }
    if (typeof raw === 'number') {
      if (raw < 30000 || raw > 80000) return null;
      const u = new Date(Math.round((raw - 25569) * 86400000));
      return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate());
    }
    const s = String(raw).trim();
    let m = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/);
    if (m) {
      const p1 = +m[1], p2 = +m[2], y = +m[3];
      if (p2 > 12 && p1 >= 1 && p1 <= 12) return new Date(y, p1 - 1, p2);
      if (p2 >= 1 && p2 <= 12 && p1 >= 1 && p1 <= 31) return new Date(y, p2 - 1, p1);
    }
    const monMap = { jan: 0, feb: 1, mar: 2, apr: 3, mei: 4, may: 4, jun: 5, jul: 6, agu: 7, ags: 7, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, des: 11, dec: 11 };
    m = s.match(/^(\d{1,2})[\s-]+([A-Za-z]{3})[a-z]*[\s,-]+(\d{4})/);
    if (m && monMap[m[2].toLowerCase()] != null) return new Date(+m[3], monMap[m[2].toLowerCase()], +m[1]);
    m = s.match(/^([A-Za-z]{3})[a-z]*[\s,.-]+(\d{1,2})[\s,.-]+(\d{4})/);
    if (m && monMap[m[1].toLowerCase()] != null) return new Date(+m[3], monMap[m[1].toLowerCase()], +m[2]);
    return null;
  }

  function parseHoursAny(raw) {
    if (typeof thParseHours === 'function') {
      const h = thParseHours(raw);
      if (h != null) return h;
    }
    if (raw == null || raw === '') return null;
    if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 ? raw : null;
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
    if (/^(hari|day|days|d)$/.test(u)) return n * 8;
    return null;
  }

  function parseScoreVal(raw) {
    if (raw == null || raw === '') return null;
    if (typeof raw === 'number') return Number.isFinite(raw) && raw >= 0 && raw <= 100 ? raw : null;
    const s = String(raw).replace(/\u00a0/g, ' ').trim().replace('%', '').replace(',', '.');
    if (!/^\d+(?:\.\d+)?$/.test(s)) return null;
    const n = parseFloat(s);
    return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
  }

  function fmtWeekLabel(weekKey) {
    const p = String(weekKey || '').split('-').map(Number);
    if (p.length !== 3) return weekKey || '—';
    const a = new Date(p[0], p[1] - 1, p[2]);
    const b = new Date(p[0], p[1] - 1, p[2] + 6);
    const left = `${a.getDate()} ${MON_SHORT[a.getMonth()]}` + (a.getFullYear() !== b.getFullYear() ? ` ${a.getFullYear()}` : '');
    return `${left} – ${b.getDate()} ${MON_SHORT[b.getMonth()]} ${b.getFullYear()}`;
  }
  function fmtMonthLabel(mk) {
    const p = String(mk || '').split('-').map(Number);
    if (p.length !== 2) return mk || '—';
    return `${MON_NAMES[p[1] - 1] || p[1]} ${p[0]}`;
  }
  function fmtDateShort(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '—';
    const [y, m, d] = iso.split('-').map(Number);
    return `${pad2(d)} ${MON_SHORT[m - 1] || m} ${y}`;
  }

  function inPeriod(item, mode, period) {
    if (mode === 'all') return true;
    if (mode === 'week') return item.weekKey === period;
    if (mode === 'month') return item.monthKey === period;
    if (mode === 'year') {
      const y = item.monthKey ? item.monthKey.slice(0, 4) : (item.iso ? item.iso.slice(0, 4) : '');
      return y === period;
    }
    return true;
  }

  function periodLabelText(mode, period) {
    const activeYr = (typeof window !== 'undefined' && window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL')
      ? String(window.GLOBAL_YEAR_FILTER)
      : '';
    if (mode === 'week' && period) return fmtWeekLabel(period);
    if (mode === 'month' && period) return fmtMonthLabel(period);
    if (mode === 'year' && period) return `Tahun ${period} (1 Jan – 31 Des ${period})`;
    return activeYr ? `Tahun ${activeYr} (Semua Periode)` : 'Semua Periode (YTD)';
  }

  function pctPill(pct, hasT) {
    if (hasT === false) return '<span class="text-[#9CA3AF]">—</span>';
    const cls = pct >= 85 ? 'rpt-pill-done' : pct >= 65 ? 'rpt-pill-warn' : 'rpt-pill-undone';
    return `<span class="${cls} tabular-nums">${pct.toFixed(1)}%</span>`;
  }

  function catBadgeHtml(cat) {
    if (cat === 'labour_supply') {
      return '<span class="inline-flex px-1.5 py-0.5 rounded border text-[10px] font-semibold bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]">Labour Supply</span>';
    }
    if (cat === 'both') {
      return '<span class="inline-flex px-1.5 py-0.5 rounded border text-[10px] font-semibold bg-[#ECFDF5] text-[#065F46] border-[#BBF7D0]">Labour Supply + Eksternal</span>';
    }
    return '<span class="inline-flex px-1.5 py-0.5 rounded border text-[10px] font-semibold bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]">Kontraktor Eksternal</span>';
  }

  function progBadgeHtml(progKey, label) {
    const cls = progKey === 'safety_mandatory'
      ? 'bg-[#ECFDF5] text-[#065F46] border-[#BBF7D0]'
      : progKey === 'induction'
        ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
        : progKey === 'he_training'
          ? 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
          : 'bg-[#F3F1EC] text-[#2B190B] border-[#DDD8CE]';
    return `<span class="inline-flex px-1.5 py-0.5 rounded border text-[10px] font-semibold ${cls}">${esc(label)}</span>`;
  }

  // =========================================================================
  // 1. PRA-PARSING & KLASIFIKASI MITRA / KONTRAKTOR (ZERO OVERLAP INTERNAL)
  // =========================================================================
  function getParsedMitraSources(data) {
    const src = data || {};
    const realRaw = Array.isArray(src.trainingRealization) ? src.trainingRealization : [];
    const compRaw = Array.isArray(src.competencyList) ? src.competencyList : [];
    const heRaw = typeof getSheetData === 'function'
      ? getSheetData(src, 'heRecord', 'refreshOperator', 'miningEngineeringOperators')
      : (Array.isArray(src.heRecord) ? src.heRecord : []);
    const evalRaw = Array.isArray(src.trainingEvaluation) ? src.trainingEvaluation : [];
    const mpIntRaw = typeof getSheetData === 'function'
      ? getSheetData(src, 'manpowerInternal', 'manpower_internal')
      : (Array.isArray(src.manpowerInternal) ? src.manpowerInternal : []);
    const mpMitRaw = typeof getSheetData === 'function'
      ? getSheetData(src, 'manpowerMitra', 'manpower_mitra')
      : (Array.isArray(src.manpowerMitra) ? src.manpowerMitra : []);
    const mpIntWinRef = Array.isArray(window.internalManpowerList) ? window.internalManpowerList : null;
    const mpMitWinRef = Array.isArray(window.mitraManpowerList) ? window.mitraManpowerList : null;
    const jcsRaw = Array.isArray(src.jobCompetencyStandards) ? src.jobCompetencyStandards : [];

    if (
      MITRA_CACHE.parsed &&
      MITRA_CACHE.realRef === realRaw &&
      MITRA_CACHE.compRef === compRaw &&
      MITRA_CACHE.heRef === heRaw &&
      MITRA_CACHE.evalRef === evalRaw &&
      MITRA_CACHE.mpIntRef === mpIntRaw &&
      MITRA_CACHE.mpMitRef === mpMitRaw &&
      MITRA_CACHE.mpIntWinRef === mpIntWinRef &&
      MITRA_CACHE.mpMitWinRef === mpMitWinRef &&
      MITRA_CACHE.jcsRef === jcsRaw
    ) {
      return MITRA_CACHE.parsed;
    }

    // --- Indeks Manpower Internal (untuk eksklusi ketat) ---
    const internalIdSet = new Set();
    const internalNameSet = new Set();
    const internalSrc = (mpIntWinRef && mpIntWinRef.length) ? mpIntWinRef : mpIntRaw;
    internalSrc.forEach(m => {
      if (!m || typeof m !== 'object') return;
      const id = compactId(m.employeeId || m.id);
      if (id) internalIdSet.add(id);
      const nm = normKey(cleanText(m.employeeName || m.name));
      if (nm) internalNameSet.add(nm);
    });

    // --- Indeks Manpower Mitra (Labour Supply aktif) ---
    const mitraSrcRaw = (mpMitWinRef && mpMitWinRef.length)
      ? mpMitWinRef
      : mpMitRaw.filter(m => {
          const st = String(m.status || '').trim().toLowerCase();
          return !st || st === 'active' || st === 'aktif';
        });

    const companyLabelFreq = new Map(); // compKey -> Map(displayLabel -> count)
    const registerCompanyLabel = (rawCo) => {
      const cleaned = cleanText(rawCo);
      const key = companyNormKey(cleaned);
      if (!companyLabelFreq.has(key)) companyLabelFreq.set(key, new Map());
      if (cleaned) {
        const m = companyLabelFreq.get(key);
        m.set(cleaned, (m.get(cleaned) || 0) + 1);
      }
      return key;
    };

    const mitraIdMap = new Map();
    const mitraNameMap = new Map();
    const mitraRoster = [];
    mitraSrcRaw.forEach(m => {
      if (!m || typeof m !== 'object') return;
      const empId = cleanText(m.employeeId || m.id).toUpperCase();
      const empIdComp = compactId(empId);
      const empName = cleanText(m.employeeName || m.name);
      const empNameNorm = normKey(empName);
      if (!empIdComp && !empNameNorm) return;
      const rawCo = cleanText(m.company) || 'Labour Supply (Tanpa Nama PT)';
      const compKey = registerCompanyLabel(rawCo);
      const dept = cleanText(m.department) || 'Lainnya';
      const entry = {
        raw: m,
        empId,
        empIdComp,
        empName: empName || empId || '-',
        empNameNorm,
        companyRaw: rawCo,
        companyKey: compKey,
        department: dept,
        position: cleanText(m.position) || '-',
        level: cleanText(m.level) || '-',
        hireDate: cleanText(m.hireDate || m.additionDate)
      };
      mitraRoster.push(entry);
      if (empIdComp && !mitraIdMap.has(empIdComp)) mitraIdMap.set(empIdComp, entry);
      if (empNameNorm && !mitraNameMap.has(empNameNorm)) mitraNameMap.set(empNameNorm, entry);
    });

    // --- Katalog Competency List & Safety Mandatory (18 Modul) ---
    const hoursByCode = new Map();
    const hoursByName = new Map();
    const labelByCode = new Map();
    const labelByName = new Map();
    const codesByName = new Map();
    const namesByCode = new Map();
    compRaw.forEach(c => {
      const lbl = cleanText(c.competencyName);
      const nk = normKey(lbl);
      const hrs = parseHoursAny(c.trainingDuration);
      if (lbl && nk) {
        if (!labelByName.has(nk)) labelByName.set(nk, lbl);
        if (hrs != null && !hoursByName.has(nk)) hoursByName.set(nk, hrs);
      }
      ['paniCompetencyCode', 'mdkaCompetencyCode'].forEach(f => {
        const cd = cleanText(c[f]).toUpperCase();
        if (!cd) return;
        if (lbl && !labelByCode.has(cd)) labelByCode.set(cd, lbl);
        if (hrs != null && !hoursByCode.has(cd)) hoursByCode.set(cd, hrs);
        if (nk) {
          if (!codesByName.has(nk)) codesByName.set(nk, new Set());
          codesByName.get(nk).add(cd);
          if (!namesByCode.has(cd)) namesByCode.set(cd, new Set());
          namesByCode.get(cd).add(nk);
        }
      });
    });

    const safetyCatalog = (typeof TRAINING_MATRIX_INTERNAL !== 'undefined' && Array.isArray(TRAINING_MATRIX_INTERNAL))
      ? TRAINING_MATRIX_INTERNAL.filter(m => m && m.safety)
      : FALLBACK_SAFETY_18;
    const safetyCodeSet = new Set();
    const safetyTopicSet = new Set();
    safetyCatalog.forEach(m => {
      const cd = cleanText(m.code).toUpperCase();
      if (cd && cd !== '-') safetyCodeSet.add(cd);
      const nk = normKey(m.title);
      if (nk) safetyTopicSet.add(nk);
      if (typeof canonicalTrainingTopic === 'function') {
        const ck = canonicalTrainingTopic(m.title);
        if (ck) safetyTopicSet.add(ck);
      }
    });
    compRaw.forEach(c => {
      const lbl = cleanText(c.competencyName);
      const nk = normKey(lbl);
      const ck = typeof canonicalTrainingTopic === 'function' ? canonicalTrainingTopic(lbl) : nk;
      const cds = ['paniCompetencyCode', 'mdkaCompetencyCode'].map(f => cleanText(c[f]).toUpperCase()).filter(Boolean);
      if (cds.some(cd => safetyCodeSet.has(cd)) || safetyTopicSet.has(nk) || (ck && safetyTopicSet.has(ck))) {
        cds.forEach(cd => safetyCodeSet.add(cd));
        if (nk) safetyTopicSet.add(nk);
        if (ck) safetyTopicSet.add(ck);
      }
    });

    const classifyProgram = (code, label, rawTopic, cat, compType) => {
      const combined = [label, rawTopic, cat, compType].join(' ');
      if (INDUCTION_RE.test(combined) || /^(MCG|PGP)-IND-/i.test(code || '')) {
        return { key: 'induction', label: 'Induksi' };
      }
      const nk = normKey(label || rawTopic);
      const ck = typeof canonicalTrainingTopic === 'function' ? canonicalTrainingTopic(label || rawTopic) : nk;
      if (
        (code && safetyCodeSet.has(code)) ||
        (nk && safetyTopicSet.has(nk)) ||
        (ck && safetyTopicSet.has(ck)) ||
        /safety\s*mandatory|mandatory\s*safety/i.test((cat || '') + ' ' + (compType || ''))
      ) {
        return { key: 'safety_mandatory', label: 'Safety Mandatory' };
      }
      if (/^(he|heavy\s*equipment|alat\s*berat)$/i.test(cat || '') || HE_SCOPE_RE.test(combined)) {
        return { key: 'he_training', label: 'Training HE' };
      }
      return { key: 'non_he', label: 'Non-HE / Lainnya' };
    };

    const classifyPersonSource = (empIdComp, empNameNorm, rawCompany, rawStatus) => {
      const mitraHit = (empIdComp && mitraIdMap.get(empIdComp)) || (empNameNorm && mitraNameMap.get(empNameNorm)) || null;
      if (mitraHit) {
        return {
          isMitraOrExt: true,
          category: 'labour_supply',
          companyRaw: cleanText(rawCompany) || mitraHit.companyRaw,
          mitraEntry: mitraHit
        };
      }
      const isInternalRoster = Boolean((empIdComp && internalIdSet.has(empIdComp)) || (empNameNorm && internalNameSet.has(empNameNorm)));
      if (isInternalRoster) return { isMitraOrExt: false };

      const co = cleanText(rawCompany);
      const st = cleanText(rawStatus);
      const isExtStatus = EXTERNAL_STATUS_RE.test(st);
      const isInternalCo = co && INTERNAL_COMPANY_RE.test(co);
      if (isInternalCo && !isExtStatus) return { isMitraOrExt: false };
      if (!co && !isExtStatus && internalIdSet.size > 0 && !empIdComp) return { isMitraOrExt: false };
      if (!isExtStatus && !co && internalIdSet.size === 0) return { isMitraOrExt: false };

      return {
        isMitraOrExt: true,
        category: /labour\s*supply|labor\s*supply/i.test(st) ? 'labour_supply' : 'external_contractor',
        companyRaw: co || (isExtStatus ? st : 'Kontraktor Eksternal Lainnya'),
        mitraEntry: null
      };
    };

    const now = new Date();
    const endToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const weekSet = new Set();
    const monthSet = new Set();
    const yearSet = new Set();
    const trackPeriod = (wk, mk) => {
      if (wk) weekSet.add(wk);
      if (mk) {
        monthSet.add(mk);
        const y = mk.slice(0, 4);
        if (/^\d{4}$/.test(y)) yearSet.add(y);
      }
    };

    // --- A. Parse trainingRealization khusus Mitra & Kontraktor ---
    const realRows = [];
    const doneByEmpId = new Map();      // empIdComp -> Set(normTopic)
    const doneCanonByEmpId = new Map(); // empIdComp -> Set(canonTopic)
    const doneCodeByEmpId = new Map();  // empIdComp -> Set(code)
    const realSeen = new Set();

    realRaw.forEach(r => {
      const dt = parseDateAny(r.trainingDate);
      if (dt && dt > endToday) return;
      const stRaw = cleanText(r.completionStatus || r.trainingStatus || r.trainingResult || r.result);
      if (CANCEL_RE.test(stRaw)) return;

      const empId = cleanText(r.employeeId || r.idEmployee).toUpperCase();
      const empIdComp = compactId(empId);
      const empName = cleanText(r.employeeName || r.name);
      const empNameNorm = normKey(empName);
      const cls = classifyPersonSource(empIdComp, empNameNorm, r.company, r.employeeStatus);
      if (!cls.isMitraOrExt) return;

      const code = cleanText(r.trainingCode).toUpperCase();
      const rawTopic = cleanText(r.competencyTrainingTopic || r.trainingTopic || r.trainingName || r.trainingProgram);
      const topicLabel = (code && labelByCode.get(code)) || (normKey(rawTopic) && labelByName.get(normKey(rawTopic))) || rawTopic || code || 'Topik belum diisi';
      if (!empIdComp && !empNameNorm && topicLabel === 'Topik belum diisi') return;

      const iso = dt ? isoDate(dt) : '';
      const mk = iso ? iso.slice(0, 7) : '';
      const wk = dt ? isoDate(mondayOf(dt)) : '';
      const trainer = cleanText(r.trainerName || r.instructorName || r.trainer || r.instructor);
      const dedupe = [empIdComp || empNameNorm, iso, normKey(topicLabel), normKey(trainer)].join('|');
      if (realSeen.has(dedupe)) return;
      realSeen.add(dedupe);

      trackPeriod(wk, mk);
      const isDone = typeof isTrainingRealizationDone === 'function'
        ? isTrainingRealizationDone(r)
        : (!FAIL_RE.test(stRaw) && (Boolean(stRaw) || Boolean(dt)));
      const hrs = (code && hoursByCode.get(code)) || hoursByName.get(normKey(topicLabel)) || parseHoursAny(r.durationHours || r.trainingDuration || r.duration) || 0;
      const prog = classifyProgram(code, topicLabel, rawTopic, r.trainingCategory, r.competencyType);
      const compKey = registerCompanyLabel(cls.companyRaw);
      const dept = cleanText(r.department) || (cls.mitraEntry ? cls.mitraEntry.department : '') || 'Lainnya';

      if (isDone && empIdComp) {
        if (!doneByEmpId.has(empIdComp)) doneByEmpId.set(empIdComp, new Set());
        const nk = normKey(topicLabel);
        if (nk) doneByEmpId.get(empIdComp).add(nk);
        const rawNk = normKey(rawTopic);
        if (rawNk) doneByEmpId.get(empIdComp).add(rawNk);
        if (typeof canonicalTrainingTopic === 'function') {
          if (!doneCanonByEmpId.has(empIdComp)) doneCanonByEmpId.set(empIdComp, new Set());
          const ck = canonicalTrainingTopic(topicLabel);
          if (ck && ck.length >= 6) doneCanonByEmpId.get(empIdComp).add(ck);
        }
        if (code && code !== '-') {
          if (!doneCodeByEmpId.has(empIdComp)) doneCodeByEmpId.set(empIdComp, new Set());
          doneCodeByEmpId.get(empIdComp).add(code);
          (namesByCode.get(code) || []).forEach(n => doneByEmpId.get(empIdComp).add(n));
        }
      }

      realRows.push({
        iso, date: dt, weekKey: wk, monthKey: mk,
        empId: empId || '-',
        empIdComp,
        empName: empName || (cls.mitraEntry ? cls.mitraEntry.empName : '-'),
        empNameNorm,
        personKey: empIdComp || empNameNorm,
        category: cls.category,
        companyKey: compKey,
        companyRaw: cls.companyRaw,
        department: dept,
        position: cleanText(r.position) || (cls.mitraEntry ? cls.mitraEntry.position : '-'),
        code,
        topicLabel,
        progKey: prog.key,
        progLabel: prog.label,
        trainer: trainer || '-',
        hours: Number(hrs || 0),
        isDone,
        statusLabel: isDone ? 'Done' : (stRaw || 'Undone')
      });
    });

    // --- B. Parse heRecord khusus Mitra & Kontraktor ---
    const heSplit = typeof splitHeRecords === 'function'
      ? splitHeRecords(heRaw)
      : {
          refresh: heRaw.filter(r => /refresh/i.test(String(r.sourceSheet || '') + ' ' + String(r.trainingType || ''))),
          assessment: heRaw.filter(r => /assess|kimper/i.test(String(r.sourceSheet || '') + ' ' + String(r.trainingType || ''))),
          training: heRaw.filter(r => !/refresh|assess|kimper/i.test(String(r.sourceSheet || '') + ' ' + String(r.trainingType || '')))
        };

    const heRows = [];
    const pushHeGroup = (list, kind) => {
      (list || []).forEach(r => {
        const dt = parseDateAny(r.startDate) || parseDateAny(r.endDate) || parseDateAny(r.refresherDate);
        if (dt && dt > endToday) return;
        const remAll = [r.remarks, r.refresherStatus, r.statusKimper, r.status].map(v => String(v || '')).join(' ');
        if (CANCEL_RE.test(remAll)) return;

        const empId = cleanText(r.employeeId || r.id).toUpperCase();
        const empIdComp = compactId(empId);
        const empName = cleanText(r.employeeName || r.name);
        const empNameNorm = normKey(empName);
        const cls = classifyPersonSource(empIdComp, empNameNorm, r.company, r.remarks);
        if (!cls.isMitraOrExt) return;

        const iso = dt ? isoDate(dt) : '';
        const mk = iso ? iso.slice(0, 7) : '';
        const wk = dt ? isoDate(mondayOf(dt)) : '';
        trackPeriod(wk, mk);

        let isDone = false;
        let statusText = '';
        if (kind === 'refresh') {
          const rawSt = cleanText(r.refresherStatus || r.status);
          isDone = typeof isRefresherDone === 'function'
            ? isRefresherDone(rawSt)
            : (/complet|selesai|done|sudah/i.test(rawSt) && !/not|belum/i.test(rawSt));
          statusText = isDone ? 'Completed' : (rawSt || 'Not yet');
        } else if (kind === 'assessment') {
          const ev = typeof heEvalPassStatus === 'function' ? heEvalPassStatus(r) : '';
          if (ev) isDone = ev === 'pass';
          else {
            const st = cleanText(r.statusKimper || r.assessmentKimper || r.remarks).toLowerCase();
            isDone = /kompeten|pass|lulus|done|selesai/.test(st) && !/tidak|belum|not|fail|gagal/.test(st);
          }
          statusText = cleanText(r.statusKimper || r.assessmentKimper) || (isDone ? 'Kompeten' : 'Belum Kompeten');
        } else {
          const st = cleanText(r.statusKimper || r.refresherStatus || r.remarks);
          isDone = !FAIL_RE.test(st);
          statusText = isDone ? 'Selesai' : (st || 'Proses');
        }

        const compKey = registerCompanyLabel(cls.companyRaw);
        const areaKey = typeof opDeptBucket === 'function'
          ? opDeptBucket(r)
          : (/proc/i.test(String(r.departmentGroup || r.sourceSheet || '')) ? 'processing' : (/min/i.test(String(r.departmentGroup || r.sourceSheet || '')) ? 'mining' : 'other'));
        const dept = cleanText(r.departmentGroup || r.department) || (cls.mitraEntry ? cls.mitraEntry.department : '') || 'Operasional HE';
        const preScore = typeof parseHeTestScore === 'function' ? parseHeTestScore(r.preTestScore) : parseScoreVal(r.preTestScore);
        const postScore = typeof parseHeTestScore === 'function' ? parseHeTestScore(r.postTestScore) : parseScoreVal(r.postTestScore);

        heRows.push({
          kind,
          kindLabel: kind === 'refresh' ? 'Refresh' : (kind === 'assessment' ? 'Assessment KIMPER' : 'Training HE'),
          iso, date: dt, weekKey: wk, monthKey: mk,
          empId: empId || '-',
          empIdComp,
          empName: empName || (cls.mitraEntry ? cls.mitraEntry.empName : '-'),
          empNameNorm,
          personKey: empIdComp || empNameNorm,
          category: cls.category,
          companyKey: compKey,
          companyRaw: cls.companyRaw,
          department: dept,
          areaKey,
          unit: cleanText(r.unitName || r.unitModel || r.unit) || 'Unit Lainnya',
          trainingType: cleanText(r.trainingType || r.sourceSheet) || (kind === 'refresh' ? 'Refresh Operator' : kind === 'assessment' ? 'Assessment HE' : 'Training HE'),
          trainer: cleanText(r.trainerName || r.instructorName || r.trainer) || '-',
          hours: parseHoursAny(r.durationHours) || 0,
          preScore,
          postScore,
          isDone,
          statusText
        });
      });
    };
    pushHeGroup(heSplit.refresh, 'refresh');
    pushHeGroup(heSplit.training, 'training');
    pushHeGroup(heSplit.assessment, 'assessment');

    // --- C. Parse trainingEvaluation dari perusahaan Mitra / Kontraktor ---
    const evalRows = [];
    evalRaw.forEach(r => {
      const co = cleanText(r.company);
      if (!co || INTERNAL_COMPANY_RE.test(co)) return;
      const dt = parseDateAny(r.trainingDate);
      if (dt && dt > endToday) return;
      const rating = parseFloat(String(r.averageRating == null ? '' : r.averageRating).replace(',', '.'));
      if (!Number.isFinite(rating) || rating <= 0 || rating > 5) return;
      const iso = dt ? isoDate(dt) : '';
      const mk = iso ? iso.slice(0, 7) : '';
      const wk = dt ? isoDate(mondayOf(dt)) : '';
      trackPeriod(wk, mk);
      const compKey = registerCompanyLabel(co);
      const isLsCompany = mitraRoster.some(m => m.companyKey === compKey);
      evalRows.push({
        iso, weekKey: wk, monthKey: mk,
        companyKey: compKey,
        companyRaw: co,
        category: isLsCompany ? 'labour_supply' : 'external_contractor',
        moduleName: cleanText(r.trainingModule),
        trainer: cleanText(r.trainerName),
        rating
      });
    });

    // --- D. Hitung Kepatuhan Safety Mandatory JCS per Personel Mitra (manpower_mitra ber-ID) ---
    const jcsIndex = typeof buildJcsRuleIndex === 'function' ? buildJcsRuleIndex(jcsRaw) : null;
    const mitraJcsByCompany = new Map(); // companyKey -> { target, done, mpWithTarget }
    if (jcsIndex && typeof resolveEmployeeJcsRuleMap === 'function') {
      mitraRoster.forEach(m => {
        if (!m.empIdComp) return;
        const resolved = resolveEmployeeJcsRuleMap(jcsIndex, m.raw);
        if (!resolved || !resolved.rules || !resolved.rules.size) return;
        const mandTopics = [];
        resolved.rules.forEach((info, trnKey) => {
          if (info.mandatory) mandTopics.push(trnKey);
        });
        if (!mandTopics.length) return;

        let compStat = mitraJcsByCompany.get(m.companyKey);
        if (!compStat) {
          compStat = { target: 0, done: 0, mpWithTarget: 0 };
          mitraJcsByCompany.set(m.companyKey, compStat);
        }
        compStat.mpWithTarget++;
        const dSet = doneByEmpId.get(m.empIdComp);
        const dcSet = doneCanonByEmpId.get(m.empIdComp);
        const dCodeSet = doneCodeByEmpId.get(m.empIdComp);

        mandTopics.forEach(tKey => {
          compStat.target++;
          const nk = normKey(tKey);
          let ok = Boolean(dSet && (dSet.has(nk) || dSet.has(tKey)));
          if (!ok && dCodeSet && codesByName.has(nk)) {
            for (const cd of codesByName.get(nk)) {
              if (dCodeSet.has(cd)) { ok = true; break; }
            }
          }
          if (!ok && dcSet && typeof canonicalTrainingTopic === 'function') {
            const ck = canonicalTrainingTopic(tKey);
            if (ck && ck.length >= 6 && dcSet.has(ck)) ok = true;
          }
          if (ok) compStat.done++;
        });
      });
    }

    // Pilih label tampilan perusahaan terbaik (paling sering muncul)
    const companyDisplayMap = new Map();
    companyLabelFreq.forEach((freqMap, key) => {
      let best = 'Kontraktor Lainnya', bestCnt = -1;
      freqMap.forEach((cnt, lbl) => {
        if (cnt > bestCnt) { best = lbl; bestCnt = cnt; }
      });
      companyDisplayMap.set(key, best);
    });

    const curYear = String(now.getFullYear());
    if (!weekSet.size) weekSet.add(isoDate(mondayOf(now)));
    if (!monthSet.size) monthSet.add(`${curYear}-${pad2(now.getMonth() + 1)}`);
    if (!yearSet.size) yearSet.add(curYear);

    const parsed = {
      mitraRoster,
      realRows,
      heRows,
      evalRows,
      mitraJcsByCompany,
      companyDisplayMap,
      weeks: Array.from(weekSet).sort().reverse(),
      months: Array.from(monthSet).sort().reverse(),
      years: Array.from(yearSet).sort().reverse()
    };

    MITRA_CACHE.realRef = realRaw;
    MITRA_CACHE.compRef = compRaw;
    MITRA_CACHE.heRef = heRaw;
    MITRA_CACHE.evalRef = evalRaw;
    MITRA_CACHE.mpIntRef = mpIntRaw;
    MITRA_CACHE.mpMitRef = mpMitRaw;
    MITRA_CACHE.mpIntWinRef = mpIntWinRef;
    MITRA_CACHE.mpMitWinRef = mpMitWinRef;
    MITRA_CACHE.jcsRef = jcsRaw;
    MITRA_CACHE.parsed = parsed;
    return parsed;
  }

  // =========================================================================
  // 2. MESIN AGREGASI MODEL MITRA & KONTRAKTOR
  // =========================================================================
  function buildMitraModel(data) {
    const parsed = getParsedMitraSources(data);
    const mode = MITRA_STATE.mode;
    const periods = mode === 'week' ? parsed.weeks : (mode === 'month' ? parsed.months : (mode === 'year' ? parsed.years : []));
    if (mode !== 'all' && !periods.includes(MITRA_STATE.period)) {
      MITRA_STATE.period = periods[0] || '';
    }
    const period = MITRA_STATE.period;
    const catFilter = MITRA_STATE.category;
    const deptFilter = MITRA_STATE.department;
    const q = (MITRA_STATE.search || '').trim().toLowerCase();

    const matchCat = c => catFilter === 'all' || c === catFilter;
    const matchDept = d => deptFilter === 'ALL' || normKey(d) === deptFilter;

    // Kumpulkan semua opsi Perusahaan & Departemen sebelum filter perusahaan spesifik
    const companyOptionCounts = new Map();
    const deptOptionMap = new Map();
    const trackDept = d => {
      const lbl = cleanText(d);
      if (!lbl) return;
      const k = normKey(lbl);
      if (k && !deptOptionMap.has(k)) deptOptionMap.set(k, lbl);
    };

    parsed.mitraRoster.forEach(m => {
      if (!matchCat('labour_supply')) return;
      trackDept(m.department);
      companyOptionCounts.set(m.companyKey, (companyOptionCounts.get(m.companyKey) || 0) + 1);
    });
    const realInPeriodCat = parsed.realRows.filter(r => inPeriod(r, mode, period) && matchCat(r.category));
    const heInPeriodCat = parsed.heRows.filter(r => inPeriod(r, mode, period) && matchCat(r.category));
    const evalInPeriodCat = parsed.evalRows.filter(r => inPeriod(r, mode, period) && matchCat(r.category));

    realInPeriodCat.forEach(r => {
      trackDept(r.department);
      companyOptionCounts.set(r.companyKey, (companyOptionCounts.get(r.companyKey) || 0) + 1);
    });
    heInPeriodCat.forEach(r => {
      trackDept(r.department);
      companyOptionCounts.set(r.companyKey, (companyOptionCounts.get(r.companyKey) || 0) + 1);
    });

    const companyOptions = Array.from(companyOptionCounts.entries())
      .map(([key, weight]) => ({
        key,
        label: parsed.companyDisplayMap.get(key) || key,
        weight
      }))
      .sort((a, b) => b.weight - a.weight || a.label.localeCompare(b.label, 'id'));

    const deptOptions = Array.from(deptOptionMap.entries())
      .map(([key, label]) => ({ key, label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'id'));

    if (MITRA_STATE.company !== 'ALL' && !companyOptionCounts.has(MITRA_STATE.company)) {
      MITRA_STATE.company = 'ALL';
    }
    if (MITRA_STATE.department !== 'ALL' && !deptOptionMap.has(MITRA_STATE.department)) {
      MITRA_STATE.department = 'ALL';
    }

    const compFilter = MITRA_STATE.company;
    const matchCompany = k => compFilter === 'ALL' || k === compFilter;
    const matchSearch = parts => {
      if (!q) return true;
      for (let i = 0; i < parts.length; i++) {
        if (String(parts[i] || '').toLowerCase().includes(q)) return true;
      }
      return false;
    };

    const filteredRoster = parsed.mitraRoster.filter(m =>
      matchCat('labour_supply') && matchCompany(m.companyKey) && matchDept(m.department)
      && matchSearch([m.empId, m.empName, m.companyRaw, m.department, m.position])
    );

    const filteredReal = realInPeriodCat.filter(r =>
      matchCompany(r.companyKey) && matchDept(r.department)
      && matchSearch([r.empId, r.empName, r.companyRaw, r.department, r.topicLabel, r.trainer, r.progLabel])
    );

    const filteredHe = heInPeriodCat.filter(r =>
      matchCompany(r.companyKey) && matchDept(r.department)
      && matchSearch([r.empId, r.empName, r.companyRaw, r.department, r.unit, r.trainingType, r.trainer, r.statusText])
    );

    const filteredEval = evalInPeriodCat.filter(r => matchCompany(r.companyKey));

    // --- Agregasi per Perusahaan (PT Mitra / Kontraktor) ---
    const compMap = new Map();
    const ensureComp = (key, catHint) => {
      let c = compMap.get(key);
      if (!c) {
        c = {
          key,
          name: parsed.companyDisplayMap.get(key) || 'Kontraktor Lainnya',
          hasLs: false,
          hasExt: false,
          manpower: 0,
          uniquePeople: new Set(),
          realTotal: 0, realDone: 0, realUndone: 0,
          safetyTotal: 0, safetyDone: 0, safetyUndone: 0,
          indTotal: 0, indDone: 0, indUndone: 0,
          heTrainTotal: 0, heTrainDone: 0,
          heRefreshTotal: 0, heRefreshDone: 0,
          heAssessTotal: 0, heAssessDone: 0,
          hours: 0,
          evalSum: 0, evalCount: 0,
          jcsTarget: 0, jcsDone: 0
        };
        const jcs = parsed.mitraJcsByCompany.get(key);
        if (jcs && catFilter !== 'external_contractor') {
          c.jcsTarget = jcs.target;
          c.jcsDone = jcs.done;
        }
        compMap.set(key, c);
      }
      if (catHint === 'labour_supply') c.hasLs = true;
      if (catHint === 'external_contractor') c.hasExt = true;
      return c;
    };

    filteredRoster.forEach(m => {
      const c = ensureComp(m.companyKey, 'labour_supply');
      c.manpower++;
    });

    const allUniquePeople = new Set();
    const progBuckets = {
      safety_mandatory: { key: 'safety_mandatory', label: 'Safety Mandatory', total: 0, done: 0, undone: 0, hours: 0, topics: new Map(), people: new Set(), sessions: new Set() },
      induction: { key: 'induction', label: 'Induksi (Induction)', total: 0, done: 0, undone: 0, hours: 0, topics: new Map(), people: new Set(), sessions: new Set() },
      he_training: { key: 'he_training', label: 'Training HE & KIMPER', total: 0, done: 0, undone: 0, hours: 0, topics: new Map(), people: new Set(), sessions: new Set() },
      non_he: { key: 'non_he', label: 'Non-HE / Lainnya', total: 0, done: 0, undone: 0, hours: 0, topics: new Map(), people: new Set(), sessions: new Set() }
    };

    const pushProgTopic = (b, topicLbl, isDone, hours, personKey, iso, trainer, companyName) => {
      b.total++;
      if (isDone) { b.done++; b.hours += hours; } else b.undone++;
      if (personKey) b.people.add(personKey);
      const sk = iso ? `${iso}|${normKey(topicLbl)}|${normKey(trainer)}` : '';
      if (sk) b.sessions.add(sk);
      let t = b.topics.get(topicLbl);
      if (!t) {
        t = { label: topicLbl, total: 0, done: 0, undone: 0, hours: 0, people: new Set(), sessions: new Set(), companies: new Set() };
        b.topics.set(topicLbl, t);
      }
      t.total++;
      if (isDone) { t.done++; t.hours += hours; } else t.undone++;
      if (personKey) t.people.add(personKey);
      if (sk) t.sessions.add(sk);
      if (companyName) t.companies.add(companyName);
    };

    filteredReal.forEach(r => {
      const c = ensureComp(r.companyKey, r.category);
      c.realTotal++;
      if (r.isDone) { c.realDone++; c.hours += r.hours; } else c.realUndone++;
      if (r.personKey) { c.uniquePeople.add(r.personKey); allUniquePeople.add(r.personKey); }
      if (r.progKey === 'safety_mandatory') {
        c.safetyTotal++;
        if (r.isDone) c.safetyDone++; else c.safetyUndone++;
      } else if (r.progKey === 'induction') {
        c.indTotal++;
        if (r.isDone) c.indDone++; else c.indUndone++;
      }
      const b = progBuckets[r.progKey] || progBuckets.non_he;
      pushProgTopic(b, r.topicLabel, r.isDone, r.hours, r.personKey, r.iso, r.trainer, c.name);
    });

    const heSummary = {
      refresh: { total: 0, done: 0, undone: 0 },
      refreshMining: { total: 0, done: 0, undone: 0 },
      refreshProc: { total: 0, done: 0, undone: 0 },
      training: { total: 0, done: 0, undone: 0 },
      assessment: { total: 0, done: 0, undone: 0 },
      preSum: 0, preCnt: 0, postSum: 0, postCnt: 0, hours: 0
    };

    filteredHe.forEach(r => {
      const c = ensureComp(r.companyKey, r.category);
      if (r.personKey) { c.uniquePeople.add(r.personKey); allUniquePeople.add(r.personKey); }
      if (r.isDone) { c.hours += r.hours; heSummary.hours += r.hours; }
      if (r.preScore != null) { heSummary.preSum += r.preScore; heSummary.preCnt++; }
      if (r.postScore != null) { heSummary.postSum += r.postScore; heSummary.postCnt++; }

      if (r.kind === 'refresh') {
        c.heRefreshTotal++; if (r.isDone) c.heRefreshDone++;
        heSummary.refresh.total++; if (r.isDone) heSummary.refresh.done++; else heSummary.refresh.undone++;
        if (r.areaKey === 'mining') { heSummary.refreshMining.total++; if (r.isDone) heSummary.refreshMining.done++; else heSummary.refreshMining.undone++; }
        else if (r.areaKey === 'processing') { heSummary.refreshProc.total++; if (r.isDone) heSummary.refreshProc.done++; else heSummary.refreshProc.undone++; }
      } else if (r.kind === 'assessment') {
        c.heAssessTotal++; if (r.isDone) c.heAssessDone++;
        heSummary.assessment.total++; if (r.isDone) heSummary.assessment.done++; else heSummary.assessment.undone++;
      } else {
        c.heTrainTotal++; if (r.isDone) c.heTrainDone++;
        heSummary.training.total++; if (r.isDone) heSummary.training.done++; else heSummary.training.undone++;
      }
      pushProgTopic(progBuckets.he_training, `${r.unit} (${r.kindLabel})`, r.isDone, r.hours, r.personKey, r.iso, r.trainer, c.name);
    });

    let evalSumAll = 0, evalCntAll = 0;
    filteredEval.forEach(ev => {
      const c = ensureComp(ev.companyKey, ev.category);
      c.evalSum += ev.rating;
      c.evalCount++;
      evalSumAll += ev.rating;
      evalCntAll++;
    });

    const companyRows = Array.from(compMap.values()).map(c => {
      const cat = c.hasLs && c.hasExt ? 'both' : (c.hasLs ? 'labour_supply' : 'external_contractor');
      const totalActivities = c.realTotal + c.heRefreshTotal + c.heTrainTotal + c.heAssessTotal;
      const doneActivities = c.realDone + c.heRefreshDone + c.heTrainDone + c.heAssessDone;
      const undoneActivities = Math.max(0, totalActivities - doneActivities);
      return {
        key: c.key,
        name: c.name,
        category: cat,
        manpower: c.manpower,
        uniquePeople: c.uniquePeople.size,
        totalActivities,
        doneActivities,
        undoneActivities,
        pctDone: calcPct(doneActivities, totalActivities),
        safetyTotal: c.safetyTotal,
        safetyDone: c.safetyDone,
        safetyUndone: c.safetyUndone,
        indTotal: c.indTotal,
        indDone: c.indDone,
        indUndone: c.indUndone,
        heOpsTotal: c.heRefreshTotal + c.heTrainTotal,
        heOpsDone: c.heRefreshDone + c.heTrainDone,
        heAssessTotal: c.heAssessTotal,
        heAssessDone: c.heAssessDone,
        hours: c.hours,
        jcsTarget: c.jcsTarget,
        jcsDone: c.jcsDone,
        jcsPct: calcPct(c.jcsDone, c.jcsTarget),
        avgRating: c.evalCount > 0 ? c.evalSum / c.evalCount : null,
        evalCount: c.evalCount
      };
    }).sort((a, b) => b.totalActivities - a.totalActivities || b.manpower - a.manpower || a.name.localeCompare(b.name, 'id'));

    // --- Tren Periode (Done vs Undone) ---
    const trendBuckets = [];
    const bucketMap = new Map();
    if (mode === 'week' && /^\d{4}-\d{2}-\d{2}$/.test(period)) {
      const [y, m, d] = period.split('-').map(Number);
      for (let i = 0; i < 7; i++) {
        const dt = new Date(y, m - 1, d + i);
        const k = isoDate(dt);
        const b = { key: k, label: `${DAY_SHORT[i]} ${dt.getDate()}`, fullLabel: `${DAY_SHORT[i]}, ${dt.getDate()} ${MON_SHORT[dt.getMonth()]} ${dt.getFullYear()}`, done: 0, undone: 0, total: 0, hours: 0 };
        trendBuckets.push(b); bucketMap.set(k, b);
      }
    } else if (mode === 'month' && /^\d{4}-\d{2}$/.test(period)) {
      const [y, m] = period.split('-').map(Number);
      const lastDay = new Date(y, m, 0).getDate();
      for (let w = 0; w < 5; w++) {
        const d1 = w * 7 + 1; if (d1 > lastDay) break;
        const d2 = Math.min(lastDay, d1 + 6);
        trendBuckets.push({ key: 'W' + (w + 1), d1, d2, label: `Pekan ${w + 1}`, fullLabel: `Pekan ${w + 1} (${d1}–${d2} ${MON_SHORT[m - 1]} ${y})`, done: 0, undone: 0, total: 0, hours: 0 });
      }
    } else if (mode === 'year' && /^\d{4}$/.test(period)) {
      const y = parseInt(period, 10);
      for (let m = 1; m <= 12; m++) {
        const mk = `${y}-${pad2(m)}`;
        const b = { key: mk, label: MON_SHORT[m - 1], fullLabel: fmtMonthLabel(mk), done: 0, undone: 0, total: 0, hours: 0 };
        trendBuckets.push(b); bucketMap.set(mk, b);
      }
    } else {
      parsed.months.slice(0, 12).reverse().forEach(mk => {
        const [y, m] = mk.split('-').map(Number);
        const b = { key: mk, label: `${MON_SHORT[m - 1]} ${String(y).slice(2)}`, fullLabel: fmtMonthLabel(mk), done: 0, undone: 0, total: 0, hours: 0 };
        trendBuckets.push(b); bucketMap.set(mk, b);
      });
    }

    const pushTrend = (dt, iso, mk, isDone, hours) => {
      if (!dt || !iso) return;
      let b = null;
      if (mode === 'week') b = bucketMap.get(iso);
      else if (mode === 'month') b = trendBuckets.find(x => dt.getDate() >= x.d1 && dt.getDate() <= x.d2);
      else b = bucketMap.get(mk);
      if (!b) return;
      if (isDone) { b.done++; b.hours += hours; } else b.undone++;
    };
    filteredReal.forEach(r => pushTrend(r.date, r.iso, r.monthKey, r.isDone, r.hours));
    filteredHe.forEach(r => pushTrend(r.date, r.iso, r.monthKey, r.isDone, r.hours));
    trendBuckets.forEach(b => { b.total = b.done + b.undone; b.pct = calcPct(b.done, b.total); });

    const finalizeProg = b => ({
      key: b.key,
      label: b.label,
      total: b.total,
      done: b.done,
      undone: b.undone,
      pct: calcPct(b.done, b.total),
      hours: b.hours,
      uniquePeople: b.people.size,
      sessions: b.sessions.size,
      topics: Array.from(b.topics.values()).map(t => ({
        label: t.label,
        total: t.total,
        done: t.done,
        undone: t.undone,
        pct: calcPct(t.done, t.total),
        hours: t.hours,
        people: t.people.size,
        sessions: t.sessions.size,
        companies: Array.from(t.companies).sort((a, x) => a.localeCompare(x, 'id'))
      })).sort((a, x) => x.total - a.total || a.label.localeCompare(x.label, 'id'))
    });

    const programSummary = [
      finalizeProg(progBuckets.safety_mandatory),
      finalizeProg(progBuckets.induction),
      finalizeProg(progBuckets.he_training),
      finalizeProg(progBuckets.non_he)
    ];

    const totManpower = filteredRoster.length;
    const totReal = filteredReal.length;
    const totRealDone = filteredReal.filter(r => r.isDone).length;
    const totRealUndone = totReal - totRealDone;
    const totHours = companyRows.reduce((s, c) => s + c.hours, 0);
    const jcsTargetAll = companyRows.reduce((s, c) => s + c.jcsTarget, 0);
    const jcsDoneAll = companyRows.reduce((s, c) => s + c.jcsDone, 0);
    const lsCompanyCount = companyRows.filter(c => c.category === 'labour_supply' || c.category === 'both').length;
    const extCompanyCount = companyRows.filter(c => c.category === 'external_contractor' || c.category === 'both').length;

    return {
      generatedAt: new Date(),
      mode,
      period,
      periods,
      periodLabel: periodLabelText(mode, period),
      category: catFilter,
      company: compFilter,
      companyLabel: compFilter === 'ALL' ? 'Semua Perusahaan' : (parsed.companyDisplayMap.get(compFilter) || compFilter),
      department: deptFilter,
      search: MITRA_STATE.search,
      companyOptions,
      deptOptions,
      totals: {
        companies: companyRows.length,
        lsCompanyCount,
        extCompanyCount,
        manpower: totManpower,
        uniquePeople: allUniquePeople.size,
        realTotal: totReal,
        realDone: totRealDone,
        realUndone: totRealUndone,
        realPct: calcPct(totRealDone, totReal),
        hours: totHours,
        jcsTarget: jcsTargetAll,
        jcsDone: jcsDoneAll,
        jcsPct: calcPct(jcsDoneAll, jcsTargetAll),
        avgRating: evalCntAll > 0 ? evalSumAll / evalCntAll : null,
        evalCount: evalCntAll
      },
      heSummary: {
        ...heSummary,
        avgPre: heSummary.preCnt > 0 ? heSummary.preSum / heSummary.preCnt : null,
        avgPost: heSummary.postCnt > 0 ? heSummary.postSum / heSummary.postCnt : null
      },
      programSummary,
      trendBuckets,
      companyRows,
      filteredHe: filteredHe.slice().sort((a, b) => (b.iso || '').localeCompare(a.iso || '') || a.companyRaw.localeCompare(b.companyRaw, 'id')),
      filteredReal: filteredReal.slice().sort((a, b) => (b.iso || '').localeCompare(a.iso || '') || a.companyRaw.localeCompare(b.companyRaw, 'id'))
    };
  }

  // =========================================================================
  // 3. GENERATOR GRAFIK SVG KHUSUS MITRA
  // =========================================================================
  function svgMitraTrend(buckets) {
    if (!buckets || !buckets.length) {
      return '<p class="py-8 text-center text-xs text-[#6B7280]">Belum ada data bertanggal pada periode &amp; filter ini.</p>';
    }
    const maxVal = Math.max(...buckets.map(b => b.total), 1);
    const step = maxVal <= 10 ? 2 : maxVal <= 25 ? 5 : maxVal <= 60 ? 10 : maxVal <= 150 ? 25 : maxVal <= 400 ? 50 : Math.ceil(maxVal / 5 / 50) * 50;
    const yMax = Math.max(step * 2, Math.ceil((maxVal * 1.18) / step) * step);
    const W = 700, H = 230, ml = 42, mr = 14, mt = 24, mb = 30;
    const iw = W - ml - mr, ih = H - mt - mb, baseY = mt + ih;
    const slotW = iw / buckets.length;
    const barW = Math.min(46, Math.max(14, slotW * 0.56));
    const yAt = v => mt + (1 - Math.max(0, Math.min(yMax, v)) / yMax) * ih;

    let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="Tren Peserta Mitra Done vs Undone" xmlns="http://www.w3.org/2000/svg">`;
    for (let g = 0; g <= yMax; g += step) {
      const y = yAt(g).toFixed(1);
      svg += `<line x1="${ml}" x2="${W - mr}" y1="${y}" y2="${y}" stroke="${g === 0 ? '#BEB7AA' : CLR.grid}" stroke-width="${g === 0 ? '1.2' : '1'}"${g === 0 ? '' : ' stroke-dasharray="3 3"'}/>`;
      svg += `<text x="${ml - 7}" y="${y}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="10.5" fill="${CLR.mute}">${fmtInt(g)}</text>`;
    }
    buckets.forEach((b, i) => {
      const cx = ml + slotW * i + slotW / 2, x = cx - barW / 2;
      const doneH = b.total > 0 ? Math.max(b.done > 0 ? 3 : 0, (b.done / yMax) * ih) : 0;
      const undoneH = b.total > 0 ? Math.max(b.undone > 0 ? 3 : 0, (b.undone / yMax) * ih) : 0;
      const yDone = baseY - doneH, yUndone = yDone - undoneH;
      const tip = `${b.fullLabel}: Total ${fmtInt(b.total)} · Done ${fmtInt(b.done)} (${fmtPct(b.pct, b.total > 0)}) · Undone ${fmtInt(b.undone)} · ${fmtHrs(b.hours)} jam`;
      svg += `<g><title>${esc(tip)}</title>`;
      if (b.total === 0) {
        svg += `<rect x="${x.toFixed(1)}" y="${(baseY - 2).toFixed(1)}" width="${barW.toFixed(1)}" height="2" rx="1" fill="#E2DDD3"/>`;
      } else {
        if (doneH > 0) svg += `<rect x="${x.toFixed(1)}" y="${yDone.toFixed(1)}" width="${barW.toFixed(1)}" height="${doneH.toFixed(1)}" rx="2" fill="${CLR.done}"/>`;
        if (undoneH > 0) svg += `<rect x="${x.toFixed(1)}" y="${yUndone.toFixed(1)}" width="${barW.toFixed(1)}" height="${undoneH.toFixed(1)}" rx="2" fill="${CLR.undone}"/>`;
        svg += `<text x="${cx.toFixed(1)}" y="${Math.max(12, yUndone - 6).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="10.5" font-weight="600" fill="${CLR.ink}">${fmtInt(b.total)}</text>`;
      }
      svg += `<text x="${cx.toFixed(1)}" y="${(baseY + 16).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="10.5" fill="${CLR.ink}">${esc(b.label)}</text></g>`;
    });
    svg += '</svg>';
    return svg;
  }

  function svgMitraDonuts(items) {
    const r = 42, cx = 56, cy = 56, circ = 2 * Math.PI * r;
    return '<div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">' + items.map(it => {
      const total = Number(it.total || 0), done = Number(it.done || 0), undone = Number(it.undone || 0);
      const pct = calcPct(done, total);
      const doneLen = total > 0 ? (done / total) * circ : 0;
      const undoneLen = total > 0 ? Math.max(0, circ - doneLen) : 0;
      const tip = `${it.title}: Done ${fmtInt(done)} (${fmtPct(pct, total > 0)}) · Undone ${fmtInt(undone)} · Total ${fmtInt(total)}`;
      return `<div class="rounded border border-[#ECE8E0] bg-[#FAF9F5] p-2.5 flex flex-col items-center text-center gap-1.5">
        <div class="min-h-[28px] flex flex-col justify-center">
          <span class="text-[11.5px] font-semibold text-[#2B190B] leading-tight">${esc(it.title)}</span>
          ${it.sub ? `<span class="text-[10px] text-[#6B7280] leading-tight">${esc(it.sub)}</span>` : ''}
        </div>
        <svg viewBox="0 0 112 112" class="w-[104px] h-[104px]" role="img" aria-label="${esc(it.title)}" xmlns="http://www.w3.org/2000/svg">
          <g><title>${esc(tip)}</title>
            <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${CLR.track}" stroke-width="11"/>
            ${total > 0 && undoneLen > 0 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#E5A5A5" stroke-width="11" stroke-dasharray="${undoneLen.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-doneLen).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>` : ''}
            ${total > 0 && doneLen > 0 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${it.color || CLR.done}" stroke-width="11" stroke-dasharray="${doneLen.toFixed(2)} ${circ.toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>` : ''}
            <text x="${cx}" y="${cy - 3}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="17" font-weight="700" fill="${CLR.ink}">${total > 0 ? pct.toFixed(1) + '%' : '—'}</text>
            <text x="${cx}" y="${cy + 14}" text-anchor="middle" font-family="${FONT_FAM}" font-size="9" font-weight="500" fill="${CLR.mute}">Done</text>
          </g>
        </svg>
        <div class="w-full flex items-center justify-between text-[10.5px] tabular-nums pt-1 border-t border-[#EFECE6]">
          <span class="text-[#15803D] font-semibold">Done ${fmtInt(done)}</span>
          <span class="text-[#C83232] font-semibold">Undone ${fmtInt(undone)}</span>
        </div>
      </div>`;
    }).join('') + '</div>';
  }

  // =========================================================================
  // 4. RENDER HALAMAN MITRA & KONTRAKTOR
  // =========================================================================
  function renderMitraTables(model) {
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const pageSize = MITRA_STATE.pageSize;

    // Tabel 3: Operator HE, Refresh & KIMPER Mitra (paginated)
    const heSub = MITRA_STATE.heSubFilter;
    const heList = heSub === 'all' ? model.filteredHe : model.filteredHe.filter(r => r.kind === heSub);
    const heTotalPages = Math.max(1, Math.ceil(heList.length / pageSize));
    MITRA_STATE.hePage = Math.min(Math.max(1, MITRA_STATE.hePage), heTotalPages);
    const heStart = window.__csvAll ? 0 : (MITRA_STATE.hePage - 1) * pageSize;
    const heSlice = heList.slice(heStart, window.__csvAll ? undefined : heStart + pageSize);
    const heBody = document.getElementById('mitra-he-tbody');
    if (heBody) {
      heBody.innerHTML = heSlice.length ? heSlice.map((r, i) => `<tr class="hover:bg-surface-container-low">
        <td class="py-2 px-2 text-center font-mono text-[#6B7280] tabular-nums">${heStart + i + 1}</td>
        <td class="py-2 px-2.5"><div class="font-semibold text-[#1F2937]">${esc(r.companyRaw)}</div><div class="mt-0.5">${catBadgeHtml(r.category)}</div></td>
        <td class="py-2 px-2 font-mono whitespace-nowrap">${esc(r.empId)}</td>
        <td class="py-2 px-2 font-medium text-[#1F2937]">${esc(r.empName)}</td>
        <td class="py-2 px-2 whitespace-nowrap font-medium">${esc(r.unit)}</td>
        <td class="py-2 px-2 whitespace-nowrap">${esc(r.kindLabel)}</td>
        <td class="py-2 px-2 whitespace-nowrap tabular-nums">${esc(fmtDateShort(r.iso))}</td>
        <td class="py-2 px-2 text-right tabular-nums">${r.hours > 0 ? fmtHrs(r.hours) + ' j' : '—'}</td>
        <td class="py-2 px-2 text-right font-mono tabular-nums">${r.preScore != null ? r.preScore.toFixed(1) : '—'}</td>
        <td class="py-2 px-2 text-right font-mono tabular-nums">${r.postScore != null ? r.postScore.toFixed(1) : '—'}</td>
        <td class="py-2 px-2 whitespace-nowrap"><span class="${r.isDone ? 'rpt-pill-done' : 'rpt-pill-undone'}">${esc(r.statusText)}</span></td>
        <td class="py-2 px-2">${esc(r.trainer)}</td>
      </tr>`).join('') : '<tr><td colspan="12" class="py-6 text-center text-[#6B7280]">Belum ada rekaman Operator HE / KIMPER Mitra pada filter &amp; periode ini.</td></tr>';
    }
    setTxt('mitra-he-page-info', heList.length
      ? `Menampilkan ${fmtInt(heStart + 1)}–${fmtInt(Math.min(heList.length, heStart + heSlice.length))} dari ${fmtInt(heList.length)} rekaman HE Mitra`
      : '0 rekaman HE Mitra');
    setTxt('mitra-he-page-num', `Hal ${MITRA_STATE.hePage} / ${heTotalPages}`);
    const hePrev = document.getElementById('mitra-he-prev');
    const heNext = document.getElementById('mitra-he-next');
    if (hePrev) hePrev.disabled = MITRA_STATE.hePage <= 1;
    if (heNext) heNext.disabled = MITRA_STATE.hePage >= heTotalPages;

    // Tabel 4: Detail Realisasi Pelatihan Individu Mitra (paginated)
    const realList = model.filteredReal;
    const realTotalPages = Math.max(1, Math.ceil(realList.length / pageSize));
    MITRA_STATE.realPage = Math.min(Math.max(1, MITRA_STATE.realPage), realTotalPages);
    const rStart = window.__csvAll ? 0 : (MITRA_STATE.realPage - 1) * pageSize;
    const rSlice = realList.slice(rStart, window.__csvAll ? undefined : rStart + pageSize);
    const realBody = document.getElementById('mitra-real-tbody');
    if (realBody) {
      realBody.innerHTML = rSlice.length ? rSlice.map((r, i) => `<tr class="hover:bg-surface-container-low">
        <td class="py-2 px-2 text-center font-mono text-[#6B7280] tabular-nums">${rStart + i + 1}</td>
        <td class="py-2 px-2 whitespace-nowrap tabular-nums">${esc(fmtDateShort(r.iso))}</td>
        <td class="py-2 px-2.5"><div class="font-semibold text-[#1F2937]">${esc(r.companyRaw)}</div><div class="mt-0.5">${catBadgeHtml(r.category)}</div></td>
        <td class="py-2 px-2 font-mono whitespace-nowrap">${esc(r.empId)}</td>
        <td class="py-2 px-2 font-medium text-[#1F2937]">${esc(r.empName)}</td>
        <td class="py-2 px-2">${esc(r.department)}</td>
        <td class="py-2 px-2 max-w-[260px] break-words font-medium">${esc(r.topicLabel)}</td>
        <td class="py-2 px-2 whitespace-nowrap">${progBadgeHtml(r.progKey, r.progLabel)}</td>
        <td class="py-2 px-2 text-right tabular-nums">${r.hours > 0 ? fmtHrs(r.hours) + ' j' : '—'}</td>
        <td class="py-2 px-2 whitespace-nowrap"><span class="${r.isDone ? 'rpt-pill-done' : 'rpt-pill-undone'}">${esc(r.statusLabel)}</span></td>
        <td class="py-2 px-2">${esc(r.trainer)}</td>
      </tr>`).join('') : '<tr><td colspan="11" class="py-6 text-center text-[#6B7280]">Belum ada realisasi pelatihan Mitra pada filter &amp; periode ini.</td></tr>';
    }
    setTxt('mitra-real-page-info', realList.length
      ? `Menampilkan ${fmtInt(rStart + 1)}–${fmtInt(Math.min(realList.length, rStart + rSlice.length))} dari ${fmtInt(realList.length)} realisasi pelatihan Mitra`
      : '0 realisasi pelatihan Mitra');
    setTxt('mitra-real-page-num', `Hal ${MITRA_STATE.realPage} / ${realTotalPages}`);
    const rPrev = document.getElementById('mitra-real-prev');
    const rNext = document.getElementById('mitra-real-next');
    if (rPrev) rPrev.disabled = MITRA_STATE.realPage <= 1;
    if (rNext) rNext.disabled = MITRA_STATE.realPage >= realTotalPages;
  }

  function renderMitraDashboard(data) {
    const panel = document.getElementById('panel-mitra');
    if (!panel) return;
    const model = buildMitraModel(data || window.EXCEL_DATA || {});
    lastMitraModel = model;
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

    // --- Sinkronkan kontrol filter ---
    document.querySelectorAll('[data-mitra-mode]').forEach(btn => {
      const on = btn.getAttribute('data-mitra-mode') === model.mode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    document.querySelectorAll('[data-mitra-cat]').forEach(btn => {
      const on = btn.getAttribute('data-mitra-cat') === model.category;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    document.querySelectorAll('[data-mitra-he-sub]').forEach(btn => {
      const on = btn.getAttribute('data-mitra-he-sub') === MITRA_STATE.heSubFilter;
      btn.className = 'px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors ' + (on
        ? 'bg-[#1D3B2F] text-white'
        : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container');
    });

    const pSel = document.getElementById('mitra-period-select');
    if (pSel) {
      if (model.mode === 'all') {
        pSel.disabled = true;
        pSel.innerHTML = `<option value="">${esc(model.periodLabel)}</option>`;
      } else {
        pSel.disabled = !model.periods.length;
        pSel.innerHTML = model.periods.map(p => {
          const lbl = model.mode === 'week' ? fmtWeekLabel(p) : (model.mode === 'month' ? fmtMonthLabel(p) : ('Tahun ' + p));
          return `<option value="${esc(p)}"${p === model.period ? ' selected' : ''}>${esc(lbl)}</option>`;
        }).join('') || '<option value="">Belum ada data bertanggal</option>';
      }
    }
    const pIdx = model.periods.indexOf(model.period);
    const pPrev = document.getElementById('mitra-prev-btn');
    const pNext = document.getElementById('mitra-next-btn');
    if (pPrev) pPrev.disabled = model.mode === 'all' || pIdx === -1 || pIdx >= model.periods.length - 1;
    if (pNext) pNext.disabled = model.mode === 'all' || pIdx <= 0;

    const coSel = document.getElementById('mitra-company-select');
    if (coSel) {
      coSel.innerHTML = `<option value="ALL">Semua Perusahaan (${fmtInt(model.companyOptions.length)} PT)</option>`
        + model.companyOptions.map(c => `<option value="${esc(c.key)}"${c.key === model.company ? ' selected' : ''}>${esc(c.label)}</option>`).join('');
      coSel.value = model.company;
    }
    const deptSel = document.getElementById('mitra-dept-select');
    if (deptSel) {
      deptSel.innerHTML = `<option value="ALL">Semua Departemen</option>`
        + model.deptOptions.map(d => `<option value="${esc(d.key)}"${d.key === model.department ? ' selected' : ''}>${esc(d.label)}</option>`).join('');
      deptSel.value = model.department;
    }
    const searchEl = document.getElementById('mitra-search-input');
    if (searchEl && searchEl.value !== MITRA_STATE.search) searchEl.value = MITRA_STATE.search;

    const hasLocalFilter = model.category !== 'all' || model.company !== 'ALL' || model.department !== 'ALL' || Boolean(MITRA_STATE.search.trim());
    const resetBtn = document.getElementById('mitra-reset-btn');
    if (resetBtn) resetBtn.classList.toggle('hidden', !hasLocalFilter);

    const t = model.totals;
    const h = model.heSummary;
    const smProg = model.programSummary.find(p => p.key === 'safety_mandatory') || { total: 0, done: 0, undone: 0, hours: 0, topics: [] };
    const indProg = model.programSummary.find(p => p.key === 'induction') || { total: 0, done: 0, undone: 0, hours: 0, topics: [] };
    setTxt('mitra-status-pill', `${fmtInt(t.companies)} PT Mitra · ${model.periodLabel}`);

    // --- 6 Kartu KPI Mitra ---
    const kpiHost = document.getElementById('mitra-kpi-grid');
    if (kpiHost) {
      const kpiCard = (accent, label, val, sub, foot, badge) => `
        <div class="esc-tile" style="border-left-color:${accent}">
          <div>
            <div class="esc-tile-head">
              <span class="esc-tile-label">${esc(label)}</span>
              ${badge ? `<span class="esc-tile-badge">${esc(badge)}</span>` : ''}
            </div>
            <div class="esc-tile-val">${esc(val)}</div>
            <div class="esc-tile-sub">${esc(sub)}</div>
          </div>
          <div class="esc-tile-detail" title="${esc(foot)}">${esc(foot)}</div>
        </div>`;

      kpiHost.innerHTML = [
        kpiCard(CLR.gold, 'PERUSAHAAN MITRA', `${fmtInt(t.companies)} PT`, 'Perusahaan di luar internal MDKA', `${fmtInt(t.lsCompanyCount)} Labour Supply · ${fmtInt(t.extCompanyCount)} Kontraktor Eksternal`, model.company === 'ALL' ? 'Semua PT' : '1 PT dipilih'),
        kpiCard(CLR.primary, 'MANPOWER & PESERTA UNIK', fmtInt(t.uniquePeople), 'Peserta unik terlatih pada periode', `Roster manpower_mitra aktif: ${fmtInt(t.manpower)} personel`, ''),
        kpiCard(CLR.done, 'REALISASI & JAM BELAJAR', `${fmtInt(t.realTotal)} Peserta`, `${fmtHrs(t.hours)} total jam belajar`, `Done ${fmtInt(t.realDone)} (${fmtPct(t.realPct, t.realTotal > 0)}) · Undone ${fmtInt(t.realUndone)}`, t.avgRating != null ? `★ ${t.avgRating.toFixed(2)}` : ''),
        kpiCard(CLR.done, 'KEPATUHAN SAFETY MANDATORY', t.jcsTarget > 0 ? `${t.jcsPct.toFixed(1)}%` : `${fmtInt(smProg.done)} Done`, t.jcsTarget > 0 ? 'Kepatuhan JCS manpower_mitra' : 'Realisasi 18 modul Safety Mandatory', t.jcsTarget > 0 ? `JCS: ${fmtInt(t.jcsDone)}/${fmtInt(t.jcsTarget)} · Periode: ${fmtInt(smProg.total)} peserta` : `${fmtInt(smProg.done)} selesai · ${fmtInt(smProg.undone)} belum`, '18 Modul'),
        kpiCard(CLR.blue, 'INDUKSI & PROGRAM LAIN', `${fmtInt(indProg.total)} Induksi`, `${fmtInt(indProg.done)} selesai · ${fmtInt(indProg.undone)} belum`, `Jam Induksi: ${fmtHrs(indProg.hours)}j · Safety: ${fmtInt(smProg.total)} · Non-HE: ${fmtInt((model.programSummary[3] || {}).total || 0)}`, ''),
        kpiCard(CLR.goldDeep, 'OPERATOR HE & KIMPER MITRA', `${fmtInt(h.refresh.total + h.training.total + h.assessment.total)} Rekaman`, `Refresh ${fmtPct(calcPct(h.refresh.done, h.refresh.total), h.refresh.total > 0)} · KIMPER ${fmtPct(calcPct(h.assessment.done, h.assessment.total), h.assessment.total > 0)}`, `Refresh ${fmtInt(h.refresh.done)}/${fmtInt(h.refresh.total)} · Assess ${fmtInt(h.assessment.done)}/${fmtInt(h.assessment.total)}` + (h.avgPost != null ? ` · Post ${h.avgPost.toFixed(1)}` : ''), h.avgPre != null && h.avgPost != null ? `Pre ${h.avgPre.toFixed(0)}→${h.avgPost.toFixed(0)}` : '')
      ].join('');
    }

    // --- Grafik 1: Tren Peserta Mitra ---
    const trChart = document.getElementById('mitra-trend-chart');
    if (trChart) trChart.innerHTML = svgMitraTrend(model.trendBuckets);
    setTxt('mitra-trend-sub', `${model.periodLabel} · ${model.companyLabel} · Realisasi ${fmtInt(t.realTotal)} + HE ${fmtInt(model.filteredHe.length)} rekaman.`);

    // --- Grafik 2: Cakupan Program Mitra ---
    const progHost = document.getElementById('mitra-program-bars');
    if (progHost) {
      const maxP = Math.max(1, ...model.programSummary.map(p => p.total));
      const clrMap = { safety_mandatory: CLR.done, induction: CLR.blue, he_training: CLR.gold, non_he: CLR.slate };
      progHost.innerHTML = model.programSummary.map(p => {
        const w = p.total > 0 ? Math.max(3, (p.total / maxP) * 100) : 0;
        return `<div class="flex flex-col gap-1">
          <div class="flex items-center justify-between gap-2 text-xs">
            <div class="flex items-center gap-1.5 min-w-0">${progBadgeHtml(p.key, p.label)}<span class="text-[11px] text-[#6B7280] tabular-nums">${fmtInt(p.uniquePeople)} orang</span></div>
            <div class="flex items-center gap-2 shrink-0 text-[11px] tabular-nums"><span class="font-bold text-[#1F2937]">${fmtInt(p.total)}</span><span class="text-[#15803D]">D:${fmtInt(p.done)}</span><span class="text-[#6B7280]">${fmtHrs(p.hours)}j</span></div>
          </div>
          <div class="h-2 rounded bg-surface-container overflow-hidden"><div class="h-full rounded" style="width:${w.toFixed(1)}%;background:${clrMap[p.key] || CLR.slate}"></div></div>
        </div>`;
      }).join('');
    }

    // --- Grafik 3: Top 12 Perusahaan Mitra ---
    const topCoHost = document.getElementById('mitra-top-companies-chart');
    if (topCoHost) {
      const topCos = model.companyRows.slice(0, 12);
      if (!topCos.length) {
        topCoHost.innerHTML = '<p class="py-6 text-center text-xs text-[#6B7280]">Belum ada data perusahaan mitra pada filter ini.</p>';
      } else {
        const maxAct = Math.max(1, ...topCos.map(c => c.totalActivities || c.manpower));
        topCoHost.innerHTML = topCos.map(c => {
          const val = c.totalActivities || c.manpower;
          const totalW = Math.max(4, (val / maxAct) * 100);
          const doneShare = c.totalActivities > 0 ? (c.doneActivities / c.totalActivities) * 100 : 100;
          const isPicked = model.company === c.key;
          return `<div role="button" tabindex="0" onclick="setMitraCompanyFilter(${JSON.stringify(isPicked ? 'ALL' : c.key).replace(/"/g, '&quot;')})" class="ds-clickable-row rounded px-2 py-1.5 border ${isPicked ? 'border-primary bg-[#FAF6EC]' : 'border-transparent hover:bg-surface-container-low'} flex flex-col gap-1 cursor-pointer" title="Klik untuk memfilter khusus ${esc(c.name)}">
            <div class="flex items-center justify-between gap-2 text-xs">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="font-semibold text-[#1F2937] truncate">${esc(c.name)}</span>
                ${catBadgeHtml(c.category)}
              </div>
              <div class="flex items-center gap-2 shrink-0 text-[11px] tabular-nums">
                <span class="font-bold text-[#1F2937]">${fmtInt(c.totalActivities)} keg</span>
                <span class="text-[#6B7280]">${fmtHrs(c.hours)}j</span>
                ${c.manpower > 0 ? `<span class="text-[#8A5F0F] font-medium">${fmtInt(c.manpower)} MP</span>` : ''}
              </div>
            </div>
            <div class="h-2 rounded bg-surface-container overflow-hidden">
              <div class="h-full flex" style="width:${totalW.toFixed(1)}%">
                <div class="h-full bg-[#15803D]" style="width:${doneShare.toFixed(1)}%"></div>
                <div class="h-full bg-[#E5A5A5]" style="width:${(100 - doneShare).toFixed(1)}%"></div>
              </div>
            </div>
          </div>`;
        }).join('');
      }
    }

    // --- Grafik 4: 3 Donut Operator HE & KIMPER Mitra ---
    const heDonutHost = document.getElementById('mitra-he-donuts');
    if (heDonutHost) {
      heDonutHost.innerHTML = svgMitraDonuts([
        { title: 'Refresh Operator', sub: `Min ${fmtInt(h.refreshMining.total)} · Proc ${fmtInt(h.refreshProc.total)}`, total: h.refresh.total, done: h.refresh.done, undone: h.refresh.undone, color: CLR.done },
        { title: 'Training HE', sub: 'Heavy Equipment', total: h.training.total, done: h.training.done, undone: h.training.undone, color: CLR.gold },
        { title: 'Assessment KIMPER', sub: 'Kelulusan Kompeten', total: h.assessment.total, done: h.assessment.done, undone: h.assessment.undone, color: CLR.blue }
      ]);
    }
    const heFoot = document.getElementById('mitra-he-donut-foot');
    if (heFoot) {
      heFoot.innerHTML = `<span>Total Jam HE Mitra: <b class="text-on-surface">${fmtHrs(h.hours)} jam</b></span><span>Rata-rata Nilai: <b class="text-on-surface">Pre ${h.avgPre != null ? h.avgPre.toFixed(1) : '—'} → Post ${h.avgPost != null ? h.avgPost.toFixed(1) : '—'}</b></span>`;
    }

    // --- Tabel 1: Rekap per Perusahaan (PT Mitra / Kontraktor) ---
    setTxt('mitra-company-count', `${fmtInt(model.companyRows.length)} perusahaan`);
    const coTbody = document.getElementById('mitra-company-tbody');
    const coTfoot = document.getElementById('mitra-company-tfoot');
    if (coTbody) {
      coTbody.innerHTML = model.companyRows.length ? model.companyRows.map((c, i) => `<tr class="hover:bg-surface-container-low cursor-pointer ${model.company === c.key ? 'bg-[#FAF6EC]' : ''}" onclick="setMitraCompanyFilter(${JSON.stringify(model.company === c.key ? 'ALL' : c.key).replace(/"/g, '&quot;')})" title="Klik untuk filter ke ${esc(c.name)}">
        <td class="py-2 px-2 text-center font-mono text-[#6B7280] tabular-nums">${i + 1}</td>
        <td class="py-2 px-2.5"><div class="font-bold text-[#1F2937]">${esc(c.name)}</div><div class="mt-0.5">${catBadgeHtml(c.category)}</div></td>
        <td class="py-2 px-2 text-right tabular-nums font-medium">${c.manpower > 0 ? fmtInt(c.manpower) : '<span class="text-[#9CA3AF]">—</span>'}</td>
        <td class="py-2 px-2 text-right tabular-nums font-semibold">${fmtInt(c.uniquePeople)}</td>
        <td class="py-2 px-2 text-right tabular-nums"><span class="text-[#15803D] font-semibold">${fmtInt(c.safetyDone)}</span><span class="text-[#6B7280]">/${fmtInt(c.safetyTotal)}</span></td>
        <td class="py-2 px-2 text-right tabular-nums"><span class="text-[#1D4ED8] font-semibold">${fmtInt(c.indDone)}</span><span class="text-[#6B7280]">/${fmtInt(c.indTotal)}</span></td>
        <td class="py-2 px-2 text-right tabular-nums">${fmtInt(c.heOpsDone)}<span class="text-[#6B7280]">/${fmtInt(c.heOpsTotal)}</span></td>
        <td class="py-2 px-2 text-right tabular-nums">${fmtInt(c.heAssessDone)}<span class="text-[#6B7280]">/${fmtInt(c.heAssessTotal)}</span></td>
        <td class="py-2 px-2 text-right tabular-nums font-semibold text-[#8A5F0F]">${fmtHrs(c.hours)} j</td>
        <td class="py-2 px-2 text-right">${c.jcsTarget > 0 ? pctPill(c.jcsPct, true) : '<span class="text-[#9CA3AF] text-[10.5px]">Non-JCS</span>'}</td>
        <td class="py-2 px-2.5 text-right tabular-nums font-semibold">${c.avgRating != null ? `<span class="text-[#15803D]">★ ${c.avgRating.toFixed(2)}</span> <span class="text-[10px] text-[#6B7280]">(${fmtInt(c.evalCount)})</span>` : '<span class="text-[#9CA3AF]">—</span>'}</td>
      </tr>`).join('') : '<tr><td colspan="11" class="py-6 text-center text-[#6B7280]">Tidak ada perusahaan mitra pada filter &amp; periode terpilih.</td></tr>';
    }
    if (coTfoot) {
      const totSafetyDone = model.companyRows.reduce((s, c) => s + c.safetyDone, 0);
      const totSafety = model.companyRows.reduce((s, c) => s + c.safetyTotal, 0);
      const totIndDone = model.companyRows.reduce((s, c) => s + c.indDone, 0);
      const totInd = model.companyRows.reduce((s, c) => s + c.indTotal, 0);
      const totHeOpsDone = model.companyRows.reduce((s, c) => s + c.heOpsDone, 0);
      const totHeOps = model.companyRows.reduce((s, c) => s + c.heOpsTotal, 0);
      const totHeAsDone = model.companyRows.reduce((s, c) => s + c.heAssessDone, 0);
      const totHeAs = model.companyRows.reduce((s, c) => s + c.heAssessTotal, 0);
      coTfoot.innerHTML = model.companyRows.length ? `<tr class="bg-surface-container-high font-semibold">
        <td class="py-2 px-2.5" colspan="2">Total Seluruh Mitra (${fmtInt(model.companyRows.length)} PT)</td>
        <td class="py-2 px-2 text-right tabular-nums">${fmtInt(t.manpower)}</td>
        <td class="py-2 px-2 text-right tabular-nums">${fmtInt(t.uniquePeople)}</td>
        <td class="py-2 px-2 text-right tabular-nums">${fmtInt(totSafetyDone)}/${fmtInt(totSafety)}</td>
        <td class="py-2 px-2 text-right tabular-nums">${fmtInt(totIndDone)}/${fmtInt(totInd)}</td>
        <td class="py-2 px-2 text-right tabular-nums">${fmtInt(totHeOpsDone)}/${fmtInt(totHeOps)}</td>
        <td class="py-2 px-2 text-right tabular-nums">${fmtInt(totHeAsDone)}/${fmtInt(totHeAs)}</td>
        <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F]">${fmtHrs(t.hours)} j</td>
        <td class="py-2 px-2 text-right tabular-nums">${t.jcsTarget > 0 ? t.jcsPct.toFixed(1) + '%' : '—'}</td>
        <td class="py-2 px-2.5 text-right tabular-nums">${t.avgRating != null ? `★ ${t.avgRating.toFixed(2)} (${fmtInt(t.evalCount)})` : '—'}</td>
      </tr>` : '';
    }

    // --- Tabel 2: Detail Terpisah Safety Mandatory vs Induksi Mitra ---
    const detailHost = document.getElementById('mitra-safety-ind-detail');
    if (detailHost) {
      const renderDetailCard = (p, accent, note) => {
        const rows = (p.topics || []).length ? p.topics.map((tp, idx) => `<tr class="align-top hover:bg-surface-container-low">
          <td class="py-1.5 px-2 text-center font-mono text-[#6B7280] tabular-nums">${idx + 1}</td>
          <td class="py-1.5 px-2">
            <div class="font-semibold text-[#1F2937] leading-snug">${esc(tp.label)}</div>
            ${tp.companies.length ? `<div class="text-[10px] text-[#6B7280] mt-0.5">${esc(tp.companies.slice(0, 3).join(', '))}${tp.companies.length > 3 ? ` +${tp.companies.length - 3} PT` : ''}</div>` : ''}
          </td>
          <td class="py-1.5 px-2 text-right tabular-nums">${fmtInt(tp.sessions)}</td>
          <td class="py-1.5 px-2 text-right tabular-nums">${fmtInt(tp.people)}</td>
          <td class="py-1.5 px-2 text-right tabular-nums font-semibold">${fmtInt(tp.total)}</td>
          <td class="py-1.5 px-2 text-right tabular-nums font-semibold text-[#15803D]">${fmtInt(tp.done)}</td>
          <td class="py-1.5 px-2 text-right tabular-nums font-semibold ${tp.undone > 0 ? 'text-[#C83232]' : 'text-[#9CA3AF]'}">${fmtInt(tp.undone)}</td>
          <td class="py-1.5 px-2 text-right whitespace-nowrap">${pctPill(tp.pct, tp.total > 0)}</td>
          <td class="py-1.5 px-2 text-right tabular-nums whitespace-nowrap">${fmtHrs(tp.hours)} j</td>
        </tr>`).join('') : '<tr><td colspan="9" class="py-5 text-center text-[#6B7280]">Belum ada data pada periode &amp; filter ini.</td></tr>';

        return `<div class="bg-surface-container-lowest p-space-md rounded-lg shadow-sm border border-surface-container flex flex-col gap-2.5" style="border-top:2.5px solid ${accent}">
          <div class="flex flex-wrap items-start justify-between gap-2 border-b border-surface-container pb-2">
            <div>
              <h4 class="font-headline-sm text-headline-sm font-semibold text-on-surface">Detail ${esc(p.label)} — Mitra</h4>
              <p class="text-[11px] text-[#6B7280] mt-0.5">${esc(note)}</p>
            </div>
            <div class="flex items-center gap-1.5 text-[11px] tabular-nums">
              <span class="px-2 py-0.5 rounded bg-[#F7F5F0] border border-[#E6E2DA] font-semibold">${fmtInt(p.total)} pes · ${fmtInt(p.uniquePeople)} org · ${fmtHrs(p.hours)}j</span>
              ${pctPill(p.pct, p.total > 0)}
            </div>
          </div>
          <div class="overflow-x-auto rounded border border-surface-container">
            <table class="w-full text-left text-xs">
              <thead class="bg-surface-container-high text-on-surface-variant uppercase text-[10.5px]"><tr>
                <th class="py-1.5 px-2 w-8 text-center">No</th>
                <th class="py-1.5 px-2">Topik / Modul &amp; PT</th>
                <th class="py-1.5 px-2 text-right">Sesi</th>
                <th class="py-1.5 px-2 text-right">Orang</th>
                <th class="py-1.5 px-2 text-right">Peserta</th>
                <th class="py-1.5 px-2 text-right">Done</th>
                <th class="py-1.5 px-2 text-right">Undone</th>
                <th class="py-1.5 px-2 text-right">% Done</th>
                <th class="py-1.5 px-2 text-right">Jam</th>
              </tr></thead>
              <tbody class="divide-y divide-surface-container">${rows}</tbody>
            </table>
          </div>
        </div>`;
      };

      detailHost.innerHTML =
        renderDetailCard(smProg, CLR.done, '18 modul Safety Mandatory peserta Mitra & Kontraktor (terpisah dari Induksi)') +
        renderDetailCard(indProg, CLR.blue, 'General OHSE Induction, HR Induction, Site Induction & Orientasi Mitra');
    }

    renderMitraTables(model);
  }

  // =========================================================================
  // 5. EKSPOR MULTI-FORMAT KHUSUS MITRA (EXCEL MULTI-SHEET, CSV, PDF, SALIN)
  // =========================================================================
  function notify(msg) {
    if (typeof showToastNotification === 'function') showToastNotification(msg);
  }
  function saveBlob(blob, filename) {
    const a = document.createElement('a'), url = URL.createObjectURL(blob);
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function buildMitraExcelXml(model) {
    const xe = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const rowXml = (cells, style) => '<Row>' + cells.map(c => {
      const isNum = typeof c === 'number' && Number.isFinite(c);
      const st = style ? ` ss:StyleID="${style}"` : '';
      return `<Cell${st}><Data ss:Type="${isNum ? 'Number' : 'String'}">${xe(c)}</Data></Cell>`;
    }).join('') + '</Row>';
    const sheetXml = (name, rows) => `<Worksheet ss:Name="${xe(name.slice(0, 31))}"><Table>${rows.join('')}</Table></Worksheet>`;
    const t = model.totals, h = model.heSummary;

    const s1 = [
      rowXml(['LAPORAN MONITORING MITRA & KONTRAKTOR — PANI GOLD PROJECT'], 'Title'),
      rowXml([`Periode: ${model.periodLabel} | Perusahaan: ${model.companyLabel} | Kategori: ${model.category}`]),
      rowXml([]),
      rowXml(['Metrik', 'Nilai', 'Keterangan'], 'Head'),
      rowXml(['Perusahaan Mitra Aktif', t.companies, `${t.lsCompanyCount} Labour Supply, ${t.extCompanyCount} Kontraktor Eksternal`]),
      rowXml(['Manpower Mitra Aktif (Roster)', t.manpower, 'Dari manpower_mitra']),
      rowXml(['Peserta Unik Terlatih', t.uniquePeople, 'Unik ID/Nama periode terpilih']),
      rowXml(['Realisasi Training Mitra', t.realTotal, `Done ${t.realDone} (${t.realPct.toFixed(1)}%) | Undone ${t.realUndone}`]),
      rowXml(['Total Jam Belajar Mitra', Number(t.hours.toFixed(1)), 'Man-Hours (Realisasi + HE)']),
      rowXml(['Kepatuhan Safety Mandatory (JCS)', t.jcsTarget > 0 ? Number(t.jcsPct.toFixed(1)) : 0, `${t.jcsDone} / ${t.jcsTarget} target wajib`]),
      rowXml(['Refresh Operator Mitra', h.refresh.total, `Done ${h.refresh.done} | Undone ${h.refresh.undone}`]),
      rowXml(['Assessment HE / KIMPER Mitra', h.assessment.total, `Kompeten ${h.assessment.done} | Belum ${h.assessment.undone}`]),
      rowXml(['Rata-rata Rating Evaluasi', t.avgRating != null ? Number(t.avgRating.toFixed(2)) : '-', `${t.evalCount} responden`]),
      rowXml([]),
      rowXml(['Program', 'Total Peserta', 'Orang Unik', 'Sesi', 'Done', 'Undone', '% Done', 'Jam Belajar'], 'Head'),
      ...model.programSummary.map(p => rowXml([p.label, p.total, p.uniquePeople, p.sessions, p.done, p.undone, Number(p.pct.toFixed(1)), Number(p.hours.toFixed(1))]))
    ];

    const s2 = [
      rowXml(['No', 'Perusahaan (PT)', 'Kategori', 'Manpower Aktif', 'Peserta Unik', 'Safety Done', 'Safety Total', 'Induksi Done', 'Induksi Total', 'HE Ops Done', 'HE Ops Total', 'KIMPER Kompeten', 'KIMPER Total', 'Jam Belajar', 'Kepatuhan JCS (%)', 'Avg Rating'], 'Head'),
      ...model.companyRows.map((c, i) => rowXml([
        i + 1, c.name, c.category, c.manpower, c.uniquePeople,
        c.safetyDone, c.safetyTotal, c.indDone, c.indTotal,
        c.heOpsDone, c.heOpsTotal, c.heAssessDone, c.heAssessTotal,
        Number(c.hours.toFixed(1)), c.jcsTarget > 0 ? Number(c.jcsPct.toFixed(1)) : '-',
        c.avgRating != null ? Number(c.avgRating.toFixed(2)) : '-'
      ]))
    ];

    const smProg = model.programSummary.find(p => p.key === 'safety_mandatory') || { topics: [] };
    const indProg = model.programSummary.find(p => p.key === 'induction') || { topics: [] };
    const s3 = [
      rowXml(['Kelompok', 'Topik / Modul', 'Sesi', 'Orang Unik', 'Total Peserta', 'Done', 'Undone', '% Done', 'Jam', 'Perusahaan Terlibat'], 'Head'),
      ...smProg.topics.map(tp => rowXml(['Safety Mandatory', tp.label, tp.sessions, tp.people, tp.total, tp.done, tp.undone, Number(tp.pct.toFixed(1)), Number(tp.hours.toFixed(1)), tp.companies.join(', ')])),
      ...indProg.topics.map(tp => rowXml(['Induksi', tp.label, tp.sessions, tp.people, tp.total, tp.done, tp.undone, Number(tp.pct.toFixed(1)), Number(tp.hours.toFixed(1)), tp.companies.join(', ')]))
    ];

    const s4 = [
      rowXml(['No', 'Perusahaan', 'Kategori', 'ID', 'Nama Operator', 'Unit', 'Jenis', 'Tanggal', 'Durasi (Jam)', 'Pre-Test', 'Post-Test', 'Status', 'Instruktur'], 'Head'),
      ...model.filteredHe.map((r, i) => rowXml([
        i + 1, r.companyRaw, r.category, r.empId, r.empName, r.unit, r.kindLabel, r.iso || '-',
        Number(r.hours.toFixed(1)), r.preScore != null ? r.preScore : '-', r.postScore != null ? r.postScore : '-', r.statusText, r.trainer
      ]))
    ];

    const s5 = [
      rowXml(['No', 'Tanggal', 'Perusahaan', 'Kategori', 'ID', 'Nama Peserta', 'Departemen', 'Topik Pelatihan', 'Program', 'Durasi (Jam)', 'Status', 'Trainer'], 'Head'),
      ...model.filteredReal.map((r, i) => rowXml([
        i + 1, r.iso || '-', r.companyRaw, r.category, r.empId, r.empName, r.department, r.topicLabel, r.progLabel,
        Number(r.hours.toFixed(1)), r.statusLabel, r.trainer
      ]))
    ];

    return `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Title"><Font ss:Bold="1" ss:Size="13" ss:Color="#1D3B2F"/></Style>
    <Style ss:ID="Head"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#1D3B2F" ss:Pattern="Solid"/></Style>
  </Styles>
  ${sheetXml('Ringkasan Mitra', s1)}
  ${sheetXml('Rekap Perusahaan', s2)}
  ${sheetXml('Safety & Induksi', s3)}
  ${sheetXml('Operator HE Mitra', s4)}
  ${sheetXml('Realisasi Mitra', s5)}
</Workbook>`;
  }

  window.exportMitraExcel = function () {
    const model = lastMitraModel || buildMitraModel(window.EXCEL_DATA || {});
    const xml = buildMitraExcelXml(model);
    const slug = model.company === 'ALL' ? 'Semua_PT' : model.companyLabel.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 28);
    saveBlob(new Blob(['\uFEFF' + xml], { type: 'application/vnd.ms-excel;charset=utf-8;' }), `Laporan_Mitra_${slug}_${isoDate(new Date())}.xls`);
    notify(`Excel Laporan Mitra (${fmtInt(model.companyRows.length)} PT, 5 sheet) berhasil diunduh.`);
  };

  window.exportMitraCSV = function () {
    const model = lastMitraModel || buildMitraModel(window.EXCEL_DATA || {});
    const cell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const lines = [
      ['No', 'Perusahaan (PT)', 'Kategori', 'Manpower Aktif', 'Peserta Unik', 'Safety Done', 'Safety Total', 'Induksi Done', 'Induksi Total', 'HE Ops Done', 'HE Ops Total', 'KIMPER Kompeten', 'KIMPER Total', 'Jam Belajar', 'Kepatuhan JCS (%)', 'Avg Rating']
    ];
    model.companyRows.forEach((c, i) => lines.push([
      i + 1, c.name, c.category, c.manpower, c.uniquePeople,
      c.safetyDone, c.safetyTotal, c.indDone, c.indTotal,
      c.heOpsDone, c.heOpsTotal, c.heAssessDone, c.heAssessTotal,
      c.hours.toFixed(1), c.jcsTarget > 0 ? c.jcsPct.toFixed(1) : '-',
      c.avgRating != null ? c.avgRating.toFixed(2) : '-'
    ]));
    saveBlob(new Blob(['\uFEFF' + lines.map(l => l.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' }), `Rekap_Mitra_Kontraktor_${isoDate(new Date())}.csv`);
    notify(`CSV Rekap Mitra (${fmtInt(model.companyRows.length)} PT) berhasil diunduh.`);
  };

  window.exportMitraPDF = function () {
    const model = lastMitraModel || buildMitraModel(window.EXCEL_DATA || {});
    const t = model.totals, h = model.heSummary;
    const w = window.open('', '_blank', 'width=1180,height=820');
    if (!w) { notify('Popup diblokir browser — izinkan popup untuk mencetak PDF Mitra.'); return; }
    const rowsHtml = model.companyRows.map((c, i) => `<tr>
      <td style="text-align:center">${i + 1}</td>
      <td><b>${esc(c.name)}</b></td>
      <td>${c.category === 'labour_supply' ? 'Labour Supply' : (c.category === 'both' ? 'LS + Eksternal' : 'Kontraktor Eksternal')}</td>
      <td style="text-align:right">${fmtInt(c.manpower)}</td>
      <td style="text-align:right">${fmtInt(c.uniquePeople)}</td>
      <td style="text-align:right">${fmtInt(c.safetyDone)}/${fmtInt(c.safetyTotal)}</td>
      <td style="text-align:right">${fmtInt(c.indDone)}/${fmtInt(c.indTotal)}</td>
      <td style="text-align:right">${fmtInt(c.heOpsDone)}/${fmtInt(c.heOpsTotal)}</td>
      <td style="text-align:right">${fmtInt(c.heAssessDone)}/${fmtInt(c.heAssessTotal)}</td>
      <td style="text-align:right">${fmtHrs(c.hours)} j</td>
      <td style="text-align:right">${c.jcsTarget > 0 ? c.jcsPct.toFixed(1) + '%' : '—'}</td>
    </tr>`).join('');
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Laporan Mitra &amp; Kontraktor — Pani Gold Project</title>
      <style>
        @page{size:A4 landscape;margin:10mm}
        body{font-family:IBM Plex Sans,Segoe UI,Arial,sans-serif;color:#1F2937;margin:0;padding:12px;font-size:11px}
        h1{margin:0;font-size:16px;color:#1D3B2F}
        .sub{color:#6B7280;margin:3px 0 10px;font-size:11px}
        .grid{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin-bottom:12px}
        .kpi{background:#F6F5F0;border:1px solid #E5E0D5;border-left:3.5px solid #B29146;border-radius:6px;padding:8px 10px}
        .kpi .l{font-size:9px;text-transform:uppercase;font-weight:700;color:#667085}
        .kpi .v{font-size:16px;font-weight:800;color:#1D3B2F;margin:2px 0}
        .kpi .s{font-size:9.5px;color:#4B5563}
        table{width:100%;border-collapse:collapse;font-size:10px}
        th{background:#1D3B2F;color:#fff;padding:6px 5px;text-align:left}
        td{border-bottom:1px solid #E5E7EB;padding:5px}
        tr:nth-child(even){background:#FAF9F5}
      </style></head><body>
      <h1>LAPORAN MONITORING MITRA &amp; KONTRAKTOR — PANI GOLD PROJECT</h1>
      <div class="sub">Periode: <b>${esc(model.periodLabel)}</b> | Perusahaan: <b>${esc(model.companyLabel)}</b> | Dicetak: ${new Date().toLocaleString('id-ID')}</div>
      <div class="grid">
        <div class="kpi"><div class="l">Perusahaan Mitra</div><div class="v">${fmtInt(t.companies)} PT</div><div class="s">${fmtInt(t.lsCompanyCount)} LS · ${fmtInt(t.extCompanyCount)} Ekst</div></div>
        <div class="kpi"><div class="l">Manpower &amp; Unik</div><div class="v">${fmtInt(t.uniquePeople)}</div><div class="s">Roster: ${fmtInt(t.manpower)} MP</div></div>
        <div class="kpi"><div class="l">Realisasi &amp; Jam</div><div class="v">${fmtInt(t.realTotal)}</div><div class="s">${fmtHrs(t.hours)} jam belajar</div></div>
        <div class="kpi"><div class="l">Kepatuhan JCS</div><div class="v">${t.jcsTarget > 0 ? t.jcsPct.toFixed(1) + '%' : '—'}</div><div class="s">${fmtInt(t.jcsDone)}/${fmtInt(t.jcsTarget)} wajib</div></div>
        <div class="kpi"><div class="l">Refresh HE Mitra</div><div class="v">${fmtInt(h.refresh.done)}/${fmtInt(h.refresh.total)}</div><div class="s">${fmtPct(calcPct(h.refresh.done, h.refresh.total), h.refresh.total > 0)}</div></div>
        <div class="kpi"><div class="l">Assessment KIMPER</div><div class="v">${fmtInt(h.assessment.done)}/${fmtInt(h.assessment.total)}</div><div class="s">${fmtPct(calcPct(h.assessment.done, h.assessment.total), h.assessment.total > 0)}</div></div>
      </div>
      <table><thead><tr><th>No</th><th>Perusahaan (PT)</th><th>Kategori</th><th style="text-align:right">MP Aktif</th><th style="text-align:right">Unik</th><th style="text-align:right">Safety Mand.</th><th style="text-align:right">Induksi</th><th style="text-align:right">HE Ops</th><th style="text-align:right">KIMPER</th><th style="text-align:right">Jam</th><th style="text-align:right">JCS %</th></tr></thead>
      <tbody>${rowsHtml || '<tr><td colspan="11" style="text-align:center">Tidak ada data.</td></tr>'}</tbody></table>
      <script>window.onload=function(){setTimeout(function(){window.print();},250);};<\/script></body></html>`);
    w.document.close();
  };

  window.copyMitraSummaryText = async function () {
    const model = lastMitraModel || buildMitraModel(window.EXCEL_DATA || {});
    const t = model.totals, h = model.heSummary;
    const sm = model.programSummary.find(p => p.key === 'safety_mandatory') || { total: 0, done: 0 };
    const ind = model.programSummary.find(p => p.key === 'induction') || { total: 0, done: 0 };
    const top5 = model.companyRows.slice(0, 5).map((c, i) => `  ${i + 1}. ${c.name}: ${fmtInt(c.totalActivities)} keg (${fmtHrs(c.hours)} jam, ${fmtInt(c.uniquePeople)} orang unik)`).join('\n');
    const txt = [
      'RINGKASAN MONITORING MITRA & KONTRAKTOR — PANI GOLD PROJECT',
      `Periode: ${model.periodLabel} | Perusahaan: ${model.companyLabel}`,
      '',
      `• Perusahaan Mitra Aktif: ${fmtInt(t.companies)} PT (${fmtInt(t.lsCompanyCount)} Labour Supply, ${fmtInt(t.extCompanyCount)} Kontraktor Eksternal)`,
      `• Manpower Mitra Aktif: ${fmtInt(t.manpower)} personel | Peserta Unik Terlatih: ${fmtInt(t.uniquePeople)} orang`,
      `• Realisasi Pelatihan: ${fmtInt(t.realTotal)} peserta (Done ${fmtInt(t.realDone)} / ${fmtPct(t.realPct, t.realTotal > 0)}) · ${fmtHrs(t.hours)} jam belajar`,
      `• Safety Mandatory: ${fmtInt(sm.done)}/${fmtInt(sm.total)} peserta` + (t.jcsTarget > 0 ? ` (JCS ${t.jcsPct.toFixed(1)}%)` : ''),
      `• Induksi (Induction): ${fmtInt(ind.done)}/${fmtInt(ind.total)} peserta`,
      `• Operator HE Mitra: Refresh ${fmtInt(h.refresh.done)}/${fmtInt(h.refresh.total)} · Assessment KIMPER ${fmtInt(h.assessment.done)}/${fmtInt(h.assessment.total)}`,
      ...(top5 ? ['', 'Top 5 Perusahaan Mitra:', top5] : [])
    ].join('\n');
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(txt); ok = true; } } catch (e) {}
    if (!ok) {
      const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove();
    }
    notify(ok ? 'Ringkasan Mitra & Kontraktor disalin ke clipboard.' : 'Gagal menyalin ringkasan.');
  };

  // =========================================================================
  // 6. HANDLER INTERAKTIF GLOBAL
  // =========================================================================
  window.renderMitraDashboard = renderMitraDashboard;
  window.__buildMitraModel = buildMitraModel;
  window.__resetMitraPeriodForYearChange = function () {
    MITRA_STATE.period = '';
    MITRA_STATE.hePage = 1;
    MITRA_STATE.realPage = 1;
  };
  window.setMitraMode = function (mode) {
    if (!['week', 'month', 'year', 'all'].includes(mode)) return;
    MITRA_STATE.mode = mode;
    MITRA_STATE.period = '';
    MITRA_STATE.hePage = 1;
    MITRA_STATE.realPage = 1;
    renderMitraDashboard(window.EXCEL_DATA || {});
  };
  window.setMitraPeriod = function (p) {
    MITRA_STATE.period = String(p || '');
    MITRA_STATE.hePage = 1;
    MITRA_STATE.realPage = 1;
    renderMitraDashboard(window.EXCEL_DATA || {});
  };
  window.stepMitraPeriod = function (delta) {
    if (!lastMitraModel || lastMitraModel.mode === 'all') return;
    const list = lastMitraModel.periods || [];
    const idx = list.indexOf(lastMitraModel.period);
    if (idx === -1) return;
    const nextIdx = idx - Number(delta || 0);
    if (nextIdx >= 0 && nextIdx < list.length) {
      MITRA_STATE.period = list[nextIdx];
      MITRA_STATE.hePage = 1;
      MITRA_STATE.realPage = 1;
      renderMitraDashboard(window.EXCEL_DATA || {});
    }
  };
  window.setMitraCategory = function (cat) {
    if (!['all', 'labour_supply', 'external_contractor'].includes(cat)) return;
    MITRA_STATE.category = cat;
    MITRA_STATE.company = 'ALL';
    MITRA_STATE.hePage = 1;
    MITRA_STATE.realPage = 1;
    renderMitraDashboard(window.EXCEL_DATA || {});
  };
  window.setMitraCompanyFilter = function (coKey) {
    MITRA_STATE.company = String(coKey || 'ALL');
    MITRA_STATE.hePage = 1;
    MITRA_STATE.realPage = 1;
    renderMitraDashboard(window.EXCEL_DATA || {});
  };
  window.setMitraDeptFilter = function (deptKey) {
    MITRA_STATE.department = String(deptKey || 'ALL');
    MITRA_STATE.hePage = 1;
    MITRA_STATE.realPage = 1;
    renderMitraDashboard(window.EXCEL_DATA || {});
  };
  window.onMitraSearchInput = function (val) {
    MITRA_STATE.search = String(val || '');
    MITRA_STATE.hePage = 1;
    MITRA_STATE.realPage = 1;
    clearTimeout(mitraSearchTimer);
    mitraSearchTimer = setTimeout(() => renderMitraDashboard(window.EXCEL_DATA || {}), 180);
  };
  window.resetMitraFilters = function () {
    MITRA_STATE.category = 'all';
    MITRA_STATE.company = 'ALL';
    MITRA_STATE.department = 'ALL';
    MITRA_STATE.search = '';
    MITRA_STATE.heSubFilter = 'all';
    MITRA_STATE.hePage = 1;
    MITRA_STATE.realPage = 1;
    renderMitraDashboard(window.EXCEL_DATA || {});
  };
  window.setMitraHeSubFilter = function (sub) {
    MITRA_STATE.heSubFilter = ['all', 'refresh', 'training', 'assessment'].includes(sub) ? sub : 'all';
    MITRA_STATE.hePage = 1;
    if (lastMitraModel) {
      document.querySelectorAll('[data-mitra-he-sub]').forEach(btn => {
        const on = btn.getAttribute('data-mitra-he-sub') === MITRA_STATE.heSubFilter;
        btn.className = 'px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors ' + (on
          ? 'bg-[#1D3B2F] text-white'
          : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container');
      });
      renderMitraTables(lastMitraModel);
    }
  };
  window.changeMitraPage = function (kind, delta) {
    if (kind === 'he') MITRA_STATE.hePage += Number(delta || 0);
    else if (kind === 'real') MITRA_STATE.realPage += Number(delta || 0);
    if (lastMitraModel) renderMitraTables(lastMitraModel);
  };
  window.__renderMitraTablesForCsv = function () {
    if (lastMitraModel) renderMitraTables(lastMitraModel);
  };
})();
