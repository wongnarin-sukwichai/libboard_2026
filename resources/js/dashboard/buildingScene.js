/* =====================================================================
   โมเดลอาคารสำนักวิทยบริการแบบ 3D (ย้ายจาก ref/msu-library-dashboard/index.html ส่วน three.js)
   three.js ล็อกรุ่น 0.147.0 ให้ตรงกับต้นแบบ (รุ่นใหม่เปลี่ยนระบบสี/แสง โมเดลจะเพี้ยน — อย่าอัปเกรดถ้าไม่ได้ทดสอบ)
   สัดส่วนอาคารประมาณจากภาพโดรนและผังพื้น · หุ่นคนเป็นภาพประกอบ ไม่ได้แสดงจำนวนคนจริง

   ใช้: const scene = createBuildingScene({ container, tip, hotspots, onPick, getKpiHeight })
     scene.setView('all' | 2 | 3 | 4, move = true)   เลือกดูทั้งอาคาร/ทีละชั้น
     scene.setSelected(key | null, focus = true)    เน้นจุด + เส้นนำทาง + บินกล้องไปหา
     scene.setHolo(bool) · scene.setAutoRotate(bool) · scene.getAutoRotate() · scene.holdRotate(bool)
     scene.resize() · scene.dispose()
   onPick(key | null) ถูกเรียกเมื่อผู้ใช้แตะหมุด/พื้นที่ (null = แตะที่ว่างตอนดูทีละชั้นและมีจุดที่เลือกอยู่)
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const FONT = '"Mornamchi",system-ui,sans-serif';

export function createBuildingScene({ container, tip, hotspots: HS, onPick, getKpiHeight = () => 130 }) {
    if (THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;
    const wrap = container;
    const R = new THREE.WebGLRenderer({ antialias: true });
    R.setPixelRatio(Math.min(devicePixelRatio, 2));
    R.shadowMap.enabled = true;
    R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.outputEncoding = THREE.sRGBEncoding;
    R.toneMapping = THREE.ACESFilmicToneMapping;
    R.toneMappingExposure = 0.92;
    wrap.appendChild(R.domElement);
    const BG = 0xdfe3d6, HBG = 0x05122e;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(BG);
    scene.fog = new THREE.Fog(BG, 110, 230);
    const pmrem = new THREE.PMREMGenerator(R);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const cam = new THREE.PerspectiveCamera(30, 1, 0.5, 500);
    const ctl = new OrbitControls(cam, R.domElement);
    ctl.enableDamping = true; ctl.maxPolarAngle = 1.38; ctl.minDistance = 10; ctl.maxDistance = 160; ctl.autoRotateSpeed = 0.5;
    let rotate = false, held = false; // held = พักหมุนชั่วคราว (เปิด modal) โดยไม่ลืมว่าผู้ใช้เปิดหมุนไว้
    scene.add(new THREE.HemisphereLight(0xfffaf0, 0x8c9a70, 0.3));
    const sun = new THREE.DirectionalLight(0xfff4e6, 1.25);
    sun.position.set(30, 48, 22); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 5, far: 150 });
    sun.shadow.bias = -0.0005; sun.shadow.radius = 3; scene.add(sun);

    const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.75, metalness: 0, envMapIntensity: 0.4 }, o));
    const M = {
        brick: std(0xc0653d, { roughness: 0.9 }), white: std(0xf3f1ec, { roughness: 0.6 }),
        glass: std(0x4d6e85, { roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.86 }),
        entGlass: std(0x5fb0de, { roughness: 0.05, metalness: 0.35, transparent: true, opacity: 0.55 }),
        roof: std(0xd9632f, { roughness: 0.6, side: THREE.DoubleSide }), roof2: std(0xe0774a, { roughness: 0.55, side: THREE.DoubleSide }),
        dormer: std(0x9b2e24), concrete: std(0xb8b3aa),
        floor: std(0xeeebe5, { roughness: 0.5 }), wall: std(0xf7f5f1), roomFloor: std(0xe4ded4), green: std(0xa9ab62), wood: std(0xc99559), woodCol: std(0xd9b98c), shelf: std(0x7c5434),
        plaza: std(0xd6c6b8), tile: std(0xcdbdb0), lawn: std(0x9aa35e), leaf: std(0x5a8a46, { flatShading: true }), leaf2: std(0x6f9a4f, { flatShading: true }), shrub: std(0x4f7d3e, { flatShading: true }),
        trunk: std(0x6b4a2f), steel: std(0xd6d6d6, { metalness: 0.8, roughness: 0.25 }), black: std(0x1b1b1b), gold: std(0xf2c230), cream: std(0xecd99a), pot: std(0xf4f4f2),
    };

    /* footprint in normalised plan units (u→east, v→south) */
    const FW = 40, FD = 38, FH = 1.35, RY = 4 * FH;
    const P = (u, v) => [(u - 0.5) * FW, (v - 0.5) * FD];
    const OUT = [[0.17, 0], [1, 0], [1, 0.34], [0.66, 0.68], [0.24, 1], [0, 1], [0, 0.17]].map((a) => P(...a));
    // โถงกลาง (ช่องเปิดชั้น 3–4 + หลังคาโปร่ง) ตามผังชั้น 3: หกเหลี่ยม
    // ช่องโถงชั้น 3–4 + หลังคาโปร่ง: สามเหลี่ยมใหญ่ตามผังชั้น 4 (ผู้ใช้ให้ใช้กับชั้น 3 ด้วย 2026-12-17)
    const ATR = [[0.303, 0.228], [0.604, 0.228], [0.604, 0.243], [0.295, 0.572], [0.264, 0.572], [0.264, 0.27]].map((a) => P(...a)), ATR4 = ATR;
    const centroid = (pts) => pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
    const C = centroid(OUT);
    function offset(pts, d) {
        const n = pts.length;
        const area = pts.reduce((a, p, i) => { const q = pts[(i + 1) % n]; return a + p[0] * q[1] - q[0] * p[1]; }, 0), s = area > 0 ? 1 : -1;
        const nm = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
        return pts.map((p, i) => {
            const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
            const n1 = nm([p[1] - a[1], -(p[0] - a[0])]), n2 = nm([b[1] - p[1], -(b[0] - p[0])]);
            const m = nm([n1[0] + n2[0], n1[1] + n2[1]]);
            const k = (d * s) / Math.max(0.35, m[0] * n1[0] + m[1] * n1[1]);
            return [p[0] + m[0] * k, p[1] + m[1] * k];
        });
    }
    function inPoly(p, pts) {
        let c = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const a = pts[i], b = pts[j];
            if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
        }
        return c;
    }
    function shapeOf(pts, holes) {
        const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
        (holes || []).forEach((h) => s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], p[1])))));
        return s;
    }
    function prism(pts, holes, h, y, mat) {
        const g = new THREE.ExtrudeGeometry(shapeOf(pts, holes), { depth: h, bevelEnabled: false, curveSegments: 1 });
        g.rotateX(Math.PI / 2); g.translate(0, y + h, 0);
        const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
    }
    function band(A, ya, B, yb, mat) {
        const pos = [], n = A.length;
        for (let i = 0; i < n; i++) {
            const j = (i + 1) % n;
            pos.push(A[i][0], ya, A[i][1], A[j][0], ya, A[j][1], B[j][0], yb, B[j][1], A[i][0], ya, A[i][1], B[j][0], yb, B[j][1], B[i][0], yb, B[i][1]);
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
        const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
    }
    function box(grp, x, z, y, w, h, d, mat, rot) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y + h / 2, z); m.rotation.y = rot || 0; m.castShadow = m.receiveShadow = true; grp.add(m); return m;
    }
    function seg(grp, p, q, y, h, t, mat) {
        const dx = q[0] - p[0], dz = q[1] - p[1];
        return box(grp, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, y, Math.hypot(dx, dz), h, t, mat, Math.atan2(-dz, dx));
    }
    const LABELS = [];
    function textPlane(t, maxW, col) {
        const c = document.createElement('canvas'); const x = c.getContext('2d'); const f = `700 56px ${FONT}`; x.font = f;
        const tw = Math.ceil(x.measureText(t).width) + 24; c.width = tw; c.height = 84; x.font = f; x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, tw / 2, 44);
        const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8;
        const w = Math.min(maxW, (tw / 84) * 0.9), h = (w * 84) / tw;
        const mat = new THREE.MeshBasicMaterial({ map: tex, color: col || 0x4a4138, transparent: true, depthWrite: false, toneMapped: false });
        mat.userData.c0 = mat.color.getHex(); LABELS.push(mat);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.rotation.x = -Math.PI / 2; m.userData.label = true; return m;
    }
    const hyp = [OUT[4][0] - OUT[2][0], OUT[4][1] - OUT[2][1]];
    const DIAG = Math.atan2(-hyp[1], hyp[0]);
    const TXA = DIAG > Math.PI / 2 ? DIAG - Math.PI : DIAG < -Math.PI / 2 ? DIAG + Math.PI : DIAG;
    const tH = (() => { const l = Math.hypot(...hyp); return [hyp[0] / l, hyp[1] / l]; })();
    let nH = [tH[1], -tH[0]];
    if ((OUT[3][0] - C[0]) * nH[0] + (OUT[3][1] - C[1]) * nH[1] < 0) nH = [-nH[0], -nH[1]];
    const at = (b, s, d) => [b[0] + tH[0] * s + nH[0] * d, b[1] + tH[1] * s + nH[1] * d];
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    /* hotspot registry */
    const pickables = [], hotMats = {};
    Object.keys(HS).forEach((k) => { hotMats[k] = []; });
    function own(obj, key) {
        obj.traverse((o) => {
            if (!o.isMesh) return;
            o.userData.key = key; pickables.push(o);
            if (o.userData.label) return;
            if (!hotMats[key].includes(o.material)) { o.material = o.material.clone(); hotMats[key].push(o.material); }
        });
        return obj;
    }
    function roomAt(grp, cx, cz, y, w, d, rot, name, key) {
        const r = new THREE.Group(); r.position.set(cx, y, cz); r.rotation.y = rot || 0; const h = 0.6, t = 0.1;
        [[0, -d / 2, w, t], [0, d / 2, w, t], [-w / 2, 0, t, d], [w / 2, 0, t, d]].forEach(([x, z, ww, dd]) => box(r, x, z, 0, ww, h, dd, M.wall));
        const fl = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.12, d - 0.12), M.roomFloor); fl.rotation.x = -Math.PI / 2; fl.position.y = 0.012; fl.receiveShadow = true; r.add(fl); r.userData.floor = fl;
        if (name) { const l = textPlane(name, Math.max(1.2, Math.min(w - 0.5, 5))); l.position.y = 0.03; if (rot) l.rotation.z = TXA - rot; r.add(l); }
        grp.add(r); if (key) own(r, key); return r;
    }
    const roomUV = (grp, y, u0, v0, u1, v1, name, key) => {
        const a = P(u0, v0), b = P(u1, v1);
        return roomAt(grp, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, y, Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 0, name, key);
    };
    // ห้องรูปหลายเหลี่ยม (uv) — ใช้เมื่อห้องไม่ใช่สี่เหลี่ยม เช่น ชนมุมตัดของอาคาร · label วางที่ labelUV
    function roomPoly(grp, y, uvs, name, labelUV, key) {
        const r = new THREE.Group(); grp.add(r); const pts = uvs.map((a) => P(...a));
        r.add(prism(pts, [], 0.008, y + 0.004, M.roomFloor));
        pts.forEach((p, i) => seg(r, p, pts[(i + 1) % pts.length], y, 0.6, 0.1, M.wall));
        if (name) { const l = textPlane(name, 5); const q = P(...labelUV); l.position.set(q[0], y + 0.03, q[1]); l.userData.label = true; r.add(l); }
        if (key) own(r, key); return r;
    }
    const roomDiag = (grp, y, u, v, w, d, name, key) => { const p = P(u, v); return roomAt(grp, p[0], p[1], y, w, d, DIAG, name, key); };
    function instances(grp, geo, mat, list, key, scales) {
        const im = new THREE.InstancedMesh(geo, mat, list.length); const o = new THREE.Object3D();
        list.forEach((t, i) => {
            o.position.set(t[0], t[1], t[2]); o.rotation.set(0, t[3] || 0, 0); const s = scales ? scales[i] : 1; o.scale.set(s, s, s); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
        });
        im.castShadow = im.receiveShadow = true; grp.add(im); if (key) own(im, key); return im;
    }

    /* ---------- site: grass, plaza, paths, trees ---------- */
    const siteG = new THREE.Group(); scene.add(siteG);
    const grassTex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#8fa35a'; x.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 5200; i++) { const g = rnd(); x.fillStyle = g < 0.5 ? `rgba(70,100,40,${0.12 + rnd() * 0.25})` : `rgba(190,200,120,${0.08 + rnd() * 0.2})`; x.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2.5, 1 + rnd() * 2.5); }
        for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(60,90,35,.10)'; x.beginPath(); x.arc(rnd() * 256, rnd() * 256, 8 + rnd() * 22, 0, 7); x.fill(); }
        const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(70, 70); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
    })();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), std(0xffffff, { map: grassTex, roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; siteG.add(ground);
    siteG.add(prism(offset(OUT, 6), [], 0.05, 0, M.plaza));
    box(siteG, ...at(OUT[3], 0, 6.5), 0, 46, 0.07, 13, M.plaza, DIAG);
    {
        const lc = at(OUT[3], 0, 21), RO = 8.6;
        const oct = (r) => Array.from({ length: 8 }, (_, i) => { const a = -DIAG + Math.PI / 8 + (i * Math.PI) / 4; return [lc[0] + Math.cos(a) * r, lc[1] + Math.sin(a) * r]; });
        const lawn = prism(oct(RO), [], 0.06, 0, M.lawn); lawn.castShadow = false; siteG.add(lawn);
        [0, 1, 2].forEach((i) => siteG.add(prism(oct(RO + 0.75 * (i + 1)), [oct(RO + 0.75 * i)], 0.1 + i * 0.07, 0, M.concrete)));
        [-1, 1].forEach((sd) => { const p = at(OUT[3], sd * 13.4, 21); box(siteG, p[0], p[1], 0, 2.2, 0.08, 18, M.tile, DIAG); });
        const back = at(OUT[3], 0, 33.6); box(siteG, back[0], back[1], 0, 64, 0.08, 2.6, M.tile, DIAG);
        [-1, 1].forEach((sd) => { const p = at(OUT[3], sd * 26, 15); box(siteG, p[0], p[1], 0, 2.6, 0.08, 34, M.tile, DIAG); });
        [-22, -15, 15, 22].forEach((sv) => {
            const p = at(OUT[3], sv, 12.4); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.2, 6), M.steel);
            pole.position.set(p[0], 1.6, p[1]); pole.castShadow = true; siteG.add(pole);
        });
    }
    {
        const ring = offset(OUT, 9.5), TR = [], SC = [];
        const nearFront = (p) => { const dx = p[0] - OUT[3][0], dz = p[1] - OUT[3][1]; const d = dx * nH[0] + dz * nH[1], s = dx * tH[0] + dz * tH[1]; return d > -2 && d < 36 && Math.abs(s) < 29; };
        for (let i = 0; i < 260 && TR.length < 78; i++) {
            const a = rnd() * Math.PI * 2, r = 24 + rnd() * 46; const p = [C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r];
            if (inPoly(p, ring) || nearFront(p)) continue;
            if (TR.some((q) => Math.hypot(q[0] - p[0], q[2] - p[1]) < 4.2)) continue;
            TR.push([p[0], 0, p[1], rnd() * 6]); SC.push(0.8 + rnd() * 0.6);
        }
        [[-22, -3], [22, -3]].forEach(([s, d]) => { for (let k = 0; k < 4; k++) { const p = at(OUT[3], s * 1.3 + (s > 0 ? k * -3.2 : k * 3.2), d + 38); TR.push([p[0], 0, p[1], 0]); SC.push(1); } });
        instances(siteG, new THREE.CylinderGeometry(0.22, 0.3, 2.4, 6).translate(0, 1.2, 0), M.trunk, TR, null, SC);
        instances(siteG, new THREE.IcosahedronGeometry(1.9, 0).scale(1, 0.85, 1).translate(0, 3.6, 0), M.leaf, TR.filter((t, i) => i % 2 === 0), null, SC.filter((t, i) => i % 2 === 0));
        instances(siteG, new THREE.IcosahedronGeometry(1.7, 1).scale(1, 0.8, 1).translate(0, 3.4, 0), M.leaf2, TR.filter((t, i) => i % 2 === 1), null, SC.filter((t, i) => i % 2 === 1));
        const SH = [], SS = [], hr = offset(OUT, 7.6);
        for (let i = 0; i < hr.length; i++) {
            const a = hr[i], b = hr[(i + 1) % hr.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
            for (let t = 1.2; t < L - 1; t += 2.3) {
                const p = [a[0] + ((b[0] - a[0]) * t) / L, a[1] + ((b[1] - a[1]) * t) / L];
                if (nearFront(p)) continue; SH.push([p[0], 0, p[1], rnd() * 6]); SS.push(0.7 + rnd() * 0.5);
            }
        }
        instances(siteG, new THREE.IcosahedronGeometry(0.9, 0).scale(1.3, 0.7, 1.3).translate(0, 0.5, 0), M.shrub, SH, null, SS);
    }

    /* ---------- floor 1 podium ---------- */
    const INNER = offset(OUT, -0.32), OI2 = offset(OUT, -1.4);
    // วงผนังรอบอาคารแบบเว้นช่องตรงมุมทางเข้า (OUT[3]) ยาว gap ทั้งสองข้าง — ชั้น 2 ไม่ให้แถบอิฐ/ขาววิ่งผ่านหลังประตูกระจก V
    function ringWithGap(gap) {
        const toward = (a, b, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l]; };
        const o = [toward(OUT[3], OUT[2], gap), OUT[2], OUT[1], OUT[0], OUT[6], OUT[5], OUT[4], toward(OUT[3], OUT[4], gap)];
        const i = [toward(INNER[3], INNER[4], gap), INNER[4], INNER[5], INNER[6], INNER[0], INNER[1], INNER[2], toward(INNER[3], INNER[2], gap)];
        return o.concat(i);
    }
    scene.add(prism(OUT, [], FH - 0.14, 0, M.brick));

    /* ---------- floors 2–4 ---------- */
    const FL = {};
    [2, 3, 4].forEach((n) => {
        const y = (n - 1) * FH; const g = new THREE.Group(), walls = new THREE.Group(), upper = new THREE.Group(), inter = new THREE.Group();
        g.add(walls, upper, inter); scene.add(g);
        const AH = n === 4 ? ATR4 : ATR;
        walls.add(prism(offset(OUT, -0.04), n > 2 ? [AH] : [], 0.14, y - 0.14, M.floor));
        const ring = n === 2 ? [ringWithGap(3.7), []] : [OUT, [INNER]];
        walls.add(prism(ring[0], ring[1], 0.28, y - 0.14, M.white));
        walls.add(prism(ring[0], ring[1], 0.4, y + 0.14, M.brick));
        upper.add(prism(offset(OUT, -0.08), [INNER], 0.62, y + 0.54, M.glass));
        upper.add(prism(OUT, [INNER], FH - 1.16 - 0.14, y + 1.16, M.brick));
        if (n > 2) {
            const AO = offset(AH, 0.3);
            walls.add(prism(AO, [AH], 0.22, y - 0.14, M.white)); walls.add(prism(AO, [AH], 0.42, y + 0.08, M.brick));
            upper.add(prism(AO, [AH], 0.6, y + 0.5, M.glass)); upper.add(prism(AO, [AH], FH - 1.1 - 0.14, y + 1.1, M.white));
        }
        FL[n] = { n, y, g, walls, upper, inter };
    });
    [[1, 0.16], [0.17, 1]].forEach(([u, v]) => {
        const p = P(u, v);
        box(scene, p[0], p[1], 0, 2.8, FH, 2.8, M.white, Math.PI / 4);
        [2, 3, 4].forEach((n) => {
            box(FL[n].walls, p[0], p[1], (n - 1) * FH, 2.8, 0.55, 2.8, M.white, Math.PI / 4);
            box(FL[n].upper, p[0], p[1], (n - 1) * FH + 0.55, 2.8, FH - 0.55, 2.8, M.white, Math.PI / 4);
            box(FL[n].upper, p[0], p[1], (n - 1) * FH + 0.4, 0.5, FH - 0.8, 2.86, M.glass, Math.PI / 4);
        });
    });

    /* ---------- roof ---------- */
    const roof = new THREE.Group(); scene.add(roof);
    {
        const eave = offset(OUT, 0.85), ridge = offset(OUT, -2.1), inner = offset(OUT, -3.9), AO = offset(ATR4, 0.35), SK = offset(ATR4, 0.6);
        roof.add(prism(offset(OUT, 0.06), [INNER], 0.32, RY - 0.14, M.white));
        roof.add(band(eave, RY + 0.15, ridge, RY + 1.9, M.roof)); roof.add(band(ridge, RY + 1.9, inner, RY + 0.55, M.roof));
        roof.add(prism(inner, [AO], 0.12, RY + 0.18, M.concrete));
        roof.add(prism(AO, [ATR4], 1.1, RY, M.brick));
        const c = centroid(SK), top = SK.map((p) => [c[0] + (p[0] - c[0]) * 0.34, c[1] + (p[1] - c[1]) * 0.34]);
        roof.add(band(SK, RY + 1.1, top, RY + 2.7, M.roof2)); roof.add(prism(top, [], 0.06, RY + 2.7, M.roof2));
        for (let i = 0; i < OUT.length; i++) {
            const j = (i + 1) % OUT.length, len = Math.hypot(OUT[j][0] - OUT[i][0], OUT[j][1] - OUT[i][1]);
            if (len < 14) continue;
            const ang = Math.atan2(-(OUT[j][1] - OUT[i][1]), OUT[j][0] - OUT[i][0]);
            [0.3, 0.7].forEach((t) => {
                const e = [eave[i][0] + (eave[j][0] - eave[i][0]) * t, eave[i][1] + (eave[j][1] - eave[i][1]) * t];
                const r = [ridge[i][0] + (ridge[j][0] - ridge[i][0]) * t, ridge[i][1] + (ridge[j][1] - ridge[i][1]) * t];
                const d = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.9, 4), M.dormer);
                d.position.set(e[0] + (r[0] - e[0]) * 0.5, RY + 0.15 + 1.75 * 0.5 + 0.3, e[1] + (r[1] - e[1]) * 0.5); d.rotation.y = ang + Math.PI / 4; d.castShadow = true; roof.add(d);
            });
        }
    }

    /* ---------- entrance porch + V glass ---------- */
    const porch = new THREE.Group(); scene.add(porch);
    const b3 = OUT[3];
    {
        const A = at(b3, -7.5, -0.3), B = at(b3, 7.5, -0.3), X = at(b3, 0, 6.5); const tri = [A, X, B];
        [[2.1, 0], [1.4, FH * 0.33], [0.7, FH * 0.66]].forEach(([o, y]) => scene.add(prism(offset(tri, o), [], FH * 0.34, y, M.concrete)));
        scene.add(prism(tri, [], 0.02, FH - 0.02, M.floor));
        const canopy = new THREE.Group(); porch.add(canopy); canopy.add(prism(offset(tri, 0.3), [], 0.3, 2 * FH - 0.2, M.white));
        [[A, X], [X, B]].forEach(([p, q]) => {
            for (let t = 0.15; t < 1.01; t += 0.28) {
                const x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t;
                const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, FH - 0.2, 12), M.white); c.position.set(x, FH + (FH - 0.2) / 2, z); c.castShadow = true; canopy.add(c);
            }
        });
    }
    {
        const g = new THREE.Group(); FL[2].walls.add(g); const y = FH, h = FH - 0.32; const L = at(b3, -3.6, -0.25), Xg = at(b3, 0, 2.2), Rg = at(b3, 3.6, -0.25);
        [[L, Xg], [Xg, Rg]].forEach(([p, q]) => {
            seg(g, p, q, y, h, 0.08, M.entGlass); seg(g, p, q, y + h, 0.1, 0.16, M.white); seg(g, p, q, y, 0.06, 0.14, M.white);
            for (let t = 0; t <= 1.001; t += 0.25) { const x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t; box(g, x, z, y, 0.08, h, 0.08, M.white); }
        });
        own(g, 'gate');
    }

    /* ---------- interiors ---------- */
    // floor 2 — ตำแหน่งห้องตามผัง resources/plans/floor2.png (u = (x-90)/550, v = (y-20)/550 ของภาพผัง)
    {
        const g = FL[2].inter, y = FH;
        // ศูนย์อีสานฯ: ตัดตามมุมเฉียงของอาคาร และพื้นที่ยาวลงมาติดสำนักงานเลขานุการ (ผู้ใช้แจ้ง 2026-12-17)
        roomPoly(g, y, [[0.18, 0.01], [0.545, 0.01], [0.545, 0.164], [0.19, 0.164], [0.165, 0.227], [0.165, 0.38], [0.01, 0.38], [0.01, 0.18]], 'ศูนย์สารนิเทศอีสานสิรินธร', [0.36, 0.087], 'isan');
        roomUV(g, y, 0.0, 0.38, 0.165, 0.5, 'สำนักงานเลขานุการ', 'secretary');
        roomUV(g, y, 0.0, 0.5, 0.082, 0.618, 'ห้อง ผอ.'); roomUV(g, y, 0.0, 0.618, 0.082, 0.664, 'ห้องรองฯ'); roomUV(g, y, 0.082, 0.5, 0.165, 0.664, 'ห้องประชุม');
        roomUV(g, y, 0.224, 0.55, 0.38, 0.664, 'ห้องรองฯ');
        roomUV(g, y, 0.55, 0.0, 0.66, 0.1, 'ห้องเจ้าหน้าที่'); roomUV(g, y, 0.55, 0.105, 0.66, 0.16, 'ห้องน้ำ'); roomUV(g, y, 0.55, 0.165, 0.66, 0.215, 'ห้องน้ำ');
        // กลุ่มงานบริการ: ขอบล่างคือแนวหลังเคาน์เตอร์ 2B (เชื่อมกันตามจริง ผู้ใช้แจ้ง 2026-12-17) — ถ้าย้ายเคาน์เตอร์ต้องแก้จุด (0.575,0.396)–(0.66,0.486) ด้วย
        roomPoly(g, y, [[0.55, 0.22], [0.66, 0.22], [0.66, 0.486], [0.575, 0.396], [0.55, 0.396]], 'กลุ่มงานบริการ', [0.605, 0.3]);
        // ห้องประชุม 3 (จุด F ในผัง): กล่องกระจกโครงดำ ลายสามเหลี่ยมส้ม–น้ำตาล
        {
            const a = P(0.226, 0.47), b = P(0.33, 0.545), w = b[0] - a[0], d = b[1] - a[1], h = 0.85;
            const r = new THREE.Group(); r.position.set((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2); g.add(r);
            const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
            x.fillStyle = '#2a1a12'; x.fillRect(0, 0, 256, 128);
            const tc = ['#f0a020', '#d8641c', '#7a3a1a', '#ffc24a', '#4a2414', '#b84a18'];
            for (let i = 0; i < 26; i++) { x.fillStyle = tc[i % tc.length]; x.globalAlpha = 0.55 + rnd() * 0.4; x.beginPath(); x.moveTo(rnd() * 256, rnd() * 128); x.lineTo(rnd() * 256, rnd() * 128); x.lineTo(rnd() * 256, rnd() * 128); x.fill(); }
            const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
            const glassM = std(0xffffff, { map: tex, roughness: 0.2, metalness: 0.1 });
            [[0, -d / 2, w, 0.06], [0, d / 2, w, 0.06], [-w / 2, 0, 0.06, d], [w / 2, 0, 0.06, d]].forEach(([px, pz, ww, dd]) => {
                box(r, px, pz, 0, ww, h, dd, glassM); box(r, px, pz, h, ww + 0.04, 0.06, dd + 0.04, M.black); box(r, px, pz, 0, ww + 0.04, 0.06, dd + 0.04, M.black);
                const n = Math.round(Math.max(ww, dd) / 0.9);
                for (let i = 0; i <= n; i++) { const t = i / n - 0.5; box(r, px + (ww > dd ? t * ww : 0), pz + (dd > ww ? t * dd : 0), 0, 0.07, h, 0.07, M.black); }
            });
            const fl = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, d - 0.1), std(0x3a2e26)); fl.rotation.x = -Math.PI / 2; fl.position.y = 0.012; fl.receiveShadow = true; r.add(fl);
            const l = textPlane('ห้องประชุม 3', Math.min(w - 0.4, 4), 0xf2c230); l.position.y = 0.03; r.add(l);
        }
        // มุมมังงะ (จุด D ในผัง): พื้นไม้ อัฒจันทร์ 3 ขั้นเบาะเขียว หันหน้าออกโถง + ผนังชั้นหนังสือขาวด้านหลัง (ทิศใต้)
        {
            const a = P(0.385, 0.545), b = P(0.47, 0.66), w = b[0] - a[0], d = b[1] - a[1], cx = (a[0] + b[0]) / 2, zb = b[1];
            const r = new THREE.Group(); g.add(r);
            box(r, cx, (a[1] + b[1]) / 2, y, w, 0.02, d, std(0xd9c6a3, { roughness: 0.6 }));
            box(r, cx, zb - 0.06, y, w, 1.15, 0.12, std(0xe6dccb));
            const sw = w - 0.3, sx = cx + 0.15;
            box(r, sx, zb - 0.26, y, sw, 1.05, 0.28, M.white);
            const bookC = [0x8a3a2e, 0x2e4a6a, 0xd8b04a, 0x3a6a4a, 0xb8b0a0, 0x6a4a8a];
            for (let row = 0; row < 3; row++) for (let i = 0; i < 5; i++) {
                if ((row + i) % 3 === 2) continue;
                box(r, sx - sw / 2 + 0.35 + i * ((sw - 0.7) / 4), zb - 0.42, y + 0.12 + row * 0.33, 0.5, 0.2, 0.06, std(bookC[(row * 5 + i) % bookC.length]));
            }
            const tw = w - 0.9, tx = a[0] + 0.2 + tw / 2, cush = std(0x2f5e4a, { roughness: 0.5 }), conc = std(0x9a9a96);
            [0, 1, 2].forEach((k) => {
                const dk = (3 - k) * 0.7, z0 = zb - 0.4 - dk, hk = (k + 1) * 0.16;
                box(r, tx, z0 + dk / 2, y, tw, hk, dk, conc); box(r, tx, z0 + dk / 2 + 0.05, y + hk, tw - 0.06, 0.05, dk - 0.1, cush);
            });
            box(r, a[0] + 0.2 + tw + 0.22, zb - 0.4 - 1.05, y, 0.4, 0.3, 2.1, conc);
            const l = textPlane('มุมมังงะ', Math.min(w - 0.4, 3)); l.position.set(cx, y + 0.04, a[1] + 0.6); g.add(l);
        }
        // counter (จุด E ในผัง): แนวเฉียงตามผนังกลุ่มงานบริการ หันหน้าออกโถง — black base, white top, glass band, cream panels, numbered windows, LIBRARY panel
        const ctr = new THREE.Group(); g.add(ctr);
        {
            const p = P(0.615, 0.455), L = 5.4, cx = 0, cz = 0;
            ctr.position.set(p[0], 0, p[1]); ctr.rotation.y = Math.PI / 4;
            box(ctr, cx, cz, y, 0.75, 0.52, L, M.black); box(ctr, cx - 0.05, cz, y + 0.52, 0.95, 0.06, L + 0.2, M.white);
            box(ctr, cx - 0.2, cz, y + 0.58, 0.06, 0.26, L, std(0xdfe8ee, { transparent: true, opacity: 0.5, roughness: 0.1 }));
            box(ctr, cx - 0.2, cz, y + 0.84, 0.08, 0.36, L, M.cream); box(ctr, cx - 0.2, cz, y + 1.2, 0.14, 0.06, L + 0.1, M.white);
            for (let k = -3; k <= 3; k++) box(ctr, cx - 0.2, cz + (k * L) / 7, y + 0.52, 0.1, 0.74, 0.06, M.white);
            [[1, 0.36], [2, 0.06], [3, -0.24]].forEach(([n, f]) => {
                const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
                x.fillStyle = '#2b2520'; x.beginPath(); x.arc(32, 32, 29, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '700 36px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 32, 34);
                const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
                const m = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }));
                m.position.set(cx - 0.25, y + 1.02, cz + f * L); m.rotation.y = -Math.PI / 2; m.userData.label = true; ctr.add(m);
            });
            box(ctr, cx - 0.1, cz + L / 2 + 0.9, y, 0.12, 1.25, 1.7, M.black);
            const lb = textPlane('LIBRARY', 1.4, 0xf2c230); lb.rotation.set(0, -Math.PI / 2, 0); lb.position.set(cx - 0.17, y + 0.75, cz + L / 2 + 0.9); ctr.add(lb);
        }
        own(ctr, 'counter');
        // gates + info screen behind the V glass
        const gate = new THREE.Group(); g.add(gate);
        {
            const p = at(b3, 0, -4.2); // ตรงกับ HS.gate.uv [0.593, 0.595]
            for (let i = -2; i <= 2; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.7, 16), M.steel); c.position.set(p[0] + tH[0] * i * 0.9, y + 0.35, p[1] + tH[1] * i * 0.9); c.castShadow = true; gate.add(c); }
            for (let i = -2; i < 2; i++) { const q = [p[0] + tH[0] * (i + 0.5) * 0.9, p[1] + tH[1] * (i + 0.5) * 0.9]; box(gate, q[0], q[1], y + 0.3, 0.04, 0.4, 0.5, std(0xcfe3ee, { transparent: true, opacity: 0.5 }), DIAG + Math.PI / 2); }
            const sc = at([p[0], p[1]], -2.6, 0.6); box(gate, sc[0], sc[1], y, 0.12, 1.0, 0.55, M.black, DIAG + Math.PI / 2);
        }
        own(gate, 'gate');
        // โถงหน้าประตู 2A (จุด A ในผัง, รูป floor2/a-lobby-*.jpg): ระหว่างประตูกระจก V กับแนวประตูกั้น
        // ผนังดำสองข้าง (ซ้ายเมื่อเดินเข้า = s บวก: โลโก้ MSU LIBRARY + ต้นคริสต์มาสเหลือง · ขวา: ผนังภาพ AREC)
        // ด้านหน้า: ผนังดำ–ช่องประตูกั้น–ผนังดำ มีแถบป้ายสีกรมท่า "สำนักวิทยบริการ" และอิฐด้านบน
        {
            const fy = new THREE.Group(); g.add(fy); const D0 = -0.5, D1 = -4.2, S = 3.6, O = 2.1, h = 0.95;
            [-1, 1].forEach((sd) => seg(fy, at(b3, sd * S, D0), at(b3, sd * S, D1), y, h, 0.14, M.black));
            seg(fy, at(b3, -S, D1), at(b3, -O, D1), y, h, 0.14, M.black); seg(fy, at(b3, O, D1), at(b3, S, D1), y, h, 0.14, M.black);
            seg(fy, at(b3, -O, D1), at(b3, O, D1), y + 0.6, 0.12, 0.16, std(0x22304a)); seg(fy, at(b3, -O, D1), at(b3, O, D1), y + 0.72, h - 0.72, 0.14, M.brick);
            [-1, 1].forEach((sd) => seg(fy, at(b3, sd * O, D1), at(b3, sd * 1.95, D1), y, 0.6, 0.06, M.entGlass));
            const sign = (w, hh, draw) => {
                const c = document.createElement('canvas'); c.width = 512; c.height = Math.round((512 * hh) / w); const x = c.getContext('2d'); draw(x, c.width, c.height);
                const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
                const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); m.userData.label = true; return m;
            };
            const face = (m, s, sd) => { const q = at(b3, s, (D0 + D1) / 2); m.position.set(q[0], y + 0.5, q[1]); m.rotation.y = Math.atan2(-sd * tH[0], -sd * tH[1]); fy.add(m); };
            face(sign(2.2, 0.7, (x, w, hh) => {
                x.textAlign = 'center'; x.fillStyle = '#f2a20c'; x.font = `700 ${hh * 0.5}px ${FONT}`; x.fillText('MSU', w / 2, hh * 0.48);
                x.fillStyle = '#fff'; x.font = `700 ${hh * 0.12}px ${FONT}`; x.fillText('MAHASARAKHAM UNIVERSITY', w / 2, hh * 0.64); x.font = `700 ${hh * 0.2}px ${FONT}`; x.fillText('LIBRARY', w / 2, hh * 0.9);
            }), S - 0.08, 1);
            face(sign(2.4, 0.5, (x, w, hh) => {
                x.fillStyle = '#f2a20c'; x.font = `700 ${hh * 0.3}px ${FONT}`; x.fillText('AREC', 6, hh * 0.45); x.fillStyle = '#e8e4dc';
                for (let r = 0; r < 4; r++) for (let k = 0; k < 13; k++) x.fillRect(w * 0.22 + k * w * 0.06, hh * 0.08 + r * hh * 0.22, w * 0.045, hh * 0.18);
            }), -S + 0.08, -1);
        }
        // แนวผนังปิดพื้นที่ I: ต่อจากผนังนอกด้านซ้ายเลียบใต้ห้องรองฯ / มุมมังงะ ไปชนมุมโถงหน้าประตู (ผู้ใช้แจ้ง 2026-12-17)
        seg(g, P(0.01, 0.664), at(b3, 3.6, -4.2), y, 0.6, 0.1, M.wall);
        // atrium: olive floor zones, tables, planters, trees
        const Z = [[[0.33, 0.33], [0.42, 0.29], [0.46, 0.38], [0.37, 0.43]], [[0.44, 0.28], [0.53, 0.26], [0.54, 0.35], [0.47, 0.38]], [[0.38, 0.46], [0.47, 0.42], [0.49, 0.48], [0.41, 0.53]]];
        const tb = [], ch = [];
        Z.forEach((z) => {
            const pts = z.map((a) => P(...a)); g.add(prism(pts, [], 0.02, y, M.green)); const c = centroid(pts);
            [[-1.2, -0.9], [1.2, -0.9], [-1.2, 0.9], [1.2, 0.9]].forEach(([s, d]) => {
                const q = at(c, s, d); tb.push([q[0], y + 0.42, q[1], DIAG]);
                [[0.55, 0], [-0.55, 0]].forEach(([a]) => { const r = at(q, a, 0); ch.push([r[0], y + 0.2, r[1], DIAG]); });
            });
        });
        instances(g, new THREE.BoxGeometry(0.85, 0.06, 0.85), M.wood, tb);
        instances(g, new THREE.CylinderGeometry(0.05, 0.05, 0.42, 6), M.steel, tb.map((t) => [t[0], t[1] - 0.21, t[2]]));
        instances(g, new THREE.BoxGeometry(0.34, 0.4, 0.34), std(0xd99a5b), ch);
        // โถงกลาง = หมุด 2E (ผู้ใช้เพิ่ม 2026-12-23): กระบะต้นไม้ ต้นไม้ และป้ายพื้น กดได้ · ตำแหน่งเดิมไม่เปลี่ยน
        const hall = new THREE.Group(); g.add(hall);
        [[0.34, 0.29], [0.4, 0.27]].forEach(([u, v]) => {
            const p = P(u, v); box(hall, p[0], p[1], y, 2.2, 0.4, 0.6, M.wood, DIAG);
            const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0).scale(2.2, 0.6, 0.8), M.shrub); l.position.set(p[0], y + 0.55, p[1]); l.rotation.y = DIAG; hall.add(l);
        });
        [[0.31, 0.37], [0.5, 0.27]].forEach(([u, v]) => { // เอาต้นที่ (0.3, 0.5) ออก — ทับกล่องห้องประชุม (ผู้ใช้สั่ง) // ต้นไม้ต้องอยู่ใต้ช่องโถง (ATR) ไม่งั้นทะลุพื้นชั้น 3
            const p = P(u, v); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.55, 14), M.pot); t.position.set(p[0], y + 0.27, p[1]); t.castShadow = true; hall.add(t);
            const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.2, 6), M.trunk); tr.position.set(p[0], y + 1, p[1]); hall.add(tr);
            const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 0), M.leaf); l.position.set(p[0], y + 1.8, p[1]); l.castShadow = true; hall.add(l);
        });
        const lab = textPlane('โถงกลาง (เปิดโล่งถึงชั้น 4)', 6, 0x5d564c); const lp = P(0.47, 0.47); lab.position.set(lp[0], y + 0.03, lp[1]); lab.rotation.z = TXA; hall.add(lab);
        own(hall, 'hall');
    }
    // floor 3 — เทียบผัง resources/plans/floor3.png: u = (x-270)/605, v = (y-15)/603
    // ผนังเฉียงในผังอยู่ลึกกว่าโมเดล → Nap Zone / ANAP / ห้องย่อย วางอิงผนังเฉียงของโมเดล (W(t, d): t ตามแนวผนัง 0..1, d ระยะเข้าข้างใน)
    {
        const g = FL[3].inter, y = 2 * FH;
        const panel = (w, hh, draw, opts = {}) => {
            const c = document.createElement('canvas'); c.width = 512; c.height = Math.max(8, Math.round((512 * hh) / w)); const x = c.getContext('2d'); draw(x, c.width, c.height);
            const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial(Object.assign({ map: t, transparent: true, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }, opts)));
            m.userData.label = true; return m;
        };
        const WA = OUT[2], WB = OUT[3], wl = Math.hypot(WB[0] - WA[0], WB[1] - WA[1]), wd = [(WB[0] - WA[0]) / wl, (WB[1] - WA[1]) / wl];
        let wn = [wd[1], -wd[0]]; if (wn[0] * (C[0] - WA[0]) + wn[1] * (C[1] - WA[1]) < 0) wn = [-wn[0], -wn[1]];
        const W = (t, d) => [WA[0] + wd[0] * t * wl + wn[0] * d, WA[1] + wd[1] * t * wl + wn[1] * d];
        const WROT = Math.atan2(-wd[1], wd[0]), WTX = WROT > Math.PI / 2 ? WROT - Math.PI : WROT < -Math.PI / 2 ? WROT + Math.PI : WROT;
        // แถวห้องย่อย 3A: BT(s, d) s ตามแนวโต๊ะ (tH), d ไปทางผนังเฉียง (nH) จากห้องกลาง (ROOM 04)
        const BMID = ((q) => [q[0] + nH[0] * 1.2, q[1] + nH[1] * 1.2])(W(0.6 + (3 * 1.35) / wl, 5.95)), // ถอยไปทางขอบอาคาร 1.2 (ไม่ถึงแนว Nap Zone) ให้หน้า ROOM ไม่แออัด
              BT = (s, d) => [BMID[0] + tH[0] * s + nH[0] * d, BMID[1] + tH[1] * s + nH[1] * d];
        const NT = 0.036; // เลื่อน Nap Zone ตามแนวผนังให้ปลายชนกล่องเทา
        const label = (t, maxW, p, rot) => { const l = textPlane(t, maxW, 0x5d564c); l.position.set(p[0], y + 0.03, p[1]); l.rotation.z = rot ?? 0; g.add(l); return l; };

        // ห้องน้ำ + ห้องหมวด 900 (บนขวา) · ห้องน้ำ + ห้องวารสาร (ล่างซ้าย)
        roomUV(g, y, 0.7, 0.0, 0.82, 0.15, 'ห้องน้ำ'); roomUV(g, y, 0.82, 0.0, 0.94, 0.15, 'ห้องหมวด 900');
        roomUV(g, y, 0.0, 0.7, 0.165, 0.81, 'ห้องน้ำ'); roomUV(g, y, 0.0, 0.81, 0.165, 1, 'ห้องวารสาร');
        // ชั้นหนังสือ: แถวบนชิดผนัง + แถวซ้าย
        const sh = []; for (let u = 0.13; u <= 0.681; u += 0.028) { const p = P(u, 0.07); sh.push([p[0], y + 0.475, p[1]]); }
        const sh2 = []; for (let v = 0.14; v <= 0.471; v += 0.03) { const p = P(0.08, v); sh2.push([p[0], y + 0.475, p[1]]); }
        // ตัดตู้ที่ปลายทะลุนอกอาคาร (มุมตัดซ้ายบน)
        const inside = (t, dx, dz) => inPoly([t[0] - dx, t[2] - dz], INNER) && inPoly([t[0] + dx, t[2] + dz], INNER);
        instances(g, new THREE.BoxGeometry(0.28, 0.95, 2.6), M.shelf, sh.filter((t) => inside(t, 0, 1.3))); instances(g, new THREE.BoxGeometry(2.6, 0.95, 0.28), M.shelf, sh2.filter((t) => inside(t, 1.3, 0)));

        // สนามหญ้าเทียมเฉพาะมุมโถง D (ล่างซ้าย) และ E (ขวา) — ขอบ A (เฉียงหน้า) B (ซ้าย) C (บน) เป็นโต๊ะอ่าน (ผู้ใช้สั่ง 2026-12-17)
        const turf = std(0x4c8a35, { roughness: 0.95 }), LO = offset(ATR, 2.6), LI = offset(ATR, 0.3), NA = ATR.length;
        const along = (p, q, d) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + ((q[0] - p[0]) * d) / l, p[1] + ((q[1] - p[1]) * d) / l]; };
        const patch = (i, j, L) => {
            const pi = (i - 1 + NA) % NA, nj = (j + 1) % NA;
            return [along(LO[i], LO[pi], L), LO[i], LO[j], along(LO[j], LO[nj], L), along(LI[j], LI[nj], L), LI[j], LI[i], along(LI[i], LI[pi], L)];
        };
        const PATCH = [patch(3, 4, 3.2), patch(1, 2, 3.6)], LM = offset(ATR, 1.45);
        PATCH.forEach((pl) => g.add(prism(pl, [], 0.02, y, turf)));
        // ต้นไม้ + ม้านั่งกลม 1 ต้นต่อมุม
        [[3, 4], [1, 2]].map(([i, j]) => [(LM[i][0] + LM[j][0]) / 2, (LM[i][1] + LM[j][1]) / 2]).forEach((p) => {
            const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.72, 0.22, 20), std(0x8a8076)); seat.position.set(p[0], y + 0.11, p[1]); seat.castShadow = true; g.add(seat);
            const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.8, 6), M.trunk); tr.position.set(p[0], y + 0.6, p[1]); g.add(tr);
            const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0).scale(1.5, 0.8, 1.5), M.leaf); l.position.set(p[0], y + 1.02, p[1]); l.castShadow = true; g.add(l);
        });
        // ขอบ B (ซ้าย) และ C (บน): โต๊ะอ่านเรียงแถวเดียวตามแนวขอบส้ม (เว้นมุมสนามหญ้าและหัวสะพาน)
        {
            const AS = offset(ATR, 1.55), tops = [], chairs = [], bx = P(0.37, 0)[0], Dc = [(ATR[3][0] + ATR[4][0]) / 2, (ATR[3][1] + ATR[4][1]) / 2];
            [[0, 1], [4, 5]].forEach(([i, j]) => {
                const p0 = AS[i], p1 = AS[j], L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), d = [(p1[0] - p0[0]) / L, (p1[1] - p0[1]) / L], nn = [-d[1], d[0]], rot = Math.atan2(-d[1], d[0]);
                // ขอบบน: 3 ตัว จัดกึ่งกลางช่วงระหว่างหัวสะพานกับสนามหญ้ามุมขวา (โต๊ะ+เก้าอี้ไม่ทับพื้นเขียว ซึ่งเริ่มที่ x ≈ 1.25)
                let ts = [];
                if (i === 0) { const a = bx + 1.7, b = 0.35, m = (a + b) / 2 - p0[0], sp = Math.min(2.25, (b - a) / 2); ts = [m - sp, m, m + sp]; }
                else for (let t = 1.4; t < L - 1.2; t += 2.3) ts.push(t);
                for (const t of ts) {
                    const p = [p0[0] + d[0] * t, p0[1] + d[1] * t];
                    if (i !== 0 && Math.hypot(p[0] - ATR[1][0], p[1] - ATR[1][1]) < 4.8 || Math.hypot(p[0] - Dc[0], p[1] - Dc[1]) < 4.0 || (i === 0 && Math.abs(p[0] - bx) < 1.6)) continue;
                    tops.push([p[0], y + 0.4, p[1], rot]);
                    [-1, 1].forEach((sa) => [-1, 1].forEach((sb) => chairs.push([p[0] + d[0] * sa * 0.36 + nn[0] * sb * 0.62, y + 0.16, p[1] + d[1] * sa * 0.36 + nn[1] * sb * 0.62, rot])));
                }
            });
            instances(g, new THREE.BoxGeometry(1.4, 0.05, 0.8), M.wood, tops); instances(g, new THREE.BoxGeometry(0.32, 0.32, 0.32), std(0x8d8f93), chairs);
        }

        // D: Nap Zone (จุด 3B) ริมหน้าต่าง + ผนังกระจก ANAP · ปลายชิดกล่องเทา (พื้นที่ลิฟต์) ด้วย NT · หน้า ANAP เป็นโต๊ะอ่านธรรมดา (ชุดโต๊ะอ่านด้านล่าง)
        {
            const nap = new THREE.Group(); g.add(nap);
            nap.add(prism([W(NT + 0.08, 0.45), W(NT + 0.52, 0.45), W(NT + 0.52, 3.2), W(NT + 0.08, 3.2)], [], 0.01, y + 0.004, std(0xd9c3a0)));
            // เตียงวางตามแนวยาวขนานผนัง 2 แถว สลับฟันปลา (แถวริมหน้าต่าง / แถวใน เหลื่อมครึ่งช่วง)
            [[0.95, [1.25, 3.55, 5.85]], [2.25, [2.4, 4.7, 7.0]]].forEach(([d, offs]) => offs.forEach((o) => {
                const p = W(NT + 0.08 + o / wl, d);
                box(nap, p[0], p[1], y, 1.9, 0.34, 0.7, M.wood, WROT); box(nap, p[0], p[1], y + 0.34, 1.84, 0.06, 0.66, M.black, WROT);
            }));
            const a = W(NT + 0.12, 3.2), b = W(NT + 0.52, 3.2), L = Math.hypot(b[0] - a[0], b[1] - a[1]), mid = W(NT + 0.32, 3.2);
            seg(nap, a, b, y, 0.28, 0.07, std(0x7d8a5a)); seg(nap, a, b, y + 0.92, 0.05, 0.08, M.black);
            for (let i = 0; i <= 8; i++) { const q = W(NT + 0.12 + (0.4 * i) / 8, 3.2); box(nap, q[0], q[1], y, 0.06, 0.95, 0.09, M.black, WROT); }
            const gl = panel(L, 0.64, (x, w, h) => {
                x.fillStyle = 'rgba(245,245,240,0.8)'; x.fillRect(0, 0, w, h); x.fillStyle = '#161514'; x.font = `700 ${h * 0.62}px ${FONT}`; x.textBaseline = 'middle'; x.textAlign = 'center';
                const word = 'ANAP'; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) x.fillText(word[j], (w * (i * 4 + j + 0.5)) / 12, h * 0.52);
            });
            gl.position.set(mid[0], y + 0.6, mid[1]); gl.rotation.y = WROT; nap.add(gl);
            const nl = textPlane('Nap Zone', 2.4, 0x5d564c), np = W(NT + 0.3, 1.6); nl.position.set(np[0], y + 0.03, np[1]); nl.rotation.z = WTX; nap.add(nl);
            own(nap, 'nap');
        }

        // B / C: ห้องย่อย ROOM 01–07 (จุด 3A) เรียงขนานแนวโต๊ะอ่าน (tH) หันหน้าเข้าโต๊ะ หลังติดผนังอิฐ · ROOM 01 อยู่ปลายฝั่ง Nap Zone
        {
            const bg = new THREE.Group(); g.add(bg); const navy = std(0x2b2f4a);
            // พื้นที่ลิฟต์หลังแถวห้องย่อย: กล่องเทาทึบจากผนังอิฐถึงขอบอาคาร ยาวไปชนผนังกระจก MSU LIBRARY (ไม่แสดงรายละเอียด กดไม่ได้)
            // หน้ากล่องเป็นผนังอิฐ + ประตูดำลายเหลือง (LIBRARY) 2 บาน: Staff Only ระหว่าง ROOM 02–03 และทางหนีไฟถัด ROOM 07 + ตู้ดับเพลิง (ตามรูปผู้ใช้)
            {
                const A0 = P(0.29, 0.66), sG = (A0[0] - BMID[0]) * tH[0] + (A0[1] - BMID[1]) * tH[1];
                const near = [], far = [];
                for (let k = 0; k <= 40; k++) {
                    const s = -5.1 + ((sG + 5.1) * k) / 40;
                    let d = 0.9; while (d < 20 && inPoly(BT(s, d + 0.1), INNER)) d += 0.1;
                    near.push(BT(s, 0.9)); far.unshift(BT(s, d));
                }
                g.add(prism(near.concat(far), [], 0.95, y, std(0xb9b5ae, { roughness: 0.85 })));
                seg(g, BT(-5.1, 0.83), BT(sG, 0.83), y, 0.95, 0.15, M.brick);
                const mkDoor = (sx) => { const door = panel(1.3, 0.85, (x, w, h) => {
                    x.fillStyle = '#1b1b1d'; x.fillRect(0, 0, w, h);
                    x.save(); x.beginPath(); x.rect(0, h * 0.2, w, h * 0.8); x.clip(); x.strokeStyle = '#f2c230'; x.lineWidth = w * 0.035;
                    for (let i = -6; i < 12; i++) { x.beginPath(); x.moveTo(i * w * 0.12, h); x.lineTo(i * w * 0.12 + h * 0.8, h * 0.2); x.stroke(); }
                    x.restore(); x.fillStyle = '#d8d8d8'; x.font = `700 ${h * 0.11}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('L I B R A R Y', w / 2, h * 0.1);
                    x.fillStyle = '#9a9a98'; x.fillRect(w / 2 - 1, h * 0.2, 2, h * 0.8);
                }, { transparent: false, depthWrite: true });
                const dp = BT(sx, 0.74); door.position.set(dp[0], y + 0.43, dp[1]); door.rotation.y = Math.atan2(-nH[0], -nH[1]); g.add(door); };
                mkDoor(-1.35); mkDoor(6.8); // ประตู Staff Only (ระหว่าง ROOM 02–03) · ประตูทางหนีไฟ (ถัด ROOM 07)
                const fc = BT(7.95, 0.72); box(g, fc[0], fc[1], y + 0.25, 0.45, 0.45, 0.08, std(0xc8281e), DIAG); // ตู้ดับเพลิง
            }
            for (let i = 0; i < 7; i++) {
                const c = BT((i < 2 ? i - 3 : i - 2) * 1.35, 0), r = new THREE.Group(); r.position.set(c[0], y, c[1]); r.rotation.y = DIAG; bg.add(r); // ROOM 01–02 | ประตู | ROOM 03–07
                box(r, 0, 0, 0.002, 1.26, 0.01, 1.44, M.roomFloor);
                box(r, 0, -0.72, 0, 1.3, 0.95, 0.06, M.woodCol);
                [-0.65, 0.65].forEach((x) => box(r, x, 0, 0, 0.06, 0.95, 1.5, navy));
                box(r, 0, 0.72, 0.89, 1.3, 0.06, 0.06, M.wood);
                box(r, 0, -0.48, 0.4, 1.1, 0.04, 0.42, M.wood); box(r, 0, -0.08, 0, 0.3, 0.32, 0.3, M.black);
                const l = textPlane(`ROOM 0${i + 1}`, 1.05, 0x2b2f4a); l.position.set(0, 0.03, 0.35); l.rotation.z = TXA - DIAG; r.add(l);
            }
            const lp = BT(0.68, -1.15), l = textPlane('ห้องย่อย ROOM 01–07', 4.4, 0x5d564c); l.position.set(lp[0], y + 0.03, lp[1]); l.rotation.z = TXA; bg.add(l);
            own(bg, 'booths');
        }

        // A: โต๊ะคอมพิวเตอร์ (ฉากกั้นเขียว) + ผนังกระจก MSU LIBRARY
        {
            // ผนังกระจกยาวจนชนขอบอาคาร (ผนังเฉียงล่าง) แบ่งโซน A กับโต๊ะอ่าน G
            const A0 = P(0.29, 0.66), AQ = (s, d) => [A0[0] + nH[0] * s - tH[0] * d, A0[1] + nH[1] * s - tH[1] * d];
            let GL = 0; while (GL < 30 && inPoly(AQ(GL + 0.1, 0), INNER)) GL += 0.1;
            const gc = AQ(GL / 2, 0);
            seg(g, AQ(0, 0), AQ(GL, 0), y + 0.92, 0.05, 0.08, M.black);
            const gw = panel(GL, 0.9, (x, w, h) => {
                x.fillStyle = 'rgba(236,238,236,0.78)'; x.fillRect(0, 0, w, h); x.font = `700 ${h * 0.42}px ${FONT}`; x.textBaseline = 'middle'; x.textAlign = 'center';
                'MSU LIBRARY'.split('').forEach((ch, i) => { x.fillStyle = i < 3 ? '#161514' : '#f2a20c'; x.fillText(ch, ((w * (i + 1.2)) / 13) * Math.min(1, 8 / GL), h * 0.55); });
            });
            gw.position.set(gc[0], y + 0.47, gc[1]); gw.rotation.y = Math.atan2(-nH[1], nH[0]); g.add(gw);
            // โต๊ะกากบาท 2 ชุด: ฉากกั้นเขียวไขว้กัน + โต๊ะ 4 ตัวในแต่ละมุม
            const dg = std(0x5e6b3c), mon = std(0x15161a), leg = std(0x9a9a98), purple = std(0x6a3fb0);
            // ย่อ 0.75 วางเรียงตามแนวผนังกระจก ถัดจากขอบกล่องเทา
            const k = 0.75, sB = (BMID[0] + nH[0] * 0.83 - A0[0]) * nH[0] + (BMID[1] + nH[1] * 0.83 - A0[1]) * nH[1], cs = sB - 1.25 * k - 0.3;
            [[cs, 1.25 * k + 0.3], [cs - 2.5 * k - 0.9, 1.25 * k + 0.3]].forEach(([s0, d0]) => { // 2 ชุดเรียงตามแนวผนังกระจก MSU LIBRARY (เส้นดำ)
                const p = AQ(s0, d0);
                box(g, p[0], p[1], y + 0.38 * k, 2.5 * k, 0.3, 0.05, dg, DIAG); box(g, p[0], p[1], y + 0.38 * k, 0.05, 0.3, 2.5 * k, dg, DIAG);
                [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a1, a2]) => {
                    const q = [p[0] + tH[0] * a1 * 0.6 * k + nH[0] * a2 * 0.6 * k, p[1] + tH[1] * a1 * 0.6 * k + nH[1] * a2 * 0.6 * k];
                    box(g, q[0], q[1], y + 0.38 * k, 1.1 * k, 0.04, 1.1 * k, M.woodCol, DIAG); box(g, q[0], q[1], y, 0.9 * k, 0.38 * k, 0.9 * k, leg, DIAG);
                    const m = [p[0] + tH[0] * a1 * 0.35 * k + nH[0] * a2 * 0.35 * k, p[1] + tH[1] * a1 * 0.35 * k + nH[1] * a2 * 0.35 * k];
                    box(g, m[0], m[1], y + 0.42 * k, 0.36 * k, 0.24 * k, 0.04, mon, DIAG + Math.PI / 4);
                    const c = [p[0] + tH[0] * a1 * 1.25 * k + nH[0] * a2 * 1.25 * k, p[1] + tH[1] * a1 * 1.25 * k + nH[1] * a2 * 1.25 * k];
                    box(g, c[0], c[1], y, 0.32 * k, 0.32 * k, 0.32 * k, purple, DIAG);
                });
            });
        }

        // F: ห้องคอมพิวเตอร์ (จุด 3C)
        {
            const lab = new THREE.Group(); g.add(lab);
            // คอมพิวเตอร์ 2 แถวขนานผนังอิฐห้องน้ำ (แถวยาวไปทางหน้าต่าง) · ชั้นหนังสือฝั่งขวา
            const a = P(0.012, 0.618), b = P(0.163, 0.697);
            lab.add(prism([a, [b[0], a[1]], b, [a[0], b[1]]], [], 0.01, y + 0.004, std(0xe2e0db)));
            const desk = [], monitor = [], tower = [], chair = [];
            for (let i = 0; i < 2; i++) for (let k = 0; k < 6; k++) {
                // จอหันออกทางจุด G (ตะวันออก): จออยู่ขอบโต๊ะฝั่งหน้าต่าง คนนั่งฝั่ง G
                const p = P(0.03 + k * 0.025, 0.676 - i * 0.034);
                desk.push([p[0], y + 0.4, p[1]]); monitor.push([p[0] - 0.12, y + 0.58, p[1]]); tower.push([p[0] - 0.05, y + 0.55, p[1] - 0.36]); chair.push([p[0] + 0.38, y + 0.16, p[1]]);
            }
            instances(lab, new THREE.BoxGeometry(0.5, 0.04, 1.0), M.woodCol, desk); instances(lab, new THREE.BoxGeometry(0.04, 0.3, 0.46), std(0x15161a), monitor);
            instances(lab, new THREE.BoxGeometry(0.34, 0.3, 0.16), std(0x15161a), tower); instances(lab, new THREE.BoxGeometry(0.34, 0.32, 0.32), M.black, chair);
            const l = textPlane('ห้องคอมพิวเตอร์', 3, 0x5d564c), lp = P(0.088, 0.608); l.position.set(lp[0], y + 0.03, lp[1]); lab.add(l);
            own(lab, 'complab');
            // ชั้นหนังสือสีน้ำตาลฝั่งใน (แทนแถวคอมพิวเตอร์เดิม)
            const sh3 = []; [0.5, 0.53, 0.56, 0.59].forEach((v) => { const p = P(0.08, v); sh3.push([p[0], y + 0.475, p[1]]); });
            instances(g, new THREE.BoxGeometry(2.6, 0.95, 0.28), M.shelf, sh3); // ขนาดและแนวเดียวกับชั้นแถวซ้าย (u .08)
        }

        // H: Ai-LAB / บริการวารสาร–หนังสือพิมพ์
        {
            const p = P(0.215, 0.905), q = P(0.255, 0.865); // ถอยลงชิดขอบอาคาร ไม่ทับโต๊ะอ่าน
            box(g, p[0], p[1], y, 1.2, 0.95, 0.38, std(0x2346a6)); box(g, p[0] + 1.4, p[1] - 0.3, y, 0.55, 0.85, 0.36, M.woodCol); box(g, p[0] + 2.1, p[1] - 0.5, y, 0.55, 0.85, 0.36, M.woodCol);
            box(g, q[0], q[1], y + 0.38, 1.4, 0.04, 0.6, M.woodCol); box(g, q[0], q[1], y, 1.3, 0.38, 0.08, std(0x9a9a98));
            label('Ai-LAB · วารสาร', 3.2, P(0.25, 0.95));
        }

        // โต๊ะอ่าน (G, รอบ B/C, I) — วางเป็นตารางตามแนวเฉียง แล้วตัดส่วนที่ทับโซนอื่นออก
        {
            const zones = [
                [[0.19, 0.64], [0.28, 0.65], [0.47, 0.88], [0.4, 0.9], [0.3, 0.91], [0.3, 0.83], [0.25, 0.83], [0.25, 0.79], [0.19, 0.79]], // เว้นโต๊ะข้าง Ai-LAB
                [[0.33, 0.48], [0.46, 0.33], [0.62, 0.36], [0.679, 0.424], [0.539, 0.624], [0.479, 0.684], [0.34, 0.52]], // ขยายตามแถว ROOM ที่ถอย 1.2
                [[0.44, 0.13], [0.69, 0.17], [0.72, 0.2], [0.64, 0.36], [0.5, 0.33]],
                [[0.66, 0.24], [0.8, 0.22], [0.86, 0.32], [0.74, 0.42], [0.66, 0.37]], // C: ขวาของสนามหญ้ามุมขวา
            ].map((z) => z.map((a) => P(...a)));
            zones.push([W(NT + 0.06, 3.3), W(NT + 0.52, 3.3), W(NT + 0.52, 8), W(NT + 0.06, 8)]); // หน้า ANAP: โต๊ะอ่านธรรมดาแบบหน้า 3A
            const A0 = P(0.29, 0.66), aBox = [A0, [A0[0] + nH[0] * 30, A0[1] + nH[1] * 30], [A0[0] + nH[0] * 30 - tH[0] * 6.5, A0[1] + nH[1] * 30 - tH[1] * 6.5], [A0[0] - nH[0] * 1.5 - tH[0] * 6.5, A0[1] - nH[1] * 1.5 - tH[1] * 6.5], [A0[0] - nH[0] * 1.5, A0[1] - nH[1] * 1.5]];
            const bBox = [BT(-5.8, -1.6), BT(7.5, -1.6), BT(7.5, 0.3), BT(12, 0.3), BT(12, 9), BT(-5.8, 9)], nBox = [W(NT + 0.03, 0), W(NT + 0.56, 0), W(NT + 0.56, 4.0), W(NT + 0.03, 4.0)];
            // ขอบ A (เฉียงหน้า): โต๊ะตารางเดิมเติมจนชิดราวโถง · ฝั่งขอบ B/C เว้นไว้ให้แถวโต๊ะตามแนวขอบ · เว้นมุมสนามหญ้า D/E
            const ATR15 = offset(ATR, 1.5), ATR31 = offset(ATR, 3.1), ac = centroid(ATR), sd = (p) => (ATR[3][0] - ATR[2][0]) * (p[1] - ATR[2][1]) - (ATR[3][1] - ATR[2][1]) * (p[0] - ATR[2][0]);
            const seSide = (p) => Math.sign(sd(p)) !== Math.sign(sd(ac)), Dm = [(ATR[3][0] + ATR[4][0]) / 2, (ATR[3][1] + ATR[4][1]) / 2];
            const nearPatch = (p) => Math.hypot(p[0] - ATR[1][0], p[1] - ATR[1][1]) < 5.0 || Math.hypot(p[0] - Dm[0], p[1] - Dm[1]) < 4.2;
            const O = P(0.45, 0.45), tops = [], chairs = [];
            for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) {
                const p = [O[0] + tH[0] * i * 2.3 + nH[0] * j * 2.1, O[1] + tH[1] * i * 2.3 + nH[1] * j * 2.1];
                const bd = (p[0] - BMID[0]) * nH[0] + (p[1] - BMID[1]) * nH[1], onlyE = inPoly(p, zones[1]) && !zones.some((z, zi) => zi !== 1 && inPoly(p, z));
                if (onlyE && (bd > -2 || bd < -6)) continue; // หน้าแถว ROOM: 2 แถว เว้นทางเดินหน้า ROOM (ตามรูป)
                if (!zones.some((z) => inPoly(p, z)) || inPoly(p, ATR15) || (inPoly(p, ATR31) && !seSide(p)) || nearPatch(p) || inPoly(p, aBox) || !inPoly(p, OI2) || inPoly(p, bBox) || inPoly(p, nBox)) continue;
                tops.push([p[0], y + 0.4, p[1], DIAG]);
                [-1, 1].forEach((sa) => [-1, 1].forEach((sb) => chairs.push([p[0] + tH[0] * sa * 0.36 + nH[0] * sb * 0.62, y + 0.16, p[1] + tH[1] * sa * 0.36 + nH[1] * sb * 0.62, DIAG])));
            }
            instances(g, new THREE.BoxGeometry(1.4, 0.05, 0.8), M.wood, tops); instances(g, new THREE.BoxGeometry(0.32, 0.32, 0.32), std(0x8d8f93), chairs);
        }
    }
    // floor 4 — เทียบผัง resources/plans/floor4.png: u = (x-235)/651, v = (y-30)/610 (Q(x, y) = พิกัดพิกเซลผัง → world)
    {
        const g = FL[4].inter, y = 3 * FH, Q = (x, yy) => P((x - 235) / 651, (yy - 30) / 610), toUV = (p) => [p[0] / FW + 0.5, p[1] / FD + 0.5];
        const grey = std(0xb9b5ae, { roughness: 0.85 });
        // แถวบน: ห้องมีชัย · ห้องจดหมายเหตุ · ห้องอ้างอิง (G) · ห้องน้ำ 2 · ห้องนานาชาติ International House (F)
        roomUV(g, y, 0.261, 0.0, 0.392, 0.164, 'ห้องมีชัย'); roomUV(g, y, 0.392, 0.0, 0.518, 0.164, 'ห้องจดหมายเหตุ'); roomUV(g, y, 0.518, 0.0, 0.661, 0.164, 'ห้องอ้างอิง');
        roomUV(g, y, 0.661, 0.0, 0.714, 0.082, 'ห้องน้ำ'); roomUV(g, y, 0.714, 0.0, 0.773, 0.082, 'ห้องน้ำ');
        roomPoly(g, y, [[0.773, 0], [0.992, 0], [0.992, 0.164], [0.773, 0.164]], 'A407', [0.882, 0.152], 'a407'); // International House ขยายชนขอบอาคาร
        roomPoly(g, y, [[0, 0.17], [0.17, 0], [0.261, 0], [0.261, 0.164], [0.2, 0.189], [0.2, 0.234], [0, 0.234]], 'ห้องบุญชนะ', [0.12, 0.17]);
        // ห้องเรียนรู้ C (5 ห้อง: ซ้าย 2 · กลาง 1 · ขวา 2) · B, A (ห้องละ 8: แถวละ 4 มีทางเดินกลาง)
        const rg = new THREE.Group(); g.add(rg);
        // C: บน 2 (C4 ซ้าย, C5 ขวา) · ห้องเล็กกลางซ้าย C3 (ข้างทางเดิน "ห้องเรียนรู้ C") · ล่าง 2 (C2 ซ้าย, C1 ขวา) ติดกับ B
        // A, B: แถวล่างเลข 1–4 จากขวา (ฝั่งทางเดิน) ไปซ้าย · แถวบนเลข 5–8 จากซ้ายไปขวา (ผู้ใช้กำหนด)
        const XU = [0, 0.051, 0.098, 0.149, 0.2], R = {
            C1: [0.098, 0.356, 0.2, 0.418], C2: [0, 0.356, 0.098, 0.418], C3: [0, 0.295, 0.062, 0.356], C4: [0, 0.234, 0.098, 0.295], C5: [0.098, 0.234, 0.2, 0.295],
        };
        [['B', 0.418, 0.47, 0.505, 0.554], ['A', 0.554, 0.602, 0.638, 0.689]].forEach(([L, t0, t1, b0, b1]) => {
            for (let i = 0; i < 4; i++) { R[`${L}${i + 1}`] = [XU[3 - i], b0, XU[4 - i], b1]; R[`${L}${i + 5}`] = [XU[i], t0, XU[i + 1], t1]; }
        });
        ['C1', 'C2', 'C3', 'C4', 'C5', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8'].forEach((nm) => roomUV(rg, y, ...R[nm], nm));
        own(rg, 'rooms');
        // ห้องน้ำ (H) + กลุ่มงาน IT (รวมห้องเซิร์ฟเวอร์แล้ว · ขยายชนขอบอาคาร)
        roomUV(g, y, 0, 0.689, 0.123, 0.742, 'ห้องน้ำ'); roomUV(g, y, 0, 0.742, 0.123, 0.795, 'ห้องน้ำ');
        roomPoly(g, y, [[0, 0.795], [0.2, 0.795], [0.2, 0.992], [0, 0.992]], 'กลุ่มงาน IT', [0.1, 0.89]);

        // A: ห้องเล็ก (carrel) ชิดผนังอิฐหน้าห้องเรียนรู้ หันหน้าออกทางเดิน · จุด 4C (ของจริง 3·7·7·4 ห้อง วางลดลงให้พอดี)
        {
            const cg = new THREE.Group(); g.add(cg); const panelM = std(0x3a2418, { roughness: 0.5 });
            // เว้นหน้าทางเดินกลางของห้อง C, B, A และหน้าห้องน้ำ
            [[0.236, 2], [0.36, 4], [0.508, 3], [0.64, 2]].forEach(([v0, n]) => {
                for (let i = 0; i < n; i++) {
                    const p = P(0.2, v0 + (i + 0.5) * 0.0235), r = new THREE.Group(); r.position.set(p[0] + 0.62, y, p[1]); cg.add(r);
                    box(r, 0, 0, 0.002, 1.06, 0.01, 0.84, M.wood);
                    box(r, -0.53, 0, 0, 0.06, 0.95, 0.88, panelM);
                    [-0.44, 0.44].forEach((z) => box(r, 0, z, 0, 1.1, 0.95, 0.06, panelM));
                    box(r, 0.53, 0, 0.89, 0.06, 0.06, 0.88, M.wood);
                    box(r, -0.3, 0, 0.4, 0.42, 0.04, 0.78, M.wood); box(r, 0.05, 0, 0, 0.3, 0.32, 0.3, M.black);
                }
            });
            own(cg, 'carrels');
        }

        // ประตูทางเข้าห้องเรียนรู้ C / B / A (ช่องทางเดินกลาง): กรอบอลูมิเนียม + กระจกฝ้าลายตัวอักษรห้อง + แถบเหลือง MSU (ตามรูป)
        {
            const dg = new THREE.Group(); g.add(dg); const X = P(0.2, 0)[0] + 0.03;
            [['C', 0.295, 0.356], ['B', 0.47, 0.505], ['A', 0.602, 0.638]].forEach(([L, v0, v1]) => {
                const w = (v1 - v0) * FD, hh = 0.78, c = document.createElement('canvas'); c.width = 512; c.height = Math.round((512 * hh) / w);
                const x = c.getContext('2d'), W = c.width, H = c.height;
                x.fillStyle = 'rgba(214,222,226,0.62)'; x.fillRect(0, 0, W, H);
                x.save(); x.beginPath(); x.rect(0, 0, W, H); x.clip(); x.font = `700 ${H * 1.05}px Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
                [[0.09, 'rgba(255,255,255,0.95)'], [0.055, 'rgba(196,205,210,1)'], [0.025, 'rgba(255,255,255,0.95)']].forEach(([lw, col]) => { x.lineWidth = H * lw; x.strokeStyle = col; x.strokeText(L, W * 0.42, H * 0.56); });
                x.restore();
                x.strokeStyle = '#c9ccce'; x.lineWidth = W * 0.022; x.strokeRect(0, 0, W, H);
                [0.2, 0.5, 0.8].forEach((t) => { x.beginPath(); x.moveTo(W * t, H * (t === 0.5 ? 0.26 : 0)); x.lineTo(W * t, H); x.stroke(); });
                x.beginPath(); x.moveTo(0, H * 0.26); x.lineTo(W, H * 0.26); x.stroke();
                x.fillStyle = '#f2c230'; x.fillRect(W * 0.21, H * 0.62, W * 0.58, H * 0.07); x.fillStyle = '#161514'; x.font = `700 ${H * 0.05}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
                [0.35, 0.65].forEach((t) => x.fillText('MSU', W * t, H * 0.657));
                const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
                const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }));
                const z = P(0, (v0 + v1) / 2)[1]; m.position.set(X, y + hh / 2, z); m.rotation.y = Math.PI / 2; m.userData.label = true; dg.add(m);
                // กรอบอลูมิเนียม + แถบเหลือง (3 มิติ ให้เห็นจากทุกมุม)
                const za = P(0, v0)[1], zb = P(0, v1)[1], alu = M.steel;
                [za, zb].forEach((zz) => box(dg, X, zz, y, 0.05, hh, 0.05, alu)); box(dg, X, (za + zb) / 2, y + hh - 0.03, 0.05, 0.05, w, alu);
                box(dg, X, (za + zb) / 2, y + hh * 0.29, 0.04, hh * 0.05, w * 0.58, M.gold);
            });
            own(dg, 'rooms');
        }

        // แนวห้องเฉียงล่าง: แกน s ตามแนวทางเดินริมโถง (จากมุมห้อง Studio/ห้องอบรม ขึ้นไปขวาบน), d ลึกเข้าไปจนชนผนังอาคาร
        {
            const I0 = Q(430, 427), I1 = Q(685, 170), al = Math.hypot(I1[0] - I0[0], I1[1] - I0[1]), ax = [(I1[0] - I0[0]) / al, (I1[1] - I0[1]) / al], nx = [-ax[1], ax[0]];
            const F = (s, d) => [I0[0] + ax[0] * s + nx[0] * d, I0[1] + ax[1] * s + nx[1] * d];
            const BROT = Math.atan2(-ax[1], ax[0]), BTX = BROT > Math.PI / 2 ? BROT - Math.PI : BROT < -Math.PI / 2 ? BROT + Math.PI : BROT;
            // ห้องในแนวเฉียง = สี่เหลี่ยมตามแกน s ตัดด้วยผนังอาคาร (INNER) + เส้นแนวทางเดิน (clip) · ปลายสองข้างระนาบกับแนวทางเดินซ้าย/บน ตามผัง (ผู้ใช้สั่ง)
            const clipHalf = (poly, a, b, keep) => {
                const side = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), ks = Math.sign(side(keep)), out = [];
                poly.forEach((p, i) => {
                    const q = poly[(i + 1) % poly.length], sp = side(p) * ks, sq = side(q) * ks;
                    if (sp >= 0) out.push(p);
                    if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
                });
                return out;
            };
            const LEFT = [P(0.266, 0), P(0.266, 1), P(0.6, 0.8)], TOP = [P(0, 0.2295), P(1, 0.2295), P(0.7, 0.6)];
            const bandPoly = (s0, s1, cuts = []) => cuts.reduce((pl, c) => clipHalf(pl, ...c), INNER.reduce((pl, a, i) => clipHalf(pl, a, INNER[(i + 1) % INNER.length], C), [F(s0, 0), F(s1, 0), F(s1, 25), F(s0, 25)]));
            const depth = (s) => { let d = 0; while (d < 20 && inPoly(F(s, d + 0.1), INNER)) d += 0.1; return d; };
            const band = (s0, s1, name, key, cuts, front) => {
                const pl = bandPoly(s0, s1, cuts), r = roomPoly(g, y, pl.map(toUV), '', null, key);
                if (name) {
                    const cx = centroid(pl), q = front ? F((s0 + s1) / 2, 0.5) : cx, l = textPlane(name, Math.min(5, s1 - s0 - 0.5));
                    l.position.set(q[0], y + 0.03, q[1]); l.rotation.z = BTX; r.add(l); if (key) own(l, key);
                }
                return r;
            };
            // ห้องอบรมคอมพิวเตอร์ (A412 / A410 / A407): โต๊ะคอมเรียงแถวตามแนวยาวห้อง หันหน้าไปจอ + โต๊ะวิทยากรบนเวทีริมหน้าต่าง (ตามรูป)
            const deskM = M.wood, monM = M.black, chairM = std(0x2a2a2c), stageM = std(0x9c8f80, { roughness: 0.95 }), screenM = std(0xfbfbf8, { roughness: 0.5 });
            const labFill = (O, aS, aD, sLen, dLen, key, left) => { // left = เวทีวิทยากรฝั่งซ้าย (s น้อย) จอฉายไปฝั่งขวา
                const ss = left ? 1.05 : sLen - 1.05, sx = left ? sLen - Math.min(2.4, sLen * 0.35) : Math.min(2.4, sLen * 0.35);
                const L = (s, d) => [O[0] + aS[0] * s + aD[0] * d, O[1] + aS[1] * s + aD[1] * d], rot = Math.atan2(-aS[1], aS[0]), lg = new THREE.Group(); g.add(lg);
                const ds = [], ms = [], cs = [], dl = (sLen - 1.6) / 2, mid = sLen / 2; // แถวละ 2 ชุด เว้นช่องเดินกลาง 0.7
                for (let d = 1.0; d < dLen - 1.5; d += 0.85) {
                    [0.45 + dl / 2, sLen - 0.45 - dl / 2].forEach((ss) => { const p = L(ss, d); ds.push([p[0], y, p[1], rot]); });
                    for (let k = 0, n = Math.floor(dl / 0.42); k < 2 * n; k++) { const s = k < n ? 0.45 + (k + 0.5) * (dl / n) : mid + 0.35 + (k - n + 0.5) * (dl / n), m = L(s, d + 0.05), c = L(s, d - 0.26); ms.push([m[0], y, m[1], rot]); cs.push([c[0], y, c[1], rot]); }
                }
                const st = L(ss, dLen - 0.65), sm = L(ss, dLen - 0.6), sc = L(ss, dLen - 0.95);
                ms.push([sm[0], y + 0.1, sm[1], rot]); cs.push([sc[0], y + 0.1, sc[1], rot]);
                instances(lg, new THREE.BoxGeometry(dl, 0.03, 0.28).translate(0, 0.3, 0), deskM, ds);
                instances(lg, new THREE.BoxGeometry(0.3, 0.2, 0.025).translate(0, 0.43, 0), monM, ms);
                instances(lg, new THREE.BoxGeometry(0.2, 0.24, 0.2).translate(0, 0.12, 0), chairM, cs);
                box(lg, st[0], st[1], y, 1.2, 0.1, 0.9, stageM, rot); const dk = L(ss, dLen - 0.62); box(lg, dk[0], dk[1], y + 0.1, 0.6, 0.3, 0.3, deskM, rot);
                const sp = L(sx, dLen - 0.12); box(lg, sp[0], sp[1], y + 0.18, Math.min(3, sLen * 0.5), 0.6, 0.03, screenM, rot);
                if (key) own(lg, key);
            };
            band(-8, 0, 'ห้อง Studio', null, [LEFT]);
            band(0, 6.4, 'A412', 'lab', [], true);
            band(8.2, 14.3, 'A411');
            band(16.1, 22.5, 'A410', 'a410', [], true);
            band(22.5, 40, 'กลุ่มงานผลิตสื่อฯ', null, [TOP]); // ปลายยาวไปชนขอบอาคารแบบห้อง Studio
            // พื้นที่ลิฟต์ซ้าย–ขวาห้อง A411 (กว้างเท่ากัน): ห้องสีเทาทึบชิดขอบอาคาร ไม่แสดงรายละเอียด
            [[6.4, 8.2], [14.3, 16.1]].forEach(([s0, s1]) => g.add(prism(bandPoly(s0, s1), [], 0.95, y, grey)));
            labFill(F(0, 0), ax, nx, 6.4, Math.min(depth(0.3), depth(6.1)) - 0.1, 'lab', true);
            labFill(F(16.1, 0), ax, nx, 6.4, Math.min(depth(16.4), depth(22.2)) - 0.1, 'a410', true);
            { const O = P(0.773, 0.0084); labFill(O, [0, 1], [1, 0], (0.164 - 0.0084) * FD, (0.992 - 0.773) * FW, 'a407'); } // A407: แถวตามแนวตั้ง หันไปผนังขวา เวทีวิทยากรชิดขอบเหมือน A412/A410

            // หน้าห้องตามรูป: A412 / A410 = อิฐล่าง + กระจก + แถบเหลือง–ดำ MSU · International House (A407) = กรอบขาว + กระจก + ป้ายชื่อ
            const glassF = std(0x8fa3ad, { roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.45 });
            const sign = (w, hh, draw) => {
                const c = document.createElement('canvas'); c.width = 1024; c.height = Math.max(16, Math.round((1024 * hh) / w)); const x = c.getContext('2d'); draw(x, c.width, c.height);
                const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
                const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, toneMapped: false })); m.userData.label = true; return m;
            };
            const front = (pa, pb, o, code, kind) => {
                const A = [pa[0] + o[0] * 0.1, pa[1] + o[1] * 0.1], B = [pb[0] + o[0] * 0.1, pb[1] + o[1] * 0.1], L = Math.hypot(B[0] - A[0], B[1] - A[1]), mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
                let p;
                if (kind === 'yellow') {
                    seg(g, A, B, y, 0.32, 0.08, M.brick); seg(g, A, B, y + 0.32, 0.42, 0.04, glassF);
                    p = sign(L, 0.2, (x, w, h) => {
                        x.fillStyle = '#f2c230'; x.fillRect(0, 0, w, h); x.fillStyle = '#161514'; x.beginPath(); x.moveTo(w * 0.74, 0); x.lineTo(w, 0); x.lineTo(w, h); x.lineTo(w * 0.68, h); x.fill();
                        x.font = `700 ${h * 0.6}px ${FONT}`; x.textBaseline = 'middle'; x.fillText(code, w * 0.05, h * 0.55); x.fillText('MSU', w * 0.5, h * 0.55);
                    });
                    p.position.set(mid[0], y + 0.84, mid[1]);
                } else {
                    seg(g, A, B, y, 0.08, 0.08, M.white); seg(g, A, B, y + 0.08, 0.86, 0.04, glassF);
                    p = sign(L, 0.18, (x, w, h) => {
                        x.fillStyle = 'rgba(245,245,242,0.92)'; x.fillRect(0, 0, w, h); x.fillStyle = '#4a4a4a'; x.font = `700 ${h * 0.6}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(code, w / 2, h * 0.55);
                    });
                    p.position.set(mid[0], y + 0.8, mid[1]);
                }
                p.rotation.y = Math.atan2(o[0], o[1]); g.add(p);
            };
            const inward = [-nx[0], -nx[1]];
            front(F(0, 0), F(6.4, 0), inward, 'A412', 'yellow');
            front(F(16.1, 0), F(22.5, 0), inward, 'A410', 'yellow');
            front(P(0.773, 0.164), P(0.992, 0.164), [0, 1], 'A407', 'intl');
        }
    }
    /* atrium stairs */
    {
        const p = P(0.33, 0.31);
        [2, 3].forEach((n) => {
            const g = FL[n].inter, y = (n - 1) * FH, len = 4.2, ang = Math.atan(FH / 2 / len);
            [[-0.7, 0], [0.7, 1]].forEach(([o, k]) => {
                const s = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.35, len), M.white); s.rotation.order = 'YXZ'; s.rotation.y = DIAG + Math.PI / 2; s.rotation.x = (k ? 1 : -1) * ang;
                s.position.set(p[0] + tH[0] * o, y + FH / 4 + (k ? FH / 2 : 0), p[1] + tH[1] * o); s.castShadow = true; g.add(s);
            });
            box(g, p[0] + nH[0] * -2.2, p[1] + nH[1] * -2.2, y + FH / 2 - 0.15, 3, 0.2, 1.6, M.white, DIAG);
        });
        // สะพานจากหัวบันได (กลางโถง) ขึ้นเหนือไปขอบโถงด้านบน ชั้น 3 และ 4
        const a4 = P(0.37, 0.3), b4 = P(0.37, 0.228 - 0.35 / FD);
        [[3, a4, b4], [4, a4, b4]].forEach(([n, pa, pb]) => {
            const g = FL[n].walls, y = (n - 1) * FH, dd = [pb[0] - pa[0], pb[1] - pa[1]], dl = Math.hypot(...dd), sd = [(-dd[1] / dl) * 1.2, (dd[0] / dl) * 1.2];
            seg(g, pa, pb, y - 0.14, 0.14, 2.4, M.floor);
            [-1, 1].forEach((s) => seg(g, [pa[0] + sd[0] * s, pa[1] + sd[1] * s], [pb[0] + sd[0] * s, pb[1] + sd[1] * s], y, 0.5, 0.05, M.glass));
        });
    }

    /* ---------- pins ---------- */
    let holo = false;
    function pinTex(n, on) {
        const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const A = holo ? '#38d6ff' : '#ffc40c', D = holo ? '#061a44' : '#161514';
        x.beginPath(); x.arc(64, 64, 52, 0, Math.PI * 2); x.fillStyle = on ? A : D; x.fill(); x.lineWidth = 8; x.strokeStyle = on ? D : A; x.stroke();
        x.fillStyle = on ? D : '#ffffff'; x.font = `700 ${String(n).length > 1 ? 52 : 62}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 64, 68);
        const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
    }
    const PINS = {};
    Object.entries(HS).forEach(([k, h]) => {
        const p = P(...h.uv), fy = (h.floor - 1) * FH;
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pinTex(h.n, false), depthTest: false, transparent: true }));
        s.renderOrder = 10; s.userData.key = k; s.userData.tex = [s.material.map, pinTex(h.n, true)];
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), new THREE.MeshBasicMaterial({ color: 0x161514, transparent: true, opacity: 0.7, depthTest: false })); stem.renderOrder = 9;
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.75, 32), new THREE.MeshBasicMaterial({ color: 0xf2c230, transparent: true, depthTest: false, side: THREE.DoubleSide }));
        ring.rotation.x = -Math.PI / 2; ring.renderOrder = 9;
        stem.userData.skip = ring.userData.skip = true;
        scene.add(s, stem, ring); pickables.push(s);
        PINS[k] = { s, stem, ring, base: new THREE.Vector3(p[0], fy, p[1]) };
    });

    /* ---------- wayfinding route ---------- */
    const routeG = new THREE.Group(); routeG.userData.skip = true; scene.add(routeG);
    const dashImg = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 30, 8); return c; })();
    let route = null;
    const routeCol = () => (holo ? 0x38d6ff : 0xf2a20c);
    function routePts(k) {
        const V = (u, v, y) => { const p = P(u, v); return new THREE.Vector3(p[0], y, p[1]); }, y2 = FH + 0.1, y3 = 2 * FH + 0.1, y4 = 3 * FH + 0.1;
        const o = at(b3, 0, 9.5), st = at(b3, 0, 3.6), dr = at(b3, 0, 1.4);
        const p = [new THREE.Vector3(o[0], 0.15, o[1]), new THREE.Vector3(st[0], FH + 0.1, st[1]), new THREE.Vector3(dr[0], y2, dr[1]), V(0.593, 0.595, y2)];
        if (k === 'gate') return p;
        if (k === 'counter') return p.concat([V(0.6, 0.54, y2), V(0.59, 0.485, y2)]);
        if (k === 'secretary') return p.concat([V(0.5, 0.435, y2), V(0.2, 0.435, y2), V(0.09, 0.435, y2)]); // โถงกลาง → ประตูสำนักงานเลขานุการ
        if (k === 'hall') return p.concat([V(0.52, 0.5, y2)]); // ผ่านประตูกั้นเข้าโถงกลาง
        if (k === 'isan') return p.concat([V(0.5, 0.42, y2), V(0.4, 0.24, y2), V(0.355, 0.17, y2), V(0.3, 0.09, y2)]);
        // ขึ้นบันไดกลางโถง → สะพานลงสนามหญ้า (จุด I) ชั้น 3
        p.push(V(0.47, 0.4, y2), V(0.39, 0.26, y2), V(0.3, 0.34, (y2 + y3) / 2), V(0.36, 0.28, y3), V(0.37, 0.205, y3));
        if (k === 'booths') return p.concat([V(0.64, 0.205, y3), V(0.67, 0.3, y3), V(0.656, 0.465, y3)]);
        if (k === 'nap') return p.concat([V(0.75, 0.205, y3), V(0.93, 0.27, y3), V(0.86, 0.4, y3)]);
        if (k === 'complab') return p.concat([V(0.2, 0.205, y3), V(0.185, 0.26, y3), V(0.185, 0.612, y3), V(0.09, 0.612, y3)]);
        p.push(V(0.36, 0.28, y3), V(0.3, 0.34, (y3 + y4) / 2), V(0.36, 0.28, y4), V(0.37, 0.205, y4));
        if (k === 'a410') return p.concat([V(0.66, 0.205, y4), V(0.632, 0.257, y4), V(0.69, 0.343, y4)]); // ทางเดินบน → หน้าห้อง A410
        if (k === 'a407') return p.concat([V(0.882, 0.205, y4), V(0.882, 0.17, y4)]); // ทางเดินบน → หน้าห้อง A407
        p.push(V(0.235, 0.205, y4));
        if (k === 'carrels') return p.concat([V(0.235, 0.43, y4)]);
        if (k === 'rooms') return p.concat([V(0.235, 0.487, y4), V(0.1, 0.487, y4)]);
        return p.concat([V(0.235, 0.6, y4), V(0.3, 0.615, y4), V(0.4, 0.66, y4)]);
    }
    function buildRoute(k) {
        routeG.children.slice().forEach((c) => { routeG.remove(c); c.geometry.dispose(); if (c.material.map) c.material.map.dispose(); c.material.dispose(); });
        route = null;
        if (!k) return;
        const pts = routePts(k), path = new THREE.CurvePath();
        for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
        const len = path.getLength(), geo = new THREE.TubeGeometry(path, Math.max(60, Math.round(len * 5)), 0.13, 6, false);
        const tex = new THREE.CanvasTexture(dashImg); tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(len / 1.1, 1);
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, color: routeCol(), transparent: true, depthTest: false, toneMapped: false })); m.renderOrder = 8;
        const under = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: routeCol(), transparent: true, opacity: 0.25, depthTest: false, toneMapped: false })); under.renderOrder = 7;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), new THREE.MeshBasicMaterial({ color: routeCol(), depthTest: false, toneMapped: false })); head.renderOrder = 9;
        routeG.add(under, m, head);
        route = { m, under, head, path, len, tex, t0: performance.now() };
    }

    /* ---------- people: static figures, 5–10 per floor (illustration only) ---------- */
    const ATRm = { 3: offset(ATR, 0.9), 4: offset(ATR4, 0.9) };
    const PEOPLE = [];
    {
        const shirts = [0x3d5a80, 0xe07a5f, 0x81b29a, 0xd8a84e, 0x6d597a, 0xf0efe9, 0x2b2d42, 0xb5654a].map((c) => std(c, { roughness: 0.8 }));
        const pants = [0x2b2b33, 0x3b4a63, 0x5a4a3a].map((c) => std(c, { roughness: 0.85 }));
        const skins = [0xe8c3a0, 0xd4a37c, 0xb98560].map((c) => std(c, { roughness: 0.7 }));
        const hair = std(0x2a211c);
        const gLeg = new THREE.BoxGeometry(0.2, 0.3, 0.12), gBody = new THREE.CylinderGeometry(0.11, 0.14, 0.28, 10), gHead = new THREE.SphereGeometry(0.085, 12, 10), gHair = new THREE.SphereGeometry(0.09, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
        const HPM = {
            shirt: new THREE.MeshBasicMaterial({ color: 0x7fe9ff, toneMapped: false }),
            leg: new THREE.MeshBasicMaterial({ color: 0x2f8fd0, toneMapped: false }),
            head: new THREE.MeshBasicMaterial({ color: 0xc8f6ff, toneMapped: false }),
        };
        const SPOTS = {
            2: [[0.36, 0.36], [0.4, 0.41], [0.45, 0.33], [0.5, 0.31], [0.43, 0.48], [0.47, 0.45], [0.7, 0.45], [0.72, 0.3], [0.59, 0.56], [0.55, 0.6], [0.64, 0.61], [0.32, 0.41], [0.49, 0.52], [0.56, 0.45]],
            3: [[0.3, 0.15], [0.45, 0.14], [0.6, 0.16], [0.14, 0.3], [0.15, 0.45], [0.47, 0.22], [0.55, 0.38], [0.5, 0.45], [0.33, 0.62], [0.28, 0.72], [0.62, 0.3], [0.26, 0.86], [0.09, 0.6], [0.4, 0.53]],
            4: [[0.235, 0.3], [0.24, 0.5], [0.24, 0.66], [0.35, 0.2], [0.5, 0.2], [0.65, 0.2], [0.33, 0.62], [0.45, 0.6], [0.1, 0.487], [0.1, 0.62], [0.55, 0.45], [0.7, 0.28]],
        };
        [2, 3, 4].forEach((f) => {
            const y = (f - 1) * FH, ok = SPOTS[f].map((a) => P(...a)).filter((p) => inPoly(p, OI2) && (f === 2 || !inPoly(p, ATRm[f])));
            for (let i = ok.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ok[i], ok[j]] = [ok[j], ok[i]]; }
            const n = Math.min(ok.length, 5 + Math.floor(rnd() * 6));
            for (let i = 0; i < n; i++) {
                const g = new THREE.Group(); g.userData.skip = true;
                [[gLeg, pants[i % 3], 0.15, 'leg'], [gBody, shirts[Math.floor(rnd() * 8)], 0.44, 'shirt'], [gHead, skins[Math.floor(rnd() * 3)], 0.67, 'head'], [gHair, hair, 0.685, 'leg']].forEach(([geo, mat, yy, kind]) => {
                    const m = new THREE.Mesh(geo, mat); m.position.y = yy; m.castShadow = true; m.userData.m0 = mat; m.userData.mh = HPM[kind]; g.add(m);
                });
                g.position.set(ok[i][0], y, ok[i][1]); g.scale.setScalar(1.6); g.rotation.y = rnd() * Math.PI * 2; FL[f].inter.add(g);
                PEOPLE.push({ g, f, home: ok[i], t: null, sp: 0.35 });
            }
        });
    }
    let nextStep = 5;
    function updatePeople(dt) {
        nextStep -= dt;
        if (nextStep <= 0) {
            nextStep = 7 + rnd() * 8; const idle = PEOPLE.filter((p) => !p.t);
            if (idle.length) {
                const p = idle[Math.floor(rnd() * idle.length)]; const a = rnd() * Math.PI * 2, d = 0.6 + rnd() * 0.9, q = [p.home[0] + Math.cos(a) * d, p.home[1] + Math.sin(a) * d];
                if (inPoly(q, OI2) && (p.f === 2 || !inPoly(q, ATRm))) p.t = q;
            }
        }
        PEOPLE.forEach((p) => {
            if (!p.t) return;
            const g = p.g, dx = p.t[0] - g.position.x, dz = p.t[1] - g.position.z, d = Math.hypot(dx, dz);
            if (d < 0.04) { p.t = null; return; }
            g.rotation.y = Math.atan2(dx, dz); const st = Math.min(d, p.sp * dt); g.position.x += (dx / d) * st; g.position.z += (dz / d) * st;
        });
    }

    /* ---------- hologram look ---------- */
    const holoG = new THREE.Group(); holoG.visible = false; holoG.userData.skip = true; scene.add(holoG);
    {
        const grid = new THREE.GridHelper(280, 112, 0x2a68c8, 0x163a7c); grid.material.transparent = true; grid.material.opacity = 0.55; grid.position.y = 0.01; holoG.add(grid);
        const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); const gr = x.createRadialGradient(128, 128, 0, 128, 128, 128);
        gr.addColorStop(0, 'rgba(40,140,255,.55)'); gr.addColorStop(1, 'rgba(40,140,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        glow.rotation.x = -Math.PI / 2; glow.position.set(C[0], 0.02, C[1]); holoG.add(glow);
        const ol = offset(OUT, 0.6).map((p) => new THREE.Vector3(p[0], 0.05, p[1]));
        holoG.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ol), new THREE.LineBasicMaterial({ color: 0x38d6ff })));
    }
    const HOTC = { gate: 0x38d6ff, counter: 0xffd34d, secretary: 0xff9a6b, isan: 0xff6bc1, hall: 0x7cf2ff, booths: 0x4dff9a, nap: 0xc6f06b, carrels: 0xffb86b, complab: 0x5ee0c8, rooms: 0x8c9bff, lab: 0xd08bff, a410: 0xff8f8f, a407: 0xf4f07a };
    const HG = {
        base: new THREE.MeshStandardMaterial({ color: 0x1c5fc4, emissive: 0x0a3a90, emissiveIntensity: 0.7, transparent: true, opacity: 0.12, depthWrite: false, roughness: 0.4 }),
        glass: new THREE.MeshStandardMaterial({ color: 0x3aa0ff, emissive: 0x0b4fb0, emissiveIntensity: 0.6, transparent: true, opacity: 0.2, depthWrite: false }),
        roof: new THREE.MeshStandardMaterial({ color: 0x2a7fff, emissive: 0x0a3a90, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide }),
    };
    const holoHot = {}, lineHot = {}, lineBase = new THREE.LineBasicMaterial({ color: 0x4fc3ff, transparent: true, opacity: 0.42 });
    Object.keys(HS).forEach((k) => {
        holoHot[k] = new THREE.MeshBasicMaterial({ color: HOTC[k] ?? 0x38d6ff, transparent: true, opacity: 0.28, depthWrite: false, toneMapped: false });
        lineHot[k] = new THREE.LineBasicMaterial({ color: HOTC[k] ?? 0x38d6ff, transparent: true, opacity: 0.9 });
    });
    const BUILD = [];
    (function collect(o) {
        if (o === siteG || o === holoG || o.userData.skip || o.isSprite) return;
        if (o.isMesh && !o.userData.label) BUILD.push(o);
        o.children.forEach(collect);
    })(scene);
    BUILD.forEach((m) => {
        m.userData.m0 = m.material; const k = m.userData.key;
        m.userData.mh = k ? holoHot[k] : m.material === M.glass || m.material === M.entGlass ? HG.glass : m.material === M.roof || m.material === M.roof2 ? HG.roof : HG.base;
        if (!m.isInstancedMesh && m.geometry.attributes.position.count < 6000) {
            const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 25), k ? lineHot[k] : lineBase); e.visible = false; e.raycast = () => {}; m.add(e); m.userData.edge = e;
        }
    });

    // โฮโลแกรม + เลือกชั้น: ชั้นที่อยู่ใต้ลงไปจางเป็นเงา (เหลือเส้นขอบจาง ไม่แสดงของข้างใน) + แผ่นพื้นน้ำเงินเข้มโปร่งใต้ชั้นที่เลือก (ผู้ใช้เลือก 2026-12-17)
    const HDIM = new THREE.MeshBasicMaterial({ color: 0x1c5fc4, transparent: true, opacity: 0.025, depthWrite: false });
    const lineDim = new THREE.LineBasicMaterial({ color: 0x4fc3ff, transparent: true, opacity: 0.09 });
    const HSLAB = new THREE.MeshStandardMaterial({ color: 0x061a44, emissive: 0x0a2a6a, emissiveIntensity: 0.4, transparent: true, opacity: 0.62, depthWrite: false });
    BUILD.forEach((m) => { if (m.userData.edge) m.userData.edge.userData.l0 = m.userData.edge.material; });
    function applyHoloFloors() {
        const lim = view === 'all' ? 99 : +view, on = holo && view !== 'all';
        [2, 3, 4].forEach((n) => {
            const F = FL[n], below = on && n < lim;
            F.inter.visible = !below;
            [F.walls, F.upper].forEach((grp) => grp.traverse((m) => {
                if (!m.isMesh || !m.userData.m0) return;
                m.material = !holo ? m.userData.m0 : below ? HDIM : m.userData.mh;
                if (m.userData.edge) m.userData.edge.material = below ? lineDim : m.userData.edge.userData.l0;
            }));
            const slab = F.walls.children[0]; if (holo && slab) slab.material = on && n === lim ? HSLAB : slab.userData.mh;
        });
    }

    /* ================= view state ================= */
    let view = 'all', sel = null, hover = null, tween = null;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const aspectK = () => (cam.aspect < 0.8 ? 1.85 : cam.aspect < 1.3 ? 1.3 : 1);
    function fly(target, pos) {
        if (reduce) { ctl.target.copy(target); cam.position.copy(pos); return; }
        tween = { t0: performance.now(), ft: ctl.target.clone(), fp: cam.position.clone(), tt: target, tp: pos };
    }
    function homeCam() {
        if (view === 'all') { const t = V3(C[0], 2.6, C[1]); return [t, t.clone().add(V3(0.62, 0.52, 0.58).normalize().multiplyScalar(86 * aspectK()))]; }
        const t = V3(C[0], (view - 1) * FH, C[1]); return [t, t.clone().add(V3(0.5, 1.05, 0.6).normalize().multiplyScalar(80 * aspectK()))];
    }
    const goHome = () => { const [t, p] = homeCam(); fly(t, p); };
    function focusPin(k) {
        const t = PINS[k].base.clone(); let dir = cam.position.clone().sub(ctl.target).normalize();
        if (dir.y < 0.6) { dir.y = 0.6; dir.normalize(); }
        fly(t, t.clone().add(dir.multiplyScalar(40 * aspectK())));
    }
    ctl.addEventListener('start', () => { tween = null; });

    function applyHL() {
        Object.entries(hotMats).forEach(([k, ms]) => ms.forEach((m) => { if (m.emissive) m.emissive.setHex(k === sel ? 0x6a4a08 : k === hover ? 0x3a2a06 : 0); }));
        Object.keys(holoHot).forEach((k) => { holoHot[k].opacity = k === sel ? 0.6 : k === hover ? 0.45 : 0.26; });
        Object.entries(PINS).forEach(([k, Pn]) => {
            const on = view === 'all' || HS[k].floor === +view;
            [Pn.s, Pn.stem, Pn.ring].forEach((o) => (o.visible = on));
            Pn.s.material.map = Pn.s.userData.tex[k === sel || k === hover ? 1 : 0];
        });
    }
    function setView(v, move = true) {
        view = v; const lim = v === 'all' ? 99 : +v;
        roof.visible = v === 'all'; porch.children[0].visible = v === 'all' || lim > 3;
        [2, 3, 4].forEach((n) => { const F = FL[n]; F.g.visible = n <= lim; F.upper.visible = v === 'all' || n < lim; });
        applyHoloFloors(); applyHL(); if (move) goHome();
    }
    function setSelected(k, focus = true) {
        sel = k || null; buildRoute(sel); applyHL();
        if (sel && focus) focusPin(sel);
    }
    function setHolo(on) {
        holo = on;
        scene.background.setHex(on ? HBG : BG); scene.fog.color.setHex(on ? HBG : BG); scene.fog.near = on ? 140 : 110; scene.fog.far = on ? 300 : 230;
        siteG.visible = !on; holoG.visible = on; sun.castShadow = !on;
        BUILD.forEach((m) => { m.material = on ? m.userData.mh : m.userData.m0; if (m.userData.edge) m.userData.edge.visible = on; });
        LABELS.forEach((l) => l.color.setHex(on ? 0xa8dcff : l.userData.c0));
        PEOPLE.forEach((p) => p.g.traverse((m) => { if (m.isMesh) m.material = on ? m.userData.mh : m.userData.m0; }));
        Object.entries(PINS).forEach(([k, Pn]) => {
            Pn.s.userData.tex.forEach((t) => t.dispose());
            Pn.s.userData.tex = [pinTex(HS[k].n, false), pinTex(HS[k].n, true)];
            Pn.ring.material.color.setHex(on ? 0x38d6ff : 0xf2c230); Pn.stem.material.color.setHex(on ? 0x38d6ff : 0x161514);
        });
        if (route) [route.m, route.under, route.head].forEach((o) => o.material.color.setHex(routeCol()));
        applyHoloFloors(); applyHL(); setTimeout(resize, 30);
    }

    /* ================= picking ================= */
    const ray = new THREE.Raycaster(), mp = new THREE.Vector2();
    function visibleChain(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }
    function pick(e) {
        const r = R.domElement.getBoundingClientRect(); mp.x = ((e.clientX - r.left) / r.width) * 2 - 1; mp.y = -((e.clientY - r.top) / r.height) * 2 + 1; ray.setFromCamera(mp, cam);
        const pins = pickables.filter((o) => o.isSprite && o.visible); const hp = ray.intersectObjects(pins, false)[0];
        if (hp) return hp.object.userData.key;
        if (view === 'all') return null;
        const objs = pickables.filter((o) => !o.isSprite && visibleChain(o)); const h = ray.intersectObjects(objs, false)[0];
        return h ? h.object.userData.key : null;
    }
    let down = null;
    const onDown = (e) => { down = [e.clientX, e.clientY]; };
    const onUp = (e) => {
        if (!down) return;
        const m = Math.hypot(e.clientX - down[0], e.clientY - down[1]); down = null;
        if (m < 7) { const k = pick(e); if (k) onPick(k); else if (view !== 'all' && sel) onPick(null); }
    };
    const onMove = (e) => {
        if (e.pointerType !== 'mouse') return;
        const k = pick(e); if (k !== hover) { hover = k; applyHL(); }
        R.domElement.style.cursor = k ? 'pointer' : 'grab';
        if (!tip) return;
        if (k) {
            const r = wrap.getBoundingClientRect();
            tip.innerHTML = '';
            const b = document.createElement('b'); b.textContent = `${HS[k].n} · ${HS[k].title}`; tip.append(b, HS[k].sub);
            tip.style.left = `${Math.min(e.clientX - r.left, r.width - 280)}px`; tip.style.top = `${e.clientY - r.top}px`; tip.style.opacity = 1;
        } else tip.style.opacity = 0;
    };
    const onLeave = () => { hover = null; if (tip) tip.style.opacity = 0; applyHL(); };
    R.domElement.addEventListener('pointerdown', onDown);
    R.domElement.addEventListener('pointerup', onUp);
    R.domElement.addEventListener('pointermove', onMove);
    R.domElement.addEventListener('pointerleave', onLeave);

    /* ================= loop ================= */
    function resize() {
        const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return;
        R.setSize(w, h, false); cam.aspect = w / h;
        if (holo && innerWidth > 1180) cam.setViewOffset(w, h, Math.round(Math.min(210, w * 0.13)), -Math.round(getKpiHeight() * 0.5), w, h);
        else cam.clearViewOffset();
        cam.updateProjectionMatrix();
    }
    const ro = new ResizeObserver(resize); ro.observe(wrap); resize();
    { const [t, p] = homeCam(); ctl.target.copy(t); cam.position.copy(p); }
    const clock = new THREE.Clock();
    let raf = 0;
    function loop() {
        const dt = Math.min(clock.getDelta(), 0.1), t = clock.elapsedTime;
        if (tween) {
            const k = Math.min(1, (performance.now() - tween.t0) / 1000), e = 1 - Math.pow(1 - k, 3);
            ctl.target.lerpVectors(tween.ft, tween.tt, e); cam.position.lerpVectors(tween.fp, tween.tp, e); if (k >= 1) tween = null;
        }
        Object.entries(PINS).forEach(([k, Pn]) => {
            const lift = view === 'all' ? RY + 3.6 - Pn.base.y : 2.4, bob = reduce ? 0 : Math.sin(t * 2 + Pn.base.x) * 0.12, sc = (k === sel || k === hover ? 2.2 : 1.7) * (view === 'all' ? 1.25 : 1);
            Pn.s.position.set(Pn.base.x, Pn.base.y + lift + bob, Pn.base.z); Pn.s.scale.set(sc, sc, 1);
            Pn.stem.visible = Pn.s.visible && view !== 'all'; Pn.ring.visible = Pn.s.visible && view !== 'all';
            Pn.stem.scale.y = lift - 0.6; Pn.stem.position.set(Pn.base.x, Pn.base.y + (lift - 0.6) / 2, Pn.base.z);
            const pr = reduce ? 1 : 1 + ((t * 0.8 + Pn.base.x * 0.1) % 1) * 0.8;
            Pn.ring.scale.set(pr, pr, 1); Pn.ring.material.opacity = reduce ? 0.8 : 1.1 - (pr - 1) / 0.8; Pn.ring.position.set(Pn.base.x, Pn.base.y + 0.05, Pn.base.z);
        });
        if (route) {
            if (!reduce) route.tex.offset.x -= dt * 1.4;
            const u = reduce ? 1 : ((((performance.now() - route.t0) / 1000) * 4) % route.len) / route.len;
            route.head.position.copy(route.path.getPointAt(u));
        }
        if (!reduce) updatePeople(dt);
        ctl.update(); R.render(scene, cam); raf = requestAnimationFrame(loop);
    }
    setView('all', false);
    loop();

    function dispose() {
        cancelAnimationFrame(raf); ro.disconnect(); ctl.dispose();
        R.domElement.removeEventListener('pointerdown', onDown);
        R.domElement.removeEventListener('pointerup', onUp);
        R.domElement.removeEventListener('pointermove', onMove);
        R.domElement.removeEventListener('pointerleave', onLeave);
        const mats = new Set();
        scene.traverse((o) => {
            if (o.geometry) o.geometry.dispose();
            if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => mats.add(m));
            if (o.userData.m0) mats.add(o.userData.m0);
        });
        Object.values(M).concat([HDIM, lineDim, HSLAB], Object.values(HG), Object.values(holoHot), Object.values(lineHot), [lineBase]).forEach((m) => mats.add(m));
        mats.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
        Object.values(PINS).forEach((Pn) => Pn.s.userData.tex.forEach((t) => t.dispose()));
        scene.environment?.dispose(); pmrem.dispose(); grassTex.dispose();
        R.dispose(); R.domElement.remove();
    }

    return {
        setView,
        setSelected,
        setHolo,
        setAutoRotate: (on) => { rotate = on; ctl.autoRotate = rotate && !held; },
        getAutoRotate: () => rotate,
        holdRotate: (on) => { held = on; ctl.autoRotate = rotate && !held; },
        resize,
        dispose,
    };
}
