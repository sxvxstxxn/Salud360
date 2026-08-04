import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../../core/services/auth';
import { environment } from '../../../environments/environment'; // Ajusta los puntos relativos según la ubicación de tu carpeta de componentes

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './navbar.html'
})
export class Navbar implements OnInit {
  private router = inject(Router);
  private authService = inject(AuthService);
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);
  private apiUrl = environment.apiUrl;
  
  nombreUsuario: string = 'Usuario';
  rolUsuario: string = '';

  ngOnInit() {
    const usuario = this.authService.getUsuarioLogueado();
    
    if (usuario) {
      this.rolUsuario = usuario.rol_usuario || localStorage.getItem('rol') || '';
      
      if (this.rolUsuario === 'Admin') {
        this.nombreUsuario = 'AD Admin';
      } else if (this.rolUsuario === 'Medico') {
        this.cargarPerfilMedico(usuario.id_usuario);
      } else if (this.rolUsuario === 'Recepcionista') {
        this.cargarPerfilRecepcionista(usuario.id_usuario);
      }
    }
  }

  cargarPerfilMedico(idUsuario: number) {
    this.http.get<any>(`${this.apiUrl}/medico/perfil/${idUsuario}`).subscribe({
      next: (data) => {
        if (data && data.nombres) {
          this.nombreUsuario = `Dr/a. ${data.nombres} ${data.apellidos}`;
          this.cdr.detectChanges(); 
        }
      },
      error: (err) => {
        console.error('No se pudo cargar el perfil para el navbar', err);
        this.nombreUsuario = 'Dr. Médico';
        this.cdr.detectChanges();
      }
    });
  }

  cargarPerfilRecepcionista(idUsuario: number) {
    this.http.get<any>(`${this.apiUrl}/recepcionista/perfil/${idUsuario}`).subscribe({
      next: (data) => {
        if (data && data.nombres) {
          this.nombreUsuario = `${data.nombres} ${data.apellidos}`;
          this.cdr.detectChanges();
        } else {
          this.nombreUsuario = 'Recepcionista';
        }
      },
      error: (err) => {
        console.error('No se pudo cargar el perfil del recepcionista para el navbar', err);
        this.nombreUsuario = 'Recepcionista';
        this.cdr.detectChanges();
      }
    });
  }

  cerrarSesion() {
    this.authService.cerrarSesion();
    this.router.navigate(['/login']);
  }
}