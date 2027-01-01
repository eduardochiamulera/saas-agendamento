import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';
import { routes } from './app.routes';
import { AuthPage } from './auth-page';
import { Employees } from './employees';

beforeEach(() => {
  TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
});
afterEach(() => vi.restoreAllMocks());

it.each([
  'empresa',
  'acessos',
  'colaboradores',
  'servicos',
  'clientes',
  'agenda',
  'bloqueios',
  'agendar',
  'dashboard',
])('redireciona /%s sem consultar dados privados', async (path) => {
  const spy = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => new Response(null, { status: 401 }));
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl('/' + path, AuthPage);
  expect(TestBed.inject(Router).url).toBe('/entrar');
  expect(spy.mock.calls.map(([url]) => url)).toEqual(['/api/auth', '/api/auth']);
});

it.each([403, 503, 0])('distingue falhas de sessão (%i) sem loop', async (status) => {
  const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    if (!status) throw new TypeError();
    return new Response(null, { status });
  });
  const harness = await RouterTestingHarness.create('/empresa');
  expect(harness.routeNativeElement?.textContent).toContain(
    status === 403 ? 'Acesso negado' : 'Serviço indisponível',
  );
  expect(spy).toHaveBeenCalledTimes(1);
});

it('não carrega grupos ou usuários sem permissão administrativa', async () => {
  const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ admin: false }));
  await RouterTestingHarness.create('/acessos');
  expect(TestBed.inject(Router).url).toBe('/sem-permissao');
  expect(spy).toHaveBeenCalledTimes(1);
});

it('substitui a tela ao expirar a sessão já validada', async () => {
  const spy = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ admin: false }))
    .mockResolvedValueOnce(Response.json({ employees: [], hours: [] }))
    .mockImplementation(async () => new Response(null, { status: 401 }));
  const harness = await RouterTestingHarness.create();
  const page = await harness.navigateByUrl('/colaboradores', Employees);
  await vi.waitFor(() => expect(page.ready()).toBe(true));
  await page.load();
  await harness.fixture.whenStable();
  expect(TestBed.inject(Router).url).toBe('/entrar');
  expect(spy).toHaveBeenCalledTimes(4);
});

it('depois de sair, bloqueia nova tentativa de abrir uma tela privada', async () => {
  vi.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ admin: true }))
    .mockResolvedValueOnce(Response.json({}))
    .mockImplementation(async () => new Response(null, { status: 401 }));
  const harness = await RouterTestingHarness.create();
  const page = await harness.navigateByUrl('/entrar', AuthPage);
  await vi.waitFor(() => expect(page.authenticated()).toBe(true));
  await harness.fixture.whenStable();
  harness.routeNativeElement!.querySelector('form')!.requestSubmit();
  await vi.waitFor(() => expect(page.authenticated()).toBe(false));
  expect(page.admin()).toBe(false);
  await harness.navigateByUrl('/dashboard', AuthPage);
  expect(TestBed.inject(Router).url).toBe('/entrar');
});

it.each([403, 503])('trata falhas da API após o guard (%i)', async (status) => {
  vi.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ admin: true }))
    .mockResolvedValueOnce(new Response(null, { status }));
  const harness = await RouterTestingHarness.create('/colaboradores');
  await harness.fixture.whenStable();
  expect(TestBed.inject(Router).url).toBe(
    status === 403 ? '/sem-permissao' : '/indisponivel?rota=colaboradores',
  );
});

it('tenta a consulta novamente sem repetir alterações', async () => {
  const spy = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ admin: true }))
    .mockResolvedValueOnce(Response.json({ employees: [], hours: [] }));
  const harness = await RouterTestingHarness.create('/colaboradores');
  harness.routeNativeElement!.querySelector('button')!.click();
  await harness.fixture.whenStable();
  expect(TestBed.inject(Router).url).toBe('/colaboradores');
  expect(spy.mock.calls.map(([url, options]) => [url, options?.method ?? 'GET'])).toEqual([
    ['/api/auth', 'GET'],
    ['/api/auth', 'GET'],
    ['/api/employees', 'GET'],
  ]);
});
