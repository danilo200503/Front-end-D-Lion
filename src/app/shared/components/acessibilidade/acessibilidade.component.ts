import { Component, ElementRef, Input, HostListener, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AccessibilityService, CLARIDADE_MAX, CLARIDADE_MIN, ESCALA_MAXIMA, ESCALA_MINIMA, PASSO_ESCALA } from '../../../core/services/accessibility.service';

@Component({
  selector: 'dl-acessibilidade',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './acessibilidade.component.html',
  styleUrl: './acessibilidade.component.scss',
})
export class AcessibilidadeComponent {
  readonly a11y = inject(AccessibilityService);
  private readonly el = inject(ElementRef<HTMLElement>);
  /** Botão flutuante no canto da tela (telas sem cabeçalho, como login). */
  @Input() flutuante = false;
  readonly painelAberto = signal(false);
  readonly ESCALA_MINIMA = ESCALA_MINIMA;
  readonly ESCALA_MAXIMA = ESCALA_MAXIMA;
  readonly PASSO = PASSO_ESCALA;
  readonly CLARIDADE_MIN = CLARIDADE_MIN;
  readonly CLARIDADE_MAX = CLARIDADE_MAX;
  /** Valor mostrado enquanto o usuário arrasta; o zoom só é aplicado ao soltar, para a barra não "fugir" do mouse. */
  readonly previaFonte = signal<number | null>(null);

  @HostListener('document:click', ['$event'])
  aoClicarFora(e: Event): void {
    if (this.painelAberto() && !this.el.nativeElement.contains(e.target)) this.fecharPainel();
  }

  @HostListener('document:keydown.escape')
  aoEsc(): void { this.fecharPainel(); }

  arrastarFonte(ev: Event): void { this.previaFonte.set(Number((ev.target as HTMLInputElement).value)); }

  soltarFonte(ev: Event): void {
    this.a11y.definirFonte(Number((ev.target as HTMLInputElement).value));
    this.previaFonte.set(null);
  }

  alternarPainel(): void {
    this.painelAberto.set(!this.painelAberto());
  }

  fecharPainel(): void {
    this.painelAberto.set(false);
  }
}
