import { Component, inject, OnInit, ViewChild, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EspecialidadService, Especialidad } from '../../../core/services/especialidad';
import Swal from 'sweetalert2';
import { ModalFormEspecialidadComponent } from './modal/modal-form-especialidad/modal-form-especialidad';

@Component({
  selector: 'app-especialidades',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalFormEspecialidadComponent],
  templateUrl: './especialidades.html'
})
export class Especialidades implements OnInit {

  private especialidadService = inject(EspecialidadService);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild(ModalFormEspecialidadComponent)
  modalFormEspecialidad!: ModalFormEspecialidadComponent;

  especialidades: Especialidad[] = [];

  // --- VARIABLES PARA BÚSQUEDA Y FILTRADO ---
  filtroTexto: string = '';
  filtroEstado: string = 'todos';
  limiteRegistros: number = 5;
  paginaActual: number = 1;

  ngOnInit() {
    this.cargarEspecialidades();
  }

  cargarEspecialidades() {
    this.especialidadService.getEspecialidades().subscribe({
      next: (datos) => {
        // Ordenamos descendentemente
        this.especialidades = datos.sort(
          (a: any, b: any) => b.id_especialidad - a.id_especialidad
        );

        // Fuerza la actualización de la vista
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al cargar especialidades', err)
    });
  }

  // Getter de filtrado puro
  get especialidadesFiltradas(): Especialidad[] {
    return this.especialidades.filter(esp => {
      const coincideNombre = esp.nombre
        .toLowerCase()
        .includes(this.filtroTexto.toLowerCase());

      let coincideEstado = true;
      const estadoEsp = (esp as any).estado !== false;

      if (this.filtroEstado === 'activo') {
        coincideEstado = estadoEsp === true;
      } else if (this.filtroEstado === 'inactivo') {
        coincideEstado = estadoEsp === false;
      }

      return coincideNombre && coincideEstado;
    });
  }

  // Getter de paginación
  get especialidadesPaginadas(): Especialidad[] {
    const inicio = (this.paginaActual - 1) * this.limiteRegistros;
    const fin = inicio + Number(this.limiteRegistros);
    return this.especialidadesFiltradas.slice(inicio, fin);
  }

  get totalPaginas(): number {
    return Math.ceil(this.especialidadesFiltradas.length / this.limiteRegistros);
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

  // ACCIONES MODAL
  abrirModalNuevo() {
    this.modalFormEspecialidad.prepararNuevo();
  }

  abrirModalEdicion(esp: Especialidad) {
    this.modalFormEspecialidad.prepararEdicion(esp);
  }

  // Se ejecuta al presionar el Basurero
  eliminarEspecialidad(id: number) {
    Swal.fire({
      title: '¿Estás seguro?',
      text: 'Esta especialidad dejará de estar disponible en el sistema.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Sí, desactivar',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        this.especialidadService.desactivarEspecialidad(id).subscribe({
          next: () => {
            this.cargarEspecialidades();

            // Fuerza la actualización de la vista
            this.cdr.detectChanges();

            Swal.fire(
              '¡Desactivada!',
              'La especialidad ha sido eliminada lógicamente.',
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