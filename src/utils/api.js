const DEFAULT_TIMEOUT_MS = 55_000;

function stripHeavyBrandFields(brandProfile) {
  if (!brandProfile || typeof brandProfile !== 'object') return brandProfile;
  // Never send base64 logo data URLs to text-only AI endpoints
  const { logoDataUrl: _ignored, ...rest } = brandProfile;
  return rest;
}

export async function postJson(url, payload, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const body =
    payload && typeof payload === 'object' && 'brandProfile' in payload
      ? { ...payload, brandProfile: stripHeavyBrandFields(payload.brandProfile) }
      : payload;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data = isJson ? await res.json().catch(() => null) : null;

    if (!res.ok) {
      if (data && typeof data.error === 'string') {
        throw new Error(data.error);
      }
      if (res.status === 504 || res.status === 502) {
        throw new Error('The AI request timed out or hit a temporary gateway error. Please try again.');
      }
      throw new Error(`Request failed (${res.status}). Please try again.`);
    }

    if (!data) {
      throw new Error('Server returned an unexpected empty response.');
    }

    return data;
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new Error('Request timed out before the AI finished responding. Please retry.');
    }
    throw err instanceof Error ? err : new Error('Network error while reaching the server.');
  } finally {
    window.clearTimeout(timer);
  }
}
