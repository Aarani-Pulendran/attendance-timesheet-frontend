
import { Injectable } from '@angular/core';
import {
  HttpClient,
  HttpHeaders,
  HttpParams,
} from '@angular/common/http';
import { Observable } from 'rxjs';

import { Auth } from './auth';

export type AttendanceStatus =
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'INCOMPLETE';

export interface AttendanceBreak {
  break_start: string;
  break_end: string | null;
}

export interface AttendanceRecord {
  id: number;
  employee: number;
  employee_name: string;
  original_clock_in: string | null;
  original_clock_out: string | null;
  effective_clock_in: string;
  effective_clock_out: string | null;
  clock_in: string;
  clock_out: string | null;
  status: AttendanceStatus;
  working_minutes: number | null;
  daily_working_minutes: number | null;
  has_incomplete_session: boolean;
  breaks: AttendanceBreak[];
  missing_clock_out: boolean;
  correction_status: string | null;
}

export interface AttendanceActionResponse {
  message: string;
  attendance: AttendanceRecord;
}

export interface BreakActionResponse {
  message: string;
  break: AttendanceBreak;
}

@Injectable({
  providedIn: 'root',
})
export class Attendance {
  private readonly apiUrl = 'http://127.0.0.1:8000/api';

  constructor(
    private http: HttpClient,
    private auth: Auth,
  ) {}

  // Get JWT authentication headers.
  private getAuthHeaders(): HttpHeaders {
    const token = this.auth.getAccessToken();

    if (!token) {
      return new HttpHeaders();
    }

    return new HttpHeaders({
      Authorization: `Bearer ${token}`,
    });
  }

  // Get employee attendance history with filters.
  getEmployeeHistory(
    startDate?: string,
    endDate?: string,
    status?: AttendanceStatus,
  ): Observable<AttendanceRecord[]> {
    let params = new HttpParams();

    if (startDate) {
      params = params.set('start_date', startDate);
    }

    if (endDate) {
      params = params.set('end_date', endDate);
    }

    if (status) {
      params = params.set('status', status);
    }

    return this.http.get<AttendanceRecord[]>(
      `${this.apiUrl}/reports/employee/history/`,
      {
        params,
        headers: this.getAuthHeaders(),
      },
    );
  }

  // Get manager team attendance with filters.
  getManagerAttendance(
    startDate?: string,
    endDate?: string,
    status?: AttendanceStatus,
  ): Observable<AttendanceRecord[]> {
    let params = new HttpParams();

    if (startDate) {
      params = params.set('start_date', startDate);
    }

    if (endDate) {
      params = params.set('end_date', endDate);
    }

    if (status) {
      params = params.set('status', status);
    }

    return this.http.get<AttendanceRecord[]>(
      `${this.apiUrl}/reports/manager/team/`,
      {
        params,
        headers: this.getAuthHeaders(),
      },
    );
  }

  // Export attendance report as CSV.
  exportReport(
    startDate?: string,
    endDate?: string,
    status?: AttendanceStatus,
  ): Observable<Blob> {
    let params = new HttpParams();

    if (startDate) {
      params = params.set('start_date', startDate);
    }

    if (endDate) {
      params = params.set('end_date', endDate);
    }

    if (status) {
      params = params.set('status', status);
    }

    return this.http.get(
      `${this.apiUrl}/reports/export/`,
      {
        params,
        headers: this.getAuthHeaders(),
        responseType: 'blob',
      },
    );
  }

  // Employee clock-in.
  clockIn(): Observable<AttendanceActionResponse> {
    return this.http.post<AttendanceActionResponse>(
      `${this.apiUrl}/attendance/clock-in/`,
      {},
      {
        headers: this.getAuthHeaders(),
      },
    );
  }

  // Employee clock-out.
  clockOut(): Observable<AttendanceActionResponse> {
    return this.http.post<AttendanceActionResponse>(
      `${this.apiUrl}/attendance/clock-out/`,
      {},
      {
        headers: this.getAuthHeaders(),
      },
    );
  }

  // Start break.
  startBreak(): Observable<BreakActionResponse> {
    return this.http.post<BreakActionResponse>(
      `${this.apiUrl}/attendance/break-start/`,
      {},
      {
        headers: this.getAuthHeaders(),
      },
    );
  }

  // End break.
  endBreak(): Observable<BreakActionResponse> {
    return this.http.post<BreakActionResponse>(
      `${this.apiUrl}/attendance/break-end/`,
      {},
      {
        headers: this.getAuthHeaders(),
      },
    );
  }
}
