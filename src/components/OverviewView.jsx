import {
  ArrowUpRight,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { computeMonthlyStackCost, formatCohortDate } from '../shared/seedData.js';

const STATUS_STYLE = {
  active: { label: 'Active', color: 'text-[#15803D]' },
  scheduled: { label: 'Scheduled', color: 'text-[#0F4C81]' },
  paused: { label: 'Paused', color: 'text-[#B45309]' },
  stopped: { label: 'Stopped', color: 'text-[#64748B]' },
};

export function OverviewView({
  brandProfile,
  products,
  campaigns,
  modelPool,
  scenes,
  stackCosts,
  onUpdateStackCosts,
  onNewCampaign,
  onEditCampaign,
  onToggleCampaignStatus,
  onDeleteCampaign,
  onNavigate,
  onOpenStudioForSoftware,
}) {
  const costs = computeMonthlyStackCost(stackCosts);
  const activeCampaigns = campaigns.filter((c) => c.status === 'active').length;
  const enabledModels = modelPool.filter((m) => m.enabled).length;
  const activeProducts = products.filter((p) => p.active).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight text-[#0F172A]">
            {brandProfile.brandName} Autopilot
          </h1>
          <p className="mt-1 text-[14px] text-[#475569] max-w-2xl">
            Manage verified course data, lock logos and pricing deterministically onto zero-text scenes, and keep full-autopilot publishing between $15 and $35 per month.
          </p>
        </div>
        <div className="flex items-center gap-5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('ai_tools')}
            className="inline-flex items-center gap-1 text-[13px] font-medium text-[#475569] hover:text-[#0F4C81] hover:underline whitespace-nowrap shrink-0"
          >
            AI & Settings
          </button>
          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0F4C81] hover:underline whitespace-nowrap shrink-0"
          >
            Open Brand-Lock Studio
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E4E7EC] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#E4E7EC]">
        <div className="p-5">
          <div className="text-[12.5px] font-medium text-[#64748B]">Estimated Monthly Stack</div>
          <div className="mt-1.5 font-mono text-[26px] font-semibold tracking-tight text-[#0F172A] tabular-nums">
            ${costs.total.toFixed(2)}
          </div>
          <div className="mt-1 text-[12px] text-[#64748B] tabular-nums">
            Target $15–$35 · Saves ${costs.manyChatSavings}/mo vs ManyChat
          </div>
        </div>
        <div className="p-5">
          <div className="text-[12.5px] font-medium text-[#64748B]">Verified Softwares</div>
          <div className="mt-1.5 font-mono text-[26px] font-semibold tracking-tight text-[#0F172A] tabular-nums">
            {activeProducts}
          </div>
          <div className="mt-1 text-[12px] text-[#64748B] tabular-nums">
            {products.length} total in knowledge_base
          </div>
        </div>
        <div className="p-5">
          <div className="text-[12.5px] font-medium text-[#64748B]">Active Campaigns</div>
          <div className="mt-1.5 font-mono text-[26px] font-semibold tracking-tight text-[#0F172A] tabular-nums">
            {activeCampaigns}
          </div>
          <div className="mt-1 text-[12px] text-[#64748B] tabular-nums">
            {campaigns.length} scheduled with stop dates
          </div>
        </div>
        <div className="p-5">
          <div className="text-[12.5px] font-medium text-[#64748B]">Rotating Cheap Models</div>
          <div className="mt-1.5 font-mono text-[26px] font-semibold tracking-tight text-[#0F172A] tabular-nums">
            {enabledModels}
          </div>
          <div className="mt-1 text-[12px] text-[#64748B]">
            Single OpenRouter key rotation
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4E7EC]">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F172A]">
                Autopilot Campaigns
              </h2>
              <p className="text-[12.5px] text-[#64748B] mt-0.5">
                Daily workflows halt automatically on each campaign stop date.
              </p>
            </div>
            <button
              type="button"
              onClick={onNewCampaign}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F4C81] text-white text-[12.5px] font-medium hover:bg-[#0D3F6B] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Row
            </button>
          </div>

          {campaigns.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-[14px] font-medium text-[#0F172A]">No campaigns scheduled yet</p>
              <p className="text-[13px] text-[#64748B] mt-1">
                Add one campaign row with a start and stop date to launch daily posting.
              </p>
              <button
                type="button"
                onClick={onNewCampaign}
                className="mt-4 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-[13px] font-medium hover:bg-[#0D3F6B]"
              >
                Create First Campaign
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E7EC] bg-[#FAFBFD] text-[11.5px] font-medium text-[#64748B]">
                    <th className="py-2.5 px-5">Campaign</th>
                    <th className="py-2.5 px-3">Channels</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Run Window</th>
                    <th className="py-2.5 px-3 text-right">Cadence</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7EC] text-[13px]">
                  {campaigns.map((camp) => {
                    const swNames = camp.softwareIds
                      .map((id) => products.find((p) => p.id === id)?.name)
                      .filter(Boolean)
                      .join(', ');
                    const st = STATUS_STYLE[camp.status] || STATUS_STYLE.scheduled;
                    return (
                      <tr key={camp.id} className="hover:bg-[#FAFBFD] transition-colors">
                        <td className="py-3.5 px-5 min-w-[200px]">
                          <div className="font-medium text-[#0F172A]">{camp.name}</div>
                          <div className="text-[12px] text-[#64748B] mt-0.5 truncate max-w-[260px]">
                            {swNames || 'All softwares'} · {camp.focusSegment}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-[12px] text-[#475569] whitespace-nowrap">
                          {camp.channels
                            .map((ch) =>
                              ch === 'x' ? (camp.xLinkFreeMode ? 'X (no link)' : 'X') : ch === 'facebook' ? 'FB' : 'IG'
                            )
                            .join(' / ')}
                        </td>
                        <td className="py-3.5 px-3 font-mono text-[11.5px] text-[#475569] tabular-nums whitespace-nowrap">
                          {formatCohortDate(camp.startDate)} → {formatCohortDate(camp.stopDate)}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono text-[12px] text-[#0F172A] tabular-nums whitespace-nowrap">
                          {camp.postsPerDay}/day
                        </td>
                        <td className={`py-3.5 px-3 text-[12.5px] font-medium whitespace-nowrap ${st.color}`}>
                          {st.label}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onToggleCampaignStatus(camp.id)}
                              title={camp.status === 'active' ? 'Pause campaign' : 'Activate campaign'}
                              className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded"
                            >
                              {camp.status === 'active' ? (
                                <Pause className="h-3.5 w-3.5" />
                              ) : (
                                <Play className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditCampaign(camp)}
                              title="Edit campaign"
                              className="p-1.5 text-[#64748B] hover:text-[#0F4C81] rounded"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCampaign(camp.id)}
                              title="Delete campaign"
                              className="p-1.5 text-[#64748B] hover:text-[#DC2626] rounded"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="xl:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-[#E4E7EC] pb-4">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F172A]">
                Ultra-Lean Stack Budget
              </h2>
              <p className="text-[12.5px] text-[#64748B] mt-0.5">
                Adjust volume and test cost-saving hacks in real time.
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono text-[22px] font-semibold text-[#0F172A] tabular-nums">
                ${costs.total.toFixed(2)}
              </div>
              <div className="text-[11px] text-[#64748B]">per month</div>
            </div>
          </div>

          <div className="space-y-4 text-[13px]">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[#334155]">VPS (n8n + Puppeteer + FFmpeg)</span>
                <span className="font-mono tabular-nums text-[#0F172A]">${stackCosts.vpsPlanUsd}/mo</span>
              </div>
              <input
                type="range"
                min={5}
                max={15}
                step={1}
                value={stackCosts.vpsPlanUsd}
                onChange={(e) =>
                  onUpdateStackCosts({ ...stackCosts, vpsPlanUsd: Number(e.target.value) })
                }
                className="w-full accent-[#0F4C81]"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[#334155]">
                  OpenRouter Cheap Text ({stackCosts.openRouterPostsPerMonth} posts)
                </span>
                <span className="font-mono tabular-nums text-[#0F172A]">
                  ${costs.openRouter.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={30}
                max={300}
                step={15}
                value={stackCosts.openRouterPostsPerMonth}
                onChange={(e) =>
                  onUpdateStackCosts({
                    ...stackCosts,
                    openRouterPostsPerMonth: Number(e.target.value),
                  })
                }
                className="w-full accent-[#0F4C81]"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[#334155]">
                  Fal.ai Step A Scenes ({stackCosts.falImagesPerMonth} visuals)
                </span>
                <span className="font-mono tabular-nums text-[#0F172A]">${costs.fal.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={20}
                max={200}
                step={10}
                value={stackCosts.falImagesPerMonth}
                onChange={(e) =>
                  onUpdateStackCosts({
                    ...stackCosts,
                    falImagesPerMonth: Number(e.target.value),
                  })
                }
                className="w-full accent-[#0F4C81]"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[#334155]">
                  X Pay-Per-Use ({stackCosts.xPostsPerMonth} posts)
                </span>
                <span className="font-mono tabular-nums text-[#0F172A]">${costs.xTotal.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={10}
                max={150}
                step={10}
                value={stackCosts.xPostsPerMonth}
                onChange={(e) =>
                  onUpdateStackCosts({
                    ...stackCosts,
                    xPostsPerMonth: Number(e.target.value),
                  })
                }
                className="w-full accent-[#0F4C81]"
              />
            </div>

            <div className="pt-2 border-t border-[#E4E7EC] space-y-2.5">
              <div className="flex items-center justify-between text-[12.5px]">
                <span className="text-[#475569]">Supabase + Cloudflare R2 (10GB)</span>
                <span className="font-mono font-medium text-[#15803D] tabular-nums">$0.00</span>
              </div>
              <label className="flex items-start justify-between gap-3 cursor-pointer text-[12.5px]">
                <span className="flex items-start gap-2 text-[#334155]">
                  <input
                    type="checkbox"
                    checked={stackCosts.xLinkFreeEnabled}
                    onChange={(e) =>
                      onUpdateStackCosts({
                        ...stackCosts,
                        xLinkFreeEnabled: e.target.checked,
                      })
                    }
                    className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#0F4C81]"
                  />
                  <span>X link-free mode ($0.015 vs $0.20/post)</span>
                </span>
                <span className="font-mono text-[#15803D] tabular-nums whitespace-nowrap">
                  {stackCosts.xLinkFreeEnabled ? `-$${costs.xSavings.toFixed(2)}` : '+$0.00'}
                </span>
              </label>

              <label className="flex items-start justify-between gap-3 cursor-pointer text-[12.5px]">
                <span className="flex items-start gap-2 text-[#334155]">
                  <input
                    type="checkbox"
                    checked={stackCosts.includeManyChat}
                    onChange={(e) =>
                      onUpdateStackCosts({
                        ...stackCosts,
                        includeManyChat: e.target.checked,
                      })
                    }
                    className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#0F4C81]"
                  />
                  <span>Compare with ManyChat Pro subscription</span>
                </span>
                <span className="font-mono text-[#0F172A] tabular-nums whitespace-nowrap">
                  {stackCosts.includeManyChat ? '+$39.00' : '$0.00'}
                </span>
              </label>
            </div>
          </div>
        </section>
      </div>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Step A Zero-Text Scenes Ready for Brand-Lock
            </h2>
            <p className="text-[13px] text-[#64748B] mt-0.5">
              Creative backgrounds contain zero text or AI-drawn logos. Click any scene to launch the deterministic compositor.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className="text-[13px] font-medium text-[#0F4C81] hover:underline whitespace-nowrap shrink-0"
          >
            Launch Studio →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {scenes.slice(0, 5).map((scene, idx) => {
            const linkedProduct = products[idx % products.length];
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => onOpenStudioForSoftware(linkedProduct.id)}
                className="group text-left bg-white border border-[#E4E7EC] rounded-xl overflow-hidden hover:border-[#0F4C81] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C81]"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#1E293B]">
                  <img
                    src={scene.src}
                    alt={scene.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-3">
                    <span className="font-mono text-[11px] text-white/90">
                      {scene.aspectRatio} · Zero text
                    </span>
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="text-[13px] font-semibold text-[#0F172A] truncate">
                    {scene.name}
                  </div>
                  <div className="text-[12px] text-[#64748B] mt-0.5 truncate">
                    Preview with {linkedProduct.name}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
