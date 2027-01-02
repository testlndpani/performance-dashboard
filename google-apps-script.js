/**
 * =========================================================================
 * PANI GOLD PROJECT - L&D DASHBOARD API (READ-ONLY)
 * =========================================================================
 * Satu-satunya backend dashboard. Hanya membaca data dari Google Sheets.
 *
 * CARA PASANG / UPDATE:
 * 1. Buka Spreadsheet > Ekstensi > Apps Script.
 * 2. Hapus semua kode lama, tempel seluruh file ini, lalu Simpan (Ctrl+S).
 * 3. Terapkan > Kelola penerapan > (ikon pensil di penerapan aktif) >
 *    Versi: "Versi baru" > Terapkan.
 *    (URL Web App tetap sama, tidak berubah!)
 *
 * FITUR TERBARU:
 * - Membaca manpower_internal dan manpower_mitra / manpower_external sebagai sumber terpisah
 * - Permintaan ?sheet=manpower akan otomatis menggabungkan kedua tab tersebut
 *   dengan kolom entity otomatis ("Organik MDKA" & "Labour Supply")
 * - Mendukung akses individual ?sheet=manpower_internal dan ?sheet=manpower_mitra
 * - Mendukung tab aktivitas trainer ?sheet=trainerActivity
 *
 * PERBAIKAN v2:
 * - ?sheet=all (atau ?sheets=a,b,c) -> SEMUA tab dalam 1 request (jauh lebih cepat
 *   daripada 12 request terpisah). Spreadsheet hanya dibuka 1x.
 * - Cache server (CacheService, 15 menit). Tambah &nocache=1 untuk paksa baca ulang.
 * - Tanggal teks "dd-MM-yyyy" / "dd/MM/yyyy" otomatis jadi "yyyy-MM-dd".
 * - Deteksi baris header otomatis (tahan baris judul / baris kosong di atas header).
 * - Perbaikan bentrok alias (mis. kolom "Status" tidak lagi salah petak).
 * - Spasi ganda / spasi tak terlihat dirapikan; label kategori diseragamkan.
 * - ?action=check -> kualitas data, header yang belum dipetakan, dan baris sumber yang terlewat.
 *
 * PERUBAHAN TERBARU:
 * - trainingRealization: kolom section & company kini dipetakan (sebelumnya dibuang).
 * - Tab realtimeAssesment TIDAK lagi dibaca sebagai assessmentResults
 *   (isinya daftar pelatihan yang sudah dinilai, bukan skor ujian).
 * - Versi cache server dinaikkan agar skema baru langsung berlaku.
 * - Tab IMPORTRANGE/QUERY yang masih "Loading..." ditunggu (maks. 5 dtk per permintaan), ditandai
 *   importPending, dan payload kosong tidak disimpan ke cache server.
 *
 * ENDPOINT:
 *   ?action=ping          -> daftar tab terdeteksi + jumlah baris
 *   ?action=check         -> laporan kualitas data + rekomendasi perbaikan spreadsheet
 *                            opsional: &sheet=<kunci> atau &sheets=a,b -> cek tab tertentu saja
 *   ?sheet=<kunci>        -> satu tab, format ringkas {headers, rows}
 *                            opsional: &offset=0&limit=12000 -> baca potongan fisik baris + {total, offset, limit, nextOffset, hasMore}
 *   ?sheet=all            -> semua tab utama sekaligus {payloads:{kunci:{...}}}
 */

const SPREADSHEET_ID = '1RE8UpWaGAL_PHEuP0PguZlUkFR9AA4cF_n44GJ-ghr4';
const CACHE_SECONDS = 900;          // lama cache server (15 menit; manual Refresh kirim &nocache=1)
const CACHE_CHUNK = 90000;          // batas aman CacheService per kunci (~100KB)
// Manpower dibaca per sumber; endpoint gabungan tetap tersedia untuk kompatibilitas.
const BATCH_KEYS = ['trainingRealization', 'manpower', 'manpowerInternal', 'manpowerMitra', 'competencyList',
  'heRecord', 'jobStandards', 'jobCompetencyStandards',
  'assessmentResults', 'simulatorResults', 'trainerActivity', 'trainingEvaluation', 'lndTrainerList', 'unitList', 'mechanicalResult', 'summary', 'schedule'];

