import React, { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  MapPin,
  FileText,
  Plus,
  Package,
  Truck,
  Calendar,
  ChevronDown,
  Trash2,
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageCircle,
  Camera,
  Edit2,
  AlertTriangle,
  Settings,
  Navigation,
  History,
  Sparkles,
  Bot,
  Table,
  List,
  Download,
  Map,
  GripVertical,
  User,
  Check,
  Search,
  Send,
  LayoutGrid,
} from "lucide-react";
import {
  DragDropContext,
  Droppable,
  Draggable,
  DropResult,
  DraggableProvided,
  DraggableStateSnapshot,
} from "@hello-pangea/dnd";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Order,
  Entity,
  OrderStatus,
  OptimizationResult,
  Carrier,
  VEHICLES,
  RouteConfig,
  UserRoles,
} from "../../types";
import { formatDateBR, formatDateTimeBR } from "../../utils/dateUtils";
import { BriefingModal } from "../modals/BriefingModal";
import { CargoModal } from "../modals/CargoModal";
import { ConfirmationModal } from "../modals/ConfirmationModal";
import { DeliveryProofModal } from "../modals/DeliveryProofModal";
import { OrderDetailsModal } from "../modals/OrderDetailsModal";
import { RouteRegistrationModal } from "../modals/RouteRegistrationModal";
import { AfterSalesModal } from "../modals/AfterSalesModal";
import { RouteOptimizer } from "../RouteOptimizer";
import { RouteMap } from "../RouteMap";
import { KanbanBoard } from "../KanbanBoard";

interface RoutingViewProps {
  orders: Order[];
  entities: Entity[];
  carriers: Carrier[];
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  syncOrder: (order: Order) => Promise<void>;
  currentUser: string;
  userRole: string;
  addToast: (message: string, type: any) => void;
}

