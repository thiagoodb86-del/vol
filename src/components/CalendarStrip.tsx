import React, { useState } from 'react';

export function CalendarStrip() {
  const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const today = new Date();
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth());
  const [selectedDay, setSelectedDay] = useState(today.getDate());

  const getDaysInMonth = (month: number, year: number) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const daysInMonth = getDaysInMonth(selectedMonth, today.getFullYear());

  return (
    <div className="space-y-6 mb-12">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-black text-voltim-dark dark:text-slate-100 uppercase tracking-[0.2em]">Calendário Operacional</h3>
        <div className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest bg-slate-100 dark:bg-slate-900 px-4 py-1.5 rounded-full border border-slate-200 dark:border-slate-800">
          {months[selectedMonth]} {today.getFullYear()}
        </div>
      </div>
      
      {/* Months Line */}
      <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1 pb-2">
        {months.map((month, idx) => (
          <button
            key={month}
            onClick={() => setSelectedMonth(idx)}
            className={`px-0.5 py-1.5 rounded-lg text-[7px] sm:text-[8px] xl:text-[9px] font-black uppercase tracking-tighter sm:tracking-widest transition-all text-center border ${selectedMonth === idx ? 'bg-voltim-dark dark:bg-slate-800 text-voltim-accent border-voltim-dark dark:border-slate-700 shadow-md shadow-voltim-dark/10' : 'bg-white dark:bg-slate-900 text-slate-400 dark:text-slate-500 border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700'}`}
          >
            {month}
          </button>
        ))}
      </div>
      
      {/* Days Line */}
      <div className="grid grid-cols-7 sm:grid-cols-10 md:grid-cols-15 lg:grid-cols-[repeat(auto-fit,minmax(32px,1fr))] gap-1 pb-4">
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
          const date = new Date(today.getFullYear(), selectedMonth, day);
          const weekday = date.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
          const isToday = day === today.getDate() && selectedMonth === today.getMonth();
          const isSelected = day === selectedDay;

          return (
            <button 
              key={day}
              onClick={() => setSelectedDay(day)}
              className={`flex flex-col items-center justify-center h-16 rounded-lg border transition-all ${isSelected ? 'bg-voltim-purple text-white border-voltim-purple shadow-lg shadow-voltim-purple/10 scale-105 z-10' : 'bg-white dark:bg-slate-900 text-slate-400 dark:text-slate-500 border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700'} ${isToday && !isSelected ? 'ring-2 ring-voltim-purple ring-offset-2 dark:ring-offset-slate-950' : ''}`}
            >
              <span className="text-[7px] font-bold uppercase tracking-tighter mb-0.5 opacity-70">{weekday}</span>
              <span className="text-lg font-black leading-none">{day}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
