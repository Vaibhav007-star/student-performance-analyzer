import { AcademicSpace3D } from "/static/scene3d.js";

const state = {
  department: "",
  grade: "",
  test_prep: "",
  tier: "",
  search: "",
  sort_by: "avg_score",
  autoRotate: true,
};

const charts = {};
let space3d = null;

function qs(id) {
  return document.getElementById(id);
}

function buildParams(extra = {}) {
  const params = new URLSearchParams();
  ["department", "grade", "test_prep", "tier"].forEach((k) => {
    if (state[k]) params.set(k, state[k]);
  });
  Object.entries(extra).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") params.set(k, v);
  });
  const s = params.toString();
  return s ? `?${s}` : "";
}

async function fetchJSON(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "Request failed");
  return data;
}

function renderStudentInspector(stu) {
  qs("studentInspector").innerHTML = `
    <h4>${stu.name} (${stu.student_id})</h4>
    <div class="kv-row"><span>Department</span><b>${stu.department}</b></div>
    <div class="kv-row"><span>Grade / Prep</span><b>G${stu.grade} · ${stu.test_prep}</b></div>
    <div class="kv-row"><span>Average / Tier</span><b>${stu.avg_score} (${stu.tier})</b></div>
    <div class="kv-row"><span>Math / Science</span><b>${stu.math_score} / ${stu.science_score}</b></div>
    <div class="kv-row"><span>Reading / Writing</span><b>${stu.reading_score} / ${stu.writing_score}</b></div>
    <div class="kv-row"><span>Study / Attend</span><b>${stu.study_hours_wk}h · ${stu.attendance_pct}%</b></div>
  `;
}

async function loadFilters() {
  const data = await fetchJSON("/api/filters");
  data.departments.forEach((d) => {
    const opt = document.createElement("option");
    opt.value = d;
    opt.textContent = d;
    qs("deptFilter").appendChild(opt);
  });
  data.grades.forEach((g) => {
    const opt = document.createElement("option");
    opt.value = g;
    opt.textContent = `Grade ${g}`;
    qs("gradeFilter").appendChild(opt);
  });
  data.test_preps.forEach((p) => {
    const opt = document.createElement("option");
    opt.value = p;
    opt.textContent = `Prep: ${p}`;
    qs("prepFilter").appendChild(opt);
  });
  data.tiers.forEach((t) => {
    const opt = document.createElement("option");
    opt.value = t;
    opt.textContent = t;
    qs("tierFilter").appendChild(opt);
  });
}

async function loadOverview() {
  const d = await fetchJSON(`/api/overview${buildParams()}`);
  qs("kpiStudents").textContent = d.total_students.toLocaleString();
  qs("kpiAttendance").textContent = d.avg_attendance;
  qs("kpiAvgScore").textContent = d.avg_score;
  qs("kpiTopSubj").textContent = d.top_subject;
  qs("kpiPassRate").textContent = `${d.pass_rate}%`;
  qs("kpiStudyHrs").textContent = d.avg_study_hours;
  qs("kpiDistinction").textContent = `${d.distinction_rate}%`;
  qs("kpiAtRisk").textContent = d.at_risk_count;
}

async function load3DSpace() {
  const res = await fetchJSON(`/api/points-3d${buildParams()}`);
  qs("cntDist").textContent = res.tier_counts.Distinction;
  qs("cntMerit").textContent = res.tier_counts.Merit;
  qs("cntPass").textContent = res.tier_counts.Pass;
  qs("cntRisk").textContent = res.tier_counts["At-Risk"];
  space3d?.setPoints(res.points, qs("axisMode3d").value);
}

const TOOLTIP_STYLE = {
  backgroundColor: "rgba(5, 8, 20, 0.94)",
  borderColor: "rgba(255, 255, 255, 0.14)",
  borderWidth: 1,
  titleColor: "#f8fafc",
  bodyColor: "#cbd5e1",
  padding: 10,
  cornerRadius: 10,
};

function upsertChart(key, canvasId, config) {
  if (charts[key]) charts[key].destroy();
  charts[key] = new Chart(qs(canvasId).getContext("2d"), config);
}

