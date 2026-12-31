/**
 * Sistem Rekod Penggunaan Peralatan PSS - pelayan (Google Apps Script)
 *
 * Pasang: tampal kod ini, jalankan sediakanSistem() sekali, kemudian terapkan versi baharu.
 * Capaian admin dan PPD diurus dalam tab "AksesSistem". GPM dikenal pasti melalui
 * lajur "E-MEL DELIMA GPM" atau "ID DELIMA SEKOLAH" dalam tab "SenaraiSekolah".
 */
const SPREADSHEET_ID = 'ISI_ID_GOOGLE_SHEET';
const TAB_REKOD = 'RekodPenggunaan';
const TAB_SEKOLAH = 'SenaraiSekolah';
const TAB_AKSES = 'AksesSistem';
const TAB_AUDIT = 'LogAudit';
const LAJUR_ID = 'ID Rekod';

// false: log masuk dengan e-mel berdaftar sahaja. true: kod 6 digit dihantar ke e-mel dahulu (lebih selamat).
const GUNA_KOD_EMEL = false;
const MAKS_LOG_MASUK_SEJAM = 30; // bagi setiap e-mel, apabila GUNA_KOD_EMEL = false

const TEMPOH_SESI = 21600;       // 6 jam (had maksimum CacheService)
const TEMPOH_KOD = 600;          // 10 minit
const MAKS_CUBAAN_KOD = 5;       // cubaan bagi setiap kod
const MAKS_KOD_SEJAM = 5;        // kod bagi setiap e-mel dalam sejam
const MAKS_REKOD_10_MINIT = 40;  // rekod borang terbuka bagi setiap sekolah

const PERALATAN = [
  '65" 4K UHD SMART TV WITH STAND',
  'GREEN SCREEN 2M X 2M',
  'LAMINATING MACHINE A3',
  'LED LIGHT WITH STAND',
  'MICROFON CLIP WIRELESS'
];
const BULAN = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos',
  'September', 'Oktober', 'November', 'Disember'];

// ---------------------------------------------------------------- Persediaan

/** Jalankan sekali daripada editor Apps Script. Selamat dijalankan semula. */
function sediakanSistem() {
  const ss = buku_();

  let akses = ss.getSheetByName(TAB_AKSES);
  if (!akses) {
    akses = ss.insertSheet(TAB_AKSES);
    akses.getRange(1, 1, 1, 3).setValues([['E-mel', 'Peranan', 'Daerah']]);
    akses.setFrozenRows(1);
  }
  const pemilik = kecil_(Session.getEffectiveUser().getEmail());
  if (pemilik && !baca_(TAB_AKSES).baris.some(b => kecil_(b['e-mel']) === pemilik)) {
    akses.appendRow([pemilik, 'admin', '']);
  }

  if (!ss.getSheetByName(TAB_AUDIT)) {
    const audit = ss.insertSheet(TAB_AUDIT);
    audit.getRange(1, 1, 1, 5).setValues([['Masa', 'E-mel', 'Tindakan', LAJUR_ID, 'Data Asal']]);
    audit.setFrozenRows(1);
    audit.hideSheet();
  }

  denganKunci_(lengkapkanId_);
  Logger.log('Sistem sedia. Admin: %s. Baki kuota e-mel hari ini: %s',
    pemilik, MailApp.getRemainingDailyQuota());
}

// ---------------------------------------------------------------- Pintu masuk

/** Awam: senarai sekolah sahaja. Rekod tidak sekali-kali dihantar melalui GET. */
function doGet() {
  try {
    return json_({ status: 'success', schoolMap: petaSekolah_() });
  } catch (e) {
    console.error(e);
    return json_({ status: 'error', message: 'Ralat pelayan. Sila cuba lagi.' });
  }
}

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    switch (d.action) {
      case 'minta_kod': return json_(mintaKod_(d));
      case 'sahkan_kod': return json_(sahkanKod_(d));
      case 'logout': return json_(logKeluar_(d));
      case 'fetch': return json_(ambilRekod_(d));
      case 'insert': return json_(tambahRekod_(d));
      case 'update': return json_(kemasKiniRekod_(d));
      case 'delete': return json_(padamRekod_(d));
      default: throw ralat_('Tindakan tidak sah.');
    }
  } catch (err) {
    if (err.untukPengguna) return json_({ status: 'error', code: err.kod, message: err.message });
    console.error(err);
    return json_({ status: 'error', message: 'Ralat pelayan. Sila cuba lagi.' });
  }
}

