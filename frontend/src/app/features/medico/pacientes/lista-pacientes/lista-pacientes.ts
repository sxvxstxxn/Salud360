import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { PacienteService } from '../../../../core/services/paciente';
import { AuthService } from '../../../../core/services/auth';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-lista-pacientes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './lista-pacientes.html',
  styleUrls: ['./lista-pacientes.css']
})
export class ListaPacientesComponent implements OnInit {
  private pacienteService = inject(PacienteService);
  private authService = inject(AuthService);
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);
  
  pacientes: any[] = [];
  cargando: boolean = true;
  pacienteSeleccionado: any = null;
  rolUsuario: string = '';

  // Variables para filtros y paginación
  filtroTexto: string = '';
  filtroEstado: string = 'todos'; 
  limiteRegistros: number = 5;    
  paginaActual: number = 1;

  // Control de edición y creación de pacientes
  editandoPaciente: boolean = false;
  pacienteActual = {
    id_paciente: null,
    cedula: '',
    telefono: '',
    nombres: '',
    apellidos: '',
    direccion: '',
    fecha_nacimiento: '',
    sexo: 'M',
    tipo_sangre: 'O+'
  };

  pacienteParaEliminar: any = null;

  // Listas para los desplegables del offcanvas de citas
  especialidades: any[] = [];
  medicosDisponibles: any[] = [];

  nuevaCita = {
    id_especialidad: '',
    id_medico: '',
    fecha: '',
    hora_inicio: '',
    hora_fin: '',
    motivo: '',
    observaciones: '',
    estado: 'Agendada'
  };

  ngOnInit() {
    const usuario = this.authService.getUsuarioLogueado();
    this.rolUsuario = usuario?.rol_usuario || usuario?.rol || 'Recepcionista';
    
    this.cargarLista();
    this.cargarEspecialidades();
  }

  // --- GETTERS DE FILTRADO Y PAGINACIÓN ---
  get pacientesFiltrados(): any[] {
    return this.pacientes.filter(paciente => {
      const nombreCompleto = `${paciente.nombres} ${paciente.apellidos}`.toLowerCase();
      const coincideNombre = nombreCompleto.includes(this.filtroTexto.toLowerCase()) || 
                             (paciente.cedula && paciente.cedula.includes(this.filtroTexto));
      
      let coincideEstado = true;
      const estadoPaciente = paciente.estado !== false; 
      
      if (this.filtroEstado === 'activo') {
        coincideEstado = estadoPaciente === true;
      } else if (this.filtroEstado === 'inactivo') {
        coincideEstado = estadoPaciente === false;
      }

      return coincideNombre && coincideEstado;
    });
  }

  get pacientesPaginados(): any[] {
    const inicio = (this.paginaActual - 1) * this.limiteRegistros;
    const fin = inicio + Number(this.limiteRegistros);
    return this.pacientesFiltrados.slice(inicio, fin);
  }

  get totalPaginas(): number {
    return Math.ceil(this.pacientesFiltrados.length / this.limiteRegistros);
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

  cargarLista() {
    this.cargando = true;
    this.pacienteService.getPacientes().subscribe({
      next: (data: any) => {
        // Ordenamos para que los últimos agregados salgan primero
        this.pacientes = data.sort((a: any, b: any) => b.id_paciente - a.id_paciente);
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        console.error('Error al cargar pacientes', err);
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  cargarEspecialidades() {
    this.http.get<any[]>('http://localhost:3000/api/especialidades').subscribe({
      next: (data) => {
        this.especialidades = data;
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al cargar especialidades', err)
    });
  }

  onEspecialidadChange(idEspecialidad: any) {
    if (!idEspecialidad) {
      this.medicosDisponibles = [];
      return;
    }
    this.http.get<any[]>(`http://localhost:3000/api/medicos/especialidad/${idEspecialidad}`).subscribe({
      next: (data) => {
        this.medicosDisponibles = data;
        this.cdr.detectChanges();
      },
      error: () => this.medicosDisponibles = []
    });
  }

  seleccionarParaCita(paciente: any) {
    this.pacienteSeleccionado = paciente;
    this.nuevaCita = {
      id_especialidad: '',
      id_medico: '',
      fecha: '',
      hora_inicio: '',
      hora_fin: '',
      motivo: '',
      observaciones: '',
      estado: 'Agendada'
    };
    this.medicosDisponibles = [];
    this.cdr.detectChanges();
  }

  guardarCita() {
    const datosCita = {
      id_paciente: this.pacienteSeleccionado.id_paciente,
      ...this.nuevaCita
    };

    this.http.post('http://localhost:3000/api/citas', datosCita).subscribe({
      next: () => {
        Swal.fire('¡Éxito!', 'Cita agendada exitosamente', 'success');
      },
      error: (err) => {
        console.error('Error al guardar la cita', err);
        
        // Verificamos si el error viene de la excepción del trigger de la base de datos
        const mensajeBackend = err?.error?.error || err?.error?.message;
        
        if (mensajeBackend && mensajeBackend.includes('Conflicto de Agenda')) {
          Swal.fire('Conflicto de Horario', 'Ya existe una cita agendada para este médico en el mismo horario.', 'warning');
        } else {
          Swal.fire('Error', mensajeBackend || 'No se pudo guardar la cita.', 'error');
        }
      }
    });
  }

  // --- MÉTODOS DE GESTIÓN DE PACIENTES (RECEPCIONISTA) ---
  prepararNuevoPaciente() {
    this.editandoPaciente = false;
    this.pacienteActual = {
      id_paciente: null,
      cedula: '',
      telefono: '',
      nombres: '',
      apellidos: '',
      direccion: '',
      fecha_nacimiento: '',
      sexo: 'M',
      tipo_sangre: 'O+'
    };
    this.cdr.detectChanges();
  }

  prepararEditarPaciente(paciente: any) {
    this.editandoPaciente = true;
    this.pacienteActual = { ...paciente };
    this.cdr.detectChanges();
  }

  guardarPacienteModal() {
    if (this.pacienteActual.cedula && this.pacienteActual.cedula.length > 10) {
      Swal.fire('Atención', 'La cédula no puede superar los 10 caracteres.', 'warning');
      return;
    }

    if (this.editandoPaciente && this.pacienteActual.id_paciente) {
      this.http.put(`http://localhost:3000/api/pacientes/${this.pacienteActual.id_paciente}`, this.pacienteActual).subscribe({
        next: () => {
          Swal.fire('¡Actualizado!', 'Paciente actualizado exitosamente', 'success');
          this.cargarLista();
        },
        error: (err) => {
          console.error('Error al actualizar paciente', err);
          Swal.fire('Error', err?.error?.error || 'No se pudo actualizar el paciente.', 'error');
        }
      });
    } else {
      this.http.post('http://localhost:3000/api/pacientes', this.pacienteActual).subscribe({
        next: () => {
          Swal.fire('¡Registrado!', 'Paciente registrado exitosamente', 'success');
          this.cargarLista();
        },
        error: (err) => {
          console.error('Error al registrar paciente', err);
          Swal.fire('Error', err?.error?.error || 'No se pudo registrar el paciente.', 'error');
        }
      });
    }
  }

  confirmarEliminacionPaciente(paciente: any) {
    Swal.fire({
      title: '¿Dar de baja al paciente?',
      text: "El paciente quedará inactivo en el sistema y no podrá acceder a nuevas acciones.",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Sí, dar de baja',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        this.http.patch(`http://localhost:3000/api/pacientes/${paciente.id_paciente}/desactivar`, {}).subscribe({
          next: () => {
            // Actualizamos el estado localmente de inmediato para que el filtro y la vista reaccionen al instante
            paciente.estado = false;
            this.cargarLista(); // Recargamos la lista desde el backend
            Swal.fire('¡Desactivado!', 'El paciente ha sido dado de baja correctamente.', 'success');
          },
          error: (err) => {
            console.error('Error al desactivar paciente', err);
            Swal.fire('Error', 'No se pudo desactivar el paciente.', 'error');
          }
        });
      }
    });
  }
}