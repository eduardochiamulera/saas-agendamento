import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from './app.routes';

describe('public navigation', () => {
  let harness: RouterTestingHarness;
  let request: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    request = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(null, { status: 401 }));
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => request.mockRestore());

  it.each(['/clientes', '/servicos', '/colaboradores'])(
    'returns from %s to the login screen without an empty shell',
    async (privatePath) => {
      await harness.navigateByUrl(privatePath);
      await harness.navigateByUrl('/');
      const heading = harness.routeNativeElement?.querySelector('h1');
      expect(heading?.textContent).toContain('Entrar');
      expect(harness.routeNativeElement?.querySelector('button')?.textContent).toContain('Entrar');
    },
  );

  it('keeps browser history navigation on the public login route', async () => {
    const router = TestBed.inject(Router);
    const location = TestBed.inject(Location);
    await harness.navigateByUrl('/clientes');
    await router.navigateByUrl('/');
    await new Promise((resolve) => setTimeout(resolve, 0));
    location.back();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await router.navigateByUrl('/');
    expect(router.url).toBe('/entrar');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Entrar');
  });
});
