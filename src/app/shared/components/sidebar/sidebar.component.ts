import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { LogoComponent } from '../logo/logo.component';
import { SidebarStateService } from '../../../core/services/sidebar-state.service';

interface NavLink {
  label: string;
  icon: string;
  route: string;
  queryParams?: Record<string, string>;
}

interface NavGroup {
  id: string;
  label: string;
  icon: string;
  /** Item único (sem submenu) */
  route?: string;
  children?: NavLink[];
}

@Component({
  selector: 'dl-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, LogoComponent],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
})
export class SidebarComponent {
  private readonly sidebarState = inject(SidebarStateService);
  private readonly router = inject(Router);

  readonly isOpenMobile = this.sidebarState.isOpenMobile;

  readonly exato = { paths: 'exact', queryParams: 'exact', fragment: 'ignored', matrixParams: 'ignored' } as const;

  readonly grupos: NavGroup[] = [
    { id: 'dashboard', label: 'Dashboard', icon: 'space_dashboard', route: '/dashboard' },
    {
      id: 'documentos',
      label: 'Documentos Fiscais',
      icon: 'cloud_upload',
      children: [
        { label: 'Enviar XML', icon: 'upload_file', route: '/documentos' },
        { label: 'Análises', icon: 'fact_check', route: '/analises' },
        { label: 'Histórico', icon: 'history', route: '/historico' },
        { label: 'Planilhas', icon: 'grid_on', route: '/planilhas' },
        { label: 'IA Fiscal', icon: 'psychology', route: '/ia-fiscal' },
      ],
    },
    {
      id: 'emissao',
      label: 'Emissão de notas',
      icon: 'edit_note',
      children: [
        { label: 'Pré-emissão e conferência', icon: 'rule', route: '/pre-emissao' },
      ],
    },
    {
      id: 'apuracao',
      label: 'Apuração',
      icon: 'calculate',
      children: [
        { label: 'Nova apuração', icon: 'add_circle', route: '/apuracao', queryParams: { nova: '1' } },
        { label: 'Apurações', icon: 'list_alt', route: '/apuracao' },
        { label: 'Recebimentos antecipados', icon: 'savings', route: '/recebimentos-antecipados' },
        { label: 'Lançamentos fiscais', icon: 'receipt_long', route: '/lancamentos' },
      ],
    },
    {
      id: 'planejamento',
      label: 'Planejamento e relatórios',
      icon: 'insights',
      children: [
        { label: 'Saúde Fiscal', icon: 'health_and_safety', route: '/saude-fiscal' },
        { label: 'Plano Tributário', icon: 'insights', route: '/plano-tributario' },
        { label: 'Parâmetros fiscais', icon: 'tune', route: '/parametros-fiscais' },
      ],
    },
    {
      id: 'escritorio',
      label: 'Escritório',
      icon: 'business_center',
      children: [
        { label: 'Clientes', icon: 'group', route: '/clientes' },
        { label: 'Cobranças', icon: 'request_quote', route: '/cobrancas' },
      ],
    },
    { id: 'configuracoes', label: 'Configurações', icon: 'settings', route: '/configuracoes' },
  ];

  /** Módulo aberto (somente um por vez, para o menu não crescer demais). */
  readonly grupoAberto = signal<string | null>(this.grupoDaRota(this.router.url));

  constructor() {
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        const id = this.grupoDaRota(e.urlAfterRedirects);
        if (id) this.grupoAberto.set(id);
      });
  }

  alternar(grupo: NavGroup): void {
    this.grupoAberto.set(this.grupoAberto() === grupo.id ? null : grupo.id);
  }

  fecharMenuMobile(): void {
    this.sidebarState.close();
  }

  private grupoDaRota(url: string): string | null {
    const caminho = url.split('?')[0];
    const g = this.grupos.find((x) => x.children?.some((c) => caminho.startsWith(c.route)));
    return g?.id ?? null;
  }
}
