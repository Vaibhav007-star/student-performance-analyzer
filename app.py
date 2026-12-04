"""FastAPI server for Student Performance Analyzer & 3D Academic Explorer."""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from analytics.analyzer import (
    evaluate_what_if,
    get_3d_points,
    get_department_comparison,
    get_filter_options,
    get_overview_kpis,
    get_student_records,
    get_study_hours_trend,
    get_subject_breakdown,
    get_tier_distribution,
)
from data.generate_student_data import ensure_dataset

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_dataset(force=False)
    yield


app = FastAPI(title="Student Performance Analyzer", version="1.0.0", lifespan=lifespan)


class WhatIfRequest(BaseModel):
    math_score: float = Field(..., ge=0, le=100)
    reading_score: float = Field(..., ge=0, le=100)
    writing_score: float = Field(..., ge=0, le=100)
    science_score: float = Field(..., ge=0, le=100)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/filters")
def api_filters():
    return get_filter_options()


@app.get("/api/overview")
def api_overview(
    department: Optional[str] = Query(default=None),
    grade: Optional[int] = Query(default=None),
    test_prep: Optional[str] = Query(default=None),
    tier: Optional[str] = Query(default=None),
):
    return get_overview_kpis(department=department, grade=grade, test_prep=test_prep, tier=tier)


@app.get("/api/subjects")
def api_subjects(
    department: Optional[str] = Query(default=None),
    grade: Optional[int] = Query(default=None),
    test_prep: Optional[str] = Query(default=None),
    tier: Optional[str] = Query(default=None),
):
    return {"subjects": get_subject_breakdown(department=department, grade=grade, test_prep=test_prep, tier=tier)}


@app.get("/api/study-trend")
def api_study_trend(
    department: Optional[str] = Query(default=None),
    grade: Optional[int] = Query(default=None),
    test_prep: Optional[str] = Query(default=None),
):
    return {"trend": get_study_hours_trend(department=department, grade=grade, test_prep=test_prep)}


@app.get("/api/departments")
def api_departments(
    grade: Optional[int] = Query(default=None),
    test_prep: Optional[str] = Query(default=None),
):
    return {"departments": get_department_comparison(grade=grade, test_prep=test_prep)}


@app.get("/api/tiers")
def api_tiers(
    department: Optional[str] = Query(default=None),
    grade: Optional[int] = Query(default=None),
    test_prep: Optional[str] = Query(default=None),
):
    return {"tiers": get_tier_distribution(department=department, grade=grade, test_prep=test_prep)}


@app.get("/api/points-3d")
def api_points_3d(
    department: Optional[str] = Query(default=None),
    grade: Optional[int] = Query(default=None),
    test_prep: Optional[str] = Query(default=None),
    tier: Optional[str] = Query(default=None),
):
    return get_3d_points(department=department, grade=grade, test_prep=test_prep, tier=tier)


@app.get("/api/students")
def api_students(
    department: Optional[str] = Query(default=None),
    grade: Optional[int] = Query(default=None),
    test_prep: Optional[str] = Query(default=None),
    tier: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    sort_by: str = Query(default="avg_score"),
    limit: int = Query(default=25, ge=1, le=100),
):
    return {
        "students": get_student_records(
            department=department,
            grade=grade,
            test_prep=test_prep,
            tier=tier,
            search=search,
            sort_by=sort_by,
            limit=limit,
        )
    }


@app.post("/api/what-if")
def api_what_if(payload: WhatIfRequest):
    return evaluate_what_if(
        math_score=payload.math_score,
        reading_score=payload.reading_score,
        writing_score=payload.writing_score,
        science_score=payload.science_score,
    )


app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/")
def index() -> FileResponse:
    return FileResponse(str(STATIC_DIR / "index.html"))


if __name__ == "__main__":
    import uvicorn

    ensure_dataset(force=False)
    uvicorn.run("app:app", host="127.0.0.1", port=8000, reload=False)
