import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment'; // 👈 Asegúrate de ajustar los puntos de la ruta según dónde tengas guardado este servicio

// Es una buena práctica definir las interfaces en el mismo archivo o en una carpeta models
export interface Especialidad {
  id_especialidad?: number;
  nombre: string;
  descripcion: string;
  estado?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class EspecialidadService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/especialidades`; // 👈 Usamos la URL dinámica

  getEspecialidades(): Observable<Especialidad[]> {
    return this.http.get<Especialidad[]>(this.apiUrl);
  }

  crearEspecialidad(especialidad: Especialidad): Observable<any> {
    return this.http.post(this.apiUrl, especialidad);
  }

  actualizarEspecialidad(id: number, especialidad: Partial<Especialidad>): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}`, especialidad);
  }

  desactivarEspecialidad(id: number): Observable<any> {
    return this.http.patch(`${this.apiUrl}/${id}/desactivar`, {});
  }
}