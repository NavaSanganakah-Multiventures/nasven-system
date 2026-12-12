"use client";
import { vartalekhFetch, buildLoginUrl } from '@/lib/api-client';
import { fetchMeResponse } from '@/lib/auth';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DashboardSidebar from '@/components/DashboardSidebar';
import { Users, Mail, Settings } from 'lucide-react';

export default function ManageUsers() {
  const [users, setUsers] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const router = useRouter();

  const fetchUsers = async () => {
    try {
      const res = await vartalekhFetch('/dashboard/users', {
        headers: {}
      });
      if (res.ok) {
        setUsers(await res.json());
      }
    } catch (e) {
      // Silent catch in UI
    }
  };

  const handleRoleChange = async (userId: string, newRole: string) => {
    try {
      const res = await vartalekhFetch(`/dashboard/users/${userId}/role`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ role: newRole })
      });
      if (res.ok) {
        setMessage('Role updated successfully!');
        fetchUsers();
      } else {
        const err: any = await res.json().catch(() => null);
        const errText = typeof err?.error === 'string' ? err.error : err?.error?.message;
        alert(errText || 'Failed to update role');
        fetchUsers();
      }
    } catch (e) {
      setMessage('Failed to update role.');
    }
  };

  const handleUpdateUser = async (userId: string, name: string, email: string, username: string) => {
    // Send only filled fields; backend requires at least one field.
    const body: Record<string, string> = {};
    if (name.trim()) body.name = name.trim();
    if (email.trim()) body.email = email.trim();
    if (username.trim()) body.username = username.trim();
    if (!Object.keys(body).length) {
      setMessage('बदलने के लिए कम से कम एक फ़ील्ड भरें।');
      return;
    }
    try {
      const res = await vartalekhFetch(`/dashboard/users/${userId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      if (res.ok) {
        setMessage('User updated successfully!');
        fetchUsers();
      } else {
        const err: any = await res.json().catch(() => null);
        const errText = typeof err?.error === 'string' ? err.error : err?.error?.message;
        setMessage(errText || 'Failed to update user identity');
      }
    } catch (e) {
      setMessage('Failed to update user identity.');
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
        await fetchUsers();
      } catch (e) {
        // Silent catch in UI
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [router]);

  if (loading) return <div className="min-h-screen bg-gray-50 flex items-center justify-center font-semibold text-gray-500">Initializing Workspace...</div>;

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans selection:bg-purple-200 flex flex-col md:flex-row">
      <DashboardSidebar user={user} />

      <main className="flex-1 p-8 md:p-12 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          <div className="flex justify-between items-end mb-8 border-b border-gray-200 pb-4">
            <h2 className="text-3xl font-bold tracking-tight font-space flex items-center gap-3">
              <Users size={32} className="text-purple-600" />
              Access Control
            </h2>
          </div>

          {message && (
            <div className={`mb-6 p-4 rounded-xl border text-sm font-medium ${message.includes('successfully') ? 'bg-green-50 text-green-800 border-green-200' : 'bg-red-50 text-red-800 border-red-200'}`}>
              <p>{message}</p>
            </div>
          )}

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <th className="py-4 px-6 font-semibold text-gray-600 text-xs uppercase tracking-wider">Identity</th>
                    <th className="py-4 px-6 font-semibold text-gray-600 text-xs uppercase tracking-wider">Role</th>
                    <th className="py-4 px-6 font-semibold text-gray-600 text-xs uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-purple-100 text-purple-700 rounded-full flex items-center justify-center font-bold text-sm">
                            {u.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-gray-900 text-sm">{u.name}</p>
                            <p className="text-[10px] font-bold text-purple-600">@{u.username || 'no-handle'}</p>
                            <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                              <Mail size={12} /> {u.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <select
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          disabled={u.id === user?.id}
                          className={`px-3 py-1 rounded-full text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer ${
                            u.role === 'Admin' ? 'bg-purple-100 text-purple-700' :
                            'bg-gray-100 text-gray-700'
                          }`}
                        >
                          <option value="Admin">Admin</option>
                          <option value="Editor">Editor (संपादक)</option>
                          <option value="Author">Author (लेखक)</option>
                          <option value="Artist">Artist (कलाकार)</option>
                          <option value="Subscriber">Subscriber (सदस्य)</option>
                        </select>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <button 
                          onClick={() => {
                            const newName = prompt('Update Name:', u.name);
                            const newUsername = prompt('Update Username (no spaces):', u.username || '');
                            const newEmail = prompt('Update Email:', u.email);
                            if (newName !== null && newEmail !== null && newUsername !== null) {
                              handleUpdateUser(u.id, newName, newEmail, newUsername);
                            }
                          }}
                          className="p-2 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-xl transition-all"
                          title="Edit User Details"
                        >
                          <Settings size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && (
                    <tr>
                      <td colSpan={3} className="py-12 text-center text-gray-500 font-medium">
                        No users found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
