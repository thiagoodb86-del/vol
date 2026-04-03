import React, { useState } from 'react';
import { Sparkles, Send } from 'lucide-react';
import { motion } from 'motion/react';

export function AIView() {
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant', content: string }[]>([
    { role: 'assistant', content: 'Saudações! Eu sou o Agente Voltim Inteligente. Como posso prestar auxílio à frota hoje? Use as minhas capacidades para calcular lotação, estudar rotas ou elaborar textos para clientes.' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = { role: 'user' as const, content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: input })
      });

      if (!response.ok) {
        throw new Error('Failed to get AI response');
      }

      const data = await response.json();
      const assistantMessage = { role: 'assistant' as const, content: data.text || "Desculpe, não consegui processar sua solicitação." };
      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error("Erro no chat IA:", error);
      setMessages(prev => [...prev, { role: 'assistant', content: "Houve um erro ao conectar com o servidor de IA. Por favor, tente novamente." }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="glass-card overflow-hidden h-[calc(100vh-250px)] flex flex-col dark:bg-slate-900 dark:border-slate-800">
      <div className="bg-voltim-dark dark:bg-slate-950 p-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-voltim-accent/20 rounded-xl flex items-center justify-center text-voltim-accent border border-voltim-accent/30">
            <Sparkles size={24} />
          </div>
          <div>
            <h3 className="font-bold text-white">Agente Voltim Inteligente</h3>
            <p className="text-xs text-white/50">Plataforma Logística e Auxiliar</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          <span className="text-[10px] font-bold text-white/50 uppercase tracking-widest">Ativo</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/30 dark:bg-slate-900/50">
        {messages.map((msg, i) => (
          <motion.div 
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div className={`max-w-[80%] p-4 rounded-2xl shadow-sm ${
              msg.role === 'user' 
                ? 'bg-voltim-purple text-white rounded-tr-none' 
                : 'bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-tl-none'
            }`}>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
            </div>
          </motion.div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 p-4 rounded-2xl rounded-tl-none shadow-sm flex gap-2">
              <div className="w-2 h-2 bg-slate-300 dark:bg-slate-600 rounded-full animate-bounce" />
              <div className="w-2 h-2 bg-slate-300 dark:bg-slate-600 rounded-full animate-bounce delay-75" />
              <div className="w-2 h-2 bg-slate-300 dark:bg-slate-600 rounded-full animate-bounce delay-150" />
            </div>
          </div>
        )}
      </div>

      <div className="p-6 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="relative max-w-4xl mx-auto">
          <input 
            type="text" 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Escreva a sua mensagem aqui..." 
            className="w-full pl-6 pr-14 py-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl focus:outline-none focus:ring-2 focus:ring-voltim-accent/20 transition-all text-sm dark:text-slate-200"
          />
          <button 
            onClick={handleSend}
            disabled={isLoading || !input.trim()}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-3 bg-voltim-dark dark:bg-slate-800 text-voltim-accent rounded-xl hover:bg-slate-800 dark:hover:bg-slate-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}
