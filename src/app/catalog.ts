import { injectPrivateFetch } from './private-session';
import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Service } from '../../server/catalog';
const fresh = (): Service => ({
  description: '',
  durationMin: 60,
  billing: 'open',
  priceCents: null,
  assignment: 'any',
  employees: [],
});
@Component({
  selector: 'app-catalog',
  imports: [FormsModule],
  templateUrl: './catalog.html',
  styleUrl: './catalog.css',
})
export class Catalog {
  private readonly request = injectPrivateFetch();
  data = signal<{
    write: boolean;
    list: boolean;
    services: Service[];
    team: { id: string; name: string }[];
  } | null>(null);
  item = fresh();
  hours = 1;
  minutes = 0;
  price = '';
  message = signal('');
  busy = signal(false);
  constructor() {
    void this.load();
  }
  async load() {
    try {
      const res = await this.request('/api/services');
      if (!res.ok) {
        this.data.set(null);
        this.message.set(
          res.status === 401 || res.status === 403
            ? 'Acesso negado. Verifique suas permissões.'
            : 'Catálogo indisponível.',
        );
        return;
      }
      this.data.set(await res.json());
    } catch {
      this.message.set('Não foi possível carregar os serviços.');
    }
  }
  select(s = fresh()) {
    this.item = structuredClone(s);
    this.item.employees = this.item.employees.filter((id) =>
      this.data()?.team.some((e) => e.id === id),
    );
    this.hours = Math.floor(s.durationMin / 60);
    this.minutes = s.durationMin % 60;
    this.price = s.priceCents === null ? '' : (s.priceCents / 100).toFixed(2).replace('.', ',');
    this.message.set('');
  }
  toggle(id: string, checked: boolean) {
    this.item.employees = checked
      ? [...this.item.employees, id]
      : this.item.employees.filter((e) => e !== id);
  }
  async save(event: Event) {
    event.preventDefault();
    if (this.busy()) return;
    const v = this.item;
    v.durationMin = this.hours * 60 + this.minutes;
    if (!v.durationMin) {
      this.message.set('Informe uma duração positiva.');
      return;
    }
    v.priceCents =
      v.billing === 'fixed' ? Math.round(Number(this.price.replace(',', '.')) * 100) : null;
    if (v.assignment === 'any') v.employees = [];
    else if (!v.employees.length) {
      this.message.set('Selecione pelo menos um colaborador.');
      return;
    }
    this.busy.set(true);
    try {
      const res = await this.request('/api/services', {
        method: v.id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(v),
      });
      if (res.ok) {
        this.select();
        this.message.set('Serviço salvo.');
        await this.load();
        return;
      }
      this.message.set(
        res.status === 409
          ? 'O cadastro mudou. Recarregue a lista e revise.'
          : res.status === 422
            ? 'Equipe indisponível. Revise os profissionais.'
            : res.status === 401 || res.status === 403
              ? 'Acesso negado.'
              : 'Revise os dados e tente novamente.',
      );
    } catch {
      this.message.set('Falha de conexão.');
    } finally {
      this.busy.set(false);
    }
  }
}
