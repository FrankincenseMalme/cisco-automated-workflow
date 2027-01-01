import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase.js';

const HEX_RE = /^#[0-9a-fA-F]{3,8}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ID_RE = /^[a-zA-Z0-9_\-]+$/;

const ALLOWED_PRESETS = new Set(['ultra_lean', 'balanced_growth', 'executive_b2b']);
const ALLOWED_THINKING = new Set(['minimal', 'low', 'medium']);
const ALLOWED_CURRENCIES = new Set(['NGN', 'USD']);
const ALLOWED_CHANNELS = new Set(['facebook', 'instagram', 'x', 'reel_video']);
const ALLOWED_STATUSES = new Set(['active', 'scheduled', 'paused', 'stopped']);
const ALLOWED_LOG_PLATFORMS = new Set(['instagram', 'facebook', 'x_linkfree', 'reel_video']);

function safeStr(val, maxLen, fallback = '') {
  return String(val ?? fallback).trim().slice(0, maxLen);
}

function safeId(val, fallback) {
  const cleaned = String(val ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '-')
    .slice(0, 128);
  return ID_RE.test(cleaned) && cleaned.length >= 1 ? cleaned : fallback;
}

function safeHex(val, fallback) {
  const str = String(val ?? '').trim();
  return HEX_RE.test(str) ? str : fallback;
}

function safeIsoDate(val, fallback) {
  const str = String(val ?? '').trim();
  return ISO_DATE_RE.test(str) ? str : fallback;
}

