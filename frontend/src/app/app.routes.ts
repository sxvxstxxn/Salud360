import { Routes } from '@angular/router';
import { Login } from './features/auth/login/login'; 
import { Layout } from './shared/layout/layout'; 

export const routes: Routes = [
  // Pantalla pública
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: Login },

  // Pantallas Privadas (Dentro del Layout)
  { 
    path: '', 
    component: Layout, 
    children: [
      // --- RUTAS DEL ADMINISTRADOR ---
      { 
        path: 'admin/inicio', 
        loadComponent: () => import('./features/admin/dashboard/dashboard').then(m => m.Dashboard) 
      },
      { 
        path: 'admin/especialidades', 
        loadComponent: () => import('./features/admin/especialidades/especialidades').then(m => m.Especialidades) 
      },
      { 
        path: 'admin/medicos', 
        loadComponent: () => import('./features/admin/medicos/medicos').then(m => m.MedicosComponent) 
      },
      { 
        path: 'admin/recepcionistas', 
        loadComponent: () => import('./features/admin/recepcionistas/recepcionistas').then(m => m.RecepcionistasComponent) 
      },

      // --- RUTAS DE LA AGENDA, PACIENTES E HISTORIAL MÉDICO ---
      { 
        path: 'recepcionista/agenda', 
        loadComponent: () => import('./features/medico/agenda/agenda').then(m => m.AgendaComponent) 
      },
      { 
        path: 'medico/agenda', 
        loadComponent: () => import('./features/medico/agenda/agenda').then(m => m.AgendaComponent) 
      },
      { 
        path: 'recepcionista/pacientes', 
        loadComponent: () => import('./features/medico/pacientes/lista-pacientes/lista-pacientes').then(m => m.ListaPacientesComponent) 
      },
      { 
        path: 'medico/pacientes', 
        loadComponent: () => import('./features/medico/pacientes/lista-pacientes/lista-pacientes').then(m => m.ListaPacientesComponent) 
      },
      { 
        path: 'medico/historial', 
        loadComponent: () => import('./features/medico/historial/historial').then(m => m.HistorialMedicoComponent) 
      }
    ]
  }
];