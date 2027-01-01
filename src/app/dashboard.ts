import { injectPrivateFetch } from './private-session';
import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { validRange, statuses, type Status, type Summary } from '../summary';
@Component({
  selector: 'dashboard-page',
  imports: [FormsModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard {
  private readonly request = injectPrivateFetch();
  from = '';
  to = '';
  data = signal<Summary | null>(null);
  busy = signal(false);
  error = signal('');
  statuses = statuses;
  labels: Record<Status, string> = {
    scheduled: 'Agendados',
    confirmed: 'Confirmados',
    completed: 'Concluídos',
    cancelled: 'Cancelados',
    no_show: 'Não compareceram',
  };
  ngOnInit() {
    void this.load(true);
  }
  async load(current = false) {
    if (this.busy()) return;
    this.error.set('');
    this.data.set(null);
    if (!current && !validRange(this.from, this.to)) {
      this.error.set('Informe as duas datas em ordem cronológica.');
      return;
    }
    this.busy.set(true);
    try {
      const response = await this.request(
        '/api/dashboard' +
          (current ? '' : '?' + new URLSearchParams({ from: this.from, to: this.to })),
      );
      if (!response.ok) {
        this.error.set(
          response.status === 401
            ? 'Entre para consultar o painel.'
            : response.status === 403
              ? 'Você precisa de leitura de Agenda.'
              : response.status === 409
                ? 'Configure o fuso da empresa antes de consultar.'
                : 'Não foi possível carregar o painel. Tente novamente.',
        );
        return;
      }
      const data: Summary = await response.json();
      this.from = data.from;
      this.to = data.to;
      this.data.set(data);
    } catch {
      this.error.set('Falha de conexão. Tente novamente.');
    } finally {
      this.busy.set(false);
    }
  }
}
