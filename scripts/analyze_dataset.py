import json
import math
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

CSV_PATH = Path(r"c:\Users\lenovo\Downloads\StudentPerformanceFactors.csv")
OUT_DIR = Path(r"C:\Users\lenovo\.gemini\antigravity\scratch\student-performance-app\src\data")
PUBLIC_DATA_DIR = Path(r"C:\Users\lenovo\.gemini\antigravity\scratch\student-performance-app\public\data")

OUT_DIR.mkdir(parents=True, exist_ok=True)
PUBLIC_DATA_DIR.mkdir(parents=True, exist_ok=True)

df = pd.read_csv(CSV_PATH)

# Copy raw CSV to public/data so the app can load all 6,607 real rows
(PUBLIC_DATA_DIR / "StudentPerformanceFactors.csv").write_bytes(CSV_PATH.read_bytes())

target_col = "Exam_Score"
numeric_cols = [
    "Hours_Studied",
    "Attendance",
    "Sleep_Hours",
    "Previous_Scores",
    "Tutoring_Sessions",
    "Physical_Activity",
]
categorical_cols = [
    "Parental_Involvement",
    "Access_to_Resources",
    "Extracurricular_Activities",
    "Motivation_Level",
    "Internet_Access",
    "Family_Income",
    "Teacher_Quality",
    "School_Type",
    "Peer_Influence",
    "Learning_Disabilities",
    "Parental_Education_Level",
    "Distance_from_Home",
    "Gender",
]

# Missing values summary
missing_counts = {col: int(df[col].isna().sum()) for col in df.columns if df[col].isna().sum() > 0}

# Basic numeric stats
numeric_stats = {}
for col in numeric_cols + [target_col]:
    s = df[col].dropna()
    numeric_stats[col] = {
        "min": float(s.min()),
        "max": float(s.max()),
        "mean": round(float(s.mean()), 2),
        "median": float(s.median()),
        "std": round(float(s.std()), 2),
        "q25": float(s.quantile(0.25)),
        "q75": float(s.quantile(0.75)),
    }

# Pearson correlations with Exam_Score
correlations = []
for col in numeric_cols:
    r = float(df[[col, target_col]].corr().iloc[0, 1])
    correlations.append({"feature": col, "r": round(r, 4)})
correlations.sort(key=lambda x: abs(x["r"]), reverse=True)

# Exam score histogram (bins of width 2 from 54 to 102)
scores = df[target_col].dropna().to_numpy()
hist_counts, hist_edges = np.histogram(scores, bins=range(55, 103, 2))
score_histogram = [
    {
        "range": f"{int(hist_edges[i])}-{int(hist_edges[i+1]-1)}",
        "start": int(hist_edges[i]),
        "end": int(hist_edges[i+1] - 1),
        "count": int(hist_counts[i]),
    }
    for i in range(len(hist_counts))
]

# Sorted scores array for exact percentile calculation (sampled every 10th + endpoints or exact counts)
score_freq = df[target_col].value_counts().sort_index()
score_distribution = [{"score": int(k), "count": int(v)} for k, v in score_freq.items()]

# Binned trend data for each numeric feature vs Exam_Score
numeric_trends = {}
for col in numeric_cols:
    grp = df.groupby(col)[target_col].agg(["mean", "count"]).reset_index()
    # Keep values with at least 5 students so averages are stable
    grp = grp[grp["count"] >= 5].sort_values(col)
    numeric_trends[col] = [
        {
            "x": float(row[col]),
            "meanScore": round(float(row["mean"]), 2),
            "count": int(row["count"]),
        }
        for _, row in grp.iterrows()
    ]

# Categorical group breakdowns
categorical_breakdowns = {}
for col in categorical_cols:
    sub = df[[col, target_col]].dropna()
    grp = sub.groupby(col)[target_col].agg(["mean", "median", "count"]).reset_index()
    grp = grp.sort_values("mean", ascending=False)
    categorical_breakdowns[col] = [
        {
            "category": str(row[col]),
            "meanScore": round(float(row["mean"]), 2),
            "medianScore": float(row["median"]),
            "count": int(row["count"]),
        }
        for _, row in grp.iterrows()
    ]

# Train Ridge Regression model
X = df[numeric_cols + categorical_cols].copy()
y = df[target_col].copy()

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

# Fill missing categorical with mode from train
modes = {}
for col in categorical_cols:
    mode_val = str(X_train[col].mode().iloc[0])
    modes[col] = mode_val
    X_train[col] = X_train[col].fillna(mode_val)
    X_test[col] = X_test[col].fillna(mode_val)

ohe = OneHotEncoder(sparse_output=False, handle_unknown="ignore")
preprocessor = ColumnTransformer(
    transformers=[
        ("num", SimpleImputer(strategy="median"), numeric_cols),
        ("cat", ohe, categorical_cols),
    ]
)

model = Pipeline([
    ("prep", preprocessor),
    ("reg", Ridge(alpha=1.0, random_state=42)),
])

model.fit(X_train, y_train)
y_pred = model.predict(X_test)

