import { injectPrivateFetch } from './private-session';
import { Component, inject, signal, viewChild, ElementRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
type Info = {
  team: { id: string; name: string }[];
  timezone: string;
  today: string;
  blocks: { id: string; employeeId: string | null; start_time: string; end_time: string }[];
};
@Component({
  selector: 'block-modal',
  imports: [FormsModule],
  templateUrl: './blocks.html',
  styles: [
    `
      dialog {
        width: min(86vw, 480px);
        max-height: 84svh;
        border: none;
        border-radius: 18px;
        padding: clamp(16px, 4vw, 32px);
        color: inherit;
      }
      dialog::backdrop {
        background: #14373791;
      }
      select {
        display: block;
        padding: 12px;
        font: inherit;
        border: 1px solid #93aaa5;
        border-radius: 8px;
        width: 100%;
        margin: 6px 0 18px;
      }
      section {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 14px;
      }
      label,
      input {
        min-width: 0;
      }
      .light {
        color: #07594c;
        background: #e2f6ee;
      }
      h1 {
        margin: 6px 0 16px;
      }
      [role='status'] {
        font-weight: bold;
        color: #07594c;
      }
    `,
  ],
})
export class Blocks {
  private readonly request = injectPrivateFetch();
  route = inject(ActivatedRoute).snapshot.queryParamMap;
  router = inject(Router);
  dialog = viewChild.required<ElementRef<HTMLDialogElement>>('modal');
  date = this.route.get('date') || '';
  scope = this.route.get('employeeId') || '';
  start = '09:00';
  end = '10:00';
  reason = '';
  data = signal<Info | null>(null);
  message = signal('');
  busy = signal(false);
  ngAfterViewInit() {
    this.dialog().nativeElement.showModal();
    void this.load();
  }
  close() {
    void this.router.navigateByUrl(
      this.router.config.some((r) => r.path === 'agenda') ? '/agenda' : '/',
    );
  }
  employee(id: string | null) {
    return id ? this.data()?.team.find((e) => e.id === id)?.name : 'Empresa inteira';
  }
  async load() {
    this.busy.set(true);
    try {
      const result = await this.request(
        '/api/blocks' + (this.date ? '?date=' + encodeURIComponent(this.date) : ''),
      );
      if (!result.ok) {
        this.data.set(null);
        this.message.set(
          result.status === 403
            ? 'É necessária escrita de Agenda.'
            : result.status === 401
              ? 'Entre para continuar.'
              : 'Não foi possível carregar. Verifique o cadastro da empresa.',
        );
        return;
      }
      const info: Info = await result.json();
      this.date = this.date || info.today;
      if (this.scope !== 'all' && !info.team.some((e) => e.id === this.scope)) this.scope = '';
      this.data.set(info);
    } catch {
      this.data.set(null);
      this.message.set('Erro de conexão. Tente novamente.');
    } finally {
      this.busy.set(false);
    }
  }
  async save(id?: string) {
    if (this.busy()) return;
    const all = this.scope === 'all';
    if (
      id
        ? !confirm('Remover este bloqueio?')
        : all && !confirm('Bloquear a agenda de toda a empresa neste período?')
    )
      return;
    this.busy.set(true);
    try {
      const result = await this.request('/api/blocks', {
        method: id ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          id
            ? { id, confirm: true }
            : {
                employeeId: all ? null : this.scope,
                confirmAll: all,
                date: this.date,
                start: this.start,
                end: this.end,
                reason: this.reason,
              },
        ),
      });
      if (!result.ok) {
        this.message.set(
          result.status === 409
            ? 'Há uma reserva ou bloqueio nesse horário. Escolha outro período.'
            : result.status === 422
              ? 'Selecione um período dentro do expediente e um alcance válido.'
              : 'Não foi possível salvar. Confira os horários e suas permissões.',
        );
        return;
      }
      this.message.set(id ? 'Bloqueio removido.' : 'Horário bloqueado.');
      this.reason = '';
      await this.load();
    } catch {
      this.message.set('Erro de conexão. Confira a agenda antes de repetir.');
    } finally {
      this.busy.set(false);
    }
  }
}
