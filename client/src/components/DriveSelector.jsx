import React from 'react';
import { HardDrive, CheckCircle2 } from 'lucide-react';
import { MULTI_DRIVES } from '../services/driveService';

export default function DriveSelector({
  value = 'drive_a',
  onChange,
  label = 'Cloud Storage Target Drive',
  helpText = 'Choose which 15GB Google Drive to store this record (75GB Total Storage)'
}) {
  const activeDrives = MULTI_DRIVES.filter(d => !d.is_recycle_bin);

  const driveThemes = {
    drive_a: {
      activeBg: 'bg-blue-50 border-blue-500 text-blue-900 ring-2 ring-blue-400/40',
      inactiveBg: 'bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50/40',
      badge: 'bg-blue-600 text-white',
      accent: 'text-blue-600'
    },
    drive_b: {
      activeBg: 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-400/40',
      inactiveBg: 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/40',
      badge: 'bg-emerald-600 text-white',
      accent: 'text-emerald-600'
    },
    drive_c: {
      activeBg: 'bg-purple-50 border-purple-500 text-purple-900 ring-2 ring-purple-400/40',
      inactiveBg: 'bg-white border-slate-200 text-slate-700 hover:border-purple-300 hover:bg-purple-50/40',
      badge: 'bg-purple-600 text-white',
      accent: 'text-purple-600'
    },
    drive_d: {
      activeBg: 'bg-amber-50 border-amber-500 text-amber-900 ring-2 ring-amber-400/40',
      inactiveBg: 'bg-white border-slate-200 text-slate-700 hover:border-amber-300 hover:bg-amber-50/40',
      badge: 'bg-amber-600 text-white',
      accent: 'text-amber-600'
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <HardDrive className="w-3.5 h-3.5 text-blue-600" />
          <span>{label}</span>
          <span className="text-[10px] font-normal text-slate-500">(Choose Drive)</span>
        </label>
        <span className="text-[10px] font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
          💾 {value?.replace('_', ' ').toUpperCase()} SELECTED
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {activeDrives.map((d) => {
          const isSelected = value === d.id;
          const theme = driveThemes[d.id] || driveThemes.drive_a;

          return (
            <button
              key={d.id}
              type="button"
              onClick={() => onChange && onChange(d.id)}
              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between relative ${
                isSelected ? theme.activeBg : theme.inactiveBg
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className={`text-[11px] font-black tracking-tight ${isSelected ? theme.accent : 'text-slate-900'}`}>
                  {d.name}
                </span>
                {isSelected ? (
                  <CheckCircle2 className={`w-3.5 h-3.5 ${theme.accent}`} />
                ) : (
                  <span className="text-[9px] font-bold text-slate-400">15 GB</span>
                )}
              </div>
              <p className="text-[10px] text-slate-500 leading-tight truncate">
                {d.label}
              </p>
              <div className="mt-1 flex items-center justify-between">
                <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${isSelected ? theme.badge : 'bg-slate-100 text-slate-600'}`}>
                  15 GB
                </span>
                <span className="text-[9px] font-mono text-slate-400">G-Drive</span>
              </div>
            </button>
          );
        })}
      </div>

      {helpText && (
        <p className="text-[10px] text-slate-500 italic">
          {helpText}
        </p>
      )}
    </div>
  );
}
