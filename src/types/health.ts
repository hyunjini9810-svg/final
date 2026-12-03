export type Gender = '남' | '여' | '';

export type StepNumber = 1 | 2 | 3 | 4 | 5;

export interface StudentInfo {
  school: string;
  grade: number;
  classNum: string;
  name: string;
  gender: Gender;
  age: number;
}

export type BmiCategory = '저체중' | '정상' | '과체중' | '비만';

export interface BmiResult {
  bmi: number;
  category: BmiCategory;
  detailLabel: string;
  papsGrade: 1 | 2 | 3 | 4 | 5;
  papsScore: number; // 20점 만점
  emoji: string;
  message: string;
  tone: 'blue' | 'emerald' | 'amber' | 'orange';
}

export interface BodyInfo {
  heightCm: string;
  weightKg: string;
  bmiResult: BmiResult | null;
}

export type PapsAreaId = 'cardio' | 'strength' | 'flexibility' | 'power' | 'bodyComp';

export interface PapsEvaluation {
  grade: 1 | 2 | 3 | 4 | 5;
  score: number; // 20점 만점
  label: string;
  description: string;
  colorClass: string;
}

export interface PapsAreaEntry {
  eventId: string;
  rawValue: string;
  minutes?: string;
  seconds?: string;
  evaluation: PapsEvaluation | null;
}

export type PapsRecords = Record<PapsAreaId, PapsAreaEntry>;

export interface PostureMetric {
  label: string;
  valueText: string;
  status: 'good' | 'caution' | 'alert';
  statusText: string;
}

export interface FrontPostureResult {
  imageDataUrl: string;
  shoulderDiffPercent: number;
  pelvisDiffPercent: number;
  shoulderWarning: string;
  scoliosisSuspected: boolean;
  overallStatus: 'good' | 'caution' | 'alert';
  comment: string;
  metrics: PostureMetric[];
}

export interface SidePostureResult {
  imageDataUrl: string;
  neckAngleDeg: number;
  earShoulderHipAngleDeg: number;
  turtleNeckSuspected: boolean;
  overallStatus: 'good' | 'caution' | 'alert';
  comment: string;
  metrics: PostureMetric[];
}

export interface PostureState {
  skipped: boolean;
  front: FrontPostureResult | null;
  side: SidePostureResult | null;
}

export type ExerciseAreaId = 'cardio' | 'strength' | 'flexibility' | 'power';

export type ExerciseDifficulty = '쉬움' | '보통' | '도전';

export interface ExerciseItem {
  id: string;
  areaId: ExerciseAreaId;
  areaLabel: string;
  name: string;
  description: string;
  steps: string[];
  recommendedVolume: string;
  durationMinutes: number;
  difficulty: ExerciseDifficulty;
  bubbleTip: string;
  illustrationId: string;
}

export interface ScheduledExercise {
  exercise: ExerciseItem;
  reason: string;
  assignedMinutes: number;
}

export interface ScheduleDay {
  dayName: string;
  isWorkout: boolean;
  focusTag: string;
  purposeAreas: string[];
  totalMinutes: number;
  exercises: ScheduledExercise[];
  restTip: string;
}

export interface HealthAppState {
  currentStep: StepNumber;
  student: StudentInfo;
  body: BodyInfo;
  paps: PapsRecords;
  posture: PostureState;
  checkedDays: boolean[];
}
