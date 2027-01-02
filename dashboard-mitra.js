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
    heGroup: 'company',   // 'company' | 'training'
    safetyGroup: 'company', // 'company' | 'topic'
    indGroup: 'company',    // 'company' | 'topic'
    realSubFilter: 'non_he', // 'non_he' | 'all'
    realGroup: 'company', // 'company' | 'training'
    weeklyProg: 'all',    // 'all' | 'safety_mandatory' | 'induction' | 'he_training' | 'non_he'
    dailyProg: 'all',     // 'all' | 'safety_mandatory' | 'induction' | 'he_training' | 'non_he'
    topCoProg: 'all',     // 'all' | 'safety_mandatory' | 'induction' | 'he_training'
    safetyPage: 1,
    indPage: 1,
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
    yearKey: null,
    hireKey: null,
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
  const INDUCTION_RE = /induction|induksi|orientasi|orientation|site\s*induction|general\s*ohs(?:e)?|ohs(?:e)?\s*induction|specific\s*area/i;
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

  // Daftar terkunci perusahaan Mitra & Kontraktor (59 PT non-internal).
  // 11 entitas di manpower_internal / internal MDKA-Pani (Sangati, Elabram, GSM, MMI, MMN,
  // MMS, Merdeka Teknis Servis, PBT, PIN, Panua, PETS) dikecualikan secara eksplisit dan juga
  // diverifikasi ulang terhadap roster manpower_internal saat runtime.
  const LOCKED_MITRA_COMPANIES = [
    { label: 'BUMDES HULAWA MANDIRI' },
    { label: 'PT AGI PERKASA KONSTRUKSI' },
    { label: 'PT AIN MITRA OUTSOURCE' },
    { label: 'PT AIN PUTERI TERATAI', aliases: ['apt'] },
    { label: 'PT ALTRAK 1978' },
    { label: 'PT ANDALAN DUTA EKA NUSANTARA', aliases: ['aden'] },
    { label: 'PT ARNET JAYA ABADI' },
    { label: 'PT BAGONG DEKAKA MAKMUR', aliases: ['bagong'] },
    { label: 'PT BAJRA MANDALASAKTI', aliases: ['bajra mandala sakti', 'bms'] },
    { label: 'PT BINTANG MANDIRI PERKASA DRILL', aliases: ['bmp'] },
    { label: 'PT BINTANG TEKNIK NYATA (BTN)', aliases: ['bintang teknik nyata', 'btn'] },
    { label: 'PT CIPTA KRIDA BAHARI' },
    { label: 'PT CITRAMEGAH KARUNIA BERSAMA', aliases: ['citra megah karunia bersama'] },
    { label: 'PT CNTIM CONSTRUCTION INDONESIA (MCC6)', aliases: ['cntim construction indonesia', 'mcc6', 'mcc 6'] },
    { label: 'PT EPIROC SOUTHERN ASIA' },
    { label: 'PT ETI FIRE SYSTEM', aliases: ['eti fire systems'] },
    { label: 'PT GARDATAMA NUSANTARA' },
    { label: 'PT GEO SINERGI UTAMA (GSU)', aliases: ['geo sinergi utama', 'gsu'] },
    { label: 'PT GLOBAL ARROW' },
    { label: 'PT GOBEL DHARMA SARANA KARYA' },
    { label: 'PT HEXINDO ADIPERKASA' },
    { label: 'PT HILLCONJAYA SUKSES', aliases: ['hillcon jaya sukses', 'hillcon', 'hilcon', 'hjs'] },
    { label: 'PT HIMA MITRA REKAYASA (HMR)', aliases: ['hima mitra rekayasa', 'hmr'] },
    { label: 'PT HINO MOTORS SALES INDONESIA', aliases: ['hino motor sales indonesia'] },
    { label: 'PT INDO GLOBAL TRACTOR', aliases: ['indo global tractors'] },
    { label: 'PT INDOSUKSES SARANA UTAMA', aliases: ['indo sukses sarana utama'] },
    { label: 'PT INDOTRAKTOR UTAMA (ITR)', aliases: ['indotraktor utama', 'indotracktor utama itr', 'indotracktor utama', 'itr'] },
    { label: 'PT INDOTRUCK UTAMA', aliases: ['indotruck'] },
    { label: 'PT INTERTEK UTAMA SERVICES', aliases: ['intertek utama service', 'intertek'] },
    { label: 'PT KARYA SATYA BUANA INDONESIA', aliases: ['ksbi', 'kbsi', 'ksbi mcc 15'] },
    { label: 'PT LINTECH DUTA PRATAMA' },
    { label: 'PT MCC 15 ENGINEERING & CONSTRUCTION', aliases: ['mcc15 engineering construction', 'mcc 15', 'mcc15', 'mcc15 15', 'mcc 15 15'] },
    { label: 'PT MITRA PROFITAMAS MOTOR' },
    { label: 'PT MULTINDO TECHNOLOGY UTAMA' },
    { label: 'PT NUR MIKAYLA YAKIN', aliases: ['nur mikayla', 'nmy'] },
    { label: 'PT OMEGA DRILLING SERVICE', aliases: ['omega drilling services'] },
    { label: 'PT ORICA MINING SERVICE', aliases: ['orica mining services', 'orica'] },
    { label: 'PT PARTS SENTRA INDOMANDIRI', aliases: ['part sentra indomandiri', 'parts sentra indo mandiri', 'psi'] },
    { label: 'PT PERUSAHAAN LISTRIK NEGARA (PLN-NUSA DAYA)', aliases: ['perusahaan listrik negara pln nusa daya', 'pln nusa daya', 'pln nusadaya', 'perusahaan listrik negara nusa daya'] },
    { label: 'PT PERUSAHAAN LISTRIK NEGARA NPC', aliases: ['pln npc'] },
    { label: 'PT POWER CHINA INDONESIA-SINOHYDRO', aliases: ['power china indonesia', 'powerchina indonesia sinohydro', 'powerchina indonesia', 'sinohydro'] },
    { label: 'PT SAMUDERA MULIA ABADI' },
    { label: 'PT SANDVIK', aliases: ['sandvik mining and construction indonesia', 'sandvik mining construction indonesia'] },
    { label: 'PT SATRIA JAYA SULTRA' },
    { label: 'PT SOLUSI GEOTEK OPTIMA' },
    { label: 'PT SUPERKRANE MITRA UTAMA', aliases: ['super crane mitra utama', 'supercrane', 'superkrane'] },
    { label: 'PT TECTONA MITRA UTAMA' },
    { label: 'PT TETRASA GEOSININDO' },
    { label: 'PT TRAKINDO UTAMA' },
    { label: 'PT TRANS CONTINENT', aliases: ['transcontinent'] },
    { label: 'PT UNITED TRACTOR', aliases: ['united tractors'] },
    { label: 'PT UNITEDA ARKATO', aliases: ['arkato'] },
    { label: 'PT UNIVERSAL ZION INDONESIA' },
    { label: 'PT WAHANA HUTAMA KARYA', aliases: ['whk'] },
    { label: 'PT BUREAU VERITAS INDONESIA' },
    { label: 'PT CIPTA HARMONI SELARAS' },
    { label: 'PT GEOTECHNICAL & ENVIRONMENTAL SERVICES INDONESIA', aliases: ['gesi wsp', 'gesi'] },
    { label: 'PT MULTITAMA INDONESIA (MTI)', aliases: ['multitama indonesia', 'mti'] },
    { label: 'PT BELENGKONG MINERAL RESOURCES', aliases: ['bmr'] }
  ];

  const LOCKED_MITRA_BY_KEY = new Map();
  const LOCKED_MITRA_LABEL_BY_KEY = new Map();
  LOCKED_MITRA_COMPANIES.forEach(item => {
    const primaryKey = companyNormKey(item.label);
    const entry = { key: primaryKey, label: item.label };
    LOCKED_MITRA_LABEL_BY_KEY.set(primaryKey, item.label);
    const candidates = [
      item.label,
      item.label.replace(/\([^)]*\)/g, ' '),
      ...(item.aliases || [])
    ];
    candidates.forEach(cand => {
      const k = companyNormKey(cand);
      if (k && k !== '__unlisted__' && !LOCKED_MITRA_BY_KEY.has(k)) {
        LOCKED_MITRA_BY_KEY.set(k, entry);
      }
    });
  });

  function resolveLockedMitraCompany(rawCo) {
    const s = cleanText(rawCo);
    if (!s || INTERNAL_COMPANY_RE.test(s)) return null;
    const k = companyNormKey(s);
    if (k && LOCKED_MITRA_BY_KEY.has(k)) return LOCKED_MITRA_BY_KEY.get(k);
    const noParen = companyNormKey(s.replace(/\([^)]*\)/g, ' '));
    if (noParen && LOCKED_MITRA_BY_KEY.has(noParen)) return LOCKED_MITRA_BY_KEY.get(noParen);
    return null;
  }
  const pad2 = n => (n < 10 ? '0' : '') + n;
  const isoDate = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const mondayOf = d => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  const fmtInt = n => Math.round(Number(n || 0)).toLocaleString('id-ID');
  const fmtHrs = n => Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 });
  const calcPct = (d, t) => {
    const den = Number(t || 0), num = Number(d || 0);
    return den > 0 ? Math.max(0, Math.min(100, (num / den) * 100)) : 0;
  };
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

  function modeLabelText(mode) {
    if (mode === 'week') return 'Weekly';
    if (mode === 'month') return 'Monthly';
    if (mode === 'year') return 'Yearly';
    return 'Semua';
  }

  function periodBounds(mode, period) {
    if (mode === 'week' && /^\d{4}-\d{2}-\d{2}$/.test(period)) {
      const [y, m, d] = period.split('-').map(Number);
      const start = new Date(y, m - 1, d, 0, 0, 0, 0);
      const end = new Date(y, m - 1, d + 6, 23, 59, 59, 999);
      return { start, end, startTs: start.getTime(), endTs: end.getTime() };
    }
    if (mode === 'month' && /^\d{4}-\d{2}$/.test(period)) {
      const [y, m] = period.split('-').map(Number);
      const start = new Date(y, m - 1, 1, 0, 0, 0, 0);
      const end = new Date(y, m, 0, 23, 59, 59, 999);
      return { start, end, startTs: start.getTime(), endTs: end.getTime() };
    }
    if (mode === 'year' && /^\d{4}$/.test(period)) {
      const y = parseInt(period, 10);
      const start = new Date(y, 0, 1, 0, 0, 0, 0);
      const end = new Date(y, 11, 31, 23, 59, 59, 999);
      return { start, end, startTs: start.getTime(), endTs: end.getTime() };
    }
    const activeYr = (typeof window !== 'undefined' && window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL')
      ? String(window.GLOBAL_YEAR_FILTER)
      : '';
    if (activeYr && /^\d{4}$/.test(activeYr)) {
      const y = parseInt(activeYr, 10);
      const start = new Date(y, 0, 1, 0, 0, 0, 0);
      const end = new Date(y, 11, 31, 23, 59, 59, 999);
      return { start, end, startTs: start.getTime(), endTs: end.getTime() };
    }
    return { start: null, end: null, startTs: null, endTs: null };
  }

  function inPeriod(item, mode, period) {
    if (mode === 'all') return true;
    if (!period) return false;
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
    const curYearFilterKey = (typeof window !== 'undefined' && window.GLOBAL_YEAR_FILTER) ? String(window.GLOBAL_YEAR_FILTER) : 'ALL';
    const curHireFilterKey = (typeof window !== 'undefined' ? `${window.GLOBAL_HIRE_YEAR || 'ALL'}-${window.GLOBAL_HIRE_MONTH || 'ALL'}` : 'ALL-ALL');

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
      MITRA_CACHE.jcsRef === jcsRaw &&
      MITRA_CACHE.yearKey === curYearFilterKey &&
      MITRA_CACHE.hireKey === curHireFilterKey
    ) {
      return MITRA_CACHE.parsed;
    }

    // --- Indeks Manpower Internal (pakai roster penuh agar filter Date of Hire tidak salah mengelompokkan karyawan internal sebagai kontraktor) ---
    const internalIdSet = new Set();
    const internalNameSet = new Set();
    const internalCompanyCounts = new Map();
    const rawIntAll = (typeof window !== 'undefined' && window.EXCEL_DATA_RAW)
      ? (Array.isArray(window.EXCEL_DATA_RAW.manpowerInternal) ? window.EXCEL_DATA_RAW.manpowerInternal : (Array.isArray(window.EXCEL_DATA_RAW.manpower_internal) ? window.EXCEL_DATA_RAW.manpower_internal : []))
      : [];
    const internalSrc = rawIntAll.length ? rawIntAll : ((mpIntWinRef && mpIntWinRef.length) ? mpIntWinRef : mpIntRaw);
    internalSrc.forEach(m => {
      if (!m || typeof m !== 'object') return;
      const id = compactId(m.employeeId || m.id);
      if (id) internalIdSet.add(id);
      const nm = normKey(cleanText(m.employeeName || m.name));
      if (nm) internalNameSet.add(nm);
      const coRaw = cleanText(m.company);
      if (coRaw) {
        const lockedCo = resolveLockedMitraCompany(coRaw);
        const ck = lockedCo ? lockedCo.key : companyNormKey(coRaw);
        if (ck && ck !== '__unlisted__') {
          internalCompanyCounts.set(ck, (internalCompanyCounts.get(ck) || 0) + 1);
        }
      }
    });

    // --- Indeks Manpower Mitra (Labour Supply aktif) ---
    const mitraSrcRaw = (mpMitWinRef && mpMitWinRef.length)
      ? mpMitWinRef
      : mpMitRaw.filter(m => {
          const st = String(m.status || '').trim().toLowerCase();
          return !st || st === 'active' || st === 'aktif';
        });

    const mitraCompanyCounts = new Map();
    mitraSrcRaw.forEach(m => {
      if (!m || typeof m !== 'object') return;
      const lockedCo = resolveLockedMitraCompany(m.company);
      if (lockedCo) {
        mitraCompanyCounts.set(lockedCo.key, (mitraCompanyCounts.get(lockedCo.key) || 0) + 1);
      }
    });

    // Perusahaan yang sudah dominan berada di manpower_internal otomatis dikecualikan dari Mitra
    const internalExcludedCompanyKeys = new Set();
    internalCompanyCounts.forEach((intCnt, ck) => {
      if (intCnt > 0 && intCnt > (mitraCompanyCounts.get(ck) || 0)) {
        internalExcludedCompanyKeys.add(ck);
      }
    });

    const matchAllowedMitraCompany = (rawCo) => {
      const locked = resolveLockedMitraCompany(rawCo);
      if (!locked) return null;
      if (internalExcludedCompanyKeys.has(locked.key)) return null;
      return locked;
    };

    const companyLabelFreq = new Map(); // compKey -> Map(displayLabel -> count)
    const registerCompanyLabel = (rawCo) => {
      const locked = resolveLockedMitraCompany(rawCo);
      const cleaned = locked ? locked.label : cleanText(rawCo);
      const key = locked ? locked.key : companyNormKey(cleaned);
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
      const lockedCo = matchAllowedMitraCompany(m.company);
      if (!lockedCo) return;
      const rawCo = lockedCo.label;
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
      const cds = ['paniCompetencyCode', 'mdkaCompetencyCode'].map(f => cleanText(c[f]).toUpperCase()).filter(Boolean);
      // Induksi BUKAN bagian dari Safety Mandatory — jangan pernah campurkan ke katalog Safety 18 modul
      if (INDUCTION_RE.test(lbl) || cds.some(cd => /^(MCG|PGP)-IND-/i.test(cd))) return;
      const nk = normKey(lbl);
      const ck = typeof canonicalTrainingTopic === 'function' ? canonicalTrainingTopic(lbl) : nk;
      if (cds.some(cd => safetyCodeSet.has(cd)) || safetyTopicSet.has(nk) || (ck && safetyTopicSet.has(ck))) {
        cds.forEach(cd => safetyCodeSet.add(cd));
        if (nk) safetyTopicSet.add(nk);
        if (ck) safetyTopicSet.add(ck);
      }
    });

    const canonicalInductionTopic = (rawLbl) => {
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
    };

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
        /safety\s*mandatory|mandatory\s*safety/i.test(String(cat || '') + ' ' + String(compType || ''))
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
        const lockedCo = matchAllowedMitraCompany(rawCompany) || matchAllowedMitraCompany(mitraHit.companyRaw);
        if (!lockedCo) return { isMitraOrExt: false };
        return {
          isMitraOrExt: true,
          category: 'labour_supply',
          companyKey: lockedCo.key,
          companyRaw: lockedCo.label,
          mitraEntry: mitraHit
        };
      }
      const isInternalRoster = Boolean((empIdComp && internalIdSet.has(empIdComp)) || (empNameNorm && internalNameSet.has(empNameNorm)));
      if (isInternalRoster) return { isMitraOrExt: false };

      const lockedCo = matchAllowedMitraCompany(rawCompany);
      if (!lockedCo) return { isMitraOrExt: false };
      const st = cleanText(rawStatus);

      return {
        isMitraOrExt: true,
        category: /labour\s*supply|labor\s*supply/i.test(st) ? 'labour_supply' : 'external_contractor',
        companyKey: lockedCo.key,
        companyRaw: lockedCo.label,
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
    const doneByEmpId = new Map();          // empIdComp -> Set(normTopic)
    const doneCanonByEmpId = new Map();     // empIdComp -> Set(canonTopic)
    const doneCodeByEmpId = new Map();      // empIdComp -> Set(code)
    const doneDateByEmpId = new Map();      // empIdComp -> Map(normTopic -> earliest ts)
    const doneCanonDateByEmpId = new Map(); // empIdComp -> Map(canonTopic -> earliest ts)
    const doneCodeDateByEmpId = new Map();  // empIdComp -> Map(code -> earliest ts)
    const setMinTs = (store, id, k, ts) => {
      if (ts == null) return;
      if (!store.has(id)) store.set(id, new Map());
      const m = store.get(id);
      if (!m.has(k) || ts < m.get(k)) m.set(k, ts);
    };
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
      const baseTopicLabel = (code && labelByCode.get(code)) || (normKey(rawTopic) && labelByName.get(normKey(rawTopic))) || rawTopic || code || 'Topik belum diisi';
      const indCanon = canonicalInductionTopic(baseTopicLabel);
      const topicLabel = indCanon.label || baseTopicLabel;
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
      const hrs = (code && hoursByCode.get(code))
        || hoursByName.get(normKey(topicLabel))
        || (indCanon.hoursKey && hoursByName.get(indCanon.hoursKey))
        || hoursByName.get(normKey(baseTopicLabel))
        || parseHoursAny(r.durationHours || r.trainingDuration || r.duration)
        || 0;
      const prog = classifyProgram(code, topicLabel, rawTopic, r.trainingCategory, r.competencyType);
      const compKey = registerCompanyLabel(cls.companyRaw);
      const dept = cleanText(r.department) || (cls.mitraEntry ? cls.mitraEntry.department : '') || 'Lainnya';

      if (isDone && empIdComp) {
        const doneTs = dt ? dt.getTime() : null;
        if (!doneByEmpId.has(empIdComp)) doneByEmpId.set(empIdComp, new Set());
        const nk = normKey(topicLabel);
        if (nk) { doneByEmpId.get(empIdComp).add(nk); setMinTs(doneDateByEmpId, empIdComp, nk, doneTs); }
        const rawNk = normKey(rawTopic);
        if (rawNk) { doneByEmpId.get(empIdComp).add(rawNk); setMinTs(doneDateByEmpId, empIdComp, rawNk, doneTs); }
        if (typeof canonicalTrainingTopic === 'function') {
          if (!doneCanonByEmpId.has(empIdComp)) doneCanonByEmpId.set(empIdComp, new Set());
          const ck = canonicalTrainingTopic(topicLabel);
          if (ck && ck.length >= 6) { doneCanonByEmpId.get(empIdComp).add(ck); setMinTs(doneCanonDateByEmpId, empIdComp, ck, doneTs); }
        }
        if (code && code !== '-') {
          if (!doneCodeByEmpId.has(empIdComp)) doneCodeByEmpId.set(empIdComp, new Set());
          doneCodeByEmpId.get(empIdComp).add(code);
          setMinTs(doneCodeDateByEmpId, empIdComp, code, doneTs);
          (namesByCode.get(code) || []).forEach(n => { doneByEmpId.get(empIdComp).add(n); setMinTs(doneDateByEmpId, empIdComp, n, doneTs); });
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
      const lockedCo = matchAllowedMitraCompany(r.company);
      if (!lockedCo) return;
      const dt = parseDateAny(r.trainingDate);
      if (dt && dt > endToday) return;
      const rating = parseFloat(String(r.averageRating == null ? '' : r.averageRating).replace(',', '.'));
      if (!Number.isFinite(rating) || rating <= 0 || rating > 5) return;
      const iso = dt ? isoDate(dt) : '';
      const mk = iso ? iso.slice(0, 7) : '';
      const wk = dt ? isoDate(mondayOf(dt)) : '';
      trackPeriod(wk, mk);
      const compKey = registerCompanyLabel(lockedCo.label);
      const isLsCompany = mitraRoster.some(m => m.companyKey === compKey);
      evalRows.push({
        iso, weekKey: wk, monthKey: mk,
        companyKey: compKey,
        companyRaw: lockedCo.label,
        category: isLsCompany ? 'labour_supply' : 'external_contractor',
        moduleName: cleanText(r.trainingModule),
        trainer: cleanText(r.trainerName),
        rating
      });
    });

    // --- D. Hitung Kepatuhan Safety Mandatory JCS per Personel Mitra (manpower_mitra ber-ID) ---
    const jcsIndex = typeof buildJcsRuleIndex === 'function' ? buildJcsRuleIndex(jcsRaw) : null;
    const mitraJcsByCompany = new Map(); // companyKey -> { target, done, mpWithTarget, events, undated }
    const mitraJcsRecords = [];          // per personel agar bisa difilter periode (Weekly/Monthly/Yearly), dept & pencarian
    if (jcsIndex && typeof resolveEmployeeJcsRuleMap === 'function') {
      mitraRoster.forEach(m => {
        if (!m.empIdComp) return;
        const resolved = resolveEmployeeJcsRuleMap(jcsIndex, m.raw);
        if (!resolved || !resolved.rules || !resolved.rules.size) return;
        const mandTopics = [];
        resolved.rules.forEach((info, trnKey) => {
          if (!info.mandatory) return;
          // Pisahkan ketat: Induksi BUKAN bagian dari Kepatuhan Safety Mandatory (18 Modul)
          if (INDUCTION_RE.test(String(trnKey || ''))) return;
          const tNk = normKey(trnKey);
          const tCk = typeof canonicalTrainingTopic === 'function' ? canonicalTrainingTopic(trnKey) : tNk;
          const tCodes = codesByName.get(tNk);
          const isSafety18 = (tNk && safetyTopicSet.has(tNk))
            || (tCk && safetyTopicSet.has(tCk))
            || (tCodes && Array.from(tCodes).some(cd => safetyCodeSet.has(cd)));
          if (isSafety18) mandTopics.push(trnKey);
        });
        if (!mandTopics.length) return;

        let compStat = mitraJcsByCompany.get(m.companyKey);
        if (!compStat) {
          compStat = { target: 0, done: 0, mpWithTarget: 0, events: [], undated: 0 };
          mitraJcsByCompany.set(m.companyKey, compStat);
        }
        compStat.mpWithTarget++;
        const dSet = doneByEmpId.get(m.empIdComp);
        const dcSet = doneCanonByEmpId.get(m.empIdComp);
        const dCodeSet = doneCodeByEmpId.get(m.empIdComp);
        let empDoneAll = 0;
        const empEvents = [];
        let empUndated = 0;

        mandTopics.forEach(tKey => {
          compStat.target++;
          const nk = normKey(tKey);
          let ok = false;
          let doneTs = null;
          const pickTs = v => { if (v != null && (doneTs == null || v < doneTs)) doneTs = v; };
          if (dSet && (dSet.has(nk) || dSet.has(tKey))) {
            ok = true;
            pickTs(doneDateByEmpId.get(m.empIdComp)?.get(nk));
            pickTs(doneDateByEmpId.get(m.empIdComp)?.get(tKey));
          }
          if (!ok && dCodeSet && codesByName.has(nk)) {
            for (const cd of codesByName.get(nk)) {
              if (dCodeSet.has(cd)) {
                ok = true;
                pickTs(doneCodeDateByEmpId.get(m.empIdComp)?.get(cd));
                break;
              }
            }
          }
          if (!ok && dcSet && typeof canonicalTrainingTopic === 'function') {
            const ck = canonicalTrainingTopic(tKey);
            if (ck && ck.length >= 6 && dcSet.has(ck)) {
              ok = true;
              pickTs(doneCanonDateByEmpId.get(m.empIdComp)?.get(ck));
            }
          }
          if (ok) {
            compStat.done++;
            empDoneAll++;
            if (doneTs != null) {
              compStat.events.push(doneTs);
              empEvents.push(doneTs);
            } else {
              compStat.undated++;
              empUndated++;
            }
          }
        });
        empEvents.sort((a, b) => a - b);
        mitraJcsRecords.push({
          companyKey: m.companyKey,
          companyRaw: m.companyRaw,
          department: m.department,
          empId: m.empId,
          empName: m.empName,
          position: m.position,
          target: mandTopics.length,
          doneAll: empDoneAll,
          events: empEvents,
          undated: empUndated
        });
      });
    }

    // Pilih label tampilan perusahaan kanonik (prioritaskan daftar terkunci)
    const companyDisplayMap = new Map();
    companyLabelFreq.forEach((freqMap, key) => {
      if (LOCKED_MITRA_LABEL_BY_KEY.has(key)) {
        companyDisplayMap.set(key, LOCKED_MITRA_LABEL_BY_KEY.get(key));
        return;
      }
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
      mitraJcsRecords,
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
    MITRA_CACHE.yearKey = curYearFilterKey;
    MITRA_CACHE.hireKey = curHireFilterKey;
    MITRA_CACHE.parsed = parsed;
    return parsed;
  }

  // =========================================================================
  // 2. MESIN AGREGASI MODEL MITRA & KONTRAKTOR
  // =========================================================================
  function buildMitraModel(data, overrideOpts) {
    const parsed = getParsedMitraSources(data);
    const hasOv = Boolean(overrideOpts && typeof overrideOpts === 'object');
    const mode = hasOv && overrideOpts.mode ? overrideOpts.mode : MITRA_STATE.mode;
    const periods = mode === 'week' ? parsed.weeks : (mode === 'month' ? parsed.months : (mode === 'year' ? parsed.years : []));
    let period = hasOv ? String(overrideOpts.period || '') : MITRA_STATE.period;
    if (mode !== 'all' && !periods.includes(period)) {
      period = periods[0] || '';
      if (!hasOv) MITRA_STATE.period = period;
    }
    const catFilter = hasOv ? (overrideOpts.category || 'all') : MITRA_STATE.category;
    const deptFilter = hasOv ? (overrideOpts.department || 'ALL') : MITRA_STATE.department;
    const q = (hasOv ? (overrideOpts.search || '') : (MITRA_STATE.search || '')).trim().toLowerCase();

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
    evalInPeriodCat.forEach(r => {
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

    const rawCompFilter = hasOv ? (overrideOpts.company || 'ALL') : MITRA_STATE.company;
    const compValid = rawCompFilter === 'ALL' || companyOptionCounts.has(rawCompFilter);
    const compFilter = compValid ? rawCompFilter : 'ALL';
    if (!hasOv && !compValid) MITRA_STATE.company = 'ALL';
    if (!hasOv && MITRA_STATE.department !== 'ALL' && !deptOptionMap.has(MITRA_STATE.department)) {
      MITRA_STATE.department = 'ALL';
    }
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

    const bounds = periodBounds(mode, period);
    const nowNow = new Date();
    const endTodayNow = new Date(nowNow.getFullYear(), nowNow.getMonth(), nowNow.getDate(), 23, 59, 59, 999);
    const usePeriodCutoff = mode !== 'all' && bounds.endTs != null;
    const activeYrGlobal = (typeof window !== 'undefined' && window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL')
      ? String(window.GLOBAL_YEAR_FILTER)
      : '';
    let asOfLabel = activeYrGlobal ? `Tahun ${activeYrGlobal}` : 'Kumulatif YTD';
    if (usePeriodCutoff && bounds.end) {
      const effEnd = bounds.end > endTodayNow ? endTodayNow : bounds.end;
      asOfLabel = `per ${effEnd.getDate()} ${MON_SHORT[effEnd.getMonth()]} ${effEnd.getFullYear()}`;
    }

    // --- Hitung Kepatuhan JCS Safety Mandatory Mitra sesuai periode (Weekly / Monthly / Yearly / Semua) & filter ---
    const jcsByComp = new Map(); // companyKey -> { target, done, added, undated }
    let jcsTargetAll = 0, jcsDoneAll = 0, jcsAddedAll = 0, jcsUndatedAll = 0;
    const jcsEventsAll = [];
    if (catFilter !== 'external_contractor' && Array.isArray(parsed.mitraJcsRecords)) {
      parsed.mitraJcsRecords.forEach(rec => {
        if (!matchCompany(rec.companyKey) || !matchDept(rec.department)) return;
        if (!matchSearch([rec.empId, rec.empName, rec.companyRaw, rec.department, rec.position])) return;
        let doneAsOf = Math.min(rec.target, rec.doneAll);
        let added = rec.events.length;
        if (usePeriodCutoff) {
          const afterEnd = rec.events.length - countUpTo(rec.events, bounds.endTs);
          doneAsOf = Math.max(0, Math.min(rec.target, rec.doneAll - afterEnd));
          added = bounds.startTs != null
            ? (countUpTo(rec.events, bounds.endTs) - countUpTo(rec.events, bounds.startTs - 1))
            : countUpTo(rec.events, bounds.endTs);
        }
        jcsTargetAll += rec.target;
        jcsDoneAll += doneAsOf;
        jcsAddedAll += added;
        jcsUndatedAll += rec.undated || 0;
        for (let i = 0; i < rec.events.length; i++) {
          const ts = rec.events[i];
          if (!usePeriodCutoff || ts <= bounds.endTs) jcsEventsAll.push(ts);
        }
        let cj = jcsByComp.get(rec.companyKey);
        if (!cj) { cj = { target: 0, done: 0, added: 0, undated: 0 }; jcsByComp.set(rec.companyKey, cj); }
        cj.target += rec.target;
        cj.done += doneAsOf;
        cj.added += added;
        cj.undated += rec.undated || 0;
      });
      jcsEventsAll.sort((a, b) => a - b);
    }

    // --- Agregasi per Perusahaan (PT Mitra / Kontraktor) ---
    const compMap = new Map();
    const ensureComp = (key, catHint) => {
      let c = compMap.get(key);
      if (!c) {
        const jcs = jcsByComp.get(key);
        c = {
          key,
          name: parsed.companyDisplayMap.get(key) || 'Kontraktor Lainnya',
          hasLs: false,
          hasExt: false,
          manpower: 0,
          uniquePeople: new Set(),
          nonIndPeople: new Set(),
          safetyPeople: new Set(),
          safetySessions: new Set(),
          safetyTopics: new Set(),
          safetyLastIso: '',
          indPeople: new Set(),
          indSessions: new Set(),
          indTopics: new Set(),
          indLastIso: '',
          realTotal: 0, realDone: 0, realUndone: 0,
          safetyTotal: 0, safetyDone: 0, safetyUndone: 0, safetyHours: 0,
          indTotal: 0, indDone: 0, indUndone: 0, indHours: 0,
          nonHeTotal: 0, nonHeDone: 0, nonHeUndone: 0, nonHeHours: 0,
          heTrainTotal: 0, heTrainDone: 0,
          heRefreshTotal: 0, heRefreshDone: 0,
          heAssessTotal: 0, heAssessDone: 0,
          hours: 0,
          evalSum: 0, evalCount: 0,
          jcsTarget: jcs ? jcs.target : 0,
          jcsDone: jcs ? jcs.done : 0,
          jcsAdded: jcs ? jcs.added : 0
        };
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
    const nonIndUniquePeople = new Set();
    const progBuckets = {
      safety_mandatory: { key: 'safety_mandatory', label: 'Safety Mandatory', total: 0, done: 0, undone: 0, hours: 0, topics: new Map(), people: new Set(), sessions: new Set(), companies: new Set() },
      induction: { key: 'induction', label: 'Induksi (Induction)', total: 0, done: 0, undone: 0, hours: 0, topics: new Map(), people: new Set(), sessions: new Set(), companies: new Set() },
      he_training: { key: 'he_training', label: 'Training HE & KIMPER', total: 0, done: 0, undone: 0, hours: 0, topics: new Map(), people: new Set(), sessions: new Set(), companies: new Set() },
      non_he: { key: 'non_he', label: 'Non-HE / Lainnya', total: 0, done: 0, undone: 0, hours: 0, topics: new Map(), people: new Set(), sessions: new Set(), companies: new Set() }
    };

    const pushProgTopic = (b, topicLbl, isDone, hours, personKey, iso, trainer, companyName) => {
      b.total++;
      if (isDone) { b.done++; b.hours += hours; } else b.undone++;
      if (personKey) b.people.add(personKey);
      if (companyName) b.companies.add(companyName);
      const sk = iso ? `${iso}|${normKey(topicLbl)}|${normKey(trainer)}` : '';
      if (sk) b.sessions.add(sk);
      let t = b.topics.get(topicLbl);
      if (!t) {
        t = { label: topicLbl, total: 0, done: 0, undone: 0, hours: 0, people: new Set(), sessions: new Set(), companies: new Set(), lastIso: '' };
        b.topics.set(topicLbl, t);
      }
      t.total++;
      if (isDone) { t.done++; t.hours += hours; } else t.undone++;
      if (personKey) t.people.add(personKey);
      if (sk) t.sessions.add(sk);
      if (companyName) t.companies.add(companyName);
      if (iso && iso > t.lastIso) t.lastIso = iso;
    };

    const filteredSafetyReal = [];
    const filteredIndReal = [];
    const filteredNonHeReal = [];
    let nonIndRealTotal = 0, nonIndRealDone = 0, nonIndRealUndone = 0, nonIndHours = 0;

    filteredReal.forEach(r => {
      const c = ensureComp(r.companyKey, r.category);
      c.realTotal++;
      if (r.isDone) { c.realDone++; c.hours += r.hours; } else c.realUndone++;
      if (r.personKey) { c.uniquePeople.add(r.personKey); allUniquePeople.add(r.personKey); }
      const sk = r.iso ? `${r.iso}|${normKey(r.topicLabel)}|${normKey(r.trainer)}` : '';
      if (r.progKey === 'safety_mandatory') {
        filteredSafetyReal.push(r);
        c.safetyTotal++;
        if (r.isDone) { c.safetyDone++; c.safetyHours += r.hours; } else c.safetyUndone++;
        if (r.personKey) { c.safetyPeople.add(r.personKey); c.nonIndPeople.add(r.personKey); nonIndUniquePeople.add(r.personKey); }
        if (sk) c.safetySessions.add(sk);
        if (r.topicLabel) c.safetyTopics.add(r.topicLabel);
        if (r.iso && r.iso > c.safetyLastIso) c.safetyLastIso = r.iso;
        nonIndRealTotal++;
        if (r.isDone) { nonIndRealDone++; nonIndHours += r.hours; } else nonIndRealUndone++;
      } else if (r.progKey === 'induction') {
        filteredIndReal.push(r);
        c.indTotal++;
        if (r.isDone) { c.indDone++; c.indHours += r.hours; } else c.indUndone++;
        if (r.personKey) c.indPeople.add(r.personKey);
        if (sk) c.indSessions.add(sk);
        if (r.topicLabel) c.indTopics.add(r.topicLabel);
        if (r.iso && r.iso > c.indLastIso) c.indLastIso = r.iso;
      } else {
        filteredNonHeReal.push(r);
        c.nonHeTotal++;
        if (r.isDone) { c.nonHeDone++; c.nonHeHours += r.hours; } else c.nonHeUndone++;
        if (r.personKey) { c.nonIndPeople.add(r.personKey); nonIndUniquePeople.add(r.personKey); }
        nonIndRealTotal++;
        if (r.isDone) { nonIndRealDone++; nonIndHours += r.hours; } else nonIndRealUndone++;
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
      if (r.personKey) {
        c.uniquePeople.add(r.personKey);
        c.nonIndPeople.add(r.personKey);
        allUniquePeople.add(r.personKey);
        nonIndUniquePeople.add(r.personKey);
      }
      if (r.isDone) { c.hours += r.hours; heSummary.hours += r.hours; nonIndHours += r.hours; }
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

    const allCompanyRows = Array.from(compMap.values()).map(c => {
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
        nonIndUniquePeople: c.nonIndPeople.size,
        totalActivities,
        doneActivities,
        undoneActivities,
        pctDone: calcPct(doneActivities, totalActivities),
        safetyTotal: c.safetyTotal,
        safetyDone: c.safetyDone,
        safetyUndone: c.safetyUndone,
        safetyPct: calcPct(c.safetyDone, c.safetyTotal),
        safetyHours: c.safetyHours,
        safetyPeople: c.safetyPeople.size,
        safetySessions: c.safetySessions.size,
        safetyTopics: Array.from(c.safetyTopics).sort((a, x) => a.localeCompare(x, 'id')),
        safetyLastIso: c.safetyLastIso,
        indTotal: c.indTotal,
        indDone: c.indDone,
        indUndone: c.indUndone,
        indPct: calcPct(c.indDone, c.indTotal),
        indHours: c.indHours,
        indPeople: c.indPeople.size,
        indSessions: c.indSessions.size,
        indTopics: Array.from(c.indTopics).sort((a, x) => a.localeCompare(x, 'id')),
        indLastIso: c.indLastIso,
        nonHeTotal: c.nonHeTotal,
        nonHeDone: c.nonHeDone,
        nonHeUndone: c.nonHeUndone,
        nonHeHours: c.nonHeHours,
        heOpsTotal: c.heRefreshTotal + c.heTrainTotal,
        heOpsDone: c.heRefreshDone + c.heTrainDone,
        heAssessTotal: c.heAssessTotal,
        heAssessDone: c.heAssessDone,
        hours: c.hours,
        jcsTarget: c.jcsTarget,
        jcsDone: c.jcsDone,
        jcsUndone: Math.max(0, c.jcsTarget - c.jcsDone),
        jcsAdded: c.jcsAdded,
        jcsPct: calcPct(c.jcsDone, c.jcsTarget),
        avgRating: c.evalCount > 0 ? c.evalSum / c.evalCount : null,
        evalCount: c.evalCount
      };
    }).sort((a, b) => b.totalActivities - a.totalActivities || b.manpower - a.manpower || a.name.localeCompare(b.name, 'id'));

    // Pada mode periode (Weekly/Monthly/Yearly), tampilkan perusahaan yang aktif pada periode terpilih agar angka menyesuaikan filter
    const activeCompanyRows = allCompanyRows.filter(c => c.totalActivities > 0 || c.evalCount > 0 || c.jcsAdded > 0);
    const companyRows = mode === 'all' ? allCompanyRows : activeCompanyRows;

    // Baris per Perusahaan terpisah: Safety Mandatory vs Induksi (ketat mengikuti filter periode)
    const safetyCompanyRows = allCompanyRows
      .filter(c => c.safetyTotal > 0 || (mode === 'all' && c.jcsTarget > 0) || c.jcsAdded > 0)
      .sort((a, b) => b.safetyTotal - a.safetyTotal || b.jcsDone - a.jcsDone || a.name.localeCompare(b.name, 'id'));
    const indCompanyRows = allCompanyRows
      .filter(c => c.indTotal > 0)
      .sort((a, b) => b.indTotal - a.indTotal || a.name.localeCompare(b.name, 'id'));

    // --- Tren Periode: Terpisah Safety Mandatory, Induksi, dan Perbandingan 4 Program ---
    const makeTrendSkeleton = () => {
      const list = [];
      const map = new Map();
      if (mode === 'week' && /^\d{4}-\d{2}-\d{2}$/.test(period)) {
        const [y, m, d] = period.split('-').map(Number);
        for (let i = 0; i < 7; i++) {
          const dt = new Date(y, m - 1, d + i);
          const k = isoDate(dt);
          const b = { key: k, label: `${DAY_SHORT[i]} ${dt.getDate()}`, fullLabel: `${DAY_SHORT[i]}, ${dt.getDate()} ${MON_SHORT[dt.getMonth()]} ${dt.getFullYear()}`, done: 0, undone: 0, total: 0, hours: 0, safety: 0, induction: 0, he: 0, nonHe: 0 };
          list.push(b); map.set(k, b);
        }
      } else if (mode === 'month' && /^\d{4}-\d{2}$/.test(period)) {
        const [y, m] = period.split('-').map(Number);
        const lastDay = new Date(y, m, 0).getDate();
        for (let w = 0; w < 5; w++) {
          const d1 = w * 7 + 1; if (d1 > lastDay) break;
          const d2 = Math.min(lastDay, d1 + 6);
          list.push({ key: 'W' + (w + 1), d1, d2, label: `Pekan ${w + 1}`, fullLabel: `Pekan ${w + 1} (${d1}–${d2} ${MON_SHORT[m - 1]} ${y})`, done: 0, undone: 0, total: 0, hours: 0, safety: 0, induction: 0, he: 0, nonHe: 0 });
        }
      } else if (mode === 'year' && /^\d{4}$/.test(period)) {
        const y = parseInt(period, 10);
        for (let m = 1; m <= 12; m++) {
          const mk = `${y}-${pad2(m)}`;
          const b = { key: mk, label: MON_SHORT[m - 1], fullLabel: fmtMonthLabel(mk), done: 0, undone: 0, total: 0, hours: 0, safety: 0, induction: 0, he: 0, nonHe: 0 };
          list.push(b); map.set(mk, b);
        }
      } else {
        parsed.months.slice(0, 12).reverse().forEach(mk => {
          const [y, m] = mk.split('-').map(Number);
          const b = { key: mk, label: `${MON_SHORT[m - 1]} ${String(y).slice(2)}`, fullLabel: fmtMonthLabel(mk), done: 0, undone: 0, total: 0, hours: 0, safety: 0, induction: 0, he: 0, nonHe: 0 };
          list.push(b); map.set(mk, b);
        });
      }
      return { list, map };
    };

    const skAll = makeTrendSkeleton();
    const skSafety = makeTrendSkeleton();
    const skInd = makeTrendSkeleton();
    const trendBuckets = skAll.list;
    const safetyTrendBuckets = skSafety.list;
    const indTrendBuckets = skInd.list;

    const findBucket = (sk, dt, iso, mk) => {
      if (!dt || !iso) return null;
      if (mode === 'week') return sk.map.get(iso);
      if (mode === 'month') return sk.list.find(x => dt.getDate() >= x.d1 && dt.getDate() <= x.d2);
      return sk.map.get(mk);
    };
    const pushTrendRec = (sk, dt, iso, mk, isDone, hours, progField) => {
      const b = findBucket(sk, dt, iso, mk);
      if (!b) return;
      if (isDone) { b.done++; b.hours += hours; } else b.undone++;
      if (progField) b[progField] = (b[progField] || 0) + 1;
    };
    filteredReal.forEach(r => {
      const pf = r.progKey === 'safety_mandatory' ? 'safety' : (r.progKey === 'induction' ? 'induction' : (r.progKey === 'he_training' ? 'he' : 'nonHe'));
      pushTrendRec(skAll, r.date, r.iso, r.monthKey, r.isDone, r.hours, pf);
      if (r.progKey === 'safety_mandatory') pushTrendRec(skSafety, r.date, r.iso, r.monthKey, r.isDone, r.hours, 'safety');
      else if (r.progKey === 'induction') pushTrendRec(skInd, r.date, r.iso, r.monthKey, r.isDone, r.hours, 'induction');
    });
    filteredHe.forEach(r => pushTrendRec(skAll, r.date, r.iso, r.monthKey, r.isDone, r.hours, 'he'));
    [trendBuckets, safetyTrendBuckets, indTrendBuckets].forEach(arr => {
      arr.forEach(b => { b.total = b.done + b.undone; b.pct = calcPct(b.done, b.total); });
    });

    // --- Timeline Lengkap Per Minggu (4 Seri Warna Program) & Harian Mitra ---
    let weeklyTimeline = null;
    let dailyTimeline = null;
    const wtItems = [];
    const wtYearFilter = (mode === 'year' && /^\d{4}$/.test(period))
      ? period
      : ((typeof window !== 'undefined' && window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL')
        ? String(window.GLOBAL_YEAR_FILTER)
        : '');
    const dtFocusMonth = (mode === 'month' && /^\d{4}-\d{2}$/.test(period))
      ? period
      : ((mode === 'week' && /^\d{4}-\d{2}-\d{2}$/.test(period)) ? period.slice(0, 7) : '');
    if (typeof window !== 'undefined' && (window.LndWeeklyTimeline || window.LndDailyTimeline)) {
      parsed.realRows.forEach(r => {
        if (!r.date || !r.iso) return;
        if (!matchCat(r.category) || !matchCompany(r.companyKey) || !matchDept(r.department)) return;
        if (!matchSearch([r.empId, r.empName, r.companyRaw, r.department, r.topicLabel, r.trainer, r.progLabel])) return;
        wtItems.push({
          date: r.date,
          progKey: r.progKey || 'non_he',
          done: r.isDone ? 1 : 0,
          undone: r.isDone ? 0 : 1,
          hours: r.isDone ? Number(r.hours || 0) : 0,
          topic: r.topicLabel || r.progLabel || 'Pelatihan Mitra',
          trainer: r.trainer || '',
          source: r.companyRaw || 'Mitra',
          sessionKey: 'mreal|' + (r.progKey || 'non_he') + '|' + normKey(r.topicLabel || r.progLabel || 'mitra')
        });
      });
      parsed.heRows.forEach(r => {
        if (!r.date || !r.iso) return;
        if (!matchCat(r.category) || !matchCompany(r.companyKey) || !matchDept(r.department)) return;
        if (!matchSearch([r.empId, r.empName, r.companyRaw, r.department, r.unit, r.trainingType, r.trainer, r.statusText])) return;
        wtItems.push({
          date: r.date,
          progKey: 'he_training',
          done: r.isDone ? 1 : 0,
          undone: r.isDone ? 0 : 1,
          hours: r.isDone ? Number(r.hours || 0) : 0,
          topic: [r.trainingType || 'HE Mitra', r.unit || ''].filter(Boolean).join(' — '),
          trainer: r.trainer || '',
          source: r.companyRaw || 'HE Mitra',
          sessionKey: 'mhe|' + normKey(r.trainingType || 'he') + '|' + normKey(r.trainer || '')
        });
      });
      if (window.LndWeeklyTimeline) {
        weeklyTimeline = window.LndWeeklyTimeline.buildCountTimeline({
          items: wtItems,
          getDate: it => it.date,
          getValues: it => {
            const n = it.done + it.undone;
            return [
              it.progKey === 'safety_mandatory' ? n : 0,
              it.progKey === 'induction' ? n : 0,
              it.progKey === 'he_training' ? n : 0,
              (it.progKey !== 'safety_mandatory' && it.progKey !== 'induction' && it.progKey !== 'he_training') ? n : 0
            ];
          },
          getHours: it => it.hours,
          series: [
            { key: 'safety', label: 'Safety Mandatory', color: '#15803D' },
            { key: 'induction', label: 'Induksi', color: '#1D4ED8' },
            { key: 'he', label: 'HE & KIMPER', color: '#B8862D' },
            { key: 'non_he', label: 'Non-HE', color: '#475569' }
          ],
          unitLabel: 'peserta',
          showHours: true,
          showPct: false,
          yearFilter: wtYearFilter,
          highlight: { mode, period }
        });
      }
      if (window.LndDailyTimeline) {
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
          unitLabel: 'peserta',
          splitDoneUndone: true
        });
      }
    }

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
      companyCount: b.companies.size,
      topics: Array.from(b.topics.values()).map(t => ({
        label: t.label,
        total: t.total,
        done: t.done,
        undone: t.undone,
        pct: calcPct(t.done, t.total),
        hours: t.hours,
        people: t.people.size,
        sessions: t.sessions.size,
        lastIso: t.lastIso || '',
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
    const totHours = allCompanyRows.reduce((s, c) => s + c.hours, 0);
    const safetyCumTrend = { target: jcsTargetAll, events: jcsEventsAll, undated: jcsUndatedAll };
    const totalRosterCompanies = allCompanyRows.filter(c => c.manpower > 0).length;
    const withRosterCount = companyRows.filter(c => c.manpower > 0).length;
    const lsCompanyCount = companyRows.filter(c => c.category === 'labour_supply' || c.category === 'both').length;
    const extCompanyCount = companyRows.filter(c => c.category === 'external_contractor' || c.category === 'both').length;

    return {
      generatedAt: new Date(),
      mode,
      modeLabel: modeLabelText(mode),
      period,
      periods,
      periodLabel: periodLabelText(mode, period),
      asOfLabel,
      category: catFilter,
      company: compFilter,
      companyLabel: compFilter === 'ALL' ? 'Semua Perusahaan' : (parsed.companyDisplayMap.get(compFilter) || compFilter),
      department: deptFilter,
      search: MITRA_STATE.search,
      companyOptions,
      deptOptions,
      totals: {
        companies: companyRows.length,
        activeCompanies: activeCompanyRows.length,
        totalRegisteredCompanies: allCompanyRows.length,
        totalRosterCompanies,
        withRosterCount,
        lsCompanyCount,
        extCompanyCount,
        manpower: totManpower,
        uniquePeople: allUniquePeople.size,
        nonIndUniquePeople: nonIndUniquePeople.size,
        realTotal: totReal,
        realDone: totRealDone,
        realUndone: totRealUndone,
        realPct: calcPct(totRealDone, totReal),
        nonIndRealTotal,
        nonIndRealDone,
        nonIndRealUndone,
        nonIndRealPct: calcPct(nonIndRealDone, nonIndRealTotal),
        nonIndHours,
        hours: totHours,
        jcsTarget: jcsTargetAll,
        jcsDone: jcsDoneAll,
        jcsUndone: Math.max(0, jcsTargetAll - jcsDoneAll),
        jcsAddedInPeriod: jcsAddedAll,
        jcsPct: calcPct(jcsDoneAll, jcsTargetAll),
        asOfLabel,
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
      safetyTrendBuckets,
      indTrendBuckets,
      safetyCumTrend,
      weeklyTimeline,
      dailyTimeline,
      wtItems,
      wtYearFilter,
      dtFocusMonth,
      companyRows,
      allCompanyRows,
      safetyCompanyRows,
      indCompanyRows,
      filteredSafetyReal: filteredSafetyReal.slice().sort((a, b) => (b.iso || '').localeCompare(a.iso || '') || a.companyRaw.localeCompare(b.companyRaw, 'id')),
      filteredIndReal: filteredIndReal.slice().sort((a, b) => (b.iso || '').localeCompare(a.iso || '') || a.companyRaw.localeCompare(b.companyRaw, 'id')),
      filteredNonHeReal: filteredNonHeReal.slice().sort((a, b) => (b.iso || '').localeCompare(a.iso || '') || a.companyRaw.localeCompare(b.companyRaw, 'id')),
      filteredHe: filteredHe.slice().sort((a, b) => (b.iso || '').localeCompare(a.iso || '') || a.companyRaw.localeCompare(b.companyRaw, 'id')),
      filteredReal: filteredReal.slice().sort((a, b) => (b.iso || '').localeCompare(a.iso || '') || a.companyRaw.localeCompare(b.companyRaw, 'id'))
    };
  }

  // =========================================================================
  // 3. GENERATOR GRAFIK SVG KHUSUS MITRA
  // =========================================================================
  function svgMitraTrend(buckets, opts) {
    const o = opts || {};
    const doneClr = o.doneColor || CLR.done;
    const aria = o.ariaLabel || 'Tren Peserta Mitra Done vs Undone';
    if (!buckets || !buckets.length) {
      return '<p class="py-8 text-center text-xs text-[#6B7280]">Belum ada data bertanggal pada periode &amp; filter ini.</p>';
    }
    const maxVal = Math.max(...buckets.map(b => b.total), 1);
    const step = maxVal <= 10 ? 2 : maxVal <= 25 ? 5 : maxVal <= 60 ? 10 : maxVal <= 150 ? 25 : maxVal <= 400 ? 50 : Math.ceil(maxVal / 5 / 50) * 50;
    const yMax = Math.max(step * 2, Math.ceil((maxVal * 1.18) / step) * step);
    const W = o.width || 700, H = o.height || 220, ml = 40, mr = 14, mt = 24, mb = 30;
    const iw = W - ml - mr, ih = H - mt - mb, baseY = mt + ih;
    const slotW = iw / buckets.length;
    const barW = Math.min(46, Math.max(14, slotW * 0.56));
    const yAt = v => mt + (1 - Math.max(0, Math.min(yMax, v)) / yMax) * ih;

    let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="${esc(aria)}" xmlns="http://www.w3.org/2000/svg">`;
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
        if (doneH > 0) svg += `<rect x="${x.toFixed(1)}" y="${yDone.toFixed(1)}" width="${barW.toFixed(1)}" height="${doneH.toFixed(1)}" rx="2" fill="${doneClr}"/>`;
        if (undoneH > 0) svg += `<rect x="${x.toFixed(1)}" y="${yUndone.toFixed(1)}" width="${barW.toFixed(1)}" height="${undoneH.toFixed(1)}" rx="2" fill="${CLR.undone}"/>`;
        svg += `<text x="${cx.toFixed(1)}" y="${Math.max(12, yUndone - 6).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="10.5" font-weight="600" fill="${CLR.ink}">${fmtInt(b.total)}</text>`;
      }
      svg += `<text x="${cx.toFixed(1)}" y="${(baseY + 16).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="10.5" fill="${CLR.ink}">${esc(b.label)}</text></g>`;
    });
    svg += '</svg>';
    return svg;
  }

  function svgMitraProgramTrend(buckets, opts) {
    const o = opts || {};
    if (!buckets || !buckets.length) {
      return '<p class="py-8 text-center text-xs text-[#6B7280]">Belum ada data bertanggal pada periode &amp; filter ini.</p>';
    }
    const maxVal = Math.max(...buckets.map(b => b.total), 1);
    const step = maxVal <= 10 ? 2 : maxVal <= 25 ? 5 : maxVal <= 60 ? 10 : maxVal <= 150 ? 25 : maxVal <= 400 ? 50 : Math.ceil(maxVal / 5 / 50) * 50;
    const yMax = Math.max(step * 2, Math.ceil((maxVal * 1.18) / step) * step);
    const W = o.width || 700, H = o.height || 230, ml = 42, mr = 14, mt = 24, mb = 30;
    const iw = W - ml - mr, ih = H - mt - mb, baseY = mt + ih;
    const slotW = iw / buckets.length;
    const barW = Math.min(46, Math.max(14, slotW * 0.56));
    const yAt = v => mt + (1 - Math.max(0, Math.min(yMax, v)) / yMax) * ih;
    const segSpecs = [
      { key: 'safety', label: 'Safety Mand.', color: CLR.done },
      { key: 'induction', label: 'Induksi', color: CLR.blue },
      { key: 'he', label: 'HE & KIMPER', color: CLR.gold },
      { key: 'nonHe', label: 'Non-HE', color: CLR.slate }
    ];

    let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="Perbandingan Tren per Program Mitra" xmlns="http://www.w3.org/2000/svg">`;
    for (let g = 0; g <= yMax; g += step) {
      const y = yAt(g).toFixed(1);
      svg += `<line x1="${ml}" x2="${W - mr}" y1="${y}" y2="${y}" stroke="${g === 0 ? '#BEB7AA' : CLR.grid}" stroke-width="${g === 0 ? '1.2' : '1'}"${g === 0 ? '' : ' stroke-dasharray="3 3"'}/>`;
      svg += `<text x="${ml - 7}" y="${y}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="10.5" fill="${CLR.mute}">${fmtInt(g)}</text>`;
    }
    buckets.forEach((b, i) => {
      const cx = ml + slotW * i + slotW / 2, x = cx - barW / 2;
      const tip = `${b.fullLabel}: Total ${fmtInt(b.total)} · Safety Mand. ${fmtInt(b.safety || 0)} · Induksi ${fmtInt(b.induction || 0)} · HE ${fmtInt(b.he || 0)} · Non-HE ${fmtInt(b.nonHe || 0)}`;
      svg += `<g><title>${esc(tip)}</title>`;
      if (b.total === 0) {
        svg += `<rect x="${x.toFixed(1)}" y="${(baseY - 2).toFixed(1)}" width="${barW.toFixed(1)}" height="2" rx="1" fill="#E2DDD3"/>`;
      } else {
        let curY = baseY;
        segSpecs.forEach(sp => {
          const v = Number(b[sp.key] || 0);
          if (v <= 0) return;
          const h = Math.max(2.5, (v / yMax) * ih);
          curY -= h;
          svg += `<rect x="${x.toFixed(1)}" y="${curY.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="${sp.color}"/>`;
        });
        svg += `<text x="${cx.toFixed(1)}" y="${Math.max(12, curY - 6).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="10.5" font-weight="600" fill="${CLR.ink}">${fmtInt(b.total)}</text>`;
      }
      svg += `<text x="${cx.toFixed(1)}" y="${(baseY + 16).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="10.5" fill="${CLR.ink}">${esc(b.label)}</text></g>`;
    });
    svg += '</svg>';
    return svg;
  }

  function svgMitraDonuts(items) {
    const r = 40, cx = 54, cy = 54, circ = 2 * Math.PI * r;
    return '<div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">' + items.map(it => {
      const total = Number(it.total || 0), done = Number(it.done || 0), undone = Number(it.undone || 0);
      const isCount = Boolean(it.countMode);
      const pct = calcPct(done, total);
      const doneLen = total > 0 ? (isCount ? circ : (done / total) * circ) : 0;
      const undoneLen = total > 0 ? (isCount ? 0 : Math.max(0, circ - doneLen)) : 0;
      const doneLbl = it.doneLabel || 'Selesai';
      const undoneLbl = it.undoneLabel || 'Belum';
      const centerVal = isCount ? (total > 0 ? fmtInt(total) : '0') : (total > 0 ? pct.toFixed(1) + '%' : '—');
      const centerLbl = it.centerLabel || (isCount ? 'Terlaksana' : doneLbl);
      const active = Boolean(it.filterKey && MITRA_STATE.heSubFilter === it.filterKey);
      const nextFilter = active ? 'all' : (it.filterKey || 'all');
      const tip = isCount
        ? `${it.title}: ${fmtInt(total)} rekaman terlaksana` + (it.tipExtra ? ` · ${it.tipExtra}` : '')
        : `${it.title}: ${doneLbl} ${fmtInt(done)} (${fmtPct(pct, total > 0)}) · ${undoneLbl} ${fmtInt(undone)} · Total ${fmtInt(total)}`;
      const leftHtml = isCount
        ? `<span class="text-[#1F2937] font-semibold">${esc(it.leftText || `${fmtInt(done)} rek`)}</span>`
        : `<span class="text-[#15803D] font-semibold">${esc(doneLbl)} ${fmtInt(done)}</span>`;
      const rightHtml = isCount
        ? (undone > 0
          ? `<span class="text-[#C83232] font-semibold">${esc(undoneLbl)} ${fmtInt(undone)}</span>`
          : `<span class="text-[#8A5F0F] font-semibold">${esc(it.rightText || '—')}</span>`)
        : `<span class="${undone > 0 ? 'text-[#C83232]' : 'text-[#9CA3AF]'} font-semibold">${esc(undoneLbl)} ${fmtInt(undone)}</span>`;
      const footText = it.footText || `Total ${fmtInt(total)} rekaman`;
      return `<button type="button" data-mitra-he-donut="${esc(it.filterKey || '')}" onclick="selectMitraHeDonut('${esc(nextFilter)}')" title="Klik untuk filter tabel Detail Operator HE: ${esc(it.title)}" class="text-left rounded-md border ${active ? 'border-[#1D3B2F] ring-1 ring-[#1D3B2F]/25 bg-[#F4F7F5]' : 'border-[#ECE8E0] bg-[#FAF9F5] hover:border-[#C9BFA9] hover:bg-[#F5F2EB]'} p-2.5 flex flex-col items-center text-center gap-1.5 transition-all cursor-pointer">
        <div class="w-full flex flex-col items-center justify-center min-h-[30px]">
          <span class="text-[11.5px] font-semibold text-[#2B190B] leading-tight">${esc(it.title)}</span>
          ${it.sub ? `<span class="text-[10px] text-[#6B7280] leading-tight mt-0.5">${esc(it.sub)}</span>` : ''}
        </div>
        <svg viewBox="0 0 108 108" class="w-[96px] h-[96px]" role="img" aria-label="${esc(it.title)}" xmlns="http://www.w3.org/2000/svg">
          <g><title>${esc(tip)}</title>
            <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${CLR.track}" stroke-width="10"/>
            ${total > 0 && undoneLen > 0 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#E5A5A5" stroke-width="10" stroke-dasharray="${undoneLen.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-doneLen).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>` : ''}
            ${total > 0 && doneLen > 0 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${it.color || CLR.done}" stroke-width="10"${doneLen > 0 && undoneLen > 0 ? ' stroke-linecap="round"' : ''} stroke-dasharray="${doneLen.toFixed(2)} ${circ.toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>` : ''}
            <text x="${cx}" y="${cy - 4}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="${isCount ? '19' : '16.5'}" font-weight="700" fill="${CLR.ink}">${esc(centerVal)}</text>
            <text x="${cx}" y="${cy + 13}" text-anchor="middle" font-family="${FONT_FAM}" font-size="9" font-weight="500" fill="${CLR.mute}">${esc(centerLbl)}</text>
          </g>
        </svg>
        <div class="w-full flex items-center justify-between text-[10.5px] tabular-nums pt-1.5 border-t border-[#EFECE6]">
          ${leftHtml}
          ${rightHtml}
        </div>
        <div class="text-[10px] text-[#6B7280] tabular-nums">${esc(footText)}</div>
      </button>`;
    }).join('') + '</div>';
  }

  // =========================================================================
  // 4. RENDER HALAMAN MITRA & KONTRAKTOR
  // =========================================================================
  function renderMitraTables(model) {
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const setHtml = (id, v) => { const el = document.getElementById(id); if (el) el.innerHTML = v; };
    const pageSize = MITRA_STATE.pageSize;
    const th = (label, right) => `<th class="py-2.5 px-2${right ? ' text-right' : ''}">${label}</th>`;
    const ratio = (d, t, clr) => t > 0
      ? `<span class="font-semibold ${clr || 'text-[#15803D]'}">${fmtInt(d)}</span><span class="text-[#6B7280]">/${fmtInt(t)}</span>`
      : '<span class="text-[#9CA3AF]">—</span>';
    const coClick = key => `onclick="setMitraCompanyFilter(${JSON.stringify(model.company === key ? 'ALL' : key).replace(/"/g, '&quot;')})"`;
    const listNames = (set, max) => {
      const arr = Array.from(set);
      if (!arr.length) return '<span class="text-[#9CA3AF]">—</span>';
      return esc(arr.slice(0, max).join(', ')) + (arr.length > max ? ` <span class="text-[#6B7280]">+${arr.length - max}</span>` : '');
    };
    const syncSeg = (attr, val) => document.querySelectorAll(`[${attr}]`).forEach(btn => {
      const on = btn.getAttribute(attr) === val;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    const paginate = (list, pageKey, prefix, unitLabel) => {
      const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
      MITRA_STATE[pageKey] = Math.min(Math.max(1, MITRA_STATE[pageKey]), totalPages);
      const start = window.__csvAll ? 0 : (MITRA_STATE[pageKey] - 1) * pageSize;
      const slice = list.slice(start, window.__csvAll ? undefined : start + pageSize);
      setTxt(`${prefix}-page-info`, list.length
        ? `Menampilkan ${fmtInt(start + 1)}–${fmtInt(start + slice.length)} dari ${fmtInt(list.length)} ${unitLabel}`
        : `0 ${unitLabel}`);
      setTxt(`${prefix}-page-num`, `Hal ${MITRA_STATE[pageKey]} / ${totalPages}`);
      const prev = document.getElementById(`${prefix}-prev`);
      const next = document.getElementById(`${prefix}-next`);
      if (prev) prev.disabled = MITRA_STATE[pageKey] <= 1;
      if (next) next.disabled = MITRA_STATE[pageKey] >= totalPages;
      return { start, slice };
    };

    // =====================================================================
    // Tabel 2A: Tabel Khusus Safety Mandatory — Mitra & Kontraktor
    // =====================================================================
    const smProg = model.programSummary.find(p => p.key === 'safety_mandatory') || { total: 0, done: 0, undone: 0, pct: 0, hours: 0, uniquePeople: 0, sessions: 0, companyCount: 0, topics: [] };
    const indProg = model.programSummary.find(p => p.key === 'induction') || { total: 0, done: 0, undone: 0, pct: 0, hours: 0, uniquePeople: 0, sessions: 0, companyCount: 0, topics: [] };
    const stripBox = (lbl, val, sub, valCls) => `<div class="rounded border border-surface-container bg-surface-container-low/60 px-2.5 py-1.5 flex flex-col gap-0.5">
      <span class="text-[10px] font-semibold uppercase tracking-wide text-[#6B7280]">${esc(lbl)}</span>
      <span class="text-sm font-bold tabular-nums ${valCls || 'text-[#1F2937]'}">${val}</span>
      <span class="text-[10px] text-[#6B7280] tabular-nums truncate" title="${esc(sub)}">${esc(sub)}</span>
    </div>`;

    const safetyGroup = MITRA_STATE.safetyGroup === 'topic' ? 'topic' : 'company';
    syncSeg('data-mitra-safety-group', safetyGroup);
    setTxt('mitra-safety-period-badge', `${model.modeLabel} · ${model.periodLabel}`);
    setTxt('mitra-safety-title', `Tabel Safety Mandatory — ${safetyGroup === 'company' ? 'Per Perusahaan' : 'Per Modul (18 Modul)'}`);
    setTxt('mitra-safety-subtitle', safetyGroup === 'company'
      ? `Rekap pelatihan 18 modul Safety Mandatory per perusahaan Mitra & Kontraktor pada periode ${model.periodLabel}. Klik baris untuk filter PT.`
      : `Rekap per modul Safety Mandatory (18 modul wajib) khusus Mitra & Kontraktor pada periode ${model.periodLabel}.`);
    setHtml('mitra-safety-strip', [
      stripBox('Peserta Periode', fmtInt(smProg.total), `${fmtInt(smProg.uniquePeople)} org unik`, 'text-[#1F2937]'),
      stripBox('Done (Selesai)', fmtInt(smProg.done), `${fmtPct(smProg.pct, smProg.total > 0)}`, 'text-[#15803D]'),
      stripBox('Belum (Undone)', fmtInt(smProg.undone), `${fmtInt(smProg.sessions)} sesi · ${fmtInt(smProg.topics.length)} modul`, smProg.undone > 0 ? 'text-[#C83232]' : 'text-[#6B7280]'),
      stripBox('Jam Safety', `${fmtHrs(smProg.hours)} j`, `${fmtInt(smProg.companyCount)} PT aktif`, 'text-[#8A5F0F]'),
      stripBox('JCS Safety %', model.totals.jcsTarget > 0 ? `${model.totals.jcsPct.toFixed(1)}%` : '—', `${fmtInt(model.totals.jcsDone)}/${fmtInt(model.totals.jcsTarget)} (${model.totals.asOfLabel})`, 'text-[#15803D]'),
      stripBox('Tambahan JCS', model.mode === 'all' ? fmtInt(model.totals.jcsDone) : `+${fmtInt(model.totals.jcsAddedInPeriod)}`, model.mode === 'all' ? 'Total JCS selesai' : `Selesai di ${model.modeLabel}`, 'text-[#1D3B2F]')
    ].join(''));

    const safetyList = safetyGroup === 'company' ? (model.safetyCompanyRows || []) : (smProg.topics || []);
    if (safetyGroup === 'company') {
      setHtml('mitra-safety-thead', `<tr><th class="py-2.5 px-2 w-10 text-center">No</th><th class="py-2.5 px-2.5">Perusahaan Mitra / Kontraktor</th>${th('Orang Unik', true)}${th('Sesi', true)}${th('Peserta', true)}${th('Done', true)}${th('Belum', true)}${th('% Done', true)}${th('Jam', true)}${th('JCS % (' + esc(model.totals.asOfLabel) + ')', true)}${th('Modul Diikuti')}</tr>`);
    } else {
      setHtml('mitra-safety-thead', `<tr><th class="py-2.5 px-2 w-10 text-center">No</th><th class="py-2.5 px-2.5">Modul Safety Mandatory &amp; PT Terlibat</th>${th('Sesi', true)}${th('Orang Unik', true)}${th('PT', true)}${th('Peserta', true)}${th('Done', true)}${th('Belum', true)}${th('% Done', true)}${th('Jam', true)}${th('Terakhir')}</tr>`);
    }
    const smPg = paginate(safetyList, 'safetyPage', 'mitra-safety', safetyGroup === 'company' ? 'perusahaan (Safety Mandatory)' : 'modul Safety Mandatory');
    const smBody = document.getElementById('mitra-safety-tbody');
    if (smBody) {
      smBody.innerHTML = smPg.slice.length ? smPg.slice.map((item, i) => {
        if (safetyGroup === 'company') {
          return `<tr class="hover:bg-surface-container-low cursor-pointer ${model.company === item.key ? 'bg-[#FAF6EC]' : ''}" ${coClick(item.key)} title="Klik untuk filter ke ${esc(item.name)}">
            <td class="py-2 px-2 text-center font-mono text-[#6B7280] tabular-nums">${smPg.start + i + 1}</td>
            <td class="py-2 px-2.5"><div class="font-semibold text-[#1F2937]">${esc(item.name)}</div>${item.jcsAdded > 0 && model.mode !== 'all' ? `<div class="text-[10px] text-[#15803D] font-medium">+${fmtInt(item.jcsAdded)} JCS periode ini</div>` : ''}</td>
            <td class="py-2 px-2 text-right tabular-nums font-semibold">${fmtInt(item.safetyPeople)}</td>
            <td class="py-2 px-2 text-right tabular-nums">${fmtInt(item.safetySessions)}</td>
            <td class="py-2 px-2 text-right tabular-nums font-bold">${fmtInt(item.safetyTotal)}</td>
            <td class="py-2 px-2 text-right tabular-nums font-semibold text-[#15803D]">${fmtInt(item.safetyDone)}</td>
            <td class="py-2 px-2 text-right tabular-nums font-semibold ${item.safetyUndone > 0 ? 'text-[#C83232]' : 'text-[#9CA3AF]'}">${fmtInt(item.safetyUndone)}</td>
            <td class="py-2 px-2 text-right whitespace-nowrap">${pctPill(item.safetyPct, item.safetyTotal > 0)}</td>
            <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F] font-semibold">${item.safetyHours > 0 ? fmtHrs(item.safetyHours) + ' j' : '—'}</td>
            <td class="py-2 px-2 text-right whitespace-nowrap">${item.jcsTarget > 0 ? `${pctPill(item.jcsPct, true)} <span class="text-[10px] text-[#6B7280] tabular-nums">${fmtInt(item.jcsDone)}/${fmtInt(item.jcsTarget)}</span>` : '<span class="text-[#9CA3AF] text-[10.5px]">Non-JCS</span>'}</td>
            <td class="py-2 px-2 text-[11px] text-[#4B5563]">${listNames(new Set(item.safetyTopics || []), 2)}</td>
          </tr>`;
        }
        return `<tr class="hover:bg-surface-container-low">
          <td class="py-2 px-2 text-center font-mono text-[#6B7280] tabular-nums">${smPg.start + i + 1}</td>
          <td class="py-2 px-2.5 max-w-[340px]"><div class="font-semibold text-[#1F2937] leading-snug">${esc(item.label)}</div><div class="text-[10px] text-[#6B7280] mt-0.5">${listNames(new Set(item.companies || []), 3)}</div></td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(item.sessions)}</td>
          <td class="py-2 px-2 text-right tabular-nums font-semibold">${fmtInt(item.people)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt((item.companies || []).length)}</td>
          <td class="py-2 px-2 text-right tabular-nums font-bold">${fmtInt(item.total)}</td>
          <td class="py-2 px-2 text-right tabular-nums font-semibold text-[#15803D]">${fmtInt(item.done)}</td>
          <td class="py-2 px-2 text-right tabular-nums font-semibold ${item.undone > 0 ? 'text-[#C83232]' : 'text-[#9CA3AF]'}">${fmtInt(item.undone)}</td>
          <td class="py-2 px-2 text-right whitespace-nowrap">${pctPill(item.pct, item.total > 0)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F] font-semibold">${fmtHrs(item.hours)} j</td>
          <td class="py-2 px-2 whitespace-nowrap tabular-nums">${esc(fmtDateShort(item.lastIso))}</td>
        </tr>`;
      }).join('') : `<tr><td colspan="11" class="py-6 text-center text-[#6B7280]">Belum ada data Safety Mandatory Mitra pada periode ${esc(model.periodLabel)}.</td></tr>`;
    }
    setHtml('mitra-safety-tfoot', safetyList.length ? (safetyGroup === 'company'
      ? `<tr class="bg-surface-container-high font-semibold"><td class="py-2 px-2.5" colspan="2">Total Safety Mandatory (${fmtInt(safetyList.length)} PT)</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(smProg.uniquePeople)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(smProg.sessions)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(smProg.total)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(smProg.done)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(smProg.undone)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtPct(smProg.pct, smProg.total > 0)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F]">${fmtHrs(smProg.hours)} j</td>
          <td class="py-2 px-2 text-right tabular-nums">${model.totals.jcsTarget > 0 ? `${model.totals.jcsPct.toFixed(1)}%` : '—'}</td>
          <td class="py-2 px-2 text-[10.5px] text-[#6B7280]">${fmtInt(smProg.topics.length)} modul</td></tr>`
      : `<tr class="bg-surface-container-high font-semibold"><td class="py-2 px-2.5" colspan="2">Total Safety Mandatory (${fmtInt(safetyList.length)} modul)</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(smProg.sessions)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(smProg.uniquePeople)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(smProg.companyCount)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(smProg.total)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(smProg.done)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(smProg.undone)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtPct(smProg.pct, smProg.total > 0)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F]">${fmtHrs(smProg.hours)} j</td>
          <td class="py-2 px-2"></td></tr>`) : '');

    // =====================================================================
    // Tabel 2B: Tabel Khusus Induksi (Induction) — Mitra & Kontraktor
    // =====================================================================
    const indGroup = MITRA_STATE.indGroup === 'topic' ? 'topic' : 'company';
    syncSeg('data-mitra-ind-group', indGroup);
    setTxt('mitra-ind-period-badge', `${model.modeLabel} · ${model.periodLabel}`);
    setTxt('mitra-ind-title', `Tabel Induksi (Induction) — ${indGroup === 'company' ? 'Per Perusahaan' : 'Per Topik Induksi'}`);
    setTxt('mitra-ind-subtitle', indGroup === 'company'
      ? `Rekap Induksi (General OHSE, HR, Site & Spesifik Area) per perusahaan Mitra & Kontraktor pada periode ${model.periodLabel}. Klik baris untuk filter PT.`
      : `Rekap per topik Induksi khusus Mitra & Kontraktor pada periode ${model.periodLabel} (terpisah dari Safety Mandatory).`);
    const topIndTopic = (indProg.topics && indProg.topics[0]) ? indProg.topics[0] : null;
    setHtml('mitra-ind-strip', [
      stripBox('Peserta Induksi', fmtInt(indProg.total), `${fmtInt(indProg.uniquePeople)} org unik`, 'text-[#1D4ED8]'),
      stripBox('Done (Selesai)', fmtInt(indProg.done), `${fmtPct(indProg.pct, indProg.total > 0)}`, 'text-[#15803D]'),
      stripBox('Belum (Undone)', fmtInt(indProg.undone), `${fmtInt(indProg.sessions)} sesi dilaksanakan`, indProg.undone > 0 ? 'text-[#C83232]' : 'text-[#6B7280]'),
      stripBox('Jam Induksi', `${fmtHrs(indProg.hours)} j`, indProg.done > 0 ? `Avg ${fmtHrs(indProg.hours / indProg.done)} j/pes` : '—', 'text-[#8A5F0F]'),
      stripBox('PT Terlibat', `${fmtInt(indProg.companyCount)} PT`, `${fmtInt(indProg.topics.length)} jenis induksi`, 'text-[#1F2937]'),
      stripBox('Topik Terbanyak', topIndTopic ? fmtInt(topIndTopic.total) + ' pes' : '—', topIndTopic ? topIndTopic.label : 'Belum ada data', 'text-[#1D4ED8]')
    ].join(''));

    const indList = indGroup === 'company' ? (model.indCompanyRows || []) : (indProg.topics || []);
    if (indGroup === 'company') {
      setHtml('mitra-ind-thead', `<tr><th class="py-2.5 px-2 w-10 text-center">No</th><th class="py-2.5 px-2.5">Perusahaan Mitra / Kontraktor</th>${th('Orang Unik', true)}${th('Sesi', true)}${th('Peserta', true)}${th('Done', true)}${th('Belum', true)}${th('% Done', true)}${th('Jam', true)}${th('Jenis Induksi')}${th('Terakhir')}</tr>`);
    } else {
      setHtml('mitra-ind-thead', `<tr><th class="py-2.5 px-2 w-10 text-center">No</th><th class="py-2.5 px-2.5">Topik Induksi &amp; PT Terlibat</th>${th('Sesi', true)}${th('Orang Unik', true)}${th('PT', true)}${th('Peserta', true)}${th('Done', true)}${th('Belum', true)}${th('% Done', true)}${th('Jam', true)}${th('Terakhir')}</tr>`);
    }
    const indPg = paginate(indList, 'indPage', 'mitra-ind', indGroup === 'company' ? 'perusahaan (Induksi)' : 'topik Induksi');
    const indBody = document.getElementById('mitra-ind-tbody');
    if (indBody) {
      indBody.innerHTML = indPg.slice.length ? indPg.slice.map((item, i) => {
        if (indGroup === 'company') {
          return `<tr class="hover:bg-surface-container-low cursor-pointer ${model.company === item.key ? 'bg-[#FAF6EC]' : ''}" ${coClick(item.key)} title="Klik untuk filter ke ${esc(item.name)}">
            <td class="py-2 px-2 text-center font-mono text-[#6B7280] tabular-nums">${indPg.start + i + 1}</td>
            <td class="py-2 px-2.5"><div class="font-semibold text-[#1F2937]">${esc(item.name)}</div></td>
            <td class="py-2 px-2 text-right tabular-nums font-semibold">${fmtInt(item.indPeople)}</td>
            <td class="py-2 px-2 text-right tabular-nums">${fmtInt(item.indSessions)}</td>
            <td class="py-2 px-2 text-right tabular-nums font-bold text-[#1D4ED8]">${fmtInt(item.indTotal)}</td>
            <td class="py-2 px-2 text-right tabular-nums font-semibold text-[#15803D]">${fmtInt(item.indDone)}</td>
            <td class="py-2 px-2 text-right tabular-nums font-semibold ${item.indUndone > 0 ? 'text-[#C83232]' : 'text-[#9CA3AF]'}">${fmtInt(item.indUndone)}</td>
            <td class="py-2 px-2 text-right whitespace-nowrap">${pctPill(item.indPct, item.indTotal > 0)}</td>
            <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F] font-semibold">${item.indHours > 0 ? fmtHrs(item.indHours) + ' j' : '—'}</td>
            <td class="py-2 px-2 text-[11px] text-[#4B5563]">${listNames(new Set(item.indTopics || []), 2)}</td>
            <td class="py-2 px-2 whitespace-nowrap tabular-nums">${esc(fmtDateShort(item.indLastIso))}</td>
          </tr>`;
        }
        return `<tr class="hover:bg-surface-container-low">
          <td class="py-2 px-2 text-center font-mono text-[#6B7280] tabular-nums">${indPg.start + i + 1}</td>
          <td class="py-2 px-2.5 max-w-[340px]"><div class="font-semibold text-[#1F2937] leading-snug">${esc(item.label)}</div><div class="text-[10px] text-[#6B7280] mt-0.5">${listNames(new Set(item.companies || []), 3)}</div></td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(item.sessions)}</td>
          <td class="py-2 px-2 text-right tabular-nums font-semibold">${fmtInt(item.people)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt((item.companies || []).length)}</td>
          <td class="py-2 px-2 text-right tabular-nums font-bold text-[#1D4ED8]">${fmtInt(item.total)}</td>
          <td class="py-2 px-2 text-right tabular-nums font-semibold text-[#15803D]">${fmtInt(item.done)}</td>
          <td class="py-2 px-2 text-right tabular-nums font-semibold ${item.undone > 0 ? 'text-[#C83232]' : 'text-[#9CA3AF]'}">${fmtInt(item.undone)}</td>
          <td class="py-2 px-2 text-right whitespace-nowrap">${pctPill(item.pct, item.total > 0)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F] font-semibold">${fmtHrs(item.hours)} j</td>
          <td class="py-2 px-2 whitespace-nowrap tabular-nums">${esc(fmtDateShort(item.lastIso))}</td>
        </tr>`;
      }).join('') : `<tr><td colspan="11" class="py-6 text-center text-[#6B7280]">Belum ada data Induksi Mitra pada periode ${esc(model.periodLabel)}.</td></tr>`;
    }
    setHtml('mitra-ind-tfoot', indList.length ? (indGroup === 'company'
      ? `<tr class="bg-surface-container-high font-semibold"><td class="py-2 px-2.5" colspan="2">Total Induksi (${fmtInt(indList.length)} PT)</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(indProg.uniquePeople)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(indProg.sessions)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#1D4ED8]">${fmtInt(indProg.total)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(indProg.done)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(indProg.undone)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtPct(indProg.pct, indProg.total > 0)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F]">${fmtHrs(indProg.hours)} j</td>
          <td class="py-2 px-2 text-[10.5px] text-[#6B7280]" colspan="2">${fmtInt(indProg.topics.length)} jenis induksi</td></tr>`
      : `<tr class="bg-surface-container-high font-semibold"><td class="py-2 px-2.5" colspan="2">Total Induksi (${fmtInt(indList.length)} topik)</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(indProg.sessions)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(indProg.uniquePeople)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(indProg.companyCount)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#1D4ED8]">${fmtInt(indProg.total)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(indProg.done)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(indProg.undone)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtPct(indProg.pct, indProg.total > 0)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F]">${fmtHrs(indProg.hours)} j</td>
          <td class="py-2 px-2"></td></tr>`) : '');

    // =====================================================================
    // Tabel 3: Rekap Operator HE & KIMPER Mitra (Per Perusahaan / Per Pelatihan)
    // =====================================================================
    const heSub = MITRA_STATE.heSubFilter;
    const heGroup = MITRA_STATE.heGroup === 'training' ? 'training' : 'company';
    const heList = heSub === 'all' ? model.filteredHe : model.filteredHe.filter(r => r.kind === heSub);
    syncSeg('data-mitra-he-group', heGroup);
    const heSubLabel = heSub === 'refresh' ? ' (Refresh)' : heSub === 'training' ? ' (Training HE)' : heSub === 'assessment' ? ' (Assessment KIMPER)' : '';
    setTxt('mitra-he-title', `Rekap Operator HE & KIMPER Mitra — ${heGroup === 'company' ? 'Per Perusahaan' : 'Per Pelatihan'}${heSubLabel}`);
    setTxt('mitra-he-subtitle', heGroup === 'company'
      ? 'Ringkasan Refresh Operator, Training HE, dan Assessment KIMPER per perusahaan mitra & kontraktor. Klik baris untuk filter PT.'
      : 'Ringkasan per jenis pelatihan / kegiatan HE (Familiarisasi, Orientasi, Refresh, Assessment KIMPER, dll).');

    const heAgg = new Map();
    heList.forEach(r => {
      let key, label;
      if (heGroup === 'company') { key = r.companyKey; label = r.companyRaw; }
      else {
        label = r.kind === 'refresh' ? 'Refresh Operator'
          : r.kind === 'assessment' ? 'Assessment KIMPER'
          : (cleanText(r.trainingType) && !/^training\s*he$/i.test(cleanText(r.trainingType)) ? cleanText(r.trainingType) : 'Training HE');
        key = r.kind + '|' + normKey(label);
      }
      let g = heAgg.get(key);
      if (!g) {
        g = { key, label, kind: r.kind, kindLabel: r.kindLabel, category: r.category, cats: new Set(), people: new Set(), companies: new Set(), units: new Map(),
          total: 0, done: 0, undone: 0, refT: 0, refD: 0, trnT: 0, trnD: 0, asT: 0, asD: 0, hours: 0, preS: 0, preC: 0, postS: 0, postC: 0 };
        heAgg.set(key, g);
      }
      g.cats.add(r.category);
      g.total++;
      if (r.isDone) { g.done++; g.hours += Number(r.hours || 0); } else g.undone++;
      if (r.kind === 'refresh') { g.refT++; if (r.isDone) g.refD++; }
      else if (r.kind === 'assessment') { g.asT++; if (r.isDone) g.asD++; }
      else { g.trnT++; if (r.isDone) g.trnD++; }
      if (r.personKey) g.people.add(r.personKey);
      if (r.companyRaw) g.companies.add(r.companyRaw);
      const u = cleanText(r.unit);
      if (u && u !== 'Unit Lainnya') g.units.set(u, (g.units.get(u) || 0) + 1);
      if (r.preScore != null) { g.preS += r.preScore; g.preC++; }
      if (r.postScore != null) { g.postS += r.postScore; g.postC++; }
    });
    const heRows = Array.from(heAgg.values()).sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, 'id'));
    const topUnits = g => Array.from(g.units.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
    const scoreTxt = g => (g.preC || g.postC)
      ? `${g.preC ? (g.preS / g.preC).toFixed(1) : '—'} → ${g.postC ? (g.postS / g.postC).toFixed(1) : '—'}`
      : '<span class="text-[#9CA3AF]">—</span>';

    if (heGroup === 'company') {
      setHtml('mitra-he-thead', `<tr><th class="py-2.5 px-2 w-10 text-center">No</th><th class="py-2.5 px-2.5">Perusahaan</th>${th('Operator', true)}${th('Refresh', true)}${th('Training HE', true)}${th('KIMPER Kompeten', true)}${th('Total Rekaman', true)}${th('Jam', true)}${th('Pre → Post', true)}${th('Unit Utama')}</tr>`);
    } else {
      setHtml('mitra-he-thead', `<tr><th class="py-2.5 px-2 w-10 text-center">No</th><th class="py-2.5 px-2.5">Jenis Pelatihan / Kegiatan</th>${th('Kategori')}${th('Operator', true)}${th('PT', true)}${th('Total Rekaman', true)}${th('Selesai / Kompeten', true)}${th('Belum', true)}${th('Jam', true)}${th('Unit Utama')}</tr>`);
    }
    const hePg = paginate(heRows, 'hePage', 'mitra-he', heGroup === 'company' ? 'perusahaan (rekap HE)' : 'jenis pelatihan HE');
    const heBody = document.getElementById('mitra-he-tbody');
    if (heBody) {
      heBody.innerHTML = hePg.slice.length ? hePg.slice.map((g, i) => {
        if (heGroup === 'company') {
          return `<tr class="hover:bg-surface-container-low cursor-pointer ${model.company === g.key ? 'bg-[#FAF6EC]' : ''}" ${coClick(g.key)} title="Klik untuk filter ke ${esc(g.label)}">
            <td class="py-2 px-2 text-center font-mono text-[#6B7280] tabular-nums">${hePg.start + i + 1}</td>
            <td class="py-2 px-2.5"><div class="font-semibold text-[#1F2937]">${esc(g.label)}</div></td>
            <td class="py-2 px-2 text-right tabular-nums font-semibold">${fmtInt(g.people.size)}</td>
            <td class="py-2 px-2 text-right tabular-nums">${ratio(g.refD, g.refT)}</td>
            <td class="py-2 px-2 text-right tabular-nums">${g.trnT > 0 ? `<span class="font-semibold text-[#8A5F0F]">${fmtInt(g.trnT)}</span>` : '<span class="text-[#9CA3AF]">—</span>'}</td>
            <td class="py-2 px-2 text-right tabular-nums">${ratio(g.asD, g.asT, 'text-[#1D4ED8]')}</td>
            <td class="py-2 px-2 text-right tabular-nums font-bold">${fmtInt(g.total)}</td>
            <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F] font-semibold">${g.hours > 0 ? fmtHrs(g.hours) + ' j' : '—'}</td>
            <td class="py-2 px-2 text-right tabular-nums font-mono">${scoreTxt(g)}</td>
            <td class="py-2 px-2 text-[11px] text-[#4B5563]">${listNames(new Set(topUnits(g)), 3)}</td>
          </tr>`;
        }
        const kindCls = g.kind === 'refresh' ? 'bg-[#ECFDF5] text-[#065F46] border-[#BBF7D0]' : g.kind === 'assessment' ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]' : 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]';
        return `<tr class="hover:bg-surface-container-low">
          <td class="py-2 px-2 text-center font-mono text-[#6B7280] tabular-nums">${hePg.start + i + 1}</td>
          <td class="py-2 px-2.5"><div class="font-semibold text-[#1F2937]">${esc(g.label)}</div><div class="text-[10px] text-[#6B7280] mt-0.5">${listNames(g.companies, 3)}</div></td>
          <td class="py-2 px-2 whitespace-nowrap"><span class="inline-flex px-1.5 py-0.5 rounded border text-[10px] font-semibold ${kindCls}">${esc(g.kindLabel)}</span></td>
          <td class="py-2 px-2 text-right tabular-nums font-semibold">${fmtInt(g.people.size)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(g.companies.size)}</td>
          <td class="py-2 px-2 text-right tabular-nums font-bold">${fmtInt(g.total)}</td>
          <td class="py-2 px-2 text-right tabular-nums font-semibold text-[#15803D]">${fmtInt(g.done)}${g.kind !== 'training' && g.total > 0 ? ` <span class="text-[10px] text-[#6B7280] font-medium">(${calcPct(g.done, g.total).toFixed(0)}%)</span>` : ''}</td>
          <td class="py-2 px-2 text-right tabular-nums font-semibold ${g.undone > 0 ? 'text-[#C83232]' : 'text-[#9CA3AF]'}">${fmtInt(g.undone)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F] font-semibold">${g.hours > 0 ? fmtHrs(g.hours) + ' j' : '—'}</td>
          <td class="py-2 px-2 text-[11px] text-[#4B5563]">${listNames(new Set(topUnits(g)), 3)}</td>
        </tr>`;
      }).join('') : '<tr><td colspan="10" class="py-6 text-center text-[#6B7280]">Belum ada rekaman Operator HE / KIMPER Mitra pada filter &amp; periode ini.</td></tr>';
    }
    const heTot = heRows.reduce((s, g) => {
      s.total += g.total; s.done += g.done; s.undone += g.undone; s.hours += g.hours;
      s.refT += g.refT; s.refD += g.refD; s.trnT += g.trnT; s.asT += g.asT; s.asD += g.asD;
      return s;
    }, { total: 0, done: 0, undone: 0, hours: 0, refT: 0, refD: 0, trnT: 0, asT: 0, asD: 0 });
    const heOpsAll = new Set(heList.map(r => r.personKey).filter(Boolean));
    const heCosAll = new Set(heList.map(r => r.companyKey).filter(Boolean));
    setHtml('mitra-he-tfoot', heRows.length ? (heGroup === 'company'
      ? `<tr class="bg-surface-container-high font-semibold"><td class="py-2 px-2.5" colspan="2">Total (${fmtInt(heRows.length)} PT)</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(heOpsAll.size)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(heTot.refD)}/${fmtInt(heTot.refT)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(heTot.trnT)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(heTot.asD)}/${fmtInt(heTot.asT)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(heTot.total)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F]">${fmtHrs(heTot.hours)} j</td>
          <td class="py-2 px-2" colspan="2"></td></tr>`
      : `<tr class="bg-surface-container-high font-semibold"><td class="py-2 px-2.5" colspan="3">Total (${fmtInt(heRows.length)} jenis)</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(heOpsAll.size)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(heCosAll.size)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(heTot.total)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(heTot.done)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(heTot.undone)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F]">${fmtHrs(heTot.hours)} j</td>
          <td class="py-2 px-2"></td></tr>`) : '');

    // =====================================================================
    // Tabel 4: Rekap Realisasi Pelatihan Lainnya (Non-HE / Umum) atau Semua
    // =====================================================================
    const realSub = MITRA_STATE.realSubFilter === 'all' ? 'all' : 'non_he';
    const realGroup = MITRA_STATE.realGroup === 'training' ? 'training' : 'company';
    syncSeg('data-mitra-real-group', realGroup);
    document.querySelectorAll('[data-mitra-real-sub]').forEach(btn => {
      const on = btn.getAttribute('data-mitra-real-sub') === realSub;
      btn.className = 'px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors ' + (on
        ? 'bg-[#1D3B2F] text-white'
        : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container');
    });
    const realSource = realSub === 'all' ? model.filteredReal : (model.filteredNonHeReal || []);
    setTxt('mitra-real-title', realSub === 'all'
      ? `Rekap Semua Realisasi Pelatihan Mitra — ${realGroup === 'company' ? 'Per Perusahaan' : 'Per Pelatihan'}`
      : `Rekap Pelatihan Lainnya (Non-HE / Umum) Mitra — ${realGroup === 'company' ? 'Per Perusahaan' : 'Per Pelatihan'}`);
    setTxt('mitra-real-subtitle', realSub === 'all'
      ? `Gabungan seluruh realisasi (Safety Mandatory, Induksi, Non-HE) pada periode ${model.periodLabel}. Safety Mandatory & Induksi juga tersedia terpisah di tabel di atas.`
      : `Pelatihan Non-HE / Umum di luar Safety Mandatory & Induksi pada periode ${model.periodLabel}. Klik baris untuk filter PT.`);

    const realAgg = new Map();
    realSource.forEach(r => {
      const key = realGroup === 'company' ? r.companyKey : normKey(r.topicLabel);
      let g = realAgg.get(key);
      if (!g) {
        g = { key, label: realGroup === 'company' ? r.companyRaw : r.topicLabel, progKey: r.progKey, progLabel: r.progLabel,
          cats: new Set(), people: new Set(), companies: new Set(), topics: new Set(), sessions: new Set(), trainers: new Set(),
          total: 0, done: 0, undone: 0, hours: 0, sm: 0, ind: 0, oth: 0, lastIso: '' };
        realAgg.set(key, g);
      }
      g.cats.add(r.category);
      g.total++;
      if (r.isDone) { g.done++; g.hours += Number(r.hours || 0); } else g.undone++;
      if (r.progKey === 'safety_mandatory') g.sm++;
      else if (r.progKey === 'induction') g.ind++;
      else g.oth++;
      if (r.personKey) g.people.add(r.personKey);
      if (r.companyRaw) g.companies.add(r.companyRaw);
      if (r.topicLabel) g.topics.add(r.topicLabel);
      if (r.trainer && r.trainer !== '-') g.trainers.add(r.trainer);
      if (r.iso) {
        g.sessions.add(`${r.iso}|${normKey(r.topicLabel)}|${normKey(r.trainer)}`);
        if (r.iso > g.lastIso) g.lastIso = r.iso;
      }
    });
    const realRows = Array.from(realAgg.values()).sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, 'id'));

    if (realGroup === 'company') {
      setHtml('mitra-real-thead', `<tr><th class="py-2.5 px-2 w-10 text-center">No</th><th class="py-2.5 px-2.5">Perusahaan</th>${th('Peserta Unik', true)}${th('Kehadiran', true)}${th('Safety Mand.', true)}${th('Induksi', true)}${th('Lainnya', true)}${th('Done', true)}${th('Belum', true)}${th('% Done', true)}${th('Jam', true)}${th('Topik', true)}</tr>`);
    } else {
      setHtml('mitra-real-thead', `<tr><th class="py-2.5 px-2 w-10 text-center">No</th><th class="py-2.5 px-2.5">Topik Pelatihan</th>${th('Program')}${th('Sesi', true)}${th('Peserta Unik', true)}${th('PT', true)}${th('Done', true)}${th('Belum', true)}${th('% Done', true)}${th('Jam', true)}${th('Terakhir')}</tr>`);
    }
    const realPg = paginate(realRows, 'realPage', 'mitra-real', realGroup === 'company' ? 'perusahaan (rekap realisasi)' : 'topik pelatihan');
    const realBody = document.getElementById('mitra-real-tbody');
    if (realBody) {
      realBody.innerHTML = realPg.slice.length ? realPg.slice.map((g, i) => {
        const pct = calcPct(g.done, g.total);
        if (realGroup === 'company') {
          return `<tr class="hover:bg-surface-container-low cursor-pointer ${model.company === g.key ? 'bg-[#FAF6EC]' : ''}" ${coClick(g.key)} title="Klik untuk filter ke ${esc(g.label)}">
            <td class="py-2 px-2 text-center font-mono text-[#6B7280] tabular-nums">${realPg.start + i + 1}</td>
            <td class="py-2 px-2.5"><div class="font-semibold text-[#1F2937]">${esc(g.label)}</div></td>
            <td class="py-2 px-2 text-right tabular-nums font-semibold">${fmtInt(g.people.size)}</td>
            <td class="py-2 px-2 text-right tabular-nums font-bold">${fmtInt(g.total)}</td>
            <td class="py-2 px-2 text-right tabular-nums">${g.sm ? fmtInt(g.sm) : '<span class="text-[#9CA3AF]">—</span>'}</td>
            <td class="py-2 px-2 text-right tabular-nums">${g.ind ? fmtInt(g.ind) : '<span class="text-[#9CA3AF]">—</span>'}</td>
            <td class="py-2 px-2 text-right tabular-nums">${g.oth ? fmtInt(g.oth) : '<span class="text-[#9CA3AF]">—</span>'}</td>
            <td class="py-2 px-2 text-right tabular-nums font-semibold text-[#15803D]">${fmtInt(g.done)}</td>
            <td class="py-2 px-2 text-right tabular-nums font-semibold ${g.undone > 0 ? 'text-[#C83232]' : 'text-[#9CA3AF]'}">${fmtInt(g.undone)}</td>
            <td class="py-2 px-2 text-right whitespace-nowrap">${pctPill(pct, g.total > 0)}</td>
            <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F] font-semibold">${fmtHrs(g.hours)} j</td>
            <td class="py-2 px-2 text-right tabular-nums">${fmtInt(g.topics.size)}</td>
          </tr>`;
        }
        return `<tr class="hover:bg-surface-container-low">
          <td class="py-2 px-2 text-center font-mono text-[#6B7280] tabular-nums">${realPg.start + i + 1}</td>
          <td class="py-2 px-2.5 max-w-[320px]"><div class="font-semibold text-[#1F2937] leading-snug">${esc(g.label)}</div><div class="text-[10px] text-[#6B7280] mt-0.5">${listNames(g.companies, 3)}</div></td>
          <td class="py-2 px-2 whitespace-nowrap">${progBadgeHtml(g.progKey, g.progLabel)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(g.sessions.size)}</td>
          <td class="py-2 px-2 text-right tabular-nums font-semibold">${fmtInt(g.people.size)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(g.companies.size)}</td>
          <td class="py-2 px-2 text-right tabular-nums font-semibold text-[#15803D]">${fmtInt(g.done)}</td>
          <td class="py-2 px-2 text-right tabular-nums font-semibold ${g.undone > 0 ? 'text-[#C83232]' : 'text-[#9CA3AF]'}">${fmtInt(g.undone)}</td>
          <td class="py-2 px-2 text-right whitespace-nowrap">${pctPill(pct, g.total > 0)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F] font-semibold">${fmtHrs(g.hours)} j</td>
          <td class="py-2 px-2 whitespace-nowrap tabular-nums">${esc(fmtDateShort(g.lastIso))}</td>
        </tr>`;
      }).join('') : '<tr><td colspan="12" class="py-6 text-center text-[#6B7280]">Belum ada realisasi pelatihan Mitra pada filter &amp; periode ini.</td></tr>';
    }
    const rTot = realRows.reduce((s, g) => {
      s.total += g.total; s.done += g.done; s.undone += g.undone; s.hours += g.hours; s.sm += g.sm; s.ind += g.ind; s.oth += g.oth;
      return s;
    }, { total: 0, done: 0, undone: 0, hours: 0, sm: 0, ind: 0, oth: 0 });
    const rPeople = new Set(realSource.map(r => r.personKey).filter(Boolean));
    const rCos = new Set(realSource.map(r => r.companyKey).filter(Boolean));
    const rSess = realRows.reduce((s, g) => s + g.sessions.size, 0);
    setHtml('mitra-real-tfoot', realRows.length ? (realGroup === 'company'
      ? `<tr class="bg-surface-container-high font-semibold"><td class="py-2 px-2.5" colspan="2">Total (${fmtInt(realRows.length)} PT)</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(rPeople.size)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(rTot.total)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(rTot.sm)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(rTot.ind)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(rTot.oth)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(rTot.done)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(rTot.undone)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtPct(calcPct(rTot.done, rTot.total), rTot.total > 0)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F]">${fmtHrs(rTot.hours)} j</td>
          <td class="py-2 px-2"></td></tr>`
      : `<tr class="bg-surface-container-high font-semibold"><td class="py-2 px-2.5" colspan="3">Total (${fmtInt(realRows.length)} topik)</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(rSess)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(rPeople.size)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtInt(rCos.size)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(rTot.done)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(rTot.undone)}</td>
          <td class="py-2 px-2 text-right tabular-nums">${fmtPct(calcPct(rTot.done, rTot.total), rTot.total > 0)}</td>
          <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F]">${fmtHrs(rTot.hours)} j</td>
          <td class="py-2 px-2"></td></tr>`) : '');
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

    const hasLocalFilter = model.company !== 'ALL' || model.department !== 'ALL' || Boolean(MITRA_STATE.search.trim());
    const resetBtn = document.getElementById('mitra-reset-btn');
    if (resetBtn) resetBtn.classList.toggle('hidden', !hasLocalFilter);

    const t = model.totals;
    const h = model.heSummary;
    const smProg = model.programSummary.find(p => p.key === 'safety_mandatory') || { total: 0, done: 0, undone: 0, pct: 0, hours: 0, uniquePeople: 0, sessions: 0, companyCount: 0, topics: [] };
    const indProg = model.programSummary.find(p => p.key === 'induction') || { total: 0, done: 0, undone: 0, pct: 0, hours: 0, uniquePeople: 0, sessions: 0, companyCount: 0, topics: [] };
    const nonHeProg = model.programSummary.find(p => p.key === 'non_he') || { total: 0, done: 0, undone: 0, pct: 0, hours: 0, uniquePeople: 0, sessions: 0, companyCount: 0, topics: [] };
    const mitraHireLbl = typeof window.formatManpowerHireFilterLabel === 'function' ? window.formatManpowerHireFilterLabel() : '';
    setTxt('mitra-status-pill', `${fmtInt(t.companies)} PT Mitra · ${model.modeLabel}: ${model.periodLabel}${mitraHireLbl ? ` · Cut-Off MP ${mitraHireLbl}` : ''}`);

    // --- 6 Kartu KPI Mitra (Terpisah: Non-Induksi, Safety Mandatory, Induksi, HE) ---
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

      const nonSafetyTopicsMap = new Map();
      (model.filteredNonHeReal || []).forEach(r => {
        const lbl = cleanText(r.topicLabel) || 'Pelatihan Lainnya';
        nonSafetyTopicsMap.set(lbl, (nonSafetyTopicsMap.get(lbl) || 0) + 1);
      });
      const nonSafetyTopics = Array.from(nonSafetyTopicsMap.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'id'));
      const nonSafetyShort = nonSafetyTopics.length
        ? nonSafetyTopics.slice(0, 2).map(([lbl, cnt]) => `${lbl} (${fmtInt(cnt)})`).join(', ')
          + (nonSafetyTopics.length > 2 ? ` +${nonSafetyTopics.length - 2} topik` : '')
        : '';
      const nonSafetyFull = nonSafetyTopics.map(([lbl, cnt]) => `${lbl} (${fmtInt(cnt)})`).join(', ');
      const nonIndDetailText = nonSafetyShort
        ? `Safety Mandatory: ${fmtInt(smProg.total)} · Di luar Safety: ${nonSafetyShort} · Total jam (+Induksi): ${fmtHrs(t.hours)}j`
        : `Semua dari Safety Mandatory (${fmtInt(smProg.total)}) · Total jam (+Induksi): ${fmtHrs(t.hours)}j`;
      const nonIndDetailTitle = nonSafetyFull
        ? `Safety Mandatory: ${fmtInt(smProg.total)} · Di luar Safety Mandatory: ${nonSafetyFull} · Jam Non-Induksi: ${fmtHrs(t.nonIndHours)}j · Jam Induksi: ${fmtHrs(indProg.hours)}j · Total: ${fmtHrs(t.hours)}j`
        : nonIndDetailText;

      kpiHost.innerHTML = [
        kpiCard(CLR.gold, 'PERUSAHAAN MITRA AKTIF', `${fmtInt(t.companies)} PT`, model.mode === 'all' ? 'Total perusahaan mitra & kontraktor' : `PT aktif pada periode ${model.modeLabel}`, `Labour Supply: ${fmtInt(t.lsCompanyCount)} PT · Eksternal: ${fmtInt(t.extCompanyCount)} PT · Roster: ${fmtInt(t.totalRosterCompanies)} PT`, model.company === 'ALL' ? model.modeLabel : '1 PT dipilih'),
        kpiCard(CLR.primary, 'PESERTA UNIK & MANPOWER', `${fmtInt(t.uniquePeople)} Orang`, `Peserta unik: Pelatihan ${fmtInt(t.nonIndUniquePeople)} · Induksi ${fmtInt(indProg.uniquePeople)}`, `Kapasitas roster mitra: ${fmtInt(t.manpower)} personel` + (mitraHireLbl ? ` (${mitraHireLbl})` : ''), ''),
        `<div class="esc-tile" style="border-left-color:${CLR.primary}">
          <div>
            <div class="esc-tile-head">
              <span class="esc-tile-label">PELATIHAN (TANPA INDUKSI)</span>
              ${t.avgRating != null ? `<span class="esc-tile-badge">Rating ★ ${esc(t.avgRating.toFixed(2))}</span>` : ''}
            </div>
            <div class="esc-tile-val">${esc(fmtInt(t.nonIndRealTotal))} Peserta</div>
            <div class="esc-tile-sub">Selesai ${esc(fmtInt(t.nonIndRealDone))} dari ${esc(fmtInt(t.nonIndRealTotal))} (${esc(fmtPct(t.nonIndRealPct, t.nonIndRealTotal > 0))})${t.nonIndRealUndone > 0 ? ` · Belum ${esc(fmtInt(t.nonIndRealUndone))}` : ''} · ${esc(fmtHrs(t.nonIndHours))} jam</div>
          </div>
          <div class="esc-tile-detail" title="${esc(nonIndDetailTitle)}">${esc(nonIndDetailText)}</div>
        </div>`,
        kpiCard(CLR.done, 'SAFETY MANDATORY (18 MODUL)', `${fmtInt(smProg.total)} Peserta`, `Selesai ${fmtInt(smProg.done)} (${fmtPct(smProg.pct, smProg.total > 0)}) · Belum ${fmtInt(smProg.undone)} · ${fmtHrs(smProg.hours)} jam`, `${fmtInt(smProg.sessions)} sesi · ${fmtInt(smProg.uniquePeople)} org · ${fmtInt(smProg.companyCount)} PT` + (t.jcsTarget > 0 ? ` · JCS ${t.asOfLabel}: ${fmtInt(t.jcsDone)}/${fmtInt(t.jcsTarget)}` : ''), t.jcsTarget > 0 ? `JCS ${t.jcsPct.toFixed(1)}%` : '18 Modul'),
        kpiCard(CLR.blue, 'INDUKSI (OHSE, HR & AREA)', `${fmtInt(indProg.total)} Peserta`, `Selesai ${fmtInt(indProg.done)} (${fmtPct(indProg.pct, indProg.total > 0)}) · Belum ${fmtInt(indProg.undone)} · ${fmtHrs(indProg.hours)} jam`, `${fmtInt(indProg.sessions)} sesi · ${fmtInt(indProg.uniquePeople)} org · ${fmtInt(indProg.companyCount)} PT`, 'Terpisah'),
        kpiCard(CLR.goldDeep, 'OPERATOR HE & KIMPER MITRA', `${fmtInt(h.refresh.total + h.training.total + h.assessment.total)} Rekaman`, `Refresh ${fmtInt(h.refresh.done)}/${fmtInt(h.refresh.total)} · Training ${fmtInt(h.training.total)} · KIMPER ${fmtInt(h.assessment.done)}/${fmtInt(h.assessment.total)}`, `Jam HE: ${fmtHrs(h.hours)} jam` + (h.avgPost != null ? ` · Rata-rata Post-Test: ${h.avgPost.toFixed(1)}` : ''), h.avgPre != null && h.avgPost != null ? `Tes ${h.avgPre.toFixed(0)}→${h.avgPost.toFixed(0)}` : '')
      ].join('');
    }

    // --- Scorecard Terpisah: Safety Mandatory vs Induksi (Menyesuaikan Filter Weekly / Monthly / Yearly / Semua) ---
    const scHost = document.getElementById('mitra-safety-ind-scorecards');
    if (scHost) {
      const scCell = (lbl, val, sub, cls) => `<div class="rounded-md bg-white border border-[#E6E2DA] px-2.5 py-2 flex flex-col gap-0.5">
        <span class="text-[10px] font-semibold uppercase tracking-wide text-[#6B7280]">${esc(lbl)}</span>
        <span class="text-lg font-extrabold tabular-nums leading-tight ${cls || 'text-[#1F2937]'}">${val}</span>
        <span class="text-[10.5px] text-[#6B7280] tabular-nums truncate" title="${esc(sub)}">${esc(sub)}</span>
      </div>`;
      const smTopChips = (smProg.topics || []).slice(0, 4).map(tp =>
        `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-[#BBF7D0] text-[10.5px] text-[#065F46] font-medium">${esc(tp.label)} <strong class="tabular-nums">(${fmtInt(tp.total)})</strong></span>`
      ).join('') || '<span class="text-[11px] text-[#6B7280]">Belum ada sesi Safety Mandatory pada periode ini.</span>';
      const indTopChips = (indProg.topics || []).slice(0, 4).map(tp =>
        `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-[#BFDBFE] text-[10.5px] text-[#1E40AF] font-medium">${esc(tp.label)} <strong class="tabular-nums">(${fmtInt(tp.total)})</strong></span>`
      ).join('') || '<span class="text-[11px] text-[#6B7280]">Belum ada sesi Induksi pada periode ini.</span>';
      const topIndCo = (model.indCompanyRows && model.indCompanyRows[0]) ? model.indCompanyRows[0] : null;
      const topSmCo = (model.safetyCompanyRows && model.safetyCompanyRows[0] && model.safetyCompanyRows[0].safetyTotal > 0) ? model.safetyCompanyRows[0] : null;

      const safetyScorecardHtml = `<div class="rounded-lg border border-[#B7E4CC] shadow-sm p-3.5 sm:p-4 flex flex-col gap-3" style="background:linear-gradient(180deg,#F3FCF7 0%,#FFFFFF 100%);border-left:4px solid #15803D">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-full bg-[#15803D]"></span>
              <h3 class="text-sm font-extrabold uppercase tracking-wide text-[#14532D]">Scorecard Safety Mandatory — Mitra</h3>
              <span class="px-1.5 py-0.5 rounded bg-[#DCFCE7] border border-[#86EFAC] text-[#14532D] text-[10px] font-semibold">18 Modul Wajib</span>
            </div>
            <p class="text-[11px] text-[#4B5563] mt-0.5">Filter aktif: <strong class="text-[#14532D]">${esc(model.modeLabel)} · ${esc(model.periodLabel)}</strong> · ${esc(model.companyLabel)}</p>
          </div>
          <div class="flex items-center gap-1.5">
            ${pctPill(smProg.pct, smProg.total > 0)}
            <button type="button" onclick="var el=document.getElementById('mitra-safety-table-card');if(el)el.scrollIntoView({behavior:'smooth',block:'start'});" class="px-2 py-0.5 rounded bg-[#15803D] text-white text-[10.5px] font-semibold hover:bg-[#166534] cursor-pointer">Tabel Safety &darr;</button>
          </div>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          ${scCell('Peserta Periode', fmtInt(smProg.total), `${fmtInt(smProg.uniquePeople)} org unik`, 'text-[#14532D]')}
          ${scCell('Selesai (Done)', fmtInt(smProg.done), `Undone ${fmtInt(smProg.undone)} · ${fmtPct(smProg.pct, smProg.total > 0)}`, 'text-[#15803D]')}
          ${scCell('Sesi & Modul', `${fmtInt(smProg.sessions)} sesi`, `${fmtInt(smProg.topics.length)}/18 modul · ${fmtInt(smProg.companyCount)} PT`, 'text-[#1F2937]')}
          ${scCell('Jam Safety', `${fmtHrs(smProg.hours)} j`, topSmCo ? `Top: ${topSmCo.name.slice(0, 18)}` : 'Belum ada sesi', 'text-[#8A5F0F]')}
        </div>
        <div class="rounded-md bg-white border border-[#DCEFE4] px-3 py-2 flex flex-col gap-1.5">
          <div class="flex flex-wrap items-center justify-between gap-1 text-[11px]">
            <span class="font-semibold text-[#14532D]">Kepatuhan JCS Safety Mandatory (${esc(t.asOfLabel)})</span>
            <span class="font-mono font-bold text-[#15803D] tabular-nums">${t.jcsTarget > 0 ? `${t.jcsPct.toFixed(1)}% (${fmtInt(t.jcsDone)}/${fmtInt(t.jcsTarget)})` : 'Non-JCS'}${model.mode !== 'all' && t.jcsAddedInPeriod > 0 ? ` · +${fmtInt(t.jcsAddedInPeriod)} periode ini` : ''}</span>
          </div>
          <div class="h-2 rounded-full bg-[#E8F5EE] overflow-hidden"><div class="h-full rounded-full bg-[#15803D]" style="width:${(t.jcsTarget > 0 ? t.jcsPct : smProg.pct).toFixed(1)}%"></div></div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">${smTopChips}</div>
      </div>`;

      const indScorecardHtml = `<div class="rounded-lg border border-[#BFDBFE] shadow-sm p-3.5 sm:p-4 flex flex-col gap-3" style="background:linear-gradient(180deg,#F2F7FF 0%,#FFFFFF 100%);border-left:4px solid #1D4ED8">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-full bg-[#1D4ED8]"></span>
              <h3 class="text-sm font-extrabold uppercase tracking-wide text-[#1E3A8A]">Scorecard Induksi (Induction) — Mitra</h3>
              <span class="px-1.5 py-0.5 rounded bg-[#DBEAFE] border border-[#93C5FD] text-[#1E40AF] text-[10px] font-semibold">Terpisah dari Safety</span>
            </div>
            <p class="text-[11px] text-[#4B5563] mt-0.5">Filter aktif: <strong class="text-[#1E3A8A]">${esc(model.modeLabel)} · ${esc(model.periodLabel)}</strong> · ${esc(model.companyLabel)}</p>
          </div>
          <div class="flex items-center gap-1.5">
            ${pctPill(indProg.pct, indProg.total > 0)}
            <button type="button" onclick="var el=document.getElementById('mitra-induction-table-card');if(el)el.scrollIntoView({behavior:'smooth',block:'start'});" class="px-2 py-0.5 rounded bg-[#1D4ED8] text-white text-[10.5px] font-semibold hover:bg-[#1E40AF] cursor-pointer">Tabel Induksi &darr;</button>
          </div>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          ${scCell('Peserta Induksi', fmtInt(indProg.total), `${fmtInt(indProg.uniquePeople)} org unik`, 'text-[#1E3A8A]')}
          ${scCell('Selesai (Done)', fmtInt(indProg.done), `Undone ${fmtInt(indProg.undone)} · ${fmtPct(indProg.pct, indProg.total > 0)}`, 'text-[#15803D]')}
          ${scCell('Sesi & Jenis', `${fmtInt(indProg.sessions)} sesi`, `${fmtInt(indProg.topics.length)} jenis · ${fmtInt(indProg.companyCount)} PT`, 'text-[#1F2937]')}
          ${scCell('Jam Induksi', `${fmtHrs(indProg.hours)} j`, topIndCo ? `Top: ${topIndCo.name.slice(0, 18)}` : 'Belum ada sesi', 'text-[#8A5F0F]')}
        </div>
        <div class="rounded-md bg-white border border-[#DBEAFE] px-3 py-2 flex flex-col gap-1.5">
          <div class="flex flex-wrap items-center justify-between gap-1 text-[11px]">
            <span class="font-semibold text-[#1E3A8A]">Tingkat Penyelesaian Induksi (${esc(model.modeLabel)})</span>
            <span class="font-mono font-bold text-[#1D4ED8] tabular-nums">${indProg.total > 0 ? `${indProg.pct.toFixed(1)}% (${fmtInt(indProg.done)}/${fmtInt(indProg.total)})` : '0 peserta'}${topIndCo ? ` · PT Terbanyak: ${esc(topIndCo.name.slice(0, 22))} (${fmtInt(topIndCo.indTotal)})` : ''}</span>
          </div>
          <div class="h-2 rounded-full bg-[#E8F0FE] overflow-hidden"><div class="h-full rounded-full bg-[#1D4ED8]" style="width:${indProg.pct.toFixed(1)}%"></div></div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">${indTopChips}</div>
      </div>`;

      scHost.innerHTML = safetyScorecardHtml + indScorecardHtml;
    }

    // --- Grafik 1A: Tren Terpisah Safety Mandatory vs Induksi Mitra ---
    const trSafety = document.getElementById('mitra-trend-safety-chart');
    if (trSafety) trSafety.innerHTML = svgMitraTrend(model.safetyTrendBuckets, { doneColor: CLR.done, ariaLabel: 'Tren Safety Mandatory Mitra Done vs Undone', height: 215 });
    setTxt('mitra-trend-safety-sub', `${model.modeLabel}: ${model.periodLabel} · ${fmtInt(smProg.total)} peserta (${fmtInt(smProg.done)} done · ${fmtInt(smProg.undone)} belum · ${fmtHrs(smProg.hours)} jam)`);

    const trInd = document.getElementById('mitra-trend-ind-chart');
    if (trInd) trInd.innerHTML = svgMitraTrend(model.indTrendBuckets, { doneColor: CLR.blue, ariaLabel: 'Tren Induksi Mitra Done vs Undone', height: 215 });
    setTxt('mitra-trend-ind-sub', `${model.modeLabel}: ${model.periodLabel} · ${fmtInt(indProg.total)} peserta (${fmtInt(indProg.done)} done · ${fmtInt(indProg.undone)} belum · ${fmtHrs(indProg.hours)} jam)`);

    // --- Grafik 1B: Perbandingan Tren per Program (4 Seri Warna) ---
    const trChart = document.getElementById('mitra-trend-chart');
    if (trChart) trChart.innerHTML = svgMitraProgramTrend(model.trendBuckets);
    setTxt('mitra-trend-sub', `${model.modeLabel}: ${model.periodLabel} · Safety ${fmtInt(smProg.total)} · Induksi ${fmtInt(indProg.total)} · HE ${fmtInt(model.filteredHe.length)} · Non-HE ${fmtInt(nonHeProg.total)}.`);

    // --- Grafik 1A-Cum: Safety Mandatory Completion Trend Mitra (Cumulative %, 2 desimal) ---
    const mitCumHost = document.getElementById('mitra-safety-cum-trend-chart');
    const mitCumSub = document.getElementById('mitra-safety-cum-trend-sub');
    if (mitCumHost && typeof window.renderLndCumulativeTrendSvg === 'function') {
      const mSrc = model.safetyCumTrend;
      const mData = (mSrc && typeof window.buildLndCumulativeTrendData === 'function') ? window.buildLndCumulativeTrendData(mSrc, { maxPoints: 24 }) : null;
      if (mData && mData.shown.length) {
        mitCumHost.innerHTML = window.renderLndCumulativeTrendSvg(mSrc, {
          idPrefix: 'mitraCumTr',
          width: 1000,
          height: 270,
          decimals: 2,
          color: '#15803D',
          ariaLabel: 'Safety Mandatory completion trend kumulatif Mitra dan Kontraktor'
        });
        if (mitCumSub) {
          mitCumSub.textContent = `${model.companyLabel} · ${fmtInt(mData.last.count)} dari ${fmtInt(mData.target)} target JCS Safety Mandatory selesai • ${mData.last.pct.toFixed(2)}% per ${mData.last.date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}` + (mData.undated > 0 ? ` (${fmtInt(mData.undated)} selesai tanpa tanggal tidak masuk kurva)` : '');
        }
      } else {
        if (mitCumSub) mitCumSub.textContent = `${model.companyLabel} · ${mSrc && mSrc.target > 0 ? 'Belum ada realisasi JCS Safety Mandatory bertanggal.' : 'Tidak ada target JCS Safety Mandatory pada filter perusahaan ini.'}`;
        mitCumHost.innerHTML = `<p class="py-6 text-center text-xs text-on-surface-variant">${mSrc && mSrc.target > 0 ? 'Belum ada realisasi selesai bertanggal untuk kurva kumulatif.' : 'Perusahaan terpilih tidak memiliki target JCS Safety Mandatory (roster non-JCS).'}</p>`;
      }
    }

    // --- Grafik 1B & 1C: Timeline Mingguan & Harian Mitra (Dengan Filter Program Terpisah) ---
    renderMitraTimelines(model);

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

    // --- Grafik 3: Top 12 Perusahaan Mitra (Dengan Pemisahan Program) ---
    renderMitraTopCompanies(model);

    // --- Grafik 4: 3 Donut Operator HE & KIMPER Mitra + Strip Ringkasan + Top Unit HE ---
    const heTotalRecs = h.refresh.total + h.training.total + h.assessment.total;
    const heDoneRecs = h.refresh.done + h.training.done + h.assessment.done;
    const heUniqueOps = new Set();
    const heUniqueCos = new Set();
    const heTrnOps = new Set();
    const heTrnCos = new Set();
    let heTrnHours = 0;
    let heTimedDoneRecs = 0;
    const heUnitMap = new Map();
    model.filteredHe.forEach(r => {
      if (r.personKey) heUniqueOps.add(r.personKey);
      if (r.companyKey) heUniqueCos.add(r.companyKey);
      if (r.isDone && Number(r.hours || 0) > 0) heTimedDoneRecs++;
      if (r.kind === 'training') {
        if (r.personKey) heTrnOps.add(r.personKey);
        if (r.companyKey) heTrnCos.add(r.companyKey);
        heTrnHours += Number(r.hours || 0);
      }
      const uName = cleanText(r.unit) || 'Unit Lainnya';
      let u = heUnitMap.get(uName);
      if (!u) {
        u = { name: uName, total: 0, done: 0, undone: 0, trn: 0, assess: 0, refresh: 0, hours: 0, companies: new Set() };
        heUnitMap.set(uName, u);
      }
      u.total++;
      if (r.kind === 'training') u.trn++;
      else if (r.kind === 'assessment') u.assess++;
      else if (r.kind === 'refresh') u.refresh++;
      if (r.isDone) { u.done++; u.hours += Number(r.hours || 0); } else u.undone++;
      if (r.companyKey) u.companies.add(r.companyKey);
    });
    const heTopUnits = Array.from(heUnitMap.values())
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'id'));

    const heDonutHost = document.getElementById('mitra-he-donuts');
    if (heDonutHost) {
      heDonutHost.innerHTML = svgMitraDonuts([
        { filterKey: 'refresh', title: 'Refresh Operator', sub: `Mining ${fmtInt(h.refreshMining.total)} · Proc ${fmtInt(h.refreshProc.total)}`, total: h.refresh.total, done: h.refresh.done, undone: h.refresh.undone, doneLabel: 'Selesai', undoneLabel: 'Belum', centerLabel: 'Selesai', color: CLR.done },
        { filterKey: 'training', countMode: true, title: 'Training HE', sub: 'Pelaksanaan Pelatihan', total: h.training.total, done: h.training.done, undone: h.training.undone, centerLabel: 'Terlaksana', undoneLabel: 'Proses', leftText: `${fmtInt(heTrnOps.size)} operator`, rightText: heTrnHours > 0 ? `${fmtHrs(heTrnHours)} jam` : `${fmtInt(heTrnCos.size)} PT`, footText: `${fmtInt(heTrnCos.size)} PT terlibat`, tipExtra: `${fmtInt(heTrnOps.size)} operator · ${fmtHrs(heTrnHours)} jam`, color: CLR.gold },
        { filterKey: 'assessment', title: 'Assessment KIMPER', sub: 'Kelulusan Kompeten', total: h.assessment.total, done: h.assessment.done, undone: h.assessment.undone, doneLabel: 'Kompeten', undoneLabel: 'Belum', centerLabel: 'Kompeten', color: CLR.blue }
      ]);
    }

    const heStripHost = document.getElementById('mitra-he-kpi-strip');
    if (heStripHost) {
      const scoreDelta = (h.avgPre != null && h.avgPost != null) ? (h.avgPost - h.avgPre) : null;
      const deltaBadge = scoreDelta != null
        ? `<span class="inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold tabular-nums ${scoreDelta >= 0 ? 'bg-[#ECFDF5] text-[#065F46]' : 'bg-[#FEF2F2] text-[#B91C1C]'}">${scoreDelta >= 0 ? '+' : ''}${scoreDelta.toFixed(1)}</span>`
        : '';
      const avgHrs = heTimedDoneRecs > 0 ? (h.hours / heTimedDoneRecs) : 0;
      heStripHost.innerHTML = `
        <div class="rounded border border-[#ECE8E0] bg-surface-container-low/60 px-2.5 py-2 flex flex-col gap-0.5">
          <span class="text-[10px] font-semibold uppercase tracking-wide text-[#6B7280]">Total Rekaman HE</span>
          <div class="text-sm font-bold text-[#1F2937] tabular-nums">${fmtInt(heTotalRecs)} <span class="text-[11px] font-medium text-[#6B7280]">rekaman</span></div>
          <span class="text-[10.5px] text-[#6B7280] tabular-nums">${fmtInt(heUniqueOps.size)} operator · ${fmtInt(heUniqueCos.size)} PT</span>
        </div>
        <div class="rounded border border-[#ECE8E0] bg-surface-container-low/60 px-2.5 py-2 flex flex-col gap-0.5">
          <span class="text-[10px] font-semibold uppercase tracking-wide text-[#6B7280]">Total Jam HE Mitra</span>
          <div class="text-sm font-bold text-[#8A5F0F] tabular-nums">${fmtHrs(h.hours)} jam</div>
          <span class="text-[10.5px] text-[#6B7280] tabular-nums">${avgHrs > 0 ? `Rata-rata ${fmtHrs(avgHrs)} jam/rek (${fmtInt(heTimedDoneRecs)} berdurasi)` : 'Belum ada durasi jam'}</span>
        </div>
        <div class="rounded border border-[#ECE8E0] bg-surface-container-low/60 px-2.5 py-2 flex flex-col gap-0.5">
          <span class="text-[10px] font-semibold uppercase tracking-wide text-[#6B7280]">Peningkatan Nilai Tes</span>
          <div class="flex items-center gap-1.5 text-sm font-bold text-[#1F2937] tabular-nums">
            <span>${h.avgPre != null ? h.avgPre.toFixed(1) : '—'} → ${h.avgPost != null ? h.avgPost.toFixed(1) : '—'}</span>
            ${deltaBadge}
          </div>
          <span class="text-[10.5px] text-[#6B7280] tabular-nums">${h.postCnt > 0 ? `Dari ${fmtInt(h.postCnt)} hasil post-test` : 'Belum ada nilai tes'}</span>
        </div>`;
    }

    setTxt('mitra-he-units-meta', heTopUnits.length ? `${fmtInt(heTopUnits.length)} jenis unit` : '0 unit');
    const heUnitsHost = document.getElementById('mitra-he-units-chart');
    if (heUnitsHost) {
      const topU = heTopUnits.slice(0, 6);
      if (!topU.length) {
        heUnitsHost.innerHTML = '<p class="py-4 text-center text-xs text-[#6B7280]">Belum ada rekaman unit HE Mitra pada periode &amp; filter ini.</p>';
      } else {
        const maxU = Math.max(1, ...topU.map(u => u.total));
        heUnitsHost.innerHTML = topU.map(u => {
          const w = Math.max(4, (u.total / maxU) * 100);
          const doneShare = u.total > 0 ? (u.done / u.total) * 100 : 100;
          const parts = [];
          if (u.trn > 0) parts.push(`Trn ${fmtInt(u.trn)}`);
          if (u.assess > 0) parts.push(`KIMPER ${fmtInt(u.assess)}`);
          if (u.refresh > 0) parts.push(`Ref ${fmtInt(u.refresh)}`);
          const rightMeta = u.undone > 0
            ? `<span class="inline-flex px-1.5 py-0.5 rounded bg-[#FEF2F2] text-[#B91C1C] text-[10px] font-semibold">${fmtInt(u.undone)} belum</span>`
            : `<span class="text-[10.5px] text-[#6B7280]">${esc(parts.join(' · '))}</span>`;
          return `<div class="flex flex-col gap-1">
            <div class="flex items-center justify-between gap-2 text-xs">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="font-medium text-[#1F2937] truncate" title="${esc(u.name)}">${esc(u.name)}</span>
                <span class="text-[10px] text-[#6B7280] shrink-0 tabular-nums">${fmtInt(u.companies.size)} PT</span>
              </div>
              <div class="flex items-center gap-2 shrink-0 text-[11px] tabular-nums">
                ${rightMeta}
                <span class="font-bold text-[#1F2937]">${fmtInt(u.total)} rek</span>
              </div>
            </div>
            <div class="h-1.5 rounded bg-surface-container overflow-hidden">
              <div class="h-full flex" style="width:${w.toFixed(1)}%">
                <div class="h-full bg-[#1D3B2F]" style="width:${doneShare.toFixed(1)}%"></div>
                <div class="h-full bg-[#E5A5A5]" style="width:${(100 - doneShare).toFixed(1)}%"></div>
              </div>
            </div>
          </div>`;
        }).join('');
      }
    }

    const heFoot = document.getElementById('mitra-he-donut-foot');
    if (heFoot) {
      heFoot.innerHTML = `<span>Refresh Area: <b class="text-on-surface">Mining ${fmtInt(h.refreshMining.done)}/${fmtInt(h.refreshMining.total)}</b> · <b class="text-on-surface">Processing ${fmtInt(h.refreshProc.done)}/${fmtInt(h.refreshProc.total)}</b></span><button type="button" onclick="var el=document.getElementById('mitra-he-detail-card');if(el)el.scrollIntoView({behavior:'smooth',block:'start'});" class="text-[11px] font-semibold text-[#1D3B2F] hover:underline cursor-pointer">Lihat Detail HE &darr;</button>`;
    }

    // --- Tabel 1: Rekap per Perusahaan (PT Mitra / Kontraktor) ---
    setTxt('mitra-company-count', `${fmtInt(model.companyRows.length)} perusahaan${model.mode !== 'all' ? ` aktif (${model.modeLabel})` : ''}`);
    const coTbody = document.getElementById('mitra-company-tbody');
    const coTfoot = document.getElementById('mitra-company-tfoot');
    if (coTbody) {
      coTbody.innerHTML = model.companyRows.length ? model.companyRows.map((c, i) => `<tr class="hover:bg-surface-container-low cursor-pointer ${model.company === c.key ? 'bg-[#FAF6EC]' : ''}" onclick="setMitraCompanyFilter(${JSON.stringify(model.company === c.key ? 'ALL' : c.key).replace(/"/g, '&quot;')})" title="Klik untuk filter ke ${esc(c.name)}">
        <td class="py-2 px-2 text-center font-mono text-[#6B7280] tabular-nums">${i + 1}</td>
        <td class="py-2 px-2.5"><div class="font-bold text-[#1F2937]">${esc(c.name)}</div></td>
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
      const totCoMp = model.companyRows.reduce((s, c) => s + c.manpower, 0);
      const totSafetyDone = model.companyRows.reduce((s, c) => s + c.safetyDone, 0);
      const totSafety = model.companyRows.reduce((s, c) => s + c.safetyTotal, 0);
      const totIndDone = model.companyRows.reduce((s, c) => s + c.indDone, 0);
      const totInd = model.companyRows.reduce((s, c) => s + c.indTotal, 0);
      const totHeOpsDone = model.companyRows.reduce((s, c) => s + c.heOpsDone, 0);
      const totHeOps = model.companyRows.reduce((s, c) => s + c.heOpsTotal, 0);
      const totHeAsDone = model.companyRows.reduce((s, c) => s + c.heAssessDone, 0);
      const totHeAs = model.companyRows.reduce((s, c) => s + c.heAssessTotal, 0);
      coTfoot.innerHTML = model.companyRows.length ? `<tr class="bg-surface-container-high font-semibold">
        <td class="py-2 px-2.5" colspan="2">Total ${model.mode === 'all' ? 'Seluruh Mitra' : 'Mitra Aktif'} (${fmtInt(model.companyRows.length)} PT)</td>
        <td class="py-2 px-2 text-right tabular-nums">${fmtInt(totCoMp)}</td>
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

    // Tabel 2A (Safety Mandatory), Tabel 2B (Induksi), Tabel 3 (HE), dan Tabel 4 (Non-HE / Realisasi)
    renderMitraTables(model);
  }

  function renderMitraTimelines(model) {
    if (!model) return;
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const setHtml = (id, v) => { const el = document.getElementById(id); if (el) el.innerHTML = v; };
    const progMeta = {
      all: { label: 'Semua Program (4 Seri)', color: '#1D3B2F' },
      safety_mandatory: { label: 'Safety Mandatory', color: CLR.done },
      induction: { label: 'Induksi', color: CLR.blue },
      he_training: { label: 'HE & KIMPER', color: CLR.gold },
      non_he: { label: 'Non-HE / Lainnya', color: CLR.slate }
    };
    const wtProg = progMeta[MITRA_STATE.weeklyProg] ? MITRA_STATE.weeklyProg : 'all';
    const dtProg = progMeta[MITRA_STATE.dailyProg] ? MITRA_STATE.dailyProg : 'all';
    document.querySelectorAll('[data-mitra-wt-prog]').forEach(btn => {
      const on = btn.getAttribute('data-mitra-wt-prog') === wtProg;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    document.querySelectorAll('[data-mitra-dt-prog]').forEach(btn => {
      const on = btn.getAttribute('data-mitra-dt-prog') === dtProg;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });

    const itemsAll = Array.isArray(model.wtItems) ? model.wtItems : [];
    const filterItemsByProg = pKey => pKey === 'all'
      ? itemsAll
      : itemsAll.filter(it => pKey === 'non_he'
        ? (it.progKey !== 'safety_mandatory' && it.progKey !== 'induction' && it.progKey !== 'he_training')
        : it.progKey === pKey);

    const trWkChart = document.getElementById('mitra-trend-weekly-chart');
    if (trWkChart && window.LndWeeklyTimeline) {
      let wtObj = model.weeklyTimeline;
      if (wtProg !== 'all') {
        const subItems = filterItemsByProg(wtProg);
        const pm = progMeta[wtProg];
        wtObj = window.LndWeeklyTimeline.buildCountTimeline({
          items: subItems,
          getDate: it => it.date,
          getValues: it => [it.done + it.undone],
          getHours: it => it.hours,
          series: [{ key: wtProg, label: pm.label, color: pm.color }],
          unitLabel: 'peserta',
          showHours: true,
          showPct: false,
          yearFilter: model.wtYearFilter || '',
          highlight: { mode: model.mode, period: model.period }
        });
      }
      trWkChart.innerHTML = window.LndWeeklyTimeline.renderSvg(wtObj, {
        ariaLabel: `Timeline Lengkap Partisipasi Mitra Per Minggu — ${progMeta[wtProg].label}`,
        emptyText: `Belum ada data ${progMeta[wtProg].label} bertanggal untuk timeline mingguan.`
      });
      const wkSubTxt = window.LndWeeklyTimeline.summaryText(wtObj, { emptyText: `Belum ada data ${progMeta[wtProg].label} bertanggal.` });
      setTxt('mitra-trend-weekly-sub', `${model.companyLabel} · ${progMeta[wtProg].label} · ${wkSubTxt}`);
      setHtml('mitra-trend-weekly-legend', wtProg === 'all'
        ? '<span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-xs inline-block bg-[#15803D]"></span>Safety</span><span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-xs inline-block bg-[#1D4ED8]"></span>Induksi</span><span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-xs inline-block bg-[#B8862D]"></span>HE</span><span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-xs inline-block bg-[#475569]"></span>Non-HE</span><span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-xs inline-block bg-[#F8ECD0] border border-[#B8862D]"></span>Periode Aktif</span>'
        : `<span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-xs inline-block" style="background:${progMeta[wtProg].color}"></span>${esc(progMeta[wtProg].label)}</span><span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-xs inline-block bg-[#F8ECD0] border border-[#B8862D]"></span>Periode Aktif</span>`);
    }

    if (window.LndDailyTimeline && document.getElementById('mitra-trend-daily-chart')) {
      let dtObj = model.dailyTimeline;
      if (dtProg !== 'all') {
        const subItems = filterItemsByProg(dtProg);
        dtObj = window.LndDailyTimeline.build({
          items: subItems,
          getDate: it => it.date,
          getCount: it => it.done + it.undone,
          getDone: it => it.done,
          getUndone: it => it.undone,
          getHours: it => it.hours,
          getTopic: it => it.topic,
          getTrainer: it => it.trainer,
          getSource: it => it.source,
          getSessionKey: it => it.sessionKey,
          yearFilter: model.wtYearFilter || '',
          focusMonth: model.dtFocusMonth || '',
          unitLabel: 'peserta',
          splitDoneUndone: true
        });
      }
      window.LndDailyTimeline.renderInto('mitra-trend-daily-chart', dtObj, {
        title: `Mitra (${model.companyLabel}) · ${progMeta[dtProg].label} — Peserta & Sesi per Hari`,
        emptyText: `Belum ada data harian ${progMeta[dtProg].label} bertanggal.`
      });
    }
  }

  function renderMitraTopCompanies(model) {
    if (!model) return;
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const setHtml = (id, v) => { const el = document.getElementById(id); if (el) el.innerHTML = v; };
    const topCoHost = document.getElementById('mitra-top-companies-chart');
    if (!topCoHost) return;
    const prog = ['all', 'safety_mandatory', 'induction', 'he_training'].includes(MITRA_STATE.topCoProg) ? MITRA_STATE.topCoProg : 'all';
    document.querySelectorAll('[data-mitra-topco-prog]').forEach(btn => {
      const on = btn.getAttribute('data-mitra-topco-prog') === prog;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });

    const getVal = c => {
      if (prog === 'safety_mandatory') return c.safetyTotal;
      if (prog === 'induction') return c.indTotal;
      if (prog === 'he_training') return c.heOpsTotal + c.heAssessTotal;
      return c.totalActivities;
    };
    const titleMap = {
      all: 'Top 12 Perusahaan Mitra (Komposisi Program)',
      safety_mandatory: 'Top 12 Perusahaan Mitra — Khusus Safety Mandatory',
      induction: 'Top 12 Perusahaan Mitra — Khusus Induksi',
      he_training: 'Top 12 Perusahaan Mitra — Khusus HE & KIMPER'
    };
    const subMap = {
      all: 'Dipisah warna: Safety Mandatory, Induksi, HE & Non-HE. Klik baris PT untuk filter.',
      safety_mandatory: 'Diurutkan khusus berdasarkan peserta 18 modul Safety Mandatory pada periode aktif.',
      induction: 'Diurutkan khusus berdasarkan peserta Induksi pada periode aktif.',
      he_training: 'Diurutkan khusus berdasarkan rekaman Refresh, Training HE & KIMPER pada periode aktif.'
    };
    setTxt('mitra-top-co-title', titleMap[prog]);
    setTxt('mitra-top-co-sub', subMap[prog]);
    setHtml('mitra-top-co-legend', prog === 'all'
      ? '<span class="inline-flex items-center gap-1"><span class="w-2.5 h-2 rounded-xs inline-block bg-[#15803D]"></span>Safety Mand.</span><span class="inline-flex items-center gap-1"><span class="w-2.5 h-2 rounded-xs inline-block bg-[#1D4ED8]"></span>Induksi</span><span class="inline-flex items-center gap-1"><span class="w-2.5 h-2 rounded-xs inline-block bg-[#B8862D]"></span>HE &amp; KIMPER</span><span class="inline-flex items-center gap-1"><span class="w-2.5 h-2 rounded-xs inline-block bg-[#64748B]"></span>Non-HE</span>'
      : `<span class="inline-flex items-center gap-1"><span class="w-2.5 h-2 rounded-xs inline-block" style="background:${prog === 'safety_mandatory' ? CLR.done : (prog === 'induction' ? CLR.blue : CLR.gold)}"></span>Done / Kompeten</span><span class="inline-flex items-center gap-1"><span class="w-2.5 h-2 rounded-xs inline-block bg-[#E5A5A5]"></span>Belum</span>`);

    const ranked = (model.companyRows || [])
      .filter(c => prog === 'all' ? (c.totalActivities > 0 || c.manpower > 0) : getVal(c) > 0)
      .slice()
      .sort((a, b) => getVal(b) - getVal(a) || b.hours - a.hours || a.name.localeCompare(b.name, 'id'))
      .slice(0, 12);

    if (!ranked.length) {
      topCoHost.innerHTML = '<p class="py-6 text-center text-xs text-[#6B7280]">Belum ada data perusahaan mitra untuk program ini pada periode terpilih.</p>';
      return;
    }

    const maxAct = Math.max(1, ...ranked.map(c => getVal(c) || c.manpower));
    topCoHost.innerHTML = ranked.map(c => {
      const val = getVal(c) || (prog === 'all' ? c.manpower : 0);
      const totalW = Math.max(4, (val / maxAct) * 100);
      const isPicked = model.company === c.key;
      let barInner = '';
      let metaHtml = '';
      if (prog === 'all') {
        const heTot = c.heOpsTotal + c.heAssessTotal;
        const denom = Math.max(1, c.safetyTotal + c.indTotal + heTot + c.nonHeTotal);
        const sW = (c.safetyTotal / denom) * 100;
        const iW = (c.indTotal / denom) * 100;
        const hW = (heTot / denom) * 100;
        const nW = Math.max(0, 100 - sW - iW - hW);
        barInner = `${sW > 0 ? `<div class="h-full bg-[#15803D]" style="width:${sW.toFixed(1)}%" title="Safety Mand: ${fmtInt(c.safetyTotal)}"></div>` : ''}${iW > 0 ? `<div class="h-full bg-[#1D4ED8]" style="width:${iW.toFixed(1)}%" title="Induksi: ${fmtInt(c.indTotal)}"></div>` : ''}${hW > 0 ? `<div class="h-full bg-[#B8862D]" style="width:${hW.toFixed(1)}%" title="HE & KIMPER: ${fmtInt(heTot)}"></div>` : ''}${nW > 0 ? `<div class="h-full bg-[#64748B]" style="width:${nW.toFixed(1)}%" title="Non-HE: ${fmtInt(c.nonHeTotal)}"></div>` : ''}`;
        metaHtml = `<span class="text-[#15803D] font-semibold">S:${fmtInt(c.safetyTotal)}</span><span class="text-[#1D4ED8] font-semibold">I:${fmtInt(c.indTotal)}</span><span class="font-bold text-[#1F2937]">${fmtInt(c.totalActivities)}</span>`;
      } else if (prog === 'safety_mandatory') {
        const dShare = c.safetyTotal > 0 ? (c.safetyDone / c.safetyTotal) * 100 : 100;
        barInner = `<div class="h-full bg-[#15803D]" style="width:${dShare.toFixed(1)}%"></div><div class="h-full bg-[#E5A5A5]" style="width:${(100 - dShare).toFixed(1)}%"></div>`;
        metaHtml = `<span class="font-bold text-[#15803D]">${fmtInt(c.safetyDone)}/${fmtInt(c.safetyTotal)}</span><span class="text-[#6B7280]">${fmtHrs(c.safetyHours)}j</span>${c.jcsTarget > 0 ? `<span class="text-[#1D3B2F] font-semibold">JCS ${c.jcsPct.toFixed(0)}%</span>` : ''}`;
      } else if (prog === 'induction') {
        const dShare = c.indTotal > 0 ? (c.indDone / c.indTotal) * 100 : 100;
        barInner = `<div class="h-full bg-[#1D4ED8]" style="width:${dShare.toFixed(1)}%"></div><div class="h-full bg-[#E5A5A5]" style="width:${(100 - dShare).toFixed(1)}%"></div>`;
        metaHtml = `<span class="font-bold text-[#1D4ED8]">${fmtInt(c.indDone)}/${fmtInt(c.indTotal)}</span><span class="text-[#6B7280]">${fmtHrs(c.indHours)}j</span><span class="text-[#4B5563]">${fmtInt(c.indPeople)} org</span>`;
      } else {
        const heTot = c.heOpsTotal + c.heAssessTotal;
        const heDn = c.heOpsDone + c.heAssessDone;
        const dShare = heTot > 0 ? (heDn / heTot) * 100 : 100;
        barInner = `<div class="h-full bg-[#B8862D]" style="width:${dShare.toFixed(1)}%"></div><div class="h-full bg-[#E5A5A5]" style="width:${(100 - dShare).toFixed(1)}%"></div>`;
        metaHtml = `<span class="font-bold text-[#8A5F0F]">${fmtInt(heDn)}/${fmtInt(heTot)}</span><span class="text-[#6B7280]">KIMPER ${fmtInt(c.heAssessDone)}/${fmtInt(c.heAssessTotal)}</span>`;
      }
      return `<div role="button" tabindex="0" onclick="setMitraCompanyFilter(${JSON.stringify(isPicked ? 'ALL' : c.key).replace(/"/g, '&quot;')})" class="ds-clickable-row rounded px-2 py-1.5 border ${isPicked ? 'border-primary bg-[#FAF6EC]' : 'border-transparent hover:bg-surface-container-low'} flex flex-col gap-1 cursor-pointer" title="Klik untuk memfilter khusus ${esc(c.name)}">
        <div class="flex items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="font-semibold text-[#1F2937] truncate">${esc(c.name)}</span>
          </div>
          <div class="flex items-center gap-2 shrink-0 text-[11px] tabular-nums">${metaHtml}</div>
        </div>
        <div class="h-2 rounded bg-surface-container overflow-hidden">
          <div class="h-full flex" style="width:${totalW.toFixed(1)}%">${barInner}</div>
        </div>
      </div>`;
    }).join('');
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
      rowXml([`Periode: ${model.periodLabel} | Perusahaan: ${model.companyLabel}`]),
      rowXml([]),
      rowXml(['Metrik', 'Nilai', 'Keterangan'], 'Head'),
      rowXml(['Perusahaan Mitra Aktif', t.companies, `${t.withRosterCount} PT dengan roster, ${Math.max(0, t.companies - t.withRosterCount)} PT non-roster`]),
      rowXml(['Manpower Mitra Aktif (Roster)', t.manpower, 'Dari roster mitra aktif']),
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

    const cos = model.companyRows || [];
    const sD = cos.reduce((a, c) => a + c.safetyDone, 0), sT = cos.reduce((a, c) => a + c.safetyTotal, 0);
    const iD = cos.reduce((a, c) => a + c.indDone, 0), iT = cos.reduce((a, c) => a + c.indTotal, 0);
    const oD = cos.reduce((a, c) => a + c.heOpsDone, 0), oT = cos.reduce((a, c) => a + c.heOpsTotal, 0);
    const aD = cos.reduce((a, c) => a + c.heAssessDone, 0), aT = cos.reduce((a, c) => a + c.heAssessTotal, 0);
    const s2 = [
      rowXml(['No', 'Perusahaan (PT)', 'Kategori', 'Manpower Aktif', 'Peserta Unik', 'Safety Done', 'Safety Total', 'Induksi Done', 'Induksi Total', 'HE Ops Done', 'HE Ops Total', 'KIMPER Kompeten', 'KIMPER Total', 'Jam Belajar', 'Kepatuhan JCS (%)', 'Avg Rating'], 'Head'),
      ...cos.map((c, i) => rowXml([
        i + 1, c.name, c.category, c.manpower, c.uniquePeople,
        c.safetyDone, c.safetyTotal, c.indDone, c.indTotal,
        c.heOpsDone, c.heOpsTotal, c.heAssessDone, c.heAssessTotal,
        Number(c.hours.toFixed(1)), c.jcsTarget > 0 ? Number(c.jcsPct.toFixed(1)) : '-',
        c.avgRating != null ? Number(c.avgRating.toFixed(2)) : '-'
      ])),
      rowXml(['', `TOTAL (${cos.length} PT)`, '', t.manpower, t.uniquePeople, sD, sT, iD, iT, oD, oT, aD, aT, Number(t.hours.toFixed(1)), t.jcsTarget > 0 ? Number(t.jcsPct.toFixed(1)) : '-', t.avgRating != null ? Number(t.avgRating.toFixed(2)) : '-'], 'Head')
    ];

    const smProg = model.programSummary.find(p => p.key === 'safety_mandatory') || { topics: [] };
    const indProg = model.programSummary.find(p => p.key === 'induction') || { topics: [] };
    const heProg = model.programSummary.find(p => p.key === 'he_training') || { topics: [] };
    const nonHeProg = model.programSummary.find(p => p.key === 'non_he') || { topics: [] };
    const smCos = model.safetyCompanyRows || [];
    const indCos = model.indCompanyRows || [];

    const sSafety = [
      rowXml([`SAFETY MANDATORY (18 MODUL) MITRA & KONTRAKTOR — ${model.modeLabel}: ${model.periodLabel}`], 'Title'),
      rowXml(['SCORECARD SAFETY MANDATORY'], 'Head'),
      rowXml(['Total Peserta', smProg.total, 'Orang Unik', smProg.uniquePeople, 'Sesi', smProg.sessions, 'Done', smProg.done, 'Undone', smProg.undone, '% Done', Number(smProg.pct.toFixed(1)), 'Jam', Number(smProg.hours.toFixed(1)), `JCS (${t.asOfLabel})`, t.jcsTarget > 0 ? Number(t.jcsPct.toFixed(1)) : '-']),
      rowXml([]),
      rowXml(['PER PERUSAHAAN — SAFETY MANDATORY'], 'Title'),
      rowXml(['No', 'Perusahaan (PT)', 'Orang Unik', 'Sesi', 'Total Peserta', 'Done', 'Undone', '% Done', 'Jam', 'JCS Done', 'JCS Target', 'JCS %', 'Modul Diikuti'], 'Head'),
      ...smCos.map((c, i) => rowXml([i + 1, c.name, c.safetyPeople, c.safetySessions, c.safetyTotal, c.safetyDone, c.safetyUndone, Number(c.safetyPct.toFixed(1)), Number(c.safetyHours.toFixed(1)), c.jcsDone, c.jcsTarget, c.jcsTarget > 0 ? Number(c.jcsPct.toFixed(1)) : '-', (c.safetyTopics || []).join(', ')])),
      rowXml([]),
      rowXml(['PER MODUL — SAFETY MANDATORY (18 MODUL)'], 'Title'),
      rowXml(['No', 'Modul Safety Mandatory', 'Sesi', 'Orang Unik', 'Total Peserta', 'Done', 'Undone', '% Done', 'Jam', 'Perusahaan Terlibat'], 'Head'),
      ...(smProg.topics || []).map((tp, i) => rowXml([i + 1, tp.label, tp.sessions, tp.people, tp.total, tp.done, tp.undone, Number(tp.pct.toFixed(1)), Number(tp.hours.toFixed(1)), (tp.companies || []).join(', ')]))
    ];

    const sInd = [
      rowXml([`INDUKSI (INDUCTION) MITRA & KONTRAKTOR — ${model.modeLabel}: ${model.periodLabel}`], 'Title'),
      rowXml(['SCORECARD INDUKSI'], 'Head'),
      rowXml(['Total Peserta', indProg.total, 'Orang Unik', indProg.uniquePeople, 'Sesi', indProg.sessions, 'Done', indProg.done, 'Undone', indProg.undone, '% Done', Number(indProg.pct.toFixed(1)), 'Jam', Number(indProg.hours.toFixed(1)), 'PT Terlibat', indProg.companyCount || 0]),
      rowXml([]),
      rowXml(['PER PERUSAHAAN — INDUKSI'], 'Title'),
      rowXml(['No', 'Perusahaan (PT)', 'Orang Unik', 'Sesi', 'Total Peserta', 'Done', 'Undone', '% Done', 'Jam', 'Jenis Induksi', 'Terakhir'], 'Head'),
      ...indCos.map((c, i) => rowXml([i + 1, c.name, c.indPeople, c.indSessions, c.indTotal, c.indDone, c.indUndone, Number(c.indPct.toFixed(1)), Number(c.indHours.toFixed(1)), (c.indTopics || []).join(', '), c.indLastIso || '-'])),
      rowXml([]),
      rowXml(['PER TOPIK — INDUKSI'], 'Title'),
      rowXml(['No', 'Topik Induksi', 'Sesi', 'Orang Unik', 'Total Peserta', 'Done', 'Undone', '% Done', 'Jam', 'Perusahaan Terlibat'], 'Head'),
      ...(indProg.topics || []).map((tp, i) => rowXml([i + 1, tp.label, tp.sessions, tp.people, tp.total, tp.done, tp.undone, Number(tp.pct.toFixed(1)), Number(tp.hours.toFixed(1)), (tp.companies || []).join(', ')]))
    ];

    const s3 = [
      rowXml(['Kelompok', 'Topik / Modul', 'Sesi', 'Orang Unik', 'Total Peserta', 'Done', 'Undone', '% Done', 'Jam', 'Perusahaan Terlibat'], 'Head'),
      ...(heProg.topics || []).map(tp => rowXml(['Training HE', tp.label, tp.sessions, tp.people, tp.total, tp.done, tp.undone, Number(tp.pct.toFixed(1)), Number(tp.hours.toFixed(1)), (tp.companies || []).join(', ')])),
      ...(nonHeProg.topics || []).map(tp => rowXml(['Umum / Non-HE', tp.label, tp.sessions, tp.people, tp.total, tp.done, tp.undone, Number(tp.pct.toFixed(1)), Number(tp.hours.toFixed(1)), (tp.companies || []).join(', ')]))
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

    let s6Xml = '';
    if (model.weeklyTimeline && model.weeklyTimeline.weeks && model.weeklyTimeline.weeks.length && window.LndWeeklyTimeline) {
      const wtData = window.LndWeeklyTimeline.toExcelData(model.weeklyTimeline, { hoursLabel: 'Jam Belajar' });
      const s6 = [
        rowXml([`TIMELINE LENGKAP PER MINGGU MITRA & KONTRAKTOR (${model.weeklyTimeline.rangeLabel})`], 'Title'),
        rowXml([`${model.companyLabel} · ${window.LndWeeklyTimeline.summaryText(model.weeklyTimeline)}`]),
        rowXml([]),
        rowXml(wtData.headers, 'Head'),
        ...wtData.rows.map(r => rowXml(r)),
        rowXml(wtData.totalRow, 'Head'),
        rowXml([]),
        rowXml(['REKAP MATRIKS MINGGUAN (W1–W5) PER BULAN & TAHUN'], 'Title'),
        rowXml(wtData.monthHeaders, 'Head'),
        ...wtData.monthRows.map(r => rowXml(r))
      ];
      s6Xml = sheetXml('Timeline Mingguan', s6);
    }

    let s7Xml = '';
    if (model.dailyTimeline && window.LndDailyTimeline && typeof window.LndDailyTimeline.toExcelRows === 'function') {
      const dtRows = window.LndDailyTimeline.toExcelRows(model.dailyTimeline);
      if (dtRows.length > 1) {
        s7Xml = sheetXml('Timeline Harian', [
          rowXml(['TIMELINE HARIAN MITRA & KONTRAKTOR — JUMLAH PESERTA & SESI PER HARI'], 'Title'),
          rowXml([`Periode: ${model.periodLabel} | Perusahaan: ${model.companyLabel}`]),
          rowXml([]),
          rowXml(dtRows[0], 'Head'),
          ...dtRows.slice(1).map(r => rowXml(r))
        ]);
      }
    }

    return `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Title"><Font ss:Bold="1" ss:Size="13" ss:Color="#1D3B2F"/></Style>
    <Style ss:ID="Head"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#1D3B2F" ss:Pattern="Solid"/></Style>
  </Styles>
  ${sheetXml('Ringkasan Mitra', s1)}
  ${sheetXml('Safety Mandatory Mitra', sSafety)}
  ${sheetXml('Induksi Mitra', sInd)}
  ${s6Xml}
  ${s7Xml}
  ${sheetXml('Rekap Perusahaan', s2)}
  ${sheetXml('HE & Non-HE Topik', s3)}
  ${sheetXml('Operator HE Mitra', s4)}
  ${sheetXml('Realisasi Mitra', s5)}
</Workbook>`;
  }

  window.exportMitraExcel = function () {
    const model = lastMitraModel || buildMitraModel(window.EXCEL_DATA || {});
    const xml = buildMitraExcelXml(model);
    const slug = model.company === 'ALL' ? 'Semua_PT' : model.companyLabel.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 28);
    saveBlob(new Blob(['\uFEFF' + xml], { type: 'application/vnd.ms-excel;charset=utf-8;' }), `Laporan_Mitra_${slug}_${isoDate(new Date())}.xls`);
    const sheetCount = 7
      + ((model.weeklyTimeline && model.weeklyTimeline.weeks && model.weeklyTimeline.weeks.length && window.LndWeeklyTimeline) ? 1 : 0)
      + ((model.dailyTimeline && window.LndDailyTimeline && typeof window.LndDailyTimeline.toExcelRows === 'function' && window.LndDailyTimeline.toExcelRows(model.dailyTimeline).length > 1) ? 1 : 0);
    notify(`Excel Laporan Mitra (${fmtInt(model.companyRows.length)} PT, ${sheetCount} sheet) berhasil diunduh.`);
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

  function getMitraLogoSrc() {
    try {
      const img = document.querySelector('img[data-gas-asset="logo"], img[src*="Logo-MGR"], header img');
      if (img && img.src) return img.src;
    } catch (e) {}
    return '';
  }

  function svgMitraDonutPdf(item) {
    const r = 36, cx = 48, cy = 48, circ = 2 * Math.PI * r;
    const total = Number(item.total || 0), done = Number(item.done || 0), undone = Number(item.undone || 0);
    const isCount = Boolean(item.countMode);
    const pct = calcPct(done, total);
    const doneLen = total > 0 ? (isCount ? circ : (done / total) * circ) : 0;
    const undoneLen = total > 0 ? (isCount ? 0 : Math.max(0, circ - doneLen)) : 0;
    const centerVal = isCount ? fmtInt(total) : (total > 0 ? pct.toFixed(1) + '%' : '—');
    const centerLbl = item.centerLabel || (isCount ? 'Terlaksana' : (item.doneLabel || 'Selesai'));
    const leftHtml = isCount
      ? `<span style="color:#1F2937;font-weight:700">${esc(item.leftText || '')}</span>`
      : `<span style="color:#15803D;font-weight:700">${esc(item.doneLabel || 'Selesai')} ${fmtInt(done)}</span>`;
    const rightHtml = isCount
      ? (undone > 0
        ? `<span style="color:#C83232;font-weight:700">${esc(item.undoneLabel || 'Proses')} ${fmtInt(undone)}</span>`
        : `<span style="color:#8A5F0F;font-weight:700">${esc(item.rightText || '—')}</span>`)
      : `<span style="color:${undone > 0 ? '#C83232' : '#9CA3AF'};font-weight:700">${esc(item.undoneLabel || 'Belum')} ${fmtInt(undone)}</span>`;
    return `<div class="donut-card">
      <div class="donut-title">${esc(item.title)}</div>
      <div class="donut-sub">${esc(item.sub || '')}</div>
      <svg viewBox="0 0 96 96" width="84" height="84" xmlns="http://www.w3.org/2000/svg">
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${CLR.track}" stroke-width="9"/>
        ${total > 0 && undoneLen > 0 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#E5A5A5" stroke-width="9" stroke-dasharray="${undoneLen.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-doneLen).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>` : ''}
        ${total > 0 && doneLen > 0 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${item.color || CLR.done}" stroke-width="9"${doneLen > 0 && undoneLen > 0 ? ' stroke-linecap="round"' : ''} stroke-dasharray="${doneLen.toFixed(2)} ${circ.toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>` : ''}
        <text x="${cx}" y="${cy - 3}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="${isCount ? '17' : '15'}" font-weight="700" fill="${CLR.ink}">${esc(centerVal)}</text>
        <text x="${cx}" y="${cy + 12}" text-anchor="middle" font-family="${FONT_FAM}" font-size="8.5" font-weight="500" fill="${CLR.mute}">${esc(centerLbl)}</text>
      </svg>
      <div class="donut-split">${leftHtml}${rightHtml}</div>
      <div class="donut-foot">${esc(item.footText || `Total ${fmtInt(total)} rekaman`)}</div>
    </div>`;
  }

  function buildMitraPdfPages(model, opts) {
    const o = opts || {};
    const pfx = o.prefix ? `${o.prefix}` : '';
    const pTag = suf => pfx ? `${pfx}${suf}` : suf;
    const t = model.totals, h = model.heSummary;
    const smProg = model.programSummary.find(p => p.key === 'safety_mandatory') || { label: 'Safety Mandatory', total: 0, done: 0, undone: 0, hours: 0, uniquePeople: 0, pct: 0, topics: [] };
    const indProg = model.programSummary.find(p => p.key === 'induction') || { label: 'Induksi (Induction)', total: 0, done: 0, undone: 0, hours: 0, uniquePeople: 0, pct: 0, topics: [] };
    const nonHeProg = model.programSummary.find(p => p.key === 'non_he') || { label: 'Non-HE / Lainnya', total: 0, done: 0, undone: 0, hours: 0, uniquePeople: 0, pct: 0, topics: [] };

    const pdfPill = (pct, hasT) => {
      if (!hasT) return '<span class="mute">—</span>';
      const cls = pct >= 85 ? 'pdf-pill-ok' : (pct >= 65 ? 'pdf-pill-warn' : 'pdf-pill-bad');
      return `<span class="pdf-pill ${cls}">${pct.toFixed(1)}%</span>`;
    };
    const stripCell = (lbl, val, sub, clr) => `<div class="pdf-strip-cell">
      <div class="pdf-strip-lbl">${esc(lbl)}</div>
      <div class="pdf-strip-val"${clr ? ` style="color:${clr}"` : ''}>${val}</div>
      ${sub ? `<div class="pdf-strip-sub">${esc(sub)}</div>` : ''}
    </div>`;

    const heTotalRecs = h.refresh.total + h.training.total + h.assessment.total;
    const heUniqueOps = new Set(), heUniqueCos = new Set(), heTrnOps = new Set(), heTrnCos = new Set();
    let heTrnHours = 0, heTimedDoneRecs = 0;
    const heUnitMap = new Map();
    const heKindMap = new Map();
    model.filteredHe.forEach(r => {
      if (r.personKey) heUniqueOps.add(r.personKey);
      if (r.companyKey) heUniqueCos.add(r.companyKey);
      if (r.isDone && Number(r.hours || 0) > 0) heTimedDoneRecs++;
      if (r.kind === 'training') {
        if (r.personKey) heTrnOps.add(r.personKey);
        if (r.companyKey) heTrnCos.add(r.companyKey);
        heTrnHours += Number(r.hours || 0);
      }
      const uName = cleanText(r.unit) || 'Unit Lainnya';
      let u = heUnitMap.get(uName);
      if (!u) { u = { name: uName, total: 0, done: 0, undone: 0, trn: 0, assess: 0, refresh: 0, companies: new Set() }; heUnitMap.set(uName, u); }
      u.total++;
      if (r.kind === 'training') u.trn++; else if (r.kind === 'assessment') u.assess++; else u.refresh++;
      if (r.isDone) u.done++; else u.undone++;
      if (r.companyKey) u.companies.add(r.companyKey);

      const kLabel = r.kind === 'refresh' ? 'Refresh Operator'
        : r.kind === 'assessment' ? 'Assessment KIMPER'
        : (cleanText(r.trainingType) && !/^training\s*he$/i.test(cleanText(r.trainingType)) ? cleanText(r.trainingType) : 'Training HE');
      const kk = r.kind + '|' + normKey(kLabel);
      let kg = heKindMap.get(kk);
      if (!kg) { kg = { label: kLabel, kind: r.kind, kindLabel: r.kindLabel, people: new Set(), companies: new Set(), total: 0, done: 0, undone: 0, hours: 0 }; heKindMap.set(kk, kg); }
      kg.total++; if (r.isDone) { kg.done++; kg.hours += Number(r.hours || 0); } else kg.undone++;
      if (r.personKey) kg.people.add(r.personKey);
      if (r.companyRaw) kg.companies.add(r.companyRaw);
    });

    const pages = [];

    // A. Ringkasan Eksekutif, 6 KPI, Tren Terpisah Safety Mandatory vs Induksi & Sebaran Program
    const safetyTrendSvg = svgMitraTrend(model.safetyTrendBuckets, { doneColor: CLR.done, width: 520, height: 175, ariaLabel: 'PDF Tren Safety Mandatory Mitra' });
    const indTrendSvg = svgMitraTrend(model.indTrendBuckets, { doneColor: CLR.blue, width: 520, height: 175, ariaLabel: 'PDF Tren Induksi Mitra' });
    const maxProg = Math.max(1, ...model.programSummary.map(p => p.total));
    const progColors = { safety_mandatory: CLR.done, induction: CLR.blue, he_training: CLR.gold, non_he: CLR.slate };
    const progBarsHtml = model.programSummary.map(p => {
      const pctW = p.total > 0 ? Math.max(3, (p.total / maxProg) * 100) : 0;
      const col = progColors[p.key] || CLR.slate;
      return `<div style="display:flex;flex-direction:column;gap:2.5px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:9.8px">
          <span><span style="display:inline-block;width:7px;height:7px;border-radius:1.5px;background:${col};margin-right:4px"></span><b>${esc(p.label)}</b> <span style="color:#6B7280">(${fmtInt(p.uniquePeople)} org · ${fmtInt(p.sessions)} sesi)</span></span>
          <span style="font-variant-numeric:tabular-nums;white-space:nowrap"><b>${fmtInt(p.total)}</b> · <span style="color:#15803D;font-weight:700">D:${fmtInt(p.done)}</span> · <span style="color:#6B7280">${fmtHrs(p.hours)}j</span></span>
        </div>
        <div style="height:7px;background:#EFECE6;border-radius:4px;overflow:hidden"><div style="height:100%;width:${pctW.toFixed(1)}%;background:${col};border-radius:4px"></div></div>
      </div>`;
    }).join('');

    const pdfNonSafMap = new Map();
    (model.filteredNonHeReal || []).forEach(r => {
      const lbl = cleanText(r.topicLabel) || 'Pelatihan Lainnya';
      pdfNonSafMap.set(lbl, (pdfNonSafMap.get(lbl) || 0) + 1);
    });
    const pdfNonSafArr = Array.from(pdfNonSafMap.entries()).sort((a, b) => b[1] - a[1]);
    const pdfNonSafTxt = pdfNonSafArr.length
      ? `Safety ${fmtInt(smProg.total)} · ${pdfNonSafArr[0][0].slice(0, 22)} (${fmtInt(pdfNonSafArr[0][1])})${pdfNonSafArr.length > 1 ? ` +${pdfNonSafArr.length - 1}` : ''}`
      : `Safety ${fmtInt(smProg.total)} · ${fmtHrs(t.nonIndHours)}j`;

    pages.push({
      tag: `${pTag('A')} · Mitra & Kontraktor — Ringkasan & Tren`,
      widths: [780, 860, 960],
      bodyHtml: `
        <div class="pdf-sec-banner">
          <div>
            <div class="pdf-sec-banner-title">${esc(pTag('A'))} · Ringkasan Eksekutif Mitra &amp; Kontraktor</div>
            <div class="pdf-sec-banner-sub">Periode ${esc(model.periodLabel)} · ${esc(model.companyLabel)} · Labour Supply (${fmtInt(t.lsCompanyCount)} PT) + Kontraktor Eksternal (${fmtInt(t.extCompanyCount)} PT)</div>
          </div>
          <span class="pdf-sec-banner-badge">${fmtInt(t.companies)} PT · ${fmtInt(t.uniquePeople)} Org Unik</span>
        </div>
        <div class="pdf-strip pdf-strip-6">
          ${stripCell('Perusahaan Mitra', `${fmtInt(t.companies)} PT`, `${model.modeLabel} · ${fmtInt(t.withRosterCount)} roster`, '#2B190B')}
          ${stripCell('Peserta Unik', `${fmtInt(t.uniquePeople)} org`, `Pelatihan ${fmtInt(t.nonIndUniquePeople)} · Induksi ${fmtInt(indProg.uniquePeople)}`, '#1D3B2F')}
          ${stripCell('Pelatihan (Tanpa Induksi)', `${fmtInt(t.nonIndRealTotal)} pes`, pdfNonSafTxt, '#1D3B2F')}
          ${stripCell('Safety Mandatory', `${fmtInt(smProg.total)} pes`, t.jcsTarget > 0 ? `Selesai ${fmtInt(smProg.done)} · JCS ${t.jcsPct.toFixed(1)}% (${t.asOfLabel})` : `Selesai ${fmtInt(smProg.done)} · ${fmtHrs(smProg.hours)}j`, '#15803D')}
          ${stripCell('Induksi (Terpisah)', `${fmtInt(indProg.total)} pes`, `Selesai ${fmtInt(indProg.done)} (${fmtPct(indProg.pct, indProg.total > 0)}) · ${fmtHrs(indProg.hours)}j`, '#1D4ED8')}
          ${stripCell('Operator HE & KIMPER', `${fmtInt(heTotalRecs)} rek`, `Refresh ${fmtInt(h.refresh.done)}/${fmtInt(h.refresh.total)} · KIMPER ${fmtInt(h.assessment.done)}/${fmtInt(h.assessment.total)}`, '#8A5F0F')}
        </div>
        <div class="pdf-grid-2-eq">
          <div class="pdf-card" style="border-top:2.5px solid #15803D">
            <div class="pdf-card-head">
              <div><div class="pdf-card-title">Tren Safety Mandatory — Mitra (18 Modul)</div><div class="pdf-card-sub">${fmtInt(smProg.total)} peserta · Done ${fmtInt(smProg.done)} (${fmtPct(smProg.pct, smProg.total > 0)}) · ${fmtHrs(smProg.hours)} jam</div></div>
              <div class="pdf-legend"><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#15803D"></span>Done</span><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#C83232"></span>Undone</span></div>
            </div>
            <div class="pdf-svg-wrap">${safetyTrendSvg}</div>
          </div>
          <div class="pdf-card" style="border-top:2.5px solid #1D4ED8">
            <div class="pdf-card-head">
              <div><div class="pdf-card-title">Tren Induksi (Induction) — Mitra</div><div class="pdf-card-sub">${fmtInt(indProg.total)} peserta · Done ${fmtInt(indProg.done)} (${fmtPct(indProg.pct, indProg.total > 0)}) · ${fmtHrs(indProg.hours)} jam</div></div>
              <div class="pdf-legend"><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#1D4ED8"></span>Done</span><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#C83232"></span>Undone</span></div>
            </div>
            <div class="pdf-svg-wrap">${indTrendSvg}</div>
          </div>
        </div>
        <div class="pdf-card">
          <div class="pdf-card-head">
            <div><div class="pdf-card-title">Sebaran 4 Program Pelatihan Mitra (Safety Mandatory · Induksi · HE · Non-HE)</div><div class="pdf-card-sub">Dipisah tegas per kategori program pada periode ${esc(model.periodLabel)}</div></div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 14px;margin-top:3px">${progBarsHtml}</div>
        </div>
        ${(() => {
          const ms = model.safetyCumTrend;
          if (!ms || !ms.target || !ms.events || !ms.events.length || typeof window.renderLndCumulativeTrendSvg !== 'function') return '';
          const md = typeof window.buildLndCumulativeTrendData === 'function' ? window.buildLndCumulativeTrendData(ms, { maxPoints: 24 }) : null;
          const mSvg = window.renderLndCumulativeTrendSvg(ms, { idPrefix: 'pdfMitraCum', width: 920, height: 180, decimals: 2, color: '#15803D', ariaLabel: 'PDF Tren Kumulatif Safety Mandatory Mitra' });
          return mSvg ? `<div class="pdf-card">
            <div class="pdf-card-head">
              <div><div class="pdf-card-title">Safety Mandatory Completion Trend — Mitra &amp; Kontraktor (Cumulative %)</div><div class="pdf-card-sub">${md ? `${fmtInt(md.last.count)} dari ${fmtInt(md.target)} target JCS Safety Mandatory • ${md.last.pct.toFixed(2)}% per ${md.last.date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}` : ''}</div></div>
              <div class="pdf-legend"><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#15803D"></span>Completion % (2 desimal)</span></div>
            </div>
            <div class="pdf-svg-wrap">${mSvg}</div>
          </div>` : '';
        })()}`
    });

    // B1. Grafik & Data Harian Mitra (Bulan Berjalan / Terpilih — Jumlah Peserta & Sesi per Hari)
    if (model.dailyTimeline && window.LndDailyTimeline && typeof window.LndDailyTimeline.renderDailyRecapTableHtml === 'function') {
      const dt = model.dailyTimeline;
      const focusMonth = dt.months.find(x => x.monthKey === dt.defaultMonthKey) || dt.months[dt.months.length - 1];
      if (focusMonth && focusMonth.activeDayCount > 0) {
        const dailySvg = typeof window.LndDailyTimeline.renderStaticSvg === 'function'
          ? window.LndDailyTimeline.renderStaticSvg(dt, focusMonth.monthKey, {
              width: 920,
              plotHeight: 146,
              ariaLabel: `PDF Grafik Timeline Harian Mitra ${focusMonth.fullLabel}`
            })
          : '';
        const dailyTbl = window.LndDailyTimeline.renderDailyRecapTableHtml(dt, focusMonth.monthKey, { tableClass: 'pdf-tbl' });
        pages.push({
          tag: `${pTag('B1')} · Mitra — Timeline Harian (${focusMonth.shortLabel})`,
          widths: [780, 860, 960, 1060],
          bodyHtml: `
            <div class="pdf-sec-banner">
              <div>
                <div class="pdf-sec-banner-title">${esc(pTag('B1'))} · Timeline Harian Mitra — Jumlah Peserta &amp; Sesi per Hari (${esc(focusMonth.fullLabel)})</div>
                <div class="pdf-sec-banner-sub">${fmtInt(focusMonth.activeDayCount)} hari aktif · ${fmtInt(focusMonth.sessions)} sesi · ${fmtInt(focusMonth.total)} peserta · ${fmtHrs(focusMonth.hours)} jam belajar</div>
              </div>
              <span class="pdf-sec-banner-badge">${esc(focusMonth.fullLabel)}${focusMonth.isCurrentMonth ? ' · Berjalan' : ''}</span>
            </div>
            ${dailySvg ? `<div class="pdf-card">
              <div class="pdf-card-head">
                <div>
                  <div class="pdf-card-title">Grafik Timeline Harian Mitra (${esc(focusMonth.fullLabel)})</div>
                  <div class="pdf-card-sub">Jumlah peserta &amp; jumlah sesi per hari (tanpa Done/Undone)</div>
                </div>
                <div class="pdf-legend">
                  <span class="pdf-lg"><span class="pdf-lg-dot" style="background:#1D3B2F"></span>Jumlah Peserta</span>
                  <span class="pdf-lg"><span class="pdf-lg-dot" style="background:#F8ECD0;border:1px solid #B8862D"></span>Jumlah Sesi/Hari (Ns)</span>
                </div>
              </div>
              <div class="pdf-svg-wrap">${dailySvg}</div>
            </div>` : ''}
            <div class="pdf-card">
              <div class="pdf-card-head"><div><div class="pdf-card-title">Rekap Data Harian Mitra &amp; Kontraktor (${esc(focusMonth.fullLabel)})</div><div class="pdf-card-sub">Seluruh data harian lintas bulan tersedia pada sheet "Timeline Harian" di ekspor Excel</div></div></div>
              <div class="pdf-tbl-wrap">${dailyTbl}</div>
            </div>`
        });
      }
    }

    // B2+. Timeline Mingguan Lengkap Mitra (terpaginasi 24 / 36 bulan per halaman)
    if (model.weeklyTimeline && model.weeklyTimeline.weeks && model.weeklyTimeline.weeks.length && window.LndWeeklyTimeline) {
      const wt = model.weeklyTimeline;
      const wkSvg = window.LndWeeklyTimeline.renderSvg(wt, {
        pdf: true,
        width: wt.weeks.length <= 65 ? 920 : 1240,
        plotHeight: 148,
        ariaLabel: 'PDF Timeline Lengkap Mitra Per Minggu'
      });
      const wkSub = window.LndWeeklyTimeline.summaryText(wt);
      const allM = Array.isArray(wt.months) ? wt.months : [];
      const mChunks = allM.length <= 24
        ? [allM]
        : [allM.slice(0, 24), ...Array.from({ length: Math.ceil((allM.length - 24) / 36) }, (_, k) => allM.slice(24 + k * 36, 24 + (k + 1) * 36))];
      mChunks.forEach((chunk, ci) => {
        const isFirst = ci === 0, isLast = ci === mChunks.length - 1;
        const partLbl = mChunks.length > 1 ? ` (Bag. ${ci + 1}/${mChunks.length})` : '';
        const wkMatrix = window.LndWeeklyTimeline.renderRecapMatrixHtml(wt, { tableClass: 'pdf-tbl', months: chunk, showFooter: isLast });
        pages.push({
          tag: `${pTag('B2')} · Mitra — Timeline Mingguan${partLbl}`,
          widths: [760, 840, 920, 1000],
          bodyHtml: `
            <div class="pdf-sec-banner">
              <div>
                <div class="pdf-sec-banner-title">${esc(pTag('B2'))} · ${isFirst ? 'Timeline Lengkap Mitra Per Minggu (Minggu · Bulan · Tahun)' : 'Lanjutan Rekap Matriks Mingguan Mitra'}${esc(partLbl)}</div>
                <div class="pdf-sec-banner-sub">${esc(model.companyLabel)} · ${esc(wkSub)}</div>
              </div>
              <span class="pdf-sec-banner-badge">${esc(wt.rangeLabel)}</span>
            </div>
            ${isFirst ? `<div class="pdf-card">
              <div class="pdf-card-head">
                <div><div class="pdf-card-title">Grafik Timeline Mingguan Mitra</div><div class="pdf-card-sub">Sorotan emas menandai periode laporan aktif (${esc(model.periodLabel)})</div></div>
                <div class="pdf-legend"><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#15803D"></span>Safety</span><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#1D4ED8"></span>Induksi</span><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#B8862D"></span>HE</span><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#475569"></span>Non-HE</span><span class="pdf-lg"><span class="pdf-lg-dot" style="background:#F8ECD0;border:1px solid #B8862D"></span>Periode Aktif</span></div>
              </div>
              <div class="pdf-svg-wrap">${wkSvg}</div>
            </div>` : ''}
            <div class="pdf-card">
              <div class="pdf-card-head"><div><div class="pdf-card-title">Rekap Matriks Mingguan Mitra (W1–W5)${esc(partLbl)}</div><div class="pdf-card-sub">W1: Tgl 1–7 · W2: Tgl 8–14 · W3: Tgl 15–21 · W4: Tgl 22–28 · W5: Tgl 29–Akhir Bulan</div></div></div>
              <div class="pdf-tbl-wrap">${wkMatrix}</div>
            </div>`
        });
      });
    }

    // C. Top 12 Perusahaan (Komposisi 4 Program) & Status Operator HE / KIMPER Mitra
    const top12 = model.companyRows.slice(0, 12);
    const maxAct = Math.max(1, ...top12.map(c => c.totalActivities || c.manpower));
    const top12Html = top12.length ? top12.map((c, idx) => {
      const val = c.totalActivities || c.manpower;
      const wPct = Math.max(4, (val / maxAct) * 100);
      const heTot = c.heOpsTotal + c.heAssessTotal;
      const denom = Math.max(1, c.safetyTotal + c.indTotal + heTot + c.nonHeTotal);
      const sW = (c.safetyTotal / denom) * 100;
      const iW = (c.indTotal / denom) * 100;
      const hW = (heTot / denom) * 100;
      const nW = Math.max(0, 100 - sW - iW - hW);
      return `<div style="display:flex;flex-direction:column;gap:2px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:9.3px">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><span style="color:#6B7280;font-family:monospace">${idx + 1}.</span> <b>${esc(c.name)}</b></span>
          <span style="white-space:nowrap;font-variant-numeric:tabular-nums"><span style="color:#15803D;font-weight:700">S:${fmtInt(c.safetyTotal)}</span> · <span style="color:#1D4ED8;font-weight:700">I:${fmtInt(c.indTotal)}</span> · <b>${fmtInt(c.totalActivities)}</b></span>
        </div>
        <div style="height:6px;background:#EFECE6;border-radius:3px;overflow:hidden"><div style="height:100%;display:flex;width:${wPct.toFixed(1)}%">${sW > 0 ? `<div style="width:${sW.toFixed(1)}%;background:#15803D"></div>` : ''}${iW > 0 ? `<div style="width:${iW.toFixed(1)}%;background:#1D4ED8"></div>` : ''}${hW > 0 ? `<div style="width:${hW.toFixed(1)}%;background:#B8862D"></div>` : ''}${nW > 0 ? `<div style="width:${nW.toFixed(1)}%;background:#64748B"></div>` : ''}</div></div>
      </div>`;
    }).join('') : '<div class="mute" style="text-align:center;padding:12px">Belum ada data perusahaan mitra.</div>';

    const miniDonutPdf = (item) => {
      const r = 34, cx = 44, cy = 44, circ = 2 * Math.PI * r;
      const tot = Number(item.total || 0), dn = Number(item.done || 0), ud = Number(item.undone || 0);
      const isCnt = Boolean(item.countMode);
      const pct = calcPct(dn, tot);
      const dLen = tot > 0 ? (isCnt ? circ : (dn / tot) * circ) : 0;
      const uLen = tot > 0 ? (isCnt ? 0 : Math.max(0, circ - dLen)) : 0;
      return `<div class="pdf-donut-tile">
        <div style="font-size:9.5px;font-weight:700;color:#2B190B">${esc(item.title)}</div>
        <div style="font-size:8.2px;color:#6B7280">${esc(item.sub || '')}</div>
        <svg viewBox="0 0 88 88" style="width:76px;height:76px" xmlns="http://www.w3.org/2000/svg">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${CLR.track}" stroke-width="9"/>
          ${tot > 0 && uLen > 0 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#E5A5A5" stroke-width="9" stroke-dasharray="${uLen.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-dLen).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>` : ''}
          ${tot > 0 && dLen > 0 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${item.color || CLR.done}" stroke-width="9" stroke-dasharray="${dLen.toFixed(2)} ${circ.toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>` : ''}
          <text x="${cx}" y="${cy - 3}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAM}" font-size="${isCnt ? '16' : '14.5'}" font-weight="700" fill="${CLR.ink}">${isCnt ? fmtInt(tot) : (tot > 0 ? pct.toFixed(1) + '%' : '—')}</text>
          <text x="${cx}" y="${cy + 12}" text-anchor="middle" font-family="${FONT_FAM}" font-size="8" font-weight="500" fill="${CLR.mute}">${esc(item.centerLabel || 'Selesai')}</text>
        </svg>
        <div style="width:100%;display:flex;justify-content:space-between;font-size:8.5px;padding-top:3px;border-top:1px solid #EFECE6;font-variant-numeric:tabular-nums">
          <span style="color:#15803D;font-weight:700">${isCnt ? esc(item.leftText || '') : `D: ${fmtInt(dn)}`}</span>
          <span style="color:${ud > 0 ? '#C83232' : '#8A5F0F'};font-weight:700">${isCnt ? esc(item.rightText || '—') : `U: ${fmtInt(ud)}`}</span>
        </div>
      </div>`;
    };
    const scoreDelta = (h.avgPre != null && h.avgPost != null) ? (h.avgPost - h.avgPre) : null;
    const avgHeHrs = heTimedDoneRecs > 0 ? (h.hours / heTimedDoneRecs) : 0;
    const topUnits = Array.from(heUnitMap.values()).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'id')).slice(0, 8);
    const maxUnit = Math.max(1, ...topUnits.map(u => u.total));
    const topUnitsHtml = topUnits.length ? topUnits.map(u => {
      const wPct = Math.max(4, (u.total / maxUnit) * 100);
      const dPct = u.total > 0 ? (u.done / u.total) * 100 : 100;
      return `<div style="display:flex;flex-direction:column;gap:1.5px">
        <div style="display:flex;justify-content:space-between;gap:6px;font-size:9px">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b>${esc(u.name)}</b> <span style="color:#6B7280">(${fmtInt(u.companies.size)} PT)</span></span>
          <span style="white-space:nowrap;font-variant-numeric:tabular-nums"><b>${fmtInt(u.total)} rek</b> · <span style="color:#15803D">D:${fmtInt(u.done)}</span>${u.undone > 0 ? ` · <span style="color:#C83232">U:${fmtInt(u.undone)}</span>` : ''}</span>
        </div>
        <div style="height:5px;background:#EFECE6;border-radius:3px;overflow:hidden"><div style="height:100%;display:flex;width:${wPct.toFixed(1)}%"><div style="width:${dPct.toFixed(1)}%;background:#1D3B2F"></div><div style="width:${(100 - dPct).toFixed(1)}%;background:#E5A5A5"></div></div></div>
      </div>`;
    }).join('') : '<div class="mute" style="text-align:center;padding:8px">Belum ada data unit HE Mitra.</div>';

    pages.push({
      tag: `${pTag('C')} · Mitra — Top Perusahaan & Operator HE`,
      widths: [780, 860, 960],
      bodyHtml: `
        <div class="pdf-sec-banner">
          <div>
            <div class="pdf-sec-banner-title">${esc(pTag('C'))} · Top 12 Perusahaan Mitra &amp; Status Operator HE / KIMPER</div>
            <div class="pdf-sec-banner-sub">Distribusi volume pelatihan mitra, status Refresh Mining/Processing, Training HE &amp; Assessment KIMPER</div>
          </div>
          <span class="pdf-sec-banner-badge">HE: ${fmtInt(heTotalRecs)} rek · ${fmtInt(heUniqueOps.size)} op</span>
        </div>
        <div class="pdf-grid-2-eq">
          <div class="pdf-card">
            <div class="pdf-card-head"><div><div class="pdf-card-title">Top 12 Perusahaan Mitra (Komposisi Program)</div><div class="pdf-card-sub">Hijau = Safety Mand. · Biru = Induksi · Emas = HE · Abu = Non-HE</div></div></div>
            <div style="display:flex;flex-direction:column;gap:5.5px">${top12Html}</div>
          </div>
          <div class="pdf-card">
            <div class="pdf-card-head"><div><div class="pdf-card-title">Status Operator HE &amp; KIMPER Mitra</div><div class="pdf-card-sub">Mining ${fmtInt(h.refreshMining.done)}/${fmtInt(h.refreshMining.total)} · Processing ${fmtInt(h.refreshProc.done)}/${fmtInt(h.refreshProc.total)}</div></div></div>
            <div class="pdf-donut-grid-3">
              ${miniDonutPdf({ title: 'Refresh Operator', sub: 'Mining + Proc', total: h.refresh.total, done: h.refresh.done, undone: h.refresh.undone, centerLabel: 'Selesai', color: CLR.done })}
              ${miniDonutPdf({ countMode: true, title: 'Training HE', sub: 'Pelaksanaan', total: h.training.total, done: h.training.done, undone: h.training.undone, centerLabel: 'Terlaksana', leftText: `${fmtInt(heTrnOps.size)} op`, rightText: heTrnHours > 0 ? `${fmtHrs(heTrnHours)}j` : `${fmtInt(heTrnCos.size)} PT`, color: CLR.gold })}
              ${miniDonutPdf({ title: 'Assessment KIMPER', sub: 'Kompeten', total: h.assessment.total, done: h.assessment.done, undone: h.assessment.undone, centerLabel: 'Kompeten', color: CLR.blue })}
            </div>
            <div class="pdf-strip pdf-strip-3">
              ${stripCell('Total HE Mitra', `${fmtInt(heTotalRecs)} rek`, `${fmtInt(heUniqueOps.size)} op · ${fmtInt(heUniqueCos.size)} PT`)}
              ${stripCell('Jam HE Mitra', `${fmtHrs(h.hours)} jam`, avgHeHrs > 0 ? `Avg ${fmtHrs(avgHeHrs)} j/rek` : '—', '#8A5F0F')}
              ${stripCell('Avg Pre → Post', `${h.avgPre != null ? h.avgPre.toFixed(1) : '—'} → ${h.avgPost != null ? h.avgPost.toFixed(1) : '—'}`, scoreDelta != null ? `Delta ${scoreDelta >= 0 ? '+' : ''}${scoreDelta.toFixed(1)}` : '—', '#15803D')}
            </div>
            <div style="font-size:9.5px;font-weight:700;color:#2B190B;display:flex;justify-content:space-between;margin-top:2px"><span>Top Unit / Fleet HE Mitra</span><span class="mute">${fmtInt(heUnitMap.size)} jenis unit</span></div>
            <div style="display:flex;flex-direction:column;gap:4px">${topUnitsHtml}</div>
          </div>
        </div>`
    });

    // D. Detail Safety Mandatory, Induksi & Non-HE Mitra
    const renderPdfProgTbl = (prog, accent, maxRows) => {
      const list = (prog.topics || []).slice(0, maxRows || 30);
      const body = list.length ? list.map((tp, i) => `<tr>
        <td class="ctr mute">${i + 1}</td>
        <td><b>${esc(tp.label)}</b></td>
        <td class="num">${fmtInt(tp.sessions)}</td>
        <td class="num">${fmtInt(tp.people)}</td>
        <td class="num"><b>${fmtInt(tp.total)}</b></td>
        <td class="num done">${fmtInt(tp.done)}</td>
        <td class="num ${tp.undone > 0 ? 'undone' : 'mute'}">${fmtInt(tp.undone)}</td>
        <td class="num">${pdfPill(tp.pct, tp.total > 0)}</td>
        <td class="num">${fmtHrs(tp.hours)}j</td>
      </tr>`).join('') : '<tr><td colspan="9" class="ctr mute">Belum ada data pada periode ini.</td></tr>';
      return `<div class="pdf-card" style="border-top:2.5px solid ${accent}">
        <div class="pdf-card-head">
          <div><div class="pdf-card-title">Detail ${esc(prog.label)} — Mitra</div><div class="pdf-card-sub">${fmtInt(prog.topics ? prog.topics.length : 0)} topik · ${fmtInt(prog.uniquePeople)} org unik · ${fmtHrs(prog.hours)} jam</div></div>
          ${pdfPill(prog.pct, prog.total > 0)}
        </div>
        <div class="pdf-tbl-wrap"><table class="pdf-tbl"><thead><tr>
          <th class="ctr" style="width:22px">No</th><th>Topik / Modul</th><th class="num">Sesi</th><th class="num">Org</th><th class="num">Pes</th><th class="num">Done</th><th class="num">Und</th><th class="num">%</th><th class="num">Jam</th>
        </tr></thead><tbody>${body}</tbody></table></div>
      </div>`;
    };
    pages.push({
      tag: `${pTag('D')} · Mitra — Safety Mandatory, Induksi & Non-HE`,
      widths: [780, 860, 960],
      bodyHtml: `
        <div class="pdf-sec-banner">
          <div>
            <div class="pdf-sec-banner-title">${esc(pTag('D'))} · Rincian Program Pelatihan Mitra (Safety Mandatory, Induksi &amp; Non-HE)</div>
            <div class="pdf-sec-banner-sub">Detail topik pelatihan beserta jumlah sesi, orang unik, peserta, status selesai, dan jam belajar</div>
          </div>
          <span class="pdf-sec-banner-badge">Safety ${fmtInt(smProg.total)} · Induksi ${fmtInt(indProg.total)} · Non-HE ${fmtInt(nonHeProg.total)}</span>
        </div>
        <div class="pdf-grid-2-eq">
          ${renderPdfProgTbl(smProg, CLR.done, 60)}
          <div style="display:flex;flex-direction:column;gap:6px">
            ${renderPdfProgTbl(indProg, CLR.blue, 60)}
            ${nonHeProg.total > 0 ? renderPdfProgTbl(nonHeProg, CLR.slate, 60) : ''}
          </div>
        </div>`
    });

    // E+. Rekapitulasi Lengkap per Perusahaan Mitra & Kontraktor (terpaginasi 24 PT/hal)
    const totSafetyD = model.companyRows.reduce((s, c) => s + c.safetyDone, 0);
    const totSafetyT = model.companyRows.reduce((s, c) => s + c.safetyTotal, 0);
    const totIndD = model.companyRows.reduce((s, c) => s + c.indDone, 0);
    const totIndT = model.companyRows.reduce((s, c) => s + c.indTotal, 0);
    const totHeOpsD = model.companyRows.reduce((s, c) => s + c.heOpsDone, 0);
    const totHeOpsT = model.companyRows.reduce((s, c) => s + c.heOpsTotal, 0);
    const totHeAsD = model.companyRows.reduce((s, c) => s + c.heAssessDone, 0);
    const totHeAsT = model.companyRows.reduce((s, c) => s + c.heAssessTotal, 0);
    const coChunkSize = 24;
    const coList = model.companyRows || [];
    const coChunks = coList.length ? Array.from({ length: Math.ceil(coList.length / coChunkSize) }, (_, k) => coList.slice(k * coChunkSize, (k + 1) * coChunkSize)) : [[]];
    coChunks.forEach((chunk, ci) => {
      const offset = ci * coChunkSize;
      const isLast = ci === coChunks.length - 1;
      const partLbl = coChunks.length > 1 ? ` (Bag. ${ci + 1}/${coChunks.length})` : '';
      const catTag = c => c.category === 'labour_supply' ? 'Labour Supply' : (c.category === 'both' ? 'LS + Ekst.' : 'Eksternal');
      const rowsHtml = chunk.length ? chunk.map((c, i) => `<tr>
        <td class="ctr mute">${offset + i + 1}</td>
        <td><b>${esc(c.name)}</b></td>
        <td class="mute">${esc(catTag(c))}</td>
        <td class="num">${c.manpower > 0 ? fmtInt(c.manpower) : '<span class="mute">—</span>'}</td>
        <td class="num"><b>${fmtInt(c.uniquePeople)}</b></td>
        <td class="num"><span class="done">${fmtInt(c.safetyDone)}</span>/${fmtInt(c.safetyTotal)}</td>
        <td class="num" style="color:#1D4ED8;font-weight:600">${fmtInt(c.indDone)}/${fmtInt(c.indTotal)}</td>
        <td class="num">${fmtInt(c.heOpsDone)}/${fmtInt(c.heOpsTotal)}</td>
        <td class="num">${fmtInt(c.heAssessDone)}/${fmtInt(c.heAssessTotal)}</td>
        <td class="num gold">${fmtHrs(c.hours)}j</td>
        <td class="num">${c.jcsTarget > 0 ? pdfPill(c.jcsPct, true) : '<span class="mute">Non-JCS</span>'}</td>
        <td class="num">${c.avgRating != null ? `<b class="done">★${c.avgRating.toFixed(2)}</b> <span class="mute">(${fmtInt(c.evalCount)})</span>` : '<span class="mute">—</span>'}</td>
      </tr>`).join('') : '<tr><td colspan="12" class="ctr mute">Tidak ada data perusahaan mitra.</td></tr>';
      const footHtml = isLast && coList.length ? `<tfoot><tr>
        <td colspan="3">Total Seluruh Mitra (${fmtInt(coList.length)} PT)</td>
        <td class="num">${fmtInt(t.manpower)}</td>
        <td class="num">${fmtInt(t.uniquePeople)}</td>
        <td class="num">${fmtInt(totSafetyD)}/${fmtInt(totSafetyT)}</td>
        <td class="num">${fmtInt(totIndD)}/${fmtInt(totIndT)}</td>
        <td class="num">${fmtInt(totHeOpsD)}/${fmtInt(totHeOpsT)}</td>
        <td class="num">${fmtInt(totHeAsD)}/${fmtInt(totHeAsT)}</td>
        <td class="num gold">${fmtHrs(t.hours)}j</td>
        <td class="num">${t.jcsTarget > 0 ? t.jcsPct.toFixed(1) + '%' : '—'}</td>
        <td class="num">${t.avgRating != null ? `★${t.avgRating.toFixed(2)}` : '—'}</td>
      </tr></tfoot>` : '';
      pages.push({
        tag: `${pTag('E')} · Mitra — Rekap per Perusahaan${partLbl}`,
        widths: [800, 880, 980, 1080],
        bodyHtml: `
          <div class="pdf-sec-banner">
            <div>
              <div class="pdf-sec-banner-title">${esc(pTag('E'))} · Rekapitulasi Lengkap per Perusahaan Mitra &amp; Kontraktor${esc(partLbl)}</div>
              <div class="pdf-sec-banner-sub">Menampilkan ${fmtInt(chunk.length ? offset + 1 : 0)}–${fmtInt(offset + chunk.length)} dari ${fmtInt(coList.length)} PT Mitra aktif · Periode ${esc(model.periodLabel)}</div>
            </div>
            <span class="pdf-sec-banner-badge">${fmtInt(coList.length)} PT · ${fmtHrs(t.hours)} jam</span>
          </div>
          <div class="pdf-card">
            <div class="pdf-tbl-wrap"><table class="pdf-tbl"><thead><tr>
              <th class="ctr" style="width:24px">No</th><th>Perusahaan Mitra / Kontraktor</th><th>Kategori</th><th class="num">MP</th><th class="num">Unik</th><th class="num">Safety</th><th class="num">Induksi</th><th class="num">HE Ops</th><th class="num">KIMPER</th><th class="num">Jam</th><th class="num">JCS %</th><th class="num">Rating</th>
            </tr></thead><tbody>${rowsHtml}</tbody>${footHtml}</table></div>
          </div>`
      });
    });

    // F. Rekap HE per Pelatihan & Operator Terbaru
    const heKindRows = Array.from(heKindMap.values()).sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, 'id'));
    const heKindHtml = heKindRows.length ? heKindRows.map((g, i) => `<tr>
      <td class="ctr mute">${i + 1}</td>
      <td><b>${esc(g.label)}</b></td>
      <td>${esc(g.kindLabel)}</td>
      <td class="num">${fmtInt(g.people.size)}</td>
      <td class="num">${fmtInt(g.companies.size)}</td>
      <td class="num"><b>${fmtInt(g.total)}</b></td>
      <td class="num done">${fmtInt(g.done)}${g.kind !== 'training' && g.total > 0 ? ` (${calcPct(g.done, g.total).toFixed(0)}%)` : ''}</td>
      <td class="num ${g.undone > 0 ? 'undone' : 'mute'}">${fmtInt(g.undone)}</td>
      <td class="num gold">${g.hours > 0 ? fmtHrs(g.hours) + 'j' : '—'}</td>
    </tr>`).join('') : '<tr><td colspan="9" class="ctr mute">Tidak ada kegiatan HE Mitra pada periode ini.</td></tr>';

    const recentHe = (model.filteredHe || []).slice(0, 20);
    const recentHeHtml = recentHe.length ? recentHe.map((r, i) => `<tr>
      <td class="ctr mute">${i + 1}</td>
      <td><b>${esc(r.empName || '-')}</b> <span class="mute">(${esc(r.empId || '-')})</span></td>
      <td>${esc(r.companyRaw || '-')}</td>
      <td>${esc(r.unit || '-')} · <span class="mute">${esc(r.kindLabel || '-')}</span></td>
      <td class="num">${esc(r.iso || '-')}</td>
      <td>${esc(r.trainer || '-')}</td>
      <td class="num">${r.postScore != null ? `${r.preScore != null ? r.preScore.toFixed(0) + '→' : ''}<b>${r.postScore.toFixed(0)}</b>` : '<span class="mute">—</span>'}</td>
      <td class="ctr">${r.isDone ? '<span class="pdf-pill pdf-pill-ok">Selesai</span>' : '<span class="pdf-pill pdf-pill-bad">Belum</span>'}</td>
    </tr>`).join('') : '<tr><td colspan="8" class="ctr mute">Belum ada rekaman HE Mitra pada periode ini.</td></tr>';

    if (heKindRows.length || recentHe.length) {
      pages.push({
        tag: `${pTag('F')} · Mitra — Rekap HE & Detail Operator`,
        widths: [800, 880, 980, 1080],
        bodyHtml: `
          <div class="pdf-sec-banner">
            <div>
              <div class="pdf-sec-banner-title">${esc(pTag('F'))} · Rekap Operator HE &amp; KIMPER Mitra (Per Jenis &amp; Rekaman Terbaru)</div>
              <div class="pdf-sec-banner-sub">${fmtInt(heKindRows.length)} jenis kegiatan HE · Total ${fmtInt(heTotalRecs)} rekaman (${fmtHrs(h.hours)} jam) · Data lengkap seluruh baris tersedia di ekspor Excel</div>
            </div>
            <span class="pdf-sec-banner-badge">${fmtInt(heTotalRecs)} Rekaman HE</span>
          </div>
          <div class="pdf-card">
            <div class="pdf-card-head"><div><div class="pdf-card-title">Rekap Kegiatan Operator HE &amp; KIMPER Mitra (Per Jenis Pelatihan)</div></div></div>
            <div class="pdf-tbl-wrap"><table class="pdf-tbl"><thead><tr>
              <th class="ctr" style="width:24px">No</th><th>Jenis Pelatihan / Kegiatan</th><th>Kategori</th><th class="num">Op</th><th class="num">PT</th><th class="num">Total</th><th class="num">Selesai</th><th class="num">Belum</th><th class="num">Jam</th>
            </tr></thead><tbody>${heKindHtml}</tbody></table></div>
          </div>
          <div class="pdf-card">
            <div class="pdf-card-head"><div><div class="pdf-card-title">Daftar Rekaman Operator HE &amp; KIMPER Mitra Terbaru (${fmtInt(recentHe.length)} dari ${fmtInt(model.filteredHe.length)})</div></div></div>
            <div class="pdf-tbl-wrap"><table class="pdf-tbl"><thead><tr>
              <th class="ctr" style="width:22px">No</th><th>Nama Operator (ID)</th><th>Perusahaan</th><th>Unit &amp; Jenis</th><th class="num">Tanggal</th><th>Trainer</th><th class="num">Skor</th><th class="ctr">Status</th>
            </tr></thead><tbody>${recentHeHtml}</tbody></table></div>
          </div>`
      });
    }

    return pages;
  }

  function renderMitraIntoReportSection(model) {
    const sec = document.getElementById('rpt-sec-mitra');
    if (!sec) return;
    if (!model) { sec.classList.add('hidden'); return; }
    const t = model.totals, h = model.heSummary;
    const sm = model.programSummary.find(p => p.key === 'safety_mandatory') || { total: 0, done: 0 };
    const ind = model.programSummary.find(p => p.key === 'induction') || { total: 0, done: 0 };
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const setH = (id, v) => { const el = document.getElementById(id); if (el) el.innerHTML = v; };

    setT('rpt-mitra-subtitle', `Periode ${model.modeLabel}: ${model.periodLabel} · ${fmtInt(t.companies)} PT Mitra (${fmtInt(t.lsCompanyCount)} Labour Supply · ${fmtInt(t.extCompanyCount)} Kontraktor Eksternal).`);
    setT('rpt-mitra-badge', `${fmtInt(t.companies)} PT · ${fmtInt(t.uniquePeople)} Unik · ${fmtHrs(t.hours)} j`);

    const tile = (l, v, s, cls) => `<div class="rpt-metric-cell"><span class="text-[10.5px] text-[#6B7280] font-medium">${esc(l)}</span><span class="text-base font-bold tabular-nums ${cls || 'text-[#1F2937]'}">${v}</span><span class="text-[10.5px] text-[#6B7280] tabular-nums">${esc(s)}</span></div>`;
    const rptNonSafMap = new Map();
    (model.filteredNonHeReal || []).forEach(r => {
      const lbl = cleanText(r.topicLabel) || 'Pelatihan Lainnya';
      rptNonSafMap.set(lbl, (rptNonSafMap.get(lbl) || 0) + 1);
    });
    const rptNonSafArr = Array.from(rptNonSafMap.entries()).sort((a, b) => b[1] - a[1]);
    const rptNonSafSub = rptNonSafArr.length
      ? `Safety ${fmtInt(sm.total)} · ${rptNonSafArr[0][0].slice(0, 22)} (${fmtInt(rptNonSafArr[0][1])})${rptNonSafArr.length > 1 ? ` +${rptNonSafArr.length - 1}` : ''}`
      : `Safety ${fmtInt(sm.total)} · ${fmtHrs(t.nonIndHours)}j`;
    setH('rpt-mitra-kpis', [
      tile('Perusahaan Mitra', `${fmtInt(t.companies)} PT`, `${model.modeLabel} · ${fmtInt(t.withRosterCount)} roster`),
      tile('Peserta Unik', `${fmtInt(t.uniquePeople)} org`, `Pelatihan ${fmtInt(t.nonIndUniquePeople)} · Induksi ${fmtInt(ind.uniquePeople || 0)}`, 'text-[#1D3B2F]'),
      tile('Pelatihan (Tanpa Induksi)', `${fmtInt(t.nonIndRealTotal)} pes`, rptNonSafSub, 'text-[#1D3B2F]'),
      tile('Safety Mandatory', `${fmtInt(sm.total)} pes`, t.jcsTarget > 0 ? `Selesai ${fmtInt(sm.done)} · JCS ${t.jcsPct.toFixed(1)}% (${t.asOfLabel})` : `Selesai ${fmtInt(sm.done)} · ${fmtHrs(sm.hours)}j`, 'text-[#15803D]'),
      tile('Induksi (Terpisah)', `${fmtInt(ind.total)} pes`, `Selesai ${fmtInt(ind.done)} (${fmtPct(ind.pct, ind.total > 0)}) · ${fmtHrs(ind.hours)}j`, 'text-[#1D4ED8]'),
      tile('Operator HE Mitra', `${fmtInt(h.refresh.total + h.training.total + h.assessment.total)} rek`, `Refresh ${fmtInt(h.refresh.done)}/${fmtInt(h.refresh.total)} · KIMPER ${fmtInt(h.assessment.done)}/${fmtInt(h.assessment.total)}`, 'text-[#8A5F0F]')
    ].join(''));

    const smRowsRpt = (model.safetyCompanyRows || []).slice(0, 8);
    const indRowsRpt = (model.indCompanyRows || []).slice(0, 8);
    const rptMiniCard = (title, accent, bg, sub, prog, rows, isSafety) => `<div class="rounded-lg border border-[#E6E2DA] p-3 flex flex-col gap-2" style="background:${bg};border-top:2.5px solid ${accent}">
      <div class="flex items-center justify-between gap-2">
        <div><h4 class="text-xs font-bold text-[#1F2937]">${esc(title)}</h4><p class="text-[10.5px] text-[#6B7280]">${esc(sub)}</p></div>
        ${pctPill(prog.pct, prog.total > 0)}
      </div>
      <div class="grid grid-cols-4 gap-1.5 text-center">
        <div class="rounded bg-white border border-[#ECE8DE] py-1 px-1"><div class="text-[9.5px] text-[#6B7280]">Peserta</div><div class="text-xs font-bold tabular-nums">${fmtInt(prog.total)}</div></div>
        <div class="rounded bg-white border border-[#ECE8DE] py-1 px-1"><div class="text-[9.5px] text-[#6B7280]">Done</div><div class="text-xs font-bold text-[#15803D] tabular-nums">${fmtInt(prog.done)}</div></div>
        <div class="rounded bg-white border border-[#ECE8DE] py-1 px-1"><div class="text-[9.5px] text-[#6B7280]">Sesi / Org</div><div class="text-xs font-bold tabular-nums">${fmtInt(prog.sessions)} / ${fmtInt(prog.uniquePeople || 0)}</div></div>
        <div class="rounded bg-white border border-[#ECE8DE] py-1 px-1"><div class="text-[9.5px] text-[#6B7280]">${isSafety ? 'JCS %' : 'Jam'}</div><div class="text-xs font-bold tabular-nums ${isSafety ? 'text-[#15803D]' : 'text-[#8A5F0F]'}">${isSafety ? (t.jcsTarget > 0 ? t.jcsPct.toFixed(1) + '%' : '—') : fmtHrs(prog.hours) + ' j'}</div></div>
      </div>
      <div class="overflow-x-auto rounded border border-[#E6E2DA] bg-white">
        <table class="w-full text-left text-[11px]">
          <thead class="bg-[#F6F4EC] text-[#4B5563] uppercase text-[9.5px]"><tr><th class="py-1.5 px-2">Perusahaan</th><th class="py-1.5 px-1.5 text-right">Org</th><th class="py-1.5 px-1.5 text-right">Done/Tot</th><th class="py-1.5 px-1.5 text-right">Jam</th></tr></thead>
          <tbody class="divide-y divide-[#F1EEE6]">${rows.length ? rows.map(c => `<tr>
            <td class="py-1 px-2 font-medium text-[#1F2937] truncate max-w-[180px]" title="${esc(c.name)}">${esc(c.name)}</td>
            <td class="py-1 px-1.5 text-right tabular-nums">${fmtInt(isSafety ? c.safetyPeople : c.indPeople)}</td>
            <td class="py-1 px-1.5 text-right tabular-nums font-semibold"><span style="color:${accent}">${fmtInt(isSafety ? c.safetyDone : c.indDone)}</span>/${fmtInt(isSafety ? c.safetyTotal : c.indTotal)}</td>
            <td class="py-1 px-1.5 text-right tabular-nums text-[#8A5F0F]">${fmtHrs(isSafety ? c.safetyHours : c.indHours)}j</td>
          </tr>`).join('') : '<tr><td colspan="4" class="py-3 text-center text-[#6B7280]">Belum ada data pada periode ini.</td></tr>'}</tbody>
        </table>
      </div>
    </div>`;
    setH('rpt-mitra-safety-ind-cards',
      rptMiniCard('Scorecard & Tabel Safety Mandatory — Mitra', CLR.done, '#F6FCF8', `18 Modul Wajib · ${model.modeLabel}: ${model.periodLabel}`, sm, smRowsRpt, true) +
      rptMiniCard('Scorecard & Tabel Induksi (Induction) — Mitra', CLR.blue, '#F5F9FF', `Terpisah dari Safety Mandatory · ${model.modeLabel}: ${model.periodLabel}`, ind, indRowsRpt, false)
    );

    setT('rpt-mitra-trend-safety-sub', `${model.modeLabel}: ${model.periodLabel} · ${fmtInt(sm.total)} peserta (${fmtInt(sm.done)} done · ${fmtHrs(sm.hours)} j)`);
    setH('rpt-mitra-trend-safety', svgMitraTrend(model.safetyTrendBuckets, { doneColor: CLR.done, width: 560, height: 185, ariaLabel: 'Tren Safety Mandatory Mitra' }));
    setT('rpt-mitra-trend-ind-sub', `${model.modeLabel}: ${model.periodLabel} · ${fmtInt(ind.total)} peserta (${fmtInt(ind.done)} done · ${fmtHrs(ind.hours)} j)`);
    setH('rpt-mitra-trend-ind', svgMitraTrend(model.indTrendBuckets, { doneColor: CLR.blue, width: 560, height: 185, ariaLabel: 'Tren Induksi Mitra' }));

    const maxP = Math.max(1, ...model.programSummary.map(p => p.total));
    const clrMap = { safety_mandatory: CLR.done, induction: CLR.blue, he_training: CLR.gold, non_he: CLR.slate };
    setH('rpt-mitra-prog-bars', model.programSummary.map(p => {
      const w = p.total > 0 ? Math.max(3, (p.total / maxP) * 100) : 0;
      return `<div class="flex flex-col gap-1 text-xs">
        <div class="flex justify-between gap-2"><span class="font-semibold text-[#1F2937]">${esc(p.label)}</span><span class="font-mono tabular-nums text-[#4B5563]"><b>${fmtInt(p.total)}</b> · ${fmtHrs(p.hours)} j</span></div>
        <div class="h-2 rounded-full bg-[#EFECE6] overflow-hidden"><div class="h-full rounded-full" style="width:${w.toFixed(1)}%;background:${clrMap[p.key] || CLR.slate}"></div></div>
      </div>`;
    }).join(''));

    const top10 = model.companyRows.slice(0, 10);
    const maxC = Math.max(1, ...top10.map(c => c.totalActivities || c.manpower));
    setH('rpt-mitra-top-co', top10.length
      ? '<div class="flex flex-wrap items-center gap-2.5 text-[10px] text-[#6B7280] mb-1"><span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-xs inline-block bg-[#15803D]"></span>Safety</span><span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-xs inline-block bg-[#1D4ED8]"></span>Induksi</span><span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-xs inline-block bg-[#B8862D]"></span>HE</span><span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-xs inline-block bg-[#64748B]"></span>Non-HE</span></div>'
        + top10.map(c => {
          const val = c.totalActivities || c.manpower;
          const w = Math.max(4, (val / maxC) * 100);
          const heTot = c.heOpsTotal + c.heAssessTotal;
          const denom = Math.max(1, c.safetyTotal + c.indTotal + heTot + c.nonHeTotal);
          const sW = (c.safetyTotal / denom) * 100;
          const iW = (c.indTotal / denom) * 100;
          const hW = (heTot / denom) * 100;
          const nW = Math.max(0, 100 - sW - iW - hW);
          return `<div class="grid grid-cols-[minmax(0,40%)_1fr_auto] items-center gap-2 text-[11px]">
            <span class="truncate font-medium text-[#1F2937]" title="${esc(c.name)}">${esc(c.name)}</span>
            <div class="h-2 rounded-full bg-[#EFECE6] overflow-hidden"><div class="h-full flex" style="width:${w.toFixed(1)}%">${sW > 0 ? `<div class="h-full bg-[#15803D]" style="width:${sW.toFixed(1)}%"></div>` : ''}${iW > 0 ? `<div class="h-full bg-[#1D4ED8]" style="width:${iW.toFixed(1)}%"></div>` : ''}${hW > 0 ? `<div class="h-full bg-[#B8862D]" style="width:${hW.toFixed(1)}%"></div>` : ''}${nW > 0 ? `<div class="h-full bg-[#64748B]" style="width:${nW.toFixed(1)}%"></div>` : ''}</div></div>
            <span class="font-mono text-[10.5px] tabular-nums whitespace-nowrap"><span class="text-[#15803D] font-semibold">S:${fmtInt(c.safetyTotal)}</span> · <span class="text-[#1D4ED8] font-semibold">I:${fmtInt(c.indTotal)}</span> · <b class="text-[#1F2937]">${fmtInt(c.totalActivities)}</b></span>
          </div>`;
        }).join('')
      : '<p class="text-xs text-[#6B7280] py-4 text-center">Belum ada data perusahaan mitra.</p>');

    setT('rpt-mitra-co-count', `${fmtInt(model.companyRows.length)} PT Mitra`);
    const shownCo = model.companyRows.slice(0, 20);
    setH('rpt-mitra-co-tbody', shownCo.length ? shownCo.map((c, i) => `<tr>
      <td class="py-1.5 px-2 text-center font-mono text-[#6B7280]">${i + 1}</td>
      <td class="py-1.5 px-2.5 font-semibold text-[#1F2937]">${esc(c.name)}</td>
      <td class="py-1.5 px-2 text-right tabular-nums">${c.manpower > 0 ? fmtInt(c.manpower) : '—'}</td>
      <td class="py-1.5 px-2 text-right tabular-nums font-semibold">${fmtInt(c.uniquePeople)}</td>
      <td class="py-1.5 px-2 text-right tabular-nums"><span class="text-[#15803D] font-semibold">${fmtInt(c.safetyDone)}</span>/${fmtInt(c.safetyTotal)}</td>
      <td class="py-1.5 px-2 text-right tabular-nums"><span class="text-[#1D4ED8] font-semibold">${fmtInt(c.indDone)}</span>/${fmtInt(c.indTotal)}</td>
      <td class="py-1.5 px-2 text-right tabular-nums">${fmtInt(c.heOpsDone)}/${fmtInt(c.heOpsTotal)}</td>
      <td class="py-1.5 px-2 text-right tabular-nums">${fmtInt(c.heAssessDone)}/${fmtInt(c.heAssessTotal)}</td>
      <td class="py-1.5 px-2 text-right tabular-nums font-semibold text-[#8A5F0F]">${fmtHrs(c.hours)} j</td>
      <td class="py-1.5 px-2.5 text-right tabular-nums">${c.jcsTarget > 0 ? c.jcsPct.toFixed(1) + '%' : '—'}</td>
    </tr>`).join('') + (model.companyRows.length > 20 ? `<tr><td colspan="10" class="py-1.5 px-2.5 text-[11px] text-[#4B5563] bg-[#FBF6EA]">Menampilkan 20 dari ${fmtInt(model.companyRows.length)} PT teratas. Seluruh ${fmtInt(model.companyRows.length)} PT tercetak lengkap di PDF &amp; Excel.</td></tr>` : '')
      : '<tr><td colspan="10" class="py-4 text-center text-[#6B7280]">Tidak ada data perusahaan mitra pada periode ini.</td></tr>');
    const sD = model.companyRows.reduce((a, c) => a + c.safetyDone, 0), sT = model.companyRows.reduce((a, c) => a + c.safetyTotal, 0);
    const iD = model.companyRows.reduce((a, c) => a + c.indDone, 0), iT = model.companyRows.reduce((a, c) => a + c.indTotal, 0);
    const oD = model.companyRows.reduce((a, c) => a + c.heOpsDone, 0), oT = model.companyRows.reduce((a, c) => a + c.heOpsTotal, 0);
    const aD = model.companyRows.reduce((a, c) => a + c.heAssessDone, 0), aT = model.companyRows.reduce((a, c) => a + c.heAssessTotal, 0);
    setH('rpt-mitra-co-tfoot', model.companyRows.length ? `<tr>
      <td class="py-2 px-2.5" colspan="2">Total Seluruh Mitra (${fmtInt(model.companyRows.length)} PT)</td>
      <td class="py-2 px-2 text-right tabular-nums">${fmtInt(t.manpower)}</td>
      <td class="py-2 px-2 text-right tabular-nums">${fmtInt(t.uniquePeople)}</td>
      <td class="py-2 px-2 text-right tabular-nums">${fmtInt(sD)}/${fmtInt(sT)}</td>
      <td class="py-2 px-2 text-right tabular-nums">${fmtInt(iD)}/${fmtInt(iT)}</td>
      <td class="py-2 px-2 text-right tabular-nums">${fmtInt(oD)}/${fmtInt(oT)}</td>
      <td class="py-2 px-2 text-right tabular-nums">${fmtInt(aD)}/${fmtInt(aT)}</td>
      <td class="py-2 px-2 text-right tabular-nums text-[#8A5F0F]">${fmtHrs(t.hours)} j</td>
      <td class="py-2 px-2.5 text-right tabular-nums">${t.jcsTarget > 0 ? t.jcsPct.toFixed(1) + '%' : '—'}</td>
    </tr>` : '');
  }

  window.__mitraReportModel = function (data, opts) { return buildMitraModel(data || window.EXCEL_DATA || {}, opts || {}); };
  window.__mitraCurrentModel = function () { return lastMitraModel || buildMitraModel(window.EXCEL_DATA || {}); };
  window.__mitraPdfPages = buildMitraPdfPages;
  window.__mitraRenderReport = renderMitraIntoReportSection;
  window.__mitraSummaryLines = function (model) {
    if (!model) return [];
    const t = model.totals, h = model.heSummary;
    const sm = model.programSummary.find(p => p.key === 'safety_mandatory') || { total: 0, done: 0 };
    const ind = model.programSummary.find(p => p.key === 'induction') || { total: 0, done: 0 };
    return [
      `• Perusahaan Mitra Aktif: ${fmtInt(t.companies)} PT (${fmtInt(t.lsCompanyCount)} Labour Supply · ${fmtInt(t.extCompanyCount)} Kontraktor Eksternal)`,
      `• Manpower Mitra: ${fmtInt(t.manpower)} MP · Peserta Unik Terlatih: ${fmtInt(t.uniquePeople)} orang`,
      `• Realisasi Pelatihan: ${fmtInt(t.realDone)}/${fmtInt(t.realTotal)} (${fmtPct(t.realPct, t.realTotal > 0)}) · ${fmtHrs(t.hours)} jam`,
      `• Safety Mandatory: ${fmtInt(sm.done)}/${fmtInt(sm.total)} · Induksi: ${fmtInt(ind.done)}/${fmtInt(ind.total)} · HE Refresh: ${fmtInt(h.refresh.done)}/${fmtInt(h.refresh.total)} · KIMPER: ${fmtInt(h.assessment.done)}/${fmtInt(h.assessment.total)}`
    ];
  };
  window.__mitraExcelSheets = function (model) {
    if (!model) return [];
    const t = model.totals;
    const cos = model.companyRows || [];
    const sD = cos.reduce((a, c) => a + c.safetyDone, 0), sT = cos.reduce((a, c) => a + c.safetyTotal, 0);
    const iD = cos.reduce((a, c) => a + c.indDone, 0), iT = cos.reduce((a, c) => a + c.indTotal, 0);
    const oD = cos.reduce((a, c) => a + c.heOpsDone, 0), oT = cos.reduce((a, c) => a + c.heOpsTotal, 0);
    const aD = cos.reduce((a, c) => a + c.heAssessDone, 0), aT = cos.reduce((a, c) => a + c.heAssessTotal, 0);
    const out = [{
      name: 'Mitra & Kontraktor',
      widths: [40, 210, 100, 70, 80, 75, 75, 75, 75, 75, 75, 75, 75, 80, 65, 75],
      rows: [
        ['Rekapitulasi Lengkap Perusahaan Mitra & Kontraktor — ' + model.periodLabel],
        ['No', 'Perusahaan Mitra', 'Kategori', 'MP Aktif', 'Peserta Unik', 'Safety Done', 'Safety Total', 'Induksi Done', 'Induksi Total', 'HE Ops Done', 'HE Ops Total', 'KIMPER Done', 'KIMPER Total', 'Total Jam', 'JCS %', 'Avg Rating'],
        ...cos.map((c, i) => [
          i + 1, c.name, c.category === 'labour_supply' ? 'Labour Supply' : (c.category === 'both' ? 'LS + Eksternal' : 'Eksternal'),
          c.manpower, c.uniquePeople, c.safetyDone, c.safetyTotal, c.indDone, c.indTotal,
          c.heOpsDone, c.heOpsTotal, c.heAssessDone, c.heAssessTotal, Math.round(c.hours * 10) / 10,
          c.jcsTarget > 0 ? Math.round(c.jcsPct * 10) / 10 : '-', c.avgRating != null ? Math.round(c.avgRating * 100) / 100 : '-'
        ]),
        ['', `TOTAL (${cos.length} PT)`, '', t.manpower, t.uniquePeople, sD, sT, iD, iT, oD, oT, aD, aT, Math.round(t.hours * 10) / 10, t.jcsTarget > 0 ? Math.round(t.jcsPct * 10) / 10 : '-', t.avgRating != null ? Math.round(t.avgRating * 100) / 100 : '-']
      ]
    }];
    const smProg = model.programSummary.find(p => p.key === 'safety_mandatory') || { topics: [] };
    const indProg = model.programSummary.find(p => p.key === 'induction') || { topics: [] };
    const heProg = model.programSummary.find(p => p.key === 'he_training') || { topics: [] };
    const nonHeProg = model.programSummary.find(p => p.key === 'non_he') || { topics: [] };
    const smCoRows = model.safetyCompanyRows || [];
    const indCoRows = model.indCompanyRows || [];
    out.push({
      name: 'Mitra Safety Mandatory',
      widths: [40, 210, 75, 55, 75, 65, 65, 65, 65, 75, 220],
      rows: [
        [`Safety Mandatory Mitra (${model.modeLabel}: ${model.periodLabel})`],
        ['No', 'Perusahaan / Modul', 'Orang Unik', 'Sesi', 'Total Peserta', 'Done', 'Undone', '% Done', 'Jam', `JCS % (${t.asOfLabel})`, 'Keterangan'],
        ...smCoRows.map((c, i) => [i + 1, c.name, c.safetyPeople, c.safetySessions, c.safetyTotal, c.safetyDone, c.safetyUndone, Math.round(c.safetyPct * 10) / 10, Math.round(c.safetyHours * 10) / 10, c.jcsTarget > 0 ? Math.round(c.jcsPct * 10) / 10 : '-', (c.safetyTopics || []).join(', ')]),
        [],
        ['No', 'Modul Safety Mandatory', 'Orang Unik', 'Sesi', 'Total Peserta', 'Done', 'Undone', '% Done', 'Jam', 'Jumlah PT', 'Perusahaan Terlibat'],
        ...(smProg.topics || []).map((tp, i) => [i + 1, tp.label, tp.people, tp.sessions, tp.total, tp.done, tp.undone, Math.round(tp.pct * 10) / 10, Math.round(tp.hours * 10) / 10, (tp.companies || []).length, (tp.companies || []).join(', ')])
      ]
    });
    out.push({
      name: 'Mitra Induksi',
      widths: [40, 210, 75, 55, 75, 65, 65, 65, 65, 85, 220],
      rows: [
        [`Induksi (Induction) Mitra (${model.modeLabel}: ${model.periodLabel})`],
        ['No', 'Perusahaan / Topik', 'Orang Unik', 'Sesi', 'Total Peserta', 'Done', 'Undone', '% Done', 'Jam', 'Terakhir / PT', 'Keterangan'],
        ...indCoRows.map((c, i) => [i + 1, c.name, c.indPeople, c.indSessions, c.indTotal, c.indDone, c.indUndone, Math.round(c.indPct * 10) / 10, Math.round(c.indHours * 10) / 10, c.indLastIso || '-', (c.indTopics || []).join(', ')]),
        [],
        ['No', 'Topik Induksi', 'Orang Unik', 'Sesi', 'Total Peserta', 'Done', 'Undone', '% Done', 'Jam', 'Jumlah PT', 'Perusahaan Terlibat'],
        ...(indProg.topics || []).map((tp, i) => [i + 1, tp.label, tp.people, tp.sessions, tp.total, tp.done, tp.undone, Math.round(tp.pct * 10) / 10, Math.round(tp.hours * 10) / 10, (tp.companies || []).length, (tp.companies || []).join(', ')])
      ]
    });
    const progTopicRows = [
      ['Program', 'Topik / Modul', 'Sesi', 'Orang Unik', 'Total Peserta', 'Done', 'Undone', '% Done', 'Jam', 'Perusahaan Terlibat'],
      ...(heProg.topics || []).map(tp => ['Training HE', tp.label, tp.sessions, tp.people, tp.total, tp.done, tp.undone, Math.round(tp.pct * 10) / 10, Math.round(tp.hours * 10) / 10, (tp.companies || []).join(', ')]),
      ...(nonHeProg.topics || []).map(tp => ['Umum / Non-HE', tp.label, tp.sessions, tp.people, tp.total, tp.done, tp.undone, Math.round(tp.pct * 10) / 10, Math.round(tp.hours * 10) / 10, (tp.companies || []).join(', ')])
    ];
    if (progTopicRows.length > 1) {
      out.push({ name: 'Mitra HE & Non-HE Topik', widths: [110, 220, 55, 70, 75, 65, 65, 65, 65, 240], rows: progTopicRows });
    }
    if ((model.filteredHe || []).length) {
      out.push({
        name: 'Mitra Operator HE',
        widths: [40, 180, 90, 80, 170, 120, 110, 85, 65, 60, 60, 80, 140],
        rows: [
          ['No', 'Perusahaan', 'Kategori', 'ID', 'Nama Operator', 'Unit', 'Jenis', 'Tanggal', 'Jam', 'Pre', 'Post', 'Status', 'Instruktur'],
          ...model.filteredHe.map((r, i) => [
            i + 1, r.companyRaw, r.category, r.empId, r.empName, r.unit, r.kindLabel, r.iso || '-',
            Math.round(r.hours * 10) / 10, r.preScore != null ? r.preScore : '-', r.postScore != null ? r.postScore : '-', r.statusText, r.trainer
          ])
        ]
      });
    }
    if (model.dailyTimeline && window.LndDailyTimeline && typeof window.LndDailyTimeline.toExcelRows === 'function') {
      const dtRows = window.LndDailyTimeline.toExcelRows(model.dailyTimeline);
      if (dtRows.length > 1) out.push({ name: 'Mitra Timeline Harian', widths: [90, 50, 120, 75, 85, 75, 360], rows: dtRows });
    }
    return out;
  };

  window.exportMitraPDF = function () {
    const model = lastMitraModel || buildMitraModel(window.EXCEL_DATA || {});
    if (typeof window.__openCustomPdfPreview === 'function') {
      const pageSpecs = buildMitraPdfPages(model, { prefix: '' });
      window.__openCustomPdfPreview({
        pageSpecs,
        kicker: 'LAPORAN MONITORING MITRA & KONTRAKTOR',
        title: 'Laporan Monitoring Mitra & Kontraktor — Pani Gold Project',
        label: `${model.periodLabel} · ${model.companyLabel}`,
        metaLine: `${fmtInt(model.totals.companies)} PT Mitra · ${fmtInt(model.totals.uniquePeople)} Peserta Unik`,
        modalTitle: 'Pratinjau Dokumen PDF — Laporan Mitra & Kontraktor',
        fileTitle: `Laporan_Mitra_Kontraktor_${model.periodLabel.replace(/[^A-Za-z0-9_-]+/g, '_')}`
      });
      return;
    }
    notify('Modal pratinjau PDF belum siap.');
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
      `• Perusahaan Mitra Aktif: ${fmtInt(t.companies)} PT (${fmtInt(t.withRosterCount)} PT dengan roster, ${fmtInt(Math.max(0, t.companies - t.withRosterCount))} PT non-roster)`,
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
  const resetMitraPages = () => {
    MITRA_STATE.safetyPage = 1;
    MITRA_STATE.indPage = 1;
    MITRA_STATE.hePage = 1;
    MITRA_STATE.realPage = 1;
  };
  window.renderMitraDashboard = renderMitraDashboard;
  window.__buildMitraModel = buildMitraModel;
  window.__resetMitraPeriodForYearChange = function () {
    MITRA_STATE.period = '';
    resetMitraPages();
  };
  window.setMitraMode = function (mode) {
    if (!['week', 'month', 'year', 'all'].includes(mode)) return;
    MITRA_STATE.mode = mode;
    MITRA_STATE.period = '';
    resetMitraPages();
    renderMitraDashboard(window.EXCEL_DATA || {});
  };
  window.setMitraPeriod = function (p) {
    MITRA_STATE.period = String(p || '');
    resetMitraPages();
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
      resetMitraPages();
      renderMitraDashboard(window.EXCEL_DATA || {});
    }
  };
  window.setMitraCategory = function (cat) {
    if (!['all', 'labour_supply', 'external_contractor'].includes(cat)) return;
    MITRA_STATE.category = cat;
    MITRA_STATE.company = 'ALL';
    resetMitraPages();
    renderMitraDashboard(window.EXCEL_DATA || {});
  };
  window.setMitraCompanyFilter = function (coKey) {
    MITRA_STATE.company = String(coKey || 'ALL');
    resetMitraPages();
    renderMitraDashboard(window.EXCEL_DATA || {});
  };
  window.setMitraDeptFilter = function (deptKey) {
    MITRA_STATE.department = String(deptKey || 'ALL');
    resetMitraPages();
    renderMitraDashboard(window.EXCEL_DATA || {});
  };
  window.onMitraSearchInput = function (val) {
    MITRA_STATE.search = String(val || '');
    resetMitraPages();
    clearTimeout(mitraSearchTimer);
    mitraSearchTimer = setTimeout(() => renderMitraDashboard(window.EXCEL_DATA || {}), 180);
  };
  window.resetMitraFilters = function () {
    MITRA_STATE.category = 'all';
    MITRA_STATE.company = 'ALL';
    MITRA_STATE.department = 'ALL';
    MITRA_STATE.search = '';
    MITRA_STATE.heSubFilter = 'all';
    resetMitraPages();
    renderMitraDashboard(window.EXCEL_DATA || {});
  };
  window.selectMitraHeDonut = function (sub) {
    window.setMitraHeSubFilter(sub);
    if (lastMitraModel) {
      document.querySelectorAll('[data-mitra-he-donut]').forEach(card => {
        const key = card.getAttribute('data-mitra-he-donut');
        const active = Boolean(key && key === MITRA_STATE.heSubFilter);
        card.classList.toggle('border-[#1D3B2F]', active);
        card.classList.toggle('ring-1', active);
        card.classList.toggle('ring-[#1D3B2F]/25', active);
        card.classList.toggle('bg-[#F4F7F5]', active);
        card.classList.toggle('border-[#ECE8E0]', !active);
        card.classList.toggle('bg-[#FAF9F5]', !active);
      });
    }
    if (sub && sub !== 'all') {
      const target = document.getElementById('mitra-he-detail-card');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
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
      document.querySelectorAll('[data-mitra-he-donut]').forEach(card => {
        const key = card.getAttribute('data-mitra-he-donut');
        const active = Boolean(key && key === MITRA_STATE.heSubFilter);
        card.classList.toggle('border-[#1D3B2F]', active);
        card.classList.toggle('ring-1', active);
        card.classList.toggle('ring-[#1D3B2F]/25', active);
        card.classList.toggle('bg-[#F4F7F5]', active);
        card.classList.toggle('border-[#ECE8E0]', !active);
        card.classList.toggle('bg-[#FAF9F5]', !active);
      });
      renderMitraTables(lastMitraModel);
    }
  };
  window.changeMitraPage = function (kind, delta) {
    if (kind === 'safety') MITRA_STATE.safetyPage += Number(delta || 0);
    else if (kind === 'ind') MITRA_STATE.indPage += Number(delta || 0);
    else if (kind === 'he') MITRA_STATE.hePage += Number(delta || 0);
    else if (kind === 'real') MITRA_STATE.realPage += Number(delta || 0);
    if (lastMitraModel) renderMitraTables(lastMitraModel);
  };
  window.setMitraSafetyGroup = function (g) {
    MITRA_STATE.safetyGroup = g === 'topic' ? 'topic' : 'company';
    MITRA_STATE.safetyPage = 1;
    if (lastMitraModel) renderMitraTables(lastMitraModel);
  };
  window.setMitraIndGroup = function (g) {
    MITRA_STATE.indGroup = g === 'topic' ? 'topic' : 'company';
    MITRA_STATE.indPage = 1;
    if (lastMitraModel) renderMitraTables(lastMitraModel);
  };
  window.setMitraHeGroup = function (g) {
    MITRA_STATE.heGroup = g === 'training' ? 'training' : 'company';
    MITRA_STATE.hePage = 1;
    if (lastMitraModel) renderMitraTables(lastMitraModel);
  };
  window.setMitraRealSubFilter = function (sub) {
    MITRA_STATE.realSubFilter = sub === 'all' ? 'all' : 'non_he';
    MITRA_STATE.realPage = 1;
    if (lastMitraModel) renderMitraTables(lastMitraModel);
  };
  window.setMitraRealGroup = function (g) {
    MITRA_STATE.realGroup = g === 'training' ? 'training' : 'company';
    MITRA_STATE.realPage = 1;
    if (lastMitraModel) renderMitraTables(lastMitraModel);
  };
  window.setMitraTimelineProg = function (kind, prog) {
    const valid = ['all', 'safety_mandatory', 'induction', 'he_training', 'non_he'];
    const next = valid.includes(prog) ? prog : 'all';
    if (kind === 'weekly') MITRA_STATE.weeklyProg = next;
    else if (kind === 'daily') MITRA_STATE.dailyProg = next;
    if (lastMitraModel) renderMitraTimelines(lastMitraModel);
  };
  window.setMitraTopCoProg = function (prog) {
    MITRA_STATE.topCoProg = ['all', 'safety_mandatory', 'induction', 'he_training'].includes(prog) ? prog : 'all';
    if (lastMitraModel) renderMitraTopCompanies(lastMitraModel);
  };
  window.__renderMitraTablesForCsv = function () {
    if (lastMitraModel) renderMitraTables(lastMitraModel);
  };
})();
