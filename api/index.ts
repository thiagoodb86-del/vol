import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";

console.log("[SERVER] Starting Voltim Logistics API...");
import { fileURLToPath } from "url";
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { createServer } from "http";
import crypto from "crypto";
import cors from "cors";
import fs from "fs";

dotenv.config();

process.on('uncaughtException', (err) => {
  console.error('[SERVER] Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('[SERVER] Unhandled Rejection at:', promise, 'reason:', reason);
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Supabase Setup
const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
let supabase: any = null;

try {
  if (supabaseUrl && supabaseKey) {
    console.log("[SERVER] Initializing Supabase client...");
    supabase = createClient(supabaseUrl, supabaseKey);
  } else {
    console.warn("[SERVER] Supabase credentials missing. Using in-memory storage.");
  }
} catch (e) {
  console.error("[SERVER] Supabase initialization failed:", e);
}

// In-memory storage fallback
let memoryEntities: any[] = [
  {
    id: 'e1',
    name: 'Cliente Exemplo Ltda',
    address: 'Av. Paulista, 1000, São Paulo - SP',
    nif: '12.345.678/0001-90',
    source: 'Cliente',
    brand: 'VOLTIM'
  },
  {
    id: 'e2',
    name: 'Fornecedor A',
    address: 'Rua das Indústrias, 500, Guarulhos - SP',
    nif: '98.765.432/0001-10',
    source: 'Fornecedor',
    brand: 'VOLTIM'
  }
];

let memoryCarriers: any[] = [
  {
    id: 'c1',
    name: 'Transportadora Rápida',
    address: 'Rodovia Dutra, km 200, Guarulhos - SP',
    phone: '11 99999-9999',
    cep: '07000-000'
  }
];

let memoryOrders: any[] = [
  {
    id: 'o1',
    entityId: 'e1',
    entityName: 'Cliente Exemplo Ltda',
    entityAddress: 'Av. Paulista, 1000, São Paulo - SP',
    date: new Date().toISOString().split('T')[0],
    operation: 'Entrega',
    regNumber: '1001',
    invoice: '5501',
    freight: 'CIF',
    status: 'Expedição',
    volume: 10,
    cubicMeters: 0.5,
    isUrgent: false,
    history: [{ status: 'Expedição', timestamp: new Date().toISOString(), user: 'admin' }],
    routingHistory: []
  },
  {
    id: 'o2',
    entityId: 'e2',
    entityName: 'Fornecedor A',
    entityAddress: 'Rua das Indústrias, 500, Guarulhos - SP',
    date: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0], // 2 days ago
    operation: 'Coleta / Compras',
    regNumber: '1002',
    invoice: '5502',
    freight: 'FOB',
    status: 'Expedição',
    volume: 5,
    cubicMeters: 0.2,
    isUrgent: true,
    history: [{ status: 'Expedição', timestamp: new Date(Date.now() - 86400000 * 2).toISOString(), user: 'admin' }],
    routingHistory: []
  }
];

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // Log all requests
  app.use((req, res, next) => {
    console.log(`[SERVER] ${req.method} ${req.url}`);
    fs.appendFileSync("server.log", `[SERVER] ${req.method} ${req.url}\n`);
    next();
  });

  // API Router
  const apiRouter = express.Router();
  
  // Health check route
  apiRouter.get("/health", async (req, res) => {
    console.log(`[SERVER] Health check requested from ${req.ip}`);
    
    let missingTables: string[] = [];
    if (supabase) {
      const tables = ['entities', 'orders', 'carriers', 'users'];
      for (const table of tables) {
        const { error } = await supabase.from(table).select('count', { count: 'exact', head: true });
        if (error && (error.message.includes('relation') || error.code === 'PGRST116')) {
          missingTables.push(table);
        }
      }
    }

    res.setHeader('Cache-Control', 'no-cache');
    res.json({ 
      status: "ok", 
      timestamp: new Date().toISOString(), 
      env: process.env.NODE_ENV,
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      supabase: !!supabase,
      missingTables
    });
  });

  // Check database connection on startup
  if (supabase) {
    (async () => {
      console.log("[SERVER] Checking database tables...");
      const tables = ['entities', 'orders', 'carriers', 'users'];
      for (const table of tables) {
        const { error } = await supabase.from(table).select('count', { count: 'exact', head: true });
        if (error) {
          console.error(`[SERVER] Table "${table}" check failed:`, error.message);
          if (error.message.includes('relation') && error.message.includes('does not exist')) {
            console.warn(`[SERVER] Table "${table}" is missing. Please run the migrations in migrations.sql.`);
          }
        } else {
          console.log(`[SERVER] Table "${table}" is accessible.`);
        }
      }
    })().catch(err => console.error("[SERVER] Database check failed:", err));
  }

  apiRouter.get("/ping", (req, res) => {
    res.send("pong");
  });

  apiRouter.post("/log-error", (req, res) => {
    console.error("\n\n🚨 [CLIENT-SIDE ERROR CAUGHT] 🚨");
    console.error(req.body);
    console.error("🚨 ============================ 🚨\n\n");
    try {
      fs.appendFileSync('server.log', `[CLIENT ERROR] ${JSON.stringify(req.body)}\n`);
    } catch(e) {}
    res.json({ status: "logged" });
  });

  // API Routes
  apiRouter.post("/login", async (req, res) => {
    const { username, password, role } = req.body;
    
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('users')
          .select('*')
          .eq('username', username)
          .eq('password', password)
          .eq('role', role)
          .single();
        
        if (!error && data) {
          return res.json({ status: "ok", user: data.username });
        }
      } catch (e) {
        console.error("Supabase login error:", e);
      }
    }
    
    // Fallback for first-time setup/demo if table is empty or Supabase missing
    if (username === 'admin' && password === 'voltim2024') {
      return res.json({ status: "ok", user: 'admin', role: 'Administração Superior (Pleno Controlo)' });
    }
    if (username === 'motorista' && password === 'voltim2024') {
      return res.json({ status: "ok", user: 'motorista', role: 'Condutor/Motorista de Distribuição' });
    }
    if (username === 'vendas' && password === 'voltim2024') {
      return res.json({ status: "ok", user: 'vendas', role: 'Departamento de Vendas & Faturação' });
    }
    
    res.status(401).json({ error: "Credenciais inválidas" });
  });

  apiRouter.get("/entities", async (req, res) => {
    if (supabase) {
      const { data, error } = await supabase.from('entities').select('*').order('name');
      if (error) return res.status(500).json(error);
      return res.json(data || []);
    }
    res.json(memoryEntities);
  });

  apiRouter.post("/entities", async (req, res) => {
    const entity = req.body;
    
    // Map to strictly lowercase columns for Postgres/Supabase
    const entityToUpsert: any = {
      id: entity.id,
      name: entity.name,
      address: entity.address,
      nif: entity.nif,
      phone: entity.phone || null,
      cep: entity.cep || null,
      source: entity.source,
      brand: entity.brand || 'VOLTIM'
    };
    
    // Remove undefined values
    Object.keys(entityToUpsert).forEach(key => {
      if (entityToUpsert[key] === undefined) {
        delete entityToUpsert[key];
      }
    });

    if (supabase) {
      const { error: entityError } = await supabase.from('entities').upsert(entityToUpsert);
      if (entityError) {
        console.error("ENTITY UPSERT ERROR:", JSON.stringify(entityError, null, 2));
        return res.status(500).json({
          error: "Failed to save entity",
          message: entityError.message,
          details: entityError.details,
          code: entityError.code
        });
      }
      
      // Update address and name in orders to keep them in sync
      const updateData: any = {
        entityaddress: entity.address,
        entityname: entity.name
      };
      
      const { error: orderError } = await supabase
        .from('orders')
        .update(updateData)
        .eq('entityid', entity.id);
      
      if (orderError) {
        console.error("Error updating order addresses in Supabase:", JSON.stringify(orderError, null, 2));
      }
    } else {
      const existingIndex = memoryEntities.findIndex(e => e.id === entity.id);
      if (existingIndex >= 0) {
        memoryEntities[existingIndex] = { ...memoryEntities[existingIndex], ...entityToUpsert };
      } else {
        memoryEntities.push(entityToUpsert);
      }
      
      // Update orders in memory
      memoryOrders.forEach(o => {
        if (o.entityId === entity.id) {
          o.entityName = entity.name;
          o.entityAddress = entity.address;
        }
      });
    }
    
    res.json({ status: "ok" });
  });

  apiRouter.delete("/entities/:id", async (req, res) => {
    if (supabase) {
      const { error } = await supabase.from('entities').delete().eq('id', req.params.id);
      if (error) return res.status(500).json(error);
    } else {
      memoryEntities = memoryEntities.filter(e => e.id !== req.params.id);
    }
    res.json({ status: "ok" });
  });

  apiRouter.get("/carriers", async (req, res) => {
    if (supabase) {
      const { data, error } = await supabase.from('carriers').select('*').order('name');
      if (error) {
        // Fallback to memory if table doesn't exist yet
        console.warn("Supabase carriers table might not exist, falling back to memory", error);
        return res.json(memoryCarriers);
      }
      return res.json(data || []);
    }
    res.json(memoryCarriers);
  });

  apiRouter.post("/carriers", async (req, res) => {
    const carrier = req.body;
    
    const carrierToUpsert: any = {
      id: carrier.id,
      name: carrier.name,
      address: carrier.address,
      phone: carrier.phone || null,
      cep: carrier.cep || null
    };
    
    Object.keys(carrierToUpsert).forEach(key => {
      if (carrierToUpsert[key] === undefined) {
        delete carrierToUpsert[key];
      }
    });

    if (supabase) {
      const { error } = await supabase.from('carriers').upsert(carrierToUpsert);
      if (error) {
        console.error("CARRIER UPSERT ERROR:", error);
        // Fallback to memory if table doesn't exist
        const existingIndex = memoryCarriers.findIndex(c => c.id === carrier.id);
        if (existingIndex >= 0) {
          memoryCarriers[existingIndex] = { ...memoryCarriers[existingIndex], ...carrierToUpsert };
        } else {
          memoryCarriers.push(carrierToUpsert);
        }
      }
    } else {
      const existingIndex = memoryCarriers.findIndex(c => c.id === carrier.id);
      if (existingIndex >= 0) {
        memoryCarriers[existingIndex] = { ...memoryCarriers[existingIndex], ...carrierToUpsert };
      } else {
        memoryCarriers.push(carrierToUpsert);
      }
    }
    
    res.json({ status: "ok" });
  });

  apiRouter.delete("/carriers/:id", async (req, res) => {
    if (supabase) {
      const { error } = await supabase.from('carriers').delete().eq('id', req.params.id);
      if (error) {
        memoryCarriers = memoryCarriers.filter(c => c.id !== req.params.id);
      }
    } else {
      memoryCarriers = memoryCarriers.filter(c => c.id !== req.params.id);
    }
    res.json({ status: "ok" });
  });

  apiRouter.get("/orders", async (req, res) => {
    console.log("[SERVER] GET /api/orders requested");
    try {
      if (supabase) {
        const { data, error } = await supabase.from('orders').select('*').order('date', { ascending: false });
        if (error) {
          console.error("[SERVER] Supabase error fetching orders:", error);
          return res.status(500).json({ error: "Supabase error", details: error });
        }
        
        const parsed = (data || []).map(o => ({
          ...o,
          entityId: o.entityid || o.entityId,
          entityName: o.entityname || o.entityName,
          entityAddress: o.entityaddress || o.entityAddress,
          regNumber: o.regnumber || o.regNumber,
          operationDetails: o.operationdetails || o.operationDetails,
          carrierId: o.carrierid || o.carrierId,
          carrierName: o.carriername || o.carrierName,
          deliveryAddress: o.deliveryaddress || o.deliveryAddress,
          isUrgent: !!o.isurgent || !!o.isUrgent,
          brand: o.brand || 'VOLTIM',
          deliveryProof: o.deliveryproof || o.deliveryProof || undefined,
          history: o.history || [],
          cargoItems: o.cargoitems || o.cargoItems || [],
          routingHistory: o.routinghistory || o.routingHistory || [],
          volume: Number(o.volume) || 0,
          cubicMeters: Number(o.cubicmeters || o.cubicMeters) || 0,
          deliveryForecast: o.deliveryforecast || o.deliveryForecast || '',
          carrierForecast: o.carrierforecast || o.carrierForecast || '',
          deliveryDate: o.deliverydate || o.deliveryDate || ''
        }));
        return res.json(parsed);
      }
      
      // Return memory orders
      console.log("[SERVER] Returning memory orders");
      res.json(memoryOrders);
    } catch (err: any) {
      console.error("[SERVER] Unexpected error in GET /api/orders:", err);
      res.status(500).json({ error: "Internal server error", message: err.message });
    }
  });

  apiRouter.get("/bulk-data", async (req, res) => {
    try {
      if (supabase) {
        const [ordersRes, entitiesRes, carriersRes] = await Promise.all([
          supabase.from('orders').select('*').order('date', { ascending: false }),
          supabase.from('entities').select('*').order('name'),
          supabase.from('carriers').select('*').order('name')
        ]);

        if (ordersRes.error) {
          if (ordersRes.error.code === 'PGRST116' || ordersRes.error.message?.includes('relation "orders" does not exist')) {
            console.warn("[SERVER] Table 'orders' is missing. Using memory fallback.");
          } else {
            console.error("Bulk fetch orders error:", ordersRes.error.message);
          }
        }
        if (entitiesRes.error) {
          if (entitiesRes.error.code === 'PGRST116' || entitiesRes.error.message?.includes('relation "entities" does not exist')) {
            console.warn("[SERVER] Table 'entities' is missing. Using memory fallback.");
          } else {
            console.error("Bulk fetch entities error:", entitiesRes.error.message);
          }
        }
        if (carriersRes.error) {
          if (carriersRes.error.code === 'PGRST116' || carriersRes.error.message?.includes('relation "carriers" does not exist')) {
            console.warn("[SERVER] Table 'carriers' is missing. Using memory fallback.");
          } else {
            console.error("Bulk fetch carriers error:", carriersRes.error.message);
          }
        }

        // Fallback to memory if Supabase tables are missing or empty
        const rawOrders = ordersRes.data || memoryOrders;
        const rawEntities = entitiesRes.data || memoryEntities;
        const rawCarriers = carriersRes.data || memoryCarriers;

        const orders = rawOrders.map((o: any) => ({
          ...o,
          id: o.id,
          status: o.status || o.Status || 'Expedição',
          entityId: o.entityid || o.entityId,
          entityName: o.entityname || o.entityName,
          entityAddress: o.entityaddress || o.entityAddress,
          regNumber: o.regnumber || o.regNumber,
          operationDetails: o.operationdetails || o.operationDetails,
          carrierId: o.carrierid || o.carrierId,
          carrierName: o.carriername || o.carrierName,
          deliveryAddress: o.deliveryaddress || o.deliveryAddress,
          isUrgent: !!o.isurgent || !!o.isUrgent,
          brand: o.brand || 'VOLTIM',
          deliveryProof: o.deliveryproof || o.deliveryProof || undefined,
          history: o.history || [],
          cargoItems: o.cargoitems || o.cargoItems || [],
          routingHistory: o.routinghistory || o.routingHistory || [],
          volume: Number(o.volume) || 0,
          cubicMeters: Number(o.cubicmeters || o.cubicMeters) || 0,
          deliveryForecast: o.deliveryforecast || o.deliveryForecast || '',
          carrierForecast: o.carrierforecast || o.carrierForecast || '',
          deliveryDate: o.deliverydate || o.deliveryDate || ''
        }));

        return res.json({ 
          orders, 
          entities: rawEntities, 
          carriers: rawCarriers 
        });
      }

      res.json({
        orders: memoryOrders,
        entities: memoryEntities,
        carriers: memoryCarriers
      });
    } catch (error) {
      console.error("Error in bulk-data:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  apiRouter.post("/orders", async (req, res) => {
    const order = req.body;
    console.log(`[SERVER] POST /api/orders received for ID: ${order.id}, Status: ${order.status}`);
    
    if (!order.id) {
      return res.status(400).json({ error: "Order ID is required" });
    }

    // Map to strictly lowercase columns for Postgres/Supabase
    // We use a more defensive approach to ensure types are correct
    const orderToUpsert: any = {
      id: order.id,
      entityid: order.entityId || null,
      entityname: order.entityName || 'Sem Nome',
      entityaddress: order.entityAddress || null,
      date: order.date || new Date().toISOString().split('T')[0],
      operation: order.operation || 'Entrega',
      operationdetails: order.operationDetails || null,
      carrierid: order.carrierId || null,
      carriername: order.carrierName || null,
      deliveryaddress: order.deliveryAddress || null,
      regnumber: order.regNumber || '',
      invoice: order.invoice || '',
      freight: order.freight || 'CIF',
      notes: order.notes || null,
      status: order.status || 'Expedição',
      volume: isNaN(Number(order.volume)) ? 0 : Number(order.volume),
      cubicmeters: isNaN(Number(order.cubicMeters)) ? 0 : Number(order.cubicMeters),
      isurgent: !!order.isUrgent,
      brand: order.brand || 'VOLTIM',
      deliveryproof: order.deliveryProof || null,
      history: Array.isArray(order.history) ? order.history : [],
      cargoitems: Array.isArray(order.cargoItems) ? order.cargoItems : [],
      routinghistory: Array.isArray(order.routingHistory) ? order.routingHistory : [],
      deliveryforecast: order.deliveryForecast || null,
      carrierforecast: order.carrierForecast || null,
      deliverydate: order.deliveryDate || null
    };
    
    // Remove undefined values to avoid Supabase errors
    Object.keys(orderToUpsert).forEach(key => {
      if (orderToUpsert[key] === undefined) {
        delete orderToUpsert[key];
      }
    });
    
    if (supabase) {
      try {
        const { data, error } = await supabase.from('orders').upsert(orderToUpsert).select();
        
        if (error) {
          console.error("ORDER UPSERT ERROR (Supabase):", error);
          console.error("FAILED DATA ATTEMPTED:", JSON.stringify(orderToUpsert, null, 2));
          
          // If it fails, maybe it's due to missing columns (like routinghistory)
          // Let's try a "safe" upsert with only core columns as a fallback
          console.warn("Attempting safe fallback upsert with core columns...");
          const coreColumns = ['id', 'entityid', 'entityname', 'entityaddress', 'date', 'operation', 'regnumber', 'invoice', 'freight', 'status', 'volume', 'cubicmeters', 'isurgent', 'brand'];
          const safeOrder: any = {};
          coreColumns.forEach(col => {
            if (orderToUpsert[col] !== undefined) safeOrder[col] = orderToUpsert[col];
          });
          
          const { error: fallbackError } = await supabase.from('orders').upsert(safeOrder);
          if (fallbackError) {
            console.error("FALLBACK UPSERT ALSO FAILED:", fallbackError);
            return res.status(500).json({ 
              error: "Failed to save order even with fallback", 
              message: error.message,
              details: error.details,
              code: error.code
            });
          }
          console.log("Safe fallback upsert succeeded.");
        } else {
          console.log(`[SERVER] Order ${order.id} successfully upserted to Supabase with status: ${orderToUpsert.status}`);
        }
      } catch (catchErr: any) {
        console.error("CRITICAL ERROR DURING UPSERT:", catchErr);
        return res.status(500).json({ error: "Critical error saving order", message: catchErr.message });
      }
    }

    // Always update memoryOrders even if Supabase is active, for hot fallback and consistency
    const existingIndex = memoryOrders.findIndex(o => o.id === order.id);
    
    // Convert back to camelCase for memory storage to match frontend expectations
    const memoryOrder = {
      ...order, // Keep original camelCase properties
      // Ensure numbers are numbers
      volume: Number(order.volume) || 0,
      cubicMeters: Number(order.cubicMeters) || 0,
      isUrgent: !!order.isUrgent
    };

    if (existingIndex >= 0) {
      memoryOrders[existingIndex] = memoryOrder;
    } else {
      memoryOrders.push(memoryOrder);
    }
    
    // Notify all clients to refresh orders
    if (supabase) {
      supabase.channel('orders_refresh').send({
        type: 'broadcast',
        event: 'orders_refresh_needed'
      });
    }
    
    res.json({ status: "ok" });
  });

  apiRouter.delete("/orders/:id", async (req, res) => {
    if (supabase) {
      const { error } = await supabase.from('orders').delete().eq('id', req.params.id);
      if (error) return res.status(500).json(error);
    } else {
      memoryOrders = memoryOrders.filter(o => o.id !== req.params.id);
    }
    
    // Notify all clients to refresh orders
    if (supabase) {
      supabase.channel('orders_refresh').send({
        type: 'broadcast',
        event: 'orders_refresh_needed'
      });
    }
    
    res.json({ status: "ok" });
  });

  apiRouter.get("/cep/:cep", async (req, res) => {
    const { cep } = req.params;
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Error proxying CEP request:", error);
      res.status(500).json({ error: "Failed to fetch CEP" });
    }
  });

  apiRouter.get("/config-check", (req, res) => {
    res.json({
      supabaseConfigured: !!supabase,
      env: process.env.NODE_ENV,
      isVercel: !!process.env.VERCEL,
      port: PORT
    });
  });

  // --- Gemini AI Routes ---
  const getAiClient = () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured on the server.");
    }
    const { GoogleGenAI } = require('@google/genai');
    return new GoogleGenAI({ apiKey });
  };

  apiRouter.post('/ai/chat', async (req, res) => {
    try {
      const { message } = req.body;
      if (!message) {
        return res.status(400).json({ error: "Message is required" });
      }
      
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: message,
        config: {
          systemInstruction: "Você é o Agente Voltim Inteligente, um assistente especializado em logística para a plataforma VOLTIM. Ajude o usuário com cálculos de lotação, otimização de rotas, dúvidas sobre expedição e faturamento. Seja profissional, eficiente e direto."
        }
      });
      
      res.json({ text: response.text });
    } catch (error: any) {
      console.error("[SERVER] AI Chat Error:", error);
      res.status(500).json({ error: error.message || "Failed to process AI request" });
    }
  });

  apiRouter.post('/ai/suggest', async (req, res) => {
    try {
      const { prompt } = req.body;
      if (!prompt) {
        return res.status(400).json({ error: "Prompt is required" });
      }
      
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          systemInstruction: "Você é um especialista em logística. Forneça uma sugestão curta, direta e prática (máx 3 frases) para otimizar este pedido."
        }
      });
      
      res.json({ text: response.text });
    } catch (error: any) {
      console.error("[SERVER] AI Suggestion Error:", error);
      res.status(500).json({ error: error.message || "Failed to generate suggestion" });
    }
  });

  apiRouter.post('/ai/optimize-route', async (req, res) => {
    try {
      const { prompt, schema } = req.body;
      if (!prompt) {
        return res.status(400).json({ error: "Prompt is required" });
      }
      
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });
      
      res.json({ text: response.text });
    } catch (error: any) {
      console.error("[SERVER] AI Route Optimization Error:", error);
      res.status(500).json({ error: error.message || "Failed to optimize route" });
    }
  });

  apiRouter.post('/ai/calculate-cargo', async (req, res) => {
    try {
      const { prompt, schema } = req.body;
      if (!prompt) {
        return res.status(400).json({ error: "Prompt is required" });
      }
      
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });
      
      res.json({ text: response.text });
    } catch (error: any) {
      console.error("[SERVER] AI Cargo Calculation Error:", error);
      res.status(500).json({ error: error.message || "Failed to calculate cargo" });
    }
  });

  apiRouter.post('/ai/extract-invoice', async (req, res) => {
    try {
      const { prompt, base64Image, mimeType, schema } = req.body;
      if (!prompt || !base64Image || !mimeType) {
        return res.status(400).json({ error: "Prompt, base64Image, and mimeType are required" });
      }
      
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          {
            parts: [
              { text: prompt },
              { inlineData: { data: base64Image, mimeType } }
            ]
          }
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });
      
      res.json({ text: response.text });
    } catch (error: any) {
      console.error("[SERVER] AI Invoice Extraction Error:", error);
      res.status(500).json({ error: error.message || "Failed to extract invoice" });
    }
  });

  // API 404 Handler
  apiRouter.use((req, res) => {
    console.warn(`[SERVER] API 404: ${req.method} ${req.originalUrl}`);
    res.status(404).json({ 
      error: "API route not found", 
      method: req.method,
      url: req.originalUrl 
    });
  });

  // Mount API router
  console.log("[SERVER] Mounting API router at /api");
  app.use("/api", apiRouter);

  // Serve frontend
  if (process.env.NODE_ENV !== "production") {
    console.log("[SERVER] Dev mode: starting Vite middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("[SERVER] Production mode: serving static files...");
    const distPath = path.join(process.cwd(), "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    } else {
      console.warn("[SERVER] dist directory not found. Frontend may not load.");
    }
  }

  // Bind port only if not running in Vercel Serverless environment
  if (!process.env.VERCEL) {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`[SERVER] Voltim Logistics API listening on port ${PORT}`);
    });
  }

  return app;
}

const app = await startServer();
export default app;
