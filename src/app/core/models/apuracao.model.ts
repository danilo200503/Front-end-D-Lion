export type AnexoSimples = 'I' | 'II' | 'III' | 'IV' | 'V';

export type RegimeTributario = 'SIMPLES_NACIONAL' | 'LUCRO_PRESUMIDO' | 'LUCRO_REAL';

export interface Apuracao {
  id: string;
  clienteId?: string;
  cliente?: { id: string; nome: string; empresa?: string } | null;
  competencia: string;
  regimeTributario: RegimeTributario;
  receitaBrutaPeriodo?: number;
  totalDebitos: number;
  totalCreditos: number;
  valorApurado: number;
  detalhamento?: {
    anexo?: string;
    receitaBrutaUltimos12Meses?: number;
    aliquotaEfetivaPercentual?: number;
    faixaUtilizada?: number;
    metodologia?: string;
    anexoAplicado?: string;
    recebimentosAntecipados?: {
      regime: string;
      receitaInformada: number;
      totalRetirado: number;
      totalIncluido: number;
      ajuste: number;
      receitaAjustada: number;
      itens: { id: string; descricao: string; valor: number; efeito: string }[];
      avisos: string[];
    };
    fatorR?: { valor?: number; folhaSalarios12Meses?: number };
    memoriaDeCalculo?: {
      formula?: string;
      aliquotaNominal?: number;
      parcelaDeduzir?: number;
      tabela?: { fonte?: string; vigenciaInicio?: string; origem?: string; statusConferencia?: string };
    };
  };
  explicacaoIA?: string;
  status: string;
  createdAt: string;
}

export interface ApuracaoPayload {
  clienteId?: string;
  competencia: string;
  regimeTributario: RegimeTributario;
  anexoSimples?: AnexoSimples;
  folhaSalarios12Meses?: number;
  ajustarRecebimentosAntecipados?: boolean;
  regimeReconhecimento?: 'COMPETENCIA' | 'CAIXA';
  receitaBrutaPeriodo: number;
  receitaBrutaUltimos12Meses?: number;
  totalDebitos?: number;
  totalCreditos?: number;
  // Lucro Presumido / Lucro Real
  devolucoesCancelamentos?: number;
  icmsDebitos?: number; icmsCreditos?: number;
  ipiDebitos?: number; ipiCreditos?: number;
  issDevido?: number;
  pisCreditos?: number; cofinsCreditos?: number;
  retencaoIrrf?: number; retencaoCsll?: number; retencaoPis?: number; retencaoCofins?: number; retencaoIss?: number;
  receitasPorAtividade?: Record<string, number>;
  outrosAcrescimos?: number;
  modalidadeLucroReal?: 'TRIMESTRAL' | 'MENSAL_BALANCETE';
  mesesAcumulados?: number;
  lucroContabil?: number;
  adicoes?: AjusteLalur[];
  exclusoes?: AjusteLalur[];
  prejuizoFiscalAnterior?: number;
  baseNegativaCsllAnterior?: number;
  estimativaIrpjPaga?: number;
  estimativaCsllPaga?: number;
}

export interface AjusteLalur {
  descricao: string;
  valor: number;
  natureza?: 'PERMANENTE' | 'TEMPORARIA';
}
