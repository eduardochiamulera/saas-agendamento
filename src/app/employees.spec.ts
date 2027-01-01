import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { Employees } from './employees';

it('abre bloqueios apenas para um colaborador já cadastrado', async () => {
  const employee = { id: 'abc', name: 'Teste', email: '', color: '#087564', shifts: [] };
  const request = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(Response.json({ hours: [], employees: [employee] }));
  try {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Employees);
    await fixture.whenStable();
    const link = () => fixture.nativeElement.querySelector('a[href^="#/bloqueios"]');
    expect(link()).toBeNull();
    fixture.nativeElement.querySelectorAll('button')[1].click();
    await fixture.whenStable();
    expect(link()?.getAttribute('href')).toBe('#/bloqueios?employeeId=abc');
  } finally {
    request.mockRestore();
  }
});
