import React, { useState } from 'react';
import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface LogoProps {
  className?: string;
  showText?: boolean;
  lightText?: boolean;
}

export function Logo({ className = "", showText = true, lightText = false }: LogoProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  const logoUrl = "https://voltim.com.br/wp-content/uploads/2022/06/logo_voltim.jpg";

  return (
    <>
      <div 
        className={`cursor-pointer group transition-all relative ${className}`}
        onClick={() => setIsExpanded(true)}
      >
        <img 
          src={logoUrl} 
          alt="Voltim Logo" 
          className="w-full h-auto block rounded-xl shadow-2xl border border-white/10 group-hover:scale-105 transition-transform bg-white p-4" 
          referrerPolicy="no-referrer" 
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = 'none';
            const fallback = (e.target as HTMLImageElement).nextElementSibling as HTMLElement;
            if (fallback) fallback.style.display = 'flex';
          }}
        />
        <div className="hidden absolute inset-0 items-center justify-center bg-voltim-dark rounded-xl border border-white/10 flex-col">
          <span className="text-voltim-accent font-black text-xl tracking-tighter">VOLTIM</span>
          <span className="text-[8px] text-white/50 font-bold uppercase tracking-widest">Logística</span>
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-xl flex items-center justify-center p-6 cursor-pointer"
            onClick={() => setIsExpanded(false)}
          >
            <button 
              className="absolute top-8 right-8 text-white/50 hover:text-white transition-colors z-10"
              onClick={(e) => {
                e.stopPropagation();
                setIsExpanded(false);
              }}
            >
              <X size={40} />
            </button>

            <motion.div 
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              className="relative w-full max-w-3xl aspect-square rounded-[3rem] shadow-2xl border border-white/20 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <img 
                src={logoUrl} 
                alt="Voltim Logo Expandido" 
                className="w-full h-full object-contain bg-slate-950" 
                referrerPolicy="no-referrer" 
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
