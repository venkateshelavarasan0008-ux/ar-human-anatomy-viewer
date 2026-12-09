# AR Human Anatomy Viewer

**Student Name:** VENKATESH  
**Register Number:** 505  
**Project Type:** College Mini Project  

An interactive Augmented Reality (AR) Human Anatomy Viewer web application built for **GitHub Pages** using **HTML5**, **CSS3**, **JavaScript (ES Modules)**, **MediaPipe Pose Landmarker**, **MediaPipe Hand Landmarker**, and **Three.js**.

> **Important Technical Note:** A standard webcam cannot see real bones inside the human body. This application uses MediaPipe computer vision landmarks to align an **estimated educational 3D skeleton model** over your detected body and hand movements—distinct from clinical X-ray or MRI imaging.

---

## Features

1. **Home Page** — Project overview, student details (**VENKATESH · Reg No: 505**), and quick launch buttons (**Start Scanning**, **Hand Scanning**, **Full Body Scanning**).
2. **Live Camera Scanning** — Real-time WebRTC webcam feed with **Start Camera**, **Stop Camera**, device selector, mirror toggle, status pill, and permission/hardware error handling.
3. **Hand Anatomy Scanning** — Uses **MediaPipe Hand Landmarker** (21 landmarks per hand) to align a 3D hand skeleton (**Carpals**, **Metacarpals**, **Proximal Phalanges**, **Middle Phalanges**, **Distal Phalanges**) with live finger posture telemetry and interactive 3D zoom/rotate controls.
4. **Full Body Anatomy Scanning** — Uses **MediaPipe Pose Landmarker** (33 landmarks) to track head, shoulders, arms, elbows, wrists, hips, knees, and ankles, aligning a 3D educational human skeleton overlay in real time.
5. **3D Skeleton Viewer** — Interactive **Three.js** human and hand skeleton models with 360° rotation, zoom in/out, reset view, X-ray mode, bone selection, and detailed osteology cards for **Skull, Spine, Rib Cage, Clavicle, Scapula, Humerus, Radius, Ulna, Pelvis, Femur, Patella, Tibia, and Fibula**.
6. **About Project** — Complete project objective, architecture, and technical notes.

---

## GitHub Pages File Structure

```text
├── index.html                  # Root entry page (GitHub Pages compatible)
├── style.css                   # Dark medical UI stylesheet
├── script.js                   # Application controller & view routing
├── .nojekyll                   # Disables Jekyll processing on GitHub Pages
├── .github/workflows/deploy.yml# Automatic GitHub Actions deployment
└── assets/
    ├── anatomy-data.js         # Curated bone & hand osteology dataset
    ├── skeleton-builder.js     # Procedural Three.js 3D skeleton & hand meshes
    ├── anatomy-explorer.js     # Interactive 3D Skeleton Viewer (OrbitControls)
    └── ar-tracker.js           # Webcam + MediaPipe Pose & Hand AR alignment
```

---

## Step-by-Step VS Code Instructions

1. Open **Visual Studio Code**.
2. Click **File → Open Folder...** and select the project folder (`ar-human-anatomy-viewer` / `newproject`).
3. To test locally before uploading:
   - Install the **Live Server** extension by Ritwick Dey in VS Code (or use Python/Node static server).
   - Right-click `index.html` and choose **Open with Live Server** (opens `http://127.0.0.1:5500/index.html`).
   - *(Note: Webcam access requires `localhost`, `127.0.0.1`, or `https://`.)*

---

## Step-by-Step GitHub Upload Instructions

1. Create a new public repository on GitHub named:
   `ar-human-anatomy-viewer`
2. Open the **Terminal** in VS Code (`Ctrl + ~`) inside the project folder and run:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: AR Human Anatomy Viewer (Venkatesh - 505)"
   git branch -M main
   git remote add origin https://github.com/YOUR-GITHUB-USERNAME/ar-human-anatomy-viewer.git
   git push -u origin main
   ```

---

## Step-by-Step GitHub Pages Deployment Instructions

1. Open your repository on GitHub: `https://github.com/YOUR-GITHUB-USERNAME/ar-human-anatomy-viewer`
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Because `.github/workflows/deploy.yml` is already included in the repository, every push to `main` automatically deploys your website.
5. Wait ~1 minute for the **Actions** tab workflow to show a green checkmark.
6. Your live website will be available at:
   ```text
   https://YOUR-GITHUB-USERNAME.github.io/ar-human-anatomy-viewer/
   ```
7. Open the HTTPS URL on desktop or mobile, click **Start Scanning**, and allow camera permission when prompted.
