import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment'; // Ajusta la ruta relativa de los puntos según la ubicación de tu carpeta core/services

@Injectable({
  providedIn: 'root'
})
export class PacienteService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/pacientes`;

  getPacientes(): Observable<any[]> {
    return this.http.get<any[]>(this.apiUrl);
  }
}