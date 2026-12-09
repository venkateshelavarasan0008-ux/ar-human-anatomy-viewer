import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
    applySkeletonVisualState,
    buildFullHumanSkeleton,
    buildStandaloneHandModel
} from './skeleton-builder.js';

const CAMERA_PRESETS = {
    full: { pos: [0, 0.02, 2.35], target: [0, -0.02, 0] },
    thorax: { pos: [0.22, 0.56, 1.05], target: [0, 0.52, 0] },
    upper: { pos: [0.55, 0.25, 1.15], target: [0.16, 0.22, 0] },
    lower: { pos: [0.35, -0.45, 1.35], target: [0, -0.46, 0] },
    hand: { pos: [0.15, 0.35, 1.28], target: [0, 0.3, 0] }
};

const BONE_FOCUS_MAP = {
    skull: { pos: [0.16, 0.82, 0.68], target: [0, 0.78, 0.02] },
    spine: { pos: [0.42, 0.34, 1.08], target: [0, 0.32, -0.02] },
    'rib-cage': { pos: [0.26, 0.45, 0.92], target: [0, 0.43, 0.02] },
    clavicle: { pos: [0.22, 0.62, 0.78], target: [0, 0.57, 0.02] },
    scapula: { pos: [-0.36, 0.56, -0.82], target: [0, 0.52, -0.04] },
    pelvis: { pos: [0.24, 0.04, 0.85], target: [0, -0.02, 0] },
    humerus: { pos: [0.58, 0.42, 0.84], target: [0.22, 0.42, 0] },
    radius: { pos: [0.55, 0.16, 0.76], target: [0.25, 0.15, 0.01] },
    ulna: { pos: [0.55, 0.16, 0.76], target: [0.25, 0.15, 0.01] },
    femur: { pos: [0.42, -0.24, 1.02], target: [0.11, -0.26, 0] },
    patella: { pos: [0.28, -0.44, 0.68], target: [0.1, -0.46, 0.04] },
    tibia: { pos: [0.38, -0.65, 0.98], target: [0.1, -0.66, 0] },
    fibula: { pos: [0.42, -0.65, 0.94], target: [0.1, -0.66, 0] },
    'foot-bones': { pos: [0.34, -0.78, 0.68], target: [0.1, -0.86, 0.03] },
    carpals: { pos: [0.1, 0.05, 0.65], target: [0, 0.03, 0] },
    metacarpals: { pos: [0.12, 0.22, 0.75], target: [0, 0.2, 0] },
    'proximal-phalanges': { pos: [0.12, 0.42, 0.8], target: [0, 0.4, 0] },
    'middle-phalanges': { pos: [0.12, 0.56, 0.76], target: [0, 0.54, 0] },
    'distal-phalanges': { pos: [0.12, 0.68, 0.72], target: [0, 0.66, 0] }
};

export class AnatomyExplorer3D {
    constructor({ canvas, calloutEl, calloutNameEl, calloutLatinEl, onBoneSelected }) {
        this.canvas = canvas;
        this.calloutEl = calloutEl;
        this.calloutNameEl = calloutNameEl;
        this.calloutLatinEl = calloutLatinEl;
        this.onBoneSelected = onBoneSelected;

        this.modelType = 'body'; // 'body' | 'hand'
        this.selectedBoneId = 'skull';
        this.boneMetaById = new Map();
        this.xray = false;
        this.initialized = false;
        this.animFrameId = null;
        this.active = false;

        this.cameraTransition = null;
        this.raycaster = new THREE.Raycaster();
        this.pointer = new THREE.Vector2();
        this.pointerDownPos = { x: 0, y: 0 };
    }

    init() {
        if (this.initialized) return;
        this.initialized = true;

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x040b17);

        const rect = this.canvas.parentElement.getBoundingClientRect();
        const width = Math.max(rect.width, 320);
        const height = Math.max(rect.height, 320);

