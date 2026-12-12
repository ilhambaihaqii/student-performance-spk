import { useState } from "react";
import type { CategoricalFeature, EdaArtifact, NumericFeature } from "../types";
import { CATEGORICAL_FEATURES, FEATURE_LABELS, NUMERIC_FEATURES } from "../utils/predictor";

interface AnalysisViewProps {
  eda: EdaArtifact;
}

export function AnalysisView({ eda }: AnalysisViewProps) {
  const [selectedTrend, setSelectedTrend] = useState<NumericFeature>("Attendance");
  const [selectedCat, setSelectedCat] = useState<CategoricalFeature>("Access_to_Resources");
  const [hoveredBin, setHoveredBin] = useState<number | null>(null);
  const [hoveredPoint, setHoveredPoint] = useState<number | null>(null);

  const trendData = eda.numericTrends[selectedTrend] ?? [];
  const catData = eda.categoricalBreakdowns[selectedCat] ?? [];
  const maxHistCount = Math.max(1, ...eda.scoreHistogram.map((b) => b.count));

  // Trend chart scales
  const trendMinX = trendData.length > 0 ? trendData[0].x : 0;
  const trendMaxX = trendData.length > 0 ? trendData[trendData.length - 1].x : 1;
  const trendScores = trendData.map((d) => d.meanScore);
  const trendMinY = trendScores.length > 0 ? Math.floor(Math.min(...trendScores) - 1) : 60;
  const trendMaxY = trendScores.length > 0 ? Math.ceil(Math.max(...trendScores) + 1) : 80;

  const chartW = 580;
  const chartH = 240;
  const pad = { top: 18, right: 20, bottom: 36, left: 44 };
  const plotW = chartW - pad.left - pad.right;
  const plotH = chartH - pad.top - pad.bottom;

  const mapX = (x: number) =>
    pad.left + ((x - trendMinX) / Math.max(1, trendMaxX - trendMinX)) * plotW;
  const mapY = (y: number) =>
    pad.top + plotH - ((y - trendMinY) / Math.max(1, trendMaxY - trendMinY)) * plotH;

  const polylinePoints = trendData.map((pt) => `${mapX(pt.x).toFixed(1)},${mapY(pt.meanScore).toFixed(1)}`).join(" ");

  const missingEntries = Object.entries(eda.missingCounts);
  const examStat = eda.numericStats.Exam_Score;

  return (
    <div className="eda-stack">
      <section className="page-intro">
        <h1>Analisis Faktor & Sebaran Nilai</h1>
        <p>
          Ringkasan statistik langsung dari {eda.rowCount.toLocaleString("id-ID")} siswa dan{" "}
          {eda.columnCount} variabel pada file StudentPerformanceFactors.csv (rata-rata nilai{" "}
          <span className="mono">{examStat.mean}</span>, median{" "}
          <span className="mono">{examStat.median}</span>, rentang{" "}
          <span className="mono">
            {examStat.min} sampai {examStat.max}
          </span>
          ).
        </p>
      </section>

      <div className="eda-two-col">
        <section className="panel">
          <h2 className="panel-title">
            Faktor numerik mana yang paling kuat berkorelasi dengan Exam Score?
          </h2>
          <p className="panel-subtitle">
            Korelasi linear Pearson (r) antara setiap variabel numerik dengan nilai ujian akhir.
          </p>
          <div className="contrib-list">
            {eda.correlations.map((item) => {
              const pct = Math.min(100, Math.abs(item.r) * 100);
              const isPos = item.r >= 0;
              return (
                <div className="contrib-row" key={item.feature}>
                  <span className="contrib-name">{FEATURE_LABELS[item.feature]}</span>
                  <span
                    className="contrib-delta mono"
                    style={{ color: isPos ? "var(--accent)" : "var(--negative)" }}
                  >
                    r = {item.r >= 0 ? "+" : ""}
                    {item.r.toFixed(3)}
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
          <p className="chart-caption">
            Kehadiran (Attendance) dan jam belajar (Hours Studied) memiliki hubungan positif paling kuat
            dibanding faktor numerik lainnya.
          </p>
        </section>

        <section className="panel">
          <h2 className="panel-title">
            Bagaimana sebaran nilai ujian dari {eda.rowCount.toLocaleString("id-ID")} siswa?
          </h2>
          <p className="panel-subtitle">
            {hoveredBin !== null
              ? `Rentang ${eda.scoreHistogram[hoveredBin].range}: ${eda.scoreHistogram[hoveredBin].count.toLocaleString("id-ID")} siswa`
              : `Arahkan kursor ke batang untuk melihat jumlah siswa per rentang nilai (standar deviasi ${examStat.std}).`}
          </p>
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="svg-chart"
            role="img"
            aria-label="Histogram sebaran Exam Score"
          >
            {[0, 0.5, 1].map((ratio) => {
              const y = pad.top + plotH * (1 - ratio);
              const val = Math.round(maxHistCount * ratio);
              return (
                <g key={ratio}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={chartW - pad.right}
                    y2={y}
                    stroke="var(--border)"
                    strokeDasharray={ratio === 0 ? undefined : "3 3"}
                  />
                  <text
                    x={pad.left - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="var(--text-muted)"
                    className="mono"
                  >
                    {val}
                  </text>
                </g>
              );
            })}
            {eda.scoreHistogram.map((bin, idx) => {
              const barGap = 3;
              const barW = plotW / eda.scoreHistogram.length - barGap;
              const barH = (bin.count / maxHistCount) * plotH;
              const x = pad.left + idx * (barW + barGap);
              const y = pad.top + plotH - barH;
              const isHovered = hoveredBin === idx;
              return (
                <g
                  key={bin.range}
                  onMouseEnter={() => setHoveredBin(idx)}
                  onMouseLeave={() => setHoveredBin(null)}
                >
                  <rect
                    x={x}
                    y={y}
                    width={Math.max(2, barW)}
                    height={barH}
                    rx={2}
                    fill={isHovered ? "var(--negative)" : "var(--accent)"}
                  />
                  {idx % 4 === 0 && (
                    <text
                      x={x + barW / 2}
                      y={chartH - 12}
                      textAnchor="middle"
                      fontSize="11"
                      fill="var(--text-muted)"
                      className="mono"
                    >
                      {bin.start}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          <p className="chart-caption">
            Sebagian besar siswa berada di rentang 65 hingga 70 (kuartil bawah {examStat.q25}, kuartil atas{" "}
            {examStat.q75}).
          </p>
        </section>
      </div>

      <section className="panel">
        <h2 className="panel-title">
          Bagaimana tren rata-rata nilai ujian berdasarkan {FEATURE_LABELS[selectedTrend]}?
        </h2>
        <p className="panel-subtitle">
          {hoveredPoint !== null && trendData[hoveredPoint]
            ? `${FEATURE_LABELS[selectedTrend]} = ${trendData[hoveredPoint].x}: rata-rata nilai ${trendData[hoveredPoint].meanScore} (n = ${trendData[hoveredPoint].count} siswa)`
            : "Pilih faktor numerik di bawah untuk melihat rata-rata Exam Score pada setiap nilai (minimal 5 siswa per titik)."}
        </p>

        <div className="chart-controls" role="group" aria-label="Pilih faktor numerik">
          {NUMERIC_FEATURES.map((feat) => (
            <button
              key={feat}
              type="button"
              className={`btn ${selectedTrend === feat ? "btn-active" : ""}`}
              onClick={() => {
                setSelectedTrend(feat);
                setHoveredPoint(null);
              }}
            >
              {FEATURE_LABELS[feat]}
            </button>
          ))}
        </div>

        <svg
          viewBox={`0 0 ${chartW} ${chartH}`}
          className="svg-chart"
          role="img"
          aria-label={`Grafik tren rata-rata Exam Score terhadap ${FEATURE_LABELS[selectedTrend]}`}
        >
          {[0, 0.5, 1].map((ratio) => {
            const val = trendMinY + (trendMaxY - trendMinY) * ratio;
            const y = mapY(val);
            return (
              <g key={ratio}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={chartW - pad.right}
                  y2={y}
                  stroke="var(--border)"
                  strokeDasharray={ratio === 0 ? undefined : "3 3"}
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="var(--text-muted)"
                  className="mono"
                >
                  {val.toFixed(0)}
                </text>
              </g>
            );
          })}

          {trendData.length > 1 && (
            <polyline
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2.5"
              points={polylinePoints}
            />
          )}

          {trendData.map((pt, idx) => {
            const cx = mapX(pt.x);
            const cy = mapY(pt.meanScore);
            const isHovered = hoveredPoint === idx;
            return (
              <g
                key={pt.x}
                onMouseEnter={() => setHoveredPoint(idx)}
                onMouseLeave={() => setHoveredPoint(null)}
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 6 : 3.8}
                  fill={isHovered ? "var(--negative)" : "var(--surface)"}
                  stroke={isHovered ? "var(--negative)" : "var(--accent)"}
                  strokeWidth="2"
                />
              </g>
            );
          })}

          <text
            x={pad.left}
            y={chartH - 10}
            fontSize="11"
            fill="var(--text-muted)"
            className="mono"
          >
            {trendMinX}
          </text>
          <text
            x={chartW - pad.right}
            y={chartH - 10}
            textAnchor="end"
            fontSize="11"
            fill="var(--text-muted)"
            className="mono"
          >
            {trendMaxX}
          </text>
        </svg>
      </section>

      <div className="eda-two-col">
        <section className="panel">
          <h2 className="panel-title">
            Bagaimana perbandingan rata-rata nilai antar kelompok faktor kategorikal?
          </h2>
          <p className="panel-subtitle">
            Pilih variabel kategorikal untuk membandingkan rata-rata nilai dan jumlah siswa tiap kelompok.
          </p>

          <div className="field-block" style={{ marginBottom: "1.1rem", maxWidth: "340px" }}>
            <label htmlFor="cat-factor-select" className="field-label">
              Faktor Kategorikal
            </label>
            <select
              id="cat-factor-select"
              className="select-input"
              value={selectedCat}
              onChange={(e) => setSelectedCat(e.target.value as CategoricalFeature)}
            >
              {CATEGORICAL_FEATURES.map((feat) => (
                <option key={feat} value={feat}>
                  {FEATURE_LABELS[feat]}
                </option>
              ))}
            </select>
          </div>

          <div className="cat-bar-list">
            {catData.map((row) => {
              // Scale relative to 55..75 window so meaningful differences are legible
              const widthPct = Math.max(8, Math.min(100, ((row.meanScore - 60) / 15) * 100));
              return (
                <div key={row.category}>
                  <div className="cat-bar-header">
                    <strong>{row.category}</strong>
                    <span className="mono">
                      Rata-rata {row.meanScore.toFixed(2)} (n = {row.count.toLocaleString("id-ID")})
                    </span>
                  </div>
                  <div className="cat-bar-track" aria-hidden="true">
                    <div className="cat-bar-fill" style={{ width: `${widthPct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel">
          <h2 className="panel-title">Catatan Kualitas Data (Nilai Kosong)</h2>
          <p className="panel-subtitle">
            Kolom berikut memiliki data kosong pada file CSV asli dan diisi dengan nilai modus saat
            pelatihan model regresi.
          </p>
          {missingEntries.length === 0 ? (
            <p className="panel-subtitle">Tidak ada nilai kosong pada dataset ini.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Kolom</th>
                    <th>Jumlah Kosong</th>
                    <th>Persentase</th>
                  </tr>
                </thead>
                <tbody>
                  {missingEntries.map(([col, count]) => (
                    <tr key={col}>
                      <td>{col}</td>
                      <td className="mono">{count}</td>
                      <td className="mono">{((count / eda.rowCount) * 100).toFixed(2)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
