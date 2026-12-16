import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Topbar } from './topbar';
import { BottomNav } from './bottom-nav';

@Component({
  selector: 'app-cashier-shell',
  imports: [RouterOutlet, Topbar, BottomNav],
  template: `
    <app-topbar />
    <main>
      <router-outlet />
    </main>
    <app-bottom-nav kind="cashier" />
  `,
})
export class CashierShell {}
