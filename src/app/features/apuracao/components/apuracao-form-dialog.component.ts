import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { AnexoSimples, ApuracaoPayload } from '../../../core/models/apuracao.model';
import { Cliente } from '../../../core/models/cliente.model';
import { ClientesService } from '../../../core/services/clientes.service';

@Component({
  selector: 'dl-apuracao-form-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatSlideToggleModule,
  ],
  templateUrl: './apuracao-form-dialog.component.html',
})
export class ApuracaoFormDialogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<ApuracaoFormDialogComponent>);
  private readonly clientesService = inject(ClientesService);

  readonly clientesDisponiveis = signal<Cliente[]>([]);

  readonly form = this.fb.nonNullable.group({
    clienteId: [''],
    competencia: [new Date().toISOString().slice(0, 7), [Validators.required]],
    regimeTributario: ['SIMPLES_NACIONAL', [Validators.required]],
    anexoSimples: ['I'],
    folhaSalarios12Meses: [0],
    ajustarRecebimentosAntecipados: [false],
    regimeReconhecimento: ['COMPETENCIA'],
    receitaBrutaPeriodo: [0, [Validators.required, Validators.min(0.01)]],
    receitaBrutaUltimos12Meses: [0],
    totalDebitos: [0],
    totalCreditos: [0],
  });

  readonly ehSimplesNacional = computed(() => this.form.controls.regimeTributario.value === 'SIMPLES_NACIONAL');

  readonly anexoAtual = signal('I');
  readonly ajustaAdiantamentos = signal(false);
  readonly ehAnexoV = computed(() => this.anexoAtual() === 'V');

  constructor() {
    this.form.controls.regimeTributario.valueChanges.subscribe(() => this.form.updateValueAndValidity());
    this.form.controls.ajustarRecebimentosAntecipados.valueChanges.subscribe((v) => this.ajustaAdiantamentos.set(v));
    this.form.controls.anexoSimples.valueChanges.subscribe((v) => this.anexoAtual.set(v));
    // Ao escolher o cliente, pré-preenche regime e anexo do cadastro fiscal (quando existirem)
    this.form.controls.clienteId.valueChanges.subscribe((id) => {
      const cliente = this.clientesDisponiveis().find((c) => c.id === id);
      if (cliente?.regimeTributario) this.form.controls.regimeTributario.setValue(cliente.regimeTributario);
      if (cliente?.anexoSimples) this.form.controls.anexoSimples.setValue(cliente.anexoSimples);
    });
  }

  ngOnInit(): void {
    this.clientesService.listar().subscribe({
      next: (lista) => this.clientesDisponiveis.set(lista),
    });
  }

  salvar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const valores = this.form.getRawValue();
    const regime = valores.regimeTributario as ApuracaoPayload['regimeTributario'];

    const payload: ApuracaoPayload = {
      clienteId: valores.clienteId || undefined,
      competencia: valores.competencia,
      regimeTributario: regime,
      receitaBrutaPeriodo: Number(valores.receitaBrutaPeriodo),
      ...(regime === 'SIMPLES_NACIONAL'
        ? {
            anexoSimples: valores.anexoSimples as AnexoSimples,
            receitaBrutaUltimos12Meses: Number(valores.receitaBrutaUltimos12Meses),
            ...(valores.ajustarRecebimentosAntecipados
              ? {
                  ajustarRecebimentosAntecipados: true,
                  regimeReconhecimento: valores.regimeReconhecimento as 'COMPETENCIA' | 'CAIXA',
                }
              : {}),
            ...(valores.anexoSimples === 'V' && Number(valores.folhaSalarios12Meses) > 0
              ? { folhaSalarios12Meses: Number(valores.folhaSalarios12Meses) }
              : {}),
          }
        : {
            totalDebitos: Number(valores.totalDebitos),
            totalCreditos: Number(valores.totalCreditos),
          }),
    };

    this.dialogRef.close(payload);
  }

  cancelar(): void {
    this.dialogRef.close();
  }
}
