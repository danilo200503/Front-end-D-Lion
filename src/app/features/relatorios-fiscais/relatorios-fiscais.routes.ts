import { Routes } from '@angular/router';

export const RELATORIOS_FISCAIS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./relatorios-fiscais.component').then((m) => m.RelatoriosFiscaisComponent),
    title: 'D-LION | Relatórios fiscais',
  },
];
