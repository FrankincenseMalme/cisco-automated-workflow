import { and, desc, eq } from 'drizzle-orm';
import { getDb } from './index.js';
import {
  aiModelPool,
  aiSettings,
  brandProfiles,
  campaigns,
  factCheckLogs,
  products,
  stackCosts,
  users,
} from './schema.js';

function wrapDbError(context, error) {
  if (error && error.statusCode === 503) {
    throw error;
  }
  console.error(`[db:${context}]`, error);
  const sanitized = new Error('Database operation failed. Please try again later.', {
    cause: error,
  });
  sanitized.statusCode = 500;
  throw sanitized;
}

export async function getOrCreateUser({ uid, email, displayName = null }) {
  try {
    const db = getDb();
    const safeEmail = email || `${uid}@users.local`;
    const rows = await db
      .insert(users)
      .values({
        uid,
        email: safeEmail,
        displayName,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: safeEmail,
          displayName,
          updatedAt: new Date(),
        },
      })
      .returning();
    return rows[0];
  } catch (error) {
    wrapDbError('getOrCreateUser', error);
  }
}

export async function loadWorkspaceSnapshot(userId) {
  try {
    const db = getDb();
    const [brandRows, aiRows, costRows, productRows, campaignRows, modelRows, logRows] =
      await Promise.all([
        db.select().from(brandProfiles).where(eq(brandProfiles.userId, userId)).limit(1),
        db.select().from(aiSettings).where(eq(aiSettings.userId, userId)).limit(1),
        db.select().from(stackCosts).where(eq(stackCosts.userId, userId)).limit(1),
        db.select().from(products).where(eq(products.userId, userId)).orderBy(products.id),
        db.select().from(campaigns).where(eq(campaigns.userId, userId)).orderBy(desc(campaigns.createdAt)),
        db.select().from(aiModelPool).where(eq(aiModelPool.userId, userId)).orderBy(aiModelPool.id),
        db
          .select()
          .from(factCheckLogs)
          .where(eq(factCheckLogs.userId, userId))
          .orderBy(desc(factCheckLogs.createdAt))
          .limit(50),
      ]);

    return {
      brandProfile: brandRows[0]?.data ?? null,
      aiSettings: aiRows[0]?.data ?? null,
      stackCosts: costRows[0]?.data ?? null,
      products: productRows.map((row) => row.data),
      campaigns: campaignRows.map((row) => row.data),
      modelPool: modelRows.map((row) => row.data),
      factCheckLogs: logRows.map((row) => row.data),
    };
  } catch (error) {
    wrapDbError('loadWorkspaceSnapshot', error);
  }
}

export async function upsertBrandProfile(userId, data) {
  try {
    const db = getDb();
    const rows = await db
      .insert(brandProfiles)
      .values({ userId, data, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: brandProfiles.userId,
        set: { data, updatedAt: new Date() },
      })
      .returning();
    return rows[0]?.data ?? null;
  } catch (error) {
    wrapDbError('upsertBrandProfile', error);
  }
}

export async function upsertAiSettings(userId, data) {
  try {
    const db = getDb();
    const rows = await db
      .insert(aiSettings)
      .values({ userId, data, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: aiSettings.userId,
        set: { data, updatedAt: new Date() },
      })
      .returning();
    return rows[0]?.data ?? null;
  } catch (error) {
    wrapDbError('upsertAiSettings', error);
  }
}

export async function upsertStackCosts(userId, data) {
  try {
    const db = getDb();
    const rows = await db
      .insert(stackCosts)
      .values({ userId, data, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: stackCosts.userId,
        set: { data, updatedAt: new Date() },
      })
      .returning();
    return rows[0]?.data ?? null;
  } catch (error) {
    wrapDbError('upsertStackCosts', error);
  }
}

export async function upsertProduct(userId, item) {
  try {
    const db = getDb();
    const payload = {
      userId,
      externalId: item.id,
      name: item.name,
      category: item.category || 'Accounting',
      currency: item.currency === 'USD' ? 'USD' : 'NGN',
      price: Number(item.price) || 0,
      cohortDate: item.cohortDate || '2027-02-01',
      durationWeeks: Math.max(1, Math.min(52, Number(item.durationWeeks) || 4)),
      checkoutUrl: item.checkoutUrl,
      active: item.active !== false,
      data: item,
      updatedAt: new Date(),
    };

    const rows = await db
      .insert(products)
      .values(payload)
      .onConflictDoUpdate({
        target: [products.userId, products.externalId],
        set: {
          name: payload.name,
          category: payload.category,
          currency: payload.currency,
          price: payload.price,
          cohortDate: payload.cohortDate,
          durationWeeks: payload.durationWeeks,
          checkoutUrl: payload.checkoutUrl,
          active: payload.active,
          data: payload.data,
          updatedAt: payload.updatedAt,
        },
      })
      .returning();
    return rows[0]?.data ?? null;
  } catch (error) {
    wrapDbError('upsertProduct', error);
  }
}

