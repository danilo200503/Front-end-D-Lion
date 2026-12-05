import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { ParametrizacaoService } from '../../core/services/parametrizacao.service';
import { EmpresaParametrizacao, ROTULOS_ATIVIDADE, ROTULOS_REGIME } from '../../core/models/parametrizacao.model';

@Component({
  selector: 'dl-parametrizacao-lista',
  standalone: true,
  imports: [CommonModule, RouterLink, MatCardModule, MatIconModule, MatButtonModule],
  template: `
    <div class="pl">
      <div class="pl__header">
        <div>
          <h1 class="dl-display">Parametrização das empresas</h1>
          <p class="dl-text-muted">
            Cadastre e parametrize cada empresa: regime, atividade, tributos e folha. A apuração usa esses dados para vir preenchida.
          </p>
        </div>
        <a mat-flat-button color="primary" routerLink="/parametrizacao/nova"><mat-icon>add_business</mat-icon> Cadastrar empresa</a>
      </div>

      @if (!carregando() && empresas().length > 0) {
        <div class="pl__resumo dl-card">
          <mat-icon>tune</mat-icon>
          <span><strong>{{ parametrizadas() }}</strong> de {{ empresas().length }} empresa(s) parametrizada(s).</span>
        </div>
      }

      <mat-card class="dl-card pl__card">
        @if (carregando()) {
          <p class="dl-text-muted">Carregando empresas...</p>
        } @else if (erro()) {
          <p class="pl__erro">{{ erro() }}</p>
        } @else if (empresas().length === 0) {
          <p class="dl-text-muted">Nenhuma empresa cadastrada ainda. Clique em "Cadastrar empresa" para começar.</p>
        } @else {
          <ul class="pl__lista">
            @for (e of empresas(); track e.clienteId) {
              <li>
                <div class="pl__info">
                  <strong>{{ e.empresa || e.nome }}</strong>
                  <span class="dl-text-muted">
                    {{ e.cpfCnpj || 'Sem CNPJ' }}
                    @if (e.regimeTributario) { · {{ regime(e.regimeTributario) }} }
                    @if (e.tipoAtividade) { · {{ atividade(e.tipoAtividade) }} }
                  </span>
                </div>
                <span class="pl__selo" [class.pl__selo--ok]="e.parametrizada">{{ e.parametrizada ? 'Parametrizada' : 'Pendente' }}</span>
                <a mat-stroked-button [routerLink]="['/parametrizacao', e.clienteId]">
                  <mat-icon>tune</mat-icon> {{ e.parametrizada ? 'Editar' : 'Parametrizar' }}
                </a>
              </li>
            }
          </ul>
        }
      </mat-card>
    </div>
  `,
  styles: [`
    .pl { display: flex; flex-direction: column; gap: 16px; }
    .pl__header { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .pl__card { padding: 8px 20px; }
    .pl__erro { color: var(--dl-danger); font-size: 13px; }
    .pl__resumo { display: flex; align-items: center; gap: 12px; padding: 14px 18px; font-size: 14px; background: var(--dl-gold-light); border: 1px solid var(--dl-gold); }
    .pl__resumo mat-icon { color: var(--dl-gold-dark); }
    .pl__lista { list-style: none; margin: 0; padding: 0; }
    .pl__lista li { display: flex; align-items: center; gap: 12px; padding: 14px 0; border-bottom: 1px solid var(--dl-gray-200); }
    .pl__lista li:last-child { border-bottom: 0; }
    .pl__info { flex: 1; display: flex; flex-direction: column; font-size: 13px; }
    .pl__selo { font-size: 11px; font-weight: 600; padding: 3px 10px; border-radius: 99px; background: #fbeccb; color: #7a5a07; }
    .pl__selo--ok { background: #d8f0e2; color: #1d6b3e; }
  `],
})
export class ParametrizacaoListaComponent implements OnInit {
  private readonly service = inject(ParametrizacaoService);
  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);
  readonly empresas = signal<EmpresaParametrizacao[]>([]);
  readonly parametrizadas = computed(() => this.empresas().filter((e) => e.parametrizada).length);

  ngOnInit(): void {
    this.service.listar().subscribe({
      next: (l) => {
        this.empresas.set(l);
        this.carregando.set(false);
      },
      error: (e: Error) => {
        this.erro.set(e.message);
        this.carregando.set(false);
      },
    });
  }

  regime(v: string): string {
    return ROTULOS_REGIME[v] ?? v;
  }

  atividade(v: string): string {
    return ROTULOS_ATIVIDADE[v] ?? v;
  }
}
