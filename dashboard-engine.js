// =========================================================================
// PANI GOLD PROJECT - L&D DASHBOARD ENGINE (SYNC, KPI, MATRIX, CSV, ADD-ONS)
// =========================================================================

  /** Normalisasi fleksibel nama topik pelatihan (tanda baca, typo umum, spasi, Romawi LOTO, singkatan & ID↔EN)
   *  dengan pemisahan tegas antara Induksi, 18 Modul Safety Mandatory, LOTO 1 vs LOTO 2, dan pelatihan lanjutan/khusus. */
  const __canonTopicCache = new Map();
  function canonicalTrainingTopic(str) {
    if (str == null || str === '') return '';
    const rawKey = typeof str === 'string' ? str : String(str);
    const cached = __canonTopicCache.get(rawKey);
    if (cached !== undefined) return cached;

    let s = rawKey
      .toLowerCase()
      .replace(/\u00a0/g, ' ')
      .replace(/&/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const save = val => {
      if (__canonTopicCache.size >= 20000) __canonTopicCache.clear();
      __canonTopicCache.set(rawKey, val);
      return val;
    };
    if (!s) return save('');

    // 1. Pisahkan tegas topik Induksi (tidak pernah dipetakan ke Safety Mandatory)
    if (/\b(induction|induksi|orientasi|orientation)\b|^general\s+ohs(?:e)?\b/.test(s)) {
      if (/\b(general\s+)?ohs(?:e)?\b/.test(s) && !/\b(hr|opp|hlo|adr|mining|processing|specific)\b/.test(s)) return save('general ohse induction');
      if (/\bhr\b/.test(s)) return save('hr induction');
      if (/\bopp\b/.test(s)) return save('induksi opp');
      if (/\bhlo\b/.test(s)) return save('induksi hlo');
      if (/\badr\b/.test(s)) return save('induksi adr');
      if (/\bmining\b/.test(s)) return save('induksi mining');
      if (/\bprocessing\b/.test(s)) return save('induksi processing');
      if (/\bspecific\s+area\b/.test(s)) return save('induksi specific area');
      return save(s.replace(/\b(and|dan|the|di|at|for|untuk)\b/g, ' ').replace(/\s+/g, ' ').trim());
    }

    // 2. Normalisasi ejaan, spasi gabungan, jamak, Romawi LOTO, dan padanan kata ID <-> EN
    s = s
      .replace(/\blockout\b/g, 'lock out')
      .replace(/\btagout\b/g, 'tag out')
      .replace(/\bblindspot\b/g, 'blind spot')
      .replace(/\bloto\s*1\b|\bloto\s+i\b/g, 'loto 1')
      .replace(/\bloto\s*2\b|\bloto\s+ii\b/g, 'loto 2')
      .replace(/\bgeotech(?:nik|nic)?\b/g, 'geotechnical')
      .replace(/\bheights\b/g, 'height')
      .replace(/\bergonomics?\b|\bergonomi\b/g, 'ergonomic')
      .replace(/\bhazmat\b/g, 'hazardous material')
      .replace(/\bradiation\b/g, 'radiasi')
      .replace(/\bkimia\b/g, 'chemical')
      .replace(/\bmsds\b|\bldkb\b|\bmaterial\s+safety\s+data\s+sheet\b/g, 'safety data sheet sds')
      .replace(/\s+/g, ' ')
      .trim();

    // 3. Pemetaan fleksibel resmi 18 Modul Safety Mandatory (semua kunci >= 6 char agar lolos guard di seluruh modul)
    const isAdvSpec = /\b(rescue|penyelamatan|advance|advanced|ert|brigade|lead|inspector|pengawas|scaffolding|scaffolder|tot|trainer|medical|doctor|paramedic)\b/.test(s);
    if (/^broa$|\bbaseline\s+risk\b.*\bopportunity\b|\bbroa\b/.test(s)) return save('baseline risk opportunity assessment');
    if (!isAdvSpec && (/^bff$|\bbasic\s+fire\s*fighting\b|\bfire\s*fighting\b|\bpemadam\s+kebakaran\b/.test(s))) return save('basic fire fighting');
    if (!isAdvSpec && (/^bfa$|\bbhd$|\bbasic\s+first\s+aid\b|\bfirst\s+aid\b|\bpertolongan\s+pertama\b|\bbantuan\s+hidup\s+dasar\b/.test(s))) return save('basic first aid');
    if (/\bcritical\s+risk\s+management\b|\bcrm\b.*\bperiksa\b|^crm$|\bperiksa\b/.test(s)) return save('critical risk management periksa');
    if (/\bfatigue\b.*\bfit\s+(?:to|for)\s+work\b|\bfatigue\s+management\b|\bfit\s+to\s+work\b/.test(s)) return save('fatigue management fit to work');
    if (/\bgeotechnical\s+hazard\b|\bbahaya\s+geoteknik\b/.test(s)) return save('geotechnical hazard');
    if (/\bhand\s+injury\b|\bcedera\s+tangan\b/.test(s)) return save('hand injury prevention');
    if (/\bradiasi\b.*\bchemical\b|\bchemical\b.*\bradiasi\b/.test(s)) return save('hazard radiasi chemical');
    if (/\bhazardous\s+(?:material|waste)\b|\bpengelolaan\s+(?:bahan|limbah)\s+b3\b|\blimbah\s+b3\b|\bbahan\s+b3\b/.test(s)) return save('hazardous material waste management');
    if (/\bloto\s+1\b/.test(s)) return save('isolation lock out tag out loto 1');
    if (/\bloto\s+2\b/.test(s)) return save('isolation lock out tag out loto 2');
    if (/\bmanual\s+handling\b/.test(s)) return save('manual handling ergonomic');
    if (/\bsafety\s+data\s+sheet\b|\bsds\b/.test(s)) return save('safety data sheet');
    if (/\bspotter\b.*\bblind\s+spot\b|\bblind\s+spot\b.*\bspotter\b|^spotter$|^blind\s+spot$/.test(s)) return save('spotter blind spot');
    if (/\btraffic\s+management\b|\bmanajemen\s+lalu\s+lintas\b/.test(s)) return save('traffic management');
    if (!isAdvSpec && /\bconfined\s+space\b|\bruang\s+terbatas\b/.test(s)) return save('working confined space');
    if (!isAdvSpec && (/^wah$|\bworking\s+(?:at\s+)?height\b|\bbekerja\s+(?:di\s+)?ketinggian\b/.test(s))) return save('working height');
    if (!isAdvSpec && /\bnear\s+water\b|\bdekat\s+air\b/.test(s)) return save('working near water');

    // 4. Normalisasi umum untuk topik di luar 18 Safety Mandatory & Induksi
    return save(s
      .replace(/\b(and|dan|the|di|at|for|untuk)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\s+(training|pelatihan|awareness|sosialisasi)$/, '')
      .trim());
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

  /** Kumpulkan gabungan aturan JCS untuk satu karyawan across all 3 JCS rule tiers (dimemoisasi per jcsIndex & profil). */
  const __jcsRuleResolveCache = new WeakMap();
  const __jcsRuleRawCache = new WeakMap();
  function resolveEmployeeJcsRuleMap(jcsIndex, employee) {
    if (!jcsIndex || !employee) return { rules: new Map(), matchedByPosition: false, matchedByLevel: false };

    let rawCache = __jcsRuleRawCache.get(jcsIndex);
    if (!rawCache) {
      rawCache = new Map();
      __jcsRuleRawCache.set(jcsIndex, rawCache);
    }
    const rawKey = `${employee.department || ''}\x01${employee.position || ''}\x01${employee.level || ''}`;
    const rawHit = rawCache.get(rawKey);
    if (rawHit) return rawHit;

    const deptKey = canonicalJcsDeptKey(employee.department);
    const posKey = cleanJcsText(employee.position);
    let lvlKey = resolveEmployeeJcsLevel(employee);
    if ((lvlKey === 'senior manager' || lvlKey === 'general manager') && !jcsIndex.blankScopeLevels.has(lvlKey)) {
      lvlKey = 'manager';
    }

    let idxCache = __jcsRuleResolveCache.get(jcsIndex);
    if (!idxCache) {
      idxCache = new Map();
      __jcsRuleResolveCache.set(jcsIndex, idxCache);
    }
    const cacheKey = `${deptKey}|${posKey}|${lvlKey}`;
    const cached = idxCache.get(cacheKey);
    if (cached) {
      if (rawCache.size < 10000) rawCache.set(rawKey, cached);
      return cached;
    }

    const rules = new Map();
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

    const result = { rules, matchedByPosition, matchedByLevel };
    idxCache.set(cacheKey, result);
    if (rawCache.size < 10000) rawCache.set(rawKey, result);
    return result;
  }

// FUNGSI UTAMA: KIRA SEMULA & PAPARKAN KESELURUHAN PAPAN PEMUKA DARI EXCEL / SPREADSHEET
  function renderAllDashboardFromExcel(data) {
    if (!data) return;

    // Tab Pemetaan Standardisasi (Nama Baru camelCase, Nama Lama & Excel)
    const realisasi = getSheetData(data, 'trainingRealization');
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
          idCollisionGroupCount: internalResult.idCollisionGroupCount,
          idCollisionRowCount: internalResult.idCollisionRowCount,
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
          idCollisionGroupCount: mitraResult.idCollisionGroupCount,
          idCollisionRowCount: mitraResult.idCollisionRowCount,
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
        const isGeneric = typeof isGenericManpowerId === 'function'
          ? isGenericManpowerId(id)
          : (!id || ['-', '0', 'N/A', 'NA', 'N/P', 'NP', 'NONE', 'NULL', 'TBA', 'TBD'].includes(id));
        if (isGeneric) return;
        const identity = typeof getManpowerSourceIdentity === 'function'
          ? getManpowerSourceIdentity(row)
          : { key: `id:${id}` };
        const dedupKey = identity ? identity.key : `id:${id}`;
        if (!uniqueMap.has(dedupKey)) uniqueMap.set(dedupKey, row);
        else {
          const existing = uniqueMap.get(dedupKey);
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
        const fallbackEntity = isMitra ? 'Labour Supply' : 'Organik MDKA';
        m.entity = typeof normalizeManpowerEntityValue === 'function'
          ? normalizeManpowerEntityValue(m.entity, fallbackEntity)
          : (String(m.entity || '').trim() || fallbackEntity);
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
    const normEmpIdStrict = raw => String(raw == null ? '' : raw).replace(/[\u00a0\u200B\uFEFF]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
    realisasi.forEach(r => {
      const empId = normEmpIdStrict(r.employeeId);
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

    // Cache ringkasan kepatuhan per personel dalam satu siklus render agar personel Internal tidak dihitung 2x (statsInternal + statsTotal)
    const empComplianceSummaryCache = new Map();

    // Fungsi Inti Kalkulasi Kepatuhan
    function calculateComplianceStats(targetList, collectTopicStats, collectPending) {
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
      const recordTopicDate = (store, topic, departmentKey, isDone, ts) => {
        if (!isDone) return;
        if (!store.has(topic)) store.set(topic, { ts: [], undated: 0, byDept: {} });
        const entry = store.get(topic);
        const dk = departmentKey || '__shared__';
        if (!entry.byDept[dk]) entry.byDept[dk] = { ts: [], undated: 0 };
        if (ts == null) {
          entry.undated++;
          entry.byDept[dk].undated++;
        } else {
          entry.ts.push(ts);
          entry.byDept[dk].ts.push(ts);
        }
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
        const empId = normEmpIdStrict(m.employeeId);
        const pos = cleanKey(m.position);
        const rawDept = (m.department || '').toString().trim();
        const matchedDef = matchDepartment(rawDept);
        const matchedKey = matchedDef ? matchedDef.key : null;
        const targetDeptStat = matchedKey ? deptStats[matchedKey] : sharedSiteStats;
        targetDeptStat.mp++;

        const summaryKey = `${empId}|${matchedKey || rawDept}|${pos}|${String(m.level || '')}`;
        if (!collectTopicStats && !collectPending) {
          const cachedEmp = empComplianceSummaryCache.get(summaryKey);
          if (cachedEmp) {
            if (cachedEmp.reqCount > 0) {
              totalTarget += cachedEmp.reqCount;
              totalDone += cachedEmp.empCompleted;
              targetDeptStat.total += cachedEmp.reqCount;
              targetDeptStat.done += cachedEmp.empCompleted;
              targetDeptStat.pending += (cachedEmp.reqCount - cachedEmp.empCompleted);
            } else if (cachedEmp.mappedNoTarget) {
              targetDeptStat.mappedNoTargetMp++;
            } else {
              unmappedManpowerCount++;
              if (pos) unmappedPositions.add(pos);
              else unmappedWithoutPositionCount++;
            }
            return;
          }
        }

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
              if (isDone && topicStats) pickTs(trDoneDateMap.get(empId)?.get(reqTopic));
            }
            if (!isDone && empDoneCodes && empDoneCodes.size > 0) {
              const reqCodes = competencyCodesByName.get(reqTopic);
              if (reqCodes) {
                for (const code of reqCodes) {
                  if (empDoneCodes.has(code)) {
                    if (topicStats) pickTs(trDoneCodeDateMap.get(empId)?.get(code));
                    isDone = true;
                    break;
                  }
                }
              }
            }
            if (!isDone && empCanonDones && empCanonDones.size > 0) {
              const canonReq = canonicalTrainingTopic(reqTopic);
              if (canonReq && canonReq.length >= 6 && empCanonDones.has(canonReq)) {
                if (topicStats) pickTs(trDoneCanonDateMap.get(empId)?.get(canonReq));
                isDone = true;
              }
            }

            if (isDone) {
              empCompleted++;
            } else if (collectPending) {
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
              recordTopicDate(topicDates, reqTopic, departmentKey, isDone, doneTs);
              if (mandatoryReqSet && mandatoryReqSet.has(reqTopic)) {
                recordTopicStat(mandatoryTopicStats, reqTopic, departmentKey, isDone);
                recordTopicDate(mandatoryTopicDates, reqTopic, departmentKey, isDone, doneTs);
              }
            }
          });

          totalDone += empCompleted;
          targetDeptStat.done += empCompleted;
          targetDeptStat.pending += (reqCount - empCompleted);
          empComplianceSummaryCache.set(summaryKey, { reqCount, empCompleted, mappedNoTarget: false });
        } else {
          const mappedNoTarget = Boolean(resolvedJcs.rules.size > 0 || (pos && mappedPositionSet.has(pos)));
          if (mappedNoTarget) {
            targetDeptStat.mappedNoTargetMp++;
          } else {
            unmappedManpowerCount++;
            if (pos) unmappedPositions.add(pos);
            else unmappedWithoutPositionCount++;
          }
          empComplianceSummaryCache.set(summaryKey, { reqCount: 0, empCompleted: 0, mappedNoTarget });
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

    // Hitung statsInternal lebih dulu agar ringkasan per personel Internal bisa langsung dipakai ulang oleh statsTotal (tanpa hitung ulang 2x)
    const statsInternal = calculateComplianceStats(internalManpower, true, false);
    const statsTotal = calculateComplianceStats(allManpower, false, false);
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
    const buildTrainingMatrixLiveRows = (matrixRows, sourceTopicStats, extraTopicStats, sourceTopicDates) => {
      let unmappedCount = 0;
      const canonLookup = buildCanonTopicLookup(sourceTopicStats);
      const deptLabelMap = new Map();
      DEPT_DEFINITIONS.forEach(d => deptLabelMap.set(d.key, d.shortName || d.label || d.key));
      deptLabelMap.set('__shared__', 'Departemen Lain / Shared');

      const rows = matrixRows.map(row => {
        const perDeptExtra = extraTopicStats?.get(cleanKey(row.title)) || {};
        const extraDone = Object.values(perDeptExtra).reduce((sum, v) => sum + (v || 0), 0);
        const topics = new Set(resolveMatrixTopics(row, sourceTopicStats, canonLookup));
        if (!topics.size) {
          unmappedCount++;
          return { ...row, target: null, done: null, pending: null, extraDone, actualDone: extraDone, percent: null, mapped: false, completionTs: [], deptBreakdown: [] };
        }
        let target = 0, done = 0;
        const completionTs = [];
        const deptAcc = new Map();
        topics.forEach(topic => {
          const perDepartment = sourceTopicStats.get(topic) || {};
          Object.entries(perDepartment).forEach(([dk, c]) => {
            if (!c) return;
            target += c.total;
            done += c.done;
            let d = deptAcc.get(dk);
            if (!d) {
              d = { key: dk, name: deptLabelMap.get(dk) || dk, target: 0, done: 0, ts: [] };
              deptAcc.set(dk, d);
            }
            d.target += c.total;
            d.done += c.done;
          });
          const dated = sourceTopicDates && sourceTopicDates.get(topic);
          if (dated) {
            dated.ts.forEach(t => completionTs.push(t));
            if (dated.byDept) {
              Object.entries(dated.byDept).forEach(([dk, de]) => {
                let d = deptAcc.get(dk);
                if (!d) {
                  d = { key: dk, name: deptLabelMap.get(dk) || dk, target: 0, done: 0, ts: [] };
                  deptAcc.set(dk, d);
                }
                if (Array.isArray(de.ts)) de.ts.forEach(t => d.ts.push(t));
              });
            }
          }
        });
        completionTs.sort((x, y) => x - y);
        const deptBreakdown = Array.from(deptAcc.values())
          .filter(d => d.target > 0)
          .map(d => {
            d.ts.sort((x, y) => x - y);
            return {
              key: d.key,
              name: d.name,
              target: d.target,
              done: d.done,
              undone: Math.max(0, d.target - d.done),
              ts: d.ts
            };
          });
        return {
          ...row,
          target,
          done,
          pending: Math.max(0, target - done),
          extraDone,
          actualDone: done + extraDone,
          percent: target ? (done / target) * 100 : null,
          mapped: true,
          completionTs,
          deptBreakdown
        };
      });
      return { rows, unmappedCount, mappedCount: rows.length - unmappedCount };
    };
    const buildTrainingMatrixTrend = (matrixRows, sourceTopicStats, sourceTopicDates) => {
      let target = 0, undated = 0;
      const events = [];
      const deptEvents = {};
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
          if (dated) {
            dated.ts.forEach(t => events.push(t));
            undated += dated.undated;
            if (dated.byDept) {
              Object.entries(dated.byDept).forEach(([dk, de]) => {
                if (!deptEvents[dk]) deptEvents[dk] = { ts: [], undated: 0 };
                de.ts.forEach(t => deptEvents[dk].ts.push(t));
                deptEvents[dk].undated += de.undated;
              });
            }
          }
        });
      });
      events.sort((x, y) => x - y);
      Object.values(deptEvents).forEach(de => de.ts.sort((x, y) => x - y));
      return { target, events, undated, deptEvents };
    };

    const safetyMatrixRows = TRAINING_MATRIX_INTERNAL.filter(row => row.safety);
    window.SUMMARY_SAFETY_LIVE_ROWS = buildTrainingMatrixLiveRows(safetyMatrixRows, statsInternal.mandatoryTopicStats, statsInternal.extraMandatoryTopicStats, statsInternal.mandatoryTopicDates);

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
          buttons.push(`<button type="button" data-level-key="${esc(lv.key)}" onclick="toggleComplianceLevel(this.dataset.levelKey)" aria-pressed="${active}" title="${esc(lv.label)}: ${lv.count.toLocaleString('id-ID')} personel" class="${pillCls(active)}">${esc(lv.label)}</button>`);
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
        safety: buildTrainingMatrixLiveRows(safetyMatrixRows, scopedStats.mandatoryTopicStats, scopedStats.extraMandatoryTopicStats, scopedStats.mandatoryTopicDates),
        all: buildTrainingMatrixLiveRows(TRAINING_MATRIX_INTERNAL, scopedStats.topicStats, scopedStats.extraTopicStats, scopedStats.topicDates)
      };
      window.TRAINING_MATRIX_DEPARTMENT_STATS = {
        safety: buildTrainingMatrixDepartmentStats(safetyMatrixRows, scopedStats.mandatoryTopicStats, scopedStats, scopedStats.extraMandatoryTopicStats),
        all: buildTrainingMatrixDepartmentStats(TRAINING_MATRIX_INTERNAL, scopedStats.topicStats, scopedStats, scopedStats.extraTopicStats)
      };
      window.TRAINING_MATRIX_TREND = {
        safety: buildTrainingMatrixTrend(safetyMatrixRows, scopedStats.mandatoryTopicStats, scopedStats.mandatoryTopicDates),
        all: buildTrainingMatrixTrend(TRAINING_MATRIX_INTERNAL, scopedStats.topicStats, scopedStats.topicDates)
      };
      if (typeof renderExecutiveSummary === 'function') {
        lazyPanel(9, () => renderExecutiveSummary(data));
      }
      if (typeof renderReportDashboard === 'function') {
        lazyPanel(13, () => renderReportDashboard(data));
      }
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

    // Fallback scope kepatuhan (dipakai jika data tab spesifik belum tersedia)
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
    const heScoreSummaryOv = typeof buildHePrePostAnalytics === 'function'
      ? buildHePrePostAnalytics(heAssessOverview.some(r => parseHeTestScore(r.preTestScore) != null || parseHeTestScore(r.postTestScore) != null) ? heAssessOverview : operators)
      : null;
    const topUnitsTxt = topUnits.length ? topUnits.map(([k, v]) => `${k} (${v})`).join(', ') : '-';
    const scoreHint = heScoreSummaryOv && heScoreSummaryOv.avgPost != null
      ? ` • Post ${heScoreSummaryOv.avgPost.toFixed(1)}` + (heScoreSummaryOv.avgPre != null ? ` (Pre ${heScoreSummaryOv.avgPre.toFixed(1)})` : '')
      : '';
    setTxt('interview-top-units', topUnitsTxt + scoreHint);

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
    if (headerLiveDot) headerLiveDot.className = 'w-1.5 h-1.5 rounded-full bg-success';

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
    if (typeof renderReportDashboard === 'function') {
      lazyPanel(13, () => renderReportDashboard(data));
    }
    if (typeof renderMitraDashboard === 'function') {
      lazyPanel(14, () => renderMitraDashboard(data));
    }
    if (typeof renderMekanikalDashboard === 'function') {
      lazyPanel(15, () => renderMekanikalDashboard(data));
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
  async function cacheDelete(key) {
    try {
      const db = await idbOpen(); if (!db) return;
      await new Promise(res => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(key);
        tx.oncomplete = () => res();
        tx.onerror = () => res();
      });
    } catch (e) { console.warn('Hapus cache gagal:', e); }
  }

  const PAYLOADS = {};      // payload ringkas per tab (untuk cache)
  window.EXCEL_DATA_RAW = {}; // data lengkap sebelum filter tahun
  window.EXCEL_DATA = {};   // data aktif (mengikuti Filter Tahun Global): { kunciTab: [ {kolom: nilai} ] }
  window.GLOBAL_YEAR_FILTER = 'ALL';
  let isLoading = false;

  // =========================================================================
  // FILTER TAHUN GLOBAL (BERLAKU DI SEMUA SHEET & PANEL DASHBOARD)
  // =========================================================================
  const YEAR_FILTER_DATE_FIELDS = {
    trainingRealization: ['trainingDate', 'date', 'tanggal', 'tanggalTraining'],
    heRecord: ['startDate', 'endDate', 'refresherDate', 'date', 'tanggal'],
    assessmentResults: ['submitTime', 'date', 'tanggal', 'examDate'],
    simulatorResults: ['submitTime', 'date', 'tanggal', 'sessionDate'],
    trainerActivity: ['timestampInput', 'tanggalInput', 'tanggal', 'date', 'trainingDate', 'timestamp'],
    trainingEvaluation: ['trainingDate', 'date', 'tanggal', 'timestamp'],
    schedule: ['tanggalMulai', 'startDate', 'tanggalSelesai', 'endDate', 'tanggal', 'date'],
    manpower: ['hireDate', 'additionDate', 'dateOfHire'],
    manpowerInternal: ['hireDate', 'additionDate', 'dateOfHire'],
    manpowerMitra: ['hireDate', 'additionDate', 'dateOfHire'],
    lndTrainerList: ['dateOfHire', 'hireDate'],
    mechanicalResult: ['assessmentDate']
  };
  // Sheet transaksional yang langsung difilter di window.EXCEL_DATA;
  // sheet master/referensi (manpower, JCS, competencyList, lndTrainerList, unitList) tetap utuh
  // agar denominator kepatuhan & roster trainer tidak rusak (manpower difilter khusus di tab Tenaga Kerja & Data Sumber).
  const GLOBAL_TRANSACTIONAL_SHEETS = new Set([
    'trainingRealization',
    'heRecord',
    'assessmentResults',
    'simulatorResults',
    'trainerActivity',
    'trainingEvaluation',
    'schedule'
  ]);
  const MASTER_NO_DATE_SHEETS = new Set([
    'competencyList',
    'jobStandards',
    'jobCompetencyStandards',
    'unitList'
  ]);
  const YEAR_MON_MAP = {
    jan: 0, feb: 1, mar: 2, apr: 3, mei: 4, may: 4, jun: 5,
    jul: 6, agu: 7, ags: 7, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, des: 11, dec: 11
  };

  function extractYearFromDateVal(raw) {
    if (raw == null || raw === '') return null;
    if (raw instanceof Date) {
      if (isNaN(raw)) return null;
      const y = raw.getFullYear();
      return y >= 1990 && y <= 2100 ? String(y) : null;
    }
    if (typeof raw === 'number') {
      if (raw >= 1990 && raw <= 2100 && Number.isInteger(raw)) return String(raw);
      if (raw >= 20000 && raw <= 80000) {
        const u = new Date(Math.round((raw - 25569) * 864e5));
        const y = u.getUTCFullYear();
        return y >= 1990 && y <= 2100 ? String(y) : null;
      }
      return null;
    }
    const s = String(raw).replace(/\u00a0/g, ' ').trim();
    if (!s || /^[-—–]+$/.test(s)) return null;
    if (/^(19|20)\d{2}$/.test(s)) return s;
    let m = s.match(/^((?:19|20)\d{2})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (m) return m[1];
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.]((?:19|20)\d{2})/);
    if (m) return m[3];
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2})(?:\s|$)/);
    if (m) {
      const y = 2000 + parseInt(m[3], 10);
      return y >= 1990 && y <= 2100 ? String(y) : null;
    }
    m = s.match(/^(\d{1,2})[\s-]+([A-Za-z]{3})[a-z]*[\s,-]+((?:19|20)\d{2})/);
    if (m && YEAR_MON_MAP[m[2].toLowerCase()] != null) return m[3];
    m = s.match(/([A-Za-z]{3})[a-z]*[\s,.-]+(\d{1,2})[\s,.-]+((?:19|20)\d{2})/);
    if (m && YEAR_MON_MAP[m[1].toLowerCase()] != null) return m[3];
    if (typeof parseDateSafe === 'function') {
      const d = parseDateSafe(s);
      if (d && !isNaN(d)) {
        const y = d.getFullYear();
        return y >= 1990 && y <= 2100 ? String(y) : null;
      }
    }
    return null;
  }
  window.extractYearFromDateVal = extractYearFromDateVal;

  function detectDateFieldsForSheet(key, rows) {
    const preset = YEAR_FILTER_DATE_FIELDS[key];
    if (preset) return preset;
    if (MASTER_NO_DATE_SHEETS.has(key)) return [];
    const sample = Array.isArray(rows) ? rows.slice(0, 60) : [];
    if (!sample.length) return [];
    const detected = [];
    const keys = Object.keys(sample[0] || {});
    keys.forEach(col => {
      if (/(date|tanggal|tgl|time|waktu|mulai|selesai|tahun|year)/i.test(col)) {
        let hits = 0;
        for (let i = 0; i < sample.length; i++) {
          if (extractYearFromDateVal(sample[i][col])) { hits++; if (hits >= 1) break; }
        }
        if (hits > 0) detected.push(col);
      }
    });
    return detected;
  }

  function extractRowYears(row, fields, fallbackScan) {
    if (!row || typeof row !== 'object') return [];
    const years = new Set();
    if (Array.isArray(fields) && fields.length) {
      for (let i = 0; i < fields.length; i++) {
        const y = extractYearFromDateVal(row[fields[i]]);
        if (y) years.add(y);
      }
    }
    if (!years.size && fallbackScan) {
      const keys = Object.keys(row);
      for (let i = 0; i < keys.length; i++) {
        if (/(date|tanggal|tgl|time|waktu|mulai|selesai)/i.test(keys[i])) {
          const y = extractYearFromDateVal(row[keys[i]]);
          if (y) years.add(y);
        }
      }
    }
    return Array.from(years);
  }

  function filterRowsByYear(key, rows, year) {
    if (!Array.isArray(rows)) return [];
    if (!year || year === 'ALL') return rows.slice();
    const fields = detectDateFieldsForSheet(key, rows);
    const isRawScan = key === 'trainerActivity' || key === 'schedule' || key === 'summary';
    if (!fields.length && !isRawScan) return rows.slice();
    const yStr = String(year);
    const out = [];
    for (let i = 0; i < rows.length; i++) {
      const ys = extractRowYears(rows[i], fields, isRawScan);
      if (ys.includes(yStr)) out.push(rows[i]);
    }
    return out;
  }
  window.filterRowsByYear = filterRowsByYear;

  function sheetHasDateColumn(key, rows) {
    if (MASTER_NO_DATE_SHEETS.has(key)) return false;
    const fields = detectDateFieldsForSheet(key, rows);
    if (fields.length > 0) return true;
    const sample = Array.isArray(rows) ? rows.slice(0, 60) : [];
    for (let i = 0; i < sample.length; i++) {
      if (extractRowYears(sample[i], [], true).length > 0) return true;
    }
    return false;
  }

  function getAvailableYears(rawData) {
    const src = rawData || window.EXCEL_DATA_RAW || {};
    const yearSet = new Set([String(new Date().getFullYear())]);
    const scanKeys = [
      'trainingRealization', 'heRecord', 'assessmentResults', 'simulatorResults',
      'trainerActivity', 'trainingEvaluation', 'schedule',
      'manpowerInternal', 'manpowerMitra', 'manpower', 'mechanicalResult'
    ];
    scanKeys.forEach(k => {
      const rows = Array.isArray(src[k]) ? src[k] : [];
      if (!rows.length) return;
      const fields = detectDateFieldsForSheet(k, rows);
      const isRawScan = k === 'trainerActivity' || k === 'schedule';
      const currentYear = new Date().getFullYear();
      for (let i = 0; i < rows.length; i++) {
        const ys = extractRowYears(rows[i], fields, isRawScan);
        for (let j = 0; j < ys.length; j++) {
          const yn = Number(ys[j]);
          // Abaikan tahun masa depan (salah ketik tanggal seperti 2027-2030) agar filter tahun global tetap bersih
          if (yn >= 2000 && yn <= currentYear) yearSet.add(ys[j]);
        }
      }
    });
    if (window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL') {
      yearSet.add(String(window.GLOBAL_YEAR_FILTER));
    }
    return Array.from(yearSet).sort((a, b) => Number(b) - Number(a));
  }
  window.getAvailableYears = getAvailableYears;

  function syncGlobalYearFilterUI() {
    const cur = window.GLOBAL_YEAR_FILTER || 'ALL';
    const years = getAvailableYears(window.EXCEL_DATA_RAW);
    const optionsHtml = '<option value="ALL">Semua Tahun</option>'
      + years.map(y => `<option value="${esc(y)}"${y === cur ? ' selected' : ''}>${esc(y)}</option>`).join('');

    document.querySelectorAll('[data-global-year-select]').forEach(sel => {
      sel.innerHTML = optionsHtml;
      sel.value = cur;
    });

    const isActive = cur !== 'ALL';
    const wrap = document.getElementById('global-year-filter-wrap');
    if (wrap) {
      wrap.classList.toggle('border-primary', isActive);
      wrap.classList.toggle('bg-primary-container', isActive);
      wrap.classList.toggle('border-outline-variant', !isActive);
      wrap.classList.toggle('bg-white', !isActive);
    }
    const resetBtn = document.getElementById('global-year-reset-btn');
    if (resetBtn) resetBtn.classList.toggle('hidden', !isActive);

    document.querySelectorAll('[data-global-year-badge]').forEach(badge => {
      badge.textContent = isActive ? `Tahun ${cur}` : 'Semua Tahun';
      badge.classList.toggle('bg-primary', isActive);
      badge.classList.toggle('text-on-primary', isActive);
      badge.classList.toggle('bg-surface-container', !isActive);
      badge.classList.toggle('text-on-surface-variant', !isActive);
    });
    document.querySelectorAll('[data-global-year-reset]').forEach(btn => {
      btn.classList.toggle('hidden', !isActive);
    });
  }
  window.syncGlobalYearFilterUI = syncGlobalYearFilterUI;

  // =========================================================================
  // FILTER DATE OF HIRE MANPOWER (BULAN & TAHUN — SINKRON DI SEMUA PANEL)
  // =========================================================================
  window.GLOBAL_HIRE_YEAR = 'ALL';   // 'ALL' | 'YYYY'
  window.GLOBAL_HIRE_MONTH = 'ALL';  // 'ALL' | '01'..'12'
  const MANPOWER_HIRE_SHEETS = new Set(['manpower', 'manpowerInternal', 'manpowerMitra']);
  const HIRE_MONTH_LIST = [
    { val: '01', label: 'Januari', short: 'Jan' },
    { val: '02', label: 'Februari', short: 'Feb' },
    { val: '03', label: 'Maret', short: 'Mar' },
    { val: '04', label: 'April', short: 'Apr' },
    { val: '05', label: 'Mei', short: 'Mei' },
    { val: '06', label: 'Juni', short: 'Jun' },
    { val: '07', label: 'Juli', short: 'Jul' },
    { val: '08', label: 'Agustus', short: 'Agu' },
    { val: '09', label: 'September', short: 'Sep' },
    { val: '10', label: 'Oktober', short: 'Okt' },
    { val: '11', label: 'November', short: 'Nov' },
    { val: '12', label: 'Desember', short: 'Des' }
  ];

  function parseHireDateObj(raw) {
    if (raw == null || raw === '') return null;
    if (raw instanceof Date) return isNaN(raw) ? null : new Date(raw.getFullYear(), raw.getMonth(), raw.getDate());
    if (typeof raw === 'number') {
      if (raw >= 20000 && raw <= 80000) {
        const u = new Date(Math.round((raw - 25569) * 864e5));
        return isNaN(u) ? null : new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate());
      }
      return null;
    }
    const s = String(raw).replace(/\u00a0/g, ' ').trim();
    if (!s || /^[-—–]+$/.test(s)) return null;
    let m = s.match(/^((?:19|20)\d{2})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?/);
    if (m) {
      const y = +m[1], mo = +m[2], d = m[3] ? +m[3] : 1;
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return new Date(y, mo - 1, d);
    }
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.]((?:19|20)\d{2})/);
    if (m) {
      const p1 = +m[1], p2 = +m[2], y = +m[3];
      if (p2 > 12 && p1 >= 1 && p1 <= 12) return new Date(y, p1 - 1, p2);
      if (p2 >= 1 && p2 <= 12 && p1 >= 1 && p1 <= 31) return new Date(y, p2 - 1, p1);
    }
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2})(?:\s|$)/);
    if (m) {
      const p1 = +m[1], p2 = +m[2], y = 2000 + (+m[3]);
      if (p2 > 12 && p1 >= 1 && p1 <= 12) return new Date(y, p1 - 1, p2);
      if (p2 >= 1 && p2 <= 12 && p1 >= 1 && p1 <= 31) return new Date(y, p2 - 1, p1);
    }
    m = s.match(/^(\d{1,2})[\s-]+([A-Za-z]{3})[a-z]*[\s,-]+((?:19|20)\d{2})/);
    if (m && YEAR_MON_MAP[m[2].toLowerCase()] != null) {
      return new Date(+m[3], YEAR_MON_MAP[m[2].toLowerCase()], +m[1]);
    }
    m = s.match(/^([A-Za-z]{3})[a-z]*[\s,.-]+(\d{1,2})[\s,.-]+((?:19|20)\d{2})/);
    if (m && YEAR_MON_MAP[m[1].toLowerCase()] != null) {
      return new Date(+m[3], YEAR_MON_MAP[m[1].toLowerCase()], +m[2]);
    }
    m = s.match(/^([A-Za-z]{3})[a-z]*[\s,-]+((?:19|20)\d{2})$/);
    if (m && YEAR_MON_MAP[m[1].toLowerCase()] != null) {
      return new Date(+m[2], YEAR_MON_MAP[m[1].toLowerCase()], 1);
    }
    if (typeof parseDateSafe === 'function') {
      const d = parseDateSafe(s);
      if (d && !isNaN(d)) return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }
    return null;
  }

  const __hireDateCache = typeof WeakMap === 'function' ? new WeakMap() : null;
  let __hireYearsCache = { intRef: null, mitRef: null, allRef: null, curYr: null, years: null };

  function extractHireYearMonth(row) {
    if (!row || typeof row !== 'object') return null;
    if (__hireDateCache && __hireDateCache.has(row)) return __hireDateCache.get(row);
    const raw = row.hireDate || row.dateOfHire || row.Date_Of_Hire || row['Date Of Hire'] || row['Hire Date'] || row['Tanggal Masuk'] || row.additionDate;
    let res = null;
    if (raw != null && raw !== '') {
      const d = parseHireDateObj(raw);
      if (d && !isNaN(d)) {
        const y = d.getFullYear();
        if (y >= 1990 && y <= 2100) {
          const mo = String(d.getMonth() + 1).padStart(2, '0');
          const dy = String(d.getDate()).padStart(2, '0');
          const monInfo = HIRE_MONTH_LIST[d.getMonth()];
          res = {
            year: String(y),
            month: mo,
            ymNum: y * 100 + (d.getMonth() + 1),
            yrNum: y,
            ym: `${y}-${mo}`,
            iso: `${y}-${mo}-${dy}`,
            display: `${dy} ${monInfo ? monInfo.short : mo} ${y}`
          };
        }
      }
      if (!res) {
        const yOnly = extractYearFromDateVal(raw);
        if (yOnly) {
          const yn = parseInt(yOnly, 10);
          res = { year: yOnly, month: '', ymNum: 0, yrNum: yn, ym: '', iso: '', display: yOnly };
        }
      }
    }
    if (__hireDateCache) __hireDateCache.set(row, res);
    return res;
  }
  window.extractHireYearMonth = extractHireYearMonth;

  function getManpowerHireCutoff(hireYear, hireMonth) {
    const hy = String(hireYear == null ? (window.GLOBAL_HIRE_YEAR || 'ALL') : hireYear).trim() || 'ALL';
    const hm = String(hireMonth == null ? (window.GLOBAL_HIRE_MONTH || 'ALL') : hireMonth).trim() || 'ALL';
    if (hy === 'ALL' && hm === 'ALL') return null;
    let yrNum;
    if (hy !== 'ALL') {
      yrNum = parseInt(hy, 10);
    } else {
      const availYears = getAvailableHireYears(window.EXCEL_DATA_RAW);
      yrNum = availYears.length ? parseInt(availYears[0], 10) : new Date().getFullYear();
    }
    if (!Number.isFinite(yrNum)) return null;
    const hasMonth = hm !== 'ALL' && /^\d{2}$/.test(hm);
    const moNum = hasMonth ? parseInt(hm, 10) : 12;
    const monObj = HIRE_MONTH_LIST[moNum - 1];
    return {
      year: String(yrNum),
      yrNum,
      month: String(moNum).padStart(2, '0'),
      ymNum: yrNum * 100 + moNum,
      label: hasMonth
        ? `s.d. ${monObj ? monObj.label : moNum} ${yrNum}`
        : `s.d. Desember ${yrNum}`,
      shortLabel: `s.d. ${monObj ? monObj.short : moNum} ${yrNum}`
    };
  }
  window.getManpowerHireCutoff = getManpowerHireCutoff;

  function matchRowAgainstCutoff(row, cutoff) {
    const info = extractHireYearMonth(row);
    if (!info || !info.yrNum) return false;
    if (info.ymNum) return info.ymNum <= cutoff.ymNum;
    return info.yrNum <= cutoff.yrNum;
  }

  function matchesManpowerHireFilter(row, hireYear, hireMonth) {
    const cutoff = getManpowerHireCutoff(hireYear, hireMonth);
    if (!cutoff) return true;
    return matchRowAgainstCutoff(row, cutoff);
  }
  window.matchesManpowerHireFilter = matchesManpowerHireFilter;

  function filterManpowerByHireDate(rows, hireYear, hireMonth) {
    const arr = Array.isArray(rows) ? rows : [];
    const cutoff = getManpowerHireCutoff(hireYear, hireMonth);
    if (!cutoff) return arr.slice();
    const out = [];
    for (let i = 0; i < arr.length; i++) {
      if (matchRowAgainstCutoff(arr[i], cutoff)) out.push(arr[i]);
    }
    return out;
  }
  window.filterManpowerByHireDate = filterManpowerByHireDate;

  function isManpowerHireFilterActive() {
    return (window.GLOBAL_HIRE_YEAR || 'ALL') !== 'ALL' || (window.GLOBAL_HIRE_MONTH || 'ALL') !== 'ALL';
  }
  window.isManpowerHireFilterActive = isManpowerHireFilterActive;

  function formatManpowerHireFilterLabel(hireYear, hireMonth) {
    const cutoff = getManpowerHireCutoff(hireYear, hireMonth);
    return cutoff ? cutoff.label : '';
  }
  window.formatManpowerHireFilterLabel = formatManpowerHireFilterLabel;

  function getAvailableHireYears(rawData) {
    const src = rawData || window.EXCEL_DATA_RAW || {};
    const intRef = src.manpowerInternal || null;
    const mitRef = src.manpowerMitra || null;
    const allRef = src.manpower || null;
    const curYr = window.GLOBAL_HIRE_YEAR || 'ALL';
    if (
      __hireYearsCache.years &&
      __hireYearsCache.intRef === intRef &&
      __hireYearsCache.mitRef === mitRef &&
      __hireYearsCache.allRef === allRef &&
      __hireYearsCache.curYr === curYr
    ) {
      return __hireYearsCache.years;
    }
    const currentYear = new Date().getFullYear();
    const yearSet = new Set([String(currentYear)]);
    [intRef, mitRef, allRef].forEach(rows => {
      if (!Array.isArray(rows)) return;
      for (let i = 0; i < rows.length; i++) {
        const info = extractHireYearMonth(rows[i]);
        if (info && info.yrNum >= 1990 && info.yrNum <= currentYear + 1) {
          yearSet.add(info.year);
        }
      }
    });
    if (curYr !== 'ALL') yearSet.add(String(curYr));
    const sorted = Array.from(yearSet).sort((a, b) => Number(b) - Number(a));
    __hireYearsCache = { intRef, mitRef, allRef, curYr, years: sorted };
    return sorted;
  }
  window.getAvailableHireYears = getAvailableHireYears;

  function syncManpowerHireFilterUI() {
    const hy = window.GLOBAL_HIRE_YEAR || 'ALL';
    const hm = window.GLOBAL_HIRE_MONTH || 'ALL';
    const isActive = hy !== 'ALL' || hm !== 'ALL';
    const years = getAvailableHireYears(window.EXCEL_DATA_RAW);
    const yearOpts = '<option value="ALL">Tanpa Cut-Off</option>'
      + years.map(y => `<option value="${esc(y)}"${y === hy ? ' selected' : ''}>${esc(y)}</option>`).join('');
    const monthOpts = '<option value="ALL">s.d. Akhir Tahun</option>'
      + HIRE_MONTH_LIST.map(m => `<option value="${m.val}"${m.val === hm ? ' selected' : ''}>s.d. ${esc(m.label)}</option>`).join('');

    document.querySelectorAll('[data-manpower-hire-year]').forEach(sel => {
      if (sel.dataset.hireOptsSig !== years.join(',')) {
        sel.innerHTML = yearOpts;
        sel.dataset.hireOptsSig = years.join(',');
      }
      if (sel.value !== hy) sel.value = hy;
    });
    document.querySelectorAll('[data-manpower-hire-month]').forEach(sel => {
      if (!sel.dataset.hireMonthInit) {
        sel.innerHTML = monthOpts;
        sel.dataset.hireMonthInit = '1';
      }
      if (sel.value !== hm) sel.value = hm;
    });
    document.querySelectorAll('[data-manpower-hire-reset]').forEach(btn => {
      btn.classList.toggle('hidden', !isActive);
    });
    const lbl = formatManpowerHireFilterLabel(hy, hm);
    document.querySelectorAll('[data-manpower-hire-badge]').forEach(badge => {
      badge.textContent = isActive ? `Cut-Off ${lbl}` : 'Tanpa Cut-Off';
      badge.classList.toggle('bg-[#1D3B2F]', isActive);
      badge.classList.toggle('text-white', isActive);
      badge.classList.toggle('bg-surface-container', !isActive);
      badge.classList.toggle('text-on-surface-variant', !isActive);
    });
    document.querySelectorAll('[data-manpower-hire-wrap]').forEach(wrap => {
      wrap.classList.toggle('border-primary', isActive);
      wrap.classList.toggle('bg-[#FAF6EC]', isActive);
    });
  }
  window.syncManpowerHireFilterUI = syncManpowerHireFilterUI;

  let __hireApplyTimer = null;
  window.setManpowerHireFilter = function (year, month, opts) {
    const curY = window.GLOBAL_HIRE_YEAR || 'ALL';
    const curM = window.GLOBAL_HIRE_MONTH || 'ALL';
    let nextY = year === undefined ? curY : (String(year || 'ALL').trim().toUpperCase() === 'ALL' ? 'ALL' : String(year).trim());
    let nextM = month === undefined ? curM : (String(month || 'ALL').trim().toUpperCase() === 'ALL' ? 'ALL' : String(month).trim().padStart(2, '0'));
    if (nextM !== 'ALL' && !HIRE_MONTH_LIST.some(x => x.val === nextM)) nextM = 'ALL';

    // Jika user memilih bulan cut-off saat tahun masih "Tanpa Cut-Off", otomatis pilih tahun terbaru agar cut-off jelas
    if (month !== undefined && nextM !== 'ALL' && nextY === 'ALL') {
      const avail = getAvailableHireYears(window.EXCEL_DATA_RAW);
      nextY = avail.length ? avail[0] : String(new Date().getFullYear());
    }
    // Jika user mereset tahun ke "Tanpa Cut-Off", ikut reset bulan cut-off
    if (year !== undefined && nextY === 'ALL') {
      nextM = 'ALL';
    }

    const changed = nextY !== curY || nextM !== curM;
    window.GLOBAL_HIRE_YEAR = nextY;
    window.GLOBAL_HIRE_MONTH = nextM;

    if (!changed && !(opts && opts.force)) {
      syncManpowerHireFilterUI();
      return;
    }

    exPage = 0;
    empMatrixPage = 1;
    window.manpowerRosterCurrentPage = 1;
    syncManpowerHireFilterUI();

    clearTimeout(__hireApplyTimer);
    __hireApplyTimer = setTimeout(() => {
      if (Object.keys(window.EXCEL_DATA_RAW || {}).length > 0) {
        renderNow();
      } else {
        rebuildActiveExcelData();
      }
      if (!(opts && opts.silent) && typeof showToastNotification === 'function') {
        const lbl = formatManpowerHireFilterLabel(nextY, nextM);
        showToastNotification(lbl
          ? `Date Cut-Off Manpower (${lbl}) aktif: menampilkan total kapasitas manpower dengan Date of Hire maksimal ${lbl.replace(/^s\.d\.\s*/i, '')}.`
          : 'Date Cut-Off Manpower direset: menampilkan seluruh kapasitas manpower.');
      }
    }, 0);
  };
  window.setManpowerHireYear = function (year) { window.setManpowerHireFilter(year, undefined); };
  window.setManpowerHireMonth = function (month) { window.setManpowerHireFilter(undefined, month); };
  window.resetManpowerHireFilter = function () { window.setManpowerHireFilter('ALL', 'ALL'); };

  function rebuildActiveExcelData() {
    const cur = window.GLOBAL_YEAR_FILTER || 'ALL';
    const hireActive = isManpowerHireFilterActive();
    const raw = window.EXCEL_DATA_RAW || {};
    const next = {};
    Object.keys(raw).forEach(k => {
      const rows = Array.isArray(raw[k]) ? raw[k] : [];
      if (cur !== 'ALL' && GLOBAL_TRANSACTIONAL_SHEETS.has(k)) {
        next[k] = filterRowsByYear(k, rows, cur);
      } else if (hireActive && MANPOWER_HIRE_SHEETS.has(k)) {
        next[k] = filterManpowerByHireDate(rows, window.GLOBAL_HIRE_YEAR, window.GLOBAL_HIRE_MONTH);
      } else {
        next[k] = rows;
      }
    });
    window.EXCEL_DATA = next;
    syncGlobalYearFilterUI();
    syncManpowerHireFilterUI();
  }
  window.rebuildActiveExcelData = rebuildActiveExcelData;

  window.setGlobalYearFilter = function (year, opts) {
    const rawVal = String(year == null ? 'ALL' : year).trim();
    const nextYear = (!rawVal || rawVal.toUpperCase() === 'ALL') ? 'ALL' : rawVal;
    const changed = nextYear !== window.GLOBAL_YEAR_FILTER;
    window.GLOBAL_YEAR_FILTER = nextYear;

    if (!changed && !(opts && opts.force)) {
      syncGlobalYearFilterUI();
      return;
    }

    exPage = 0;
    empMatrixPage = 1;
    window.manpowerRosterCurrentPage = 1;

    if (!(opts && opts.fromHeMaster) && typeof window.__syncHeMasterYearFromGlobal === 'function') {
      window.__syncHeMasterYearFromGlobal(nextYear);
    }
    if (typeof window.__resetTrainerPeriodsForYearChange === 'function') {
      window.__resetTrainerPeriodsForYearChange();
    }
    if (typeof window.__resetReportPeriodForYearChange === 'function') {
      window.__resetReportPeriodForYearChange();
    }
    if (typeof window.__resetMitraPeriodForYearChange === 'function') {
      window.__resetMitraPeriodForYearChange();
    }
    if (typeof window.__resetMekanikalPeriodForYearChange === 'function') {
      window.__resetMekanikalPeriodForYearChange();
    }

    rebuildActiveExcelData();
    if (Object.keys(window.EXCEL_DATA_RAW || {}).length > 0) {
      renderNow();
    }
    if (!(opts && opts.silent) && typeof showToastNotification === 'function') {
      showToastNotification(nextYear === 'ALL'
        ? 'Filter tahun direset: menampilkan semua tahun di seluruh sheet.'
        : `Filter tahun ${nextYear} diterapkan ke seluruh sheet.`);
    }
  };

  function hydrate(p) {
    const h = p.headers || [], rows = p.rows || [], out = new Array(rows.length);
    for (let i = 0; i < rows.length; i++) {
      const o = {}, r = rows[i];
      for (let c = 0; c < h.length; c++) o[h[c]] = r[c];
      out[i] = o;
    }
    return out;
  }
  function dedupeTrainingRealizationPayload(p) {
    if (!p || !Array.isArray(p.rows) || p.rows.length <= 1) return { payload: p, removed: 0 };
    const seen = new Set();
    const outRows = [];
    let removed = 0;
    for (let i = 0; i < p.rows.length; i++) {
      const r = p.rows[i];
      const sig = JSON.stringify(r);
      if (seen.has(sig)) {
        removed++;
        continue;
      }
      seen.add(sig);
      outRows.push(r);
    }
    if (!removed) return { payload: p, removed: 0 };
    return { payload: Object.assign({}, p, { rows: outRows, total: outRows.length, dedupedRows: (p.dedupedRows || 0) + removed }), removed };
  }
  function setPayload(key, p) {
    let finalPayload = p;
    if (key === 'trainingRealization') {
      const ded = dedupeTrainingRealizationPayload(p);
      finalPayload = ded.payload;
      window.trainingRealizationDedupedCount = (finalPayload && finalPayload.dedupedRows) || 0;
    }
    PAYLOADS[key] = finalPayload;
    const rows = hydrate(finalPayload);
    window.EXCEL_DATA_RAW[key] = rows;
    window.EXCEL_DATA[key] = rows;
  }

  // Ambil satu atau beberapa tab. Timeout + 1x ulang, tanpa cache browser.
  // Pisahkan tab besar & menengah (termasuk heRecord, trainingEvaluation, assessmentResults)
  // agar tidak menumpuk dalam 1 panggilan batch yang rawan timeout 90 detik saat cold-cache GAS.
  const BIG_KEYS = [
    'trainingRealization',
    'jobCompetencyStandards',
    'manpowerInternal',
    'manpowerMitra',
    'heRecord',
    'trainingEvaluation',
    'assessmentResults'
  ];
  async function fetchJson(query, force, timeoutMs, retries) {
    if (!GAS_URL || /PASTE|ISI_URL/i.test(GAS_URL)) throw new Error('GAS_URL di dashboard-core.js belum diisi.');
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
    const hadOldRows = Boolean(PAYLOADS[key] && Array.isArray(PAYLOADS[key].rows) && PAYLOADS[key].rows.length > 0);
    let first = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      first = await fetchPage(key, force, 0, lim, 150000, 1);
      const isEmptyNow = first && first.found !== false && (!first.rows || first.rows.length === 0);
      const needImportRetry = first && (first.importPending || (isEmptyNow && hadOldRows));
      if (!needImportRetry || attempt === 2) break;
      console.warn(`Tab ${key} masih memuat IMPORTRANGE/kosong (percobaan ${attempt + 1}/3), mencoba ulang...`);
      await new Promise(r => setTimeout(r, 4000));
    }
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

  // =========================================================================
  // TAB "DATA SPREADSHEET": tampilkan SEMUA tab & kolom apa adanya
  // =========================================================================
  const TAB_LABELS = {
    trainingRealization: 'Realisasi Pelatihan',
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
    trainingEvaluation: 'Evaluasi Pelatihan',
    lndTrainerList: 'Daftar Trainer L&D',
    unitList: 'Daftar Unit Armada',
    mechanicalResult: 'Hasil Asesmen Mekanikal',
    summary: 'Summary',
    schedule: 'Schedule'
  };
  const EX_PAGE = 50;
  let exKey = null, exPage = 0, exQuery = '', exFiltered = [], exTimer = null;
  const esc = typeof escHtml === 'function'
    ? escHtml
    : (s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

  function getExplorerSheetRows(key) {
    const rawRows = (window.EXCEL_DATA_RAW && window.EXCEL_DATA_RAW[key]) || window.EXCEL_DATA[key] || [];
    const yr = window.GLOBAL_YEAR_FILTER || 'ALL';
    const hireActive = isManpowerHireFilterActive();
    if (MANPOWER_HIRE_SHEETS.has(key) && hireActive) {
      return { rows: filterManpowerByHireDate(rawRows, window.GLOBAL_HIRE_YEAR, window.GLOBAL_HIRE_MONTH), rawCount: rawRows.length, hasDates: true, byHire: true };
    }
    if (yr === 'ALL') return { rows: rawRows, rawCount: rawRows.length, hasDates: sheetHasDateColumn(key, rawRows), byHire: false };
    const hasDates = sheetHasDateColumn(key, rawRows);
    if (!hasDates) return { rows: rawRows, rawCount: rawRows.length, hasDates: false, byHire: false };
    return { rows: filterRowsByYear(key, rawRows, yr), rawCount: rawRows.length, hasDates: true, byHire: false };
  }
  function exFilter() {
    const info = getExplorerSheetRows(exKey);
    const rows = info.rows;
    const q = exQuery.trim().toLowerCase();
    exFiltered = !q ? rows : rows.filter(r => { for (const k in r) { if (String(r[k]).toLowerCase().includes(q)) return true; } return false; });
    const noteEl = document.getElementById('explorer-mapping-note');
    const yr = window.GLOBAL_YEAR_FILTER || 'ALL';
    const hireLbl = formatManpowerHireFilterLabel();
    if (noteEl) {
      if (info.byHire && hireLbl) {
        noteEl.classList.remove('hidden');
        noteEl.textContent = `Date Cut-Off Manpower (${hireLbl}) aktif • Menampilkan total kapasitas ${info.rows.length.toLocaleString('id-ID')} dari ${info.rawCount.toLocaleString('id-ID')} baris pada tab ${TAB_LABELS[exKey] || exKey}.`;
      } else if (yr !== 'ALL') {
        noteEl.classList.remove('hidden');
        noteEl.textContent = info.hasDates
          ? `Filter Tahun ${yr} aktif • Menampilkan ${info.rows.length.toLocaleString('id-ID')} dari ${info.rawCount.toLocaleString('id-ID')} baris pada tab ${TAB_LABELS[exKey] || exKey}.`
          : `Filter Tahun ${yr} aktif • Tab ${TAB_LABELS[exKey] || exKey} adalah data referensi master (tanpa kolom tanggal), menampilkan seluruh ${info.rawCount.toLocaleString('id-ID')} baris.`;
      } else {
        noteEl.classList.add('hidden');
        noteEl.textContent = '';
      }
    }
  }
  function renderExplorerTable() {
    const p = PAYLOADS[exKey]; if (!p) return;
    const heads = p.labels && p.labels.length === p.headers.length ? p.labels : p.headers;
    document.getElementById('explorer-thead').innerHTML = '<tr><th class="py-2.5 px-3 text-right text-outline">#</th>' + heads.map(x => `<th class="py-2.5 px-3">${esc(x)}</th>`).join('') + '</tr>';
    const total = exFiltered.length, start = window.__csvAll ? 0 : exPage * EX_PAGE, slice = exFiltered.slice(start, window.__csvAll ? undefined : start + EX_PAGE);
    const yr = window.GLOBAL_YEAR_FILTER || 'ALL';
    document.getElementById('explorer-tbody').innerHTML = slice.length
      ? slice.map((r, i) => `<tr class="hover:bg-surface-container-low"><td class="py-2 px-3 text-right font-mono text-outline">${start + i + 1}</td>` + p.headers.map(k => `<td class="py-2 px-3">${esc(r[k])}</td>`).join('') + '</tr>').join('')
      : `<tr><td class="py-6 px-3 text-center text-on-surface-variant" colspan="${p.headers.length + 1}">${p.found === false ? 'Tab ini belum ada di spreadsheet.' : (yr !== 'ALL' ? `Tidak ada data pada tahun ${esc(yr)} yang cocok.` : 'Tidak ada data yang cocok.')}</td></tr>`;
    const suffixParts = [];
    if (yr !== 'ALL') suffixParts.push(`tahun ${yr}`);
    if (exQuery) suffixParts.push('hasil pencarian');
    const suffix = suffixParts.length ? ` (${suffixParts.join(', ')})` : '';
    document.getElementById('explorer-range').textContent = total ? `Baris ${start + 1}–${Math.min(total, start + EX_PAGE)} dari ${total.toLocaleString('id-ID')}${suffix}` : `0 baris${suffix}`;
    document.getElementById('explorer-prev').disabled = exPage === 0;
    document.getElementById('explorer-next').disabled = start + EX_PAGE >= total;
  }
  function renderExplorerChips() {
    const box = document.getElementById('explorer-chips'); if (!box) return;
    box.innerHTML = SHEET_KEYS.map(k => {
      const n = getExplorerSheetRows(k).rows.length, missing = PAYLOADS[k] && PAYLOADS[k].found === false;
      const act = k === exKey ? 'bg-primary text-on-primary' : 'bg-white border border-outline-variant text-on-surface hover:bg-surface-container-low';
      return `<button type="button" data-k="${k}" class="px-2.5 py-1 rounded font-label-sm text-label-sm font-medium transition-colors ${act}">${esc(TAB_LABELS[k] || k)} <span class="opacity-75 font-mono">${missing ? 'tidak ada' : n.toLocaleString('id-ID')}</span></button>`;
    }).join('');
    box.querySelectorAll('button').forEach(b => b.onclick = () => { exKey = b.dataset.k; exPage = 0; exQuery = ''; document.getElementById('explorer-search').value = ''; renderExplorer(); });
  }
  function renderExplorer() {
    if (!document.getElementById('explorer-chips')) return;
    if (!exKey || !SHEET_KEYS.includes(exKey)) exKey = SHEET_KEYS.find(k => ((window.EXCEL_DATA_RAW && window.EXCEL_DATA_RAW[k]) || window.EXCEL_DATA[k] || []).length) || SHEET_KEYS[0];
    exFilter(); renderExplorerChips(); renderExplorerTable();
    const found = SHEET_KEYS.filter(k => ((window.EXCEL_DATA_RAW && window.EXCEL_DATA_RAW[k]) || window.EXCEL_DATA[k] || []).length).length;
    const yr = window.GLOBAL_YEAR_FILTER || 'ALL';
    const hireLbl = formatManpowerHireFilterLabel();
    document.getElementById('explorer-subtitle').textContent = `${found} dari ${SHEET_KEYS.length} tab berisi data` + (yr !== 'ALL' ? ` • Filter Tahun ${yr}` : '') + (hireLbl ? ` • Cut-Off MP ${hireLbl}` : '') + ' • klik nama tab untuk melihat seluruh kolom dan baris';
  }
  document.getElementById('explorer-search').addEventListener('input', e => { clearTimeout(exTimer); exTimer = setTimeout(() => { exQuery = e.target.value; exPage = 0; exFilter(); renderExplorerTable(); }, 250); });
  document.getElementById('explorer-prev').onclick = () => { if (exPage > 0) { exPage--; renderExplorerTable(); } };
  document.getElementById('explorer-next').onclick = () => { exPage++; renderExplorerTable(); };


  function renderNow() {
    rebuildActiveExcelData();
    const d = window.EXCEL_DATA;
    syncDepartments(d);
    if (typeof getLndTrainerRoster === 'function') getLndTrainerRoster(d);
    renderAllDashboardFromExcel(d);
    if (!document.getElementById('panel-data').classList.contains('hidden')) renderExplorer();
    const t = new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
    const upd = document.getElementById('data-updated-label');
    if (upd) upd.textContent = 'Diperbarui ' + t;
    if (typeof syncComplianceCardTimestamps === 'function') syncComplianceCardTimestamps();
    window.dispatchEvent(new Event('dash:rendered'));
  }

  function payloadSig(o) {
    let h = 5381;
    let totalRows = 0;
    const mixInt = n => { h = ((h << 5) + h + (n | 0)) | 0; };
    const mixStr = s => {
      const len = s.length;
      mixInt(len);
      for (let i = 0; i < len; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    };
    const mixCellFast = v => {
      if (v == null || v === '') { mixInt(0); return; }
      const t = typeof v;
      if (t === 'string') {
        const len = v.length;
        mixInt(len);
        mixInt(v.charCodeAt(0));
        if (len > 1) mixInt(v.charCodeAt(len - 1));
        if (len > 3) mixInt(v.charCodeAt(len >> 1));
      } else if (t === 'number') {
        mixInt(Math.round(v * 100));
      } else if (t === 'boolean') {
        mixInt(v ? 1 : 2);
      } else {
        mixStr(String(v));
      }
    };
    const mixRowFull = row => {
      if (!Array.isArray(row)) { mixCellFast(row); return; }
      mixInt(row.length);
      for (let c = 0; c < row.length; c++) {
        const v = row[c];
        if (v == null || v === '') mixInt(0);
        else if (typeof v === 'string') mixStr(v);
        else if (typeof v === 'number') mixInt(Math.round(v * 100));
        else mixStr(String(v));
      }
    };
    for (let si = 0; si < SHEET_KEYS.length; si++) {
      const k = SHEET_KEYS[si];
      const p = o && o[k];
      if (!p) { mixInt(-1); continue; }
      const headers = Array.isArray(p.headers) ? p.headers : [];
      const rows = Array.isArray(p.rows) ? p.rows : [];
      totalRows += rows.length;
      mixStr(k);
      mixInt(headers.length);
      for (let hi = 0; hi < headers.length; hi++) mixStr(String(headers[hi] == null ? '' : headers[hi]));
      mixInt(rows.length);
      if (rows.length <= 200) {
        for (let r = 0; r < rows.length; r++) mixRowFull(rows[r]);
      } else {
        const step = Math.max(1, Math.floor((rows.length - 40) / 100));
        for (let r = 0; r < rows.length; r++) {
          const row = rows[r];
          if (r < 20 || r >= rows.length - 20 || (r - 20) % step === 0) {
            mixRowFull(row);
          } else if (Array.isArray(row)) {
            mixInt(row.length);
            for (let c = 0; c < row.length; c++) mixCellFast(row[c]);
          }
        }
      }
    }
    return totalRows + ':' + h;
  }
  async function fetchBatch(force, keys) {
    const j = await fetchJson('sheets=' + (keys || SHEET_KEYS).map(encodeURIComponent).join(','), force, 120000, 1);
    if (!j.success || !j.payloads) throw new Error(j.error || 'Respons batch tidak valid');
    return j;
  }

  const GVIZ_EVAL_FIELDS = [
    ['trainingDate', ['trainingdate', 'tanggal', 'date', 'tanggalpelatihan', 'tanggaltraining'], 'Tanggal'],
    ['company', ['company', 'perusahaan', 'pt'], 'Company'],
    ['trainingModule', ['trainingmodule', 'namamodul', 'namapelatihan', 'trainingtopic', 'modulename'], 'Nama Modul'],
    ['trainerName', ['trainername', 'namatrainer', 'trainer', 'instructor', 'namapengajar'], 'Nama Trainer'],
    ['kesesuaianPelatihan', ['kesesuaianpelatihan'], 'Kesesuaian Pelatihan'],
    ['kualitasMateri', ['kualitasmateri'], 'Kualitas Materi'],
    ['metodePembelajaran', ['metodepembelajaran'], 'Metode Pembelajaran'],
    ['fasilitasPelatihan', ['fasilitaspelatihan'], 'Fasilitas Pelatihan'],
    ['manfaatPelatihan', ['manfaatpelatihan'], 'Manfaat Pelatihan'],
    ['penguasaanMateri', ['penguasaanmateri'], 'Penguasaan Materi'],
    ['komunikasiPelatih', ['komunikasipelatih', 'kemampuankomunikasipelatih'], 'Kemampuan Komunikasi Pelatih'],
    ['kompetensiPelatih', ['kompetensipelatih', 'kompetensipemahamanpelatih'], 'Kompetensi Pemahaman Pelatih'],
    ['keterlibatanPeserta', ['keterlibatanpeserta'], 'Keterlibatan Peserta'],
    ['responsivitasPelatih', ['responsivitaspelatih'], 'Responsivitas Pelatih'],
    ['averageRating', ['averagerating', 'rataratarating', 'rating', 'skorratarata'], 'Rata-Rata Rating'],
    ['perluDitingkatkan', ['perluditingkatkan', 'saran', 'masukan'], 'Perlu Ditingkatkan'],
    ['sudahBagus', ['sudahbagus', 'halpositif', 'komentarpositif'], 'Sudah Bagus']
  ];
  function parseGvizEvalDate(cell) {
    if (!cell) return '';
    const v = cell.v != null ? String(cell.v) : '';
    const m = v.match(/^Date\((\d+),(\d+),(\d+)/);
    if (m) return `${m[1]}-${String(Number(m[2]) + 1).padStart(2, '0')}-${String(Number(m[3])).padStart(2, '0')}`;
    const txt = String(cell.f != null ? cell.f : v).trim();
    const dmy = txt.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/);
    if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    return txt;
  }
  function loadGvizEvalJsonp(sheetName) {
    return new Promise((resolve, reject) => {
      if (typeof document === 'undefined' || !document.head) return reject(new Error('DOM tidak tersedia'));
      const cb = '__paniGviz_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
      const s = document.createElement('script');
      let done = false;
      const cleanup = () => {
        try { delete window[cb]; } catch (e) { window[cb] = undefined; }
        if (s.parentNode) s.parentNode.removeChild(s);
      };
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        cleanup();
        reject(new Error('Timeout membaca gviz ' + sheetName));
      }, 25000);
      window[cb] = payload => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        cleanup();
        resolve(payload);
      };
      s.onerror = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        cleanup();
        reject(new Error('Gagal memuat gviz ' + sheetName));
      };
      s.src = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=${encodeURIComponent('out:json;responseHandler:' + cb)}&headers=1&sheet=${encodeURIComponent(sheetName)}&_=${Date.now()}`;
      document.head.appendChild(s);
    });
  }
  async function loadGvizTable(sheetName) {
    // Prioritaskan JSONP (<script>) di browser agar bebas error CORS pada file:// (origin 'null') maupun iframe Apps Script
    if (typeof document !== 'undefined' && document.head) {
      try {
        const jsonpObj = await loadGvizEvalJsonp(sheetName);
        if (jsonpObj && jsonpObj.table) return jsonpObj;
      } catch (e) {
        // Lanjut ke fallback fetch jika lingkungan mendukung CORS
      }
    }
    const isNullOrigin = typeof location !== 'undefined' && (location.protocol === 'file:' || location.origin === 'null');
    if (isNullOrigin) return null;
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 25000);
      const url = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:json&headers=1&sheet=${encodeURIComponent(sheetName)}&_=${Date.now()}`;
      const res = await fetch(url, { cache: 'no-store', signal: ctl.signal });
      clearTimeout(timer);
      if (res.ok) {
        const text = await res.text();
        const m = text.match(/setResponse\(([\s\S]*)\);?\s*$/);
        if (m) return JSON.parse(m[1]);
      }
    } catch (e) {
      return null;
    }
    return null;
  }
  async function fetchTrainingEvaluationGviz() {
    if (typeof SPREADSHEET_ID === 'undefined' || !SPREADSHEET_ID) return null;
    const sheetName = 'trainingEvaluation';
    const obj = await loadGvizTable(sheetName);
    if (!obj || obj.status === 'error' || !obj.table || !Array.isArray(obj.table.cols)) {
      throw new Error('Respons gviz trainingEvaluation tidak valid');
    }
    const normCol = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
    const aliasToField = new Map();
    GVIZ_EVAL_FIELDS.forEach(([field, aliases, defaultLabel]) => {
      aliases.forEach(a => aliasToField.set(a, { field, defaultLabel }));
    });
    const colMap = [];
    const used = new Set();
    obj.table.cols.forEach((col, idx) => {
      const hit = aliasToField.get(normCol(col && col.label));
      if (hit && !used.has(hit.field)) {
        used.add(hit.field);
        colMap.push({ idx, field: hit.field, label: String((col && col.label) || hit.defaultLabel).replace(/_/g, ' ').trim() });
      }
    });
    if (!colMap.length) return { success: true, key: 'trainingEvaluation', found: false, headers: [], labels: [], rows: [] };
    const rows = [];
    (obj.table.rows || []).forEach(r => {
      const cells = (r && r.c) || [];
      const rec = new Array(colMap.length);
      let hasAny = false;
      for (let i = 0; i < colMap.length; i++) {
        const { idx, field } = colMap[i];
        const cell = cells[idx];
        let val = '';
        if (cell) {
          if (field === 'trainingDate') {
            val = parseGvizEvalDate(cell);
          } else if (typeof cell.v === 'number' && Number.isFinite(cell.v)) {
            val = cell.v;
          } else {
            const raw = cell.v != null ? cell.v : (cell.f != null ? cell.f : '');
            val = String(raw).replace(/[\u00A0\u200B\uFEFF]/g, ' ').replace(/\s+/g, ' ').trim();
            if (/^#(N\/A|REF!|VALUE!|DIV\/0!|NAME\?|NUM!|NULL!|ERROR!)/i.test(val)) val = '';
          }
        }
        rec[i] = val;
        if (val !== '' && val != null) hasAny = true;
      }
      if (hasAny) rows.push(rec);
    });
    return {
      success: true,
      key: 'trainingEvaluation',
      found: true,
      tab: sheetName,
      timestamp: new Date().toISOString(),
      headers: colMap.map(c => c.field),
      labels: colMap.map(c => c.label),
      rows
    };
  }

  async function fetchUnitListGviz() {
    if (typeof SPREADSHEET_ID === 'undefined' || !SPREADSHEET_ID) return null;
    const sheetName = 'unit_List';
    const obj = await loadGvizTable(sheetName);
    if (!obj || obj.status === 'error' || !obj.table || !Array.isArray(obj.table.cols)) {
      return null;
    }
    const normCol = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
    const fieldSpecs = [
      ['no', ['no'], 'NO'],
      ['unitCategory', ['kategoriunit', 'unitcategory', 'kategori'], 'KATEGORI UNIT'],
      ['hullNo', ['nolambung', 'hullno', 'nomorlambung', 'kodeunit'], 'NO. LAMBUNG'],
      ['unitDescription', ['deskripsiunit', 'unitdescription', 'deskripsi', 'modelunit'], 'DESKRIPSI UNIT'],
      ['manufacturer', ['manufaktur', 'manufacturer', 'merk', 'merek', 'brand'], 'MANUFAKTUR']
    ];
    const aliasToField = new Map();
    fieldSpecs.forEach(([field, aliases, defLbl]) => aliases.forEach(a => aliasToField.set(a, { field, defLbl })));
    const colMap = [];
    const used = new Set();
    // Ambil hanya kecocokan pertama dari kiri (kolom A-E) agar tabel rekap di sisi kanan (kolom G-K) tidak menimpa data utama
    obj.table.cols.forEach((col, idx) => {
      const hit = aliasToField.get(normCol(col && col.label));
      if (hit && !used.has(hit.field)) {
        used.add(hit.field);
        colMap.push({ idx, field: hit.field, label: String((col && col.label) || hit.defLbl).trim() });
      }
    });
    if (!colMap.length) return { success: true, key: 'unitList', found: false, headers: [], labels: [], rows: [] };
    const rows = [];
    (obj.table.rows || []).forEach(r => {
      const cells = (r && r.c) || [];
      const rec = colMap.map(c => {
        const cell = cells[c.idx];
        if (!cell || (cell.v == null && cell.f == null)) return '';
        const raw = cell.v != null ? cell.v : cell.f;
        const val = String(raw).replace(/[\u00A0\u200B\uFEFF]/g, ' ').replace(/\s+/g, ' ').trim();
        return /^#(N\/A|REF!|VALUE!|DIV\/0!|NAME\?|NUM!|NULL!|ERROR!)/i.test(val) ? '' : val;
      });
      const catIdx = colMap.findIndex(c => c.field === 'unitCategory');
      const hullIdx = colMap.findIndex(c => c.field === 'hullNo');
      const descIdx = colMap.findIndex(c => c.field === 'unitDescription');
      if ((catIdx !== -1 && rec[catIdx]) || (hullIdx !== -1 && rec[hullIdx]) || (descIdx !== -1 && rec[descIdx])) {
        rows.push(rec);
      }
    });
    return {
      success: true,
      key: 'unitList',
      found: true,
      tab: sheetName,
      timestamp: new Date().toISOString(),
      headers: colMap.map(c => c.field),
      labels: colMap.map(c => c.label),
      rows
    };
  }

  async function enrichHeRecordScoresGviz(hePayload) {
    if (typeof SPREADSHEET_ID === 'undefined' || !SPREADSHEET_ID) return;
    if (!hePayload || hePayload.found === false || !Array.isArray(hePayload.headers) || !Array.isArray(hePayload.rows) || !hePayload.rows.length) return;
    const hasPre = hePayload.headers.includes('preTestScore');
    const hasPost = hePayload.headers.includes('postTestScore');
    if (hasPre && hasPost) return;

    const sheetName = hePayload.tab || 'heRecord';
    const obj = await loadGvizTable(sheetName);
    if (!obj || obj.status === 'error' || !obj.table || !Array.isArray(obj.table.cols) || !Array.isArray(obj.table.rows)) return;

    const normCol = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
    let gPreIdx = -1, gPostIdx = -1, gIdIdx = -1, gNmIdx = -1, gUnitIdx = -1, gSheetIdx = -1, gDateIdx = -1;
    let gPreLbl = 'Nilai Pre-Test', gPostLbl = 'Nilai Post-Test';
    obj.table.cols.forEach((col, idx) => {
      const lbl = String((col && col.label) || '').trim();
      const n = normCol(lbl);
      if (gPreIdx === -1 && /nilaipretest|pretest|pretestscore|skorpretest/.test(n)) { gPreIdx = idx; gPreLbl = lbl || gPreLbl; }
      else if (gPostIdx === -1 && /nilaiposttest|posttest|posttestscore|skorposttest/.test(n)) { gPostIdx = idx; gPostLbl = lbl || gPostLbl; }
      else if (gIdIdx === -1 && /^(id|idkaryawan|idemployee|employeeid|nrp|nik)$/.test(n)) gIdIdx = idx;
      else if (gNmIdx === -1 && /^(name|nama|namakaryawan|namaoperator|employeename)$/.test(n)) gNmIdx = idx;
      else if (gUnitIdx === -1 && /^(unit|unitname|modelunit)$/.test(n)) gUnitIdx = idx;
      else if (gSheetIdx === -1 && /^(sheetasal|sourcesheet|sumbersheet)$/.test(n)) gSheetIdx = idx;
      else if (gDateIdx === -1 && /^(tglmulai|tanggalmulai|startdate)$/.test(n)) gDateIdx = idx;
    });
    if (gPreIdx === -1 && gPostIdx === -1) return;

    const cellText = cell => {
      if (!cell || (cell.v == null && cell.f == null)) return '';
      if (typeof cell.v === 'number' && Number.isFinite(cell.v)) return cell.v;
      const raw = cell.v != null ? cell.v : cell.f;
      const val = String(raw).replace(/[\u00A0\u200B\uFEFF]/g, ' ').replace(/\s+/g, ' ').trim();
      return /^#(N\/A|REF!|VALUE!|DIV\/0!|NAME\?|NUM!|NULL!|ERROR!)/i.test(val) ? '' : val;
    };
    const keyPart = v => String(v == null ? '' : v).trim().toLowerCase().replace(/\s+/g, ' ');
    const gRows = obj.table.rows || [];

    const pIdIdx = hePayload.headers.indexOf('employeeId');
    const pNmIdx = hePayload.headers.indexOf('employeeName');
    const pUnitIdx = hePayload.headers.indexOf('unitName');
    const pSheetIdx = hePayload.headers.indexOf('sourceSheet');
    const pDateIdx = hePayload.headers.indexOf('startDate');

    // Bangun peta cadangan berbasis kunci komposit jika jumlah/urutan baris berbeda
    const gScoreByKey = new Map();
    gRows.forEach(gr => {
      const cells = (gr && gr.c) || [];
      const preVal = gPreIdx >= 0 ? cellText(cells[gPreIdx]) : '';
      const postVal = gPostIdx >= 0 ? cellText(cells[gPostIdx]) : '';
      if (preVal === '' && postVal === '') return;
      const kFull = [
        gIdIdx >= 0 ? keyPart(cellText(cells[gIdIdx])) : '',
        gNmIdx >= 0 ? keyPart(cellText(cells[gNmIdx])) : '',
        gDateIdx >= 0 ? keyPart(cellText(cells[gDateIdx])) : '',
        gUnitIdx >= 0 ? keyPart(cellText(cells[gUnitIdx])) : '',
        gSheetIdx >= 0 ? keyPart(cellText(cells[gSheetIdx])) : ''
      ].join('|');
      if (!gScoreByKey.has(kFull)) gScoreByKey.set(kFull, []);
      gScoreByKey.get(kFull).push({ preVal, postVal });
    });

    const addPre = !hasPre && gPreIdx >= 0;
    const addPost = !hasPost && gPostIdx >= 0;
    if (!addPre && !addPost) return;

    const newHeaders = hePayload.headers.slice();
    const newLabels = Array.isArray(hePayload.labels) ? hePayload.labels.slice() : hePayload.headers.slice();
    if (addPre) { newHeaders.push('preTestScore'); newLabels.push(gPreLbl); }
    if (addPost) { newHeaders.push('postTestScore'); newLabels.push(gPostLbl); }

    const alignedByIdx = gRows.length === hePayload.rows.length;
    const consumedKeyCounts = new Map();
    const newRows = hePayload.rows.map((row, idx) => {
      const next = Array.isArray(row) ? row.slice() : [];
      let preVal = '', postVal = '';
      let matched = false;
      if (alignedByIdx && gRows[idx] && gRows[idx].c) {
        const gc = gRows[idx].c;
        const sameId = pIdIdx < 0 || gIdIdx < 0 || keyPart(row[pIdIdx]) === keyPart(cellText(gc[gIdIdx]));
        const sameNm = pNmIdx < 0 || gNmIdx < 0 || keyPart(row[pNmIdx]) === keyPart(cellText(gc[gNmIdx]));
        if (sameId && sameNm) {
          preVal = gPreIdx >= 0 ? cellText(gc[gPreIdx]) : '';
          postVal = gPostIdx >= 0 ? cellText(gc[gPostIdx]) : '';
          matched = true;
        }
      }
      if (!matched) {
        const kFull = [
          pIdIdx >= 0 ? keyPart(row[pIdIdx]) : '',
          pNmIdx >= 0 ? keyPart(row[pNmIdx]) : '',
          pDateIdx >= 0 ? keyPart(row[pDateIdx]) : '',
          pUnitIdx >= 0 ? keyPart(row[pUnitIdx]) : '',
          pSheetIdx >= 0 ? keyPart(row[pSheetIdx]) : ''
        ].join('|');
        const arr = gScoreByKey.get(kFull);
        if (arr && arr.length) {
          const usedIdx = consumedKeyCounts.get(kFull) || 0;
          const pick = arr[Math.min(usedIdx, arr.length - 1)];
          consumedKeyCounts.set(kFull, usedIdx + 1);
          preVal = pick.preVal;
          postVal = pick.postVal;
        }
      }
      if (addPre) next.push(preVal);
      if (addPost) next.push(postVal);
      return next;
    });

    hePayload.headers = newHeaders;
    hePayload.labels = newLabels;
    hePayload.rows = newRows;
  }

  function setRefreshSpin(spinning) {
    const btn = document.getElementById('btn-refresh-icon');
    if (btn) btn.classList.toggle('animate-spin', Boolean(spinning));
    document.querySelectorAll('[data-refresh-spin]').forEach(el => {
      el.classList.toggle('animate-spin', Boolean(spinning));
    });
  }

  async function loadAll(hasCache, force, silent) {
    if (isLoading) return;
    isLoading = true;
    if (!silent) setRefreshSpin(true);
    const errors = [];
    const fresh = {};
    try {
      if (!hasCache) setLoadingUi(25, 'Membaca Google Sheets...', 'Memuat tab ringan dan tab besar secara paralel terkendali');
      // Tab ringan dipecah per kelompok kecil (maks 5 tab/batch) & tab besar/menengah dipisah sendiri,
      // lalu dijalankan dengan batas konkurensi (maks 4 request bersamaan) agar Apps Script tidak throttle/timeout.
      const smallKeys = SHEET_KEYS.filter(k => !BIG_KEYS.includes(k));
      const SMALL_BATCH_SIZE = 5;
      const smallBatches = [];
      for (let i = 0; i < smallKeys.length; i += SMALL_BATCH_SIZE) {
        smallBatches.push(smallKeys.slice(i, i + SMALL_BATCH_SIZE));
      }
      const jobs = [];
      smallBatches.forEach(batchKeys => {
        jobs.push(async () => {
          try {
            const j = await fetchBatch(force, batchKeys);
            Object.keys(j.payloads).forEach(k => { if (SHEET_KEYS.includes(k) && j.payloads[k] && j.payloads[k].success !== false) fresh[k] = j.payloads[k]; });
            Object.keys(j.errors || {}).forEach(k => errors.push(k + ': ' + j.errors[k]));
          } catch (e) {
            console.warn('Batch tab ringan gagal (' + batchKeys.join(',') + '), ambil satu per satu:', e);
            for (const key of batchKeys) {
              try { fresh[key] = await fetchSheet(key, force); }
              catch (e2) { errors.push(key + ': ' + e2.message); }
            }
          }
        });
      });
      BIG_KEYS.forEach(key => {
        if (!SHEET_KEYS.includes(key)) return;
        jobs.push(async () => {
          try { fresh[key] = await fetchSheet(key, force); }
          catch (e) { errors.push(key + ': ' + e.message); console.warn(e); }
        });
      });

      const MAX_CONCURRENT = 4;
      let jobCursor = 0;
      let jobDone = 0;
      const runWorker = async () => {
        while (jobCursor < jobs.length) {
          const myJob = jobs[jobCursor++];
          await myJob();
          jobDone++;
          if (!hasCache) {
            const pct = Math.min(88, 25 + Math.round((jobDone / jobs.length) * 60));
            setLoadingUi(pct, 'Membaca Google Sheets...', `Selesai ${jobDone} dari ${jobs.length} kelompok data`);
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(MAX_CONCURRENT, jobs.length) }, runWorker));
      if (!fresh.trainingEvaluation || fresh.trainingEvaluation.found === false) {
        try {
          const gvizEval = await fetchTrainingEvaluationGviz();
          if (gvizEval && gvizEval.found) fresh.trainingEvaluation = gvizEval;
        } catch (evalErr) {
          console.warn('Fallback gviz trainingEvaluation gagal:', evalErr);
        }
      }
      if (!fresh.unitList || fresh.unitList.found === false) {
        try {
          const gvizUnits = await fetchUnitListGviz();
          if (gvizUnits && gvizUnits.found) fresh.unitList = gvizUnits;
        } catch (unitErr) {
          console.warn('Fallback gviz unit_List gagal:', unitErr);
        }
      }
      if (fresh.heRecord && fresh.heRecord.found !== false) {
        try {
          await enrichHeRecordScoresGviz(fresh.heRecord);
        } catch (heScoreErr) {
          console.warn('Fallback gviz skor Pre/Post heRecord gagal:', heScoreErr);
        }
      }
      if (Object.keys(fresh).length === 0 && Object.keys(window.EXCEL_DATA_RAW).length === 0) {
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
      setRefreshSpin(false);
    }
  }

  async function refreshSheetGroup(keys, label) {
    closeRefreshMenu();
    if (isLoading) {
      showToastNotification('Sinkronisasi sedang berjalan, mohon tunggu sebentar...');
      return;
    }
    const targetKeys = (Array.isArray(keys) ? keys : [keys]).filter(k => SHEET_KEYS.includes(k));
    if (!targetKeys.length) return loadAll(true, true);
    isLoading = true;
    setRefreshSpin(true);
    const title = label || targetKeys.join(', ');
    showToastNotification(`Menyegarkan ${title}...`);
    const errors = [];
    const fresh = {};
    try {
      await Promise.all(targetKeys.map(async key => {
        try { fresh[key] = await fetchSheet(key, true); }
        catch (e) { errors.push(key + ': ' + e.message); console.warn(e); }
      }));
      if (targetKeys.includes('trainingEvaluation') && (!fresh.trainingEvaluation || fresh.trainingEvaluation.found === false)) {
        try {
          const gvizEval = await fetchTrainingEvaluationGviz();
          if (gvizEval && gvizEval.found) fresh.trainingEvaluation = gvizEval;
        } catch (e) { console.warn('Fallback gviz trainingEvaluation gagal:', e); }
      }
      if (targetKeys.includes('unitList') && (!fresh.unitList || fresh.unitList.found === false)) {
        try {
          const gvizUnits = await fetchUnitListGviz();
          if (gvizUnits && gvizUnits.found) fresh.unitList = gvizUnits;
        } catch (e) { console.warn('Fallback gviz unit_List gagal:', e); }
      }
      if (targetKeys.includes('heRecord') && fresh.heRecord && fresh.heRecord.found !== false) {
        try { await enrichHeRecordScoresGviz(fresh.heRecord); }
        catch (e) { console.warn('Fallback gviz skor Pre/Post heRecord gagal:', e); }
      }
      const keptStale = [];
      Object.keys(fresh).forEach(k => {
        const old = PAYLOADS[k], nw = fresh[k];
        const oldRows = old && Array.isArray(old.rows) ? old.rows.length : 0;
        const newRows = nw && Array.isArray(nw.rows) ? nw.rows.length : 0;
        if (oldRows > 0 && newRows === 0) { fresh[k] = old; keptStale.push(k); }
      });
      if (keptStale.length) {
        console.warn('Tab kosong dari server, data lama dipertahankan:', keptStale.join(', '));
        errors.push('Tab masih kosong / IMPORTRANGE sedang memuat: ' + keptStale.join(', '));
      }
      Object.keys(fresh).forEach(k => setPayload(k, fresh[k]));
      window.__lastDataSyncDate = new Date();
      window.__cachedSig = payloadSig(PAYLOADS);
      renderNow();
      cacheSet(CACHE_KEY, PAYLOADS);
      markFreshness(errors);
      if (errors.length) showToastNotification(`${title} belum lengkap (${errors.length} peringatan — data lama dipertahankan)`);
      else showToastNotification(`${title} berhasil diperbarui dari Google Sheets`);
    } finally {
      isLoading = false;
      setRefreshSpin(false);
    }
  }

  async function hardResetCacheAndReload() {
    closeRefreshMenu();
    if (isLoading) {
      showToastNotification('Sinkronisasi sedang berjalan, mohon tunggu...');
      return;
    }
    showToastNotification('Menghapus cache lokal & memuat ulang seluruh data...');
    await cacheDelete(CACHE_KEY);
    Object.keys(PAYLOADS).forEach(k => delete PAYLOADS[k]);
    window.__cachedSig = '';
    await loadAll(false, true, false);
  }

  function closeRefreshMenu() {
    const menu = document.getElementById('refresh-data-menu');
    const trigger = document.getElementById('btn-refresh-menu-toggle');
    if (menu) menu.classList.add('hidden');
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
  }
  function toggleRefreshMenu(ev) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    const menu = document.getElementById('refresh-data-menu');
    const trigger = document.getElementById('btn-refresh-menu-toggle');
    if (!menu) return;
    const willOpen = menu.classList.contains('hidden');
    menu.classList.toggle('hidden', !willOpen);
    if (trigger) trigger.setAttribute('aria-expanded', String(willOpen));
  }
  document.addEventListener('click', ev => {
    const wrap = document.getElementById('refresh-menu-wrap');
    if (wrap && !wrap.contains(ev.target)) closeRefreshMenu();
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') closeRefreshMenu();
  });

  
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
  window.refreshData = () => { closeRefreshMenu(); return loadAll(true, true); };
  window.refreshSheetGroup = refreshSheetGroup;
  window.hardResetCacheAndReload = hardResetCacheAndReload;
  window.toggleRefreshMenu = toggleRefreshMenu;
  window.closeRefreshMenu = closeRefreshMenu;

  // Auto-refresh: tiap 15 menit (saat tab terlihat) dan saat tab dibuka kembali setelah jeda >= 5 menit
  const AUTO_REFRESH_MS = 15 * 60 * 1000;
  const VISIBILITY_REFRESH_MIN_MS = 5 * 60 * 1000;
  let lastAutoLoad = Date.now();
  function autoRefresh() {
    if (document.hidden || isLoading) return;
    lastAutoLoad = Date.now();
    loadAll(true, false, true);
  }
  setInterval(autoRefresh, AUTO_REFRESH_MS);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - lastAutoLoad > VISIBILITY_REFRESH_MIN_MS) autoRefresh();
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
    if (typeof debounceUi === 'function') debounceUi('empMatrixSearch', applyAndRenderEmpMatrix, 140);
    else applyAndRenderEmpMatrix();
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

    // Prakomputasi metadata modul sekali saja (hindari jutaan regex di dalam loop karyawan x modul)
    const precomputedModules = empMatrixActiveModules.map(mod => {
      const modKey = cleanTopic(mod.name);
      const modCode = mod.code && mod.code !== '-' ? String(mod.code).trim().toUpperCase() : '';
      const knownCodesSet = competencyCodesByName.get(modKey);
      const knownNamesSet = modCode ? competencyNamesByCode.get(modCode) : null;
      const canonMod = canonicalTrainingTopic(mod.name);
      return {
        mod,
        modKey,
        modCode,
        knownCodes: knownCodesSet ? Array.from(knownCodesSet) : null,
        knownNamesByCode: knownNamesSet ? Array.from(knownNamesSet) : null,
        canonMod: canonMod && canonMod.length >= 6 ? canonMod : ''
      };
    });

    function checkTrainingDoneFast(empId, meta) {
      if (!empId) return false;
      const doneSet = trDoneMap.get(empId);
      if (doneSet && doneSet.has(meta.modKey)) return true;
      const codeSet = trDoneCodesMap.get(empId);
      if (codeSet) {
        if (meta.modCode && codeSet.has(meta.modCode)) return true;
        if (meta.knownCodes) {
          for (let i = 0; i < meta.knownCodes.length; i++) {
            if (codeSet.has(meta.knownCodes[i])) return true;
          }
        }
      }
      if (meta.canonMod) {
        const canonSet = trDoneCanonMap.get(empId);
        if (canonSet && canonSet.has(meta.canonMod)) return true;
      }
      return false;
    }

    // Memoisasi profil aturan JCS per kombinasi (departemen + jabatan + level)
    const jcsProfileCache = new Map();
    function getEmployeeJcsProfile(employee) {
      const deptKey = canonicalJcsDeptKey(employee.department);
      const posKey = cleanJcsText(employee.position);
      const lvlKey = resolveEmployeeJcsLevel(employee);
      const cacheKey = `${deptKey}|${posKey}|${lvlKey}`;
      let profile = jcsProfileCache.get(cacheKey);
      if (profile) return profile;

      const resolved = resolveEmployeeJcsRuleMap(jcsIndex, employee);
      const rules = resolved.rules;
      const canonMandatoryMap = new Map();
      const ruleChecks = [];
      rules.forEach((info, trnKey) => {
        const c = canonicalTrainingTopic(trnKey);
        if (c && c.length >= 6) {
          const prev = canonMandatoryMap.get(c);
          canonMandatoryMap.set(c, Boolean(prev || info.mandatory));
        }
        const rawCode = ruleCodeMap.get(trnKey) || '-';
        const modCode = rawCode !== '-' ? rawCode.toUpperCase() : '';
        const knownCodesSet = competencyCodesByName.get(trnKey);
        ruleChecks.push({
          mandatory: Boolean(info.mandatory),
          modKey: trnKey,
          modCode,
          knownCodes: knownCodesSet ? Array.from(knownCodesSet) : null,
          canonMod: c && c.length >= 6 ? c : ''
        });
      });

      const moduleRuleVals = precomputedModules.map(pm => {
        if (!rules.size) return undefined;
        if (rules.has(pm.modKey)) return rules.get(pm.modKey).mandatory;
        if (pm.knownNamesByCode) {
          let foundNonMand = false;
          for (let i = 0; i < pm.knownNamesByCode.length; i++) {
            const n = pm.knownNamesByCode[i];
            if (rules.has(n)) {
              if (rules.get(n).mandatory) return true;
              foundNonMand = true;
            }
          }
          if (foundNonMand) return false;
        }
        if (pm.canonMod && canonMandatoryMap.has(pm.canonMod)) {
          return canonMandatoryMap.get(pm.canonMod);
        }
        return undefined;
      });

      profile = { mapped: rules.size > 0, ruleChecks, moduleRuleVals };
      jcsProfileCache.set(cacheKey, profile);
      return profile;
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

    // 6. Evaluasi setiap karyawan (O(N * M) tanpa regex berulang)
    empMatrixCachedRows = activeManpower.map(m => {
      const rawEmpId = String(m.employeeId || m.idEmployee || m.id || '').trim().toUpperCase();
      const identity = typeof getManpowerSourceIdentity === 'function' ? getManpowerSourceIdentity(m) : null;
      const idVerified = identity
        ? identity.type === 'id'
        : !(typeof isGenericManpowerId === 'function'
          ? isGenericManpowerId(rawEmpId)
          : (!rawEmpId || ['-', '0', 'N/A', 'NA', 'N/P', 'NP', 'NONE', 'NULL', 'TBA', 'TBD'].includes(rawEmpId)));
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
      const profile = getEmployeeJcsProfile(m);
      const mapped = profile.mapped;

      let totalMandatory = 0;
      let totalNonMandatory = 0;
      let doneMandatory = 0;
      let doneNonMandatory = 0;

      if (idVerified && mapped) {
        const checks = profile.ruleChecks;
        for (let i = 0; i < checks.length; i++) {
          const rc = checks[i];
          const done = checkTrainingDoneFast(empId, rc);
          if (rc.mandatory) { totalMandatory++; if (done) doneMandatory++; }
          else { totalNonMandatory++; if (done) doneNonMandatory++; }
        }
      }

      const moduleStatuses = precomputedModules.map((pm, idx) => {
        if (!idVerified) return { mod: pm.mod, status: '-', isDone: false };
        const isDone = checkTrainingDoneFast(empId, pm);
        const ruleVal = profile.moduleRuleVals[idx];
        let status = '-';
        if (ruleVal !== undefined) {
          status = ruleVal ? (isDone ? 'D-M' : 'M') : (isDone ? 'D-NM' : 'NM');
        } else {
          status = isDone ? 'D-NM' : '-';
        }
        return { mod: pm.mod, status, isDone };
      });

      const totalTraining = totalMandatory + totalNonMandatory;
      const pct = idVerified && totalMandatory > 0 ? Math.round(doneMandatory / totalMandatory * 100) : null;
      const hasPendingMandatory = idVerified && totalMandatory > doneMandatory;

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
      const yrTag = window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL' ? ` · Tahun ${window.GLOBAL_YEAR_FILTER}` : '';
      const hireLbl = typeof window.formatManpowerHireFilterLabel === 'function' ? window.formatManpowerHireFilterLabel() : '';
      const hireTag = hireLbl ? ` · Cut-Off MP ${hireLbl}` : '';
      countLabel.textContent = `${filtered.length.toLocaleString('id-ID')} dari ${empMatrixCachedRows.length.toLocaleString('id-ID')} karyawan · ${mods.length} modul di tabel · ${sourceName}${yrTag}${hireTag}`;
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
      const bBtn = (k, label) => `<button type="button" onclick="setEmpKpiBasis('${k}')" aria-pressed="${basis === k}" style="padding:4px 10px;border-radius:4px;font-size:12px;font-weight:500;cursor:pointer;border:1px solid ${basis === k ? '#243B53' : '#D5DCE6'};${basis === k ? 'background:#243B53;color:#FFFFFF' : 'background:#FFFFFF;color:#526071'}">${label}</button>`;
      bx.innerHTML = `<span style="font-size:12px;color:#526071">Hitung ringkasan dari:</span>${bBtn('cols', 'Modul di tabel (' + mods.length + ')')}${bBtn('all', 'Semua kewajiban jabatan')}`;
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
    const yrSuffix = window.GLOBAL_YEAR_FILTER && window.GLOBAL_YEAR_FILTER !== 'ALL' ? `_Tahun_${window.GLOBAL_YEAR_FILTER}` : '';
    link.href = url;
    link.download = `Matriks_Kompetensi_Karyawan_${empMatrixScope}_${empMatrixSource}${yrSuffix}_${dateStr}.csv`;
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
    ['#training-evaluation-tbody', 'Evaluasi_Pelatihan'],
    ['#training-matrix-tbody', 'Training_Matrix'],
    ['#compliance-table-body', 'Audit_Kepatuhan'],
    ['#operator-table-tbody', 'Daftar_Refresh_Operator'],
    ['#he-training-tbody', 'Daftar_Training_HE'],
    ['#he-assessment-tbody', 'Daftar_Assessment_HE'],
    ['#manpower-summary-tbody', 'Komposisi_Departemen'],
    ['#manpower-roster-tbody', 'Roster_Manpower'],
    ['#explorer-tbody', 'Data_Spreadsheet'],
    ['#mitra-company-tbody', 'Rekap_Perusahaan_Mitra'],
    ['#mitra-he-tbody', 'Rekap_Operator_HE_KIMPER_Mitra'],
    ['#mitra-real-tbody', 'Rekap_Realisasi_Pelatihan_Mitra']
  ];
  const PAGED_CSV = { 'operator-table-tbody': () => renderOperatorTablePage(), 'he-training-tbody': () => renderHeTrainingTablePage(), 'he-assessment-tbody': () => renderHeAssessmentTablePage(), 'manpower-roster-tbody': () => renderManpowerRosterTable(), 'explorer-tbody': () => renderExplorerTable(), 'training-evaluation-tbody': () => renderTrainingEvaluationRowsTable(), 'mitra-he-tbody': () => window.__renderMitraTablesForCsv && window.__renderMitraTablesForCsv(), 'mitra-real-tbody': () => window.__renderMitraTablesForCsv && window.__renderMitraTablesForCsv() };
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
        if (title) { g.fillStyle = '#1D2939'; g.font = '600 14px IBM Plex Sans, system-ui, sans-serif'; g.fillText(title, pad, pad + 18); }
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
  function caScan(scopeRoot) {
    const root = scopeRoot || document.querySelector('main section[role="tabpanel"]:not(.hidden)');
    if (!root) return;
    const Q = [...root.querySelectorAll(':scope > div.bg-surface-container-lowest, :scope > div.grid > div.bg-surface-container-lowest, :scope > div[role="tabpanel"]:not(.hidden) > div.bg-surface-container-lowest, :scope > div[role="tabpanel"]:not(.hidden) > div.grid > div.bg-surface-container-lowest, section > div.bg-surface-container-lowest, section > div.grid > div.bg-surface-container-lowest')];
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
    let scanRaf = 0;
    const scheduleScan = () => {
      if (scanRaf) cancelAnimationFrame(scanRaf);
      scanRaf = requestAnimationFrame(() => { scanRaf = 0; injectCsvButtons(); caScan(); });
    };
    document.addEventListener('click', caCloseMenu);
    window.addEventListener('dash:rendered', scheduleScan);
    window.addEventListener('dash:tabchange', scheduleScan);
    scheduleScan();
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
    syncGlobalYearFilterUI();
    let hasCache = false;
    const cached = await cacheGet(CACHE_KEY);
    if (cached && typeof cached === 'object' && Object.keys(cached).length) {
      Object.keys(cached).forEach(k => { if (SHEET_KEYS.includes(k) && cached[k]) setPayload(k, cached[k]); });
      if (Object.keys(window.EXCEL_DATA_RAW).length) {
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

/* ===== Modul tambahan: refresher, karyawan baru, asesmen/simulator ===== */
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
  const esc = typeof escHtml === 'function'
    ? escHtml
    : (s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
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
    if (!el) { el = document.createElement('div'); el.id = id; el.className = 'rounded-lg border border-outline-variant bg-surface-container-lowest p-4 flex flex-col gap-3'; p.appendChild(el); }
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

  /* 1. Refresher operator (kriteria selaras dengan isRefresherDone, sumber heRecord subset Refresh) */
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

  /* 4. Karyawan baru & masa kerja (hanya karyawan aktif terdeduplikasi; Induksi & Safety Mandatory DIPISAH) */
  function newHireSection(D) {
    const el = shell('panel-manpower', 'ext-newhire', 'Karyawan Baru & Masa Kerja', 'Karyawan aktif masuk ≤180 hari terakhir (hireDate, cadangan additionDate). Status Induksi dan Safety Mandatory (18 modul) dipantau terpisah.');
    if (!el) return;
    const rawMp = getActiveManpower(D);
    const activeYr = window.GLOBAL_YEAR_FILTER || 'ALL';
    const hireActive = typeof window.isManpowerHireFilterActive === 'function' && window.isManpowerHireFilterActive();
    const mp = (!hireActive && activeYr !== 'ALL' && typeof window.filterRowsByYear === 'function')
      ? window.filterRowsByYear('manpower', rawMp, activeYr)
      : rawMp;
    const INDUCTION_ONLY_RE = /induction|induksi|orientasi|orientation|site\s*induction|general\s*ohs(?:e)?|ohs(?:e)?\s*induction|specific\s*area/i;
    const safetyMatrix = (typeof TRAINING_MATRIX_INTERNAL !== 'undefined' && Array.isArray(TRAINING_MATRIX_INTERNAL))
      ? TRAINING_MATRIX_INTERNAL.filter(m => m && m.safety)
      : [];
    const safetyCodes = new Set(safetyMatrix.map(m => String(m.code || '').trim().toUpperCase()).filter(c => c && c !== '-'));
    const safetyNames = new Set(safetyMatrix.map(m => String(m.title || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()).filter(Boolean));
    const isIndRec = r => {
      const cd = String(r.trainingCode || '').trim().toUpperCase();
      if (/^(MCG|PGP)-IND-/i.test(cd)) return true;
      return INDUCTION_ONLY_RE.test([r.competencyTrainingTopic, r.trainingTopic, r.trainingName, r.trainingCategory].join(' '));
    };
    const isSafetyMandRec = r => {
      if (isIndRec(r)) return false; // Induksi BUKAN Safety Mandatory
      const cd = String(r.trainingCode || '').trim().toUpperCase();
      if (cd && safetyCodes.has(cd)) return true;
      const nm = String(r.competencyTrainingTopic || r.trainingTopic || r.trainingName || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (nm && safetyNames.has(nm)) return true;
      if (typeof canonicalTrainingTopic === 'function') {
        const cn = canonicalTrainingTopic(nm);
        for (const sn of safetyNames) { if (cn && canonicalTrainingTopic(sn) === cn) return true; }
      }
      return /safety\s*mandatory|mandatory\s*safety/i.test(String(r.trainingCategory || '') + ' ' + String(r.competencyType || ''));
    };

    const t0 = today(), doneInd = new Set(), doneSafety = new Set();
    (D.trainingRealization || []).forEach(r => {
      const k = String(r.employeeId || '').trim().toUpperCase();
      if (!k || !isDone(r)) return;
      if (isIndRec(r)) doneInd.add(k);
      else if (isSafetyMandRec(r)) doneSafety.add(k);
    });
    const seen = new Set(), all = [];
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
    const newHires = all.filter(x => x.days <= 180).map(x => ({
      ...x,
      hasInd: doneInd.has(x.id),
      hasSafety: doneSafety.has(x.id)
    }));
    const pend = newHires.filter(x => !x.hasInd || !x.hasSafety).sort((a, b) => a.days - b.days);
    const missInd = newHires.filter(x => !x.hasInd).length;
    const missSaf = newHires.filter(x => !x.hasSafety).length;
    const H = ['Nama', 'NRP', 'Departemen', 'Jabatan', 'Tgl Masuk', 'Hari Kerja', 'Induksi', 'Safety Mandatory'];
    const line = x => [x.m.employeeName, x.id, x.m.department, x.m.position, fd(x.d), x.days, x.hasInd ? 'Selesai' : 'Belum', x.hasSafety ? 'Selesai' : 'Belum'];
    el.querySelector('[data-body]').innerHTML = `<p class="font-label-md mb-1"><b>${pend.length.toLocaleString('id-ID')}</b> karyawan baru aktif perlu tindak lanjut — <span class="text-[#1D4ED8] font-semibold">Belum Induksi: ${missInd.toLocaleString('id-ID')}</span> · <span class="text-error font-semibold">Belum Safety Mandatory: ${missSaf.toLocaleString('id-ID')}</span></p>` + tbl(H, pend.slice(0, 100).map(x => line(x).map(esc)));
    csvBtn(el, 'Karyawan_Baru_Induksi_vs_Safety', H, pend.map(line));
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
    if (typeof lazyPanel === 'function') {
      lazyPanel(5, () => refresherSection(D), 'addon-refresher');
      lazyPanel(6, () => newHireSection(D), 'addon-newhire');
      lazyPanel(9, () => assessSection(D), 'addon-assess');
    } else {
      [refresherSection, newHireSection, assessSection].forEach(fn => { try { fn(D); } catch (e) { console.error('Modul tambahan gagal:', fn.name, e); } });
    }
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
