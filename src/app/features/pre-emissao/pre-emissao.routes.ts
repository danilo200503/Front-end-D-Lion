import { Routes } from '@angular/router';

export const PRE_EMISSAO_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pre-emissao.component').then((m) => m.PreEmissaoComponent),
    title: 'D-LION | Pré-emissão de notas',
  },
];
