import { Component, OnInit, DestroyRef, inject } from '@angular/core';
import { CommonModule, DatePipe, NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { Auth } from '../../../core/services/auth';
import {
  Attendance as AttendanceService,
  AttendanceRecord,
  AttendanceStatus,
} from '../../../core/services/attendance';

@Component({
  selector: 'app-attendance',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, NgClass],
  templateUrl: './attendance.html',
  styleUrl: './attendance.scss',
})
export class Attendance implements OnInit {
  private destroyRef = inject(DestroyRef);

  isManager = false;
  isLoading = false;
  errorMessage = '';

  records: AttendanceRecord[] = [];
  filteredRecords: AttendanceRecord[] = [];

  startDate = '';
  endDate = '';
  selectedStatus = 'ALL';
  searchTerm = '';

  constructor(
    private auth: Auth,
    private attendanceService: AttendanceService,
  ) {}

  ngOnInit(): void {
    this.auth.currentUser$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((user) => {
        if (user) {
          this.isManager = user.role === 'MANAGER';
          this.loadAttendance();
        }
      });
  }

  loadAttendance(): void {
    this.isLoading = true;
    this.errorMessage = '';

    const request = this.isManager
      ? this.attendanceService.getManagerAttendance(
          this.startDate || undefined,
          this.endDate || undefined,
        )
      : this.attendanceService.getEmployeeHistory(
          this.startDate || undefined,
          this.endDate || undefined,
        );

    request
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (records) => {
          this.records = records;
          this.applyFilters();
          this.isLoading = false;
        },
        error: (error) => {
          this.isLoading = false;

          if (error.status === 401) {
            this.errorMessage =
              'Your session has expired. Please log in again.';
          } else if (error.status === 403) {
            this.errorMessage =
              'You do not have permission to view these records.';
          } else {
            this.errorMessage =
              'Unable to load attendance records. Please try again.';
          }
        },
      });
  }

  applyFilters(): void {
    const search = this.searchTerm.trim().toLowerCase();

    this.filteredRecords = this.records.filter((record) => {
      const matchesStatus =
        this.selectedStatus === 'ALL' ||
        record.status === this.selectedStatus;

      const matchesSearch =
        !search ||
        (record.employee_name || '').toLowerCase().includes(search);

      return matchesStatus && matchesSearch;
    });
  }

  onDateFilterChange(): void {
    this.loadAttendance();
  }

  clearFilters(): void {
    this.startDate = '';
    this.endDate = '';
    this.selectedStatus = 'ALL';
    this.searchTerm = '';
    this.loadAttendance();
  }

  getStatusLabel(status: AttendanceStatus): string {
    switch (status) {
      case 'IN_PROGRESS':
        return 'In Progress';
      case 'COMPLETED':
        return 'Completed';
      case 'INCOMPLETE':
        return 'Incomplete';
      default:
        return status;
    }
  }

  formatDuration(minutes: number | null): string {
    if (minutes === null || minutes === undefined) {
      return '--';
    }

    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    return `${hours}h ${remainingMinutes}m`;
  }

  get totalRecords(): number {
    return this.filteredRecords.length;
  }

  get completedRecords(): number {
    return this.filteredRecords.filter(
      (record) => record.status === 'COMPLETED',
    ).length;
  }

  get incompleteRecords(): number {
    return this.filteredRecords.filter(
      (record) => record.status === 'INCOMPLETE',
    ).length;
  }
}