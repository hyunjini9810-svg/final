import * as poseDetection from '@tensorflow-models/pose-detection';
import type {
  FrontPostureResult,
  PostureMetric,
  SidePostureResult,
} from '../types/health';

export const MIN_POSE_CONFIDENCE = 0.6;
export const POSE_DRAW_MIN_SCORE = 0.45; // 스켈레톤 점/선 렌더링 최소 신뢰도 (저신뢰도 배경 오인식 방지)

export interface CoordinateTransformOptions {
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
  fitMode?: 'stretch' | 'cover';
}

export interface DrawPoseOptions {
  mode?: 'front' | 'side';
  minScore?: number;
  maxWidth?: number;
  maxHeight?: number;
}

function findKp(keypoints: poseDetection.Keypoint[], name: string): poseDetection.Keypoint | undefined {
  return keypoints.find((k) => k.name === name);
}

/**
 * 비디오 원본 해상도(sourceWidth, sourceHeight)와 대상 캔버스 크기(targetWidth, targetHeight)가
 * 다를 때 keypoint 좌표를 동일 비율로 보정하는 공용 좌표 변환 함수.
 * - fitMode='stretch': 캔버스 전체 영역에 1:1 매핑 (target / source 비율 적용)
 * - fitMode='cover': CSS object-cover와 동일한 비율/오프셋 매핑
 */
export function scaleKeypointsToCanvas(
  keypoints: poseDetection.Keypoint[],
  options: CoordinateTransformOptions
): poseDetection.Keypoint[] {
  const { sourceWidth, sourceHeight, targetWidth, targetHeight, fitMode = 'stretch' } = options;
  if (sourceWidth <= 0 || sourceHeight <= 0 || targetWidth <= 0 || targetHeight <= 0) {
    return keypoints.map((kp) => ({ ...kp }));
  }

  if (fitMode === 'cover') {
    const scale = Math.max(targetWidth / sourceWidth, targetHeight / sourceHeight);
    const offsetX = (targetWidth - sourceWidth * scale) / 2;
    const offsetY = (targetHeight - sourceHeight * scale) / 2;
    return keypoints.map((kp) => ({
      ...kp,
      x: kp.x * scale + offsetX,
      y: kp.y * scale + offsetY,
    }));
  }

  const scaleX = targetWidth / sourceWidth;
  const scaleY = targetHeight / sourceHeight;
  return keypoints.map((kp) => ({
    ...kp,
    x: kp.x * scaleX,
    y: kp.y * scaleY,
  }));
}

/**
 * 측면 자세에서 더 잘 보이는 쪽(신뢰도 합이 높은 좌/우)을 선택합니다.
 */
export function selectVisibleSide(keypoints: poseDetection.Keypoint[]): 'left' | 'right' {
  const sideNames = (side: 'left' | 'right') => [
    `${side}_ear`,
    `${side}_shoulder`,
    `${side}_hip`,
    `${side}_knee`,
    `${side}_ankle`,
  ];

  const sumScore = (side: 'left' | 'right') =>
    sideNames(side).reduce((acc, name) => acc + (findKp(keypoints, name)?.score ?? 0), 0);

  return sumScore('left') >= sumScore('right') ? 'left' : 'right';
}

export interface KeypointCheckFailure {
  name: string;
  score: number;
  issue: 'missing' | 'low_score' | 'out_of_bounds';
}

/**
 * 자동 촬영을 위한 전신 관절(keypoint) 인식 검증
 * - 주요 관절의 신뢰도(score)가 MIN_POSE_CONFIDENCE(0.6) 이상이고
 * - 정면(어깨·골반·무릎·발목) / 측면(귀·어깨·골반·무릎·발목)이 모두 화면 안쪽에 들어왔는지 확인합니다.
 */
