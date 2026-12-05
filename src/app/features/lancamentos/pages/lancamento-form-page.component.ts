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
import { LancamentosService } from '../../../core/services/lancamentos.service';
import { FiscalService } from '../../../core/services/fiscal.service';
import { ClientesService } from '../../../core/services/clientes.service';
import { FiscalDocument } from '../../../core/models/fiscal-document.model';
import { Cliente } from '../../../core/models/cliente.model';
import { LancamentoFiscalPayload } from '../../../core/models/lancamento.model';

@Component({
  selector: 'dl-lancamento-form-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, MatCardModule, MatIconModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatSnackBarModule],
  template: `
    <div class="dl-form-page">
      <div>
        <a routerLink="/lancamentos" class="dl-form-page__voltar"><mat-icon>arrow_back</mat-icon> Voltar para os lançamentos</a>
        <h1 class="dl-display">Novo lançamento fiscal</h1>
      </div>
      <form [formGroup]="form" (ngSubmit)="salvar()" class="dl-form-page">
        <mat-card class="dl-card dl-form-page__card">
          <h2><mat-icon>receipt_long</mat-icon> Dados do lançamento</h2>
          <div class="dl-form-page__grid">
            <mat-form-field appearance="outline" class="span2">
              <mat-label>Cliente (opcional)</mat-label>
              <mat-select formControlName="clienteId"><mat-option value="">Nenhum</mat-option>@for (c of clientes(); track c.id) { <mat-option [value]="c.id">{{ c.nome }}</mat-option> }</mat-select>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Tipo</mat-label>
              <mat-select formControlName="tipo"><mat-option value="NOTA">Nota</mat-option><mat-option value="CUPOM">Cupom</mat-option><mat-option value="DANFE">DANFE</mat-option><mat-option value="OUTRO">Outro</mat-option></mat-select>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Natureza da operação</mat-label>
              <mat-select formControlName="naturezaOperacao"><mat-option value="ENTRADA">Entrada</mat-option><mat-option value="SAIDA">Saída</mat-option></mat-select>
            </mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Data de competência</mat-label><input matInput type="date" formControlName="dataCompetencia" /></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Valor (R$)</mat-label><input matInput type="number" step="0.01" formControlName="valor" /><mat-error>Informe um valor maior que zero.</mat-error></mat-form-field>
            <mat-form-field appearance="outline" class="span2"><mat-label>Descrição</mat-label><input matInput formControlName="descricao" /><mat-error>A descrição é obrigatória.</mat-error></mat-form-field>
            <mat-form-field appearance="outline" class="span2">
              <mat-label>Documento fiscal vinculado (opcional)</mat-label>
              <mat-select formControlName="documentoFiscalId"><mat-option value="">Nenhum</mat-option>@for (d of documentos(); track d.id) { <mat-option [value]="d.id">{{ d.nomeArquivo }}</mat-option> }</mat-select>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span2"><mat-label>Observações (opcional)</mat-label><textarea matInput rows="3" formControlName="observacoes"></textarea></mat-form-field>
          </div>
        </mat-card>
        <div class="dl-form-page__rodape">
          <a mat-button routerLink="/lancamentos">Cancelar</a>
          <button mat-flat-button color="primary" type="submit" [disabled]="salvando()"><mat-icon>save</mat-icon> {{ salvando() ? 'Salvando...' : 'Salvar' }}</button>
        </div>
      </form>
    </div>
  `,
})
export class LancamentoFormPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly service = inject(LancamentosService);
  private readonly fiscal = inject(FiscalService);
  private readonly clientesService = inject(ClientesService);
  private readonly snackBar = inject(MatSnackBar);

  readonly documentos = signal<FiscalDocument[]>([]);
  readonly clientes = signal<Cliente[]>([]);
  readonly salvando = signal(false);
  readonly form = this.fb.nonNullable.group({
    clienteId: [inject(EmpresaAtivaService).ativaId()],
    tipo: ['NOTA', Validators.required],
    naturezaOperacao: ['SAIDA', Validators.required],
    dataCompetencia: [new Date().toISOString().slice(0, 10), Validators.required],
    descricao: ['', [Validators.required, Validators.minLength(3)]],
    valor: [null as number | null, [Validators.required, Validators.min(0.01)]],
    observacoes: [''],
    documentoFiscalId: [''],
  });

  ngOnInit(): void {
    this.fiscal.buscarDocumentos().subscribe((l) => this.documentos.set(l.filter((d) => d.status === 'CONCLUIDO')));
    this.clientesService.listar().subscribe((l) => this.clientes.set(l));
  }

  salvar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const payload: LancamentoFiscalPayload = {
      clienteId: v.clienteId || undefined,
      tipo: v.tipo as LancamentoFiscalPayload['tipo'],
      naturezaOperacao: v.naturezaOperacao as LancamentoFiscalPayload['naturezaOperacao'],
      dataCompetencia: v.dataCompetencia,
      descricao: v.descricao,
      valor: Number(v.valor),
      observacoes: v.observacoes || undefined,
      documentoFiscalId: v.documentoFiscalId || undefined,
    };
    this.salvando.set(true);
    this.service.criar(payload).subscribe({
      next: () => {
        this.snackBar.open('Lançamento registrado.', 'Fechar', { duration: 3000 });
        this.router.navigate(['/lancamentos']);
      },
      error: (e: Error) => {
        this.salvando.set(false);
        this.snackBar.open(`Erro: ${e.message}`, 'Fechar', { duration: 4000 });
      },
    });
  }
}
