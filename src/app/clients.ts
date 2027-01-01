import { injectPrivateFetch } from './private-session';
import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Client } from '../../server/client';
@Component({
  selector: 'app-clients',
  imports: [FormsModule],
  templateUrl: './clients.html',
  styleUrl: './clients.css',
})
export class Clients {
  private readonly request = injectPrivateFetch();
  can = signal({ read: false, write: false });
  busy = signal(false);
  status = signal('');
  items = signal<Client[]>([]);
  selected = signal<Client | null>(null);
  query = '';
  page = 0;
  more = false;
  constructor() {
    void this.start();
  }
  async start() {
    try {
      const res = await this.request('/api/clients?permissions');
      if (!res.ok) {
        this.status.set(
          res.status === 401 ? 'Entre para acessar Clientes.' : 'Acesso indisponível.',
        );
        return;
      }
      const permission = await res.json();
      this.can.set(permission);
      if (permission.read) await this.load();
      else if (permission.write) this.selected.set({ name: '' });
      else this.status.set('Acesso negado.');
    } catch {
      this.status.set('Sem conexão.');
    }
  }
  async load(page = 0, id?: string) {
    this.busy.set(true);
    try {
      const res = await this.request('/api/clients?' + (id ? 'id=' + id : 'page=' + page), {
        headers: { 'X-Client-Search': encodeURIComponent(this.query) },
      });
      if (!res.ok) {
        this.status.set('Não foi possível consultar clientes.');
        return;
      }
      const data = await res.json();
      if (id) this.selected.set(data);
      else {
        this.items.set(data.items);
        this.more = data.more;
        this.page = page;
      }
    } catch {
      this.status.set('Sem conexão.');
    } finally {
      this.busy.set(false);
    }
  }
  async save(event: Event, c: Client) {
    event.preventDefault();
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const res = await this.request('/api/clients', {
        method: c.id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(c),
      });
      if (res.ok) {
        this.selected.set(this.can().read ? null : { name: '' });
        this.status.set('Cliente salvo.');
        if (this.can().read) await this.load();
        return;
      }
      const field = (await res.json()).field;
      this.status.set(
        field === 'cpf'
          ? 'CPF já cadastrado.'
          : field === 'phone'
            ? 'Telefone já cadastrado.'
            : res.status === 409
              ? 'Cadastro alterado. Reabra para revisar.'
              : res.status === 403 || res.status === 401
                ? 'Acesso negado.'
                : 'Revise nome, e-mail, CPF e telefone com DDD.',
      );
    } catch {
      this.status.set('Falha de conexão. Os dados digitados foram preservados.');
    } finally {
      this.busy.set(false);
    }
  }
}
