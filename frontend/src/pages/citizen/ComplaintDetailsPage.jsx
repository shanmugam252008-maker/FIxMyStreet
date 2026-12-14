import React, { useCallback, useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { MapContainer, TileLayer, Marker } from 'react-leaflet';
import '../../utils/leafletIcon';
import { ThumbsUp, MapPin, Calendar, Building2, User, ArrowLeft, Shield, MessageSquare, CheckCircle2, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import { getImageUrl, formatDateTime } from '../../utils/format';

export default function ComplaintDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const socket = useSocket();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [upvoting, setUpvoting] = useState(false);

  // Comment state
  const [commentText, setCommentText] = useState('');
  const [commentLoading, setCommentLoading] = useState(false);

  // Admin/authority status update form state
  const [nextStatus, setNextStatus] = useState('');
  const [statusComment, setStatusComment] = useState('');
  const [resolutionFiles, setResolutionFiles] = useState([]);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await api.get(`/issues/${id}`);
      setData(res.data);
      setNextStatus((prev) => prev || res.data.issue?.status || 'under_review');
    } catch (e) {
      const msg = e.response?.data?.message || 'Failed to load complaint';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket) return;
    const onRefresh = (payload) => {
      if (String(payload?.issueId) === String(id)) {
        load();
      }
    };
    socket.on('status-updated', onRefresh);
    socket.on('comment-added', onRefresh);
    socket.on('escalated', onRefresh);
    return () => {
      socket.off('status-updated', onRefresh);
      socket.off('comment-added', onRefresh);
      socket.off('escalated', onRefresh);
    };
  }, [socket, id, load]);

  const toggleUpvote = async () => {
    if (!user) return toast.error('Please log in to upvote');
    setUpvoting(true);
    try {
      if (data.hasUpvoted) {
        await api.delete(`/issues/${id}/upvote`);
        toast.success('Upvote removed');
      } else {
        await api.post(`/issues/${id}/upvote`);
        toast.success('Upvoted! Your support has been recorded.');
      }
      await load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Could not update upvote');
    } finally {
      setUpvoting(false);
    }
  };

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    setUpdatingStatus(true);
    try {
      const fd = new FormData();
      fd.append('status', nextStatus);
      if (statusComment.trim()) fd.append('comment', statusComment.trim());
      if (nextStatus === 'resolved' && statusComment.trim()) {
        fd.append('resolutionNote', statusComment.trim());
      }
      resolutionFiles.forEach((f) => fd.append('resolutionImages', f));

      await api.patch(`/issues/${id}/status`, fd);
      toast.success('Complaint status updated');
      setStatusComment('');
      setResolutionFiles([]);
      await load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to update status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleCitizenVerify = async () => {
    setUpdatingStatus(true);
    try {
      await api.patch(`/issues/${id}/status`, {
        status: 'verified',
        comment: 'Resolution confirmed by reporter.',
      });
      toast.success('Resolution verified!');
      await load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to verify resolution');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this complaint? This action cannot be undone.')) return;
    try {
      await api.delete(`/issues/${id}`);
      toast.success('Complaint deleted');
      navigate('/explore');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to delete complaint');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setCommentLoading(true);
    try {
      await api.post(`/issues/${id}/comments`, { comment: commentText.trim() });
      toast.success('Comment posted');
      setCommentText('');
      await load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to post comment');
    } finally {
      setCommentLoading(false);
    }
  };

  if (loading) return <div className="mx-auto max-w-7xl px-4 py-16 text-center text-slate-500">Loading complaint...</div>;
  if (error || !data?.issue) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-lg font-semibold text-slate-900">{error || 'Complaint not found.'}</p>
        <Link to="/explore" className="btn-secondary mt-4">Back to Explore</Link>
      </div>
    );
  }

  const { issue, history, hasUpvoted } = data;
  const coords = issue.location?.coordinates;
  const position = coords ? [coords[1], coords[0]] : null;
  const canManage = user && (user.role === 'admin' || user.role === 'authority');
  const isOwner = user && String(issue.reportedBy?._id || issue.reportedBy) === String(user.id);
  const canVerify = isOwner && user.role === 'citizen' && issue.status === 'resolved';
  const canDelete = (isOwner && issue.status === 'pending') || user?.role === 'admin';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link to="/explore" className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 mb-6">
        <ArrowLeft size={16} /> Back to complaints
      </Link>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <StatusBadge status={issue.status} />
            <PriorityBadge priority={issue.priority} />
            <span className="text-sm text-slate-500">{issue.complaintId}</span>
            {issue.isEscalated && (
              <span className="rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                Escalated (L{issue.escalationLevel})
              </span>
            )}
          </div>
          <h1 className="text-3xl font-bold text-slate-900">{issue.title}</h1>
          <p className="mt-2 text-slate-600 max-w-3xl">{issue.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button onClick={toggleUpvote} disabled={upvoting} className={`btn-secondary ${hasUpvoted ? '!bg-brand-50 !border-brand-300 !text-brand-700' : ''}`}>
            <ThumbsUp size={16} className={hasUpvoted ? 'fill-current' : ''} />
            {hasUpvoted ? 'Supported' : 'Upvote'} ({issue.upvoteCount || 0})
          </button>
          {canVerify && (
            <button onClick={handleCitizenVerify} disabled={updatingStatus} className="btn-primary">
              <CheckCircle2 size={16} /> Confirm Fix
            </button>
          )}
          {canDelete && (
            <button onClick={handleDelete} className="btn-secondary !text-rose-700 !border-rose-200 hover:!bg-rose-50">
              <Trash2 size={16} /> Delete
            </button>
          )}
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {/* Images */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-slate-900">Evidence photos</h2>
            {issue.images?.length > 0 ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {issue.images.map((img, i) => (
                  <a key={i} href={getImageUrl(img.url)} target="_blank" rel="noreferrer">
                    <img src={getImageUrl(img.url)} alt={`Evidence ${i + 1}`} className="h-64 w-full rounded-xl object-cover border border-slate-200" />
                  </a>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">No photos uploaded.</p>
            )}
          </div>

          {/* Map */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-slate-900">Location</h2>
            <p className="mt-1 text-sm text-slate-600">{issue.address || [issue.locality, issue.district, issue.state].filter(Boolean).join(', ') || 'Not specified'}</p>
            {position && (
              <div className="mt-4 h-[320px] rounded-xl overflow-hidden border border-slate-200">
                <MapContainer center={position} zoom={16} style={{ height: '320px', width: '100%' }} scrollWheelZoom={false}>
                  <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  <Marker position={position} />
                </MapContainer>
              </div>
            )}
            {position && (
              <a href={`https://www.google.com/maps?q=${position[0]},${position[1]}`} target="_blank" rel="noreferrer" className="mt-3 inline-flex text-sm font-medium text-brand-700 hover:text-brand-800">
                Open in Google Maps →
              </a>
            )}
          </div>

          {/* Timeline & Comments */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-slate-900">Timeline &amp; Discussion</h2>
            <div className="mt-5 space-y-5">
              {history?.length ? history.map((h, idx) => (
                <div key={h._id || idx} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className={`h-3 w-3 rounded-full mt-1.5 ${h.entryType === 'comment' ? 'bg-blue-500' : 'bg-brand-500'}`} />
                    {idx < history.length - 1 && <div className="w-px flex-1 bg-slate-200 mt-2" />}
                  </div>
                  <div className="pb-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-slate-900 capitalize">
                        {h.entryType === 'comment' ? 'Comment' : (h.newStatus || '').replace('_', ' ')}
                      </p>
                      <span className="text-xs text-slate-500">{formatDateTime(h.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{h.comment || 'Status updated.'}</p>
                    {h.updatedBy && <p className="mt-1 text-xs text-slate-500">By {h.updatedBy.name} ({h.updatedBy.role})</p>}
                  </div>
                </div>
              )) : (
                <p className="text-sm text-slate-500">No history available yet.</p>
              )}
            </div>

            {user ? (
              <form onSubmit={handleAddComment} className="mt-6 border-t border-slate-200 pt-5 space-y-3">
                <label className="label flex items-center gap-1.5">
                  <MessageSquare size={15} /> Add a comment or update
                </label>
                <textarea
                  className="input min-h-[84px]"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Share a field note, clarification, or follow-up comment..."
                  maxLength={1000}
                  required
                />
                <div className="flex justify-end">
                  <button type="submit" className="btn-primary" disabled={commentLoading || !commentText.trim()}>
                    {commentLoading ? 'Posting...' : 'Post Comment'}
                  </button>
                </div>
              </form>
            ) : (
              <p className="mt-6 border-t border-slate-200 pt-4 text-sm text-slate-500">
                <Link to="/login" className="font-semibold text-brand-700 hover:underline">Log in</Link> to post a comment or support this complaint.
              </p>
            )}
          </div>

          {/* Resolution */}
          {(issue.resolutionImages?.length > 0 || issue.resolutionNote) && (
            <div className="card p-6">
              <h2 className="text-lg font-semibold text-slate-900">Resolution evidence</h2>
              {issue.resolutionNote && <p className="mt-2 text-sm text-slate-600">{issue.resolutionNote}</p>}
              {issue.resolutionImages?.length > 0 && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {issue.resolutionImages.map((img, i) => (
                    <img key={i} src={getImageUrl(img.url)} alt={`Resolution ${i + 1}`} className="h-56 w-full rounded-xl object-cover border border-slate-200" />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-slate-900">Complaint info</h2>
            <dl className="mt-4 space-y-4 text-sm">
              <div className="flex gap-3">
                <Calendar size={16} className="text-slate-400 mt-0.5" />
                <div><dt className="text-slate-500">Reported on</dt><dd className="font-medium text-slate-900">{formatDateTime(issue.createdAt)}</dd></div>
              </div>
              <div className="flex gap-3">
                <MapPin size={16} className="text-slate-400 mt-0.5" />
                <div><dt className="text-slate-500">Area</dt><dd className="font-medium text-slate-900">{[issue.locality, issue.district].filter(Boolean).join(', ') || 'N/A'}</dd></div>
              </div>
              <div className="flex gap-3">
                <Building2 size={16} className="text-slate-400 mt-0.5" />
                <div><dt className="text-slate-500">Assigned department</dt><dd className="font-medium text-slate-900">{issue.assignedDepartment || 'Pending assignment'}</dd></div>
              </div>
              <div className="flex gap-3">
                <User size={16} className="text-slate-400 mt-0.5" />
                <div><dt className="text-slate-500">Reported by</dt><dd className="font-medium text-slate-900">{issue.reportedBy?.name || 'Citizen'}</dd></div>
              </div>
              <div className="flex gap-3">
                <Shield size={16} className="text-slate-400 mt-0.5" />
                <div><dt className="text-slate-500">Priority score</dt><dd className="font-medium text-slate-900">{issue.priorityScore}/100 ({issue.priority})</dd></div>
              </div>
            </dl>
            {issue.priorityReason && (
              <div className="mt-4 rounded-lg bg-slate-50 border border-slate-200 p-3">
                <p className="text-xs font-medium text-slate-700">Why this priority?</p>
                <p className="mt-1 text-xs text-slate-500 leading-5">{issue.priorityReason}</p>
              </div>
            )}
          </div>

          {issue.assignedAuthority && (
            <div className="card p-6">
              <h2 className="text-lg font-semibold text-slate-900">Assigned authority</h2>
              <div className="mt-3 text-sm">
                <p className="font-medium text-slate-900">{issue.assignedAuthority.name}</p>
                <p className="text-slate-600">{issue.assignedAuthority.designation}</p>
                <p className="text-slate-500">{issue.assignedAuthority.department}</p>
              </div>
            </div>
          )}

          {canManage && (
            <div className="card p-6">
              <h2 className="text-lg font-semibold text-slate-900">Update status</h2>
              <p className="mt-1 text-sm text-slate-500">Admin / authority action</p>
              <form onSubmit={handleStatusSubmit} className="mt-4 space-y-3">
                <div>
                  <label className="label">New status</label>
                  <select className="input" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                    {['pending', 'under_review', 'assigned', 'in_progress', 'resolved', 'rejected'].map((s) => (
                      <option key={s} value={s}>{s.replace('_', ' ')}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Update comment / resolution note</label>
                  <textarea
                    className="input min-h-[80px]"
                    value={statusComment}
                    onChange={(e) => setStatusComment(e.target.value)}
                    placeholder="Add status details for the citizen..."
                    maxLength={1000}
                  />
                </div>
                {nextStatus === 'resolved' && (
                  <div>
                    <label className="label">Resolution photos (optional)</label>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/jpg"
                      multiple
                      onChange={(e) => setResolutionFiles(Array.from(e.target.files || []).slice(0, 5))}
                      className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand-700"
                    />
                  </div>
                )}
                <button type="submit" className="btn-primary w-full" disabled={updatingStatus}>
                  {updatingStatus ? 'Updating...' : 'Save Status Update'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
