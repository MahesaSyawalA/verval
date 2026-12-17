# SACIBIRU — Pusat SSO, Modul Notulensi Rapat & Dashboard Kinerja SKP

Sistem Informasi Program Studi Rekayasa Perangkat Lunak (RPL) — Universitas Pendidikan Indonesia (UPI) Kampus Cibiru.

Proyek ini dikembangkan oleh **Kelompok 2 (NodeCraft.ID)** untuk mata kuliah **RL324 — Kualitas, Verifikasi, dan Validasi Perangkat Lunak (KVV)** sebagai bagian dari ekosistem **SACIBIRU** yang terintegrasi lintas kelompok melalui **Pusat Single Sign-On (OIDC/OAuth2)**.

**Dosen Pengampu**: Yulia Retnowati, S.Pd., M.T.

---

## Tim Pengembang — Kelompok 2 (NodeCraft.ID)

| No | Nama Lengkap | NIM | Cakupan Domain & Fokus Utama |
| :-: | :--- | :---: | :--- |
| 1 | **Mahesa Syawal A** | `2403372` | Domain 1 (Core Autentikasi, Pusat SSO OIDC/OAuth2, `/menu`, `/sso-clients`, `/users`, `/profil`, RBAC, Error Pages) & Domain 3 sisi Kaprodi (Tiket Penugasan, Verifikasi Bukti, Evaluasi SKP) |
| 2 | **Ihsan Fathin M** | `2401413` | Domain 5 (Dashboard Kinerja Kaprodi & Dosen, Notifikasi Realtime Pusher, Navigasi Responsif, Tema Terang/Gelap & Guard UI) |
| 3 | **Raihan Fauzi R** | `2403872` | Domain 2 sisi CRUD/CSV (Master Target SKP IKU/IKK/IKF/IKP, Format Bukti Dinamis, Import CSV) & Domain 3 sisi Dosen (Daftar Tiket, Unggah Bukti Slot/Akumulatif & Riwayat) |
| 4 | **Sandy Saputra** | `2401446` | Domain 2 sisi PDF SKP (Matriks Peran Hasil, Rencana & Evaluasi SKP) & Domain 4 sisi Pra-Rapat & Presensi (Penjadwalan, Undangan PDF Kop UPI, Template & Upload Daftar Hadir Bertanda Tangan) |
| 5 | **Zahran Faiz Salman** | `2404754` | Domain 4 sisi Pasca-Rapat & Arsip (Editor Notulensi Tiptap, PDF Notulensi, Konversi Tindak Lanjut → Tiket SKP, Dokumentasi Foto & Arsip U-A-N-G) |

---

## Fitur Utama

### 1. Pusat SSO (OIDC/OAuth2), RBAC & Keamanan
- **Identity Provider (OIDC/OAuth2)**: Endpoint `/.well-known/openid-configuration`, `jwks`, `authorize`, `token`, `userinfo`, dan `logout` berbasis RS256 (`jose`) yang menghubungkan 4 modul Prodi RPL (*Notulensi & SKP*, *Arsip & Tridharma*, *Portal Magang & MBKM*, *Sistem Tugas Akhir*) melalui **Portal `/menu`**.
- **Manajemen Klien SSO & Pengguna**: Halaman `/sso-clients` (khusus `Admin_SSO`) dan `/users` (khusus `Admin`/`Admin_SSO`).
- **Profil Hanya-Baca (`/profil`)**: Menampilkan data kepegawaian resmi (Nama, NIP, Email, Jabatan, Pangkat/Golongan), ringkasan hak akses modul, serta pengaturan tema dan sesi.
- **Keamanan & Anti-IDOR**: Proteksi Role-Based Access Control (RBAC) di proxy & API, pencegahan *Back-button cache* pasca-logout (`Cache-Control: no-store`), validasi kepemilikan objek pada tiket, PDF SKP, berkas storage, serta akses detail/PDF rapat khusus peserta & notulis, dan pemblokiran *double-extension* pada unggahan berkas.

