import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: 'colaboradores', loadComponent: () => import('./employees').then((m) => m.Employees) },
];
