export interface DokumentasiPhotoItem {
  id: string;
  rapatId: string;
  fileGambar: string;
  caption: string | null;
  uploadedById?: string | null;
  uploadedByNama?: string | null;
}

export interface RapatDokumentasiContext {
  rapatId: string;
  judulRapat: string;
  notulisId: string;
  pesertaIds: string[];
}
