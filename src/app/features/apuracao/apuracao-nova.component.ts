import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ConfirmacaoService } from '../../shared/components/confirm-dialog/confirmacao.service';
import { CommonModule } from '@angular/common';
import { EmpresaAtivaService } from '../../core/services/empresa-ativa.service';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ApuracaoTaxEngineComponent } from './tax-engine/apuracao-tax-engine.component';
import { ApuracaoService } from '../../core/services/apuracao.service';
import { ClientesService } from '../../core/services/clientes.service';
import { ParametrizacaoService } from '../../core/services/parametrizacao.service';
import { AnexoSimples, ApuracaoPayload } from '../../core/models/apuracao.model';
import { Cliente } from '../../core/models/cliente.model';
import { PerfilFiscal } from '../../core/models/parametrizacao.model';

@Component({
  selector: 'dl-apuracao-nova',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, RouterLink, MatCardModule, MatIconModule, MatButtonModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatSlideToggleModule, MatSnackBarModule, ApuracaoTaxEngineComponent,
  ],
  templateUrl: './apuracao-nova.component.html',
  styleUrl: './apuracao-nova.component.scss',
})
export class ApuracaoNovaComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly apuracaoService = inject(ApuracaoService);
  private readonly clientesService = inject(ClientesService);
  private readonly parametrizacao = inject(ParametrizacaoService);
  private readonly snackBar = inject(MatSnackBar);

  readonly LIMITE_SIMPLES = 4_800_000;
  readonly LIMIAR_FATOR_R = 0.28;
  readonly anexos: AnexoSimples[] = ['I', 'II', 'III', 'IV', 'V'];

  readonly empresas = signal<Cliente[]>([]);
  readonly perfil = signal<PerfilFiscal | null>(null);
  readonly empresaSemPerfil = signal(false);
  readonly salvando = signal(false);

  readonly form = this.fb.nonNullable.group({
    clienteId: [inject(EmpresaAtivaService).ativaId()],
    competencia: [new Date().toISOString().slice(0, 7), Validators.required],
    regimeTributario: ['SIMPLES_NACIONAL', Validators.required],
    receitaBrutaPeriodo: [null as number | null, [Validators.required, Validators.min(0.01)]],
    receitaBrutaUltimos12Meses: [null as number | null],
    anexoSimples: ['III'],
    folhaSalarios12Meses: [null as number | null],
    totalDebitos: [null as number | null],
    totalCreditos: [null as number | null],
    ajustarRecebimentosAntecipados: [false],
    regimeReconhecimento: ['COMPETENCIA'],
  });

  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  readonly ehSimples = computed(() => this.valores().regimeTributario === 'SIMPLES_NACIONAL');
  readonly anexoV = computed(() => this.valores().anexoSimples === 'V');
  readonly ajusta = computed(() => !!this.valores().ajustarRecebimentosAntecipados);
  readonly rbt12 = computed(() => Number(this.valores().receitaBrutaUltimos12Meses) || 0);
  readonly excedeLimite = computed(() => this.rbt12() > this.LIMITE_SIMPLES);
  readonly fatorR = computed(() => {
    const folha = Number(this.valores().folhaSalarios12Meses) || 0;
    return this.rbt12() > 0 && folha > 0 ? folha / this.rbt12() : null;
  });
  readonly folhaSugerida = computed(() => {
    const m = this.perfil()?.folhaMensalMedia;
    return m ? Math.round(m * 12 * 100) / 100 : null;
  });

  ngOnInit(): void {
    this.clientesService.listar().subscribe({
      next: (l) => {
        this.empresas.set(l);
        const pre = this.route.snapshot.queryParamMap.get('clienteId');
        const inicial = pre ?? this.form.controls.clienteId.value;
        if (inicial) this.form.controls.clienteId.setValue(inicial);
      },
    });
    this.form.controls.clienteId.valueChanges.subscribe((id) => this.aoEscolherEmpresa(id));
  }

  /** Pré-preenche regime, anexo e ajuste com a parametrização da empresa. */
  private aoEscolherEmpresa(id: string): void {
    this.perfil.set(null);
    this.empresaSemPerfil.set(false);
    if (!id) return;
    this.parametrizacao.obter(id).subscribe({
      next: ({ cliente, perfil }) => {
        this.perfil.set(perfil);
        this.empresaSemPerfil.set(!perfil);
        const regime = perfil?.regimeTributario ?? cliente.regimeTributario;
        const anexo = perfil?.anexoSimples ?? cliente.anexoSimples;
        if (regime) this.form.controls.regimeTributario.setValue(regime);
        if (anexo) this.form.controls.anexoSimples.setValue(anexo);
        if (perfil?.regimeReconhecimento) this.form.controls.regimeReconhecimento.setValue(perfil.regimeReconhecimento);
        this.form.controls.ajustarRecebimentosAntecipados.setValue(!!perfil?.ajustaRecebimentosAntecipados);
      },
      error: () => undefined,
    });
  }

  usarFolhaSugerida(): void {
    const f = this.folhaSugerida();
    if (f !== null) this.form.controls.folhaSalarios12Meses.setValue(f);
  }

  calcular(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const empresa = this.empresas().find((e) => e.id === v.clienteId);
    this.confirmacao.confirmar({
      titulo: 'Calcular e salvar apuração',
      mensagem: `Calcular a apuração de ${v.competencia} ${empresa ? 'da empresa "' + (empresa.empresa || empresa.nome) + '"' : ''} e salvá-la no histórico? O resultado é de apoio e deve ser conferido pelo contador.`,
      textoConfirmar: 'Calcular',
    }).subscribe((ok) => { if (ok) this.executarCalculo(); });
  }

  private executarCalculo(): void {
    const v = this.form.getRawValue();
    const regime = v.regimeTributario as ApuracaoPayload['regimeTributario'];
    const payload: ApuracaoPayload = {
      clienteId: v.clienteId || undefined,
      competencia: v.competencia,
      regimeTributario: regime,
      receitaBrutaPeriodo: Number(v.receitaBrutaPeriodo),
      ...(regime === 'SIMPLES_NACIONAL'
        ? {
            anexoSimples: v.anexoSimples as AnexoSimples,
            receitaBrutaUltimos12Meses: Number(v.receitaBrutaUltimos12Meses),
            ...(v.ajustarRecebimentosAntecipados
              ? { ajustarRecebimentosAntecipados: true, regimeReconhecimento: v.regimeReconhecimento as 'COMPETENCIA' | 'CAIXA' }
              : {}),
            ...(v.anexoSimples === 'V' && Number(v.folhaSalarios12Meses) > 0 ? { folhaSalarios12Meses: Number(v.folhaSalarios12Meses) } : {}),
          }
        : { totalDebitos: Number(v.totalDebitos) || 0, totalCreditos: Number(v.totalCreditos) || 0 }),
    };
    this.salvando.set(true);
    this.apuracaoService.criar(payload).subscribe({
      next: () => {
        this.snackBar.open('Apuração calculada com sucesso.', 'Fechar', { duration: 3000 });
        this.router.navigate(['/apuracao']);
      },
      error: (e: Error) => {
        this.salvando.set(false);
        this.snackBar.open(`Erro: ${e.message}`, 'Fechar', { duration: 5000 });
      },
    });
  }

  pct(v: number): string {
    return (v * 100).toFixed(2).replace('.', ',') + '%';
  }

  moeda(v: number): string {
    return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
}
