import { Component } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';

import { Auth } from '../../../core/services/auth';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  isSubmitting = false;
  errorMessage = '';

  loginForm;

  constructor(
    private fb: FormBuilder,
    private auth: Auth,
    private router: Router,
  ) {
    this.loginForm = this.fb.nonNullable.group({
      username: ['', Validators.required],
      password: ['', Validators.required],
    });
  }

  onSubmit(): void {
    this.errorMessage = '';

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;

    this.auth.login(this.loginForm.getRawValue()).subscribe({
      next: () => {
        this.auth.getCurrentUser().subscribe({
          next: () => {
            this.isSubmitting = false;
            this.router.navigate(['/dashboard']);
          },
          error: () => {
            this.isSubmitting = false;
            this.auth.logout();
            this.errorMessage =
              'Unable to load your profile. Please try again.';
          },
        });
      },
      error: (error) => {
        this.isSubmitting = false;

        if (error.status === 401) {
          this.errorMessage = 'Invalid username or password.';
        } else if (error.status === 0) {
          this.errorMessage =
            'Unable to connect to the server. Please try again.';
        } else {
          this.errorMessage =
            'Login failed. Please try again later.';
        }
      },
    });
  }
}