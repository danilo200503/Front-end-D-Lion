import { Injectable, computed, inject, signal } from '@angular/core';
import { ClientesService } from './clientes.service';
import { Cliente } from '../models/cliente.model';

const CHAVE = 'dlion_empresa_ativa';

/**
 * Empresa (cliente) em que o usuário está trabalhando. Análises, histórico, apurações, lançamentos,
 * recebimentos, cobranças, relatórios e envios de arquivo ficam restritos a ela, para não misturar dados.
 */
@Injectable({ providedIn: 'root' })
export class EmpresaAtivaService {
  private readonly clientesService = inject(ClientesService);

  readonly clientes = signal<Cliente[]>([]);
  /** Fica verdadeiro depois da primeira tentativa de carregar a lista (com sucesso ou não). */
  readonly pronto = signal(false);
  readonly ativaId = signal<string>(this.lerSalva());
  /** Incrementa a cada troca de empresa; o layout usa para recarregar a tela atual. */
  readonly versao = signal(0);

  readonly ativa = computed(() => this.clientes().find((c) => c.id === this.ativaId()) ?? null);
  readonly nomeAtiva = computed(() => {
    const c = this.ativa();
    return c ? c.empresa || c.nome : '';
  });

  carregar(): void {
    this.clientesService.listar().subscribe({
      next: (lista) => {
        this.clientes.set(lista);
        const atual = this.ativaId();
        if (!lista.some((c) => c.id === atual)) this.definir(lista[0]?.id ?? '', false);
        this.pronto.set(true);
      },
      error: () => this.pronto.set(true),
    });
  }

  /** Atualiza a lista (ex.: depois de cadastrar um cliente) sem recarregar a tela. */
  recarregarLista(): void {
    this.clientesService.listar().subscribe({ next: (l) => this.clientes.set(l) });
  }

  selecionar(id: string): void {
    if (id === this.ativaId()) return;
    this.definir(id, true);
  }

  private definir(id: string, recarregarTela: boolean): void {
    this.ativaId.set(id);
    try {
      if (id) localStorage.setItem(CHAVE, id);
      else localStorage.removeItem(CHAVE);
    } catch {
      /* armazenamento indisponível: segue só em memória */
    }
    if (recarregarTela) this.versao.update((v) => v + 1);
  }

  /** Mantém apenas os itens da empresa ativa. Sem empresa ativa, devolve tudo. */
  filtrar<T>(lista: T[], clienteIdDe: (item: T) => string | null | undefined): T[] {
    const id = this.ativaId();
    return id ? lista.filter((i) => clienteIdDe(i) === id) : lista;
  }

  private lerSalva(): string {
    try {
      return localStorage.getItem(CHAVE) ?? '';
    } catch {
      return '';
    }
  }
}
