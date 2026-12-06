import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, catchError, throwError } from 'rxjs';
import { environment } from '@env/environment';
import { ApiResponse } from '../models/api-response.model';

export interface ParametroFiscal {
  id: string | null;
  chave: string;
  vigenciaInicio: string;
  vigenciaFim: string | null;
  dados: {
    faixas?: { ate: number; aliquotaNominal: number; parcelaDeduzir: number }[];
    limiteAnual?: number;
    limiar?: number;
    [outro: string]: unknown;
  };
  fonte: string;
  statusConferencia: 'PENDENTE' | 'CONFERIDO';
  conferidoPor?: string | null;
  conferidoEm?: string | null;
  origem?: 'BANCO' | 'PADRAO_DO_CODIGO';
}

@Injectable({ providedIn: 'root' })
export class ParametrosFiscaisService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/parametros-fiscais`;

  listar(): Observable<ParametroFiscal[]> {
    return this.http.get<ApiResponse<ParametroFiscal[]>>(this.baseUrl).pipe(
      map((res) => res.data),
      catchError((e) => throwError(() => new Error(e?.error?.message ?? 'Não foi possível carregar os parâmetros.')))
    );
  }

  conferir(id: string): Observable<ParametroFiscal> {
    return this.http.post<ApiResponse<ParametroFiscal>>(`${this.baseUrl}/${id}/conferir`, {}).pipe(
      map((res) => res.data),
      catchError((e) => throwError(() => new Error(e?.error?.message ?? 'Não foi possível marcar como conferido.')))
    );
  }
}
