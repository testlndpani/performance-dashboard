// =========================================================================
// PANI GOLD PROJECT - MODUL LAPORAN MINGGUAN & BULANAN + EKSPOR TERPADU
// Mencakup: Kepatuhan Pelatihan, Operator & Armada, dan Aktivitas Trainer
// Semua metrik dilengkapi Done, Undone, Persentase (%), Jam Training & Grafik SVG
// =========================================================================

(function () {
  'use strict';

  const RPT_STATE = {
    mode: 'week',          // 'week' | 'month' | 'year' | 'all'
    period: '',            // 'YYYY-MM-DD' (Senin), 'YYYY-MM', atau 'YYYY'
    compScope: 'safety',   // 'safety' | 'all'
    heMode: 'hybrid',      // 'hybrid' | 'period' | 'all'
    heScoreDim: 'unit',    // 'unit' | 'department' | 'crew' | 'company' | 'trainer' | 'operator'
    trainerGroup: 'all',   // 'all' | 'roster' | 'cat:<groupKey>' | 'he' | 'other'
    trainerPerson: 'all',  // 'all' | '<canonTrainerKey>'
    trainerHeType: 'all',  // 'all' | 'he_only' | 'hetype:<heTypeKey>'
    showScorecardBreakdown: false,
    pdfOrientation: 'portrait', // 'portrait' | 'landscape'
    sections: {
      compliance: true,
      operator: true,
      trainer: true,
      mekanikal: true,
      mitra: true
    }
  };

  const RPT_CACHE = {
    realRef: null,
    compRef: null,
    heRef: null,
    actRef: null,
    evalRef: null,
    schedRef: null,
    assessOnlineRef: null,
    mpIntRef: null,
    mpMitRef: null,
    mpAllRef: null,
    mpIntWinRef: null,
    mpMitWinRef: null,
    lndRosterRef: null,
    lndRosterLen: -1,
    unitListRef: null,
    unitListLen: -1,
    hireKey: null,
    parsed: null
  };

  const ESC_STATE = {
    mode: 'week',          // 'week' | 'month' | 'year' | 'all'
    period: '',
    showBreakdown: false,
    showDetailRows: true,
    showMonthlyPanel: true,
    monthlyMetric: 'sessions', // 'sessions' | 'hours' | 'employees' | 'compliance' | 'assessments'
    safetyDetailTab: 'modules', // 'modules' | 'depts'
    indDetailTab: 'topics',     // 'topics' | 'depts'
    focusGroup: ''         // '' | 'safety' | 'induction' | 'he' | 'other'
  };

  let lastReportModel = null;
  let lastExecScorecard = null;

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
  const INDUCTION_SCOPE_RE = /induction|induksi|orientasi|orientation|site\s*induction|general\s*ohs(?:e)?|ohs(?:e)?\s*induction|specific\s*area/i;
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

  function normalizeHeTrainingType(rawType, kind, sourceSheet) {
    const raw = cleanText(rawType);
    const cleaned = raw.replace(/\s+/g, ' ').trim();
    if (cleaned) {
      const nk = normKey(cleaned);
      // Normalisasi ejaan umum dari sheet heRecord (Refresh M / P, Assessment / Assesment, Familiarisasi / Familirisasi)
      if (/^refresh\s*m$/i.test(nk)) return { key: 'refresh m', label: 'Refresh M', raw: cleaned };
      if (/^refresh\s*p$/i.test(nk)) return { key: 'refresh p', label: 'Refresh P', raw: cleaned };
      if (/^(asses+ment|asesmen)$/i.test(nk)) return { key: 'assessment', label: 'Assessment', raw: cleaned };
      if (/^(familir?isasi|familiarisasi|familiarization|famili?arisasi)$/i.test(nk)) return { key: 'familiarisasi', label: 'Familiarisasi', raw: cleaned };
      // Gabungkan variasi typo seperti "assesment kimper" -> "Assessment KIMPER", "familirisasi unit" -> "Familiarisasi Unit"
      let disp = cleaned;
      let key = nk;
      if (/^assesment\b/i.test(disp)) { disp = disp.replace(/^assesment\b/i, 'Assessment'); key = normKey(disp); }
      if (/^familirisasi\b/i.test(disp)) { disp = disp.replace(/^familirisasi\b/i, 'Familiarisasi'); key = normKey(disp); }
      return { key: key || nk, label: disp, raw: cleaned };
    }
    const sh = cleanText(sourceSheet);
    if (sh) {
      const shk = normKey(sh);
      if (/familiar|familir/i.test(sh)) return { key: 'familiarisasi', label: 'Familiarisasi', raw: sh };
      if (/assess|asses|kimper/i.test(sh)) return { key: 'assessment', label: 'Assessment', raw: sh };
      if (/refresh.*mining|refresh\s*m\b/i.test(sh)) return { key: 'refresh m', label: 'Refresh M', raw: sh };
      if (/refresh.*proc|refresh\s*p\b/i.test(sh)) return { key: 'refresh p', label: 'Refresh P', raw: sh };
      if (/refresh/i.test(sh)) return { key: 'refresh operator', label: 'Refresh Operator', raw: sh };
      return { key: shk || 'he lainnya', label: sh, raw: sh };
    }
    if (kind === 'assessment') return { key: 'assessment', label: 'Assessment', raw: '' };
    if (kind === 'training') return { key: 'training he', label: 'Training HE', raw: '' };
    if (kind === 'refresh') return { key: 'refresh operator', label: 'Refresh Operator', raw: '' };
    return { key: 'he lainnya', label: 'HE Lainnya', raw: '' };
  }

  function heTypeBadgeTone(label) {
    const s = String(label || '').toLowerCase();
    if (/familiar|familir/.test(s)) return { bg: '#ECFDF5', fg: '#065F46', bd: '#A7F3D0' };
    if (/assess|asses|kimper|uji/.test(s)) return { bg: '#EFF6FF', fg: '#1D4ED8', bd: '#BFDBFE' };
    if (/refresh/.test(s)) return { bg: '#FEF3C7', fg: '#92400E', bd: '#FDE68A' };
    return { bg: '#F3F1EC', fg: '#2B190B', bd: '#DDD8CE' };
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

  function canonicalInductionTopic(rawLbl) {
    const s = cleanText(rawLbl);
    if (!s) return { label: s, hoursKey: '' };
    const low = normKey(s);
    if (/^general\s+ohs(?:e)?\s+induction$/.test(low) || /^ohs(?:e)?\s+induction$/.test(low)) {
      return { label: 'General OHSE Induction', hoursKey: 'general ohse induction' };
    }
    if (/^hr\s+induction$/.test(low)) {
      return { label: 'HR Induction', hoursKey: 'hr induction' };
    }
    if (/^(?:specific\s+induction|induksi)\s+mining$|^mining\s+(?:specific\s+)?induction$/.test(low)) {
      return { label: 'Induksi Mining (Specific)', hoursKey: 'induksi mining' };
    }
    if (/^(?:specific\s+induction|induksi)\s+processing$|^processing\s+(?:specific\s+)?induction$/.test(low)) {
      return { label: 'Induksi Processing (Specific)', hoursKey: 'induksi processing' };
    }
    if (/^(?:specific\s+induction|induksi)\s+adr$|^adr\s+(?:specific\s+)?induction$/.test(low)) {
      return { label: 'Induksi ADR (Specific)', hoursKey: 'induksi adr' };
    }
    if (/^(?:specific\s+induction|induksi)\s+opp$|^opp\s+(?:specific\s+)?induction$/.test(low)) {
      return { label: 'Induksi OPP (Specific)', hoursKey: 'induksi opp' };
    }
    if (/^(?:specific\s+induction|induksi)\s+hlo$|^hlo\s+(?:specific\s+)?induction$/.test(low)) {
      return { label: 'Induksi HLO (Specific)', hoursKey: 'induksi hlo' };
    }
    return { label: s, hoursKey: low };
  }

  function isInductionTraining(code, trainingLabel, rawTopic, trainingCategory, competencyType) {
    if (/^(MCG|PGP)-IND-/i.test(String(code || '').trim())) return true;
    return INDUCTION_SCOPE_RE.test([trainingLabel, rawTopic, trainingCategory, competencyType].join(' '));
  }

  function classifyProgramScope(info) {
    if (isInductionTraining(info.code, info.trainingLabel, info.rawTopic, info.trainingCategory, info.competencyType)) {
      return { mainScope: 'induction', subScope: 'induction', subLabel: 'Induksi (Induction)' };
    }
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
    if (typeof escHtml === 'function') return escHtml(v);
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
    if (m) {
      const p1 = +m[1], p2 = +m[2], y = +m[3];
      // Tangani format MM/DD/YYYY (mis. Google Forms submitTime "12/18/2026 09:30:00")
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
    m = s.match(/^(\d+(?:[.,]\d+)?)\s*(?:j|jam|h|hr|hrs|hour|hours)\s+(\d+(?:[.,]\d+)?)\s*(?:m|mnt|menit|min|mins|minute|minutes)$/);
    if (m) {
      const hrs = parseFloat(m[1].replace(',', '.')) + parseFloat(m[2].replace(',', '.')) / 60;
      return hrs > 0 ? hrs : null;
    }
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
    return t > 0 ? Math.max(0, Math.min(100, (d / t) * 100)) : 0;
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
    if (mode === 'year' && /^\d{4}$/.test(period)) {
      const y = parseInt(period, 10);
      const start = new Date(y, 0, 1, 0, 0, 0, 0);
      const end = new Date(y, 11, 31, 23, 59, 59, 999);
      return {
        start, end,
        startTs: start.getTime(),
        endTs: end.getTime(),
        label: `Tahun ${y} (1 Jan – 31 Des ${y})`,
        shortFile: 'Yearly_' + y,
        kicker: `LAPORAN TAHUNAN (YEARLY REPORT ${y})`,
        title: `Laporan Tahunan ${y} Learning & Development`
      };
    }
    const activeYr = (typeof window !== 'undefined' && window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL')
      ? String(window.GLOBAL_YEAR_FILTER)
      : '';
    if (activeYr) {
      const yNum = parseInt(activeYr, 10);
      const start = Number.isFinite(yNum) ? new Date(yNum, 0, 1, 0, 0, 0, 0) : null;
      const end = Number.isFinite(yNum) ? new Date(yNum, 11, 31, 23, 59, 59, 999) : null;
      return {
        start, end,
        startTs: start ? start.getTime() : null,
        endTs: end ? end.getTime() : null,
        label: `Tahun ${activeYr} (YTD)`,
        shortFile: `Tahun_${activeYr}_${isoDate(new Date())}`,
        kicker: `LAPORAN TAHUNAN (${activeYr})`,
        title: `Laporan Konsolidasi Tahun ${activeYr} Learning & Development`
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
    if (mode === 'year') {
      const y = item.monthKey ? item.monthKey.slice(0, 4) : (item.iso ? item.iso.slice(0, 4) : (item.year ? String(item.year) : ''));
      return y === period;
    }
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
    const assessOnlineRaw = Array.isArray(src.assessmentResults) ? src.assessmentResults : [];
    const lndRosterRaw = typeof getSheetData === 'function'
      ? getSheetData(src, 'lndTrainerList', 'Lnd_Trainer_List', 'lnd_trainer_list')
      : (Array.isArray(src.lndTrainerList) ? src.lndTrainerList : []);
    const lndRosterLen = Array.isArray(lndRosterRaw) ? lndRosterRaw.length : 0;
    const unitListRaw = typeof getSheetData === 'function'
      ? getSheetData(src, 'unitList', 'unit_List', 'unit_list')
      : (Array.isArray(src.unitList) ? src.unitList : []);
    const unitListLen = Array.isArray(unitListRaw) ? unitListRaw.length : 0;
    const mpIntRaw = typeof getSheetData === 'function'
      ? getSheetData(src, 'manpowerInternal', 'manpower_internal')
      : (Array.isArray(src.manpowerInternal) ? src.manpowerInternal : []);
    const mpMitRaw = typeof getSheetData === 'function'
      ? getSheetData(src, 'manpowerMitra', 'manpower_mitra')
      : (Array.isArray(src.manpowerMitra) ? src.manpowerMitra : []);
    const mpAllRaw = Array.isArray(src.manpower) ? src.manpower : [];
    const mpIntWinRef = Array.isArray(window.internalManpowerList) ? window.internalManpowerList : null;
    const mpMitWinRef = Array.isArray(window.mitraManpowerList) ? window.mitraManpowerList : null;
    const curHireKey = (typeof window !== 'undefined' ? `${window.GLOBAL_HIRE_YEAR || 'ALL'}-${window.GLOBAL_HIRE_MONTH || 'ALL'}` : 'ALL-ALL');

    if (
      RPT_CACHE.parsed &&
      RPT_CACHE.realRef === realRaw &&
      RPT_CACHE.compRef === compRaw &&
      RPT_CACHE.heRef === heRaw &&
      RPT_CACHE.actRef === actRaw &&
      RPT_CACHE.evalRef === evalRaw &&
      RPT_CACHE.schedRef === schedRaw &&
      RPT_CACHE.assessOnlineRef === assessOnlineRaw &&
      RPT_CACHE.mpIntRef === mpIntRaw &&
      RPT_CACHE.mpMitRef === mpMitRaw &&
      RPT_CACHE.mpAllRef === mpAllRaw &&
      RPT_CACHE.mpIntWinRef === mpIntWinRef &&
      RPT_CACHE.mpMitWinRef === mpMitWinRef &&
      RPT_CACHE.lndRosterRef === lndRosterRaw &&
      RPT_CACHE.lndRosterLen === lndRosterLen &&
      RPT_CACHE.unitListRef === unitListRaw &&
      RPT_CACHE.unitListLen === unitListLen &&
      RPT_CACHE.hireKey === curHireKey
    ) {
      return RPT_CACHE.parsed;
    }

    const activeRoster = resolveLndRoster(src);

    // --- Lookup Manpower Internal vs Mitra (pakai roster penuh agar filter Date of Hire tidak salah mengelompokkan karyawan internal sebagai kontraktor) ---
    const internalIdSet = new Set();
    const internalNameSet = new Set();
    const rawIntFull = (typeof window !== 'undefined' && window.EXCEL_DATA_RAW)
      ? (Array.isArray(window.EXCEL_DATA_RAW.manpowerInternal) ? window.EXCEL_DATA_RAW.manpowerInternal : (Array.isArray(window.EXCEL_DATA_RAW.manpower_internal) ? window.EXCEL_DATA_RAW.manpower_internal : []))
      : [];
    const internalSource = rawIntFull.length
      ? rawIntFull
      : (mpIntRaw.length
        ? mpIntRaw
        : (mpIntWinRef && mpIntWinRef.length
          ? mpIntWinRef
          : mpAllRaw.filter(m => !(typeof window.isLabourSupplyMitra === 'function' ? window.isLabourSupplyMitra(m) : false))));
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
    const mitraIdSet = new Set();
    const mitraNameSet = new Set();
    const mitraSource = mpMitRaw.length
      ? mpMitRaw
      : (mpMitWinRef && mpMitWinRef.length
        ? mpMitWinRef
        : mpAllRaw.filter(m => typeof window.isLabourSupplyMitra === 'function' && window.isLabourSupplyMitra(m)));
    mitraSource.forEach(m => {
      if (!m || typeof m !== 'object') return;
      const cid = compactEmpId(m.employeeId || m.id);
      const nm = normKey(cleanText(m.employeeName));
      if (cid) mitraIdSet.add(cid);
      if (nm) mitraNameSet.add(nm);
      const co = cleanText(m.company);
      if (!co) return;
      if (cid && !mitraCompanyById.has(cid)) mitraCompanyById.set(cid, co);
      if (nm && !mitraCompanyByName.has(nm)) mitraCompanyByName.set(nm, co);
    });

    const classifyExternalPerson = (empIdComp, empNameNorm, company, statusPeserta) => {
      if (empIdComp && mitraIdSet.has(empIdComp)) return true;
      if (empNameNorm && mitraNameSet.has(empNameNorm)) return true;
      if (!empIdComp && !empNameNorm && !company && !EXTERNAL_STATUS_RE.test(statusPeserta || '')) return false;
      if (hasManpowerInternal) {
        if (empIdComp && internalIdSet.has(empIdComp)) return false;
        if (empNameNorm && internalNameSet.has(empNameNorm) && !EXTERNAL_STATUS_RE.test(statusPeserta || '') && (!company || INTERNAL_COMPANY_RE.test(company))) {
          return false;
        }
        return true;
      }
      if (EXTERNAL_STATUS_RE.test(statusPeserta || '')) return true;
      if (typeof window.isLabourSupplyMitra === 'function' && window.isLabourSupplyMitra({ employeeId: empIdComp, company, entity: statusPeserta })) return true;
      if (company && !INTERNAL_COMPANY_RE.test(company)) return true;
      return false;
    };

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
      const codes = ['paniCompetencyCode', 'mdkaCompetencyCode'].map(f => cleanText(c[f]).toUpperCase()).filter(Boolean);
      // Induksi BUKAN bagian dari Safety Mandatory — jangan pernah masukkan ke katalog 18 modul Safety Mandatory
      if (isInductionTraining(codes[0] || '', label, label, cleanText(c.competencyType), cleanText(c.trainingType))) return;
      if (codes.some(cd => /^(MCG|PGP)-IND-/i.test(cd))) return;
      const keys = [normKey(label), topicEvalKey(label), canonTopicKey(label)].filter(Boolean);
      const isSafety = codes.some(cd => safetyCodeSet.has(cd)) || keys.some(k => safetyTopicSet.has(k));
      if (isSafety) {
        codes.forEach(cd => safetyCodeSet.add(cd));
        keys.forEach(k => safetyTopicSet.add(k));
      }
    });

    const isSafetyMandatoryTraining = (code, trainingLabel, rawTopic, trainingCategory, competencyType) => {
      // Penegasan domain: Induksi berbeda dengan Safety Mandatory!
      if (isInductionTraining(code, trainingLabel, rawTopic, trainingCategory, competencyType)) return false;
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
    const yearSet = new Set();
    const trackPeriod = (wk, mk) => {
      if (wk) weekSet.add(wk);
      if (mk) {
        monthSet.add(mk);
        const y = mk.slice(0, 4);
        if (/^\d{4}$/.test(y)) yearSet.add(y);
      }
    };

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
        const dedupePerson = empIdComp || empNameNorm || personKey;
        const dedupe = [trainerKey, iso, dedupePerson, trainingKey].join('|');
        if (realSeen.has(dedupe)) return;
        realSeen.add(dedupe);
      }

      let isDone = false;
      if (typeof isTrainingRealizationDone === 'function') {
        isDone = isTrainingRealizationDone(r);
      } else {
        isDone = statusKind === 'done' || (statusKind === 'unmarked' && Boolean(personKey && hasTraining && dt));
      }

      const baseTrainingLabel = (code && labelByCode.get(code))
        || (resolvedTopic && labelByName.get(resolvedTopic))
        || topic || code || 'Topik belum diisi';
      const indCanon = canonicalInductionTopic(baseTrainingLabel);
      const trainingLabel = indCanon.label || baseTrainingLabel;

      let hours = code ? hoursByCode.get(code) : undefined;
      if (hours == null && resolvedTopic) hours = hoursByName.get(resolvedTopic);
      if (hours == null && indCanon.hoursKey) hours = hoursByName.get(indCanon.hoursKey);
      if (hours == null && baseTrainingLabel) hours = hoursByName.get(normKey(baseTrainingLabel));
      if (hours == null && topicBase && nameByBase.has(topicBase)) hours = hoursByName.get(nameByBase.get(topicBase));
      if (hours == null) hours = parseHoursAny(r.durationHours || r.trainingDuration || r.duration) || 0;

      const department = cleanText(r.department);
      const trainingCategory = cleanText(r.trainingCategory);
      const competencyType = cleanText(r.competencyType);
      const statusPeserta = cleanText(r.statusPeserta || r.participantStatus || r.entity || r.employeeStatus);
      const company = cleanText(r.company)
        || (empIdComp && mitraCompanyById.get(empIdComp))
        || (empNameNorm && mitraCompanyByName.get(empNameNorm))
        || '';

      // Deteksi Non-Internal / Mitra / Kontraktor Eksternal (konsisten dengan manpowerInternal & manpowerMitra)
      const isExternal = classifyExternalPerson(empIdComp, empNameNorm, company, statusPeserta);

      const isInduction = isInductionTraining(code, trainingLabel, topic, trainingCategory, competencyType);
      const isSafetyMandatory = !isInduction && isSafetyMandatoryTraining(code, trainingLabel, topic, trainingCategory, competencyType);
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
        isExternal, isInduction, isSafetyMandatory, scopeInfo,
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
      const resolvedP = typeof heResolvePerson === 'function' ? heResolvePerson(r) : null;
      const empId = (resolvedP ? resolvedP.id : cleanText(r.employeeId)).toUpperCase();
      const empIdComp = compactEmpId(empId);
      const empName = resolvedP ? resolvedP.name : cleanText(r.employeeName);
      const empNameNorm = normKey(empName);
      const personKey = empId || empNameNorm;
      const rawHeType = cleanText(
        r.trainingType || r.jenisTraining || r['JENIS TRAINING'] || r['Jenis Training'] ||
        r.jenisTrainer || r['JENIS TRAINER'] || r['Jenis Trainer'] ||
        r.training || r.TRAINING || r.trainingCategory || r.kategoriTraining
      );
      const heTypeInfo = normalizeHeTrainingType(rawHeType, kind, r.sourceSheet);
      const actType = heTypeInfo.label;
      const activityKey = normKey(actType + ' ' + unit) || ('__he_' + kind);
      const pp = typeof heExtractPrePost === 'function'
        ? heExtractPrePost(r)
        : {
            pre: parseNumericScoreVal(r.preTestScore != null ? r.preTestScore : r['Nilai Pre-Test']),
            post: parseNumericScoreVal(r.postTestScore != null ? r.postTestScore : r['Nilai Post-Test'])
          };
      const preTestScore = pp.pre != null ? pp.pre : null;
      const postTestScore = pp.post != null ? pp.post : null;
      const directScore = postTestScore != null ? postTestScore : extractRowScore(r, true);
      const score = directScore != null ? directScore : lookupRealizationScoreForHe(empIdComp, empNameNorm, unitNorm);

      const heCompany = cleanText(r.company)
        || (empIdComp && mitraCompanyById.get(empIdComp))
        || (empNameNorm && mitraCompanyByName.get(empNameNorm))
        || '';
      const heIsExternal = classifyExternalPerson(empIdComp, empNameNorm, heCompany, cleanText(r.remarks));

      return {
        kind, iso, date: isFuture ? null : dt, monthKey: mk, weekKey: wk, isFuture,
        isDone, hours, score, preTestScore, postTestScore,
        position: cleanText(r.position),
        crew: cleanText(r.crew),
        departmentGroup: cleanText(r.departmentGroup || r.department || r.section) || areaLabel,
        company: heCompany,
        isExternal: heIsExternal,
        trainer: trainerRoster ? trainerRoster.name : trainer,
        trainerId,
        trainerKey,
        unit, areaKey, areaLabel,
        personKey, empId, empName,
        heTypeKey: heTypeInfo.key,
        heTypeLabel: heTypeInfo.label,
        actType,
        activityKey, activityLabel: actType + (unit !== 'Unit Lainnya' ? ' — ' + unit : '')
      };
    };

    const heRefresh = heSplit.refresh.map(r => parseHeItem(r, 'refresh')).filter(Boolean);
    const heTraining = heSplit.training.map(r => parseHeItem(r, 'training')).filter(Boolean);
    const heAssessment = heSplit.assessment.map(r => parseHeItem(r, 'assessment')).filter(Boolean);
    const heUnclassified = (heSplit.unclassified || []).map(r => parseHeItem(r, 'other')).filter(Boolean);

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
      if (mk && mk <= curMonth) {
        monthSet.add(mk);
        const sy = mk.slice(0, 4);
        if (/^\d{4}$/.test(sy)) yearSet.add(sy);
      }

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
        explicitStatus,
        scopeInfo: classifyProgramScope({
          isSafetyMandatory: isSafetyMandatoryTraining(code, displayTopic, topicLabel, typeRaw, ''),
          trainingCategory: typeRaw,
          competencyType: '',
          trainingLabel: displayTopic,
          rawTopic: topicLabel,
          code,
          department: '',
          trainerGroup: ''
        })
      });
    });

    // --- F. Parse assessmentResults (Competency Assessment Online) ---
    const assessOnlineRows = [];
    assessOnlineRaw.forEach(r => {
      if (!r || typeof r !== 'object') return;
      const validRow = typeof hasAssessmentResultFields === 'function'
        ? hasAssessmentResultFields(r)
        : Boolean(cleanText(r.examId) || cleanText(r.employeeId) || cleanText(r.certificateModuleName));
      if (!validRow) return;
      const dt = parseDateAny(r.submitTime || r.date || r.tanggal || r.examDate);
      if (dt && dt > endToday) return;
      const iso = dt ? isoDate(dt) : '';
      const mk = iso ? iso.slice(0, 7) : '';
      const wk = dt ? isoDate(mondayOf(dt)) : '';
      trackPeriod(wk, mk);
      const ps = cleanText(r.passStatus || r.result || r.status).toLowerCase();
      const isPass = typeof isPassStatus === 'function'
        ? isPassStatus(ps)
        : /\b(pass|passed|lulus|kompeten|competent|ok|done|complete|completed)\b/i.test(ps) && !FAIL_RE.test(ps);
      const isFail = !isPass && FAIL_RE.test(ps);
      const aEmpId = compactEmpId(r.employeeId || r.idEmployee);
      const aEmpNameNorm = normKey(cleanText(r.employeeName || r.name));
      const aCo = cleanText(r.company || r.organizer) || (aEmpId && mitraCompanyById.get(aEmpId)) || '';
      const aIsExternal = classifyExternalPerson(aEmpId, aEmpNameNorm, aCo, cleanText(r.employeeStatus || r.statusPeserta));
      const aModuleName = cleanText(r.certificateModuleName || r.moduleId);
      const aIsSafety = isSafetyMandatoryTraining('', aModuleName, aModuleName, '', '');
      const aScopeInfo = classifyProgramScope({
        isSafetyMandatory: aIsSafety,
        code: '',
        trainingLabel: aModuleName,
        rawTopic: aModuleName,
        trainingCategory: '',
        competencyType: '',
        department: '',
        trainerGroup: ''
      });
      assessOnlineRows.push({
        date: dt,
        iso,
        monthKey: mk,
        weekKey: wk,
        empId: aEmpId,
        isExternal: aIsExternal,
        moduleName: aModuleName,
        isSafetyMandatory: aIsSafety,
        scopeInfo: aScopeInfo,
        score: extractRowScore(r, false),
        isPass,
        isFail
      });
    });

    // Fallback periode berjalan jika seluruh data belum bertanggal
    const curYearStr = String(now.getFullYear());
    if (!weekSet.size) weekSet.add(curWeek);
    if (!monthSet.size) monthSet.add(curMonth);
    if (!yearSet.size) yearSet.add(curYearStr);

    const parsed = {
      realRows,
      heRefresh,
      heTraining,
      heAssessment,
      heUnclassified,
      actRows,
      evalRows,
      schedRows,
      assessOnlineRows,
      hasManpowerInternal,
      roster: activeRoster,
      weeks: Array.from(weekSet).sort().reverse(),
      months: Array.from(monthSet).sort().reverse(),
      years: Array.from(yearSet).sort().reverse()
    };
    RPT_CACHE.realRef = realRaw;
    RPT_CACHE.compRef = compRaw;
    RPT_CACHE.heRef = heRaw;
    RPT_CACHE.actRef = actRaw;
    RPT_CACHE.evalRef = evalRaw;
    RPT_CACHE.schedRef = schedRaw;
    RPT_CACHE.assessOnlineRef = assessOnlineRaw;
    RPT_CACHE.mpIntRef = mpIntRaw;
    RPT_CACHE.mpMitRef = mpMitRaw;
    RPT_CACHE.mpAllRef = mpAllRaw;
    RPT_CACHE.mpIntWinRef = mpIntWinRef;
    RPT_CACHE.mpMitWinRef = mpMitWinRef;
    RPT_CACHE.lndRosterRef = lndRosterRaw;
    RPT_CACHE.lndRosterLen = lndRosterLen;
    RPT_CACHE.unitListRef = unitListRaw;
    RPT_CACHE.unitListLen = unitListLen;
    RPT_CACHE.hireKey = curHireKey;
    RPT_CACHE.parsed = parsed;
    return parsed;
  }

  // =========================================================================
  // 2. MESIN AGREGASI LAPORAN (3 PILAR + TREN PERIODE + EXECUTIVE SCORECARD)
  // =========================================================================
  function buildReportModel(data, overrideOpts) {
    const parsed = getParsedSources(data);
    const hasOverride = Boolean(overrideOpts && typeof overrideOpts === 'object');
    const effMode = hasOverride && ['week', 'month', 'year', 'all'].includes(overrideOpts.mode)
      ? overrideOpts.mode
      : RPT_STATE.mode;
    const mekP = typeof window.__mekanikalPeriods === 'function' ? window.__mekanikalPeriods(data) : { weeks: [], months: [], years: [] };
    const mergeDesc = (a, b) => Array.from(new Set((a || []).concat(b || []))).sort().reverse();
    const periods = effMode === 'week'
      ? mergeDesc(parsed.weeks, mekP.weeks)
      : (effMode === 'month' ? mergeDesc(parsed.months, mekP.months) : (effMode === 'year' ? mergeDesc(parsed.years, mekP.years) : []));
    let effPeriod = hasOverride ? String(overrideOpts.period || '') : RPT_STATE.period;
    if (effMode !== 'all' && !periods.includes(effPeriod)) {
      effPeriod = periods[0] || '';
      if (!hasOverride) RPT_STATE.period = effPeriod;
    }

    const mode = effMode;
    const period = effPeriod;
    const bounds = periodBounds(mode, period);
    const compScope = (hasOverride && overrideOpts.compScope)
      ? (overrideOpts.compScope === 'all' ? 'all' : 'safety')
      : (RPT_STATE.compScope === 'all' ? 'all' : 'safety');
    const heMode = (hasOverride && overrideOpts.heMode) ? overrideOpts.heMode : RPT_STATE.heMode;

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

    const matrixSnapshotAt = (rangeStartTs, cutoffTs) => {
      let dDone = 0;
      defs.forEach(def => {
        const st = deptStatsObj[def.key];
        if (!st) return;
        const t = Number(st.total || 0);
        const ld = Number(st.done || 0);
        if (t <= 0 && Number(st.mp || 0) <= 0) return;
        if (!hasDeptEvents) {
          dDone += Math.min(t, ld);
        } else {
          const de = trendData.deptEvents[def.key];
          if (!de || !Array.isArray(de.ts) || !de.ts.length) dDone += Math.min(t, ld);
          else dDone += Math.max(0, Math.min(t, ld - (de.ts.length - countUpTo(de.ts, cutoffTs))));
        }
      });
      if (Number(sharedStats.total || 0) > 0) {
        const t = Number(sharedStats.total || 0);
        const ld = Number(sharedStats.done || 0);
        if (!hasDeptEvents) {
          dDone += Math.min(t, ld);
        } else {
          const de = trendData.deptEvents['__shared__'];
          if (!de || !Array.isArray(de.ts) || !de.ts.length) dDone += Math.min(t, ld);
          else dDone += Math.max(0, Math.min(t, ld - (de.ts.length - countUpTo(de.ts, cutoffTs))));
        }
      }
      if (!hasDeptEvents && trendData && Array.isArray(trendData.events) && trendData.events.length) {
        const afterEndAll = trendData.events.length - countUpTo(trendData.events, cutoffTs);
        dDone = Math.max(0, Math.min(matrixTarget, dDone - afterEndAll));
      }
      let added = 0;
      if (trendData && Array.isArray(trendData.events) && trendData.events.length && rangeStartTs != null) {
        added = countUpTo(trendData.events, cutoffTs) - countUpTo(trendData.events, rangeStartTs - 1);
      }
      return { done: dDone, added };
    };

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
      const sessKey = (r.iso || 'nodate') + '|' + r.trainingKey;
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
      if (!r.isExternal || r.isInduction || !r.isSafetyMandatory) return;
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

    // Daftar departemen tercakup Safety Mandatory (untuk ringkasan cakupan program & Detail Safety Mandatory)
    const safetyMatrixMeta = window.TRAINING_MATRIX_DEPARTMENT_STATS && window.TRAINING_MATRIX_DEPARTMENT_STATS.safety;
    const safetyTrendData = window.TRAINING_MATRIX_TREND && window.TRAINING_MATRIX_TREND.safety;
    const safetyDeptStatsObj = safetyMatrixMeta?.stats?.deptStats || deptStatsObj || {};
    const safetySharedStats = safetyMatrixMeta?.stats?.sharedSiteStats || { total: 0, done: 0, mp: 0 };
    const safetyCoveredDepts = [];
    defs.forEach(def => {
      const st = safetyDeptStatsObj[def.key];
      if (st && Number(st.total || 0) > 0) safetyCoveredDepts.push(def.shortName || def.label || def.key);
    });

    let safetyJcsDepts = deptRows;
    let safetyJcsTotals = { mp: matrixMp, target: matrixTarget, done: matrixDone, undone: matrixUndone, pct: matrixPct };
    if (compScope !== 'safety' && safetyMatrixMeta && safetyMatrixMeta.stats) {
      const sHasDeptEv = Boolean(safetyTrendData && safetyTrendData.deptEvents && Object.keys(safetyTrendData.deptEvents).length > 0);
      const sDeptDoneAsOf = (dk, t, ld) => {
        if (!usePeriodCutoff || !sHasDeptEv) return Math.min(t, ld);
        const de = safetyTrendData.deptEvents[dk];
        if (!de || !Array.isArray(de.ts) || !de.ts.length) return Math.min(t, ld);
        return Math.max(0, Math.min(t, ld - (de.ts.length - countUpTo(de.ts, bounds.endTs))));
      };
      const sRows = [];
      let sTgt = 0, sDone = 0, sMp = 0;
      defs.forEach(def => {
        const st = safetyDeptStatsObj[def.key];
        if (!st) return;
        const t = Number(st.total || 0), ld = Number(st.done || 0), mp = Number(st.mp || 0);
        if (t <= 0 && mp <= 0) return;
        const d = sDeptDoneAsOf(def.key, t, ld);
        sTgt += t; sDone += d; sMp += mp;
        sRows.push({ key: def.key, name: def.shortName || def.label || def.key, mp, target: t, done: d, undone: Math.max(0, t - d), pct: calcPct(d, t) });
      });
      if (Number(safetySharedStats.total || 0) > 0) {
        const t = Number(safetySharedStats.total || 0), ld = Number(safetySharedStats.done || 0), mp = Number(safetySharedStats.mp || 0);
        const d = sDeptDoneAsOf('__shared__', t, ld);
        sTgt += t; sDone += d; sMp += mp;
        sRows.push({ key: '__shared__', name: 'Departemen Lain / Shared', mp, target: t, done: d, undone: Math.max(0, t - d), pct: calcPct(d, t) });
      }
      if (usePeriodCutoff && !sHasDeptEv && safetyTrendData && Array.isArray(safetyTrendData.events) && safetyTrendData.events.length) {
        sDone = Math.max(0, Math.min(sTgt, sDone - (safetyTrendData.events.length - countUpTo(safetyTrendData.events, bounds.endTs))));
      }
      sRows.sort((a, b) => b.pct - a.pct || b.target - a.target);
      safetyJcsDepts = sRows;
      safetyJcsTotals = { mp: sMp, target: sTgt, done: sDone, undone: Math.max(0, sTgt - sDone), pct: calcPct(sDone, sTgt) };
    }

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

    // Kombinasi Populasi Unit Fisik (unit_List) x Operator Refresh / Training HE / Assessment KIMPER
    const unitListCombo = typeof buildUnitListCombo === 'function'
      ? buildUnitListCombo(data, refreshScopeList, trainingScopeList, assessScopeList)
      : { hasData: false, totalUnits: 0, opsUnitTotal: 0, auxUnitTotal: 0, categoryCount: 0, manufacturerCount: 0, opsRefreshTotal: 0, opsRefreshDone: 0, opsRefreshUndone: 0, opsRefreshPct: 0, opsTrainTotal: 0, opsAssessTotal: 0, opsAssessPass: 0, overallRatioDone: null, familyRows: [], opsFamilies: [], categoryCounts: [], manufacturerCounts: [] };

    // Analisis Nilai Pre-Test & Post-Test HE (per Unit, Departemen, Crew/Posisi, Company, Pelatih, Operator)
    const emptyPrePost = { hasData: false, totalRows: 0, scoredRows: 0, preCount: 0, postCount: 0, pairedCount: 0, avgPre: null, avgPost: null, avgDelta: null, minPre: null, maxPre: null, minPost: null, maxPost: null, pass80Count: 0, pass80Pct: null, uniqueScoredPeople: 0, hasCrewCol: false, crewDimLabel: 'Crew / Posisi', byUnit: [], byDepartment: [], byCrew: [], byCompany: [], byTrainer: [], byOperator: [], isCumulativeFallback: false };
    const prePostScoped = typeof buildHePrePostAnalytics === 'function'
      ? buildHePrePostAnalytics(heDetailSource)
      : emptyPrePost;
    const prePostCum = !prePostScoped.hasData && typeof buildHePrePostAnalytics === 'function'
      ? buildHePrePostAnalytics(parsed.heRefresh.concat(parsed.heTraining, parsed.heAssessment))
      : null;
    const prePostAnalytics = prePostScoped.hasData
      ? { ...prePostScoped, isCumulativeFallback: false }
      : (prePostCum && prePostCum.hasData ? { ...prePostCum, isCumulativeFallback: true } : emptyPrePost);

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
      unitListCombo,
      prePostAnalytics,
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
          trainings: new Map(), // matchKey -> { key, label, sessions: Map, done, undone, manHours, evalSum, evalCount, heTypeLabel }
          heTypes: new Map(),   // heTypeKey -> { key, label, sessions: Map, done, undone, total, manHours }
          done: 0,
          undone: 0,
          jamPeserta: 0,
          evalSum: 0,
          evalCount: 0,
          hePreSum: 0,
          hePreCnt: 0,
          hePostSum: 0,
          hePostCnt: 0
        };
        trainerMap.set(canonKey, t);
      }
      if (sourceTag) {
        t.sources.add(sourceTag);
        if (sourceTag === 'Instruktur HE') t.isHeInstructor = true;
      }
      return t;
    };

    const recordTrainerTraining = (t, label, sessKey, hours, isDone, count, countSession, heTypeLabel) => {
      const cleanLabel = cleanText(label) || 'Pelatihan Umum';
      const mk = topicEvalKey(cleanLabel) || normKey(cleanLabel) || '__general__';
      let item = t.trainings.get(mk);
      if (!item) {
        item = { key: mk, label: cleanLabel, sessions: new Map(), done: 0, undone: 0, manHours: 0, evalSum: 0, evalCount: 0, heTypeLabel: heTypeLabel || '' };
        t.trainings.set(mk, item);
      } else if (heTypeLabel && !item.heTypeLabel) {
        item.heTypeLabel = heTypeLabel;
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

    const recordTrainerHeType = (t, heTypeKey, heTypeLabel, sessKey, hours, isDone, countSession) => {
      const k = heTypeKey || normKey(heTypeLabel) || 'he lainnya';
      const lbl = cleanText(heTypeLabel) || 'Training HE';
      let entry = t.heTypes.get(k);
      if (!entry) {
        entry = { key: k, label: lbl, sessions: new Map(), done: 0, undone: 0, total: 0, manHours: 0 };
        t.heTypes.set(k, entry);
      }
      if (countSession !== false && sessKey) {
        const prev = entry.sessions.has(sessKey) ? entry.sessions.get(sessKey) : 0;
        entry.sessions.set(sessKey, Math.max(prev, hours));
      }
      entry.total += 1;
      if (isDone) {
        entry.done += 1;
        entry.manHours += hours;
      } else {
        entry.undone += 1;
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

    // 3B. Dari HE Record (periode — Refresh, Training HE, Assessment HE & baris unclassified yang memiliki trainer & jenis training)
    const heTrainerRows = parsed.heRefresh.concat(parsed.heTraining, parsed.heAssessment, parsed.heUnclassified || [])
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
      if (r.preTestScore != null) { t.hePreSum += r.preTestScore; t.hePreCnt++; }
      if (r.postTestScore != null) { t.hePostSum += r.postTestScore; t.hePostCnt++; }
      recordTrainerTraining(t, r.activityLabel, sessKey, r.hours, r.isDone, 1, !isPendingRefreshOnly, r.heTypeLabel);
      recordTrainerHeType(t, r.heTypeKey, r.heTypeLabel, sessKey, r.hours, r.isDone, !isPendingRefreshOnly);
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
      internalCount: 0, externalCount: 0,
      people: new Set(),
      sessions: new Set(),
      items: new Map(), // label -> count
      itemStats: new Map(), // label -> { total, done, undone, hours, people:Set, sessions:Set, depts:Set, trainers:Set }
      deptStats: new Map(), // dept -> { total, done, undone }
      depts: new Set()
    });
    const scopeBuckets = {
      safety_mandatory: makeScopeBucket('safety_mandatory', 'Safety Mandatory', 'Mandatory'),
      induction: makeScopeBucket('induction', 'Induksi (Induction)', 'Induksi'),
      he_training: makeScopeBucket('he_training', 'Training HE (Heavy Equipment)', 'HE'),
      processing: makeScopeBucket('processing', 'Training Non-HE — Processing', 'Non-HE'),
      opp: makeScopeBucket('opp', 'Training Non-HE — OPP', 'Non-HE'),
      cdp: makeScopeBucket('cdp', 'Training Non-HE — CDP', 'Non-HE'),
      other_non_he: makeScopeBucket('other_non_he', 'Training Non-HE — Kategori Lainnya', 'Non-HE')
    };
    const pushScopeEntry = (bucketKey, itemLabel, isDone, count, hours, deptLabel, personKey, meta) => {
      const b = scopeBuckets[bucketKey];
      if (!b) return;
      const m = meta || {};
      b.total += count;
      if (isDone) { b.done += count; b.hours += count * hours; }
      else b.undone += count;
      if (m.isExternal === true) b.externalCount += count;
      else if (m.isExternal === false) b.internalCount += count;
      if (personKey) b.people.add(personKey);
      const sessKey = m.iso
        ? (bucketKey === 'he_training' && m.heTypeKey
          ? `${m.iso}|${m.heTypeKey}|${normKey(m.trainer || '')}`
          : `${m.iso}|${normKey(itemLabel)}`)
        : '';
      if (sessKey) b.sessions.add(sessKey);
      if (itemLabel) {
        b.items.set(itemLabel, (b.items.get(itemLabel) || 0) + count);
        let it = b.itemStats.get(itemLabel);
        if (!it) {
          it = { total: 0, done: 0, undone: 0, hours: 0, people: new Set(), sessions: new Set(), depts: new Set(), trainers: new Set() };
          b.itemStats.set(itemLabel, it);
        }
        it.total += count;
        if (isDone) { it.done += count; it.hours += count * hours; } else it.undone += count;
        if (personKey) it.people.add(personKey);
        if (sessKey) it.sessions.add(sessKey);
        if (deptLabel) it.depts.add(deptLabel);
        if (m.trainer) it.trainers.add(m.trainer);
      }
      if (deptLabel) {
        b.depts.add(deptLabel);
        let d = b.deptStats.get(deptLabel);
        if (!d) { d = { total: 0, done: 0, undone: 0 }; b.deptStats.set(deptLabel, d); }
        d.total += count;
        if (isDone) d.done += count; else d.undone += count;
      }
    };
    realInPeriod.forEach(r => {
      const sk = r.scopeInfo ? r.scopeInfo.subScope : 'other_non_he';
      const detailLbl = sk === 'other_non_he' && r.trainingCategory
        ? `${r.trainingCategory}: ${r.trainingLabel}`
        : r.trainingLabel;
      pushScopeEntry(sk, detailLbl, r.isDone, 1, r.hours, r.department, r.empIdComp || r.empNameNorm || r.personKey, {
        iso: r.iso, trainer: r.trainer, isExternal: Boolean(r.isExternal)
      });
    });
    // Sertakan aktivitas HE pada periode (Refresh, Training HE, Assessment HE) ke cakupan Training HE
    refreshPeriodList.concat(trainingPeriodList, assessPeriodList).forEach(r => {
      const unitLbl = r.unit && r.unit !== 'Unit Lainnya' ? `${r.unit} (${r.actType})` : r.actType;
      pushScopeEntry('he_training', unitLbl, r.isDone, 1, r.hours, r.areaLabel, r.personKey, {
        iso: r.iso, trainer: r.trainer, heTypeKey: r.heTypeKey || normKey(r.actType) || r.kind
      });
    });
    // Sertakan Log Aktivitas Trainer unik (tidak duplikat dengan Realisasi/HE)
    actInPeriod.forEach(r => {
      const dedupeKey = r.iso ? (r.trainerKey + '|' + r.iso + '|' + r.programKey) : '';
      if (dedupeKey && countedSessionKeys.has(dedupeKey)) return;
      const sk = r.scopeInfo ? r.scopeInfo.subScope : 'other_non_he';
      pushScopeEntry(sk, r.program, r.isDone, r.peserta, r.hours, '', '', {
        iso: r.iso, trainer: r.trainer
      });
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

    // Hubungkan 18 modul Safety Mandatory ke Matriks JCS Internal (Target, Done, Undone per modul)
    const liveSafetyRows = (window.TRAINING_MATRIX_LIVE_ROWS && window.TRAINING_MATRIX_LIVE_ROWS.safety && Array.isArray(window.TRAINING_MATRIX_LIVE_ROWS.safety.rows) && window.TRAINING_MATRIX_LIVE_ROWS.safety.rows.length)
      ? window.TRAINING_MATRIX_LIVE_ROWS.safety.rows
      : ((typeof TRAINING_MATRIX_INTERNAL !== 'undefined' && Array.isArray(TRAINING_MATRIX_INTERNAL))
        ? TRAINING_MATRIX_INTERNAL.filter(m => m && m.safety)
        : FALLBACK_SAFETY_MANDATORY);

    const safetyJcsCodeMap = new Map();
    const safetyJcsTitleMap = new Map();
    const safetyJcsCanonMap = new Map();
    const safetyJcsModulesAcc = liveSafetyRows.map(m => {
      const target = Number(m.target || 0);
      const liveDone = Number(m.done || 0);
      const hasTs = Array.isArray(m.completionTs) && m.completionTs.length > 0;
      const done = (usePeriodCutoff && hasTs)
        ? Math.max(0, Math.min(target, liveDone - (m.completionTs.length - countUpTo(m.completionTs, bounds.endTs))))
        : Math.min(target, liveDone);
      const undone = Math.max(0, target - done);
      const topPendingDepts = (Array.isArray(m.deptBreakdown) ? m.deptBreakdown : []).map(db => {
        const dT = Number(db.target || 0);
        const dLive = Number(db.done || 0);
        const dDone = (usePeriodCutoff && Array.isArray(db.ts) && db.ts.length)
          ? Math.max(0, Math.min(dT, dLive - (db.ts.length - countUpTo(db.ts, bounds.endTs))))
          : Math.min(dT, dLive);
        return { name: db.name, target: dT, done: dDone, undone: Math.max(0, dT - dDone) };
      }).filter(d => d.undone > 0).sort((a, b) => b.undone - a.undone || a.name.localeCompare(b.name, 'id')).slice(0, 3);

      const mod = {
        code: cleanText(m.code).toUpperCase() || '-',
        title: cleanText(m.title),
        mapped: Boolean(m.mapped !== false && target > 0),
        target,
        done,
        undone,
        pct: calcPct(done, target),
        topPendingDepts,
        sessions: new Set(),
        people: new Set(),
        trainers: new Set(),
        realTotal: 0,
        realInt: 0,
        realExt: 0,
        hours: 0
      };
      if (mod.code && mod.code !== '-') safetyJcsCodeMap.set(mod.code, mod);
      const tNorm = normKey(mod.title);
      if (tNorm) safetyJcsTitleMap.set(tNorm, mod);
      const cNorm = canonTopicKey(mod.title);
      if (cNorm && cNorm.length >= 6) safetyJcsCanonMap.set(cNorm, mod);
      return mod;
    });

    const matchSafetyJcsMod = (code, label, rawTopic) => {
      const c = cleanText(code).toUpperCase();
      if (c && c !== '-' && safetyJcsCodeMap.has(c)) return safetyJcsCodeMap.get(c);
      const lNorm = normKey(label), rNorm = normKey(rawTopic);
      if (lNorm && safetyJcsTitleMap.has(lNorm)) return safetyJcsTitleMap.get(lNorm);
      if (rNorm && safetyJcsTitleMap.has(rNorm)) return safetyJcsTitleMap.get(rNorm);
      const lCanon = canonTopicKey(label), rCanon = canonTopicKey(rawTopic);
      if (lCanon && lCanon.length >= 6 && safetyJcsCanonMap.has(lCanon)) return safetyJcsCanonMap.get(lCanon);
      if (rCanon && rCanon.length >= 6 && safetyJcsCanonMap.has(rCanon)) return safetyJcsCanonMap.get(rCanon);
      return null;
    };

    const extraSafetyRealMap = new Map();
    realInPeriod.forEach(r => {
      if (!r.scopeInfo || r.scopeInfo.subScope !== 'safety_mandatory') return;
      const mod = matchSafetyJcsMod(r.code, r.trainingLabel, r.rawTopic);
      if (mod) {
        mod.realTotal++;
        if (r.isExternal) mod.realExt++;
        else mod.realInt++;
        if (r.isDone) mod.hours += Number(r.hours || 0);
        const sk = r.iso ? `${r.iso}|${r.trainingKey || r.code || '_'}` : '';
        if (sk) mod.sessions.add(sk);
        const pk = r.empIdComp || r.empNameNorm || r.personKey;
        if (pk) mod.people.add(pk);
        if (r.trainer) mod.trainers.add(r.trainer);
      } else {
        const lbl = r.trainingLabel || r.rawTopic || 'Topik Safety Lainnya';
        extraSafetyRealMap.set(lbl, (extraSafetyRealMap.get(lbl) || 0) + 1);
      }
    });
    actInPeriod.forEach(r => {
      const dedupeKey = r.iso ? (r.trainerKey + '|' + r.iso + '|' + r.programKey) : '';
      if (dedupeKey && countedSessionKeys.has(dedupeKey)) return;
      if (!r.scopeInfo || r.scopeInfo.subScope !== 'safety_mandatory') return;
      const mod = matchSafetyJcsMod('', r.program, r.program);
      if (mod) {
        mod.realTotal += Number(r.peserta || 0);
        mod.realInt += Number(r.peserta || 0);
        if (r.isDone) mod.hours += Number(r.peserta || 0) * Number(r.hours || 0);
        const sk = r.iso ? `${r.iso}|${r.programKey || '_'}` : '';
        if (sk) mod.sessions.add(sk);
        if (r.trainer) mod.trainers.add(r.trainer);
      } else {
        const lbl = r.program || 'Aktivitas Safety Lainnya';
        extraSafetyRealMap.set(lbl, (extraSafetyRealMap.get(lbl) || 0) + Number(r.peserta || 0));
      }
    });

    const safetyJcsModules = safetyJcsModulesAcc.map(m => ({
      code: m.code,
      title: m.title,
      mapped: m.mapped,
      target: m.target,
      done: m.done,
      undone: m.undone,
      pct: m.pct,
      topPendingDepts: m.topPendingDepts,
      sessions: m.sessions.size,
      people: m.people.size,
      realTotal: m.realTotal,
      realInt: m.realInt,
      realExt: m.realExt,
      hours: m.hours,
      trainers: Array.from(m.trainers).sort((a, x) => a.localeCompare(x, 'id'))
    })).sort((a, b) => b.undone - a.undone || b.target - a.target || a.title.localeCompare(b.title, 'id'));

    const extraSafetyRealTopics = Array.from(extraSafetyRealMap.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'id'));

    compliance.programScopes = [
      scopeBuckets.safety_mandatory,
      scopeBuckets.induction,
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
      uniquePeople: b.people.size,
      sessionCount: b.sessions.size,
      internalCount: b.internalCount,
      externalCount: b.externalCount,
      topicDetail: Array.from(b.itemStats.entries()).map(([label, s]) => ({
        label, total: s.total, done: s.done, undone: s.undone, hours: s.hours,
        pct: calcPct(s.done, s.total), people: s.people.size, sessions: s.sessions.size,
        depts: Array.from(s.depts).sort((a, x) => a.localeCompare(x, 'id')),
        trainers: Array.from(s.trainers).sort((a, x) => a.localeCompare(x, 'id'))
      })).sort((a, x) => x.total - a.total || a.label.localeCompare(x.label, 'id')),
      deptDetail: Array.from(b.deptStats.entries()).map(([name, s]) => ({
        name, total: s.total, done: s.done, undone: s.undone, pct: calcPct(s.done, s.total)
      })).sort((a, x) => x.total - a.total || a.name.localeCompare(x.name, 'id')),
      ...(b.key === 'safety_mandatory' ? {
        jcsModules: safetyJcsModules,
        jcsSummary: { ...safetyJcsTotals, asOfLabel },
        jcsDepts: safetyJcsDepts,
        extraRealTopics: extraSafetyRealTopics
      } : {}),
      itemCount: b.items.size,
      total: b.total,
      done: b.done,
      undone: b.undone,
      pct: calcPct(b.done, b.total),
      hours: b.hours
    }));

    const finalizeTrainerList = mapObj => Array.from(mapObj.values()).map(t => {
      let jamMengajar = 0;
      t.sessions.forEach(h => { jamMengajar += h; });
      const total = t.done + t.undone;
      const trainings = Array.from(t.trainings.values()).map(item => {
        let teachHrs = 0;
        item.sessions.forEach(h => { teachHrs += h; });
        const itemTotal = item.done + item.undone;
        return {
          label: item.label,
          heTypeLabel: item.heTypeLabel || '',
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

      const heTypes = Array.from((t.heTypes || new Map()).values()).map(ht => {
        let teachHrs = 0;
        ht.sessions.forEach(h => { teachHrs += h; });
        return {
          key: ht.key,
          label: ht.label,
          sesi: ht.sessions.size,
          hours: teachHrs,
          manHours: ht.manHours,
          total: ht.total,
          done: ht.done,
          undone: ht.undone,
          pct: calcPct(ht.done, ht.total)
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
        heTypes,
        heTypesText: heTypes.map(h => `${h.label} (${h.total})`).join(', '),
        sesi: t.sessions.size,
        jamMengajar,
        jamPeserta: t.jamPeserta,
        total,
        done: t.done,
        undone: t.undone,
        pctDone: calcPct(t.done, total),
        pctUndone: calcPct(t.undone, total),
        avgRating: t.evalCount > 0 ? t.evalSum / t.evalCount : null,
        evalCount: t.evalCount,
        heAvgPre: t.hePreCnt > 0 ? t.hePreSum / t.hePreCnt : null,
        heAvgPost: t.hePostCnt > 0 ? t.hePostSum / t.hePostCnt : null,
        heScoreCount: Math.max(t.hePreCnt || 0, t.hePostCnt || 0)
      };
    }).sort((a, b) => b.jamMengajar - a.jamMengajar || b.jamPeserta - a.jamPeserta || b.total - a.total || a.name.localeCompare(b.name, 'id'));

    const allTrainers = finalizeTrainerList(trainerMap);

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

    const matchesGroupFilter = t => {
      if (activeFilter === 'all') return true;
      if (activeFilter === 'other') return !t.isRoster;
      if (!t.isRoster) return false;
      if (activeCatKey) return matchTrainerGroupLocal(t, activeCatKey);
      if (activeFilter === 'he') return t.isHeInstructor || matchTrainerGroupLocal(t, 'heavy equipment');
      return true;
    };

    // Opsi dropdown Pilih Trainer (seluruh trainer sesuai kelompok aktif, termasuk instruktur heRecord)
    const personCandidates = allTrainers.filter(matchesGroupFilter);
    const personOptions = personCandidates.map(t => ({
      key: t.key,
      name: t.name,
      group: t.group,
      isRoster: t.isRoster,
      sesi: t.sesi,
      total: t.total,
      heTypesCount: (t.heTypes || []).length,
      heTypesPreview: (t.heTypes || []).slice(0, 2).map(h => h.label).join(', ')
    }));
    let activePersonKey = RPT_STATE.trainerPerson || 'all';
    if (activePersonKey !== 'all' && !personCandidates.some(t => t.key === activePersonKey)) {
      activePersonKey = 'all';
      RPT_STATE.trainerPerson = 'all';
    }
    const activePersonObj = activePersonKey !== 'all' ? personCandidates.find(t => t.key === activePersonKey) : null;

    // Agregasi daftar Jenis Training dari sheet heRecord untuk kelompok & trainer terpilih (mis. Refresh M, Assessment, Familiarisasi)
    const heTypeStatsMap = new Map();
    let heTypeTotalRows = 0;
    let heTypeTotalDone = 0;
    heTrainerRows.forEach(r => {
      const roster = rosterLookup(r.trainer || r.trainerKey, r.trainerId, activeRoster);
      const canonKey = roster ? roster.nameKey : r.trainerKey;
      const trMeta = trainerMap.get(canonKey);
      const groupStub = trMeta || {
        isRoster: Boolean(roster),
        group: roster ? roster.group : 'Non-L&D / Lainnya',
        isHeInstructor: true
      };
      if (!matchesGroupFilter(groupStub)) return;
      if (activePersonKey !== 'all' && canonKey !== activePersonKey) return;

      heTypeTotalRows++;
      if (r.isDone) heTypeTotalDone++;
      const k = r.heTypeKey || normKey(r.heTypeLabel) || 'he lainnya';
      const lbl = r.heTypeLabel || 'Training HE';
      let entry = heTypeStatsMap.get(k);
      if (!entry) {
        entry = { key: k, value: 'hetype:' + k, label: lbl, total: 0, done: 0, undone: 0, hours: 0, sessions: new Map(), trainers: new Set() };
        heTypeStatsMap.set(k, entry);
      }
      const isPendingRefreshOnly = r.kind === 'refresh' && !r.isDone;
      const sessKey = canonKey + '|' + (r.iso || 'nodate') + '|' + r.activityKey;
      if (!isPendingRefreshOnly) {
        const prevH = entry.sessions.has(sessKey) ? entry.sessions.get(sessKey) : 0;
        entry.sessions.set(sessKey, Math.max(prevH, r.hours));
      }
      entry.total += 1;
      if (r.isDone) entry.done += 1;
      else entry.undone += 1;
      entry.trainers.add(canonKey);
    });
    const heTypeOptions = Array.from(heTypeStatsMap.values()).map(e => {
      let teachHrs = 0;
      e.sessions.forEach(h => { teachHrs += h; });
      return {
        key: e.key,
        value: e.value,
        label: e.label,
        total: e.total,
        done: e.done,
        undone: e.undone,
        pct: calcPct(e.done, e.total),
        sesi: e.sessions.size,
        hours: teachHrs,
        trainerCount: e.trainers.size
      };
    }).sort((a, b) => b.total - a.total || b.hours - a.hours || a.label.localeCompare(b.label, 'id'));

    let activeHeTypeFilter = RPT_STATE.trainerHeType || 'all';
    const activeHeTypeKey = activeHeTypeFilter.startsWith('hetype:') ? activeHeTypeFilter.slice(7) : '';
    if (activeHeTypeKey && !heTypeOptions.some(h => h.key === activeHeTypeKey)) {
      activeHeTypeFilter = 'all';
      RPT_STATE.trainerHeType = 'all';
    } else if (activeHeTypeFilter === 'he_only' && heTypeTotalRows === 0) {
      activeHeTypeFilter = 'all';
      RPT_STATE.trainerHeType = 'all';
    }
    const activeHeTypeObj = activeHeTypeFilter.startsWith('hetype:')
      ? heTypeOptions.find(h => h.value === activeHeTypeFilter)
      : null;
    const activeHeTypeLabel = activeHeTypeFilter === 'he_only'
      ? 'Semua heRecord'
      : (activeHeTypeObj ? activeHeTypeObj.label : '');

    // Bila user memfilter Jenis Training heRecord (mis. Refresh M / Assessment / Familiarisasi / Semua heRecord),
    // agregasikan metrik Section 03 secara presisi langsung dari baris heRecord yang cocok
    let sourceTrainersForView = allTrainers;
    if (activeHeTypeFilter !== 'all') {
      const heOnlyMap = new Map();
      const ensureHeOnlyTrainer = (tKey, tName, tId) => {
        const roster = rosterLookup(tName || tKey, tId, activeRoster);
        const canonKey = roster ? roster.nameKey : tKey;
        let t = heOnlyMap.get(canonKey);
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
            isHeInstructor: true,
            sources: new Set(['heRecord']),
            sessions: new Map(),
            trainings: new Map(),
            heTypes: new Map(),
            done: 0,
            undone: 0,
            jamPeserta: 0,
            evalSum: 0,
            evalCount: 0,
            hePreSum: 0,
            hePreCnt: 0,
            hePostSum: 0,
            hePostCnt: 0
          };
          heOnlyMap.set(canonKey, t);
        }
        return t;
      };
      heTrainerRows.forEach(r => {
        if (activeHeTypeFilter.startsWith('hetype:') && r.heTypeKey !== activeHeTypeFilter.slice(7)) return;
        const t = ensureHeOnlyTrainer(r.trainerKey, r.trainer, r.trainerId);
        const isPendingRefreshOnly = r.kind === 'refresh' && !r.isDone;
        const sessKey = 'H|' + (r.iso || 'nodate') + '|' + r.activityKey;
        if (!isPendingRefreshOnly) {
          const prevH = t.sessions.has(sessKey) ? t.sessions.get(sessKey) : 0;
          t.sessions.set(sessKey, Math.max(prevH, r.hours));
        }
        if (r.isDone) {
          t.done++;
          t.jamPeserta += r.hours;
        } else {
          t.undone++;
        }
        if (r.preTestScore != null) { t.hePreSum += r.preTestScore; t.hePreCnt++; }
        if (r.postTestScore != null) { t.hePostSum += r.postTestScore; t.hePostCnt++; }
        recordTrainerTraining(t, r.activityLabel, sessKey, r.hours, r.isDone, 1, !isPendingRefreshOnly, r.heTypeLabel);
        recordTrainerHeType(t, r.heTypeKey, r.heTypeLabel, sessKey, r.hours, r.isDone, !isPendingRefreshOnly);
      });
      // Tautkan evaluasi pelatihan jika cocok dengan trainer & topik heRecord yang tampil
      evalInPeriod.forEach(ev => {
        if (!ev.trainerKey || ev.rating == null || !Number.isFinite(ev.rating) || ev.rating <= 0) return;
        const roster = rosterLookup(ev.trainerRaw || ev.trainerKey, ev.trainerId, activeRoster);
        const canonKey = roster ? roster.nameKey : ev.trainerKey;
        const t = heOnlyMap.get(canonKey);
        if (!t) return;
        const w = ev.weight || 1;
        let matched = null;
        if (ev.moduleKey) {
          t.trainings.forEach((trItem, k) => {
            if (!matched && (k === ev.moduleKey || k.includes(ev.moduleKey) || ev.moduleKey.includes(k))) matched = trItem;
          });
        }
        if (matched) {
          matched.evalSum += ev.rating * w;
          matched.evalCount += w;
          t.evalSum += ev.rating * w;
          t.evalCount += w;
        }
      });
      sourceTrainersForView = finalizeTrainerList(heOnlyMap);
    }

    // Pemisahan tegas berdasarkan pencocokan thNorm() terhadap Employee_Name di Lnd_Trainer_List
    // (kecuali jika 1 trainer dipilih spesifik di #rpt-tr-person-filter -> tampil langsung sebagai baris individual)
    const listedAllTrainers = allTrainers.filter(t => t.isRoster === true);
    const otherAllTrainers = allTrainers.filter(t => !t.isRoster);

    let listedViewTrainers = [];
    let otherViewTrainers = [];
    if (activePersonKey !== 'all') {
      listedViewTrainers = sourceTrainersForView.filter(t => t.key === activePersonKey);
      otherViewTrainers = [];
    } else {
      listedViewTrainers = activeFilter === 'other'
        ? []
        : sourceTrainersForView.filter(t => t.isRoster === true && matchesGroupFilter(t));
      otherViewTrainers = (activeFilter === 'all' || activeFilter === 'other')
        ? sourceTrainersForView.filter(t => !t.isRoster)
        : [];
    }
    const filteredTrainers = listedViewTrainers.concat(otherViewTrainers);

    const sumTrainers = list => {
      let sesi = 0, jamMengajar = 0, jamPeserta = 0, total = 0, done = 0, undone = 0, evalSum = 0, evalCount = 0;
      let hePreSum = 0, hePreCnt = 0, hePostSum = 0, hePostCnt = 0;
      list.forEach(t => {
        sesi += t.sesi; jamMengajar += t.jamMengajar; jamPeserta += t.jamPeserta;
        total += t.total; done += t.done; undone += t.undone;
        if (t.avgRating != null && t.evalCount > 0) { evalSum += t.avgRating * t.evalCount; evalCount += t.evalCount; }
        if (t.heAvgPre != null && t.heScoreCount > 0) { hePreSum += t.heAvgPre * t.heScoreCount; hePreCnt += t.heScoreCount; }
        if (t.heAvgPost != null && t.heScoreCount > 0) { hePostSum += t.heAvgPost * t.heScoreCount; hePostCnt += t.heScoreCount; }
      });
      return {
        activeCount: list.length,
        sesi, jamMengajar, jamPeserta, total, done, undone,
        pctDone: calcPct(done, total),
        pctUndone: calcPct(undone, total),
        avgRating: evalCount > 0 ? evalSum / evalCount : null,
        evalCount,
        heAvgPre: hePreCnt > 0 ? hePreSum / hePreCnt : null,
        heAvgPost: hePostCnt > 0 ? hePostSum / hePostCnt : null,
        heScoreCount: Math.max(hePreCnt, hePostCnt)
      };
    };

    const buildOtherTrainersAggregate = children => {
      if (!Array.isArray(children) || !children.length) return null;
      const tot = sumTrainers(children);
      const srcSet = new Set();
      const topicAgg = new Map();
      children.forEach(t => {
        if (t.sourcesLabel) {
          String(t.sourcesLabel).split('+').map(s => s.trim()).filter(Boolean).forEach(s => srcSet.add(s));
        }
        (t.trainings || []).forEach(trItem => {
          const tk = topicEvalKey(trItem.label) || normKey(trItem.label) || '__other__';
          let entry = topicAgg.get(tk);
          if (!entry) {
            entry = { label: trItem.label, total: 0, hours: 0, evalSum: 0, evalCount: 0 };
            topicAgg.set(tk, entry);
          }
          entry.total += Number(trItem.total || 0);
          entry.hours += Number(trItem.hours || 0);
          if (trItem.avgScore != null && trItem.evalCount > 0) {
            entry.evalSum += trItem.avgScore * trItem.evalCount;
            entry.evalCount += trItem.evalCount;
          }
        });
      });
      const topTrainings = Array.from(topicAgg.values())
        .sort((a, b) => b.total - a.total || b.hours - a.hours || a.label.localeCompare(b.label, 'id'));
      const topPreviewText = topTrainings.slice(0, 3)
        .map(it => `${it.label} (${fmtInt(it.total)} peserta)`).join('; ');
      return {
        key: '__other_trainers__',
        name: 'Trainer Lainnya (Non-L&D)',
        shortName: `Lainnya (${fmtInt(children.length)} trainer)`,
        id: `${fmtInt(children.length)} trainer lainnya`,
        group: 'Non-L&D / Lainnya',
        groupKey: 'non l d lainnya',
        isRoster: false,
        isOtherAggregate: true,
        count: children.length,
        sourcesLabel: Array.from(srcSet).join(' + ') || 'Non-L&D',
        uniqueTrainingCount: topTrainings.length,
        topTrainings: topTrainings.slice(0, 3),
        trainingsText: `Agregat ${fmtInt(children.length)} trainer non-L&D (${fmtInt(topTrainings.length)} topik)` + (topPreviewText ? ': ' + topPreviewText : ''),
        sesi: tot.sesi,
        jamMengajar: tot.jamMengajar,
        jamPeserta: tot.jamPeserta,
        total: tot.total,
        done: tot.done,
        undone: tot.undone,
        pctDone: tot.pctDone,
        pctUndone: tot.pctUndone,
        avgRating: tot.avgRating,
        evalCount: tot.evalCount,
        heAvgPre: tot.heAvgPre,
        heAvgPost: tot.heAvgPost,
        heScoreCount: tot.heScoreCount,
        children
      };
    };

    const trainerAllTotals = sumTrainers(allTrainers);
    const trainerViewTotals = sumTrainers(filteredTrainers);
    const otherAllAggregate = buildOtherTrainersAggregate(otherAllTrainers);
    const otherAggregate = buildOtherTrainersAggregate(otherViewTrainers);

    // Daftar L&D untuk chart Jam Mengajar (baris individual hanya listedTrainers)
    const lndHoursList = listedViewTrainers;
    const lndHoursTotals = sumTrainers(lndHoursList);
    const excludedNonLndCount = otherAllTrainers.length;

    // Rata-rata Rating Evaluasi per Trainer (Weighted Average langsung dari trainingEvaluation, tanpa "Belum ada eval")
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
    const otherRatingAll = allRatingList.filter(t => !t.isRoster);
    const excludedNonLndRatingCount = otherRatingAll.length;

    const allowedViewKeys = activeHeTypeFilter !== 'all'
      ? new Set(filteredTrainers.map(t => t.key))
      : null;

    let viewRatingList = [];
    let otherRatingView = [];
    if (activePersonKey !== 'all') {
      viewRatingList = allRatingList.filter(t => t.key === activePersonKey && (!allowedViewKeys || allowedViewKeys.has(t.key)));
      otherRatingView = [];
    } else {
      viewRatingList = activeFilter === 'other'
        ? []
        : lndRatingAll.filter(t => {
            if (allowedViewKeys && !allowedViewKeys.has(t.key)) return false;
            if (activeCatKey) return matchTrainerGroupLocal(t, activeCatKey);
            if (activeFilter === 'he') return t.isHeInstructor || matchTrainerGroupLocal(t, 'heavy equipment');
            return true;
          });
      otherRatingView = (activeFilter === 'all' || activeFilter === 'other')
        ? otherRatingAll.filter(t => !allowedViewKeys || allowedViewKeys.has(t.key))
        : [];
    }

    const buildOtherRatingAggregate = list => {
      if (!Array.isArray(list) || !list.length) return null;
      const scoreSum = list.reduce((s, t) => s + t.scoreSum, 0);
      const evalCount = list.reduce((s, t) => s + t.evalCount, 0);
      const evalSessions = list.reduce((s, t) => s + t.evalSessions, 0);
      if (evalCount <= 0) return null;
      return {
        key: '__other_trainers_rating__',
        name: 'Trainer Lainnya (Non-L&D)',
        shortName: `Lainnya (${fmtInt(list.length)} trainer)`,
        group: 'Non-L&D / Lainnya',
        isRoster: false,
        isOtherAggregate: true,
        trainerCount: list.length,
        avgRating: scoreSum / evalCount,
        scoreSum,
        evalCount,
        evalSessions,
        children: list
      };
    };
    const otherRatingAggregate = buildOtherRatingAggregate(otherRatingView);

    // Weighted average keseluruhan (mencakup listed + agregat Lainnya yang tampil di chart)
    const combinedRatingScoreSum = viewRatingList.reduce((s, t) => s + t.scoreSum, 0) + (otherRatingAggregate ? otherRatingAggregate.scoreSum : 0);
    const combinedRatingRespTotal = viewRatingList.reduce((s, t) => s + t.evalCount, 0) + (otherRatingAggregate ? otherRatingAggregate.evalCount : 0);
    const ratingOverallAvg = combinedRatingRespTotal > 0 ? combinedRatingScoreSum / combinedRatingRespTotal : null;
    const ratingRespTotal = combinedRatingRespTotal;

    // Gabungkan daftar lengkap untuk Modal Detail Trainer Lainnya & sheet Excel "Detail Trainer Lainnya"
    // (seluruh otherAllTrainers + trainer non-L&D yang hanya muncul di trainingEvaluation)
    const otherDetailMap = new Map();
    otherAllTrainers.forEach(t => otherDetailMap.set(t.key, t));
    otherRatingAll.forEach(r => {
      if (otherDetailMap.has(r.key)) return;
      otherDetailMap.set(r.key, {
        key: r.key,
        name: r.name,
        id: r.id || '',
        group: 'Non-L&D / Lainnya',
        groupKey: 'non l d lainnya',
        positionTitle: '',
        lndTitle: '',
        department: '',
        isRoster: false,
        isHeInstructor: false,
        sourcesLabel: 'Evaluasi',
        trainings: [{ label: 'Evaluasi Pelatihan', sesi: r.evalSessions, hours: 0, manHours: 0, total: 0, done: 0, undone: 0, avgScore: r.avgRating, evalCount: r.evalCount, evalOnly: true }],
        trainingsText: `Evaluasi Pelatihan (Avg ${r.avgRating.toFixed(2)}, ${r.evalCount} resp)`,
        sesi: 0,
        jamMengajar: 0,
        jamPeserta: 0,
        total: 0,
        done: 0,
        undone: 0,
        pctDone: 0,
        pctUndone: 0,
        avgRating: r.avgRating,
        evalCount: r.evalCount,
        heAvgPre: null,
        heAvgPost: null,
        heScoreCount: 0
      });
    });
    const otherDetailList = Array.from(otherDetailMap.values())
      .sort((a, b) => b.jamMengajar - a.jamMengajar || b.jamPeserta - a.jamPeserta || b.total - a.total || (b.avgRating || 0) - (a.avgRating || 0) || a.name.localeCompare(b.name, 'id'));

    const trainer = {
      groupFilter: activeFilter,
      activeCategoryLabel: activeCatObj ? activeCatObj.label : (activeFilter === 'he' ? 'Heavy Equipment' : ''),
      categoryOptions,
      personFilter: activePersonKey,
      activePersonName: activePersonObj ? activePersonObj.name : '',
      personOptions,
      heTypeFilter: activeHeTypeFilter,
      activeHeTypeLabel,
      heTypeOptions,
      heTypeTotalRows,
      heTypeTotalDone,
      rosterMeta: {
        isLive: Boolean(activeRoster.isLive),
        sourceLabel: activeRoster.sourceLabel || 'Fallback TH_TRAINER_ROSTER',
        count: (activeRoster.list || []).length,
        groups: activeRoster.groups || []
      },
      allList: allTrainers,
      listedTrainers: listedViewTrainers,
      listedAllTrainers,
      otherTrainers: otherViewTrainers,
      otherAllTrainers,
      otherAggregate,
      otherAllAggregate,
      otherDetailList,
      viewList: filteredTrainers,
      allTotals: trainerAllTotals,
      viewTotals: trainerViewTotals,
      lndAllList: listedAllTrainers,
      lndHoursList,
      lndHoursTotals,
      excludedNonLndCount,
      allRatingList,
      lndRatingAll,
      otherRatingAll,
      otherRatingAggregate,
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
    } else if (mode === 'year' && /^\d{4}$/.test(period)) {
      const y = parseInt(period, 10);
      for (let m = 1; m <= 12; m++) {
        const mk = `${y}-${pad2(m)}`;
        const b = {
          key: mk,
          label: MON_SHORT[m - 1],
          fullLabel: fmtMonthLabel(mk),
          done: 0, undone: 0, total: 0, pct: 0, manHours: 0
        };
        trendBuckets.push(b);
        bucketMap.set(mk, b);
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

    // 4B. TIMELINE LENGKAP PER MINGGU & TIMELINE HARIAN KHUSUS (PESERTA + SESI PER HARI)
    let weeklyTimeline = null;
    let dailyTimeline = null;
    if (typeof window !== 'undefined' && (window.LndWeeklyTimeline || window.LndDailyTimeline)) {
      const wtItems = [];
      const wtCounted = new Set();
      parsed.realRows.forEach(r => {
        if (!r.date || !r.iso) return;
        wtItems.push({
          date: r.date,
          done: r.isDone ? 1 : 0,
          undone: r.isDone ? 0 : 1,
          hours: r.isDone ? Number(r.hours || 0) : 0,
          topic: r.trainingLabel || r.training || r.topic || 'Pelatihan',
          trainer: r.trainer || '',
          source: 'Realisasi',
          sessionKey: 'real|' + (r.trainingKey || normKey(r.trainingLabel || r.training || ''))
        });
        if (r.trainerKey) {
          const rm = rosterLookup(r.trainer || r.trainerKey, r.trainerId, activeRoster);
          const ck = rm ? rm.nameKey : r.trainerKey;
          wtCounted.add(`${ck}|${r.iso}|${r.trainingKey}`);
          wtCounted.add(`${r.trainerKey}|${r.iso}|${r.trainingKey}`);
        }
      });
      const heAllForWt = parsed.heRefresh.concat(parsed.heTraining, parsed.heAssessment, parsed.heUnclassified || []);
      heAllForWt.forEach(r => {
        if (!r.date || !r.iso || !r.trainerKey) return;
        wtItems.push({
          date: r.date,
          done: r.isDone ? 1 : 0,
          undone: r.isDone ? 0 : 1,
          hours: r.isDone ? Number(r.hours || 0) : 0,
          topic: [r.trainingType || r.heLabel || 'HE', r.unit || ''].filter(Boolean).join(' — '),
          trainer: r.trainer || '',
          source: 'HE',
          sessionKey: 'he|' + (r.heTypeKey || r.activityKey || 'he') + '|' + (r.trainerKey || '')
        });
        const rm = rosterLookup(r.trainer || r.trainerKey, r.trainerId, activeRoster);
        const ck = rm ? rm.nameKey : r.trainerKey;
        wtCounted.add(`${ck}|${r.iso}|${r.activityKey}`);
        wtCounted.add(`${r.trainerKey}|${r.iso}|${r.activityKey}`);
      });
      parsed.actRows.forEach(r => {
        if (!r.date || !r.iso) return;
        const rm = r.trainerKey ? rosterLookup(r.trainer || r.trainerKey, r.trainerId, activeRoster) : null;
        const ck = rm ? rm.nameKey : (r.trainerKey || '');
        const dk1 = ck ? `${ck}|${r.iso}|${r.programKey}` : '';
        const dk2 = r.trainerKey ? `${r.trainerKey}|${r.iso}|${r.programKey}` : '';
        if ((dk1 && wtCounted.has(dk1)) || (dk2 && wtCounted.has(dk2))) return;
        const cnt = Number(r.peserta || 0);
        if (cnt <= 0) return;
        wtItems.push({
          date: r.date,
          done: r.isDone ? cnt : 0,
          undone: r.isDone ? 0 : cnt,
          hours: r.isDone ? cnt * Number(r.hours || 0) : 0,
          topic: r.program || 'Aktivitas Trainer',
          trainer: r.trainer || '',
          source: 'Log Trainer',
          sessionKey: 'log|' + (r.programKey || normKey(r.program || ''))
        });
      });
      const wtYearFilter = (mode === 'year' && /^\d{4}$/.test(period))
        ? period
        : ((typeof window !== 'undefined' && window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL')
          ? String(window.GLOBAL_YEAR_FILTER)
          : '');
      if (window.LndWeeklyTimeline) {
        weeklyTimeline = window.LndWeeklyTimeline.buildCountTimeline({
          items: wtItems,
          getDate: it => it.date,
          getValues: it => [it.done + it.undone],
          getHours: it => it.hours,
          series: [
            { key: 'total', label: 'Jumlah Peserta', color: '#1D3B2F' }
          ],
          unitLabel: 'peserta',
          showHours: true,
          showPct: false,
          yearFilter: wtYearFilter,
          highlight: { mode, period }
        });
      }
      if (window.LndDailyTimeline) {
        const dtFocusMonth = (mode === 'month' && /^\d{4}-\d{2}$/.test(period))
          ? period
          : ((mode === 'week' && /^\d{4}-\d{2}-\d{2}$/.test(period)) ? period.slice(0, 7) : '');
        dailyTimeline = window.LndDailyTimeline.build({
          items: wtItems,
          getDate: it => it.date,
          getCount: it => it.done + it.undone,
          getDone: it => it.done,
          getUndone: it => it.undone,
          getHours: it => it.hours,
          getTopic: it => it.topic,
          getTrainer: it => it.trainer,
          getSource: it => it.source,
          getSessionKey: it => it.sessionKey,
          yearFilter: wtYearFilter,
          focusMonth: dtFocusMonth,
          highlightWeekStart: mode === 'week' && bounds.start ? isoDate(bounds.start) : '',
          highlightWeekEnd: mode === 'week' && bounds.end ? isoDate(bounds.end) : '',
          unitLabel: 'peserta',
          splitDoneUndone: true
        });
      }
    }

    // -----------------------------------------------------------------------
    // 5. EXECUTIVE SUMMARY & KPI DASHBOARD SCORECARD (6 METRIK UTAMA — IKUT SEMUA FILTER)
    // -----------------------------------------------------------------------
    const applyReportFiltersToScorecard = !hasOverride || Boolean(overrideOpts && overrideOpts.applyReportFilters);
    const hasTrainerFilter = applyReportFiltersToScorecard && (
      activeFilter !== 'all' || activePersonKey !== 'all' || activeHeTypeFilter !== 'all'
    );
    const matchesScorecardTrainer = (trainerName, trainerId, isHeSource, heTypeKey) => {
      if (!hasTrainerFilter) return true;
      if (activeHeTypeFilter !== 'all') {
        if (!isHeSource) return false;
        if (activeHeTypeFilter.startsWith('hetype:')) {
          const wanted = activeHeTypeFilter.slice(7);
          if (heTypeKey !== wanted) return false;
        }
      }
      const roster = rosterLookup(trainerName, trainerId, activeRoster);
      const canonKey = roster ? roster.nameKey : normKey(trainerName);
      if (activePersonKey !== 'all' && canonKey !== activePersonKey) return false;
      const trMeta = trainerMap.get(canonKey);
      const stub = trMeta || {
        isRoster: Boolean(roster),
        group: roster ? roster.group : 'Non-L&D / Lainnya',
        isHeInstructor: Boolean(isHeSource || (roster && roster.isHeInstructor))
      };
      return matchesGroupFilter(stub);
    };

    const scRealSessionKeys = new Set();
    const scRealIntSessionKeys = new Set();
    const scRealExtSessionKeys = new Set();
    const scRealDateTopicKeys = new Set();
    const realHeSessionByDateTrainer = new Map();
    const scHeSessionKeys = new Set();
    const scHeIntSessionKeys = new Set();
    const scHeExtSessionKeys = new Set();
    const scHeDedupedKeys = new Set();
    const scActSessionKeys = new Set();
    const scSessionDetailMap = new Map();
    const countSplitSet = (allS, intS, extS) => {
      let intOnly = 0, extOnly = 0, mixed = 0;
      allS.forEach(k => {
        const hi = intS.has(k), he = extS.has(k);
        if (hi && he) mixed++;
        else if (hi) intOnly++;
        else if (he) extOnly++;
      });
      return { total: allS.size, intOnly, extOnly, mixed, intTotal: intS.size, extTotal: extS.size };
    };
    const calcSessionSplit = (rAll, rInt, rExt, hAll, hInt, hExt, aAll) => {
      const r = countSplitSet(rAll, rInt, rExt);
      const h = countSplitSet(hAll, hInt, hExt);
      const a = aAll ? aAll.size : 0;
      return {
        total: r.total + h.total + a,
        intOnly: r.intOnly + h.intOnly + a,
        extOnly: r.extOnly + h.extOnly,
        mixed: r.mixed + h.mixed,
        intTotal: r.intTotal + h.intTotal + a,
        extTotal: r.extTotal + h.extTotal
      };
    };
    const SC_GROUP_LABELS = {
      safety: 'Safety Mandatory',
      induction: 'Induksi',
      he: 'HE',
      other: 'Lainnya'
    };
    const SC_SUB_LABELS = {
      safety_mandatory: 'Safety Mandatory',
      induction: 'Induksi',
      he_training: 'Heavy Equipment',
      processing: 'Processing',
      opp: 'OPP',
      cdp: 'CDP',
      other_non_he: 'General / Non-HE'
    };
    const fmtSessionDate = (dt, iso) => {
      if (!dt || !iso) return 'Tanpa Tanggal';
      return `${dt.getDate()} ${MON_SHORT[dt.getMonth()] || ''} ${dt.getFullYear()}`;
    };
    const recordSessionDetail = (sourceKey, sourceLabel, sk, info) => {
      const mapKey = sourceKey + '|' + sk;
      let entry = scSessionDetailMap.get(mapKey);
      if (!entry) {
        entry = {
          key: mapKey,
          sessionKey: sk,
          sourceKey,
          source: sourceLabel,
          iso: info.iso || '',
          dateLabel: fmtSessionDate(info.date, info.iso),
          monthKey: info.monthKey || '',
          topic: info.topic || 'Pelatihan',
          baseTopic: info.topic || 'Pelatihan',
          subScope: info.subScope || 'other_non_he',
          subProgram: SC_SUB_LABELS[info.subScope] || 'General / Non-HE',
          groupKey: info.groupKey || 'other',
          groupLabel: SC_GROUP_LABELS[info.groupKey] || 'Lainnya',
          trainer: info.trainer || '—',
          trainersSet: new Set(),
          unitsSet: new Set(),
          hours: Number(info.hours || 0),
          participants: 0,
          intCount: 0,
          extCount: 0,
          hasInt: false,
          hasExt: false,
          manHours: 0
        };
        scSessionDetailMap.set(mapKey, entry);
      } else {
        if (Number(info.hours || 0) > entry.hours) entry.hours = Number(info.hours || 0);
      }
      if (info.trainer && info.trainer !== '—') entry.trainersSet.add(info.trainer);
      if (info.unit && info.unit !== 'Unit Lainnya') entry.unitsSet.add(info.unit);
      if (info.isExternal) entry.hasExt = true;
      else entry.hasInt = true;
      const addP = Number(info.addParticipants || 0);
      if (addP > 0) {
        entry.participants += addP;
        if (info.isExternal) entry.extCount += addP;
        else entry.intCount += addP;
      }
      entry.manHours += Number(info.addManHours || 0);
    };
    const scUniquePeopleSet = new Set();
    const scUniqueIntSet = new Set();
    const scUniqueExtSet = new Set();
    const scUniqueNonIndSet = new Set();
    const scUniqueNonIndIntSet = new Set();
    const scUniqueNonIndExtSet = new Set();
    const scUniqueIndSet = new Set();
    let scNonIndAttInt = 0, scNonIndAttExt = 0;
    const scScopeCounts = new Map();
    const scScopeIntCounts = new Map();
    const scScopeExtCounts = new Map();
    const scBucketOf = subScope => {
      if (subScope === 'safety_mandatory') return 'safety';
      if (subScope === 'induction') return 'induction';
      if (subScope === 'he_training') return 'he';
      return 'other';
    };
    const makeScBd = () => ({
      realSessions: new Set(),
      realIntSessions: new Set(),
      realExtSessions: new Set(),
      heSessions: new Set(),
      heIntSessions: new Set(),
      heExtSessions: new Set(),
      actSessions: new Set(),
      planned: 0,
      manHours: 0,
      intHours: 0,
      extHours: 0,
      teachSessions: new Map(),
      uniquePeople: new Set(),
      uniqueInt: new Set(),
      uniqueExt: new Set(),
      attDone: 0,
      attInt: 0,
      attExt: 0,
      recTotal: 0,
      recDone: 0,
      recIntTotal: 0,
      recIntDone: 0,
      recExtTotal: 0,
      recExtDone: 0,
      logParticipants: 0,
      assessTotal: 0,
      assessInt: 0,
      assessExt: 0,
      assessPass: 0,
      assessEval: 0
    });
    const scBd = {
      safety: makeScBd(),
      induction: makeScBd(),
      he: makeScBd(),
      other: makeScBd()
    };
    const isYearlyMode = mode === 'year' && /^\d{4}$/.test(period);
    const scMonthlyMonths = [];
    const scMonthlyMap = new Map();
    if (isYearlyMode) {
      const yNum = parseInt(period, 10);
      const endTodayTs = endToday.getTime();
      for (let m = 1; m <= 12; m++) {
        const mk = `${yNum}-${pad2(m)}`;
        const mStart = new Date(yNum, m - 1, 1, 0, 0, 0, 0);
        const mEnd = new Date(yNum, m, 0, 23, 59, 59, 999);
        const isFutureMonth = mStart.getTime() > endTodayTs;
        const effEndTs = Math.min(mEnd.getTime(), endTodayTs);
        const mSnap = !isFutureMonth ? matrixSnapshotAt(mStart.getTime(), effEndTs) : { done: null, added: 0 };
        const makeMGroup = () => ({ ...makeScBd(), scopes: new Set() });
        const mObj = {
          monthKey: mk,
          monthNum: m,
          label: MON_SHORT[m - 1],
          fullLabel: fmtMonthLabel(mk),
          isFuture: isFutureMonth,
          jcsDone: mSnap.done,
          jcsTarget: matrixTarget,
          jcsPct: mSnap.done != null ? calcPct(mSnap.done, matrixTarget) : null,
          jcsAdded: mSnap.added,
          mitraSafetyTotal: 0,
          mitraSafetyDone: 0,
          groups: {
            all: makeMGroup(),
            safety: makeMGroup(),
            induction: makeMGroup(),
            he: makeMGroup(),
            other: makeMGroup()
          }
        };
        scMonthlyMonths.push(mObj);
        scMonthlyMap.set(mk, mObj);
      }
    }
    const withMonthBuckets = (mk, bk, fn) => {
      if (!isYearlyMode || !mk) return;
      const mObj = scMonthlyMap.get(mk);
      if (!mObj) return;
      fn(mObj.groups.all, mObj);
      if (bk && mObj.groups[bk]) fn(mObj.groups[bk], mObj);
    };
    const addMonthTeach = (g, trainerKey, sessKey, hrs) => {
      if (!trainerKey) return;
      const k = trainerKey + '|' + sessKey;
      const prev = g.teachSessions.has(k) ? g.teachSessions.get(k) : 0;
      g.teachSessions.set(k, Math.max(prev, Number(hrs || 0)));
    };
    const addBdTeach = (bk, trainerKey, sessKey, hrs) => {
      if (!trainerKey) return;
      const k = trainerKey + '|' + sessKey;
      const m = scBd[bk].teachSessions;
      const prev = m.has(k) ? m.get(k) : 0;
      m.set(k, Math.max(prev, Number(hrs || 0)));
    };
    const addScopeHit = (sk, isExt) => {
      if (!sk) return;
      scScopeCounts.set(sk, (scScopeCounts.get(sk) || 0) + 1);
      if (isExt) scScopeExtCounts.set(sk, (scScopeExtCounts.get(sk) || 0) + 1);
      else scScopeIntCounts.set(sk, (scScopeIntCounts.get(sk) || 0) + 1);
    };
    let scManHours = 0;
    let scManHoursInt = 0;
    let scManHoursExt = 0;
    let scIndividualAttendances = 0;
    let scAttInt = 0;
    let scAttExt = 0;
    let scLogOnlyParticipants = 0;
    let scMitraSafetyTotal = 0;
    let scMitraSafetyDone = 0;
    const scMitraSafetyPeopleSet = new Set();

    // Realisasi training pada periode (mengikuti filter trainer/HE bila aktif)
    realInPeriod.forEach(r => {
      if (!matchesScorecardTrainer(r.trainer || r.trainerKey, r.trainerId, false, '')) return;
      const pk = r.empIdComp || r.empNameNorm || r.personKey;
      const subSk = r.scopeInfo ? r.scopeInfo.subScope : 'other_non_he';
      const bk = scBucketOf(subSk);
      const bd = scBd[bk];
      bd.recTotal++;
      if (r.isExternal) bd.recExtTotal++;
      else bd.recIntTotal++;
      if (r.isDone) {
        bd.recDone++;
        if (r.isExternal) bd.recExtDone++;
        else bd.recIntDone++;
      }
      addBdTeach(bk, r.trainerKey, 'R|' + (r.iso || 'nodate') + '|' + r.trainingKey, r.hours);
      if (r.isExternal && !r.isInduction && r.isSafetyMandatory) {
        scMitraSafetyTotal++;
        if (r.isDone) scMitraSafetyDone++;
        if (pk) scMitraSafetyPeopleSet.add(pk);
      }
      withMonthBuckets(r.monthKey, bk, (g, mObj) => {
        g.recTotal++;
        if (r.isExternal) g.recExtTotal++;
        else g.recIntTotal++;
        if (r.isDone) {
          g.recDone++;
          if (r.isExternal) g.recExtDone++;
          else g.recIntDone++;
        }
        addMonthTeach(g, r.trainerKey, 'R|' + (r.iso || 'nodate') + '|' + r.trainingKey, r.hours);
        if (r.isExternal && !r.isInduction && r.isSafetyMandatory && g === mObj.groups.all) {
          mObj.mitraSafetyTotal++;
          if (r.isDone) mObj.mitraSafetyDone++;
        }
        if (!r.isDone) return;
        const mSk = (r.iso || 'nodate') + '|' + (r.trainingKey || r.code || '_');
        g.realSessions.add(mSk);
        if (r.isExternal) g.realExtSessions.add(mSk);
        else g.realIntSessions.add(mSk);
        const mHrs = Number(r.hours || 0);
        g.manHours += mHrs;
        if (r.isExternal) g.extHours += mHrs;
        else g.intHours += mHrs;
        g.attDone++;
        if (r.isExternal) g.attExt++;
        else g.attInt++;
        if (pk) {
          g.uniquePeople.add(pk);
          if (r.isExternal) g.uniqueExt.add(pk);
          else g.uniqueInt.add(pk);
        }
        if (subSk) g.scopes.add(subSk);
      });
      if (!r.isDone) return;
      const sk = (r.iso || 'nodate') + '|' + (r.trainingKey || r.code || '_');
      scRealSessionKeys.add(sk);
      bd.realSessions.add(sk);
      if (r.iso) {
        if (r.trainingKey || r.code) scRealDateTopicKeys.add(r.iso + '|' + (r.trainingKey || r.code));
        const lblKey = normKey(r.trainingLabel);
        if (lblKey) scRealDateTopicKeys.add(r.iso + '|' + lblKey);
        if (subSk === 'he_training' && r.trainerKey && !realHeSessionByDateTrainer.has(r.iso + '|' + r.trainerKey)) {
          realHeSessionByDateTrainer.set(r.iso + '|' + r.trainerKey, sk);
        }
      }
      if (r.isExternal) {
        scRealExtSessionKeys.add(sk);
        bd.realExtSessions.add(sk);
      } else {
        scRealIntSessionKeys.add(sk);
        bd.realIntSessions.add(sk);
      }
      const hrs = Number(r.hours || 0);
      recordSessionDetail('real', 'Realisasi', sk, {
        date: r.date,
        iso: r.iso,
        monthKey: r.monthKey,
        topic: r.trainingLabel || r.rawTopic || r.code || 'Pelatihan',
        subScope: subSk,
        groupKey: bk,
        trainer: r.trainer || '—',
        hours: hrs,
        isExternal: r.isExternal,
        addParticipants: 1,
        addManHours: hrs
      });
      scManHours += hrs;
      bd.manHours += hrs;
      if (r.isExternal) {
        scManHoursExt += hrs;
        bd.extHours += hrs;
      } else {
        scManHoursInt += hrs;
        bd.intHours += hrs;
      }
      scIndividualAttendances++;
      bd.attDone++;
      if (r.isExternal) {
        scAttExt++;
        if (bk !== 'induction') scNonIndAttExt++;
        bd.attExt++;
      } else {
        scAttInt++;
        if (bk !== 'induction') scNonIndAttInt++;
        bd.attInt++;
      }
      if (pk) {
        scUniquePeopleSet.add(pk);
        if (bk === 'induction') scUniqueIndSet.add(pk);
        else {
          scUniqueNonIndSet.add(pk);
          if (r.isExternal) scUniqueNonIndExtSet.add(pk);
          else scUniqueNonIndIntSet.add(pk);
        }
        bd.uniquePeople.add(pk);
        if (r.isExternal) {
          scUniqueExtSet.add(pk);
          bd.uniqueExt.add(pk);
        } else {
          scUniqueIntSet.add(pk);
          bd.uniqueInt.add(pk);
        }
      }
      addScopeHit(subSk, r.isExternal);
    });

    // HE Record (mengikuti heMode: 'all' = kumulatif, 'period'/'hybrid' = periode terpilih + filter trainer/HE)
    const scHeRefreshSource = (applyReportFiltersToScorecard && heMode === 'all') ? refreshScopeList : refreshPeriodList;
    const scHeTrainingSource = (applyReportFiltersToScorecard && heMode === 'all') ? trainingScopeList : trainingPeriodList;
    const scHeAssessSource = (applyReportFiltersToScorecard && heMode === 'all') ? assessScopeList : assessPeriodList;
    const scHeExecList = scHeRefreshSource.filter(r => r.isDone)
      .concat(scHeTrainingSource, scHeAssessSource)
      .filter(r => matchesScorecardTrainer(r.trainer || r.trainerKey, r.trainerId, true, r.heTypeKey || normKey(r.heTypeLabel) || 'he lainnya'));

    scHeExecList.forEach(r => {
      const heActKey = r.heTypeKey || normKey(r.actType) || r.kind || '_';
      const sk = (r.iso || 'nodate') + '|' + heActKey + '|' + (r.trainerKey || '_');
      const crossHeKey = (r.iso && r.trainerKey) ? (r.iso + '|' + r.trainerKey) : '';
      const dupRealSk = crossHeKey ? realHeSessionByDateTrainer.get(crossHeKey) : '';
      const bd = scBd.he;
      bd.recTotal++;
      if (r.isExternal) bd.recExtTotal++;
      else bd.recIntTotal++;
      if (dupRealSk) {
        scHeDedupedKeys.add(sk);
        if (r.isExternal) {
          scRealExtSessionKeys.add(dupRealSk);
          bd.realExtSessions.add(dupRealSk);
        } else {
          scRealIntSessionKeys.add(dupRealSk);
          bd.realIntSessions.add(dupRealSk);
        }
        const existingReal = scSessionDetailMap.get('real|' + dupRealSk);
        if (existingReal) {
          if (r.isExternal) existingReal.hasExt = true;
          else existingReal.hasInt = true;
          if (r.unit && r.unit !== 'Unit Lainnya') existingReal.unitsSet.add(r.unit);
        }
      } else {
        scHeSessionKeys.add(sk);
        bd.heSessions.add(sk);
        if (r.isExternal) {
          scHeExtSessionKeys.add(sk);
          bd.heExtSessions.add(sk);
        } else {
          scHeIntSessionKeys.add(sk);
          bd.heIntSessions.add(sk);
        }
      }
      addBdTeach('he', r.trainerKey, 'H|' + (r.iso || 'nodate') + '|' + r.activityKey, r.hours);
      if (r.isDone) {
        const hrs = Number(r.hours || 0);
        scManHours += hrs;
        bd.manHours += hrs;
        bd.recDone++;
        if (r.isExternal) {
          scManHoursExt += hrs;
          bd.extHours += hrs;
          bd.recExtDone++;
        } else {
          scManHoursInt += hrs;
          bd.intHours += hrs;
          bd.recIntDone++;
        }
        scIndividualAttendances++;
        bd.attDone++;
        if (r.isExternal) {
          scAttExt++;
          scNonIndAttExt++;
          bd.attExt++;
        } else {
          scAttInt++;
          scNonIndAttInt++;
          bd.attInt++;
        }
      }
      if (r.personKey) {
        scUniquePeopleSet.add(r.personKey);
        scUniqueNonIndSet.add(r.personKey);
        if (r.isExternal) scUniqueNonIndExtSet.add(r.personKey);
        else scUniqueNonIndIntSet.add(r.personKey);
        bd.uniquePeople.add(r.personKey);
        if (r.isExternal) {
          scUniqueExtSet.add(r.personKey);
          bd.uniqueExt.add(r.personKey);
        } else {
          scUniqueIntSet.add(r.personKey);
          bd.uniqueInt.add(r.personKey);
        }
      }
      addScopeHit('he_training', r.isExternal);
      if (!dupRealSk) {
        recordSessionDetail('he', 'HE Record', sk, {
          date: r.date,
          iso: r.iso,
          monthKey: r.monthKey,
          topic: r.actType || 'Training / Assessment HE',
          unit: r.unit,
          subScope: 'he_training',
          groupKey: 'he',
          trainer: r.trainer || '—',
          hours: r.hours,
          isExternal: r.isExternal,
          addParticipants: r.isDone ? 1 : 0,
          addManHours: r.isDone ? Number(r.hours || 0) : 0
        });
      }
      withMonthBuckets(r.monthKey, 'he', g => {
        if (dupRealSk) {
          if (r.isExternal) g.realExtSessions.add(dupRealSk);
          else g.realIntSessions.add(dupRealSk);
        } else {
          g.heSessions.add(sk);
          if (r.isExternal) g.heExtSessions.add(sk);
          else g.heIntSessions.add(sk);
        }
        g.recTotal++;
        if (r.isExternal) g.recExtTotal++;
        else g.recIntTotal++;
        addMonthTeach(g, r.trainerKey, 'H|' + (r.iso || 'nodate') + '|' + r.activityKey, r.hours);
        if (r.isDone) {
          const hrs = Number(r.hours || 0);
          g.manHours += hrs;
          g.recDone++;
          if (r.isExternal) {
            g.extHours += hrs;
            g.recExtDone++;
          } else {
            g.intHours += hrs;
            g.recIntDone++;
          }
          g.attDone++;
          if (r.isExternal) g.attExt++;
          else g.attInt++;
        }
        if (r.personKey) {
          g.uniquePeople.add(r.personKey);
          if (r.isExternal) g.uniqueExt.add(r.personKey);
          else g.uniqueInt.add(r.personKey);
        }
        g.scopes.add('he_training');
      });
    });

    // Log Aktivitas Trainer unik (tidak duplikat dengan Realisasi/HE, mengikuti filter trainer)
    actInPeriod.forEach(r => {
      const rosterMatch = rosterLookup(r.trainer, r.trainerId, activeRoster);
      const canonKey = rosterMatch ? rosterMatch.nameKey : r.trainerKey;
      const dedupeKey = r.iso ? (canonKey + '|' + r.iso + '|' + r.programKey) : '';
      if (dedupeKey && countedSessionKeys.has(dedupeKey)) return;
      if (r.iso && r.programKey && scRealDateTopicKeys.has(r.iso + '|' + r.programKey)) return;
      if (!matchesScorecardTrainer(r.trainer, r.trainerId, false, '')) return;
      const subSk = r.scopeInfo ? r.scopeInfo.subScope : 'other_non_he';
      const bk = scBucketOf(subSk);
      const bd = scBd[bk];
      const sk = (r.iso || 'nodate') + '|' + (r.programKey || '_');
      scActSessionKeys.add(sk);
      bd.actSessions.add(sk);
      addBdTeach(bk, canonKey, 'A|' + (r.iso || 'nodate') + '|' + r.programKey, r.hours);
      if (r.isDone) {
        const logHrs = Number(r.peserta || 0) * Number(r.hours || 0);
        scManHours += logHrs;
        scManHoursInt += logHrs;
        bd.manHours += logHrs;
        bd.intHours += logHrs;
        scLogOnlyParticipants += Number(r.peserta || 0);
        bd.logParticipants += Number(r.peserta || 0);
      }
      addScopeHit(subSk, false);
      recordSessionDetail('log', 'Log Aktivitas', sk, {
        date: r.date,
        iso: r.iso,
        monthKey: r.monthKey,
        topic: r.program || 'Aktivitas Trainer',
        subScope: subSk,
        groupKey: bk,
        trainer: r.trainer || '—',
        hours: r.hours,
        isExternal: false,
        addParticipants: r.isDone ? Number(r.peserta || 0) : 0,
        addManHours: r.isDone ? (Number(r.peserta || 0) * Number(r.hours || 0)) : 0
      });
      withMonthBuckets(r.monthKey, bk, g => {
        g.actSessions.add(sk);
        addMonthTeach(g, canonKey, 'A|' + (r.iso || 'nodate') + '|' + r.programKey, r.hours);
        if (r.isDone) {
          const logHrs = Number(r.peserta || 0) * Number(r.hours || 0);
          g.manHours += logHrs;
          g.intHours += logHrs;
          g.logParticipants += Number(r.peserta || 0);
        }
        if (subSk) g.scopes.add(subSk);
      });
    });

    const scSessionList = Array.from(scSessionDetailMap.values()).map(entry => {
      const trArr = Array.from(entry.trainersSet || []).sort((a, b) => a.localeCompare(b, 'id'));
      const unArr = Array.from(entry.unitsSet || []).sort((a, b) => a.localeCompare(b, 'id'));
      const trainerDisp = trArr.length
        ? (trArr.length > 2 ? `${trArr.slice(0, 2).join(', ')} (+${trArr.length - 2})` : trArr.join(', '))
        : (entry.trainer || '—');
      const unitsDisp = unArr.length
        ? (unArr.length > 3 ? `${unArr.slice(0, 3).join(', ')} (+${unArr.length - 3} unit)` : unArr.join(', '))
        : '';
      const audKind = entry.hasInt && entry.hasExt ? 'mixed' : (entry.hasExt ? 'ext_only' : 'int_only');
      return {
        ...entry,
        trainer: trainerDisp,
        trainersAll: trArr,
        unitsLabel: unitsDisp,
        unitCount: unArr.length,
        audienceKind: audKind,
        topic: entry.sourceKey === 'he' && unitsDisp ? `${entry.baseTopic} (${unitsDisp})` : entry.baseTopic
      };
    }).sort((a, b) =>
      (b.iso || '').localeCompare(a.iso || '') ||
      (a.topic || '').localeCompare(b.topic || '', 'id') ||
      (a.trainer || '').localeCompare(b.trainer || '', 'id')
    );
    const scTopicMap = new Map();
    scSessionList.forEach(sess => {
      const topicBase = sess.baseTopic || sess.topic;
      const tk = (sess.groupKey || 'other') + '|' + normKey(topicBase);
      let t = scTopicMap.get(tk);
      if (!t) {
        t = {
          topic: topicBase,
          groupKey: sess.groupKey,
          groupLabel: sess.groupLabel,
          subProgram: sess.subProgram,
          sessions: 0,
          realCount: 0,
          heCount: 0,
          logCount: 0,
          intOnlySessions: 0,
          extOnlySessions: 0,
          mixedSessions: 0,
          intSessions: 0,
          extSessions: 0,
          participants: 0,
          intCount: 0,
          extCount: 0,
          manHours: 0,
          trainers: new Set()
        };
        scTopicMap.set(tk, t);
      }
      t.sessions++;
      if (sess.sourceKey === 'real') t.realCount++;
      else if (sess.sourceKey === 'he') t.heCount++;
      else t.logCount++;
      if (sess.hasInt) t.intSessions++;
      if (sess.hasExt) t.extSessions++;
      if (sess.audienceKind === 'mixed') t.mixedSessions++;
      else if (sess.audienceKind === 'ext_only') t.extOnlySessions++;
      else t.intOnlySessions++;
      t.participants += sess.participants;
      t.intCount += sess.intCount;
      t.extCount += sess.extCount;
      t.manHours += sess.manHours;
      (sess.trainersAll || []).forEach(trName => { if (trName && trName !== '—') t.trainers.add(trName); });
    });
    const scTopicSummary = Array.from(scTopicMap.values())
      .map(t => ({ ...t, trainerCount: t.trainers.size, trainers: Array.from(t.trainers).slice(0, 4) }))
      .sort((a, b) => b.sessions - a.sessions || b.participants - a.participants || a.topic.localeCompare(b.topic, 'id'));

    const scSchedFiltered = hasTrainerFilter
      ? schedInPeriod.filter(s => matchesScorecardTrainer(s.trainer || s.trainerKey, '', false, ''))
      : schedInPeriod;
    scSchedFiltered.forEach(s => {
      const subSk = s.scopeInfo ? s.scopeInfo.subScope : 'other_non_he';
      const bk = scBucketOf(subSk);
      scBd[bk].planned++;
      withMonthBuckets(s.monthKey, bk, g => {
        g.planned++;
        if (subSk) g.scopes.add(subSk);
      });
    });
    const scSessionSplit = calcSessionSplit(
      scRealSessionKeys, scRealIntSessionKeys, scRealExtSessionKeys,
      scHeSessionKeys, scHeIntSessionKeys, scHeExtSessionKeys,
      scActSessionKeys
    );
    const scSessionsDelivered = scSessionSplit.total;
    const scSessionsInternal = scSessionSplit.intTotal;
    const scSessionsExternal = scSessionSplit.extTotal;
    const scSessionsIntOnly = scSessionSplit.intOnly;
    const scSessionsExtOnly = scSessionSplit.extOnly;
    const scSessionsMixed = scSessionSplit.mixed;
    const scHeDedupedCount = scHeDedupedKeys.size;
    const scSessionsPlanned = scSchedFiltered.length;
    const scTeachingHours = hasTrainerFilter ? trainerViewTotals.jamMengajar : trainerAllTotals.jamMengajar;

    // (4) Compliance KPI: di Laporan mengikuti #rpt-comp-scope (Safety 18 / All Internal); di Ringkasan memakai Safety Mandatory 18
    const scCompScope = applyReportFiltersToScorecard ? compScope : 'safety';
    const scMandTarget = matrixTarget;
    const scMandDone = matrixDone;
    const scMandAdded = matrixAddedInPeriod;
    const scMandPct = calcPct(scMandDone, scMandTarget);

    // (5) Competency Assessments (Online assessmentResults pada periode + HE/KIMPER Assessments sesuai heMode & filter trainer)
    const onlineAssessInPeriod = (parsed.assessOnlineRows || []).filter(r => inPeriod(r, mode, period));
    const heAssessFiltered = scHeAssessSource.filter(r =>
      matchesScorecardTrainer(r.trainer || r.trainerKey, r.trainerId, true, r.heTypeKey || normKey(r.heTypeLabel) || 'he lainnya')
    );
    const scOnlineAssessCount = (hasTrainerFilter && activeHeTypeFilter !== 'all') ? 0 : onlineAssessInPeriod.length;
    const scHeAssessCount = heAssessFiltered.length;
    const scAssessTotal = scOnlineAssessCount + scHeAssessCount;
    const scOnlinePass = scOnlineAssessCount ? onlineAssessInPeriod.filter(r => r.isPass).length : 0;
    const scOnlineEval = scOnlineAssessCount ? onlineAssessInPeriod.filter(r => r.isPass || r.isFail).length : 0;
    const scHePass = heAssessFiltered.filter(r => r.isDone).length;
    const scAssessPassTotal = scOnlinePass + scHePass;
    const scAssessEvalTotal = scOnlineEval + scHeAssessCount;
    const scAssessIntList = (scOnlineAssessCount ? onlineAssessInPeriod.filter(r => !r.isExternal) : []).concat(heAssessFiltered.filter(r => !r.isExternal));
    const scAssessExtList = (scOnlineAssessCount ? onlineAssessInPeriod.filter(r => r.isExternal) : []).concat(heAssessFiltered.filter(r => r.isExternal));
    const scAssessIntTotal = scAssessIntList.length;
    const scAssessExtTotal = scAssessExtList.length;
    const scAssessIntPass = scAssessIntList.filter(r => r.isPass || r.isDone).length;
    const scAssessExtPass = scAssessExtList.filter(r => r.isPass || r.isDone).length;
    if (scOnlineAssessCount) {
      onlineAssessInPeriod.forEach(r => {
        const bk = scBucketOf(r.scopeInfo ? r.scopeInfo.subScope : 'other_non_he');
        const bd = scBd[bk];
        bd.assessTotal++;
        if (r.isExternal) bd.assessExt++;
        else bd.assessInt++;
        if (r.isPass) bd.assessPass++;
        if (r.isPass || r.isFail) bd.assessEval++;
        withMonthBuckets(r.monthKey, bk, g => {
          g.assessTotal++;
          if (r.isExternal) g.assessExt++;
          else g.assessInt++;
          if (r.isPass) g.assessPass++;
          if (r.isPass || r.isFail) g.assessEval++;
        });
      });
    }
    heAssessFiltered.forEach(r => {
      const bd = scBd.he;
      bd.assessTotal++;
      if (r.isExternal) bd.assessExt++;
      else bd.assessInt++;
      if (r.isDone) bd.assessPass++;
      bd.assessEval++;
      withMonthBuckets(r.monthKey, 'he', g => {
        g.assessTotal++;
        if (r.isExternal) g.assessExt++;
        else g.assessInt++;
        if (r.isDone) g.assessPass++;
        g.assessEval++;
      });
    });

    const finalizeMonthGroup = g => {
      let teachHours = 0;
      g.teachSessions.forEach(v => { teachHours += v; });
      const sp = calcSessionSplit(
        g.realSessions, g.realIntSessions, g.realExtSessions,
        g.heSessions, g.heIntSessions, g.heExtSessions,
        g.actSessions
      );
      const uniquePeople = g.uniquePeople.size > 0 ? g.uniquePeople.size : g.logParticipants;
      const scopeList = Array.from(g.scopes);
      return {
        sessions: sp.total,
        sessionsInt: sp.intTotal,
        sessionsExt: sp.extTotal,
        sessionsIntOnly: sp.intOnly,
        sessionsExtOnly: sp.extOnly,
        sessionsMixed: sp.mixed,
        planned: g.planned,
        manHours: g.manHours,
        intHours: g.intHours,
        extHours: g.extHours,
        teachHours,
        unique: uniquePeople,
        uniqueNamed: g.uniquePeople.size,
        intUnique: g.uniqueInt.size,
        extUnique: g.uniqueExt.size,
        attDone: g.attDone,
        attInt: g.attInt,
        attExt: g.attExt,
        logParticipants: g.logParticipants,
        recTotal: g.recTotal,
        recDone: g.recDone,
        recIntTotal: g.recIntTotal,
        recIntDone: g.recIntDone,
        recExtTotal: g.recExtTotal,
        recExtDone: g.recExtDone,
        assessTotal: g.assessTotal,
        assessInt: g.assessInt,
        assessExt: g.assessExt,
        assessPass: g.assessPass,
        assessEval: g.assessEval,
        initiativesCount: scopeList.length,
        scopes: scopeList
      };
    };

    const scMonthlyBreakdown = isYearlyMode
      ? scMonthlyMonths.map(mObj => ({
        monthKey: mObj.monthKey,
        monthNum: mObj.monthNum,
        label: mObj.label,
        fullLabel: mObj.fullLabel,
        isFuture: mObj.isFuture,
        jcsDone: mObj.jcsDone,
        jcsTarget: mObj.jcsTarget,
        jcsPct: mObj.jcsPct,
        jcsAdded: mObj.jcsAdded,
        mitraSafetyTotal: mObj.mitraSafetyTotal,
        mitraSafetyDone: mObj.mitraSafetyDone,
        all: finalizeMonthGroup(mObj.groups.all),
        safety: finalizeMonthGroup(mObj.groups.safety),
        induction: finalizeMonthGroup(mObj.groups.induction),
        he: finalizeMonthGroup(mObj.groups.he),
        other: finalizeMonthGroup(mObj.groups.other)
      }))
      : [];

    const scBdSumTeach = bk => {
      let tot = 0;
      scBd[bk].teachSessions.forEach(v => { tot += v; });
      return tot;
    };
    const SC_BD_META = [
      { key: 'safety', label: 'Safety Mandatory' },
      { key: 'induction', label: 'Induksi' },
      { key: 'he', label: 'HE' },
      { key: 'other', label: 'Lainnya' }
    ];
    const buildScBdRows = mapFn => SC_BD_META.map(m => ({ ...m, ...mapFn(m.key, scBd[m.key]) }));
    const scOtherInitNames = [];

    // (6) Active Initiatives (program L&D berjalan / terjadwal sesuai filter aktif)
    const schedScopeSet = new Set();
    scSchedFiltered.forEach(s => {
      if (s.scopeInfo && s.scopeInfo.subScope) schedScopeSet.add(s.scopeInfo.subScope);
    });
    const SCOPE_SHORT_NAMES = {
      safety_mandatory: 'Safety Mandatory',
      induction: 'Induksi',
      he_training: 'Heavy Equipment',
      processing: 'Processing',
      opp: 'OPP',
      cdp: 'CDP',
      other_non_he: 'General / Non-HE'
    };
    const scActiveInitiatives = (compliance.programScopes || [])
      .filter(s => {
        const hitCnt = hasTrainerFilter || (applyReportFiltersToScorecard && heMode === 'all')
          ? (scScopeCounts.get(s.key) || 0)
          : s.total;
        return hitCnt > 0 || schedScopeSet.has(s.key);
      })
      .map(s => ({
        key: s.key,
        shortName: SCOPE_SHORT_NAMES[s.key] || s.title,
        title: s.title,
        total: hasTrainerFilter ? (scScopeCounts.get(s.key) || 0) : s.total,
        internalCount: scScopeIntCounts.get(s.key) || 0,
        externalCount: scScopeExtCounts.get(s.key) || 0,
        done: s.done,
        scheduled: schedScopeSet.has(s.key)
      }));
    scActiveInitiatives.forEach(x => {
      if (scBucketOf(x.key) === 'other') scOtherInitNames.push(x.shortName);
    });
    const scInitByBucket = {
      safety: { total: 0, intCnt: 0, extCnt: 0, names: [] },
      induction: { total: 0, intCnt: 0, extCnt: 0, names: [] },
      he: { total: 0, intCnt: 0, extCnt: 0, names: [] },
      other: { total: 0, intCnt: 0, extCnt: 0, names: [] }
    };
    scActiveInitiatives.forEach(x => {
      const bk = scBucketOf(x.key);
      scInitByBucket[bk].total += (x.internalCount || 0) + (x.externalCount || 0);
      scInitByBucket[bk].intCnt += (x.internalCount || 0);
      scInitByBucket[bk].extCnt += (x.externalCount || 0);
      scInitByBucket[bk].names.push(x.shortName);
    });

    const activeYrGlobal = (typeof window !== 'undefined' && window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL')
      ? String(window.GLOBAL_YEAR_FILTER)
      : '';
    const EN_MON_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const EN_MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    let scReportingPeriod = bounds.label;
    if (mode === 'week' && bounds.start && bounds.end) {
      const a = bounds.start, b = bounds.end;
      const left = `${a.getDate()} ${EN_MON_SHORT[a.getMonth()]}` + (a.getFullYear() !== b.getFullYear() ? ` ${a.getFullYear()}` : '');
      scReportingPeriod = `${left} – ${b.getDate()} ${EN_MON_SHORT[b.getMonth()]} ${b.getFullYear()}`;
    } else if (mode === 'month' && bounds.start && bounds.end) {
      scReportingPeriod = `${EN_MON_LONG[bounds.start.getMonth()]} ${bounds.start.getFullYear()}`;
    } else if (mode === 'year' && /^\d{4}$/.test(period)) {
      scReportingPeriod = `Year ${period} (1 Jan – 31 Dec ${period})`;
    } else {
      const todayD = new Date();
      scReportingPeriod = activeYrGlobal
        ? `Year ${activeYrGlobal} (YTD)`
        : `All Periods (as of ${todayD.getDate()} ${EN_MON_LONG[todayD.getMonth()]} ${todayD.getFullYear()})`;
    }
    const scSnapshotHeading = mode === 'week'
      ? 'Weekly Performance Snapshot'
      : (mode === 'month'
        ? 'Monthly Performance Snapshot'
        : (mode === 'year'
          ? 'Yearly Performance Snapshot'
          : (activeYrGlobal ? `${activeYrGlobal} Performance Snapshot` : 'YTD Performance Snapshot')));

    // Daftar tag filter aktif yang memengaruhi Scorecard
    const activeFilterTags = [];
    if (activeYrGlobal) activeFilterTags.push(`Tahun ${activeYrGlobal}`);
    if (typeof complianceScopeMeta === 'object' && complianceScopeMeta) {
      if (complianceScopeMeta.workAreaLabel) activeFilterTags.push(`Area: ${complianceScopeMeta.workAreaLabel}`);
      if (Array.isArray(complianceScopeMeta.levelLabels) && complianceScopeMeta.levelLabels.length) {
        activeFilterTags.push(`Level: ${complianceScopeMeta.levelLabels.join(', ')}`);
      }
    }
    if (applyReportFiltersToScorecard) {
      if (scCompScope === 'all') activeFilterTags.push('Kepatuhan: All Internal');
      if (heMode === 'all') activeFilterTags.push('HE: Kumulatif');
      else if (heMode === 'period') activeFilterTags.push('HE: Periode');
      if (activePersonObj) activeFilterTags.push(`Trainer: ${activePersonObj.name}`);
      else if (activeFilter !== 'all') {
        activeFilterTags.push(`Trainer: ${activeFilter === 'roster' ? 'L&D' : (activeFilter === 'other' ? 'Non-L&D' : (activeCatObj ? activeCatObj.label : activeFilter))}`);
      }
      if (activeHeTypeLabel) activeFilterTags.push(`Jenis HE: ${activeHeTypeLabel}`);
    }

    const scorecard = {
      mode,
      period,
      periods,
      reportingPeriod: scReportingPeriod,
      snapshotHeading: scSnapshotHeading,
      activeFilterTags,
      sessions: (() => {
        const indSp = calcSessionSplit(
          scBd.induction.realSessions, scBd.induction.realIntSessions, scBd.induction.realExtSessions,
          scBd.induction.heSessions, scBd.induction.heIntSessions, scBd.induction.heExtSessions,
          scBd.induction.actSessions
        );
        const indDelivered = indSp.total;
        const nonIndDelivered = Math.max(0, scSessionsDelivered - indDelivered);
        const indPlanned = scBd.induction.planned || 0;
        const nonIndPlanned = Math.max(0, scSessionsPlanned - indPlanned);
        return {
          delivered: scSessionsDelivered,
          trainingDelivered: nonIndDelivered,
          inductionDelivered: indDelivered,
          inductionIntOnly: indSp.intOnly,
          inductionExtOnly: indSp.extOnly,
          inductionMixed: indSp.mixed,
          trainingIntOnly: Math.max(0, scSessionsIntOnly - indSp.intOnly),
          trainingExtOnly: Math.max(0, scSessionsExtOnly - indSp.extOnly),
          trainingMixed: Math.max(0, scSessionsMixed - indSp.mixed),
          internalDelivered: scSessionsInternal,
          externalDelivered: scSessionsExternal,
          internalOnlyDelivered: scSessionsIntOnly,
          externalOnlyDelivered: scSessionsExtOnly,
          mixedDelivered: scSessionsMixed,
          heDedupedCount: scHeDedupedCount,
          planned: scSessionsPlanned,
          trainingPlanned: nonIndPlanned,
          inductionPlanned: indPlanned,
          realSessions: scRealSessionKeys.size,
          heSessions: scHeSessionKeys.size,
          actSessions: scActSessionKeys.size,
          sessionList: scSessionList,
          topicSummary: scTopicSummary,
          plannedSub: mode === 'week'
            ? `${fmtInt(scSessionsPlanned)} planned this week`
            : (mode === 'month'
              ? `${fmtInt(scSessionsPlanned)} planned this month`
              : (mode === 'year' ? `${fmtInt(scSessionsPlanned)} planned this year` : `${fmtInt(scSessionsPlanned)} planned in period`)),
          breakdown: buildScBdRows((bk, bd) => {
            const sp = calcSessionSplit(
              bd.realSessions, bd.realIntSessions, bd.realExtSessions,
              bd.heSessions, bd.heIntSessions, bd.heExtSessions,
              bd.actSessions
            );
            return {
              total: sp.total,
              intCount: sp.intTotal,
              extCount: sp.extTotal,
              intOnly: sp.intOnly,
              extOnly: sp.extOnly,
              mixed: sp.mixed,
              planned: bd.planned
            };
          })
        };
      })(),
      learningHours: {
        delivered: scManHours > 0 ? scManHours : scTeachingHours,
        manHours: scManHours,
        trainingHours: Math.max(0, scManHours - (scBd.induction.manHours || 0)),
        trainingIntHours: Math.max(0, scManHoursInt - (scBd.induction.intHours || 0)),
        trainingExtHours: Math.max(0, scManHoursExt - (scBd.induction.extHours || 0)),
        trainingTeachHours: Math.max(0, scTeachingHours - scBdSumTeach('induction')),
        inductionHours: scBd.induction.manHours || 0,
        inductionTeachHours: scBdSumTeach('induction'),
        internalHours: scManHoursInt,
        externalHours: scManHoursExt,
        teachingHours: scTeachingHours,
        breakdown: buildScBdRows((bk, bd) => ({
          total: bd.manHours,
          intHours: bd.intHours,
          extHours: bd.extHours,
          teachHours: scBdSumTeach(bk)
        }))
      },
      employeesTrained: {
        unique: scUniquePeopleSet.size > 0 ? scUniquePeopleSet.size : scLogOnlyParticipants,
        uniqueNamed: scUniquePeopleSet.size,
        trainingUnique: scUniqueNonIndSet.size,
        trainingIntUnique: scUniqueNonIndIntSet.size,
        trainingExtUnique: scUniqueNonIndExtSet.size,
        trainingAttInt: scNonIndAttInt,
        trainingAttExt: scNonIndAttExt,
        inductionUnique: scUniqueIndSet.size,
        internalUnique: scUniqueIntSet.size,
        externalUnique: scUniqueExtSet.size,
        totalAttendances: scIndividualAttendances,
        internalAttendances: scAttInt,
        externalAttendances: scAttExt,
        logOnlyParticipants: scLogOnlyParticipants,
        breakdown: buildScBdRows((bk, bd) => ({
          unique: bd.uniquePeople.size,
          intUnique: bd.uniqueInt.size,
          extUnique: bd.uniqueExt.size,
          attDone: bd.attDone,
          attInt: bd.attInt,
          attExt: bd.attExt,
          logParticipants: bd.logParticipants
        }))
      },
      mandatoryCompliance: {
        scope: scCompScope,
        label: scCompScope === 'all' ? 'MATRIX COMPLIANCE' : 'MANDATORY COMPLIANCE',
        subLabel: scCompScope === 'all' ? 'All Internal Matrix completion' : 'Overall completion rate (Internal)',
        pct: scMandPct,
        done: scMandDone,
        target: scMandTarget,
        undone: Math.max(0, scMandTarget - scMandDone),
        addedInPeriod: scMandAdded,
        externalSafetyTotal: scMitraSafetyTotal,
        externalSafetyDone: scMitraSafetyDone,
        externalSafetyPeople: scMitraSafetyPeopleSet.size,
        asOfLabel,
        breakdown: buildScBdRows((bk, bd) => ({
          recTotal: bd.recTotal,
          recDone: bd.recDone,
          recIntTotal: bd.recIntTotal,
          recIntDone: bd.recIntDone,
          recExtTotal: bd.recExtTotal,
          recExtDone: bd.recExtDone
        }))
      },
      assessments: {
        total: scAssessTotal,
        online: scOnlineAssessCount,
        he: scHeAssessCount,
        internalTotal: scAssessIntTotal,
        externalTotal: scAssessExtTotal,
        internalPass: scAssessIntPass,
        externalPass: scAssessExtPass,
        passTotal: scAssessPassTotal,
        evalTotal: scAssessEvalTotal,
        passPct: calcPct(scAssessPassTotal, scAssessEvalTotal),
        breakdown: buildScBdRows((bk, bd) => ({
          total: bd.assessTotal,
          intCount: bd.assessInt,
          extCount: bd.assessExt,
          pass: bd.assessPass,
          evalTotal: bd.assessEval
        }))
      },
      initiatives: {
        count: scActiveInitiatives.length,
        internalTotal: scActiveInitiatives.reduce((sum, x) => sum + (x.internalCount || 0), 0),
        externalTotal: scActiveInitiatives.reduce((sum, x) => sum + (x.externalCount || 0), 0),
        list: scActiveInitiatives,
        breakdown: buildScBdRows((bk) => ({
          total: scInitByBucket[bk].total,
          intCount: scInitByBucket[bk].intCnt,
          extCount: scInitByBucket[bk].extCnt,
          subNames: bk === 'other' ? scOtherInitNames : scInitByBucket[bk].names
        }))
      },
      monthlyBreakdown: scMonthlyBreakdown
    };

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
      mekanikal: typeof window.__mekanikalReportModel === 'function'
        ? window.__mekanikalReportModel(data, { mode, period })
        : null,
      mitra: typeof window.__mitraReportModel === 'function'
        ? window.__mitraReportModel(data, { mode, period })
        : null,
      trendBuckets,
      weeklyTimeline,
      dailyTimeline,
      scorecard,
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
  function svgTrendStackedColumns(buckets, mode, opts) {
    const o = opts || {};
    if (!buckets.length) {
      return '<p class="py-6 text-center text-xs text-[#6B7280]">Belum ada data bertanggal untuk tren periode ini.</p>';
    }
    const maxVal = Math.max(...buckets.map(b => b.total), 1);
    const step = maxVal <= 10 ? 2 : maxVal <= 25 ? 5 : maxVal <= 60 ? 10 : maxVal <= 150 ? 25 : maxVal <= 400 ? 50 : Math.ceil(maxVal / 5 / 50) * 50;
    const yMax = Math.max(step * 2, Math.ceil((maxVal * 1.18) / step) * step);

    const W = o.width || 980, H = o.height || 250, ml = o.ml || 44, mr = o.mr || 16, mt = o.mt || 26, mb = o.mb || 32;
    const iw = W - ml - mr, ih = H - mt - mb;
    const baseY = mt + ih;
    const slotW = iw / buckets.length;
    const barW = Math.min(54, Math.max(18, slotW * 0.54));
    const yAt = v => mt + (1 - Math.max(0, Math.min(yMax, v)) / yMax) * ih;
    const pfx = o.idPrefix || 'rpt';

    let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="Tren peserta Done vs Undone" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${pfx}GradDoneV" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#22A06B"/><stop offset="100%" stop-color="#15803D"/></linearGradient>
        <linearGradient id="${pfx}GradUndoneV" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#E05A5A"/><stop offset="100%" stop-color="#C83232"/></linearGradient>
      </defs>`;
    for (let g = 0; g <= yMax; g += step) {
      const y = yAt(g).toFixed(1);
      const isZero = g === 0;
      svg += `<line x1="${ml}" x2="${W - mr}" y1="${y}" y2="${y}" stroke="${isZero ? '#BEB7AA' : CLR.grid}" stroke-width="${isZero ? '1.3' : '1'}"${isZero ? '' : ' stroke-dasharray="3 3"'}/>`;
      svg += `<text x="${ml - 8}" y="${y}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="11" fill="${CLR.mute}">${fmtInt(g)}</text>`;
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
          svg += `<rect x="${x.toFixed(1)}" y="${yDone.toFixed(1)}" width="${barW.toFixed(1)}" height="${doneH.toFixed(1)}" rx="2.5" fill="url(#${pfx}GradDoneV)"/>`;
          if (doneH >= 20) {
            svg += `<text x="${cx.toFixed(1)}" y="${(yDone + doneH / 2).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="10.5" font-weight="600" fill="#FFFFFF">${fmtInt(b.done)}</text>`;
          }
        }
        if (undoneH > 0) {
          svg += `<rect x="${x.toFixed(1)}" y="${yUndone.toFixed(1)}" width="${barW.toFixed(1)}" height="${undoneH.toFixed(1)}" rx="2.5" fill="url(#${pfx}GradUndoneV)"/>`;
          if (doneH > 0) {
            svg += `<line x1="${x.toFixed(1)}" x2="${(x + barW).toFixed(1)}" y1="${yDone.toFixed(1)}" y2="${yDone.toFixed(1)}" stroke="#FFFFFF" stroke-width="1.2"/>`;
          }
        }
        const topY = Math.max(13, yUndone - 7);
        svg += `<text x="${cx.toFixed(1)}" y="${topY.toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="11" font-weight="600" fill="${CLR.ink}">${fmtInt(b.total)} <tspan font-weight="500" font-size="10" fill="${CLR.mute}">(${b.pct.toFixed(0)}%)</tspan></text>`;
      }
      svg += `<text x="${cx.toFixed(1)}" y="${(baseY + 17).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="11" font-weight="500" fill="${CLR.ink}">${esc(b.label)}</text>`;
      svg += '</g>';
    });
    svg += '</svg>';
    return svg;
  }

  function svgDonutGroup(items, opts) {
    const o = opts || {};
    const isPdf = Boolean(o.pdf);
    const cols = isPdf
      ? (items.length === 3 ? 'pdf-donut-grid-3' : (items.length === 1 ? 'pdf-donut-grid-1' : 'pdf-donut-grid-2'))
      : (items.length === 3 ? 'grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1' : (items.length === 1 ? 'grid grid-cols-1 gap-3 pt-1' : 'grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1'));
    const r = 44, cx = 58, cy = 58, circ = 2 * Math.PI * r;
    return `<div class="${cols}">` + items.map(it => {
      const total = Number(it.total || 0);
      const done = Number(it.done || 0);
      const undone = Number(it.undone || 0);
      const pct = calcPct(done, total);
      const doneLen = total > 0 ? (done / total) * circ : 0;
      const undoneLen = total > 0 ? Math.max(0, circ - doneLen) : 0;
      const mainClr = total === 0 ? '#D1D5DB' : (it.color || CLR.done);
      const tip = `${it.title}${it.sub ? ' (' + it.sub + ')' : ''}: Done ${fmtInt(done)} (${fmtPct(pct, total > 0)}) · Undone ${fmtInt(undone)} (${fmtPct(total > 0 ? 100 - pct : 0, total > 0)}) · Total ${fmtInt(total)}${it.unit ? ' ' + it.unit : ''}`;

      if (isPdf) {
        return `<div class="pdf-donut-tile">
          <div style="min-height:22px;display:flex;flex-direction:column;justify-content:center;gap:1px">
            <span style="font-size:10px;font-weight:700;color:#2B190B;line-height:1.15">${esc(it.title)}</span>
            ${it.sub ? `<span style="font-size:8.5px;color:#6B7280;line-height:1.15">${esc(it.sub)}</span>` : ''}
          </div>
          <svg viewBox="0 0 116 116" role="img" aria-label="${esc(it.title)}" xmlns="http://www.w3.org/2000/svg">
            <g><title>${esc(tip)}</title>
              <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${CLR.track}" stroke-width="12"/>
              ${total > 0 && undoneLen > 0 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#E5A5A5" stroke-width="12" stroke-dasharray="${undoneLen.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-doneLen).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>` : ''}
              ${total > 0 && doneLen > 0 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${mainClr}" stroke-width="12" stroke-dasharray="${doneLen.toFixed(2)} ${circ.toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>` : ''}
              <text x="${cx}" y="${cy - 3}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="18" font-weight="700" fill="${CLR.ink}">${total > 0 ? pct.toFixed(1) + '%' : '—'}</text>
              <text x="${cx}" y="${cy + 15}" text-anchor="middle" font-family="${FONT_FAM}" font-size="9.5" font-weight="500" fill="${CLR.mute}">Done</text>
            </g>
          </svg>
          <div style="width:100%;display:flex;align-items:center;justify-content:space-between;font-size:9.5px;font-variant-numeric:tabular-nums;padding-top:3px;border-top:1px solid #EFECE6">
            <span style="color:#15803D;font-weight:700">D: ${fmtInt(done)}</span>
            <span style="color:#C83232;font-weight:700">U: ${fmtInt(undone)}</span>
          </div>
        </div>`;
      }

      const isLargeSingle = Boolean(o.largeSingle && items.length === 1);
      const svgCls = isLargeSingle ? 'w-[178px] h-[178px]' : (items.length === 3 ? 'w-full max-w-[126px] h-auto aspect-square' : 'w-[128px] h-[128px]');
      const strokeW = isLargeSingle ? 11.5 : 12;
      return `<div class="rounded border border-[#ECE8E0] bg-gradient-to-b from-white to-[#FAF8F4] ${isLargeSingle ? 'p-4' : 'p-3'} flex flex-col items-center justify-between text-center gap-2 h-full">
        <div class="flex flex-col items-center gap-0.5 min-h-[28px] justify-center">
          <span class="text-xs font-semibold text-[#2B190B] leading-tight">${esc(it.title)}</span>
          ${it.sub ? `<span class="text-[10.5px] text-[#6B7280] leading-tight">${esc(it.sub)}</span>` : ''}
        </div>
        <svg viewBox="0 0 116 116" class="${svgCls} my-auto" role="img" aria-label="${esc(it.title)}" xmlns="http://www.w3.org/2000/svg">
          <g><title>${esc(tip)}</title>
            <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${CLR.track}" stroke-width="${strokeW}"/>
            ${total > 0 && undoneLen > 0 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#E5A5A5" stroke-width="${strokeW}" stroke-dasharray="${undoneLen.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-doneLen).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>` : ''}
            ${total > 0 && doneLen > 0 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${mainClr}" stroke-width="${strokeW}" stroke-dasharray="${doneLen.toFixed(2)} ${circ.toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>` : ''}
            <text x="${cx}" y="${cy - 3}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="${isLargeSingle ? '19.5' : '18'}" font-weight="700" fill="${CLR.ink}">${total > 0 ? pct.toFixed(1) + '%' : '—'}</text>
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
      return `<p class="py-6 text-center text-xs text-[#6B7280]">${esc(o.emptyText || 'Belum ada data untuk ditampilkan.')}</p>`;
    }
    const mode = o.scale || 'count';
    const maxTotal = Math.max(...list.map(r => Number(r.total || 0)), 1);
    const hasTargetLine = mode === 'percent' && typeof o.targetLine === 'number';
    const rowH = o.rowH || 29, padTop = hasTargetLine ? (o.padTop || 18) : (o.padTop != null ? o.padTop : 6), padBot = o.padBot != null ? o.padBot : 6;
    const labelW = o.labelW || 154, valW = o.valW || 128, W = o.width || 600;
    const barH = Math.min(16, Math.max(11, rowH - 10));
    const barOff = (rowH - barH) / 2;
    const barMaxW = W - labelW - valW - 14;
    const H = padTop + list.length * rowH + padBot;

    const pfx = o.idPrefix || 'rpt';
    const gid = pfx + 'HB' + Math.abs((o.ariaLabel || 'g').split('').reduce((a, ch) => ((a << 5) - a + ch.charCodeAt(0)) | 0, 0));
    let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="${esc(o.ariaLabel || 'Grafik Done vs Undone')}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${gid}D" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#22A06B"/><stop offset="100%" stop-color="#15803D"/></linearGradient>
        <linearGradient id="${gid}U" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#E5A5A5"/><stop offset="100%" stop-color="#C83232"/></linearGradient>
        <linearGradient id="${gid}OD" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#64748B"/><stop offset="100%" stop-color="#475569"/></linearGradient>
        <linearGradient id="${gid}OU" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#CBD5E1"/><stop offset="100%" stop-color="#94A3B8"/></linearGradient>
      </defs>`;
    [0.25, 0.5, 0.75, 1].forEach(frac => {
      const gx = (labelW + barMaxW * frac).toFixed(1);
      svg += `<line x1="${gx}" x2="${gx}" y1="${padTop - 2}" y2="${H - padBot}" stroke="#F0EDE6" stroke-width="1"/>`;
    });

    list.forEach((r, i) => {
      const y = padTop + i * rowH;
      const isOther = Boolean(r.isOtherAggregate);
      const total = Number(r.total || 0);
      const done = Number(r.done || 0);
      const undone = Number(r.undone || 0);
      const pct = calcPct(done, total);
      const fullW = mode === 'percent' ? barMaxW : (total / maxTotal) * barMaxW;
      const doneW = total > 0 ? (done / total) * fullW : 0;
      const undoneW = Math.max(0, fullW - doneW);
      const maxChars = o.maxLabelChars || 22;
      const shortName = String(r.label || '—').length > maxChars ? String(r.label).slice(0, maxChars - 1) + '…' : String(r.label || '—');
      const tip = `${r.label}: Done ${fmtInt(done)} (${fmtPct(pct, total > 0)}) · Undone ${fmtInt(undone)} · Total ${fmtInt(total)}${isOther ? ' (klik untuk lihat detail)' : ''}`;
      const gAttr = isOther && !o.noClick ? ' style="cursor:pointer" onclick="openReportOtherTrainersModal(\'all\')"' : '';

      if (isOther && i > 0) {
        svg += `<line x1="8" x2="${W - 4}" y1="${(y - 0.5).toFixed(1)}" y2="${(y - 0.5).toFixed(1)}" stroke="#CBD5E1" stroke-width="1" stroke-dasharray="3 3"/>`;
      }
      svg += `<g${gAttr}><title>${esc(tip)}</title>`;
      svg += `<text x="${labelW - 8}" y="${(y + rowH / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="${o.fontSize || 11.5}" font-weight="${isOther ? '700' : '500'}" fill="${isOther ? '#475569' : CLR.ink}">${esc(shortName)}</text>`;
      svg += `<rect x="${labelW}" y="${(y + barOff).toFixed(1)}" width="${barMaxW.toFixed(1)}" height="${barH}" rx="3" fill="${CLR.track}"/>`;
      if (doneW > 0) {
        const dw = Math.max(3, doneW);
        svg += `<rect x="${labelW}" y="${(y + barOff).toFixed(1)}" width="${dw.toFixed(1)}" height="${barH}" rx="3" fill="url(#${gid}${isOther ? 'OD' : 'D'})"/>`;
      }
      if (undoneW > 0) {
        const uw = Math.max(3, undoneW);
        svg += `<rect x="${(labelW + doneW).toFixed(1)}" y="${(y + barOff).toFixed(1)}" width="${uw.toFixed(1)}" height="${barH}" rx="2.5" fill="url(#${gid}${isOther ? 'OU' : 'U'})"/>`;
        if (doneW > 0) {
          svg += `<line x1="${(labelW + doneW).toFixed(1)}" x2="${(labelW + doneW).toFixed(1)}" y1="${(y + barOff).toFixed(1)}" y2="${(y + barOff + barH).toFixed(1)}" stroke="#FFFFFF" stroke-width="1.2"/>`;
        }
      }
      svg += `<text x="${W - 4}" y="${(y + rowH / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="${o.valFontSize || 11}" font-weight="600" fill="${isOther ? '#334155' : CLR.ink}">${fmtInt(done)}/${fmtInt(total)} <tspan fill="${isOther ? '#64748B' : (total > 0 ? pctColor(pct) : CLR.mute)}">(${total > 0 ? pct.toFixed(1) + '%' : '—'})</tspan></text>`;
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

  function svgTrainerHoursBars(list, otherAggregate, opts) {
    const o = opts || {};
    // Batang individual hanya Trainer L&D (isRoster === true), kecuali jika trainer tertentu dipilih spesifik (o.allowNonRoster)
    const lndOnly = o.allowNonRoster ? (list || []).filter(Boolean) : (list || []).filter(t => t && t.isRoster === true);
    const top = lndOnly.slice(0, o.limit || 10);
    const rows = otherAggregate && otherAggregate.count > 0 ? top.concat([otherAggregate]) : top;
    if (!rows.length) {
      return '<p class="py-6 text-center text-xs text-[#6B7280]">Belum ada jam mengajar trainer tercatat pada periode &amp; filter ini.</p>';
    }
    const maxHrs = Math.max(...rows.map(t => Number(t.jamMengajar || 0)), 1);
    const rowH = o.rowH || 30, padTop = o.padTop != null ? o.padTop : 6, padBot = o.padBot != null ? o.padBot : 6, labelW = o.labelW || 158, valW = o.valW || 148, W = o.width || 580;
    const barH = Math.min(16, Math.max(11, rowH - 10));
    const barOff = (rowH - barH) / 2;
    const barMaxW = W - labelW - valW - 14;
    const H = padTop + rows.length * rowH + padBot;
    const pfx = o.idPrefix || 'rpt';

    let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="Top 10 Trainer L&amp;D dan Agregat Lainnya — Jam Mengajar" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${pfx}GradGoldH" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#D6A43C"/><stop offset="100%" stop-color="#B8862D"/></linearGradient>
        <linearGradient id="${pfx}GradSlateH" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#94A3B8"/><stop offset="100%" stop-color="#64748B"/></linearGradient>
      </defs>`;
    [0.25, 0.5, 0.75, 1].forEach(frac => {
      const gx = (labelW + barMaxW * frac).toFixed(1);
      svg += `<line x1="${gx}" x2="${gx}" y1="${padTop}" y2="${H - padBot}" stroke="#F0EDE6" stroke-width="1"/>`;
    });

    rows.forEach((t, i) => {
      const y = padTop + i * rowH;
      const isOther = Boolean(t.isOtherAggregate);
      const bw = t.jamMengajar > 0 ? Math.max(4, (t.jamMengajar / maxHrs) * barMaxW) : 0;
      const dispLabel = isOther ? (t.shortName || `Lainnya (${fmtInt(t.count)} trainer)`) : t.name;
      const shortName = dispLabel.length > 22 ? dispLabel.slice(0, 21) + '…' : dispLabel;
      const tip = isOther
        ? `Trainer Lainnya (${fmtInt(t.count)} trainer non-L&D): ${fmtHrs(t.jamMengajar)} jam mengajar · ${fmtHrs(t.jamPeserta)} jam peserta · ${fmtInt(t.sesi)} sesi · Klik untuk melihat daftar lengkap`
        : `${t.name} (${t.group}): ${fmtHrs(t.jamMengajar)} jam mengajar · ${fmtHrs(t.jamPeserta)} jam peserta · ${fmtInt(t.sesi)} sesi · Peserta Done ${fmtInt(t.done)} / Total ${fmtInt(t.total)} (${t.pctDone.toFixed(1)}%)`;
      const gAttr = isOther && !o.noClick ? ' style="cursor:pointer" onclick="openReportOtherTrainersModal(\'hours\')"' : '';

      if (isOther && i > 0) {
        svg += `<line x1="8" x2="${W - 4}" y1="${(y - 0.5).toFixed(1)}" y2="${(y - 0.5).toFixed(1)}" stroke="#CBD5E1" stroke-width="1" stroke-dasharray="3 3"/>`;
      }
      svg += `<g${gAttr}><title>${esc(tip)}</title>`;
      svg += `<text x="${labelW - 8}" y="${(y + rowH / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="${o.fontSize || 11.5}" font-weight="${isOther ? '700' : '500'}" fill="${isOther ? '#475569' : CLR.ink}">${esc(shortName)}</text>`;
      svg += `<rect x="${labelW}" y="${(y + barOff).toFixed(1)}" width="${barMaxW.toFixed(1)}" height="${barH}" rx="3" fill="${CLR.track}"/>`;
      if (bw > 0) {
        svg += `<rect x="${labelW}" y="${(y + barOff).toFixed(1)}" width="${bw.toFixed(1)}" height="${barH}" rx="3" fill="${isOther ? `url(#${pfx}GradSlateH)` : `url(#${pfx}GradGoldH)`}"/>`;
      }
      svg += `<text x="${W - 4}" y="${(y + rowH / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="${o.valFontSize || 11}" font-weight="600" fill="${isOther ? '#334155' : CLR.ink}">${fmtHrs(t.jamMengajar)}j <tspan font-weight="400" fill="${isOther ? '#64748B' : CLR.mute}">(${fmtHrs(t.jamPeserta)}jp · ${t.sesi}s)</tspan></text>`;
      svg += '</g>';
    });
    svg += '</svg>';
    return svg;
  }

  function svgTrainerRatingBars(list, overallAvg, otherRatingAggregate, opts) {
    const o = opts || {};
    const valid = (list || []).filter(t => t && (o.allowNonRoster || t.isRoster === true) && t.evalCount > 0 && t.avgRating != null && Number.isFinite(t.avgRating));
    const shownLnd = valid.slice(0, o.limit || 25);
    const hasOther = Boolean(otherRatingAggregate && otherRatingAggregate.evalCount > 0 && otherRatingAggregate.avgRating != null && Number.isFinite(otherRatingAggregate.avgRating));
    const shown = hasOther ? shownLnd.concat([otherRatingAggregate]) : shownLnd;
    if (!shown.length) {
      return '<p class="py-6 text-center text-xs text-[#6B7280]">Belum ada data evaluasi trainer pada periode &amp; filter ini (sesi berstatus &ldquo;Belum ada eval&rdquo; dikecualikan).</p>';
    }
    const rowH = o.rowH || 30, padTop = o.padTop != null ? o.padTop : 22, padBot = o.padBot != null ? o.padBot : 8;
    const labelW = o.labelW || 198, valW = o.valW || 148, W = o.width || 920;
    const barH = Math.min(16, Math.max(11, rowH - 10));
    const barOff = (rowH - barH) / 2;
    const barMaxW = W - labelW - valW - 16;
    const H = padTop + shown.length * rowH + padBot;
    const xAt = score => labelW + (Math.max(0, Math.min(5, score)) / 5) * barMaxW;
    const pfx = o.idPrefix || 'rpt';

    let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="Rata-rata Rating Evaluasi per Trainer" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${pfx}RateHi" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#22A06B"/><stop offset="100%" stop-color="#15803D"/></linearGradient>
        <linearGradient id="${pfx}RateMid" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#D6A43C"/><stop offset="100%" stop-color="#B8862D"/></linearGradient>
        <linearGradient id="${pfx}RateLo" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#E05A5A"/><stop offset="100%" stop-color="#C83232"/></linearGradient>
        <linearGradient id="${pfx}RateOther" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#94A3B8"/><stop offset="100%" stop-color="#64748B"/></linearGradient>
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
      const isOther = Boolean(t.isOtherAggregate);
      const score = Math.max(0, Math.min(5, Number(t.avgRating)));
      const bw = Math.max(4, (score / 5) * barMaxW);
      const fill = isOther ? `url(#${pfx}RateOther)` : (score >= 4.5 ? `url(#${pfx}RateHi)` : score >= 4.0 ? `url(#${pfx}RateMid)` : `url(#${pfx}RateLo)`);
      const valClr = isOther ? '#475569' : ratingTierColor(score);
      const dispLabel = isOther ? (t.shortName || `Lainnya (${fmtInt(t.trainerCount)} trainer)`) : t.name;
      const maxCh = o.maxLabelChars || 28;
      const shortName = dispLabel.length > maxCh ? dispLabel.slice(0, maxCh - 1) + '…' : dispLabel;
      const tip = isOther
        ? `Trainer Lainnya (${fmtInt(t.trainerCount)} trainer non-L&D terevaluasi): Weighted Avg ★ ${score.toFixed(2)} / 5.00 · ${fmtInt(t.evalCount)} responden · Klik untuk lihat detail`
        : `${t.name} (${t.group}): Weighted Avg ★ ${score.toFixed(2)} / 5.00 · ${fmtInt(t.evalCount)} responden · ${fmtInt(t.evalSessions)} sesi terevaluasi · ${ratingTierLabel(score)}`;
      const gAttr = isOther && !o.noClick ? ' style="cursor:pointer" onclick="openReportOtherTrainersModal(\'rating\')"' : '';

      if (isOther && i > 0) {
        svg += `<line x1="8" x2="${W - 4}" y1="${(y - 0.5).toFixed(1)}" y2="${(y - 0.5).toFixed(1)}" stroke="#CBD5E1" stroke-width="1" stroke-dasharray="3 3"/>`;
      }
      svg += `<g${gAttr}><title>${esc(tip)}</title>`;
      svg += `<text x="${labelW - 8}" y="${(y + rowH / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="${o.fontSize || 11.5}" font-weight="${isOther ? '700' : '500'}" fill="${isOther ? '#475569' : CLR.ink}">${esc(shortName)}</text>`;
      svg += `<rect x="${labelW}" y="${(y + barOff).toFixed(1)}" width="${barMaxW.toFixed(1)}" height="${barH}" rx="3" fill="${CLR.track}"/>`;
      svg += `<rect x="${labelW}" y="${(y + barOff).toFixed(1)}" width="${bw.toFixed(1)}" height="${barH}" rx="3" fill="${fill}"/>`;
      svg += `<text x="${W - 4}" y="${(y + rowH / 2).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="${o.valFontSize || 11}" font-weight="700" fill="${valClr}">★ ${score.toFixed(2)} <tspan font-weight="500" font-size="10" fill="${CLR.mute}">(${fmtInt(t.evalCount)} resp)</tspan></text>`;
      svg += '</g>';
    });
    svg += '</svg>';
    if (valid.length > shownLnd.length) {
      svg += `<p class="text-[10.5px] text-[#6B7280] pt-1">Menampilkan ${fmtInt(shownLnd.length)} dari ${fmtInt(valid.length)} Trainer L&amp;D dengan rating tertinggi${hasOther ? ' + ringkasan Lainnya' : ''}. Daftar lengkap tersedia di ekspor Excel.</p>`;
    }
    return svg;
  }

  function buildReportInsights(model) {
    const c = model.compliance, o = model.operator, tr = model.trainer;
    const vt = tr.allTotals || tr.viewTotals;
    const depts = (c.deptRows || []).filter(d => d.target > 0);
    const bestDept = depts.slice().sort((a, b) => b.pct - a.pct || b.done - a.done)[0];
    const focusDept = depts.slice().sort((a, b) => a.pct - b.pct || b.undone - a.undone)[0];
    const topTrainer = (tr.lndHoursList || [])[0] || (tr.listedTrainers || [])[0];
    const ul = o.unitListCombo || { hasData: false };
    const pp = o.prePostAnalytics || { hasData: false };
    const ext = c.externalSafetyMonthly || { year: new Date().getFullYear(), totals: { total: 0, done: 0, pct: 0, companyCount: 0 } };

    return [
      {
        accent: c.pct >= 85 ? CLR.done : (c.pct >= 65 ? CLR.gold : CLR.undone),
        kicker: 'Kepatuhan & Fokus Dept',
        val: `${fmtPct(c.pct, c.target > 0)} tercapai (${fmtInt(c.done)}/${fmtInt(c.target)})${model.mode !== 'all' ? ` · +${fmtInt(c.addedInPeriod)} periode ini` : ''}`,
        sub: bestDept && focusDept
          ? `Tertinggi: ${bestDept.name} (${bestDept.pct.toFixed(1)}%) · Prioritas: ${focusDept.name} (${focusDept.pct.toFixed(1)}%, ${fmtInt(focusDept.undone)} undone)`
          : `${fmtInt(c.mp)} manpower internal · Target acuan 85%`
      },
      {
        accent: o.refAll.pct >= 85 ? CLR.done : CLR.primary,
        kicker: 'Kesiapan Operator & HE',
        val: `Refresh ${fmtPct(o.refAll.pct, o.refAll.total > 0)} (Mining ${o.refMining.pct.toFixed(1)}% · Proc ${o.refProcessing.pct.toFixed(1)}%)`,
        sub: [
          `KIMPER ${fmtPct(o.asHe.pct, o.asHe.total > 0)} (${fmtInt(o.asHe.done)}/${fmtInt(o.asHe.total)})`,
          ul.hasData ? `Armada ${fmtInt(ul.totalUnits)} unit (${ul.overallRatioDone != null ? ul.overallRatioDone.toFixed(2) + '×' : '—'} op/unit)` : null,
          pp.hasData && pp.avgPost != null ? `Post-Test ${pp.avgPost.toFixed(1)}` : null
        ].filter(Boolean).join(' · ')
      },
      {
        accent: CLR.gold,
        kicker: 'Performa & Kualitas Trainer',
        val: `${fmtInt(vt.activeCount)} trainer · ${fmtHrs(vt.jamMengajar)} jam ajar · ${fmtHrs(vt.jamPeserta)} man-hours`,
        sub: (topTrainer ? `Top Jam: ${topTrainer.name} (${fmtHrs(topTrainer.jamMengajar)}j)` : `${fmtInt(vt.sesi)} sesi tercatat`)
          + (tr.ratingOverallAvg != null ? ` · Rating ★ ${tr.ratingOverallAvg.toFixed(2)} (${fmtInt(tr.ratingRespTotal)} resp)` : '')
      },
      {
        accent: CLR.slate,
        kicker: 'Realisasi & Kontraktor',
        val: `${fmtInt(c.realTotal)} peserta realisasi (${fmtInt(c.topicRows.length)} topik · ${fmtHrs(c.realManHours)} jam)`,
        sub: `Kontraktor Eksternal (${ext.year}): ${fmtInt(ext.totals.done)}/${fmtInt(ext.totals.total)} Done (${fmtPct(ext.totals.pct, ext.totals.total > 0)}) · ${fmtInt(ext.totals.companyCount)} mitra`
      }
    ];
  }

  // =========================================================================
  // 4. RENDER UI PRATINJAU LAPORAN (SIMPEL & RAPI)
  // =========================================================================
  function kpiDoneUndoneCard(opts) {
    const hasT = Number(opts.total || 0) > 0;
    const pct = calcPct(opts.done, opts.total);
    const doneW = hasT ? Math.min(100, Math.max(0, pct)).toFixed(1) : '0';
    const undoneW = hasT ? Math.max(0, 100 - Number(doneW)).toFixed(1) : '0';
    const pillCls = !hasT ? 'text-[11px] font-medium text-[#9CA3AF]'
      : pct >= 85 ? 'rpt-pill-done' : pct >= 65 ? 'rpt-pill-warn' : 'rpt-pill-undone';

    return `<div class="rpt-kpi-card" style="border-top:2.5px solid ${opts.accent || CLR.gold}">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11.5px] font-medium text-[#57534E]">${esc(opts.label)}</span>
        <span class="${pillCls} tabular-nums">${fmtPct(pct, hasT)}</span>
      </div>
      <div class="flex items-baseline justify-between gap-2">
        <span class="text-[20px] font-bold text-[#1F2937] tabular-nums leading-tight">${esc(opts.headline)}</span>
        <span class="text-[10.5px] text-[#6B7280] tabular-nums">${esc(opts.subRight || '')}</span>
      </div>
      <div class="w-full h-1.5 rounded bg-[#EFECE6] overflow-hidden flex">
        ${hasT ? `<div class="h-full" style="width:${doneW}%;background:${CLR.done}"></div><div class="h-full" style="width:${undoneW}%;background:#E5A5A5"></div>` : ''}
      </div>
      <div class="flex items-center justify-between gap-2 text-[11px] tabular-nums">
        <span class="text-[#15803D] font-medium">Done: <b>${fmtInt(opts.done)}</b></span>
        <span class="text-[#C83232] font-medium">Undone: <b>${fmtInt(opts.undone)}</b></span>
      </div>
      ${opts.foot ? `<div class="text-[10.5px] text-[#6B7280] pt-1 border-t border-[#EFECE6] truncate" title="${esc(opts.foot)}">${esc(opts.foot)}</div>` : ''}
    </div>`;
  }

  function miniTile(label, value, sub, toneClass) {
    return `<div class="rpt-metric-cell">
      <span class="text-[10.5px] font-medium text-[#6B7280]">${esc(label)}</span>
      <span class="text-[15px] font-bold tabular-nums leading-snug ${toneClass || 'text-[#1F2937]'}">${esc(value)}</span>
      ${sub ? `<span class="text-[10.5px] text-[#6B7280] tabular-nums">${esc(sub)}</span>` : ''}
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
      const activeYr = (typeof window !== 'undefined' && window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL')
        ? String(window.GLOBAL_YEAR_FILTER)
        : '';
      if (model.mode === 'all') {
        pSelect.disabled = true;
        pSelect.innerHTML = `<option value="">${activeYr ? 'Tahun ' + esc(activeYr) + ' (YTD)' : 'Semua Periode (YTD)'}</option>`;
      } else {
        pSelect.disabled = !model.periods.length;
        pSelect.innerHTML = model.periods.map(p => {
          const lbl = model.mode === 'week'
            ? fmtWeekLabel(p)
            : (model.mode === 'month' ? fmtMonthLabel(p) : ('Tahun ' + p));
          return `<option value="${esc(p)}"${p === model.period ? ' selected' : ''}>${esc(lbl)}</option>`;
        }).join('') || `<option value="">${activeYr ? 'Belum ada data di tahun ' + esc(activeYr) : 'Belum ada data bertanggal'}</option>`;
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

    const trPersonSel = document.getElementById('rpt-tr-person-filter');
    if (trPersonSel && model.trainer) {
      const pOpts = model.trainer.personOptions || [];
      trPersonSel.innerHTML = [
        `<option value="all">Semua Trainer (${fmtInt(pOpts.length)})</option>`,
        ...pOpts.map(p => {
          const heTag = p.heTypesPreview ? ` · ${p.heTypesPreview}` : '';
          const suffix = p.isRoster ? '' : ' [Non-L&D]';
          return `<option value="${esc(p.key)}"${model.trainer.personFilter === p.key ? ' selected' : ''}>${esc(p.name)}${suffix} (${fmtInt(p.total)} pes${heTag})</option>`;
        })
      ].join('');
      trPersonSel.value = model.trainer.personFilter || 'all';
    }

    const trHeTypeSel = document.getElementById('rpt-tr-he-type-filter');
    if (trHeTypeSel && model.trainer) {
      const htOpts = model.trainer.heTypeOptions || [];
      const htTot = model.trainer.heTypeTotalRows || 0;
      trHeTypeSel.innerHTML = [
        `<option value="all">Semua Sumber &amp; Jenis</option>`,
        ...(htTot > 0 ? [`<option value="he_only"${model.trainer.heTypeFilter === 'he_only' ? ' selected' : ''}>heRecord: Semua Jenis (${fmtInt(htTot)})</option>`] : []),
        ...htOpts.map(h => `<option value="${esc(h.value)}"${model.trainer.heTypeFilter === h.value ? ' selected' : ''}>heRecord: ${esc(h.label)} (${fmtInt(h.total)})</option>`)
      ].join('');
      trHeTypeSel.value = model.trainer.heTypeFilter || 'all';
    }

    // --- Kop & Meta ---
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('rpt-doc-kicker', model.bounds.kicker);
    setTxt('rpt-doc-title', model.bounds.title);
    setTxt('rpt-period-badge', model.bounds.label);
    const genStr = model.generatedAt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
      + ', ' + model.generatedAt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WITA';
    setTxt('rpt-generated-at', 'Diperbarui: ' + genStr);
    setTxt('rpt-status-pill', `${model.mode === 'week' ? 'Mingguan' : model.mode === 'month' ? 'Bulanan' : model.mode === 'year' ? 'Tahunan' : 'YTD'} · ${model.bounds.label}`);

    // --- Executive Summary & KPI Scorecard Card (Laporan — sinkron dengan semua filter laporan) ---
    if (model.scorecard) {
      const sc = model.scorecard;
      setTxt('esc-rpt-period-text', sc.reportingPeriod);
      setTxt('esc-rpt-snapshot-heading', sc.snapshotHeading);
      const rptScGrid = document.getElementById('esc-rpt-grid');
      if (rptScGrid) rptScGrid.innerHTML = renderExecutiveScorecardTilesHtml(sc, { isReport: true });

      const rptMonthlyEl = document.getElementById('esc-rpt-monthly');
      if (rptMonthlyEl) {
        const mHtml = renderExecutiveScorecardMonthlyHtml(sc, { isReport: true });
        rptMonthlyEl.innerHTML = mHtml;
        rptMonthlyEl.classList.toggle('hidden', !mHtml);
      }

      const rptTagsEl = document.getElementById('esc-rpt-filter-tags');
      if (rptTagsEl) {
        const tagBadges = (sc.activeFilterTags || []).map(tag => `<span class="esc-tile-badge">${esc(tag)}</span>`);
        const focusChip = renderEscFocusChipHtml();
        if (focusChip) tagBadges.push(focusChip);
        rptTagsEl.innerHTML = tagBadges.join('');
        rptTagsEl.classList.toggle('hidden', !tagBadges.length);
      }
      syncEscInteractiveDom(rptScGrid);

      const rptPeriodSel = document.getElementById('esc-rpt-period-select');
      if (rptPeriodSel && pSelect) {
        rptPeriodSel.innerHTML = pSelect.innerHTML;
        rptPeriodSel.value = pSelect.value;
        rptPeriodSel.disabled = pSelect.disabled;
      }
      const rptPrevBtn = document.getElementById('esc-rpt-prev-btn');
      const rptNextBtn = document.getElementById('esc-rpt-next-btn');
      if (rptPrevBtn) rptPrevBtn.disabled = model.mode === 'all' || idx === -1 || idx >= model.periods.length - 1;
      if (rptNextBtn) rptNextBtn.disabled = model.mode === 'all' || idx <= 0;

      const rptBdEl = document.getElementById('esc-rpt-breakdown');
      const rptBdBtn = document.getElementById('esc-rpt-breakdown-btn');
      if (rptBdEl) {
        rptBdEl.classList.toggle('hidden', !RPT_STATE.showScorecardBreakdown);
        if (RPT_STATE.showScorecardBreakdown) rptBdEl.innerHTML = renderExecutiveScorecardBreakdownHtml(sc);
      }
      if (rptBdBtn) rptBdBtn.setAttribute('aria-expanded', String(RPT_STATE.showScorecardBreakdown));
    }

    const scopeTagsEl = document.getElementById('rpt-scope-tags');
    if (scopeTagsEl) {
      const trLbl = model.trainer.activePersonName
        ? model.trainer.activePersonName
        : (model.trainer.groupFilter === 'all' ? 'Semua Trainer'
          : model.trainer.groupFilter === 'roster' ? 'Trainer L&D'
          : model.trainer.groupFilter === 'other' ? 'Non-L&D'
          : (model.trainer.activeCategoryLabel || 'Trainer L&D'));
      scopeTagsEl.innerHTML = [
        `<span class="rpt-scope-tag">Kepatuhan: ${esc(model.compliance.scope === 'safety' ? 'Safety 18' : 'All Internal')}</span>`,
        `<span class="rpt-scope-tag">HE: ${esc(model.operator.heModeLabel)}</span>`,
        `<span class="rpt-scope-tag">Trainer: ${esc(trLbl)}${model.trainer.activeHeTypeLabel ? ' · ' + esc(model.trainer.activeHeTypeLabel) : ''}</span>`
      ].join('');
    }

    // --- Ringkasan Eksekutif (6 KPI + 4 Sorotan Utama) ---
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
        kpiDoneUndoneCard({
          label: 'Realisasi Pelatihan Periode',
          headline: `${fmtInt(c.realTotal)} Peserta`,
          subRight: `${fmtInt(c.realSessions)} sesi`,
          done: c.realDone, undone: c.realUndone, total: c.realTotal,
          accent: CLR.done,
          foot: `${fmtInt(c.topicRows.length)} topik · ${fmtHrs(c.realManHours)} jam peserta`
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
        `<div class="rpt-kpi-card" style="border-top:2.5px solid ${CLR.gold}">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[11.5px] font-medium text-[#57534E]">Aktivitas Trainer &amp; Jam</span>
            <span class="px-1.5 py-0.5 rounded bg-[#F7F3EA] border border-[#E4D6B8] text-[#2B190B] text-[10.5px] font-semibold tabular-nums">${fmtInt(t.activeCount)} Trainer</span>
          </div>
          <div class="flex items-baseline justify-between gap-2">
            <span class="text-[20px] font-bold text-[#1F2937] tabular-nums leading-tight">${fmtHrs(t.jamMengajar)} <span class="text-[11px] font-normal text-[#6B7280]">jam ajar</span></span>
            <span class="text-[10.5px] text-[#6B7280] tabular-nums">${fmtInt(t.sesi)} sesi</span>
          </div>
          <div class="flex items-center justify-between gap-2 text-[11px] pt-1 border-t border-[#EFECE6] tabular-nums">
            <span class="text-[#6B7280]">Jam Peserta (Man-Hours)</span>
            <span class="font-semibold text-[#2B190B]">${fmtHrs(t.jamPeserta)} jam</span>
          </div>
          <div class="flex items-center justify-between gap-2 text-[10.5px] text-[#6B7280] tabular-nums">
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

    const insEl = document.getElementById('rpt-exec-insights');
    if (insEl) {
      insEl.innerHTML = buildReportInsights(model).map(it => `<div class="rpt-insight-card" style="--ins-accent:${it.accent}">
        <span class="rpt-insight-kicker">${esc(it.kicker)}</span>
        <span class="rpt-insight-val tabular-nums">${esc(it.val)}</span>
        <span class="rpt-insight-sub tabular-nums">${esc(it.sub)}</span>
      </div>`).join('');
    }

    // --- Grafik Tren Periode ---
    const trendTitle = model.mode === 'week'
      ? 'Tren Harian Peserta Pelatihan (Senin – Minggu · Done vs Undone)'
      : model.mode === 'month'
        ? 'Tren Mingguan Peserta Pelatihan dalam Bulan (Pekan 1 – 5 · Done vs Undone)'
        : model.mode === 'year'
          ? `Tren Bulanan Peserta Pelatihan Tahun ${model.period} (Jan – Des · Done vs Undone)`
          : 'Tren Bulanan Peserta Pelatihan (12 Bulan Terakhir · Done vs Undone)';
    setTxt('rpt-trend-title', trendTitle);
    setTxt('rpt-trend-sub', `Total periode: ${fmtInt(model.combinedParticipants.total)} peserta · Done ${fmtInt(model.combinedParticipants.done)} (${fmtPct(model.combinedParticipants.pct, model.combinedParticipants.total > 0)}) · Undone ${fmtInt(model.combinedParticipants.undone)}.`);
    const trendHost = document.getElementById('rpt-trend-chart');
    if (trendHost) trendHost.innerHTML = svgTrendStackedColumns(model.trendBuckets, model.mode);

    const rptWkHost = document.getElementById('rpt-trend-weekly-chart');
    if (rptWkHost && window.LndWeeklyTimeline) {
      rptWkHost.innerHTML = window.LndWeeklyTimeline.renderSvg(model.weeklyTimeline, {
        ariaLabel: 'Timeline Lengkap Peserta Pelatihan Per Minggu (Minggu · Bulan · Tahun)',
        emptyText: 'Belum ada data bertanggal untuk timeline mingguan lengkap.'
      });
      setTxt('rpt-trend-weekly-sub', window.LndWeeklyTimeline.summaryText(model.weeklyTimeline, { emptyText: 'Belum ada data bertanggal.' }));
    }
    if (window.LndDailyTimeline && document.getElementById('rpt-trend-daily-chart')) {
      window.LndDailyTimeline.renderInto('rpt-trend-daily-chart', model.dailyTimeline, {
        title: 'Laporan — Jumlah Peserta & Sesi Training per Hari',
        ariaLabel: 'Timeline Harian Peserta dan Sesi Training',
        emptyText: 'Belum ada data pelatihan harian bertanggal.'
      });
    }

    // -----------------------------------------------------------------------
    // BAGIAN 1: KEPATUHAN PELATIHAN
    // -----------------------------------------------------------------------
    const secComp = document.getElementById('rpt-sec-compliance');
    if (secComp) secComp.classList.toggle('hidden', !model.sections.compliance);
    if (model.sections.compliance) {
      const c = model.compliance;
      setTxt('rpt-comp-subtitle', `${c.scopeLabel} (${c.asOfLabel}) · ${fmtInt(c.mp)} personel internal + realisasi pelatihan periode ${model.bounds.label}.`);
      setTxt('rpt-comp-badge', `Kepatuhan ${fmtPct(c.pct, c.target > 0)} · Realisasi ${fmtPct(c.realPct, c.realTotal > 0)}`);

      const compKpi = document.getElementById('rpt-comp-kpis');
      if (compKpi) {
        compKpi.innerHTML = [
          miniTile('Target Wajib Matriks', fmtInt(c.target), `${fmtInt(c.mp)} personel · ${c.asOfLabel}`),
          miniTile('Matriks Done', fmtInt(c.done), fmtPct(c.pct, c.target > 0) + ' tercapai', 'text-[#15803D]'),
          miniTile('Matriks Undone', fmtInt(c.undone), fmtPct(c.target > 0 ? 100 - c.pct : 0, c.target > 0) + ' belum selesai', 'text-[#C83232]'),
          miniTile('Tambahan Periode', '+' + fmtInt(c.addedInPeriod), model.mode === 'all' ? 'Total bertanggal' : `${c.deltaPct >= 0 ? '+' : ''}${c.deltaPct.toFixed(1)}% di periode`, 'text-[#8A5F0F]'),
          miniTile('Realisasi Periode', `${fmtInt(c.realDone)} / ${fmtInt(c.realUndone)}`, `${fmtPct(c.realPct, c.realTotal > 0)} dari ${fmtInt(c.realTotal)} peserta`)
        ].join('');
      }

      const compDonut = document.getElementById('rpt-comp-donut');
      if (compDonut) {
        const activeDepts = (c.deptRows || []).filter(d => d.target > 0);
        const totDept = activeDepts.length || 1;
        const dHit = activeDepts.filter(d => d.pct >= 85).length;
        const dMid = activeDepts.filter(d => d.pct >= 60 && d.pct < 85).length;
        const dLow = activeDepts.filter(d => d.pct < 60).length;
        const gapPct = Math.max(0, 85 - Number(c.pct || 0));
        const tierBar = (lbl, cnt, clr, txtCls) => `<div class="flex flex-col gap-1">
          <div class="flex items-center justify-between text-[11px]">
            <span class="font-medium text-[#374151]">${lbl}</span>
            <span class="font-mono font-bold tabular-nums ${txtCls}">${fmtInt(cnt)}/${fmtInt(activeDepts.length)} dept</span>
          </div>
          <div class="h-2 rounded-full bg-[#EFECE6] overflow-hidden"><div class="h-full rounded-full" style="width:${((cnt / totDept) * 100).toFixed(1)}%;background:${clr}"></div></div>
        </div>`;

        compDonut.innerHTML = `<div class="flex-1 flex flex-col justify-center">` + svgDonutGroup([
          {
            title: 'Kepatuhan Matriks Wajib',
            sub: c.asOfLabel,
            unit: 'target',
            total: c.target, done: c.done, undone: c.undone, color: CLR.done
          }
        ], { largeSingle: true }) + `</div>
        <div class="rounded border border-[#ECE8E0] bg-[#FAF8F4] p-3 flex flex-col gap-2.5">
          <div class="flex items-center justify-between text-[11px] border-b border-[#ECE8E0] pb-1.5">
            <span class="font-bold text-[#2B190B]">Posisi Departemen vs Target 85%</span>
            <span class="font-mono font-semibold ${gapPct > 0 ? 'text-[#B45309]' : 'text-[#15803D]'}">${gapPct > 0 ? `Gap -${gapPct.toFixed(1)}%` : 'Target Tercapai'}</span>
          </div>
          ${tierBar('Tercapai (≥ 85%)', dHit, '#15803D', 'text-[#15803D]')}
          ${tierBar('Perlu Dorongan (60 – 84%)', dMid, '#C2923E', 'text-[#B45309]')}
          ${tierBar('Prioritas (< 60%)', dLow, '#C83232', 'text-[#C83232]')}
        </div>`;
      }

      const compDeptChart = document.getElementById('rpt-comp-dept-chart');
      if (compDeptChart) {
        compDeptChart.innerHTML = svgHorizontalStackedBars(
          c.deptRows.filter(d => d.target > 0).map(d => ({ label: d.name, total: d.target, done: d.done, undone: d.undone })),
          { scale: 'percent', targetLine: 85, limit: 16, ariaLabel: 'Kepatuhan per Departemen', emptyText: 'Data kepatuhan per departemen belum tersedia.' }
        );
      }

      setTxt('rpt-comp-dept-count', `${fmtInt(c.deptRows.length)} departemen · ${c.asOfLabel}`);
      const cumHost = document.getElementById('rpt-comp-cum-trend-chart');
      const cumTitle = document.getElementById('rpt-comp-cum-trend-title');
      const cumSub = document.getElementById('rpt-comp-cum-trend-sub');
      if (cumHost && typeof window.renderLndCumulativeTrendSvg === 'function') {
        const cumKey = c.scope === 'all' ? 'all' : 'safety';
        const cumLbl = cumKey === 'safety' ? 'Safety Mandatory' : 'All Internal Matrix';
        if (cumTitle) cumTitle.textContent = `${cumLbl} Completion Trend (Cumulative %)`;
        const cumSrc = window.TRAINING_MATRIX_TREND && window.TRAINING_MATRIX_TREND[cumKey];
        const cumData = (cumSrc && typeof window.buildLndCumulativeTrendData === 'function') ? window.buildLndCumulativeTrendData(cumSrc, { maxPoints: 24 }) : null;
        if (cumData && cumData.shown.length) {
          cumHost.innerHTML = window.renderLndCumulativeTrendSvg(cumSrc, {
            idPrefix: 'rptCumTr',
            width: 1000,
            height: 270,
            decimals: 2,
            color: '#3B6694',
            ariaLabel: `${cumLbl} completion trend kumulatif laporan`
          });
          if (cumSub) {
            cumSub.textContent = `${fmtInt(cumData.last.count)} dari ${fmtInt(cumData.target)} target peserta selesai • ${cumData.last.pct.toFixed(2)}% per ${cumData.last.date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}`;
          }
        } else {
          if (cumSub) cumSub.textContent = 'Belum ada realisasi selesai bertanggal.';
          cumHost.innerHTML = '<p class="py-6 text-center text-xs text-[#6B7280]">Belum ada realisasi selesai bertanggal untuk kurva kumulatif.</p>';
        }
      }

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
            : s.groupTag === 'Induksi'
              ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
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

      // Detail terpisah: Safety Mandatory (terhubung 18 Modul JCS Internal) vs Induksi — Full Grafik + Ikon Mata Detail
      const scopeDetailHost = document.getElementById('rpt-comp-scope-detail');
      if (scopeDetailHost) {
        const sm = scopes.find(s => s.key === 'safety_mandatory');
        const ind = scopes.find(s => s.key === 'induction');
        window.__lndScopeEyeData = {
          sm: sm || null,
          ind: ind || null,
          periodLabel: model.bounds.label || ''
        };
        renderCompactScopeDetailHost(scopeDetailHost);
      }
    }

    // -----------------------------------------------------------------------
    // BAGIAN 2: OPERATOR & ARMADA
    // -----------------------------------------------------------------------
    const secOp = document.getElementById('rpt-sec-operator');
    if (secOp) secOp.classList.toggle('hidden', !model.sections.operator);
    if (model.sections.operator) {
      const o = model.operator;
      const ul = o.unitListCombo || { hasData: false };
      setTxt(
        'rpt-op-subtitle',
        `Mode filter: ${o.heModeLabel} · ${fmtInt(o.unitCount)} jenis unit HE tercatat`
          + (ul.hasData ? ` · ${fmtInt(ul.totalUnits)} unit fisik (${fmtInt(ul.opsUnitTotal)} HE Ops) dari unit_List.` : '.')
      );
      setTxt('rpt-op-badge', `Refresh ${fmtPct(o.refAll.pct, o.refAll.total > 0)} · KIMPER ${fmtPct(o.asHe.pct, o.asHe.total > 0)}`);

      const opKpi = document.getElementById('rpt-op-kpis');
      if (opKpi) {
        opKpi.innerHTML = [
          miniTile('Refresh Done / Undone', `${fmtInt(o.refAll.done)} / ${fmtInt(o.refAll.undone)}`, `${fmtPct(o.refAll.pct, o.refAll.total > 0)} dari ${fmtInt(o.refAll.total)} operator`, 'text-[#15803D]'),
          miniTile('Refresh Periode Ini', fmtInt(o.refInPeriod.done) + ' selesai', `${fmtInt(o.refInPeriod.undone)} belum · Total ${fmtInt(o.refInPeriod.total)}`),
          miniTile('Training HE', `${fmtInt(o.trHe.done)} / ${fmtInt(o.trHe.undone)}`, `${fmtPct(o.trHe.pct, o.trHe.total > 0)} · ${fmtHrs(o.trHe.hours)} jam`),
          miniTile('Assessment HE / KIMPER', `${fmtInt(o.asHe.done)} / ${fmtInt(o.asHe.undone)}`, `${fmtPct(o.asHe.pct, o.asHe.total > 0)} kompeten (${fmtInt(o.asHe.total)} total)`),
          ul.hasData
            ? miniTile('Populasi Unit (unit_List)', `${fmtInt(ul.totalUnits)} Unit`, `${fmtInt(ul.opsUnitTotal)} HE Ops · Rasio ${ul.overallRatioDone != null ? ul.overallRatioDone.toFixed(2) + '×' : '—'} op/unit`, 'text-[#8A5F0F]')
            : miniTile('Total Unit Armada', fmtInt(o.unitCount) + ' Unit', `Jam HE: ${fmtHrs(o.catTotals.hours)} jam`)
        ].join('');
      }

      const opDonut = document.getElementById('rpt-op-donut');
      if (opDonut) {
        const refMpDone = o.refMining.done + o.refProcessing.done;
        const refMpUndone = o.refMining.undone + o.refProcessing.undone;
        const refMpTotal = o.refMining.total + o.refProcessing.total;
        const catBarsSvg = svgHorizontalStackedBars(
          (o.categoryRows || []).map(r => ({ label: r.label.replace('Refresh Operator — ', 'Refresh ').replace(' (Periode)', ''), total: r.total, done: r.done, undone: r.undone })),
          { idPrefix: 'rptOpDonutCat', scale: 'percent', limit: 4, width: 520, labelW: 138, valW: 112, ariaLabel: 'Persentase Done vs Undone per Kategori HE' }
        );
        opDonut.innerHTML = svgDonutGroup([
          { title: 'Refresh Mining', total: o.refMining.total, done: o.refMining.done, undone: o.refMining.undone, color: CLR.done },
          { title: 'Refresh Processing', total: o.refProcessing.total, done: o.refProcessing.done, undone: o.refProcessing.undone, color: CLR.done },
          { title: 'Refresh Total', sub: 'Mining + Processing', total: refMpTotal, done: refMpDone, undone: refMpUndone, color: CLR.done }
        ]) + `<div class="rounded border border-[#ECE8E0] bg-[#FAF8F4] p-2.5 flex flex-col gap-1.5">
          <div class="flex items-center justify-between text-[11px] font-semibold text-[#2B190B] px-1">
            <span>Capaian per Kategori HE (%)</span>
            <span class="text-[10px] font-medium text-[#6B7280] tabular-nums">Total ${fmtInt(o.catTotals.total)} op</span>
          </div>
          ${catBarsSvg}
        </div>`;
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

      const opCatChart = document.getElementById('rpt-op-cat-chart');
      if (opCatChart) {
        opCatChart.innerHTML = svgHorizontalStackedBars(
          (o.categoryRows || []).map(r => ({
            label: r.label.replace('Refresh Operator — ', 'Refresh ').replace(' (Periode)', ''),
            total: r.total, done: r.done, undone: r.undone
          })),
          { idPrefix: 'rptOpCatVol', scale: 'count', limit: 6, width: 560, labelW: 156, valW: 118, ariaLabel: 'Volume Done vs Undone per Kategori HE', emptyText: 'Belum ada data kategori HE.' }
        );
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

      // Kombinasi unit_List (Populasi Unit Fisik) x Operator & Training HE
      setTxt(
        'rpt-op-unitlist-combo-sub',
        ul.hasData
          ? `${fmtInt(ul.opsUnitTotal)} unit HE operasional vs ${fmtInt(ul.opsRefreshDone)} Op Done & ${fmtInt(ul.opsRefreshUndone)} Undone · Rasio ${ul.overallRatioDone != null ? ul.overallRatioDone.toFixed(2) + '×' : '—'} op/unit`
          : 'Data sheet unit_List belum termuat.'
      );
      const rptUlCombo = document.getElementById('rpt-op-unitlist-combo-chart');
      if (rptUlCombo) {
        rptUlCombo.innerHTML = typeof svgUnitListComboBars === 'function'
          ? svgUnitListComboBars(ul, { idPrefix: 'rptUl', width: 640, labelW: 168, valW: 146 })
          : '<p class="py-6 text-center text-xs text-[#6B7280]">Helper grafik unit_List belum tersedia.</p>';
      }

      setTxt(
        'rpt-op-unitlist-mfg-sub',
        ul.hasData
          ? `${fmtInt(ul.totalUnits)} unit · ${fmtInt(ul.manufacturerCount)} manufaktur (${fmtInt(ul.categoryCount)} kategori)`
          : 'Distribusi unit fisik berdasarkan merek/manufaktur'
      );
      const rptUlMfg = document.getElementById('rpt-op-unitlist-mfg-chart');
      if (rptUlMfg) {
        rptUlMfg.innerHTML = typeof svgUnitListMfgBars === 'function'
          ? svgUnitListMfgBars(ul.manufacturerCounts, ul.totalUnits, { idPrefix: 'rptMfg', limit: 10 })
          : '<p class="py-6 text-center text-xs text-[#6B7280]">Helper grafik manufaktur belum tersedia.</p>';
      }

      setTxt(
        'rpt-op-unitlist-count',
        ul.hasData
          ? `${fmtInt(ul.totalUnits)} unit fisik (${fmtInt(ul.opsUnitTotal)} HE Ops + ${fmtInt(ul.auxUnitTotal)} Pendukung)`
          : 'Sheet unit_List belum termuat'
      );
      const ulBody = document.getElementById('rpt-op-unitlist-tbody');
      const ulFoot = document.getElementById('rpt-op-unitlist-tfoot');
      const famRows = ul.familyRows || [];
      if (ulBody) {
        ulBody.innerHTML = famRows.length
          ? famRows.map(f => {
              const rTxt = f.ratioDonePerUnit != null ? `${f.ratioDonePerUnit.toFixed(2)}×` : (f.isOps ? '—' : 'Non-Op');
              const rCls = f.ratioDonePerUnit == null ? 'text-[#9CA3AF]'
                : f.ratioDonePerUnit >= 2 ? 'text-[#15803D] font-bold'
                : f.ratioDonePerUnit >= 1 ? 'text-[#B8862D] font-bold'
                : 'text-[#C83232] font-bold';
              return `<tr>
                <td class="py-1.5 px-2.5 font-semibold">${esc(f.label)}</td>
                <td class="py-1.5 px-2 text-right tabular-nums font-bold text-[#2B190B]">${fmtInt(f.unitCount)}</td>
                <td class="py-1.5 px-2 text-[11px] text-[#4B5563] max-w-[190px] truncate" title="${esc(f.topMfgText)}">${esc(f.topMfgText)}</td>
                <td class="py-1.5 px-2 text-right tabular-nums font-bold text-[#15803D]">${fmtInt(f.refreshDone)}</td>
                <td class="py-1.5 px-2 text-right tabular-nums font-bold text-[#C83232]">${fmtInt(f.refreshUndone)}</td>
                <td class="py-1.5 px-2 text-right">${pctPill(f.refreshPct, f.refreshTotal > 0)}</td>
                <td class="py-1.5 px-2 text-right tabular-nums font-medium">${fmtInt(f.trainTotal)}</td>
                <td class="py-1.5 px-2 text-right tabular-nums">${f.assessTotal > 0 ? `${fmtInt(f.assessPass)}/${fmtInt(f.assessTotal)}` : '—'}</td>
                <td class="py-1.5 px-2.5 text-right tabular-nums ${rCls}">${rTxt}</td>
              </tr>`;
            }).join('')
          : '<tr><td colspan="9" class="py-5 text-center text-[#4B5563]">Data unit_List belum termuat pada sumber spreadsheet.</td></tr>';
      }
      if (ulFoot) {
        ulFoot.innerHTML = famRows.length ? `<tr>
          <td class="py-2 px-2.5">Total Armada Site (${fmtInt(ul.opsUnitTotal)} HE Ops + ${fmtInt(ul.auxUnitTotal)} Pendukung)</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(ul.totalUnits)}</td>
          <td class="py-2 px-2 text-[11px]">${fmtInt(ul.manufacturerCount)} Manufaktur</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(ul.opsRefreshDone)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(ul.opsRefreshUndone)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtPct(ul.opsRefreshPct, ul.opsRefreshTotal > 0)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(ul.opsTrainTotal)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${ul.opsAssessTotal > 0 ? `${fmtInt(ul.opsAssessPass)}/${fmtInt(ul.opsAssessTotal)}` : '—'}</td>
          <td class="py-2 px-2.5 text-right tabular-nums">${ul.overallRatioDone != null ? ul.overallRatioDone.toFixed(2) + '×' : '—'}</td>
        </tr>` : '';
      }

      // Analisis Nilai Pre-Test & Post-Test HE (Per Unit, Departemen, Crew/Posisi, Company, Pelatih, Operator)
      const pp = o.prePostAnalytics || { hasData: false, byUnit: [], byDepartment: [], byCrew: [], byCompany: [], byTrainer: [], byOperator: [] };
      const dimSel = document.getElementById('rpt-op-prepost-dim');
      if (dimSel) {
        if (dimSel.value !== RPT_STATE.heScoreDim) dimSel.value = RPT_STATE.heScoreDim;
        const crewOpt = dimSel.querySelector('option[value="crew"]');
        if (crewOpt) crewOpt.textContent = pp.hasCrewCol ? 'Per Shift Crew' : 'Per Crew / Posisi';
      }
      const ppDimMap = {
        unit:       { label: 'Unit Alat Berat', rows: pp.byUnit || [] },
        department: { label: 'Departemen', rows: pp.byDepartment || [] },
        crew:       { label: pp.crewDimLabel || 'Crew / Posisi', rows: pp.byCrew || [] },
        company:    { label: 'Company / Mitra', rows: pp.byCompany || [] },
        trainer:    { label: 'Pelatih / Assessor', rows: pp.byTrainer || [] },
        operator:   { label: 'Operator / Peserta', rows: pp.byOperator || [] }
      };
      const activeDim = ppDimMap[RPT_STATE.heScoreDim] || ppDimMap.unit;
      const ppRows = activeDim.rows;

      setTxt(
        'rpt-op-prepost-sub',
        pp.hasData
          ? `${fmtInt(pp.scoredRows)} rekaman bernilai (${fmtInt(pp.uniqueScoredPeople)} peserta unik)${pp.isCumulativeFallback ? ' · Kumulatif seluruh heRecord (belum ada data nilai pada periode ini)' : ' · Sesuai cakupan HE aktif'}`
          : 'Belum ada nilai pada kolom Nilai Pre-Test / Nilai Post-Test di tab heRecord.'
      );
      const ppKpis = document.getElementById('rpt-op-prepost-kpis');
      if (ppKpis) {
        ppKpis.innerHTML = [
          miniTile('Avg Nilai Pre-Test', pp.avgPre != null ? pp.avgPre.toFixed(1) : '—', pp.preCount ? `${fmtInt(pp.preCount)} data Pre-Test` : 'Belum ada data', 'text-[#8A5F0F]'),
          miniTile('Avg Nilai Post-Test', pp.avgPost != null ? pp.avgPost.toFixed(1) : '—', pp.postCount ? `${fmtInt(pp.pass80Count)}/${fmtInt(pp.postCount)} skor ≥ 80` : 'Belum ada data', pp.avgPost != null && pp.avgPost >= 80 ? 'text-[#15803D]' : 'text-[#2B190B]'),
          miniTile('Peserta Bernilai', fmtInt(pp.uniqueScoredPeople), `${fmtInt(pp.scoredRows)} rekaman bernilai`, 'text-[#2B190B]')
        ].join('');
      }
      setTxt('rpt-op-prepost-chart-title', `Perbandingan Avg Pre-Test vs Post-Test — ${activeDim.label}`);
      setTxt('rpt-op-prepost-chart-sub', pp.hasData ? `Skala 0–100 · garis acuan 80 · ${fmtInt(ppRows.length)} ${activeDim.label.toLowerCase()} bernilai` : 'Skala 0–100 dengan garis acuan kompetensi 80');
      const ppChart = document.getElementById('rpt-op-prepost-chart');
      if (ppChart) {
        ppChart.innerHTML = typeof svgHePrePostBars === 'function'
          ? svgHePrePostBars(ppRows, { width: 760, labelW: 186, valW: 130, maxRows: 12 })
          : '<div class="py-6 text-center text-xs text-[#6B7280]">Helper grafik Pre/Post belum tersedia.</div>';
      }
      setTxt('rpt-op-prepost-table-title', `Rata-rata Nilai Pre-Test & Post-Test per ${activeDim.label}`);
      setTxt('rpt-op-prepost-count', `${fmtInt(ppRows.length)} ${activeDim.label}`);
      const ppThead = document.getElementById('rpt-op-prepost-thead');
      const ppTbody = document.getElementById('rpt-op-prepost-tbody');
      const ppTfoot = document.getElementById('rpt-op-prepost-tfoot');
      const isOpDim = RPT_STATE.heScoreDim === 'operator';
      if (ppThead) {
        ppThead.innerHTML = isOpDim
          ? `<tr>
              <th class="py-2 px-2.5">Nama Operator / Peserta</th>
              <th class="py-2 px-2">ID</th>
              <th class="py-2 px-2">Crew / Posisi</th>
              <th class="py-2 px-2">Departemen</th>
              <th class="py-2 px-2">Unit</th>
              <th class="py-2 px-2 text-right">Uji</th>
              <th class="py-2 px-2 text-right">Avg Pre</th>
              <th class="py-2 px-2.5 text-right">Avg Post</th>
            </tr>`
          : `<tr>
              <th class="py-2 px-2.5">${esc(activeDim.label)}</th>
              <th class="py-2 px-2 text-right">Data Nilai</th>
              <th class="py-2 px-2 text-right">Total Baris</th>
              <th class="py-2 px-2 text-right">Avg Pre-Test</th>
              <th class="py-2 px-2 text-right">Avg Post-Test</th>
              <th class="py-2 px-2 text-right">Min–Max Post</th>
              <th class="py-2 px-2.5 text-right">≥ 80</th>
            </tr>`;
      }
      if (ppTbody) {
        if (!ppRows.length) {
          ppTbody.innerHTML = `<tr><td colspan="${isOpDim ? 8 : 7}" class="py-5 text-center text-[#4B5563]">Belum ada data Nilai Pre-Test / Post-Test untuk ${esc(activeDim.label)}.</td></tr>`;
        } else if (isOpDim) {
          ppTbody.innerHTML = ppRows.map(r => `<tr>
            <td class="py-1.5 px-2.5 font-semibold">${esc(r.label)}</td>
            <td class="py-1.5 px-2 font-mono text-[11px] text-[#4B5563]">${esc(r.empId || '—')}</td>
            <td class="py-1.5 px-2 text-[#4B5563]">${esc(r.position || '—')}</td>
            <td class="py-1.5 px-2 text-[#4B5563]">${esc(r.department || '—')}</td>
            <td class="py-1.5 px-2 font-medium text-[#8A5F0F]">${esc(r.unitsText || '—')}</td>
            <td class="py-1.5 px-2 text-right tabular-nums">${fmtInt(r.scoredRows)}</td>
            <td class="py-1.5 px-2 text-right tabular-nums ${scoreToneClass(r.avgPre)}">${fmtScore(r.avgPre)}</td>
            <td class="py-1.5 px-2.5 text-right tabular-nums ${scoreToneClass(r.avgPost)}">${fmtScore(r.avgPost)}</td>
          </tr>`).join('');
        } else {
          ppTbody.innerHTML = ppRows.map(r => `<tr>
            <td class="py-1.5 px-2.5 font-semibold">${esc(r.label)}</td>
            <td class="py-1.5 px-2 text-right tabular-nums font-bold">${fmtInt(r.scoredRows)}</td>
            <td class="py-1.5 px-2 text-right tabular-nums text-[#6B7280]">${fmtInt(r.totalRows)}</td>
            <td class="py-1.5 px-2 text-right tabular-nums ${scoreToneClass(r.avgPre)}">${fmtScore(r.avgPre)}</td>
            <td class="py-1.5 px-2 text-right tabular-nums ${scoreToneClass(r.avgPost)}">${fmtScore(r.avgPost)}</td>
            <td class="py-1.5 px-2 text-right tabular-nums text-[#4B5563]">${r.minPost != null && r.maxPost != null ? `${r.minPost.toFixed(0)}–${r.maxPost.toFixed(0)}` : '—'}</td>
            <td class="py-1.5 px-2.5 text-right tabular-nums">${r.postCount > 0 ? `${fmtInt(r.pass80Count)}/${fmtInt(r.postCount)}` : '—'}</td>
          </tr>`).join('');
        }
      }
      if (ppTfoot) {
        ppTfoot.innerHTML = ppRows.length
          ? (isOpDim
              ? `<tr>
                  <td class="py-2 px-2.5" colspan="5">Total / Rata-rata Tertimbang (${fmtInt(ppRows.length)} Peserta)</td>
                  <td class="py-2 px-2 text-right tabular-nums">${fmtInt(pp.scoredRows)}</td>
                  <td class="py-2 px-2 text-right tabular-nums ${scoreToneClass(pp.avgPre)}">${fmtScore(pp.avgPre)}</td>
                  <td class="py-2 px-2.5 text-right tabular-nums ${scoreToneClass(pp.avgPost)}">${fmtScore(pp.avgPost)}</td>
                </tr>`
              : `<tr>
                  <td class="py-2 px-2.5">Total / Rata-rata Tertimbang (${fmtInt(ppRows.length)} ${esc(activeDim.label)})</td>
                  <td class="py-2 px-2 text-right tabular-nums">${fmtInt(pp.scoredRows)}</td>
                  <td class="py-2 px-2 text-right tabular-nums">${fmtInt(pp.totalRows)}</td>
                  <td class="py-2 px-2 text-right tabular-nums ${scoreToneClass(pp.avgPre)}">${fmtScore(pp.avgPre)}</td>
                  <td class="py-2 px-2 text-right tabular-nums ${scoreToneClass(pp.avgPost)}">${fmtScore(pp.avgPost)}</td>
                  <td class="py-2 px-2 text-right tabular-nums">${pp.minPost != null && pp.maxPost != null ? `${pp.minPost.toFixed(0)}–${pp.maxPost.toFixed(0)}` : '—'}</td>
                  <td class="py-2 px-2.5 text-right tabular-nums">${pp.postCount > 0 ? `${fmtInt(pp.pass80Count)}/${fmtInt(pp.postCount)}` : '—'}</td>
                </tr>`)
          : '';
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
      const isSinglePerson = Boolean(tr.personFilter && tr.personFilter !== 'all');
      const activeScopeNote = [
        tr.activePersonName ? `Trainer: ${tr.activePersonName}` : '',
        tr.activeHeTypeLabel ? `Jenis heRecord: ${tr.activeHeTypeLabel}` : ''
      ].filter(Boolean).join(' · ');
      setTxt(
        'rpt-tr-subtitle',
        activeScopeNote
          ? `Filter aktif: ${activeScopeNote} · Periode ${model.bounds.label}.`
          : `Gabungan Realisasi Training, Instruktur HE (heRecord: jenis training) & Log Aktivitas Trainer · Periode ${model.bounds.label}.`
      );
      setTxt(
        'rpt-tr-badge',
        `${fmtInt(vt.activeCount)} Trainer · ${fmtHrs(vt.jamMengajar)} Jam Ajar${tr.activeHeTypeLabel ? ` · ${tr.activeHeTypeLabel}` : ''}`
      );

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

      // Strip interaktif Jenis Training dari sheet heRecord (Refresh M, Assessment, Familiarisasi, dll.)
      const heTypeStrip = document.getElementById('rpt-tr-he-type-strip');
      if (heTypeStrip) {
        const htList = tr.heTypeOptions || [];
        if (htList.length > 0) {
          heTypeStrip.classList.remove('hidden');
          const curF = tr.heTypeFilter || 'all';
          const pillsHtml = [
            `<span class="text-[11px] font-semibold text-[#57534E] mr-1">Jenis Training (heRecord):</span>`,
            `<button type="button" onclick="setReportTrainerHeTypeFilter('all')" class="rpt-he-pill${curF === 'all' ? ' is-active' : ''}"><span>Semua Sumber</span></button>`,
            `<button type="button" onclick="setReportTrainerHeTypeFilter('he_only')" class="rpt-he-pill${curF === 'he_only' ? ' is-active' : ''}"><span>Semua heRecord</span><b>${fmtInt(tr.heTypeTotalRows)}</b></button>`,
            ...htList.map(h => {
              const active = curF === h.value;
              const tone = heTypeBadgeTone(h.label);
              const styleAttr = active ? '' : ` style="border-color:${tone.bd};background:${tone.bg};color:${tone.fg}"`;
              return `<button type="button" onclick="setReportTrainerHeTypeFilter('${esc(h.value)}')" class="rpt-he-pill${active ? ' is-active' : ''}"${styleAttr} title="${esc(h.label)}: ${fmtInt(h.done)} Done / ${fmtInt(h.total)} total (${h.pct.toFixed(1)}%) · ${fmtHrs(h.hours)} jam ajar · ${fmtInt(h.trainerCount)} trainer"><span>${esc(h.label)}</span><b>${fmtInt(h.done)}/${fmtInt(h.total)}</b></button>`;
            })
          ].join('');
          heTypeStrip.innerHTML = pillsHtml;
        } else {
          heTypeStrip.classList.add('hidden');
          heTypeStrip.innerHTML = '';
        }
      }

      // Chart Jam Mengajar: Batang individual HANYA Trainer L&D (Lnd_Trainer_List) + 1 agregat "Lainnya" (Non-L&D) warna slate
      const lndTot = tr.lndHoursTotals;
      const otherAgg = tr.otherAggregate;
      const otherRateAgg = tr.otherRatingAggregate;
      const rSrc = tr.rosterMeta ? tr.rosterMeta.sourceLabel : 'Lnd_Trainer_List';
      const catTag = [
        tr.activeCategoryLabel ? `Kategori: ${tr.activeCategoryLabel}` : '',
        tr.activePersonName ? `Trainer: ${tr.activePersonName}` : '',
        tr.activeHeTypeLabel ? `heRecord: ${tr.activeHeTypeLabel}` : ''
      ].filter(Boolean).join(' · ');
      const catTagStr = catTag ? ` · ${catTag}` : '';
      const syncOtherBtn = (id, count) => {
        const btn = document.getElementById(id);
        if (!btn) return;
        const show = Number(count || 0) > 0;
        btn.classList.toggle('hidden', !show);
        if (show) btn.textContent = `Detail Lainnya (${fmtInt(count)})`;
      };
      syncOtherBtn('rpt-tr-hours-other-btn', otherAgg ? otherAgg.count : 0);
      syncOtherBtn('rpt-tr-part-other-btn', otherAgg ? otherAgg.count : 0);
      syncOtherBtn('rpt-tr-rating-other-btn', otherRateAgg ? otherRateAgg.trainerCount : 0);

      setTxt(
        'rpt-tr-hours-sub',
        `Individual: ${isSinglePerson ? tr.activePersonName : 'Trainer L&D'} (${rSrc}${catTagStr} · ${fmtHrs(lndTot.jamMengajar)}j)`
          + (otherAgg ? ` + Lainnya (${fmtInt(otherAgg.count)} non-L&D · ${fmtHrs(otherAgg.jamMengajar)}j)` : '')
      );
      const hoursChart = document.getElementById('rpt-tr-hours-chart');
      if (hoursChart) hoursChart.innerHTML = svgTrainerHoursBars(tr.lndHoursList, otherAgg, { allowNonRoster: isSinglePerson });

      setTxt(
        'rpt-tr-part-sub',
        `Individual: ${isSinglePerson ? tr.activePersonName : 'Top 10 Trainer L&D'} (${rSrc}${catTagStr})`
          + (otherAgg ? ` + 1 agregat Lainnya (${fmtInt(otherAgg.count)} trainer · ${fmtInt(otherAgg.total)} peserta)` : '')
      );
      const partChart = document.getElementById('rpt-tr-part-chart');
      if (partChart) {
        const byPartLnd = (tr.listedTrainers || []).slice().sort((a, b) => b.total - a.total || b.done - a.done).slice(0, 10)
          .map(t => ({ label: t.name, total: t.total, done: t.done, undone: t.undone }));
        const partRows = otherAgg
          ? byPartLnd.concat([{ label: otherAgg.shortName, total: otherAgg.total, done: otherAgg.done, undone: otherAgg.undone, isOtherAggregate: true }])
          : byPartLnd;
        partChart.innerHTML = svgHorizontalStackedBars(
          partRows,
          { scale: 'count', limit: partRows.length || 11, ariaLabel: 'Top 10 Trainer L&D dan Agregat Lainnya — Peserta Done vs Undone', emptyText: 'Belum ada peserta tercatat pada periode ini.' }
        );
      }

      // Chart Rating Evaluasi: Individual Trainer L&D + 1 batang ringkasan "Lainnya" (Weighted Average non-L&D)
      setTxt(
        'rpt-tr-rating-sub',
        (tr.ratingList.length > 0 || otherRateAgg) && tr.ratingOverallAvg != null
          ? `Individual: ${fmtInt(tr.ratingList.length)} ${isSinglePerson ? 'Trainer terpilih' : 'Trainer L&D'} (${rSrc}${catTagStr})${otherRateAgg ? ` + Lainnya (${fmtInt(otherRateAgg.trainerCount)} non-L&D · ★ ${otherRateAgg.avgRating.toFixed(2)})` : ''} · Weighted Avg Total: ★ ${tr.ratingOverallAvg.toFixed(2)} (${fmtInt(tr.ratingRespTotal)} resp)`
          : `Trainer L&D (${rSrc}${catTagStr}) + agregat Lainnya · Weighted average dari trainingEvaluation (sesi "Belum ada eval" dikecualikan)`
      );
      const ratingChart = document.getElementById('rpt-tr-rating-chart');
      if (ratingChart) ratingChart.innerHTML = svgTrainerRatingBars(tr.ratingList, tr.ratingOverallAvg, otherRateAgg, { allowNonRoster: isSinglePerson });

      // Grafik per Trainer: satu kartu per trainer (donut Done/Undone, bar peserta per pelatihan, rating)
      const perTrHost = document.getElementById('rpt-tr-pertrainer');
      if (perTrHost) {
        const ptList = (tr.listedTrainers || []).slice().sort((a, b) => b.total - a.total || b.jamMengajar - a.jamMengajar);
        const cardFor = (t, isOther) => {
          const items = isOther
            ? (t.topTrainings || []).map(x => ({ label: x.label, total: x.total, avgScore: x.evalCount > 0 ? x.evalSum / x.evalCount : null, evalCount: x.evalCount }))
            : (t.trainings || []).filter(x => !x.evalOnly);
          const top = items.slice(0, 6);
          const maxV = Math.max(1, ...top.map(x => Number(x.total || 0)));
          const bars = top.length ? top.map(x => {
            const w = Math.max(3, (Number(x.total || 0) / maxV) * 100);
            const score = x.avgScore != null ? evalScoreChip(x.avgScore, x.evalCount, true) : '';
            return `<div class="flex flex-col gap-0.5">
              <div class="flex items-center justify-between gap-2 text-[10.5px]"><span class="truncate font-medium text-[#1F2937]" title="${esc(x.label)}">${esc(x.label)}</span><span class="tabular-nums text-[#4B5563] shrink-0">${fmtInt(x.total)}${score ? ' ' + score : ''}</span></div>
              <div class="h-1.5 rounded bg-[#EFECE6] overflow-hidden"><div class="h-full rounded" style="width:${w.toFixed(1)}%;background:${isOther ? '#64748B' : CLR.gold}"></div></div>
            </div>`;
          }).join('') : '<div class="text-[10.5px] text-[#9CA3AF]">Belum ada rincian pelatihan.</div>';
          return `<div class="rounded border ${isOther ? 'border-[#CBD5E1] bg-[#F8FAFC]' : 'border-[#ECE8E0] bg-white'} p-3 flex flex-col gap-2.5">
            <div class="flex items-center gap-2.5">
              <div class="min-w-0 flex-1">
                <div class="text-xs font-bold text-[#111827] truncate" title="${esc(t.name)}">${esc(isOther ? t.shortName || t.name : t.name)}</div>
                <div class="text-[10.5px] text-[#6B7280] truncate">${esc(t.group || '')}</div>
              </div>
              ${t.avgRating != null ? evalScoreChip(t.avgRating, t.evalCount, true) : ''}
            </div>
            <div class="grid grid-cols-3 gap-1.5 text-center">
              <div class="rounded bg-[#F7F5F0] py-1"><div class="text-[9.5px] text-[#6B7280]">Sesi</div><div class="text-[12px] font-bold tabular-nums">${fmtInt(t.sesi)}</div></div>
              <div class="rounded bg-[#F7F5F0] py-1"><div class="text-[9.5px] text-[#6B7280]">Jam Ajar</div><div class="text-[12px] font-bold tabular-nums text-[#8A5F0F]">${fmtHrs(t.jamMengajar)}</div></div>
              <div class="rounded bg-[#F7F5F0] py-1"><div class="text-[9.5px] text-[#6B7280]">Peserta</div><div class="text-[12px] font-bold tabular-nums">${fmtInt(t.total)}</div></div>
            </div>
            <div class="flex flex-col gap-1.5">${bars}</div>
          </div>`;
        };
        const cards = ptList.map(t => cardFor(t, false));
        if (otherAgg) cards.push(cardFor(otherAgg, true));
        perTrHost.innerHTML = cards.join('') || '<p class="py-4 text-center text-xs text-[#6B7280] col-span-full">Tidak ada aktivitas trainer pada periode &amp; filter terpilih.</p>';
        setTxt('rpt-tr-pertrainer-sub', `${fmtInt(ptList.length)} trainer L&D${otherAgg ? ' + 1 agregat Lainnya (' + fmtInt(otherAgg.count) + ' trainer)' : ''} · mengikuti filter & periode aktif`);
      }

      const listedCount = (tr.listedTrainers || []).length;
      const otherCount = otherAgg ? otherAgg.count : 0;
      setTxt(
        'rpt-tr-table-count',
        otherCount > 0
          ? `${fmtInt(listedCount)} Trainer L&D + ${fmtInt(otherCount)} Lainnya (Total ${fmtInt(vt.activeCount)})`
          : `${fmtInt(listedCount)} Trainer L&D`
      );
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

        const renderTrainerHeBadges = t => {
          if (!t.heTypes || !t.heTypes.length) return '';
          return '<div class="mt-1 flex flex-wrap gap-1">' + t.heTypes.slice(0, 4).map(h => {
            const tone = heTypeBadgeTone(h.label);
            return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9.5px] font-semibold tabular-nums" style="background:${tone.bg};color:${tone.fg};border-color:${tone.bd}" title="heRecord Jenis Training: ${esc(h.label)} (${fmtInt(h.done)} Done / ${fmtInt(h.total)} total · ${fmtHrs(h.hours)} jam)">${esc(h.label)} <span>(${fmtInt(h.done)}/${fmtInt(h.total)})</span></span>`;
          }).join('') + (t.heTypes.length > 4 ? `<span class="text-[9.5px] text-[#8A5F0F] font-semibold">+${fmtInt(t.heTypes.length - 4)}</span>` : '') + '</div>';
        };

        const listedRowsHtml = (tr.listedTrainers || []).map((t, i) => `<tr class="align-top">
          <td class="py-2 px-2 text-center tabular-nums font-bold text-[#4B5563]">${i + 1}</td>
          <td class="py-2 px-2.5">
            <div class="font-bold text-[#111827]">${esc(t.name)}</div>
            <div class="text-[10.5px] font-medium text-[#4B5563] mt-0.5">${esc(t.group)}</div>
            <div class="text-[10px] text-[#6B7280]">${t.id ? esc(t.id) + ' · ' : ''}${esc(t.sourcesLabel)}</div>
            ${renderTrainerHeBadges(t)}
            ${t.heScoreCount > 0 ? `<div class="mt-0.5 inline-block px-1.5 py-0.5 rounded bg-[#EBF7EE] text-[#15803D] font-mono text-[10px] font-semibold">HE Pre ${fmtScore(t.heAvgPre)} → Post ${fmtScore(t.heAvgPost)}</div>` : ''}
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
        </tr>`).join('');

        const otherSummaryRowHtml = otherAgg ? `<tr class="align-top bg-[#F8FAFC] border-t-2 border-[#CBD5E1]" id="rpt-tr-other-summary-row">
          <td class="py-2.5 px-2 text-center font-bold text-[#64748B]">+</td>
          <td class="py-2.5 px-2.5">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="font-bold text-[#334155]">Trainer Lainnya (Non-L&amp;D)</span>
              <span class="px-1.5 py-0.5 rounded bg-[#E2E8F0] text-[#334155] text-[10px] font-semibold tabular-nums">${fmtInt(otherAgg.count)} trainer lainnya</span>
            </div>
            <div class="text-[10.5px] text-[#64748B] mt-0.5">Di luar Lnd_Trainer_List · ${esc(otherAgg.sourcesLabel)}</div>
            <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
              <button type="button" id="rpt-tr-other-detail-btn" onclick="openReportOtherTrainersModal('all')" class="report-no-print inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#94A3B8] bg-white hover:bg-[#F1F5F9] text-[11px] font-semibold text-[#334155] cursor-pointer transition-colors">Lihat Detail (${fmtInt(otherAgg.count)})</button>
              ${otherAgg.heScoreCount > 0 ? `<span class="inline-block px-1.5 py-0.5 rounded bg-[#EBF7EE] text-[#15803D] font-mono text-[10px] font-semibold">HE Pre ${fmtScore(otherAgg.heAvgPre)} → Post ${fmtScore(otherAgg.heAvgPost)}</span>` : ''}
            </div>
          </td>
          <td class="py-2.5 px-2.5">
            <div class="text-[11px] font-semibold text-[#334155]">Agregat ${fmtInt(otherAgg.count)} trainer non-L&amp;D (${fmtInt(otherAgg.uniqueTrainingCount)} topik)</div>
            ${otherAgg.topTrainings && otherAgg.topTrainings.length ? `<div class="text-[10.5px] text-[#64748B] mt-0.5 leading-snug">${otherAgg.topTrainings.map(it => `${esc(it.label)} (${fmtInt(it.total)})`).join(' · ')}${otherAgg.uniqueTrainingCount > 3 ? ` · +${fmtInt(otherAgg.uniqueTrainingCount - 3)} topik lainnya` : ''}</div>` : ''}
          </td>
          <td class="py-2.5 px-2 text-right tabular-nums font-semibold text-[#334155]">${fmtInt(otherAgg.sesi)}</td>
          <td class="py-2.5 px-2 text-right tabular-nums font-semibold text-[#475569]">${fmtHrs(otherAgg.jamMengajar)} j</td>
          <td class="py-2.5 px-2 text-right tabular-nums text-[#475569]">${fmtHrs(otherAgg.jamPeserta)} j</td>
          <td class="py-2.5 px-2 text-right tabular-nums font-semibold text-[#334155]">${fmtInt(otherAgg.total)}</td>
          <td class="py-2.5 px-2 text-right tabular-nums font-semibold text-[#15803D]">${fmtInt(otherAgg.done)}</td>
          <td class="py-2.5 px-2 text-right tabular-nums font-semibold text-[#C83232]">${fmtInt(otherAgg.undone)}</td>
          <td class="py-2.5 px-2 text-right">${pctPill(otherAgg.pctDone, otherAgg.total > 0)}</td>
          <td class="py-2.5 px-2.5 text-right">${evalScoreChip(otherAgg.avgRating, otherAgg.evalCount, false)}</td>
        </tr>` : '';

        trBody.innerHTML = (listedRowsHtml || otherSummaryRowHtml)
          ? (listedRowsHtml + otherSummaryRowHtml)
          : '<tr><td colspan="11" class="py-6 text-center text-[#4B5563]">Tidak ada aktivitas trainer pada periode &amp; filter terpilih.</td></tr>';
      }
      if (trFoot) {
        const totBreakdown = otherCount > 0
          ? `${fmtInt(vt.activeCount)} Trainer: ${fmtInt(listedCount)} L&D + ${fmtInt(otherCount)} Lainnya`
          : `${fmtInt(vt.activeCount)} Trainer`;
        trFoot.innerHTML = (listedCount > 0 || otherCount > 0) ? `<tr>
          <td class="py-2 px-2.5" colspan="3">Total Aktivitas Trainer (${totBreakdown})</td>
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

    // -----------------------------------------------------------------------
    // BAGIAN 4: MEKANIKAL (sheet mechanicalResult)
    // -----------------------------------------------------------------------
    const secMek = document.getElementById('rpt-sec-mekanikal');
    if (secMek) secMek.classList.toggle('hidden', !model.sections.mekanikal);
    const mekChk = document.getElementById('rpt-inc-mekanikal');
    if (mekChk) mekChk.checked = Boolean(model.sections.mekanikal);
    if (model.sections.mekanikal && model.mekanikal && typeof window.__mekanikalRenderReport === 'function') {
      try { window.__mekanikalRenderReport(model.mekanikal); }
      catch (mekErr) { console.error('Bagian Mekanikal laporan gagal dirender:', mekErr); }
    }

    const secMitra = document.getElementById('rpt-sec-mitra');
    if (secMitra) secMitra.classList.toggle('hidden', !(model.sections.mitra && model.mitra));
    const mitraChk = document.getElementById('rpt-inc-mitra');
    if (mitraChk) mitraChk.checked = Boolean(model.sections.mitra);
    if (model.sections.mitra && model.mitra && typeof window.__mitraRenderReport === 'function') {
      try { window.__mitraRenderReport(model.mitra); }
      catch (mitErr) { console.error('Bagian Mitra laporan gagal dirender:', mitErr); }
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

    // Sheet 2B: Timeline Lengkap Per Minggu (Kelompok Minggu · Bulan · Tahun)
    if (model.weeklyTimeline && model.weeklyTimeline.weeks && model.weeklyTimeline.weeks.length && window.LndWeeklyTimeline) {
      const wtData = window.LndWeeklyTimeline.toExcelData(model.weeklyTimeline, { hoursLabel: 'Jam Peserta' });
      const sWeekly = [
        rowXml([{ v: 'Timeline Lengkap Per Minggu — Kelompok Minggu, Bulan & Tahun (' + model.weeklyTimeline.rangeLabel + ')', s: 'title' }]),
        rowXml([{ v: window.LndWeeklyTimeline.summaryText(model.weeklyTimeline), s: 'sub' }]),
        rowXml([]),
        rowXml(wtData.headers, 'hdr'),
        ...wtData.rows.map(r => rowXml(r)),
        rowXml(wtData.totalRow, 'tot'),
        rowXml([]),
        rowXml([{ v: 'Rekap Matriks Mingguan (W1–W5) per Bulan & Tahun', s: 'title' }]),
        rowXml(wtData.monthHeaders, 'hdr'),
        ...wtData.monthRows.map(r => rowXml(r))
      ];
      sheets.push(wsXml('Timeline Mingguan', [60, 100, 115, 130, 75, 70, 70, 70, 85, 70, 70, 85], sWeekly));
    }

    // Sheet 2B: Timeline Harian (Jumlah Peserta & Sesi per Hari)
    if (model.dailyTimeline && window.LndDailyTimeline && typeof window.LndDailyTimeline.toExcelRows === 'function') {
      const dtRows = window.LndDailyTimeline.toExcelRows(model.dailyTimeline);
      if (dtRows.length > 1) {
        const sDaily = [
          rowXml([{ v: 'Timeline Harian — Jumlah Peserta & Sesi per Hari', s: 'title' }]),
          rowXml([{ v: `Periode: ${model.bounds.label} · ${fmtInt(model.dailyTimeline.totalActiveDays)} hari aktif · ${fmtInt(model.dailyTimeline.totalSessions)} sesi · ${fmtInt(model.dailyTimeline.totalParticipants)} peserta`, s: 'sub' }]),
          rowXml([]),
          rowXml(dtRows[0], 'hdr'),
          ...dtRows.slice(1).map(r => rowXml(r))
        ];
        sheets.push(wsXml('Timeline Harian', [90, 50, 120, 75, 85, 75, 360], sDaily));
      }
    }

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
        ...(c.programScopes || []).map(s => rowXml([s.title, s.groupTag, s.detail, s.total, s.done, s.undone, round1(s.pct), round1(s.hours)])),
        ...(() => {
          const smScope = (c.programScopes || []).find(s => s.key === 'safety_mandatory');
          const mods = smScope && Array.isArray(smScope.jcsModules) ? smScope.jcsModules : [];
          if (!mods.length) return [];
          const totT = mods.reduce((a, m) => a + (m.target || 0), 0);
          const totD = mods.reduce((a, m) => a + (m.done || 0), 0);
          const totU = mods.reduce((a, m) => a + (m.undone || 0), 0);
          return [
            rowXml([]),
            rowXml([{ v: 'Rincian 18 Modul Safety Mandatory — Matriks JCS Internal (' + c.asOfLabel + ')', s: 'title' }]),
            rowXml(['Kode', 'Modul Safety Mandatory', 'Sesi Periode', 'Jam Periode', 'Target Wajib (JCS)', 'Done (Int)', 'Undone (Belum Ambil)', '% Done'], 'hdr'),
            ...mods.map(m => rowXml([m.code, m.title, m.sessions || 0, round1(m.hours || 0), m.mapped ? m.target : '-', m.mapped ? m.done : '-', m.mapped ? m.undone : '-', m.mapped ? round1(m.pct) : '-'])),
            rowXml(['TOTAL', '18 Modul Safety Mandatory (JCS Internal)', mods.reduce((a, m) => a + (m.sessions || 0), 0), round1(mods.reduce((a, m) => a + (m.hours || 0), 0)), totT, totD, totU, round1(calcPct(totD, totT))], 'tot')
          ];
        })()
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
        rowXml(['TOTAL HE', '', `${(o.heDetailRows || []).length} Unit`, heTot.total, heTot.done, heTot.undone, round1(calcPct(heTot.done, heTot.total)), round1(heTot.hours), heTot.scoreCount > 0 ? round1(heTot.scoreSum / heTot.scoreCount) : '-'], 'tot'),
        ...((o.unitListCombo && o.unitListCombo.hasData) ? [
          rowXml([]),
          rowXml([{ v: 'Matriks Kombinasi Populasi Unit Fisik (unit_List) x Kesiapan Operator & Training HE', s: 'title' }]),
          rowXml(['Rumpun Armada HE', 'Unit Fisik', 'Manufaktur Utama', 'Refresh Done', 'Refresh Undone', '% Done', 'Training HE', 'KIMPER Pass/Total', 'Rasio Op/Unit'], 'hdr'),
          ...o.unitListCombo.familyRows.map(f => rowXml([
            f.label, f.unitCount, f.topMfgText, f.refreshDone, f.refreshUndone, round1(f.refreshPct), f.trainTotal,
            f.assessTotal > 0 ? `${f.assessPass}/${f.assessTotal}` : '-',
            f.ratioDonePerUnit != null ? Math.round(f.ratioDonePerUnit * 100) / 100 : (f.isOps ? '-' : 'Non-Op')
          ])),
          rowXml([
            `TOTAL ARMADA (${o.unitListCombo.opsUnitTotal} HE Ops + ${o.unitListCombo.auxUnitTotal} Pendukung)`,
            o.unitListCombo.totalUnits, `${o.unitListCombo.manufacturerCount} Manufaktur`,
            o.unitListCombo.opsRefreshDone, o.unitListCombo.opsRefreshUndone, round1(o.unitListCombo.opsRefreshPct),
            o.unitListCombo.opsTrainTotal,
            o.unitListCombo.opsAssessTotal > 0 ? `${o.unitListCombo.opsAssessPass}/${o.unitListCombo.opsAssessTotal}` : '-',
            o.unitListCombo.overallRatioDone != null ? Math.round(o.unitListCombo.overallRatioDone * 100) / 100 : '-'
          ], 'tot'),
          rowXml([]),
          rowXml([{ v: 'Rekap 28 Kategori Unit Fisik & Manufaktur (unit_List)', s: 'title' }]),
          rowXml(['Kategori Unit (unit_List)', 'Jumlah Unit', '% Populasi', 'Manufaktur', 'Jumlah Unit Mfg', '% Mfg'], 'hdr'),
          ...Array.from({ length: Math.max(o.unitListCombo.categoryCounts.length, o.unitListCombo.manufacturerCounts.length) }, (_, idx) => {
            const cat = o.unitListCombo.categoryCounts[idx];
            const mfg = o.unitListCombo.manufacturerCounts[idx];
            return rowXml([
              cat ? cat.label : '', cat ? cat.count : '', cat ? round1(calcPct(cat.count, o.unitListCombo.totalUnits)) : '',
              mfg ? mfg.label : '', mfg ? mfg.count : '', mfg ? round1(calcPct(mfg.count, o.unitListCombo.totalUnits)) : ''
            ]);
          })
        ] : [])
      ];
      sheets.push(wsXml('Operator & Armada', [200, 95, 250, 75, 75, 75, 75, 80, 80], sOp));

      // Sheet tambahan khusus Nilai Pre-Test & Post-Test HE (semua dimensi)
      if (o.prePostAnalytics && o.prePostAnalytics.hasData) {
        const pp = o.prePostAnalytics;
        const dimBlock = (title, colLbl, arr) => [
          rowXml([]),
          rowXml([{ v: title, s: 'title' }]),
          rowXml([colLbl, 'Data Nilai', 'Total Baris', 'Avg Pre-Test', 'Avg Post-Test', 'Min Post', 'Max Post', 'Skor >= 80'], 'hdr'),
          ...arr.map(r => rowXml([
            r.label, r.scoredRows, r.totalRows,
            r.avgPre != null ? round1(r.avgPre) : '-',
            r.avgPost != null ? round1(r.avgPost) : '-',
            r.minPost != null ? round1(r.minPost) : '-',
            r.maxPost != null ? round1(r.maxPost) : '-',
            r.postCount > 0 ? `${r.pass80Count}/${r.postCount}` : '-'
          ]))
        ];
        const sPP = [
          rowXml([{ v: 'Analisis Nilai Pre-Test & Post-Test HE (' + model.bounds.label + ')', s: 'title' }]),
          rowXml(['Metrik Ringkasan', 'Nilai', 'Keterangan'], 'hdr'),
          rowXml(['Avg Pre-Test', pp.avgPre != null ? round1(pp.avgPre) : '-', `${pp.preCount} data`]),
          rowXml(['Avg Post-Test', pp.avgPost != null ? round1(pp.avgPost) : '-', `${pp.pass80Count}/${pp.postCount} skor >= 80`]),
          rowXml(['Total Rekaman Bernilai', pp.scoredRows, `${pp.uniqueScoredPeople} peserta unik`]),
          ...dimBlock('Rata-rata Pre-Test & Post-Test per Unit Alat Berat', 'Unit Alat Berat', pp.byUnit || []),
          ...dimBlock('Rata-rata Pre-Test & Post-Test per Departemen', 'Departemen', pp.byDepartment || []),
          ...dimBlock('Rata-rata Pre-Test & Post-Test per ' + (pp.crewDimLabel || 'Crew / Posisi'), pp.crewDimLabel || 'Crew / Posisi', pp.byCrew || []),
          ...dimBlock('Rata-rata Pre-Test & Post-Test per Company / Mitra', 'Company', pp.byCompany || []),
          ...dimBlock('Rata-rata Pre-Test & Post-Test per Pelatih / Assessor', 'Pelatih / Assessor', pp.byTrainer || []),
          rowXml([]),
          rowXml([{ v: 'Rincian Nilai Pre-Test & Post-Test per Operator / Peserta', s: 'title' }]),
          rowXml(['Nama Operator / Peserta', 'ID', 'Crew / Posisi', 'Departemen', 'Company', 'Unit', 'Pelatih', 'Jumlah Uji', 'Avg Pre-Test', 'Avg Post-Test'], 'hdr'),
          ...(pp.byOperator || []).map(r => rowXml([
            r.label, r.empId || '-', r.position || '-', r.department || '-', r.company || '-',
            r.unitsText || '-', r.trainersText || '-', r.scoredRows,
            r.avgPre != null ? round1(r.avgPre) : '-',
            r.avgPost != null ? round1(r.avgPost) : '-'
          ]))
        ];
        sheets.push(wsXml('Nilai Pre-Post HE', [190, 95, 130, 120, 130, 150, 130, 75, 80, 80], sPP));
      }
    }

    // Sheet 5: Aktivitas Trainer (Individual: Lnd_Trainer_List + 1 baris ringkasan "Trainer Lainnya (Non-L&D)")
    if (model.sections.trainer) {
      const vt = tr.viewTotals;
      const lt = tr.lndHoursTotals;
      const oa = tr.otherAggregate;
      const ora = tr.otherRatingAggregate;
      const listed = tr.listedTrainers || [];
      const otherDetails = tr.otherDetailList || [];
      const sTr = [
        rowXml([{ v: 'Rekap Aktivitas Trainer — Individual Lnd_Trainer_List + Ringkasan Lainnya (' + model.bounds.label + ')', s: 'title' }]),
        rowXml(['No', 'Nama Trainer', 'ID', 'Kelompok', 'Sumber', 'Nama Pelatihan & Avg Score', 'Sesi', 'Jam Mengajar', 'Jam Peserta', 'Total Peserta', 'Done', 'Undone', '% Done', '% Undone', 'Avg Score', 'Responden', 'HE Avg Pre', 'HE Avg Post'], 'hdr'),
        ...listed.map((t, i) => rowXml([
          i + 1, t.name, t.id || '-', t.group, t.sourcesLabel, t.trainingsText || '-', t.sesi,
          round1(t.jamMengajar), round1(t.jamPeserta), t.total, t.done, t.undone,
          round1(t.pctDone), round1(t.pctUndone), t.avgRating != null ? Math.round(t.avgRating * 100) / 100 : '-', t.evalCount || 0,
          t.heAvgPre != null ? round1(t.heAvgPre) : '-', t.heAvgPost != null ? round1(t.heAvgPost) : '-'
        ])),
        ...(oa ? [rowXml([
          '+', oa.name, `${oa.count} trainer`, oa.group, oa.sourcesLabel, oa.trainingsText || '-', oa.sesi,
          round1(oa.jamMengajar), round1(oa.jamPeserta), oa.total, oa.done, oa.undone,
          round1(oa.pctDone), round1(oa.pctUndone), oa.avgRating != null ? Math.round(oa.avgRating * 100) / 100 : '-', oa.evalCount || 0,
          oa.heAvgPre != null ? round1(oa.heAvgPre) : '-', oa.heAvgPost != null ? round1(oa.heAvgPost) : '-'
        ])] : []),
        rowXml([
          '', 'TOTAL', '', '', `${vt.activeCount} Trainer (${listed.length} L&D${oa ? ' + ' + oa.count + ' Lainnya' : ''})`, '', vt.sesi,
          round1(vt.jamMengajar), round1(vt.jamPeserta), vt.total, vt.done, vt.undone,
          round1(vt.pctDone), round1(vt.pctUndone), vt.avgRating != null ? Math.round(vt.avgRating * 100) / 100 : '-', vt.evalCount || 0,
          '', ''
        ], 'tot'),
        rowXml([]),
        rowXml([{ v: 'Jam Mengajar Trainer L&D (' + (tr.rosterMeta ? tr.rosterMeta.sourceLabel : 'Lnd_Trainer_List') + ') + Agregat Lainnya (' + model.bounds.label + ')', s: 'title' }]),
        rowXml(['No', 'Nama Trainer', 'ID', 'Kelompok', 'Sesi', 'Jam Mengajar', 'Jam Peserta', 'Total Peserta', 'Done', 'Undone', '% Done'], 'hdr'),
        ...(tr.lndHoursList || []).map((t, i) => rowXml([
          i + 1, t.name, t.id || '-', t.group, t.sesi, round1(t.jamMengajar), round1(t.jamPeserta), t.total, t.done, t.undone, round1(t.pctDone)
        ])),
        ...(oa ? [rowXml([
          '+', oa.name, `${oa.count} trainer`, oa.group, oa.sesi, round1(oa.jamMengajar), round1(oa.jamPeserta), oa.total, oa.done, oa.undone, round1(oa.pctDone)
        ])] : []),
        rowXml([
          '', 'TOTAL JAM MENGAJAR', '', `${vt.activeCount} Trainer (${lt.activeCount} L&D${oa ? ' + ' + oa.count + ' Lainnya' : ''})`,
          vt.sesi, round1(vt.jamMengajar), round1(vt.jamPeserta), vt.total, vt.done, vt.undone, round1(vt.pctDone)
        ], 'tot'),
        rowXml([]),
        rowXml([{ v: 'Rata-rata Rating Evaluasi Trainer (' + (tr.rosterMeta ? tr.rosterMeta.sourceLabel : 'Lnd_Trainer_List') + ' + Lainnya) — Weighted Average (Tanpa "Belum ada eval")', s: 'title' }]),
        rowXml(['Peringkat', 'Nama Trainer', 'Kelompok', 'Weighted Avg Rating', 'Total Responden', 'Sesi Terevaluasi', 'Kategori Rating'], 'hdr'),
        ...(tr.ratingList || []).map((t, i) => rowXml([
          i + 1, t.name, t.group, Math.round(t.avgRating * 100) / 100, t.evalCount, t.evalSessions, ratingTierLabel(t.avgRating)
        ])),
        ...(ora ? [rowXml([
          '+', `${ora.name} (${ora.trainerCount} trainer)`, ora.group,
          Math.round(ora.avgRating * 100) / 100, ora.evalCount, ora.evalSessions, ratingTierLabel(ora.avgRating)
        ])] : []),
        rowXml([
          '', 'RATA-RATA KESELURUHAN (WEIGHTED)', `${(tr.ratingList || []).length} L&D${ora ? ' + ' + ora.trainerCount + ' Lainnya' : ''}`,
          tr.ratingOverallAvg != null ? Math.round(tr.ratingOverallAvg * 100) / 100 : '-',
          tr.ratingRespTotal || 0, '', tr.ratingOverallAvg != null ? ratingTierLabel(tr.ratingOverallAvg) : '-'
        ], 'tot')
      ];
      sheets.push(wsXml('Aktivitas Trainer', [55, 175, 95, 185, 115, 290, 50, 80, 80, 80, 60, 60, 65, 65, 70, 70, 75, 75], sTr));

      // Sheet 6 (Terpisah): Detail Trainer Lainnya (rincian lengkap seluruh trainer Non-L&D)
      if (otherDetails.length > 0) {
        let odSesi = 0, odJamAjar = 0, odJamPes = 0, odTot = 0, odDone = 0, odUndone = 0, odEvalSum = 0, odEvalCnt = 0;
        otherDetails.forEach(t => {
          odSesi += Number(t.sesi || 0);
          odJamAjar += Number(t.jamMengajar || 0);
          odJamPes += Number(t.jamPeserta || 0);
          odTot += Number(t.total || 0);
          odDone += Number(t.done || 0);
          odUndone += Number(t.undone || 0);
          if (t.avgRating != null && t.evalCount > 0) {
            odEvalSum += t.avgRating * t.evalCount;
            odEvalCnt += t.evalCount;
          }
        });
        const odPctDone = calcPct(odDone, odTot);
        const odPctUndone = calcPct(odUndone, odTot);
        const odAvgRate = odEvalCnt > 0 ? odEvalSum / odEvalCnt : null;
        const sOther = [
          rowXml([{ v: 'Detail Lengkap Trainer Lainnya (Non-L&D — Di Luar Lnd_Trainer_List) · ' + model.bounds.label, s: 'title' }]),
          rowXml(['No', 'Nama Trainer', 'ID', 'Kelompok', 'Sumber', 'Nama Pelatihan & Avg Score', 'Sesi', 'Jam Mengajar', 'Jam Peserta', 'Total Peserta', 'Done', 'Undone', '% Done', '% Undone', 'Avg Score', 'Responden', 'HE Avg Pre', 'HE Avg Post'], 'hdr'),
          ...otherDetails.map((t, i) => rowXml([
            i + 1, t.name, t.id || '-', t.group || 'Non-L&D / Lainnya', t.sourcesLabel || 'Non-L&D', t.trainingsText || '-',
            t.sesi, round1(t.jamMengajar), round1(t.jamPeserta), t.total, t.done, t.undone,
            round1(t.pctDone), round1(t.pctUndone),
            t.avgRating != null ? Math.round(t.avgRating * 100) / 100 : '-', t.evalCount || 0,
            t.heAvgPre != null ? round1(t.heAvgPre) : '-', t.heAvgPost != null ? round1(t.heAvgPost) : '-'
          ])),
          rowXml([
            '', 'TOTAL TRAINER LAINNYA', '', `${otherDetails.length} Trainer`, '', '', odSesi,
            round1(odJamAjar), round1(odJamPes), odTot, odDone, odUndone,
            round1(odPctDone), round1(odPctUndone),
            odAvgRate != null ? Math.round(odAvgRate * 100) / 100 : '-', odEvalCnt,
            '', ''
          ], 'tot')
        ];
        sheets.push(wsXml('Detail Trainer Lainnya', [55, 185, 85, 150, 115, 300, 50, 80, 80, 80, 60, 60, 65, 65, 70, 70, 75, 75], sOther));
      }
    }

    if (model.sections.mekanikal && model.mekanikal && typeof window.__mekanikalExcelSheets === 'function') {
      window.__mekanikalExcelSheets(model.mekanikal).forEach(sh => {
        sheets.push(wsXml(sh.name, sh.widths, sh.rows.map(r => rowXml(r))));
      });
    }

    if (model.sections.mitra && model.mitra && typeof window.__mitraExcelSheets === 'function') {
      window.__mitraExcelSheets(model.mitra).forEach(sh => {
        sheets.push(wsXml(sh.name, sh.widths, sh.rows.map(r => rowXml(r))));
      });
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

    if (model.weeklyTimeline && model.weeklyTimeline.weeks && model.weeklyTimeline.weeks.length && window.LndWeeklyTimeline) {
      const wtData = window.LndWeeklyTimeline.toExcelData(model.weeklyTimeline, { hoursLabel: 'Jam Peserta' });
      out.push(line(['=== TIMELINE LENGKAP PER MINGGU (KELOMPOK MINGGU - BULAN - TAHUN: ' + model.weeklyTimeline.rangeLabel + ') ===']));
      out.push(line(wtData.headers));
      wtData.rows.forEach(r => out.push(line(r)));
      out.push(line(wtData.totalRow));
      out.push('');
    }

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
      if (o.unitListCombo && o.unitListCombo.hasData) {
        const ul = o.unitListCombo;
        out.push(line(['=== MATRIKS KOMBINASI UNIT FISIK (unit_List) x OPERATOR & TRAINING HE ===']));
        out.push(line(['Rumpun Armada HE', 'Unit Fisik', 'Manufaktur Utama', 'Refresh Done', 'Refresh Undone', '% Done', 'Training HE', 'KIMPER Pass/Total', 'Rasio Op/Unit']));
        ul.familyRows.forEach(f => out.push(line([
          f.label, f.unitCount, f.topMfgText, f.refreshDone, f.refreshUndone, f.refreshTotal > 0 ? f.refreshPct.toFixed(1) + '%' : '-',
          f.trainTotal, f.assessTotal > 0 ? `${f.assessPass}/${f.assessTotal}` : '-',
          f.ratioDonePerUnit != null ? f.ratioDonePerUnit.toFixed(2) + 'x' : (f.isOps ? '-' : 'Non-Op')
        ])));
        out.push(line([
          'TOTAL ARMADA', ul.totalUnits, `${ul.manufacturerCount} Manufaktur`, ul.opsRefreshDone, ul.opsRefreshUndone,
          ul.opsRefreshTotal > 0 ? ul.opsRefreshPct.toFixed(1) + '%' : '-', ul.opsTrainTotal,
          ul.opsAssessTotal > 0 ? `${ul.opsAssessPass}/${ul.opsAssessTotal}` : '-',
          ul.overallRatioDone != null ? ul.overallRatioDone.toFixed(2) + 'x' : '-'
        ]));
        out.push('');
      }
      if (o.prePostAnalytics && o.prePostAnalytics.hasData) {
        const pp = o.prePostAnalytics;
        const pushDimCsv = (title, colLbl, arr) => {
          out.push(line(['=== ' + title + ' ===']));
          out.push(line([colLbl, 'Data Nilai', 'Total Baris', 'Avg Pre-Test', 'Avg Post-Test', 'Skor >= 80']));
          (arr || []).forEach(r => out.push(line([
            r.label, r.scoredRows, r.totalRows, fmtScore(r.avgPre), fmtScore(r.avgPost),
            r.postCount > 0 ? `${r.pass80Count}/${r.postCount}` : '-'
          ])));
          out.push('');
        };
        pushDimCsv('NILAI PRE-TEST & POST-TEST HE — PER UNIT', 'Unit Alat Berat', pp.byUnit);
        pushDimCsv('NILAI PRE-TEST & POST-TEST HE — PER DEPARTEMEN', 'Departemen', pp.byDepartment);
        pushDimCsv('NILAI PRE-TEST & POST-TEST HE — PER ' + (pp.crewDimLabel || 'CREW / POSISI').toUpperCase(), pp.crewDimLabel || 'Crew / Posisi', pp.byCrew);
        pushDimCsv('NILAI PRE-TEST & POST-TEST HE — PER COMPANY', 'Company', pp.byCompany);
        pushDimCsv('NILAI PRE-TEST & POST-TEST HE — PER PELATIH', 'Pelatih / Assessor', pp.byTrainer);
        out.push(line(['=== NILAI PRE-TEST & POST-TEST HE — PER OPERATOR / PESERTA ===']));
        out.push(line(['Nama Operator', 'ID', 'Crew / Posisi', 'Departemen', 'Company', 'Unit', 'Pelatih', 'Uji', 'Avg Pre-Test', 'Avg Post-Test']));
        (pp.byOperator || []).forEach(r => out.push(line([
          r.label, r.empId || '-', r.position || '-', r.department || '-', r.company || '-',
          r.unitsText || '-', r.trainersText || '-', r.scoredRows,
          fmtScore(r.avgPre), fmtScore(r.avgPost)
        ])));
        out.push('');
      }
    }

    if (model.sections.trainer) {
      const tr = model.trainer, vt = tr.viewTotals, oa = tr.otherAggregate, ora = tr.otherRatingAggregate;
      const listed = tr.listedTrainers || [];
      const otherDetails = tr.otherDetailList || [];
      out.push(line(['=== AKTIVITAS TRAINER (Lnd_Trainer_List + RINGKASAN LAINNYA) ===']));
      out.push(line(['No', 'Nama Trainer', 'Kelompok', 'Sumber', 'Nama Pelatihan & Avg Score', 'Sesi', 'Jam Mengajar', 'Jam Peserta', 'Total Peserta', 'Done', 'Undone', '% Done', 'Avg Score', 'Responden']));
      listed.forEach((t, i) => out.push(line([
        i + 1, t.name, t.group, t.sourcesLabel, t.trainingsText || '-', t.sesi, t.jamMengajar.toFixed(1), t.jamPeserta.toFixed(1),
        t.total, t.done, t.undone, t.pctDone.toFixed(1) + '%', t.avgRating != null ? t.avgRating.toFixed(2) : '-', t.evalCount || 0
      ])));
      if (oa) {
        out.push(line([
          '+', `${oa.name} (${oa.count} trainer)`, oa.group, oa.sourcesLabel, oa.trainingsText || '-', oa.sesi,
          oa.jamMengajar.toFixed(1), oa.jamPeserta.toFixed(1), oa.total, oa.done, oa.undone,
          oa.pctDone.toFixed(1) + '%', oa.avgRating != null ? oa.avgRating.toFixed(2) : '-', oa.evalCount || 0
        ]));
      }
      out.push(line([
        '', 'TOTAL', '', `${vt.activeCount} Trainer`, '', vt.sesi, vt.jamMengajar.toFixed(1), vt.jamPeserta.toFixed(1),
        vt.total, vt.done, vt.undone, vt.pctDone.toFixed(1) + '%', vt.avgRating != null ? vt.avgRating.toFixed(2) : '-', vt.evalCount || 0
      ]));
      out.push('');
      out.push(line(['=== JAM MENGAJAR TRAINER L&D (' + (tr.rosterMeta ? tr.rosterMeta.sourceLabel : 'Lnd_Trainer_List') + ') + AGREGAT LAINNYA ===']));
      out.push(line(['No', 'Nama Trainer', 'ID', 'Kelompok', 'Sesi', 'Jam Mengajar', 'Jam Peserta', 'Total Peserta', 'Done', 'Undone', '% Done']));
      (tr.lndHoursList || []).forEach((t, i) => out.push(line([
        i + 1, t.name, t.id || '-', t.group, t.sesi, t.jamMengajar.toFixed(1), t.jamPeserta.toFixed(1), t.total, t.done, t.undone, t.pctDone.toFixed(1) + '%'
      ])));
      if (oa) {
        out.push(line([
          '+', oa.name, `${oa.count} trainer`, oa.group, oa.sesi, oa.jamMengajar.toFixed(1), oa.jamPeserta.toFixed(1), oa.total, oa.done, oa.undone, oa.pctDone.toFixed(1) + '%'
        ]));
      }
      out.push('');
      out.push(line(['=== RATA-RATA RATING EVALUASI TRAINER (' + (tr.rosterMeta ? tr.rosterMeta.sourceLabel : 'Lnd_Trainer_List') + ' + LAINNYA · WEIGHTED AVERAGE) ===']));
      out.push(line(['Peringkat', 'Nama Trainer', 'Kelompok', 'Weighted Avg Rating', 'Total Responden', 'Sesi Terevaluasi', 'Kategori Rating']));
      (tr.ratingList || []).forEach((t, i) => out.push(line([
        i + 1, t.name, t.group, t.avgRating.toFixed(2), t.evalCount, t.evalSessions, ratingTierLabel(t.avgRating)
      ])));
      if (ora) {
        out.push(line([
          '+', `${ora.name} (${ora.trainerCount} trainer)`, ora.group, ora.avgRating.toFixed(2), ora.evalCount, ora.evalSessions, ratingTierLabel(ora.avgRating)
        ]));
      }
      out.push(line([
        '', 'RATA-RATA KESELURUHAN', `${(tr.ratingList || []).length} L&D${ora ? ' + ' + ora.trainerCount + ' Lainnya' : ''}`,
        tr.ratingOverallAvg != null ? tr.ratingOverallAvg.toFixed(2) : '-', tr.ratingRespTotal || 0, '',
        tr.ratingOverallAvg != null ? ratingTierLabel(tr.ratingOverallAvg) : '-'
      ]));
      if (otherDetails.length > 0) {
        out.push('');
        out.push(line(['=== DETAIL TRAINER LAINNYA (NON-L&D) ===']));
        out.push(line(['No', 'Nama Trainer', 'Kelompok', 'Sumber', 'Nama Pelatihan & Avg Score', 'Sesi', 'Jam Mengajar', 'Jam Peserta', 'Total Peserta', 'Done', 'Undone', '% Done', 'Avg Score', 'Responden']));
        otherDetails.forEach((t, i) => out.push(line([
          i + 1, t.name, t.group || 'Non-L&D / Lainnya', t.sourcesLabel || 'Non-L&D', t.trainingsText || '-', t.sesi,
          t.jamMengajar.toFixed(1), t.jamPeserta.toFixed(1), t.total, t.done, t.undone,
          t.pctDone.toFixed(1) + '%', t.avgRating != null ? t.avgRating.toFixed(2) : '-', t.evalCount || 0
        ])));
      }
    }
    if (model.sections.mekanikal && model.mekanikal && typeof window.__mekanikalCsvLines === 'function') {
      out.push('');
      window.__mekanikalCsvLines(model.mekanikal).forEach(l => out.push(l.length ? line(l) : ''));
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
      const ul = o.unitListCombo;
      const pp = o.prePostAnalytics;
      lines.push(
        `*2. Operator & Armada (${o.heModeLabel})*`,
        ...(ul && ul.hasData ? [`• Populasi Armada (unit_List): ${fmtInt(ul.totalUnits)} unit fisik (${fmtInt(ul.opsUnitTotal)} HE Operasional, ${fmtInt(ul.auxUnitTotal)} Pendukung) · ${fmtInt(ul.categoryCount)} kategori · ${fmtInt(ul.manufacturerCount)} manufaktur · Rasio Op Done/Unit HE: ${ul.overallRatioDone != null ? ul.overallRatioDone.toFixed(2) + '×' : '—'}`] : []),
        `• Refresh Operator: Done ${fmtInt(o.refAll.done)} | Undone ${fmtInt(o.refAll.undone)} | Total ${fmtInt(o.refAll.total)} (${fmtPct(o.refAll.pct, o.refAll.total > 0)}) [Mining ${o.refMining.pct.toFixed(1)}% (${fmtInt(o.miningUnitRows.length)} unit), Processing ${o.refProcessing.pct.toFixed(1)}% (${fmtInt(o.processingUnitRows.length)} unit)]`,
        `• Training HE: Done ${fmtInt(o.trHe.done)} | Undone ${fmtInt(o.trHe.undone)} | Total ${fmtInt(o.trHe.total)} (${fmtPct(o.trHe.pct, o.trHe.total > 0)}) · ${fmtHrs(o.trHe.hours)} jam`,
        `• Assessment HE / KIMPER: Kompeten ${fmtInt(o.asHe.done)} | Belum ${fmtInt(o.asHe.undone)} | Total ${fmtInt(o.asHe.total)} (${fmtPct(o.asHe.pct, o.asHe.total > 0)})`,
        ...(pp && pp.hasData ? [`• Nilai Pre-Test & Post-Test HE: Avg Pre ${fmtScore(pp.avgPre)} → Avg Post ${fmtScore(pp.avgPost)} · ${fmtInt(pp.scoredRows)} rekaman / ${fmtInt(pp.uniqueScoredPeople)} peserta unik`] : []),
        ''
      );
    }
    if (model.sections.trainer) {
      const vt = model.trainer.viewTotals;
      const lt = model.trainer.lndHoursTotals;
      const oa = model.trainer.otherAggregate;
      const ora = model.trainer.otherRatingAggregate;
      const top3 = (model.trainer.lndHoursList || []).slice(0, 3)
        .map((t, i) => `  ${i + 1}. ${t.name}: ${fmtHrs(t.jamMengajar)}j ajar, ${fmtHrs(t.jamPeserta)}j peserta, Done ${fmtInt(t.done)}/${fmtInt(t.total)} (${t.pctDone.toFixed(1)}%)${t.avgRating != null ? ' · Rating ★ ' + t.avgRating.toFixed(2) : ''}`);
      const topRate = (model.trainer.ratingList || []).slice(0, 3)
        .map((t, i) => `  ${i + 1}. ${t.name}: ★ ${t.avgRating.toFixed(2)} (${fmtInt(t.evalCount)} resp)`);
      lines.push(
        `*3. Aktivitas Trainer*`,
        `• Trainer Aktif: ${fmtInt(vt.activeCount)} trainer (L&D Roster: ${fmtInt(lt.activeCount)} trainer · ${fmtHrs(lt.jamMengajar)} jam ajar${oa ? ` | Trainer Lainnya Non-L&D: ${fmtInt(oa.count)} trainer · ${fmtHrs(oa.jamMengajar)} jam ajar` : ''})`,
        `• Jam Training (Semua): ${fmtHrs(vt.jamMengajar)} jam mengajar | ${fmtHrs(vt.jamPeserta)} jam peserta (man-hours)`,
        `• Peserta: Done ${fmtInt(vt.done)} (${fmtPct(vt.pctDone, vt.total > 0)}) | Undone ${fmtInt(vt.undone)} (${fmtPct(vt.pctUndone, vt.total > 0)}) | Total ${fmtInt(vt.total)}`,
        ...(model.trainer.ratingOverallAvg != null ? [`• Rating Evaluasi (Weighted Avg): ★ ${model.trainer.ratingOverallAvg.toFixed(2)} dari ${fmtInt(model.trainer.ratingRespTotal)} responden${ora ? ` (Lainnya Non-L&D: ★ ${ora.avgRating.toFixed(2)}, ${fmtInt(ora.evalCount)} resp)` : ''}`] : []),
        ...(top3.length ? ['• Top Jam Mengajar Trainer L&D:', ...top3] : []),
        ...(topRate.length ? ['• Top Rating Evaluasi Trainer L&D:', ...topRate] : [])
      );
    }
    if (model.sections.mekanikal && model.mekanikal && typeof window.__mekanikalSummaryLines === 'function') {
      lines.push('', '*4. Mekanikal (Asesmen Kompetensi)*', ...window.__mekanikalSummaryLines(model.mekanikal));
    }
    if (model.sections.mitra && model.mitra && typeof window.__mitraSummaryLines === 'function') {
      lines.push('', '*5. Mitra & Kontraktor*', ...window.__mitraSummaryLines(model.mitra));
    }
    return lines.join('\n').trim();
  }

  // =========================================================================
  // 6. AKSI INTERAKTIF & HANDLER GLOBAL
  // =========================================================================
  // =========================================================================
  // 7B. EXECUTIVE SUMMARY & KPI DASHBOARD SCORECARD (RINGKASAN & LAPORAN)
  // =========================================================================
    const FOCUS_LABELS = {
      safety: 'Safety Mandatory',
      induction: 'Induksi',
      he: 'HE / Heavy Equipment',
      other: 'Lainnya / Non-HE'
    };
    const renderEscFocusChipHtml = () => {
      const fg = ESC_STATE.focusGroup;
      if (!fg || !FOCUS_LABELS[fg]) return '';
      return `<button type="button" class="esc-focus-chip" data-esc-clear-focus="1" title="Klik untuk menghapus sorotan program">
        <span>Fokus: ${esc(FOCUS_LABELS[fg])}</span>
        <span aria-hidden="true">×</span>
      </button>`;
    };

    const syncEscDetailButtons = () => {
      ['esc-detail-toggle-btn', 'esc-rpt-detail-toggle-btn'].forEach(id => {
        const btn = document.getElementById(id);
        if (!btn) return;
        const on = Boolean(ESC_STATE.showDetailRows);
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-pressed', String(on));
      });
    };

    const syncEscInteractiveDom = (gridEl, hoverGroup) => {
      syncEscDetailButtons();
      const targetGroup = hoverGroup || ESC_STATE.focusGroup || '';
      const grids = gridEl
        ? [gridEl]
        : [document.getElementById('esc-summary-grid'), document.getElementById('esc-rpt-grid')].filter(Boolean);
      grids.forEach(g => {
        g.querySelectorAll('.esc-bd-row[data-sc-group]').forEach(row => {
          const grp = row.getAttribute('data-sc-group') || '';
          const match = Boolean(targetGroup && grp === targetGroup);
          const locked = Boolean(ESC_STATE.focusGroup && grp === ESC_STATE.focusGroup);
          row.classList.toggle('is-focused', match);
          row.classList.toggle('is-dimmed', Boolean(targetGroup && !match));
          row.setAttribute('aria-pressed', String(locked));
        });
      });
    };

    function wireExecScorecardInteractions() {
      if (typeof document === 'undefined' || window.__escInteractiveWired) return;
      window.__escInteractiveWired = true;

      document.addEventListener('click', ev => {
        const clearBtn = ev.target.closest('[data-esc-clear-focus]');
        if (clearBtn) {
          ESC_STATE.focusGroup = '';
          refreshEscFocusViews();
          return;
        }
        const monthlyProgBtn = ev.target.closest('[data-esc-monthly-prog]');
        if (monthlyProgBtn) {
          const grp = monthlyProgBtn.getAttribute('data-esc-monthly-prog') || 'all';
          ESC_STATE.focusGroup = grp === 'all' ? '' : grp;
          refreshEscFocusViews();
          return;
        }
        const monthlyMetricBtn = ev.target.closest('[data-esc-monthly-metric]');
        if (monthlyMetricBtn) {
          const mKey = monthlyMetricBtn.getAttribute('data-esc-monthly-metric') || 'sessions';
          if (['sessions', 'hours', 'employees', 'compliance', 'assessments'].includes(mKey)) {
            ESC_STATE.monthlyMetric = mKey;
            refreshEscFocusViews();
          }
          return;
        }
        const monthlyEyeBtn = ev.target.closest('[data-esc-monthly-eye]');
        if (monthlyEyeBtn) {
          ev.stopPropagation();
          const mk = monthlyEyeBtn.getAttribute('data-esc-monthly-eye') || '';
          const srcKind = monthlyEyeBtn.getAttribute('data-esc-drill-source') || 'summary';
          if (mk && typeof window.openLndEyeDetail === 'function') window.openLndEyeDetail('month', mk, srcKind);
          return;
        }
        const monthlyTblBtn = ev.target.closest('[data-esc-monthly-table-modal]');
        if (monthlyTblBtn) {
          ev.stopPropagation();
          const srcKind = monthlyTblBtn.getAttribute('data-esc-drill-source') || 'summary';
          if (typeof window.openLndEyeDetail === 'function') window.openLndEyeDetail('month-table', 0, srcKind);
          return;
        }
        const scopeTabBtn = ev.target.closest('[data-lnd-scope-tab]');
        if (scopeTabBtn) {
          const [cardKey, viewKey] = String(scopeTabBtn.getAttribute('data-lnd-scope-tab') || '').split(':');
          if (cardKey === 'safety') ESC_STATE.safetyDetailTab = viewKey === 'depts' ? 'depts' : 'modules';
          if (cardKey === 'ind') ESC_STATE.indDetailTab = viewKey === 'depts' ? 'depts' : 'topics';
          const host = document.getElementById('rpt-comp-scope-detail');
          if (host) renderCompactScopeDetailHost(host);
          return;
        }
        const toggleMonthlyBtn = ev.target.closest('[data-esc-toggle-monthly]');
        if (toggleMonthlyBtn) {
          ESC_STATE.showMonthlyPanel = !ESC_STATE.showMonthlyPanel;
          refreshEscFocusViews();
          return;
        }
        const drillMonthRow = ev.target.closest('[data-esc-drill-month]');
        if (drillMonthRow) {
          const mk = drillMonthRow.getAttribute('data-esc-drill-month') || '';
          const srcKind = drillMonthRow.getAttribute('data-esc-drill-source') || 'summary';
          if (mk) {
            if (srcKind === 'report' && typeof window.drilldownReportMonth === 'function') {
              window.drilldownReportMonth(mk);
            } else if (typeof window.drilldownExecScorecardMonth === 'function') {
              window.drilldownExecScorecardMonth(mk);
            }
          }
          return;
        }
        const jumpBtn = ev.target.closest('[data-esc-jump-tab]');
        if (jumpBtn) {
          ev.stopPropagation();
          const tabId = Number(jumpBtn.getAttribute('data-esc-jump-tab'));
          if (tabId && typeof window.switchDashboardTab === 'function') {
            window.switchDashboardTab(tabId);
          }
          return;
        }
        const openSessBtn = ev.target.closest('[data-esc-open-sessions]');
        if (openSessBtn) {
          ev.stopPropagation();
          const srcFilter = openSessBtn.getAttribute('data-esc-open-sessions') || 'all';
          const srcKind = openSessBtn.getAttribute('data-esc-sessions-ctx') || 'summary';
          const progOverride = openSessBtn.getAttribute('data-esc-sessions-prog');
          if (typeof window.openExecSessionsModal === 'function') {
            window.openExecSessionsModal(srcKind, srcFilter, progOverride || ESC_STATE.focusGroup || 'all', 'all');
          }
          return;
        }
        const bdRow = ev.target.closest('.esc-bd-row[data-sc-group]');
        if (bdRow) {
          const grp = bdRow.getAttribute('data-sc-group') || '';
          ESC_STATE.focusGroup = ESC_STATE.focusGroup === grp ? '' : grp;
          refreshEscFocusViews();
        }
      });

      document.addEventListener('keydown', ev => {
        if (ev.key !== 'Enter' && ev.key !== ' ') return;
        const bdRow = ev.target.closest && ev.target.closest('.esc-bd-row[data-sc-group]');
        if (!bdRow) return;
        ev.preventDefault();
        const grp = bdRow.getAttribute('data-sc-group') || '';
        ESC_STATE.focusGroup = ESC_STATE.focusGroup === grp ? '' : grp;
        refreshEscFocusViews();
      });

      document.addEventListener('pointerover', ev => {
        if (ev.pointerType && ev.pointerType !== 'mouse') return;
        if (ESC_STATE.focusGroup) return;
        const bdRow = ev.target.closest && ev.target.closest('.esc-bd-row[data-sc-group]');
        if (!bdRow) return;
        const grid = bdRow.closest('.esc-grid');
        if (grid) syncEscInteractiveDom(grid, bdRow.getAttribute('data-sc-group') || '');
      });

      document.addEventListener('pointerout', ev => {
        if (ev.pointerType && ev.pointerType !== 'mouse') return;
        if (ESC_STATE.focusGroup) return;
        const bdRow = ev.target.closest && ev.target.closest('.esc-bd-row[data-sc-group]');
        if (!bdRow) return;
        const nextRow = ev.relatedTarget && ev.relatedTarget.closest && ev.relatedTarget.closest('.esc-bd-row[data-sc-group]');
        if (nextRow === bdRow) return;
        const grid = bdRow.closest('.esc-grid');
        if (grid && !nextRow) syncEscInteractiveDom(grid, '');
      });
    }

    function refreshEscFocusViews() {
      syncEscInteractiveDom();
      const updateTagHost = (hostId, tags) => {
        const host = document.getElementById(hostId);
        if (!host) return;
        const badges = (tags || []).map(tag => `<span class="esc-tile-badge">${esc(tag)}</span>`);
        const chip = renderEscFocusChipHtml();
        if (chip) badges.push(chip);
        host.innerHTML = badges.join('');
        host.classList.toggle('hidden', !badges.length);
      };
      if (lastExecScorecard) {
        updateTagHost('esc-summary-filter-tags', lastExecScorecard.activeFilterTags);
        const sumMonthlyEl = document.getElementById('esc-summary-monthly');
        if (sumMonthlyEl) {
          const mHtml = renderExecutiveScorecardMonthlyHtml(lastExecScorecard, { isReport: false });
          sumMonthlyEl.innerHTML = mHtml;
          sumMonthlyEl.classList.toggle('hidden', !mHtml);
        }
      }
      if (lastReportModel && lastReportModel.scorecard) {
        updateTagHost('esc-rpt-filter-tags', lastReportModel.scorecard.activeFilterTags);
        const rptMonthlyEl = document.getElementById('esc-rpt-monthly');
        if (rptMonthlyEl) {
          const mHtml = renderExecutiveScorecardMonthlyHtml(lastReportModel.scorecard, { isReport: true });
          rptMonthlyEl.innerHTML = mHtml;
          rptMonthlyEl.classList.toggle('hidden', !mHtml);
        }
      }
    }

    function renderCompactScopeDetailHost(host) {
      const pack = window.__lndScopeEyeData || {};
      const sm = pack.sm;
      const ind = pack.ind;
      if (!host) return;

      const rateBarColor = p => p >= 75 ? '#15803D' : (p >= 50 ? '#C2923E' : (p >= 35 ? '#C57842' : '#C83232'));
      const rateTxtCls = p => p >= 75 ? 'text-[#15803D]' : (p >= 50 ? 'text-[#B45309]' : (p >= 35 ? 'text-[#A05A2C]' : 'text-[#C83232]'));

      const renderSafetyCard = s => {
        const mods = s.jcsModules || [];
        const jSum = s.jcsSummary || { target: 0, done: 0, undone: 0, pct: 0, mp: 0, asOfLabel: '' };
        const jDepts = s.jcsDepts || [];
        const view = ESC_STATE.safetyDetailTab === 'depts' ? 'depts' : 'modules';
        const maxDeptTarget = Math.max(1, ...jDepts.map(d => d.target || 0));

        let bodyHtml = '';
        if (view === 'modules') {
          bodyHtml = mods.length ? `<div class="lnd-gbar-list">${mods.map((m, idx) => {
            const pct = m.mapped && m.target > 0 ? Number(m.pct || 0) : 0;
            const barClr = rateBarColor(pct);
            return `<div class="lnd-gbar-row cursor-pointer" onclick="openLndEyeDetail('rpt-safety-mod', ${idx})" title="${esc(m.title)} (${m.mapped ? pct.toFixed(1) + '%' : '—'}) · Klik ikon mata untuk detail">
              <button type="button" class="lnd-eye-btn" onclick="event.stopPropagation(); openLndEyeDetail('rpt-safety-mod', ${idx})" title="Lihat detail ${esc(m.title)}" aria-label="Detail ${esc(m.title)}"><span class="material-symbols-outlined">visibility</span></button>
              <span class="lnd-gbar-name" title="${esc(m.title)}">${esc(m.title)}</span>
              <div class="lnd-gbar-track"><div class="lnd-gbar-fill" style="width:${Math.min(100, Math.max(pct > 0 ? 2 : 0, pct)).toFixed(1)}%;background:${barClr}"></div></div>
              <span class="lnd-gbar-val ${m.mapped ? rateTxtCls(pct) : 'text-[#9CA3AF]'}">${m.mapped && m.target > 0 ? pct.toFixed(1) + '%' : '—'}</span>
            </div>`;
          }).join('')}</div>` : '<p class="py-4 text-center text-xs text-[#6B7280]">Menunggu data Matriks JCS Internal.</p>';
        } else {
          bodyHtml = jDepts.length ? `<div class="lnd-gbar-list">${jDepts.map((d, idx) => {
            const pct = d.target > 0 ? Number(d.pct || 0) : 0;
            const barClr = rateBarColor(pct);
            return `<div class="lnd-gbar-row is-mp cursor-pointer" onclick="openLndEyeDetail('rpt-safety-dept', ${idx})" title="${esc(d.name)}: ${pct.toFixed(1)}% (${fmtInt(d.done)}/${fmtInt(d.target)})">
              <button type="button" class="lnd-eye-btn" onclick="event.stopPropagation(); openLndEyeDetail('rpt-safety-dept', ${idx})" title="Lihat detail ${esc(d.name)}" aria-label="Detail ${esc(d.name)}"><span class="material-symbols-outlined">visibility</span></button>
              <span class="lnd-gbar-name" title="${esc(d.name)}">${esc(d.name)}</span>
              <div class="lnd-gbar-track"><div class="lnd-gbar-fill" style="width:${Math.min(100, Math.max(pct > 0 ? 2 : 0, pct)).toFixed(1)}%;background:${barClr}"></div></div>
              <span class="lnd-gbar-val ${rateTxtCls(pct)}">${d.target > 0 ? pct.toFixed(1) + '%' : '—'}</span>
            </div>`;
          }).join('')}</div>` : '<p class="py-4 text-center text-xs text-[#6B7280]">Belum ada data departemen.</p>';
        }

        return `<div class="rpt-chart-box flex flex-col gap-2 h-full" style="border-top:2.5px solid ${CLR.done}">
          <div class="rpt-chart-head">
            <div class="flex items-center gap-2 min-w-0">
              <h4 class="rpt-chart-title truncate">Safety Mandatory</h4>
              ${pctPill(jSum.pct, jSum.target > 0)}
            </div>
            <div class="lnd-card-seg" role="tablist" aria-label="Tampilan Safety Mandatory">
              <button type="button" class="lnd-card-seg-btn${view === 'modules' ? ' is-active' : ''}" data-lnd-scope-tab="safety:modules">Pelatihan (${fmtInt(mods.length)})</button>
              <button type="button" class="lnd-card-seg-btn${view === 'depts' ? ' is-active' : ''}" data-lnd-scope-tab="safety:depts">Departemen (${fmtInt(jDepts.length)})</button>
            </div>
          </div>
          <div class="grid grid-cols-4 gap-1.5 text-center">
            <div class="rounded bg-[#F7F5F0] border border-[#ECE8DE] py-1 px-1.5"><div class="text-[9.5px] text-[#6B7280]">Target</div><div class="text-[12px] font-bold text-[#1F2937] tabular-nums">${fmtInt(jSum.target || 0)}</div></div>
            <div class="rounded bg-[#F7F5F0] border border-[#ECE8DE] py-1 px-1.5"><div class="text-[9.5px] text-[#6B7280]">Done</div><div class="text-[12px] font-bold text-[#15803D] tabular-nums">${fmtInt(jSum.done || 0)}</div></div>
            <div class="rounded bg-[#FEF2F2] border border-[#FECACA] py-1 px-1.5"><div class="text-[9.5px] text-[#991B1B]">Undone</div><div class="text-[12px] font-bold text-[#C83232] tabular-nums">${fmtInt(jSum.undone || 0)}</div></div>
            <div class="rounded bg-[#F7F5F0] border border-[#ECE8DE] py-1 px-1.5"><div class="text-[9.5px] text-[#6B7280]">Realisasi</div><div class="text-[12px] font-bold text-[#1F2937] tabular-nums">${fmtInt(s.total)}</div></div>
          </div>
          ${bodyHtml}
        </div>`;
      };

      const renderInductionCard = s => {
        const topics = s.topicDetail || [];
        const depts = s.deptDetail || [];
        const view = ESC_STATE.indDetailTab === 'depts' ? 'depts' : 'topics';
        const maxTopic = Math.max(1, ...topics.map(t => t.total || 0));
        const maxDept = Math.max(1, ...depts.map(d => d.total || 0));

        let bodyHtml = '';
        if (view === 'topics') {
          const topicsHtml = topics.length ? `<div class="lnd-gbar-list">${topics.map((tp, idx) => {
            const w = Math.max(3, ((tp.total || 0) / maxTopic) * 100);
            return `<div class="lnd-gbar-row cursor-pointer" onclick="openLndEyeDetail('rpt-ind-topic', ${idx})" title="${esc(tp.label)}: ${fmtInt(tp.total)} peserta (${fmtPct(tp.pct, tp.total > 0)}) · Klik ikon mata untuk detail">
              <button type="button" class="lnd-eye-btn" onclick="event.stopPropagation(); openLndEyeDetail('rpt-ind-topic', ${idx})" title="Lihat detail ${esc(tp.label)}" aria-label="Detail ${esc(tp.label)}"><span class="material-symbols-outlined">visibility</span></button>
              <span class="lnd-gbar-name" title="${esc(tp.label)}">${esc(tp.label)}</span>
              <div class="lnd-gbar-track"><div class="lnd-gbar-fill" style="width:${w.toFixed(1)}%;background:#1D4ED8"></div></div>
              <span class="lnd-gbar-val text-[#1D3B2F]">${fmtInt(tp.total)}</span>
            </div>`;
          }).join('')}</div>` : '<p class="py-4 text-center text-xs text-[#6B7280]">Belum ada sesi induksi pada periode ini.</p>';

          // Ketika jumlah topik sedikit, isi ruang bawah secara proporsional dengan proporsi Internal/Mitra & grafik Departemen agar seimbang dengan kartu Safety Mandatory
          const intC = Number(s.internalCount || 0), extC = Number(s.externalCount || 0), totIE = intC + extC;
          const splitVisualHtml = totIE > 0 ? `<div class="rounded border border-[#ECE8E0] bg-[#FAF8F4] px-3 py-2 flex flex-col gap-1.5 mt-1">
            <div class="flex items-center justify-between text-[10.5px] font-semibold">
              <span class="text-[#1D3B2F]">Internal: ${fmtInt(intC)} (${((intC / totIE) * 100).toFixed(0)}%)</span>
              <span class="text-[#1D4ED8]">Mitra: ${fmtInt(extC)} (${((extC / totIE) * 100).toFixed(0)}%)</span>
            </div>
            <div class="h-2.5 rounded-full bg-[#EFECE6] overflow-hidden flex">
              <div class="h-full bg-[#1D3B2F]" style="width:${((intC / totIE) * 100).toFixed(1)}%"></div>
              <div class="h-full bg-[#1D4ED8]" style="width:${((extC / totIE) * 100).toFixed(1)}%"></div>
            </div>
          </div>` : '';

          const fillSlots = Math.max(0, 14 - topics.length);
          const extraDeptHtml = (topics.length < 12 && depts.length && fillSlots > 0)
            ? `<div class="flex flex-col gap-1.5 pt-2 border-t border-[#ECE8E0] mt-1">
                <div class="flex items-center justify-between text-[11px] font-semibold text-[#1D3B2F]">
                  <span>Distribusi per Departemen</span>
                  <span class="text-[10px] font-medium text-[#6B7280] tabular-nums">${fmtInt(Math.min(depts.length, fillSlots))} dari ${fmtInt(depts.length)} dept</span>
                </div>
                <div class="lnd-gbar-list">${depts.slice(0, fillSlots).map((d, idx) => {
                  const w = Math.max(3, ((d.total || 0) / maxDept) * 100);
                  return `<div class="lnd-gbar-row is-mp cursor-pointer" onclick="openLndEyeDetail('rpt-ind-dept', ${idx})" title="${esc(d.name)}: ${fmtInt(d.total)} peserta">
                    <button type="button" class="lnd-eye-btn" onclick="event.stopPropagation(); openLndEyeDetail('rpt-ind-dept', ${idx})" title="Lihat detail ${esc(d.name)}" aria-label="Detail ${esc(d.name)}"><span class="material-symbols-outlined">visibility</span></button>
                    <span class="lnd-gbar-name" title="${esc(d.name)}">${esc(d.name)}</span>
                    <div class="lnd-gbar-track"><div class="lnd-gbar-fill" style="width:${w.toFixed(1)}%;background:#2563EB"></div></div>
                    <span class="lnd-gbar-val text-[#1D3B2F]">${fmtInt(d.total)}</span>
                  </div>`;
                }).join('')}</div>
              </div>` : '';

          bodyHtml = `<div class="flex flex-col gap-2 flex-1 justify-between">${topicsHtml}${splitVisualHtml}${extraDeptHtml}</div>`;
        } else {
          bodyHtml = depts.length ? `<div class="lnd-gbar-list">${depts.map((d, idx) => {
            const w = Math.max(3, ((d.total || 0) / maxDept) * 100);
            return `<div class="lnd-gbar-row is-mp cursor-pointer" onclick="openLndEyeDetail('rpt-ind-dept', ${idx})" title="${esc(d.name)}: ${fmtInt(d.total)} peserta (${fmtPct(d.pct, d.total > 0)})">
              <button type="button" class="lnd-eye-btn" onclick="event.stopPropagation(); openLndEyeDetail('rpt-ind-dept', ${idx})" title="Lihat detail ${esc(d.name)}" aria-label="Detail ${esc(d.name)}"><span class="material-symbols-outlined">visibility</span></button>
              <span class="lnd-gbar-name" title="${esc(d.name)}">${esc(d.name)}</span>
              <div class="lnd-gbar-track"><div class="lnd-gbar-fill" style="width:${w.toFixed(1)}%;background:#1D4ED8"></div></div>
              <span class="lnd-gbar-val text-[#1D3B2F]">${fmtInt(d.total)}</span>
            </div>`;
          }).join('')}</div>` : '<p class="py-4 text-center text-xs text-[#6B7280]">Belum ada rincian departemen.</p>';
        }

        return `<div class="rpt-chart-box flex flex-col gap-2 h-full" style="border-top:2.5px solid #1D4ED8">
          <div class="rpt-chart-head">
            <div class="flex items-center gap-2 min-w-0">
              <h4 class="rpt-chart-title truncate">Induksi (Induction)</h4>
              ${pctPill(s.pct, s.total > 0)}
            </div>
            <div class="lnd-card-seg" role="tablist" aria-label="Tampilan Induksi">
              <button type="button" class="lnd-card-seg-btn${view === 'topics' ? ' is-active' : ''}" data-lnd-scope-tab="ind:topics">Pelatihan (${fmtInt(topics.length)})</button>
              <button type="button" class="lnd-card-seg-btn${view === 'depts' ? ' is-active' : ''}" data-lnd-scope-tab="ind:depts">Departemen (${fmtInt(depts.length)})</button>
            </div>
          </div>
          <div class="grid grid-cols-4 gap-1.5 text-center">
            <div class="rounded bg-[#F7F5F0] border border-[#ECE8DE] py-1 px-1.5"><div class="text-[9.5px] text-[#6B7280]">Peserta</div><div class="text-[12px] font-bold text-[#1F2937] tabular-nums">${fmtInt(s.total)}</div></div>
            <div class="rounded bg-[#F7F5F0] border border-[#ECE8DE] py-1 px-1.5"><div class="text-[9.5px] text-[#6B7280]">Orang Unik</div><div class="text-[12px] font-bold text-[#1F2937] tabular-nums">${fmtInt(s.uniquePeople || 0)}</div></div>
            <div class="rounded bg-[#F7F5F0] border border-[#ECE8DE] py-1 px-1.5"><div class="text-[9.5px] text-[#6B7280]">Sesi</div><div class="text-[12px] font-bold text-[#1F2937] tabular-nums">${fmtInt(s.sessionCount || 0)}</div></div>
            <div class="rounded bg-[#F7F5F0] border border-[#ECE8DE] py-1 px-1.5"><div class="text-[9.5px] text-[#6B7280]">Jam Belajar</div><div class="text-[12px] font-bold text-[#8A5F0F] tabular-nums">${fmtHrs(s.hours)} j</div></div>
          </div>
          ${bodyHtml}
        </div>`;
      };

      host.innerHTML = (sm ? renderSafetyCard(sm) : '') + (ind ? renderInductionCard(ind) : '');
    }

    function renderExecutiveScorecardMonthlyHtml(sc, opts) {
      if (!sc || sc.mode !== 'year' || !Array.isArray(sc.monthlyBreakdown) || !sc.monthlyBreakdown.length) {
        return '';
      }
      wireExecScorecardInteractions();
      const isReportView = Boolean(opts && opts.isReport);
      const srcKind = isReportView ? 'report' : 'summary';
      const activeProg = ['safety', 'induction', 'he', 'other'].includes(ESC_STATE.focusGroup)
        ? ESC_STATE.focusGroup
        : 'all';
      const activeMetric = ['sessions', 'hours', 'employees', 'compliance', 'assessments'].includes(ESC_STATE.monthlyMetric)
        ? ESC_STATE.monthlyMetric
        : 'sessions';
      const expanded = ESC_STATE.showMonthlyPanel !== false;
      const pills = [
        { key: 'all', label: 'Semua', dot: '' },
        { key: 'safety', label: 'Safety', dot: 'safety' },
        { key: 'induction', label: 'Induksi', dot: 'induction' },
        { key: 'he', label: 'HE', dot: 'he' },
        { key: 'other', label: 'Lainnya', dot: 'other' }
      ];
      const pillsHtml = pills.map(p => {
        const active = activeProg === p.key;
        const dotHtml = p.dot ? `<span class="esc-bd-dot is-${p.dot}"></span>` : '';
        return `<button type="button" class="esc-monthly-pill${active ? ' is-active' : ''}" data-esc-monthly-prog="${p.key}" aria-pressed="${String(active)}">${dotHtml}<span>${esc(p.label)}</span></button>`;
      }).join('');

      const headerHtml = `<div class="esc-monthly-hdr">
        <div class="esc-monthly-title">
          <span class="material-symbols-outlined text-[16px] text-[#B29146]">bar_chart</span>
          <span>Tren Bulanan ${esc(sc.period)} (Jan – Des)</span>
        </div>
        <div class="esc-monthly-actions">
          <div class="esc-monthly-pills" role="group" aria-label="Filter program">${pillsHtml}</div>
          <button type="button" class="esc-ctrl-btn" data-esc-monthly-table-modal="1" data-esc-drill-source="${srcKind}" title="Lihat rincian angka lengkap dalam tabel">
            <span class="material-symbols-outlined text-[14px]">visibility</span>
            <span>Tabel</span>
          </button>
          <button type="button" class="esc-ctrl-btn" data-esc-toggle-monthly="1" aria-expanded="${String(expanded)}">
            <span class="material-symbols-outlined text-[15px]">${expanded ? 'expand_less' : 'expand_more'}</span>
            <span>${expanded ? 'Tutup' : 'Buka'}</span>
          </button>
        </div>
      </div>`;

      if (!expanded) return headerHtml;

      const rowsData = sc.monthlyBreakdown.map(m => ({ m, g: m[activeProg] || m.all }));

      // Ringkasan total tahunan (sinkron dengan kartu & bertindak sebagai tab pilihan grafik)
      const findBd = (arr, key) => (Array.isArray(arr) ? arr.find(x => x.key === key) : null) || {};
      let totSess = sc.sessions.delivered, totSessIntOnly = sc.sessions.internalOnlyDelivered || 0, totSessExtOnly = sc.sessions.externalOnlyDelivered || 0, totSessMix = sc.sessions.mixedDelivered || 0;
      let totHrs = sc.learningHours.manHours || 0, totHrsInt = sc.learningHours.internalHours || 0, totHrsExt = sc.learningHours.externalHours || 0;
      let totEmp = sc.employeesTrained.unique || 0, totEmpInt = sc.employeesTrained.internalUnique || 0, totEmpExt = sc.employeesTrained.externalUnique || 0;
      let totAss = sc.assessments.total || 0, totAssPass = sc.assessments.passTotal || 0, totAssEval = sc.assessments.evalTotal || 0;
      let totCompVal = sc.mandatoryCompliance.target > 0 ? sc.mandatoryCompliance.pct.toFixed(1) + '%' : '—';

      if (activeProg !== 'all') {
        const sb = findBd(sc.sessions.breakdown, activeProg);
        totSess = sb.total || 0; totSessIntOnly = sb.intOnly || 0; totSessExtOnly = sb.extOnly || 0; totSessMix = sb.mixed || 0;
        const hb = findBd(sc.learningHours.breakdown, activeProg);
        totHrs = hb.total || 0; totHrsInt = hb.intHours || 0; totHrsExt = hb.extHours || 0;
        const eb = findBd(sc.employeesTrained.breakdown, activeProg);
        totEmp = eb.unique > 0 ? eb.unique : (eb.logParticipants || 0);
        totEmpInt = eb.intUnique || 0; totEmpExt = eb.extUnique || 0;
        const ab = findBd(sc.assessments.breakdown, activeProg);
        totAss = ab.total || 0; totAssPass = ab.pass || 0; totAssEval = ab.evalTotal || 0;
        if (activeProg !== 'safety') {
          const cb = findBd(sc.mandatoryCompliance.breakdown, activeProg);
          const rTot = cb.recTotal || 0, rDone = cb.recDone || 0;
          totCompVal = rTot > 0 ? calcPct(rDone, rTot).toFixed(0) + '%' : '—';
        }
      }

      // Cache for Eye Detail Modal (per-month & full table)
      window.__lndMonthlyModalData = window.__lndMonthlyModalData || {};
      window.__lndMonthlyModalData[srcKind] = { sc, activeProg, rowsData, srcKind, totals: { totSess, totSessIntOnly, totSessExtOnly, totSessMix, totHrs, totHrsInt, totHrsExt, totEmp, totEmpInt, totEmpExt, totAss, totAssPass, totAssEval, totCompVal } };

      const metricPills = [
        { key: 'sessions', lbl: 'Sesi', val: fmtInt(totSess) },
        { key: 'hours', lbl: 'Jam Belajar', val: fmtHrs(totHrs) + ' j' },
        { key: 'employees', lbl: 'Peserta', val: fmtInt(totEmp) },
        { key: 'compliance', lbl: activeProg === 'all' || activeProg === 'safety' ? 'Kepatuhan' : 'Selesai %', val: totCompVal },
        { key: 'assessments', lbl: 'Asesmen', val: fmtInt(totAss) }
      ];
      const stripHtml = `<div class="esc-m-tot-strip" role="tablist" aria-label="Pilih metrik grafik bulanan">${metricPills.map(mp => `
        <button type="button" class="esc-m-tot-pill${activeMetric === mp.key ? ' is-active' : ''}" data-esc-monthly-metric="${mp.key}" role="tab" aria-selected="${String(activeMetric === mp.key)}">
          <span class="esc-m-tot-lbl">${esc(mp.lbl)}</span>
          <span class="esc-m-tot-val">${esc(mp.val)}</span>
        </button>`).join('')}</div>`;

      // Full-Width Responsive SVG Chart (Jan - Des, Zero Scroll)
      const W = 840, H = 185, ml = 40, mr = 18, mt = 24, mb = 24;
      const iw = W - ml - mr, ih = H - mt - mb;
      const step = iw / Math.max(1, rowsData.length);
      const barW = Math.min(34, step * 0.56);
      const isLine = activeMetric === 'compliance';

      const series = rowsData.map(({ m, g }) => {
        if (activeMetric === 'sessions') {
          return { m, g, total: Number(g.sessions || 0), a: Number(g.sessionsIntOnly || 0), b: Number(g.sessionsMixed || 0), c: Number(g.sessionsExtOnly || 0), lbl: g.sessions > 0 ? fmtInt(g.sessions) : '' };
        }
        if (activeMetric === 'hours') {
          const val = Number(g.manHours || 0);
          return { m, g, total: val, a: Number(g.intHours || 0), b: 0, c: Number(g.extHours || 0), lbl: val > 0 ? (val >= 1000 ? (val / 1000).toFixed(1).replace('.', ',') + 'k' : fmtInt(val)) : '' };
        }
        if (activeMetric === 'employees') {
          const val = Number(g.unique || 0);
          return { m, g, total: val, a: Number(g.intUnique || 0), b: 0, c: Number(g.extUnique || 0), lbl: val > 0 ? fmtInt(val) : '' };
        }
        if (activeMetric === 'assessments') {
          const val = Number(g.assessTotal || 0);
          return { m, g, total: val, a: Number(g.assessInt || 0), b: 0, c: Number(g.assessExt || 0), lbl: val > 0 ? fmtInt(val) : '' };
        }
        // compliance
        let pct = null;
        if (activeProg === 'all' || activeProg === 'safety') {
          pct = (m.jcsPct != null && m.jcsTarget > 0) ? Number(m.jcsPct) : null;
        } else if (g.recTotal > 0) {
          pct = calcPct(g.recDone, g.recTotal);
        }
        return { m, g, total: pct == null ? 0 : pct, hasVal: pct != null, lbl: pct != null ? pct.toFixed(1) + '%' : '' };
      });

      const maxVal = isLine ? 100 : Math.max(1, ...series.map(x => x.total));
      const yAt = v => mt + (1 - v / maxVal) * ih;
      const xCenter = i => ml + (i + 0.5) * step;

      let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto block" role="img" aria-label="Grafik tren bulanan ${esc(sc.period)}">`;
      svg += `<defs><linearGradient id="escCompFill_${srcKind}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#15803D" stop-opacity="0.22"/><stop offset="100%" stop-color="#15803D" stop-opacity="0.02"/></linearGradient></defs>`;
      for (let gi = 0; gi <= 3; gi++) {
        const gv = (maxVal / 3) * gi;
        const gy = yAt(gv).toFixed(1);
        const gTxt = isLine ? Math.round(gv) + '%' : (gv >= 1000 ? (gv / 1000).toFixed(1).replace('.', ',') + 'k' : fmtInt(gv));
        svg += `<line x1="${ml}" x2="${W - mr}" y1="${gy}" y2="${gy}" stroke="#ECE8E0" stroke-width="1"/>`;
        svg += `<text x="${ml - 6}" y="${gy}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="9.5" fill="#6B7280">${gTxt}</text>`;
      }

      if (isLine) {
        const validPts = series.map((pt, idx) => ({ ...pt, idx, x: xCenter(idx), y: yAt(pt.total) })).filter(p => p.hasVal);
        if (validPts.length > 1) {
          const polyPts = validPts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
          const areaPath = `M ${validPts[0].x.toFixed(1)} ${(mt + ih).toFixed(1)} L ${validPts.map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L ')} L ${validPts[validPts.length - 1].x.toFixed(1)} ${(mt + ih).toFixed(1)} Z`;
          svg += `<path d="${areaPath}" fill="url(#escCompFill_${srcKind})"/>`;
          svg += `<polyline fill="none" stroke="#15803D" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="${polyPts}"/>`;
        }
        series.forEach((pt, idx) => {
          const cx = xCenter(idx), cy = yAt(pt.total);
          const clickable = !pt.m.isFuture || pt.hasVal;
          const attr = clickable ? ` class="ds-svg-hit" data-esc-drill-month="${esc(pt.m.monthKey)}" data-esc-drill-source="${srcKind}"` : '';
          svg += `<g${attr}><title>${esc(pt.m.label)} ${esc(sc.period)}: ${pt.lbl || '—'} · Klik untuk buka snapshot bulanan</title>`;
          if (pt.hasVal) {
            svg += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.2" fill="#15803D" stroke="#FFFFFF" stroke-width="1.5"/>`;
            svg += `<text x="${cx.toFixed(1)}" y="${Math.max(12, cy - 9).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="9.5" font-weight="700" fill="#1D3B2F">${esc(pt.lbl)}</text>`;
          }
          svg += `<text x="${cx.toFixed(1)}" y="${(mt + ih + 15).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="10" font-weight="600" fill="#4B5563">${esc(pt.m.label)}</text></g>`;
        });
      } else {
        series.forEach((pt, idx) => {
          const cx = xCenter(idx), x = cx - barW / 2;
          const baseY = mt + ih;
          const totH = pt.total > 0 ? Math.max(3, (pt.total / maxVal) * ih) : 0;
          const sumSeg = pt.a + pt.b + pt.c;
          const hA = sumSeg > 0 ? (pt.a / sumSeg) * totH : totH;
          const hB = sumSeg > 0 ? (pt.b / sumSeg) * totH : 0;
          const hC = sumSeg > 0 ? (pt.c / sumSeg) * totH : 0;
          const clickable = !pt.m.isFuture || pt.total > 0;
          const attr = clickable ? ` class="ds-svg-hit" data-esc-drill-month="${esc(pt.m.monthKey)}" data-esc-drill-source="${srcKind}"` : '';
          svg += `<g${attr}><title>${esc(pt.m.label)} ${esc(sc.period)}: ${pt.lbl || '0'} · Klik batang untuk snapshot bulanan</title>`;
          if (totH > 0) {
            let curY = baseY;
            if (hA > 0) { curY -= hA; svg += `<rect x="${x.toFixed(1)}" y="${curY.toFixed(1)}" width="${barW.toFixed(1)}" height="${hA.toFixed(1)}" rx="2" fill="#1D3B2F"/>`; }
            if (hB > 0) { curY -= hB; svg += `<rect x="${x.toFixed(1)}" y="${curY.toFixed(1)}" width="${barW.toFixed(1)}" height="${hB.toFixed(1)}" rx="2" fill="#B8862D"/>`; }
            if (hC > 0) { curY -= hC; svg += `<rect x="${x.toFixed(1)}" y="${curY.toFixed(1)}" width="${barW.toFixed(1)}" height="${hC.toFixed(1)}" rx="2" fill="#1D4ED8"/>`; }
            svg += `<text x="${cx.toFixed(1)}" y="${Math.max(11, baseY - totH - 5).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="9.5" font-weight="700" fill="#1D3B2F">${esc(pt.lbl)}</text>`;
          }
          svg += `<text x="${cx.toFixed(1)}" y="${(baseY + 15).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="10" font-weight="600" fill="${pt.total > 0 ? '#374151' : '#9CA3AF'}">${esc(pt.m.label)}</text></g>`;
        });
      }
      svg += '</svg>';

      const legendHtml = isLine
        ? `<div class="flex items-center justify-between gap-2 text-[10px] text-[#6B7280] mt-1 px-1"><span class="inline-flex items-center gap-1"><span class="w-2.5 h-2 rounded-full bg-[#15803D]"></span>Kepatuhan (%)</span><span>Klik titik bulan = Snapshot · Klik 👁 = Detail lengkap</span></div>`
        : `<div class="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#6B7280] mt-1 px-1"><div class="flex items-center gap-3"><span class="inline-flex items-center gap-1"><span class="w-2.5 h-2 rounded-xs bg-[#1D3B2F]"></span>Internal</span>${activeMetric === 'sessions' ? '<span class="inline-flex items-center gap-1"><span class="w-2.5 h-2 rounded-xs bg-[#B8862D]"></span>Campuran</span>' : ''}<span class="inline-flex items-center gap-1"><span class="w-2.5 h-2 rounded-xs bg-[#1D4ED8]"></span>Mitra</span></div><span>Klik batang = Snapshot · Klik 👁 = Detail bulan</span></div>`;

      const eyeStripHtml = `<div class="esc-m-eye-strip">${rowsData.map(({ m, g }) => {
        const hasAct = g.sessions > 0 || g.manHours > 0 || g.unique > 0 || g.assessTotal > 0 || m.jcsAdded > 0;
        const disabled = m.isFuture && !hasAct;
        return `<button type="button" class="esc-m-eye-cell" data-esc-monthly-eye="${esc(m.monthKey)}" data-esc-drill-source="${srcKind}"${disabled ? ' disabled' : ''} title="Lihat detail lengkap ${esc(m.label)} ${esc(sc.period)}"><span class="material-symbols-outlined">visibility</span></button>`;
      }).join('')}</div>`;

      return `${headerHtml}${stripHtml}<div class="esc-m-svg-box">${svg}${eyeStripHtml}${legendHtml}</div>`;
    }

    function renderExecutiveScorecardTilesHtml(sc, opts) {
      if (!sc) return '';
      wireExecScorecardInteractions();
      const isReportView = Boolean(opts && opts.isReport);
      const showDetails = ESC_STATE.showDetailRows !== false;
      const s = sc.sessions;
      const h = sc.learningHours;
      const e = sc.employeesTrained;
      const c = sc.mandatoryCompliance;
      const a = sc.assessments;
      const i = sc.initiatives;

      const splitBar = (intTxt, extTxt) => `
        <div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10.5px] leading-snug mb-1">
          <span class="font-semibold text-[#1D3B2F]">Internal: <span class="tabular-nums">${esc(intTxt)}</span></span>
          <span class="font-semibold text-[#1D4ED8]">Non-Int / Mitra: <span class="tabular-nums">${esc(extTxt)}</span></span>
        </div>`;

      const ctxKind = isReportView ? 'report' : 'summary';
      const trnSessCnt = s.trainingDelivered != null ? s.trainingDelivered : Math.max(0, (s.delivered || 0) - (s.inductionDelivered || 0));
      const indSessCnt = s.inductionDelivered || 0;
      const trnPlanned = s.trainingPlanned != null ? s.trainingPlanned : s.planned;
      const sessChips = [];
      if (s.heSessions) sessChips.push(`<button type="button" class="esc-sess-chip" data-esc-open-sessions="he" data-esc-sessions-ctx="${ctxKind}" title="Lihat sesi dari HE Record">HE ${esc(fmtInt(s.heSessions))}</button>`);
      const sessSplit3Bar = `
        <div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] leading-snug mb-1" title="Sesi Training (Non-Induksi): Internal Saja ${fmtInt(s.trainingIntOnly || 0)} + Mitra Saja ${fmtInt(s.trainingExtOnly || 0)} + Campuran ${fmtInt(s.trainingMixed || 0)} = ${fmtInt(trnSessCnt)} sesi">
          <span class="font-semibold text-[#1D3B2F] whitespace-nowrap">Internal Saja: <span class="tabular-nums">${esc(fmtInt(s.trainingIntOnly != null ? s.trainingIntOnly : (s.internalOnlyDelivered || 0)))}</span></span>
          <span class="font-semibold text-[#1D4ED8] whitespace-nowrap">Mitra Saja: <span class="tabular-nums">${esc(fmtInt(s.trainingExtOnly != null ? s.trainingExtOnly : (s.externalOnlyDelivered || 0)))}</span></span>
          <span class="font-semibold text-[#8A6D2F] whitespace-nowrap">Campuran: <span class="tabular-nums">${esc(fmtInt(s.trainingMixed != null ? s.trainingMixed : (s.mixedDelivered || 0)))}</span></span>
        </div>`;
      const sessDetailHtml = sessSplit3Bar
        + `<div class="text-[9.5px] text-[#9CA3AF] leading-tight mb-1">Terlaksana = realisasi · Planned = jadwal Schedule · Campuran = Int + Mitra</div>`
        + (trnSessCnt > 0
          ? `<div class="flex flex-wrap items-center gap-1 mt-0.5">${sessChips.join('')}<button type="button" class="esc-sess-chip is-primary" data-esc-open-sessions="all" data-esc-sessions-prog="non_induction" data-esc-sessions-ctx="${ctxKind}" title="Lihat rincian topik &amp; daftar sesi Training (Non-Induksi)">Detail Sesi ↗</button></div>`
          : `<div class="text-[#6B7280]">Belum ada sesi training di periode ini</div>`);
      const sessRateBadge = trnPlanned > 0 ? `${fmtInt(Math.round((trnSessCnt / trnPlanned) * 100))}% vs sched` : (s.planned > 0 ? `${fmtInt(Math.round((trnSessCnt / s.planned) * 100))}% vs sched` : '');
      const sessValHtml = esc(fmtInt(trnSessCnt));
      const sessSubTxt = `${fmtInt(trnPlanned)} planned (non-induksi · tab Schedule)`;

      const trnHrs = h.trainingHours != null ? h.trainingHours : Math.max(0, (h.delivered || 0) - (h.inductionHours || 0));
      const trnIntHrs = h.trainingIntHours != null ? h.trainingIntHours : (h.internalHours || 0);
      const trnExtHrs = h.trainingExtHours != null ? h.trainingExtHours : (h.externalHours || 0);
      const trnTeachHrs = h.trainingTeachHours != null ? h.trainingTeachHours : (h.teachingHours || 0);
      const hoursVal = `${fmtHrs(trnHrs)} <span style="font-size:15px;font-weight:700;color:#526071">hrs</span>`;
      const hoursDetailHtml = splitBar(`${fmtHrs(trnIntHrs)} j`, `${fmtHrs(trnExtHrs)} j`)
        + `<div class="text-[#6B7280]">Jam ajar instruktur: ${esc(fmtHrs(trnTeachHrs))} hrs</div>`;

      const trnUniq = e.trainingUnique != null ? e.trainingUnique : e.unique;
      const trnIntUniq = e.trainingIntUnique != null ? e.trainingIntUnique : (e.internalUnique || 0);
      const trnExtUniq = e.trainingExtUnique != null ? e.trainingExtUnique : (e.externalUnique || 0);
      const trnAttInt = e.trainingAttInt != null ? e.trainingAttInt : (e.internalAttendances || 0);
      const trnAttExt = e.trainingAttExt != null ? e.trainingAttExt : (e.externalAttendances || 0);
      const indUniq = e.inductionUnique || 0;
      const empValHtml = esc(fmtInt(trnUniq));
      const empDetailHtml = trnUniq > 0
        ? splitBar(`${fmtInt(trnIntUniq)} org`, `${fmtInt(trnExtUniq)} org`)
          + `<div class="text-[#6B7280]">Kehadiran: Int ${esc(fmtInt(trnAttInt))} · Mitra ${esc(fmtInt(trnAttExt))}` + (e.logOnlyParticipants > 0 ? ` · +${esc(fmtInt(e.logOnlyParticipants))} log` : '') + `</div>`
          + `<div class="text-[9.5px] text-[#9CA3AF] leading-tight mt-0.5">Unik = orang berbeda · Kehadiran = total ikut kelas</div>`
        : `<div class="text-[#6B7280]">${e.logOnlyParticipants > 0 ? 'Sumber: Log Aktivitas Trainer' : 'Belum ada peserta training di periode ini'}</div>`;

      const compVal = c.target > 0 ? `${c.pct.toFixed(1)}%` : '—';
      const compIntLine = c.target > 0
        ? `Internal JCS: ${fmtInt(c.done)} / ${fmtInt(c.target)} wajib` + (c.addedInPeriod > 0 && sc.mode !== 'all' ? ` (+${fmtInt(c.addedInPeriod)} periode ini)` : '')
        : 'Menunggu data JCS × Manpower Internal';
      const compExtLine = `Non-Int / Mitra (Safety Mand.): ${fmtInt(c.externalSafetyDone || 0)}/${fmtInt(c.externalSafetyTotal || 0)} selesai`
        + (c.externalSafetyPeople > 0 ? ` (${fmtInt(c.externalSafetyPeople)} org)` : '');
      const compDetailHtml = `<div class="font-medium text-[#374151] mb-0.5">${esc(compIntLine)}</div>`
        + `<div class="font-semibold text-[#1D4ED8] text-[10.5px]">${esc(compExtLine)}</div>`;

      const assessBadge = a.evalTotal > 0 ? `Lulus ${a.passPct.toFixed(0)}%` : '';
      const assessDetailHtml = splitBar(`${fmtInt(a.internalTotal || 0)} (${fmtInt(a.internalPass || 0)} lulus)`, `${fmtInt(a.externalTotal || 0)} (${fmtInt(a.externalPass || 0)} lulus)`)
        + `<div class="text-[#6B7280]">${fmtInt(a.online)} Online · ${fmtInt(a.he)} HE / KIMPER</div>`;

      const nonIndInits = (Array.isArray(i.list) ? i.list : []).filter(x => x.key !== 'induction');
      const nonIndInitInt = nonIndInits.reduce((sum, x) => sum + (x.internalCount || 0), 0);
      const nonIndInitExt = nonIndInits.reduce((sum, x) => sum + (x.externalCount || 0), 0);
      const initVal = `${fmtInt(nonIndInits.length)} ${nonIndInits.length === 1 ? 'program' : 'programs'}`;
      const initSub = `${fmtInt(nonIndInits.length)} ${nonIndInits.length === 1 ? 'program' : 'programs'} in progress`;
      const initDetailHtml = (nonIndInitInt || nonIndInitExt ? splitBar(`${fmtInt(nonIndInitInt)} peserta`, `${fmtInt(nonIndInitExt)} peserta`) : '')
        + `<div class="text-[#6B7280]">${esc(nonIndInits.length ? nonIndInits.map(x => x.shortName).join(' · ') : 'Belum ada program aktif di periode ini')}</div>`;

      const renderBdBar = bar => {
        if (!bar) return '';
        const segs = [];
        if (bar.passPct > 0) {
          segs.push(`<span class="esc-bd-bar-pass" style="width:${Math.min(100, Math.max(0, bar.passPct)).toFixed(1)}%"></span>`);
        } else {
          const intPct = Math.min(100, Math.max(0, Number(bar.intPct || 0)));
          const mixPct = Math.min(100 - intPct, Math.max(0, Number(bar.mixPct || 0)));
          const extPct = Math.min(100 - intPct - mixPct, Math.max(0, Number(bar.extPct || 0)));
          if (intPct > 0) segs.push(`<span class="esc-bd-bar-int" style="width:${intPct.toFixed(1)}%"></span>`);
          if (mixPct > 0) segs.push(`<span class="esc-bd-bar-mix" style="width:${mixPct.toFixed(1)}%"></span>`);
          if (extPct > 0) segs.push(`<span class="esc-bd-bar-ext" style="width:${extPct.toFixed(1)}%"></span>`);
        }
        return `<div class="esc-bd-bar" aria-hidden="true">${segs.join('')}</div>`;
      };

      const shortProgLabel = (key, rawLbl) => {
        const s = String(rawLbl || '');
        if (key === 'safety') return 'Safety';
        if (key === 'induction') return 'Induksi';
        if (key === 'he') return 'HE';
        if (/processing/i.test(s)) return 'Processing';
        if (/\bopp\b/i.test(s)) return 'OPP';
        if (/\bcdp\b/i.test(s)) return 'CDP';
        if (key === 'other') return /non[-\s]?he/i.test(s) ? 'Non-HE' : 'Lainnya';
        return s;
      };

      const renderBdSection = (rows, rowFormatter) => {
        if (!showDetails || !Array.isArray(rows) || !rows.length) return '';
        const formatted = rows.map(r => {
          if (r && (r.key === 'induction' || r.groupKey === 'induction')) return null;
          const res = rowFormatter(r);
          return res ? { row: r, res } : null;
        }).filter(Boolean);
        if (!formatted.length) return '';
        const maxBarScale = Math.max(1, ...formatted.map(x => Number(x.res.scaleTotal || 0)));
        const itemsHtml = formatted.map(({ row: r, res }) => {
          const grp = r.groupKey || r.key;
          const isFocused = ESC_STATE.focusGroup && ESC_STATE.focusGroup === grp;
          const isDimmed = ESC_STATE.focusGroup && ESC_STATE.focusGroup !== grp;
          const cls = `esc-bd-row${isFocused ? ' is-focused' : ''}${isDimmed ? ' is-dimmed' : ''}`;
          let barSpec = res.bar || null;
          if (!barSpec && res.scaleTotal > 0) {
            const intVal = Number(res.scaleInt || 0);
            const mixVal = Number(res.scaleMix || 0);
            const extVal = Number(res.scaleExt || 0);
            const sum = intVal + mixVal + extVal;
            const normFactor = sum > 0 ? (res.scaleTotal / maxBarScale) * (100 / sum) : 0;
            barSpec = { intPct: intVal * normFactor, mixPct: mixVal * normFactor, extPct: extVal * normFactor };
          }
          const fullLbl = res.label || r.label;
          const dispLbl = res.shortLabel || shortProgLabel(r.key, fullLbl);
          const tipPlain = String(res.subHtml || '').replace(/<[^>]+>/g, '');
          const tipTxt = `${fullLbl}: ${String(res.valHtml || '').replace(/<[^>]+>/g, '')}${tipPlain ? ' · ' + tipPlain : ''} (Klik untuk sorot)`;
          return `<div class="${cls}" data-sc-group="${esc(grp)}" role="button" tabindex="0" aria-pressed="${String(Boolean(isFocused))}" title="${esc(tipTxt)}">
            <div class="esc-bd-name">
              <span class="esc-bd-dot is-${esc(r.key)}"></span>
              <span class="esc-bd-lbl">${esc(dispLbl)}</span>
            </div>
            ${renderBdBar(barSpec)}
            <div class="esc-bd-metric">
              <div class="esc-bd-val">${res.compactValHtml || res.valHtml}</div>
            </div>
          </div>`;
        }).join('');
        return `<div class="esc-tile-bd">
          <div class="esc-tile-bd-head" title="Klik baris program untuk menyorot di semua kartu">
            <span>Program</span>
          </div>
          ${itemsHtml}
        </div>`;
      };

      const sessBdHtml = renderBdSection(s.breakdown, r => {
        if (r.key === 'other' && !r.total && !r.planned) return null;
        const planTxt = r.planned > 0 ? ` · Jdwl ${fmtInt(r.planned)}` : '';
        return {
          valHtml: `${esc(fmtInt(r.total))} sesi`,
          compactValHtml: `${esc(fmtInt(r.total))}`,
          subHtml: `Kh. Int ${esc(fmtInt(r.intOnly || 0))} · <span class="esc-bd-mitra">Mitra ${esc(fmtInt(r.extOnly || 0))}</span> · <span class="esc-bd-mix">Camp ${esc(fmtInt(r.mixed || 0))}</span>${esc(planTxt)}`,
          scaleTotal: r.total,
          scaleInt: r.intOnly || 0,
          scaleMix: r.mixed || 0,
          scaleExt: r.extOnly || 0
        };
      });

      const hoursBdHtml = renderBdSection(h.breakdown, r => {
        if (r.key === 'other' && !r.total && !r.teachHours) return null;
        const teachTxt = r.teachHours > 0 ? ` · Ajar ${fmtHrs(r.teachHours)} j` : '';
        return {
          valHtml: `${esc(fmtHrs(r.total))} j`,
          compactValHtml: `${esc(fmtHrs(r.total))} j`,
          subHtml: `Int ${esc(fmtHrs(r.intHours))} · <span class="esc-bd-mitra">Mitra ${esc(fmtHrs(r.extHours))}</span>${esc(teachTxt)}`,
          scaleTotal: r.total,
          scaleInt: r.intHours,
          scaleExt: r.extHours
        };
      });

      const empBdHtml = renderBdSection(e.breakdown, r => {
        if (r.key === 'other' && !r.unique && !r.attDone && !r.logParticipants) return null;
        const logTxt = r.logParticipants > 0 ? ` · +${fmtInt(r.logParticipants)} log` : '';
        const valTxt = r.unique > 0
          ? `${fmtInt(r.unique)} org`
          : (r.logParticipants > 0 ? `+${fmtInt(r.logParticipants)} log` : '0 org');
        return {
          valHtml: esc(valTxt),
          compactValHtml: r.unique > 0 ? esc(fmtInt(r.unique)) : (r.logParticipants > 0 ? `+${esc(fmtInt(r.logParticipants))}` : '0'),
          subHtml: r.unique > 0
            ? `Int ${esc(fmtInt(r.intUnique))} · <span class="esc-bd-mitra">Mitra ${esc(fmtInt(r.extUnique))}</span> · Hadir ${esc(fmtInt(r.attDone))}${esc(logTxt)}`
            : `Sumber: Log Aktivitas Trainer`,
          scaleTotal: r.unique,
          scaleInt: r.intUnique,
          scaleExt: r.extUnique
        };
      });

      const compBdHtml = renderBdSection(c.breakdown, r => {
        if (r.key === 'safety') {
          const jcsVal = c.target > 0 ? `${c.pct.toFixed(1)}%` : '—';
          return {
            valHtml: `Int ${esc(jcsVal)}`,
            compactValHtml: esc(jcsVal),
            subHtml: `${esc(fmtInt(c.done))}/${esc(fmtInt(c.target))} JCS · <span class="esc-bd-mitra">Mitra ${esc(fmtInt(c.externalSafetyDone || 0))}/${esc(fmtInt(c.externalSafetyTotal || 0))}</span>`,
            bar: { passPct: c.target > 0 ? c.pct : 0 }
          };
        }
        if (r.key === 'other' && !r.recTotal) return null;
        const pct = r.recTotal > 0 ? calcPct(r.recDone, r.recTotal) : 0;
        const pctTxt = r.recTotal > 0 ? `${pct.toFixed(0)}%` : '—';
        return {
          valHtml: `${esc(fmtInt(r.recDone))}/${esc(fmtInt(r.recTotal))} (${esc(pctTxt)})`,
          compactValHtml: esc(pctTxt),
          subHtml: `Int ${esc(fmtInt(r.recIntDone))}/${esc(fmtInt(r.recIntTotal))} · <span class="esc-bd-mitra">Mitra ${esc(fmtInt(r.recExtDone))}/${esc(fmtInt(r.recExtTotal))}</span>`,
          bar: { passPct: pct }
        };
      });

      const assessBdHtml = renderBdSection(a.breakdown, r => {
        if (r.key === 'other' && !r.total) return null;
        const passPct = r.evalTotal > 0 ? calcPct(r.pass, r.evalTotal) : 0;
        const passTxt = r.evalTotal > 0 ? ` · Lulus ${passPct.toFixed(0)}%` : '';
        return {
          valHtml: `${esc(fmtInt(r.total))}`,
          compactValHtml: `${esc(fmtInt(r.total))}`,
          subHtml: `Int ${esc(fmtInt(r.intCount))} · <span class="esc-bd-mitra">Mitra ${esc(fmtInt(r.extCount))}</span>${esc(passTxt)}`,
          bar: r.evalTotal > 0 ? { passPct } : { intPct: 0, extPct: 0 }
        };
      });

      const initDotKey = k => k === 'safety_mandatory' ? 'safety' : (k === 'induction' ? 'induction' : (k === 'he_training' ? 'he' : 'other'));
      const initDetailRows = Array.isArray(i.list) && i.list.length
        ? i.list.map(x => {
          const dk = initDotKey(x.key);
          return {
            key: dk,
            groupKey: dk,
            label: x.shortName || x.title || x.key,
            total: (x.internalCount || 0) + (x.externalCount || 0),
            intCount: x.internalCount || 0,
            extCount: x.externalCount || 0,
            scheduled: Boolean(x.scheduled)
          };
        })
        : [];
      const initBdHtml = renderBdSection(initDetailRows, r => ({
        label: r.label,
        valHtml: `${esc(fmtInt(r.total))} peserta`,
        compactValHtml: `${esc(fmtInt(r.total))}`,
        subHtml: `Int ${esc(fmtInt(r.intCount))} · <span class="esc-bd-mitra">Mitra ${esc(fmtInt(r.extCount))}</span>${r.scheduled ? ' · terjadwal' : ''}`,
        scaleTotal: r.total,
        scaleInt: r.intCount,
        scaleExt: r.extCount
      }));

      const tile = (label, valHtml, sub, splitHtml, badge, bdHtml, jumpTab, jumpTitle) => {
        const jumpBtn = jumpTab && !(isReportView && jumpTab === 13)
          ? `<button type="button" class="esc-tile-jump" data-esc-jump-tab="${jumpTab}" title="${esc(jumpTitle)}" aria-label="${esc(jumpTitle)}"><span class="material-symbols-outlined text-[13px]">open_in_new</span></button>`
          : '';
        return `<div class="esc-tile">
          <div class="esc-tile-top">
            <div class="esc-tile-head">
              <span class="esc-tile-label">${esc(label)}</span>
              <div class="esc-tile-head-actions">
                ${badge ? `<span class="esc-tile-badge">${esc(badge)}</span>` : ''}
                ${jumpBtn}
              </div>
            </div>
            <div class="esc-tile-val">${valHtml}</div>
            <div class="esc-tile-sub">${esc(sub)}</div>
            <div class="esc-tile-split">${splitHtml}</div>
          </div>
          ${bdHtml || ''}
        </div>`;
      };

      // Kartu Khusus Induksi — dipisahkan tegas dari Sesi Training & Safety Mandatory (18 Modul)
      const indSessBd = (s.breakdown || []).find(r => r.key === 'induction') || {};
      const indEmpBd = (e.breakdown || []).find(r => r.key === 'induction') || {};
      const indHrsBd = (h.breakdown || []).find(r => r.key === 'induction') || {};
      const indCompBd = (c.breakdown || []).find(r => r.key === 'induction') || {};
      const indRecTot = indCompBd.recTotal || 0;
      const indRecDone = indCompBd.recDone || 0;
      const indRecPct = indRecTot > 0 ? calcPct(indRecDone, indRecTot) : 0;
      const indTopics = (Array.isArray(s.topicSummary) ? s.topicSummary : []).filter(t => t.groupKey === 'induction');
      const indTopicPills = indTopics.length
        ? indTopics.slice(0, 8).map(t => `<button type="button" class="esc-sess-chip" style="background:#FFFFFF;border-color:#A7F3D0;color:#065F46" data-esc-open-sessions="all" data-esc-sessions-prog="induction" data-esc-sessions-ctx="${ctxKind}" title="${esc(t.topic)}: ${esc(fmtInt(t.sessions))} sesi · ${esc(fmtInt(t.participants))} peserta (${esc(fmtInt(t.intCount))} Int, ${esc(fmtInt(t.extCount))} Mitra)">${esc(t.topic)} <strong class="tabular-nums">(${esc(fmtInt(t.sessions))}s · ${esc(fmtInt(t.participants))})</strong></button>`).join('')
          + (indTopics.length > 8 ? `<span class="text-[10px] text-[#065F46] font-semibold">+${indTopics.length - 8} topik</span>` : '')
        : `<span class="text-[10.5px] text-[#6B7280]">Tidak ada sesi Induksi pada periode ini.</span>`;
      const indCardHtml = `<div class="esc-tile" style="grid-column:1 / -1;background:linear-gradient(180deg,#F3FCF7 0%,#FFFFFF 100%);border-color:#B7E4CC;border-left:3.5px solid #15803D;padding:9px 12px;gap:6px">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#065F46]">
              <span class="w-2 h-2 rounded-full bg-[#15803D]"></span>
              INDUKSI (Site, OHSE, HR &amp; Spesifik Area)
            </span>
            <span class="px-1.5 py-0.5 rounded bg-[#DCFCE7] border border-[#86EFAC] text-[#14532D] text-[10px] font-semibold">Terpisah dari Training &amp; Safety Mandatory</span>
          </div>
          <button type="button" class="esc-sess-chip" style="background:#15803D;border-color:#15803D;color:#FFFFFF" data-esc-open-sessions="all" data-esc-sessions-prog="induction" data-esc-sessions-ctx="${ctxKind}" title="Buka seluruh daftar sesi &amp; topik Induksi pada periode ini">Detail Induksi ↗</button>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div class="rounded bg-white border border-[#DCEFE4] px-2.5 py-1.5">
            <div class="text-[9.5px] font-semibold uppercase text-[#6B7280]">Sesi Induksi</div>
            <div class="text-[17px] font-extrabold text-[#14532D] leading-tight tabular-nums">${esc(fmtInt(indSessCnt))} <span class="text-[10.5px] font-semibold text-[#4B5563]">sesi</span></div>
            <div class="text-[10px] text-[#6B7280] tabular-nums">Kh. Int ${esc(fmtInt(indSessBd.intOnly || 0))} · Mitra ${esc(fmtInt(indSessBd.extOnly || 0))} · Camp ${esc(fmtInt(indSessBd.mixed || 0))}</div>
          </div>
          <div class="rounded bg-white border border-[#DCEFE4] px-2.5 py-1.5">
            <div class="text-[9.5px] font-semibold uppercase text-[#6B7280]">Peserta Unik</div>
            <div class="text-[17px] font-extrabold text-[#14532D] leading-tight tabular-nums">${esc(fmtInt(indUniq))} <span class="text-[10.5px] font-semibold text-[#4B5563]">org</span></div>
            <div class="text-[10px] text-[#6B7280] tabular-nums">Int ${esc(fmtInt(indEmpBd.intUnique || 0))} · Mitra ${esc(fmtInt(indEmpBd.extUnique || 0))}</div>
          </div>
          <div class="rounded bg-white border border-[#DCEFE4] px-2.5 py-1.5">
            <div class="text-[9.5px] font-semibold uppercase text-[#6B7280]">Jam Belajar Induksi</div>
            <div class="text-[17px] font-extrabold text-[#14532D] leading-tight tabular-nums">${esc(fmtHrs(indHrsBd.total || 0))} <span class="text-[10.5px] font-semibold text-[#4B5563]">j</span></div>
            <div class="text-[10px] text-[#6B7280] tabular-nums">Int ${esc(fmtHrs(indHrsBd.intHours || 0))}j · Mitra ${esc(fmtHrs(indHrsBd.extHours || 0))}j</div>
          </div>
          <div class="rounded bg-white border border-[#DCEFE4] px-2.5 py-1.5">
            <div class="text-[9.5px] font-semibold uppercase text-[#6B7280]">Penyelesaian Induksi</div>
            <div class="text-[17px] font-extrabold text-[#14532D] leading-tight tabular-nums">${indRecTot > 0 ? esc(indRecPct.toFixed(0) + '%') : '—'}</div>
            <div class="text-[10px] text-[#6B7280] tabular-nums">${esc(fmtInt(indRecDone))}/${esc(fmtInt(indRecTot))} · Int ${esc(fmtInt(indCompBd.recIntDone || 0))}/${esc(fmtInt(indCompBd.recIntTotal || 0))} · Mitra ${esc(fmtInt(indCompBd.recExtDone || 0))}/${esc(fmtInt(indCompBd.recExtTotal || 0))}</div>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 pt-0.5">${indTopicPills}</div>
        <div class="text-[10px] text-[#4B5563] leading-snug">Catatan: Induksi (General OHSE, HR, OPP, HLO, ADR, Specific Area) ditampilkan di kartu tersendiri dan <strong>tidak digabung</strong> ke angka utama <strong>Sesi Training</strong> maupun <strong>Kepatuhan Safety Mandatory (18 Modul JCS)</strong>.</div>
      </div>`;

      return [
        tile('TRAINING SESSIONS', sessValHtml, sessSubTxt, sessDetailHtml, sessRateBadge, sessBdHtml, 10, 'Buka Tab Data Sumber'),
        tile('LEARNING HOURS', hoursVal, 'Total participant hours (Man-Hours)', hoursDetailHtml, '', hoursBdHtml, 11, 'Buka Tab Aktivitas Trainer'),
        tile('EMPLOYEES TRAINED', empValHtml, 'Unique participants (Internal + Mitra)', empDetailHtml, '', empBdHtml, 6, 'Buka Tab Tenaga Kerja'),
        tile(c.label || 'MANDATORY COMPLIANCE', esc(compVal), c.subLabel || 'Overall completion rate', compDetailHtml, c.asOfLabel, compBdHtml, 1, 'Buka Tab Kepatuhan Pelatihan'),
        tile('ASSESSMENTS', esc(fmtInt(a.total)), 'Competency assessments', assessDetailHtml, assessBadge, assessBdHtml, 5, 'Buka Tab Operator & Armada'),
        tile('ACTIVE INITIATIVES', esc(initVal), initSub, initDetailHtml, '', initBdHtml, 13, 'Buka Tab Laporan & Ekspor'),
        indCardHtml
      ].join('');
    }

  function renderExecutiveScorecardBreakdownHtml(sc) {
    if (!sc) return '';
    const s = sc.sessions, h = sc.learningHours, e = sc.employeesTrained, c = sc.mandatoryCompliance, a = sc.assessments, i = sc.initiatives;
    const initNames = i.list.length
      ? i.list.map(x => `${x.shortName} (Int ${fmtInt(x.internalCount || 0)} · Mitra ${fmtInt(x.externalCount || 0)}${x.scheduled ? ', terjadwal' : ''})`).join('; ')
      : 'Tidak ada program aktif';
    const items = [
      {
        title: '1. Training Sessions (Dipisah dari Induksi)',
        formula: `Angka utama menampilkan ${fmtInt(s.trainingDelivered != null ? s.trainingDelivered : s.delivered)} sesi Training (Non-Induksi): Khusus Internal ${fmtInt(s.trainingIntOnly != null ? s.trainingIntOnly : (s.internalOnlyDelivered || 0))} + Khusus Mitra ${fmtInt(s.trainingExtOnly != null ? s.trainingExtOnly : (s.externalOnlyDelivered || 0))} + Campuran ${fmtInt(s.trainingMixed != null ? s.trainingMixed : (s.mixedDelivered || 0))}. Sebanyak ${fmtInt(s.inductionDelivered || 0)} sesi Induksi dipisahkan ke Kartu Induksi (total gabungan seluruh sesi = ${fmtInt(s.delivered)}). Aturan deduplikasi: Realisasi & Log (Tgl+Topik), HE Record (Tgl+Jenis HE+Trainer)${s.heDedupedCount > 0 ? `, ${fmtInt(s.heDedupedCount)} sesi ganda digabung` : ''}. Pembanding jadwal: ${fmtInt(s.planned)} dari tab Schedule.`,
        src: 'trainingRealization (Tgl+Topik) + heRecord (Tgl+Jenis HE+Trainer) + trainerActivity vs schedule'
      },
      {
        title: '2. Learning Hours (Real DB)',
        formula: `Angka utama ${fmtHrs(h.manHours)} hrs adalah Man-Hours Peserta = Σ(peserta Done × durasi modul/HE). Rincian: Internal ${fmtHrs(h.internalHours || 0)} hrs · Non-Internal/Mitra ${fmtHrs(h.externalHours || 0)} hrs. Jam Mengajar Instruktur murni (tanpa dikali jumlah peserta) = ${fmtHrs(h.teachingHours)} hrs.`,
        src: 'competencyList (durasi) × trainingRealization + heRecord + trainerActivity'
      },
      {
        title: '3. Employees Trained (Real DB)',
        formula: `Total ${fmtInt(e.unique)} peserta unik merupakan gabungan Internal (${fmtInt(e.internalUnique || 0)} orang unik, ${fmtInt(e.internalAttendances || 0)} kehadiran) + Non-Internal/Mitra (${fmtInt(e.externalUnique || 0)} orang unik, ${fmtInt(e.externalAttendances || 0)} kehadiran)` + (e.logOnlyParticipants ? ` + ${fmtInt(e.logOnlyParticipants)} peserta log` : '') + '. Itulah sebabnya total unik lebih tinggi dari headcount internal saja.',
        src: 'trainingRealization (Done) ∪ heRecord (Refresh Done, Training, Assessment)'
      },
      {
        title: `4. ${c.scope === 'all' ? 'Matrix Compliance' : 'Mandatory Compliance'}`,
        formula: `Persentase utama (${c.target ? c.pct.toFixed(1) + '%' : '—'} = ${fmtInt(c.done)}/${fmtInt(c.target)} target per ${c.asOfLabel}) dihitung khusus Manpower Internal sesuai Matriks JCS. Data Non-Internal/Mitra ditampilkan terpisah: ${fmtInt(c.externalSafetyDone || 0)}/${fmtInt(c.externalSafetyTotal || 0)} selesai pada Safety Mandatory periode ini (detail JCS per PT ada di tab Mitra & Kontraktor).`,
        src: 'manpower_internal × JCS × trainingRealization (Internal) | Non-Internal terpisah'
      },
      {
        title: '5. Assessments (Real DB)',
        formula: `Total ${fmtInt(a.total)} = ${fmtInt(a.online)} Online (tab assessmentResults pada periode ini) + ${fmtInt(a.he)} HE/KIMPER (tab heRecord). Rincian: Internal ${fmtInt(a.internalTotal || 0)} (${fmtInt(a.internalPass || 0)} lulus) · Non-Internal/Mitra ${fmtInt(a.externalTotal || 0)} (${fmtInt(a.externalPass || 0)} lulus). Nilai Online = 0 berarti tidak ada baris assessmentResults bertanggal pada periode/tahun aktif.`,
        src: 'assessmentResults (submitTime) + heRecord (Assessment HE)'
      },
      {
        title: '6. Active Initiatives',
        formula: `Jumlah kelompok program L&D dengan aktivitas atau jadwal berjalan (${fmtInt(i.count)} program): ${initNames}.`,
        src: 'Safety Mandatory · Induksi · HE · Processing · OPP · CDP · General Non-HE'
      },
      {
        title: '7. Induksi (Terpisah dari Training & Safety Mandatory)',
        formula: (() => {
          const indC = (c.breakdown || []).find(r => r.key === 'induction') || {};
          const indP = indC.recTotal > 0 ? calcPct(indC.recDone, indC.recTotal).toFixed(1) + '%' : '—';
          return `Mencakup General OHSE/OHS Induction, HR Induction, Induksi OPP, HLO, ADR, Mining/Processing Specific, Site Induction, Orientasi & kode PGP-IND-*/MCG-IND-*. Periode ini: ${fmtInt(s.inductionDelivered || 0)} sesi · ${fmtInt(e.inductionUnique || 0)} peserta unik · ${fmtHrs(h.inductionHours || 0)} jam belajar · penyelesaian ${fmtInt(indC.recDone || 0)}/${fmtInt(indC.recTotal || 0)} (${indP}). Induksi TIDAK dihitung ke angka utama Sesi Training maupun Kepatuhan Safety Mandatory (18 Modul JCS).`;
        })(),
        src: 'trainingRealization (PGP-IND-* / Induksi) — ditampilkan pada kartu Induksi tersendiri'
      }
    ];
    return `<div class="flex flex-wrap items-center justify-between gap-2">
        <strong class="text-[#1D3B2F] text-xs">Penjelasan Validasi Database &amp; Rincian Rumus (${esc(sc.reportingPeriod)})</strong>
        <span class="text-[11px] text-[#6B7280]">Seluruh angka dihitung real-time dari Google Sheets · Internal &amp; Non-Internal/Mitra dipisah</span>
      </div>
      <div class="esc-breakdown-grid">${items.map(it => `<div class="esc-bd-item">
        <div class="esc-bd-title">${esc(it.title)}</div>
        <div class="esc-bd-formula">${esc(it.formula)}</div>
        <div class="esc-bd-src">${esc(it.src)}</div>
      </div>`).join('')}</div>`;
  }

  function renderSummaryExecutiveScorecard(data) {
    const gridEl = document.getElementById('esc-summary-grid');
    if (!gridEl) return;
    const src = data || window.EXCEL_DATA || {};
    const model = buildReportModel(src, {
      mode: ESC_STATE.mode,
      period: ESC_STATE.period,
      compScope: 'safety',
      heMode: 'hybrid'
    });
    const sc = model.scorecard;
    ESC_STATE.period = sc.period;
    lastExecScorecard = sc;

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('esc-summary-period-text', sc.reportingPeriod);
    setTxt('esc-summary-snapshot-heading', sc.snapshotHeading);

    const sumTagsEl = document.getElementById('esc-summary-filter-tags');
    if (sumTagsEl) {
      const tagBadges = (sc.activeFilterTags || []).map(tag => `<span class="esc-tile-badge">${esc(tag)}</span>`);
      const focusChip = renderEscFocusChipHtml();
      if (focusChip) tagBadges.push(focusChip);
      sumTagsEl.innerHTML = tagBadges.join('');
      sumTagsEl.classList.toggle('hidden', !tagBadges.length);
    }

    document.querySelectorAll('[data-esc-mode]').forEach(btn => {
      const active = btn.getAttribute('data-esc-mode') === sc.mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const pSelect = document.getElementById('esc-period-select');
    if (pSelect) {
      const activeYr = (typeof window !== 'undefined' && window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL')
        ? String(window.GLOBAL_YEAR_FILTER)
        : '';
      if (sc.mode === 'all') {
        pSelect.disabled = true;
        pSelect.innerHTML = `<option value="">${activeYr ? 'Tahun ' + esc(activeYr) + ' (YTD)' : 'Semua Periode (YTD)'}</option>`;
      } else {
        pSelect.disabled = !sc.periods.length;
        pSelect.innerHTML = sc.periods.map(p => {
          const lbl = sc.mode === 'week'
            ? fmtWeekLabel(p)
            : (sc.mode === 'month' ? fmtMonthLabel(p) : ('Tahun ' + p));
          return `<option value="${esc(p)}"${p === sc.period ? ' selected' : ''}>${esc(lbl)}</option>`;
        }).join('') || `<option value="">${activeYr ? 'Belum ada data di tahun ' + esc(activeYr) : 'Belum ada data bertanggal'}</option>`;
      }
    }

    const idx = sc.periods.indexOf(sc.period);
    const prevBtn = document.getElementById('esc-prev-btn');
    const nextBtn = document.getElementById('esc-next-btn');
    if (prevBtn) prevBtn.disabled = sc.mode === 'all' || idx === -1 || idx >= sc.periods.length - 1;
    if (nextBtn) nextBtn.disabled = sc.mode === 'all' || idx <= 0;

    gridEl.innerHTML = renderExecutiveScorecardTilesHtml(sc);
    syncEscInteractiveDom(gridEl);

    const sumMonthlyEl = document.getElementById('esc-summary-monthly');
    if (sumMonthlyEl) {
      const mHtml = renderExecutiveScorecardMonthlyHtml(sc, { isReport: false });
      sumMonthlyEl.innerHTML = mHtml;
      sumMonthlyEl.classList.toggle('hidden', !mHtml);
    }

    const bdEl = document.getElementById('esc-summary-breakdown');
    const bdBtn = document.getElementById('esc-breakdown-btn');
    if (bdEl) {
      bdEl.classList.toggle('hidden', !ESC_STATE.showBreakdown);
      if (ESC_STATE.showBreakdown) bdEl.innerHTML = renderExecutiveScorecardBreakdownHtml(sc);
    }
    if (bdBtn) bdBtn.setAttribute('aria-expanded', String(ESC_STATE.showBreakdown));

    renderSummaryExecutiveBlocks(model);
  }

  function renderSummaryExecutiveBlocks(model) {
    if (!model) return;
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const c = model.compliance;
    const o = model.operator;
    const tr = model.trainer;
    const sc = model.scorecard;

    // 1. Sorotan Eksekutif & Prioritas Tindakan (4 kartu)
    const hlHost = document.getElementById('esc-summary-highlights');
    if (hlHost) {
      const validDepts = (c.deptRows || []).filter(d => d.target > 0);
      const lowestDept = validDepts.length ? validDepts[validDepts.length - 1] : null;
      const topDept = validDepts.length ? validDepts[0] : null;
      const belowTarget = validDepts.filter(d => d.pct < 85).length;

      const refMpDone = o.refMining.done + o.refProcessing.done;
      const refMpTotal = o.refMining.total + o.refProcessing.total;
      const refMpPct = calcPct(refMpDone, refMpTotal);

      const smScope = (c.programScopes || []).find(s => s.key === 'safety_mandatory') || { total: 0, done: 0, hours: 0 };
      const indScope = (c.programScopes || []).find(s => s.key === 'induction') || { total: 0, done: 0, hours: 0 };

      const topTr = (tr.lndHoursList || [])[0] || (tr.listedTrainers || [])[0] || null;
      const evalAvg = tr.ratingOverallAvg;

      const hlCard = (accent, icon, kicker, val, sub, onClickJs) => `
        <article onclick="${onClickJs}" role="button" tabindex="0" class="bg-surface-container-lowest rounded-lg border border-surface-container p-3.5 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-1.5" style="border-left:3.5px solid ${accent}">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[10.5px] font-bold uppercase tracking-wider text-on-surface-variant">${esc(kicker)}</span>
            <span class="material-symbols-outlined text-[18px]" style="color:${accent}">${icon}</span>
          </div>
          <div class="text-[16px] font-bold text-on-surface leading-snug tabular-nums">${esc(val)}</div>
          <div class="text-[11.5px] text-on-surface-variant leading-snug">${esc(sub)}</div>
        </article>`;

      hlHost.innerHTML = [
        hlCard(
          lowestDept && lowestDept.pct < 70 ? CLR.undone : CLR.gold,
          'priority_high',
          'Prioritas Kepatuhan',
          lowestDept ? `${lowestDept.name} (${lowestDept.pct.toFixed(1)}%)` : 'Belum ada data target',
          lowestDept
            ? `${fmtInt(belowTarget)} dari ${fmtInt(validDepts.length)} dept di bawah target 85% · Tertinggi: ${topDept ? topDept.name + ' (' + topDept.pct.toFixed(1) + '%)' : '—'}`
            : 'Menunggu data JCS × Manpower Internal',
          'switchDashboardTab(1)'
        ),
        hlCard(
          refMpPct >= 75 ? CLR.done : (refMpPct >= 50 ? CLR.warn : CLR.undone),
          'precision_manufacturing',
          'Refresh Mining + Processing',
          refMpTotal > 0 ? `${refMpPct.toFixed(1)}% (${fmtInt(refMpDone)}/${fmtInt(refMpTotal)})` : '—',
          `Mining ${o.refMining.pct.toFixed(1)}% (${fmtInt(o.refMining.done)}/${fmtInt(o.refMining.total)}) · Proc. ${o.refProcessing.pct.toFixed(1)}% (${fmtInt(o.refProcessing.done)}/${fmtInt(o.refProcessing.total)})`,
          'switchDashboardTab(5)'
        ),
        hlCard(
          '#1D4ED8',
          'health_and_safety',
          'Safety Mandatory vs Induksi',
          `${fmtInt(smScope.total)} Safety · ${fmtInt(indScope.total)} Induksi`,
          `Periode ${sc.reportingPeriod} · ${fmtHrs(smScope.hours + indScope.hours)} jam belajar (${fmtInt(sc.initiatives.count)} program aktif)`,
          'switchDashboardTab(13)'
        ),
        hlCard(
          evalAvg != null ? ratingTierColor(evalAvg) : CLR.gold,
          'star_rate',
          'Kualitas Evaluasi & Trainer',
          evalAvg != null ? `★ ${evalAvg.toFixed(2)} / 5,00` : (topTr ? `${topTr.name}` : 'Belum ada evaluasi'),
          evalAvg != null
            ? `${fmtInt(tr.ratingRespTotal)} responden (${ratingTierLabel(evalAvg)})${topTr ? ` · Top: ${topTr.name} (${fmtHrs(topTr.jamMengajar)}j)` : ''}`
            : (topTr ? `Top Trainer L&D: ${fmtHrs(topTr.jamMengajar)} jam ajar · ${fmtInt(topTr.total)} peserta` : 'Menunggu data trainingEvaluation'),
          'switchDashboardTab(11)'
        )
      ].join('');
    }

    // 2A. Tren Peserta Pelatihan Periode (Done vs Undone)
    const sumTrendTitle = model.mode === 'week'
      ? 'Tren Harian Peserta Pelatihan (Senin – Minggu)'
      : model.mode === 'month'
        ? 'Tren Mingguan Peserta Pelatihan dalam Bulan (Pekan 1 – 5)'
        : model.mode === 'year'
          ? `Tren Bulanan Peserta Pelatihan Tahun ${model.period} (Jan – Des)`
          : 'Tren Bulanan Peserta Pelatihan (12 Bulan Terakhir)';
    setTxt('esc-sum-trend-title', sumTrendTitle);
    setTxt('esc-sum-trend-sub', `Periode ${sc.reportingPeriod} · Total ${fmtInt(model.combinedParticipants.total)} peserta · Done ${fmtInt(model.combinedParticipants.done)} (${fmtPct(model.combinedParticipants.pct, model.combinedParticipants.total > 0)}) · Undone ${fmtInt(model.combinedParticipants.undone)}.`);
    const sumTrendHost = document.getElementById('esc-sum-trend-chart');
    if (sumTrendHost) {
      sumTrendHost.innerHTML = svgTrendStackedColumns(model.trendBuckets, model.mode, { idPrefix: 'escSumTr', width: 680, height: 235 });
    }
    const sumWkHost = document.getElementById('esc-sum-trend-weekly-chart');
    if (sumWkHost && window.LndWeeklyTimeline) {
      sumWkHost.innerHTML = window.LndWeeklyTimeline.renderSvg(model.weeklyTimeline, {
        ariaLabel: 'Timeline Lengkap Peserta Pelatihan Per Minggu (Minggu · Bulan · Tahun)',
        emptyText: 'Belum ada data bertanggal untuk timeline mingguan lengkap.'
      });
      setTxt('esc-sum-trend-weekly-sub', window.LndWeeklyTimeline.summaryText(model.weeklyTimeline, { emptyText: 'Belum ada data bertanggal.' }));
    }
    if (window.LndDailyTimeline && document.getElementById('esc-sum-trend-daily-chart')) {
      window.LndDailyTimeline.renderInto('esc-sum-trend-daily-chart', model.dailyTimeline, {
        title: 'Ringkasan — Jumlah Peserta & Sesi Training per Hari',
        ariaLabel: 'Timeline Harian Peserta dan Sesi Training Ringkasan',
        emptyText: 'Belum ada data pelatihan harian bertanggal.'
      });
    }

    // 2B. Cakupan Program L&D (Safety Mandatory, Induksi, HE, Non-HE)
    const sumScopeHost = document.getElementById('esc-sum-scope-bars');
    if (sumScopeHost) {
      const scopes = c.programScopes || [];
      const maxSc = Math.max(1, ...scopes.map(s => Number(s.total || 0)));
      const grandSc = scopes.reduce((a, s) => a + Number(s.total || 0), 0);
      setTxt('esc-sum-scope-sub', `Periode ${sc.reportingPeriod} · Total ${fmtInt(grandSc)} peserta lintas ${fmtInt(scopes.filter(s => s.total > 0).length)} kategori aktif.`);
      const colorForScope = k => k === 'safety_mandatory' ? CLR.done
        : k === 'induction' ? '#1D4ED8'
        : k === 'he_training' ? CLR.gold
        : '#475569';
      sumScopeHost.innerHTML = scopes.map(s => {
        const w = s.total > 0 ? Math.max(3, (s.total / maxSc) * 100) : 0;
        const barClr = colorForScope(s.key);
        const tagCls = s.groupTag === 'Mandatory'
          ? 'bg-[#ECFDF5] text-[#065F46] border-[#BBF7D0]'
          : s.groupTag === 'Induksi'
            ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
            : s.groupTag === 'HE'
              ? 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
              : 'bg-[#F3F1EC] text-[#2B190B] border-[#DDD8CE]';
        return `<div class="flex flex-col gap-1">
          <div class="flex items-center justify-between gap-2 text-xs">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="font-semibold text-on-surface truncate" title="${esc(s.title)}">${esc(s.title)}</span>
              <span class="px-1.5 py-0 rounded border text-[9.5px] font-semibold shrink-0 ${tagCls}">${esc(s.groupTag)}</span>
            </div>
            <div class="flex items-center gap-2 shrink-0 tabular-nums text-[11px]">
              <span class="font-bold text-on-surface">${fmtInt(s.total)}</span>
              <span class="text-on-surface-variant">${fmtHrs(s.hours)}j</span>
            </div>
          </div>
          <div class="h-2 rounded bg-surface-container overflow-hidden">
            <div class="h-full rounded transition-all" style="width:${w.toFixed(1)}%;background:${barClr}"></div>
          </div>
        </div>`;
      }).join('');
    }

    // 3A. Benchmark Kepatuhan Safety per Departemen (vs Target 85%)
    const sumDeptHost = document.getElementById('esc-sum-dept-chart');
    if (sumDeptHost) {
      setTxt('esc-sum-dept-sub', `${c.scopeLabel} (${c.asOfLabel}) · ${fmtInt(c.done)} selesai dari ${fmtInt(c.target)} target wajib (${fmtPct(c.pct, c.target > 0)}).`);
      sumDeptHost.innerHTML = svgHorizontalStackedBars(
        (c.deptRows || []).filter(d => d.target > 0).map(d => ({ label: d.name, total: d.target, done: d.done, undone: d.undone })),
        { idPrefix: 'escSumDept', scale: 'percent', targetLine: 85, limit: 16, width: 640, labelW: 158, valW: 122, ariaLabel: 'Benchmark Kepatuhan Safety per Departemen', emptyText: 'Menunggu data kepatuhan departemen.' }
      );
    }

    // 3B. Status Refresh Operator (Mining, Processing, Total Gabungan) + Grafik Kategori HE agar tinggi seimbang dengan Benchmark Departemen
    const sumRefHost = document.getElementById('esc-sum-refresh-donuts');
    if (sumRefHost) {
      const refMpDone = o.refMining.done + o.refProcessing.done;
      const refMpUndone = o.refMining.undone + o.refProcessing.undone;
      const refMpTotal = o.refMining.total + o.refProcessing.total;
      const sumCatBars = svgHorizontalStackedBars(
        (o.categoryRows || []).map(r => ({
          label: r.label.replace('Refresh Operator — ', 'Refresh ').replace(' (Periode)', ''),
          total: r.total, done: r.done, undone: r.undone
        })),
        { idPrefix: 'escSumOpCat', scale: 'percent', limit: 4, width: 520, labelW: 138, valW: 112, ariaLabel: 'Capaian Kategori HE Done vs Undone' }
      );
      sumRefHost.innerHTML = svgDonutGroup([
        { title: 'Refresh Mining', total: o.refMining.total, done: o.refMining.done, undone: o.refMining.undone, color: CLR.done },
        { title: 'Refresh Processing', total: o.refProcessing.total, done: o.refProcessing.done, undone: o.refProcessing.undone, color: CLR.done },
        { title: 'Refresh Total', sub: 'Mining + Processing', total: refMpTotal, done: refMpDone, undone: refMpUndone, color: CLR.done }
      ]) + `<div class="rounded border border-[#ECE8E0] bg-[#FAF8F4] p-2.5 flex flex-col gap-1.5">
        <div class="flex items-center justify-between text-[11px] font-semibold text-[#2B190B] px-1">
          <span>Capaian per Kategori HE (%)</span>
          <span class="text-[10px] font-medium text-[#6B7280] tabular-nums">Total ${fmtInt(o.catTotals.total)} op</span>
        </div>
        ${sumCatBars}
      </div>`;
    }
    const sumRefFoot = document.getElementById('esc-sum-refresh-foot');
    if (sumRefFoot) {
      sumRefFoot.innerHTML = `<span>Periode ini: <b class="text-on-surface">${fmtInt(o.refInPeriod.done)}</b> refresh selesai</span><span>Training HE: <b class="text-on-surface">${fmtInt(o.trHe.total)}</b> · Assessment HE: <b class="text-on-surface">${fmtInt(o.asHe.total)}</b></span>`;
    }

    // 4A. Top Trainer L&D — Jam Mengajar & Peserta
    const sumTrHost = document.getElementById('esc-sum-trainer-bars');
    if (sumTrHost) {
      const lndList = (tr.lndHoursList || []).slice(0, 6);
      const otherAgg = tr.otherAggregate;
      setTxt('esc-sum-trainer-sub', `Periode ${sc.reportingPeriod} · ${fmtInt(tr.lndAllList.length)} trainer L&D aktif (${fmtHrs(tr.lndHoursTotals.jamMengajar)} jam ajar · ${fmtHrs(tr.lndHoursTotals.jamPeserta)} jam peserta)${otherAgg ? ` + ${fmtInt(otherAgg.count)} Non-L&D` : ''}.`);
      const rows = lndList.concat(otherAgg ? [otherAgg] : []);
      if (!rows.length) {
        sumTrHost.innerHTML = '<p class="py-6 text-center font-body-sm text-on-surface-variant">Belum ada aktivitas trainer tercatat pada periode ini.</p>';
      } else {
        const maxHrs = Math.max(1, ...rows.map(r => Number(r.jamMengajar || 0)));
        sumTrHost.innerHTML = rows.map(t => {
          const isOther = Boolean(t.isOtherAggregate);
          const w = t.jamMengajar > 0 ? Math.max(4, (t.jamMengajar / maxHrs) * 100) : 0;
          const chip = t.avgRating != null ? evalScoreChip(t.avgRating, t.evalCount, true) : '';
          return `<div class="rounded border ${isOther ? 'border-surface-container bg-surface-container-low/60' : 'border-surface-container bg-white'} px-3 py-2 flex flex-col gap-1">
            <div class="flex items-center justify-between gap-2 text-xs">
              <div class="min-w-0 flex items-center gap-1.5">
                <span class="font-semibold text-on-surface truncate" title="${esc(t.name)}">${esc(isOther ? (t.shortName || t.name) : t.name)}</span>
                <span class="text-[10.5px] text-on-surface-variant truncate hidden sm:inline">· ${esc(t.group || '')}</span>
              </div>
              <div class="flex items-center gap-2 shrink-0 tabular-nums text-[11px]">
                <span class="font-bold text-[#8A5F0F]">${fmtHrs(t.jamMengajar)}j</span>
                <span class="text-on-surface-variant">${fmtInt(t.sesi)} sesi · ${fmtInt(t.total)} pes</span>
                ${chip}
              </div>
            </div>
            <div class="h-1.5 rounded bg-surface-container overflow-hidden">
              <div class="h-full rounded" style="width:${w.toFixed(1)}%;background:${isOther ? '#64748B' : CLR.gold}"></div>
            </div>
          </div>`;
        }).join('');
      }
    }

    // 4B. Kualitas Evaluasi Pelatihan & Rating Trainer
    const sumEvalHost = document.getElementById('esc-sum-eval-body');
    if (sumEvalHost) {
      const rated = (tr.ratingList || []).slice();
      const allRated = rated.concat(tr.otherRatingAggregate ? [tr.otherRatingAggregate] : []);
      const avg = tr.ratingOverallAvg;
      const respTot = tr.ratingRespTotal || 0;
      setTxt('esc-sum-eval-sub', avg != null
        ? `Periode ${sc.reportingPeriod} · ${fmtInt(respTot)} responden evaluasi pada ${fmtInt(rated.length)} trainer L&D.`
        : `Periode ${sc.reportingPeriod} · Belum ada data evaluasi pelatihan.`);
      if (avg == null || !allRated.length) {
        sumEvalHost.innerHTML = '<p class="py-6 text-center font-body-sm text-on-surface-variant">Belum ada data evaluasi pelatihan pada periode ini.</p>';
      } else {
        const tierHigh = rated.filter(r => r.avgRating >= 4.5).length;
        const tierMid = rated.filter(r => r.avgRating >= 4.0 && r.avgRating < 4.5).length;
        const tierLow = rated.filter(r => r.avgRating < 4.0).length;
        const topRated = rated.slice(0, 5);
        sumEvalHost.innerHTML = `
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div class="rounded-lg border border-surface-container bg-[#FAF9F5] p-2.5 flex flex-col justify-between">
              <span class="text-[10px] uppercase font-semibold text-on-surface-variant">Weighted Avg</span>
              <span class="text-lg font-extrabold tabular-nums mt-0.5" style="color:${ratingTierColor(avg)}">★ ${avg.toFixed(2)}</span>
              <span class="text-[10.5px] text-on-surface-variant">${fmtInt(respTot)} responden</span>
            </div>
            <div class="rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] p-2.5 flex flex-col justify-between">
              <span class="text-[10px] uppercase font-semibold text-[#065F46]">Sangat Baik (≥4,5)</span>
              <span class="text-lg font-extrabold text-[#15803D] tabular-nums mt-0.5">${fmtInt(tierHigh)}</span>
              <span class="text-[10.5px] text-[#065F46]">trainer L&amp;D</span>
            </div>
            <div class="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-2.5 flex flex-col justify-between">
              <span class="text-[10px] uppercase font-semibold text-[#92400E]">Baik (4,0–4,49)</span>
              <span class="text-lg font-extrabold text-[#B45309] tabular-nums mt-0.5">${fmtInt(tierMid)}</span>
              <span class="text-[10.5px] text-[#92400E]">trainer L&amp;D</span>
            </div>
            <div class="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-2.5 flex flex-col justify-between">
              <span class="text-[10px] uppercase font-semibold text-[#991B1B]">Perhatian (&lt;4,0)</span>
              <span class="text-lg font-extrabold text-[#C83232] tabular-nums mt-0.5">${fmtInt(tierLow)}</span>
              <span class="text-[10.5px] text-[#991B1B]">trainer L&amp;D</span>
            </div>
          </div>
          <div class="flex flex-col gap-1.5">
            ${topRated.map((r, i) => {
              const barW = Math.min(100, Math.max(6, (r.avgRating / 5) * 100));
              const clr = ratingTierColor(r.avgRating);
              return `<div class="flex items-center gap-2 text-xs">
                <span class="w-4 text-[11px] font-mono text-on-surface-variant">${i + 1}.</span>
                <span class="w-36 sm:w-44 truncate font-medium text-on-surface" title="${esc(r.name)}">${esc(r.name)}</span>
                <div class="flex-1 h-2 rounded bg-surface-container overflow-hidden"><div class="h-full rounded" style="width:${barW.toFixed(1)}%;background:${clr}"></div></div>
                <span class="w-24 text-right font-mono text-[11px] font-bold tabular-nums" style="color:${clr}">★ ${r.avgRating.toFixed(2)} <span class="font-normal text-on-surface-variant">(${fmtInt(r.evalCount)})</span></span>
              </div>`;
            }).join('')}
          </div>`;
      }
    }
  }

  window.renderSummaryExecutiveScorecard = renderSummaryExecutiveScorecard;
  window.setExecScorecardMode = function (mode) {
    if (!['week', 'month', 'year', 'all'].includes(mode)) return;
    ESC_STATE.mode = mode;
    ESC_STATE.period = '';
    renderSummaryExecutiveScorecard(window.EXCEL_DATA || {});
  };
  window.setExecScorecardPeriod = function (period) {
    ESC_STATE.period = String(period || '');
    renderSummaryExecutiveScorecard(window.EXCEL_DATA || {});
  };
  window.drilldownExecScorecardMonth = function (monthKey) {
    if (!/^\d{4}-\d{2}$/.test(String(monthKey || ''))) return;
    ESC_STATE.mode = 'month';
    ESC_STATE.period = String(monthKey);
    renderSummaryExecutiveScorecard(window.EXCEL_DATA || {});
  };
  window.drilldownReportMonth = function (monthKey) {
    if (!/^\d{4}-\d{2}$/.test(String(monthKey || ''))) return;
    RPT_STATE.mode = 'month';
    RPT_STATE.period = String(monthKey);
    renderReportDashboard(window.EXCEL_DATA || {});
  };
  window.stepExecScorecardPeriod = function (delta) {
    if (!lastExecScorecard || lastExecScorecard.mode === 'all') return;
    const list = lastExecScorecard.periods || [];
    const idx = list.indexOf(lastExecScorecard.period);
    if (idx === -1) return;
    const nextIdx = idx - Number(delta || 0);
    if (nextIdx >= 0 && nextIdx < list.length) {
      ESC_STATE.period = list[nextIdx];
      renderSummaryExecutiveScorecard(window.EXCEL_DATA || {});
    }
  };
  window.toggleExecScorecardBreakdown = function () {
    ESC_STATE.showBreakdown = !ESC_STATE.showBreakdown;
    renderSummaryExecutiveScorecard(window.EXCEL_DATA || {});
  };
  window.toggleExecScorecardDetails = function () {
    ESC_STATE.showDetailRows = !ESC_STATE.showDetailRows;
    renderSummaryExecutiveScorecard(window.EXCEL_DATA || {});
    const rptPanel = document.getElementById('panel-report');
    if (rptPanel && !rptPanel.classList.contains('hidden') && typeof renderReportDashboard === 'function') {
      renderReportDashboard(window.EXCEL_DATA || {});
    } else {
      syncEscDetailButtons();
    }
  };
  window.copyExecScorecardText = async function (sourceKind) {
    let sc = null;
    if (sourceKind === 'report') {
      if (!lastReportModel) renderReportDashboard(window.EXCEL_DATA || {});
      sc = lastReportModel && lastReportModel.scorecard;
    } else {
      if (!lastExecScorecard) renderSummaryExecutiveScorecard(window.EXCEL_DATA || {});
      sc = lastExecScorecard;
    }
    if (!sc) return;
    const filterLine = (sc.activeFilterTags && sc.activeFilterTags.length)
      ? `Active filters: ${sc.activeFilterTags.join(' | ')}`
      : '';
    const lines = [
      'EXECUTIVE SUMMARY & KPI DASHBOARD — PANI GOLD PROJECT',
      `Reporting period: ${sc.reportingPeriod} | Prepared by: Learning & Development`,
      sc.snapshotHeading,
      ...(filterLine ? [filterLine] : []),
      '',
      `1. TRAINING SESSIONS: ${fmtInt(sc.sessions.trainingDelivered != null ? sc.sessions.trainingDelivered : sc.sessions.delivered)} Training + ${fmtInt(sc.sessions.inductionDelivered || 0)} Induksi (Total: ${fmtInt(sc.sessions.delivered)} | ${sc.sessions.plannedSub})`,
      `2. LEARNING HOURS: ${fmtHrs(sc.learningHours.delivered)} hrs participant (Internal: ${fmtHrs(sc.learningHours.internalHours || 0)} hrs | Non-Internal/Mitra: ${fmtHrs(sc.learningHours.externalHours || 0)} hrs | Teaching: ${fmtHrs(sc.learningHours.teachingHours)} hrs)`,
      `3. EMPLOYEES TRAINED: ${fmtInt(sc.employeesTrained.unique)} unique participants (Internal: ${fmtInt(sc.employeesTrained.internalUnique || 0)} org | Non-Internal/Mitra: ${fmtInt(sc.employeesTrained.externalUnique || 0)} org)`,
      `4. ${sc.mandatoryCompliance.label || 'MANDATORY COMPLIANCE'}: ${sc.mandatoryCompliance.target ? sc.mandatoryCompliance.pct.toFixed(1) + '%' : '—'} Internal (${fmtInt(sc.mandatoryCompliance.done)}/${fmtInt(sc.mandatoryCompliance.target)} targets) | Non-Internal Safety Mand.: ${fmtInt(sc.mandatoryCompliance.externalSafetyDone || 0)}/${fmtInt(sc.mandatoryCompliance.externalSafetyTotal || 0)} selesai`,
      `5. ASSESSMENTS: ${fmtInt(sc.assessments.total)} competency assessments (${fmtInt(sc.assessments.online)} Online + ${fmtInt(sc.assessments.he)} HE/KIMPER | Internal: ${fmtInt(sc.assessments.internalTotal || 0)} | Non-Internal/Mitra: ${fmtInt(sc.assessments.externalTotal || 0)})`,
      `6. ACTIVE INITIATIVES: ${fmtInt(sc.initiatives.count)} ${sc.initiatives.count === 1 ? 'program' : 'programs'} in progress` + (sc.initiatives.list.length ? ` (${sc.initiatives.list.map(x => x.shortName).join(', ')})` : '')
    ];
    const txt = lines.join('\n');
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(txt);
        ok = true;
      }
    } catch (e) {}
    if (!ok) {
      const ta = document.createElement('textarea');
      ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove();
    }
    if (typeof showToastNotification === 'function') {
      showToastNotification(ok ? 'Scorecard KPI berhasil disalin ke clipboard.' : 'Gagal menyalin Scorecard KPI.');
    }
  };
  window.toggleReportScorecardBreakdown = function () {
    RPT_STATE.showScorecardBreakdown = !RPT_STATE.showScorecardBreakdown;
    renderReportDashboard(window.EXCEL_DATA || {});
  };

  window.renderReportDashboard = renderReportDashboard;
  window.__buildReportModel = buildReportModel;
  window.__buildReportExcelXml = buildExcelWorkbookXml;
  window.__buildReportCsv = buildReportCsv;
  window.__buildReportSummaryText = buildSummaryText;

  window.__resetReportPeriodForYearChange = function () {
    RPT_STATE.period = '';
    ESC_STATE.period = '';
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('dash:rendered', function () {
      const sumPanel = document.getElementById('panel-summary');
      if (sumPanel && !sumPanel.classList.contains('hidden')) {
        try { renderSummaryExecutiveScorecard(window.EXCEL_DATA || {}); } catch (e) { console.error('Executive Scorecard gagal dirender:', e); }
      }
    });
  }

  window.setReportMode = function (mode) {
    if (!['week', 'month', 'year', 'all'].includes(mode)) return;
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

  window.setReportHeScoreDim = function (dim) {
    if (!['unit', 'department', 'crew', 'company', 'trainer', 'operator'].includes(dim)) return;
    RPT_STATE.heScoreDim = dim;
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
    RPT_STATE.trainerPerson = 'all';
    renderReportDashboard(window.EXCEL_DATA || {});
  };

  window.setReportTrainerPersonFilter = function (personKey) {
    RPT_STATE.trainerPerson = String(personKey || 'all');
    renderReportDashboard(window.EXCEL_DATA || {});
  };

  window.setReportTrainerHeTypeFilter = function (heTypeVal) {
    const val = String(heTypeVal || 'all');
    if (val === 'all' || val === 'he_only' || val.startsWith('hetype:')) {
      RPT_STATE.trainerHeType = val;
      renderReportDashboard(window.EXCEL_DATA || {});
    }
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

  function renderReportOtherTrainersModalRows() {
    const model = lastReportModel || buildReportModel(window.EXCEL_DATA || {});
    const tr = model && model.trainer ? model.trainer : null;
    const allOther = (tr && tr.otherDetailList) ? tr.otherDetailList : [];
    const searchEl = document.getElementById('rpt-other-tr-search');
    const modeEl = document.getElementById('rpt-other-tr-mode');
    const q = (searchEl ? searchEl.value : '').toLowerCase().trim();
    const mode = modeEl ? modeEl.value : 'all';

    const list = allOther.filter(t => {
      if (mode === 'hours' && !(t.jamMengajar > 0)) return false;
      if (mode === 'rating' && !(t.avgRating != null && t.evalCount > 0)) return false;
      if (!q) return true;
      const hay = `${t.name || ''} ${t.sourcesLabel || ''} ${t.trainingsText || ''} ${t.group || ''}`.toLowerCase();
      return hay.includes(q);
    });

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('rpt-other-tr-subtitle', `Periode ${model.bounds.label} · ${fmtInt(allOther.length)} trainer di luar ${tr && tr.rosterMeta ? tr.rosterMeta.sourceLabel : 'Lnd_Trainer_List'}`);
    setTxt('rpt-other-tr-count', `Menampilkan ${fmtInt(list.length)} dari ${fmtInt(allOther.length)} trainer non-L&D`);

    let sesi = 0, jamMengajar = 0, jamPeserta = 0, total = 0, done = 0, undone = 0, evalSum = 0, evalCount = 0;
    list.forEach(t => {
      sesi += Number(t.sesi || 0);
      jamMengajar += Number(t.jamMengajar || 0);
      jamPeserta += Number(t.jamPeserta || 0);
      total += Number(t.total || 0);
      done += Number(t.done || 0);
      undone += Number(t.undone || 0);
      if (t.avgRating != null && t.evalCount > 0) {
        evalSum += t.avgRating * t.evalCount;
        evalCount += t.evalCount;
      }
    });
    const avgRate = evalCount > 0 ? evalSum / evalCount : null;
    const pctDone = calcPct(done, total);

    const kpiEl = document.getElementById('rpt-other-tr-kpis');
    if (kpiEl) {
      kpiEl.innerHTML = [
        miniTile('Trainer Non-L&D', fmtInt(list.length), `dari ${fmtInt(allOther.length)} total`, 'text-[#334155]'),
        miniTile('Total Sesi', fmtInt(sesi), 'Sesi tercatat'),
        miniTile('Jam Mengajar', fmtHrs(jamMengajar) + ' jam', 'Total durasi sesi', 'text-[#475569]'),
        miniTile('Jam Peserta', fmtHrs(jamPeserta) + ' jam', 'Man-hours Done'),
        miniTile('Peserta Done', fmtInt(done), `${fmtPct(pctDone, total > 0)} dari ${fmtInt(total)}`, 'text-[#15803D]'),
        miniTile('Weighted Avg Score', avgRate != null ? '★ ' + avgRate.toFixed(2) : '—', evalCount ? `${fmtInt(evalCount)} responden` : 'Belum ada eval', 'text-[#475569]')
      ].join('');
    }

    const renderOtherTrainings = t => {
      if (!t.trainings || !t.trainings.length) return '<span class="text-[#9CA3AF]">—</span>';
      return '<div class="flex flex-col divide-y divide-[#EFECE6] min-w-[240px]">' + t.trainings.slice(0, 4).map(item => {
        const meta = !item.evalOnly
          ? `<span class="text-[10.5px] text-[#4B5563] tabular-nums">(${fmtInt(item.total)} peserta${item.hours > 0 ? ' · ' + fmtHrs(item.hours) + 'j' : ''})</span>`
          : '<span class="text-[10.5px] text-[#4B5563]">(evaluasi)</span>';
        const scoreBadge = item.avgScore != null ? evalScoreChip(item.avgScore, item.evalCount, true) : '';
        return `<div class="flex items-center justify-between gap-2 py-0.5"><div class="min-w-0 leading-snug"><span class="font-medium text-[#111827]">${esc(item.label)}</span> ${meta}</div>${scoreBadge}</div>`;
      }).join('') + (t.trainings.length > 4 ? `<div class="text-[10.5px] text-[#64748B] pt-0.5">+${fmtInt(t.trainings.length - 4)} pelatihan lainnya</div>` : '') + '</div>';
    };

    const tbody = document.getElementById('rpt-other-tr-tbody');
    if (tbody) {
      tbody.innerHTML = list.length
        ? list.map((t, i) => `<tr class="align-top hover:bg-[#F8FAFC]">
            <td class="py-2 px-2 text-center tabular-nums font-bold text-[#64748B]">${i + 1}</td>
            <td class="py-2 px-2.5">
              <div class="font-semibold text-[#111827]">${esc(t.name)}</div>
              <div class="text-[10px] text-[#64748B] mt-0.5">${esc(t.sourcesLabel || 'Non-L&D')}</div>
              ${t.heScoreCount > 0 ? `<div class="mt-0.5 inline-block px-1.5 py-0.5 rounded bg-[#EBF7EE] text-[#15803D] font-mono text-[10px] font-semibold">HE Pre ${fmtScore(t.heAvgPre)} → Post ${fmtScore(t.heAvgPost)}</div>` : ''}
            </td>
            <td class="py-2 px-2.5">${renderOtherTrainings(t)}</td>
            <td class="py-2 px-2 text-right tabular-nums">${fmtInt(t.sesi)}</td>
            <td class="py-2 px-2 text-right tabular-nums font-semibold text-[#475569]">${fmtHrs(t.jamMengajar)} j</td>
            <td class="py-2 px-2 text-right tabular-nums text-[#374151]">${fmtHrs(t.jamPeserta)} j</td>
            <td class="py-2 px-2 text-right tabular-nums font-semibold">${fmtInt(t.total)}</td>
            <td class="py-2 px-2 text-right tabular-nums font-semibold text-[#15803D]">${fmtInt(t.done)}</td>
            <td class="py-2 px-2 text-right tabular-nums font-semibold text-[#C83232]">${fmtInt(t.undone)}</td>
            <td class="py-2 px-2 text-right">${pctPill(t.pctDone, t.total > 0)}</td>
            <td class="py-2 px-2.5 text-right">${evalScoreChip(t.avgRating, t.evalCount, false)}</td>
          </tr>`).join('')
        : '<tr><td colspan="11" class="py-8 text-center text-[#6B7280]">Tidak ada trainer non-L&amp;D yang cocok dengan filter/pencarian.</td></tr>';
    }
    const tfoot = document.getElementById('rpt-other-tr-tfoot');
    if (tfoot) {
      tfoot.innerHTML = list.length ? `<tr>
        <td class="py-2 px-2.5" colspan="3">Total Trainer Lainnya (${fmtInt(list.length)} Trainer)</td>
        <td class="py-2 px-2 text-right tabular-nums">${fmtInt(sesi)}</td>
        <td class="py-2 px-2 text-right tabular-nums text-[#475569]">${fmtHrs(jamMengajar)} j</td>
        <td class="py-2 px-2 text-right tabular-nums">${fmtHrs(jamPeserta)} j</td>
        <td class="py-2 px-2 text-right tabular-nums">${fmtInt(total)}</td>
        <td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(done)}</td>
        <td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(undone)}</td>
        <td class="py-2 px-2 text-right tabular-nums">${fmtPct(pctDone, total > 0)}</td>
        <td class="py-2 px-2.5 text-right tabular-nums">${avgRate != null ? '★ ' + avgRate.toFixed(2) + (evalCount ? ' (' + fmtInt(evalCount) + ')' : '') : '—'}</td>
      </tr>` : '';
    }
  }

  window.openReportOtherTrainersModal = function (initialMode) {
    const modal = document.getElementById('rpt-other-trainers-modal');
    if (!modal) return;
    if (!lastReportModel) lastReportModel = buildReportModel(window.EXCEL_DATA || {});
    const searchEl = document.getElementById('rpt-other-tr-search');
    const modeEl = document.getElementById('rpt-other-tr-mode');
    if (searchEl) searchEl.value = '';
    if (modeEl && ['all', 'hours', 'rating'].includes(initialMode)) modeEl.value = initialMode;
    else if (modeEl) modeEl.value = 'all';
    renderReportOtherTrainersModalRows();
    modal.classList.remove('hidden');
  };

  window.closeReportOtherTrainersModal = function () {
    const modal = document.getElementById('rpt-other-trainers-modal');
    if (modal) modal.classList.add('hidden');
  };

  window.filterReportOtherTrainersModal = function () {
    renderReportOtherTrainersModalRows();
  };

  // =========================================================================
  // 6B. MODAL DETAIL TRAINING SESSIONS (TOPIK & DAFTAR SESI UNIK)
  // =========================================================================
  const ESC_SESS_MODAL_STATE = {
    ctx: 'summary',
    view: 'topics',     // 'topics' | 'sessions'
    limit: 150
  };

  function getExecSessionsScorecard() {
    if (ESC_SESS_MODAL_STATE.ctx === 'report') {
      if (!lastReportModel) renderReportDashboard(window.EXCEL_DATA || {});
      return lastReportModel ? lastReportModel.scorecard : null;
    }
    if (!lastExecScorecard) renderSummaryExecutiveScorecard(window.EXCEL_DATA || {});
    return lastExecScorecard;
  }

  function renderExecSessionsModalRows() {
    const sc = getExecSessionsScorecard();
    if (!sc || !sc.sessions) return;
    const allSessions = Array.isArray(sc.sessions.sessionList) ? sc.sessions.sessionList : [];
    const q = (document.getElementById('esc-sess-search')?.value || '').toLowerCase().trim();
    const srcF = document.getElementById('esc-sess-source')?.value || 'all';
    const progF = document.getElementById('esc-sess-program')?.value || 'all';
    const audF = document.getElementById('esc-sess-audience')?.value || 'all';
    const monthEl = document.getElementById('esc-sess-month');
    const monthF = (monthEl && !monthEl.classList.contains('hidden')) ? (monthEl.value || 'all') : 'all';

    const filtered = allSessions.filter(s => {
      if (srcF !== 'all' && s.sourceKey !== srcF) return false;
      if (progF === 'non_induction') { if (s.groupKey === 'induction') return false; }
      else if (progF !== 'all' && s.groupKey !== progF) return false;
      if (audF === 'int_only' && s.audienceKind !== 'int_only') return false;
      if (audF === 'ext_only' && s.audienceKind !== 'ext_only') return false;
      if (audF === 'mixed' && s.audienceKind !== 'mixed') return false;
      if (audF === 'int' && !s.hasInt) return false;
      if (audF === 'ext' && !s.hasExt) return false;
      if (monthF !== 'all' && s.monthKey !== monthF) return false;
      if (!q) return true;
      const hay = `${s.topic} ${s.baseTopic || ''} ${s.unitsLabel || ''} ${s.subProgram} ${s.groupLabel} ${s.trainer} ${s.source} ${s.dateLabel} ${s.iso}`.toLowerCase();
      return hay.includes(q);
    });

    let realCnt = 0, heCnt = 0, logCnt = 0, intOnlyCnt = 0, extOnlyCnt = 0, mixedCnt = 0, totPart = 0, totInt = 0, totExt = 0, totHrs = 0;
    const topicMap = new Map();
    filtered.forEach(s => {
      if (s.sourceKey === 'real') realCnt++;
      else if (s.sourceKey === 'he') heCnt++;
      else logCnt++;
      if (s.audienceKind === 'mixed') mixedCnt++;
      else if (s.audienceKind === 'ext_only') extOnlyCnt++;
      else intOnlyCnt++;
      totPart += s.participants;
      totInt += s.intCount;
      totExt += s.extCount;
      totHrs += s.manHours;

      const tBase = s.baseTopic || s.topic;
      const tk = (s.groupKey || 'other') + '|' + normKey(tBase);
      let t = topicMap.get(tk);
      if (!t) {
        t = {
          topic: tBase,
          groupKey: s.groupKey,
          groupLabel: s.groupLabel,
          subProgram: s.subProgram,
          sessions: 0,
          realCount: 0,
          heCount: 0,
          logCount: 0,
          intOnlySessions: 0,
          extOnlySessions: 0,
          mixedSessions: 0,
          participants: 0,
          intCount: 0,
          extCount: 0,
          manHours: 0,
          trainers: new Set()
        };
        topicMap.set(tk, t);
      }
      t.sessions++;
      if (s.sourceKey === 'real') t.realCount++;
      else if (s.sourceKey === 'he') t.heCount++;
      else t.logCount++;
      if (s.audienceKind === 'mixed') t.mixedSessions++;
      else if (s.audienceKind === 'ext_only') t.extOnlySessions++;
      else t.intOnlySessions++;
      t.participants += s.participants;
      t.intCount += s.intCount;
      t.extCount += s.extCount;
      t.manHours += s.manHours;
      (s.trainersAll && s.trainersAll.length ? s.trainersAll : (s.trainer && s.trainer !== '—' ? [s.trainer] : [])).forEach(trN => t.trainers.add(trN));
    });
    const topicList = Array.from(topicMap.values())
      .map(t => ({ ...t, trainerCount: t.trainers.size, trainers: Array.from(t.trainers) }))
      .sort((a, b) => b.sessions - a.sessions || b.participants - a.participants || a.topic.localeCompare(b.topic, 'id'));

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('esc-sess-modal-sub', `Periode ${sc.reportingPeriod} · ${fmtInt(allSessions.length)} sesi unik (Realisasi/Log: Tgl+Topik · HE: Tgl+Jenis HE+Trainer)`);
    setTxt('esc-sess-modal-count', ESC_SESS_MODAL_STATE.view === 'topics'
      ? `${fmtInt(topicList.length)} topik unik dari ${fmtInt(filtered.length)} sesi`
      : `Menampilkan ${fmtInt(Math.min(ESC_SESS_MODAL_STATE.limit, filtered.length))} dari ${fmtInt(filtered.length)} sesi`);

    const kpiEl = document.getElementById('esc-sess-modal-kpis');
    if (kpiEl) {
      kpiEl.innerHTML = [
        miniTile('Total Sesi Filter', fmtInt(filtered.length), `Real ${fmtInt(realCnt)} · HE ${fmtInt(heCnt)} · Log ${fmtInt(logCnt)}`, 'text-[#1D3B2F]'),
        miniTile('Khusus Internal', fmtInt(intOnlyCnt), 'Hanya peserta Internal', 'text-[#1D3B2F]'),
        miniTile('Khusus Mitra', fmtInt(extOnlyCnt), 'Hanya peserta Mitra', 'text-[#1D4ED8]'),
        miniTile('Sesi Campuran', fmtInt(mixedCnt), 'Internal + Mitra bersama', 'text-[#8A6D2F]'),
        miniTile('Peserta Done', fmtInt(totPart), `Int ${fmtInt(totInt)} · Mitra ${fmtInt(totExt)}`, 'text-[#15803D]'),
        miniTile('Man-Hours', fmtHrs(totHrs) + ' j', `${fmtInt(topicList.length)} topik unik`, 'text-[#8A6D2F]')
      ].join('');
    }

    const tabTopics = document.getElementById('esc-sess-tab-topics');
    const tabSessions = document.getElementById('esc-sess-tab-sessions');
    const isTopics = ESC_SESS_MODAL_STATE.view === 'topics';
    if (tabTopics) { tabTopics.classList.toggle('is-active', isTopics); tabTopics.setAttribute('aria-selected', String(isTopics)); }
    if (tabSessions) { tabSessions.classList.toggle('is-active', !isTopics); tabSessions.setAttribute('aria-selected', String(!isTopics)); }

    const thead = document.getElementById('esc-sess-thead');
    const tbody = document.getElementById('esc-sess-tbody');
    const tfoot = document.getElementById('esc-sess-tfoot');
    const moreWrap = document.getElementById('esc-sess-more-wrap');

    const dotBadge = (grp, lbl) => `<span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#F6F5F0] border border-[#E5E0D4] text-[10.5px] font-semibold text-[#2B190B] whitespace-nowrap"><span class="esc-bd-dot is-${esc(grp)}"></span>${esc(lbl)}</span>`;

    if (isTopics) {
      if (moreWrap) moreWrap.classList.add('hidden');
      if (thead) {
        thead.innerHTML = `<tr>
          <th class="py-2 px-2 w-10 text-center">No</th>
          <th class="py-2 px-2.5">Topik / Materi Pelatihan</th>
          <th class="py-2 px-2.5">Program</th>
          <th class="py-2 px-2.5">Sumber Sesi</th>
          <th class="py-2 px-2 text-right">Jml Sesi</th>
          <th class="py-2 px-2 text-right">Internal</th>
          <th class="py-2 px-2 text-right text-[#1D4ED8]">Mitra</th>
          <th class="py-2 px-2 text-right">Peserta</th>
          <th class="py-2 px-2.5 text-right">Man-Hours</th>
        </tr>`;
      }
      if (tbody) {
        tbody.innerHTML = topicList.length
          ? topicList.map((t, idx) => {
            const srcParts = [];
            if (t.realCount) srcParts.push(`Real ${fmtInt(t.realCount)}`);
            if (t.heCount) srcParts.push(`HE ${fmtInt(t.heCount)}`);
            if (t.logCount) srcParts.push(`Log ${fmtInt(t.logCount)}`);
            const trPreview = t.trainers.length
              ? `${t.trainers.slice(0, 2).join(', ')}${t.trainers.length > 2 ? ` (+${t.trainers.length - 2})` : ''}`
              : '—';
            return `<tr class="hover:bg-[#FAF8F3] cursor-pointer" data-esc-drill-topic="${esc(t.topic)}" data-esc-drill-group="${esc(t.groupKey)}" onclick="drillExecSessionsTopic(this.dataset.escDrillTopic, this.dataset.escDrillGroup)" title="Klik untuk melihat daftar sesi topik ini">
              <td class="py-2 px-2 text-center tabular-nums text-[#6B7280] font-semibold">${idx + 1}</td>
              <td class="py-2 px-2.5">
                <div class="font-semibold text-[#1D3B2F] hover:underline">${esc(t.topic)}</div>
                <div class="text-[10.5px] text-[#6B7280] mt-0.5">${fmtInt(t.trainerCount)} trainer: ${esc(trPreview)}</div>
              </td>
              <td class="py-2 px-2.5">${dotBadge(t.groupKey, t.subProgram)}</td>
              <td class="py-2 px-2.5 text-[11px] text-[#4B5563] tabular-nums">
                <div>${esc(srcParts.join(' · '))}</div>
                <div class="text-[10px] text-[#6B7280]">Kh.Int ${fmtInt(t.intOnlySessions || 0)} · <span class="text-[#1D4ED8]">Mitra ${fmtInt(t.extOnlySessions || 0)}</span> · <span class="text-[#8A6D2F]">Camp ${fmtInt(t.mixedSessions || 0)}</span></div>
              </td>
              <td class="py-2 px-2 text-right tabular-nums font-bold text-[#1D3B2F]">${fmtInt(t.sessions)}</td>
              <td class="py-2 px-2 text-right tabular-nums">${fmtInt(t.intCount)}</td>
              <td class="py-2 px-2 text-right tabular-nums font-semibold text-[#1D4ED8]">${fmtInt(t.extCount)}</td>
              <td class="py-2 px-2 text-right tabular-nums font-semibold">${fmtInt(t.participants)}</td>
              <td class="py-2 px-2.5 text-right tabular-nums">${fmtHrs(t.manHours)} j</td>
            </tr>`;
          }).join('')
          : '<tr><td colspan="9" class="py-8 text-center text-[#6B7280]">Tidak ada topik sesi yang cocok dengan filter.</td></tr>';
      }
      if (tfoot) {
        tfoot.innerHTML = topicList.length ? `<tr>
          <td class="py-2 px-2.5" colspan="4">Total (${fmtInt(topicList.length)} Topik)</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(filtered.length)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(totInt)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#1D4ED8]">${fmtInt(totExt)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(totPart)}</td>
          <td class="py-2 px-2.5 text-right tabular-nums">${fmtHrs(totHrs)} j</td>
        </tr>` : '';
      }
      return;
    }

    const shown = filtered.slice(0, ESC_SESS_MODAL_STATE.limit);
    if (moreWrap) {
      const hasMore = filtered.length > shown.length;
      moreWrap.classList.toggle('hidden', !hasMore);
      const moreBtn = moreWrap.querySelector('button');
      if (moreBtn && hasMore) {
        moreBtn.textContent = `Tampilkan +150 sesi lagi (${fmtInt(filtered.length - shown.length)} tersisa)`;
      }
    }
    if (thead) {
      thead.innerHTML = `<tr>
        <th class="py-2 px-2 w-10 text-center">No</th>
        <th class="py-2 px-2.5 whitespace-nowrap">Tanggal</th>
        <th class="py-2 px-2.5">Topik / Unit</th>
        <th class="py-2 px-2.5">Program</th>
        <th class="py-2 px-2.5">Trainer</th>
        <th class="py-2 px-2.5">Sumber</th>
        <th class="py-2 px-2 text-right">Int</th>
        <th class="py-2 px-2 text-right text-[#1D4ED8]">Mitra</th>
        <th class="py-2 px-2 text-right">Peserta</th>
        <th class="py-2 px-2.5 text-right">Man-Hours</th>
      </tr>`;
    }
    if (tbody) {
      const audBadge = k => k === 'mixed'
        ? '<span class="inline-block px-1.5 py-0.5 rounded bg-[#FDF6E7] border border-[#E5CFA0] text-[#8A6D2F] text-[9.5px] font-semibold">Campuran</span>'
        : (k === 'ext_only'
          ? '<span class="inline-block px-1.5 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-[9.5px] font-semibold">Kh. Mitra</span>'
          : '<span class="inline-block px-1.5 py-0.5 rounded bg-[#ECFDF5] border border-[#BBF7D0] text-[#1D3B2F] text-[9.5px] font-semibold">Kh. Int</span>');
      tbody.innerHTML = shown.length
        ? shown.map((s, idx) => `<tr class="hover:bg-[#FAF8F3]">
            <td class="py-2 px-2 text-center tabular-nums text-[#6B7280]">${idx + 1}</td>
            <td class="py-2 px-2.5 whitespace-nowrap font-medium text-[#1F2937] tabular-nums">${esc(s.dateLabel)}</td>
            <td class="py-2 px-2.5 font-semibold text-[#1D3B2F]">${esc(s.topic)}</td>
            <td class="py-2 px-2.5">${dotBadge(s.groupKey, s.subProgram)}</td>
            <td class="py-2 px-2.5 text-[#374151]">${esc(s.trainer)}</td>
            <td class="py-2 px-2.5 text-[11px] text-[#4B5563] whitespace-nowrap">${esc(s.source)} ${audBadge(s.audienceKind)}</td>
            <td class="py-2 px-2 text-right tabular-nums">${fmtInt(s.intCount)}</td>
            <td class="py-2 px-2 text-right tabular-nums font-semibold text-[#1D4ED8]">${fmtInt(s.extCount)}</td>
            <td class="py-2 px-2 text-right tabular-nums font-semibold">${fmtInt(s.participants)}</td>
            <td class="py-2 px-2.5 text-right tabular-nums">${fmtHrs(s.manHours)} j${s.hours > 0 ? ` <span class="text-[10px] text-[#6B7280]">(${fmtHrs(s.hours)}j)</span>` : ''}</td>
          </tr>`).join('')
        : '<tr><td colspan="10" class="py-8 text-center text-[#6B7280]">Tidak ada sesi yang cocok dengan filter.</td></tr>';
    }
    if (tfoot) {
      tfoot.innerHTML = filtered.length ? `<tr>
        <td class="py-2 px-2.5" colspan="6">Total (${fmtInt(filtered.length)} Sesi Unik)</td>
        <td class="py-2 px-2 text-right tabular-nums">${fmtInt(totInt)}</td>
        <td class="py-2 px-2 text-right tabular-nums text-[#1D4ED8]">${fmtInt(totExt)}</td>
        <td class="py-2 px-2 text-right tabular-nums">${fmtInt(totPart)}</td>
        <td class="py-2 px-2.5 text-right tabular-nums">${fmtHrs(totHrs)} j</td>
      </tr>` : '';
    }
  }

  window.openExecSessionsModal = function (ctx, initialSource, initialProgram, initialMonth) {
    const modal = document.getElementById('esc-sessions-modal');
    if (!modal) return;
    ESC_SESS_MODAL_STATE.ctx = ctx === 'report' ? 'report' : 'summary';
    ESC_SESS_MODAL_STATE.view = 'topics';
    ESC_SESS_MODAL_STATE.limit = 150;
    const sc = getExecSessionsScorecard();
    const searchEl = document.getElementById('esc-sess-search');
    const srcEl = document.getElementById('esc-sess-source');
    const progEl = document.getElementById('esc-sess-program');
    const audEl = document.getElementById('esc-sess-audience');
    const monthEl = document.getElementById('esc-sess-month');
    if (searchEl) searchEl.value = '';
    if (srcEl) srcEl.value = ['all', 'real', 'he', 'log'].includes(initialSource) ? initialSource : 'all';
    if (progEl) progEl.value = ['all', 'non_induction', 'safety', 'induction', 'he', 'other'].includes(initialProgram) ? initialProgram : 'all';
    if (audEl) audEl.value = 'all';
    if (monthEl) {
      if (sc && sc.mode === 'year' && Array.isArray(sc.monthlyBreakdown) && sc.monthlyBreakdown.length) {
        monthEl.innerHTML = '<option value="all">Semua Bulan (' + esc(sc.period) + ')</option>'
          + sc.monthlyBreakdown.map(m => `<option value="${esc(m.monthKey)}">${esc(m.fullLabel)}</option>`).join('');
        monthEl.value = initialMonth && sc.monthlyBreakdown.some(m => m.monthKey === initialMonth) ? initialMonth : 'all';
        monthEl.classList.remove('hidden');
      } else {
        monthEl.value = 'all';
        monthEl.classList.add('hidden');
      }
    }
    renderExecSessionsModalRows();
    modal.classList.remove('hidden');
  };

  window.closeExecSessionsModal = function () {
    const modal = document.getElementById('esc-sessions-modal');
    if (modal) modal.classList.add('hidden');
  };

  window.filterExecSessionsModal = function () {
    ESC_SESS_MODAL_STATE.limit = 150;
    renderExecSessionsModalRows();
  };

  window.setExecSessionsModalView = function (view) {
    if (!['topics', 'sessions'].includes(view)) return;
    ESC_SESS_MODAL_STATE.view = view;
    ESC_SESS_MODAL_STATE.limit = 150;
    renderExecSessionsModalRows();
  };

  window.loadMoreExecSessionsModal = function () {
    ESC_SESS_MODAL_STATE.limit += 150;
    renderExecSessionsModalRows();
  };

  window.drillExecSessionsTopic = function (topicName, groupKey) {
    const searchEl = document.getElementById('esc-sess-search');
    const progEl = document.getElementById('esc-sess-program');
    if (searchEl) searchEl.value = topicName || '';
    if (progEl && ['safety', 'induction', 'he', 'other'].includes(groupKey)) progEl.value = groupKey;
    ESC_SESS_MODAL_STATE.view = 'sessions';
    ESC_SESS_MODAL_STATE.limit = 150;
    renderExecSessionsModalRows();
  };

  // =========================================================================
  // 7. GENERATOR DOKUMEN PDF MULTI-HALAMAN (A4 PORTRAIT · AUTO-FIT)
  // =========================================================================
  function getReportLogoSrc() {
    const imgs = document.querySelectorAll('img[data-gas-asset="logo"], #report-printable-area header img, #app-header img');
    let fallbackSrc = '';
    for (let i = 0; i < imgs.length; i++) {
      const img = imgs[i];
      const attrSrc = (img.getAttribute('src') || '').trim();
      const liveSrc = (img.currentSrc || attrSrc || '').trim();
      if (liveSrc && img.complete && img.naturalWidth > 0) return liveSrc;
      if (!fallbackSrc && liveSrc) fallbackSrc = liveSrc;
    }
    if (fallbackSrc) return fallbackSrc;
    // Hindari 404 path relatif bila berjalan di Google Apps Script sebelum aset terhidrasi
    if (document.querySelector('[data-gas-asset="logo"]')) return '';
    return 'Logo-MGR-Long-default.png';
  }

  function pdfPctPill(pct, hasTotal) {
    if (hasTotal === false) return '<span class="mute">—</span>';
    const cls = pct >= 85 ? 'pdf-pill-ok' : pct >= 65 ? 'pdf-pill-warn' : 'pdf-pill-bad';
    return `<span class="pdf-pill ${cls}">${pct.toFixed(1)}%</span>`;
  }

  function pdfScoreTxt(val) {
    if (val == null || !Number.isFinite(val)) return '<span class="mute">—</span>';
    const cls = val >= 80 ? 'done' : val >= 65 ? 'gold' : 'undone';
    return `<span class="${cls}">${Number(val).toFixed(1)}</span>`;
  }

  function pdfEvalBadge(score, count) {
    if (score == null || !Number.isFinite(score)) return '<span class="mute">—</span>';
    const cls = score >= 4.5 ? 'pdf-pill-ok' : score >= 4.0 ? 'pdf-pill-warn' : 'pdf-pill-bad';
    return `<span class="pdf-pill ${cls}">★ ${score.toFixed(2)}${count ? ` (${fmtInt(count)})` : ''}</span>`;
  }

  function pdfKpiCard(opts) {
    const hasT = Number(opts.total || 0) > 0;
    const pct = calcPct(opts.done, opts.total);
    const doneW = hasT ? Math.min(100, Math.max(0, pct)).toFixed(1) : '0';
    const undoneW = hasT ? Math.max(0, 100 - Number(doneW)).toFixed(1) : '0';
    return `<div class="pdf-kpi-card" style="--kpi-accent:${opts.accent || CLR.gold}">
      <div class="pdf-kpi-top">
        <span class="pdf-kpi-lbl">${esc(opts.label)}</span>
        ${pdfPctPill(pct, hasT)}
      </div>
      <div class="pdf-kpi-top" style="align-items:baseline">
        <span class="pdf-kpi-val">${esc(opts.headline)}</span>
        <span class="pdf-kpi-sub">${esc(opts.subRight || '')}</span>
      </div>
      <div class="pdf-kpi-bar">
        ${hasT ? `<div style="width:${doneW}%;background:${CLR.done}"></div><div style="width:${undoneW}%;background:#E5A5A5"></div>` : ''}
      </div>
      <div class="pdf-kpi-split">
        <span style="color:#15803D;font-weight:600">Done: <b>${fmtInt(opts.done)}</b></span>
        <span style="color:#C83232;font-weight:600">Undone: <b>${fmtInt(opts.undone)}</b></span>
      </div>
      ${opts.foot ? `<div class="pdf-kpi-foot">${esc(opts.foot)}</div>` : ''}
    </div>`;
  }

  function pdfStripCell(label, value, sub, color) {
    return `<div class="pdf-strip-cell">
      <span class="pdf-strip-lbl">${esc(label)}</span>
      <span class="pdf-strip-val"${color ? ` style="color:${color}"` : ''}>${esc(value)}</span>
      ${sub ? `<span class="pdf-strip-sub">${esc(sub)}</span>` : ''}
    </div>`;
  }

  function buildPdfExecBlock(model) {
    const c = model.compliance, o = model.operator, t = model.trainer.allTotals;
    const kpiHtml = `<div class="pdf-kpi-row-6">
      ${pdfKpiCard({
        label: 'Kepatuhan (' + (c.scope === 'safety' ? 'Safety 18' : 'All Int.') + ')',
        headline: fmtPct(c.pct, c.target > 0),
        subRight: c.asOfLabel,
        done: c.done, undone: c.undone, total: c.target, accent: CLR.gold,
        foot: model.mode === 'all' ? `${fmtInt(c.mp)} MP · ${fmtInt(c.target)} target` : `+${fmtInt(c.addedInPeriod)} (${c.deltaPct >= 0 ? '+' : ''}${c.deltaPct.toFixed(1)}%) periode`
      })}
      ${pdfKpiCard({
        label: 'Realisasi Periode',
        headline: `${fmtInt(c.realTotal)} Pes`,
        subRight: `${fmtInt(c.realSessions)} sesi`,
        done: c.realDone, undone: c.realUndone, total: c.realTotal, accent: CLR.done,
        foot: `${fmtInt(c.topicRows.length)} topik · ${fmtHrs(c.realManHours)} jam peserta`
      })}
      ${pdfKpiCard({
        label: 'Refresh Operator',
        headline: fmtPct(o.refAll.pct, o.refAll.total > 0),
        subRight: `${fmtInt(o.refAll.total)} op`,
        done: o.refAll.done, undone: o.refAll.undone, total: o.refAll.total, accent: CLR.primary,
        foot: `Mining ${o.refMining.pct.toFixed(1)}% · Proc ${o.refProcessing.pct.toFixed(1)}%`
      })}
      ${pdfKpiCard({
        label: 'Assessment KIMPER',
        headline: `${fmtInt(o.asHe.total)} Uji`,
        subRight: o.heMode === 'all' ? 'Kumulatif' : 'Periode',
        done: o.asHe.done, undone: o.asHe.undone, total: o.asHe.total, accent: CLR.slate,
        foot: `Tr. HE ${fmtInt(o.trHe.total)} (${fmtHrs(o.trHe.hours)}j) · Kum ${fmtInt(o.asHeCum.total)}`
      })}
      <div class="pdf-kpi-card" style="--kpi-accent:${CLR.gold}">
        <div class="pdf-kpi-top">
          <span class="pdf-kpi-lbl">Aktivitas Trainer</span>
          <span class="pdf-pill" style="background:#F7F3EA;border-color:#E4D6B8;color:#2B190B">${fmtInt(t.activeCount)} Trn</span>
        </div>
        <div class="pdf-kpi-top" style="align-items:baseline">
          <span class="pdf-kpi-val">${fmtHrs(t.jamMengajar)}<span style="font-size:10px;font-weight:500;color:#6B7280"> j ajar</span></span>
          <span class="pdf-kpi-sub">${fmtInt(t.sesi)} sesi</span>
        </div>
        <div class="pdf-kpi-split" style="padding-top:2px;border-top:1px solid #EFECE6">
          <span style="color:#6B7280">Man-Hours</span>
          <b style="color:#2B190B">${fmtHrs(t.jamPeserta)} jam</b>
        </div>
        <div class="pdf-kpi-split">
          <span style="color:#6B7280">Avg Evaluasi</span>
          <b>${t.avgRating != null ? '★ ' + t.avgRating.toFixed(2) + ' (' + fmtInt(t.evalCount) + ')' : '—'}</b>
        </div>
      </div>
      ${pdfKpiCard({
        label: 'Total Peserta Trainer',
        headline: `${fmtInt(t.total)} Pes`,
        subRight: `${fmtInt(t.sesi)} sesi`,
        done: t.done, undone: t.undone, total: t.total, accent: CLR.done,
        foot: `Done ${fmtPct(t.pctDone, t.total > 0)} · Undone ${fmtPct(t.pctUndone, t.total > 0)}`
      })}
    </div>`;

    const insHtml = `<div class="pdf-insights-row">${buildReportInsights(model).map(it => `<div class="pdf-insight" style="--ins-accent:${it.accent}">
      <span class="pdf-insight-k">${esc(it.kicker)}</span>
      <span class="pdf-insight-v">${esc(it.val)}</span>
      <span class="pdf-insight-s">${esc(it.sub)}</span>
    </div>`).join('')}</div>`;

    return kpiHtml + insHtml;
  }

  function buildPdfScorecardBody(model) {
    const sc = model.scorecard;
    if (!sc) return buildPdfExecBlock(model) + buildPdfTrendCard(model);
    const s = sc.sessions, h = sc.learningHours, e = sc.employeesTrained, c = sc.mandatoryCompliance, a = sc.assessments, i = sc.initiatives;
    const shortPdfProg = (key, rawLbl) => { const s = String(rawLbl || ''); return key === 'safety' ? 'Safety' : (key === 'induction' ? 'Induksi' : (key === 'he' ? 'HE' : (/processing/i.test(s) ? 'Processing' : (/\bopp\b/i.test(s) ? 'OPP' : (/\bcdp\b/i.test(s) ? 'CDP' : (/non[-\s]?he/i.test(s) ? 'Non-HE' : (key === 'other' ? 'Lainnya' : s))))))); };
    const renderBd = (rows, fmtRow) => {
      const items = (rows || []).map(r => {
        if (r && r.key === 'induction') return '';
        const res = fmtRow(r);
        if (!res) return '';
        return `<div class="pdf-esc-bd-row"><span class="pdf-esc-bd-name"><span class="esc-bd-dot is-${esc(r.key)}"></span>${esc(shortPdfProg(r.key, res.label || r.label))}</span><span class="pdf-esc-bd-val">${res.valHtml}</span></div>`;
      }).filter(Boolean).join('');
      return items ? `<div class="pdf-esc-bd">${items}</div>` : '';
    };

    const tile = (label, valHtml, sub, splitLeft, splitRight, footTxt, badge, bdHtml) => `
      <div class="pdf-esc-tile">
        <div>
          <div class="pdf-esc-head">
            <span class="pdf-esc-lbl">${esc(label)}</span>
            ${badge ? `<span class="pdf-esc-badge">${esc(badge)}</span>` : ''}
          </div>
          <div class="pdf-esc-val">${valHtml}</div>
          <div class="pdf-esc-sub">${esc(sub)}</div>
          <div class="pdf-esc-split"><span><b>Int:</b> ${esc(splitLeft)}</span><span style="color:#1D4ED8"><b>Mitra:</b> ${esc(splitRight)}</span></div>
          ${footTxt ? `<div style="font-size:8.5px;color:#6B7280;margin-top:2px">${esc(footTxt)}</div>` : ''}
        </div>
        ${bdHtml || ''}
      </div>`;

    const pdfTrnSess = s.trainingDelivered != null ? s.trainingDelivered : Math.max(0, (s.delivered || 0) - (s.inductionDelivered || 0));
    const pdfIndSess = s.inductionDelivered || 0;
    const pdfTrnPlan = s.trainingPlanned != null ? s.trainingPlanned : s.planned;
    const pdfTrnHrs = h.trainingHours != null ? h.trainingHours : Math.max(0, (h.delivered || 0) - (h.inductionHours || 0));
    const pdfTrnIntHrs = h.trainingIntHours != null ? h.trainingIntHours : (h.internalHours || 0);
    const pdfTrnExtHrs = h.trainingExtHours != null ? h.trainingExtHours : (h.externalHours || 0);
    const pdfTrnTeachHrs = h.trainingTeachHours != null ? h.trainingTeachHours : (h.teachingHours || 0);
    const pdfTrnUniq = e.trainingUnique != null ? e.trainingUnique : e.unique;
    const pdfTrnIntUniq = e.trainingIntUnique != null ? e.trainingIntUnique : (e.internalUnique || 0);
    const pdfTrnExtUniq = e.trainingExtUnique != null ? e.trainingExtUnique : (e.externalUnique || 0);
    const pdfTrnAttInt = e.trainingAttInt != null ? e.trainingAttInt : (e.internalAttendances || 0);
    const pdfTrnAttExt = e.trainingAttExt != null ? e.trainingAttExt : (e.externalAttendances || 0);
    const pdfNonIndInits = (i.list || []).filter(x => x.key !== 'induction');
    const pdfInitInt = pdfNonIndInits.reduce((sum, x) => sum + (x.internalCount || 0), 0);
    const pdfInitExt = pdfNonIndInits.reduce((sum, x) => sum + (x.externalCount || 0), 0);
    const sessBadge = pdfTrnPlan > 0 ? `${fmtInt(Math.round((pdfTrnSess / pdfTrnPlan) * 100))}% vs sched` : (s.planned > 0 ? `${fmtInt(Math.round((pdfTrnSess / s.planned) * 100))}% vs sched` : '');
    const sessFoot = [s.trainingMixed ? `Campuran ${fmtInt(s.trainingMixed)}` : '', s.heSessions ? `HE ${fmtInt(s.heSessions)}` : '', s.actSessions ? `Log ${fmtInt(s.actSessions)}` : ''].filter(Boolean).join(' · ');
    const sessBd = renderBd(s.breakdown, r => (r.key === 'other' && !r.total && !r.planned) ? null : ({ valHtml: `${fmtInt(r.total)}` }));

    const hrsBd = renderBd(h.breakdown, r => (r.key === 'other' && !r.total && !r.teachHours) ? null : ({ valHtml: `${fmtHrs(r.total)} j` }));

    const empBd = renderBd(e.breakdown, r => (r.key === 'other' && !r.unique && !r.attDone && !r.logParticipants) ? null : ({ valHtml: r.unique > 0 ? `${fmtInt(r.unique)}` : `+${fmtInt(r.logParticipants)}` }));

    const compBd = renderBd(c.breakdown, r => {
      if (r.key === 'safety') return { valHtml: c.target > 0 ? `${c.pct.toFixed(1)}%` : '—' };
      if (r.key === 'other' && !r.recTotal) return null;
      return { valHtml: r.recTotal > 0 ? `${calcPct(r.recDone, r.recTotal).toFixed(0)}%` : '—' };
    });

    const assBadge = a.evalTotal > 0 ? `Lulus ${a.passPct.toFixed(0)}%` : '';
    const assBd = renderBd(a.breakdown, r => (r.key === 'other' && !r.total) ? null : ({ valHtml: `${fmtInt(r.total)}` }));

    const initDotKey = k => k === 'safety_mandatory' ? 'safety' : (k === 'induction' ? 'induction' : (k === 'he_training' ? 'he' : 'other'));
    const initRows = pdfNonIndInits.map(x => ({ key: initDotKey(x.key), label: x.shortName || x.title, total: (x.internalCount || 0) + (x.externalCount || 0), intCount: x.internalCount || 0, extCount: x.externalCount || 0 }));
    const initBd = renderBd(initRows, r => ({ label: r.label, valHtml: `${fmtInt(r.total)}` }));

    const scGridHtml = `<div class="pdf-esc-grid">
      ${tile('TRAINING SESSIONS', esc(fmtInt(pdfTrnSess)), `${fmtInt(pdfTrnPlan)} planned (non-induksi · jadwal Schedule)`, `Saja ${fmtInt(s.trainingIntOnly != null ? s.trainingIntOnly : (s.internalOnlyDelivered || 0))}`, `Saja ${fmtInt(s.trainingExtOnly != null ? s.trainingExtOnly : (s.externalOnlyDelivered || 0))}`, sessFoot, sessBadge, sessBd)}
      ${tile('LEARNING HOURS', `${esc(fmtHrs(pdfTrnHrs))} <span style="font-size:12px;font-weight:700;color:#526071">hrs</span>`, 'Participant hours (non-induksi)', `${fmtHrs(pdfTrnIntHrs)} j`, `${fmtHrs(pdfTrnExtHrs)} j`, `Jam ajar instruktur: ${fmtHrs(pdfTrnTeachHrs)} hrs`, '', hrsBd)}
      ${tile('EMPLOYEES TRAINED', esc(fmtInt(pdfTrnUniq)), 'Unique participants (non-induksi)', `${fmtInt(pdfTrnIntUniq)} org`, `${fmtInt(pdfTrnExtUniq)} org`, `Hadir: Int ${fmtInt(pdfTrnAttInt)} · Mitra ${fmtInt(pdfTrnAttExt)} (Unik = org berbeda)`, '', empBd)}
      ${tile(c.label || 'MANDATORY COMPLIANCE', c.target > 0 ? `${c.pct.toFixed(1)}%` : '—', c.subLabel || 'Overall completion rate', c.target > 0 ? `${fmtInt(c.done)}/${fmtInt(c.target)} JCS` : '—', `${fmtInt(c.externalSafetyDone || 0)}/${fmtInt(c.externalSafetyTotal || 0)} Safety`, c.addedInPeriod > 0 && sc.mode !== 'all' ? `+${fmtInt(c.addedInPeriod)} penyelesaian wajib periode ini` : '', c.asOfLabel, compBd)}
      ${tile('ASSESSMENTS', esc(fmtInt(a.total)), 'Competency assessments', `${fmtInt(a.internalTotal || 0)} (${fmtInt(a.internalPass || 0)} lulus)`, `${fmtInt(a.externalTotal || 0)} (${fmtInt(a.externalPass || 0)} lulus)`, `${fmtInt(a.online)} Online · ${fmtInt(a.he)} HE / KIMPER`, assBadge, assBd)}
      ${tile('ACTIVE INITIATIVES', `${fmtInt(pdfNonIndInits.length)} ${pdfNonIndInits.length === 1 ? 'program' : 'programs'}`, `${fmtInt(pdfNonIndInits.length)} programs in progress`, `${fmtInt(pdfInitInt)} pst`, `${fmtInt(pdfInitExt)} pst`, '', '', initBd)}
    </div>`;

    const pdfIndSessBd = (s.breakdown || []).find(r => r.key === 'induction') || {};
    const pdfIndEmpBd = (e.breakdown || []).find(r => r.key === 'induction') || {};
    const pdfIndHrsBd = (h.breakdown || []).find(r => r.key === 'induction') || {};
    const pdfIndCompBd = (c.breakdown || []).find(r => r.key === 'induction') || {};
    const pdfIndPct = (pdfIndCompBd.recTotal || 0) > 0 ? calcPct(pdfIndCompBd.recDone, pdfIndCompBd.recTotal).toFixed(0) + '%' : '—';
    const pdfIndTopics = (Array.isArray(s.topicSummary) ? s.topicSummary : []).filter(t => t.groupKey === 'induction')
      .slice(0, 6).map(t => `${t.topic} (${fmtInt(t.sessions)}s · ${fmtInt(t.participants)})`).join(' · ');
    const pdfIndStripHtml = `<div style="background:#F3FCF7;border:1px solid #B7E4CC;border-left:3.5px solid #15803D;border-radius:5px;padding:6px 9px;display:flex;flex-direction:column;gap:3px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <span style="font-size:9.5px;font-weight:700;color:#065F46;text-transform:uppercase;letter-spacing:.04em">● INDUKSI (Site, OHSE, HR &amp; Spesifik Area) — Terpisah dari Training &amp; Safety Mandatory</span>
        <span style="font-size:9px;font-weight:700;color:#14532D;background:#DCFCE7;border:1px solid #86EFAC;border-radius:3px;padding:1px 6px;font-variant-numeric:tabular-nums">${esc(fmtInt(pdfIndSess))} sesi · ${esc(fmtInt(e.inductionUnique || 0))} org · ${esc(fmtHrs(pdfIndHrsBd.total || 0))} j · ${esc(pdfIndPct)}</span>
      </div>
      <div style="display:flex;justify-content:space-between;gap:10px;font-size:8.3px;color:#374151;font-variant-numeric:tabular-nums">
        <span>Kh. Int ${esc(fmtInt(pdfIndSessBd.intOnly || 0))} · Mitra ${esc(fmtInt(pdfIndSessBd.extOnly || 0))} · Camp ${esc(fmtInt(pdfIndSessBd.mixed || 0))} | Unik: Int ${esc(fmtInt(pdfIndEmpBd.intUnique || 0))} · Mitra ${esc(fmtInt(pdfIndEmpBd.extUnique || 0))} | Selesai ${esc(fmtInt(pdfIndCompBd.recDone || 0))}/${esc(fmtInt(pdfIndCompBd.recTotal || 0))}</span>
        <span style="color:#065F46;font-weight:600">${esc(pdfIndTopics || 'Tidak ada sesi Induksi pada periode ini')}</span>
      </div>
    </div>`;

    const insHtml = `<div class="pdf-insights-row">${buildReportInsights(model).map(it => `<div class="pdf-insight" style="--ins-accent:${it.accent}">
      <span class="pdf-insight-k">${esc(it.kicker)}</span>
      <span class="pdf-insight-v">${esc(it.val)}</span>
      <span class="pdf-insight-s">${esc(it.sub)}</span>
    </div>`).join('')}</div>`;

    return scGridHtml + pdfIndStripHtml + insHtml + buildPdfTrendCard(model);
  }

  function buildPdfYearlyMonthlyBody(model) {
    const sc = model.scorecard;
    if (!sc || sc.mode !== 'year' || !Array.isArray(sc.monthlyBreakdown) || !sc.monthlyBreakdown.length) return '';
    const rowsHtml = sc.monthlyBreakdown.map(m => {
      const g = m.all || {};
      const compTxt = m.jcsPct != null && m.jcsTarget > 0
        ? `${m.jcsPct.toFixed(1)}% (${fmtInt(m.jcsDone)}/${fmtInt(m.jcsTarget)})${m.jcsAdded > 0 ? ` +${fmtInt(m.jcsAdded)}` : ''}`
        : '—';
      const assTxt = g.assessTotal > 0
        ? `${fmtInt(g.assessTotal)}${g.assessEval > 0 ? ` (${calcPct(g.assessPass, g.assessEval).toFixed(0)}%)` : ''}`
        : '0';
      return `<tr${m.isFuture ? ' style="opacity:.55"' : ''}>
        <td style="font-weight:700">${esc(m.fullLabel)}</td>
        <td class="num"><b>${fmtInt(g.sessions || 0)}</b> <span class="mute">(Kh.Int ${fmtInt(g.sessionsIntOnly || 0)} · Mtr ${fmtInt(g.sessionsExtOnly || 0)} · Camp ${fmtInt(g.sessionsMixed || 0)})</span></td>
        <td class="num"><b>${fmtHrs(g.manHours || 0)}j</b> <span class="mute">(Int ${fmtHrs(g.intHours || 0)} · Mtr ${fmtHrs(g.extHours || 0)})</span></td>
        <td class="num"><b>${fmtInt(g.unique || 0)}</b> <span class="mute">(Hadir ${fmtInt(g.attDone || 0)})</span></td>
        <td class="num">${esc(compTxt)}</td>
        <td class="num">${esc(assTxt)}</td>
        <td class="num">${g.initiativesCount > 0 ? `${fmtInt(g.initiativesCount)} prog` : '—'}</td>
      </tr>`;
    }).join('');
    return `<div class="pdf-sec-banner">
        <div>
          <div class="pdf-sec-banner-title">Breakdown Kinerja Bulanan — Tahun ${esc(sc.period)} (Jan – Des)</div>
          <div class="pdf-sec-banner-sub">Rincian sesi, jam belajar, peserta unik, progres kepatuhan JCS per akhir bulan, asesmen &amp; program aktif</div>
        </div>
        <span class="pdf-sec-banner-badge">Tahun ${esc(sc.period)}</span>
      </div>
      <div class="pdf-card">
        <div class="pdf-tbl-wrap">
          <table class="pdf-tbl">
            <thead><tr>
              <th>Bulan</th>
              <th class="num">Training Sessions</th>
              <th class="num">Learning Hours (Man-Hours)</th>
              <th class="num">Employees Trained</th>
              <th class="num">Mandatory Compliance (JCS Int)</th>
              <th class="num">Assessments</th>
              <th class="num">Program Aktif</th>
            </tr></thead>
            <tbody>${rowsHtml}</tbody>
            <tfoot><tr>
              <td>Total / Akhir ${esc(sc.period)}</td>
              <td class="num">${fmtInt(sc.sessions.delivered)} sesi (Kh.Int ${fmtInt(sc.sessions.internalOnlyDelivered || 0)} · Mtr ${fmtInt(sc.sessions.externalOnlyDelivered || 0)} · Camp ${fmtInt(sc.sessions.mixedDelivered || 0)})</td>
              <td class="num">${fmtHrs(sc.learningHours.manHours || 0)}j (Ajar ${fmtHrs(sc.learningHours.teachingHours || 0)}j)</td>
              <td class="num">${fmtInt(sc.employeesTrained.unique)} org unik (Hadir ${fmtInt(sc.employeesTrained.totalAttendances || 0)})</td>
              <td class="num">${sc.mandatoryCompliance.target > 0 ? `${sc.mandatoryCompliance.pct.toFixed(1)}% (${fmtInt(sc.mandatoryCompliance.done)}/${fmtInt(sc.mandatoryCompliance.target)})` : '—'}</td>
              <td class="num">${fmtInt(sc.assessments.total)} (${sc.assessments.evalTotal > 0 ? sc.assessments.passPct.toFixed(0) + '% lulus' : '—'})</td>
              <td class="num">${fmtInt(sc.initiatives.count)} program</td>
            </tr></tfoot>
          </table>
        </div>
      </div>`;
  }

  function buildPdfTrendCard(model) {
    const trendTitle = model.mode === 'week'
      ? 'Tren Harian Peserta Pelatihan (Senin – Minggu)'
      : model.mode === 'month'
        ? 'Tren Mingguan Peserta Pelatihan (Pekan 1 – 5)'
        : 'Tren Bulanan Peserta Pelatihan (12 Bulan Terakhir)';
    const sub = `Total: ${fmtInt(model.combinedParticipants.total)} peserta · Done ${fmtInt(model.combinedParticipants.done)} (${fmtPct(model.combinedParticipants.pct, model.combinedParticipants.total > 0)}) · Undone ${fmtInt(model.combinedParticipants.undone)}`;
    return `<div class="pdf-card">
      <div class="pdf-card-head">
        <div>
          <div class="pdf-card-title">${esc(trendTitle)}</div>
          <div class="pdf-card-sub">${esc(sub)}</div>
        </div>
        <div class="pdf-legend">
          <span class="pdf-lg"><span class="pdf-lg-dot" style="background:#15803D"></span>Done</span>
          <span class="pdf-lg"><span class="pdf-lg-dot" style="background:#C83232"></span>Undone</span>
        </div>
      </div>
      <div class="pdf-svg-wrap">${svgTrendStackedColumns(model.trendBuckets, model.mode, { idPrefix: 'pdfTrd', width: 820, height: 170, mt: 24, mb: 28 })}</div>
    </div>`;
  }

  function buildPdfDailyTimelinePages(model) {
    const dt = model.dailyTimeline;
    if (!dt || !dt.months || !dt.months.length || !window.LndDailyTimeline) return [];
    const focusMonth = dt.months.find(x => x.monthKey === dt.defaultMonthKey) || dt.months[dt.months.length - 1];
    if (!focusMonth || !focusMonth.activeDayCount) return [];
    const svgHtml = typeof window.LndDailyTimeline.renderStaticSvg === 'function'
      ? window.LndDailyTimeline.renderStaticSvg(dt, focusMonth.monthKey, {
          width: 920,
          plotHeight: 148,
          ariaLabel: `PDF Grafik Timeline Harian ${focusMonth.fullLabel}`
        })
      : '';
    const tblHtml = typeof window.LndDailyTimeline.renderDailyRecapTableHtml === 'function'
      ? window.LndDailyTimeline.renderDailyRecapTableHtml(dt, focusMonth.monthKey, { tableClass: 'pdf-tbl' })
      : '';
    const chartCard = svgHtml ? `
      <div class="pdf-card">
        <div class="pdf-card-head">
          <div>
            <div class="pdf-card-title">Grafik Timeline Harian — Jumlah Peserta &amp; Sesi per Hari (${esc(focusMonth.fullLabel)})</div>
            <div class="pdf-card-sub">Fokus bulan ${focusMonth.isCurrentMonth ? 'berjalan' : 'terpilih'} · Tanpa pemisahan Done/Undone · Total ${fmtInt(focusMonth.activeDayCount)} hari aktif</div>
          </div>
          <div class="pdf-legend">
            <span class="pdf-lg"><span class="pdf-lg-dot" style="background:#1D3B2F"></span>Jumlah Peserta</span>
            <span class="pdf-lg"><span class="pdf-lg-dot" style="background:#F8ECD0;border:1px solid #B8862D"></span>Jumlah Sesi/Hari (Ns)</span>
          </div>
        </div>
        <div class="pdf-svg-wrap">${svgHtml}</div>
      </div>` : '';
    const tblCard = tblHtml ? `
      <div class="pdf-card">
        <div class="pdf-card-head">
          <div>
            <div class="pdf-card-title">Rekap Data Harian (${esc(focusMonth.fullLabel)})</div>
            <div class="pdf-card-sub">Seluruh data harian lintas bulan tersedia pada sheet "Timeline Harian" di ekspor Excel</div>
          </div>
        </div>
        <div class="pdf-tbl-wrap">${tblHtml}</div>
      </div>` : '';
    return [{
      isHero: false,
      tag: `Timeline Harian (${focusMonth.shortLabel})`,
      widths: [800, 880, 960, 1040],
      bodyHtml: `
        <div class="pdf-sec-banner">
          <div>
            <div class="pdf-sec-banner-title">Timeline Harian — Jumlah Peserta &amp; Sesi per Hari (${esc(focusMonth.fullLabel)})</div>
            <div class="pdf-sec-banner-sub">${fmtInt(focusMonth.activeDayCount)} hari aktif · ${fmtInt(focusMonth.sessions)} sesi · ${fmtInt(focusMonth.total)} peserta${focusMonth.hours > 0 ? ' · ' + fmtHrs(focusMonth.hours) + ' jam belajar' : ''}</div>
          </div>
          <span class="pdf-sec-banner-badge">${esc(focusMonth.fullLabel)}${focusMonth.isCurrentMonth ? ' · Berjalan' : ''}</span>
        </div>
        ${chartCard}
        ${tblCard}`
    }];
  }

  function buildPdfWeeklyTimelinePages(model) {
    const tl = model.weeklyTimeline;
    if (!tl || !tl.weeks || !tl.weeks.length || !window.LndWeeklyTimeline) return [];
    const sub = window.LndWeeklyTimeline.summaryText(tl);
    const svgHtml = window.LndWeeklyTimeline.renderSvg(tl, {
      pdf: true,
      width: tl.weeks.length <= 65 ? 920 : 1240,
      plotHeight: 155,
      ariaLabel: 'PDF Timeline Lengkap Per Minggu (Minggu · Bulan · Tahun)'
    });
    const allMonths = Array.isArray(tl.months) ? tl.months : [];
    const firstChunkSize = 24;
    const nextChunkSize = 36;
    const chunks = [];
    if (allMonths.length <= firstChunkSize) {
      chunks.push(allMonths);
    } else {
      chunks.push(allMonths.slice(0, firstChunkSize));
      for (let i = firstChunkSize; i < allMonths.length; i += nextChunkSize) {
        chunks.push(allMonths.slice(i, i + nextChunkSize));
      }
    }
    const rangeTxt = arr => {
      if (!arr || !arr.length) return '';
      const a = arr[0], b = arr[arr.length - 1];
      return `${a.shortLabel} ${a.year} – ${b.shortLabel} ${b.year}`;
    };

    const out = [];
    chunks.forEach((chunk, ci) => {
      const isFirst = ci === 0;
      const isLast = ci === chunks.length - 1;
      const matrixHtml = window.LndWeeklyTimeline.renderRecapMatrixHtml(tl, {
        tableClass: 'pdf-tbl',
        months: chunk,
        showFooter: isLast
      });
      const chunkLbl = chunks.length > 1 ? ` (${rangeTxt(chunk)} · Bag. ${ci + 1}/${chunks.length})` : '';
      const chartPart = isFirst ? `
      <div class="pdf-sec-banner">
        <div>
          <div class="pdf-sec-banner-title">Timeline Lengkap Per Minggu — Kelompok Minggu · Bulan · Tahun</div>
          <div class="pdf-sec-banner-sub">${esc(sub)}</div>
        </div>
        <span class="pdf-sec-banner-badge">${esc(tl.rangeLabel)}</span>
      </div>
      <div class="pdf-card">
        <div class="pdf-card-head">
          <div>
            <div class="pdf-card-title">Grafik Timeline Mingguan Lengkap (Dikelompokkan: Minggu · Bulan · Tahun)</div>
            <div class="pdf-card-sub">Gabungan Realisasi Training, Instruktur HE &amp; Log Aktivitas · Sorotan emas menandai periode laporan aktif (${esc(model.bounds.label)})</div>
          </div>
          <div class="pdf-legend">
            <span class="pdf-lg"><span class="pdf-lg-dot" style="background:#1D3B2F"></span>Jumlah Peserta</span>
            <span class="pdf-lg"><span class="pdf-lg-dot" style="background:#F8ECD0;border:1px solid #B8862D"></span>Periode Aktif</span>
          </div>
        </div>
        <div class="pdf-svg-wrap">${svgHtml}</div>
      </div>` : `
      <div class="pdf-sec-banner">
        <div>
          <div class="pdf-sec-banner-title">Lanjutan Rekap Matriks Mingguan (W1–W5)${esc(chunkLbl)}</div>
          <div class="pdf-sec-banner-sub">${esc(sub)}</div>
        </div>
        <span class="pdf-sec-banner-badge">${esc(rangeTxt(chunk))}</span>
      </div>`;

      out.push({
        isHero: false,
        tag: isFirst
          ? `Timeline Lengkap Per Minggu${chunks.length > 1 ? ` (Bag. 1/${chunks.length})` : ' (Minggu · Bulan · Tahun)'}`
          : `Rekap Matriks Mingguan (Bag. ${ci + 1}/${chunks.length})`,
        bodyHtml: `${chartPart}
      <div class="pdf-card">
        <div class="pdf-card-head">
          <div>
            <div class="pdf-card-title">Rekap Matriks Mingguan (W1–W5) per Bulan &amp; Tahun${esc(chunkLbl)}</div>
            <div class="pdf-card-sub">W1: Tgl 1–7 · W2: Tgl 8–14 · W3: Tgl 15–21 · W4: Tgl 22–28 · W5: Tgl 29–Akhir Bulan</div>
          </div>
        </div>
        <div class="pdf-tbl-wrap">${matrixHtml}</div>
      </div>`,
        widths: [760, 840, 920, 1000]
      });
    });
    return out;
  }

  function buildPdfComplianceMainBody(model) {
    const c = model.compliance;
    const badgeTxt = `Kepatuhan ${fmtPct(c.pct, c.target > 0)} · Realisasi ${fmtPct(c.realPct, c.realTotal > 0)}`;

    const donutHtml = svgDonutGroup([
      { title: 'Kepatuhan Matriks', sub: c.asOfLabel, unit: 'target', total: c.target, done: c.done, undone: c.undone, color: CLR.done }
    ], { pdf: true });

    const deptChartHtml = svgHorizontalStackedBars(
      c.deptRows.filter(d => d.target > 0).map(d => ({ label: d.name, total: d.target, done: d.done, undone: d.undone })),
      { idPrefix: 'pdfCD', scale: 'percent', targetLine: 85, limit: 22, rowH: 18, width: 540, labelW: 136, valW: 112, fontSize: 9.8, valFontSize: 9.5, maxLabelChars: 21, noClick: true, ariaLabel: 'PDF Kepatuhan Dept', emptyText: 'Data kepatuhan departemen belum tersedia.' }
    );

    const deptRowsHtml = c.deptRows.length
      ? c.deptRows.map((d, idx) => `<tr>
          <td class="ctr mute">${idx + 1}</td>
          <td style="font-weight:600">${esc(d.name)}</td>
          <td class="num mute">${fmtInt(d.mp)}</td>
          <td class="num">${fmtInt(d.target)}</td>
          <td class="num done">${fmtInt(d.done)}</td>
          <td class="num undone">${fmtInt(d.undone)}</td>
          <td class="num">${pdfPctPill(d.pct, d.target > 0)}</td>
        </tr>`).join('')
      : '<tr><td colspan="7" class="ctr mute">Belum ada data kepatuhan departemen.</td></tr>';

    const pdfCumKey = c.scope === 'all' ? 'all' : 'safety';
    const pdfCumSrc = window.TRAINING_MATRIX_TREND && window.TRAINING_MATRIX_TREND[pdfCumKey];
    const pdfCumSvg = (pdfCumSrc && typeof window.renderLndCumulativeTrendSvg === 'function')
      ? window.renderLndCumulativeTrendSvg(pdfCumSrc, { idPrefix: 'pdfCumTr', width: 920, height: 190, decimals: 2, color: '#3B6694', ariaLabel: 'PDF Completion Trend Kumulatif' })
      : '';
    const pdfCumData = (pdfCumSrc && typeof window.buildLndCumulativeTrendData === 'function')
      ? window.buildLndCumulativeTrendData(pdfCumSrc, { maxPoints: 24 })
      : null;
    const pdfCumCard = pdfCumSvg ? `
      <div class="pdf-card">
        <div class="pdf-card-head">
          <div>
            <div class="pdf-card-title">${pdfCumKey === 'safety' ? 'Safety Mandatory' : 'All Internal Matrix'} Completion Trend (Cumulative %)</div>
            <div class="pdf-card-sub">${pdfCumData ? `${fmtInt(pdfCumData.last.count)} dari ${fmtInt(pdfCumData.target)} target • ${pdfCumData.last.pct.toFixed(2)}% per ${pdfCumData.last.date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}` : ''}</div>
          </div>
          <div class="pdf-legend"><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#3B6694"></span>Completion % (2 desimal)</span></div>
        </div>
        <div class="pdf-svg-wrap">${pdfCumSvg}</div>
      </div>` : '';

    return `
      <div class="pdf-sec-banner">
        <div>
          <div class="pdf-sec-banner-title">01A · Kepatuhan Pelatihan — Matriks Wajib JCS &amp; Departemen Internal</div>
          <div class="pdf-sec-banner-sub">${esc(c.scopeLabel)} (${esc(c.asOfLabel)}) · ${fmtInt(c.mp)} personel internal · Periode ${esc(model.bounds.label)}</div>
        </div>
        <span class="pdf-sec-banner-badge">${esc(badgeTxt)}</span>
      </div>
      <div class="pdf-strip pdf-strip-5">
        ${pdfStripCell('Target Wajib Matriks', fmtInt(c.target), `${fmtInt(c.mp)} personel · ${c.asOfLabel}`)}
        ${pdfStripCell('Matriks Done', fmtInt(c.done), fmtPct(c.pct, c.target > 0) + ' tercapai', '#15803D')}
        ${pdfStripCell('Matriks Undone', fmtInt(c.undone), fmtPct(c.target > 0 ? 100 - c.pct : 0, c.target > 0) + ' belum mengambil', '#C83232')}
        ${pdfStripCell('Tambahan Periode', '+' + fmtInt(c.addedInPeriod), model.mode === 'all' ? 'Total bertanggal' : `${c.deltaPct >= 0 ? '+' : ''}${c.deltaPct.toFixed(1)}% di periode`, '#8A5F0F')}
        ${pdfStripCell('Realisasi Periode', `${fmtInt(c.realDone)} / ${fmtInt(c.realUndone)}`, `${fmtPct(c.realPct, c.realTotal > 0)} dari ${fmtInt(c.realTotal)} peserta`)}
      </div>
      <div class="pdf-grid-12">
        <div class="pdf-col-4">
          <div class="pdf-card" style="height:100%">
            <div class="pdf-card-head">
              <div><div class="pdf-card-title">Proporsi Done vs Undone (%)</div><div class="pdf-card-sub">Kepatuhan Matriks Wajib</div></div>
            </div>
            ${donutHtml}
          </div>
        </div>
        <div class="pdf-col-8">
          <div class="pdf-card" style="height:100%">
            <div class="pdf-card-head">
              <div><div class="pdf-card-title">Kepatuhan per Departemen (%)</div><div class="pdf-card-sub">Garis putus emas = Target 85%</div></div>
              <div class="pdf-legend"><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#15803D"></span>Done</span><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#C83232"></span>Undone</span></div>
            </div>
            <div class="pdf-svg-wrap">${deptChartHtml}</div>
          </div>
        </div>
      </div>
      ${pdfCumCard}
      <div class="pdf-card">
        <div class="pdf-card-head">
          <div class="pdf-card-title">Tabel Lengkap Kepatuhan per Departemen (Matriks JCS Internal)</div>
          <div class="pdf-card-sub">${fmtInt(c.deptRows.length)} departemen · ${c.asOfLabel}</div>
        </div>
        <div class="pdf-tbl-wrap">
          <table class="pdf-tbl">
            <thead><tr><th class="ctr" style="width:24px">No</th><th>Departemen</th><th class="num">MP</th><th class="num">Target Wajib</th><th class="num">Done</th><th class="num">Undone</th><th class="num">% Done</th></tr></thead>
            <tbody>${deptRowsHtml}</tbody>
            ${c.deptRows.length ? `<tfoot><tr><td colspan="2">Total Seluruh Departemen</td><td class="num">${fmtInt(c.mp)}</td><td class="num">${fmtInt(c.target)}</td><td class="num done">${fmtInt(c.done)}</td><td class="num undone">${fmtInt(c.undone)}</td><td class="num">${fmtPct(c.pct, c.target > 0)}</td></tr></tfoot>` : ''}
          </table>
        </div>
      </div>`;
  }

  function buildPdfComplianceSafetyIndBody(model) {
    const c = model.compliance;
    const scopes = c.programScopes || [];
    const sm = scopes.find(s => s.key === 'safety_mandatory');
    const jMods = sm && Array.isArray(sm.jcsModules) ? sm.jcsModules : [];
    const jSum = (sm && sm.jcsSummary) || { target: c.target, done: c.done, undone: c.undone, pct: c.pct, mp: c.mp, asOfLabel: c.asOfLabel };
    const extraSafety = sm && Array.isArray(sm.extraRealTopics) ? sm.extraRealTopics : [];

    const modRowsHtml = jMods.length
      ? jMods.map((m, idx) => `<tr>
          <td class="ctr mute">${idx + 1}</td>
          <td>${m.code && m.code !== '-' ? `<span class="pdf-chip" style="font-family:monospace">${esc(m.code)}</span>` : ''}<b>${esc(m.title)}</b></td>
          <td class="num">${fmtInt(m.sessions || 0)}</td>
          <td class="num">${fmtHrs(m.hours || 0)}j</td>
          <td class="num">${m.mapped ? fmtInt(m.target) : '—'}</td>
          <td class="num done">${m.mapped ? fmtInt(m.done) : '—'}</td>
          <td class="num undone">${m.mapped ? fmtInt(m.undone) : '—'}</td>
          <td class="num">${pdfPctPill(m.pct, m.mapped && m.target > 0)}</td>
        </tr>`).join('')
      : '<tr><td colspan="8" class="ctr mute">Menunggu data 18 modul Safety Mandatory (JCS Internal).</td></tr>';

    const totSesi = jMods.reduce((a, m) => a + (m.sessions || 0), 0);
    const totHrs = jMods.reduce((a, m) => a + (m.hours || 0), 0);
    const totTgt = jMods.reduce((a, m) => a + (m.target || 0), 0);
    const totDn = jMods.reduce((a, m) => a + (m.done || 0), 0);
    const totUn = jMods.reduce((a, m) => a + (m.undone || 0), 0);

    const extraSafetyHtml = extraSafety.length
      ? `<div style="margin-top:4px;font-size:9px;color:#57534E;line-height:1.3"><strong>Topik Safety Realisasi Lainnya:</strong> ${extraSafety.slice(0, 8).map(t => `<span class="pdf-chip">${esc(t.label)} (${fmtInt(t.count)})</span>`).join('')}${extraSafety.length > 8 ? ` <span class="gold">+${fmtInt(extraSafety.length - 8)} topik lainnya</span>` : ''}</div>`
      : '';

    const ind = scopes.find(s => s.key === 'induction');
    const indTopics = ind && ind.topicDetail ? ind.topicDetail : [];
    const indDepts = ind && ind.deptDetail ? ind.deptDetail.slice(0, 12) : [];
    const indDeptChips = indDepts.length
      ? `<div style="margin-top:4px;font-size:9px;color:#57534E;line-height:1.3"><strong>Departemen Peserta Induksi (${fmtInt(ind.deptDetail.length)} dept):</strong> ${indDepts.map(d => `<span class="pdf-chip">${esc(d.name)} (${fmtInt(d.done)}/${fmtInt(d.total)})</span>`).join('')}${ind.deptDetail.length > 12 ? ` <span class="gold">+${fmtInt(ind.deptDetail.length - 12)} dept</span>` : ''}</div>`
      : '';

    const indHtml = ind ? `<div class="pdf-card">
      <div class="pdf-card-head">
        <div class="pdf-card-title">Detail Induksi (Induction) — ${fmtInt(ind.total)} Peserta (${fmtInt(ind.uniquePeople || 0)} Org Unik · ${fmtHrs(ind.hours)}j)</div>
        <div class="pdf-card-sub">Internal ${fmtInt(ind.internalCount || 0)} · Mitra ${fmtInt(ind.externalCount || 0)}</div>
      </div>
      <div class="pdf-tbl-wrap">
        <table class="pdf-tbl">
          <thead><tr><th>Topik Induksi</th><th class="num">Sesi</th><th class="num">Orang</th><th class="num">Peserta</th><th class="num">Done</th><th class="num">Und</th><th class="num">%</th><th class="num">Jam</th></tr></thead>
          <tbody>${indTopics.length ? indTopics.slice(0, 12).map(tp => `<tr><td style="font-weight:600">${esc(tp.label)}</td><td class="num">${fmtInt(tp.sessions || 0)}</td><td class="num">${fmtInt(tp.people || 0)}</td><td class="num">${fmtInt(tp.total)}</td><td class="num done">${fmtInt(tp.done)}</td><td class="num undone">${fmtInt(tp.undone)}</td><td class="num">${pdfPctPill(tp.pct, tp.total > 0)}</td><td class="num">${fmtHrs(tp.hours)}j</td></tr>`).join('') : '<tr><td colspan="8" class="ctr mute">Belum ada sesi induksi di periode ini.</td></tr>'}</tbody>
          ${indTopics.length ? `<tfoot><tr><td>Total Induksi</td><td class="num">${fmtInt(ind.sessionCount || 0)}</td><td class="num">${fmtInt(ind.uniquePeople || 0)}</td><td class="num">${fmtInt(ind.total)}</td><td class="num done">${fmtInt(ind.done)}</td><td class="num undone">${fmtInt(ind.undone)}</td><td class="num">${fmtPct(ind.pct, ind.total > 0)}</td><td class="num">${fmtHrs(ind.hours)}j</td></tr></tfoot>` : ''}
        </table>
      </div>
      ${indDeptChips}
    </div>` : '';

    return `
      <div class="pdf-sec-banner">
        <div>
          <div class="pdf-sec-banner-title">01B · 18 Modul Safety Mandatory (JCS Internal) &amp; Detail Induksi</div>
          <div class="pdf-sec-banner-sub">${esc(jSum.asOfLabel || c.asOfLabel)} · Target wajib dihitung dari karyawan internal aktif pada Matriks JCS · Periode ${esc(model.bounds.label)}</div>
        </div>
        <span class="pdf-sec-banner-badge">Safety JCS ${totTgt > 0 ? fmtPct(calcPct(totDn, totTgt), true) : '—'} · Undone ${fmtInt(totUn)}</span>
      </div>
      <div class="pdf-card">
        <div class="pdf-card-head">
          <div class="pdf-card-title">Rincian 18 Modul Safety Mandatory (Matriks JCS Internal · ${esc(jSum.asOfLabel || c.asOfLabel)})</div>
          <div class="pdf-card-sub">Karyawan Internal wajib belum mengambil (Undone) vs selesai (Done)</div>
        </div>
        <div class="pdf-tbl-wrap">
          <table class="pdf-tbl">
            <thead><tr><th class="ctr" style="width:24px">No</th><th>Modul Safety Mandatory (JCS)</th><th class="num">Sesi</th><th class="num">Jam</th><th class="num">Target Wajib</th><th class="num">Done</th><th class="num">Undone</th><th class="num">% Done</th></tr></thead>
            <tbody>${modRowsHtml}</tbody>
            ${jMods.length && totTgt > 0 ? `<tfoot><tr><td colspan="2">Total 18 Modul Safety Mandatory</td><td class="num">${fmtInt(totSesi)}</td><td class="num">${fmtHrs(totHrs)}j</td><td class="num">${fmtInt(totTgt)}</td><td class="num done">${fmtInt(totDn)}</td><td class="num undone">${fmtInt(totUn)}</td><td class="num">${fmtPct(calcPct(totDn, totTgt), totTgt > 0)}</td></tr></tfoot>` : ''}
          </table>
        </div>
        ${extraSafetyHtml}
      </div>
      ${indHtml}`;
  }

  function buildPdfComplianceTopicsPages(model) {
    const c = model.compliance;
    const allTopics = c.topicRows || [];
    const CHUNK = 28;
    const chunks = [];
    if (!allTopics.length) {
      chunks.push([]);
    } else {
      for (let i = 0; i < allTopics.length; i += CHUNK) {
        chunks.push(allTopics.slice(i, i + CHUNK));
      }
    }
    return chunks.map((rows, ci) => {
      const startNo = ci * CHUNK + 1;
      const isLast = ci === chunks.length - 1;
      const partTag = chunks.length > 1 ? ` (Bagian ${ci + 1}/${chunks.length})` : '';
      const topicRowsHtml = rows.length
        ? rows.map((tp, idx) => `<tr>
            <td class="ctr mute">${startNo + idx}</td>
            <td style="font-weight:600">${esc(tp.label)}</td>
            <td class="num">${fmtInt(tp.sessions || 0)}</td>
            <td class="num">${fmtInt(tp.total)}</td>
            <td class="num done">${fmtInt(tp.done)}</td>
            <td class="num undone">${fmtInt(tp.undone)}</td>
            <td class="num">${pdfPctPill(tp.pct, tp.total > 0)}</td>
            <td class="num">${fmtHrs(tp.manHours)}j</td>
            <td class="num">${pdfEvalBadge(tp.avgScore, tp.evalCount)}</td>
          </tr>`).join('')
        : '<tr><td colspan="9" class="ctr mute">Tidak ada realisasi pelatihan pada periode ini.</td></tr>';

      return {
        tag: `01C · Realisasi Topik Pelatihan${partTag}`,
        widths: [840, 920, 1000],
        bodyHtml: `
          <div class="pdf-sec-banner">
            <div>
              <div class="pdf-sec-banner-title">01C · Realisasi Topik Pelatihan pada Periode${esc(partTag)}</div>
              <div class="pdf-sec-banner-sub">Periode ${esc(model.bounds.label)} · ${fmtInt(allTopics.length)} topik · ${fmtInt(c.realSessions)} sesi · ${fmtHrs(c.realManHours)} jam peserta</div>
            </div>
            <span class="pdf-sec-banner-badge">Realisasi ${fmtPct(c.realPct, c.realTotal > 0)} · ${fmtInt(c.realTotal)} Peserta</span>
          </div>
          <div class="pdf-card">
            <div class="pdf-card-head">
              <div class="pdf-card-title">Daftar Lengkap Realisasi Topik Pelatihan (${fmtInt(startNo)}–${fmtInt(startNo + Math.max(0, rows.length - 1))} dari ${fmtInt(allTopics.length)} topik)</div>
              <div class="pdf-card-sub">${fmtHrs(c.realManHours)} man-hours · ${c.realAvgScore != null ? 'Avg Eval ★' + c.realAvgScore.toFixed(2) : 'Belum ada eval'}</div>
            </div>
            <div class="pdf-tbl-wrap">
              <table class="pdf-tbl">
                <thead><tr><th class="ctr" style="width:24px">No</th><th>Topik Pelatihan</th><th class="num">Sesi</th><th class="num">Peserta</th><th class="num">Done</th><th class="num">Undone</th><th class="num">% Done</th><th class="num">Man-Hours</th><th class="num">Eval</th></tr></thead>
                <tbody>${topicRowsHtml}</tbody>
                ${isLast && allTopics.length ? `<tfoot><tr><td colspan="2">Total Seluruh Topik (${fmtInt(allTopics.length)})</td><td class="num">${fmtInt(c.realSessions)}</td><td class="num">${fmtInt(c.realTotal)}</td><td class="num done">${fmtInt(c.realDone)}</td><td class="num undone">${fmtInt(c.realUndone)}</td><td class="num">${fmtPct(c.realPct, c.realTotal > 0)}</td><td class="num">${fmtHrs(c.realManHours)}j</td><td class="num">${c.realAvgScore != null ? '★' + c.realAvgScore.toFixed(2) : '—'}</td></tr></tfoot>` : ''}
              </table>
            </div>
          </div>`
      };
    });
  }

  function buildPdfComplianceScheduleProgramBody(model) {
    const c = model.compliance;
    const ext = c.externalSafetyMonthly;
    const extTot = ext.totals;
    const scopes = c.programScopes || [];
    const nonHeRows = scopes.filter(s => s.groupTag === 'Non-HE');
    const nonHeTot = nonHeRows.reduce((a, s) => { a.total += s.total; a.done += s.done; a.undone += s.undone; a.hours += s.hours; return a; }, { total: 0, done: 0, undone: 0, hours: 0 });
    const scopeGrand = scopes.reduce((a, s) => { a.total += s.total; a.done += s.done; a.undone += s.undone; a.hours += s.hours; return a; }, { total: 0, done: 0, undone: 0, hours: 0 });

    const extRowsHtml = ext.months.map(m => `<tr${m.isCurrentMonth ? ' style="background:#FBF6EA"' : ''}>
      <td style="font-weight:600">${esc(m.label)}${m.isCurrentMonth ? ' <span class="gold">(Aktif)</span>' : ''}</td>
      <td class="num">${fmtInt(m.total)}</td>
      <td class="num ${m.done > 0 ? 'done' : 'mute'}">${fmtInt(m.done)}</td>
      <td class="num ${m.undone > 0 ? 'undone' : 'mute'}">${fmtInt(m.undone)}</td>
      <td class="num">${pdfPctPill(m.pct, m.total > 0)}</td>
      <td class="num">${m.companyCount > 0 ? fmtInt(m.companyCount) : (m.total > 0 ? '—' : '0')}</td>
    </tr>`).join('');

    const scopeRowsHtml = scopes.map(s => `<tr>
      <td><div style="font-weight:600">${esc(s.title)}</div><span class="pdf-chip">${esc(s.groupTag)}</span></td>
      <td class="mute" style="font-size:9.2px">${esc(s.detail)}</td>
      <td class="num">${fmtInt(s.total)}</td>
      <td class="num ${s.done > 0 ? 'done' : 'mute'}">${fmtInt(s.done)}</td>
      <td class="num ${s.undone > 0 ? 'undone' : 'mute'}">${fmtInt(s.undone)}</td>
      <td class="num">${pdfPctPill(s.pct, s.total > 0)}</td>
      <td class="num">${fmtHrs(s.hours)}j</td>
    </tr>`).join('');

    const schedList = c.schedItems || [];
    const maxSchedRows = 16;
    const schedHtml = c.hasSchedule || schedList.length > 0
      ? `<div class="pdf-card">
          <div class="pdf-card-head">
            <div class="pdf-card-title">Realisasi vs Jadwal Pelatihan (Tab Schedule)</div>
            <div class="pdf-card-sub">Terlaksana ${fmtInt(c.schedDone)} · Belum ${fmtInt(c.schedUndone)} · Total ${fmtInt(c.schedTotal)} (${fmtPct(c.schedPct, c.schedTotal > 0)})</div>
          </div>
          <div class="pdf-tbl-wrap">
            <table class="pdf-tbl">
              <thead><tr><th>Tanggal</th><th>Topik / Jadwal</th><th>Tipe</th><th>Trainer</th><th class="ctr">Status</th><th>Keterangan Pencocokan</th></tr></thead>
              <tbody>${schedList.slice(0, maxSchedRows).map(it => `<tr>
                <td style="white-space:nowrap">${esc(it.isoEnd && it.isoEnd !== it.iso ? `${it.iso} – ${it.isoEnd}` : (it.iso || '—'))}</td>
                <td style="font-weight:600">${esc(it.topicLabel || '—')}</td>
                <td class="mute">${esc(it.type || '—')}</td>
                <td>${esc(it.trainer || '—')}</td>
                <td class="ctr"><span class="pdf-pill ${it.isDone ? 'pdf-pill-ok' : 'pdf-pill-bad'}">${it.isDone ? 'Terlaksana' : 'Belum'}</span></td>
                <td class="mute" style="font-size:9px">${esc(it.reason || '—')}</td>
              </tr>`).join('')}${schedList.length > maxSchedRows ? `<tr><td colspan="6" class="mute" style="background:#FBF6EA;font-size:9px">Menampilkan ${maxSchedRows} dari ${fmtInt(schedList.length)} item jadwal pada periode ini (rincian penuh tersedia di Excel).</td></tr>` : ''}</tbody>
              <tfoot><tr><td colspan="4">Total Jadwal Periode (${fmtInt(c.schedTotal)} Sesi)</td><td class="ctr">${fmtPct(c.schedPct, c.schedTotal > 0)}</td><td>Done ${fmtInt(c.schedDone)} · Undone ${fmtInt(c.schedUndone)}</td></tr></tfoot>
            </table>
          </div>
        </div>`
      : '';

    return `
      <div class="pdf-sec-banner">
        <div>
          <div class="pdf-sec-banner-title">01D · Kontraktor Eksternal, Cakupan Program &amp; Jadwal Pelatihan</div>
          <div class="pdf-sec-banner-sub">Periode ${esc(model.bounds.label)} · Mitra ${fmtInt(extTot.companyCount)} PT · Jadwal ${fmtInt(c.schedDone)}/${fmtInt(c.schedTotal)} sesi</div>
        </div>
        <span class="pdf-sec-banner-badge">Eksternal ${fmtPct(extTot.pct, extTot.total > 0)} · Jadwal ${c.schedTotal > 0 ? fmtPct(c.schedPct, true) : '—'}</span>
      </div>
      <div class="pdf-card">
        <div class="pdf-card-head">
          <div class="pdf-card-title">Progress Safety Mandatory — Kontraktor Eksternal (${esc(ext.year)})</div>
          <div class="pdf-card-sub">${fmtInt(extTot.companyCount)} perusahaan mitra · Total ${fmtInt(extTot.total)} target</div>
        </div>
        <div class="pdf-tbl-wrap">
          <table class="pdf-tbl">
            <thead><tr><th>Bulan</th><th class="num">Total</th><th class="num">Done</th><th class="num">Undone</th><th class="num">% Done</th><th class="num">Mitra</th></tr></thead>
            <tbody>${extRowsHtml}</tbody>
            <tfoot><tr><td>Total Tahun ${esc(ext.year)}</td><td class="num">${fmtInt(extTot.total)}</td><td class="num done">${fmtInt(extTot.done)}</td><td class="num undone">${fmtInt(extTot.undone)}</td><td class="num">${fmtPct(extTot.pct, extTot.total > 0)}</td><td class="num">${extTot.companyCount > 0 ? fmtInt(extTot.companyCount) : '—'}</td></tr></tfoot>
          </table>
        </div>
      </div>
      <div class="pdf-card">
        <div class="pdf-card-head">
          <div class="pdf-card-title">Cakupan Program (Safety Mandatory, Induksi, HE &amp; Non-HE)</div>
          <div class="pdf-card-sub">Subtotal Non-HE: ${fmtInt(nonHeTot.total)} peserta · Grand Total: ${fmtInt(scopeGrand.total)}</div>
        </div>
        <div class="pdf-tbl-wrap">
          <table class="pdf-tbl">
            <thead><tr><th>Kategori Program</th><th>Cakupan Utama</th><th class="num">Total</th><th class="num">Done</th><th class="num">Undone</th><th class="num">%</th><th class="num">Jam</th></tr></thead>
            <tbody>${scopeRowsHtml}</tbody>
            <tfoot>
              <tr><td colspan="2">Subtotal Non-HE (Processing, OPP, CDP &amp; Lainnya)</td><td class="num">${fmtInt(nonHeTot.total)}</td><td class="num done">${fmtInt(nonHeTot.done)}</td><td class="num undone">${fmtInt(nonHeTot.undone)}</td><td class="num">${fmtPct(calcPct(nonHeTot.done, nonHeTot.total), nonHeTot.total > 0)}</td><td class="num">${fmtHrs(nonHeTot.hours)}j</td></tr>
              <tr><td colspan="2">Total Seluruh Program</td><td class="num">${fmtInt(scopeGrand.total)}</td><td class="num done">${fmtInt(scopeGrand.done)}</td><td class="num undone">${fmtInt(scopeGrand.undone)}</td><td class="num">${fmtPct(calcPct(scopeGrand.done, scopeGrand.total), scopeGrand.total > 0)}</td><td class="num">${fmtHrs(scopeGrand.hours)}j</td></tr>
            </tfoot>
          </table>
        </div>
      </div>
      ${schedHtml}`;
  }

  function buildPdfOperatorFleetBody(model) {
    const o = model.operator;
    const ul = o.unitListCombo || { hasData: false, familyRows: [], manufacturerCounts: [] };
    const pdfRefMpDone = o.refMining.done + o.refProcessing.done;
    const pdfRefMpUndone = o.refMining.undone + o.refProcessing.undone;
    const pdfRefMpTotal = o.refMining.total + o.refProcessing.total;
    const opDonutHtml = svgDonutGroup([
      { title: 'Refresh Mining', total: o.refMining.total, done: o.refMining.done, undone: o.refMining.undone, color: CLR.done },
      { title: 'Refresh Proc.', total: o.refProcessing.total, done: o.refProcessing.done, undone: o.refProcessing.undone, color: CLR.done },
      { title: 'Refresh Total', sub: 'Mining + Proc.', total: pdfRefMpTotal, done: pdfRefMpDone, undone: pdfRefMpUndone, color: CLR.done }
    ], { pdf: true });

    const fleetAllChart = svgHorizontalStackedBars(
      o.unitRows.slice(0, 10).map(u => ({ label: u.unit, total: u.total, done: u.done, undone: u.undone })),
      { idPrefix: 'pdfFA', scale: 'count', limit: 10, rowH: 19, width: 430, labelW: 120, valW: 96, fontSize: 9.8, valFontSize: 9.5, maxLabelChars: 18, noClick: true, ariaLabel: 'PDF Top 10 Armada All', emptyText: 'Belum ada data armada.' }
    );
    const fleetMiningChart = svgHorizontalStackedBars(
      o.miningUnitRows.slice(0, 10).map(u => ({ label: u.unit, total: u.total, done: u.done, undone: u.undone })),
      { idPrefix: 'pdfFM', scale: 'count', limit: 10, rowH: 18, width: 430, labelW: 115, valW: 94, fontSize: 9.6, valFontSize: 9.3, maxLabelChars: 17, noClick: true, ariaLabel: 'PDF Armada Mining', emptyText: 'Belum ada data unit Mining.' }
    );
    const fleetProcChart = svgHorizontalStackedBars(
      o.processingUnitRows.slice(0, 10).map(u => ({ label: u.unit, total: u.total, done: u.done, undone: u.undone })),
      { idPrefix: 'pdfFP', scale: 'count', limit: 10, rowH: 18, width: 430, labelW: 115, valW: 94, fontSize: 9.6, valFontSize: 9.3, maxLabelChars: 17, noClick: true, ariaLabel: 'PDF Armada Processing', emptyText: 'Belum ada data unit Processing.' }
    );
    const ulMfgChart = typeof svgUnitListMfgBars === 'function'
      ? svgUnitListMfgBars(ul.manufacturerCounts, ul.totalUnits, { idPrefix: 'pdfMfg', limit: 10, width: 430, labelW: 112, valW: 80, rowH: 19, padTop: 4, padBot: 4 })
      : '<p class="mute" style="font-size:10px;text-align:center;padding:8px">Data manufaktur belum tersedia.</p>';

    const renderAreaTbl = (rows, areaName) => {
      const tot = rows.reduce((a, u) => {
        a.total += u.total; a.done += u.done; a.undone += u.undone;
        if (u.avgScore != null && u.scoreCount > 0) { a.scoreSum += u.avgScore * u.scoreCount; a.scoreCount += u.scoreCount; }
        return a;
      }, { total: 0, done: 0, undone: 0, scoreSum: 0, scoreCount: 0 });
      const avgS = tot.scoreCount > 0 ? tot.scoreSum / tot.scoreCount : null;
      return `<div class="pdf-tbl-wrap"><table class="pdf-tbl">
        <thead><tr><th>Unit (${esc(areaName)})</th><th class="num">Tot</th><th class="num">Done</th><th class="num">Und</th><th class="num">% Done</th><th class="num">Nilai</th></tr></thead>
        <tbody>${rows.length ? rows.map(u => `<tr>
          <td style="font-weight:600">${esc(u.unit)}</td><td class="num">${fmtInt(u.total)}</td>
          <td class="num done">${fmtInt(u.done)}</td><td class="num undone">${fmtInt(u.undone)}</td>
          <td class="num">${pdfPctPill(u.pct, u.total > 0)}</td><td class="num">${pdfScoreTxt(u.avgScore)}</td>
        </tr>`).join('') : `<tr><td colspan="6" class="ctr mute">Belum ada data unit ${esc(areaName)}.</td></tr>`}</tbody>
        ${rows.length ? `<tfoot><tr><td>Total ${esc(areaName)}</td><td class="num">${fmtInt(tot.total)}</td><td class="num done">${fmtInt(tot.done)}</td><td class="num undone">${fmtInt(tot.undone)}</td><td class="num">${fmtPct(calcPct(tot.done, tot.total), tot.total > 0)}</td><td class="num">${pdfScoreTxt(avgS)}</td></tr></tfoot>` : ''}
      </table></div>`;
    };

    return `
      <div class="pdf-sec-banner">
        <div>
          <div class="pdf-sec-banner-title">02A · Operator &amp; Armada — Refresh Operator &amp; Sebaran Armada Mining / Processing</div>
          <div class="pdf-sec-banner-sub">Mode: ${esc(o.heModeLabel)} · ${fmtInt(o.unitCount)} jenis unit HE${ul.hasData ? ` · ${fmtInt(ul.totalUnits)} unit fisik (${fmtInt(ul.opsUnitTotal)} HE Ops) dari unit_List` : ''}</div>
        </div>
        <span class="pdf-sec-banner-badge">Refresh ${fmtPct(o.refAll.pct, o.refAll.total > 0)} · KIMPER ${fmtPct(o.asHe.pct, o.asHe.total > 0)}</span>
      </div>
      <div class="pdf-strip pdf-strip-5">
        ${pdfStripCell('Refresh Done / Undone', `${fmtInt(o.refAll.done)} / ${fmtInt(o.refAll.undone)}`, `${fmtPct(o.refAll.pct, o.refAll.total > 0)} dari ${fmtInt(o.refAll.total)} operator`, '#15803D')}
        ${pdfStripCell('Refresh Periode Ini', fmtInt(o.refInPeriod.done) + ' selesai', `${fmtInt(o.refInPeriod.undone)} belum · Total ${fmtInt(o.refInPeriod.total)}`)}
        ${pdfStripCell('Training HE', `${fmtInt(o.trHe.done)} / ${fmtInt(o.trHe.undone)}`, `${fmtPct(o.trHe.pct, o.trHe.total > 0)} · ${fmtHrs(o.trHe.hours)} jam`)}
        ${pdfStripCell('Assessment HE / KIMPER', `${fmtInt(o.asHe.done)} / ${fmtInt(o.asHe.undone)}`, `${fmtPct(o.asHe.pct, o.asHe.total > 0)} kompeten (${fmtInt(o.asHe.total)} total)`)}
        ${ul.hasData
          ? pdfStripCell('Populasi Unit (unit_List)', `${fmtInt(ul.totalUnits)} Unit`, `${fmtInt(ul.opsUnitTotal)} HE Ops · Rasio ${ul.overallRatioDone != null ? ul.overallRatioDone.toFixed(2) + '×' : '—'} op/unit`, '#8A5F0F')
          : pdfStripCell('Total Unit Armada', fmtInt(o.unitCount) + ' Unit', `Jam HE: ${fmtHrs(o.catTotals.hours)} jam`)}
      </div>

      <div class="pdf-grid-12">
        <div class="pdf-col-5">
          <div class="pdf-card" style="height:100%">
            <div class="pdf-card-head"><div class="pdf-card-title">Status Done vs Undone Refresh Operator</div></div>
            ${opDonutHtml}
          </div>
        </div>
        <div class="pdf-col-7">
          <div class="pdf-card" style="height:100%">
            <div class="pdf-card-head"><div class="pdf-card-title">Ringkasan Kategori Operator &amp; Armada</div></div>
            <div class="pdf-tbl-wrap">
              <table class="pdf-tbl">
                <thead><tr><th>Kategori</th><th class="num">Tot</th><th class="num">Done</th><th class="num">Und</th><th class="num">%</th><th class="num">Jam</th></tr></thead>
                <tbody>${o.categoryRows.map(k => `<tr><td style="font-weight:600">${esc(k.label)}</td><td class="num">${fmtInt(k.total)}</td><td class="num done">${fmtInt(k.done)}</td><td class="num undone">${fmtInt(k.undone)}</td><td class="num">${pdfPctPill(k.pct, k.total > 0)}</td><td class="num">${fmtHrs(k.hours)}j</td></tr>`).join('')}</tbody>
                <tfoot><tr><td>Total</td><td class="num">${fmtInt(o.catTotals.total)}</td><td class="num done">${fmtInt(o.catTotals.done)}</td><td class="num undone">${fmtInt(o.catTotals.undone)}</td><td class="num">${fmtPct(o.catTotals.pct, o.catTotals.total > 0)}</td><td class="num">${fmtHrs(o.catTotals.hours)}j</td></tr></tfoot>
              </table>
            </div>
          </div>
        </div>
      </div>

      <div class="pdf-grid-2-eq">
        <div class="pdf-card">
          <div class="pdf-card-head">
            <div><div class="pdf-card-title">Top 10 Unit Armada — Gabungan (All)</div><div class="pdf-card-sub">Operator Done vs Undone seluruh area</div></div>
            <div class="pdf-legend"><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#15803D"></span>Done</span><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#C83232"></span>Und</span></div>
          </div>
          <div class="pdf-svg-wrap">${fleetAllChart}</div>
        </div>
        <div class="pdf-card">
          <div class="pdf-card-head">
            <div><div class="pdf-card-title">Top 10 Manufaktur Armada (unit_List)</div><div class="pdf-card-sub">${ul.hasData ? `${fmtInt(ul.totalUnits)} unit · ${fmtInt(ul.manufacturerCount)} manufaktur` : 'Distribusi merek armada'}</div></div>
          </div>
          <div class="pdf-svg-wrap">${ulMfgChart}</div>
        </div>
      </div>

      <div class="pdf-grid-2-eq">
        <div class="pdf-card">
          <div class="pdf-card-head"><div><div class="pdf-card-title">Armada Khusus Mining</div><div class="pdf-card-sub">${fmtPct(o.refMining.pct, o.refMining.total > 0)} (${fmtInt(o.refMining.done)}/${fmtInt(o.refMining.total)}) · ${fmtInt(o.miningUnitRows.length)} unit</div></div></div>
          <div class="pdf-svg-wrap">${fleetMiningChart}</div>
          ${renderAreaTbl(o.miningUnitRows, 'Mining')}
        </div>
        <div class="pdf-card">
          <div class="pdf-card-head"><div><div class="pdf-card-title">Armada Khusus Processing</div><div class="pdf-card-sub">${fmtPct(o.refProcessing.pct, o.refProcessing.total > 0)} (${fmtInt(o.refProcessing.done)}/${fmtInt(o.refProcessing.total)}) · ${fmtInt(o.processingUnitRows.length)} unit</div></div></div>
          <div class="pdf-svg-wrap">${fleetProcChart}</div>
          ${renderAreaTbl(o.processingUnitRows, 'Proc.')}
        </div>
      </div>`;
  }

  function buildPdfOperatorDetailBody(model) {
    const o = model.operator;
    const ul = o.unitListCombo || { hasData: false, familyRows: [], manufacturerCounts: [] };
    const pp = o.prePostAnalytics || { hasData: false };

    const ulComboChart = typeof svgUnitListComboBars === 'function'
      ? svgUnitListComboBars(ul, { idPrefix: 'pdfUl', width: 440, labelW: 132, valW: 118, rowH: 26, padTop: 4, padBot: 4 })
      : '<p class="mute" style="font-size:10px;text-align:center;padding:8px">Data unit_List belum tersedia.</p>';
    const maxUnits = 16;
    const topUnits = o.unitRows.slice(0, maxUnits);
    const uTot = o.unitRows.reduce((a, u) => { a.total += u.total; a.done += u.done; a.undone += u.undone; return a; }, { total: 0, done: 0, undone: 0 });
    const heRows = o.heDetailRows || [];
    const maxHe = 20;
    const heTot = heRows.reduce((a, u) => {
      a.total += u.total; a.done += u.done; a.undone += u.undone; a.hours += u.hours;
      if (u.avgScore != null && u.scoreCount > 0) { a.scoreSum += u.avgScore * u.scoreCount; a.scoreCount += u.scoreCount; }
      return a;
    }, { total: 0, done: 0, undone: 0, hours: 0, scoreSum: 0, scoreCount: 0 });
    const heAvg = heTot.scoreCount > 0 ? heTot.scoreSum / heTot.scoreCount : null;
    const famRows = ul.familyRows || [];

    const noPrePostNote = !pp.hasData
      ? `<div class="pdf-card" style="padding:5px 9px"><div class="pdf-card-sub"><strong>Analisis Nilai Pre-Test &amp; Post-Test HE:</strong> Belum ada data nilai Pre-Test / Post-Test tercatat pada cakupan filter aktif.</div></div>`
      : '';

    return `
      <div class="pdf-sec-banner">
        <div>
          <div class="pdf-sec-banner-title">02B · Operator &amp; Armada — Populasi unit_List, Status Unit &amp; Rincian Training HE</div>
          <div class="pdf-sec-banner-sub">Mode: ${esc(o.heModeLabel)} · ${fmtInt(o.unitRows.length)} unit armada · ${fmtInt(heRows.length)} unit HE aktif</div>
        </div>
        <span class="pdf-sec-banner-badge">Training HE ${fmtPct(o.trHe.pct, o.trHe.total > 0)} · KIMPER ${fmtPct(o.asHe.pct, o.asHe.total > 0)}</span>
      </div>
      <div class="pdf-grid-2-eq">
        <div class="pdf-card">
          <div class="pdf-card-head">
            <div><div class="pdf-card-title">Populasi Unit Fisik (unit_List) vs Refresh</div><div class="pdf-card-sub">${ul.hasData ? `${fmtInt(ul.opsUnitTotal)} HE Ops vs ${fmtInt(ul.opsRefreshDone)} Done · ${ul.overallRatioDone != null ? ul.overallRatioDone.toFixed(2) + '×' : '—'}` : 'Sheet unit_List'}</div></div>
            <div class="pdf-legend"><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#B8862D"></span>Unit</span><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#15803D"></span>Done</span><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#C83232"></span>Und</span></div>
          </div>
          <div class="pdf-svg-wrap">${ulComboChart}</div>
        </div>
        <div class="pdf-card">
          <div class="pdf-card-head"><div class="pdf-card-title">Status Unit Armada (All)</div><div class="pdf-card-sub">${fmtInt(o.unitRows.length)} unit</div></div>
          <div class="pdf-tbl-wrap">
            <table class="pdf-tbl">
              <thead><tr><th>Unit Armada</th><th>Area</th><th class="num">Tot</th><th class="num">D</th><th class="num">U</th><th class="num">%</th></tr></thead>
              <tbody>${topUnits.length ? topUnits.map(u => `<tr><td style="font-weight:600">${esc(u.unit)}</td><td class="mute">${esc(u.area)}</td><td class="num">${fmtInt(u.total)}</td><td class="num done">${fmtInt(u.done)}</td><td class="num undone">${fmtInt(u.undone)}</td><td class="num">${pdfPctPill(u.pct, u.total > 0)}</td></tr>`).join('') + (o.unitRows.length > maxUnits ? `<tr><td colspan="6" class="mute" style="background:#FBF6EA;font-size:8.8px">Top ${maxUnits} dari ${fmtInt(o.unitRows.length)} unit (lengkap di Excel).</td></tr>` : '') : '<tr><td colspan="6" class="ctr mute">Belum ada data unit.</td></tr>'}</tbody>
              ${o.unitRows.length ? `<tfoot><tr><td colspan="2">Total</td><td class="num">${fmtInt(uTot.total)}</td><td class="num done">${fmtInt(uTot.done)}</td><td class="num undone">${fmtInt(uTot.undone)}</td><td class="num">${fmtPct(calcPct(uTot.done, uTot.total), uTot.total > 0)}</td></tr></tfoot>` : ''}
            </table>
          </div>
        </div>
      </div>

      <div class="pdf-card">
        <div class="pdf-card-head"><div class="pdf-card-title">Matriks Armada Fisik (unit_List) × Operator &amp; HE</div><div class="pdf-card-sub">${ul.hasData ? `${fmtInt(ul.totalUnits)} unit fisik · ${fmtInt(ul.manufacturerCount)} manufaktur` : '—'}</div></div>
        <div class="pdf-tbl-wrap">
          <table class="pdf-tbl">
            <thead><tr><th>Rumpun HE</th><th class="num">Unit</th><th>Manufaktur</th><th class="num">Done</th><th class="num">Undone</th><th class="num">%</th><th class="num">HE</th><th class="num">KIMPER</th><th class="num">Op/Unit</th></tr></thead>
            <tbody>${famRows.length ? famRows.map(f => {
              const rTxt = f.ratioDonePerUnit != null ? `${f.ratioDonePerUnit.toFixed(2)}×` : (f.isOps ? '—' : 'Non-Op');
              const rCls = f.ratioDonePerUnit == null ? 'mute' : f.ratioDonePerUnit >= 2 ? 'done' : f.ratioDonePerUnit >= 1 ? 'gold' : 'undone';
              return `<tr><td style="font-weight:600">${esc(f.label)}</td><td class="num" style="font-weight:700">${fmtInt(f.unitCount)}</td><td class="mute" style="font-size:9px">${esc(f.topMfgText)}</td><td class="num done">${fmtInt(f.refreshDone)}</td><td class="num undone">${fmtInt(f.refreshUndone)}</td><td class="num">${pdfPctPill(f.refreshPct, f.refreshTotal > 0)}</td><td class="num">${fmtInt(f.trainTotal)}</td><td class="num">${f.assessTotal > 0 ? `${fmtInt(f.assessPass)}/${fmtInt(f.assessTotal)}` : '—'}</td><td class="num ${rCls}">${rTxt}</td></tr>`;
            }).join('') : '<tr><td colspan="9" class="ctr mute">Data unit_List belum termuat.</td></tr>'}</tbody>
            ${famRows.length ? `<tfoot><tr><td>Total Armada</td><td class="num">${fmtInt(ul.totalUnits)}</td><td>${fmtInt(ul.manufacturerCount)} Mfg</td><td class="num done">${fmtInt(ul.opsRefreshDone)}</td><td class="num undone">${fmtInt(ul.opsRefreshUndone)}</td><td class="num">${fmtPct(ul.opsRefreshPct, ul.opsRefreshTotal > 0)}</td><td class="num">${fmtInt(ul.opsTrainTotal)}</td><td class="num">${ul.opsAssessTotal > 0 ? `${fmtInt(ul.opsAssessPass)}/${fmtInt(ul.opsAssessTotal)}` : '—'}</td><td class="num">${ul.overallRatioDone != null ? ul.overallRatioDone.toFixed(2) + '×' : '—'}</td></tr></tfoot>` : ''}
          </table>
        </div>
      </div>

      <div class="pdf-card">
        <div class="pdf-card-head"><div class="pdf-card-title">Rincian Training HE — Unit Alat Berat &amp; Pelatihan yang Diikuti</div><div class="pdf-card-sub">${fmtInt(heRows.length)} unit alat berat</div></div>
        <div class="pdf-tbl-wrap">
          <table class="pdf-tbl">
            <thead><tr><th>Unit HE</th><th>Area</th><th>Pelatihan / Kegiatan HE</th><th class="num">Tot</th><th class="num">Done</th><th class="num">Und</th><th class="num">%</th><th class="num">Jam</th><th class="num">Nilai</th></tr></thead>
            <tbody>${heRows.length ? heRows.slice(0, maxHe).map(u => {
              const badges = u.trainings.slice(0, 5).map(it => `<span class="pdf-chip"><b>${esc(it.label)}</b> (${fmtInt(it.done)}/${fmtInt(it.total)})</span>`).join('') + (u.trainings.length > 5 ? `<span class="gold" style="font-size:8.8px">+${fmtInt(u.trainings.length - 5)}</span>` : '');
              return `<tr><td style="font-weight:600;white-space:nowrap">${esc(u.unit)}</td><td class="mute" style="white-space:nowrap">${esc(u.area)}</td><td>${badges}</td><td class="num">${fmtInt(u.total)}</td><td class="num done">${fmtInt(u.done)}</td><td class="num undone">${fmtInt(u.undone)}</td><td class="num">${pdfPctPill(u.pct, u.total > 0)}</td><td class="num">${fmtHrs(u.hours)}j</td><td class="num">${pdfScoreTxt(u.avgScore)}</td></tr>`;
            }).join('') + (heRows.length > maxHe ? `<tr><td colspan="9" class="mute" style="background:#FBF6EA;font-size:8.8px">Menampilkan ${maxHe} dari ${fmtInt(heRows.length)} unit HE (lengkap di Excel).</td></tr>` : '') : '<tr><td colspan="9" class="ctr mute">Belum ada rincian training HE pada filter ini.</td></tr>'}</tbody>
            ${heRows.length ? `<tfoot><tr><td colspan="3">Total HE (${fmtInt(heRows.length)} Unit)</td><td class="num">${fmtInt(heTot.total)}</td><td class="num done">${fmtInt(heTot.done)}</td><td class="num undone">${fmtInt(heTot.undone)}</td><td class="num">${fmtPct(calcPct(heTot.done, heTot.total), heTot.total > 0)}</td><td class="num">${fmtHrs(heTot.hours)}j</td><td class="num">${pdfScoreTxt(heAvg)}</td></tr></tfoot>` : ''}
          </table>
        </div>
      </div>
      ${noPrePostNote}`;
  }

  function buildPdfOperatorPrePostBody(model) {
    const o = model.operator;
    const pp = o.prePostAnalytics || { hasData: false, byUnit: [], byDepartment: [], byCrew: [], byCompany: [], byTrainer: [], byOperator: [] };
    if (!pp.hasData) return '';
    const ppDimMap = {
      unit: { label: 'Unit Alat Berat', rows: pp.byUnit || [] },
      department: { label: 'Departemen', rows: pp.byDepartment || [] },
      crew: { label: pp.crewDimLabel || 'Crew / Posisi', rows: pp.byCrew || [] },
      company: { label: 'Company / Mitra', rows: pp.byCompany || [] },
      trainer: { label: 'Pelatih / Assessor', rows: pp.byTrainer || [] },
      operator: { label: 'Operator / Peserta', rows: pp.byOperator || [] }
    };
    const activeDim = ppDimMap[RPT_STATE.heScoreDim] || ppDimMap.unit;
    const ppRows = activeDim.rows;
    const isOpDim = RPT_STATE.heScoreDim === 'operator';
    const ppChartHtml = typeof svgHePrePostBars === 'function'
      ? svgHePrePostBars(ppRows, { width: 820, labelW: 165, valW: 130, maxRows: 16, rowH: 23, padT: 10, padB: 18 })
      : '';
    const maxPpRows = 22;
    const visiblePp = ppRows.slice(0, maxPpRows);

    return `
      <div class="pdf-sec-banner">
        <div>
          <div class="pdf-sec-banner-title">02C · Operator &amp; Armada — Analisis Nilai Pre-Test &amp; Post-Test HE (${esc(activeDim.label)})</div>
          <div class="pdf-sec-banner-sub">${fmtInt(pp.scoredRows)} rekaman bernilai (${fmtInt(pp.uniqueScoredPeople)} peserta unik) · Skala 0–100 · Acuan kompetensi 80</div>
        </div>
        <span class="pdf-sec-banner-badge">Avg Pre ${pp.avgPre != null ? pp.avgPre.toFixed(1) : '—'} · Avg Post ${pp.avgPost != null ? pp.avgPost.toFixed(1) : '—'}</span>
      </div>
      <div class="pdf-strip pdf-strip-3">
        ${pdfStripCell('Avg Pre-Test', pp.avgPre != null ? pp.avgPre.toFixed(1) : '—', `${fmtInt(pp.preCount)} data pre-test`, '#8A5F0F')}
        ${pdfStripCell('Avg Post-Test', pp.avgPost != null ? pp.avgPost.toFixed(1) : '—', `${fmtInt(pp.pass80Count)}/${fmtInt(pp.postCount)} skor ≥ 80`, pp.avgPost != null && pp.avgPost >= 80 ? '#15803D' : '#2B190B')}
        ${pdfStripCell('Peserta Bernilai', fmtInt(pp.uniqueScoredPeople), `${fmtInt(pp.scoredRows)} rekaman uji kompetensi`)}
      </div>
      <div class="pdf-card">
        <div class="pdf-card-head">
          <div><div class="pdf-card-title">Grafik Nilai Pre-Test vs Post-Test HE — ${esc(activeDim.label)}</div><div class="pdf-card-sub">Perbandingan rata-rata skor sebelum &amp; sesudah pelatihan</div></div>
          <div class="pdf-legend">
            <span class="pdf-lg"><span class="pdf-lg-dot" style="background:#B8862D"></span>Pre-Test</span>
            <span class="pdf-lg"><span class="pdf-lg-dot" style="background:#15803D"></span>Post ≥80</span>
            <span class="pdf-lg"><span class="pdf-lg-dot" style="background:#C83232"></span>Post &lt;65</span>
          </div>
        </div>
        <div class="pdf-svg-wrap">${ppChartHtml}</div>
      </div>
      <div class="pdf-card">
        <div class="pdf-card-head">
          <div class="pdf-card-title">Tabel Lengkap Nilai Pre-Test &amp; Post-Test HE (${esc(activeDim.label)})</div>
          <div class="pdf-card-sub">${fmtInt(ppRows.length)} ${esc(activeDim.label.toLowerCase())}</div>
        </div>
        <div class="pdf-tbl-wrap">
          <table class="pdf-tbl">
            <thead>${isOpDim
              ? '<tr><th>Operator</th><th>Dept</th><th>Unit</th><th class="num">Uji</th><th class="num">Pre-Test</th><th class="num">Post-Test</th></tr>'
              : `<tr><th>${esc(activeDim.label)}</th><th class="num">Data</th><th class="num">Avg Pre</th><th class="num">Avg Post</th><th class="num">Min–Max</th><th class="num">Lulus ≥80</th></tr>`}</thead>
            <tbody>${visiblePp.map(r => isOpDim
              ? `<tr><td style="font-weight:600">${esc(r.label)}</td><td class="mute">${esc(r.department || '—')}</td><td class="gold">${esc(r.unitsText || '—')}</td><td class="num">${fmtInt(r.scoredRows)}</td><td class="num">${pdfScoreTxt(r.avgPre)}</td><td class="num">${pdfScoreTxt(r.avgPost)}</td></tr>`
              : `<tr><td style="font-weight:600">${esc(r.label)}</td><td class="num">${fmtInt(r.scoredRows)}</td><td class="num">${pdfScoreTxt(r.avgPre)}</td><td class="num">${pdfScoreTxt(r.avgPost)}</td><td class="num mute">${r.minPost != null && r.maxPost != null ? `${r.minPost.toFixed(0)}–${r.maxPost.toFixed(0)}` : '—'}</td><td class="num">${r.postCount > 0 ? `${fmtInt(r.pass80Count)}/${fmtInt(r.postCount)}` : '—'}</td></tr>`
            ).join('')}${ppRows.length > maxPpRows ? `<tr><td colspan="6" class="mute" style="background:#FBF6EA;font-size:9px">Menampilkan ${maxPpRows} dari ${fmtInt(ppRows.length)} baris teratas (lengkap di Excel).</td></tr>` : ''}</tbody>
            <tfoot>${isOpDim
              ? `<tr><td colspan="3">Total (${fmtInt(ppRows.length)} Peserta)</td><td class="num">${fmtInt(pp.scoredRows)}</td><td class="num">${pdfScoreTxt(pp.avgPre)}</td><td class="num">${pdfScoreTxt(pp.avgPost)}</td></tr>`
              : `<tr><td>Total / Rata-rata</td><td class="num">${fmtInt(pp.scoredRows)}</td><td class="num">${pdfScoreTxt(pp.avgPre)}</td><td class="num">${pdfScoreTxt(pp.avgPost)}</td><td class="num">${pp.minPost != null && pp.maxPost != null ? `${pp.minPost.toFixed(0)}–${pp.maxPost.toFixed(0)}` : '—'}</td><td class="num">${pp.postCount > 0 ? `${fmtInt(pp.pass80Count)}/${fmtInt(pp.postCount)}` : '—'}</td></tr>`}</tfoot>
          </table>
        </div>
      </div>`;
  }

  function buildPdfTrainerPages(model) {
    const tr = model.trainer;
    const vt = tr.viewTotals;
    const otherAgg = tr.otherAggregate;
    const otherRateAgg = tr.otherRatingAggregate;
    const otherDetails = tr.otherDetailList || [];
    const listed = tr.listedTrainers || [];
    const listedCount = listed.length;
    const otherCount = otherAgg ? otherAgg.count : 0;
    const rSrc = tr.rosterMeta ? tr.rosterMeta.sourceLabel : 'Lnd_Trainer_List';
    const isSinglePerson = Boolean(tr.personFilter && tr.personFilter !== 'all');
    const htOpts = tr.heTypeOptions || [];
    const filterTags = [
      tr.activePersonName ? `Trainer: ${tr.activePersonName}` : '',
      tr.activeHeTypeLabel ? `heRecord: ${tr.activeHeTypeLabel}` : ''
    ].filter(Boolean).join(' · ');

    const hoursSvg = svgTrainerHoursBars(tr.lndHoursList, otherAgg, {
      idPrefix: 'pdfTH', rowH: 20, width: 430, labelW: 126, valW: 116, fontSize: 9.8, valFontSize: 9.5, noClick: true, allowNonRoster: isSinglePerson
    });
    const byPartLnd = listed.slice().sort((a, b) => b.total - a.total || b.done - a.done).slice(0, 10)
      .map(t => ({ label: t.name, total: t.total, done: t.done, undone: t.undone }));
    const partRows = otherAgg
      ? byPartLnd.concat([{ label: otherAgg.shortName, total: otherAgg.total, done: otherAgg.done, undone: otherAgg.undone, isOtherAggregate: true }])
      : byPartLnd;
    const partSvg = svgHorizontalStackedBars(partRows, {
      idPrefix: 'pdfTP', scale: 'count', limit: partRows.length || 11, rowH: 20, width: 430, labelW: 126, valW: 98, fontSize: 9.8, valFontSize: 9.5, maxLabelChars: 18, noClick: true, ariaLabel: 'PDF Peserta Trainer', emptyText: 'Belum ada peserta tercatat.'
    });
    const ratingSvg = svgTrainerRatingBars(tr.ratingList, tr.ratingOverallAvg, otherRateAgg, {
      idPrefix: 'pdfTR', rowH: 19, width: 820, labelW: 185, valW: 135, fontSize: 9.8, valFontSize: 9.6, maxLabelChars: 28, limit: 22, noClick: true, allowNonRoster: isSinglePerson
    });

    const renderPdfTrainings = t => {
      if (!t.trainings || !t.trainings.length) return '<span class="mute">—</span>';
      const visible = t.trainings.slice(0, 5);
      const chips = visible.map(item => {
        const sc = item.avgScore != null ? ` ★${item.avgScore.toFixed(2)}` : '';
        const meta = !item.evalOnly ? ` (${fmtInt(item.total)}${item.hours > 0 ? '·' + fmtHrs(item.hours) + 'j' : ''})` : ' (eval)';
        return `<span class="pdf-chip"><b>${esc(item.label)}</b><span style="color:#6B7280">${esc(meta)}${esc(sc)}</span></span>`;
      }).join('');
      const more = t.trainings.length > 5 ? `<span class="gold" style="font-size:8.8px">+${fmtInt(t.trainings.length - 5)} lainnya</span>` : '';
      return `<div>${chips}${more}</div>`;
    };

    const renderPdfHeTypeChips = t => {
      if (!t.heTypes || !t.heTypes.length) return '';
      return '<div style="margin-top:2px">' + t.heTypes.slice(0, 4).map(h => {
        const tone = heTypeBadgeTone(h.label);
        return `<span class="pdf-chip" style="background:${tone.bg};border-color:${tone.bd};color:${tone.fg};font-weight:700">${esc(h.label)} (${fmtInt(h.done)}/${fmtInt(h.total)})</span>`;
      }).join('') + '</div>';
    };

    const otherHtml = otherAgg ? `<tr style="background:#F8FAFC">
      <td class="ctr mute" style="font-weight:700">+</td>
      <td>
        <div style="font-weight:700;color:#334155">Trainer Lainnya (Non-L&amp;D)</div>
        <div class="mute" style="font-size:8.8px">${fmtInt(otherAgg.count)} trainer luar ${esc(rSrc)} · ${esc(otherAgg.sourcesLabel)}</div>
      </td>
      <td>
        <div style="font-weight:600;color:#334155;font-size:9.3px">Agregat ${fmtInt(otherAgg.count)} trainer non-L&amp;D (${fmtInt(otherAgg.uniqueTrainingCount)} topik)</div>
        ${otherAgg.topTrainings && otherAgg.topTrainings.length ? `<div class="mute" style="font-size:8.8px">${otherAgg.topTrainings.map(it => `${esc(it.label)} (${fmtInt(it.total)})`).join(' · ')}</div>` : ''}
      </td>
      <td class="num">${fmtInt(otherAgg.sesi)}</td>
      <td class="num" style="font-weight:600;color:#475569">${fmtHrs(otherAgg.jamMengajar)}j</td>
      <td class="num">${fmtHrs(otherAgg.jamPeserta)}j</td>
      <td class="num" style="font-weight:600">${fmtInt(otherAgg.total)}</td>
      <td class="num done">${fmtInt(otherAgg.done)}</td>
      <td class="num undone">${fmtInt(otherAgg.undone)}</td>
      <td class="num">${pdfPctPill(otherAgg.pctDone, otherAgg.total > 0)}</td>
      <td class="num">${pdfEvalBadge(otherAgg.avgRating, otherAgg.evalCount)}</td>
    </tr>` : '';

    const totBreakdown = otherCount > 0 ? `${fmtInt(vt.activeCount)} Trainer: ${fmtInt(listedCount)} L&D + ${fmtInt(otherCount)} Lainnya` : `${fmtInt(vt.activeCount)} Trainer`;
    const heTypeSummaryBar = htOpts.length > 0
      ? `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:5px;padding:4px 8px;border:1px solid #E6E0D3;border-radius:4px;background:#FCFBF8;font-size:9.2px">
          <span style="font-weight:700;color:#2B190B">Jenis Training heRecord:</span>
          ${htOpts.map(h => {
            const tone = heTypeBadgeTone(h.label);
            const active = tr.heTypeFilter === h.value;
            return `<span style="display:inline-flex;align-items:center;gap:3px;padding:1.5px 6px;border-radius:3px;border:1px solid ${active ? '#2B190B' : tone.bd};background:${active ? '#2B190B' : tone.bg};color:${active ? '#FFFFFF' : tone.fg};font-weight:600">${esc(h.label)}: ${fmtInt(h.done)}/${fmtInt(h.total)} (${fmtHrs(h.hours)}j)</span>`;
          }).join('')}
        </div>`
      : '';

    const maxOtherPreview = 10;
    const otherDetailCard = otherDetails.length > 0
      ? `<div class="pdf-card">
          <div class="pdf-card-head">
            <div class="pdf-card-title">Rincian Top ${fmtInt(Math.min(maxOtherPreview, otherDetails.length))} Trainer Lainnya (Non-L&amp;D)</div>
            <div class="pdf-card-sub">${fmtInt(otherDetails.length)} trainer luar ${esc(rSrc)} aktif pada periode</div>
          </div>
          <div class="pdf-tbl-wrap">
            <table class="pdf-tbl">
              <thead><tr><th class="ctr" style="width:24px">No</th><th>Nama Trainer &amp; Sumber</th><th>Topik / Pelatihan</th><th class="num">Sesi</th><th class="num">Jam</th><th class="num">Total</th><th class="num">Done</th><th class="num">%</th><th class="num">Eval</th></tr></thead>
              <tbody>${otherDetails.slice(0, maxOtherPreview).map((t, idx) => `<tr>
                <td class="ctr mute">${idx + 1}</td>
                <td><div style="font-weight:600">${esc(t.name)}</div><div class="mute" style="font-size:8.6px">${esc(t.sourcesLabel || t.group || 'Non-L&D')}</div></td>
                <td>${renderPdfTrainings(t)}</td>
                <td class="num">${fmtInt(t.sesi || 0)}</td>
                <td class="num gold">${fmtHrs(t.jamMengajar || 0)}j</td>
                <td class="num">${fmtInt(t.total || 0)}</td>
                <td class="num done">${fmtInt(t.done || 0)}</td>
                <td class="num">${pdfPctPill(t.pctDone || 0, (t.total || 0) > 0)}</td>
                <td class="num">${pdfEvalBadge(t.avgRating, t.evalCount)}</td>
              </tr>`).join('')}${otherDetails.length > maxOtherPreview ? `<tr><td colspan="9" class="mute" style="background:#FBF6EA;font-size:9px">Menampilkan Top ${maxOtherPreview} dari ${fmtInt(otherDetails.length)} trainer Non-L&amp;D (daftar penuh tersedia di Excel).</td></tr>` : ''}</tbody>
            </table>
          </div>
        </div>`
      : '';

    const pages = [];
    pages.push({
      tag: '03A · Aktivitas Trainer — Statistik & Grafik',
      widths: [840, 920, 1000],
      bodyHtml: `
        <div class="pdf-sec-banner">
          <div>
            <div class="pdf-sec-banner-title">03A · Aktivitas Trainer — Statistik, Jam Mengajar &amp; Evaluasi</div>
            <div class="pdf-sec-banner-sub">${filterTags ? `Filter aktif: ${esc(filterTags)} · ` : 'Gabungan Realisasi Training, Instruktur HE (heRecord) & Log Aktivitas · '}Periode ${esc(model.bounds.label)}</div>
          </div>
          <span class="pdf-sec-banner-badge">${fmtInt(vt.activeCount)} Trainer · ${fmtHrs(vt.jamMengajar)} Jam Ajar${tr.ratingOverallAvg != null ? ` · ★ ${tr.ratingOverallAvg.toFixed(2)}` : ''}${tr.activeHeTypeLabel ? ` · ${esc(tr.activeHeTypeLabel)}` : ''}</span>
        </div>
        <div class="pdf-strip pdf-strip-6">
          ${pdfStripCell('Trainer Aktif', fmtInt(vt.activeCount), `${fmtInt(tr.allTotals.activeCount)} semua kelompok`)}
          ${pdfStripCell('Total Sesi', fmtInt(vt.sesi), 'Sesi unik terlaksana')}
          ${pdfStripCell('Jam Mengajar', fmtHrs(vt.jamMengajar) + ' jam', 'Total durasi sesi', '#8A5F0F')}
          ${pdfStripCell('Jam Peserta', fmtHrs(vt.jamPeserta) + ' jam', 'Man-hours peserta Done')}
          ${pdfStripCell('Peserta Done', fmtInt(vt.done), `${fmtPct(vt.pctDone, vt.total > 0)} dari ${fmtInt(vt.total)}`, '#15803D')}
          ${pdfStripCell('Peserta Undone', fmtInt(vt.undone), `${fmtPct(vt.pctUndone, vt.total > 0)} belum selesai`, '#C83232')}
        </div>
        ${heTypeSummaryBar}
        <div class="pdf-grid-2-eq">
          <div class="pdf-card">
            <div class="pdf-card-head">
              <div><div class="pdf-card-title">Top 10 Trainer L&amp;D — Jam Mengajar</div><div class="pdf-card-sub">Roster L&amp;D + agregat Non-L&amp;D</div></div>
              <div class="pdf-legend"><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#B8862D"></span>L&amp;D</span><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#64748B"></span>Lainnya</span></div>
            </div>
            <div class="pdf-svg-wrap">${hoursSvg}</div>
          </div>
          <div class="pdf-card">
            <div class="pdf-card-head">
              <div><div class="pdf-card-title">Top 10 Trainer — Peserta Done vs Undone</div><div class="pdf-card-sub">Distribusi kelulusan peserta per trainer</div></div>
              <div class="pdf-legend"><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#15803D"></span>Done</span><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#C83232"></span>Und</span></div>
            </div>
            <div class="pdf-svg-wrap">${partSvg}</div>
          </div>
        </div>
        <div class="pdf-card">
          <div class="pdf-card-head">
            <div><div class="pdf-card-title">Rating Evaluasi Trainer (Weighted Avg)</div><div class="pdf-card-sub">${tr.ratingOverallAvg != null ? `Overall ★ ${tr.ratingOverallAvg.toFixed(2)} (${fmtInt(tr.ratingRespTotal)} resp)` : 'Skala 1–5'}</div></div>
            <div class="pdf-legend"><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#15803D"></span>≥4.5</span><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#B8862D"></span>4.0–4.49</span></div>
          </div>
          <div class="pdf-svg-wrap">${ratingSvg}</div>
        </div>
        ${otherDetailCard}`
    });

    const CHUNK = 18;
    const trChunks = [];
    if (!listed.length) {
      trChunks.push([]);
    } else {
      for (let i = 0; i < listed.length; i += CHUNK) {
        trChunks.push(listed.slice(i, i + CHUNK));
      }
    }

    trChunks.forEach((chunkRows, ci) => {
      const startNo = ci * CHUNK + 1;
      const isLast = ci === trChunks.length - 1;
      const partSuffix = trChunks.length > 1 ? ` (Bagian ${ci + 1}/${trChunks.length})` : '';
      const listedHtml = chunkRows.map((t, idx) => `<tr>
        <td class="ctr mute" style="font-weight:700">${startNo + idx}</td>
        <td>
          <div style="font-weight:700;color:#111827">${esc(t.name)}</div>
          <div class="mute" style="font-size:8.8px">${esc(t.group)}${t.id ? ' · ' + esc(t.id) : ''}</div>
          ${renderPdfHeTypeChips(t)}
          ${t.heScoreCount > 0 ? `<span class="pdf-chip" style="background:#ECFDF5;border-color:#BBF7D0;color:#065F46">HE ${fmtScore(t.heAvgPre)}→${fmtScore(t.heAvgPost)}</span>` : ''}
        </td>
        <td>${renderPdfTrainings(t)}</td>
        <td class="num">${fmtInt(t.sesi)}</td>
        <td class="num gold">${fmtHrs(t.jamMengajar)}j</td>
        <td class="num">${fmtHrs(t.jamPeserta)}j</td>
        <td class="num" style="font-weight:600">${fmtInt(t.total)}</td>
        <td class="num done">${fmtInt(t.done)}</td>
        <td class="num undone">${fmtInt(t.undone)}</td>
        <td class="num">${pdfPctPill(t.pctDone, t.total > 0)}</td>
        <td class="num">${pdfEvalBadge(t.avgRating, t.evalCount)}</td>
      </tr>`).join('');

      const rowsHtml = isLast ? (listedHtml + otherHtml) : listedHtml;
      const signHtml = isLast ? `
        <div class="pdf-sign-row">
          <div class="pdf-sign-box">
            <span class="pdf-sign-role">Catatan Sumber Data &amp; Metodologi</span>
            <div style="font-size:9px;color:#4B5563;line-height:1.3;margin-top:2px">Data ditarik live dari Google Sheets (Realisasi Training, Matriks JCS, Manpower Internal &amp; Mitra, HE Record, unit_List, Aktivitas Trainer &amp; Evaluasi). Sesi terduplikasi antar-sumber otomatis dide-duplikasi.</div>
          </div>
          <div class="pdf-sign-box">
            <span class="pdf-sign-role">Disusun Oleh</span>
            <div class="pdf-sign-line">Learning &amp; Development Team</div>
          </div>
          <div class="pdf-sign-box">
            <span class="pdf-sign-role">Diperiksa Oleh</span>
            <div class="pdf-sign-line">L&amp;D Leader / Superintendent</div>
          </div>
          <div class="pdf-sign-box">
            <span class="pdf-sign-role">Diketahui Oleh</span>
            <div class="pdf-sign-line">HR / Site Management</div>
          </div>
        </div>` : '';

      pages.push({
        tag: `03B · Rekap Aktivitas Trainer${partSuffix}`,
        widths: [880, 960, 1060],
        bodyHtml: `
          <div class="pdf-sec-banner">
            <div>
              <div class="pdf-sec-banner-title">03B · Rekap Lengkap Aktivitas Trainer${esc(partSuffix)} (${esc(totBreakdown)})</div>
              <div class="pdf-sec-banner-sub">Daftar detail L&amp;D + agregat Non-L&amp;D · Periode ${esc(model.bounds.label)}</div>
            </div>
            <span class="pdf-sec-banner-badge">${fmtInt(listedCount)} Trainer L&amp;D${otherCount > 0 ? ` + ${fmtInt(otherCount)} Non-L&amp;D` : ''}</span>
          </div>
          <div class="pdf-card">
            <div class="pdf-card-head">
              <div class="pdf-card-title">Rekap Aktivitas Trainer (${esc(totBreakdown)})</div>
              <div class="pdf-card-sub">${fmtHrs(vt.jamMengajar)} jam ajar · ${fmtHrs(vt.jamPeserta)} man-hours</div>
            </div>
            <div class="pdf-tbl-wrap">
              <table class="pdf-tbl">
                <thead><tr><th class="ctr" style="width:24px">No</th><th>Nama Trainer &amp; Kelompok</th><th>Nama Pelatihan &amp; Evaluasi</th><th class="num">Sesi</th><th class="num">Jam Ajar</th><th class="num">Man-Hrs</th><th class="num">Total</th><th class="num">Done</th><th class="num">Und</th><th class="num">% Done</th><th class="num">Avg Eval</th></tr></thead>
                <tbody>${rowsHtml || '<tr><td colspan="11" class="ctr mute">Tidak ada aktivitas trainer pada periode &amp; filter terpilih.</td></tr>'}</tbody>
                ${isLast && (listedCount > 0 || otherCount > 0) ? `<tfoot><tr><td colspan="3">Total Aktivitas Trainer (${esc(totBreakdown)})</td><td class="num">${fmtInt(vt.sesi)}</td><td class="num gold">${fmtHrs(vt.jamMengajar)}j</td><td class="num">${fmtHrs(vt.jamPeserta)}j</td><td class="num">${fmtInt(vt.total)}</td><td class="num done">${fmtInt(vt.done)}</td><td class="num undone">${fmtInt(vt.undone)}</td><td class="num">${fmtPct(vt.pctDone, vt.total > 0)}</td><td class="num">${vt.avgRating != null ? '★ ' + vt.avgRating.toFixed(2) + (vt.evalCount ? ' (' + fmtInt(vt.evalCount) + ')' : '') : '—'}</td></tr></tfoot>` : ''}
              </table>
            </div>
          </div>
          ${signHtml}`
      });
    });

    return pages;
  }

  function buildPdfDocumentPages(model) {
    const pages = [];
    const sec = model.sections || { compliance: true, operator: true, trainer: true, mekanikal: true };

    pages.push({
      isHero: true,
      tag: 'Executive Summary & KPI Scorecard',
      bodyHtml: buildPdfScorecardBody(model),
      widths: [820, 900, 980]
    });

    if (model.weeklyTimeline && model.weeklyTimeline.weeks && model.weeklyTimeline.weeks.length && window.LndWeeklyTimeline) {
      buildPdfWeeklyTimelinePages(model).forEach(wp => pages.push(wp));
    }

    if (model.dailyTimeline && window.LndDailyTimeline) {
      buildPdfDailyTimelinePages(model).forEach(dp => pages.push(dp));
    }

    if (model.mode === 'year' && model.scorecard && Array.isArray(model.scorecard.monthlyBreakdown) && model.scorecard.monthlyBreakdown.length) {
      pages.push({
        isHero: false,
        tag: `Breakdown Bulanan (${model.period})`,
        bodyHtml: buildPdfYearlyMonthlyBody(model),
        widths: [860, 940, 1020]
      });
    }

    if (sec.compliance) {
      pages.push({
        isHero: false,
        tag: '01A · Kepatuhan JCS & Departemen',
        bodyHtml: buildPdfComplianceMainBody(model),
        widths: [840, 920, 1000]
      });
      pages.push({
        isHero: false,
        tag: '01B · 18 Modul Safety Mandatory & Induksi',
        bodyHtml: buildPdfComplianceSafetyIndBody(model),
        widths: [840, 920, 1000]
      });
      buildPdfComplianceTopicsPages(model).forEach(tp => {
        pages.push({
          isHero: false,
          tag: tp.tag,
          bodyHtml: tp.bodyHtml,
          widths: tp.widths
        });
      });
      pages.push({
        isHero: false,
        tag: '01D · Eksternal, Program & Jadwal',
        bodyHtml: buildPdfComplianceScheduleProgramBody(model),
        widths: [840, 920, 1000]
      });
    }

    if (sec.operator) {
      pages.push({
        isHero: false,
        tag: '02A · Operator & Armada (Refresh & Fleet)',
        bodyHtml: buildPdfOperatorFleetBody(model),
        widths: [860, 940, 1020]
      });
      pages.push({
        isHero: false,
        tag: '02B · Operator & Armada (unit_List & HE)',
        bodyHtml: buildPdfOperatorDetailBody(model),
        widths: [880, 960, 1040]
      });
      if (model.operator && model.operator.prePostAnalytics && model.operator.prePostAnalytics.hasData) {
        pages.push({
          isHero: false,
          tag: '02C · Nilai Pre-Test & Post-Test HE',
          bodyHtml: buildPdfOperatorPrePostBody(model),
          widths: [860, 940, 1020]
        });
      }
    }

    if (sec.trainer) {
      buildPdfTrainerPages(model).forEach(tp => {
        pages.push({
          isHero: false,
          tag: tp.tag,
          bodyHtml: tp.bodyHtml,
          widths: tp.widths
        });
      });
    }

    if (sec.mekanikal && model.mekanikal) {
      if (typeof window.__mekanikalPdfPages === 'function') {
        window.__mekanikalPdfPages(model.mekanikal, model.bounds.label, { prefix: '04' }).forEach(mp => {
          pages.push({
            isHero: false,
            tag: mp.tag,
            bodyHtml: mp.bodyHtml,
            widths: mp.widths || [880, 960, 1060]
          });
        });
      } else if (typeof window.__mekanikalPdfBody === 'function') {
        pages.push({
          isHero: false,
          tag: '04 · Mekanikal — Asesmen Kompetensi',
          bodyHtml: window.__mekanikalPdfBody(model.mekanikal, model.bounds.label),
          widths: [880, 960, 1060]
        });
      }
    }

    if (sec.mitra && model.mitra && typeof window.__mitraPdfPages === 'function') {
      window.__mitraPdfPages(model.mitra, { prefix: '05' }).forEach(mp => {
        pages.push({
          isHero: false,
          tag: mp.tag,
          bodyHtml: mp.bodyHtml,
          widths: mp.widths || [800, 880, 980]
        });
      });
    }

    return wrapPdfSheets(pages, {
      kicker: model.bounds.kicker,
      title: model.bounds.title,
      label: model.bounds.label,
      metaLine: `Kepatuhan: ${model.compliance.scope === 'safety' ? 'Safety 18' : 'All Internal'} · HE: ${model.operator.heModeLabel}`,
      generatedAt: model.generatedAt
    });
  }

  function wrapPdfSheets(pages, hdrMeta) {
    const total = pages.length;
    const logoSrc = getReportLogoSrc();
    const logoHtml = logoSrc
      ? `<img src="${esc(logoSrc)}" alt="Merdeka Gold Resources" class="pdf-hdr-logo" /><span class="pdf-hdr-sep"></span>`
      : '';
    const genAt = (hdrMeta && hdrMeta.generatedAt) || new Date();
    const genStr = genAt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
      + ', ' + genAt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WITA';

    return pages.map((p, idx) => {
      const pageNum = idx + 1;
      const hdrHtml = p.isHero
        ? `<header class="pdf-hdr">
            <div class="pdf-hdr-left">
              ${logoHtml}
              <div>
                <div class="pdf-hdr-kicker">${esc(hdrMeta.kicker || 'LAPORAN KINERJA LEARNING & DEVELOPMENT')}</div>
                <h1 class="pdf-hdr-title">${esc(hdrMeta.title)}</h1>
                <div class="pdf-hdr-sub">Pani Gold Project · Merdeka Gold Resources · Learning &amp; Development</div>
              </div>
            </div>
            <div class="pdf-hdr-right">
              <div class="pdf-hdr-badges">
                <span class="pdf-period-pill">${esc(hdrMeta.label)}</span>
                <span class="pdf-page-pill">Halaman ${pageNum} / ${total}</span>
              </div>
              <div class="pdf-hdr-meta">Diperbarui: ${esc(genStr)}${hdrMeta.metaLine ? ' · ' + esc(hdrMeta.metaLine) : ''}</div>
            </div>
          </header>`
        : `<header class="pdf-hdr pdf-hdr-compact">
            <div class="pdf-hdr-left">
              ${logoHtml}
              <div>
                <h1 class="pdf-hdr-title">${esc(hdrMeta.title)} — ${esc(p.tag)}</h1>
                <div class="pdf-hdr-sub">Pani Gold Project · Merdeka Gold Resources</div>
              </div>
            </div>
            <div class="pdf-hdr-right">
              <div class="pdf-hdr-badges">
                <span class="pdf-period-pill">${esc(hdrMeta.label)}</span>
                <span class="pdf-page-pill">Halaman ${pageNum} / ${total}</span>
              </div>
            </div>
          </header>`;

      const ftrHtml = `<footer class="pdf-ftr">
        <span>Sumber data live: Google Sheets · Diperbarui ${esc(genStr)}</span>
        <span><strong>Merdeka Gold Resources</strong> · Learning &amp; Development · Pani Gold Project · <strong>Hal. ${pageNum}/${total}</strong></span>
      </footer>`;

      return {
        pageNum,
        totalPages: total,
        tag: p.tag,
        widths: p.widths,
        html: `<section class="pdf-sheet" data-pdf-page="${pageNum}">
          ${hdrHtml}
          <div class="pdf-stage">
            <div class="pdf-canvas">${p.bodyHtml}</div>
          </div>
          ${ftrHtml}
        </section>`
      };
    });
  }

  function measurePdfTableOverflow(canvas) {
    let overflowCount = 0;
    let maxRatio = 1;
    const wraps = canvas.querySelectorAll('.pdf-tbl-wrap');
    for (let i = 0; i < wraps.length; i++) {
      const wrap = wraps[i];
      const tbl = wrap.querySelector('table');
      if (!tbl) continue;
      const cw = wrap.clientWidth;
      const sw = tbl.scrollWidth;
      if (cw > 0 && sw > cw + 1.5) {
        overflowCount++;
        const r = sw / cw;
        if (r > maxRatio) maxRatio = r;
      }
    }
    return { overflowCount, maxRatio };
  }

  function supportsPdfZoom() {
    if (typeof navigator !== 'undefined' && /Firefox\//i.test(navigator.userAgent || '')) return false;
    return typeof CSS !== 'undefined' && typeof CSS.supports === 'function'
      ? CSS.supports('zoom', '0.5')
      : true;
  }

  function isolatePreviewSvgIds(svgEl, prefix) {
    const idNodes = svgEl.querySelectorAll('[id]');
    if (!idNodes.length) return;
    const idMap = new Map();
    idNodes.forEach(node => {
      const oldId = node.getAttribute('id');
      if (!oldId) return;
      const newId = prefix + oldId;
      idMap.set(oldId, newId);
      node.setAttribute('id', newId);
    });
    if (!idMap.size) return;
    const urlAttrs = ['fill', 'stroke', 'clip-path', 'filter', 'mask', 'marker-start', 'marker-mid', 'marker-end', 'style'];
    const rewriteVal = val => val.replace(/url\(\s*#([^)'"\s]+)\s*\)/g, (m, refId) => (
      idMap.has(refId) ? `url(#${idMap.get(refId)})` : m
    ));
    const allEls = svgEl.querySelectorAll('*');
    for (let i = 0; i < allEls.length; i++) {
      const el = allEls[i];
      for (let j = 0; j < urlAttrs.length; j++) {
        const attr = urlAttrs[j];
        const v = el.getAttribute(attr);
        if (v && v.indexOf('url(') !== -1) {
          const next = rewriteVal(v);
          if (next !== v) el.setAttribute(attr, next);
        }
      }
      ['href', 'xlink:href'].forEach(attr => {
        const v = el.getAttribute(attr);
        if (v && v.charAt(0) === '#') {
          const refId = v.slice(1);
          if (idMap.has(refId)) el.setAttribute(attr, '#' + idMap.get(refId));
        }
      });
    }
  }

  function applyPdfOrientationDom() {
    const isLand = RPT_STATE.pdfOrientation === 'landscape';
    let st = document.getElementById('pdf-dynamic-page-style');
    if (!st) {
      st = document.createElement('style');
      st.id = 'pdf-dynamic-page-style';
      document.head.appendChild(st);
    }
    st.textContent = `@media print { @page { size: A4 ${isLand ? 'landscape' : 'portrait'}; margin: 4mm; } }`;
    const root = document.getElementById('rpt-pdf-print-root');
    if (root) {
      root.classList.toggle('is-landscape', isLand);
      root.querySelectorAll('.pdf-sheet').forEach(sh => sh.classList.toggle('is-landscape', isLand));
    }
    document.querySelectorAll('[data-pdf-orient]').forEach(btn => {
      const on = btn.getAttribute('data-pdf-orient') === (isLand ? 'landscape' : 'portrait');
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
  }

  window.setPdfOrientation = function (orient) {
    const next = orient === 'landscape' ? 'landscape' : 'portrait';
    RPT_STATE.pdfOrientation = next;
    try { localStorage.setItem('pani_pdf_orient', next); } catch (e) {}
    applyPdfOrientationDom();
    const modal = document.getElementById('rpt-pdf-preview-modal');
    if (modal && !modal.classList.contains('hidden') && pdfPreviewPagesMeta && pdfPreviewPagesMeta.length) {
      const pagesEl = document.getElementById('rpt-pdf-prev-pages');
      if (pagesEl) pagesEl.textContent = `${pdfPreviewPagesMeta.length} Halaman A4 ${next === 'landscape' ? 'Landscape' : 'Portrait'}`;
      renderPdfPreviewClones(pdfPreviewPagesMeta);
    }
  };

  try {
    const savedOrient = localStorage.getItem('pani_pdf_orient');
    if (savedOrient === 'landscape' || savedOrient === 'portrait') RPT_STATE.pdfOrientation = savedOrient;
  } catch (e) {}
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyPdfOrientationDom);
    else applyPdfOrientationDom();
  }

  function fitPdfSheets(rootEl, pagesMeta) {
    if (!rootEl) return;
    const isLand = RPT_STATE.pdfOrientation === 'landscape';
    rootEl.classList.toggle('is-landscape', isLand);
    const sheets = rootEl.querySelectorAll('.pdf-sheet');
    sheets.forEach((sheet, idx) => {
      sheet.classList.toggle('is-landscape', isLand);
      // Isolasi ID SVG agar tidak bentrok dengan grafik tersembunyi di #panel-report / #panel-summary
      sheet.querySelectorAll('svg').forEach((svgEl, sIdx) => {
        if (!svgEl.dataset.pdfIdsIsolated) {
          isolatePreviewSvgIds(svgEl, `pdf_${idx}_${sIdx}_`);
          svgEl.dataset.pdfIdsIsolated = '1';
        }
      });
      const hdr = sheet.querySelector('.pdf-hdr');
      const ftr = sheet.querySelector('.pdf-ftr');
      const stage = sheet.querySelector('.pdf-stage');
      const canvas = sheet.querySelector('.pdf-canvas');
      if (!stage || !canvas) return;

      const sheetRect = sheet.getBoundingClientRect();
      const sheetH = Math.max(sheet.clientHeight || 0, sheetRect.height || 0) || (isLand ? 760 : 1088);
      const hdrH = hdr ? hdr.getBoundingClientRect().height : 36;
      const ftrH = ftr ? ftr.getBoundingClientRect().height : 16;
      const availH = Math.max(200, Math.floor(sheetH - hdrH - ftrH - 8));
      stage.style.height = availH + 'px';
      const stageRect = stage.getBoundingClientRect();
      const availW = Math.max(300, Math.floor(stageRect.width || stage.clientWidth || sheet.clientWidth || (isLand ? 1092 : 763)));

      const baseWidths = (pagesMeta && pagesMeta[idx] && pagesMeta[idx].widths) || [840, 920, 1020];
      const widths = isLand
        ? Array.from(new Set([Math.max(1060, availW), 1140, 1240, 1360, 1480])).sort((a, b) => a - b)
        : Array.from(new Set([Math.max(720, availW), 800, ...baseWidths, 1100])).sort((a, b) => a - b);
      let bestW = widths[0];
      let bestScore = -1;
      let bestFill = -1;
      let bestOverflow = Infinity;
      let bestMaxRatio = Infinity;

      canvas.style.zoom = '';
      canvas.style.transform = 'none';
      canvas.style.transformOrigin = '';
      for (let i = 0; i < widths.length; i++) {
        const w = widths[i];
        canvas.style.width = w + 'px';
        const h = Math.max(1, canvas.scrollHeight);
        const effW = Math.max(w, canvas.scrollWidth);
        const s = Math.min(availW / effW, availH / h, 1);
        const fillW = (effW * s) / availW;
        const ov = measurePdfTableOverflow(canvas);
        const betterScore = (s > bestScore + 0.015) || (Math.abs(s - bestScore) <= 0.015 && fillW > bestFill);
        const isBetter = (ov.overflowCount === 0 && bestOverflow > 0)
          || (ov.overflowCount === 0 && bestOverflow === 0 && betterScore)
          || (ov.overflowCount > 0 && bestOverflow > 0 && (
            ov.maxRatio < bestMaxRatio - 0.015
            || (Math.abs(ov.maxRatio - bestMaxRatio) <= 0.015 && betterScore)
          ));
        if (isBetter) {
          bestW = w;
          bestScore = s;
          bestFill = fillW;
          bestOverflow = ov.overflowCount;
          bestMaxRatio = ov.maxRatio;
        }
      }

      // Pass 2: Bila halaman terbatas tinggi sehingga menyisakan margin kiri/kanan lebar, lebarkan kanvas agar isi penuh sejajar header
      canvas.style.width = bestW + 'px';
      let finalH = Math.max(1, canvas.scrollHeight);
      let finalW = Math.max(bestW, canvas.scrollWidth);
      let rawScale = Math.min(availW / finalW, availH / finalH, 1);
      const maxCapW = isLand ? 1680 : 1340;
      if ((finalW * rawScale) < availW * 0.94 && rawScale < 0.99) {
        const targetW = Math.min(maxCapW, Math.max(bestW + 40, Math.floor(availW / rawScale)));
        canvas.style.width = targetW + 'px';
        const h2 = Math.max(1, canvas.scrollHeight);
        const w2 = Math.max(targetW, canvas.scrollWidth);
        const s2 = Math.min(availW / w2, availH / h2, 1);
        if (s2 >= rawScale * 0.96 && (w2 * s2) > (finalW * rawScale)) {
          bestW = targetW;
          finalH = h2;
          finalW = w2;
          rawScale = s2;
        } else {
          canvas.style.width = bestW + 'px';
        }
      }

      const scale = Math.min(availW / finalW, availH / finalH, 1) * 0.992;

      // Gunakan transform scale secara seragam di semua browser agar layout antara pratinjau & cetak 100% identik
      canvas.style.zoom = '';
      canvas.style.transformOrigin = 'top center';
      canvas.style.transform = `scale(${scale.toFixed(4)})`;
      sheet.setAttribute('data-pdf-scale', scale.toFixed(3));
      sheet.setAttribute('data-pdf-width', String(bestW));
    });
  }

  function preparePdfPagesIntoRoot(pages) {
    const root = document.getElementById('rpt-pdf-print-root');
    if (!root || !pages || !pages.length) return 0;
    root.innerHTML = pages.map(p => p.html).join('');
    root.classList.add('is-measuring');
    fitPdfSheets(root, pages);
    root.classList.remove('is-measuring');
    return pages.length;
  }

  function preparePdfPrintRoot(model) {
    return preparePdfPagesIntoRoot(buildPdfDocumentPages(model));
  }

  let pdfPrevTitle = null;
  let pdfPreviewPagesMeta = null;
  let activeCustomPdfMeta = null;
  let pdfPreviewResizeTimer = null;

  function renderPdfPreviewClones(pages) {
    const stage = document.getElementById('rpt-pdf-preview-stage');
    const printRoot = document.getElementById('rpt-pdf-print-root');
    if (!stage || !printRoot || !pages || !pages.length) return;

    applyPdfOrientationDom();
    const isLand = RPT_STATE.pdfOrientation === 'landscape';
    printRoot.classList.add('is-measuring');
    fitPdfSheets(printRoot, pages);

    const scrollBox = document.getElementById('rpt-pdf-preview-scroll');
    const maxPreviewW = Math.min(isLand ? 1120 : 960, Math.max(320, (scrollBox ? scrollBox.clientWidth : window.innerWidth) - 36));
    const orientLbl = isLand ? 'A4 Landscape' : 'A4 Portrait';

    stage.innerHTML = '';
    const builtSheets = Array.from(printRoot.querySelectorAll('.pdf-sheet'));
    builtSheets.forEach((sheet, idx) => {
      const sheetW = sheet.offsetWidth || (isLand ? 1092 : 763);
      const sheetH = sheet.offsetHeight || (isLand ? 760 : 1088);
      const viewScale = Math.min(1, maxPreviewW / sheetW);
      const frame = document.createElement('div');
      frame.className = 'pdf-preview-frame';
      frame.style.width = Math.round(sheetW * viewScale) + 'px';

      const bar = document.createElement('div');
      bar.className = 'pdf-preview-label';
      bar.innerHTML = `<span>Halaman ${idx + 1} / ${builtSheets.length} — ${esc(pages[idx].tag)}</span><span style="opacity:.8;font-size:10px">${orientLbl} · Fit ${Math.round(Number(sheet.getAttribute('data-pdf-scale') || 0.78) * 100)}%</span>`;

      const innerWrap = document.createElement('div');
      innerWrap.style.width = Math.round(sheetW * viewScale) + 'px';
      innerWrap.style.height = Math.round(sheetH * viewScale) + 'px';
      innerWrap.style.overflow = 'hidden';
      innerWrap.style.position = 'relative';

      const clone = sheet.cloneNode(true);
      clone.style.width = sheetW + 'px';
      clone.style.height = sheetH + 'px';
      // Isolasi ID SVG gradient secara tepat pada klon pratinjau agar tidak bentrok dengan #rpt-pdf-print-root
      clone.querySelectorAll('svg').forEach((svgEl, sIdx) => {
        isolatePreviewSvgIds(svgEl, `pv_${idx}_${sIdx}_`);
      });
      clone.style.transform = `scale(${viewScale.toFixed(4)})`;
      clone.style.transformOrigin = 'top left';
      clone.style.margin = '0';
      innerWrap.appendChild(clone);

      frame.appendChild(bar);
      frame.appendChild(innerWrap);
      stage.appendChild(frame);
    });

    printRoot.classList.remove('is-measuring');
  }

  function syncPrintRootFromPreview() {
    const stage = document.getElementById('rpt-pdf-preview-stage');
    const printRoot = document.getElementById('rpt-pdf-print-root');
    if (!stage || !printRoot) return 0;
    const previewSheets = Array.from(stage.querySelectorAll('.pdf-sheet'));
    if (!previewSheets.length) return 0;
    const isLand = RPT_STATE.pdfOrientation === 'landscape';
    printRoot.innerHTML = '';
    printRoot.classList.toggle('is-landscape', isLand);
    previewSheets.forEach((pSheet, idx) => {
      const sheetCopy = pSheet.cloneNode(true);
      // Hapus hanya transform skala tampilan layar pratinjau (viewScale); pertahankan ukuran & skala .pdf-canvas yang persis sama!
      sheetCopy.style.transform = '';
      sheetCopy.style.transformOrigin = '';
      sheetCopy.style.width = '';
      sheetCopy.style.height = '';
      sheetCopy.style.margin = '';
      sheetCopy.classList.toggle('is-landscape', isLand);
      // Isolasi ulang ID SVG agar tidak bentrok dengan DOM pratinjau yang tersembunyi saat print
      sheetCopy.querySelectorAll('svg').forEach((svgEl, sIdx) => {
        isolatePreviewSvgIds(svgEl, `prn_${idx}_${sIdx}_`);
      });
      printRoot.appendChild(sheetCopy);
    });
    return previewSheets.length;
  }

  function cleanupPdfPrintMode() {
    if (document.body) document.body.classList.remove('rpt-pdf-active');
    if (pdfPrevTitle !== null) {
      document.title = pdfPrevTitle;
      pdfPrevTitle = null;
    }
  }

  window.__openCustomPdfPreview = function (opts) {
    const modal = document.getElementById('rpt-pdf-preview-modal');
    const stage = document.getElementById('rpt-pdf-preview-stage');
    if (!modal || !stage || !opts || !Array.isArray(opts.pageSpecs) || !opts.pageSpecs.length) return;
    const specs = opts.pageSpecs.map((sp, i) => ({
      isHero: i === 0,
      tag: sp.tag,
      bodyHtml: sp.bodyHtml,
      widths: sp.widths || [860, 940, 1020]
    }));
    const pages = wrapPdfSheets(specs, {
      kicker: opts.kicker,
      title: opts.title,
      label: opts.label,
      metaLine: opts.metaLine,
      generatedAt: new Date()
    });
    activeCustomPdfMeta = {
      pages,
      fileTitle: opts.fileTitle || 'Laporan_LnD'
    };
    pdfPreviewPagesMeta = pages;

    const printRoot = document.getElementById('rpt-pdf-print-root');
    if (printRoot) printRoot.innerHTML = pages.map(p => p.html).join('');

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const orientLbl = RPT_STATE.pdfOrientation === 'landscape' ? 'A4 Landscape' : 'A4 Portrait';
    setTxt('rpt-pdf-prev-title', opts.modalTitle || `Pratinjau Dokumen PDF (${orientLbl} · Auto-Fit)`);
    setTxt('rpt-pdf-prev-sub', `${opts.title} · ${opts.label} · ${orientLbl} (auto-fit tanpa terpotong)`);
    setTxt('rpt-pdf-prev-pages', `${pages.length} Halaman ${orientLbl}`);

    modal.classList.remove('hidden');
    if (document.body) document.body.style.overflow = 'hidden';
    renderPdfPreviewClones(pages);
  };

  window.openReportPdfPreview = function () {
    const modal = document.getElementById('rpt-pdf-preview-modal');
    const stage = document.getElementById('rpt-pdf-preview-stage');
    if (!modal || !stage) return;
    activeCustomPdfMeta = null;
    renderReportDashboard(window.EXCEL_DATA || {});
    const model = lastReportModel || buildReportModel(window.EXCEL_DATA || {});
    const pages = buildPdfDocumentPages(model);
    pdfPreviewPagesMeta = pages;

    const printRoot = document.getElementById('rpt-pdf-print-root');
    if (printRoot) {
      printRoot.innerHTML = pages.map(p => p.html).join('');
    }

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const orientLbl = RPT_STATE.pdfOrientation === 'landscape' ? 'A4 Landscape' : 'A4 Portrait';
    setTxt('rpt-pdf-prev-title', `Pratinjau Dokumen PDF Laporan (${orientLbl} · Auto-Fit)`);
    setTxt('rpt-pdf-prev-sub', `${model.bounds.title} · ${model.bounds.label} · ${orientLbl} (auto-fit tanpa terpotong)`);
    setTxt('rpt-pdf-prev-pages', `${pages.length} Halaman ${orientLbl}`);

    modal.classList.remove('hidden');
    if (document.body) document.body.style.overflow = 'hidden';

    // Ukur & render setelah modal terbuka sehingga lebar kontainer scroll terhitung akurat
    renderPdfPreviewClones(pages);
  };

  window.closeReportPdfPreview = function () {
    const modal = document.getElementById('rpt-pdf-preview-modal');
    if (modal) modal.classList.add('hidden');
    pdfPreviewPagesMeta = null;
    activeCustomPdfMeta = null;
    if (pdfPreviewResizeTimer) { clearTimeout(pdfPreviewResizeTimer); pdfPreviewResizeTimer = null; }
    const panel = document.getElementById('panel-report');
    if (document.body && !(panel && panel.classList.contains('rpt-present'))) {
      document.body.style.overflow = '';
    }
  };

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        const pdfModal = document.getElementById('rpt-pdf-preview-modal');
        if (pdfModal && !pdfModal.classList.contains('hidden')) {
          window.closeReportPdfPreview();
          return;
        }
        const sessModal = document.getElementById('esc-sessions-modal');
        if (sessModal && !sessModal.classList.contains('hidden')) {
          window.closeExecSessionsModal();
          return;
        }
        const otherModal = document.getElementById('rpt-other-trainers-modal');
        if (otherModal && !otherModal.classList.contains('hidden')) {
          window.closeReportOtherTrainersModal();
          return;
        }
        const panel = document.getElementById('panel-report');
        if (panel && panel.classList.contains('rpt-present')) {
          window.toggleReportPresentation(false);
        }
      }
    });
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('resize', () => {
      const pdfModal = document.getElementById('rpt-pdf-preview-modal');
      if (!pdfModal || pdfModal.classList.contains('hidden') || !pdfPreviewPagesMeta) return;
      if (pdfPreviewResizeTimer) clearTimeout(pdfPreviewResizeTimer);
      pdfPreviewResizeTimer = setTimeout(() => {
        if (!pdfModal.classList.contains('hidden') && pdfPreviewPagesMeta) {
          renderPdfPreviewClones(pdfPreviewPagesMeta);
        }
      }, 150);
    });
    window.addEventListener('beforeprint', () => {
      const panel = document.getElementById('panel-report');
      const mekPanel = document.getElementById('panel-mekanikal');
      const mitraPanel = document.getElementById('panel-mitra');
      const pdfModal = document.getElementById('rpt-pdf-preview-modal');
      const modalOpen = Boolean(pdfModal && !pdfModal.classList.contains('hidden'));
      applyPdfOrientationDom();
      if (modalOpen && pdfPreviewPagesMeta && pdfPreviewPagesMeta.length && document.body && !document.body.classList.contains('rpt-pdf-active')) {
        if (pdfPrevTitle === null) pdfPrevTitle = document.title;
        if (activeCustomPdfMeta && activeCustomPdfMeta.fileTitle) {
          document.title = activeCustomPdfMeta.fileTitle;
        } else {
          const mCur = lastReportModel || buildReportModel(window.EXCEL_DATA || {});
          document.title = `Laporan_LnD_${mCur.bounds.shortFile}`;
        }
        // Gunakan halaman persis seperti yang tampil di Pratinjau Dokumen (tanpa membangun ulang)
        if (!syncPrintRootFromPreview()) {
          preparePdfPagesIntoRoot(activeCustomPdfMeta ? activeCustomPdfMeta.pages : pdfPreviewPagesMeta);
        }
        document.body.classList.add('rpt-pdf-active');
        return;
      }
      if (!modalOpen && mitraPanel && !mitraPanel.classList.contains('hidden') && typeof window.__mitraPdfPages === 'function' && typeof window.__mitraCurrentModel === 'function') {
        const mm = window.__mitraCurrentModel();
        const mPages = wrapPdfSheets(window.__mitraPdfPages(mm, { prefix: '' }).map((sp, i) => ({
          isHero: i === 0, tag: sp.tag, bodyHtml: sp.bodyHtml, widths: sp.widths
        })), { kicker: 'LAPORAN MONITORING MITRA & KONTRAKTOR', title: 'Laporan Monitoring Mitra & Kontraktor — Pani Gold Project', label: `${mm.periodLabel} · ${mm.companyLabel}`, generatedAt: new Date() });
        if (pdfPrevTitle === null) pdfPrevTitle = document.title;
        document.title = 'Laporan_Mitra_Kontraktor_Pani_Gold_Project';
        preparePdfPagesIntoRoot(mPages);
        if (document.body) document.body.classList.add('rpt-pdf-active');
        return;
      }
      if (!modalOpen && mekPanel && !mekPanel.classList.contains('hidden') && typeof window.__mekanikalPdfPages === 'function' && (typeof window.__mekanikalCurrentModel === 'function' || typeof window.__mekanikalReportModel === 'function')) {
        const m = typeof window.__mekanikalCurrentModel === 'function'
          ? window.__mekanikalCurrentModel()
          : window.__mekanikalReportModel(window.EXCEL_DATA || {}, {});
        const mPages = wrapPdfSheets(window.__mekanikalPdfPages(m, m.periodLabel, { prefix: '', preserveSort: true }).map((sp, i) => ({
          isHero: i === 0, tag: sp.tag, bodyHtml: sp.bodyHtml, widths: sp.widths
        })), { kicker: 'LAPORAN ASESMEN KOMPETENSI MEKANIKAL', title: 'Laporan Asesmen Mekanikal — Pani Gold Project', label: m.periodLabel, generatedAt: new Date() });
        if (pdfPrevTitle === null) pdfPrevTitle = document.title;
        document.title = 'Asesmen_Mekanikal_Pani_Gold_Project';
        preparePdfPagesIntoRoot(mPages);
        if (document.body) document.body.classList.add('rpt-pdf-active');
        return;
      }
      const reportActive = (panel && !panel.classList.contains('hidden')) || modalOpen;
      if (reportActive && document.body && !document.body.classList.contains('rpt-pdf-active')) {
        const model = lastReportModel || buildReportModel(window.EXCEL_DATA || {});
        if (pdfPrevTitle === null) pdfPrevTitle = document.title;
        document.title = `Laporan_LnD_${model.bounds.shortFile}`;
        preparePdfPrintRoot(model);
        document.body.classList.add('rpt-pdf-active');
      }
    });
    window.addEventListener('afterprint', cleanupPdfPrintMode);
    window.addEventListener('pagehide', cleanupPdfPrintMode);
    if (typeof window.matchMedia === 'function') {
      const printMql = window.matchMedia('print');
      const onPrintChange = ev => { if (!ev.matches) cleanupPdfPrintMode(); };
      if (typeof printMql.addEventListener === 'function') printMql.addEventListener('change', onPrintChange);
      else if (typeof printMql.addListener === 'function') printMql.addListener(onPrintChange);
    }
  }

  window.exportReportPDF = function () {
    const pdfModal = document.getElementById('rpt-pdf-preview-modal');
    const modalOpen = Boolean(pdfModal && !pdfModal.classList.contains('hidden'));
    let pageCount = 0;
    if (modalOpen && pdfPreviewPagesMeta && pdfPreviewPagesMeta.length) {
      // Cetak persis sama dengan halaman yang sedang ditampilkan di Pratinjau Dokumen (tidak dibangun/diukur ulang)
      pageCount = syncPrintRootFromPreview() || preparePdfPagesIntoRoot(activeCustomPdfMeta ? activeCustomPdfMeta.pages : pdfPreviewPagesMeta);
      if (pdfPrevTitle === null) pdfPrevTitle = document.title;
      if (activeCustomPdfMeta && activeCustomPdfMeta.fileTitle) {
        document.title = activeCustomPdfMeta.fileTitle;
      } else {
        const mCur = lastReportModel || buildReportModel(window.EXCEL_DATA || {});
        document.title = `Laporan_LnD_${mCur.bounds.shortFile}`;
      }
    } else {
      activeCustomPdfMeta = null;
      renderReportDashboard(window.EXCEL_DATA || {});
      const model = lastReportModel || buildReportModel(window.EXCEL_DATA || {});
      pageCount = preparePdfPrintRoot(model);
      if (pdfPrevTitle === null) pdfPrevTitle = document.title;
      document.title = `Laporan_LnD_${model.bounds.shortFile}`;
    }
    applyPdfOrientationDom();
    if (document.body) document.body.classList.add('rpt-pdf-active');
    try {
      window.print();
    } catch (err) {
      cleanupPdfPrintMode();
      notify('Gagal membuka dialog cetak PDF: ' + (err && err.message ? err.message : 'kesalahan browser'), 'warning');
      return;
    }
    if (pageCount > 0) {
      const orientLbl = RPT_STATE.pdfOrientation === 'landscape' ? 'A4 Landscape' : 'A4 Portrait';
      notify(`Dokumen PDF disiapkan (${pageCount} halaman ${orientLbl}, auto-fit).`, 'success');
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
  // =========================================================================
  // MODAL DETAIL IKON MATA (Pelatihan, Departemen & Breakdown Bulanan)
  // =========================================================================
  window.closeLndEyeDetailModal = function () {
    const m = document.getElementById('lnd-eye-detail-modal');
    if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', ev => {
      if (ev.key === 'Escape') {
        const m = document.getElementById('lnd-eye-detail-modal');
        if (m && !m.classList.contains('hidden')) window.closeLndEyeDetailModal();
      }
    });
  }

  window.openLndEyeDetail = function (kind, keyOrIdx, extra) {
    const modal = document.getElementById('lnd-eye-detail-modal');
    if (!modal) return;
    const badgeEl = document.getElementById('lnd-eye-modal-badge');
    const codeEl = document.getElementById('lnd-eye-modal-code');
    const titleEl = document.getElementById('lnd-eye-modal-title');
    const subEl = document.getElementById('lnd-eye-modal-sub');
    const bodyEl = document.getElementById('lnd-eye-modal-body');
    const actEl = document.getElementById('lnd-eye-modal-actions');

    const statBox = (lbl, val, cls, sub) => `<div class="rounded-lg border border-[#E7E2D6] bg-[#FAF9F5] p-2.5 text-center">
      <div class="text-[10px] font-semibold uppercase tracking-wide text-[#6B7280]">${esc(lbl)}</div>
      <div class="text-base font-bold tabular-nums mt-0.5 ${cls || 'text-[#1D3B2F]'}">${val}</div>
      ${sub ? `<div class="text-[10px] text-[#6B7280] mt-0.5">${esc(sub)}</div>` : ''}
    </div>`;

    const showModal = ({ badge, badgeCls, code, title, sub, bodyHtml, actionsHtml }) => {
      if (badgeEl) {
        badgeEl.textContent = badge || 'Detail';
        badgeEl.className = 'inline-flex px-2 py-0.5 rounded border text-[10.5px] font-semibold ' + (badgeCls || 'bg-[#ECFDF5] border-[#BBF7D0] text-[#065F46]');
      }
      if (codeEl) {
        codeEl.textContent = code || '';
        codeEl.classList.toggle('hidden', !code);
      }
      if (titleEl) titleEl.textContent = title || '—';
      if (subEl) subEl.textContent = sub || '';
      if (bodyEl) bodyEl.innerHTML = bodyHtml || '';
      if (actEl) actEl.innerHTML = actionsHtml || '';
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    };

    if (kind === 'manpower') {
      const rows = window.__lndSummaryManpowerRows || [];
      const d = rows[Number(keyOrIdx)];
      if (!d) return;
      const intPct = d.total ? (d.internal / d.total) * 100 : 0;
      const mitPct = d.total ? (d.mitra / d.total) * 100 : 0;
      showModal({
        badge: 'Manpower Departemen',
        title: d.name,
        sub: `Kontribusi ${d.share.toFixed(1)}% dari total ${fmtInt(d.grandTotal)} personel aktif`,
        bodyHtml: `
          <div class="grid grid-cols-3 gap-2">
            ${statBox('Total Aktif', fmtInt(d.total), 'text-[#1D3B2F]')}
            ${statBox('Internal', fmtInt(d.internal), 'text-[#1D3B2F]', intPct.toFixed(1) + '%')}
            ${statBox('Mitra', fmtInt(d.mitra), 'text-[#8A5F0F]', mitPct.toFixed(1) + '%')}
          </div>
          <div class="flex flex-col gap-1.5">
            <div class="flex justify-between text-[11px] font-semibold"><span>Proporsi Internal vs Mitra</span><span class="tabular-nums">${intPct.toFixed(1)}% / ${mitPct.toFixed(1)}%</span></div>
            <div class="h-3 rounded-full bg-[#EFECE6] overflow-hidden flex">
              <div class="h-full bg-[#1D3B2F]" style="width:${intPct.toFixed(1)}%"></div>
              <div class="h-full bg-[#B8862D]" style="width:${mitPct.toFixed(1)}%"></div>
            </div>
          </div>`,
        actionsHtml: `<button type="button" onclick="closeLndEyeDetailModal(); jumpToEmpMatrixDept(${JSON.stringify(d.name).replace(/"/g, '&quot;')})" class="px-3 py-1.5 rounded-md border border-[#D8D3C8] bg-white hover:bg-[#F3F1EC] text-xs font-semibold text-[#1D3B2F] cursor-pointer">Buka Matriks Karyawan ↗</button>`
      });
      return;
    }

    if (kind === 'summary-safety') {
      const rows = window.__lndSummarySafetyRows || [];
      const r = rows[Number(keyOrIdx)];
      if (!r) return;
      const depts = (r.deptBreakdown || []).slice().sort((a, b) => (b.pending || b.undone || 0) - (a.pending || a.undone || 0)).slice(0, 8);
      const maxPend = Math.max(1, ...depts.map(x => x.pending || x.undone || 0));
      const deptHtml = depts.length ? `<div class="flex flex-col gap-1.5 pt-1">
        <div class="text-[11px] font-bold text-[#1D3B2F]">Departemen Belum Selesai Terbanyak</div>
        ${depts.filter(x => (x.pending || x.undone || 0) > 0).map(x => {
          const pend = x.pending != null ? x.pending : (x.undone || 0);
          const w = Math.max(4, (pend / maxPend) * 100);
          return `<div class="grid grid-cols-[minmax(0,42%)_1fr_auto] items-center gap-2 text-[11px]">
            <span class="truncate font-medium">${esc(x.dept || x.name || '-')}</span>
            <div class="h-2 rounded-full bg-[#EFECE6] overflow-hidden"><div class="h-full rounded-full bg-[#C83232]" style="width:${w.toFixed(1)}%"></div></div>
            <span class="font-mono font-semibold text-[#C83232] tabular-nums">${fmtInt(pend)} belum</span>
          </div>`;
        }).join('') || '<p class="text-[11px] text-[#15803D] font-medium">Semua departemen sudah selesai 100%.</p>'}
      </div>` : '';
      showModal({
        badge: 'Safety Mandatory (JCS Internal)',
        code: r.code && r.code !== '-' ? r.code : '',
        title: r.title,
        sub: 'Data live Matriks JCS × Manpower Internal × Training Realization',
        bodyHtml: `
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            ${statBox('Target Wajib', fmtInt(r.target))}
            ${statBox('Selesai (Done)', fmtInt(r.done), 'text-[#15803D]')}
            ${statBox('Belum (Undone)', fmtInt(r.undone), r.undone > 0 ? 'text-[#C83232]' : 'text-[#9CA3AF]')}
            ${statBox('Pencapaian', r.pct.toFixed(1) + '%', r.pct >= 75 ? 'text-[#15803D]' : (r.pct >= 50 ? 'text-[#B45309]' : 'text-[#C83232]'))}
          </div>
          <div class="h-2.5 rounded-full bg-[#EFECE6] overflow-hidden"><div class="h-full rounded-full" style="width:${Math.min(100, r.pct).toFixed(1)}%;background:${r.pct >= 75 ? '#15803D' : (r.pct >= 50 ? '#C2923E' : '#C83232')}"></div></div>
          ${deptHtml}`,
        actionsHtml: `<button type="button" onclick="closeLndEyeDetailModal(); jumpToComplianceSearch(${JSON.stringify(r.title).replace(/"/g, '&quot;')})" class="px-3 py-1.5 rounded-md border border-[#D8D3C8] bg-white hover:bg-[#F3F1EC] text-xs font-semibold text-[#1D3B2F] cursor-pointer">Buka di Kepatuhan Pelatihan ↗</button>`
      });
      return;
    }

    if (kind === 'rpt-safety-mod') {
      const pack = window.__lndScopeEyeData || {};
      const m = pack.sm && pack.sm.jcsModules && pack.sm.jcsModules[Number(keyOrIdx)];
      if (!m) return;
      const topDepts = m.topPendingDepts || [];
      const maxPend = Math.max(1, ...topDepts.map(d => d.undone || 0));
      showModal({
        badge: 'Safety Mandatory · JCS Internal',
        code: m.code && m.code !== '-' ? m.code : '',
        title: m.title,
        sub: `Periode ${pack.periodLabel || ''}`,
        bodyHtml: `
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            ${statBox('Target Wajib', m.mapped ? fmtInt(m.target) : '—')}
            ${statBox('Done (JCS)', m.mapped ? fmtInt(m.done) : '—', 'text-[#15803D]')}
            ${statBox('Undone', m.mapped ? fmtInt(m.undone) : '—', m.undone > 0 ? 'text-[#C83232]' : 'text-[#9CA3AF]')}
            ${statBox('% Done', m.mapped && m.target > 0 ? Number(m.pct || 0).toFixed(1) + '%' : '—', m.pct >= 75 ? 'text-[#15803D]' : (m.pct >= 50 ? 'text-[#B45309]' : 'text-[#C83232]'))}
          </div>
          <div class="grid grid-cols-3 gap-2">
            ${statBox('Sesi Periode', fmtInt(m.sessions || 0))}
            ${statBox('Jam Belajar', fmtHrs(m.hours || 0) + ' j', 'text-[#8A5F0F]')}
            ${statBox('Realisasi Int / Mitra', `${fmtInt(m.realInt || 0)} / ${fmtInt(m.realExt || 0)}`, 'text-[#1D3B2F]', `Total ${fmtInt(m.realTotal || 0)}`)}
          </div>
          ${topDepts.length ? `<div class="flex flex-col gap-1.5 pt-1">
            <div class="text-[11px] font-bold text-[#1D3B2F]">Departemen Belum Ambil Terbanyak</div>
            ${topDepts.map(d => `<div class="grid grid-cols-[minmax(0,45%)_1fr_auto] items-center gap-2 text-[11px]">
              <span class="truncate font-medium">${esc(d.name)}</span>
              <div class="h-2 rounded-full bg-[#EFECE6] overflow-hidden"><div class="h-full rounded-full bg-[#C83232]" style="width:${Math.max(5, (d.undone / maxPend) * 100).toFixed(1)}%"></div></div>
              <span class="font-mono font-semibold text-[#C83232] tabular-nums">${fmtInt(d.undone)}</span>
            </div>`).join('')}
          </div>` : ''}`,
        actionsHtml: `<button type="button" onclick="closeLndEyeDetailModal(); jumpToComplianceSearch(${JSON.stringify(m.title).replace(/"/g, '&quot;')})" class="px-3 py-1.5 rounded-md border border-[#D8D3C8] bg-white hover:bg-[#F3F1EC] text-xs font-semibold text-[#1D3B2F] cursor-pointer">Buka di Kepatuhan Pelatihan ↗</button>`
      });
      return;
    }

    if (kind === 'rpt-safety-dept') {
      const pack = window.__lndScopeEyeData || {};
      const d = pack.sm && pack.sm.jcsDepts && pack.sm.jcsDepts[Number(keyOrIdx)];
      if (!d) return;
      showModal({
        badge: 'Departemen · Safety Mandatory',
        title: d.name,
        sub: `Matriks JCS Internal · ${fmtInt(d.mp || 0)} Manpower Internal`,
        bodyHtml: `
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            ${statBox('Manpower', fmtInt(d.mp || 0))}
            ${statBox('Target Wajib', fmtInt(d.target || 0))}
            ${statBox('Done', fmtInt(d.done || 0), 'text-[#15803D]')}
            ${statBox('Undone', fmtInt(d.undone || 0), d.undone > 0 ? 'text-[#C83232]' : 'text-[#9CA3AF]', d.target > 0 ? Number(d.pct || 0).toFixed(1) + '% selesai' : '')}
          </div>`,
        actionsHtml: `<button type="button" onclick="closeLndEyeDetailModal(); jumpToEmpMatrixDept(${JSON.stringify(d.name).replace(/"/g, '&quot;')})" class="px-3 py-1.5 rounded-md border border-[#D8D3C8] bg-white hover:bg-[#F3F1EC] text-xs font-semibold text-[#1D3B2F] cursor-pointer">Buka Matriks Karyawan ↗</button>`
      });
      return;
    }

    if (kind === 'rpt-ind-topic') {
      const pack = window.__lndScopeEyeData || {};
      const tp = pack.ind && pack.ind.topicDetail && pack.ind.topicDetail[Number(keyOrIdx)];
      if (!tp) return;
      const depts = tp.depts || [];
      const trainers = tp.trainers || [];
      showModal({
        badge: 'Induksi (Induction)',
        badgeCls: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]',
        title: tp.label,
        sub: `Periode ${pack.periodLabel || ''}`,
        bodyHtml: `
          <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
            ${statBox('Sesi', fmtInt(tp.sessions || 0))}
            ${statBox('Orang Unik', fmtInt(tp.people || 0))}
            ${statBox('Peserta', fmtInt(tp.total || 0))}
            ${statBox('Done', fmtInt(tp.done || 0), 'text-[#15803D]', fmtPct(tp.pct, tp.total > 0))}
            ${statBox('Jam Belajar', fmtHrs(tp.hours || 0) + ' j', 'text-[#8A5F0F]')}
          </div>
          ${depts.length ? `<div><div class="text-[11px] font-bold text-[#1D3B2F] mb-1.5">Departemen Terlibat (${depts.length})</div><div class="flex flex-wrap gap-1.5">${depts.map(x => `<span class="px-2 py-0.5 rounded-full bg-[#F3F1EC] border border-[#E5E0D5] text-[11px] font-medium text-[#374151]">${esc(x)}</span>`).join('')}</div></div>` : ''}
          ${trainers.length ? `<div><div class="text-[11px] font-bold text-[#1D3B2F] mb-1.5">Trainer (${trainers.length})</div><div class="flex flex-wrap gap-1.5">${trainers.map(x => `<span class="px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] font-medium text-[#1D4ED8]">${esc(x)}</span>`).join('')}</div></div>` : ''}`,
        actionsHtml: ''
      });
      return;
    }

    if (kind === 'rpt-ind-dept') {
      const pack = window.__lndScopeEyeData || {};
      const d = pack.ind && pack.ind.deptDetail && pack.ind.deptDetail[Number(keyOrIdx)];
      if (!d) return;
      showModal({
        badge: 'Departemen · Induksi',
        badgeCls: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]',
        title: d.name,
        sub: `Periode ${pack.periodLabel || ''}`,
        bodyHtml: `
          <div class="grid grid-cols-3 gap-2">
            ${statBox('Total Peserta', fmtInt(d.total || 0))}
            ${statBox('Done', fmtInt(d.done || 0), 'text-[#15803D]')}
            ${statBox('% Done', fmtPct(d.pct, d.total > 0), 'text-[#15803D]')}
          </div>`,
        actionsHtml: ''
      });
      return;
    }

    if (kind === 'month') {
      const store = (window.__lndMonthlyModalData && window.__lndMonthlyModalData[extra || 'summary']) || null;
      if (!store) return;
      const found = store.rowsData.find(x => x.m.monthKey === keyOrIdx);
      if (!found) return;
      const { m, g } = found;
      const sc = store.sc;
      const compTxt = (store.activeProg === 'all' || store.activeProg === 'safety')
        ? (m.jcsPct != null && m.jcsTarget > 0 ? `${m.jcsPct.toFixed(1)}%` : '—')
        : (g.recTotal > 0 ? `${calcPct(g.recDone, g.recTotal).toFixed(0)}%` : '—');
      const compSub = (store.activeProg === 'all' || store.activeProg === 'safety')
        ? `${fmtInt(m.jcsDone || 0)}/${fmtInt(m.jcsTarget || 0)} JCS${m.jcsAdded > 0 ? ` (+${fmtInt(m.jcsAdded)})` : ''}${m.mitraSafetyTotal > 0 ? ` · Mitra ${fmtInt(m.mitraSafetyDone)}/${fmtInt(m.mitraSafetyTotal)}` : ''}`
        : `Int ${fmtInt(g.recIntDone)}/${fmtInt(g.recIntTotal)} · Mitra ${fmtInt(g.recExtDone)}/${fmtInt(g.recExtTotal)}`;
      const drillFn = store.srcKind === 'report' ? 'drilldownReportMonth' : 'drilldownExecScorecardMonth';
      showModal({
        badge: 'Detail Bulanan',
        title: `${m.fullLabel || (m.label + ' ' + sc.period)}`,
        sub: `Filter program: ${store.activeProg === 'all' ? 'Semua Program' : store.activeProg.toUpperCase()}`,
        bodyHtml: `
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
            ${statBox('Training Sessions', fmtInt(g.sessions || 0) + ' sesi', 'text-[#1D3B2F]', `Kh. Int ${fmtInt(g.sessionsIntOnly || 0)} · Mitra ${fmtInt(g.sessionsExtOnly || 0)} · Camp ${fmtInt(g.sessionsMixed || 0)}${g.planned > 0 ? ` · Jdwl ${fmtInt(g.planned)}` : ''}`)}
            ${statBox('Learning Hours', fmtHrs(g.manHours || 0) + ' j', 'text-[#8A5F0F]', `Int ${fmtHrs(g.intHours || 0)} · Mitra ${fmtHrs(g.extHours || 0)}${g.teachHours > 0 ? ` · Ajar ${fmtHrs(g.teachHours)}` : ''}`)}
            ${statBox('Employees Trained', fmtInt(g.unique || 0) + ' org', 'text-[#1D3B2F]', `Int ${fmtInt(g.intUnique || 0)} · Mitra ${fmtInt(g.extUnique || 0)} · Hadir ${fmtInt(g.attDone || 0)}`)}
            ${statBox('Kepatuhan', compTxt, 'text-[#15803D]', compSub)}
            ${statBox('Assessments', fmtInt(g.assessTotal || 0), 'text-[#1D4ED8]', `Int ${fmtInt(g.assessInt || 0)} · Mitra ${fmtInt(g.assessExt || 0)}${g.assessEval > 0 ? ` · Lulus ${calcPct(g.assessPass, g.assessEval).toFixed(0)}%` : ''}`)}
            ${statBox('Program Aktif', fmtInt(g.initiativesCount || 0) + ' prog', 'text-[#1D3B2F]')}
          </div>`,
        actionsHtml: `<button type="button" onclick="closeLndEyeDetailModal(); ${drillFn}('${esc(m.monthKey)}')" class="px-3 py-1.5 rounded-md bg-[#1D3B2F] text-white hover:bg-[#2A5241] text-xs font-semibold cursor-pointer">Buka Snapshot ${esc(m.label)} ${esc(sc.period)} ↗</button>`
      });
      return;
    }

    if (kind === 'month-table') {
      const store = (window.__lndMonthlyModalData && window.__lndMonthlyModalData[extra || 'summary']) || null;
      if (!store) return;
      const drillFn = store.srcKind === 'report' ? 'drilldownReportMonth' : 'drilldownExecScorecardMonth';
      const rowsHtml = store.rowsData.map(({ m, g }) => {
        const compTxt = (store.activeProg === 'all' || store.activeProg === 'safety')
          ? (m.jcsPct != null && m.jcsTarget > 0 ? `${m.jcsPct.toFixed(1)}%` : '—')
          : (g.recTotal > 0 ? `${calcPct(g.recDone, g.recTotal).toFixed(0)}%` : '—');
        return `<tr class="hover:bg-[#FAF9F5] cursor-pointer" onclick="closeLndEyeDetailModal(); ${drillFn}('${esc(m.monthKey)}')">
          <td class="py-1.5 px-2 font-semibold text-[#1D3B2F]">${esc(m.label)} ${esc(store.sc.period)}</td>
          <td class="py-1.5 px-2 text-right font-mono">${fmtInt(g.sessions || 0)}</td>
          <td class="py-1.5 px-2 text-right font-mono">${fmtHrs(g.manHours || 0)} j</td>
          <td class="py-1.5 px-2 text-right font-mono">${fmtInt(g.unique || 0)}</td>
          <td class="py-1.5 px-2 text-right font-mono font-semibold text-[#15803D]">${compTxt}</td>
          <td class="py-1.5 px-2 text-right font-mono">${fmtInt(g.assessTotal || 0)}</td>
        </tr>`;
      }).join('');
      const t = store.totals;
      showModal({
        badge: 'Rekap Tabel Bulanan',
        title: `Breakdown Bulanan — Tahun ${store.sc.period}`,
        sub: 'Klik baris bulan untuk langsung membuka snapshot Monthly bulan tersebut.',
        bodyHtml: `<div class="overflow-x-auto rounded border border-[#E7E2D6]">
          <table class="w-full text-left text-xs">
            <thead class="bg-[#F6F4EC] text-[10.5px] uppercase text-[#4B5563]">
              <tr><th class="py-1.5 px-2">Bulan</th><th class="py-1.5 px-2 text-right">Sesi</th><th class="py-1.5 px-2 text-right">Jam</th><th class="py-1.5 px-2 text-right">Peserta</th><th class="py-1.5 px-2 text-right">Kepatuhan</th><th class="py-1.5 px-2 text-right">Asesmen</th></tr>
            </thead>
            <tbody class="divide-y divide-[#F1EEE6]">${rowsHtml}</tbody>
            <tfoot class="bg-[#F5F2EA] font-bold text-[#1D3B2F] border-t border-[#DED7C6]">
              <tr><td class="py-1.5 px-2">Total ${esc(store.sc.period)}</td><td class="py-1.5 px-2 text-right font-mono">${fmtInt(t.totSess)}</td><td class="py-1.5 px-2 text-right font-mono">${fmtHrs(t.totHrs)} j</td><td class="py-1.5 px-2 text-right font-mono">${fmtInt(t.totEmp)}</td><td class="py-1.5 px-2 text-right font-mono">${esc(t.totCompVal)}</td><td class="py-1.5 px-2 text-right font-mono">${fmtInt(t.totAss)}</td></tr>
            </tfoot>
          </table>
        </div>`,
        actionsHtml: ''
      });
      return;
    }

    if (kind === 'daily-day') {
      const payload = keyOrIdx || {};
      const day = payload.day;
      if (!day) return;
      const sessions = day.sessionList || [];
      const uLbl = payload.unitLabel || 'peserta';
      const rowsHtml = sessions.length ? sessions.map((s, idx) => `<tr>
        <td class="py-1.5 px-2 text-center font-mono text-[#6B7280]">${idx + 1}</td>
        <td class="py-1.5 px-2">
          <div class="font-semibold text-[#1F2937]">${esc(s.topic)}</div>
          ${s.trainer || s.source ? `<div class="text-[10px] text-[#6B7280]">${esc([s.trainer ? 'Trainer: ' + s.trainer : '', s.source].filter(Boolean).join(' · '))}</div>` : ''}
        </td>
        <td class="py-1.5 px-2 text-right font-mono font-semibold text-[#1D3B2F]">${fmtInt(s.total)}</td>
        <td class="py-1.5 px-2 text-right font-mono text-[#4B5563]">${s.hours > 0 ? fmtHrs(s.hours) + ' j' : '—'}</td>
      </tr>`).join('') : '<tr><td colspan="4" class="py-4 text-center text-[#6B7280]">Tidak ada sesi tercatat pada tanggal ini.</td></tr>';

      showModal({
        badge: 'Rincian Harian',
        badgeCls: 'bg-[#F8ECD0] border-[#DFC994] text-[#7A5208]',
        title: day.fullDateLabel,
        sub: payload.title || 'Rincian jumlah peserta & sesi training pada tanggal ini',
        bodyHtml: `
          <div class="grid grid-cols-3 gap-2">
            ${statBox('Jumlah Sesi', fmtInt(day.sessions) + ' sesi', 'text-[#8A5F0F]')}
            ${statBox('Jumlah ' + uLbl, fmtInt(day.total), 'text-[#1D3B2F]')}
            ${statBox('Jam Belajar', day.hours > 0 ? fmtHrs(day.hours) + ' j' : '—', 'text-[#8A5F0F]')}
          </div>
          <div class="overflow-x-auto rounded border border-[#E7E2D6]">
            <table class="w-full text-left text-xs">
              <thead class="bg-[#F6F4EC] text-[10.5px] uppercase text-[#4B5563]">
                <tr><th class="py-1.5 px-2 w-8 text-center">No</th><th class="py-1.5 px-2">Sesi / Topik Pelatihan</th><th class="py-1.5 px-2 text-right">Peserta</th><th class="py-1.5 px-2 text-right">Jam</th></tr>
              </thead>
              <tbody class="divide-y divide-[#F1EEE6]">${rowsHtml}</tbody>
            </table>
          </div>`,
        actionsHtml: ''
      });
    }
  };
})();
