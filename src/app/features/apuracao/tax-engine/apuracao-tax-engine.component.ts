import { Component, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { EmpresaAtivaService } from '../../../core/services/empresa-ativa.service';
import { TaxEngineService } from '../../../core/services/tax-engine.service';
import { ApuracaoConsumo, LinhaApuracaoTax, TotaisApuracaoTax, VisaoApuracao } from '../../../core/models/tax-engine.model';
import { StatCardComponent } from '../../../shared/components/stat-card/stat-card.component';
import { MemoriaLinhaDialogComponent } from './memoria-linha-dialog.component';
import { RegistrarDocumentoDialogComponent } from './registrar-documento-dialog.component';

const competenciaAtual = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

@Component({
  selector: 'dl-apuracao-tax-engine',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatCardModule, MatTableModule, MatIconModule, MatButtonModule, MatDialogModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatTooltipModule, StatCardComponent,
  ],
  templateUrl: './apuracao-tax-engine.component.html',
  styleUrl: './apuracao-tax-engine.component.scss',
})
export class ApuracaoTaxEngineComponent {
  private readonly api = inject(TaxEngineService);
  private readonly empresa = inject(EmpresaAtivaService);
  private readonly dialog = inject(MatDialog);

  readonly competencia = signal(competenciaAtual());
  readonly regime = signal('LUCRO_PRESUMIDO');
  readonly visao = signal<VisaoApuracao>('ATUAL');
  readonly carregando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly dados = signal<ApuracaoConsumo | null>(null);

  readonly colunas = ['tributo', 'debitos', 'creditos', 'splitRetido', 'saldoAPagar', 'saldoCredor'];

  readonly linhas = computed<LinhaApuracaoTax[]>(() => {
    const d = this.dados();
    if (!d) return [];
    const v = this.visao();
    return v === 'CONSOLIDADA' ? d.linhas : d.linhas.filter((l) => l.regime === v);
  });

  readonly totais = computed<TotaisApuracaoTax | null>(() => {
    const d = this.dados();
    if (!d) return null;
    return { ATUAL: d.totais.atual, REFORMA: d.totais.reforma, CONSOLIDADA: d.totais.consolidado }[this.visao()];
  });

  constructor() {
    effect(() => {
      const clienteId = this.empresa.ativaId();
      const competencia = this.competencia();
      const regime = this.regime();
      if (clienteId && /^\d{4}-\d{2}$/.test(competencia)) this.carregar(clienteId, competencia, regime);
    }, { allowSignalWrites: true });
  }

  private carregar(clienteId: string, competencia: string, regime: string): void {
    this.carregando.set(true);
    this.erro.set(null);
    this.api.apuracao(clienteId, competencia, regime).subscribe({
      next: (d) => { this.dados.set(d); this.carregando.set(false); },
      error: (e: Error) => { this.erro.set(e.message); this.dados.set(null); this.carregando.set(false); },
    });
  }

  abrirMemoria(l: LinhaApuracaoTax): void {
    this.dialog.open(MemoriaLinhaDialogComponent, { data: l, maxWidth: '720px', width: '92vw' });
  }

  registrarDocumento(): void {
    const clienteId = this.empresa.ativaId();
    if (!clienteId) return;
    this.dialog.open(RegistrarDocumentoDialogComponent, { data: { clienteId, competencia: this.competencia() }, maxWidth: '760px', width: '94vw' })
      .afterClosed().subscribe((ok) => { if (ok) this.carregar(clienteId, this.competencia(), this.regime()); });
  }

  moeda(v: string | undefined | null): string {
    return Number(v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  positivo(v: string | undefined | null): boolean {
    return Number(v ?? 0) > 0;
  }
}
