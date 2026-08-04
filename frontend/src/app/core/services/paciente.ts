import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Paciente } from '../models/paciente';
import { environment } from '../../environments/environment'; // 👈 Asegúrate de ajustar los puntos según la ruta exacta donde esté ubicado tu servicio

@Injectable({
  providedIn: 'root'
})
export class PacienteService {
  
  // Inyectamos el cliente HTTP nativo de Angular
  private http = inject(HttpClient);
  
  // La URL base dinámica usando el environment
  private apiUrl = `${environment.apiUrl}/pacientes`; // 👈 Usamos la URL dinámica

  /**
   * 1. Obtener todos los pacientes (GET)
   * Retorna un arreglo de objetos que cumplen con la interfaz Paciente
   */
  getPacientes(): Observable<Paciente[]> {
    return this.http.get<Paciente[]>(this.apiUrl);
  }

  /**
   * 2. Obtener un paciente específico por su ID (GET)
   */
  getPacienteById(id: number): Observable<Paciente> {
    return this.http.get<Paciente>(`${this.apiUrl}/${id}`);
  }

  /**
   * 3. Crear un nuevo paciente (POST)
   * Dispara la transacción en PostgreSQL que inserta en 'persona' y 'paciente'
   */
  crearPaciente(paciente: Paciente): Observable<any> {
    return this.http.post(this.apiUrl, paciente);
  }

  /**
   * 4. Actualizar un paciente (PUT)
   * Usamos Partial<Paciente> porque podríamos enviar solo algunos campos 
   * (ej. solo el teléfono y la dirección) sin necesidad de enviar todo el objeto.
   */
  actualizarPaciente(id: number, paciente: Partial<Paciente>): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}`, paciente);
  }

  /**
   * 5. Desactivar un paciente - Borrado lógico (PATCH)
   */
  desactivarPaciente(id: number): Observable<any> {
    // Mandamos un cuerpo vacío {} ya que el ID va en la URL
    return this.http.patch(`${this.apiUrl}/${id}/desactivar`, {});
  }
}