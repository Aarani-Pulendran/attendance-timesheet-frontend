import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

import { Auth } from './auth';

export type CorrectionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface CorrectionRequest {
  id: number;
  attendance_session: number;
  attendance_id: number;
  requested_by: number;
  employee_name: string;

  original_clock_in: string | null;
  original_clock_out: string | null;

  proposed_clock_in: string;
  proposed_clock_out: string;

  reason: string;
  status: CorrectionStatus;
  reviewed_by: number | null;
  reviewed_at: string | null;
  manager_comment: string;
  created_at: string;
  updated_at: string;
}

export interface CreateCorrectionRequest {
  attendance_session: number;
  proposed_clock_in: string;
  proposed_clock_out: string;
  reason: string;
}

export interface CorrectionActionResponse {
  message: string;
  correction: CorrectionRequest;
}

@Injectable({
  providedIn: 'root',
})
export class Corrections {
  private readonly apiUrl = 'http://127.0.0.1:8000/api/corrections';

  constructor(
    private http: HttpClient,
    private auth: Auth,
  ) {}

  private getAuthHeaders(): HttpHeaders {
    const token = this.auth.getAccessToken();

    if (!token) {
      return new HttpHeaders();
    }

    return new HttpHeaders({
      Authorization: `Bearer ${token}`,
    });
  }

  // Employee: Get own correction requests.
  getEmployeeCorrections(): Observable<CorrectionRequest[]> {
    return this.http.get<CorrectionRequest[]>(
      `${this.apiUrl}/employee/`,
      {
        headers: this.getAuthHeaders(),
      },
    );
  }

  // Employee: Submit correction request.
  createCorrection(
    data: CreateCorrectionRequest,
  ): Observable<CorrectionActionResponse> {
    return this.http.post<CorrectionActionResponse>(
      `${this.apiUrl}/employee/`,
      data,
      {
        headers: this.getAuthHeaders(),
      },
    );
  }

  // Manager: Get pending team correction requests.
  getPendingCorrections(): Observable<CorrectionRequest[]> {
    return this.http.get<CorrectionRequest[]>(
      `${this.apiUrl}/manager/pending/`,
      {
        headers: this.getAuthHeaders(),
      },
    );
  }

  // Manager: Approve or reject correction request.
  reviewCorrection(
    correctionId: number,
    action: 'APPROVE' | 'REJECT',
    comment: string,
  ): Observable<CorrectionActionResponse> {
    return this.http.post<CorrectionActionResponse>(
      `${this.apiUrl}/manager/${correctionId}/review/`,
      {
        action,
        comment,
      },
      {
        headers: this.getAuthHeaders(),
      },
    );
  }
}