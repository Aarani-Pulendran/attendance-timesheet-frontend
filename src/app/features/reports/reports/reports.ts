import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { Attendance, AttendanceRecord, AttendanceStatus } from '../../../core/services/attendance';
import { Auth } from '../../../core/services/auth';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './reports.html',
  styleUrl: './reports.scss',
})
export class Reports implements OnInit {
  records: AttendanceRecord[] = [];

  userRole: 'EMPLOYEE' | 'MANAGER' | null = null;

  startDate = '';
  endDate = '';
  selectedStatus: AttendanceStatus | '' = '';

  loading = false;
  exporting = false;

  errorMessage = '';
  successMessage = '';

  constructor(
    private attendanceService: Attendance,
    private auth: Auth,
  ) {}

  ngOnInit(): void {
    this.loadCurrentUser();
  }

  // Get the logged-in user's role.
  loadCurrentUser(): void {
    this.loading = true;
    this.errorMessage = '';

    this.auth.getCurrentUser().subscribe({
      next: (user) => {
        this.userRole = user.role;
        this.loadReports();
      },
      error: (error) => {
        this.loading = false;
        this.errorMessage =
          error.error?.detail ||
          'Unable to load user information. Please login again.';
      },
    });
  }

  // Load employee or manager attendance report.
  loadReports(): void {
    if (!this.userRole) {
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.successMessage = '';

    const status = this.selectedStatus || undefined;
    const startDate = this.startDate || undefined;
    const endDate = this.endDate || undefined;

    const request =
      this.userRole === 'MANAGER'
        ? this.attendanceService.getManagerAttendance(
            startDate,
            endDate,
            status,
          )
        : this.attendanceService.getEmployeeHistory(
            startDate,
            endDate,
            status,
          );

    request.subscribe({
      next: (records) => {
        this.records = records;
        this.loading = false;
      },
      error: (error) => {
        this.records = [];
        this.loading = false;

        this.errorMessage =
          error.error?.detail ||
          error.error?.message ||
          'Unable to load attendance reports.';
      },
    });
  }

  // Apply selected filters.
  applyFilters(): void {
    if (
      this.startDate &&
      this.endDate &&
      this.startDate > this.endDate
    ) {
      this.errorMessage = 'Start date cannot be after end date.';
      return;
    }

    this.loadReports();
  }

  // Clear all filters.
  clearFilters(): void {
    this.startDate = '';
    this.endDate = '';
    this.selectedStatus = '';

    this.loadReports();
  }

  // Export the currently filtered report as CSV.
  exportCSV(): void {
    if (this.exporting) {
      return;
    }

    this.exporting = true;
    this.errorMessage = '';
    this.successMessage = '';

    const status = this.selectedStatus || undefined;

    this.attendanceService
      .exportReport(
        this.startDate || undefined,
        this.endDate || undefined,
        status,
      )
      .subscribe({
        next: (blob) => {
          const url = window.URL.createObjectURL(blob);
          const link = document.createElement('a');

          link.href = url;
          link.download = 'attendance_report.csv';

          document.body.appendChild(link);
          link.click();

          document.body.removeChild(link);
          window.URL.revokeObjectURL(url);

          this.exporting = false;
          this.successMessage = 'Attendance report exported successfully.';
        },
        error: (error) => {
          this.exporting = false;

          this.errorMessage =
            error.error?.detail ||
            'Unable to export attendance report.';
        },
      });
  }

  // Summary calculations.
  get totalRecords(): number {
    return this.records.length;
  }

  get completedCount(): number {
    return this.records.filter(
      (record) => record.status === 'COMPLETED',
    ).length;
  }

  get incompleteCount(): number {
    return this.records.filter(
      (record) =>
        record.status === 'INCOMPLETE' ||
        record.missing_clock_out,
    ).length;
  }

  get activeCount(): number {
    return this.records.filter(
      (record) => record.status === 'IN_PROGRESS',
    ).length;
  }

  get totalWorkingMinutes(): number {
    return this.records.reduce(
      (total, record) => total + (record.working_minutes ?? 0),
      0,
    );
  }

  // Convert minutes into hours and minutes.
  formatDuration(minutes: number | null): string {
    if (minutes === null || minutes === undefined) {
      return '—';
    }

    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    return `${hours}h ${remainingMinutes}m`;
  }

  // Get the number of breaks in an attendance session.
  getBreakCount(record: AttendanceRecord): number {
    return record.breaks?.length ?? 0;
  }

  // Calculate total completed break duration.
  getBreakMinutes(record: AttendanceRecord): number {
    if (!record.breaks?.length) {
      return 0;
    }

    return record.breaks.reduce((total, item) => {
      if (!item.break_start || !item.break_end) {
        return total;
      }

      const start = new Date(item.break_start).getTime();
      const end = new Date(item.break_end).getTime();

      if (end <= start) {
        return total;
      }

      return total + Math.floor((end - start) / 60000);
    }, 0);
  }

  // Display correction status.
  getCorrectionStatus(record: AttendanceRecord): string {
    return record.correction_status || 'No Request';
  }
}