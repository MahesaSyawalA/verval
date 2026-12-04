-- AlterTable
ALTER TABLE `users`
  ADD COLUMN `pangkat_golongan` VARCHAR(100) NULL AFTER `nama_lengkap`,
  ADD COLUMN `jabatan` VARCHAR(150) NULL AFTER `pangkat_golongan`;
