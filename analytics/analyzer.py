"""Pandas EDA & visualization data engine for Student Performance Analyzer."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pandas as pd

from data.generate_student_data import CSV_PATH, ensure_dataset


def _load_df(
    department: str | None = None,
    grade: int | None = None,
    test_prep: str | None = None,
    tier: str | None = None,
    csv_path: Path = CSV_PATH,
) -> pd.DataFrame:
    if not csv_path.exists():
        ensure_dataset()
    df = pd.read_csv(csv_path, keep_default_na=False)
    if department:
        df = df[df["department"] == department]
    if grade is not None:
        df = df[df["grade"] == grade]
    if test_prep:
        df = df[df["test_prep"] == test_prep]
    if tier:
        df = df[df["tier"] == tier]
    return df


def get_filter_options(csv_path: Path = CSV_PATH) -> dict[str, Any]:
    df = _load_df(csv_path=csv_path)
    return {
        "departments": sorted(df["department"].unique().tolist()),
        "grades": sorted([int(g) for g in df["grade"].unique().tolist()]),
        "test_preps": sorted(df["test_prep"].unique().tolist()),
        "tiers": ["Distinction", "Merit", "Pass", "At-Risk"],
    }


def get_overview_kpis(
    department: str | None = None,
    grade: int | None = None,
    test_prep: str | None = None,
    tier: str | None = None,
    csv_path: Path = CSV_PATH,
) -> dict[str, Any]:
    df = _load_df(department=department, grade=grade, test_prep=test_prep, tier=tier, csv_path=csv_path)
    if df.empty:
        return {
            "total_students": 0,
            "avg_score": 0.0,
            "pass_rate": 0.0,
            "distinction_rate": 0.0,
            "at_risk_count": 0,
            "avg_attendance": 0.0,
            "avg_study_hours": 0.0,
            "top_subject": "-",
        }

    subj_means = {
        "Math": float(df["math_score"].mean()),
        "Reading": float(df["reading_score"].mean()),
        "Writing": float(df["writing_score"].mean()),
        "Science": float(df["science_score"].mean()),
    }
    top_subject = max(subj_means.items(), key=lambda kv: kv[1])[0]

    return {
        "total_students": int(len(df)),
        "avg_score": round(float(df["avg_score"].mean()), 1),
        "pass_rate": round(float((df["avg_score"] >= 50).mean() * 100), 1),
        "distinction_rate": round(float((df["tier"] == "Distinction").mean() * 100), 1),
        "at_risk_count": int((df["tier"] == "At-Risk").sum()),
        "avg_attendance": round(float(df["attendance_pct"].mean()), 1),
        "avg_study_hours": round(float(df["study_hours_wk"].mean()), 1),
        "top_subject": top_subject,
    }


def get_subject_breakdown(
    department: str | None = None,
    grade: int | None = None,
    test_prep: str | None = None,
    tier: str | None = None,
    csv_path: Path = CSV_PATH,
) -> list[dict[str, Any]]:
    df = _load_df(department=department, grade=grade, test_prep=test_prep, tier=tier, csv_path=csv_path)
    if df.empty:
        return []

    subjects = [
        ("Math", "math_score"),
        ("Reading", "reading_score"),
        ("Writing", "writing_score"),
        ("Science", "science_score"),
    ]
    out = []
    for label, col in subjects:
        out.append(
            {
                "subject": label,
                "mean": round(float(df[col].mean()), 1),
                "median": round(float(df[col].median()), 1),
                "pass_pct": round(float((df[col] >= 50).mean() * 100), 1),
                "max": int(df[col].max()),
            }
        )
    return out


def get_study_hours_trend(
    department: str | None = None,
    grade: int | None = None,
    test_prep: str | None = None,
    csv_path: Path = CSV_PATH,
) -> list[dict[str, Any]]:
    df = _load_df(department=department, grade=grade, test_prep=test_prep, csv_path=csv_path)
    if df.empty:
        return []

    bins = [0, 8, 12, 16, 20, 40]
    labels = ["<8h", "8–12h", "12–16h", "16–20h", "20h+"]
    df = df.copy()
    df["study_band"] = pd.cut(df["study_hours_wk"], bins=bins, labels=labels, right=False)
    grouped = (
        df.groupby("study_band", observed=False, as_index=False)
        .agg(
            students=("student_id", "count"),
            avg_score=("avg_score", "mean"),
            avg_attendance=("attendance_pct", "mean"),
        )
    )
    grouped["avg_score"] = grouped["avg_score"].fillna(0).round(1)
    grouped["avg_attendance"] = grouped["avg_attendance"].fillna(0).round(1)
    grouped["study_band"] = grouped["study_band"].astype(str)
    return grouped.to_dict(orient="records")


def get_department_comparison(
    grade: int | None = None,
    test_prep: str | None = None,
    csv_path: Path = CSV_PATH,
) -> list[dict[str, Any]]:
    df = _load_df(grade=grade, test_prep=test_prep, csv_path=csv_path)
    if df.empty:
        return []

    grouped = (
        df.groupby("department", as_index=False)
        .agg(
            students=("student_id", "count"),
            avg_score=("avg_score", "mean"),
            math_avg=("math_score", "mean"),
            reading_avg=("reading_score", "mean"),
            distinction_pct=("tier", lambda s: float((s == "Distinction").mean() * 100)),
        )
        .sort_values("avg_score", ascending=False)
    )
    for col in ["avg_score", "math_avg", "reading_avg", "distinction_pct"]:
        grouped[col] = grouped[col].round(1)
    return grouped.to_dict(orient="records")


def get_tier_distribution(
    department: str | None = None,
    grade: int | None = None,
    test_prep: str | None = None,
    csv_path: Path = CSV_PATH,
) -> list[dict[str, Any]]:
    df = _load_df(department=department, grade=grade, test_prep=test_prep, csv_path=csv_path)
    order = ["Distinction", "Merit", "Pass", "At-Risk"]
    counts = df["tier"].value_counts().to_dict() if not df.empty else {}
    return [{"tier": t, "count": int(counts.get(t, 0))} for t in order]


def get_3d_points(
    department: str | None = None,
    grade: int | None = None,
    test_prep: str | None = None,
    tier: str | None = None,
    limit: int = 450,
    csv_path: Path = CSV_PATH,
) -> dict[str, Any]:
    df = _load_df(department=department, grade=grade, test_prep=test_prep, tier=tier, csv_path=csv_path)
    if df.empty:
        return {"points": [], "tier_counts": {"Distinction": 0, "Merit": 0, "Pass": 0, "At-Risk": 0}}

    tier_counts = {
        t: int((df["tier"] == t).sum())
        for t in ["Distinction", "Merit", "Pass", "At-Risk"]
    }
    sample = df.head(limit)
    points = sample[
        [
            "student_id",
            "name",
            "department",
            "grade",
            "test_prep",
            "study_hours_wk",
            "attendance_pct",
            "math_score",
            "reading_score",
            "writing_score",
            "science_score",
            "avg_score",
            "tier",
        ]
    ].to_dict(orient="records")

    return {"points": points, "tier_counts": tier_counts}


def get_student_records(
    department: str | None = None,
    grade: int | None = None,
    test_prep: str | None = None,
    tier: str | None = None,
    search: str | None = None,
    sort_by: str = "avg_score",
    limit: int = 30,
    csv_path: Path = CSV_PATH,
) -> list[dict[str, Any]]:
    df = _load_df(department=department, grade=grade, test_prep=test_prep, tier=tier, csv_path=csv_path)
    if df.empty:
        return []
    if search:
        mask = df["name"].str.contains(search, case=False, na=False) | df["student_id"].str.contains(search, case=False, na=False)
        df = df[mask]
    ascending = sort_by == "avg_score_asc"
    col = "avg_score" if sort_by in ("avg_score", "avg_score_asc") else sort_by
    if col not in df.columns:
        col = "avg_score"
    df = df.sort_values(col, ascending=ascending).head(limit)
    return df.to_dict(orient="records")


def evaluate_what_if(
    math_score: float,
    reading_score: float,
    writing_score: float,
    science_score: float,
    csv_path: Path = CSV_PATH,
) -> dict[str, Any]:
    """Compute a hypothetical student's average, tier, and cohort percentile using Pandas."""
    df = _load_df(csv_path=csv_path)
    avg = round((math_score + reading_score + writing_score + science_score) / 4.0, 1)
    if avg >= 85:
        tier = "Distinction"
    elif avg >= 70:
        tier = "Merit"
    elif avg >= 50:
        tier = "Pass"
    else:
        tier = "At-Risk"

    percentile = round(float((df["avg_score"] <= avg).mean() * 100), 1) if not df.empty else 0.0
    return {"avg_score": avg, "tier": tier, "percentile": percentile}
