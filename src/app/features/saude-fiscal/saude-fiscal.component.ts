import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { forkJoin } from 'rxjs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { StatCardComponent } from '../../shared/components/stat-card/stat-card.component';
import { ChartComponent } from '../../shared/components/chart/chart.component';
import { FiscalService } from '../../core/services/fiscal.service';
import { ApuracaoService } from '../../core/services/apuracao.service';
import { FiscalAnalysisHistorico, FiscalDocument } from '../../core/models/fiscal-document.model';
import { Apuracao } from '../../core/models/apuracao.model';

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const CLASSIFICACOES = ['Excelente', 'Boa', 'Regular', 'Ruim'] as const;
const SEVERIDADES = ['ALTA', 'MEDIA', 'BAIXA'] as const;

interface LinhaEmpresa {
  empresa: string;
  documentos: number;
  scoreMedio: number | null;
  erros: number;
  valorTotal: number;
  impostos: number;
}

@Component({
  selector: 'dl-saude-fiscal',
  standalone: true,
  imports: [CommonModule, MatFormFieldModule, MatSelectModule, MatIconModule, StatCardComponent, ChartComponent],
  templateUrl: './saude-fiscal.component.html',
  styleUrl: './saude-fiscal.component.scss',
})
export class SaudeFiscalComponent implements OnInit {
  private readonly fiscalService = inject(FiscalService);
  private readonly apuracaoService = inject(ApuracaoService);

  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);
  private readonly todosDocumentos = signal<FiscalDocument[]>([]);
  private readonly todoHistorico = signal<FiscalAnalysisHistorico[]>([]);
  private readonly todasApuracoes = signal<Apuracao[]>([]);
  readonly empresaFiltro = signal<string>('');

  readonly empresas = computed(() =>
    [...new Set(this.todosDocumentos().map((d) => d.empresa).filter((e): e is string => !!e))].sort()
  );

  readonly documentos = computed(() => {
    const e = this.empresaFiltro();
    return e ? this.todosDocumentos().filter((d) => d.empresa === e) : this.todosDocumentos();
  });

  private readonly idsDocumentos = computed(() => new Set(this.documentos().map((d) => d.id)));
  readonly historico = computed(() => this.todoHistorico().filter((h) => this.idsDocumentos().has(h.documentId)));

  readonly analisados = computed(() => this.documentos().filter((d) => d.status === 'CONCLUIDO'));
  readonly totalErros = computed(() => this.historico().reduce((t, h) => t + h.totalErros, 0));

  readonly scoreMedio = computed(() => {
    const h = this.historico();
    return h.length ? Math.round(h.reduce((t, x) => t + x.scoreFiscal, 0) / h.length) : null;
  });

  readonly conformidade = computed(() => {
    const h = this.historico();
    return h.length ? Math.round((h.filter((x) => x.totalErros === 0).length / h.length) * 100) : null;
  });

  readonly valorTotalNotas = computed(() => this.analisados().reduce((t, d) => t + (d.valorTotal ?? 0), 0));
  readonly impostosDestacados = computed(() =>
    this.analisados().reduce((t, d) => t + (d.impostos ?? []).reduce((s, i) => s + i.valor, 0), 0)
  );
  readonly cargaDestacada = computed(() =>
    this.valorTotalNotas() > 0 ? (this.impostosDestacados() / this.valorTotalNotas()) * 100 : null
  );

  // ---- gráficos
  readonly distClassificacao = computed(() => {
    const h = this.historico();
    return CLASSIFICACOES.map((c) => h.filter((x) => x.classificacao === c).length);
  });
  readonly labelsClassificacao = [...CLASSIFICACOES];

  readonly errosPorTipo = computed(() => {
    const mapa = new Map<string, number>();
    this.historico().forEach((h) => h.erros.forEach((e) => mapa.set(e.tipo, (mapa.get(e.tipo) ?? 0) + 1)));
    return [...mapa.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  });
  readonly labelsErrosTipo = computed(() => this.errosPorTipo().map(([t]) => t));
  readonly dadosErrosTipo = computed(() => this.errosPorTipo().map(([, q]) => q));

  readonly errosPorSeveridade = computed(() => {
    const h = this.historico();
    return SEVERIDADES.map((s) => h.reduce((t, x) => t + x.erros.filter((e) => e.severidade === s).length, 0));
  });
  readonly labelsSeveridade = [...SEVERIDADES];

  readonly composicaoImpostos = computed(() => {
    const mapa = new Map<string, number>();
    this.analisados().forEach((d) => (d.impostos ?? []).forEach((i) => mapa.set(i.tipo, (mapa.get(i.tipo) ?? 0) + i.valor)));
    return [...mapa.entries()].sort((a, b) => b[1] - a[1]);
  });
  readonly labelsImpostos = computed(() => this.composicaoImpostos().map(([t]) => t));
  readonly dadosImpostos = computed(() => this.composicaoImpostos().map(([, v]) => Math.round(v * 100) / 100));

  readonly evolucaoScore = computed(() => {
    const mapa = new Map<string, { chave: number; soma: number; n: number }>();
    this.historico().forEach((h) => {
      const d = new Date(h.createdAt);
      const rotulo = `${MESES[d.getUTCMonth()]}/${d.getUTCFullYear()}`;
      const atual = mapa.get(rotulo) ?? { chave: d.getUTCFullYear() * 12 + d.getUTCMonth(), soma: 0, n: 0 };
      atual.soma += h.scoreFiscal;
      atual.n += 1;
      mapa.set(rotulo, atual);
    });
    return [...mapa.entries()]
      .sort((a, b) => a[1].chave - b[1].chave)
      .map(([rotulo, v]) => [rotulo, Math.round(v.soma / v.n)] as [string, number]);
  });
  readonly labelsEvolucao = computed(() => this.evolucaoScore().map(([r]) => r));
  readonly dadosEvolucao = computed(() => this.evolucaoScore().map(([, v]) => v));

  readonly apuracoesPorCompetencia = computed(() => {
    const mapa = new Map<string, number>();
    const e = this.empresaFiltro();
    this.todasApuracoes()
      .filter((a) => !e || a.cliente?.empresa === e)
      .forEach((a) => mapa.set(a.competencia, (mapa.get(a.competencia) ?? 0) + a.valorApurado));
    return [...mapa.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  });
  readonly labelsApuracao = computed(() => this.apuracoesPorCompetencia().map(([c]) => c));
  readonly dadosApuracao = computed(() => this.apuracoesPorCompetencia().map(([, v]) => Math.round(v * 100) / 100));

  readonly ranking = computed<LinhaEmpresa[]>(() => {
    const porEmpresa = new Map<string, FiscalDocument[]>();
    this.todosDocumentos().forEach((d) => {
      const nome = d.empresa ?? 'Sem empresa identificada';
      porEmpresa.set(nome, [...(porEmpresa.get(nome) ?? []), d]);
    });
    return [...porEmpresa.entries()]
      .map(([empresa, docs]) => {
        const ids = new Set(docs.map((d) => d.id));
        const hs = this.todoHistorico().filter((h) => ids.has(h.documentId));
        return {
          empresa,
          documentos: docs.length,
          scoreMedio: hs.length ? Math.round(hs.reduce((t, h) => t + h.scoreFiscal, 0) / hs.length) : null,
          erros: hs.reduce((t, h) => t + h.totalErros, 0),
          valorTotal: docs.reduce((t, d) => t + (d.valorTotal ?? 0), 0),
          impostos: docs.reduce((t, d) => t + (d.impostos ?? []).reduce((s, i) => s + i.valor, 0), 0),
        };
      })
      .sort((a, b) => (a.scoreMedio ?? 101) - (b.scoreMedio ?? 101));
  });

  /** Observações geradas por regra a partir dos dados; não são recomendação fiscal. */
  readonly observacoes = computed(() => {
    const out: string[] = [];
    const h = this.historico();
    if (!h.length) return out;
    const ruins = h.filter((x) => x.classificacao === 'Regular' || x.classificacao === 'Ruim').length;
    if (ruins) out.push(`${ruins} de ${h.length} documentos analisados estão classificados como Regular ou Ruim.`);
    const topo = this.errosPorTipo()[0];
    if (topo) out.push(`O erro mais frequente é ${topo[0]} (${topo[1]} ocorrência${topo[1] > 1 ? 's' : ''}).`);
    const altas = this.errosPorSeveridade()[0];
    if (altas) out.push(`${altas} inconsistência${altas > 1 ? 's' : ''} de severidade ALTA aguardando correção.`);
    const pior = this.ranking().find((r) => r.scoreMedio !== null && r.scoreMedio < 60);
    if (pior && !this.empresaFiltro()) out.push(`${pior.empresa} tem o menor score médio (${pior.scoreMedio}).`);
    if (!out.length) out.push('Nenhuma inconsistência registrada nas análises feitas.');
    return out;
  });

  readonly faixaScore = computed(() => {
    const s = this.scoreMedio();
    if (s === null) return null;
    return s >= 90 ? 'Excelente' : s >= 70 ? 'Boa' : s >= 50 ? 'Regular' : 'Ruim';
  });

  ngOnInit(): void {
    forkJoin({
      docs: this.fiscalService.buscarDocumentos(),
      hist: this.fiscalService.buscarHistoricoAnalises(),
      apur: this.apuracaoService.listar(),
    }).subscribe({
      next: ({ docs, hist, apur }) => {
        this.todosDocumentos.set(docs);
        this.todoHistorico.set(hist);
        this.todasApuracoes.set(apur);
        this.carregando.set(false);
      },
      error: (e: Error) => {
        this.erro.set(e.message);
        this.carregando.set(false);
      },
    });
  }

  moeda(v: number): string {
    return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  classeScore(s: number | null): string {
    if (s === null) return '';
    return s >= 90 ? 'ok' : s >= 70 ? 'bom' : s >= 50 ? 'reg' : 'ruim';
  }
}