// ---------------------------------------------------------------- Log masuk

function mintaKod_(d) {
  const emel = kecil_(d.emel);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emel) || emel.length > 120) throw ralat_('Alamat e-mel tidak sah.');

  if (!GUNA_KOD_EMEL) return masukTerus_(emel);

  const cabaran = Utilities.getUuid();
  const jawapan = { status: 'success', cabaran: cabaran };
  // Jawapan sama diberi kepada e-mel yang tidak berdaftar supaya senarai pengguna tidak dapat diteka
  denganKunci_(() => {
    if (!hadKadar_('kod:' + cincang_(emel), MAKS_KOD_SEJAM, 3600)) {
      throw ralat_('Terlalu banyak permintaan kod. Cuba lagi selepas satu jam.');
    }
  });
  if (!cariPengguna_(emel)) return jawapan;

  const kod = String(parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 12), 16) % 1000000).padStart(6, '0');
  CacheService.getScriptCache().put('cabaran:' + cabaran,
    JSON.stringify({ emel: emel, kod: cincang_(cabaran + kod), cubaan: 0, tamat: Date.now() + TEMPOH_KOD * 1000 }), TEMPOH_KOD);
  MailApp.sendEmail({
    to: emel,
    subject: 'Kod log masuk Rekod Penggunaan Peralatan PSS',
    body: 'Kod log masuk anda ialah ' + kod + '.\n\n' +
      'Kod ini sah selama 10 minit. Jangan kongsikan kod ini dengan sesiapa.\n' +
      'Abaikan e-mel ini jika anda tidak meminta kod.',
    name: 'Rekod Peralatan PSS'
  });
  return jawapan;
}

/** Log masuk tanpa kod. Setiap log masuk dicatat dalam LogAudit. */
function masukTerus_(emel) {
  const pengguna = denganKunci_(() => {
    if (!hadKadar_('masuk:' + cincang_(emel), MAKS_LOG_MASUK_SEJAM, 3600)) {
      throw ralat_('Terlalu banyak cubaan log masuk. Cuba lagi selepas satu jam.');
    }
    const p = cariPengguna_(emel);
    if (!p) throw ralat_('E-mel ini tidak berdaftar. Semak ejaan atau hubungi admin.');
    audit_(emel, 'LOG MASUK', { 'id rekod': '' });
    return p;
  });
  return bukaSesi_(emel, pengguna);
}

function sahkanKod_(d) {
  const cache = CacheService.getScriptCache();
  const kunci = 'cabaran:' + String(d.cabaran || '').slice(0, 60);
  const emel = denganKunci_(() => {
    const c = JSON.parse(cache.get(kunci) || 'null');
    const baki = c ? Math.floor((c.tamat - Date.now()) / 1000) : 0;
    if (baki <= 0 || c.cubaan >= MAKS_CUBAAN_KOD) throw ralat_('Kod salah atau telah tamat tempoh. Minta kod baharu.');
    if (cincang_(d.cabaran + String(d.kod || '').trim()) !== c.kod) {
      c.cubaan++;
      cache.put(kunci, JSON.stringify(c), baki);
      throw ralat_('Kod salah atau telah tamat tempoh. Semak semula atau minta kod baharu.');
    }
    cache.remove(kunci); // sekali guna
    return c.emel;
  });

  const pengguna = cariPengguna_(emel);
  if (!pengguna) throw ralat_('Akaun tidak lagi mempunyai kebenaran.');
  return bukaSesi_(emel, pengguna);
}

function bukaSesi_(emel, pengguna) {
  const token = Utilities.getUuid() + Utilities.getUuid();
  CacheService.getScriptCache().put('sesi:' + cincang_(token), emel, TEMPOH_SESI);
  return { status: 'success', token: token, user: pengguna };
}

function logKeluar_(d) {
  CacheService.getScriptCache().remove('sesi:' + cincang_(d.token));
  return { status: 'success' };
}

