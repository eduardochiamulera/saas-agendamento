import { Routes } from '@angular/router';
export const routes: Routes = [
  { path: 'entrar', loadComponent: () => import('./auth-page').then((m) => m.AuthPage) },
  { path: 'servicos', loadComponent: () => import('./catalog').then((m) => m.Catalog) },
];
