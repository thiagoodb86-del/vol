export enum UserRoles {
  ADMIN = 'Administração Superior (Pleno Controlo)',
  SALES = 'Departamento de Vendas & Faturação',
  DRIVER = 'Condutor/Motorista de Distribuição'
}

export enum OrderStatus {
  VENDAS = 'Vendas',
  PRODUCAO = 'Produção',
  EXPEDICAO = 'Expedição',
  PRONTO = 'Pronto',
  FATURAMENTO = 'Faturamento',
  ROTEIRO = 'Roteiro',
  ENTREGUE = 'Entregue',
  NAO_ENTREGUE = 'Não Entregue'
}

export interface Entity {
  id: string;
  name: string;
  address: string;
  nif: string;
  phone?: string;
  cep?: string;
  source: 'Cliente' | 'Fornecedor';
  brand?: 'VOLTIM' | 'RISSO' | 'NPJ EXPRESS';
}

export interface OrderHistoryEntry {
  status: OrderStatus;
  timestamp: string;
  user?: string;
}

export interface CargoItemData {
  itemId: string;
  quantity: number;
}

export interface Carrier {
  id: string;
  name: string;
  address: string;
  phone?: string;
  cep?: string;
  nif?: string;
  email?: string;
  serviceArea?: string;
}

export interface AfterSalesData {
  arrivalDateForecast?: string;
  actualDeliveryDate?: string;
  carrierDeliveryDate?: string;
  carrierDeliveryConfirmed?: boolean;
  satisfiedWithDelivery?: boolean;
  satisfactionScore?: number;
  issueType?: 'Avaria' | 'Atraso' | 'Extravio' | 'Incompleto' | 'Nenhum';
  isResolved?: boolean;
  resolutionDate?: string;
  notes?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface Order {
  id: string;
  entityId: string;
  entityName: string;
  entityAddress?: string;
  date: string;
  operation: 'Entrega' | 'Coleta / Compras' | 'Entrega / Transp.' | 'Retira / Cliente' | 'Transp. / Retira';
  operationDetails?: string; // New field for the extra input
  carrierId?: string;
  carrierName?: string;
  deliveryAddress?: string;
  brand?: 'VOLTIM' | 'RISSO' | 'NPJ EXPRESS';
  regNumber: string;
  invoice: string;
  freight: 'CIF' | 'FOB';
  notes?: string;
  isUrgent?: boolean;
  status: OrderStatus;
  volume?: number;
  cubicMeters?: number;
  cargoItems?: CargoItemData[];
  deliveryForecast?: string;
  carrierForecast?: string;
  deliveryDate?: string;
  history?: OrderHistoryEntry[];
  routingHistory?: RouteConfig[];
  deliveryProof?: {
    responsible: string;
    doc: string;
    notes: string;
    signature: string;
    photo: string;
    timestamp: string;
  };
  afterSales?: AfterSalesData;
}

export const CARGO_ITEMS = [
  { id: 'caixa-m', name: 'Caixa M (Mix Padrão)', volume: 0.035, stock: 150 },
  { id: 'caixa-p1', name: 'Caixa P Voltim (24x13x31)', volume: 0.011, stock: 80 },
  { id: 'caixa-p2', name: 'Caixa P Lisa (24x13x31)', volume: 0.014, stock: 45 },
  { id: 'caixa-g-voltim', name: 'Caixa G Voltim (27x27x44)', volume: 0.032, stock: 30 },
  { id: 'caixa-g-lisa', name: 'Caixa G Lisa (27x27x44)', volume: 0.032, stock: 25 },
  { id: 'lacre-hidro', name: 'Lacre Hidro', volume: 0.0522, stock: 500 },
  { id: 'limitador-formiga', name: 'Limitador de Formiga', volume: 0.04, stock: 200 },
  { id: 'lacre-registro', name: 'Lacre Registro', volume: 0.0605, stock: 400 },
  { id: 'lacre-gas', name: 'Lacre Gás', volume: 0.06, stock: 350 },
  { id: 'lacre-seguranca', name: 'Lacre Segurança', volume: 0.036, stock: 600 },
  { id: 'hostia', name: 'Hóstia', volume: 0.04, stock: 100 },
  { id: 'saco-voltim', name: 'Saco Voltim', volume: 0.03, stock: 1000 },
];

export const VEHICLES = [
  { id: 'fiorino', name: 'Fiorino', capacity: 3.13 },
  { id: 'bongo', name: 'Kia Bongo', capacity: 9.6 },
];

export interface RouteStep {
  address: string;
  estimatedTime?: string;
  distance?: string;
  notes?: string;
}

export interface OptimizationResult {
  steps: RouteStep[];
  totalDistance: string;
  totalDuration: string;
  explanation: string;
}

export interface RouteConfig {
  routeName?: string;
  date: string;
  driver: string;
  vehicleType: string;
  plate: string;
  departureTime?: string;
  departureKm?: string;
  arrivalTime?: string;
  arrivalKm?: string;
  isReleased?: boolean;
  valFuel?: string;
  valToll?: string;
  valLunch?: string;
}
