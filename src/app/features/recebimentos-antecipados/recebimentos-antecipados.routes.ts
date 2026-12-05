import { Routes } from '@angular/router';

export const RECEBIMENTOS_ANTECIPADOS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./recebimentos-antecipados.component').then((m) => m.RecebimentosAntecipadosComponent),
    title: 'D-LION | Recebimentos antecipados',
  },
  { path: 'novo', loadComponent: () => import('./pages/recebimento-form-page.component').then((m) => m.RecebimentoFormPageComponent), title: 'D-LION | Novo recebimento' },
];
