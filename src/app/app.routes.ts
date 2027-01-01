import { Routes } from '@angular/router';
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'entrar' },
  { path: 'entrar', loadComponent: () => import('./auth-page').then((m) => m.AuthPage) },
  {
    path: 'acessos',
    canActivate: [
      async () => {
        try {
          return (await fetch('/api/groups')).ok;
        } catch {
          return false;
        }
      },
    ],
    loadComponent: () => import('./access-page').then((m) => m.AccessPage),
  },
  { path: 'empresa', loadComponent: () => import('./company').then((m) => m.CompanyPage) },
  { path: 'colaboradores', loadComponent: () => import('./employees').then((m) => m.Employees) },
  { path: 'servicos', loadComponent: () => import('./catalog').then((m) => m.Catalog) },
  { path: 'clientes', loadComponent: () => import('./clients').then((m) => m.Clients) },
  { path: 'agenda', loadComponent: () => import('./agenda').then((m) => m.Agenda) },
  { path: 'bloqueios', loadComponent: () => import('./blocks').then((m) => m.Blocks) },
  { path: 'agendar', loadComponent: () => import('./booking').then((m) => m.BookingPage) },
  { path: 'dashboard', loadComponent: () => import('./dashboard').then((m) => m.Dashboard) },
  { path: '**', redirectTo: 'entrar' },
];
