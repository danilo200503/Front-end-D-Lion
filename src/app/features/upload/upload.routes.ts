import { Routes } from '@angular/router';

export const UPLOAD_ROUTES: Routes = [
  {
    path: 'conversor',
    loadComponent: () => import('./conversor-arquivos.component').then((m) => m.ConversorArquivosComponent),
    title: 'D-LION | Conversor de arquivos',
  },
  {
    path: 'csv',
    loadComponent: () => import('./csv-upload.component').then((m) => m.CsvUploadComponent),
    title: 'D-LION | Enviar CSV',
  },
  {
    path: '',
    loadComponent: () => import('./upload.component').then((m) => m.UploadComponent),
    title: 'D-LION | Upload de Documentos',
  },
];
