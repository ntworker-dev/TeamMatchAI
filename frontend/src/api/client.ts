import type {
  ChatMessage,
  ChatResponse,
  RoleSearchSpec,
  TeamSearchResponse,
} from '../types/api';

async function parseError(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body?.detail === 'string') return body.detail;
  } catch {
    // ignore
  }
  return `Ошибка сервера (${res.status})`;
}

export async function checkHealth(): Promise<boolean> {
  try {
    const res = await fetch('/health');
    return res.ok;
  } catch {
    return false;
  }
}

export async function sendChatMessage(
  prompt: string,
  sessionId: string
): Promise<ChatResponse> {
  const params = new URLSearchParams({
    prompt,
    session_id: sessionId,
  });
  const res = await fetch(`/api/v1/chat?${params.toString()}`);
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function fetchChatHistory(sessionId: string): Promise<ChatMessage[]> {
  const params = new URLSearchParams({ session_id: sessionId });
  const res = await fetch(`/api/v1/chat/history?${params.toString()}`);
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function clearChatHistory(sessionId: string): Promise<void> {
  const params = new URLSearchParams({ session_id: sessionId });
  const res = await fetch(`/api/v1/chat/history?${params.toString()}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(await parseError(res));
}

export async function fetchSavedSpec(sessionId: string): Promise<RoleSearchSpec[]> {
  const params = new URLSearchParams({ session_id: sessionId });
  const res = await fetch(`/api/v1/hh/spec?${params.toString()}`);
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function searchCandidates(
  sessionId: string
): Promise<TeamSearchResponse> {
  const params = new URLSearchParams({ session_id: sessionId });
  const res = await fetch(`/api/v1/hh/search?${params.toString()}`);
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}