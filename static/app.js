import { AcademicSpace3D } from "/static/scene3d.js";

const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

const state = {
  department: "",
  grade: "",
  test_prep: "",
  tier: "",
  search: "",
  sort_by: "avg_score",
  autoRotate: !motionQuery.matches,
  lastStudents: [],
};

const charts = {};
let space3d = null;

const qs = (id) => document.getElementById(id);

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

function tierBadgeClass(tier) {
  if (tier === "Distinction") return "badge-amber";
  if (tier === "Merit") return "badge-teal";
  if (tier === "Pass") return "badge-indigo";
  return "badge-rose";
}

function renderStudentInspector(stu) {
  const card = qs("studentInspector");
  card.replaceChildren();
  const h4 = document.createElement("strong");
  h4.textContent = `${stu.name} (${stu.student_id})`;
  card.appendChild(h4);

  const rows = [
    ["Department", stu.department],
    ["Grade / Prep", `G${stu.grade} · ${stu.test_prep}`],
    ["Average / Tier", `${stu.avg_score} (${stu.tier})`],
    ["Math / Science", `${stu.math_score} / ${stu.science_score}`],
    ["Reading / Writing", `${stu.reading_score} / ${stu.writing_score}`],
    ["Study / Attend", `${stu.study_hours_wk}h · ${stu.attendance_pct}%`],
  ];
  rows.forEach(([k, v]) => {
    const div = document.createElement("div");
    div.className = "kv-row";
    const sp = document.createElement("span");
    sp.textContent = k;
    const b = document.createElement("b");
    b.textContent = v;
    div.append(sp, b);
    card.appendChild(div);
  });
}

function renderActiveFilters() {
  const container = qs("activeFilters");
  const row = qs("activeFiltersRow");
  container.replaceChildren();

  const entries = [
    { key: "department", label: "Department", value: state.department, elId: "deptFilter" },
    { key: "grade", label: "Grade", value: state.grade ? `Grade ${state.grade}` : "", elId: "gradeFilter" },
    { key: "test_prep", label: "Test Prep", value: state.test_prep, elId: "prepFilter" },
    { key: "tier", label: "Tier", value: state.tier, elId: "tierFilter" },
  ].filter((e) => Boolean(e.value));

  if (!entries.length) {
    row.classList.add("hidden");
  } else {
    row.classList.remove("hidden");
    entries.forEach((entry) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "filter-chip";
      btn.setAttribute("aria-label", `Remove ${entry.label} ${entry.value} filter`);
      btn.textContent = `${entry.label}: ${entry.value} ×`;
      btn.addEventListener("click", () => {
        state[entry.key] = "";
        qs(entry.elId).value = "";
        refreshAll();
      });
      container.appendChild(btn);
    });
  }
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
  if (!state.department && !state.grade && !state.test_prep && !state.tier) {
    qs("heroCohortCount").textContent = `${d.total_students.toLocaleString()} Students`;
  }
  qs("liveStatus").textContent = `Showing ${d.total_students.toLocaleString()} students, average score ${d.avg_score}.`;
}

function renderSpaceTable(points) {
  const tbody = qs("spaceTableBody");
  tbody.replaceChildren();
  points.slice(0, 60).forEach((s) => {
    const tr = document.createElement("tr");
    const vals = [s.name, s.department, `G${s.grade}`, s.math_score, s.science_score, s.avg_score, s.tier];
    vals.forEach((v, idx) => {
      const el = document.createElement(idx === 0 ? "th" : "td");
      if (idx === 0) el.scope = "row";
      el.textContent = String(v);
      tr.appendChild(el);
    });
    tbody.appendChild(tr);
  });
}

