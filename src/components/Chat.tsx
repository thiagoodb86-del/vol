import React, { useState, useEffect, useRef } from 'react';
import { Send, X, MessageCircle, User, Clock, Camera, Image as ImageIcon, Hash, Lock, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../lib/supabase';

interface Message {
  id: string;
  user: string;
  role: string;
  text: string;
  image?: string;
  timestamp: string;
  room: string;
}

interface ChatProps {
  currentUser: string;
  userRole: string;
  isMobile?: boolean;
}

const ROOMS = [
  { id: 'public', name: 'Geral', icon: Hash, color: 'bg-voltim-purple' },
  { id: 'logistics', name: 'Logística', icon: Lock, color: 'bg-blue-600' },
  { id: 'sales', name: 'Vendas', icon: Lock, color: 'bg-emerald-600' },
];

export default function Chat({ currentUser, userRole, isMobile = false }: ChatProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeRoom, setActiveRoom] = useState('public');
  const [showRoomSelector, setShowRoomSelector] = useState(false);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const channelRef = useRef<any>(null);

  useEffect(() => {
    if (!supabase) return;

    // Leave previous channel if exists
    if (channelRef.current && supabase) {
      supabase.removeChannel(channelRef.current).catch(console.error);
    }

    // Join new room channel
    const channel = supabase.channel(`chat:${activeRoom}`);
    
    channel
      .on('broadcast', { event: 'message' }, ({ payload }) => {
        setMessages((prev) => [...prev, payload]);
        if (!isOpen) {
          setUnreadCount((prev) => prev + 1);
        }
      })
      .subscribe();

    channelRef.current = channel;
    setMessages([]); // Clear messages on room change (ephemeral broadcast)

    return () => {
      if (channelRef.current && supabase) {
        supabase.removeChannel(channelRef.current).catch(console.error);
      }
    };
  }, [activeRoom, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setUnreadCount(0);
      scrollToBottom();
    }
  }, [isOpen, messages]);

  const scrollToBottom = () => {
    setTimeout(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }
    }, 100);
  };

  const handleSendMessage = async (e?: React.FormEvent, imageUrl?: string) => {
    if (e) e.preventDefault();
    if (!message.trim() && !imageUrl) return;
    if (!channelRef.current) return;

    const msgData: Message = {
      id: Math.random().toString(36).substring(7),
      user: currentUser,
      role: userRole,
      text: message.trim(),
      image: imageUrl,
      timestamp: new Date().toISOString(),
      room: activeRoom
    };

    // Optimistic update
    setMessages((prev) => [...prev, msgData]);
    setMessage('');

    // Broadcast to others
    try {
      await channelRef.current.send({
        type: 'broadcast',
        event: 'message',
        payload: msgData
      });
    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      handleSendMessage(undefined, base64String).catch(err => console.error("Error sending image message:", err));
      setIsUploading(false);
    };
    reader.readAsDataURL(file);
  };

  const currentRoom = ROOMS.find(r => r.id === activeRoom) || ROOMS[0];

  return (
    <>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`fixed z-50 bg-voltim-purple text-white p-4 rounded-full shadow-2xl shadow-voltim-purple/40 transition-all active:scale-95 ${
          isMobile ? 'bottom-24 right-6' : 'bottom-8 right-8'
        }`}
      >
        <div className="relative">
          <MessageCircle size={24} />
          {unreadCount > 0 && (
            <span className="absolute -top-2 -right-2 bg-voltim-accent text-voltim-dark text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center border-2 border-voltim-purple">
              {unreadCount}
            </span>
          )}
        </div>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20, x: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0, x: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20, x: 20 }}
            className={`fixed z-50 bg-white shadow-2xl border border-slate-100 flex flex-col overflow-hidden ${
              isMobile 
                ? 'inset-0 rounded-none' 
                : 'bottom-24 right-8 w-96 h-[600px] rounded-3xl'
            }`}
          >
            {/* Header */}
            <div className="bg-voltim-dark text-white p-4 flex items-center justify-between relative z-10">
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => setShowRoomSelector(!showRoomSelector)}
                  className="flex items-center gap-2 bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-xl transition-all"
                >
                  <currentRoom.icon size={16} className="text-voltim-accent" />
                  <span className="text-xs font-black uppercase tracking-widest">{currentRoom.name}</span>
                  <ChevronDown size={14} className={`transition-transform ${showRoomSelector ? 'rotate-180' : ''}`} />
                </button>
              </div>
              <button onClick={() => setIsOpen(false)} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                <X size={20} />
              </button>

              {/* Room Selector Dropdown */}
              <AnimatePresence>
                {showRoomSelector && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="absolute top-full left-4 mt-2 w-48 bg-white rounded-2xl shadow-2xl border border-slate-100 p-2 text-slate-900"
                  >
                    {ROOMS.map((room) => (
                      <button
                        key={room.id}
                        onClick={() => {
                          setActiveRoom(room.id);
                          setShowRoomSelector(false);
                        }}
                        className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${
                          activeRoom === room.id ? 'bg-slate-100 text-voltim-purple' : 'hover:bg-slate-50'
                        }`}
                      >
                        <room.icon size={16} />
                        <span className="text-xs font-bold">{room.name}</span>
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Messages Area */}
            <div 
              ref={scrollRef}
              className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50"
            >
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-2">
                  <MessageCircle size={48} className="opacity-10" />
                  <p className="text-xs font-bold uppercase tracking-widest">Nenhuma mensagem em {currentRoom.name}</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMe = msg.user === currentUser;
                  return (
                    <div 
                      key={msg.id} 
                      className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                    >
                      <div className={`flex items-center gap-2 mb-1 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{msg.user}</span>
                        <span className="text-[8px] font-bold text-slate-300">{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <div 
                        className={`max-w-[85%] p-3 rounded-2xl text-sm shadow-sm ${
                          isMe 
                            ? 'bg-voltim-purple text-white rounded-tr-none' 
                            : 'bg-white text-slate-700 border border-slate-100 rounded-tl-none'
                        }`}
                      >
                        {msg.image && (
                          <img 
                            src={msg.image} 
                            alt="Sent image" 
                            className="rounded-xl mb-2 max-w-full h-auto border border-white/10"
                            referrerPolicy="no-referrer"
                          />
                        )}
                        {msg.text && <p className="leading-relaxed">{msg.text}</p>}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Input Area */}
            <div className="p-4 bg-white border-t border-slate-100 space-y-3">
              <form onSubmit={handleSendMessage} className="flex gap-2">
                <div className="flex-1 relative">
                  <input 
                    type="text" 
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Digite sua mensagem..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-4 pr-12 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-voltim-purple/20 transition-all font-medium"
                  />
                  <button 
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-voltim-purple transition-colors"
                  >
                    <Camera size={20} />
                  </button>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    className="hidden" 
                    accept="image/*" 
                    onChange={handleImageUpload}
                  />
                </div>
                <button 
                  type="submit"
                  disabled={!message.trim() || isUploading}
                  className="bg-voltim-purple text-white p-3 rounded-2xl shadow-lg shadow-voltim-purple/20 active:scale-95 transition-all disabled:opacity-50 disabled:active:scale-100"
                >
                  <Send size={20} />
                </button>
              </form>
              {isUploading && (
                <div className="flex items-center gap-2 text-[10px] font-black text-voltim-purple uppercase tracking-widest animate-pulse">
                  <ImageIcon size={12} /> Enviando imagem...
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
