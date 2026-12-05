import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, catchError, throwError } from 'rxjs';
import { environment } from '@env/environment';
import { ApiResponse } from '../models/api-response.model';
import { EmissorConfig, NotaRascunho, NotaRascunhoPayload } from '../models/pre-emissao.model';

@Injectable({ providedIn: 'root' })
export class PreEmissaoService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/pre-emissao`;

  obterEmissor(): Observable<EmissorConfig | null> {
    return this.http.get<ApiResponse<EmissorConfig | null>>(`${this.baseUrl}/emissor`).pipe(map((r) => r.data), catchError((e) => this.erro(e)));
  }

  salvarEmissor(dados: EmissorConfig): Observable<EmissorConfig> {
    return this.http.put<ApiResponse<EmissorConfig>>(`${this.baseUrl}/emissor`, dados).pipe(map((r) => r.data), catchError((e) => this.erro(e)));
  }

  listar(): Observable<NotaRascunho[]> {
    return this.http.get<ApiResponse<NotaRascunho[]>>(`${this.baseUrl}/rascunhos`).pipe(map((r) => r.data), catchError((e) => this.erro(e)));
  }

  criar(p: NotaRascunhoPayload): Observable<NotaRascunho> {
    return this.http.post<ApiResponse<NotaRascunho>>(`${this.baseUrl}/rascunhos`, p).pipe(map((r) => r.data), catchError((e) => this.erro(e)));
  }

  atualizar(id: string, p: NotaRascunhoPayload): Observable<NotaRascunho> {
    return this.http.put<ApiResponse<NotaRascunho>>(`${this.baseUrl}/rascunhos/${id}`, p).pipe(map((r) => r.data), catchError((e) => this.erro(e)));
  }

  validar(id: string): Observable<NotaRascunho> {
    return this.http.post<ApiResponse<NotaRascunho>>(`${this.baseUrl}/rascunhos/${id}/validar`, {}).pipe(map((r) => r.data), catchError((e) => this.erro(e)));
  }

  analisarIA(id: string): Observable<NotaRascunho> {
    return this.http.post<ApiResponse<NotaRascunho>>(`${this.baseUrl}/rascunhos/${id}/analise-ia`, {}).pipe(map((r) => r.data), catchError((e) => this.erro(e)));
  }

  excluir(id: string): Observable<void> {
    return this.http.delete<ApiResponse<unknown>>(`${this.baseUrl}/rascunhos/${id}`).pipe(map(() => undefined), catchError((e) => this.erro(e)));
  }

  private erro(e: unknown) {
    const msg = (e as { error?: { message?: string | string[] } })?.error?.message;
    const texto = Array.isArray(msg) ? msg.join(' ') : msg;
    return throwError(() => new Error(texto ?? 'Não foi possível se comunicar com o servidor. Tente novamente em instantes.'));
  }
}