async function loadCharts() {
  const [subjRes, studyRes, deptRes, tierRes] = await Promise.all([
    fetchJSON(`/api/subjects${buildParams()}`),
    fetchJSON(`/api/study-trend${buildParams()}`),
    fetchJSON(`/api/departments${buildParams()}`),
    fetchJSON(`/api/tiers${buildParams()}`),
  ]);

  const subjs = subjRes.subjects;
  upsertChart("subject", "subjectChart", {
    type: "bar",
    data: {
      labels: subjs.map((s) => s.subject),
      datasets: [
        { label: "Mean Score", data: subjs.map((s) => s.mean), backgroundColor: "rgba(99, 102, 241, 0.8)", borderRadius: 8 },
        { label: "Pass %", data: subjs.map((s) => s.pass_pct), backgroundColor: "rgba(45, 212, 191, 0.78)", borderRadius: 8 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: "#cbd5e1" } }, tooltip: TOOLTIP_STYLE },
      scales: {
        x: { ticks: { color: "#94a3b8" }, grid: { display: false } },
        y: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(255,255,255,0.05)" } },
      },
    },
  });

  const trend = studyRes.trend;
  upsertChart("study", "studyChart", {
    type: "line",
    data: {
      labels: trend.map((t) => t.study_band),
      datasets: [
        {
          label: "Avg Score",
          data: trend.map((t) => t.avg_score),
          borderColor: "#2dd4bf",
          backgroundColor: "rgba(45, 212, 191, 0.16)",
          fill: true,
          tension: 0.35,
          borderWidth: 2.5,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: "#cbd5e1" } }, tooltip: TOOLTIP_STYLE },
      scales: {
        x: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(255,255,255,0.04)" } },
        y: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(255,255,255,0.05)" } },
      },
    },
  });

  const depts = deptRes.departments;
  upsertChart("dept", "deptChart", {
    type: "bar",
    data: {
      labels: depts.map((d) => d.department),
      datasets: [
        { label: "Avg Score", data: depts.map((d) => d.avg_score), backgroundColor: "rgba(99, 102, 241, 0.82)", borderRadius: 7 },
        { label: "Distinction %", data: depts.map((d) => d.distinction_pct), backgroundColor: "rgba(245, 158, 11, 0.82)", borderRadius: 7 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: "#cbd5e1" } }, tooltip: TOOLTIP_STYLE },
      scales: {
        x: { ticks: { color: "#94a3b8" }, grid: { display: false } },
        y: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(255,255,255,0.05)" } },
      },
    },
  });

  const tiers = tierRes.tiers;
  upsertChart("tier", "tierChart", {
    type: "doughnut",
    data: {
      labels: tiers.map((t) => t.tier),
      datasets: [
        {
          data: tiers.map((t) => t.count),
          backgroundColor: ["#f59e0b", "#2dd4bf", "#6366f1", "#f43f5e"],
          borderColor: "#090e1d",
          borderWidth: 3,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "66%",
      plugins: { legend: { position: "bottom", labels: { color: "#cbd5e1" } }, tooltip: TOOLTIP_STYLE },
    },
  });
}

async function loadStudentsTable() {
  const params = buildParams({ search: state.search, sort_by: state.sort_by, limit: 25 });
  const res = await fetchJSON(`/api/students${params}`);
  qs("studentsTableBody").innerHTML = res.students
    .map(
      (s, i) => `<tr>
        <td>${i + 1}</td>
        <td><b>${s.name}</b> <small class="muted">(${s.student_id})</small></td>
        <td>${s.department}</td>
        <td>${s.study_hours_wk}h</td>
        <td>${s.attendance_pct}%</td>
        <td><b>${s.avg_score}</b></td>
        <td><span class="tier-badge tier-${s.tier}">${s.tier}</span></td>
      </tr>`
    )
    .join("");
}

async function runWhatIf() {
  const payload = {
    math_score: Number(qs("simMath").value) || 0,
    reading_score: Number(qs("simReading").value) || 0,
    writing_score: Number(qs("simWriting").value) || 0,
    science_score: Number(qs("simScience").value) || 0,
  };
  const res = await fetchJSON("/api/what-if", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  qs("simAvg").textContent = res.avg_score;
  qs("simTier").textContent = res.tier;
  qs("simPct").textContent = `${res.percentile}%`;
}

async function refreshAll() {
  await Promise.all([loadOverview(), load3DSpace(), loadCharts(), loadStudentsTable()]);
}

function bindUI() {
  qs("deptFilter").addEventListener("change", (e) => { state.department = e.target.value; refreshAll(); });
  qs("gradeFilter").addEventListener("change", (e) => { state.grade = e.target.value; refreshAll(); });
  qs("prepFilter").addEventListener("change", (e) => { state.test_prep = e.target.value; refreshAll(); });
  qs("tierFilter").addEventListener("change", (e) => { state.tier = e.target.value; refreshAll(); });

  qs("resetBtn").addEventListener("click", () => {
    state.department = "";
    state.grade = "";
    state.test_prep = "";
    state.tier = "";
    state.search = "";
    qs("deptFilter").value = "";
    qs("gradeFilter").value = "";
    qs("prepFilter").value = "";
    qs("tierFilter").value = "";
    qs("studentSearch").value = "";
    refreshAll();
  });

  qs("axisMode3d").addEventListener("change", (e) => space3d?.setAxisMode(e.target.value));
  qs("btnCamIso").addEventListener("click", () => space3d?.setCameraPreset("iso"));
  qs("btnCamTop").addEventListener("click", () => space3d?.setCameraPreset("top"));
  qs("btnCamSide").addEventListener("click", () => space3d?.setCameraPreset("side"));
  qs("btnAutoOrbit").addEventListener("click", (e) => {
    state.autoRotate = !state.autoRotate;
    e.target.classList.toggle("active", state.autoRotate);
    space3d?.setAutoRotate(state.autoRotate);
  });

  qs("studentSearch").addEventListener("input", (e) => { state.search = e.target.value; loadStudentsTable(); });
  qs("studentSort").addEventListener("change", (e) => { state.sort_by = e.target.value; loadStudentsTable(); });
  qs("simRunBtn").addEventListener("click", runWhatIf);
}

async function init() {
  space3d = new AcademicSpace3D(qs("space3dCanvas"), qs("nodeTooltip"), renderStudentInspector);
  bindUI();
  await loadFilters();
  await Promise.all([refreshAll(), runWhatIf()]);
}

init();