export async function deleteProduct(userId, externalId) {
  try {
    const db = getDb();
    await db
      .delete(products)
      .where(and(eq(products.userId, userId), eq(products.externalId, externalId)));
  } catch (error) {
    wrapDbError('deleteProduct', error);
  }
}

export async function upsertCampaign(userId, item) {
  try {
    const db = getDb();
    const payload = {
      userId,
      externalId: item.id,
      name: item.name,
      status: item.status || 'active',
      postsPublished: Math.max(0, Number(item.postsPublished) || 0),
      data: item,
      updatedAt: new Date(),
    };

    const rows = await db
      .insert(campaigns)
      .values(payload)
      .onConflictDoUpdate({
        target: [campaigns.userId, campaigns.externalId],
        set: {
          name: payload.name,
          status: payload.status,
          postsPublished: payload.postsPublished,
          data: payload.data,
          updatedAt: payload.updatedAt,
        },
      })
      .returning();
    return rows[0]?.data ?? null;
  } catch (error) {
    wrapDbError('upsertCampaign', error);
  }
}

export async function deleteCampaign(userId, externalId) {
  try {
    const db = getDb();
    await db
      .delete(campaigns)
      .where(and(eq(campaigns.userId, userId), eq(campaigns.externalId, externalId)));
  } catch (error) {
    wrapDbError('deleteCampaign', error);
  }
}

export async function upsertModelSlot(userId, item) {
  try {
    const db = getDb();
    const payload = {
      userId,
      externalId: item.id,
      label: item.label,
      provider: item.provider || 'Google',
      enabled: item.enabled !== false,
      data: item,
      updatedAt: new Date(),
    };

    const rows = await db
      .insert(aiModelPool)
      .values(payload)
      .onConflictDoUpdate({
        target: [aiModelPool.userId, aiModelPool.externalId],
        set: {
          label: payload.label,
          provider: payload.provider,
          enabled: payload.enabled,
          data: payload.data,
          updatedAt: payload.updatedAt,
        },
      })
      .returning();
    return rows[0]?.data ?? null;
  } catch (error) {
    wrapDbError('upsertModelSlot', error);
  }
}

export async function deleteModelSlot(userId, externalId) {
  try {
    const db = getDb();
    await db
      .delete(aiModelPool)
      .where(and(eq(aiModelPool.userId, userId), eq(aiModelPool.externalId, externalId)));
  } catch (error) {
    wrapDbError('deleteModelSlot', error);
  }
}

export async function insertFactCheckLog(userId, item) {
  try {
    const db = getDb();
    const payload = {
      userId,
      externalId: item.id,
      softwareName: item.softwareName || 'Unknown',
      platform: item.platform || 'instagram',
      passed: Boolean(item.passed),
      issueCount: Math.max(0, Number(item.issueCount) || 0),
      retried: Boolean(item.retried),
      summary: String(item.summary || '').slice(0, 600),
      data: item,
    };

    const rows = await db
      .insert(factCheckLogs)
      .values(payload)
      .onConflictDoUpdate({
        target: [factCheckLogs.userId, factCheckLogs.externalId],
        set: {
          softwareName: payload.softwareName,
          platform: payload.platform,
          passed: payload.passed,
          issueCount: payload.issueCount,
          retried: payload.retried,
          summary: payload.summary,
          data: payload.data,
        },
      })
      .returning();
    return rows[0]?.data ?? null;
  } catch (error) {
    wrapDbError('insertFactCheckLog', error);
  }
}

export async function seedWorkspaceSnapshot(userId, snapshot) {
  try {
    const tasks = [];
    if (snapshot.brandProfile) {
      tasks.push(upsertBrandProfile(userId, snapshot.brandProfile));
    }
    if (snapshot.aiSettings) {
      tasks.push(upsertAiSettings(userId, snapshot.aiSettings));
    }
    if (snapshot.stackCosts) {
      tasks.push(upsertStackCosts(userId, snapshot.stackCosts));
    }
    for (const p of (snapshot.products || []).slice(0, 50)) {
      tasks.push(upsertProduct(userId, p));
    }
    for (const c of (snapshot.campaigns || []).slice(0, 50)) {
      tasks.push(upsertCampaign(userId, c));
    }
    for (const m of (snapshot.modelPool || []).slice(0, 30)) {
      tasks.push(upsertModelSlot(userId, m));
    }
    for (const l of (snapshot.factCheckLogs || []).slice(0, 30)) {
      tasks.push(insertFactCheckLog(userId, l));
    }
    await Promise.all(tasks);
    return { synced: true };
  } catch (error) {
    wrapDbError('seedWorkspaceSnapshot', error);
  }
}
