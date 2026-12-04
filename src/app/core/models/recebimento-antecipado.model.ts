export type StatusRecebimento = 'A_RECONHECER' | 'RECONHECIDO' | 'CANCELADO';

export interface RecebimentoAntecipado {
  id: string;
  clienteId?: string | null;
  cliente?: { id: string; nome: string; empresa?: string } | null;
  descricao: string;
  valor: number;
  dataRecebimento: string;
  competenciaReconhecimento: string;
  status: StatusRecebimento;
  observacoes?: string | null;
  createdAt: string;
}

export interface RecebimentoAntecipadoPayload {
  clienteId?: string;
  descricao: string;
  valor: number;
  dataRecebimento: string;
  competenciaReconhecimento: string;
  observacoes?: string;
}
