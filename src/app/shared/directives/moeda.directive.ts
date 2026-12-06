import { Directive, ElementRef, HostListener, Input, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/**
 * Campo de dinheiro: mostra "R$ 1.234,56" enquanto a pessoa digita (os dígitos entram da direita para a esquerda)
 * e entrega ao formulário um número (ou null quando vazio). Com `permiteNegativo`, aceita "-" (ex.: prejuízo).
 */
@Directive({
  selector: 'input[dlMoeda]',
  standalone: true,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MoedaDirective), multi: true }],
})
export class MoedaDirective implements ControlValueAccessor {
  @Input() permiteNegativo = false;

  private readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private onChange: (v: number | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(valor: number | string | null | undefined): void {
    const n = valor === null || valor === undefined || valor === '' ? null : Number(valor);
    this.el.value = n === null || Number.isNaN(n) ? '' : this.formatar(n);
  }

  registerOnChange(fn: (v: number | null) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(desabilitado: boolean): void { this.el.disabled = desabilitado; }

  @HostListener('input')
  aoDigitar(): void {
    const bruto = this.el.value;
    const negativo = this.permiteNegativo && bruto.includes('-');
    const digitos = bruto.replace(/\D/g, '');
    if (digitos === '') {
      this.el.value = negativo ? '-' : '';
      this.onChange(null);
      return;
    }
    const valor = (negativo ? -1 : 1) * (Number(digitos) / 100);
    this.el.value = this.formatar(valor);
    this.onChange(valor);
  }

  @HostListener('blur')
  aoSair(): void {
    if (this.el.value === '-') this.el.value = '';
    this.onTouched();
  }

  private formatar(v: number): string {
    return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
}
