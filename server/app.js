import 'dotenv/config';
import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { validateDraftAgainstVault } from '../src/shared/factChecker.js';
import sqlRoutes from './sqlRoutes.js';

const ALLOWED_PLATFORMS = new Set(['instagram', 'facebook', 'x_linkfree', 'reel_video']);
const ALLOWED_THINKING_LEVELS = new Set(['minimal', 'low', 'medium']);
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const MAX_TEXT_LENGTH = 6_000;
const MAX_SHORT_TEXT_LENGTH = 400;

const rateBuckets = new Map();

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function aiRateLimiter(req, res, next) {
  const now = Date.now();
  const key = getClientIp(req);

  // Periodically prune expired buckets to keep memory bounded
  if (rateBuckets.size > 500) {
    for (const [ip, entry] of rateBuckets.entries()) {
      if (now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
        rateBuckets.delete(ip);
      }
    }
  }

  const current = rateBuckets.get(key);
  if (!current || now - current.windowStart > RATE_LIMIT_WINDOW_MS) {
    rateBuckets.set(key, { windowStart: now, count: 1 });
    next();
    return;
  }

  if (current.count >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((RATE_LIMIT_WINDOW_MS - (now - current.windowStart)) / 1000)
    );
    res.setHeader('Retry-After', String(retryAfterSec));
    res.status(429).json({
      error: `Too many AI requests. Please wait ${retryAfterSec}s and try again.`,
    });
    return;
  }

  current.count += 1;
  next();
}

function getAllowedOrigins(req) {
  const allowed = new Set();
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (typeof host === 'string' && host.trim()) {
    const firstHost = host.split(',')[0].trim();
    allowed.add(`https://${firstHost}`);
    allowed.add(`http://${firstHost}`);
  }
  if (process.env.APP_URL) {
    allowed.add(process.env.APP_URL.replace(/\/+$/, ''));
  }
  if (process.env.VERCEL_URL) {
    allowed.add(`https://${process.env.VERCEL_URL.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`);
  }
  if (process.env.ALLOWED_ORIGINS) {
    for (const origin of process.env.ALLOWED_ORIGINS.split(',')) {
      const trimmed = origin.trim().replace(/\/+$/, '');
      if (trimmed) allowed.add(trimmed);
    }
  }
  return allowed;
}

function corsAndSecurityMiddleware(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  if (req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store');
    const origin = req.headers.origin;
    if (typeof origin === 'string' && origin.trim()) {
      const normalized = origin.trim().replace(/\/+$/, '');
      const allowed = getAllowedOrigins(req);
      if (allowed.has(normalized)) {
        res.setHeader('Access-Control-Allow-Origin', normalized);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      } else if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.status(403).json({ error: 'Cross-origin request blocked.' });
        return;
      }
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
  }

  next();
}

