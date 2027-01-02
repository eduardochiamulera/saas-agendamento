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

  it('does not let a destroyed page overwrite the current title', async () => {
    let complete!: (response: Response) => void;
    const waiting = new Promise<Response>((resolve) => (complete = resolve));
    const request = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(waiting)
      .mockResolvedValueOnce(new Response(null, { status: 401 }));
    try {
      const old = TestBed.createComponent(AuthPage);
      old.detectChanges();
      old.destroy();
      const current = TestBed.createComponent(AuthPage);
      await current.whenStable();
      current.componentInstance.change('create');
      current.detectChanges();
      expect(document.title).toBe('Horário · Criar conta');
      complete(Response.json({ admin: true }));
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(document.title).toBe('Horário · Criar conta');
    } finally {
      request.mockRestore();
    }
  });
});
