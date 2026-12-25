import {
  Component,
  DestroyRef,
  OnInit,
  inject,
} from '@angular/core';

import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  Corrections,
  CorrectionRequest,
} from '../../../core/services/corrections';

@Component({
  selector: 'app-manager-corrections',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe],
  templateUrl: './manager-corrections.html',
  styleUrl: './manager-corrections.scss',
})
export class ManagerCorrections implements OnInit {

  private destroyRef = inject(DestroyRef);

  requests: CorrectionRequest[] = [];

  comments: Record<number, string> = {};

  isLoading = false;
  processingId: number | null = null;

  errorMessage = '';
  successMessage = '';

  constructor(
    private correctionsService: Corrections,
  ) {}

  ngOnInit(): void {
    this.loadPendingCorrections();
  }

  loadPendingCorrections(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.correctionsService
      .getPendingCorrections()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.requests = data;
          this.isLoading = false;
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = this.getErrorMessage(error);
          this.isLoading = false;
        },
      });
  }

  reviewRequest(
    request: CorrectionRequest,
    action: 'APPROVE' | 'REJECT',
  ): void {

    if (this.processingId !== null) {
      return;
    }

    const comment = (this.comments[request.id] || '').trim();

    if (comment.length > 500) {
      this.errorMessage = 'Comment cannot exceed 500 characters.';
      return;
    }

    this.processingId = request.id;
    this.errorMessage = '';
    this.successMessage = '';

    this.correctionsService
      .reviewCorrection(request.id, action, comment)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.successMessage = response.message;

          delete this.comments[request.id];

          this.processingId = null;

          this.loadPendingCorrections();
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = this.getErrorMessage(error);
          this.processingId = null;
        },
      });
  }

  get pendingCount(): number {
    return this.requests.length;
  }

  private getErrorMessage(error: HttpErrorResponse): string {

    if (typeof error.error === 'string') {
      return error.error;
    }

    if (error.error?.detail) {
      return error.error.detail;
    }

    if (Array.isArray(error.error)) {
      return error.error.join(' ');
    }

    if (error.error && typeof error.error === 'object') {
      return Object.values(error.error)
        .flat()
        .join(' ');
    }

    return 'Unable to process the request. Please try again.';
  }
}