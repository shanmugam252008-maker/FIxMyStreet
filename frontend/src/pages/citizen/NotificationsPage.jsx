import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime } from '../../utils/format';

export default function NotificationsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        if (user?.role === 'admin') {
          const res = await api.get('/admin/notifications');
          setItems(res.data.notifications || []);
        } else {
          // No citizen-specific notifications endpoint; show empty state.
          setItems([]);
        }
      } catch (e) {
        setError(e.response?.data?.message || 'Failed to load notifications');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold text-slate-900">Notifications</h1>
      <p className="mt-2 text-slate-600">Updates and delivery logs.</p>
      <div className="card mt-6 overflow-hidden">
        {loading ? (
          <div className="p-8 text-slate-500">Loading...</div>
        ) : error ? (
          <div className="p-8 text-rose-700">{error}</div>
        ) : items.length === 0 ? (
          <div className="p-8 text-slate-500">No notifications to show yet.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((n) => (
              <div key={n._id} className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-medium text-slate-900">{n.messageType}</p>
                  <span className="text-xs text-slate-500">{formatDateTime(n.createdAt)}</span>
                </div>
                <p className="text-sm text-slate-600 mt-1">{n.complaintId || '—'} • {n.recipientType} • {n.channel} • {n.status}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
