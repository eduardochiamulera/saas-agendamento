import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';
import { routes } from './app.routes';

it('updates the document title for modules, denied access and the root session view', async () => {
  let admin = true;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    if (url === '/api/auth') return Response.json({ admin });
    if (url === '/api/clients?permissions') return Response.json({ read: false, write: false });
    return new Response(null, { status: 401 });
  });
  try {
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter(routes)] });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/clientes');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(document.title).toBe('Horário · Clientes');

    admin = false;
    await router.navigateByUrl('/acessos');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(router.url).toBe('/sem-permissao');
    expect(document.title).toBe('Horário · Acesso negado');

    await router.navigateByUrl('/');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(document.title).toBe('Horário · Sessão ativa');
    await router.navigateByUrl('/entrar?origem=teste');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Sessão ativa');
    expect(document.title).toBe('Horário · Sessão ativa');
  } finally {
    vi.restoreAllMocks();
  }
});
