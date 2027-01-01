import { auth } from './firebase.js';

export async function authFetch(input, init = {}) {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User must be signed in.');
  }

  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(input, { ...init, headers });
  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error(data?.error || `Request failed (${response.status}).`);
    err.status = response.status;
    throw err;
  }
  return data;
}

export async function fetchSqlWorkspace() {
  return authFetch('/api/sql/workspace', { method: 'GET' });
}

export async function seedSqlWorkspace(snapshot) {
  return authFetch('/api/sql/seed', {
    method: 'POST',
    body: JSON.stringify(snapshot),
  });
}

export async function saveSqlBrandProfile(brandProfile) {
  return authFetch('/api/sql/brand-profile', {
    method: 'PUT',
    body: JSON.stringify(brandProfile),
  });
}

export async function saveSqlAiSettings(aiSettings) {
  return authFetch('/api/sql/ai-settings', {
    method: 'PUT',
    body: JSON.stringify(aiSettings),
  });
}

export async function saveSqlStackCosts(stackCosts) {
  return authFetch('/api/sql/stack-costs', {
    method: 'PUT',
    body: JSON.stringify(stackCosts),
  });
}

export async function saveSqlProduct(product) {
  return authFetch(`/api/sql/products/${encodeURIComponent(product.id)}`, {
    method: 'PUT',
    body: JSON.stringify(product),
  });
}

export async function deleteSqlProduct(id) {
  return authFetch(`/api/sql/products/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function saveSqlCampaign(campaign) {
  return authFetch(`/api/sql/campaigns/${encodeURIComponent(campaign.id)}`, {
    method: 'PUT',
    body: JSON.stringify(campaign),
  });
}

export async function deleteSqlCampaign(id) {
  return authFetch(`/api/sql/campaigns/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function saveSqlModelSlot(model) {
  return authFetch(`/api/sql/models/${encodeURIComponent(model.id)}`, {
    method: 'PUT',
    body: JSON.stringify(model),
  });
}

export async function deleteSqlModelSlot(id) {
  return authFetch(`/api/sql/models/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function recordSqlFactCheckLog(log) {
  return authFetch('/api/sql/fact-check-logs', {
    method: 'POST',
    body: JSON.stringify(log),
  });
}
