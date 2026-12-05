import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const TIER_COLORS = {
  Distinction: 0xf59e0b,
  Merit: 0x2dd4bf,
  Pass: 0x6366f1,
  "At-Risk": 0xf43f5e,
};

export class AcademicSpace3D {
  constructor(containerEl, tooltipEl, onSelectStudent) {
    this.container = containerEl;
    this.tooltipEl = tooltipEl;
    this.onSelectStudent = onSelectStudent;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040712);
    this.scene.fog = new THREE.FogExp2(0x040712, 0.005);

    const width = containerEl.clientWidth || 800;
    const height = containerEl.clientHeight || 500;

    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 400);
    this.camera.position.set(78, 56, 86);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    containerEl.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.65;
    this.controls.minDistance = 30;
    this.controls.maxDistance = 175;

    this.nodesGroup = new THREE.Group();
    this.scene.add(this.nodesGroup);

    this.pickableMeshes = [];
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointsData = [];
    this.axisMode = "subjects";

    this._buildLights();
    this._buildCubeGrid();
    this._bindEvents();
    this._animate();
  }

  _buildLights() {
    this.scene.add(new THREE.AmbientLight(0xdbeafe, 0.9));
    const key = new THREE.DirectionalLight(0xffffff, 1.1);
    key.position.set(50, 80, 50);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x2dd4bf, 0.5);
    rim.position.set(-50, 30, -50);
    this.scene.add(rim);
  }

  _buildCubeGrid() {
    // Base grid (-30 to +30 -> 0..100 score space)
    const grid = new THREE.GridHelper(64, 10, 0x334155, 0x1e293b);
    grid.position.y = -32;
    this.scene.add(grid);

    // Bounding wireframe cube
    const boxGeo = new THREE.BoxGeometry(64, 64, 64);
    const edges = new THREE.EdgesGeometry(boxGeo);
    const line = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.45 })
    );
    this.scene.add(line);

    // Pass threshold plane (Score = 50 -> y = 0)
    const planeGeo = new THREE.PlaneGeometry(64, 64);
    const planeMat = new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.06,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const passPlane = new THREE.Mesh(planeGeo, planeMat);
    passPlane.rotation.x = -Math.PI / 2;
    passPlane.position.y = 0;
    this.scene.add(passPlane);

    // Axis lines (X=Indigo, Y=Teal, Z=Amber)
    const addAxis = (from, to, color) => {
      const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
      this.scene.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color })));
    };
    addAxis(new THREE.Vector3(-32, -32, -32), new THREE.Vector3(34, -32, -32), 0x818cf8);
    addAxis(new THREE.Vector3(-32, -32, -32), new THREE.Vector3(-32, 34, -32), 0x2dd4bf);
    addAxis(new THREE.Vector3(-32, -32, -32), new THREE.Vector3(-32, -32, 34), 0xf59e0b);
  }

  _mapCoord(val, min, max) {
    const norm = Math.max(0, Math.min(1, (val - min) / (max - min)));
    return -30 + norm * 60;
  }

  setPoints(points, axisMode = this.axisMode) {
    this.pointsData = points;
    this.axisMode = axisMode;

    while (this.nodesGroup.children.length > 0) {
      const child = this.nodesGroup.children[0];
      this.nodesGroup.remove(child);
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    }
    this.pickableMeshes = [];

    const sphereGeo = new THREE.SphereGeometry(0.75, 12, 12);

    points.forEach((stu) => {
      const color = TIER_COLORS[stu.tier] || 0x94a3b8;
      let x, y, z;
      if (axisMode === "habits") {
        x = this._mapCoord(stu.study_hours_wk, 2, 32);
        y = this._mapCoord(stu.avg_score, 20, 100);
        z = this._mapCoord(stu.attendance_pct, 48, 100);
      } else {
        x = this._mapCoord(stu.math_score, 18, 100);
        y = this._mapCoord(stu.writing_score, 18, 100);
        z = this._mapCoord(stu.reading_score, 20, 100);
      }

      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: stu.tier === "Distinction" || stu.tier === "At-Risk" ? 0.35 : 0.15,
        roughness: 0.3,
      });
      const mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.position.set(x, y, z);
      mesh.userData = { student: stu };
      this.nodesGroup.add(mesh);
      this.pickableMeshes.push(mesh);
    });
  }

  setAxisMode(mode) {
    this.setPoints(this.pointsData, mode);
  }

  setAutoRotate(enabled) {
    this.controls.autoRotate = enabled;
  }

  setCameraPreset(preset) {
    if (preset === "top") {
      this.camera.position.set(0, 115, 8);
    } else if (preset === "side") {
      this.camera.position.set(0, 10, 110);
    } else {
      this.camera.position.set(78, 56, 86);
    }
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  _bindEvents() {
    const dom = this.renderer.domElement;

    dom.addEventListener("pointermove", (event) => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.pickableMeshes, false);
      if (hits.length > 0) {
        const stu = hits[0].object.userData.student;
        dom.style.cursor = "pointer";
        this.tooltipEl.replaceChildren();
        const strong = document.createElement("strong");
        strong.textContent = `${stu.name} (${stu.student_id})`;
        const br1 = document.createElement("br");
        const line2 = document.createElement("span");
        line2.textContent = `${stu.department} · Grade ${stu.grade}`;
        const br2 = document.createElement("br");
        const line3 = document.createElement("b");
        line3.textContent = `Avg: ${stu.avg_score} · ${stu.tier}`;
        this.tooltipEl.append(strong, br1, line2, br2, line3);
        this.tooltipEl.style.left = `${event.clientX - rect.left + 12}px`;
        this.tooltipEl.style.top = `${event.clientY - rect.top - 12}px`;
        this.tooltipEl.classList.remove("hidden");
      } else {
        dom.style.cursor = "grab";
        this.tooltipEl.classList.add("hidden");
      }
    });

    dom.addEventListener("pointerleave", () => {
      this.tooltipEl.classList.add("hidden");
    });

    dom.addEventListener("pointerdown", (e) => {
      this._downPos = { x: e.clientX, y: e.clientY };
    });

    dom.addEventListener("pointerup", (e) => {
      if (!this._downPos) return;
      const dist = Math.hypot(e.clientX - this._downPos.x, e.clientY - this._downPos.y);
      this._downPos = null;
      if (dist >= 6) return;

      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.pickableMeshes, false);
      if (hits.length > 0 && this.onSelectStudent) {
        this._selectedIdx = this.pickableMeshes.indexOf(hits[0].object);
        this.onSelectStudent(hits[0].object.userData.student);
      }
    });

    this.container.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        this.stepStudent(1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        this.stepStudent(-1);
      }
    });

    if (typeof ResizeObserver !== "undefined") {
      this._resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width, height } = entry.contentRect;
          if (width > 0 && height > 0) {
            this.camera.aspect = width / height;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(width, height);
          }
        }
      });
      this._resizeObserver.observe(this.container);
    }
  }

  stepStudent(delta) {
    if (!this.pickableMeshes.length) return;
    if (typeof this._selectedIdx !== "number" || this._selectedIdx < 0) {
      this._selectedIdx = delta >= 0 ? 0 : this.pickableMeshes.length - 1;
    } else {
      this._selectedIdx = (this._selectedIdx + delta + this.pickableMeshes.length) % this.pickableMeshes.length;
    }
    const mesh = this.pickableMeshes[this._selectedIdx];
    if (mesh?.userData?.student && this.onSelectStudent) {
      this.onSelectStudent(mesh.userData.student);
    }
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
