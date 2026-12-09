import { fetchBoneById, fetchBones, fetchHealth } from './api.js';
import { AnatomyExplorer3D } from './anatomy-explorer.js';
import { ArAnatomyTracker } from './ar-tracker.js';

const state = {
    currentView: 'home', // 'home' | 'ar-body' | 'ar-hand' | 'anatomy-3d'
    boneFilter: 'core',
    boneQuery: '',
    selectedBoneId: 'skull',
    allBones: [],
    filteredBones: []
};

const el = {
    navBrand: document.getElementById('nav-brand-home'),
    navTabs: document.querySelectorAll('.nav-tab'),
    backendPill: document.getElementById('backend-status-pill'),
    backendText: document.getElementById('backend-status-text'),
    cameraPill: document.getElementById('camera-status-pill'),
    cameraText: document.getElementById('camera-status-text'),

    viewHome: document.getElementById('view-home'),
    viewWorkspace: document.getElementById('view-workspace'),
    stageAr: document.getElementById('stage-ar'),
    stage3d: document.getElementById('stage-3d'),

    btnHomeStartScan: document.getElementById('btn-home-start-scan'),
    btnHomeHandScan: document.getElementById('btn-home-hand-scan'),
    btnHome3d: document.getElementById('btn-home-3d'),

    // AR controls
    btnStartCam: document.getElementById('btn-start-camera'),
    btnStopCam: document.getElementById('btn-stop-camera'),
    btnStandbyStart: document.getElementById('btn-standby-start'),
    btnRetryCam: document.getElementById('btn-retry-camera'),
    cameraSelect: document.getElementById('camera-select'),
    trackModeBtns: document.querySelectorAll('[data-track-mode]'),
    toggleMirror: document.getElementById('toggle-mirror'),
    toggle3dOverlay: document.getElementById('toggle-3d-overlay'),
    toggle2dLandmarks: document.getElementById('toggle-2d-landmarks'),
    arOpacity: document.getElementById('ar-opacity'),

    cameraErrorBanner: document.getElementById('camera-error-banner'),
    cameraErrorTitle: document.getElementById('camera-error-title'),
    cameraErrorMessage: document.getElementById('camera-error-message'),
    modelStatusBanner: document.getElementById('model-status-banner'),
    modelStatusMessage: document.getElementById('model-status-message'),

    arStandby: document.getElementById('ar-standby'),
    arHud: document.getElementById('ar-hud'),
    hudModeBadge: document.getElementById('hud-mode-badge'),
    hudFps: document.getElementById('hud-fps'),
    hudPoseCount: document.getElementById('hud-pose-count'),
    hudHandCount: document.getElementById('hud-hand-count'),
    hudAlignment: document.getElementById('hud-alignment-status'),
    arBonePill: document.getElementById('ar-bone-pill'),
    arBonePillName: document.getElementById('ar-bone-pill-name'),

    handTelemetryCard: document.getElementById('hand-telemetry-card'),
    handDetectedSummary: document.getElementById('hand-detected-summary'),
    handBoneChips: document.querySelectorAll('.hand-bone-chips .chip-btn'),
    fingerThumb: document.getElementById('finger-thumb'),
    fingerIndex: document.getElementById('finger-index'),
    fingerMiddle: document.getElementById('finger-middle'),
    fingerRing: document.getElementById('finger-ring'),
    fingerPinky: document.getElementById('finger-pinky'),

    // 3D Anatomy controls
    modelTypeBtns: document.querySelectorAll('[data-model-type]'),
    btn3dZoomIn: document.getElementById('btn-3d-zoom-in'),
    btn3dZoomOut: document.getElementById('btn-3d-zoom-out'),
    btn3dReset: document.getElementById('btn-3d-reset'),
    toggle3dAutoRotate: document.getElementById('toggle-3d-autorotate'),
    toggle3dXray: document.getElementById('toggle-3d-xray'),
    presetBtns: document.querySelectorAll('.preset-btn'),

    // Information Panel
    boneCountBadge: document.getElementById('bone-count-badge'),
    boneFilterBtns: document.querySelectorAll('[data-bone-filter]'),
    boneSearch: document.getElementById('bone-search'),
    boneList: document.getElementById('bone-list'),
    detailRegion: document.getElementById('detail-region'),
    detailName: document.getElementById('detail-name'),
    detailLatin: document.getElementById('detail-latin'),
    detailCount: document.getElementById('detail-count'),
    detailSize: document.getElementById('detail-size'),
    detailLandmarks: document.getElementById('detail-landmarks'),
    detailSummary: document.getElementById('detail-summary'),
    detailRole: document.getElementById('detail-role'),
    detailArticulations: document.getElementById('detail-articulations'),
    detailClinical: document.getElementById('detail-clinical-fact'),
    btnFocusBone: document.getElementById('btn-focus-bone')
};

