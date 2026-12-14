import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Camera, Bell, CheckCircle2, Shield, BarChart3, Clock, Users, AlertTriangle, Wrench, Trash2, Lightbulb, Droplets } from 'lucide-react';
import api from '../../services/api';
import StatusBadge from '../../components/common/StatusBadge';

const categories = [
  { name: 'Roads & Potholes', icon: AlertTriangle, color: 'bg-amber-50 text-amber-700' },
  { name: 'Garbage & Waste', icon: Trash2, color: 'bg-emerald-50 text-emerald-700' },
  { name: 'Streetlights', icon: Lightbulb, color: 'bg-yellow-50 text-yellow-700' },
  { name: 'Water & Drainage', icon: Droplets, color: 'bg-blue-50 text-blue-700' },
  { name: 'Public Infrastructure', icon: Wrench, color: 'bg-slate-100 text-slate-700' },
  { name: 'Safety & Others', icon: Shield, color: 'bg-rose-50 text-rose-700' },
];

export default function LandingPage() {
  const [stats, setStats] = useState({ total: 0, resolved: 0, pending: 0, inProgress: 0 });
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    const load = async () => {
      try {
        const [statsRes, issuesRes] = await Promise.all([
          api.get('/issues/stats/public'),
          api.get('/issues?limit=3&sort=newest'),
        ]);
        setStats(statsRes.data.stats || {});
        setRecent(issuesRes.data.issues || []);
      } catch (e) {
        // keep defaults
      }
    };
    load();
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(16,185,129,0.12),_transparent_35%),radial-gradient(circle_at_left,_rgba(15,23,42,0.04),_transparent_30%)]" />
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-24 items-center relative">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Smart civic reporting for real communities
            </div>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
              Your City.
              <span className="block text-brand-600">Your Voice.</span>
              Your Change.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
              FixMyStreet helps citizens report local infrastructure problems, routes them to the right authorities, and tracks every complaint until resolution.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/report" className="btn-primary !px-6 !py-3">
                Report an Issue <ArrowRight size={18} />
              </Link>
              <Link to="/explore" className="btn-secondary !px-6 !py-3">
                Explore Complaints
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-6 text-sm text-slate-600">
              <div className="flex items-center gap-2"><CheckCircle2 size={16} className="text-brand-600" /> Location-aware reporting</div>
              <div className="flex items-center gap-2"><CheckCircle2 size={16} className="text-brand-600" /> WhatsApp notifications</div>
              <div className="flex items-center gap-2"><CheckCircle2 size={16} className="text-brand-600" /> Transparent tracking</div>
            </div>
          </div>

          <div className="relative">
            <div className="card p-6 sm:p-8">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500">Live civic overview</p>
                  <h2 className="mt-1 text-xl font-semibold text-slate-900">Community reports in action</h2>
                </div>
                <div className="rounded-xl bg-brand-50 p-3 text-brand-700">
                  <BarChart3 size={22} />
                </div>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-sm text-slate-500">Total Reports</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{stats.total || 0}</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-4">
                  <p className="text-sm text-emerald-700">Resolved</p>
                  <p className="mt-1 text-2xl font-bold text-emerald-800">{stats.resolved || 0}</p>
                </div>
                <div className="rounded-xl bg-amber-50 p-4">
                  <p className="text-sm text-amber-700">Pending</p>
                  <p className="mt-1 text-2xl font-bold text-amber-800">{stats.pending || 0}</p>
                </div>
                <div className="rounded-xl bg-blue-50 p-4">
                  <p className="text-sm text-blue-700">In Progress</p>
                  <p className="mt-1 text-2xl font-bold text-blue-800">{stats.inProgress || 0}</p>
                </div>
              </div>
              <div className="mt-6 rounded-xl border border-slate-200 p-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-slate-900 p-2 text-white"><Bell size={16} /></div>
                  <div>
                    <p className="text-sm font-medium text-slate-900">Automatic authority notification</p>
                    <p className="text-xs text-slate-500">Complaints are routed with location, evidence, and priority.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-brand-700">How it works</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Report a problem in minutes</h2>
            <p className="mt-3 text-slate-600">A simple flow designed for citizens, with accountability built in for authorities.</p>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              { icon: Camera, title: '1. Report the issue', desc: 'Capture the problem, add photos, and describe what needs attention.' },
              { icon: MapPin, title: '2. Pin the location', desc: 'Use GPS or pick the exact spot on the map so the right area is identified.' },
              { icon: Bell, title: '3. Track resolution', desc: 'Authorities are notified and you can follow status updates until it’s fixed.' },
            ].map((item) => (
              <div key={item.title} className="card p-6">
                <div className="inline-flex rounded-xl bg-brand-50 p-3 text-brand-700"><item.icon size={22} /></div>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="bg-white py-16 sm:py-20 border-y border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4 flex-wrap">
            <div>
              <p className="text-sm font-semibold text-brand-700">Issue categories</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Report what matters in your neighborhood</h2>
            </div>
            <Link to="/report" className="text-sm font-semibold text-brand-700 hover:text-brand-800 inline-flex items-center gap-1">Report now <ArrowRight size={16} /></Link>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((c) => (
              <div key={c.name} className="card p-5 flex items-center gap-4">
                <div className={`rounded-xl p-3 ${c.color}`}><c.icon size={22} /></div>
                <div>
                  <h3 className="font-semibold text-slate-900">{c.name}</h3>
                  <p className="text-sm text-slate-500">Report and track issues</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recent complaints */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4 flex-wrap">
            <div>
              <p className="text-sm font-semibold text-brand-700">Recent complaints</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">See what citizens are reporting</h2>
            </div>
            <Link to="/explore" className="btn-secondary">View all complaints</Link>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {recent.length === 0 ? (
              <div className="card p-8 md:col-span-3 text-center text-slate-500">
                No complaints yet. Be the first to report an issue in your area.
              </div>
            ) : recent.map((issue) => (
              <Link key={issue._id} to={`/complaints/${issue._id}`} className="card overflow-hidden hover:shadow-md transition">
                <div className="h-44 bg-slate-100">
                  {issue.images?.[0]?.url ? (
                    <img src={issue.images[0].url.startsWith('http') ? issue.images[0].url : `${import.meta.env.VITE_API_URL?.replace('/api','') || 'http://localhost:5000'}${issue.images[0].url}`} alt={issue.title} className="h-full w-full object-cover" />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-slate-400"><MapPin size={32} /></div>
                  )}
                </div>
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500">{issue.category}</span>
                    <StatusBadge status={issue.status} />
                  </div>
                  <h3 className="mt-2 font-semibold text-slate-900 line-clamp-1">{issue.title}</h3>
                  <p className="mt-1 text-sm text-slate-500 line-clamp-2">{issue.locality || issue.address || 'Location not specified'}</p>
                  <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                    <span>{issue.complaintId}</span>
                    <span>{new Date(issue.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Impact / CTA */}
      <section className="bg-slate-900 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-2 items-center">
            <div>
              <p className="text-sm font-semibold text-emerald-400">Built for civic accountability</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-white">Make local problems visible. Make resolution trackable.</h2>
              <p className="mt-4 text-slate-300 leading-7">
                FixMyStreet bridges the gap between citizens and local authorities with structured reports, location intelligence, and transparent status updates.
              </p>
              <div className="mt-8 grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-white/5 p-4 border border-white/10">
                  <Users className="text-emerald-400" size={20} />
                  <p className="mt-2 font-semibold text-white">Community-powered</p>
                  <p className="text-sm text-slate-400">Upvote issues to show impact.</p>
                </div>
                <div className="rounded-xl bg-white/5 p-4 border border-white/10">
                  <Clock className="text-emerald-400" size={20} />
                  <p className="mt-2 font-semibold text-white">Escalation-ready</p>
                  <p className="text-sm text-slate-400">Overdue complaints get flagged.</p>
                </div>
              </div>
            </div>
            <div className="card p-8">
              <h3 className="text-xl font-semibold text-slate-900">Ready to improve your street?</h3>
              <p className="mt-2 text-slate-600">Create an account and submit your first report in under two minutes.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/register" className="btn-primary">Create Account</Link>
                <Link to="/login" className="btn-secondary">Login</Link>
              </div>
              <p className="mt-4 text-xs text-slate-500">Your contact details are used for complaint updates and are not shown publicly.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