const SCHEMA = {
  trainingRealization: {
    tabs: ['trainingRealization', 'realisasiPelatihan', 'REALISASI_TRAINING_MANPOWER', 'Realisasi Pelatihan'],
    fields: {
      employeeId: ['employeeId', 'ID Employee', 'ID_Employee', 'ID Karyawan', 'NRP', 'NIK'],
      employeeName: ['employeeName', 'Employee Name', 'Nama Karyawan', 'Nama'],
      position: ['position', 'Position Title', 'Position', 'Job Title', 'Jabatan'],
      level: ['level', 'Level', 'Jenjang'],
      department: ['department', 'Departement', 'Department', 'Divisi'],
      section: ['section', 'Section', 'Seksi'],
      company: ['company', 'Company', 'Perusahaan', 'PT'],
      competencyTrainingTopic: ['competencyTrainingTopic', 'Training Topic / Competency Topic', 'Training Topic', 'Competency Topic', 'Nama Training'],
      trainingDate: ['trainingDate', 'Training Date', 'Tanggal Training', 'Tanggal'],
      competencyType: ['competencyType', 'JENIS KOMPETENSI', 'Jenis Kompetensi', 'Competency Type'],
      trainingCode: ['trainingCode', 'Training Code', 'Kode Training', 'Kode'],
      trainerName: ['trainerName', 'Trainer Name', 'Nama Trainer', 'Trainer', 'Instructor', 'Instruktur', 'Nama Pengajar'],
      completionStatus: ['completionStatus', 'Training Status', 'Completion Status', 'Status Training', 'Status Pelatihan', 'Status', 'Hasil Training', 'Training Result'],
      employeeStatus: ['employeeStatus', 'Manpower Status', 'Employee Status', 'Status Employee'],
      trainingCategory: ['trainingCategory', 'JENIS TRAINING', 'Training Category', 'Kategori'],
      durationHours: ['durationHours', 'Durasi/ Jam', 'Durasi / Jam', 'Durasi (Jam)', 'Durasi Jam', 'Durasi', 'Training Duration', 'Duration']
    }
  },
  manpower: {
    tabs: ['MANPOWER', 'manpower', 'tenagaKerja', 'Tenaga Kerja'],
    fields: {
      status: ['status', 'Status', 'Employee Status', 'Status Kerja'],
      employeeName: ['employeeName', 'Employee Name', 'Nama Karyawan', 'Nama'],
      employeeId: ['employeeId', 'idEmployee', 'ID Employee', 'Employee ID', 'ID_Karyawan', 'ID Karyawan', 'NRP', 'NIK'],
      position: ['position', 'positionTitle', 'Position Title', 'Position', 'Job Title', 'Jabatan'],
      level: ['level', 'Level', 'Jenjang', 'Golongan'],
      department: ['department', 'Department', 'Departement', 'Divisi'],
      section: ['section', 'Section', 'Seksi'],
      company: ['company', 'Company', 'Perusahaan', 'PT'],
      entity: ['entity', 'Entity', 'Entitas', 'Status Karyawan'],
      hireDate: ['hireDate', 'dateOfHire', 'Date Of Hire', 'Hire Date', 'Tanggal Masuk', 'Tgl Masuk'],
      additionDate: ['additionDate', 'addDate', 'Add Date', 'Tanggal Tambah'],
      workArea: ['workArea', 'Work Area', 'Work_Area', 'Area Kerja']
    }
  },
  manpowerInternal: {
    tabs: ['manpower_internal', 'tenagaKerjaInternal', 'MANPOWER_INTERNAL', 'manpower internal', 'Manpower Internal', 'Internal'],
    fields: {
      status: ['status', 'Status', 'Employee Status', 'Status Kerja'],
      employeeName: ['employeeName', 'Employee Name', 'Nama Karyawan', 'Nama'],
      employeeId: ['employeeId', 'idEmployee', 'ID Employee', 'Employee ID', 'ID_Karyawan', 'ID Karyawan', 'NRP', 'NIK'],
      position: ['position', 'positionTitle', 'Position Title', 'Position', 'Job Title', 'Jabatan'],
      level: ['level', 'Level', 'Jenjang', 'Golongan'],
      department: ['department', 'Department', 'Departement', 'Divisi'],
      section: ['section', 'Section', 'Seksi'],
      company: ['company', 'Company', 'Perusahaan', 'PT'],
      entity: ['entity', 'Entity', 'Entitas', 'Status Karyawan'],
      hireDate: ['hireDate', 'dateOfHire', 'Date Of Hire', 'Hire Date', 'Tanggal Masuk', 'Tgl Masuk'],
      additionDate: ['additionDate', 'addDate', 'Add Date', 'Tanggal Tambah'],
      workArea: ['workArea', 'Work Area', 'Work_Area', 'Area Kerja']
    }
  },
  manpowerMitra: {
    tabs: ['manpower_mitra', 'manpower_external', 'tenagaKerjaMitra', 'MANPOWER_MITRA', 'MANPOWER_EXTERNAL', 'manpower mitra', 'Manpower Mitra', 'Mitra'],
    fields: {
      status: ['status', 'Status', 'Employee Status', 'Status Kerja'],
      employeeName: ['employeeName', 'Employee Name', 'Nama Karyawan', 'Nama'],
      employeeId: ['employeeId', 'idEmployee', 'ID Employee', 'Employee ID', 'ID_Karyawan', 'ID Karyawan', 'NRP', 'NIK'],
      position: ['position', 'positionTitle', 'Position Title', 'Position', 'Job Title', 'Jabatan'],
      level: ['level', 'Level', 'Jenjang', 'Golongan'],
      department: ['department', 'Department', 'Departement', 'Divisi'],
      section: ['section', 'Section', 'Seksi'],
      company: ['company', 'Company', 'Perusahaan', 'PT'],
      entity: ['entity', 'Entity', 'Entitas', 'Status Karyawan'],
      hireDate: ['hireDate', 'dateOfHire', 'Date Of Hire', 'Hire Date', 'Tanggal Masuk', 'Tgl Masuk'],
      additionDate: ['additionDate', 'addDate', 'Add Date', 'Tanggal Tambah'],
      workArea: ['workArea', 'Work Area', 'Work_Area', 'Area Kerja']
    }
  },
  competencyList: {
    tabs: ['competencyList', 'daftarKompetensi', 'COMPETENCY LIST', 'Daftar Kompetensi'],
    fields: {
      paniCompetencyCode: ['paniCompetencyCode', 'KODE KOMPETENSI PANI', 'Kode PANI'],
      mdkaCompetencyCode: ['mdkaCompetencyCode', 'KODE KOMPETENSI MDKA', 'Kode MDKA'],
      competencyName: ['competencyName', 'NAMA KOMPETENSI', 'Nama Kompetensi', 'Kompetensi'],
      competencyType: ['competencyType', 'JENIS KOMPETENSI', 'Jenis'],
      trainingType: ['trainingType', 'TYPE TRAINING', 'Tipe Training'],
      supervisor: ['supervisor', 'PENYELIA', 'Penyelia', 'Supervisor'],
      trainingDuration: ['trainingDuration', 'DURASI TRAINING', 'Durasi', 'Durasi Training', 'Durasi (Jam)', 'Durasi Jam', 'Jam Training', 'Training Hours', 'Training Duration', 'Duration'],
      validityYears: ['validityYears', 'MASA BERLAKU / TAHUN', 'Masa Berlaku']
    }
  },
  heRecord: {
    tabs: ['heRecord', 'HE Record', 'he_record', 'HE_RECORD', 'refreshOperator', 'Refresh Operator', 'refresh_operator', 'miningEngineeringOperators', 'operatorDataMiningEngineering', 'Operator Data Mining & Engineer', 'Operator Mining'],
    fields: {
      employeeId: ['employeeId', 'ID', 'ID_Karyawan', 'ID Karyawan', 'ID Employee', 'NRP', 'NIK'],
      employeeName: ['employeeName', 'NAME', 'Nama Karyawan', 'Nama Operator', 'Nama'],
      position: ['position', 'POSITION', 'Position Title', 'Position', 'Jabatan'],
      departmentGroup: ['departmentGroup', 'Kelompok Departement', 'Kelompok Departemen', 'Department', 'Departement', 'Departemen'],
      refresherStatus: ['refresherStatus', 'Refresh Status (completed/not yet)', 'Refresh Status', 'Status Refresher'],
      trainerName: ['trainerName', 'Nama Trainer/INSTRUCTUR', 'Nama Trainer / INSTRUCTUR', 'Nama Trainer/Instruktur', 'Nama Trainer', 'Trainer', 'Instructor', 'INSTRUCTUR', 'Instruktur'],
      durationHours: ['durationHours', 'Durasi/ Jam', 'Durasi / Jam', 'Durasi (Jam)', 'Durasi Jam', 'Durasi', 'Duration', 'Jam Training'],
      startDate: ['startDate', 'TGL MULAI', 'Tanggal Mulai', 'Start Date'],
      endDate: ['endDate', 'TGL SELESAI', 'Tanggal Selesai', 'End Date'],
      trainingType: ['trainingType', 'JENIS TRAINING', 'Jenis Training', 'Training Type', 'Kategori Training', 'JENIS TRAINER', 'Jenis Trainer', 'TRAINING', 'Training', 'Program Training', 'Jenis Kegiatan', 'Aktivitas'],
      unitName: ['unitName', 'Unit', 'UNIT_Name', 'Unit Name', 'Model Unit', 'Tipe Unit'],
      assessmentKimper: ['assessmentKimper', 'ASSESSMENT KIMPER', 'Assessment Kimper', 'Asesmen Kimper', 'Hasil Assessment', 'Hasil Asesmen'],
      statusKimper: ['statusKimper', 'STATUS KIMPER', 'Status Kimper', 'Kimper Status'],
      remarks: ['remarks', 'KETERANGAN', 'Keterangan', 'Remarks', 'Catatan'],
      sourceSheet: ['sourceSheet', 'Sheet Asal', 'Sumber Sheet', 'Source Sheet', 'Asal Sheet'],
      company: ['company', 'Company', 'COMPANY', 'Perusahaan', 'PT'],
      preTestScore: ['preTestScore', 'Nilai Pre-Test', 'Nilai Pre Test', 'Pre-Test', 'Pre Test', 'Pretest', 'Nilai Pretest', 'Pre Test Score', 'Pretest Score', 'Skor Pre-Test', 'Skor Pre Test'],
      postTestScore: ['postTestScore', 'Nilai Post-Test', 'Nilai Post Test', 'Post-Test', 'Post Test', 'Posttest', 'Nilai Posttest', 'Post Test Score', 'Posttest Score', 'Skor Post-Test', 'Skor Post Test'],
      no: ['no', 'NO', 'No'],
      crew: ['crew', 'CREW', 'Crew', 'Grup'],
      section: ['section', 'Section', 'Seksi'],
      refresherDate: ['refresherDate', 'Refresh Date', 'Tanggal Refresher']
    }
  },
  jobStandards: {
    tabs: ['jobStandards', 'standarJabatan', 'JOB STANDART', 'Job Standards'],
    fields: {
      no: ['no', 'No', 'NO'],
      position: ['position', 'Job Title', 'Position Title', 'Jabatan'],
      nationality: ['nationality', 'Nationality', 'Kewarganegaraan'],
      level: ['level', 'Level', 'Jenjang'],
      department: ['department', 'Department', 'Departement', 'Divisi'],
      section: ['section', 'Section', 'Seksi']
    }
  },
  jobCompetencyStandards: {
    tabs: ['jobCompetencyStandards', 'standarJabatanKompetensi', 'JOB_STANDART_X_COMPETENCY'],
    fields: {
      department: ['department', 'Department', 'Departement', 'Divisi'],
      section: ['section', 'Section', 'Seksi'],
      position: ['position', 'Job Title', 'Position Title', 'Jabatan'],
      level: ['level', 'Level', 'Jenjang'],
      category: ['category', 'Kategori', 'Category', 'Mandatory / Non Mandatory'],
      executionType: ['executionType', 'Internal/External', 'INTERNAL/EXTERNAL', 'internalExternal', 'Internal / External', 'Execution', 'Metode'],
      trainingName: ['trainingName', 'Nama Training', 'Training Name', 'Nama Modul', 'Kompetensi']
    }
  },
  assessmentResults: {
    tabs: ['assessmentResults', 'hasilAsesmen', 'Hasil Asesmen', 'Assessment Results'],
    fields: {
      examId: ['examId', 'Exam ID', 'ID Ujian'],
      submitTime: ['submitTime', 'Submit Time', 'Waktu'],
      pinCode: ['pinCode', 'PIN Code'],
      sessionBatch: ['sessionBatch', 'Session Batch', 'Batch'],
      employeeId: ['employeeId', 'ID Employee', 'NRP', 'NIK'],
      employeeName: ['employeeName', 'Employee Name', 'Nama'],
      moduleId: ['moduleId', 'Module ID'],
      certificateModuleName: ['certificateModuleName', 'Certificate Module Name', 'Nama Modul'],
      organizer: ['organizer', 'Organizer', 'Penyelenggara'],
      answered: ['answered', 'Answered', 'Terjawab'],
      correct: ['correct', 'Correct', 'Benar'],
      finalScore: ['finalScore', 'Final Score', 'Nilai Akhir', 'Skor'],
      passStatus: ['passStatus', 'Pass Status', 'Status Kelulusan', 'Status'],
      remainingTime: ['remainingTime', 'Remaining Time'],
      participantAnswersJson: ['participantAnswersJson', 'Participant Answers JSON'],
      certificateNo: ['certificateNo', 'Certificate No', 'No Sertifikat']
    }
  },
  simulatorResults: {
    tabs: ['simulatorResults', 'hasilSimulator', 'Hasil Simulator', 'Simulator Results'],
    fields: {
      submitTime: ['submitTime', 'Submit Time', 'Waktu'],
      employeeId: ['employeeId', 'ID Employee', 'NRP', 'NIK'],
      employeeName: ['employeeName', 'Employee Name', 'Nama'],
      simulatorType: ['simulatorType', 'Simulator Type', 'Tipe Simulator'],
      simulatorMaterial: ['simulatorMaterial', 'Simulator Material', 'Materi Praktik'],
      simulatorDuration: ['simulatorDuration', 'Simulator Duration', 'Durasi']
    }
  },
  trainerActivity: {
    raw: true,
    tabs: ['trainerActivity', 'aktivitasTrainer', 'Trainer Activity', 'trainer activity', 'Aktivitas Trainer'],
    fields: {}
  },
  trainingEvaluation: {
    tabs: ['trainingEvaluation', 'evaluasiPelatihan', 'Training Evaluation', 'Evaluasi Pelatihan', 'training_evaluation'],
    fields: {
      trainingDate: ['trainingDate', 'Tanggal', 'Date', 'Tanggal Pelatihan', 'Tanggal Training'],
      company: ['company', 'Company', 'Perusahaan', 'PT'],
      trainingModule: ['trainingModule', 'Nama_Modul', 'Nama Modul', 'Nama Pelatihan', 'Training Topic', 'Module Name'],
      trainerName: ['trainerName', 'Nama_Trainer', 'Nama Trainer', 'Trainer Name', 'Trainer', 'Instructor', 'Nama Pengajar'],
      kesesuaianPelatihan: ['kesesuaianPelatihan', 'Kesesuaian_Pelatihan', 'Kesesuaian Pelatihan'],
      kualitasMateri: ['kualitasMateri', 'Kualitas_Materi', 'Kualitas Materi'],
      metodePembelajaran: ['metodePembelajaran', 'Metode_Pembelajaran', 'Metode Pembelajaran'],
      fasilitasPelatihan: ['fasilitasPelatihan', 'Fasilitas_Pelatihan', 'Fasilitas Pelatihan'],
      manfaatPelatihan: ['manfaatPelatihan', 'Manfaat_Pelatihan', 'Manfaat Pelatihan'],
      penguasaanMateri: ['penguasaanMateri', 'Penguasaan_Materi', 'Penguasaan Materi'],
      komunikasiPelatih: ['komunikasiPelatih', 'Kemampuan_Komunikasi_Pelatih', 'Kemampuan Komunikasi Pelatih'],
      kompetensiPelatih: ['kompetensiPelatih', 'Kompetensi_Pemahaman_Pelatih', 'Kompetensi Pemahaman Pelatih'],
      keterlibatanPeserta: ['keterlibatanPeserta', 'Keterlibatan_Peserta', 'Keterlibatan Peserta'],
      responsivitasPelatih: ['responsivitasPelatih', 'Responsivitas_Pelatih', 'Responsivitas Pelatih'],
      averageRating: ['averageRating', 'Rata_Rata_Rating', 'Rata Rata Rating', 'Rating', 'Skor Rata-rata'],
      perluDitingkatkan: ['perluDitingkatkan', 'Perlu_Ditingkatkan', 'Perlu Ditingkatkan', 'Saran', 'Masukan'],
      sudahBagus: ['sudahBagus', 'Sudah_Bagus', 'Sudah Bagus', 'Hal Positif', 'Komentar Positif']
    }
  },
  lndTrainerList: {
    tabs: ['Lnd_Trainer_List', 'lndTrainerList', 'lnd_trainer_list', 'LND_TRAINER_LIST', 'LnD Trainer List', 'L&D Trainer List', 'Daftar Trainer L&D'],
    fields: {
      employeeId: ['employeeId', 'ID_Employee', 'ID Employee', 'ID Karyawan', 'ID_Karyawan', 'ID', 'NRP', 'NIK'],
      employeeName: ['employeeName', 'Employee_Name', 'Employee Name', 'Nama Trainer', 'Nama Karyawan', 'Nama'],
      positionTitle: ['positionTitle', 'Position_Title', 'Position Title', 'Position', 'Job Title', 'Jabatan'],
      lndTitle: ['lndTitle', 'LnD Title', 'LnD_Title', 'L&D Title', 'LND Title', 'Title LnD'],
      level: ['level', 'Level', 'Jenjang'],
      department: ['department', 'Department', 'Departement', 'Departemen', 'Divisi'],
      dateOfHire: ['dateOfHire', 'Date_Of_Hire', 'Date Of Hire', 'Hire Date', 'Tanggal Masuk', 'Tgl Masuk'],
      trainer: ['trainer', 'Trainer', 'Kategori Trainer', 'Kelompok Trainer', 'Trainer Category', 'Trainer Group', 'Group']
    }
  },
  unitList: {
    tabs: ['unit_List', 'unitList', 'UNIT_LIST', 'unit_list', 'Unit List', 'Daftar Unit', 'Daftar Armada'],
    fields: {
      no: ['no', 'NO', 'No'],
      unitCategory: ['unitCategory', 'KATEGORI UNIT', 'Kategori Unit', 'Kategori', 'Category'],
      hullNo: ['hullNo', 'NO. LAMBUNG', 'NO LAMBUNG', 'No. Lambung', 'No Lambung', 'Nomor Lambung', 'Kode Unit', 'Unit Code'],
      unitDescription: ['unitDescription', 'DESKRIPSI UNIT', 'Deskripsi Unit', 'Deskripsi', 'Model Unit', 'Unit Description', 'Description'],
      manufacturer: ['manufacturer', 'MANUFAKTUR', 'Manufaktur', 'Merk', 'Merek', 'Brand']
    }
  },
  mechanicalResult: {
    tabs: ['mechanicalResult', 'mechanical_result', 'hasilMekanikal', 'Hasil Mekanikal', 'Mechanical Result', 'Mekanikal'],
    fields: {
      employeeId: ['employeeId', 'ID Peserta', 'ID Employee', 'ID Karyawan', 'NRP', 'NIK'],
      employeeName: ['employeeName', 'Nama Peserta', 'Nama Karyawan', 'Employee Name', 'Nama'],
      position: ['position', 'Posisi', 'Position', 'Jabatan'],
      department: ['department', 'Departemen', 'Departement', 'Department', 'Divisi'],
      section: ['section', 'Section', 'Seksi'],
      testLocation: ['testLocation', 'Lokasi Uji', 'Lokasi Asesmen', 'Lokasi'],
      testStatus: ['testStatus', 'Status Uji', 'Status Asesmen'],
      assessmentDate: ['assessmentDate', 'Tanggal Asesmen', 'Tanggal Assessment', 'Tanggal Uji', 'Tanggal'],
      trainerName: ['trainerName', 'Nama Trainer', 'Trainer', 'Asesor', 'Nama Asesor'],
      progress: ['progress', 'Progres Asesmen', 'Progress Asesmen', 'Progres', 'Progress'],
      finalScore: ['finalScore', 'Skor Akhir', 'Nilai Akhir', 'Skor'],
      passStatus: ['passStatus', 'Status Kelulusan', 'Kelulusan'],
      currentGrade: ['currentGrade', 'Grade Saat Ini', 'Grade'],
      recommendation: ['recommendation', 'Rekomendasi Grade / Tindak Lanjut', 'Rekomendasi Grade', 'Tindak Lanjut', 'Rekomendasi'],
      attendanceCount: ['attendanceCount', 'Jumlah Kehadiran', 'Kehadiran'],
      logbookCount: ['logbookCount', 'Jumlah Logbook', 'Logbook'],
      disciplineScore: ['disciplineScore', 'Nilai Kedisiplinan', 'Kedisiplinan'],
      initiativeScore: ['initiativeScore', 'Nilai Inisiatif', 'Inisiatif'],
      understandingScore: ['understandingScore', 'Nilai Pemahaman', 'Pemahaman'],
      safetyScore: ['safetyScore', 'Nilai Safety', 'Safety'],
      mentorAverage: ['mentorAverage', 'Rata-rata Mentor', 'Rata Rata Mentor'],
      executiveNote: ['executiveNote', 'Catatan Eksekutif', 'Catatan']
    }
  },
  summary: { raw: true, tabs: ['Summary', 'summary', 'Ringkasan'], fields: {} },
  schedule: { raw: true, tabs: ['schedule', 'jadwal', 'Schedule', 'Jadwal'], fields: {} }
};

