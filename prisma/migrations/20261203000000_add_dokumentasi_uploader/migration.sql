-- AlterTable
ALTER TABLE `dokumentasi`
  ADD COLUMN `uploaded_by` CHAR(36) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `dokumentasi_rapat_id_uploaded_by_key` ON `dokumentasi`(`rapat_id`, `uploaded_by`);

-- CreateIndex
CREATE INDEX `dokumentasi_uploaded_by_idx` ON `dokumentasi`(`uploaded_by`);

-- AddForeignKey
ALTER TABLE `dokumentasi`
  ADD CONSTRAINT `dokumentasi_uploaded_by_fkey`
  FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
