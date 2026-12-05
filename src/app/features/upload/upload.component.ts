import { Component, OnInit, signal, inject } from '@angular/core';
import { ConfirmacaoService } from '../../shared/components/confirm-dialog/confirmacao.service';
import { CommonModule } from '@angular/common';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { EmpresaAtivaService } from '../../core/services/empresa-ativa.service';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { EmpresaChipComponent } from '../../shared/components/empresa-chip/empresa-chip.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { FiscalService } from '../../core/services/fiscal.service';
import { FiscalDocument, FiscalDocumentStatus } from '../../core/models/fiscal-document.model';

@Component({
  selector: 'dl-upload',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, MatSelectModule, MatFormFieldModule, EmpresaChipComponent, EmptyStateComponent, MatSnackBarModule, MatDialogModule],
  templateUrl: './upload.component.html',
  styleUrl: './upload.component.scss',
})
export class UploadComponent implements OnInit {
  private readonly fiscalService = inject(FiscalService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly dialog = inject(MatDialog);
  readonly empresaAtiva = inject(EmpresaAtivaService);

  /** Lista: 'ativa' (padrão), 'sem' (sem empresa identificada) ou 'todas'. */
  readonly filtroEmpresa = signal<'ativa' | 'sem' | 'todas'>('ativa');
  readonly ultimoEnvio = signal<FiscalDocument[]>([]);

  readonly isDragOver = signal(false);
  readonly enviando = signal(false);
  readonly carregando = signal(true);
  readonly erroCarregamento = signal<string | null>(null);

  get historico(): FiscalDocument[] {
    const f = this.filtroEmpresa();
    const todos = this.fiscalService.documentos();
    if (f === 'todas') return todos;
    if (f === 'sem') return todos.filter((d) => !d.empresaIdentificada);
    return todos.filter((d) => d.empresaIdentificada?.clienteId === this.empresaAtiva.ativaId());
  }

  /** Resumo do último envio agrupado por empresa. */
  get resumoUltimoEnvio(): { nome: string; qtd: number; identificada: boolean }[] {
    const mapa = new Map<string, { nome: string; qtd: number; identificada: boolean }>();
    for (const d of this.ultimoEnvio()) {
      const nome = d.empresaIdentificada?.nome ?? d.sugestaoCadastro?.nome ?? 'Empresa não identificada';
      const m = mapa.get(nome) ?? { nome, qtd: 0, identificada: !!d.empresaIdentificada };
      m.qtd++;
      mapa.set(nome, m);
    }
    return [...mapa.values()];
  }

  ngOnInit(): void {
    this.carregarHistorico();
  }

  private carregarHistorico(): void {
    this.carregando.set(true);
    this.fiscalService.buscarDocumentos({ todas: true }).subscribe({
      next: () => this.carregando.set(false),
      error: (erro: Error) => {
        this.erroCarregamento.set(erro.message);
        this.carregando.set(false);
      },
    });
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver.set(true);
  }

  onDragLeave(): void {
    this.isDragOver.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver.set(false);
    const files = event.dataTransfer?.files;
    if (files?.length) {
      this.enviarArquivos(Array.from(files));
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files?.length) {
      this.enviarArquivos(Array.from(input.files));
      input.value = '';
    }
  }

  readonly avisosCsv = signal<string[]>([]);

  excluir(doc: FiscalDocument): void {
    this.dialog.open(ConfirmDialogComponent, {
      data: {
        titulo: 'Excluir arquivo enviado',
        mensagem: `Excluir "${doc.nomeArquivo}"? As análises deste documento serão removidas; lançamentos já feitos continuam, sem o vínculo com o arquivo. Esta ação não pode ser desfeita.`,
        textoConfirmar: 'Excluir',
        destrutivo: true,
      },
    }).afterClosed().subscribe((ok: boolean | undefined) => {
      if (!ok) return;
      this.fiscalService.excluirDocumento(doc.id).subscribe({
        next: () => this.snackBar.open('Arquivo excluído.', 'Fechar', { duration: 3000 }),
        error: (e: Error) => this.snackBar.open(`Erro ao excluir: ${e.message}`, 'Fechar', { duration: 4000 }),
      });
    });
  }

  private enviarArquivos(files: File[]): void {
    const aceitos = files.filter((f) => /\.(xml|csv)$/i.test(f.name));
    if (!this.empresaAtiva.ativaId() || aceitos.length === 0) {
      this.enviarArquivosConfirmado(files); // só mostra o erro adequado
      return;
    }
    this.confirmacao.confirmar({
      titulo: 'Enviar arquivos',
      mensagem: `Enviar ${aceitos.length} arquivo(s) (${aceitos.map((a) => a.name).join(', ')}) para a empresa "${this.empresaAtiva.nomeAtiva()}"?`,
      textoConfirmar: 'Enviar',
    }).subscribe((ok) => { if (ok) this.enviarArquivosConfirmado(files); });
  }

  private enviarArquivosConfirmado(files: File[]): void {
    const clienteId = this.empresaAtiva.ativaId();
    if (!clienteId) {
      this.erroCarregamento.set('Selecione a empresa ativa (no topo da tela) antes de enviar arquivos.');
      return;
    }
    const aceitos = files.filter((f) => /\.(xml|csv)$/i.test(f.name));

    if (aceitos.length === 0) {
      this.erroCarregamento.set('Apenas arquivos XML ou CSV são aceitos para envio.');
      return;
    }

    this.erroCarregamento.set(null);
    this.avisosCsv.set([]);
    this.ultimoEnvio.set([]);
    this.enviando.set(true);

    aceitos.forEach((file) => {
      const ehCsv = file.name.toLowerCase().endsWith('.csv');
      const requisicao = ehCsv
        ? this.fiscalService.enviarCsv(file, clienteId)
        : this.fiscalService.enviarXml(file, clienteId);
      (requisicao as import('rxjs').Observable<unknown>).subscribe({
        next: (resposta) => {
          this.enviando.set(false);
          const documentos = (ehCsv ? (resposta as { documentos: unknown[] }).documentos : (resposta as unknown[])) as unknown[];
          this.ultimoEnvio.update((u) => [...u, ...(documentos as FiscalDocument[])]);
          if (ehCsv) this.avisosCsv.update((a) => [...a, ...((resposta as { avisos: string[] }).avisos ?? [])]);
          const mensagem =
            documentos.length > 1
              ? `${documentos.length} notas encontradas em "${file.name}" e processadas com sucesso.`
              : 'Upload realizado.';
          this.snackBar.open(mensagem, 'Fechar', { duration: 4000 });
        },
        error: (erro: Error) => {
          this.erroCarregamento.set(erro.message);
          this.enviando.set(false);
          this.snackBar.open(`Erro ao enviar: ${erro.message}`, 'Fechar', { duration: 5000 });
        },
      });
    });
  }

  statusLabel(status: FiscalDocumentStatus): string {
    return { PROCESSANDO: 'Processando', CONCLUIDO: 'Concluído', ERRO: 'Erro' }[status] ?? status;
  }
}
