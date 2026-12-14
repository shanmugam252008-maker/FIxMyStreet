import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Clock, Loader2, CheckCircle2, Plus, ArrowRight, MapPin } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';

export default function CitizenDashboard() {
  const { user } = useAuth();
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/issues/my-reports');
        setIssues(res.data.issues || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const total = issues.length;
  const pending = issues.filter(i => ['pending', 'under_review'].includes(i.status)).length;
  const inProgress = issues.filter(i => ['assigned', 'in_progress'].includes(i.status)).length;
  const resolved = issues.filter(i => ['resolved', 'verified'].includes(i.status)).length;
  const recent = issues.slice(0, 5);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-700">Citizen Dashboard</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">Welcome, {user?.name?.split(' ')[0]}</h1>
          <p className="mt-2 text-slate-600">Track your reports and see what’s happening in your community.</p>
        </div>
        <Link to="/report" className="btn-primary">
          <Plus size={18} /> Report an Issue
        </Link>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={FileText} label="Total Complaints" value={total} tone="slate" />
        <StatCard icon={Clock} label="Pending" value={pending} tone="amber" />
        <StatCard icon={Loader2} label="In Progress" value={inProgress} tone="blue" />
        <StatCard icon={CheckCircle2} label="Resolved" value={resolved} tone="brand" />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Recent complaints</h2>
              <p className="text-sm text-slate-500">Your latest submitted issues</p>
            </div>
            <Link to="/my-complaints" className="text-sm font-semibold text-brand-700 hover:text-brand-800 inline-flex items-center gap-1">
              View all <ArrowRight size={16} />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {loading ? (
              <div className="px-6 py-10 text-center text-slate-500">Loading your complaints...</div>
            ) : recent.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <p className="text-slate-700 font-medium">No complaints yet</p>
                <p className="mt-1 text-sm text-slate-500">Report your first civic issue to get started.</p>
                <Link to="/report" className="btn-primary mt-4">Report an Issue</Link>
              </div>
            ) : recent.map((issue) => (
              <Link key={issue._id} to={`/complaints/${issue._id}`} className="flex items-center justify-between gap-4 px-6 py-4 hover:bg-slate-50">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-slate-900 truncate">{issue.title}</p>
                    <StatusBadge status={issue.status} />
                  </div>
                  <p className="mt-1 text-sm text-slate-500 truncate">
                    {issue.complaintId} • {issue.category} • {issue.locality || issue.district || 'Location pending'}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs text-slate-500">{new Date(issue.createdAt).toLocaleDateString()}</p>
                  <p className="mt-1 text-xs font-medium text-slate-700">{issue.priority}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-slate-900">Quick actions</h2>
            <div className="mt-4 space-y-3">
              <Link to="/report" className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 hover:bg-slate-50">
                <div className="rounded-lg bg-brand-50 p-2 text-brand-700"><Plus size={18} /></div>
                <div>
                  <p className="text-sm font-medium text-slate-900">Report a new issue</p>
                  <p className="text-xs text-slate-500">Submit a complaint with photos</p>
                </div>
              </Link>
              <Link to="/explore" className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 hover:bg-slate-50">
                <div className="rounded-lg bg-blue-50 p-2 text-blue-700"><MapPin size={18} /></div>
                <div>
                  <p className="text-sm font-medium text-slate-900">Explore nearby complaints</p>
                  <p className="text-xs text-slate-500">See and support existing reports</p>
                </div>
              </Link>
            </div>
          </div>

          <div className="card p-6">
            <h2 className="text-lg font-semibold text-slate-900">Complaint status guide</h2>
            <div className="mt-4 space-y-3 text-sm">
              {[
                ['Pending', 'Complaint received and awaiting review.'],
                ['Assigned', 'Assigned to the responsible department.'],
                ['In Progress', 'Work has started on the issue.'],
                ['Resolved', 'Authority marked the issue as fixed.'],
              ].map(([s, d]) => (
                <div key={s} className="flex gap-3">
                  <div className="mt-1 h-2 w-2 rounded-full bg-brand-500 shrink-0" />
                  <div>
                    <p className="font-medium text-slate-800">{s}</p>
                    <p className="text-slate-500">{d}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
