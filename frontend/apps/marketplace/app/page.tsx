'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Compass,
  Boxes,
  Activity,
  Search,
  ShieldCheck,
  Lock,
  User,
  LogOut,
  ChevronDown,
  Building2,
  RefreshCw,
  Key,
} from 'lucide-react';
import { ExtensionCard, Extension, InstalledExt } from '../components/ExtensionCard';
import { InstallModal } from '../components/InstallModal';
import { ActivityLogsView, ActivityLog } from '../components/ActivityLogsView';
import { StatsOverview, StatsData } from '../components/StatsOverview';
import { ExtensionDetailModal } from '../components/ExtensionDetailModal';
import { AuthModal } from '../components/AuthModal';
import { useAuth } from '../lib/auth-context';

const FALLBACK_EXTENSIONS: Extension[] = [
  {
    id: 'c13867b3-85bb-4217-bc18-2e5535560934',
    slug: 'whatsapp-cloud',
    name: 'WhatsApp Cloud API (Meta)',
    category: 'MESSAGING',
    provider: 'META',
    description: 'Official Meta WhatsApp Business Cloud API for high-volume automated customer conversations, templates, and 1-click CRM sync.',
    iconUrl: '/icons/whatsapp.svg',
    requiredFields: ['phoneNumberId', 'accessToken', 'businessAccountId', 'webhookVerifyToken'],
    isActive: true,
  },
  {
    id: 'e963b53f-4c56-4aa2-8e01-22941fa9dae2',
    slug: 'plivo-voice-sms',
    name: 'Plivo Telephony & Voice Calling',
    category: 'TELEPHONY',
    provider: 'PLIVO',
    description: 'Enterprise Cloud Telephony with 1-Click CRM Voice Calling, Call Recording, IVR, and global carrier-grade SMS delivery.',
    iconUrl: '/icons/plivo.svg',
    requiredFields: ['authId', 'authToken', 'defaultCallerId'],
    isActive: true,
  },
  {
    id: 'a71829da-6b32-47ef-9a01-382910fa8bc4',
    slug: 'arattai-chat',
    name: 'Arattai Business Messaging',
    category: 'MESSAGING',
    provider: 'ZOHO',
    description: 'Sovereign Indian instant messaging platform integration for student admissions, course notifications, and community broadcasts.',
    iconUrl: '/icons/arattai.svg',
    requiredFields: ['botToken', 'channelId', 'webhookSecret'],
    isActive: true,
  },
];

