# Penjelasan Fitur Per Anggota Kelompok — NodeCraft.ID

**Proyek**: SACIBIRU — Sistem Informasi Program Studi Rekayasa Perangkat Lunak (RPL) UPI Kampus Cibiru  
**Cakupan Sistem**: Pusat SSO (OIDC/OAuth2), Modul 2 (Sistem Informasi Notulensi Rapat & Arsip U-A-N-G), dan Modul 8 (Dashboard Kinerja & Penugasan SKP Dosen)  
**Mata Kuliah**: RL324 — Kualitas, Verifikasi, dan Validasi Perangkat Lunak (KVV)  
**Kelompok**: Kelompok 2 — **NodeCraft.ID**  
**Referensi Sinkronisasi**: Sheet `02_Cakupan_&_PIC` (`Dokumentasi_Pengujian_KVV_NodeCraftID_v2.1`) & Salinan PPT Canva (`PPT KVVPL - SACIBIRU (NodeCraft.ID)`, Slide 4–8)

> Dokumen ini berfungsi sebagai **pendamping detail** dari poin ringkas di PPT (Slide 4–8). Setiap anggota dapat menggunakannya sebagai bahan penjelasan saat presentasi, panduan rekaman demo YouTube, maupun rujukan penulisan bagian fitur pada laporan/jurnal.

---

## Ringkasan Pembagian Fitur & Domain

| No | Nama Anggota | NIM | Slide PPT | Domain & Fokus Utama |
| :-: | :--- | :---: | :---: | :--- |
| 1 | **Mahesa Syawal A** | `2403372` | Slide 4 | Domain 1 (Core Autentikasi, Pusat SSO, RBAC, Profil & Error Pages) & Domain 3 sisi Kaprodi (Penugasan, Verifikasi & Evaluasi SKP) |
| 2 | **Ihsan Fathin M** | `2401413` | Slide 5 | Domain 5 (Dashboard Kinerja Kaprodi & Dosen, Notifikasi Realtime, Navigasi Responsif, Tema & Guard UI) |
| 3 | **Raihan Fauzi R** | `2403872` | Slide 6 | Domain 2 sisi CRUD/CSV (Master Target SKP & Format Bukti Dinamis) & Domain 3 sisi Dosen (Daftar Tiket & Unggah Bukti) |
| 4 | **Sandy Saputra** | `2401446` | Slide 7 | Domain 2 sisi PDF SKP (Matriks Peran Hasil, Rencana & Evaluasi SKP) & Domain 4 sisi Pra-Rapat & Presensi (SOP Upload Daftar Hadir) |
| 5 | **Zahran Faiz Salman** | `2404754` | Slide 8 | Domain 4 sisi Pasca-Rapat & Arsip (Editor Notulensi Tiptap, Konversi Tindak Lanjut → Tiket, Dokumentasi Foto & Arsip U-A-N-G) |

---

## 1. Mahesa Syawal A (`2403372`) — Slide 4 PPT

**Fokus Utama**: *Pusat SSO (OIDC/OAuth2), RBAC, Profil & Error Pages (Domain 1) + Penugasan, Verifikasi & Evaluasi SKP sisi Kaprodi (Domain 3)*  
**Rute & Endpoint Utama**: `/login`, `/logout`, `/menu`, `/sso-clients`, `/users`, `/profil`, `/.well-known/openid-configuration`, `/tiket`, `/tiket/[id]`, `POST/PATCH /api/tiket`

### Penjelasan Detail Fitur
1. **Core Autentikasi & Pusat SSO (OIDC/OAuth2)**
   - Menyediakan gerbang login terpusat (`/login`) dengan validasi kredensial aman (password ter-hash) dan manajemen sesi berbasis cookie/token yang mencegah akses ulang halaman terproteksi melalui tombol *Back* browser pasca-logout (`Cache-Control: no-store` dan full navigation replace — perbaikan `DEF-21`).
   - Berperan sebagai **Identity Provider (IdP)** standar **OIDC/OAuth2** (`/.well-known/openid-configuration`, penerbitan authorization code, access token, dan refresh token) sehingga 3 modul kelompok lain (*Modul Arsip & Tridharma*, *Portal Magang & MBKM*, dan *Sistem Tugas Akhir*) dapat terhubung dari satu portal `/menu`.