const explorer3D = new AnatomyExplorer3D({
    canvas: document.getElementById('anatomy-3d-canvas'),
    calloutEl: document.getElementById('bone-3d-callout'),
    calloutNameEl: document.getElementById('callout-bone-name'),
    calloutLatinEl: document.getElementById('callout-bone-latin'),
    onBoneSelected: (boneId) => selectBone(boneId, { focus3D: false })
});

const arTracker = new ArAnatomyTracker({
    videoEl: document.getElementById('webcam-video'),
    threeCanvas: document.getElementById('ar-three-canvas'),
    debugCanvas: document.getElementById('ar-debug-canvas'),
    onStatusChange: handleCameraStatus,
    onError: showCameraError,
    onModelLoading: handleModelLoading,
    onTelemetry: handleTelemetry
});

function handleCameraStatus(status, text) {
    el.cameraText.textContent = text;
    el.cameraPill.classList.remove('status-pill-muted', 'status-pill-active', 'status-pill-error');

    if (status === 'active') {
        el.cameraPill.classList.add('status-pill-active');
        el.btnStartCam.disabled = true;
        el.btnStopCam.disabled = false;
        el.cameraSelect.disabled = false;
        el.arStandby.classList.add('hidden');
        el.arHud.classList.remove('hidden');
        el.cameraErrorBanner.classList.add('hidden');
        populateCameraDevices();
    } else if (status === 'error') {
        el.cameraPill.classList.add('status-pill-error');
        el.btnStartCam.disabled = false;
        el.btnStopCam.disabled = true;
        el.arStandby.classList.remove('hidden');
        el.arHud.classList.add('hidden');
    } else if (status === 'starting') {
        el.cameraPill.classList.add('status-pill-active');
        el.btnStartCam.disabled = true;
        el.cameraErrorBanner.classList.add('hidden');
    } else {
        el.cameraPill.classList.add('status-pill-muted');
        el.btnStartCam.disabled = false;
        el.btnStopCam.disabled = true;
        el.arStandby.classList.remove('hidden');
        el.arHud.classList.add('hidden');
    }
}

function showCameraError(title, message) {
    el.cameraErrorTitle.textContent = title;
    el.cameraErrorMessage.textContent = message;
    el.cameraErrorBanner.classList.remove('hidden');
}

function handleModelLoading(isLoading, message) {
    if (isLoading) {
        el.modelStatusMessage.textContent = message;
        el.modelStatusBanner.classList.remove('hidden');
    } else {
        el.modelStatusBanner.classList.add('hidden');
    }
}

function handleTelemetry(data) {
    el.hudFps.textContent = `${data.fps} FPS`;
    el.hudPoseCount.textContent = `Pose: ${data.poseCount}/33`;
    el.hudHandCount.textContent = `Hands: ${data.handsCount}`;
    el.hudAlignment.textContent = data.alignmentText;

    if (data.handsCount > 0) {
        const label = data.handedness.join(' + ');
        el.handDetectedSummary.textContent = `Detected ${data.handsCount} hand(s): ${label} (21 landmarks/hand)`;
    } else {
        el.handDetectedSummary.textContent = 'Show one or both hands 30–60 cm from the webcam';
    }

    if (data.fingerStates) {
        el.fingerThumb.textContent = data.fingerStates.thumb;
        el.fingerIndex.textContent = data.fingerStates.index;
        el.fingerMiddle.textContent = data.fingerStates.middle;
        el.fingerRing.textContent = data.fingerStates.ring;
        el.fingerPinky.textContent = data.fingerStates.pinky;
    } else {
        el.fingerThumb.textContent = '—';
        el.fingerIndex.textContent = '—';
        el.fingerMiddle.textContent = '—';
        el.fingerRing.textContent = '—';
        el.fingerPinky.textContent = '—';
    }
}

async function populateCameraDevices() {
    const cams = await arTracker.listCameras();
    if (!cams.length) return;
    const prev = el.cameraSelect.value;
    el.cameraSelect.innerHTML = '';
    cams.forEach((cam, idx) => {
        const opt = document.createElement('option');
        opt.value = cam.deviceId;
        opt.textContent = cam.label || `Camera ${idx + 1}`;
        el.cameraSelect.appendChild(opt);
    });
    if (prev && cams.some((c) => c.deviceId === prev)) {
        el.cameraSelect.value = prev;
    }
}

