export type RegimeEmissor = 'SIMPLES_NACIONAL' | 'LUCRO_PRESUMIDO' | 'LUCRO_REAL';
export type TipoNota = 'NFE' | 'NFSE';
export type StatusNota = 'RASCUNHO' | 'PRONTA' | 'ATENCAO' | 'CORRIGIR';

export interface EmissorConfig {
  razaoSocial: string;
  cnpj: string;
  inscricaoEstadual?: string | null;
  inscricaoMunicipal?: string | null;
  regimeTributario: RegimeEmissor;
  cnae?: string | null;
  uf: string;
  municipio: string;
  serie?: string;
  contribuinteIbsCbs?: boolean;
}

export interface ItemNota {
  descricao: string;
  codigo?: string;
  cfop?: string;
  cst?: string;
  quantidade: number;
  valorUnitario: number;
  desconto?: number;
  valorTotal: number;
  aliquotaIcms?: number | null;
  aliquotaIss?: number | null;
  aliquotaCbs?: number | null;
  aliquotaIbs?: number | null;
}

export interface ProblemaNota {
  severidade: 'ERRO' | 'ALERTA';
  codigo: string;
  campo: string;
  mensagem: string;
}

export interface ResultadoValidacao {
  score: number;
  resultado: 'PRONTA' | 'ATENCAO' | 'CORRIGIR';
  problemas: ProblemaNota[];
  avisoLegal: string;
}

export interface NotaRascunho {
  id: string;
  tipo: TipoNota;
  naturezaOperacao: string;
  dataEmissao: string;
  ufDestino?: string | null;
  destinatarioNome: string;
  destinatarioDocumento?: string | null;
  itens: ItemNota[];
  totalNota: number;
  status: StatusNota;
  scoreValidacao?: number | null;
  resultadoValidacao?: ResultadoValidacao | null;
  analiseIA?: string | null;
  createdAt: string;
}

export interface NotaRascunhoPayload {
  tipo: TipoNota;
  naturezaOperacao: string;
  dataEmissao: string;
  ufDestino?: string;
  destinatarioNome: string;
  destinatarioDocumento?: string;
  itens: ItemNota[];
  totalNota: number;
}
