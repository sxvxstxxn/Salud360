import { Component, Output, EventEmitter, inject, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import Swal from 'sweetalert2';
import { RecepcionistaService, Recepcionista } from '../../../../../core/services/recepcionista';

@Component({
  selector: 'app-modal-form-recepcionista',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './modal-form-recepcionista.html'
})
export class ModalFormRecepcionistaComponent {
  @Output() recepcionistaGuardada = new EventEmitter<void>();
  @ViewChild('closeModalBtn') closeModalBtn!: ElementRef;

  private fb = inject(FormBuilder);
  private recepcionistaService = inject(RecepcionistaService);

  recepcionistaForm: FormGroup = this.fb.group({
    cedula: ['', [Validators.required, Validators.pattern('^[0-9]{10}$')]],
    nombres: ['', Validators.required],
    apellidos: ['', Validators.required],
    telefono: ['', Validators.required],
    correo_electronico: ['', [Validators.required, Validators.email]],
    contrasena: ['', [Validators.required, Validators.minLength(6)]],
    estado: [true, Validators.required] 
  });

  recepcionistaEditando: number | null = null;

  prepararNuevo() {
    this.recepcionistaEditando = null;
    this.recepcionistaForm.reset();
    this.recepcionistaForm.patchValue({ estado: true });
    
    this.recepcionistaForm.get('cedula')?.enable();
    this.recepcionistaForm.get('contrasena')?.setValidators([Validators.required, Validators.minLength(6)]);
    this.recepcionistaForm.get('contrasena')?.updateValueAndValidity();
  }

  prepararEdicion(recepcionista: Recepcionista) {
    this.recepcionistaEditando = recepcionista.id!;
    
    this.recepcionistaForm.patchValue({
      cedula: recepcionista.cedula,
      nombres: recepcionista.nombres,
      apellidos: recepcionista.apellidos,
      telefono: recepcionista.telefono,
      correo_electronico: recepcionista.correo,
      estado: (recepcionista as any).estado !== false
    });

    this.recepcionistaForm.get('cedula')?.disable();
    this.recepcionistaForm.get('contrasena')?.clearValidators();
    this.recepcionistaForm.get('contrasena')?.setValue(''); 
    this.recepcionistaForm.get('contrasena')?.updateValueAndValidity();
  }
guardarRecepcionista() {
    if (this.recepcionistaForm.valid) {
      const datosFormulario = this.recepcionistaForm.getRawValue();

      if (this.recepcionistaEditando) {
        delete datosFormulario.contrasena; 
        this.recepcionistaService.actualizarRecepcionista(this.recepcionistaEditando, datosFormulario).subscribe({
          next: () => this.finalizarGuardado('¡Recepcionista actualizada exitosamente!'),
          error: (err) => this.mostrarError(err)
        });
      } else {
        this.recepcionistaService.crearRecepcionista(datosFormulario).subscribe({
          next: () => this.finalizarGuardado('¡Recepcionista registrada en el sistema!'),
          error: (err) => this.mostrarError(err)
        });
      }
    } else {
      // --- NUEVA LÓGICA DE ALERTA DE ERRORES ---
      const controles = this.recepcionistaForm.controls;
      let errores = [];

      if (controles['cedula'].invalid) errores.push('Cédula (requiere 10 dígitos) y es un campo unico');
      if (controles['nombres'].invalid) errores.push('Nombres');
      if (controles['apellidos'].invalid) errores.push('Apellidos');
      if (controles['correo_electronico'].invalid) errores.push('Correo (formato inválido)');
      if (controles['telefono'].invalid) errores.push('Teléfono');
      if (controles['contrasena'] && controles['contrasena'].invalid) errores.push('Contraseña (mínimo 6 caracteres)');

      Swal.fire({
        title: 'Formulario Incompleto',
        html: `<p class="text-muted">Por favor, revise los siguientes campos:</p>
               <b class="text-danger">${errores.join('<br>')}</b>`,
        icon: 'warning',
        confirmButtonColor: '#f8bb86'
      });
      
      // Esto fuerza a que Angular marque los campos en rojo si tienes validaciones CSS
      this.recepcionistaForm.markAllAsTouched(); 
    }
  }
  private finalizarGuardado(mensaje: string) {
    Swal.fire({
      title: 'Éxito',
      text: mensaje,
      icon: 'success',
      confirmButtonColor: '#58a06e'
    });

    if (this.closeModalBtn) {
        this.closeModalBtn.nativeElement.click();
    }
    
    this.recepcionistaForm.reset();
    this.recepcionistaEditando = null;
    this.recepcionistaGuardada.emit(); 
  }

  private mostrarError(err: any) {
    console.error('Error de operación:', err);
    Swal.fire('Error', 'Hubo un problema al procesar la solicitud.', 'error');
  }
}