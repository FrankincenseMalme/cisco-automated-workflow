import { Router } from 'express';
import { isSqlConfigured } from '../src/db/index.js';
import {
  deleteCampaign,
  deleteModelSlot,
  deleteProduct,
  getOrCreateUser,
  insertFactCheckLog,
  loadWorkspaceSnapshot,
  seedWorkspaceSnapshot,
  upsertAiSettings,
  upsertBrandProfile,
  upsertCampaign,
  upsertModelSlot,
  upsertProduct,
  upsertStackCosts,
} from '../src/db/workspaceStore.js';
import { requireAuth } from './authMiddleware.js';

const router = Router();
const SAFE_ID_RE = /^[A-Za-z0-9_-]{1,80}$/;

function ensureSafeId(value) {
  return typeof value === 'string' && SAFE_ID_RE.test(value.trim()) ? value.trim() : null;
}

function isPlainObject(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function isValidHttpUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function handleRouteError(res, err, fallbackMessage) {
  if (err && err.statusCode === 503) {
    res.status(503).json({ error: err.message });
    return;
  }
  const message = err instanceof Error && err.statusCode === 500 ? err.message : fallbackMessage;
  res.status(500).json({ error: message });
}

router.use((_req, res, next) => {
  if (!isSqlConfigured()) {
    res.status(503).json({
      error: 'Relational database is not configured in this environment.',
    });
    return;
  }
  next();
});

router.use(requireAuth);

async function resolveSqlUser(req) {
  return getOrCreateUser({
    uid: req.user.uid,
    email: req.user.email || '',
    displayName: req.user.name || null,
  });
}

router.get('/workspace', async (req, res) => {
  try {
    const user = await resolveSqlUser(req);
    const snapshot = await loadWorkspaceSnapshot(user.id);
    res.json({
      user: {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
      },
      workspace: snapshot,
    });
  } catch (err) {
    handleRouteError(res, err, 'Failed to load workspace.');
  }
});

router.put('/brand-profile', async (req, res) => {
  if (!isPlainObject(req.body) || typeof req.body.brandName !== 'string' || !req.body.brandName.trim()) {
    res.status(400).json({ error: 'Valid brand profile object with brandName is required.' });
    return;
  }
  try {
    const user = await resolveSqlUser(req);
    const { logoDataUrl: _ignoredLogo, ...cleanProfile } = req.body;
    const saved = await upsertBrandProfile(user.id, cleanProfile);
    res.json({ brandProfile: saved });
  } catch (err) {
    handleRouteError(res, err, 'Failed to save brand profile.');
  }
});

router.put('/ai-settings', async (req, res) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: 'Valid AI settings object is required.' });
    return;
  }
  try {
    const user = await resolveSqlUser(req);
    const saved = await upsertAiSettings(user.id, req.body);
    res.json({ aiSettings: saved });
  } catch (err) {
    handleRouteError(res, err, 'Failed to save AI settings.');
  }
});

router.put('/stack-costs', async (req, res) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: 'Valid stack costs object is required.' });
    return;
  }
  try {
    const user = await resolveSqlUser(req);
    const saved = await upsertStackCosts(user.id, req.body);
    res.json({ stackCosts: saved });
  } catch (err) {
    handleRouteError(res, err, 'Failed to save stack costs.');
  }
});

router.put('/products/:id', async (req, res) => {
  const id = ensureSafeId(req.params.id);
  const body = req.body;
  if (
    !id ||
    !isPlainObject(body) ||
    typeof body.name !== 'string' ||
    !body.name.trim() ||
    !Number.isFinite(Number(body.price)) ||
    Number(body.price) < 0 ||
    !isValidHttpUrl(body.checkoutUrl)
  ) {
    res.status(400).json({
      error: 'Valid product id, name, non-negative price, and http/https checkoutUrl are required.',
    });
    return;
  }
  try {
    const user = await resolveSqlUser(req);
    const saved = await upsertProduct(user.id, {
      ...body,
      id,
      name: body.name.trim().slice(0, 120),
      price: Number(body.price),
      checkoutUrl: body.checkoutUrl.trim(),
    });
    res.json({ product: saved });
  } catch (err) {
    handleRouteError(res, err, 'Failed to save product.');
  }
});

router.delete('/products/:id', async (req, res) => {
  const id = ensureSafeId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid product id.' });
    return;
  }
  try {
    const user = await resolveSqlUser(req);
    await deleteProduct(user.id, id);
    res.status(204).end();
  } catch (err) {
    handleRouteError(res, err, 'Failed to delete product.');
  }
});

router.put('/campaigns/:id', async (req, res) => {
  const id = ensureSafeId(req.params.id);
  const body = req.body;
  if (!id || !isPlainObject(body) || typeof body.name !== 'string' || !body.name.trim()) {
    res.status(400).json({ error: 'Valid campaign id and name are required.' });
    return;
  }
  try {
    const user = await resolveSqlUser(req);
    const saved = await upsertCampaign(user.id, {
      ...body,
      id,
      name: body.name.trim().slice(0, 160),
    });
    res.json({ campaign: saved });
  } catch (err) {
    handleRouteError(res, err, 'Failed to save campaign.');
  }
});

