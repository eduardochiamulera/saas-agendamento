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
  beforeEach(async () => {
    active = true;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (!active) return new Response(null, { status: 401 });
      switch (url) {
        case '/api/auth':
          return Response.json({ admin: true });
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
