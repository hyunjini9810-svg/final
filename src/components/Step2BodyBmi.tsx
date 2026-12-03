import { useState } from 'react';
import { BODY_LIMITS, evaluateBmi } from '../data/standards';
import type { BodyInfo, BmiResult, StudentInfo } from '../types/health';

interface Step2BodyBmiProps {
  student: StudentInfo;
  body: BodyInfo;
  onChange: (updated: BodyInfo) => void;
  onPrev: () => void;
  onNext: () => void;
}

const TONE_STYLES: Record<BmiResult['tone'], string> = {
  blue: 'border-sky-300 bg-sky-50 text-sky-900',
  emerald: 'border-emerald-400 bg-emerald-50 text-emerald-950',
  amber: 'border-amber-400 bg-amber-50 text-amber-950',
  orange: 'border-orange-400 bg-orange-50 text-orange-950',
};

const BADGE_STYLES: Record<BmiResult['tone'], string> = {
  blue: 'bg-sky-600 text-white',
  emerald: 'bg-emerald-600 text-white',
  amber: 'bg-amber-500 text-slate-950',
  orange: 'bg-orange-600 text-white',
};

export default function Step2BodyBmi({
  student,
  body,
  onChange,
  onPrev,
  onNext,
}: Step2BodyBmiProps) {
  const [errors, setErrors] = useState<{ height?: string; weight?: string }>({});

  const validateAndCalc = (): BmiResult | null => {
    const hStr = body.heightCm.trim();
    const wStr = body.weightKg.trim();
    const h = Number(hStr);
    const w = Number(wStr);
    const nextErrors: { height?: string; weight?: string } = {};

    if (!hStr) {
      nextErrors.height = '키(cm)를 입력해 주세요!';
    } else if (Number.isNaN(h) || h < BODY_LIMITS.heightMin || h > BODY_LIMITS.heightMax) {
      nextErrors.height = `키는 ${BODY_LIMITS.heightMin}~${BODY_LIMITS.heightMax}cm 사이로 다시 확인해 주세요!`;
    }

    if (!wStr) {
      nextErrors.weight = '몸무게(kg)를 입력해 주세요!';
    } else if (Number.isNaN(w) || w < BODY_LIMITS.weightMin || w > BODY_LIMITS.weightMax) {
      nextErrors.weight = `몸무게는 ${BODY_LIMITS.weightMin}~${BODY_LIMITS.weightMax}kg 사이로 다시 확인해 주세요!`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return null;
    }

    setErrors({});
    const result = evaluateBmi(h, w, student.gender);
    onChange({ ...body, bmiResult: result });
    return result;
  };

  const handleFieldChange = (field: 'heightCm' | 'weightKg', value: string) => {
    const nextBody: BodyInfo = { ...body, [field]: value };
    const h = Number(nextBody.heightCm);
    const w = Number(nextBody.weightKg);

    // 유효 범위이면 실시간으로 BMI 결과 갱신
    if (
      nextBody.heightCm.trim() &&
      nextBody.weightKg.trim() &&
      !Number.isNaN(h) &&
      !Number.isNaN(w) &&
      h >= BODY_LIMITS.heightMin &&
      h <= BODY_LIMITS.heightMax &&
      w >= BODY_LIMITS.weightMin &&
      w <= BODY_LIMITS.weightMax
    ) {
      nextBody.bmiResult = evaluateBmi(h, w, student.gender);
    } else {
      nextBody.bmiResult = null;
    }

    onChange(nextBody);
    setErrors((prev) => ({
      ...prev,
      [field === 'heightCm' ? 'height' : 'weight']: undefined,
    }));
  };

  const handleNext = () => {
    const res = validateAndCalc();
    if (!res) return;
    onNext();
  };

  const bmiRes = body.bmiResult;

  return (
    <section className="rounded-3xl border-2 border-emerald-200 bg-white p-6 sm:p-8 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-4 py-1.5 text-sm font-extrabold text-amber-900">
          <span>Step 2</span>
          <span>·</span>
          <span>신체 정보 & BMI 계산</span>
        </div>
        <span className="rounded-full bg-emerald-100 px-3.5 py-1 text-sm font-extrabold text-emerald-900">
          👤 {student.grade}학년 {student.classNum}반 {student.name} ({student.gender === '남' ? '남학생' : '여학생'})
        </span>
      </div>

      <h2 className="text-2xl sm:text-3xl font-bold text-emerald-900 mb-2">
        📏 키와 몸무게를 재어 볼까요?
      </h2>
      <p className="text-base sm:text-lg text-slate-600 mb-6">
        숫자를 입력하면 체질량지수(BMI)를 자동으로 계산해서 결과를 보여줄게요!
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label htmlFor="body-height" className="block text-base font-extrabold text-slate-800 mb-2">
            키 (cm) <span className="text-rose-500 text-sm">*100 ~ 200cm</span>
          </label>
          <div className="relative">
            <input
              id="body-height"
              type="number"
              step="0.1"
              min={BODY_LIMITS.heightMin}
              max={BODY_LIMITS.heightMax}
              placeholder="예: 145.5"
              value={body.heightCm}
              onChange={(e) => handleFieldChange('heightCm', e.target.value)}
              className={`w-full rounded-2xl border-2 bg-white px-4 py-3.5 pr-14 text-lg font-bold text-slate-800 focus:outline-none focus:ring-4 focus:ring-emerald-200 ${
                errors.height ? 'border-rose-500' : 'border-emerald-300 focus:border-emerald-500'
              }`}
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 font-extrabold text-slate-500">
              cm
            </span>
          </div>
          {errors.height && (
            <p className="mt-1.5 text-sm font-bold text-rose-600" role="alert">
              {errors.height}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="body-weight" className="block text-base font-extrabold text-slate-800 mb-2">
            몸무게 (kg) <span className="text-rose-500 text-sm">*15 ~ 120kg</span>
          </label>
          <div className="relative">
            <input
              id="body-weight"
              type="number"
              step="0.1"
              min={BODY_LIMITS.weightMin}
              max={BODY_LIMITS.weightMax}
              placeholder="예: 38.2"
              value={body.weightKg}
              onChange={(e) => handleFieldChange('weightKg', e.target.value)}
              className={`w-full rounded-2xl border-2 bg-white px-4 py-3.5 pr-14 text-lg font-bold text-slate-800 focus:outline-none focus:ring-4 focus:ring-emerald-200 ${
                errors.weight ? 'border-rose-500' : 'border-emerald-300 focus:border-emerald-500'
              }`}
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 font-extrabold text-slate-500">
              kg
            </span>
          </div>
          {errors.weight && (
            <p className="mt-1.5 text-sm font-bold text-rose-600" role="alert">
              {errors.weight}
            </p>
          )}
        </div>
      </div>

      <div className="mt-5 flex justify-center">
        <button
          type="button"
          onClick={validateAndCalc}
          className="rounded-2xl bg-amber-400 hover:bg-amber-500 active:scale-[0.98] px-6 py-3 text-base font-extrabold text-slate-900 shadow transition cursor-pointer"
        >
          ✨ 내 BMI 결과 확인하기
        </button>
      </div>

      {bmiRes && (
        <div
          id="bmi-result-card"
          className={`mt-6 rounded-3xl border-2 p-6 transition-all ${TONE_STYLES[bmiRes.tone]}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="text-5xl" aria-hidden="true">
                {bmiRes.emoji}
              </span>
              <div>
                <p className="text-sm font-bold opacity-80">나의 체질량지수 (BMI)</p>
                <p className="text-3xl sm:text-4xl font-extrabold font-display">
                  {bmiRes.bmi.toFixed(1)}{' '}
                  <span className="text-base font-bold">kg/m²</span>
                </p>
              </div>
            </div>
            <div className="text-right">
              <span
                className={`inline-block rounded-full px-5 py-2 text-xl font-extrabold shadow-sm ${BADGE_STYLES[bmiRes.tone]}`}
              >
                {bmiRes.category}
              </span>
              <p className="mt-1 text-xs font-bold opacity-75">
                초등 5학년 {student.gender === '남' ? '남학생' : '여학생'} 기준
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2 text-center text-xs sm:text-sm font-extrabold">
            {(['저체중', '정상', '과체중', '비만'] as const).map((cat) => (
              <div
                key={cat}
                className={`rounded-xl py-2 border-2 ${
                  bmiRes.category === cat
                    ? 'border-slate-900 bg-white shadow-sm scale-[1.03]'
                    : 'border-transparent bg-white/50 opacity-50'
                }`}
              >
                {cat}
              </div>
            ))}
          </div>

          <p className="mt-4 text-base sm:text-lg font-bold">{bmiRes.message}</p>
        </div>
      )}

      <div className="mt-8 flex flex-wrap justify-between gap-3">
        <button
          type="button"
          onClick={onPrev}
          className="rounded-2xl border-2 border-slate-300 bg-white hover:bg-slate-50 px-6 py-4 text-base font-extrabold text-slate-700 cursor-pointer"
        >
          👈 이전 단계
        </button>
        <button
          type="button"
          onClick={handleNext}
          className="rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] px-8 py-4 text-lg font-extrabold text-white shadow-lg transition cursor-pointer"
        >
          다음 단계로 (PAPS 기록 입력) 👉
        </button>
      </div>
    </section>
  );
}
