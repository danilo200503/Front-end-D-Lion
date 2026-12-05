import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, catchError, throwError, tap } from 'rxjs';
import { environment } from '@env/environment';
import { EmpresaAtivaService } from './empresa-ativa.service';
import { ApiResponse } from '../models/api-response.model';
import { AnaliseCsv, FiscalDocument, FiscalAnalysisHistorico } from '../models/fiscal-document.model';

@Injectable({ providedIn: 'root' })
export class FiscalService {
  private readonly http = inject(HttpClient);
  private readonly empresaAtiva = inject(EmpresaAtivaService);
  private readonly baseUrl = `${environment.apiUrl}/fiscal`;

    readonly documentos = signal<FiscalDocument[]>([]);

    enviarXml(file: File, clienteId?: string): Observable<FiscalDocument[]> {
    const formData = new FormData();
    formData.append('arquivo', file, file.name);
    if (clienteId) formData.append('clienteId', clienteId);

    return this.http.post<ApiResponse<FiscalDocument[]>>(`${this.baseUrl}/upload-xml`, formData).pipe(
      map((res) => res.data),
      tap((documentos) => this.documentos.update((lista) => [...documentos, ...lista])),
      catchError((erro) => this.tratarErro(erro))
    );
  }

    /** Lê um CSV fora do padrão e devolve colunas, amostra e sugestão de mapeamento (não grava nada). */
    analisarCsv(file: File, linhaCabecalho?: number): Observable<AnaliseCsv> {
    const formData = new FormData();
    formData.append('arquivo', file, file.name);
    if (linhaCabecalho) formData.append('linhaCabecalho', String(linhaCabecalho));
    return this.http.post<ApiResponse<AnaliseCsv>>(`${this.baseUrl}/csv/analisar`, formData).pipe(
      map((res) => res.data),
      catchError((erro) => this.tratarErro(erro))
    );
  }

    enviarCsv(file: File, clienteId?: string, opcoes?: { mapeamento?: Record<string, string>; linhaCabecalho?: number }): Observable<{ documentos: FiscalDocument[]; avisos: string[] }> {
    const formData = new FormData();
    formData.append('arquivo', file, file.name);
    if (clienteId) formData.append('clienteId', clienteId);
    if (opcoes?.mapeamento) formData.append('mapeamento', JSON.stringify(opcoes.mapeamento));
    if (opcoes?.linhaCabecalho) formData.append('linhaCabecalho', String(opcoes.linhaCabecalho));

    return this.http.post<ApiResponse<{ documentos: FiscalDocument[]; avisos: string[] }>>(`${this.baseUrl}/upload-csv`, formData).pipe(
      map((res) => res.data),
      tap((r) => this.documentos.update((lista) => [...r.documentos, ...lista])),
      catchError((erro) => this.tratarErro(erro))
    );
  }

    /** Por padrão traz só os documentos da empresa ativa; `todas` ignora o filtro (uso restrito à tela de arquivos). */
    buscarDocumentos(opcoes: { todas?: boolean } = {}): Observable<FiscalDocument[]> {
    return this.http.get<ApiResponse<FiscalDocument[]>>(this.baseUrl).pipe(
      map((res) => (opcoes.todas ? res.data : this.empresaAtiva.filtrar(res.data, (d) => d.empresaIdentificada?.clienteId))),
      tap((lista) => this.documentos.set(lista)),
      catchError((erro) => this.tratarErro(erro))
    );
  }

    excluirDocumento(id: string): Observable<void> {
    return this.http.delete<ApiResponse<unknown>>(`${this.baseUrl}/${id}`).pipe(
      map(() => undefined),
      tap(() => this.documentos.update((l) => l.filter((d) => d.id !== id))),
      catchError((erro) => this.tratarErro(erro))
    );
  }

    buscarDocumentoPorId(id: string): Observable<FiscalDocument> {
    return this.http.get<ApiResponse<FiscalDocument>>(`${this.baseUrl}/${id}`).pipe(
      map((res) => res.data),
      catchError((erro) => this.tratarErro(erro))
    );
  }

    buscarHistoricoAnalises(): Observable<FiscalAnalysisHistorico[]> {
    return this.http.get<ApiResponse<FiscalAnalysisHistorico[]>>(`${this.baseUrl}/historico/analises`).pipe(
      map((res) => this.empresaAtiva.filtrar(res.data, (h) => h.document?.empresaIdentificada?.clienteId)),
      catchError((erro) => this.tratarErro(erro))
    );
  }

    private tratarErro(erro: unknown) {
    const mensagem =
      (erro as { error?: ApiResponse<unknown> & { message?: string } })?.error?.message ??
      'Não foi possível se comunicar com o servidor. Tente novamente em instantes.';
    return throwError(() => new Error(mensagem));
  }
}