function switchView(viewName) {
    state.currentView = viewName;

    el.navTabs.forEach((tab) => {
        tab.classList.toggle('active', tab.dataset.nav === viewName);
    });

    if (viewName === 'home') {
        el.viewHome.classList.remove('hidden');
        el.viewWorkspace.classList.add('hidden');
        explorer3D.setActive(false);
        return;
    }

    el.viewHome.classList.add('hidden');
    el.viewWorkspace.classList.remove('hidden');

    if (viewName === 'anatomy-3d') {
        el.stageAr.classList.add('hidden');
        el.stage3d.classList.remove('hidden');
        explorer3D.setActive(true);
        explorer3D.selectBone(state.selectedBoneId, { focus: false });
    } else {
        el.stage3d.classList.add('hidden');
        el.stageAr.classList.remove('hidden');
        explorer3D.setActive(false);

        const mode = viewName === 'ar-hand' ? 'hand' : 'body';
        setTrackMode(mode);
        if (viewName === 'ar-hand') {
            setBoneFilter('hand');
            if (!['carpals', 'metacarpals', 'proximal-phalanges', 'middle-phalanges', 'distal-phalanges'].includes(state.selectedBoneId)) {
                selectBone('carpals');
            }
        } else {
            setBoneFilter('core');
        }
        requestAnimationFrame(() => arTracker.resizeCanvases());
    }
}

function setTrackMode(mode) {
    arTracker.setTrackMode(mode);
    el.trackModeBtns.forEach((b) => {
        b.classList.toggle('active', b.dataset.trackMode === mode);
    });

    const badgeMap = {
        body: 'BODY SCAN',
        hand: 'HAND SCAN',
        both: 'BODY + HAND'
    };
    el.hudModeBadge.textContent = badgeMap[mode] || 'BODY SCAN';
    el.handTelemetryCard.classList.toggle('hidden', mode === 'body');
}

function setBoneFilter(filter) {
    state.boneFilter = filter;
    el.boneFilterBtns.forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.boneFilter === filter);
    });
    renderBoneList();
}

function renderBoneList() {
    const query = state.boneQuery.trim().toLowerCase();
    state.filteredBones = state.allBones.filter((bone) => {
        const matchesCat = state.boneFilter === 'all' || bone.category === state.boneFilter;
        const matchesQuery = !query
            || bone.name.toLowerCase().includes(query)
            || bone.scientificName.toLowerCase().includes(query)
            || bone.region.toLowerCase().includes(query);
        return matchesCat && matchesQuery;
    });

    el.boneList.innerHTML = '';
    if (!state.filteredBones.length) {
        el.boneList.innerHTML = '<div class="muted-text" style="grid-column: 1/-1; padding: 8px;">No matching bones found.</div>';
        return;
    }

    state.filteredBones.forEach((bone) => {
        const btn = document.createElement('button');
        btn.className = `bone-chip ${bone.id === state.selectedBoneId ? 'active' : ''}`;
        btn.type = 'button';
        btn.setAttribute('role', 'option');
        btn.setAttribute('aria-selected', String(bone.id === state.selectedBoneId));
        btn.innerHTML = `
            <span class="bone-chip-name">${bone.name}</span>
            <span class="bone-chip-region">${bone.region}</span>
        `;
        btn.addEventListener('click', () => selectBone(bone.id, { focus3D: false }));
        el.boneList.appendChild(btn);
    });
}

async function selectBone(boneId, { focus3D = false } = {}) {
    state.selectedBoneId = boneId;
    renderBoneList();

    el.handBoneChips.forEach((c) => {
        c.classList.toggle('active', c.dataset.boneId === boneId);
    });

    let bone = state.allBones.find((b) => b.id === boneId);
    if (!bone) {
        try {
            bone = await fetchBoneById(boneId);
        } catch {
            return;
        }
    }

    // Update Information Panel Detail Card
    el.detailRegion.textContent = bone.region;
    el.detailName.textContent = bone.name;
    el.detailLatin.textContent = bone.scientificName;
    el.detailCount.textContent = String(bone.count);
    el.detailSize.textContent = bone.averageSize;
    el.detailLandmarks.textContent = `${bone.mediaPipeLandmarks?.length || 0} pts`;
    el.detailSummary.textContent = bone.summary;
    el.detailRole.textContent = bone.physiologicalRole;
    el.detailClinical.textContent = bone.clinicalFact;

    el.detailArticulations.innerHTML = '';
    (bone.articulations || []).forEach((art) => {
        const tag = document.createElement('span');
        tag.className = 'articulation-tag';
        tag.textContent = art;
        el.detailArticulations.appendChild(tag);
    });

    // Sync highlight with 3D Anatomy & AR Overlay
    explorer3D.selectBone(boneId, { focus: focus3D });
    arTracker.setSelectedBoneId(boneId);
    el.arBonePill.classList.remove('hidden');
    el.arBonePillName.textContent = bone.name;

    // Sync 3D Model Type buttons if focused on a hand bone
    const isHandBone = bone.category === 'hand';
    if (focus3D) {
        el.modelTypeBtns.forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.modelType === (isHandBone ? 'hand' : 'body'));
        });
    }
}

