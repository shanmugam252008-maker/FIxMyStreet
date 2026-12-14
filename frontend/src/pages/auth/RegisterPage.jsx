import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { MapPin } from 'lucide-react';

export default function RegisterPage() {
  const { user, loading: authLoading, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    whatsappConsent: false,
  });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!authLoading && user) {
      const dest = user.role === 'admin' ? '/admin' : user.role === 'authority' ? '/authority' : '/dashboard';
      navigate(dest, { replace: true });
    }
  }, [authLoading, user, navigate]);

  const onChange = (e) => {
    setErrorMsg('');
    const { name, value, type, checked } = e.target;
    setForm({ ...form, [name]: type === 'checkbox' ? checked : value });
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      setErrorMsg('Passwords do not match');
      return toast.error('Passwords do not match');
    }
    if (form.password.length < 8) {
      setErrorMsg('Password must be at least 8 characters');
      return toast.error('Password must be at least 8 characters');
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.replace(/[\s\-()]/g, ''),
      };
      const res = await api.post('/auth/register', payload);
      login(res.data.token, res.data.user);
      toast.success('Account created successfully!');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg = err.response?.data?.message || (err.code === 'ERR_NETWORK' ? 'Cannot reach server. Make sure backend is running.' : 'Registration failed');
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-white">
            <MapPin size={22} />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Create your account</h1>
          <p className="mt-2 text-sm text-slate-600">Join FixMyStreet and help improve your community.</p>
        </div>
        <div className="card p-6 sm:p-8">
          {errorMsg && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {errorMsg}
            </div>
          )}
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="label">Full name</label>
              <input className="input" name="name" value={form.name} onChange={onChange} placeholder="Your full name" required />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Email</label>
                <input className="input" type="email" name="email" value={form.email} onChange={onChange} placeholder="you@example.com" required />
              </div>
              <div>
                <label className="label">Mobile number</label>
                <input className="input" name="phone" value={form.phone} onChange={onChange} placeholder="10-digit mobile number" required />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Password</label>
                <input className="input" type="password" name="password" value={form.password} onChange={onChange} placeholder="At least 8 characters" required />
              </div>
              <div>
                <label className="label">Confirm password</label>
                <input className="input" type="password" name="confirmPassword" value={form.confirmPassword} onChange={onChange} placeholder="Re-enter password" required />
              </div>
            </div>
            <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
              <input type="checkbox" name="whatsappConsent" checked={form.whatsappConsent} onChange={onChange} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
              <span>
                <span className="font-medium text-slate-900">Receive WhatsApp updates</span>
                <span className="block text-slate-500">Get complaint confirmation and status updates on your WhatsApp number.</span>
              </span>
            </label>
            <button type="submit" className="btn-primary w-full" disabled={loading}>
              {loading ? 'Creating account...' : 'Create account'}
            </button>
          </form>
          <p className="mt-6 text-center text-sm text-slate-600">
            Already have an account? <Link to="/login" className="font-semibold text-brand-700 hover:text-brand-800">Log in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
