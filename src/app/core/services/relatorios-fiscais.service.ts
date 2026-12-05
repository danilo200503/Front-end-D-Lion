import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, of } from 'rxjs';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { FiscalService } from './fiscal.service';
import { ApuracaoService } from './apuracao.service';
import { RecebimentosAntecipadosService } from './recebimentos-antecipados.service';
import { LancamentosService } from './lancamentos.service';
import { ParametrizacaoService } from './parametrizacao.service';
import { PreEmissaoService } from './pre-emissao.service';
import { ClientesService } from './clientes.service';
import { FiscalDocument, ErroFiscal } from '../models/fiscal-document.model';
import { Apuracao } from '../models/apuracao.model';
import { RecebimentoAntecipado } from '../models/recebimento-antecipado.model';
import { LancamentoFiscal } from '../models/lancamento.model';
import { EmpresaParametrizacao, ROTULOS_ATIVIDADE, ROTULOS_REGIME } from '../models/parametrizacao.model';
import { NotaRascunho } from '../models/pre-emissao.model';
import { Cliente } from '../models/cliente.model';

export type TipoColuna = 'texto' | 'moeda' | 'numero' | 'pct' | 'data';
export interface Coluna { titulo: string; tipo: TipoColuna }
export type Celula = string | number | null | undefined;
export interface Tabela {
  id: string;
  titulo: string;
  colunas: Coluna[];
  linhas: Celula[][];
  resumo: { rotulo: string; valor: string }[];
}
export interface FiltrosRelatorio { clienteId: string; de: string; ate: string }
export interface DadosRelatorios {
  documentos: FiscalDocument[];
  apuracoes: Apuracao[];
  recebimentos: RecebimentoAntecipado[];
  lancamentos: LancamentoFiscal[];
  empresas: EmpresaParametrizacao[];
  rascunhos: NotaRascunho[];
  clientes: Cliente[];
}
export type IdRelatorio = 'documentos' | 'apuracoes' | 'recebimentos' | 'lancamentos' | 'saude' | 'parametrizacao' | 'preemissao';

export const RELATORIOS: { id: IdRelatorio; titulo: string; descricao: string; icone: string }[] = [
  { id: 'documentos', titulo: 'Documentos fiscais e score', descricao: 'Notas enviadas (XML/CSV) com impostos, score fiscal e quantidade de erros.', icone: 'description' },
  { id: 'apuracoes', titulo: 'Apurações', descricao: 'Apurações por competência, com alíquota efetiva, anexo aplicado, fator R e ajustes.', icone: 'calculate' },
  { id: 'recebimentos', titulo: 'Recebimentos antecipados', descricao: 'Adiantamentos de clientes, competência de reconhecimento e status.', icone: 'savings' },
  { id: 'lancamentos', titulo: 'Lançamentos fiscais', descricao: 'Entradas e saídas lançadas, com totais por natureza.', icone: 'receipt_long' },
  { id: 'saude', titulo: 'Saúde fiscal por empresa', descricao: 'Por empresa emitente: notas, valores, score médio, erros e total apurado.', icone: 'health_and_safety' },
  { id: 'parametrizacao', titulo: 'Parametrização das empresas', descricao: 'Quais empresas estão parametrizadas, regime e atividade.', icone: 'tune' },
  { id: 'preemissao', titulo: 'Pré-emissão de notas', descricao: 'Rascunhos de nota conferidos, com score e situação.', icone: 'rule' },
];

const AVISO = 'Relatório gerado pelo D-LION como ferramenta de apoio. Não substitui a conferência do contador responsável.';
const soDigitos = (v?: string | null) => (v ?? '').replace(/\D/g, '');
const soma = (n: number[]) => n.reduce((t, x) => t + x, 0);
const nz = (v?: number | null) => (typeof v === 'number' ? v : 0);

@Injectable({ providedIn: 'root' })
export class RelatoriosFiscaisService {
  private readonly fiscal = inject(FiscalService);
  private readonly apuracoes = inject(ApuracaoService);
  private readonly recebimentos = inject(RecebimentosAntecipadosService);
  private readonly lancamentos = inject(LancamentosService);
  private readonly parametrizacao = inject(ParametrizacaoService);
  private readonly preEmissao = inject(PreEmissaoService);
  private readonly clientes = inject(ClientesService);

