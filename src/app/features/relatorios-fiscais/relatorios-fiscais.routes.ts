import { Routes } from '@angular/router';

export const RELATORIOS_FISCAIS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./relatorios-fiscais.component').then((m) => m.RelatoriosFiscaisComponent),
    title: 'D-LION | Relatórios',
  },
  {
    path: ':id',
    loadComponent: () => import('./relatorio-detalhe.component').then((m) => m.RelatorioDetalheComponent),
    title: 'D-LION | Relatório',
  },
];
