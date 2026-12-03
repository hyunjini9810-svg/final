import type {
  BmiCategory,
  BmiResult,
  Gender,
  PapsAreaId,
  PapsEvaluation,
  PapsRecords,
  PostureState,
  ScheduleDay,
} from '../types/health';

export const SCHOOL_INFO = {
  schoolName: '서울연가초등학교',
  grade: 5,
  classCount: 10, // 1~10반
  defaultAge: 11,
};

export const BODY_LIMITS = {
  heightMin: 100,
  heightMax: 200,
  weightMin: 15,
  weightMax: 120,
};

interface GradeBound {
  min: number | null;
  max: number | null;
}

export interface PapsEventDef {
  id: string;
  name: string;
  unit: string;
  direction: 'higher' | 'lower';
  inputMode?: 'number' | 'minsec';
  minInput: number;
  maxInput: number;
  step: string;
  example: string;
  hint: string;
  thresholds: {
    male: Record<1 | 2 | 3 | 4 | 5, GradeBound>;
    female: Record<1 | 2 | 3 | 4 | 5, GradeBound>;
  };
}

export interface PapsAreaDef {
  id: PapsAreaId;
  name: string;
  icon: string;
  description: string;
  events: PapsEventDef[];
}

export const PAPS_GRADE_META: Record<
  1 | 2 | 3 | 4 | 5,
  { label: string; description: string; colorClass: string; badgeHex: string }
> = {
  1: { label: '1등급', description: '아주 우수해요', colorClass: 'bg-emerald-500 text-white', badgeHex: '#10b981' },
  2: { label: '2등급', description: '우수해요', colorClass: 'bg-lime-500 text-white', badgeHex: '#84cc16' },
  3: { label: '3등급', description: '보통이에요', colorClass: 'bg-amber-400 text-slate-900', badgeHex: '#facc15' },
  4: { label: '4등급', description: '노력이 필요해요', colorClass: 'bg-orange-500 text-white', badgeHex: '#f97316' },
  5: { label: '5등급', description: '기초 체력을 키워요', colorClass: 'bg-rose-500 text-white', badgeHex: '#f43f5e' },
};