  /** Carrega tudo de uma vez; se uma fonte falhar, o relatório correspondente sai vazio em vez de travar os demais. */
  carregar(): Observable<DadosRelatorios> {
    const ou = <T>(o: Observable<T>, vazio: T) => o.pipe(catchError(() => of(vazio)));
    return forkJoin({
      documentos: ou(this.fiscal.buscarDocumentos(), [] as FiscalDocument[]),
      apuracoes: ou(this.apuracoes.listar(), [] as Apuracao[]),
      recebimentos: ou(this.recebimentos.listar(), [] as RecebimentoAntecipado[]),
      lancamentos: ou(this.lancamentos.listar(), [] as LancamentoFiscal[]),
      empresas: ou(this.parametrizacao.listar(), [] as EmpresaParametrizacao[]),
      rascunhos: ou(this.preEmissao.listar(), [] as NotaRascunho[]),
      clientes: ou(this.clientes.listar(), [] as Cliente[]),
    });
  }

  // ---------- montagem das tabelas ----------

  montar(id: IdRelatorio, d: DadosRelatorios, f: FiltrosRelatorio): Tabela {
    switch (id) {
      case 'documentos': return this.tabelaDocumentos(d, f);
      case 'apuracoes': return this.tabelaApuracoes(d, f);
      case 'recebimentos': return this.tabelaRecebimentos(d, f);
      case 'lancamentos': return this.tabelaLancamentos(d, f);
      case 'saude': return this.tabelaSaude(d, f);
      case 'parametrizacao': return this.tabelaParametrizacao(d, f);
      case 'preemissao': return this.tabelaPreEmissao(d);
    }
  }

  contar(id: IdRelatorio, d: DadosRelatorios, f: FiltrosRelatorio): number {
    return this.montar(id, d, f).linhas.length;
  }

  private noPeriodo(mes: string | undefined | null, f: FiltrosRelatorio): boolean {
    const m = (mes ?? '').slice(0, 7);
    if (!m) return !f.de && !f.ate;
    return (!f.de || m >= f.de) && (!f.ate || m <= f.ate);
  }

  private docsFiltrados(d: DadosRelatorios, f: FiltrosRelatorio): FiscalDocument[] {
    const cnpj = soDigitos(d.clientes.find((c) => c.id === f.clienteId)?.cpfCnpj);
    return d.documentos.filter(
      (x) => x.status === 'CONCLUIDO' && this.noPeriodo(x.dataEmissao ?? x.createdAt, f) && (!f.clienteId || x.empresaIdentificada?.clienteId === f.clienteId || (!x.empresaIdentificada && !!cnpj && soDigitos(x.cnpj) === cnpj))
    );
  }

  private tabelaDocumentos(d: DadosRelatorios, f: FiltrosRelatorio): Tabela {
    const docs = this.docsFiltrados(d, f);
    const imp = (x: FiscalDocument, t: string) => nz(x.impostos?.find((i) => i.tipo.toUpperCase() === t)?.valor);
    const comScore = docs.filter((x) => typeof x.scoreFiscal === 'number');
    return {
      id: 'documentos', titulo: 'Documentos fiscais e score',
      colunas: [
        { titulo: 'Número', tipo: 'texto' }, { titulo: 'Série', tipo: 'texto' }, { titulo: 'Tipo', tipo: 'texto' }, { titulo: 'Emitente', tipo: 'texto' },
        { titulo: 'CNPJ', tipo: 'texto' }, { titulo: 'Destinatário', tipo: 'texto' }, { titulo: 'UF dest.', tipo: 'texto' }, { titulo: 'Emissão', tipo: 'data' },
        { titulo: 'Valor total', tipo: 'moeda' }, { titulo: 'ICMS', tipo: 'moeda' }, { titulo: 'PIS', tipo: 'moeda' }, { titulo: 'COFINS', tipo: 'moeda' },
        { titulo: 'Score', tipo: 'numero' }, { titulo: 'Classificação', tipo: 'texto' }, { titulo: 'Erros', tipo: 'numero' },
      ],
      linhas: docs.map((x) => [x.numeroNota, x.serie, x.tipoDocumento, x.empresa, x.cnpj, x.destinatario, x.destinatarioUf, x.dataEmissao, nz(x.valorTotal), imp(x, 'ICMS'), imp(x, 'PIS'), imp(x, 'COFINS'), x.scoreFiscal, x.classificacao, (x.erros ?? []).length]),
      resumo: [
        { rotulo: 'Documentos', valor: String(docs.length) },
        { rotulo: 'Valor total das notas', valor: this.moeda(soma(docs.map((x) => nz(x.valorTotal)))) },
        { rotulo: 'Score médio', valor: comScore.length ? (soma(comScore.map((x) => x.scoreFiscal!)) / comScore.length).toFixed(1).replace('.', ',') : '—' },
        { rotulo: 'Total de erros', valor: String(soma(docs.map((x) => (x.erros ?? []).length))) },
      ],
    };
  }