export function checkFullBodyKeypoints(
  keypoints: poseDetection.Keypoint[],
  mode: 'front' | 'side',
  frameWidth: number,
  frameHeight: number,
  minScore = MIN_POSE_CONFIDENCE
): { valid: boolean; reason: string; failedKeypoints: KeypointCheckFailure[] } {
  const mx = frameWidth * 0.02;
  const my = frameHeight * 0.02;

  const inspectKp = (name: string): KeypointCheckFailure | null => {
    const kp = findKp(keypoints, name);
    if (!kp) {
      return { name, score: 0, issue: 'missing' };
    }
    const score = kp.score ?? 0;
    if (score < minScore) {
      return { name, score: Math.round(score * 100) / 100, issue: 'low_score' };
    }
    if (kp.x < mx || kp.x > frameWidth - mx || kp.y < my || kp.y > frameHeight - my) {
      return { name, score: Math.round(score * 100) / 100, issue: 'out_of_bounds' };
    }
    return null;
  };

  if (mode === 'front') {
    const required = [
      'nose',
      'left_shoulder',
      'right_shoulder',
      'left_hip',
      'right_hip',
      'left_knee',
      'right_knee',
      'left_ankle',
      'right_ankle',
    ];
    const failedKeypoints = required
      .map(inspectKp)
      .filter((item): item is KeypointCheckFailure => item !== null);
    return failedKeypoints.length === 0
      ? { valid: true, reason: '전신 관절이 모두 인식되었어요!', failedKeypoints: [] }
      : {
          valid: false,
          reason: '머리부터 발목까지 전신이 화면 안에 들어오도록 조금 뒤로 서 주세요.',
          failedKeypoints,
        };
  }

  const noseFail = inspectKp('nose');
  const leftChain = ['left_ear', 'left_shoulder', 'left_hip', 'left_knee', 'left_ankle'];
  const rightChain = ['right_ear', 'right_shoulder', 'right_hip', 'right_knee', 'right_ankle'];
  const leftFails = leftChain.map(inspectKp).filter((i): i is KeypointCheckFailure => i !== null);
  const rightFails = rightChain.map(inspectKp).filter((i): i is KeypointCheckFailure => i !== null);

  const chosenSideFails = leftFails.length <= rightFails.length ? leftFails : rightFails;
  const failedKeypoints = noseFail ? [noseFail, ...chosenSideFails] : chosenSideFails;

  return failedKeypoints.length === 0
    ? { valid: true, reason: '옆모습 전신 관절이 모두 인식되었어요!', failedKeypoints: [] }
    : {
        valid: false,
        reason: '옆모습의 귀·어깨·골반·무릎·발목이 모두 보이도록 뒤로 서 주세요.',
        failedKeypoints,
      };
}

/**
 * 정면 자세 분석 (어깨 높이 차이 10% 이상 시 '어깨 비대칭 주의' 및 척추 측만 의심 판정)
 */
