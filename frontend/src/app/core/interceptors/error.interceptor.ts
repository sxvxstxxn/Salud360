import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { Router } from '@angular/router';
import { AlertaService } from '../../shared/services/alerta.service'; // Asegúrate de que la ruta sea correcta

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  // Inyectamos los servicios necesarios
  const alertaService = inject(AlertaService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      let mensajeError = 'Ocurrió un error inesperado en el servidor.';

      if (error.error instanceof ErrorEvent) {
        // 1. Error del lado del cliente (ej. se cayó el internet o falló el navegador)
        mensajeError = `Error de red: ${error.error.message}`;
      } else {
        // 2. Error del lado del backend (Node.js o PostgreSQL)
        
        // Extraemos el mensaje de error que configuraste en res.status(...).json({ error: '...' })
        if (error.error && error.error.error) {
          mensajeError = error.error.error;
        } else {
          mensajeError = `Error HTTP ${error.status}: Problema de comunicación con el servidor`;
        }

        // 3. Manejo especial para errores de autenticación (Token expirado o credenciales inválidas)
        if (error.status === 401) {
          // Si el token expira mientras usan el sistema, los devolvemos al login
          // router.navigate(['/login']); 
        }
      }

      // 4. Disparamos la alerta visual en la pantalla
      alertaService.mostrarAlerta(mensajeError, 'danger');
      
      // Imprimimos en consola para depuración
      console.error('Interceptor capturó:', error);

      // Propagamos el error para que el componente también pueda reaccionar si lo necesita
      return throwError(() => new Error(mensajeError));
    })
  );
};