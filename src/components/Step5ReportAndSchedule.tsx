import { useState } from 'react';
import {
  computeTotalPaps,
  generateSeoul7330Schedule,
  PAPS_AREAS,
  PAPS_GRADE_META,
} from '../data/standards';
import type { HealthAppState, PapsAreaId, ScheduledExercise } from '../types/health';
import ExerciseIllustration from './ExerciseIllustration';

interface Step5ReportAndScheduleProps {
  state: HealthAppState;
  onToggleDay: (idx: number) => void;
  onPrev: () => void;
  onReset: () => void;
}

function PapsRadarChart({ scores }: { scores: Array<{ label: string; score: number }> }) {
  const cx = 115;
  const cy = 115;
  const maxR = 72;
  const stepAngle = (Math.PI * 2) / scores.length;

  const getPt = (idx: number, ratio: number) => {
    const a = -Math.PI / 2 + idx * stepAngle;
    const r = ratio * maxR;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  };

  return (
    <svg viewBox="0 0 230 230" className="w-56 h-56 mx-auto" role="img" aria-label="PAPS 5개 영역 오각형 차트">
      {[0.25, 0.5, 0.75, 1].map((r) => (
        <polygon
          key={r}
          points={scores.map((_, i) => getPt(i, r).join(',')).join(' ')}
          fill="none"
          stroke="#cbd5e1"
          strokeWidth="1"
        />
      ))}
      {scores.map((s, i) => {
        const [x, y] = getPt(i, 1);
        const [lx, ly] = getPt(i, 1.24);
        return (
          <g key={s.label}>
            <line x1={cx} y1={cy} x2={x} y2={y} stroke="#cbd5e1" strokeWidth="1" />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="11"
              fontWeight="700"
              fill="#065f46"
            >
              {s.label}
            </text>
          </g>
        );
      })}
      <polygon
        points={scores.map((s, i) => getPt(i, Math.max(0.15, s.score / 20)).join(',')).join(' ')}
        fill="rgba(16, 185, 129, 0.28)"
        stroke="#059669"
        strokeWidth="2.5"
      />
      {scores.map((s, i) => {
        const [px, py] = getPt(i, Math.max(0.15, s.score / 20));
        return <circle key={s.label} cx={px} cy={py} r="4.5" fill="#eab308" stroke="#065f46" strokeWidth="1.5" />;
      })}
    </svg>
  );
}

