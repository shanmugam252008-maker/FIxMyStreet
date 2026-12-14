import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import '../../utils/leafletIcon';
import { Crosshair, ArrowLeft, ArrowRight, CheckCircle2, AlertTriangle, Upload, X } from 'lucide-react';
import api from '../../services/api';
import StatusBadge from '../../components/common/StatusBadge';

const CATEGORIES = [
  'Roads and Potholes',
  'Garbage and Waste',
  'Streetlights',
  'Water Supply',
  'Drainage',
  'Public Infrastructure',
  'Trees and Environment',
  'Other',
];

function LocationPicker({ position, setPosition }) {
  useMapEvents({
    click(e) {
      setPosition([e.latlng.lat, e.latlng.lng]);
    },
  });
  return position ? (
    <Marker
      position={position}
      draggable
      eventHandlers={{
        dragend: (e) => {
          const p = e.target.getLatLng();
          setPosition([p.lat, p.lng]);
        },
      }}
    />
  ) : null;
}

function RecenterMap({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position) map.setView(position, map.getZoom() || 15);
  }, [position, map]);
  return null;
}

export default function ReportIssuePage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [addressLoading, setAddressLoading] = useState(false);
  const [duplicates, setDuplicates] = useState([]);
  const [locationInfo, setLocationInfo] = useState(null);

  const [form, setForm] = useState({
    category: '',
    title: '',
    description: '',
    severity: 'medium',
    affectedPeople: 1,
  });
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [position, setPosition] = useState([8.7139, 77.7567]);

  useEffect(() => {
    return () => previews.forEach((u) => URL.revokeObjectURL(u));
  }, [previews]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onFiles = (e) => {
    const incoming = Array.from(e.target.files || []);
    const valid = [];
    for (const f of incoming) {
      if (!['image/jpeg', 'image/png', 'image/webp', 'image/jpg'].includes(f.type)) {
        toast.error(`${f.name}: Only JPG, PNG, or WEBP images are allowed.`);
        continue;
      }
      if (f.size > 5 * 1024 * 1024) {
        toast.error(`${f.name}: File exceeds 5MB limit.`);
        continue;
      }
      valid.push(f);
    }
    const merged = [...files, ...valid].slice(0, 5);
    setFiles(merged);
    setPreviews(merged.map((f) => URL.createObjectURL(f)));
    e.target.value = '';
  };

  const removeFile = (idx) => {
    const nextFiles = files.filter((_, i) => i !== idx);
    setFiles(nextFiles);
    setPreviews(nextFiles.map((f) => URL.createObjectURL(f)));
  };

  const detectLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.');
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPosition([pos.coords.latitude, pos.coords.longitude]);
        setGeoLoading(false);
        toast.success('Location detected.');
      },
      () => {
        setGeoLoading(false);
        toast.error('Unable to detect location. Please select manually on the map.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const reverseGeocode = async (lat, lng) => {
    setAddressLoading(true);
    try {
      const res = await api.get(`/location/reverse-geocode?lat=${lat}&lng=${lng}`);
      setLocationInfo(res.data.location);
      return res.data.location;
    } catch {
      setLocationInfo({ formattedAddress: `${lat.toFixed(6)}, ${lng.toFixed(6)}` });
      return null;
    } finally {
      setAddressLoading(false);
    }
  };

  useEffect(() => {
    if (step === 3 && position) {
      const t = setTimeout(() => reverseGeocode(position[0], position[1]), 350);
      return () => clearTimeout(t);
    }
  }, [step, position]);

  const checkDuplicates = async () => {
    try {
      const res = await api.post('/issues/check-duplicates', {
        lat: position[0],
        lng: position[1],
        category: form.category,
        title: form.title,
        description: form.description,
      });
      setDuplicates(res.data.duplicates || []);
    } catch {
      setDuplicates([]);
    }
  };

  const goNext = async () => {
    if (step === 1) {
      if (!form.category) return toast.error('Please select a category.');
      setStep(2);
    } else if (step === 2) {
      if (!form.title.trim() || form.title.trim().length < 5) {
        return toast.error('Please enter a descriptive title (at least 5 characters).');
      }
      if (!form.description.trim() || form.description.trim().length < 10) {
        return toast.error('Please provide a detailed description (at least 10 characters).');
      }
      setStep(3);
    } else if (step === 3) {
      if (!position) return toast.error('Please select a location on the map.');
      await checkDuplicates();
      setStep(4);
    }
  };

  const goBack = () => setStep((s) => Math.max(1, s - 1));

  const submit = async () => {
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title.trim());
      fd.append('description', form.description.trim());
      fd.append('category', form.category);
      fd.append('severity', form.severity);
      fd.append('affectedPeople', String(Math.max(1, Number(form.affectedPeople) || 1)));
      fd.append('latitude', String(position[0]));
      fd.append('longitude', String(position[1]));
      if (locationInfo?.formattedAddress) fd.append('address', locationInfo.formattedAddress);
      files.forEach((f) => fd.append('images', f));

      const res = await api.post('/issues', fd);
      toast.success(`Complaint submitted! ID: ${res.data.issue.complaintId}`);
      navigate(`/complaints/${res.data.issue._id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit complaint');
    } finally {
      setLoading(false);
    }
  };

  const mapCenter = useMemo(() => position, [position]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <p className="text-sm font-medium text-brand-700">Report an Issue</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">Submit a civic complaint</h1>
        <p className="mt-2 text-slate-600">Provide details, photos, and location so the right authority can act quickly.</p>
      </div>

      {/* Stepper */}
      <div className="mb-8 grid grid-cols-4 gap-2">
        {['Category', 'Details', 'Location', 'Review'].map((label, i) => {
          const n = i + 1;
          const active = step === n;
          const done = step > n;
          return (
            <div key={label} className={`rounded-xl border px-3 py-3 text-center text-sm font-medium ${active ? 'border-brand-300 bg-brand-50 text-brand-800' : done ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-slate-500'}`}>
              <span className="mr-1">{n}.</span> {label}
            </div>
          );
        })}
      </div>

      <div className="card p-6 sm:p-8">
        {step === 1 && (
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Select issue category</h2>
            <p className="mt-1 text-sm text-slate-600">Choose the category that best matches the problem.</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm({ ...form, category: c })}
                  className={`rounded-xl border p-4 text-left transition ${form.category === c ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-100' : 'border-slate-200 bg-white hover:bg-slate-50'}`}
                >
                  <p className="font-medium text-slate-900">{c}</p>
                  <p className="mt-1 text-xs text-slate-500">Report {c.toLowerCase()} issues</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Describe the problem</h2>
              <p className="mt-1 text-sm text-slate-600">Clear details help authorities understand and resolve the issue faster.</p>
            </div>
            <div>
              <label className="label">Complaint title</label>
              <input className="input" name="title" value={form.title} onChange={onChange} placeholder="e.g., Large pothole near main road junction" maxLength={140} />
            </div>
            <div>
              <label className="label">Detailed description</label>
              <textarea className="input min-h-[140px]" name="description" value={form.description} onChange={onChange} placeholder="Describe the issue, how long it has been present, and any safety concerns..." maxLength={2000} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Severity</label>
                <select className="input" name="severity" value={form.severity} onChange={onChange}>
                  <option value="low">Low - Minor inconvenience</option>
                  <option value="medium">Medium - Needs attention</option>
                  <option value="high">High - Significant problem</option>
                  <option value="critical">Critical - Safety risk / urgent</option>
                </select>
              </div>
              <div>
                <label className="label">Estimated affected people</label>
                <input className="input" type="number" min="1" name="affectedPeople" value={form.affectedPeople} onChange={onChange} />
              </div>
            </div>
            <div>
              <label className="label">Upload photographs (up to 5)</label>
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5">
                <div className="flex items-center gap-3 text-slate-600">
                  <div className="rounded-lg bg-white p-2 border border-slate-200"><Upload size={18} /></div>
                  <div>
                    <p className="text-sm font-medium text-slate-800">Add evidence photos</p>
                    <p className="text-xs text-slate-500">JPG, PNG, or WEBP. Max 5MB each.</p>
                  </div>
                </div>
                <input type="file" accept="image/jpeg,image/png,image/webp,image/jpg" multiple onChange={onFiles} className="mt-4 block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-brand-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-brand-700 hover:file:bg-brand-100" />
                {previews.length > 0 && (
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {previews.map((src, idx) => (
                      <div key={idx} className="relative">
                        <img src={src} alt="preview" className="h-24 w-full rounded-lg object-cover border border-slate-200" />
                        <button
                          type="button"
                          onClick={() => removeFile(idx)}
                          className="absolute -right-2 -top-2 rounded-full bg-slate-900 p-1 text-white shadow hover:bg-rose-600"
                          title="Remove photo"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Select location</h2>
                <p className="mt-1 text-sm text-slate-600">Click anywhere or drag the marker to the exact issue location.</p>
              </div>
              <button type="button" onClick={detectLocation} className="btn-secondary" disabled={geoLoading}>
                <Crosshair size={16} /> {geoLoading ? 'Detecting...' : 'Detect My Location'}
              </button>
            </div>

            <div className="mt-5 h-[380px] overflow-hidden rounded-xl border border-slate-200">
              <MapContainer center={mapCenter} zoom={15} style={{ height: '380px', width: '100%' }}>
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <LocationPicker position={position} setPosition={setPosition} />
                <RecenterMap position={position} />
              </MapContainer>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                <p className="text-sm font-medium text-slate-900">Selected coordinates</p>
                <p className="mt-1 text-sm text-slate-600">{position ? `${position[0].toFixed(6)}, ${position[1].toFixed(6)}` : 'Not selected'}</p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                <p className="text-sm font-medium text-slate-900">Detected address</p>
                <p className="mt-1 text-sm text-slate-600">
                  {addressLoading ? 'Detecting address...' : (locationInfo?.formattedAddress || `${position[0].toFixed(6)}, ${position[1].toFixed(6)}`)}
                </p>
                {locationInfo && (
                  <p className="mt-2 text-xs text-slate-500">
                    {[locationInfo.locality, locationInfo.district, locationInfo.state].filter(Boolean).join(', ')}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Review and submit</h2>
              <p className="mt-1 text-sm text-slate-600">Confirm the details before submitting your complaint.</p>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Issue details</p>
                  <p className="mt-2 text-lg font-semibold text-slate-900">{form.title}</p>
                  <p className="mt-1 text-sm text-slate-600">{form.description}</p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">{form.category}</span>
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-700 capitalize">Severity: {form.severity}</span>
                    <span className="rounded-full bg-blue-50 px-2.5 py-1 font-medium text-blue-700">Affected: {form.affectedPeople}</span>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Location</p>
                  <p className="mt-2 text-sm text-slate-800">{locationInfo?.formattedAddress || `${position[0].toFixed(6)}, ${position[1].toFixed(6)}`}</p>
                  <p className="mt-1 text-xs text-slate-500">{[locationInfo?.locality, locationInfo?.district, locationInfo?.state].filter(Boolean).join(', ')}</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Photos</p>
                  {previews.length > 0 ? (
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {previews.map((src, i) => <img key={i} src={src} alt="preview" className="h-24 w-full rounded-lg object-cover border border-slate-200" />)}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-slate-500">No photos uploaded.</p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Potential duplicates nearby</p>
                  {duplicates.length === 0 ? (
                    <p className="mt-2 text-sm text-emerald-700 flex items-center gap-2"><CheckCircle2 size={16} /> No similar nearby complaints found.</p>
                  ) : (
                    <div className="mt-3 space-y-3">
                      <p className="text-sm text-amber-700 flex items-center gap-2"><AlertTriangle size={16} /> Similar complaints found nearby. You can support an existing one instead.</p>
                      {duplicates.map((d) => (
                        <div key={d._id} className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-medium text-slate-900">{d.title}</p>
                              <p className="text-xs text-slate-600">{d.complaintId} • {d.distanceMeters}m away • {d.upvoteCount} supporters</p>
                            </div>
                            <StatusBadge status={d.status} />
                          </div>
                          <button type="button" onClick={() => navigate(`/complaints/${d._id}`)} className="mt-2 text-xs font-semibold text-brand-700 hover:text-brand-800">
                            View & support this complaint →
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="mt-8 flex items-center justify-between gap-3 border-t border-slate-200 pt-6">
          <button type="button" onClick={goBack} className="btn-secondary" disabled={step === 1 || loading}>
            <ArrowLeft size={16} /> Back
          </button>
          {step < 4 ? (
            <button type="button" onClick={goNext} className="btn-primary">
              Next <ArrowRight size={16} />
            </button>
          ) : (
            <button type="button" onClick={submit} className="btn-primary" disabled={loading}>
              {loading ? 'Submitting...' : 'Submit Complaint'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