r2 = float(r2_score(y_test, y_pred))
mae = float(mean_absolute_error(y_test, y_pred))
rmse = float(math.sqrt(mean_squared_error(y_test, y_pred)))

reg = model.named_steps["reg"]
fitted_ohe = model.named_steps["prep"].named_transformers_["cat"]
coefs = reg.coef_

numeric_weights = {}
for i, col in enumerate(numeric_cols):
    numeric_weights[col] = round(float(coefs[i]), 6)

categorical_weights = {}
offset = len(numeric_cols)
for col, cats in zip(categorical_cols, fitted_ohe.categories_):
    cat_map = {}
    for cat in cats:
        cat_map[str(cat)] = round(float(coefs[offset]), 6)
        offset += 1
    categorical_weights[col] = cat_map

# Real sample presets from actual rows in the CSV (1-based CSV row index excluding header)
def extract_row(idx: int, label: str, description: str):
    row = df.iloc[idx]
    values = {}
    for col in numeric_cols:
        values[col] = float(row[col])
    for col in categorical_cols:
        val = row[col]
        values[col] = modes[col] if pd.isna(val) else str(val)
    return {
        "id": f"row-{idx + 1}",
        "rowNumber": int(idx + 1),
        "label": label,
        "description": description,
        "actualScore": int(row[target_col]),
        "values": values,
    }

# Pick 3 representative real rows: near median, high achiever (~80), at-risk (~59)
complete_df = df.dropna()
median_idx = int((complete_df[target_col] - complete_df[target_col].median()).abs().idxmin())
high_idx = int(complete_df[complete_df[target_col] == 80].index[0])
low_idx = int(complete_df[complete_df[target_col] == 59].index[0])

presets = [
    extract_row(median_idx, "Siswa Median", f"Baris #{median_idx + 1} dari dataset (nilai aktual {int(df.iloc[median_idx][target_col])})"),
    extract_row(high_idx, "Siswa Berprestasi", f"Baris #{high_idx + 1} dari dataset (nilai aktual {int(df.iloc[high_idx][target_col])})"),
    extract_row(low_idx, "Siswa Berisiko", f"Baris #{low_idx + 1} dari dataset (nilai aktual {int(df.iloc[low_idx][target_col])})"),
]

# Default baseline (medians + modes)
baseline = {}
for col in numeric_cols:
    baseline[col] = float(df[col].median())
for col in categorical_cols:
    baseline[col] = modes[col]

# Compute exact baseline prediction
def predict_dict(v):
    total = float(reg.intercept_)
    for col in numeric_cols:
        total += numeric_weights[col] * v[col]
    for col in categorical_cols:
        total += categorical_weights[col].get(v[col], 0.0)
    return total

baseline_pred = round(predict_dict(baseline), 2)

# Categorical options in clean logical order
category_options = {
    "Parental_Involvement": ["Low", "Medium", "High"],
    "Access_to_Resources": ["Low", "Medium", "High"],
    "Extracurricular_Activities": ["No", "Yes"],
    "Motivation_Level": ["Low", "Medium", "High"],
    "Internet_Access": ["No", "Yes"],
    "Family_Income": ["Low", "Medium", "High"],
    "Teacher_Quality": ["Low", "Medium", "High"],
    "School_Type": ["Public", "Private"],
    "Peer_Influence": ["Negative", "Neutral", "Positive"],
    "Learning_Disabilities": ["No", "Yes"],
    "Parental_Education_Level": ["High School", "College", "Postgraduate"],
    "Distance_from_Home": ["Near", "Moderate", "Far"],
    "Gender": ["Male", "Female"],
}

model_artifact = {
    "algorithm": "Ridge Regression (alpha=1.0, 80/20 train-test split, seed=42)",
    "trainSize": int(len(X_train)),
    "testSize": int(len(X_test)),
    "metrics": {
        "r2": round(r2, 4),
        "mae": round(mae, 2),
        "rmse": round(rmse, 2),
    },
    "intercept": round(float(reg.intercept_), 6),
    "numericWeights": numeric_weights,
    "categoricalWeights": categorical_weights,
    "baseline": baseline,
    "baselinePrediction": baseline_pred,
    "categoryOptions": category_options,
    "presets": presets,
}

eda_artifact = {
    "rowCount": int(len(df)),
    "columnCount": int(len(df.columns)),
    "missingCounts": missing_counts,
    "numericStats": numeric_stats,
    "correlations": correlations,
    "scoreHistogram": score_histogram,
    "scoreDistribution": score_distribution,
    "numericTrends": numeric_trends,
    "categoricalBreakdowns": categorical_breakdowns,
}

(OUT_DIR / "model.json").write_text(json.dumps(model_artifact, indent=2), encoding="utf-8")
(OUT_DIR / "eda.json").write_text(json.dumps(eda_artifact, indent=2), encoding="utf-8")

print(f"Rows: {len(df)}, R2: {r2:.4f}, MAE: {mae:.2f}, RMSE: {rmse:.2f}")
print("Missing:", missing_counts)
print("Top correlations:", correlations[:4])
