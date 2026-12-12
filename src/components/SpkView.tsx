import { useEffect, useMemo, useState } from "react";
import {
  computeSpkRanking,
  DEFAULT_CRITERIA,
  parseUciStudentCsv,
  type CriterionKey,
  type SpkCriterion,
  type SpkMethod,
  type UciStudentRow,
} from "../utils/spkEngine";

const PAGE_SIZE = 15;

export function SpkView() {
  const [rows, setRows] = useState<UciStudentRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [method, setMethod] = useState<SpkMethod>("SAW");
  const [criteria, setCriteria] = useState<SpkCriterion[]>(DEFAULT_CRITERIA);
  const [schoolFilter, setSchoolFilter] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [showNormalized, setShowNormalized] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);

  const loadSpkDataset = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}data/uci-student-mat.csv`);
      if (!res.ok) {
        throw new Error(`Gagal memuat uci-student-mat.csv (HTTP ${res.status}).`);
      }
      const text = await res.text();
      setRows(parseUciStudentCsv(text));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses dataset SPK.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSpkDataset();
  }, []);

  const totalRawWeight = useMemo(
    () => criteria.reduce((sum, c) => sum + c.weight, 0),
    [criteria]
  );

  const rankedAll = useMemo(
    () => computeSpkRanking(rows, criteria, method),
    [rows, criteria, method]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rankedAll.filter((item) => {
      if (schoolFilter !== "ALL" && item.student.school !== schoolFilter) return false;
      if (q.length > 0) {
        const hay = `${item.student.id} ${item.student.school} ${item.student.sex} rank ${item.rank}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rankedAll, schoolFilter, search]);

  const topThree = rankedAll.slice(0, 3);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const updateWeight = (key: CriterionKey, weight: number) => {
    setCriteria((prev) => prev.map((c) => (c.key === key ? { ...c, weight } : c)));
    setPage(1);
  };

  const toggleType = (key: CriterionKey) => {
    setCriteria((prev) =>
      prev.map((c) =>
        c.key === key ? { ...c, type: c.type === "benefit" ? "cost" : "benefit" } : c
      )
    );
    setPage(1);
  };

  const resetWeights = () => {
    setCriteria(DEFAULT_CRITERIA);
    setPage(1);
  };

  const exportRankingCsv = () => {
    if (filtered.length === 0) return;
    const headers = [
      "Rank",
      "ID_Alternatif",
      "School",
      "Sex",
      "Age",
      "G3",
      "G2",
      "Studytime",
      "Absences",
      "Failures",
      "Skor_SAW",
      "Skor_TOPSIS",
    ];
    const lines = [
      headers.join(","),
      ...filtered.map((r) =>
        [
          r.rank,
          r.student.id,
          r.student.school,
          r.student.sex,
          r.student.age,
          r.student.G3,
          r.student.G2,
          r.student.studytime,
          r.student.absences,
          r.student.failures,
          r.sawScore.toFixed(4),
          r.topsisScore.toFixed(4),
        ].join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ranking-spk-${method.toLowerCase()}-uci-student-mat.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="eda-stack">
      <section className="page-intro">
        <h1>SPK Penentuan Siswa Berprestasi (SAW & TOPSIS)</h1>
        <p>
          Menggunakan dataset real{" "}
          <strong className="mono">UCI Machine Learning Repository (student-mat.csv)</strong> berisi{" "}
          {rows.length > 0 ? rows.length.toLocaleString("id-ID") : "395"} siswa nyata (Cortez & Silva,
          2008) dengan 3 kriteria Benefit dan 2 kriteria Cost.
        </p>
      </section>

      {loading ? (
        <div className="panel">
          <div className="state-box" role="status">
            <h3>Memuat dataset SPK...</h3>
            <p>Sedang membaca uci-student-mat.csv dan menghitung peringkat SAW & TOPSIS.</p>
          </div>
        </div>
      ) : error ? (
        <div className="panel">
          <div className="state-box state-error" role="alert">
            <h3>Gagal Memuat Dataset SPK</h3>
            <p>{error}</p>
            <button type="button" className="btn" onClick={() => void loadSpkDataset()}>
              Coba Muat Ulang
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="spk-top-grid">
            <section className="panel">
              <div className="spk-header-row">
                <div>
                  <h2 className="panel-title">Konfigurasi Metode & Bobot Kriteria</h2>
                  <p className="panel-subtitle">
                    Atur bobot dan sifat Benefit/Cost. Total bobot otomatis dinormalisasi menjadi 100%.
                  </p>
                </div>
                <div className="chart-controls" role="group" aria-label="Pilih metode SPK">
                  <button
                    type="button"
                    className={`btn ${method === "SAW" ? "btn-primary" : ""}`}
                    onClick={() => setMethod("SAW")}
                  >
                    Metode SAW
                  </button>
                  <button
                    type="button"
                    className={`btn ${method === "TOPSIS" ? "btn-primary" : ""}`}
                    onClick={() => setMethod("TOPSIS")}
                  >
                    Metode TOPSIS
                  </button>
                  <button type="button" className="btn" onClick={resetWeights}>
                    Reset Bobot
                  </button>
                </div>
              </div>

              <div className="spk-criteria-grid">
                {criteria.map((c) => {
                  const normPct = totalRawWeight > 0 ? (c.weight / totalRawWeight) * 100 : 20;
                  const id = `spk-w-${c.key}`;
                  return (
                    <div className="spk-crit-card" key={c.key}>
                      <div className="field-header">
                        <label htmlFor={id} className="field-label">
                          <span className="mono">{c.code}</span> {c.label}
                        </label>
                        <button
                          type="button"
                          className={`type-chip ${c.type === "benefit" ? "delta-positive" : "delta-negative"}`}
                          onClick={() => toggleType(c.key)}
                          title="Klik untuk mengganti sifat Benefit / Cost"
                        >
                          {c.type === "benefit" ? "Benefit" : "Cost"}
                        </button>
                      </div>
                      <input
                        id={id}
                        type="range"
                        className="range-input"
                        min={0}
                        max={100}
                        step={5}
                        value={c.weight}
                        onChange={(e) => updateWeight(c.key, Number(e.target.value))}
                      />
                      <div className="range-bounds mono">
                        <span>Bobot mentah: {c.weight}</span>
                        <span>Normalisasi: {normPct.toFixed(1)}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="model-footnote mono">
                Rumus aktif ({method}):{" "}
                {method === "SAW"
                  ? "Benefit r_ij = x_ij / max(x_j); Cost r_ij = min(x_j + 1) / (x_ij + 1); V_i = sum(w_j * r_ij)."
                  : "Normalisasi vektor r_ij = x_ij / sqrt(sum(x^2)), jarak Euclidean D+ & D- terhadap solusi ideal, C_i = D- / (D+ + D-)."}
              </div>
            </section>

            <section className="panel">
              <h2 className="panel-title">3 Kandidat Teratas ({method})</h2>
              <p className="panel-subtitle">
                Peringkat tertinggi dari seluruh {rows.length} alternatif siswa nyata di dataset UCI.
              </p>

              <div className="podium-list">
                {topThree.map((item) => (
                  <div className="podium-card" key={item.student.id}>
                    <div className="podium-rank mono">#{item.rank}</div>
                    <div className="podium-body">
                      <div className="podium-title">
                        <strong className="mono">{item.student.id}</strong>
                        <span className="podium-meta">
                          Sekolah {item.student.school}, {item.student.sex}, usia {item.student.age} thn
                        </span>
                      </div>
                      <div className="podium-metrics mono">
                        <span>G3: {item.student.G3}/20</span>
                        <span>G2: {item.student.G2}/20</span>
                        <span>Belajar: {item.student.studytime}/4</span>
                        <span>Absen: {item.student.absences}</span>
                        <span>Gagal: {item.student.failures}</span>
                      </div>
                    </div>
                    <div className="podium-score mono">
                      <span className="podium-score-val">{item.score.toFixed(4)}</span>
                      <span className="podium-score-label">
                        {method === "SAW" ? "Skor V" : "Skor C"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section className="panel">
            <div className="explorer-toolbar">
              <div className="toolbar-field">
                <label htmlFor="spk-search" className="field-label">
                  Cari ID Alternatif / Sekolah
                </label>
                <input
                  id="spk-search"
                  type="text"
                  className="text-input"
                  placeholder="Contoh: A-048, GP, MS"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>

              <div className="toolbar-field" style={{ maxWidth: "180px" }}>
                <label htmlFor="spk-school" className="field-label">
                  Filter Sekolah
                </label>
                <select
                  id="spk-school"
                  className="select-input"
                  value={schoolFilter}
                  onChange={(e) => {
                    setSchoolFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="ALL">Semua (GP & MS)</option>
                  <option value="GP">Gabriel Pereira (GP)</option>
                  <option value="MS">Mousinho da Silveira (MS)</option>
                </select>
              </div>

              <div className="toolbar-actions">
                <button
                  type="button"
                  className={`btn ${showNormalized ? "btn-active" : ""}`}
                  onClick={() => setShowNormalized((prev) => !prev)}
                >
                  {showNormalized ? "Tampilkan Nilai Asli" : "Lihat Matriks Normalisasi"}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={filtered.length === 0}
                  onClick={exportRankingCsv}
                >
                  Unduh Ranking ({filtered.length})
                </button>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="state-box" role="status">
                <h3>Tidak ada kandidat yang cocok</h3>
                <p>Ubah kata kunci pencarian atau pilih "Semua" pada filter sekolah.</p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setSearch("");
                    setSchoolFilter("ALL");
                    setPage(1);
                  }}
                >
                  Reset Filter
                </button>
              </div>
            ) : (
              <>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Rank</th>
                        <th>Alternatif</th>
                        <th>Sekolah</th>
                        <th>C1: G3</th>
                        <th>C2: G2</th>
                        <th>C3: Belajar</th>
                        <th>C4: Absen</th>
                        <th>C5: Gagal</th>
                        <th>Skor SAW</th>
                        <th>Skor TOPSIS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageItems.map((item) => (
                        <tr key={item.student.id}>
                          <td className="mono">
                            <strong>#{item.rank}</strong>
                          </td>
                          <td className="mono">{item.student.id}</td>
                          <td>{item.student.school}</td>
                          <td className="mono">
                            {showNormalized ? item.normalized.G3.toFixed(3) : item.student.G3}
                          </td>
                          <td className="mono">
                            {showNormalized ? item.normalized.G2.toFixed(3) : item.student.G2}
                          </td>
                          <td className="mono">
                            {showNormalized
                              ? item.normalized.studytime.toFixed(3)
                              : item.student.studytime}
                          </td>
                          <td className="mono">
                            {showNormalized
                              ? item.normalized.absences.toFixed(3)
                              : item.student.absences}
                          </td>
                          <td className="mono">
                            {showNormalized
                              ? item.normalized.failures.toFixed(3)
                              : item.student.failures}
                          </td>
                          <td className="mono">
                            <strong style={{ color: method === "SAW" ? "var(--accent)" : undefined }}>
                              {item.sawScore.toFixed(4)}
                            </strong>
                          </td>
                          <td className="mono">
                            <strong style={{ color: method === "TOPSIS" ? "var(--accent)" : undefined }}>
                              {item.topsisScore.toFixed(4)}
                            </strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="pagination-bar">
                  <span className="mono">
                    Menampilkan {(safePage - 1) * PAGE_SIZE + 1} sampai{" "}
                    {Math.min(safePage * PAGE_SIZE, filtered.length)} dari {filtered.length} kandidat
                  </span>
                  <div className="pagination-buttons">
                    <button
                      type="button"
                      className="btn"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Sebelumnya
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Berikutnya
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
