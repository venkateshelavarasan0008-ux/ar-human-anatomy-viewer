import * as THREE from 'three';

/**
 * Procedural 3D anatomical skeleton & hand skeleton builder for Three.js.
 * Produces anatomically contoured bones tagged with `userData.boneId`
 * matching the Spring Boot /api/anatomy/bones catalog.
 */

const BONE_BASE_COLOR = 0xe8e0cf;
const BONE_EMISSIVE_IDLE = 0x061322;
const BONE_EMISSIVE_SELECTED = 0x00b8d4;
const BONE_COLOR_SELECTED = 0x5ff5ff;
const BONE_XRAY_COLOR = 0x38bdf8;
const JOINT_COLOR = 0x1e88e5;

export function createBoneMaterial(boneId, options = {}) {
    const mat = new THREE.MeshStandardMaterial({
        color: BONE_BASE_COLOR,
        roughness: 0.44,
        metalness: 0.06,
        emissive: BONE_EMISSIVE_IDLE,
        emissiveIntensity: 0.35,
        transparent: Boolean(options.transparent),
        opacity: options.opacity ?? 1.0
    });
    mat.userData = { boneId };
    return mat;
}

/**
 * Creates a LatheGeometry long bone along the Y axis centered at origin (range [-length/2, +length/2]).
 * Flared epiphyses at both ends give an authentic anatomical silhouette.
 */
export function createLongBoneGeometry(length = 1, shaftRadius = 0.045, flare = 1.85, radialSegments = 14) {
    const half = length / 2;
    const pts = [
        new THREE.Vector2(0.0001, -half),
        new THREE.Vector2(shaftRadius * flare * 0.72, -half + length * 0.02),
        new THREE.Vector2(shaftRadius * flare, -half + length * 0.075),
        new THREE.Vector2(shaftRadius * 1.15, -half + length * 0.16),
        new THREE.Vector2(shaftRadius * 0.94, 0),
        new THREE.Vector2(shaftRadius * 1.18, half - length * 0.16),
        new THREE.Vector2(shaftRadius * flare, half - length * 0.075),
        new THREE.Vector2(shaftRadius * flare * 0.72, half - length * 0.02),
        new THREE.Vector2(0.0001, half)
    ];
    return new THREE.LatheGeometry(pts, radialSegments);
}

function tagBone(object3D, boneId, displayName) {
    object3D.traverse((child) => {
        if (child.isMesh) {
            child.userData.boneId = boneId;
            child.userData.boneName = displayName || boneId;
            child.castShadow = true;
            child.receiveShadow = true;
        }
    });
    object3D.userData.boneId = boneId;
    return object3D;
}

/**
 * Builds an anatomical Skull (cranium, brow ridge, eye sockets, maxilla, mandible).
 */
export function createSkullGroup(materialProvider) {
    const group = new THREE.Group();
    const mat = materialProvider('skull');
    const socketMat = new THREE.MeshStandardMaterial({
        color: 0x091322,
        roughness: 0.8,
        metalness: 0.1
    });

    // Cranial vault
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.115, 22, 18), mat);
    cranium.scale.set(0.86, 1.04, 1.02);
    cranium.position.set(0, 0.04, -0.01);
    group.add(cranium);

    // Brow & upper face
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.085, 0.085), mat);
    face.position.set(0, -0.015, 0.058);
    group.add(face);

    // Cheekbones (zygomatic arches)
    [-1, 1].forEach((side) => {
        const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), mat);
        cheek.scale.set(1.0, 0.75, 1.1);
        cheek.position.set(side * 0.056, -0.02, 0.056);
        group.add(cheek);

        const orbit = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.03, 14), socketMat);
        orbit.rotation.x = Math.PI / 2;
        orbit.position.set(side * 0.034, 0.008, 0.095);
        group.add(orbit);
    });

    // Nasal cavity bridge
    const nasal = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.038, 6), socketMat);
    nasal.position.set(0, -0.02, 0.102);
    group.add(nasal);

    // Mandible (lower jaw)
    const jawCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.062, -0.035, 0.015),
        new THREE.Vector3(-0.048, -0.095, 0.055),
        new THREE.Vector3(0, -0.108, 0.088),
        new THREE.Vector3(0.048, -0.095, 0.055),
        new THREE.Vector3(0.062, -0.035, 0.015)
    ]);
    const jaw = new THREE.Mesh(new THREE.TubeGeometry(jawCurve, 18, 0.019, 10, false), mat);
    group.add(jaw);

    // Chin symphysis
    const chin = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.032, 0.036), mat);
    chin.position.set(0, -0.092, 0.078);
    group.add(chin);

    return tagBone(group, 'skull', 'Skull');
}