/** Peranan dibaca semula daripada Sheet setiap kali, jadi pembatalan capaian berkuat kuasa serta-merta. */
function wajibLogMasuk_(d) {
  const emel = d.token && CacheService.getScriptCache().get('sesi:' + cincang_(d.token));
  const pengguna = emel && cariPengguna_(emel);
  if (!pengguna) throw ralat_('Sesi tamat. Sila log masuk semula.', 'UNAUTHORIZED');
  return { emel: emel, role: pengguna.role, daerah: pengguna.daerah, sekolah: pengguna.sekolah };
}

function wajibAdmin_(d) {
  const p = wajibLogMasuk_(d);
  if (p.role !== 'admin') throw ralat_('Hanya admin dibenarkan melakukan tindakan ini.');
  return p;
}

function cariPengguna_(emel) {
  const a = baca_(TAB_AKSES).baris.find(b => kecil_(b['e-mel']) === emel);
  if (a) {
    const peranan = kecil_(a['peranan']);
    if (peranan === 'admin') return { role: 'admin', daerah: '', sekolah: '' };
    const daerah = daerahBaku_(a['daerah']);
    if (peranan === 'ppd' && daerah) return { role: 'ppd', daerah: daerah, sekolah: 'PPD ' + daerah };
    return null;
  }
  const s = baca_(TAB_SEKOLAH).baris.find(b =>
    b['nama sekolah'] && (kecil_(b['e-mel delima gpm']) === emel || kecil_(b['id delima sekolah']) === emel));
  return s ? { role: 'gpm', daerah: daerahBaku_(s['ppd']), sekolah: String(s['nama sekolah']).trim() } : null;
}

// ---------------------------------------------------------------- Rekod

function ambilRekod_(d) {
  const p = wajibLogMasuk_(d);
  if (baca_(TAB_REKOD).baris.some(b => adaIsi_(b) && !b[kecil_(LAJUR_ID)])) denganKunci_(lengkapkanId_);

  const daerahSekolah = daerahMengikutSekolah_();
  let rekod = baca_(TAB_REKOD).baris.filter(adaIsi_).map(b => {
    const sekolah = String(b['sekolah']).trim();
    return {
      rowId: b[kecil_(LAJUR_ID)],
      createdAt: b['timestamp'],
      // Sesetengah rekod lama menyimpan kod sekolah dalam lajur Daerah; guna daerah sebenar sekolah
      daerah: daerahSekolah[baku_(sekolah)] || b['daerah'],
      sekolah: sekolah,
      tarikh: b['tarikh'],
      bulan: b['bulan'],
      masa: /^\d:/.test(b['masa']) ? '0' + b['masa'] : b['masa'],
      peralatan: b['peralatan'],
      namaGuru: b['nama guru'],
      tujuan: b['tujuan'],
      catatan: b['catatan']
    };
  });
  if (p.role === 'gpm') rekod = rekod.filter(r => baku_(r.sekolah) === baku_(p.sekolah));
  if (p.role === 'ppd') rekod = rekod.filter(r => baku_(r.daerah) === baku_(p.daerah));

  const peta = petaSekolah_();
  const senarai = p.role === 'admin' ? [].concat.apply([], Object.keys(peta).map(k => peta[k])) : [];
  return { status: 'success', data: rekod, masterSchoolList: senarai };
}

/** Borang terbuka (termasuk kod QR) tidak memerlukan log masuk. */
function tambahRekod_(d) {
  const p = d.token ? wajibLogMasuk_(d) : null;
  const r = sahkanRekod_(d);
  if (p) semakSkop_(p, r);
  denganKunci_(() => {
    if (!p && !hadKadar_('borang:' + cincang_(r['sekolah']), MAKS_REKOD_10_MINIT, 600)) {
      throw ralat_('Terlalu banyak rekod dihantar bagi sekolah ini. Cuba lagi selepas 10 minit.');
    }
    const t = baca_(TAB_REKOD);
    r['timestamp'] = new Date();
    r[kecil_(LAJUR_ID)] = Utilities.getUuid();
    tulis_(t, t.helaian.getLastRow() + 1, r);
  });
  return { status: 'success' };
}

