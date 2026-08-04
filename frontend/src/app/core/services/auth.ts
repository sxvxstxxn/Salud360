import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment'; // 👈 1. Importas el entorno

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/auth`; // 👈 2. Usas la URL dinámica de environment

  login(credenciales: { correo: string; contrasena: string }): Observable<any> {
    return this.http.post(`${this.apiUrl}/login`, credenciales);
  }

  // Toda la lógica de almacenamiento vive aquí en el servicio
  guardarSesion(token: string, usuario: any) {
    localStorage.setItem('token', token);
    localStorage.setItem('usuario', JSON.stringify(usuario));
    localStorage.setItem('rol', usuario.rol_usuario);
  }

  getUsuarioLogueado() {
    const usuarioStr = localStorage.getItem('usuario');
    return usuarioStr ? JSON.parse(usuarioStr) : null;
  }

  // Método auxiliar requerido por la agenda unificada
  getUsuarioActual() {
    return this.getUsuarioLogueado();
  }

  getIdUsuario(): number | null {
    const usuario = this.getUsuarioLogueado();
    return usuario ? usuario.id_usuario : null;
  }

  // Obtener el rol del usuario directamente desde localStorage o el objeto
  getRol(): string {
    return localStorage.getItem('rol') || '';
  }

  cerrarSesion() {
    localStorage.clear();
  }
}