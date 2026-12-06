import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ConfirmacaoService } from '../../shared/components/confirm-dialog/confirmacao.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { PlanoTributarioService } from '../../core/services/plano-tributario.service';
import { ClientesService } from '../../core/services/clientes.service';
import { Cliente } from '../../core/models/cliente.model';
import { CenarioRegime, PlanoTributario, RegimeSimulado, RespostaSimulacao } from '../../core/models/plano-tributario.model';
import { ROTULOS_ATIVIDADE } from '../../core/models/parametrizacao.model';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';

export const ROTULO_REGIME: Record<RegimeSimulado, string> = {
  SIMPLES_NACIONAL: 'Simples Nacional',
  LUCRO_PRESUMIDO: 'Lucro Presumido',
  LUCRO_REAL: 'Lucro Real',
};

interface Bloco { tipo: 'h1' | 'h2' | 'li' | 'quote' | 'p'; texto: string }

import { MoedaDirective } from '../../shared/directives/moeda.directive';

@Component({
  selector: 'dl-plano-tributario',
  standalone: true,
  imports: [MoedaDirective, CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatSlideToggleModule, MatButtonModule, MatIconModule, MatDialogModule, MatSnackBarModule],
  templateUrl: './plano-tributario.component.html',
  styleUrl: './plano-tributario.component.scss',
})
export class PlanoTributarioComponent implements OnInit {
  private readonly planoService = inject(PlanoTributarioService);
  private readonly clientesService = inject(ClientesService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly confirmacao = inject(ConfirmacaoService);

  readonly rotuloRegime = ROTULO_REGIME;
  readonly clientes = signal<Cliente[]>([]);
  readonly clienteId = signal('');
  readonly receitaAnual = signal<number | null>(null);
  readonly folhaAnual = signal<number | null>(null);
  readonly margem = signal<number | null>(null);
  readonly credito = signal<number | null>(null);
  readonly incluirIA = signal(false);

  readonly simulando = signal(false);
  readonly salvando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly resposta = signal<RespostaSimulacao | null>(null);

  readonly carregandoHistorico = signal(true);
  readonly historico = signal<PlanoTributario[]>([]);
  readonly planoAberto = signal<PlanoTributario | null>(null);

  readonly maiorTotal = computed(() => Math.max(1, ...(this.resposta()?.simulacao.cenarios.filter((c) => c.viavel).map((c) => c.totalAnual) ?? [1])));
  readonly atividade = computed(() => {
    const t = this.resposta()?.tipoAtividade;
    return t ? (ROTULOS_ATIVIDADE as Record<string, string>)[t] ?? t : '';
  });
  readonly blocosPlano = computed<Bloco[]>(() => this.paraBlocos(this.planoAberto()?.conteudo ?? ''));

  ngOnInit(): void {
    this.clientesService.listar().subscribe({ next: (l) => this.clientes.set(l) });
    this.carregarHistorico();
  }

  private carregarHistorico(): void {
    this.carregandoHistorico.set(true);
    this.planoService.listar().subscribe({
      next: (l) => { this.historico.set(l); this.carregandoHistorico.set(false); },
      error: () => this.carregandoHistorico.set(false),
    });
  }

  private parametros() {
    return {
      clienteId: this.clienteId(),
      receitaAnual: this.receitaAnual(),
      folhaAnual: this.folhaAnual(),
      margemLucroPercentual: this.margem(),
      creditoPisCofinsPercentual: this.credito(),
    };
  }

  escolherCliente(id: string): void {
    this.clienteId.set(id);
    this.receitaAnual.set(null);
    this.folhaAnual.set(null);
    this.margem.set(null);
    this.credito.set(null);
    this.resposta.set(null);
    this.planoAberto.set(null);
    if (id) this.simular();
  }

  simular(): void {
    if (!this.clienteId()) { this.erro.set('Selecione uma empresa.'); return; }
    this.simulando.set(true);
    this.erro.set(null);
    this.planoService.simular(this.parametros()).subscribe({
      next: (r) => { this.resposta.set(r); this.simulando.set(false); },
      error: (e: Error) => { this.erro.set(e.message); this.simulando.set(false); },
    });
  }

  salvarPlano(): void {
    if (!this.clienteId()) return;
    this.confirmacao.confirmar({
      titulo: 'Salvar plano tributário',
      mensagem: `Salvar este plano no histórico${this.incluirIA() ? ' e gerar a análise por IA (consome 1 uso da cota mensal)' : ''}?`,
      textoConfirmar: 'Salvar',
    }).subscribe((ok) => { if (ok) this.executarSalvar(); });
  }

  private executarSalvar(): void {
    this.salvando.set(true);
    this.erro.set(null);
    this.planoService.gerar({ ...this.parametros(), incluirIA: this.incluirIA() }).subscribe({
      next: (p) => {
        this.salvando.set(false);
        this.planoAberto.set(p);
        this.carregarHistorico();
        this.snackBar.open('Plano salvo no histórico.', 'Fechar', { duration: 3000 });
      },
      error: (e: Error) => { this.salvando.set(false); this.erro.set(e.message); },
    });
  }

  largura(c: CenarioRegime): number {
    return c.viavel ? Math.max(4, (c.totalAnual / this.maiorTotal()) * 100) : 0;
  }

  ehMelhor(c: CenarioRegime): boolean {
    return this.resposta()?.simulacao.melhorRegime === c.regime;
  }

  abrirPlano(p: PlanoTributario): void { this.planoAberto.set(p); }
  fecharPlano(): void { this.planoAberto.set(null); }

  excluirPlano(plano: PlanoTributario, ev: Event): void {
    ev.stopPropagation();
    this.dialog.open(ConfirmDialogComponent, {
      data: { titulo: 'Excluir plano tributário', mensagem: `Excluir o plano de "${plano.cliente?.nome ?? 'cliente'}"? Esta ação não pode ser desfeita.`, textoConfirmar: 'Excluir', destrutivo: true },
    }).afterClosed().subscribe((ok: boolean | undefined) => {
      if (!ok) return;
      this.planoService.excluir(plano.id).subscribe({
        next: () => {
          if (this.planoAberto()?.id === plano.id) this.planoAberto.set(null);
          this.snackBar.open('Plano excluído.', 'Fechar', { duration: 3000 });
          this.carregarHistorico();
        },
        error: (e: Error) => this.snackBar.open(`Erro: ${e.message}`, 'Fechar', { duration: 4000 }),
      });
    });
  }

  formatarData(d: string): string {
    return new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  /** Converte o texto do plano (markdown simples) em blocos seguros para exibir, sem HTML injetado. */
  private paraBlocos(texto: string): Bloco[] {
    return texto.split('\n').filter((l) => l.trim() !== '').map((l): Bloco => {
      const t = l.trim();
      if (t.startsWith('## ')) return { tipo: 'h2', texto: t.slice(3) };
      if (t.startsWith('# ')) return { tipo: 'h1', texto: t.slice(2) };
      if (t.startsWith('> ')) return { tipo: 'quote', texto: t.slice(2) };
      if (/^[-*] /.test(t)) return { tipo: 'li', texto: t.slice(2).replace(/\*\*/g, '') };
      return { tipo: 'p', texto: t.replace(/\*\*/g, '') };
    });
  }
}
