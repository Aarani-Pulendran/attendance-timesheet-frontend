import { Routes } from '@angular/router';
import { managerGuard } from './core/guards/manager.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login/login').then(
        (m) => m.Login
      ),
  },
  {
    path: '',
    loadComponent: () =>
      import('./layout/main-layout/main-layout').then(
        (m) => m.MainLayout
      ),
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/employee-dashboard/dashboard/dashboard').then(
            (m) => m.Dashboard
          ),
      },
      {
        path: 'attendance',
        loadComponent: () =>
          import('./features/attendance/attendance/attendance').then(
            (m) => m.Attendance
          ),
      },
      {
        path: 'corrections',
        loadComponent: () =>
          import('./features/corrections/corrections/corrections').then(
            (m) => m.Corrections
          ),
      },
      {
        path: 'manager',
        canActivate: [managerGuard],
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./features/manager-dashboard/manager-dashboard/manager-dashboard').then(
                (m) => m.ManagerDashboard
              ),
          },
          {
            path: 'corrections',
            loadComponent: () =>
              import('./features/manager-corrections/manager-corrections/manager-corrections').then(
                (m) => m.ManagerCorrections
              ),
          },
        ],
      },
      {
        path: 'reports',
        loadComponent: () =>
          import('./features/reports/reports/reports').then(
            (m) => m.Reports
          ),
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'dashboard',
  },
];