/**
 * Builds a segmented Spine (cervical, thoracic, lumbar vertebrae + discs + spinous processes).
 */
export function createSpineGroup(materialProvider, totalHeight = 0.68) {
    const group = new THREE.Group();
    const mat = materialProvider('spine');
    const discMat = new THREE.MeshStandardMaterial({
        color: 0x1d6fa5,
        roughness: 0.4,
        metalness: 0.1,
        transparent: true,
        opacity: 0.72
    });

    const segments = 20;
    for (let i = 0; i < segments; i++) {
        const t = i / (segments - 1); // 0 bottom (lumbar) -> 1 top (cervical)
        const y = (t - 0.5) * totalHeight;
        // Anatomical S-curve (lordosis in lumbar & cervical, kyphosis in thoracic)
        const z = Math.sin(t * Math.PI * 2.1) * 0.024;
        const radius = THREE.MathUtils.lerp(0.033, 0.019, t);
        const h = (totalHeight / segments) * 0.72;

        const body = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.05, h, 12), mat);
        body.position.set(0, y, z);
        group.add(body);

        // Posterior spinous process
        const process = new THREE.Mesh(new THREE.BoxGeometry(0.011, h * 0.7, radius * 1.25), mat);
        process.position.set(0, y - h * 0.15, z - radius * 1.15);
        process.rotation.x = 0.25;
        group.add(process);

        // Intervertebral disc
        if (i < segments - 1) {
            const disc = new THREE.Mesh(
                new THREE.CylinderGeometry(radius * 0.92, radius * 0.92, h * 0.28, 12),
                discMat
            );
            disc.position.set(0, y + (totalHeight / segments) * 0.5, z);
            group.add(disc);
        }
    }

    return tagBone(group, 'spine', 'Spine');
}

/**
 * Builds a 10-pair anatomical Rib Cage + Sternum centered around thorax origin.
 */
export function createRibCageGroup(materialProvider) {
    const group = new THREE.Group();
    const mat = materialProvider('rib-cage');

    // Sternum (manubrium + body + xiphoid)
    const sternum = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.22, 0.018), mat);
    sternum.position.set(0, 0.035, 0.105);
    sternum.rotation.x = -0.14;
    group.add(sternum);

    const manubrium = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.045, 6), mat);
    manubrium.scale.set(1.2, 1, 0.45);
    manubrium.position.set(0, 0.15, 0.088);
    group.add(manubrium);

    const pairs = 10;
    for (let i = 0; i < pairs; i++) {
        const t = i / (pairs - 1); // 0 top -> 1 bottom
        const y = THREE.MathUtils.lerp(0.155, -0.135, t);
        const width = Math.sin(0.35 + t * 2.2) * 0.155 + 0.055;
        const depth = Math.sin(0.4 + t * 2.0) * 0.095 + 0.045;
        const isFloating = i >= 8;

        [-1, 1].forEach((side) => {
            const pts = [
                new THREE.Vector3(side * 0.02, y + 0.012, -0.085),
                new THREE.Vector3(side * width * 0.72, y + 0.006, -0.055),
                new THREE.Vector3(side * width, y - 0.008, 0.015),
                new THREE.Vector3(side * width * 0.68, y - 0.022, depth * 0.85)
            ];
            if (!isFloating) {
                pts.push(new THREE.Vector3(side * 0.022, y - 0.018 - t * 0.02, 0.095));
            }
            const curve = new THREE.CatmullRomCurve3(pts);
            const rib = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0078, 7, false), mat);
            group.add(rib);
        });
    }

    return tagBone(group, 'rib-cage', 'Rib Cage');
}

