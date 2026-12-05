import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TaxEngineService } from '../../../core/services/tax-engine.service';

const UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];

@Component({
  selector: 'dl-registrar-documento-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>Registrar documento no motor fiscal</h2>
    <mat-dialog-content>
      <form [formGroup]="form" class="rd">
        <mat-form-field appearance="outline"><mat-label>Direção</mat-label>
          <mat-select formControlName="direcao"><mat-option value="SAIDA">Saída (venda)</mat-option><mat-option value="ENTRADA">Entrada (compra)</mat-option></mat-select></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Data do fato gerador</mat-label><input matInput type="date" formControlName="data" /></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>UF do emitente</mat-label>
          <mat-select formControlName="ufEmitente">@for (u of ufs; track u) { <mat-option [value]="u">{{ u }}</mat-option> }</mat-select></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>UF do destinatário</mat-label>
          <mat-select formControlName="ufDestinatario">@for (u of ufs; track u) { <mat-option [value]="u">{{ u }}</mat-option> }</mat-select></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Regime do emitente</mat-label>
          <mat-select formControlName="regimeEmitente"><mat-option value="LUCRO_PRESUMIDO">Lucro Presumido</mat-option><mat-option value="LUCRO_REAL">Lucro Real</mat-option><mat-option value="SIMPLES_NACIONAL">Simples Nacional</mat-option></mat-select></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Destinatário contribuinte de ICMS?</mat-label>
          <mat-select formControlName="contribuinte"><mat-option value="1">Sim</mat-option><mat-option value="9">Não (consumidor final)</mat-option></mat-select></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Descrição do item</mat-label><input matInput formControlName="descricao" /></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Tipo</mat-label>
          <mat-select formControlName="tipo"><mat-option value="MERCADORIA">Mercadoria</mat-option><mat-option value="SERVICO">Serviço</mat-option></mat-select></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>NCM (mercadoria)</mat-label><input matInput formControlName="ncm" /></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Item LC 116 (serviço)</mat-label><input matInput formControlName="lc116" placeholder="ex.: 1.07" /></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>CFOP</mat-label><input matInput formControlName="cfop" /></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>CST ICMS</mat-label><input matInput formControlName="cstIcms" placeholder="ex.: 00" /></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>cClassTrib (IBS/CBS)</mat-label><input matInput formControlName="cClassTrib" placeholder="ex.: 000001" /></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Destinação</mat-label>
          <mat-select formControlName="destinacao">
            <mat-option value="REVENDA">Revenda</mat-option><mat-option value="INDUSTRIALIZACAO">Industrialização</mat-option>
            <mat-option value="INSUMO_SERVICO">Insumo de serviço</mat-option><mat-option value="USO_CONSUMO">Uso e consumo</mat-option>
            <mat-option value="ATIVO_IMOBILIZADO">Ativo imobilizado</mat-option><mat-option value="USO_CONSUMO_PESSOAL">Uso e consumo pessoal</mat-option>
          </mat-select></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Quantidade</mat-label><input matInput type="number" formControlName="quantidade" /></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Valor unitário (R$)</mat-label><input matInput type="number" step="0.01" formControlName="valorUnitario" /></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Frete (R$)</mat-label><input matInput type="number" step="0.01" formControlName="frete" /></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Liquidação financeira</mat-label>
          <mat-select formControlName="liquidacao"><mat-option value="NAO_LIQUIDADO">Ainda não paga/recebida</mat-option><mat-option value="LIQUIDADO">Paga/recebida (Split Payment)</mat-option></mat-select></mat-form-field>
      </form>
      @if (erro()) { <p class="rd__erro">{{ erro() }}</p> }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancelar</button>
      <button mat-flat-button color="primary" [disabled]="form.invalid || salvando()" (click)="salvar()">{{ salvando() ? 'Calculando...' : 'Calcular e registrar' }}</button>
    </mat-dialog-actions>
  `,
  styles: [`
    .rd { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 14px; min-width: min(640px, 80vw); }
    .rd__erro { color: var(--dl-danger); font-size: 13px; }
    @media (max-width: 700px) { .rd { grid-template-columns: 1fr; min-width: 0; } }
  `],
})
export class RegistrarDocumentoDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(TaxEngineService);
  private readonly ref = inject(MatDialogRef<RegistrarDocumentoDialogComponent, boolean>);
  private readonly data = inject<{ clienteId: string; competencia: string }>(MAT_DIALOG_DATA);

  readonly ufs = UFS;
  readonly salvando = signal(false);
  readonly erro = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    direcao: ['SAIDA', Validators.required],
    data: [`${this.data.competencia}-15`, Validators.required],
    ufEmitente: ['SP', Validators.required],
    ufDestinatario: ['SP', Validators.required],
    regimeEmitente: ['LUCRO_PRESUMIDO', Validators.required],
    contribuinte: ['1', Validators.required],
    descricao: ['', Validators.required],
    tipo: ['MERCADORIA', Validators.required],
    ncm: [''],
    lc116: [''],
    cfop: ['5102', Validators.required],
    cstIcms: ['00'],
    cClassTrib: [''],
    destinacao: ['REVENDA', Validators.required],
    quantidade: [1, [Validators.required, Validators.min(0.0001)]],
    valorUnitario: [0, [Validators.required, Validators.min(0.01)]],
    frete: [0],
    liquidacao: ['NAO_LIQUIDADO', Validators.required],
  });

  salvar(): void {
    const f = this.form.getRawValue();
    const parte = (uf: string, regime: string, contribuinte: string) => ({
      tipoPessoa: 'JURIDICA', uf, municipioIbge: '0000000', regimeTributario: regime,
      indicadorContribuinteIcms: contribuinte, contribuinteIbsCbs: true, regimeIbsCbs: 'REGULAR',
    });
    const liquidado = f.liquidacao === 'LIQUIDADO';
    const documento = {
      modelo: f.tipo === 'SERVICO' ? 'NFSE' : 'NFE',
      dataEmissao: f.data,
      emitente: parte(f.ufEmitente, f.regimeEmitente, '1'),
      destinatario: parte(f.ufDestinatario, 'LUCRO_PRESUMIDO', f.contribuinte),
      operacao: {
        tipo: f.direcao === 'SAIDA' ? 'VENDA' : 'COMPRA', finalidade: 'NORMAL', naturezaOperacao: f.direcao === 'SAIDA' ? 'Venda' : 'Compra',
        consumidorFinal: f.contribuinte === '9', frete: { modalidade: f.frete > 0 ? 'CIF' : 'SEM_FRETE', valor: f.frete },
      },
      itens: [{
        numero: 1, tipo: f.tipo, descricao: f.descricao, ncm: f.ncm || undefined, codigoServicoLc116: f.lc116 || undefined,
        cfop: f.cfop, cstIcms: f.cstIcms || undefined, cClassTrib: f.cClassTrib || undefined, destinacao: f.destinacao,
        unidade: 'UN', quantidade: f.quantidade, valorUnitario: f.valorUnitario,
      }],
      financeiro: {
        condicaoPagamento: 'A_VISTA', statusLiquidacao: f.liquidacao,
        splitPayment: { aplicavel: liquidado, statusLiquidacao: f.liquidacao, dataLiquidacao: liquidado ? f.data : undefined, valorLiquidado: liquidado ? f.quantidade * f.valorUnitario + f.frete : undefined },
      },
    };
    this.salvando.set(true);
    this.erro.set(null);
    this.api.registrarDocumento({ clienteId: this.data.clienteId, direcao: f.direcao as 'SAIDA' | 'ENTRADA', documento, persistir: true }).subscribe({
      next: () => this.ref.close(true),
      error: (e: Error) => { this.salvando.set(false); this.erro.set(e.message); },
    });
  }
}
