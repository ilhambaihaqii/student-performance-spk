import type { CategoricalFeature, EdaArtifact, ModelArtifact, NumericFeature, StudentInputs } from "../types";
import {
  computeActionableLevers,
  computeContributions,
  computePercentile,
  FEATURE_LABELS,
  NUMERIC_FEATURES,
  predictExamScore,
} from "../utils/predictor";

interface SimulatorViewProps {
  model: ModelArtifact;
  eda: EdaArtifact;
  inputs: StudentInputs;
  activeSourceLabel: string | null;
  activeActualScore: number | null;
  onChange: (next: StudentInputs, sourceLabel?: string | null, actualScore?: number | null) => void;
}

const SUPPORT_CATEGORICALS: CategoricalFeature[] = [
  "Access_to_Resources",
  "Parental_Involvement",
  "Motivation_Level",
  "Teacher_Quality",
  "Peer_Influence",
  "Internet_Access",
  "Extracurricular_Activities",
];

const BACKGROUND_CATEGORICALS: CategoricalFeature[] = [
  "Family_Income",
  "Parental_Education_Level",
  "Distance_from_Home",
  "School_Type",
  "Learning_Disabilities",
  "Gender",
];

export function SimulatorView({
  model,
  eda,
  inputs,
  activeSourceLabel,
  activeActualScore,
  onChange,
}: SimulatorViewProps) {
  const predicted = predictExamScore(model, inputs);
  const meanScore = eda.numericStats.Exam_Score.mean;
  const diffFromMean = predicted - meanScore;
  const percentile = computePercentile(predicted, eda);
  const contributions = computeContributions(model, inputs).slice(0, 6);
  const maxAbsDelta = Math.max(1, ...contributions.map((c) => Math.abs(c.delta)));
  const levers = computeActionableLevers(model, inputs);

  const handleNumeric = (key: NumericFeature, value: number) => {
    onChange({ ...inputs, [key]: value }, null, null);
  };

  const handleCategorical = (key: CategoricalFeature, value: string) => {
    onChange({ ...inputs, [key]: value }, null, null);
  };

  const deltaClass =
    diffFromMean > 0.25
      ? "delta-pill delta-positive"
      : diffFromMean < -0.25
        ? "delta-pill delta-negative"
        : "delta-pill delta-neutral";

  return (
    <div>
      <section className="page-intro">
        <h1>Simulasi Prediksi Nilai Ujian</h1>
        <p>
          Ubah faktor belajar dan lingkungan siswa untuk melihat estimasi Exam Score secara langsung
          berdasarkan model regresi yang dilatih pada {eda.rowCount.toLocaleString("id-ID")} data siswa nyata.
        </p>
      </section>

      <div className="simulator-grid">
        <div className="panel">
          <div className="preset-bar" role="group" aria-label="Contoh profil siswa dari dataset">
            <span className="preset-label">Muat profil nyata:</span>
            {model.presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`btn ${activeSourceLabel === preset.description ? "btn-active" : ""}`}
                onClick={() => onChange({ ...preset.values }, preset.description, preset.actualScore)}
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              className="btn"
              onClick={() => onChange({ ...model.baseline }, "Baseline median dataset", null)}
            >
              Reset Median
            </button>
          </div>

          <div className="control-group">
            <h2 className="group-heading">Kebiasaan Belajar & Akademik</h2>
            <div className="sliders-grid">
              {NUMERIC_FEATURES.map((key) => {
                const stat = eda.numericStats[key];
                const id = `sim-${key}`;
                return (
                  <div className="field-block" key={key}>
                    <div className="field-header">
                      <label htmlFor={id} className="field-label">
                        {FEATURE_LABELS[key]}
                      </label>
                      <span className="field-value mono">
                        {inputs[key]}
                        {key === "Attendance" ? "%" : ""}
                      </span>
                    </div>
                    <input
                      id={id}
                      type="range"
                      className="range-input"
                      min={stat.min}
                      max={stat.max}
                      step={1}
                      value={inputs[key]}
                      onChange={(e) => handleNumeric(key, Number(e.target.value))}
                    />
                    <div className="range-bounds mono">
                      <span>Min {stat.min}</span>
                      <span>Median {stat.median}</span>
                      <span>Maks {stat.max}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="control-group">
            <h2 className="group-heading">Lingkungan & Dukungan Belajar</h2>
            <div className="selects-grid">
              {SUPPORT_CATEGORICALS.map((key) => {
                const id = `sim-${key}`;
                return (
                  <div className="field-block" key={key}>
                    <label htmlFor={id} className="field-label">
                      {FEATURE_LABELS[key]}
                    </label>
                    <select
                      id={id}
                      className="select-input"
                      value={inputs[key]}
                      onChange={(e) => handleCategorical(key, e.target.value)}
                    >
                      {model.categoryOptions[key].map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="control-group">
            <h2 className="group-heading">Latar Belakang & Konteks Sekolah</h2>
            <div className="selects-grid">
              {BACKGROUND_CATEGORICALS.map((key) => {
                const id = `sim-${key}`;
                return (
                  <div className="field-block" key={key}>
                    <label htmlFor={id} className="field-label">
                      {FEATURE_LABELS[key]}
                    </label>
                    <select
                      id={id}
                      className="select-input"
                      value={inputs[key]}
                      onChange={(e) => handleCategorical(key, e.target.value)}
                    >
                      {model.categoryOptions[key].map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <aside className="panel panel-sticky" aria-live="polite">
          <h2 className="panel-title">Estimasi Exam Score</h2>
          <p className="panel-subtitle">
            {activeSourceLabel
              ? activeSourceLabel
              : "Skenario kustom terhadap profil baseline median dataset."}
          </p>

          <div className="score-readout">
            <div>
              <span className="score-number mono">{predicted.toFixed(1)}</span>
              <span className="score-max mono">/ 100</span>
            </div>
            <div className="score-meta">
              <div className={`${deltaClass} mono`}>
                {diffFromMean >= 0 ? "+" : ""}
                {diffFromMean.toFixed(1)} vs rata-rata ({meanScore})
              </div>
              {activeActualScore !== null && (
                <div className="mono">Nilai aktual CSV: {activeActualScore}</div>
              )}
            </div>
          </div>

          <div className="metric-strip">
            <div className="metric-box">
              <span className="metric-box-label">Posisi di Dataset</span>
              <span className="metric-box-value mono">Persentil ke-{percentile}</span>
            </div>
            <div className="metric-box">
              <span className="metric-box-label">Rentang Error (RMSE)</span>
              <span className="metric-box-value mono">
                ±{model.metrics.rmse.toFixed(2)} poin
              </span>
            </div>
          </div>

          <h3 className="group-heading">Faktor Penggerak dari Baseline</h3>
          {contributions.length === 0 ? (
            <p className="panel-subtitle">
              Semua input saat ini sama dengan profil median dataset (estimasi baseline{" "}
              <span className="mono">{model.baselinePrediction.toFixed(1)}</span>).
            </p>
          ) : (
            <div className="contrib-list">
              {contributions.map((item) => {
                const pct = Math.min(100, (Math.abs(item.delta) / maxAbsDelta) * 100);
                const isPos = item.delta >= 0;
                return (
                  <div className="contrib-row" key={item.key}>
                    <span className="contrib-name">
                      {item.label} ({item.currentDisplay})
                    </span>
                    <span
                      className="contrib-delta mono"
                      style={{ color: isPos ? "var(--accent)" : "var(--negative)" }}
                    >
                      {isPos ? "+" : ""}
                      {item.delta.toFixed(2)}
                    </span>
                    <div className="contrib-track" aria-hidden="true">
                      <div
                        className={`contrib-fill ${isPos ? "contrib-fill-pos" : "contrib-fill-neg"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {levers.length > 0 && (
            <>
              <h3 className="group-heading">Skenario Peningkatan Cepat</h3>
              <ul className="lever-list">
                {levers.map((lever) => (
                  <li className="lever-item" key={lever.label}>
                    <span>
                      {lever.label}{" "}
                      <strong className="mono" style={{ color: "var(--accent)" }}>
                        (+{lever.gain.toFixed(1)} poin)
                      </strong>
                    </span>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => onChange(lever.apply(inputs), null, null)}
                    >
                      Terapkan
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          <div className="model-footnote mono">
            Model: {model.algorithm}. Evaluasi test set ({model.testSize.toLocaleString("id-ID")} baris):
            R² = {model.metrics.r2.toFixed(3)}, MAE = {model.metrics.mae.toFixed(2)}, RMSE ={" "}
            {model.metrics.rmse.toFixed(2)}.
          </div>
        </aside>
      </div>
    </div>
  );
}
