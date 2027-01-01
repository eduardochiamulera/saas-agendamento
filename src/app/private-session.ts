import { Component, DestroyRef, inject } from '@angular/core';
import { ActivatedRoute, CanActivateFn, Router, RouterLink } from '@angular/router';

function destination(status: number) {
  if (status === 401) return '/entrar';
  if (status === 403) return '/sem-permissao';
  return '/indisponivel';
}

export const requireSession: CanActivateFn = async (route) => {
  const router = inject(Router);
  try {
    const response = await fetch('/api/auth', { cache: 'no-store' });
    if (!response.ok) return router.parseUrl(destination(response.status));
    const session = await response.json();
    if (typeof session?.admin !== 'boolean') return router.parseUrl('/indisponivel');
    if (route.data['admin'] && !session.admin) return router.parseUrl('/sem-permissao');
    return true;
  } catch {
    return router.parseUrl('/indisponivel');
  }
};

// A sessão pode expirar depois de o guard liberar a tela. Não repetir escritas.
export function injectPrivateFetch() {
  const router = inject(Router);
  const lifecycle = inject(DestroyRef);
  let leaving = false;
  function leave(status: number) {
    if (leaving || lifecycle.destroyed) return;
    leaving = true;
    void router.navigateByUrl(destination(status), { replaceUrl: true });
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
      <a routerLink="/entrar">Voltar para a conta</a>
    </main>
  `,
})
export class AccessError {
  denied = inject(ActivatedRoute).snapshot.routeConfig?.path === 'sem-permissao';
}
