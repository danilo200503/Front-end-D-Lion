import { Routes } from '@angular/router';

export const CLIENTES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./clientes.component').then((m) => m.ClientesComponent),
    title: 'D-LION | Clientes',
  },
  { path: 'novo', loadComponent: () => import('./pages/cliente-form-page.component').then((m) => m.ClienteFormPageComponent), title: 'D-LION | Novo cliente' },
  { path: ':id/editar', loadComponent: () => import('./pages/cliente-form-page.component').then((m) => m.ClienteFormPageComponent), title: 'D-LION | Editar cliente' },
];
