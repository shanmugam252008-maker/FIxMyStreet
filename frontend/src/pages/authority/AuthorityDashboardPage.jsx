import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ClipboardList, Clock, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import api from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import { formatDate } from '../../utils/format';

export default function AuthorityDashboardPage() {
  const socket = useSocket();
  const [data, setData] = useState({ stats: {}, issues: [], byStatus: [], note: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal state for status update
  const [activeIssue, setActiveIssue] = useState(null);
  const [targetStatus, setTargetStatus] = useState('in_progress');
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/authorities/dashboard/me');
      setData(res.data);
    } catch (e) {
      const msg = e.response?.data?.message || 'Failed to load authority dashboard';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket) return;
    const onLive = () => load();
    socket.on('issue-created', onLive);
    socket.on('status-updated', onLive);
    socket.on('escalated', onLive);
    return () => {
      socket.off('issue-created', onLive);
      socket.off('status-updated', onLive);
      socket.off('escalated', onLive);
    };
  }, [socket, load]);

  const openUpdateModal = (issue, status) => {
    setActiveIssue(issue);
    setTargetStatus(status);
    setComment('');
  };

  const submitStatusUpdate = async (e) => {
    e.preventDefault();
    if (!activeIssue) return;
    setSaving(true);
    try {
      await api.patch(`/issues/${activeIssue._id}/status`, {
        status: targetStatus,
        comment: comment.trim() || `Status updated to ${targetStatus}.`,
        resolutionNote: targetStatus === 'resolved' ? comment.trim() : undefined,
      });
      toast.success('Status updated');
      setActiveIssue(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  const stats = data.stats || {};
  const chartData = (data.byStatus || []).map((x) => ({
    name: String(x._id || 'unknown').replace('_', ' '),
    count: x.count || 0,
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <p className="text-sm font-medium text-brand-700">Authority Dashboard</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">Assigned complaints</h1>
        <p className="mt-2 text-slate-600">Review and update complaints assigned to your department.</p>
      </div>

      {data.note && (
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {data.note}
        </div>
      )}

      {error && (
        <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard icon={ClipboardList} label="Total Assigned" value={stats.total || 0} tone="slate" />
        <StatCard icon={Clock} label="Pending" value={stats.pending || 0} tone="amber" />
        <StatCard icon={Loader2} label="In Progress" value={stats.inProgress || 0} tone="blue" />
        <StatCard icon={CheckCircle2} label="Resolved" value={stats.resolved || 0} tone="brand" />
        <StatCard icon={AlertTriangle} label="Overdue" value={stats.overdue || 0} tone="rose" />
      </div>

      <div className="mt-8 card p-6">
        <h2 className="text-lg font-semibold text-slate-900">Workload by Status</h2>
        <p className="text-sm text-slate-500">Snapshot of complaints in your queue</p>
        <div className="mt-4 h-64">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#059669" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-sm text-slate-500">No complaint data to chart yet.</div>
          )}
        </div>
      </div>

      <div className="mt-8 card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">Complaint queue</h2>
        </div>
        {loading ? (
          <div className="p-10 text-center text-slate-500">Loading...</div>
        ) : (data.issues || []).length === 0 ? (
          <div className="p-10 text-center text-slate-500">No complaints assigned yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Complaint</th>
                  <th className="px-4 py-3 text-left font-medium">Category</th>
                  <th className="px-4 py-3 text-left font-medium">Priority</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-left font-medium">Reported</th>
                  <th className="px-4 py-3 text-left font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.issues.map((issue) => (
                  <tr key={issue._id} className="hover:bg-slate-50 align-top">
                    <td className="px-4 py-3 min-w-[260px]">
                      <Link to={`/complaints/${issue._id}`} className="font-medium text-brand-700 hover:underline">{issue.complaintId}</Link>
                      <div className="font-medium text-slate-900 mt-0.5">{issue.title}</div>
                      <div className="text-xs text-slate-500 mt-1">{issue.locality || issue.district || 'No area'}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{issue.category}</td>
                    <td className="px-4 py-3"><PriorityBadge priority={issue.priority} /></td>
                    <td className="px-4 py-3"><StatusBadge status={issue.status} /></td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatDate(issue.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button onClick={() => openUpdateModal(issue, 'under_review')} className="text-xs px-2 py-1 rounded border border-slate-200 hover:bg-slate-50">Acknowledge</button>
                        <button onClick={() => openUpdateModal(issue, 'in_progress')} className="text-xs px-2 py-1 rounded border border-slate-200 hover:bg-slate-50">Start Work</button>
                        <button onClick={() => openUpdateModal(issue, 'resolved')} className="text-xs px-2 py-1 rounded border border-emerald-200 text-emerald-700 hover:bg-emerald-50">Mark Resolved</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {activeIssue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="card w-full max-w-md p-6">
            <h3 className="text-lg font-semibold text-slate-900">
              Update {activeIssue.complaintId} → {targetStatus.replace('_', ' ')}
            </h3>
            <p className="mt-1 text-sm text-slate-600 line-clamp-1">{activeIssue.title}</p>
            <form onSubmit={submitStatusUpdate} className="mt-4 space-y-4">
              <div>
                <label className="label">Comment / work note</label>
                <textarea
                  className="input min-h-[90px]"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Add an update for the citizen..."
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setActiveIssue(null)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Update Status'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
