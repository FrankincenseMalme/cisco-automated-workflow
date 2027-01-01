import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { formatCurrency } from '../shared/seedData.js';
import { validateDraftAgainstVault } from '../shared/factChecker.js';
import { generateFfmpegCommand } from '../shared/blueprints.js';
import { renderBrandLockCanvas } from '../utils/brandLockCanvas.js';
import { postJson } from '../utils/api.js';

const ASPECT_OPTIONS = [
  { id: '1:1', label: '1:1', hint: 'IG / FB Feed' },
  { id: '4:5', label: '4:5', hint: 'Portrait Feed' },
  { id: '9:16', label: '9:16', hint: 'Reel / Story' },
  { id: '16:9', label: '16:9', hint: 'X / Banner' },
];

const TEMPLATE_OPTIONS = [
  { id: 'editorial_split', label: 'Editorial Split' },
  { id: 'ledger_frame', label: 'Ledger Frame' },
  { id: 'cohort_poster', label: 'Cohort Poster' },
];

export function StudioView({
  brandProfile,
  products,
  initialSoftwareId,
  modelPool,
  scenes,
  aiSettings,
  incomingDraft,
  onAddCustomScene,
  onLogFactCheck,
  onNotify,
}) {
  const [selectedProductId, setSelectedProductId] = useState(
    initialSoftwareId || products[0]?.id || ''
  );
  const [platform, setPlatform] = useState('instagram');
  const [selectedModelId, setSelectedModelId] = useState('random');
  const [tone, setTone] = useState(aiSettings.defaultTone);
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [template, setTemplate] = useState('editorial_split');
  const [sceneId, setSceneId] = useState(scenes[0]?.id || '');
  const [studioTab, setStudioTab] = useState('image');

  const product = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? products[0],
    [products, selectedProductId]
  );

  useEffect(() => {
    if (initialSoftwareId && products.some((p) => p.id === initialSoftwareId)) {
      setSelectedProductId(initialSoftwareId);
    }
  }, [initialSoftwareId, products]);

  const [headline, setHeadline] = useState(`Master ${product.name} For Business`);
  const [subheadline, setSubheadline] = useState(
    product.keyOutcomes[0] || `Hands-on live training for ${product.targetAudience}.`
  );
  const [ctaLabel, setCtaLabel] = useState('Reserve Cohort Seat');
  const [caption, setCaption] = useState(
    `Ready to run clean books with ${product.name}? Join our next ${product.durationWeeks}-week live cohort starting ${product.cohortDate} for ${formatCurrency(product.price, product.currency)}. Enroll directly via ${product.checkoutUrl} or reply "INFO" for onboarding details.`
  );
  const [dmAutoReply, setDmAutoReply] = useState(
    `Hi! Our next ${product.name} cohort starts ${product.cohortDate} (${product.durationWeeks} weeks) at ${formatCurrency(product.price, product.currency)}. Secure your seat here: ${product.checkoutUrl}`
  );
  const [voiceoverScript, setVoiceoverScript] = useState(
    `Still struggling with manual records in your business? In our next ${product.name} live cohort at ${brandProfile.brandName}, you will build real workflows step by step—starting ${product.cohortDate} for ${formatCurrency(product.price, product.currency)}. Comment ${product.name.toUpperCase()} for the verified enrollment link.`
  );
  const [hashtags, setHashtags] = useState([
    `#${product.name.replace(/\s+/g, '')}`,
    '#SMEFinance',
    '#CISCOTutors',
  ]);
  const [lastModelUsed, setLastModelUsed] = useState('Template Seed');
  const [generating, setGenerating] = useState(false);
  const [apiError, setApiError] = useState(null);

  const canvasRef = useRef(null);
  const bgUploadRef = useRef(null);

  useEffect(() => {
    if (!incomingDraft) return;
    setSelectedProductId(incomingDraft.softwareId);
    setPlatform(incomingDraft.platform);
    setHeadline(incomingDraft.headline);
    setSubheadline(incomingDraft.subheadline);
    setCaption(incomingDraft.caption);
    setCtaLabel(incomingDraft.ctaLabel);
    setLastModelUsed('7-Day AI Calendar');
    if (incomingDraft.platform === 'reel_video') setAspectRatio('9:16');
    if (incomingDraft.platform === 'x_linkfree') setAspectRatio('16:9');
  }, [incomingDraft]);

  useEffect(() => {
    setTone(aiSettings.defaultTone);
  }, [aiSettings.defaultTone]);

  const handleSelectProduct = (id) => {
    setSelectedProductId(id);
    const next = products.find((p) => p.id === id);
    if (!next) return;
    setHeadline(`Master ${next.name} For Business`);
    setSubheadline(next.keyOutcomes[0] || `Hands-on live training for ${next.targetAudience}.`);
    setCaption(
      platform === 'x_linkfree'
        ? `Stop running business finances by guesswork. Join our ${next.name} live cohort starting ${next.cohortDate} (${formatCurrency(next.price, next.currency)}). Check our pinned bio link or reply DM for instant enrollment.`
        : `Ready to build accurate systems with ${next.name}? Join our next ${next.durationWeeks}-week live cohort starting ${next.cohortDate} for ${formatCurrency(next.price, next.currency)}. Enroll at ${next.checkoutUrl}.`
    );
    setDmAutoReply(
      `Hi! Our ${next.name} cohort starts ${next.cohortDate} (${next.durationWeeks} weeks) at ${formatCurrency(next.price, next.currency)}. Checkout via ${next.checkoutProvider}: ${next.checkoutUrl}`
    );
    setVoiceoverScript(
      `Stop wasting hours on messy books. In this ${next.durationWeeks}-week ${next.name} cohort with ${brandProfile.brandName}, we walk through real SME workflows live. Starts ${next.cohortDate} for ${formatCurrency(next.price, next.currency)}. Comment ${next.name.toUpperCase()} to get the verified link.`
    );
    setHashtags([`#${next.name.replace(/\s+/g, '')}`, '#BusinessSystems', '#CISCOTutors']);
  };

  const activeScene = scenes.find((s) => s.id === sceneId) ?? scenes[0];

  const liveCheck = useMemo(
    () =>
      validateDraftAgainstVault({
        text: `${headline}\n${subheadline}\n${caption}`,
        product,
        allProducts: products,
        brandProfile,
        platform,
      }),
    [headline, subheadline, caption, product, products, brandProfile, platform]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeScene) return;
    void renderBrandLockCanvas({
      canvas,
      backgroundSrc: activeScene.src,
      brandProfile,
      product,
      headline,
      subheadline,
      ctaLabel,
      ratio: aspectRatio,
      template,
    }).catch(() => {});
  }, [activeScene, brandProfile, product, headline, subheadline, ctaLabel, aspectRatio, template, studioTab]);

  const handleGenerate = async () => {
    setGenerating(true);
    setApiError(null);

    const enabledPool = modelPool.filter((m) => m.enabled);
    const chosenSlot =
      selectedModelId === 'random'
        ? enabledPool[Math.floor(Math.random() * Math.max(1, enabledPool.length))]
        : modelPool.find((m) => m.id === selectedModelId);

    const chosenLabel = chosenSlot ? chosenSlot.label : 'Gemini Flash';

    try {
      const data = await postJson('/api/generate-post', {
        product,
        allProducts: products,
        brandProfile,
        platform,
        modelLabel: chosenLabel,
        tone,
        campaignFocus: `Promote ${product.name} Cohort to ${product.targetAudience}`,
        aiSettings,
      });

      const d = data.draft;
      setHeadline(d.headline);
      setSubheadline(d.subheadline);
      setCaption(d.caption);
      setCtaLabel(d.ctaLabel);
      setVoiceoverScript(d.voiceoverScript);
      setDmAutoReply(d.dmAutoReply);
      setHashtags(Array.isArray(d.hashtags) ? d.hashtags : []);
      setLastModelUsed(`${chosenLabel} (verified via Gemini)`);

      const validation = data.validation;
      onLogFactCheck({
        id: `fc-${Date.now()}`,
        timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
        softwareName: product.name,
        platform,
        modelLabel: chosenLabel,
        passed: validation.passed,
        issueCount: validation.issues.length,
        summary: validation.passed
          ? `Verified ${d.usedPrice} and ${d.usedCohortDate} with zero unauthorized claims.`
          : `Flagged ${validation.issues.length} issue(s): ${validation.issues[0]?.message}`,
        retried: false,
      });

      onNotify(
        validation.passed
          ? `Grounded draft generated & passed Fact-Checker Gate.`
          : `Draft generated with ${validation.issues.length} gate warning(s).`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to reach AI generator.';
      setApiError(message);
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `brandlock-${product.slug}-${aspectRatio.replace(':', 'x')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    onNotify(`Downloaded pixel-perfect PNG (${canvas.width}×${canvas.height}).`);
  };

  const handleCustomBgUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      onNotify('Upload a PNG, JPEG, or WebP background image.');
      e.target.value = '';
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      onNotify('Background image must be 2.5 MB or smaller.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const newScene = {
        id: `scene-custom-${Date.now()}`,
        name: file.name.replace(/\.[^.]+$/, ''),
        description: 'Custom uploaded Step A background',
        aspectRatio,
        src: String(reader.result),
        isCustom: true,
      };
      onAddCustomScene(newScene);
      setSceneId(newScene.id);
      onNotify(`Added custom background: ${file.name}`);
    };
    reader.readAsDataURL(file);
  };

  const ffmpegCmd = useMemo(
    () =>
      generateFfmpegCommand({
        brandProfile,
        product,
        voiceoverText: voiceoverScript,
      }),
    [brandProfile, product, voiceoverScript]
  );

  const copyText = async (txt, label) => {
    try {
      await navigator.clipboard.writeText(txt);
      onNotify(`${label} copied.`);
    } catch {
      onNotify('Copy blocked by browser permissions.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-[#0F172A]">
            Brand-Lock Studio
          </h1>
          <p className="mt-1 text-[14px] text-[#475569]">
            Two-step pipeline: Step A uses zero-text backgrounds; Step B stamps your exact logo, hex colors, and verified database pricing.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-[#E9ECF1] rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setStudioTab('image')}
            className={`px-3.5 py-1.5 text-[12.5px] font-medium rounded-md whitespace-nowrap ${
              studioTab === 'image' ? 'bg-white text-[#0F172A]' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Image Compositor
          </button>
          <button
            type="button"
            onClick={() => setStudioTab('video')}
            className={`px-3.5 py-1.5 text-[12.5px] font-medium rounded-md whitespace-nowrap ${
              studioTab === 'video' ? 'bg-white text-[#0F172A]' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Video & FFmpeg
          </button>
        </div>
      </div>

      {apiError && (
        <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#991B1B] flex items-center justify-between gap-3">
          <span>{apiError}</span>
          <button
            type="button"
            onClick={() => setApiError(null)}
            className="text-[12px] font-medium underline whitespace-nowrap"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                Software Record (DB Grounded)
              </label>
              <select
                value={product.id}
                onChange={(e) => handleSelectProduct(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] font-medium text-[#0F172A]"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatCurrency(p.price, p.currency)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                Target Platform
              </label>
              <select
                value={platform}
                onChange={(e) => {
                  const nextPlatform = e.target.value;
                  setPlatform(nextPlatform);
                  if (nextPlatform === 'reel_video') setAspectRatio('9:16');
                  if (nextPlatform === 'x_linkfree') setAspectRatio('16:9');
                }}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] text-[#0F172A]"
              >
                <option value="instagram">Instagram Feed</option>
                <option value="facebook">Facebook Page</option>
                <option value="x_linkfree">X (Link-Free $0.015)</option>
                <option value="reel_video">IG/FB Reel Script</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                Model Rotation Slot
              </label>
              <select
                value={selectedModelId}
                onChange={(e) => setSelectedModelId(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] text-[#0F172A]"
              >
                <option value="random">Random Cheap Model</option>
                {modelPool.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} (${m.costPer1MTokens}/1M)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                Creative Angle
              </label>
              <input
                type="text"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px]"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F4C81] hover:bg-[#0D3F6B] disabled:opacity-60 text-white text-[13.5px] font-medium transition-colors"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating Grounded Copy...
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" />
                Generate Grounded Copy & Fact-Check
              </>
            )}
          </button>

          <div className="pt-4 border-t border-[#E4E7EC] space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-semibold text-[#0F172A]">
                Locked Overlay Copy
              </span>
              <span className="text-[11px] font-mono text-[#64748B] truncate max-w-[190px]">
                {lastModelUsed}
              </span>
            </div>

            <div>
              <label className="block text-[11.5px] font-medium text-[#64748B] mb-1">
                Headline (5–8 words)
              </label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px] font-medium"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-medium text-[#64748B] mb-1">
                Subheadline
              </label>
              <textarea
                rows={2}
                value={subheadline}
                onChange={(e) => setSubheadline(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px]"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-medium text-[#64748B] mb-1">
                CTA Button Label
              </label>
              <input
                type="text"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11.5px] font-medium text-[#64748B]">
                  Social Post Caption
                </label>
                <button
                  type="button"
                  onClick={() => copyText(`${caption}\n\n${hashtags.join(' ')}`, 'Caption')}
                  className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#0F4C81] hover:underline"
                >
                  <Copy className="h-3 w-3" />
                  Copy
                </button>
              </div>
              <textarea
                rows={4}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[12.5px] leading-relaxed"
              />
              {hashtags.length > 0 && (
                <div className="mt-1.5 text-[11.5px] text-[#64748B] font-mono">
                  {hashtags.join(' ')}
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11.5px] font-medium text-[#64748B]">
                  Meta DM Auto-Reply (Selar/Paystack Close)
                </label>
                <button
                  type="button"
                  onClick={() => copyText(dmAutoReply, 'DM reply')}
                  className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#0F4C81] hover:underline"
                >
                  <Copy className="h-3 w-3" />
                  Copy
                </button>
              </div>
              <textarea
                rows={2}
                value={dmAutoReply}
                onChange={(e) => setDmAutoReply(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[12px] font-mono text-[#334155]"
              />
            </div>
          </div>

          <div
            className={`rounded-lg border px-3.5 py-3 text-[12.5px] ${
              liveCheck.passed
                ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 font-semibold">
              <span className="inline-flex items-center gap-1.5">
                {liveCheck.passed ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                )}
                {liveCheck.passed ? 'Fact-Checker Gate: PASS' : 'Fact-Checker Gate: BLOCKED'}
              </span>
              {platform === 'x_linkfree' && (
                <span className="font-mono text-[11px] tabular-nums">
                  X cost: ${liveCheck.xPostCostUsd.toFixed(3)}
                </span>
              )}
            </div>
            {liveCheck.issues.length > 0 ? (
              <ul className="mt-1.5 space-y-1 text-[12px]">
                {liveCheck.issues.map((issue, idx) => (
                  <li key={idx}>• {issue.message}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-[12px]">
                Price ({formatCurrency(product.price, product.currency)}), date ({product.cohortDate}), and URL match knowledge_base.
              </p>
            )}
          </div>
        </section>

        <section className="xl:col-span-7 space-y-5">
          {studioTab === 'image' ? (
            <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E4E7EC]">
                <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg">
                  {TEMPLATE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTemplate(opt.id)}
                      className={`px-2.5 py-1.5 text-[12px] font-medium rounded-md whitespace-nowrap ${
                        template === opt.id
                          ? 'bg-white text-[#0F172A]'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  {ASPECT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.hint}
                      onClick={() => setAspectRatio(opt.id)}
                      className={`px-2.5 py-1.5 text-[12px] font-mono rounded-md border whitespace-nowrap ${
                        aspectRatio === opt.id
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'bg-white text-[#475569] border-[#CBD5E1] hover:border-[#94A3B8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col items-center justify-center rounded-lg bg-[#EEF2F6] p-4 sm:p-6 min-h-[360px]">
                <canvas
                  ref={canvasRef}
                  className="max-w-full rounded-lg border border-[#CBD5E1]"
                  style={{
                    maxHeight: aspectRatio === '9:16' ? '560px' : '480px',
                    width: 'auto',
                    height: 'auto',
                  }}
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="text-[12.5px] text-[#64748B] tabular-nums">
                  Logo: <span className="font-mono text-[#0F172A]">{brandProfile.logoFilename}</span> · Accent: <span className="font-mono text-[#0F172A]">{brandProfile.secondaryColor}</span>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-[13px] font-medium whitespace-nowrap"
                >
                  <Download className="h-4 w-4" />
                  Download PNG
                </button>
              </div>

              <div className="pt-4 border-t border-[#E4E7EC] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-semibold text-[#0F172A]">
                    Step A Zero-Text Background Scene
                  </span>
                  <div>
                    <input
                      ref={bgUploadRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleCustomBgUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => bgUploadRef.current?.click()}
                      className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#0F4C81] hover:underline whitespace-nowrap"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload Scene
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  {scenes.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setSceneId(sc.id)}
                      className={`group relative aspect-square rounded-lg overflow-hidden border-2 transition-colors ${
                        activeScene?.id === sc.id
                          ? 'border-[#0F4C81]'
                          : 'border-transparent hover:border-[#94A3B8]'
                      }`}
                      title={sc.name}
                    >
                      <img
                        src={sc.src}
                        alt={sc.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-6">
              <div>
                <h2 className="text-[16px] font-semibold text-[#0F172A]">
                  Zero-Cost Video & FFmpeg Assembly Plan
                </h2>
                <p className="text-[13px] text-[#64748B] mt-0.5">
                  Stitches your official bumpers, 12-second real {product.name} screen recording, free Edge-TTS voiceover, and burnt-in captions on your VPS.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-lg border border-[#E4E7EC] bg-[#FAFBFD] p-4">
                  <div className="font-mono text-[11px] text-[#64748B]">00:00 → 00:02</div>
                  <div className="text-[13.5px] font-semibold text-[#0F172A] mt-1">
                    Official Intro Bumper
                  </div>
                  <div className="font-mono text-[11px] text-[#475569] mt-1 truncate">
                    {brandProfile.introBumperFile.replace('r2://brand-assets/', '')}
                  </div>
                </div>
                <div className="rounded-lg border border-[#E4E7EC] bg-[#EEF4FA]/60 p-4">
                  <div className="font-mono text-[11px] text-[#0F4C81]">00:02 → 00:15</div>
                  <div className="text-[13.5px] font-semibold text-[#0F172A] mt-1">
                    Real {product.name} Screen Clip
                  </div>
                  <div className="font-mono text-[11px] text-[#475569] mt-1 truncate">
                    {product.screenRecordingFile.replace('r2://recordings/', '')}
                  </div>
                </div>
                <div className="rounded-lg border border-[#E4E7EC] bg-[#FAFBFD] p-4">
                  <div className="font-mono text-[11px] text-[#64748B]">00:15 → 00:18</div>
                  <div className="text-[13.5px] font-semibold text-[#0F172A] mt-1">
                    Outro CTA Bumper
                  </div>
                  <div className="font-mono text-[11px] text-[#475569] mt-1 truncate">
                    {brandProfile.outroBumperFile.replace('r2://brand-assets/', '')}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[12.5px] font-semibold text-[#0F172A]">
                    Edge-TTS Voiceover Script ({brandProfile.ttsVoice})
                  </label>
                  <button
                    type="button"
                    onClick={() => copyText(voiceoverScript, 'Voiceover script')}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0F4C81] hover:underline"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Script
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={voiceoverScript}
                  onChange={(e) => setVoiceoverScript(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-[13px] leading-relaxed"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[12.5px] font-semibold text-[#0F172A]">
                    VPS FFmpeg Stitching Command ($0 rendering cost)
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(ffmpegCmd, 'FFmpeg command')}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0F4C81] hover:underline"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Command
                  </button>
                </div>
                <pre className="rounded-lg bg-[#0F172A] text-[#E2E8F0] p-4 overflow-x-auto font-mono text-[11.5px] leading-relaxed">
                  {ffmpegCmd}
                </pre>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
