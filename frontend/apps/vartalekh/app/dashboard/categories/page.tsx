"use client";
import { vartalekhFetch, buildLoginUrl } from '@/lib/api-client';
import { fetchMeResponse } from '@/lib/auth';
import { DashboardSkeleton } from '@/components/Skeleton';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DashboardSidebar from '@/components/DashboardSidebar';
import { Tag, Plus, Pencil, Trash2 } from 'lucide-react';

export default function ManageCategories() {
  const [categories, setCategories] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [messageIsError, setMessageIsError] = useState(false);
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

  const resetForm = () => {
    setName('');
    setSlug('');
    setEditingId(null);
  };

  const handleEditCategory = (cat: any) => {
    setEditingId(cat.id);
    setName(cat.name || '');
    setSlug(cat.slug || '');
    setMessage('');
    setMessageIsError(false);
  };

  // Create (POST /dashboard/categories) or edit (PUT /dashboard/categories/:id)
  // — both are superadmin routes in the vartalekh module.
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('Processing...');
    setMessageIsError(false);

    try {
      const res = await vartalekhFetch(
        editingId ? `/dashboard/categories/${editingId}` : '/dashboard/categories',
        {
          method: editingId ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ name, slug })
        }
      );

      if (res.ok) {
        setMessage(editingId ? 'Category updated successfully!' : 'Category added successfully!');
        resetForm();
        fetchCategories();
      } else {
        const err = await res.json().catch(() => null) as any;
        const errText = typeof err?.error === 'string' ? err.error : err?.error?.message;
        setMessage(errText || (editingId ? 'Failed to update category.' : 'Failed to add category.'));
        setMessageIsError(true);
      }
    } catch (e) {
      setMessage('An error occurred.');
      setMessageIsError(true);
    }
  };

  const handleDeleteCategory = async (cat: any) => {
    if (!window.confirm(`“${cat.name}” श्रेणी हटाएँ?`)) return;
    setMessage('');
    try {
      const res = await vartalekhFetch(`/dashboard/categories/${cat.id}`, {
        method: 'DELETE',
        headers: {}
      });
      if (res.ok) {
        setMessage('Category deleted successfully!');
        setMessageIsError(false);
        if (editingId === cat.id) resetForm();
        fetchCategories();
      } else {
        const err = await res.json().catch(() => null) as any;
        const errText = typeof err?.error === 'string' ? err.error : err?.error?.message;
        setMessage(errText || 'Failed to delete category.');
        setMessageIsError(true);
      }
    } catch (e) {
      setMessage('An error occurred.');
      setMessageIsError(true);
    }
  };

  if (loading) return <DashboardSkeleton label="श्रेणियाँ लोड हो रही हैं…" />;

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-purple-200 flex flex-col md:flex-row">
      <DashboardSidebar user={user} />

      <main className="flex-1 p-8 md:p-12 overflow-y-auto">
        <div className="max-w-4xl mx-auto">
          <div className="flex justify-between items-end mb-8 border-b border-line pb-4">
            <h2 className="text-3xl font-bold tracking-tight font-space flex items-center gap-3">
              <Tag size={32} className="text-purple-600" />
              Taxonomy Management
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Add Category Form */}
            <div className="bg-surface rounded-2xl border border-surface-2 p-8 shadow-sm h-fit">
              <h3 className="text-lg font-bold mb-6 border-b border-surface-2 pb-3">{editingId ? 'Edit Category' : 'New Category'}</h3>
              <form onSubmit={handleAddCategory} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-text-soft">Category Name</label>
                  <input 
                    required 
                    type="text" 
                    value={name} 
                    onChange={e => {
                      setName(e.target.value);
                      if (!slug) setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
                    }} 
                    className="w-full bg-surface border border-line-strong rounded-xl px-4 py-3 text-foreground focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors font-medium sm:text-sm"
                    placeholder="e.g. Technology"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-text-soft">URL Slug</label>
                  <input 
                    required 
                    type="text" 
                    value={slug} 
                    onChange={e => setSlug(e.target.value)} 
                    className="w-full bg-background border border-line-strong rounded-xl px-4 py-3 text-foreground focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors font-mono text-sm"
                    placeholder="tech-news"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 bg-foreground text-accent-contrast py-3 px-4 rounded-xl hover:bg-purple-600 font-bold text-sm transition-colors shadow-sm hover:shadow-md"
                >
                  <Plus size={18} />
                  {editingId ? 'Update Category' : 'Add Category'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => { resetForm(); setMessage(''); }}
                    className="w-full py-2.5 px-4 rounded-xl border border-line text-sm font-bold text-text-soft hover:bg-background transition-colors"
                  >
                    Cancel edit
                  </button>
                )}
              </form>
              {message && (
                <div className={`mt-6 p-4 rounded-xl text-sm font-medium border ${messageIsError ? 'bg-red-50 text-red-800 border-red-200' : 'bg-green-50 text-green-800 border-green-200'}`}>
                  {message}
                </div>
              )}
            </div>

            {/* Categories List */}
            <div className="bg-surface rounded-2xl border border-surface-2 p-8 shadow-sm">
              <h3 className="text-lg font-bold mb-6 border-b border-surface-2 pb-3">Active Categories</h3>
              <div className="space-y-3">
                {categories.map(cat => (
                  <div key={cat.id} className="flex justify-between items-center p-4 border border-surface-2 rounded-xl hover:bg-background transition-colors">
                    <div>
                      <p className="font-semibold text-foreground">{cat.name}</p>
                      <p className="text-xs font-mono text-muted mt-0.5">/{cat.slug}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditCategory(cat)}
                        className="p-2 text-muted hover:text-purple-600 hover:bg-purple-50 rounded-xl transition-all"
                        title="Edit category"
                        aria-label={`Edit ${cat.name}`}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat)}
                        className="p-2 text-muted hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                        title="Delete category"
                        aria-label={`Delete ${cat.name}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
                {categories.length === 0 && (
                  <p className="text-center py-8 text-muted font-medium text-sm">No categories found.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
