import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('keeps the root outlet free of public menus and technical QA access', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).not.toContain('Acesso técnico');
    expect(compiled.querySelectorAll('a').length).toBe(0);
  });

  it('redirects the empty and unknown hash routes to login', () => {
    expect(routes[0]).toEqual({ path: '', pathMatch: 'full', redirectTo: 'entrar' });
    expect(routes.at(-1)).toEqual({ path: '**', redirectTo: 'entrar' });
  });
});
