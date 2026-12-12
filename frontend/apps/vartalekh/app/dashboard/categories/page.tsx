"use client";
import { vartalekhFetch, buildLoginUrl } from '@/lib/api-client';
import { fetchMeResponse } from '@/lib/auth';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DashboardSidebar from '@/components/DashboardSidebar';
import { Tag, Plus } from 'lucide-react';

export default function ManageCategories() {
  const [categories, setCategories] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [message, setMessage] = useState('');
  const router = useRouter();

  const fetchCategories = async () => {
    try {
      const res = await vartalekhFetch('/categories');
      if (res.ok) {
        const data = await res.json() as any[];
        setCategories(data);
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
        await fetchCategories();
      } catch (e) {
        // Silent catch in UI
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [router]);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('Processing...');
    
    try {
      const res = await vartalekhFetch('/dashboard/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ name, slug })
      });
      
      if (res.ok) {
        setMessage('Category added successfully!');
        setName('');
        setSlug('');
        fetchCategories();
      } else {
        const err = await res.json() as any;
        setMessage(err.error || 'Failed to add category.');
      }
    } catch (e) {
      setMessage('An error occurred.');
    }
  };

  if (loading) return <div className="min-h-screen bg-gray-50 flex items-center justify-center font-semibold text-gray-500">Initializing Workspace...</div>;

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans selection:bg-purple-200 flex flex-col md:flex-row">
      <DashboardSidebar user={user} />

      <main className="flex-1 p-8 md:p-12 overflow-y-auto">
        <div className="max-w-4xl mx-auto">
          <div className="flex justify-between items-end mb-8 border-b border-gray-200 pb-4">
            <h2 className="text-3xl font-bold tracking-tight font-space flex items-center gap-3">
              <Tag size={32} className="text-purple-600" />
              Taxonomy Management
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Add Category Form */}
            <div className="bg-white rounded-2xl border border-gray-100 p-8 shadow-sm h-fit">
              <h3 className="text-lg font-bold mb-6 border-b border-gray-100 pb-3">New Category</h3>
              <form onSubmit={handleAddCategory} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-gray-700">Category Name</label>
                  <input 
                    required 
                    type="text" 
                    value={name} 
                    onChange={e => {
                      setName(e.target.value);
                      if (!slug) setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
                    }} 
                    className="w-full bg-white border border-gray-300 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors font-medium sm:text-sm"
                    placeholder="e.g. Technology"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-gray-700">URL Slug</label>
                  <input 
                    required 
                    type="text" 
                    value={slug} 
                    onChange={e => setSlug(e.target.value)} 
                    className="w-full bg-gray-50 border border-gray-300 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors font-mono text-sm"
                    placeholder="tech-news"
                  />
                </div>
                <button 
                  type="submit" 
                  className="w-full flex items-center justify-center gap-2 bg-gray-900 text-white py-3 px-4 rounded-xl hover:bg-purple-600 font-bold text-sm transition-colors shadow-sm hover:shadow-md"
                >
                  <Plus size={18} />
                  Add Category
                </button>
              </form>
              {message && (
                <div className={`mt-6 p-4 rounded-xl text-sm font-medium border ${message.includes('Error') ? 'bg-red-50 text-red-800 border-red-200' : 'bg-green-50 text-green-800 border-green-200'}`}>
                  {message}
                </div>
              )}
            </div>

            {/* Categories List */}
            <div className="bg-white rounded-2xl border border-gray-100 p-8 shadow-sm">
              <h3 className="text-lg font-bold mb-6 border-b border-gray-100 pb-3">Active Categories</h3>
              <div className="space-y-3">
                {categories.map(cat => (
                  <div key={cat.id} className="flex justify-between items-center p-4 border border-gray-100 rounded-xl hover:bg-gray-50 transition-colors">
                    <div>
                      <p className="font-semibold text-gray-900">{cat.name}</p>
                      <p className="text-xs font-mono text-gray-500 mt-0.5">/{cat.slug}</p>
                    </div>
                  </div>
                ))}
                {categories.length === 0 && (
                  <p className="text-center py-8 text-gray-500 font-medium text-sm">No categories found.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
