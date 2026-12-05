import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { signal } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';
import { SidebarStateService } from '../../../core/services/sidebar-state.service';
import { UsersService } from '../../../core/services/users.service';
import { EmpresaAtivaService } from '../../../core/services/empresa-ativa.service';
import { LogoComponent } from '../logo/logo.component';
import { AcessibilidadeComponent } from '../acessibilidade/acessibilidade.component';
import { AccessibilityService } from '../../../core/services/accessibility.service';

@Component({
  selector: 'dl-header',
  standalone: true,
  imports: [LogoComponent, RouterLink, AcessibilidadeComponent],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent implements OnInit, OnDestroy {
  private readonly sidebarState = inject(SidebarStateService);
  private readonly users = inject(UsersService);
  readonly empresaAtiva = inject(EmpresaAtivaService);
  private readonly a11y = inject(AccessibilityService);

  readonly titulo = signal<{ t: string; s: string }>({ t: 'D-LION', s: 'Sistema fiscal' });

  constructor(private auth: AuthService, private router: Router) {
    this.titulo.set(this.tituloDe(this.router.url));
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.titulo.set(this.tituloDe(this.router.url)));
  }

  private tituloDe(url: string): { t: string; s: string } {
    const seg = url.split('?')[0].split('/').filter(Boolean);
    const mapa: Record<string, [string, string]> = {
      dashboard: ['Dashboard', 'Visão geral da empresa ativa'],
      parametrizacao: ['Parametrização', 'Cadastro e dados fiscais das empresas'],
      documentos: ['Documentos fiscais', 'Envio de XML e CSV'],
      analises: ['Análises', 'Conferência dos documentos'],
      historico: ['Histórico', 'Análises já realizadas'],
      planilhas: ['Planilhas', 'Exportação em XLS'],
      'ia-fiscal': ['IA Fiscal', 'Assistente de explicações'],
      'pre-emissao': ['Emissão de notas', 'Pré-emissão e conferência'],
      apuracao: ['Apuração', 'Cálculo de impostos'],
      'recebimentos-antecipados': ['Recebimentos antecipados', 'Adiantamentos de clientes'],
      lancamentos: ['Lançamentos fiscais', 'Entradas e saídas'],
      'plano-tributario': ['Planejamento tributário', 'Simulação de regimes'],
      'saude-fiscal': ['Saúde fiscal', 'Indicadores da empresa'],
      relatorios: ['Relatórios', 'XLS e PDF'],
      clientes: ['Clientes', 'Cadastro do escritório'],
      cobrancas: ['Cobranças', 'Honorários e envios'],
      'parametros-fiscais': ['Tabelas fiscais', 'Alíquotas e vigências'],
      perfil: ['Meu perfil', 'Dados da conta'],
      configuracoes: ['Configurações', 'Preferências do sistema'],
    };
    const [t, s] = mapa[seg[0]] ?? ['D-LION', 'Sistema fiscal'];
    return { t, s };
  }

  ngOnDestroy(): void {
    this.a11y.noCabecalho.set(false);
  }

  ngOnInit(): void {
    this.a11y.noCabecalho.set(true);
    this.empresaAtiva.carregar();
    // Traz cargo, telefone e empresa para exibir abaixo do nome.
    this.users.meuPerfil().subscribe({
      next: (p) => this.auth.atualizarUsuarioLocal({ nome: p.nome, cargo: p.cargo ?? '', telefone: p.telefone ?? '', empresaNome: p.company?.name }),
      error: () => undefined,
    });
  }

  get usuario() {
    return this.auth.currentUser();
  }

  abrirMenu(): void {
    this.sidebarState.toggle();
  }

  sair(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
