import { useState } from 'react';
import {
  computeTotalPaps,
  evaluatePapsEvent,
  PAPS_AREAS,
  PAPS_GRADE_META,
} from '../data/standards';
import type { BmiResult, PapsAreaId, PapsRecords, StudentInfo } from '../types/health';

interface Step3PapsProps {
  student: StudentInfo;
  bmiResult: BmiResult | null;
  paps: PapsRecords;
  onChange: (updated: PapsRecords) => void;
  onPrev: () => void;
  onNext: () => void;
}

export default function Step3Paps({
  student,
  bmiResult,
  paps,
  onChange,
  onPrev,
  onNext,
}: Step3PapsProps) {
  const [errors, setErrors] = useState<Partial<Record<PapsAreaId, string>>>({});

  const updateAreaEvent = (areaId: PapsAreaId, eventId: string) => {
    onChange({
      ...paps,
      [areaId]: {
        eventId,
        rawValue: '',
        minutes: '',
        seconds: '',
        evaluation: null,
      },
    });
    setErrors((prev) => ({ ...prev, [areaId]: undefined }));
  };

  const updateAreaNumber = (areaId: PapsAreaId, eventId: string, rawValue: string) => {
    const trimmed = rawValue.trim();
    let evaluation = null;
    if (trimmed !== '' && trimmed !== '-') {
      const num = Number(trimmed);
      if (!Number.isNaN(num)) {
        evaluation = evaluatePapsEvent(eventId, num, student.gender);
      }
    }
    onChange({
      ...paps,
      [areaId]: {
        ...paps[areaId],
        eventId,
        rawValue,
        evaluation,
      },
    });
    setErrors((prev) => ({ ...prev, [areaId]: undefined }));
  };

  const updateAreaMinSec = (
    areaId: PapsAreaId,
    eventId: string,
    minutes: string,
    seconds: string
  ) => {
    let rawValue = '';
    let evaluation = null;
    if (minutes.trim() !== '' || seconds.trim() !== '') {
      const m = Number(minutes || 0);
      const s = Number(seconds || 0);
      if (!Number.isNaN(m) && !Number.isNaN(s) && m >= 0 && s >= 0 && s < 60) {
        const total = m * 60 + s;
        rawValue = String(total);
        evaluation = evaluatePapsEvent(eventId, total, student.gender);
      }
    }
    onChange({
      ...paps,
      [areaId]: {
        eventId,
        rawValue,
        minutes,
        seconds,
        evaluation,
      },
    });
    setErrors((prev) => ({ ...prev, [areaId]: undefined }));
  };

  const handleNext = () => {
    const nextErrors: Partial<Record<PapsAreaId, string>> = {};

    PAPS_AREAS.forEach((area) => {
      const entry = paps[area.id];
      const ev = area.events.find((e) => e.id === entry.eventId);
      if (!ev) {
        nextErrors[area.id] = `${area.name} 종목을 골라 주세요!`;
        return;
      }

      if (ev.inputMode === 'minsec') {
        const minStr = (entry.minutes ?? '').trim();
        const secStr = (entry.seconds ?? '').trim();
        if (minStr === '' && secStr === '') {
          nextErrors[area.id] = `${area.name} 기록(분·초)을 입력해 주세요!`;
          return;
        }
        const m = Number(minStr || 0);
        const s = Number(secStr || 0);
        const total = m * 60 + s;
        if (
          Number.isNaN(m) ||
          Number.isNaN(s) ||
          m < 0 ||
          s < 0 ||
          s >= 60 ||
          total < ev.minInput ||
          total > ev.maxInput
        ) {
          nextErrors[area.id] = `초는 0~59, 전체 시간은 ${ev.minInput}~${ev.maxInput}초 범위로 확인해 주세요!`;
        }
      } else {
        const raw = entry.rawValue.trim();
        if (raw === '' || raw === '-') {
          nextErrors[area.id] = `${area.name} 기록을 입력해 주세요!`;
          return;
        }
        const num = Number(raw);
        if (Number.isNaN(num) || num < ev.minInput || num > ev.maxInput) {
          nextErrors[area.id] = `${ev.minInput}~${ev.maxInput} ${ev.unit} 범위로 입력해 주세요!`;
        }
      }
    });

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    onNext();
  };

  const { totalScore, overallGrade } = computeTotalPaps(paps);
  const overallMeta = PAPS_GRADE_META[overallGrade];

  return (
    <section className="rounded-3xl border-2 border-emerald-200 bg-white p-6 sm:p-8 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-4 py-1.5 text-sm font-extrabold text-amber-900">
          <span>Step 3</span>
          <span>·</span>
          <span>PAPS 체력 기록 입력</span>
        </div>
        <span className="rounded-full bg-emerald-100 px-3.5 py-1 text-sm font-extrabold text-emerald-900">
          👤 {student.grade}학년 {student.classNum}반 {student.name} ({student.gender === '남' ? '남학생' : '여학생'})
        </span>
      </div>

      <h2 className="text-2xl sm:text-3xl font-bold text-emerald-900 mb-2">
        🏅 나의 PAPS 체력 점수를 계산해 보자!
      </h2>
      <p className="text-base sm:text-lg text-slate-600 mb-5">
        영역마다 측정한 종목을 고르고 기록을 입력하면 <strong>1~5등급</strong>과{' '}
        <strong>영역별 점수(20점 만점, 총 100점)</strong>를 바로 계산해 줘요.
      </p>

      {/* 실시간 총점 요약 배너 */}
      <div className="mb-6 rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-emerald-50 via-yellow-50 to-amber-50 p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-sm font-extrabold text-emerald-800">현재 PAPS 합계 점수</span>
          <p className="text-2xl sm:text-3xl font-extrabold font-display text-slate-900">
            {totalScore}점 <span className="text-base font-bold text-slate-500">/ 100점 만점</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-slate-600">종합 예상 등급:</span>
          <span className={`rounded-full px-4 py-1.5 text-base font-extrabold ${overallMeta.colorClass}`}>
            {overallMeta.label} ({overallMeta.description})
          </span>
        </div>
      </div>

      <div className="space-y-4">
        {PAPS_AREAS.map((area) => {
          const entry = paps[area.id];
          const ev = area.events.find((e) => e.id === entry.eventId) ?? area.events[0];
          const evalRes = entry.evaluation;
          const areaErr = errors[area.id];

          return (
            <div
              key={area.id}
              className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/40 p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-xl font-extrabold text-emerald-950 flex items-center gap-2">
                    <span>{area.icon}</span>
                    <span>{area.name}</span>
                  </h3>
                  <p className="text-sm text-slate-600">{area.description}</p>
                </div>
                {evalRes ? (
                  <span
                    className={`rounded-full px-4 py-1.5 text-sm font-extrabold shadow-sm ${evalRes.colorClass}`}
                  >
                    {evalRes.label} · {evalRes.score}점 / 20점
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-200 px-4 py-1.5 text-sm font-extrabold text-slate-600">
                    미입력 (0 / 20점)
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor={`paps-event-${area.id}`}
                    className="block text-sm font-extrabold text-slate-700 mb-1.5"
                  >
                    측정 종목 선택
                  </label>
                  <select
                    id={`paps-event-${area.id}`}
                    value={entry.eventId}
                    onChange={(e) => updateAreaEvent(area.id, e.target.value)}
                    className="w-full rounded-2xl border-2 border-emerald-300 bg-white px-4 py-3 text-base font-bold text-slate-800 focus:border-emerald-500 focus:outline-none"
                  >
                    {area.events.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.name} ({opt.unit})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  {ev.inputMode === 'minsec' ? (
                    <>
                      <span className="block text-sm font-extrabold text-slate-700 mb-1.5">
                        기록 입력 (분 · 초)
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="relative">
                          <input
                            type="number"
                            min={0}
                            max={30}
                            placeholder="분"
                            value={entry.minutes ?? ''}
                            onChange={(e) =>
                              updateAreaMinSec(area.id, ev.id, e.target.value, entry.seconds ?? '')
                            }
                            className="w-full rounded-2xl border-2 border-emerald-300 bg-white px-3 py-3 pr-10 text-base font-bold text-slate-800"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500">
                            분
                          </span>
                        </div>
                        <div className="relative">
                          <input
                            type="number"
                            min={0}
                            max={59}
                            placeholder="초"
                            value={entry.seconds ?? ''}
                            onChange={(e) =>
                              updateAreaMinSec(area.id, ev.id, entry.minutes ?? '', e.target.value)
                            }
                            className="w-full rounded-2xl border-2 border-emerald-300 bg-white px-3 py-3 pr-10 text-base font-bold text-slate-800"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500">
                            초
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <label
                        htmlFor={`paps-val-${area.id}`}
                        className="block text-sm font-extrabold text-slate-700 mb-1.5"
                      >
                        기록 입력 ({ev.unit})
                      </label>
                      <div className="relative">
                        <input
                          id={`paps-val-${area.id}`}
                          type="number"
                          step={ev.step}
                          min={ev.minInput}
                          max={ev.maxInput}
                          placeholder={ev.example}
                          value={entry.rawValue}
                          onChange={(e) => updateAreaNumber(area.id, ev.id, e.target.value)}
                          className={`w-full rounded-2xl border-2 bg-white px-4 py-3 pr-14 text-base font-bold text-slate-800 focus:outline-none ${
                            areaErr ? 'border-rose-500' : 'border-emerald-300 focus:border-emerald-500'
                          }`}
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-extrabold text-slate-500">
                          {ev.unit}
                        </span>
                      </div>
                    </>
                  )}
                  <p className="mt-1 text-xs font-medium text-slate-500">{ev.hint}</p>
                  {areaErr && (
                    <p className="mt-1 text-sm font-bold text-rose-600" role="alert">
                      {areaErr}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* 5번째 영역: 신체조성 (2단계 BMI 자동 연동) */}
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xl font-extrabold text-amber-950 flex items-center gap-2">
                <span>⚖️</span>
                <span>신체조성 (BMI 자동 연동)</span>
              </h3>
              <p className="text-sm text-amber-900/80">
                2단계에서 계산한 BMI(
                {bmiResult ? `${bmiResult.bmi.toFixed(1)} kg/m² · ${bmiResult.category}` : '미계산'}
                )로 자동 점수가 매겨졌어요!
              </p>
            </div>
            {paps.bodyComp.evaluation && (
              <span
                className={`rounded-full px-4 py-1.5 text-sm font-extrabold shadow-sm ${paps.bodyComp.evaluation.colorClass}`}
              >
                {paps.bodyComp.evaluation.label} · {paps.bodyComp.evaluation.score}점 / 20점
              </span>
            )}
          </div>
        </div>
      </div>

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
          다음 단계로 (AI 자세 촬영) 👉
        </button>
      </div>
    </section>
  );
}