async function load3DSpace() {
  const res = await fetchJSON(`/api/points-3d${buildParams()}`);
  qs("cntDist").textContent = res.tier_counts.Distinction;
  qs("cntMerit").textContent = res.tier_counts.Merit;
  qs("cntPass").textContent = res.tier_counts.Pass;
  qs("cntRisk").textContent = res.tier_counts["At-Risk"];
  space3d?.setPoints(res.points, qs("axisMode3d").value);
  renderSpaceTable(res.points);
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
  const anim = motionQuery.matches ? false : { duration: 350 };

  const subjs = subjRes.subjects;
  upsertChart("subject", "subjectChart", {
    type: "bar",
    data: {
      labels: subjs.map((s) => s.subject),
      datasets: [
        { label: "Mean Score", data: subjs.map((s) => s.mean), backgroundColor: "rgba(99, 102, 241, 0.85)", borderRadius: 8 },
        { label: "Pass %", data: subjs.map((s) => s.pass_pct), backgroundColor: "rgba(45, 212, 191, 0.8)", borderRadius: 8 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: anim,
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
      datasets: [{ label: "Avg Score", data: trend.map((t) => t.avg_score), borderColor: "#2dd4bf", backgroundColor: "rgba(45, 212, 191, 0.16)", fill: true, tension: 0.35, borderWidth: 2.5 }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: anim,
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
        { label: "Avg Score", data: depts.map((d) => d.avg_score), backgroundColor: "rgba(99, 102, 241, 0.85)", borderRadius: 7 },
        { label: "Distinction %", data: depts.map((d) => d.distinction_pct), backgroundColor: "rgba(251, 191, 36, 0.85)", borderRadius: 7 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: anim,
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
      datasets: [{ data: tiers.map((t) => t.count), backgroundColor: ["#fbbf24", "#2dd4bf", "#6366f1", "#fb7185"], borderColor: "#0c1328", borderWidth: 3 }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: anim,
      cutout: "66%",
      plugins: { legend: { position: "bottom", labels: { color: "#cbd5e1" } }, tooltip: TOOLTIP_STYLE },
    },
  });
}

async function loadStudentsTable() {
  const params = buildParams({ search: state.search, sort_by: state.sort_by, limit: 25 });
  const res = await fetchJSON(`/api/students${params}`);
  state.lastStudents = res.students;

  const tbody = qs("studentsTableBody");
  tbody.replaceChildren();
  res.students.forEach((s, i) => {
    const tr = document.createElement("tr");

    const tdIdx = document.createElement("td");
    tdIdx.textContent = String(i + 1);

    const thName = document.createElement("th");
    thName.scope = "row";
    thName.textContent = `${s.name} (${s.student_id})`;

    const tdDept = document.createElement("td");
    tdDept.textContent = s.department;

    const tdStudy = document.createElement("td");
    tdStudy.textContent = `${s.study_hours_wk}h`;

    const tdAtt = document.createElement("td");
    tdAtt.textContent = `${s.attendance_pct}%`;

    const tdAvg = document.createElement("td");
    tdAvg.textContent = String(s.avg_score);

    const tdTier = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = `badge ${tierBadgeClass(s.tier)}`;
    badge.textContent = s.tier;
    tdTier.appendChild(badge);

    tr.append(tdIdx, thName, tdDept, tdStudy, tdAtt, tdAvg, tdTier);
    tbody.appendChild(tr);
  });
}

function exportStudentsCsv() {
  if (!state.lastStudents.length) return;
  const cols = ["student_id", "name", "department", "grade", "study_hours_wk", "attendance_pct", "avg_score", "tier"];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [cols.join(","), ...state.lastStudents.map((s) => cols.map((c) => esc(s[c])).join(","))];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "student_cohort.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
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

function setSpaceMode(isSpace) {
  qs("space3dPanel").classList.toggle("hidden", !isSpace);
  qs("spaceTablePanel").classList.toggle("hidden", isSpace);
  qs("btnViewSpace").classList.toggle("is-active", isSpace);
  qs("btnViewSpace").setAttribute("aria-pressed", String(isSpace));
  qs("btnViewTable").classList.toggle("is-active", !isSpace);
  qs("btnViewTable").setAttribute("aria-pressed", String(!isSpace));
}

function resetAllFilters() {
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
}

async function refreshAll() {
  qs("dashboardError").classList.add("hidden");
  renderActiveFilters();
  try {
    await Promise.all([loadOverview(), load3DSpace(), loadCharts(), loadStudentsTable()]);
  } catch (e) {
    qs("dashboardErrorText").textContent = `Could not refresh student cohort: ${e.message}`;
    qs("dashboardError").classList.remove("hidden");
  }
}

function bindUI() {
  const navBtn = qs("navToggleBtn");
  const navEl = qs("primaryNav");
  navBtn.addEventListener("click", () => {
    const open = navEl.classList.toggle("is-open");
    navBtn.setAttribute("aria-expanded", String(open));
  });
  navEl.querySelectorAll(".nav-link").forEach((l) => l.addEventListener("click", () => {
    navEl.classList.remove("is-open");
    navBtn.setAttribute("aria-expanded", "false");
  }));

  qs("deptFilter").addEventListener("change", (e) => { state.department = e.target.value; refreshAll(); });
  qs("gradeFilter").addEventListener("change", (e) => { state.grade = e.target.value; refreshAll(); });
  qs("prepFilter").addEventListener("change", (e) => { state.test_prep = e.target.value; refreshAll(); });
  qs("tierFilter").addEventListener("change", (e) => { state.tier = e.target.value; refreshAll(); });

  qs("resetBtn").addEventListener("click", resetAllFilters);
  qs("headerResetBtn").addEventListener("click", resetAllFilters);
  qs("footerResetBtn").addEventListener("click", resetAllFilters);
  qs("retryLoadBtn").addEventListener("click", refreshAll);

  qs("btnViewSpace").addEventListener("click", () => setSpaceMode(true));
  qs("btnViewTable").addEventListener("click", () => setSpaceMode(false));

  qs("axisMode3d").addEventListener("change", (e) => space3d?.setAxisMode(e.target.value));
  qs("btnCamIso").addEventListener("click", () => space3d?.setCameraPreset("iso"));
  qs("btnCamTop").addEventListener("click", () => space3d?.setCameraPreset("top"));
  qs("btnCamSide").addEventListener("click", () => space3d?.setCameraPreset("side"));
  qs("btnAutoOrbit").addEventListener("click", (e) => {
    state.autoRotate = !state.autoRotate;
    e.currentTarget.classList.toggle("is-active", state.autoRotate);
    e.currentTarget.setAttribute("aria-pressed", String(state.autoRotate));
    e.currentTarget.textContent = state.autoRotate ? "Pause Orbit" : "Auto-Orbit";
    space3d?.setAutoRotate(state.autoRotate);
  });
  qs("btnPrevStudent").addEventListener("click", () => space3d?.stepStudent(-1));
  qs("btnNextStudent").addEventListener("click", () => space3d?.stepStudent(1));

  qs("studentSearch").addEventListener("input", (e) => { state.search = e.target.value; loadStudentsTable(); });
  qs("studentSort").addEventListener("change", (e) => { state.sort_by = e.target.value; loadStudentsTable(); });
  qs("simRunBtn").addEventListener("click", runWhatIf);
  qs("exportCsvBtn").addEventListener("click", exportStudentsCsv);
}

async function init() {
  space3d = new AcademicSpace3D(qs("space3dCanvas"), qs("nodeTooltip"), renderStudentInspector);
  space3d.setAutoRotate(state.autoRotate);
  bindUI();

  try {
    await loadFilters();
    await Promise.all([refreshAll(), runWhatIf()]);
  } catch (e) {
    qs("dashboardErrorText").textContent = `Could not initialize academic studio: ${e.message}`;
    qs("dashboardError").classList.remove("hidden");
  }
}

init();
