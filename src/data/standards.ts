import type {
  BmiCategory,
  BmiResult,
  ExerciseAreaId,
  Gender,
  PapsAreaId,
  PapsEvaluation,
  PapsRecords,
  PostureState,
  ScheduleDay,
  ScheduledExercise,
} from '../types/health';
import { getExerciseById, getExercisesByArea } from './exercises';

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
            4: { min: 1.0, max: 4.9 },
            5: { min: null, max: 0.9 },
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

  // PAPS 4개 실기 영역을 등급(높은 숫자=낮은 등급) 내림차순, 점수 오름차순으로 정렬하여
  // 가장 약한 1~2개 영역을 우선 보완 대상으로 선택
  const rankedAreas = (['cardio', 'strength', 'flexibility', 'power'] as ExerciseAreaId[]).sort(
    (a, b) => {
      const ga = paps[a].evaluation?.grade ?? 3;
      const gb = paps[b].evaluation?.grade ?? 3;
      if (gb !== ga) return gb - ga;
      const sa = paps[a].evaluation?.score ?? 12;
      const sb = paps[b].evaluation?.score ?? 12;
      return sa - sb;
    }
  );

  // 4~5등급 영역이 있으면 최대 2개, 모두 1~3등급이면 점수가 가장 낮은 1~2개 영역 선택
  const lowGradeIds = rankedAreas.filter((id) => (paps[id].evaluation?.grade ?? 3) >= 4);
  const selectedWeakIds: ExerciseAreaId[] =
    lowGradeIds.length > 0 ? lowGradeIds.slice(0, 2) : rankedAreas.slice(0, 2);

  // BMI가 과체중/비만이면 심폐지구력(유산소) 보완을 함께 포함
  const isOverweightOrObese = bmiResult?.category === '과체중' || bmiResult?.category === '비만';
  if (isOverweightOrObese && !selectedWeakIds.includes('cardio')) {
    selectedWeakIds.unshift('cardio');
    if (selectedWeakIds.length > 2) selectedWeakIds.pop();
  }

  const weakAreas =
    lowGradeIds.length > 0
      ? lowGradeIds.map((id) => areaNames[id])
      : selectedWeakIds.map((id) => areaNames[id]);

  const postureCareNeeded =
    Boolean(posture.front?.scoliosisSuspected) || Boolean(posture.side?.turtleNeckSuspected);

  // 자세 이상 소견 시 매일 배정할 유연성·척추 교정 동작
  const cobraExercise = getExerciseById('flex-cobra');
  const armTwistExercise = getExerciseById('flex-arm-twist');
  const postureDailyExercises = [cobraExercise, armTwistExercise].filter(
    (item): item is NonNullable<typeof item> => Boolean(item)
  );

  // 서울 7330 원칙: 7일 중 4일(월·수·금·토) 운동일 배정(주 3회 이상), 매회 30분 이상
  const workoutIndices =
    lowGradeIds.length >= 2 || isOverweightOrObese ? [0, 1, 3, 4, 5] : [0, 2, 4, 5];
  const dayNames = ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일'];

  const primaryPool = getExercisesByArea(selectedWeakIds[0]);
  const secondaryPool = getExercisesByArea(selectedWeakIds[1] ?? 'flexibility');
  const finisherPool = getExercisesByArea('flexibility');

  let p1 = 0;
  let p2 = 0;
  let pf = 0;

  const days: ScheduleDay[] = dayNames.map((dayName, idx) => {
    if (workoutIndices.includes(idx)) {
      const ex1 = primaryPool[p1 % primaryPool.length];
      p1 += 1;

      const ex2Candidates = secondaryPool.filter((e) => e.id !== ex1.id);
      const ex2 = ex2Candidates[p2 % ex2Candidates.length] ?? secondaryPool[0];
      p2 += 1;

      // 자세 이상 소견이 있으면 '엎드려 허리 뒤로 젖히기' 또는 '양팔 벌려 몸통 비틀기'를 매일 추가
      let ex3 = postureCareNeeded
        ? postureDailyExercises[idx % postureDailyExercises.length]
        : finisherPool.filter((e) => e.id !== ex1.id && e.id !== ex2.id)[
            pf % Math.max(1, finisherPool.length - 1)
          ] ?? finisherPool[0];
      if (!ex3 || ex3.id === ex1.id || ex3.id === ex2.id) {
        ex3 = finisherPool.find((e) => e.id !== ex1.id && e.id !== ex2.id) ?? finisherPool[0];
      }
      pf += 1;

      const dayExercises: ScheduledExercise[] = [
        {
          exercise: ex1,
          assignedMinutes: 10,
          reason: `${areaNames[ex1.areaId]}을(를) 튼튼하게 키우기 위해 추천해요!`,
        },
        {
          exercise: ex2,
          assignedMinutes: 10,
          reason: `${areaNames[ex2.areaId]}을(를) 함께 보완해 균형을 맞춰요!`,
        },
        {
          exercise: ex3,
          assignedMinutes: 10,
          reason: postureCareNeeded
            ? '자세 분석 결과 바른 척추·목 정렬을 위해 매일 추가했어요!'
            : '마무리 유연성과 바른 자세 유지를 위해 추천해요!',
        },
      ];

      const purposeAreas = Array.from(
        new Set(dayExercises.map((d) => areaNames[d.exercise.areaId]))
      );
      const totalMinutes = dayExercises.reduce((sum, item) => sum + item.assignedMinutes, 0);

      return {
        dayName,
        isWorkout: true,
        focusTag: `${purposeAreas.slice(0, 2).join(' + ')} 보완`,
        purposeAreas,
        totalMinutes,
        exercises: dayExercises,
        restTip: '',
      };
    }

    // 휴식일에도 자세 이상 소견이 있으면 가벼운 척추·유연성 교정 동작을 매일 배정
    if (postureCareNeeded && postureDailyExercises.length > 0) {
      const dailyPosture = postureDailyExercises[idx % postureDailyExercises.length];
      return {
        dayName,
        isWorkout: false,
        focusTag: '매일 바른 자세 교정',
        purposeAreas: ['유연성 · 자세 교정'],
        totalMinutes: 10,
        exercises: [
          {
            exercise: dailyPosture,
            assignedMinutes: 10,
            reason: '자세 이상 소견(척추·거북목 주의) 예방을 위해 휴식일에도 가볍게 매일 해요!',
          },
        ],
        restTip: '자세 교정 스트레칭 10분만 부드럽게 따라 하고 푹 쉬어요!',
      };
    }

    return {
      dayName,
      isWorkout: false,
      focusTag: '휴식 · 수면 회복',
      purposeAreas: ['휴식 및 회복'],
      totalMinutes: 0,
      exercises: [],
      restTip: '근육이 쑥쑥 자라는 날! 물 충분히 마시고 일찍 잠자리에 들어요.',
    };
  });

  const summaryFocus =
    lowGradeIds.length > 0
      ? `PAPS에서 보완이 필요한 [${weakAreas.join(', ')}] 중심의 교과서 실제 동작으로 하루 30분 이상 구성했어요!`
      : `가장 보강하면 좋은 [${weakAreas.join(', ')}] 동작을 조합해 하루 30분 서울 7330 스케줄을 만들었어요!`;

  return { days, weakAreas, summaryFocus };
}
