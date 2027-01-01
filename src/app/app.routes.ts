import { Routes } from '@angular/router';
import { AccessError, requireSession } from './private-session';

const privateRoutes: Routes = [
  {
    path: 'acessos',
    data: { admin: true },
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
];

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'entrar' },
  { path: 'entrar', loadComponent: () => import('./auth-page').then((m) => m.AuthPage) },
  { path: 'sem-permissao', component: AccessError },
  { path: 'indisponivel', component: AccessError },
  ...privateRoutes.map((route) => ({
    ...route,
    canActivate: [requireSession],
    runGuardsAndResolvers: 'always' as const,
  })),
  { path: '**', redirectTo: 'entrar' },
];
