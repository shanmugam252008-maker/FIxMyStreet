import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LayoutDashboard, FileText, Users, Bell, AlertTriangle, CheckCircle2, Clock, ShieldAlert } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid } from 'recharts';
import api from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import { formatDate } from '../../utils/format';

const COLORS = ['#059669', '#0ea5e9', '#f59e0b', '#ef4444', '#8b5cf6', '#64748b', '#14b8a6', '#f97316'];

export default function AdminDashboardPage() {
  const socket = useSocket();
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [issues, setIssues] = useState([]);
  const [authorities, setAuthorities] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [escalations, setEscalations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState({ status: '', priority: '', search: '' });

  // Assign modal state
  const [assignModal, setAssignModal] = useState(null);
  const [selectedAuthorityId, setSelectedAuthorityId] = useState('');
  const [assignComment, setAssignComment] = useState('');

  const loadOverview = async () => {
    const [dashRes, analyticsRes] = await Promise.all([
      api.get('/admin/dashboard'),
      api.get('/admin/analytics'),
    ]);
    setStats(dashRes.data.stats);
    setIssues(dashRes.data.recentIssues || []);
    setAnalytics(analyticsRes.data.analytics || null);
  };

  const loadIssues = async () => {
    const params = new URLSearchParams();
    if (filter.status) params.set('status', filter.status);
    if (filter.priority) params.set('priority', filter.priority);
    if (filter.search) params.set('search', filter.search);
    params.set('limit', 50);
    const res = await api.get(`/admin/issues?${params.toString()}`);
    setIssues(res.data.issues || []);
  };

  const loadAuthorities = async () => {
    const res = await api.get('/authorities');
    setAuthorities(res.data.authorities || []);
  };

  const loadNotifications = async () => {
    const res = await api.get('/admin/notifications');
    setNotifications(res.data.notifications || []);
  };

  const loadEscalations = async () => {
    const res = await api.get('/escalations');
    setEscalations(res.data.escalations || []);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'overview') await loadOverview();
      if (tab === 'issues') await loadIssues();
      if (tab === 'authorities') await loadAuthorities();
      if (tab === 'notifications') await loadNotifications();
      if (tab === 'escalations') await loadEscalations();
    } catch (e) {
      const msg = e.response?.data?.message || 'Failed to load admin data';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [tab, filter.status, filter.priority, filter.search]); // eslint-disable-line

  useEffect(() => {
    load();
  }, [tab]); // eslint-disable-line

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

  const updateStatus = async (id, status) => {
    try {
      await api.patch(`/issues/${id}/status`, { status, comment: `Status changed to ${status} by admin.` });
      toast.success('Status updated');
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Update failed');
    }
  };

  const openAssignModal = async (issue) => {
    if (authorities.length === 0) {
      try {
        const res = await api.get('/authorities');
        setAuthorities(res.data.authorities || []);
        if (res.data.authorities?.[0]?._id) {
          setSelectedAuthorityId(res.data.authorities[0]._id);
        }
      } catch {
        // ignore
      }
    } else if (!selectedAuthorityId && authorities[0]?._id) {
      setSelectedAuthorityId(authorities[0]._id);
    }
    setAssignComment('');
    setAssignModal(issue);
  };

  const submitAssign = async (e) => {
    e.preventDefault();
    if (!assignModal || !selectedAuthorityId) return toast.error('Select an authority');
    try {
      await api.patch(`/admin/issues/${assignModal._id}/assign`, {
        authorityId: selectedAuthorityId,
        comment: assignComment.trim() || 'Assigned by admin.',
      });
      toast.success('Issue assigned');
      setAssignModal(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Assignment failed');
    }
  };

  const runEscalationCheck = async () => {
    try {
      const res = await api.post('/escalations/process');
      toast.success(`Scanned ${res.data.scanned} issues (${res.data.reminders + res.data.escalations + res.data.overdue} new escalations).`);
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to process escalations');
    }
  };

  const tabs = [
    { key: 'overview', label: 'Overview & Charts', icon: LayoutDashboard },
    { key: 'issues', label: 'All Complaints', icon: FileText },
    { key: 'authorities', label: 'Authorities', icon: Users },
    { key: 'escalations', label: 'Escalations', icon: ShieldAlert },
    { key: 'notifications', label: 'Notifications', icon: Bell },
  ];

  const byCategory = (analytics?.byCategory || []).map((x) => ({ name: x._id || 'Other', count: x.count }));
  const byStatus = (analytics?.byStatus || []).map((x) => ({ name: String(x._id || 'unknown').replace('_', ' '), count: x.count }));
  const deptPerformance = (analytics?.deptPerformance || []).map((x) => ({
    name: x._id || 'Unassigned',
    resolved: x.resolved || 0,
    pending: x.pending || 0,
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-700">Admin Dashboard</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">Platform operations</h1>
          <p className="mt-2 text-slate-600">Monitor complaints, view analytics charts, assign authorities, and manage escalations.</p>
        </div>
        <button type="button" onClick={runEscalationCheck} className="btn-secondary self-start">
          <ShieldAlert size={16} /> Run Escalation Check
        </button>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium border ${tab === t.key ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}
          >
            <t.icon size={16} /> {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>
      )}

      {loading ? (
        <div className="py-16 text-center text-slate-500">Loading...</div>
      ) : (
        <>
          {tab === 'overview' && (
            <div className="mt-8 space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard icon={FileText} label="Total Complaints" value={stats?.total || 0} tone="slate" />
                <StatCard icon={Clock} label="Pending" value={stats?.pending || 0} tone="amber" />
                <StatCard icon={AlertTriangle} label="Critical" value={stats?.critical || 0} tone="rose" />
                <StatCard icon={CheckCircle2} label="Resolved" value={stats?.resolved || 0} tone="brand" />
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="card p-5"><p className="text-sm text-slate-500">In Progress</p><p className="mt-1 text-2xl font-bold text-slate-900">{stats?.inProgress || 0}</p></div>
                <div className="card p-5"><p className="text-sm text-slate-500">Overdue (72h+)</p><p className="mt-1 text-2xl font-bold text-rose-700">{stats?.overdue || 0}</p></div>
                <div className="card p-5"><p className="text-sm text-slate-500">Avg Resolution (hrs)</p><p className="mt-1 text-2xl font-bold text-slate-900">{stats?.avgResolutionHours || 0}</p></div>
              </div>

              {/* Analytics Charts (empty-data safe) */}
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="card p-6">
                  <h2 className="text-lg font-semibold text-slate-900">Complaints by Category</h2>
                  <p className="text-sm text-slate-500">Distribution across issue types</p>
                  <div className="mt-4 h-72">
                    {byCategory.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={byCategory} layout="vertical" margin={{ left: 10, right: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                          <XAxis type="number" allowDecimals={false} />
                          <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 12 }} />
                          <Tooltip />
                          <Bar dataKey="count" fill="#059669" radius={[0, 6, 6, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-sm text-slate-500">No category data yet.</div>
                    )}
                  </div>
                </div>

                <div className="card p-6">
                  <h2 className="text-lg font-semibold text-slate-900">Status Breakdown</h2>
                  <p className="text-sm text-slate-500">Current workflow distribution</p>
                  <div className="mt-4 h-72">
                    {byStatus.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={byStatus}
                            dataKey="count"
                            nameKey="name"
                            outerRadius={95}
                            label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                          >
                            {byStatus.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-sm text-slate-500">No status data yet.</div>
                    )}
                  </div>
                </div>
              </div>

              <div className="card p-6">
                <h2 className="text-lg font-semibold text-slate-900">Department Performance</h2>
                <p className="text-sm text-slate-500">Resolved vs pending issues per department</p>
                <div className="mt-4 h-72">
                  {deptPerformance.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={deptPerformance}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="resolved" fill="#10b981" radius={[6, 6, 0, 0]} name="Resolved" />
                        <Bar dataKey="pending" fill="#f59e0b" radius={[6, 6, 0, 0]} name="Open" />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-sm text-slate-500">No department data yet.</div>
                  )}
                </div>
              </div>

              <div className="card overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-slate-900">Recent complaints</h2>
                  <button onClick={() => setTab('issues')} className="text-sm font-medium text-brand-700">View all</button>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-4 py-3 text-left font-medium">ID</th>
                        <th className="px-4 py-3 text-left font-medium">Title</th>
                        <th className="px-4 py-3 text-left font-medium">Category</th>
                        <th className="px-4 py-3 text-left font-medium">Priority</th>
                        <th className="px-4 py-3 text-left font-medium">Status</th>
                        <th className="px-4 py-3 text-left font-medium">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {issues.length === 0 ? (
                        <tr><td colSpan="6" className="px-4 py-8 text-center text-slate-500">No complaints yet.</td></tr>
                      ) : issues.map((issue) => (
                        <tr key={issue._id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 whitespace-nowrap"><Link to={`/complaints/${issue._id}`} className="text-brand-700 font-medium">{issue.complaintId}</Link></td>
                          <td className="px-4 py-3 min-w-[220px]"><div className="font-medium text-slate-900">{issue.title}</div><div className="text-xs text-slate-500">{issue.locality || issue.district}</div></td>
                          <td className="px-4 py-3 whitespace-nowrap text-slate-600">{issue.category}</td>
                          <td className="px-4 py-3"><PriorityBadge priority={issue.priority} /></td>
                          <td className="px-4 py-3"><StatusBadge status={issue.status} /></td>
                          <td className="px-4 py-3 whitespace-nowrap text-slate-500">{formatDate(issue.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'issues' && (
            <div className="mt-8 space-y-4">
              <div className="card p-4 flex flex-col gap-3 md:flex-row md:items-end">
                <div className="flex-1">
                  <label className="label">Search</label>
                  <input className="input" placeholder="Search by ID, title, locality..." value={filter.search} onChange={(e) => setFilter({ ...filter, search: e.target.value })} />
                </div>
                <div>
                  <label className="label">Status</label>
                  <select className="input" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}>
                    <option value="">All</option>
                    {['pending', 'under_review', 'assigned', 'in_progress', 'resolved', 'verified', 'rejected'].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Priority</label>
                  <select className="input" value={filter.priority} onChange={(e) => setFilter({ ...filter, priority: e.target.value })}>
                    <option value="">All</option>
                    {['Critical', 'High', 'Medium', 'Low'].map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <button onClick={load} className="btn-primary">Apply</button>
              </div>

              <div className="card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-4 py-3 text-left font-medium">Complaint</th>
                        <th className="px-4 py-3 text-left font-medium">Category</th>
                        <th className="px-4 py-3 text-left font-medium">Priority</th>
                        <th className="px-4 py-3 text-left font-medium">Status</th>
                        <th className="px-4 py-3 text-left font-medium">Authority</th>
                        <th className="px-4 py-3 text-left font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {issues.length === 0 ? (
                        <tr><td colSpan="6" className="px-4 py-8 text-center text-slate-500">No complaints match your filter.</td></tr>
                      ) : issues.map((issue) => (
                        <tr key={issue._id} className="hover:bg-slate-50 align-top">
                          <td className="px-4 py-3 min-w-[260px]">
                            <Link to={`/complaints/${issue._id}`} className="font-medium text-brand-700 hover:underline">{issue.complaintId}</Link>
                            <div className="text-slate-900 font-medium mt-0.5">{issue.title}</div>
                            <div className="text-xs text-slate-500 mt-1">{issue.locality || issue.district || 'No area'} • {formatDate(issue.createdAt)}</div>
                          </td>
                          <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{issue.category}</td>
                          <td className="px-4 py-3"><PriorityBadge priority={issue.priority} /></td>
                          <td className="px-4 py-3"><StatusBadge status={issue.status} /></td>
                          <td className="px-4 py-3 text-slate-600 min-w-[180px]">
                            {issue.assignedAuthority?.name || issue.assignedDepartment || <span className="text-amber-600">Unassigned</span>}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-2">
                              <button onClick={() => updateStatus(issue._id, 'under_review')} className="text-xs px-2 py-1 rounded border border-slate-200 hover:bg-slate-50">Review</button>
                              <button onClick={() => openAssignModal(issue)} className="text-xs px-2 py-1 rounded border border-slate-200 hover:bg-slate-50">Assign</button>
                              <button onClick={() => updateStatus(issue._id, 'in_progress')} className="text-xs px-2 py-1 rounded border border-slate-200 hover:bg-slate-50">In Progress</button>
                              <button onClick={() => updateStatus(issue._id, 'resolved')} className="text-xs px-2 py-1 rounded border border-emerald-200 text-emerald-700 hover:bg-emerald-50">Resolve</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'authorities' && (
            <div className="mt-8 card overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-lg font-semibold text-slate-900">Authority directory</h2>
                <p className="text-sm text-slate-500">Registered authorities used for complaint routing.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium">Name</th>
                      <th className="px-4 py-3 text-left font-medium">Department</th>
                      <th className="px-4 py-3 text-left font-medium">Type</th>
                      <th className="px-4 py-3 text-left font-medium">Area</th>
                      <th className="px-4 py-3 text-left font-medium">Verified</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {authorities.length === 0 ? (
                      <tr><td colSpan="5" className="px-4 py-8 text-center text-slate-500">No authorities found.</td></tr>
                    ) : authorities.map((a) => (
                      <tr key={a._id}>
                        <td className="px-4 py-3"><div className="font-medium text-slate-900">{a.name}</div><div className="text-xs text-slate-500">{a.designation}</div></td>
                        <td className="px-4 py-3 text-slate-600">{a.department}</td>
                        <td className="px-4 py-3 text-slate-600">{a.authorityType}</td>
                        <td className="px-4 py-3 text-slate-600">{[a.ward, a.district, a.state].filter(Boolean).join(', ')}</td>
                        <td className="px-4 py-3">{a.verified ? <span className="text-emerald-700 font-medium">Verified</span> : <span className="text-amber-700">Unverified</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'escalations' && (
            <div className="mt-8 card overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Escalation history</h2>
                  <p className="text-sm text-slate-500">Overdue complaints automatically flagged at 24h / 48h / 72h.</p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium">Complaint</th>
                      <th className="px-4 py-3 text-left font-medium">Level</th>
                      <th className="px-4 py-3 text-left font-medium">Reason</th>
                      <th className="px-4 py-3 text-left font-medium">Notification</th>
                      <th className="px-4 py-3 text-left font-medium">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {escalations.length === 0 ? (
                      <tr><td colSpan="5" className="px-4 py-8 text-center text-slate-500">No escalations recorded yet.</td></tr>
                    ) : escalations.map((e) => (
                      <tr key={e._id}>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          <Link to={`/complaints/${e.issueId}`} className="text-brand-700 hover:underline">{e.complaintId}</Link>
                        </td>
                        <td className="px-4 py-3"><span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">Level {e.escalationLevel}</span></td>
                        <td className="px-4 py-3 text-slate-600">{e.reason}</td>
                        <td className="px-4 py-3 text-slate-600">{e.notificationStatus}</td>
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatDate(e.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="mt-8 card overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-lg font-semibold text-slate-900">Notification logs</h2>
                <p className="text-sm text-slate-500">WhatsApp/dev notification delivery records.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium">Time</th>
                      <th className="px-4 py-3 text-left font-medium">Complaint</th>
                      <th className="px-4 py-3 text-left font-medium">Recipient</th>
                      <th className="px-4 py-3 text-left font-medium">Type</th>
                      <th className="px-4 py-3 text-left font-medium">Channel</th>
                      <th className="px-4 py-3 text-left font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <tr><td colSpan="6" className="px-4 py-8 text-center text-slate-500">No notifications yet.</td></tr>
                    ) : notifications.map((n) => (
                      <tr key={n._id}>
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatDate(n.createdAt)}</td>
                        <td className="px-4 py-3 text-slate-700">{n.complaintId || '-'}</td>
                        <td className="px-4 py-3 text-slate-600">{n.recipientType} • {n.recipient}</td>
                        <td className="px-4 py-3 text-slate-600">{n.messageType}</td>
                        <td className="px-4 py-3 text-slate-600">{n.channel}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${n.status === 'sent' || n.status === 'delivered' ? 'bg-emerald-50 text-emerald-700' : n.status === 'failed' ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-700'}`}>
                            {n.status}
                          </span>
                          {n.error && <div className="text-xs text-rose-600 mt-1 max-w-xs truncate">{n.error}</div>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {assignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="card w-full max-w-md p-6">
            <h3 className="text-lg font-semibold text-slate-900">Assign {assignModal.complaintId}</h3>
            <p className="mt-1 text-sm text-slate-600 line-clamp-1">{assignModal.title}</p>
            <form onSubmit={submitAssign} className="mt-4 space-y-4">
              <div>
                <label className="label">Select authority</label>
                <select className="input" value={selectedAuthorityId} onChange={(e) => setSelectedAuthorityId(e.target.value)} required>
                  <option value="">Choose an authority...</option>
                  {authorities.map((a) => (
                    <option key={a._id} value={a._id}>{a.name} — {a.department} ({a.district})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Assignment note (optional)</label>
                <input className="input" value={assignComment} onChange={(e) => setAssignComment(e.target.value)} placeholder="Instructions for authority..." />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setAssignModal(null)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary">Assign</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
