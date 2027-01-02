import { DestroyRef, inject, Component } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly router = inject(Router);
  private readonly lifecycle = inject(DestroyRef);

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.lifecycle),
      )
      .subscribe(() => {
        let route = this.router.routerState.root;
        while (route.firstChild) route = route.firstChild;
        const title = route.snapshot.data['title'];
        if (typeof title === 'string') document.title = title;
      });
  }
}