  private tabelaApuracoes(d: DadosRelatorios, f: FiltrosRelatorio): Tabela {
    const l = d.apuracoes.filter((a) => (!f.clienteId || a.clienteId === f.clienteId) && this.noPeriodo(a.competencia, f));
    return {
      id: 'apuracoes', titulo: 'Apurações',
      colunas: [
        { titulo: 'Empresa', tipo: 'texto' }, { titulo: 'Competência', tipo: 'texto' }, { titulo: 'Regime', tipo: 'texto' }, { titulo: 'Receita do mês', tipo: 'moeda' },
        { titulo: 'Débitos', tipo: 'moeda' }, { titulo: 'Créditos', tipo: 'moeda' }, { titulo: 'Valor apurado', tipo: 'moeda' }, { titulo: 'Alíquota efetiva', tipo: 'pct' },
        { titulo: 'Anexo aplicado', tipo: 'texto' }, { titulo: 'Fator R', tipo: 'pct' }, { titulo: 'Ajuste adiantamentos', tipo: 'moeda' },
      ],
      linhas: l.map((a) => [
        a.cliente?.empresa || a.cliente?.nome || '—', a.competencia, ROTULOS_REGIME[a.regimeTributario] ?? a.regimeTributario, a.receitaBrutaPeriodo, a.totalDebitos, a.totalCreditos, a.valorApurado,
        a.detalhamento?.aliquotaEfetivaPercentual, a.detalhamento?.anexoAplicado ?? a.detalhamento?.anexo,
        a.detalhamento?.fatorR?.valor !== undefined ? a.detalhamento.fatorR.valor * 100 : undefined, a.detalhamento?.recebimentosAntecipados?.ajuste,
      ]),
      resumo: [
        { rotulo: 'Apurações', valor: String(l.length) },
        { rotulo: 'Total apurado', valor: this.moeda(soma(l.map((a) => nz(a.valorApurado)))) },
        { rotulo: 'Receita somada', valor: this.moeda(soma(l.map((a) => nz(a.receitaBrutaPeriodo)))) },
      ],
    };
  }

  private tabelaRecebimentos(d: DadosRelatorios, f: FiltrosRelatorio): Tabela {
    const l = d.recebimentos.filter((r) => (!f.clienteId || r.clienteId === f.clienteId) && this.noPeriodo(r.competenciaReconhecimento, f));
    const por = (s: string) => soma(l.filter((r) => r.status === s).map((r) => r.valor));
    return {
      id: 'recebimentos', titulo: 'Recebimentos antecipados',
      colunas: [{ titulo: 'Cliente', tipo: 'texto' }, { titulo: 'Descrição', tipo: 'texto' }, { titulo: 'Valor', tipo: 'moeda' }, { titulo: 'Recebido em', tipo: 'data' }, { titulo: 'Reconhecer em', tipo: 'texto' }, { titulo: 'Status', tipo: 'texto' }],
      linhas: l.map((r) => [r.cliente?.empresa || r.cliente?.nome || '—', r.descricao, r.valor, r.dataRecebimento, r.competenciaReconhecimento, { A_RECONHECER: 'A reconhecer', RECONHECIDO: 'Reconhecido', CANCELADO: 'Cancelado' }[r.status]]),
      resumo: [
        { rotulo: 'A reconhecer', valor: this.moeda(por('A_RECONHECER')) },
        { rotulo: 'Reconhecido', valor: this.moeda(por('RECONHECIDO')) },
        { rotulo: 'Cancelado', valor: this.moeda(por('CANCELADO')) },
      ],
    };
  }