/**
 * Builds the Pelvic Girdle (sacrum + bilateral ilium wings + pubic arch).
 */
export function createPelvisGroup(materialProvider) {
    const group = new THREE.Group();
    const mat = materialProvider('pelvis');

    // Sacrum
    const sacrum = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 6), mat);
    sacrum.rotation.x = Math.PI;
    sacrum.scale.set(1.1, 1, 0.55);
    sacrum.position.set(0, 0.01, -0.045);
    group.add(sacrum);

    // Iliac wings + acetabular rings
    [-1, 1].forEach((side) => {
        const ilium = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), mat);
        ilium.scale.set(0.9, 1.05, 0.34);
        ilium.position.set(side * 0.105, 0.032, -0.005);
        ilium.rotation.z = side * -0.45;
        ilium.rotation.y = side * 0.38;
        group.add(ilium);

        const ischium = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.014, 8, 16), mat);
        ischium.position.set(side * 0.068, -0.055, 0.02);
        ischium.rotation.y = side * 0.35;
        group.add(ischium);
    });

    // Pubic symphysis bridge
    const pubis = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.11, 10), mat);
    pubis.rotation.z = Math.PI / 2;
    pubis.position.set(0, -0.062, 0.048);
    group.add(pubis);

    return tagBone(group, 'pelvis', 'Pelvis');
}

/**
 * Builds Clavicle or Scapula components.
 */
export function createClavicleMesh(side, materialProvider) {
    const mat = materialProvider('clavicle');
    const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0.07),
        new THREE.Vector3(side * 0.07, 0.014, 0.06),
        new THREE.Vector3(side * 0.14, 0.008, 0.02),
        new THREE.Vector3(side * 0.185, 0.018, -0.01)
    ]);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.012, 8, false), mat);
    return tagBone(mesh, 'clavicle', 'Clavicle');
}

export function createScapulaMesh(side, materialProvider) {
    const mat = materialProvider('scapula');
    const group = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.15, 3), mat);
    blade.rotation.x = Math.PI;
    blade.scale.set(1.0, 1.0, 0.2);
    blade.position.set(side * 0.115, -0.045, -0.085);
    blade.rotation.z = side * 0.18;
    group.add(blade);
    return tagBone(group, 'scapula', 'Scapula');
}

/**
 * Builds twin forearm bones (Radius lateral + Ulna medial) centered at origin along Y.
 */
export function createForearmGroup(length, materialProvider, sideSign = 1) {
    const group = new THREE.Group();
    const radiusMat = materialProvider('radius');
    const ulnaMat = materialProvider('ulna');

    // Radius (lateral/thumb side) — wider distally
    const radiusGeo = createLongBoneGeometry(length, 0.015, 1.65, 12);
    const radiusMesh = new THREE.Mesh(radiusGeo, radiusMat);
    radiusMesh.position.x = sideSign * 0.016;
    tagBone(radiusMesh, 'radius', 'Radius');
    group.add(radiusMesh);

    // Ulna (medial/pinky side) — prominent olecranon proximally
    const ulnaGeo = createLongBoneGeometry(length * 1.02, 0.014, 1.6, 12);
    const ulnaMesh = new THREE.Mesh(ulnaGeo, ulnaMat);
    ulnaMesh.position.x = -sideSign * 0.015;
    ulnaMesh.position.y = 0.008;
    tagBone(ulnaMesh, 'ulna', 'Ulna');
    group.add(ulnaMesh);

    return group;
}

/**
 * Builds twin lower-leg bones (Tibia medial + Fibula lateral) centered at origin along Y.
 */
