import * as tf from '@tensorflow/tfjs';
import * as poseDetection from '@tensorflow-models/pose-detection';
import { useCallback, useEffect, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import type { PostureState, StudentInfo } from '../types/health';
import {
  analyzeFrontPose,
  analyzeSidePose,
  drawPoseOnCanvas,
} from '../utils/postureAnalysis';

interface Step4PostureProps {
  student: StudentInfo;
  posture: PostureState;
  onChange: (updated: PostureState) => void;
  onPrev: () => void;
  onNext: () => void;
}

export default function Step4Posture({
  student,
  posture,
  onChange,
  onPrev,
  onNext,
}: Step4PostureProps) {
  const webcamRef = useRef<Webcam>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const detectorRef = useRef<poseDetection.PoseDetector | null>(null);
  const rafRef = useRef<number | null>(null);
  const latestKeypointsRef = useRef<poseDetection.Keypoint[] | null>(null);

  const [cameraOn, setCameraOn] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [modelStatus, setModelStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [cameraError, setCameraError] = useState<string>('');
  const [captureWarning, setCaptureWarning] = useState<string>('');
  const [mode, setMode] = useState<'front' | 'side'>('front');
  const [timerSec, setTimerSec] = useState<number>(3);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [poseDetected, setPoseDetected] = useState(false);

  // TensorFlow.js MoveNet 포즈 감지기 초기화
  const initDetector = useCallback(async () => {
    if (detectorRef.current) {
      return detectorRef.current;
    }
    try {
      await tf.ready();
      const detector = await poseDetection.createDetector(poseDetection.SupportedModels.MoveNet, {
        modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING,
      });
      detectorRef.current = detector;
      setModelStatus('ready');
      return detector;
    } catch (err) {
      console.error('MoveNet load error:', err);
      setModelStatus('error');
      setCameraError(
        'AI 자세 분석 모델을 불러오지 못했어요. 인터넷 연결을 확인하거나 [건너뛰기] 버튼을 눌러 주세요!'
      );
      return null;
    }
  }, []);

  // 실시간 웹캠 프레임 포즈 감지 루프
  useEffect(() => {
    if (!cameraOn || !cameraReady) return;
    let active = true;

    const runLoop = async () => {
      if (!active) return;
      const video = webcamRef.current?.video;
      const canvas = overlayCanvasRef.current;
      const detector = detectorRef.current;

      if (video && canvas && video.readyState >= 2) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth || 640;
          canvas.height = video.videoHeight || 480;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          if (detector) {
            try {
              const poses = await detector.estimatePoses(video, { flipHorizontal: false });
              if (poses.length > 0 && poses[0].keypoints.length > 0) {
                latestKeypointsRef.current = poses[0].keypoints;
                drawPoseOnCanvas(ctx, poses[0].keypoints);
                setPoseDetected(true);
              } else {
                latestKeypointsRef.current = null;
                setPoseDetected(false);
              }
            } catch {
              // 단발성 프레임 오류 무시
            }
          }
        }
      }

      if (active) {
        rafRef.current = requestAnimationFrame(runLoop);
      }
    };

    rafRef.current = requestAnimationFrame(runLoop);

    return () => {
      active = false;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [cameraOn, cameraReady]);

  // 컴포넌트 언마운트 시 감지기 정리
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      detectorRef.current?.dispose();
      detectorRef.current = null;
    };
  }, []);

  const captureFrameAndAnalyze = useCallback(async () => {
    setCaptureWarning('');
    const video = webcamRef.current?.video;
    if (!video || video.readyState < 2) {
      setCaptureWarning('카메라 화면이 아직 준비되지 않았어요. 잠시 후 다시 눌러 주세요!');
      return;
    }

    let keypoints = latestKeypointsRef.current;
    if (!keypoints && detectorRef.current) {
      try {
        const poses = await detectorRef.current.estimatePoses(video, { flipHorizontal: false });
        keypoints = poses[0]?.keypoints ?? null;
      } catch {
        keypoints = null;
      }
    }

    if (!keypoints) {
      setCaptureWarning(
        '전신이 화면에 잘 보이지 않았어요! 카메라에서 조금 더 떨어져서 머리부터 골반까지 들어오게 다시 찍어 보자!'
      );
      return;
    }

    const snap = document.createElement('canvas');
    snap.width = video.videoWidth || 640;
    snap.height = video.videoHeight || 480;
    const ctx = snap.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, snap.width, snap.height);
    drawPoseOnCanvas(ctx, keypoints);
    const dataUrl = snap.toDataURL('image/png');

    if (mode === 'front') {
      const frontRes = analyzeFrontPose(keypoints, dataUrl);
      if (!frontRes) {
        setCaptureWarning(
          '정면의 어깨와 골반이 모두 보이도록 정면을 향해 서서 다시 촬영해 주세요!'
        );
        return;
      }
      onChange({ ...posture, skipped: false, front: frontRes });
      if (!posture.side) setMode('side');
    } else {
      const sideRes = analyzeSidePose(keypoints, dataUrl);
      if (!sideRes) {
        setCaptureWarning(
          '옆모습의 귀·어깨·골반이 모두 보이도록 옆으로 서서 다시 촬영해 주세요!'
        );
        return;
      }
      onChange({ ...posture, skipped: false, side: sideRes });
    }
  }, [mode, onChange, posture]);

  const handleTriggerCapture = () => {
    setCaptureWarning('');
    if (timerSec === 0) {
      void captureFrameAndAnalyze();
      return;
    }
    setCountdown(timerSec);
    let left = timerSec;
    const id = window.setInterval(() => {
      left -= 1;
      if (left > 0) {
        setCountdown(left);
      } else {
        window.clearInterval(id);
        setCountdown(null);
        void captureFrameAndAnalyze();
      }
    }, 1000);
  };

  const handleSkip = () => {
    setCameraOn(false);
    onChange({ ...posture, skipped: true });
    onNext();
  };

  const handleNext = () => {
    if (!posture.skipped && (!posture.front || !posture.side)) {
      setCaptureWarning(
        '정면과 옆모습을 모두 촬영하거나, 카메라가 없을 때는 [건너뛰기] 버튼을 눌러 주세요!'
      );
      return;
    }
    setCameraOn(false);
    onNext();
  };

  return (
    <section className="rounded-3xl border-2 border-emerald-200 bg-white p-6 sm:p-8 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-4 py-1.5 text-sm font-extrabold text-amber-900">
          <span>Step 4</span>
          <span>·</span>
          <span>AI 자세 촬영 및 분석</span>
        </div>
        <span className="rounded-full bg-emerald-100 px-3.5 py-1 text-sm font-extrabold text-emerald-900">
          👤 {student.grade}학년 {student.classNum}반 {student.name}
        </span>
      </div>

      <h2 className="text-2xl sm:text-3xl font-bold text-emerald-900 mb-2">
        📸 AI 카메라로 내 자세를 확인해 보자!
      </h2>
      <p className="text-base sm:text-lg text-slate-600 mb-5">
        <strong>정면</strong>과 <strong>옆모습</strong>을 찍으면 어깨 높이와 거북목 여부를 분석해 줘요.
      </p>

      {/* 촬영 가이드 안내 */}
      <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-4 mb-5 text-sm sm:text-base text-emerald-950 space-y-1">
        <p className="font-extrabold">📋 촬영 전 약속해요!</p>
        <p>• 카메라에서 <strong>2~3걸음 뒤로</strong> 물러나서 머리부터 골반(전신)이 다 나오게 서요.</p>
        <p>• <strong>정면</strong>: 두 발을 어깨너비로 벌리고 편하게 정면을 보아요.</p>
        <p>• <strong>옆모습</strong>: 왼쪽이나 오른쪽으로 돌아서 바르게 서요.</p>
      </div>

      {/* 정면 / 옆모습 탭 */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <button
          type="button"
          onClick={() => setMode('front')}
          className={`rounded-2xl border-2 py-3.5 px-4 text-base font-extrabold cursor-pointer transition ${
            mode === 'front'
              ? 'border-emerald-600 bg-emerald-600 text-white shadow'
              : 'border-emerald-200 bg-amber-50/60 text-slate-700 hover:bg-emerald-50'
          }`}
        >
          1️⃣ 정면 촬영 {posture.front ? '✅' : ''}
        </button>
        <button
          type="button"
          onClick={() => setMode('side')}
          className={`rounded-2xl border-2 py-3.5 px-4 text-base font-extrabold cursor-pointer transition ${
            mode === 'side'
              ? 'border-emerald-600 bg-emerald-600 text-white shadow'
              : 'border-emerald-200 bg-amber-50/60 text-slate-700 hover:bg-emerald-50'
          }`}
        >
          2️⃣ 옆모습 촬영 {posture.side ? '✅' : ''}
        </button>
      </div>

      {cameraError && (
        <div
          role="alert"
          className="mb-4 rounded-2xl border-2 border-rose-300 bg-rose-50 p-4 text-sm font-bold text-rose-800"
        >
          {cameraError}
        </div>
      )}

      {/* 웹캠 + 가이드라인 오버레이 + MoveNet 스켈레톤 캔버스 */}
      <div className="relative mx-auto w-full max-w-2xl aspect-[4/3] rounded-3xl overflow-hidden bg-slate-900 border-4 border-emerald-300 shadow-inner">
        {cameraOn ? (
          <>
            <Webcam
              ref={webcamRef}
              audio={false}
              disablePictureInPicture
              forceScreenshotSourceSize={false}
              imageSmoothing
              mirrored={false}
              screenshotFormat="image/png"
              screenshotQuality={0.92}
              videoConstraints={{ facingMode: 'user', width: 1280, height: 720 }}
              onUserMedia={() => {
                setCameraReady(true);
                setCameraError('');
              }}
              onUserMediaError={() => {
                setCameraOn(false);
                setCameraReady(false);
                setCameraError(
                  '카메라 권한을 허용하지 않았거나 연결된 카메라가 없어요. [건너뛰기]를 눌러 결과를 확인할 수 있어요!'
                );
              }}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <canvas
              ref={overlayCanvasRef}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            />
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-white p-6">
            <span className="text-5xl mb-3" aria-hidden="true">🎥</span>
            <p className="text-lg font-extrabold">
              아래 [카메라 켜기] 버튼을 누르면 AI 자세 안내선이 나타나요!
            </p>
            <p className="text-sm text-slate-300 mt-1">
              카메라가 없다면 [건너뛰기]를 눌러도 다음 단계로 갈 수 있어요.
            </p>
          </div>
        )}

        {/* 수직·수평 가이드라인 오버레이 */}
        <svg
          viewBox="0 0 400 300"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <line x1="200" y1="15" x2="200" y2="285" stroke="rgba(250,204,21,0.7)" strokeWidth="2" strokeDasharray="6 6" />
          <line x1="80" y1="90" x2="320" y2="90" stroke="rgba(16,185,129,0.65)" strokeWidth="2" strokeDasharray="6 6" />
          <circle cx="200" cy="48" r="18" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="2" strokeDasharray="5 4" />
          {mode === 'front' ? (
            <rect x="155" y="75" width="90" height="120" rx="18" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="2" strokeDasharray="6 5" />
          ) : (
            <rect x="175" y="75" width="50" height="120" rx="14" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="2" strokeDasharray="6 5" />
          )}
        </svg>

        {countdown !== null && (
          <div className="absolute inset-0 bg-slate-900/55 flex items-center justify-center z-10">
            <span className="text-8xl font-extrabold text-amber-300 font-display drop-shadow">
              {countdown}
            </span>
          </div>
        )}

        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/80 px-4 py-1.5 text-xs sm:text-sm font-bold text-white whitespace-nowrap">
          {!cameraOn
            ? '카메라 꺼짐'
            : modelStatus === 'loading'
              ? '🤖 TensorFlow MoveNet 준비 중...'
              : poseDetected
                ? '✅ AI 관절 인식 완료! 촬영해 보세요'
                : '🧍 가이드 선 안에 서 주세요'}
        </div>
      </div>

      {/* 카메라 제어 버튼 */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        {!cameraOn ? (
          <button
            type="button"
            onClick={() => {
              setCameraError('');
              if (!detectorRef.current) setModelStatus('loading');
              setCameraOn(true);
              void initDetector();
            }}
            className="rounded-2xl bg-amber-400 hover:bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-900 shadow cursor-pointer"
          >
            📷 카메라 켜기
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setCameraOn(false);
              setCameraReady(false);
            }}
            className="rounded-2xl border-2 border-slate-300 bg-white hover:bg-slate-100 px-5 py-3.5 text-base font-extrabold text-slate-700 cursor-pointer"
          >
            ⏹️ 카메라 끄기
          </button>
        )}

        <select
          aria-label="촬영 타이머 선택"
          value={timerSec}
          onChange={(e) => setTimerSec(Number(e.target.value))}
          className="rounded-2xl border-2 border-emerald-200 bg-white px-4 py-3.5 text-base font-bold text-slate-800"
        >
          <option value={3}>⏱️ 3초 뒤 촬영</option>
          <option value={5}>⏱️ 5초 뒤 촬영</option>
          <option value={0}>⚡ 바로 촬영</option>
        </select>

        <button
          type="button"
          disabled={!cameraOn || !cameraReady || countdown !== null}
          onClick={handleTriggerCapture}
          className="rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 px-6 py-3.5 text-base font-extrabold text-white shadow cursor-pointer disabled:cursor-not-allowed"
        >
          {mode === 'front' ? '📸 정면 촬영하기' : '📸 옆모습 촬영하기'}
        </button>

        <button
          type="button"
          onClick={handleSkip}
          className="rounded-2xl border-2 border-amber-300 bg-amber-50 hover:bg-amber-100 px-5 py-3.5 text-base font-extrabold text-amber-900 cursor-pointer"
        >
          ⏭️ 건너뛰기 (미측정)
        </button>
      </div>

      {captureWarning && (
        <div
          role="alert"
          className="mt-4 rounded-2xl border-2 border-rose-300 bg-rose-50 p-4 text-sm font-bold text-rose-800"
        >
          {captureWarning}
        </div>
      )}

      {/* 촬영 결과 미리보기 카드 */}
      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/40 p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-extrabold text-emerald-950">1) 정면 분석 결과</h3>
            {posture.front && (
              <button
                type="button"
                onClick={() => setMode('front')}
                className="text-xs font-extrabold text-emerald-700 underline cursor-pointer"
              >
                다시 찍기
              </button>
            )}
          </div>
          {posture.front ? (
            <>
              <img
                src={posture.front.imageDataUrl}
                alt="정면 AI 자세 분석"
                className="w-full aspect-[4/3] object-cover rounded-xl mb-3 border border-emerald-200"
              />
              <p className="text-sm font-extrabold mb-1 text-slate-900">
                판정: {posture.front.shoulderWarning} ·{' '}
                {posture.front.scoliosisSuspected ? '척추 측만 의심 주의' : '균형 양호'}
              </p>
              <p className="text-xs text-slate-600">{posture.front.comment}</p>
            </>
          ) : (
            <div className="aspect-[4/3] rounded-xl bg-slate-100 flex items-center justify-center text-sm font-bold text-slate-400">
              아직 정면을 촬영하지 않았어요
            </div>
          )}
        </div>

        <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/40 p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-extrabold text-emerald-950">2) 옆모습 분석 결과</h3>
            {posture.side && (
              <button
                type="button"
                onClick={() => setMode('side')}
                className="text-xs font-extrabold text-emerald-700 underline cursor-pointer"
              >
                다시 찍기
              </button>
            )}
          </div>
          {posture.side ? (
            <>
              <img
                src={posture.side.imageDataUrl}
                alt="옆모습 AI 자세 분석"
                className="w-full aspect-[4/3] object-cover rounded-xl mb-3 border border-emerald-200"
              />
              <p className="text-sm font-extrabold mb-1 text-slate-900">
                판정: {posture.side.turtleNeckSuspected ? '거북목 주의' : '바른 자세'} (목 각도{' '}
                {posture.side.neckAngleDeg}°)
              </p>
              <p className="text-xs text-slate-600">{posture.side.comment}</p>
            </>
          ) : (
            <div className="aspect-[4/3] rounded-xl bg-slate-100 flex items-center justify-center text-sm font-bold text-slate-400">
              아직 옆모습을 촬영하지 않았어요
            </div>
          )}
        </div>
      </div>

      <p className="mt-4 text-xs sm:text-sm font-bold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
        🩺 이 결과는 AI 선별 참고용이며 의학적 진단이 아니에요. 척추 측만증이나 거북목 의심이 나오면 보건 선생님이나 병원에서 확인해 보자!
      </p>

      <div className="mt-8 flex flex-wrap justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            setCameraOn(false);
            onPrev();
          }}
          className="rounded-2xl border-2 border-slate-300 bg-white hover:bg-slate-50 px-6 py-4 text-base font-extrabold text-slate-700 cursor-pointer"
        >
          👈 이전 단계
        </button>
        <button
          type="button"
          onClick={handleNext}
          className="rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] px-8 py-4 text-lg font-extrabold text-white shadow-lg transition cursor-pointer"
        >
          최종 리포트 · 7330 스케줄 보기 👉
        </button>
      </div>
    </section>
  );
}
