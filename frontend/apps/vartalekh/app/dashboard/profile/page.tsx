"use client";
import { vartalekhFetch, buildLoginUrl } from '@/lib/api-client';
import { fetchMeResponse } from '@/lib/auth';
import { DashboardSkeleton } from '@/components/Skeleton';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DashboardSidebar from '@/components/DashboardSidebar';
import { User, Save, Loader2, Info, Mail, Shield } from 'lucide-react';

export default function ProfileSettings() {
  // name/email come from the central account (/api/v1/auth/me, read-only);
  // username/bio/role come from the vartalekh profile
  // (/api/v1/vartalekh/profile) and are the only editable fields.
  const [profile, setProfile] = useState<any>({
    name: '',
    email: '',
    username: '',
    bio: '',
    role: ''
  });
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const router = useRouter();

  useEffect(() => {

    const fetchData = async () => {
      try {
        const res = await fetchMeResponse();
        if (res.ok) {
          const data = await res.json() as any;
          setUser(data);
          setProfile({
            name: data.name || '',
            email: data.email || '',
            username: data.username || '',
            bio: data.bio || '',
            role: data.role
          });
        } else {
          router.push(buildLoginUrl(window.location.pathname));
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
      const res = await vartalekhFetch('/profile', {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          username: profile.username,
          bio: profile.bio
        })
      });

      if (res.ok) {
        setMessage('Profile updated successfully!');
        const merged: any = await res.json().catch(() => null);
        const savedProfile = merged?.profile || {};
        if (user) {
          setUser({ ...user, username: savedProfile.username ?? profile.username, bio: savedProfile.bio ?? profile.bio });
        }
        setProfile((prev: any) => ({
          ...prev,
          username: savedProfile.username ?? prev.username,
          bio: savedProfile.bio ?? prev.bio,
          role: savedProfile.role ?? prev.role,
        }));
      } else if (res.status === 409) {
        setMessage('यह username पहले से लिया जा चुका है। कृपया दूसरा username चुनें।');
      } else {
        const err = await res.json().catch(() => null) as any;
        setMessage(err?.error || 'Failed to update profile.');
      }
    } catch (e) {
      setMessage('An error occurred.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <DashboardSkeleton label="प्रोफ़ाइल लोड हो रही है…" />;

  return (
    <div className="min-h-screen bg-background text-foreground font-sans flex flex-col md:flex-row">
      <DashboardSidebar user={user} />

      <main className="flex-1 p-8 md:p-12 overflow-y-auto">
        <div className="max-w-4xl mx-auto">
          <div className="flex justify-between items-end mb-8 border-b border-line pb-4">
            <h2 className="text-3xl font-bold tracking-tight font-space flex items-center gap-3">
              <User size={32} className="text-purple-600" />
              Identity Management
            </h2>
            <p className="text-sm font-medium text-muted italic">Personal Access Configuration</p>
          </div>

          <form onSubmit={handleSave} className="space-y-8">
            <div className="bg-surface rounded-2xl p-8 shadow-sm border border-surface-2">
              <div className="flex items-center gap-6 mb-8">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-3xl font-black text-accent-contrast shadow-xl shadow-purple-200">
                  {profile.name?.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-xl font-bold text-foreground">{profile.name}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="px-3 py-1 bg-purple-100 text-purple-700 text-[10px] font-black uppercase tracking-widest rounded-full border border-purple-200">
                      {profile.role}
                    </span>
                    <span className="text-xs font-semibold text-muted flex items-center gap-1">
                      <Shield size={12} /> {profile.role} Access
                    </span>
                  </div>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold text-text-soft mb-2">Display Name</label>
                  <input
                    type="text"
                    required
                    readOnly
                    className="w-full px-4 py-3 rounded-xl border border-line bg-background focus:ring-2 focus:ring-purple-500 outline-none transition-all font-medium text-text-soft"
                    value={profile.name}
                    placeholder="Enter your name"
                  />
                  <p className="text-xs text-muted mt-1">केंद्रीय खाते से आता है — बदलने के लिए account.nasven.com पर जाएँ।</p>
                </div>
                <div>
                  <label className="block text-sm font-bold text-text-soft mb-2">Unique Handle (@username)</label>
                  <input
                    type="text"
                    required
                    readOnly={false}
                    className="w-full px-4 py-3 rounded-xl border border-line focus:ring-2 focus:ring-purple-500 outline-none transition-all font-medium"
                    value={profile.username}
                    onChange={(e) => setProfile({ ...profile, username: e.target.value.toLowerCase().replace(/\s+/g, '') })}
                    minLength={3}
                    maxLength={30}
                    placeholder="e.g. jules_architect"
                  />
                  <p className="text-xs text-muted mt-1">3–30 अक्षर, केवल छोटे अक्षर, अंक, _ और -।</p>
                </div>
                <div>
                  <label className="block text-sm font-bold text-text-soft mb-2">Contact Email</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" size={18} />
                    <input
                      type="email"
                      readOnly
                      className="w-full pl-12 pr-4 py-3 rounded-xl border border-line bg-background focus:ring-2 focus:ring-purple-500 outline-none transition-all font-medium text-text-soft"
                      value={profile.email}
                      placeholder="you@domain.com"
                    />
                  </div>
                  <p className="text-xs text-muted mt-1">केंद्रीय खाते से आता है — बदलने के लिए account.nasven.com पर जाएँ।</p>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-bold text-text-soft mb-2">Bio</label>
                  <textarea
                    rows={3}
                    className="w-full px-4 py-3 rounded-xl border border-line focus:ring-2 focus:ring-purple-500 outline-none transition-all font-medium text-text-soft"
                    value={profile.bio}
                    onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                    placeholder="अपने बारे में थोड़ा लिखें (लेखक परिचय में दिखेगा)"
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

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 px-10 py-4 bg-foreground text-accent-contrast rounded-2xl font-bold hover:bg-purple-600 transition-all shadow-lg hover:shadow-purple-200 disabled:opacity-50"
                >
                  {saving ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
                  Persist Changes
                </button>
              </div>
          </form>
        </div>
      </main>
    </div>
  );
}