export function createLowerLegGroup(length, materialProvider, sideSign = 1) {
    const group = new THREE.Group();
    const tibiaMat = materialProvider('tibia');
    const fibulaMat = materialProvider('fibula');

    // Tibia (thick medial weight-bearing shinbone)
    const tibiaGeo = createLongBoneGeometry(length, 0.023, 1.85, 14);
    const tibiaMesh = new THREE.Mesh(tibiaGeo, tibiaMat);
    tibiaMesh.position.x = -sideSign * 0.014;
    tagBone(tibiaMesh, 'tibia', 'Tibia');
    group.add(tibiaMesh);

    // Fibula (slender lateral strut)
    const fibulaGeo = createLongBoneGeometry(length * 0.96, 0.01, 1.55, 10);
    const fibulaMesh = new THREE.Mesh(fibulaGeo, fibulaMat);
    fibulaMesh.position.x = sideSign * 0.022;
    fibulaMesh.position.z = -0.008;
    tagBone(fibulaMesh, 'fibula', 'Fibula');
    group.add(fibulaMesh);

    return group;
}

/**
 * Builds a detailed 3D Hand Skeleton (Carpals, 5 Metacarpals, Proximal/Middle/Distal Phalanges).
 * Origin at the wrist center, fingers extending along -Y (when hanging) or +Y (when upright).
 */
export function createHandSkeletonGroup(materialProvider, { upright = true, sideSign = 1, scale = 1 } = {}) {
    const group = new THREE.Group();
    const dir = upright ? 1 : -1;

    const carpalMat = materialProvider('carpals');
    const metaMat = materialProvider('metacarpals');
    const proxMat = materialProvider('proximal-phalanges');
    const midMat = materialProvider('middle-phalanges');
    const distMat = materialProvider('distal-phalanges');

    // 8 Carpal bones in 2 rows
    const carpalOffsets = [
        [-0.024, 0.01, 0], [-0.008, 0.012, 0.004], [0.009, 0.012, 0.004], [0.024, 0.009, 0],
        [-0.026, 0.032, 0.002], [-0.009, 0.035, 0.005], [0.009, 0.035, 0.004], [0.024, 0.031, 0]
    ];
    carpalOffsets.forEach(([x, y, z]) => {
        const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.011, 1), carpalMat);
        c.position.set(sideSign * x, dir * y, z);
        tagBone(c, 'carpals', 'Carpals');
        group.add(c);
    });

    // 5 Digits: [spreadX, baseAngleZ, metaLen, proxLen, midLen, distLen]
    const digits = [
        // Thumb (no middle phalanx!)
        { x: 0.034, angle: -0.58, meta: 0.056, prox: 0.04, mid: 0, dist: 0.032 },
        // Index
        { x: 0.02, angle: -0.14, meta: 0.088, prox: 0.052, mid: 0.034, dist: 0.026 },
        // Middle
        { x: 0.004, angle: -0.02, meta: 0.094, prox: 0.058, mid: 0.039, dist: 0.028 },
        // Ring
        { x: -0.012, angle: 0.1, meta: 0.086, prox: 0.054, mid: 0.036, dist: 0.027 },
        // Pinky
        { x: -0.026, angle: 0.22, meta: 0.074, prox: 0.042, mid: 0.027, dist: 0.022 }
    ];

    const addRaySegment = (parent, len, radius, boneId, displayName, mat, yStart) => {
        const mesh = new THREE.Mesh(createLongBoneGeometry(len, radius, 1.55, 10), mat);
        mesh.position.y = dir * (yStart + len / 2);
        tagBone(mesh, boneId, displayName);
        parent.add(mesh);
        return yStart + len + 0.004;
    };

    digits.forEach((d, idx) => {
        const ray = new THREE.Group();
        ray.position.set(sideSign * d.x, dir * (idx === 0 ? 0.03 : 0.042), idx === 0 ? 0.012 : 0);
        ray.rotation.z = sideSign * d.angle * dir;

        let cursor = 0;
        cursor = addRaySegment(ray, d.meta, 0.0075, 'metacarpals', 'Metacarpals', metaMat, cursor);
        cursor = addRaySegment(ray, d.prox, 0.0068, 'proximal-phalanges', 'Proximal Phalanges', proxMat, cursor);
        if (d.mid > 0) {
            cursor = addRaySegment(ray, d.mid, 0.0058, 'middle-phalanges', 'Middle Phalanges', midMat, cursor);
        }
        addRaySegment(ray, d.dist, 0.005, 'distal-phalanges', 'Distal Phalanges', distMat, cursor);
        group.add(ray);
    });

    group.scale.setScalar(scale);
    return group;
}

