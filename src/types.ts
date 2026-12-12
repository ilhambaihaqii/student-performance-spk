export type NumericFeature =
  | "Hours_Studied"
  | "Attendance"
  | "Sleep_Hours"
  | "Previous_Scores"
  | "Tutoring_Sessions"
  | "Physical_Activity";

export type CategoricalFeature =
  | "Parental_Involvement"
  | "Access_to_Resources"
  | "Extracurricular_Activities"
  | "Motivation_Level"
  | "Internet_Access"
  | "Family_Income"
  | "Teacher_Quality"
  | "School_Type"
  | "Peer_Influence"
  | "Learning_Disabilities"
  | "Parental_Education_Level"
  | "Distance_from_Home"
  | "Gender";

export interface StudentInputs {
  Hours_Studied: number;
  Attendance: number;
  Sleep_Hours: number;
  Previous_Scores: number;
  Tutoring_Sessions: number;
  Physical_Activity: number;
  Parental_Involvement: string;
  Access_to_Resources: string;
  Extracurricular_Activities: string;
  Motivation_Level: string;
  Internet_Access: string;
  Family_Income: string;
  Teacher_Quality: string;
  School_Type: string;
  Peer_Influence: string;
  Learning_Disabilities: string;
  Parental_Education_Level: string;
  Distance_from_Home: string;
  Gender: string;
}

export interface StudentRecord extends StudentInputs {
  rowNumber: number;
  Exam_Score: number;
}

export interface PresetStudent {
  id: string;
  rowNumber: number;
  label: string;
  description: string;
  actualScore: number;
  values: StudentInputs;
}

export interface ModelArtifact {
  algorithm: string;
  trainSize: number;
  testSize: number;
  metrics: {
    r2: number;
    mae: number;
    rmse: number;
  };
  intercept: number;
  numericWeights: Record<NumericFeature, number>;
  categoricalWeights: Record<CategoricalFeature, Record<string, number>>;
  baseline: StudentInputs;
  baselinePrediction: number;
  categoryOptions: Record<CategoricalFeature, string[]>;
  presets: PresetStudent[];
}

export interface NumericStat {
  min: number;
  max: number;
  mean: number;
  median: number;
  std: number;
  q25: number;
  q75: number;
}

export interface EdaArtifact {
  rowCount: number;
  columnCount: number;
  missingCounts: Record<string, number>;
  numericStats: Record<string, NumericStat>;
  correlations: Array<{ feature: NumericFeature; r: number }>;
  scoreHistogram: Array<{ range: string; start: number; end: number; count: number }>;
  scoreDistribution: Array<{ score: number; count: number }>;
  numericTrends: Record<NumericFeature, Array<{ x: number; meanScore: number; count: number }>>;
  categoricalBreakdowns: Record<
    CategoricalFeature,
    Array<{ category: string; meanScore: number; medianScore: number; count: number }>
  >;
}
