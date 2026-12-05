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
      id: 'parametrizacao',
      label: 'Parametrização',
      icon: 'tune',
      children: [
        { label: 'Empresas parametrizadas', icon: 'domain', route: '/parametrizacao' },
        { label: 'Cadastrar empresa', icon: 'add_business', route: '/parametrizacao/nova' },
        { label: 'Tabelas fiscais', icon: 'table_chart', route: '/parametros-fiscais' },
      ],
    },
    {
      id: 'documentos',
      label: 'Documentos Fiscais',
      icon: 'cloud_upload',
      children: [
        { label: 'Enviar XML', icon: 'code', route: '/documentos' },
        { label: 'Enviar CSV', icon: 'table_view', route: '/documentos/csv' },
        { label: 'Conversor de arquivos', icon: 'transform', route: '/documentos/conversor' },
        { label: 'Análises', icon: 'fact_check', route: '/analises' },
        { label: 'Histórico', icon: 'history', route: '/historico' },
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
        { label: 'Nova apuração', icon: 'add_circle', route: '/apuracao/nova' },
        { label: 'Apurações', icon: 'list_alt', route: '/apuracao' },
        { label: 'Recebimentos antecipados', icon: 'savings', route: '/recebimentos-antecipados' },
        { label: 'Lançamentos fiscais', icon: 'receipt_long', route: '/lancamentos' },
      ],
    },
    {
      id: 'planejamento',
      label: 'Planejamento tributário',
      icon: 'insights',
      children: [
        { label: 'Plano e simulação', icon: 'compare_arrows', route: '/plano-tributario' },
        { label: 'Saúde Fiscal', icon: 'health_and_safety', route: '/saude-fiscal' },
      ],
    },
    {
      id: 'relatorios',
      label: 'Relatórios',
      icon: 'summarize',
      children: [
        { label: 'Central de relatórios', icon: 'dashboard_customize', route: '/relatorios' },
        { label: 'Planilhas (XLS)', icon: 'grid_on', route: '/planilhas' },
        { label: 'Documentos e score', icon: 'description', route: '/relatorios/documentos' },
        { label: 'Apurações', icon: 'calculate', route: '/relatorios/apuracoes' },
        { label: 'Recebimentos antecipados', icon: 'savings', route: '/relatorios/recebimentos' },
        { label: 'Lançamentos fiscais', icon: 'receipt_long', route: '/relatorios/lancamentos' },
        { label: 'Saúde fiscal por empresa', icon: 'health_and_safety', route: '/relatorios/saude' },
        { label: 'Parametrização', icon: 'tune', route: '/relatorios/parametrizacao' },
        { label: 'Pré-emissão', icon: 'rule', route: '/relatorios/preemissao' },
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

  private static readonly CHAVE = 'dlion_menu_abertos';

  /** Módulos abertos. Vários podem ficar abertos ao mesmo tempo; só fecham quando o usuário clica neles. */
  readonly gruposAbertos = signal<ReadonlySet<string>>(this.carregarAbertos());

  constructor() {
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        const id = this.grupoDaRota(e.urlAfterRedirects);
        if (id && !this.gruposAbertos().has(id)) this.definirAbertos(new Set([...this.gruposAbertos(), id]));
      });
  }

  estaAberto(grupo: NavGroup): boolean {
    return this.gruposAbertos().has(grupo.id);
  }

  alternar(grupo: NavGroup): void {
    const novo = new Set(this.gruposAbertos());
    if (!novo.delete(grupo.id)) novo.add(grupo.id);
    this.definirAbertos(novo);
  }

  private definirAbertos(ids: Set<string>): void {
    this.gruposAbertos.set(ids);
    try {
      localStorage.setItem(SidebarComponent.CHAVE, JSON.stringify([...ids]));
    } catch {
      /* armazenamento indisponível: o menu continua funcionando sem lembrar */
    }
  }

  private carregarAbertos(): ReadonlySet<string> {
    const inicial = new Set<string>();
    try {
      const salvo = JSON.parse(localStorage.getItem(SidebarComponent.CHAVE) ?? '[]');
      if (Array.isArray(salvo)) salvo.forEach((i) => typeof i === 'string' && inicial.add(i));
    } catch {
      /* ignora valor inválido */
    }
    const daRota = this.grupoDaRota(this.router.url);
    if (daRota) inicial.add(daRota);
    return inicial;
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
