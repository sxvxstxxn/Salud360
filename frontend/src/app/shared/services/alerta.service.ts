import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

// Definimos la estructura exacta que tendrá cada mensaje
export interface MensajeAlerta {
  texto: string;
  tipo: 'success' | 'danger' | 'warning' | 'info'; // Clases de color de Bootstrap
}

@Injectable({
  providedIn: 'root' // Esto hace que el servicio sea global y único en toda la app
})
export class AlertaService {
  
  // Subject es un tipo especial de Observable que permite emitir nuevos valores
  private alertaSubject = new Subject<MensajeAlerta>();
  
  // Exponemos el Subject como un Observable de solo lectura para que los componentes se suscriban
  alerta$ = this.alertaSubject.asObservable();

  constructor() { }

  /**
   * Método que llamarán los componentes o interceptores para mostrar un mensaje
   * @param texto El mensaje que verá el usuario
   * @param tipo El color de la alerta (por defecto será azul 'info')
   */
  mostrarAlerta(texto: string, tipo: 'success' | 'danger' | 'warning' | 'info' = 'info') {
    this.alertaSubject.next({ texto, tipo });
  }
}