import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EmpresaAtivaService } from '../../../core/services/empresa-ativa.service';
import { Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { RecebimentosAntecipadosService } from '../../../core/services/recebimentos-antecipados.service';
import { ClientesService } from '../../../core/services/clientes.service';
import { Cliente } from '../../../core/models/cliente.model';
import { RecebimentoAntecipadoPayload } from '../../../core/models/recebimento-antecipado.model';

@Component({
  selector: 'dl-recebimento-form-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, MatCardModule, MatIconModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatSnackBarModule],
  template: `
    <div class="dl-form-page">
      <div>
        <a routerLink="/recebimentos-antecipados" class="dl-form-page__voltar"><mat-icon>arrow_back</mat-icon> Voltar para os recebimentos</a>
        <h1 class="dl-display">Novo recebimento antecipado</h1>
        <p class="dl-text-muted">Adiantamento recebido de cliente antes da entrega ou do serviço. A apuração do Simples usa estes lançamentos para ajustar a receita do mês.</p>
      </div>
      <form [formGroup]="form" (ngSubmit)="salvar()" class="dl-form-page">
        <mat-card class="dl-card dl-form-page__card">
          <h2><mat-icon>savings</mat-icon> Dados do recebimento</h2>
          <div class="dl-form-page__grid">
            <mat-form-field appearance="outline" class="span2">
              <mat-label>Cliente</mat-label>
              <mat-select formControlName="clienteId"><mat-option value="">Nenhum</mat-option>@for (c of clientes(); track c.id) { <mat-option [value]="c.id">{{ c.nome }}</mat-option> }</mat-select>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span2"><mat-label>Descrição</mat-label><input matInput formControlName="descricao" placeholder="Ex: Adiantamento de projeto – 50%" /><mat-error>A descrição é obrigatória.</mat-error></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Valor recebido (R$)</mat-label><input matInput type="number" step="0.01" formControlName="valor" /><mat-error>Informe um valor maior que zero.</mat-error></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Data do recebimento</mat-label><input matInput type="date" formControlName="dataRecebimento" /></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Competência de reconhecimento da receita</mat-label><input matInput type="month" formControlName="competenciaReconhecimento" /></mat-form-field>
            <p class="dl-text-muted">Mês em que o serviço será prestado ou a mercadoria entregue.</p>
            <mat-form-field appearance="outline" class="span2"><mat-label>Observações</mat-label><textarea matInput rows="3" formControlName="observacoes"></textarea></mat-form-field>
          </div>
        </mat-card>
        <div class="dl-form-page__rodape">
          <a mat-button routerLink="/recebimentos-antecipados">Cancelar</a>
          <button mat-flat-button color="primary" type="submit" [disabled]="salvando()"><mat-icon>save</mat-icon> {{ salvando() ? 'Salvando...' : 'Salvar' }}</button>
        </div>
      </form>
    </div>
  `,
})
export class RecebimentoFormPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly service = inject(RecebimentosAntecipadosService);
  private readonly clientesService = inject(ClientesService);
  private readonly snackBar = inject(MatSnackBar);

  readonly clientes = signal<Cliente[]>([]);
  readonly salvando = signal(false);
  readonly form = this.fb.nonNullable.group({
    clienteId: [inject(EmpresaAtivaService).ativaId()],
    descricao: ['', Validators.required],
    valor: [null as number | null, [Validators.required, Validators.min(0.01)]],
    dataRecebimento: [new Date().toISOString().slice(0, 10), Validators.required],
    competenciaReconhecimento: [new Date().toISOString().slice(0, 7), Validators.required],
    observacoes: [''],
  });

  ngOnInit(): void {
    this.clientesService.listar().subscribe((l) => this.clientes.set(l));
  }

  salvar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const payload: RecebimentoAntecipadoPayload = {
      clienteId: v.clienteId || undefined,
      descricao: v.descricao,
      valor: Number(v.valor),
      dataRecebimento: v.dataRecebimento,
      competenciaReconhecimento: v.competenciaReconhecimento,
      observacoes: v.observacoes || undefined,
    };
    this.salvando.set(true);
    this.service.criar(payload).subscribe({
      next: () => {
        this.snackBar.open('Recebimento antecipado registrado.', 'Fechar', { duration: 3000 });
        this.router.navigate(['/recebimentos-antecipados']);
      },
      error: (e: Error) => {
        this.salvando.set(false);
        this.snackBar.open(`Erro: ${e.message}`, 'Fechar', { duration: 4000 });
      },
    });
  }
}
