import { useEffect, useState } from 'react';
import Step1StudentInfo from './components/Step1StudentInfo';
import Step2BodyBmi from './components/Step2BodyBmi';
import Step3Paps from './components/Step3Paps';
import Step4Posture from './components/Step4Posture';
import Step5ReportAndSchedule from './components/Step5ReportAndSchedule';
import StepProgressBar from './components/StepProgressBar';
import { evaluateBmi, evaluatePapsEvent, SCHOOL_INFO } from './data/standards';
import type { HealthAppState, StepNumber } from './types/health';

const STORAGE_KEY = 'seoul-yeonga-5-health-app-v1';

function createInitialState(): HealthAppState {
  return {
    currentStep: 1,
    student: {
      school: SCHOOL_INFO.schoolName,
      grade: SCHOOL_INFO.grade,
      classNum: '',
      name: '',
      gender: '',
      age: SCHOOL_INFO.defaultAge,
    },
    body: {
      heightCm: '',
      weightKg: '',
      bmiResult: null,
    },
    paps: {
      cardio: { eventId: 'shuttleRun', rawValue: '', evaluation: null },
      strength: { eventId: 'gripStrength', rawValue: '', evaluation: null },
      flexibility: { eventId: 'sitAndReach', rawValue: '', evaluation: null },
      power: { eventId: 'run50m', rawValue: '', evaluation: null },
      bodyComp: { eventId: 'bmiAuto', rawValue: '', evaluation: null },
    },
    posture: {
      skipped: false,
      front: null,
      side: null,
    },
    checkedDays: [false, false, false, false, false, false, false],
  };
}

function loadSavedState(): HealthAppState {
  const fallback = createInitialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<HealthAppState>;
    return {
      ...fallback,
      ...parsed,
      student: { ...fallback.student, ...parsed.student },
      body: { ...fallback.body, ...parsed.body },
      paps: { ...fallback.paps, ...parsed.paps },
      posture: { ...fallback.posture, ...parsed.posture },
      checkedDays:
        Array.isArray(parsed.checkedDays) && parsed.checkedDays.length === 7
          ? parsed.checkedDays
          : fallback.checkedDays,
    };
  } catch {
    return fallback;
  }
}

