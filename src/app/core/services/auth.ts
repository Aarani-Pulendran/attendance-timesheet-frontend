import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, tap, BehaviorSubject } from 'rxjs';

interface LoginRequest {
  username: string;
  password: string;
}

export interface TokenResponse {
  access: string;
  refresh: string;
}

export interface UserProfile {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  role: 'EMPLOYEE' | 'MANAGER';
  team: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class Auth {
  private readonly apiUrl = 'http://127.0.0.1:8000/api/auth';

  private currentUserSubject = new BehaviorSubject<UserProfile | null>(null);

  currentUser$ = this.currentUserSubject.asObservable();

  constructor(private http: HttpClient) {}

  login(credentials: LoginRequest): Observable<TokenResponse> {
    return this.http
      .post<TokenResponse>(`${this.apiUrl}/login/`, credentials)
      .pipe(
        tap((response) => {
          sessionStorage.setItem('access_token', response.access);
          sessionStorage.setItem('refresh_token', response.refresh);
        }),
      );
  }

  getCurrentUser(): Observable<UserProfile> {
    const token = this.getAccessToken();

    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`,
    });

    return this.http
      .get<UserProfile>(`${this.apiUrl}/me/`, { headers })
      .pipe(
        tap((user) => {
          this.currentUserSubject.next(user);
        }),
      );
  }

  setCurrentUser(user: UserProfile): void {
    this.currentUserSubject.next(user);
  }

  logout(): void {
    sessionStorage.removeItem('access_token');
    sessionStorage.removeItem('refresh_token');
    this.currentUserSubject.next(null);
  }

  getAccessToken(): string | null {
    return sessionStorage.getItem('access_token');
  }

  isAuthenticated(): boolean {
    return !!this.getAccessToken();
  }
}