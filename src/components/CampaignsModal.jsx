import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

export function CampaignsModal({
  open,
  onClose,
  products,
  editingCampaign,
  onSave,
}) {
  const [name, setName] = useState('');
  const [objective, setObjective] = useState('');
  const [focusSegment, setFocusSegment] = useState('SMEs & business owners');
  const [softwareIds, setSoftwareIds] = useState([]);
  const [channels, setChannels] = useState(['facebook', 'instagram', 'x']);
  const [postsPerDay, setPostsPerDay] = useState(1);
  const [startDate, setStartDate] = useState('2027-01-01');
  const [stopDate, setStopDate] = useState('2027-02-07');
  const [xLinkFreeMode, setXLinkFreeMode] = useState(true);
  const [status, setStatus] = useState('active');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingCampaign) {
      setName(editingCampaign.name);
      setObjective(editingCampaign.objective);
      setFocusSegment(editingCampaign.focusSegment);
      setSoftwareIds(editingCampaign.softwareIds);
      setChannels(editingCampaign.channels);
      setPostsPerDay(editingCampaign.postsPerDay);
      setStartDate(editingCampaign.startDate);
      setStopDate(editingCampaign.stopDate);
      setXLinkFreeMode(editingCampaign.xLinkFreeMode);
      setStatus(editingCampaign.status);
    } else {
      setName('');
      setObjective('Promote cohort registration daily with verified prices and comment-to-DM checkout links.');
      setFocusSegment('SMEs & business owners');
      setSoftwareIds(products.slice(0, 2).map((p) => p.id));
      setChannels(['facebook', 'instagram', 'x']);
      setPostsPerDay(1);
      setStartDate('2027-01-05');
      setStopDate('2027-02-15');
      setXLinkFreeMode(true);
      setStatus('active');
    }
    setError('');
  }, [open, editingCampaign, products]);

  if (!open) return null;

  const toggleSoftware = (id) => {
    setSoftwareIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleChannel = (ch) => {
    setChannels((prev) =>
      prev.includes(ch) ? prev.filter((item) => item !== ch) : [...prev, ch]
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Enter a campaign name.');
      return;
    }
    if (softwareIds.length === 0) {
      setError('Select at least one software from your Brand Vault.');
      return;
    }
    if (channels.length === 0) {
      setError('Select at least one publishing channel.');
      return;
    }
    if (stopDate < startDate) {
      setError('Stop date must be on or after the start date.');
      return;
    }

    onSave({
      id: editingCampaign?.id ?? `cmp-${Date.now()}`,
      name: name.trim(),
      objective: objective.trim(),
      focusSegment: focusSegment.trim() || 'General audience',
      softwareIds,
      channels,
      postsPerDay: Math.min(10, Math.max(1, Number(postsPerDay) || 1)),
      startDate,
      stopDate,
      xLinkFreeMode,
      status,
      postsPublished: editingCampaign?.postsPublished ?? 0,
      createdAt: editingCampaign?.createdAt ?? new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/45">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="campaign-modal-title"
        className="w-full max-w-xl bg-white border border-[#E4E7EC] rounded-xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E7EC]">
          <h2 id="campaign-modal-title" className="text-[16px] font-semibold text-[#0F172A]">
            {editingCampaign ? 'Edit Autopilot Campaign' : 'New Autopilot Campaign'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-md"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5">
          {error && (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[13px] text-[#991B1B]">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[12.5px] font-medium text-[#334155] mb-1.5">
              Campaign Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Odoo & QuickBooks Cohort — SME Focus"
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13.5px] text-[#0F172A] focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12.5px] font-medium text-[#334155] mb-1.5">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13.5px] font-mono tabular-nums text-[#0F172A] focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/15"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-[#334155] mb-1.5">
                Automatic Stop Date
              </label>
              <input
                type="date"
                value={stopDate}
                onChange={(e) => setStopDate(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13.5px] font-mono tabular-nums text-[#0F172A] focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-[12.5px] font-medium text-[#334155] mb-1.5">
                Audience Focus
              </label>
              <input
                type="text"
                value={focusSegment}
                onChange={(e) => setFocusSegment(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13.5px] text-[#0F172A] focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/15"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-[#334155] mb-1.5">
                Posts / Day
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={postsPerDay}
                onChange={(e) => setPostsPerDay(Number(e.target.value))}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13.5px] font-mono tabular-nums text-[#0F172A] focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/15"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[#334155] mb-1.5">
              Softwares Included (from knowledge_base)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {products.map((p) => {
                const selected = softwareIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggleSoftware(p.id)}
                    className={`px-3 py-1.5 rounded-md text-[12.5px] font-medium transition-colors border whitespace-nowrap ${
                      selected
                        ? 'bg-[#0F4C81] text-white border-[#0F4C81]'
                        : 'bg-white text-[#475569] border-[#CBD5E1] hover:border-[#94A3B8]'
                    }`}
                  >
                    {p.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12.5px] font-medium text-[#334155] mb-1.5">
                Channels
              </label>
              <div className="flex items-center gap-1.5">
                {['facebook', 'instagram', 'x'].map((ch) => {
                  const selected = channels.includes(ch);
                  const label = ch === 'x' ? 'X' : ch === 'facebook' ? 'Facebook' : 'Instagram';
                  return (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => toggleChannel(ch)}
                      className={`px-3 py-1.5 rounded-md text-[12.5px] font-medium border transition-colors whitespace-nowrap ${
                        selected
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'bg-white text-[#475569] border-[#CBD5E1] hover:border-[#94A3B8]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-[#334155] mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13.5px] text-[#0F172A] bg-white focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/15"
              >
                <option value="active">Active</option>
                <option value="scheduled">Scheduled</option>
                <option value="paused">Paused</option>
                <option value="stopped">Stopped</option>
              </select>
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-[13px] text-[#334155] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={xLinkFreeMode}
              onChange={(e) => setXLinkFreeMode(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#0F4C81]"
            />
            <span>
              Enforce link-free X posts ($0.015/post instead of $0.20) and direct readers to pinned bio link or DM replies
            </span>
          </label>

          <div>
            <label className="block text-[12.5px] font-medium text-[#334155] mb-1.5">
              Campaign Objective
            </label>
            <textarea
              rows={2}
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13.5px] text-[#0F172A] focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/15"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E4E7EC]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-[13px] font-medium text-[#475569] hover:text-[#0F172A] rounded-lg whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-[13px] font-medium text-white bg-[#0F4C81] hover:bg-[#0D3F6B] rounded-lg transition-colors whitespace-nowrap"
            >
              {editingCampaign ? 'Save Campaign' : 'Create Campaign'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
