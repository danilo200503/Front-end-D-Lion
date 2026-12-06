import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { PreEmissaoService } from '../../core/services/pre-emissao.service';
import { EmissorConfig, NotaRascunho, NotaRascunhoPayload, ItemNota } from '../../core/models/pre-emissao.model';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';

import { MoedaDirective } from '../../shared/directives/moeda.directive';

@Component({
  selector: 'dl-pre-emissao',
  standalone: true,
  imports: [MoedaDirective, 
    CommonModule, ReactiveFormsModule, MatCardModule, MatIconModule, MatButtonModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatSlideToggleModule, MatTooltipModule, MatDialogModule, MatSnackBarModule,
  ],
  templateUrl: './pre-emissao.component.html',
  styleUrl: './pre-emissao.component.scss',
})
export class PreEmissaoComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(PreEmissaoService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly carregando = signal(true);
  readonly emissor = signal<EmissorConfig | null>(null);
  readonly editandoEmissor = signal(false);
  readonly notas = signal<NotaRascunho[]>([]);
  readonly editorAberto = signal(false);
  readonly notaAtualId = signal<string | null>(null);
  readonly processando = signal<string | null>(null);

  readonly notaAtual = computed(() => this.notas().find((n) => n.id === this.notaAtualId()) ?? null);
  readonly regimes = [
    { v: 'SIMPLES_NACIONAL', r: 'Simples Nacional' },
    { v: 'LUCRO_PRESUMIDO', r: 'Lucro Presumido' },
    { v: 'LUCRO_REAL', r: 'Lucro Real' },
  ];

  readonly emissorForm = this.fb.nonNullable.group({
    razaoSocial: ['', Validators.required],
    cnpj: ['', Validators.required],
    inscricaoEstadual: [''],
    inscricaoMunicipal: [''],
    regimeTributario: ['SIMPLES_NACIONAL', Validators.required],
    cnae: [''],
    uf: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(2)]],
    municipio: ['', Validators.required],
    serie: ['1'],
    contribuinteIbsCbs: [false],
  });

  readonly notaForm = this.fb.nonNullable.group({
    tipo: ['NFE', Validators.required],
    naturezaOperacao: ['', Validators.required],
    dataEmissao: [this.hoje(), Validators.required],
    ufDestino: [''],
    destinatarioNome: ['', Validators.required],
    destinatarioDocumento: [''],
    totalNota: [0],
    itens: this.fb.array<ReturnType<PreEmissaoComponent['criarItem']>>([]),
  });

  get itens() {
    return this.notaForm.controls.itens;
  }

  get ehNfe(): boolean {
    return this.notaForm.controls.tipo.value === 'NFE';
  }

  get simples(): boolean {
    return this.emissor()?.regimeTributario === 'SIMPLES_NACIONAL';
  }

  ngOnInit(): void {
    this.service.obterEmissor().subscribe({
      next: (e) => {
        this.emissor.set(e);
        if (e) this.emissorForm.patchValue({ ...e, contribuinteIbsCbs: !!e.contribuinteIbsCbs, inscricaoEstadual: e.inscricaoEstadual ?? '', inscricaoMunicipal: e.inscricaoMunicipal ?? '', cnae: e.cnae ?? '' });
        else this.editandoEmissor.set(true);
        this.carregarNotas();
      },
      error: (e: Error) => {
        this.carregando.set(false);
        this.snackBar.open(e.message, 'Fechar', { duration: 4000 });
      },
    });
  }

  private carregarNotas(): void {
    this.service.listar().subscribe({
      next: (l) => {
        this.notas.set(l);
        this.carregando.set(false);
      },
      error: (e: Error) => {
        this.carregando.set(false);
        this.snackBar.open(e.message, 'Fechar', { duration: 4000 });
      },
    });
  }

  salvarEmissor(): void {
    if (this.emissorForm.invalid) {
      this.emissorForm.markAllAsTouched();
      return;
    }
    const v = this.emissorForm.getRawValue();
    this.service.salvarEmissor(v as EmissorConfig).subscribe({
      next: (e) => {
        this.emissor.set(e);
        this.editandoEmissor.set(false);
        this.snackBar.open('Parametrização da empresa salva.', 'Fechar', { duration: 3000 });
      },
      error: (e: Error) => this.snackBar.open(`Erro: ${e.message}`, 'Fechar', { duration: 4000 }),
    });
  }

  novaNota(): void {
    this.notaAtualId.set(null);
    this.notaForm.reset({ tipo: 'NFE', naturezaOperacao: '', dataEmissao: this.hoje(), ufDestino: '', destinatarioNome: '', destinatarioDocumento: '', totalNota: 0 });
    this.itens.clear();
    this.adicionarItem();
    this.editorAberto.set(true);
  }

  editar(n: NotaRascunho): void {
    this.notaAtualId.set(n.id);
    this.notaForm.reset({
      tipo: n.tipo, naturezaOperacao: n.naturezaOperacao, dataEmissao: n.dataEmissao.slice(0, 10), ufDestino: n.ufDestino ?? '',
      destinatarioNome: n.destinatarioNome, destinatarioDocumento: n.destinatarioDocumento ?? '', totalNota: n.totalNota,
    });
    this.itens.clear();
    n.itens.forEach((i) => this.itens.push(this.criarItem(i)));
    this.editorAberto.set(true);
  }

  adicionarItem(): void {
    this.itens.push(this.criarItem());
  }

  removerItem(i: number): void {
    if (this.itens.length > 1) this.itens.removeAt(i);
    this.recalcularTotalNota();
  }

  criarItem(i?: Partial<ItemNota>) {
    const g = this.fb.group({
      descricao: [i?.descricao ?? '', Validators.required],
      codigo: [i?.codigo ?? ''],
      cfop: [i?.cfop ?? ''],
      cst: [i?.cst ?? ''],
      quantidade: [i?.quantidade ?? 1],
      valorUnitario: [i?.valorUnitario ?? 0],
      desconto: [i?.desconto ?? 0],
      valorTotal: [i?.valorTotal ?? 0],
      aliquotaIcms: [i?.aliquotaIcms ?? null],
      aliquotaIss: [i?.aliquotaIss ?? null],
      aliquotaCbs: [i?.aliquotaCbs ?? null],
      aliquotaIbs: [i?.aliquotaIbs ?? null],
    });
    const recalcula = () => {
      const v = g.getRawValue();
      const total = Math.round(((v.quantidade ?? 0) * (v.valorUnitario ?? 0) - (v.desconto ?? 0)) * 100) / 100;
      g.controls.valorTotal.setValue(total, { emitEvent: false });
      this.recalcularTotalNota();
    };
    [g.controls.quantidade, g.controls.valorUnitario, g.controls.desconto].forEach((c) => c.valueChanges.subscribe(recalcula));
    return g;
  }

  private recalcularTotalNota(): void {
    const soma = this.itens.controls.reduce((t, g) => t + (Number(g.controls['valorTotal'].value) || 0), 0);
    this.notaForm.controls.totalNota.setValue(Math.round(soma * 100) / 100, { emitEvent: false });
  }

  salvarNota(): void {
    if (this.notaForm.invalid) {
      this.notaForm.markAllAsTouched();
      return;
    }
    const v = this.notaForm.getRawValue();
    const limpo = (s: string) => (s?.trim() ? s.trim() : undefined);
    const payload: NotaRascunhoPayload = {
      tipo: v.tipo as 'NFE' | 'NFSE',
      naturezaOperacao: v.naturezaOperacao,
      dataEmissao: v.dataEmissao,
      ufDestino: limpo(v.ufDestino),
      destinatarioNome: v.destinatarioNome,
      destinatarioDocumento: limpo(v.destinatarioDocumento),
      totalNota: Number(v.totalNota) || 0,
      itens: v.itens.map((i: Record<string, unknown>) => ({
        descricao: String(i['descricao'] ?? ''),
        codigo: limpo(String(i['codigo'] ?? '')),
        cfop: limpo(String(i['cfop'] ?? '')),
        cst: limpo(String(i['cst'] ?? '')),
        quantidade: Number(i['quantidade']) || 0,
        valorUnitario: Number(i['valorUnitario']) || 0,
        desconto: Number(i['desconto']) || 0,
        valorTotal: Number(i['valorTotal']) || 0,
        aliquotaIcms: i['aliquotaIcms'] === null || i['aliquotaIcms'] === '' ? undefined : Number(i['aliquotaIcms']),
        aliquotaIss: i['aliquotaIss'] === null || i['aliquotaIss'] === '' ? undefined : Number(i['aliquotaIss']),
        aliquotaCbs: i['aliquotaCbs'] === null || i['aliquotaCbs'] === '' ? undefined : Number(i['aliquotaCbs']),
        aliquotaIbs: i['aliquotaIbs'] === null || i['aliquotaIbs'] === '' ? undefined : Number(i['aliquotaIbs']),
      })),
    };
    const id = this.notaAtualId();
    const req = id ? this.service.atualizar(id, payload) : this.service.criar(payload);
    this.processando.set('salvar');
    req.subscribe({
      next: (n) => {
        this.processando.set(null);
        this.notaAtualId.set(n.id);
        this.snackBar.open('Rascunho salvo. Clique em "Conferir" para validar.', 'Fechar', { duration: 3500 });
        this.service.listar().subscribe((l) => this.notas.set(l));
      },
      error: (e: Error) => {
        this.processando.set(null);
        this.snackBar.open(`Erro: ${e.message}`, 'Fechar', { duration: 5000 });
      },
    });
  }

  conferir(n: NotaRascunho): void {
    this.executar(n.id, 'validar', this.service.validar(n.id));
  }

  analisarIA(n: NotaRascunho): void {
    this.executar(n.id, 'ia', this.service.analisarIA(n.id));
  }

  private executar(id: string, rotulo: string, req: ReturnType<PreEmissaoService['validar']>): void {
    this.processando.set(rotulo);
    req.subscribe({
      next: (nova) => {
        this.processando.set(null);
        this.notas.update((l) => l.map((x) => (x.id === id ? nova : x)));
        this.notaAtualId.set(id);
      },
      error: (e: Error) => {
        this.processando.set(null);
        this.snackBar.open(`Erro: ${e.message}`, 'Fechar', { duration: 5000 });
      },
    });
  }

  excluir(n: NotaRascunho): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: { titulo: 'Excluir rascunho', mensagem: `Excluir o rascunho para "${n.destinatarioNome}"?`, textoConfirmar: 'Excluir', destrutivo: true },
    });
    ref.afterClosed().subscribe((ok: boolean | undefined) => {
      if (!ok) return;
      this.service.excluir(n.id).subscribe({
        next: () => {
          if (this.notaAtualId() === n.id) {
            this.editorAberto.set(false);
            this.notaAtualId.set(null);
          }
          this.carregarNotas();
        },
        error: (e: Error) => this.snackBar.open(`Erro: ${e.message}`, 'Fechar', { duration: 4000 }),
      });
    });
  }

  rotuloStatus(s: string): string {
    return { RASCUNHO: 'Não conferida', PRONTA: 'Pronta para emitir', ATENCAO: 'Emitir com atenção', CORRIGIR: 'Corrigir antes' }[s] ?? s;
  }

  moeda(v: number): string {
    return (v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  private hoje(): string {
    return new Date().toISOString().slice(0, 10);
  }
}
