import { Component, inject, OnInit, ViewChild, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MedicoService, Medico } from '../../../core/services/medico';
import { EspecialidadService, Especialidad } from '../../../core/services/especialidad';
import Swal from 'sweetalert2';

// Importamos nuestros dos modales modulares
import { ModalHorarioComponent } from './modal/modal-horario/modal-horario';
import { ModalFormMedicoComponent } from './modal/modal-form-medico/modal-form-medico';

@Component({
  selector: 'app-medicos',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalHorarioComponent, ModalFormMedicoComponent],
  templateUrl: './medicos.html'
})
export class MedicosComponent implements OnInit {

  private medicoService = inject(MedicoService);
  private especialidadService = inject(EspecialidadService);
  private cdr = inject(ChangeDetectorRef);

  // Referencia al componente hijo del formulario
  @ViewChild(ModalFormMedicoComponent)
  modalFormMedico!: ModalFormMedicoComponent;

  especialidades: Especialidad[] = [];
  medicos: Medico[] = [];

  // Variables para filtros
  filtroTexto: string = '';
  filtroEstado: string = 'todos';
  limiteRegistros: number = 5;
  paginaActual: number = 1;

  // Variable para el modal de horarios
  medicoParaHorario: Medico | null = null;

  ngOnInit() {
    this.cargarEspecialidades();
    this.cargarMedicos();
  }

  get medicosFiltrados(): Medico[] {
    return this.medicos.filter(medico => {
      const nombreCompleto = `${medico.nombres} ${medico.apellidos}`.toLowerCase();
      const coincideNombre = nombreCompleto.includes(this.filtroTexto.toLowerCase());

      let coincideEstado = true;
      const estadoMedico = (medico as any).estado !== false;

      if (this.filtroEstado === 'activo') {
        coincideEstado = estadoMedico === true;
      } else if (this.filtroEstado === 'inactivo') {
        coincideEstado = estadoMedico === false;
      }

      return coincideNombre && coincideEstado;
    });
  }

  get medicosPaginados(): Medico[] {
    const inicio = (this.paginaActual - 1) * this.limiteRegistros;
    const fin = inicio + Number(this.limiteRegistros);
    return this.medicosFiltrados.slice(inicio, fin);
  }

  get totalPaginas(): number {
    return Math.ceil(this.medicosFiltrados.length / this.limiteRegistros);
  }

  get arregloPaginas(): number[] {
    return Array(this.totalPaginas)
      .fill(0)
      .map((x, i) => i + 1);
  }

  cambiarPagina(pagina: number) {
    if (pagina >= 1 && pagina <= this.totalPaginas) {
      this.paginaActual = pagina;
    }
  }

  resetearPaginacion() {
    this.paginaActual = 1;
  }

  cargarEspecialidades() {
    this.especialidadService.getEspecialidades().subscribe({
      next: (datos) => {
        this.especialidades = datos;
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al cargar especialidades', err)
    });
  }

  cargarMedicos() {
    this.medicoService.getMedicos().subscribe({
      next: (datos) => {
        // Ordenamos para que los últimos agregados salgan primero
        this.medicos = datos.sort(
          (a: any, b: any) => b.id_medico - a.id_medico
        );

        // Fuerza la actualización de la vista
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al cargar médicos', err)
    });
  }

  // MÉTODOS PARA ABRIR LOS MODALES
  abrirModalNuevo() {
    this.modalFormMedico.prepararNuevo();
  }

  abrirModalEdicion(medico: Medico) {
    this.modalFormMedico.prepararEdicion(medico);
  }

  abrirModalHorario(medico: Medico) {
    this.medicoParaHorario = medico;
  }

  // MÉTODO PARA ELIMINAR/DESACTIVAR
  eliminarMedico(id: number) {
    Swal.fire({
      title: '¿Dar de baja al médico?',
      text: 'El usuario perderá el acceso al sistema y no se podrán agendar nuevas citas con él.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Sí, dar de baja',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        this.medicoService.desactivarMedico(id).subscribe({
          next: () => {
            this.cargarMedicos();

            // Fuerza la actualización de la vista
            this.cdr.detectChanges();

            Swal.fire(
              '¡Desactivado!',
              'El médico ha sido dado de baja.',
              'success'
            );
          },
          error: (err) => {
            console.error(err);
            Swal.fire(
              'Error',
              'Hubo un problema al procesar la solicitud.',
              'error'
            );
          }
        });
      }
    });
  }
}