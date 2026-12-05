import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { EmpresaChipComponent } from '../../shared/components/empresa-chip/empresa-chip.component';
import { EmpresaAtivaService } from '../../core/services/empresa-ativa.service';
import { FiscalService } from '../../core/services/fiscal.service';
import { AnaliseCsv, FiscalDocument } from '../../core/models/fiscal-document.model';

interface ModeloMapeamento { nome: string; mapeamento: Record<string, string>; linhaCabecalho: number }
const CHAVE_MODELOS = 'dlion_modelos_mapeamento_csv';

/**
 * Conversor de arquivos: lê um CSV fora do padrão, deixa o usuário indicar qual coluna é cada campo
 * e importa as notas. Os mapeamentos podem ser salvos e reaproveitados. Não usa IA.
 */
@Component({
  selector: 'dl-conversor-arquivos',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatCardModule, MatIconModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatDialogModule, MatSnackBarModule, EmpresaChipComponent],
  templateUrl: './conversor-arquivos.component.html',
  styleUrl: './conversor-arquivos.component.scss',
})
export class ConversorArquivosComponent {
  private readonly fiscal = inject(FiscalService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  readonly empresaAtiva = inject(EmpresaAtivaService);

  readonly arquivo = signal<File | null>(null);
  readonly analise = signal<AnaliseCsv | null>(null);
  readonly mapeamento = signal<Record<string, string>>({});
  readonly linhaCabecalho = signal(1);
  readonly analisando = signal(false);
  readonly importando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly resultado = signal<{ documentos: FiscalDocument[]; avisos: string[] } | null>(null);
  readonly arrastando = signal(false);
  readonly modelos = signal<ModeloMapeamento[]>(this.lerModelos());
  nomeModelo = '';

  readonly grupos = computed(() => {
    const campos = this.analise()?.campos ?? [];
    const mapa = new Map<string, typeof campos>();
    for (const c of campos) mapa.set(c.grupo, [...(mapa.get(c.grupo) ?? []), c]);
    return [...mapa.entries()].map(([nome, itens]) => ({ nome, itens }));
  });
  readonly faltaObrigatorio = computed(() => !this.mapeamento()['numero'] && !this.mapeamento()['chave']);
  readonly colunasDuplicadas = computed(() => {
    const usadas = Object.values(this.mapeamento()).filter(Boolean);
    return usadas.filter((c, i) => usadas.indexOf(c) !== i);
  });

  onDrop(ev: DragEvent): void {
    ev.preventDefault();
    this.arrastando.set(false);
    const f = ev.dataTransfer?.files?.[0];
    if (f) this.escolher(f);
  }

  onSelecionar(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0];
    if (f) this.escolher(f);
    input.value = '';
  }

  private escolher(file: File): void {
    if (!this.empresaAtiva.ativaId()) {
      this.erro.set('Selecione a empresa ativa (no topo da tela) antes de converter arquivos.');
      return;
    }
    if (!/\.(csv|txt)$/i.test(file.name)) {
      this.erro.set('Por enquanto o conversor lê arquivos .csv ou .txt (separados por ; , ou tabulação).');
      return;
    }
    this.arquivo.set(file);
    this.resultado.set(null);
    this.analisar();
  }

  analisar(): void {
    const f = this.arquivo();
    if (!f) return;
    this.analisando.set(true);
    this.erro.set(null);
    const linha = this.analise() ? this.linhaCabecalho() : undefined;
    this.fiscal.analisarCsv(f, linha).subscribe({
      next: (a) => {
        this.analise.set(a);
        this.linhaCabecalho.set(a.linhaCabecalho);
        this.mapeamento.set({ ...a.sugestao });
        this.analisando.set(false);
      },
      error: (e: Error) => {
        this.analise.set(null);
        this.erro.set(e.message);
        this.analisando.set(false);
      },
    });
  }

  definir(campo: string, coluna: string): void {
    this.mapeamento.update((m) => {
      const novo = { ...m };
      if (coluna) novo[campo] = coluna;
      else delete novo[campo];
      return novo;
    });
  }

  usadaPorOutro(campo: string, coluna: string): boolean {
    return Object.entries(this.mapeamento()).some(([c, v]) => c !== campo && v === coluna);
  }

  // ---- modelos salvos (neste navegador) ----
  salvarModelo(): void {
    const nome = this.nomeModelo.trim();
    if (!nome) return;
    const lista = [...this.modelos().filter((m) => m.nome !== nome), { nome, mapeamento: { ...this.mapeamento() }, linhaCabecalho: this.linhaCabecalho() }];
    this.gravarModelos(lista);
    this.nomeModelo = '';
    this.snackBar.open('Modelo de mapeamento salvo neste navegador.', 'Fechar', { duration: 3000 });
  }

  aplicarModelo(nome: string): void {
    const m = this.modelos().find((x) => x.nome === nome);
    const a = this.analise();
    if (!m || !a) return;
    // Só aplica as colunas que existem neste arquivo.
    const aplicado = Object.fromEntries(Object.entries(m.mapeamento).filter(([, col]) => a.colunas.includes(col)));
    this.mapeamento.set(aplicado);
    this.snackBar.open(`Modelo "${nome}" aplicado.`, 'Fechar', { duration: 2500 });
  }

  excluirModelo(nome: string): void {
    this.gravarModelos(this.modelos().filter((m) => m.nome !== nome));
  }

  private lerModelos(): ModeloMapeamento[] {
    try {
      const v = JSON.parse(localStorage.getItem(CHAVE_MODELOS) ?? '[]');
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }

  private gravarModelos(lista: ModeloMapeamento[]): void {
    this.modelos.set(lista);
    try {
      localStorage.setItem(CHAVE_MODELOS, JSON.stringify(lista));
    } catch {
      /* sem armazenamento: o modelo vale só até recarregar */
    }
  }

  // ---- importação ----
  importar(): void {
    const f = this.arquivo();
    const a = this.analise();
    if (!f || !a || this.faltaObrigatorio()) return;
    this.dialog.open(ConfirmDialogComponent, {
      data: {
        titulo: 'Importar notas do arquivo',
        mensagem: `Importar ${a.totalLinhas} linha(s) de "${f.name}" para a empresa "${this.empresaAtiva.nomeAtiva()}", usando as colunas escolhidas? As notas aparecerão em Documentos fiscais.`,
        textoConfirmar: 'Importar',
      },
    }).afterClosed().subscribe((ok: boolean | undefined) => {
      if (!ok) return;
      this.importando.set(true);
      this.erro.set(null);
      this.fiscal.enviarCsv(f, this.empresaAtiva.ativaId(), { mapeamento: this.mapeamento(), linhaCabecalho: this.linhaCabecalho() }).subscribe({
        next: (r) => {
          this.resultado.set(r);
          this.importando.set(false);
          this.snackBar.open(`${r.documentos.length} nota(s) importada(s).`, 'Fechar', { duration: 3500 });
        },
        error: (e: Error) => {
          this.erro.set(e.message);
          this.importando.set(false);
        },
      });
    });
  }

  recomecar(): void {
    this.arquivo.set(null);
    this.analise.set(null);
    this.mapeamento.set({});
    this.resultado.set(null);
    this.erro.set(null);
  }
}