export const PAPS_AREAS: PapsAreaDef[] = [
  {
    id: 'cardio',
    name: '심폐지구력',
    icon: '❤️',
    description: '오래 움직여도 지치지 않는 튼튼한 심장과 폐의 힘이에요.',
    events: [
      {
        id: 'shuttleRun',
        name: '셔틀런 (왕복오래달리기)',
        unit: '회',
        direction: 'higher',
        minInput: 0,
        maxInput: 300,
        step: '1',
        example: '예: 55',
        hint: '신호음에 맞춰 왕복한 횟수를 입력해요.',
        thresholds: {
          male: {
            1: { min: 100, max: null },
            2: { min: 73, max: 99 },
            3: { min: 50, max: 72 },
            4: { min: 29, max: 49 },
            5: { min: null, max: 28 },
          },
          female: {
            1: { min: 85, max: null },
            2: { min: 63, max: 84 },
            3: { min: 45, max: 62 },
            4: { min: 23, max: 44 },
            5: { min: null, max: 22 },
          },
        },
      },
      {
        id: 'runWalk1000',
        name: '오래달리기-걷기 (1000m)',
        unit: '초',
        direction: 'lower',
        inputMode: 'minsec',
        minInput: 60,
        maxInput: 1800,
        step: '1',
        example: '예: 6분 10초',
        hint: '분과 초를 입력하면 자동으로 초로 계산해요. 기록이 짧을수록 좋아요!',
        thresholds: {
          male: {
            1: { min: null, max: 281 },
            2: { min: 282, max: 324 },
            3: { min: 325, max: 409 },
            4: { min: 410, max: 479 },
            5: { min: 480, max: null },
          },
          female: {
            1: { min: null, max: 299 },
            2: { min: 300, max: 359 },
            3: { min: 360, max: 441 },
            4: { min: 442, max: 501 },
            5: { min: 502, max: null },
          },
        },
      },
    ],
  },
  {
    id: 'strength',
    name: '근력 및 근지구력',
    icon: '💪',
    description: '몸의 근육이 힘차게 버티고 움직이는 능력이에요.',
    events: [
      {
        id: 'gripStrength',
        name: '악력 검사',
        unit: 'kg',
        direction: 'higher',
        minInput: 1,
        maxInput: 80,
        step: '0.1',
        example: '예: 18.5',
        hint: '악력기로 잰 기록(kg)을 소수점 한 자리까지 입력해요.',
        thresholds: {
          male: {
            1: { min: 31.0, max: null },
            2: { min: 23.0, max: 30.9 },
            3: { min: 17.0, max: 22.9 },
            4: { min: 12.5, max: 16.9 },
            5: { min: null, max: 12.4 },
          },
          female: {
            1: { min: 29.0, max: null },
            2: { min: 19.0, max: 28.9 },
            3: { min: 15.5, max: 18.9 },
            4: { min: 12.0, max: 15.4 },
            5: { min: null, max: 11.9 },
          },
        },
      },
      {
        id: 'curlUp',
        name: '윗몸 말아올리기',
        unit: '회',
        direction: 'higher',
        minInput: 0,
        maxInput: 200,
        step: '1',
        example: '예: 28',
        hint: '신호에 맞춰 성공한 총 횟수를 입력해요.',
        thresholds: {
          male: {
            1: { min: 80, max: null },
            2: { min: 40, max: 79 },
            3: { min: 22, max: 39 },
            4: { min: 10, max: 21 },
            5: { min: null, max: 9 },
          },
          female: {
            1: { min: 60, max: null },
            2: { min: 36, max: 59 },
            3: { min: 23, max: 35 },
            4: { min: 7, max: 22 },
            5: { min: null, max: 6 },
          },
        },
      },
    ],
  },
  {
    id: 'flexibility',
    name: '유연성',
    icon: '🤸',
    description: '허리와 관절이 부드럽게 잘 늘어나는 정도예요.',
    events: [
      {
        id: 'sitAndReach',
        name: '앉아윗몸앞굽히기',
        unit: 'cm',
        direction: 'higher',
        minInput: -30,
        maxInput: 50,
        step: '0.1',
        example: '예: 4.5 (또는 -2.0)',
        hint: '발끝보다 덜 닿았다면 마이너스(-)를 붙여서 입력해요.',
        thresholds: {
          male: {
            1: { min: 8.0, max: null },
            2: { min: 5.0, max: 7.9 },
            3: { min: 1.0, max: 4.9 },
            4: { min: -4.0, max: 0.9 },
            5: { min: null, max: -4.1 },
          },
          female: {
            1: { min: 10.0, max: null },
            2: { min: 7.0, max: 9.9 },
            3: { min: 5.0, max: 6.9 },
            4: { min: 0.1, max: 4.9 },
            5: { min: null, max: 0 },
          },
        },
      },
      {
        id: 'comprehensiveFlex',
        name: '종합 유연성 검사',
        unit: '점',
        direction: 'higher',
        minInput: 0,
        maxInput: 8,
        step: '1',
        example: '예: 6',
        hint: '유연성 동작 성공 점수(0~8점)를 입력해요.',
        thresholds: {
          male: {
            1: { min: 8, max: null },
            2: { min: 7, max: 7 },
            3: { min: 6, max: 6 },
            4: { min: 5, max: 5 },
            5: { min: null, max: 4 },
          },
          female: {
            1: { min: 8, max: null },
            2: { min: 7, max: 7 },
            3: { min: 6, max: 6 },
            4: { min: 5, max: 5 },
            5: { min: null, max: 4 },
          },
        },
      },
    ],
  },
  {
    id: 'power',
    name: '순발력',
    icon: '⚡',
    description: '짧은 순간에 빠르고 힘차게 튀어나가는 능력이에요.',
    events: [
      {
        id: 'run50m',
        name: '50m 달리기',
        unit: '초',
        direction: 'lower',
        minInput: 4,
        maxInput: 30,
        step: '0.01',
        example: '예: 9.85',
        hint: '기록이 짧을수록(더 빠를수록) 높은 점수를 받아요!',
        thresholds: {
          male: {
            1: { min: null, max: 8.5 },
            2: { min: 8.51, max: 9.4 },
            3: { min: 9.41, max: 10.2 },
            4: { min: 10.21, max: 13.2 },
            5: { min: 13.21, max: null },
          },
          female: {
            1: { min: null, max: 8.9 },
            2: { min: 8.91, max: 9.9 },
            3: { min: 9.91, max: 10.7 },
            4: { min: 10.71, max: 13.0 },
            5: { min: 13.01, max: null },
          },
        },
      },
      {
        id: 'standingLongJump',
        name: '제자리멀리뛰기',
        unit: 'cm',
        direction: 'higher',
        minInput: 30,
        maxInput: 300,
        step: '0.1',
        example: '예: 145.5',
        hint: '멀리 뛴 거리(cm)를 입력해요.',
        thresholds: {
          male: {
            1: { min: 180.1, max: null },
            2: { min: 159.1, max: 180 },
            3: { min: 141.1, max: 159 },
            4: { min: 111.1, max: 141 },
            5: { min: null, max: 111 },
          },
          female: {
            1: { min: 170.1, max: null },
            2: { min: 139.1, max: 170 },
            3: { min: 123.1, max: 139 },
            4: { min: 100.1, max: 123 },
            5: { min: null, max: 100 },
          },
        },
      },
    ],
  },
];

