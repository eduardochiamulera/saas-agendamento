import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthPage } from './auth-page';

describe('AuthPage document title', () => {
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 401 }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('updates the document title for login, creation and recovery', async () => {
    const fixture = TestBed.createComponent(AuthPage);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(document.title).toBe('Horário · Entrar');

    const buttons = [...fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[];
    buttons.find((button) => button.textContent?.includes('Criar conta'))?.click();
    fixture.detectChanges();
    expect(document.title).toBe('Horário · Criar conta');

    [...fixture.nativeElement.querySelectorAll('button')]
      .find((button: HTMLButtonElement) => button.textContent?.includes('Voltar para entrar'))
      ?.click();
    fixture.detectChanges();
    expect(document.title).toBe('Horário · Entrar');

    [...fixture.nativeElement.querySelectorAll('button')]
      .find((button: HTMLButtonElement) => button.textContent?.includes('Esqueci minha senha'))
      ?.click();
    fixture.detectChanges();
    expect(document.title).toBe('Horário · Definir nova senha');
  });

  it('uses the active-session title after a valid session check', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({ admin: true }));
    const fixture = TestBed.createComponent(AuthPage);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(document.title).toBe('Horário · Sessão ativa');
  });
});
