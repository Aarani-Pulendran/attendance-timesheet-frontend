import { Component, OnInit, DestroyRef, inject } from '@angular/core';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
  NavigationEnd,
} from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { Auth, UserProfile } from '../../core/services/auth';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout implements OnInit {
  pageTitle = 'Dashboard';

  user: UserProfile | null = null;

  isProfileMenuOpen = false;

  private destroyRef = inject(DestroyRef);

  constructor(
    private router: Router,
    private auth: Auth,
  ) {}

  ngOnInit(): void {
    this.auth.currentUser$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((user) => {
        this.user = user;
      });

    if (this.auth.isAuthenticated() && !this.user) {
      this.auth.getCurrentUser().subscribe({
        error: () => {
          this.auth.logout();
          this.router.navigate(['/login']);
        },
      });
    }

    this.updatePageTitle();

    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.updatePageTitle();
        this.isProfileMenuOpen = false;
      });
  }

  toggleProfileMenu(): void {
    this.isProfileMenuOpen = !this.isProfileMenuOpen;
  }

  get userInitials(): string {
    if (!this.user) {
      return '';
    }

    const name = this.user.full_name || this.user.username;

    return name
      .split(' ')
      .filter((part) => part.length > 0)
      .map((part) => part.charAt(0))
      .join('')
      .substring(0, 2)
      .toUpperCase();
  }

  get userRole(): string {
    if (!this.user) {
      return '';
    }

    return this.user.role === 'MANAGER' ? 'Manager' : 'Employee';
  }

  logout(): void {
    this.isProfileMenuOpen = false;
    this.auth.logout();
    this.router.navigate(['/login']);
  }

  private updatePageTitle(): void {
    const currentUrl = this.router.url.split('?')[0];

    const titles: Record<string, string> = {
      '/dashboard': 'Dashboard',
      '/attendance': 'Attendance',
      '/corrections': 'Corrections',
      '/manager': 'Manager Dashboard',
      '/manager/corrections': 'Correction Reviews',
      '/reports': 'Reports',
      '/settings': 'Settings',
    };

    this.pageTitle = titles[currentUrl] ?? 'Dashboard';
  }
}