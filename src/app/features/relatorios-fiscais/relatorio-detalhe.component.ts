import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ConfirmacaoService } from '../../shared/components/confirm-dialog/confirmacao.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { EmpresaAtivaService } from '../../core/services/empresa-ativa.service';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import {
  Celula, Coluna, DadosRelatorios, FiltrosRelatorio, IdRelatorio, RELATORIOS, RelatoriosFiscaisService,
} from '../../core/services/relatorios-fiscais.service';

const LIMITE_PREVIA = 200;

/** Um relatório por página: filtros, prévia em tabela e exportação em XLS/PDF. */
@Component({
  selector: 'dl-relatorio-detalhe',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatCardModule, MatIconModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatSnackBarModule],
  templateUrl: './relatorio-detalhe.component.html',
  styleUrl: './relatorio-detalhe.component.scss',
})
export class RelatorioDetalheComponent implements OnInit {
  private readonly service = inject(RelatoriosFiscaisService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);
  private readonly confirmacao = inject(ConfirmacaoService);
  readonly empresaAtiva = inject(EmpresaAtivaService);

  readonly relatorios = RELATORIOS;
  readonly id = signal<IdRelatorio>('documentos');
  readonly carregando = signal(true);
  readonly dados = signal<DadosRelatorios | null>(null);
  readonly clienteId = signal(this.empresaAtiva.ativaId());
  readonly de = signal('');
  readonly ate = signal('');
  readonly limite = LIMITE_PREVIA;

  readonly meta = computed(() => this.relatorios.find((r) => r.id === this.id()));
  readonly filtros = computed<FiltrosRelatorio>(() => ({ clienteId: this.clienteId(), de: this.de(), ate: this.ate() }));
  readonly empresas = computed(() => this.dados()?.clientes ?? []);
  readonly nomeEmpresa = computed(() => {
    const c = this.empresas().find((x) => x.id === this.clienteId());
    return c ? c.empresa || c.nome : 'Todas as empresas';
  });
  readonly tabela = computed(() => {
    const d = this.dados();
    return d ? this.service.montar(this.id(), d, this.filtros()) : null;
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe((p) => {
      const id = p.get('id') as IdRelatorio;
      if (!this.relatorios.some((r) => r.id === id)) {
        void this.router.navigate(['/relatorios']);
        return;
      }
      this.id.set(id);
    });
    this.service.carregar().subscribe({
      next: (d) => {
        this.dados.set(d);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  celula(v: Celula, c: Coluna): string {
    if (v === null || v === undefined || v === '') return '—';
    if (typeof v === 'number') {
      if (c.tipo === 'moeda') return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      if (c.tipo === 'pct') return `${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
      return v.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
    }
    if (c.tipo === 'data') {
      const dt = new Date(String(v));
      return isNaN(dt.getTime()) ? String(v) : dt.toLocaleDateString('pt-BR');
    }
    return String(v);
  }

  alinhaDireita(c: Coluna): boolean {
    return c.tipo === 'moeda' || c.tipo === 'numero' || c.tipo === 'pct';
  }

  exportar(formato: 'xlsx' | 'pdf'): void {
    this.confirmacao.confirmar({
      titulo: 'Gerar relatório',
      mensagem: `Gerar "${this.meta()?.titulo}" de "${this.nomeEmpresa()}" em ${formato === 'xlsx' ? 'XLS' : 'PDF'}?`,
      textoConfirmar: 'Gerar',
    }).subscribe((ok) => { if (ok) this.exportarConfirmado(formato); });
  }

  private exportarConfirmado(formato: 'xlsx' | 'pdf'): void {
    const t = this.tabela();
    if (!t || t.linhas.length === 0) {
      this.snackBar.open('Não há registros para os filtros escolhidos.', 'Fechar', { duration: 3500 });
      return;
    }
    const base = `d-lion-${this.id()}-${new Date().toISOString().slice(0, 10)}`;
    try {
      if (formato === 'xlsx') this.service.exportarXlsx([t], base, this.filtros(), this.nomeEmpresa());
      else this.service.exportarPdf([t], base, this.filtros(), this.nomeEmpresa());
      this.snackBar.open('Relatório gerado.', 'Fechar', { duration: 3000 });
    } catch {
      this.snackBar.open('Não foi possível gerar o relatório.', 'Fechar', { duration: 4000 });
    }
  }
}
