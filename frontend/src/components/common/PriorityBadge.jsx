import React from 'react';

const styles = {
  Critical: 'bg-rose-50 text-rose-700 border-rose-200',
  High: 'bg-orange-50 text-orange-700 border-orange-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  Low: 'bg-slate-50 text-slate-700 border-slate-200',
};

export default function PriorityBadge({ priority }) {
  const cls = styles[priority] || styles.Low;
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${cls}`}>
      {priority || 'Low'}
    </span>
  );
}
