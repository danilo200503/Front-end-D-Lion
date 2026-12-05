import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { FiscalService } from '../../core/services/fiscal.service';
import { FiscalDocument, FiscalDocumentStatus } from '../../core/models/fiscal-document.model';

@Component({
  selector: 'dl-upload',
  standalone: true,
  imports: [CommonModule, EmptyStateComponent, MatSnackBarModule],
  templateUrl: './upload.component.html',
  styleUrl: './upload.component.scss',
})
export class UploadComponent implements OnInit {
  private readonly fiscalService = inject(FiscalService);
  private readonly snackBar = inject(MatSnackBar);

  readonly isDragOver = signal(false);
  readonly enviando = signal(false);
  readonly carregando = signal(true);
  readonly erroCarregamento = signal<string | null>(null);

  get historico(): FiscalDocument[] {
    return this.fiscalService.documentos();
  }

  ngOnInit(): void {
    this.carregarHistorico();
  }

  private carregarHistorico(): void {
    this.carregando.set(true);
    this.fiscalService.buscarDocumentos().subscribe({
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

  /** Modelo de CSV (uma linha por item; notas são agrupadas pelo número/chave). */
  baixarModeloCsv(): void {
    const cabecalho = 'numero;serie;data_emissao;tipo;emitente;emitente_cnpj;uf_emitente;municipio;destinatario;destinatario_documento;uf_destinatario;item_descricao;item_codigo;ncm;cfop;cst;item_quantidade;item_valor;icms;pis;cofins;valor_total';
    const linhas = [
      '1042;1;12/11/2026;NFE;Empresa Exemplo Ltda;11222333000181;BA;Salvador;Cliente Exemplo;52998224725;SP;Caixa térmica 20L;001;39231090;6102;102;10;450,00;0;7,43;34,20;570,00',
      '1042;1;12/11/2026;NFE;Empresa Exemplo Ltda;11222333000181;BA;Salvador;Cliente Exemplo;52998224725;SP;Isopor 50x50;002;39211100;6102;102;4;120,00;0;1,98;9,12;570,00',
    ];
    const blob = new Blob(['\uFEFF' + [cabecalho, ...linhas].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelo-notas-fiscais.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  private enviarArquivos(files: File[]): void {
    const aceitos = files.filter((f) => /\.(xml|csv)$/i.test(f.name));

    if (aceitos.length === 0) {
      this.erroCarregamento.set('Apenas arquivos XML ou CSV são aceitos para envio.');
      return;
    }

    this.erroCarregamento.set(null);
    this.avisosCsv.set([]);
    this.enviando.set(true);

    aceitos.forEach((file) => {
      const ehCsv = file.name.toLowerCase().endsWith('.csv');
      const requisicao = ehCsv
        ? this.fiscalService.enviarCsv(file)
        : this.fiscalService.enviarXml(file);
      (requisicao as import('rxjs').Observable<unknown>).subscribe({
        next: (resposta) => {
          this.enviando.set(false);
          const documentos = (ehCsv ? (resposta as { documentos: unknown[] }).documentos : (resposta as unknown[])) as unknown[];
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