function kemasKiniRekod_(d) {
  const p = wajibAdmin_(d);
  const r = sahkanRekod_(d);
  denganKunci_(() => {
    const t = baca_(TAB_REKOD);
    const asal = cariRekod_(t, d.rowId);
    audit_(p.emel, 'KEMASKINI', asal);
    tulis_(t, asal._baris, r);
  });
  return { status: 'success' };
}

function padamRekod_(d) {
  const p = wajibAdmin_(d);
  denganKunci_(() => {
    const t = baca_(TAB_REKOD);
    const asal = cariRekod_(t, d.rowId);
    audit_(p.emel, 'PADAM', asal); // data asal disimpan supaya boleh dipulihkan
    t.helaian.deleteRow(asal._baris);
  });
  return { status: 'success' };
}

function cariRekod_(t, id) {
  const r = id && t.baris.find(b => b[kecil_(LAJUR_ID)] === String(id));
  if (!r) throw ralat_('Rekod tidak dijumpai. Muat semula halaman dan cuba lagi.');
  return r;
}

function semakSkop_(p, r) {
  if (p.role === 'gpm' && baku_(r['sekolah']) !== baku_(p.sekolah)) throw ralat_('Anda hanya boleh merekod untuk sekolah anda.');
  if (p.role === 'ppd' && baku_(r['daerah']) !== baku_(p.daerah)) throw ralat_('Anda hanya boleh merekod untuk daerah anda.');
}

/** Jangan percaya apa-apa yang dihantar oleh pelayar. */
function sahkanRekod_(d) {
  const peta = petaSekolah_();
  let daerah, sekolah;
  Object.keys(peta).forEach(k => peta[k].forEach(s => {
    if (baku_(s) === baku_(d.sekolah)) { daerah = k; sekolah = s; }
  }));
  if (!sekolah) throw ralat_('Sekolah tiada dalam senarai.');

  const tarikh = String(d.tarikh || '');
  const m = /^(20\d\d)-(\d\d)-(\d\d)$/.exec(tarikh);
  const semak = m && new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
  if (!m || semak.toISOString().slice(0, 10) !== tarikh) throw ralat_('Tarikh tidak sah.');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(d.masa || ''))) throw ralat_('Masa tidak sah.');

  const alat = Array.isArray(d.peralatan) ? PERALATAN.filter(a => d.peralatan.indexOf(a) >= 0) : [];
  if (!alat.length || alat.length !== d.peralatan.length) throw ralat_('Pilihan peralatan tidak sah.');

  return {
    'daerah': daerah,
    'sekolah': sekolah,
    'tarikh': tarikh,
    'bulan': BULAN[m[2] - 1],
    'masa': d.masa,
    'peralatan': alat.join(', '),
    'nama guru': teks_(d.namaGuru, 'Nama guru', 120, true),
    'tujuan': teks_(d.tujuan, 'Tujuan', 300, true),
    'catatan': teks_(d.catatan, 'Catatan', 1000, false)
  };
}

function teks_(v, nama, had, wajib) {
  const s = String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim();
  if (wajib && !s) throw ralat_(nama + ' perlu diisi.');
  if (s.length > had) throw ralat_(nama + ' terlalu panjang (maksimum ' + had + ' aksara).');
  return selamat_(s);
}