export default function App() {
  const [state, setState] = useState<HealthAppState>(() => loadSavedState());
  const [maxReachedStep, setMaxReachedStep] = useState<StepNumber>(() => loadSavedState().currentStep);

  // 모든 입력과 진행 상태를 localStorage에 자동 저장
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // 용량 초과 시 이미지를 제외한 데이터라도 저장
      try {
        const slim: HealthAppState = {
          ...state,
          posture: {
            skipped: state.posture.skipped,
            front: state.posture.front ? { ...state.posture.front, imageDataUrl: '' } : null,
            side: state.posture.side ? { ...state.posture.side, imageDataUrl: '' } : null,
          },
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
      } catch {
        // 무시
      }
    }
  }, [state]);

  const goToStep = (nextStep: StepNumber) => {
    setState((prev) => ({ ...prev, currentStep: nextStep }));
    setMaxReachedStep((prevMax) => (nextStep > prevMax ? nextStep : prevMax));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 성별 변경 시 BMI 및 PAPS 등급 자동 재산정
  const handleStudentChange = (student: HealthAppState['student']) => {
    setState((prev) => {
      let nextBody = prev.body;
      const nextPaps = { ...prev.paps };

      const h = Number(prev.body.heightCm);
      const w = Number(prev.body.weightKg);
      if (
        (student.gender === '남' || student.gender === '여') &&
        prev.body.heightCm &&
        prev.body.weightKg &&
        !Number.isNaN(h) &&
        !Number.isNaN(w)
      ) {
        const bmiResult = evaluateBmi(h, w, student.gender);
        nextBody = { ...prev.body, bmiResult };
        nextPaps.bodyComp = {
          eventId: 'bmiAuto',
          rawValue: String(bmiResult.bmi),
          evaluation: {
            grade: bmiResult.papsGrade,
            score: bmiResult.papsScore,
            label: `${bmiResult.papsGrade}등급`,
            description: bmiResult.category,
            colorClass:
              bmiResult.papsGrade === 1
                ? 'bg-emerald-500 text-white'
                : bmiResult.papsGrade === 3
                  ? 'bg-amber-400 text-slate-900'
                  : 'bg-orange-500 text-white',
          },
        };
      }

      if (student.gender === '남' || student.gender === '여') {
        (['cardio', 'strength', 'flexibility', 'power'] as const).forEach((areaId) => {
          const entry = nextPaps[areaId];
          if (entry.rawValue.trim() !== '' && !Number.isNaN(Number(entry.rawValue))) {
            nextPaps[areaId] = {
              ...entry,
              evaluation: evaluatePapsEvent(entry.eventId, Number(entry.rawValue), student.gender),
            };
          }
        });
      }

      return { ...prev, student, body: nextBody, paps: nextPaps };
    });
  };

  // BMI 변경 시 PAPS 신체조성(5번 영역) 자동 연동
  const handleBodyChange = (body: HealthAppState['body']) => {
    setState((prev) => {
      const nextPaps = { ...prev.paps };
      if (body.bmiResult) {
        const b = body.bmiResult;
        nextPaps.bodyComp = {
          eventId: 'bmiAuto',
          rawValue: String(b.bmi),
          evaluation: {
            grade: b.papsGrade,
            score: b.papsScore,
            label: `${b.papsGrade}등급`,
            description: b.category,
            colorClass:
              b.papsGrade === 1
                ? 'bg-emerald-500 text-white'
                : b.papsGrade === 3
                  ? 'bg-amber-400 text-slate-900'
                  : 'bg-orange-500 text-white',
          },
        };
      }
      return { ...prev, body, paps: nextPaps };
    });
  };

  const handleToggleDay = (idx: number) => {
    setState((prev) => {
      const checkedDays = [...prev.checkedDays];
      checkedDays[idx] = !checkedDays[idx];
      return { ...prev, checkedDays };
    });
  };

  const handleReset = () => {
    if (window.confirm('저장된 모든 기록을 지우고 처음부터 다시 시작할까요?')) {
      localStorage.removeItem(STORAGE_KEY);
      const fresh = createInitialState();
      setState(fresh);
      setMaxReachedStep(1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen py-5 px-4 sm:px-6">
      <div className="mx-auto max-w-4xl">
        {/* 상단 서울연가초 테마 헤더 + Step 바 */}
        <header className="mb-6 rounded-3xl border-2 border-emerald-200 bg-white p-5 sm:p-6 shadow-lg no-print">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-amber-400 text-3xl shadow-sm">
                🌱
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-emerald-900">
                  서울연가초 5학년 건강체력 체크
                </h1>
                <p className="text-sm sm:text-base font-bold text-emerald-700">
                  맞춤형 PAPS 체력·BMI·AI 자세 분석 &amp; 서울 7330 운동 플래너
                </p>
              </div>
            </div>
            <span className="rounded-full border border-amber-300 bg-amber-100 px-3.5 py-1.5 text-xs sm:text-sm font-extrabold text-amber-900">
              💾 새로고침해도 기록 자동 저장
            </span>
          </div>

          <StepProgressBar
            currentStep={state.currentStep}
            maxReachedStep={maxReachedStep}
            onSelectStep={goToStep}
          />
        </header>

        <main>
          {state.currentStep === 1 && (
            <Step1StudentInfo
              student={state.student}
              onChange={handleStudentChange}
              onNext={() => goToStep(2)}
            />
          )}

          {state.currentStep === 2 && (
            <Step2BodyBmi
              student={state.student}
              body={state.body}
              onChange={handleBodyChange}
              onPrev={() => goToStep(1)}
              onNext={() => goToStep(3)}
            />
          )}

          {state.currentStep === 3 && (
            <Step3Paps
              student={state.student}
              bmiResult={state.body.bmiResult}
              paps={state.paps}
              onChange={(paps) => setState((prev) => ({ ...prev, paps }))}
              onPrev={() => goToStep(2)}
              onNext={() => goToStep(4)}
            />
          )}

          {state.currentStep === 4 && (
            <Step4Posture
              student={state.student}
              posture={state.posture}
              onChange={(posture) => setState((prev) => ({ ...prev, posture }))}
              onPrev={() => goToStep(3)}
              onNext={() => goToStep(5)}
            />
          )}

          {state.currentStep === 5 && (
            <Step5ReportAndSchedule
              state={state}
              onToggleDay={handleToggleDay}
              onPrev={() => goToStep(4)}
              onReset={handleReset}
            />
          )}
        </main>

        <footer className="mt-6 text-center text-xs sm:text-sm font-bold text-emerald-800/80 no-print">
          서울연가초등학교 5학년 교육용 웹앱 · 모든 기록은 내 기기(localStorage)에만 보관돼요.
        </footer>
      </div>
    </div>
  );
}
