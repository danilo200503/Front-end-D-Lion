export type VisaoApuracao = 'ATUAL' | 'REFORMA' | 'CONSOLIDADA';

export interface PassoMemoria {
  descricao: string;
  valor?: string;
  baseLegal?: string;
}

export interface LinhaApuracaoTax {
  codigo: string;
  rotulo: string;
  regime: 'ATUAL' | 'REFORMA';
  debitos: string;
  creditos: string;
  creditosAguardandoLiquidacao: string;
  retencoesCompensadas: string;
  splitRetido: string;
  saldoCredorUtilizado: string;
  saldoAPagar: string;
  saldoCredor: string;
  memoria: PassoMemoria[];
  alertas: string[];
}

export interface TotaisApuracaoTax {
  debitos: string;
  creditos: string;
  creditosAguardandoLiquidacao?: string;
  splitRetido: string;
  saldoAPagar: string;
}

export interface ApuracaoConsumo {
  clienteId: string;
  competencia: string;
  regime: string;
  documentos: number;
  linhas: LinhaApuracaoTax[];
  totais: { atual: TotaisApuracaoTax; reforma: TotaisApuracaoTax; consolidado: TotaisApuracaoTax };
  avisoLegal: string;
}

export interface RegistrarDocumentoPayload {
  clienteId: string;
  direcao: 'SAIDA' | 'ENTRADA';
  documento: Record<string, unknown>;
  persistir: boolean;
}
