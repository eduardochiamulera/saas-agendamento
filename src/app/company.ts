import { injectPrivateFetch } from './private-session';
import { Component, signal, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { validate, zones, type Company, type Slot } from '../company';
@Component({
  selector: 'company-page',
  imports: [ReactiveFormsModule],
  templateUrl: './company.html',
  styleUrl: './company.css',
})
export class CompanyPage {
  private readonly request = injectPrivateFetch();
  private fb = inject(NonNullableFormBuilder);
  labels = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
  zones = zones;
  fields = [
    ['legalName', 'Razão social'],
    ['cnpj', 'CNPJ'],
    ['phone', 'Telefone'],
    ['email', 'E-mail'],
  ];
  slot(s: Slot = { start: '09:00', end: '17:00' }) {
    return this.fb.group({ ...s });
  }
  days = this.labels.map(() => this.fb.array<ReturnType<typeof this.slot>>([]));
  form = this.fb.group({
    legalName: '',
    cnpj: '',
    phone: '',
    email: '',
    timezone: 'America/Sao_Paulo',
    version: 0,
    days: this.fb.array(this.days),
  });
  status = signal('Carregando…');
  ready = signal(false);
  busy = signal(false);
  async ngOnInit() {
    try {
      const response = await this.request('/api/company');
      if ([401, 403].includes(response.status)) {
        this.status.set('Entre como administrador para configurar a empresa.');
        return;
      }
      if (!response.ok) throw Error();
      const data: Company | null = await response.json();
      if (data) {
        data.days.forEach((slots, i) => slots.forEach((s) => this.days[i].push(this.slot(s))));
        this.form.setValue(data);
      }
      this.status.set('');
      this.ready.set(true);
    } catch {
      this.status.set('Falha ao carregar. Recarregue a página.');
    }
  }
  async save() {
    if (this.busy() || !this.ready()) return;
    const body = this.form.getRawValue();
    const error = validate(body);
    if (error) {
      this.status.set(error);
      return;
    }
    this.busy.set(true);
    this.status.set('Salvando…');
    try {
      const response = await this.request('/api/company', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) {
        this.status.set(result?.error ?? 'Não foi possível salvar. Verifique seu acesso.');
        return;
      }
      this.form.controls.version.setValue(result.version);
      this.status.set('Dados salvos.');
    } catch {
      this.status.set('Falha de conexão. Tente novamente.');
    } finally {
      this.busy.set(false);
    }
  }
}
