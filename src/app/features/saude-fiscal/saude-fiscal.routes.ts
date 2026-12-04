import { Routes } from '@angular/router';

export const SAUDE_FISCAL_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./saude-fiscal.component').then((m) => m.SaudeFiscalComponent),
    title: 'D-LION | Saúde Fiscal',
  },
];
