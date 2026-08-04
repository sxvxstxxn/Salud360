import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment'; // 👈 Asegúrate de ajustar los puntos según la ruta exacta de tu archivo

export interface Recepcionista {
  id?: number; 
  cedula: string;
  nombres: string;
  apellidos: string;
  telefono: string;
  correo: string; 
  correo_electronico?: string; 
  contrasena?: string; 
  estado?: boolean; 
  sexo?: string; 
}

@Injectable({
  providedIn: 'root'
})
export class RecepcionistaService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/recepcionistas`; // 👈 Usamos la URL dinámica

  getRecepcionistas(): Observable<Recepcionista[]> {
    return this.http.get<Recepcionista[]>(this.apiUrl);
  }

  crearRecepcionista(recepcionista: Recepcionista): Observable<any> {
    return this.http.post(this.apiUrl, recepcionista);
  }

  actualizarRecepcionista(id: number, recepcionista: Partial<Recepcionista>): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}`, recepcionista);
  }

  desactivarRecepcionista(id: number): Observable<any> {
    return this.http.patch(`${this.apiUrl}/${id}/desactivar`, {});
  }
}