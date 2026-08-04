import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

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
  private apiUrl = 'http://localhost:3000/api/especialidades';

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