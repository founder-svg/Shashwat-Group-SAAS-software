import React, { useMemo, useState } from 'react';
import { HardDrive, CheckCircle2, ShieldAlert, Zap, RotateCcw } from 'lucide-react';
import { MULTI_DRIVES, driveService } from '../services/driveService';

export default function DriveSelector({
  value = 'drive_a',
  selectedDrive = null,
  onChange,
  label = 'Cloud Storage Target Drive',
  helpText = 'Sequential failover chain: Drive A -> B -> C -> D -> E -> F -> G -> H. Files store in secure cloud folders per drive.'
}) {
  const [chainTick, setChainTick] = useState(0);
  const currentValue = selectedDrive || value || 'drive_a';
  const activeDrives = MULTI_DRIVES.filter(d => !d.is_recycle_bin);
  const hierarchy = useMemo(() => driveService.getChainHierarchy(), [currentValue, chainTick]);
  const states = useMemo(() => driveService.getChainStates(), [currentValue, chainTick]);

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
    },
    drive_e: {
      activeBg: 'bg-cyan-50 border-cyan-500 text-cyan-900 ring-2 ring-cyan-400/40',
      inactiveBg: 'bg-white border-slate-200 text-slate-700 hover:border-cyan-300 hover:bg-cyan-50/40',
      badge: 'bg-cyan-600 text-white',
      accent: 'text-cyan-600'
    },
    drive_f: {
      activeBg: 'bg-indigo-50 border-indigo-500 text-indigo-900 ring-2 ring-indigo-400/40',
      inactiveBg: 'bg-white border-slate-200 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40',
      badge: 'bg-indigo-600 text-white',
      accent: 'text-indigo-600'
    },
    drive_g: {
      activeBg: 'bg-lime-50 border-lime-500 text-lime-900 ring-2 ring-lime-400/40',
      inactiveBg: 'bg-white border-slate-200 text-slate-700 hover:border-lime-300 hover:bg-lime-50/40',
      badge: 'bg-lime-600 text-white',
      accent: 'text-lime-600'
    },
    drive_h: {
      activeBg: 'bg-fuchsia-50 border-fuchsia-500 text-fuchsia-900 ring-2 ring-fuchsia-400/40',
      inactiveBg: 'bg-white border-slate-200 text-slate-700 hover:border-fuchsia-300 hover:bg-fuchsia-50/40',
      badge: 'bg-fuchsia-600 text-white',
      accent: 'text-fuchsia-600'
    }
  };

  const isSelectedDriveFull = !!(states[currentValue]?.is_full || states[currentValue]?.simulated_full);

  const handleResetChain = () => {
    driveService.resetDriveChain();
    setChainTick((t) => t + 1);
    if (onChange) onChange('drive_a');
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <HardDrive className="w-3.5 h-3.5 text-blue-600" />
          <span>{label}</span>
          <span className="text-[10px] font-normal text-slate-500">(Chain Cascade)</span>
        </label>

        <div className="flex items-center gap-1.5">
          {hierarchy.allDrivesFull || !hierarchy.primaryDriveId ? (
            <button
              type="button"
              onClick={handleResetChain}
              className="text-[10px] font-mono font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 px-2 py-0.5 rounded border border-rose-300 flex items-center gap-1 cursor-pointer"
              title="Reset Drive A-H full status back to Drive A active"
            >
              <RotateCcw className="w-3 h-3" />
              <span>ALL DRIVES FULL • RESET TO DRIVE A</span>
            </button>
          ) : (
            <span className="text-[10px] font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 flex items-center gap-1">
              <Zap className="w-3 h-3 text-amber-500" />
              <span>ACTIVE PRIMARY: {hierarchy.primaryDriveId.replace('_', ' ').toUpperCase()}</span>
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {activeDrives.map((d) => {
          const isSelected = currentValue === d.id;
          const isFull = !!(states[d.id]?.is_full || states[d.id]?.simulated_full);
          const isPrimary = hierarchy.primaryDriveId === d.id;
          const isSecondary = hierarchy.secondaryDriveId === d.id;
          const isArchive = hierarchy.archiveDriveId === d.id;
          const isCold = hierarchy.coldBackupDriveId === d.id;

          const theme = driveThemes[d.id] || driveThemes.drive_a;

          let roleTag = isPrimary ? 'PRIMARY' : isSecondary ? 'SECONDARY' : isArchive ? 'ARCHIVE' : isCold ? 'COLD BACKUP' : 'STANDBY';
          let roleTagColor = isPrimary ? 'bg-emerald-600 text-white' : isSecondary ? 'bg-blue-600 text-white' : isArchive ? 'bg-purple-600 text-white' : 'bg-slate-600 text-white';

          if (isFull) {
            roleTag = 'FULL (LOCKED)';
            roleTagColor = 'bg-rose-600 text-white';
          }

          return (
            <button
              key={d.id}
              type="button"
              onClick={() => onChange && onChange(d.id)}
              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between relative ${
                isFull 
                  ? 'bg-rose-50/60 border-rose-300 text-slate-700 opacity-90'
                  : isSelected 
                    ? theme.activeBg 
                    : theme.inactiveBg
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className={`text-[11px] font-black tracking-tight ${isSelected ? theme.accent : 'text-slate-900'}`}>
                  {d.name}
                </span>
                {isSelected ? (
                  <CheckCircle2 className={`w-3.5 h-3.5 ${isFull ? 'text-rose-600' : theme.accent}`} />
                ) : (
                  <span className="text-[9px] font-bold text-slate-400">25 GB pool</span>
                )}
              </div>

              <div className="my-0.5">
                <span className={`text-[8.5px] font-black uppercase px-1.5 py-0.5 rounded tracking-wider block text-center ${roleTagColor}`}>
                  {roleTag}
                </span>
              </div>

              <div className="mt-1 flex items-center justify-between">
                <span className="text-[9px] font-bold text-slate-500">
                  {isFull ? 'Space 0 MB' : 'Available'}
                </span>
                <span className="text-[9px] font-mono text-slate-400">Cloud Storage</span>
              </div>
            </button>
          );
        })}
      </div>

      {(isSelectedDriveFull || hierarchy.allDrivesFull) && (
        <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-semibold animate-in fade-in">
          <div className="flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            {hierarchy.allDrivesFull || !hierarchy.primaryDriveId ? (
              <span>
                All Cloud Drives (A–H) are currently marked FULL. Reset the drive chain to re-enable cloud saving.
              </span>
            ) : (
              <span>
                {currentValue.replace('_', ' ').toUpperCase()} is marked FULL. The chain will automatically failover and store this record on <strong>{hierarchy.primaryDriveId.replace('_', ' ').toUpperCase()}</strong>.
              </span>
            )}
          </div>
          {(hierarchy.allDrivesFull || !hierarchy.primaryDriveId) && (
            <button
              type="button"
              onClick={handleResetChain}
              className="px-2 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold shrink-0 cursor-pointer"
            >
              Reset Drives
            </button>
          )}
        </div>
      )}

      {helpText && !isSelectedDriveFull && !hierarchy.allDrivesFull && (
        <p className="text-[10px] text-slate-500 italic">
          {helpText}
        </p>
      )}
    </div>
  );
}
