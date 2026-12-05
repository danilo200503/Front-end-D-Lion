import { Routes } from '@angular/router';

export const LANCAMENTOS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./lancamentos.component').then((m) => m.LancamentosComponent),
    title: 'D-LION | Lançamentos Fiscais',
  },
  { path: 'novo', loadComponent: () => import('./pages/lancamento-form-page.component').then((m) => m.LancamentoFormPageComponent), title: 'D-LION | Novo lançamento' },
];
