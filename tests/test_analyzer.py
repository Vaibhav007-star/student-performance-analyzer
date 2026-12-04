"""Unit and API tests for Student Performance Analyzer."""

from __future__ import annotations

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from analytics.analyzer import (
    evaluate_what_if,
    get_3d_points,
    get_department_comparison,
    get_overview_kpis,
    get_study_hours_trend,
    get_subject_breakdown,
    get_tier_distribution,
)
from app import app
from data.generate_student_data import CSV_PATH, ensure_dataset


@pytest.fixture(scope="session", autouse=True)
def ensure_csv():
    ensure_dataset(force=False)


def test_dataset_integrity():
    df = pd.read_csv(CSV_PATH)
    assert len(df) == 600
    assert {"student_id", "math_score", "reading_score", "writing_score", "science_score", "avg_score", "tier"}.issubset(df.columns)


def test_kpis_and_filters():
    kpis = get_overview_kpis()
    assert kpis["total_students"] == 600
    assert 0 < kpis["pass_rate"] <= 100

    cs_kpis = get_overview_kpis(department="Computer Science")
    assert 0 < cs_kpis["total_students"] < 600


def test_subjects_trend_departments_tiers():
    subjs = get_subject_breakdown()
    assert len(subjs) == 4
    trend = get_study_hours_trend()
    assert len(trend) == 5
    depts = get_department_comparison()
    assert len(depts) == 5
    tiers = get_tier_distribution()
    assert sum(t["count"] for t in tiers) == 600


def test_3d_points_and_what_if():
    pts = get_3d_points(tier="Distinction")
    assert len(pts["points"]) == pts["tier_counts"]["Distinction"]

    sim = evaluate_what_if(92, 90, 88, 94)
    assert sim["avg_score"] == 91.0
    assert sim["tier"] == "Distinction"
    assert sim["percentile"] > 90.0


def test_fastapi_endpoints():
    client = TestClient(app)
    assert client.get("/").status_code == 200
    assert client.get("/api/health").json() == {"status": "ok"}
    assert client.get("/api/filters").status_code == 200
    assert client.get("/api/overview?grade=12").status_code == 200
    assert client.get("/api/subjects").status_code == 200
    assert client.get("/api/study-trend").status_code == 200
    assert client.get("/api/departments").status_code == 200
    assert client.get("/api/tiers").status_code == 200
    assert client.get("/api/points-3d").status_code == 200
    assert client.get("/api/students?search=Aarav").status_code == 200
    res = client.post("/api/what-if", json={"math_score": 85, "reading_score": 85, "writing_score": 85, "science_score": 85})
    assert res.status_code == 200
    assert res.json()["tier"] == "Distinction"
