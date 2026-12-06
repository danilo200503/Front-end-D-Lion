import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ParametrizacaoService } from '../../core/services/parametrizacao.service';
import { EmpresaAtivaService } from '../../core/services/empresa-ativa.service';
import { ClientesService } from '../../core/services/clientes.service';
import { PerfilFiscal, ROTULOS_ATIVIDADE, ROTULOS_REGIME } from '../../core/models/parametrizacao.model';

const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];

import { MoedaDirective } from '../../shared/directives/moeda.directive';

@Component({
  selector: 'dl-parametrizacao-form',
  standalone: true,
  imports: [MoedaDirective, 
    CommonModule, ReactiveFormsModule, RouterLink, MatCardModule, MatIconModule, MatButtonModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatSlideToggleModule, MatSnackBarModule,
  ],
  templateUrl: './parametrizacao-form.component.html',
  styleUrl: './parametrizacao-form.component.scss',
})
export class ParametrizacaoFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(ParametrizacaoService);
  private readonly clientes = inject(ClientesService);
  private readonly empresaAtiva = inject(EmpresaAtivaService);
  private readonly snackBar = inject(MatSnackBar);

  readonly ufs = UFS;
  readonly regimes = Object.entries(ROTULOS_REGIME).map(([v, r]) => ({ v, r }));
  readonly atividades = Object.entries(ROTULOS_ATIVIDADE).map(([v, r]) => ({ v, r }));
  readonly anexos = ['I', 'II', 'III', 'IV', 'V'];
  readonly portes = [
    { v: 'MEI', r: 'MEI' },
    { v: 'ME', r: 'Microempresa (ME)' },
    { v: 'EPP', r: 'Empresa de pequeno porte (EPP)' },
    { v: 'MEDIO', r: 'Médio porte' },
    { v: 'GRANDE', r: 'Grande porte' },
  ];

  readonly clienteId = signal<string | null>(this.route.snapshot.paramMap.get('clienteId'));
  readonly modoNova = computed(() => this.clienteId() === null);
  readonly carregando = signal(!!this.route.snapshot.paramMap.get('clienteId'));
  readonly salvando = signal(false);
  readonly regime = signal<string>('SIMPLES_NACIONAL');

  readonly form = this.fb.group({
    razaoSocial: ['', Validators.required],
    nomeFantasia: [''],
    cnpj: [''],
    naturezaJuridica: [''],
    porte: [''],
    dataAbertura: [''],
    inscricaoEstadual: [''],
    inscricaoMunicipal: [''],
    cep: [''],
    logradouro: [''],
    numero: [''],
    complemento: [''],
    bairro: [''],
    municipio: [''],
    uf: [''],
    tipoAtividade: [''],
    cnaePrincipal: [''],
    cnaesSecundarios: [''],
    descricaoAtividade: [''],
    regimeTributario: ['SIMPLES_NACIONAL', Validators.required],
    anexoSimples: [''],
    optanteSimplesDesde: [''],
    optanteSimplesHibrido: [false],
    periodicidadeApuracao: ['MENSAL'],
    regimeReconhecimento: ['COMPETENCIA'],
    ajustaRecebimentosAntecipados: [false],
    contribuinteIcms: [false],
    contribuinteIss: [false],
    aliquotaIssPercentual: [null as number | null],
    retemIss: [false],
    substituicaoTributaria: [false],
    pisCofinsRegime: [''],
    desoneracaoFolha: [false],
    contribuinteIbsCbs: [false],
    regimeIbsCbs: [''],
    aliquotaCbsPercentual: [null as number | null],
    aliquotaIbsPercentual: [null as number | null],
    numeroFuncionarios: [null as number | null],
    folhaMensalMedia: [null as number | null],
    aliquotaRatPercentual: [null as number | null],
    contadorNome: [''],
    contadorCrc: [''],
    contadorEmail: [''],
    observacoes: [''],
  });

  ngOnInit(): void {
    this.form.controls.regimeTributario.valueChanges.subscribe((v) => this.regime.set(v ?? ''));
    const id = this.clienteId();
    if (!id) {
      // Vindo de um documento enviado cujo CNPJ ainda não está cadastrado.
      const q = this.route.snapshot.queryParamMap;
      if (q.get('cnpj') || q.get('nome')) this.form.patchValue({ cnpj: q.get('cnpj') ?? '', razaoSocial: q.get('nome') ?? '' });
      return;
    }
    this.service.obter(id).subscribe({
      next: ({ cliente, perfil }) => {
        if (perfil) {
          this.preencher(perfil);
        } else {
          // Ainda não parametrizada: parte do que já existe no cadastro do cliente.
          this.preencher({
            razaoSocial: cliente.empresa || cliente.nome,
            cnpj: cliente.cpfCnpj,
            regimeTributario: cliente.regimeTributario ?? 'SIMPLES_NACIONAL',
            anexoSimples: cliente.anexoSimples,
            cnaePrincipal: cliente.cnae,
            uf: cliente.uf,
            municipio: cliente.municipio,
            optanteSimplesHibrido: cliente.optanteSimplesHibrido ?? false,
          });
        }
        this.carregando.set(false);
      },
      error: (e: Error) => {
        this.carregando.set(false);
        this.snackBar.open(e.message, 'Fechar', { duration: 4000 });
        this.router.navigate(['/parametrizacao']);
      },
    });
  }

  private preencher(p: PerfilFiscal): void {
    const v: Record<string, unknown> = { ...p, cnaesSecundarios: (p.cnaesSecundarios ?? []).join('\n') };
    Object.keys(v).forEach((k) => v[k] === null && delete v[k]);
    this.form.patchValue(v as never);
    this.regime.set(this.form.controls.regimeTributario.value ?? '');
  }

  salvar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.snackBar.open('Preencha os campos obrigatórios (razão social e regime).', 'Fechar', { duration: 3500 });
      return;
    }
    const v = this.form.getRawValue();
    const num = (n: number | null) => (n === null || (n as unknown) === '' ? null : Number(n));
    const perfil = {
      ...v,
      cnaesSecundarios: (v.cnaesSecundarios ?? '').split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean),
      aliquotaIssPercentual: num(v.aliquotaIssPercentual),
      numeroFuncionarios: num(v.numeroFuncionarios),
      folhaMensalMedia: num(v.folhaMensalMedia),
      aliquotaRatPercentual: num(v.aliquotaRatPercentual),
      aliquotaCbsPercentual: num(v.aliquotaCbsPercentual),
      aliquotaIbsPercentual: num(v.aliquotaIbsPercentual),
      regimeIbsCbs: v.contribuinteIbsCbs ? v.regimeIbsCbs : '',
      anexoSimples: v.regimeTributario === 'SIMPLES_NACIONAL' ? v.anexoSimples : '',
      pisCofinsRegime: v.regimeTributario === 'SIMPLES_NACIONAL' ? '' : v.pisCofinsRegime,
    } as unknown as PerfilFiscal;

    this.salvando.set(true);
    const id = this.clienteId();
    const finalizar = (clienteId: string) =>
      this.service.salvar(clienteId, perfil).subscribe({
        next: () => {
          this.salvando.set(false);
          this.empresaAtiva.recarregarLista();
          this.snackBar.open('Parametrização salva.', 'Fechar', { duration: 3000 });
          this.router.navigate(['/parametrizacao']);
        },
        error: (e: Error) => this.falhou(e),
      });

    if (id) {
      finalizar(id);
    } else {
      // Nova empresa: cria o cadastro e em seguida grava a parametrização.
      this.clientes
        .criar({ nome: v.razaoSocial ?? '', empresa: v.nomeFantasia || v.razaoSocial || undefined, cpfCnpj: v.cnpj || undefined })
        .subscribe({ next: (c) => finalizar(c.id), error: (e: Error) => this.falhou(e) });
    }
  }

  private falhou(e: Error): void {
    this.salvando.set(false);
    this.snackBar.open(`Erro: ${e.message}`, 'Fechar', { duration: 5000 });
  }
}