  private tabelaLancamentos(d: DadosRelatorios, f: FiltrosRelatorio): Tabela {
    const l = d.lancamentos.filter((x) => (!f.clienteId || x.clienteId === f.clienteId) && this.noPeriodo(x.dataCompetencia, f));
    const ent = soma(l.filter((x) => x.naturezaOperacao === 'ENTRADA').map((x) => x.valor));
    const sai = soma(l.filter((x) => x.naturezaOperacao === 'SAIDA').map((x) => x.valor));
    return {
      id: 'lancamentos', titulo: 'Lançamentos fiscais',
      colunas: [{ titulo: 'Cliente', tipo: 'texto' }, { titulo: 'Tipo', tipo: 'texto' }, { titulo: 'Natureza', tipo: 'texto' }, { titulo: 'Competência', tipo: 'data' }, { titulo: 'Descrição', tipo: 'texto' }, { titulo: 'Valor', tipo: 'moeda' }, { titulo: 'Documento vinculado', tipo: 'texto' }],
      linhas: l.map((x) => [x.cliente?.empresa || x.cliente?.nome || '—', x.tipo, x.naturezaOperacao === 'ENTRADA' ? 'Entrada' : 'Saída', x.dataCompetencia, x.descricao, x.valor, x.documentoFiscal?.nomeArquivo]),
      resumo: [{ rotulo: 'Entradas', valor: this.moeda(ent) }, { rotulo: 'Saídas', valor: this.moeda(sai) }, { rotulo: 'Saídas − entradas', valor: this.moeda(sai - ent) }],
    };
  }

  private tabelaSaude(d: DadosRelatorios, f: FiltrosRelatorio): Tabela {
    const docs = this.docsFiltrados(d, f);
    const apur = d.apuracoes.filter((a) => (!f.clienteId || a.clienteId === f.clienteId) && this.noPeriodo(a.competencia, f));
    const grupos = new Map<string, { nome: string; cnpj: string; docs: FiscalDocument[] }>();
    docs.forEach((x) => {
      const chave = soDigitos(x.cnpj) || (x.empresa ?? 'Sem identificação');
      const g = grupos.get(chave) ?? { nome: x.empresa ?? 'Sem identificação', cnpj: x.cnpj ?? '', docs: [] };
      g.docs.push(x);
      grupos.set(chave, g);
    });
    const linhas = [...grupos.values()].map((g) => {
      const cli = d.clientes.find((c) => g.cnpj && soDigitos(c.cpfCnpj) === soDigitos(g.cnpj));
      const scores = g.docs.filter((x) => typeof x.scoreFiscal === 'number').map((x) => x.scoreFiscal!);
      const erros = soma(g.docs.map((x) => ((x.erros ?? []) as ErroFiscal[]).length));
      const apurado = cli ? soma(apur.filter((a) => a.clienteId === cli.id).map((a) => nz(a.valorApurado))) : 0;
      return [g.nome, g.cnpj, g.docs.length, soma(g.docs.map((x) => nz(x.valorTotal))), scores.length ? Math.round((soma(scores) / scores.length) * 10) / 10 : undefined, erros, apurado] as Celula[];
    }).sort((a, b) => (Number(a[4] ?? 999) - Number(b[4] ?? 999)));
    return {
      id: 'saude', titulo: 'Saúde fiscal por empresa',
      colunas: [{ titulo: 'Empresa', tipo: 'texto' }, { titulo: 'CNPJ', tipo: 'texto' }, { titulo: 'Notas', tipo: 'numero' }, { titulo: 'Valor das notas', tipo: 'moeda' }, { titulo: 'Score médio', tipo: 'numero' }, { titulo: 'Erros', tipo: 'numero' }, { titulo: 'Total apurado', tipo: 'moeda' }],
      linhas,
      resumo: [{ rotulo: 'Empresas', valor: String(linhas.length) }, { rotulo: 'Ordenado do menor para o maior score médio', valor: '' }],
    };
  }