2. **Manajemen Klien SSO, Manajemen Pengguna, Profil & RBAC**
   - Halaman `/sso-clients` untuk mendaftarkan dan mengelola aplikasi klien SSO lintas modul Prodi RPL beserta redirect URI-nya.
   - Halaman `/users` khusus Admin untuk mengelola akun pengguna dan peran (*Admin*, *Kaprodi*, *Dosen*).
   - Halaman `/profil` bersifat *read-only* (hanya-baca) yang menampilkan identitas kepegawaian resmi (Nama, NIP, Email, Jabatan, Pangkat/Golongan), ringkasan hak akses modul, serta preferensi tema dan tombol keluar.
   - Perlindungan **Role-Based Access Control (RBAC)** di level proxy/middleware maupun API endpoint, dilengkapi halaman status terstandar Next.js (`401 Unauthorized`, `403 Forbidden`, `404 Not Found`, dan `500 Error`).
3. **Tiket Penugasan, Verifikasi Bukti & Evaluasi Akhir Tahun SKP (Sisi Kaprodi)**
   - Pembuatan tiket penugasan dosen pada `/tiket` lengkap dengan unggah Surat Tugas, validasi tenggat waktu (menolak tanggal lampau — perbaikan `DEF-24`), serta **guard kuota** agar penugasan tidak melebihi batas kuota master target (`DEF-23`).
   - Verifikasi bukti kinerja per item pada `/tiket/[id]` (Setujui / Tolak dengan catatan revisi wajib saat ditolak).
   - Formulir **Evaluasi Akhir Tahun SKP** pada detail tiket untuk mencatat realisasi kuantitatif, rating hasil kerja (*Di Atas Ekspektasi*, *Sesuai Ekspektasi*, *Di Bawah Ekspektasi*), dan umpan balik berkelanjutan Kaprodi yang otomatis masuk ke ekspor PDF Evaluasi SKP.

### Referensi Pengujian & Rekomendasi Screenshot (Slide 4)
- **Kasus Uji Terkait**: `TC-MAN-01` s.d. `TC-MAN-09`, `TC-MAN-35`, `TC-MAN-36`, `TC-MAN-39`; `TC-E2E-01..04`, `TC-E2E-07..09`; `TC-AUTO-01..04`, `TC-AUTO-07`.
- **Rekomendasi Screenshot (1 slot besar di kanan)**: Halaman **Portal `/menu` SSO** (menampilkan 4 kartu modul Prodi RPL) atau halaman **Detail Tiket `/tiket/[id]` sisi Kaprodi** (memperlihatkan panel Verifikasi Bukti & Evaluasi Akhir Tahun SKP).

---

## 2. Ihsan Fathin M (`2401413`) — Slide 5 PPT

**Fokus Utama**: *Dashboard Kinerja Kaprodi & Dosen, Notifikasi Realtime Pusher, Navigasi Responsif, Tema & Guard UI (Domain 5)*  
**Rute & Endpoint Utama**: `/dashboard`, `/api/dashboard`, `/api/notifikasi`, `/api/uploads`

### Penjelasan Detail Fitur
1. **Dashboard Eksekutif Kaprodi (`/dashboard`)**
   - Menampilkan **4 Kartu Ringkasan Kinerja SKP** berdasarkan kategori indikator resmi (**IKU** Kementerian, **IKK** Universitas, **IKF** Fakultas/Kampus Cibiru, dan **IKP** Prodi RPL) lengkap dengan persentase capaian dan progress bar.
   - Menyajikan grafik **Tren Capaian Bulanan**, **Status Target**, **Gauge Capaian Prodi**, serta daftar **Peringkat Dosen** (*Paling Produktif* dan *Perlu Dipantau*) dengan logika filter akurat sehingga tidak terjadi duplikasi nama antar-kategori (`DEF-11`).
