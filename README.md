# Yolo_YogaSim

AI-powered yoga pose trainer with real-time webcam feedback. Detects your body pose using MoveNet (TensorFlow.js) and classifies yoga poses with a trained model.

## Features

- Real-time pose detection via webcam
- 7 yoga poses: Tree, Chair, Cobra, Warrior, Dog, Shoulderstand, Triangle
- Skeleton overlay turns green when pose is correct
- Training mode with confidence scoring
- Auto-progress through pose sequences

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS, shadcn/ui
- **Pose Detection:** MoveNet Thunder (`@tensorflow-models/pose-detection`)
- **Classification:** TensorFlow.js Layers Model
- **GPU:** WebGPU with WebGL fallback

## Getting Started

```sh
git clone https://github.com/samarthshukla6/Yolo_YogaSim.git
cd Yolo_YogaSim
npm install
npm run dev
```

Open [http://localhost:8080](http://localhost:8080) in your browser. Allow camera access when prompted.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm run preview` | Preview production build |

## Project Structure

```
src/
├── lib/poseDetection.ts   # MoveNet + classifier utilities
├── pages/Start.tsx        # Main training page
├── components/            # UI components
└── utils/                 # Pose images, instructions, helpers
```

## License

MIT
