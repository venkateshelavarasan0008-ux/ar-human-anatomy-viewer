import * as THREE from 'three';
import {
    alignBoneBetweenPoints,
    applySkeletonVisualState,
    createBoneMaterial,
    createClavicleMesh,
    createForearmGroup,
    createJointSphere,
    createLongBoneGeometry,
    createLowerLegGroup,
    createPelvisGroup,
    createRibCageGroup,
    createSkullGroup,
    createSpineGroup
} from './skeleton-builder.js';

const MEDIAPIPE_ESM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs';
const MEDIAPIPE_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm';
const POSE_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const HAND_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

// 21-landmark Hand Bone connections grouped by anatomical bone category
const HAND_SEGMENTS = [
    // Carpals / Wrist arch
    { a: 0, b: 1, boneId: 'carpals', radius: 0.011 },
    { a: 0, b: 5, boneId: 'carpals', radius: 0.011 },
    { a: 0, b: 17, boneId: 'carpals', radius: 0.011 },
    { a: 5, b: 9, boneId: 'carpals', radius: 0.009 },
    { a: 9, b: 13, boneId: 'carpals', radius: 0.009 },
    { a: 13, b: 17, boneId: 'carpals', radius: 0.009 },
    // Metacarpals
    { a: 1, b: 2, boneId: 'metacarpals', radius: 0.01 },
    { a: 0, b: 9, boneId: 'metacarpals', radius: 0.0095 },
    { a: 0, b: 13, boneId: 'metacarpals', radius: 0.009 },
    // Proximal Phalanges
    { a: 2, b: 3, boneId: 'proximal-phalanges', radius: 0.009 },
    { a: 5, b: 6, boneId: 'proximal-phalanges', radius: 0.009 },
    { a: 9, b: 10, boneId: 'proximal-phalanges', radius: 0.009 },
    { a: 13, b: 14, boneId: 'proximal-phalanges', radius: 0.0085 },
    { a: 17, b: 18, boneId: 'proximal-phalanges', radius: 0.008 },
    // Middle Phalanges (Digits II-V; thumb skips middle phalanx)
    { a: 6, b: 7, boneId: 'middle-phalanges', radius: 0.0078 },
    { a: 10, b: 11, boneId: 'middle-phalanges', radius: 0.0078 },
    { a: 14, b: 15, boneId: 'middle-phalanges', radius: 0.0075 },
    { a: 18, b: 19, boneId: 'middle-phalanges', radius: 0.007 },
    // Distal Phalanges
    { a: 3, b: 4, boneId: 'distal-phalanges', radius: 0.0072 },
    { a: 7, b: 8, boneId: 'distal-phalanges', radius: 0.0068 },
    { a: 11, b: 12, boneId: 'distal-phalanges', radius: 0.0068 },
    { a: 15, b: 16, boneId: 'distal-phalanges', radius: 0.0065 },
    { a: 19, b: 20, boneId: 'distal-phalanges', radius: 0.0062 }
];

const POSE_CONNECTIONS_2D = [
    [11, 12], [11, 23], [12, 24], [23, 24],
    [11, 13], [13, 15], [12, 14], [14, 16],
    [23, 25], [25, 27], [27, 29], [27, 31],
    [24, 26], [26, 28], [28, 30], [28, 32],
    [7, 8], [2, 5], [0, 7], [0, 8]
];

export class ArAnatomyTracker {
    constructor({
        videoEl,
        threeCanvas,
        debugCanvas,
        onStatusChange,
        onError,
        onModelLoading,
        onTelemetry
    }) {
        this.videoEl = videoEl;
        this.threeCanvas = threeCanvas;
        this.debugCanvas = debugCanvas;
        this.debugCtx = debugCanvas.getContext('2d');

        this.onStatusChange = onStatusChange;
        this.onError = onError;
        this.onModelLoading = onModelLoading;
        this.onTelemetry = onTelemetry;

        this.stream = null;
        this.running = false;
        this.trackMode = 'body'; // 'body' | 'hand' | 'both'
        this.mirror = true;
        this.show3D = true;
        this.show2D = false;
        this.opacity = 0.92;
        this.selectedBoneId = null;

        this.poseLandmarker = null;
        this.handLandmarker = null;
        this.visionModule = null;

        this.lastVideoTime = -1;
        this.fpsFrames = 0;
        this.fpsClock = performance.now();
        this.currentFps = 0;
        this.rafId = null;

        this.smoothedPose = null;
        this.smoothedHands = [];

        this._initThreeScene();
        window.addEventListener('resize', () => this.resizeCanvases());
    }

