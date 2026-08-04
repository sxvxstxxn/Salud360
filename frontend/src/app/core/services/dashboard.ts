import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment'; // 👈 Importas el entorno

export interface EstadisticasDashboard {
  pacientesAtendidos: number;
  citasHoy: number;
  especialidades: number;
}

@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/dashboard/estadisticas`; // 👈 Usas la URL dinámica

  getEstadisticas(): Observable<EstadisticasDashboard> {
    return this.http.get<EstadisticasDashboard>(this.apiUrl);
  }
}