export default function MarketplacePage() {
  const {
    user,
    memberships,
    activeOrgId,
    isAuthenticated,
    canManageExtensions,
    logout,
    switchOrg,
    isLoading: isAuthLoading,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<'catalog' | 'installed' | 'logs'>('catalog');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [extensions, setExtensions] = useState<Extension[]>(FALLBACK_EXTENSIONS);
  const [installed, setInstalled] = useState<InstalledExt[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [stats, setStats] = useState<StatsData | null>(null);

  const [activeExtForInstall, setActiveExtForInstall] = useState<Extension | null>(null);
  const [detailExt, setDetailExt] = useState<Extension | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isOrgDropdownOpen, setIsOrgDropdownOpen] = useState(false);

  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [isLoadingStats, setIsLoadingStats] = useState(false);

  const fetchCatalog = useCallback(async () => {
    try {
      const res = await fetch('https://api.nasven.com/api/v1/marketplace/catalog');
      if (res.ok) {
        const data = await res.json();
        if (data.data?.extensions?.length) {
          setExtensions(data.data.extensions);
        }
      }
    } catch {
      // Offline fallback
    }
  }, []);

  const fetchInstalled = useCallback(async () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('nasven_access_token') : null;
    const orgId = activeOrgId || (typeof window !== 'undefined' ? localStorage.getItem('nasven_active_org_id') : null);
    if (!token || !orgId) {
      setInstalled([]);
      return;
    }

    try {
      const res = await fetch('https://api.nasven.com/api/v1/marketplace/installed', {
        headers: {
          Authorization: `Bearer ${token}`,
          'x-org-id': orgId,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setInstalled(data.data?.installed || []);
      }
    } catch {
      // Keep state
    }
  }, [activeOrgId]);

  const fetchLogs = useCallback(async () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('nasven_access_token') : null;
    const orgId = activeOrgId || (typeof window !== 'undefined' ? localStorage.getItem('nasven_active_org_id') : null);
    if (!token || !orgId) {
      setLogs([]);
      return;
    }

    setIsLoadingLogs(true);
    try {
      const res = await fetch('https://api.nasven.com/api/v1/marketplace/activity-logs', {
        headers: {
          Authorization: `Bearer ${token}`,
          'x-org-id': orgId,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setLogs(data.data?.logs || []);
      }
    } finally {
      setIsLoadingLogs(false);
    }
  }, [activeOrgId]);

  const fetchStats = useCallback(async () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('nasven_access_token') : null;
    const orgId = activeOrgId || (typeof window !== 'undefined' ? localStorage.getItem('nasven_active_org_id') : null);

    if (!token || !orgId) {
      setStats({
        totalCatalog: extensions.length,
        activeInstalled: 0,
        messagesDispatched: 0,
        voiceCallsConnected: 0,
        webhooksIngested: 0,
      });
      return;
    }

    setIsLoadingStats(true);
    try {
      const res = await fetch('https://api.nasven.com/api/v1/marketplace/stats', {
        headers: {
          Authorization: `Bearer ${token}`,
          'x-org-id': orgId,
        },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.data) {
          setStats(data.data);
        }
      }
    } catch {
      // Keep previous
    } finally {
      setIsLoadingStats(false);
    }
  }, [activeOrgId, extensions.length]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchInstalled();
      fetchLogs();
      fetchStats();
    } else {
      setInstalled([]);
      setLogs([]);
      setStats({
        totalCatalog: extensions.length,
        activeInstalled: 0,
        messagesDispatched: 0,
        voiceCallsConnected: 0,
        webhooksIngested: 0,
      });
    }
  }, [isAuthenticated, activeOrgId, fetchInstalled, fetchLogs, fetchStats, extensions.length]);

  const handleToggle = async (slug: string, isEnabled: boolean) => {
    if (!isAuthenticated) {
      setIsAuthModalOpen(true);
      return;
    }
    const token = typeof window !== 'undefined' ? localStorage.getItem('nasven_access_token') : null;
    const orgId = activeOrgId || (typeof window !== 'undefined' ? localStorage.getItem('nasven_active_org_id') : null);

    try {
      await fetch(`https://api.nasven.com/api/v1/marketplace/toggle/${slug}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(orgId ? { 'x-org-id': orgId } : {}),
        },
        body: JSON.stringify({ isEnabled }),
      });
      await fetchInstalled();
      await fetchStats();
    } catch {
      // Error handling
    }
  };

  const handleUninstall = async (slug: string) => {
    if (!isAuthenticated) {
      setIsAuthModalOpen(true);
      return;
    }
    if (!confirm(`Are you sure you want to uninstall ${slug}? This will remove credentials.`)) return;

    const token = typeof window !== 'undefined' ? localStorage.getItem('nasven_access_token') : null;
    const orgId = activeOrgId || (typeof window !== 'undefined' ? localStorage.getItem('nasven_active_org_id') : null);

    try {
      await fetch(`https://api.nasven.com/api/v1/marketplace/uninstall/${slug}`, {
        method: 'DELETE',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(orgId ? { 'x-org-id': orgId } : {}),
        },
      });
      await fetchInstalled();
      await fetchStats();
      await fetchLogs();
    } catch {
      // Error handling
    }
  };

  const filteredExtensions = extensions.filter((ext) => {
    const matchesCat = selectedCategory === 'ALL' || ext.category === selectedCategory;
    const matchesQuery =
      ext.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ext.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ext.provider.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesQuery;
  });

  const installedSlugs = new Set(installed.map((i) => i.slug));
  const installedExtensions = extensions.filter((ext) => installedSlugs.has(ext.slug));

  const activeMembership = memberships.find((m) => m.orgId === activeOrgId);

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 pb-20">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-[#090d16]/85 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-600 via-indigo-600 to-amber-500 flex items-center justify-center font-bold text-white shadow-lg shadow-sky-500/20">
              N
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base tracking-tight text-white">NASVEN Marketplace</span>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
                  Rule 13 Sovereign
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <div className="flex items-center gap-2 sm:gap-3">
                {/* Org Switcher */}
                <div className="relative">
                  <button
                    onClick={() => setIsOrgDropdownOpen((prev) => !prev)}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs text-slate-200 transition-colors"
                  >
                    <Building2 className="w-3.5 h-3.5 text-sky-400" />
                    <span className="max-w-[130px] truncate font-medium">
                      {activeMembership?.orgName || 'Workspace'}
                    </span>
                    {activeMembership?.role && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md font-mono bg-sky-500/10 text-sky-400 border border-sky-500/20">
                        {activeMembership.role}
                      </span>
                    )}
                    {memberships.length > 1 && <ChevronDown className="w-3 h-3 text-slate-500" />}
                  </button>

                  {isOrgDropdownOpen && memberships.length > 1 && (
                    <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-1.5 z-50">
                      <div className="px-2.5 py-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                        Switch Organization
                      </div>
                      {memberships.map((m) => (
                        <button
                          key={m.orgId}
                          onClick={() => {
                            switchOrg(m.orgId);
                            setIsOrgDropdownOpen(false);
                          }}
                          className={`w-full text-left px-2.5 py-2 rounded-xl text-xs flex items-center justify-between transition-colors ${
                            m.orgId === activeOrgId
                              ? 'bg-sky-600/20 text-sky-300 font-semibold'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <span className="truncate">{m.orgName}</span>
                          <span className="text-[10px] font-mono text-slate-500">{m.role}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* User Preview & Sign Out */}
                <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
                  <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center text-xs font-semibold text-slate-300">
                    {user?.fullName?.charAt(0) || <User className="w-3.5 h-3.5" />}
                  </div>
                  <button
                    onClick={logout}
                    title="Sign Out of Marketplace"
                    className="p-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:bg-rose-500/10 hover:text-rose-400 text-slate-400 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setIsAuthModalOpen(true)}
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white shadow-lg shadow-sky-600/20 transition-all"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {/* Hero Section */}
        <div className="mb-6 p-6 rounded-3xl bg-gradient-to-r from-sky-950/40 via-slate-900/60 to-indigo-950/40 border border-slate-800/80 shadow-2xl relative overflow-hidden">
          <div className="relative z-10 max-w-3xl">
            <div className="flex items-center gap-2 mb-2">
              <span className="flex items-center gap-1 text-[11px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                <ShieldCheck className="w-3 h-3" />
                Zero Core Pollution Law
              </span>
              <span className="flex items-center gap-1 text-[11px] font-mono text-sky-400 bg-sky-500/10 border border-sky-500/20 px-2 py-0.5 rounded-full">
                <Key className="w-3 h-3" />
                AES-256-GCM Vault
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Sovereign App & Integration Directory
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
              Connect WhatsApp Cloud API, Plivo Voice Telephony, and Arattai in 1-click. Build once, and trigger communications across CRM, LMS, Books, and Desk with zero core code impact.
            </p>
          </div>
        </div>

        {/* Real-Time Stats Overview */}
        <div className="mb-8">
          <StatsOverview stats={stats} isLoading={isLoadingStats} onRefresh={fetchStats} />
        </div>

        {/* Tab Strip */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6 gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('catalog')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                activeTab === 'catalog'
                  ? 'bg-sky-600 text-white shadow-md shadow-sky-600/25'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              <Compass className="w-4 h-4" />
              <span>Explore Catalog</span>
              <span className="ml-1 text-[10px] px-1.5 py-0.2 rounded-full bg-slate-800/80">
                {extensions.length}
              </span>
            </button>
            <button
              onClick={() => {
                if (!isAuthenticated) {
                  setIsAuthModalOpen(true);
                  return;
                }
                setActiveTab('installed');
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                activeTab === 'installed'
                  ? 'bg-sky-600 text-white shadow-md shadow-sky-600/25'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              <Boxes className="w-4 h-4" />
              <span>Installed Apps</span>
              {isAuthenticated && (
                <span className="ml-1 text-[10px] px-1.5 py-0.2 rounded-full bg-slate-800/80">
                  {installed.length}
                </span>
              )}
            </button>
            <button
              onClick={() => {
                if (!isAuthenticated) {
                  setIsAuthModalOpen(true);
                  return;
                }
                setActiveTab('logs');
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                activeTab === 'logs'
                  ? 'bg-sky-600 text-white shadow-md shadow-sky-600/25'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>Activity & Logs</span>
            </button>
          </div>

          {activeTab === 'catalog' && (
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search extensions..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 transition-colors w-48 sm:w-64"
                />
              </div>

              <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800 text-[11px]">
                {['ALL', 'MESSAGING', 'TELEPHONY'].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                      selectedCategory === cat
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Content Tabs */}
        {activeTab === 'catalog' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredExtensions.map((ext) => {
              const inst = installed.find((i) => i.slug === ext.slug);
              return (
                <ExtensionCard
                  key={ext.id}
                  extension={ext}
                  installed={inst}
                  onInstall={(e) => {
                    if (!isAuthenticated) {
                      setIsAuthModalOpen(true);
                      return;
                    }
                    setActiveExtForInstall(e);
                  }}
                  onUninstall={handleUninstall}
                  onToggle={handleToggle}
                  onViewDetails={(e) => setDetailExt(e)}
                  onRequestLogin={() => setIsAuthModalOpen(true)}
                />
              );
            })}
          </div>
        )}

        {activeTab === 'installed' && (
          <div>
            {!isAuthenticated ? (
              <div className="text-center py-16 rounded-2xl bg-slate-900/40 border border-slate-800">
                <Lock className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <h3 className="text-sm font-semibold text-slate-300">Sign In Required</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Please sign in with your enterprise credentials to view installed extensions and manage credentials for your organization.
                </p>
                <button
                  onClick={() => setIsAuthModalOpen(true)}
                  className="mt-4 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white transition-colors"
                >
                  Sign In
                </button>
              </div>
            ) : installedExtensions.length === 0 ? (
              <div className="text-center py-16 rounded-2xl bg-slate-900/40 border border-slate-800">
                <Boxes className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <h3 className="text-sm font-semibold text-slate-300">No Extensions Installed</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Browse the App Catalog to install WhatsApp, Plivo, or Arattai with 1-click credential configuration.
                </p>
                <button
                  onClick={() => setActiveTab('catalog')}
                  className="mt-4 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white transition-colors"
                >
                  Explore Catalog
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {installedExtensions.map((ext) => {
                  const inst = installed.find((i) => i.slug === ext.slug);
                  return (
                    <ExtensionCard
                      key={ext.id}
                      extension={ext}
                      installed={inst}
                      onInstall={(e) => setActiveExtForInstall(e)}
                      onUninstall={handleUninstall}
                      onToggle={handleToggle}
                      onViewDetails={(e) => setDetailExt(e)}
                      onRequestLogin={() => setIsAuthModalOpen(true)}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'logs' && (
          <div>
            {!isAuthenticated ? (
              <div className="text-center py-16 rounded-2xl bg-slate-900/40 border border-slate-800">
                <Lock className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <h3 className="text-sm font-semibold text-slate-300">Sign In Required</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Please sign in to view confidential communication logs, audit trails, and webhook dispatches.
                </p>
                <button
                  onClick={() => setIsAuthModalOpen(true)}
                  className="mt-4 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white transition-colors"
                >
                  Sign In
                </button>
              </div>
            ) : (
              <ActivityLogsView logs={logs} isLoading={isLoadingLogs} onRefresh={fetchLogs} />
            )}
          </div>
        )}
      </main>

      {/* Configure / Install Modal */}
      <InstallModal
        extension={activeExtForInstall}
        onClose={() => setActiveExtForInstall(null)}
        onSuccess={() => {
          fetchInstalled();
          fetchStats();
          fetchLogs();
        }}
      />

      {/* Extension Deep-Dive Detail Modal */}
      <ExtensionDetailModal
        extension={detailExt}
        installed={installed.find((i) => i.slug === detailExt?.slug)}
        onClose={() => setDetailExt(null)}
        onOpenInstall={(ext) => {
          setDetailExt(null);
          setActiveExtForInstall(ext);
        }}
        onRequestLogin={() => {
          setDetailExt(null);
          setIsAuthModalOpen(true);
        }}
      />

      {/* In-House Authentication Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={() => {
          fetchInstalled();
          fetchStats();
          fetchLogs();
        }}
      />
    </div>
  );
}
