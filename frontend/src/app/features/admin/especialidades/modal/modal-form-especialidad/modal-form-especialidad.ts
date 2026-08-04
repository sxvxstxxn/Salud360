import { Component, Output, EventEmitter, inject, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import Swal from 'sweetalert2';
import { EspecialidadService, Especialidad } from '../../../../../core/services/especialidad';

@Component({
  selector: 'app-modal-form-especialidad',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './modal-form-especialidad.html'
})
export class ModalFormEspecialidadComponent {
  @Output() especialidadGuardada = new EventEmitter<void>();
  @ViewChild('closeModalBtn') closeModalBtn!: ElementRef;

  private fb = inject(FormBuilder);
  private especialidadService = inject(EspecialidadService);

  especialidadForm: FormGroup = this.fb.group({
    nombre: ['', Validators.required],
    descripcion: [''],
    estado: [true, Validators.required] 
  });

  especialidadEditando: number | null = null;

  prepararNuevo() {
    this.especialidadEditando = null;
    this.especialidadForm.reset();
    this.especialidadForm.patchValue({ estado: true });
  }

  prepararEdicion(esp: Especialidad) {
    this.especialidadEditando = esp.id_especialidad!;
    
    this.especialidadForm.patchValue({
      nombre: esp.nombre,
      descripcion: esp.descripcion,
      estado: (esp as any).estado !== false
    });
  }

  guardarEspecialidad() {
    if (this.especialidadForm.valid) {
      const datosFormulario = this.especialidadForm.getRawValue();

      if (this.especialidadEditando) {
        this.especialidadService.actualizarEspecialidad(this.especialidadEditando, datosFormulario).subscribe({
          next: () => this.finalizarGuardado('¡Especialidad actualizada exitosamente!'),
          error: (err) => this.mostrarError(err)
        });
      } else {
        this.especialidadService.crearEspecialidad(datosFormulario).subscribe({
          next: () => this.finalizarGuardado('¡Especialidad registrada en el sistema!'),
          error: (err) => this.mostrarError(err)
        });
      }
    } else {
      // --- LÓGICA DE ALERTA DE ERRORES ---
      const controles = this.especialidadForm.controls;
      let errores = [];

      if (controles['nombre'].invalid) errores.push('Nombre de la especialidad');

      Swal.fire({
        title: 'Formulario Incompleto',
        html: `<p class="text-muted">Por favor, revise los siguientes campos obligatorios:</p>
               <b class="text-danger">${errores.join('<br>')}</b>`,
        icon: 'warning',
        confirmButtonColor: '#f8bb86'
      });
      
      this.especialidadForm.markAllAsTouched(); 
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
    
    this.especialidadForm.reset();
    this.especialidadEditando = null;
    this.especialidadGuardada.emit(); 
  }

  private mostrarError(err: any) {
    console.error('Error de operación:', err);
    Swal.fire('Error', 'Hubo un problema al procesar la solicitud.', 'error');
  }
}