    _initThreeScene() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.OrthographicCamera(-320, 320, 200, -200, -2000, 2000);
        this.camera.position.set(0, 0, 600);

        this.renderer = new THREE.WebGLRenderer({
            canvas: this.threeCanvas,
            alpha: true,
            antialias: true,
            powerPreference: 'high-performance'
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.setClearColor(0x000000, 0);

        const ambient = new THREE.AmbientLight(0xdbeafe, 0.9);
        this.scene.add(ambient);

        const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
        keyLight.position.set(180, 260, 420);
        this.scene.add(keyLight);

        const cyanRim = new THREE.DirectionalLight(0x00e5ff, 0.85);
        cyanRim.position.set(-240, 80, 120);
        this.scene.add(cyanRim);

        this.materialsByBone = new Map();
        const getMat = (boneId) => {
            if (!this.materialsByBone.has(boneId)) {
                this.materialsByBone.set(boneId, createBoneMaterial(boneId, { transparent: true, opacity: this.opacity }));
            }
            return this.materialsByBone.get(boneId);
        };

        this._buildBodyOverlayRig(getMat);
        this._buildHandOverlayRigs(getMat);
    }

    _buildBodyOverlayRig(getMat) {
        this.bodyRig = new THREE.Group();
        this.bodyRig.visible = false;
        this.scene.add(this.bodyRig);

        const unitLongBone = (boneId, radius) => {
            const mesh = new THREE.Mesh(createLongBoneGeometry(1, radius, 1.75, 12), getMat(boneId));
            this.bodyRig.add(mesh);
            return mesh;
        };

        const unitForearm = (sideSign) => {
            const g = createForearmGroup(1, getMat, sideSign);
            this.bodyRig.add(g);
            return g;
        };

        const unitLowerLeg = (sideSign) => {
            const g = createLowerLegGroup(1, getMat, sideSign);
            this.bodyRig.add(g);
            return g;
        };

        this.bodyParts = {
            skull: createSkullGroup(getMat),
            spine: createSpineGroup(getMat, 1),
            ribCage: createRibCageGroup(getMat),
            pelvis: createPelvisGroup(getMat),
            clavicleL: createClavicleMesh(1, getMat),
            clavicleR: createClavicleMesh(-1, getMat),
            humerusL: unitLongBone('humerus', 0.085),
            humerusR: unitLongBone('humerus', 0.085),
            forearmL: unitForearm(1),
            forearmR: unitForearm(-1),
            femurL: unitLongBone('femur', 0.095),
            femurR: unitLongBone('femur', 0.095),
            lowerLegL: unitLowerLeg(1),
            lowerLegR: unitLowerLeg(-1),
            patellaL: new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), getMat('patella')),
            patellaR: new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), getMat('patella')),
            footL: unitLongBone('foot-bones', 0.08),
            footR: unitLongBone('foot-bones', 0.08),
            handStubL: unitLongBone('metacarpals', 0.09),
            handStubR: unitLongBone('metacarpals', 0.09),
            joints: {}
        };

        // Normalize skull/ribCage/pelvis base sizes (~0.24-0.35m) to ~1 unit scale factor
        this.bodyRig.add(
            this.bodyParts.skull,
            this.bodyParts.spine,
            this.bodyParts.ribCage,
            this.bodyParts.pelvis,
            this.bodyParts.clavicleL,
            this.bodyParts.clavicleR,
            this.bodyParts.patellaL,
            this.bodyParts.patellaR
        );

        [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].forEach((idx) => {
            const j = createJointSphere(1);
            this.bodyParts.joints[idx] = j;
            this.bodyRig.add(j);
        });
    }

    _buildHandOverlayRigs(getMat) {
        this.handRigs = [];
        for (let h = 0; h < 2; h++) {
            const rigGroup = new THREE.Group();
            rigGroup.visible = false;
            this.scene.add(rigGroup);

            const segments = HAND_SEGMENTS.map((seg) => {
                const mesh = new THREE.Mesh(
                    createLongBoneGeometry(1, seg.radius * 7.5, 1.5, 10),
                    getMat(seg.boneId)
                );
                rigGroup.add(mesh);
                return { ...seg, mesh };
            });

            const joints = [];
            for (let i = 0; i < 21; i++) {
                const j = createJointSphere(1);
                rigGroup.add(j);
                joints.push(j);
            }
            this.handRigs.push({ group: rigGroup, segments, joints });
        }
    }

    setTrackMode(mode) {
        this.trackMode = mode;
        if (this.running) {
            this._ensureModelsLoaded().catch((err) => this._handleModelError(err));
        }
    }

    setMirror(enabled) {
        this.mirror = Boolean(enabled);
        this.videoEl.classList.toggle('mirrored', this.mirror);
    }

    setShow3D(enabled) {
        this.show3D = Boolean(enabled);
        if (!this.show3D) {
            this.bodyRig.visible = false;
            this.handRigs.forEach((r) => (r.group.visible = false));
            this.renderer.render(this.scene, this.camera);
        }
    }

    setShow2D(enabled) {
        this.show2D = Boolean(enabled);
        if (!this.show2D) {
            this.debugCtx.clearRect(0, 0, this.debugCanvas.width, this.debugCanvas.height);
        }
    }

    setOpacity(val) {
        this.opacity = Number(val);
        this._refreshBoneMaterials();
    }

    setSelectedBoneId(boneId) {
        this.selectedBoneId = boneId;
        this._refreshBoneMaterials();
    }

    _refreshBoneMaterials() {
        applySkeletonVisualState(this.materialsByBone, {
            selectedBoneId: this.selectedBoneId,
            xray: false,
            opacity: this.opacity
        });
    }

    async listCameras() {
        if (!navigator.mediaDevices?.enumerateDevices) return [];
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            return devices.filter((d) => d.kind === 'videoinput');
        } catch {
            return [];
        }
    }

    async start(deviceId = '') {
        if (this.running) {
            await this.stop();
        }

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            this._reportCameraError(
                'Webcam API Unavailable',
                'Your browser does not support navigator.mediaDevices.getUserMedia, or the page is not served over HTTPS/localhost.'
            );
            return false;
        }

        try {
            this.onStatusChange?.('starting', 'Requesting Camera...');
            const constraints = {
                video: deviceId
                    ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
                    : { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
                audio: false
            };

            this.stream = await navigator.mediaDevices.getUserMedia(constraints);
            this.videoEl.srcObject = this.stream;
            this.videoEl.classList.toggle('mirrored', this.mirror);

            await new Promise((resolve) => {
                if (this.videoEl.readyState >= 1) resolve();
                else this.videoEl.onloadedmetadata = () => resolve();
            });
            await this.videoEl.play();

            this.resizeCanvases();
            this.running = true;
            this.lastVideoTime = -1;
            this.smoothedPose = null;
            this.smoothedHands = [];
            this.onStatusChange?.('active', 'Camera Live');
        } catch (err) {
            this._handleGetUserMediaError(err);
            return false;
        }

        try {
            await this._ensureModelsLoaded();
            if (this.running) {
                this._startLoop();
            }
            return true;
        } catch (err) {
            this._handleModelError(err);
            return false;
        }
    }

    async stop() {
        this.running = false;
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
        if (this.stream) {
            this.stream.getTracks().forEach((track) => track.stop());
            this.stream = null;
        }
        this.videoEl.srcObject = null;
        this.bodyRig.visible = false;
        this.handRigs.forEach((r) => (r.group.visible = false));
        this.renderer.render(this.scene, this.camera);
        this.debugCtx.clearRect(0, 0, this.debugCanvas.width, this.debugCanvas.height);
        this.onStatusChange?.('off', 'Camera Off');
    }

    async _createLandmarkerWithFallback(LandmarkerClass, fileset, options) {
        try {
            return await LandmarkerClass.createFromOptions(fileset, {
                ...options,
                baseOptions: { ...options.baseOptions, delegate: 'GPU' }
            });
        } catch (gpuErr) {
            console.warn('MediaPipe GPU delegate unavailable, falling back to CPU:', gpuErr);
            return await LandmarkerClass.createFromOptions(fileset, {
                ...options,
                baseOptions: { ...options.baseOptions, delegate: 'CPU' }
            });
        }
    }

    async _ensureModelsLoaded() {
        if (this._modelLoadPromise) {
            return this._modelLoadPromise;
        }

        const needsPose = this.trackMode === 'body' || this.trackMode === 'both';
        const needsHand = this.trackMode === 'hand' || this.trackMode === 'both';

        if ((!needsPose || this.poseLandmarker) && (!needsHand || this.handLandmarker)) {
            return;
        }

        this._modelLoadPromise = (async () => {
            try {
                this.onModelLoading?.(true, 'Loading MediaPipe Pose & Hand AI models...');
                if (!this.visionModule) {
                    this.visionModule = await import(MEDIAPIPE_ESM_URL);
                }
                const { FilesetResolver, PoseLandmarker, HandLandmarker } = this.visionModule;
                const fileset = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);

                if (needsPose && !this.poseLandmarker) {
                    this.onModelLoading?.(true, 'Initializing MediaPipe Pose Landmarker (33 body landmarks)...');
                    this.poseLandmarker = await this._createLandmarkerWithFallback(PoseLandmarker, fileset, {
                        baseOptions: { modelAssetPath: POSE_MODEL_URL },
                        runningMode: 'VIDEO',
                        numPoses: 1,
                        minPoseDetectionConfidence: 0.45,
                        minPosePresenceConfidence: 0.45,
                        minTrackingConfidence: 0.45
                    });
                }

                if (needsHand && !this.handLandmarker) {
                    this.onModelLoading?.(true, 'Initializing MediaPipe Hand Landmarker (21 hand landmarks)...');
                    this.handLandmarker = await this._createLandmarkerWithFallback(HandLandmarker, fileset, {
                        baseOptions: { modelAssetPath: HAND_MODEL_URL },
                        runningMode: 'VIDEO',
                        numHands: 2,
                        minHandDetectionConfidence: 0.45,
                        minHandPresenceConfidence: 0.45,
                        minTrackingConfidence: 0.45
                    });
                }
            } finally {
                this.onModelLoading?.(false, '');
                this._modelLoadPromise = null;
            }
        })();

        return this._modelLoadPromise;
    }

    _handleGetUserMediaError(err) {
        const name = err?.name || 'Error';
        let title = 'Unable to Access Camera';
        let message = err?.message || 'An unexpected webcam error occurred.';

        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            title = 'Camera Permission Denied';
            message = 'Please allow camera access in your browser address bar site settings, then click Retry.';
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
            title = 'No Camera Detected';
            message = 'No webcam hardware was found on this device. Connect a camera and click Retry, or use the 3D Anatomy Explorer without a camera.';
        } else if (name === 'NotReadableError' || name === 'TrackStartError') {
            title = 'Camera Busy or Unavailable';
            message = 'Your webcam appears to be in use by another application (e.g., Zoom, Teams, OBS). Close the other app and click Retry.';
        } else if (name === 'OverconstrainedError') {
            title = 'Unsupported Camera Resolution';
            message = 'The selected camera does not support the requested constraints. Try switching back to the Default Camera.';
        } else if (name === 'SecurityError') {
            title = 'Insecure Context Blocked';
            message = 'Webcam access requires http://localhost or HTTPS.';
        }

        this._reportCameraError(title, message);
    }

    _handleModelError(err) {
        console.error('MediaPipe model error:', err);
        this.onModelLoading?.(false, '');
        this._reportCameraError(
            'Tracking Model Initialization Failed',
            'Could not load MediaPipe AI models from the CDN. Check internet connectivity and reload the page.'
        );
    }

    _reportCameraError(title, message) {
        this.onStatusChange?.('error', 'Camera Error');
        this.onError?.(title, message);
    }

    resizeCanvases() {
        const rect = this.threeCanvas.parentElement.getBoundingClientRect();
        const width = Math.max(Math.round(rect.width), 300);
        const height = Math.max(Math.round(rect.height), 240);

        this.renderer.setSize(width, height, false);
        this.camera.left = -width / 2;
        this.camera.right = width / 2;
        this.camera.top = height / 2;
        this.camera.bottom = -height / 2;
        this.camera.updateProjectionMatrix();

        this.debugCanvas.width = width;
        this.debugCanvas.height = height;
    }

    _computeVideoFrameBox() {
        const cw = this.debugCanvas.width;
        const ch = this.debugCanvas.height;
        const vw = this.videoEl.videoWidth || cw;
        const vh = this.videoEl.videoHeight || ch;
        const videoAspect = vw / vh;
        const boxAspect = cw / ch;

        let renderW, renderH, offsetX, offsetY;
        if (videoAspect > boxAspect) {
            renderW = cw;
            renderH = cw / videoAspect;
            offsetX = 0;
            offsetY = (ch - renderH) / 2;
        } else {
            renderH = ch;
            renderW = ch * videoAspect;
            offsetX = (cw - renderW) / 2;
            offsetY = 0;
        }
        return { cw, ch, renderW, renderH, offsetX, offsetY };
    }

    _landmarkToScene(lm, box) {
        const nx = this.mirror ? 1 - lm.x : lm.x;
        const ny = lm.y;
        const x = box.offsetX + nx * box.renderW - box.cw / 2;
        const y = box.ch / 2 - (box.offsetY + ny * box.renderH);
        const z = -(lm.z || 0) * box.renderW * 0.45;
        return new THREE.Vector3(x, y, z);
    }

    _landmarkToCanvas2D(lm, box) {
        const nx = this.mirror ? 1 - lm.x : lm.x;
        return {
            x: box.offsetX + nx * box.renderW,
            y: box.offsetY + lm.y * box.renderH
        };
    }

    _smoothLandmarks(prev, next, alpha = 0.48) {
        if (!prev || prev.length !== next.length) {
            return next.map((p) => ({ ...p }));
        }
        return next.map((p, i) => ({
            x: prev[i].x + (p.x - prev[i].x) * alpha,
            y: prev[i].y + (p.y - prev[i].y) * alpha,
            z: (prev[i].z || 0) + ((p.z || 0) - (prev[i].z || 0)) * alpha,
            visibility: p.visibility ?? 1
        }));
    }

    _startLoop() {
        if (this.rafId !== null) return;
        const loop = (now) => {
            if (!this.running) return;
            this.rafId = requestAnimationFrame(loop);

            if (this.videoEl.readyState < 2 || this.videoEl.currentTime === this.lastVideoTime) {
                return;
            }
            this.lastVideoTime = this.videoEl.currentTime;

            // Update genuine FPS counter
            this.fpsFrames += 1;
            if (now - this.fpsClock >= 500) {
                this.currentFps = Math.round((this.fpsFrames * 1000) / (now - this.fpsClock));
                this.fpsFrames = 0;
                this.fpsClock = now;
            }

            const box = this._computeVideoFrameBox();
            let poseLandmarks = null;
            let handResults = null;

            try {
                if ((this.trackMode === 'body' || this.trackMode === 'both') && this.poseLandmarker) {
                    const poseRes = this.poseLandmarker.detectForVideo(this.videoEl, now);
                    if (poseRes.landmarks?.length) {
                        this.smoothedPose = this._smoothLandmarks(this.smoothedPose, poseRes.landmarks[0], 0.46);
                        poseLandmarks = this.smoothedPose;
                    } else {
                        this.smoothedPose = null;
                    }
                }

                if ((this.trackMode === 'hand' || this.trackMode === 'both') && this.handLandmarker) {
                    handResults = this.handLandmarker.detectForVideo(this.videoEl, now);
                }
            } catch (err) {
                console.warn('Detection frame warning:', err);
            }

            this._updateBody3DOverlay(poseLandmarks, handResults, box);
            this._updateHand3DOverlay(handResults, box);
            this._drawDebug2D(poseLandmarks, handResults, box);

            this.renderer.render(this.scene, this.camera);
            this._emitTelemetry(poseLandmarks, handResults);
        };
        this.rafId = requestAnimationFrame(loop);
    }

    _updateBody3DOverlay(landmarks, handResults, box) {
        if (!this.show3D || !landmarks || (this.trackMode !== 'body' && this.trackMode !== 'both')) {
            this.bodyRig.visible = false;
            return;
        }

        const pts = landmarks.map((lm) => this._landmarkToScene(lm, box));
        const vis = (idx) => (landmarks[idx]?.visibility ?? 1) > 0.42;

        // Check basic torso visibility
        if (!vis(11) && !vis(12)) {
            this.bodyRig.visible = false;
            return;
        }
        this.bodyRig.visible = true;

        const shoulderL = pts[11];
        const shoulderR = pts[12];
        const hipL = pts[23];
        const hipR = pts[24];

        const shoulderMid = shoulderL.clone().add(shoulderR).multiplyScalar(0.5);
        const hipMid = hipL.clone().add(hipR).multiplyScalar(0.5);
        const shoulderWidth = Math.max(shoulderL.distanceTo(shoulderR), 28);
        const torsoHeight = Math.max(shoulderMid.distanceTo(hipMid), shoulderWidth * 1.15);
        const boneScale = shoulderWidth * 0.85;

        // 1. Skull alignment from nose/ears
        const headCenter = vis(7) && vis(8)
            ? pts[7].clone().add(pts[8]).multiplyScalar(0.5)
            : pts[0].clone();
        headCenter.y += shoulderWidth * 0.06;
        const headScale = shoulderWidth * 1.95;
        this.bodyParts.skull.position.copy(headCenter);
        this.bodyParts.skull.scale.setScalar(headScale);
        if (vis(7) && vis(8)) {
            const earVec = pts[7].clone().sub(pts[8]);
            const yaw = Math.atan2(-earVec.z, earVec.x);
            const roll = Math.atan2(earVec.y, Math.hypot(earVec.x, earVec.z));
            this.bodyParts.skull.rotation.set(0, yaw, roll);
        }

        // 2. Spine & Rib Cage & Pelvis
        const cervicalTop = shoulderMid.clone().lerp(headCenter, 0.28);
        alignBoneBetweenPoints(this.bodyParts.spine, hipMid, cervicalTop, boneScale * 0.9);

        // Compute torso orientation basis
        const torsoUp = shoulderMid.clone().sub(hipMid).normalize();
        const torsoRight = shoulderL.clone().sub(shoulderR).normalize();
        const torsoForward = new THREE.Vector3().crossVectors(torsoRight, torsoUp).normalize();
        const orthoRight = new THREE.Vector3().crossVectors(torsoUp, torsoForward).normalize();
        const basis = new THREE.Matrix4().makeBasis(orthoRight, torsoUp, torsoForward);

        // Rib cage
        const ribCenter = hipMid.clone().lerp(shoulderMid, 0.62);
        this.bodyParts.ribCage.position.copy(ribCenter);
        this.bodyParts.ribCage.quaternion.setFromRotationMatrix(basis);
        this.bodyParts.ribCage.scale.set(
            shoulderWidth * 2.35,
            torsoHeight * 2.05,
            shoulderWidth * 1.95
        );

        // Pelvis
        const hipsVisible = vis(23) && vis(24);
        this.bodyParts.pelvis.visible = hipsVisible;
        if (hipsVisible) {
            this.bodyParts.pelvis.position.copy(hipMid);
            this.bodyParts.pelvis.quaternion.setFromRotationMatrix(basis);
            const hipW = Math.max(hipL.distanceTo(hipR), shoulderWidth * 0.6);
            this.bodyParts.pelvis.scale.setScalar(hipW * 3.1);
        }

        // Clavicles
        this.bodyParts.clavicleL.position.copy(shoulderMid);
        this.bodyParts.clavicleL.quaternion.setFromRotationMatrix(basis);
        this.bodyParts.clavicleL.scale.setScalar(shoulderWidth * 2.55);

        this.bodyParts.clavicleR.position.copy(shoulderMid);
        this.bodyParts.clavicleR.quaternion.setFromRotationMatrix(basis);
        this.bodyParts.clavicleR.scale.setScalar(shoulderWidth * 2.55);

        // 3. Arms: Humerus + Forearm (Radius & Ulna)
        alignBoneBetweenPoints(this.bodyParts.humerusL, shoulderL, pts[13], boneScale);
        alignBoneBetweenPoints(this.bodyParts.humerusR, shoulderR, pts[14], boneScale);

        const armThick = boneScale * 1.05;
        alignBoneBetweenPoints(this.bodyParts.forearmL, pts[13], pts[15], armThick);
        alignBoneBetweenPoints(this.bodyParts.forearmR, pts[14], pts[16], armThick);

        // Coarse hand stub when HandLandmarker isn't covering hands
        const hasDetailedHands = (handResults?.landmarks?.length || 0) > 0 && this.trackMode === 'both';
        if (!hasDetailedHands && vis(15) && vis(19)) {
            alignBoneBetweenPoints(this.bodyParts.handStubL, pts[15], pts[19], boneScale * 0.7);
        } else {
            this.bodyParts.handStubL.visible = false;
        }
        if (!hasDetailedHands && vis(16) && vis(20)) {
            alignBoneBetweenPoints(this.bodyParts.handStubR, pts[16], pts[20], boneScale * 0.7);
        } else {
            this.bodyParts.handStubR.visible = false;
        }

        // 4. Legs: Femur + Patella + Tibia & Fibula + Feet
        const showLeftLeg = vis(23) && vis(25);
        const showRightLeg = vis(24) && vis(26);

        if (showLeftLeg) {
            alignBoneBetweenPoints(this.bodyParts.femurL, hipL, pts[25], boneScale);
            this.bodyParts.patellaL.visible = true;
            this.bodyParts.patellaL.position.copy(pts[25]);
            this.bodyParts.patellaL.scale.setScalar(shoulderWidth * 0.08);
        } else {
            this.bodyParts.femurL.visible = false;
            this.bodyParts.patellaL.visible = false;
        }

        if (showRightLeg) {
            alignBoneBetweenPoints(this.bodyParts.femurR, hipR, pts[26], boneScale);
            this.bodyParts.patellaR.visible = true;
            this.bodyParts.patellaR.position.copy(pts[26]);
            this.bodyParts.patellaR.scale.setScalar(shoulderWidth * 0.08);
        } else {
            this.bodyParts.femurR.visible = false;
            this.bodyParts.patellaR.visible = false;
        }

        if (vis(25) && vis(27)) {
            alignBoneBetweenPoints(this.bodyParts.lowerLegL, pts[25], pts[27], boneScale * 1.15);
        } else {
            this.bodyParts.lowerLegL.visible = false;
        }

        if (vis(26) && vis(28)) {
            alignBoneBetweenPoints(this.bodyParts.lowerLegR, pts[26], pts[28], boneScale * 1.15);
        } else {
            this.bodyParts.lowerLegR.visible = false;
        }

        if (vis(29) && vis(31)) {
            alignBoneBetweenPoints(this.bodyParts.footL, pts[29], pts[31], boneScale * 0.85);
        } else {
            this.bodyParts.footL.visible = false;
        }

        if (vis(30) && vis(32)) {
            alignBoneBetweenPoints(this.bodyParts.footR, pts[30], pts[32], boneScale * 0.85);
        } else {
            this.bodyParts.footR.visible = false;
        }

        // Joint capsules
        Object.entries(this.bodyParts.joints).forEach(([idxStr, sphere]) => {
            const idx = Number(idxStr);
            if (vis(idx)) {
                sphere.visible = true;
                sphere.position.copy(pts[idx]);
                sphere.scale.setScalar(Math.max(shoulderWidth * 0.055, 5));
            } else {
                sphere.visible = false;
            }
        });
    }

    _updateHand3DOverlay(handResults, box) {
        const showHands = this.show3D && (this.trackMode === 'hand' || this.trackMode === 'both');
        const hands = handResults?.landmarks || [];

        this.handRigs.forEach((rig, hIdx) => {
            if (!showHands || !hands[hIdx]) {
                rig.group.visible = false;
                return;
            }
            const smoothed = this._smoothLandmarks(this.smoothedHands[hIdx], hands[hIdx], 0.55);
            this.smoothedHands[hIdx] = smoothed;

            const pts = smoothed.map((lm) => this._landmarkToScene(lm, box));
            const palmScale = Math.max(pts[0].distanceTo(pts[9]), 24);
            rig.group.visible = true;

            rig.segments.forEach((seg) => {
                alignBoneBetweenPoints(seg.mesh, pts[seg.a], pts[seg.b], palmScale * 0.68);
            });

            rig.joints.forEach((sphere, i) => {
                sphere.position.copy(pts[i]);
                sphere.scale.setScalar(Math.max(palmScale * 0.048, 3.2));
            });
        });
    }

    _drawDebug2D(poseLandmarks, handResults, box) {
        const ctx = this.debugCtx;
        ctx.clearRect(0, 0, this.debugCanvas.width, this.debugCanvas.height);
        if (!this.show2D) return;

        ctx.lineWidth = 2;
        if (poseLandmarks && (this.trackMode === 'body' || this.trackMode === 'both')) {
            ctx.strokeStyle = 'rgba(0, 229, 255, 0.65)';
            POSE_CONNECTIONS_2D.forEach(([a, b]) => {
                if ((poseLandmarks[a]?.visibility ?? 1) < 0.4 || (poseLandmarks[b]?.visibility ?? 1) < 0.4) return;
                const pa = this._landmarkToCanvas2D(poseLandmarks[a], box);
                const pb = this._landmarkToCanvas2D(poseLandmarks[b], box);
                ctx.beginPath();
                ctx.moveTo(pa.x, pa.y);
                ctx.lineTo(pb.x, pb.y);
                ctx.stroke();
            });

            ctx.fillStyle = '#00e5ff';
            poseLandmarks.forEach((lm) => {
                if ((lm.visibility ?? 1) < 0.45) return;
                const p = this._landmarkToCanvas2D(lm, box);
                ctx.beginPath();
                ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
                ctx.fill();
            });
        }

        if (handResults?.landmarks && (this.trackMode === 'hand' || this.trackMode === 'both')) {
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
            ctx.fillStyle = '#38bdf8';
            handResults.landmarks.forEach((hand) => {
                HAND_SEGMENTS.forEach((seg) => {
                    const pa = this._landmarkToCanvas2D(hand[seg.a], box);
                    const pb = this._landmarkToCanvas2D(hand[seg.b], box);
                    ctx.beginPath();
                    ctx.moveTo(pa.x, pa.y);
                    ctx.lineTo(pb.x, pb.y);
                    ctx.stroke();
                });
                hand.forEach((lm) => {
                    const p = this._landmarkToCanvas2D(lm, box);
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
                    ctx.fill();
                });
            });
        }
    }

    _emitTelemetry(poseLandmarks, handResults) {
        if (!this.onTelemetry) return;

        let visiblePoseCount = 0;
        let alignmentText = 'No person detected — stand in front of the camera';

        if (poseLandmarks) {
            visiblePoseCount = poseLandmarks.filter((l) => (l.visibility ?? 0) > 0.45).length;
            const headOk = (poseLandmarks[0]?.visibility ?? 0) > 0.45;
            const upperOk = (poseLandmarks[11]?.visibility ?? 0) > 0.45 && (poseLandmarks[12]?.visibility ?? 0) > 0.45;
            const legsOk = (poseLandmarks[25]?.visibility ?? 0) > 0.45 && (poseLandmarks[27]?.visibility ?? 0) > 0.45;

            if (headOk && upperOk && legsOk) {
                alignmentText = 'Full-Body 3D Skeleton Aligned (Head, Torso, Limbs)';
            } else if (upperOk) {
                alignmentText = 'Upper Body Aligned — step back 1.5–2.5 m for full legs & feet';
            } else {
                alignmentText = 'Partial Landmark Lock — adjust lighting or distance';
            }
        } else if (this.trackMode === 'hand') {
            alignmentText = handResults?.landmarks?.length
                ? '3D Hand Skeleton Aligned (Carpals, Metacarpals & Phalanges)'
                : 'Show your palm or back of hand 30–60 cm from camera';
        }

        const handsCount = handResults?.landmarks?.length || 0;
        const fingerStates = handsCount > 0 ? this._computeFingerStates(handResults.landmarks[0]) : null;
        const handedness = handResults?.handedness?.map((h) => h[0]?.categoryName || 'Hand') || [];

        this.onTelemetry({
            fps: this.currentFps,
            poseCount: visiblePoseCount,
            handsCount,
            handedness,
            alignmentText,
            fingerStates
        });
    }

    _computeFingerStates(hand) {
        const dist = (a, b) => Math.hypot(hand[a].x - hand[b].x, hand[a].y - hand[b].y, (hand[a].z || 0) - (hand[b].z || 0));
        const wrist = 0;
        const thumbExtended = dist(4, 17) > dist(3, 17) * 1.08;
        const isExtended = (tip, pip) => dist(tip, wrist) > dist(pip, wrist) * 1.12;
        return {
            thumb: thumbExtended ? 'Extended' : 'Flexed',
            index: isExtended(8, 6) ? 'Extended' : 'Flexed',
            middle: isExtended(12, 10) ? 'Extended' : 'Flexed',
            ring: isExtended(16, 14) ? 'Extended' : 'Flexed',
            pinky: isExtended(20, 18) ? 'Extended' : 'Flexed'
        };
    }
}
