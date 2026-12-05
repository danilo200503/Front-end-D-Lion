import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { RecebimentosAntecipadosService } from '../../core/services/recebimentos-antecipados.service';
import {
  RecebimentoAntecipado,
  RecebimentoAntecipadoPayload,
  StatusRecebimento,
} from '../../core/models/recebimento-antecipado.model';
import { RecebimentoFormDialogComponent } from './components/recebimento-form-dialog.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'dl-recebimentos-antecipados',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatTableModule, MatIconModule, MatButtonModule, MatDialogModule, MatTooltipModule, MatSnackBarModule],
  templateUrl: './recebimentos-antecipados.component.html',
  styleUrl: './recebimentos-antecipados.component.scss',
})
export class RecebimentosAntecipadosComponent implements OnInit {
  private readonly service = inject(RecebimentosAntecipadosService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);
  readonly itens = signal<RecebimentoAntecipado[]>([]);

  readonly colunas = ['cliente', 'descricao', 'valor', 'recebimento', 'reconhecimento', 'status', 'acoes'];

  readonly totalAReconhecer = computed(() =>
    this.itens().filter((i) => i.status === 'A_RECONHECER').reduce((t, i) => t + i.valor, 0)
  );
  readonly quantidadeAReconhecer = computed(() => this.itens().filter((i) => i.status === 'A_RECONHECER').length);

  ngOnInit(): void {
    this.carregar();
  }

  private carregar(): void {
    this.carregando.set(true);
    this.service.listar().subscribe({
      next: (l) => {
        this.itens.set(l);
        this.carregando.set(false);
      },
      error: (e: Error) => {
        this.erro.set(e.message);
        this.carregando.set(false);
      },
    });
  }

  novo(): void {
    const ref = this.dialog.open(RecebimentoFormDialogComponent, { width: '480px' });
    ref.afterClosed().subscribe((payload: RecebimentoAntecipadoPayload | undefined) => {
      if (!payload) return;
      this.service.criar(payload).subscribe({
        next: () => {
          this.snackBar.open('Recebimento antecipado registrado.', 'Fechar', { duration: 3000 });
          this.carregar();
        },
        error: (e: Error) => this.snackBar.open(`Erro: ${e.message}`, 'Fechar', { duration: 4000 }),
      });
    });
  }

  mudarStatus(item: RecebimentoAntecipado, status: StatusRecebimento): void {
    this.service.atualizarStatus(item.id, status).subscribe({
      next: () => this.carregar(),
      error: (e: Error) => this.snackBar.open(`Erro: ${e.message}`, 'Fechar', { duration: 4000 }),
    });
  }

  excluir(item: RecebimentoAntecipado): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: { titulo: 'Excluir recebimento', mensagem: `Excluir "${item.descricao}"? Esta ação não pode ser desfeita.`, textoConfirmar: 'Excluir', destrutivo: true },
    });
    ref.afterClosed().subscribe((ok: boolean | undefined) => {
      if (!ok) return;
      this.service.excluir(item.id).subscribe({
        next: () => this.carregar(),
        error: (e: Error) => this.snackBar.open(`Erro: ${e.message}`, 'Fechar', { duration: 4000 }),
      });
    });
  }

  rotuloStatus(s: StatusRecebimento): string {
    return { A_RECONHECER: 'A reconhecer', RECONHECIDO: 'Reconhecido', CANCELADO: 'Cancelado' }[s];
  }

  moeda(v: number): string {
    return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
}
