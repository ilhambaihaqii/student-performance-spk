export type CriterionKey = "G3" | "G2" | "studytime" | "absences" | "failures";
export type CriterionType = "benefit" | "cost";
export type SpkMethod = "SAW" | "TOPSIS";

export interface SpkCriterion {
  key: CriterionKey;
  code: string;
  label: string;
  unit: string;
  type: CriterionType;
  weight: number;
}

export interface UciStudentRow {
  id: string;
  index: number;
  school: string;
  sex: string;
  age: number;
  address: string;
  higher: string;
  G1: number;
  G2: number;
  G3: number;
  studytime: number;
  absences: number;
  failures: number;
}

export interface RankedStudent {
  student: UciStudentRow;
  rank: number;
  score: number;
  sawScore: number;
  topsisScore: number;
  normalized: Record<CriterionKey, number>;
}

export const DEFAULT_CRITERIA: SpkCriterion[] = [
  { key: "G3", code: "C1", label: "Nilai Akhir (G3)", unit: "/20", type: "benefit", weight: 35 },
  { key: "G2", code: "C2", label: "Nilai Periode 2 (G2)", unit: "/20", type: "benefit", weight: 20 },
  { key: "studytime", code: "C3", label: "Waktu Belajar", unit: "skala 1-4", type: "benefit", weight: 15 },
  { key: "absences", code: "C4", label: "Ketidakhadiran", unit: "kali", type: "cost", weight: 15 },
  { key: "failures", code: "C5", label: "Mata Pelajaran Gagal", unit: "mapel", type: "cost", weight: 15 },
];

export function parseUciStudentCsv(text: string): UciStudentRow[] {
  const lines = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    throw new Error("File CSV UCI kosong atau tidak memiliki baris data.");
  }

  const sep = lines[0].includes(";") ? ";" : ",";
  const headers = lines[0].split(sep).map((h) => h.trim().replace(/^"|"$/g, ""));
  const idx = (col: string) => headers.indexOf(col);

  const required = ["school", "sex", "age", "studytime", "failures", "absences", "G2", "G3"];
  for (const col of required) {
    if (idx(col) === -1) {
      throw new Error(`Kolom wajib "${col}" tidak ditemukan di file CSV.`);
    }
  }

  const rows: UciStudentRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(sep).map((v) => v.trim().replace(/^"|"$/g, ""));
    if (cols.length < headers.length) continue;

    const num = (col: string) => {
      const n = Number(cols[idx(col)]);
      return Number.isFinite(n) ? n : 0;
    };
    const str = (col: string) => {
      const k = idx(col);
      return k >= 0 ? cols[k] : "-";
    };

    rows.push({
      id: `A-${String(i).padStart(3, "0")}`,
      index: i,
      school: str("school"),
      sex: str("sex"),
      age: num("age"),
      address: str("address"),
      higher: str("higher"),
      G1: num("G1"),
      G2: num("G2"),
      G3: num("G3"),
      studytime: num("studytime"),
      absences: num("absences"),
      failures: num("failures"),
    });
  }

  if (rows.length === 0) {
    throw new Error("Tidak ada baris valid yang terbaca dari CSV.");
  }
  return rows;
}

export function computeSpkRanking(
  rows: UciStudentRow[],
  criteria: SpkCriterion[],
  method: SpkMethod
): RankedStudent[] {
  if (rows.length === 0) return [];

  const totalWeight = criteria.reduce((sum, c) => sum + Math.max(0, c.weight), 0);
  const weights: Record<CriterionKey, number> = {
    G3: 0,
    G2: 0,
    studytime: 0,
    absences: 0,
    failures: 0,
  };
  for (const c of criteria) {
    weights[c.key] = totalWeight > 0 ? Math.max(0, c.weight) / totalWeight : 1 / criteria.length;
  }

  // SAW bounds (with +1 shift for cost criteria that may include 0)
  const maxVal: Record<CriterionKey, number> = { G3: 1, G2: 1, studytime: 1, absences: 1, failures: 1 };
  const minShiftVal: Record<CriterionKey, number> = { G3: 1, G2: 1, studytime: 1, absences: 1, failures: 1 };

  // TOPSIS vector denominators
  const denom: Record<CriterionKey, number> = { G3: 1, G2: 1, studytime: 1, absences: 1, failures: 1 };

  for (const c of criteria) {
    const vals = rows.map((r) => r[c.key]);
    maxVal[c.key] = Math.max(1, ...vals);
    minShiftVal[c.key] = Math.min(...vals.map((v) => v + 1));
    const sqSum = vals.reduce((acc, v) => acc + v * v, 0);
    denom[c.key] = sqSum > 0 ? Math.sqrt(sqSum) : 1;
  }

  // Compute SAW normalized + scores & TOPSIS weighted matrix
  const topsisWeighted: Array<Record<CriterionKey, number>> = [];
  const sawNormalizedList: Array<Record<CriterionKey, number>> = [];
  const sawScores: number[] = [];

  for (const r of rows) {
    const sawNorm: Record<CriterionKey, number> = { G3: 0, G2: 0, studytime: 0, absences: 0, failures: 0 };
    const topW: Record<CriterionKey, number> = { G3: 0, G2: 0, studytime: 0, absences: 0, failures: 0 };
    let vSum = 0;

    for (const c of criteria) {
      const val = r[c.key];
      const rSaw = c.type === "benefit" ? val / maxVal[c.key] : minShiftVal[c.key] / (val + 1);
      sawNorm[c.key] = rSaw;
      vSum += weights[c.key] * rSaw;

      const rTopsis = val / denom[c.key];
      topW[c.key] = weights[c.key] * rTopsis;
    }

    sawNormalizedList.push(sawNorm);
    sawScores.push(vSum);
    topsisWeighted.push(topW);
  }

  // TOPSIS ideal positive (A+) and negative (A-)
  const idealPos: Record<CriterionKey, number> = { G3: 0, G2: 0, studytime: 0, absences: 0, failures: 0 };
  const idealNeg: Record<CriterionKey, number> = { G3: 0, G2: 0, studytime: 0, absences: 0, failures: 0 };

  for (const c of criteria) {
    const colVals = topsisWeighted.map((w) => w[c.key]);
    if (c.type === "benefit") {
      idealPos[c.key] = Math.max(...colVals);
      idealNeg[c.key] = Math.min(...colVals);
    } else {
      idealPos[c.key] = Math.min(...colVals);
      idealNeg[c.key] = Math.max(...colVals);
    }
  }

  const results: RankedStudent[] = rows.map((student, i) => {
    let dPosSq = 0;
    let dNegSq = 0;
    for (const c of criteria) {
      const y = topsisWeighted[i][c.key];
      dPosSq += (y - idealPos[c.key]) ** 2;
      dNegSq += (y - idealNeg[c.key]) ** 2;
    }
    const dPos = Math.sqrt(dPosSq);
    const dNeg = Math.sqrt(dNegSq);
    const topsisScore = dPos + dNeg > 0 ? dNeg / (dPos + dNeg) : 0;
    const sawScore = sawScores[i];

    return {
      student,
      rank: 0,
      score: method === "SAW" ? sawScore : topsisScore,
      sawScore,
      topsisScore,
      normalized: sawNormalizedList[i],
    };
  });

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.student.G3 - a.student.G3;
  });

  return results.map((item, idx) => ({ ...item, rank: idx + 1 }));
}
