import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { LinhaApuracaoTax } from '../../../core/models/tax-engine.model';

@Component({
  selector: 'dl-memoria-linha-dialog',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule, MatIconModule],
  template: `
    <h2 mat-dialog-title>Memória de cálculo — {{ linha.rotulo }}</h2>
    <mat-dialog-content class="mem">
      <ul>
        @for (p of linha.memoria; track $index) {
          <li>
            {{ p.descricao }}
            @if (p.valor !== undefined && p.valor !== null) { : <strong>{{ moeda(p.valor) }}</strong> }
            @if (p.baseLegal) { <span class="dl-text-muted"> · Base legal: {{ p.baseLegal }}</span> }
          </li>
        }
      </ul>
      @if (linha.alertas.length) {
        <p class="mem__alerta"><mat-icon>warning</mat-icon> {{ linha.alertas.join(' ') }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end"><button mat-button mat-dialog-close>Fechar</button></mat-dialog-actions>
  `,
  styles: [`
    .mem ul { margin: 0; padding-left: 18px; font-size: 13.5px; line-height: 1.8; color: var(--dl-gray-900); }
    .mem__alerta { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #7a5a07; mat-icon { font-size: 18px; width: 18px; height: 18px; } }
  `],
})
export class MemoriaLinhaDialogComponent {
  readonly linha = inject<LinhaApuracaoTax>(MAT_DIALOG_DATA);
  moeda(v: string): string {
    return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
}
