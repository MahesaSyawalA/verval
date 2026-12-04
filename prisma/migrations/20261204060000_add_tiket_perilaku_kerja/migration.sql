ALTER TABLE `tiket_penugasan`
  ADD COLUMN `perilaku_berorientasi_pelayanan` ENUM('Di Bawah Ekspektasi', 'Sesuai Ekspektasi', 'Di Atas Ekspektasi') NULL,
  ADD COLUMN `perilaku_akuntabel` ENUM('Di Bawah Ekspektasi', 'Sesuai Ekspektasi', 'Di Atas Ekspektasi') NULL,
  ADD COLUMN `perilaku_kompeten` ENUM('Di Bawah Ekspektasi', 'Sesuai Ekspektasi', 'Di Atas Ekspektasi') NULL,
  ADD COLUMN `perilaku_harmonis` ENUM('Di Bawah Ekspektasi', 'Sesuai Ekspektasi', 'Di Atas Ekspektasi') NULL,
  ADD COLUMN `perilaku_loyal` ENUM('Di Bawah Ekspektasi', 'Sesuai Ekspektasi', 'Di Atas Ekspektasi') NULL,
  ADD COLUMN `perilaku_adaptif` ENUM('Di Bawah Ekspektasi', 'Sesuai Ekspektasi', 'Di Atas Ekspektasi') NULL,
  ADD COLUMN `perilaku_kolaboratif` ENUM('Di Bawah Ekspektasi', 'Sesuai Ekspektasi', 'Di Atas Ekspektasi') NULL;