function bindEvents() {
    el.navBrand.addEventListener('click', () => switchView('home'));
    el.navTabs.forEach((tab) => {
        tab.addEventListener('click', () => switchView(tab.dataset.nav));
    });

    el.btnHomeStartScan.addEventListener('click', () => {
        switchView('ar-body');
        arTracker.start(el.cameraSelect.value);
    });

    el.btnHomeHandScan.addEventListener('click', () => {
        switchView('ar-hand');
        arTracker.start(el.cameraSelect.value);
    });

    el.btnHome3d.addEventListener('click', () => switchView('anatomy-3d'));

    // AR Camera Controls
    el.btnStartCam.addEventListener('click', () => arTracker.start(el.cameraSelect.value));
    el.btnStandbyStart.addEventListener('click', () => arTracker.start(el.cameraSelect.value));
    el.btnRetryCam.addEventListener('click', () => arTracker.start(el.cameraSelect.value));
    el.btnStopCam.addEventListener('click', () => arTracker.stop());
    el.cameraSelect.addEventListener('change', () => {
        if (arTracker.running) {
            arTracker.start(el.cameraSelect.value);
        }
    });

    el.trackModeBtns.forEach((btn) => {
        btn.addEventListener('click', () => setTrackMode(btn.dataset.trackMode));
    });

    el.toggleMirror.addEventListener('change', (e) => arTracker.setMirror(e.target.checked));
    el.toggle3dOverlay.addEventListener('change', (e) => arTracker.setShow3D(e.target.checked));
    el.toggle2dLandmarks.addEventListener('change', (e) => arTracker.setShow2D(e.target.checked));
    el.arOpacity.addEventListener('input', (e) => arTracker.setOpacity(e.target.value));

    el.handBoneChips.forEach((chip) => {
        chip.addEventListener('click', () => selectBone(chip.dataset.boneId));
    });

    // 3D Anatomy Controls
    el.modelTypeBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            const type = btn.dataset.modelType;
            el.modelTypeBtns.forEach((b) => b.classList.toggle('active', b === btn));
            explorer3D.setModelType(type);
            if (type === 'hand') {
                setBoneFilter('hand');
                selectBone('carpals');
            } else {
                setBoneFilter('core');
                selectBone('skull');
            }
        });
    });

    el.btn3dZoomIn.addEventListener('click', () => explorer3D.zoomBy(0.8));
    el.btn3dZoomOut.addEventListener('click', () => explorer3D.zoomBy(1.25));
    el.btn3dReset.addEventListener('click', () => explorer3D.resetView());
    el.toggle3dAutoRotate.addEventListener('change', (e) => explorer3D.setAutoRotate(e.target.checked));
    el.toggle3dXray.addEventListener('change', (e) => explorer3D.setXray(e.target.checked));

    el.presetBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            el.presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
            explorer3D.applyPreset(btn.dataset.preset);
        });
    });

    // Information Panel Controls
    el.boneFilterBtns.forEach((btn) => {
        btn.addEventListener('click', () => setBoneFilter(btn.dataset.boneFilter));
    });
    el.boneSearch.addEventListener('input', (e) => {
        state.boneQuery = e.target.value;
        renderBoneList();
    });
    el.btnFocusBone.addEventListener('click', () => {
        switchView('anatomy-3d');
        selectBone(state.selectedBoneId, { focus3D: true });
    });
}

async function bootstrap() {
    bindEvents();

    const health = await fetchHealth();
    if (health.status === 'UP') {
        el.backendText.textContent = `Spring Boot API Ready`;
        el.backendPill.classList.remove('status-pill-error');
    } else {
        el.backendText.textContent = 'API Offline';
        el.backendPill.classList.add('status-pill-error');
    }

    try {
        state.allBones = await fetchBones();
        el.boneCountBadge.textContent = `${state.allBones.length} Structures`;
        explorer3D.setBoneMetadataList(state.allBones);
        renderBoneList();
        await selectBone('skull');
    } catch (err) {
        console.error('Failed to load anatomy catalog:', err);
        el.boneList.innerHTML = '<div class="muted-text">Could not load anatomy catalog from backend.</div>';
    }
}

bootstrap();
