-- AlterTable
ALTER TABLE `tiket_penugasan`
  ADD COLUMN `realisasi_kuantitas` INT NULL AFTER `kuantitas_ditugaskan`,
  ADD COLUMN `rating_ekspektasi` ENUM('Di Bawah Ekspektasi', 'Sesuai Ekspektasi', 'Di Atas Ekspektasi') NULL AFTER `realisasi_kuantitas`,
  ADD COLUMN `umpan_balik_kaprodi` TEXT NULL AFTER `rating_ekspektasi`,
  ADD COLUMN `tanggal_evaluasi` DATETIME(3) NULL AFTER `umpan_balik_kaprodi`;
