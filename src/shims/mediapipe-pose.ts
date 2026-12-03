// Vite/Rolldown bundling shim: @tensorflow-models/pose-detection statically imports { Pose } from '@mediapipe/pose',
// while this app runs MoveNet via TensorFlow.js.
export class Pose {
  setOptions(): void {}
  onResults(): void {}
  async initialize(): Promise<void> {}
  async send(): Promise<void> {}
  close(): void {}
  reset(): void {}
}