  private tabelaParametrizacao(d: DadosRelatorios, f: FiltrosRelatorio): Tabela {
    const l = d.empresas.filter((e) => !f.clienteId || e.clienteId === f.clienteId);
    return {
      id: 'parametrizacao', titulo: 'Parametrização das empresas',
      colunas: [{ titulo: 'Empresa', tipo: 'texto' }, { titulo: 'CNPJ/CPF', tipo: 'texto' }, { titulo: 'Situação', tipo: 'texto' }, { titulo: 'Regime', tipo: 'texto' }, { titulo: 'Atividade', tipo: 'texto' }, { titulo: 'Atualizada em', tipo: 'data' }],
      linhas: l.map((e) => [e.empresa || e.nome, e.cpfCnpj, e.parametrizada ? 'Parametrizada' : 'Pendente', e.regimeTributario ? ROTULOS_REGIME[e.regimeTributario] ?? e.regimeTributario : '—', e.tipoAtividade ? ROTULOS_ATIVIDADE[e.tipoAtividade] ?? e.tipoAtividade : '—', e.atualizadoEm]),
      resumo: [{ rotulo: 'Empresas', valor: String(l.length) }, { rotulo: 'Parametrizadas', valor: String(l.filter((e) => e.parametrizada).length) }, { rotulo: 'Pendentes', valor: String(l.filter((e) => !e.parametrizada).length) }],
    };
  }

  private tabelaPreEmissao(d: DadosRelatorios): Tabela {
    const l = d.rascunhos;
    const rotulo: Record<string, string> = { RASCUNHO: 'Não conferida', PRONTA: 'Pronta para emitir', ATENCAO: 'Emitir com atenção', CORRIGIR: 'Corrigir antes' };
    return {
      id: 'preemissao', titulo: 'Pré-emissão de notas',
      colunas: [{ titulo: 'Tipo', tipo: 'texto' }, { titulo: 'Destinatário', tipo: 'texto' }, { titulo: 'Natureza', tipo: 'texto' }, { titulo: 'Data', tipo: 'data' }, { titulo: 'Valor', tipo: 'moeda' }, { titulo: 'Situação', tipo: 'texto' }, { titulo: 'Score', tipo: 'numero' }, { titulo: 'Problemas', tipo: 'numero' }],
      linhas: l.map((n) => [n.tipo === 'NFE' ? 'NF-e' : 'NFS-e', n.destinatarioNome, n.naturezaOperacao, n.dataEmissao, n.totalNota, rotulo[n.status] ?? n.status, n.scoreValidacao, n.resultadoValidacao?.problemas.length]),
      resumo: [{ rotulo: 'Rascunhos', valor: String(l.length) }, { rotulo: 'Prontos para emitir', valor: String(l.filter((n) => n.status === 'PRONTA').length) }, { rotulo: 'A corrigir', valor: String(l.filter((n) => n.status === 'CORRIGIR').length) }],
    };
  }

  // ---------- exportação ----------

