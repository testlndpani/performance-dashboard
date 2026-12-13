// =========================================================================
// PANI GOLD PROJECT - L&D DASHBOARD ENGINE (SYNC, KPI, MATRIX, CSV, ADD-ONS)
// =========================================================================

  /** Normalisasi nama topik pelatihan agar variasi tanda baca/kata hubung konsisten tanpa substring longgar. */
  function canonicalTrainingTopic(str) {
    return (str || '')
      .toString()
      .toLowerCase()
      .replace(/\u00a0/g, ' ')
      .replace(/&/g, ' ')
      .replace(/\([a-z]{2,5}\)/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\b(and|dan|the|di|at|for|untuk)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\s+(training|pelatihan)$/, '')
      .trim();
  }

  /** Deteksi kategori Mandatory pada JCS secara konsisten (termasuk pengaman typo umum seperti "Mandaory"). */
  function isJcsMandatoryCategory(raw) {
    const cat = String(raw || '').toLowerCase().replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cat) return false;
    if (/\bnon[\s-]*mandat?or?y\b|\bnon[\s-]*mandaory\b|nonmandatory/i.test(cat)) return false;
    return /\bmandat?or?y\b|\bmandaory\b/i.test(cat);
  }

  function cleanJcsText(str) {
    return (str || '')
      .toString()
      .toLowerCase()
      .replace(/\u00a0/g, ' ')
      .replace(/[\r\n\t]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function canonicalJcsDeptKey(rawDept) {
    const raw = String(rawDept || '').replace(/\u00a0/g, ' ').trim();
    if (!raw || /^[-—–]+$/.test(raw)) return '';
    if (typeof matchDepartment === 'function') {
      const matched = matchDepartment(raw);
      if (matched && matched.key) return matched.key.toLowerCase();
    }
    return cleanJcsText(raw);
  }

  function normalizeJcsLevelToken(rawLevel) {
    const s = cleanJcsText(rawLevel).replace(/[._-]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s || /^[-—–]+$/.test(s) || ['wni', 'wna', '0', 'n/a', 'na', 'none', 'null'].includes(s)) return '';
    if (/^non\s*staff$|^operator$|^helper$|^crew$/.test(s)) return 'non-staff';
    if (/^(officer|staff|foreman)$/.test(s)) return 'officer';
    if (/^(supervisor|spv|lead)$/.test(s)) return 'supervisor';
    if (/^(superintendent|supt)$/.test(s)) return 'superintendent';
    if (/^(senior\s*manager|sr\.?\s*mgr|sr\.?\s*manager)$/.test(s)) return 'senior manager';
    if (/^(general\s*manager|deputy\s*general\s*manager|deputy\s*gm|gm)$/.test(s)) return 'general manager';
    if (/^(manager|mgr|asst\s*mgr|assistant\s*manager)$/.test(s)) return 'manager';
    return s;
  }

  /** Selaraskan level karyawan Manpower (yg menyatukan Supt/Sr Mgr/GM sbg "Manager") ke 7 level JCS. */
  function resolveEmployeeJcsLevel(employee) {
    const base = normalizeJcsLevelToken(employee && employee.level);
    if (!base) return '';
    if (base === 'manager') {
      const pos = cleanJcsText(employee && employee.position);
      if (/\b(general\s*manager|deputy\s*general\s*manager|deputy\s*gm|gm)\b/i.test(pos)) return 'general manager';
      if (/\b(senior\s*manager|sr\.?\s*manager|sr\.?\s*mgr)\b/i.test(pos)) return 'senior manager';
      if (/\b(superintendent|supt)\b/i.test(pos)) return 'superintendent';
    }
    return base;
  }

  function normalizeJcsExecutionType(raw) {
    const s = cleanJcsText(raw);
    if (/external|eksternal/.test(s)) return 'external';
    if (/internal/.test(s)) return 'internal';
    return '';
  }

  /**
   * Bangun indeks aturan JCS 3 lapis (Department+Job Title, Department+Level saat Job Title kosong,
   * serta Level lintas departemen saat Department & Job Title kosong).
   */
  function buildJcsRuleIndex(jobXComp) {
    const byDeptPos = new Map();
    const byPosOnly = new Map();
    const byDeptLevel = new Map();
    const byLevelGeneral = new Map();
    const positionSet = new Set();
    const blankScopeLevels = new Set();
    const allTopics = new Set();
    const pairCategories = new Map();
    let typoMandatoryCount = 0;
    let positionRuleCount = 0;
    let deptLevelRuleCount = 0;
    let siteWideRuleCount = 0;

    const addRule = (map, key, trnKey, rawName, isMand, execType) => {
      if (!map.has(key)) map.set(key, new Map());
      const topicMap = map.get(key);
      const existing = topicMap.get(trnKey);
      if (existing) {
        if (isMand) existing.mandatory = true;
        if (!existing.executionType && execType) existing.executionType = execType;
        if (!existing.rawName && rawName) existing.rawName = rawName;
      } else {
        topicMap.set(trnKey, { mandatory: Boolean(isMand), rawName: rawName || trnKey, executionType: execType || '' });
      }
    };

    (Array.isArray(jobXComp) ? jobXComp : []).forEach(rule => {
      const rawName = String(rule.trainingName || rule.trainingTopic || rule.competency || '').trim();
      const trnKey = cleanJcsText(rawName);
      if (!trnKey) return;
      allTopics.add(trnKey);

      const deptKey = canonicalJcsDeptKey(rule.department);
      const posKey = cleanJcsText(rule.position);
      const lvlKey = normalizeJcsLevelToken(rule.level);
      const rawCat = cleanJcsText(rule.category);
      const isMand = isJcsMandatoryCategory(rawCat);
      const execType = normalizeJcsExecutionType(rule.executionType || rule.internalExternal);

      if (/\bmandaory\b/i.test(rawCat)) typoMandatoryCount++;

      if (rawCat) {
        const pairKey = JSON.stringify([deptKey, posKey, lvlKey, trnKey]);
        if (!pairCategories.has(pairKey)) pairCategories.set(pairKey, new Set());
        pairCategories.get(pairKey).add(isMand ? 'mandatory' : 'non-mandatory');
      }

      if (posKey) {
        positionRuleCount++;
        positionSet.add(posKey);
        if (deptKey) addRule(byDeptPos, `${deptKey}|${posKey}`, trnKey, rawName, isMand, execType);
        addRule(byPosOnly, posKey, trnKey, rawName, isMand, execType);
      } else if (deptKey && lvlKey) {
        deptLevelRuleCount++;
        blankScopeLevels.add(lvlKey);
        addRule(byDeptLevel, `${deptKey}|${lvlKey}`, trnKey, rawName, isMand, execType);
      } else if (lvlKey) {
        siteWideRuleCount++;
        blankScopeLevels.add(lvlKey);
        addRule(byLevelGeneral, lvlKey, trnKey, rawName, isMand, execType);
      }
    });

    const conflictingStandardPairCount = [...pairCategories.values()].filter(s => s.size > 1).length;
    return {
      byDeptPos,
      byPosOnly,
      byDeptLevel,
      byLevelGeneral,
      positionSet,
      blankScopeLevels,
      allTopics,
      conflictingStandardPairCount,
      typoMandatoryCount,
      positionRuleCount,
      deptLevelRuleCount,
      siteWideRuleCount
    };
  }

  /** Kumpulkan gabungan aturan JCS untuk satu karyawan across all 3 JCS rule tiers. */
  function resolveEmployeeJcsRuleMap(jcsIndex, employee) {
    const rules = new Map();
    if (!jcsIndex || !employee) return { rules, matchedByPosition: false, matchedByLevel: false };

    const deptKey = canonicalJcsDeptKey(employee.department);
    const posKey = cleanJcsText(employee.position);
    let lvlKey = resolveEmployeeJcsLevel(employee);
    if ((lvlKey === 'senior manager' || lvlKey === 'general manager') && !jcsIndex.blankScopeLevels.has(lvlKey)) {
      lvlKey = 'manager';
    }

    const mergeMap = src => {
      if (!src) return false;
      let added = false;
      src.forEach((info, trnKey) => {
        added = true;
        const prev = rules.get(trnKey);
        if (prev) {
          if (info.mandatory) prev.mandatory = true;
          if (!prev.executionType && info.executionType) prev.executionType = info.executionType;
        } else {
          rules.set(trnKey, { mandatory: info.mandatory, rawName: info.rawName, executionType: info.executionType });
        }
      });
      return added;
    };

    let matchedByPosition = false;
    if (posKey) {
      const specific = deptKey ? jcsIndex.byDeptPos.get(`${deptKey}|${posKey}`) : null;
      matchedByPosition = mergeMap(specific || jcsIndex.byPosOnly.get(posKey));
    }

    let matchedByLevel = false;
    if (lvlKey) {
      if (deptKey && mergeMap(jcsIndex.byDeptLevel.get(`${deptKey}|${lvlKey}`))) matchedByLevel = true;
      if (mergeMap(jcsIndex.byLevelGeneral.get(lvlKey))) matchedByLevel = true;
    }

    return { rules, matchedByPosition, matchedByLevel };
  }

// FUNGSI UTAMA: KIRA SEMULA & PAPARKAN KESELURUHAN PAPAN PEMUKA DARI EXCEL / SPREADSHEET
  function renderAllDashboardFromExcel(data) {
    if (!data) return;

    // 10 Tab Pemetaan Standardisasi (Nama Baru camelCase, Nama Lama & Excel)
    const realisasi = getSheetData(data, 'trainingRealization');
    const budget = getSheetData(data, 'trainingBudget');
    let allManpower = getSheetData(data, 'manpower');
    const mpInternal = getSheetData(data, 'manpowerInternal', 'manpower_internal');
    const mpMitra = getSheetData(data, 'manpowerMitra', 'manpower_mitra');
    const compList = getSheetData(data, 'competencyList');
    const operators = getSheetData(data, 'heRecord', 'refreshOperator', 'miningEngineeringOperators');
    const jobStandards = getSheetData(data, 'jobStandards');
    const jobXComp = getSheetData(data, 'jobCompetencyStandards');
    const assessments = getSheetData(data, 'assessmentResults');
    const assessmentRows = assessments.filter(hasAssessmentResultFields);
    const simulators = getSheetData(data, 'simulatorResults');
    const futureRealizationCount = realisasi.filter(record => isFutureTrainingRealization(record)).length;
    const jcsIndex = buildJcsRuleIndex(jobXComp);
    window.JCS_RULE_SUMMARY = {
      total: jobXComp.length,
      position: jcsIndex.positionRuleCount,
      deptLevel: jcsIndex.deptLevelRuleCount,
      siteWide: jcsIndex.siteWideRuleCount,
      extraTopics: window.JCS_EXTRA_TOPIC_COUNT || 0
    };
    const conflictingStandardPairCount = jcsIndex.conflictingStandardPairCount;
    const competencyPositions = jcsIndex.positionSet;
    const standardPositions = new Set(jobStandards.map(rule => cleanKey(rule.position)).filter(Boolean));
    const standardPositionsWithoutRules = [...standardPositions].filter(position => !competencyPositions.has(position)).length;

    // Kategori mengikuti sheet sumber; deduplikasi memakai ID atau pasangan
    // Nama+Perusahaan untuk baris tanpa ID, lalu konsolidasikan lintas sumber.
    let internalManpower;
    let mitraManpower;
    let sourceOverlapCount = 0;
    let sourceNameOverlapCount = 0;
    let sourceQuality = { internal: {}, mitra: {} };

    if (mpInternal.length > 0 || mpMitra.length > 0) {
      const internalResult = normalizeManpowerSourceRows(mpInternal, 'Organik MDKA', 'internal');
      const mitraResult = normalizeManpowerSourceRows(mpMitra, 'Labour Supply', 'mitra');
      internalManpower = internalResult.rows;
      mitraManpower = mitraResult.rows;
      sourceQuality = {
        internal: {
          departmentConflictCount: internalResult.departmentConflictCount,
          positionConflictCount: internalResult.positionConflictCount,
          companyConflictCount: internalResult.companyConflictCount,
          unverifiedStatusCount: internalResult.unverifiedStatusCount,
          missingIdCount: internalResult.missingIdCount,
          inferredIdentityCount: internalResult.inferredIdentityCount,
          unresolvedIdentityCount: internalResult.unresolvedIdentityCount,
          duplicateIdRowCount: internalResult.duplicateIdRowCount,
          duplicateIdGroupCount: internalResult.duplicateIdGroupCount,
          sourceCompanyMismatchCount: internalResult.sourceCompanyMismatchCount
        },
        mitra: {
          departmentConflictCount: mitraResult.departmentConflictCount,
          positionConflictCount: mitraResult.positionConflictCount,
          companyConflictCount: mitraResult.companyConflictCount,
          unverifiedStatusCount: mitraResult.unverifiedStatusCount,
          missingIdCount: mitraResult.missingIdCount,
          inferredIdentityCount: mitraResult.inferredIdentityCount,
          unresolvedIdentityCount: mitraResult.unresolvedIdentityCount,
          duplicateIdRowCount: mitraResult.duplicateIdRowCount,
          duplicateIdGroupCount: mitraResult.duplicateIdGroupCount,
          sourceCompanyMismatchCount: mitraResult.sourceCompanyMismatchCount
        }
      };
      const consolidated = consolidateManpowerSources(internalManpower, mitraManpower);
      allManpower = consolidated.rows;
      sourceOverlapCount = consolidated.overlapCount;
      sourceNameOverlapCount = consolidated.nameCompanyOverlapCount;
    } else {
      const sourceManpower = (allManpower || []).filter(m => {
        const status = String(m.status || '').trim().toLowerCase();
        return status === 'active' || status === 'aktif';
      });
      const uniqueMap = new Map();
      sourceManpower.forEach(m => {
        const row = { ...m };
        const id = String(row.employeeId || row.id || '').trim().toUpperCase();
        const isGeneric = !id || ['-', '0', 'N/A', 'TBA', 'NONE'].includes(id);
        if (isGeneric) return;
        if (!uniqueMap.has(id)) uniqueMap.set(id, row);
        else {
          const existing = uniqueMap.get(id);
          Object.keys(row).forEach(key => {
            if ((existing[key] == null || existing[key] === '') && row[key] != null && row[key] !== '') {
              existing[key] = row[key];
            }
          });
        }
      });
      allManpower = Array.from(uniqueMap.values());
      allManpower.forEach(m => {
        const isMitra = window.isLabourSupplyMitra ? window.isLabourSupplyMitra(m) : false;
        m.entity = isMitra ? 'Labour Supply' : 'Organik MDKA';
        if (!m.company) m.company = isMitra ? 'PT Sangati Soerya Sejahtera' : 'PT Gorontalo Sejahtera Mining';
      });
      internalManpower = allManpower.filter(m => !window.isLabourSupplyMitra(m));
      mitraManpower = allManpower.filter(m => window.isLabourSupplyMitra(m));
    }

    window.manpowerSourceOverlapCount = sourceOverlapCount;
    window.manpowerSourceNameOverlapCount = sourceNameOverlapCount;
    window.manpowerSourceQuality = sourceQuality;
    data.manpower = allManpower;
    const manpower = allManpower;
    const totalManpowerCount = allManpower.length;

    // =========================================================================
    // 1. KEPATUHAN STANDAR KOMPETENSI (TOTAL, INTERNAL, MITRA)
    // =========================================================================
    const complianceMode = window.COMPLIANCE_MODE || 'all'; // 'all' atau 'mandatory'

    function cleanKey(str) {
      return (str || '')
        .toString()
        .toLowerCase()
        .replace(/\u00a0/g, ' ')
        .replace(/[\r\n\t]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    const competencyCodesByName = new Map();
    const competencyNamesByCode = new Map();
    compList.forEach(c => {
      const name = cleanKey(c.competencyName);
      if (!name) return;
      ['paniCompetencyCode', 'mdkaCompetencyCode'].forEach(field => {
        const code = (c[field] || '').toString().trim().toUpperCase();
        if (!code || code === '-') return;
        if (!competencyCodesByName.has(name)) competencyCodesByName.set(name, new Set());
        competencyCodesByName.get(name).add(code);
        if (!competencyNamesByCode.has(code)) competencyNamesByCode.set(code, new Set());
        competencyNamesByCode.get(code).add(name);
      });
    });

    // Hitung jumlah topik JCS unik di luar katalog 26 modul Training Matrix
    if (typeof TRAINING_MATRIX_INTERNAL !== 'undefined' && Array.isArray(TRAINING_MATRIX_INTERNAL)) {
      const matrixCanonSet = new Set();
      TRAINING_MATRIX_INTERNAL.forEach(row => {
        const titleKey = cleanJcsText(row.title);
        if (titleKey) matrixCanonSet.add(titleKey);
        const cTitle = canonicalTrainingTopic(row.title);
        if (cTitle && cTitle.length >= 6) matrixCanonSet.add(cTitle);
        const code = String(row.code || '').trim().toUpperCase();
        if (code && code !== '-') {
          (competencyNamesByCode.get(code) || []).forEach(n => {
            matrixCanonSet.add(n);
            const cn = canonicalTrainingTopic(n);
            if (cn && cn.length >= 6) matrixCanonSet.add(cn);
          });
        }
      });
      let extraTopics = 0;
      jcsIndex.allTopics.forEach(topic => {
        const cn = canonicalTrainingTopic(topic);
        if (!matrixCanonSet.has(topic) && !(cn && matrixCanonSet.has(cn))) extraTopics++;
      });
      window.JCS_EXTRA_TOPIC_COUNT = extraTopics;
    }

    // Petakan modul yang sudah diselesaikan dari trainingRealization
    const trDoneMap = new Map();
    const trDoneCanonMap = new Map();
    const trDoneCodesMap = new Map();
    const trDoneDateMap = new Map();      // empId -> Map(topik -> timestamp selesai paling awal)
    const trDoneCanonDateMap = new Map(); // empId -> Map(topik kanonik -> timestamp selesai paling awal)
    const trDoneCodeDateMap = new Map();  // empId -> Map(kode -> timestamp selesai paling awal)
    const setMinTs = (store, empId, key, ts) => {
      if (!store.has(empId)) store.set(empId, new Map());
      const m = store.get(empId); const cur = m.get(key);
      if (!m.has(key) || (ts != null && (cur == null || ts < cur))) m.set(key, ts);
    };
    const recordDoneTopic = (empId, rawTopic, ts) => {
      if (!rawTopic) return;
      trDoneMap.get(empId).add(rawTopic);
      setMinTs(trDoneDateMap, empId, rawTopic, ts);
      const canon = canonicalTrainingTopic(rawTopic);
      if (canon && canon.length >= 6) {
        if (!trDoneCanonMap.has(empId)) trDoneCanonMap.set(empId, new Set());
        trDoneCanonMap.get(empId).add(canon);
        setMinTs(trDoneCanonDateMap, empId, canon, ts);
      }
    };
    realisasi.forEach(r => {
      const empId = (r.employeeId || '').toString().trim().toUpperCase();
      const isDone = isTrainingRealizationDone(r);
      const topic = cleanKey(r.competencyTrainingTopic);

      if (isDone && empId) {
        if (!trDoneMap.has(empId)) trDoneMap.set(empId, new Set());
        const doneDateObj = parseDateSafe(r.trainingDate);
        const doneTsValue = doneDateObj ? doneDateObj.getTime() : null;
        if (topic) recordDoneTopic(empId, topic, doneTsValue);

        const code = (r.trainingCode || '').toString().trim().toUpperCase();
        if (code && code !== '-') {
          if (!trDoneCodesMap.has(empId)) trDoneCodesMap.set(empId, new Set());
          trDoneCodesMap.get(empId).add(code); setMinTs(trDoneCodeDateMap, empId, code, doneTsValue);
          (competencyNamesByCode.get(code) || []).forEach(name => recordDoneTopic(empId, name, doneTsValue));
        }
      }
    });

    // Prapemetaan 26 modul Training Matrix ke JCS & Competency List untuk menghitung Selesai Lainnya (Non-Wajib / Luar JCS) tanpa ganda
    const jcsTopicLookup = new Map();
    const jcsCanonLookup = new Map();
    const jcsAmbigCanon = new Set();
    jcsIndex.allTopics.forEach(t => {
      jcsTopicLookup.set(t, 1);
      const ct = canonicalTrainingTopic(t);
      if (ct && ct.length >= 6) {
        if (jcsCanonLookup.has(ct) && jcsCanonLookup.get(ct) !== t) jcsAmbigCanon.add(ct);
        else jcsCanonLookup.set(ct, t);
      }
    });
    jcsAmbigCanon.forEach(ct => jcsCanonLookup.delete(ct));
    const matrixExtraMeta = (typeof TRAINING_MATRIX_INTERNAL !== 'undefined' && Array.isArray(TRAINING_MATRIX_INTERNAL))
      ? TRAINING_MATRIX_INTERNAL.map(row => {
          const titleKey = cleanKey(row.title);
          const canonTitle = canonicalTrainingTopic(row.title);
          const code = String(row.code || '').trim().toUpperCase();
          const codes = new Set();
          if (code && code !== '-') codes.add(code);
          const byName = titleKey ? competencyCodesByName.get(titleKey) : null;
          if (byName) byName.forEach(c => codes.add(c));
          const jcsTopics = new Set();
          if (code && code !== '-') {
            (competencyNamesByCode.get(code) || []).forEach(n => {
              if (jcsTopicLookup.has(n)) jcsTopics.add(n);
              else {
                const matched = jcsCanonLookup.get(canonicalTrainingTopic(n));
                if (matched) jcsTopics.add(matched);
              }
            });
          }
          if (!jcsTopics.size && titleKey && jcsTopicLookup.has(titleKey)) jcsTopics.add(titleKey);
          if (!jcsTopics.size && canonTitle && canonTitle.length >= 6 && jcsCanonLookup.has(canonTitle)) jcsTopics.add(jcsCanonLookup.get(canonTitle));
          return {
            titleKey,
            canonTitle: canonTitle && canonTitle.length >= 6 ? canonTitle : '',
            codes: Array.from(codes),
            jcsTopics: Array.from(jcsTopics)
          };
        })
      : [];

    // Fungsi Inti Kalkulasi Kepatuhan
    function calculateComplianceStats(targetList, collectTopicStats) {
      const deptStats = {};
      DEPT_DEFINITIONS.forEach(d => {
        deptStats[d.key] = { total: 0, done: 0, pending: 0, mp: 0, mappedNoTargetMp: 0 };
      });
      let sharedSiteStats = { total: 0, done: 0, pending: 0, mp: 0, mappedNoTargetMp: 0 };
      const topicStats = collectTopicStats ? new Map() : null;
      const mandatoryTopicStats = collectTopicStats ? new Map() : null;
      const extraTopicStats = collectTopicStats ? new Map() : null;
      const extraMandatoryTopicStats = collectTopicStats ? new Map() : null;
      const topicDates = collectTopicStats ? new Map() : null;
      const mandatoryTopicDates = collectTopicStats ? new Map() : null;
      const recordTopicDate = (store, topic, isDone, ts) => {
        if (!isDone) return;
        if (!store.has(topic)) store.set(topic, { ts: [], undated: 0 });
        const entry = store.get(topic);
        if (ts == null) entry.undated++; else entry.ts.push(ts);
      };
      const recordTopicStat = (statsMap, topic, departmentKey, isDone) => {
        if (!statsMap.has(topic)) statsMap.set(topic, {});
        const perDepartment = statsMap.get(topic);
        if (!perDepartment[departmentKey]) perDepartment[departmentKey] = { total: 0, done: 0 };
        perDepartment[departmentKey].total++;
        if (isDone) perDepartment[departmentKey].done++;
      };
      const recordExtraCount = (extraMap, titleKey, departmentKey) => {
        if (!extraMap || !titleKey) return;
        if (!extraMap.has(titleKey)) extraMap.set(titleKey, {});
        const perDept = extraMap.get(titleKey);
        perDept[departmentKey] = (perDept[departmentKey] || 0) + 1;
      };

      const sourceList = Array.isArray(targetList) ? targetList : [];
      const identityVerifiedList = sourceList.filter(m => getManpowerSourceIdentity(m)?.type === 'id');
      const identityUnverifiedManpowerCount = sourceList.length - identityVerifiedList.length;
      const complianceManpowerCount = identityVerifiedList.length;
      let totalTarget = 0;
      let totalDone = 0;
      let unmappedManpowerCount = 0;
      const count = sourceList.length;
      const pendingList = [];
      const mappedPositionSet = jcsIndex.positionSet;

      if (complianceManpowerCount === 0) {
        return { count, complianceManpowerCount, totalTarget: 0, totalDone: 0, pending: 0, rate: '0.0', unmappedManpowerCount: 0, unmappedPositionCount: 0, unmappedWithoutPositionCount: 0, identityUnverifiedManpowerCount, deptStats, sharedSiteStats, pendingList, topicStats, mandatoryTopicStats, extraTopicStats, extraMandatoryTopicStats, topicDates, mandatoryTopicDates };
      }
      const unmappedPositions = new Set();
      let unmappedWithoutPositionCount = 0;

      identityVerifiedList.forEach(m => {
        const empId = (m.employeeId || '').toString().trim().toUpperCase();
        const pos = cleanKey(m.position);
        const rawDept = (m.department || '').toString().trim();
        const matchedDef = matchDepartment(rawDept);
        const matchedKey = matchedDef ? matchedDef.key : null;
        const targetDeptStat = matchedKey ? deptStats[matchedKey] : sharedSiteStats;
        targetDeptStat.mp++;

        const resolvedJcs = resolveEmployeeJcsRuleMap(jcsIndex, m);
        const reqSet = new Set();
        const mandatoryReqSet = collectTopicStats ? new Set() : null;
        resolvedJcs.rules.forEach((info, trnKey) => {
          if (info.mandatory && mandatoryReqSet) mandatoryReqSet.add(trnKey);
          if (complianceMode === 'mandatory' && !info.mandatory) return;
          reqSet.add(trnKey);
        });
        if (reqSet.size > 0) {
          const reqCount = reqSet.size;
          totalTarget += reqCount;
          targetDeptStat.total += reqCount;

          const empDones = trDoneMap.get(empId);
          const empCanonDones = trDoneCanonMap.get(empId);
          const empDoneCodes = trDoneCodesMap.get(empId);
          let empCompleted = 0;

          reqSet.forEach(reqTopic => {
            let isDone = false;
            let doneTs = null;
            const pickTs = v => { if (v != null && (doneTs == null || v < doneTs)) doneTs = v; };
            if (empDones && empDones.size > 0) {
              isDone = empDones.has(reqTopic);
              if (isDone) pickTs(trDoneDateMap.get(empId)?.get(reqTopic));
            }
            if (!isDone && empDoneCodes && empDoneCodes.size > 0) {
              const reqCodes = competencyCodesByName.get(reqTopic);
              if (reqCodes) {
                for (const code of reqCodes) {
                  if (empDoneCodes.has(code)) {
                    pickTs(trDoneCodeDateMap.get(empId)?.get(code));
                    isDone = true;
                    break;
                  }
                }
              }
            }
            if (!isDone && empCanonDones && empCanonDones.size > 0) {
              const canonReq = canonicalTrainingTopic(reqTopic);
              if (canonReq && canonReq.length >= 6 && empCanonDones.has(canonReq)) {
                pickTs(trDoneCanonDateMap.get(empId)?.get(canonReq));
                isDone = true;
              }
            }

            if (isDone) {
              empCompleted++;
            } else {
              pendingList.push({
                employeeId: empId || '-',
                employeeName: m.employeeName || m.name || '-',
                department: matchedDef ? matchedDef.shortName : (rawDept || matchedKey || '-'),
                position: m.position || '-',
                trainingTopic: reqTopic,
                level: m.level || '-',
                entity: m.entity || '-'
              });
            }
            if (topicStats) {
              const departmentKey = matchedKey || '__shared__';
              recordTopicStat(topicStats, reqTopic, departmentKey, isDone);
              recordTopicDate(topicDates, reqTopic, isDone, doneTs);
              if (mandatoryReqSet && mandatoryReqSet.has(reqTopic)) {
                recordTopicStat(mandatoryTopicStats, reqTopic, departmentKey, isDone);
                recordTopicDate(mandatoryTopicDates, reqTopic, isDone, doneTs);
              }
            }
          });

          totalDone += empCompleted;
          targetDeptStat.done += empCompleted;
          targetDeptStat.pending += (reqCount - empCompleted);
        } else {
          if (resolvedJcs.rules.size > 0 || (pos && mappedPositionSet.has(pos))) {
            targetDeptStat.mappedNoTargetMp++;
          } else {
            unmappedManpowerCount++;
            if (pos) unmappedPositions.add(pos);
            else unmappedWithoutPositionCount++;
          }
        }

        // Hitung realisasi selesai Non-Wajib / Luar JCS per modul Training Matrix untuk karyawan aktif ini (tanpa double counting)
        if (collectTopicStats && matrixExtraMeta.length) {
          const departmentKey = matchedKey || '__shared__';
          const empDones = trDoneMap.get(empId);
          const empCanonDones = trDoneCanonMap.get(empId);
          const empDoneCodes = trDoneCodesMap.get(empId);
          if (empDones || empCanonDones || empDoneCodes) {
            matrixExtraMeta.forEach(item => {
              const isDoneItem = Boolean(
                (empDones && item.titleKey && empDones.has(item.titleKey))
                || (empDoneCodes && item.codes.some(code => empDoneCodes.has(code)))
                || (empCanonDones && item.canonTitle && empCanonDones.has(item.canonTitle))
              );
              if (!isDoneItem) return;
              const coveredAll = item.jcsTopics.some(t => reqSet.has(t));
              const coveredMand = Boolean(mandatoryReqSet && item.jcsTopics.some(t => mandatoryReqSet.has(t)));
              if (!coveredAll) recordExtraCount(extraTopicStats, item.titleKey, departmentKey);
              if (!coveredMand) recordExtraCount(extraMandatoryTopicStats, item.titleKey, departmentKey);
            });
          }
        }
      });

      const pending = Math.max(0, totalTarget - totalDone);
      const rate = totalTarget > 0 ? ((totalDone / totalTarget) * 100).toFixed(1) : '0.0';

      return { count, complianceManpowerCount, totalTarget, totalDone, pending, rate, unmappedManpowerCount, unmappedPositionCount: unmappedPositions.size, unmappedWithoutPositionCount, identityUnverifiedManpowerCount, deptStats, sharedSiteStats, pendingList, topicStats, mandatoryTopicStats, extraTopicStats, extraMandatoryTopicStats, topicDates, mandatoryTopicDates };
    }

    const statsTotal = calculateComplianceStats(allManpower);
    const statsInternal = calculateComplianceStats(internalManpower, true);
    // Pencocokan modul -> topik JCS: kode dulu, judul persis, lalu kanonik unik. Dipakai SEMUA penghitung agar angkanya sama.
    const buildCanonTopicLookup = sourceTopicStats => {
      const idx = new Map();
      const ambig = new Set();
      if (!sourceTopicStats) return idx;
      sourceTopicStats.forEach((_, topic) => {
        const canon = canonicalTrainingTopic(topic);
        if (!canon || canon.length < 6) return;
        if (idx.has(canon) && idx.get(canon) !== topic) ambig.add(canon);
        else idx.set(canon, topic);
      });
      ambig.forEach(c => idx.delete(c));
      return idx;
    };
    const resolveMatrixTopics = (row, sourceTopicStats, canonLookup) => {
      const code = String(row.code || '').trim().toUpperCase();
      const found = new Set();
      if (code && code !== '-') {
        (competencyNamesByCode.get(code) || []).forEach(topic => {
          if (sourceTopicStats?.has(topic)) found.add(topic);
          else if (canonLookup) {
            const matched = canonLookup.get(canonicalTrainingTopic(topic));
            if (matched) found.add(matched);
          }
        });
      }
      const titleKey = cleanKey(row.title);
      if (!found.size && titleKey && sourceTopicStats?.has(titleKey)) found.add(titleKey);
      if (!found.size && canonLookup) {
        const canonTitle = canonicalTrainingTopic(row.title);
        if (canonTitle && canonTitle.length >= 6 && canonLookup.has(canonTitle)) found.add(canonLookup.get(canonTitle));
      }
      return [...found];
    };
    const buildTrainingMatrixDepartmentStats = (matrixRows, sourceTopicStats, sourceStats, extraTopicStats) => {
      const topics = new Set();
      let mappedCourseCount = 0;
      const canonLookup = buildCanonTopicLookup(sourceTopicStats);
      matrixRows.forEach(row => {
        const mappedTopics = resolveMatrixTopics(row, sourceTopicStats, canonLookup);
        if (mappedTopics.length === 0) return;
        mappedCourseCount++;
        mappedTopics.forEach(topic => topics.add(topic));
      });
      const deptStats = {};
      DEPT_DEFINITIONS.forEach(department => {
        deptStats[department.key] = {
          total: 0,
          done: 0,
          extraDone: 0,
          actualDone: 0,
          mp: sourceStats?.deptStats?.[department.key]?.mp || 0
        };
      });
      const sharedSiteStats = {
        total: 0,
        done: 0,
        extraDone: 0,
        actualDone: 0,
        pending: 0,
        mp: sourceStats?.sharedSiteStats?.mp || 0
      };
      topics.forEach(topic => {
        const topicDepartments = sourceTopicStats?.get(topic);
        if (!topicDepartments) return;
        DEPT_DEFINITIONS.forEach(department => {
          const counts = topicDepartments[department.key];
          if (!counts) return;
          deptStats[department.key].total += counts.total;
          deptStats[department.key].done += counts.done;
        });
        const sharedCounts = topicDepartments.__shared__;
        if (sharedCounts) {
          sharedSiteStats.total += sharedCounts.total;
          sharedSiteStats.done += sharedCounts.done;
        }
      });
      if (extraTopicStats) {
        matrixRows.forEach(row => {
          const perDeptExtra = extraTopicStats.get(cleanKey(row.title));
          if (!perDeptExtra) return;
          DEPT_DEFINITIONS.forEach(department => {
            deptStats[department.key].extraDone += perDeptExtra[department.key] || 0;
          });
          sharedSiteStats.extraDone += perDeptExtra.__shared__ || 0;
        });
      }
      DEPT_DEFINITIONS.forEach(department => {
        const d = deptStats[department.key];
        d.actualDone = d.done + d.extraDone;
      });
      sharedSiteStats.actualDone = sharedSiteStats.done + sharedSiteStats.extraDone;
      sharedSiteStats.pending = Math.max(0, sharedSiteStats.total - sharedSiteStats.done);
      return {
        stats: { deptStats, sharedSiteStats },
        courseCount: matrixRows.length,
        mappedCourseCount,
        mappedTopicCount: topics.size
      };
    };
    const buildTrainingMatrixLiveRows = (matrixRows, sourceTopicStats, extraTopicStats) => {
      let unmappedCount = 0;
      const canonLookup = buildCanonTopicLookup(sourceTopicStats);
      const rows = matrixRows.map(row => {
        const perDeptExtra = extraTopicStats?.get(cleanKey(row.title)) || {};
        const extraDone = Object.values(perDeptExtra).reduce((sum, v) => sum + (v || 0), 0);
        const topics = new Set(resolveMatrixTopics(row, sourceTopicStats, canonLookup));
        if (!topics.size) {
          unmappedCount++;
          return { ...row, target: null, done: null, pending: null, extraDone, actualDone: extraDone, percent: null, mapped: false };
        }
        let target = 0, done = 0;
        topics.forEach(topic => {
          const perDepartment = sourceTopicStats.get(topic) || {};
          Object.values(perDepartment).forEach(c => {
            if (!c) return;
            target += c.total;
            done += c.done;
          });
        });
        return {
          ...row,
          target,
          done,
          pending: Math.max(0, target - done),
          extraDone,
          actualDone: done + extraDone,
          percent: target ? (done / target) * 100 : null,
          mapped: true
        };
      });
      return { rows, unmappedCount, mappedCount: rows.length - unmappedCount };
    };
    const buildTrainingMatrixTrend = (matrixRows, sourceTopicStats, sourceTopicDates) => {
      let target = 0, undated = 0;
      const events = [];
      const seenTopics = new Set();
      const canonLookup = buildCanonTopicLookup(sourceTopicStats);
      matrixRows.forEach(row => {
        resolveMatrixTopics(row, sourceTopicStats, canonLookup).forEach(topic => {
          if (seenTopics.has(topic)) return;
          seenTopics.add(topic);
          const perDepartment = sourceTopicStats.get(topic) || {};
          Object.values(perDepartment).forEach(c => {
            if (c) target += c.total;
          });
          const dated = sourceTopicDates && sourceTopicDates.get(topic);
          if (dated) { dated.ts.forEach(t => events.push(t)); undated += dated.undated; }
        });
      });
      events.sort((x, y) => x - y);
      return { target, events, undated };
    };

    const safetyMatrixRows = TRAINING_MATRIX_INTERNAL.filter(row => row.safety);
    window.SUMMARY_SAFETY_LIVE_ROWS = buildTrainingMatrixLiveRows(safetyMatrixRows, statsInternal.mandatoryTopicStats, statsInternal.extraMandatoryTopicStats);

    const applyComplianceScopeFilters = () => {
      const areas = new Map();
      let emptyAreaCount = 0;
      internalManpower.forEach(m => {
        const wa = normalizeScopedValue(m.workArea);
        if (!wa.key) { emptyAreaCount++; return; }
        if (!areas.has(wa.key)) areas.set(wa.key, { key: wa.key, label: wa.label, count: 0 });
        areas.get(wa.key).count++;
      });
      const hasWorkAreaCol = Boolean(
        (PAYLOADS.manpowerInternal?.headers || []).includes('workArea')
        || (PAYLOADS.manpower?.headers || []).includes('workArea')
        || areas.size > 0
      );
      let selectedArea = String(activeComplianceWorkArea || 'ALL');
      if (selectedArea !== 'ALL' && selectedArea !== '__EMPTY__' && !areas.has(selectedArea)) selectedArea = 'ALL';
      if (selectedArea === '__EMPTY__' && (!hasWorkAreaCol || emptyAreaCount === 0)) selectedArea = 'ALL';
      activeComplianceWorkArea = selectedArea;

      const sortedAreas = Array.from(areas.values()).sort((a, b) => a.label.localeCompare(b.label, 'id', { sensitivity: 'base' }));
      const selectEl = document.getElementById('compliance-work-area-filter');
      const pendingHintEl = document.getElementById('compliance-work-area-pending');
      if (selectEl) {
        const opts = ['<option value="ALL">Semua Work Area</option>'];
        sortedAreas.forEach(area => {
          opts.push(`<option value="${esc(area.key)}">${esc(area.label)} (${area.count.toLocaleString('id-ID')})</option>`);
        });
        if (hasWorkAreaCol && emptyAreaCount > 0) {
          opts.push(`<option value="__EMPTY__">Tanpa Work Area (${emptyAreaCount.toLocaleString('id-ID')})</option>`);
        }
        selectEl.innerHTML = opts.join('');
        selectEl.value = selectedArea;
        selectEl.disabled = !hasWorkAreaCol && internalManpower.length > 0;
      }
      if (pendingHintEl) pendingHintEl.classList.toggle('hidden', hasWorkAreaCol || !internalManpower.length);

      const areaFiltered = selectedArea === 'ALL'
        ? internalManpower
        : internalManpower.filter(m => {
          const wa = normalizeScopedValue(m.workArea);
          return selectedArea === '__EMPTY__' ? !wa.key : wa.key === selectedArea;
        });

      // Kumpulkan opsi Level dari seluruh Internal (agar pill konsisten), hitung jumlahnya di Work Area aktif
      const allLevels = new Map();
      let hasEmptyLevel = false;
      internalManpower.forEach(m => {
        const lv = normalizeScopedValue(m.level);
        if (!lv.key) { hasEmptyLevel = true; return; }
        if (!allLevels.has(lv.key)) allLevels.set(lv.key, { key: lv.key, label: lv.label, count: 0 });
      });
      areaFiltered.forEach(m => {
        const lv = normalizeScopedValue(m.level);
        if (lv.key && allLevels.has(lv.key)) allLevels.get(lv.key).count++;
      });
      const areaEmptyLevelCount = hasEmptyLevel
        ? areaFiltered.filter(m => !normalizeScopedValue(m.level).key).length
        : 0;
      const sortedLevels = Array.from(allLevels.values()).sort((a, b) =>
        complianceLevelRank(a.label) - complianceLevelRank(b.label)
        || a.label.localeCompare(b.label, 'id', { sensitivity: 'base' })
      );
      if (hasEmptyLevel) sortedLevels.push({ key: '__EMPTY__', label: 'Tanpa Level', count: areaEmptyLevelCount });
      complianceKnownLevelKeys = sortedLevels.map(l => l.key);

      const validLevelSet = new Set(complianceKnownLevelKeys);
      activeComplianceLevels = new Set(Array.from(activeComplianceLevels).filter(k => validLevelSet.has(k)));
      if (complianceKnownLevelKeys.length > 0 && activeComplianceLevels.size >= complianceKnownLevelKeys.length) {
        activeComplianceLevels.clear();
      }

      const pillsEl = document.getElementById('compliance-level-pills');
      if (pillsEl) {
        const isAllLevels = activeComplianceLevels.size === 0;
        const pillCls = active => 'rounded-md px-2.5 py-1 font-sans text-xs transition-colors cursor-pointer ' + (active
          ? 'font-semibold bg-primary text-on-primary shadow-xs'
          : 'font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface');
        const buttons = [`<button type="button" data-level-key="ALL" onclick="toggleComplianceLevel('ALL')" aria-pressed="${isAllLevels}" title="Tampilkan semua level" class="${pillCls(isAllLevels)}">Semua</button>`];
        sortedLevels.forEach(lv => {
          const active = activeComplianceLevels.has(lv.key);
          buttons.push(`<button type="button" data-level-key="${esc(lv.key)}" onclick="toggleComplianceLevel('${esc(lv.key)}')" aria-pressed="${active}" title="${esc(lv.label)}: ${lv.count.toLocaleString('id-ID')} personel" class="${pillCls(active)}">${esc(lv.label)}</button>`);
        });
        pillsEl.innerHTML = buttons.join('');
      }

      const scopedInternal = activeComplianceLevels.size === 0
        ? areaFiltered
        : areaFiltered.filter(m => {
          const lv = normalizeScopedValue(m.level);
          return lv.key ? activeComplianceLevels.has(lv.key) : activeComplianceLevels.has('__EMPTY__');
        });

      const workAreaLabel = selectedArea === 'ALL'
        ? ''
        : (selectedArea === '__EMPTY__' ? 'Tanpa Work Area' : (areas.get(selectedArea)?.label || selectedArea));
      const levelLabels = sortedLevels.filter(l => activeComplianceLevels.has(l.key)).map(l => l.label);

      complianceScopeMeta = {
        workAreaKey: selectedArea,
        workAreaLabel,
        hasWorkAreaCol,
        levelKeys: Array.from(activeComplianceLevels),
        levelLabels,
        total: internalManpower.length,
        filtered: scopedInternal.length
      };

      const isFiltered = selectedArea !== 'ALL' || activeComplianceLevels.size > 0;
      const resetBtn = document.getElementById('compliance-work-area-reset');
      if (resetBtn) resetBtn.classList.toggle('hidden', !isFiltered);
      const infoEl = document.getElementById('compliance-work-area-info');
      if (infoEl) {
        if (!internalManpower.length) {
          infoEl.textContent = '0 personel';
        } else if (!isFiltered) {
          infoEl.textContent = `${internalManpower.length.toLocaleString('id-ID')} personel`;
        } else {
          infoEl.textContent = `${scopedInternal.length.toLocaleString('id-ID')} / ${internalManpower.length.toLocaleString('id-ID')} personel`;
        }
      }

      const scopedStats = !isFiltered ? statsInternal : calculateComplianceStats(scopedInternal, true);
      window.TRAINING_MATRIX_LIVE_ROWS = {
        safety: buildTrainingMatrixLiveRows(safetyMatrixRows, scopedStats.mandatoryTopicStats, scopedStats.extraMandatoryTopicStats),
        all: buildTrainingMatrixLiveRows(TRAINING_MATRIX_INTERNAL, scopedStats.topicStats, scopedStats.extraTopicStats)
      };
      window.TRAINING_MATRIX_DEPARTMENT_STATS = {
        safety: buildTrainingMatrixDepartmentStats(safetyMatrixRows, scopedStats.mandatoryTopicStats, scopedStats, scopedStats.extraMandatoryTopicStats),
        all: buildTrainingMatrixDepartmentStats(TRAINING_MATRIX_INTERNAL, scopedStats.topicStats, scopedStats, scopedStats.extraTopicStats)
      };
      window.TRAINING_MATRIX_TREND = {
        safety: buildTrainingMatrixTrend(safetyMatrixRows, scopedStats.mandatoryTopicStats, scopedStats.mandatoryTopicDates),
        all: buildTrainingMatrixTrend(TRAINING_MATRIX_INTERNAL, scopedStats.topicStats, scopedStats.topicDates)
      };
    };

    window.__applyComplianceScopeFilters = applyComplianceScopeFilters;
    applyComplianceScopeFilters();
    if (typeof renderCompletionTrend === 'function') renderCompletionTrend(activeTrainingMatrixTab);
    const qualityMessages = [];
    const statuslessRealizations = realisasi.filter(record =>
      ![record.completionStatus, record.trainingStatus, record.trainingResult, record.result]
        .some(value => String(value == null ? '' : value).trim())
    );
    if (statuslessRealizations.length > 0) {
      const statuslessCompleted = statuslessRealizations.filter(record => isTrainingRealizationDone(record)).length;
      qualityMessages.push(`${statuslessRealizations.length.toLocaleString('id-ID')} realisasi tidak memiliki status penyelesaian; ${statuslessCompleted.toLocaleString('id-ID')} dinilai selesai berdasarkan ID, topik, dan tanggal`);
    }
    if (futureRealizationCount > 0) {
      qualityMessages.push(`${futureRealizationCount.toLocaleString('id-ID')} realisasi bertanggal masa depan dikecualikan dari status selesai dan tren`);
    }
    if (jcsIndex.deptLevelRuleCount > 0 || jcsIndex.siteWideRuleCount > 0) {
      qualityMessages.push(`Aturan JCS diterapkan 3 tingkat: ${jcsIndex.positionRuleCount.toLocaleString('id-ID')} per jabatan, ${jcsIndex.deptLevelRuleCount.toLocaleString('id-ID')} per Departemen×Level, dan ${jcsIndex.siteWideRuleCount.toLocaleString('id-ID')} lintas departemen`);
    }
    if (jcsIndex.typoMandatoryCount > 0) {
      qualityMessages.push(`${jcsIndex.typoMandatoryCount.toLocaleString('id-ID')} baris JCS tertulis "Mandaory" (kurang huruf 't') tetap dibaca sebagai Mandatory`);
    }
    if (conflictingStandardPairCount > 0) {
      qualityMessages.push(`${conflictingStandardPairCount.toLocaleString('id-ID')} pasangan posisi-modul memiliki kategori berbeda; tetap dihitung Mandatory jika salah satu label menyatakan Mandatory`);
    }
    if (statsTotal.unmappedManpowerCount > 0) {
      qualityMessages.push(`${statsTotal.unmappedManpowerCount.toLocaleString('id-ID')} personel ber-ID belum memiliki standar JCS pada ${statsTotal.unmappedPositionCount.toLocaleString('id-ID')} nama posisi; ${statsTotal.unmappedWithoutPositionCount.toLocaleString('id-ID')} tanpa jabatan`);
    }
    if (standardPositionsWithoutRules > 0) {
      qualityMessages.push(`${standardPositionsWithoutRules.toLocaleString('id-ID')} posisi di JOB STANDART belum memiliki aturan kompetensi`);
    }
    const qualityNote = document.getElementById('compliance-quality-note');
    const qualitySummary = document.getElementById('compliance-quality-summary');
    const qualityDetail = document.getElementById('compliance-quality-detail');
    if (qualityNote && qualitySummary && qualityDetail) {
      const statusSummary = statuslessRealizations.length
        ? `${statuslessRealizations.length.toLocaleString('id-ID')} realisasi tanpa status`
        : `${qualityMessages.length.toLocaleString('id-ID')} catatan kualitas`;
      qualitySummary.textContent = `Data live JCS/Manpower di Ringkasan • ${statusSummary} • buka rincian.`;
      qualityDetail.textContent = qualityMessages.length ? qualityMessages.join(' • ') + '.' : '';
      qualityNote.classList.toggle('hidden', qualityMessages.length === 0);
    }

    // Fallback scope kepatuhan (dipakai saat tab External aktif di panel Kepatuhan)
    const deptStats = statsTotal.deptStats;
    const sharedSiteStats = statsTotal.sharedSiteStats || { total: 0, done: 0, pending: 0, mp: 0 };
    window.COMPLIANCE_DEFAULT_SCOPE = { deptStats, shared: sharedSiteStats, label: 'Seluruh standar JCS (Internal + Mitra)', source: 'Manpower (Internal & Mitra) × Job Competency Standards × Realisasi Training' };

    // Kemaskini Telemetri Operator, Interview & Standar Jabatan (Panel Ringkasan)
    const heSplitOverview = splitHeRecords(operators);
    const refreshOpsOverview = heSplitOverview.refresh;
    let opCompleted = 0;
    let opPending = 0;
    let crewA = 0, crewB = 0, crewC = 0, crewD = 0;
    refreshOpsOverview.forEach(op => {
      const st = (op.refresherStatus || op.status || '').toString().toLowerCase();
      if (isRefresherDone(st)) opCompleted++; else opPending++;
      const cl = crewLetter(op.crew);
      if (cl === 'A') crewA++; else if (cl === 'B') crewB++; else if (cl === 'C') crewC++; else if (cl === 'D') crewD++;
    });
    const totalOps = refreshOpsOverview.length;
    const opPct = totalOps > 0 ? ((opCompleted / totalOps) * 100).toFixed(1) : '0.0';

    const elOpTotal = document.getElementById('op-total-count');
    const elOpComp = document.getElementById('op-completed-val');
    const elOpPend = document.getElementById('op-pending-val');
    const elOpBar = document.getElementById('op-progress-bar');
    const elOpCrew = document.getElementById('op-crew-summary');
    if (elOpTotal) elOpTotal.textContent = `${totalOps.toLocaleString('id-ID')} Operator`;
    if (elOpComp) elOpComp.textContent = `${opCompleted.toLocaleString('id-ID')} (${opPct}%)`;
    if (elOpPend) elOpPend.textContent = `${opPending.toLocaleString('id-ID')} (${(100 - parseFloat(opPct)).toFixed(1)}%)`;
    if (elOpBar) elOpBar.style.width = `${opPct}%`;
    if (elOpCrew) {
      const simInfo = simulators.length > 0 ? ` • ${simulators.length} Sesi Simulator` : '';
      const hasCrewOverview = (crewA + crewB + crewC + crewD) > 0;
      elOpCrew.textContent = hasCrewOverview
        ? (`A: ${crewA} | B: ${crewB} | C: ${crewC}` + (crewD ? ` | D: ${crewD}` : '') + simInfo)
        : (`Training HE: ${heSplitOverview.training.length} | Assessment HE: ${heSplitOverview.assessment.length}` + simInfo);
    }

    const heAssessOverview = heSplitOverview.assessment;
    let intKompeten = 0;
    let intTidak = 0;
    heAssessOverview.forEach(it => {
      const ev = heEvalPassStatus(it);
      if (ev === 'pass') intKompeten++;
      else if (ev === 'fail') intTidak++;
    });
    const totalInt = heAssessOverview.length;
    const evalIntDenom = intKompeten + intTidak;
    const interviewPassPct = evalIntDenom > 0 ? ((intKompeten / evalIntDenom) * 100).toFixed(1) : '0.0';

    const elIntTotal = document.getElementById('interview-total-count');
    const elIntKomp = document.getElementById('interview-kompeten-val');
    const elIntTidak = document.getElementById('interview-tidak-val');
    const elIntBar = document.getElementById('interview-progress-bar');

    if (elIntTotal) elIntTotal.textContent = `${totalInt.toLocaleString('id-ID')} Rekaman`;
    if (elIntKomp) elIntKomp.textContent = `${intKompeten.toLocaleString('id-ID')} (${interviewPassPct}%)`;
    if (elIntTidak) elIntTidak.textContent = `${intTidak.toLocaleString('id-ID')} (${evalIntDenom ? (100 - parseFloat(interviewPassPct)).toFixed(1) : '0.0'}%)`;
    if (elIntBar) elIntBar.style.width = `${interviewPassPct}%`;

    // ---- Top Unit Assessment HE (dari tab heRecord)
    const topOf = (arr, getter, n) => {
      const c = {}; arr.forEach(x => { const v = (getter(x) || '').toString().trim(); if (v) c[v] = (c[v] || 0) + 1; });
      return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, n);
    };
    const setTxt = (id, t) => { const e = document.getElementById(id); if (e) e.textContent = t; };
    const topUnits = topOf(heAssessOverview, it => it.unitName, 3);
    setTxt('interview-top-units', topUnits.length ? topUnits.map(([k, v]) => `${k} (${v})`).join(', ') : '-');

    // ---- Hasil asesmen online (tab assessmentResults)
    {
      let pass = 0, statusCount = 0, sum = 0, cnt = 0;
      assessmentRows.forEach(a => {
        const ps = (a.passStatus || a.result || a.status || '').toString().toLowerCase().trim();
        if (isPassStatus(ps)) {
          pass++;
          statusCount++;
        } else if (/tidak|belum|gagal|fail|false|remidi|remedial|\bnot\b/.test(ps)) {
          statusCount++;
        }
        const sc = parseScore(a.finalScore != null && a.finalScore !== '' ? a.finalScore : (a.score || a.nilai || a.postTestScore));
        if (!isNaN(sc)) { sum += sc; cnt++; }
      });
      setTxt('assess-total', assessmentRows.length
        ? `${assessmentRows.length.toLocaleString('id-ID')} hasil`
        : (assessments.length ? `${assessments.length.toLocaleString('id-ID')} baris sumber` : '0 Ujian'));
      setTxt('assess-pass', statusCount ? `${pass.toLocaleString('id-ID')} (${(pass / statusCount * 100).toFixed(1)}%)` : '—');
      setTxt('assess-avg', cnt ? (sum / cnt).toFixed(1) : '—');
      const bar = document.getElementById('assess-bar'); if (bar) bar.style.width = (statusCount ? pass / statusCount * 100 : 0) + '%';
      const tm = topOf(assessmentRows, a => a.certificateModuleName || a.moduleId, 2);
      setTxt('assess-top', tm.length ? tm.map(([k, v]) => `${k} (${v})`).join(', ') : '-');
    }

    // ---- Sesi simulator (tab simulatorResults)
    {
      const people = new Set(); simulators.forEach(s => { const id = (s.employeeId || s.employeeName || '').toString().trim(); if (id) people.add(id); });
      const tt = topOf(simulators, s => s.simulatorType, 3), tmat = topOf(simulators, s => s.simulatorMaterial, 2);
      setTxt('sim-total', `${simulators.length.toLocaleString('id-ID')} Sesi`);
      setTxt('sim-people', simulators.length ? people.size.toLocaleString('id-ID') : '-');
      setTxt('sim-types', tt.length ? tt.map(([k, v]) => `${k} (${v})`).join(', ') : '-');
      setTxt('sim-top', tmat.length ? tmat.map(([k, v]) => `${k} (${v})`).join(', ') : '-');
    }

    const elJobCount = document.getElementById('job-standards-count');
    const elJobRules = document.getElementById('job-matrix-rules');
    const elJobComp = document.getElementById('job-competency-count');
    const elJobMp = document.getElementById('job-manpower-count');
    if (elJobCount) elJobCount.textContent = `${jobStandards.length.toLocaleString('id-ID')} Posisi Jabatan`;
    if (elJobRules) elJobRules.textContent = `${jobXComp.length.toLocaleString('id-ID')} Pemetaan`;
    if (elJobComp) elJobComp.textContent = `${compList.length.toLocaleString('id-ID')} Standar Modul`;
    if (elJobMp) elJobMp.textContent = `${totalManpowerCount.toLocaleString('id-ID')} Karyawan`;

    // =========================================================================
    // 2. PANEL 2: RENCANA & ANGGARAN PELATIHAN (BUDGET 2027)
    // =========================================================================
    let totalAnggaran = 0;
    const deptBudgetMap = {};
    const topicBudgetMap = {};
    const topicTypeMap = {};
    const allBudgetDepts = new Set();
    const allBudgetTopics = new Set();
    let esdmTotal = 0;

    const hasEsdmKeyword = text => /\b(POP|POM|POU)\b/i.test(String(text || ''));
    budget.forEach(b => {
      const rawCost = b.hoCost;
      const cost = bersihkanRupiah(rawCost);
      totalAnggaran += cost;

      const dept = (b.divisionDepartment || b.department || 'Lainnya').toString().trim();
      if (dept) {
        allBudgetDepts.add(dept);
        deptBudgetMap[dept] = (deptBudgetMap[dept] || 0) + cost;
      }

      const topic = (b.topicTitle || b.trainingName || 'Lainnya').toString().trim();
      if (topic) {
        allBudgetTopics.add(topic);
        topicBudgetMap[topic] = (topicBudgetMap[topic] || 0) + cost;
        topicTypeMap[topic] = b.type || b.category || 'Learning';
      }

      if (hasEsdmKeyword(topic)) {
        esdmTotal += cost;
      }
    });

    const totalRencana = budget.length;
    const rataRata = totalRencana > 0 ? totalAnggaran / totalRencana : 0;

    lazyPanel(4, () => {
    // 5 KPI Cards di Panel Budget
    const elAnggaran = document.getElementById('kpiAnggaran');
    const elRencana = document.getElementById('kpiRencana');
    const elRataRata = document.getElementById('kpiRataRata');
    const elDept = document.getElementById('kpiDept');
    const elTopik = document.getElementById('kpiTopik');
    const elTotalBadge = document.getElementById('budget-total-badge');

    if (elAnggaran) elAnggaran.textContent = formatIDR(totalAnggaran);
    if (elRencana) elRencana.textContent = totalRencana.toLocaleString('id-ID');
    if (elRataRata) elRataRata.textContent = formatIDR(rataRata);
    if (elDept) elDept.textContent = allBudgetDepts.size.toLocaleString('id-ID');
    if (elTopik) elTopik.textContent = allBudgetTopics.size.toLocaleString('id-ID');
    if (elTotalBadge) elTotalBadge.textContent = 'Rp' + (totalAnggaran / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' Juta';

    // Top 14 Departemen Table & Visual Bars
    const sortedDepts = Object.entries(deptBudgetMap).sort((a, b) => b[1] - a[1]).slice(0, 14);
    const maxDeptVal = sortedDepts.length > 0 ? sortedDepts[0][1] : 1;

    const deptTbody = document.getElementById('budget-dept-tbody');
    if (deptTbody && sortedDepts.length > 0) {
      deptTbody.innerHTML = sortedDepts.map(([deptName, val], idx) => {
        const pct = totalAnggaran > 0 ? ((val / totalAnggaran) * 100).toFixed(1) : '0.0';
        return `<tr class="hover:bg-surface-container-low transition-colors">
          <td class="py-2 px-3 font-medium">${idx + 1}. ${escHtml(deptName)}</td>
          <td class="py-2 px-3 text-right font-mono font-semibold">${formatIDR(val)}</td>
          <td class="py-2 px-3 text-right font-mono">${pct}%</td>
          <td class="py-2 px-3"><div class="w-full bg-surface-container h-2 rounded overflow-hidden"><div class="bg-secondary h-full rounded" style="width: ${Math.min(100, parseFloat(pct) * 4)}%;"></div></div></td>
        </tr>`;
      }).join('');
    }

    const deptBars = document.getElementById('budget-dept-bars');
    if (deptBars && sortedDepts.length > 0) {
      deptBars.innerHTML = sortedDepts.slice(0, 10).map(([deptName, val], idx) => {
        const pct = totalAnggaran > 0 ? ((val / totalAnggaran) * 100).toFixed(1) : '0.0';
        const widthPct = maxDeptVal > 0 ? ((val / maxDeptVal) * 100).toFixed(1) : '0';
        const barColor = idx === 0 ? 'bg-primary text-on-primary' : (idx < 4 ? 'bg-secondary text-on-secondary' : (idx < 7 ? 'bg-surface-tint text-on-primary' : 'bg-outline-variant'));
        return `<div class="flex items-center gap-2 font-body-sm text-body-sm">
          <span class="w-36 truncate text-on-surface" title="${escHtml(deptName)}">${escHtml(deptName)}</span>
          <div class="flex-1 bg-surface-container h-4 rounded overflow-hidden">
            <div class="${barColor} h-full rounded flex items-center justify-end pr-1 font-mono text-[12px]" style="width: ${widthPct}%;">${idx < 7 ? formatShortMillion(val) : ''}</div>
          </div>
          <span class="font-mono text-label-sm text-on-surface-variant w-10 text-right">${pct}%</span>
        </div>`;
      }).join('');
    }

    // Top 3 Konsentrasi
    const top3Sum = sortedDepts.slice(0, 3).reduce((acc, cur) => acc + cur[1], 0);
    const top3Pct = totalAnggaran > 0 ? ((top3Sum / totalAnggaran) * 100).toFixed(1) : '0.0';
    const elTop3Lbl = document.getElementById('budget-top3-label');
    const elTop3Val = document.getElementById('budget-top3-val');
    if (elTop3Lbl) elTop3Lbl.textContent = `Top 3 departemen: ${top3Pct}%`;
    if (elTop3Val) elTop3Val.textContent = formatIDR(top3Sum);

    // Top 14 Topik Table & Bars
    const sortedTopics = Object.entries(topicBudgetMap).sort((a, b) => b[1] - a[1]).slice(0, 14);
    const maxTopicVal = sortedTopics.length > 0 ? sortedTopics[0][1] : 1;

    const topicTbody = document.getElementById('budget-topic-tbody');
    if (topicTbody && sortedTopics.length > 0) {
      topicTbody.innerHTML = sortedTopics.map(([topicName, val], idx) => {
        const pct = totalAnggaran > 0 ? ((val / totalAnggaran) * 100).toFixed(1) : '0.0';
        const tType = topicTypeMap[topicName] || 'External';
        const isMandatory = hasEsdmKeyword(topicName) || topicName.toUpperCase().includes('K3');
        const badgeCls = isMandatory ? 'bg-error-container text-on-error-container font-semibold' : 'bg-secondary-fixed text-on-secondary-fixed font-semibold';
        return `<tr class="hover:bg-surface-container-low transition-colors">
          <td class="py-2 px-3 font-medium">${idx + 1}. ${escHtml(topicName)}</td>
          <td class="py-2 px-3 text-right font-mono font-semibold">${formatIDR(val)}</td>
          <td class="py-2 px-3 text-right font-mono">${pct}%</td>
          <td class="py-2 px-3 text-center"><span class="px-1.5 py-0.5 rounded ${badgeCls} font-label-sm text-label-sm">${escHtml(tType)}</span></td>
        </tr>`;
      }).join('');
    }

    const topicBars = document.getElementById('budget-topic-bars');
    if (topicBars && sortedTopics.length > 0) {
      topicBars.innerHTML = sortedTopics.slice(0, 10).map(([topicName, val], idx) => {
        const pct = totalAnggaran > 0 ? ((val / totalAnggaran) * 100).toFixed(1) : '0.0';
        const widthPct = maxTopicVal > 0 ? ((val / maxTopicVal) * 100).toFixed(1) : '0';
        const barColor = idx === 0 ? 'bg-primary text-on-primary' : (idx < 4 ? 'bg-secondary text-on-secondary' : (idx < 7 ? 'bg-surface-tint text-on-primary' : 'bg-outline-variant'));
        return `<div class="flex items-center gap-2 font-body-sm text-body-sm">
          <span class="w-40 truncate text-on-surface ${idx === 0 ? 'font-medium' : ''}" title="${escHtml(topicName)}">${idx + 1}. ${escHtml(topicName)}</span>
          <div class="flex-1 bg-surface-container h-4 rounded overflow-hidden">
            <div class="${barColor} h-full rounded flex items-center justify-end pr-1 font-mono text-[12px]" style="width: ${widthPct}%;">${idx < 7 ? formatShortMillion(val) : ''}</div>
          </div>
          <span class="font-mono text-label-sm text-on-surface-variant w-10 text-right">${pct}%</span>
        </div>`;
      }).join('');
    }

    if (sortedTopics.length > 0) {
      const top1Name = sortedTopics[0][0];
      const top1Pct = totalAnggaran > 0 ? ((sortedTopics[0][1] / totalAnggaran) * 100).toFixed(1) : '0.0';
      const elTop1 = document.getElementById('budget-top1-topic');
      if (elTop1) elTop1.textContent = `${top1Name.substring(0, 24)} (${top1Pct}%)`;
    }

    const elEsdm = document.getElementById('budget-esdm-val');
    if (elEsdm && esdmTotal > 0) {
      const esdmPct = totalAnggaran > 0 ? ((esdmTotal / totalAnggaran) * 100).toFixed(1) : '0.0';
      elEsdm.textContent = `${formatIDR(esdmTotal)} (${esdmPct}%)`;
    }
    }, 'budget');

    // Siapkan daftar manpower terdeduplikasi untuk modal rumus, Matriks Karyawan, & modul tambahan
    window.allManpowerList = allManpower;
    window.internalManpowerList = internalManpower;
    window.mitraManpowerList = mitraManpower;

    // Daftarkan render malas untuk seluruh panel aktif
    if (typeof renderOperatorFleetDashboard === 'function') {
      lazyPanel(5, () => renderOperatorFleetDashboard(operators));
    }
    if (typeof renderManpowerDemographicsDashboard === 'function') {
      lazyPanel(6, () => renderManpowerDemographicsDashboard(allManpower, internalManpower, mitraManpower));
    }

    const headerLiveDot = document.getElementById('header-live-dot');
    const headerLiveText = document.getElementById('header-live-text');
    if (headerLiveText) headerLiveText.textContent = 'Tersinkron';
    if (headerLiveDot) headerLiveDot.className = 'w-1.5 h-1.5 rounded-full bg-on-tertiary-container animate-pulse';

    if (typeof renderTrainingMatrixTab === 'function') {
      lazyPanel(1, () => renderTrainingMatrixTab(activeTrainingMatrixTab, data), 'matrix');
    }
    if (typeof renderTrainerActivityDashboard === 'function') {
      lazyPanel(11, () => renderTrainerActivityDashboard(data));
    }
    if (typeof renderExecutiveSummary === 'function') {
      lazyPanel(9, () => renderExecutiveSummary(data));
    }
    if (typeof renderEmployeeMatrixDashboard === 'function') {
      lazyPanel(12, () => renderEmployeeMatrixDashboard(data));
    }
  }


  // =========================================================================
  // KONEKSI DATA: GOOGLE SHEETS VIA APPS SCRIPT (READ-ONLY)
  // =========================================================================
  async function idbOpen() {
    return new Promise(res => {
      if (!window.indexedDB) return res(null);
      const rq = indexedDB.open(IDB_NAME, 1);
      rq.onupgradeneeded = e => e.target.result.createObjectStore(IDB_STORE);
      rq.onsuccess = e => res(e.target.result);
      rq.onerror = () => res(null);
    });
  }
  async function cacheGet(key) {
    try {
      const db = await idbOpen(); if (!db) return null;
      return await new Promise(res => {
        const rq = db.transaction(IDB_STORE).objectStore(IDB_STORE).get(key);
        rq.onsuccess = () => res(rq.result || null);
        rq.onerror = () => res(null);
      });
    } catch (e) { return null; }
  }
  async function cacheSet(key, val) {
    try {
      const db = await idbOpen(); if (!db) return;
      db.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE).put(val, key);
    } catch (e) { console.warn('Cache gagal:', e); }
  }

  const PAYLOADS = {};      // payload ringkas per tab (untuk cache)
  window.EXCEL_DATA = {};   // data siap pakai: { kunciTab: [ {kolom: nilai} ] }
  let isLoading = false;

  function hydrate(p) {
    const h = p.headers || [], rows = p.rows || [], out = new Array(rows.length);
    for (let i = 0; i < rows.length; i++) {
      const o = {}, r = rows[i];
      for (let c = 0; c < h.length; c++) o[h[c]] = r[c];
      out[i] = o;
    }
    return out;
  }
  function setPayload(key, p) { PAYLOADS[key] = p; window.EXCEL_DATA[key] = hydrate(p); }

  // Ambil satu atau beberapa tab. Timeout + 1x ulang, tanpa cache browser.
  const BIG_KEYS = ['trainingRealization', 'jobCompetencyStandards', 'manpowerInternal', 'manpowerMitra'];
  async function fetchJson(query, force, timeoutMs, retries) {
    if (!GAS_URL || /PASTE|ISI_URL/i.test(GAS_URL)) throw new Error('GAS_URL di index.html belum diisi.');
    let lastErr;
    for (let attempt = 0; attempt <= (retries == null ? 1 : retries); attempt++) {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), timeoutMs || 150000);
      try {
        const url = GAS_URL + '?' + query + (force ? '&nocache=1' : '') + '&_=' + Date.now();
        const res = await fetch(url, { cache: 'no-store', signal: ctl.signal });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const text = await res.text();
        let j;
        try { j = JSON.parse(text); }
        catch (e) { throw new Error('Respons bukan JSON (cek deploy Web App: akses "Siapa saja", versi terbaru)'); }
        return j;
      } catch (e) {
        lastErr = e.name === 'AbortError' ? new Error('Waktu habis (data terlalu besar / server lambat)') : e;
        if (attempt < (retries == null ? 1 : retries)) await new Promise(r => setTimeout(r, 1500));
      } finally { clearTimeout(timer); }
    }
    throw lastErr;
  }
  // Tab sangat besar diambil bertahap (per 12.000 baris) dengan antrean paralel terkendali
  const PAGED = { trainingRealization: 12000, jobCompetencyStandards: 12000 };
  const PAGED_CONCURRENCY = 3;
  async function fetchPage(key, force, off, lim, timeoutMs, retries) {
    const j = await fetchJson('sheet=' + encodeURIComponent(key) + '&offset=' + off + '&limit=' + lim, force, timeoutMs, retries);
    if (!j.success) throw new Error(j.error || ('Gagal membaca tab ' + key));
    return j;
  }
  async function fetchPaged(key, force, lim) {
    const first = await fetchPage(key, force, 0, lim, 150000, 1);
    // Apps Script versi lama mengabaikan offset/limit dan tidak mengirim "total": pakai apa adanya
    if (first.found === false || first.importPending || typeof first.total !== 'number' || first.hasMore === false) {
      if (first && Array.isArray(first.rows)) first.total = first.rows.length;
      return first;
    }
    const step = (typeof first.nextOffset === 'number' && first.nextOffset > 0) ? first.nextOffset : lim;
    const offs = [];
    for (let o = step; o < first.total; o += lim) offs.push(o);
    if (!offs.length) {
      first.total = first.rows ? first.rows.length : 0;
      first.hasMore = false;
      return first;
    }

    const isPhysicalPaged = first.paged === true;
    const pages = new Array(offs.length);
    let nextIdx = 0;
    let stopFrom = offs.length;

    const isEmptyPage = pg => !!pg && (!pg.rows || pg.rows.length === 0) && (pg.sourceNonEmptyRows == null ? true : pg.sourceNonEmptyRows === 0);
    const hasTrailingGap = pg => !!pg && ((pg.trailingEmptyRows || 0) > 0 || isEmptyPage(pg));
    const updateStopBound = idx => {
      if (!isPhysicalPaged) return;
      const pg = pages[idx];
      if (!pg) return;
      if (pg.hasMore === false) {
        stopFrom = Math.min(stopFrom, idx + 1);
        return;
      }
      const prevPg = idx === 0 ? first : pages[idx - 1];
      const nextPg = idx + 1 < pages.length ? pages[idx + 1] : null;
      // Berhenti otomatis bila melewati akhir data (1 halaman penuh >=1.000 baris kosong berturut-turut, atau kosong setelah ekor kosong)
      if (isEmptyPage(pg) && ((pg.physicalRows || lim) >= 1000 || hasTrailingGap(prevPg))) {
        stopFrom = Math.min(stopFrom, idx + 1);
      }
      if (nextPg && isEmptyPage(nextPg) && hasTrailingGap(pg)) {
        stopFrom = Math.min(stopFrom, idx + 2);
      }
    };

    const workerCount = Math.min(PAGED_CONCURRENCY, offs.length);
    const workers = [];
    for (let w = 0; w < workerCount; w++) {
      workers.push((async () => {
        while (true) {
          const idx = nextIdx;
          if (idx >= stopFrom) break;
          nextIdx++;
          try {
            const pg = await fetchPage(key, force, offs[idx], lim, 90000, 1);
            pages[idx] = pg;
            updateStopBound(idx);
          } catch (err) {
            stopFrom = 0;
            throw err;
          }
        }
      })());
    }
    await Promise.all(workers);

    const sig = (first.headers || []).join('|');
    let totalNonEmpty = typeof first.sourceNonEmptyRows === 'number' ? first.sourceNonEmptyRows : (first.rows ? first.rows.length : 0);
    let totalWithoutMapped = typeof first.rowsWithoutMappedValues === 'number' ? first.rowsWithoutMappedValues : 0;
    for (let i = 0; i < pages.length; i++) {
      const pg = pages[i];
      if (!pg) continue;
      if ((pg.headers || []).join('|') !== sig) throw new Error('Kolom berbeda antar potongan data');
      for (let r = 0; r < pg.rows.length; r++) first.rows.push(pg.rows[r]);
      if (typeof pg.sourceNonEmptyRows === 'number') totalNonEmpty += pg.sourceNonEmptyRows;
      if (typeof pg.rowsWithoutMappedValues === 'number') totalWithoutMapped += pg.rowsWithoutMappedValues;
    }
    first.sourceNonEmptyRows = totalNonEmpty;
    first.rowsWithoutMappedValues = totalWithoutMapped;
    first.total = first.rows.length;
    first.hasMore = false;
    return first;
  }
  async function fetchSheet(key, force) {
    if (PAGED[key]) return fetchPaged(key, force, PAGED[key]);
    const big = BIG_KEYS.includes(key);
    const j = await fetchJson('sheet=' + encodeURIComponent(key), force, big ? 120000 : 60000, 1);
    if (!j.success) {
      if (/Kunci tab tidak dikenal/i.test(j.error || '') || /belum ada/i.test(j.error || '')) {
        return { success: true, key: key, found: false, headers: [], labels: [], rows: [] };
      }
      throw new Error(j.error || ('Gagal membaca tab ' + key));
    }
    return j;
  }

  function setLoadingUi(pct, status, detail) {
    const bar = document.getElementById('spreadsheet-progress-bar');
    const p = document.getElementById('spreadsheet-loading-pct');
    const s = document.getElementById('spreadsheet-loading-status');
    const d = document.getElementById('spreadsheet-loading-detail');
    if (bar) bar.style.width = pct + '%';
    if (p) p.textContent = pct + '%';
    if (s && status) s.textContent = status;
    if (d && detail) d.textContent = detail;
  }
  function hideOverlay() {
    const o = document.getElementById('spreadsheet-loading-overlay');
    if (!o) return;
    o.classList.add('opacity-0', 'transition-opacity', 'duration-500');
    setTimeout(() => { o.classList.add('hidden'); o.classList.remove('opacity-0'); }, 500);
  }
  function showLoadError(msg) {
    const o = document.getElementById('spreadsheet-loading-overlay');
    if (!o) return;
    o.classList.remove('hidden', 'opacity-0');
    o.innerHTML = `<div class="max-w-md"><span class="material-symbols-outlined text-error text-[48px]">cloud_off</span>
      <p class="font-headline-sm text-headline-sm text-on-surface font-bold mt-2">Gagal memuat data Google Sheets</p>
      <p class="font-body-sm text-body-sm text-on-surface-variant mt-2"></p>
      <button type="button" onclick="location.reload()" class="mt-4 px-space-md py-2 rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold cursor-pointer">Coba lagi</button></div>`;
    o.querySelector('p.font-body-sm').textContent = msg;
  }

  // Deteksi departemen di luar 16 definisi resmi tanpa memutasi DEPT_DEFINITIONS
  function syncDepartments(data) {
    const unmapped = new Set();
    const ignored = new Set(['', '-', '—', '–', 'n/a', 'na', 'none', 'null', 'lainnya', 'perlu verifikasi']);
    ['manpowerInternal', 'manpowerMitra', 'trainingRealization'].forEach(k => (data && data[k] || []).forEach(r => {
      const d = (r.department || '').toString().replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
      if (!d || ignored.has(d.toLowerCase())) return;
      if (!matchDepartment(d)) unmapped.add(d);
    }));
    window.UNMAPPED_DEPARTMENTS = Array.from(unmapped).sort((a, b) => a.localeCompare(b, 'id'));
  }

  // Tampilkan tahun anggaran dominan hanya pada elemen target tahun anggaran (tidak menimpa teks tanggal di panel lain)
  function applyBudgetYear(budget) {
    const cnt = {};
    (budget || []).forEach(b => { const y = String(b.year || '').trim(); if (/^\d{4}$/.test(y)) cnt[y] = (cnt[y] || 0) + 1; });
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    const yearText = top ? top[0] : '';
    const bty = document.getElementById('budget-tab-year');
    if (bty) bty.textContent = yearText;
    document.querySelectorAll('[data-budget-year]').forEach(el => { el.textContent = yearText; });
  }

  // =========================================================================
  // TAB "DATA SPREADSHEET": tampilkan SEMUA tab & kolom apa adanya
  // =========================================================================
  const TAB_LABELS = {
    trainingRealization: 'Realisasi Pelatihan',
    trainingBudget: 'Anggaran Pelatihan',
    manpower: 'Manpower',
    manpowerInternal: 'Manpower Internal',
    manpowerMitra: 'Manpower Mitra',
    competencyList: 'Daftar Kompetensi',
    heRecord: 'HE Record (Operator)',
    jobStandards: 'Standar Jabatan',
    jobCompetencyStandards: 'Standar Jabatan × Kompetensi',
    assessmentResults: 'Hasil Asesmen',
    simulatorResults: 'Hasil Simulator',
    trainerActivity: 'Aktivitas Trainer',
    summary: 'Summary',
    schedule: 'Schedule'
  };
  const EX_PAGE = 50;
  let exKey = null, exPage = 0, exQuery = '', exFiltered = [], exTimer = null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function exFilter() {
    const rows = window.EXCEL_DATA[exKey] || [];
    const q = exQuery.trim().toLowerCase();
    exFiltered = !q ? rows : rows.filter(r => { for (const k in r) { if (String(r[k]).toLowerCase().includes(q)) return true; } return false; });
  }
  function renderExplorerTable() {
    const p = PAYLOADS[exKey]; if (!p) return;
    const heads = p.labels && p.labels.length === p.headers.length ? p.labels : p.headers;
    document.getElementById('explorer-thead').innerHTML = '<tr><th class="py-2.5 px-3 text-right text-outline">#</th>' + heads.map(x => `<th class="py-2.5 px-3">${esc(x)}</th>`).join('') + '</tr>';
    const total = exFiltered.length, start = window.__csvAll ? 0 : exPage * EX_PAGE, slice = exFiltered.slice(start, window.__csvAll ? undefined : start + EX_PAGE);
    document.getElementById('explorer-tbody').innerHTML = slice.length
      ? slice.map((r, i) => `<tr class="hover:bg-surface-container-low"><td class="py-2 px-3 text-right font-mono text-outline">${start + i + 1}</td>` + p.headers.map(k => `<td class="py-2 px-3">${esc(r[k])}</td>`).join('') + '</tr>').join('')
      : `<tr><td class="py-6 px-3 text-center text-on-surface-variant" colspan="${p.headers.length + 1}">${p.found === false ? 'Tab ini belum ada di spreadsheet.' : 'Tidak ada data yang cocok.'}</td></tr>`;
    document.getElementById('explorer-range').textContent = total ? `Baris ${start + 1}–${Math.min(total, start + EX_PAGE)} dari ${total.toLocaleString('id-ID')}` + (exQuery ? ' (hasil pencarian)' : '') : '0 baris';
    document.getElementById('explorer-prev').disabled = exPage === 0;
    document.getElementById('explorer-next').disabled = start + EX_PAGE >= total;
  }
  function renderExplorerChips() {
    const box = document.getElementById('explorer-chips'); if (!box) return;
    box.innerHTML = SHEET_KEYS.map(k => {
      const n = (window.EXCEL_DATA[k] || []).length, missing = PAYLOADS[k] && PAYLOADS[k].found === false;
      const act = k === exKey ? 'bg-primary text-on-primary shadow-sm' : 'bg-surface-container-high text-on-surface hover:bg-surface-variant';
      return `<button type="button" data-k="${k}" class="px-2.5 py-1 rounded-full font-label-sm text-label-sm font-semibold transition-all ${act}">${esc(TAB_LABELS[k] || k)} <span class="opacity-70 font-mono">${missing ? 'tidak ada' : n.toLocaleString('id-ID')}</span></button>`;
    }).join('');
    box.querySelectorAll('button').forEach(b => b.onclick = () => { exKey = b.dataset.k; exPage = 0; exQuery = ''; document.getElementById('explorer-search').value = ''; renderExplorer(); });
  }
  function renderExplorer() {
    if (!document.getElementById('explorer-chips')) return;
    if (!exKey || !SHEET_KEYS.includes(exKey)) exKey = SHEET_KEYS.find(k => (window.EXCEL_DATA[k] || []).length) || SHEET_KEYS[0];
    exFilter(); renderExplorerChips(); renderExplorerTable();
    const found = SHEET_KEYS.filter(k => (window.EXCEL_DATA[k] || []).length).length;
    document.getElementById('explorer-subtitle').textContent = `${found} dari ${SHEET_KEYS.length} tab berisi data • klik nama tab untuk melihat seluruh kolom dan baris`;
  }
  document.getElementById('explorer-search').addEventListener('input', e => { clearTimeout(exTimer); exTimer = setTimeout(() => { exQuery = e.target.value; exPage = 0; exFilter(); renderExplorerTable(); }, 250); });
  document.getElementById('explorer-prev').onclick = () => { if (exPage > 0) { exPage--; renderExplorerTable(); } };
  document.getElementById('explorer-next').onclick = () => { exPage++; renderExplorerTable(); };


  function renderNow() {
    const d = window.EXCEL_DATA;
    syncDepartments(d);
    renderAllDashboardFromExcel(d);
    applyBudgetYear(d.trainingBudget || []);
    if (!document.getElementById('panel-data').classList.contains('hidden')) renderExplorer();
    const t = new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
    const upd = document.getElementById('data-updated-label');
    if (upd) upd.textContent = 'Diperbarui ' + t;
    if (typeof syncComplianceCardTimestamps === 'function') syncComplianceCardTimestamps();
    window.dispatchEvent(new Event('dash:rendered'));
  }

  function payloadSig(o) {
    const str = JSON.stringify(SHEET_KEYS.map(k => { const p = o && o[k]; return p ? [p.headers, p.rows] : null; }));
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return str.length + ':' + h;
  }
  async function fetchBatch(force, keys) {
    const j = await fetchJson('sheets=' + (keys || SHEET_KEYS).map(encodeURIComponent).join(','), force, 90000, 1);
    if (!j.success || !j.payloads) throw new Error(j.error || 'Respons batch tidak valid');
    return j;
  }

  async function loadAll(hasCache, force, silent) {
    if (isLoading) return;
    isLoading = true;
    const btn = document.getElementById('btn-refresh-icon');
    if (btn && !silent) btn.classList.add('animate-spin');
    const errors = [];
    const fresh = {};
    try {
      if (!hasCache) setLoadingUi(30, 'Membaca Google Sheets...', 'Satu permintaan untuk semua tab');
      // Tab kecil: 1 permintaan batch. Tab besar: permintaan sendiri-sendiri, paralel,
      // supaya satu tab yang lambat/gagal tidak menggagalkan semuanya.
      const smallKeys = SHEET_KEYS.filter(k => !BIG_KEYS.includes(k));
      const tasks = [];
      tasks.push((async () => {
        try {
          const j = await fetchBatch(force, smallKeys);
          Object.keys(j.payloads).forEach(k => { if (SHEET_KEYS.includes(k) && j.payloads[k] && j.payloads[k].success !== false) fresh[k] = j.payloads[k]; });
          Object.keys(j.errors || {}).forEach(k => errors.push(k + ': ' + j.errors[k]));
        } catch (e) {
          console.warn('Batch tab kecil gagal, ambil satu per satu:', e);
          await Promise.all(smallKeys.map(async key => {
            try { fresh[key] = await fetchSheet(key, force); }
            catch (e2) { errors.push(key + ': ' + e2.message); }
          }));
        }
      })());
      BIG_KEYS.forEach(key => tasks.push((async () => {
        try { fresh[key] = await fetchSheet(key, force); }
        catch (e) { errors.push(key + ': ' + e.message); console.warn(e); }
      })()));
      if (!hasCache) setLoadingUi(40, 'Membaca Google Sheets...', 'Tab besar dimuat paralel');
      await Promise.all(tasks);
      if (Object.keys(fresh).length === 0 && Object.keys(window.EXCEL_DATA).length === 0) {
        showLoadError(errors[0] || 'Tidak ada data yang bisa dibaca.');
        return;
      }
      // Jaga data lama: jika tab kini terbaca kosong (mis. IMPORTRANGE belum selesai) padahal sebelumnya berisi, pertahankan yang lama
      const keptStale = [];
      Object.keys(fresh).forEach(k => {
        const old = PAYLOADS[k], nw = fresh[k];
        const oldRows = old && Array.isArray(old.rows) ? old.rows.length : 0;
        const newRows = nw && Array.isArray(nw.rows) ? nw.rows.length : 0;
        if (oldRows > 0 && newRows === 0) { fresh[k] = old; keptStale.push(k); }
      });
      if (keptStale.length) { console.warn('Tab kosong dari server, data lama dipertahankan:', keptStale.join(', ')); errors.push('Data kosong dari server: ' + keptStale.join(', ')); }
      const sameAsCache = hasCache && !errors.length && window.__cachedSig && payloadSig(fresh) === window.__cachedSig;
      if (sameAsCache) {
        hideOverlay();
        window.__lastDataSyncDate = new Date();
        const upd = document.getElementById('data-updated-label');
        if (upd) upd.textContent = 'Diperbarui ' + window.__lastDataSyncDate.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
        if (typeof syncComplianceCardTimestamps === 'function') syncComplianceCardTimestamps();
        if (!silent) showToastNotification('Data sudah terbaru');
      } else {
        window.__lastDataSyncDate = new Date();
        Object.keys(fresh).forEach(k => setPayload(k, fresh[k]));
        window.__cachedSig = payloadSig(PAYLOADS);
        renderNow();
        hideOverlay();
        cacheSet(CACHE_KEY, PAYLOADS);
        markFreshness(errors);
        if (errors.length) showToastNotification('Sebagian tab gagal dimuat: ' + errors.length + ' (lihat konsol)');
        else if (!silent) showToastNotification('Data Google Sheets berhasil diperbarui');
      }
    } finally {
      isLoading = false;
      if (btn) btn.classList.remove('animate-spin');
    }
  }

  
  // Beri tanda jelas jika ada tab yang gagal diperbarui (data lama dipakai)
  function markFreshness(errors) {
    const upd = document.getElementById('data-updated-label');
    if (!upd) return;
    const base = upd.textContent.replace(/ · ⚠.*$/, '');
    if (errors && errors.length) {
      upd.textContent = base + ' · ⚠ ' + errors.length + ' tab gagal diperbarui';
      upd.title = errors.join('\n');
      upd.classList.remove('hidden', 'lg:inline'); upd.classList.add('inline');
    } else { upd.textContent = base; upd.title = ''; }
  }
  window.refreshData = () => loadAll(true, true);

  // Auto-refresh: tiap 5 menit (saat tab terlihat) dan saat tab dibuka kembali
  const AUTO_REFRESH_MS = 5 * 60 * 1000;
  let lastAutoLoad = Date.now();
  function autoRefresh() {
    if (document.hidden || isLoading) return;
    lastAutoLoad = Date.now();
    loadAll(true, false, true);
  }
  setInterval(autoRefresh, AUTO_REFRESH_MS);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - lastAutoLoad > 60 * 1000) autoRefresh();
  });

  // =========================================================================
  // MATRIKS KOMPETENSI TRAINING KARYAWAN (MANPOWER x JSxCOMP)
  // =========================================================================
  let empMatrixScope = 'safety';     // 'safety' | 'other' | 'all'
  let empMatrixSource = 'internal';   // 'internal' | 'mitra' | 'all'
  let empMatrixSearch = '';
  let empMatrixDept = 'ALL';
  let empMatrixStatus = 'ALL';
  let empMatrixPage = 1;
  let empMatrixPageSize = 50;
  let empMatrixSort = null;          // null | 'asc' | 'desc' (pencapaian wajib)
  let empKpiBasis = 'cols';          // 'cols' = hanya modul di tabel | 'all' = semua kewajiban jabatan
  let empMatrixCachedRows = [];      // Evaluated employee rows
  let empMatrixActiveModules = [];   // Active training module columns

  // Master Katalog Safety Mandatory (18 modul keselamatan kerja utama — selaras dengan TRAINING_MATRIX_INTERNAL)
  const EMP_MATRIX_SAFETY_CATALOG = [
    { code: 'PGP-SAF-001', name: 'Baseline Risk & Opportunity Assessment (BROA)', short: 'BROA', safety: true },
    { code: 'PGP-ERT-001', name: 'Basic Fire Fighting Training', short: 'Basic Fire Fighting', safety: true },
    { code: 'PGP-ERT-002', name: 'Basic First Aid Training', short: 'Basic First Aid', safety: true },
    { code: 'MCG-SYS-008', name: 'Critical Risk Management (CRM) - PERIKSA', short: 'CRM - PERIKSA', safety: true },
    { code: 'MCG-SAF-005', name: 'Fatigue Management & Fit to Work Awareness', short: 'Fatigue Mgmt', safety: true },
    { code: 'PGP-SAF-003', name: 'Geotechnical Hazard Awareness', short: 'Geotech Hazard', safety: true },
    { code: 'MCG-SAF-007', name: 'Hand Injury Prevention Awareness', short: 'Hand Injury', safety: true },
    { code: 'MCG-SAF-001', name: 'Hazard Awareness (Radiasi, Chemical)', short: 'Hazard Awareness', safety: true },
    { code: 'MCG-ENV-003', name: 'Hazardous Material & Waste Management Training', short: 'Hazmat & Waste', safety: true },
    { code: 'MCG-CRS-007', name: 'Isolation and Lock Out Tag Out (LOTO 1) Training', short: 'LOTO 1', safety: true },
    { code: 'PGP-CRS-002', name: 'Isolation and Lock Out Tag Out (LOTO 2) Training', short: 'LOTO 2', safety: true },
    { code: 'PGP-SAF-006', name: 'Manual Handling & Ergonomic Training', short: 'Manual Handling', safety: true },
    { code: 'MCG-ENV-004', name: 'Safety Data Sheet (SDS) Awareness', short: 'SDS Awareness', safety: true },
    { code: 'MCG-SAF-009', name: 'Spotter & Blindspot Awareness', short: 'Spotter & Blindspot', safety: true },
    { code: 'PGP-SAF-004', name: 'Traffic Management Training', short: 'Traffic Mgmt', safety: true },
    { code: 'MCG-CRS-004', name: 'Working at Confined Space Training', short: 'Confined Space', safety: true },
    { code: 'MCG-CRS-013', name: 'Working at Height Training', short: 'Working at Height', safety: true },
    { code: 'MCG-CRS-014', name: 'Working at Near Water Training', short: 'Near Water', safety: true }
  ];

  // Master Modul Di Luar 18 Safety Mandatory (Induksi, DDT, Safety Leadership, Teknis, Sertifikasi, Eksternal)
  const EMP_MATRIX_OTHER_CATALOG = [
    { code: 'PGP-IND-001', name: 'General OHSE Induction', short: 'General Induction', safety: false },
    { code: 'PGP-IND-002', name: 'HR Induction', short: 'HR Induction', safety: false },
    { code: 'MCG-SAF-014', name: 'Safety Leadership Training', short: 'Safety Leadership', safety: false },
    { code: 'MCG-SAF-013', name: 'Defensive Driving Training - Light Vehicle Training', short: 'DDT Light Vehicle', safety: false },
    { code: 'MCG-SAF-012', name: 'Defensive Driving Training - DT & Manhaul Training', short: 'DDT DT/Manhaul', safety: false },
    { code: 'MCG-SAF-020', name: 'ICAM - Basic Investigator - Internal', short: 'ICAM Basic', safety: false },
    { code: 'MCG-SAF-021', name: 'ICAM - Lead Investigator - External', short: 'ICAM Lead', safety: false },
    { code: 'PGP-CSR-001', name: 'Sertifikasi Community Development Officer (CDO)', short: 'Sertifikasi CDO', safety: false },
    { code: 'MCG-OPS-001', name: 'Pengawas Operasional Pertama (POP) - ESDM', short: 'POP ESDM', safety: false },
    { code: 'MCG-OPS-002', name: 'Pengawas Operasional Madya (POM) - ESDM', short: 'POM ESDM', safety: false },
    { code: 'MCG-OPR-001', name: 'SIO Operator Alat Berat (Excavator / Dozer)', short: 'SIO Alat Berat', safety: false },
    { code: 'MCG-ENG-001', name: 'K3 Listrik & Teknisi Listrik Tambang', short: 'K3 Listrik', safety: false },
    { code: 'MCG-ENG-002', name: 'SIO Boiler & Bejana Tekan', short: 'SIO Boiler', safety: false },
    { code: 'MCG-ENG-003', name: 'SIO Crane & Rigger Operator', short: 'SIO Crane/Rigger', safety: false },
    { code: 'MCG-PRO-001', name: 'ICMC Sianida & Safe Handling', short: 'ICMC Sianida', safety: false },
    { code: 'MCG-MIN-001', name: 'KJL Juru Ledak & Blasting Safety', short: 'KJL Peledakan', safety: false },
    { code: 'MCG-SCM-001', name: 'Supply Chain & Material Storage', short: 'Supply Chain', safety: false },
    { code: 'MCG-HRD-001', name: 'Supervisory Leadership & Communication', short: 'Leadership', safety: false }
  ];

  window.setEmpMatrixScope = function(scope) {
    empMatrixScope = scope;
    empMatrixPage = 1;
    updateEmpMatrixScopeUI();
    renderEmployeeMatrixDashboard(window.EXCEL_DATA || {});
  };

  window.setEmpMatrixSource = function(src) {
    empMatrixSource = src;
    empMatrixPage = 1;
    updateEmpMatrixSourceUI();
    renderEmployeeMatrixDashboard(window.EXCEL_DATA || {});
  };

  function updateEmpMatrixScopeUI() {
    ['safety', 'other', 'all'].forEach(k => {
      const btn = document.getElementById('btn-scope-' + k);
      if (btn) btn.classList.toggle('is-active', k === empMatrixScope);
    });
  }

  function updateEmpMatrixSourceUI() {
    ['internal', 'mitra', 'all'].forEach(k => {
      const btn = document.getElementById('btn-mp-' + k);
      if (btn) btn.classList.toggle('is-active', k === empMatrixSource);
    });
  }

  window.onEmpMatrixSearch = function(val) {
    empMatrixSearch = String(val || '').trim().toLowerCase();
    empMatrixPage = 1;
    applyAndRenderEmpMatrix();
  };

  window.onEmpMatrixFilterChange = function() {
    empMatrixDept = document.getElementById('emp-matrix-dept-select')?.value || 'ALL';
    empMatrixStatus = document.getElementById('emp-matrix-status-select')?.value || 'ALL';
    empMatrixPage = 1;
    applyAndRenderEmpMatrix();
  };

  window.onEmpMatrixPageSizeChange = function(val) {
    empMatrixPageSize = parseInt(val, 10) || 50;
    empMatrixPage = 1;
    applyAndRenderEmpMatrix();
  };

  window.changeEmpMatrixPage = function(delta) {
    empMatrixPage += delta;
    applyAndRenderEmpMatrix();
  };

  window.resetEmpMatrixFilters = function() {
    const searchInput = document.getElementById('emp-matrix-search');
    const deptSelect = document.getElementById('emp-matrix-dept-select');
    const statusSelect = document.getElementById('emp-matrix-status-select');
    if (searchInput) searchInput.value = '';
    if (deptSelect) deptSelect.value = 'ALL';
    if (statusSelect) statusSelect.value = 'ALL';
    empMatrixSearch = '';
    empMatrixDept = 'ALL';
    empMatrixStatus = 'ALL';
    empMatrixPage = 1;
    applyAndRenderEmpMatrix();
  };

  function cleanTopic(str) {
    return (str || '')
      .toString()
      .toLowerCase()
      .replace(/\u00a0/g, ' ')
      .replace(/[\r\n\t]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function renderEmployeeMatrixDashboard(data) {
    const d = data || window.EXCEL_DATA || {};
    const thead = document.getElementById('emp-matrix-thead');
    const tbody = document.getElementById('emp-matrix-tbody');
    if (!thead || !tbody) return;

    // 1. Ambil data sheet
    const mpInternal = getSheetData(d, 'manpowerInternal', 'manpower_internal');
    const mpMitra = getSheetData(d, 'manpowerMitra', 'manpower_mitra');
    const compList = getSheetData(d, 'competencyList');
    const jobXComp = getSheetData(d, 'jobCompetencyStandards');
    const realisasi = getSheetData(d, 'trainingRealization');

    // Peta silang kode <-> nama kompetensi dari Competency List (selaras dengan panel Kepatuhan)
    const competencyCodesByName = new Map();
    const competencyNamesByCode = new Map();
    (compList || []).forEach(c => {
      const name = cleanTopic(c.competencyName);
      if (!name) return;
      ['paniCompetencyCode', 'mdkaCompetencyCode'].forEach(field => {
        const code = String(c[field] || '').trim().toUpperCase();
        if (!code || code === '-') return;
        if (!competencyCodesByName.has(name)) competencyCodesByName.set(name, new Set());
        competencyCodesByName.get(name).add(code);
        if (!competencyNamesByCode.has(code)) competencyNamesByCode.set(code, new Set());
        competencyNamesByCode.get(code).add(name);
      });
    });

    // 2. Tentukan daftar kolom modul pelatihan aktif berdasarkan scope
    const safetySet = new Set(EMP_MATRIX_SAFETY_CATALOG.map(m => cleanTopic(m.name)));
    const otherCatalogMeta = new Map(EMP_MATRIX_OTHER_CATALOG.map(m => [cleanTopic(m.name), m]));
    const otherMap = new Map();
    const shortJcsLabel = name => {
      const s = String(name || '').trim();
      return s.length > 26 ? s.slice(0, 23) + '...' : s;
    };

    // Ketika jobCompetencyStandards tersedia, kolom Non-Safety/Semua dibangun langsung dari topik nyata di JCS
    if (Array.isArray(jobXComp) && jobXComp.length > 0) {
      jobXComp.forEach(rule => {
        const rawName = (rule.trainingName || rule.trainingTopic || rule.competency || '').toString().trim();
        const trnKey = cleanTopic(rawName);
        if (!trnKey || safetySet.has(trnKey) || otherMap.has(trnKey)) return;
        const meta = otherCatalogMeta.get(trnKey);
        const knownCodes = competencyCodesByName.get(trnKey);
        const derivedCode = (rule.code && rule.code !== '-' ? rule.code : '')
          || (meta && meta.code !== '-' ? meta.code : '')
          || (knownCodes && knownCodes.size ? Array.from(knownCodes)[0] : '-');
        otherMap.set(trnKey, {
          code: derivedCode || '-',
          name: meta ? meta.name : rawName,
          short: meta ? meta.short : shortJcsLabel(rawName),
          safety: false
        });
      });
    } else {
      EMP_MATRIX_OTHER_CATALOG.forEach(m => otherMap.set(cleanTopic(m.name), m));
    }

    const dynamicOtherModules = Array.from(otherMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'id'));
    if (empMatrixScope === 'safety') {
      empMatrixActiveModules = EMP_MATRIX_SAFETY_CATALOG.slice();
    } else if (empMatrixScope === 'other') {
      empMatrixActiveModules = dynamicOtherModules;
    } else {
      empMatrixActiveModules = [...EMP_MATRIX_SAFETY_CATALOG, ...dynamicOtherModules];
    }

    // 3. Bangun indeks aturan JCS bersama (Department+Job Title, Department+Level, dan Level site-wide)
    const jcsIndex = buildJcsRuleIndex(jobXComp);
    const ruleCodeMap = new Map(); // trnKey -> kode training (bila ada)
    (jobXComp || []).forEach(rule => {
      const trn = cleanTopic(rule.trainingName || rule.trainingTopic || rule.competency);
      const ruleCode = String(rule.code || rule.trainingCode || '').trim();
      if (trn && ruleCode && ruleCode !== '-' && !ruleCodeMap.has(trn)) ruleCodeMap.set(trn, ruleCode);
    });

    // 4. Bangun peta realisasi training yang telah selesai
    const trDoneMap = new Map();
    const trDoneCanonMap = new Map();
    const trDoneCodesMap = new Map();
    const addEmpDoneTopic = (empId, rawTopic) => {
      if (!rawTopic) return;
      trDoneMap.get(empId).add(rawTopic);
      const canon = canonicalTrainingTopic(rawTopic);
      if (canon && canon.length >= 6) {
        if (!trDoneCanonMap.has(empId)) trDoneCanonMap.set(empId, new Set());
        trDoneCanonMap.get(empId).add(canon);
      }
    };
    (realisasi || []).forEach(r => {
      const empId = String(r.employeeId || r.idEmployee || '').trim().toUpperCase();
      if (!empId || !isTrainingRealizationDone(r)) return;
      if (!trDoneMap.has(empId)) trDoneMap.set(empId, new Set());
      const topic = cleanTopic(r.competencyTrainingTopic || r.trainingTopic || r.trainingName);
      if (topic) addEmpDoneTopic(empId, topic);
      const code = String(r.trainingCode || r.code || '').trim().toUpperCase();
      if (code && code !== '-') {
        if (!trDoneCodesMap.has(empId)) trDoneCodesMap.set(empId, new Set());
        trDoneCodesMap.get(empId).add(code);
        (competencyNamesByCode.get(code) || []).forEach(name => addEmpDoneTopic(empId, name));
      }
    });

    function checkTrainingDone(empId, mod) {
      if (!empId) return false;
      const doneSet = trDoneMap.get(empId);
      const canonSet = trDoneCanonMap.get(empId);
      const codeSet = trDoneCodesMap.get(empId);
      const modKey = cleanTopic(mod.name);
      if (doneSet && doneSet.has(modKey)) return true;
      if (codeSet) {
        const modCode = mod.code && mod.code !== '-' ? String(mod.code).trim().toUpperCase() : '';
        if (modCode && codeSet.has(modCode)) return true;
        const knownCodes = competencyCodesByName.get(modKey);
        if (knownCodes) {
          for (const c of knownCodes) {
            if (codeSet.has(c)) return true;
          }
        }
      }
      if (canonSet) {
        const canonMod = canonicalTrainingTopic(mod.name);
        if (canonMod && canonMod.length >= 6 && canonSet.has(canonMod)) return true;
      }
      return false;
    }

    function lookupPosRule(empRules, mod) {
      if (!empRules || !empRules.size) return undefined;
      const modKey = cleanTopic(mod.name);
      if (empRules.has(modKey)) return empRules.get(modKey).mandatory;
      const modCode = mod.code && mod.code !== '-' ? String(mod.code).trim().toUpperCase() : '';
      if (modCode) {
        const names = competencyNamesByCode.get(modCode);
        if (names) {
          let foundNonMand = false;
          for (const n of names) {
            if (empRules.has(n)) {
              if (empRules.get(n).mandatory) return true;
              foundNonMand = true;
            }
          }
          if (foundNonMand) return false;
        }
      }
      const canonMod = canonicalTrainingTopic(mod.name);
      if (canonMod && canonMod.length >= 6) {
        let matchedNonMand = false;
        for (const [trnKey, info] of empRules.entries()) {
          if (canonicalTrainingTopic(trnKey) === canonMod) {
            if (info.mandatory) return true;
            matchedNonMand = true;
          }
        }
        if (matchedNonMand) return false;
      }
      return undefined;
    }

    // 5. Gunakan daftar manpower aktif yang sudah dinormalisasi & dideduplikasi lintas sheet
    let activeManpower = [];
    if (empMatrixSource === 'internal') {
      activeManpower = (window.internalManpowerList && window.internalManpowerList.length)
        ? window.internalManpowerList
        : normalizeManpowerSourceRows(mpInternal, 'Organik MDKA', 'internal').rows;
    } else if (empMatrixSource === 'mitra') {
      activeManpower = (window.mitraManpowerList && window.mitraManpowerList.length)
        ? window.mitraManpowerList
        : normalizeManpowerSourceRows(mpMitra, 'Labour Supply', 'mitra').rows;
    } else {
      activeManpower = (window.allManpowerList && window.allManpowerList.length)
        ? window.allManpowerList
        : consolidateManpowerSources(
            normalizeManpowerSourceRows(mpInternal, 'Organik MDKA', 'internal').rows,
            normalizeManpowerSourceRows(mpMitra, 'Labour Supply', 'mitra').rows
          ).rows;
    }

    // 6. Evaluasi setiap karyawan (selaras dengan calculateComplianceStats: karyawan tanpa ID valid tidak dipadankan ke realisasi/target)
    empMatrixCachedRows = activeManpower.map(m => {
      const rawEmpId = String(m.employeeId || m.idEmployee || m.id || '').trim().toUpperCase();
      const identity = typeof getManpowerSourceIdentity === 'function' ? getManpowerSourceIdentity(m) : null;
      const idVerified = identity ? identity.type === 'id' : !!(rawEmpId && !['-', '0', 'N/A', 'TBA', 'NONE'].includes(rawEmpId));
      const empId = idVerified ? rawEmpId : '';
      const empName = String(m.employeeName || m.name || '-').trim();
      const dept = String(m.department || '-').trim();
      const section = String(m.section || '-').trim();
      const pos = String(m.position || '-').trim();
      const level = String(m.level || 'Non-Staff').trim();
      const isMitra = typeof window.isLabourSupplyMitra === 'function'
        ? window.isLabourSupplyMitra(m)
        : String(m.entity || '').toLowerCase().includes('labour');
      const entity = String(m.entity || '').trim() || (isMitra ? 'Labour Supply' : 'Organik MDKA');
      const posKey = cleanTopic(pos);
      const resolvedJcs = resolveEmployeeJcsRuleMap(jcsIndex, m);
      const posRules = resolvedJcs.rules;
      const mapped = posRules.size > 0;

      let totalMandatory = 0;
      let totalNonMandatory = 0;
      let hasPendingMandatory = false;

      let doneMandatory = 0;
      let doneNonMandatory = 0;

      if (idVerified && mapped) {
        posRules.forEach((info, trnKey) => {
          const done = checkTrainingDone(empId, { name: trnKey, code: ruleCodeMap.get(trnKey) || '-' });
          if (info.mandatory) { totalMandatory++; if (done) doneMandatory++; }
          else { totalNonMandatory++; if (done) doneNonMandatory++; }
        });
      }

      const moduleStatuses = empMatrixActiveModules.map(mod => {
        if (!idVerified) return { mod, status: '-', isDone: false };
        const isDone = checkTrainingDone(empId, mod);
        const ruleVal = lookupPosRule(posRules, mod);
        let status = '-';

        if (ruleVal !== undefined) {
          if (ruleVal) {
            status = isDone ? 'D-M' : 'M';
            if (!isDone) hasPendingMandatory = true;
          } else {
            status = isDone ? 'D-NM' : 'NM';
          }
        } else {
          // Tidak diwajibkan dalam JCS jabatan: bila sudah diikuti, tandai D-NM agar tidak mengubah target wajib (D-M/M)
          status = isDone ? 'D-NM' : '-';
        }

        return { mod, status, isDone };
      });

      const totalTraining = totalMandatory + totalNonMandatory;
      const pct = idVerified && totalMandatory > 0 ? Math.round(doneMandatory / totalMandatory * 100) : null;
      hasPendingMandatory = idVerified && totalMandatory > doneMandatory;

      return {
        empId: rawEmpId,
        idVerified,
        empName,
        dept,
        section,
        pos,
        level,
        entity,
        posKey,
        totalMandatory,
        totalNonMandatory,
        totalTraining,
        doneMandatory,
        doneNonMandatory,
        pct,
        mapped,
        hasPendingMandatory,
        moduleStatuses
      };
    });

    applyAndRenderEmpMatrix();
  }

  function getEmpMatrixFiltered() {
    const query = (empMatrixSearch || '').toLowerCase().trim();
    const deptFilter = empMatrixDept;
    const statusFilter = empMatrixStatus;
    const stdFilter = deptFilter !== 'ALL' ? matchDepartment(deptFilter) : null;

    const out = empMatrixCachedRows.filter(row => {
      if (query) {
        const hit = row.empId.toLowerCase().includes(query) ||
          row.empName.toLowerCase().includes(query) ||
          row.pos.toLowerCase().includes(query) ||
          row.dept.toLowerCase().includes(query) ||
          row.section.toLowerCase().includes(query);
        if (!hit) return false;
      }
      if (deptFilter !== 'ALL') {
        const std = matchDepartment(row.dept);
        if (stdFilter) {
          if (!std || std.key !== stdFilter.key) return false;
        } else if (!row.dept.toLowerCase().includes(deptFilter.toLowerCase())) {
          return false;
        }
      }
      if (statusFilter === 'PENDING_M' && !row.hasPendingMandatory) return false;
      if (statusFilter === 'DONE_M' && (row.hasPendingMandatory || row.totalMandatory === 0)) return false;
      if (statusFilter === 'UNMAPPED' && row.mapped) return false;
      return true;
    });

    if (empMatrixSort) {
      const dir = empMatrixSort === 'asc' ? 1 : -1;
      out.sort((a, b) => {
        const av = a.pct == null ? Infinity : a.pct;   // tanpa standar selalu di bawah
        const bv = b.pct == null ? Infinity : b.pct;
        if (av === bv) return a.empName.localeCompare(b.empName, 'id');
        if (av === Infinity) return 1;
        if (bv === Infinity) return -1;
        return (av - bv) * dir;
      });
    }
    return out;
  }

  window.setEmpKpiBasis = function(b) { empKpiBasis = (b === 'all') ? 'all' : 'cols'; applyAndRenderEmpMatrix(); };

  window.toggleEmpMatrixSort = function() {
    empMatrixSort = empMatrixSort === null ? 'asc' : (empMatrixSort === 'asc' ? 'desc' : null);
    empMatrixPage = 1;
    applyAndRenderEmpMatrix();
  };

  try { if (localStorage.getItem('emp_matrix_show_target') === '0') window.__empShowTarget = false; } catch (e) {}
  function syncEmpMatrixTargetBtn() {
    const on = window.__empShowTarget !== false;
    const b = document.getElementById('emp-matrix-tg-btn');
    if (b) {
      const ic = b.querySelector('.material-symbols-outlined');
      if (ic) ic.textContent = on ? 'visibility' : 'visibility_off';
      b.title = on ? 'Sembunyikan target & pencapaian per modul' : 'Tampilkan target & pencapaian per modul';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    const hint = document.getElementById('emp-matrix-tg-hint');
    if (hint) hint.style.display = on ? '' : 'none';
  }
  window.toggleEmpMatrixTarget = function() {
    window.__empShowTarget = (window.__empShowTarget === false);
    try { localStorage.setItem('emp_matrix_show_target', window.__empShowTarget === false ? '0' : '1'); } catch (e) {}
    syncEmpMatrixTargetBtn();
    applyAndRenderEmpMatrix();
  };

  function empPctClass(p) {
    return p >= 75 ? 'em-hi' : (p >= 50 ? 'em-mid' : (p >= 35 ? 'em-low' : 'em-crit'));
  }

  const EMP_CHIP = {
    'D-M':  { cls: 'em-dm',  tip: 'Done - Mandatory (selesai)' },
    'M':    { cls: 'em-m',   tip: 'Mandatory (wajib, belum selesai)' },
    'D-NM': { cls: 'em-dnm', tip: 'Done - Non-Mandatory (selesai)' },
    'NM':   { cls: 'em-nm',  tip: 'Non-Mandatory (belum diikuti)' }
  };

  function applyAndRenderEmpMatrix() {
    const thead = document.getElementById('emp-matrix-thead');
    const tbody = document.getElementById('emp-matrix-tbody');
    if (!thead || !tbody) return;

    const filtered = getEmpMatrixFiltered();
    const mods = empMatrixActiveModules;
    const sourceName = empMatrixSource === 'internal' ? 'Internal' : (empMatrixSource === 'mitra' ? 'Mitra' : 'Internal + Mitra');

    const countLabel = document.getElementById('emp-matrix-filter-count-label');
    if (countLabel) {
      countLabel.textContent = `${filtered.length.toLocaleString('id-ID')} dari ${empMatrixCachedRows.length.toLocaleString('id-ID')} karyawan · ${mods.length} modul di tabel · ${sourceName}`;
    }

    // Ringkasan pencapaian (mengikuti filter aktif)
    const kpiEl = document.getElementById('emp-matrix-kpi');
    if (kpiEl) {
      let sumDone = 0, sumTotal = 0, complete = 0, incomplete = 0, unmapped = 0, unverifiedId = 0, noCols = 0;
      const basis = empKpiBasis;
      filtered.forEach(r => {
        if (!r.idVerified) { unverifiedId++; return; }
        if (!r.mapped || r.totalMandatory === 0) { unmapped++; return; }
        let d = r.doneMandatory, t = r.totalMandatory;
        if (basis === 'cols') {   // hitung hanya modul yang tampil di tabel (sama dengan baris "Target & pencapaian")
          d = 0; t = 0;
          r.moduleStatuses.forEach(ms => { if (ms.status === 'D-M') { d++; t++; } else if (ms.status === 'M') t++; });
          if (t === 0) { noCols++; return; }
        }
        sumDone += d; sumTotal += t;
        if (d >= t) complete++; else incomplete++;
      });
      let bx = document.getElementById('emp-kpi-basis');
      if (!bx) { bx = document.createElement('div'); bx.id = 'emp-kpi-basis'; bx.style.cssText = 'display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:0 0 8px'; kpiEl.parentNode.insertBefore(bx, kpiEl); }
      const bBtn = (k, label) => `<button type="button" onclick="setEmpKpiBasis('${k}')" aria-pressed="${basis === k}" style="padding:4px 10px;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;border:1px solid #c4c6cf;${basis === k ? 'background:#171717;color:#fff;border-color:#171717' : 'background:#fff;color:#444'}">${label}</button>`;
      bx.innerHTML = `<span style="font-size:12px;color:#666">Hitung ringkasan dari:</span>${bBtn('cols', 'Modul di tabel (' + mods.length + ')')}${bBtn('all', 'Semua kewajiban jabatan')}`;
      const basisLabel = basis === 'cols' ? 'Pencapaian wajib · modul di tabel' : 'Pencapaian wajib · semua kewajiban jabatan';
      const basisSub = basis === 'cols' ? `wajib selesai dari ${mods.length} modul di tabel` : 'wajib selesai, dari semua modul wajib jabatan (bukan hanya kolom tabel)';
      const nf = n => n.toLocaleString('id-ID');
      const avg = sumTotal ? Math.round(sumDone / sumTotal * 100) : 0;
      const withStd = complete + incomplete;
      const pctOf = (n, d) => d ? Math.round(n / d * 100) : 0;
      kpiEl.innerHTML = `
        <div class="em-kpi-tile">
          <span class="em-kpi-label">${basisLabel}</span>
          <span class="em-kpi-val">${avg}%</span>
          <span class="em-bar em-bar-lg"><i class="${empPctClass(avg)}" style="width:${avg}%"></i></span>
          <span class="em-kpi-sub">${nf(sumDone)} dari ${nf(sumTotal)} ${basisSub}</span>
        </div>
        <div class="em-kpi-tile">
          <span class="em-kpi-label">Wajib lengkap</span>
          <span class="em-kpi-val em-ok">${nf(complete)}</span>
          <span class="em-kpi-sub">${pctOf(complete, withStd)}% dari ${nf(withStd)} karyawan berstandar</span>
        </div>
        <div class="em-kpi-tile">
          <span class="em-kpi-label">Belum lengkap</span>
          <span class="em-kpi-val em-warn">${nf(incomplete)}</span>
          <span class="em-kpi-sub">masih ada modul wajib tertunda</span>
        </div>
        <div class="em-kpi-tile">
          <span class="em-kpi-label">Tanpa standar / ID</span>
          <span class="em-kpi-val">${nf(unmapped + unverifiedId)}</span>
          <span class="em-kpi-sub">${nf(unmapped)} tanpa JCS${unverifiedId ? ` · +${nf(unverifiedId)} tanpa ID` : ''}${noCols ? ` · +${nf(noCols)} tanpa wajib di kolom ini` : ''}</span>
        </div>`;
    }

    // Target & pencapaian per modul (mengikuti filter aktif, semua halaman)
    const modAgg = mods.map((m, ci) => {
      let target = 0, done = 0;
      filtered.forEach(r => {
        const s = r.moduleStatuses[ci];
        if (!s) return;
        if (s.status === 'D-M') { target++; done++; } else if (s.status === 'M') { target++; }
      });
      return { target, done, pct: target ? Math.round(done / target * 100) : null };
    });
    const pctTextClass = p => ({ 'em-hi': 'em-hi-t', 'em-mid': 'em-mid-t', 'em-low': 'em-low-t', 'em-crit': 'em-crit-t' }[empPctClass(p)] || '');

    // Header: dengan target (dua baris) atau tanpa target (satu baris)
    const showTg = window.__empShowTarget !== false;
    syncEmpMatrixTargetBtn();
    const rs = showTg ? ' rowspan="2"' : '';
    const idCells = `
        <th class="em-sticky-0"${rs}>#</th>
        <th class="em-sticky-1"${rs}>Karyawan / NIK</th>
        <th${rs}>Departemen / Jabatan</th>
        <th class="em-num"${rs} title="Modul wajib yang sudah selesai / total modul wajib untuk jabatan ini">Wajib</th>
        <th class="em-num"${rs} title="Modul pilihan yang sudah selesai / total modul pilihan untuk jabatan ini">Pilihan</th>
        <th class="em-ach-th"${rs} onclick="toggleEmpMatrixSort()" title="Persentase modul wajib yang sudah selesai. Klik untuk mengurutkan.">Pencapaian<span class="material-symbols-outlined">${empMatrixSort === 'asc' ? 'arrow_upward' : (empMatrixSort === 'desc' ? 'arrow_downward' : 'unfold_more')}</span></th>`;
    const tgCells = showTg ? mods.map((m, i) => {
      const a = modAgg[i];
      const tip = a.target ? `${esc(m.name)} • ${a.done} dari ${a.target} karyawan wajib sudah selesai (${a.pct}%)` : `${esc(m.name)} • tidak ada karyawan yang diwajibkan`;
      return a.target
        ? `<th class="em-th-tg${i === 0 ? ' em-mod-first' : ''}" title="${tip}"><span class="em-tg-frac">${a.done}<span>/${a.target}</span></span><span class="em-tg-pct ${pctTextClass(a.pct)}">${a.pct}%</span><span class="em-tg-bar"><i class="${empPctClass(a.pct)}" style="width:${a.pct}%"></i></span></th>`
        : `<th class="em-th-tg${i === 0 ? ' em-mod-first' : ''}" title="${tip}"><span class="em-zero">-</span></th>`;
    }).join('') : '';
    const nameCells = mods.map((m, i) => `<th class="em-th-mod${showTg ? '' : ' em-th-solo'}${i === 0 ? ' em-mod-first' : ''}" title="${esc(m.name)}"><span class="em-modname">${esc(m.short || m.name)}</span></th>`).join('');
    thead.innerHTML = showTg
      ? `<tr class="em-h1">${idCells}${tgCells}</tr><tr class="em-h2">${nameCells}</tr>`
      : `<tr class="em-h1">${idCells}${nameCells}</tr>`;

    // Pagination
    const totalPages = Math.max(1, Math.ceil(filtered.length / empMatrixPageSize));
    empMatrixPage = Math.min(Math.max(1, empMatrixPage), totalPages);
    const startIndex = (empMatrixPage - 1) * empMatrixPageSize;
    const pageRows = filtered.slice(startIndex, startIndex + empMatrixPageSize);

    if (pageRows.length === 0) {
      const msg = empMatrixCachedRows.length === 0
        ? 'Data personel belum tersedia.'
        : 'Tidak ada karyawan yang sesuai filter saat ini.';
      tbody.innerHTML = `<tr><td colspan="${mods.length + 6}" class="em-empty">${msg}</td></tr>`;
    } else {
      tbody.innerHTML = pageRows.map((r, idx) => {
        const rowNum = startIndex + idx + 1;
        const cells = r.moduleStatuses.map((s, ci) => {
          const c = EMP_CHIP[s.status];
          const tip = `${esc(r.empName)} • ${esc(s.mod.name)} • ${c ? c.tip : 'Tidak diwajibkan'}`;
          const chip = c
            ? `<span class="em-chip ${c.cls}">${s.status}</span>`
            : '<span class="em-chip em-none">-</span>';
          return `<td class="em-c${ci === 0 ? ' em-mod-first' : ''}" title="${tip}">${chip}</td>`;
        }).join('');
        const frac = (d, t) => t ? `${d}<span class="em-of">/${t}</span>` : '<span class="em-zero">-</span>';
        const ach = r.pct == null
          ? '<span class="em-zero">-</span>'
          : `<div class="em-ach"><span class="${pctTextClass(r.pct)}">${r.pct}%</span><span class="em-bar"><i class="${empPctClass(r.pct)}" style="width:${r.pct}%"></i></span></div>`;
        const deptPos = `<div class="em-dp"><span class="em-dp-dept" title="${esc(r.dept)}">${esc(r.dept || '-')}</span><span class="em-dp-pos" title="${esc(r.pos)}">${esc(r.pos || '-')}</span></div>`;
        const empCell = `<div class="em-emp"><span class="em-name" title="${esc(r.empName)}">${esc(r.empName || '-')}</span><span class="em-id">${esc(r.empId || '-')}${r.idVerified ? '' : ' · tanpa ID'}</span></div>`;
        return `<tr>
          <td class="em-sticky-0">${rowNum}</td>
          <td class="em-sticky-1">${empCell}</td>
          <td>${deptPos}</td>
          <td class="em-num">${frac(r.doneMandatory, r.totalMandatory)}</td>
          <td class="em-num">${frac(r.doneNonMandatory, r.totalNonMandatory)}</td>
          <td class="em-ach-td">${ach}</td>
          ${cells}
        </tr>`;
      }).join('');
    }

    const firstRow = filtered.length ? startIndex + 1 : 0;
    const lastRow = Math.min(startIndex + empMatrixPageSize, filtered.length);
    const elPagLabel = document.getElementById('emp-matrix-pagination-label');
    const elPagIndicator = document.getElementById('emp-matrix-page-indicator');
    const elPrevBtn = document.getElementById('emp-matrix-prev-btn');
    const elNextBtn = document.getElementById('emp-matrix-next-btn');
    if (elPagLabel) elPagLabel.textContent = filtered.length
      ? `Menampilkan ${firstRow.toLocaleString('id-ID')}–${lastRow.toLocaleString('id-ID')} dari ${filtered.length.toLocaleString('id-ID')} karyawan`
      : 'Menampilkan 0 karyawan';
    if (elPagIndicator) elPagIndicator.textContent = `Halaman ${empMatrixPage} dari ${totalPages}`;
    if (elPrevBtn) elPrevBtn.disabled = empMatrixPage <= 1;
    if (elNextBtn) elNextBtn.disabled = empMatrixPage >= totalPages;
  }

  window.exportEmployeeMatrixCSV = function() {
    const exportRows = getEmpMatrixFiltered();
    if (!exportRows.length) {
      if (typeof showToastNotification === 'function') showToastNotification('Tidak ada data matriks karyawan untuk diekspor.');
      return;
    }
    const mods = empMatrixActiveModules;
    const headers = [
      'No', 'ID Karyawan', 'Nama Karyawan', 'Departemen', 'Jabatan', 'Entitas',
      'Wajib Selesai', 'Total Wajib', 'Pilihan Selesai', 'Total Pilihan', 'Pencapaian (%)',
      ...mods.map(m => m.name)
    ];
    const escapeCsv = val => `"${String(val == null ? '' : val).replace(/"/g, '""')}"`;
    const csvLines = [headers.map(escapeCsv).join(',')];
    exportRows.forEach((r, idx) => {
      const line = [
        idx + 1, r.empId, r.empName, r.dept, r.pos, r.entity || '',
        r.doneMandatory, r.totalMandatory, r.doneNonMandatory, r.totalNonMandatory,
        r.pct == null ? '' : r.pct,
        ...r.moduleStatuses.map(s => s.status)
      ];
      csvLines.push(line.map(escapeCsv).join(','));
    });
    const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    const dateStr = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `Matriks_Kompetensi_Karyawan_${empMatrixScope}_${empMatrixSource}_${dateStr}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    if (typeof showToastNotification === 'function') showToastNotification(`Matriks Karyawan (${exportRows.length.toLocaleString('id-ID')} baris) diunduh.`);
  };

  function empMatrixIsFullscreen() {
    const root = document.getElementById('panel-employee-matrix');
    return !!(root && (root.classList.contains('em-fs') || document.fullscreenElement === root));
  }
  function syncEmpMatrixFullscreenUI() {
    const on = empMatrixIsFullscreen();
    const icon = document.getElementById('emp-matrix-fs-icon');
    const label = document.getElementById('emp-matrix-fs-label');
    if (icon) icon.textContent = on ? 'fullscreen_exit' : 'fullscreen';
    if (label) label.textContent = on ? 'Keluar Layar Penuh' : 'Layar Penuh';
  }
  window.toggleEmpMatrixFullscreen = function() {
    const root = document.getElementById('panel-employee-matrix');
    if (!root) return;
    if (empMatrixIsFullscreen()) {
      root.classList.remove('em-fs');
      if (document.fullscreenElement === root && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    } else {
      root.classList.add('em-fs');
      if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
    }
    syncEmpMatrixFullscreenUI();
  };
  document.addEventListener('fullscreenchange', () => {
    const root = document.getElementById('panel-employee-matrix');
    if (root && document.fullscreenElement !== root) root.classList.remove('em-fs');
    syncEmpMatrixFullscreenUI();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      const root = document.getElementById('panel-employee-matrix');
      if (root && root.classList.contains('em-fs')) {
        root.classList.remove('em-fs');
        syncEmpMatrixFullscreenUI();
      }
    }
  });

  // Drag-to-scroll horizontal pada kontainer tabel Matriks Kompetensi Karyawan
  (function () {
    function attach() {
      const sc = document.getElementById('emp-matrix-table-scroll-container');
      if (!sc || sc.dataset.dragScroll) return false;
      sc.dataset.dragScroll = '1';
      let down = false, moved = false, sx = 0, sy = 0, sl = 0, st = 0;
      sc.addEventListener('mousedown', e => {
        if (e.button !== 0 || e.target.closest('button, input, select, a')) return;
        down = true; moved = false; sx = e.pageX; sy = e.pageY; sl = sc.scrollLeft; st = sc.scrollTop;
        sc.classList.add('is-dragging');
      });
      window.addEventListener('mousemove', e => {
        if (!down) return;
        const dx = e.pageX - sx, dy = e.pageY - sy;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
        if (moved) { sc.scrollLeft = sl - dx; sc.scrollTop = st - dy; }
      });
      const end = () => { if (!down) return; down = false; sc.classList.remove('is-dragging'); };
      window.addEventListener('mouseup', end);
      window.addEventListener('blur', end);
      return true;
    }
    if (!attach()) document.addEventListener('DOMContentLoaded', attach);
  })();


  // =========================================================================
  // EKSPOR CSV GENERIK: tombol disisipkan otomatis ke tabel yang terdaftar
  // =========================================================================
  const CSV_TABLES = [   // [selector isi tabel, nama file, indeks bila selector cocok >1 tabel]
    ['#trainer-hours-tbody', 'Jam_Training_per_Trainer'],
    ['#trainer-hours-other-tbody', 'Jam_Training_Trainer_Lainnya'],
    ['#he-trainer-hours-tbody', 'Jam_Kegiatan_Instruktur_HE'],
    ['#trainer-activity-tbody', 'Aktivitas_Trainer'],
    ['#training-realization-tbody', 'Realisasi_Training'],
    ['#he-trainer-records-tbody', 'Rekaman_HE_per_Instruktur'],
    ['#training-matrix-tbody', 'Training_Matrix'],
    ['#compliance-table-body', 'Audit_Kepatuhan'],
    ['#budget-dept-tbody', 'Anggaran_per_Departemen'],
    ['#budget-topic-tbody', 'Anggaran_per_Topik'],
    ['#operator-table-tbody', 'Daftar_Refresh_Operator'],
    ['#he-training-tbody', 'Daftar_Training_HE'],
    ['#he-assessment-tbody', 'Daftar_Assessment_HE'],
    ['#manpower-summary-tbody', 'Komposisi_Departemen'],
    ['#manpower-roster-tbody', 'Roster_Manpower'],
    ['#explorer-tbody', 'Data_Spreadsheet']
  ];
  const PAGED_CSV = { 'operator-table-tbody': () => renderOperatorTablePage(), 'he-training-tbody': () => renderHeTrainingTablePage(), 'he-assessment-tbody': () => renderHeAssessmentTablePage(), 'manpower-roster-tbody': () => renderManpowerRosterTable(), 'explorer-tbody': () => renderExplorerTable() };
  function exportTableCSV(tableEl, name) {   // tabel berhalaman: render semua baris hasil filter, ekspor, lalu kembalikan halaman
    const tb = tableEl.querySelector('tbody'), redraw = tb && PAGED_CSV[tb.id];
    if (!redraw) return exportTableCSVRaw(tableEl, name);
    window.__csvAll = true;
    try { redraw(); exportTableCSVRaw(tableEl, name); } finally { window.__csvAll = false; redraw(); }
  }
  function exportTableCSVRaw(tableEl, name) {
    const txt = el => el.innerText.replace(/\s+/g, ' ').trim();
    const visCell = el => !(el.classList && el.classList.contains('hidden')) && !(el.style && el.style.display === 'none');
    const head = tableEl.querySelector('thead tr:last-child') || tableEl.querySelector('tr');
    const lines = head ? [[...head.children].filter(visCell).map(txt)] : [];
    // hanya baris yang tampil; baris placeholder/detail (satu sel colspan) dan tabel bersarang dilewati
    [...tableEl.querySelectorAll('tbody tr, tfoot tr')]
      .filter(tr => tr.closest('table') === tableEl && tr.getClientRects().length
        && !(tr.children.length === 1 && tr.children[0].colSpan > 1))
      .forEach(tr => lines.push([...tr.children].filter(visCell).map(txt)));
    if (lines.length < 2) { showToastNotification('Tidak ada data pada tabel ini untuk diekspor.'); return; }
    const cell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const blob = new Blob(['\uFEFF' + lines.map(l => l.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a'), url = URL.createObjectURL(blob);
    a.href = url; a.download = `${name}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    showToastNotification(`${name.replace(/_/g, ' ')}: ${(lines.length - 1).toLocaleString('id-ID')} baris diunduh (CSV).`);
  }
  function injectCsvButtons() {
    CSV_TABLES.forEach(([sel, name, idx]) => {
      const root = document.querySelectorAll(sel)[idx || 0];
      const table = root && root.closest('table');
      if (!table || table.dataset.csv) return;
      table.dataset.csv = '1';
      const host = table.closest('.overflow-x-auto, .overflow-auto') || table;
      const bar = document.createElement('div');
      bar.className = 'flex justify-end mb-1';
      bar.innerHTML = '<button type="button" class="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-outline-variant bg-surface-container-lowest font-label-sm text-label-sm text-on-surface-variant hover:text-primary hover:bg-surface-container-low cursor-pointer transition-colors" title="Unduh CSV"><span class="material-symbols-outlined text-[15px]">download</span><span>CSV</span></button>';
      const btn = bar.firstChild;
      btn.addEventListener('click', () => exportTableCSV(table, name));
      const parent = host.parentNode;
      if (parent) parent.insertBefore(bar, host);
    });
  }

  // =========================================================================
  // AKSI KARTU: SALIN / UNDUH TABEL (CSV) & GRAFIK (PNG)
  // =========================================================================
  function caSlug(card) {
    const h = card.querySelector('h2, h3, h4, .font-headline-sm, .font-headline-md');
    const raw = (h ? h.textContent : 'kartu_dashboard').trim().toLowerCase();
    return raw.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 48) || 'kartu_dashboard';
  }
  function caCharts(card) {
    return [...card.querySelectorAll('svg')].filter(s => {
      const r = s.getBoundingClientRect();
      return r.width >= 100 && r.height >= 60 && !s.closest('.ca-bar');
    });
  }
  function caTables(card) { return [...card.querySelectorAll('table')].filter(t => !t.parentElement.closest('table')); }
  function caGrabLines(t) {
    const txt = el => el.innerText.replace(/\s+/g, ' ').trim();
    const head = t.querySelector('thead tr:last-child') || t.querySelector('tr');
    const lines = head ? [[...head.children].map(txt)] : [];
    [...t.querySelectorAll('tbody tr, tfoot tr')]
      .filter(tr => tr.closest('table') === t && tr.getClientRects().length && !(tr.children.length === 1 && tr.children[0].colSpan > 1))
      .forEach(tr => lines.push([...tr.children].map(txt)));
    return lines;
  }
  function caTableLines(t) {
    const tb = t.querySelector('tbody'), redraw = tb && PAGED_CSV[tb.id];
    if (!redraw) return caGrabLines(t);
    window.__csvAll = true;
    try { redraw(); return caGrabLines(t); } finally { window.__csvAll = false; redraw(); }
  }
  async function caCopyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
    }
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
    ta.remove(); return ok;
  }
  function caSaveBlob(blob, name) {
    const a = document.createElement('a'), url = URL.createObjectURL(blob);
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function caSvgToPng(svg, scale, title) {
    return new Promise((resolve, reject) => {
      const rect = svg.getBoundingClientRect();
      const w = Math.max(200, Math.round(rect.width || 600));
      const h = Math.max(120, Math.round(rect.height || 300));
      const clone = svg.cloneNode(true), S = [svg, ...svg.querySelectorAll('*')], D = [clone, ...clone.querySelectorAll('*')];
      const props = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-linecap', 'font-family', 'font-size', 'font-weight', 'text-anchor', 'dominant-baseline', 'opacity'];
      S.forEach((src, i) => {
        const cs = getComputedStyle(src);
        props.forEach(p => { const v = cs.getPropertyValue(p); if (v) D[i].style.setProperty(p, v); });
      });
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('width', w); clone.setAttribute('height', h);
      const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' }));
      const img = new Image();
      img.onload = () => {
        const pad = 12, th = title ? 30 : 0; const c = document.createElement('canvas');
        c.width = (w + pad * 2) * scale; c.height = (h + pad * 2 + th) * scale;
        const g = c.getContext('2d'); g.scale(scale, scale);
        g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w + pad * 2, h + pad * 2 + th);
        if (title) { g.fillStyle = '#0F172A'; g.font = '600 14px IBM Plex Sans, system-ui, sans-serif'; g.fillText(title, pad, pad + 18); }
        g.drawImage(img, pad, pad + th, w, h);
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? resolve(b) : reject(new Error('PNG gagal')), 'image/png');
      };
      img.onerror = e => { URL.revokeObjectURL(url); reject(e); };
      img.src = url;
    });
  }
  async function caRun(card, act, kind) {
    const name = caSlug(card), day = new Date().toISOString().slice(0, 10);
    const title = (card.querySelector('h2, h3, h4, .font-headline-sm') || {}).textContent || '';
    if (kind === 'table') {
      const t = caTables(card)[0]; if (!t) return;
      const lines = caTableLines(t);
      if (lines.length < 2) { showToastNotification('Belum ada data tabel untuk diekspor.'); return; }
      if (act === 'copy') {
        const tsv = lines.map(l => l.join('\t')).join('\n');
        const ok = await caCopyText(tsv);
        showToastNotification(ok ? 'Tabel disalin ke clipboard.' : 'Gagal menyalin tabel.');
      } else {
        const cell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
        caSaveBlob(new Blob(['\uFEFF' + lines.map(l => l.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' }), `${name}_${day}.csv`);
        showToastNotification('Tabel berhasil diunduh (CSV).');
      }
      return;
    }
    const svgs = caCharts(card).sort((a, b) => { const A = a.getBoundingClientRect(), B = b.getBoundingClientRect(); return (B.width * B.height) - (A.width * A.height); });
    if (!svgs.length) return;
    try {
      const blob = await caSvgToPng(svgs[0], 2, title.trim());
      if (act === 'copy' && navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        showToastNotification('Grafik disalin ke clipboard (PNG).');
      } else {
        caSaveBlob(blob, `${name}_${day}.png`);
        showToastNotification('Grafik berhasil diunduh (PNG).');
      }
    } catch (e) { showToastNotification('Gagal mengekspor grafik.'); }
  }
  function caCloseMenu() { document.querySelectorAll('.ca-menu').forEach(m => { m.parentNode.classList.remove('is-open'); m.remove(); }); }
  function caAct(card, act, btn) {
    const kinds = []; if (caTables(card).length) kinds.push('table'); if (caCharts(card).length) kinds.push('chart');
    if (!kinds.length) return;
    if (kinds.length === 1) { caCloseMenu(); caRun(card, act, kinds[0]); return; }
    const bar = btn.closest('.ca-bar'), had = bar.querySelector('.ca-menu'); caCloseMenu(); if (had) return;
    const menu = document.createElement('div'); menu.className = 'ca-menu'; bar.classList.add('is-open');
    const lab = { table: act === 'copy' ? ['table_view', 'Salin tabel'] : ['table_view', 'Unduh tabel (CSV)'], chart: act === 'copy' ? ['bar_chart', 'Salin grafik'] : ['bar_chart', 'Unduh grafik (PNG)'] };
    kinds.forEach(k => {
      const b = document.createElement('button'); b.type = 'button';
      b.innerHTML = `<span class="material-symbols-outlined">${lab[k][0]}</span><span>${lab[k][1]}</span>`;
      b.onclick = () => { caCloseMenu(); caRun(card, act, k); };
      menu.appendChild(b);
    });
    bar.appendChild(menu);
  }
  function caScan() {
    const Q = [...document.querySelectorAll('main section > div.bg-surface-container-lowest, main section > div.grid > div.bg-surface-container-lowest')];
    const keep = new Set(Q.filter(q => !Q.some(o => o !== q && q.contains(o))));
    keep.forEach(card => {
      if (card.dataset.caReady || (!caTables(card).length && !caCharts(card).length)) return;
      card.dataset.caReady = '1';
      card.classList.add('ca-host');
      const bar = document.createElement('div'); bar.className = 'ca-bar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Ekspor kartu');
      [['copy', 'content_copy', 'Salin'], ['download', 'download', 'Unduh']].forEach(([act, ico, title]) => {
        const b = document.createElement('button'); b.type = 'button'; b.title = title;
        b.innerHTML = `<span class="material-symbols-outlined">${ico}</span>`;
        b.onclick = e => { e.stopPropagation(); caAct(card, act, b); };
        bar.appendChild(b);
      });
      card.appendChild(bar);
    });
  }
  function initCardActions() {
    document.addEventListener('click', caCloseMenu);
    window.addEventListener('dash:rendered', () => setTimeout(() => { injectCsvButtons(); caScan(); }, 120));
    setTimeout(() => { injectCsvButtons(); caScan(); }, 250);
  }

  // =========================================================================
  // HEADER PADDING, DENSITY TOGGLE, BASELINE TEXT & INISIALISASI DASHBOARD
  // =========================================================================
  function syncHeaderPad() {
    const hdr = document.getElementById('app-header');
    const main = document.querySelector('main');
    if (hdr && main) main.style.paddingTop = (hdr.offsetHeight + 12) + 'px';
  }
  function applyDensity(on) {
    document.body.classList.toggle('dense', !!on);
    const btn = document.getElementById('btn-density');
    const icon = document.getElementById('density-icon');
    const text = document.getElementById('density-text');
    if (btn) btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (icon) icon.textContent = on ? 'unfold_more' : 'density_small';
    if (text) text.textContent = on ? 'Lega' : 'Padat';
    syncHeaderPad();
  }
  window.toggleDensity = function() {
    const next = !document.body.classList.contains('dense');
    try { localStorage.setItem('pani_dash_dense', next ? '1' : '0'); } catch (e) {}
    applyDensity(next);
  };
  function initDensity() {
    let dense = false;
    try { dense = localStorage.getItem('pani_dash_dense') === '1'; } catch (e) {}
    applyDensity(dense);
    window.addEventListener('resize', syncHeaderPad);
  }
  function applyBaselineText() {
    const lbl = BASELINE.toFixed(1) + '%';
    document.querySelectorAll('[data-baseline-text]').forEach(el => { el.textContent = lbl; });
  }
  async function initializeDashboard() {
    switchDashboardTab(9);
    applyBaselineText();
    initDensity();
    initCardActions();
    let hasCache = false;
    const cached = await cacheGet(CACHE_KEY);
    if (cached && typeof cached === 'object' && Object.keys(cached).length) {
      Object.keys(cached).forEach(k => { if (SHEET_KEYS.includes(k) && cached[k]) setPayload(k, cached[k]); });
      if (Object.keys(window.EXCEL_DATA).length) {
        hasCache = true;
        window.__cachedSig = payloadSig(PAYLOADS);
        renderNow();
        hideOverlay();
      }
    }
    loadAll(hasCache);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initializeDashboard);
  else initializeDashboard();

/* ===== Modul tambahan: kedaluwarsa sertifikasi, anggaran vs review site, refresher, karyawan baru, asesmen/simulator ===== */
(function () {
  const MON = { jan:0,feb:1,mar:2,apr:3,mei:4,may:4,jun:5,jul:6,agu:7,ags:7,aug:7,sep:8,okt:9,oct:9,nov:10,des:11,dec:11 };
  const today = () => { const d = new Date(); d.setHours(0,0,0,0); return d; };
  function pd(raw) {
    if (raw == null || raw === '') return null;
    if (raw instanceof Date) return isNaN(raw) ? null : raw;
    if (typeof raw === 'number') { if (raw < 20000 || raw > 80000) return null; const u = new Date(Math.round((raw - 25569) * 864e5)); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()); }
    const s = String(raw).trim(); let m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return new Date(+m[1], m[2] - 1, +m[3]);
    if ((m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/))) { let y = +m[3]; if (y < 100) y += 2000; return new Date(y, m[2] - 1, +m[1]); }
    if ((m = s.match(/^(\d{1,2})[ -]([A-Za-z]{3})[a-z]*[ ,-]*(\d{4})/))) { const mo = MON[m[2].toLowerCase()]; if (mo != null) return new Date(+m[3], mo, +m[1]); }
    const d = new Date(s); return isNaN(d) ? null : d;
  }
  const fd = d => d ? d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rp = n => 'Rp' + Math.round(n || 0).toLocaleString('id-ID');
  function num(v) {
    if (typeof v === 'number') return v;
    let t = String(v == null ? '' : v).replace(/rp|idr/gi, '').replace(/\s/g, ''); if (!t) return 0;
    const neg = /^\(.*\)$/.test(t) || /^-/.test(t); t = t.replace(/[()\-]/g, '');
    const lc = t.lastIndexOf(','), ld = t.lastIndexOf('.');
    if (lc >= 0 && ld >= 0) t = lc > ld ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
    else if (lc >= 0 || ld >= 0) { const sep = lc >= 0 ? ',' : '.', p = t.split(sep); t = (p.length === 2 && p[1].length !== 3) ? p[0] + '.' + p[1] : t.split(sep).join(''); }
    const x = parseFloat(t.replace(/[^\d.]/g, '')); return Number.isFinite(x) ? (neg ? -x : x) : 0;
  }
  function dur(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    const s = String(v).replace(/\u00a0/g, ' ').trim();
    if (!s || /^[-—–]+$/.test(s)) return null;
    let m = s.match(/^(\d+):(\d{2})(?::(\d{2}))?$/);
    if (m) return (+m[1]) + (+m[2]) / 60 + (m[3] != null ? (+m[3]) / 3600 : 0);
    m = s.match(/^(\d+(?:[.,]\d+)?)\s*(hari|day|days|d|jam|j|hr|hrs|hour|hours|h|menit|mnt|min|mins|minute|minutes|m|detik|dtk|sec|secs|second|seconds|s)?\.?$/i);
    if (m) {
      const n = parseFloat(m[1].replace(',', '.'));
      if (!Number.isFinite(n)) return null;
      const u = (m[2] || '').toLowerCase();
      if (/^(hari|day|days|d)$/.test(u)) return n * (typeof TRAINER_HOURS_PER_DAY === 'number' ? TRAINER_HOURS_PER_DAY : 8);
      if (/^(menit|mnt|min|mins|minute|minutes|m)$/.test(u)) return n / 60;
      if (/^(detik|dtk|sec|secs|second|seconds|s)$/.test(u)) return n / 3600;
      return n;
    }
    return null;
  }
  function isDone(r) {
    if (typeof isTrainingRealizationDone === 'function') return isTrainingRealizationDone(r);
    const d = pd(r.trainingDate); if (d && d > today()) return false;
    const st = [r.completionStatus, r.trainingStatus, r.trainingResult, r.result].map(x => String(x == null ? '' : x).trim().toLowerCase()).filter(Boolean);
    if (st.some(x => /\bnot\b|belum|pending|progress|ongoing|incomplete|fail|gagal|tidak|cancel|void|overdue|expired|proses/.test(x))) return false;
    if (st.some(x => /\b(ok|done|pass|passed|complete|completed|selesai|lulus|sudah)\b/.test(x))) return true;
    return !st.length && !!(r.employeeId && r.competencyTrainingTopic && d);
  }
  function getActiveManpower(D) {
    if (Array.isArray(window.allManpowerList) && window.allManpowerList.length) return window.allManpowerList;
    const raw = (D.manpowerInternal || []).concat(D.manpowerMitra || []);
    const src = raw.length ? raw : (D.manpower || []);
    return src.filter(m => {
      const st = String(m.status || '').trim().toLowerCase();
      if (typeof isInactiveStatus === 'function' && isInactiveStatus(st)) return false;
      return st === 'active' || st === 'aktif';
    });
  }
  function dl(name, head, rows) {
    const c = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const b = new Blob(['\uFEFF' + [head].concat(rows).map(l => l.map(c).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = name + '_' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(u);
  }
  const BTN = 'inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded border border-outline-variant bg-surface-container-lowest font-label-md text-label-md text-on-surface hover:bg-surface-container-low cursor-pointer';
  function shell(panelId, id, title, sub) {
    const p = document.getElementById(panelId); if (!p) return null;
    let el = document.getElementById(id);
    if (!el) { el = document.createElement('div'); el.id = id; el.className = 'rounded-xl border border-surface-container bg-surface-container-lowest p-4 flex flex-col gap-3'; p.appendChild(el); }
    el.innerHTML = `<div class="flex flex-wrap items-start justify-between gap-2"><div><h3 class="font-headline-sm text-on-surface font-semibold">${title}</h3><p class="text-on-surface-variant font-body-sm">${sub}</p></div><span data-csv></span></div><div data-stats class="flex flex-wrap gap-2"></div><div data-body></div>`;
    return el;
  }
  const stat = (label, val, cls) => `<div class="px-3 py-2 rounded-lg border border-surface-container ${cls || ''}"><div class="font-label-sm text-on-surface-variant">${esc(label)}</div><div class="font-mono font-bold text-on-surface">${esc(val)}</div></div>`;
  function tbl(h, rows) {
    return `<div class="overflow-x-auto max-h-96 overflow-y-auto"><table class="w-full text-left font-body-sm text-body-sm whitespace-nowrap"><thead class="bg-surface-container-high text-on-surface-variant font-label-md text-label-md uppercase sticky top-0"><tr>${h.map(x => `<th class="py-2 px-3">${esc(x)}</th>`).join('')}</tr></thead><tbody class="divide-y divide-surface-container text-on-surface">${rows.length ? rows.map(r => `<tr class="hover:bg-surface-container-low">${r.map(x => `<td class="py-2 px-3">${x}</td>`).join('')}</tr>`).join('') : `<tr><td class="py-4 px-3 text-center text-on-surface-variant" colspan="${h.length}">Tidak ada data.</td></tr>`}</tbody></table></div>`;
  }
  function csvBtn(el, name, head, rows) { const s = el.querySelector('[data-csv]'); s.innerHTML = `<button type="button" class="${BTN}">Unduh CSV (${rows.length.toLocaleString('id-ID')} baris)</button>`; s.firstChild.onclick = () => dl(name, head, rows); }
  const badge = (t, c) => `<span class="px-2 py-0.5 rounded font-label-sm font-semibold ${c}">${esc(t)}</span>`;
  const RED = 'bg-error-container text-on-error-container', AMB = 'bg-surface-container-high text-on-surface';

  /* 1. Anggaran HO vs review site */
  function budgetSection(D) {
    const el = shell('panel-budget', 'ext-budget', 'Anggaran HO vs Review Site', 'Selisih = kolom variance; bila kosong dihitung Review Site − Biaya HO. Hanya baris yang sudah direview site.');
    if (!el) return;
    const rows = (D.trainingBudget || []).map(b => { const ho = num(b.hoCost), site = num(b.siteBudgetReview), has = String(b.siteBudgetReview == null ? '' : b.siteBudgetReview).trim() !== '';
      const v = String(b.variance == null ? '' : b.variance).trim() !== '' ? num(b.variance) : (has ? site - ho : 0); return { b, ho, site, has, v }; });
    const rev = rows.filter(x => x.has);
    if (!rev.length) { el.querySelector('[data-body]').innerHTML = '<p class="text-on-surface-variant font-body-sm">Kolom siteBudgetReview belum terisi di trainingBudget.</p>'; return; }
    const sum = (a, k) => a.reduce((s, x) => s + x[k], 0);
    el.querySelector('[data-stats]').innerHTML = stat('Biaya HO (baris direview)', rp(sum(rev, 'ho'))) + stat('Review Site', rp(sum(rev, 'site'))) + stat('Selisih', rp(sum(rev, 'v')), sum(rev, 'v') > 0 ? RED : '') + stat('Direview', rev.length + ' / ' + rows.length + ' baris');
    const dm = {}; rev.forEach(x => { const d = x.b.divisionDepartment || '(tanpa departemen)'; const o = dm[d] = dm[d] || { ho: 0, site: 0, v: 0, n: 0 }; o.ho += x.ho; o.site += x.site; o.v += x.v; o.n++; });
    const dRows = Object.entries(dm).sort((a, b) => Math.abs(b[1].v) - Math.abs(a[1].v)).map(([d, o]) => [esc(d), o.n, rp(o.ho), rp(o.site), rp(o.v), o.ho ? (o.v / o.ho * 100).toFixed(1) + '%' : '-']);
    const top = rev.slice().sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 15).map(x => [x.b.topicTitle, x.b.divisionDepartment, x.b.supervisorName, x.b.sector, x.b.schedulePlan, rp(x.ho), rp(x.site), rp(x.v), String(x.b.justification || '').slice(0, 90)].map(esc));
    el.querySelector('[data-body]').innerHTML = '<h4 class="font-label-md font-semibold mb-1">Per departemen</h4>' + tbl(['Departemen', 'Baris', 'Biaya HO', 'Review Site', 'Selisih', '% thd HO'], dRows) + '<h4 class="font-label-md font-semibold mt-3 mb-1">15 selisih terbesar</h4>' + tbl(['Topik', 'Departemen', 'Supervisor', 'Sektor', 'Jadwal', 'HO', 'Review Site', 'Selisih', 'Justifikasi'], top);
    csvBtn(el, 'Anggaran_HO_vs_Review_Site', ['Topik', 'Departemen', 'Supervisor', 'Sektor', 'Jadwal', 'HO', 'Review Site', 'Selisih', 'Justifikasi'], rev.map(x => [x.b.topicTitle, x.b.divisionDepartment, x.b.supervisorName, x.b.sector, x.b.schedulePlan, x.ho, x.site, x.v, x.b.justification]));
  }

  /* 3. Refresher operator (kriteria selaras dengan isRefresherDone, sumber heRecord subset Refresh) */
  function refresherSection(D) {
    const targetPanel = document.getElementById('op-subpanel-refresh') ? 'op-subpanel-refresh' : 'panel-operators';
    const el = shell(targetPanel, 'ext-refresher', 'Jatuh Tempo Refresher Operator', 'Operator yang refresher-nya belum selesai, diurutkan menurut TGL SELESAI / TGL MULAI (atau refresherDate). Terlambat = tanggal sudah lewat.');
    if (!el) return;
    const t0 = today(), rows = [];
    const masterRows = typeof window.getHeMasterFilteredRows === 'function' ? window.getHeMasterFilteredRows() : null;
    const rawOp = masterRows != null ? masterRows : (D.heRecord || D.refreshOperator || D.miningEngineeringOperators || []);
    const refreshList = typeof splitHeRecords === 'function' ? splitHeRecords(rawOp).refresh : rawOp;
    refreshList.forEach(o => {
      const rawSt = o.refresherStatus || o.status || '';
      if (typeof isRefresherDone === 'function' ? isRefresherDone(rawSt) : (/complet|selesai|done|sudah/.test(String(rawSt).toLowerCase()) && !/not|belum/.test(String(rawSt).toLowerCase()))) return;
      const d = pd(o.refresherDate || o.endDate || o.startDate), days = d ? Math.round((d - t0) / 864e5) : null;
      rows.push({ o, d, days, b: days == null ? 'n' : days < 0 ? 'x' : days <= 30 ? '30' : 'ok' });
    });
    rows.sort((a, b) => (a.days == null ? 1e9 : a.days) - (b.days == null ? 1e9 : b.days));
    const c = k => rows.filter(x => x.b === k).length, L = { x: 'Terlambat', 30: 'Jatuh tempo ≤30 hari', ok: 'Terjadwal >30 hari', n: 'Belum ada tanggal' };
    el.querySelector('[data-stats]').innerHTML = stat('Terlambat', c('x'), c('x') ? RED : '') + stat('≤30 hari', c('30')) + stat('>30 hari', c('ok')) + stat('Tanpa tanggal', c('n'));
    const line = x => [x.o.employeeName, x.o.employeeId, x.o.company || '-', x.o.unitName, x.o.departmentGroup || '-', fd(x.d), x.days == null ? '-' : x.days, L[x.b], x.o.trainerName];
    const H = ['Nama', 'ID', 'Company', 'Unit', 'Departemen', 'Tanggal', 'Sisa Hari', 'Status', 'Trainer'];
    el.querySelector('[data-body]').innerHTML = tbl(H, rows.filter(x => x.b === 'x' || x.b === '30').slice(0, 100).map(x => { const l = line(x).map(esc); l[7] = badge(L[x.b], x.b === 'x' ? RED : AMB); return l; }));
    csvBtn(el, 'Refresher_Operator', H, rows.map(line));
  }

  /* 4. Karyawan baru & masa kerja (hanya karyawan aktif terdeduplikasi) */
  function newHireSection(D) {
    const el = shell('panel-manpower', 'ext-newhire', 'Karyawan Baru & Masa Kerja', 'Karyawan aktif masuk ≤180 hari terakhir (hireDate, cadangan additionDate) yang belum punya training induction/safety selesai. Pencocokan berdasar nama topik, bukan standar jabatan.');
    if (!el) return;
    const mp = getActiveManpower(D);
    const t0 = today(), done = new Map();
    (D.trainingRealization || []).forEach(r => {
      const k = String(r.employeeId || '').trim().toUpperCase();
      if (k && isDone(r)) {
        (done.get(k) || done.set(k, []).get(k)).push(String(r.competencyTrainingTopic || ''));
      }
    });
    const RE = /induction|induksi|orientasi|safety|k3|hse|keselamatan/i, seen = new Set(), all = [];
    mp.forEach(m => {
      const id = String(m.employeeId || m.id || '').trim().toUpperCase();
      if (!id || ['-', '0', 'N/A', 'TBA', 'NONE'].includes(id) || seen.has(id)) return;
      seen.add(id);
      const d = pd(m.hireDate) || pd(m.additionDate); if (!d || d > t0) return;
      all.push({ m, id, d, days: Math.round((t0 - d) / 864e5) });
    });
    if (!all.length) { el.querySelector('[data-body]').innerHTML = '<p class="text-on-surface-variant font-body-sm">hireDate/additionDate belum terisi di tab manpower aktif.</p>'; return; }
    const B = [['< 1 tahun', 0, 365], ['1–3 tahun', 365, 1095], ['3–5 tahun', 1095, 1825], ['> 5 tahun', 1825, 1e9]];
    el.querySelector('[data-stats]').innerHTML = B.map(([l, a, b]) => stat(l, all.filter(x => x.days >= a && x.days < b).length)).join('');
    const pend = all.filter(x => x.days <= 180 && !(done.get(x.id) || []).some(tp => RE.test(tp))).sort((a, b) => a.days - b.days);
    const H = ['Nama', 'NRP', 'Departemen', 'Jabatan', 'Tgl Masuk', 'Hari Kerja'], line = x => [x.m.employeeName, x.id, x.m.department, x.m.position, fd(x.d), x.days];
    el.querySelector('[data-body]').innerHTML = `<p class="font-label-md mb-1"><b>${pend.length.toLocaleString('id-ID')}</b> karyawan baru aktif belum punya induction/safety selesai</p>` + tbl(H, pend.slice(0, 100).map(x => line(x).map(esc)));
    csvBtn(el, 'Karyawan_Baru_Belum_Induction', H, pend.map(line));
  }

  /* 5. Rekap Sesi Asesmen & Simulator (ditampilkan di tab Ringkasan) */
  function assessSection(D) {
    const rawAs = D.assessmentResults || [];
    const as = typeof hasAssessmentResultFields === 'function'
      ? rawAs.filter(hasAssessmentResultFields)
      : rawAs.filter(a => a.examId || a.employeeId);
    const sm = D.simulatorResults || [];
    const el = shell('panel-summary', 'ext-assess', 'Rekap Sesi Asesmen & Simulator', 'Per penyelenggara/batch (asesmen) dan per tipe simulator. PIN ujian sengaja tidak ditampilkan.');
    if (!el) return;
    const g = {};
    as.forEach(a => {
      const k = (a.organizer || '-') + '||' + (a.sessionBatch || '-');
      const o = g[k] = g[k] || { n: 0, s: 0, sn: 0, p: 0, ev: 0, r: 0, rn: 0 };
      o.n++;
      const sc = parseFloat(String(a.finalScore == null ? '' : a.finalScore).replace(',', '.'));
      if (Number.isFinite(sc)) { o.s += sc; o.sn++; }
      const ps = String(a.passStatus || '').toLowerCase();
      if (typeof isPassStatus === 'function' && isPassStatus(ps)) { o.p++; o.ev++; }
      else if (/tidak|belum|gagal|fail|false|remidi|remedial|\bnot\b/.test(ps)) { o.ev++; }
      const rt = dur(a.remainingTime); if (rt != null) { o.r += rt; o.rn++; }
    });
    const aRows = Object.entries(g).sort((a, b) => b[1].n - a[1].n).map(([k, o]) => {
      const [org, bt] = k.split('||');
      return [org, bt, o.n, o.sn ? (o.s / o.sn).toFixed(1) : '-', o.ev ? (o.p / o.ev * 100).toFixed(0) + '%' : '-', o.rn ? (o.r / o.rn).toFixed(1) : '-'].map(esc);
    });
    const sg = {}; sm.forEach(s => { const k = s.simulatorType || '-'; const o = sg[k] = sg[k] || { n: 0, d: 0, dn: 0 }; o.n++; const d = dur(s.simulatorDuration); if (d != null) { o.d += d; o.dn++; } });
    const sRows = Object.entries(sg).sort((a, b) => b[1].n - a[1].n).map(([k, o]) => [esc(k), o.n, o.dn ? (o.d / o.dn).toFixed(1) : '-']);
    el.querySelector('[data-body]').innerHTML = '<h4 class="font-label-md font-semibold mb-1">Asesmen per penyelenggara & batch</h4>' + tbl(['Penyelenggara', 'Batch', 'Peserta', 'Rata-rata Skor', 'Lulus', 'Sisa Waktu Rata-rata'], aRows) + '<h4 class="font-label-md font-semibold mt-3 mb-1">Simulator per tipe</h4>' + tbl(['Tipe', 'Sesi', 'Durasi Rata-rata'], sRows);
  }

  window.addEventListener('dash:rendered', () => {
    const D = window.EXCEL_DATA || {};
    [budgetSection, refresherSection, newHireSection, assessSection].forEach(fn => { try { fn(D); } catch (e) { console.error('Modul tambahan gagal:', fn.name, e); } });
  });
  window.addEventListener('he:filtered', () => {
    try { refresherSection(window.EXCEL_DATA || {}); } catch (e) { console.error('Refresher add-on gagal sinkron:', e); }
  });
})();

/* Catatan penjelasan: disembunyikan secara default, dibuka lewat tombol "Catatan" */
(function () {
  const IDS = ['training-matrix-dept-note', 'training-matrix-note', 'summary-manpower-chart-note', 'summary-safety-chart-note', 'summary-schedule-note', 'trainer-hours-note', 'he-trainer-hours-note'];
  const PREFIX = ['Tab Safety dan All dihitung live', 'Geser tabel ke samping', 'Arahkan kursor (hover)', 'Setiap baris training dihitung sekali', 'Mencakup refresh operator'];
  function setup(note) {
    if (!note || !note.parentNode || note.dataset.collapsible) return;
    note.dataset.collapsible = '1';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'inline-flex items-center gap-1 text-outline hover:text-primary transition-colors cursor-pointer font-label-sm text-label-sm';
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<span class="material-symbols-outlined text-[15px]">info</span><span>Catatan</span>';
    note.parentNode.insertBefore(btn, note);
    const sync = () => {
      const has = note.textContent.trim().length > 0;
      btn.style.display = has ? '' : 'none';
      const open = btn.getAttribute('aria-expanded') === 'true';
      note.style.display = has && open ? '' : 'none';
    };
    btn.addEventListener('click', () => { btn.setAttribute('aria-expanded', btn.getAttribute('aria-expanded') === 'true' ? 'false' : 'true'); sync(); });
    new MutationObserver(sync).observe(note, { childList: true, characterData: true, subtree: true });
    sync();
  }
  const run = () => {
    IDS.forEach(id => setup(document.getElementById(id)));
    document.querySelectorAll('p, span').forEach(el => { if (!el.children.length && PREFIX.some(p => el.textContent.trim().startsWith(p))) setup(el); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