/**
 * Builds a Foot skeleton (tarsals + 5 metatarsals).
 */
export function createFootGroup(materialProvider, sideSign = 1) {
    const group = new THREE.Group();
    const mat = materialProvider('foot-bones');

    // Heel / calcaneus + talus
    const heel = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.045, 0.085), mat);
    heel.position.set(0, -0.015, -0.025);
    group.add(heel);

    for (let i = 0; i < 5; i++) {
        const spread = (i - 2) * 0.016 * sideSign;
        const meta = new THREE.Mesh(createLongBoneGeometry(0.115 - Math.abs(i - 1) * 0.008, 0.0075, 1.5, 8), mat);
        meta.rotation.x = Math.PI / 2 - 0.14;
        meta.position.set(spread, -0.025, 0.068);
        group.add(meta);
    }

    return tagBone(group, 'foot-bones', 'Tarsals & Metatarsals');
}

/**
 * Builds the complete articulated 3D Human Skeleton for the 3D Anatomy Explorer.
 * Total height ~1.72 units, centered near y = 0.
 */
export function buildFullHumanSkeleton() {
    const root = new THREE.Group();
    const materialsByBone = new Map();

    const getMat = (boneId) => {
        if (!materialsByBone.has(boneId)) {
            materialsByBone.set(boneId, createBoneMaterial(boneId));
        }
        return materialsByBone.get(boneId);
    };

    // Axial Skeleton
    const skull = createSkullGroup(getMat);
    skull.position.set(0, 0.78, 0.015);
    root.add(skull);

    const spine = createSpineGroup(getMat, 0.65);
    spine.position.set(0, 0.31, -0.035);
    root.add(spine);

    const ribCage = createRibCageGroup(getMat);
    ribCage.position.set(0, 0.42, 0.005);
    root.add(ribCage);

    const pelvis = createPelvisGroup(getMat);
    pelvis.position.set(0, -0.02, 0);
    root.add(pelvis);

    // Shoulder & Upper Limbs (Left = +1 X in viewer space, Right = -1 X)
    [-1, 1].forEach((side) => {
        const clavicle = createClavicleMesh(side, getMat);
        clavicle.position.set(side * 0.018, 0.575, 0.01);
        root.add(clavicle);

        const scapula = createScapulaMesh(side, getMat);
        scapula.position.set(0, 0.54, 0);
        root.add(scapula);

        // Humerus
        const humerus = new THREE.Mesh(createLongBoneGeometry(0.30, 0.02, 1.75, 14), getMat('humerus'));
        humerus.position.set(side * 0.225, 0.425, -0.005);
        humerus.rotation.z = side * -0.08;
        tagBone(humerus, 'humerus', 'Humerus');
        root.add(humerus);

        // Radius & Ulna Forearm
        const forearm = createForearmGroup(0.255, getMat, side);
        forearm.position.set(side * 0.255, 0.15, 0.012);
        forearm.rotation.z = side * -0.06;
        forearm.rotation.x = -0.08;
        root.add(forearm);

        // Hand attached to distal wrist
        const hand = createHandSkeletonGroup(getMat, { upright: false, sideSign: side, scale: 0.92 });
        hand.position.set(side * 0.265, 0.018, 0.025);
        root.add(hand);

        // Femur
        const femur = new THREE.Mesh(createLongBoneGeometry(0.42, 0.026, 1.85, 14), getMat('femur'));
        femur.position.set(side * 0.115, -0.26, 0.01);
        femur.rotation.z = side * 0.065;
        tagBone(femur, 'femur', 'Femur');
        root.add(femur);

        // Patella
        const patella = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), getMat('patella'));
        patella.scale.set(1.0, 1.15, 0.55);
        patella.position.set(side * 0.102, -0.465, 0.042);
        tagBone(patella, 'patella', 'Patella');
        root.add(patella);

        // Tibia & Fibula
        const lowerLeg = createLowerLegGroup(0.39, getMat, side);
        lowerLeg.position.set(side * 0.098, -0.665, 0);
        root.add(lowerLeg);

        // Foot
        const foot = createFootGroup(getMat, side);
        foot.position.set(side * 0.098, -0.865, 0.015);
        root.add(foot);
    });

    return { root, materialsByBone };
}

