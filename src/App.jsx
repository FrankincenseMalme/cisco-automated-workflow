import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Loader2, Menu, Plus, RotateCcw } from 'lucide-react';
import { Sidebar } from './components/Sidebar.jsx';
import { OverviewView } from './components/OverviewView.jsx';
import { BrandVaultView } from './components/BrandVaultView.jsx';
import { StudioView } from './components/StudioView.jsx';
import { FactCheckerView } from './components/FactCheckerView.jsx';
import { AiToolsView } from './components/AiToolsView.jsx';
import { BlueprintView } from './components/BlueprintView.jsx';
import { CampaignsModal } from './components/CampaignsModal.jsx';
import {
  DEFAULT_AI_SETTINGS,
  DEFAULT_BRAND_PROFILE,
  DEFAULT_CAMPAIGNS,
  DEFAULT_MODEL_POOL,
  DEFAULT_PRODUCTS,
  DEFAULT_SCENES,
  DEFAULT_STACK_COSTS,
  INITIAL_FACT_CHECK_LOGS,
} from './shared/seedData.js';
import { clearAllStorage, loadFromStorage, saveToStorage } from './utils/storage.js';
import { auth, signInWithGoogle, signOutUser } from './utils/firebase.js';
import {
  appendFactLogRemote,
  deleteCampaignRemote,
  deleteModelSlotRemote,
  deleteProductRemote,
  loadWorkspaceFromFirestore,
  saveAiSettingsRemote,
  saveBrandProfileRemote,
  saveStackCostsRemote,
  seedWorkspaceToFirestore,
  toggleModelSlotRemote,
  updateCampaignStatusRemote,
  upsertCampaignRemote,
  upsertModelSlotRemote,
  upsertProductRemote,
} from './utils/firestoreService.js';
import {
  deleteSqlCampaign,
  deleteSqlModelSlot,
  deleteSqlProduct,
  fetchSqlWorkspace,
  recordSqlFactCheckLog,
  saveSqlAiSettings,
  saveSqlBrandProfile,
  saveSqlCampaign,
  saveSqlModelSlot,
  saveSqlProduct,
  saveSqlStackCosts,
  seedSqlWorkspace,
} from './utils/sqlClient.js';

const SECTION_LABELS = {
  overview: 'Overview',
  vault: 'Brand Vault',
  studio: 'Brand-Lock Studio',
  factcheck: 'Fact-Checker Gate',
  ai_tools: 'AI & Settings',
  blueprint: 'Schema & Workflow',
};

