# Student Performance Analyzer — 3D Academic Explorer & Pandas EDA

An interactive **Python + Pandas + Three.js + Chart.js** analytics platform for exploring student academic performance across 600 students and 4 core subjects.

## Features
- **3D Academic Performance Space (Three.js)**: Interactive 3D scatter galaxy mapping `(Math, Reading, Writing)` or `(Study Hours, Attendance %, Avg Score)` with color-coded performance tiers (`Distinction`, `Merit`, `Pass`, `At-Risk`), axis grids, camera presets, and click/hover student inspection.
- **Pandas EDA & Visualization**: Department, grade, test-prep, and tier filters driving KPIs, subject mastery charts, study-hours impact trends, and tier breakdowns.
- **Cohort Percentile Simulator**: Live What-If score calculator computing average, tier, and cohort percentile via Pandas.
- **Student Directory & Risk Explorer**: Searchable, sortable leaderboard for top performers and at-risk students.

## Quick Start
```bash
pip install -r requirements.txt
python app.py
```
Open `http://127.0.0.1:8000` in your browser.

## Run Tests
```bash
pytest -v
```
