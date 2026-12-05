import { Component, HostListener, inject } from '@angular/core';
import { EmpresaAtivaService } from '../../core/services/empresa-ativa.service';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { SidebarComponent } from '../../shared/components/sidebar/sidebar.component';
import { HeaderComponent } from '../../shared/components/header/header.component';

@Component({
  selector: 'dl-main-layout',
  standalone: true,
  imports: [RouterOutlet, SidebarComponent, HeaderComponent],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss',
})
export class MainLayoutComponent {
  readonly empresaAtiva = inject(EmpresaAtivaService);

  constructor(router: Router) {
    // Ao abrir outra tela, volta ao topo (a tela anterior podia estar rolada até embaixo).
    router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.irParaTopo());
  }

  /** Clicar no mesmo item do menu já aberto não navega; ainda assim leva ao topo. */
  @HostListener('click', ['$event'])
  aoClicar(ev: Event): void {
    const alvo = ev.target as HTMLElement | null;
    if (alvo?.closest('dl-sidebar a, dl-sidebar [routerLink]')) this.irParaTopo();
  }

  private irParaTopo(): void {
    // Rolagem animada (sem corte seco); quem prefere menos movimento no sistema recebe a rolagem instantânea.
    const reduzir = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = reduzir ? 'auto' : 'smooth';
    window.scrollTo({ top: 0, left: 0, behavior });
    document.querySelectorAll<HTMLElement>('.main-layout__content, .main-layout__body').forEach((e) => e.scrollTo({ top: 0, left: 0, behavior }));
  }
}
