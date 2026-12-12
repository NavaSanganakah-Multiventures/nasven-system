"use client";
import { vartalekhFetch, buildLoginUrl } from '@/lib/api-client';
import { fetchMeResponse } from '@/lib/auth';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DashboardSidebar from '@/components/DashboardSidebar';
import { Menu, Plus, Trash2, Save, Loader2, Globe, ExternalLink } from 'lucide-react';

export default function NavigationManagement() {
  const [navItems, setNavItems] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newItem, setNewItem] = useState({ label: '', href: '', location: 'header' });
  const router = useRouter();

  const fetchNav = async () => {
    try {
      const res = await vartalekhFetch('/navigation');
      if (res.ok) {
        setNavItems(await res.json());
      }
    } catch (e) {
      // Silent catch in UI
    }
  };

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
        await fetchNav();
      } catch (e) {
        // Silent catch in UI
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [router]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const res = await vartalekhFetch('/navigation', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ ...newItem, position: navItems.length + 1 })
      });

      if (res.ok) {
        setNewItem({ label: '', href: '', location: 'header' });
        await fetchNav();
      }
    } catch (e) {
      // Silent catch in UI
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await vartalekhFetch(`/navigation/${id}`, {
        method: 'DELETE',
        headers: {}
      });
      if (res.ok) {
        await fetchNav();
      }
    } catch (e) {
      // Silent catch in UI
    }
  };

  if (loading) return <div className="min-h-screen bg-gray-50 flex items-center justify-center font-semibold text-gray-500">Accessing Junction Points...</div>;

  const headerItems = navItems.filter(i => i.location === 'header');
  const footerItems = navItems.filter(i => i.location === 'footer');

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans flex flex-col md:flex-row">
      <DashboardSidebar user={user} />

      <main className="flex-1 p-8 md:p-12 overflow-y-auto">
        <div className="max-w-5xl mx-auto">
          <div className="flex justify-between items-end mb-8 border-b border-gray-200 pb-4">
            <h2 className="text-3xl font-bold tracking-tight font-space flex items-center gap-3">
              <Menu size={32} className="text-purple-600" />
              Navigation Hub
            </h2>
            <p className="text-sm font-medium text-gray-500 italic">Route Mapping System</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Add New Item */}
            <div className="lg:col-span-1">
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 sticky top-12">
                <h3 className="font-bold text-lg mb-6 flex items-center gap-2">
                  <Plus size={20} className="text-purple-600" />
                  New Junction
                </h3>
                <form onSubmit={handleAdd} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Label</label>
                    <input
                      type="text"
                      required
                      className="w-full px-4 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-purple-500 outline-none text-sm font-medium"
                      value={newItem.label}
                      onChange={(e) => setNewItem({ ...newItem, label: e.target.value })}
                      placeholder="e.g. Services"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Destination (href)</label>
                    <input
                      type="text"
                      required
                      className="w-full px-4 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-purple-500 outline-none text-sm font-medium"
                      value={newItem.href}
                      onChange={(e) => setNewItem({ ...newItem, href: e.target.value })}
                      placeholder="/about or https://..."
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Location</label>
                    <select
                      className="w-full px-4 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-purple-500 outline-none text-sm font-medium bg-white"
                      value={newItem.location}
                      onChange={(e) => setNewItem({ ...newItem, location: e.target.value })}
                    >
                      <option value="header">Header Menu</option>
                      <option value="footer">Footer Links</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-3 bg-gray-900 text-white rounded-xl font-bold hover:bg-purple-600 transition-all flex items-center justify-center gap-2 disabled:opacity-50 mt-2"
                  >
                    {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                    Create Item
                  </button>
                </form>
              </div>
            </div>

            {/* List Items */}
            <div className="lg:col-span-2 space-y-8">
              {/* Header Junctions */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                <h3 className="font-bold text-lg mb-6 text-purple-600 flex items-center gap-2">
                  <Globe size={20} />
                  Header Junctions
                </h3>
                <div className="space-y-3">
                  {headerItems.map((item) => (
                    <NavItem key={item.id} item={item} onDelete={() => handleDelete(item.id)} />
                  ))}
                  {headerItems.length === 0 && <p className="text-gray-400 text-sm italic">No header items configured.</p>}
                </div>
              </div>

              {/* Footer Junctions */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                <h3 className="font-bold text-lg mb-6 text-blue-600 flex items-center gap-2">
                  <ExternalLink size={20} />
                  Footer Junctions
                </h3>
                <div className="space-y-3">
                  {footerItems.map((item) => (
                    <NavItem key={item.id} item={item} onDelete={() => handleDelete(item.id)} />
                  ))}
                  {footerItems.length === 0 && <p className="text-gray-400 text-sm italic">No footer items configured.</p>}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function NavItem({ item, onDelete }: any) {
  return (
    <div className="flex items-center justify-between p-4 border border-gray-100 rounded-xl hover:border-purple-200 group transition-all">
      <div className="flex items-center gap-4">
        <div className="p-2 bg-gray-50 rounded-lg group-hover:bg-purple-50 transition-colors">
          <Menu size={16} className="text-gray-400 group-hover:text-purple-500" />
        </div>
        <div>
          <p className="text-sm font-bold text-gray-800">{item.label}</p>
          <p className="text-xs font-medium text-gray-400 font-mono">{item.href}</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button onClick={onDelete} className="p-2 text-gray-400 hover:text-red-500 transition-colors">
          <Trash2 size={18} />
        </button>
      </div>
    </div>
  );
}
