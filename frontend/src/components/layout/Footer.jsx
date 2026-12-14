import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
                <MapPin size={18} />
              </div>
              <span className="text-lg font-bold text-slate-900">FixMyStreet</span>
            </div>
            <p className="mt-3 max-w-md text-sm text-slate-600">
              A smart civic issue reporting platform that helps citizens report local problems, notify the right authorities, and track resolution transparently.
            </p>
            <p className="mt-4 text-sm font-medium text-brand-700">Report Locally. Escalate Automatically. Resolve Transparently.</p>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">Platform</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li><Link to="/explore" className="hover:text-slate-900">Explore Complaints</Link></li>
              <li><Link to="/public-dashboard" className="hover:text-slate-900">Public Dashboard</Link></li>
              <li><Link to="/report" className="hover:text-slate-900">Report an Issue</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">Account</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li><Link to="/login" className="hover:text-slate-900">Login</Link></li>
              <li><Link to="/register" className="hover:text-slate-900">Register</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-8 border-t border-slate-200 pt-6 text-sm text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>© {new Date().getFullYear()} FixMyStreet. Built for better civic accountability.</p>
          <p>Made with care for communities.</p>
        </div>
      </div>
    </footer>
  );
}
