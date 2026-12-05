export interface Cliente {
  id: string;
  nome: string;
  empresa?: string;
  cpfCnpj?: string;
  email?: string;
  telefone?: string;
  regimeTributario?: string;
  cnae?: string;
  anexoSimples?: string;
  uf?: string;
  municipio?: string;
  optanteSimplesHibrido?: boolean;
  criadoEm: string;
}

export interface ClientePayload {
  nome: string;
  empresa?: string;
  cpfCnpj?: string;
  email?: string;
  telefone?: string;
  regimeTributario?: string;
  cnae?: string;
  anexoSimples?: string;
  uf?: string;
  municipio?: string;
  optanteSimplesHibrido?: boolean;
}
