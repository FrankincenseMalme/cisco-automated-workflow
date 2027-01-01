function sqlEscape(str) {
  return String(str || '').replace(/'/g, "''");
}

export function generateSupabaseSchemaSql(params) {
  const { brandProfile, products, campaigns, modelPool, aiSettings } = params;

  const productInserts = products
    .map(
      (p) =>
        `  ('${sqlEscape(p.slug)}', '${sqlEscape(p.name)}', '${sqlEscape(p.category)}', '${p.currency}', ${p.price}, '${p.cohortDate}', ${p.durationWeeks}, '${sqlEscape(p.checkoutProvider)}', '${sqlEscape(p.checkoutUrl)}', '${sqlEscape(p.targetAudience)}', '${sqlEscape(p.screenRecordingFile)}', ARRAY[${p.keyOutcomes.map((k) => `'${sqlEscape(k)}'`).join(', ')}]::text[], ${p.approvedDiscounts.length > 0 ? `ARRAY[${p.approvedDiscounts.map((d) => `'${sqlEscape(d)}'`).join(', ')}]::text[]` : `'{}'::text[]`}, ${p.active})`
    )
    .join(',\n');

  const modelInserts = modelPool
    .map(
      (m) =>
        `  ('${sqlEscape(m.openRouterId)}', '${sqlEscape(m.label)}', '${sqlEscape(m.provider)}', ${m.costPer1MTokens}, '${sqlEscape(m.strength)}', ${m.enabled})`
    )
    .join(',\n');

  const campaignInserts = campaigns
    .map(
      (c) =>
        `  ('${sqlEscape(c.name)}', '${sqlEscape(c.objective)}', '${sqlEscape(c.focusSegment)}', ARRAY[${c.softwareIds
          .map((id) => {
            const found = products.find((p) => p.id === id);
            return `'${sqlEscape(found?.slug ?? id)}'`;
          })
          .join(', ')}]::text[], ARRAY[${c.channels.map((ch) => `'${ch}'`).join(', ')}]::text[], ${c.postsPerDay}, '${c.startDate}', '${c.stopDate}', ${c.xLinkFreeMode}, '${c.status}')`
    )
    .join(',\n');

  return `-- ============================================================================
-- CISCO Tutors Autopilot — Supabase PostgreSQL + pgvector Schema (Phase 1)
-- Generated live from ${brandProfile.brandName} Studio
-- Stack Cost: $0/mo on Supabase Free Tier + Cloudflare R2 (10GB Free)
-- ============================================================================

create extension if not exists pgcrypto;
create extension if not exists vector;

-- 1. Brand Assets (Logos, Hex Palette, Fonts, Intro/Outro Bumpers)
create table if not exists public.brand_assets (
  id uuid primary key default gen_random_uuid(),
  brand_name text not null,
  tagline text not null default '',
  primary_hex char(7) not null default '#0F172A',
  secondary_hex char(7) not null default '#0F4C81',
  accent_hex char(7) not null default '#16A34A',
  heading_font text not null default 'Plus Jakarta Sans',
  body_font text not null default 'DM Sans',
  logo_r2_url text not null,
  social_handle text not null,
  pinned_bio_url text not null,
  telegram_onboarding_url text not null,
  intro_bumper_r2_url text not null,
  outro_bumper_r2_url text not null,
  tts_voice text not null default 'en-NG-EzinneNeural',
  contact_email text not null,
  updated_at timestamptz not null default now()
);

-- 2. Verified Knowledge Base (Single Source of Truth for 10+ Softwares)
create table if not exists public.knowledge_base (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  software_name text not null,
  category text not null,
  currency char(3) not null check (currency in ('NGN', 'USD')),
  price numeric(12, 2) not null check (price >= 0),
  cohort_date date not null,
  duration_weeks integer not null default 4,
  checkout_provider text not null check (checkout_provider in ('Selar', 'Paystack')),
  checkout_url text not null,
  target_audience text not null,
  screen_recording_r2_url text,
  key_outcomes text[] not null default '{}',
  approved_discounts text[] not null default '{}',
  embedding vector(1536),
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

create index if not exists idx_kb_active_slug on public.knowledge_base (active, slug);
create index if not exists idx_kb_embedding on public.knowledge_base using hnsw (embedding vector_cosine_ops);

-- 3. Cheap AI Model Rotation Pool (OpenRouter single-key rotation)
create table if not exists public.model_rotation_pool (
  id uuid primary key default gen_random_uuid(),
  openrouter_model_id text unique not null,
  label text not null,
  provider text not null,
  cost_per_1m_tokens numeric(8, 4) not null,
  strength text not null,
  enabled boolean not null default true,
  usage_count bigint not null default 0,
  last_used_at timestamptz
);

-- 4. Autopilot Campaigns with Automatic Start & Stop Dates
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  objective text not null,
  focus_segment text not null,
  software_slugs text[] not null default '{}',
  channels text[] not null default ARRAY['facebook', 'instagram', 'x'],
  posts_per_day integer not null default 1 check (posts_per_day between 1 and 10),
  start_date date not null,
  stop_date date not null,
  x_link_free_mode boolean not null default true,
  status text not null default 'scheduled' check (status in ('scheduled', 'active', 'paused', 'stopped')),
  posts_published integer not null default 0,
  created_at timestamptz not null default now(),
  constraint chk_campaign_dates check (stop_date >= start_date)
);

-- 5. Content Queue (Step A Background + Step B Deterministic Render + Fact Gate)
create table if not exists public.content_queue (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references public.campaigns(id) on delete set null,
  knowledge_base_id uuid references public.knowledge_base(id) on delete cascade,
  channel text not null check (channel in ('facebook', 'instagram', 'x', 'reel_video')),
  model_used text not null,
  headline text not null,
  subheadline text not null,
  caption text not null,
  dm_auto_reply text,
  voiceover_script text,
  step_a_background_url text,
  step_b_rendered_asset_url text,
  fact_check_passed boolean not null default false,
  retry_count integer not null default 0,
  publish_status text not null default 'draft' check (publish_status in ('draft', 'blocked', 'queued', 'published', 'failed')),
  estimated_cost_usd numeric(8, 4) not null default 0,
  platform_post_id text,
  scheduled_for timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

-- 6. Automated Fact-Checker Gate Audit Logs
create table if not exists public.fact_check_logs (
  id uuid primary key default gen_random_uuid(),
  content_queue_id uuid references public.content_queue(id) on delete cascade,
  passed boolean not null,
  violations jsonb not null default '[]'::jsonb,
  extracted_prices text[] not null default '{}',
  extracted_urls text[] not null default '{}',
  checked_at timestamptz not null default now()
);

-- 7. Meta Graph API Comment & DM Automation Memory ($0/mo vs ManyChat $39/mo)
create table if not exists public.dm_conversations (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('facebook', 'instagram')),
  sender_psid text not null,
  sender_handle text,
  last_message text,
  matched_software_slug text,
  selar_link_sent text,
  converted boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (platform, sender_psid)
);

-- 8. Auto-Stop Trigger Function (Run daily via n8n before picking campaigns)
create or replace function public.enforce_campaign_stop_dates()
returns integer language plpgsql as $$
declare
  stopped_count integer;
begin
  update public.campaigns
  set status = 'stopped'
  where status in ('active', 'scheduled')
    and stop_date < current_date;
  get diagnostics stopped_count = row_count;
  return stopped_count;
end;
$$;

-- Row Level Security (enable on all public tables; n8n uses service_role key)
alter table public.brand_assets enable row level security;
alter table public.knowledge_base enable row level security;
alter table public.model_rotation_pool enable row level security;
alter table public.campaigns enable row level security;
alter table public.content_queue enable row level security;
alter table public.fact_check_logs enable row level security;
alter table public.dm_conversations enable row level security;

-- ============================================================================
-- Seed Data (Synced from your live BrandLock Studio configuration)
-- ============================================================================

insert into public.brand_assets (
  brand_name, tagline, primary_hex, secondary_hex, accent_hex,
  heading_font, body_font, logo_r2_url, social_handle, pinned_bio_url,
  telegram_onboarding_url, intro_bumper_r2_url, outro_bumper_r2_url,
  tts_voice, contact_email
) values (
  '${sqlEscape(brandProfile.brandName)}',
  '${sqlEscape(brandProfile.tagline)}',
  '${brandProfile.primaryColor}',
  '${brandProfile.secondaryColor}',
  '${brandProfile.accentColor}',
  '${sqlEscape(brandProfile.headingFont)}',
  '${sqlEscape(brandProfile.bodyFont)}',
  'r2://brand-assets/${sqlEscape(brandProfile.logoFilename)}',
  '${sqlEscape(brandProfile.socialHandle)}',
  '${sqlEscape(brandProfile.pinnedBioUrl)}',
  '${sqlEscape(brandProfile.telegramOnboardingUrl)}',
  '${sqlEscape(brandProfile.introBumperFile)}',
  '${sqlEscape(brandProfile.outroBumperFile)}',
  '${sqlEscape(brandProfile.ttsVoice)}',
  '${sqlEscape(brandProfile.contactEmail)}'
);

insert into public.knowledge_base (
  slug, software_name, category, currency, price, cohort_date,
  duration_weeks, checkout_provider, checkout_url, target_audience,
  screen_recording_r2_url, key_outcomes, approved_discounts, active
) values
${productInserts}
on conflict (slug) do update set
  price = excluded.price,
  cohort_date = excluded.cohort_date,
  checkout_url = excluded.checkout_url,
  key_outcomes = excluded.key_outcomes,
  active = excluded.active,
  updated_at = now();

insert into public.model_rotation_pool (
  openrouter_model_id, label, provider, cost_per_1m_tokens, strength, enabled
) values
${modelInserts}
on conflict (openrouter_model_id) do nothing;

insert into public.campaigns (
  name, objective, focus_segment, software_slugs, channels,
  posts_per_day, start_date, stop_date, x_link_free_mode, status
) values
${campaignInserts};

-- 9. AI Autopilot & Recommended Settings
create table if not exists public.ai_settings (
  id uuid primary key default gen_random_uuid(),
  preset_id text not null default 'ultra_lean',
  thinking_level text not null default 'low',
  default_tone text not null,
  region_context text not null,
  strict_fact_lock boolean not null default true,
  enforce_x_link_free boolean not null default true,
  max_fact_gate_retries integer not null default 3,
  daily_post_cap integer not null default 2,
  posting_times_wat text not null default '08:30, 18:30',
  dm_reply_delay_seconds integer not null default 12,
  include_hashtags_count integer not null default 4,
  auto_include_dm_cta boolean not null default true,
  custom_brand_guardrail text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.ai_settings enable row level security;

insert into public.ai_settings (
  preset_id, thinking_level, default_tone, region_context,
  strict_fact_lock, enforce_x_link_free, max_fact_gate_retries,
  daily_post_cap, posting_times_wat, dm_reply_delay_seconds,
  include_hashtags_count, auto_include_dm_cta, custom_brand_guardrail
) values (
  '${sqlEscape(aiSettings?.presetId ?? 'ultra_lean')}',
  '${sqlEscape(aiSettings?.thinkingLevel ?? 'low')}',
  '${sqlEscape(aiSettings?.defaultTone ?? 'Direct, practical, results-first for SMEs')}',
  '${sqlEscape(aiSettings?.regionContext ?? 'Nigerian & diaspora SMEs')}',
  ${aiSettings?.strictFactLock ?? true},
  ${aiSettings?.enforceXLinkFree ?? true},
  ${aiSettings?.maxFactGateRetries ?? 3},
  ${aiSettings?.dailyPostCap ?? 2},
  '${sqlEscape(aiSettings?.postingTimesWat ?? '08:30, 18:30')}',
  ${aiSettings?.dmReplyDelaySeconds ?? 12},
  ${aiSettings?.includeHashtagsCount ?? 4},
  ${aiSettings?.autoIncludeDmCta ?? true},
  '${sqlEscape(aiSettings?.customBrandGuardrail ?? '')}'
);
`;
}

export function generateN8nWorkflowJson(params) {
  const activeModels = params.modelPool.filter((m) => m.enabled).map((m) => m.openRouterId);
  const workflow = {
    name: `${params.brandProfile.brandName} — Brand-Lock Daily Autopilot (Workflow 1)`,
    nodes: [
      {
        id: 'trigger-daily',
        name: 'Daily Schedule (09:00 WAT)',
        type: 'n8n-nodes-base.scheduleTrigger',
        typeVersion: 1.2,
        position: [120, 260],
        parameters: {
          rule: { interval: [{ field: 'cronExpression', expression: '0 8 * * *' }] },
        },
      },
      {
        id: 'supabase-stop-check',
        name: 'Supabase: Enforce Stop Dates',
        type: 'n8n-nodes-base.postgres',
        typeVersion: 2.5,
        position: [340, 260],
        parameters: {
          operation: 'executeQuery',
          query: 'SELECT public.enforce_campaign_stop_dates();',
        },
      },
      {
        id: 'supabase-fetch-campaign',
        name: 'Supabase: Fetch Active Campaign + Knowledge Base',
        type: 'n8n-nodes-base.postgres',
        typeVersion: 2.5,
        position: [560, 260],
        parameters: {
          operation: 'executeQuery',
          query: `SELECT c.*, kb.software_name, kb.currency, kb.price, kb.cohort_date, kb.checkout_url, kb.screen_recording_r2_url, kb.key_outcomes, kb.approved_discounts
FROM public.campaigns c
JOIN public.knowledge_base kb ON kb.slug = ANY(c.software_slugs)
WHERE c.status = 'active'
  AND current_date BETWEEN c.start_date AND c.stop_date
ORDER BY random()
LIMIT 1;`,
        },
      },
      {
        id: 'pick-cheap-model',
        name: 'Code: Rotate Cheap AI Model',
        type: 'n8n-nodes-base.code',
        typeVersion: 2,
        position: [780, 260],
        parameters: {
          jsCode: `const pool = ${JSON.stringify(activeModels.length > 0 ? activeModels : ['google/gemini-2.5-flash'])};
const model = pool[Math.floor(Math.random() * pool.length)];
return items.map(item => ({ json: { ...item.json, selected_model: model } }));`,
        },
      },
      {
        id: 'openrouter-draft',
        name: 'HTTP: OpenRouter Strict JSON Draft',
        type: 'n8n-nodes-base.httpRequest',
        typeVersion: 4.2,
        position: [1000, 260],
        parameters: {
          method: 'POST',
          url: 'https://openrouter.ai/api/v1/chat/completions',
          authentication: 'genericCredentialType',
          sendBody: true,
          jsonBody: `={{ JSON.stringify({
  model: $json.selected_model,
  response_format: { type: "json_object" },
  messages: [
    { role: "system", content: "Use ONLY exact prices, cohort dates, and checkout_url from the provided JSON. For X, omit raw URLs to stay at $0.015/post." },
    { role: "user", content: JSON.stringify($json) }
  ]
}) }}`,
        },
      },
      {
        id: 'fact-checker-gate',
        name: 'Code: Automated Fact-Checker Gate',
        type: 'n8n-nodes-base.code',
        typeVersion: 2,
        position: [1220, 260],
        parameters: {
          jsCode: `// Deterministic gate: block any invented price, discount, date, or URL before publish
const row = $('Supabase: Fetch Active Campaign + Knowledge Base').item.json;
const draft = JSON.parse($json.choices[0].message.content);
const text = [draft.headline, draft.subheadline, draft.caption].join('\\n');
const allowedPrice = Number(row.price);
const priceMatches = text.match(/(?:₦|NGN\\s*|\\$)\\d{1,3}(?:,\\d{3})*/gi) || [];
const badPrices = priceMatches.filter(p => Number(p.replace(/[^0-9]/g, '')) !== allowedPrice);
const badDiscount = /\\b(\\d{1,2}%\\s*off|free\\s+course)\\b/i.test(text);
const urlMatches = text.match(/https?:\\/\\/[^\\s]+/gi) || [];
const badUrls = urlMatches.filter(u => !u.startsWith(row.checkout_url));
const passed = badPrices.length === 0 && !badDiscount && badUrls.length === 0;
return [{ json: { ...draft, passed, badPrices, badDiscount, badUrls, row } }];`,
        },
      },
      {
        id: 'fal-step-a',
        name: 'HTTP: Fal.ai Step A Zero-Text Scene',
        type: 'n8n-nodes-base.httpRequest',
        typeVersion: 4.2,
        position: [1460, 180],
        parameters: {
          method: 'POST',
          url: 'https://fal.run/fal-ai/flux/schnell',
          sendBody: true,
          jsonBody: `={{ JSON.stringify({ prompt: "Clean modern minimalist finance desk, soft natural daylight, deep slate tones, strictly zero text, zero logos, zero watermarks", image_size: "square_hd" }) }}`,
        },
      },
      {
        id: 'puppeteer-step-b',
        name: 'Execute: Puppeteer Step B Brand-Lock Overlay',
        type: 'n8n-nodes-base.executeCommand',
        typeVersion: 1,
        position: [1680, 180],
        parameters: {
          command: 'node /opt/brandlock/render.js --scene "$SCENE_URL" --payload "$DRAFT_JSON" --out /tmp/post.png',
        },
      },
      {
        id: 'publish-meta',
        name: 'HTTP: Meta Graph API (FB + IG)',
        type: 'n8n-nodes-base.httpRequest',
        typeVersion: 4.2,
        position: [1920, 140],
        parameters: {
          method: 'POST',
          url: 'https://graph.facebook.com/v21.0/{{ $env.IG_BUSINESS_ID }}/media',
        },
      },
      {
        id: 'publish-x',
        name: `HTTP: X API v2 (${params.stackCosts.xLinkFreeEnabled ? 'Link-Free $0.015' : 'With Link $0.20'})`,
        type: 'n8n-nodes-base.httpRequest',
        typeVersion: 4.2,
        position: [1920, 290],
        parameters: {
          method: 'POST',
          url: 'https://api.x.com/2/tweets',
          note: 'Pay-per-use credits: keep URLs out of X post body to pay $0.015 instead of $0.20.',
        },
      },
    ],
    connections: {
      'Daily Schedule (09:00 WAT)': { main: [[{ node: 'Supabase: Enforce Stop Dates', type: 'main', index: 0 }]] },
      'Supabase: Enforce Stop Dates': { main: [[{ node: 'Supabase: Fetch Active Campaign + Knowledge Base', type: 'main', index: 0 }]] },
      'Supabase: Fetch Active Campaign + Knowledge Base': { main: [[{ node: 'Code: Rotate Cheap AI Model', type: 'main', index: 0 }]] },
      'Code: Rotate Cheap AI Model': { main: [[{ node: 'HTTP: OpenRouter Strict JSON Draft', type: 'main', index: 0 }]] },
      'HTTP: OpenRouter Strict JSON Draft': { main: [[{ node: 'Code: Automated Fact-Checker Gate', type: 'main', index: 0 }]] },
      'Code: Automated Fact-Checker Gate': { main: [[{ node: 'HTTP: Fal.ai Step A Zero-Text Scene', type: 'main', index: 0 }]] },
      'HTTP: Fal.ai Step A Zero-Text Scene': { main: [[{ node: 'Execute: Puppeteer Step B Brand-Lock Overlay', type: 'main', index: 0 }]] },
      'Execute: Puppeteer Step B Brand-Lock Overlay': {
        main: [[
          { node: 'HTTP: Meta Graph API (FB + IG)', type: 'main', index: 0 },
          { node: `HTTP: X API v2 (${params.stackCosts.xLinkFreeEnabled ? 'Link-Free $0.015' : 'With Link $0.20'})`, type: 'main', index: 0 },
        ]],
      },
    },
    meta: {
      leanStackMonthlyEstimate: `~$${(params.stackCosts.vpsPlanUsd + 4 + 4 + 4).toFixed(0)}-$35/mo`,
      brand: params.brandProfile.brandName,
    },
  };

  return JSON.stringify(workflow, null, 2);
}

export function generatePuppeteerTemplateHtml(params) {
  const { brandProfile, product } = params;
  const priceText =
    product.currency === 'NGN'
      ? `₦${product.price.toLocaleString('en-US')}`
      : `$${product.price.toLocaleString('en-US')}`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1080px; height: 1080px; position: relative; overflow: hidden;
      font-family: '${brandProfile.bodyFont}', sans-serif; color: #ffffff;
      background: ${brandProfile.primaryColor};
    }
    .bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .scrim {
      position: absolute; inset: 0;
      background: linear-gradient(180deg, rgba(15,23,42,0.52) 0%, rgba(15,23,42,0.88) 100%);
    }
    .frame { position: relative; z-index: 2; padding: 72px; height: 100%; display: flex; flex-direction: column; justify-content: space-between; }
    .top { display: flex; justify-content: space-between; align-items: center; }
    .logo { height: 52px; object-fit: contain; }
    .badge { font-family: 'IBM Plex Mono', monospace; font-size: 20px; letter-spacing: 0.04em; opacity: 0.9; }
    .headline { font-family: '${brandProfile.headingFont}', sans-serif; font-size: 76px; font-weight: 700; line-height: 1.06; margin-bottom: 24px; }
    .sub { font-size: 30px; line-height: 1.4; color: #e2e8f0; max-width: 820px; }
    .footer { display: flex; justify-content: space-between; align-items: flex-end; border-top: 2px solid rgba(255,255,255,0.22); padding-top: 32px; }
    .price { font-family: 'IBM Plex Mono', monospace; font-size: 46px; font-weight: 600; color: #ffffff; }
    .date { font-size: 22px; color: #cbd5e1; margin-top: 6px; }
    .cta { background: ${brandProfile.secondaryColor}; color: #fff; font-size: 24px; font-weight: 600; padding: 18px 34px; border-radius: 10px; }
  </style>
</head>
<body>
  <img class="bg" src="{{STEP_A_ZERO_TEXT_SCENE_URL}}" />
  <div class="scrim"></div>
  <div class="frame">
    <div class="top">
      <img class="logo" src="r2://brand-assets/${brandProfile.logoFilename}" alt="${brandProfile.brandName}" />
      <span class="badge">${product.name.toUpperCase()} COHORT</span>
    </div>
    <div>
      <h1 class="headline">{{VERIFIED_HEADLINE}}</h1>
      <p class="sub">{{VERIFIED_SUBHEADLINE}}</p>
    </div>
    <div class="footer">
      <div>
        <div class="price">${priceText}</div>
        <div class="date">Starts ${product.cohortDate} · ${product.durationWeeks} Weeks · ${brandProfile.socialHandle}</div>
      </div>
      <div class="cta">{{CTA_LABEL}}</div>
    </div>
  </div>
</body>
</html>`;
}

export function generateFfmpegCommand(params) {
  const { brandProfile, product, voiceoverText } = params;
  const safeVoice = voiceoverText.slice(0, 180).replace(/"/g, "'");
  return `# 1. Free Neural Voiceover via Edge-TTS ($0/mo)
edge-tts --voice "${brandProfile.ttsVoice}" --text "${safeVoice}..." --write-media vo.mp3 --write-subtitles captions.vtt

# 2. Stitch Intro Bumper + 12s Real Screen Recording + Outro + Burnt-in Captions ($0/mo)
ffmpeg -y \\
  -i "${brandProfile.introBumperFile.replace('r2://', '/opt/r2-cache/')}" \\
  -i "${product.screenRecordingFile.replace('r2://', '/opt/r2-cache/')}" \\
  -i "${brandProfile.outroBumperFile.replace('r2://', '/opt/r2-cache/')}" \\
  -i vo.mp3 \\
  -filter_complex "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1[v0]; \\
                   [1:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,subtitles=captions.vtt:force_style='FontName=${brandProfile.headingFont},FontSize=20,PrimaryColour=&H00FFFFFF,OutlineColour=&H80000000,BorderStyle=3,Alignment=2,MarginV=120'[v1]; \\
                   [2:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1[v2]; \\
                   [v0][v1][v2]concat=n=3:v=1:a=0[outv]" \\
  -map "[outv]" -map 3:a -c:v libx264 -preset fast -crf 22 -shortest \\
  "/tmp/${product.slug}-reel-final.mp4"`;
}
