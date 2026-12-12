import { useEffect, useMemo, useRef, useState } from "react";
import type { StudentInputs, StudentRecord } from "../types";
import { parseStudentCsv } from "../utils/predictor";

interface DataExplorerViewProps {
  onSendToSimulator: (inputs: StudentInputs, sourceLabel: string, actualScore: number) => void;
}

type SortKey =
  | "rowNumber"
  | "Exam_Score"
  | "Hours_Studied"
  | "Attendance"
  | "Previous_Scores"
  | "Tutoring_Sessions";

const PAGE_SIZE = 25;

export function DataExplorerView({ onSendToSimulator }: DataExplorerViewProps) {
  const [records, setRecords] = useState<StudentRecord[]>([]);
  const [datasetName, setDatasetName] = useState<string>("StudentPerformanceFactors.csv");
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState<string>("");
  const [schoolFilter, setSchoolFilter] = useState<string>("ALL");
  const [resourceFilter, setResourceFilter] = useState<string>("ALL");
  const [minScore, setMinScore] = useState<string>("");
  const [sortKey, setSortKey] = useState<SortKey>("rowNumber");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState<number>(1);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadDefaultCsv = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}data/StudentPerformanceFactors.csv`);
      if (!res.ok) {
        throw new Error(`Gagal memuat file CSV (HTTP ${res.status}).`);
      }
      const text = await res.text();
      const parsed = parseStudentCsv(text);
      setRecords(parsed);
      setDatasetName("StudentPerformanceFactors.csv");
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan saat membaca CSV.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDefaultCsv();
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const text = await file.text();
      const parsed = parseStudentCsv(text);
      setRecords(parsed);
      setDatasetName(file.name);
      setPage(1);
    } catch (err) {
      setError(
        err instanceof Error
          ? `File "${file.name}" tidak dapat diproses: ${err.message}`
          : "File CSV tidak valid."
      );
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minVal = minScore.trim() === "" ? null : Number(minScore);

    const out = records.filter((row) => {
      if (schoolFilter !== "ALL" && row.School_Type !== schoolFilter) return false;
      if (resourceFilter !== "ALL" && row.Access_to_Resources !== resourceFilter) return false;
      if (minVal !== null && Number.isFinite(minVal) && row.Exam_Score < minVal) return false;
      if (q.length > 0) {
        const hay = `${row.rowNumber} ${row.School_Type} ${row.Gender} ${row.Parental_Education_Level} ${row.Peer_Influence} ${row.Motivation_Level}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    out.sort((a, b) => {
      const diff = a[sortKey] - b[sortKey];
      return sortDir === "asc" ? diff : -diff;
    });

    return out;
  }, [records, search, schoolFilter, resourceFilter, minScore, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "rowNumber" ? "asc" : "desc");
    }
    setPage(1);
  };

  const resetFilters = () => {
    setSearch("");
    setSchoolFilter("ALL");
    setResourceFilter("ALL");
    setMinScore("");
    setPage(1);
  };

  const exportFilteredCsv = () => {
    if (filtered.length === 0) return;
    const headers = [
      "Hours_Studied",
      "Attendance",
      "Parental_Involvement",
      "Access_to_Resources",
      "Extracurricular_Activities",
      "Sleep_Hours",
      "Previous_Scores",
      "Motivation_Level",
      "Internet_Access",
      "Tutoring_Sessions",
      "Family_Income",
      "Teacher_Quality",
      "School_Type",
      "Peer_Influence",
      "Physical_Activity",
      "Learning_Disabilities",
      "Parental_Education_Level",
      "Distance_from_Home",
      "Gender",
      "Exam_Score",
    ] as const;

    const csvLines = [
      headers.join(","),
      ...filtered.map((row) => headers.map((h) => String(row[h])).join(",")),
    ];
    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `filtered-${datasetName}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const sortIndicator = (key: SortKey) => {
    if (sortKey !== key) return "";
    return sortDir === "asc" ? " ▲" : " ▼";
  };

  return (
    <div>
      <section className="page-intro">
        <h1>Eksplorasi Data Mentah</h1>
        <p>
          Telusuri, saring, dan urutkan seluruh baris dari{" "}
          <strong className="mono">{datasetName}</strong>. Klik "Uji di Simulator" pada baris mana
          pun untuk memuat profil siswa tersebut ke kalkulator prediksi.
        </p>
      </section>

      <div className="panel">
        <div className="explorer-toolbar">
          <div className="toolbar-field">
            <label htmlFor="exp-search" className="field-label">
              Cari baris / atribut
            </label>
            <input
              id="exp-search"
              type="text"
              className="text-input"
              placeholder="Contoh: Private, College, 42"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="toolbar-field" style={{ maxWidth: "170px" }}>
            <label htmlFor="exp-school" className="field-label">
              Jenis Sekolah
            </label>
            <select
              id="exp-school"
              className="select-input"
              value={schoolFilter}
              onChange={(e) => {
                setSchoolFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">Semua</option>
              <option value="Public">Public</option>
              <option value="Private">Private</option>
            </select>
          </div>

          <div className="toolbar-field" style={{ maxWidth: "180px" }}>
            <label htmlFor="exp-resource" className="field-label">
              Akses Sumber Belajar
            </label>
            <select
              id="exp-resource"
              className="select-input"
              value={resourceFilter}
              onChange={(e) => {
                setResourceFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">Semua</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div className="toolbar-field" style={{ maxWidth: "150px" }}>
            <label htmlFor="exp-min-score" className="field-label">
              Nilai Minimal
            </label>
            <input
              id="exp-min-score"
              type="number"
              min={0}
              max={100}
              className="text-input mono"
              placeholder="0 - 100"
              value={minScore}
              onChange={(e) => {
                setMinScore(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="toolbar-actions">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              id="csv-upload-input"
              onChange={handleUpload}
            />
            <button
              type="button"
              className="btn"
              onClick={() => fileInputRef.current?.click()}
            >
              Unggah CSV
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={filtered.length === 0 || loading}
              onClick={exportFilteredCsv}
            >
              Unduh CSV ({filtered.length.toLocaleString("id-ID")})
            </button>
          </div>
        </div>

        {loading ? (
          <div className="state-box" role="status">
            <h3>Memuat data siswa...</h3>
            <p>Sedang membaca dan memproses baris CSV di browser.</p>
          </div>
        ) : error ? (
          <div className="state-box state-error" role="alert">
            <h3>Gagal Memuat Dataset</h3>
            <p>{error}</p>
            <button type="button" className="btn" onClick={() => void loadDefaultCsv()}>
              Muat Ulang Dataset Bawaan
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="state-box" role="status">
            <h3>Tidak ada baris yang cocok dengan filter</h3>
            <p>
              Filter saat ini menyaring semua {records.length.toLocaleString("id-ID")} siswa. Ubah kata
              kunci atau reset filter untuk melihat data kembali.
            </p>
            <button type="button" className="btn btn-primary" onClick={resetFilters}>
              Reset Semua Filter
            </button>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>
                      <button type="button" className="sort-btn" onClick={() => toggleSort("rowNumber")}>
                        #{sortIndicator("rowNumber")}
                      </button>
                    </th>
                    <th>
                      <button type="button" className="sort-btn" onClick={() => toggleSort("Exam_Score")}>
                        Exam Score{sortIndicator("Exam_Score")}
                      </button>
                    </th>
                    <th>
                      <button type="button" className="sort-btn" onClick={() => toggleSort("Attendance")}>
                        Kehadiran{sortIndicator("Attendance")}
                      </button>
                    </th>
                    <th>
                      <button type="button" className="sort-btn" onClick={() => toggleSort("Hours_Studied")}>
                        Jam Belajar{sortIndicator("Hours_Studied")}
                      </button>
                    </th>
                    <th>
                      <button type="button" className="sort-btn" onClick={() => toggleSort("Previous_Scores")}>
                        Nilai Lalu{sortIndicator("Previous_Scores")}
                      </button>
                    </th>
                    <th>
                      <button type="button" className="sort-btn" onClick={() => toggleSort("Tutoring_Sessions")}>
                        Sesi Les{sortIndicator("Tutoring_Sessions")}
                      </button>
                    </th>
                    <th>Sumber Belajar</th>
                    <th>Sekolah</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row) => (
                    <tr key={row.rowNumber}>
                      <td className="mono">{row.rowNumber}</td>
                      <td className="mono">
                        <strong>{row.Exam_Score}</strong>
                      </td>
                      <td className="mono">{row.Attendance}%</td>
                      <td className="mono">{row.Hours_Studied} jam</td>
                      <td className="mono">{row.Previous_Scores}</td>
                      <td className="mono">{row.Tutoring_Sessions}</td>
                      <td>{row.Access_to_Resources}</td>
                      <td>{row.School_Type}</td>
                      <td>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            const { rowNumber, Exam_Score, ...inputsOnly } = row;
                            onSendToSimulator(
                              inputsOnly,
                              `Baris #${rowNumber} dari ${datasetName} (nilai aktual ${Exam_Score})`,
                              Exam_Score
                            );
                          }}
                        >
                          Uji di Simulator
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination-bar">
              <span className="mono">
                Menampilkan {(safePage - 1) * PAGE_SIZE + 1} sampai{" "}
                {Math.min(safePage * PAGE_SIZE, filtered.length)} dari{" "}
                {filtered.length.toLocaleString("id-ID")} baris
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
      </div>
    </div>
  );
}