/**
 * Builds a standalone magnified 3D Hand Skeleton model for the Hand Lab / 3D Anatomy Explorer.
 */
export function buildStandaloneHandModel() {
    const root = new THREE.Group();
    const materialsByBone = new Map();
    const getMat = (boneId) => {
        if (!materialsByBone.has(boneId)) {
            materialsByBone.set(boneId, createBoneMaterial(boneId));
        }
        return materialsByBone.get(boneId);
    };

    // Short distal Radius & Ulna base for wrist context
    const baseForearm = createForearmGroup(0.22, getMat, 1);
    baseForearm.position.set(0, -0.11, 0);
    root.add(baseForearm);

    const hand = createHandSkeletonGroup(getMat, { upright: true, sideSign: 1, scale: 3.1 });
    hand.position.set(0, -0.02, 0);
    root.add(hand);

    return { root, materialsByBone };
}

/**
 * Applies normal or X-ray visual style and highlights a selected boneId across a materials map.
 */
export function applySkeletonVisualState(materialsByBone, { selectedBoneId = null, xray = false, opacity = 1.0 } = {}) {
    materialsByBone.forEach((mat, boneId) => {
        const isSelected = selectedBoneId && boneId === selectedBoneId;

        if (isSelected) {
            mat.color.setHex(BONE_COLOR_SELECTED);
            mat.emissive.setHex(BONE_EMISSIVE_SELECTED);
            mat.emissiveIntensity = 1.1;
            mat.wireframe = false;
            mat.transparent = opacity < 1;
            mat.opacity = Math.max(0.88, opacity);
        } else if (xray) {
            mat.color.setHex(BONE_XRAY_COLOR);
            mat.emissive.setHex(0x0284c7);
            mat.emissiveIntensity = 0.65;
            mat.transparent = true;
            mat.opacity = 0.38 * opacity;
            mat.wireframe = false;
        } else {
            mat.color.setHex(BONE_BASE_COLOR);
            mat.emissive.setHex(BONE_EMISSIVE_IDLE);
            mat.emissiveIntensity = 0.3;
            mat.transparent = opacity < 0.99;
            mat.opacity = opacity;
            mat.wireframe = false;
        }
        mat.needsUpdate = true;
    });
}

/**
 * Utility for AR alignment: positions and orients an object (whose local axis is +Y of unit length 1)
 * so it spans cleanly from `pStart` to `pEnd` in 3D space.
 */
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _mid = new THREE.Vector3();

export function alignBoneBetweenPoints(object3D, pStart, pEnd, thickness = 1) {
    _dir.subVectors(pEnd, pStart);
    const len = _dir.length();
    if (len < 1e-4) {
        object3D.visible = false;
        return;
    }
    object3D.visible = true;
    _mid.addVectors(pStart, pEnd).multiplyScalar(0.5);
    object3D.position.copy(_mid);
    _dir.normalize();
    object3D.quaternion.setFromUnitVectors(_up, _dir);
    object3D.scale.set(thickness, len, thickness);
}

export function createJointSphere(radius = 0.024) {
    return new THREE.Mesh(
        new THREE.SphereGeometry(radius, 12, 10),
        new THREE.MeshStandardMaterial({
            color: JOINT_COLOR,
            emissive: 0x00e5ff,
            emissiveIntensity: 0.45,
            roughness: 0.35,
            transparent: true,
            opacity: 0.85
        })
    );
}
