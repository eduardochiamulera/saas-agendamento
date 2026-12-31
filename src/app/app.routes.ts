import { Routes } from '@angular/router';
export const routes: Routes = [
  { path: 'entrar', loadComponent: () => import('./auth-page').then((m) => m.AuthPage) },
  { path: 'clientes', loadComponent: () => import('./clients').then((m) => m.Clients) },
];
