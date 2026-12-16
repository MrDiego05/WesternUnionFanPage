import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/guards/auth.guards';
import { ClientShell } from './shared/client-shell';
import { CashierShell } from './shared/cashier-shell';

export const routes: Routes = [
  {
    path: '',
    title: 'WU-Digital Core | Western Union',
    loadComponent: () => import('./features/landing/landing.page').then((m) => m.LandingPage),
  },
  {
    path: 'login',
    title: 'Iniciar Sesión | Western Union',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'registro',
    title: 'Crear Cuenta | Western Union',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register.page').then((m) => m.RegisterPage),
  },
  {
    path: 'rastreo',
    title: 'Rastrear envío | Western Union',
    loadComponent: () =>
      import('./features/public/public-tracking.page').then((m) => m.PublicTrackingPage),
  },
  {
    path: 'agencias',
    title: 'Agencias | Western Union',
    loadComponent: () => import('./features/public/agencies.page').then((m) => m.AgenciesPage),
  },
  {
    path: 'app',
    component: ClientShell,
    canActivate: [roleGuard('client')],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      {
        path: 'inicio',
        title: 'Inicio | WU-Digital',
        loadComponent: () => import('./features/client/home.page').then((m) => m.HomePage),
      },
      {
        path: 'transferir',
        title: 'Transferir Dinero | WU-Digital',
        loadComponent: () => import('./features/client/transfer.page').then((m) => m.TransferPage),
      },
      {
        path: 'retiros',
        title: 'Rastreo y Retiro | WU-Digital',
        loadComponent: () => import('./features/client/client-tracking.page').then((m) => m.ClientTrackingPage),
      },
      {
        path: 'movimientos',
        title: 'Movimientos | WU-Digital',
        loadComponent: () => import('./features/client/movements.page').then((m) => m.MovementsPage),
      },
      {
        path: 'perfil',
        title: 'Mi Perfil | WU-Digital',
        loadComponent: () => import('./features/client/profile.page').then((m) => m.ProfilePage),
      },
    ],
  },
  {
    path: 'cajero',
    component: CashierShell,
    canActivate: [roleGuard('agent')],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./features/cashier/cashier-home.page').then((m) => m.CashierHomePage),
      },
      {
        path: 'cobro',
        title: 'Cobro MTCN | Portal Cajero',
        loadComponent: () => import('./features/cashier/payout.page').then((m) => m.PayoutPage),
      },
      {
        path: 'envio',
        title: 'Emisión de Envío | Portal Cajero',
        loadComponent: () => import('./features/cashier/agent-send.page').then((m) => m.AgentSendPage),
      },
      {
        path: 'arqueo',
        title: 'Arqueo y Cierre | Portal Cajero',
        loadComponent: () => import('./features/cashier/close-shift.page').then((m) => m.CloseShiftPage),
      },
      {
        path: 'perfil',
        title: 'Perfil Cajero | Portal Cajero',
        loadComponent: () => import('./features/cashier/cashier-profile.page').then((m) => m.CashierProfilePage),
      },
    ],
  },
  {
    path: 'cumplimiento',
    title: 'Panel de Cumplimiento | WU-Digital',
    canActivate: [roleGuard('compliance')],
    loadComponent: () => import('./features/compliance/compliance.page').then((m) => m.CompliancePage),
  },
  {
    path: '**',
    title: 'Página no encontrada | Western Union',
    loadComponent: () => import('./features/public/not-found.page').then((m) => m.NotFoundPage),
  },
];