// =========================================================================
// ENTRY POINT (READ-ONLY)
// =========================================================================
function doGet(e) {
  try {
    IMPORT_WAIT_LEFT_MS = 5000;
    const p = (e && e.parameter) || {};
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const nocache = p.nocache === '1' || p.nocache === 'true';

    if (p.action === 'ping' || (!p.sheet && !p.sheets && !p.action)) {
      return json_(ping_(ss));
    }
    if (p.action === 'check') {
      const rawCheckKeys = p.sheets ? String(p.sheets).split(',') : (p.sheet ? [String(p.sheet)] : null);
      const checkKeys = rawCheckKeys
        ? rawCheckKeys.map(normKey_).filter(function (k) { return !!SCHEMA[k]; })
        : null;
      if (rawCheckKeys && (!checkKeys || !checkKeys.length)) {
        return json_({ success: false, error: 'Kunci tab tidak dikenal untuk check', validKeys: Object.keys(SCHEMA) });
      }
      return json_(check_(ss, checkKeys));
    }

    // ---- BATCH: semua tab dalam satu panggilan
    if (String(p.sheet || '').toLowerCase() === 'all' || p.sheets) {
      const keys = p.sheets
        ? String(p.sheets).split(',').map(normKey_).filter(function (k) { return SCHEMA[k]; })
        : BATCH_KEYS;
      const payloads = {};
      const errors = {};
      keys.forEach(function (k) {
        try { payloads[k] = readCached_(ss, k, nocache); }
        catch (err) { errors[k] = String(err && err.message ? err.message : err); }
      });
      return json_({ success: true, batch: true, timestamp: new Date().toISOString(), payloads: payloads, errors: errors });
    }

    const key = normKey_(p.sheet);
    if (!SCHEMA[key]) {
      return json_({ success: false, error: 'Kunci tab tidak dikenal: ' + key, validKeys: Object.keys(SCHEMA) });
    }
    const hasLimit = p.limit !== undefined && p.limit !== '';
    const hasOffset = p.offset !== undefined && p.offset !== '';
    if (hasLimit || hasOffset) {
      const offset = Math.max(0, parseInt(p.offset || '0', 10) || 0);
      const limit = Math.max(0, parseInt(p.limit || '0', 10) || 0);
      const def = SCHEMA[key];
      // Pagination fisik langsung per rentang baris untuk tab non-raw tunggal (tidak membaca seluruh sheet)
      if (!def.raw && key !== 'manpower') {
        return json_(readSheetRange_(ss, key, offset, limit));
      }
      const payload = readCached_(ss, key, nocache);
      if (payload && Array.isArray(payload.rows)) {
        const total = payload.rows.length;
        const rows = (limit > 0) ? payload.rows.slice(offset, offset + limit) : payload.rows.slice(offset);
        const nextOffset = offset + rows.length;
        return json_(Object.assign({}, payload, {
          total: total,
          offset: offset,
          limit: limit > 0 ? limit : rows.length,
          nextOffset: nextOffset,
          hasMore: nextOffset < total,
          rows: rows
        }));
      }
      return json_(payload);
    }
    return json_(readCached_(ss, key, nocache));
  } catch (err) {
    return json_({ success: false, error: String(err && err.message ? err.message : err) });
  }
}

