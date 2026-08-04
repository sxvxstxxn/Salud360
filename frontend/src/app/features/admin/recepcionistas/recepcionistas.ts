import { Component, inject, OnInit, ViewChild, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';
import { RecepcionistaService, Recepcionista } from '../../../core/services/recepcionista';
import { ModalFormRecepcionistaComponent } from './modal/modal-form-recepcionista/modal-form-recepcionista';

@Component({
  selector: 'app-recepcionistas',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalFormRecepcionistaComponent],
  templateUrl: './recepcionistas.html',
})
export class RecepcionistasComponent implements OnInit {

  private recepcionistaService = inject(RecepcionistaService);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild(ModalFormRecepcionistaComponent)
  modalFormRecepcionista!: ModalFormRecepcionistaComponent;

  recepcionistas: Recepcionista[] = [];

  // Filtros
  filtroTexto: string = '';
  filtroEstado: string = 'todos';
  limiteRegistros: number = 5;
  paginaActual: number = 1;

  ngOnInit() {
    this.cargarRecepcionistas();
  }

  cargarRecepcionistas() {
    this.recepcionistaService.getRecepcionistas().subscribe({
      next: (datos) => {
        // Ordenamos descendentemente por ID para que los nuevos salgan primero
        this.recepcionistas = datos.sort(
          (a: any, b: any) => b.id - a.id
        );

        // Fuerza la actualización de la vista
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al cargar recepcionistas', err),
    });
  }

  // Getter de filtrado puro
  get recepcionistasFiltradas(): Recepcionista[] {
    return this.recepcionistas.filter(recepcionista => {
      const nombreCompleto = `${recepcionista.nombres} ${recepcionista.apellidos}`.toLowerCase();
      const coincideNombre = nombreCompleto.includes(this.filtroTexto.toLowerCase());

      let coincideEstado = true;
      const estadoRecepcionista = (recepcionista as any).estado !== false;

      if (this.filtroEstado === 'activo') {
        coincideEstado = estadoRecepcionista === true;
      } else if (this.filtroEstado === 'inactivo') {
        coincideEstado = estadoRecepcionista === false;
      }

      return coincideNombre && coincideEstado;
    });
  }

  // Getter de paginación
  get recepcionistasPaginadas(): Recepcionista[] {
    const inicio = (this.paginaActual - 1) * this.limiteRegistros;
    const fin = inicio + Number(this.limiteRegistros);
    return this.recepcionistasFiltradas.slice(inicio, fin);
  }

  get totalPaginas(): number {
    return Math.ceil(this.recepcionistasFiltradas.length / this.limiteRegistros);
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
    this.modalFormRecepcionista.prepararNuevo();
  }

  abrirModalEdicion(recepcionista: Recepcionista) {
    this.modalFormRecepcionista.prepararEdicion(recepcionista);
  }

  // ELIMINAR / DESACTIVAR
  eliminarRecepcionista(id: number) {
    Swal.fire({
      title: '¿Dar de baja a la recepcionista?',
      text: 'El usuario perderá el acceso al sistema.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Sí, dar de baja',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        this.recepcionistaService.desactivarRecepcionista(id).subscribe({
          next: () => {
            this.cargarRecepcionistas();

            // Fuerza la actualización de la vista
            this.cdr.detectChanges();

            Swal.fire(
              '¡Desactivada!',
              'La recepcionista ha sido dada de baja.',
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