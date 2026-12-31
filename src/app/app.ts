import { RouterOutlet } from '@angular/router';
import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected pending = signal(false);
  protected status = signal('');
  protected async check(event: SubmitEvent) {
    event.preventDefault();
    if (this.pending()) return;
    const form = event.currentTarget as HTMLFormElement;
    const data = Object.fromEntries(new FormData(form));
    this.pending.set(true);
    this.status.set('');
    try {
      const result = await fetch('/api/qa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(15000),
      });
      this.status.set(
        result.ok && (await result.json()).ok
          ? 'Conexão verificada.'
          : result.status === 401
            ? 'Credenciais inválidas.'
            : 'Ambiente indisponível.',
      );
    } catch {
      this.status.set('Não foi possível verificar a conexão.');
    } finally {
      form.reset();
      this.pending.set(false);
    }
  }
}
