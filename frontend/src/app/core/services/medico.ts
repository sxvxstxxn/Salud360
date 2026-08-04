import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment'; // 👈 Asegúrate de ajustar los puntos según la ruta donde esté tu archivo

export interface Medico {
  id_medico?: number;
  cedula: string;
  nombres: string;
  apellidos: string;
  telefono: string;
  correo_electronico?: string;
  correo?: string;
  numero_licencia: string;
  id_especialidad?: number;
  especialidades?: string;
  estado?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class MedicoService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/medicos`; // 👈 Usamos la URL dinámica

  getMedicos(): Observable<Medico[]> {
    return this.http.get<Medico[]>(this.apiUrl);
  }

  crearMedico(medico: Medico): Observable<any> {
    return this.http.post(this.apiUrl, medico);
  }

  actualizarMedico(id: number, medico: Partial<Medico>): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}`, medico);
  }

  desactivarMedico(id: number): Observable<any> {
    return this.http.patch(`${this.apiUrl}/${id}/desactivar`, {});
  }

  // Obtener los horarios de un médico
  getHorarios(idMedico: number) {
    return this.http.get<any[]>(`${this.apiUrl}/${idMedico}/horarios`);
  }

  // Guardar los nuevos horarios
  guardarHorarios(idMedico: number, horarios: any[]) {
    return this.http.post(`${this.apiUrl}/${idMedico}/horarios`, { horarios });
  }
}