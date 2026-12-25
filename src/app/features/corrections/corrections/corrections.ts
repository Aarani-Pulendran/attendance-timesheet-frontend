import { Component, OnInit, DestroyRef, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  Attendance as AttendanceService,
  AttendanceRecord,
} from '../../../core/services/attendance';

import {
  Corrections as CorrectionsService,
  CorrectionRequest,
} from '../../../core/services/corrections';

@Component({
  selector: 'app-corrections',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe],
  templateUrl: './corrections.html',
  styleUrl: './corrections.scss',
})
export class Corrections implements OnInit {
  private destroyRef = inject(DestroyRef);

  isLoading = false;
  isSubmitting = false;

  errorMessage = '';
  successMessage = '';

  attendanceRecords: AttendanceRecord[] = [];
  correctionRequests: CorrectionRequest[] = [];

  selectedAttendanceId: number | null = null;

  proposedClockIn = '';
  proposedClockOut = '';
  reason = '';

  constructor(
    private attendanceService: AttendanceService,
    private correctionsService: CorrectionsService,
  ) {}

  ngOnInit(): void {
    this.loadData();
  }

  // Summary counts
  get pendingCount(): number {
    return this.correctionRequests.filter(
      (request) => request.status === 'PENDING',
    ).length;
  }

  get approvedCount(): number {
    return this.correctionRequests.filter(
      (request) => request.status === 'APPROVED',
    ).length;
  }

  // Currently selected attendance record
  get selectedAttendance(): AttendanceRecord | undefined {
    return this.attendanceRecords.find(
      (record) => record.id === Number(this.selectedAttendanceId),
    );
  }

  // Load attendance records and correction requests
  loadData(): void {
    this.isLoading = true;
    this.errorMessage = '';

    let completedRequests = 0;

    const finishLoading = (): void => {
      completedRequests++;

      if (completedRequests === 2) {
        this.isLoading = false;
      }
    };

    this.attendanceService.getEmployeeHistory()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (records) => {
          this.attendanceRecords = records.filter(
            (record) =>
              record.status === 'COMPLETED' &&
              record.clock_out !== null,
          );

          finishLoading();
        },
        error: () => {
          this.errorMessage =
            'Unable to load attendance records. Please try again.';
          finishLoading();
        },
      });

    this.correctionsService.getEmployeeCorrections()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (requests) => {
          this.correctionRequests = requests;
          finishLoading();
        },
        error: () => {
          this.errorMessage =
            'Unable to load correction requests. Please try again.';
          finishLoading();
        },
      });
  }

  // Select attendance record and populate original timestamps
  selectAttendance(): void {
    const record = this.selectedAttendance;

    this.errorMessage = '';
    this.successMessage = '';

    if (!record) {
      this.proposedClockIn = '';
      this.proposedClockOut = '';
      return;
    }

    this.proposedClockIn = this.toLocalDateTime(
      record.original_clock_in || record.clock_in,
    );

    this.proposedClockOut = this.toLocalDateTime(
      record.original_clock_out || record.clock_out || '',
    );
  }

  // Convert UTC timestamp to local datetime input format
  private toLocalDateTime(value: string): string {
    if (!value) {
      return '';
    }

    const date = new Date(value);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');

    return `${year}-${month}-${day}T${hours}:${minutes}`;
  }

  // Check whether a pending correction already exists
  isPendingCorrection(record: AttendanceRecord): boolean {
    return this.correctionRequests.some(
      (request) =>
        request.attendance_session === record.id &&
        request.status === 'PENDING',
    );
  }

  // Submit correction request
  submitCorrection(): void {
    this.errorMessage = '';
    this.successMessage = '';

    if (!this.selectedAttendanceId) {
      this.errorMessage = 'Please select an attendance record.';
      return;
    }

    if (!this.proposedClockIn || !this.proposedClockOut) {
      this.errorMessage = 'Please enter both proposed timestamps.';
      return;
    }

    const clockIn = new Date(this.proposedClockIn);
    const clockOut = new Date(this.proposedClockOut);

    if (
      Number.isNaN(clockIn.getTime()) ||
      Number.isNaN(clockOut.getTime()) ||
      clockOut <= clockIn
    ) {
      this.errorMessage =
        'Proposed clock-out must be later than proposed clock-in.';
      return;
    }

    if (!this.reason.trim()) {
      this.errorMessage = 'Please provide a correction reason.';
      return;
    }

    const record = this.selectedAttendance;

    if (!record) {
      this.errorMessage = 'Selected attendance record was not found.';
      return;
    }

    if (this.isPendingCorrection(record)) {
      this.errorMessage =
        'A pending correction already exists for this attendance.';
      return;
    }

    this.isSubmitting = true;

    this.correctionsService.createCorrection({
      attendance_session: record.id,
      proposed_clock_in: clockIn.toISOString(),
      proposed_clock_out: clockOut.toISOString(),
      reason: this.reason.trim(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.successMessage = response.message;

          this.selectedAttendanceId = null;
          this.proposedClockIn = '';
          this.proposedClockOut = '';
          this.reason = '';

          this.isSubmitting = false;
          this.loadData();
        },
        error: (error) => {
          this.isSubmitting = false;

          const detail = error.error?.detail;

          if (typeof detail === 'string') {
            this.errorMessage = detail;
          } else if (typeof error.error === 'string') {
            this.errorMessage = error.error;
          } else {
            this.errorMessage =
              'Unable to submit correction request. Please check your details.';
          }
        },
      });
  }

  // Display readable correction status
  getStatusLabel(status: string): string {
    switch (status) {
      case 'PENDING':
        return 'Pending';

      case 'APPROVED':
        return 'Approved';

      case 'REJECTED':
        return 'Rejected';

      default:
        return status;
    }
  }
}