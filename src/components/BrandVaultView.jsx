import { useRef, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { formatCohortDate, formatCurrency } from '../shared/seedData.js';

const CATEGORIES = [
  'All',
  'Accounting',
  'ERP',
  'Spreadsheets',
  'POS & Retail',
  'Training Brand',
];

export function BrandVaultView({
  brandProfile,
  onUpdateBrandProfile,
  products,
  onSaveProduct,
  onDeleteProduct,
  modelPool,
  onUpdateModelPool,
  onOpenStudioForSoftware,
  onNotify,
}) {
  const [tab, setTab] = useState('softwares');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [editing, setEditing] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [newModelLabel, setNewModelLabel] = useState('');
  const [newModelId, setNewModelId] = useState('');
  const [newModelCost, setNewModelCost] = useState('0.20');

  const logoInputRef = useRef(null);

  const filtered = products.filter((p) => {
    const matchesCat = categoryFilter === 'All' || p.category === categoryFilter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      p.targetAudience.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowedTypes = ['image/png', 'image/webp', 'image/jpeg'];
    if (!allowedTypes.includes(file.type)) {
      onNotify('Upload a transparent PNG, WebP, or JPEG logo file.');
      e.target.value = '';
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      onNotify('Logo file must be 1.5 MB or smaller to fit local browser storage.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      onUpdateBrandProfile({
        ...brandProfile,
        logoDataUrl: String(reader.result),
        logoFilename: file.name,
      });
      onNotify(`Logo locked: ${file.name}`);
    };
    reader.readAsDataURL(file);
  };

  const openNewProduct = () => {
    setEditing({
      id: `sw-${Date.now()}`,
      name: '',
      slug: '',
      category: 'Accounting',
      currency: 'NGN',
      price: 65000,
      cohortDate: '2027-02-20',
      durationWeeks: 4,
      checkoutUrl: 'https://selar.co/ciscotutors-new-course',
      checkoutProvider: 'Selar',
      targetAudience: 'SME owners & finance teams',
      screenRecordingFile: 'r2://recordings/new-clip-12s.mp4',
      keyOutcomes: ['Hands-on live workflow setup', 'Management reporting & templates'],
      approvedDiscounts: [],
      active: true,
    });
    setModalOpen(true);
  };

  const handleAddModel = (e) => {
    e.preventDefault();
    if (!newModelLabel.trim() || !newModelId.trim()) return;
    onUpdateModelPool([
      ...modelPool,
      {
        id: `mdl-${Date.now()}`,
        label: newModelLabel.trim(),
        openRouterId: newModelId.trim(),
        provider: newModelId.split('/')[0] || 'Custom',
        costPer1MTokens: Math.max(0.01, Number(newModelCost) || 0.2),
        strength: 'Custom OpenRouter rotation slot',
        enabled: true,
      },
    ]);
    setNewModelLabel('');
    setNewModelId('');
    setNewModelCost('0.20');
    onNotify('Model added to rotation pool.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-[#0F172A]">
            Brand Vault & Knowledge Base
          </h1>
          <p className="mt-1 text-[14px] text-[#475569]">
            Single source of truth for exact pricing, cohort dates, checkout links, transparent PNG logos, and rotating AI models.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-[#E9ECF1] rounded-lg self-start sm:self-auto">
          {[
            { id: 'softwares', label: `Softwares (${products.length})` },
            { id: 'brand', label: 'Logos & Palette' },
            { id: 'models', label: 'AI Model Pool' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 text-[12.5px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-white text-[#0F172A]'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'softwares' && (
        <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="p-4 border-b border-[#E4E7EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
              <div className="relative w-full sm:w-64">
                <Search className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search softwares..."
                  className="w-full rounded-lg border border-[#CBD5E1] pl-9 pr-3 py-2 text-[13px] text-[#0F172A] focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/15"
                />
              </div>

              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2.5 py-1.5 rounded-md text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      categoryFilter === cat
                        ? 'bg-[#EEF4FA] text-[#0F4C81]'
                        : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F6F7F9]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={openNewProduct}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F4C81] text-white text-[13px] font-medium hover:bg-[#0D3F6B] transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto"
            >
              <Plus className="h-4 w-4" />
              Add Software
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#FAFBFD] text-[11.5px] font-medium text-[#64748B]">
                  <th className="py-2.5 px-5">Software</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3 text-right">Verified Price</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Cohort Date</th>
                  <th className="py-2.5 px-3">Checkout</th>
                  <th className="py-2.5 px-3">Screen Recording</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC] text-[13px]">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FAFBFD] transition-colors">
                    <td className="py-3 px-5 min-w-[175px]">
                      <div className="font-semibold text-[#0F172A]">{p.name}</div>
                      <div className="text-[11.5px] text-[#64748B] truncate max-w-[230px]">
                        {p.targetAudience}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-[12.5px] text-[#475569] whitespace-nowrap">
                      {p.category}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-medium text-[#0F172A] tabular-nums whitespace-nowrap">
                      {formatCurrency(p.price, p.currency)}
                    </td>
                    <td className="py-3 px-3 font-mono text-[12px] text-[#475569] tabular-nums whitespace-nowrap">
                      {formatCohortDate(p.cohortDate)}
                      <span className="text-[#94A3B8] font-sans"> · {p.durationWeeks}w</span>
                    </td>
                    <td className="py-3 px-3 text-[12px] text-[#475569] whitespace-nowrap">
                      <span className="font-medium text-[#0F172A]">{p.checkoutProvider}</span>
                      <span className="text-[#94A3B8]"> · </span>
                      <span className="font-mono text-[11px]">{p.checkoutUrl.replace(/^https?:\/\//, '')}</span>
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-[#64748B] whitespace-nowrap">
                      {p.screenRecordingFile.replace('r2://recordings/', '')}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenStudioForSoftware(p.id)}
                          className="text-[12px] font-medium text-[#0F4C81] hover:underline mr-1"
                        >
                          Studio
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(p);
                            setModalOpen(true);
                          }}
                          title={`Edit ${p.name}`}
                          className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteProduct(p.id)}
                          title={`Delete ${p.name}`}
                          className="p-1.5 text-[#64748B] hover:text-[#DC2626] rounded"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <div className="p-10 text-center text-[13.5px] text-[#64748B]">
              No matching softwares found. Try clearing your search filter.
            </div>
          )}
        </section>
      )}

      {tab === 'brand' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-5">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F172A]">
                Transparent PNG Logo Lock
              </h2>
              <p className="text-[12.5px] text-[#64748B] mt-0.5">
                Placed programmatically in Step B so AI image generators never warp your logo.
              </p>
            </div>

            <div className="bg-checkerboard rounded-lg border border-[#E4E7EC] h-40 flex items-center justify-center p-6">
              {brandProfile.logoDataUrl ? (
                <img
                  src={brandProfile.logoDataUrl}
                  alt={brandProfile.brandName}
                  referrerPolicy="no-referrer"
                  className="max-h-24 max-w-full object-contain"
                />
              ) : (
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-white"
                    style={{ backgroundColor: brandProfile.secondaryColor }}
                  >
                    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.4">
                      <rect x="4" y="4" width="16" height="16" rx="2" />
                      <path d="M9 12h6M12 9v6" />
                    </svg>
                  </span>
                  <span className="font-display text-[22px] font-bold text-[#0F172A]">
                    {brandProfile.brandName}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/webp,image/jpeg"
                onChange={handleLogoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-[13px] font-medium hover:bg-[#0D3F6B] transition-colors whitespace-nowrap"
              >
                <Upload className="h-4 w-4" />
                Upload PNG Logo
              </button>
              {brandProfile.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateBrandProfile({
                      ...brandProfile,
                      logoDataUrl: null,
                      logoFilename: 'cisco-tutors-logo-transparent.png',
                    });
                    onNotify('Reverted to default geometric wordmark.');
                  }}
                  className="px-3 py-2 text-[13px] text-[#64748B] hover:text-[#DC2626] whitespace-nowrap"
                >
                  Remove
                </button>
              )}
            </div>
            <p className="text-[11.5px] font-mono text-[#64748B] truncate">
              File: {brandProfile.logoFilename}
            </p>
          </section>

          <section className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-5">
            <h2 className="text-[15px] font-semibold text-[#0F172A]">
              Exact Hex Palette, Handles & Video Bumpers
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-[#334155] mb-1">
                  Brand Name
                </label>
                <input
                  type="text"
                  value={brandProfile.brandName}
                  onChange={(e) =>
                    onUpdateBrandProfile({ ...brandProfile, brandName: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#334155] mb-1">
                  Social Handle
                </label>
                <input
                  type="text"
                  value={brandProfile.socialHandle}
                  onChange={(e) =>
                    onUpdateBrandProfile({ ...brandProfile, socialHandle: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px] font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { key: 'primaryColor', label: 'Primary Dark Hex' },
                { key: 'secondaryColor', label: 'Brand Action Hex' },
                { key: 'accentColor', label: 'Verified Accent Hex' },
              ].map(({ key, label }) => (
                <div key={key}>
                  <label className="block text-[12px] font-medium text-[#334155] mb-1">
                    {label}
                  </label>
                  <div className="flex items-center gap-2 rounded-lg border border-[#CBD5E1] px-2 py-1.5">
                    <input
                      type="color"
                      value={brandProfile[key]}
                      onChange={(e) =>
                        onUpdateBrandProfile({ ...brandProfile, [key]: e.target.value })
                      }
                      className="h-7 w-7 rounded border-0 cursor-pointer bg-transparent"
                    />
                    <input
                      type="text"
                      value={brandProfile[key]}
                      onChange={(e) =>
                        onUpdateBrandProfile({ ...brandProfile, [key]: e.target.value })
                      }
                      className="w-full font-mono text-[12.5px] uppercase text-[#0F172A] focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-[#334155] mb-1">
                  Pinned Bio Link (X Link-Free Hub)
                </label>
                <input
                  type="url"
                  value={brandProfile.pinnedBioUrl}
                  onChange={(e) =>
                    onUpdateBrandProfile({ ...brandProfile, pinnedBioUrl: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[12.5px] font-mono"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#334155] mb-1">
                  Telegram Onboarding Invite
                </label>
                <input
                  type="url"
                  value={brandProfile.telegramOnboardingUrl}
                  onChange={(e) =>
                    onUpdateBrandProfile({
                      ...brandProfile,
                      telegramOnboardingUrl: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[12.5px] font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-[#334155] mb-1">
                  Intro Bumper (Cloudflare R2)
                </label>
                <input
                  type="text"
                  value={brandProfile.introBumperFile}
                  onChange={(e) =>
                    onUpdateBrandProfile({ ...brandProfile, introBumperFile: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[12px] font-mono"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#334155] mb-1">
                  Outro Bumper (Cloudflare R2)
                </label>
                <input
                  type="text"
                  value={brandProfile.outroBumperFile}
                  onChange={(e) =>
                    onUpdateBrandProfile({ ...brandProfile, outroBumperFile: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[12px] font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-[#334155] mb-1">
                  Edge-TTS Neural Voice
                </label>
                <select
                  value={brandProfile.ttsVoice}
                  onChange={(e) =>
                    onUpdateBrandProfile({ ...brandProfile, ttsVoice: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px] bg-white"
                >
                  <option value="en-NG-EzinneNeural">en-NG-EzinneNeural (Nigerian Female)</option>
                  <option value="en-NG-AbeoNeural">en-NG-AbeoNeural (Nigerian Male)</option>
                  <option value="en-GB-SoniaNeural">en-GB-SoniaNeural (UK Female)</option>
                  <option value="en-US-AndrewNeural">en-US-AndrewNeural (US Male)</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#334155] mb-1">
                  Certificate Reply Email
                </label>
                <input
                  type="email"
                  value={brandProfile.contactEmail}
                  onChange={(e) =>
                    onUpdateBrandProfile({ ...brandProfile, contactEmail: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px]"
                />
              </div>
            </div>
          </section>
        </div>
      )}

      {tab === 'models' && (
        <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E4E7EC]">
            <h2 className="text-[15px] font-semibold text-[#0F172A]">
              OpenRouter Cheap Model Rotation Pool
            </h2>
            <p className="text-[12.5px] text-[#64748B] mt-0.5">
              Rotate across fast, ultra-cheap models daily. Upgrade to flagship models anytime by changing the model ID string in one row.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#FAFBFD] text-[11.5px] font-medium text-[#64748B]">
                  <th className="py-2.5 px-6">Active</th>
                  <th className="py-2.5 px-3">Label</th>
                  <th className="py-2.5 px-3">OpenRouter Model ID</th>
                  <th className="py-2.5 px-3 text-right">Est. Cost / 1M</th>
                  <th className="py-2.5 px-3">Strength</th>
                  <th className="py-2.5 px-6 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC] text-[13px]">
                {modelPool.map((m) => (
                  <tr key={m.id} className="hover:bg-[#FAFBFD]">
                    <td className="py-3 px-6">
                      <input
                        type="checkbox"
                        checked={m.enabled}
                        onChange={() =>
                          onUpdateModelPool(
                            modelPool.map((x) =>
                              x.id === m.id ? { ...x, enabled: !x.enabled } : x
                            )
                          )
                        }
                        className="h-4 w-4 rounded border-[#CBD5E1] accent-[#0F4C81]"
                      />
                    </td>
                    <td className="py-3 px-3 font-medium text-[#0F172A] whitespace-nowrap">
                      {m.label}
                    </td>
                    <td className="py-3 px-3 font-mono text-[12px] text-[#0F4C81]">
                      {m.openRouterId}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0F172A]">
                      ${m.costPer1MTokens.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-[12.5px] text-[#64748B]">
                      {m.strength}
                    </td>
                    <td className="py-3 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => onUpdateModelPool(modelPool.filter((x) => x.id !== m.id))}
                        className="p-1.5 text-[#64748B] hover:text-[#DC2626] rounded"
                        title={`Remove ${m.label}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleAddModel}
            className="p-5 bg-[#FAFBFD] border-t border-[#E4E7EC] grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-3">
              <label className="block text-[11.5px] font-medium text-[#475569] mb-1">
                Label
              </label>
              <input
                type="text"
                value={newModelLabel}
                onChange={(e) => setNewModelLabel(e.target.value)}
                placeholder="Qwen 2.5 72B"
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
              />
            </div>
            <div className="sm:col-span-5">
              <label className="block text-[11.5px] font-medium text-[#475569] mb-1">
                OpenRouter Model ID String
              </label>
              <input
                type="text"
                value={newModelId}
                onChange={(e) => setNewModelId(e.target.value)}
                placeholder="qwen/qwen-2.5-72b-instruct"
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[12.5px] font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11.5px] font-medium text-[#475569] mb-1">
                $/1M Tokens
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={newModelCost}
                onChange={(e) => setNewModelCost(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] font-mono tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full py-2 px-3 rounded-lg bg-[#0F4C81] text-white text-[13px] font-medium hover:bg-[#0D3F6B] whitespace-nowrap"
              >
                Add Model
              </button>
            </div>
          </form>
        </section>
      )}

      {modalOpen && editing && (
        <SoftwareEditModal
          product={editing}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
          onSave={(saved) => {
            onSaveProduct(saved);
            setModalOpen(false);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function SoftwareEditModal({ product, onClose, onSave }) {
  const [form, setForm] = useState(product);
  const [outcomesText, setOutcomesText] = useState(product.keyOutcomes.join('\n'));
  const [discountsText, setDiscountsText] = useState(product.approvedDiscounts.join(', '));
  const [err, setErr] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setErr('Enter a software name.');
      return;
    }
    let validatedUrl = '';
    try {
      const parsed = new URL(String(form.checkoutUrl || '').trim());
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error('bad protocol');
      }
      validatedUrl = parsed.toString();
    } catch {
      setErr('Enter a valid https:// or http:// checkout URL.');
      return;
    }
    const slug =
      form.slug.trim() ||
      form.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
    onSave({
      ...form,
      name: form.name.trim(),
      checkoutUrl: validatedUrl,
      slug,
      price: Math.max(0, Number(form.price) || 0),
      durationWeeks: Math.max(1, Number(form.durationWeeks) || 4),
      keyOutcomes: outcomesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      approvedDiscounts: discountsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/45">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-xl bg-white border border-[#E4E7EC] rounded-xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E7EC]">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">
            {product.name ? `Edit ${product.name}` : 'Add Software Record'}
          </h2>
          <button type="button" onClick={onClose} className="p-1.5 text-[#64748B] hover:text-[#0F172A]">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          {err && (
            <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-[12.5px] text-[#991B1B]">
              {err}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                Software Name
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="QuickBooks"
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px] bg-white"
              >
                <option value="Accounting">Accounting</option>
                <option value="ERP">ERP</option>
                <option value="Spreadsheets">Spreadsheets</option>
                <option value="POS & Retail">POS & Retail</option>
                <option value="Training Brand">Training Brand</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                Currency
              </label>
              <select
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-2 text-[13px] bg-white font-mono"
              >
                <option value="NGN">NGN (₦)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                Verified Price
              </label>
              <input
                type="number"
                min={0}
                value={form.price}
                onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px] font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                Cohort Date
              </label>
              <input
                type="date"
                value={form.cohortDate}
                onChange={(e) => setForm({ ...form, cohortDate: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-2 text-[12.5px] font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                Weeks
              </label>
              <input
                type="number"
                min={1}
                value={form.durationWeeks}
                onChange={(e) => setForm({ ...form, durationWeeks: Number(e.target.value) })}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px] font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                Provider
              </label>
              <select
                value={form.checkoutProvider}
                onChange={(e) => setForm({ ...form, checkoutProvider: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px] bg-white"
              >
                <option value="Selar">Selar</option>
                <option value="Paystack">Paystack</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                Verified Checkout URL
              </label>
              <input
                type="url"
                value={form.checkoutUrl}
                onChange={(e) => setForm({ ...form, checkoutUrl: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[12.5px] font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#334155] mb-1">
              Target Audience
            </label>
            <input
              type="text"
              value={form.targetAudience}
              onChange={(e) => setForm({ ...form, targetAudience: e.target.value })}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#334155] mb-1">
              Real Screen Recording Asset (10–15s clip on R2)
            </label>
            <input
              type="text"
              value={form.screenRecordingFile}
              onChange={(e) => setForm({ ...form, screenRecordingFile: e.target.value })}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[12px] font-mono"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#334155] mb-1">
              Key Learning Outcomes (one per line)
            </label>
            <textarea
              rows={3}
              value={outcomesText}
              onChange={(e) => setOutcomesText(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[12.5px]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#334155] mb-1">
              Approved Discounts (comma-separated, leave blank if none)
            </label>
            <input
              type="text"
              value={discountsText}
              onChange={(e) => setDiscountsText(e.target.value)}
              placeholder="e.g., 10% off early bird"
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[12.5px]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E4E7EC]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-[13px] font-medium text-[#475569] hover:text-[#0F172A]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-[13px] font-medium text-white bg-[#0F4C81] hover:bg-[#0D3F6B] rounded-lg whitespace-nowrap"
            >
              Save Record
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
