import React from 'react';

export default function StatCard({ icon: Icon, label, value, tone = 'brand' }) {
  const toneMap = {
    brand: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    blue: 'bg-blue-50 text-blue-700',
    rose: 'bg-rose-50 text-rose-700',
    slate: 'bg-slate-100 text-slate-700',
  };
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
        </div>
        {Icon && (
          <div className={`rounded-xl p-3 ${toneMap[tone] || toneMap.brand}`}>
            <Icon size={22} />
          </div>
        )}
      </div>
    </div>
  );
}
