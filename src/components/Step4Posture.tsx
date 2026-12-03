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
  POSE_DRAW_MIN_SCORE,
  scaleKeypointsToCanvas,
  selectVisibleSide,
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
const DEBUG_LOG_INTERVAL_MS = 1000; // 프레임 루프 콘솔 로그 출력 주기

export default function Step4Posture({
  student,
  posture,
  onChange,
  onPrev,
  onNext,
}: Step4PostureProps) {
  const webcamRef = useRef<Webcam>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);

  // MoveNet 인스턴스와 로딩 Promise를 ref로 유지해 중복 생성/참조 유실 방지
  const detectorRef = useRef<poseDetection.PoseDetector | null>(null);
  const detectorPromiseRef = useRef<Promise<poseDetection.PoseDetector | null> | null>(null);
  const isMountedRef = useRef<boolean>(true);

  const rafRef = useRef<number | null>(null);
  const countdownIntervalRef = useRef<number | null>(null);
  const latestKeypointsRef = useRef<poseDetection.Keypoint[] | null>(null);

  // 최신 props/상태를 루프 및 타이머 콜백에서 안정적으로 참조하기 위한 ref
  const postureRef = useRef<PostureState>(posture);
  const onChangeRef = useRef(onChange);
  const autoEnabledRef = useRef<boolean>(true);

  // 연속 안정 인식 시작 시각, 중복 촬영 방지 락, 프레임별 불필요한 리렌더 방지용 ref
  const stableSinceRef = useRef<number | null>(null);
  const captureLockRef = useRef<boolean>(false);
  const lastStageRef = useRef<AutoStage>('aligning');
  const lastGuidanceRef = useRef<string>('자세를 맞춰주세요');
  const lastDebugLogAtRef = useRef<number>(0);

  const [cameraOn, setCameraOn] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [webcamKey, setWebcamKey] = useState(0); // 스트림 끊김 시에만 Webcam 재마운트
  const [modelStatus, setModelStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [cameraError, setCameraError] = useState<string>('');
  const [captureWarning, setCaptureWarning] = useState<string>('');
  const [mode, setMode] = useState<'front' | 'side'>('front');
  const [autoEnabled, setAutoEnabled] = useState<boolean>(true);
  const [autoStage, setAutoStage] = useState<AutoStage>('aligning');
  const [guidanceText, setGuidanceText] = useState<string>('자세를 맞춰주세요');
  const [countdown, setCountdown] = useState<number | null>(null);

  useEffect(() => {
    postureRef.current = posture;
  }, [posture]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    autoEnabledRef.current = autoEnabled;
  }, [autoEnabled]);

  const currentCapture = mode === 'front' ? posture.front : posture.side;
  const shouldDetect = cameraOn && cameraReady && modelStatus === 'ready' && currentCapture === null;

  const updateGuidanceIfChanged = useCallback((nextStage: AutoStage, nextText: string) => {
    if (lastStageRef.current !== nextStage) {
      lastStageRef.current = nextStage;
      setAutoStage(nextStage);
    }
    if (lastGuidanceRef.current !== nextText) {
      lastGuidanceRef.current = nextText;
      setGuidanceText(nextText);
    }
  }, []);

  // rAF 인식 루프만 안전하게 중단 (카운트다운 타이머와 분리)
  const stopDetectionLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    stableSinceRef.current = null;
  }, []);

  const stopCountdownTimer = useCallback(() => {
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
  }, []);

  const stopDetectionAndTimers = useCallback(() => {
    stopDetectionLoop();
    stopCountdownTimer();
  }, [stopCountdownTimer, stopDetectionLoop]);

  // 오버레이 캔버스 지우기
  const clearOverlayCanvas = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, []);

  // TensorFlow.js MoveNet 포즈 감지기 단일 초기화 (중복 생성 방지)
  const initDetector = useCallback(async (): Promise<poseDetection.PoseDetector | null> => {
    if (detectorRef.current) {
      setModelStatus('ready');
      return detectorRef.current;
    }
    if (detectorPromiseRef.current) {
      return detectorPromiseRef.current;
    }

    setModelStatus('loading');
    const loadPromise = (async () => {
      try {
        console.log('[PoseDebug] 1. TensorFlow.js 및 MoveNet 모델 로드 시작...');
        await tf.ready();
        const detector = await poseDetection.createDetector(poseDetection.SupportedModels.MoveNet, {
          modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING,
        });

        if (!isMountedRef.current) {
          detector.dispose();
          return null;
        }

        detectorRef.current = detector;
        setModelStatus('ready');
        console.log('[PoseDebug] 1. pose-detection 모델 로드 완료:', {
          backend: tf.getBackend(),
          model: 'MoveNet SINGLEPOSE_LIGHTNING',
        });
        return detector;
      } catch (err) {
        console.error('[PoseDebug] MoveNet load error:', err);
        if (isMountedRef.current) {
          setModelStatus('error');
          setCameraError(
            'AI 자세 분석 모델을 불러오지 못했어요. 인터넷 연결을 확인하거나 [건너뛰기] 버튼을 눌러 주세요!'
          );
        }
        return null;
      } finally {
        detectorPromiseRef.current = null;
      }
    })();

    detectorPromiseRef.current = loadPromise;
    return loadPromise;
  }, []);

  // video 엘리먼트가 실제 프레임을 디코딩할 수 있는지 검증 (HAVE_CURRENT_DATA=2 이상 & 크기 > 0)
  const syncVideoReadyState = useCallback((source: string): boolean => {
    const video = webcamRef.current?.video;
    if (!video) {
      console.log(`[PoseDebug] 3. video.readyState 확인 (${source}): video element 없음`);
      return false;
    }
    const isReady =
      video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
      video.videoWidth > 0 &&
      video.videoHeight > 0;
    console.log(`[PoseDebug] 3. video.readyState 값 (${source}):`, {
      readyState: video.readyState,
      haveEnoughData: video.readyState === HTMLMediaElement.HAVE_ENOUGH_DATA,
      videoWidth: video.videoWidth,
      videoHeight: video.videoHeight,
      isReady,
    });
    if (isReady) {
      setCameraReady(true);
    }
    return isReady;
  }, []);

  // 실제 프레임 캡처 + 관절 오버레이 + 자세 분석 저장
  const captureFrameAndAnalyze = useCallback(
    async (targetMode: 'front' | 'side') => {
      // 촬영 직후 중복 실행 방지를 위해 인식 루프와 타이머를 먼저 중단
      stopDetectionAndTimers();
      setCaptureWarning('');

      const video = webcamRef.current?.video;
      if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.videoWidth === 0) {
        console.warn('[PoseDebug] 캡처 중단 - video.readyState 미준비:', {
          readyState: video?.readyState ?? null,
          videoWidth: video?.videoWidth ?? 0,
        });
        captureLockRef.current = false;
        updateGuidanceIfChanged('aligning', '자세를 맞춰주세요');
        setCaptureWarning('카메라 화면이 아직 준비되지 않았어요. 잠시 후 다시 시도해 주세요!');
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

      // 1단계: 현재 비디오 프레임을 먼저 스냅샷 캔버스에 그리기
      ctx.drawImage(video, 0, 0, snap.width, snap.height);

      // 2단계: 카운트다운 동안의 움직임 오차를 없애기 위해 정지된 snap 프레임 자체로 재추론
      let rawKeypoints = latestKeypointsRef.current;
      let kpSourceWidth = video.videoWidth || snap.width;
      let kpSourceHeight = video.videoHeight || snap.height;

      if (detectorRef.current) {
        try {
          detectorRef.current.reset();
          const snapPoses = await detectorRef.current.estimatePoses(snap, { flipHorizontal: false });
          if (snapPoses.length > 0 && snapPoses[0].keypoints.length > 0) {
            rawKeypoints = snapPoses[0].keypoints;
            kpSourceWidth = snap.width;
            kpSourceHeight = snap.height;
          }
        } catch (err) {
          console.error('[PoseDebug] 스냅샷 재추론 오류 (직전 프레임으로 대체):', err);
        }
      }

      if (!rawKeypoints) {
        captureLockRef.current = false;
        updateGuidanceIfChanged('aligning', '자세를 맞춰주세요');
        setCaptureWarning(
          '전신이 화면에 잘 보이지 않았어요! 머리부터 발목까지 나오게 서서 다시 시도해 주세요.'
        );
        return;
      }

      // 3단계: 좌표 보정 (원본 영상 크기 -> 스냅샷 캔버스 크기 정규화)
      const normalizedKeypoints = scaleKeypointsToCanvas(rawKeypoints, {
        sourceWidth: kpSourceWidth,
        sourceHeight: kpSourceHeight,
        targetWidth: snap.width,
        targetHeight: snap.height,
        fitMode: 'stretch',
      });

      if (targetMode === 'side') {
        const overlay = overlayCanvasRef.current;
        const visibleSide = selectVisibleSide(normalizedKeypoints);
        console.log('[SidePoseDebug] 측면 촬영 좌표·해상도 확인:', {
          videoOriginal: { videoWidth: video.videoWidth, videoHeight: video.videoHeight },
          snapshotCanvas: { width: snap.width, height: snap.height },
          overlayCanvas: overlay
            ? {
                width: overlay.width,
                height: overlay.height,
                clientWidth: overlay.clientWidth,
                clientHeight: overlay.clientHeight,
              }
            : null,
          visibleSide,
          drawMinScore: POSE_DRAW_MIN_SCORE,
          keypoints: normalizedKeypoints.map((k) => ({
            name: k.name,
            x: Math.round(k.x * 10) / 10,
            y: Math.round(k.y * 10) / 10,
            score: Math.round((k.score ?? 0) * 100) / 100,
            inBounds: k.x >= 0 && k.x <= snap.width && k.y >= 0 && k.y <= snap.height,
          })),
        });
      }

      drawPoseOnCanvas(ctx, normalizedKeypoints, {
        mode: targetMode,
        minScore: POSE_DRAW_MIN_SCORE,
        maxWidth: snap.width,
        maxHeight: snap.height,
      });
      // sessionStorage 용량 효율화를 위해 JPEG 포맷 사용 (파일 저장/외부 전송 없음)
      const dataUrl = snap.toDataURL('image/jpeg', 0.85);

      // 4단계: 보정·검증된 좌표로 각도/균형 판정 계산
      const latestPosture = postureRef.current;
      if (targetMode === 'front') {
        const frontRes = analyzeFrontPose(normalizedKeypoints, dataUrl);
        if (!frontRes) {
          captureLockRef.current = false;
          updateGuidanceIfChanged('aligning', '자세를 맞춰주세요');
          setCaptureWarning(
            '정면의 어깨와 골반이 모두 보이도록 정면을 향해 서서 다시 촬영해 주세요!'
          );
          return;
        }
        onChangeRef.current({ ...latestPosture, skipped: false, front: frontRes });
      } else {
        const sideRes = analyzeSidePose(normalizedKeypoints, dataUrl, {
          width: snap.width,
          height: snap.height,
        });
        if (!sideRes) {
          captureLockRef.current = false;
          updateGuidanceIfChanged('aligning', '자세를 맞춰주세요');
          setCaptureWarning(
            '옆모습의 귀·어깨·골반이 모두 선명하게 보이도록 옆으로 서서 다시 촬영해 주세요!'
          );
          return;
        }
        console.log('[SidePoseDebug] 보정 좌표 기반 목 각도 계산 결과:', {
          neckAngleDeg: sideRes.neckAngleDeg,
          earShoulderHipAngleDeg: sideRes.earShoulderHipAngleDeg,
          turtleNeckSuspected: sideRes.turtleNeckSuspected,
        });
        onChangeRef.current({ ...latestPosture, skipped: false, side: sideRes });
      }

      updateGuidanceIfChanged('captured', '촬영 완료! 결과를 확인해 보세요');
      setCountdown(null);
      captureLockRef.current = false;
    },
    [stopDetectionAndTimers, updateGuidanceIfChanged]
  );

  // 3, 2, 1 카운트다운 후 촬영 실행 (자동/수동 공용)
  const startCountdownCapture = useCallback(
    (targetMode: 'front' | 'side') => {
      if (captureLockRef.current) return;
      captureLockRef.current = true;
      stopDetectionLoop();
      stopCountdownTimer();

      updateGuidanceIfChanged('countdown', '곧 촬영해요! 움직이지 마세요');
      setCountdown(3);
      let left = 3;

      countdownIntervalRef.current = window.setInterval(() => {
        left -= 1;
        if (left > 0) {
          setCountdown(left);
        } else {
          stopCountdownTimer();
          setCountdown(null);
          void captureFrameAndAnalyze(targetMode);
        }
      }, 1000);
    },
    [captureFrameAndAnalyze, stopCountdownTimer, stopDetectionLoop, updateGuidanceIfChanged]
  );

  const startCountdownCaptureRef = useRef(startCountdownCapture);
  useEffect(() => {
    startCountdownCaptureRef.current = startCountdownCapture;
  }, [startCountdownCapture]);

  /**
   * [pose-detection 인식 루프]
   * - shouldDetect(cameraOn && cameraReady && modelStatus==='ready' && currentCapture===null)일 때만 실행
   * - onChange 등 부모 콜백 참조 변경으로 인한 루프/카운트다운 중단을 막기 위해 ref 기반으로 동작
   * - cleanup에서는 rAF만 취소하여 진행 중인 카운트다운 setInterval을 끊지 않음
   */
  useEffect(() => {
    if (!shouldDetect) {
      return;
    }

    let active = true;
    captureLockRef.current = false;
    stableSinceRef.current = null;
    latestKeypointsRef.current = null;

    // 정면↔측면 전환 또는 재촬영 시작 시 이전 cropRegion 및 스무딩 필터 타임스탬프 초기화
    detectorRef.current?.reset();
    console.log(`[PoseDebug] 인식 루프 시작 (mode=${mode})`);

    const runLoop = async () => {
      if (!active || captureLockRef.current) return;

      const video = webcamRef.current?.video;
      const canvas = overlayCanvasRef.current;
      const detector = detectorRef.current;
      const now = performance.now();
      const shouldLogThisTick = now - lastDebugLogAtRef.current >= DEBUG_LOG_INTERVAL_MS;

      if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.videoWidth === 0 || video.videoHeight === 0) {
        if (shouldLogThisTick) {
          lastDebugLogAtRef.current = now;
          console.log('[PoseDebug] 3. video.readyState 대기 중:', {
            hasVideo: Boolean(video),
            readyState: video?.readyState ?? null,
            videoWidth: video?.videoWidth ?? 0,
            videoHeight: video?.videoHeight ?? 0,
          });
        }
        if (active && !captureLockRef.current) {
          rafRef.current = requestAnimationFrame(runLoop);
        }
        return;
      }

      if (canvas && detector) {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        const displayW = canvas.clientWidth || vw;
        const displayH = canvas.clientHeight || vh;
        if (canvas.width !== displayW || canvas.height !== displayH) {
          canvas.width = displayW;
          canvas.height = displayH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          try {
            const poses = await detector.estimatePoses(video, { flipHorizontal: false });
            if (!active || captureLockRef.current) return;

            if (poses.length > 0 && poses[0].keypoints.length > 0) {
              const kps = poses[0].keypoints;
              latestKeypointsRef.current = kps;

              const scaledKps = scaleKeypointsToCanvas(kps, {
                sourceWidth: vw,
                sourceHeight: vh,
                targetWidth: canvas.width,
                targetHeight: canvas.height,
                fitMode: 'cover',
              });

              drawPoseOnCanvas(ctx, scaledKps, {
                mode,
                minScore: POSE_DRAW_MIN_SCORE,
                maxWidth: canvas.width,
                maxHeight: canvas.height,
              });

              const check = checkFullBodyKeypoints(kps, mode, vw, vh);

              if (shouldLogThisTick) {
                lastDebugLogAtRef.current = now;
                console.log('[PoseDebug] 3. video.readyState:', video.readyState, {
                  videoOriginal: { videoWidth: vw, videoHeight: vh },
                  canvasDisplay: { width: canvas.width, height: canvas.height },
                });
                console.log(
                  `[PoseDebug] 4. estimatePoses 결과 keypoints (mode=${mode}, visibleSide=${mode === 'side' ? selectVisibleSide(kps) : 'both'}):`,
                  scaledKps.map((k) => ({
                    name: k.name,
                    x: Math.round(k.x * 10) / 10,
                    y: Math.round(k.y * 10) / 10,
                    score: Math.round((k.score ?? 0) * 100) / 100,
                    inCanvas:
                      k.x >= 0 && k.x <= canvas.width && k.y >= 0 && k.y <= canvas.height,
                  }))
                );
                console.log('[PoseDebug] 5. 자동 촬영 조건 충족 여부:', {
                  mode,
                  valid: check.valid,
                  failedKeypoints: check.failedKeypoints,
                });
              }

              if (check.valid) {
                if (autoEnabledRef.current) {
                  const frameNow = performance.now();
                  if (stableSinceRef.current === null) {
                    stableSinceRef.current = frameNow;
                    updateGuidanceIfChanged('stabilizing', '인식 중... 자세를 잠시 유지해 주세요!');
                  } else if (frameNow - stableSinceRef.current >= STABILIZE_MS) {
                    console.log(`[PoseDebug] 5. 전신 안정 인식 완료 (${STABILIZE_MS}ms) -> 카운트다운 시작!`);
                    startCountdownCaptureRef.current(mode);
                    return;
                  }
                } else {
                  updateGuidanceIfChanged('stabilizing', '✅ 전신 인식 완료! 아래 촬영 버튼을 눌러 주세요');
                }
              } else {
                stableSinceRef.current = null;
                updateGuidanceIfChanged('aligning', `자세를 맞춰주세요 (${check.reason})`);
              }
            } else {
              latestKeypointsRef.current = null;
              stableSinceRef.current = null;
              if (shouldLogThisTick) {
                lastDebugLogAtRef.current = now;
                console.log('[PoseDebug] 3. video.readyState:', video.readyState, `(${vw}x${vh})`);
                console.log('[PoseDebug] 4. estimatePoses 결과: keypoints 없음 (poses 비어 있음)');
                console.log('[PoseDebug] 5. 자동 촬영 조건 충족 여부: false (사람 미검출)');
              }
              updateGuidanceIfChanged('aligning', '자세를 맞춰주세요 (가이드 선 안에 서 주세요)');
            }
          } catch (err) {
            console.error('[PoseDebug] estimatePoses 프레임 오류:', err);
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
      stopDetectionLoop();
      clearOverlayCanvas();
      console.log(`[PoseDebug] 인식 루프 중단 (mode=${mode})`);
    };
  }, [shouldDetect, mode, stopDetectionLoop, clearOverlayCanvas, updateGuidanceIfChanged]);

  // 컴포넌트 최종 언마운트 시에만 감지기/스트림/타이머 정리
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopDetectionAndTimers();
      if (detectorRef.current) {
        detectorRef.current.dispose();
        detectorRef.current = null;
      }
      console.log('[PoseDebug] Step4Posture 언마운트 - 모델 및 타이머 정리');
    };
  }, [stopDetectionAndTimers]);

  // 현재 Webcam의 MediaStream 트랙이 살아 있는지 확인하는 헬퍼
  const hasLiveCameraStream = useCallback((): boolean => {
    const stream = webcamRef.current?.stream;
    const video = webcamRef.current?.video;
    const liveTrack = Boolean(stream) && stream!.getVideoTracks().some((t) => t.readyState === 'live');
    const videoHasFrames = Boolean(video) && video!.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;
    return liveTrack && videoHasFrames;
  }, []);

  // 재촬영 버튼: 기존 캡처 null 초기화 + 살아있는 스트림 재사용(없을 때만 재연결)
  const handleRetake = (targetMode: 'front' | 'side') => {
    stopDetectionAndTimers();
    captureLockRef.current = false;
    latestKeypointsRef.current = null;
    clearOverlayCanvas();

    setCaptureWarning('');
    setCameraError('');
    setCountdown(null);
    updateGuidanceIfChanged('aligning', '자세를 맞춰주세요');
    setMode(targetMode);

    onChangeRef.current({
      ...postureRef.current,
      skipped: false,
      [targetMode]: null,
    });

    const streamAlive = hasLiveCameraStream();
    console.log('[PoseDebug] 재촬영 요청:', { targetMode, cameraOn, streamAlive });

    if (!cameraOn || !streamAlive) {
      setCameraReady(false);
      setCameraOn(true);
      setWebcamKey((k) => k + 1);
      void initDetector();
    } else {
      detectorRef.current?.reset();
      setCameraReady(true);
      if (!detectorRef.current) {
        void initDetector();
      }
    }
  };

  const handleTurnOnCamera = () => {
    setCameraError('');
    setCaptureWarning('');
    updateGuidanceIfChanged('aligning', '자세를 맞춰주세요');
    setCameraReady(false);
    setCameraOn(true);
    setWebcamKey((k) => k + 1);
    void initDetector();
  };

  const handleTurnOffCamera = () => {
    stopDetectionAndTimers();
    captureLockRef.current = false;
    latestKeypointsRef.current = null;
    clearOverlayCanvas();
    setCountdown(null);
    const stream = webcamRef.current?.stream;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      console.log('[PoseDebug] 2. getUserMedia 스트림 정지 (사용자/단계 이동)');
    }
    setCameraOn(false);
    setCameraReady(false);
  };

  const handleSkip = () => {
    handleTurnOffCamera();
    onChangeRef.current({ ...postureRef.current, skipped: true });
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
    latestKeypointsRef.current = null;
    clearOverlayCanvas();
    setCountdown(null);
    setCaptureWarning('');
    updateGuidanceIfChanged('aligning', '자세를 맞춰주세요');

    if (cameraOn && !postureRef.current[nextMode]) {
      const streamAlive = hasLiveCameraStream();
      console.log('[PoseDebug] 모드 전환:', { nextMode, streamAlive });
      if (streamAlive) {
        detectorRef.current?.reset();
        setCameraReady(true);
      } else {
        setCameraReady(false);
        setWebcamKey((k) => k + 1);
      }
      if (!detectorRef.current) {
        void initDetector();
      }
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

      {/* 메인 스테이지: cameraOn 동안 <Webcam>을 유지해 스트림 끊김을 막고, 촬영 완료 시 <img> 레이어로 덮어 표시 */}
      <div className="relative mx-auto w-full max-w-2xl aspect-[4/3] rounded-3xl overflow-hidden bg-slate-900 border-4 border-emerald-300 shadow-inner">
        {cameraOn && (
          <div
            className={
              currentCapture
                ? 'absolute inset-0 invisible opacity-0 pointer-events-none'
                : 'absolute inset-0'
            }
          >
            <Webcam
              key={`webcam-${webcamKey}`}
              ref={webcamRef}
              audio={false}
              disablePictureInPicture
              forceScreenshotSourceSize={false}
              imageSmoothing
              mirrored={false}
              screenshotFormat="image/jpeg"
              screenshotQuality={0.85}
              videoConstraints={{ facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } }}
              onUserMedia={(stream) => {
                const tracks = stream.getVideoTracks().map((t) => ({
                  label: t.label,
                  readyState: t.readyState,
                }));
                console.log('[PoseDebug] 2. getUserMedia 스트림 시작:', tracks);
                setCameraError('');
                syncVideoReadyState('onUserMedia');
              }}
              onLoadedData={() => {
                syncVideoReadyState('onLoadedData');
              }}
              onCanPlay={() => {
                syncVideoReadyState('onCanPlay');
              }}
              onUserMediaError={(err) => {
                console.error('[PoseDebug] getUserMedia 오류:', err);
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
              className="absolute inset-0 w-full h-full pointer-events-none"
            />
          </div>
        )}

        {currentCapture ? (
          <>
            <img
              key={`captured-${mode}-${currentCapture.imageDataUrl.slice(-24)}`}
              src={currentCapture.imageDataUrl}
              alt={`${mode === 'front' ? '정면' : '옆모습'} 촬영 결과`}
              className="absolute inset-0 w-full h-full object-cover z-10"
            />
            <div className="absolute top-3 left-3 z-20 rounded-full bg-emerald-600/95 px-4 py-1.5 text-xs sm:text-sm font-extrabold text-white shadow">
              ✅ {mode === 'front' ? '정면' : '옆모습'} 촬영 완료!
            </div>
          </>
        ) : !cameraOn ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-white p-6">
            <span className="text-5xl mb-3" aria-hidden="true">🎥</span>
            <p className="text-lg font-extrabold">
              아래 [카메라 켜기] 버튼을 누르면 AI가 전신을 인식해 자동 촬영해요!
            </p>
            <p className="text-sm text-slate-300 mt-1">
              카메라가 없다면 [건너뛰기]를 눌러도 다음 단계로 갈 수 있어요.
            </p>
          </div>
        ) : null}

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
          <div className="absolute inset-0 bg-slate-900/55 flex flex-col items-center justify-center z-20 pointer-events-none">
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
          className={`absolute bottom-3 left-1/2 -translate-x-1/2 z-20 rounded-full px-4 py-1.5 text-xs sm:text-sm font-extrabold text-white whitespace-nowrap shadow ${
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
                : !cameraReady
                  ? '📷 카메라 화면 준비 중...'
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
