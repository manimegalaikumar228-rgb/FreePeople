import type { CaseRecord } from '../types/case';
import { INITIAL_CASES } from '../data/seedData';

const CASES_STORAGE_KEY = 'freepeople_cases_v1';
const ACTIVE_USER_STORAGE_KEY = 'freepeople_active_user_v1';

export function loadCases(): CaseRecord[] {
  try {
    const raw = localStorage.getItem(CASES_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(CASES_STORAGE_KEY, JSON.stringify(INITIAL_CASES));
      return INITIAL_CASES;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as CaseRecord[];
    }
    return INITIAL_CASES;
  } catch {
    return INITIAL_CASES;
  }
}

export function saveCases(cases: CaseRecord[]): void {
  try {
    localStorage.setItem(CASES_STORAGE_KEY, JSON.stringify(cases));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetDemoCases(): CaseRecord[] {
  try {
    localStorage.setItem(CASES_STORAGE_KEY, JSON.stringify(INITIAL_CASES));
  } catch {
    // Ignore
  }
  return INITIAL_CASES;
}

export function loadActiveUserId(defaultId: string): string {
  try {
    return localStorage.getItem(ACTIVE_USER_STORAGE_KEY) || defaultId;
  } catch {
    return defaultId;
  }
}

export function saveActiveUserId(userId: string): void {
  try {
    localStorage.setItem(ACTIVE_USER_STORAGE_KEY, userId);
  } catch {
    // Ignore
  }
}

export function generateNextCaseId(existingCases: CaseRecord[]): string {
  const year = new Date().getFullYear();
  let maxSeq = 15;
  for (const c of existingCases) {
    const match = c.id.match(/(\d{4})$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
  }
  const nextSeq = String(maxSeq + 1).padStart(4, '0');
  return `UR-${year}-${nextSeq}`;
}
