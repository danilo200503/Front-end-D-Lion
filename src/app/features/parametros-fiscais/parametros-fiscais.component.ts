import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ParametroFiscal, ParametrosFiscaisService } from '../../core/services/parametros-fiscais.service';

@Component({
  selector: 'dl-parametros-fiscais',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatIconModule, MatButtonModule, MatFormFieldModule, MatSelectModule, MatSnackBarModule],
  templateUrl: './parametros-fiscais.component.html',
  styleUrl: './parametros-fiscais.component.scss',
})
export class ParametrosFiscaisComponent implements OnInit {
  private readonly service = inject(ParametrosFiscaisService);
  private readonly snackBar = inject(MatSnackBar);

  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);
  readonly parametros = signal<ParametroFiscal[]>([]);
  readonly chaveSelecionada = signal<string>('');
  readonly versaoSelecionada = signal<ParametroFiscal | null>(null);

  readonly chaves = computed(() => [...new Set(this.parametros().map((p) => p.chave))].sort());
  readonly versoes = computed(() =>
    this.parametros()
      .filter((p) => p.chave === this.chaveSelecionada())
      .sort((a, b) => b.vigenciaInicio.localeCompare(a.vigenciaInicio))
  );
  readonly pendentes = computed(() => this.parametros().filter((p) => p.statusConferencia !== 'CONFERIDO').length);

  ngOnInit(): void {
    this.carregar();
  }

  private carregar(): void {
    this.carregando.set(true);
    this.service.listar().subscribe({
      next: (lista) => {
        this.parametros.set(lista);
        const primeira = this.chaves().find((c) => c.startsWith('SIMPLES_ANEXO')) ?? this.chaves()[0] ?? '';
        if (!this.chaveSelecionada()) this.chaveSelecionada.set(primeira);
        this.versaoSelecionada.set(this.versoes()[0] ?? null);
        this.carregando.set(false);
      },
      error: (e: Error) => {
        this.erro.set(e.message);
        this.carregando.set(false);
      },
    });
  }

  selecionarChave(chave: string): void {
    this.chaveSelecionada.set(chave);
    this.versaoSelecionada.set(this.versoes()[0] ?? null);
  }

  conferir(versao: ParametroFiscal): void {
    if (!versao.id) return;
    this.service.conferir(versao.id).subscribe({
      next: () => {
        this.snackBar.open('Versão marcada como conferida.', 'Fechar', { duration: 3000 });
        this.carregar();
      },
      error: (e: Error) => this.snackBar.open(`Erro: ${e.message}`, 'Fechar', { duration: 4000 }),
    });
  }

  rotulo(chave: string): string {
    const m = /^SIMPLES_ANEXO_(.+)$/.exec(chave);
    if (m) return `Simples Nacional — Anexo ${m[1]}`;
    if (chave === 'SIMPLES_FATOR_R') return 'Simples Nacional — Fator R';
    return chave;
  }

  moeda(v: number): string {
    return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
}
