export const generateId = () => {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
  } catch (e) {
    // Fallback for non-secure contexts or older browsers
  }
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
};

export const formatCep = (value: string) => {
  const numbers = value.replace(/\D/g, '');
  return numbers.replace(/(\d{5})(\d{3})/, '$1-$2').slice(0, 9);
};

export const fetchAddressByCep = async (cep: string) => {
  try {
    const cleanCep = cep.replace(/\D/g, '');
    if (cleanCep.length !== 8) return null;
    const response = await fetch(`/api/cep/${cleanCep}`);
    const data = await response.json();
    if (data.erro) return null;
    return {
      address: `${data.logradouro}, ${data.bairro}, ${data.localidade} - ${data.uf}`,
      city: data.localidade,
      state: data.uf
    };
  } catch (error) {
    console.error('Erro ao buscar CEP:', error);
    return null;
  }
};
