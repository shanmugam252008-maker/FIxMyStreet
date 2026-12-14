import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { MapPin } from 'lucide-react';

export default function ResetPasswordPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [loading, setLoading] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    if (form.password.length < 8) return toast.error('Password must be at least 8 characters');
    if (form.password !== form.confirmPassword) return toast.error('Passwords do not match');
    setLoading(true);
    try {
      const res = await api.post(`/auth/reset-password/${token}`, form);
      if (res.data.token && res.data.user) {
        login(res.data.token, res.data.user);
      }
      toast.success('Password reset successful.');
      const role = res.data.user?.role;
      if (role === 'admin') navigate('/admin');
      else if (role === 'authority') navigate('/authority');
      else navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Reset failed');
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
          <h1 className="text-2xl font-bold text-slate-900">Set a new password</h1>
          <p className="mt-2 text-sm text-slate-600">Choose a new password for your account.</p>
        </div>
        <div className="card p-6 sm:p-8">
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="label">New password</label>
              <input className="input" type="password" name="password" value={form.password} onChange={onChange} placeholder="At least 8 characters" required />
            </div>
            <div>
              <label className="label">Confirm password</label>
              <input className="input" type="password" name="confirmPassword" value={form.confirmPassword} onChange={onChange} placeholder="Re-enter password" required />
            </div>
            <button type="submit" className="btn-primary w-full" disabled={loading}>{loading ? 'Resetting...' : 'Reset password'}</button>
            <Link to="/login" className="block text-center text-sm font-medium text-slate-600 hover:text-slate-900">Back to login</Link>
          </form>
        </div>
      </div>
    </div>
  );
}
