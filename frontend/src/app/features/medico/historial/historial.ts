import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../../core/services/auth';
import { environment } from '../../../environments/environment'; // Ajusta los puntos relativos según tu estructura de carpetas
import Swal from 'sweetalert2';

@Component({
  selector: 'app-historial-medico',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './historial.html',
  styleUrls: ['./historial.css']
})
export class HistorialMedicoComponent implements OnInit {
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);
  private apiUrl = environment.apiUrl;

  historiales: any[] = [];
  
  // Variables para filtros y paginación
  filtroTexto: string = '';
  filtroEstado: string = 'todos'; 
  limiteRegistros: number = 5;    
  paginaActual: number = 1;

  // Variables para control de edición
  editando: boolean = false;
  idHistorialEditando: number | null = null;

  nuevoHistorial = {
    id_paciente: null as number | null,
    cedula_paciente: '',
    nombre_paciente: '',
    id_medico: '',
    id_especialidad: '',
    estatura: '',
    peso: '',
    tipo_sangre: '',
    presion_arterial: '',
    frecuencia_cardiaca: '',
    temperatura: '',
    saturacion: '',
    motivo_consulta: '',
    antecedentes: '',
    observaciones: '',
    plan_tratamiento: '',
    diagnosticos: [] as any[]
  };
  
  especialidades: any[] = [];
  medicos: any[] = [];
  medicosDisponibles: any[] = [];
  cie10Disponibles: any[] = [];
  busquedaCie10: string = '';
  historialParaEliminar: any = null;

  ngOnInit() {
    this.cargarHistoriales();
    this.cargarEspecialidades();
    this.cargarMedicos();
    this.cargarCie10();
  }

  // --- GETTERS DE FILTRADO Y PAGINACIÓN ---
  get historialesFiltrados(): any[] {
    return this.historiales.filter(h => {
      const texto = this.filtroTexto.toLowerCase();
      const nombrePaciente = (h.paciente || '').toLowerCase();
      const cedulaPaciente = (h.cedula || '').toLowerCase();
      const motivoConsulta = (h.motivo || '').toLowerCase();

      const coincideTexto = nombrePaciente.includes(texto) || 
                            cedulaPaciente.includes(texto) || 
                            motivoConsulta.includes(texto);
      
      let coincideEstado = true;
      const estadoHistorial = h.estado !== false; 
      
      if (this.filtroEstado === 'activo') {
        coincideEstado = estadoHistorial === true;
      } else if (this.filtroEstado === 'inactivo') {
        coincideEstado = estadoHistorial === false;
      }

      return coincideTexto && coincideEstado;
    });
  }

  get historialesPaginados(): any[] {
    const inicio = (this.paginaActual - 1) * this.limiteRegistros;
    const fin = inicio + Number(this.limiteRegistros);
    return this.historialesFiltrados.slice(inicio, fin);
  }

  get totalPaginas(): number {
    return Math.ceil(this.historialesFiltrados.length / this.limiteRegistros);
  }

  get arregloPaginas(): number[] {
    return Array(this.totalPaginas).fill(0).map((x, i) => i + 1);
  }

  cambiarPagina(pagina: number) {
    if (pagina >= 1 && pagina <= this.totalPaginas) {
      this.paginaActual = pagina;
    }
  }

  resetearPaginacion() {
    this.paginaActual = 1;
  }

  cargarHistoriales() {
    this.http.get<any[]>(`${this.apiUrl}/historiales`).subscribe({
      next: (data) => {
        this.historiales = data.sort((a: any, b: any) => b.id - a.id);
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al cargar historiales:', err)
    });
  }

  cargarEspecialidades() {
    this.http.get<any[]>(`${this.apiUrl}/especialidades`).subscribe({
      next: (data) => {
        this.especialidades = data;
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al cargar especialidades:', err)
    });
  }

  cargarMedicos() {
    this.http.get<any[]>(`${this.apiUrl}/medicos`).subscribe({
      next: (data) => {
        this.medicos = data;
        this.medicosDisponibles = data;
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al cargar médicos:', err)
    });
  }

  cargarCie10() {
    this.http.get<any[]>(`${this.apiUrl}/diagnosticos`).subscribe({
      next: (data) => {
        this.cie10Disponibles = data.map(item => ({ ...item, seleccionado: false }));
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al cargar diagnósticos:', err)
    });
  }

  onEspecialidadChange(idEspecialidad: any) {
    if (!idEspecialidad) {
      this.medicosDisponibles = [];
      return;
    }

    this.http.get<any[]>(`${this.apiUrl}/medicos/especialidad/${idEspecialidad}`).subscribe({
      next: (data) => {
        this.medicosDisponibles = data;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar médicos por especialidad', err);
        this.medicosDisponibles = [];
      }
    });
  }

  buscarPacientePorCedulaEnter(event: KeyboardEvent) {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.buscarPacientePorCedula();
    }
  }

  buscarPacientePorCedula() {
    if (!this.nuevoHistorial.cedula_paciente) return;
    
    this.http.get<any>(`${this.apiUrl}/pacientes/cedula/${this.nuevoHistorial.cedula_paciente}`).subscribe({
      next: (paciente) => {
        if (paciente) {
          this.nuevoHistorial.id_paciente = paciente.id_paciente;
          this.nuevoHistorial.nombre_paciente = `${paciente.nombres} ${paciente.apellidos}`;
        } else {
          this.nuevoHistorial.nombre_paciente = 'Paciente no encontrado';
        }
        this.cdr.detectChanges();
      },
      error: () => {
        this.nuevoHistorial.nombre_paciente = 'Paciente no encontrado';
        this.cdr.detectChanges();
      }
    });
  }

  get cie10Filtrados() {
    if (!this.busquedaCie10 || this.busquedaCie10.trim() === '') {
      return this.cie10Disponibles;
    }
    const texto = this.busquedaCie10.toLowerCase();
    return this.cie10Disponibles.filter(item => 
      item.codigo.toLowerCase().includes(texto) || 
      item.nombre.toLowerCase().includes(texto)
    );
  }

  toggleSeleccionDiagnostico(item: any) {
    item.seleccionado = !item.seleccionado;
  }

  anadirDiagnosticosSeleccionados() {
    this.nuevoHistorial.diagnosticos = this.cie10Disponibles.filter(d => d.seleccionado);
    this.cdr.detectChanges();
  }

  removerDiagnostico(index: number) {
    const diag = this.nuevoHistorial.diagnosticos[index];
    const itemEnLista = this.cie10Disponibles.find(d => d.codigo === diag.codigo);
    if (itemEnLista) {
      itemEnLista.seleccionado = false;
    }
    this.nuevoHistorial.diagnosticos.splice(index, 1);
    this.cdr.detectChanges();
  }

  prepararEdicion(h: any) {
    this.editando = true;
    this.idHistorialEditando = h.id;

    this.nuevoHistorial = {
      id_paciente: h.id_paciente || null,
      cedula_paciente: h.cedula || '',
      nombre_paciente: h.paciente || '',
      id_medico: h.id_medico || '',
      id_especialidad: h.id_especialidad || '',
      estatura: h.estatura || '',
      peso: h.peso || '',
      tipo_sangre: h.tipo_sangre || '',
      presion_arterial: h.presion_arterial || '',
      frecuencia_cardiaca: h.frec_cardiaca || '',
      temperatura: h.temperatura || '',
      saturacion: h.saturacion || '',
      motivo_consulta: h.motivo || '',
      antecedentes: h.antecedentes || '',
      observaciones: h.observaciones || '',
      plan_tratamiento: h.plan_tratamiento || '',
      diagnosticos: []
    };

    if (h.id_especialidad) {
      this.onEspecialidadChange(h.id_especialidad);
    }

    this.cdr.detectChanges();
  }

  resetearFormulario() {
    this.editando = false;
    this.idHistorialEditando = null;
    this.nuevoHistorial = {
      id_paciente: null,
      cedula_paciente: '',
      nombre_paciente: '',
      id_medico: '',
      id_especialidad: '',
      estatura: '',
      peso: '',
      tipo_sangre: '',
      presion_arterial: '',
      frecuencia_cardiaca: '',
      temperatura: '',
      saturacion: '',
      motivo_consulta: '',
      antecedentes: '',
      observaciones: '',
      plan_tratamiento: '',
      diagnosticos: []
    };
    
    this.cie10Disponibles.forEach(d => d.seleccionado = false);
    this.cdr.detectChanges();
  }

  guardarHistoria() {
    const payload = {
      id_paciente: this.nuevoHistorial.id_paciente,
      id_medico: this.nuevoHistorial.id_medico,
      id_especialidad: this.nuevoHistorial.id_especialidad,
      id_cita: null,
      estatura: this.nuevoHistorial.estatura,
      peso: this.nuevoHistorial.peso,
      tipo_sangre: this.nuevoHistorial.tipo_sangre,
      presion_arterial: this.nuevoHistorial.presion_arterial,
      frec_cardiaca: this.nuevoHistorial.frecuencia_cardiaca,
      temperatura: this.nuevoHistorial.temperatura || null,
      saturacion: this.nuevoHistorial.saturacion || null,
      motivo: this.nuevoHistorial.motivo_consulta,
      antecedentes: this.nuevoHistorial.antecedentes,
      observaciones: this.nuevoHistorial.observaciones,
      plan_tratamiento: this.nuevoHistorial.plan_tratamiento,
      diagnosticos: this.nuevoHistorial.diagnosticos.map(d => d.id_diagnostico || d.id) 
    };

    if (this.editando && this.idHistorialEditando) {
      this.http.put(`${this.apiUrl}/historial/${this.idHistorialEditando}`, payload).subscribe({
        next: () => {
          Swal.fire('¡Actualizado!', 'Historial clínico actualizado exitosamente', 'success');
          this.cargarHistoriales();
          this.resetearFormulario();
        },
        error: (err) => {
          console.error('Error al actualizar historial:', err);
          Swal.fire('Error', 'No se pudo actualizar: ' + (err.error?.error || err.message), 'error');
        }
      });
    } else {
      this.http.post(`${this.apiUrl}/historial`, payload).subscribe({
        next: () => {
          Swal.fire('¡Guardado!', 'Historial clínico guardado exitosamente', 'success');
          this.cargarHistoriales();
          this.resetearFormulario();
        },
        error: (err) => {
          console.error('Error al guardar historial:', err);
          Swal.fire('Error', 'No se pudo guardar: ' + (err.error?.error || err.message), 'error');
        }
      });
    }
  }

  prepararEliminacion(historial: any) {
    this.historialParaEliminar = historial;
  }

  confirmarEliminacion() {
    if (!this.historialParaEliminar) return;

    Swal.fire({
      title: '¿Eliminar Historia Clínica?',
      text: "Esta acción eliminará el registro permanentemente.",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        this.http.delete(`${this.apiUrl}/historiales/${this.historialParaEliminar.id}`).subscribe({
          next: () => {
            this.cargarHistoriales();
            this.historialParaEliminar = null;
            Swal.fire('¡Eliminado!', 'El historial clínico ha sido eliminado.', 'success');
          },
          error: (err) => {
            console.error('Error al eliminar historial:', err);
            Swal.fire('Error', 'No se pudo eliminar el historial.', 'error');
          }
        });
      }
    });
  }
}