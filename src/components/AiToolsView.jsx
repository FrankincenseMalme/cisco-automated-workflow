import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  MessageSquareText,
  Repeat2,
  SlidersHorizontal,
} from 'lucide-react';
import { RECOMMENDED_PRESETS, formatCurrency } from '../shared/seedData.js';
import { postJson } from '../utils/api.js';

const SAMPLE_OBJECTIONS = [
  'Is Odoo good for a small pharmacy in Lagos? How much is it and can I get a 30% discount?',
  'When does the next QuickBooks cohort start and do we get a certificate after class?',
  'I am a beginner with no accounting background. Which course should I start with between Excel and Moniebooks?',
];

export function AiToolsView({
  brandProfile,
  products,
  aiSettings,
  onUpdateAiSettings,
  onSendDraftToStudio,
  onLogFactCheck,
  onNotify,
}) {
  const [tab, setTab] = useState('settings');
  const [selectedId, setSelectedId] = useState(products[0]?.id || '');

  const [goal, setGoal] = useState(
    'Fill Q1 seats with daily problem-solution value posts and comment-to-DM closing.'
  );
  const [calendarDays, setCalendarDays] = useState([]);
  const [loadingCal, setLoadingCal] = useState(false);

  const [dmInput, setDmInput] = useState(SAMPLE_OBJECTIONS[0]);
  const [dmResult, setDmResult] = useState(null);
  const [dmValidation, setDmValidation] = useState(null);
  const [loadingDm, setLoadingDm] = useState(false);

  const [sourceNotes, setSourceNotes] = useState(
    'Most small business owners only find out they lost money at year-end. Our next live hands-on cohort walks through daily bank reconciliation, automated invoicing, and monthly profit reports using real SME screens.'
  );
  const [repurposed, setRepurposed] = useState(null);
  const [xValidation, setXValidation] = useState(null);
  const [loadingRepurpose, setLoadingRepurpose] = useState(false);

  const [errorMsg, setErrorMsg] = useState(null);

  const product = useMemo(
    () => products.find((p) => p.id === selectedId) ?? products[0],
    [products, selectedId]
  );

  const copyText = async (txt, label) => {
    try {
      await navigator.clipboard.writeText(txt);
      onNotify(`${label} copied.`);
    } catch {
      onNotify('Clipboard blocked by browser.');
    }
  };

  const applyPreset = (presetId) => {
    const preset = RECOMMENDED_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    onUpdateAiSettings({ ...preset.settings });
    onNotify(`Applied recommended preset: ${preset.name}`);
  };

  const handleGenerateCalendar = async () => {
    setLoadingCal(true);
    setErrorMsg(null);
    try {
      const data = await postJson('/api/ai/campaign-plan', {
        product,
        brandProfile,
        goal,
        aiSettings,
      });
      setCalendarDays(data.days ?? []);
      onNotify(`Generated 7-day grounded calendar for ${product.name}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Calendar request failed.');
    } finally {
      setLoadingCal(false);
    }
  };

  const handleSimulateDm = async () => {
    if (!dmInput.trim()) return;
    setLoadingDm(true);
    setErrorMsg(null);
    try {
      const data = await postJson('/api/ai/dm-simulator', {
        message: dmInput,
        product,
        allProducts: products,
        brandProfile,
        aiSettings,
      });
      setDmResult(data.result);
      setDmValidation(data.validation);
      onLogFactCheck({
        id: `fc-${Date.now()}`,
        timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
        softwareName: product.name,
        platform: 'facebook',
        modelLabel: 'AI DM Closer',
        passed: data.validation.passed,
        issueCount: data.validation.issues.length,
        summary: data.validation.passed
          ? `Intent "${data.result.intent}" answered cleanly with verified tuition & link.`
          : `Flagged ${data.validation.issues.length} DM issue(s).`,
        retried: false,
      });
      onNotify('Generated verified DM closing reply.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'DM simulation failed.');
    } finally {
      setLoadingDm(false);
    }
  };

  const handleRepurpose = async () => {
    if (!sourceNotes.trim()) return;
    setLoadingRepurpose(true);
    setErrorMsg(null);
    try {
      const data = await postJson('/api/ai/repurpose', {
        sourceNotes,
        product,
        allProducts: products,
        brandProfile,
        aiSettings,
      });
      setRepurposed(data.pack);
      setXValidation(data.xValidation);
      onNotify(`Repurposed into 4 channel-ready formats for ${product.name}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Repurposing failed.');
    } finally {
      setLoadingRepurpose(false);
    }
  };

  const activePresetMeta = RECOMMENDED_PRESETS.find((p) => p.id === aiSettings.presetId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-[#0F172A]">
            AI Features & Recommended Settings
          </h1>
          <p className="mt-1 text-[14px] text-[#475569] max-w-2xl">
            Configure {brandProfile.brandName} autopilot guardrails once, then generate 7-day calendars, verified DM objection replies, and multi-channel content packs.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-[#E9ECF1] rounded-lg overflow-x-auto max-w-full">
          {[
            { id: 'settings', label: 'Recommended Settings', icon: SlidersHorizontal },
            { id: 'calendar', label: '7-Day Calendar', icon: CalendarDays },
            { id: 'dm', label: 'DM Closer', icon: MessageSquareText },
            { id: 'repurpose', label: 'Repurposer', icon: Repeat2 },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  tab === item.id
                    ? 'bg-white text-[#0F172A]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#991B1B] flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-[12px] font-medium underline whitespace-nowrap"
          >
            Dismiss
          </button>
        </div>
      )}

      {tab !== 'settings' && (
        <div className="bg-white border border-[#E4E7EC] rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <label className="text-[12.5px] font-medium text-[#475569] whitespace-nowrap">
              Grounded Software:
            </label>
            <select
              value={product.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-[13px] font-medium text-[#0F172A]"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {formatCurrency(p.price, p.currency)} ({p.cohortDate})
                </option>
              ))}
            </select>
          </div>
          <div className="text-[12px] text-[#64748B] tabular-nums">
            Preset: <span className="font-medium text-[#0F172A]">{activePresetMeta?.name}</span> · Thinking: <span className="font-mono text-[#0F172A]">{aiSettings.thinkingLevel}</span> · X link-free: <span className="font-medium text-[#0F172A]">{aiSettings.enforceXLinkFree ? 'On' : 'Off'}</span>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {RECOMMENDED_PRESETS.map((preset) => {
              const isSelected = aiSettings.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className={`text-left rounded-xl border p-5 transition-colors bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C81] ${
                    isSelected
                      ? 'border-[#0F4C81] ring-1 ring-[#0F4C81]/20'
                      : 'border-[#E4E7EC] hover:border-[#94A3B8]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-[15px] font-semibold text-[#0F172A]">
                      {preset.name}
                    </div>
                    {isSelected && <Check className="h-4 w-4 text-[#0F4C81] shrink-0 mt-0.5" />}
                  </div>
                  <div className="mt-1 font-mono text-[12px] text-[#0F4C81] tabular-nums">
                    {preset.targetMonthlyUsd} · {preset.settings.dailyPostCap} posts/day
                  </div>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-[#475569]">
                    {preset.summary}
                  </p>
                </button>
              );
            })}
          </div>

          <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E4E7EC]">
              <div>
                <h2 className="text-[15.5px] font-semibold text-[#0F172A]">
                  Active Autopilot & AI Guardrail Controls
                </h2>
                <p className="text-[12.5px] text-[#64748B] mt-0.5">
                  These rules apply immediately to Brand-Lock Studio, AI Tools, and your exported Supabase ai_settings table.
                </p>
              </div>
              <button
                type="button"
                onClick={() => applyPreset('ultra_lean')}
                className="px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[12.5px] font-medium text-[#0F172A] whitespace-nowrap self-start sm:self-auto"
              >
                Restore Recommended
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              <div>
                <label className="block text-[12px] font-medium text-[#334155] mb-1.5">
                  Gemini Reasoning Depth
                </label>
                <select
                  value={aiSettings.thinkingLevel}
                  onChange={(e) =>
                    onUpdateAiSettings({
                      ...aiSettings,
                      thinkingLevel: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                >
                  <option value="minimal">minimal (Fastest, lowest token cost)</option>
                  <option value="low">low (Recommended balance)</option>
                  <option value="medium">medium (Richer strategy & objections)</option>
                </select>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#334155] mb-1.5">
                  Optimal Posting Windows (WAT)
                </label>
                <input
                  type="text"
                  value={aiSettings.postingTimesWat}
                  onChange={(e) =>
                    onUpdateAiSettings({ ...aiSettings, postingTimesWat: e.target.value })
                  }
                  placeholder="08:30, 18:30"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px] font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#334155] mb-1.5">
                  Daily Post Cap
                </label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={aiSettings.dailyPostCap}
                  onChange={(e) =>
                    onUpdateAiSettings({
                      ...aiSettings,
                      dailyPostCap: Math.min(6, Math.max(1, Number(e.target.value) || 1)),
                    })
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px] font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#334155] mb-1.5">
                  Max Fact-Gate Auto-Retries
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={aiSettings.maxFactGateRetries}
                  onChange={(e) =>
                    onUpdateAiSettings({
                      ...aiSettings,
                      maxFactGateRetries: Math.min(5, Math.max(1, Number(e.target.value) || 3)),
                    })
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px] font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#334155] mb-1.5">
                  Human-Paced DM Delay (seconds)
                </label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={aiSettings.dmReplyDelaySeconds}
                  onChange={(e) =>
                    onUpdateAiSettings({
                      ...aiSettings,
                      dmReplyDelaySeconds: Math.min(120, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px] font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#334155] mb-1.5">
                  Hashtags per Post
                </label>
                <input
                  type="number"
                  min={0}
                  max={8}
                  value={aiSettings.includeHashtagsCount}
                  onChange={(e) =>
                    onUpdateAiSettings({
                      ...aiSettings,
                      includeHashtagsCount: Math.min(8, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px] font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-[#334155] mb-1.5">
                  Default Brand Voice & Tone
                </label>
                <input
                  type="text"
                  value={aiSettings.defaultTone}
                  onChange={(e) =>
                    onUpdateAiSettings({ ...aiSettings, defaultTone: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#334155] mb-1.5">
                  Target Region & Audience Context
                </label>
                <input
                  type="text"
                  value={aiSettings.regionContext}
                  onChange={(e) =>
                    onUpdateAiSettings({ ...aiSettings, regionContext: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#334155] mb-1.5">
                Custom Brand Guardrail Prompt (Injected into every AI request)
              </label>
              <textarea
                rows={2}
                value={aiSettings.customBrandGuardrail}
                onChange={(e) =>
                  onUpdateAiSettings({ ...aiSettings, customBrandGuardrail: e.target.value })
                }
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[#E4E7EC]">
              <label className="flex items-start gap-2.5 text-[13px] text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiSettings.strictFactLock}
                  onChange={(e) =>
                    onUpdateAiSettings({ ...aiSettings, strictFactLock: e.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#0F4C81]"
                />
                <span>
                  <strong className="text-[#0F172A] block">Strict Fact-Lock</strong>
                  Pull prices & dates solely from knowledge_base.
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-[13px] text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiSettings.enforceXLinkFree}
                  onChange={(e) =>
                    onUpdateAiSettings({ ...aiSettings, enforceXLinkFree: e.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#0F4C81]"
                />
                <span>
                  <strong className="text-[#0F172A] block">X Link-Free Guard</strong>
                  Keep X posts at $0.015 instead of $0.20 each.
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-[13px] text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiSettings.autoIncludeDmCta}
                  onChange={(e) =>
                    onUpdateAiSettings({ ...aiSettings, autoIncludeDmCta: e.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#0F4C81]"
                />
                <span>
                  <strong className="text-[#0F172A] block">Comment-to-DM CTA</strong>
                  Close leads with Meta Graph auto-replies.
                </span>
              </label>
            </div>
          </section>
        </div>
      )}

      {tab === 'calendar' && (
        <div className="space-y-5">
          <section className="bg-white border border-[#E4E7EC] rounded-xl p-5 flex flex-col md:flex-row md:items-end gap-4">
            <div className="flex-1">
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                7-Day Launch Goal
              </label>
              <input
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px]"
              />
            </div>
            <button
              type="button"
              onClick={handleGenerateCalendar}
              disabled={loadingCal}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#0F4C81] hover:bg-[#0D3F6B] disabled:opacity-60 text-white text-[13px] font-medium whitespace-nowrap shrink-0"
            >
              {loadingCal ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Building Plan...
                </>
              ) : (
                'Generate 7-Day Calendar'
              )}
            </button>
          </section>

          {calendarDays.length === 0 ? (
            <div className="bg-white border border-[#E4E7EC] rounded-xl px-6 py-12 text-center">
              <p className="text-[14px] font-medium text-[#0F172A]">
                No 7-day plan generated yet for {product.name}
              </p>
              <p className="text-[13px] text-[#64748B] mt-1">
                Generate a full week of grounded Instagram, Facebook, X link-free, and Reel posts, then send any day straight into Brand-Lock Studio.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4E7EC] bg-[#FAFBFD] text-[11.5px] font-medium text-[#64748B]">
                      <th className="py-2.5 px-5">Day</th>
                      <th className="py-2.5 px-3">Channel</th>
                      <th className="py-2.5 px-3">Pillar & Hook</th>
                      <th className="py-2.5 px-3">DM Trigger</th>
                      <th className="py-2.5 px-3 text-right">Est. Cost</th>
                      <th className="py-2.5 px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E7EC] text-[13px]">
                    {calendarDays.map((item) => (
                      <tr key={item.day} className="hover:bg-[#FAFBFD] align-top">
                        <td className="py-3.5 px-5 font-mono text-[12px] text-[#475569] tabular-nums whitespace-nowrap">
                          Day {item.day} · {item.dayLabel}
                        </td>
                        <td className="py-3.5 px-3 text-[12.5px] font-medium text-[#0F172A] whitespace-nowrap">
                          {item.channel === 'x_linkfree'
                            ? 'X (no link)'
                            : item.channel === 'reel_video'
                            ? 'Reel / Video'
                            : item.channel === 'instagram'
                            ? 'Instagram'
                            : 'Facebook'}
                        </td>
                        <td className="py-3.5 px-3 min-w-[260px]">
                          <div className="text-[11.5px] text-[#64748B]">{item.pillar}</div>
                          <div className="font-semibold text-[#0F172A] mt-0.5">{item.headline}</div>
                          <div className="text-[12px] text-[#475569] mt-1 line-clamp-2">{item.caption}</div>
                        </td>
                        <td className="py-3.5 px-3 font-mono text-[12px] text-[#0F4C81] whitespace-nowrap">
                          {item.dmTriggerWord}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono text-[12px] text-[#0F172A] tabular-nums whitespace-nowrap">
                          ${item.estimatedCostUsd.toFixed(3)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              onSendDraftToStudio({
                                softwareId: product.id,
                                platform: item.channel,
                                headline: item.headline,
                                subheadline: item.subheadline,
                                caption: item.caption,
                                ctaLabel: item.ctaLabel,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#0F4C81] hover:underline"
                          >
                            Open in Studio
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'dm' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <section className="xl:col-span-6 bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F172A]">
                Test Prospect Comment or DM
              </h2>
              <p className="text-[12.5px] text-[#64748B] mt-0.5">
                Simulates your $0/mo Meta Graph API auto-responder using strict Brand Vault grounding.
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11.5px] font-medium text-[#64748B]">Sample objections:</span>
              <div className="flex flex-col gap-1.5">
                {SAMPLE_OBJECTIONS.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setDmInput(s)}
                    className="text-left text-[12px] text-[#475569] hover:text-[#0F4C81] border border-[#E4E7EC] hover:border-[#CBD5E1] rounded-lg px-3 py-2 bg-[#FAFBFD] transition-colors"
                  >
                    “{s}”
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={4}
              value={dmInput}
              onChange={(e) => setDmInput(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-[13px]"
            />

            <button
              type="button"
              onClick={handleSimulateDm}
              disabled={loadingDm}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F4C81] hover:bg-[#0D3F6B] disabled:opacity-60 text-white text-[13px] font-medium"
            >
              {loadingDm ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Drafting Verified Reply...
                </>
              ) : (
                'Generate Sales DM Reply'
              )}
            </button>
          </section>

          <section className="xl:col-span-6 bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-4">
            <h2 className="text-[15px] font-semibold text-[#0F172A]">
              Grounded DM Response
            </h2>
            {!dmResult ? (
              <div className="rounded-lg border border-dashed border-[#CBD5E1] p-8 text-center text-[13px] text-[#64748B]">
                Run a prospect message on the left to preview how {brandProfile.brandName} closes objections safely without inventing discounts.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#64748B]">
                  <span>
                    Intent: <strong className="text-[#0F172A]">{dmResult.intent}</strong> · Pace delay: <span className="font-mono">{aiSettings.dmReplyDelaySeconds}s</span>
                  </span>
                  {dmValidation && (
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        dmValidation.passed ? 'text-[#15803D]' : 'text-[#DC2626]'
                      }`}
                    >
                      {dmValidation.passed ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      )}
                      {dmValidation.passed ? 'Fact-Gate PASS' : 'Gate Flagged'}
                    </span>
                  )}
                </div>

                <div className="rounded-lg bg-[#FAFBFD] border border-[#E4E7EC] p-4 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[11.5px] font-medium text-[#64748B]">Direct DM Reply</span>
                    <button
                      type="button"
                      onClick={() => copyText(dmResult.reply, 'DM reply')}
                      className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#0F4C81] hover:underline"
                    >
                      <Copy className="h-3 w-3" />
                      Copy
                    </button>
                  </div>
                  <p className="text-[13.5px] leading-relaxed text-[#0F172A]">{dmResult.reply}</p>
                </div>

                <div className="rounded-lg border border-[#E4E7EC] p-4 text-[12.5px] space-y-1.5">
                  <div className="font-medium text-[#0F172A]">24-Hour Follow-Up Nudge</div>
                  <p className="text-[#475569]">{dmResult.followUpNudge}</p>
                  <div className="pt-1 text-[11.5px] text-[#64748B]">
                    Next action: <span className="text-[#0F172A] font-medium">{dmResult.recommendedAction}</span>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'repurpose' && (
        <div className="space-y-5">
          <section className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-4">
            <div>
              <label className="block text-[13px] font-semibold text-[#0F172A] mb-1">
                Paste One Raw Idea, Class Tip, or Announcement
              </label>
              <textarea
                rows={3}
                value={sourceNotes}
                onChange={(e) => setSourceNotes(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-[13px]"
              />
            </div>
            <button
              type="button"
              onClick={handleRepurpose}
              disabled={loadingRepurpose}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F4C81] hover:bg-[#0D3F6B] disabled:opacity-60 text-white text-[13px] font-medium"
            >
              {loadingRepurpose ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Repurposing...
                </>
              ) : (
                'Repurpose into 4 Channels'
              )}
            </button>
          </section>

          {repurposed && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[14px] font-semibold text-[#0F172A]">Instagram Caption</h3>
                  <button
                    type="button"
                    onClick={() => copyText(repurposed.instagramCaption, 'Instagram caption')}
                    className="text-[12px] text-[#0F4C81] hover:underline"
                  >
                    Copy
                  </button>
                </div>
                <p className="text-[13px] leading-relaxed text-[#334155] whitespace-pre-line">
                  {repurposed.instagramCaption}
                </p>
              </div>

              <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[14px] font-semibold text-[#0F172A]">Facebook Post</h3>
                  <button
                    type="button"
                    onClick={() => copyText(repurposed.facebookPost, 'Facebook post')}
                    className="text-[12px] text-[#0F4C81] hover:underline"
                  >
                    Copy
                  </button>
                </div>
                <p className="text-[13px] leading-relaxed text-[#334155] whitespace-pre-line">
                  {repurposed.facebookPost}
                </p>
              </div>

              <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[14px] font-semibold text-[#0F172A]">
                    X Link-Free Thread ($0.045 total)
                  </h3>
                  <div className="flex items-center gap-3 text-[12px]">
                    {xValidation && (
                      <span className={xValidation.passed ? 'text-[#15803D] font-medium' : 'text-[#DC2626] font-medium'}>
                        {xValidation.passed ? 'PASS' : 'Check URL'}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => copyText(repurposed.xThread.join('\n\n'), 'X thread')}
                      className="text-[#0F4C81] hover:underline"
                    >
                      Copy
                    </button>
                  </div>
                </div>
                <ol className="space-y-2 text-[13px] text-[#334155] list-decimal list-inside">
                  {repurposed.xThread.map((tw, i) => (
                    <li key={i} className="leading-relaxed">
                      {tw}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[14px] font-semibold text-[#0F172A]">25s Reel Hook & Voiceover</h3>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(`${repurposed.reelHook}\n\n${repurposed.reelVoiceover}`, 'Reel script')
                    }
                    className="text-[12px] text-[#0F4C81] hover:underline"
                  >
                    Copy
                  </button>
                </div>
                <div className="text-[12.5px] font-medium text-[#0F4C81]">
                  Hook: {repurposed.reelHook}
                </div>
                <p className="text-[13px] leading-relaxed text-[#334155]">
                  {repurposed.reelVoiceover}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