export function analyzeFrontPose(
  keypoints: poseDetection.Keypoint[],
  imageDataUrl: string
): FrontPostureResult | null {
  const ls = findKp(keypoints, 'left_shoulder');
  const rs = findKp(keypoints, 'right_shoulder');
  const lh = findKp(keypoints, 'left_hip');
  const rh = findKp(keypoints, 'right_hip');
  const nose = findKp(keypoints, 'nose');

  if (!ls || !rs || !lh || !rh || !nose) return null;
  if ((ls.score ?? 0) < 0.25 || (rs.score ?? 0) < 0.25 || (lh.score ?? 0) < 0.25 || (rh.score ?? 0) < 0.25) {
    return null;
  }

  // 어깨 너비 대비 좌우 어깨 y축 높이 차이(%)
  const shoulderWidth = Math.max(Math.abs(ls.x - rs.x), 20);
  const shoulderDiffPercent = Math.round((Math.abs(ls.y - rs.y) / shoulderWidth) * 1000) / 10;

  // 골반 너비 대비 좌우 골반 y축 높이 차이(%)
  const pelvisWidth = Math.max(Math.abs(lh.x - rh.x), 20);
  const pelvisDiffPercent = Math.round((Math.abs(lh.y - rh.y) / pelvisWidth) * 1000) / 10;

  // 몸통 중심선 기울기 (어깨 중심 - 골반 중심)
  const midShoulderX = (ls.x + rs.x) / 2;
  const midShoulderY = (ls.y + rs.y) / 2;
  const midHipX = (lh.x + rh.x) / 2;
  const midHipY = (lh.y + rh.y) / 2;
  const torsoAngleDeg =
    Math.round(
      Math.atan2(Math.abs(midShoulderX - midHipX), Math.max(Math.abs(midHipY - midShoulderY), 1)) *
        (180 / Math.PI) *
        10
    ) / 10;

  const shoulderAsymmetry = shoulderDiffPercent >= 10;
  const shoulderWarning = shoulderAsymmetry
    ? '어깨 비대칭 주의'
    : shoulderDiffPercent >= 5
      ? '어깨 높이 약간 차이'
      : '어깨 수평 바름';

  const pelvisStatus: PostureMetric['status'] =
    pelvisDiffPercent >= 10 ? 'alert' : pelvisDiffPercent >= 5 ? 'caution' : 'good';
  const torsoStatus: PostureMetric['status'] =
    torsoAngleDeg >= 5 ? 'alert' : torsoAngleDeg >= 2.5 ? 'caution' : 'good';

  const scoliosisSuspected = shoulderAsymmetry || pelvisStatus === 'alert' || torsoStatus === 'alert';
  const overallStatus: FrontPostureResult['overallStatus'] = scoliosisSuspected
    ? 'alert'
    : shoulderDiffPercent >= 5 || pelvisStatus === 'caution' || torsoStatus === 'caution'
      ? 'caution'
      : 'good';

  const comment = scoliosisSuspected
    ? '어깨나 골반 높이에 10% 이상 차이가 보여요! 척추 측만증 확인을 위해 보건 선생님이나 부모님과 함께 확인해 보자!'
    : overallStatus === 'caution'
      ? '대체로 바르지만 어깨나 몸통이 조금 기울어 있어요. 양발에 힘을 고르게 주고 서는 연습을 해요!'
      : '좌우 어깨와 골반이 반듯하게 수평을 이루고 있어요! 아주 멋진 바른 자세예요!';

  const metrics: PostureMetric[] = [
    {
      label: '좌우 어깨 높이 차이',
      valueText: `${shoulderDiffPercent}%`,
      status: shoulderAsymmetry ? 'alert' : shoulderDiffPercent >= 5 ? 'caution' : 'good',
      statusText: shoulderWarning,
    },
    {
      label: '좌우 골반 높이 차이',
      valueText: `${pelvisDiffPercent}%`,
      status: pelvisStatus,
      statusText:
        pelvisStatus === 'alert'
          ? '골반 비대칭 주의'
          : pelvisStatus === 'caution'
            ? '약간 차이 있음'
            : '골반 수평 바름',
    },
    {
      label: '몸통 중심선 기울기',
      valueText: `${torsoAngleDeg}°`,
      status: torsoStatus,
      statusText:
        torsoStatus === 'alert' ? '기울기 주의' : torsoStatus === 'caution' ? '약간 기울어짐' : '중심선 바름',
    },
  ];

  return {
    imageDataUrl,
    shoulderDiffPercent,
    pelvisDiffPercent,
    shoulderWarning,
    scoliosisSuspected,
    overallStatus,
    comment,
    metrics,
  };
}

export interface SideAnalysisBounds {
  width: number;
  height: number;
  sourceWidth?: number;
  sourceHeight?: number;
}

function isWithinCanvasBounds(
  kp: poseDetection.Keypoint,
  width: number,
  height: number
): boolean {
  return (
    Number.isFinite(kp.x) &&
    Number.isFinite(kp.y) &&
    kp.x >= 0 &&
    kp.x <= width &&
    kp.y >= 0 &&
    kp.y <= height
  );
}

/**
 * 측면 자세 분석 (좌표 보정/신뢰도 검증 → 귀-어깨-골반 수직 직선 각도 계산으로 거북목 여부 판정)
 */
