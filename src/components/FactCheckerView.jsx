import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { validateDraftAgainstVault } from '../shared/factChecker.js';
import { formatCurrency } from '../shared/seedData.js';
import { postJson } from '../utils/api.js';

export function FactCheckerView({
  brandProfile,
  products,
  logs,
  aiSettings,
  onLogFactCheck,
  onNotify,
}) {
  const [selectedId, setSelectedId] = useState(products[0]?.id || '');
  const [platform, setPlatform] = useState('x_linkfree');
  const [draftText, setDraftText] = useState(
    `Learn Quick Books in 4 weeks! Special 40% off discount this week only — pay ₦29,000 instead of normal tuition. Cohort starts 2027-01-19. Register fast at https://bit.ly/fake-promo-link`
  );
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState(null);

  const product = useMemo(
    () => products.find((p) => p.id === selectedId) ?? products[0],
    [products, selectedId]
  );

  const result = useMemo(
    () =>
      validateDraftAgainstVault({
        text: draftText,
        product,
        allProducts: products,
        brandProfile,
        platform,
      }),
    [draftText, product, products, brandProfile, platform]
  );

  const loadPoisonedDraft = () => {
    setDraftText(
      `Flash deal on ${product.name}! Get 45% off today and enroll for just ${product.currency === 'NGN' ? '₦15,000' : '$12'}. Next class begins 2027-01-11. Secure your spot now at https://tinyurl.com/unverified-pay`
    );
    onNotify('Loaded hallucinated test draft with price, discount, date & URL errors.');
  };

  const loadVerifiedDraft = () => {
    setDraftText(
      platform === 'x_linkfree'
        ? `Stop wrestling with manual spreadsheets. Join ${brandProfile.brandName}'s ${product.name} live cohort starting ${product.cohortDate} (${product.durationWeeks} weeks) for ${formatCurrency(product.price, product.currency)}. Check our pinned bio link or reply DM for details.`
        : `Join ${brandProfile.brandName}'s ${product.name} live cohort starting ${product.cohortDate} (${product.durationWeeks} weeks) for ${formatCurrency(product.price, product.currency)}. Enroll securely at ${product.checkoutUrl}.`
    );
  };

  const handleRecordCheck = () => {
    onLogFactCheck({
      id: `fc-${Date.now()}`,
      timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
      softwareName: product.name,
      platform,
      modelLabel: 'Manual Gate Test',
      passed: result.passed,
      issueCount: result.issues.length,
      summary: result.passed
        ? `All checks passed for ${product.name}.`
        : result.issues.map((i) => `${i.rule}: ${i.found}`).join(', '),
      retried: false,
    });
    onNotify(result.passed ? 'Logged PASS audit entry.' : 'Logged BLOCKED audit entry.');
  };

  const handleAutoRetry = async () => {
    setRetrying(true);
    setRetryError(null);
    try {
      const data = await postJson('/api/generate-post', {
        product,
        allProducts: products,
        brandProfile,
        platform,
        modelLabel: 'Fact-Gate Auto-Retry',
        tone: aiSettings.defaultTone,
        previousDraftText: draftText,
        retryViolations: result.issues.map((i) => i.message),
        aiSettings,
      });

      const d = data.draft;
      const repaired = `${d.headline}\n\n${d.caption}`;
      setDraftText(repaired);

      onLogFactCheck({
        id: `fc-${Date.now()}`,
        timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
        softwareName: product.name,
        platform,
        modelLabel: 'Gemini Auto-Retry',
        passed: data.validation.passed,
        issueCount: data.validation.issues.length,
        summary: data.validation.passed
          ? `Repaired ${result.issues.length} violation(s) automatically.`
          : `Retry returned ${data.validation.issues.length} remaining warning(s).`,
        retried: true,
      });
      onNotify(
        data.validation.passed
          ? 'Auto-retry passed Fact-Checker Gate!'
          : 'Auto-retry completed with warnings.'
      );
    } catch (err) {
      setRetryError(err instanceof Error ? err.message : 'Unable to run auto-retry.');
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight text-[#0F172A]">
          Automated Fact-Checker Gate
        </h1>
        <p className="mt-1 text-[14px] text-[#475569] max-w-2xl">
          Every post and DM reply is verified in deterministic code against your knowledge_base before publishing. Hallucinated prices, discounts, dates, or links are blocked automatically.
        </p>
      </div>

      {retryError && (
        <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#991B1B]">
          {retryError}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                Validate Against Software Record
              </label>
              <select
                value={product.id}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] font-medium"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatCurrency(p.price, p.currency)} ({p.cohortDate})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                Target Channel Rules
              </label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
              >
                <option value="x_linkfree">X (Link-Free $0.015 Guard)</option>
                <option value="instagram">Instagram Post / Caption</option>
                <option value="facebook">Facebook Post / DM Reply</option>
              </select>
            </div>
          </div>

          <div className="rounded-lg bg-[#FAFBFD] border border-[#E4E7EC] px-3.5 py-2.5 text-[12px] text-[#475569] flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              Allowed price: <strong className="font-mono text-[#0F172A] tabular-nums">{formatCurrency(product.price, product.currency)}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Date: <strong className="font-mono text-[#0F172A] tabular-nums">{product.cohortDate}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              URL: <strong className="font-mono text-[#0F172A]">{product.checkoutUrl}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Discounts: <strong className="text-[#0F172A]">{product.approvedDiscounts.length > 0 ? product.approvedDiscounts.join(', ') : 'None'}</strong>
            </span>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label className="text-[12.5px] font-medium text-[#334155]">
                AI Draft or DM Reply to Validate
              </label>
              <div className="flex items-center gap-3 text-[12px]">
                <button
                  type="button"
                  onClick={loadPoisonedDraft}
                  className="font-medium text-[#B91C1C] hover:underline whitespace-nowrap"
                >
                  Load Hallucinated Draft
                </button>
                <button
                  type="button"
                  onClick={loadVerifiedDraft}
                  className="font-medium text-[#0F4C81] hover:underline whitespace-nowrap"
                >
                  Load Clean Draft
                </button>
              </div>
            </div>
            <textarea
              rows={6}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] px-3.5 py-3 text-[13.5px] leading-relaxed font-sans focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleAutoRetry}
              disabled={retrying}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F4C81] hover:bg-[#0D3F6B] disabled:opacity-60 text-white text-[13px] font-medium whitespace-nowrap"
            >
              {retrying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Auto-Retrying...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" />
                  Auto-Retry Grounded with Gemini
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleRecordCheck}
              className="px-4 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[13px] font-medium text-[#0F172A] whitespace-nowrap"
            >
              Log Gate Result
            </button>
          </div>
        </section>

        <section className="xl:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-5">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E4E7EC]">
            <div className="flex items-center gap-2.5">
              {result.passed ? (
                <ShieldCheck className="h-6 w-6 text-[#16A34A] shrink-0" />
              ) : (
                <ShieldAlert className="h-6 w-6 text-[#DC2626] shrink-0" />
              )}
              <div>
                <h2 className="text-[15.5px] font-semibold text-[#0F172A]">
                  {result.passed ? 'Approved to Publish' : 'Blocked by Gate'}
                </h2>
                <p className="text-[12px] text-[#64748B] tabular-nums">
                  {result.issues.length} finding(s) · X post cost: ${result.xPostCostUsd.toFixed(3)}
                </p>
              </div>
            </div>
          </div>

          {result.issues.length === 0 ? (
            <div className="rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] p-4 text-[13px] text-[#166534] flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold">All checks passed</div>
                <p className="mt-0.5 text-[12.5px]">
                  Every detected price, cohort date, discount, spelling, and checkout link aligns with your verified Brand Vault.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {result.issues.map((issue, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg border p-3.5 text-[12.5px] ${
                    issue.severity === 'error'
                      ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                      : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      {issue.severity === 'error' ? 'BLOCKED' : 'WARNING'} · {issue.rule.replace('_', ' ')}
                    </span>
                    <span className="font-mono text-[11px] truncate max-w-[140px]">
                      {issue.found}
                    </span>
                  </div>
                  <p className="mt-1">{issue.message}</p>
                  <div className="mt-1.5 text-[11.5px] opacity-85">
                    Expected: <span className="font-mono">{issue.expected}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-[#E4E7EC] grid grid-cols-3 gap-3 text-[12px]">
            <div>
              <div className="text-[#64748B]">Prices Found</div>
              <div className="mt-1 font-mono text-[#0F172A] tabular-nums">
                {result.extractedPrices.length > 0 ? result.extractedPrices.join(', ') : 'None'}
              </div>
            </div>
            <div>
              <div className="text-[#64748B]">URLs Found</div>
              <div className="mt-1 font-mono text-[#0F172A] break-all">
                {result.extractedUrls.length > 0 ? `${result.extractedUrls.length} URL(s)` : 'None'}
              </div>
            </div>
            <div>
              <div className="text-[#64748B]">Discounts</div>
              <div className="mt-1 font-mono text-[#0F172A]">
                {result.extractedDiscounts.length > 0 ? result.extractedDiscounts.join(', ') : 'None'}
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E7EC]">
          <h2 className="text-[15px] font-semibold text-[#0F172A]">
            Recent Gate Audit Log
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#FAFBFD] text-[11.5px] font-medium text-[#64748B]">
                <th className="py-2.5 px-5">Timestamp</th>
                <th className="py-2.5 px-3">Software</th>
                <th className="py-2.5 px-3">Model</th>
                <th className="py-2.5 px-3">Verdict</th>
                <th className="py-2.5 px-5">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC] text-[13px]">
              {logs.map((entry) => (
                <tr key={entry.id} className="hover:bg-[#FAFBFD]">
                  <td className="py-3 px-5 font-mono text-[12px] text-[#64748B] tabular-nums whitespace-nowrap">
                    {entry.timestamp}
                  </td>
                  <td className="py-3 px-3 font-medium text-[#0F172A] whitespace-nowrap">
                    {entry.softwareName}
                  </td>
                  <td className="py-3 px-3 text-[12.5px] text-[#475569] whitespace-nowrap">
                    {entry.modelLabel}
                    {entry.retried ? ' · Retried' : ''}
                  </td>
                  <td
                    className={`py-3 px-3 text-[12.5px] font-semibold whitespace-nowrap ${
                      entry.passed ? 'text-[#15803D]' : 'text-[#DC2626]'
                    }`}
                  >
                    {entry.passed ? 'PASS' : `BLOCKED (${entry.issueCount})`}
                  </td>
                  <td className="py-3 px-5 text-[12.5px] text-[#475569] min-w-[260px]">
                    {entry.summary}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
