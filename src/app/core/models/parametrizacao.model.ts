export interface PerfilFiscal {
  razaoSocial?: string | null;
  nomeFantasia?: string | null;
  cnpj?: string | null;
  naturezaJuridica?: string | null;
  porte?: string | null;
  dataAbertura?: string | null;
  inscricaoEstadual?: string | null;
  inscricaoMunicipal?: string | null;
  cep?: string | null;
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  municipio?: string | null;
  uf?: string | null;
  tipoAtividade?: string | null;
  cnaePrincipal?: string | null;
  cnaesSecundarios?: string[];
  descricaoAtividade?: string | null;
  regimeTributario?: string | null;
  anexoSimples?: string | null;
  optanteSimplesDesde?: string | null;
  optanteSimplesHibrido?: boolean;
  periodicidadeApuracao?: string | null;
  regimeReconhecimento?: string | null;
  ajustaRecebimentosAntecipados?: boolean;
  contribuinteIcms?: boolean;
  contribuinteIss?: boolean;
  aliquotaIssPercentual?: number | null;
  retemIss?: boolean;
  substituicaoTributaria?: boolean;
  pisCofinsRegime?: string | null;
  desoneracaoFolha?: boolean;
  contribuinteIbsCbs?: boolean;
  regimeIbsCbs?: string | null;
  aliquotaCbsPercentual?: number | null;
  aliquotaIbsPercentual?: number | null;
  numeroFuncionarios?: number | null;
  folhaMensalMedia?: number | null;
  aliquotaRatPercentual?: number | null;
  contadorNome?: string | null;
  contadorCrc?: string | null;
  contadorEmail?: string | null;
  observacoes?: string | null;
}

export interface EmpresaParametrizacao {
  clienteId: string;
  nome: string;
  empresa?: string | null;
  cpfCnpj?: string | null;
  parametrizada: boolean;
  regimeTributario: string | null;
  tipoAtividade: string | null;
  atualizadoEm: string | null;
}

export const ROTULOS_REGIME: Record<string, string> = {
  SIMPLES_NACIONAL: 'Simples Nacional',
  LUCRO_PRESUMIDO: 'Lucro Presumido',
  LUCRO_REAL: 'Lucro Real',
};

export const ROTULOS_ATIVIDADE: Record<string, string> = {
  COMERCIO: 'Comércio',
  INDUSTRIA: 'Indústria',
  SERVICOS: 'Prestação de serviços',
  SERVICOS_HOSPITALARES: 'Serviços hospitalares',
  TRANSPORTE_CARGAS: 'Transporte de cargas',
  TRANSPORTE_PASSAGEIROS: 'Transporte de passageiros',
  MISTA: 'Atividade mista (comércio + serviços)',
};
