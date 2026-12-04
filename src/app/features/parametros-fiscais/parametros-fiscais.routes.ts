import { Routes } from '@angular/router';

export const PARAMETROS_FISCAIS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./parametros-fiscais.component').then((m) => m.ParametrosFiscaisComponent),
    title: 'D-LION | Parâmetros fiscais',
  },
];
