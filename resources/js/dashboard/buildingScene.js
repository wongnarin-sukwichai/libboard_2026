/* =====================================================================
   โมเดลอาคารสำนักวิทยบริการแบบ 3D (ย้ายจาก ref/msu-library-dashboard/index.html ส่วน three.js)
   three.js ล็อกรุ่น 0.147.0 ให้ตรงกับต้นแบบ (รุ่นใหม่เปลี่ยนระบบสี/แสง โมเดลจะเพี้ยน — อย่าอัปเกรดถ้าไม่ได้ทดสอบ)
   สัดส่วนอาคารประมาณจากภาพโดรนและผังพื้น · หุ่นคนเป็นภาพประกอบ ไม่ได้แสดงจำนวนคนจริง

   ใช้: const scene = createBuildingScene({ container, tip, hotspots, onPick, getKpiHeight })
     scene.setView('all' | 2 | 3 | 4, move = true)   เลือกดูทั้งอาคาร/ทีละชั้น
     scene.setSelected(key | null, focus = true)    เน้นจุด + เส้นนำทาง + บินกล้องไปหา
     scene.setHolo(bool) · scene.applyRooms(list) · scene.setAutoRotate(bool) · scene.getAutoRotate()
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
    const ATR = [[0.3, 0.22], [0.6, 0.22], [0.62, 0.25], [0.35, 0.56], [0.28, 0.56], [0.28, 0.24]].map((a) => P(...a));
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
    const INNER = offset(OUT, -0.32);
    scene.add(prism(OUT, [], FH - 0.14, 0, M.brick));

    /* ---------- floors 2–4 ---------- */
    const FL = {};
    [2, 3, 4].forEach((n) => {
        const y = (n - 1) * FH; const g = new THREE.Group(), walls = new THREE.Group(), upper = new THREE.Group(), inter = new THREE.Group();
        g.add(walls, upper, inter); scene.add(g);
        walls.add(prism(offset(OUT, -0.04), n > 2 ? [ATR] : [], 0.14, y - 0.14, M.floor));
        walls.add(prism(OUT, [INNER], 0.28, y - 0.14, M.white));
        walls.add(prism(OUT, [INNER], 0.4, y + 0.14, M.brick));
        upper.add(prism(offset(OUT, -0.08), [INNER], 0.62, y + 0.54, M.glass));
        upper.add(prism(OUT, [INNER], FH - 1.16 - 0.14, y + 1.16, M.brick));
        if (n > 2) {
            const AO = offset(ATR, 0.3);
            walls.add(prism(AO, [ATR], 0.22, y - 0.14, M.white)); walls.add(prism(AO, [ATR], 0.42, y + 0.08, M.brick));
            upper.add(prism(AO, [ATR], 0.6, y + 0.5, M.glass)); upper.add(prism(AO, [ATR], FH - 1.1 - 0.14, y + 1.1, M.white));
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
        const eave = offset(OUT, 0.85), ridge = offset(OUT, -2.1), inner = offset(OUT, -3.9), AO = offset(ATR, 0.35), SK = offset(ATR, 0.6);
        roof.add(prism(offset(OUT, 0.06), [INNER], 0.32, RY - 0.14, M.white));
        roof.add(band(eave, RY + 0.15, ridge, RY + 1.9, M.roof)); roof.add(band(ridge, RY + 1.9, inner, RY + 0.55, M.roof));
        roof.add(prism(inner, [AO], 0.12, RY + 0.18, M.concrete));
        roof.add(prism(AO, [ATR], 1.1, RY, M.brick));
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
    // floor 2
    {
        const g = FL[2].inter, y = FH;
        roomUV(g, y, 0.0, 0.0, 0.5, 0.16, 'ศูนย์สารนิเทศอีสานสิรินธร');
        roomUV(g, y, 0.0, 0.34, 0.16, 0.46, 'สำนักงานเลขานุการ'); roomUV(g, y, 0.0, 0.47, 0.08, 0.62, 'ห้อง ผอ.'); roomUV(g, y, 0.08, 0.47, 0.18, 0.62, 'ห้องประชุม'); roomUV(g, y, 0.2, 0.6, 0.3, 0.7, 'ห้องรองฯ');
        roomUV(g, y, 0.62, 0.0, 0.76, 0.1, 'ห้องเจ้าหน้าที่'); roomUV(g, y, 0.78, 0.0, 0.9, 0.1, 'ห้องน้ำ');
        roomUV(g, y, 0.68, 0.12, 0.8, 0.41, 'กลุ่มงานบริการ');
        // counter: black base, white top, glass band, cream panels, numbered windows, LIBRARY panel
        const ctr = new THREE.Group(); g.add(ctr);
        {
            const p = P(0.655, 0.265), L = 9.6, cx = p[0], cz = p[1];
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
            const p = P(0.61, 0.63);
            for (let i = -2; i <= 2; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.7, 16), M.steel); c.position.set(p[0] + tH[0] * i * 0.9, y + 0.35, p[1] + tH[1] * i * 0.9); c.castShadow = true; gate.add(c); }
            for (let i = -2; i < 2; i++) { const q = [p[0] + tH[0] * (i + 0.5) * 0.9, p[1] + tH[1] * (i + 0.5) * 0.9]; box(gate, q[0], q[1], y + 0.3, 0.04, 0.4, 0.5, std(0xcfe3ee, { transparent: true, opacity: 0.5 }), DIAG + Math.PI / 2); }
            const sc = at([p[0], p[1]], -3.6, 0.4); box(gate, sc[0], sc[1], y, 0.12, 1.0, 0.55, M.black, DIAG + Math.PI / 2);
        }
        own(gate, 'gate');
        // lobby columns (wood clad)
        [[-3.2, -3], [3.2, -3], [-3.2, -6.5], [3.2, -6.5]].forEach(([s, d]) => { const q = at(b3, s, d); box(g, q[0], q[1], y, 0.55, FH - 0.16, 0.55, M.woodCol, DIAG); });
        // atrium: olive floor zones, tables, planters, trees
        const Z = [[[0.33, 0.33], [0.42, 0.29], [0.46, 0.38], [0.37, 0.43]], [[0.44, 0.28], [0.54, 0.26], [0.56, 0.35], [0.47, 0.38]], [[0.38, 0.46], [0.47, 0.42], [0.49, 0.48], [0.41, 0.53]]];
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
        [[0.34, 0.29], [0.4, 0.27]].forEach(([u, v]) => {
            const p = P(u, v); box(g, p[0], p[1], y, 2.2, 0.4, 0.6, M.wood, DIAG);
            const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0).scale(2.2, 0.6, 0.8), M.shrub); l.position.set(p[0], y + 0.55, p[1]); l.rotation.y = DIAG; g.add(l);
        });
        [[0.31, 0.37], [0.5, 0.31], [0.44, 0.5]].forEach(([u, v]) => {
            const p = P(u, v); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.55, 14), M.pot); t.position.set(p[0], y + 0.27, p[1]); t.castShadow = true; g.add(t);
            const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.2, 6), M.trunk); tr.position.set(p[0], y + 1, p[1]); g.add(tr);
            const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 0), M.leaf); l.position.set(p[0], y + 1.8, p[1]); l.castShadow = true; g.add(l);
        });
        const lab = textPlane('โถงกลาง (เปิดโล่งถึงชั้น 4)', 6, 0x5d564c); const lp = P(0.47, 0.47); lab.position.set(lp[0], y + 0.03, lp[1]); lab.rotation.z = TXA; g.add(lab);
    }
    // floor 3
    {
        const g = FL[3].inter, y = 2 * FH;
        roomUV(g, y, 0.72, 0.0, 0.84, 0.14, 'ห้องน้ำ'); roomUV(g, y, 0.84, 0.0, 0.99, 0.14, 'ห้องหมวด 900'); roomUV(g, y, 0.0, 0.83, 0.16, 1, 'ห้องวารสาร'); roomUV(g, y, 0.0, 0.71, 0.14, 0.81, 'ห้องน้ำ');
        const sh = []; for (let u = 0.24; u <= 0.68; u += 0.028) { const p = P(u, 0.075); sh.push([p[0], y + 0.475, p[1]]); }
        const sh2 = []; for (let v = 0.24; v <= 0.64; v += 0.03) { const p = P(0.055, v); sh2.push([p[0], y + 0.475, p[1]]); }
        instances(g, new THREE.BoxGeometry(0.28, 0.95, 2.6), M.shelf, sh); instances(g, new THREE.BoxGeometry(2.6, 0.95, 0.28), M.shelf, sh2);
        const PAV = P(0.53, 0.53), NAP = P(0.7, 0.43);
        const pav = new THREE.Group(); g.add(pav);
        for (let i = -2; i <= 2; i++) box(pav, PAV[0] + tH[0] * i * 1.1 - nH[0] * 1.4, PAV[1] + tH[1] * i * 1.1 - nH[1] * 1.4, y, 0.5, 0.45, 2.6, M.wood, DIAG + Math.PI / 2);
        box(pav, PAV[0] + nH[0] * 0.6, PAV[1] + nH[1] * 0.6, y, 5.6, 0.03, 3, M.green, DIAG); own(pav, 'seat');
        const pl = textPlane('Pavilion Zone', 3.4, 0x5d564c); pl.position.set(PAV[0] + nH[0] * 0.6, y + 0.06, PAV[1] + nH[1] * 0.6); pl.rotation.z = TXA; g.add(pl);
        const nap = new THREE.Group(); g.add(nap);
        for (let i = -2; i <= 2; i++) box(nap, NAP[0] + tH[0] * i * 1.1, NAP[1] + tH[1] * i * 1.1, y, 0.8, 0.35, 2, std(0x8f9a7a), DIAG + Math.PI / 2);
        const nl = textPlane('Nap Zone', 2.4, 0x5d564c); nl.position.set(NAP[0] - nH[0] * 1.6, y + 0.03, NAP[1] - nH[1] * 1.6); nl.rotation.z = TXA; nap.add(nl); own(nap, 'seat');
    }
    // floor 4
    {
        const g = FL[4].inter, y = 3 * FH;
        roomUV(g, y, 0.0, 0.0, 0.28, 0.24, 'ห้องบุญชนะ'); roomUV(g, y, 0.3, 0.0, 0.42, 0.14, 'ห้องมีชัย'); roomUV(g, y, 0.42, 0.0, 0.54, 0.14, 'ห้องจดหมายเหตุ'); roomUV(g, y, 0.54, 0.0, 0.66, 0.14, 'ห้องอ้างอิง'); roomUV(g, y, 0.66, 0.0, 0.74, 0.14, 'ห้องน้ำ'); roomUV(g, y, 0.74, 0.0, 0.88, 0.14, '');
        const names = ['C1', 'C2', 'C3', 'C4', 'B1', 'B2', 'B3', 'B4', 'A1', 'A2', 'A3', 'A4'], sr = [];
        const rg = new THREE.Group(); g.add(rg);
        names.forEach((nm, i) => { const col = i % 2, row = Math.floor(i / 2); const u0 = 0.02 + col * 0.1, v0 = 0.28 + row * 0.075; sr.push(roomUV(rg, y, u0, v0, u0 + 0.1, v0 + 0.075, nm)); });
        own(rg, 'rooms');
        sr.forEach((r) => { const f = r.userData.floor; f.material = f.material.clone(); f.userData.status = true; });
        FL[4].studyRooms = sr;
        roomUV(g, y, 0.0, 0.74, 0.12, 0.8, 'ห้องเซิร์ฟเวอร์'); roomUV(g, y, 0.0, 0.82, 0.18, 0.99, 'กลุ่มงานพัฒนาระบบฯ');
        roomDiag(g, y, 0.46, 0.68, 8, 5.6, 'ห้องอบรมคอมพิวเตอร์', 'lab');
        roomDiag(g, y, 0.35, 0.8, 5, 3.6, 'ห้อง Studio'); roomDiag(g, y, 0.75, 0.42, 8, 4.2, 'กลุ่มงานสื่อการเรียนรู้');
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
    }

    /* ---------- pins ---------- */
    let holo = false;
    function pinTex(n, on) {
        const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const A = holo ? '#38d6ff' : '#ffc40c', D = holo ? '#061a44' : '#161514';
        x.beginPath(); x.arc(64, 64, 52, 0, Math.PI * 2); x.fillStyle = on ? A : D; x.fill(); x.lineWidth = 8; x.strokeStyle = on ? D : A; x.stroke();
        x.fillStyle = on ? D : '#ffffff'; x.font = `700 62px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 64, 68);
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
        const p = [new THREE.Vector3(o[0], 0.15, o[1]), new THREE.Vector3(st[0], FH + 0.1, st[1]), new THREE.Vector3(dr[0], y2, dr[1]), V(0.61, 0.63, y2)];
        if (k === 'gate') return p;
        if (k === 'counter') return p.concat([V(0.6, 0.45, y2), V(0.615, 0.3, y2), V(0.615, 0.27, y2)]);
        p.push(V(0.42, 0.45, y2), V(0.36, 0.35, y2), V(0.27, 0.28, y3));
        if (k === 'seat') return p.concat([V(0.24, 0.4, y3), V(0.3, 0.6, y3), V(0.5, 0.57, y3), V(0.53, 0.53, y3)]);
        p.push(V(0.22, 0.3, y3), V(0.22, 0.41, y4));
        if (k === 'rooms') return p.concat([V(0.23, 0.5, y4), V(0.12, 0.5, y4)]);
        return p.concat([V(0.26, 0.62, y4), V(0.4, 0.66, y4), V(0.46, 0.68, y4)]);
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
    const OI2 = offset(OUT, -1.4), ATRm = offset(ATR, 0.9);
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
            2: [[0.36, 0.36], [0.4, 0.41], [0.45, 0.33], [0.5, 0.31], [0.43, 0.48], [0.47, 0.45], [0.6, 0.4], [0.61, 0.31], [0.59, 0.56], [0.55, 0.6], [0.64, 0.61], [0.32, 0.41], [0.49, 0.52], [0.56, 0.45]],
            3: [[0.3, 0.15], [0.4, 0.16], [0.5, 0.15], [0.6, 0.16], [0.13, 0.3], [0.14, 0.45], [0.45, 0.62], [0.5, 0.62], [0.58, 0.5], [0.66, 0.47], [0.73, 0.36], [0.7, 0.24], [0.35, 0.72], [0.26, 0.8], [0.42, 0.78], [0.8, 0.22]],
            4: [[0.25, 0.35], [0.25, 0.5], [0.24, 0.65], [0.32, 0.19], [0.45, 0.18], [0.6, 0.18], [0.75, 0.18], [0.56, 0.55], [0.63, 0.48], [0.3, 0.66], [0.68, 0.56], [0.52, 0.6]],
        };
        [2, 3, 4].forEach((f) => {
            const y = (f - 1) * FH, ok = SPOTS[f].map((a) => P(...a)).filter((p) => inPoly(p, OI2) && (f === 2 || !inPoly(p, ATRm)));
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
    const HOTC = { gate: 0x38d6ff, counter: 0xffd34d, seat: 0x4dff9a, rooms: 0x8c9bff, lab: 0xd08bff };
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
        if (o.isMesh && !o.userData.label && !o.userData.status) BUILD.push(o);
        o.children.forEach(collect);
    })(scene);
    BUILD.forEach((m) => {
        m.userData.m0 = m.material; const k = m.userData.key;
        m.userData.mh = k ? holoHot[k] : m.material === M.glass || m.material === M.entGlass ? HG.glass : m.material === M.roof || m.material === M.roof2 ? HG.roof : HG.base;
        if (!m.isInstancedMesh && m.geometry.attributes.position.count < 6000) {
            const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 25), k ? lineHot[k] : lineBase); e.visible = false; e.raycast = () => {}; m.add(e); m.userData.edge = e;
        }
    });

    /* ================= view state ================= */
    let view = 'all', sel = null, hover = null, tween = null, rooms = [];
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
        applyHL(); if (move) goHome();
    }
    function setSelected(k, focus = true) {
        sel = k || null; buildRoute(sel); applyHL();
        if (sel && focus) focusPin(sel);
    }
    function applyRooms(list) {
        rooms = list || [];
        const sr = FL[4].studyRooms;
        rooms.forEach((r, i) => {
            if (!sr[i]) return;
            const m = sr[i].userData.floor.material;
            const c = r[1] === 'use' ? 0xe8a29a : r[1] === 'soon' ? 0xf0cf8e : 0xb9dfc3, hc = r[1] === 'use' ? 0xff5a6e : r[1] === 'soon' ? 0xffc247 : 0x3dff9e;
            m.color.setHex(holo ? hc : c); m.emissive.setHex(holo ? hc : 0); m.emissiveIntensity = holo ? 0.55 : 1; m.transparent = holo; m.opacity = holo ? 0.55 : 1;
        });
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
        applyRooms(rooms); applyHL(); setTimeout(resize, 30);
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
        Object.values(M).concat(Object.values(HG), Object.values(holoHot), Object.values(lineHot), [lineBase]).forEach((m) => mats.add(m));
        mats.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
        Object.values(PINS).forEach((Pn) => Pn.s.userData.tex.forEach((t) => t.dispose()));
        scene.environment?.dispose(); pmrem.dispose(); grassTex.dispose();
        R.dispose(); R.domElement.remove();
    }

    return {
        setView,
        setSelected,
        setHolo,
        applyRooms,
        setAutoRotate: (on) => { ctl.autoRotate = on; },
        getAutoRotate: () => ctl.autoRotate,
        resize,
        dispose,
    };
}
