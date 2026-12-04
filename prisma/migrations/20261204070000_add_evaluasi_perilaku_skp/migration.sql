CREATE TABLE `evaluasi_perilaku_skp` (
    `id` CHAR(36) NOT NULL,
    `dosen_id` CHAR(36) NOT NULL,
    `tahun` YEAR NOT NULL,
    `evaluator_id` CHAR(36) NOT NULL,
    `rating_berorientasi_pelayanan` ENUM('Di Bawah Ekspektasi', 'Sesuai Ekspektasi', 'Di Atas Ekspektasi') NOT NULL,
    `umpan_balik_berorientasi_pelayanan` TEXT NOT NULL,
    `rating_akuntabel` ENUM('Di Bawah Ekspektasi', 'Sesuai Ekspektasi', 'Di Atas Ekspektasi') NOT NULL,
    `umpan_balik_akuntabel` TEXT NOT NULL,
    `rating_kompeten` ENUM('Di Bawah Ekspektasi', 'Sesuai Ekspektasi', 'Di Atas Ekspektasi') NOT NULL,
    `umpan_balik_kompeten` TEXT NOT NULL,
    `rating_harmonis` ENUM('Di Bawah Ekspektasi', 'Sesuai Ekspektasi', 'Di Atas Ekspektasi') NOT NULL,
    `umpan_balik_harmonis` TEXT NOT NULL,
    `rating_loyal` ENUM('Di Bawah Ekspektasi', 'Sesuai Ekspektasi', 'Di Atas Ekspektasi') NOT NULL,
    `umpan_balik_loyal` TEXT NOT NULL,
    `rating_adaptif` ENUM('Di Bawah Ekspektasi', 'Sesuai Ekspektasi', 'Di Atas Ekspektasi') NOT NULL,
    `umpan_balik_adaptif` TEXT NOT NULL,
    `rating_kolaboratif` ENUM('Di Bawah Ekspektasi', 'Sesuai Ekspektasi', 'Di Atas Ekspektasi') NOT NULL,
    `umpan_balik_kolaboratif` TEXT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `evaluasi_perilaku_skp_tahun_idx`(`tahun`),
    INDEX `evaluasi_perilaku_skp_evaluator_id_idx`(`evaluator_id`),
    UNIQUE INDEX `evaluasi_perilaku_skp_dosen_id_tahun_key`(`dosen_id`, `tahun`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `evaluasi_perilaku_skp`
    ADD CONSTRAINT `evaluasi_perilaku_skp_dosen_id_fkey`
    FOREIGN KEY (`dosen_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `evaluasi_perilaku_skp`
    ADD CONSTRAINT `evaluasi_perilaku_skp_evaluator_id_fkey`
    FOREIGN KEY (`evaluator_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
