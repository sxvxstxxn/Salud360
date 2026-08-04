import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment'; // Ajusta la ruta relativa según dónde esté ubicado tu archivo respecto a 'environments'

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard.html'
})
export class Dashboard implements OnInit {
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);
  private apiUrl = environment.apiUrl;

  estadisticas = {
    pacientesAtendidos: 0,
    citasHoy: 0,
    especialidades: 0
  };

  actividadReciente: any[] = [];

  ngOnInit() {
    this.cargarEstadisticas();
    this.cargarActividadReciente();
  }

  cargarEstadisticas() {
    this.http.get<any>(`${this.apiUrl}/dashboard/estadisticas`).subscribe({
      next: (data) => {
        this.estadisticas = data;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar las estadísticas:', err);
      }
    });
  }

  cargarActividadReciente() {
    this.http.get<any[]>(`${this.apiUrl}/dashboard/actividad-reciente`).subscribe({
      next: (data) => {
        this.actividadReciente = data;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar la actividad reciente:', err);
      }
    });
  }
}