/** Halang teks daripada menjadi formula dalam Sheet. */
function selamat_(s) {
  return /^[=+\-@']/.test(s) ? "'" + s : s;
}

// ---------------------------------------------------------------- Sekolah

function petaSekolah_() {
  const peta = {};
  baca_(TAB_SEKOLAH).baris.forEach(b => {
    const nama = String(b['nama sekolah'] || '').trim();
    const daerah = baku_(b['ppd']);
    if (!nama || !daerah || nama.charAt(0) === '#') return;
    (peta[daerah] = peta[daerah] || []);
    if (peta[daerah].indexOf(nama) < 0) peta[daerah].push(nama);
  });
  if (!Object.keys(peta).length) throw new Error('Tab ' + TAB_SEKOLAH + ' tiada data sekolah.');
  return peta;
}

function daerahMengikutSekolah_() {
  const peta = petaSekolah_(), hasil = {};
  Object.keys(peta).forEach(k => peta[k].forEach(s => { hasil[baku_(s)] = k; }));
  return hasil;
}

function daerahBaku_(v) {
  return baku_(v).replace(/^PPD /, '');
}

// ---------------------------------------------------------------- Sheet

function buku_() {
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

/** Baca tab mengikut nama pengepala. Jika nama pengepala berulang, lajur pertama digunakan. */
function baca_(nama) {
  const helaian = buku_().getSheetByName(nama);
  if (!helaian) throw new Error('Tab ' + nama + ' tiada. Jalankan sediakanSistem().');
  const data = helaian.getDataRange().getDisplayValues();
  const pengepala = data[0].map(h => kecil_(String(h).replace(/\s+/g, ' ')));
  const baris = data.slice(1).map((nilai, i) => {
    const o = { _baris: i + 2 };
    pengepala.forEach((h, k) => { if (h && !(h in o)) o[h] = nilai[k]; });
    return o;
  });
  return { helaian: helaian, pengepala: pengepala, baris: baris };
}

function tulis_(t, noBaris, r) {
  if (noBaris > t.helaian.getMaxRows()) t.helaian.insertRowsAfter(t.helaian.getMaxRows(), 1);
  const format = { 'timestamp': 'yyyy-mm-dd hh:mm:ss', 'tarikh': 'yyyy-mm-dd', 'masa': 'hh:mm' };
  Object.keys(r).forEach(k => {
    const lajur = t.pengepala.indexOf(k) + 1;
    if (!lajur) throw new Error('Lajur "' + k + '" tiada dalam ' + TAB_REKOD + '. Jalankan sediakanSistem().');
    const sel = t.helaian.getRange(noBaris, lajur);
    if (format[k]) sel.setNumberFormat(format[k]);
    sel.setValue(r[k]);
  });
}

/** Beri ID kekal kepada rekod yang belum mempunyainya, termasuk yang ditaip terus dalam Sheet. */
function lengkapkanId_() {
  let t = baca_(TAB_REKOD);
  if (t.pengepala.indexOf(kecil_(LAJUR_ID)) < 0) {
    const lajurBaharu = t.helaian.getLastColumn() + 1;
    t.helaian.getRange(1, lajurBaharu).setValue(LAJUR_ID);
    t = baca_(TAB_REKOD);
  }
  if (!t.baris.length) return;
  const nilai = t.baris.map(b => [b[kecil_(LAJUR_ID)] || (adaIsi_(b) ? Utilities.getUuid() : '')]);
  t.helaian.getRange(2, t.pengepala.indexOf(kecil_(LAJUR_ID)) + 1, nilai.length, 1).setValues(nilai);
}

function adaIsi_(b) {
  return Boolean(String(b['sekolah'] || '').trim());
}

function audit_(emel, tindakan, asal) {
  const salinan = Object.assign({}, asal);
  delete salinan._baris;
  buku_().getSheetByName(TAB_AUDIT)
    .appendRow([new Date(), selamat_(emel), tindakan, asal[kecil_(LAJUR_ID)], JSON.stringify(salinan)]);
}

// ---------------------------------------------------------------- Utiliti

function denganKunci_(fn) {
  const kunci = LockService.getScriptLock();
  if (!kunci.tryLock(20000)) throw ralat_('Sistem sedang sibuk. Sila cuba lagi.');
  try {
    const hasil = fn();
    SpreadsheetApp.flush();
    return hasil;
  } finally {
    kunci.releaseLock();
  }
}

/** Pembilang dalam tetingkap masa tetap. Mesti dipanggil dalam denganKunci_. */
function hadKadar_(nama, had, saat) {
  const cache = CacheService.getScriptCache();
  const kunci = 'had:' + nama + ':' + Math.floor(Date.now() / 1000 / saat);
  const kiraan = Number(cache.get(kunci) || 0);
  if (kiraan >= had) return false;
  cache.put(kunci, String(kiraan + 1), saat);
  return true;
}

function cincang_(v) {
  return Utilities.base64Encode(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(v), Utilities.Charset.UTF_8));
}

function kecil_(v) { return String(v === undefined || v === null ? '' : v).trim().toLowerCase(); }
function baku_(v) { return String(v === undefined || v === null ? '' : v).trim().replace(/\s+/g, ' ').toUpperCase(); }

function ralat_(mesej, kod) {
  const e = new Error(mesej);
  e.untukPengguna = true;
  e.kod = kod;
  return e;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