export function evaluateBmi(heightCm: number, weightKg: number, gender: Gender): BmiResult {
  const heightM = heightCm / 100;
  const bmi = Math.round((weightKg / (heightM * heightM)) * 10) / 10;
  const isMale = gender === '남';

  // 초등 5학년 성별 체질량지수 기준
  const underMax = isMale ? 14.3 : 14.6;
  const normalMax = isMale ? 20.9 : 21.7;
  const overMax = isMale ? 23.3 : 24.4;
  const severeMin = isMale ? 33.4 : 34.6;

  let category: BmiCategory;
  let detailLabel: string;
  let papsGrade: 1 | 2 | 3 | 4 | 5;
  let papsScore: number;
  let emoji: string;
  let tone: BmiResult['tone'];
  let message: string;

  if (bmi <= underMax) {
    category = '저체중';
    detailLabel = '저체중(마름)';
    papsGrade = 3;
    papsScore = 12;
    emoji = '🌱';
    tone = 'blue';
    message = '무럭무럭 자라는 시기예요! 영양가 있는 음식을 골고루 먹고 가벼운 근력 운동을 해보자!';
  } else if (bmi <= normalMax) {
    category = '정상';
    detailLabel = '정상체중';
    papsGrade = 1;
    papsScore = 20;
    emoji = '🌟';
    tone = 'emerald';
    message = '키와 몸무게의 균형이 아주 멋져요! 지금처럼 규칙적으로 움직이고 골고루 먹어요!';
  } else if (bmi <= overMax) {
    category = '과체중';
    detailLabel = '과체중';
    papsGrade = 3;
    papsScore = 12;
    emoji = '🏃';
    tone = 'amber';
    message = '조금만 더 활발히 움직이면 금방 균형이 맞아요! 매일 30분씩 신나게 걸어 보자!';
  } else {
    category = '비만';
    detailLabel = bmi >= severeMin ? '비만 (집중 관리)' : '비만';
    papsGrade = bmi >= severeMin ? 5 : 4;
    papsScore = bmi >= severeMin ? 4 : 8;
    emoji = '💪';
    tone = 'orange';
    message = '몸에 무리가 가지 않는 걷기·자전거부터 조금씩 시작해 보면 몸이 훨씬 가벼워질 거예요!';
  }

  return {
    bmi,
    category,
    detailLabel,
    papsGrade,
    papsScore,
    emoji,
    tone,
    message,
  };
}

