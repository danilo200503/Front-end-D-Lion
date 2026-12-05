import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, catchError, throwError } from 'rxjs';
import { environment } from '@env/environment';
import { EmpresaAtivaService } from './empresa-ativa.service';
import { ApiResponse } from '../models/api-response.model';
import {
  RecebimentoAntecipado,
  RecebimentoAntecipadoPayload,
  StatusRecebimento,
} from '../models/recebimento-antecipado.model';

@Injectable({ providedIn: 'root' })
export class RecebimentosAntecipadosService {
  private readonly http = inject(HttpClient);
  private readonly empresaAtiva = inject(EmpresaAtivaService);
  private readonly baseUrl = `${environment.apiUrl}/recebimentos-antecipados`;

  listar(): Observable<RecebimentoAntecipado[]> {
    return this.http.get<ApiResponse<RecebimentoAntecipado[]>>(this.baseUrl).pipe(
      map((res) => this.empresaAtiva.filtrar(res.data, (r) => r.clienteId)),
      catchError((e) => this.tratarErro(e))
    );
  }

  criar(payload: RecebimentoAntecipadoPayload): Observable<RecebimentoAntecipado> {
    return this.http.post<ApiResponse<RecebimentoAntecipado>>(this.baseUrl, payload).pipe(
      map((res) => res.data),
      catchError((e) => this.tratarErro(e))
    );
  }

  atualizarStatus(id: string, status: StatusRecebimento): Observable<RecebimentoAntecipado> {
    return this.http.patch<ApiResponse<RecebimentoAntecipado>>(`${this.baseUrl}/${id}/status`, { status }).pipe(
      map((res) => res.data),
      catchError((e) => this.tratarErro(e))
    );
  }

  excluir(id: string): Observable<void> {
    return this.http.delete<ApiResponse<unknown>>(`${this.baseUrl}/${id}`).pipe(
      map(() => undefined),
      catchError((e) => this.tratarErro(e))
    );
  }

  private tratarErro(erro: unknown) {
    const mensagem =
      (erro as { error?: { message?: string } })?.error?.message ??
      'Não foi possível se comunicar com o servidor. Tente novamente em instantes.';
    return throwError(() => new Error(mensagem));
  }
}