2. **Dashboard Personal Dosen (`/dashboard`)**
   - Menampilkan ringkasan tugas pribadi, progres target tercapai, persentase kehadiran rapat, daftar **Perlu Tindakan** (hanya rapat aktif/mendatang beserta tanggalnya — perbaikan `DEF-22`), dan pemilih periode tahun SKP lengkap dengan penanganan error banner + tombol muat ulang saat kondisi *offline* (`DEF-17`).
3. **Notifikasi Realtime (Pusher)**
   - Integrasi notifikasi *real-time* untuk undangan rapat baru, penugasan tiket, pengunggahan bukti, hingga hasil verifikasi Kaprodi.
   - Dropdown notifikasi dilengkapi penanda belum dibaca (*unread badge*), format waktu relatif yang jelas (`DEF-16`), serta aksi tandai sudah dibaca.
4. **Kualitas Antarmuka, Navigasi Responsif, Tema & Storage Guard**
   - Tata letak responsif (*desktop sidebar* + *mobile drawer* dengan profil tertaut ke `/profil`), dukungan pergantian tema **Terang / Gelap**, konfigurasi TanStack Query tanpa *retry* berulang pada error `4xx` (`DEF-20`), serta validasi aturan unggah berkas di `/api/uploads` termasuk pemblokiran *double-extension* berbahaya seperti `.php.pdf` (`DEF-28`).

### Referensi Pengujian & Rekomendasi Screenshot (Slide 5)
- **Kasus Uji Terkait**: `TC-MAN-10` s.d. `TC-MAN-15`, `TC-MAN-40`; `TC-E2E-05..06`; `TC-AUTO-12..15`.
- **Rekomendasi Screenshot (2 slot lebar di atas)**:
  1. Kiri: **Dashboard Kinerja Kaprodi** (terlihat 4 Kartu SKP, Tren Capaian & Peringkat Dosen).
  2. Kanan: **Dashboard Personal Dosen** atau **Dropdown Notifikasi Realtime** / tampilan Mode Gelap.

---

## 3. Raihan Fauzi R (`2403872`) — Slide 6 PPT

**Fokus Utama**: *Master Target SKP & Import CSV (Domain 2 CRUD/CSV) + Daftar Tiket & Unggah Bukti Dosen (Domain 3 Dosen)*  
**Rute & Endpoint Utama**: `/target`, `/api/target`, `/tiket`, `/tiket/[id]`

### Penjelasan Detail Fitur
1. **Pengelolaan Master Target SKP (`/target`)**
   - Fitur CRUD lengkap bagi Kaprodi untuk mengelola indikator kinerja tahunan berdasarkan kategori **IKU, IKK, IKF, dan IKP**, kode target, kuantitas target, satuan capaian, serta tahun periode.
   - Dilengkapi filter kategori/tahun dan pencarian cepat untuk mempermudah pemetaan target turunan Prodi RPL.
2. **Format Bukti Dinamis & Import CSV Target**
   - Setiap master target dapat dikonfigurasi **Format Bukti Dinamis** (kombinasi field bertipe *Teks*, *Angka*, *Tanggal*, *Tautan*, maupun *File*, beserta status Wajib/Opsional) sehingga menyesuaikan indikator kinerja yang berubah tiap tahun.
   - Fitur **Import CSV Master Target** dengan validasi ketat untuk kategori (`IKU/IKK/IKF/IKP`), kuantitas bilangan bulat positif (`DEF-25`), deteksi duplikasi `kodeTarget` dalam satu file CSV, serta pesan kesalahan berbahasa Indonesia yang mudah dipahami pengguna (`DEF-26`).
