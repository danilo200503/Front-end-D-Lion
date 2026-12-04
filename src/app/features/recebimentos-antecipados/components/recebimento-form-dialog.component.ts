import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { Cliente } from '../../../core/models/cliente.model';
import { RecebimentoAntecipadoPayload } from '../../../core/models/recebimento-antecipado.model';
import { ClientesService } from '../../../core/services/clientes.service';

@Component({
  selector: 'dl-recebimento-form-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>Novo recebimento antecipado</h2>
    <form [formGroup]="form" (ngSubmit)="salvar()">
      <mat-dialog-content class="dl-dialog-content">
        <mat-form-field appearance="outline" class="dl-full-width">
          <mat-label>Cliente</mat-label>
          <mat-select formControlName="clienteId">
            <mat-option value="">Nenhum</mat-option>
            @for (c of clientes(); track c.id) {
              <mat-option [value]="c.id">{{ c.nome }}</mat-option>
            }
          </mat-select>
        </mat-form-field>

        <mat-form-field appearance="outline" class="dl-full-width">
          <mat-label>Descrição</mat-label>
          <input matInput formControlName="descricao" placeholder="Ex: Adiantamento de projeto – 50%" required />
        </mat-form-field>

        <mat-form-field appearance="outline" class="dl-full-width">
          <mat-label>Valor recebido</mat-label>
          <input matInput type="number" step="0.01" formControlName="valor" required />
        </mat-form-field>

        <mat-form-field appearance="outline" class="dl-full-width">
          <mat-label>Data do recebimento</mat-label>
          <input matInput type="date" formControlName="dataRecebimento" required />
        </mat-form-field>

        <mat-form-field appearance="outline" class="dl-full-width">
          <mat-label>Competência de reconhecimento da receita</mat-label>
          <input matInput type="month" formControlName="competenciaReconhecimento" required />
        </mat-form-field>
        <p class="dl-text-muted">Mês em que o serviço será prestado ou a mercadoria entregue (quando a receita será reconhecida).</p>

        <mat-form-field appearance="outline" class="dl-full-width">
          <mat-label>Observações</mat-label>
          <textarea matInput rows="2" formControlName="observacoes"></textarea>
        </mat-form-field>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-button type="button" (click)="cancelar()">Cancelar</button>
        <button mat-flat-button color="primary" type="submit">Salvar</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class RecebimentoFormDialogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<RecebimentoFormDialogComponent>);
  private readonly clientesService = inject(ClientesService);

  readonly clientes = signal<Cliente[]>([]);

  readonly form = this.fb.nonNullable.group({
    clienteId: [''],
    descricao: ['', [Validators.required]],
    valor: [0, [Validators.required, Validators.min(0.01)]],
    dataRecebimento: [new Date().toISOString().slice(0, 10), [Validators.required]],
    competenciaReconhecimento: [new Date().toISOString().slice(0, 7), [Validators.required]],
    observacoes: [''],
  });

  ngOnInit(): void {
    this.clientesService.listar().subscribe({ next: (l) => this.clientes.set(l) });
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
    this.dialogRef.close(payload);
  }

  cancelar(): void {
    this.dialogRef.close();
  }
}