router.delete('/campaigns/:id', async (req, res) => {
  const id = ensureSafeId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid campaign id.' });
    return;
  }
  try {
    const user = await resolveSqlUser(req);
    await deleteCampaign(user.id, id);
    res.status(204).end();
  } catch (err) {
    handleRouteError(res, err, 'Failed to delete campaign.');
  }
});

router.put('/models/:id', async (req, res) => {
  const id = ensureSafeId(req.params.id);
  const body = req.body;
  if (!id || !isPlainObject(body) || typeof body.label !== 'string' || !body.label.trim()) {
    res.status(400).json({ error: 'Valid model id and label are required.' });
    return;
  }
  try {
    const user = await resolveSqlUser(req);
    const saved = await upsertModelSlot(user.id, {
      ...body,
      id,
      label: body.label.trim().slice(0, 120),
    });
    res.json({ model: saved });
  } catch (err) {
    handleRouteError(res, err, 'Failed to save model slot.');
  }
});

router.delete('/models/:id', async (req, res) => {
  const id = ensureSafeId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid model id.' });
    return;
  }
  try {
    const user = await resolveSqlUser(req);
    await deleteModelSlot(user.id, id);
    res.status(204).end();
  } catch (err) {
    handleRouteError(res, err, 'Failed to delete model slot.');
  }
});

router.post('/seed', async (req, res) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: 'Valid workspace snapshot object is required.' });
    return;
  }
  try {
    const user = await resolveSqlUser(req);
    const body = req.body;
    const cleanBrand = isPlainObject(body.brandProfile)
      ? (({ logoDataUrl: _l, ...rest }) => rest)(body.brandProfile)
      : null;
    const cleanProducts = Array.isArray(body.products)
      ? body.products
          .filter(
            (p) =>
              isPlainObject(p) &&
              ensureSafeId(p.id) &&
              typeof p.name === 'string' &&
              p.name.trim() &&
              Number.isFinite(Number(p.price)) &&
              Number(p.price) >= 0 &&
              isValidHttpUrl(p.checkoutUrl)
          )
          .slice(0, 50)
          .map((p) => ({
            ...p,
            id: ensureSafeId(p.id),
            name: p.name.trim().slice(0, 120),
            price: Number(p.price),
            checkoutUrl: p.checkoutUrl.trim(),
          }))
      : [];
    const cleanCampaigns = Array.isArray(body.campaigns)
      ? body.campaigns
          .filter((c) => isPlainObject(c) && ensureSafeId(c.id) && typeof c.name === 'string' && c.name.trim())
          .slice(0, 50)
          .map((c) => ({ ...c, id: ensureSafeId(c.id), name: c.name.trim().slice(0, 160) }))
      : [];
    const cleanModels = Array.isArray(body.modelPool)
      ? body.modelPool
          .filter((m) => isPlainObject(m) && ensureSafeId(m.id) && typeof m.label === 'string' && m.label.trim())
          .slice(0, 30)
          .map((m) => ({ ...m, id: ensureSafeId(m.id), label: m.label.trim().slice(0, 120) }))
      : [];
    const cleanLogs = Array.isArray(body.factCheckLogs)
      ? body.factCheckLogs
          .filter((l) => isPlainObject(l) && typeof l.summary === 'string' && l.summary.trim())
          .slice(0, 30)
          .map((l, idx) => ({
            ...l,
            id: ensureSafeId(l.id) || `fc-seed-${idx}-${Date.now()}`,
            summary: l.summary.trim().slice(0, 600),
          }))
      : [];

    const result = await seedWorkspaceSnapshot(user.id, {
      brandProfile: cleanBrand,
      aiSettings: isPlainObject(body.aiSettings) ? body.aiSettings : null,
      stackCosts: isPlainObject(body.stackCosts) ? body.stackCosts : null,
      products: cleanProducts,
      campaigns: cleanCampaigns,
      modelPool: cleanModels,
      factCheckLogs: cleanLogs,
    });
    res.json(result);
  } catch (err) {
    handleRouteError(res, err, 'Failed to sync workspace snapshot.');
  }
});

router.post('/fact-check-logs', async (req, res) => {
  const body = req.body;
  const id = ensureSafeId(body?.id) || `fc-${Date.now()}`;
  if (!isPlainObject(body) || typeof body.summary !== 'string' || !body.summary.trim()) {
    res.status(400).json({ error: 'Valid fact-check log payload with summary is required.' });
    return;
  }
  try {
    const user = await resolveSqlUser(req);
    const saved = await insertFactCheckLog(user.id, {
      ...body,
      id,
      summary: body.summary.trim().slice(0, 600),
    });
    res.status(201).json({ log: saved });
  } catch (err) {
    handleRouteError(res, err, 'Failed to record fact-check log.');
  }
});

export default router;
