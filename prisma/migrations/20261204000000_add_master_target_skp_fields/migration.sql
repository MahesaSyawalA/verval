-- AlterTable
ALTER TABLE `master_target`
  ADD COLUMN `kategori` ENUM('IKU', 'IKK', 'IKF', 'IKP') NOT NULL DEFAULT 'IKU' AFTER `kode_target`,
  ADD COLUMN `jenis_hasil` ENUM('Utama', 'Tambahan') NOT NULL DEFAULT 'Utama' AFTER `kategori`,
  ADD COLUMN `deskripsi_indikator` TEXT NULL AFTER `nama_target`;

-- CreateIndex
CREATE INDEX `master_target_kategori_idx` ON `master_target`(`kategori`);

-- CreateIndex
CREATE INDEX `master_target_tahun_idx` ON `master_target`(`tahun`);