function safeHttpUrl(val) {
  const raw = safeStr(val, 500, '');
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

function safeNum(val, min, max, fallback) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function safeStringList(val, maxItems, maxItemLen) {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => safeStr(item, maxItemLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function buildBrandProfileFields(profile) {
  return {
    brandName: safeStr(profile?.brandName, 120, 'CISCO Tutors') || 'CISCO Tutors',
    tagline: safeStr(profile?.tagline, 240, ''),
    primaryColor: safeHex(profile?.primaryColor, '#0F172A'),
    secondaryColor: safeHex(profile?.secondaryColor, '#0F4C81'),
    accentColor: safeHex(profile?.accentColor, '#16A34A'),
    headingFont: safeStr(profile?.headingFont, 80, 'Plus Jakarta Sans'),
    bodyFont: safeStr(profile?.bodyFont, 80, 'DM Sans'),
    logoFilename: safeStr(profile?.logoFilename, 180, 'cisco-tutors-logo-transparent.png'),
    logoVariant: safeStr(profile?.logoVariant, 40, 'wordmark_light'),
    socialHandle: safeStr(profile?.socialHandle, 80, '@ciscotutors_ng'),
    pinnedBioUrl: safeHttpUrl(profile?.pinnedBioUrl),
    telegramOnboardingUrl: safeHttpUrl(profile?.telegramOnboardingUrl),
    introBumperFile: safeStr(profile?.introBumperFile, 240, ''),
    outroBumperFile: safeStr(profile?.outroBumperFile, 240, ''),
    ttsVoice: safeStr(profile?.ttsVoice, 80, 'en-NG-EzinneNeural'),
    contactEmail: safeStr(profile?.contactEmail, 180, ''),
    updatedAt: serverTimestamp(),
  };
}

export function buildAiSettingsFields(settings) {
  const presetId = ALLOWED_PRESETS.has(settings?.presetId) ? settings.presetId : 'ultra_lean';
  const thinkingLevel = ALLOWED_THINKING.has(settings?.thinkingLevel) ? settings.thinkingLevel : 'low';
  return {
    presetId,
    thinkingLevel,
    defaultTone: safeStr(settings?.defaultTone, 240, 'Direct, practical, results-first for SMEs'),
    regionContext: safeStr(settings?.regionContext, 240, 'Nigerian & diaspora SMEs'),
    strictFactLock: settings?.strictFactLock !== false,
    enforceXLinkFree: settings?.enforceXLinkFree !== false,
    maxFactGateRetries: Math.round(safeNum(settings?.maxFactGateRetries, 1, 5, 3)),
    dailyPostCap: Math.round(safeNum(settings?.dailyPostCap, 1, 6, 2)),
    postingTimesWat: safeStr(settings?.postingTimesWat, 120, '08:30, 18:30'),
    dmReplyDelaySeconds: Math.round(safeNum(settings?.dmReplyDelaySeconds, 0, 120, 12)),
    includeHashtagsCount: Math.round(safeNum(settings?.includeHashtagsCount, 0, 8, 4)),
    autoIncludeDmCta: settings?.autoIncludeDmCta !== false,
    customBrandGuardrail: safeStr(settings?.customBrandGuardrail, 600, ''),
    updatedAt: serverTimestamp(),
  };
}

export function buildStackCostsFields(costs) {
  return {
    vpsPlanUsd: safeNum(costs?.vpsPlanUsd, 0, 1000, 6),
    openRouterPostsPerMonth: safeNum(costs?.openRouterPostsPerMonth, 0, 10000, 120),
    avgOpenRouterCostPerPostUsd: safeNum(costs?.avgOpenRouterCostPerPostUsd, 0, 10, 0.02),
    falImagesPerMonth: safeNum(costs?.falImagesPerMonth, 0, 10000, 90),
    falCostPerImageUsd: safeNum(costs?.falCostPerImageUsd, 0, 10, 0.04),
    xPostsPerMonth: safeNum(costs?.xPostsPerMonth, 0, 10000, 60),
    xReadsPerMonth: safeNum(costs?.xReadsPerMonth, 0, 100000, 400),
    xLinkFreeEnabled: costs?.xLinkFreeEnabled !== false,
    includeManyChat: Boolean(costs?.includeManyChat),
    updatedAt: serverTimestamp(),
  };
}

function buildProductMutableFields(product) {
  return {
    name: safeStr(product?.name, 120, 'Untitled') || 'Untitled',
    slug: safeStr(product?.slug, 120, 'course'),
    category: safeStr(product?.category, 60, 'Accounting'),
    currency: ALLOWED_CURRENCIES.has(product?.currency) ? product.currency : 'NGN',
    price: safeNum(product?.price, 0, 100000000, 0),
    cohortDate: safeIsoDate(product?.cohortDate, '2027-02-01'),
    durationWeeks: Math.round(safeNum(product?.durationWeeks, 1, 52, 4)),
    checkoutUrl: safeHttpUrl(product?.checkoutUrl),
    checkoutProvider: safeStr(product?.checkoutProvider, 40, 'Selar'),
    targetAudience: safeStr(product?.targetAudience, 240, ''),
    screenRecordingFile: safeStr(product?.screenRecordingFile, 240, ''),
    keyOutcomes: safeStringList(product?.keyOutcomes, 10, 240),
    approvedDiscounts: safeStringList(product?.approvedDiscounts, 10, 120),
    active: product?.active !== false,
    updatedAt: serverTimestamp(),
  };
}

function buildCampaignMutableFields(campaign) {
  const channels = Array.isArray(campaign?.channels)
    ? campaign.channels.filter((c) => ALLOWED_CHANNELS.has(c)).slice(0, 5)
    : ['instagram'];
  return {
    name: safeStr(campaign?.name, 160, 'Campaign') || 'Campaign',
    objective: safeStr(campaign?.objective, 400, ''),
    focusSegment: safeStr(campaign?.focusSegment, 160, ''),
    softwareIds: safeStringList(campaign?.softwareIds, 20, 128),
    channels: channels.length > 0 ? channels : ['instagram'],
    postsPerDay: Math.round(safeNum(campaign?.postsPerDay, 1, 10, 1)),
    startDate: safeIsoDate(campaign?.startDate, '2027-01-01'),
    stopDate: safeIsoDate(campaign?.stopDate, '2027-02-01'),
    xLinkFreeMode: campaign?.xLinkFreeMode !== false,
    status: ALLOWED_STATUSES.has(campaign?.status) ? campaign.status : 'scheduled',
    postsPublished: Math.round(safeNum(campaign?.postsPublished, 0, 100000, 0)),
    updatedAt: serverTimestamp(),
  };
}

function buildModelMutableFields(slot) {
  return {
    label: safeStr(slot?.label, 100, 'Model') || 'Model',
    openRouterId: safeStr(slot?.openRouterId, 160, 'google/gemini-2.5-flash') || 'google/gemini-2.5-flash',
    provider: safeStr(slot?.provider, 60, 'Custom'),
    costPer1MTokens: safeNum(slot?.costPer1MTokens, 0, 1000, 0.2),
    strength: safeStr(slot?.strength, 240, ''),
    enabled: slot?.enabled !== false,
    updatedAt: serverTimestamp(),
  };
}

function toClientData(docSnap) {
  const raw = docSnap.data();
  const { ownerId: _o, updatedAt: _u, createdAt, ...rest } = raw;
  return {
    ...rest,
    ...(createdAt && typeof createdAt.toDate === 'function'
      ? { createdAt: createdAt.toDate().toISOString() }
      : {}),
  };
}

export async function loadWorkspaceFromFirestore(uid) {
  const metaPath = `users/${uid}/meta/state`;
  let metaSnap;
  try {
    metaSnap = await getDoc(doc(db, 'users', uid, 'meta', 'state'));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, metaPath);
  }

  if (!metaSnap.exists()) {
    return { seeded: false };
  }

  try {
    const [brandSnap, aiSnap, costsSnap, productsSnap, campaignsSnap, modelsSnap, logsSnap] =
      await Promise.all([
        getDoc(doc(db, 'users', uid, 'brandProfile', 'main')),
        getDoc(doc(db, 'users', uid, 'aiSettings', 'main')),
        getDoc(doc(db, 'users', uid, 'stackCosts', 'main')),
        getDocs(query(collection(db, 'users', uid, 'products'), where('ownerId', '==', uid), limit(100))),
        getDocs(query(collection(db, 'users', uid, 'campaigns'), where('ownerId', '==', uid), limit(100))),
        getDocs(query(collection(db, 'users', uid, 'modelPool'), where('ownerId', '==', uid), limit(50))),
        getDocs(query(collection(db, 'users', uid, 'factLogs'), where('ownerId', '==', uid), limit(50))),
      ]);

    const logs = logsSnap.docs
      .map(toClientData)
      .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));

    return {
      seeded: true,
      brandProfile: brandSnap.exists() ? toClientData(brandSnap) : null,
      aiSettings: aiSnap.exists() ? toClientData(aiSnap) : null,
      stackCosts: costsSnap.exists() ? toClientData(costsSnap) : null,
      products: productsSnap.docs.map(toClientData),
      campaigns: campaignsSnap.docs.map(toClientData),
      modelPool: modelsSnap.docs.map(toClientData),
      factLogs: logs,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}`);
  }
}

export async function seedWorkspaceToFirestore(uid, snapshot) {
  const metaRef = doc(db, 'users', uid, 'meta', 'state');
  try {
    const existingMeta = await getDoc(metaRef);
    if (existingMeta.exists()) {
      return { alreadySeeded: true };
    }

    const batch = writeBatch(db);

    batch.set(metaRef, {
      ownerId: uid,
      seeded: true,
      seededAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', uid, 'brandProfile', 'main'), {
      ownerId: uid,
      ...buildBrandProfileFields(snapshot.brandProfile),
    });

    batch.set(doc(db, 'users', uid, 'aiSettings', 'main'), {
      ownerId: uid,
      ...buildAiSettingsFields(snapshot.aiSettings),
    });

    batch.set(doc(db, 'users', uid, 'stackCosts', 'main'), {
      ownerId: uid,
      ...buildStackCostsFields(snapshot.stackCosts),
    });

    for (const p of (snapshot.products || []).slice(0, 50)) {
      const id = safeId(p.id, `sw-${Date.now()}`);
      batch.set(doc(db, 'users', uid, 'products', id), {
        ownerId: uid,
        id,
        ...buildProductMutableFields(p),
        createdAt: serverTimestamp(),
      });
    }

    for (const c of (snapshot.campaigns || []).slice(0, 50)) {
      const id = safeId(c.id, `cmp-${Date.now()}`);
      batch.set(doc(db, 'users', uid, 'campaigns', id), {
        ownerId: uid,
        id,
        ...buildCampaignMutableFields(c),
        createdAt: serverTimestamp(),
      });
    }

    for (const m of (snapshot.modelPool || []).slice(0, 30)) {
      const id = safeId(m.id, `mdl-${Date.now()}`);
      batch.set(doc(db, 'users', uid, 'modelPool', id), {
        ownerId: uid,
        id,
        ...buildModelMutableFields(m),
      });
    }

    for (const l of (snapshot.factLogs || []).slice(0, 30)) {
      const id = safeId(l.id, `fc-${Date.now()}`);
      batch.set(doc(db, 'users', uid, 'factLogs', id), {
        ownerId: uid,
        id,
        timestamp: safeStr(l.timestamp, 40, new Date().toISOString().slice(0, 16).replace('T', ' ')),
        softwareName: safeStr(l.softwareName, 120, 'Course'),
        platform: ALLOWED_LOG_PLATFORMS.has(l.platform) ? l.platform : 'instagram',
        modelLabel: safeStr(l.modelLabel, 100, 'Gemini Flash'),
        passed: Boolean(l.passed),
        issueCount: Math.round(safeNum(l.issueCount, 0, 100, 0)),
        summary: safeStr(l.summary, 500, ''),
        retried: Boolean(l.retried),
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return { alreadySeeded: false };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/meta/state`);
  }
}

