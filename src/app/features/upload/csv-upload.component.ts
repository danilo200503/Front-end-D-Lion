import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { EmpresaChipComponent } from '../../shared/components/empresa-chip/empresa-chip.component';
import { FiscalService } from '../../core/services/fiscal.service';
import { ClientesService } from '../../core/services/clientes.service';
import { Cliente } from '../../core/models/cliente.model';
import { FiscalDocument } from '../../core/models/fiscal-document.model';

interface ResultadoArquivo {
  arquivo: string;
  documentos: FiscalDocument[];
  avisos: string[];
  erro?: string;
}

/** Ferramenta dedicada para enviar CSV de notas fiscais. */
@Component({
  selector: 'dl-csv-upload',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatCardModule, MatIconModule, MatButtonModule, MatFormFieldModule, MatSelectModule, EmpresaChipComponent],
  templateUrl: './csv-upload.component.html',
  styleUrl: './csv-upload.component.scss',
})
export class CsvUploadComponent implements OnInit {
  private readonly fiscal = inject(FiscalService);
  private readonly clientesService = inject(ClientesService);

  readonly clientes = signal<Cliente[]>([]);
  readonly clienteId = signal('');
  readonly arrastando = signal(false);
  readonly enviando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly resultados = signal<ResultadoArquivo[]>([]);

  readonly totalNotas = computed(() => this.resultados().reduce((t, r) => t + r.documentos.length, 0));
  readonly totalAvisos = computed(() => this.resultados().reduce((t, r) => t + r.avisos.length, 0));
  readonly porEmpresa = computed(() => {
    const m = new Map<string, { nome: string; qtd: number; valor: number; identificada: boolean }>();
    for (const r of this.resultados()) {
      for (const d of r.documentos) {
        const nome = d.empresaIdentificada?.nome ?? d.sugestaoCadastro?.nome ?? 'Empresa não identificada';
        const x = m.get(nome) ?? { nome, qtd: 0, valor: 0, identificada: !!d.empresaIdentificada };
        x.qtd++;
        x.valor += d.valorTotal ?? 0;
        m.set(nome, x);
      }
    }
    return [...m.values()];
  });

  readonly colunas = [
    { nome: 'numero', obrig: true, desc: 'Número da nota (agrupa as linhas de uma mesma nota)' },
    { nome: 'data_emissao', obrig: true, desc: 'dd/mm/aaaa ou aaaa-mm-dd' },
    { nome: 'emitente_cnpj', obrig: true, desc: 'CNPJ de quem emitiu — usado para identificar a empresa' },
    { nome: 'emitente', obrig: false, desc: 'Razão social do emitente' },
    { nome: 'destinatario / destinatario_documento', obrig: false, desc: 'Nome e CNPJ/CPF do destinatário' },
    { nome: 'serie, tipo, uf_emitente, municipio', obrig: false, desc: 'Série, NFE/NFCE/NFSE, UF e município' },
    { nome: 'item_descricao, ncm, cfop, cst', obrig: false, desc: 'Dados do item (uma linha por item)' },
    { nome: 'item_quantidade, item_valor', obrig: false, desc: 'Quantidade e valor do item (vírgula decimal aceita)' },
    { nome: 'icms, pis, cofins, valor_total', obrig: false, desc: 'Impostos e total da nota' },
  ];

  ngOnInit(): void {
    this.clientesService.listar().subscribe({ next: (l) => this.clientes.set(l) });
  }

  onDrop(ev: DragEvent): void {
    ev.preventDefault();
    this.arrastando.set(false);
    if (ev.dataTransfer?.files?.length) this.enviar(Array.from(ev.dataTransfer.files));
  }

  onSelecionar(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    if (input.files?.length) this.enviar(Array.from(input.files));
    input.value = '';
  }

  limpar(): void {
    this.resultados.set([]);
    this.erro.set(null);
  }

  private enviar(files: File[]): void {
    const csvs = files.filter((f) => /\.(csv|txt)$/i.test(f.name));
    if (!csvs.length) {
      this.erro.set('Envie arquivos .csv (ou .txt separado por ; ou ,).');
      return;
    }
    this.erro.set(null);
    this.enviando.set(true);
    let pendentes = csvs.length;
    const fim = () => {
      if (--pendentes === 0) this.enviando.set(false);
    };
    csvs.forEach((file) =>
      this.fiscal.enviarCsv(file, this.clienteId() || undefined).subscribe({
        next: (r) => {
          this.resultados.update((l) => [{ arquivo: file.name, documentos: r.documentos, avisos: r.avisos }, ...l]);
          fim();
        },
        error: (e: Error) => {
          this.resultados.update((l) => [{ arquivo: file.name, documentos: [], avisos: [], erro: e.message }, ...l]);
          fim();
        },
      }),
    );
  }

  baixarModelo(): void {
    const cab = 'numero;serie;data_emissao;tipo;emitente;emitente_cnpj;uf_emitente;municipio;destinatario;destinatario_documento;uf_destinatario;item_descricao;item_codigo;ncm;cfop;cst;item_quantidade;item_valor;icms;pis;cofins;valor_total';
    const linhas = [
      '1042;1;12/11/2026;NFE;Empresa Exemplo Ltda;11222333000181;BA;Salvador;Cliente Exemplo;52998224725;SP;Caixa térmica 20L;001;39231090;6102;102;10;450,00;0;7,43;34,20;570,00',
      '1042;1;12/11/2026;NFE;Empresa Exemplo Ltda;11222333000181;BA;Salvador;Cliente Exemplo;52998224725;SP;Isopor 50x50;002;39211100;6102;102;4;120,00;0;1,98;9,12;570,00',
    ];
    const blob = new Blob(['﻿' + [cab, ...linhas].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelo-notas-fiscais.csv';
    a.click();
    URL.revokeObjectURL(url);
  }
}
