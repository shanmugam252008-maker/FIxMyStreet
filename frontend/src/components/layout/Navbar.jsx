import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { MapPin, Menu, X, LogOut, Bell, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const dashPath = user?.role === 'admin' ? '/admin' : user?.role === 'authority' ? '/authority' : '/dashboard';

  const navLink = ({ isActive }) =>
    `text-sm font-medium transition ${isActive ? 'text-brand-700' : 'text-slate-600 hover:text-slate-900'}`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
            <MapPin size={18} />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-slate-900">FixMyStreet</span>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          <NavLink to="/" className={navLink} end>Home</NavLink>
          <NavLink to="/explore" className={navLink}>Explore Complaints</NavLink>
          <NavLink to="/public-dashboard" className={navLink}>Public Dashboard</NavLink>
          {user && <NavLink to={dashPath} className={navLink}>Dashboard</NavLink>}
          {user && (user.role === 'citizen' || user.role === 'admin') && (
            <NavLink to="/report" className={navLink}>Report Issue</NavLink>
          )}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {user ? (
            <>
              <Link to="/notifications" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900" title="Notifications">
                <Bell size={18} />
              </Link>
              <Link to="/profile" className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-slate-700 hover:bg-slate-100" title="Profile">
                <User size={16} />
                <span className="font-medium text-slate-900">{user.name?.split(' ')[0]}</span>
              </Link>
              <button onClick={handleLogout} className="btn-secondary !py-2">
                <LogOut size={16} /> Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-secondary !py-2">Login</Link>
              <Link to="/register" className="btn-primary !py-2">Report an Issue</Link>
            </>
          )}
        </div>

        <button className="md:hidden rounded-lg p-2 text-slate-700 hover:bg-slate-100" onClick={() => setOpen(!open)}>
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            <NavLink to="/" onClick={() => setOpen(false)} className="text-sm font-medium text-slate-700">Home</NavLink>
            <NavLink to="/explore" onClick={() => setOpen(false)} className="text-sm font-medium text-slate-700">Explore Complaints</NavLink>
            <NavLink to="/public-dashboard" onClick={() => setOpen(false)} className="text-sm font-medium text-slate-700">Public Dashboard</NavLink>
            {user && <NavLink to={dashPath} onClick={() => setOpen(false)} className="text-sm font-medium text-slate-700">Dashboard</NavLink>}
            {user && (user.role === 'citizen' || user.role === 'admin') && (
              <NavLink to="/report" onClick={() => setOpen(false)} className="text-sm font-medium text-slate-700">Report Issue</NavLink>
            )}
            {user && <NavLink to="/notifications" onClick={() => setOpen(false)} className="text-sm font-medium text-slate-700">Notifications</NavLink>}
            {user && <NavLink to="/profile" onClick={() => setOpen(false)} className="text-sm font-medium text-slate-700">Profile</NavLink>}
            <div className="pt-2 flex gap-2">
              {user ? (
                <button onClick={() => { handleLogout(); setOpen(false); }} className="btn-secondary w-full">Logout</button>
              ) : (
                <>
                  <Link to="/login" onClick={() => setOpen(false)} className="btn-secondary flex-1">Login</Link>
                  <Link to="/register" onClick={() => setOpen(false)} className="btn-primary flex-1">Get Started</Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