export async function saveBrandProfileRemote(uid, profile) {
  const path = `users/${uid}/brandProfile/main`;
  try {
    await updateDoc(doc(db, 'users', uid, 'brandProfile', 'main'), buildBrandProfileFields(profile));
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveAiSettingsRemote(uid, settings) {
  const path = `users/${uid}/aiSettings/main`;
  try {
    await updateDoc(doc(db, 'users', uid, 'aiSettings', 'main'), buildAiSettingsFields(settings));
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveStackCostsRemote(uid, costs) {
  const path = `users/${uid}/stackCosts/main`;
  try {
    await updateDoc(doc(db, 'users', uid, 'stackCosts', 'main'), buildStackCostsFields(costs));
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function upsertProductRemote(uid, product, isNew) {
  const id = safeId(product.id, `sw-${Date.now()}`);
  const path = `users/${uid}/products/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'products', id);
    if (isNew) {
      await setDoc(ref, {
        ownerId: uid,
        id,
        ...buildProductMutableFields(product),
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, buildProductMutableFields(product));
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteProductRemote(uid, productId) {
  const id = safeId(productId, '');
  if (!id) return;
  const path = `users/${uid}/products/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'products', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function upsertCampaignRemote(uid, campaign, isNew) {
  const id = safeId(campaign.id, `cmp-${Date.now()}`);
  const path = `users/${uid}/campaigns/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'campaigns', id);
    if (isNew) {
      await setDoc(ref, {
        ownerId: uid,
        id,
        ...buildCampaignMutableFields(campaign),
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, buildCampaignMutableFields(campaign));
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function updateCampaignStatusRemote(uid, campaignId, status) {
  const id = safeId(campaignId, '');
  if (!id || !ALLOWED_STATUSES.has(status)) return;
  const path = `users/${uid}/campaigns/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'campaigns', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCampaignRemote(uid, campaignId) {
  const id = safeId(campaignId, '');
  if (!id) return;
  const path = `users/${uid}/campaigns/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'campaigns', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function upsertModelSlotRemote(uid, slot, isNew) {
  const id = safeId(slot.id, `mdl-${Date.now()}`);
  const path = `users/${uid}/modelPool/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'modelPool', id);
    if (isNew) {
      await setDoc(ref, {
        ownerId: uid,
        id,
        ...buildModelMutableFields(slot),
      });
    } else {
      await updateDoc(ref, buildModelMutableFields(slot));
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function toggleModelSlotRemote(uid, modelId, enabled) {
  const id = safeId(modelId, '');
  if (!id) return;
  const path = `users/${uid}/modelPool/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'modelPool', id), {
      enabled: Boolean(enabled),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteModelSlotRemote(uid, modelId) {
  const id = safeId(modelId, '');
  if (!id) return;
  const path = `users/${uid}/modelPool/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'modelPool', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function appendFactLogRemote(uid, entry) {
  const id = safeId(entry.id, `fc-${Date.now()}`);
  const path = `users/${uid}/factLogs/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'factLogs', id), {
      ownerId: uid,
      id,
      timestamp: safeStr(entry.timestamp, 40, new Date().toISOString().slice(0, 16).replace('T', ' ')),
      softwareName: safeStr(entry.softwareName, 120, 'Course'),
      platform: ALLOWED_LOG_PLATFORMS.has(entry.platform) ? entry.platform : 'instagram',
      modelLabel: safeStr(entry.modelLabel, 100, 'Gemini Flash'),
      passed: Boolean(entry.passed),
      issueCount: Math.round(safeNum(entry.issueCount, 0, 100, 0)),
      summary: safeStr(entry.summary, 500, ''),
      retried: Boolean(entry.retried),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
