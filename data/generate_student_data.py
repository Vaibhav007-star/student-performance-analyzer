"""Generate a realistic, deterministic student performance dataset for Pandas EDA."""

from __future__ import annotations

from pathlib import Path
import numpy as np
import pandas as pd

DATA_DIR = Path(__file__).resolve().parent
CSV_PATH = DATA_DIR / "students.csv"

DEPARTMENTS = ["Computer Science", "Data Science", "Mathematics", "Physics", "Commerce"]
PREP_STATUS = ["Completed", "No Prep"]
PARENTAL_ED = ["High School", "Associate", "Bachelor's", "Master's"]

FIRST_NAMES = [
    "Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Reyansh", "Ayaan",
    "Ananya", "Diya", "Saanvi", "Aadhya", "Ira", "Meera", "Kavya", "Riya",
    "Rohan", "Kabir", "Ishaan", "Neha", "Priya", "Karan", "Simran", "Tanvi",
]
LAST_NAMES = [
    "Sharma", "Verma", "Patel", "Reddy", "Nair", "Mehta", "Gupta", "Iyer",
    "Kapoor", "Joshi", "Malhotra", "Singh", "Kulkarni", "Bhat", "Das", "Rao",
]


def _tier_from_avg(avg: float) -> str:
    if avg >= 85:
        return "Distinction"
    if avg >= 70:
        return "Merit"
    if avg >= 50:
        return "Pass"
    return "At-Risk"


def generate_students(n_students: int = 600, seed: int = 108) -> pd.DataFrame:
    """Create a synthetic student performance DataFrame with realistic correlations."""
    rng = np.random.default_rng(seed)
    rows = []

    for idx in range(n_students):
        student_id = f"STU-{1001 + idx}"
        name = f"{rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)}"
        dept = str(rng.choice(DEPARTMENTS, p=[0.28, 0.24, 0.18, 0.14, 0.16]))
        grade = int(rng.choice([9, 10, 11, 12]))
        test_prep = str(rng.choice(PREP_STATUS, p=[0.42, 0.58]))
        parent_ed = str(rng.choice(PARENTAL_ED, p=[0.24, 0.26, 0.34, 0.16]))

        study_hours = float(np.clip(rng.normal(14.5, 5.2), 2.0, 32.0))
        attendance_pct = float(np.clip(rng.normal(82.0 + study_hours * 0.45, 9.5), 48.0, 100.0))

        prep_boost = 7.5 if test_prep == "Completed" else 0.0
        ed_boost = {"High School": -2.0, "Associate": 1.0, "Bachelor's": 3.5, "Master's": 6.0}[parent_ed]
        base = 42.0 + study_hours * 1.35 + (attendance_pct - 75.0) * 0.32 + prep_boost + ed_boost

        dept_math_bias = 5.0 if dept in ("Mathematics", "Computer Science", "Physics") else -1.5
        dept_read_bias = 4.0 if dept in ("Commerce", "Data Science") else 0.0

        math_score = int(np.clip(rng.normal(base + dept_math_bias, 8.5), 18, 100))
        reading_score = int(np.clip(rng.normal(base + dept_read_bias, 8.0), 20, 100))
        writing_score = int(np.clip(rng.normal(base + dept_read_bias - 1.0, 8.2), 18, 100))
        science_score = int(np.clip(rng.normal(base + dept_math_bias * 0.6, 8.5), 20, 100))

        avg_score = round((math_score + reading_score + writing_score + science_score) / 4.0, 1)
        tier = _tier_from_avg(avg_score)

        rows.append(
            {
                "student_id": student_id,
                "name": name,
                "department": dept,
                "grade": grade,
                "test_prep": test_prep,
                "parental_education": parent_ed,
                "study_hours_wk": round(study_hours, 1),
                "attendance_pct": round(attendance_pct, 1),
                "math_score": math_score,
                "reading_score": reading_score,
                "writing_score": writing_score,
                "science_score": science_score,
                "avg_score": avg_score,
                "tier": tier,
            }
        )

    return pd.DataFrame(rows)


def ensure_dataset(force: bool = False) -> Path:
    """Generate students.csv if missing or forced."""
    if CSV_PATH.exists() and not force:
        return CSV_PATH
    df = generate_students()
    df.to_csv(CSV_PATH, index=False)
    return CSV_PATH


if __name__ == "__main__":
    p = ensure_dataset(force=True)
    df = pd.read_csv(p)
    print(f"Generated {p} -> rows={len(df)}, tiers={df['tier'].value_counts().to_dict()}")
