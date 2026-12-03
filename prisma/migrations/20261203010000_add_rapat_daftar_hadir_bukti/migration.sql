-- AlterTable
ALTER TABLE `rapat`
  ADD COLUMN `file_daftar_hadir` VARCHAR(255) NULL,
  ADD COLUMN `peserta_tambahan` JSON NULL;
