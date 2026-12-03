import type { HealthAppState, StepNumber } from '../types/health';

export const SESSION_STORAGE_KEY = 'seoul-yeonga-5-health-app-v1';

/**
 * 추후 Firebase / Supabase 등 외부 백엔드 연동 시
 * 학생별 세션 기록 저장소로 확장할 수 있는 어댑터 인터페이스.
 * 클라이언트 임시 캐시는 항상 sessionStorage를 사용한다.
 */
export interface SessionStorageAdapter {
  load: (fallback: HealthAppState) => HealthAppState;
  save: (state: HealthAppState) => void;
  clear: () => void;
}

function getSessionStorage(): Storage | null {
  try {
    return typeof globalThis !== 'undefined' && 'sessionStorage' in globalThis
      ? globalThis.sessionStorage
      : null;
  } catch {
    return null;
  }
}

function parseValidStep(step: unknown, fallbackStep: StepNumber): StepNumber {
  if (step === 1 || step === 2 || step === 3 || step === 4 || step === 5) {
    return step;
  }
  return fallbackStep;
}

function stripPostureImages(state: HealthAppState): HealthAppState {
  return {
    ...state,
    posture: {
      skipped: state.posture.skipped,
      front: state.posture.front ? { ...state.posture.front, imageDataUrl: '' } : null,
      side: state.posture.side ? { ...state.posture.side, imageDataUrl: '' } : null,
    },
  };
}

export function loadSessionState(fallback: HealthAppState): HealthAppState {
  const storage = getSessionStorage();
  if (!storage) return fallback;

  try {
    const raw = storage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return fallback;

    const parsed = JSON.parse(raw) as Partial<HealthAppState> | null;
    if (!parsed || typeof parsed !== 'object') {
      storage.removeItem(SESSION_STORAGE_KEY);
      return fallback;
    }

    return {
      ...fallback,
      ...parsed,
      currentStep: parseValidStep(parsed.currentStep, fallback.currentStep),
      student: { ...fallback.student, ...parsed.student },
      body: { ...fallback.body, ...parsed.body },
      paps: { ...fallback.paps, ...parsed.paps },
      posture: { ...fallback.posture, ...parsed.posture },
      checkedDays:
        Array.isArray(parsed.checkedDays) && parsed.checkedDays.length === 7
          ? parsed.checkedDays.map(Boolean)
          : fallback.checkedDays,
    };
  } catch {
    try {
      storage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // 무시
    }
    return fallback;
  }
}

export function saveSessionState(state: HealthAppState): void {
  const storage = getSessionStorage();
  if (!storage) return;

  try {
    storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // sessionStorage 용량 초과 시 자세 이미지를 제외한 데이터라도 저장
    try {
      storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(stripPostureImages(state)));
    } catch {
      // 무시
    }
  }
}

export function clearSessionState(): void {
  const storage = getSessionStorage();
  if (!storage) return;

  try {
    storage.clear();
  } catch {
    try {
      storage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // 무시
    }
  }
}

export const sessionStore: SessionStorageAdapter = {
  load: loadSessionState,
  save: saveSessionState,
  clear: clearSessionState,
};
