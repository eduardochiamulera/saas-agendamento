import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

bootstrapApplication(App, appConfig).catch((err) => console.error(err));

// A restauração do histórico a partir de bfcache não executa os guards.
window.addEventListener('pageshow', (event) => {
  if (event.persisted) window.location.reload();
});
