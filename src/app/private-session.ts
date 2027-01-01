import { Component, DestroyRef, inject, InjectionToken } from '@angular/core';
import { ActivatedRoute, CanActivateFn, Router, RouterLink } from '@angular/router';

import { Subject } from 'rxjs';

// Ao voltar no histórico, o Angular pode reutilizar o login já montado.
export const sessionExpired = new InjectionToken<Subject<void>>('sessionExpired', {
  providedIn: 'root',
  factory: () => new Subject<void>(),
});

function destination(status: number, path?: string) {
  if (status === 401) return '/entrar';
  if (status === 403) return '/sem-permissao';
  return '/indisponivel?rota=' + encodeURIComponent(path ?? '');
}

export const requireSession: CanActivateFn = async (route) => {
  const router = inject(Router);
  const expired = inject(sessionExpired);
  const navigationId = router.currentNavigation()?.id;
  try {
    const response = await fetch('/api/auth', { cache: 'no-store' });
    if (response.status === 401 && router.currentNavigation()?.id === navigationId) expired.next();
    if (!response.ok) return router.parseUrl(destination(response.status, route.routeConfig?.path));
    const session = await response.json();
    if (typeof session?.admin !== 'boolean')
      return router.parseUrl(destination(503, route.routeConfig?.path));
    if (route.data['admin'] && !session.admin) return router.parseUrl('/sem-permissao');
    return true;
  } catch {
    return router.parseUrl(destination(503, route.routeConfig?.path));
  }
};

// A sessão pode expirar depois de o guard liberar a tela. Não repetir escritas.
export function injectPrivateFetch() {
  const router = inject(Router);
  const route = inject(ActivatedRoute);
  const lifecycle = inject(DestroyRef);
  let leaving = false;
  function leave(status: number) {
    if (leaving || lifecycle.destroyed) return;
    leaving = true;
    void router.navigateByUrl(destination(status, route.snapshot.routeConfig?.path), {
      replaceUrl: true,
    });
  }
  return async (url: string, options?: RequestInit) => {
    try {
      const result = await fetch(url, options);
      if (result.status === 401 || result.status === 403 || result.status >= 500) {
        leave(result.status);
      }
      return result;
    } catch (error) {
      if (!options?.signal?.aborted) leave(503);
      throw error;
    }
  };
}

@Component({
  selector: 'access-error',
  imports: [RouterLink],
  template: `
    <main>
      <h1 role="alert">{{ denied ? 'Acesso negado' : 'Serviço indisponível' }}</h1>
      <p>
        {{
          denied
            ? 'Sua conta não tem permissão para esta ação.'
            : 'Verifique a conexão e tente novamente. Confira os dados antes de repetir uma alteração.'
        }}
      </p>
      @if (!denied) {
        <button type="button" (click)="retry()">Tentar novamente</button>
      }
      <a routerLink="/entrar">Voltar para a conta</a>
    </main>
  `,
})
export class AccessError {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  denied = this.route.snapshot.routeConfig?.path === 'sem-permissao';

  retry() {
    const path = this.route.snapshot.queryParamMap.get('rota');
    const allowed = this.router.config.some(
      (r) => r.path === path && r.canActivate?.includes(requireSession),
    );
    void this.router.navigate([allowed ? path : 'entrar'], { replaceUrl: true });
  }
}
