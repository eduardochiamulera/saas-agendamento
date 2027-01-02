import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from './app.routes';

describe('navegação entre cadastros e início', () => {
  let harness: RouterTestingHarness;
  let active: boolean;
  let admin: boolean;
  beforeEach(async () => {
    active = true;
    admin = true;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (!active) return new Response(null, { status: 401 });
      switch (url) {
        case '/api/auth':
          return Response.json({ admin });
        case '/api/employees':
          return Response.json({ employees: [], hours: [] });
        case '/api/services':
          return Response.json({ services: [], team: [], list: true, write: true });
        case '/api/clients?permissions':
          return Response.json({ read: false, write: true });
        default:
          throw new Error('Consulta inesperada');
      }
    });
    TestBed.configureTestingModule({ providers: [provideRouter(routes), provideLocationMocks()] });
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => vi.restoreAllMocks());

  it.each(['/clientes', '/servicos', '/colaboradores'])(
    'retorna de %s para o login após expiração',
    async (path) => {
      await harness.navigateByUrl(path);
      expect(TestBed.inject(Router).url).toBe(path);
      expect(harness.routeNativeElement?.querySelector('a[href="#/"]')?.textContent).toContain(
        'Início',
      );
      active = false;
      await harness.navigateByUrl('/');
      await harness.fixture.whenStable();
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Entrar');
      expect(harness.routeNativeElement?.querySelector('button')?.textContent).toContain('Entrar');
    },
  );

  it('limpa atalhos ao voltar para um cadastro expirado com a tela de conta ainda montada', async () => {
    await harness.navigateByUrl('/colaboradores');
    await harness.navigateByUrl('/entrar');
    await harness.fixture.whenStable();
    await vi.waitFor(() =>
      expect(harness.routeNativeElement?.textContent).toContain('Sessão ativa'),
    );
    expect(harness.routeNativeElement?.querySelector('a[href="#/acessos"]')).toBeTruthy();
    active = false;
    TestBed.inject(Location).back();
    await vi.waitFor(() =>
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Entrar'),
    );
    expect(TestBed.inject(Router).url).toBe('/entrar');
    expect(harness.routeNativeElement?.querySelector('a[href="#/acessos"]')).toBeNull();
    expect(harness.routeNativeElement?.textContent).not.toContain('Sessão ativa');
  });

  it('revalida o histórico ao voltar e avançar', async () => {
    const router = TestBed.inject(Router);
    const location = TestBed.inject(Location);
    await harness.navigateByUrl('/clientes');
    await harness.navigateByUrl('/');
    location.back();
    await vi.waitFor(() => expect(router.url).toBe('/clientes'));
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Clientes');
    active = false;
    location.forward();
    await vi.waitFor(() => expect(router.url).toBe('/entrar'));
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Entrar');
  });
});
