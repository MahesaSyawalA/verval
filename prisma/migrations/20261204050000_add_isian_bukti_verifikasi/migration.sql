-- AlterTable
ALTER TABLE `isian_bukti`
  ADD COLUMN `status_verifikasi` ENUM('Menunggu', 'Disetujui', 'Ditolak') NOT NULL DEFAULT 'Menunggu',
  ADD COLUMN `catatan_verifikasi` TEXT NULL;