// Normalisasi alias snake_case / kebab-case ke camelCase
function normKey_(raw) {
  let key = String(raw || '').trim();
  if (key === 'manpower_internal' || key === 'manpower-internal') key = 'manpowerInternal';
  if (key === 'manpower_mitra' || key === 'manpower-mitra') key = 'manpowerMitra';
  if (key === 'trainer_activity' || key === 'trainer-activity') key = 'trainerActivity';
  if (key === 'training_evaluation' || key === 'training-evaluation') key = 'trainingEvaluation';
  if (key === 'lnd_trainer_list' || key === 'lnd-trainer-list' || key === 'Lnd_Trainer_List' || key === 'LND_TRAINER_LIST') key = 'lndTrainerList';
  if (key === 'unit_List' || key === 'unit_list' || key === 'unit-list' || key === 'UNIT_LIST') key = 'unitList';
  if (key === 'mechanical_result' || key === 'mechanical-result' || key === 'mekanikal' || key === 'hasilMekanikal') key = 'mechanicalResult';
  if (key === 'he_record' || key === 'he-record' || key === 'refreshOperator' || key === 'refresh_operator' || key === 'refresh-operator' || key === 'miningEngineeringOperators') key = 'heRecord';
  return key;
}

// =========================================================================
// CACHE SERVER (CacheService) - dipotong per ~90KB agar lolos batas 100KB
// =========================================================================
// Daftar tunggal ID generik/placeholder untuk deduplikasi & audit kualitas data
const GENERIC_IDS_ = ['-', '0', 'N/A', 'NA', 'N/P', 'NP', 'NONE', 'NULL', 'TBA', 'TBD'];
const PLACEHOLDER_TOKENS_ = new Set(['', '-', '—', '–', '0', 'N/A', 'NA', 'N/P', 'NP', 'NONE', 'NULL', 'TBA', 'TBD']);