export default function App() {
  const [activeSection, setActiveSection] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudSeeded, setCloudSeeded] = useState(false);
  const [seedingCloud, setSeedingCloud] = useState(false);

  const [brandProfile, setBrandProfile] = useState(() => {
    const loaded = loadFromStorage('brand_profile', DEFAULT_BRAND_PROFILE);
    return loaded && typeof loaded === 'object' && !Array.isArray(loaded)
      ? { ...DEFAULT_BRAND_PROFILE, ...loaded }
      : DEFAULT_BRAND_PROFILE;
  });
  const [products, setProducts] = useState(() => {
    const loaded = loadFromStorage('products', DEFAULT_PRODUCTS);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : DEFAULT_PRODUCTS;
  });
  const [campaigns, setCampaigns] = useState(() => {
    const loaded = loadFromStorage('campaigns', DEFAULT_CAMPAIGNS);
    return Array.isArray(loaded) ? loaded : DEFAULT_CAMPAIGNS;
  });
  const [modelPool, setModelPool] = useState(() => {
    const loaded = loadFromStorage('model_pool', DEFAULT_MODEL_POOL);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : DEFAULT_MODEL_POOL;
  });
  const [scenes, setScenes] = useState(() => {
    const savedCustom = loadFromStorage('custom_scenes', []);
    return [...DEFAULT_SCENES, ...(Array.isArray(savedCustom) ? savedCustom : [])];
  });
  const [stackCosts, setStackCosts] = useState(() => {
    const loaded = loadFromStorage('stack_costs', DEFAULT_STACK_COSTS);
    return loaded && typeof loaded === 'object' && !Array.isArray(loaded)
      ? { ...DEFAULT_STACK_COSTS, ...loaded }
      : DEFAULT_STACK_COSTS;
  });
  const [factLogs, setFactLogs] = useState(() => {
    const loaded = loadFromStorage('fact_logs', INITIAL_FACT_CHECK_LOGS);
    return Array.isArray(loaded) ? loaded : INITIAL_FACT_CHECK_LOGS;
  });
  const [aiSettings, setAiSettings] = useState(() => {
    const loaded = loadFromStorage('ai_settings', DEFAULT_AI_SETTINGS);
    return loaded && typeof loaded === 'object' && !Array.isArray(loaded)
      ? { ...DEFAULT_AI_SETTINGS, ...loaded }
      : DEFAULT_AI_SETTINGS;
  });

  const [studioSoftwareId, setStudioSoftwareId] = useState(DEFAULT_PRODUCTS[0].id);
  const [incomingDraft, setIncomingDraft] = useState(null);
  const [campaignModalOpen, setCampaignModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState(null);
  const [toast, setToast] = useState(null);

  // Skip debounced cloud writes right after hydrating from Firestore
  const skipNextBrandSync = useRef(true);
  const skipNextAiSync = useRef(true);
  const skipNextCostsSync = useRef(true);
  const logoCacheRef = useRef(brandProfile.logoDataUrl);
  const sqlAvailableRef = useRef(true);

  const mirrorToSql = (fn) => {
    if (!sqlAvailableRef.current) return;
    fn().catch((err) => {
      if (err && err.status === 503) {
        sqlAvailableRef.current = false;
      }
    });
  };

  useEffect(() => {
    logoCacheRef.current = brandProfile.logoDataUrl;
    saveToStorage('brand_profile', brandProfile);
  }, [brandProfile]);
  useEffect(() => saveToStorage('products', products), [products]);
  useEffect(() => saveToStorage('campaigns', campaigns), [campaigns]);
  useEffect(() => saveToStorage('model_pool', modelPool), [modelPool]);
  useEffect(() => saveToStorage('stack_costs', stackCosts), [stackCosts]);
  useEffect(() => saveToStorage('fact_logs', factLogs), [factLogs]);
  useEffect(() => saveToStorage('ai_settings', aiSettings), [aiSettings]);
  useEffect(() => {
    saveToStorage(
      'custom_scenes',
      scenes.filter((s) => s.isCustom)
    );
  }, [scenes]);

  const notify = (message) => {
    setToast(message);
  };

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Auth readiness gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setCloudSeeded(false);
        setCloudLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  // Load workspace from Firestore once after verified sign-in
  const uid = user?.uid ?? null;
  const emailVerified = user?.emailVerified ?? false;
  useEffect(() => {
    if (!authReady || !uid) return;
    if (!emailVerified) {
      setCloudSeeded(false);
      notify('Please verify your Google account email to sync with Firestore.');
      return;
    }

    let cancelled = false;
    setCloudLoading(true);
    loadWorkspaceFromFirestore(uid)
      .then((res) => {
        if (cancelled) return;
        if (!res.seeded) {
          setCloudSeeded(false);
          return;
        }
        skipNextBrandSync.current = true;
        skipNextAiSync.current = true;
        skipNextCostsSync.current = true;

        if (res.brandProfile) {
          setBrandProfile({
            ...DEFAULT_BRAND_PROFILE,
            ...res.brandProfile,
            logoDataUrl: logoCacheRef.current || null,
          });
        }
        if (res.aiSettings) {
          setAiSettings({ ...DEFAULT_AI_SETTINGS, ...res.aiSettings });
        }
        if (res.stackCosts) {
          setStackCosts({ ...DEFAULT_STACK_COSTS, ...res.stackCosts });
        }
        if (Array.isArray(res.products) && res.products.length > 0) {
          setProducts(res.products);
        }
        if (Array.isArray(res.campaigns)) {
          setCampaigns(res.campaigns);
        }
        if (Array.isArray(res.modelPool) && res.modelPool.length > 0) {
          setModelPool(res.modelPool);
        }
        if (Array.isArray(res.factLogs)) {
          setFactLogs(res.factLogs);
        }
        setCloudSeeded(true);

        // Silently ensure PostgreSQL mirror is populated when available
        mirrorToSql(async () => {
          const sqlRes = await fetchSqlWorkspace();
          const hasSqlData =
            Boolean(sqlRes?.workspace?.brandProfile) ||
            (Array.isArray(sqlRes?.workspace?.products) && sqlRes.workspace.products.length > 0);
          if (!hasSqlData) {
            await seedSqlWorkspace({
              brandProfile: res.brandProfile || DEFAULT_BRAND_PROFILE,
              aiSettings: res.aiSettings || DEFAULT_AI_SETTINGS,
              stackCosts: res.stackCosts || DEFAULT_STACK_COSTS,
              products: Array.isArray(res.products) ? res.products : DEFAULT_PRODUCTS,
              campaigns: Array.isArray(res.campaigns) ? res.campaigns : DEFAULT_CAMPAIGNS,
              modelPool: Array.isArray(res.modelPool) ? res.modelPool : DEFAULT_MODEL_POOL,
              factCheckLogs: Array.isArray(res.factLogs) ? res.factLogs : INITIAL_FACT_CHECK_LOGS,
            });
          }
        });
      })
      .catch(() => {
        if (!cancelled) {
          notify('Could not load Firestore workspace. Showing local copy.');
        }
      })
      .finally(() => {
        if (!cancelled) setCloudLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, uid, emailVerified]);

  // Debounced Firestore sync for settings objects (>= 1.2s, never per keystroke)
  useEffect(() => {
    if (!uid || !cloudSeeded) return;
    if (skipNextBrandSync.current) {
      skipNextBrandSync.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      saveBrandProfileRemote(uid, brandProfile).catch(() => {
        notify('Could not save brand settings to Firestore.');
      });
      mirrorToSql(() => saveSqlBrandProfile(brandProfile));
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [brandProfile, uid, cloudSeeded]);

  useEffect(() => {
    if (!uid || !cloudSeeded) return;
    if (skipNextAiSync.current) {
      skipNextAiSync.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      saveAiSettingsRemote(uid, aiSettings).catch(() => {
        notify('Could not save AI settings to Firestore.');
      });
      mirrorToSql(() => saveSqlAiSettings(aiSettings));
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [aiSettings, uid, cloudSeeded]);

  useEffect(() => {
    if (!uid || !cloudSeeded) return;
    if (skipNextCostsSync.current) {
      skipNextCostsSync.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      saveStackCostsRemote(uid, stackCosts).catch(() => {
        notify('Could not save stack cost settings to Firestore.');
      });
      mirrorToSql(() => saveSqlStackCosts(stackCosts));
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [stackCosts, uid, cloudSeeded]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithGoogle();
      notify('Signed in with Google.');
    } catch (err) {
      const code = err && typeof err === 'object' ? err.code : '';
      if (code !== 'auth/popup-closed-by-user') {
        notify('Google Sign-In failed. Check popup settings and try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      notify('Signed out. Changes now save locally.');
    } catch {
      notify('Could not sign out.');
    }
  };

  const handleSeedCloud = async () => {
    if (!uid || seedingCloud) return;
    setSeedingCloud(true);
    try {
      const res = await seedWorkspaceToFirestore(uid, {
        brandProfile,
        aiSettings,
        stackCosts,
        products,
        campaigns,
        modelPool,
        factLogs,
      });
      skipNextBrandSync.current = true;
      skipNextAiSync.current = true;
      skipNextCostsSync.current = true;
      setCloudSeeded(true);
      mirrorToSql(() =>
        seedSqlWorkspace({
          brandProfile,
          aiSettings,
          stackCosts,
          products,
          campaigns,
          modelPool,
          factCheckLogs: factLogs,
        })
      );
      notify(
        res.alreadySeeded
          ? 'Connected to existing Firestore workspace.'
          : 'Workspace saved to Firestore. Edits now sync automatically.'
      );
    } catch {
      notify('Failed to save workspace to Firestore. Please retry.');
    } finally {
      setSeedingCloud(false);
    }
  };

  const handleSaveCampaign = (campaign) => {
    const prevCampaigns = campaigns;
    const isNew = !prevCampaigns.some((c) => c.id === campaign.id);
    setCampaigns((prev) =>
      isNew ? [campaign, ...prev] : prev.map((c) => (c.id === campaign.id ? campaign : c))
    );
    if (uid && cloudSeeded) {
      upsertCampaignRemote(uid, campaign, isNew).catch(() => {
        setCampaigns(prevCampaigns);
        notify('Could not save campaign to Firestore. Changes reverted.');
      });
      mirrorToSql(() => saveSqlCampaign(campaign));
    }
    notify(`Saved campaign: ${campaign.name}`);
  };

  const handleToggleCampaignStatus = (campaignId) => {
    const prevCampaigns = campaigns;
    const target = prevCampaigns.find((c) => c.id === campaignId);
    if (!target) return;
    const nextStatus = target.status === 'active' ? 'paused' : 'active';
    const updatedCampaign = { ...target, status: nextStatus };
    setCampaigns((prev) =>
      prev.map((c) => (c.id === campaignId ? updatedCampaign : c))
    );
    if (uid && cloudSeeded) {
      updateCampaignStatusRemote(uid, campaignId, nextStatus).catch(() => {
        setCampaigns(prevCampaigns);
        notify('Could not update campaign status in Firestore. Reverted.');
      });
      mirrorToSql(() => saveSqlCampaign(updatedCampaign));
    }
  };

  const handleDeleteCampaign = (campaignId) => {
    const prevCampaigns = campaigns;
    setCampaigns((prev) => prev.filter((c) => c.id !== campaignId));
    if (uid && cloudSeeded) {
      deleteCampaignRemote(uid, campaignId).catch(() => {
        setCampaigns(prevCampaigns);
        notify('Could not delete campaign in Firestore. Restored.');
      });
      mirrorToSql(() => deleteSqlCampaign(campaignId));
    }
    notify('Campaign removed.');
  };

  const handleSaveProduct = (product) => {
    const prevProducts = products;
    const isNew = !prevProducts.some((p) => p.id === product.id);
    setProducts((prev) =>
      isNew ? [product, ...prev] : prev.map((p) => (p.id === product.id ? product : p))
    );
    if (uid && cloudSeeded) {
      upsertProductRemote(uid, product, isNew).catch(() => {
        setProducts(prevProducts);
        notify('Could not save software record to Firestore. Reverted.');
      });
      mirrorToSql(() => saveSqlProduct(product));
    }
    notify(`Saved ${product.name} to Brand Vault.`);
  };

  const handleDeleteProduct = (id) => {
    if (products.length <= 1) {
      notify('Keep at least one software record in your Brand Vault.');
      return;
    }
    const prevProducts = products;
    setProducts((prev) => prev.filter((p) => p.id !== id));
    if (uid && cloudSeeded) {
      deleteProductRemote(uid, id).catch(() => {
        setProducts(prevProducts);
        notify('Could not delete software record in Firestore. Restored.');
      });
      mirrorToSql(() => deleteSqlProduct(id));
    }
    notify('Software record removed.');
  };

  const handleUpdateModelPool = (nextPool) => {
    const prevPool = modelPool;
    setModelPool(nextPool);
    if (!uid || !cloudSeeded) return;

    const prevMap = new Map(prevPool.map((m) => [m.id, m]));
    const nextMap = new Map(nextPool.map((m) => [m.id, m]));

    for (const [id, slot] of nextMap.entries()) {
      const old = prevMap.get(id);
      if (!old) {
        upsertModelSlotRemote(uid, slot, true).catch(() => {
          notify('Could not add model to Firestore.');
        });
        mirrorToSql(() => saveSqlModelSlot(slot));
      } else if (old.enabled !== slot.enabled) {
        toggleModelSlotRemote(uid, id, slot.enabled).catch(() => {
          notify('Could not toggle model in Firestore.');
        });
        mirrorToSql(() => saveSqlModelSlot(slot));
      }
    }
    for (const id of prevMap.keys()) {
      if (!nextMap.has(id)) {
        deleteModelSlotRemote(uid, id).catch(() => {
          notify('Could not remove model from Firestore.');
        });
        mirrorToSql(() => deleteSqlModelSlot(id));
      }
    }
  };

  const handleOpenStudioForSoftware = (softwareId) => {
    setStudioSoftwareId(softwareId);
    setActiveSection('studio');
  };

  const handleLogFactCheck = (entry) => {
    setFactLogs((prev) => [entry, ...prev].slice(0, 30));
    if (uid && cloudSeeded) {
      appendFactLogRemote(uid, entry).catch(() => {
        notify('Could not write audit log entry to Firestore.');
      });
      mirrorToSql(() => recordSqlFactCheckLog(entry));
    }
  };

  const handleResetDefaults = () => {
    skipNextBrandSync.current = true;
    skipNextAiSync.current = true;
    skipNextCostsSync.current = true;
    clearAllStorage();
    setBrandProfile(DEFAULT_BRAND_PROFILE);
    setProducts(DEFAULT_PRODUCTS);
    setCampaigns(DEFAULT_CAMPAIGNS);
    setModelPool(DEFAULT_MODEL_POOL);
    setScenes(DEFAULT_SCENES);
    setStackCosts(DEFAULT_STACK_COSTS);
    setFactLogs(INITIAL_FACT_CHECK_LOGS);
    setAiSettings(DEFAULT_AI_SETTINGS);
    notify(
      cloudSeeded
        ? 'Reset local view to defaults. Cloud edits remain saved in Firestore.'
        : 'Workspace restored to CISCO Tutors recommended defaults.'
    );
  };

  const activeCampaignCount = campaigns.filter((c) => c.status === 'active').length;

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0F172A]">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        brandName={brandProfile.brandName}
        logoDataUrl={brandProfile.logoDataUrl}
        productCount={products.length}
        activeCampaignCount={activeCampaignCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        user={user}
        cloudSeeded={cloudSeeded}
        authBusy={authBusy}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      <div className="lg:pl-[244px] flex flex-col min-h-screen">
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-[#E4E7EC] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-[#475569] hover:text-[#0F172A] rounded-md"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-[13.5px] min-w-0">
              <span className="text-[#64748B] whitespace-nowrap shrink-0 hidden sm:inline">
                {brandProfile.brandName}
              </span>
              <span className="text-[#CBD5E1] hidden sm:inline">/</span>
              <span className="font-semibold text-[#0F172A] truncate">
                {SECTION_LABELS[activeSection]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleResetDefaults}
              title="Restore default seed data"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-[#64748B] hover:text-[#0F172A] rounded-lg whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Data
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingCampaign(null);
                setCampaignModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-white bg-[#0F4C81] hover:bg-[#0D3F6B] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              New Campaign
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-8">
          {user && emailVerified && !cloudLoading && !cloudSeeded && (
            <div className="mb-6 bg-white border border-[#CBD5E1] rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-[13px] text-[#334155]">
                Signed in as <strong className="text-[#0F172A]">{user.email}</strong>. Save your current workspace to Cloud Firestore once to sync across devices and Vercel.
              </div>
              <button
                type="button"
                disabled={seedingCloud}
                onClick={handleSeedCloud}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#0F4C81] hover:bg-[#0D3F6B] disabled:opacity-60 text-white text-[12.5px] font-medium whitespace-nowrap shrink-0"
              >
                {seedingCloud ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  'Save Workspace to Firestore'
                )}
              </button>
            </div>
          )}

          {activeSection === 'overview' && (
            <OverviewView
              brandProfile={brandProfile}
              products={products}
              campaigns={campaigns}
              modelPool={modelPool}
              scenes={scenes}
              stackCosts={stackCosts}
              onUpdateStackCosts={setStackCosts}
              onNewCampaign={() => {
                setEditingCampaign(null);
                setCampaignModalOpen(true);
              }}
              onEditCampaign={(c) => {
                setEditingCampaign(c);
                setCampaignModalOpen(true);
              }}
              onToggleCampaignStatus={handleToggleCampaignStatus}
              onDeleteCampaign={handleDeleteCampaign}
              onNavigate={setActiveSection}
              onOpenStudioForSoftware={handleOpenStudioForSoftware}
            />
          )}

          {activeSection === 'vault' && (
            <BrandVaultView
              brandProfile={brandProfile}
              onUpdateBrandProfile={setBrandProfile}
              products={products}
              onSaveProduct={handleSaveProduct}
              onDeleteProduct={handleDeleteProduct}
              modelPool={modelPool}
              onUpdateModelPool={handleUpdateModelPool}
              onOpenStudioForSoftware={handleOpenStudioForSoftware}
              onNotify={notify}
            />
          )}

          {activeSection === 'studio' && (
            <StudioView
              brandProfile={brandProfile}
              products={products}
              initialSoftwareId={studioSoftwareId}
              modelPool={modelPool}
              scenes={scenes}
              aiSettings={aiSettings}
              incomingDraft={incomingDraft}
              onAddCustomScene={(sc) => setScenes((prev) => [...prev, sc])}
              onLogFactCheck={handleLogFactCheck}
              onNotify={notify}
            />
          )}

          {activeSection === 'factcheck' && (
            <FactCheckerView
              brandProfile={brandProfile}
              products={products}
              logs={factLogs}
              aiSettings={aiSettings}
              onLogFactCheck={handleLogFactCheck}
              onNotify={notify}
            />
          )}

          {activeSection === 'ai_tools' && (
            <AiToolsView
              brandProfile={brandProfile}
              products={products}
              aiSettings={aiSettings}
              onUpdateAiSettings={setAiSettings}
              onSendDraftToStudio={(payload) => {
                setIncomingDraft({ ...payload, stamp: Date.now() });
                setStudioSoftwareId(payload.softwareId);
                setActiveSection('studio');
                notify('Draft loaded onto Brand-Lock Studio canvas.');
              }}
              onLogFactCheck={handleLogFactCheck}
              onNotify={notify}
            />
          )}

          {activeSection === 'blueprint' && (
            <BlueprintView
              brandProfile={brandProfile}
              products={products}
              campaigns={campaigns}
              modelPool={modelPool}
              stackCosts={stackCosts}
              aiSettings={aiSettings}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      <CampaignsModal
        open={campaignModalOpen}
        onClose={() => {
          setCampaignModalOpen(false);
          setEditingCampaign(null);
        }}
        products={products}
        editingCampaign={editingCampaign}
        onSave={handleSaveCampaign}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-lg bg-[#0F172A] text-white px-4 py-2.5 text-[13px] font-medium border border-[#334155] max-w-sm"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
