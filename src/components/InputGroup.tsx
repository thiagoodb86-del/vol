import React from 'react';
import { ChevronDown } from 'lucide-react';

interface InputGroupProps {
  label: string;
  value: string;
  icon?: any;
  select?: boolean;
}

export function InputGroup({ label, value, icon: Icon, select = false }: InputGroupProps) {
  return (
    <div className="space-y-2">
      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{label}</label>
      <div className="relative">
        {Icon && <Icon className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" size={16} />}
        <div className={`w-full ${Icon ? 'pl-12' : 'px-6'} pr-10 py-3 bg-white border border-slate-200 rounded-xl font-bold text-slate-700 text-xs flex items-center justify-between shadow-sm`}>
          {value || '--'}
          {select && <ChevronDown size={14} className="text-slate-400" />}
        </div>
      </div>
    </div>
  );
}
