import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: 'servicos', loadComponent: () => import('./catalog').then((m) => m.Catalog) },
];
