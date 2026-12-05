export type RegimeSimulado = 'SIMPLES_NACIONAL' | 'LUCRO_PRESUMIDO' | 'LUCRO_REAL';

export interface TributoSimulado { nome: string; valor: number }

export interface CenarioRegime {
  regime: RegimeSimulado;
  viavel: boolean;
  motivo?: string;
  tributos: TributoSimulado[];
  totalAnual: number;
  cargaEfetivaPercentual: number;
  observacoes: string[];
}

export interface EstimativaIbsCbs { cbsPercentual: number; ibsPercentual: number; valorEstimadoAnual: number; observacoes: string[] }

export interface ResultadoSimulacao {
  ibsCbs?: EstimativaIbsCbs | null;
  cenarios: CenarioRegime[];
  melhorRegime: RegimeSimulado | null;
  economiaAnualFrenteAoAtual: number | null;
  premissas: string[];
  hipoteses: string[];
  alertas: string[];
  oportunidades: string[];
  status: 'PENDENTE_CONFERENCIA';
}

export interface RespostaSimulacao {
  simulacao: ResultadoSimulacao;
  avisosDados: string[];
  receitaAnual: number | null;
  folhaAnual: number | null;
  tipoAtividade: string;
  documentosEmpresa: { quantidade: number; valorEmitido: number };
}

export interface ParametrosSimulacao {
  clienteId: string;
  receitaAnual?: number | null;
  folhaAnual?: number | null;
  margemLucroPercentual?: number | null;
  creditoPisCofinsPercentual?: number | null;
  incluirIA?: boolean;
}

export interface PlanoTributario {
  id: string;
  clienteId: string;
  cliente?: { id: string; nome: string; empresa?: string } | null;
  conteudo: string;
  resumoDados?: {
    quantidadeApuracoes: number;
    regimesUsados: string[];
    valorMedioApurado: number;
    receitaMediaPeriodo?: number;
    quantidadeLancamentos: number;
    totalEntradas: number;
    totalSaidas: number;
    scoreMedioDocumentosFiscais?: number;
    ultimasApuracoes: { competencia: string; regime: string; valorApurado: number }[];
    simulacao?: ResultadoSimulacao;
    receitaAnualUsada?: number;
    usouIA?: boolean;
  };
  createdAt: string;
}
