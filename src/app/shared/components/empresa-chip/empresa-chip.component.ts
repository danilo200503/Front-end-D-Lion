import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { FiscalDocument } from '../../../core/models/fiscal-document.model';

/** Destaca a qual empresa (cliente cadastrado) um documento fiscal se refere. */
@Component({
  selector: 'dl-empresa-chip',
  standalone: true,
  imports: [RouterLink, MatIconModule],
  template: `
    @if (doc().empresaIdentificada; as e) {
      <span class="ec ec--ok" [title]="e.cpfCnpj ?? ''">
        <mat-icon>domain</mat-icon>
        <strong>{{ e.nome }}</strong>
        <small>{{ e.papel === 'EMITENTE' ? 'emitente' : 'destinatário' }}{{ e.origem === 'MANUAL' ? ' · escolhida' : '' }}</small>
      </span>
    } @else if (doc().sugestaoCadastro) {
      <span class="ec ec--novo">
        <mat-icon>help_outline</mat-icon>
        <span>{{ doc().sugestaoCadastro?.nome || 'Empresa' }} · {{ cnpjFormatado() }} não cadastrada</span>
        <a [routerLink]="['/parametrizacao/nova']" [queryParams]="{ cnpj: doc().sugestaoCadastro?.cpfCnpj, nome: doc().sugestaoCadastro?.nome }">Cadastrar</a>
      </span>
    } @else {
      <span class="ec ec--sem"><mat-icon>report_problem</mat-icon> Empresa não identificada</span>
    }
  `,
  styles: [`
    .ec { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; padding: 3px 10px 3px 6px; border-radius: 999px; max-width: 100%; }
    .ec mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .ec strong { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ec small { opacity: .75; }
    .ec a { font-weight: 600; color: inherit; text-decoration: underline; }
    .ec--ok { background: #e8f3ec; color: #1f6b3a; }
    .ec--novo { background: #fff4d6; color: #7a5a00; }
    .ec--sem { background: #f1f1f1; color: #666; }
  `],
})
export class EmpresaChipComponent {
  readonly doc = input.required<FiscalDocument>();
  readonly cnpjFormatado = computed(() => {
    const d = (this.doc().sugestaoCadastro?.cpfCnpj ?? '').replace(/\D/g, '');
    return d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : d;
  });
}
