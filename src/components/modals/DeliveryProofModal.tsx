import React, { useState, useRef } from 'react';
import { CheckCircle2, X, RotateCcw, Camera } from 'lucide-react';
import { motion } from 'motion/react';
import SignatureCanvas from 'react-signature-canvas';
import { Order } from '../../types';

interface DeliveryProofModalProps {
  order: Order;
  onClose: () => void;
  onSave: (proof: Order['deliveryProof']) => void;
}

export function DeliveryProofModal({ order, onClose, onSave }: DeliveryProofModalProps) {
  const sigCanvas = useRef<SignatureCanvas>(null);
  const [proof, setProof] = useState({
    responsible: '',
    doc: '',
    notes: '',
    signature: '',
    photo: 'https://picsum.photos/seed/delivery/400/300',
    timestamp: new Date().toLocaleString('pt-BR')
  });

  const clearSignature = () => {
    sigCanvas.current?.clear();
    setProof({ ...proof, signature: '' });
  };

  const handleSave = () => {
    const signatureData = sigCanvas.current?.getTrimmedCanvas().toDataURL('image/png');
    onSave({
      ...proof,
      signature: signatureData || '',
      timestamp: new Date().toLocaleString('pt-BR')
    } as any);
  };

  return (
    <div className="fixed inset-0 bg-voltim-dark/60 dark:bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center md:p-6">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white dark:bg-slate-900 w-full h-full md:h-auto md:max-h-[90vh] md:max-w-lg md:rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col border border-transparent dark:border-slate-800"
      >
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-voltim-green/10 dark:bg-emerald-900/20 rounded-2xl flex items-center justify-center text-voltim-green dark:text-emerald-400">
              <CheckCircle2 size={24} />
            </div>
            <div>
              <h3 className="text-xl font-black text-voltim-dark dark:text-slate-100 tracking-tight">Comprovativo de Entrega</h3>
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">{order.entityName}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-10 h-10 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="p-8 space-y-6">
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Responsável Receção</label>
              <input 
                type="text" 
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-green/20"
                value={proof.responsible}
                onChange={e => setProof({...proof, responsible: e.target.value})}
                placeholder="Nome completo"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Documento (RG/CPF)</label>
              <input 
                type="text" 
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-green/20"
                value={proof.doc}
                onChange={e => setProof({...proof, doc: e.target.value})}
                placeholder="000.000.000-00"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Observações da Entrega</label>
            <textarea 
              className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-green/20 min-h-[100px]"
              value={proof.notes}
              onChange={e => setProof({...proof, notes: e.target.value})}
              placeholder="Ex: Deixado na portaria, conferido pelo cliente..."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Foto do Local/Carga</span>
                <label className="text-voltim-purple dark:text-purple-400 hover:underline flex items-center gap-1 cursor-pointer text-[10px] font-black uppercase tracking-widest">
                  <Camera size={10} /> Tirar Foto
                  <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onloadend = () => {
                        const img = new Image();
                        img.onload = () => {
                          const canvas = document.createElement('canvas');
                          const ctx = canvas.getContext('2d');
                          if (!ctx) return;
                          
                          canvas.width = img.width;
                          canvas.height = img.height;
                          ctx.drawImage(img, 0, 0);
                          
                          const addWatermark = (lat?: number, lng?: number) => {
                            ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
                            ctx.fillRect(0, canvas.height - 80, canvas.width, 80);
                            
                            ctx.fillStyle = 'white';
                            ctx.font = 'bold 24px sans-serif';
                            const timestamp = new Date().toLocaleString('pt-BR');
                            ctx.fillText(`Data/Hora: ${timestamp}`, 20, canvas.height - 45);
                            
                            if (lat && lng) {
                              ctx.fillText(`GPS: ${lat.toFixed(6)}, ${lng.toFixed(6)}`, 20, canvas.height - 15);
                            } else {
                              ctx.fillText(`GPS: Localização não disponível`, 20, canvas.height - 15);
                            }
                            
                            setProof({...proof, photo: canvas.toDataURL('image/jpeg', 0.8)});
                          };

                          if ('geolocation' in navigator) {
                            navigator.geolocation.getCurrentPosition(
                              (position) => addWatermark(position.coords.latitude, position.coords.longitude),
                              () => addWatermark(),
                              { timeout: 5000 }
                            );
                          } else {
                            addWatermark();
                          }
                        };
                        img.src = reader.result as string;
                      };
                      reader.readAsDataURL(file);
                    }
                  }} />
                </label>
              </div>
              <label className="aspect-video bg-slate-100 dark:bg-slate-950 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-600 overflow-hidden relative group cursor-pointer block">
                {proof.photo ? <img src={proof.photo} className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : null}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                   <span className="text-white text-[10px] font-black uppercase tracking-widest">Alterar Foto</span>
                </div>
                <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onloadend = () => {
                      const img = new Image();
                      img.onload = () => {
                        const canvas = document.createElement('canvas');
                        const ctx = canvas.getContext('2d');
                        if (!ctx) return;
                        
                        // Set canvas size to image size
                        canvas.width = img.width;
                        canvas.height = img.height;
                        
                        // Draw original image
                        ctx.drawImage(img, 0, 0);
                        
                        // Add Geotagging and Timestamp
                        const addWatermark = (lat?: number, lng?: number) => {
                          ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
                          ctx.fillRect(0, canvas.height - 80, canvas.width, 80);
                          
                          ctx.fillStyle = 'white';
                          ctx.font = 'bold 24px sans-serif';
                          const timestamp = new Date().toLocaleString('pt-BR');
                          ctx.fillText(`Data/Hora: ${timestamp}`, 20, canvas.height - 45);
                          
                          if (lat && lng) {
                            ctx.fillText(`GPS: ${lat.toFixed(6)}, ${lng.toFixed(6)}`, 20, canvas.height - 15);
                          } else {
                            ctx.fillText(`GPS: Localização não disponível`, 20, canvas.height - 15);
                          }
                          
                          setProof({...proof, photo: canvas.toDataURL('image/jpeg', 0.8)});
                        };

                        if ('geolocation' in navigator) {
                          navigator.geolocation.getCurrentPosition(
                            (position) => addWatermark(position.coords.latitude, position.coords.longitude),
                            () => addWatermark(),
                            { timeout: 5000 }
                          );
                        } else {
                          addWatermark();
                        }
                      };
                      img.src = reader.result as string;
                    };
                    reader.readAsDataURL(file);
                  }
                }} />
              </label>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center justify-between">
                <span>Assinatura Digital</span>
                <button 
                  onClick={clearSignature}
                  className="text-red-500 hover:underline flex items-center gap-1"
                >
                  <RotateCcw size={10} /> Limpar
                </button>
              </label>
              <div className="aspect-video bg-white dark:bg-slate-200 rounded-2xl border-2 border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-400 overflow-hidden">
                <SignatureCanvas 
                  ref={sigCanvas}
                  penColor="#141414"
                  canvasProps={{
                    className: 'w-full h-full cursor-crosshair',
                    style: { width: '100%', height: '100%' }
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="p-8 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800 flex gap-4">
          <button 
            onClick={onClose}
            className="flex-1 py-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl font-black text-sm uppercase tracking-widest text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
          >
            Cancelar
          </button>
          <button 
            onClick={handleSave}
            className="flex-1 py-4 bg-voltim-green text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-emerald-600 transition-all shadow-xl shadow-voltim-green/20 flex items-center justify-center gap-3"
          >
            <CheckCircle2 size={20} /> Finalizar Entrega
          </button>
        </div>
      </motion.div>
    </div>
  );
}
