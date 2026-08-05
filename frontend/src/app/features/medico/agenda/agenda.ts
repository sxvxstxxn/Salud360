import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../../core/services/auth';
import { environment } from '../../../environments/environment'; // Ajusta la ruta de los puntos si es necesario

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
  private apiUrl = environment.apiUrl;

  nombreDoctor: string = 'Doctor';
  citasMedicas: any[] = [];
  citasDeHoyFiltradas: any[] = [];
  
  citaSeleccionada: any = null;
  citaParaCancelar: any = null;
  citaParaModificar: any = null;

  filtroEstadoModal: string = '';
  citasModalFiltradas: any[] = [];

  rolUsuario: string = '';
  medicos: any[] = [];
  idMedicoFiltro: string = '';

  fechaSeleccionada: string = '';

  mesActualTexto: string = '';
  diasMes: { numero: number | null, fechaStr: string, esHoy: boolean }[] = [];
  // Variables para controlar la navegación entre meses
  anioActual: number = new Date().getFullYear();
  mesActual: number = new Date().getMonth(); // 0 a 11

  mostrarAlertaFinalizada: boolean = false;
  mensajeAlerta: string = '';

  ngOnInit() {
    const usuarioActual = this.authService.getUsuarioActual();
    this.rolUsuario = usuarioActual?.rol_usuario || usuarioActual?.rol || 'Medico';

    if (this.rolUsuario === 'Recepcionista') {
      this.nombreDoctor = 'Recepcionista';
      this.cargarDatosRecepcionista();
      this.cargarMedicos();
      this.cargarTodasLasCitas();
    } else {
      this.cargarDatosDoctor();
      this.cargarCitas();
    }
    
    this.generarMiniCalendario();
  }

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

    this.http.get<any>(`${this.apiUrl}/recepcionista/perfil/${idUsuario}`).subscribe({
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

    this.http.get<any>(`${this.apiUrl}/medico/perfil/${idUsuario}`).subscribe({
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
    this.http.get<any[]>(`${this.apiUrl}/medicos`).subscribe({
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

    this.http.get<any[]>(`${this.apiUrl}/medico/citas/${idUsuario}`).subscribe({
      next: (data) => {
        this.procesarCitasCargadas(data);
      },
      error: (err) => {
        console.error('Error al cargar las citas del médico:', err);
      }
    });
  }

  cargarTodasLasCitas() {
    this.http.get<any[]>(`${this.apiUrl}/citas`).subscribe({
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
    const nombresMeses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    this.mesActualTexto = `${nombresMeses[this.mesActual]} De ${this.anioActual}`;

    const primerDiaIndex = new Date(this.anioActual, this.mesActual, 1).getDay();
    const ultimoDia = new Date(this.anioActual, this.mesActual + 1, 0).getDate();
    
    // Solución al desfase de un día sin usar toISOString()
    const ahora = new Date();
    const anioH = ahora.getFullYear();
    const mesH = String(ahora.getMonth() + 1).padStart(2, '0');
    const diaH = String(ahora.getDate()).padStart(2, '0');
    const hoyStr = `${anioH}-${mesH}-${diaH}`;

    let dias: { numero: number | null, fechaStr: string, esHoy: boolean }[] = [];

    // Ajuste para que la semana empiece en Lunes (si prefieres Domingo, cambia a primerDiaIndex)
    const espaciosVacios = primerDiaIndex === 0 ? 6 : primerDiaIndex - 1;
    for (let i = 0; i < espaciosVacios; i++) {
      dias.push({ numero: null, fechaStr: '', esHoy: false });
    }

    for (let i = 1; i <= ultimoDia; i++) {
      const mesF = String(this.mesActual + 1).padStart(2, '0');
      const diaF = String(i).padStart(2, '0');
      const fechaStr = `${this.anioActual}-${mesF}-${diaF}`;
      dias.push({
        numero: i,
        fechaStr: fechaStr,
        esHoy: fechaStr === hoyStr
      });
    }

    this.diasMes = dias;
  }

  // --- NUEVOS MÉTODOS PARA CAMBIAR DE MES ---
  cambiarMes(operacion: number) {
    this.mesActual += operacion;
    if (this.mesActual > 11) {
      this.mesActual = 0;
      this.anioActual++;
    } else if (this.mesActual < 0) {
      this.mesActual = 11;
      this.anioActual--;
    }
    this.generarMiniCalendario();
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
    this.http.put(`${this.apiUrl}/citas/${this.citaParaModificar.id || this.citaParaModificar.id_cita}`, this.citaParaModificar).subscribe({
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
    this.http.patch(`${this.apiUrl}/citas/${cita.id || cita.id_cita}/atender`, {}).subscribe({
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

    this.http.patch(`${this.apiUrl}/citas/${this.citaParaCancelar.id || this.citaParaCancelar.id_cita}/cancelar`, {}).subscribe({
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