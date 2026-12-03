import * as tf from '@tensorflow/tfjs';
import * as poseDetection from '@tensorflow-models/pose-detection';
import { useCallback, useEffect, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import type { PostureState, StudentInfo } from '../types/health';
import {
  analyzeFrontPose,
  analyzeSidePose,
  checkFullBodyKeypoints,
  drawPoseOnCanvas,
} from '../utils/postureAnalysis';

interface Step4PostureProps {
  student: StudentInfo;
  posture: PostureState;
  onChange: (updated: PostureState) => void;
  onPrev: () => void;
  onNext: () => void;
}

type AutoStage = 'aligning' | 'stabilizing' | 'countdown' | 'captured';

const STABILIZE_MS = 1200; // 흔들림 방지를 위한 연속 전신 인식 유지 시간 (1.2초)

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
  const countdownIntervalRef = useRef<number | null>(null);
  const latestKeypointsRef = useRef<poseDetection.Keypoint[] | null>(null);
  const postureRef = useRef<PostureState>(posture);
  useEffect(() => {
    postureRef.current = posture;
  }, [posture]);

  // 연속 안정 인식 시작 시각 및 중복 촬영 방지 락
  const stableSinceRef = useRef<number | null>(null);
  const captureLockRef = useRef<boolean>(false);

  const [cameraOn, setCameraOn] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [webcamKey, setWebcamKey] = useState(0); // 스트림 끊김 시 Webcam 재마운트용 key
  const [modelStatus, setModelStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [cameraError, setCameraError] = useState<string>('');
  const [captureWarning, setCaptureWarning] = useState<string>('');
  const [mode, setMode] = useState<'front' | 'side'>('front');
  const [autoEnabled, setAutoEnabled] = useState<boolean>(true);
  const [autoStage, setAutoStage] = useState<AutoStage>('aligning');
  const [guidanceText, setGuidanceText] = useState<string>('자세를 맞춰주세요');
  const [countdown, setCountdown] = useState<number | null>(null);

  const currentCapture = mode === 'front' ? posture.front : posture.side;

  // 실행 중인 카운트다운 및 인식 루프를 안전하게 중단하는 헬퍼
  const stopDetectionAndTimers = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    stableSinceRef.current = null;
  }, []);

  // TensorFlow.js MoveNet 포즈 감지기 초기화
  const initDetector = useCallback(async () => {
    if (detectorRef.current) {
      setModelStatus('ready');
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

  // 실제 프레임 캡처 + 관절 오버레이 + 자세 분석 저장
  const captureFrameAndAnalyze = useCallback(
    async (targetMode: 'front' | 'side') => {
      // 촬영 직후 중복 실행 방지를 위해 인식 루프와 타이머를 먼저 중단
      stopDetectionAndTimers();
      setCaptureWarning('');

      const video = webcamRef.current?.video;
      if (!video || video.readyState < 2) {
        captureLockRef.current = false;
        setCaptureWarning('카메라 화면이 아직 준비되지 않았어요. 잠시 후 다시 시도해 주세요!');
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
        captureLockRef.current = false;
        setAutoStage('aligning');
        setGuidanceText('자세를 맞춰주세요');
        setCaptureWarning(
          '전신이 화면에 잘 보이지 않았어요! 머리부터 발목까지 나오게 서서 다시 시도해 주세요.'
        );
        return;
      }

      const snap = document.createElement('canvas');
      snap.width = video.videoWidth || 640;
      snap.height = video.videoHeight || 480;
      const ctx = snap.getContext('2d');
      if (!ctx) {
        captureLockRef.current = false;
        return;
      }

      ctx.drawImage(video, 0, 0, snap.width, snap.height);
      drawPoseOnCanvas(ctx, keypoints);
      const dataUrl = snap.toDataURL('image/png');

      const latestPosture = postureRef.current;
      if (targetMode === 'front') {
        const frontRes = analyzeFrontPose(keypoints, dataUrl);
        if (!frontRes) {
          captureLockRef.current = false;
          setAutoStage('aligning');
          setGuidanceText('자세를 맞춰주세요');
          setCaptureWarning(
            '정면의 어깨와 골반이 모두 보이도록 정면을 향해 서서 다시 촬영해 주세요!'
          );
          return;
        }
        onChange({ ...latestPosture, skipped: false, front: frontRes });
      } else {
        const sideRes = analyzeSidePose(keypoints, dataUrl);
        if (!sideRes) {
          captureLockRef.current = false;
          setAutoStage('aligning');
          setGuidanceText('자세를 맞춰주세요');
          setCaptureWarning(
            '옆모습의 귀·어깨·골반이 모두 보이도록 옆으로 서서 다시 촬영해 주세요!'
          );
          return;
        }
        onChange({ ...latestPosture, skipped: false, side: sideRes });
      }

      setAutoStage('captured');
      setGuidanceText('촬영 완료! 결과를 확인해 보세요');
      setCountdown(null);
      setCameraReady(false);
      captureLockRef.current = false;
    },
    [onChange, stopDetectionAndTimers]
  );

  // 3, 2, 1 카운트다운 후 촬영 실행 (자동/수동 공용)
  const startCountdownCapture = useCallback(
    (targetMode: 'front' | 'side') => {
      if (captureLockRef.current) return;
      captureLockRef.current = true;
      stopDetectionAndTimers();

      setAutoStage('countdown');
      setGuidanceText('곧 촬영해요! 움직이지 마세요');
      setCountdown(3);
      let left = 3;

      countdownIntervalRef.current = window.setInterval(() => {
        left -= 1;
        if (left > 0) {
          setCountdown(left);
        } else {
          if (countdownIntervalRef.current !== null) {
            window.clearInterval(countdownIntervalRef.current);
            countdownIntervalRef.current = null;
          }
          setCountdown(null);
          void captureFrameAndAnalyze(targetMode);
        }
      }, 1000);
    },
    [captureFrameAndAnalyze, stopDetectionAndTimers]
  );

  /**
   * [버그 수정 1 - 자동 촬영 인식 루프]
   * 기존에는 수동 버튼 클릭 시에만 estimatePoses 결과를 사용했고, 전신 keypoint 신뢰도와
   * 화면 범위, 연속 안정 인식 시간 검증이 없었습니다.
   * 이제 currentCapture === null(아직 미촬영)이고 카메라가 켜진 동안 매 프레임 전신 관절을 검사해
   * 1.2초 연속 안정 인식 시 자동으로 3-2-1 카운트다운 촬영 후 루프를 즉시 중단합니다.
   */
  useEffect(() => {
    if (!cameraOn || !cameraReady || currentCapture !== null) {
      return;
    }

    let active = true;
    captureLockRef.current = false;
    stableSinceRef.current = null;

    const runLoop = async () => {
      if (!active || captureLockRef.current) return;

      const video = webcamRef.current?.video;
      const canvas = overlayCanvasRef.current;
      const detector = detectorRef.current;

      if (video && canvas && video.readyState >= 2) {
        const vw = video.videoWidth || 640;
        const vh = video.videoHeight || 480;
        if (canvas.width !== vw || canvas.height !== vh) {
          canvas.width = vw;
          canvas.height = vh;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          if (detector) {
            try {
              const poses = await detector.estimatePoses(video, { flipHorizontal: false });
              if (!active || captureLockRef.current) return;

              if (poses.length > 0 && poses[0].keypoints.length > 0) {
                const kps = poses[0].keypoints;
                latestKeypointsRef.current = kps;
                drawPoseOnCanvas(ctx, kps);

                const check = checkFullBodyKeypoints(kps, mode, vw, vh);
                if (check.valid) {
                  if (autoEnabled) {
                    const now = performance.now();
                    if (stableSinceRef.current === null) {
                      stableSinceRef.current = now;
                      setAutoStage('stabilizing');
                      setGuidanceText('인식 중... 자세를 잠시 유지해 주세요!');
                    } else if (now - stableSinceRef.current >= STABILIZE_MS) {
                      // 1.2초 연속 안정 인식 완료 -> 카운트다운 시작 및 루프 정지
                      startCountdownCapture(mode);
                      return;
                    }
                  } else {
                    setAutoStage('stabilizing');
                    setGuidanceText('✅ 전신 인식 완료! 아래 촬영 버튼을 눌러 주세요');
                  }
                } else {
                  stableSinceRef.current = null;
                  setAutoStage('aligning');
                  setGuidanceText(`자세를 맞춰주세요 (${check.reason})`);
                }
              } else {
                latestKeypointsRef.current = null;
                stableSinceRef.current = null;
                setAutoStage('aligning');
                setGuidanceText('자세를 맞춰주세요 (가이드 선 안에 서 주세요)');
              }
            } catch {
              // 일시적 프레임 분석 오류 무시
            }
          }
        }
      }

      if (active && !captureLockRef.current) {
        rafRef.current = requestAnimationFrame(runLoop);
      }
    };

    rafRef.current = requestAnimationFrame(runLoop);

    return () => {
      active = false;
      stopDetectionAndTimers();
    };
  }, [
    cameraOn,
    cameraReady,
    currentCapture,
    mode,
    autoEnabled,
    startCountdownCapture,
    stopDetectionAndTimers,
  ]);

  // 컴포넌트 언마운트 시 감지기 정리
  useEffect(() => {
    return () => {
      stopDetectionAndTimers();
      detectorRef.current?.dispose();
      detectorRef.current = null;
    };
  }, [stopDetectionAndTimers]);

  /**
   * [버그 수정 2 - 재촬영 버튼 버그 해결]
   * 기존 원인:
   * 1) "다시 찍기" 버튼이 setMode()만 호출하고 posture.front / posture.side 상태를 null로 초기화하지 않아
   *    기존 촬영 이미지가 그대로 남아 있었음.
   * 2) 메인 뷰가 촬영 후에도 <Webcam>과 촬영 이미지 간 조건부 전환이 없고, 스트림 끊김 시 재연결 로직이 없었음.
   * 해결:
   * - 해당 방향의 state를 null로 비워 <img /> 대신 <Webcam />이 다시 렌더링되도록 수정.
   * - 스트림이 비활성화/중단된 경우 webcamKey를 올려 <Webcam>을 새로 마운트하고 카메라·인식 루프를 재시작함.
   */
  const handleRetake = (targetMode: 'front' | 'side') => {
    stopDetectionAndTimers();
    captureLockRef.current = false;
    latestKeypointsRef.current = null;

    setCaptureWarning('');
    setCameraError('');
    setCountdown(null);
    setAutoStage('aligning');
    setGuidanceText('자세를 맞춰주세요');
    setMode(targetMode);

    // 1) 기존 캡처 이미지를 state에서 null로 초기화 -> 조건부 렌더링으로 웹캠 화면 복귀
    onChange({
      ...posture,
      skipped: false,
      [targetMode]: null,
    });

    // 2) 웹캠이 꺼져 있거나 MediaStream 트랙이 중단되었으면 다시 켜고 재마운트
    const stream = webcamRef.current?.stream;
    const hasLiveTrack =
      Boolean(stream) && stream!.getVideoTracks().some((t) => t.readyState === 'live');

    if (!cameraOn || !hasLiveTrack) {
      setCameraReady(false);
      setCameraOn(true);
      setWebcamKey((k) => k + 1);
      if (!detectorRef.current) {
        setModelStatus('loading');
      }
      void initDetector();
    } else {
      // 스트림이 살아 있으면 바로 ready 유지 -> useEffect가 즉시 인식 루프 재시작
      setCameraReady(true);
    }
  };

  const handleTurnOnCamera = () => {
    setCameraError('');
    setCaptureWarning('');
    setAutoStage('aligning');
    setGuidanceText('자세를 맞춰주세요');
    if (!detectorRef.current) setModelStatus('loading');
    setCameraReady(false);
    setCameraOn(true);
    setWebcamKey((k) => k + 1);
    void initDetector();
  };

  const handleTurnOffCamera = () => {
    stopDetectionAndTimers();
    captureLockRef.current = false;
    setCountdown(null);
    setCameraOn(false);
    setCameraReady(false);
  };

  const handleSkip = () => {
    handleTurnOffCamera();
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
    handleTurnOffCamera();
    onNext();
  };

  const switchModeTab = (nextMode: 'front' | 'side') => {
    if (nextMode === mode) return;
    stopDetectionAndTimers();
    captureLockRef.current = false;
    setCountdown(null);
    setCaptureWarning('');
    setAutoStage('aligning');
    setGuidanceText('자세를 맞춰주세요');
    if (cameraOn && !posture[nextMode]) {
      setCameraReady(false);
      setWebcamKey((k) => k + 1);
    }
    setMode(nextMode);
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
        가이드 선 안에 전신이 들어오면 AI가 자동으로 <strong>인식 → 3, 2, 1 → 촬영</strong>을 진행해요!
      </p>

      {/* 촬영 가이드 안내 */}
      <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-4 mb-5 text-sm sm:text-base text-emerald-950 space-y-1">
        <p className="font-extrabold">📋 촬영 전 약속해요!</p>
        <p>• 카메라에서 <strong>2~3걸음 뒤로</strong> 물러나서 머리부터 발목까지 전신이 다 나오게 서요.</p>
        <p>• <strong>정면</strong>: 두 발을 어깨너비로 벌리고 편하게 정면을 보아요.</p>
        <p>• <strong>옆모습</strong>: 왼쪽이나 오른쪽으로 돌아서 바르게 서요.</p>
      </div>

      {/* 정면 / 옆모습 탭 */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <button
          type="button"
          onClick={() => switchModeTab('front')}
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
          onClick={() => switchModeTab('side')}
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

      {/* 메인 스테이지: 촬영 완료 시 캡처 이미지(<img>) 표시, 미촬영 시 <Webcam> + AI 오버레이 표시 */}
      <div className="relative mx-auto w-full max-w-2xl aspect-[4/3] rounded-3xl overflow-hidden bg-slate-900 border-4 border-emerald-300 shadow-inner">
        {currentCapture ? (
          <>
            <img
              key={`captured-${mode}-${currentCapture.imageDataUrl.slice(-24)}`}
              src={currentCapture.imageDataUrl}
              alt={`${mode === 'front' ? '정면' : '옆모습'} 촬영 결과`}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute top-3 left-3 rounded-full bg-emerald-600/95 px-4 py-1.5 text-xs sm:text-sm font-extrabold text-white shadow">
              ✅ {mode === 'front' ? '정면' : '옆모습'} 촬영 완료!
            </div>
          </>
        ) : cameraOn ? (
          <>
            <Webcam
              key={`webcam-${webcamKey}`}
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
              아래 [카메라 켜기] 버튼을 누르면 AI가 전신을 인식해 자동 촬영해요!
            </p>
            <p className="text-sm text-slate-300 mt-1">
              카메라가 없다면 [건너뛰기]를 눌러도 다음 단계로 갈 수 있어요.
            </p>
          </div>
        )}

        {/* 수직·수평 가이드라인 오버레이 (미촬영 + 웹캠 표시 중일 때만) */}
        {!currentCapture && (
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
        )}

        {/* 카운트다운 3, 2, 1 오버레이 */}
        {countdown !== null && (
          <div className="absolute inset-0 bg-slate-900/55 flex flex-col items-center justify-center z-10 pointer-events-none">
            <span className="text-8xl font-extrabold text-amber-300 font-display drop-shadow">
              {countdown}
            </span>
            <span className="mt-2 rounded-full bg-emerald-600 px-4 py-1 text-base font-extrabold text-white">
              곧 촬영! 자세를 유지하세요
            </span>
          </div>
        )}

        {/* 단계별 안내 상태 배지: 자세를 맞춰주세요 → 인식 중... → 3,2,1 → 촬영! */}
        <div
          className={`absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs sm:text-sm font-extrabold text-white whitespace-nowrap shadow ${
            autoStage === 'countdown' || autoStage === 'captured'
              ? 'bg-emerald-600/95'
              : autoStage === 'stabilizing'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-900/85'
          }`}
        >
          {currentCapture
            ? `✅ ${mode === 'front' ? '정면' : '옆모습'} 촬영 완료! (재촬영 가능)`
            : !cameraOn
              ? '카메라 대기 중'
              : modelStatus === 'loading'
                ? '🤖 TensorFlow MoveNet 불러오는 중...'
                : guidanceText}
        </div>
      </div>

      {/* 카메라 및 재촬영 제어 버튼 */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        {currentCapture ? (
          <>
            <button
              type="button"
              onClick={() => handleRetake(mode)}
              className="rounded-2xl bg-amber-400 hover:bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-900 shadow cursor-pointer"
            >
              🔄 {mode === 'front' ? '정면 재촬영' : '옆모습 재촬영'}
            </button>
            {mode === 'front' && !posture.side && (
              <button
                type="button"
                onClick={() => switchModeTab('side')}
                className="rounded-2xl bg-emerald-600 hover:bg-emerald-700 px-6 py-3.5 text-base font-extrabold text-white shadow cursor-pointer"
              >
                2️⃣ 옆모습 촬영으로 넘어가기 👉
              </button>
            )}
          </>
        ) : (
          <>
            {!cameraOn ? (
              <button
                type="button"
                onClick={handleTurnOnCamera}
                className="rounded-2xl bg-amber-400 hover:bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-900 shadow cursor-pointer"
              >
                📷 카메라 켜기
              </button>
            ) : (
              <button
                type="button"
                onClick={handleTurnOffCamera}
                className="rounded-2xl border-2 border-slate-300 bg-white hover:bg-slate-100 px-5 py-3.5 text-base font-extrabold text-slate-700 cursor-pointer"
              >
                ⏹️ 카메라 끄기
              </button>
            )}

            <label className="inline-flex items-center gap-2 rounded-2xl border-2 border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-extrabold text-emerald-950 cursor-pointer">
              <input
                type="checkbox"
                checked={autoEnabled}
                onChange={(e) => {
                  stableSinceRef.current = null;
                  setAutoEnabled(e.target.checked);
                }}
                className="w-4 h-4 accent-emerald-600 cursor-pointer"
              />
              <span>🤖 전신 인식 시 자동 촬영</span>
            </label>

            <button
              type="button"
              disabled={!cameraOn || !cameraReady || countdown !== null}
              onClick={() => startCountdownCapture(mode)}
              className="rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 px-6 py-3.5 text-base font-extrabold text-white shadow cursor-pointer disabled:cursor-not-allowed"
            >
              {mode === 'front' ? '📸 수동 정면 촬영' : '📸 수동 옆모습 촬영'}
            </button>
          </>
        )}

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

      {/* 정면 / 옆모습 촬영 결과 미리보기 카드 */}
      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/40 p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-extrabold text-emerald-950">1) 정면 분석 결과</h3>
            {posture.front && (
              <button
                type="button"
                onClick={() => handleRetake('front')}
                className="rounded-xl bg-amber-100 hover:bg-amber-200 px-3 py-1 text-xs font-extrabold text-amber-900 cursor-pointer"
              >
                🔄 재촬영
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
                onClick={() => handleRetake('side')}
                className="rounded-xl bg-amber-100 hover:bg-amber-200 px-3 py-1 text-xs font-extrabold text-amber-900 cursor-pointer"
              >
                🔄 재촬영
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
            handleTurnOffCamera();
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
