import type { AiQuotaStatus } from '../types/case';

export class AiRequestError extends Error {
  quota?: AiQuotaStatus;
  status: number;

  constructor(message: string, status: number, quota?: AiQuotaStatus) {
    super(message);
    this.name = 'AiRequestError';
    this.status = status;
    this.quota = quota;
  }
}

export function isAiExhausted(quota: AiQuotaStatus | null): boolean {
  if (!quota) return false;
  return (
    !quota.configured ||
    quota.remainingVisitor <= 0 ||
    quota.remainingDaily <= 0 ||
    quota.exhaustedReason !== 'none'
  );
}

export function getAiLimitNotice(quota: AiQuotaStatus | null): string | null {
  if (!quota) return null;
  if (!quota.configured || quota.exhaustedReason === 'api_key_missing') {
    return 'AI features are unavailable because GEMINI_API_KEY is not configured on the server. Manual case management and email composition remain active.';
  }
  if (quota.remainingDaily <= 0 || quota.exhaustedReason === 'daily_limit') {
    return `Daily demo AI limit reached (${quota.dailyLimit}/${quota.dailyLimit} portal requests used today). Manual case management and email composition remain active.`;
  }
  if (quota.remainingVisitor <= 0 || quota.exhaustedReason === 'visitor_limit') {
    return `Showcase AI limit reached (${quota.visitorLimit}/${quota.visitorLimit} visitor requests used). Manual case management and email composition remain active.`;
  }
  return null;
}

export async function fetchAiStatus(): Promise<AiQuotaStatus | null> {
  try {
    const res = await fetch('/api/ai/status');
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        configured: false,
        remainingVisitor: 0,
        visitorLimit: 3,
        remainingDaily: 0,
        dailyLimit: 25,
        exhaustedReason: 'api_key_missing',
      };
    }
    const data = (await res.json()) as AiQuotaStatus;
    return data;
  } catch {
    return null;
  }
}

export async function postAiJson<T extends { quota?: AiQuotaStatus; error?: string }>(
  url: string,
  payload: unknown
): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new AiRequestError(
      'AI endpoint returned a non-JSON response. Verify the Express server (server.ts) is running and handling /api/ai/* routes.',
      res.status
    );
  }

  const data = (await res.json()) as T;
  if (!res.ok) {
    throw new AiRequestError(
      data.error || 'Failed to complete AI request.',
      res.status,
      data.quota
    );
  }
  return data;
}
