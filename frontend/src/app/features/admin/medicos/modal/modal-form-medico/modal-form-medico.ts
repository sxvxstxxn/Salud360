import { Component, Input, Output, EventEmitter, inject, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import Swal from 'sweetalert2';
import { MedicoService, Medico } from '../../../../../core/services/medico';
import { Especialidad } from '../../../../../core/services/especialidad';

@Component({
  selector: 'app-modal-form-medico',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './modal-form-medico.html'
})
export class ModalFormMedicoComponent {
  @Input() especialidades: Especialidad[] = [];
  @Output() medicoGuardado = new EventEmitter<void>();
  @ViewChild('closeModalMedicoBtn') closeModalMedicoBtn!: ElementRef;

  private fb = inject(FormBuilder);
  private medicoService = inject(MedicoService);

  medicoForm: FormGroup = this.fb.group({
    cedula: ['', [Validators.required, Validators.pattern('^[0-9]{10}$')]],
    nombres: ['', Validators.required],
    apellidos: ['', Validators.required],
    telefono: ['', Validators.required],
    correo_electronico: ['', [Validators.required, Validators.email]],
    contrasena: ['', [Validators.required, Validators.minLength(6)]],
    numero_licencia: ['', Validators.required],
    estado: [true, Validators.required],
    especialidades: [[], Validators.required] // <-- Ahora es un array
  });

  medicoEditando: number | null = null;

  // Getter para facilitar el manejo del array en el HTML
  get especialidadesSeleccionadas(): number[] {
    return this.medicoForm.get('especialidades')?.value || [];
  }
// --- NUEVO GETTER: Filtra solo las activas para el Select ---
  get especialidadesActivas(): Especialidad[] {
    // Si estado es undefined (legacy) o true, se considera activa
    return this.especialidades.filter(esp => (esp as any).estado !== false);
  }
  // --- LÓGICA DEL MULTI-SELECT ---
  agregarEspecialidad(event: Event) {
    const selectElement = event.target as HTMLSelectElement;
    const id = Number(selectElement.value);
    
    if (id && !this.especialidadesSeleccionadas.includes(id)) {
      const actuales = [...this.especialidadesSeleccionadas, id];
      this.medicoForm.patchValue({ especialidades: actuales });
    }
    selectElement.value = ''; // Resetea el select
  }

  removerEspecialidad(id: number) {
    const actuales = this.especialidadesSeleccionadas.filter(e => e !== id);
    this.medicoForm.patchValue({ especialidades: actuales });
  }

  obtenerNombreEspecialidad(id: number): string {
    return this.especialidades.find(e => e.id_especialidad === id)?.nombre || '';
  }
  // --------------------------------

  prepararNuevo() {
    this.medicoEditando = null;
    this.medicoForm.reset();
    this.medicoForm.patchValue({ estado: true, especialidades: [] });
    
    this.medicoForm.get('cedula')?.enable();
    this.medicoForm.get('contrasena')?.setValidators([Validators.required, Validators.minLength(6)]);
    this.medicoForm.get('contrasena')?.updateValueAndValidity();
  }

  prepararEdicion(medico: any) {
    this.medicoEditando = medico.id_medico!;
    
    // Convertir el string de IDs que viene de la BD a un array de números
    let especialidadesArray = [];
    if (medico.id_especialidades) {
      especialidadesArray = medico.id_especialidades.split(',').map((id: string) => Number(id.trim()));
    }

    this.medicoForm.patchValue({
      cedula: medico.cedula,
      nombres: medico.nombres,
      apellidos: medico.apellidos,
      telefono: medico.telefono,
      correo_electronico: medico.correo_electronico, 
      numero_licencia: medico.numero_licencia,
      estado: medico.estado !== false,
      especialidades: especialidadesArray
    });

    this.medicoForm.get('cedula')?.disable();
    this.medicoForm.get('contrasena')?.clearValidators();
    this.medicoForm.get('contrasena')?.setValue(''); 
    this.medicoForm.get('contrasena')?.updateValueAndValidity();
  }

 guardarMedico() {
    if (this.medicoForm.valid) {
      const datosFormulario = this.medicoForm.getRawValue();

      if (this.medicoEditando) {
        delete datosFormulario.contrasena; 
        this.medicoService.actualizarMedico(this.medicoEditando, datosFormulario).subscribe({
          next: () => this.finalizarGuardado('¡Médico actualizado exitosamente!'),
          error: (err) => this.mostrarError(err)
        });
      } else {
        this.medicoService.crearMedico(datosFormulario).subscribe({
          next: () => this.finalizarGuardado('¡Médico registrado en el sistema!'),
          error: (err) => this.mostrarError(err)
        });
      }
    } else {
      // --- NUEVA LÓGICA DE ALERTA DE ERRORES ---
      const controles = this.medicoForm.controls;
      let errores = [];

      if (controles['nombres'].invalid) errores.push('Nombres');
      if (controles['apellidos'].invalid) errores.push('Apellidos');
      if (controles['cedula'].invalid) errores.push('Cédula (requiere 10 dígitos) y es un campo unico');
      if (controles['telefono'].invalid) errores.push('Teléfono');
      if (controles['correo_electronico'].invalid) errores.push('Correo (formato inválido)');
      if (controles['contrasena'] && controles['contrasena'].invalid) errores.push('Contraseña (mínimo 6 caracteres)');
      if (controles['numero_licencia'].invalid) errores.push('Número de Licencia');
      if (controles['especialidades'].invalid || this.especialidadesSeleccionadas.length === 0) errores.push('Especialidades (seleccione al menos una)');

      Swal.fire({
        title: 'Formulario Incompleto',
        html: `<p class="text-muted">Por favor, revise los siguientes campos:</p>
               <b class="text-danger">${errores.join('<br>')}</b>`,
        icon: 'warning',
        confirmButtonColor: '#f8bb86'
      });

      this.medicoForm.markAllAsTouched();
    }
  }

  private finalizarGuardado(mensaje: string) {
    Swal.fire({
      title: 'Éxito',
      text: mensaje,
      icon: 'success',
      confirmButtonColor: '#58a06e'
    });

    if (this.closeModalMedicoBtn) {
        this.closeModalMedicoBtn.nativeElement.click();
    }
    
    this.medicoGuardado.emit(); 
  }

  private mostrarError(err: any) {
    console.error('Error de operación:', err);
    Swal.fire('Error', 'Hubo un problema al procesar la solicitud.', 'error');
  }


  
}
