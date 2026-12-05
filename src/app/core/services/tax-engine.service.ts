import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '@env/environment';
import { ApiResponse } from '../models/api-response.model';
import { ApuracaoConsumo, RegistrarDocumentoPayload } from '../models/tax-engine.model';

@Injectable({ providedIn: 'root' })
export class TaxEngineService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/tax-engine`;

  apuracao(clienteId: string, competencia: string, regime: string): Observable<ApuracaoConsumo> {
    const params = new HttpParams().set('clienteId', clienteId).set('competencia', competencia).set('regime', regime);
    return this.http.get<ApiResponse<ApuracaoConsumo>>(`${this.baseUrl}/apuracao`, { params }).pipe(
      map((r) => r.data),
      catchError((e) => this.erro(e)),
    );
  }

  registrarDocumento(payload: RegistrarDocumentoPayload): Observable<unknown> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/documentos/calcular`, payload).pipe(
      map((r) => r.data),
      catchError((e) => this.erro(e)),
    );
  }

  private erro(erro: unknown) {
    const body = (erro as { error?: { message?: string | string[] } })?.error?.message;
    const msg = Array.isArray(body) ? body.join(' ') : body;
    return throwError(() => new Error(msg ?? 'Não foi possível se comunicar com o servidor. Tente novamente em instantes.'));
  }
}
