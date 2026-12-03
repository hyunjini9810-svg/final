import { useState } from 'react';
import { SCHOOL_INFO } from '../data/standards';
import type { Gender, StudentInfo } from '../types/health';

interface Step1StudentInfoProps {
  student: StudentInfo;
  onChange: (updated: StudentInfo) => void;
  onNext: () => void;
}

export default function Step1StudentInfo({ student, onChange, onNext }: Step1StudentInfoProps) {
  const [errors, setErrors] = useState<{
    classNum?: string;
    name?: string;
    gender?: string;
    age?: string;
  }>({});

  const classOptions = Array.from({ length: SCHOOL_INFO.classCount }, (_, i) => String(i + 1));

  const updateField = <K extends keyof StudentInfo>(key: K, value: StudentInfo[K]) => {
    onChange({ ...student, [key]: value });
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleNext = () => {
    const nextErrors: typeof errors = {};
    const trimmedName = student.name.trim();

    if (!student.classNum) {
      nextErrors.classNum = '몇 반인지 골라 주세요!';
    }
    if (trimmedName.length < 1) {
      nextErrors.name = '이름을 입력해 주세요!';
    }
    if (student.gender !== '남' && student.gender !== '여') {
      nextErrors.gender = '남학생 또는 여학생을 골라 주세요!';
    }
    if (!Number.isFinite(student.age) || student.age < 9 || student.age > 14) {
      nextErrors.age = '나이는 9~14세 사이로 입력해 주세요!';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    if (trimmedName !== student.name) {
      onChange({ ...student, name: trimmedName });
    }
    setErrors({});
    onNext();
  };

  return (
    <section className="rounded-3xl border-2 border-emerald-200 bg-white p-6 sm:p-8 shadow-lg">
      <div className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-4 py-1.5 text-sm font-extrabold text-amber-900 mb-3">
        <span>Step 1</span>
        <span>·</span>
        <span>우리 반 친구 정보 입력</span>
      </div>

      <h2 className="text-2xl sm:text-3xl font-bold text-emerald-900 mb-2">
        👋 안녕! 내 정보를 먼저 알려줄래요?
      </h2>
      <p className="text-base sm:text-lg text-slate-600 mb-6">
        서울연가초등학교 5학년 친구의 체력과 자세를 분석해서 꼭 맞는 운동 계획을 만들어 줄게요!
      </p>

      <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/80 p-4 mb-6 flex items-start gap-3">
        <span className="text-2xl" aria-hidden="true">🛡️</span>
        <div className="text-sm sm:text-base text-emerald-950">
          <strong className="block font-extrabold">안전하게 내 기기에만 저장해요!</strong>
          입력한 정보와 촬영한 자세 사진은 외부 서버로 보내지 않고, 지금 사용하는 브라우저에만 저장돼요.
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {/* 학교 · 학년 고정 표시 */}
        <div>
          <label className="block text-base font-extrabold text-slate-700 mb-2">학교</label>
          <input
            type="text"
            readOnly
            value={student.school}
            className="w-full rounded-2xl border-2 border-slate-200 bg-slate-100 px-4 py-3.5 text-lg font-bold text-slate-600"
          />
        </div>

        <div>
          <label className="block text-base font-extrabold text-slate-700 mb-2">학년</label>
          <input
            type="text"
            readOnly
            value={`${student.grade}학년`}
            className="w-full rounded-2xl border-2 border-slate-200 bg-slate-100 px-4 py-3.5 text-lg font-bold text-slate-600"
          />
        </div>

        {/* 학급 (1~10반 선택) */}
        <div>
          <label htmlFor="student-class" className="block text-base font-extrabold text-slate-800 mb-2">
            반 <span className="text-rose-500 text-sm">*필수</span>
          </label>
          <select
            id="student-class"
            value={student.classNum}
            onChange={(e) => updateField('classNum', e.target.value)}
            className={`w-full rounded-2xl border-2 bg-white px-4 py-3.5 text-lg font-bold text-slate-800 focus:outline-none focus:ring-4 focus:ring-emerald-200 ${
              errors.classNum ? 'border-rose-500' : 'border-emerald-300 focus:border-emerald-500'
            }`}
          >
            <option value="" disabled>
              몇 반인지 골라 주세요 (1~10반)
            </option>
            {classOptions.map((c) => (
              <option key={c} value={c}>
                {c}반
              </option>
            ))}
          </select>
          {errors.classNum && (
            <p className="mt-1.5 text-sm font-bold text-rose-600" role="alert">
              {errors.classNum}
            </p>
          )}
        </div>

        {/* 이름 입력 */}
        <div>
          <label htmlFor="student-name" className="block text-base font-extrabold text-slate-800 mb-2">
            이름 <span className="text-rose-500 text-sm">*필수</span>
          </label>
          <input
            id="student-name"
            type="text"
            value={student.name}
            maxLength={20}
            placeholder="예: 김연가"
            onChange={(e) => updateField('name', e.target.value)}
            className={`w-full rounded-2xl border-2 bg-white px-4 py-3.5 text-lg font-bold text-slate-800 focus:outline-none focus:ring-4 focus:ring-emerald-200 ${
              errors.name ? 'border-rose-500' : 'border-emerald-300 focus:border-emerald-500'
            }`}
          />
          {errors.name && (
            <p className="mt-1.5 text-sm font-bold text-rose-600" role="alert">
              {errors.name}
            </p>
          )}
        </div>

        {/* 성별 (남/여) - HTML 기본 라디오 버튼 */}
        <div>
          <span className="block text-base font-extrabold text-slate-800 mb-2">
            성별 <span className="text-rose-500 text-sm">*필수</span>
          </span>
          <div className="grid grid-cols-2 gap-3">
            {(['남', '여'] as Exclude<Gender, ''>[]).map((g) => {
              const checked = student.gender === g;
              return (
                <label
                  key={g}
                  className={`flex items-center justify-center gap-2 rounded-2xl border-2 px-4 py-3.5 text-lg font-extrabold cursor-pointer transition-all ${
                    checked
                      ? 'border-emerald-600 bg-emerald-500 text-white shadow-md'
                      : 'border-emerald-200 bg-amber-50/50 text-slate-800 hover:border-emerald-400 hover:bg-emerald-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="student-gender"
                    value={g}
                    checked={checked}
                    onChange={() => updateField('gender', g)}
                    className="sr-only"
                  />
                  <span aria-hidden="true">{g === '남' ? '👦' : '👧'}</span>
                  <span>{g === '남' ? '남학생' : '여학생'}</span>
                  {checked && <span className="text-sm bg-white text-emerald-700 px-2 py-0.5 rounded-full">✓</span>}
                </label>
              );
            })}
          </div>
          {errors.gender && (
            <p className="mt-1.5 text-sm font-bold text-rose-600" role="alert">
              {errors.gender}
            </p>
          )}
        </div>

        {/* 나이 (기본 11세) */}
        <div>
          <label htmlFor="student-age" className="block text-base font-extrabold text-slate-800 mb-2">
            나이 (만/연 나이)
          </label>
          <div className="relative">
            <input
              id="student-age"
              type="number"
              min={9}
              max={14}
              value={student.age}
              onChange={(e) => updateField('age', Number(e.target.value))}
              className="w-full rounded-2xl border-2 border-emerald-300 bg-white px-4 py-3.5 pr-12 text-lg font-bold text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-200"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 font-extrabold text-slate-500">
              세
            </span>
          </div>
          {errors.age && (
            <p className="mt-1.5 text-sm font-bold text-rose-600" role="alert">
              {errors.age}
            </p>
          )}
        </div>
      </div>

      <div className="mt-8 flex justify-end">
        <button
          type="button"
          onClick={handleNext}
          className="rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] px-8 py-4 text-lg font-extrabold text-white shadow-lg transition cursor-pointer"
        >
          다음 단계로 (키·몸무게 입력) 👉
        </button>
      </div>
    </section>
  );
}
