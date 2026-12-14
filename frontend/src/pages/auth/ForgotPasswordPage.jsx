import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { MapPin } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
      toast.success('If the account exists, reset instructions will be sent.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-white">
            <MapPin size={22} />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Reset your password</h1>
          <p className="mt-2 text-sm text-slate-600">Enter your email and we'll send reset instructions if an account exists.</p>
        </div>
        <div className="card p-6 sm:p-8">
          {sent ? (
            <div className="text-center">
              <p className="text-slate-700">If an account exists for <span className="font-medium">{email}</span>, you'll receive password reset instructions.</p>
              <Link to="/login" className="btn-primary mt-6 w-full">Back to login</Link>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label className="label">Email</label>
                <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
              </div>
              <button type="submit" className="btn-primary w-full" disabled={loading}>{loading ? 'Sending...' : 'Send reset instructions'}</button>
              <Link to="/login" className="block text-center text-sm font-medium text-slate-600 hover:text-slate-900">Back to login</Link>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
