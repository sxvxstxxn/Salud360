import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { Navbar } from '../components/navbar/navbar'; 

@Component({
  selector: 'app-layout',
  standalone: true,
  // Aquí agregamos Navbar para que Angular reconozca la etiqueta
  imports: [CommonModule, RouterModule, Navbar], 
  templateUrl: './layout.html'
})
export class Layout implements OnInit {
  private router = inject(Router);
  rolUsuario: string = '';
  menuVisible: any[] = [];

  private menuAdmin = [
    { titulo: 'Inicio', ruta: '/admin/inicio' },
    { titulo: 'Especialidades', ruta: '/admin/especialidades' },
    { titulo: 'Medicos', ruta: '/admin/medicos' },
    { titulo: 'Recepcionistas', ruta: '/admin/recepcionistas' }
  ];

  private menuMedico = [
    { titulo: 'Agenda', ruta: '/medico/agenda' },
    { titulo: 'Historial Medico', ruta: '/medico/historial' },
    { titulo: 'Pacientes', ruta: '/medico/pacientes' }
  ];

  private menuRecepcionista = [
    { titulo: 'Agenda', ruta: '/recepcionista/agenda' },
    { titulo: 'Pacientes', ruta: '/recepcionista/pacientes' }
  ];

  ngOnInit() {
    this.rolUsuario = localStorage.getItem('rol') || '';

    if (this.rolUsuario === 'Admin') {
      this.menuVisible = this.menuAdmin;
    } else if (this.rolUsuario === 'Medico') {
      this.menuVisible = this.menuMedico;
    } else if (this.rolUsuario === 'Recepcionista') {
      this.menuVisible = this.menuRecepcionista;
    } else {
      this.router.navigate(['/login']); // Si no hay rol, al login
    }
  }
}