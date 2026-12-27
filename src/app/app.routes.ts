import { Routes } from '@angular/router';
import { Body } from './body/body';

export const routes: Routes = [
  { path: '', component: Body, title: 'Consume the borgor' },
  {
    // Admin lives under /login so a single Cloudflare Zero Trust rule on /login*
    // protects the page, the auth server (/login/auth/v1) and the admin API (/login/api).
    path: 'login',
    loadComponent: () => import('./admin/admin-page').then((m) => m.AdminPage),
    title: 'Burger admin',
  },
  { path: '**', component: Body, title: 'Consume the borgor' },
];
