# Yoga Pose AI

An AI-powered yoga training app that runs entirely in the browser. It uses your webcam to detect body keypoints in real time, overlays a live skeleton tracker on your video feed, and scores how closely you match each target yoga pose.

![Yoga Pose AI — desktop dashboard with pose journey, instructions, and live camera feed](https://github.com/user-attachments/assets/4af03b83-97e4-46c4-80ef-35bb968ee053)

---

## Features

### Real-time pose tracking
- Live webcam feed with a mirrored, selfie-style view
- MoveNet Thunder detects **17 body keypoints** (shoulders, elbows, hips, knees, ankles, etc.)
- Skeleton overlay drawn on a canvas aligned with the video
- Overlay turns **green** when pose confidence exceeds **80%**
- Audio feedback plays while you hold a correct pose

### Seven guided yoga poses
| Pose | Description |
|------|-------------|
| Tree | Single-leg balance |
| Chair | Squat-style leg strengthener |
| Cobra | Backbend from the floor |
| Warrior | Warrior III balance |
| Dog | Downward-facing dog |
| Shoulderstand | Inverted shoulder balance |
| Triangle | Standing side stretch |

Each pose includes a reference image, step-by-step instructions, and optional **text-to-speech** narration.

### Unified training dashboard
- **Pose Journey** — compact list with mini thumbnails, progress bar, and completion badges
- **Reference panel** — large pose image for the active pose
- **Instructions panel** — numbered bullet flow (“do this, then this…”)
- **Live video panel** — camera feed, confidence bar, pose name, and hold timer

### Training & scoring
- **Start** training for a configurable duration (5 / 10 / 15 / 20 / 30 seconds per pose)
- Confidence sampled every 100 ms during training
- Final score computed from average confidence (0–10 scale)
- **Auto-progress** moves to the next pose after training completes
- Manual **Next** button and 3-second transition screen between poses
- Session completion screen when all 7 poses are done

### Responsive layout
- **Desktop** — three-column layout: pose sidebar | instructions | camera
- **Mobile** — stacked layout with collapsible pose journey panel
- Layout switches with a single mounted camera instance so skeleton tracking stays accurate on all screen sizes

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| **UI framework** | React 18, TypeScript |
| **Build tool** | Vite 6 (SWC React plugin) |
| **Styling** | Tailwind CSS 3, tailwindcss-animate |
| **Components** | shadcn/ui (Radix UI primitives) |
| **Icons** | Lucide React |
| **Routing** | React Router DOM 7 |
| **State / data** | TanStack React Query |
| **Webcam** | react-webcam |
| **Pose detection** | [@tensorflow-models/pose-detection](https://www.npmjs.com/package/@tensorflow-models/pose-detection) — MoveNet Thunder (single-pose) |
| **ML runtime** | TensorFlow.js 4 (WebGL backend) |
| **Pose classifier** | Custom TensorFlow.js Layers model (hosted on IBM Cloud Object Storage) |
| **Audio** | Web Audio API (hold confirmation loop) |
| **Speech** | Web Speech API (instruction narration) |

---

## How It Works

### 1. Pose detection (MoveNet)

On load, the app initializes TensorFlow.js with the **WebGL backend** and creates a MoveNet Thunder detector. Each animation frame:

1. Captures the current video frame
2. Runs `detector.estimatePoses(video)` to get 17 keypoints with confidence scores
3. Filters keypoints below a 0.3 visibility threshold

### 2. Pose classification

Keypoint coordinates are normalized into a fixed embedding:

1. Center landmarks on the hip midpoint
2. Scale by torso size (hip-to-shoulder distance)
3. Flatten to a **34-dimensional** input vector

A pre-trained classifier predicts the probability of each yoga pose class. The app reads the softmax output for the **currently selected pose** and converts it to a **0–100% confidence** score.

### 3. Skeleton overlay

Keypoints are drawn on a `<canvas>` stacked above the `<video>` element:

- Canvas resolution matches the video stream (typically 1280×720)
- Both elements use `object-cover` CSS so they scale identically
- A horizontal mirror transform aligns the skeleton with the mirrored webcam view
- Bones: 3 px lines · Joints: 5 px dots with a subtle outline
- Color: white (tracking) → green (`rgb(34, 197, 94)`) when confidence > 80%

### 4. Training loop

When training starts:

- A countdown timer runs for the selected duration
- Confidence values are sampled every 100 ms
- On completion, the average confidence becomes a score out of 10
- Completed poses are marked in the journey list
- Auto-progress (if enabled) advances to the next pose after a short delay

```
┌─────────────┐     ┌──────────────┐     ┌─────────────────┐
│   Webcam    │────▶│  MoveNet     │────▶│  17 keypoints   │
│   frame     │     │  Thunder     │     │  (x, y, score)  │
└─────────────┘     └──────────────┘     └────────┬────────┘
                                                    │
                    ┌──────────────┐                │
                    │  Normalize   │◀───────────────┘
                    │  landmarks   │
                    └──────┬───────┘
                           │
                    ┌──────▼───────┐     ┌─────────────────┐
                    │  Classifier  │────▶│  Confidence %   │
                    │  (softmax)   │     │  + skeleton UI  │
                    └──────────────┘     └─────────────────┘
```

---

## Project Structure

```
src/
├── App.tsx                      # Routes — main app at /
├── main.tsx                     # React entry point
├── index.css                    # Tailwind base + global styles
│
├── lib/
│   ├── poseDetection.ts         # MoveNet setup, landmark embedding, classifyPose()
│   └── utils.ts                 # cn() helper for Tailwind class merging
│
├── pages/
│   ├── Start.tsx                # Main dashboard — camera, AI loop, training UI
│   ├── PoseTraining.tsx         # Legacy standalone training page
│   ├── PoseSelection.tsx        # Legacy pose picker
│   └── Yoga.css                 # Page-level styles
│
├── components/
│   ├── DropDown/
│   │   └── PoseJourney.jsx      # Pose list with progress, thumbnails, badges
│   └── ui/                      # shadcn/ui component library
│
├── hooks/
│   └── use-mobile.tsx           # Responsive breakpoint hook (768 px)
│
└── utils/
    ├── data/index.jsx           # Pose instructions, keypoint map, skeleton connections
    ├── helper/index.jsx         # Canvas draw helpers (drawPoint, drawSegment)
    ├── pose_images/index.jsx    # Reference image imports per pose
    └── music/index.jsx          # Hold-confirmation audio asset
```

---

## Getting Started

### Prerequisites

- **Node.js** 18+ and npm
- A modern browser with **WebGL** support (Chrome, Edge, Firefox, Safari)
- A **webcam** and permission to use it

### Install & run

```sh
git clone https://github.com/samarthshukla6/Yolo_YogaSim.git
cd Yolo_YogaSim
npm install
npm run dev
```

Open [http://localhost:8080](http://localhost:8080) and allow camera access when prompted.

### Production build

```sh
npm run build    # Output to dist/
npm run preview  # Serve the production build locally
```

---

## Usage

1. **Allow camera access** when the browser prompts you.
2. Wait for **“Loading AI models…”** to finish (MoveNet + classifier download).
3. **Step into frame** — a white skeleton should appear on your body.
4. Select a pose from the **Journey** list on the left (or use the default **Tree** pose).
5. Read the numbered instructions in the center panel, or tap the speaker icon to hear them.
6. Match the reference image — the skeleton turns **green** and audio plays above 80% confidence.
7. Click **Start** to begin a timed training session.
8. Toggle **Auto** to automatically advance through all seven poses, or use **Next** manually.

### Tips for best results

- Stand far enough back so your full body is visible
- Use good, even lighting
- Face the camera directly
- Close other apps that may be using the webcam
- Keep one browser tab active — detection runs on `requestAnimationFrame`

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server on port **8080** |
| `npm run build` | Type-check and build for production |
| `npm run build:dev` | Production build in development mode |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run ESLint |

---

## Browser & Performance Notes

- **WebGL is required** — TensorFlow.js runs inference on the GPU via the WebGL backend.
- The MoveNet Thunder model and pose classifier are downloaded on first load (~2.5 MB TF bundle + model weights). Subsequent visits use browser cache.
- Vite splits TensorFlow into a separate chunk (`tensorflow-*.js`) to keep the main bundle smaller.
- Camera resolution defaults to **1280×720** (ideal). Lower resolutions still work but may reduce keypoint accuracy.

---

## Classifier Model

The pose classifier is a TensorFlow.js Layers model hosted at:

```
https://models.s3.jp-tok.cloud-object-storage.appdomain.cloud/model.json
```

It classifies normalized landmark embeddings into eight classes:

| Class index | Pose |
|-------------|------|
| 0 | Chair |
| 1 | Cobra |
| 2 | Dog |
| 3 | No_Pose |
| 4 | Shoulderstand |
| 5 | Triangle |
| 6 | Tree |
| 7 | Warrior |

---

## License

MIT
