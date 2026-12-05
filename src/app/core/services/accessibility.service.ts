import { Injectable, effect, signal } from '@angular/core';

export type ModoCor = 'padrao' | 'escala-cinza';

interface PreferenciasAcessibilidade {
  escalaFonte: number;
  altoContraste: boolean;
  modoEscuro: boolean;
  modoCor: ModoCor;
  claridadeEscuro: number;
}

const CHAVE_STORAGE = 'dlion-acessibilidade';
export const ESCALA_MINIMA = 80;
export const ESCALA_MAXIMA = 150;
export const PASSO_ESCALA = 5;
export const CLARIDADE_MIN = 10;
export const CLARIDADE_MAX = 40;

const PADRAO: PreferenciasAcessibilidade = {
  escalaFonte: 100,
  altoContraste: false,
  modoEscuro: false,
  modoCor: 'padrao',
  claridadeEscuro: 22,
};

@Injectable({ providedIn: 'root' })
export class AccessibilityService {
  readonly escalaFonte = signal(PADRAO.escalaFonte);
  readonly altoContraste = signal(PADRAO.altoContraste);
  readonly modoEscuro = signal(PADRAO.modoEscuro);
  readonly modoCor = signal<ModoCor>(PADRAO.modoCor);
  /** Claridade do fundo no modo escuro (10 = quase preto, 40 = cinza médio). */
  readonly claridadeEscuro = signal(PADRAO.claridadeEscuro);
  /** Verdadeiro quando o botão está no cabeçalho; esconde o botão flutuante. */
  readonly noCabecalho = signal(false);

  constructor() {
    this.carregarPreferencias();

    effect(() => {
      this.aplicarNoDocumento();
      this.salvarPreferencias();
    });
  }

  aumentarFonte(): void {
    this.escalaFonte.update((valor) => Math.min(ESCALA_MAXIMA, Math.round((valor + PASSO_ESCALA) * 10) / 10));
  }

  diminuirFonte(): void {
    this.escalaFonte.update((valor) => Math.max(ESCALA_MINIMA, Math.round((valor - PASSO_ESCALA) * 10) / 10));
  }

  definirFonte(valor: number): void {
    const v = Math.round(Number(valor) / PASSO_ESCALA) * PASSO_ESCALA;
    if (Number.isFinite(v)) this.escalaFonte.set(Math.min(ESCALA_MAXIMA, Math.max(ESCALA_MINIMA, v)));
  }

  definirClaridadeEscuro(valor: number): void {
    const v = Math.round(Number(valor));
    if (Number.isFinite(v)) this.claridadeEscuro.set(Math.min(CLARIDADE_MAX, Math.max(CLARIDADE_MIN, v)));
  }

  restaurarFonte(): void {
    this.escalaFonte.set(PADRAO.escalaFonte);
  }

  alternarAltoContraste(): void {
    this.altoContraste.update((valor) => !valor);
  }

  alternarModoEscuro(): void {
    this.modoEscuro.update((valor) => !valor);
  }

  definirModoCor(modo: ModoCor): void {
    this.modoCor.set(modo);
  }

  restaurarTudo(): void {
    this.escalaFonte.set(PADRAO.escalaFonte);
    this.altoContraste.set(PADRAO.altoContraste);
    this.modoEscuro.set(PADRAO.modoEscuro);
    this.modoCor.set(PADRAO.modoCor);
    this.claridadeEscuro.set(PADRAO.claridadeEscuro);
  }

  private aplicarNoDocumento(): void {
    const corpo = document.body;
    (corpo.style as unknown as { zoom: string }).zoom = `${this.escalaFonte()}%`;
    corpo.classList.toggle('dl-a11y-alto-contraste', this.altoContraste());
    corpo.classList.toggle('dl-a11y-escuro', this.modoEscuro());
    corpo.classList.toggle('dl-a11y-escala-cinza', this.modoCor() === 'escala-cinza');
    this.aplicarPaletaEscura(corpo);
  }

  /** Gera as cores do modo escuro a partir da claridade escolhida (tons de grafite, não preto puro). */
  private aplicarPaletaEscura(corpo: HTMLElement): void {
    const nomes = ['--dl-white', '--dl-gray-100', '--dl-gray-200'];
    if (!this.modoEscuro() || this.altoContraste()) {
      nomes.forEach((n) => corpo.style.removeProperty(n));
      return;
    }
    const l = this.claridadeEscuro();
    corpo.style.setProperty('--dl-gray-100', `hsl(220 12% ${l}%)`);
    corpo.style.setProperty('--dl-white', `hsl(220 12% ${l + 7}%)`);
    corpo.style.setProperty('--dl-gray-200', `hsl(220 10% ${l + 18}%)`);
  }

  private salvarPreferencias(): void {
    const preferencias: PreferenciasAcessibilidade = {
      escalaFonte: this.escalaFonte(),
      altoContraste: this.altoContraste(),
      modoEscuro: this.modoEscuro(),
      modoCor: this.modoCor(),
      claridadeEscuro: this.claridadeEscuro(),
    };

    try {
      localStorage.setItem(CHAVE_STORAGE, JSON.stringify(preferencias));
    } catch {
      /* armazenamento indisponível; segue sem persistir */
    }
  }

  private carregarPreferencias(): void {
    try {
      const bruto = localStorage.getItem(CHAVE_STORAGE);
      if (!bruto) return;

      const preferencias = JSON.parse(bruto) as Partial<PreferenciasAcessibilidade>;
      if (typeof preferencias.escalaFonte === 'number') this.definirFonte(preferencias.escalaFonte);
      if (typeof preferencias.altoContraste === 'boolean') this.altoContraste.set(preferencias.altoContraste);
      if (typeof preferencias.modoEscuro === 'boolean') this.modoEscuro.set(preferencias.modoEscuro);
      if (typeof preferencias.claridadeEscuro === 'number') this.definirClaridadeEscuro(preferencias.claridadeEscuro);
      if (preferencias.modoCor === 'padrao' || preferencias.modoCor === 'escala-cinza') {
        this.modoCor.set(preferencias.modoCor);
      }
    } catch {
      /* preferências corrompidas; segue com o padrão */
    }
  }
}
