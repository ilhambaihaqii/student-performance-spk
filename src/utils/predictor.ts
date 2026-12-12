import type {
  CategoricalFeature,
  EdaArtifact,
  ModelArtifact,
  NumericFeature,
  StudentInputs,
  StudentRecord,
} from "../types";

export const FEATURE_LABELS: Record<NumericFeature | CategoricalFeature, string> = {
  Hours_Studied: "Jam Belajar per Minggu",
  Attendance: "Kehadiran (%)",
  Sleep_Hours: "Jam Tidur per Malam",
  Previous_Scores: "Nilai Sebelumnya",
  Tutoring_Sessions: "Sesi Les per Bulan",
  Physical_Activity: "Aktivitas Fisik (jam/minggu)",
  Parental_Involvement: "Keterlibatan Orang Tua",
  Access_to_Resources: "Akses Sumber Belajar",
  Extracurricular_Activities: "Kegiatan Ekstrakurikuler",
  Motivation_Level: "Tingkat Motivasi",
  Internet_Access: "Akses Internet",
  Family_Income: "Pendapatan Keluarga",
  Teacher_Quality: "Kualitas Guru",
  School_Type: "Jenis Sekolah",
  Peer_Influence: "Pengaruh Teman Sebaya",
  Learning_Disabilities: "Hambatan Belajar",
  Parental_Education_Level: "Pendidikan Orang Tua",
  Distance_from_Home: "Jarak ke Sekolah",
  Gender: "Jenis Kelamin",
};

export const NUMERIC_FEATURES: NumericFeature[] = [
  "Hours_Studied",
  "Attendance",
  "Previous_Scores",
  "Tutoring_Sessions",
  "Sleep_Hours",
  "Physical_Activity",
];

export const CATEGORICAL_FEATURES: CategoricalFeature[] = [
  "Access_to_Resources",
  "Parental_Involvement",
  "Motivation_Level",
  "Peer_Influence",
  "Teacher_Quality",
  "Family_Income",
  "Parental_Education_Level",
  "Distance_from_Home",
  "Internet_Access",
  "Extracurricular_Activities",
  "Learning_Disabilities",
  "School_Type",
  "Gender",
];

export interface FactorContribution {
  key: NumericFeature | CategoricalFeature;
  label: string;
  delta: number;
  currentDisplay: string;
}

export function predictExamScore(model: ModelArtifact, inputs: StudentInputs): number {
  let score = model.intercept;
  for (const key of NUMERIC_FEATURES) {
    score += model.numericWeights[key] * inputs[key];
  }
  for (const key of CATEGORICAL_FEATURES) {
    score += model.categoricalWeights[key]?.[inputs[key]] ?? 0;
  }
  return Math.max(0, Math.min(100, score));
}

export function computeContributions(
  model: ModelArtifact,
  inputs: StudentInputs
): FactorContribution[] {
  const items: FactorContribution[] = [];

  for (const key of NUMERIC_FEATURES) {
    const w = model.numericWeights[key];
    const delta = w * (inputs[key] - model.baseline[key]);
    items.push({
      key,
      label: FEATURE_LABELS[key],
      delta,
      currentDisplay: String(inputs[key]),
    });
  }

  for (const key of CATEGORICAL_FEATURES) {
    const curW = model.categoricalWeights[key]?.[inputs[key]] ?? 0;
    const baseW = model.categoricalWeights[key]?.[model.baseline[key]] ?? 0;
    items.push({
      key,
      label: FEATURE_LABELS[key],
      delta: curW - baseW,
      currentDisplay: inputs[key],
    });
  }

  return items
    .filter((item) => Math.abs(item.delta) >= 0.05)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}

export function computePercentile(score: number, eda: EdaArtifact): number {
  let belowOrEqual = 0;
  let total = 0;
  for (const entry of eda.scoreDistribution) {
    total += entry.count;
    if (entry.score <= score) {
      belowOrEqual += entry.count;
    }
  }
  if (total === 0) return 0;
  return Math.round((belowOrEqual / total) * 100);
}

export interface ActionableLever {
  label: string;
  gain: number;
  apply: (inputs: StudentInputs) => StudentInputs;
}

