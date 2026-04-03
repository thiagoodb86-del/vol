import { OptimizationResult, CARGO_ITEMS } from "../types";

export async function optimizeRoute(addresses: string[], origin: string): Promise<OptimizationResult> {
  const prompt = `
    Otimize uma rota de entrega começando em "${origin}".
    Lista de endereços de entrega:
    ${addresses.map((addr, i) => `${i + 1}. ${addr}`).join("\n")}
    
    Por favor, ordene estes endereços para criar a rota mais curta e rápida, considerando o tráfego típico da região.
    Para cada parada, forneça uma estimativa de tempo de viagem a partir da parada anterior e a distância.
    Também forneça uma breve explicação do porquê esta ordem foi escolhida.
  `;

  try {
    const response = await fetch('/api/ai/optimize-route', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        schema: {
          type: "OBJECT",
          properties: {
            steps: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  address: { type: "STRING" },
                  estimatedTime: { type: "STRING" },
                  distance: { type: "STRING" },
                  notes: { type: "STRING" }
                },
                required: ["address"]
              }
            },
            totalDistance: { type: "STRING" },
            totalDuration: { type: "STRING" },
            explanation: { type: "STRING" }
          },
          required: ["steps", "explanation"]
        }
      })
    });

    if (!response.ok) {
      throw new Error('Failed to optimize route');
    }

    const data = await response.json();
    return JSON.parse(data.text || "{}") as OptimizationResult;
  } catch (error) {
    console.error("Erro na otimização de rota:", error);
    throw new Error("Não foi possível otimizar a rota no momento.");
  }
}

export async function extractInvoiceData(base64Image: string, mimeType: string): Promise<any> {
  const prompt = `
    Analise esta imagem de uma Nota Fiscal (NF-e) brasileira e extraia as seguintes informações:
    1. Nome da Entidade (Razão Social do Destinatário)
    2. NIF/CNPJ do Destinatário
    3. Número da Nota Fiscal (Número da NF)
    4. Data de Emissão
    5. Itens da Nota (Descrição e Quantidade)
    6. Endereço do Destinatário
    
    Tente também identificar se os itens correspondem a algum destes padrões de embalagem da nossa logística:
    ${CARGO_ITEMS.map(item => `- ${item.name} (ID: ${item.id})`).join("\n")}
  `;

  try {
    const response = await fetch('/api/ai/extract-invoice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        base64Image,
        mimeType,
        schema: {
          type: "OBJECT",
          properties: {
            entityName: { type: "STRING" },
            nif: { type: "STRING" },
            invoiceNumber: { type: "STRING" },
            date: { type: "STRING", description: "Format: YYYY-MM-DD" },
            address: { type: "STRING" },
            items: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  description: { type: "STRING" },
                  quantity: { type: "NUMBER" },
                  matchedItemId: { type: "STRING", nullable: true }
                },
                required: ["description", "quantity"]
              }
            }
          },
          required: ["entityName", "invoiceNumber", "date", "address", "items"]
        }
      })
    });

    if (!response.ok) {
      throw new Error('Failed to extract invoice data');
    }

    const data = await response.json();
    return JSON.parse(data.text || "{}");
  } catch (error) {
    console.error("Erro na extração de dados da NF-e:", error);
    throw new Error("Não foi possível processar a Nota Fiscal no momento.");
  }
}
