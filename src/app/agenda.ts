import { injectPrivateFetch } from './private-session';
import { Component, signal, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { move, range, type View } from '../calendar';
type Part = { start: string; end: string; employeeId: string | null; description: string | null };
type Entry = { id: string; status: string; client: string | null; parts: Part[] };
type Payload = {
  today: string;
  timezone: string;
  team: { name: string; id: string }[];
  write: boolean;
  events: Entry[];
};
@Component({
  selector: 'agenda-page',
  imports: [FormsModule, RouterLink],
  templateUrl: './agenda.html',
  styleUrl: './agenda.css',
})
export class Agenda {
  private readonly request = injectPrivateFetch();
  router = inject(Router);
  data = signal<Payload | null>(null);
  date = signal('');
  view = signal<View>('month');
  employee = '';
  error = signal('');
  loading = signal(false);
  days = signal<string[]>([]);
  views: View[] = ['month', 'week', 'day'];
  labels = { month: 'Mês', week: 'Semana', day: 'Dia' };
  statuses: Record<string, string> = {
    scheduled: 'Agendado',
    confirmed: 'Confirmado',
    completed: 'Concluído',
    cancelled: 'Cancelado',
    no_show: 'Não compareceu',
  };
  actions = [
    { route: 'agendar', label: 'Novo agendamento' },
    { route: 'bloqueios', label: 'Bloquear horário' },
  ];
  available(route: string) {
    return this.router.config.some((r) => r.path === route);
  }
  format(day: string) {
    return new Date(day).toLocaleDateString('pt-BR', {
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
      timeZone: 'UTC',
    });
  }
  offset(day: string) {
    return ((new Date(day).getUTCDay() + 6) % 7) + 1;
  }
  name(id: string | null) {
    return this.data()?.team.find((e) => e.id === id)?.name;
  }
  entries(day: string) {
    return (this.data()?.events ?? [])
      .map((e) => ({
        ...e,
        parts: e.parts.filter((p) => p.start < day + ' 24:00' && p.end > day + ' 00:00'),
      }))
      .filter((e) => e.parts.length);
  }
  ngOnInit() {
    void this.load();
  }
  previous = 0;
  async load(date = this.date(), view = this.view()) {
    const n = ++this.previous;
    this.loading.set(true);
    this.error.set('');
    try {
      if (!date) {
        const response = await this.request('/api/agenda');
        if (!response.ok) throw response.status;
        date = (await response.json()).today;
      }
      if (n !== this.previous) return;
      this.date.set(date);
      this.view.set(view);
      const { from, to, days } = range(date, view);
      this.days.set(days);
      const result = await this.request(
        '/api/agenda?' + new URLSearchParams({ from, to, employeeId: this.employee }),
      );
      if (!result.ok) throw result.status;
      const data = await result.json();
      if (n === this.previous) this.data.set(data);
    } catch (status) {
      if (n === this.previous) {
        this.data.set(null);
        this.error.set(
          status === 403
            ? 'Sem permissão de leitura de Agenda.'
            : status === 401
              ? 'Entre para consultar a agenda.'
              : status === 409
                ? 'Configure o fuso da empresa primeiro.'
                : 'Não foi possível carregar a agenda.',
        );
      }
    } finally {
      if (n === this.previous) this.loading.set(false);
    }
  }
  step(n: number) {
    void this.load(move(this.date(), this.view(), n));
  }
}