function InputGroup({
  label,
  value,
  icon: Icon,
  select = false,
  onChange,
  type = "text",
  options = [],
}: {
  label: string;
  value: string;
  icon?: any;
  select?: boolean;
  onChange?: (val: string) => void;
  type?: string;
  options?: string[];
}) {
  return (
    <div className="space-y-1">
      <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
        {label}
      </label>
      <div className="relative">
        {Icon && (
          <Icon
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
            size={18}
          />
        )}
        {select ? (
          <select
            value={value}
            onChange={(e) => onChange?.(e.target.value)}
            className="w-full pl-4 pr-10 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg appearance-none focus:outline-none dark:text-slate-100 font-bold"
          >
            {options.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        ) : (
          <input
            type={type}
            value={value}
            onChange={(e) => onChange?.(e.target.value)}
            className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none dark:text-slate-100 font-bold"
          />
        )}
        {select && (
          <ChevronDown
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            size={18}
          />
        )}
      </div>
    </div>
  );
}

const DraggableAny = Draggable as any;

export function RoutingView({
  orders,
  entities,
  carriers,
  setOrders,
  syncOrder,
  currentUser,
  userRole,
  addToast,
}: RoutingViewProps) {
  const [showOptimizer, setShowOptimizer] = useState(false);
  const [optimizationResult, setOptimizationResult] =
    useState<OptimizationResult | null>(null);
  const [showBriefing, setShowBriefing] = useState(false);
  const [selectedOrderForAfterSales, setSelectedOrderForAfterSales] =
    useState<Order | null>(null);
  const [managingCargo, setManagingCargo] = useState<Order | null>(null);
  const [selectedOrderForProof, setSelectedOrderForProof] =
    useState<Order | null>(null);
  const [selectedOrderForEdit, setSelectedOrderForEdit] =
    useState<Order | null>(null);
  const [
    selectedOrderForRouteRegistration,
    setSelectedOrderForRouteRegistration,
  ] = useState<Order | null>(null);
  const [filterMode, setFilterMode] = useState<"ALL" | "PENDING" | "COMPLETED">(
    "ALL",
  );
  const [filterDate, setFilterDate] = useState<string>("");
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"LIST" | "TABLE" | "MAP" | "KANBAN">(
    "TABLE",
  );
  const [dateFilterType, setDateFilterType] = useState<
    "ALL" | "TODAY" | "CUSTOM"
  >("ALL");
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [visibleRoutes, setVisibleRoutes] = useState<Set<string>>(new Set());
  const [visibleOrders, setVisibleOrders] = useState<Set<string>>(new Set());
  const [sidebarSearchTerm, setSidebarSearchTerm] = useState("");
  const [mapSearchTerm, setMapSearchTerm] = useState("");
  const [showAddOrderModal, setShowAddOrderModal] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({ isOpen: false, title: "", message: "", onConfirm: () => {} });

  const [globalRouteConfig, setGlobalRouteConfig] = useState<RouteConfig>({
    routeName: "",
    date: new Date().toISOString().split("T")[0],
    driver: currentUser,
    vehicleType: VEHICLES[0].name,
    plate: "",
    departureTime: "",
    departureKm: "",
    arrivalTime: "",
    arrivalKm: "",
  });

  const isDriver = userRole === UserRoles.DRIVER;

  const handleSaveGlobalRoute = async () => {
    const ordersToUpdate = routingOrders;
    if (ordersToUpdate.length === 0) {
      addToast("Nenhum pedido no roteiro para atualizar.", "error");
      return;
    }

    try {
      for (const order of ordersToUpdate) {
        const updatedOrder = {
          ...order,
          routingHistory: [...(order.routingHistory || []), globalRouteConfig],
        };
        await syncOrder(updatedOrder);
      }
      setOrders((prev) =>
        prev.map((o) => {
          const match = ordersToUpdate.find((u) => u.id === o.id);
          if (match) {
            return {
              ...o,
              routingHistory: [...(o.routingHistory || []), globalRouteConfig],
            };
          }
          return o;
        }),
      );
      addToast("Roteiro global salvo com sucesso!", "success");
    } catch (error) {
      console.error("Error saving global route:", error);
      addToast("Erro ao salvar roteiro global.", "error");
    }
  };

  const exportToExcel = () => {
    const dataToExport = routingOrders.map((order) => ({
      ID: order.id,
      Data: order.date,
      "Cliente/Entidade": order.entityName,
      Endereço: order.deliveryAddress || order.entityAddress,
      Operação: order.operation,
      "NF/Fatura": order.invoice,
      Volume: order.volume,
      Status: order.status,
      Urgente: order.isUrgent ? "Sim" : "Não",
      Observações: order.notes || "",
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Roteiro");
    XLSX.writeFile(
      workbook,
      `Roteiro_Logistica_${new Date().toISOString().split("T")[0]}.xlsx`,
    );
    setShowExportMenu(false);
  };

  const exportToPDF = () => {
    const doc = new jsPDF("landscape");

    doc.setFontSize(16);
    doc.text("Roteiro de Entregas e Coletas", 14, 15);
    doc.setFontSize(10);
    doc.text(`Gerado em: ${new Date().toLocaleString("pt-BR")}`, 14, 22);

    const tableColumn = [
      "Data",
      "Cliente",
      "Endereço",
      "Operação",
      "NF",
      "Volume",
      "m³",
      "Status",
    ];
    const tableRows = routingOrders.map((order) => [
      order.date,
      order.entityName,
      order.deliveryAddress || order.entityAddress,
      order.operation,
      order.invoice,
      order.volume || '-',
      order.cubicMeters ? order.cubicMeters.toFixed(3) : '-',
      order.status,
    ]);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 30,
      theme: "grid",
      styles: { fontSize: 8 },
      headStyles: { fillColor: [88, 28, 135] }, // voltim-purple
    });

    doc.save(`Roteiro_Logistica_${new Date().toISOString().split("T")[0]}.pdf`);
    setShowExportMenu(false);
  };

  const routingOrders = useMemo(() => {
    return orders.filter((o) => {
      const isRelevantStatus =
        o.status === OrderStatus.ROTEIRO ||
        o.status === OrderStatus.ENTREGUE ||
        o.status === OrderStatus.NAO_ENTREGUE;
      if (!isRelevantStatus) return false;

      const latestRoute =
        o.routingHistory && o.routingHistory.length > 0
          ? o.routingHistory[o.routingHistory.length - 1]
          : null;

      const today = new Date().toISOString().split("T")[0];
      const activeFilterDate =
        dateFilterType === "TODAY"
          ? today
          : dateFilterType === "CUSTOM"
            ? filterDate
            : null;

      // Prioritize route date over order date for filtering in Routing view
      const effectiveDate = latestRoute ? latestRoute.date : o.date;
      if (activeFilterDate && effectiveDate !== activeFilterDate) return false;

      if (filterMode === "PENDING" && o.status !== OrderStatus.ROTEIRO)
        return false;
      if (
        filterMode === "COMPLETED" &&
        o.status !== OrderStatus.ENTREGUE &&
        o.status !== OrderStatus.NAO_ENTREGUE
      )
        return false;

      // Filter by driver if role is driver
      if (isDriver) {
        if (!latestRoute) return false;

        // Check if current user is the driver (case insensitive comparison)
        const isAssignedToMe =
          latestRoute.driver.toLowerCase() === currentUser.toLowerCase();

        // Only show released routes to drivers
        return isAssignedToMe && latestRoute.isReleased === true;
      }

      return true;
    });
  }, [orders, dateFilterType, filterDate, filterMode, isDriver, currentUser]);

  const routes = useMemo<
    Record<string, { id: string; config: RouteConfig; orders: Order[] }>
  >(() => {
    const groups: Record<
      string,
      { id: string; config: RouteConfig; orders: Order[] }
    > = {};

    routingOrders.forEach((order) => {
      if (
        order.status === OrderStatus.ROTEIRO ||
        order.status === OrderStatus.ENTREGUE
      ) {
        const lastRoute =
          order.routingHistory?.[order.routingHistory.length - 1];
        if (lastRoute) {
          const key = `${lastRoute.date}_${lastRoute.driver}_${lastRoute.routeName || "Sem Nome"}`;
          if (!groups[key]) {
            groups[key] = { id: key, config: lastRoute, orders: [] };
          }
          groups[key].orders.push(order);
        } else if (order.status === OrderStatus.ROTEIRO) {
          // Orders in Roteiro but without a route assigned yet
          const key = `${order.date}_A definir_${globalRouteConfig.routeName || "Pedidos Pendentes"}`;
          if (!groups[key]) {
            groups[key] = {
              id: key,
              config: {
                routeName:
                  globalRouteConfig.routeName || "Pedidos Pendentes de Rota",
                date: globalRouteConfig.date || order.date,
                driver: globalRouteConfig.driver || "A definir",
                vehicleType: globalRouteConfig.vehicleType || "",
                plate: globalRouteConfig.plate || "",
              },
              orders: [],
            };
          }
          groups[key].orders.push(order);
        }
      }
    });

    return groups;
  }, [routingOrders, globalRouteConfig]);

  // Initialize visible routes and orders
  useEffect(() => {
    const routeKeys = Object.keys(routes);
    if (routeKeys.length > 0) {
      setVisibleRoutes((prev) => {
        const next = new Set(prev);
        let changed = false;
        routeKeys.forEach((key) => {
          if (!next.has(key)) {
            next.add(key);
            changed = true;
          }
        });
        return changed ? next : prev;
      });

      setVisibleOrders((prev) => {
        const next = new Set(prev);
        let changed = false;
        routingOrders.forEach((o) => {
          if (!next.has(o.id)) {
            next.add(o.id);
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    }
  }, [routes, routingOrders]);

  const handleUpdateStatus = async (id: string, status: OrderStatus) => {
    const order = orders.find((o) => o.id === id);
    if (!order) return;

    const newHistory = [
      ...(order.history || []),
      { status, timestamp: new Date().toISOString(), user: currentUser },
    ];
    const updatedOrder = { ...order, status, history: newHistory };

    setOrders((prev) => prev.map((o) => (o.id === id ? updatedOrder : o)));
    try {
      await syncOrder(updatedOrder);
    } catch (error) {
      console.error("Error updating order status in routing:", error);
      addToast("Erro ao atualizar status do pedido.", "error");
    }
  };

  const handleRemoveFromRoute = (id: string) => {
    setConfirmModal({
      isOpen: true,
      title: "Remover do Roteiro?",
      message:
        "Tem certeza que deseja remover esta operação do roteiro atual? O pedido voltará para o estado de faturamento.",
      onConfirm: async () => {
        try {
          await handleUpdateStatus(id, OrderStatus.FATURAMENTO);
          addToast("Operação removida do roteiro.", "success");
        } catch (error) {
          console.error("Error removing from route:", error);
          addToast("Erro ao remover do roteiro.", "error");
        }
      },
    });
  };

  const handleReleaseRoute = async (routeOrders: Order[]) => {
    const updatedOrders = routeOrders.map((order) => {
      const history = [...(order.routingHistory || [])];
      if (history.length > 0) {
        history[history.length - 1] = {
          ...history[history.length - 1],
          isReleased: true,
        };
      }
      return { ...order, routingHistory: history };
    });

    setOrders((prev) => {
      const next = [...prev];
      updatedOrders.forEach((uo) => {
        const idx = next.findIndex((o) => o.id === uo.id);
        if (idx !== -1) next[idx] = uo;
      });
      return next;
    });

    for (const uo of updatedOrders) {
      try {
        await syncOrder(uo);
      } catch (error) {
        console.error("Error syncing order during route release:", error);
        addToast(`Erro ao sincronizar pedido ${uo.invoice} na liberação da rota.`, "error");
      }
    }
    addToast("Rota liberada para o motorista!", "success");
  };

  const handleWhatsAppOrder = (order: Order) => {
    setSelectedOrderForAfterSales(order);
  };

  const handleSaveAfterSales = async (orderId: string, afterSales: any) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;

    const updatedOrder: Order = {
      ...order,
      afterSales,
      deliveryDate: afterSales.actualDeliveryDate || order.deliveryDate,
    };

    setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
    try {
      await syncOrder(updatedOrder);
      addToast("Informações de pós-venda atualizadas com sucesso!", "success");
    } catch (error) {
      console.error("Error saving after sales in routing:", error);
      addToast("Erro ao salvar informações de pós-venda.", "error");
    }
  };

  const handleSaveCargo = async (updatedOrder: Order) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o)),
    );
    try {
      await syncOrder(updatedOrder);
      addToast("Itens de carga atualizados!", "success");
    } catch (error) {
      console.error("Error syncing order in routing cargo:", error);
      addToast("Erro ao atualizar itens de carga.", "error");
    }
    setManagingCargo(null);
  };

  const mapOrders = useMemo(() => {
    return Object.entries(routes)
      .filter(([id]) => visibleRoutes.has(id))
      .flatMap(([_, data]) => (data as any).orders)
      .filter((o) => visibleOrders.has(o.id));
  }, [routes, visibleRoutes, visibleOrders]);

  const handleReorderInRoute = (routeId: string, result: DropResult) => {
    if (!result.destination) return;

    const routeData = routes[routeId];
    if (!routeData) return;

    const items = Array.from(routeData.orders);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);

    const newOrders = [...orders];
    const routeOrderIds = routeData.orders.map((o) => o.id);

    let routeIdx = 0;
    const finalOrders = newOrders.map((order) => {
      if (routeOrderIds.includes(order.id)) {
        return items[routeIdx++];
      }
      return order;
    });

    setOrders(finalOrders);
  };

  const handleOpenRouteMap = () => {
    const pendingOrders = routingOrders.filter(
      (o) =>
        o.status === OrderStatus.ROTEIRO &&
        (o.deliveryAddress || o.entityAddress),
    );
    if (pendingOrders.length === 0) {
      addToast("Nenhum endereço válido para roteirizar.", "warning");
      return;
    }
    const origin = "Estrada da Lagoa, 1951 - Vargem Grande Paulista, SP";
    const waypoints = pendingOrders
      .map((o) => o.deliveryAddress || o.entityAddress)
      .join("|");
    const url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(origin)}&waypoints=${encodeURIComponent(waypoints)}`;
    window.open(url, "_blank");
  };

  const handleOptimizationResult = (result: OptimizationResult) => {
    // Reorder orders based on the optimization result
    const newOrders = [...orders];
    const optimizedAddresses = result.steps.map((s) => s.address.toLowerCase());

    // This is a simple reordering logic. In a real app, we'd match IDs.
    // Since we don't have IDs in the result, we'll try to match by address.
    const reorderedRoutingOrders = [...routingOrders].sort((a, b) => {
      const addrA = (a.deliveryAddress || a.entityAddress || "").toLowerCase();
      const addrB = (b.deliveryAddress || b.entityAddress || "").toLowerCase();

      const indexA = optimizedAddresses.findIndex(
        (addr) => addr.includes(addrA) || addrA.includes(addr),
      );
      const indexB = optimizedAddresses.findIndex(
        (addr) => addr.includes(addrB) || addrB.includes(addr),
      );

      if (indexA === -1 && indexB === -1) return 0;
      if (indexA === -1) return 1;
      if (indexB === -1) return -1;
      return indexA - indexB;
    });

    // Update the main orders state with the new sequence for routing orders
    const finalOrders = orders.map((o) => {
      const isRouting = routingOrders.some((ro) => ro.id === o.id);
      if (isRouting) {
        // Find the order that should be at this position in the routing sequence
        // This is tricky because we are mapping over the original array.
        // Let's just replace all routing orders in their original relative positions.
        return o;
      }
      return o;
    });

    // Actually, it's easier to just replace the routing orders in the array
    let routingIdx = 0;
    const resultOrders = orders.map((o) => {
      if (routingOrders.some((ro) => ro.id === o.id)) {
        return reorderedRoutingOrders[routingIdx++];
      }
      return o;
    });

    setOrders(resultOrders);
    setOptimizationResult(result);
    setShowOptimizer(false);
    addToast("Rota otimizada com sucesso!", "success");
  };

  const totalCubicMeters = routingOrders.reduce(
    (acc, order) => acc + (order.cubicMeters || 0),
    0,
  );
  const fiorinoCapacity =
    VEHICLES.find((v) => v.id === "fiorino")?.capacity || 3.13;
  const bongoCapacity = VEHICLES.find((v) => v.id === "bongo")?.capacity || 9.6;

  const fiorinoPercentage = (totalCubicMeters / fiorinoCapacity) * 100;
  const bongoPercentage = (totalCubicMeters / bongoCapacity) * 100;

  return (
    <div className="space-y-8">
      {showBriefing && (
        <BriefingModal orders={orders} onClose={() => setShowBriefing(false)} />
      )}
      {managingCargo && (
        <CargoModal
          order={managingCargo}
          onClose={() => setManagingCargo(null)}
          onSave={handleSaveCargo}
          addToast={addToast}
        />
      )}
      {selectedOrderForProof && (
        <DeliveryProofModal
          order={selectedOrderForProof}
          onClose={() => setSelectedOrderForProof(null)}
          onSave={async (proof) => {
            const updatedOrder = {
              ...selectedOrderForProof,
              status: OrderStatus.ENTREGUE,
              deliveryProof: proof,
              history: [
                ...(selectedOrderForProof.history || []),
                {
                  status: OrderStatus.ENTREGUE,
                  timestamp: new Date().toISOString(),
                  user: currentUser,
                },
              ],
            };
            setOrders(
              orders.map((o) => (o.id === updatedOrder.id ? updatedOrder : o)),
            );
            try {
              await syncOrder(updatedOrder);
              addToast("Entrega confirmada com sucesso!", "success");
            } catch (error) {
              console.error("Error syncing order in routing proof:", error);
              addToast("Erro ao confirmar entrega.", "error");
            }
            setSelectedOrderForProof(null);
          }}
        />
      )}
      {selectedOrderForEdit && (
        <OrderDetailsModal
          order={selectedOrderForEdit}
          carriers={carriers}
          onClose={() => setSelectedOrderForEdit(null)}
          onUpdate={async (updated) => {
            setOrders(orders.map((o) => (o.id === updated.id ? updated : o)));
            try {
              await syncOrder(updated);
              addToast("Pedido atualizado com sucesso!", "success");
            } catch (error) {
              console.error("Error syncing order in routing details:", error);
              addToast("Erro ao atualizar pedido.", "error");
            }
          }}
          currentUser={currentUser}
          addToast={addToast}
        />
      )}
      {selectedOrderForRouteRegistration && (
        <RouteRegistrationModal
          order={selectedOrderForRouteRegistration}
          onClose={() => setSelectedOrderForRouteRegistration(null)}
          onSave={async (routeConfig) => {
            const updatedOrder = {
              ...selectedOrderForRouteRegistration,
              routingHistory: [
                ...(selectedOrderForRouteRegistration.routingHistory || []),
                routeConfig,
              ],
            };
            setOrders(
              orders.map((o) => (o.id === updatedOrder.id ? updatedOrder : o)),
            );
            try {
              await syncOrder(updatedOrder);
              addToast("Roteiro registado com sucesso!", "success");
            } catch (error) {
              console.error("Error syncing order in routing route registration:", error);
              addToast("Erro ao registar roteiro.", "error");
            }
            setSelectedOrderForRouteRegistration(null);
          }}
          addToast={addToast}
        />
      )}
      <AnimatePresence>
        {confirmModal.isOpen && (
          <ConfirmationModal
            isOpen={confirmModal.isOpen}
            onClose={() =>
              setConfirmModal((prev) => ({ ...prev, isOpen: false }))
            }
            onConfirm={confirmModal.onConfirm}
            title={confirmModal.title}
            message={confirmModal.message}
            type="warning"
          />
        )}
      </AnimatePresence>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl font-black text-voltim-dark dark:text-slate-100 tracking-tighter">
            Roteiro de Entregas e Coletas
          </h2>
          <div className="flex items-center gap-4 mt-2">
            <div className="flex items-center gap-2 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">
              <div className="w-2 h-2 bg-voltim-purple rounded-full" />
              {routingOrders.length} Operações Planejadas
            </div>
            <div className="flex items-center gap-2 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">
              <div className="w-2 h-2 bg-orange-500 rounded-full" />
              {
                routingOrders.filter((o) => o.status === OrderStatus.ROTEIRO)
                  .length
              }{" "}
              Pendentes
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-100/50 dark:bg-slate-800/50 p-1.5 rounded-2xl">
            <button
              onClick={() => {
                setDateFilterType("ALL");
                setFilterDate("");
              }}
              className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${dateFilterType === "ALL" ? "bg-white dark:bg-slate-700 text-voltim-dark dark:text-slate-100 shadow-sm" : "text-slate-400 dark:text-slate-500 hover:text-voltim-dark dark:hover:text-slate-300"}`}
            >
              Todas
            </button>
            <button
              onClick={() => {
                setDateFilterType("TODAY");
                setFilterDate(new Date().toISOString().split("T")[0]);
              }}
              className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${dateFilterType === "TODAY" ? "bg-white dark:bg-slate-700 text-voltim-dark dark:text-slate-100 shadow-sm" : "text-slate-400 dark:text-slate-500 hover:text-voltim-dark dark:hover:text-slate-300"}`}
            >
              Hoje
            </button>
            <div className="relative flex items-center">
              <Calendar
                className={`absolute left-3 pointer-events-none ${dateFilterType === "CUSTOM" ? "text-voltim-purple" : "text-slate-400"}`}
                size={14}
              />
              <input
                type="date"
                value={filterDate}
                onChange={(e) => {
                  setFilterDate(e.target.value);
                  setDateFilterType("CUSTOM");
                }}
                className={`pl-9 pr-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all bg-transparent focus:outline-none w-36 ${dateFilterType === "CUSTOM" ? "bg-white dark:bg-slate-700 text-voltim-dark dark:text-slate-100 shadow-sm" : "text-slate-400"}`}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 bg-slate-100/50 dark:bg-slate-800/50 p-1.5 rounded-2xl mr-2">
            <button
              onClick={() => setViewMode("TABLE")}
              className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all ${viewMode === "TABLE" ? "bg-white dark:bg-slate-700 text-voltim-dark dark:text-slate-100 shadow-sm" : "text-slate-400 dark:text-slate-500 hover:text-voltim-dark dark:hover:text-slate-300"}`}
            >
              <Table size={14} /> Planilha
            </button>
            <button
              onClick={() => setViewMode("LIST")}
              className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all ${viewMode === "LIST" ? "bg-white dark:bg-slate-700 text-voltim-dark dark:text-slate-100 shadow-sm" : "text-slate-400 dark:text-slate-500 hover:text-voltim-dark dark:hover:text-slate-300"}`}
            >
              <List size={14} /> Lista
            </button>
            <button
              onClick={() => setViewMode("KANBAN")}
              className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all ${viewMode === "KANBAN" ? "bg-white dark:bg-slate-700 text-voltim-dark dark:text-slate-100 shadow-sm" : "text-slate-400 dark:text-slate-500 hover:text-voltim-dark dark:hover:text-slate-300"}`}
            >
              <LayoutGrid size={14} /> Kanban
            </button>
            <button
              onClick={() => setViewMode("MAP")}
              className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all ${viewMode === "MAP" ? "bg-white dark:bg-slate-700 text-voltim-dark dark:text-slate-100 shadow-sm" : "text-slate-400 dark:text-slate-500 hover:text-voltim-dark dark:hover:text-slate-300"}`}
            >
              <Map size={14} /> Mapa
            </button>
          </div>
          <div className="relative">
            <button
              onClick={() => setShowExportMenu(!showExportMenu)}
              className="bg-voltim-purple text-white px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-3 hover:bg-voltim-dark transition-all shadow-lg shadow-voltim-purple/20"
            >
              <Download size={18} /> Exportar
            </button>

            <AnimatePresence>
              {showExportMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-100 dark:border-slate-800 overflow-hidden z-50"
                >
                  <button
                    onClick={exportToExcel}
                    className="w-full text-left px-4 py-3 text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
                  >
                    <Table size={16} className="text-green-600" /> Excel
                  </button>
                  <button
                    onClick={exportToPDF}
                    className="w-full text-left px-4 py-3 text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 border-t border-slate-100 dark:border-slate-800"
                  >
                    <FileText size={16} className="text-red-500" /> PDF
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {!isDriver && (
            <button
              onClick={() => {
                const unreleasedOrders = routingOrders.filter((o) => {
                  const lastRoute =
                    o.routingHistory?.[o.routingHistory.length - 1];
                  return lastRoute && !lastRoute.isReleased;
                });
                if (unreleasedOrders.length > 0) {
                  handleReleaseRoute(unreleasedOrders);
                } else {
                  addToast("Todas as rotas já estão liberadas.", "info");
                }
              }}
              className="bg-emerald-600 text-white px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-3 hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20"
            >
              <Send size={18} /> Liberar Todas
            </button>
          )}
          <button
            onClick={handleOpenRouteMap}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-blue-600 dark:text-blue-400 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-3 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-all shadow-lg shadow-slate-100 dark:shadow-none"
          >
            <MapPin size={18} /> Abrir no Mapa
          </button>
          <button
            onClick={() => setShowBriefing(true)}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all shadow-lg shadow-slate-100 dark:shadow-none"
          >
            <FileText
              size={18}
              className="text-voltim-purple dark:text-voltim-accent"
            />{" "}
            Resumo Motorista
          </button>
        </div>
      </div>

      <div className="glass-card dark:bg-slate-900 dark:border-slate-800 overflow-hidden">
        {viewMode === "MAP" ? (
          <div className="flex h-[700px]">
            {/* Left Sidebar - 30% */}
            <div className="w-[30%] border-r border-slate-100 dark:border-slate-800 flex flex-col bg-slate-50/30 dark:bg-slate-900/50">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                    Sequência de Entrega
                  </h4>
                  <div className="flex items-center gap-1">
                    {!isDriver && (
                      <button
                        onClick={() => {
                          const unreleasedOrders = routingOrders.filter((o) => {
                            const lastRoute =
                              o.routingHistory?.[o.routingHistory.length - 1];
                            return lastRoute && !lastRoute.isReleased;
                          });
                          if (unreleasedOrders.length > 0) {
                            handleReleaseRoute(unreleasedOrders).catch(err => {
                              console.error("Error releasing routes:", err);
                              addToast("Erro ao liberar rotas.", "error");
                            });
                          } else {
                            addToast(
                              "Todas as rotas já estão liberadas.",
                              "info",
                            );
                          }
                        }}
                        className="p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded-lg transition-all flex items-center gap-1 text-[9px] font-black uppercase"
                        title="Liberar Todas as Rotas"
                      >
                        <Send size={12} /> Liberar Todas
                      </button>
                    )}
                    <button
                      onClick={() => setShowOptimizer(true)}
                      className="p-1.5 bg-voltim-purple/10 text-voltim-purple rounded-lg hover:bg-voltim-purple/20 transition-all flex items-center gap-1 text-[9px] font-black uppercase"
                      title="Otimizar com IA"
                    >
                      <Sparkles size={12} /> IA
                    </button>
                    <button
                      onClick={() => setShowAddOrderModal(true)}
                      className="p-1.5 bg-voltim-purple/10 text-voltim-purple rounded-lg hover:bg-voltim-purple/20 transition-all"
                      title="Adicionar Pedido ao Roteiro"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
                <div className="relative">
                  <Search
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    size={12}
                  />
                  <input
                    type="text"
                    placeholder="Filtrar na lista..."
                    value={sidebarSearchTerm}
                    onChange={(e) => setSidebarSearchTerm(e.target.value)}
                    className="w-full pl-8 pr-4 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-lg text-[10px] font-bold focus:outline-none dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto custom-scrollbar p-0">
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {Object.entries(routes).map(([routeId, data]) => {
                    const routeData = data as any;
                    const isVisible = visibleRoutes.has(routeId);
                    const isExpanded = expandedOrderId === routeId;

                    return (
                      <div key={routeId} className="bg-white dark:bg-slate-900">
                        <div className="flex items-center p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all">
                          <input
                            type="checkbox"
                            checked={isVisible}
                            onChange={() => {
                              const next = new Set(visibleRoutes);
                              if (isVisible) next.delete(routeId);
                              else next.add(routeId);
                              setVisibleRoutes(next);
                            }}
                            className="w-4 h-4 rounded border-slate-300 text-voltim-purple focus:ring-voltim-purple mr-3 cursor-pointer"
                          />
                          <div
                            onClick={() =>
                              setExpandedOrderId(isExpanded ? null : routeId)
                            }
                            className="flex-1 flex items-center justify-between text-left cursor-pointer"
                          >
                            <div className="flex flex-col min-w-0 pr-2">
                              <span className="text-[11px] font-black text-slate-800 dark:text-slate-100 uppercase truncate tracking-tight flex items-center gap-2">
                                {routeData.config.routeName || "Rota sem Nome"}
                                {routeData.config.isReleased && (
                                  <span className="bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 rounded-md text-[7px] font-black uppercase tracking-widest">
                                    Liberada
                                  </span>
                                )}
                              </span>
                              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">
                                {routeData.config.driver} •{" "}
                                {formatDateBR(routeData.config.date)}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const routeOrderIds = routeData.orders.map(
                                    (o: any) => o.id,
                                  );
                                  const allVisible = routeOrderIds.every(
                                    (id: string) => visibleOrders.has(id),
                                  );
                                  const next = new Set(visibleOrders);
                                  if (allVisible) {
                                    routeOrderIds.forEach((id: string) =>
                                      next.delete(id),
                                    );
                                  } else {
                                    routeOrderIds.forEach((id: string) =>
                                      next.add(id),
                                    );
                                  }
                                  setVisibleOrders(next);
                                }}
                                className="p-1.5 text-slate-400 hover:text-voltim-purple hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all"
                                title={
                                  routeData.orders.every((o: any) =>
                                    visibleOrders.has(o.id),
                                  )
                                    ? "Desmarcar Todos"
                                    : "Marcar Todos"
                                }
                              >
                                {routeData.orders.every((o: any) =>
                                  visibleOrders.has(o.id),
                                ) ? (
                                  <CheckCircle2
                                    size={14}
                                    className="text-voltim-purple"
                                  />
                                ) : (
                                  <Check size={14} />
                                )}
                              </button>
                              {!isDriver && !routeData.config.isReleased && (
                                <button
                                  onClick={() => handleReleaseRoute(routeData.orders).catch(err => console.error("Error releasing route:", err))}
                                  className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded-lg transition-all"
                                  title="Liberar Rota para o Motorista"
                                >
                                  <Send size={14} />
                                </button>
                              )}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent("Estrada da Lagoa, 1951 - Vargem Grande Paulista, SP")}&destination=${encodeURIComponent("Estrada da Lagoa, 1951 - Vargem Grande Paulista, SP")}&waypoints=${encodeURIComponent(routeData.orders.map((o: any) => o.deliveryAddress || o.entityAddress).join("|"))}`;
                                  navigator.clipboard.writeText(url);
                                  addToast("Link da rota copiado!", "success");
                                }}
                                className="p-1.5 text-slate-400 hover:text-voltim-purple hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all"
                                title="Copiar Link da Rota"
                              >
                                <Download size={14} />
                              </button>
                              <ChevronDown
                                size={14}
                                className={`text-slate-400 transition-transform shrink-0 ${isExpanded ? "rotate-180" : ""}`}
                              />
                            </div>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="bg-slate-50/50 dark:bg-slate-800/20 p-2 space-y-1">
                            <DragDropContext
                              onDragEnd={(result) =>
                                handleReorderInRoute(routeId, result)
                              }
                            >
                              <Droppable droppableId={routeId}>
                                {(provided) => (
                                  <div
                                    {...provided.droppableProps}
                                    ref={provided.innerRef}
                                    className="space-y-1"
                                  >
                                    {routeData.orders
                                      .filter(
                                        (o: any) =>
                                          o.entityName
                                            .toLowerCase()
                                            .includes(
                                              sidebarSearchTerm.toLowerCase(),
                                            ) ||
                                          (o.carrierName &&
                                            o.carrierName
                                              .toLowerCase()
                                              .includes(
                                                sidebarSearchTerm.toLowerCase(),
                                              )),
                                      )
                                      .map((order: any, index: number) => (
                                        <DraggableAny
                                          key={order.id}
                                          draggableId={order.id}
                                          index={index}
                                        >
                                          {(provided: any, snapshot: any) => (
                                            <div
                                              ref={provided.innerRef}
                                              {...provided.draggableProps}
                                              className={`flex items-center gap-2 p-2 rounded-lg border transition-all ${
                                                snapshot.isDragging
                                                  ? "bg-white dark:bg-slate-800 border-voltim-purple shadow-lg z-50 scale-105"
                                                  : "bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 hover:border-voltim-purple/30"
                                              }`}
                                            >
                                              <input
                                                type="checkbox"
                                                checked={visibleOrders.has(
                                                  order.id,
                                                )}
                                                onChange={(e) => {
                                                  e.stopPropagation();
                                                  const next = new Set(
                                                    visibleOrders,
                                                  );
                                                  if (
                                                    visibleOrders.has(order.id)
                                                  )
                                                    next.delete(order.id);
                                                  else next.add(order.id);
                                                  setVisibleOrders(next);
                                                }}
                                                className="w-3 h-3 rounded border-slate-300 text-voltim-purple focus:ring-voltim-purple mr-1 cursor-pointer"
                                              />
                                              <div
                                                {...provided.dragHandleProps}
                                                className="text-slate-300 dark:text-slate-700 hover:text-slate-400 cursor-grab active:cursor-grabbing"
                                              >
                                                <GripVertical size={12} />
                                              </div>
                                              <div className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[9px] font-black text-slate-500">
                                                {String.fromCharCode(
                                                  65 + index,
                                                )}
                                              </div>
                                              <div className="flex-1 min-w-0">
                                                <p className="text-[10px] font-black text-slate-700 dark:text-slate-200 truncate uppercase tracking-tight">
                                                  {order.entityName}
                                                </p>
                                                <p className="text-[8px] text-slate-400 font-bold truncate uppercase tracking-tighter">
                                                  {order.deliveryAddress ||
                                                    order.entityAddress}
                                                </p>
                                              </div>
                                            </div>
                                          )}
                                        </DraggableAny>
                                      ))}
                                    {provided.placeholder}
                                  </div>
                                )}
                              </Droppable>
                            </DragDropContext>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {Object.keys(routes).length === 0 && (
                    <div className="p-8 text-center">
                      <MapPin
                        className="mx-auto text-slate-200 mb-2"
                        size={32}
                      />
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        Nenhuma rota ativa
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-4 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
                <button
                  onClick={() => {
                    const url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent("Estrada da Lagoa, 1951 - Vargem Grande Paulista, SP")}&destination=${encodeURIComponent("Estrada da Lagoa, 1951 - Vargem Grande Paulista, SP")}&waypoints=${encodeURIComponent(routingOrders.map((o) => o.deliveryAddress || o.entityAddress).join("|"))}`;
                    navigator.clipboard.writeText(url);
                    addToast("Link do Google Maps copiado!", "success");
                  }}
                  className="w-full py-2 mb-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all border border-slate-200 dark:border-slate-700"
                >
                  <Download size={14} /> Copiar Link Rota
                </button>
                <button
                  onClick={handleOpenRouteMap}
                  className="w-full py-3 bg-voltim-purple text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-voltim-dark transition-all shadow-lg shadow-voltim-purple/20"
                >
                  <Navigation size={14} /> Abrir no Google Maps
                </button>
              </div>
            </div>

            {/* Right Map - 70% */}
            <div className="w-[70%] relative">
              {/* Map Search Bar & Summary */}
              <div className="absolute top-4 left-4 right-4 z-[1000] flex gap-2">
                <div className="flex-1 relative">
                  <Search
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                    size={18}
                  />
                  <input
                    type="text"
                    placeholder="Pesquisar endereço ou cliente no mapa..."
                    value={mapSearchTerm}
                    onChange={(e) => setMapSearchTerm(e.target.value)}
                    className="w-full pl-12 pr-4 py-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md rounded-2xl shadow-xl border border-white/20 dark:border-slate-800 text-sm font-bold focus:outline-none dark:text-slate-100"
                  />
                </div>
                <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md px-6 py-3 rounded-2xl shadow-xl border border-white/20 dark:border-slate-800 flex items-center gap-4">
                  <div className="flex flex-col">
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                      Total Pedidos
                    </span>
                    <span className="text-sm font-black text-voltim-purple">
                      {mapOrders.length}
                    </span>
                  </div>
                  <div className="w-px h-8 bg-slate-200 dark:bg-slate-800" />
                  <div className="flex flex-col">
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                      Rotas Ativas
                    </span>
                    <span className="text-sm font-black text-slate-700 dark:text-slate-200">
                      {visibleRoutes.size}
                    </span>
                  </div>
                </div>
              </div>

              <RouteMap
                orders={mapOrders.filter(
                  (o) =>
                    o.entityName
                      .toLowerCase()
                      .includes(mapSearchTerm.toLowerCase()) ||
                    (o.deliveryAddress || o.entityAddress || "")
                      .toLowerCase()
                      .includes(mapSearchTerm.toLowerCase()),
                )}
                origin="Estrada da Lagoa, 1951 - Vargem Grande Paulista, SP"
                highlightDate={filterDate}
                optimizationResult={optimizationResult}
              />
            </div>
          </div>
        ) : viewMode === "KANBAN" ? (
          <div className="p-4 overflow-x-auto bg-slate-50/30 dark:bg-slate-900/50">
            <KanbanBoard
              orders={routingOrders}
              onMoveStatus={handleUpdateStatus}
              onEdit={setSelectedOrderForEdit}
            />
          </div>
        ) : viewMode === "TABLE" ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm m-4">
            <div className="overflow-x-auto no-scrollbar">
              <table className="w-full text-left border-collapse min-w-[800px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[10px] text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                    <th className="p-2 font-black">Nº</th>
                    <th className="p-2 font-black">Transportadora / Cliente</th>
                    <th className="p-2 font-black">Endereço</th>
                    <th className="p-2 font-black text-center">NF / Fatura</th>
                    <th className="p-2 font-black text-center">Volumes</th>
                    <th className="p-2 font-black text-center">m³</th>
                    <th className="p-2 font-black text-center">Status</th>
                    <th className="p-2 font-black text-center">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {routingOrders.map((order, index) => (
                    <tr
                      key={order.id}
                      className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="p-2 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        {index + 1}
                      </td>
                      <td className="p-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                        <div className="flex flex-col">
                          <span>
                            {order.carrierName
                              ? order.carrierName
                              : order.entityName}
                          </span>
                          {order.routingHistory &&
                            order.routingHistory.length > 0 && (
                              <div className="flex items-center gap-2 mt-1">
                                <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                                  <Truck size={10} />{" "}
                                  {
                                    order.routingHistory[
                                      order.routingHistory.length - 1
                                    ].routeName
                                  }
                                </span>
                                {order.routingHistory[
                                  order.routingHistory.length - 1
                                ].isReleased && (
                                  <span className="bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 px-1 py-0.5 rounded text-[7px] font-black uppercase tracking-widest">
                                    Liberada
                                  </span>
                                )}
                              </div>
                            )}
                        </div>
                      </td>
                      <td className="p-2 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        {order.deliveryAddress ||
                          order.entityAddress ||
                          "Endereço não cadastrado"}
                      </td>
                      <td className="p-2 text-[10px] font-bold text-slate-500 dark:text-slate-400 text-center">
                        {order.invoice || "S/N"}
                      </td>
                      <td className="p-2 text-[10px] font-bold text-slate-500 dark:text-slate-400 text-center">
                        {order.volume || 0} vol
                      </td>
                      <td className="p-2 text-[10px] font-bold text-slate-500 dark:text-slate-400 text-center">
                        {order.cubicMeters ? order.cubicMeters.toFixed(3) : '-'}
                      </td>
                      <td className="p-2 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border whitespace-nowrap ${order.status === OrderStatus.ENTREGUE ? "bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 border-green-100 dark:border-green-900/30" : "bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400 border-orange-100 dark:border-orange-900/30"}`}
                        >
                          {order.status === OrderStatus.ENTREGUE
                            ? "Concluído"
                            : "Pendente"}
                        </span>
                      </td>
                      <td className="p-2 text-center">
                        <div className="flex items-center justify-center gap-2">
                          {!isDriver && (
                            <button
                              onClick={() => setSelectedOrderForEdit(order)}
                              className="p-2 text-voltim-purple dark:text-voltim-accent hover:bg-voltim-purple/10 dark:hover:bg-voltim-accent/10 rounded-lg transition-colors"
                              title="Ver Detalhes"
                            >
                              <FileText size={16} />
                            </button>
                          )}
                          {!isDriver &&
                            order.routingHistory &&
                            order.routingHistory.length > 0 &&
                            !order.routingHistory[
                              order.routingHistory.length - 1
                            ].isReleased && (
                              <button
                                onClick={() => handleReleaseRoute([order]).catch(err => {
                                  console.error("Error releasing route:", err);
                                  addToast("Erro ao liberar rota.", "error");
                                })}
                                className="p-2 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded-lg transition-colors"
                                title="Liberar para o Motorista"
                              >
                                <Send size={16} />
                              </button>
                            )}
                          {isDriver &&
                            order.status !== OrderStatus.ENTREGUE && (
                              <button
                                onClick={() => setSelectedOrderForProof(order)}
                                className="p-2 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded-lg transition-colors"
                                title="Confirmar Entrega"
                              >
                                <CheckCircle2 size={16} />
                              </button>
                            )}
                          {!isDriver && (
                            <button
                              onClick={() => handleWhatsAppOrder(order)}
                              className="p-2 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded-lg transition-colors"
                              title="Pós-Venda"
                            >
                              <MessageCircle size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {routingOrders.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="p-8 text-center text-slate-400 dark:text-slate-500 text-sm font-bold"
                      >
                        {isDriver
                          ? "Você não possui rotas liberadas para hoje. Aguarde a liberação pelo administrador."
                          : "Nenhuma operação encontrada para os filtros selecionados."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {routingOrders.map((order, index) => (
              <div
                key={order.id}
                className="bg-white dark:bg-slate-900 hover:bg-slate-50/30 dark:hover:bg-slate-800/30 transition-all"
              >
                {/* Accordion Header */}
                <div
                  onClick={() =>
                    setExpandedOrderId(
                      expandedOrderId === order.id ? null : order.id,
                    )
                  }
                  className="px-4 py-3 flex items-center justify-between cursor-pointer group"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-7 h-7 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg flex items-center justify-center text-[10px] font-black text-voltim-purple dark:text-voltim-accent shadow-sm">
                      {index + 1}
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-voltim-purple/10 dark:bg-voltim-purple/20 rounded-lg flex items-center justify-center text-voltim-purple dark:text-voltim-accent">
                        <Truck size={16} />
                      </div>
                      <div>
                        <p className="font-black text-slate-800 dark:text-slate-100 text-xs">
                          {order.carrierName
                            ? order.carrierName
                            : order.entityName}
                        </p>
                        <div className="flex items-center gap-2">
                          <p className="text-[9px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-tighter">
                            {order.deliveryAddress ||
                              order.entityAddress ||
                              "Endereço não cadastrado"}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    <div className="hidden md:flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <FileText
                          size={14}
                          className="text-slate-300 dark:text-slate-600"
                        />
                        <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full">
                          {order.invoice}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Package
                          size={14}
                          className="text-slate-300 dark:text-slate-600"
                        />
                        <span className="text-[10px] font-black text-slate-500 dark:text-slate-400">
                          {order.volume || 0} vol
                        </span>
                      </div>
                    </div>

                    <div
                      className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${order.status === OrderStatus.ENTREGUE ? "bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 border-green-100 dark:border-green-900/30" : order.status === OrderStatus.NAO_ENTREGUE ? "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border-red-100 dark:border-red-900/30" : "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/30"}`}
                    >
                      {order.status === OrderStatus.ENTREGUE
                        ? "Concluído"
                        : order.status === OrderStatus.NAO_ENTREGUE
                          ? "Insucesso"
                          : "Em Rota"}
                    </div>

                    <div
                      className={`text-slate-400 dark:text-slate-600 transition-transform duration-300 ${expandedOrderId === order.id ? "rotate-180" : ""}`}
                    >
                      <ChevronDown size={20} />
                    </div>
                  </div>
                </div>

                {/* Accordion Content */}
                <AnimatePresence>
                  {expandedOrderId === order.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden border-t border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-900/50"
                    >
                      <div className="p-8">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                          <div className="space-y-6">
                            <div className="space-y-4">
                              <h5 className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                <Package size={14} /> Detalhes da Carga
                              </h5>
                              <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
                                <div className="flex justify-between text-xs">
                                  <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">
                                    NF / Fatura:
                                  </span>
                                  <span className="text-voltim-purple dark:text-voltim-accent font-black">
                                    {order.invoice || "S/N"}
                                  </span>
                                </div>
                                <div className="flex justify-between text-xs">
                                  <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">
                                    Volume:
                                  </span>
                                  <span className="text-slate-800 dark:text-slate-100 font-black">
                                    {order.volume || 0} vol
                                  </span>
                                </div>
                                <div className="flex justify-between text-xs">
                                  <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">
                                    Metragem:
                                  </span>
                                  <span className="text-slate-800 dark:text-slate-100 font-black">
                                    {order.cubicMeters?.toFixed(3) || "0.000"}{" "}
                                    m³
                                  </span>
                                </div>
                                {!isDriver && (
                                  <div className="pt-2">
                                    <button
                                      onClick={() => setManagingCargo(order)}
                                      className="w-full py-2 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
                                    >
                                      Gerir Itens de Carga
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="space-y-4">
                              <h5 className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                <Clock size={14} /> Rastreabilidade
                              </h5>
                              <div className="flex flex-wrap gap-2">
                                {order.history?.map((h, idx) => (
                                  <div
                                    key={idx}
                                    className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl p-3 flex flex-col items-center min-w-[100px] shadow-sm"
                                  >
                                    <span className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">
                                      {h.status}
                                    </span>
                                    <span className="text-[8px] text-slate-400 dark:text-slate-500 mt-1">
                                      {formatDateTimeBR(h.timestamp)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>

                          <div className="space-y-6">
                            <div className="space-y-4">
                              <h5 className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                <CheckCircle2 size={14} /> Ações de Entrega
                              </h5>
                              <div className="grid grid-cols-2 gap-4">
                                {isDriver && (
                                  <>
                                    <button
                                      onClick={() =>
                                        handleUpdateStatus(
                                          order.id,
                                          OrderStatus.ENTREGUE,
                                        ).catch(err => console.error("Error updating status:", err))
                                      }
                                      disabled={
                                        order.status === OrderStatus.ENTREGUE
                                      }
                                      className={`py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest flex flex-col items-center justify-center gap-2 transition-all ${order.status === OrderStatus.ENTREGUE ? "bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 border border-green-100 dark:border-green-900/30 opacity-50" : "bg-voltim-green text-voltim-dark hover:scale-[1.02] shadow-lg shadow-voltim-green/20"}`}
                                    >
                                      <CheckCircle2 size={24} />
                                      Confirmar Entrega
                                    </button>
                                    <button
                                      onClick={() =>
                                        handleUpdateStatus(
                                          order.id,
                                          OrderStatus.NAO_ENTREGUE,
                                        ).catch(err => console.error("Error updating status:", err))
                                      }
                                      disabled={
                                        order.status ===
                                        OrderStatus.NAO_ENTREGUE
                                      }
                                      className={`py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest flex flex-col items-center justify-center gap-2 transition-all ${order.status === OrderStatus.NAO_ENTREGUE ? "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border border-red-100 dark:border-red-900/30 opacity-50" : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-900/30 hover:text-red-600 dark:hover:text-red-400 hover:border-red-100 dark:hover:border-red-900/30 shadow-sm"}`}
                                    >
                                      <AlertTriangle size={24} />
                                      Não Entregue
                                    </button>
                                    <button
                                      onClick={() =>
                                        setSelectedOrderForProof(order)
                                      }
                                      className="py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 rounded-2xl text-[10px] font-black uppercase tracking-widest flex flex-col items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
                                    >
                                      <Camera
                                        size={24}
                                        className="text-voltim-purple dark:text-voltim-accent"
                                      />
                                      Anexar Canhoto
                                    </button>
                                    {order.status ===
                                      OrderStatus.NAO_ENTREGUE && (
                                      <button
                                        onClick={() =>
                                          handleUpdateStatus(
                                            order.id,
                                            OrderStatus.EXPEDICAO,
                                          ).catch(err => console.error("Error updating status:", err))
                                        }
                                        className="py-4 bg-voltim-purple text-white rounded-2xl text-[10px] font-black uppercase tracking-widest flex flex-col items-center justify-center gap-2 hover:bg-purple-700 transition-all shadow-lg shadow-voltim-purple/20"
                                      >
                                        <History size={24} />
                                        Reagendar (Voltar p/ Expedição)
                                      </button>
                                    )}
                                  </>
                                )}
                                {!isDriver && (
                                  <>
                                    <button
                                      onClick={() => handleWhatsAppOrder(order)}
                                      className="py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 rounded-2xl text-[10px] font-black uppercase tracking-widest flex flex-col items-center justify-center gap-2 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-100 dark:hover:border-emerald-900/30 transition-all"
                                    >
                                      <MessageCircle
                                        size={24}
                                        className="text-emerald-500"
                                      />
                                      Pós-Venda (WhatsApp)
                                    </button>
                                    <button
                                      onClick={() =>
                                        setSelectedOrderForEdit(order)
                                      }
                                      className="py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 rounded-2xl text-[10px] font-black uppercase tracking-widest flex flex-col items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
                                    >
                                      <Edit2
                                        size={24}
                                        className="text-slate-400 dark:text-slate-500"
                                      />
                                      Editar Ficha
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            {order.routingHistory &&
                              order.routingHistory.length > 0 && (
                                <div className="space-y-3 mt-6">
                                  <h5 className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                    <Truck size={14} /> Histórico de
                                    Roteirização
                                  </h5>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {order.routingHistory.map((route, idx) => (
                                      <div
                                        key={idx}
                                        className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl p-4 shadow-sm space-y-2"
                                      >
                                        <div className="flex justify-between items-center border-b border-slate-50 dark:border-slate-700 pb-2">
                                          <span className="text-[10px] font-black text-voltim-purple dark:text-voltim-accent uppercase tracking-widest">
                                            {formatDateBR(route.date)}
                                          </span>
                                          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">
                                            {route.vehicleType}{" "}
                                            {route.plate && `(${route.plate})`}
                                          </span>
                                        </div>
                                        <div className="flex justify-between text-xs">
                                          <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">
                                            Motorista:
                                          </span>
                                          <span className="text-slate-800 dark:text-slate-100 font-black">
                                            {route.driver}
                                          </span>
                                        </div>
                                        <div className="flex justify-between text-xs">
                                          <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">
                                            Início:
                                          </span>
                                          <span className="text-slate-800 dark:text-slate-100 font-black">
                                            {route.departureTime || "--:--"}
                                          </span>
                                        </div>
                                        <div className="flex justify-between text-xs">
                                          <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">
                                            Fim:
                                          </span>
                                          <span className="text-slate-800 dark:text-slate-100 font-black">
                                            {route.arrivalTime || "--:--"}
                                          </span>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                            {!isDriver &&
                              order.status !== OrderStatus.ENTREGUE && (
                                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                                  <button
                                    onClick={() =>
                                      handleRemoveFromRoute(order.id)
                                    }
                                    className="w-full py-3 text-red-500 dark:text-red-400 text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-xl transition-all"
                                  >
                                    <Trash2 size={16} /> Remover do Roteiro
                                    Atual
                                  </button>
                                </div>
                              )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        )}
        {routingOrders.length === 0 && (
          <div className="py-32 flex flex-col items-center justify-center text-slate-300 dark:text-slate-600">
            <Navigation size={64} className="opacity-10 mb-6" />
            <p className="text-sm font-black uppercase tracking-widest opacity-40">
              O seu Roteiro está vazio
            </p>
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 mt-2">
              Adicione novas operações no Diário ou na Expedição
            </p>
          </div>
        )}
      </div>

      {!isDriver && (
        <div className="flex gap-4">
          <button
            onClick={() => {
              const pendingOrders = routingOrders.filter(
                (o) => o.status !== OrderStatus.ENTREGUE,
              );
              if (pendingOrders.length === 0) {
                addToast("Não há pedidos pendentes para limpar.", "info");
                return;
              }
              if (
                window.confirm(
                  `Deseja realmente limpar ${pendingOrders.length} pedidos pendentes do roteiro? Pedidos entregues serão mantidos.`,
                )
              ) {
                pendingOrders.forEach((o) =>
                  handleUpdateStatus(o.id, OrderStatus.FATURAMENTO).catch(err => console.error("Error updating status:", err)),
                );
                addToast("Roteiro limpo com sucesso!", "success");
              }
            }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-red-500 dark:text-red-400 px-8 py-4 rounded-[1.5rem] text-xs font-black uppercase tracking-widest flex items-center gap-3 hover:bg-red-50 dark:hover:bg-red-900/30 transition-all shadow-xl shadow-slate-100 dark:shadow-none"
          >
            <Trash2 size={20} /> Limpar Roteiro
          </button>
        </div>
      )}

      {isDriver && (
        <div className="space-y-6 bg-white dark:bg-slate-900 p-8 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg">
                <Settings size={20} />
              </div>
              <div>
                <h4 className="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight">
                  Configurações do Roteiro
                </h4>
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                  Dados para o relatório diário
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
            <InputGroup
              label="Nome da Rota (Opcional)"
              value={globalRouteConfig.routeName || ""}
              icon={Map}
              onChange={(val) =>
                setGlobalRouteConfig((prev) => ({ ...prev, routeName: val }))
              }
            />
            <InputGroup
              label="Data de Saída"
              value={globalRouteConfig.date}
              icon={Calendar}
              type="date"
              onChange={(val) =>
                setGlobalRouteConfig((prev) => ({ ...prev, date: val }))
              }
            />
            <InputGroup
              label="Motorista Responsável"
              value={globalRouteConfig.driver}
              icon={User}
              onChange={(val) =>
                setGlobalRouteConfig((prev) => ({ ...prev, driver: val }))
              }
            />
            <InputGroup
              label="Tipo de Veículo"
              value={globalRouteConfig.vehicleType}
              select
              options={VEHICLES.map((v) => v.name)}
              onChange={(val) =>
                setGlobalRouteConfig((prev) => ({ ...prev, vehicleType: val }))
              }
            />
            <InputGroup
              label="Matrícula / Placa"
              value={globalRouteConfig.plate}
              onChange={(val) =>
                setGlobalRouteConfig((prev) => ({ ...prev, plate: val }))
              }
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <InputGroup
              label="Hora de Saída"
              value={globalRouteConfig.departureTime || ""}
              icon={Clock}
              type="time"
              onChange={(val) =>
                setGlobalRouteConfig((prev) => ({
                  ...prev,
                  departureTime: val,
                }))
              }
            />
            <InputGroup
              label="KM de Saída"
              value={globalRouteConfig.departureKm || ""}
              type="number"
              onChange={(val) =>
                setGlobalRouteConfig((prev) => ({ ...prev, departureKm: val }))
              }
            />
            <InputGroup
              label="Hora de Chegada"
              value={globalRouteConfig.arrivalTime || ""}
              icon={Clock}
              type="time"
              onChange={(val) =>
                setGlobalRouteConfig((prev) => ({ ...prev, arrivalTime: val }))
              }
            />
            <InputGroup
              label="KM de Chegada"
              value={globalRouteConfig.arrivalKm || ""}
              type="number"
              onChange={(val) =>
                setGlobalRouteConfig((prev) => ({ ...prev, arrivalKm: val }))
              }
            />
          </div>

          <div className="pt-6 border-t border-slate-50 dark:border-slate-800 flex justify-end">
            <button
              onClick={handleSaveGlobalRoute}
              className="px-8 py-4 bg-voltim-purple text-white rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-purple-700 transition-all shadow-xl shadow-voltim-purple/20 flex items-center gap-2"
            >
              <Check size={16} />
              Salvar Roteiro do Dia
            </button>
          </div>
        </div>
      )}

      {showAddOrderModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800"
          >
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight">
                  Adicionar ao Roteiro
                </h3>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                  Selecione pedidos em faturamento para incluir na rota
                </p>
              </div>
              <button
                onClick={() => setShowAddOrderModal(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <Plus className="rotate-45" size={24} />
              </button>
            </div>
            <div className="p-6 max-h-[60vh] overflow-y-auto custom-scrollbar space-y-4">
              {orders.filter((o) => o.status === OrderStatus.FATURAMENTO)
                .length === 0 ? (
                <div className="text-center py-12">
                  <Package className="mx-auto text-slate-200 mb-4" size={48} />
                  <p className="text-slate-400 font-bold">
                    Nenhum pedido aguardando faturamento.
                  </p>
                </div>
              ) : (
                orders
                  .filter((o) => o.status === OrderStatus.FATURAMENTO)
                  .map((order) => (
                    <div
                      key={order.id}
                      className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 hover:border-voltim-purple/30 transition-all group"
                    >
                      <div className="flex-1 min-w-0 pr-4">
                        <p className="font-black text-slate-800 dark:text-slate-100 text-sm truncate">
                          {order.entityName}
                        </p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter truncate">
                          {order.deliveryAddress || order.entityAddress}
                        </p>
                        <div className="flex items-center gap-3 mt-1">
                          <span className="text-[9px] font-black text-voltim-purple bg-voltim-purple/5 px-2 py-0.5 rounded-full">
                            {order.invoice || "S/N"}
                          </span>
                          <span className="text-[9px] font-bold text-slate-400">
                            {order.volume || 0} vol
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          handleUpdateStatus(order.id, OrderStatus.ROTEIRO).catch(err => console.error("Error updating status:", err));
                          addToast(
                            `Pedido de ${order.entityName} adicionado ao roteiro!`,
                            "success",
                          );
                        }}
                        className="bg-voltim-purple text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-voltim-dark transition-all shadow-md shadow-voltim-purple/10 shrink-0"
                      >
                        Adicionar
                      </button>
                    </div>
                  ))
              )}
            </div>
            <div className="p-6 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setShowAddOrderModal(false)}
                className="w-full py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
              >
                Fechar
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {selectedOrderForAfterSales && (
        <AfterSalesModal
          order={selectedOrderForAfterSales}
          onClose={() => setSelectedOrderForAfterSales(null)}
          onSave={handleSaveAfterSales}
          currentUser={currentUser}
          entityPhone={
            entities.find((e) => e.id === selectedOrderForAfterSales.entityId)
              ?.phone
          }
          addToast={addToast}
        />
      )}

      {showOptimizer && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800"
          >
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-voltim-purple/10 text-voltim-purple rounded-xl">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h3 className="text-xl font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight">
                    Otimizador de Rota (IA)
                  </h3>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    Otimização inteligente baseada em localização e tráfego
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowOptimizer(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <Plus className="rotate-45" size={24} />
              </button>
            </div>
            <div className="p-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
              <RouteOptimizer
                onResult={handleOptimizationResult}
                initialAddresses={
                  routingOrders
                    .map((o) => o.deliveryAddress || o.entityAddress)
                    .filter(Boolean) as string[]
                }
              />
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
