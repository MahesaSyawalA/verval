import { db } from "@/lib/db";
import type {
  EvaluasiPerilakuSkpRecord,
  SaveEvaluasiPerilakuSkpInput,
} from "../perilaku-kerja";

function mapRecord(row: {
  id: string;
  dosen_id: string;
  tahun: number;
  evaluator_id: string;
  rating_berorientasi_pelayanan: EvaluasiPerilakuSkpRecord["items"]["berorientasiPelayanan"]["rating"];
  umpan_balik_berorientasi_pelayanan: string;
  rating_akuntabel: EvaluasiPerilakuSkpRecord["items"]["akuntabel"]["rating"];
  umpan_balik_akuntabel: string;
  rating_kompeten: EvaluasiPerilakuSkpRecord["items"]["kompeten"]["rating"];
  umpan_balik_kompeten: string;
  rating_harmonis: EvaluasiPerilakuSkpRecord["items"]["harmonis"]["rating"];
  umpan_balik_harmonis: string;
  rating_loyal: EvaluasiPerilakuSkpRecord["items"]["loyal"]["rating"];
  umpan_balik_loyal: string;
  rating_adaptif: EvaluasiPerilakuSkpRecord["items"]["adaptif"]["rating"];
  umpan_balik_adaptif: string;
  rating_kolaboratif: EvaluasiPerilakuSkpRecord["items"]["kolaboratif"]["rating"];
  umpan_balik_kolaboratif: string;
  updated_at: Date;
}): EvaluasiPerilakuSkpRecord {
  return {
    id: row.id,
    dosenId: row.dosen_id,
    tahun: row.tahun,
    evaluatorId: row.evaluator_id,
    items: {
      berorientasiPelayanan: {
        rating: row.rating_berorientasi_pelayanan,
        umpanBalik: row.umpan_balik_berorientasi_pelayanan,
      },
      akuntabel: {
        rating: row.rating_akuntabel,
        umpanBalik: row.umpan_balik_akuntabel,
      },
      kompeten: {
        rating: row.rating_kompeten,
        umpanBalik: row.umpan_balik_kompeten,
      },
      harmonis: {
        rating: row.rating_harmonis,
        umpanBalik: row.umpan_balik_harmonis,
      },
      loyal: {
        rating: row.rating_loyal,
        umpanBalik: row.umpan_balik_loyal,
      },
      adaptif: {
        rating: row.rating_adaptif,
        umpanBalik: row.umpan_balik_adaptif,
      },
      kolaboratif: {
        rating: row.rating_kolaboratif,
        umpanBalik: row.umpan_balik_kolaboratif,
      },
    },
    updatedAt: row.updated_at.toISOString(),
  };
}

export async function findEvaluasiPerilakuSkp(
  dosenId: string,
  tahun: number,
): Promise<EvaluasiPerilakuSkpRecord | null> {
  const row = await db.evaluasi_perilaku_skp.findUnique({
    where: {
      dosen_id_tahun: {
        dosen_id: dosenId,
        tahun,
      },
    },
  });

  return row ? mapRecord(row) : null;
}

export async function upsertEvaluasiPerilakuSkp(
  input: SaveEvaluasiPerilakuSkpInput,
  evaluatorId: string,
): Promise<EvaluasiPerilakuSkpRecord> {
  const { items } = input;
  const fields = {
    evaluator_id: evaluatorId,
    rating_berorientasi_pelayanan: items.berorientasiPelayanan.rating,
    umpan_balik_berorientasi_pelayanan: items.berorientasiPelayanan.umpanBalik,
    rating_akuntabel: items.akuntabel.rating,
    umpan_balik_akuntabel: items.akuntabel.umpanBalik,
    rating_kompeten: items.kompeten.rating,
    umpan_balik_kompeten: items.kompeten.umpanBalik,
    rating_harmonis: items.harmonis.rating,
    umpan_balik_harmonis: items.harmonis.umpanBalik,
    rating_loyal: items.loyal.rating,
    umpan_balik_loyal: items.loyal.umpanBalik,
    rating_adaptif: items.adaptif.rating,
    umpan_balik_adaptif: items.adaptif.umpanBalik,
    rating_kolaboratif: items.kolaboratif.rating,
    umpan_balik_kolaboratif: items.kolaboratif.umpanBalik,
  };

  const row = await db.evaluasi_perilaku_skp.upsert({
    where: {
      dosen_id_tahun: {
        dosen_id: input.dosenId,
        tahun: input.tahun,
      },
    },
    create: {
      dosen_id: input.dosenId,
      tahun: input.tahun,
      ...fields,
    },
    update: fields,
  });

  return mapRecord(row);
}
