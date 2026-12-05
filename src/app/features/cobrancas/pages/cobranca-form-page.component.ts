import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EmpresaAtivaService } from '../../../core/services/empresa-ativa.service';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { BillingService } from '../../../core/services/billing.service';
import { ClientesService } from '../../../core/services/clientes.service';
import { Cliente } from '../../../core/models/cliente.model';
import { CobrancaPayload, StatusCobranca } from '../../../core/models/cobranca.model';

@Component({
  selector: 'dl-cobranca-form-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, MatCardModule, MatIconModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatSnackBarModule],
  template: `
    <div class="dl-form-page">
      <div>
        <a routerLink="/cobrancas" class="dl-form-page__voltar"><mat-icon>arrow_back</mat-icon> Voltar para as cobranças</a>
        <h1 class="dl-display">{{ id() ? 'Editar cobrança' : 'Nova cobrança' }}</h1>
      </div>
      <form [formGroup]="form" (ngSubmit)="salvar()" class="dl-form-page">
        <mat-card class="dl-card dl-form-page__card">
          <h2><mat-icon>request_quote</mat-icon> Dados da cobrança</h2>
          <div class="dl-form-page__grid">
            <mat-form-field appearance="outline" class="span2">
              <mat-label>Cliente</mat-label>
              <mat-select formControlName="clienteId">@for (c of clientes(); track c.id) { <mat-option [value]="c.id">{{ c.nome }}</mat-option> }</mat-select>
              <mat-error>Selecione um cliente.</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span2"><mat-label>Descrição</mat-label><input matInput formControlName="descricao" /><mat-error>A descrição é obrigatória.</mat-error></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Valor (R$) — opcional</mat-label><input matInput type="number" step="0.01" formControlName="valor" /><mat-error>O valor deve ser maior que zero.</mat-error></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Vencimento</mat-label><input matInput type="date" formControlName="vencimento" /></mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Status</mat-label>
              <mat-select formControlName="status">@for (s of statusOpcoes; track s) { <mat-option [value]="s">{{ s }}</mat-option> }</mat-select>
            </mat-form-field>
          </div>
        </mat-card>
        <div class="dl-form-page__rodape">
          <a mat-button routerLink="/cobrancas">Cancelar</a>
          <button mat-flat-button color="primary" type="submit" [disabled]="salvando()"><mat-icon>save</mat-icon> {{ salvando() ? 'Salvando...' : 'Salvar' }}</button>
        </div>
      </form>
    </div>
  `,
})
export class CobrancaFormPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly billing = inject(BillingService);
  private readonly clientesService = inject(ClientesService);
  private readonly snackBar = inject(MatSnackBar);

  readonly id = signal<string | null>(this.route.snapshot.paramMap.get('id'));
  readonly clientes = signal<Cliente[]>([]);
  readonly salvando = signal(false);
  readonly statusOpcoes: StatusCobranca[] = ['PENDENTE', 'ENVIADA', 'PAGA', 'ATRASADA'];
  readonly form = this.fb.nonNullable.group({
    clienteId: [inject(EmpresaAtivaService).ativaId(), Validators.required],
    descricao: ['', [Validators.required, Validators.minLength(3)]],
    valor: [null as number | null, [Validators.min(0.01)]],
    vencimento: [new Date().toISOString().slice(0, 10), Validators.required],
    status: ['PENDENTE' as StatusCobranca],
  });

  ngOnInit(): void {
    this.clientesService.listar().subscribe((l) => this.clientes.set(l));
    const id = this.id();
    if (!id) return;
    this.billing.listar().subscribe({
      next: (lista) => {
        const c = lista.find((x) => x.id === id);
        if (!c) return;
        this.form.patchValue({ clienteId: c.clienteId, descricao: c.descricao, valor: c.valor ?? null, vencimento: c.vencimento.slice(0, 10), status: c.status });
      },
    });
  }

  salvar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const payload: CobrancaPayload = {
      clienteId: v.clienteId,
      descricao: v.descricao,
      valor: v.valor != null && (v.valor as unknown) !== '' ? Number(v.valor) : undefined,
      vencimento: new Date(`${v.vencimento}T12:00:00`).toISOString(),
      status: v.status,
    };
    const id = this.id();
    this.salvando.set(true);
    (id ? this.billing.atualizar(id, payload) : this.billing.criar(payload)).subscribe({
      next: () => {
        this.snackBar.open('Cobrança salva com sucesso.', 'Fechar', { duration: 3000 });
        this.router.navigate(['/cobrancas']);
      },
      error: (e: Error) => {
        this.salvando.set(false);
        this.snackBar.open(`Erro: ${e.message}`, 'Fechar', { duration: 4000 });
      },
    });
  }
}