        this.camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 30);
        this.camera.position.set(...CAMERA_PRESETS.full.pos);

        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance'
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.setSize(width, height, false);
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.15;

        this.controls = new OrbitControls(this.camera, this.canvas);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.07;
        this.controls.minDistance = 0.38;
        this.controls.maxDistance = 5.5;
        this.controls.target.set(...CAMERA_PRESETS.full.target);

        this._setupLightingAndEnvironment();
        this._buildModels();
        this._bindEvents();
        this.resize();
    }

    _setupLightingAndEnvironment() {
        const ambient = new THREE.AmbientLight(0xb8dcff, 0.72);
        this.scene.add(ambient);

        const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
        keyLight.position.set(2.2, 3.0, 2.6);
        this.scene.add(keyLight);

        const rimCyan = new THREE.DirectionalLight(0x00e5ff, 0.85);
        rimCyan.position.set(-2.5, 1.2, -1.8);
        this.scene.add(rimCyan);

        const fillBlue = new THREE.DirectionalLight(0x3b82f6, 0.55);
        fillBlue.position.set(0.5, -2.0, 1.5);
        this.scene.add(fillBlue);

        // Subtle medical floor grid
        const grid = new THREE.GridHelper(3.4, 20, 0x0ea5e9, 0x0d223d);
        grid.position.y = -0.92;
        grid.material.opacity = 0.38;
        grid.material.transparent = true;
        this.scene.add(grid);
        this.floorGrid = grid;
    }

    _buildModels() {
        this.bodyModel = buildFullHumanSkeleton();
        this.handModel = buildStandaloneHandModel();
        this.handModel.root.visible = false;

        this.scene.add(this.bodyModel.root);
        this.scene.add(this.handModel.root);
        this._refreshVisuals();
    }

    _bindEvents() {
        this.canvas.addEventListener('pointerdown', (e) => {
            this.pointerDownPos = { x: e.clientX, y: e.clientY };
        });

        this.canvas.addEventListener('pointerup', (e) => {
            const dx = e.clientX - this.pointerDownPos.x;
            const dy = e.clientY - this.pointerDownPos.y;
            if (Math.hypot(dx, dy) > 6) return; // Ignore orbit drag
            this._handleCanvasClick(e);
        });

        this.canvas.addEventListener('pointermove', (e) => {
            const hit = this._raycastBone(e);
            this.canvas.style.cursor = hit ? 'pointer' : 'grab';
        });

        window.addEventListener('resize', () => {
            if (this.active) this.resize();
        });
    }

    _getCurrentModel() {
        return this.modelType === 'hand' ? this.handModel : this.bodyModel;
    }

    _raycastBone(event) {
        const rect = this.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        this.raycaster.setFromCamera(this.pointer, this.camera);
        const current = this._getCurrentModel();
        const intersects = this.raycaster.intersectObjects(current.root.children, true);
        for (const hit of intersects) {
            if (hit.object?.userData?.boneId) {
                return hit;
            }
        }
        return null;
    }

    _handleCanvasClick(event) {
        const hit = this._raycastBone(event);
        if (!hit) return;
        const boneId = hit.object.userData.boneId;
        this.selectBone(boneId, { focus: false });
        if (this.onBoneSelected) {
            this.onBoneSelected(boneId);
        }
    }

    setBoneMetadataList(bones) {
        this.boneMetaById.clear();
        bones.forEach((b) => this.boneMetaById.set(b.id, b));
        this._updateCallout();
    }

    setActive(active) {
        this.active = active;
        if (active) {
            this.init();
            this.resize();
            this._startLoop();
        } else {
            this._stopLoop();
        }
    }

    setModelType(type) {
        const nextType = type === 'hand' ? 'hand' : 'body';
        this.modelType = nextType;
        if (!this.initialized) return;

        this.bodyModel.root.visible = nextType === 'body';
        this.handModel.root.visible = nextType === 'hand';
        this.floorGrid.position.y = nextType === 'hand' ? -0.24 : -0.92;

        if (nextType === 'hand') {
            this.applyPreset('hand');
        } else {
            this.applyPreset('full');
        }
        this._refreshVisuals();
        this._updateCallout();
    }

    setXray(enabled) {
        this.xray = Boolean(enabled);
        if (this.initialized) this._refreshVisuals();
    }

    setAutoRotate(enabled) {
        if (!this.initialized) return;
        this.controls.autoRotate = Boolean(enabled);
        this.controls.autoRotateSpeed = 1.6;
    }

    zoomBy(factor) {
        if (!this.initialized) return;
        const offset = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
        const nextLen = THREE.MathUtils.clamp(offset.length() * factor, this.controls.minDistance, this.controls.maxDistance);
        offset.setLength(nextLen);
        this.camera.position.copy(this.controls.target).add(offset);
        this.controls.update();
    }

    applyPreset(presetName) {
        if (!this.initialized) return;
        const preset = CAMERA_PRESETS[presetName] || CAMERA_PRESETS.full;
        this._animateCameraTo(preset.pos, preset.target);
    }

    resetView() {
        this.applyPreset(this.modelType === 'hand' ? 'hand' : 'full');
    }

    selectBone(boneId, { focus = false } = {}) {
        this.selectedBoneId = boneId;
        if (!this.initialized) return;

        const isHandBone = ['carpals', 'metacarpals', 'proximal-phalanges', 'middle-phalanges', 'distal-phalanges'].includes(boneId);
        if (focus && isHandBone && this.modelType !== 'hand') {
            this.setModelType('hand');
        } else if (focus && !isHandBone && this.modelType !== 'body') {
            this.setModelType('body');
        }

        this._refreshVisuals();
        this._updateCallout();

        if (focus && BONE_FOCUS_MAP[boneId]) {
            const targetCfg = BONE_FOCUS_MAP[boneId];
            this._animateCameraTo(targetCfg.pos, targetCfg.target);
        }
    }

    _animateCameraTo(posArr, targetArr) {
        this.cameraTransition = {
            startPos: this.camera.position.clone(),
            endPos: new THREE.Vector3(...posArr),
            startTarget: this.controls.target.clone(),
            endTarget: new THREE.Vector3(...targetArr),
            progress: 0
        };
    }

    _refreshVisuals() {
        applySkeletonVisualState(this.bodyModel.materialsByBone, {
            selectedBoneId: this.selectedBoneId,
            xray: this.xray
        });
        applySkeletonVisualState(this.handModel.materialsByBone, {
            selectedBoneId: this.selectedBoneId,
            xray: this.xray
        });
    }

    _findSelectedBoneWorldCenter() {
        if (!this.selectedBoneId) return null;
        const current = this._getCurrentModel();
        const box = new THREE.Box3();
        let found = false;

        current.root.updateMatrixWorld(true);
        current.root.traverse((obj) => {
            if (obj.isMesh && obj.userData.boneId === this.selectedBoneId) {
                const meshBox = new THREE.Box3().setFromObject(obj);
                if (!found) {
                    box.copy(meshBox);
                    found = true;
                } else {
                    box.union(meshBox);
                }
            }
        });

        if (!found) return null;
        const center = new THREE.Vector3();
        box.getCenter(center);
        return center;
    }

    _updateCallout() {
        if (!this.calloutEl || !this.initialized) return;
        const meta = this.boneMetaById.get(this.selectedBoneId);
        const center = this._findSelectedBoneWorldCenter();

        if (!meta || !center || !this.active) {
            this.calloutEl.classList.add('hidden');
            return;
        }

        const projected = center.clone().project(this.camera);
        if (projected.z > 1) {
            this.calloutEl.classList.add('hidden');
            return;
        }

        const rect = this.canvas.getBoundingClientRect();
        const x = (projected.x * 0.5 + 0.5) * rect.width;
        const y = (-projected.y * 0.5 + 0.5) * rect.height;

        if (x < 0 || x > rect.width || y < 0 || y > rect.height) {
            this.calloutEl.classList.add('hidden');
            return;
        }

        this.calloutNameEl.textContent = meta.name;
        this.calloutLatinEl.textContent = meta.scientificName;
        this.calloutEl.style.left = `${x.toFixed(1)}px`;
        this.calloutEl.style.top = `${y.toFixed(1)}px`;
        this.calloutEl.classList.remove('hidden');
    }

    resize() {
        if (!this.initialized) return;
        const parent = this.canvas.parentElement;
        const width = Math.max(parent.clientWidth, 280);
        const height = Math.max(parent.clientHeight, 280);

        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height, false);
    }

    _startLoop() {
        if (this.animFrameId !== null) return;
        const tick = () => {
            this.animFrameId = requestAnimationFrame(tick);
            if (this.cameraTransition) {
                this.cameraTransition.progress = Math.min(1, this.cameraTransition.progress + 0.075);
                const ease = 1 - Math.pow(1 - this.cameraTransition.progress, 3);
                this.camera.position.lerpVectors(
                    this.cameraTransition.startPos,
                    this.cameraTransition.endPos,
                    ease
                );
                this.controls.target.lerpVectors(
                    this.cameraTransition.startTarget,
                    this.cameraTransition.endTarget,
                    ease
                );
                if (this.cameraTransition.progress >= 1) {
                    this.cameraTransition = null;
                }
            }
            this.controls.update();
            this.renderer.render(this.scene, this.camera);
            this._updateCallout();
        };
        tick();
    }

    _stopLoop() {
        if (this.animFrameId !== null) {
            cancelAnimationFrame(this.animFrameId);
            this.animFrameId = null;
        }
    }
}
