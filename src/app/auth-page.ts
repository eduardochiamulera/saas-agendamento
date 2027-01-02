import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { sessionExpired } from './private-session';

type Mode = 'login' | 'create' | 'reset' | 'issue' | 'logout';
@Component({
  selector: 'auth-page',
  templateUrl: './auth-page.html',
  styles: [
    `
      :host {
        width: min(92vw, 480px);
      }
      main {
        width: 100%;
      }
      code {
        display: block;
        overflow-wrap: anywhere;
        padding: 10px;
        background: #edf4f3;
        margin: 10px 0;
      }
      nav button {
        background: transparent;
        color: #076759;
        border: 1px solid #076759;
        margin: 8px 0;
      }
      a {
        display: block;
        padding: 10px;
        color: #076759;
      }
    `,
  ],
})
export class AuthPage {
  title = viewChild<ElementRef<HTMLHeadingElement>>('title');
  mode = signal<Mode>('login');
  titles = {
    login: 'Entrar',
    create: 'Criar conta',
    reset: 'Definir nova senha',
    issue: 'Gerar código temporário',
    logout: 'Sair',
  };
  busy = signal(true);
  notice = signal('');
  codes = signal<string[]>([]);
  admin = signal(false);
  authenticated = signal(false);
  private generation = 0;
  private readonly lifecycle = inject(DestroyRef);
  private setDocumentTitle(mode = this.mode()) {
    if (this.lifecycle.destroyed) return;
    document.title = 'Horário · ' + (mode === 'logout' ? 'Sessão ativa' : this.titles[mode]);
  }
  constructor() {
    inject(sessionExpired)
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        this.generation++;
        this.clearSession();
        this.busy.set(false);
        this.notice.set('Sessão expirada. Entre novamente.');
      });
  }
  async ngOnInit() {
    this.setDocumentTitle();
    const generation = this.generation;
    try {
      const response = await fetch('/api/auth');
      if (response.ok) {
        const { admin } = await response.json();
        if (generation !== this.generation || this.lifecycle.destroyed) return;
        this.admin.set(admin);
        this.authenticated.set(true);
        this.mode.set('logout');
        this.setDocumentTitle('logout');
      }
    } catch {
      if (generation !== this.generation || this.lifecycle.destroyed) return;
      this.notice.set('Não foi possível consultar sua sessão.');
    } finally {
      if (generation === this.generation && !this.lifecycle.destroyed) {
        this.busy.set(false);
        this.focusTitle();
      }
    }
  }
  private clearSession() {
    this.authenticated.set(false);
    this.admin.set(false);
    this.change('login');
  }
  change(mode: Mode) {
    this.mode.set(mode);
    this.setDocumentTitle(mode);
    this.notice.set('');
    this.codes.set([]);
    this.focusTitle();
  }
  private focusTitle() {
    setTimeout(() => this.title()?.nativeElement.focus(), 0);
  }
  async submit(event: SubmitEvent) {
    event.preventDefault();
    if (this.busy()) return;
    const generation = this.generation;
    this.busy.set(true);
    const form = event.currentTarget as HTMLFormElement;
    const action = this.mode();
    const body = { action, ...Object.fromEntries(new FormData(form)) };
    this.codes.set([]);
    try {
      const response = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (generation !== this.generation || this.lifecycle.destroyed) return;
      if (response.status === 401 && (action === 'issue' || action === 'logout')) {
        this.clearSession();
        this.notice.set('Sessão expirada. Entre novamente.');
        return;
      }
      if (!response.ok) {
        this.notice.set(
          response.status === 429
            ? 'Muitas tentativas. Aguarde 15 minutos.'
            : response.status === 409
              ? 'Identificador indisponível.'
              : response.status === 503
                ? 'Serviço indisponível.'
                : 'Confira os dados e tente novamente.',
        );
        return;
      }
      const result = await response.json();
      if (generation !== this.generation || this.lifecycle.destroyed) return;
      form.reset();
      if (action === 'login') {
        await this.ngOnInit();
        return;
      }
      if (action === 'logout') {
        this.clearSession();
        return;
      }
      this.change(action === 'issue' ? 'logout' : 'login');
      if (action === 'create') {
        this.notice.set(
          'Conta criada. Guarde em local seguro os códigos de reserva de uso único. Eles só aparecem agora.',
        );
        this.codes.set(result.codes);
      }
      if (action === 'reset') this.notice.set('Senha definida. Entre novamente.');
      if (action === 'issue') {
        this.notice.set(
          'Entregue por canal privado após confirmar a identidade. Validade de 15 minutos.',
        );
        this.codes.set([result.code]);
      }
    } catch {
      if (generation !== this.generation || this.lifecycle.destroyed) return;
      this.notice.set('Falha de conexão. Confira o acesso antes de repetir.');
    } finally {
      if (generation === this.generation && !this.lifecycle.destroyed) this.busy.set(false);
    }
  }
}
