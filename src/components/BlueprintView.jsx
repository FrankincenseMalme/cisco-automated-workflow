import { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import {
  generateN8nWorkflowJson,
  generatePuppeteerTemplateHtml,
  generateSupabaseSchemaSql,
} from '../shared/blueprints.js';
import { downloadTextFile } from '../utils/storage.js';

const PHASE1_STEPS = [
  {
    id: 'vps',
    title: 'Spin up single budget VPS ($5–$8/mo)',
    detail: 'Install Docker with n8n, Puppeteer (Chromium headless), FFmpeg, and Edge-TTS on Hetzner or Contabo.',
  },
  {
    id: 'supabase',
    title: 'Create Supabase Free Tier project & run schema.sql',
    detail: 'Paste the live SQL tab into Supabase SQL Editor to create all 8 tables (including ai_settings), pgvector HNSW index, and stop-date function.',
  },
  {
    id: 'r2',
    title: 'Upload brand assets to Cloudflare R2 (10GB free)',
    detail: 'Upload transparent PNG logo, 2s intro/outro bumpers, and 10–15s real screen recordings for QuickBooks, Odoo, Sage, Moniebooks, and more.',
  },
  {
    id: 'openrouter',
    title: 'Connect OpenRouter + Fal.ai API keys in n8n',
    detail: 'Add one OpenRouter key for multi-model rotation and one Fal.ai key for Flux Schnell zero-text Step A backgrounds.',
  },
  {
    id: 'meta',
    title: 'Complete one-time Meta App verification',
    detail: 'Wire Facebook Page & Instagram Business webhooks directly to n8n for $0/mo auto-posting, comment triggers, and DM sales closing.',
  },
  {
    id: 'x',
    title: 'Fund X pay-per-use credits ($5–$10 starter)',
    detail: 'Keep link-free publishing enabled so each standard post costs $0.015 instead of $0.20, directing buyers to your pinned bio link.',
  },
  {
    id: 'telegram',
    title: 'Connect Selar/Paystack webhook to Telegram & Drive',
    detail: 'On successful payment, invite students to Telegram, share Google Drive live class replays, and auto-email completion certificates.',
  },
];

export function BlueprintView({
  brandProfile,
  products,
  campaigns,
  modelPool,
  stackCosts,
  aiSettings,
  onNotify,
}) {
  const [tab, setTab] = useState('sql');
  const [completedIds, setCompletedIds] = useState(['supabase']);
  const [copied, setCopied] = useState(false);

  const sql = useMemo(
    () =>
      generateSupabaseSchemaSql({
        brandProfile,
        products,
        campaigns,
        modelPool,
        aiSettings,
      }),
    [brandProfile, products, campaigns, modelPool, aiSettings]
  );

  const n8nJson = useMemo(
    () =>
      generateN8nWorkflowJson({
        brandProfile,
        modelPool,
        stackCosts,
      }),
    [brandProfile, modelPool, stackCosts]
  );

  const puppeteerHtml = useMemo(
    () =>
      generatePuppeteerTemplateHtml({
        brandProfile,
        product: products[0],
      }),
    [brandProfile, products]
  );

  const activeCode = tab === 'sql' ? sql : tab === 'n8n' ? n8nJson : puppeteerHtml;
  const activeFilename =
    tab === 'sql'
      ? 'brandlock-supabase-schema.sql'
      : tab === 'n8n'
      ? 'brandlock-n8n-workflow-1.json'
      : 'brandlock-puppeteer-template.html';
  const activeMime =
    tab === 'sql' ? 'application/sql' : tab === 'n8n' ? 'application/json' : 'text/html';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      onNotify(`Copied ${activeFilename} to clipboard.`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Clipboard access blocked by browser.');
    }
  };

  const handleDownload = () => {
    downloadTextFile(activeFilename, activeCode, activeMime);
    onNotify(`Downloaded ${activeFilename}.`);
  };

  const toggleStep = (id) => {
    setCompletedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-[#0F172A]">
            Schema & n8n Workflow 1
          </h1>
          <p className="mt-1 text-[14px] text-[#475569]">
            Live production exports synced directly with your {products.length} Brand Vault softwares, {campaigns.length} campaigns, and {modelPool.filter((m) => m.enabled).length} rotating models.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-[#E9ECF1] rounded-lg overflow-x-auto max-w-full">
          {[
            { id: 'sql', label: 'Supabase SQL' },
            { id: 'n8n', label: 'n8n Workflow 1' },
            { id: 'puppeteer', label: 'Puppeteer HTML' },
            { id: 'checklist', label: 'Phase 1 Checklist' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 text-[12.5px] font-medium rounded-md whitespace-nowrap shrink-0 ${
                tab === item.id ? 'bg-white text-[#0F172A]' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'checklist' ? (
        <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F172A]">
                Phase 1 Production Kickoff Checklist
              </h2>
              <p className="text-[12.5px] text-[#64748B] mt-0.5">
                Complete these steps once to go from local studio to full 24/7 VPS autopilot.
              </p>
            </div>
            <span className="font-mono text-[13px] font-semibold text-[#0F4C81] tabular-nums whitespace-nowrap">
              {completedIds.length} / {PHASE1_STEPS.length} done
            </span>
          </div>

          <ul className="divide-y divide-[#E4E7EC]">
            {PHASE1_STEPS.map((step, idx) => {
              const checked = completedIds.includes(step.id);
              return (
                <li key={step.id} className="px-6 py-4 hover:bg-[#FAFBFD] transition-colors">
                  <label className="flex items-start gap-3.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleStep(step.id)}
                      className="mt-1 h-4 w-4 rounded border-[#CBD5E1] accent-[#0F4C81]"
                    />
                    <div>
                      <div
                        className={`text-[14px] font-medium ${
                          checked ? 'text-[#64748B] line-through' : 'text-[#0F172A]'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}. {step.title}
                      </div>
                      <p className="text-[12.5px] text-[#64748B] mt-0.5">{step.detail}</p>
                    </div>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#E4E7EC] bg-[#FAFBFD]">
            <div className="font-mono text-[12.5px] font-medium text-[#0F172A]">
              {activeFilename}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-[12.5px] font-medium text-[#0F172A] whitespace-nowrap"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F4C81] hover:bg-[#0D3F6B] text-white text-[12.5px] font-medium whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
            </div>
          </div>

          <pre className="bg-[#0F172A] text-[#E2E8F0] p-5 overflow-x-auto max-h-[620px] font-mono text-[12px] leading-[1.6]">
            {activeCode}
          </pre>
        </section>
      )}
    </div>
  );
}
