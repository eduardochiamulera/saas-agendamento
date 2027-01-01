import { injectPrivateFetch } from './private-session';
import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { permissions, type Group, type User } from '../access';
@Component({
  selector: 'access-page',
  imports: [FormsModule],
  templateUrl: './access-page.html',
  styleUrl: './access-page.css',
})
export class AccessPage {
  private readonly request = injectPrivateFetch();
  groups = signal<Group[]>([]);
  users = signal<User[]>([]);
  busy = signal(false);
  message = signal('');
  permissions = permissions;
  areas = ['Clientes', 'Serviços', 'Agenda'];
  group: Group = { id: '', name: '', admin: false, permissions: [] };
  user: User = { id: '', email: '', active: false, groups: [] };
  editGroup(id: string) {
    const group = this.groups().find((g) => g.id === id);
    this.group = group
      ? structuredClone(group)
      : { id: '', name: '', admin: false, permissions: [] };
  }
  editUser(id: string) {
    const user = this.users().find((u) => u.id === id);
    this.user = user ? structuredClone(user) : { id: '', email: '', active: false, groups: [] };
  }
  toggle(items: string[], key: string) {
    const i = items.indexOf(key);
    if (i === -1) items.push(key);
    else items.splice(i, 1);
  }
  ngOnInit() {
    void this.refresh();
  }
  async refresh(resource?: 'users' | 'groups') {
    if (this.busy()) return;
    this.busy.set(true);
    this.message.set('');
    try {
      if (resource) {
        const entry = resource === 'groups' ? this.group : this.user;
        const response = await this.request('/api/' + resource, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...entry, id: entry.id || undefined }),
        });
        if (!response.ok) {
          this.message.set(
            response.status === 409
              ? 'Conflito. Verifique duplicidade e mantenha ao menos um administrador ativo.'
              : 'Revise os dados e sua autorização.',
          );
          return;
        }
        this.message.set('Alterações salvas.');
      }
      const [groups, users] = await Promise.all(
        ['/api/groups', '/api/users'].map((url) => this.request(url)),
      );
      if (!groups.ok || !users.ok) throw Error();
      this.groups.set(await groups.json());
      this.users.set(await users.json());
      if (resource === 'groups') this.editGroup('');
      if (resource === 'users') this.editUser('');
    } catch {
      this.groups.set([]);
      this.users.set([]);
      this.editGroup('');
      this.editUser('');
      this.message.set('Não foi possível atualizar. Confira sua sessão e recarregue.');
    } finally {
      this.busy.set(false);
    }
  }
}
