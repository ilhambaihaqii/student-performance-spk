import { useEffect, useState } from "react";
import modelData from "./data/model.json";
import edaData from "./data/eda.json";
import type { EdaArtifact, ModelArtifact, StudentInputs } from "./types";
import { SimulatorView } from "./components/SimulatorView";
import { AnalysisView } from "./components/AnalysisView";
import { DataExplorerView } from "./components/DataExplorerView";
import { SpkView } from "./components/SpkView";

type TabId = "spk" | "simulator" | "analysis" | "explorer";

const model = modelData as ModelArtifact;
const eda = edaData as EdaArtifact;

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>("spk");
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = window.localStorage.getItem("spf-theme");
    return saved === "dark" ? "dark" : "light";
  });

  const [simInputs, setSimInputs] = useState<StudentInputs>({ ...model.baseline });
  const [sourceLabel, setSourceLabel] = useState<string | null>("Baseline median dataset");
  const [actualScore, setActualScore] = useState<number | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    window.localStorage.setItem("spf-theme", theme);
  }, [theme]);

  const handleSimChange = (
    next: StudentInputs,
    label: string | null = null,
    actual: number | null = null
  ) => {
    setSimInputs(next);
    setSourceLabel(label);
    setActualScore(actual);
  };

  const handleSendToSimulator = (
    inputs: StudentInputs,
    label: string,
    actual: number
  ) => {
    setSimInputs(inputs);
    setSourceLabel(label);
    setActualScore(actual);
    setActiveTab("simulator");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div>
      <header className="site-header">
        <div className="header-inner">
          <div className="brand-block">
            <p className="brand-title">Analisis Performa Siswa</p>
            <span className="brand-sub mono">
              StudentPerformanceFactors.csv ({eda.rowCount.toLocaleString("id-ID")} baris)
            </span>
          </div>

          <div className="header-controls">
            <nav className="primary-nav" aria-label="Navigasi utama">
              <button
                type="button"
                className="nav-tab"
                aria-current={activeTab === "spk" ? "page" : undefined}
                onClick={() => setActiveTab("spk")}
              >
                SPK (SAW & TOPSIS)
              </button>
              <button
                type="button"
                className="nav-tab"
                aria-current={activeTab === "simulator" ? "page" : undefined}
                onClick={() => setActiveTab("simulator")}
              >
                Simulator
              </button>
              <button
                type="button"
                className="nav-tab"
                aria-current={activeTab === "analysis" ? "page" : undefined}
                onClick={() => setActiveTab("analysis")}
              >
                Analisis Faktor
              </button>
              <button
                type="button"
                className="nav-tab"
                aria-current={activeTab === "explorer" ? "page" : undefined}
                onClick={() => setActiveTab("explorer")}
              >
                Eksplorasi Data
              </button>
            </nav>

            <button
              type="button"
              className="theme-toggle"
              aria-label={theme === "light" ? "Aktifkan mode gelap" : "Aktifkan mode terang"}
              onClick={() => setTheme((prev) => (prev === "light" ? "dark" : "light"))}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                {theme === "light" ? (
                  <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z" />
                ) : (
                  <>
                    <circle cx="12" cy="12" r="5" />
                    <line x1="12" y1="1" x2="12" y2="3" />
                    <line x1="12" y1="21" x2="12" y2="23" />
                    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                    <line x1="1" y1="12" x2="3" y2="12" />
                    <line x1="21" y1="12" x2="23" y2="12" />
                    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                  </>
                )}
              </svg>
              <span>{theme === "light" ? "Gelap" : "Terang"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="page-main">
        {activeTab === "spk" && <SpkView />}
        {activeTab === "simulator" && (
          <SimulatorView
            model={model}
            eda={eda}
            inputs={simInputs}
            activeSourceLabel={sourceLabel}
            activeActualScore={actualScore}
            onChange={handleSimChange}
          />
        )}
        {activeTab === "analysis" && <AnalysisView eda={eda} />}
        {activeTab === "explorer" && (
          <DataExplorerView onSendToSimulator={handleSendToSimulator} />
        )}
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <span>
            Sumber data: StudentPerformanceFactors.csv ({eda.rowCount.toLocaleString("id-ID")} observasi,{" "}
            {eda.columnCount} kolom).
          </span>
          <span className="mono">
            Ridge Regression R² {model.metrics.r2.toFixed(3)} | RMSE {model.metrics.rmse.toFixed(2)}
          </span>
        </div>
      </footer>
    </div>
  );
}
