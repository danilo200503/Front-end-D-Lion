export type FiscalDocumentStatus = 'PROCESSANDO' | 'CONCLUIDO' | 'ERRO';

export type TipoDocumentoFiscal = 'NFE' | 'NFCE' | 'CTE' | 'MDFE' | 'NFSE';

export interface ImpostoFiscal {
  tipo: string;
  valor: number;
}

export interface ItemFiscal {
  cProd?: string;
  xProd?: string;
  ncm?: string;
  cfop?: string;
  cstIcms?: string;
  cstPis?: string;
  cstCofins?: string;
  vProd?: number;
  vICMS?: number;
  vIPI?: number;
  vPIS?: number;
  vCOFINS?: number;
}

export interface EmpresaIdentificada {
  clienteId: string;
  nome: string;
  cpfCnpj: string | null;
  papel: 'EMITENTE' | 'DESTINATARIO';
  origem: 'MANUAL' | 'AUTOMATICO';
}

export interface SugestaoCadastro {
  cpfCnpj: string;
  nome: string | null;
  papel: 'EMITENTE' | 'DESTINATARIO';
}

export interface FiscalDocument {
  clienteId?: string | null;
  /** Empresa (cliente cadastrado) a que o documento se refere, identificada pelo CNPJ ou escolhida no envio. */
  empresaIdentificada?: EmpresaIdentificada | null;
  sugestaoCadastro?: SugestaoCadastro | null;
  id: string;
  nomeArquivo: string;
  status: FiscalDocumentStatus;
  tipoDocumento?: TipoDocumentoFiscal;
  empresa?: string;
  cnpj?: string;
  numeroNota?: string;
  serie?: string;
  chaveAcesso?: string;
  dataEmissao?: string;
  destinatario?: string;
  destinatarioCnpj?: string;
  destinatarioUf?: string;
  municipio?: string;
  uf?: string;
  indicadorIE?: string;
  valorTotal?: number;
  impostos?: ImpostoFiscal[];
  itens?: ItemFiscal[];
  erros?: unknown[];
  alertas?: string[];
  recomendacoes?: string[];
  mensagemErro?: string;
  scoreFiscal?: number;
  classificacao?: ClassificacaoFiscal;
  createdAt: string;
}

export type ClassificacaoFiscal = 'Excelente' | 'Boa' | 'Regular' | 'Ruim';

export type SeveridadeErro = 'ALTA' | 'MEDIA' | 'BAIXA';

export interface ErroFiscal {
  tipo: string;
  descricao: string;
  explicacao: string;
  correcao: string;
  severidade: SeveridadeErro;
  pontosPerdidos: number;
}

export interface ResultadoAnaliseFiscal {
  documentoId: string;
  score: number;
  classificacao: ClassificacaoFiscal;
  totalErros: number;
  erros: ErroFiscal[];
}

export interface FiscalAnalysisHistorico {
  id: string;
  documentId: string;
  scoreFiscal: number;
  classificacao: ClassificacaoFiscal;
  erros: ErroFiscal[];
  totalErros: number;
  createdAt: string;
  document: FiscalDocument;
}

export interface CampoCsv { id: string; rotulo: string; grupo: string; recomendado?: boolean }

export interface AnaliseCsv {
  delimitador: string;
  linhaCabecalho: number;
  colunas: string[];
  amostra: string[][];
  totalLinhas: number;
  sugestao: Record<string, string>;
  campos: CampoCsv[];
}