export function evaluatePapsEvent(
  eventId: string,
  value: number,
  gender: Gender
): PapsEvaluation | null {
  let ev: PapsEventDef | undefined;
  for (const area of PAPS_AREAS) {
    const found = area.events.find((e) => e.id === eventId);
    if (found) {
      ev = found;
      break;
    }
  }
  if (!ev) return null;

  const table = gender === '여' ? ev.thresholds.female : ev.thresholds.male;
  let grade: 1 | 2 | 3 | 4 | 5 = 3;

  if (ev.direction === 'higher') {
    const order: Array<5 | 4 | 3 | 2 | 1> = [5, 4, 3, 2, 1];
    grade = 1;
    for (const g of order) {
      const bound = table[g];
      if (bound.max === null || value <= bound.max) {
        grade = g;
        break;
      }
    }
  } else {
    const order: Array<1 | 2 | 3 | 4 | 5> = [1, 2, 3, 4, 5];
    grade = 5;
    for (const g of order) {
      const bound = table[g];
      if (bound.max === null || value <= bound.max) {
        grade = g;
        break;
      }
    }
  }

  // 등급 내 위치에 따른 20점 만점 환산 (1등급: 17~20, 2등급: 13~16, 3등급: 9~12, 4등급: 5~8, 5등급: 1~4)
  const baseScoreByGrade: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 20,
    2: 16,
    3: 12,
    4: 8,
    5: 4,
  };

  let score = baseScoreByGrade[grade];
  const bound = table[grade];
  if (bound.min !== null && bound.max !== null && bound.max > bound.min) {
    const ratio =
      ev.direction === 'higher'
        ? (value - bound.min) / (bound.max - bound.min)
        : (bound.max - value) / (bound.max - bound.min);
    const clamped = Math.max(0, Math.min(1, ratio));
    const minBand = (5 - grade) * 4 + 1; // 5등급:1, 4등급:5, 3등급:9, 2등급:13
    score = Math.round(minBand + clamped * 3);
  }

  const meta = PAPS_GRADE_META[grade];
  return {
    grade,
    score,
    label: meta.label,
    description: meta.description,
    colorClass: meta.colorClass,
  };
}

export function computeTotalPaps(paps: PapsRecords): {
  totalScore: number;
  overallGrade: 1 | 2 | 3 | 4 | 5;
} {
  const scores = (Object.values(paps) as PapsRecords[PapsAreaId][]).map(
    (entry) => entry.evaluation?.score ?? 0
  );
  const totalScore = scores.reduce((sum, s) => sum + s, 0);

  let overallGrade: 1 | 2 | 3 | 4 | 5 = 5;
  if (totalScore >= 80) overallGrade = 1;
  else if (totalScore >= 60) overallGrade = 2;
  else if (totalScore >= 40) overallGrade = 3;
  else if (totalScore >= 20) overallGrade = 4;

  return { totalScore, overallGrade };
}

