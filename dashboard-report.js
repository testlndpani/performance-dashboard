// =========================================================================
// PANI GOLD PROJECT - MODUL LAPORAN MINGGUAN & BULANAN + EKSPOR TERPADU
// Mencakup: Kepatuhan Pelatihan, Operator & Armada, dan Aktivitas Trainer
// Semua metrik dilengkapi Done, Undone, Persentase (%), Jam Training & Grafik SVG
// =========================================================================

(function () {
  'use strict';

  const RPT_STATE = {
    mode: 'week',          // 'week' | 'month' | 'all'
    period: '',            // 'YYYY-MM-DD' (Senin) atau 'YYYY-MM'
    compScope: 'safety',   // 'safety' | 'all'
    heMode: 'hybrid',      // 'hybrid' | 'period' | 'all'
    trainerGroup: 'all',   // 'all' | 'roster' | 'cat:<groupKey>' | 'he' | 'other'
    sections: {
      compliance: true,
      operator: true,
      trainer: true
    }
  };

  const RPT_CACHE = {
    realRef: null,
    compRef: null,
    heRef: null,
    actRef: null,
    evalRef: null,
    schedRef: null,
    mpIntRef: null,
    mpMitRef: null,
    mpAllRef: null,
    mpIntWinRef: null,
    mpMitWinRef: null,
    lndRosterRef: null,
    lndRosterLen: -1,
    parsed: null
  };

  let lastReportModel = null;

  const FONT_FAM = 'IBM Plex Sans, system-ui, sans-serif';
  const CLR = {
    primary: '#2B190B',
    primaryMid: '#4A2C11',
    slate: '#475569',
    gold: '#B8862D',
    goldDeep: '#8A5F0F',
    goldBright: '#D6A43C',
    done: '#15803D',
    doneSoft: '#ECFDF5',
    undone: '#C83232',
    undoneSoft: '#FEF2F2',
    undoneBar: '#C83232',
    warn: '#B45309',
    ink: '#1F2937',
    mute: '#6B7280',
    line: '#E6E2DA',
    grid: '#ECE8E0',
    track: '#F1EFEA'
  };

  const DAY_SHORT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  const MON_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const INVALID_VALS = new Set(['', '-', '—', '–', '0', 'N/A', 'NA', 'NONE', 'NULL', 'TBA', 'TBD']);
  const CANCEL_RE = /\b(cancel|cancelled|canceled|batal|dibatalkan|void|reschedule|rescheduled|ditunda|postpone|postponed)\b/i;
  const FAIL_RE = /\b(not\s*yet|not\s*competent|tidak\s*kompeten|belum|pending|incomplete|fail|failed|gagal|tidak\s*lulus|remedial|remidi|ongoing|in\s*progress|proses|overdue|expired)\b/i;
  const SCHED_CANCEL_RE = /\b(cancel|cancelled|canceled|batal|dibatalkan|void)\b/i;
  const SCHED_UNDONE_RE = /\b(not\s*yet|not\s*done|belum|pending|open|scheduled|terjadwal|planned|rencana|upcoming|ongoing|in\s*progress|proses|reschedule|rescheduled|ditunda|postpone|postponed|overdue|tidak\s*terlaksana)\b/i;
  const SCHED_DONE_RE = /\b(done|selesai|terlaksana|completed|complete|executed|sudah|closed|tercapai|realized)\b/i;
  const TOPIC_STOP_WORDS = new Set(['training', 'pelatihan', 'modul', 'module', 'course', 'program', 'batch', 'kelas', 'sesi', 'session', 'internal', 'eksternal', 'external', 'dan', 'the', 'and', 'for', 'of', 'in', 'on', 'di', 'ke', 'dari', 'site', 'pani', 'mgr', 'mdka']);
  const GENERIC_SINGLE_WORDS = new Set(['safety', 'basic', 'operator', 'mining', 'processing', 'general', 'umum', 'he', 'alat', 'berat', 'refresh', 'refresher', 'assessment', 'asesmen']);
  const INTERNAL_COMPANY_RE = /\b(gorontalo|puncak|gsm|pets|merdeka|pbt|pani|panua|mms|mmi|mmn|pin|pgp|mdka|mgr)\b/i;
  const EXTERNAL_STATUS_RE = /\b(kontraktor|contractor|eksternal|external|mitra|vendor|labour\s*supply|labor\s*supply|subkon|subcontractor|outsource|outsourcing|partner|third\s*party|tamu|visitor)\b/i;
  const NO_EVAL_RE = /belum\s*ada\s*eval|no\s*eval|tanpa\s*eval/i;
  const HE_SCOPE_RE = /\b(heavy\s*equipment|alat\s*berat|he\s*training|kimper|excavator|bulldozer|dozer|dump\s*truck|articulated|\badt\b|motor\s*grader|grader|wheel\s*loader|compactor|mobile\s*crane|overhead\s*crane|tower\s*crane|crane\s*operator|forklift|telehandler|manhaul|water\s*truck|fuel\s*truck|service\s*truck|drill\s*rig|hauling\s*truck|backhoe|skid\s*steer|sio\s*(operator|alat|crane|forklift|rigger))\b/i;
  const OPP_SCOPE_RE = /\bopp\b|operator\s*preparation(\s*program)?|operational\s*preparation/i;
  const CDP_SCOPE_RE = /\bcdp\b|career\s*development(\s*program)?|competency\s*development(\s*program)?|capability\s*development(\s*program)?|community\s*development\s*program/i;
  const PROC_SCOPE_RE = /\b(processing|process\s*plant|plant\s*operation|heap\s*leach|leaching|\bcil\b|\bcic\b|\badr\b|crusher|crushing|milling|grinding|smelting|elution|cyanide|sianida|icmc|reagent|tailing|metallurg|refinery|gold\s*room|fixed\s*plant|assay|laboratory)\b/i;
  const FALLBACK_SAFETY_MANDATORY = [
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

  function compactEmpId(raw) {
    const s = cleanText(raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
    return INVALID_VALS.has(s) ? '' : s;
  }

  function canonTopicKey(v) {
    if (typeof canonicalTrainingTopic === 'function') return canonicalTrainingTopic(v);
    return topicEvalKey(v);
  }

  function parseNumericScoreVal(raw) {
    if (raw == null || raw === '') return null;
    if (typeof raw === 'number') return Number.isFinite(raw) && raw >= 0 && raw <= 100 ? raw : null;
    const s = String(raw).replace(/\u00a0/g, ' ').trim().replace('%', '').replace(',', '.');
    if (!/^\d+(?:\.\d+)?$/.test(s)) return null;
    const n = parseFloat(s);
    return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
  }

  function extractRowScore(row, allowAssessmentCol) {
    if (!row || typeof row !== 'object') return null;
    const primaryKeys = ['finalScore', 'nilaiAkhir', 'score', 'nilai', 'skor', 'avgScore', 'postTestScore', 'postTest', 'testScore', 'assessmentScore', 'examScore'];
    for (let i = 0; i < primaryKeys.length; i++) {
      const n = parseNumericScoreVal(row[primaryKeys[i]]);
      if (n != null) return n;
    }
    let sum = 0, cnt = 0;
    ['nilaiTeori', 'nilaiPraktik', 'teoriScore', 'praktikScore', 'theoryScore', 'practiceScore'].forEach(k => {
      const n = parseNumericScoreVal(row[k]);
      if (n != null) { sum += n; cnt++; }
    });
    if (cnt > 0) return sum / cnt;
    const keys = Object.keys(row);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (/(^|_)(score|nilai|skor|posttest|finalscore|nilaiakhir)($|_)/i.test(k) && !/rating|eval/i.test(k)) {
        const n = parseNumericScoreVal(row[k]);
        if (n != null) return n;
      }
    }
    if (allowAssessmentCol) {
      const n = parseNumericScoreVal(row.assessmentKimper);
      if (n != null) return n;
    }
    return null;
  }

  function fmtScore(val) {
    return val != null && Number.isFinite(val) ? Number(val).toFixed(1) : '—';
  }

  function scoreToneClass(val) {
    if (val == null || !Number.isFinite(val)) return 'text-[#9CA3AF]';
    if (val >= 80) return 'text-[#15803D] font-semibold';
    if (val >= 65) return 'text-[#B45309] font-semibold';
    return 'text-[#C83232] font-semibold';
  }

  function ratingTierColor(score) {
    if (score >= 4.5) return CLR.done;
    if (score >= 4.0) return CLR.gold;
    return CLR.undone;
  }

  function ratingTierLabel(score) {
    if (score >= 4.5) return 'Sangat Baik (≥ 4,50)';
    if (score >= 4.0) return 'Baik (4,00–4,49)';
    return 'Perlu Perhatian (< 4,00)';
  }

  function classifyProgramScope(info) {
    if (info.isSafetyMandatory) {
      return { mainScope: 'safety', subScope: 'safety_mandatory', subLabel: 'Safety Mandatory' };
    }
    const cat = String(info.trainingCategory || '').trim();
    const compType = String(info.competencyType || '').trim();
    const label = String(info.trainingLabel || '').trim();
    const rawTopic = String(info.rawTopic || '').trim();
    const code = String(info.code || '').trim().toUpperCase();
    const dept = String(info.department || '').trim();
    const trainerGroup = String(info.trainerGroup || '').trim();
    const combined = [cat, compType, label, rawTopic, code].join(' ');

    if (
      /^(he|heavy\s*equipment|alat\s*berat)$/i.test(cat) ||
      HE_SCOPE_RE.test(combined) ||
      /heavy\s*equipment/i.test(trainerGroup)
    ) {
      return { mainScope: 'he', subScope: 'he_training', subLabel: 'Training HE (Heavy Equipment)' };
    }
    if (OPP_SCOPE_RE.test(combined)) {
      return { mainScope: 'non_he', subScope: 'opp', subLabel: 'Training Non-HE — OPP' };
    }
    if (CDP_SCOPE_RE.test(combined)) {
      return { mainScope: 'non_he', subScope: 'cdp', subLabel: 'Training Non-HE — CDP' };
    }
    if (
      PROC_SCOPE_RE.test(combined) ||
      /^(MCG|PGP)-PRO-/i.test(code) ||
      /processing\s*instructor/i.test(trainerGroup) ||
      (/processing/i.test(dept) && !/induksi|induction|\bhr\b|leadership|ddt|defensive\s*driving|icam/i.test(combined))
    ) {
      return { mainScope: 'non_he', subScope: 'processing', subLabel: 'Training Non-HE — Processing' };
    }
    return { mainScope: 'non_he', subScope: 'other_non_he', subLabel: 'Training Non-HE — Kategori Lainnya' };
  }

  function countUpTo(sortedTs, maxTs) {
    if (!Array.isArray(sortedTs) || !sortedTs.length) return 0;
    let lo = 0, hi = sortedTs.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (sortedTs[mid] <= maxTs) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  function topicTokens(key) {
    return String(key || '').split(/\s+/).filter(w => w.length >= 2 && !TOPIC_STOP_WORDS.has(w));
  }

  function topicsMatch(keyA, keyB) {
    if (!keyA || !keyB) return false;
    if (keyA === keyB) return true;
    if (keyA.length >= 5 && keyB.length >= 5 && (keyA.includes(keyB) || keyB.includes(keyA))) return true;
    const tokA = topicTokens(keyA);
    const tokB = topicTokens(keyB);
    if (!tokA.length || !tokB.length) return false;
    const setB = new Set(tokB);
    let shared = 0;
    tokA.forEach(w => { if (setB.has(w)) shared++; });
    if (shared === 0) return false;
    if (tokA.length === 1 && tokA[0].length >= 3 && !GENERIC_SINGLE_WORDS.has(tokA[0]) && setB.has(tokA[0])) return true;
    if (tokB.length === 1 && tokB[0].length >= 3 && !GENERIC_SINGLE_WORDS.has(tokB[0]) && tokA.includes(tokB[0])) return true;
    const minLen = Math.min(tokA.length, tokB.length);
    return shared >= 2 && (shared / minLen) >= 0.6;
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function cleanText(v) {
    const s = String(v == null ? '' : v).replace(/\u00a0/g, ' ').trim();
    return INVALID_VALS.has(s.toUpperCase()) ? '' : s;
  }

  function normKey(v) {
    if (typeof thNorm === 'function') return thNorm(v);
    return String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function baseNorm(v) {
    return normKey(v).replace(/\s+(training|pelatihan)$/g, '').trim();
  }

  function topicEvalKey(v) {
    if (typeof teTopicMatchKey === 'function') return teTopicMatchKey(v);
    return baseNorm(v);
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function isoDate(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function mondayOf(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  }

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
    if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
    const monMap = { jan: 0, feb: 1, mar: 2, apr: 3, mei: 4, may: 4, jun: 5, jul: 6, agu: 7, ags: 7, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, des: 11, dec: 11 };
    m = s.match(/^(\d{1,2})[\s-]+([A-Za-z]{3})[a-z]*[\s,-]+(\d{4})/);
    if (m && monMap[m[2].toLowerCase()] != null) return new Date(+m[3], monMap[m[2].toLowerCase()], +m[1]);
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

  function parseNumCount(raw) {
    if (typeof parseParticipantCount === 'function') return parseParticipantCount(raw);
    const n = parseInt(String(raw == null ? '' : raw).replace(/[^0-9]/g, ''), 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function fmtInt(n) {
    return Math.round(Number(n || 0)).toLocaleString('id-ID');
  }

  function fmtHrs(n) {
    const v = Number(n || 0);
    return v.toLocaleString('id-ID', { maximumFractionDigits: 1 });
  }

  function calcPct(done, total) {
    const t = Number(total || 0);
    const d = Number(done || 0);
    return t > 0 ? (d / t) * 100 : 0;
  }

  function fmtPct(pct, hasTotal) {
    if (hasTotal === false) return '—';
    return Number(pct || 0).toFixed(1) + '%';
  }

  function pctColor(pct) {
    if (pct >= 85) return CLR.done;
    if (pct >= 65) return CLR.warn;
    return CLR.undone;
  }

  function fmtWeekLabel(weekKey) {
    const p = String(weekKey || '').split('-').map(Number);
    if (p.length !== 3) return weekKey || '—';
    const a = new Date(p[0], p[1] - 1, p[2]);
    const b = new Date(p[0], p[1] - 1, p[2] + 6);
    const left = a.getDate() + ' ' + MON_SHORT[a.getMonth()] + (a.getFullYear() !== b.getFullYear() ? ' ' + a.getFullYear() : '');
    return left + ' – ' + b.getDate() + ' ' + MON_SHORT[b.getMonth()] + ' ' + b.getFullYear();
  }

  function fmtMonthLabel(monthKey) {
    const p = String(monthKey || '').split('-').map(Number);
    if (p.length !== 2) return monthKey || '—';
    return (MON_NAMES[p[1] - 1] || p[1]) + ' ' + p[0];
  }

  function periodBounds(mode, period) {
    if (mode === 'week' && /^\d{4}-\d{2}-\d{2}$/.test(period)) {
      const [y, m, d] = period.split('-').map(Number);
      const start = new Date(y, m - 1, d, 0, 0, 0, 0);
      const end = new Date(y, m - 1, d + 6, 23, 59, 59, 999);
      return {
        start, end,
        startTs: start.getTime(),
        endTs: end.getTime(),
        label: fmtWeekLabel(period),
        shortFile: 'Weekly_' + period,
        kicker: 'LAPORAN MINGGUAN (WEEKLY REPORT)',
        title: 'Laporan Mingguan Learning & Development'
      };
    }
    if (mode === 'month' && /^\d{4}-\d{2}$/.test(period)) {
      const [y, m] = period.split('-').map(Number);
      const start = new Date(y, m - 1, 1, 0, 0, 0, 0);
      const end = new Date(y, m, 0, 23, 59, 59, 999);
      return {
        start, end,
        startTs: start.getTime(),
        endTs: end.getTime(),
        label: fmtMonthLabel(period) + ` (1 – ${end.getDate()} ${MON_SHORT[m - 1]} ${y})`,
        shortFile: 'Monthly_' + period,
        kicker: 'LAPORAN BULANAN (MONTHLY REPORT)',
        title: 'Laporan Bulanan Learning & Development'
      };
    }
    return {
      start: null, end: null,
      startTs: null, endTs: null,
      label: 'Semua Periode (YTD)',
      shortFile: 'YTD_' + isoDate(new Date()),
      kicker: 'LAPORAN KONSOLIDASI (ALL PERIOD / YTD)',
      title: 'Laporan Konsolidasi Learning & Development'
    };
  }

  function inPeriod(item, mode, period) {
    if (mode === 'all') return true;
    if (mode === 'week') return item.weekKey === period;
    if (mode === 'month') return item.monthKey === period;
    return true;
  }

  const LND_DEFAULT_CATEGORIES = [
    'Learning & Development Leader',
    'Operation',
    'Safety',
    'Processing',
    'Heavy Equipment',
    'Mobile Maintenance'
  ];

  function compactTrainerIdLocal(v) {
    if (typeof thCompactTrainerId === 'function') return thCompactTrainerId(v);
    const s = cleanText(v).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!s || s.length < 3 || !/\d/.test(s)) return '';
    return s;
  }

  function canonicalGroupKeyLocal(rawGroup) {
    if (typeof thCanonicalGroupKey === 'function') return thCanonicalGroupKey(rawGroup);
    const k = normKey(rawGroup);
    if (!k) return '';
    if (k.startsWith('learning development leader') || k.startsWith('l d leader') || k.startsWith('lnd leader')) return 'learning development leader';
    if (k === 'processing instructor' || k === 'processing') return 'processing';
    if (k === 'heavy equipment instructor' || k === 'heavy equipment' || k === 'he instructor') return 'heavy equipment';
    if (k === 'mobile maintenance instructor' || k === 'mobile maintenance') return 'mobile maintenance';
    return k;
  }

  function matchTrainerGroupLocal(trainerObj, filterKey) {
    if (typeof thMatchTrainerGroup === 'function') return thMatchTrainerGroup(trainerObj, filterKey);
    if (!trainerObj || !filterKey) return false;
    const fCanon = canonicalGroupKeyLocal(filterKey);
    const gRaw = normKey(trainerObj.group);
    const gCanon = canonicalGroupKeyLocal(trainerObj.group);
    return gRaw === normKey(filterKey) || gCanon === fCanon;
  }

  function resolveLndRoster(data) {
    const src = data || (typeof window !== 'undefined' && window.EXCEL_DATA) || {};
    if (typeof getLndTrainerRoster === 'function') {
      return getLndTrainerRoster(src);
    }
    // Fallback mandiri bila dashboard-report.js dijalankan terpisah dari dashboard-core.js
    const rawList = Array.isArray(src.lndTrainerList) ? src.lndTrainerList : [];
    const list = [];
    const byName = new Map();
    const byId = new Map();
    rawList.forEach(r => {
      if (!r || typeof r !== 'object') return;
      const name = cleanText(r.employeeName || r.Employee_Name || r['Employee Name'] || r.name);
      const nameKey = normKey(name);
      if (!name || !nameKey || byName.has(nameKey)) return;
      const id = cleanText(r.employeeId || r.ID_Employee || r['ID Employee'] || r.id);
      const idKey = compactTrainerIdLocal(id);
      const positionTitle = cleanText(r.positionTitle || r.Position_Title || r['Position Title'] || r.position);
      const lndTitle = cleanText(r.lndTitle || r['LnD Title'] || r.LnD_Title);
      const group = cleanText(r.trainer || r.Trainer || r.trainerCategory || r.group) || lndTitle || 'Learning & Development';
      const entry = {
        order: list.length,
        id, idKey, name, nameKey,
        positionTitle, lndTitle,
        level: cleanText(r.level || r.Level),
        department: cleanText(r.department || r.Department),
        dateOfHire: cleanText(r.dateOfHire || r.Date_Of_Hire),
        group,
        groupKey: canonicalGroupKeyLocal(group),
        isHeInstructor: /heavy\s*equipment|mobile\s*maintenance/i.test(group + ' ' + lndTitle + ' ' + positionTitle),
        source: 'Lnd_Trainer_List'
      };
      list.push(entry);
      byName.set(nameKey, entry);
      if (idKey && !byId.has(idKey)) byId.set(idKey, entry);
    });
    const isLive = list.length > 0;
    if (!isLive && typeof TH_TRAINER_ROSTER !== 'undefined' && Array.isArray(TH_TRAINER_ROSTER)) {
      TH_TRAINER_ROSTER.forEach((t, idx) => {
        const name = cleanText(t.name);
        const nameKey = normKey(name);
        if (!name || !nameKey || byName.has(nameKey)) return;
        const id = cleanText(t.id);
        const idKey = compactTrainerIdLocal(id);
        const group = cleanText(t.group) || 'Learning & Development';
        const entry = {
          order: idx, id, idKey, name, nameKey,
          positionTitle: '', lndTitle: group, level: '', department: 'Human Resources', dateOfHire: '',
          group, groupKey: canonicalGroupKeyLocal(group),
          isHeInstructor: /heavy\s*equipment|mobile\s*maintenance/i.test(group),
          source: 'TH_TRAINER_ROSTER'
        };
        list.push(entry);
        byName.set(nameKey, entry);
        if (idKey && !byId.has(idKey)) byId.set(idKey, entry);
      });
    }
    const groups = Array.from(new Set(list.map(t => t.group).filter(Boolean)));
    return {
      isLive,
      sourceLabel: isLive ? 'Lnd_Trainer_List' : 'Fallback TH_TRAINER_ROSTER',
      list, byName, byId, groups, groupOrder: groups
    };
  }

  function rosterLookup(trainerNameOrKey, trainerId, rosterObj) {
    const roster = rosterObj || resolveLndRoster();
    const nKey = normKey(trainerNameOrKey);
    if (nKey && roster.byName && roster.byName.has(nKey)) return roster.byName.get(nKey);
    const tidKey = compactTrainerIdLocal(trainerId);
    if (tidKey && roster.byId && roster.byId.has(tidKey)) return roster.byId.get(tidKey);
    const nameAsId = compactTrainerIdLocal(trainerNameOrKey);
    if (nameAsId && roster.byId && roster.byId.has(nameAsId)) return roster.byId.get(nameAsId);
    return null;
  }

  // =========================================================================
  // 1. PRA-PARSING & CACHE DATA SUMBER
  // =========================================================================
  function getParsedSources(data) {
    const src = data || {};
    const realRaw = Array.isArray(src.trainingRealization) ? src.trainingRealization : [];
    const compRaw = Array.isArray(src.competencyList) ? src.competencyList : [];
    const heRaw = typeof getSheetData === 'function'
      ? getSheetData(src, 'heRecord', 'refreshOperator', 'miningEngineeringOperators')
      : (Array.isArray(src.heRecord) ? src.heRecord : []);
    const actRaw = Array.isArray(src.trainerActivity) ? src.trainerActivity : [];
    const evalRaw = Array.isArray(src.trainingEvaluation) ? src.trainingEvaluation : [];
    const schedRaw = Array.isArray(src.schedule) ? src.schedule : [];
    const lndRosterRaw = typeof getSheetData === 'function'
      ? getSheetData(src, 'lndTrainerList', 'Lnd_Trainer_List', 'lnd_trainer_list')
      : (Array.isArray(src.lndTrainerList) ? src.lndTrainerList : []);
    const lndRosterLen = Array.isArray(lndRosterRaw) ? lndRosterRaw.length : 0;
    const mpIntRaw = typeof getSheetData === 'function'
      ? getSheetData(src, 'manpowerInternal', 'manpower_internal')
      : (Array.isArray(src.manpowerInternal) ? src.manpowerInternal : []);
    const mpMitRaw = typeof getSheetData === 'function'
      ? getSheetData(src, 'manpowerMitra', 'manpower_mitra')
      : (Array.isArray(src.manpowerMitra) ? src.manpowerMitra : []);
    const mpAllRaw = Array.isArray(src.manpower) ? src.manpower : [];
    const mpIntWinRef = Array.isArray(window.internalManpowerList) ? window.internalManpowerList : null;
    const mpMitWinRef = Array.isArray(window.mitraManpowerList) ? window.mitraManpowerList : null;

    if (
      RPT_CACHE.parsed &&
      RPT_CACHE.realRef === realRaw &&
      RPT_CACHE.compRef === compRaw &&
      RPT_CACHE.heRef === heRaw &&
      RPT_CACHE.actRef === actRaw &&
      RPT_CACHE.evalRef === evalRaw &&
      RPT_CACHE.schedRef === schedRaw &&
      RPT_CACHE.mpIntRef === mpIntRaw &&
      RPT_CACHE.mpMitRef === mpMitRaw &&
      RPT_CACHE.mpAllRef === mpAllRaw &&
      RPT_CACHE.mpIntWinRef === mpIntWinRef &&
      RPT_CACHE.mpMitWinRef === mpMitWinRef &&
      RPT_CACHE.lndRosterRef === lndRosterRaw &&
      RPT_CACHE.lndRosterLen === lndRosterLen
    ) {
      return RPT_CACHE.parsed;
    }

    const activeRoster = resolveLndRoster(src);

    // --- Lookup Manpower Internal vs Mitra (untuk deteksi Kontraktor Eksternal) ---
    const internalIdSet = new Set();
    const internalNameSet = new Set();
    const internalSource = mpIntRaw.length
      ? mpIntRaw
      : (mpIntWinRef && mpIntWinRef.length
        ? mpIntWinRef
        : mpAllRaw.filter(m => !(typeof window.isLabourSupplyMitra === 'function' ? window.isLabourSupplyMitra(m) : false)));
    internalSource.forEach(m => {
      if (!m || typeof m !== 'object') return;
      const cid = compactEmpId(m.employeeId || m.id);
      if (cid) internalIdSet.add(cid);
      const nm = normKey(cleanText(m.employeeName));
      if (nm) internalNameSet.add(nm);
    });
    const hasManpowerInternal = internalIdSet.size > 0 || internalNameSet.size > 0;

    const mitraCompanyById = new Map();
    const mitraCompanyByName = new Map();
    const mitraSource = mpMitRaw.length
      ? mpMitRaw
      : (mpMitWinRef && mpMitWinRef.length
        ? mpMitWinRef
        : mpAllRaw.filter(m => typeof window.isLabourSupplyMitra === 'function' && window.isLabourSupplyMitra(m)));
    mitraSource.forEach(m => {
      if (!m || typeof m !== 'object') return;
      const co = cleanText(m.company);
      if (!co) return;
      const cid = compactEmpId(m.employeeId || m.id);
      if (cid && !mitraCompanyById.has(cid)) mitraCompanyById.set(cid, co);
      const nm = normKey(cleanText(m.employeeName));
      if (nm && !mitraCompanyByName.has(nm)) mitraCompanyByName.set(nm, co);
    });

    // --- Lookup durasi & nama modul dari Competency List ---
    const hoursByCode = new Map();
    const hoursByName = new Map();
    const nameByCode = new Map();
    const labelByCode = new Map();
    const labelByName = new Map();
    const baseTarget = new Map();
    const baseAmbig = new Set();

    compRaw.forEach(c => {
      const label = cleanText(c.competencyName);
      const name = normKey(label);
      if (label && name) {
        if (!labelByName.has(name)) labelByName.set(name, label);
        ['paniCompetencyCode', 'mdkaCompetencyCode'].forEach(f => {
          const code = cleanText(c[f]).toUpperCase();
          if (code) {
            if (!labelByCode.has(code)) labelByCode.set(code, label);
            if (!nameByCode.has(code)) nameByCode.set(code, name);
          }
        });
        const base = baseNorm(label);
        if (base && base !== name) {
          if (!baseTarget.has(base)) baseTarget.set(base, name);
          else if (baseTarget.get(base) !== name) baseAmbig.add(base);
        }
      }
      const hrs = parseHoursAny(c.trainingDuration);
      if (hrs == null) return;
      ['paniCompetencyCode', 'mdkaCompetencyCode'].forEach(f => {
        const code = cleanText(c[f]).toUpperCase();
        if (code && !hoursByCode.has(code)) hoursByCode.set(code, hrs);
      });
      if (name && !hoursByName.has(name)) hoursByName.set(name, hrs);
    });
    const nameByBase = new Map();
    baseTarget.forEach((tName, base) => { if (!baseAmbig.has(base)) nameByBase.set(base, tName); });

    // --- Katalog Safety Mandatory (18 modul wajib keselamatan) ---
    const safetyCatalog = (typeof TRAINING_MATRIX_INTERNAL !== 'undefined' && Array.isArray(TRAINING_MATRIX_INTERNAL))
      ? TRAINING_MATRIX_INTERNAL.filter(m => m && m.safety)
      : FALLBACK_SAFETY_MANDATORY;
    const safetyCodeSet = new Set();
    const safetyTopicSet = new Set();
    safetyCatalog.forEach(m => {
      const c = cleanText(m.code).toUpperCase();
      if (c && c !== '-') safetyCodeSet.add(c);
      [normKey(m.title), topicEvalKey(m.title), canonTopicKey(m.title)].forEach(k => {
        if (k) safetyTopicSet.add(k);
      });
    });
    // Perkaya kode & nama dari competencyList yang merujuk ke 18 modul Safety Mandatory
    compRaw.forEach(c => {
      const label = cleanText(c.competencyName);
      const keys = [normKey(label), topicEvalKey(label), canonTopicKey(label)].filter(Boolean);
      const codes = ['paniCompetencyCode', 'mdkaCompetencyCode'].map(f => cleanText(c[f]).toUpperCase()).filter(Boolean);
      const isSafety = codes.some(cd => safetyCodeSet.has(cd)) || keys.some(k => safetyTopicSet.has(k));
      if (isSafety) {
        codes.forEach(cd => safetyCodeSet.add(cd));
        keys.forEach(k => safetyTopicSet.add(k));
      }
    });

    const isSafetyMandatoryTraining = (code, trainingLabel, rawTopic, trainingCategory, competencyType) => {
      if (code && safetyCodeSet.has(code)) return true;
      const checkKeys = [
        normKey(trainingLabel), topicEvalKey(trainingLabel), canonTopicKey(trainingLabel),
        normKey(rawTopic), topicEvalKey(rawTopic), canonTopicKey(rawTopic)
      ];
      for (let i = 0; i < checkKeys.length; i++) {
        if (checkKeys[i] && safetyTopicSet.has(checkKeys[i])) return true;
      }
      if (/safety\s*mandatory|mandatory\s*safety/i.test((trainingCategory || '') + ' ' + (competencyType || ''))) return true;
      return false;
    };

    const now = new Date();
    const endToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const weekSet = new Set();
    const monthSet = new Set();
    const trackPeriod = (wk, mk) => { if (wk) weekSet.add(wk); if (mk) monthSet.add(mk); };

    // --- A. Parse trainingRealization (mempertahankan Done DAN Undone!) ---
    const realRows = [];
    const realSeen = new Set();
    const realScoreByPerson = new Map();
    realRaw.forEach(r => {
      const dt = parseDateAny(r.trainingDate);
      if (dt && dt > endToday) return;
      const statusKind = typeof classifyRealizationStatus === 'function'
        ? classifyRealizationStatus(r)
        : (CANCEL_RE.test(String(r.completionStatus || r.trainingStatus || '')) ? 'cancelled' : 'unmarked');
      if (statusKind === 'cancelled') return;

      const trainer = cleanText(r.trainerName || r.instructorName || r.trainer || r.instructor);
      const trainerId = cleanText(r.trainerId || r.instructorId || r.idTrainer || r.idInstruktur || r.trainerEmployeeId);
      const trainerRoster = rosterLookup(trainer, trainerId, activeRoster);
      const trainerKey = trainerRoster ? trainerRoster.nameKey : (trainer ? normKey(trainer) : (trainerId ? normKey(trainerId) : ''));
      const code = cleanText(r.trainingCode).toUpperCase();
      const topic = cleanText(r.competencyTrainingTopic || r.trainingTopic || r.trainingName || r.topicTitle || r.trainingProgram);
      const empId = cleanText(r.employeeId).toUpperCase();
      const empIdComp = compactEmpId(empId);
      const empName = cleanText(r.employeeName);
      const empNameNorm = normKey(empName);
      const personKey = empId || empNameNorm;
      const topicNorm = normKey(topic);
      const topicBase = baseNorm(topic);
      const resolvedCode = code ? nameByCode.get(code) : '';
      const resolvedTopic = topicNorm
        ? (labelByName.has(topicNorm) ? topicNorm : (nameByBase.get(topicBase) || topicNorm))
        : '';
      const hasTraining = Boolean(resolvedCode || resolvedTopic || code);
      if (!hasTraining && !personKey) return;

      const trainingKey = resolvedCode || resolvedTopic || code || '__untitled__';
      const iso = dt ? isoDate(dt) : '';
      const mk = iso ? iso.slice(0, 7) : '';
      const wk = dt ? isoDate(mondayOf(dt)) : '';
      if (personKey) {
        const dedupe = [trainerKey, iso, personKey, trainingKey].join('|');
        if (realSeen.has(dedupe)) return;
        realSeen.add(dedupe);
      }

      let isDone = false;
      if (typeof isTrainingRealizationDone === 'function') {
        isDone = isTrainingRealizationDone(r);
      } else {
        isDone = statusKind === 'done' || (statusKind === 'unmarked' && Boolean(personKey && hasTraining && dt));
      }

      let hours = code ? hoursByCode.get(code) : undefined;
      if (hours == null && resolvedTopic) hours = hoursByName.get(resolvedTopic);
      if (hours == null && topicBase && nameByBase.has(topicBase)) hours = hoursByName.get(nameByBase.get(topicBase));
      if (hours == null) hours = parseHoursAny(r.durationHours || r.trainingDuration || r.duration) || 0;

      const trainingLabel = (code && labelByCode.get(code))
        || (resolvedTopic && labelByName.get(resolvedTopic))
        || topic || code || 'Topik belum diisi';

      const department = cleanText(r.department);
      const trainingCategory = cleanText(r.trainingCategory);
      const competencyType = cleanText(r.competencyType);
      const statusPeserta = cleanText(r.statusPeserta || r.participantStatus || r.entity || r.employeeStatus);
      const company = cleanText(r.company)
        || (empIdComp && mitraCompanyById.get(empIdComp))
        || (empNameNorm && mitraCompanyByName.get(empNameNorm))
        || '';

      // Deteksi Kontraktor Eksternal (tidak ada di manpowerInternal)
      let isExternal = false;
      if (personKey || company || EXTERNAL_STATUS_RE.test(statusPeserta)) {
        if (hasManpowerInternal) {
          const inInternalById = Boolean(empIdComp && internalIdSet.has(empIdComp));
          const inInternalByName = Boolean(empNameNorm && internalNameSet.has(empNameNorm));
          if (inInternalById) {
            isExternal = false;
          } else if (inInternalByName && !EXTERNAL_STATUS_RE.test(statusPeserta) && (!company || INTERNAL_COMPANY_RE.test(company))) {
            isExternal = false;
          } else {
            isExternal = true;
          }
        } else {
          if (EXTERNAL_STATUS_RE.test(statusPeserta)) isExternal = true;
          else if (typeof window.isLabourSupplyMitra === 'function' && window.isLabourSupplyMitra({ employeeId: empId, company, entity: statusPeserta })) isExternal = true;
          else if (company && !INTERNAL_COMPANY_RE.test(company)) isExternal = true;
        }
      }

      const isSafetyMandatory = isSafetyMandatoryTraining(code, trainingLabel, topic, trainingCategory, competencyType);
      const scopeInfo = classifyProgramScope({
        isSafetyMandatory,
        trainingCategory,
        competencyType,
        trainingLabel,
        rawTopic: topic,
        code,
        department,
        trainerGroup: trainerRoster ? trainerRoster.group : ''
      });
      const score = extractRowScore(r, false);
      if (score != null && personKey) {
        const scoreKeys = [empIdComp, empNameNorm].filter(Boolean);
        scoreKeys.forEach(sk => {
          if (!realScoreByPerson.has(sk)) realScoreByPerson.set(sk, []);
          realScoreByPerson.get(sk).push({
            topicNorm: normKey(trainingLabel + ' ' + topic),
            score
          });
        });
      }

      trackPeriod(wk, mk);
      realRows.push({
        iso, date: dt, monthKey: mk, weekKey: wk, year: mk ? mk.slice(0, 4) : '',
        trainer: trainerRoster ? trainerRoster.name : trainer,
        trainerId,
        trainerKey,
        code,
        rawTopic: topic,
        trainingKey, trainingLabel,
        department, company, statusPeserta,
        trainingCategory, competencyType,
        isExternal, isSafetyMandatory, scopeInfo,
        score,
        personKey, empId, empIdComp, empName, empNameNorm,
        isDone,
        hours: Number(hours || 0),
        hasHours: hours > 0
      });
    });

    // --- B. Parse heRecord ---
    const heSplit = typeof splitHeRecords === 'function'
      ? splitHeRecords(heRaw)
      : { refresh: heRaw, training: [], assessment: [] };

    const lookupRealizationScoreForHe = (empIdComp, empNameNorm, unitNorm) => {
      const candidates = (empIdComp && realScoreByPerson.get(empIdComp))
        || (empNameNorm && realScoreByPerson.get(empNameNorm))
        || null;
      if (!candidates || !candidates.length) return null;
      const unitToks = topicTokens(unitNorm);
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        if (unitNorm && c.topicNorm.includes(unitNorm)) return c.score;
        if (unitToks.length && unitToks.some(tok => tok.length >= 3 && c.topicNorm.includes(tok))) return c.score;
      }
      return null;
    };

    const parseHeItem = (r, kind) => {
      const dt = parseDateAny(r.startDate) || parseDateAny(r.endDate) || parseDateAny(r.refresherDate);
      const isFuture = Boolean(dt && dt > endToday);
      const remAll = [r.remarks, r.refresherStatus, r.statusKimper, r.status].map(v => String(v == null ? '' : v)).join(' ');
      const isCancelled = CANCEL_RE.test(remAll);
      if (isCancelled) return null;

      let isDone = false;
      if (kind === 'refresh') {
        isDone = typeof isRefresherDone === 'function'
          ? isRefresherDone(r.refresherStatus || r.status)
          : (/complet|selesai|done|sudah/i.test(String(r.refresherStatus || r.status || '')) && !/not|belum/i.test(String(r.refresherStatus || r.status || '')));
      } else if (kind === 'assessment') {
        if (typeof heEvalPassStatus === 'function') {
          isDone = heEvalPassStatus(r) === 'pass';
        } else {
          const st = String(r.statusKimper || r.assessmentKimper || r.remarks || '').toLowerCase();
          isDone = typeof isPassStatus === 'function' ? isPassStatus(st) : (/kompeten|pass|lulus|done|selesai/.test(st) && !/tidak|belum|not|fail|gagal/.test(st));
        }
      } else {
        isDone = !FAIL_RE.test(remAll) && !isFuture;
      }

      const iso = dt && !isFuture ? isoDate(dt) : '';
      const mk = iso ? iso.slice(0, 7) : '';
      const wk = dt && !isFuture ? isoDate(mondayOf(dt)) : '';
      if (!isFuture) trackPeriod(wk, mk);

      const trainer = cleanText(r.trainerName || r.instructorName || r.trainer || r.instructor);
      const trainerId = cleanText(r.trainerId || r.instructorId || r.idTrainer || r.idInstruktur || r.trainerEmployeeId);
      const trainerRoster = rosterLookup(trainer, trainerId, activeRoster);
      const trainerKey = trainerRoster ? trainerRoster.nameKey : (trainer ? normKey(trainer) : (trainerId ? normKey(trainerId) : ''));
      const unit = cleanText(r.unitName || r.unitModel || r.unit) || 'Unit Lainnya';
      const unitNorm = normKey(unit);
      const areaKey = typeof opDeptBucket === 'function' ? opDeptBucket(r) : 'other';
      const areaLabel = areaKey === 'mining' ? 'Mining' : areaKey === 'processing' ? 'Processing' : (cleanText(r.departmentGroup || r.department) || 'Lainnya');
      const hours = parseHoursAny(r.durationHours) || 0;
      const empId = cleanText(r.employeeId).toUpperCase();
      const empIdComp = compactEmpId(empId);
      const empName = cleanText(r.employeeName);
      const empNameNorm = normKey(empName);
      const personKey = empId || empNameNorm;
      const actType = cleanText(r.trainingType) || (kind === 'assessment' ? 'Assessment HE / KIMPER' : kind === 'training' ? 'Training HE' : 'Refresh Operator');
      const activityKey = normKey(actType + ' ' + unit) || ('__he_' + kind);
      const directScore = extractRowScore(r, true);
      const score = directScore != null ? directScore : lookupRealizationScoreForHe(empIdComp, empNameNorm, unitNorm);

      return {
        kind, iso, date: isFuture ? null : dt, monthKey: mk, weekKey: wk, isFuture,
        isDone, hours, score,
        company: cleanText(r.company),
        trainer: trainerRoster ? trainerRoster.name : trainer,
        trainerId,
        trainerKey,
        unit, areaKey, areaLabel,
        personKey, empId, empName,
        actType,
        activityKey, activityLabel: actType + (unit !== 'Unit Lainnya' ? ' — ' + unit : '')
      };
    };

    const heRefresh = heSplit.refresh.map(r => parseHeItem(r, 'refresh')).filter(Boolean);
    const heTraining = heSplit.training.map(r => parseHeItem(r, 'training')).filter(Boolean);
    const heAssessment = heSplit.assessment.map(r => parseHeItem(r, 'assessment')).filter(Boolean);

    // --- C. Parse trainerActivity ---
    const actRows = [];
    actRaw.forEach(r => {
      const dt = parseDateAny(r.timestampInput || r.date || r.tanggal || r.trainingDate);
      if (dt && dt > endToday) return;
      const trainer = cleanText(r.instructorName || r.trainerName || r.trainer || r.instructor);
      const trainerId = cleanText(r.trainerId || r.instructorId || r.idTrainer || r.idInstruktur || r.trainerEmployeeId);
      const trainerRoster = rosterLookup(trainer, trainerId, activeRoster);
      const trainerKey = trainerRoster ? trainerRoster.nameKey : (trainer ? normKey(trainer) : (trainerId ? normKey(trainerId) : ''));
      const program = cleanText(r.trainingProgram || r.trainingTopic || r.program || r.activity);
      if (!trainer && !program) return;
      const iso = dt ? isoDate(dt) : '';
      const mk = iso ? iso.slice(0, 7) : '';
      const wk = dt ? isoDate(mondayOf(dt)) : '';
      trackPeriod(wk, mk);
      const peserta = parseNumCount(r.totalPeserta || r.participants || r.peserta);
      const hours = parseHoursAny(r.durationHours || r.hours || r.durasi || r.duration) || 0;
      const statusTxt = String(r.status || r.remark || r.remarks || '');
      if (CANCEL_RE.test(statusTxt)) return;
      const isUndone = FAIL_RE.test(statusTxt);
      const programLabel = program || 'Aktivitas Trainer';
      const actIsSafety = isSafetyMandatoryTraining('', programLabel, programLabel, cleanText(r.category || r.kategori), '');
      const actScopeInfo = classifyProgramScope({
        isSafetyMandatory: actIsSafety,
        trainingCategory: cleanText(r.category || r.kategori),
        competencyType: '',
        trainingLabel: programLabel,
        rawTopic: programLabel,
        code: '',
        department: cleanText(r.department),
        trainerGroup: trainerRoster ? trainerRoster.group : ''
      });
      actRows.push({
        iso, date: dt, monthKey: mk, weekKey: wk,
        trainer: trainerRoster ? trainerRoster.name : trainer,
        trainerId,
        trainerKey,
        program: programLabel,
        programKey: normKey(program || 'aktivitas'),
        scopeInfo: actScopeInfo,
        peserta: peserta > 0 ? peserta : 1,
        hours,
        isDone: !isUndone
      });
    });

    // --- D. Parse trainingEvaluation (dengan nama modul/pelatihan, avg score & bobot responden) ---
    const evalRows = [];
    evalRaw.forEach(r => {
      if (!r || typeof r !== 'object') return;
      const evalStatusTxt = [r.status, r.evalStatus, r.keterangan, r.remarks, r.averageRating].map(v => String(v == null ? '' : v)).join(' ');
      if (NO_EVAL_RE.test(evalStatusTxt)) return;
      const dt = parseDateAny(r.trainingDate || r.tanggal || r.timestamp);
      const iso = dt ? isoDate(dt) : '';
      const mk = iso ? iso.slice(0, 7) : '';
      const wk = dt ? isoDate(mondayOf(dt)) : '';
      const trainer = cleanText(r.trainerName || r.namaTrainer || r.instructorName || r.trainer);
      const trainerId = cleanText(r.trainerId || r.instructorId || r.idTrainer || r.idInstruktur || r.trainerEmployeeId);
      const trainerRoster = rosterLookup(trainer, trainerId, activeRoster);
      const evalTrainerKey = trainerRoster ? trainerRoster.nameKey : (trainer ? normKey(trainer) : (trainerId ? normKey(trainerId) : ''));
      const moduleRaw = cleanText(r.trainingModule || r.competencyTrainingTopic || r.trainingTopic || r.trainingName || r.namaModul || r.modul);
      const moduleKey = topicEvalKey(moduleRaw);
      const scoreKeys = ['averageRating', 'avgRating', 'rating', 'skorRataRata', 'materi', 'penyampaian', 'interaksi', 'penguasaan', 'waktu', 'fasilitas', 'relevansi', 'overall'];
      let sum = 0, cnt = 0;
      const parseSc = v => {
        if (typeof teParseScore === 'function') return teParseScore(v);
        const n = parseFloat(String(v == null ? '' : v).replace(',', '.'));
        return Number.isFinite(n) && n > 0 && n <= 5 ? n : null;
      };
      const direct = parseSc(r.averageRating != null ? r.averageRating : r.rating);
      if (direct != null) {
        sum = direct; cnt = 1;
      } else if (typeof TE_ASPECTS !== 'undefined' && Array.isArray(TE_ASPECTS)) {
        TE_ASPECTS.forEach(a => {
          const v = parseSc(r[a.key]);
          if (v != null) { sum += v; cnt++; }
        });
      }
      if (!cnt) {
        Object.keys(r).forEach(k => {
          if (/materi|penyampaian|penguasaan|komunikasi|interaksi|waktu|fasilitas|skor|nilai|rating|score|eval/i.test(k) || scoreKeys.includes(k)) {
            const v = parseSc(r[k]);
            if (v != null) { sum += v; cnt++; }
          }
        });
      }
      if ((!trainer && !moduleRaw) || !cnt) return;
      const rating = sum / cnt;
      if (!Number.isFinite(rating) || rating <= 0) return;
      const rawWeight = parseNumCount(r.respondentCount || r.jumlahResponden || r.responden || r.totalResponden);
      const weight = rawWeight > 0 ? rawWeight : 1;
      trackPeriod(wk, mk);
      evalRows.push({
        iso, monthKey: mk, weekKey: wk,
        trainerRaw: trainerRoster ? trainerRoster.name : trainer,
        trainerId,
        trainerKey: evalTrainerKey,
        moduleRaw,
        moduleKey,
        sessionKey: (iso || 'nodate') + '|' + (moduleKey || '_'),
        rating,
        weight
      });
    });

    // --- E. Parse schedule (Jadwal Pelatihan untuk Realisasi vs Jadwal) ---
    const curWeek = isoDate(mondayOf(now));
    const curMonth = curWeek.slice(0, 7);
    const pickField = (row, keys, fallbackRe, excludeRe) => {
      for (let i = 0; i < keys.length; i++) {
        const val = cleanText(row[keys[i]]);
        if (val) return val;
      }
      if (fallbackRe) {
        const rowKeys = Object.keys(row);
        for (let i = 0; i < rowKeys.length; i++) {
          const k = rowKeys[i];
          if (fallbackRe.test(k) && !(excludeRe && excludeRe.test(k))) {
            const val = cleanText(row[k]);
            if (val) return val;
          }
        }
      }
      return '';
    };

    const schedRows = [];
    schedRaw.forEach(r => {
      if (!r || typeof r !== 'object') return;
      const typeRaw = cleanText(r.tipePelatihan || r.trainingType || r.tipe || r.jenisPelatihan || r.category || r.kategori);
      if (/agenda\s*di?\s*luar\s*training/i.test(typeRaw)) return;

      const dtStart = parseDateAny(
        r.tanggalMulai || r.tglMulai || r.startDate || r.tanggal || r.date || r.tanggalTraining || r.tanggalPelatihan || r.trainingDate
      );
      if (!dtStart) return;
      const dtEndRaw = parseDateAny(r.tanggalSelesai || r.tglSelesai || r.endDate || r.sampaiTanggal);
      const dtEnd = dtEndRaw && dtEndRaw >= dtStart ? dtEndRaw : dtStart;

      const statusRaw = pickField(r, [
        'status', 'statusPelaksanaan', 'statusTraining', 'statusPelatihan', 'progress', 'realisasi', 'keterangan', 'remarks', 'remark'
      ]);
      if (statusRaw && SCHED_CANCEL_RE.test(statusRaw)) return;

      let explicitStatus = 'auto';
      if (statusRaw) {
        if (SCHED_UNDONE_RE.test(statusRaw)) explicitStatus = 'undone';
        else if (SCHED_DONE_RE.test(statusRaw)) explicitStatus = 'done';
      }

      const topicLabel = pickField(
        r,
        [
          'namaPelatihan', 'namaTraining', 'trainingName', 'trainingTopic', 'competencyTrainingTopic',
          'trainingModule', 'namaModul', 'modul', 'topikPelatihan', 'topik', 'materi',
          'judulPelatihan', 'judul', 'trainingProgram', 'program', 'namaKegiatan', 'kegiatan',
          'agenda', 'courseName', 'course', 'pelatihan', 'training'
        ],
        /(nama|judul|topik|materi|modul|program|kegiatan|pelatihan|training|course|topic|agenda)/i,
        /(tipe|jenis|tanggal|tgl|date|trainer|instruktur|instructor|pengajar|status|lokasi|location|tempat|dept|departemen|peserta|pic|vendor|durasi|jam|waktu|start|end|kode|code)/i
      ) || typeRaw || 'Pelatihan Terjadwal';

      const code = cleanText(r.kodePelatihan || r.kodeTraining || r.trainingCode || r.kodeKompetensi || r.kode || r.code).toUpperCase();
      const trainer = pickField(r, [
        'trainerName', 'namaTrainer', 'trainer', 'instructorName', 'instructor', 'namaInstruktur', 'instruktur', 'pengajar', 'fasilitator', 'pemateri'
      ]);

      const isoStart = isoDate(dtStart);
      const isoEnd = isoDate(dtEnd);
      const mk = isoStart.slice(0, 7);
      const wk = isoDate(mondayOf(dtStart));
      // Hanya masukkan periode <= minggu/bulan berjalan ke dropdown agar jadwal jauh ke depan tidak mengganti default periode
      if (wk && wk <= curWeek) weekSet.add(wk);
      if (mk && mk <= curMonth) monthSet.add(mk);

      const resolvedByCode = code && labelByCode.has(code) ? labelByCode.get(code) : '';
      const displayTopic = topicLabel !== 'Pelatihan Terjadwal' ? topicLabel : (resolvedByCode || topicLabel);

      schedRows.push({
        iso: isoStart,
        isoEnd,
        date: dtStart,
        endDate: dtEnd,
        startTs: dtStart.getTime(),
        endTs: new Date(dtEnd.getFullYear(), dtEnd.getMonth(), dtEnd.getDate(), 23, 59, 59, 999).getTime(),
        monthKey: mk,
        weekKey: wk,
        isFuture: dtStart > endToday,
        code,
        topicLabel: displayTopic,
        topicKey: topicEvalKey(displayTopic),
        resolvedTopicKey: resolvedByCode ? topicEvalKey(resolvedByCode) : '',
        type: typeRaw || 'Training',
        trainer,
        trainerKey: trainer ? normKey(trainer) : '',
        statusRaw,
        explicitStatus
      });
    });

    // Fallback periode berjalan jika seluruh data belum bertanggal
    if (!weekSet.size) weekSet.add(curWeek);
    if (!monthSet.size) monthSet.add(curMonth);

    const parsed = {
      realRows,
      heRefresh,
      heTraining,
      heAssessment,
      actRows,
      evalRows,
      schedRows,
      hasManpowerInternal,
      roster: activeRoster,
      weeks: Array.from(weekSet).sort().reverse(),
      months: Array.from(monthSet).sort().reverse()
    };
    RPT_CACHE.realRef = realRaw;
    RPT_CACHE.compRef = compRaw;
    RPT_CACHE.heRef = heRaw;
    RPT_CACHE.actRef = actRaw;
    RPT_CACHE.evalRef = evalRaw;
    RPT_CACHE.schedRef = schedRaw;
    RPT_CACHE.mpIntRef = mpIntRaw;
    RPT_CACHE.mpMitRef = mpMitRaw;
    RPT_CACHE.mpAllRef = mpAllRaw;
    RPT_CACHE.mpIntWinRef = mpIntWinRef;
    RPT_CACHE.mpMitWinRef = mpMitWinRef;
    RPT_CACHE.lndRosterRef = lndRosterRaw;
    RPT_CACHE.lndRosterLen = lndRosterLen;
    RPT_CACHE.parsed = parsed;
    return parsed;
  }

  // =========================================================================
  // 2. MESIN AGREGASI LAPORAN (3 PILAR + TREN PERIODE)
  // =========================================================================
  function buildReportModel(data) {
    const parsed = getParsedSources(data);
    const periods = RPT_STATE.mode === 'week' ? parsed.weeks : RPT_STATE.mode === 'month' ? parsed.months : [];
    if (RPT_STATE.mode !== 'all' && !periods.includes(RPT_STATE.period)) {
      RPT_STATE.period = periods[0] || '';
    }

    const mode = RPT_STATE.mode;
    const period = RPT_STATE.period;
    const bounds = periodBounds(mode, period);
    const compScope = RPT_STATE.compScope === 'all' ? 'all' : 'safety';
    const heMode = RPT_STATE.heMode;

    // -----------------------------------------------------------------------
    // PILAR 1: KEPATUHAN PELATIHAN (MATRIKS PER AKHIR PERIODE + REALISASI VS JADWAL)
    // -----------------------------------------------------------------------
    const nowDate = new Date();
    const endToday = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate(), 23, 59, 59, 999);
    const deptMeta = (window.TRAINING_MATRIX_DEPARTMENT_STATS && window.TRAINING_MATRIX_DEPARTMENT_STATS[compScope]) || null;
    const deptStatsObj = deptMeta?.stats?.deptStats || window.COMPLIANCE_DEFAULT_SCOPE?.deptStats || {};
    const sharedStats = deptMeta?.stats?.sharedSiteStats || window.COMPLIANCE_DEFAULT_SCOPE?.shared || { total: 0, done: 0, mp: 0 };
    const defs = (typeof DEPT_DEFINITIONS !== 'undefined' && Array.isArray(DEPT_DEFINITIONS)) ? DEPT_DEFINITIONS : [];
    const trendData = (window.TRAINING_MATRIX_TREND && window.TRAINING_MATRIX_TREND[compScope]) || null;
    const hasDeptEvents = Boolean(trendData && trendData.deptEvents && Object.keys(trendData.deptEvents).length > 0);
    const usePeriodCutoff = mode !== 'all' && bounds.endTs != null;

    let asOfLabel = 'Kumulatif YTD';
    if (usePeriodCutoff && bounds.end) {
      const effEnd = bounds.end > endToday ? endToday : bounds.end;
      asOfLabel = `per ${effEnd.getDate()} ${MON_SHORT[effEnd.getMonth()]} ${effEnd.getFullYear()}`;
    }

    const deptDoneAsOf = (deptKey, target, liveDone) => {
      if (!usePeriodCutoff || !hasDeptEvents) return Math.min(target, liveDone);
      const de = trendData.deptEvents[deptKey];
      if (!de || !Array.isArray(de.ts) || !de.ts.length) return Math.min(target, liveDone);
      const afterEnd = de.ts.length - countUpTo(de.ts, bounds.endTs);
      return Math.max(0, Math.min(target, liveDone - afterEnd));
    };

    const deptRows = [];
    let matrixTarget = 0, matrixDone = 0, matrixMp = 0;

    defs.forEach(def => {
      const st = deptStatsObj[def.key];
      if (!st) return;
      const target = Number(st.total || 0);
      const liveDone = Number(st.done || 0);
      const done = deptDoneAsOf(def.key, target, liveDone);
      const mp = Number(st.mp || 0);
      if (target <= 0 && mp <= 0) return;
      const undone = Math.max(0, target - done);
      const pct = calcPct(done, target);
      matrixTarget += target;
      matrixDone += done;
      matrixMp += mp;
      deptRows.push({
        key: def.key,
        name: def.shortName || def.label || def.key,
        mp, target, done, undone, pct,
        status: target === 0 ? 'Tanpa Target' : pct >= 85 ? 'Tercapai' : pct >= 70 ? 'Mendekati' : 'Perlu Fokus'
      });
    });
    if (Number(sharedStats.total || 0) > 0) {
      const target = Number(sharedStats.total || 0);
      const liveDone = Number(sharedStats.done || 0);
      const done = deptDoneAsOf('__shared__', target, liveDone);
      const mp = Number(sharedStats.mp || 0);
      const undone = Math.max(0, target - done);
      const pct = calcPct(done, target);
      matrixTarget += target;
      matrixDone += done;
      matrixMp += mp;
      deptRows.push({
        key: '__shared__',
        name: 'Departemen Lain / Shared',
        mp, target, done, undone, pct,
        status: pct >= 85 ? 'Tercapai' : pct >= 70 ? 'Mendekati' : 'Perlu Fokus'
      });
    }
    deptRows.sort((a, b) => b.pct - a.pct || b.target - a.target);

    // Fallback agregat jika deptEvents tidak tersedia (tetap mundur sesuai akhir periode)
    if (usePeriodCutoff && !hasDeptEvents && trendData && Array.isArray(trendData.events) && trendData.events.length) {
      const afterEndAll = trendData.events.length - countUpTo(trendData.events, bounds.endTs);
      matrixDone = Math.max(0, Math.min(matrixTarget, matrixDone - afterEndAll));
    }

    const matrixUndone = Math.max(0, matrixTarget - matrixDone);
    const matrixPct = calcPct(matrixDone, matrixTarget);

    // Tambahan penyelesaian wajib pada periode dari TRAINING_MATRIX_TREND
    let matrixAddedInPeriod = 0;
    if (trendData && Array.isArray(trendData.events) && trendData.events.length) {
      if (mode === 'all') {
        matrixAddedInPeriod = trendData.events.length;
      } else if (bounds.startTs != null && bounds.endTs != null) {
        matrixAddedInPeriod = countUpTo(trendData.events, bounds.endTs) - countUpTo(trendData.events, bounds.startTs - 1);
      }
    }
    const matrixPrevDone = mode === 'all' ? 0 : Math.max(0, matrixDone - matrixAddedInPeriod);
    const matrixDeltaPct = mode === 'all' ? 0 : (matrixPct - calcPct(matrixPrevDone, matrixTarget));

    // Realisasi vs Jadwal (sheet schedule) pada periode terpilih
    const schedInPeriod = parsed.schedRows
      .filter(s => inPeriod(s, mode, period))
      .slice()
      .sort((a, b) => a.startTs - b.startTs || a.topicLabel.localeCompare(b.topicLabel, 'id'));

    const DAY_MS = 86400000;
    const realizedSessions = [];
    const realSessMap = new Map();

    const addRealizedSession = (sourceTag, iso, dt, topicLabel, extraTopic, code, trainerKey) => {
      if (!dt || !iso) return;
      const ts = dt.getTime();
      if (usePeriodCutoff && bounds.startTs != null && bounds.endTs != null) {
        if (ts < bounds.startTs || ts > bounds.endTs) return;
      }
      const tk = topicEvalKey(topicLabel);
      const etk = extraTopic ? topicEvalKey(extraTopic) : '';
      const dedupe = `${iso}|${tk || code || '_'}|${trainerKey || '_'}`;
      if (realSessMap.has(dedupe)) return;
      const obj = {
        source: sourceTag,
        iso,
        ts,
        topicKey: tk,
        extraTopicKey: etk,
        code: code || '',
        trainerKey: trainerKey || ''
      };
      realSessMap.set(dedupe, obj);
      realizedSessions.push(obj);
    };

    if (schedInPeriod.length) {
      parsed.realRows.forEach(r => {
        if (r.isDone && r.date) {
          addRealizedSession('Realisasi', r.iso, r.date, r.trainingLabel, r.rawTopic, r.code, r.trainerKey);
        }
      });
      parsed.actRows.forEach(r => {
        if (r.isDone && r.date) {
          addRealizedSession('Aktivitas Trainer', r.iso, r.date, r.program, '', '', r.trainerKey);
        }
      });
      parsed.heRefresh.concat(parsed.heTraining, parsed.heAssessment).forEach(r => {
        if (r.isDone && r.date) {
          addRealizedSession('HE Record', r.iso, r.date, r.activityLabel, r.unit, '', r.trainerKey);
        }
      });
    }

    // Best-first 1-to-1 matching (prioritas: jarak tanggal terkecil & kecocokan topik/kode tertinggi)
    const candidatePairs = [];
    schedInPeriod.forEach((s, si) => {
      if (s.explicitStatus !== 'auto' || s.isFuture) return;
      const winStart = s.startTs - DAY_MS;
      const winEnd = s.endTs + 3 * DAY_MS;
      for (let ri = 0; ri < realizedSessions.length; ri++) {
        const rs = realizedSessions[ri];
        if (rs.ts < winStart || rs.ts > winEnd) continue;

        let matchScore = 0;
        if (s.code && rs.code && s.code === rs.code) {
          matchScore = 3;
        } else if (
          topicsMatch(s.topicKey, rs.topicKey) ||
          (s.resolvedTopicKey && topicsMatch(s.resolvedTopicKey, rs.topicKey)) ||
          (rs.extraTopicKey && topicsMatch(s.topicKey, rs.extraTopicKey))
        ) {
          matchScore = 2;
        } else if (
          s.trainerKey && rs.trainerKey && s.trainerKey === rs.trainerKey &&
          rs.ts >= s.startTs - DAY_MS && rs.ts <= s.endTs + DAY_MS
        ) {
          matchScore = 1;
        }

        if (matchScore > 0) {
          const dist = rs.ts >= s.startTs && rs.ts <= s.endTs
            ? 0
            : Math.min(Math.abs(rs.ts - s.startTs), Math.abs(rs.ts - s.endTs));
          candidatePairs.push({ si, ri, matchScore, dist });
        }
      }
    });
    candidatePairs.sort((a, b) => a.dist - b.dist || b.matchScore - a.matchScore || a.si - b.si);

    const matchedSessionForSched = new Map();
    const claimedRealSessions = new Set();
    candidatePairs.forEach(p => {
      if (matchedSessionForSched.has(p.si) || claimedRealSessions.has(p.ri)) return;
      matchedSessionForSched.set(p.si, realizedSessions[p.ri]);
      claimedRealSessions.add(p.ri);
    });

    let schedDone = 0, schedUndone = 0;
    const schedItems = schedInPeriod.map((s, si) => {
      let isDone = false;
      let reason = '';
      if (s.explicitStatus === 'done') {
        isDone = true;
        reason = 'Status Jadwal (' + s.statusRaw + ')';
      } else if (s.explicitStatus === 'undone') {
        isDone = false;
        reason = 'Status Jadwal (' + s.statusRaw + ')';
      } else if (s.isFuture) {
        isDone = false;
        reason = 'Terjadwal / Mendatang';
      } else {
        const matched = matchedSessionForSched.get(si);
        if (matched) {
          isDone = true;
          reason = 'Terlaksana (' + matched.source + ' · ' + matched.iso + ')';
        } else {
          isDone = false;
          reason = 'Belum Terlaksana';
        }
      }

      if (isDone) schedDone++;
      else schedUndone++;

      return {
        iso: s.iso,
        isoEnd: s.isoEnd,
        topicLabel: s.topicLabel,
        type: s.type,
        trainer: s.trainer,
        isDone,
        statusLabel: isDone ? 'Done' : 'Undone',
        reason
      };
    });

    const schedTotal = schedDone + schedUndone;
    const schedPct = calcPct(schedDone, schedTotal);
    const hasSchedule = schedTotal > 0;

    // Realisasi pelatihan pada periode terpilih (Done vs Undone)
    const realInPeriod = parsed.realRows.filter(r => inPeriod(r, mode, period));
    let realDone = 0, realUndone = 0, realManHours = 0;
    const realPeopleSet = new Set();
    const realSessionSet = new Set();
    const topicMap = new Map();

    realInPeriod.forEach(r => {
      if (r.isDone) {
        realDone++;
        realManHours += r.hours;
      } else {
        realUndone++;
      }
      if (r.personKey) realPeopleSet.add(r.personKey);
      const sessKey = (r.iso || 'nodate') + '|' + r.trainingKey + '|' + (r.trainerKey || '_');
      realSessionSet.add(sessKey);

      let tp = topicMap.get(r.trainingKey);
      if (!tp) {
        tp = { key: r.trainingKey, label: r.trainingLabel, total: 0, done: 0, undone: 0, manHours: 0, sessions: new Set(), hoursMax: 0 };
        topicMap.set(r.trainingKey, tp);
      }
      tp.total++;
      if (r.isDone) { tp.done++; tp.manHours += r.hours; }
      else tp.undone++;
      if (r.hours > tp.hoursMax) tp.hoursMax = r.hours;
      tp.sessions.add(sessKey);
    });

    // Evaluasi pelatihan pada periode (dipakai di Bagian 1 Topik & Bagian 3 Aktivitas Trainer)
    const evalInPeriod = parsed.evalRows.filter(r => inPeriod(r, mode, period));
    const evalByTopic = new Map();
    evalInPeriod.forEach(ev => {
      if (!ev.moduleKey) return;
      let et = evalByTopic.get(ev.moduleKey);
      if (!et) { et = { sum: 0, count: 0 }; evalByTopic.set(ev.moduleKey, et); }
      const w = ev.weight || 1;
      et.sum += ev.rating * w;
      et.count += w;
    });
    const lookupTopicEval = label => {
      const k = topicEvalKey(label);
      if (!k) return null;
      if (evalByTopic.has(k)) return evalByTopic.get(k);
      let matched = null;
      for (const [ek, val] of evalByTopic.entries()) {
        if (ek.length >= 5 && (ek.includes(k) || k.includes(ek))) {
          if (matched) return null; // ambigu
          matched = val;
        }
      }
      return matched;
    };

    let topicEvalSum = 0, topicEvalCount = 0;
    const topicRows = Array.from(topicMap.values()).map(tp => {
      const ev = lookupTopicEval(tp.label);
      if (ev && ev.count > 0) { topicEvalSum += ev.sum; topicEvalCount += ev.count; }
      return {
        label: tp.label,
        total: tp.total,
        done: tp.done,
        undone: tp.undone,
        pct: calcPct(tp.done, tp.total),
        sessions: tp.sessions.size,
        hoursPerSession: tp.hoursMax,
        manHours: tp.manHours,
        avgScore: ev && ev.count > 0 ? ev.sum / ev.count : null,
        evalCount: ev ? ev.count : 0
      };
    }).sort((a, b) => b.total - a.total || b.done - a.done || a.label.localeCompare(b.label, 'id'));

    const realTotal = realDone + realUndone;
    const realPct = calcPct(realDone, realTotal);

    // Progress Safety Mandatory — Kontraktor Eksternal per Bulan (sepanjang tahun aktif)
    const activeYear = (mode === 'week' || mode === 'month') && /^\d{4}-/.test(period)
      ? period.slice(0, 4)
      : (parsed.months.length ? parsed.months[0].slice(0, 4) : String(nowDate.getFullYear()));
    const extYearCompanies = new Map(); // normKey -> display label
    const extMonths = Array.from({ length: 12 }, (_, mIdx) => {
      const mk = activeYear + '-' + pad2(mIdx + 1);
      return {
        monthIndex: mIdx,
        monthKey: mk,
        label: MON_NAMES[mIdx] + ' ' + activeYear,
        shortLabel: MON_SHORT[mIdx] + ' ' + activeYear,
        total: 0,
        done: 0,
        undone: 0,
        pct: 0,
        companies: new Map(),
        companyCount: 0,
        companyList: [],
        isCurrentMonth: (mode === 'month' && period === mk) || (mode === 'week' && period.slice(0, 7) === mk)
      };
    });
    parsed.realRows.forEach(r => {
      if (!r.isExternal || !r.isSafetyMandatory) return;
      if (!r.monthKey || r.year !== activeYear) return;
      const mIdx = parseInt(r.monthKey.slice(5, 7), 10) - 1;
      if (mIdx < 0 || mIdx > 11) return;
      const b = extMonths[mIdx];
      b.total++;
      if (r.isDone) b.done++;
      else b.undone++;
      if (r.company) {
        const ck = normKey(r.company);
        if (ck) {
          if (!b.companies.has(ck)) b.companies.set(ck, r.company);
          if (!extYearCompanies.has(ck)) extYearCompanies.set(ck, r.company);
        }
      }
    });
    let extYearTotal = 0, extYearDone = 0, extYearUndone = 0;
    extMonths.forEach(b => {
      b.pct = calcPct(b.done, b.total);
      b.companyList = Array.from(b.companies.values()).sort((a, x) => a.localeCompare(x, 'id'));
      b.companyCount = b.companyList.length;
      extYearTotal += b.total;
      extYearDone += b.done;
      extYearUndone += b.undone;
    });
    const externalSafetyMonthly = {
      year: activeYear,
      hasManpowerInternal: parsed.hasManpowerInternal,
      months: extMonths,
      totals: {
        total: extYearTotal,
        done: extYearDone,
        undone: extYearUndone,
        pct: calcPct(extYearDone, extYearTotal),
        companyCount: extYearCompanies.size,
        companyList: Array.from(extYearCompanies.values()).sort((a, x) => a.localeCompare(x, 'id'))
      }
    };

    // Daftar departemen tercakup Safety Mandatory (untuk ringkasan cakupan program)
    const safetyMatrixMeta = window.TRAINING_MATRIX_DEPARTMENT_STATS && window.TRAINING_MATRIX_DEPARTMENT_STATS.safety;
    const safetyDeptStatsObj = safetyMatrixMeta?.stats?.deptStats || deptStatsObj || {};
    const safetyCoveredDepts = [];
    defs.forEach(def => {
      const st = safetyDeptStatsObj[def.key];
      if (st && Number(st.total || 0) > 0) safetyCoveredDepts.push(def.shortName || def.label || def.key);
    });

    const compliance = {
      scope: compScope,
      scopeLabel: compScope === 'all' ? 'Seluruh Matriks Internal' : 'Safety Mandatory (18 Modul)',
      courseCount: deptMeta?.courseCount || (compScope === 'safety' ? 18 : 0),
      asOfLabel,
      mp: matrixMp,
      target: matrixTarget,
      done: matrixDone,
      undone: matrixUndone,
      pct: matrixPct,
      addedInPeriod: matrixAddedInPeriod,
      deltaPct: matrixDeltaPct,
      deptRows,
      hasSchedule,
      schedTotal,
      schedDone,
      schedUndone,
      schedPct,
      schedItems,
      realTotal,
      realDone,
      realUndone,
      realPct,
      realSessions: realSessionSet.size,
      realUniquePeople: realPeopleSet.size,
      realManHours,
      realAvgScore: topicEvalCount > 0 ? topicEvalSum / topicEvalCount : null,
      realEvalCount: topicEvalCount,
      topicRows,
      externalSafetyMonthly,
      safetyCoveredDepts,
      programScopes: [] // diisi setelah Pilar 2 & Log Aktivitas periode teragregasi
    };

    // -----------------------------------------------------------------------
    // PILAR 2: OPERATOR & ARMADA (HE RECORD)
    // -----------------------------------------------------------------------
    const refreshPeriodList = parsed.heRefresh.filter(r => inPeriod(r, mode, period));
    const trainingPeriodList = parsed.heTraining.filter(r => inPeriod(r, mode, period));
    const assessPeriodList = parsed.heAssessment.filter(r => inPeriod(r, mode, period));

    const refreshScopeList = heMode === 'period' ? refreshPeriodList : parsed.heRefresh;
    const trainingScopeList = heMode === 'all' ? parsed.heTraining : trainingPeriodList;
    const assessScopeList = heMode === 'all' ? parsed.heAssessment : assessPeriodList;

    const tallyHe = list => {
      let done = 0, undone = 0, hours = 0, scoreSum = 0, scoreCount = 0;
      const people = new Set(), trainers = new Set();
      list.forEach(r => {
        if (r.isDone) { done++; hours += r.hours; }
        else undone++;
        if (r.score != null && Number.isFinite(r.score)) { scoreSum += r.score; scoreCount++; }
        if (r.personKey) people.add(r.personKey);
        if (r.trainerKey) trainers.add(r.trainerKey);
      });
      const total = done + undone;
      return {
        total, done, undone, pct: calcPct(done, total), hours,
        people: people.size, trainers: trainers.size,
        avgScore: scoreCount > 0 ? scoreSum / scoreCount : null,
        scoreCount
      };
    };

    const refreshMiningList = refreshScopeList.filter(r => r.areaKey === 'mining');
    const refreshProcessingList = refreshScopeList.filter(r => r.areaKey === 'processing');
    const refreshOtherList = refreshScopeList.filter(r => r.areaKey !== 'mining' && r.areaKey !== 'processing');

    const refAll = tallyHe(refreshScopeList);
    const refMining = tallyHe(refreshMiningList);
    const refProcessing = tallyHe(refreshProcessingList);
    const refOther = tallyHe(refreshOtherList);
    const refInPeriod = tallyHe(refreshPeriodList);
    const trHe = tallyHe(trainingScopeList);
    const asHe = tallyHe(assessScopeList);
    const trHeCum = tallyHe(parsed.heTraining);
    const asHeCum = tallyHe(parsed.heAssessment);

    // Helper agregasi rincian per Unit / Model Armada (All, Mining, Processing) lengkap dengan Avg Nilai
    const buildUnitRows = list => {
      const map = new Map();
      list.forEach(r => {
        const k = normKey(r.unit) || 'unit lainnya';
        let u = map.get(k);
        if (!u) {
          u = {
            unit: r.unit, total: 0, done: 0, undone: 0, hours: 0,
            scoreSum: 0, scoreCount: 0,
            areaCounts: { Mining: 0, Processing: 0, Lainnya: 0 }
          };
          map.set(k, u);
        }
        u.total++;
        if (r.isDone) { u.done++; u.hours += r.hours; }
        else u.undone++;
        if (r.score != null && Number.isFinite(r.score)) { u.scoreSum += r.score; u.scoreCount++; }
        const aBucket = r.areaKey === 'mining' ? 'Mining' : r.areaKey === 'processing' ? 'Processing' : 'Lainnya';
        u.areaCounts[aBucket]++;
      });
      return Array.from(map.values()).map(u => {
        const dominantArea = Object.entries(u.areaCounts).sort((a, b) => b[1] - a[1])[0][0];
        return {
          unit: u.unit,
          area: dominantArea,
          total: u.total,
          done: u.done,
          undone: u.undone,
          pct: calcPct(u.done, u.total),
          hours: u.hours,
          avgScore: u.scoreCount > 0 ? u.scoreSum / u.scoreCount : null,
          scoreCount: u.scoreCount
        };
      }).sort((a, b) => b.total - a.total || b.done - a.done || a.unit.localeCompare(b.unit, 'id'));
    };

    const unitSource = refreshScopeList.length ? refreshScopeList : trainingScopeList.concat(assessScopeList);
    const miningUnitSource = refreshScopeList.length ? refreshMiningList : unitSource.filter(r => r.areaKey === 'mining');
    const processingUnitSource = refreshScopeList.length ? refreshProcessingList : unitSource.filter(r => r.areaKey === 'processing');

    const unitRows = buildUnitRows(unitSource);
    const miningUnitRows = buildUnitRows(miningUnitSource);
    const processingUnitRows = buildUnitRows(processingUnitSource);

    // Rincian Training HE per Unit Alat Berat & jenis pelatihan yang diikuti (Refresh + Training HE + Assessment HE)
    const heDetailSource = refreshScopeList.concat(trainingScopeList, assessScopeList);
    const heDetailMap = new Map();
    heDetailSource.forEach(r => {
      const k = normKey(r.unit) || 'unit lainnya';
      let item = heDetailMap.get(k);
      if (!item) {
        item = {
          unit: r.unit,
          areaCounts: { Mining: 0, Processing: 0, Lainnya: 0 },
          trainings: new Map(),
          total: 0, done: 0, undone: 0, hours: 0,
          scoreSum: 0, scoreCount: 0
        };
        heDetailMap.set(k, item);
      }
      item.total++;
      if (r.isDone) { item.done++; item.hours += r.hours; }
      else item.undone++;
      if (r.score != null && Number.isFinite(r.score)) { item.scoreSum += r.score; item.scoreCount++; }
      const aBucket = r.areaKey === 'mining' ? 'Mining' : r.areaKey === 'processing' ? 'Processing' : 'Lainnya';
      item.areaCounts[aBucket]++;

      const tLabel = r.actType || (r.kind === 'assessment' ? 'Assessment HE / KIMPER' : r.kind === 'training' ? 'Training HE' : 'Refresh Operator');
      const tk = normKey(tLabel) || '__he__';
      let trEntry = item.trainings.get(tk);
      if (!trEntry) {
        trEntry = { label: tLabel, total: 0, done: 0 };
        item.trainings.set(tk, trEntry);
      }
      trEntry.total++;
      if (r.isDone) trEntry.done++;
    });
    const heDetailRows = Array.from(heDetailMap.values()).map(item => {
      const dominantArea = Object.entries(item.areaCounts).sort((a, b) => b[1] - a[1])[0][0];
      const trainings = Array.from(item.trainings.values())
        .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, 'id'));
      const trainingsText = trainings.map(t => `${t.label} (${t.done}/${t.total})`).join('; ');
      return {
        unit: item.unit,
        area: dominantArea,
        trainings,
        trainingsText,
        total: item.total,
        done: item.done,
        undone: item.undone,
        pct: calcPct(item.done, item.total),
        hours: item.hours,
        avgScore: item.scoreCount > 0 ? item.scoreSum / item.scoreCount : null,
        scoreCount: item.scoreCount
      };
    }).sort((a, b) => b.total - a.total || b.done - a.done || a.unit.localeCompare(b.unit, 'id'));

    const categoryRows = [
      { label: 'Refresh Operator — Mining', ...refMining },
      { label: 'Refresh Operator — Processing', ...refProcessing },
      ...(refOther.total > 0 ? [{ label: 'Refresh Operator — Area Lainnya', ...refOther }] : []),
      { label: heMode === 'all' ? 'Training HE (Kumulatif)' : 'Training HE (Periode)', ...trHe },
      { label: heMode === 'all' ? 'Assessment HE / KIMPER (Kumulatif)' : 'Assessment HE / KIMPER (Periode)', ...asHe }
    ];
    const catTotals = categoryRows.reduce((acc, c) => {
      acc.total += c.total; acc.done += c.done; acc.undone += c.undone; acc.hours += c.hours;
      return acc;
    }, { total: 0, done: 0, undone: 0, hours: 0 });
    catTotals.pct = calcPct(catTotals.done, catTotals.total);

    const operator = {
      heMode,
      heModeLabel: heMode === 'hybrid'
        ? 'Refresh Master + Kegiatan Periode'
        : heMode === 'period' ? 'Semua HE Sesuai Periode' : 'Semua HE Kumulatif',
      refAll,
      refMining,
      refProcessing,
      refOther,
      refInPeriod,
      trHe,
      asHe,
      trHeCum,
      asHeCum,
      categoryRows,
      catTotals,
      unitRows,
      miningUnitRows,
      processingUnitRows,
      heDetailRows,
      unitCount: unitRows.length
    };

    // -----------------------------------------------------------------------
    // PILAR 3: AKTIVITAS TRAINER (TRAINER, JAM TRAINING, PESERTA DONE/UNDONE)
    // -----------------------------------------------------------------------
    const activeRoster = parsed.roster || resolveLndRoster(data);
    const trainerMap = new Map();
    const countedSessionKeys = new Set(); // cegah double-counting trainerActivity vs Realisasi/HE

    const ensureTrainer = (tKey, tName, tId, sourceTag) => {
      const roster = rosterLookup(tName || tKey, tId, activeRoster);
      const canonKey = roster ? roster.nameKey : tKey;
      let t = trainerMap.get(canonKey);
      if (!t) {
        t = {
          key: canonKey,
          name: roster ? roster.name : tName,
          id: roster ? (roster.id || '') : '',
          group: roster ? roster.group : 'Non-L&D / Lainnya',
          groupKey: roster ? roster.groupKey : 'non l d lainnya',
          positionTitle: roster ? (roster.positionTitle || '') : '',
          lndTitle: roster ? (roster.lndTitle || '') : '',
          department: roster ? (roster.department || '') : '',
          isRoster: Boolean(roster),
          isHeInstructor: Boolean(roster && (roster.isHeInstructor || /heavy\s*equipment|mobile\s*maintenance/i.test(roster.group))),
          sources: new Set(),
          sessions: new Map(),  // sessKey -> maxHours
          trainings: new Map(), // matchKey -> { key, label, sessions: Map, done, undone, manHours, evalSum, evalCount }
          done: 0,
          undone: 0,
          jamPeserta: 0,
          evalSum: 0,
          evalCount: 0
        };
        trainerMap.set(canonKey, t);
      }
      if (sourceTag) {
        t.sources.add(sourceTag);
        if (sourceTag === 'Instruktur HE') t.isHeInstructor = true;
      }
      return t;
    };

    const recordTrainerTraining = (t, label, sessKey, hours, isDone, count, countSession) => {
      const cleanLabel = cleanText(label) || 'Pelatihan Umum';
      const mk = topicEvalKey(cleanLabel) || normKey(cleanLabel) || '__general__';
      let item = t.trainings.get(mk);
      if (!item) {
        item = { key: mk, label: cleanLabel, sessions: new Map(), done: 0, undone: 0, manHours: 0, evalSum: 0, evalCount: 0 };
        t.trainings.set(mk, item);
      }
      if (countSession !== false && sessKey) {
        const prev = item.sessions.has(sessKey) ? item.sessions.get(sessKey) : 0;
        item.sessions.set(sessKey, Math.max(prev, hours));
      }
      if (isDone) {
        item.done += count;
        item.manHours += count * hours;
      } else {
        item.undone += count;
      }
    };

    // 3A. Dari Realisasi Training (periode)
    realInPeriod.forEach(r => {
      if (!r.trainerKey) return;
      const t = ensureTrainer(r.trainerKey, r.trainer, r.trainerId, 'Realisasi');
      const sessKey = 'R|' + (r.iso || 'nodate') + '|' + r.trainingKey;
      const prevH = t.sessions.has(sessKey) ? t.sessions.get(sessKey) : 0;
      t.sessions.set(sessKey, Math.max(prevH, r.hours));
      if (r.iso) countedSessionKeys.add(t.key + '|' + r.iso + '|' + r.trainingKey);

      if (r.isDone) {
        t.done++;
        t.jamPeserta += r.hours;
      } else {
        t.undone++;
      }
      recordTrainerTraining(t, r.trainingLabel, sessKey, r.hours, r.isDone, 1, true);
    });

    // 3B. Dari HE Record (periode — Refresh, Training HE, Assessment HE yang memiliki trainer)
    const heTrainerRows = parsed.heRefresh.concat(parsed.heTraining, parsed.heAssessment)
      .filter(r => inPeriod(r, mode, period) && r.trainerKey);
    heTrainerRows.forEach(r => {
      const t = ensureTrainer(r.trainerKey, r.trainer, r.trainerId, 'Instruktur HE');
      const isPendingRefreshOnly = r.kind === 'refresh' && !r.isDone;
      const sessKey = 'H|' + (r.iso || 'nodate') + '|' + r.activityKey;
      if (!isPendingRefreshOnly) {
        const prevH = t.sessions.has(sessKey) ? t.sessions.get(sessKey) : 0;
        t.sessions.set(sessKey, Math.max(prevH, r.hours));
        if (r.iso) countedSessionKeys.add(t.key + '|' + r.iso + '|' + r.activityKey);
      }

      if (r.isDone) {
        t.done++;
        t.jamPeserta += r.hours;
      } else {
        t.undone++;
      }
      recordTrainerTraining(t, r.activityLabel, sessKey, r.hours, r.isDone, 1, !isPendingRefreshOnly);
    });

    // 3C. Dari Log Aktivitas Trainer (periode — hanya yang belum terhitung di Realisasi/HE)
    const actInPeriod = parsed.actRows.filter(r => inPeriod(r, mode, period));
    actInPeriod.forEach(r => {
      if (!r.trainerKey) return;
      const rosterMatch = rosterLookup(r.trainer || r.trainerKey, r.trainerId, activeRoster);
      const canonKey = rosterMatch ? rosterMatch.nameKey : r.trainerKey;
      const dedupeKey = r.iso ? (canonKey + '|' + r.iso + '|' + r.programKey) : '';
      if (dedupeKey && countedSessionKeys.has(dedupeKey)) return;
      const t = ensureTrainer(canonKey, r.trainer, r.trainerId, 'Log Aktivitas');
      const sessKey = 'A|' + (r.iso || 'nodate') + '|' + r.programKey;
      const prevH = t.sessions.has(sessKey) ? t.sessions.get(sessKey) : 0;
      t.sessions.set(sessKey, Math.max(prevH, r.hours));
      if (r.isDone) {
        t.done += r.peserta;
        t.jamPeserta += r.peserta * r.hours;
      } else {
        t.undone += r.peserta;
      }
      recordTrainerTraining(t, r.program, sessKey, r.hours, r.isDone, r.peserta, true);
    });

    // 3D. Rating & Avg Score Evaluasi Pelatihan pada periode (weighted average per trainer & per pelatihan)
    const evalTrainerMap = new Map();
    evalInPeriod.forEach(ev => {
      if (!ev.trainerKey || ev.rating == null || !Number.isFinite(ev.rating) || ev.rating <= 0) return;
      const w = ev.weight || 1;
      const roster = rosterLookup(ev.trainerRaw || ev.trainerKey, ev.trainerId, activeRoster);
      const canonKey = roster ? roster.nameKey : ev.trainerKey;

      // Agregasi langsung dari trainingEvaluation untuk chart Rating per Trainer (weighted average)
      let et = evalTrainerMap.get(canonKey);
      if (!et) {
        const existingTr = trainerMap.get(canonKey);
        et = {
          key: canonKey,
          name: roster ? roster.name : (existingTr ? existingTr.name : ev.trainerRaw),
          id: roster ? (roster.id || '') : (existingTr ? existingTr.id : ''),
          group: roster ? roster.group : (existingTr ? existingTr.group : 'Non-L&D / Lainnya'),
          groupKey: roster ? roster.groupKey : (existingTr ? existingTr.groupKey : 'non l d lainnya'),
          isRoster: Boolean(roster),
          isHeInstructor: Boolean((roster && (roster.isHeInstructor || /heavy\s*equipment|mobile\s*maintenance/i.test(roster.group))) || (existingTr && existingTr.isHeInstructor)),
          nameFreq: new Map(),
          scoreSum: 0,
          respCount: 0,
          sessions: new Set()
        };
        evalTrainerMap.set(canonKey, et);
      }
      if (ev.trainerRaw) et.nameFreq.set(ev.trainerRaw, (et.nameFreq.get(ev.trainerRaw) || 0) + w);
      et.scoreSum += ev.rating * w;
      et.respCount += w;
      if (ev.sessionKey) et.sessions.add(ev.sessionKey);

      const t = trainerMap.get(canonKey);
      if (!t) return;
      t.evalSum += ev.rating * w;
      t.evalCount += w;

      // Tautkan skor evaluasi ke nama pelatihan yang sesuai
      let targetTr = ev.moduleKey ? t.trainings.get(ev.moduleKey) : null;
      if (!targetTr && ev.moduleKey && ev.moduleKey.length >= 4) {
        const matches = [];
        t.trainings.forEach((trItem, k) => {
          if (k.includes(ev.moduleKey) || ev.moduleKey.includes(k)) matches.push(trItem);
        });
        if (matches.length === 1) targetTr = matches[0];
      }
      if (!targetTr && t.trainings.size === 1) {
        targetTr = Array.from(t.trainings.values())[0];
      }
      if (targetTr) {
        targetTr.evalSum += ev.rating * w;
        targetTr.evalCount += w;
      } else if (ev.moduleRaw) {
        const mk = ev.moduleKey || normKey(ev.moduleRaw);
        let extra = t.trainings.get(mk);
        if (!extra) {
          extra = { key: mk, label: ev.moduleRaw, sessions: new Map(), done: 0, undone: 0, manHours: 0, evalSum: 0, evalCount: 0, evalOnly: true };
          t.trainings.set(mk, extra);
        }
        extra.evalSum += ev.rating * w;
        extra.evalCount += w;
      }
    });

    // Ringkasan Cakupan Program Training (Safety Mandatory, Training HE, & Training Non-HE: Processing, OPP, CDP, Lainnya)
    const makeScopeBucket = (key, title, groupTag) => ({
      key, title, groupTag,
      total: 0, done: 0, undone: 0, hours: 0,
      items: new Map(), // label -> count
      depts: new Set()
    });
    const scopeBuckets = {
      safety_mandatory: makeScopeBucket('safety_mandatory', 'Safety Mandatory', 'Mandatory'),
      he_training: makeScopeBucket('he_training', 'Training HE (Heavy Equipment)', 'HE'),
      processing: makeScopeBucket('processing', 'Training Non-HE — Processing', 'Non-HE'),
      opp: makeScopeBucket('opp', 'Training Non-HE — OPP', 'Non-HE'),
      cdp: makeScopeBucket('cdp', 'Training Non-HE — CDP', 'Non-HE'),
      other_non_he: makeScopeBucket('other_non_he', 'Training Non-HE — Kategori Lainnya', 'Non-HE')
    };
    const pushScopeEntry = (bucketKey, itemLabel, isDone, count, hours, deptLabel) => {
      const b = scopeBuckets[bucketKey];
      if (!b) return;
      b.total += count;
      if (isDone) { b.done += count; b.hours += count * hours; }
      else b.undone += count;
      if (itemLabel) b.items.set(itemLabel, (b.items.get(itemLabel) || 0) + count);
      if (deptLabel) b.depts.add(deptLabel);
    };
    realInPeriod.forEach(r => {
      const sk = r.scopeInfo ? r.scopeInfo.subScope : 'other_non_he';
      const detailLbl = sk === 'other_non_he' && r.trainingCategory
        ? `${r.trainingCategory}: ${r.trainingLabel}`
        : r.trainingLabel;
      pushScopeEntry(sk, detailLbl, r.isDone, 1, r.hours, r.department);
    });
    // Sertakan aktivitas HE pada periode (Refresh, Training HE, Assessment HE) ke cakupan Training HE
    refreshPeriodList.concat(trainingPeriodList, assessPeriodList).forEach(r => {
      const unitLbl = r.unit && r.unit !== 'Unit Lainnya' ? `${r.unit} (${r.actType})` : r.actType;
      pushScopeEntry('he_training', unitLbl, r.isDone, 1, r.hours, r.areaLabel);
    });
    // Sertakan Log Aktivitas Trainer unik (tidak duplikat dengan Realisasi/HE)
    actInPeriod.forEach(r => {
      const dedupeKey = r.iso ? (r.trainerKey + '|' + r.iso + '|' + r.programKey) : '';
      if (dedupeKey && countedSessionKeys.has(dedupeKey)) return;
      const sk = r.scopeInfo ? r.scopeInfo.subScope : 'other_non_he';
      pushScopeEntry(sk, r.program, r.isDone, r.peserta, r.hours, '');
    });

    const formatScopeDetail = b => {
      const topItems = Array.from(b.items.entries())
        .sort((a, x) => x[1] - a[1] || a[0].localeCompare(x[0], 'id'))
        .slice(0, 4)
        .map(([lbl, cnt]) => `${lbl} (${fmtInt(cnt)})`);
      if (b.key === 'safety_mandatory') {
        const deptList = safetyCoveredDepts.length ? safetyCoveredDepts : Array.from(b.depts);
        const deptStr = deptList.length
          ? `Dept (${deptList.length}): ${deptList.slice(0, 5).join(', ')}${deptList.length > 5 ? ', +' + (deptList.length - 5) + ' lainnya' : ''}`
          : '18 Modul Safety Mandatory';
        return topItems.length ? `${deptStr} · Topik: ${topItems.slice(0, 2).join(', ')}` : deptStr;
      }
      if (b.key === 'he_training') {
        if (topItems.length) return `Unit & Jenis: ${topItems.join(', ')}${b.items.size > 4 ? ` (+${b.items.size - 4} lainnya)` : ''}`;
        return operator.unitCount > 0
          ? `Master Armada: ${fmtInt(operator.unitCount)} unit (Mining & Processing) · 0 kegiatan periode ini`
          : 'Belum ada kegiatan HE pada periode ini';
      }
      if (!topItems.length) return 'Belum ada sesi tercatat pada periode ini';
      return topItems.join(', ') + (b.items.size > 4 ? ` (+${b.items.size - 4} topik lainnya)` : '');
    };

    compliance.programScopes = [
      scopeBuckets.safety_mandatory,
      scopeBuckets.he_training,
      scopeBuckets.processing,
      scopeBuckets.opp,
      scopeBuckets.cdp,
      scopeBuckets.other_non_he
    ].map(b => ({
      key: b.key,
      title: b.title,
      groupTag: b.groupTag,
      detail: formatScopeDetail(b),
      itemCount: b.items.size,
      total: b.total,
      done: b.done,
      undone: b.undone,
      pct: calcPct(b.done, b.total),
      hours: b.hours
    }));

    const allTrainers = Array.from(trainerMap.values()).map(t => {
      let jamMengajar = 0;
      t.sessions.forEach(h => { jamMengajar += h; });
      const total = t.done + t.undone;
      const trainings = Array.from(t.trainings.values()).map(item => {
        let teachHrs = 0;
        item.sessions.forEach(h => { teachHrs += h; });
        const itemTotal = item.done + item.undone;
        return {
          label: item.label,
          sesi: item.sessions.size,
          hours: teachHrs,
          manHours: item.manHours,
          total: itemTotal,
          done: item.done,
          undone: item.undone,
          avgScore: item.evalCount > 0 ? item.evalSum / item.evalCount : null,
          evalCount: item.evalCount,
          evalOnly: Boolean(item.evalOnly)
        };
      }).sort((a, b) => b.total - a.total || b.hours - a.hours || a.label.localeCompare(b.label, 'id'));

      const trainingsText = trainings.map(item => {
        const sc = item.avgScore != null ? ` (Avg ${item.avgScore.toFixed(2)}, ${item.evalCount} resp)` : '';
        return item.label + sc;
      }).join('; ');

      return {
        key: t.key,
        name: t.name,
        id: t.id,
        group: t.group,
        groupKey: t.groupKey,
        positionTitle: t.positionTitle,
        lndTitle: t.lndTitle,
        department: t.department,
        isRoster: t.isRoster,
        isHeInstructor: t.isHeInstructor,
        sourcesLabel: Array.from(t.sources).join(' + '),
        trainings,
        trainingsText,
        sesi: t.sessions.size,
        jamMengajar,
        jamPeserta: t.jamPeserta,
        total,
        done: t.done,
        undone: t.undone,
        pctDone: calcPct(t.done, total),
        pctUndone: calcPct(t.undone, total),
        avgRating: t.evalCount > 0 ? t.evalSum / t.evalCount : null,
        evalCount: t.evalCount
      };
    }).sort((a, b) => b.jamMengajar - a.jamMengajar || b.jamPeserta - a.jamPeserta || b.total - a.total || a.name.localeCompare(b.name, 'id'));

    // Daftar opsi kategori Kolom H (Trainer) dinamis dari Lnd_Trainer_List
    const categoryOptionMap = new Map();
    LND_DEFAULT_CATEGORIES.forEach(lbl => categoryOptionMap.set(canonicalGroupKeyLocal(lbl), lbl));
    (activeRoster.groups || []).forEach(lbl => {
      const ck = canonicalGroupKeyLocal(lbl);
      if (ck && !categoryOptionMap.has(ck)) categoryOptionMap.set(ck, lbl);
    });
    const categoryOptions = Array.from(categoryOptionMap.entries()).map(([key, label]) => ({
      value: 'cat:' + key,
      key,
      label
    }));

    const activeFilter = RPT_STATE.trainerGroup || 'all';
    const activeCatKey = activeFilter.startsWith('cat:') ? activeFilter.slice(4) : '';
    const activeCatObj = activeCatKey ? categoryOptions.find(c => c.key === activeCatKey) : null;

    const filteredTrainers = allTrainers.filter(t => {
      if (activeFilter === 'roster') return t.isRoster === true;
      if (activeFilter === 'he') return t.isRoster === true && (t.isHeInstructor || matchTrainerGroupLocal(t, 'heavy equipment'));
      if (activeCatKey) return t.isRoster === true && matchTrainerGroupLocal(t, activeCatKey);
      if (activeFilter === 'other') return !t.isRoster;
      return true;
    });

    const sumTrainers = list => {
      let sesi = 0, jamMengajar = 0, jamPeserta = 0, total = 0, done = 0, undone = 0, evalSum = 0, evalCount = 0;
      list.forEach(t => {
        sesi += t.sesi; jamMengajar += t.jamMengajar; jamPeserta += t.jamPeserta;
        total += t.total; done += t.done; undone += t.undone;
        if (t.avgRating != null) { evalSum += t.avgRating * t.evalCount; evalCount += t.evalCount; }
      });
      return {
        activeCount: list.length,
        sesi, jamMengajar, jamPeserta, total, done, undone,
        pctDone: calcPct(done, total),
        pctUndone: calcPct(undone, total),
        avgRating: evalCount > 0 ? evalSum / evalCount : null,
        evalCount
      };
    };

    const trainerAllTotals = sumTrainers(allTrainers);
    const trainerViewTotals = sumTrainers(filteredTrainers);

    // Filter khusus Trainer L&D (terdaftar di Lnd_Trainer_List -> t.isRoster === true) untuk chart Jam Mengajar
    const lndAllTrainers = allTrainers.filter(t => t.isRoster === true);
    const lndHoursList = lndAllTrainers.filter(t => {
      if (activeCatKey) return matchTrainerGroupLocal(t, activeCatKey);
      if (activeFilter === 'he') return t.isHeInstructor || matchTrainerGroupLocal(t, 'heavy equipment');
      return true;
    });
    const lndHoursTotals = sumTrainers(lndHoursList);
    const excludedNonLndCount = allTrainers.filter(t => !t.isRoster).length;

    // Rata-rata Rating Evaluasi per Trainer (Weighted Average langsung dari trainingEvaluation, khusus Lnd_Trainer_List, tanpa "Belum ada eval")
    const allRatingList = Array.from(evalTrainerMap.values())
      .filter(et => et.respCount > 0)
      .map(et => {
        let displayName = et.name;
        if (!et.isRoster && et.nameFreq.size > 0) {
          let bestCnt = -1;
          et.nameFreq.forEach((cnt, lbl) => { if (cnt > bestCnt) { bestCnt = cnt; displayName = lbl; } });
        }
        const avgRating = et.scoreSum / et.respCount;
        return {
          key: et.key,
          name: displayName || et.key,
          id: et.id || '',
          group: et.group,
          groupKey: et.groupKey,
          isRoster: et.isRoster,
          isHeInstructor: et.isHeInstructor,
          avgRating,
          scoreSum: et.scoreSum,
          evalCount: et.respCount,
          evalSessions: et.sessions.size
        };
      })
      .sort((a, b) => b.avgRating - a.avgRating || b.evalCount - a.evalCount || a.name.localeCompare(b.name, 'id'));

    const lndRatingAll = allRatingList.filter(t => t.isRoster === true);
    const excludedNonLndRatingCount = allRatingList.filter(t => !t.isRoster).length;
    const viewRatingList = lndRatingAll.filter(t => {
      if (activeCatKey) return matchTrainerGroupLocal(t, activeCatKey);
      if (activeFilter === 'he') return t.isHeInstructor || matchTrainerGroupLocal(t, 'heavy equipment');
      return true;
    });
    const ratingScoreSum = viewRatingList.reduce((s, t) => s + t.scoreSum, 0);
    const ratingRespTotal = viewRatingList.reduce((s, t) => s + t.evalCount, 0);
    const ratingOverallAvg = ratingRespTotal > 0 ? ratingScoreSum / ratingRespTotal : null;

    const trainer = {
      groupFilter: activeFilter,
      activeCategoryLabel: activeCatObj ? activeCatObj.label : (activeFilter === 'he' ? 'Heavy Equipment' : ''),
      categoryOptions,
      rosterMeta: {
        isLive: Boolean(activeRoster.isLive),
        sourceLabel: activeRoster.sourceLabel || 'Fallback TH_TRAINER_ROSTER',
        count: (activeRoster.list || []).length,
        groups: activeRoster.groups || []
      },
      allList: allTrainers,
      viewList: filteredTrainers,
      allTotals: trainerAllTotals,
      viewTotals: trainerViewTotals,
      lndAllList: lndAllTrainers,
      lndHoursList,
      lndHoursTotals,
      excludedNonLndCount,
      allRatingList,
      lndRatingAll,
      ratingList: viewRatingList,
      excludedNonLndRatingCount,
      ratingOverallAvg,
      ratingRespTotal
    };

    // -----------------------------------------------------------------------
    // 4. TREN AKTIVITAS PERIODE (HARIAN / MINGGUAN / BULANAN)
    // -----------------------------------------------------------------------
    const trendBuckets = [];
    const bucketMap = new Map();

    if (mode === 'week' && bounds.start) {
      for (let i = 0; i < 7; i++) {
        const d = new Date(bounds.start.getFullYear(), bounds.start.getMonth(), bounds.start.getDate() + i);
        const k = isoDate(d);
        const b = {
          key: k,
          label: DAY_SHORT[i] + ' ' + d.getDate(),
          fullLabel: `${DAY_SHORT[i]}, ${d.getDate()} ${MON_SHORT[d.getMonth()]} ${d.getFullYear()}`,
          done: 0, undone: 0, total: 0, pct: 0, manHours: 0
        };
        trendBuckets.push(b);
        bucketMap.set(k, b);
      }
    } else if (mode === 'month' && bounds.start && bounds.end) {
      const lastDay = bounds.end.getDate();
      const mShort = MON_SHORT[bounds.start.getMonth()];
      const y = bounds.start.getFullYear();
      for (let w = 0; w < 5; w++) {
        const d1 = w * 7 + 1;
        if (d1 > lastDay) break;
        const d2 = Math.min(lastDay, d1 + 6);
        const b = {
          key: 'W' + (w + 1),
          d1, d2,
          label: `Pekan ${w + 1}`,
          fullLabel: `Pekan ${w + 1} (${d1}–${d2} ${mShort} ${y})`,
          done: 0, undone: 0, total: 0, pct: 0, manHours: 0
        };
        trendBuckets.push(b);
      }
    } else {
      const mKeys = parsed.months.slice(0, 12).reverse();
      mKeys.forEach(mk => {
        const [y, m] = mk.split('-').map(Number);
        const b = {
          key: mk,
          label: `${MON_SHORT[m - 1]} ${String(y).slice(2)}`,
          fullLabel: fmtMonthLabel(mk),
          done: 0, undone: 0, total: 0, pct: 0, manHours: 0
        };
        trendBuckets.push(b);
        bucketMap.set(mk, b);
      });
    }

    const pushToBucket = (dt, iso, mk, isDone, count, hours) => {
      if (!dt || !iso) return;
      let b = null;
      if (mode === 'week') {
        b = bucketMap.get(iso);
      } else if (mode === 'month') {
        const day = dt.getDate();
        b = trendBuckets.find(x => day >= x.d1 && day <= x.d2);
      } else {
        b = bucketMap.get(mk);
      }
      if (!b) return;
      if (isDone) { b.done += count; b.manHours += count * hours; }
      else b.undone += count;
    };

    realInPeriod.forEach(r => pushToBucket(r.date, r.iso, r.monthKey, r.isDone, 1, r.hours));
    heTrainerRows.forEach(r => pushToBucket(r.date, r.iso, r.monthKey, r.isDone, 1, r.hours));
    actInPeriod.forEach(r => {
      const dedupeKey = r.iso ? (r.trainerKey + '|' + r.iso + '|' + r.programKey) : '';
      if (dedupeKey && countedSessionKeys.has(dedupeKey)) return;
      pushToBucket(r.date, r.iso, r.monthKey, r.isDone, r.peserta, r.hours);
    });

    trendBuckets.forEach(b => {
      b.total = b.done + b.undone;
      b.pct = calcPct(b.done, b.total);
    });

    // Gabungan peserta periode (Realisasi + HE + Log unik)
    const combinedTotal = trendBuckets.reduce((s, b) => s + b.total, 0) || trainerAllTotals.total;
    const combinedDone = trendBuckets.reduce((s, b) => s + b.done, 0) || trainerAllTotals.done;
    const combinedUndone = Math.max(0, combinedTotal - combinedDone);
    const combinedPct = calcPct(combinedDone, combinedTotal);

    return {
      generatedAt: new Date(),
      mode,
      period,
      periods,
      bounds,
      sections: { ...RPT_STATE.sections },
      compliance,
      operator,
      trainer,
      trendBuckets,
      combinedParticipants: {
        total: combinedTotal,
        done: combinedDone,
        undone: combinedUndone,
        pct: combinedPct
      }
    };
  }

  // =========================================================================
  // 3. GENERATOR GRAFIK SVG (SIMPEL, BERSIH, SOFT GRADIENT & MENONJOL)
  // =========================================================================
  function svgTrendStackedColumns(buckets, mode) {
    if (!buckets.length) {
      return '<p class="py-8 text-center text-xs text-[#6B7280]">Belum ada data bertanggal untuk tren periode ini.</p>';
    }
    const maxVal = Math.max(...buckets.map(b => b.total), 1);
    const step = maxVal <= 10 ? 2 : maxVal <= 25 ? 5 : maxVal <= 60 ? 10 : maxVal <= 150 ? 25 : maxVal <= 400 ? 50 : Math.ceil(maxVal / 5 / 50) * 50;
    const yMax = Math.max(step * 2, Math.ceil((maxVal * 1.18) / step) * step);

    const W = 980, H = 250, ml = 46, mr = 20, mt = 30, mb = 36;
    const iw = W - ml - mr, ih = H - mt - mb;
    const baseY = mt + ih;
    const slotW = iw / buckets.length;
    const barW = Math.min(58, Math.max(20, slotW * 0.54));
    const yAt = v => mt + (1 - Math.max(0, Math.min(yMax, v)) / yMax) * ih;

    let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="Tren peserta Done vs Undone" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="rptGradDoneV" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#22A06B"/><stop offset="100%" stop-color="#15803D"/></linearGradient>
        <linearGradient id="rptGradUndoneV" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#E05A5A"/><stop offset="100%" stop-color="#C83232"/></linearGradient>
      </defs>`;
    for (let g = 0; g <= yMax; g += step) {
      const y = yAt(g).toFixed(1);
      const isZero = g === 0;
      svg += `<line x1="${ml}" x2="${W - mr}" y1="${y}" y2="${y}" stroke="${isZero ? '#BEB7AA' : CLR.grid}" stroke-width="${isZero ? '1.3' : '1'}"${isZero ? '' : ' stroke-dasharray="3 3"'}/>`;
      svg += `<text x="${ml - 10}" y="${y}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="11" fill="${CLR.mute}">${fmtInt(g)}</text>`;
    }

    buckets.forEach((b, i) => {
      const cx = ml + slotW * i + slotW / 2;
      const x = cx - barW / 2;
      const doneH = b.total > 0 ? Math.max(b.done > 0 ? 3 : 0, (b.done / yMax) * ih) : 0;
      const undoneH = b.total > 0 ? Math.max(b.undone > 0 ? 3 : 0, (b.undone / yMax) * ih) : 0;
      const yDone = baseY - doneH;
      const yUndone = yDone - undoneH;
      const tip = `${b.fullLabel}: Total ${fmtInt(b.total)} peserta · Done ${fmtInt(b.done)} (${fmtPct(b.pct, b.total > 0)}) · Undone ${fmtInt(b.undone)} · ${fmtHrs(b.manHours)} jam peserta`;

      svg += `<g><title>${esc(tip)}</title>`;
      if (b.total === 0) {
        svg += `<rect x="${x.toFixed(1)}" y="${(baseY - 2).toFixed(1)}" width="${barW.toFixed(1)}" height="2" rx="1" fill="#E2DDD3"/>`;
      } else {
        if (doneH > 0) {
          svg += `<rect x="${x.toFixed(1)}" y="${yDone.toFixed(1)}" width="${barW.toFixed(1)}" height="${doneH.toFixed(1)}" rx="2.5" fill="url(#rptGradDoneV)"/>`;
          if (doneH >= 22) {
            svg += `<text x="${cx.toFixed(1)}" y="${(yDone + doneH / 2).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="10.5" font-weight="600" fill="#FFFFFF">${fmtInt(b.done)}</text>`;
          }
        }
        if (undoneH > 0) {
          svg += `<rect x="${x.toFixed(1)}" y="${yUndone.toFixed(1)}" width="${barW.toFixed(1)}" height="${undoneH.toFixed(1)}" rx="2.5" fill="url(#rptGradUndoneV)"/>`;
          if (doneH > 0) {
            svg += `<line x1="${x.toFixed(1)}" x2="${(x + barW).toFixed(1)}" y1="${yDone.toFixed(1)}" y2="${yDone.toFixed(1)}" stroke="#FFFFFF" stroke-width="1.2"/>`;
          }
        }
        const topY = Math.max(14, yUndone - 8);
        svg += `<text x="${cx.toFixed(1)}" y="${topY.toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="11.5" font-weight="600" fill="${CLR.ink}">${fmtInt(b.total)} <tspan font-weight="500" font-size="10.5" fill="${CLR.mute}">(${b.pct.toFixed(0)}%)</tspan></text>`;
      }
      svg += `<text x="${cx.toFixed(1)}" y="${(baseY + 19).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="11.5" font-weight="500" fill="${CLR.ink}">${esc(b.label)}</text>`;
      svg += '</g>';
    });
    svg += '</svg>';
    return svg;
  }

  function svgDonutGroup(items) {
    const cols = items.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2';
    const r = 44, cx = 58, cy = 58, circ = 2 * Math.PI * r;
    return `<div class="grid ${cols} gap-3 pt-1">` + items.map(it => {
      const total = Number(it.total || 0);
      const done = Number(it.done || 0);
      const undone = Number(it.undone || 0);
      const pct = calcPct(done, total);
      const doneLen = total > 0 ? (done / total) * circ : 0;
      const undoneLen = total > 0 ? Math.max(0, circ - doneLen) : 0;
      const mainClr = total === 0 ? '#D1D5DB' : (it.color || CLR.done);
      const tip = `${it.title}${it.sub ? ' (' + it.sub + ')' : ''}: Done ${fmtInt(done)} (${fmtPct(pct, total > 0)}) · Undone ${fmtInt(undone)} (${fmtPct(total > 0 ? 100 - pct : 0, total > 0)}) · Total ${fmtInt(total)}${it.unit ? ' ' + it.unit : ''}`;

      return `<div class="rounded border border-[#ECE8E0] bg-gradient-to-b from-white to-[#FAF8F4] p-3 flex flex-col items-center text-center gap-2">
        <div class="flex flex-col items-center gap-0.5 min-h-[30px] justify-center">
          <span class="text-xs font-semibold text-[#2B190B] leading-tight">${esc(it.title)}</span>
          ${it.sub ? `<span class="text-[10.5px] text-[#6B7280] leading-tight">${esc(it.sub)}</span>` : ''}
        </div>
        <svg viewBox="0 0 116 116" class="w-[116px] h-[116px]" role="img" aria-label="${esc(it.title)}" xmlns="http://www.w3.org/2000/svg">
          <g><title>${esc(tip)}</title>
            <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${CLR.track}" stroke-width="12"/>
            ${total > 0 && undoneLen > 0 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#E5A5A5" stroke-width="12" stroke-dasharray="${undoneLen.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-doneLen).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>` : ''}
            ${total > 0 && doneLen > 0 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${mainClr}" stroke-width="12" stroke-dasharray="${doneLen.toFixed(2)} ${circ.toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>` : ''}
            <text x="${cx}" y="${cy - 3}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="18" font-weight="700" fill="${CLR.ink}">${total > 0 ? pct.toFixed(1) + '%' : '—'}</text>
            <text x="${cx}" y="${cy + 15}" text-anchor="middle" font-family="${FONT_FAM}" font-size="9.5" font-weight="500" fill="${CLR.mute}">Done</text>
          </g>
        </svg>
        <div class="w-full flex items-center justify-between text-[11px] tabular-nums pt-1.5 border-t border-[#EFECE6]">
          <span class="text-[#15803D] font-semibold">Done ${fmtInt(done)}</span>
          <span class="text-[#C83232] font-semibold">Undone ${fmtInt(undone)}</span>
        </div>
      </div>`;
    }).join('') + '</div>';
  }

  function svgHorizontalStackedBars(rows, opts) {
    const o = opts || {};
    const list = (rows || []).slice(0, o.limit || 12);
    if (!list.length) {
      return `<p class="py-8 text-center text-xs text-[#6B7280]">${esc(o.emptyText || 'Belum ada data untuk ditampilkan.')}</p>`;
    }
    const mode = o.scale || 'count';
    const maxTotal = Math.max(...list.map(r => Number(r.total || 0)), 1);
    const hasTargetLine = mode === 'percent' && typeof o.targetLine === 'number';
    const rowH = 29, padTop = hasTargetLine ? 20 : 8, padBot = 8, labelW = o.labelW || 154, valW = o.valW || 128, W = 600;
    const barMaxW = W - labelW - valW - 14;
    const H = padTop + list.length * rowH + padBot;

    const gid = 'rptHB' + Math.abs((o.ariaLabel || 'g').split('').reduce((a, ch) => ((a << 5) - a + ch.charCodeAt(0)) | 0, 0));
    let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="${esc(o.ariaLabel || 'Grafik Done vs Undone')}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${gid}D" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#22A06B"/><stop offset="100%" stop-color="#15803D"/></linearGradient>
        <linearGradient id="${gid}U" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#E5A5A5"/><stop offset="100%" stop-color="#C83232"/></linearGradient>
      </defs>`;
    [0.25, 0.5, 0.75, 1].forEach(frac => {
      const gx = (labelW + barMaxW * frac).toFixed(1);
      svg += `<line x1="${gx}" x2="${gx}" y1="${padTop - 2}" y2="${H - padBot}" stroke="#F0EDE6" stroke-width="1"/>`;
    });

    list.forEach((r, i) => {
      const y = padTop + i * rowH;
      const total = Number(r.total || 0);
      const done = Number(r.done || 0);
      const undone = Number(r.undone || 0);
      const pct = calcPct(done, total);
      const fullW = mode === 'percent' ? barMaxW : (total / maxTotal) * barMaxW;
      const doneW = total > 0 ? (done / total) * fullW : 0;
      const undoneW = Math.max(0, fullW - doneW);
      const shortName = String(r.label || '—').length > 22 ? String(r.label).slice(0, 21) + '…' : String(r.label || '—');
      const tip = `${r.label}: Done ${fmtInt(done)} (${fmtPct(pct, total > 0)}) · Undone ${fmtInt(undone)} · Total ${fmtInt(total)}`;

      svg += `<g><title>${esc(tip)}</title>`;
      svg += `<text x="${labelW - 10}" y="${(y + rowH / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="11.5" font-weight="500" fill="${CLR.ink}">${esc(shortName)}</text>`;
      svg += `<rect x="${labelW}" y="${(y + 6.5).toFixed(1)}" width="${barMaxW.toFixed(1)}" height="16" rx="3" fill="${CLR.track}"/>`;
      if (doneW > 0) {
        const dw = Math.max(3, doneW);
        svg += `<rect x="${labelW}" y="${(y + 6.5).toFixed(1)}" width="${dw.toFixed(1)}" height="16" rx="3" fill="url(#${gid}D)"/>`;
      }
      if (undoneW > 0) {
        const uw = Math.max(3, undoneW);
        svg += `<rect x="${(labelW + doneW).toFixed(1)}" y="${(y + 6.5).toFixed(1)}" width="${uw.toFixed(1)}" height="16" rx="2.5" fill="url(#${gid}U)"/>`;
        if (doneW > 0) {
          svg += `<line x1="${(labelW + doneW).toFixed(1)}" x2="${(labelW + doneW).toFixed(1)}" y1="${(y + 6.5).toFixed(1)}" y2="${(y + 22.5).toFixed(1)}" stroke="#FFFFFF" stroke-width="1.2"/>`;
        }
      }
      svg += `<text x="${W - 4}" y="${(y + rowH / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="11" font-weight="600" fill="${CLR.ink}">${fmtInt(done)}/${fmtInt(total)} <tspan fill="${total > 0 ? pctColor(pct) : CLR.mute}">(${total > 0 ? pct.toFixed(1) + '%' : '—'})</tspan></text>`;
      svg += '</g>';
    });

    if (hasTargetLine) {
      const tx = (labelW + (o.targetLine / 100) * barMaxW).toFixed(1);
      svg += `<line x1="${tx}" x2="${tx}" y1="${padTop - 2}" y2="${H - padBot}" stroke="${CLR.gold}" stroke-width="1.6" stroke-dasharray="4 3"/>`;
      svg += `<text x="${tx}" y="10" text-anchor="middle" font-family="${FONT_FAM}" font-size="10" font-weight="600" fill="${CLR.goldDeep}">Target ${o.targetLine}%</text>`;
    }

    svg += '</svg>';
    return svg;
  }

  function svgTrainerHoursBars(list) {
    // Hanya Trainer L&D (isRoster === true berdasarkan Lnd_Trainer_List / fallback TH_TRAINER_ROSTER); kecualikan Non-L&D
    const lndOnly = (list || []).filter(t => t && t.isRoster === true);
    const top = lndOnly.slice(0, 10);
    if (!top.length) {
      return '<p class="py-8 text-center text-xs text-[#6B7280]">Belum ada jam mengajar Trainer L&amp;D (Lnd_Trainer_List) tercatat pada periode &amp; filter ini.</p>';
    }
    const maxHrs = Math.max(...top.map(t => t.jamMengajar), 1);
    const rowH = 30, padTop = 8, padBot = 8, labelW = 154, valW = 148, W = 580;
    const barMaxW = W - labelW - valW - 14;
    const H = padTop + top.length * rowH + padBot;

    let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="Top 10 Trainer L&amp;D Jam Mengajar" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="rptGradGoldH" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#D6A43C"/><stop offset="100%" stop-color="#B8862D"/></linearGradient>
      </defs>`;
    [0.25, 0.5, 0.75, 1].forEach(frac => {
      const gx = (labelW + barMaxW * frac).toFixed(1);
      svg += `<line x1="${gx}" x2="${gx}" y1="${padTop}" y2="${H - padBot}" stroke="#F0EDE6" stroke-width="1"/>`;
    });

    top.forEach((t, i) => {
      const y = padTop + i * rowH;
      const bw = t.jamMengajar > 0 ? Math.max(4, (t.jamMengajar / maxHrs) * barMaxW) : 0;
      const shortName = t.name.length > 22 ? t.name.slice(0, 21) + '…' : t.name;
      const tip = `${t.name} (${t.group}): ${fmtHrs(t.jamMengajar)} jam mengajar · ${fmtHrs(t.jamPeserta)} jam peserta · ${fmtInt(t.sesi)} sesi · Peserta Done ${fmtInt(t.done)} / Total ${fmtInt(t.total)} (${t.pctDone.toFixed(1)}%)`;

      svg += `<g><title>${esc(tip)}</title>`;
      svg += `<text x="${labelW - 10}" y="${(y + rowH / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="11.5" font-weight="500" fill="${CLR.ink}">${esc(shortName)}</text>`;
      svg += `<rect x="${labelW}" y="${(y + 7).toFixed(1)}" width="${barMaxW.toFixed(1)}" height="16" rx="3" fill="${CLR.track}"/>`;
      if (bw > 0) {
        svg += `<rect x="${labelW}" y="${(y + 7).toFixed(1)}" width="${bw.toFixed(1)}" height="16" rx="3" fill="url(#rptGradGoldH)"/>`;
      }
      svg += `<text x="${W - 4}" y="${(y + rowH / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="11" font-weight="600" fill="${CLR.ink}">${fmtHrs(t.jamMengajar)}j <tspan font-weight="400" fill="${CLR.mute}">(${fmtHrs(t.jamPeserta)}jp · ${t.sesi}s)</tspan></text>`;
      svg += '</g>';
    });
    svg += '</svg>';
    return svg;
  }

  function svgTrainerRatingBars(list, overallAvg) {
    const valid = (list || []).filter(t => t && t.isRoster === true && t.evalCount > 0 && t.avgRating != null && Number.isFinite(t.avgRating));
    const shown = valid.slice(0, 25);
    if (!shown.length) {
      return '<p class="py-8 text-center text-xs text-[#6B7280]">Belum ada data evaluasi untuk Trainer L&amp;D (Lnd_Trainer_List) pada periode &amp; filter ini (sesi berstatus &ldquo;Belum ada eval&rdquo; dikecualikan).</p>';
    }
    const rowH = 30, padTop = 24, padBot = 10, labelW = 198, valW = 148, W = 920;
    const barMaxW = W - labelW - valW - 16;
    const H = padTop + shown.length * rowH + padBot;
    const xAt = score => labelW + (Math.max(0, Math.min(5, score)) / 5) * barMaxW;

    let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="Rata-rata Rating Evaluasi per Trainer" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="rptRateHi" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#22A06B"/><stop offset="100%" stop-color="#15803D"/></linearGradient>
        <linearGradient id="rptRateMid" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#D6A43C"/><stop offset="100%" stop-color="#B8862D"/></linearGradient>
        <linearGradient id="rptRateLo" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#E05A5A"/><stop offset="100%" stop-color="#C83232"/></linearGradient>
      </defs>`;

    [0, 1, 2, 3, 4, 4.5, 5].forEach(tick => {
      const gx = xAt(tick).toFixed(1);
      const isThresh = tick === 4 || tick === 4.5;
      const stroke = tick === 4.5 ? '#15803D' : tick === 4 ? '#B8862D' : '#ECE8E0';
      svg += `<line x1="${gx}" x2="${gx}" y1="${padTop - 4}" y2="${H - padBot}" stroke="${stroke}" stroke-width="${isThresh ? '1.2' : '1'}"${isThresh ? ' stroke-dasharray="3 3" opacity="0.65"' : ''}/>`;
      svg += `<text x="${gx}" y="12" text-anchor="middle" font-family="${FONT_FAM}" font-size="10" font-weight="${isThresh ? '600' : '500'}" fill="${isThresh ? stroke : CLR.mute}">${tick === 4.5 ? '4.5' : tick.toFixed(1)}</text>`;
    });

    shown.forEach((t, i) => {
      const y = padTop + i * rowH;
      const score = Math.max(0, Math.min(5, Number(t.avgRating)));
      const bw = Math.max(4, (score / 5) * barMaxW);
      const fill = score >= 4.5 ? 'url(#rptRateHi)' : score >= 4.0 ? 'url(#rptRateMid)' : 'url(#rptRateLo)';
      const valClr = ratingTierColor(score);
      const shortName = t.name.length > 28 ? t.name.slice(0, 27) + '…' : t.name;
      const tip = `${t.name} (${t.group}): Weighted Avg ★ ${score.toFixed(2)} / 5.00 · ${fmtInt(t.evalCount)} responden · ${fmtInt(t.evalSessions)} sesi terevaluasi · ${ratingTierLabel(score)}`;

      svg += `<g><title>${esc(tip)}</title>`;
      svg += `<text x="${labelW - 10}" y="${(y + rowH / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="11.5" font-weight="500" fill="${CLR.ink}">${esc(shortName)}</text>`;
      svg += `<rect x="${labelW}" y="${(y + 7).toFixed(1)}" width="${barMaxW.toFixed(1)}" height="16" rx="3" fill="${CLR.track}"/>`;
      svg += `<rect x="${labelW}" y="${(y + 7).toFixed(1)}" width="${bw.toFixed(1)}" height="16" rx="3" fill="${fill}"/>`;
      svg += `<text x="${W - 4}" y="${(y + rowH / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="11.5" font-weight="700" fill="${valClr}">★ ${score.toFixed(2)} <tspan font-weight="500" font-size="10.5" fill="${CLR.mute}">(${fmtInt(t.evalCount)} resp)</tspan></text>`;
      svg += '</g>';
    });
    svg += '</svg>';
    if (valid.length > shown.length) {
      svg += `<p class="text-[11px] text-[#6B7280] pt-1">Menampilkan ${fmtInt(shown.length)} dari ${fmtInt(valid.length)} trainer dengan rating tertinggi. Daftar lengkap tersedia di ekspor Excel.</p>`;
    }
    return svg;
  }

  // =========================================================================
  // 4. RENDER UI PRATINJAU LAPORAN (SIMPEL & RAPI)
  // =========================================================================
  function kpiDoneUndoneCard(opts) {
    const hasT = Number(opts.total || 0) > 0;
    const pct = calcPct(opts.done, opts.total);
    const doneW = hasT ? Math.min(100, Math.max(0, pct)).toFixed(1) : '0';
    const undoneW = hasT ? Math.max(0, 100 - Number(doneW)).toFixed(1) : '0';
    const pillCls = !hasT ? 'text-xs font-medium text-[#9CA3AF]'
      : pct >= 85 ? 'rpt-pill-done' : pct >= 65 ? 'rpt-pill-warn' : 'rpt-pill-undone';

    return `<div class="rpt-kpi-card">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-medium text-[#57534E]">${esc(opts.label)}</span>
        <span class="${pillCls} tabular-nums">${fmtPct(pct, hasT)}</span>
      </div>
      <div class="flex items-baseline justify-between gap-2">
        <span class="text-[22px] font-bold text-[#1F2937] tabular-nums leading-tight">${esc(opts.headline)}</span>
        <span class="text-[11px] text-[#6B7280] tabular-nums">${esc(opts.subRight || '')}</span>
      </div>
      <div class="w-full h-1.5 rounded bg-[#EFECE6] overflow-hidden flex">
        ${hasT ? `<div class="h-full" style="width:${doneW}%;background:${CLR.done}"></div><div class="h-full" style="width:${undoneW}%;background:#E5A5A5"></div>` : ''}
      </div>
      <div class="flex items-center justify-between gap-2 text-[11.5px] tabular-nums">
        <span class="text-[#15803D] font-medium">Done: <b>${fmtInt(opts.done)}</b></span>
        <span class="text-[#C83232] font-medium">Undone: <b>${fmtInt(opts.undone)}</b></span>
      </div>
      ${opts.foot ? `<div class="text-[11px] text-[#6B7280] pt-1.5 border-t border-[#EFECE6] truncate" title="${esc(opts.foot)}">${esc(opts.foot)}</div>` : ''}
    </div>`;
  }

  function miniTile(label, value, sub, toneClass) {
    return `<div class="rpt-metric-cell">
      <span class="text-[11px] font-medium text-[#6B7280]">${esc(label)}</span>
      <span class="text-base font-bold tabular-nums leading-snug ${toneClass || 'text-[#1F2937]'}">${esc(value)}</span>
      ${sub ? `<span class="text-[11px] text-[#6B7280] tabular-nums">${esc(sub)}</span>` : ''}
    </div>`;
  }

  function pctPill(pct, hasTotal) {
    if (hasTotal === false) return '<span class="text-on-surface-variant">—</span>';
    const cls = pct >= 85 ? 'rpt-pill-done' : pct >= 65 ? 'rpt-pill-warn' : 'rpt-pill-undone';
    return `<span class="${cls} tabular-nums">${pct.toFixed(1)}%</span>`;
  }

  function evalScoreChip(score, count, compact) {
    if (score == null || !Number.isFinite(score)) {
      return '<span class="text-[#9CA3AF]">—</span>';
    }
    const tone = score >= 4.5
      ? 'bg-[#DCFCE7] text-[#065F46] border-[#86EFAC]'
      : score >= 4.0
        ? 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]'
        : 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]';
    if (compact) {
      return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10.5px] font-bold tabular-nums shrink-0 ${tone}" title="Rata-rata evaluasi dari ${fmtInt(count)} responden">★ ${score.toFixed(2)}${count ? ` <span class="font-medium opacity-80">(${fmtInt(count)})</span>` : ''}</span>`;
    }
    return `<div class="inline-flex flex-col items-end gap-0.5">
      <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-bold tabular-nums ${tone}">★ ${score.toFixed(2)}</span>
      ${count ? `<span class="text-[10px] font-medium text-[#4B5563] tabular-nums">${fmtInt(count)} resp</span>` : ''}
    </div>`;
  }

  function renderReportDashboard(data) {
    const panel = document.getElementById('panel-report');
    if (!panel) return;
    const model = buildReportModel(data || window.EXCEL_DATA || {});
    lastReportModel = model;

    // --- Sinkronkan kontrol toolbar ---
    document.querySelectorAll('[data-rpt-mode]').forEach(btn => {
      const active = btn.getAttribute('data-rpt-mode') === model.mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const pSelect = document.getElementById('rpt-period-select');
    if (pSelect) {
      if (model.mode === 'all') {
        pSelect.disabled = true;
        pSelect.innerHTML = '<option value="">Semua Periode (YTD)</option>';
      } else {
        pSelect.disabled = !model.periods.length;
        pSelect.innerHTML = model.periods.map(p => {
          const lbl = model.mode === 'week' ? fmtWeekLabel(p) : fmtMonthLabel(p);
          return `<option value="${esc(p)}"${p === model.period ? ' selected' : ''}>${esc(lbl)}</option>`;
        }).join('') || '<option value="">Belum ada data bertanggal</option>';
      }
    }

    const idx = model.periods.indexOf(model.period);
    const prevBtn = document.getElementById('rpt-prev-btn');
    const nextBtn = document.getElementById('rpt-next-btn');
    if (prevBtn) prevBtn.disabled = model.mode === 'all' || idx === -1 || idx >= model.periods.length - 1;
    if (nextBtn) nextBtn.disabled = model.mode === 'all' || idx <= 0;

    const compSel = document.getElementById('rpt-comp-scope');
    if (compSel) compSel.value = RPT_STATE.compScope;
    const heSel = document.getElementById('rpt-he-mode');
    if (heSel) heSel.value = RPT_STATE.heMode;
    const trGrpSel = document.getElementById('rpt-tr-group-filter');
    if (trGrpSel) {
      const catOpts = (model.trainer && model.trainer.categoryOptions) || [];
      const optHtml = [
        `<option value="all"${RPT_STATE.trainerGroup === 'all' ? ' selected' : ''}>Semua Trainer</option>`,
        `<option value="roster"${RPT_STATE.trainerGroup === 'roster' ? ' selected' : ''}>Semua Trainer L&amp;D</option>`,
        ...catOpts.map(c => `<option value="${esc(c.value)}"${RPT_STATE.trainerGroup === c.value ? ' selected' : ''}>${esc(c.label)}</option>`),
        `<option value="other"${RPT_STATE.trainerGroup === 'other' ? ' selected' : ''}>Non-L&amp;D / Lainnya</option>`
      ].join('');
      trGrpSel.innerHTML = optHtml;
      trGrpSel.value = RPT_STATE.trainerGroup === 'he' ? 'cat:heavy equipment' : RPT_STATE.trainerGroup;
    }

    // --- Kop & Meta ---
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('rpt-doc-kicker', model.bounds.kicker);
    setTxt('rpt-doc-title', model.bounds.title);
    setTxt('rpt-period-badge', model.bounds.label);
    const genStr = model.generatedAt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
      + ', ' + model.generatedAt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WITA';
    setTxt('rpt-generated-at', 'Diperbarui: ' + genStr);
    setTxt('rpt-status-pill', `${model.mode === 'week' ? 'Mingguan' : model.mode === 'month' ? 'Bulanan' : 'YTD'} · ${model.bounds.label}`);

    // --- Ringkasan Eksekutif (6 KPI) ---
    const execEl = document.getElementById('rpt-exec-kpis');
    if (execEl) {
      const c = model.compliance, o = model.operator, t = model.trainer.allTotals, cp = model.combinedParticipants;
      execEl.innerHTML = [
        kpiDoneUndoneCard({
          label: 'Kepatuhan Matriks (' + (c.scope === 'safety' ? 'Safety 18' : 'All Internal') + ')',
          headline: fmtPct(c.pct, c.target > 0),
          subRight: c.asOfLabel,
          done: c.done, undone: c.undone, total: c.target,
          accent: CLR.gold,
          foot: model.mode === 'all'
            ? `${fmtInt(c.mp)} manpower internal · ${fmtInt(c.target)} target`
            : `+${fmtInt(c.addedInPeriod)} selesai (${c.deltaPct >= 0 ? '+' : ''}${c.deltaPct.toFixed(1)}%) · ${fmtInt(c.target)} target`
        }),
        c.hasSchedule ? kpiDoneUndoneCard({
          label: 'Realisasi vs Jadwal Periode',
          headline: `${fmtInt(c.schedDone)}/${fmtInt(c.schedTotal)} Jadwal`,
          subRight: `${fmtInt(c.realTotal)} peserta`,
          done: c.schedDone, undone: c.schedUndone, total: c.schedTotal,
          accent: CLR.done,
          foot: `${fmtInt(c.realDone)} peserta selesai · ${fmtInt(c.topicRows.length)} topik · ${fmtHrs(c.realManHours)} jam`
        }) : kpiDoneUndoneCard({
          label: 'Realisasi Pelatihan Periode',
          headline: `${fmtInt(c.realTotal)} Peserta`,
          subRight: `${fmtInt(c.realSessions)} sesi`,
          done: c.realDone, undone: c.realUndone, total: c.realTotal,
          accent: CLR.done,
          foot: `${fmtInt(c.topicRows.length)} topik · ${fmtHrs(c.realManHours)} jam · Belum ada jadwal Schedule`
        }),
        kpiDoneUndoneCard({
          label: 'Refresh Operator & Armada',
          headline: fmtPct(o.refAll.pct, o.refAll.total > 0),
          subRight: `${fmtInt(o.refAll.total)} operator`,
          done: o.refAll.done, undone: o.refAll.undone, total: o.refAll.total,
          accent: CLR.primary,
          foot: `Mining ${o.refMining.pct.toFixed(1)}% · Processing ${o.refProcessing.pct.toFixed(1)}% · Periode: ${fmtInt(o.refInPeriod.done)} selesai`
        }),
        kpiDoneUndoneCard({
          label: 'Assessment HE / KIMPER',
          headline: `${fmtInt(o.asHe.total)} Asesmen`,
          subRight: o.heMode === 'all' ? 'Kumulatif' : 'Periode',
          done: o.asHe.done, undone: o.asHe.undone, total: o.asHe.total,
          accent: CLR.slate,
          foot: `Training HE: ${fmtInt(o.trHe.total)} peserta (${fmtHrs(o.trHe.hours)} jam) · Kumulatif: ${fmtInt(o.asHeCum.total)}`
        }),
        `<div class="rpt-kpi-card">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-medium text-[#57534E]">Aktivitas Trainer &amp; Jam</span>
            <span class="px-2 py-0.5 rounded bg-[#F7F3EA] border border-[#E4D6B8] text-[#2B190B] text-[11px] font-semibold tabular-nums">${fmtInt(t.activeCount)} Trainer</span>
          </div>
          <div class="flex items-baseline justify-between gap-2">
            <span class="text-[22px] font-bold text-[#1F2937] tabular-nums leading-tight">${fmtHrs(t.jamMengajar)} <span class="text-xs font-normal text-[#6B7280]">jam ajar</span></span>
            <span class="text-[11px] text-[#6B7280] tabular-nums">${fmtInt(t.sesi)} sesi</span>
          </div>
          <div class="flex items-center justify-between gap-2 text-[11.5px] pt-1.5 border-t border-[#EFECE6] tabular-nums">
            <span class="text-[#6B7280]">Jam Peserta (Man-Hours)</span>
            <span class="font-semibold text-[#2B190B]">${fmtHrs(t.jamPeserta)} jam</span>
          </div>
          <div class="flex items-center justify-between gap-2 text-[11px] text-[#6B7280] tabular-nums">
            <span>Avg Score Evaluasi</span>
            <span class="font-semibold text-[#1F2937]">${t.avgRating != null ? '★ ' + t.avgRating.toFixed(2) + ' (' + fmtInt(t.evalCount) + ')' : '—'}</span>
          </div>
        </div>`,
        kpiDoneUndoneCard({
          label: 'Total Peserta Aktivitas Trainer',
          headline: `${fmtInt(t.total)} Peserta`,
          subRight: `${fmtInt(t.sesi)} sesi`,
          done: t.done, undone: t.undone, total: t.total,
          accent: CLR.done,
          foot: `Done ${fmtPct(t.pctDone, t.total > 0)} · Undone ${fmtPct(t.pctUndone, t.total > 0)} (Realisasi + HE + Log)`
        })
      ].join('');
    }

    // --- Grafik Tren Periode ---
    const trendTitle = model.mode === 'week'
      ? 'Tren Harian Peserta Pelatihan (Senin – Minggu · Done vs Undone)'
      : model.mode === 'month'
        ? 'Tren Mingguan Peserta Pelatihan dalam Bulan (Pekan 1 – 5 · Done vs Undone)'
        : 'Tren Bulanan Peserta Pelatihan (12 Bulan Terakhir · Done vs Undone)';
    setTxt('rpt-trend-title', trendTitle);
    setTxt('rpt-trend-sub', `Total periode: ${fmtInt(model.combinedParticipants.total)} peserta · Done ${fmtInt(model.combinedParticipants.done)} (${fmtPct(model.combinedParticipants.pct, model.combinedParticipants.total > 0)}) · Undone ${fmtInt(model.combinedParticipants.undone)}.`);
    const trendHost = document.getElementById('rpt-trend-chart');
    if (trendHost) trendHost.innerHTML = svgTrendStackedColumns(model.trendBuckets, model.mode);

    // -----------------------------------------------------------------------
    // BAGIAN 1: KEPATUHAN PELATIHAN
    // -----------------------------------------------------------------------
    const secComp = document.getElementById('rpt-sec-compliance');
    if (secComp) secComp.classList.toggle('hidden', !model.sections.compliance);
    if (model.sections.compliance) {
      const c = model.compliance;
      setTxt('rpt-comp-subtitle', `${c.scopeLabel} (${c.asOfLabel}) · ${fmtInt(c.mp)} personel internal + realisasi vs jadwal periode ${model.bounds.label}.`);
      setTxt('rpt-comp-badge', c.hasSchedule
        ? `Kepatuhan ${fmtPct(c.pct, c.target > 0)} · Jadwal ${fmtPct(c.schedPct, true)}`
        : `Kepatuhan ${fmtPct(c.pct, c.target > 0)} · Realisasi ${fmtPct(c.realPct, c.realTotal > 0)}`);

      const compKpi = document.getElementById('rpt-comp-kpis');
      if (compKpi) {
        compKpi.innerHTML = [
          miniTile('Target Wajib Matriks', fmtInt(c.target), `${fmtInt(c.mp)} personel · ${c.asOfLabel}`),
          miniTile('Matriks Done', fmtInt(c.done), fmtPct(c.pct, c.target > 0) + ' tercapai', 'text-[#15803D]'),
          miniTile('Matriks Undone', fmtInt(c.undone), fmtPct(c.target > 0 ? 100 - c.pct : 0, c.target > 0) + ' belum selesai', 'text-[#C83232]'),
          miniTile('Tambahan Periode', '+' + fmtInt(c.addedInPeriod), model.mode === 'all' ? 'Total bertanggal' : `${c.deltaPct >= 0 ? '+' : ''}${c.deltaPct.toFixed(1)}% di periode`, 'text-[#8A5F0F]'),
          c.hasSchedule
            ? miniTile('Realisasi vs Jadwal', `${fmtInt(c.schedDone)} / ${fmtInt(c.schedUndone)}`, `${fmtPct(c.schedPct, true)} dari ${fmtInt(c.schedTotal)} jadwal`)
            : miniTile('Realisasi Periode', `${fmtInt(c.realDone)} / ${fmtInt(c.realUndone)}`, `${fmtPct(c.realPct, c.realTotal > 0)} dari ${fmtInt(c.realTotal)} peserta`)
        ].join('');
      }

      const compDonut = document.getElementById('rpt-comp-donut');
      if (compDonut) {
        compDonut.innerHTML = svgDonutGroup([
          {
            title: 'Kepatuhan Matriks Wajib',
            sub: c.asOfLabel,
            unit: 'target',
            total: c.target, done: c.done, undone: c.undone, color: CLR.done
          },
          c.hasSchedule ? {
            title: 'Realisasi vs Jadwal Periode',
            sub: 'Terlaksana vs Terjadwal (Schedule)',
            unit: 'jadwal',
            total: c.schedTotal, done: c.schedDone, undone: c.schedUndone, color: CLR.done
          } : {
            title: 'Realisasi vs Jadwal Periode',
            sub: c.realTotal > 0 ? 'Tanpa data Schedule · berbasis peserta' : 'Belum ada jadwal di sheet Schedule',
            unit: 'peserta',
            total: c.realTotal, done: c.realDone, undone: c.realUndone, color: CLR.done
          }
        ]);
      }

      const compDeptChart = document.getElementById('rpt-comp-dept-chart');
      if (compDeptChart) {
        compDeptChart.innerHTML = svgHorizontalStackedBars(
          c.deptRows.filter(d => d.target > 0).map(d => ({ label: d.name, total: d.target, done: d.done, undone: d.undone })),
          { scale: 'percent', targetLine: 85, limit: 16, ariaLabel: 'Kepatuhan per Departemen', emptyText: 'Data kepatuhan per departemen belum tersedia.' }
        );
      }

      setTxt('rpt-comp-dept-count', `${fmtInt(c.deptRows.length)} departemen · ${c.asOfLabel}`);
      const dBody = document.getElementById('rpt-comp-dept-tbody');
      const dFoot = document.getElementById('rpt-comp-dept-tfoot');
      if (dBody) {
        dBody.innerHTML = c.deptRows.length
          ? c.deptRows.map(d => `<tr>
              <td class="py-1.5 px-2.5 font-semibold">${esc(d.name)}</td>
              <td class="py-1.5 px-2 text-right tabular-nums text-[#4B5563]">${fmtInt(d.mp)}</td>
              <td class="py-1.5 px-2 text-right tabular-nums font-medium">${fmtInt(d.target)}</td>
              <td class="py-1.5 px-2 text-right tabular-nums font-bold text-[#15803D]">${fmtInt(d.done)}</td>
              <td class="py-1.5 px-2 text-right tabular-nums font-bold text-[#C83232]">${fmtInt(d.undone)}</td>
              <td class="py-1.5 px-2.5 text-right">${pctPill(d.pct, d.target > 0)}</td>
            </tr>`).join('')
          : '<tr><td colspan="6" class="py-5 text-center text-[#4B5563]">Belum ada data kepatuhan departemen.</td></tr>';
      }
      if (dFoot) {
        dFoot.innerHTML = c.deptRows.length ? `<tr>
          <td class="py-2 px-2.5">Total Keseluruhan</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(c.mp)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(c.target)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(c.done)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(c.undone)}</td>
          <td class="py-2 px-2.5 text-right tabular-nums">${fmtPct(c.pct, c.target > 0)}</td>
        </tr>` : '';
      }

      setTxt('rpt-comp-topic-count', `${fmtInt(c.topicRows.length)} topik`);
      const tBody = document.getElementById('rpt-comp-topic-tbody');
      const tFoot = document.getElementById('rpt-comp-topic-tfoot');
      const topTopics = c.topicRows.slice(0, 12);
      if (tBody) {
        tBody.innerHTML = topTopics.length
          ? topTopics.map(tp => `<tr>
              <td class="py-1.5 px-2.5 font-semibold max-w-[230px] truncate" title="${esc(tp.label)}">${esc(tp.label)}</td>
              <td class="py-1.5 px-2 text-right tabular-nums font-medium">${fmtInt(tp.total)}</td>
              <td class="py-1.5 px-2 text-right tabular-nums font-bold text-[#15803D]">${fmtInt(tp.done)}</td>
              <td class="py-1.5 px-2 text-right tabular-nums font-bold text-[#C83232]">${fmtInt(tp.undone)}</td>
              <td class="py-1.5 px-2 text-right">${pctPill(tp.pct, tp.total > 0)}</td>
              <td class="py-1.5 px-2 text-right tabular-nums font-semibold text-[#374151]">${fmtHrs(tp.manHours)} j</td>
              <td class="py-1.5 px-2.5 text-right">${evalScoreChip(tp.avgScore, tp.evalCount, true)}</td>
            </tr>`).join('') + (c.topicRows.length > 12 ? `<tr><td colspan="7" class="py-1.5 px-2.5 text-[11px] font-medium text-[#4B5563] bg-[#FBF6EA]">Menampilkan 12 dari ${fmtInt(c.topicRows.length)} topik teratas. Seluruh topik tersedia di ekspor Excel.</td></tr>` : '')
          : '<tr><td colspan="7" class="py-5 text-center text-[#4B5563]">Tidak ada realisasi pelatihan tercatat pada periode ini.</td></tr>';
      }
      if (tFoot) {
        tFoot.innerHTML = c.topicRows.length ? `<tr>
          <td class="py-2 px-2.5">Total Periode</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(c.realTotal)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(c.realDone)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(c.realUndone)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtPct(c.realPct, c.realTotal > 0)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtHrs(c.realManHours)} j</td>
          <td class="py-2 px-2.5 text-right tabular-nums">${c.realAvgScore != null ? '★ ' + c.realAvgScore.toFixed(2) : '—'}</td>
        </tr>` : '';
      }

      // Tabel Baru 1A: Progress Safety Mandatory — Kontraktor Eksternal per Bulan (Tahun Aktif)
      const ext = c.externalSafetyMonthly;
      const extTot = ext.totals;
      setTxt('rpt-comp-ext-title', `Progress Safety Mandatory — Kontraktor Eksternal (${ext.year})`);
      setTxt(
        'rpt-comp-ext-sub',
        `Luar manpowerInternal · ${fmtInt(extTot.total)} peserta · ${fmtInt(extTot.companyCount)} mitra`
      );
      const extBody = document.getElementById('rpt-comp-ext-tbody');
      const extFoot = document.getElementById('rpt-comp-ext-tfoot');
      if (extBody) {
        extBody.innerHTML = ext.months.map(m => {
          const rowCls = m.isCurrentMonth ? ' style="background:#FBF6EA!important"' : '';
          const compTip = m.companyList.length
            ? `Perusahaan/Mitra: ${m.companyList.join(', ')}`
            : (m.total > 0 ? 'Kolom company belum terisi pada baris sumber' : 'Tidak ada peserta kontraktor eksternal pada bulan ini');
          const mitraCell = m.companyCount > 0
            ? `<span class="font-semibold text-[#2B190B]" title="${esc(compTip)}">${fmtInt(m.companyCount)}</span>`
            : `<span class="text-[#9CA3AF]" title="${esc(compTip)}">${m.total > 0 ? '—' : '0'}</span>`;
          return `<tr${rowCls}>
            <td class="py-1.5 px-2.5 font-semibold">${esc(m.label)}${m.isCurrentMonth ? ' <span class="text-[10px] font-semibold text-[#8A5F0F]">(Aktif)</span>' : ''}</td>
            <td class="py-1.5 px-2 text-right tabular-nums font-medium">${fmtInt(m.total)}</td>
            <td class="py-1.5 px-2 text-right tabular-nums font-bold ${m.done > 0 ? 'text-[#15803D]' : 'text-[#9CA3AF]'}">${fmtInt(m.done)}</td>
            <td class="py-1.5 px-2 text-right tabular-nums font-bold ${m.undone > 0 ? 'text-[#C83232]' : 'text-[#9CA3AF]'}">${fmtInt(m.undone)}</td>
            <td class="py-1.5 px-2 text-right">${pctPill(m.pct, m.total > 0)}</td>
            <td class="py-1.5 px-2.5 text-right tabular-nums">${mitraCell}</td>
          </tr>`;
        }).join('');
      }
      if (extFoot) {
        const yearCompTip = extTot.companyList.length
          ? `Total ${extTot.companyCount} Perusahaan/Mitra unik: ${extTot.companyList.join(', ')}`
          : 'Kolom company belum terisi';
        extFoot.innerHTML = `<tr>
          <td class="py-2 px-2.5">Total Tahun ${esc(ext.year)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(extTot.total)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(extTot.done)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(extTot.undone)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtPct(extTot.pct, extTot.total > 0)}</td>
          <td class="py-2 px-2.5 text-right tabular-nums" title="${esc(yearCompTip)}">${extTot.companyCount > 0 ? fmtInt(extTot.companyCount) + ' mitra' : '—'}</td>
        </tr>`;
      }

      // Tabel Baru 1B: Cakupan Program Training (Safety Mandatory, Training HE & Training Non-HE: Processing, OPP, CDP, Lainnya)
      const scopes = c.programScopes || [];
      const nonHeRows = scopes.filter(s => s.groupTag === 'Non-HE');
      const nonHeTot = nonHeRows.reduce((a, s) => { a.total += s.total; a.done += s.done; a.undone += s.undone; a.hours += s.hours; return a; }, { total: 0, done: 0, undone: 0, hours: 0 });
      const scopeGrand = scopes.reduce((a, s) => { a.total += s.total; a.done += s.done; a.undone += s.undone; a.hours += s.hours; return a; }, { total: 0, done: 0, undone: 0, hours: 0 });
      setTxt('rpt-comp-scope-count', `Periode ${model.bounds.label} · Non-HE: ${fmtInt(nonHeTot.total)} peserta`);
      const scopeBody = document.getElementById('rpt-comp-scope-tbody');
      const scopeFoot = document.getElementById('rpt-comp-scope-tfoot');
      if (scopeBody) {
        scopeBody.innerHTML = scopes.map(s => {
          const tagCls = s.groupTag === 'Mandatory'
            ? 'bg-[#ECFDF5] text-[#065F46] border-[#BBF7D0]'
            : s.groupTag === 'HE'
              ? 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
              : 'bg-[#F3F1EC] text-[#2B190B] border-[#DDD8CE]';
          return `<tr class="align-top">
            <td class="py-2 px-2.5 whitespace-nowrap">
              <div class="font-semibold text-[#1F2937]">${esc(s.title)}</div>
              <span class="inline-flex mt-0.5 px-1.5 py-0.5 rounded border text-[10px] font-semibold ${tagCls}">${esc(s.groupTag)}</span>
            </td>
            <td class="py-2 px-2 text-[11px] text-[#4B5563] leading-snug max-w-[290px]" title="${esc(s.detail)}">${esc(s.detail)}</td>
            <td class="py-2 px-2 text-right tabular-nums font-medium">${fmtInt(s.total)}</td>
            <td class="py-2 px-2 text-right tabular-nums font-bold ${s.done > 0 ? 'text-[#15803D]' : 'text-[#9CA3AF]'}">${fmtInt(s.done)}</td>
            <td class="py-2 px-2 text-right tabular-nums font-bold ${s.undone > 0 ? 'text-[#C83232]' : 'text-[#9CA3AF]'}">${fmtInt(s.undone)}</td>
            <td class="py-2 px-2 text-right">${pctPill(s.pct, s.total > 0)}</td>
            <td class="py-2 px-2.5 text-right tabular-nums font-semibold text-[#374151]">${fmtHrs(s.hours)} j</td>
          </tr>`;
        }).join('');
      }
      if (scopeFoot) {
        scopeFoot.innerHTML = `<tr>
          <td class="py-1.5 px-2.5" colspan="2">Subtotal Training Non-HE (Processing, OPP, CDP &amp; Lainnya)</td>
          <td class="py-1.5 px-2 text-right tabular-nums">${fmtInt(nonHeTot.total)}</td>
          <td class="py-1.5 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(nonHeTot.done)}</td>
          <td class="py-1.5 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(nonHeTot.undone)}</td>
          <td class="py-1.5 px-2 text-right tabular-nums">${fmtPct(calcPct(nonHeTot.done, nonHeTot.total), nonHeTot.total > 0)}</td>
          <td class="py-1.5 px-2.5 text-right tabular-nums">${fmtHrs(nonHeTot.hours)} j</td>
        </tr>
        <tr>
          <td class="py-2 px-2.5" colspan="2">Total Seluruh Cakupan Program Periode</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(scopeGrand.total)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(scopeGrand.done)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(scopeGrand.undone)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtPct(calcPct(scopeGrand.done, scopeGrand.total), scopeGrand.total > 0)}</td>
          <td class="py-2 px-2.5 text-right tabular-nums">${fmtHrs(scopeGrand.hours)} j</td>
        </tr>`;
      }
    }

    // -----------------------------------------------------------------------
    // BAGIAN 2: OPERATOR & ARMADA
    // -----------------------------------------------------------------------
    const secOp = document.getElementById('rpt-sec-operator');
    if (secOp) secOp.classList.toggle('hidden', !model.sections.operator);
    if (model.sections.operator) {
      const o = model.operator;
      setTxt('rpt-op-subtitle', `Mode filter: ${o.heModeLabel} · ${fmtInt(o.unitCount)} jenis unit armada tercatat.`);
      setTxt('rpt-op-badge', `Refresh ${fmtPct(o.refAll.pct, o.refAll.total > 0)} · KIMPER ${fmtPct(o.asHe.pct, o.asHe.total > 0)}`);

      const opKpi = document.getElementById('rpt-op-kpis');
      if (opKpi) {
        opKpi.innerHTML = [
          miniTile('Refresh Done / Undone', `${fmtInt(o.refAll.done)} / ${fmtInt(o.refAll.undone)}`, `${fmtPct(o.refAll.pct, o.refAll.total > 0)} dari ${fmtInt(o.refAll.total)} operator`, 'text-[#15803D]'),
          miniTile('Refresh Periode Ini', fmtInt(o.refInPeriod.done) + ' selesai', `${fmtInt(o.refInPeriod.undone)} belum · Total ${fmtInt(o.refInPeriod.total)}`),
          miniTile('Training HE', `${fmtInt(o.trHe.done)} / ${fmtInt(o.trHe.undone)}`, `${fmtPct(o.trHe.pct, o.trHe.total > 0)} · ${fmtHrs(o.trHe.hours)} jam`),
          miniTile('Assessment HE / KIMPER', `${fmtInt(o.asHe.done)} / ${fmtInt(o.asHe.undone)}`, `${fmtPct(o.asHe.pct, o.asHe.total > 0)} kompeten (${fmtInt(o.asHe.total)} total)`),
          miniTile('Total Unit Armada', fmtInt(o.unitCount) + ' Unit', `Jam HE: ${fmtHrs(o.catTotals.hours)} jam`)
        ].join('');
      }

      const opDonut = document.getElementById('rpt-op-donut');
      if (opDonut) {
        opDonut.innerHTML = svgDonutGroup([
          { title: 'Refresh Mining', total: o.refMining.total, done: o.refMining.done, undone: o.refMining.undone, color: CLR.done },
          { title: 'Refresh Processing', total: o.refProcessing.total, done: o.refProcessing.done, undone: o.refProcessing.undone, color: CLR.done },
          { title: 'Assessment HE', total: o.asHe.total, done: o.asHe.done, undone: o.asHe.undone, color: CLR.done }
        ]);
      }

      const opFleet = document.getElementById('rpt-op-fleet-chart');
      if (opFleet) {
        opFleet.innerHTML = svgHorizontalStackedBars(
          o.unitRows.slice(0, 10).map(u => ({ label: u.unit, total: u.total, done: u.done, undone: u.undone })),
          { scale: 'count', limit: 10, ariaLabel: 'Top 10 Unit Armada All Done vs Undone', emptyText: 'Belum ada data unit armada pada filter ini.' }
        );
      }

      // Chart Baru: Unit Armada Khusus Mining & Khusus Processing (horizontal stacked bar identik)
      setTxt(
        'rpt-op-fleet-mining-sub',
        `Di balik Refresh Mining: ${fmtPct(o.refMining.pct, o.refMining.total > 0)} (${fmtInt(o.refMining.done)}/${fmtInt(o.refMining.total)} operator · ${fmtInt(o.miningUnitRows.length)} unit)`
      );
      const opFleetMining = document.getElementById('rpt-op-fleet-mining-chart');
      if (opFleetMining) {
        opFleetMining.innerHTML = svgHorizontalStackedBars(
          o.miningUnitRows.slice(0, 10).map(u => ({ label: u.unit, total: u.total, done: u.done, undone: u.undone })),
          { scale: 'count', limit: 10, ariaLabel: 'Top 10 Unit Armada Mining Done vs Undone', emptyText: 'Belum ada data unit armada Mining pada filter ini.' }
        );
      }

      setTxt(
        'rpt-op-fleet-processing-sub',
        `Di balik Refresh Processing: ${fmtPct(o.refProcessing.pct, o.refProcessing.total > 0)} (${fmtInt(o.refProcessing.done)}/${fmtInt(o.refProcessing.total)} operator · ${fmtInt(o.processingUnitRows.length)} unit)`
      );
      const opFleetProc = document.getElementById('rpt-op-fleet-processing-chart');
      if (opFleetProc) {
        opFleetProc.innerHTML = svgHorizontalStackedBars(
          o.processingUnitRows.slice(0, 10).map(u => ({ label: u.unit, total: u.total, done: u.done, undone: u.undone })),
          { scale: 'count', limit: 10, ariaLabel: 'Top 10 Unit Armada Processing Done vs Undone', emptyText: 'Belum ada data unit armada Processing pada filter ini.' }
        );
      }

      const catBody = document.getElementById('rpt-op-cat-tbody');
      const catFoot = document.getElementById('rpt-op-cat-tfoot');
      if (catBody) {
        catBody.innerHTML = o.categoryRows.map(c => `<tr>
          <td class="py-1.5 px-2.5 font-semibold">${esc(c.label)}</td>
          <td class="py-1.5 px-2 text-right tabular-nums font-medium">${fmtInt(c.total)}</td>
          <td class="py-1.5 px-2 text-right tabular-nums font-bold text-[#15803D]">${fmtInt(c.done)}</td>
          <td class="py-1.5 px-2 text-right tabular-nums font-bold text-[#C83232]">${fmtInt(c.undone)}</td>
          <td class="py-1.5 px-2 text-right">${pctPill(c.pct, c.total > 0)}</td>
          <td class="py-1.5 px-2.5 text-right tabular-nums font-semibold text-[#374151]">${fmtHrs(c.hours)} j</td>
        </tr>`).join('');
      }
      if (catFoot) {
        catFoot.innerHTML = `<tr>
          <td class="py-2 px-2.5">Total Operator &amp; HE</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(o.catTotals.total)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(o.catTotals.done)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(o.catTotals.undone)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtPct(o.catTotals.pct, o.catTotals.total > 0)}</td>
          <td class="py-2 px-2.5 text-right tabular-nums">${fmtHrs(o.catTotals.hours)} j</td>
        </tr>`;
      }

      setTxt('rpt-op-unit-count', `${fmtInt(o.unitRows.length)} unit`);
      const uBody = document.getElementById('rpt-op-unit-tbody');
      const uFoot = document.getElementById('rpt-op-unit-tfoot');
      const topUnits = o.unitRows.slice(0, 12);
      const uTotals = o.unitRows.reduce((a, u) => { a.total += u.total; a.done += u.done; a.undone += u.undone; return a; }, { total: 0, done: 0, undone: 0 });
      if (uBody) {
        uBody.innerHTML = topUnits.length
          ? topUnits.map(u => `<tr>
              <td class="py-1.5 px-2.5 font-semibold">${esc(u.unit)}</td>
              <td class="py-1.5 px-2 text-[#4B5563] font-medium">${esc(u.area)}</td>
              <td class="py-1.5 px-2 text-right tabular-nums font-medium">${fmtInt(u.total)}</td>
              <td class="py-1.5 px-2 text-right tabular-nums font-bold text-[#15803D]">${fmtInt(u.done)}</td>
              <td class="py-1.5 px-2 text-right tabular-nums font-bold text-[#C83232]">${fmtInt(u.undone)}</td>
              <td class="py-1.5 px-2.5 text-right">${pctPill(u.pct, u.total > 0)}</td>
            </tr>`).join('') + (o.unitRows.length > 12 ? `<tr><td colspan="6" class="py-1.5 px-2.5 text-[11px] font-medium text-[#4B5563] bg-[#FBF6EA]">Menampilkan 12 dari ${fmtInt(o.unitRows.length)} unit teratas. Semua unit tersedia di Excel.</td></tr>` : '')
          : '<tr><td colspan="6" class="py-5 text-center text-[#4B5563]">Belum ada data unit armada pada periode ini.</td></tr>';
      }
      if (uFoot) {
        uFoot.innerHTML = o.unitRows.length ? `<tr>
          <td class="py-2 px-2.5" colspan="2">Total Seluruh Unit</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(uTotals.total)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(uTotals.done)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(uTotals.undone)}</td>
          <td class="py-2 px-2.5 text-right tabular-nums">${fmtPct(calcPct(uTotals.done, uTotals.total), uTotals.total > 0)}</td>
        </tr>` : '';
      }

      // Helper render Tabel Unit Terpisah (Mining & Processing) dengan kolom Avg Nilai/Skor
      const renderAreaUnitTable = (rows, areaName, countId, tbodyId, tfootId) => {
        setTxt(countId, `${fmtInt(rows.length)} unit · ${areaName}`);
        const tbody = document.getElementById(tbodyId);
        const tfoot = document.getElementById(tfootId);
        const totals = rows.reduce((a, u) => {
          a.total += u.total; a.done += u.done; a.undone += u.undone;
          if (u.avgScore != null && u.scoreCount > 0) { a.scoreSum += u.avgScore * u.scoreCount; a.scoreCount += u.scoreCount; }
          return a;
        }, { total: 0, done: 0, undone: 0, scoreSum: 0, scoreCount: 0 });
        const totalAvgScore = totals.scoreCount > 0 ? totals.scoreSum / totals.scoreCount : null;
        if (tbody) {
          tbody.innerHTML = rows.length
            ? rows.map(u => `<tr>
                <td class="py-1.5 px-2.5 font-semibold">${esc(u.unit)}</td>
                <td class="py-1.5 px-2 text-right tabular-nums font-medium">${fmtInt(u.total)}</td>
                <td class="py-1.5 px-2 text-right tabular-nums font-bold text-[#15803D]">${fmtInt(u.done)}</td>
                <td class="py-1.5 px-2 text-right tabular-nums font-bold text-[#C83232]">${fmtInt(u.undone)}</td>
                <td class="py-1.5 px-2 text-right">${pctPill(u.pct, u.total > 0)}</td>
                <td class="py-1.5 px-2.5 text-right tabular-nums ${scoreToneClass(u.avgScore)}" title="${u.scoreCount ? fmtInt(u.scoreCount) + ' data nilai' : 'Kolom nilai belum tersedia di data sumber'}">${fmtScore(u.avgScore)}</td>
              </tr>`).join('')
            : `<tr><td colspan="6" class="py-5 text-center text-[#4B5563]">Belum ada data unit ${esc(areaName)} pada filter ini.</td></tr>`;
        }
        if (tfoot) {
          tfoot.innerHTML = rows.length ? `<tr>
            <td class="py-2 px-2.5">Total ${esc(areaName)}</td>
            <td class="py-2 px-2 text-right tabular-nums">${fmtInt(totals.total)}</td>
            <td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(totals.done)}</td>
            <td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(totals.undone)}</td>
            <td class="py-2 px-2 text-right tabular-nums">${fmtPct(calcPct(totals.done, totals.total), totals.total > 0)}</td>
            <td class="py-2 px-2.5 text-right tabular-nums ${scoreToneClass(totalAvgScore)}">${fmtScore(totalAvgScore)}</td>
          </tr>` : '';
        }
      };

      renderAreaUnitTable(o.miningUnitRows, 'Mining', 'rpt-op-unit-mining-count', 'rpt-op-unit-mining-tbody', 'rpt-op-unit-mining-tfoot');
      renderAreaUnitTable(o.processingUnitRows, 'Processing', 'rpt-op-unit-processing-count', 'rpt-op-unit-processing-tbody', 'rpt-op-unit-processing-tfoot');

      // Tabel Baru: Rincian Training HE (Unit Alat Berat & Pelatihan yang Diikuti)
      const heRows = o.heDetailRows || [];
      setTxt('rpt-op-he-detail-count', `${fmtInt(heRows.length)} unit alat berat · ${o.heModeLabel}`);
      const heBody = document.getElementById('rpt-op-he-detail-tbody');
      const heFoot = document.getElementById('rpt-op-he-detail-tfoot');
      const heTot = heRows.reduce((a, u) => {
        a.total += u.total; a.done += u.done; a.undone += u.undone; a.hours += u.hours;
        if (u.avgScore != null && u.scoreCount > 0) { a.scoreSum += u.avgScore * u.scoreCount; a.scoreCount += u.scoreCount; }
        return a;
      }, { total: 0, done: 0, undone: 0, hours: 0, scoreSum: 0, scoreCount: 0 });
      const heAvgScore = heTot.scoreCount > 0 ? heTot.scoreSum / heTot.scoreCount : null;
      if (heBody) {
        const visibleHe = heRows.slice(0, 18);
        heBody.innerHTML = visibleHe.length
          ? visibleHe.map(u => {
              const badges = u.trainings.slice(0, 5).map(trItem =>
                `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#F7F5F0] border border-[#E6E2DA] text-[10.5px] text-[#2B190B] mr-1 mb-1">
                  <span class="font-semibold">${esc(trItem.label)}</span>
                  <span class="text-[#6B7280] tabular-nums">(${fmtInt(trItem.done)}/${fmtInt(trItem.total)})</span>
                </span>`
              ).join('') + (u.trainings.length > 5 ? `<span class="text-[10.5px] text-[#8A5F0F] font-medium">+${fmtInt(u.trainings.length - 5)} lainnya</span>` : '');
              return `<tr class="align-top">
                <td class="py-1.5 px-2.5 font-semibold whitespace-nowrap">${esc(u.unit)}</td>
                <td class="py-1.5 px-2 text-[#4B5563] font-medium whitespace-nowrap">${esc(u.area)}</td>
                <td class="py-1.5 px-2.5 leading-snug">${badges}</td>
                <td class="py-1.5 px-2 text-right tabular-nums font-medium">${fmtInt(u.total)}</td>
                <td class="py-1.5 px-2 text-right tabular-nums font-bold text-[#15803D]">${fmtInt(u.done)}</td>
                <td class="py-1.5 px-2 text-right tabular-nums font-bold text-[#C83232]">${fmtInt(u.undone)}</td>
                <td class="py-1.5 px-2 text-right">${pctPill(u.pct, u.total > 0)}</td>
                <td class="py-1.5 px-2 text-right tabular-nums font-semibold text-[#374151]">${fmtHrs(u.hours)} j</td>
                <td class="py-1.5 px-2.5 text-right tabular-nums ${scoreToneClass(u.avgScore)}">${fmtScore(u.avgScore)}</td>
              </tr>`;
            }).join('') + (heRows.length > 18 ? `<tr><td colspan="9" class="py-1.5 px-2.5 text-[11px] font-medium text-[#4B5563] bg-[#FBF6EA]">Menampilkan 18 dari ${fmtInt(heRows.length)} unit alat berat teratas. Daftar lengkap tersedia di ekspor Excel.</td></tr>` : '')
          : '<tr><td colspan="9" class="py-5 text-center text-[#4B5563]">Belum ada rincian training HE tercatat pada filter ini.</td></tr>';
      }
      if (heFoot) {
        heFoot.innerHTML = heRows.length ? `<tr>
          <td class="py-2 px-2.5" colspan="3">Total Rincian HE (${fmtInt(heRows.length)} Unit Alat Berat)</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(heTot.total)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(heTot.done)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(heTot.undone)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtPct(calcPct(heTot.done, heTot.total), heTot.total > 0)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtHrs(heTot.hours)} j</td>
          <td class="py-2 px-2.5 text-right tabular-nums ${scoreToneClass(heAvgScore)}">${fmtScore(heAvgScore)}</td>
        </tr>` : '';
      }
    }

    // -----------------------------------------------------------------------
    // BAGIAN 3: AKTIVITAS TRAINER
    // -----------------------------------------------------------------------
    const secTr = document.getElementById('rpt-sec-trainer');
    if (secTr) secTr.classList.toggle('hidden', !model.sections.trainer);
    if (model.sections.trainer) {
      const tr = model.trainer;
      const vt = tr.viewTotals;
      setTxt('rpt-tr-subtitle', `Gabungan Realisasi Training, Instruktur HE & Log Aktivitas Trainer (tanpa hitung ganda) · Periode ${model.bounds.label}.`);
      setTxt('rpt-tr-badge', `${fmtInt(vt.activeCount)} Trainer · ${fmtHrs(vt.jamMengajar)} Jam Ajar`);

      const trKpi = document.getElementById('rpt-tr-kpis');
      if (trKpi) {
        trKpi.innerHTML = [
          miniTile('Trainer Aktif', fmtInt(vt.activeCount), `${fmtInt(tr.allTotals.activeCount)} semua kelompok`),
          miniTile('Total Sesi', fmtInt(vt.sesi), 'Sesi unik terlaksana'),
          miniTile('Jam Mengajar', fmtHrs(vt.jamMengajar) + ' jam', 'Total durasi sesi', 'text-[#8A5F0F]'),
          miniTile('Jam Peserta', fmtHrs(vt.jamPeserta) + ' jam', 'Man-hours peserta Done'),
          miniTile('Peserta Done', fmtInt(vt.done), fmtPct(vt.pctDone, vt.total > 0) + ' dari ' + fmtInt(vt.total), 'text-[#15803D]'),
          miniTile('Peserta Undone', fmtInt(vt.undone), fmtPct(vt.pctUndone, vt.total > 0) + ' belum selesai', 'text-[#C83232]')
        ].join('');
      }

      // Chart Jam Mengajar: HANYA Trainer L&D (Lnd_Trainer_List -> isRoster === true); Non-L&D dikecualikan
      const lndTot = tr.lndHoursTotals;
      const rSrc = tr.rosterMeta ? tr.rosterMeta.sourceLabel : 'Lnd_Trainer_List';
      const catTag = tr.activeCategoryLabel ? ` · Kategori: ${tr.activeCategoryLabel}` : '';
      setTxt(
        'rpt-tr-hours-sub',
        `Khusus Trainer L&D (${rSrc}${catTag}) · Total ${fmtHrs(lndTot.jamMengajar)} jam ajar · ${fmtHrs(lndTot.jamPeserta)} jam peserta`
          + (tr.excludedNonLndCount > 0 ? ` · ${fmtInt(tr.excludedNonLndCount)} non-L&D dikecualikan` : '')
      );
      const hoursChart = document.getElementById('rpt-tr-hours-chart');
      if (hoursChart) hoursChart.innerHTML = svgTrainerHoursBars(tr.lndHoursList);

      const partChart = document.getElementById('rpt-tr-part-chart');
      if (partChart) {
        const byPart = tr.viewList.slice().sort((a, b) => b.total - a.total || b.done - a.done).slice(0, 10);
        partChart.innerHTML = svgHorizontalStackedBars(
          byPart.map(t => ({ label: t.name, total: t.total, done: t.done, undone: t.undone })),
          { scale: 'count', limit: 10, ariaLabel: 'Top 10 Trainer Peserta Done vs Undone', emptyText: 'Belum ada peserta tercatat pada periode ini.' }
        );
      }

      // Chart Baru: Rata-rata Rating Evaluasi Trainer L&D (Weighted Average, khusus Lnd_Trainer_List)
      const exclEvalNote = tr.excludedNonLndRatingCount > 0 ? `, ${fmtInt(tr.excludedNonLndRatingCount)} non-L&D` : '';
      setTxt(
        'rpt-tr-rating-sub',
        tr.ratingList.length > 0 && tr.ratingOverallAvg != null
          ? `Khusus Trainer L&D (${rSrc}${catTag}) · Weighted Avg: ★ ${tr.ratingOverallAvg.toFixed(2)} (${fmtInt(tr.ratingRespTotal)} resp · ${fmtInt(tr.ratingList.length)} trainer; sesi "Belum ada eval"${exclEvalNote} dikecualikan)`
          : `Khusus Trainer L&D (${rSrc}${catTag}) · Weighted average dari trainingEvaluation (sesi "Belum ada eval"${exclEvalNote} dikecualikan)`
      );
      const ratingChart = document.getElementById('rpt-tr-rating-chart');
      if (ratingChart) ratingChart.innerHTML = svgTrainerRatingBars(tr.ratingList, tr.ratingOverallAvg);

      setTxt('rpt-tr-table-count', `${fmtInt(tr.viewList.length)} trainer`);
      const trBody = document.getElementById('rpt-tr-tbody');
      const trFoot = document.getElementById('rpt-tr-tfoot');
      if (trBody) {
        const renderTrainingsCell = t => {
          if (!t.trainings || !t.trainings.length) return '<span class="text-[#9CA3AF]">—</span>';
          const visible = t.trainings.slice(0, 6);
          const rowsHtml = visible.map(item => {
            const meta = !item.evalOnly
              ? `<span class="text-[10.5px] text-[#4B5563] tabular-nums">(${fmtInt(item.total)} peserta${item.hours > 0 ? ' · ' + fmtHrs(item.hours) + 'j' : ''})</span>`
              : `<span class="text-[10.5px] text-[#4B5563]">(evaluasi)</span>`;
            const scoreBadge = item.avgScore != null
              ? evalScoreChip(item.avgScore, item.evalCount, true)
              : '<span class="text-[10.5px] text-[#9CA3AF] shrink-0">Belum ada eval</span>';
            return `<div class="flex items-center justify-between gap-2 py-0.5">
              <div class="min-w-0 leading-snug">
                <span class="font-semibold text-[#111827]">${esc(item.label)}</span> ${meta}
              </div>
              ${scoreBadge}
            </div>`;
          }).join('');
          const more = t.trainings.length > 6
            ? `<div class="text-[10.5px] font-medium text-[#8A5F0F] pt-0.5">+${fmtInt(t.trainings.length - 6)} pelatihan lainnya (lengkap di Excel)</div>`
            : '';
          return `<div class="flex flex-col divide-y divide-[#EFECE6] min-w-[260px]">${rowsHtml}${more}</div>`;
        };

        trBody.innerHTML = tr.viewList.length
          ? tr.viewList.map((t, i) => `<tr class="align-top">
              <td class="py-2 px-2 text-center tabular-nums font-bold text-[#4B5563]">${i + 1}</td>
              <td class="py-2 px-2.5">
                <div class="font-bold text-[#111827]">${esc(t.name)}</div>
                <div class="text-[10.5px] font-medium text-[#4B5563] mt-0.5">${esc(t.group)}</div>
                <div class="text-[10px] text-[#6B7280]">${t.id ? esc(t.id) + ' · ' : ''}${esc(t.sourcesLabel)}</div>
              </td>
              <td class="py-2 px-2.5">${renderTrainingsCell(t)}</td>
              <td class="py-2 px-2 text-right tabular-nums font-medium">${fmtInt(t.sesi)}</td>
              <td class="py-2 px-2 text-right tabular-nums font-semibold text-[#8A5F0F]">${fmtHrs(t.jamMengajar)} j</td>
              <td class="py-2 px-2 text-right tabular-nums text-[#374151]">${fmtHrs(t.jamPeserta)} j</td>
              <td class="py-2 px-2 text-right tabular-nums font-semibold">${fmtInt(t.total)}</td>
              <td class="py-2 px-2 text-right tabular-nums font-semibold text-[#15803D]">${fmtInt(t.done)}</td>
              <td class="py-2 px-2 text-right tabular-nums font-semibold text-[#C83232]">${fmtInt(t.undone)}</td>
              <td class="py-2 px-2 text-right">${pctPill(t.pctDone, t.total > 0)}</td>
              <td class="py-2 px-2.5 text-right">${evalScoreChip(t.avgRating, t.evalCount, false)}</td>
            </tr>`).join('')
          : '<tr><td colspan="11" class="py-6 text-center text-[#4B5563]">Tidak ada aktivitas trainer pada periode &amp; filter terpilih.</td></tr>';
      }
      if (trFoot) {
        trFoot.innerHTML = tr.viewList.length ? `<tr>
          <td class="py-2 px-2.5" colspan="3">Total Aktivitas Trainer (${fmtInt(vt.activeCount)} Trainer)</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(vt.sesi)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F]">${fmtHrs(vt.jamMengajar)} j</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtHrs(vt.jamPeserta)} j</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(vt.total)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(vt.done)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(vt.undone)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtPct(vt.pctDone, vt.total > 0)}</td>
          <td class="py-2 px-2.5 text-right tabular-nums">${vt.avgRating != null ? '★ ' + vt.avgRating.toFixed(2) + (vt.evalCount ? ' (' + fmtInt(vt.evalCount) + ')' : '') : '—'}</td>
        </tr>` : '';
      }
    }
  }

  // =========================================================================
  // 5. EKSPOR MULTI-FORMAT: PDF, EXCEL MULTI-SHEET (.xls), CSV, SALIN TEKS
  // =========================================================================
  function notify(msg, type) {
    if (typeof showToastNotification === 'function') showToastNotification(msg);
    else if (typeof showToast === 'function') showToast(msg, type || 'success');
  }

  function downloadBlob(content, mime, filename) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function xmlEsc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function safeSheetName(name) {
    return String(name || 'Sheet').replace(/[\[\]\*\?\/\\:]/g, ' ').trim().slice(0, 31) || 'Sheet';
  }

  function buildExcelWorkbookXml(model) {
    const cell = (val, style, forceStr) => {
      if (!forceStr && typeof val === 'number' && Number.isFinite(val)) {
        return `<Cell${style ? ` ss:StyleID="${style}"` : ''}><Data ss:Type="Number">${val}</Data></Cell>`;
      }
      return `<Cell${style ? ` ss:StyleID="${style}"` : ''}><Data ss:Type="String">${xmlEsc(val == null ? '' : val)}</Data></Cell>`;
    };
    const rowXml = (cells, style) => `<Row>${cells.map(c => (typeof c === 'object' && c !== null && 'v' in c) ? cell(c.v, c.s || style, c.str) : cell(c, style)).join('')}</Row>`;
    const wsXml = (name, colWidths, rows) => {
      const cols = (colWidths || []).map(w => `<Column ss:AutoFitWidth="0" ss:Width="${w}"/>`).join('');
      return `<Worksheet ss:Name="${xmlEsc(safeSheetName(name))}"><Table>${cols}${rows.join('')}</Table></Worksheet>`;
    };

    const sheets = [];
    const c = model.compliance, o = model.operator, tr = model.trainer;
    const round1 = n => Math.round(Number(n || 0) * 10) / 10;

    // Sheet 1: Ringkasan Eksekutif
    const s1 = [
      rowXml([{ v: model.bounds.title + ' — Pani Gold Project', s: 'title' }]),
      rowXml([{ v: 'Periode: ' + model.bounds.label, s: 'sub' }]),
      rowXml([{ v: 'Dicetak: ' + model.generatedAt.toLocaleString('id-ID'), s: 'sub' }]),
      rowXml([]),
      rowXml(['Pilar / Metrik', 'Total', 'Done', 'Undone', '% Done', '% Undone', 'Jam / Keterangan'], 'hdr'),
      rowXml(['Kepatuhan Matriks (' + c.scopeLabel + ' · ' + c.asOfLabel + ')', c.target, c.done, c.undone, round1(c.pct), round1(c.target > 0 ? 100 - c.pct : 0), `+${c.addedInPeriod} selesai di periode`]),
      ...(c.hasSchedule ? [rowXml(['Realisasi vs Jadwal Periode (Schedule)', c.schedTotal, c.schedDone, c.schedUndone, round1(c.schedPct), round1(c.schedTotal > 0 ? 100 - c.schedPct : 0), `${c.schedDone} terlaksana · ${c.schedUndone} terjadwal/belum`])] : []),
      rowXml(['Realisasi Pelatihan Periode (Peserta)', c.realTotal, c.realDone, c.realUndone, round1(c.realPct), round1(c.realTotal > 0 ? 100 - c.realPct : 0), `${round1(c.realManHours)} jam peserta · ${c.realSessions} sesi`]),
      rowXml(['Refresh Operator (All)', o.refAll.total, o.refAll.done, o.refAll.undone, round1(o.refAll.pct), round1(o.refAll.total > 0 ? 100 - o.refAll.pct : 0), `Periode ini: ${o.refInPeriod.done} selesai`]),
      rowXml(['Refresh Operator — Mining', o.refMining.total, o.refMining.done, o.refMining.undone, round1(o.refMining.pct), round1(o.refMining.total > 0 ? 100 - o.refMining.pct : 0), '']),
      rowXml(['Refresh Operator — Processing', o.refProcessing.total, o.refProcessing.done, o.refProcessing.undone, round1(o.refProcessing.pct), round1(o.refProcessing.total > 0 ? 100 - o.refProcessing.pct : 0), '']),
      rowXml(['Training HE', o.trHe.total, o.trHe.done, o.trHe.undone, round1(o.trHe.pct), round1(o.trHe.total > 0 ? 100 - o.trHe.pct : 0), `${round1(o.trHe.hours)} jam`]),
      rowXml(['Assessment HE / KIMPER', o.asHe.total, o.asHe.done, o.asHe.undone, round1(o.asHe.pct), round1(o.asHe.total > 0 ? 100 - o.asHe.pct : 0), `${round1(o.asHe.hours)} jam`]),
      rowXml(['Aktivitas Trainer (Total Peserta)', tr.allTotals.total, tr.allTotals.done, tr.allTotals.undone, round1(tr.allTotals.pctDone), round1(tr.allTotals.pctUndone), `${tr.allTotals.activeCount} trainer · ${tr.allTotals.sesi} sesi · ${round1(tr.allTotals.jamMengajar)} jam ajar · ${round1(tr.allTotals.jamPeserta)} jam peserta`])
    ];
    sheets.push(wsXml('Ringkasan', [240, 75, 75, 75, 70, 75, 240], s1));

    // Sheet 2: Tren Periode
    const sTrend = [
      rowXml([{ v: 'Tren Aktivitas Peserta (' + model.bounds.label + ')', s: 'title' }]),
      rowXml(['Slot Periode', 'Keterangan Tanggal', 'Total Peserta', 'Done', 'Undone', '% Done', '% Undone', 'Jam Peserta'], 'hdr'),
      ...model.trendBuckets.map(b => rowXml([
        b.label, b.fullLabel, b.total, b.done, b.undone, round1(b.pct), round1(b.total > 0 ? 100 - b.pct : 0), round1(b.manHours)
      ])),
      rowXml([
        'Total', model.bounds.label, model.combinedParticipants.total, model.combinedParticipants.done, model.combinedParticipants.undone,
        round1(model.combinedParticipants.pct), round1(model.combinedParticipants.total > 0 ? 100 - model.combinedParticipants.pct : 0),
        round1(model.trendBuckets.reduce((s, b) => s + b.manHours, 0))
      ], 'tot')
    ];
    sheets.push(wsXml('Tren Periode', [95, 190, 85, 75, 75, 70, 75, 85], sTrend));

    // Sheet 3: Kepatuhan Pelatihan
    if (model.sections.compliance) {
      const sComp = [
        rowXml([{ v: 'Kepatuhan Pelatihan per Departemen — ' + c.scopeLabel + ' (' + c.asOfLabel + ')', s: 'title' }]),
        rowXml(['Departemen', 'Manpower', 'Target Wajib', 'Done', 'Undone', '% Done', '% Undone', 'Status'], 'hdr'),
        ...c.deptRows.map(d => rowXml([d.name, d.mp, d.target, d.done, d.undone, round1(d.pct), round1(d.target > 0 ? 100 - d.pct : 0), d.status])),
        rowXml(['TOTAL', c.mp, c.target, c.done, c.undone, round1(c.pct), round1(c.target > 0 ? 100 - c.pct : 0), ''], 'tot'),
        ...(c.hasSchedule ? [
          rowXml([]),
          rowXml([{ v: 'Realisasi vs Jadwal Pelatihan — Sheet Schedule (' + model.bounds.label + ')', s: 'title' }]),
          rowXml(['Tanggal Mulai', 'Tanggal Selesai', 'Nama Pelatihan', 'Tipe', 'Trainer', 'Status', 'Keterangan'], 'hdr'),
          ...c.schedItems.map(it => rowXml([it.iso, it.isoEnd, it.topicLabel, it.type, it.trainer || '-', it.statusLabel, it.reason])),
          rowXml(['TOTAL JADWAL', c.schedTotal, `Done: ${c.schedDone}`, `Undone: ${c.schedUndone}`, '', round1(c.schedPct) + '%', ''], 'tot')
        ] : []),
        rowXml([]),
        rowXml([{ v: 'Realisasi Topik Pelatihan pada Periode (' + model.bounds.label + ')', s: 'title' }]),
        rowXml(['Topik Pelatihan', 'Sesi', 'Total Peserta', 'Done', 'Undone', '% Done', 'Durasi/Sesi (Jam)', 'Jam Peserta', 'Avg Score Evaluasi', 'Responden'], 'hdr'),
        ...c.topicRows.map(tp => rowXml([tp.label, tp.sessions, tp.total, tp.done, tp.undone, round1(tp.pct), round1(tp.hoursPerSession), round1(tp.manHours), tp.avgScore != null ? Math.round(tp.avgScore * 100) / 100 : '-', tp.evalCount || 0])),
        rowXml(['TOTAL PERIODE', c.realSessions, c.realTotal, c.realDone, c.realUndone, round1(c.realPct), '', round1(c.realManHours), c.realAvgScore != null ? Math.round(c.realAvgScore * 100) / 100 : '-', c.realEvalCount || 0], 'tot'),
        rowXml([]),
        rowXml([{ v: 'Progress Safety Mandatory — Kontraktor Eksternal per Bulan (' + c.externalSafetyMonthly.year + ')', s: 'title' }]),
        rowXml(['Bulan', 'Total Peserta', 'Done', 'Undone', '% Done', 'Jumlah Perusahaan/Mitra', 'Daftar Perusahaan/Mitra'], 'hdr'),
        ...c.externalSafetyMonthly.months.map(m => rowXml([m.label, m.total, m.done, m.undone, round1(m.pct), m.companyCount, m.companyList.join(', ') || '-'])),
        rowXml(['TOTAL TAHUN ' + c.externalSafetyMonthly.year, c.externalSafetyMonthly.totals.total, c.externalSafetyMonthly.totals.done, c.externalSafetyMonthly.totals.undone, round1(c.externalSafetyMonthly.totals.pct), c.externalSafetyMonthly.totals.companyCount, c.externalSafetyMonthly.totals.companyList.join(', ') || '-'], 'tot'),
        rowXml([]),
        rowXml([{ v: 'Cakupan Program Training — Safety Mandatory, Training HE & Training Non-HE (' + model.bounds.label + ')', s: 'title' }]),
        rowXml(['Kategori Program', 'Kelompok', 'Cakupan Dept / Unit / Topik Utama', 'Total', 'Done', 'Undone', '% Done', 'Jam'], 'hdr'),
        ...(c.programScopes || []).map(s => rowXml([s.title, s.groupTag, s.detail, s.total, s.done, s.undone, round1(s.pct), round1(s.hours)]))
      ];
      sheets.push(wsXml('Kepatuhan Pelatihan', [230, 85, 220, 85, 110, 75, 190, 90, 95, 75], sComp));
    }

    // Sheet 4: Operator & Armada
    if (model.sections.operator) {
      const uTot = o.unitRows.reduce((a, u) => { a.total += u.total; a.done += u.done; a.undone += u.undone; return a; }, { total: 0, done: 0, undone: 0 });
      const sumAreaUnits = list => {
        const t = list.reduce((a, u) => {
          a.total += u.total; a.done += u.done; a.undone += u.undone;
          if (u.avgScore != null && u.scoreCount > 0) { a.scoreSum += u.avgScore * u.scoreCount; a.scoreCount += u.scoreCount; }
          return a;
        }, { total: 0, done: 0, undone: 0, scoreSum: 0, scoreCount: 0 });
        return { ...t, avgScore: t.scoreCount > 0 ? Math.round((t.scoreSum / t.scoreCount) * 10) / 10 : '-' };
      };
      const mTot = sumAreaUnits(o.miningUnitRows || []);
      const pTot = sumAreaUnits(o.processingUnitRows || []);
      const heTot = (o.heDetailRows || []).reduce((a, u) => {
        a.total += u.total; a.done += u.done; a.undone += u.undone; a.hours += u.hours;
        if (u.avgScore != null && u.scoreCount > 0) { a.scoreSum += u.avgScore * u.scoreCount; a.scoreCount += u.scoreCount; }
        return a;
      }, { total: 0, done: 0, undone: 0, hours: 0, scoreSum: 0, scoreCount: 0 });

      const sOp = [
        rowXml([{ v: 'Ringkasan Operator & Armada (' + o.heModeLabel + ')', s: 'title' }]),
        rowXml(['Kategori Kegiatan', 'Total', 'Done', 'Undone', '% Done', '% Undone', 'Jam Training'], 'hdr'),
        ...o.categoryRows.map(k => rowXml([k.label, k.total, k.done, k.undone, round1(k.pct), round1(k.total > 0 ? 100 - k.pct : 0), round1(k.hours)])),
        rowXml(['TOTAL', o.catTotals.total, o.catTotals.done, o.catTotals.undone, round1(o.catTotals.pct), round1(o.catTotals.total > 0 ? 100 - o.catTotals.pct : 0), round1(o.catTotals.hours)], 'tot'),
        rowXml([]),
        rowXml([{ v: 'Rincian Status Operator per Unit / Model Armada — All (Gabungan)', s: 'title' }]),
        rowXml(['Unit / Model Armada', 'Area', 'Total', 'Done', 'Undone', '% Done', '% Undone', 'Avg Nilai'], 'hdr'),
        ...o.unitRows.map(u => rowXml([u.unit, u.area, u.total, u.done, u.undone, round1(u.pct), round1(u.total > 0 ? 100 - u.pct : 0), u.avgScore != null ? round1(u.avgScore) : '-'])),
        rowXml(['TOTAL UNIT', '', uTot.total, uTot.done, uTot.undone, round1(calcPct(uTot.done, uTot.total)), round1(uTot.total > 0 ? 100 - calcPct(uTot.done, uTot.total) : 0), '-'], 'tot'),
        rowXml([]),
        rowXml([{ v: 'Rincian Unit Armada — Khusus Mining', s: 'title' }]),
        rowXml(['Unit Mining', 'Total', 'Done', 'Undone', '% Done', '% Undone', 'Avg Nilai'], 'hdr'),
        ...(o.miningUnitRows || []).map(u => rowXml([u.unit, u.total, u.done, u.undone, round1(u.pct), round1(u.total > 0 ? 100 - u.pct : 0), u.avgScore != null ? round1(u.avgScore) : '-'])),
        rowXml(['TOTAL MINING', mTot.total, mTot.done, mTot.undone, round1(calcPct(mTot.done, mTot.total)), round1(mTot.total > 0 ? 100 - calcPct(mTot.done, mTot.total) : 0), mTot.avgScore], 'tot'),
        rowXml([]),
        rowXml([{ v: 'Rincian Unit Armada — Khusus Processing', s: 'title' }]),
        rowXml(['Unit Processing', 'Total', 'Done', 'Undone', '% Done', '% Undone', 'Avg Nilai'], 'hdr'),
        ...(o.processingUnitRows || []).map(u => rowXml([u.unit, u.total, u.done, u.undone, round1(u.pct), round1(u.total > 0 ? 100 - u.pct : 0), u.avgScore != null ? round1(u.avgScore) : '-'])),
        rowXml(['TOTAL PROCESSING', pTot.total, pTot.done, pTot.undone, round1(calcPct(pTot.done, pTot.total)), round1(pTot.total > 0 ? 100 - calcPct(pTot.done, pTot.total) : 0), pTot.avgScore], 'tot'),
        rowXml([]),
        rowXml([{ v: 'Rincian Training HE (Unit Alat Berat & Pelatihan yang Diikuti)', s: 'title' }]),
        rowXml(['Unit Alat Berat', 'Area', 'Pelatihan / Kegiatan HE yang Diikuti', 'Total', 'Done', 'Undone', '% Done', 'Jam', 'Avg Nilai'], 'hdr'),
        ...(o.heDetailRows || []).map(u => rowXml([u.unit, u.area, u.trainingsText || '-', u.total, u.done, u.undone, round1(u.pct), round1(u.hours), u.avgScore != null ? round1(u.avgScore) : '-'])),
        rowXml(['TOTAL HE', '', `${(o.heDetailRows || []).length} Unit`, heTot.total, heTot.done, heTot.undone, round1(calcPct(heTot.done, heTot.total)), round1(heTot.hours), heTot.scoreCount > 0 ? round1(heTot.scoreSum / heTot.scoreCount) : '-'], 'tot')
      ];
      sheets.push(wsXml('Operator & Armada', [200, 95, 250, 75, 75, 75, 75, 80, 80], sOp));
    }

    // Sheet 5: Aktivitas Trainer
    if (model.sections.trainer) {
      const vt = tr.viewTotals;
      const lt = tr.lndHoursTotals;
      const sTr = [
        rowXml([{ v: 'Rekap Aktivitas Trainer, Nama Pelatihan, Jam Training & Evaluasi (' + model.bounds.label + ')', s: 'title' }]),
        rowXml(['No', 'Nama Trainer', 'ID', 'Kelompok', 'Sumber', 'Nama Pelatihan & Avg Score', 'Sesi', 'Jam Mengajar', 'Jam Peserta', 'Total Peserta', 'Done', 'Undone', '% Done', '% Undone', 'Avg Score', 'Responden'], 'hdr'),
        ...tr.viewList.map((t, i) => rowXml([
          i + 1, t.name, t.id || '-', t.group, t.sourcesLabel, t.trainingsText || '-', t.sesi,
          round1(t.jamMengajar), round1(t.jamPeserta), t.total, t.done, t.undone,
          round1(t.pctDone), round1(t.pctUndone), t.avgRating != null ? Math.round(t.avgRating * 100) / 100 : '-', t.evalCount || 0
        ])),
        rowXml([
          '', 'TOTAL', '', '', `${vt.activeCount} Trainer`, '', vt.sesi,
          round1(vt.jamMengajar), round1(vt.jamPeserta), vt.total, vt.done, vt.undone,
          round1(vt.pctDone), round1(vt.pctUndone), vt.avgRating != null ? Math.round(vt.avgRating * 100) / 100 : '-', vt.evalCount || 0
        ], 'tot'),
        rowXml([]),
        rowXml([{ v: 'Jam Mengajar Khusus Trainer L&D — ' + (tr.rosterMeta ? tr.rosterMeta.sourceLabel : 'Lnd_Trainer_List') + ' (' + model.bounds.label + ')', s: 'title' }]),
        rowXml(['No', 'Nama Trainer L&D', 'ID', 'Kelompok L&D', 'Sesi', 'Jam Mengajar', 'Jam Peserta', 'Total Peserta', 'Done', 'Undone', '% Done'], 'hdr'),
        ...(tr.lndHoursList || []).map((t, i) => rowXml([
          i + 1, t.name, t.id || '-', t.group, t.sesi, round1(t.jamMengajar), round1(t.jamPeserta), t.total, t.done, t.undone, round1(t.pctDone)
        ])),
        rowXml([
          '', 'TOTAL TRAINER L&D', '', `${lt.activeCount} Trainer L&D`, lt.sesi, round1(lt.jamMengajar), round1(lt.jamPeserta), lt.total, lt.done, lt.undone, round1(lt.pctDone)
        ], 'tot'),
        rowXml([]),
        rowXml([{ v: 'Rata-rata Rating Evaluasi Trainer L&D (' + (tr.rosterMeta ? tr.rosterMeta.sourceLabel : 'Lnd_Trainer_List') + ') — Weighted Average (Tanpa "Belum ada eval")', s: 'title' }]),
        rowXml(['Peringkat', 'Nama Trainer', 'Kelompok', 'Weighted Avg Rating', 'Total Responden', 'Sesi Terevaluasi', 'Kategori Rating'], 'hdr'),
        ...(tr.ratingList || []).map((t, i) => rowXml([
          i + 1, t.name, t.group, Math.round(t.avgRating * 100) / 100, t.evalCount, t.evalSessions, ratingTierLabel(t.avgRating)
        ])),
        rowXml([
          '', 'RATA-RATA KESELURUHAN (WEIGHTED)', `${(tr.ratingList || []).length} Trainer`,
          tr.ratingOverallAvg != null ? Math.round(tr.ratingOverallAvg * 100) / 100 : '-',
          tr.ratingRespTotal || 0, '', tr.ratingOverallAvg != null ? ratingTierLabel(tr.ratingOverallAvg) : '-'
        ], 'tot')
      ];
      sheets.push(wsXml('Aktivitas Trainer', [55, 175, 85, 185, 105, 290, 50, 80, 80, 80, 60, 60, 65, 65, 70, 70], sTr));
    }

    return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal"><Font ss:FontName="Calibri" ss:Size="10" ss:Color="#111827"/></Style>
  <Style ss:ID="title"><Font ss:FontName="Calibri" ss:Size="12" ss:Bold="1" ss:Color="#2B190B"/></Style>
  <Style ss:ID="sub"><Font ss:FontName="Calibri" ss:Size="9.5" ss:Color="#4B5563"/></Style>
  <Style ss:ID="hdr"><Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#1F2937"/><Interior ss:Color="#EFECE6" ss:Pattern="Solid"/></Style>
  <Style ss:ID="tot"><Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#111827"/><Interior ss:Color="#F6F4EF" ss:Pattern="Solid"/></Style>
 </Styles>
 ${sheets.join('\n ')}
</Workbook>`;
  }

  function buildReportCsv(model) {
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const line = arr => arr.map(q).join(',');
    const out = [
      line([model.bounds.title, model.bounds.label, 'Pani Gold Project']),
      ''
    ];

    if (model.sections.compliance) {
      const c = model.compliance;
      out.push(line(['=== KEPATUHAN PELATIHAN (' + c.scopeLabel + ' · ' + c.asOfLabel + ') ===']));
      out.push(line(['Departemen', 'Manpower', 'Target', 'Done', 'Undone', '% Done', 'Status']));
      c.deptRows.forEach(d => out.push(line([d.name, d.mp, d.target, d.done, d.undone, d.pct.toFixed(1) + '%', d.status])));
      out.push(line(['TOTAL', c.mp, c.target, c.done, c.undone, c.pct.toFixed(1) + '%', '']));
      out.push('');
      if (c.hasSchedule) {
        out.push(line(['=== REALISASI VS JADWAL PERIODE (SCHEDULE) ===']));
        out.push(line(['Tanggal Mulai', 'Tanggal Selesai', 'Nama Pelatihan', 'Tipe', 'Trainer', 'Status', 'Keterangan']));
        c.schedItems.forEach(it => out.push(line([it.iso, it.isoEnd, it.topicLabel, it.type, it.trainer || '-', it.statusLabel, it.reason])));
        out.push(line(['TOTAL JADWAL', c.schedTotal, 'Done: ' + c.schedDone, 'Undone: ' + c.schedUndone, '', c.schedPct.toFixed(1) + '%', '']));
        out.push('');
      }
      out.push(line(['=== REALISASI TOPIK PERIODE ===']));
      out.push(line(['Topik Pelatihan', 'Sesi', 'Total Peserta', 'Done', 'Undone', '% Done', 'Jam Peserta', 'Avg Score', 'Responden']));
      c.topicRows.forEach(tp => out.push(line([tp.label, tp.sessions, tp.total, tp.done, tp.undone, tp.pct.toFixed(1) + '%', tp.manHours.toFixed(1), tp.avgScore != null ? tp.avgScore.toFixed(2) : '-', tp.evalCount || 0])));
      out.push('');
      const ext = c.externalSafetyMonthly;
      out.push(line(['=== SAFETY MANDATORY KONTRAKTOR EKSTERNAL PER BULAN (' + ext.year + ') ===']));
      out.push(line(['Bulan', 'Total Peserta', 'Done', 'Undone', '% Done', 'Jumlah Perusahaan/Mitra', 'Daftar Perusahaan/Mitra']));
      ext.months.forEach(m => out.push(line([m.label, m.total, m.done, m.undone, m.total > 0 ? m.pct.toFixed(1) + '%' : '-', m.companyCount, m.companyList.join('; ') || '-'])));
      out.push(line(['TOTAL ' + ext.year, ext.totals.total, ext.totals.done, ext.totals.undone, ext.totals.total > 0 ? ext.totals.pct.toFixed(1) + '%' : '-', ext.totals.companyCount, ext.totals.companyList.join('; ') || '-']));
      out.push('');
      out.push(line(['=== CAKUPAN PROGRAM TRAINING (SAFETY MANDATORY, HE & NON-HE) ===']));
      out.push(line(['Kategori Program', 'Kelompok', 'Cakupan Dept / Unit / Topik Utama', 'Total', 'Done', 'Undone', '% Done', 'Jam']));
      (c.programScopes || []).forEach(s => out.push(line([s.title, s.groupTag, s.detail, s.total, s.done, s.undone, s.total > 0 ? s.pct.toFixed(1) + '%' : '-', s.hours.toFixed(1)])));
      out.push('');
    }

    if (model.sections.operator) {
      const o = model.operator;
      out.push(line(['=== OPERATOR & ARMADA (' + o.heModeLabel + ') ===']));
      out.push(line(['Kategori', 'Total', 'Done', 'Undone', '% Done', 'Jam Training']));
      o.categoryRows.forEach(k => out.push(line([k.label, k.total, k.done, k.undone, k.pct.toFixed(1) + '%', k.hours.toFixed(1)])));
      out.push(line(['TOTAL', o.catTotals.total, o.catTotals.done, o.catTotals.undone, o.catTotals.pct.toFixed(1) + '%', o.catTotals.hours.toFixed(1)]));
      out.push('');
      out.push(line(['=== UNIT ARMADA ALL (GABUNGAN) ===']));
      out.push(line(['Unit / Model Armada', 'Area', 'Total', 'Done', 'Undone', '% Done', 'Avg Nilai']));
      o.unitRows.forEach(u => out.push(line([u.unit, u.area, u.total, u.done, u.undone, u.pct.toFixed(1) + '%', fmtScore(u.avgScore)])));
      out.push('');
      out.push(line(['=== UNIT ARMADA KHUSUS MINING ===']));
      out.push(line(['Unit', 'Total', 'Done', 'Undone', '% Done', 'Avg Nilai']));
      (o.miningUnitRows || []).forEach(u => out.push(line([u.unit, u.total, u.done, u.undone, u.pct.toFixed(1) + '%', fmtScore(u.avgScore)])));
      out.push('');
      out.push(line(['=== UNIT ARMADA KHUSUS PROCESSING ===']));
      out.push(line(['Unit', 'Total', 'Done', 'Undone', '% Done', 'Avg Nilai']));
      (o.processingUnitRows || []).forEach(u => out.push(line([u.unit, u.total, u.done, u.undone, u.pct.toFixed(1) + '%', fmtScore(u.avgScore)])));
      out.push('');
      out.push(line(['=== RINCIAN TRAINING HE (UNIT ALAT BERAT & PELATIHAN) ===']));
      out.push(line(['Unit Alat Berat', 'Area', 'Pelatihan / Kegiatan HE', 'Total', 'Done', 'Undone', '% Done', 'Jam', 'Avg Nilai']));
      (o.heDetailRows || []).forEach(u => out.push(line([u.unit, u.area, u.trainingsText || '-', u.total, u.done, u.undone, u.pct.toFixed(1) + '%', u.hours.toFixed(1), fmtScore(u.avgScore)])));
      out.push('');
    }

    if (model.sections.trainer) {
      const tr = model.trainer, vt = tr.viewTotals;
      out.push(line(['=== AKTIVITAS TRAINER ===']));
      out.push(line(['No', 'Nama Trainer', 'Kelompok', 'Sumber', 'Nama Pelatihan & Avg Score', 'Sesi', 'Jam Mengajar', 'Jam Peserta', 'Total Peserta', 'Done', 'Undone', '% Done', 'Avg Score', 'Responden']));
      tr.viewList.forEach((t, i) => out.push(line([
        i + 1, t.name, t.group, t.sourcesLabel, t.trainingsText || '-', t.sesi, t.jamMengajar.toFixed(1), t.jamPeserta.toFixed(1),
        t.total, t.done, t.undone, t.pctDone.toFixed(1) + '%', t.avgRating != null ? t.avgRating.toFixed(2) : '-', t.evalCount || 0
      ])));
      out.push(line([
        '', 'TOTAL', '', `${vt.activeCount} Trainer`, '', vt.sesi, vt.jamMengajar.toFixed(1), vt.jamPeserta.toFixed(1),
        vt.total, vt.done, vt.undone, vt.pctDone.toFixed(1) + '%', vt.avgRating != null ? vt.avgRating.toFixed(2) : '-', vt.evalCount || 0
      ]));
      out.push('');
      out.push(line(['=== JAM MENGAJAR KHUSUS TRAINER L&D (' + (tr.rosterMeta ? tr.rosterMeta.sourceLabel : 'Lnd_Trainer_List') + ') ===']));
      out.push(line(['No', 'Nama Trainer L&D', 'ID', 'Kelompok', 'Sesi', 'Jam Mengajar', 'Jam Peserta', 'Total Peserta', 'Done', 'Undone', '% Done']));
      (tr.lndHoursList || []).forEach((t, i) => out.push(line([
        i + 1, t.name, t.id || '-', t.group, t.sesi, t.jamMengajar.toFixed(1), t.jamPeserta.toFixed(1), t.total, t.done, t.undone, t.pctDone.toFixed(1) + '%'
      ])));
      out.push('');
      out.push(line(['=== RATA-RATA RATING EVALUASI TRAINER L&D (' + (tr.rosterMeta ? tr.rosterMeta.sourceLabel : 'Lnd_Trainer_List') + ' · WEIGHTED AVERAGE) ===']));
      out.push(line(['Peringkat', 'Nama Trainer', 'Kelompok', 'Weighted Avg Rating', 'Total Responden', 'Sesi Terevaluasi', 'Kategori Rating']));
      (tr.ratingList || []).forEach((t, i) => out.push(line([
        i + 1, t.name, t.group, t.avgRating.toFixed(2), t.evalCount, t.evalSessions, ratingTierLabel(t.avgRating)
      ])));
      out.push(line([
        '', 'RATA-RATA KESELURUHAN', `${(tr.ratingList || []).length} Trainer`,
        tr.ratingOverallAvg != null ? tr.ratingOverallAvg.toFixed(2) : '-', tr.ratingRespTotal || 0, '',
        tr.ratingOverallAvg != null ? ratingTierLabel(tr.ratingOverallAvg) : '-'
      ]));
    }
    return '\uFEFF' + out.join('\r\n');
  }

  function buildSummaryText(model) {
    const lines = [
      `*${model.bounds.title.toUpperCase()} — PANI GOLD PROJECT*`,
      `Periode: ${model.bounds.label}`,
      ''
    ];
    if (model.sections.compliance) {
      const c = model.compliance;
      const ext = c.externalSafetyMonthly;
      lines.push(
        `*1. Kepatuhan Pelatihan (${c.scopeLabel})*`,
        `• Matriks Wajib (${c.asOfLabel}): Done ${fmtInt(c.done)} | Undone ${fmtInt(c.undone)} | Total ${fmtInt(c.target)} (${fmtPct(c.pct, c.target > 0)})${model.mode !== 'all' ? ' · +' + fmtInt(c.addedInPeriod) + ' selesai di periode' : ''}`,
        ...(c.hasSchedule ? [`• Realisasi vs Jadwal (Schedule): Done ${fmtInt(c.schedDone)} | Undone ${fmtInt(c.schedUndone)} | Total ${fmtInt(c.schedTotal)} jadwal (${fmtPct(c.schedPct, true)})`] : []),
        `• Realisasi Peserta Periode: Done ${fmtInt(c.realDone)} | Undone ${fmtInt(c.realUndone)} | Total ${fmtInt(c.realTotal)} peserta (${fmtPct(c.realPct, c.realTotal > 0)}) · ${fmtInt(c.realSessions)} sesi · ${fmtHrs(c.realManHours)} jam peserta`,
        `• Safety Mandatory Kontraktor Eksternal (${ext.year}): Total ${fmtInt(ext.totals.total)} peserta · Done ${fmtInt(ext.totals.done)} (${fmtPct(ext.totals.pct, ext.totals.total > 0)}) · ${fmtInt(ext.totals.companyCount)} perusahaan/mitra`,
        ''
      );
    }
    if (model.sections.operator) {
      const o = model.operator;
      lines.push(
        `*2. Operator & Armada (${o.heModeLabel})*`,
        `• Refresh Operator: Done ${fmtInt(o.refAll.done)} | Undone ${fmtInt(o.refAll.undone)} | Total ${fmtInt(o.refAll.total)} (${fmtPct(o.refAll.pct, o.refAll.total > 0)}) [Mining ${o.refMining.pct.toFixed(1)}% (${fmtInt(o.miningUnitRows.length)} unit), Processing ${o.refProcessing.pct.toFixed(1)}% (${fmtInt(o.processingUnitRows.length)} unit)]`,
        `• Training HE: Done ${fmtInt(o.trHe.done)} | Undone ${fmtInt(o.trHe.undone)} | Total ${fmtInt(o.trHe.total)} (${fmtPct(o.trHe.pct, o.trHe.total > 0)}) · ${fmtHrs(o.trHe.hours)} jam`,
        `• Assessment HE / KIMPER: Kompeten ${fmtInt(o.asHe.done)} | Belum ${fmtInt(o.asHe.undone)} | Total ${fmtInt(o.asHe.total)} (${fmtPct(o.asHe.pct, o.asHe.total > 0)})`,
        ''
      );
    }
    if (model.sections.trainer) {
      const vt = model.trainer.viewTotals;
      const lt = model.trainer.lndHoursTotals;
      const top3 = (model.trainer.lndHoursList || []).slice(0, 3)
        .map((t, i) => `  ${i + 1}. ${t.name}: ${fmtHrs(t.jamMengajar)}j ajar, ${fmtHrs(t.jamPeserta)}j peserta, Done ${fmtInt(t.done)}/${fmtInt(t.total)} (${t.pctDone.toFixed(1)}%)${t.avgRating != null ? ' · Rating ★ ' + t.avgRating.toFixed(2) : ''}`);
      const topRate = (model.trainer.ratingList || []).slice(0, 3)
        .map((t, i) => `  ${i + 1}. ${t.name}: ★ ${t.avgRating.toFixed(2)} (${fmtInt(t.evalCount)} resp)`);
      lines.push(
        `*3. Aktivitas Trainer*`,
        `• Trainer Aktif: ${fmtInt(vt.activeCount)} trainer (L&D Roster: ${fmtInt(lt.activeCount)} trainer · ${fmtHrs(lt.jamMengajar)} jam ajar)`,
        `• Jam Training (Semua): ${fmtHrs(vt.jamMengajar)} jam mengajar | ${fmtHrs(vt.jamPeserta)} jam peserta (man-hours)`,
        `• Peserta: Done ${fmtInt(vt.done)} (${fmtPct(vt.pctDone, vt.total > 0)}) | Undone ${fmtInt(vt.undone)} (${fmtPct(vt.pctUndone, vt.total > 0)}) | Total ${fmtInt(vt.total)}`,
        ...(model.trainer.ratingOverallAvg != null ? [`• Rating Evaluasi (Weighted Avg): ★ ${model.trainer.ratingOverallAvg.toFixed(2)} dari ${fmtInt(model.trainer.ratingRespTotal)} responden`] : []),
        ...(top3.length ? ['• Top Jam Mengajar Trainer L&D:', ...top3] : []),
        ...(topRate.length ? ['• Top Rating Evaluasi Trainer:', ...topRate] : [])
      );
    }
    return lines.join('\n').trim();
  }

  // =========================================================================
  // 6. AKSI INTERAKTIF & HANDLER GLOBAL
  // =========================================================================
  window.renderReportDashboard = renderReportDashboard;
  window.__buildReportModel = buildReportModel;
  window.__buildReportExcelXml = buildExcelWorkbookXml;
  window.__buildReportCsv = buildReportCsv;
  window.__buildReportSummaryText = buildSummaryText;

  window.setReportMode = function (mode) {
    if (!['week', 'month', 'all'].includes(mode)) return;
    RPT_STATE.mode = mode;
    RPT_STATE.period = '';
    renderReportDashboard(window.EXCEL_DATA || {});
  };

  window.setReportPeriod = function (period) {
    RPT_STATE.period = String(period || '');
    renderReportDashboard(window.EXCEL_DATA || {});
  };

  window.stepReportPeriod = function (delta) {
    if (!lastReportModel || lastReportModel.mode === 'all') return;
    const list = lastReportModel.periods;
    const idx = list.indexOf(lastReportModel.period);
    if (idx === -1) return;
    // list terurut terbaru dulu (index 0 = terbaru): delta -1 = periode lebih lama (idx + 1), delta +1 = lebih baru (idx - 1)
    const nextIdx = idx - Number(delta || 0);
    if (nextIdx >= 0 && nextIdx < list.length) {
      RPT_STATE.period = list[nextIdx];
      renderReportDashboard(window.EXCEL_DATA || {});
    }
  };

  window.setReportComplianceScope = function (scope) {
    RPT_STATE.compScope = scope === 'all' ? 'all' : 'safety';
    renderReportDashboard(window.EXCEL_DATA || {});
  };

  window.setReportHeFilterMode = function (mode) {
    if (!['hybrid', 'period', 'all'].includes(mode)) return;
    RPT_STATE.heMode = mode;
    renderReportDashboard(window.EXCEL_DATA || {});
  };

  window.setReportTrainerGroupFilter = function (grp) {
    const val = String(grp || 'all');
    if (val === 'he') {
      RPT_STATE.trainerGroup = 'cat:heavy equipment';
    } else if (['all', 'roster', 'other'].includes(val) || val.startsWith('cat:')) {
      RPT_STATE.trainerGroup = val;
    } else {
      return;
    }
    renderReportDashboard(window.EXCEL_DATA || {});
  };

  window.toggleReportSection = function (key, checked) {
    if (!(key in RPT_STATE.sections)) return;
    RPT_STATE.sections[key] = Boolean(checked);
    renderReportDashboard(window.EXCEL_DATA || {});
  };

  window.toggleReportPresentation = function (force) {
    const panel = document.getElementById('panel-report');
    if (!panel) return;
    const next = typeof force === 'boolean' ? force : !panel.classList.contains('rpt-present');
    panel.classList.toggle('rpt-present', next);
    if (document.body) document.body.style.overflow = next ? 'hidden' : '';
    if (next) {
      renderReportDashboard(window.EXCEL_DATA || {});
      panel.scrollTop = 0;
    }
  };

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        const panel = document.getElementById('panel-report');
        if (panel && panel.classList.contains('rpt-present')) {
          window.toggleReportPresentation(false);
        }
      }
    });
  }

  window.exportReportPDF = function () {
    const model = lastReportModel || buildReportModel(window.EXCEL_DATA || {});
    renderReportDashboard(window.EXCEL_DATA || {});
    const prevTitle = document.title;
    document.title = `Laporan_LnD_${model.bounds.shortFile}`;
    try {
      window.print();
    } finally {
      setTimeout(() => { document.title = prevTitle; }, 600);
    }
  };

  window.exportReportExcel = function () {
    const model = lastReportModel || buildReportModel(window.EXCEL_DATA || {});
    const xml = buildExcelWorkbookXml(model);
    const filename = `Laporan_LnD_${model.bounds.shortFile}.xls`;
    downloadBlob(xml, 'application/vnd.ms-excel;charset=utf-8;', filename);
    notify('File Excel multi-sheet berhasil diunduh: ' + filename, 'success');
  };

  window.exportReportCSV = function () {
    const model = lastReportModel || buildReportModel(window.EXCEL_DATA || {});
    const csv = buildReportCsv(model);
    const filename = `Laporan_LnD_${model.bounds.shortFile}.csv`;
    downloadBlob(csv, 'text/csv;charset=utf-8;', filename);
    notify('File CSV laporan berhasil diunduh: ' + filename, 'success');
  };

  window.copyReportSummaryText = function () {
    const model = lastReportModel || buildReportModel(window.EXCEL_DATA || {});
    const text = buildSummaryText(model);
    const fallbackCopy = () => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); notify('Ringkasan laporan disalin ke clipboard.', 'success'); }
      catch (e) { notify('Gagal menyalin otomatis. Silakan salin manual.', 'warning'); }
      ta.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => notify('Ringkasan laporan disalin ke clipboard.', 'success'))
        .catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
  };
})();