### 2. Modul 2 — Sistem Informasi Notulensi Rapat & Arsip U-A-N-G
- **Penjadwalan Rapat & Arsip Retroaktif (`/rapat`)**: Pembuatan agenda dengan validasi kalender sah (rentang tahun `2020–2100`). Rapat bertanggal lampau otomatis disimpan dengan status **`Selesai`** (pengingat nonaktif) agar arsip rapat terdahulu tetap dapat diinput.
- **Surat Undangan PDF Kop Resmi UPI**: Pembuatan undangan otomatis berkop UPI dengan penanda tangan Kaprodi RPL maupun opsi unggah undangan manual.
- **Presensi Rapat Resmi (SOP Prodi RPL)**: Unduh template PDF Daftar Hadir untuk ditandatangani secara fisik, lalu unggah foto/scan berkas bertanda tangan sekaligus rekap status kehadiran peserta (*Hadir*, *Izin*, *Sakit*) yang tersinkronisasi otomatis ke capaian kehadiran rapat dosen.
- **Editor Notulensi Tiptap (`/rapat/[id]/notulensi`)**: Mendukung siklus **Draf → Final**, lampiran materi, ekspor PDF Notulensi (dengan penanda `(DRAF)` bila belum final), serta tombol **Konversi ke Tiket SKP** untuk mengubah tindak lanjut rapat langsung menjadi penugasan di Modul 8.
- **Arsip Rapat U-A-N-G (`/arsip`, `/arsip/[id]`)**: Pemantauan kelengkapan 4 komponen **U**ndangan, **A**bsensi, **N**otulensi, dan **G**ambar beserta filter bulan dinamis dan pratinjau/unduh dokumen.

### 3. Modul 8 — Dashboard Kinerja & Penugasan SKP Dosen
- **Dashboard Eksekutif Kaprodi & Personal Dosen (`/dashboard`)**: 4 Kartu Ringkasan SKP (**IKU, IKK, IKF, IKP**), grafik tren capaian bulanan, status target, peringkat dosen (*Paling Produktif* & *Perlu Dipantau*), daftar *Perlu Tindakan*, serta penanganan error *offline* saat mengganti periode.
- **Master Target SKP & Format Bukti Dinamis (`/target`)**: Pengelolaan target tahunan dengan konfigurasi field bukti dinamis (*Teks, Angka, Tanggal, Tautan, File*; *Wajib/Opsional*) dan fitur **Import CSV** tervalidasi.
- **Tiket Penugasan & Verifikasi Bukti (`/tiket`, `/tiket/[id]`)**: Distribusi tiket tunggal maupun batch multi-dosen lengkap dengan Surat Tugas & guard kuota, unggah bukti dosen (mode *Slot* vs *Akumulatif*), serta verifikasi per item (*Setujui / Tolak dengan catatan revisi*).
- **Evaluasi Akhir Tahun & 3 Dokumen PDF SKP Resmi**: Rekomendasi rating ekspektasi otomatis (*Di Bawah / Sesuai / Di Atas Ekspektasi*) dan ekspor PDF **Matriks Peran Hasil**, **Rencana SKP**, serta **Evaluasi Kinerja SKP** (tabel 6 kolom resmi + grafik pola distribusi).
- **Notifikasi Realtime**: Pemberitahuan langsung via **Pusher Channels** untuk penugasan tiket, unggahan bukti, verifikasi, dan agenda rapat.

---

## Tech Stack

| Kategori | Teknologi |
| :--- | :--- |
| **Framework & UI** | Next.js `16.4.3` (App Router), React `19.3.0`, TypeScript, Tailwind CSS v4, HeroUI v3, Lucide Icons, Framer Motion |
| **State & Data Fetching** | TanStack Query v5, Zod v4 |
| **Database & ORM** | MySQL (Aiven / lokal), Prisma `6.19.3` |
| **Editor, Grafik & PDF** | Tiptap v3, Recharts v3, `pdf-lib` |
| **Auth, Realtime & Storage** | `jose` (JWT/OIDC RS256), `bcryptjs`, Pusher Channels, Local Disk / Vercel Blob |
| **Testing & Kualitas** | Vitest `5.1` + `@vitest/coverage-v8`, React Testing Library, Playwright `1.65`, ESLint `9` |

---

## Struktur Direktori

```text
├── app/                   # Next.js App Router (halaman dashboard, auth, error pages & API routes)
├── components/            # Komponen UI reusable (HeroUI wrappers, layout, sidebar, status page)
├── config/                # Konfigurasi role, izin rute RBAC & konstanta aplikasi
├── docs/kvv/              # Artefak dokumentasi KVV (skrip demo, panduan fitur per anggota)
├── e2e/                   # Pengujian End-to-End Playwright (auth/SSO, RBAC, profil, modul utama)
├── lib/                   # Utilitas inti (Prisma DB, sesi JWT, storage, upload-rules, Pusher, security)
├── modules/               # Fitur modular domain-driven (auth, dashboard, target, tiket, rapat, presensi, notulensi, dokumentasi, notifikasi, sso, users)
├── prisma/                # Schema Prisma, migrasi & seeder demo
└── scripts/               # Skrip bantu build Vercel, generator kunci RS256 SSO & pendaftaran klien SSO
```