export function generateSeoul7330Schedule(
  paps: PapsRecords,
  bmiResult: BmiResult | null,
  posture: PostureState
): { days: ScheduleDay[]; weakAreas: string[]; summaryFocus: string } {
  const areaNames: Record<PapsAreaId, string> = {
    cardio: '심폐지구력',
    strength: '근력·근지구력',
    flexibility: '유연성',
    power: '순발력',
    bodyComp: '신체조성',
  };

  const weakIds: PapsAreaId[] = [];
  (['cardio', 'strength', 'flexibility', 'power'] as PapsAreaId[]).forEach((id) => {
    const g = paps[id].evaluation?.grade;
    if (g && g >= 4) weakIds.push(id);
  });

  // 약점 영역이 없으면 가장 점수가 낮은 1~2개 영역도 가볍게 보강 추천
  if (weakIds.length === 0) {
    const sorted = (['cardio', 'strength', 'flexibility', 'power'] as PapsAreaId[]).sort(
      (a, b) => (paps[a].evaluation?.score ?? 20) - (paps[b].evaluation?.score ?? 20)
    );
    if ((paps[sorted[0]].evaluation?.score ?? 20) < 17) {
      weakIds.push(sorted[0]);
    }
  }

  const weakAreas = weakIds.map((id) => areaNames[id]);
  const postureCareNeeded =
    Boolean(posture.front?.scoliosisSuspected) || Boolean(posture.side?.turtleNeckSuspected);
  const isOverweightOrObese = bmiResult?.category === '과체중' || bmiResult?.category === '비만';

  const pool: Array<{ focus: string; main: string }> = [];
  if (isOverweightOrObese) {
    pool.push({
      focus: '유산소 체중 관리',
      main: '관절에 무리 없는 빠르게 걷기 또는 자전거 타기 (20분)',
    });
  }
  weakIds.forEach((id) => {
    if (id === 'cardio') {
      pool.push({
        focus: '심폐지구력 키우기',
        main: '신나는 음악과 함께 줄넘기·제자리 뛰기 인터벌 (20분)',
      });
    } else if (id === 'strength') {
      pool.push({
        focus: '근력 쑥쑥',
        main: '스쿼트·플랭크·무릎 대고 팔굽혀펴기 3세트 (20분)',
      });
    } else if (id === 'flexibility') {
      pool.push({
        focus: '유연성 쭉쭉',
        main: '어린이 요가 + 앉아 윗몸 앞으로 굽히기 스트레칭 (20분)',
      });
    } else if (id === 'power') {
      pool.push({
        focus: '순발력 점프',
        main: '짧은 왕복 달리기 놀이 + 제자리 멀리뛰기 연습 (20분)',
      });
    }
  });
  if (postureCareNeeded) {
    pool.push({
      focus: '바른 자세·거북목 교정',
      main: '벽에 등 대고 서기 + 고양이-소 등 스트레칭 + 턱 당기기 운동 (20분)',
    });
  }
  if (pool.length === 0) {
    pool.push(
      { focus: '즐거운 전신 스포츠', main: '좋아하는 줄넘기·배드민턴 또는 축구 놀이 (20분)' },
      { focus: '활기찬 체력 유지', main: '가족과 산책로 빠르게 걷기 + 전신 스트레칭 (20분)' }
    );
  }

  // 서울 7330: 일주일 3번 이상(4일 배정: 월·수·금·토), 하루 30분(준비5 + 본20 + 정리5)
  const workoutIndices = weakIds.length >= 2 || isOverweightOrObese ? [0, 1, 3, 4, 5] : [0, 2, 4, 5];
  const dayNames = ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일'];
  const warmups = [
    '목·어깨·무릎·발목 돌리기 + 제자리 걷기 (5분)',
    '팔 크게 돌리기 + 기지개 켜며 숨 크게 쉬기 (5분)',
  ];
  const cooldowns = [
    '종아리·허벅지 천천히 늘리기 + 심호흡 (5분)',
    '어깨 힘 빼고 턴 뒤 허리·목 부드럽게 풀기 (5분)',
  ];

  let pIdx = 0;
  const days: ScheduleDay[] = dayNames.map((dayName, idx) => {
    if (workoutIndices.includes(idx)) {
      const picked = pool[pIdx % pool.length];
      pIdx += 1;
      return {
        dayName,
        isWorkout: true,
        focusTag: picked.focus,
        warmup: warmups[idx % warmups.length],
        mainWorkout: picked.main,
        cooldown: cooldowns[idx % cooldowns.length],
        restTip: '',
      };
    }

    return {
      dayName,
      isWorkout: false,
      focusTag: '휴식 · 바른 자세',
      warmup: '',
      mainWorkout: '',
      cooldown: '',
      restTip: postureCareNeeded
        ? '5분 목·어깨 기지개 켜고 물 충분히 마시며 푹 쉬어요!'
        : '근육이 자라는 시간! 바른 자세로 앉고 일찍 잠자리에 들어요.',
    };
  });

  const summaryFocus =
    weakAreas.length > 0
      ? `약점 영역(${weakAreas.join(', ')})을 집중 보완하도록 구성했어요!`
      : '모든 영역이 고르게 튼튼해서 즐겁게 체력을 유지하는 스케줄을 짰어요!';

  return { days, weakAreas, summaryFocus };
}