3. **Daftar Tiket & Unggah Bukti Kinerja (Sisi Dosen)**
   - Halaman `/tiket` sisi Dosen menyediakan filter status (*Ditugaskan*, *Dikerjakan*, *Menunggu Verifikasi*, *Tercapai*, *Ditolak*), pencarian berbasis *debounce*, dan paginasi.
   - Modal unggah bukti pada `/tiket/[id]` mendukung dua mode perhitungan otomatis (`satuan.ts`): mode **Slot** (satu isian per unit, misal artikel/kegiatan) dan mode **Akumulatif** (penjumlahan kuantitas, misal jumlah mahasiswa bimbingan).
   - Kotak unggah berkas hanya ditampilkan apabila master target memang memiliki field bertipe *File* agar tidak terjadi unggahan tanpa rujukan (`DEF-15`), dilengkapi pratinjau dokumen dan catatan riwayat status tiket.

### Referensi Pengujian & Rekomendasi Screenshot (Slide 6)
- **Kasus Uji Terkait**: `TC-MAN-16` s.d. `TC-MAN-21`, `TC-MAN-37`, `TC-MAN-38`; `TC-AUTO-05`, `TC-AUTO-07`, `TC-AUTO-08`.
- **Rekomendasi Screenshot (1 slot besar di kanan)**: Halaman **Master Target SKP (`/target`)** saat menampilkan tabel target & format bukti dinamis, atau **Modal Unggah Bukti Dosen** pada `/tiket/[id]`.

---

## 4. Sandy Saputra (`2401446`) — Slide 7 PPT

**Fokus Utama**: *Ekspor PDF SKP Resmi (Domain 2 PDF SKP) + Penjadwalan Rapat, Undangan PDF & Presensi Upload Daftar Hadir (Domain 4 Pra-Rapat & Presensi)*  
**Rute & Endpoint Utama**: `/target`, `/tiket/[id]`, `/api/target/pdf/*`, `/rapat`, `/rapat/[id]`, `/api/rapat/*`

### Penjelasan Detail Fitur
1. **Ekspor 3 Dokumen PDF SKP Resmi**
   - **PDF Matriks Peran Hasil (MPH)**: Memetakan peran Kaprodi dan seluruh dosen terhadap indikator kinerja Prodi RPL dalam format tabel formal.
   - **PDF Rencana SKP**: Mencetak dokumen perencanaan sasaran kinerja pegawai per dosen lengkap dengan data kepegawaian (Nama, NIP, Pangkat/Golongan, Jabatan) dan daftar target penugasan.
   - **PDF Evaluasi Kinerja SKP**: Mencetak dokumen evaluasi akhir tahun menggunakan **tabel 6 kolom resmi** (Rencana Hasil Kerja, Aspek, Indikator, Target, Realisasi & Sumber Data, Umpan Balik Berkelanjutan) lengkap dengan predikat kinerja dan grafik pola distribusi.
2. **Penjadwalan Rapat & Undangan PDF Kop Resmi UPI**
   - Pembuatan agenda rapat (`/rapat`) mencakup judul, nomor surat resmi, tanggal & jam mulai/selesai (dengan validasi tidak menerima tanggal lampau — `DEF-24`), format (*Luring/Daring/Hybrid*), lokasi, daftar peserta, dan penunjukan Notulis.
   - Penanda tangan resmi pada undangan otomatis memprioritaskan **Kaprodi RPL** berdasarkan NIP resmi (`920190219910328101` — perbaikan `DEF-12`).
   - Mendukung pembuatan **Undangan PDF Kop Resmi UPI** secara otomatis maupun unggah berkas undangan manual.
3. **Presensi Rapat Resmi via Upload Daftar Hadir Bertanda Tangan (SOP Pak Iqbal)**
   - Mengikuti prosedur resmi Prodi RPL UPI Kampus Cibiru: sistem menyediakan tombol **Unduh Template PDF Daftar Hadir** berisi daftar peserta rapat dan kolom tanda tangan fisik.
   - Setelah rapat berlangsung dan ditandatangani secara fisik oleh peserta, Notulis/Kaprodi **mengunggah foto/scan berkas Daftar Hadir bertanda tangan** sekaligus merekap status kehadiran masing-masing dosen (*Hadir*, *Izin*, *Sakit*) melalui modal presensi pada `/rapat/[id]`.