export function computeActionableLevers(
  model: ModelArtifact,
  inputs: StudentInputs
): ActionableLever[] {
  const base = predictExamScore(model, inputs);
  const candidates: Array<{ label: string; apply: (s: StudentInputs) => StudentInputs }> = [];

  if (inputs.Hours_Studied <= 39) {
    const nextVal = Math.min(44, inputs.Hours_Studied + 5);
    candidates.push({
      label: `Tambah jam belajar ke ${nextVal} jam/minggu`,
      apply: (s) => ({ ...s, Hours_Studied: nextVal }),
    });
  }

  if (inputs.Attendance <= 95) {
    const nextVal = Math.min(100, inputs.Attendance + 5);
    candidates.push({
      label: `Naikkan kehadiran ke ${nextVal}%`,
      apply: (s) => ({ ...s, Attendance: nextVal }),
    });
  }

  if (inputs.Tutoring_Sessions < 5) {
    const nextVal = Math.min(8, inputs.Tutoring_Sessions + 2);
    candidates.push({
      label: `Tambah sesi les ke ${nextVal} kali/bulan`,
      apply: (s) => ({ ...s, Tutoring_Sessions: nextVal }),
    });
  }

  if (inputs.Access_to_Resources !== "High") {
    candidates.push({
      label: "Tingkatkan akses sumber belajar ke High",
      apply: (s) => ({ ...s, Access_to_Resources: "High" }),
    });
  }

  if (inputs.Parental_Involvement !== "High") {
    candidates.push({
      label: "Tingkatkan keterlibatan orang tua ke High",
      apply: (s) => ({ ...s, Parental_Involvement: "High" }),
    });
  }

  return candidates
    .map((c) => ({
      ...c,
      gain: predictExamScore(model, c.apply(inputs)) - base,
    }))
    .filter((c) => c.gain > 0.1)
    .sort((a, b) => b.gain - a.gain)
    .slice(0, 3);
}

const REQUIRED_CSV_HEADERS = [
  "Hours_Studied",
  "Attendance",
  "Previous_Scores",
  "Exam_Score",
];

export function parseStudentCsv(text: string): StudentRecord[] {
  const lines = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((line) => line.trim().length > 0);

  if (lines.length < 2) {
    throw new Error("File CSV kosong atau tidak memiliki baris data.");
  }

  const headers = lines[0].split(",").map((h) => h.trim());
  for (const req of REQUIRED_CSV_HEADERS) {
    if (!headers.includes(req)) {
      throw new Error(`Kolom wajib "${req}" tidak ditemukan di header CSV.`);
    }
  }

  const idx = (name: string) => headers.indexOf(name);
  const records: StudentRecord[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",");
    if (cols.length < headers.length) continue;

    const getNum = (name: string) => {
      const n = Number(cols[idx(name)]?.trim());
      return Number.isFinite(n) ? n : 0;
    };
    const getStr = (name: string) => {
      const k = idx(name);
      if (k === -1) return "-";
      const v = cols[k]?.trim();
      return v && v.length > 0 ? v : "(Kosong)";
    };

    records.push({
      rowNumber: i,
      Hours_Studied: getNum("Hours_Studied"),
      Attendance: getNum("Attendance"),
      Parental_Involvement: getStr("Parental_Involvement"),
      Access_to_Resources: getStr("Access_to_Resources"),
      Extracurricular_Activities: getStr("Extracurricular_Activities"),
      Sleep_Hours: getNum("Sleep_Hours"),
      Previous_Scores: getNum("Previous_Scores"),
      Motivation_Level: getStr("Motivation_Level"),
      Internet_Access: getStr("Internet_Access"),
      Tutoring_Sessions: getNum("Tutoring_Sessions"),
      Family_Income: getStr("Family_Income"),
      Teacher_Quality: getStr("Teacher_Quality"),
      School_Type: getStr("School_Type"),
      Peer_Influence: getStr("Peer_Influence"),
      Physical_Activity: getNum("Physical_Activity"),
      Learning_Disabilities: getStr("Learning_Disabilities"),
      Parental_Education_Level: getStr("Parental_Education_Level"),
      Distance_from_Home: getStr("Distance_from_Home"),
      Gender: getStr("Gender"),
      Exam_Score: getNum("Exam_Score"),
    });
  }

  if (records.length === 0) {
    throw new Error("Tidak ada baris valid yang bisa dibaca dari file CSV.");
  }

  return records;
}
