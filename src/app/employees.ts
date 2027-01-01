import { injectPrivateFetch } from './private-session';
import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
interface Shift {
  day: number;
  start: number;
  end: number;
}
interface Employee {
  id?: string;
  version?: number;
  name: string;
  color: string;
  email: string;
  shifts: Shift[];
}
const empty = (): Employee => ({ name: '', email: '', color: '#087564', shifts: [] });
@Component({
  selector: 'app-employees',
  imports: [FormsModule],
  templateUrl: './employees.html',
  styleUrl: './employees.css',
})
export class Employees {
  private readonly request = injectPrivateFetch();
  days = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
  current = empty();
  employees = signal<Employee[]>([]);
  hours: Shift[] = [];
  message = signal('');
  ready = signal(false);
  busy = signal(false);
  constructor() {
    void this.load();
  }
  async load() {
    this.ready.set(false);
    try {
      const res = await this.request('/api/employees');
      if ([401, 403].includes(res.status)) {
        this.message.set('Acesso restrito a administradores. Entre com uma conta autorizada.');
        return;
      }
      if (!res.ok) throw Error();
      const data = await res.json();
      this.hours = data.hours;
      this.employees.set(data.employees);
      this.ready.set(true);
    } catch {
      this.message.set('Não foi possível carregar a equipe.');
    }
  }
  select(e = empty()) {
    this.current = structuredClone(e);
    this.message.set('');
  }
  ranges(list: Shift[], day: number) {
    return list.filter((s) => s.day === day);
  }
  time(n: number) {
    return [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, '0')).join(':');
  }
  minutes(t: string) {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  }
  remove(s: Shift) {
    this.current.shifts = this.current.shifts.filter((t) => s !== t);
  }
  add(s: Shift) {
    this.current.shifts.push({ ...s });
  }
  async save(event: Event) {
    event.preventDefault();
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const res = await this.request('/api/employees', {
        method: this.current.id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(this.current),
      });
      if (res.ok) {
        this.select();
        this.message.set('Colaborador salvo.');
        await this.load();
        return;
      }
      const reason = (await res.json()).reason;
      this.message.set(
        reason === 'reservations'
          ? 'Reservas futuras seriam afetadas. Reagende antes de alterar a escala.'
          : res.status === 409
            ? 'Vínculo duplicado ou cadastro alterado. Recarregue a equipe.'
            : res.status === 422
              ? 'Confira sobreposições, pausas e expediente.'
              : res.status === 401 || res.status === 403
                ? 'Acesso negado.'
                : 'Revise os dados e tente novamente.',
      );
    } catch {
      this.message.set('Falha de conexão. Tente novamente.');
    } finally {
      this.busy.set(false);
    }
  }
}
