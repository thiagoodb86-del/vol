import React, { useState } from 'react';
import { 
  DndContext, 
  closestCorners, 
  KeyboardSensor, 
  PointerSensor, 
  useSensor, 
  useSensors,
  DragOverlay,
  defaultDropAnimationSideEffects,
  DragStartEvent,
  DragEndEvent,
  DragOverEvent,
} from '@dnd-kit/core';
import { 
  arrayMove, 
  SortableContext, 
  sortableKeyboardCoordinates, 
  verticalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Order, OrderStatus } from '../types';
import { Package, Flame, MoreVertical, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface KanbanBoardProps {
  orders: Order[];
  onMoveStatus: (orderId: string, nextStatus: OrderStatus) => void | Promise<void>;
  onEdit: (order: Order) => void;
}

const COLUMNS = [
  { id: OrderStatus.VENDAS, title: '0. Vendas', color: 'bg-blue-50 dark:bg-blue-900/10' },
  { id: OrderStatus.PRODUCAO, title: '1. Produção', color: 'bg-indigo-50 dark:bg-indigo-900/10' },
  { id: OrderStatus.EXPEDICAO, title: '2. Expedição', color: 'bg-slate-100 dark:bg-slate-900/50' },
  { id: OrderStatus.PRONTO, title: '3. Pronto', color: 'bg-orange-50 dark:bg-orange-900/10' },
  { id: OrderStatus.FATURAMENTO, title: '4. Faturamento', color: 'bg-voltim-dark/5 dark:bg-slate-800/20' },
  { id: OrderStatus.ROTEIRO, title: '5. Roteiro', color: 'bg-voltim-green/10 dark:bg-emerald-900/10' },
  { id: OrderStatus.ENTREGUE, title: 'Entregue', color: 'bg-emerald-50 dark:bg-emerald-900/20' },
  { id: OrderStatus.NAO_ENTREGUE, title: 'Insucesso', color: 'bg-red-50 dark:bg-red-900/10' },
];

interface SortableItemProps {
  order: Order;
  onEdit: (order: Order) => void;
  isOverlay?: boolean;
  key?: string;
}

function OrderCard({ order, onEdit, isOverlay }: SortableItemProps) {
  return (
    <div 
      onClick={() => onEdit(order)}
      className={`p-4 bg-white dark:bg-slate-800 border rounded-xl shadow-sm cursor-grab active:cursor-grabbing hover:border-voltim-purple dark:hover:border-purple-500 transition-all group ${order.isUrgent ? 'border-orange-200 dark:border-orange-900/50' : 'border-slate-100 dark:border-slate-700'} ${isOverlay ? 'shadow-2xl ring-2 ring-voltim-purple/20 rotate-2 scale-105' : ''}`}
    >
      <div className="flex items-start justify-between mb-2">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${order.isUrgent ? 'bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400' : 'bg-slate-50 dark:bg-slate-900 text-slate-400 dark:text-slate-500'}`}>
          {order.isUrgent ? <Flame size={16} className="fill-current" /> : <Package size={16} />}
        </div>
        <button 
          onPointerDown={(e) => e.stopPropagation()} 
          onClick={(e) => {
            e.stopPropagation();
            onEdit(order);
          }}
          className="text-slate-300 dark:text-slate-600 hover:text-slate-600 dark:hover:text-slate-300"
        >
          <MoreVertical size={16} />
        </button>
      </div>
      <h5 className="font-bold text-slate-800 dark:text-slate-100 text-xs line-clamp-2 mb-1">{order.entityName}</h5>
      <div className="flex flex-wrap gap-1 mt-2">
        <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-tighter bg-slate-50 dark:bg-slate-900 px-1.5 py-0.5 rounded">NF: {order.invoice || '---'}</span>
        <span className="text-[8px] font-black text-voltim-purple dark:text-purple-400 uppercase tracking-tighter bg-voltim-purple/5 dark:bg-purple-900/20 px-1.5 py-0.5 rounded">{order.freight}</span>
      </div>
    </div>
  );
}

function SortableItem({ order, onEdit }: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: order.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <OrderCard order={order} onEdit={onEdit} />
    </div>
  );
}

export function KanbanBoard({ orders, onMoveStatus, onEdit }: KanbanBoardProps) {
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const order = orders.find(o => o.id === event.active.id);
    if (order) setActiveOrder(order);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveOrder(null);

    if (!over) return;

    const orderId = active.id as string;
    const overId = over.id as string;

    let nextStatus: OrderStatus | null = null;

    // If dropped over a column
    if (Object.values(OrderStatus).includes(overId as OrderStatus)) {
      nextStatus = overId as OrderStatus;
    } else {
      // If dropped over another item, get that item's status
      const overOrder = orders.find(o => o.id === overId);
      if (overOrder) {
        nextStatus = overOrder.status;
      }
    }

    if (nextStatus) {
      const order = orders.find(o => o.id === orderId);
      if (order && order.status !== nextStatus) {
        const movePromise = onMoveStatus(orderId, nextStatus);
        if (movePromise && typeof movePromise.catch === 'function') {
          movePromise.catch(err => console.error("Error moving status in kanban:", err));
        }
      }
    }
  };

  return (
    <DndContext 
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-6 overflow-x-auto pb-6 min-h-[600px] no-scrollbar">
        {COLUMNS.map(col => (
          <div key={col.id} className={`flex-shrink-0 w-72 rounded-2xl ${col.color} p-4 flex flex-col border border-transparent dark:border-slate-800/50`}>
            <div className="flex items-center justify-between mb-4 px-2">
              <h3 className="text-[10px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">{col.title}</h3>
              <span className="bg-white/50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded-full text-[10px] font-bold">
                {orders.filter(o => o.status === col.id).length}
              </span>
            </div>
            
            <SortableContext 
              id={col.id}
              items={orders.filter(o => o.status === col.id).map(o => o.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="flex-1 space-y-3 min-h-[100px]">
                {orders.filter(o => o.status === col.id).map(order => (
                  <SortableItem key={order.id} order={order} onEdit={onEdit} />
                ))}
              </div>
            </SortableContext>
          </div>
        ))}
      </div>
      
      <DragOverlay dropAnimation={{
        sideEffects: defaultDropAnimationSideEffects({
          styles: {
            active: {
              opacity: '0.5',
            },
          },
        }),
      }}>
        {activeOrder ? (
          <OrderCard order={activeOrder} onEdit={onEdit} isOverlay />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