export function analyzeSidePose(
  keypoints: poseDetection.Keypoint[],
  imageDataUrl: string,
  bounds?: SideAnalysisBounds
): SidePostureResult | null {
  // 1단계: 좌표 보정 (원본 비디오/스냅샷 크기가 주어지면 캔버스 좌표로 먼저 정규화)
  const normalizedKeypoints =
    bounds && bounds.width > 0 && bounds.height > 0
      ? scaleKeypointsToCanvas(keypoints, {
          sourceWidth: bounds.sourceWidth ?? bounds.width,
          sourceHeight: bounds.sourceHeight ?? bounds.height,
          targetWidth: bounds.width,
          targetHeight: bounds.height,
          fitMode: 'stretch',
        })
      : keypoints;

  // 2단계: 보이는 쪽(score 합이 높은 좌/우) 선택 및 신뢰도·좌표 범위 재검증
  const visibleSide = selectVisibleSide(normalizedKeypoints);
  const ear = findKp(normalizedKeypoints, `${visibleSide}_ear`);
  const shoulder = findKp(normalizedKeypoints, `${visibleSide}_shoulder`);
  const hip = findKp(normalizedKeypoints, `${visibleSide}_hip`);

  if (!ear || !shoulder || !hip) return null;
  if ((ear.score ?? 0) < 0.35 || (shoulder.score ?? 0) < 0.4 || (hip.score ?? 0) < 0.4) {
    return null;
  }

  if (bounds && bounds.width > 0 && bounds.height > 0) {
    if (
      !isWithinCanvasBounds(ear, bounds.width, bounds.height) ||
      !isWithinCanvasBounds(shoulder, bounds.width, bounds.height) ||
      !isWithinCanvasBounds(hip, bounds.width, bounds.height)
    ) {
      return null;
    }
  }

  // 3단계: 보정·검증된 좌표로 목 각도 및 귀-어깨-골반 직선 편차 계산
  const neckAngleDeg =
    Math.round(
      Math.atan2(Math.abs(ear.x - shoulder.x), Math.max(Math.abs(shoulder.y - ear.y), 1)) *
        (180 / Math.PI) *
        10
    ) / 10;

  // 귀-어깨-골반 3점 각도 (일직선이면 180°, 꺾일수록 작아짐 -> 180°와의 편차 계산)
  const v1x = ear.x - shoulder.x;
  const v1y = ear.y - shoulder.y;
  const v2x = hip.x - shoulder.x;
  const v2y = hip.y - shoulder.y;
  const dot = v1x * v2x + v1y * v2y;
  const mag1 = Math.max(Math.hypot(v1x, v1y), 1);
  const mag2 = Math.max(Math.hypot(v2x, v2y), 1);
  const cosTheta = Math.max(-1, Math.min(1, dot / (mag1 * mag2)));
  const innerDeg = Math.acos(cosTheta) * (180 / Math.PI);
  const earShoulderHipAngleDeg = Math.round(Math.abs(180 - innerDeg) * 10) / 10;

  const turtleNeckSuspected = neckAngleDeg >= 15 || earShoulderHipAngleDeg >= 18;
  const overallStatus: SidePostureResult['overallStatus'] = turtleNeckSuspected
    ? 'alert'
    : neckAngleDeg >= 9 || earShoulderHipAngleDeg >= 10
      ? 'caution'
      : 'good';

  const comment = turtleNeckSuspected
    ? '귀가 어깨보다 앞으로 나와 거북목이 의심돼요! 스마트폰이나 책을 볼 때 턱을 살짝 당기고 허리를 펴 보자!'
    : overallStatus === 'caution'
      ? '귀-어깨-골반이 거의 곧지만 고개가 살짝 앞으로 나왔어요. 가슴을 펴는 기지개를 자주 해 보아요!'
      : '귀-어깨-골반이 수직 일직선에 가까워요! 목과 척추가 아주 바르게 서 있어요!';

  const metrics: PostureMetric[] = [
    {
      label: '목(귀-어깨) 수직 각도',
      valueText: `${neckAngleDeg}°`,
      status: neckAngleDeg >= 15 ? 'alert' : neckAngleDeg >= 9 ? 'caution' : 'good',
      statusText:
        neckAngleDeg >= 15 ? '거북목 주의' : neckAngleDeg >= 9 ? '약간 앞으로 나옴' : '목 정렬 바름',
    },
    {
      label: '귀-어깨-골반 일직선 편차',
      valueText: `${earShoulderHipAngleDeg}°`,
      status: earShoulderHipAngleDeg >= 18 ? 'alert' : earShoulderHipAngleDeg >= 10 ? 'caution' : 'good',
      statusText:
        earShoulderHipAngleDeg >= 18
          ? '거북목·굽은 자세 주의'
          : earShoulderHipAngleDeg >= 10
            ? '약간 굽음'
            : '수직 정렬 우수',
    },
  ];

  return {
    imageDataUrl,
    neckAngleDeg,
    earShoulderHipAngleDeg,
    turtleNeckSuspected,
    overallStatus,
    comment,
    metrics,
  };
}