function isPlaceholderVal_(v) {
  if (v === '' || v === null || v === undefined) return true;
  const s = String(v).replace(/[\u00A0\u200B\uFEFF]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
  return PLACEHOLDER_TOKENS_.has(s);
}

function normNameKey_(v) {
  return String(v == null ? '' : v).replace(/[\u00A0\u200B\uFEFF]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}

function normalizeManpowerEntity_(raw, fallback) {
  const s = String(raw == null ? '' : raw).replace(/[\u00A0\u200B\uFEFF]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return fallback || '';
  const low = s.toLowerCase();
  if (low === 'labour supply' || low === 'labor supply') return 'Labour Supply';
  if (low === 'contractor' || low === 'kontraktor') return 'Contractor';
  if (low === 'pani') return 'PANI';
  if (low === 'organik mdka' || low === 'organik') return 'Organik MDKA';
  return s;
}

function dedupeExactRows_(rows) {
  if (!Array.isArray(rows) || rows.length <= 1) return { rows: rows || [], removed: 0 };
  const seen = Object.create(null);
  const out = [];
  let removed = 0;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const key = JSON.stringify(r);
    if (seen[key]) {
      removed++;
      continue;
    }
    seen[key] = 1;
    out.push(r);
  }
  return { rows: out, removed: removed };
}

function readCached_(ss, key, nocache) {
  const cache = CacheService.getScriptCache();
  const ck = 'v10:' + key;
  if (!nocache) {
    try {
      const meta = cache.get(ck + ':n');
      if (meta) {
        const n = parseInt(meta, 10);
        const names = []; for (let i = 0; i < n; i++) names.push(ck + ':' + i);
        const got = cache.getAll(names);
        let txt = '', ok = true;
        for (let i = 0; i < n; i++) { if (got[ck + ':' + i] == null) { ok = false; break; } txt += got[ck + ':' + i]; }
        if (ok) { const obj = JSON.parse(txt); obj.cached = true; return obj; }
      }
    } catch (e) { /* abaikan, baca ulang */ }
  }
  const payload = readSheet_(ss, key);
  try {
    // Payload besar (puluhan ribu baris) tidak muat di CacheService: lewati agar tidak buang waktu
    const cells = (payload.rows ? payload.rows.length : 0) * (payload.headers ? payload.headers.length : 0);
    if (cells > 120000) return payload;
    const txt = JSON.stringify(payload);
    const parts = Math.ceil(txt.length / CACHE_CHUNK);
    const hasData = payload && payload.rows && payload.rows.length > 0 && !payload.importPending;
    if (hasData && parts <= 20) {
      const map = {}; map[ck + ':n'] = String(parts);
      for (let i = 0; i < parts; i++) map[ck + ':' + i] = txt.substr(i * CACHE_CHUNK, CACHE_CHUNK);
      cache.putAll(map, CACHE_SECONDS);
    }
  } catch (e) { /* cache gagal bukan masalah */ }
  return payload;
}

// =========================================================================
// CEK KUALITAS DATA & CAKUPAN PEMETAAN  (?action=check)
// =========================================================================
const CHECK_RULES = {
  trainingRealization: { required: ['employeeId', 'employeeName', 'department', 'competencyTrainingTopic', 'trainingDate'], id: null },
  manpower:         { required: ['employeeId', 'employeeName', 'department', 'position', 'entity'], id: 'employeeId',
                      allowed: { entity: ['Organik MDKA', 'PANI', 'Labour Supply', 'Contractor'] } },
  manpowerInternal: { required: ['employeeId', 'employeeName', 'department', 'position'], id: 'employeeId' },
  manpowerMitra:    { required: ['employeeId', 'employeeName', 'department', 'position'], id: 'employeeId' },
  heRecord: { required: ['employeeId', 'employeeName', 'unitName', 'sourceSheet'], id: null },
  assessmentResults: { required: ['employeeId', 'certificateModuleName', 'finalScore', 'passStatus'], id: null },
  simulatorResults: { required: ['employeeId', 'simulatorType', 'submitTime'], id: null },
  jobStandards:     { required: ['position', 'department'], id: null },
  competencyList:   { required: ['competencyName', 'competencyType', 'trainingDuration'], id: null },
  trainerActivity:  { required: ['timestampInput', 'instructorName', 'trainingProgram'], id: null },
  trainingEvaluation: { required: ['trainingDate', 'trainingModule', 'trainerName', 'averageRating'], id: null },
  lndTrainerList:   { required: ['employeeName', 'trainer'], id: null },
  unitList:         { required: ['unitCategory', 'hullNo', 'unitDescription'], id: null },
  mechanicalResult: { required: ['employeeId', 'employeeName', 'position', 'passStatus'], id: 'employeeId' }
};

function check_(ss, onlyKeys) {
  const report = { success: true, timestamp: new Date().toISOString(), tabs: {}, otherTabsNotRead: [] };
  const rawKeys = (onlyKeys && onlyKeys.length) ? onlyKeys : Object.keys(SCHEMA);
  const targetKeys = [];
  rawKeys.forEach(function (k) {
    if (SCHEMA[k] && targetKeys.indexOf(k) === -1) targetKeys.push(k);
  });
  report.checkedKeys = targetKeys;

  // Memo per panggilan check_ agar tab pecahan manpower tidak dibaca 2x (manpower + manpowerInternal/Mitra)
  const memo = {};
  const shInt = findSheet_(ss, SCHEMA.manpowerInternal.tabs);
  const shMit = findSheet_(ss, SCHEMA.manpowerMitra.tabs);
  function readForCheck_(key) {
    if (memo[key]) return memo[key];
    if (key === 'manpower' && (shInt || shMit)) {
      const pInt = shInt ? readForCheck_('manpowerInternal') : null;
      const pMit = shMit ? readForCheck_('manpowerMitra') : null;
      memo[key] = combineManpowerPayloads_(
        pInt && pInt.found ? pInt : null,
        pMit && pMit.found ? pMit : null,
        'manpower'
      );
      return memo[key];
    }
    memo[key] = readSheet_(ss, key);
    return memo[key];
  }

  targetKeys.forEach(function (key) {
    const rule = CHECK_RULES[key] || { required: [], id: null, allowed: {} };
    const p = readForCheck_(key);
    const t = {
      found: p.found !== false,
      rows: (p.rows || []).length,
      sourceHeaders: p.sourceHeaders || [],
      mappedHeaders: p.headers || [],
      unmappedHeaders: p.unmappedHeaders || [],
      sourceHeaderRow: p.sourceHeaderRow || null,
      sourceNonEmptyRows: p.sourceNonEmptyRows || 0,
      rowsWithoutMappedValues: p.rowsWithoutMappedValues || 0,
      issues: []
    };
    if (!t.found) { t.issues.push('Tab tidak ditemukan. Nama yang dikenali: ' + SCHEMA[key].tabs.join(' | ')); report.tabs[key] = t; return; }
    if (t.unmappedHeaders.length) {
      t.issues.push('Kolom sumber belum dipetakan: ' + t.unmappedHeaders.map(function (h) { return h.column + ' (' + h.name + ')'; }).join(', '));
    }
    if (t.rowsWithoutMappedValues) {
      t.issues.push(t.rowsWithoutMappedValues + ' baris berisi data sumber tetapi kosong pada semua kolom yang dipetakan');
    }
    if (t.rows === 0) t.issues.push('Tab ditemukan tetapi belum memiliki baris data yang terbaca.');
    const H = p.headers || [];
    const missing = rule.required.filter(function (c) { return H.indexOf(c) === -1; });
    if (missing.length) t.issues.push('Kolom wajib tidak terbaca: ' + missing.join(', '));
    rule.required.forEach(function (c) {
      const i = H.indexOf(c); if (i === -1) return;
      let blank = 0, placeholder = 0;
      p.rows.forEach(function (r) {
        if (r[i] === '' || r[i] == null) blank++;
        else if (isPlaceholderVal_(r[i])) placeholder++;
      });
      if (blank || placeholder) {
        const pct = p.rows.length ? Math.round((blank + placeholder) / p.rows.length * 100) : 0;
        const parts = [];
        if (blank) parts.push(blank + ' kosong');
        if (placeholder) parts.push(placeholder + ' placeholder (mis. "-")');
        t.issues.push('Kolom ' + c + ' tidak terisi di ' + (blank + placeholder) + ' baris (' + pct + '%): ' + parts.join(', '));
      }
    });
    if (rule.id) {
      const i = H.indexOf(rule.id);
      const nameIdx = H.indexOf('employeeName');
      if (i !== -1) {
        const seenFull = {}, trueDup = {}, idNames = {};
        const entityIdx = key === 'manpower' ? H.indexOf('entity') : -1;
        p.rows.forEach(function (r) {
          const v = String(r[i] || '').trim().toUpperCase();
          if (!v || GENERIC_IDS_.indexOf(v) !== -1) return;
          const nm = nameIdx !== -1 ? normNameKey_(r[nameIdx]) : '';
          const idScope = entityIdx !== -1 ? String(r[entityIdx] || '').trim() + '|' + v : v;
          if (!idNames[idScope]) idNames[idScope] = {};
          idNames[idScope][nm || '(tanpa nama)'] = 1;
          const fullKey = idScope + '|' + nm;
          if (seenFull[fullKey]) trueDup[v] = 1;
          seenFull[fullKey] = 1;
        });
        const collisions = Object.keys(idNames).filter(function (k) { return Object.keys(idNames[k]).length > 1; });
        if (collisions.length) {
          const ex = collisions.slice(0, 5).map(function (k) { return k.indexOf('|') !== -1 ? k.split('|').slice(1).join('|') : k; });
          t.issues.push(collisions.length + ' ' + rule.id + ' dipakai oleh orang berbeda (nama tidak sama), contoh: ' + ex.join(', '));
        }
        const d = Object.keys(trueDup);
        if (d.length) t.issues.push(d.length + ' ' + rule.id + ' duplikat persis (ID & nama sama), contoh: ' + d.slice(0, 5).join(', '));
      }
    }
    if (key === 'trainingRealization') {
      const removedDup = (typeof p.dedupedRows === 'number' && p.dedupedRows > 0)
        ? p.dedupedRows
        : dedupeExactRows_(p.rows || []).removed;
      if (removedDup) t.issues.push(removedDup + ' baris duplikat persis terdeteksi (dideduplikasi saat dibaca dashboard).');
      const lvIdx = H.indexOf('level');
      if (lvIdx !== -1) {
        let natCount = 0;
        p.rows.forEach(function (r) {
          if (/^(wni|wna)$/i.test(String(r[lvIdx] || '').trim())) natCount++;
        });
        if (natCount) t.issues.push('Kolom level berisi kewarganegaraan (WNI/WNA) di ' + natCount + ' baris.');
      }
    }
    // Cek anomali tanggal (masa depan atau tahun < 2015) untuk tab ber-tanggal utama
    if (key === 'trainingRealization' || key === 'heRecord') {
      const dateCols = key === 'trainingRealization' ? ['trainingDate'] : ['startDate', 'endDate', 'refresherDate'];
      const todayIso = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
      let futureCnt = 0, oldCnt = 0;
      const sampleBad = [];
      p.rows.forEach(function (r) {
        dateCols.forEach(function (dc) {
          const di = H.indexOf(dc);
          if (di === -1) return;
          const raw = String(r[di] || '').trim();
          const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
          if (!m) return;
          const y = parseInt(m[1], 10);
          const iso = m[1] + '-' + m[2] + '-' + m[3];
          if (y < 2015) {
            oldCnt++;
            if (sampleBad.length < 5) sampleBad.push(dc + '=' + iso);
          } else if (iso > todayIso) {
            futureCnt++;
            if (sampleBad.length < 5) sampleBad.push(dc + '=' + iso);
          }
        });
      });
      if (oldCnt || futureCnt) {
        t.issues.push('Anomali tanggal: ' + oldCnt + ' tahun < 2015, ' + futureCnt + ' tanggal masa depan. Contoh: ' + sampleBad.join(', '));
      }
    }
    // Cek anomali skor pre-test / post-test pada heRecord
    if (key === 'heRecord') {
      const preIdx = H.indexOf('preTestScore');
      const postIdx = H.indexOf('postTestScore');
      let outRange = 0, preGtPost = 0;
      const parseNum = function (v) {
        if (v === '' || v == null || isPlaceholderVal_(v)) return null;
        if (typeof v === 'number') return isFinite(v) ? v : null;
        const s = String(v).replace('%', '').replace(',', '.').trim();
        if (!/^-?\d+(?:\.\d+)?$/.test(s)) return null;
        const n = parseFloat(s);
        return isFinite(n) ? n : null;
      };
      p.rows.forEach(function (r) {
        const pre = preIdx !== -1 ? parseNum(r[preIdx]) : null;
        const post = postIdx !== -1 ? parseNum(r[postIdx]) : null;
        if (pre !== null && (pre < 0 || pre > 100)) outRange++;
        if (post !== null && (post < 0 || post > 100)) outRange++;
        if (pre !== null && post !== null && pre >= 0 && pre <= 100 && post >= 0 && post <= 100 && pre > post) preGtPost++;
      });
      if (outRange) t.issues.push(outRange + ' nilai pre-test/post-test di luar rentang 0–100.');
      if (preGtPost) t.issues.push(preGtPost + ' baris memiliki nilai pre-test lebih tinggi dari post-test.');
    }
    Object.keys(rule.allowed || {}).forEach(function (c) {
      const i = H.indexOf(c); if (i === -1) return;
      const bad = {};
      p.rows.forEach(function (r) { const v = String(r[i] || '').trim(); if (v && rule.allowed[c].indexOf(v) === -1) bad[v] = (bad[v] || 0) + 1; });
      const b = Object.keys(bad);
      if (b.length) t.issues.push('Nilai ' + c + ' di luar daftar baku (' + rule.allowed[c].join(' / ') + '): ' + b.slice(0, 6).join(', '));
    });
    // kategori hampir sama (beda huruf besar/kecil/spasi)
    ['unitType', 'unitName', 'department', 'instructor', 'company'].forEach(function (c) {
      const i = H.indexOf(c); if (i === -1) return;
      const groups = {};
      p.rows.forEach(function (r) { const v = String(r[i] || '').trim(); if (!v) return; const n = v.toLowerCase().replace(/[^a-z0-9]/g, ''); (groups[n] = groups[n] || {})[v] = 1; });
      const dup = Object.keys(groups).filter(function (n) { return Object.keys(groups[n]).length > 1; });
      if (dup.length) t.issues.push('Penulisan ' + c + ' tidak seragam: ' + dup.slice(0, 4).map(function (n) { return Object.keys(groups[n]).join(' / '); }).join('; '));
    });
    report.tabs[key] = t;
  });
  const known = {};
  Object.keys(SCHEMA).forEach(function (k) { SCHEMA[k].tabs.forEach(function (t) { known[norm_(t)] = true; }); });
  report.otherTabsNotRead = ss.getSheets().map(function (x) { return x.getName(); }).filter(function (n) { return !known[norm_(n)]; });
  return report;
}

// =========================================================================
// PING STATUS (Cek koneksi & tab terdeteksi)
// =========================================================================
function ping_(ss) {
  const tabs = {};
  const tz = Session.getScriptTimeZone();

  Object.keys(SCHEMA).forEach(function (key) {
    const def = SCHEMA[key];
    const sh = findSheet_(ss, def.tabs);
    if (sh) {
      tabs[key] = { found: true, tab: sh.getName(), rows: Math.max(0, sh.getLastRow() - 1) };
      if (isImportLoading_(sh)) tabs[key].importPending = true;
    } else if (key === 'manpower') {
      // Cek apakah ada tab pecahan: manpower_internal & manpower_mitra
      const shInt = findSheet_(ss, SCHEMA.manpowerInternal.tabs);
      const shMit = findSheet_(ss, SCHEMA.manpowerMitra.tabs);
      if (shInt || shMit) {
        const r1 = shInt ? Math.max(0, shInt.getLastRow() - 1) : 0;
        const r2 = shMit ? Math.max(0, shMit.getLastRow() - 1) : 0;
        const names = [shInt ? shInt.getName() : null, shMit ? shMit.getName() : null].filter(Boolean);
        tabs[key] = { found: true, tab: names.join(' + '), rows: r1 + r2 };
      } else {
        tabs[key] = { found: false };
      }
    } else {
      tabs[key] = { found: false };
    }
  });

  const known = {};
  Object.keys(SCHEMA).forEach(function (k) { SCHEMA[k].tabs.forEach(function (t) { known[norm_(t)] = true; }); });
  const other = ss.getSheets().map(function (s) { return s.getName(); }).filter(function (n) { return !known[norm_(n)]; });
  return { success: true, spreadsheet: ss.getName(), timestamp: new Date().toISOString(), tabs: tabs, otherTabsNotRead: other };
}

// =========================================================================
// PEMBACA TAB -> { headers: [camelCase...], rows: [[...]] }
// =========================================================================
function readSheet_(ss, key) {
  const def = SCHEMA[key];
  const tz = Session.getScriptTimeZone();

  // KASUS KHUSUS: MANPOWER (Bisa tab tunggal MANPOWER atau gabungan manpower_internal + manpower_mitra)
  if (key === 'manpower') {
    // 1. PRIORITAS UTAMA: Cari tab pecahan manpower_internal & manpower_mitra
    const shInt = findSheet_(ss, SCHEMA.manpowerInternal.tabs);
    const shMit = findSheet_(ss, SCHEMA.manpowerMitra.tabs);
    if (shInt || shMit) {
      const pInt = shInt ? readSingleSheetValues_(shInt, SCHEMA.manpowerInternal, tz, 'Organik MDKA') : null;
      const pMit = shMit ? readSingleSheetValues_(shMit, SCHEMA.manpowerMitra, tz, 'Labour Supply') : null;
      return combineManpowerPayloads_(pInt, pMit, key);
    }

    // 2. JIKA TAB PECAHAN TIDAK ADA, BARU CARI TAB TUNGGAL MANPOWER
    const singleSh = findSheet_(ss, def.tabs);
    if (singleSh && singleSh.getLastRow() >= 2) {
      const res = readSingleSheetValues_(singleSh, def, tz, '');
      return {
        success: true,
        key: key,
        found: true,
        tab: singleSh.getName(),
        timestamp: new Date().toISOString(),
        headers: res.headers,
        labels: res.labels,
        sourceHeaders: res.sourceHeaders,
        unmappedHeaders: res.unmappedHeaders,
        sourceHeaderRow: res.sourceHeaderRow,
        sourceNonEmptyRows: res.sourceNonEmptyRows,
        rowsWithoutMappedValues: res.rowsWithoutMappedValues,
        rows: res.rows
      };
    }

    return { success: true, key: key, found: false, timestamp: new Date().toISOString(), headers: [], labels: [], rows: [] };
  }

  // KASUS NORMAL (Tab Tunggal)
  const sh = findSheet_(ss, def.tabs);
  const out = { success: true, key: key, found: !!sh, timestamp: new Date().toISOString(), headers: [], labels: [], rows: [] };
  if (!sh) return out;

  const defaultEntity = (key === 'manpowerInternal') ? 'Organik MDKA' : (key === 'manpowerMitra' ? 'Labour Supply' : '');
  const res = readSingleSheetValues_(sh, def, tz, defaultEntity);
  if (!res) { out.tab = sh.getName(); out.importPending = isImportLoading_(sh); return out; }

  // Gunakan kolom entity (kolom K / Status kedua) bila tersedia; fallback ke kategori tab sumber bila kosong.
  if (key === 'manpowerInternal' || key === 'manpowerMitra') {
    const eIdx = res.headers.indexOf('entity');
    const targetEntity = (key === 'manpowerInternal') ? 'Organik MDKA' : 'Labour Supply';
    if (eIdx !== -1) {
      res.rows.forEach(function(r) {
        r[eIdx] = normalizeManpowerEntity_(r[eIdx], targetEntity);
      });
    }
  }

  // Deduplikasi baris persis untuk trainingRealization (panggilan non-paged)
  let outRows = res.rows;
  let removedDuplicates = 0;
  if (key === 'trainingRealization') {
    const ded = dedupeExactRows_(outRows);
    outRows = ded.rows;
    removedDuplicates = ded.removed;
  }

  out.tab = sh.getName();
  out.headers = res.headers;
  out.labels = res.labels;
  out.sourceHeaders = res.sourceHeaders;
  out.unmappedHeaders = res.unmappedHeaders;
  out.sourceHeaderRow = res.sourceHeaderRow;
  out.sourceNonEmptyRows = res.sourceNonEmptyRows;
  out.rowsWithoutMappedValues = res.rowsWithoutMappedValues;
  out.rows = outRows;
  if (removedDuplicates) out.dedupedRows = removedDuplicates;
  out.importPending = (outRows.length === 0 && isImportLoading_(sh));
  return out;
}

// =========================================================================
// PARSER SATU TAB DENGAN FIELD MAPPING
// =========================================================================
// Tab berisi IMPORTRANGE/QUERY bisa berstatus "Loading..." atau baru berisi 1 baris.
function isImportLoading_(sh) {
  const lr = sh.getLastRow(), lc = sh.getLastColumn();
  if (lr < 1 || lc < 1) return false;
  const a1 = String(sh.getRange(1, 1).getDisplayValue() || '').trim();
  if (/^(loading|memuat)/i.test(a1)) return true;
  if (lr <= 1) {
    const f = String(sh.getRange(1, 1).getFormula() || '');
    if (/IMPORTRANGE|QUERY/i.test(f)) return true;
  }
  return false;
}
// Anggaran tunggu GLOBAL per permintaan (bukan per tab) agar pemuatan tidak berlarut-larut.
let IMPORT_WAIT_LEFT_MS = 5000;
function waitForImport_(sh) {
  while (IMPORT_WAIT_LEFT_MS > 0 && isImportLoading_(sh)) {
    SpreadsheetApp.flush();
    Utilities.sleep(1500);
    IMPORT_WAIT_LEFT_MS -= 1500;
  }
}

function buildHeaderMeta_(sampleRows, def, defaultEntity) {
  let headerOffset = 0;
  // Cari baris header sebenarnya (maks. 8 baris pertama) dengan skor kecocokan alias
  if (!def.raw) {
    const known = {};
    Object.keys(def.fields).forEach(function (c) {
      known[norm_(c)] = 1; def.fields[c].forEach(function (a) { known[norm_(a)] = 1; });
    });
    let bestRow = 0, bestScore = -1;
    const scanLen = Math.min(8, sampleRows.length);
    for (let r = 0; r < scanLen; r++) {
      let sc = 0; sampleRows[r].forEach(function (c) { if (known[norm_(c)]) sc++; });
      if (sc > bestScore) { bestScore = sc; bestRow = r; }
    }
    if (bestRow > 0 && bestScore > 0) headerOffset = bestRow;
  }

  const rawHeaders = sampleRows[headerOffset].map(function (h) { return String(h == null ? '' : h); });
  const headerless = !!def.raw && rawHeaders.every(function (h) { return !h.trim(); });
  const colMap = []; // [{idx, name, label}]
  const used = {};

  if (def.raw) {
    rawHeaders.forEach(function (h, idx) {
      const label = (!headerless && h.trim()) ? h.trim() : 'Kolom ' + colLetter_(idx);
      let name = camel_(label) || ('col' + (idx + 1));
      while (used[name]) name += '_' + (idx + 1);
      used[name] = true;
      colMap.push({ idx: idx, name: name, label: label });
    });
  } else {
    // Alias ambigu (mis. "Status" ada di >1 field) diputuskan di pass ke-2:
    // field yang sudah terisi kolom lain (mis. "Manpower Status") tidak dipakai lagi.
    const cand = {};   // norm(header) -> [field,...]
    Object.keys(def.fields).forEach(function (camel) {
      [camel].concat(def.fields[camel]).forEach(function (raw) {
        const n = norm_(raw);
        cand[n] = cand[n] || [];
        if (cand[n].indexOf(camel) === -1) cand[n].push(camel);
      });
    });
    const pending = [];
    rawHeaders.forEach(function (h, idx) {
      const nh = norm_(h);
      const c = cand[nh];
      if (!c) return;
      if (c.length === 1) {
        if (!used[c[0]]) {
          used[c[0]] = true;
          colMap.push({ idx: idx, name: c[0], label: h.trim() });
        } else if (c[0] === 'status' && nh === 'status' && def.fields.entity && !used['entity']) {
          // Kolom "Status" ganda (mis. kolom K di manpower): petakan kemunculan ke-2 ke field entity
          used['entity'] = true;
          colMap.push({ idx: idx, name: 'entity', label: h.trim() });
        }
      } else {
        pending.push({ idx: idx, h: h, c: c });
      }
    });
    pending.forEach(function (x) {
      for (let i = x.c.length - 1; i >= 0; i--) {   // utamakan field yang didefinisikan terakhir (perilaku lama)
        if (!used[x.c[i]]) { used[x.c[i]] = true; colMap.push({ idx: x.idx, name: x.c[i], label: x.h.trim() }); break; }
      }
    });
    colMap.sort(function (a, b) { return a.idx - b.idx; });
  }

  const hasEntityCol = !def.raw && (used['entity'] !== undefined);
  const appendEntity = !def.raw && !hasEntityCol && !!defaultEntity;
  const outHeaders = colMap.map(function (c) { return c.name; });
  const outLabels = colMap.map(function (c) { return c.label; });
  if (appendEntity) {
    outHeaders.push('entity');
    outLabels.push('Entity');
  }
  const mappedColumns = {};
  colMap.forEach(function (column) { mappedColumns[column.idx] = true; });

  return {
    headerOffset: headerOffset,
    headerRow: headerOffset + 1,
    headerless: headerless,
    rawHeaders: rawHeaders,
    colMap: colMap,
    hasEntityCol: hasEntityCol,
    appendEntity: appendEntity,
    outHeaders: outHeaders,
    outLabels: outLabels,
    mappedColumns: mappedColumns
  };
}

function buildSourceHeaderReport_(rawHeaders, mappedColumns, sourceColumnHasData) {
  const sourceHeaderEntries = rawHeaders.map(function (header, idx) {
    const name = header.trim() || (sourceColumnHasData && sourceColumnHasData[idx] ? '(tanpa judul)' : '');
    return { index: idx, column: colLetter_(idx), name: name };
  }).filter(function (header) { return header.name; });
  const sourceHeaders = sourceHeaderEntries.map(function (header) {
    return { column: header.column, name: header.name };
  });
  const unmappedHeaders = sourceHeaderEntries.filter(function (header) {
    return !mappedColumns[header.index];
  }).map(function (header) {
    return { column: header.column, name: header.name };
  });
  return { sourceHeaders: sourceHeaders, unmappedHeaders: unmappedHeaders };
}

function parseDataRows_(values, startRow, meta, def, tz, defaultEntity, forceEntity) {
  const rawHeaders = meta.rawHeaders;
  const rawLen = rawHeaders.length;
  const colMap = meta.colMap;
  const mapLen = colMap.length;
  const mapPos = new Array(rawLen);
  for (let c = 0; c < rawLen; c++) mapPos[c] = -1;
  for (let c = 0; c < mapLen; c++) mapPos[colMap[c].idx] = c;

  let eIdx = -1;
  if (meta.hasEntityCol && (defaultEntity || forceEntity)) {
    for (let c = 0; c < mapLen; c++) {
      if (colMap[c].name === 'entity') { eIdx = c; break; }
    }
  }
  const appendEntity = meta.appendEntity;
  const appendedVal = forceEntity || defaultEntity || '';
  const recLen = appendEntity ? mapLen + 1 : mapLen;
  const fmtDate = makeDateFormatter_(tz);

  const rows = [];
  const hasVal = new Array(mapLen).fill(false);
  const sourceColumnHasData = new Array(rawLen).fill(false);
  let nonEmptySourceRows = 0;
  let rowsWithoutMappedValues = 0;
  let lastNonEmptyRowIdx = startRow - 1;

  for (let r = startRow; r < values.length; r++) {
    const row = values[r];
    let rawHas = false;
    let has = false;
    const rec = new Array(recLen);
    for (let c = 0; c < mapLen; c++) rec[c] = '';

    for (let c = 0; c < rawLen; c++) {
      const rawVal = row[c];
      if (rawVal === '' || rawVal === null || rawVal === undefined) continue;
      const v = clean_(rawVal, fmtDate);
      if (v !== '') {
        rawHas = true;
        sourceColumnHasData[c] = true;
        const mPos = mapPos[c];
        if (mPos !== -1) {
          rec[mPos] = v;
          has = true;
          hasVal[mPos] = true;
        }
      }
    }

    if (rawHas) {
      nonEmptySourceRows++;
      lastNonEmptyRowIdx = r;
    }

    if (has) {
      if (eIdx !== -1) {
        if (forceEntity) rec[eIdx] = forceEntity;
        else rec[eIdx] = normalizeManpowerEntity_(rec[eIdx], defaultEntity);
      } else if (appendEntity) {
        rec[mapLen] = appendedVal;
      }
      rows.push(rec);
    } else if (rawHas) {
      rowsWithoutMappedValues++;
    }
  }

  let outHeaders = meta.outHeaders;
  let outLabels = meta.outLabels;
  let outRows = rows;

  if (def.raw) {
    const keep = [];
    for (let i = 0; i < mapLen; i++) { if (hasVal[i]) keep.push(i); }
    outHeaders = keep.map(function (i) { return colMap[i].name; });
    outLabels = keep.map(function (i) { return colMap[i].label; });
    if (keep.length !== mapLen) {
      outRows = rows.map(function (rec) { return keep.map(function (i) { return rec[i]; }); });
    }
  }

  const headerRep = buildSourceHeaderReport_(rawHeaders, meta.mappedColumns, sourceColumnHasData);
  const trailingEmptyRows = Math.max(0, (values.length - 1) - lastNonEmptyRowIdx);

  return {
    headers: outHeaders,
    labels: outLabels,
    rows: outRows,
    sourceHeaders: headerRep.sourceHeaders,
    unmappedHeaders: headerRep.unmappedHeaders,
    sourceHeaderRow: meta.headerRow,
    sourceNonEmptyRows: nonEmptySourceRows,
    rowsWithoutMappedValues: rowsWithoutMappedValues,
    trailingEmptyRows: trailingEmptyRows
  };
}

// Pembaca potongan fisik baris (offset/limit) tanpa membaca seluruh sheet
function readSheetRange_(ss, key, offset, limit) {
  const def = SCHEMA[key];
  const tz = Session.getScriptTimeZone();
  const sh = findSheet_(ss, def.tabs);
  const safeOffset = Math.max(0, offset || 0);
  if (!sh) {
    return {
      success: true, key: key, found: false, timestamp: new Date().toISOString(),
      headers: [], labels: [], rows: [], paged: true,
      total: 0, offset: safeOffset, limit: 0, nextOffset: safeOffset, hasMore: false,
      physicalRows: 0, trailingEmptyRows: 0
    };
  }

  waitForImport_(sh);
  const lastRow = sh.getLastRow();
  const lastCol = sh.getLastColumn();
  if (lastRow < 2 || lastCol < 1) {
    return {
      success: true, key: key, found: true, tab: sh.getName(), timestamp: new Date().toISOString(),
      headers: [], labels: [], rows: [], importPending: isImportLoading_(sh), paged: true,
      total: 0, offset: safeOffset, limit: 0, nextOffset: safeOffset, hasMore: false,
      physicalRows: 0, trailingEmptyRows: 0
    };
  }

  const defaultEntity = (key === 'manpowerInternal') ? 'Organik MDKA' : (key === 'manpowerMitra' ? 'Labour Supply' : '');
  const forceEntity = '';
  const sampleLen = Math.min(8, lastRow);
  const headerSample = sh.getRange(1, 1, sampleLen, lastCol).getValues();
  const meta = buildHeaderMeta_(headerSample, def, defaultEntity);

  const dataStartRow = meta.headerRow + 1; // 1-based
  const physicalTotal = Math.max(0, lastRow - meta.headerRow);
  const remaining = Math.max(0, physicalTotal - safeOffset);
  const sliceLen = (limit > 0) ? Math.min(limit, remaining) : remaining;

  if (sliceLen <= 0) {
    const headerRep = buildSourceHeaderReport_(meta.rawHeaders, meta.mappedColumns, null);
    return {
      success: true, key: key, found: true, tab: sh.getName(), timestamp: new Date().toISOString(),
      headers: meta.outHeaders, labels: meta.outLabels,
      sourceHeaders: headerRep.sourceHeaders, unmappedHeaders: headerRep.unmappedHeaders,
      sourceHeaderRow: meta.headerRow, sourceNonEmptyRows: 0, rowsWithoutMappedValues: 0,
      importPending: false, paged: true,
      total: physicalTotal, offset: safeOffset, limit: 0, nextOffset: safeOffset, hasMore: false,
      physicalRows: 0, trailingEmptyRows: 0, rows: []
    };
  }

  const sliceValues = sh.getRange(dataStartRow + safeOffset, 1, sliceLen, lastCol).getValues();
  const res = parseDataRows_(sliceValues, 0, meta, def, tz, defaultEntity, forceEntity);
  const nextOffset = safeOffset + sliceLen;

  return {
    success: true,
    key: key,
    found: true,
    tab: sh.getName(),
    timestamp: new Date().toISOString(),
    headers: res.headers,
    labels: res.labels,
    sourceHeaders: res.sourceHeaders,
    unmappedHeaders: res.unmappedHeaders,
    sourceHeaderRow: res.sourceHeaderRow,
    sourceNonEmptyRows: res.sourceNonEmptyRows,
    rowsWithoutMappedValues: res.rowsWithoutMappedValues,
    importPending: (safeOffset === 0 && res.rows.length === 0 && isImportLoading_(sh)),
    paged: true,
    total: physicalTotal,
    offset: safeOffset,
    limit: sliceLen,
    nextOffset: nextOffset,
    hasMore: nextOffset < physicalTotal,
    physicalRows: sliceLen,
    trailingEmptyRows: res.trailingEmptyRows,
    rows: res.rows
  };
}

function readSingleSheetValues_(sh, def, tz, defaultEntity) {
  if (!sh) return null;
  waitForImport_(sh);
  const lastRow = sh.getLastRow();
  const lastCol = sh.getLastColumn();
  if (lastRow < 1 || lastCol < 1) return null;
  if (!def.raw && lastRow < 2) return null;

  const values = sh.getRange(1, 1, lastRow, lastCol).getValues();
  const meta = buildHeaderMeta_(values, def, defaultEntity);
  const startRow = meta.headerless ? meta.headerOffset : (meta.headerOffset + 1);
  return parseDataRows_(values, startRow, meta, def, tz, defaultEntity, '');
}

// =========================================================================
// PENGGABUNG PAYLOAD DUA TAB MANPOWER (Internal + Mitra) DENGAN DEDUPLIKASI
// =========================================================================
function combineManpowerPayloads_(p1, p2, key) {
  const h1 = p1 ? p1.headers : [];
  const h2 = p2 ? p2.headers : [];
  const l1 = p1 ? p1.labels : [];
  const l2 = p2 ? p2.labels : [];

  const unionHeaders = [];
  const unionLabels = [];

  function addHeaders(h, l) {
    for (let i = 0; i < h.length; i++) {
      if (unionHeaders.indexOf(h[i]) === -1) {
        unionHeaders.push(h[i]);
        unionLabels.push(l[i] || h[i]);
      }
    }
  }
  addHeaders(h1, l1);
  addHeaders(h2, l2);

  if (unionHeaders.indexOf('entity') === -1) {
    unionHeaders.push('entity');
    unionLabels.push('Entity');
  }

  const combinedRows = [];
  const seenIds = Object.create(null);
  const idIdx = unionHeaders.indexOf('employeeId');
  const nameIdx = unionHeaders.indexOf('employeeName');
  const eIdx = unionHeaders.indexOf('entity');

  function appendPayload(p, fallbackEntity) {
    if (!p || !p.rows || !p.rows.length) return;
    const pHeaders = p.headers;

    for (let r = 0; r < p.rows.length; r++) {
      const src = p.rows[r];
      const target = new Array(unionHeaders.length);

      for (let c = 0; c < unionHeaders.length; c++) {
        const uName = unionHeaders[c];
        const sIdx = pHeaders.indexOf(uName);
        target[c] = sIdx !== -1 ? src[sIdx] : '';
      }

      if (eIdx !== -1) {
        target[eIdx] = normalizeManpowerEntity_(target[eIdx], fallbackEntity);
      }

      if (idIdx !== -1) {
        const empId = String(target[idIdx] || '').trim().toUpperCase();
        const isGeneric = !empId || GENERIC_IDS_.indexOf(empId) !== -1;
        if (!isGeneric) {
          const empNameNorm = nameIdx !== -1 ? normNameKey_(target[nameIdx]) : '';
          const entityVal = eIdx !== -1 ? target[eIdx] : fallbackEntity;
          // Gabungkan hanya jika ID valid DAN nama sama (ID sama dengan nama berbeda tetap dipisah).
          const sourceIdentity = entityVal + '|' + empId + '|' + empNameNorm;
          if (seenIds[sourceIdentity] !== undefined) {
            const existing = combinedRows[seenIds[sourceIdentity]];
            for (let c = 0; c < unionHeaders.length; c++) {
              if ((existing[c] == null || existing[c] === '') && target[c] != null && target[c] !== '') {
                existing[c] = target[c];
              }
            }
            continue;
          }
          seenIds[sourceIdentity] = combinedRows.length;
        }
      }

      combinedRows.push(target);
    }
  }

  appendPayload(p1, 'Organik MDKA');
  appendPayload(p2, 'Labour Supply');

  const tabNames = [];
  if (p1 && p1.rows.length) tabNames.push('manpower_internal (' + p1.rows.length + ')');
  if (p2 && p2.rows.length) tabNames.push('manpower_mitra (' + p2.rows.length + ')');

  return {
    success: true,
    key: key,
    found: combinedRows.length > 0,
    tab: tabNames.length ? tabNames.join(' + ') : 'manpower_internal + manpower_mitra',
    timestamp: new Date().toISOString(),
    headers: unionHeaders,
    labels: unionLabels,
    rows: combinedRows
  };
}

// =========================================================================
// UTILITAS
// =========================================================================
function findSheet_(ss, names) {
  const all = ss.getSheets();
  const wanted = names.map(norm_);
  for (let i = 0; i < all.length; i++) {
    if (wanted.indexOf(norm_(all[i].getName())) !== -1) return all[i];
  }
  return null;
}

function camel_(s) {
  const w = String(s == null ? '' : s).replace(/[^A-Za-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (!w.length) return '';
  return w.map(function (x, i) { return i === 0 ? x.charAt(0).toLowerCase() + x.slice(1) : x.charAt(0).toUpperCase() + x.slice(1); }).join('');
}

function colLetter_(i) {
  let s = '';
  i++;
  while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
  return s;
}

function norm_(s) {
  return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseTzOffsetMinutes_(z) {
  const m = String(z || '').match(/^([+-])(\d{2})(\d{2})$/);
  if (!m) return null;
  const sign = m[1] === '-' ? -1 : 1;
  return sign * (parseInt(m[2], 10) * 60 + parseInt(m[3], 10));
}

// Formatter tanggal JS murni (menghindari ribuan panggilan Utilities.formatDate di dalam loop)
function makeDateFormatter_(tz) {
  const cache = Object.create(null);
  let cacheSize = 0;
  let fixedOffsetMs = null;
  try {
    const offJan = parseTzOffsetMinutes_(Utilities.formatDate(new Date(Date.UTC(2026, 0, 15, 12, 0, 0)), tz, 'Z'));
    const offJul = parseTzOffsetMinutes_(Utilities.formatDate(new Date(Date.UTC(2026, 6, 15, 12, 0, 0)), tz, 'Z'));
    if (offJan !== null && offJan === offJul) fixedOffsetMs = offJan * 60000;
  } catch (e) { /* fallback ke Utilities.formatDate jika gagal membaca offset */ }

  return function formatDateFast_(d) {
    const t = d.getTime();
    if (isNaN(t)) return '';
    const hit = cache[t];
    if (hit !== undefined) return hit;
    let out;
    if (fixedOffsetMs !== null) {
      const s = new Date(t + fixedOffsetMs);
      const y = s.getUTCFullYear();
      if (y < 1950) {
        out = '';
      } else {
        const mo = s.getUTCMonth() + 1;
        const dy = s.getUTCDate();
        out = y + '-' + (mo < 10 ? '0' + mo : mo) + '-' + (dy < 10 ? '0' + dy : dy);
      }
    } else {
      if (d.getFullYear() < 1950) out = '';
      else out = Utilities.formatDate(d, tz, 'yyyy-MM-dd');
    }
    if (cacheSize < 8000) { cache[t] = out; cacheSize++; }
    return out;
  };
}

function clean_(v, tzOrFmt) {
  if (v === null || v === undefined || v === '') return '';
  if (v instanceof Date) {
    if (typeof tzOrFmt === 'function') return tzOrFmt(v);
    if (isNaN(v.getTime()) || v.getFullYear() < 1950) return '';
    return Utilities.formatDate(v, tzOrFmt, 'yyyy-MM-dd');
  }
  if (typeof v === 'string') {
    // rapikan spasi ganda, spasi tak terlihat (NBSP, zero-width)
    const t = v.replace(/[\u00A0\u200B\uFEFF]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    if (/^#(N\/A|REF!|VALUE!|DIV\/0!|NAME\?|NUM!|NULL!|ERROR!)/i.test(t)) return '';
    // tanggal teks dd-MM-yyyy / dd/MM/yyyy / dd.MM.yyyy -> yyyy-MM-dd
    const m = t.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/);
    if (m) {
      const d = +m[1], mo = +m[2], y = +m[3];
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        return y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2);
      }
    }
    return t;
  }
  return v;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}