---

## Instalasi & Menjalankan Secara Lokal

### 1. Prasyarat
- **Node.js** `>= 20` dan **npm**
- **MySQL** `>= 8.0` (lokal atau Aiven MySQL)

### 2. Instalasi & Konfigurasi Environment
```bash
# 1. Instal dependensi (otomatis menjalankan prisma generate)
npm install

# 2. Salin template environment dan sesuaikan nilainya
cp .env.example .env
```

Variabel penting pada `.env` (lihat detail di [`.env.example`](.env.example)):
- `DATABASE_URL` — koneksi MySQL Prisma.
- `SESSION_SECRET` — rahasia acak minimal 32 karakter untuk JWT session cookie.
- `NEXT_PUBLIC_STORAGE_DRIVER` — `"disk"` (lokal) atau `"blob"` (Vercel Blob privat di produksi).
- `SSO_PRIVATE_KEY` — kunci privat RS256 untuk SSO (buat dengan `npm run sso:keys`).
- `PUSHER_*` & `NEXT_PUBLIC_PUSHER_*` — opsional untuk notifikasi realtime.

### 3. Persiapan Database & Jalankan Server
> **Peringatan**: Jangan jalankan `npm run db:seed` atau `npm run db:migrate` reset pada database produksi/staging bersama lintas kelompok karena `seed.ts` menghapus seluruh data tabel sebelum mengisi ulang data demo.

```bash
# Khusus database lokal baru:
npm run db:migrate
npm run db:seed

# Jalankan server development:
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) di browser.

### Peran Pengguna & Hak Akses (RBAC)
| Role | Hak Akses Utama |
| :--- | :--- |
| **Kaprodi** | Dashboard Eksekutif, Master Target & PDF SKP, Penugasan & Verifikasi Tiket, Evaluasi SKP, Agenda Rapat, Daftar Hadir, Konversi Tindak Lanjut & Arsip U-A-N-G |
| **Dosen** | Dashboard Personal, Daftar Tiket & Unggah Bukti, Rapat yang Diikuti, Editor Notulensi (khusus Notulis ditunjuk), Dokumentasi Foto & Arsip U-A-N-G |
| **Admin / Staff Kaprodi** | Pengelolaan operasional rapat, target, penugasan, serta manajemen pengguna (`/users` khusus Admin) |
| **Admin SSO** | Manajemen klien integrasi OIDC/OAuth2 (`/sso-clients`) dan akun pengguna (`/users`) |
| **Mahasiswa** | Akses gerbang Portal `/menu` menuju modul layanan mahasiswa terintegrasi SSO |

---

## Pengujian & Jaminan Kualitas (KVV)

```bash
# Unit, Component & Integration tests (Vitest)
npm test

# Coverage report (V8)
npm run test:coverage

# End-to-End tests (Playwright — pastikan server berjalan / konfigurasi webServer siap)
npm run test:e2e
npm run test:e2e:report

# Linting
npm run lint
```

### Ringkasan Hasil Pengujian (Dokumentasi KVV v2.1)
- **Unit / Component / Integration (Vitest)**: `56` file test (`412+` test cases, cakupan logika bisnis, RBAC, IDOR, PDF generator, dan komponen UI).
- **End-to-End (Playwright)**: `14` skenario E2E lintas autentikasi SSO, RBAC, profil, dan alur utama aplikasi.
- **Manual System Testing**: `100` baris eksekusi (`53` kasus uji unik lintas 5 iterasi — `86,0%` PASS, `0` BELUM).
- **Exploratory Testing**: `10` sesi charter terstruktur.
- **Log Defect**: `28` temuan defect → **`26 CLOSED (92,9%)`** melalui 3 batch perbaikan + retest Iterasi 5 (`2` OPEN tercatat transparan).

---

## Lisensi

Proyek ini dirilis di bawah lisensi **MIT** — lihat berkas [LICENSE](LICENSE) untuk detail selengkapnya.

---

<sub>© 2026 **Kelompok 2 — NodeCraft.ID** · Program Studi Rekayasa Perangkat Lunak, Universitas Pendidikan Indonesia Kampus Cibiru. Dikembangkan untuk Tugas Besar Mata Kuliah RL324 — Kualitas, Verifikasi, dan Validasi Perangkat Lunak.</sub>
