import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, catchError, throwError } from 'rxjs';
import { environment } from '@env/environment';
import { ApiResponse } from '../models/api-response.model';
import { Cliente } from '../models/cliente.model';
import { EmpresaParametrizacao, PerfilFiscal } from '../models/parametrizacao.model';

@Injectable({ providedIn: 'root' })
export class ParametrizacaoService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/parametrizacao`;

  listar(): Observable<EmpresaParametrizacao[]> {
    return this.http.get<ApiResponse<EmpresaParametrizacao[]>>(this.baseUrl).pipe(map((r) => r.data), catchError((e) => this.erro(e)));
  }

  obter(clienteId: string): Observable<{ cliente: Cliente; perfil: PerfilFiscal | null }> {
    return this.http
      .get<ApiResponse<{ cliente: Cliente; perfil: PerfilFiscal | null }>>(`${this.baseUrl}/cliente/${clienteId}`)
      .pipe(map((r) => r.data), catchError((e) => this.erro(e)));
  }

  salvar(clienteId: string, perfil: PerfilFiscal): Observable<PerfilFiscal> {
    return this.http.put<ApiResponse<PerfilFiscal>>(`${this.baseUrl}/cliente/${clienteId}`, perfil).pipe(map((r) => r.data), catchError((e) => this.erro(e)));
  }

  private erro(e: unknown) {
    const msg = (e as { error?: { message?: string | string[] } })?.error?.message;
    const texto = Array.isArray(msg) ? msg.join(' ') : msg;
    return throwError(() => new Error(texto ?? 'Não foi possível se comunicar com o servidor. Tente novamente em instantes.'));
  }
}