function toSafeString(value, maxLen = MAX_SHORT_TEXT_LENGTH, fallback = '') {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

function toSafeUrl(value, fallback = '') {
  const raw = toSafeString(value, 500, fallback);
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function toSafePlatform(value) {
  return typeof value === 'string' && ALLOWED_PLATFORMS.has(value) ? value : 'instagram';
}

function toSafeThinkingLevel(value) {
  return typeof value === 'string' && ALLOWED_THINKING_LEVELS.has(value) ? value : 'low';
}

function sanitizeProduct(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const name = toSafeString(raw.name, 120);
  const price = Number(raw.price);
  if (!name || !Number.isFinite(price) || price < 0) return null;

  const checkoutUrl = toSafeUrl(raw.checkoutUrl);
  if (!checkoutUrl) return null;

  const currency = raw.currency === 'USD' ? 'USD' : 'NGN';
  const durationWeeks = Number(raw.durationWeeks);

  return {
    id: toSafeString(raw.id, 80, 'sw-item'),
    name,
    category: toSafeString(raw.category, 60, 'Accounting'),
    currency,
    price,
    cohortDate: /^\d{4}-\d{2}-\d{2}$/.test(String(raw.cohortDate || ''))
      ? String(raw.cohortDate)
      : '2027-02-01',
    durationWeeks: Number.isFinite(durationWeeks)
      ? Math.min(52, Math.max(1, Math.round(durationWeeks)))
      : 4,
    checkoutUrl,
    checkoutProvider: toSafeString(raw.checkoutProvider, 40, 'Selar'),
    targetAudience: toSafeString(raw.targetAudience, 240, 'SMEs & finance teams'),
    keyOutcomes: Array.isArray(raw.keyOutcomes)
      ? raw.keyOutcomes.slice(0, 8).map((o) => toSafeString(o, 220)).filter(Boolean)
      : [],
    approvedDiscounts: Array.isArray(raw.approvedDiscounts)
      ? raw.approvedDiscounts.slice(0, 6).map((d) => toSafeString(d, 100)).filter(Boolean)
      : [],
    active: raw.active !== false,
  };
}

function sanitizeBrandProfile(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const brandName = toSafeString(raw.brandName, 120);
  if (!brandName) return null;

  return {
    brandName,
    socialHandle: toSafeString(raw.socialHandle, 80, '@ciscotutors_ng'),
    pinnedBioUrl: toSafeUrl(raw.pinnedBioUrl, 'https://selar.co/m/ciscotutors') || 'https://selar.co/m/ciscotutors',
    telegramOnboardingUrl:
      toSafeUrl(raw.telegramOnboardingUrl, 'https://t.me/+ciscotutors-onboarding') ||
      'https://t.me/+ciscotutors-onboarding',
  };
}

function sanitizeAllProducts(rawList, fallbackProduct) {
  if (!Array.isArray(rawList)) return [fallbackProduct];
  const valid = rawList.slice(0, 40).map(sanitizeProduct).filter(Boolean);
  return valid.length > 0 ? valid : [fallbackProduct];
}

function sanitizeAiSettings(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const hashtagCount = Number(src.includeHashtagsCount);
  return {
    thinkingLevel: toSafeThinkingLevel(src.thinkingLevel),
    defaultTone: toSafeString(src.defaultTone, 240, 'Direct, practical, SME-focused'),
    regionContext: toSafeString(src.regionContext, 240, 'Nigerian & diaspora SMEs'),
    strictFactLock: src.strictFactLock !== false,
    enforceXLinkFree: src.enforceXLinkFree !== false,
    autoIncludeDmCta: src.autoIncludeDmCta !== false,
    includeHashtagsCount: Number.isFinite(hashtagCount)
      ? Math.min(8, Math.max(0, Math.round(hashtagCount)))
      : 4,
    customBrandGuardrail: toSafeString(src.customBrandGuardrail, 600, ''),
  };
}

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error('AI service is not configured. Set GEMINI_API_KEY in your environment variables.');
    err.statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function formatPrice(product) {
  return product.currency === 'NGN'
    ? `₦${product.price.toLocaleString('en-US')}`
    : `$${product.price.toLocaleString('en-US')}`;
}

function parseModelJson(rawText) {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  return JSON.parse(cleaned);
}

function mapAiErrorResponse(err) {
  if (err && typeof err.statusCode === 'number') {
    return { status: err.statusCode, message: err.message };
  }
  const msg = err instanceof Error ? err.message : '';
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
    return { status: 403, message: 'GEMINI_API_KEY was rejected. Verify your API key configuration.' };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return { status: 429, message: 'AI quota or rate limit reached. Please retry shortly.' };
  }
  if (err instanceof SyntaxError) {
    return { status: 502, message: 'AI returned malformed JSON. Please retry.' };
  }
  return { status: 500, message: 'AI generation failed. Please try again.' };
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(corsAndSecurityMiddleware);
app.use(express.json({ limit: '1mb' }));

// Clean error response for malformed JSON payloads
app.use((err, _req, res, next) => {
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }
  if (err && err.type === 'entity.too.large') {
    res.status(413).json({ error: 'Request payload is too large (max 1 MB).' });
    return;
  }
  next(err);
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'cisco-tutors-brandlock-studio',
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post('/api/validate-draft', (req, res) => {
  try {
    const body = req.body || {};
    const text = toSafeString(body.text, MAX_TEXT_LENGTH);
    const product = sanitizeProduct(body.product);
    const brandProfile = sanitizeBrandProfile(body.brandProfile);

    if (!text || !product || !brandProfile) {
      res.status(400).json({ error: 'Valid text, product (with http/https checkoutUrl), and brandProfile are required.' });
      return;
    }

    const result = validateDraftAgainstVault({
      text,
      product,
      allProducts: sanitizeAllProducts(body.allProducts, product),
      brandProfile,
      platform: toSafePlatform(body.platform),
    });

    res.json(result);
  } catch {
    res.status(500).json({ error: 'Validation failed.' });
  }
});

app.post('/api/generate-post', aiRateLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const product = sanitizeProduct(body.product);
    const brandProfile = sanitizeBrandProfile(body.brandProfile);

    if (!product || !brandProfile) {
      res.status(400).json({ error: 'Valid product and brandProfile are required.' });
      return;
    }

    const allProducts = sanitizeAllProducts(body.allProducts, product);
    const aiSettings = sanitizeAiSettings(body.aiSettings);
    const targetPlatform = toSafePlatform(body.platform);
    const modelLabel = toSafeString(body.modelLabel, 80, 'Gemini Flash');
    const tone = toSafeString(body.tone, 240, aiSettings.defaultTone);
    const campaignFocus = toSafeString(
      body.campaignFocus,
      360,
      `Promote ${product.name} Cohort to ${product.targetAudience}`
    );
    const retryViolations = Array.isArray(body.retryViolations)
      ? body.retryViolations.slice(0, 12).map((v) => toSafeString(v, 300)).filter(Boolean)
      : [];
    const previousDraftText = toSafeString(body.previousDraftText, MAX_TEXT_LENGTH);

    const verifiedPrice = formatPrice(product);
    const isXLinkFree = targetPlatform === 'x_linkfree' && aiSettings.enforceXLinkFree;

    const ai = getGeminiClient();

    const systemInstruction = [
      `You are the strict database-grounded content writer for ${brandProfile.brandName}.`,
      `Target region & audience context: ${aiSettings.regionContext}.`,
      aiSettings.strictFactLock
        ? `STRICT FACT-LOCK: You MUST ONLY use facts explicitly provided in the VERIFIED KNOWLEDGE_BASE_RECORD JSON below.`
        : `Stay accurate to the provided product record.`,
      `NEVER invent discounts, promo codes, percentages off, free trials, fake cohort dates, or unknown URLs.`,
      `Exact approved spellings: "QuickBooks", "Moniebooks", "Shop Urban", "Zoho Books", "CISCO Tutors", "Microsoft Dynamics", "Odoo", "Xero", "Sage", "Excel".`,
      isXLinkFree
        ? `PLATFORM RULE (X Link-Free Cost Hack): DO NOT include ANY URL (no http://, https://, selar.co, or paystack.com) inside the caption field! Direct readers to "check our pinned bio link or reply DM" so publishing stays at $0.015/post instead of $0.20/post. You MAY put the checkout URL inside dmAutoReply.`
        : `Include the exact checkout URL (${product.checkoutUrl}) only in caption CTA or dmAutoReply.`,
      aiSettings.autoIncludeDmCta
        ? `End the caption with a short comment/DM trigger CTA (e.g., Comment ${product.name.toUpperCase()} for the verified enrollment link).`
        : '',
      aiSettings.customBrandGuardrail ? `Brand guardrail: ${aiSettings.customBrandGuardrail}` : '',
      `Keep headline punchy (5-8 words max) and subheadline concise (12-18 words max) so it fits cleanly inside a deterministic Brand-Lock poster template.`,
      `Provide ${aiSettings.includeHashtagsCount} concise hashtags.`,
      `Write voiceoverScript for a 22-30 second vertical video reading alongside a 12-second real screen recording of ${product.name}.`,
      `Return valid JSON matching the exact schema requested.`,
    ]
      .filter(Boolean)
      .join('\n');

    const recordJson = JSON.stringify(
      {
        brand_name: brandProfile.brandName,
        social_handle: brandProfile.socialHandle,
        pinned_bio_url: brandProfile.pinnedBioUrl,
        software_name: product.name,
        category: product.category,
        verified_price: verifiedPrice,
        raw_price: product.price,
        currency: product.currency,
        verified_cohort_date: product.cohortDate,
        duration_weeks: product.durationWeeks,
        checkout_provider: product.checkoutProvider,
        checkout_url: product.checkoutUrl,
        target_audience: product.targetAudience,
        approved_discounts: product.approvedDiscounts,
        key_outcomes: product.keyOutcomes,
      },
      null,
      2
    );

    const retryClause =
      retryViolations.length > 0
        ? `\n\nPREVIOUS DRAFT FAILED THE AUTOMATED FACT-CHECKER GATE!\nPrevious text:\n${previousDraftText}\n\nViolations to fix strictly:\n${retryViolations.map((v) => `- ${v}`).join('\n')}\nRegenerate a 100% compliant draft using ONLY the verified database facts.`
        : '';

    const prompt = [
      `VERIFIED KNOWLEDGE_BASE_RECORD:`,
      recordJson,
      ``,
      `Platform: ${targetPlatform}`,
      `Requested creative angle / tone: ${tone}`,
      `Campaign focus: ${campaignFocus}`,
      `Simulated model rotation slot: ${modelLabel}`,
      retryClause,
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: aiSettings.thinkingLevel },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            headline: { type: 'string', description: 'Punchy 5-8 word poster headline' },
            subheadline: { type: 'string', description: 'Concise 12-18 word value proposition' },
            caption: { type: 'string', description: 'Social post caption grounded only in verified facts' },
            ctaLabel: { type: 'string', description: 'Short 2-4 word button/CTA label e.g. Reserve Cohort Seat' },
            voiceoverScript: { type: 'string', description: '25-second natural neural TTS voiceover script' },
            hashtags: {
              type: 'array',
              items: { type: 'string' },
              description: '3 to 5 clean relevant hashtags without spaces',
            },
            dmAutoReply: { type: 'string', description: 'Automated Meta DM closing reply containing exact price, date, and verified checkout URL' },
            usedPrice: { type: 'string', description: 'Exact price string copied from verified_price' },
            usedCohortDate: { type: 'string', description: 'Exact YYYY-MM-DD copied from verified_cohort_date' },
            usedUrl: { type: 'string', description: 'Exact URL copied from checkout_url' },
          },
          required: [
            'headline',
            'subheadline',
            'caption',
            'ctaLabel',
            'voiceoverScript',
            'hashtags',
            'dmAutoReply',
            'usedPrice',
            'usedCohortDate',
            'usedUrl',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Gemini returned an empty response.' });
      return;
    }

    const parsed = parseModelJson(rawText);

    const validation = validateDraftAgainstVault({
      text: `${parsed.headline}\n${parsed.subheadline}\n${parsed.caption}`,
      product,
      allProducts,
      brandProfile,
      platform: targetPlatform,
    });

    res.json({
      draft: {
        id: `dr-${Date.now()}`,
        softwareId: product.id,
        softwareName: product.name,
        platform: targetPlatform,
        modelUsed: modelLabel,
        ...parsed,
        createdAt: new Date().toISOString(),
        retryCount: retryViolations.length > 0 ? 1 : 0,
      },
      validation,
    });
  } catch (err) {
    console.error('[api/generate-post]', err instanceof Error ? err.message : err);
    const mapped = mapAiErrorResponse(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// AI Feature 1: 7-Day Campaign Content Calendar Generator
app.post('/api/ai/campaign-plan', aiRateLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const product = sanitizeProduct(body.product);
    const brandProfile = sanitizeBrandProfile(body.brandProfile);

    if (!product || !brandProfile) {
      res.status(400).json({ error: 'Valid product and brandProfile are required.' });
      return;
    }

    const aiSettings = sanitizeAiSettings(body.aiSettings);
    const goal = toSafeString(body.goal, 500, `Fill ${product.name} cohort seats`);

    const ai = getGeminiClient();
    const verifiedPrice = formatPrice(product);

    const systemInstruction = [
      `You are the campaign strategist for ${brandProfile.brandName}.`,
      `Build a crisp, conversion-focused 7-day social media launch calendar grounded STRICTLY in the provided software record.`,
      `NEVER invent discounts, promo codes, free trials, fake cohort dates, or unauthorized URLs.`,
      `Exact brand spelling: "${brandProfile.brandName}".`,
      `Vary channels across instagram, facebook, x_linkfree, and reel_video.`,
      `For x_linkfree items: NEVER include any raw URL inside caption; direct readers to the pinned bio link or DM reply so cost stays $0.015/post.`,
      `Region context: ${aiSettings.regionContext}.`,
      `Tone: ${aiSettings.defaultTone}.`,
      aiSettings.customBrandGuardrail ? `Guardrail: ${aiSettings.customBrandGuardrail}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const prompt = JSON.stringify({
      campaign_goal: goal,
      software: {
        name: product.name,
        price: verifiedPrice,
        cohort_date: product.cohortDate,
        duration_weeks: product.durationWeeks,
        checkout_url: product.checkoutUrl,
        target_audience: product.targetAudience,
        key_outcomes: product.keyOutcomes,
      },
      brand: brandProfile.brandName,
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: aiSettings.thinkingLevel },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            days: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  day: { type: 'integer' },
                  dayLabel: { type: 'string' },
                  channel: {
                    type: 'string',
                    enum: ['instagram', 'facebook', 'x_linkfree', 'reel_video'],
                  },
                  pillar: { type: 'string' },
                  headline: { type: 'string' },
                  subheadline: { type: 'string' },
                  caption: { type: 'string' },
                  ctaLabel: { type: 'string' },
                  dmTriggerWord: { type: 'string' },
                },
                required: [
                  'day',
                  'dayLabel',
                  'channel',
                  'pillar',
                  'headline',
                  'subheadline',
                  'caption',
                  'ctaLabel',
                  'dmTriggerWord',
                ],
              },
            },
          },
          required: ['days'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Gemini returned an empty calendar.' });
      return;
    }

    const parsed = parseModelJson(rawText);
    const enriched = (Array.isArray(parsed.days) ? parsed.days : []).slice(0, 7).map((item) => ({
      ...item,
      estimatedCostUsd: item.channel === 'x_linkfree' ? 0.015 : 0.04,
    }));

    res.json({ days: enriched });
  } catch (err) {
    console.error('[api/ai/campaign-plan]', err instanceof Error ? err.message : err);
    const mapped = mapAiErrorResponse(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// AI Feature 2: Sales DM & Objection Closer Simulator
app.post('/api/ai/dm-simulator', aiRateLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const message = toSafeString(body.message, 2_000);
    const product = sanitizeProduct(body.product);
    const brandProfile = sanitizeBrandProfile(body.brandProfile);

    if (!message || !product || !brandProfile) {
      res.status(400).json({ error: 'Valid message, product, and brandProfile are required.' });
      return;
    }

    const allProducts = sanitizeAllProducts(body.allProducts, product);
    const aiSettings = sanitizeAiSettings(body.aiSettings);

    const ai = getGeminiClient();
    const verifiedPrice = formatPrice(product);

    const systemInstruction = [
      `You are the helpful admissions DM responder for ${brandProfile.brandName} (${brandProfile.socialHandle}).`,
      `Answer the prospect's comment or DM warmly, concisely, and strictly grounded in the VERIFIED RECORD below.`,
      `NEVER invent discounts, installment plans, unverified start dates, or unknown links.`,
      `If the user asks for something not in the record (like a discount), politely state the official tuition (${verifiedPrice}) and explain the practical value & certificate included.`,
      `Include the exact verified checkout link (${product.checkoutUrl}) once in reply.`,
      `Tone: ${aiSettings.defaultTone}.`,
    ].join('\n');

    const prompt = JSON.stringify({
      prospect_message: message,
      verified_record: {
        brand: brandProfile.brandName,
        software: product.name,
        price: verifiedPrice,
        cohort_date: product.cohortDate,
        duration_weeks: product.durationWeeks,
        checkout_provider: product.checkoutProvider,
        checkout_url: product.checkoutUrl,
        outcomes: product.keyOutcomes,
        approved_discounts: product.approvedDiscounts,
      },
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: aiSettings.thinkingLevel },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            intent: { type: 'string' },
            reply: { type: 'string' },
            followUpNudge: { type: 'string' },
            recommendedAction: { type: 'string' },
            usedPrice: { type: 'string' },
            usedUrl: { type: 'string' },
          },
          required: ['intent', 'reply', 'followUpNudge', 'recommendedAction', 'usedPrice', 'usedUrl'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Gemini returned an empty DM reply.' });
      return;
    }

    const result = parseModelJson(rawText);

    const validation = validateDraftAgainstVault({
      text: result.reply,
      product,
      allProducts,
      brandProfile,
      platform: 'facebook',
    });

    res.json({ result, validation });
  } catch (err) {
    console.error('[api/ai/dm-simulator]', err instanceof Error ? err.message : err);
    const mapped = mapAiErrorResponse(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// AI Feature 3: Multi-Channel Content Repurposer
app.post('/api/ai/repurpose', aiRateLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const sourceNotes = toSafeString(body.sourceNotes, MAX_TEXT_LENGTH);
    const product = sanitizeProduct(body.product);
    const brandProfile = sanitizeBrandProfile(body.brandProfile);

    if (!sourceNotes || !product || !brandProfile) {
      res.status(400).json({ error: 'Valid sourceNotes, product, and brandProfile are required.' });
      return;
    }

    const allProducts = sanitizeAllProducts(body.allProducts, product);
    const aiSettings = sanitizeAiSettings(body.aiSettings);

    const ai = getGeminiClient();
    const verifiedPrice = formatPrice(product);

    const systemInstruction = [
      `You repurpose raw notes or announcements into 4 verified social assets for ${brandProfile.brandName}.`,
      `ONLY use verified facts from the product record: Price ${verifiedPrice}, Cohort Date ${product.cohortDate}, Duration ${product.durationWeeks} weeks, Checkout URL ${product.checkoutUrl}.`,
      `NEVER invent discounts or unknown URLs.`,
      `For xThread: return 3 tight tweets with ZERO URLs inside any tweet so publishing stays at $0.015/tweet ($0.045 total). Direct readers to pinned bio link or DM.`,
      `Tone: ${aiSettings.defaultTone}.`,
    ].join('\n');

    const prompt = JSON.stringify({
      source_notes: sourceNotes,
      software: product.name,
      price: verifiedPrice,
      cohort_date: product.cohortDate,
      checkout_url: product.checkoutUrl,
      brand: brandProfile.brandName,
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: aiSettings.thinkingLevel },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            instagramCaption: { type: 'string' },
            facebookPost: { type: 'string' },
            xThread: { type: 'array', items: { type: 'string' } },
            reelHook: { type: 'string' },
            reelVoiceover: { type: 'string' },
            dmClosingReply: { type: 'string' },
          },
          required: [
            'instagramCaption',
            'facebookPost',
            'xThread',
            'reelHook',
            'reelVoiceover',
            'dmClosingReply',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Gemini returned an empty repurposed pack.' });
      return;
    }

    const pack = parseModelJson(rawText);

    const xValidation = validateDraftAgainstVault({
      text: (Array.isArray(pack.xThread) ? pack.xThread : []).join('\n'),
      product,
      allProducts,
      brandProfile,
      platform: 'x_linkfree',
    });

    res.json({ pack, xValidation });
  } catch (err) {
    console.error('[api/ai/repurpose]', err instanceof Error ? err.message : err);
    const mapped = mapAiErrorResponse(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.use('/api/sql', sqlRoutes);

// JSON 404 for unknown API endpoints
app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

export default app;
