import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../../core/services/auth';

@Component({
  selector: 'app-agenda',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './agenda.html',
  styleUrls: ['./agenda.css']
})
export class AgendaComponent implements OnInit {
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  nombreDoctor: string = 'Doctor';
  citasMedicas: any[] = [];
  citasDeHoyFiltradas: any[] = [];
  
  citaSeleccionada: any = null;
  citaParaCancelar: any = null;
  citaParaModificar: any = null; // <--- Añadido para recepcionista

  filtroEstadoModal: string = '';
  citasModalFiltradas: any[] = [];

  // Control de roles y filtros globales
  rolUsuario: string = '';
  medicos: any[] = [];
  idMedicoFiltro: string = '';

  // Fecha seleccionada actualmente en el mini calendario (Formato YYYY-MM-DD)
  fechaSeleccionada: string = '';

  mesActualTexto: string = '';
  diasMes: { numero: number | null, fechaStr: string, esHoy: boolean }[] = [];

  mostrarAlertaFinalizada: boolean = false;
  mensajeAlerta: string = '';

  ngOnInit() {
    // Detectamos el rol del usuario conectado usando tu AuthService
    const usuarioActual = this.authService.getUsuarioActual();
    this.rolUsuario = usuarioActual?.rol_usuario || usuarioActual?.rol || 'Medico';

    if (this.rolUsuario === 'Recepcionista') {
      this.nombreDoctor = 'Recepcionista';
      this.cargarDatosRecepcionista();
      this.cargarMedicos();
      this.cargarTodasLasCitas(); // <--- Carga directa sin pasar por ID de médico
    } else {
      this.cargarDatosDoctor();
      this.cargarCitas(); // <--- Carga específica para médicos
    }
    
    this.generarMiniCalendario();
  }

  // Método para actualizar las citas del modal según el estado seleccionado (ej: Pendiente, Finalizada, etc.)
  filtrarCitasModal() {
    if (!this.filtroEstadoModal) {
      this.citasModalFiltradas = this.citasMedicas;
    } else {
      this.citasModalFiltradas = this.citasMedicas.filter(c => 
        c.estado?.toLowerCase() === this.filtroEstadoModal.toLowerCase()
      );
    }
    this.cdr.detectChanges();
  }

  // Prepara los datos al abrir el modal de todas las citas
  abrirModalTodasLasCitas() {
    this.filtroEstadoModal = '';
    this.citasModalFiltradas = this.citasMedicas;
    this.cdr.detectChanges();
  }

  cargarDatosRecepcionista() {
    const idUsuario = this.authService.getIdUsuario();
    if (!idUsuario) {
      this.nombreDoctor = 'Recepcionista';
      return;
    }

    this.http.get<any>(`http://localhost:3000/api/recepcionista/perfil/${idUsuario}`).subscribe({
      next: (data) => {
        if (data && data.nombres) {
          this.nombreDoctor = `${data.nombres} ${data.apellidos}`;
          this.cdr.detectChanges();
        } else {
          this.nombreDoctor = 'Recepcionista';
        }
      },
      error: (err) => {
        console.error('No se pudo cargar el perfil del recepcionista', err);
        this.nombreDoctor = 'Recepcionista';
      }
    });
  }

cargarDatosDoctor() {
    const idUsuario = this.authService.getIdUsuario();
    if (!idUsuario) return;

    this.http.get<any>(`http://localhost:3000/api/medico/perfil/${idUsuario}`).subscribe({
      next: (data) => {
        if (data && data.nombres) {
          this.nombreDoctor = `${data.nombres} ${data.apellidos}`;
          this.cdr.detectChanges();
        }
      },
      error: (err) => {
        console.error('No se pudo cargar el perfil del doctor', err);
      }
    });
  }

