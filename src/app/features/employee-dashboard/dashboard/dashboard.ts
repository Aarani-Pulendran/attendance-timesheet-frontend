import {
  Component,
  DestroyRef,
  OnInit,
  inject,
} from '@angular/core';

import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';

import {
  interval,
  Observable,
} from 'rxjs';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  Auth,
  UserProfile,
} from '../../../core/services/auth';

import {
  Attendance,
  AttendanceRecord,
} from '../../../core/services/attendance';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard implements OnInit {
  firstName = 'there';

  user: UserProfile | null = null;

  attendanceRecords: AttendanceRecord[] = [];
  todayRecords: AttendanceRecord[] = [];
  recentRecords: AttendanceRecord[] = [];

  currentAttendance: AttendanceRecord | null = null;

  isLoading = true;
  isSubmitting = false;
  errorMessage = '';

  currentTime = Date.now();

  private destroyRef = inject(DestroyRef);

  constructor(
    private auth: Auth,
    private attendance: Attendance,
  ) {}

  ngOnInit(): void {
    this.auth.currentUser$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((user) => {
        if (user) {
          this.user = user;
          this.firstName = user.first_name || user.username;

          this.loadAttendance();
        }
      });

    // Update current time every minute.
    // This keeps active working and break durations updated.
    interval(60000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.currentTime = Date.now();
      });
  }

  // Identify manager account.
  get isManager(): boolean {
    return this.user?.role === 'MANAGER';
  }

  // Count active attendance sessions.
  get activeSessionsCount(): number {
    return this.todayRecords.filter(
      (record) => record.status === 'IN_PROGRESS',
    ).length;
  }

  // Count completed attendance sessions.
  get completedSessionsCount(): number {
    return this.todayRecords.filter(
      (record) => record.status === 'COMPLETED',
    ).length;
  }

  // Identify the currently active attendance session.
  get activeAttendance(): AttendanceRecord | null {
    return (
      this.todayRecords.find(
        (record) => record.status === 'IN_PROGRESS',
      ) ?? null
    );
  }

  // Check whether there is an active break.
  get hasActiveBreak(): boolean {
    return !!this.activeAttendance?.breaks.some(
      (item) => !item.break_end,
    );
  }

  // Attendance status.
  get attendanceStatus(): string {
    if (!this.currentAttendance) {
      return 'Not Started';
    }

    if (this.currentAttendance.status === 'COMPLETED') {
      return 'Completed';
    }

    if (this.currentAttendance.status === 'INCOMPLETE') {
      return 'Incomplete';
    }

    return this.hasActiveBreak ? 'On Break' : 'Working';
  }

  // Calculate net working minutes.
  get workingMinutes(): number {
    if (!this.currentAttendance) {
      return 0;
    }

    const record = this.currentAttendance;

    // Use backend-calculated working time when available.
    if (record.working_minutes !== null) {
      return record.working_minutes;
    }

    const start = new Date(record.clock_in).getTime();

    const end = record.clock_out
      ? new Date(record.clock_out).getTime()
      : this.currentTime;

    let totalMinutes = Math.floor(
      (end - start) / 60000,
    );

    // Deduct completed and ongoing breaks.
    for (const item of record.breaks) {
      const breakStart = new Date(
        item.break_start,
      ).getTime();

      const breakEnd = item.break_end
        ? new Date(item.break_end).getTime()
        : this.currentTime;

      totalMinutes -= Math.floor(
        (breakEnd - breakStart) / 60000,
      );
    }

    return Math.max(0, totalMinutes);
  }

  // Calculate total break minutes.
  get breakMinutes(): number {
    if (!this.currentAttendance) {
      return 0;
    }

    let totalMinutes = 0;

    for (const item of this.currentAttendance.breaks) {
      const start = new Date(
        item.break_start,
      ).getTime();

      const end = item.break_end
        ? new Date(item.break_end).getTime()
        : this.currentTime;

      totalMinutes += Math.floor(
        (end - start) / 60000,
      );
    }

    return totalMinutes;
  }

  // Formatted working duration.
  get formattedWorkingTime(): string {
    return this.formatDuration(this.workingMinutes);
  }

  // Formatted break duration.
  get formattedBreakTime(): string {
    return this.formatDuration(this.breakMinutes);
  }

  // Clock-in time.
  get clockInTime(): string {
    return this.currentAttendance
      ? this.formatTime(this.currentAttendance.clock_in)
      : '--:--';
  }

  // Clock-out time.
  get clockOutTime(): string {
    if (!this.currentAttendance?.clock_out) {
      return '--:--';
    }

    return this.formatTime(
      this.currentAttendance.clock_out,
    );
  }

  // Check whether employee can clock in.
  get canClockIn(): boolean {
    return (
      !this.isManager &&
      !this.activeAttendance &&
      !this.isSubmitting
    );
  }

  // Check whether employee can clock out.
  get canClockOut(): boolean {
    return (
      !this.isManager &&
      !!this.activeAttendance &&
      !this.hasActiveBreak &&
      !this.isSubmitting
    );
  }

  // Check whether employee can start a break.
  get canStartBreak(): boolean {
    return (
      !this.isManager &&
      !!this.activeAttendance &&
      !this.hasActiveBreak &&
      !this.isSubmitting
    );
  }

  // Check whether employee can end a break.
  get canEndBreak(): boolean {
    return (
      !this.isManager &&
      !!this.activeAttendance &&
      this.hasActiveBreak &&
      !this.isSubmitting
    );
  }

  // Load attendance records from backend.
  loadAttendance(): void {
    if (!this.user) {
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    // Managers retrieve their own team's records.
    // Employees retrieve their own attendance history.
    const request = this.isManager
      ? this.attendance.getManagerAttendance()
      : this.attendance.getEmployeeHistory();

    request
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (records) => {
          this.attendanceRecords = records;

          const today = this.getLocalDate(
            new Date(),
          );

          // Sort records by latest clock-in time.
          const sortedRecords = [...records].sort(
            (a, b) =>
              new Date(b.clock_in).getTime() -
              new Date(a.clock_in).getTime(),
          );

          // Include today's records and active overnight sessions.
          this.todayRecords = sortedRecords.filter(
            (record) => {
              const clockInDate = this.getLocalDate(
                new Date(record.clock_in),
              );

              return (
                clockInDate === today ||
                record.status === 'IN_PROGRESS'
              );
            },
          );

          if (this.isManager) {
            // Managers do not have employee attendance actions here.
            this.currentAttendance = null;
          } else {
            // Prefer an active session.
            // Otherwise show the latest session from today.
            this.currentAttendance =
              this.todayRecords.find(
                (record) =>
                  record.status === 'IN_PROGRESS',
              ) ??
              this.todayRecords[0] ??
              null;
          }

          // Display the latest five attendance records.
          this.recentRecords = sortedRecords.slice(0, 5);

          this.isLoading = false;
        },

        error: (error: HttpErrorResponse) => {
          this.isLoading = false;

          if (error.status === 403) {
            this.errorMessage =
              'You do not have permission to view these records.';
          } else if (error.status === 400) {
            this.errorMessage =
              error.error?.detail ||
              'Unable to retrieve attendance records. Please check your account configuration.';
          } else {
            this.errorMessage =
              'Unable to load attendance information. Please try again.';
          }
        },
      });
  }

  // Clock-in action.
  clockIn(): void {
    this.performAction('clockIn');
  }

  // Clock-out action.
  clockOut(): void {
    this.performAction('clockOut');
  }

  // Start break action.
  startBreak(): void {
    this.performAction('startBreak');
  }

  // End break action.
  endBreak(): void {
    this.performAction('endBreak');
  }

  // Perform attendance actions.
  private performAction(
    action:
      | 'clockIn'
      | 'clockOut'
      | 'startBreak'
      | 'endBreak',
  ): void {
    if (this.isSubmitting || this.isManager) {
      return;
    }

    this.isSubmitting = true;
    this.errorMessage = '';

    let request: Observable<unknown>;

    switch (action) {
      case 'clockIn':
        request = this.attendance.clockIn();
        break;

      case 'clockOut':
        request = this.attendance.clockOut();
        break;

      case 'startBreak':
        request = this.attendance.startBreak();
        break;

      case 'endBreak':
        request = this.attendance.endBreak();
        break;
    }

    request
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting = false;
          this.loadAttendance();
        },

        error: (error: HttpErrorResponse) => {
          this.isSubmitting = false;

          const detail = error.error?.detail;

          this.errorMessage =
            detail ||
            error.error?.[0] ||
            'The attendance action failed. Please try again.';

          // Refresh the attendance data after an unsuccessful action.
          this.loadAttendance();
        },
      });
  }

  // Convert minutes into hours and minutes.
  formatDuration(minutes: number): string {
    const safeMinutes = Math.max(
      0,
      Math.floor(minutes),
    );

    const hours = Math.floor(
      safeMinutes / 60,
    );

    const remainingMinutes = safeMinutes % 60;

    return `${String(hours).padStart(2, '0')}h ${String(
      remainingMinutes,
    ).padStart(2, '0')}m`;
  }

  // Format timestamp.
  formatTime(value: string): string {
    return new Date(value).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  // Get local date in YYYY-MM-DD format.
  private getLocalDate(date: Date): string {
    const year = date.getFullYear();

    const month = String(
      date.getMonth() + 1,
    ).padStart(2, '0');

    const day = String(
      date.getDate(),
    ).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }
}