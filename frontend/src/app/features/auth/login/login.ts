import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './login.html'
})
export class Login {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);

  loginForm: FormGroup = this.fb.group({
    correo: ['', [Validators.required, Validators.email]],
    contrasena: ['', Validators.required]
  });

  mensajeError: string = '';

  ingresar() {
    if (this.loginForm.invalid) {
      this.mensajeError = 'Por favor, ingrese su correo y contraseña para continuar.';
      setTimeout(() => this.mensajeError = '', 3000);
      return; 
    }

    this.authService.login(this.loginForm.value).subscribe({
      next: (respuesta) => {
        // Delegamos el almacenamiento al servicio
        this.authService.guardarSesion(respuesta.token, respuesta.usuario);

        // Redirección según el rol
        if (respuesta.usuario.rol_usuario === 'Recepcionista') {
          this.router.navigate(['/recepcionista/agenda']);
        } else if (respuesta.usuario.rol_usuario === 'Medico') {
          this.router.navigate(['/medico/agenda']);
        } else if (respuesta.usuario.rol_usuario === 'Admin') {
          this.router.navigate(['/admin/inicio']);
        }
      },
      error: (err) => {
        this.mensajeError = 'Credenciales incorrectas. Verifique e intente nuevamente.';
        setTimeout(() => this.mensajeError = '', 3000);
      }
    });
  }
}