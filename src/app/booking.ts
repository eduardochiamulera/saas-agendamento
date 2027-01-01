import { injectPrivateFetch } from './private-session';
import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
type Person = { id: string; name: string };
type Visit = {
  id: string;
  version: number;
  status: string;
  team: string;
  client: string | null;
  time: string;
};
type Catalog = {
  create: boolean;
  today: string;
  timezone: string;
  clients: Person[];
  team: Person[];
  appointments: Visit[];
  services: {
    id: string;
    team: string[];
    description: string;
    duration_min: number;
    price_cents: number | null;
  }[];
};
@Component({
  selector: 'booking-page',
  imports: [FormsModule],
  templateUrl: './booking.html',
  styleUrl: './booking.css',
})
export class BookingPage {
  private readonly request = injectPrivateFetch();
  query = inject(ActivatedRoute).snapshot.queryParamMap;
  router = inject(Router);
  modal = viewChild.required<ElementRef<HTMLDialogElement>>('modal');
  date = this.query.get('date') || '';
  start = '09:00';
  clientId = '';
  data = signal<Catalog | null>(null);
  message = signal('');
  busy = signal(false);
  items = [{ serviceId: '', employeeId: '' }];
  states: Record<string, string> = {
    scheduled: 'Agendado',
    confirmed: 'Confirmado',
    completed: 'Concluído',
    cancelled: 'Cancelado',
    no_show: 'Não compareceu',
  };
  changes = ['confirmed', 'completed', 'cancelled', 'no_show'];
  previous = '';
  requestId = '';
  ngAfterViewInit() {
    this.modal().nativeElement.showModal();
    void this.load();
  }
  close() {
    void this.router.navigateByUrl(
      this.router.config.some((r) => r.path === 'agenda') ? '/agenda' : '/',
    );
  }
  service(id: string) {
    return this.data()?.services.find((s) => s.id === id);
  }
  team(id: string) {
    return this.data()?.team.filter((p) => this.service(id)?.team.includes(p.id));
  }
  select(i: number, id: string) {
    this.items[i] = {
      serviceId: id,
      employeeId: this.team(id)?.find((e) => e.id === this.query.get('employeeId'))?.id || '',
    };
  }
  up(i: number) {
    this.items.splice(i - 1, 0, ...this.items.splice(i, 1));
  }
  minutes(n: number) {
    return this.items
      .slice(0, n)
      .reduce((total, item) => total + (this.service(item.serviceId)?.duration_min ?? 0), 0);
  }
  clock(n: number) {
    if (!this.start) return '—';
    const [h, m] = this.start.split(':').map(Number);
    const end = h * 60 + m + this.minutes(n);
    return String(Math.floor(end / 60)).padStart(2, '0') + ':' + String(end % 60).padStart(2, '0');
  }
  price() {
    const services = this.items.map((i) => this.service(i.serviceId));
    const sum = services.reduce((n, s) => n + (s?.price_cents ?? 0), 0);
    return (
      (sum / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) +
      (services.some((s) => s?.price_cents === null) ? ' + cobrança aberta' : '')
    );
  }
  async load() {
    this.busy.set(true);
    try {
      const result = await this.request(
        '/api/appointments' + (this.date ? '?date=' + encodeURIComponent(this.date) : ''),
      );
      if (!result.ok) {
        this.data.set(null);
        this.message.set(
          result.status === 403
            ? 'É necessária escrita de Agenda.'
            : 'Confira a sessão e as configurações da empresa.',
        );
        return;
      }
      const data: Catalog = await result.json();
      this.date = this.date || data.today;
      this.data.set(data);
    } catch {
      this.data.set(null);
      this.message.set('Não foi possível carregar. Tente novamente.');
    } finally {
      this.busy.set(false);
    }
  }
  async save(visit?: Visit, status?: string) {
    if (this.busy() || !this.date) return;
    if (visit && !confirm('Alterar a visita inteira para ' + this.states[status!] + '?')) return;
    const input = {
      clientId: this.clientId,
      date: this.date,
      start: this.start,
      items: this.items,
    };
    const signature = JSON.stringify(input);
    if (signature !== this.previous) {
      this.previous = signature;
      this.requestId = crypto.randomUUID();
    }
    this.busy.set(true);
    try {
      const response = await this.request('/api/appointments', {
        method: visit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          visit
            ? { id: visit.id, version: visit.version, status }
            : { ...input, requestId: this.requestId },
        ),
      });
      if (!response.ok) {
        const result = await response.json();
        this.message.set(
          (result?.step ? 'Etapa ' + result.step + ' · ' : '') +
            (response.status === 409
              ? 'Conflito. Confira o horário ou atualize a visita.'
              : 'Verifique os dados, os horários de funcionamento e a disponibilidade.'),
        );
        return;
      }
      if (!visit) {
        this.items = [{ serviceId: '', employeeId: '' }];
        this.clientId = '';
        this.previous = '';
      }
      this.message.set(visit ? 'Visita atualizada.' : 'Agendamento criado.');
      await this.load();
    } catch {
      this.message.set('Falha de conexão. Confira a agenda antes de repetir.');
    } finally {
      this.busy.set(false);
    }
  }
}
