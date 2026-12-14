import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid } from 'recharts';
import { CheckCircle2, Clock, AlertCircle, Timer, TrendingUp } from 'lucide-react';
import api from '../../services/api';
import StatCard from '../../components/common/StatCard';
import { formatDate } from '../../utils/format';

const COLORS = ['#059669', '#0ea5e9', '#f59e0b', '#ef4444', '#8b5cf6', '#64748b', '#14b8a6', '#f97316'];

export default function PublicDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/issues/stats/public');
        setData(res.data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const stats = data?.stats || {};
  const byCategory = (data?.byCategory || []).map((x) => ({ name: x._id || 'Other', count: x.count }));
  const byDistrict = (data?.byDistrict || []).map((x) => ({ name: x._id || 'Unknown', total: x.count, resolved: x.resolved }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <p className="text-sm font-medium text-brand-700">Public Accountability Dashboard</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">Community impact at a glance</h1>
        <p className="mt-2 text-slate-600">Transparent statistics calculated from real complaint records.</p>
      </div>

      {loading ? (
        <div className="py-16 text-center text-slate-500">Loading dashboard...</div>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard icon={TrendingUp} label="Total Complaints" value={stats.total || 0} tone="slate" />
            <StatCard icon={CheckCircle2} label="Resolved" value={stats.resolved || 0} tone="brand" />
            <StatCard icon={Clock} label="Pending" value={stats.pending || 0} tone="amber" />
            <StatCard icon={AlertCircle} label="In Progress" value={stats.inProgress || 0} tone="blue" />
            <StatCard icon={Timer} label="Avg Resolution (hrs)" value={stats.avgResolutionHours || 0} tone="slate" />
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="card p-6">
              <h2 className="text-lg font-semibold text-slate-900">Complaints by category</h2>
              <p className="text-sm text-slate-500">Most reported issue types</p>
              <div className="mt-6 h-80">
                {byCategory.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byCategory} layout="vertical" margin={{ left: 20, right: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} />
                      <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#059669" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <div className="h-full flex items-center justify-center text-slate-500">No data yet.</div>}
              </div>
            </div>

            <div className="card p-6">
              <h2 className="text-lg font-semibold text-slate-900">Category distribution</h2>
              <p className="text-sm text-slate-500">Share of complaints by type</p>
              <div className="mt-6 h-80">
                {byCategory.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={byCategory} dataKey="count" nameKey="name" outerRadius={110} label={({ name, percent }) => `${name.split(' ')[0]} ${(percent * 100).toFixed(0)}%`}>
                        {byCategory.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <div className="h-full flex items-center justify-center text-slate-500">No data yet.</div>}
              </div>
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="card p-6">
              <h2 className="text-lg font-semibold text-slate-900">Area-wise complaints</h2>
              <p className="text-sm text-slate-500">Top districts by report volume</p>
              <div className="mt-6 h-80">
                {byDistrict.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byDistrict}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="total" fill="#0f172a" radius={[6, 6, 0, 0]} name="Total" />
                      <Bar dataKey="resolved" fill="#10b981" radius={[6, 6, 0, 0]} name="Resolved" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <div className="h-full flex items-center justify-center text-slate-500">No district data yet.</div>}
              </div>
            </div>

            <div className="card p-6">
              <h2 className="text-lg font-semibold text-slate-900">Recent resolutions</h2>
              <p className="text-sm text-slate-500">Latest issues marked as resolved</p>
              <div className="mt-4 space-y-4">
                {(data?.recentResolved || []).length === 0 ? (
                  <p className="text-sm text-slate-500">No resolved complaints yet.</p>
                ) : (data.recentResolved || []).map((issue) => (
                  <div key={issue._id} className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                    <div>
                      <p className="font-medium text-slate-900">{issue.title}</p>
                      <p className="text-sm text-slate-500">{issue.locality || issue.district || 'Unknown area'} • {issue.category}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-medium text-emerald-700">Resolved</p>
                      <p className="text-xs text-slate-500">{formatDate(issue.resolvedAt)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