export default function Step5ReportAndSchedule({
  state,
  onToggleDay,
  onPrev,
  onReset,
}: Step5ReportAndScheduleProps) {
  const { student, body, paps, posture, checkedDays } = state;
  const bmi = body.bmiResult;
  const { totalScore, overallGrade } = computeTotalPaps(paps);
  const overallMeta = PAPS_GRADE_META[overallGrade];

  const { days, weakAreas, summaryFocus } = generateSeoul7330Schedule(paps, bmi, posture);

  const firstWorkoutIdx = Math.max(0, days.findIndex((d) => d.exercises.length > 0));
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(firstWorkoutIdx);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(
    days[firstWorkoutIdx]?.exercises[0]?.exercise.id ?? ''
  );

  const activeDay = days[selectedDayIdx] ?? days[0];
  const activeScheduled: ScheduledExercise | undefined =
    activeDay.exercises.find((e) => e.exercise.id === selectedExerciseId) ??
    activeDay.exercises[0];

  const areaRows: Array<{ id: PapsAreaId; name: string; icon: string }> = [
    ...PAPS_AREAS.map((a) => ({ id: a.id, name: a.name, icon: a.icon })),
    { id: 'bodyComp', name: '신체조성(BMI)', icon: '⚖️' },
  ];

  const radarData = areaRows.map((a) => ({
    label: a.name.replace('(BMI)', '').replace(' 및 근지구력', ''),
    score: paps[a.id].evaluation?.score ?? 0,
  }));

  const scoliosisSuspected = Boolean(posture.front?.scoliosisSuspected);
  const turtleNeckSuspected = Boolean(posture.side?.turtleNeckSuspected);
  const postureMeasured = Boolean(posture.front || posture.side);

  const workoutDaysCount = days.filter((d) => d.isWorkout).length;
  const completedWorkoutDays = days.filter((d, i) => d.isWorkout && checkedDays[i]).length;

  return (
    <section className="space-y-6">
      {/* 종합 리포트 카드 */}
      <div className="rounded-3xl border-2 border-emerald-200 bg-white p-6 sm:p-8 shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-4 py-1.5 text-sm font-extrabold text-amber-900 mb-2 no-print">
              <span>Step 5</span>
              <span>·</span>
              <span>최종 건강·체력 리포트</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-emerald-900">
              📊 {student.name} 친구의 건강 체력 리포트예요!
            </h2>
            <p className="text-base font-bold text-emerald-700 mt-1">
              {student.school} {student.grade}학년 {student.classNum}반 ·{' '}
              {student.gender === '남' ? '남학생' : '여학생'} · {student.age}세
            </p>
          </div>
          <div className="flex gap-2 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 hover:bg-emerald-100 px-4 py-2.5 text-sm font-extrabold text-emerald-900 cursor-pointer"
            >
              🖨️ 인쇄하기
            </button>
          </div>
        </div>

        {/* 상단 요약 3카드 (BMI + PAPS 총점 + 자세) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-5">
            <p className="text-sm font-extrabold text-emerald-800">📏 비만도 (BMI)</p>
            {bmi ? (
              <>
                <p className="text-3xl font-extrabold font-display text-slate-900 mt-1">
                  {bmi.bmi.toFixed(1)} <span className="text-sm font-bold">kg/m²</span>
                </p>
                <span className="mt-2 inline-block rounded-full bg-emerald-600 px-3.5 py-1 text-sm font-extrabold text-white">
                  {bmi.emoji} {bmi.category}
                </span>
                <p className="mt-2 text-xs font-medium text-slate-700">{bmi.message}</p>
              </>
            ) : (
              <p className="mt-2 text-sm font-bold text-slate-500">미측정</p>
            )}
          </div>

          <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-5">
            <p className="text-sm font-extrabold text-amber-900">🏅 PAPS 종합 점수</p>
            <p className="text-3xl font-extrabold font-display text-slate-900 mt-1">
              {totalScore}점 <span className="text-sm font-bold text-slate-600">/ 100점</span>
            </p>
            <span className={`mt-2 inline-block rounded-full px-3.5 py-1 text-sm font-extrabold ${overallMeta.colorClass}`}>
              {overallMeta.label} ({overallMeta.description})
            </span>
            <p className="mt-2 text-xs font-medium text-slate-700">
              {weakAreas.length > 0
                ? `더 키우면 좋은 영역: ${weakAreas.join(', ')}`
                : '5개 영역이 모두 고르게 튼튼해요!'}
            </p>
          </div>

          <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-5">
            <p className="text-sm font-extrabold text-emerald-800">🧍 AI 자세 분석</p>
            {postureMeasured ? (
              <div className="mt-2 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                      scoliosisSuspected
                        ? 'bg-rose-500 text-white'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    척추 측만 의심: {scoliosisSuspected ? '주의(확인 필요)' : '양호'}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                      turtleNeckSuspected
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    거북목 여부: {turtleNeckSuspected ? '거북목 주의' : '바른 자세'}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-700">
                  {posture.front?.comment || posture.side?.comment}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-sm font-bold text-slate-600">
                자세 촬영을 건너뛰어 &apos;미측정&apos;으로 표시되었어요.
              </p>
            )}
          </div>
        </div>

        {/* PAPS 상세 5개 영역 + 오각형 차트 */}
        <div className="rounded-2xl border-2 border-emerald-100 bg-slate-50/70 p-5 mb-6">
          <h3 className="text-lg font-extrabold text-emerald-950 mb-4">
            🎯 PAPS 영역별 등급 및 점수 (각 20점 만점)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            <div className="flex flex-col items-center">
              <PapsRadarChart scores={radarData} />
              <span className="text-xs font-bold text-slate-500 mt-1">
                바깥쪽(20점)에 가까울수록 체력이 높아요!
              </span>
            </div>
            <div className="md:col-span-2 space-y-2.5">
              {areaRows.map((row) => {
                const entry = paps[row.id];
                const ev = entry.evaluation;
                return (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-white px-4 py-3"
                  >
                    <div>
                      <p className="font-extrabold text-slate-800">
                        {row.icon} {row.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {row.id === 'bodyComp'
                          ? `BMI ${bmi?.bmi.toFixed(1) ?? '-'} kg/m²`
                          : `기록: ${entry.rawValue || '-'}`}
                      </p>
                    </div>
                    {ev ? (
                      <span className={`rounded-full px-3.5 py-1 text-xs sm:text-sm font-extrabold ${ev.colorClass}`}>
                        {ev.label} · {ev.score}점 / 20점
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold text-slate-600">
                        미입력
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* AI 자세 사진 및 상세 코멘트 */}
        {postureMeasured && (
          <div className="rounded-2xl border-2 border-emerald-100 bg-slate-50/70 p-5">
            <h3 className="text-lg font-extrabold text-emerald-950 mb-3">
              📸 촬영된 AI 자세 사진 & 코멘트
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {posture.front && (
                <div className="rounded-xl bg-white p-4 border border-emerald-200">
                  <h4 className="font-extrabold text-slate-800 mb-2">정면 촬영 ({posture.front.shoulderWarning})</h4>
                  <img
                    src={posture.front.imageDataUrl}
                    alt="정면 자세 리포트"
                    className="w-full aspect-[4/3] object-cover rounded-lg mb-2"
                  />
                  <p className="text-xs font-bold text-slate-700 mb-2">{posture.front.comment}</p>
                  <div className="space-y-1">
                    {posture.front.metrics.map((m) => (
                      <div key={m.label} className="flex justify-between text-xs">
                        <span>{m.label} ({m.valueText})</span>
                        <span className="font-extrabold">{m.statusText}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {posture.side && (
                <div className="rounded-xl bg-white p-4 border border-emerald-200">
                  <h4 className="font-extrabold text-slate-800 mb-2">
                    옆모습 촬영 ({posture.side.turtleNeckSuspected ? '거북목 주의' : '바른 자세'})
                  </h4>
                  <img
                    src={posture.side.imageDataUrl}
                    alt="옆모습 자세 리포트"
                    className="w-full aspect-[4/3] object-cover rounded-lg mb-2"
                  />
                  <p className="text-xs font-bold text-slate-700 mb-2">{posture.side.comment}</p>
                  <div className="space-y-1">
                    {posture.side.metrics.map((m) => (
                      <div key={m.label} className="flex justify-between text-xs">
                        <span>{m.label} ({m.valueText})</span>
                        <span className="font-extrabold">{m.statusText}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <p className="mt-3 text-xs font-bold text-amber-800">
              ※ AI 자세 분석은 선별 참고용이며 의학적 진단이 아니에요. 척추 측만증 의심 시 보건 선생님·병원과 확인해 보자!
            </p>
          </div>
        )}
      </div>

      {/* 서울 7330 7일 운동 스케줄 & 교과서 동작 일러스트 가이드 */}
      <div className="rounded-3xl border-2 border-amber-300 bg-white p-6 sm:p-8 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-emerald-900">
              🗓️ 서울 7330 맞춤형 일주일 운동 스케줄
            </h2>
            <p className="text-base text-slate-600 mt-1">{summaryFocus}</p>
          </div>
          <div className="rounded-2xl bg-emerald-100 px-4 py-2 text-sm font-extrabold text-emerald-900">
            이번 주 달성: {completedWorkoutDays} / {workoutDaysCount}일 ✅
          </div>
        </div>

        {(scoliosisSuspected || turtleNeckSuspected) && (
          <div className="mb-5 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 text-sm font-bold text-amber-950 flex items-start gap-2.5">
            <span className="text-xl" aria-hidden="true">🧘</span>
            <p>
              자세 분석에서 주의 소견이 보여서, 척추와 등을 펴는{' '}
              <strong>&lsquo;엎드려 허리 뒤로 젖히기&rsquo;</strong>와{' '}
              <strong>&lsquo;양팔 벌려 몸통 비틀기&rsquo;</strong> 동작을 매일 스케줄에 함께 넣었어요!
            </p>
          </div>
        )}

        {/* 선택한 운동 동작 가이드 카드 (일러스트 + 단계별 설명 + 말풍선) */}
        {activeScheduled && (
          <div className="mb-6 rounded-3xl border-2 border-emerald-300 bg-gradient-to-br from-emerald-50 via-white to-amber-50 p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-extrabold text-white">
                  {activeDay.dayName} 동작 보기
                </span>
                <span className="rounded-full bg-amber-200 px-3 py-1 text-xs font-extrabold text-amber-950">
                  난이도: {activeScheduled.exercise.difficulty}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeDay.exercises.map((item) => {
                  const isCurrent = item.exercise.id === activeScheduled.exercise.id;
                  return (
                    <button
                      key={item.exercise.id}
                      type="button"
                      onClick={() => setSelectedExerciseId(item.exercise.id)}
                      className={`rounded-full px-3 py-1 text-xs font-extrabold cursor-pointer transition ${
                        isCurrent
                          ? 'bg-emerald-600 text-white shadow'
                          : 'bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-100'
                      }`}
                    >
                      {item.exercise.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-5 items-center">
              <div className="md:col-span-2">
                <ExerciseIllustration
                  illustrationId={activeScheduled.exercise.illustrationId}
                  title={activeScheduled.exercise.name}
                  className="w-full h-44 sm:h-48"
                />
              </div>
              <div className="md:col-span-3 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xl sm:text-2xl font-extrabold text-emerald-950">
                    {activeScheduled.exercise.name}
                  </h3>
                  <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-extrabold text-emerald-800">
                    {activeScheduled.exercise.areaLabel} 보완
                  </span>
                </div>

                <p className="text-sm sm:text-base font-medium text-slate-700">
                  {activeScheduled.exercise.description}
                </p>

                <ul className="space-y-1 rounded-2xl bg-white/90 border border-emerald-200 p-3 text-xs sm:text-sm font-bold text-slate-700">
                  {activeScheduled.exercise.steps.map((stepText) => (
                    <li key={stepText}>{stepText}</li>
                  ))}
                </ul>

                <div className="flex flex-wrap gap-2 text-xs font-extrabold">
                  <span className="rounded-xl bg-amber-100 border border-amber-300 px-3 py-1.5 text-amber-950">
                    ⏱️ 권장: {activeScheduled.exercise.recommendedVolume}
                  </span>
                  <span className="rounded-xl bg-emerald-100 border border-emerald-300 px-3 py-1.5 text-emerald-950">
                    💡 추천 이유: {activeScheduled.reason}
                  </span>
                </div>

                {/* 교과서 말풍선 격려 문구 */}
                <div className="relative rounded-2xl border-2 border-amber-300 bg-amber-100/90 px-4 py-2.5 text-sm font-extrabold text-amber-950">
                  💬 선생님 응원 팁: &ldquo;{activeScheduled.exercise.bubbleTip}&rdquo;
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 7일 스케줄 테이블 */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-emerald-600 text-white">
                <th className="p-3 rounded-tl-xl whitespace-nowrap">요일</th>
                <th className="p-3">운동 종류 (마우스를 올리거나 눌러 보세요!)</th>
                <th className="p-3 whitespace-nowrap">총 운동시간</th>
                <th className="p-3 whitespace-nowrap">보완 목적</th>
                <th className="p-3 whitespace-nowrap text-center">동작 보기</th>
                <th className="p-3 rounded-tr-xl text-center whitespace-nowrap">실천 체크</th>
              </tr>
            </thead>
            <tbody>
              {days.map((day, idx) => {
                const checked = checkedDays[idx];
                const isSelectedDay = idx === selectedDayIdx;
                return (
                  <tr
                    key={day.dayName}
                    className={`border-b border-emerald-100 transition ${
                      checked
                        ? 'bg-emerald-50'
                        : isSelectedDay
                          ? 'bg-amber-50'
                          : day.isWorkout
                            ? 'bg-amber-50/30'
                            : 'bg-white'
                    }`}
                  >
                    <td className="p-3 font-extrabold text-slate-900 whitespace-nowrap">
                      {day.dayName}
                    </td>
                    <td className="p-3">
                      {day.exercises.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {day.exercises.map((item) => {
                            const isHoveredOrActive =
                              isSelectedDay && item.exercise.id === activeScheduled?.exercise.id;
                            return (
                              <button
                                key={item.exercise.id}
                                type="button"
                                onMouseEnter={() => {
                                  setSelectedDayIdx(idx);
                                  setSelectedExerciseId(item.exercise.id);
                                }}
                                onClick={() => {
                                  setSelectedDayIdx(idx);
                                  setSelectedExerciseId(item.exercise.id);
                                }}
                                className={`rounded-xl border px-2.5 py-1.5 text-xs font-extrabold cursor-pointer transition text-left ${
                                  isHoveredOrActive
                                    ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                                    : 'border-emerald-200 bg-white text-slate-800 hover:border-emerald-500 hover:bg-emerald-50'
                                }`}
                              >
                                {item.exercise.name}{' '}
                                <span className="opacity-80">({item.assignedMinutes}분)</span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs sm:text-sm text-slate-600">{day.restTip}</p>
                      )}
                    </td>
                    <td className="p-3 font-extrabold text-emerald-900 whitespace-nowrap">
                      {day.totalMinutes > 0 ? `${day.totalMinutes}분` : '휴식'}
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-1">
                        {day.purposeAreas.map((area) => (
                          <span
                            key={area}
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-extrabold whitespace-nowrap ${
                              day.isWorkout
                                ? 'bg-amber-200 text-amber-950'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {area}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="p-3 text-center whitespace-nowrap">
                      {day.exercises.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDayIdx(idx);
                            setSelectedExerciseId(day.exercises[0].exercise.id);
                          }}
                          className="rounded-xl border border-amber-300 bg-amber-100 hover:bg-amber-200 px-3 py-1.5 text-xs font-extrabold text-amber-950 cursor-pointer"
                        >
                          👀 동작 그림
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>
                    <td className="p-3 text-center whitespace-nowrap">
                      <label className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-2 cursor-pointer font-bold text-xs">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleDay(idx)}
                          className="w-4 h-4 accent-emerald-600 cursor-pointer"
                        />
                        <span>{checked ? '완료!' : '체크'}</span>
                      </label>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-6 rounded-2xl bg-gradient-to-r from-emerald-600 to-amber-500 p-5 text-center text-white shadow">
          <p className="text-lg sm:text-2xl font-extrabold font-display">
            🏃‍♀️ 서울 7330 캠페인: 일주일 3회 이상, 하루 30분 규칙적 운동으로 건강을 지켜요! 🏃‍♂️
          </p>
        </div>

        <div className="mt-6 flex flex-wrap justify-between gap-3 no-print">
          <button
            type="button"
            onClick={onPrev}
            className="rounded-2xl border-2 border-slate-300 bg-white hover:bg-slate-50 px-6 py-4 text-base font-extrabold text-slate-700 cursor-pointer"
          >
            👈 이전 단계 (자세 촬영)
          </button>
          <button
            type="button"
            onClick={onReset}
            className="rounded-2xl bg-amber-400 hover:bg-amber-500 px-6 py-4 text-base font-extrabold text-slate-900 shadow cursor-pointer"
          >
            🔄 다음 학생에게 넘겨주기 (처음으로 돌아가기)
          </button>
        </div>
      </div>
    </section>
  );
}
