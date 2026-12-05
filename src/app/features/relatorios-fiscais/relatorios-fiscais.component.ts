import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ConfirmacaoService } from '../../shared/components/confirm-dialog/confirmacao.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { EmpresaAtivaService } from '../../core/services/empresa-ativa.service';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DadosRelatorios, FiltrosRelatorio, IdRelatorio, RELATORIOS, RelatoriosFiscaisService } from '../../core/services/relatorios-fiscais.service';

@Component({
  selector: 'dl-relatorios-fiscais',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, MatCardModule, MatIconModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatSnackBarModule],
  templateUrl: './relatorios-fiscais.component.html',
  styleUrl: './relatorios-fiscais.component.scss',
})
export class RelatoriosFiscaisComponent implements OnInit {
  private readonly service = inject(RelatoriosFiscaisService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly confirmacao = inject(ConfirmacaoService);
  readonly empresaAtiva = inject(EmpresaAtivaService);

  readonly relatorios = RELATORIOS;
  readonly carregando = signal(true);
  readonly dados = signal<DadosRelatorios | null>(null);
  readonly clienteId = signal(this.empresaAtiva.ativaId());
  readonly de = signal('');
  readonly ate = signal('');

  readonly filtros = computed<FiltrosRelatorio>(() => ({ clienteId: this.clienteId(), de: this.de(), ate: this.ate() }));
  readonly empresas = computed(() => this.dados()?.clientes ?? []);
  readonly nomeEmpresa = computed(() => {
    const c = this.empresas().find((x) => x.id === this.clienteId());
    return c ? c.empresa || c.nome : 'Todas as empresas';
  });
  readonly contagens = computed(() => {
    const d = this.dados();
    const f = this.filtros();
    return Object.fromEntries(this.relatorios.map((r) => [r.id, d ? this.service.contar(r.id, d, f) : 0])) as Record<IdRelatorio, number>;
  });

  ngOnInit(): void {
    this.service.carregar().subscribe({
      next: (d) => {
        this.dados.set(d);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  exportar(id: IdRelatorio | 'todos', formato: 'xlsx' | 'pdf'): void {
    const titulo = id === 'todos' ? 'relatório consolidado' : this.relatorios.find((r) => r.id === id)?.titulo;
    this.confirmacao.confirmar({
      titulo: 'Gerar relatório',
      mensagem: `Gerar ${titulo} de "${this.nomeEmpresa()}" em ${formato === 'xlsx' ? 'XLS' : 'PDF'}?`,
      textoConfirmar: 'Gerar',
    }).subscribe((ok) => { if (ok) this.exportarConfirmado(id, formato); });
  }

  private exportarConfirmado(id: IdRelatorio | 'todos', formato: 'xlsx' | 'pdf'): void {
    const d = this.dados();
    if (!d) return;
    const f = this.filtros();
    const ids = id === 'todos' ? this.relatorios.map((r) => r.id) : [id];
    const tabelas = ids.map((i) => this.service.montar(i, d, f));
    if (id !== 'todos' && tabelas[0].linhas.length === 0) {
      this.snackBar.open('Não há registros para os filtros escolhidos.', 'Fechar', { duration: 3500 });
      return;
    }
    const base = `d-lion-${id === 'todos' ? 'relatorio-fiscal-consolidado' : id}-${new Date().toISOString().slice(0, 10)}`;
    try {
      if (formato === 'xlsx') this.service.exportarXlsx(tabelas, base, f, this.nomeEmpresa());
      else this.service.exportarPdf(tabelas, base, f, this.nomeEmpresa());
      this.snackBar.open('Relatório gerado.', 'Fechar', { duration: 3000 });
    } catch {
      this.snackBar.open('Não foi possível gerar o relatório.', 'Fechar', { duration: 4000 });
    }
  }
}
