// =========================================================================
// PANI GOLD PROJECT - HALAMAN MEKANIKAL (Sheet: mechanicalResult)
// Asesmen kompetensi teknisi mekanik: Junior Technician (8A) & OJT CDP (7A Trainee).
// Berisi: KPI, grafik (tren, kelulusan, program, section, sebaran skor, trainer,
// aktivitas OJT, nilai mentor), data view peserta (filter, sortir, detail),
// ekspor Excel / CSV / Cetak / Salin, serta API untuk Laporan Mingguan & Bulanan.
// =========================================================================

(function () {
  'use strict';

  const MEK_STATE = {
    mode: 'all',          // 'week' | 'month' | 'year' | 'all'
    period: '',           // 'YYYY-MM-DD' (Senin), 'YYYY-MM', atau 'YYYY'
    program: 'ALL',       // 'ALL' | label program (mis. 'Junior Technician')
    section: 'ALL',       // 'ALL' | label section
    pass: 'ALL',          // 'ALL' | 'lulus' | 'pembinaan' | 'belum'
    trainer: 'ALL',       // 'ALL' | nama trainer
    search: '',
    page: 1,
    pageSize: 25,
    sortKey: 'date',
    sortDir: 'desc'
  };

  let lastMekModel = null;
  let mekSearchTimer = null;
  const PARSE_CACHE = { ref: null, len: -1, rows: null };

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
    slate: '#64748B',
    ink: '#1F2937',
    mute: '#6B7280',
    grid: '#ECE8E0',
    track: '#F1EFEA'
  };
  const PASS_META = {
    lulus: { label: 'Lulus', color: CLR.done },
    pembinaan: { label: 'Perlu Pembinaan', color: CLR.undone },
    belum: { label: 'Belum Asesmen', color: '#CBD5E1' }
  };

  const MON_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const DAY_SHORT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  const INVALID_VALS = new Set(['', '-', '—', '–', 'N/A', 'NA', 'NONE', 'NULL', 'TBA', 'TBD']);

  const esc = typeof escHtml === 'function'
    ? escHtml
    : (v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const cleanText = v => {
    const s = String(v == null ? '' : v).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
    return INVALID_VALS.has(s.toUpperCase()) ? '' : s;
  };
  const pad2 = n => (n < 10 ? '0' : '') + n;
  const isoDate = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const mondayOf = d => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  const fmtInt = n => Math.round(Number(n || 0)).toLocaleString('id-ID');
  const fmtDec = (n, d) => Number(n || 0).toLocaleString('id-ID', { minimumFractionDigits: d == null ? 1 : d, maximumFractionDigits: d == null ? 1 : d });
  const calcPct = (d, t) => {
    const den = Number(t || 0), num = Number(d || 0);
    return den > 0 ? Math.max(0, Math.min(100, (num / den) * 100)) : 0;
  };
  const fmtPct = (p, hasT) => (hasT === false ? '—' : Number(p || 0).toFixed(1) + '%');
  const avg = arr => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
  const median = arr => {
    if (!arr.length) return null;
    const s = arr.slice().sort((a, b) => a - b), m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };
  const numOrNull = v => {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    const n = parseFloat(String(v).replace('%', '').replace(',', '.').trim());
    return Number.isFinite(n) ? n : null;
  };
  const countOrZero = v => { const n = numOrNull(v); return n == null ? 0 : n; };

  function parseDateAny(raw) {
    if (raw == null || raw === '') return null;
    if (raw instanceof Date) return isNaN(raw) ? null : new Date(raw.getFullYear(), raw.getMonth(), raw.getDate());
    if (typeof raw === 'number') {
      if (raw < 30000 || raw > 80000) return null;
      const u = new Date(Math.round((raw - 25569) * 86400000));
      return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate());
    }
    const s = String(raw).trim();
    if (!s || /^[-—–]+$/.test(s)) return null;
    let m = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/);
    if (m) {
      const p1 = +m[1], p2 = +m[2], y = +m[3];
      if (p2 > 12 && p1 >= 1 && p1 <= 12) return new Date(y, p1 - 1, p2);
      if (p2 >= 1 && p2 <= 12 && p1 >= 1 && p1 <= 31) return new Date(y, p2 - 1, p1);
    }
    if (typeof thParseDate === 'function') {
      const d = thParseDate(raw);
      if (d && !isNaN(d)) return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }
    return null;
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
  function periodLabelText(mode, period) {
    const yr = activeYear();
    if (mode === 'week' && period) return fmtWeekLabel(period);
    if (mode === 'month' && period) return fmtMonthLabel(period);
    if (mode === 'year' && period) return `Tahun ${period}`;
    return yr ? `Tahun ${yr} (Semua Periode)` : 'Semua Periode';
  }
  function activeYear() {
    const y = (typeof window !== 'undefined' && window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL')
      ? String(window.GLOBAL_YEAR_FILTER) : '';
    return y;
  }
  function inPeriod(r, mode, period) {
    if (mode === 'all') return true;
    if (!r.iso) return false;
    if (mode === 'week') return r.weekKey === period;
    if (mode === 'month') return r.monthKey === period;
    if (mode === 'year') return r.monthKey.slice(0, 4) === period;
    return true;
  }

  // -----------------------------------------------------------------------
  // 1. PARSING BARIS SHEET mechanicalResult
  // -----------------------------------------------------------------------
  function normalizeProgram(raw) {
    const s = cleanText(raw);
    if (!s) return 'Tidak Diketahui';
    if (/junior\s*technician/i.test(s)) return 'Junior Technician';
    const m = s.match(/ojt\s*cdp\s*batch\s*(\d+)/i);
    if (m) return `OJT CDP Batch ${m[1]}`;
    if (/ojt|cdp/i.test(s)) return 'OJT CDP';
    return s;
  }
  function programOrder(label) {
    if (label === 'Junior Technician') return 0;
    const m = String(label).match(/batch\s*(\d+)/i);
    if (m) return 10 + Number(m[1]);
    return 99;
  }
  function normalizeTestStatus(raw) {
    const s = cleanText(raw);
    const items = s.match(/(\d+)\s*\/\s*(\d+)\s*butir/i);
    let key = 'lainnya', label = s || '—';
    if (/^belum/i.test(s)) { key = 'belum'; label = 'Belum Uji'; }
    else if (/^sedang/i.test(s)) { key = 'proses'; label = 'Sedang Diases'; }
    else if (/^selesai/i.test(s)) { key = 'selesai'; label = 'Selesai'; }
    else if (/^perlu\s*pembinaan/i.test(s)) { key = 'pembinaan'; label = 'Perlu Pembinaan'; }
    return { key, label, itemsDone: items ? +items[1] : null, itemsTotal: items ? +items[2] : null };
  }
  function normalizePass(raw, hasScore) {
    const s = cleanText(raw).toLowerCase();
    if (/^lulus|^kompeten|^pass/.test(s)) return 'lulus';
    if (/pembinaan|belum\s*lulus|tidak\s*lulus|gagal|remedial/.test(s)) return 'pembinaan';
    if (/belum/.test(s)) return 'belum';
    return hasScore ? 'pembinaan' : 'belum';
  }

  function parseRows(data) {
    const src = data || {};
    const raw = typeof getSheetData === 'function'
      ? getSheetData(src, 'mechanicalResult', 'mechanical_result', 'hasilMekanikal')
      : (Array.isArray(src.mechanicalResult) ? src.mechanicalResult : []);
    const list = Array.isArray(raw) ? raw : [];
    if (PARSE_CACHE.ref === list && PARSE_CACHE.len === list.length && PARSE_CACHE.rows) return PARSE_CACHE.rows;

    const rows = [];
    list.forEach((r, idx) => {
      if (!r || typeof r !== 'object') return;
      const id = cleanText(r.employeeId);
      const name = cleanText(r.employeeName);
      if (!id && !name) return;
      const score = numOrNull(r.finalScore);
      const ts = normalizeTestStatus(r.testStatus);
      const dt = parseDateAny(r.assessmentDate);
      const iso = dt ? isoDate(dt) : '';
      const progRaw = numOrNull(r.progress);
      const hasPercentSign = /%/.test(String(r.progress == null ? '' : r.progress));
      const progress = progRaw == null ? 0 : ((hasPercentSign || progRaw > 1) ? progRaw / 100 : progRaw);
      const passKey = normalizePass(r.passStatus, score != null);
      const assessed = ts.key !== 'belum' || score != null || !!iso;
      const note = cleanText(r.executiveNote);
      const rec = cleanText(r.recommendation);
      const unitMatch = (rec + ' ' + note).match(/(\d+)\s*\/\s*(\d+)\s*(?:total\s*)?unit/i);
      const itemMatch = (note + ' ' + cleanText(r.testStatus)).match(/(\d+)\s*\/\s*(\d+)\s*butir/i);
      const mentorAvg = numOrNull(r.mentorAverage);
      rows.push({
        idx,
        id: id || '—',
        name: name || '—',
        position: cleanText(r.position) || '—',
        program: normalizeProgram(r.position),
        department: cleanText(r.department) || '—',
        section: cleanText(r.section) || 'Belum Ditentukan',
        location: cleanText(r.testLocation) || '—',
        statusKey: ts.key,
        statusLabel: ts.label,
        iso,
        weekKey: dt ? isoDate(mondayOf(dt)) : '',
        monthKey: dt ? `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}` : '',
        trainer: cleanText(r.trainerName) || '',
        progress: Math.max(0, Math.min(1, progress)),
        score,
        passKey,
        passLabel: PASS_META[passKey].label,
        grade: cleanText(r.currentGrade) || '—',
        recommendation: rec,
        note,
        attendance: countOrZero(r.attendanceCount),
        logbook: countOrZero(r.logbookCount),
        mentor: {
          discipline: numOrNull(r.disciplineScore),
          initiative: numOrNull(r.initiativeScore),
          understanding: numOrNull(r.understandingScore),
          safety: numOrNull(r.safetyScore),
          avg: mentorAvg
        },
        hasMentor: mentorAvg != null,
        itemsDone: ts.itemsDone != null ? ts.itemsDone : (itemMatch ? +itemMatch[1] : null),
        itemsTotal: ts.itemsTotal != null ? ts.itemsTotal : (itemMatch ? +itemMatch[2] : null),
        unitsPassed: unitMatch ? +unitMatch[1] : null,
        unitsTotal: unitMatch ? +unitMatch[2] : null,
        assessed,
        state: !assessed ? 'belum' : (ts.key === 'proses' ? 'proses' : 'selesai')
      });
    });
    PARSE_CACHE.ref = list;
    PARSE_CACHE.len = list.length;
    PARSE_CACHE.rows = rows;
    return rows;
  }

  // -----------------------------------------------------------------------
  // 2. MODEL AGREGASI
  // -----------------------------------------------------------------------
  function collectPeriods(rows) {
    const weeks = new Set(), months = new Set(), years = new Set();
    rows.forEach(r => {
      if (!r.iso) return;
      weeks.add(r.weekKey);
      months.add(r.monthKey);
      years.add(r.monthKey.slice(0, 4));
    });
    const now = new Date();
    if (!weeks.size) weeks.add(isoDate(mondayOf(now)));
    if (!months.size) months.add(`${now.getFullYear()}-${pad2(now.getMonth() + 1)}`);
    if (!years.size) years.add(String(now.getFullYear()));
    const desc = s => Array.from(s).sort().reverse();
    return { weeks: desc(weeks), months: desc(months), years: desc(years) };
  }

  function baseRowsForYear(data) {
    const yr = activeYear();
    const all = parseRows(data);
    return all.filter(r => !r.iso || !yr || r.monthKey.slice(0, 4) === yr);
  }

  function groupStats(rows, keyFn, labelFn) {
    const map = new Map();
    rows.forEach(r => {
      const k = keyFn(r);
      if (!map.has(k)) map.set(k, { key: k, label: labelFn ? labelFn(r) : k, rows: [] });
      map.get(k).rows.push(r);
    });
    return Array.from(map.values()).map(g => {
      const assessed = g.rows.filter(r => r.assessed);
      const scores = assessed.map(r => r.score).filter(v => v != null);
      return {
        key: g.key,
        label: g.label,
        total: g.rows.length,
        belum: g.rows.filter(r => !r.assessed).length,
        assessed: assessed.length,
        lulus: g.rows.filter(r => r.passKey === 'lulus').length,
        pembinaan: g.rows.filter(r => r.passKey === 'pembinaan').length,
        avgScore: avg(scores),
        avgProgress: avg(assessed.map(r => r.progress * 100)),
        avgLogbook: avg(g.rows.map(r => r.logbook)),
        avgAttendance: avg(g.rows.map(r => r.attendance)),
        rows: g.rows
      };
    });
  }

  function buildTrend(rows, mode, period) {
    const dated = rows.filter(r => r.iso);
    const mk = (key, label, fullLabel) => ({ key, label, fullLabel, lulus: 0, pembinaan: 0, lainnya: 0, total: 0 });
    const push = (b, r) => {
      b.total++;
      if (r.passKey === 'lulus') b.lulus++;
      else if (r.passKey === 'pembinaan') b.pembinaan++;
      else b.lainnya++;
    };
    let buckets = [];
    let granularity = 'bulan';
    if (mode === 'week' && /^\d{4}-\d{2}-\d{2}$/.test(period)) {
      granularity = 'hari';
      const [y, m, d] = period.split('-').map(Number);
      for (let i = 0; i < 7; i++) {
        const dt = new Date(y, m - 1, d + i);
        buckets.push(mk(isoDate(dt), `${DAY_SHORT[i]} ${dt.getDate()}`, `${DAY_SHORT[i]}, ${fmtDateShort(isoDate(dt))}`));
      }
      dated.forEach(r => { const b = buckets.find(x => x.key === r.iso); if (b) push(b, r); });
    } else if (mode === 'month' && /^\d{4}-\d{2}$/.test(period)) {
      granularity = 'minggu';
      const [y, m] = period.split('-').map(Number);
      const first = new Date(y, m - 1, 1), last = new Date(y, m, 0);
      let cur = mondayOf(first);
      while (cur <= last) {
        const wkEnd = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 6);
        const a = cur < first ? first : cur, b = wkEnd > last ? last : wkEnd;
        buckets.push(mk(isoDate(cur), `${a.getDate()}–${b.getDate()} ${MON_SHORT[m - 1]}`, `Minggu ${fmtWeekLabel(isoDate(cur))}`));
        cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 7);
      }
      dated.forEach(r => { const b = buckets.find(x => x.key === r.weekKey); if (b) push(b, r); });
    } else if (mode === 'year' && /^\d{4}$/.test(period)) {
      granularity = 'bulan';
      for (let i = 0; i < 12; i++) {
        buckets.push(mk(`${period}-${pad2(i + 1)}`, MON_SHORT[i], `${MON_NAMES[i]} ${period}`));
      }
      dated.forEach(r => { const b = buckets.find(x => x.key === r.monthKey); if (b) push(b, r); });
    } else {
      const months = Array.from(new Set(dated.map(r => r.monthKey))).sort();
      if (months.length >= 2) {
        granularity = 'bulan';
        buckets = months.slice(-12).map(k => {
          const [y, m] = k.split('-').map(Number);
          return mk(k, `${MON_SHORT[m - 1]} ${String(y).slice(2)}`, fmtMonthLabel(k));
        });
        dated.forEach(r => { const b = buckets.find(x => x.key === r.monthKey); if (b) push(b, r); });
      } else {
        granularity = 'minggu';
        const weeks = Array.from(new Set(dated.map(r => r.weekKey))).sort().slice(-12);
        buckets = weeks.map(k => {
          const p = k.split('-').map(Number);
          return mk(k, `${p[2]} ${MON_SHORT[p[1] - 1]}`, `Minggu ${fmtWeekLabel(k)}`);
        });
        dated.forEach(r => { const b = buckets.find(x => x.key === r.weekKey); if (b) push(b, r); });
      }
    }
    return { buckets, granularity };
  }

  function emptyPlaceholderModel(mode, period) {
    return {
      mode, period, periods: [], periodLabel: periodLabelText(mode, period), hasSheet: false,
      rows: [], totals: { total: 0, assessed: 0, belum: 0, proses: 0, lulus: 0, pembinaan: 0, verdict: 0 },
      byProgram: [], bySection: [], byTrainer: [], scoreBands: [], trend: { buckets: [], granularity: 'bulan' },
      weeklyTimeline: null,
      mentor: { n: 0, dims: [] }, programOptions: [], sectionOptions: [], trainerOptions: [], queue: 0, filters: {}
    };
  }

  function buildMekanikalModel(data, o) {
    o = o || {};
    const mode = ['week', 'month', 'year', 'all'].includes(o.mode) ? o.mode : 'all';
    const base = baseRowsForYear(data);
    const sheetRows = parseRows(data);
    if (!sheetRows.length) {
      const m0 = emptyPlaceholderModel(mode, '');
      const pp = collectPeriods([]);
      m0.periods = mode === 'week' ? pp.weeks : mode === 'month' ? pp.months : mode === 'year' ? pp.years : [];
      m0.period = m0.periods[0] || '';
      m0.periodLabel = periodLabelText(mode, m0.period);
      return m0;
    }
    const pp = collectPeriods(base);
    const periods = mode === 'week' ? pp.weeks : mode === 'month' ? pp.months : mode === 'year' ? pp.years : [];
    let period = String(o.period || '');
    if (mode !== 'all' && !o.strict && !periods.includes(period)) period = periods[0] || '';

    const f = {
      program: o.program || 'ALL',
      section: o.section || 'ALL',
      pass: o.pass || 'ALL',
      trainer: o.trainer || 'ALL',
      search: String(o.search || '').trim().toLowerCase()
    };
    const passLocal = r => {
      if (f.program !== 'ALL' && r.program !== f.program) return false;
      if (f.section !== 'ALL' && r.section !== f.section) return false;
      if (f.pass !== 'ALL' && r.passKey !== f.pass) return false;
      if (f.trainer !== 'ALL' && r.trainer !== f.trainer) return false;
      if (f.search) {
        const hay = `${r.id} ${r.name} ${r.program} ${r.position} ${r.section} ${r.trainer} ${r.grade} ${r.passLabel} ${r.statusLabel}`.toLowerCase();
        if (hay.indexOf(f.search) === -1) return false;
      }
      return true;
    };
    const filteredBase = base.filter(passLocal);
    const scoped = filteredBase.filter(r => (mode === 'all' ? true : inPeriod(r, mode, period)));
    const queue = filteredBase.filter(r => !r.assessed).length;

    const assessedRows = scoped.filter(r => r.assessed);
    const scores = assessedRows.map(r => r.score).filter(v => v != null);
    const lulus = scoped.filter(r => r.passKey === 'lulus').length;
    const pembinaan = scoped.filter(r => r.passKey === 'pembinaan').length;
    const totals = {
      total: scoped.length,
      assessed: assessedRows.length,
      belum: scoped.filter(r => !r.assessed).length,
      proses: scoped.filter(r => r.state === 'proses').length,
      lulus,
      pembinaan,
      verdict: lulus + pembinaan,
      coverage: calcPct(assessedRows.length, scoped.length),
      passRate: calcPct(lulus, lulus + pembinaan),
      avgScore: avg(scores),
      medianScore: median(scores),
      minScore: scores.length ? Math.min(...scores) : null,
      maxScore: scores.length ? Math.max(...scores) : null,
      avgProgress: avg(assessedRows.map(r => r.progress * 100)),
      avgLogbook: avg(scoped.map(r => r.logbook)),
      avgAttendance: avg(scoped.map(r => r.attendance)),
      totalLogbook: scoped.reduce((a, r) => a + r.logbook, 0),
      programs: new Set(scoped.map(r => r.program)).size,
      jtTotal: scoped.filter(r => r.program === 'Junior Technician').length,
      ojtTotal: scoped.filter(r => /^OJT/i.test(r.program)).length
    };

    const byProgram = groupStats(scoped, r => r.program).sort((a, b) => programOrder(a.label) - programOrder(b.label) || a.label.localeCompare(b.label));
    const bySection = groupStats(scoped, r => r.section).sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));
    const byTrainer = groupStats(assessedRows.filter(r => r.trainer), r => r.trainer).map(g => {
      const dates = g.rows.map(r => r.iso).filter(Boolean).sort();
      return Object.assign(g, { lastDate: dates.length ? dates[dates.length - 1] : '' });
    }).sort((a, b) => b.assessed - a.assessed || a.label.localeCompare(b.label));

    const bandDefs = [
      { key: 'lt60', label: '< 60', color: CLR.undone, test: v => v < 60 },
      { key: '60', label: '60 – 69', color: '#D97706', test: v => v >= 60 && v < 70 },
      { key: '70', label: '70 – 79', color: '#65A30D', test: v => v >= 70 && v < 80 },
      { key: '80', label: '≥ 80', color: CLR.done, test: v => v >= 80 }
    ];
    const scoreBands = bandDefs.map(b => ({ key: b.key, label: b.label, color: b.color, count: scores.filter(b.test).length }));

    const mentorRows = scoped.filter(r => r.hasMentor);
    const dimAvg = fn => avg(mentorRows.map(fn).filter(v => v != null));
    const mentor = {
      n: mentorRows.length,
      dims: [
        { key: 'discipline', label: 'Kedisiplinan', value: dimAvg(r => r.mentor.discipline) },
        { key: 'initiative', label: 'Inisiatif', value: dimAvg(r => r.mentor.initiative) },
        { key: 'understanding', label: 'Pemahaman', value: dimAvg(r => r.mentor.understanding) },
        { key: 'safety', label: 'Safety', value: dimAvg(r => r.mentor.safety) },
        { key: 'avg', label: 'Rata-rata Mentor', value: dimAvg(r => r.mentor.avg) }
      ]
    };

    const uniq = fn => Array.from(new Set(base.map(fn).filter(Boolean)));
    const programOptions = uniq(r => r.program).sort((a, b) => programOrder(a) - programOrder(b) || a.localeCompare(b));
    const sectionOptions = uniq(r => r.section).sort((a, b) => a.localeCompare(b));
    const trainerOptions = uniq(r => r.trainer).sort((a, b) => a.localeCompare(b));

    let weeklyTimeline = null;
    let dailyTimeline = null;
    const wtYearFilter = (mode === 'year' && /^\d{4}$/.test(period)) ? period : activeYear();
    const datedMek = filteredBase.filter(r => r.iso);
    if (typeof window !== 'undefined' && window.LndWeeklyTimeline) {
      weeklyTimeline = window.LndWeeklyTimeline.buildCountTimeline({
        items: datedMek,
        getDate: r => parseDateAny(r.iso),
        getValues: () => [1],
        series: [
          { key: 'total', label: 'Jumlah Peserta Diases', color: '#1D3B2F' }
        ],
        unitLabel: 'peserta',
        showPct: false,
        yearFilter: wtYearFilter,
        highlight: { mode, period }
      });
    }
    if (typeof window !== 'undefined' && window.LndDailyTimeline) {
      const dtFocusMonth = (mode === 'month' && /^\d{4}-\d{2}$/.test(period))
        ? period
        : ((mode === 'week' && /^\d{4}-\d{2}-\d{2}$/.test(period)) ? period.slice(0, 7) : '');
      dailyTimeline = window.LndDailyTimeline.build({
        items: datedMek,
        getDate: r => parseDateAny(r.iso),
        getCount: () => 1,
        getDone: r => r.passKey === 'lulus' ? 1 : 0,
        getUndone: r => r.passKey === 'lulus' ? 0 : 1,
        getTopic: r => [r.program || 'Mekanikal', r.section || ''].filter(Boolean).join(' — '),
        getTrainer: r => r.trainer || '',
        getSource: () => 'Mekanikal',
        getSessionKey: r => `${String(r.program || '').toLowerCase()}|${String(r.section || '').toLowerCase()}|${String(r.trainer || '').toLowerCase()}`,
        yearFilter: wtYearFilter,
        focusMonth: dtFocusMonth,
        unitLabel: 'peserta',
        splitDoneUndone: true
      });
    }

    return {
      mode, period, periods,
      periodLabel: periodLabelText(mode, period),
      hasSheet: true,
      filters: f,
      rows: scoped,
      totals,
      queue,
      byProgram, bySection, byTrainer, scoreBands,
      trend: buildTrend(filteredBase, mode, period),
      weeklyTimeline,
      dailyTimeline,
      mentor,
      programOptions, sectionOptions, trainerOptions,
      generatedAt: new Date()
    };
  }

  // -----------------------------------------------------------------------
  // 3. KOMPONEN GRAFIK (dipakai bersama oleh halaman Mekanikal & Laporan)
  // -----------------------------------------------------------------------
  const EMPTY_HTML = '<p class="py-8 text-center text-xs text-[#6B7280]">Belum ada data pada periode &amp; filter ini.</p>';

  function svgTrend(buckets, ariaLabel) {
    if (!buckets || !buckets.length || buckets.every(b => b.total === 0)) return EMPTY_HTML;
    const maxVal = Math.max(...buckets.map(b => b.total), 1);
    const step = maxVal <= 6 ? 1 : maxVal <= 12 ? 2 : maxVal <= 30 ? 5 : maxVal <= 80 ? 10 : 25;
    const yMax = Math.max(step * 2, Math.ceil((maxVal * 1.2) / step) * step);
    const W = 700, H = 230, ml = 38, mr = 14, mt = 24, mb = 32;
    const iw = W - ml - mr, ih = H - mt - mb, baseY = mt + ih;
    const slotW = iw / buckets.length;
    const barW = Math.min(46, Math.max(14, slotW * 0.56));
    const yAt = v => mt + (1 - Math.max(0, Math.min(yMax, v)) / yMax) * ih;
    let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="${esc(ariaLabel || 'Tren asesmen mekanikal')}" xmlns="http://www.w3.org/2000/svg">`;
    for (let g = 0; g <= yMax; g += step) {
      const y = yAt(g).toFixed(1);
      svg += `<line x1="${ml}" x2="${W - mr}" y1="${y}" y2="${y}" stroke="${g === 0 ? '#BEB7AA' : CLR.grid}" stroke-width="${g === 0 ? '1.2' : '1'}"${g === 0 ? '' : ' stroke-dasharray="3 3"'}/>`;
      svg += `<text x="${ml - 7}" y="${y}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="10.5" fill="${CLR.mute}">${fmtInt(g)}</text>`;
    }
    buckets.forEach((b, i) => {
      const cx = ml + slotW * i + slotW / 2, x = cx - barW / 2;
      const tip = `${b.fullLabel}: ${fmtInt(b.total)} peserta diases · Lulus ${fmtInt(b.lulus)} · Perlu Pembinaan ${fmtInt(b.pembinaan)}${b.lainnya ? ' · Lainnya ' + fmtInt(b.lainnya) : ''}`;
      svg += `<g><title>${esc(tip)}</title>`;
      if (b.total === 0) {
        svg += `<rect x="${x.toFixed(1)}" y="${(baseY - 2).toFixed(1)}" width="${barW.toFixed(1)}" height="2" rx="1" fill="#E2DDD3"/>`;
      } else {
        let cursor = baseY;
        [['lulus', CLR.done], ['pembinaan', CLR.undone], ['lainnya', CLR.slate]].forEach(([k, color]) => {
          const v = b[k];
          if (!v) return;
          const h = Math.max(3, (v / yMax) * ih);
          cursor -= h;
          svg += `<rect x="${x.toFixed(1)}" y="${cursor.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${color}"/>`;
        });
        svg += `<text x="${cx.toFixed(1)}" y="${Math.max(12, cursor - 6).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="10.5" font-weight="600" fill="${CLR.ink}">${fmtInt(b.total)}</text>`;
      }
      svg += `<text x="${cx.toFixed(1)}" y="${(baseY + 16).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="10.5" fill="${CLR.ink}">${esc(b.label)}</text></g>`;
    });
    return svg + '</svg>';
  }

  function svgDonut(items, o) {
    o = o || {};
    const total = items.reduce((a, b) => a + b.value, 0);
    if (!total) return EMPTY_HTML;
    const size = o.size || 170, c = size / 2, r = size * 0.36, sw = size * 0.17, C = 2 * Math.PI * r;
    let off = 0, segs = '';
    items.forEach(it => {
      if (it.value <= 0) return;
      const len = C * it.value / total;
      segs += `<circle cx="${c}" cy="${c}" r="${r.toFixed(2)}" fill="none" stroke="${it.color}" stroke-width="${sw.toFixed(2)}" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 ${c} ${c})"><title>${esc(it.label)}: ${fmtInt(it.value)} (${(it.value / total * 100).toFixed(1)}%)</title></circle>`;
      off += len;
    });
    const big = o.centerBig != null ? o.centerBig : fmtInt(total);
    return `<svg viewBox="0 0 ${size} ${size}" style="width:${o.px || 150}px;height:${o.px || 150}px;display:block;margin:0 auto" role="img" aria-label="${esc(o.ariaLabel || 'Diagram donat')}" xmlns="http://www.w3.org/2000/svg">
      <circle cx="${c}" cy="${c}" r="${r.toFixed(2)}" fill="none" stroke="#F1EFEA" stroke-width="${sw.toFixed(2)}"/>${segs}
      <text x="${c}" y="${c - 2}" text-anchor="middle" font-family="${FONT_FAM}" font-size="${(size * 0.17).toFixed(1)}" font-weight="700" fill="${CLR.dark}">${esc(big)}</text>
      <text x="${c}" y="${c + size * 0.11}" text-anchor="middle" font-family="${FONT_FAM}" font-size="${(size * 0.07).toFixed(1)}" fill="${CLR.mute}">${esc(o.centerSmall || 'peserta')}</text></svg>`;
  }

  function legendHtml(items, total) {
    return `<div style="display:flex;flex-wrap:wrap;gap:6px 14px;justify-content:center;margin-top:6px">${items.map(it => `<span style="display:inline-flex;align-items:center;gap:5px;font-size:11px;color:#374151"><span style="width:9px;height:9px;border-radius:2px;background:${it.color};display:inline-block"></span>${esc(it.label)} <b style="font-variant-numeric:tabular-nums">${fmtInt(it.value)}</b>${total > 0 ? `<span style="color:#9CA3AF">(${(it.value / total * 100).toFixed(0)}%)</span>` : ''}</span>`).join('')}</div>`;
  }

  // Batang horizontal berbasis HTML (responsif, ikut tercetak di PDF)
  function hbars(rows, o) {
    o = o || {};
    if (!rows || !rows.length) return EMPTY_HTML;
    const labelW = o.labelW || 150;
    const pctScale = o.scale === 'pct';
    const maxTotal = o.max || Math.max(...rows.map(r => r.segs.reduce((a, s) => a + s.v, 0)), 1);
    return `<div style="display:flex;flex-direction:column;gap:${o.gap == null ? 7 : o.gap}px">${rows.map(r => {
      const tot = r.segs.reduce((a, s) => a + s.v, 0);
      const denom = pctScale ? (tot || 1) : maxTotal;
      const segHtml = r.segs.filter(s => s.v > 0).map(s => `<div title="${esc(s.title || '')}" style="width:${(s.v / denom * 100).toFixed(2)}%;background:${s.color};min-width:2px"></div>`).join('');
      return `<div style="display:grid;grid-template-columns:${labelW}px minmax(0,1fr) auto;align-items:center;gap:8px">
        <div style="min-width:0"><div title="${esc(r.label)}" style="font-size:${o.fs || 11.5}px;font-weight:600;color:#1F2937;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.label)}</div>${r.sub ? `<div style="font-size:${(o.fs || 11.5) - 1.5}px;color:#6B7280;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.sub)}</div>` : ''}</div>
        <div style="height:${o.barH || 14}px;background:#F1EFEA;border-radius:3px;overflow:hidden;display:flex">${segHtml}</div>
        <div style="font-size:${o.fs || 11.5}px;font-weight:600;color:#1F2937;font-variant-numeric:tabular-nums;white-space:nowrap;text-align:right;min-width:${o.rightW || 64}px">${r.right || ''}</div>
      </div>`;
    }).join('')}</div>`;
  }

  function svgBands(bands) {
    const total = bands.reduce((a, b) => a + b.count, 0);
    if (!total) return '<p class="py-8 text-center text-xs text-[#6B7280]">Belum ada skor akhir pada periode &amp; filter ini.</p>';
    const W = 420, H = 200, ml = 30, mr = 10, mt = 24, mb = 30;
    const iw = W - ml - mr, ih = H - mt - mb, baseY = mt + ih;
    const maxV = Math.max(...bands.map(b => b.count), 1);
    const step = maxV <= 6 ? 1 : maxV <= 12 ? 2 : 5;
    const yMax = Math.max(step * 2, Math.ceil((maxV * 1.2) / step) * step);
    const slot = iw / bands.length, bw = Math.min(56, slot * 0.58);
    const yAt = v => mt + (1 - v / yMax) * ih;
    let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="Sebaran skor akhir asesmen mekanikal" xmlns="http://www.w3.org/2000/svg">`;
    for (let g = 0; g <= yMax; g += step) {
      const y = yAt(g).toFixed(1);
      svg += `<line x1="${ml}" x2="${W - mr}" y1="${y}" y2="${y}" stroke="${g === 0 ? '#BEB7AA' : CLR.grid}"${g === 0 ? '' : ' stroke-dasharray="3 3"'}/>`;
      svg += `<text x="${ml - 6}" y="${y}" text-anchor="end" dominant-baseline="central" font-family="${FONT_FAM}" font-size="10" fill="${CLR.mute}">${g}</text>`;
    }
    bands.forEach((b, i) => {
      const cx = ml + slot * i + slot / 2, h = (b.count / yMax) * ih, y = baseY - h;
      svg += `<g><title>Skor ${esc(b.label)}: ${fmtInt(b.count)} peserta (${(b.count / total * 100).toFixed(1)}%)</title>`;
      svg += b.count > 0
        ? `<rect x="${(cx - bw / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(2, h).toFixed(1)}" rx="2.5" fill="${b.color}"/><text x="${cx.toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="11" font-weight="700" fill="${CLR.ink}">${fmtInt(b.count)}</text>`
        : `<rect x="${(cx - bw / 2).toFixed(1)}" y="${(baseY - 2).toFixed(1)}" width="${bw.toFixed(1)}" height="2" rx="1" fill="#E2DDD3"/>`;
      svg += `<text x="${cx.toFixed(1)}" y="${(baseY + 17).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAM}" font-size="11" fill="${CLR.ink}">${esc(b.label)}</text></g>`;
    });
    return svg + '</svg>';
  }

  function passPill(key, label) {
    const m = {
      lulus: 'background:#ECFDF5;color:#065F46;border:1px solid #BBF7D0',
      pembinaan: 'background:#FEF2F2;color:#991B1B;border:1px solid #FECACA',
      belum: 'background:#F1F5F9;color:#475569;border:1px solid #CBD5E1'
    }[key] || 'background:#F1F5F9;color:#475569;border:1px solid #CBD5E1';
    return `<span style="${m};display:inline-flex;padding:1.5px 7px;border-radius:3px;font-size:10.5px;font-weight:600;white-space:nowrap">${esc(label || PASS_META[key].label)}</span>`;
  }
  function scoreChip(v) {
    if (v == null) return '<span class="text-[#9CA3AF]">—</span>';
    const color = v >= 80 ? CLR.done : v >= 70 ? '#4D7C0F' : v >= 60 ? '#B45309' : CLR.undone;
    return `<span style="color:${color};font-weight:700;font-variant-numeric:tabular-nums">${v.toFixed(1)}</span>`;
  }
  function progressBar(p) {
    const pct = Math.round(p * 100);
    return `<div style="display:flex;align-items:center;gap:6px;min-width:84px"><div style="flex:1;height:6px;background:#EFECE6;border-radius:3px;overflow:hidden"><div style="width:${pct}%;height:100%;background:${pct >= 60 ? CLR.done : pct >= 25 ? CLR.gold : '#CBD5E1'}"></div></div><span style="font-size:10.5px;font-variant-numeric:tabular-nums;color:#4B5563;min-width:28px;text-align:right">${pct}%</span></div>`;
  }
  function mentorBars(mentor, o) {
    o = o || {};
    if (!mentor || !mentor.n) return '<p class="py-6 text-center text-xs text-[#6B7280]">Belum ada penilaian mentor pada periode &amp; filter ini.</p>';
    const rows = mentor.dims.map(d => ({
      label: d.label,
      segs: [{ v: d.value || 0, color: d.key === 'avg' ? CLR.gold : CLR.primary, title: `${d.label}: ${d.value != null ? d.value.toFixed(2) : '—'}` }],
      right: d.value != null ? `${d.value.toFixed(2)} / 4` : '—'
    }));
    return hbars(rows, { max: 4, labelW: o.labelW || 120, rightW: 58, barH: 12, fs: o.fs });
  }

  // -----------------------------------------------------------------------
  // 4. RENDER PANEL MEKANIKAL
  // -----------------------------------------------------------------------
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const setHtml = (id, v) => { const el = document.getElementById(id); if (el) el.innerHTML = v; };

  function currentModel(data) {
    return buildMekanikalModel(data || window.EXCEL_DATA || {}, MEK_STATE);
  }

  const SORTERS = {
    name: r => r.name.toLowerCase(),
    program: r => programOrder(r.program) * 10 + 0 + r.program.toLowerCase().charCodeAt(0) / 1000,
    section: r => r.section.toLowerCase(),
    pass: r => ({ lulus: 0, pembinaan: 1, belum: 2 }[r.passKey]),
    date: r => r.iso || null,
    score: r => (r.score == null ? null : r.score),
    progress: r => r.progress,
    logbook: r => r.logbook,
    trainer: r => (r.trainer ? r.trainer.toLowerCase() : null)
  };
  function sortedRows(rows) {
    const fn = SORTERS[MEK_STATE.sortKey] || SORTERS.date;
    const dir = MEK_STATE.sortDir === 'asc' ? 1 : -1;
    return rows.slice().sort((a, b) => {
      const va = fn(a), vb = fn(b);
      if (va == null && vb == null) return a.name.localeCompare(b.name);
      if (va == null) return 1;
      if (vb == null) return -1;
      if (va < vb) return -1 * dir;
      if (va > vb) return 1 * dir;
      return a.name.localeCompare(b.name);
    });
  }

  function kpiCard(accent, label, val, sub, foot, badge) {
    return `<div class="esc-tile" style="border-left-color:${accent}">
      <div>
        <div class="esc-tile-head"><span class="esc-tile-label">${esc(label)}</span>${badge ? `<span class="esc-tile-badge">${esc(badge)}</span>` : ''}</div>
        <div class="esc-tile-val">${esc(val)}</div>
        <div class="esc-tile-sub">${esc(sub)}</div>
      </div>
      <div class="esc-tile-detail" title="${esc(foot)}">${esc(foot)}</div>
    </div>`;
  }

  function buildKpis(model) {
    const t = model.totals;
    const mAvg = model.mentor.dims.find(d => d.key === 'avg');
    return [
      kpiCard(CLR.gold, 'PESERTA ASESMEN MEKANIKAL', `${fmtInt(t.total)} Peserta`, `Junior Technician ${fmtInt(t.jtTotal)} · OJT CDP ${fmtInt(t.ojtTotal)}`, `${fmtInt(model.byProgram.length)} program · ${fmtInt(model.bySection.length)} section`, model.periodLabel.length > 22 ? '' : model.periodLabel),
      kpiCard(CLR.primary, 'COVERAGE ASESMEN', t.total ? `${t.coverage.toFixed(1)}%` : '—', `${fmtInt(t.assessed)} dari ${fmtInt(t.total)} peserta sudah diases`, `Antrian belum uji: ${fmtInt(model.queue)} peserta (seluruh periode)`, ''),
      kpiCard(CLR.done, 'KELULUSAN', `${fmtInt(t.lulus)} Lulus`, t.verdict ? `Tingkat lulus ${t.passRate.toFixed(1)}% dari ${fmtInt(t.verdict)} yang sudah dinilai` : 'Belum ada peserta dengan hasil akhir', `Perlu Pembinaan: ${fmtInt(t.pembinaan)} peserta`, t.verdict ? `${t.passRate.toFixed(0)}%` : ''),
      kpiCard(CLR.blue, 'RATA-RATA SKOR AKHIR', t.avgScore != null ? t.avgScore.toFixed(1) : '—', t.avgScore != null ? `Median ${t.medianScore.toFixed(1)} · Min ${t.minScore.toFixed(1)} – Maks ${t.maxScore.toFixed(1)}` : 'Belum ada skor akhir', `Skor ≥ 80: ${fmtInt((model.scoreBands.find(b => b.key === '80') || { count: 0 }).count)} peserta · < 60: ${fmtInt((model.scoreBands.find(b => b.key === 'lt60') || { count: 0 }).count)} peserta`, ''),
      kpiCard(CLR.goldDeep, 'PROGRES ASESMEN & AKTIVITAS', t.avgProgress != null ? `${t.avgProgress.toFixed(1)}%` : '—', 'Rata-rata progres butir kompetensi (peserta diases)', `Kehadiran rata-rata ${t.avgAttendance != null ? fmtDec(t.avgAttendance, 1) : '—'} · Logbook rata-rata ${t.avgLogbook != null ? fmtDec(t.avgLogbook, 1) : '—'}`, ''),
      kpiCard('#7C3AED', 'NILAI MENTOR', mAvg && mAvg.value != null ? mAvg.value.toFixed(2) : '—', model.mentor.n ? `${fmtInt(model.mentor.n)} peserta sudah dinilai mentor (skala 1–4)` : 'Belum ada penilaian mentor', model.mentor.n ? model.mentor.dims.filter(d => d.key !== 'avg').map(d => `${d.label} ${d.value != null ? d.value.toFixed(2) : '—'}`).join(' · ') : 'Kedisiplinan · Inisiatif · Pemahaman · Safety', '')
    ].join('');
  }

  function buildInsights(model) {
    const t = model.totals, out = [];
    if (!t.total) return out;
    if (model.queue > 0) {
      const topQ = model.byProgram.slice().sort((a, b) => b.belum - a.belum)[0];
      out.push({ tone: 'warn', text: `${fmtInt(model.queue)} peserta belum menjalani asesmen${topQ && topQ.belum ? ` — terbanyak pada ${topQ.label} (${fmtInt(topQ.belum)})` : ''}.` });
    }
    if (t.verdict > 0) {
      out.push({ tone: t.passRate >= 50 ? 'good' : 'bad', text: `Tingkat kelulusan ${t.passRate.toFixed(1)}%: ${fmtInt(t.lulus)} lulus dan ${fmtInt(t.pembinaan)} perlu pembinaan dari ${fmtInt(t.verdict)} peserta yang sudah memiliki hasil.` });
    }
    const weak = model.byProgram.filter(p => p.assessed > 0).sort((a, b) => calcPct(a.lulus, a.lulus + a.pembinaan) - calcPct(b.lulus, b.lulus + b.pembinaan))[0];
    if (weak && weak.lulus + weak.pembinaan > 0 && model.byProgram.length > 1) {
      out.push({ tone: 'info', text: `Kelulusan terendah ada di ${weak.label}: ${fmtPct(calcPct(weak.lulus, weak.lulus + weak.pembinaan))} (${fmtInt(weak.lulus)} lulus / ${fmtInt(weak.pembinaan)} pembinaan).` });
    }
    const low = model.rows.filter(r => r.score != null && r.score < 60).length;
    if (low > 0) out.push({ tone: 'bad', text: `${fmtInt(low)} peserta memiliki skor akhir di bawah 60 dan perlu prioritas pembinaan.` });
    return out;
  }
  function insightsHtml(list) {
    if (!list.length) return '';
    const tone = {
      good: 'background:#ECFDF5;border-color:#BBF7D0;color:#065F46', bad: 'background:#FEF2F2;border-color:#FECACA;color:#991B1B',
      warn: 'background:#FFFBEB;border-color:#FDE68A;color:#92400E', info: 'background:#EFF6FF;border-color:#BFDBFE;color:#1E40AF'
    };
    return list.map(i => `<div style="${tone[i.tone] || tone.info};border:1px solid;border-radius:6px;padding:6px 10px;font-size:11.5px;line-height:1.35">${esc(i.text)}</div>`).join('');
  }

  function programBarsRows(model) {
    return model.byProgram.map(p => ({
      label: p.label,
      sub: `${fmtInt(p.total)} peserta · Skor rata-rata ${p.avgScore != null ? p.avgScore.toFixed(1) : '—'}`,
      segs: [
        { v: p.lulus, color: CLR.done, title: `Lulus ${p.lulus}` },
        { v: p.pembinaan, color: CLR.undone, title: `Perlu Pembinaan ${p.pembinaan}` },
        { v: p.belum, color: '#CBD5E1', title: `Belum Asesmen ${p.belum}` }
      ],
      right: `${fmtInt(p.lulus)} / ${fmtInt(p.pembinaan)} / ${fmtInt(p.belum)}`
    }));
  }
  function sectionBarsRows(model) {
    return model.bySection.map(p => ({
      label: p.label,
      sub: p.avgScore != null ? `Skor rata-rata ${p.avgScore.toFixed(1)}` : 'Belum ada skor',
      segs: [
        { v: p.lulus, color: CLR.done, title: `Lulus ${p.lulus}` },
        { v: p.pembinaan, color: CLR.undone, title: `Perlu Pembinaan ${p.pembinaan}` },
        { v: p.belum, color: '#CBD5E1', title: `Belum Asesmen ${p.belum}` }
      ],
      right: `${fmtInt(p.total)} org`
    }));
  }
  function trainerBarsRows(model) {
    return model.byTrainer.map(p => ({
      label: p.label,
      sub: `Skor rata-rata ${p.avgScore != null ? p.avgScore.toFixed(1) : '—'}${p.lastDate ? ' · terakhir ' + fmtDateShort(p.lastDate) : ''}`,
      segs: [
        { v: p.lulus, color: CLR.done, title: `Lulus ${p.lulus}` },
        { v: p.pembinaan, color: CLR.undone, title: `Perlu Pembinaan ${p.pembinaan}` },
        { v: Math.max(0, p.assessed - p.lulus - p.pembinaan), color: CLR.slate, title: 'Lainnya' }
      ],
      right: `${fmtInt(p.assessed)} diases`
    }));
  }
  function activityBarsRows(model) {
    const maxLog = Math.max(...model.byProgram.map(p => p.avgLogbook || 0), 1);
    return model.byProgram.map(p => ({
      label: p.label,
      sub: `Kehadiran rata-rata ${p.avgAttendance != null ? fmtDec(p.avgAttendance, 1) : '—'}`,
      segs: [{ v: p.avgLogbook || 0, color: CLR.gold, title: `Logbook rata-rata ${fmtDec(p.avgLogbook || 0, 1)}` }],
      right: `${fmtDec(p.avgLogbook || 0, 1)} logbook`
    })).map(r => Object.assign(r, { _max: maxLog }));
  }

  function renderMekTable(model) {
    const tbody = document.getElementById('mek-table-body');
    if (!tbody) return;
    const rows = sortedRows(model.rows);
    const total = rows.length;
    const pages = Math.max(1, Math.ceil(total / MEK_STATE.pageSize));
    if (MEK_STATE.page > pages) MEK_STATE.page = pages;
    if (MEK_STATE.page < 1) MEK_STATE.page = 1;
    const start = (MEK_STATE.page - 1) * MEK_STATE.pageSize;
    const slice = rows.slice(start, start + MEK_STATE.pageSize);
    setTxt('mek-table-count', `${fmtInt(total)} peserta`);
    tbody.innerHTML = slice.length ? slice.map((r, i) => `<tr class="hover:bg-surface-container-low cursor-pointer" onclick="openMekanikalDetail(${r.idx})" title="Klik untuk melihat detail & catatan eksekutif">
      <td class="py-2 px-2 text-center text-on-surface-variant tabular-nums">${start + i + 1}</td>
      <td class="py-2 px-2.5"><div class="font-semibold text-on-surface">${esc(r.name)}</div><div class="text-[10.5px] text-on-surface-variant font-mono">${esc(r.id)}</div></td>
      <td class="py-2 px-2.5"><div class="font-medium">${esc(r.program)}</div><div class="text-[10.5px] text-on-surface-variant">Grade ${esc(r.grade)}</div></td>
      <td class="py-2 px-2.5">${esc(r.section)}</td>
      <td class="py-2 px-2.5"><div>${esc(r.statusLabel)}</div>${r.itemsDone != null && r.itemsTotal ? `<div class="text-[10.5px] text-on-surface-variant tabular-nums">${fmtInt(r.itemsDone)}/${fmtInt(r.itemsTotal)} butir</div>` : ''}</td>
      <td class="py-2 px-2.5 whitespace-nowrap tabular-nums">${r.iso ? fmtDateShort(r.iso) : '<span class="text-[#9CA3AF]">—</span>'}</td>
      <td class="py-2 px-2.5 whitespace-nowrap">${r.trainer ? esc(r.trainer) : '<span class="text-[#9CA3AF]">—</span>'}</td>
      <td class="py-2 px-2.5">${progressBar(r.progress)}</td>
      <td class="py-2 px-2 text-right">${scoreChip(r.score)}</td>
      <td class="py-2 px-2.5">${passPill(r.passKey, r.passLabel)}</td>
      <td class="py-2 px-2 text-right tabular-nums">${fmtInt(r.attendance)} / ${fmtInt(r.logbook)}</td>
      <td class="py-2 px-2.5 max-w-[320px]"><div class="truncate text-on-surface-variant" title="${esc(r.recommendation || r.note)}">${esc(r.recommendation || '—')}</div></td>
    </tr>`).join('') : '<tr><td colspan="12" class="py-8 text-center text-on-surface-variant">Tidak ada peserta pada periode &amp; filter terpilih.</td></tr>';
    setTxt('mek-pager-info', total ? `Menampilkan ${fmtInt(start + 1)}–${fmtInt(Math.min(total, start + MEK_STATE.pageSize))} dari ${fmtInt(total)} · Halaman ${MEK_STATE.page}/${pages}` : 'Tidak ada data');
    const prev = document.getElementById('mek-page-prev'), next = document.getElementById('mek-page-next');
    if (prev) prev.disabled = MEK_STATE.page <= 1;
    if (next) next.disabled = MEK_STATE.page >= pages;
    document.querySelectorAll('[data-mek-sort]').forEach(th => {
      const k = th.getAttribute('data-mek-sort');
      const ico = th.querySelector('.mek-sort-ico');
      if (ico) ico.textContent = k === MEK_STATE.sortKey ? (MEK_STATE.sortDir === 'asc' ? '▲' : '▼') : '';
    });
  }

  function renderMekanikalDashboard(data) {
    const panel = document.getElementById('panel-mekanikal');
    if (!panel) return;
    const model = currentModel(data);
    lastMekModel = model;
    const t = model.totals;

    // --- Sinkronkan kontrol ---
    document.querySelectorAll('[data-mek-mode]').forEach(btn => {
      const on = btn.getAttribute('data-mek-mode') === model.mode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    document.querySelectorAll('[data-mek-pass]').forEach(btn => {
      const on = btn.getAttribute('data-mek-pass') === MEK_STATE.pass;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    const pSel = document.getElementById('mek-period-select');
    if (pSel) {
      if (model.mode === 'all') {
        pSel.disabled = true;
        pSel.innerHTML = `<option value="">${esc(model.periodLabel)}</option>`;
      } else {
        pSel.disabled = !model.periods.length;
        pSel.innerHTML = model.periods.map(p => {
          const lbl = model.mode === 'week' ? fmtWeekLabel(p) : (model.mode === 'month' ? fmtMonthLabel(p) : 'Tahun ' + p);
          return `<option value="${esc(p)}"${p === model.period ? ' selected' : ''}>${esc(lbl)}</option>`;
        }).join('') || '<option value="">Belum ada data bertanggal</option>';
      }
    }
    const pIdx = model.periods.indexOf(model.period);
    const pPrev = document.getElementById('mek-prev-btn'), pNext = document.getElementById('mek-next-btn');
    if (pPrev) pPrev.disabled = model.mode === 'all' || pIdx === -1 || pIdx >= model.periods.length - 1;
    if (pNext) pNext.disabled = model.mode === 'all' || pIdx <= 0;

    const fillSel = (id, allLabel, opts, cur) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = `<option value="ALL">${esc(allLabel)}</option>` + opts.map(o => `<option value="${esc(o)}"${o === cur ? ' selected' : ''}>${esc(o)}</option>`).join('');
      el.value = cur;
    };
    fillSel('mek-program-select', 'Semua Program', model.programOptions, MEK_STATE.program);
    fillSel('mek-section-select', 'Semua Section', model.sectionOptions, MEK_STATE.section);
    fillSel('mek-trainer-select', 'Semua Trainer', model.trainerOptions, MEK_STATE.trainer);
    const searchEl = document.getElementById('mek-search-input');
    if (searchEl && searchEl.value !== MEK_STATE.search) searchEl.value = MEK_STATE.search;
    const hasLocal = MEK_STATE.program !== 'ALL' || MEK_STATE.section !== 'ALL' || MEK_STATE.pass !== 'ALL' || MEK_STATE.trainer !== 'ALL' || Boolean(MEK_STATE.search.trim());
    const resetBtn = document.getElementById('mek-reset-btn');
    if (resetBtn) resetBtn.classList.toggle('hidden', !hasLocal);

    setTxt('mek-status-pill', model.hasSheet ? `${fmtInt(t.total)} Peserta · ${model.periodLabel}` : 'Sheet mechanicalResult belum terbaca');

    if (!model.hasSheet) {
      setHtml('mek-kpi-grid', '<div class="esc-tile"><div class="esc-tile-label">Data belum tersedia</div><div class="esc-tile-sub">Tab <b>mechanicalResult</b> belum terbaca. Pastikan Apps Script versi terbaru sudah di-deploy dan tab tersebut ada di Spreadsheet.</div></div>');
    } else {
      setHtml('mek-kpi-grid', buildKpis(model));
    }
    setHtml('mek-insights', insightsHtml(buildInsights(model)));

    // --- Grafik ---
    setHtml('mek-trend-chart', svgTrend(model.trend.buckets, 'Tren asesmen mekanikal per ' + model.trend.granularity));
    setTxt('mek-trend-sub', `Jumlah peserta diases per ${model.trend.granularity} berdasarkan Tanggal Asesmen · ${model.periodLabel}`);

    if (window.LndWeeklyTimeline) {
      setHtml('mek-trend-weekly-chart', window.LndWeeklyTimeline.renderSvg(model.weeklyTimeline, {
        ariaLabel: 'Timeline Lengkap Asesmen Mekanikal Per Minggu (Minggu · Bulan · Tahun)',
        emptyText: 'Belum ada data asesmen mekanikal bertanggal untuk timeline mingguan.'
      }));
      setTxt('mek-trend-weekly-sub', window.LndWeeklyTimeline.summaryText(model.weeklyTimeline, { emptyText: 'Belum ada data asesmen mekanikal bertanggal.' }));
    }
    if (window.LndDailyTimeline && document.getElementById('mek-trend-daily-chart')) {
      window.LndDailyTimeline.renderInto('mek-trend-daily-chart', model.dailyTimeline, {
        title: 'Mekanikal — Peserta & Sesi Asesmen per Hari',
        emptyText: 'Belum ada data asesmen mekanikal harian bertanggal.'
      });
    }

    const donutItems = ['lulus', 'pembinaan', 'belum'].map(k => ({
      label: PASS_META[k].label, color: PASS_META[k].color,
      value: model.rows.filter(r => r.passKey === k).length
    }));
    setHtml('mek-status-donut', svgDonut(donutItems, { centerBig: fmtInt(t.total), centerSmall: 'peserta', px: 150, ariaLabel: 'Status kelulusan asesmen mekanikal' }) + (t.total ? legendHtml(donutItems, t.total) : ''));
    setTxt('mek-status-foot', t.verdict ? `Tingkat lulus ${t.passRate.toFixed(1)}% dari ${fmtInt(t.verdict)} peserta yang sudah memiliki hasil akhir.` : 'Belum ada peserta dengan hasil akhir.');

    setHtml('mek-program-bars', hbars(programBarsRows(model), { labelW: 150, rightW: 78, scale: 'pct' }));
    setHtml('mek-section-bars', hbars(sectionBarsRows(model), { labelW: 130, rightW: 54, scale: 'pct' }));
    setHtml('mek-score-chart', svgBands(model.scoreBands));
    setHtml('mek-trainer-bars', hbars(trainerBarsRows(model), { labelW: 160, rightW: 74 }));
    const act = activityBarsRows(model);
    setHtml('mek-activity-bars', hbars(act, { labelW: 150, rightW: 92, max: act.length ? act[0]._max : 1 }));
    setHtml('mek-mentor-bars', mentorBars(model.mentor));
    setTxt('mek-mentor-sub', model.mentor.n ? `${fmtInt(model.mentor.n)} peserta dinilai mentor · skala 1–4` : 'Penilaian mentor mengikuti kolom Nilai Kedisiplinan, Inisiatif, Pemahaman & Safety');

    renderMekTable(model);
  }

  // -----------------------------------------------------------------------
  // 5. MODAL DETAIL PESERTA
  // -----------------------------------------------------------------------
  window.openMekanikalDetail = function (idx) {
    const r = parseRows(window.EXCEL_DATA || {}).find(x => x.idx === idx);
    if (!r) return;
    closeMekanikalDetail();
    const stat = (l, v) => `<div style="background:#F6F5F0;border:1px solid #ECE9DF;border-radius:6px;padding:7px 10px"><div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#667085;letter-spacing:.03em">${esc(l)}</div><div style="font-size:14px;font-weight:700;color:#1D3B2F;margin-top:1px">${v}</div></div>`;
    const m = r.mentor;
    const mentorHtml = r.hasMentor
      ? `<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px">${[['Disiplin', m.discipline], ['Inisiatif', m.initiative], ['Pemahaman', m.understanding], ['Safety', m.safety], ['Rata-rata', m.avg]].map(([l, v]) => stat(l, v != null ? v.toFixed(2) : '—')).join('')}</div>`
      : '<div style="font-size:12px;color:#6B7280">Belum ada penilaian mentor.</div>';
    const ov = document.createElement('div');
    ov.id = 'mek-detail-overlay';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.style.cssText = 'position:fixed;inset:0;z-index:200;background:rgba(17,24,39,.55);display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML = `<div style="background:#fff;border-radius:10px;max-width:760px;width:100%;max-height:90vh;overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.3)">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:14px 18px;border-bottom:1px solid #ECE8E0;position:sticky;top:0;background:#fff">
        <div><div style="font-size:16px;font-weight:700;color:#2B190B">${esc(r.name)}</div>
          <div style="font-size:12px;color:#6B7280;margin-top:2px"><span style="font-family:monospace">${esc(r.id)}</span> · ${esc(r.position)} · ${esc(r.department)} · Section ${esc(r.section)} · ${esc(r.location)}</div></div>
        <button type="button" onclick="closeMekanikalDetail()" aria-label="Tutup" style="border:0;background:#F3F1EC;border-radius:6px;padding:4px 10px;font-size:15px;cursor:pointer">✕</button>
      </div>
      <div style="padding:14px 18px;display:flex;flex-direction:column;gap:12px">
        <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">${passPill(r.passKey, r.passLabel)}<span style="font-size:12px;color:#374151">Status uji: <b>${esc(r.statusLabel)}</b></span><span style="font-size:12px;color:#374151">· Grade saat ini: <b>${esc(r.grade)}</b></span></div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px">
          ${stat('Skor Akhir', r.score != null ? r.score.toFixed(1) : '—')}${stat('Progres', Math.round(r.progress * 100) + '%')}
          ${stat('Tanggal Asesmen', r.iso ? fmtDateShort(r.iso) : '—')}${stat('Trainer', esc(r.trainer || '—'))}
          ${stat('Kehadiran', fmtInt(r.attendance))}${stat('Logbook', fmtInt(r.logbook))}
          ${r.itemsTotal ? stat('Butir Dinilai', `${fmtInt(r.itemsDone)}/${fmtInt(r.itemsTotal)}`) : ''}${r.unitsTotal ? stat('Unit Lulus', `${fmtInt(r.unitsPassed)}/${fmtInt(r.unitsTotal)}`) : ''}
        </div>
        <div><div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#667085;margin-bottom:4px">Penilaian Mentor</div>${mentorHtml}</div>
        <div><div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#667085;margin-bottom:4px">Rekomendasi Grade / Tindak Lanjut</div><div style="font-size:12.5px;color:#1F2937;line-height:1.45">${esc(r.recommendation || '—')}</div></div>
        <div><div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#667085;margin-bottom:4px">Catatan Eksekutif</div><div style="font-size:12.5px;color:#1F2937;line-height:1.5;background:#FAF9F5;border:1px solid #ECE8E0;border-radius:6px;padding:9px 11px">${esc(r.note || '—')}</div></div>
      </div></div>`;
    ov.addEventListener('click', e => { if (e.target === ov) closeMekanikalDetail(); });
    document.body.appendChild(ov);
    document.addEventListener('keydown', mekEscHandler);
  };
  function mekEscHandler(e) { if (e.key === 'Escape') closeMekanikalDetail(); }
  window.closeMekanikalDetail = function () {
    const ov = document.getElementById('mek-detail-overlay');
    if (ov) ov.remove();
    document.removeEventListener('keydown', mekEscHandler);
  };

  // -----------------------------------------------------------------------
  // 6. HANDLER INTERAKTIF PANEL
  // -----------------------------------------------------------------------
  const rerender = () => renderMekanikalDashboard(window.EXCEL_DATA || {});
  window.renderMekanikalDashboard = renderMekanikalDashboard;
  window.__buildMekanikalModel = buildMekanikalModel;
  window.__resetMekanikalPeriodForYearChange = function () { MEK_STATE.period = ''; MEK_STATE.page = 1; };
  window.setMekanikalMode = function (mode) {
    if (!['week', 'month', 'year', 'all'].includes(mode)) return;
    MEK_STATE.mode = mode; MEK_STATE.period = ''; MEK_STATE.page = 1; rerender();
  };
  window.setMekanikalPeriod = function (p) { MEK_STATE.period = String(p || ''); MEK_STATE.page = 1; rerender(); };
  window.stepMekanikalPeriod = function (delta) {
    if (!lastMekModel || lastMekModel.mode === 'all') return;
    const list = lastMekModel.periods, idx = list.indexOf(lastMekModel.period);
    const next = idx - Number(delta || 0);
    if (idx === -1 || next < 0 || next >= list.length) return;
    MEK_STATE.period = list[next]; MEK_STATE.page = 1; rerender();
  };
  window.setMekanikalProgram = function (v) { MEK_STATE.program = v || 'ALL'; MEK_STATE.page = 1; rerender(); };
  window.setMekanikalSection = function (v) { MEK_STATE.section = v || 'ALL'; MEK_STATE.page = 1; rerender(); };
  window.setMekanikalTrainer = function (v) { MEK_STATE.trainer = v || 'ALL'; MEK_STATE.page = 1; rerender(); };
  window.setMekanikalPass = function (v) { MEK_STATE.pass = v || 'ALL'; MEK_STATE.page = 1; rerender(); };
  window.onMekanikalSearchInput = function (val) {
    MEK_STATE.search = String(val || '');
    MEK_STATE.page = 1;
    clearTimeout(mekSearchTimer);
    mekSearchTimer = setTimeout(rerender, 180);
  };
  window.resetMekanikalFilters = function () {
    Object.assign(MEK_STATE, { program: 'ALL', section: 'ALL', pass: 'ALL', trainer: 'ALL', search: '', page: 1 });
    rerender();
  };
  window.sortMekanikal = function (key) {
    if (MEK_STATE.sortKey === key) MEK_STATE.sortDir = MEK_STATE.sortDir === 'asc' ? 'desc' : 'asc';
    else { MEK_STATE.sortKey = key; MEK_STATE.sortDir = (key === 'name' || key === 'program' || key === 'section' || key === 'trainer') ? 'asc' : 'desc'; }
    MEK_STATE.page = 1;
    if (lastMekModel) renderMekTable(lastMekModel); else rerender();
  };
  window.changeMekanikalPage = function (delta) {
    MEK_STATE.page += Number(delta || 0);
    if (lastMekModel) renderMekTable(lastMekModel);
  };

  // -----------------------------------------------------------------------
  // 7. EKSPOR PANEL: EXCEL, CSV, PDF/CETAK, SALIN
  // -----------------------------------------------------------------------
  const notify = msg => { if (typeof showToastNotification === 'function') showToastNotification(msg); };
  function saveBlob(blob, filename) {
    const a = document.createElement('a'), url = URL.createObjectURL(blob);
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const PESERTA_HEAD = ['No', 'ID Peserta', 'Nama Peserta', 'Program', 'Posisi', 'Departemen', 'Section', 'Lokasi Uji', 'Status Uji', 'Tanggal Asesmen', 'Trainer', 'Progres (%)', 'Skor Akhir', 'Status Kelulusan', 'Grade', 'Kehadiran', 'Logbook', 'Kedisiplinan', 'Inisiatif', 'Pemahaman', 'Safety', 'Rata-rata Mentor', 'Rekomendasi', 'Catatan Eksekutif'];
  const round1 = n => (n == null ? '' : Math.round(n * 10) / 10);
  function pesertaRow(r, i) {
    return [i + 1, r.id, r.name, r.program, r.position, r.department, r.section, r.location, r.statusLabel, r.iso || '-', r.trainer || '-',
      Math.round(r.progress * 100), round1(r.score), r.passLabel, r.grade, r.attendance, r.logbook,
      r.mentor.discipline == null ? '' : r.mentor.discipline, r.mentor.initiative == null ? '' : r.mentor.initiative,
      r.mentor.understanding == null ? '' : r.mentor.understanding, r.mentor.safety == null ? '' : r.mentor.safety,
      r.mentor.avg == null ? '' : r.mentor.avg, r.recommendation, r.note];
  }
  function groupRows(list) {
    return list.map(g => [g.label, g.total, g.belum, g.assessed, g.lulus, g.pembinaan, round1(calcPct(g.lulus, g.lulus + g.pembinaan)), round1(g.avgScore), round1(g.avgProgress)]);
  }
  const GROUP_HEAD = ['Kelompok', 'Total Peserta', 'Belum Asesmen', 'Sudah Diases', 'Lulus', 'Perlu Pembinaan', '% Lulus (dari yang dinilai)', 'Rata-rata Skor', 'Rata-rata Progres (%)'];

  function buildPanelExcelXml(model) {
    const xe = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const rowXml = (cells, style) => '<Row>' + cells.map(c => {
      const isNum = typeof c === 'number' && Number.isFinite(c);
      return `<Cell${style ? ` ss:StyleID="${style}"` : ''}><Data ss:Type="${isNum ? 'Number' : 'String'}">${xe(c)}</Data></Cell>`;
    }).join('') + '</Row>';
    const ws = (name, rows) => `<Worksheet ss:Name="${xe(name.slice(0, 31))}"><Table>${rows.join('')}</Table></Worksheet>`;
    const t = model.totals;
    const s1 = [
      rowXml(['ASESMEN MEKANIKAL — PANI GOLD PROJECT'], 'Title'),
      rowXml([`Periode: ${model.periodLabel}`]),
      rowXml([`Dicetak: ${new Date().toLocaleString('id-ID')}`]),
      rowXml([]),
      rowXml(['Metrik', 'Nilai', 'Keterangan'], 'Head'),
      rowXml(['Total Peserta', t.total, `Junior Technician ${t.jtTotal} · OJT CDP ${t.ojtTotal}`]),
      rowXml(['Sudah Diases', t.assessed, `Coverage ${t.coverage.toFixed(1)}%`]),
      rowXml(['Belum Asesmen (periode)', t.belum, '']),
      rowXml(['Antrian Belum Uji (seluruh periode)', model.queue, '']),
      rowXml(['Lulus', t.lulus, `Tingkat lulus ${t.passRate.toFixed(1)}% dari ${t.verdict} dinilai`]),
      rowXml(['Perlu Pembinaan', t.pembinaan, '']),
      rowXml(['Rata-rata Skor Akhir', round1(t.avgScore), t.medianScore != null ? `Median ${t.medianScore.toFixed(1)} · Min ${t.minScore.toFixed(1)} · Maks ${t.maxScore.toFixed(1)}` : '']),
      rowXml(['Rata-rata Progres (%)', round1(t.avgProgress), '']),
      rowXml(['Rata-rata Kehadiran', round1(t.avgAttendance), '']),
      rowXml(['Rata-rata Logbook', round1(t.avgLogbook), ''])
    ];
    const s2 = [
      rowXml(['Per Program'], 'Title'), rowXml(GROUP_HEAD, 'Head'), ...groupRows(model.byProgram).map(r => rowXml(r)), rowXml([]),
      rowXml(['Per Section'], 'Title'), rowXml(GROUP_HEAD, 'Head'), ...groupRows(model.bySection).map(r => rowXml(r)), rowXml([]),
      rowXml(['Per Trainer (peserta yang sudah diases)'], 'Title'), rowXml(GROUP_HEAD, 'Head'), ...groupRows(model.byTrainer).map(r => rowXml(r))
    ];
    const s3 = [rowXml(PESERTA_HEAD, 'Head'), ...sortedRows(model.rows).map((r, i) => rowXml(pesertaRow(r, i)))];
    let sWkXml = '';
    if (model.weeklyTimeline && model.weeklyTimeline.weeks && model.weeklyTimeline.weeks.length && window.LndWeeklyTimeline) {
      const wtData = window.LndWeeklyTimeline.toExcelData(model.weeklyTimeline);
      const sWk = [
        rowXml([`TIMELINE LENGKAP ASESMEN MEKANIKAL PER MINGGU (${model.weeklyTimeline.rangeLabel})`], 'Title'),
        rowXml([window.LndWeeklyTimeline.summaryText(model.weeklyTimeline)]),
        rowXml([]),
        rowXml(wtData.headers, 'Head'),
        ...wtData.rows.map(r => rowXml(r)),
        rowXml(wtData.totalRow, 'Head'),
        rowXml([]),
        rowXml(['REKAP MATRIKS MINGGUAN (W1–W5) PER BULAN & TAHUN'], 'Title'),
        rowXml(wtData.monthHeaders, 'Head'),
        ...wtData.monthRows.map(r => rowXml(r))
      ];
      sWkXml = ws('Timeline Mingguan', sWk);
    }
    return `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Title"><Font ss:Bold="1" ss:Size="13" ss:Color="#1D3B2F"/></Style>
    <Style ss:ID="Head"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#1D3B2F" ss:Pattern="Solid"/></Style>
  </Styles>
  ${ws('Ringkasan Mekanikal', s1)}
  ${sWkXml}
  ${ws('Rekap Program & Section', s2)}
  ${ws('Data Peserta', s3)}
</Workbook>`;
  }
  const curModel = () => lastMekModel || currentModel(window.EXCEL_DATA || {});

  window.exportMekanikalExcel = function () {
    const m = curModel();
    saveBlob(new Blob(['\uFEFF' + buildPanelExcelXml(m)], { type: 'application/vnd.ms-excel;charset=utf-8;' }), `Asesmen_Mekanikal_${isoDate(new Date())}.xls`);
    const sc = (m.weeklyTimeline && m.weeklyTimeline.weeks && m.weeklyTimeline.weeks.length) ? 4 : 3;
    notify(`Excel Asesmen Mekanikal (${fmtInt(m.rows.length)} peserta, ${sc} sheet) berhasil diunduh.`);
  };
  window.exportMekanikalCSV = function () {
    const m = curModel();
    const cell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const lines = [PESERTA_HEAD].concat(sortedRows(m.rows).map((r, i) => pesertaRow(r, i)));
    saveBlob(new Blob(['\uFEFF' + lines.map(l => l.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' }), `Asesmen_Mekanikal_${isoDate(new Date())}.csv`);
    notify(`CSV Asesmen Mekanikal (${fmtInt(m.rows.length)} peserta) berhasil diunduh.`);
  };
  function summaryLines(m) {
    const t = m.totals;
    const lines = [
      `• Peserta: ${fmtInt(t.total)} (Junior Technician ${fmtInt(t.jtTotal)} · OJT CDP ${fmtInt(t.ojtTotal)}) — sudah diases ${fmtInt(t.assessed)} (${fmtPct(t.coverage, t.total > 0)}), antrian belum uji ${fmtInt(m.queue)}`,
      `• Hasil: Lulus ${fmtInt(t.lulus)} | Perlu Pembinaan ${fmtInt(t.pembinaan)}${t.verdict ? ` (tingkat lulus ${t.passRate.toFixed(1)}%)` : ''}`
    ];
    if (t.avgScore != null) lines.push(`• Skor akhir: rata-rata ${t.avgScore.toFixed(1)} · median ${t.medianScore.toFixed(1)} · rentang ${t.minScore.toFixed(1)}–${t.maxScore.toFixed(1)}`);
    m.byProgram.forEach(p => lines.push(`  - ${p.label}: ${fmtInt(p.total)} peserta · Lulus ${fmtInt(p.lulus)} · Pembinaan ${fmtInt(p.pembinaan)} · Belum ${fmtInt(p.belum)}${p.avgScore != null ? ' · Skor ' + p.avgScore.toFixed(1) : ''}`));
    if (m.byTrainer.length) lines.push(`• Trainer: ${m.byTrainer.map(x => `${x.label} (${fmtInt(x.assessed)} diases)`).join(', ')}`);
    return lines;
  }
  window.copyMekanikalSummaryText = async function () {
    const m = curModel();
    const txt = ['RINGKASAN ASESMEN MEKANIKAL — PANI GOLD PROJECT', `Periode: ${m.periodLabel}`, ''].concat(summaryLines(m)).join('\n');
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(txt); ok = true; } } catch (e) {}
    if (!ok) {
      const ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove();
    }
    notify(ok ? 'Ringkasan Asesmen Mekanikal disalin ke clipboard.' : 'Gagal menyalin ringkasan.');
  };
  window.exportMekanikalPDF = function () {
    const m = curModel();
    const filterParts = [];
    if (m.filters && m.filters.program !== 'ALL') filterParts.push(`Program: ${m.filters.program}`);
    if (m.filters && m.filters.section !== 'ALL') filterParts.push(`Section: ${m.filters.section}`);
    if (m.filters && m.filters.trainer !== 'ALL') filterParts.push(`Trainer: ${m.filters.trainer}`);
    if (m.filters && m.filters.pass !== 'ALL') filterParts.push(`Status: ${m.filters.pass}`);
    if (m.filters && m.filters.search) filterParts.push(`Cari: "${m.filters.search}"`);
    const filterNote = filterParts.length ? filterParts.join(' · ') : 'Semua Program, Section & Trainer';
    const specs = buildMekanikalPdfPages(m, m.periodLabel, { prefix: '', preserveSort: true, filterNote });
    const fileSlug = String(m.periodLabel || 'All').replace(/[^a-zA-Z0-9_-]+/g, '_');

    const isLand = (function () { try { return localStorage.getItem('pani_pdf_orient') === 'landscape'; } catch (e) { return false; } })();
    const orientLbl = isLand ? 'A4 Landscape' : 'A4 Portrait';
    if (typeof window.__openCustomPdfPreview === 'function') {
      window.__openCustomPdfPreview({
        kicker: 'LAPORAN ASESMEN KOMPETENSI MEKANIKAL',
        title: 'Laporan Asesmen Mekanikal — Pani Gold Project',
        modalTitle: `Pratinjau Dokumen PDF Mekanikal (${orientLbl} · Auto-Fit)`,
        label: m.periodLabel,
        metaLine: `Sheet mechanicalResult · ${filterNote}`,
        fileTitle: `Asesmen_Mekanikal_${fileSlug}`,
        pageSpecs: specs
      });
      return;
    }

    const w = window.open('', '_blank', 'width=920,height=980');
    if (!w) { notify('Popup diblokir browser — izinkan popup untuk mencetak PDF Mekanikal.'); return; }
    const sheetsHtml = specs.map((sp, idx) => `<section class="mek-print-page">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #C89B3C;padding-bottom:6px;margin-bottom:8px">
        <div>
          <div style="font-size:13px;font-weight:700;color:#2B190B">Asesmen Kompetensi Mekanikal — ${esc(sp.tag)}</div>
          <div style="font-size:9.5px;color:#6B7280">Pani Gold Project · Merdeka Gold Resources · ${esc(filterNote)}</div>
        </div>
        <div style="font-size:9.5px;font-weight:700;color:#2B190B">${esc(m.periodLabel)} · Hal. ${idx + 1}/${specs.length}</div>
      </div>
      ${sp.bodyHtml}
    </section>`).join('');
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Asesmen Mekanikal — Pani Gold Project</title><style>
      @page{size:A4 ${isLand ? 'landscape' : 'portrait'};margin:4mm}
      body{font-family:IBM Plex Sans,Segoe UI,Arial,sans-serif;color:#1F2937;margin:0;padding:8px;font-size:10px;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      .mek-print-page{page-break-after:always;break-after:page;display:flex;flex-direction:column;gap:7px}.mek-print-page:last-child{page-break-after:auto;break-after:auto}
      .pdf-sec-banner{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 9px;background:#FAF6EC;border:1px solid #E5D9BF;border-left:3.5px solid #B8862D;border-radius:4px}
      .pdf-sec-banner-title{font-size:12px;font-weight:700;color:#2B190B}.pdf-sec-banner-sub{font-size:9.5px;color:#57534E}.pdf-sec-banner-badge{font-size:9.5px;font-weight:700;color:#2B190B;background:#fff;border:1px solid #DFC590;padding:2px 7px;border-radius:3px;white-space:nowrap}
      .pdf-strip{display:grid;border:1px solid #E2DDD3;border-radius:5px;overflow:hidden;background:#FDFCFA}.pdf-strip-6{grid-template-columns:repeat(3,minmax(0,1fr))}
      .pdf-strip-cell{padding:5px 8px;border-right:1px solid #ECE8E0;border-bottom:1px solid #ECE8E0;display:flex;flex-direction:column;gap:1px}.pdf-strip-cell:nth-child(3n){border-right:0}.pdf-strip-cell:nth-last-child(-n+3){border-bottom:0}
      .pdf-strip-lbl{font-size:8.8px;font-weight:600;color:#6B7280}.pdf-strip-val{font-size:13px;font-weight:700;color:#1F2937}.pdf-strip-sub{font-size:8.8px;color:#6B7280}
      .pdf-grid-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.pdf-grid-2-eq{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
      .pdf-card{background:#fff;border:1px solid #E3DDD2;border-radius:5px;padding:6px 8px;display:flex;flex-direction:column;gap:4px}.pdf-card-head{display:flex;justify-content:space-between;align-items:center;gap:6px;padding-bottom:3px;border-bottom:1px solid #F0EDE6}
      .pdf-card-title{font-size:10.5px;font-weight:700;color:#2B190B}.pdf-card-sub{font-size:9px;color:#6B7280}.pdf-legend{display:flex;gap:6px;font-size:9px;color:#4B5563}.pdf-lg{display:inline-flex;align-items:center;gap:3px}.pdf-lg-dot{width:7px;height:7px;border-radius:1.5px;display:inline-block}
      .pdf-svg-wrap svg{width:100%;height:auto;display:block}.pdf-tbl-wrap{border:1px solid #E4DFD5;border-radius:4px;overflow:hidden}
      .pdf-tbl{width:100%;border-collapse:collapse;font-size:9.3px}.pdf-tbl th{background:#F5F3EE;color:#374151;font-size:8.5px;font-weight:700;text-transform:uppercase;padding:3px 4px;border-bottom:1px solid #DDD6C9;text-align:left}.pdf-tbl td{padding:2.5px 4px;border-bottom:1px solid #F0EDE6;vertical-align:top}.pdf-tbl tfoot td{background:#F5F2EB;font-weight:700;border-top:1px solid #D8D1C2}
      .num{text-align:right;white-space:nowrap}.ctr{text-align:center;white-space:nowrap}.done{color:#15803D;font-weight:700}.undone{color:#C83232;font-weight:700}.gold{color:#8A5F0F;font-weight:700}.mute{color:#6B7280}
      .pdf-sign-row{display:grid;grid-template-columns:1.6fr 1fr 1fr 1fr;gap:7px;padding-top:4px;border-top:1px dashed #DFD8C8}.pdf-sign-box{border:1px solid #EAE5DA;border-radius:4px;background:#FCFBF8;padding:4px 7px}.pdf-sign-role{font-size:8px;font-weight:700;text-transform:uppercase;color:#6B7280}.pdf-sign-line{border-top:1px solid #D6CFC0;margin-top:12px;padding-top:2px;font-size:8.5px;font-weight:600;color:#2B190B}
      </style></head><body>${sheetsHtml}<script>window.onload=function(){setTimeout(function(){window.print();},250);};<\/script></body></html>`);
    w.document.close();
  };

  // -----------------------------------------------------------------------
  // 8. API UNTUK LAPORAN MINGGUAN & BULANAN
  // -----------------------------------------------------------------------
  window.__mekanikalPeriods = function (data) {
    const rows = baseRowsForYear(data).filter(r => r.iso);
    const sorted = s => Array.from(s).sort().reverse();
    return {
      weeks: sorted(new Set(rows.map(r => r.weekKey))),
      months: sorted(new Set(rows.map(r => r.monthKey))),
      years: sorted(new Set(rows.map(r => r.monthKey.slice(0, 4))))
    };
  };
  window.__mekanikalReportModel = function (data, o) {
    return buildMekanikalModel(data, { mode: o && o.mode, period: o && o.period, strict: true });
  };

  function reportKpiCells(m) {
    const t = m.totals;
    const cell = (l, v, s, tone) => `<div class="rpt-metric-cell"><span class="text-[10.5px] font-medium text-[#6B7280]">${esc(l)}</span><span class="text-[15px] font-bold tabular-nums leading-snug ${tone || 'text-[#1F2937]'}">${esc(v)}</span>${s ? `<span class="text-[10.5px] text-[#6B7280] tabular-nums">${esc(s)}</span>` : ''}</div>`;
    return [
      cell('Peserta Periode', fmtInt(t.total), `JT ${fmtInt(t.jtTotal)} · OJT ${fmtInt(t.ojtTotal)}`),
      cell('Sudah Diases', fmtInt(t.assessed), fmtPct(t.coverage, t.total > 0) + ' coverage'),
      cell('Lulus', fmtInt(t.lulus), t.verdict ? t.passRate.toFixed(1) + '% dari dinilai' : '—', 'text-[#15803D]'),
      cell('Perlu Pembinaan', fmtInt(t.pembinaan), t.verdict ? fmtPct(100 - t.passRate) + ' dari dinilai' : '—', 'text-[#C83232]'),
      cell('Rata-rata Skor', t.avgScore != null ? t.avgScore.toFixed(1) : '—', t.maxScore != null ? `Min ${t.minScore.toFixed(1)} · Maks ${t.maxScore.toFixed(1)}` : 'Belum ada skor'),
      cell('Antrian Belum Uji', fmtInt(m.queue), 'seluruh periode', m.queue > 0 ? 'text-[#B45309]' : '')
    ].join('');
  }
  function recapTableRows(m) {
    return m.byProgram.map((p, i) => `<tr>
      <td class="py-2 px-2 text-center text-[#6B7280]">${i + 1}</td><td class="py-2 px-2.5 font-semibold">${esc(p.label)}</td>
      <td class="py-2 px-2 text-right tabular-nums">${fmtInt(p.total)}</td><td class="py-2 px-2 text-right tabular-nums text-[#64748B]">${fmtInt(p.belum)}</td>
      <td class="py-2 px-2 text-right tabular-nums text-[#15803D] font-semibold">${fmtInt(p.lulus)}</td><td class="py-2 px-2 text-right tabular-nums text-[#C83232] font-semibold">${fmtInt(p.pembinaan)}</td>
      <td class="py-2 px-2 text-right">${p.lulus + p.pembinaan ? `<span class="${calcPct(p.lulus, p.lulus + p.pembinaan) >= 70 ? 'rpt-pill-done' : calcPct(p.lulus, p.lulus + p.pembinaan) >= 40 ? 'rpt-pill-warn' : 'rpt-pill-undone'} tabular-nums">${calcPct(p.lulus, p.lulus + p.pembinaan).toFixed(1)}%</span>` : '<span class="text-[#9CA3AF]">—</span>'}</td>
      <td class="py-2 px-2 text-right">${scoreChip(p.avgScore)}</td><td class="py-2 px-2.5 text-right tabular-nums">${p.avgProgress != null ? p.avgProgress.toFixed(1) + '%' : '—'}</td></tr>`).join('');
  }
  window.__mekanikalRenderReport = function (m) {
    const t = m.totals;
    setTxt('rpt-mek-badge', `${fmtInt(t.total)} Peserta · ${fmtInt(t.lulus)} Lulus · ${fmtInt(t.pembinaan)} Pembinaan`);
    setTxt('rpt-mek-subtitle', m.hasSheet
      ? `Asesmen kompetensi Junior Technician & OJT CDP berdasarkan Tanggal Asesmen · Periode ${m.periodLabel}.`
      : 'Sheet mechanicalResult belum terbaca — periksa deploy Apps Script versi terbaru.');
    setHtml('rpt-mek-kpis', reportKpiCells(m));
    setHtml('rpt-mek-trend', svgTrend(m.trend.buckets, 'Tren asesmen mekanikal'));
    setTxt('rpt-mek-trend-sub', `Peserta diases per ${m.trend.granularity} · Lulus vs Perlu Pembinaan`);
    if (window.LndWeeklyTimeline) {
      setHtml('rpt-mek-trend-weekly', window.LndWeeklyTimeline.renderSvg(m.weeklyTimeline, {
        ariaLabel: 'Timeline Lengkap Asesmen Mekanikal Per Minggu (Minggu · Bulan · Tahun)',
        emptyText: 'Belum ada data asesmen mekanikal bertanggal untuk timeline mingguan.'
      }));
      setTxt('rpt-mek-trend-weekly-sub', window.LndWeeklyTimeline.summaryText(m.weeklyTimeline, { emptyText: 'Belum ada data asesmen mekanikal bertanggal.' }));
    }
    if (window.LndDailyTimeline && document.getElementById('rpt-mek-trend-daily')) {
      window.LndDailyTimeline.renderInto('rpt-mek-trend-daily', m.dailyTimeline, {
        title: 'Laporan Mekanikal — Peserta & Sesi Asesmen per Hari',
        emptyText: 'Belum ada data asesmen mekanikal harian bertanggal.'
      });
    }
    const items = ['lulus', 'pembinaan', 'belum'].map(k => ({ label: PASS_META[k].label, color: PASS_META[k].color, value: m.rows.filter(r => r.passKey === k).length }));
    setHtml('rpt-mek-donut', svgDonut(items, { centerBig: fmtInt(t.total), px: 140, ariaLabel: 'Status kelulusan mekanikal' }) + (t.total ? legendHtml(items, t.total) : ''));
    setHtml('rpt-mek-program', hbars(programBarsRows(m), { labelW: 150, rightW: 78, scale: 'pct' }));
    setHtml('rpt-mek-section', hbars(sectionBarsRows(m), { labelW: 130, rightW: 54, scale: 'pct' }));
    setHtml('rpt-mek-score', svgBands(m.scoreBands));
    setHtml('rpt-mek-trainer', hbars(trainerBarsRows(m), { labelW: 160, rightW: 74 }));
    setHtml('rpt-mek-prog-tbody', recapTableRows(m) || '<tr><td colspan="9" class="py-6 text-center text-[#4B5563]">Tidak ada peserta pada periode terpilih.</td></tr>');
    setHtml('rpt-mek-prog-tfoot', m.byProgram.length ? `<tr><td class="py-2 px-2.5" colspan="2">Total</td><td class="py-2 px-2 text-right tabular-nums">${fmtInt(t.total)}</td><td class="py-2 px-2 text-right tabular-nums">${fmtInt(t.belum)}</td><td class="py-2 px-2 text-right tabular-nums text-[#15803D]">${fmtInt(t.lulus)}</td><td class="py-2 px-2 text-right tabular-nums text-[#C83232]">${fmtInt(t.pembinaan)}</td><td class="py-2 px-2 text-right tabular-nums">${t.verdict ? t.passRate.toFixed(1) + '%' : '—'}</td><td class="py-2 px-2 text-right tabular-nums">${t.avgScore != null ? t.avgScore.toFixed(1) : '—'}</td><td class="py-2 px-2.5 text-right tabular-nums">${t.avgProgress != null ? t.avgProgress.toFixed(1) + '%' : '—'}</td></tr>` : '');
    const assessed = sortedRowsBy(m.rows.filter(r => r.assessed), 'date', 'desc');
    setTxt('rpt-mek-table-count', `${fmtInt(assessed.length)} peserta diases${assessed.length > 40 ? ' (40 teratas ditampilkan)' : ''}`);
    setHtml('rpt-mek-tbody', assessed.slice(0, 40).map((r, i) => `<tr>
      <td class="py-2 px-2 text-center text-[#6B7280]">${i + 1}</td>
      <td class="py-2 px-2.5"><div class="font-semibold">${esc(r.name)}</div><div class="text-[10.5px] text-[#6B7280] font-mono">${esc(r.id)}</div></td>
      <td class="py-2 px-2.5">${esc(r.program)}<div class="text-[10.5px] text-[#6B7280]">${esc(r.section)}</div></td>
      <td class="py-2 px-2.5 whitespace-nowrap tabular-nums">${r.iso ? fmtDateShort(r.iso) : '—'}</td>
      <td class="py-2 px-2.5 whitespace-nowrap">${esc(r.trainer || '—')}</td>
      <td class="py-2 px-2.5">${progressBar(r.progress)}</td>
      <td class="py-2 px-2 text-right">${scoreChip(r.score)}</td>
      <td class="py-2 px-2.5">${passPill(r.passKey, r.passLabel)}</td></tr>`).join('') || '<tr><td colspan="8" class="py-6 text-center text-[#4B5563]">Belum ada peserta diases pada periode terpilih.</td></tr>');
  };
  function sortedRowsBy(rows, key, dir) {
    const keep = { k: MEK_STATE.sortKey, d: MEK_STATE.sortDir };
    MEK_STATE.sortKey = key; MEK_STATE.sortDir = dir;
    const out = sortedRows(rows);
    MEK_STATE.sortKey = keep.k; MEK_STATE.sortDir = keep.d;
    return out;
  }

  function renderMekPdfGroupTable(title, sub, colName, list, opts) {
    opts = opts || {};
    const t = opts.totals;
    const bodyRows = list.length
      ? list.map((g, i) => {
          const v = g.lulus + g.pembinaan;
          const pctTxt = v > 0 ? calcPct(g.lulus, v).toFixed(1) + '%' : '—';
          return `<tr>
            <td class="ctr mute">${i + 1}</td>
            <td style="font-weight:700">${esc(g.label)}</td>
            ${opts.hidePending ? '' : `<td class="num">${fmtInt(g.total)}</td><td class="num mute">${fmtInt(g.belum)}</td>`}
            <td class="num">${fmtInt(g.assessed)}</td>
            <td class="num done">${fmtInt(g.lulus)}</td>
            <td class="num undone">${fmtInt(g.pembinaan)}</td>
            <td class="num">${esc(pctTxt)}</td>
            <td class="num">${g.avgScore != null ? g.avgScore.toFixed(1) : '—'}</td>
            <td class="num">${g.avgProgress != null ? g.avgProgress.toFixed(1) + '%' : '—'}</td>
            ${opts.showLastDate ? `<td class="num mute">${g.lastDate ? fmtDateShort(g.lastDate) : '—'}</td>` : ''}
          </tr>`;
        }).join('')
      : `<tr><td colspan="${opts.hidePending ? 9 : 10}" class="ctr mute">Tidak ada data pada periode terpilih.</td></tr>`;

    const footRow = (list.length && t)
      ? `<tfoot><tr>
          <td colspan="2">Total (${fmtInt(list.length)} ${esc(colName)})</td>
          ${opts.hidePending ? '' : `<td class="num">${fmtInt(t.total)}</td><td class="num">${fmtInt(t.belum)}</td>`}
          <td class="num">${fmtInt(t.assessed)}</td>
          <td class="num done">${fmtInt(t.lulus)}</td>
          <td class="num undone">${fmtInt(t.pembinaan)}</td>
          <td class="num">${t.verdict ? t.passRate.toFixed(1) + '%' : '—'}</td>
          <td class="num">${t.avgScore != null ? t.avgScore.toFixed(1) : '—'}</td>
          <td class="num">${t.avgProgress != null ? t.avgProgress.toFixed(1) + '%' : '—'}</td>
          ${opts.showLastDate ? '<td class="num">—</td>' : ''}
        </tr></tfoot>`
      : '';

    return `<div class="pdf-card">
      <div class="pdf-card-head">
        <div class="pdf-card-title">${esc(title)}</div>
        ${sub ? `<div class="pdf-card-sub">${esc(sub)}</div>` : ''}
      </div>
      <div class="pdf-tbl-wrap">
        <table class="pdf-tbl">
          <thead><tr>
            <th class="ctr" style="width:24px">No</th>
            <th>${esc(colName)}</th>
            ${opts.hidePending ? '' : '<th class="num">Total</th><th class="num">Belum</th>'}
            <th class="num">Diases</th>
            <th class="num">Lulus</th>
            <th class="num">Pembinaan</th>
            <th class="num">% Lulus</th>
            <th class="num">Skor</th>
            <th class="num">Progres</th>
            ${opts.showLastDate ? '<th class="num">Uji Terakhir</th>' : ''}
          </tr></thead>
          <tbody>${bodyRows}</tbody>
          ${footRow}
        </table>
      </div>
    </div>`;
  }

  function buildMekanikalPdfPages(m, periodLabel, opts) {
    opts = opts || {};
    const prefix = opts.prefix == null ? '04' : String(opts.prefix);
    const pTag = code => (prefix ? `${prefix}${code}` : `Mekanikal (${code})`);
    const t = m.totals;
    const pLabel = periodLabel || m.periodLabel;
    const mAvg = m.mentor && Array.isArray(m.mentor.dims) ? m.mentor.dims.find(d => d.key === 'avg') : null;
    const strip = (l, v, s, c) => `<div class="pdf-strip-cell"><span class="pdf-strip-lbl">${esc(l)}</span><span class="pdf-strip-val"${c ? ` style="color:${c}"` : ''}>${esc(v)}</span>${s ? `<span class="pdf-strip-sub">${esc(s)}</span>` : ''}</div>`;
    const card = (title, sub, inner, legend) => `<div class="pdf-card"><div class="pdf-card-head"><div><div class="pdf-card-title">${esc(title)}</div><div class="pdf-card-sub">${esc(sub)}</div></div>${legend || ''}</div><div class="pdf-svg-wrap">${inner}</div></div>`;
    const lg = arr => `<div class="pdf-legend">${arr.map(([c, l]) => `<span class="pdf-lg"><span class="pdf-lg-dot" style="background:${c}"></span>${esc(l)}</span>`).join('')}</div>`;
    const items = ['lulus', 'pembinaan', 'belum'].map(k => ({ label: PASS_META[k].label, color: PASS_META[k].color, value: m.rows.filter(r => r.passKey === k).length }));
    const insList = buildInsights(m);
    const insStripHtml = insList.length
      ? `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px">${insightsHtml(insList)}</div>`
      : '';

    const pageA = {
      tag: `${pTag('A')} · Mekanikal — Ringkasan & Grafik`,
      widths: [860, 940, 1020],
      bodyHtml: `
        <div class="pdf-sec-banner">
          <div>
            <div class="pdf-sec-banner-title">${esc(pTag('A'))} · Mekanikal — Asesmen Kompetensi Junior Technician &amp; OJT CDP</div>
            <div class="pdf-sec-banner-sub">Sheet mechanicalResult · Periode ${esc(pLabel)}${opts.filterNote ? ` · ${esc(opts.filterNote)}` : ''}</div>
          </div>
          <span class="pdf-sec-banner-badge">${fmtInt(t.total)} Peserta · ${fmtInt(t.lulus)} Lulus · ${fmtInt(t.pembinaan)} Pembinaan</span>
        </div>
        <div class="pdf-strip pdf-strip-6">
          ${strip('Peserta Periode', fmtInt(t.total), `JT ${fmtInt(t.jtTotal)} · OJT ${fmtInt(t.ojtTotal)}`)}
          ${strip('Sudah Diases', fmtInt(t.assessed), fmtPct(t.coverage, t.total > 0) + ' coverage')}
          ${strip('Lulus', fmtInt(t.lulus), t.verdict ? t.passRate.toFixed(1) + '% dari dinilai' : '—', '#15803D')}
          ${strip('Perlu Pembinaan', fmtInt(t.pembinaan), t.verdict ? fmtPct(100 - t.passRate) + ' dari dinilai' : '—', '#C83232')}
          ${strip('Rata-rata Skor', t.avgScore != null ? t.avgScore.toFixed(1) : '—', t.maxScore != null ? `Median ${t.medianScore.toFixed(1)} · ${t.minScore.toFixed(1)}–${t.maxScore.toFixed(1)}` : 'Belum ada skor')}
          ${strip('Antrian Belum Uji', fmtInt(m.queue), `Nilai Mentor: ${mAvg && mAvg.value != null ? mAvg.value.toFixed(2) + '/4' : '—'}`, m.queue > 0 ? '#B45309' : '')}
        </div>
        ${insStripHtml}
        <div class="pdf-grid-3">
          ${card('Tren Asesmen', `Per ${m.trend.granularity}`, svgTrend(m.trend.buckets, 'Tren asesmen'), lg([[CLR.done, 'Lulus'], [CLR.undone, 'Pembinaan']]))}
          ${card('Status Kelulusan', 'Seluruh peserta periode', svgDonut(items, { centerBig: fmtInt(t.total), px: 120 }) + (t.total ? legendHtml(items, t.total) : ''))}
          ${card('Sebaran Skor Akhir', 'Peserta yang sudah memiliki skor', svgBands(m.scoreBands))}
        </div>
        <div class="pdf-grid-3">
          ${card('Status per Program', 'Lulus / Pembinaan / Belum', hbars(programBarsRows(m), { labelW: 112, rightW: 64, scale: 'pct', fs: 9.8, barH: 12 }), lg([[CLR.done, 'Lulus'], [CLR.undone, 'Pembinaan'], ['#CBD5E1', 'Belum']]))}
          ${card('Status per Section', 'Mechanical, Service, HE, dll.', hbars(sectionBarsRows(m), { labelW: 96, rightW: 48, scale: 'pct', fs: 9.8, barH: 12 }))}
          ${card('Beban Asesmen per Trainer', 'Peserta yang sudah diases', hbars(trainerBarsRows(m), { labelW: 112, rightW: 62, fs: 9.8, barH: 12 }))}
        </div>
        <div class="pdf-grid-2-eq">
          ${card('Penilaian Mentor (Skala 1–4)', m.mentor && m.mentor.n ? `${fmtInt(m.mentor.n)} peserta dinilai mentor` : 'Kedisiplinan, Inisiatif, Pemahaman & Safety', mentorBars(m.mentor, { labelW: 112, fs: 9.8 }))}
          ${card('Aktivitas Kehadiran & Logbook', `Hadir avg ${t.avgAttendance != null ? fmtDec(t.avgAttendance, 1) : '—'} · Logbook avg ${t.avgLogbook != null ? fmtDec(t.avgLogbook, 1) : '—'}`, hbars(activityBarsRows(m), { labelW: 120, rightW: 72, fs: 9.8, barH: 12 }))}
        </div>`
    };

    const pageB = {
      tag: `${pTag('B')} · Mekanikal — Rekap Program, Section & Trainer`,
      widths: [860, 940, 1020],
      bodyHtml: `
        <div class="pdf-sec-banner">
          <div>
            <div class="pdf-sec-banner-title">${esc(pTag('B'))} · Mekanikal — Rekap per Program, Section &amp; Beban Trainer</div>
            <div class="pdf-sec-banner-sub">Periode ${esc(pLabel)} · ${fmtInt(m.byProgram.length)} program · ${fmtInt(m.bySection.length)} section · ${fmtInt(m.byTrainer.length)} trainer aktif</div>
          </div>
          <span class="pdf-sec-banner-badge">Progres Avg ${t.avgProgress != null ? t.avgProgress.toFixed(1) + '%' : '—'} · Total Logbook ${fmtInt(t.totalLogbook || 0)}</span>
        </div>
        ${renderMekPdfGroupTable('Rekap per Program Mekanikal', `${fmtInt(m.byProgram.length)} program`, 'Program', m.byProgram, { totals: t })}
        ${renderMekPdfGroupTable('Rekap per Section', `${fmtInt(m.bySection.length)} section`, 'Section', m.bySection, { totals: t })}
        ${renderMekPdfGroupTable('Rekap Beban Asesmen per Trainer (Peserta Sudah Diases)', `${fmtInt(m.byTrainer.length)} trainer`, 'Trainer / Assessor', m.byTrainer, { hidePending: true, showLastDate: true })}`
    };

    const orderedRows = opts.preserveSort
      ? sortedRows(m.rows)
      : m.rows.slice().sort((a, b) => {
          if (a.assessed !== b.assessed) return a.assessed ? -1 : 1;
          const da = a.iso || '', db = b.iso || '';
          if (da !== db) return db.localeCompare(da);
          return a.name.localeCompare(b.name);
        });

    const pages = [pageA];
    if (m.dailyTimeline && window.LndDailyTimeline && Array.isArray(m.dailyTimeline.months) && m.dailyTimeline.months.length) {
      const dt = m.dailyTimeline;
      const focusMonth = dt.months.find(x => x.monthKey === dt.defaultMonthKey) || dt.months[dt.months.length - 1];
      if (focusMonth && focusMonth.activeDayCount > 0) {
        const dailySvg = typeof window.LndDailyTimeline.renderStaticSvg === 'function'
          ? window.LndDailyTimeline.renderStaticSvg(dt, focusMonth.monthKey, {
              width: 920,
              plotHeight: 146,
              ariaLabel: `PDF Grafik Timeline Harian Asesmen Mekanikal ${focusMonth.fullLabel}`
            })
          : '';
        const dailyTbl = typeof window.LndDailyTimeline.renderDailyRecapTableHtml === 'function'
          ? window.LndDailyTimeline.renderDailyRecapTableHtml(dt, focusMonth.monthKey, { tableClass: 'pdf-tbl' })
          : '';
        pages.push({
          tag: `${pTag('A1')} · Mekanikal — Timeline Harian (${focusMonth.shortLabel})`,
          widths: [780, 860, 940, 1020],
          bodyHtml: `
            <div class="pdf-sec-banner">
              <div>
                <div class="pdf-sec-banner-title">${esc(pTag('A1'))} · Timeline Harian Asesmen Mekanikal — Jumlah Peserta &amp; Sesi per Hari (${esc(focusMonth.fullLabel)})</div>
                <div class="pdf-sec-banner-sub">${fmtInt(focusMonth.activeDayCount)} hari aktif · ${fmtInt(focusMonth.sessions)} sesi · ${fmtInt(focusMonth.total)} peserta</div>
              </div>
              <span class="pdf-sec-banner-badge">${esc(focusMonth.fullLabel)}${focusMonth.isCurrentMonth ? ' · Berjalan' : ''}</span>
            </div>
            ${dailySvg ? card(`Grafik Timeline Harian Mekanikal (${focusMonth.fullLabel})`, 'Jumlah peserta & jumlah sesi asesmen per hari (tanpa Done/Undone)', dailySvg, lg([['#1D3B2F', 'Jumlah Peserta'], ['#F8ECD0', 'Jumlah Sesi/Hari (Ns)']])) : ''}
            ${dailyTbl ? `<div class="pdf-card"><div class="pdf-card-head"><div><div class="pdf-card-title">Rekap Data Harian Asesmen Mekanikal (${esc(focusMonth.fullLabel)})</div></div></div><div class="pdf-tbl-wrap">${dailyTbl}</div></div>` : ''}`
        });
      }
    }
    if (m.weeklyTimeline && m.weeklyTimeline.weeks && m.weeklyTimeline.weeks.length && window.LndWeeklyTimeline) {
      const wkSvg = window.LndWeeklyTimeline.renderSvg(m.weeklyTimeline, {
        pdf: true,
        width: m.weeklyTimeline.weeks.length <= 65 ? 920 : 1240,
        plotHeight: 150,
        ariaLabel: 'PDF Timeline Lengkap Asesmen Mekanikal Per Minggu (Minggu · Bulan · Tahun)'
      });
      const wkSub = window.LndWeeklyTimeline.summaryText(m.weeklyTimeline);
      const allMekMonths = Array.isArray(m.weeklyTimeline.months) ? m.weeklyTimeline.months : [];
      const mekChunks = allMekMonths.length <= 24
        ? [allMekMonths]
        : [allMekMonths.slice(0, 24), ...Array.from({ length: Math.ceil((allMekMonths.length - 24) / 36) }, (_, k) => allMekMonths.slice(24 + k * 36, 24 + (k + 1) * 36))];
      mekChunks.forEach((chunk, ci) => {
        const isFirst = ci === 0;
        const isLast = ci === mekChunks.length - 1;
        const wkMatrix = window.LndWeeklyTimeline.renderRecapMatrixHtml(m.weeklyTimeline, { tableClass: 'pdf-tbl', months: chunk, showFooter: isLast });
        const partLbl = mekChunks.length > 1 ? ` (Bag. ${ci + 1}/${mekChunks.length})` : '';
        pages.push({
          tag: `${pTag('A2')} · Mekanikal — Timeline Mingguan${partLbl}`,
          widths: [760, 840, 920, 1000],
          bodyHtml: `
            <div class="pdf-sec-banner">
              <div>
                <div class="pdf-sec-banner-title">${esc(pTag('A2'))} · ${isFirst ? 'Timeline Lengkap Asesmen Mekanikal Per Minggu (Minggu · Bulan · Tahun)' : 'Lanjutan Rekap Matriks Mingguan Mekanikal'}${esc(partLbl)}</div>
                <div class="pdf-sec-banner-sub">${esc(wkSub)}</div>
              </div>
              <span class="pdf-sec-banner-badge">${esc(m.weeklyTimeline.rangeLabel)}</span>
            </div>
            ${isFirst ? card('Grafik Timeline Mingguan Lengkap (Minggu · Bulan · Tahun)', `Jumlah peserta diases per minggu & bulan · Sorotan emas menandai periode aktif (${pLabel})`, wkSvg, lg([['#1D3B2F', 'Jumlah Peserta'], ['#F8ECD0', 'Periode Aktif']])) : ''}
            <div class="pdf-card">
              <div class="pdf-card-head">
                <div><div class="pdf-card-title">Rekap Matriks Mingguan Mekanikal (W1–W5) per Bulan &amp; Tahun${esc(partLbl)}</div><div class="pdf-card-sub">W1: Tgl 1–7 · W2: Tgl 8–14 · W3: Tgl 15–21 · W4: Tgl 22–28 · W5: Tgl 29–Akhir Bulan</div></div>
              </div>
              <div class="pdf-tbl-wrap">${wkMatrix}</div>
            </div>`
        });
      });
    }
    pages.push(pageB);
    const CHUNK = 20;
    const chunks = [];
    if (!orderedRows.length) {
      chunks.push([]);
    } else {
      for (let i = 0; i < orderedRows.length; i += CHUNK) {
        chunks.push(orderedRows.slice(i, i + CHUNK));
      }
    }

    chunks.forEach((chunkRows, ci) => {
      const startNo = ci * CHUNK + 1;
      const isLast = ci === chunks.length - 1;
      const partSuffix = chunks.length > 1 ? ` (Bagian ${ci + 1}/${chunks.length})` : '';
      const pesHtml = chunkRows.length
        ? chunkRows.map((r, idx) => {
            const subPos = [r.id, r.position, r.location].filter(Boolean).join(' · ');
            const recNote = [r.recommendation, r.note].filter(Boolean).join(' — ');
            const recTrim = recNote.length > 72 ? recNote.slice(0, 69) + '…' : recNote;
            return `<tr>
              <td class="ctr mute" style="font-weight:700">${startNo + idx}</td>
              <td>
                <div style="font-weight:700;color:#111827">${esc(r.name)}</div>
                ${subPos ? `<div class="mute" style="font-size:8.4px">${esc(subPos)}</div>` : ''}
              </td>
              <td>
                <div style="font-weight:600">${esc(r.program)}</div>
                <div class="mute" style="font-size:8.4px">${esc(r.section)}${r.department && r.department !== r.section ? ' · ' + esc(r.department) : ''}</div>
              </td>
              <td>
                <div>${esc(r.statusLabel)}</div>
                <div class="mute" style="font-size:8.4px">${r.iso ? fmtDateShort(r.iso) : '—'}</div>
              </td>
              <td>${esc(r.trainer || '—')}</td>
              <td class="num">${Math.round(r.progress * 100)}%</td>
              <td class="num">${fmtInt(r.attendance)}/${fmtInt(r.logbook)}</td>
              <td class="num">${r.mentor && r.mentor.avg != null ? r.mentor.avg.toFixed(2) : '—'}</td>
              <td class="num"><b>${r.score != null ? r.score.toFixed(1) : '—'}</b>${r.grade ? `<div class="mute" style="font-size:8.4px">${esc(r.grade)}</div>` : ''}</td>
              <td>
                <div>${passPill(r.passKey, r.passLabel)}</div>
                ${recTrim ? `<div class="mute" style="font-size:8.2px;margin-top:1px">${esc(recTrim)}</div>` : ''}
              </td>
            </tr>`;
          }).join('')
        : '<tr><td colspan="10" class="ctr mute">Tidak ada peserta asesmen mekanikal pada periode &amp; filter terpilih.</td></tr>';

      const signHtml = isLast && opts.includeSignOff !== false
        ? `<div class="pdf-sign-row">
            <div class="pdf-sign-box">
              <span class="pdf-sign-role">Catatan Sumber Data</span>
              <div style="font-size:8.8px;color:#4B5563;line-height:1.3;margin-top:2px">Data ditarik live dari sheet mechanicalResult (${fmtInt(t.total)} peserta pada cakupan filter aktif). Kolom Hadir/Log menunjukkan jumlah kehadiran &amp; pengisian logbook.</div>
            </div>
            <div class="pdf-sign-box"><span class="pdf-sign-role">Disusun Oleh</span><div class="pdf-sign-line">L&amp;D Mechanical Team</div></div>
            <div class="pdf-sign-box"><span class="pdf-sign-role">Diperiksa Oleh</span><div class="pdf-sign-line">L&amp;D Leader / Superintendent</div></div>
            <div class="pdf-sign-box"><span class="pdf-sign-role">Diketahui Oleh</span><div class="pdf-sign-line">Plant / Maintenance Manager</div></div>
          </div>`
        : '';

      pages.push({
        tag: `${pTag('C')} · Daftar Lengkap Peserta Mekanikal${partSuffix}`,
        widths: [900, 980, 1080],
        bodyHtml: `
          <div class="pdf-sec-banner">
            <div>
              <div class="pdf-sec-banner-title">${esc(pTag('C'))} · Daftar Lengkap Peserta Asesmen Mekanikal${esc(partSuffix)}</div>
              <div class="pdf-sec-banner-sub">Menampilkan ${fmtInt(startNo)}–${fmtInt(startNo + Math.max(0, chunkRows.length - 1))} dari ${fmtInt(orderedRows.length)} peserta (${fmtInt(t.assessed)} diases · ${fmtInt(t.belum)} belum asesmen) · Periode ${esc(pLabel)}</div>
            </div>
            <span class="pdf-sec-banner-badge">Skor Avg ${t.avgScore != null ? t.avgScore.toFixed(1) : '—'} · Lulus ${t.verdict ? t.passRate.toFixed(1) + '%' : '—'}</span>
          </div>
          <div class="pdf-card">
            <div class="pdf-tbl-wrap">
              <table class="pdf-tbl">
                <thead><tr>
                  <th class="ctr" style="width:24px">No</th>
                  <th>Peserta &amp; Posisi</th>
                  <th>Program &amp; Section</th>
                  <th>Status &amp; Tgl</th>
                  <th>Trainer</th>
                  <th class="num">Prog</th>
                  <th class="num">Hadir/Log</th>
                  <th class="num">Mentor</th>
                  <th class="num">Skor</th>
                  <th>Hasil &amp; Rekomendasi</th>
                </tr></thead>
                <tbody>${pesHtml}</tbody>
                ${isLast && orderedRows.length ? `<tfoot><tr>
                  <td colspan="5">Total (${fmtInt(orderedRows.length)} Peserta · Lulus ${fmtInt(t.lulus)} · Pembinaan ${fmtInt(t.pembinaan)} · Belum ${fmtInt(t.belum)})</td>
                  <td class="num">${t.avgProgress != null ? t.avgProgress.toFixed(1) + '%' : '—'}</td>
                  <td class="num">${t.avgAttendance != null ? fmtDec(t.avgAttendance, 1) : '—'}/${t.avgLogbook != null ? fmtDec(t.avgLogbook, 1) : '—'}</td>
                  <td class="num">${mAvg && mAvg.value != null ? mAvg.value.toFixed(2) : '—'}</td>
                  <td class="num">${t.avgScore != null ? t.avgScore.toFixed(1) : '—'}</td>
                  <td>${t.verdict ? t.passRate.toFixed(1) + '% Lulus' : '—'}</td>
                </tr></tfoot>` : ''}
              </table>
            </div>
          </div>
          ${signHtml}`
      });
    });

    return pages;
  }

  window.__mekanikalCurrentModel = function () { return curModel(); };

  window.__mekanikalPdfPages = function (m, periodLabel, opts) {
    return buildMekanikalPdfPages(m, periodLabel, opts);
  };

  window.__mekanikalPdfBody = function (m, periodLabel) {
    const pages = buildMekanikalPdfPages(m, periodLabel);
    return pages.length ? pages[0].bodyHtml : '';
  };

  window.__mekanikalExcelSheets = function (m) {
    const t = m.totals;
    const hdr = arr => arr.map(v => ({ v, s: 'hdr' }));
    const sum = [
      [{ v: 'Asesmen Mekanikal — Ringkasan Periode', s: 'title' }], [{ v: 'Periode: ' + m.periodLabel, s: 'sub' }], [],
      hdr(['Metrik', 'Nilai', 'Keterangan']),
      ['Total Peserta', t.total, `JT ${t.jtTotal} · OJT CDP ${t.ojtTotal}`], ['Sudah Diases', t.assessed, `Coverage ${t.coverage.toFixed(1)}%`],
      ['Lulus', t.lulus, t.verdict ? `Tingkat lulus ${t.passRate.toFixed(1)}%` : ''], ['Perlu Pembinaan', t.pembinaan, ''],
      ['Antrian Belum Uji (seluruh periode)', m.queue, ''], ['Rata-rata Skor Akhir', round1(t.avgScore), ''], ['Rata-rata Progres (%)', round1(t.avgProgress), ''], [],
      [{ v: 'Per Program', s: 'title' }], hdr(GROUP_HEAD), ...groupRows(m.byProgram), [],
      [{ v: 'Per Section', s: 'title' }], hdr(GROUP_HEAD), ...groupRows(m.bySection), [],
      [{ v: 'Per Trainer', s: 'title' }], hdr(GROUP_HEAD), ...groupRows(m.byTrainer)
    ];
    const det = [hdr(PESERTA_HEAD), ...sortedRowsBy(m.rows, 'date', 'desc').map((r, i) => pesertaRow(r, i))];
    const outSheets = [
      { name: 'Mekanikal Ringkasan', widths: [210, 90, 200, 90, 90, 90, 110, 90, 110], rows: sum }
    ];
    if (m.weeklyTimeline && m.weeklyTimeline.weeks && m.weeklyTimeline.weeks.length && window.LndWeeklyTimeline) {
      const wtData = window.LndWeeklyTimeline.toExcelData(m.weeklyTimeline);
      const wkRows = [
        [{ v: 'Timeline Lengkap Asesmen Mekanikal Per Minggu (' + m.weeklyTimeline.rangeLabel + ')', s: 'title' }],
        [{ v: window.LndWeeklyTimeline.summaryText(m.weeklyTimeline), s: 'sub' }],
        [],
        hdr(wtData.headers),
        ...wtData.rows,
        wtData.totalRow.map(v => ({ v, s: 'tot' })),
        [],
        [{ v: 'Rekap Matriks Mingguan (W1–W5) per Bulan & Tahun', s: 'title' }],
        hdr(wtData.monthHeaders),
        ...wtData.monthRows
      ];
      outSheets.push({ name: 'Mekanikal Timeline Mgg', widths: [60, 100, 115, 130, 75, 70, 85, 70, 70, 70, 70, 75], rows: wkRows });
    }
    outSheets.push({ name: 'Mekanikal Peserta', widths: [40, 85, 150, 120, 120, 90, 90, 100, 110, 85, 140, 60, 60, 100, 70, 60, 60, 60, 60, 60, 60, 70, 300, 400], rows: det });
    return outSheets;
  };
  window.__mekanikalCsvLines = function (m) {
    const lines = [['=== MEKANIKAL — ASESMEN KOMPETENSI (' + m.periodLabel + ') ==='], GROUP_HEAD, ...groupRows(m.byProgram)];
    const t = m.totals;
    lines.push(['TOTAL', t.total, t.belum, t.assessed, t.lulus, t.pembinaan, t.verdict ? round1(t.passRate) : '', round1(t.avgScore), round1(t.avgProgress)], []);
    if (m.weeklyTimeline && m.weeklyTimeline.weeks && m.weeklyTimeline.weeks.length && window.LndWeeklyTimeline) {
      const wtData = window.LndWeeklyTimeline.toExcelData(m.weeklyTimeline);
      lines.push(['=== MEKANIKAL — TIMELINE LENGKAP PER MINGGU (MINGGU - BULAN - TAHUN: ' + m.weeklyTimeline.rangeLabel + ') ==='], wtData.headers, ...wtData.rows, wtData.totalRow, []);
    }
    lines.push(['No', 'ID Peserta', 'Nama Peserta', 'Program', 'Section', 'Tanggal Asesmen', 'Trainer', 'Progres (%)', 'Skor Akhir', 'Status Kelulusan', 'Grade']);
    sortedRowsBy(m.rows, 'date', 'desc').forEach((r, i) => lines.push([i + 1, r.id, r.name, r.program, r.section, r.iso || '-', r.trainer || '-', Math.round(r.progress * 100), round1(r.score), r.passLabel, r.grade]));
    return lines;
  };
  window.__mekanikalSummaryLines = function (m) { return summaryLines(m); };
})();
