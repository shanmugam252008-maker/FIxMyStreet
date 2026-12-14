import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import { formatDate, getImageUrl } from '../../utils/format';
import { MapPin, Plus } from 'lucide-react';

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'rejected', label: 'Rejected' },
];

export default function MyComplaintsPage() {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('all');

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

  const filtered = tab === 'all' ? issues : issues.filter((i) => i.status === tab);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-700">My Complaints</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">Track your reports</h1>
          <p className="mt-2 text-slate-600">View the status and history of complaints you’ve submitted.</p>
        </div>
        <Link to="/report" className="btn-primary"><Plus size={18} /> New Complaint</Link>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`rounded-full px-4 py-2 text-sm font-medium border ${tab === t.key ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="card p-10 text-center text-slate-500">Loading your complaints...</div>
        ) : filtered.length === 0 ? (
          <div className="card p-10 text-center">
            <p className="font-semibold text-slate-900">No complaints in this view</p>
            <p className="mt-2 text-sm text-slate-500">When you submit complaints, they will appear here.</p>
          </div>
        ) : filtered.map((issue) => (
          <Link key={issue._id} to={`/complaints/${issue._id}`} className="card p-5 flex flex-col sm:flex-row gap-4 hover:shadow-md transition">
            <div className="h-28 w-full sm:w-40 rounded-xl bg-slate-100 overflow-hidden shrink-0">
              {issue.images?.[0]?.url ? (
                <img src={getImageUrl(issue.images[0].url)} alt={issue.title} className="h-full w-full object-cover" />
              ) : (
                <div className="h-full w-full flex items-center justify-center text-slate-400"><MapPin size={24} /></div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-500">{issue.complaintId}</span>
                <StatusBadge status={issue.status} />
                <PriorityBadge priority={issue.priority} />
              </div>
              <h3 className="mt-2 text-lg font-semibold text-slate-900 truncate">{issue.title}</h3>
              <p className="mt-1 text-sm text-slate-600 line-clamp-2">{issue.description}</p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>{issue.category}</span>
                <span>{issue.locality || issue.district || 'Location not specified'}</span>
                <span>Reported {formatDate(issue.createdAt)}</span>
                <span>{issue.upvoteCount || 0} upvotes</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
