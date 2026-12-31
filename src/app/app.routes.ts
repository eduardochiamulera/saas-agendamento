import { Routes } from '@angular/router';
export const routes: Routes = [
  { path: 'entrar', loadComponent: () => import('./auth-page').then((m) => m.AuthPage) },
  { path: 'colaboradores', loadComponent: () => import('./employees').then((m) => m.Employees) },
];
