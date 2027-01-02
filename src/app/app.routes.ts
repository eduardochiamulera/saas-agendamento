import { Routes } from '@angular/router';
import { AccessError, requireSession } from './private-session';

const privateRoutes: Routes = [
  {
    path: 'acessos',
    data: { admin: true, title: 'Horário · Grupos e usuários' },
    loadComponent: () => import('./access-page').then((m) => m.AccessPage),
  },
  {
    path: 'empresa',
    data: { title: 'Horário · Empresa' },
    loadComponent: () => import('./company').then((m) => m.CompanyPage),
  },
  {
    path: 'colaboradores',
    data: { title: 'Horário · Colaboradores' },
    loadComponent: () => import('./employees').then((m) => m.Employees),
  },
  {
    path: 'servicos',
    data: { title: 'Horário · Serviços' },
    loadComponent: () => import('./catalog').then((m) => m.Catalog),
  },
  {
    path: 'clientes',
    data: { title: 'Horário · Clientes' },
    loadComponent: () => import('./clients').then((m) => m.Clients),
  },
  {
    path: 'agenda',
    data: { title: 'Horário · Agenda' },
    loadComponent: () => import('./agenda').then((m) => m.Agenda),
  },
  {
    path: 'bloqueios',
    data: { title: 'Horário · Bloqueios' },
    loadComponent: () => import('./blocks').then((m) => m.Blocks),
  },
  {
    path: 'agendar',
    data: { title: 'Horário · Agendar' },
    loadComponent: () => import('./booking').then((m) => m.BookingPage),
  },
  {
    path: 'dashboard',
    data: { title: 'Horário · Dashboard' },
    loadComponent: () => import('./dashboard').then((m) => m.Dashboard),
  },
];

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'entrar' },
  {
    path: 'entrar',
    data: { title: 'Horário · Entrar' },
    loadComponent: () => import('./auth-page').then((m) => m.AuthPage),
  },
  { path: 'sem-permissao', data: { title: 'Horário · Acesso negado' }, component: AccessError },
  {
    path: 'indisponivel',
    data: { title: 'Horário · Serviço indisponível' },
    component: AccessError,
  },
  ...privateRoutes.map((route) => ({
    ...route,
    canActivate: [requireSession],
    runGuardsAndResolvers: 'always' as const,
  })),
  { path: '**', redirectTo: 'entrar' },
];