  cargarMedicos() {
    this.http.get<any[]>('http://localhost:3000/api/medicos').subscribe({
      next: (data) => {
        this.medicos = data;
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al cargar médicos:', err)
    });
  }

  cargarCitas() {
    const idUsuario = this.authService.getIdUsuario();
    if (!idUsuario) return;

    this.http.get<any[]>(`http://localhost:3000/api/medico/citas/${idUsuario}`).subscribe({
      next: (data) => {
        this.procesarCitasCargadas(data);
      },
      error: (err) => {
        console.error('Error al cargar las citas del médico:', err);
      }
    });
  }

  // Cargar todas las citas si es recepcionista
  cargarTodasLasCitas() {
    this.http.get<any[]>('http://localhost:3000/api/citas').subscribe({
      next: (data) => {
        this.procesarCitasCargadas(data);
      },
      error: (err) => console.error('Error al cargar todas las citas:', err)
    });
  }

  procesarCitasCargadas(data: any[]) {
    this.citasMedicas = data;
    const hoy = new Date().toISOString().split('T')[0];
    this.fechaSeleccionada = hoy;
    this.filtrarCitasPorFecha(hoy);
    this.cdr.detectChanges();
  }

  // Filtrar citas por médico seleccionado (Rol Recepcionista)
  filtrarPorMedico() {
    if (!this.idMedicoFiltro) {
      this.citasDeHoyFiltradas = this.citasMedicas.filter(c => c.fecha?.startsWith(this.fechaSeleccionada));
    } else {
      this.citasDeHoyFiltradas = this.citasMedicas.filter(c => 
        String(c.id_medico) === String(this.idMedicoFiltro) && c.fecha?.startsWith(this.fechaSeleccionada)
      );
    }
    if (this.citasDeHoyFiltradas.length > 0) {
      this.citaSeleccionada = this.citasDeHoyFiltradas[0];
    } else {
      this.citaSeleccionada = null;
    }
    this.cdr.detectChanges();
  }

  generarMiniCalendario() {
    const ahora = new Date();
    const anio = ahora.getFullYear();
    const mes = ahora.getMonth();

    const nombresMeses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    this.mesActualTexto = `${nombresMeses[mes]} De ${anio}`;

    const primerDiaIndex = new Date(anio, mes, 1).getDay();
    const ultimoDia = new Date(anio, mes + 1, 0).getDate();
    const hoyStr = ahora.toISOString().split('T')[0];

    let dias: { numero: number | null, fechaStr: string, esHoy: boolean }[] = [];

    for (let i = 0; i < (primerDiaIndex === 0 ? 6 : primerDiaIndex - 1); i++) {
      dias.push({ numero: null, fechaStr: '', esHoy: false });
    }

    for (let i = 1; i <= ultimoDia; i++) {
      const mesF = String(mes + 1).padStart(2, '0');
      const diaF = String(i).padStart(2, '0');
      const fechaStr = `${anio}-${mesF}-${diaF}`;
      dias.push({
        numero: i,
        fechaStr: fechaStr,
        esHoy: fechaStr === hoyStr
      });
    }

    this.diasMes = dias;
  }

  seleccionarFecha(fechaStr: string) {
    if (!fechaStr) return;
    this.fechaSeleccionada = fechaStr;
    if (this.rolUsuario === 'Recepcionista' && this.idMedicoFiltro) {
      this.filtrarPorMedico();
    } else {
      this.filtrarCitasPorFecha(fechaStr);
    }
  }

  filtrarCitasPorFecha(fechaStr: string) {
    if (this.rolUsuario === 'Recepcionista' && this.idMedicoFiltro) {
      this.filtrarPorMedico();
      return;
    }
    this.citasDeHoyFiltradas = this.citasMedicas.filter(c => c.fecha?.startsWith(fechaStr));
    
    if (this.citasDeHoyFiltradas.length > 0) {
      this.citaSeleccionada = this.citasDeHoyFiltradas[0];
    } else {
      this.citaSeleccionada = null;
    }
    this.cdr.detectChanges();
  }

  seleccionarCita(cita: any) {
    this.citaSeleccionada = cita;
  }

  prepararModificacion(cita: any) {
    this.citaParaModificar = { ...cita };
  }

  guardarModificacionCita() {
    if (!this.citaParaModificar) return;
    this.http.put(`http://localhost:3000/api/citas/${this.citaParaModificar.id || this.citaParaModificar.id_cita}`, this.citaParaModificar).subscribe({
      next: () => {
        alert('Cita modificada exitosamente');
        if (this.rolUsuario === 'Recepcionista') {
          this.cargarTodasLasCitas();
        } else {
          this.cargarCitas();
        }
        this.citaParaModificar = null;
      },
      error: (err) => console.error('Error al modificar cita:', err)
    });
  }

  prepararCancelacion(cita: any) {
    this.citaParaCancelar = cita;
  }

  marcarAtendido(cita: any) {
    this.http.patch(`http://localhost:3000/api/citas/${cita.id || cita.id_cita}/atender`, {}).subscribe({
      next: () => {
        cita.estado = 'Finalizada';
        this.filtrarCitasPorFecha(this.fechaSeleccionada);
        
        this.mensajeAlerta = `¡La cita con ${cita.paciente} ha sido marcada como Finalizada!`;
        this.mostrarAlertaFinalizada = true;
        
        setTimeout(() => {
          this.mostrarAlertaFinalizada = false;
          this.cdr.detectChanges();
        }, 4000);

        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al actualizar estado', err)
    });
  }

  confirmarCancelacion() {
    if (!this.citaParaCancelar) return;

    this.http.patch(`http://localhost:3000/api/citas/${this.citaParaCancelar.id || this.citaParaCancelar.id_cita}/cancelar`, {}).subscribe({
      next: () => {
        if (this.rolUsuario === 'Recepcionista') {
          this.cargarTodasLasCitas();
        } else {
          this.cargarCitas();
        }
        this.citaParaCancelar = null;
      },
      error: (err) => {
        console.error('Error al cancelar la cita:', err);
      }
    });
  }
}