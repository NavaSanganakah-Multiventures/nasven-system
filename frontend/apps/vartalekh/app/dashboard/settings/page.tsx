"use client";
import { vartalekhFetch, buildLoginUrl } from '@/lib/api-client';
import { fetchMeResponse } from '@/lib/auth';
import { DashboardSkeleton } from '@/components/Skeleton';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DashboardSidebar from '@/components/DashboardSidebar';
import { Settings, Save, Loader2, Globe, Mail, Share2, Info } from 'lucide-react';

const DEFAULT_SOCIAL_LINKS = { twitter: '', facebook: '', instagram: '', linkedin: '' };

export default function SiteSettings() {
  const [settings, setSettings] = useState<any>({
    site_title: '',
    site_description: '',
    site_logo: '',
    contact_email: '',
    social_links: DEFAULT_SOCIAL_LINKS
  });
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const router = useRouter();

  useEffect(() => {

    const fetchData = async () => {
      try {
        const userRes = await fetchMeResponse();
        if (userRes.ok) {
          const userData = await userRes.json() as any;
          setUser(userData);
          if (!userData.isSuperAdmin) {
            router.push('/dashboard/write');
            return;
          }
        } else {
          router.push(buildLoginUrl(window.location.pathname));
          return;
        }

        // Admin endpoint returns the full settings row; the public view
        // strips fields like id and must not gate form seeding.
        const settingsRes = await vartalekhFetch('/dashboard/settings');
        if (settingsRes.ok) {
          const data: any = await settingsRes.json().catch(() => null);
          if (data) {
            let socialLinks = { ...DEFAULT_SOCIAL_LINKS };
            if (typeof data.social_links === 'string' && data.social_links) {
              try { socialLinks = { ...DEFAULT_SOCIAL_LINKS, ...JSON.parse(data.social_links) }; } catch { /* keep defaults */ }
            } else if (data.social_links && typeof data.social_links === 'object') {
              socialLinks = { ...DEFAULT_SOCIAL_LINKS, ...data.social_links };
            }
            setSettings({
              site_title: data.site_title || '',
              site_description: data.site_description || '',
              site_logo: data.site_logo || '',
              contact_email: data.contact_email || '',
              social_links: socialLinks
            });
          }
        }
      } catch (e) {
        // Silent catch in UI
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [router]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');

    try {
      const res = await vartalekhFetch('/dashboard/settings', {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(settings)
      });

      if (res.ok) {
        setMessage('Settings updated successfully!');
      } else {
        const err: any = await res.json().catch(() => null);
        const errText = typeof err?.error === 'string' ? err.error : err?.error?.message;
        setMessage(errText || 'Failed to update settings.');
      }
    } catch (e) {
      setMessage('An error occurred.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <DashboardSkeleton label="सेटिंग्स लोड हो रही हैं…" />;

  return (
    <div className="min-h-screen bg-background text-foreground font-sans flex flex-col md:flex-row">
      <DashboardSidebar user={user} />

      <main className="flex-1 p-8 md:p-12 overflow-y-auto">
        <div className="max-w-4xl mx-auto">
          <div className="flex justify-between items-end mb-8 border-b border-line pb-4">
            <h2 className="text-3xl font-bold tracking-tight font-space flex items-center gap-3">
              <Settings size={32} className="text-purple-600" />
              Site Configuration
            </h2>
            <p className="text-sm font-medium text-muted italic">Global Environment Variables</p>
          </div>

          <form onSubmit={handleSave} className="space-y-8">
            {/* General Info */}
            <div className="bg-surface rounded-2xl p-8 shadow-sm border border-surface-2">
              <div className="flex items-center gap-2 mb-6 text-purple-600">
                <Globe size={20} />
                <h3 className="font-bold text-lg">General Information</h3>
              </div>
              
              <div className="grid grid-cols-1 gap-6">
                <div>
                  <label className="block text-sm font-bold text-text-soft mb-2">Platform Title</label>
                  <input
                    type="text"
                    className="w-full px-4 py-3 rounded-xl border border-line focus:ring-2 focus:ring-purple-500 outline-none transition-all font-medium"
                    value={settings.site_title}
                    onChange={(e) => setSettings({ ...settings, site_title: e.target.value })}
                    placeholder="e.g. VartaLekh"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-text-soft mb-2">Meta Description</label>
                  <textarea
                    rows={3}
                    className="w-full px-4 py-3 rounded-xl border border-line focus:ring-2 focus:ring-purple-500 outline-none transition-all font-medium"
                    value={settings.site_description}
                    onChange={(e) => setSettings({ ...settings, site_description: e.target.value })}
                    placeholder="Describe your site for search engines..."
                  />
                </div>
              </div>
            </div>

            {/* Contact & Social */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-surface rounded-2xl p-8 shadow-sm border border-surface-2">
                <div className="flex items-center gap-2 mb-6 text-blue-600">
                  <Mail size={20} />
                  <h3 className="font-bold text-lg">Support Channel</h3>
                </div>
                <div>
                  <label className="block text-sm font-bold text-text-soft mb-2">Official Email</label>
                  <input
                    type="email"
                    className="w-full px-4 py-3 rounded-xl border border-line focus:ring-2 focus:ring-blue-500 outline-none transition-all font-medium"
                    value={settings.contact_email}
                    onChange={(e) => setSettings({ ...settings, contact_email: e.target.value })}
                    placeholder="admin@vartalekh.in"
                  />
                </div>
              </div>

              <div className="bg-surface rounded-2xl p-8 shadow-sm border border-surface-2">
                <div className="flex items-center gap-2 mb-6 text-green-600">
                  <Share2 size={20} />
                  <h3 className="font-bold text-lg">Social Integration</h3>
                </div>
                <div className="space-y-4">
                  <input
                    type="text"
                    className="w-full px-4 py-2 rounded-lg border border-surface-2 focus:ring-2 focus:ring-green-500 outline-none text-sm font-medium"
                    placeholder="Twitter URL"
                    value={settings.social_links.twitter}
                    onChange={(e) => setSettings({ ...settings, social_links: { ...settings.social_links, twitter: e.target.value } })}
                  />
                  <input
                    type="text"
                    className="w-full px-4 py-2 rounded-lg border border-surface-2 focus:ring-2 focus:ring-green-500 outline-none text-sm font-medium"
                    placeholder="Facebook URL"
                    value={settings.social_links.facebook}
                    onChange={(e) => setSettings({ ...settings, social_links: { ...settings.social_links, facebook: e.target.value } })}
                  />
                  <input
                    type="text"
                    className="w-full px-4 py-2 rounded-lg border border-surface-2 focus:ring-2 focus:ring-green-500 outline-none text-sm font-medium"
                    placeholder="Instagram URL"
                    value={settings.social_links.instagram || ''}
                    onChange={(e) => setSettings({ ...settings, social_links: { ...settings.social_links, instagram: e.target.value } })}
                  />
                </div>
              </div>
            </div>

            {message && (
              <div className={`p-4 rounded-xl flex items-center gap-3 font-semibold ${message.includes('success') ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                <Info size={18} />
                {message}
              </div>
            )}

            <div className="flex justify-end pt-4">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 px-8 py-4 bg-foreground text-accent-contrast rounded-2xl font-bold hover:bg-purple-600 transition-all shadow-lg hover:shadow-purple-200 disabled:opacity-50"
              >
                {saving ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
                Deploy Changes
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
