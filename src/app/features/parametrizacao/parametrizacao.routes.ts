import { Routes } from '@angular/router';

export const PARAMETRIZACAO_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./parametrizacao-lista.component').then((m) => m.ParametrizacaoListaComponent),
    title: 'D-LION | Parametrização',
  },
  {
    path: 'nova',
    loadComponent: () => import('./parametrizacao-form.component').then((m) => m.ParametrizacaoFormComponent),
    title: 'D-LION | Cadastrar empresa',
  },
  {
    path: ':clienteId',
    loadComponent: () => import('./parametrizacao-form.component').then((m) => m.ParametrizacaoFormComponent),
    title: 'D-LION | Parametrizar empresa',
  },
];