### Referensi Pengujian & Rekomendasi Screenshot (Slide 7)
- **Kasus Uji Terkait**: `TC-MAN-22` s.d. `TC-MAN-28`; `TC-AUTO-06`, `TC-AUTO-09`, `TC-AUTO-10`.
- **Rekomendasi Screenshot (2 slot lebar di atas)**:
  1. Kiri: Pratinjau **Dokumen PDF Evaluasi Kinerja SKP / Rencana SKP** (atau Undangan PDF Kop UPI).
  2. Kanan: Halaman **Detail Rapat & Modal Upload Daftar Hadir Bertanda Tangan** (`/rapat/[id]`).

---

## 5. Zahran Faiz Salman (`2404754`) — Slide 8 PPT

**Fokus Utama**: *Editor Notulensi Tiptap, Konversi Tindak Lanjut → Tiket SKP, Dokumentasi Foto & Arsip U-A-N-G (Domain 4 Pasca-Rapat & Arsip)*  
**Rute & Endpoint Utama**: `/rapat/[id]/notulensi`, `/api/rapat/[id]/notulensi/*`, `/arsip`, `/arsip/[id]`

### Penjelasan Detail Fitur
1. **Editor Notulensi Rapat Berbasis Tiptap (`/rapat/[id]/notulensi`)**
   - Menyediakan *rich-text editor* terstruktur khusus Notulis/Kaprodi untuk menyusun Agenda Pembahasan, Hal yang Dibahas, Keputusan Rapat, dan Tindak Lanjut, serta unggah berkas lampiran (misal slide PPT rapat).
   - Mendukung siklus status **Draf** (dapat disimpan berkala) dan **Final** (dikunci dan masuk ke paket arsip).
   - Ekspor **PDF Notulensi Rapat** menampilkan tanggal undangan dinamis (`DEF-14`), jumlah peserta berbasis NIP unik, serta penanda `(DRAF)` apabila notulensi belum difinalisasi (`DEF-08`).
2. **Integrasi Modul 2 → Modul 8: Konversi Tindak Lanjut ke Tiket SKP & Otomatisasi Kehadiran**
   - Tombol **"Konversi ke Tiket SKP"** langsung di editor notulensi (`DEF-13`) yang memanggil `/api/rapat/[id]/notulensi/tindak-lanjut` sehingga poin keputusan/tindak lanjut rapat otomatis diterbitkan menjadi Tiket Penugasan pada Modul 8.
   - Integrasi kehadiran rapat ke target/tiket kinerja terkait (*Kehadiran Rapat Koordinasi*) agar rekap partisipasi rapat tidak lagi dihitung manual.
3. **Dokumentasi Foto & Manajemen Arsip U-A-N-G (`/arsip`, `/arsip/[id]`)**
   - Pengunggahan foto dokumentasi kegiatan rapat beserta keterangan (*caption*) sebagai bagian komponen **Gambar (G)**.
   - Halaman `/arsip` menampilkan indikator kelengkapan 4 komponen **U-A-N-G** (**U**ndangan, **A**bsensi, **N**otulensi, **G**ambar) untuk setiap rapat, dilengkapi filter bulan dinamis berbasis data rapat aktual dan label jumlah data yang akurat (`Menampilkan 0 dari X rapat` saat kosong — perbaikan `DEF-10`/`DEF-18` & `DEF-19`), serta akses unduh dokumen pada `/arsip/[id]`.

### Referensi Pengujian & Rekomendasi Screenshot (Slide 8)
- **Kasus Uji Terkait**: `TC-MAN-29` s.d. `TC-MAN-34`, `TC-MAN-41`; `TC-AUTO-11`.
- **Rekomendasi Screenshot (3 slot foto di kanan)**:
  1. Atas: **Editor Notulensi Tiptap** (`/rapat/[id]/notulensi`) beserta tombol **Konversi ke Tiket SKP**.
  2. Bawah kiri: **Halaman Daftar Arsip Rapat (`/arsip`)** dengan badge kelengkapan **U-A-N-G**.
  3. Bawah kanan: **Detail Paket Arsip (`/arsip/[id]`)** yang menampilkan 4 kartu komponen U, A, N, dan G.
