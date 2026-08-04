// src/app/core/features/admin/medicos/components/modal-horario/modal-horario.ts
import { Component, Input, OnChanges, SimpleChanges, inject, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';
import { Medico, MedicoService } from '../../../../../core/services/medico';

@Component({
  selector: 'app-modal-horario',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './modal-horario.html'
})
export class ModalHorarioComponent implements OnChanges {
  @Input() medico: Medico | null = null;
  @ViewChild('closeBtn') closeBtn!: ElementRef;
  
  private medicoService = inject(MedicoService);

  diasSemana = [
    { id: 1, nombre: 'Lun' }, { id: 2, nombre: 'Mar' }, { id: 3, nombre: 'Mié' },
    { id: 4, nombre: 'Jue' }, { id: 5, nombre: 'Vie' }, { id: 6, nombre: 'Sáb' }, { id: 7, nombre: 'Dom' }
  ];
  diaSeleccionado: number = 1;
  
  horariosPorDia: { [key: number]: any[] } = {
    1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: []
  };

  // Escucha cuando el componente padre le pasa un nuevo médico
  ngOnChanges(changes: SimpleChanges) {
    if (changes['medico'] && this.medico) {
      this.cargarHorarios();
    }
  }

  cargarHorarios() {
    this.diaSeleccionado = 1;
    this.horariosPorDia = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] };

    this.medicoService.getHorarios(this.medico!.id_medico!).subscribe({
      next: (horarios) => {
        horarios.forEach(bloque => {
          this.horariosPorDia[bloque.dia_semana].push({
            hora_inicio: bloque.hora_inicio.substring(0, 5),
            hora_fin: bloque.hora_fin.substring(0, 5)
          });
        });
      },
      error: (err) => console.error('Error al cargar horarios', err)
    });
  }

  cambiarDia(idDia: number) {
    this.diaSeleccionado = idDia;
  }

  agregarBloque() {
    this.horariosPorDia[this.diaSeleccionado].push({ hora_inicio: '', hora_fin: '' });
  }

  eliminarBloque(index: number) {
    this.horariosPorDia[this.diaSeleccionado].splice(index, 1);
  }

  validarChoqueHorarios(): boolean {
    for (let dia = 1; dia <= 7; dia++) {
      const bloques = this.horariosPorDia[dia];
      if (!bloques || bloques.length < 2) continue;

      for (let i = 0; i < bloques.length; i++) {
        for (let j = i + 1; j < bloques.length; j++) {
          const b1 = bloques[i];
          const b2 = bloques[j];
          if (b1.hora_inicio && b1.hora_fin && b2.hora_inicio && b2.hora_fin) {
            if (b1.hora_inicio < b2.hora_fin && b1.hora_fin > b2.hora_inicio) {
              const nombreDia = this.diasSemana.find(d => d.id === dia)?.nombre;
              Swal.fire('Cruce de Horarios', `Hay bloques que se cruzan el día ${nombreDia}.`, 'warning');
              return false;
            }
          }
        }
      }
    }
    return true;
  }

  guardarConfiguracionHorario() {
    if (!this.validarChoqueHorarios()) return;

    let horariosAEnviar: any[] = [];
    for (let dia = 1; dia <= 7; dia++) {
      this.horariosPorDia[dia].forEach(bloque => {
        if (bloque.hora_inicio && bloque.hora_fin) {
          horariosAEnviar.push({ dia_semana: dia, hora_inicio: bloque.hora_inicio, hora_fin: bloque.hora_fin });
        }
      });
    }
    


    this.medicoService.guardarHorarios(this.medico!.id_medico!, horariosAEnviar).subscribe({
      next: () => {
        Swal.fire('Éxito', 'Horarios guardados correctamente', 'success');
        
        // Simulamos el clic en el botón de cancelar para cerrar el modal automáticamente
        this.closeBtn.nativeElement.click();
      },
      error: (err) => {
        console.error(err);
        Swal.fire('Error', 'Hubo un problema al guardar los horarios.', 'error');
      }
    });
  }

}