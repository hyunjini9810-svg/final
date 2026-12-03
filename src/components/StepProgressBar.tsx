import type { StepNumber } from '../types/health';

interface StepProgressBarProps {
  currentStep: StepNumber;
  maxReachedStep: StepNumber;
  onSelectStep: (step: StepNumber) => void;
}

const STEPS: Array<{ step: StepNumber; title: string; emoji: string }> = [
  { step: 1, title: '학생 정보', emoji: '🎒' },
  { step: 2, title: '키·몸무게 BMI', emoji: '📏' },
  { step: 3, title: 'PAPS 기록', emoji: '🏅' },
  { step: 4, title: 'AI 자세 촬영', emoji: '📸' },
  { step: 5, title: '리포트 · 7330', emoji: '🗓️' },
];

export default function StepProgressBar({
  currentStep,
  maxReachedStep,
  onSelectStep,
}: StepProgressBarProps) {
  return (
    <nav aria-label="진행 단계 표시줄" className="w-full">
      <ol className="grid grid-cols-5 gap-2 sm:gap-3">
        {STEPS.map(({ step, title, emoji }) => {
          const isActive = step === currentStep;
          const isDone = step < currentStep;
          const canClick = step <= maxReachedStep;

          return (
            <li key={step}>
              <button
                type="button"
                disabled={!canClick}
                onClick={() => canClick && onSelectStep(step)}
                className={`w-full rounded-2xl border-2 px-2 py-2.5 text-center transition-all flex flex-col items-center gap-1 ${
                  isActive
                    ? 'border-emerald-600 bg-emerald-600 text-white shadow-md scale-[1.02]'
                    : isDone
                      ? 'border-emerald-300 bg-emerald-100 text-emerald-900 hover:bg-emerald-200 cursor-pointer'
                      : 'border-amber-200 bg-amber-50/70 text-slate-400 cursor-not-allowed'
                }`}
              >
                <span className="text-lg sm:text-xl leading-none">{isDone ? '✅' : emoji}</span>
                <span className="text-[11px] sm:text-xs font-extrabold tracking-tight">
                  Step {step}
                </span>
                <span className="hidden sm:block text-xs font-bold leading-tight">{title}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
