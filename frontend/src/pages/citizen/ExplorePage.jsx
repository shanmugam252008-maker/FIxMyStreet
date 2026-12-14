import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, MapPin, ThumbsUp, Filter, LayoutGrid, Map as MapIcon } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import '../../utils/leafletIcon';
import api from '../../services/api';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import { getImageUrl, formatDate } from '../../utils/format';

const CATEGORIES = ['', 'Roads and Potholes', 'Garbage and Waste', 'Streetlights', 'Water Supply', 'Drainage', 'Public Infrastructure', 'Trees and Environment', 'Other'];
const STATUSES = ['', 'pending', 'under_review', 'assigned', 'in_progress', 'resolved', 'verified', 'rejected'];
const PRIORITIES = ['', 'Critical', 'High', 'Medium', 'Low'];

export default function ExplorePage() {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view, setView] = useState('grid');
  const [filters, setFilters] = useState({ search: '', category: '', status: '', priority: '', district: '', sort: 'newest' });
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });

  const load = useCallback(async (targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params.set(k, v);
      });
      params.set('page', targetPage);
      params.set('limit', 12);
      const res = await api.get(`/issues?${params.toString()}`);
      setIssues(res.data.issues || []);
      setPagination(res.data.pagination || { total: 0, pages: 1 });
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to load complaints');
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    load(page);
  }, [page, filters.category, filters.status, filters.priority, filters.sort]); // eslint-disable-line

  const onSubmit = (e) => {
    e.preventDefault();
    if (page !== 1) setPage(1);
    else load(1);
  };

  const resetFilters = () => {
    setFilters({ search: '', category: '', status: '', priority: '', district: '', sort: 'newest' });
    setPage(1);
  };

  const mapIssues = useMemo(
    () => issues.filter((i) => Array.isArray(i.location?.coordinates) && i.location.coordinates.length === 2),
    [issues]
  );

  const mapCenter = useMemo(() => {
    if (mapIssues.length > 0) {
      const [lng, lat] = mapIssues[0].location.coordinates;
      return [lat, lng];
    }
    return [8.7139, 77.7567];
  }, [mapIssues]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-700">Explore Complaints</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">Public complaints feed</h1>
          <p className="mt-2 text-slate-600">Browse reported issues, check their status, and support complaints that matter.</p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 self-start">
          <button
            type="button"
            onClick={() => setView('grid')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${view === 'grid' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'}`}
          >
            <LayoutGrid size={15} /> List
          </button>
          <button
            type="button"
            onClick={() => setView('map')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${view === 'map' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'}`}
          >
            <MapIcon size={15} /> Map
          </button>
        </div>
      </div>

      <form onSubmit={onSubmit} className="card mt-8 p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-6">
          <div className="md:col-span-2">
            <label className="label">Search</label>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className="input !pl-9"
                placeholder="Search by title, ID, locality..."
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">Category</label>
            <select
              className="input"
              value={filters.category}
              onChange={(e) => {
                setPage(1);
                setFilters({ ...filters, category: e.target.value });
              }}
            >
              {CATEGORIES.map((c) => <option key={c} value={c}>{c || 'All categories'}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Status</label>
            <select
              className="input"
              value={filters.status}
              onChange={(e) => {
                setPage(1);
                setFilters({ ...filters, status: e.target.value });
              }}
            >
              {STATUSES.map((s) => <option key={s} value={s}>{s ? s.replace('_', ' ') : 'All statuses'}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Priority</label>
            <select
              className="input"
              value={filters.priority}
              onChange={(e) => {
                setPage(1);
                setFilters({ ...filters, priority: e.target.value });
              }}
            >
              {PRIORITIES.map((p) => <option key={p} value={p}>{p || 'All priorities'}</option>)}
            </select>
          </div>
          <div>
            <label className="label">District</label>
            <input
              className="input"
              placeholder="e.g., Tirunelveli"
              value={filters.district}
              onChange={(e) => setFilters({ ...filters, district: e.target.value })}
            />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <p className="text-sm text-slate-500">{pagination.total} complaint(s) found</p>
            <select
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700"
              value={filters.sort}
              onChange={(e) => {
                setPage(1);
                setFilters({ ...filters, sort: e.target.value });
              }}
            >
              <option value="newest">Sort: Newest</option>
              <option value="oldest">Sort: Oldest</option>
              <option value="most_upvoted">Sort: Most upvoted</option>
              <option value="priority">Sort: Highest priority</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={resetFilters} className="btn-secondary">Reset</button>
            <button type="submit" className="btn-primary"><Filter size={16} /> Apply filters</button>
          </div>
        </div>
      </form>

      {error && (
        <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => load(page)} className="font-semibold underline">Retry</button>
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-slate-500">Loading complaints...</div>
      ) : issues.length === 0 ? (
        <div className="card mt-8 p-10 text-center">
          <p className="text-lg font-semibold text-slate-900">No complaints found</p>
          <p className="mt-2 text-slate-600">Try adjusting filters or be the first to report an issue in this area.</p>
        </div>
      ) : view === 'map' ? (
        <div className="card mt-8 p-4">
          <div className="h-[460px] w-full overflow-hidden rounded-xl border border-slate-200">
            <MapContainer center={mapCenter} zoom={12} style={{ height: '460px', width: '100%' }}>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {mapIssues.map((issue) => {
                const [lng, lat] = issue.location.coordinates;
                return (
                  <Marker key={issue._id} position={[lat, lng]}>
                    <Popup>
                      <div className="min-w-[200px] space-y-1">
                        <p className="text-xs font-semibold text-brand-700">{issue.complaintId}</p>
                        <p className="font-semibold text-slate-900">{issue.title}</p>
                        <p className="text-xs text-slate-600">{issue.category} • {issue.status.replace('_', ' ')}</p>
                        <Link to={`/complaints/${issue._id}`} className="inline-block pt-1 text-xs font-semibold text-brand-700 underline">
                          View details →
                        </Link>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
            </MapContainer>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {issues.map((issue) => (
            <Link key={issue._id} to={`/complaints/${issue._id}`} className="card overflow-hidden hover:shadow-md transition group">
              <div className="h-48 bg-slate-100 overflow-hidden">
                {issue.images?.[0]?.url ? (
                  <img src={getImageUrl(issue.images[0].url)} alt={issue.title} className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform duration-300" />
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-slate-400 bg-gradient-to-br from-slate-100 to-slate-50">
                    <MapPin size={34} />
                  </div>
                )}
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 truncate">{issue.category}</span>
                  <PriorityBadge priority={issue.priority} />
                </div>
                <h3 className="mt-2 font-semibold text-slate-900 line-clamp-1">{issue.title}</h3>
                <p className="mt-1 text-sm text-slate-500 line-clamp-2">{issue.locality || issue.address || issue.district || 'Location not specified'}</p>
                <div className="mt-4 flex items-center justify-between">
                  <StatusBadge status={issue.status} />
                  <span className="inline-flex items-center gap-1 text-sm text-slate-500"><ThumbsUp size={14} /> {issue.upvoteCount || 0}</span>
                </div>
                <div className="mt-4 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100 pt-3">
                  <span>{issue.complaintId}</span>
                  <span>{formatDate(issue.createdAt)}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {pagination.pages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-2">
          <button className="btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <span className="text-sm text-slate-600 px-3">Page {page} of {pagination.pages}</span>
          <button className="btn-secondary" disabled={page >= pagination.pages} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}
