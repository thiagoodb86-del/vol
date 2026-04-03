import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User, Shield, Eye, EyeOff, ChevronDown, ArrowRight, Sparkles } from 'lucide-react';
import { ToastType } from '../Toast';
import { Logo } from '../Logo';
import { UserRoles } from '../../types';

interface LoginViewProps {
  onLogin: (user: string, role: string) => void;
  addToast: (msg: string, type: ToastType) => void;
}

export function LoginView({ onLogin, addToast }: LoginViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [sessionType, setSessionType] = useState<string>(UserRoles.ADMIN);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const sessionOptions = [
    UserRoles.ADMIN,
    UserRoles.SALES,
    UserRoles.DRIVER
  ];

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      addToast('Por favor, preencha todos os campos.', 'warning');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password: password.trim(), role: sessionType })
      });

      if (response.ok) {
        const data = await response.json();
        onLogin(data.user, data.role || sessionType);
      } else {
        addToast('Credenciais inválidas ou privilégios incorretos.', 'error');
      }
    } catch (error) {
      console.error('Login error:', error);
      addToast('Erro ao conectar ao servidor.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center p-6">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-voltim-accent/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-voltim-purple/10 rounded-full blur-[120px]" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-lg relative z-10"
      >
        <div className="flex flex-col items-center mb-8">
          <Logo className="w-64 md:w-80" />
        </div>

        <div className="glass-card p-6 md:p-12 bg-white/5 border-white/10 backdrop-blur-3xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
            <div>
              <h2 className="text-xl md:text-2xl font-black text-white">Acesso Restrito</h2>
              <p className="text-slate-400 text-[10px] md:text-xs font-medium">Autenticação perante servidores Voltim.</p>
            </div>
            <button 
              type="button"
              onClick={() => onLogin('Visitante', UserRoles.ADMIN)}
              className="bg-voltim-accent/10 border border-voltim-accent/20 text-voltim-accent px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-voltim-accent hover:text-voltim-dark transition-all w-fit"
            >
              Entrar Direto (Demo)
            </button>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-3">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Utilizador</label>
              <div className="relative group">
                <User className="absolute left-6 top-1/2 -translate-y-1/2 text-voltim-accent" size={20} />
                <input 
                  type="text" 
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Digite o utilizador..."
                  className="w-full pl-16 pr-6 py-5 bg-slate-800/50 border border-white/20 rounded-2xl focus:outline-none focus:border-voltim-accent focus:ring-4 focus:ring-voltim-accent/10 transition-all font-bold text-white placeholder:text-slate-500"
                />
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Senha de Acesso</label>
              <div className="relative group">
                <Shield className="absolute left-6 top-1/2 -translate-y-1/2 text-voltim-accent" size={20} />
                <input 
                  type={showPassword ? "text" : "password"} 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Digite a senha..."
                  className="w-full pl-16 pr-14 py-5 bg-slate-800/50 border border-white/20 rounded-2xl focus:outline-none focus:border-voltim-accent focus:ring-4 focus:ring-voltim-accent/10 transition-all font-bold text-white placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-400 hover:text-voltim-accent transition-colors"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Tipo de Sessão (Privilégios)</label>
              <div className="relative">
                <button 
                  type="button"
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className="w-full px-8 py-5 bg-slate-800/50 border border-white/20 rounded-2xl flex items-center justify-between text-white font-bold text-sm hover:bg-slate-800 transition-all"
                >
                  <div className="flex items-center gap-4">
                    <Shield size={20} className="text-voltim-accent" />
                    {sessionType}
                  </div>
                  <ChevronDown size={20} className={`text-slate-400 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                <AnimatePresence>
                  {isDropdownOpen && (
                    <motion.div 
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="absolute top-full left-0 w-full mt-3 bg-slate-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-20"
                    >
                      {sessionOptions.map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => {
                            setSessionType(option);
                            setIsDropdownOpen(false);
                          }}
                          className={`w-full px-8 py-5 text-left text-sm font-bold transition-all border-b border-white/5 last:border-0 ${sessionType === option ? 'bg-voltim-accent text-voltim-dark' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
                        >
                          {option}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <button 
              type="submit"
              disabled={isLoading}
              className="w-full py-6 bg-voltim-accent text-voltim-dark rounded-2xl font-black text-sm uppercase tracking-[0.2em] flex items-center justify-center gap-4 hover:bg-white hover:scale-[1.02] active:scale-[0.98] transition-all shadow-2xl shadow-voltim-accent/20 mt-6 disabled:opacity-50"
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-voltim-dark border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <ArrowRight size={20} /> Entrar no Sistema
                </>
              )}
            </button>

            <div className="relative flex items-center py-2">
              <div className="flex-grow border-t border-white/10"></div>
              <span className="flex-shrink mx-4 text-[10px] font-black text-slate-600 uppercase tracking-widest">ou</span>
              <div className="flex-grow border-t border-white/10"></div>
            </div>

            <button 
              type="button"
              onClick={() => onLogin('Visitante', UserRoles.ADMIN)}
              className="w-full py-4 bg-white/5 border border-white/10 text-white rounded-2xl font-bold text-[10px] uppercase tracking-[0.2em] flex items-center justify-center gap-3 hover:bg-white/10 transition-all"
            >
              <Sparkles size={16} className="text-voltim-accent" /> Entrar como Visitante (Demo)
            </button>
          </form>

          {/* Access Hints */}
          <div className="mt-8 pt-8 border-t border-white/10">
            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4 text-center">Acessos Rápidos (Demonstração)</p>
            <div className="grid grid-cols-1 gap-3">
              <div className="bg-white/5 p-4 rounded-xl border border-white/5 flex justify-between items-center">
                <div>
                  <p className="text-[10px] font-bold text-voltim-accent uppercase">Administrador</p>
                  <p className="text-xs text-white font-mono">admin / voltim2024</p>
                </div>
                <button 
                  onClick={() => { setUsername('admin'); setPassword('voltim2024'); setSessionType(UserRoles.ADMIN); }}
                  className="text-[10px] font-bold text-slate-400 hover:text-white uppercase tracking-widest"
                >
                  Usar
                </button>
              </div>
              <div className="bg-white/5 p-4 rounded-xl border border-white/5 flex justify-between items-center">
                <div>
                  <p className="text-[10px] font-bold text-voltim-accent uppercase">Vendas</p>
                  <p className="text-xs text-white font-mono">vendas / voltim2024</p>
                </div>
                <button 
                  onClick={() => { setUsername('vendas'); setPassword('voltim2024'); setSessionType(UserRoles.SALES); }}
                  className="text-[10px] font-bold text-slate-400 hover:text-white uppercase tracking-widest"
                >
                  Usar
                </button>
              </div>
              <div className="bg-white/5 p-4 rounded-xl border border-white/5 flex justify-between items-center">
                <div>
                  <p className="text-[10px] font-bold text-voltim-accent uppercase">Motorista</p>
                  <p className="text-xs text-white font-mono">motorista / voltim2024</p>
                </div>
                <button 
                  onClick={() => { setUsername('motorista'); setPassword('voltim2024'); setSessionType(UserRoles.DRIVER); }}
                  className="text-[10px] font-bold text-slate-400 hover:text-white uppercase tracking-widest"
                >
                  Usar
                </button>
              </div>
            </div>
          </div>
        </div>
        
        <p className="text-center mt-10 text-slate-600 text-[10px] font-black uppercase tracking-[0.4em]">
          © 2026 VOLTIM LOGISTICS SYSTEMS
        </p>
      </motion.div>
    </div>
  );
}