/**
 * 캔버스 위에 MoveNet 관절 포인트 및 연결선 그리기
 * - minScore(기본 0.45) 미만인 keypoint는 점과 연결선 모두 그리지 않아 배경(천장·문틀) 오인식 튀는 현상 차단
 * - side 모드에서는 더 잘 보이는 쪽(좌/우 중 하나)의 귀-어깨-골반-무릎-발목 옆선만 연결하고 가려진 반대쪽은 생략
 */
export function drawPoseOnCanvas(
  ctx: CanvasRenderingContext2D,
  keypoints: poseDetection.Keypoint[],
  options: DrawPoseOptions = {}
): void {
  const mode = options.mode ?? 'front';
  const minScore = options.minScore ?? POSE_DRAW_MIN_SCORE;
  const maxWidth = options.maxWidth ?? ctx.canvas.width;
  const maxHeight = options.maxHeight ?? ctx.canvas.height;

  const isDrawable = (kp?: poseDetection.Keypoint): kp is poseDetection.Keypoint => {
    if (!kp || (kp.score ?? 0) < minScore) return false;
    if (maxWidth > 0 && maxHeight > 0) {
      return isWithinCanvasBounds(kp, maxWidth, maxHeight);
    }
    return Number.isFinite(kp.x) && Number.isFinite(kp.y);
  };

  const drawPoint = (kp: poseDetection.Keypoint) => {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#065f46';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(kp.x, kp.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };

  const drawLine = (kp1: poseDetection.Keypoint, kp2: poseDetection.Keypoint) => {
    ctx.beginPath();
    ctx.moveTo(kp1.x, kp1.y);
    ctx.lineTo(kp2.x, kp2.y);
    ctx.stroke();
  };

  ctx.save();
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 4;

  if (mode === 'side') {
    const visibleSide = selectVisibleSide(keypoints);
    const chainNames = [
      `${visibleSide}_ear`,
      `${visibleSide}_shoulder`,
      `${visibleSide}_hip`,
      `${visibleSide}_knee`,
      `${visibleSide}_ankle`,
    ];
    const chainPoints = chainNames.map((name) => findKp(keypoints, name));

    for (let i = 0; i < chainPoints.length - 1; i += 1) {
      const kp1 = chainPoints[i];
      const kp2 = chainPoints[i + 1];
      if (!isDrawable(kp1) || !isDrawable(kp2)) continue;
      drawLine(kp1, kp2);
    }

    chainPoints.forEach((kp) => {
      if (!isDrawable(kp)) return;
      drawPoint(kp);
    });

    ctx.restore();
    return;
  }

  const pairs = poseDetection.util.getAdjacentPairs(poseDetection.SupportedModels.MoveNet);
  pairs.forEach(([i, j]) => {
    const kp1 = keypoints[i];
    const kp2 = keypoints[j];
    if (!isDrawable(kp1) || !isDrawable(kp2)) return;
    drawLine(kp1, kp2);
  });

  keypoints.forEach((kp) => {
    if (!isDrawable(kp)) return;
    drawPoint(kp);
  });

  ctx.restore();
}
