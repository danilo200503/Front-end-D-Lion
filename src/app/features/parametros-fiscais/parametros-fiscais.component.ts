import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ParametroFiscal, ParametrosFiscaisService } from '../../core/services/parametros-fiscais.service';

@Component({
  selector: 'dl-parametros-fiscais',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatIconModule, MatButtonModule, MatFormFieldModule, MatSelectModule, MatSnackBarModule],
  templateUrl: './parametros-fiscais.component.html',
  styleUrl: './parametros-fiscais.component.scss',
})
export class ParametrosFiscaisComponent implements OnInit {
  private readonly service = inject(ParametrosFiscaisService);
  private readonly snackBar = inject(MatSnackBar);

  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);
  readonly parametros = signal<ParametroFiscal[]>([]);
  readonly chaveSelecionada = signal<string>('');
  readonly versaoSelecionada = signal<ParametroFiscal | null>(null);

  readonly chaves = computed(() => [...new Set(this.parametros().map((p) => p.chave))].sort());
  /** Tabelas agrupadas pelo regime tributário a que pertencem. */
  readonly grupos = computed(() => {
    const ordem = ['Simples Nacional', 'Lucro Presumido', 'Lucro Real', 'Todos os regimes'];
    const mapa = new Map<string, string[]>();
    for (const c of this.chaves()) {
      const g = this.regimeDaChave(c);
      mapa.set(g, [...(mapa.get(g) ?? []), c]);
    }
    return ordem.filter((g) => mapa.has(g)).map((g) => ({ regime: g, chaves: mapa.get(g)! }));
  });
  readonly versoes = computed(() =>
    this.parametros()
      .filter((p) => p.chave === this.chaveSelecionada())
      .sort((a, b) => b.vigenciaInicio.localeCompare(a.vigenciaInicio))
  );
  readonly pendentes = computed(() => this.parametros().filter((p) => p.statusConferencia !== 'CONFERIDO').length);

  ngOnInit(): void {
    this.carregar();
  }

  private carregar(): void {
    this.carregando.set(true);
    this.service.listar().subscribe({
      next: (lista) => {
        this.parametros.set(lista);
        const primeira = this.chaves().find((c) => c.startsWith('SIMPLES_ANEXO')) ?? this.chaves()[0] ?? '';
        if (!this.chaveSelecionada()) this.chaveSelecionada.set(primeira);
        this.versaoSelecionada.set(this.versoes()[0] ?? null);
        this.carregando.set(false);
      },
      error: (e: Error) => {
        this.erro.set(e.message);
        this.carregando.set(false);
      },
    });
  }

  selecionarChave(chave: string): void {
    this.chaveSelecionada.set(chave);
    this.versaoSelecionada.set(this.versoes()[0] ?? null);
  }

  conferir(versao: ParametroFiscal): void {
    if (!versao.id) return;
    this.service.conferir(versao.id).subscribe({
      next: () => {
        this.snackBar.open('Versão marcada como conferida.', 'Fechar', { duration: 3000 });
        this.carregar();
      },
      error: (e: Error) => this.snackBar.open(`Erro: ${e.message}`, 'Fechar', { duration: 4000 }),
    });
  }

  regimeDaChave(chave: string): string {
    if (chave.startsWith('SIMPLES_')) return 'Simples Nacional';
    if (chave === 'LUCRO_PRESUMIDO_PRESUNCAO') return 'Lucro Presumido';
    if (chave === 'LUCRO_REAL_COMPENSACAO') return 'Lucro Real';
    return 'Todos os regimes';
  }

  /** Itens (rótulo → valor formatado) de uma versão que não é tabela de faixas. */
  itens(v: ParametroFiscal): { rotulo: string; valor: string }[] {
    const d = v.dados as Record<string, unknown>;
    const pct = (n: unknown): string => `${Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 4 })}%`;
    switch (v.chave) {
      case 'IRPJ_CSLL':
        return [
          { rotulo: 'IRPJ — alíquota', valor: pct(d['irpjAliquota']) },
          { rotulo: 'IRPJ — adicional', valor: pct(d['irpjAdicionalAliquota']) },
          { rotulo: 'IRPJ — adicional incide sobre o que exceder (por trimestre)', valor: this.moeda(Number(d['irpjAdicionalLimiteTrimestral'])) },
          { rotulo: 'CSLL — alíquota', valor: pct(d['csllAliquota']) },
        ];
      case 'LUCRO_PRESUMIDO_PRESUNCAO': {
        const at = (d['atividades'] ?? {}) as Record<string, { irpj: number; csll?: number }>;
        return Object.entries(at).map(([k, x]) => ({ rotulo: this.rotuloAtividade(k), valor: `IRPJ ${pct(x.irpj)} · CSLL ${x.csll !== undefined ? pct(x.csll) : '—'}` }));
      }
      case 'LUCRO_REAL_COMPENSACAO':
        return [{ rotulo: 'Limite de compensação de prejuízo fiscal e base negativa (% do lucro)', valor: pct(d['limitePercentual']) }];
      case 'PIS_COFINS_REGIMES': {
        const c = d['cumulativo'] as { pis: number; cofins: number };
        const n = d['naoCumulativo'] as { pis: number; cofins: number };
        return [
          { rotulo: 'Cumulativo (Lucro Presumido) — PIS', valor: pct(c.pis) }, { rotulo: 'Cumulativo (Lucro Presumido) — COFINS', valor: pct(c.cofins) },
          { rotulo: 'Não cumulativo (Lucro Real) — PIS', valor: pct(n.pis) }, { rotulo: 'Não cumulativo (Lucro Real) — COFINS', valor: pct(n.cofins) },
        ];
      }
      default:
        return Object.entries(d).map(([k, x]) => ({ rotulo: k, valor: typeof x === 'object' ? JSON.stringify(x) : String(x) }));
    }
  }

  private rotuloAtividade(k: string): string {
    return ({
      COMERCIO_INDUSTRIA: 'Comércio e indústria', SERVICOS_GERAIS: 'Serviços em geral', SERVICOS_HOSPITALARES: 'Serviços hospitalares',
      TRANSPORTE_CARGAS: 'Transporte de cargas', TRANSPORTE_PASSAGEIROS: 'Transporte de passageiros', REVENDA_COMBUSTIVEIS: 'Revenda de combustíveis',
    } as Record<string, string>)[k] ?? k;
  }

  rotulo(chave: string): string {
    const nomes: Record<string, string> = {
      IRPJ_CSLL: 'IRPJ e CSLL — alíquotas e adicional',
      LUCRO_PRESUMIDO_PRESUNCAO: 'Lucro Presumido — percentuais de presunção',
      LUCRO_REAL_COMPENSACAO: 'Lucro Real — limite de compensação de prejuízo',
      PIS_COFINS_REGIMES: 'PIS e COFINS — cumulativo e não cumulativo',
    };
    if (nomes[chave]) return nomes[chave];
    const m = /^SIMPLES_ANEXO_(.+)$/.exec(chave);
    if (m) return `Simples Nacional — Anexo ${m[1]}`;
    if (chave === 'SIMPLES_FATOR_R') return 'Simples Nacional — Fator R';
    return chave;
  }

  moeda(v: number): string {
    return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
}