  private moeda(v: number): string {
    return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  private texto(v: Celula, tipo: TipoColuna): string {
    if (v === null || v === undefined || v === '') return '';
    if (tipo === 'moeda') return typeof v === 'number' ? this.moeda(v) : String(v);
    if (tipo === 'pct') return typeof v === 'number' ? v.toFixed(2).replace('.', ',') + '%' : String(v);
    if (tipo === 'numero') return String(v);
    if (tipo === 'data') {
      const dt = new Date(String(v));
      return Number.isNaN(dt.getTime()) ? String(v) : dt.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
    }
    return String(v);
  }

  exportarXlsx(tabelas: Tabela[], arquivo: string, filtros: FiltrosRelatorio, nomeEmpresa: string): void {
    const livro = XLSX.utils.book_new();
    tabelas.forEach((t) => {
      const cabecalho = t.colunas.map((c) => c.titulo);
      const aoa: Celula[][] = [
        [t.titulo], [`Empresa: ${nomeEmpresa} · Período: ${this.periodo(filtros)} · Gerado em ${new Date().toLocaleString('pt-BR')}`], [],
        cabecalho,
        ...t.linhas.map((l) => l.map((v, i) => (t.colunas[i].tipo === 'data' ? this.texto(v, 'data') : t.colunas[i].tipo === 'pct' && typeof v === 'number' ? v / 100 : v ?? ''))),
        [], ...t.resumo.filter((r) => r.valor !== '').map((r) => [r.rotulo, r.valor]), [], [AVISO],
      ];
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      const base = 4; // índice (0-based) da primeira linha de dados
      t.linhas.forEach((l, r) => l.forEach((v, c) => {
        const cel = ws[XLSX.utils.encode_cell({ r: base + r, c })];
        if (!cel || typeof cel.v !== 'number') return;
        const tp = t.colunas[c].tipo;
        if (tp === 'moeda') cel.z = '"R$" #,##0.00';
        else if (tp === 'pct') cel.z = '0.00%';
      }));
      ws['!cols'] = t.colunas.map((c, i) => ({ wch: Math.min(40, Math.max(c.titulo.length + 2, ...t.linhas.slice(0, 200).map((l) => this.texto(l[i], c.tipo).length + 2))) }));
      ws['!freeze'] = { xSplit: 0, ySplit: base } as never;
      XLSX.utils.book_append_sheet(livro, ws, t.titulo.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31));
    });
    XLSX.writeFile(livro, arquivo.endsWith('.xlsx') ? arquivo : `${arquivo}.xlsx`);
  }

  exportarPdf(tabelas: Tabela[], arquivo: string, filtros: FiltrosRelatorio, nomeEmpresa: string): void {
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const largura = pdf.internal.pageSize.getWidth();
    tabelas.forEach((t, idx) => {
      if (idx > 0) pdf.addPage();
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(16); pdf.setTextColor(184, 145, 44);
      pdf.text('D-LION', 14, 14);
      pdf.setTextColor(40, 40, 40); pdf.setFontSize(13);
      pdf.text(t.titulo, 14, 22);
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9); pdf.setTextColor(110, 110, 110);
      pdf.text(`Empresa: ${nomeEmpresa}  ·  Período: ${this.periodo(filtros)}  ·  Gerado em ${new Date().toLocaleString('pt-BR')}`, 14, 27);
      let y = 32;
      pdf.setFontSize(9); pdf.setTextColor(60, 60, 60);
      const resumo = t.resumo.filter((r) => r.valor !== '').map((r) => `${r.rotulo}: ${r.valor}`).join('   |   ');
      if (resumo) { pdf.text(pdf.splitTextToSize(resumo, largura - 28), 14, y); y += 8; }
      autoTable(pdf, {
        startY: y,
        head: [t.colunas.map((c) => c.titulo)],
        body: t.linhas.length ? t.linhas.map((l) => l.map((v, i) => this.texto(v, t.colunas[i].tipo))) : [[{ content: 'Nenhum registro para os filtros escolhidos.', colSpan: t.colunas.length, styles: { halign: 'center' as const } }]],
        styles: { fontSize: 7.5, cellPadding: 1.8 },
        headStyles: { fillColor: [184, 145, 44], textColor: 255 },
        alternateRowStyles: { fillColor: [247, 244, 236] },
        columnStyles: Object.fromEntries(t.colunas.map((c, i) => [i, { halign: c.tipo === 'moeda' || c.tipo === 'numero' || c.tipo === 'pct' ? 'right' : 'left' }])) as never,
        margin: { left: 14, right: 14, bottom: 14 },
      });
    });
    const paginas = pdf.getNumberOfPages();
    for (let i = 1; i <= paginas; i++) {
      pdf.setPage(i);
      pdf.setFontSize(7.5); pdf.setTextColor(120, 120, 120);
      pdf.text(AVISO, 14, pdf.internal.pageSize.getHeight() - 7);
      pdf.text(`Página ${i} de ${paginas}`, largura - 14, pdf.internal.pageSize.getHeight() - 7, { align: 'right' });
    }
    pdf.save(arquivo.endsWith('.pdf') ? arquivo : `${arquivo}.pdf`);
  }

  periodo(f: FiltrosRelatorio): string {
    if (!f.de && !f.ate) return 'todo o histórico';
    return `${f.de || 'início'} a ${f.ate || 'hoje'}`;
  }
}
