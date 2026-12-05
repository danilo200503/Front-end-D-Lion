import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ClientesService } from '../../../core/services/clientes.service';
import { ClientePayload } from '../../../core/models/cliente.model';

@Component({
  selector: 'dl-cliente-form-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, MatCardModule, MatIconModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSnackBarModule],
  template: `
    <div class="dl-form-page">
      <div>
        <a routerLink="/clientes" class="dl-form-page__voltar"><mat-icon>arrow_back</mat-icon> Voltar para os clientes</a>
        <h1 class="dl-display">{{ id() ? 'Editar cliente' : 'Novo cliente' }}</h1>
        <p class="dl-text-muted">Dados de contato. O cadastro fiscal completo (regime, atividade, tributos) fica em <a routerLink="/parametrizacao">Parametrização</a>.</p>
      </div>
      <form [formGroup]="form" (ngSubmit)="salvar()" class="dl-form-page">
        <mat-card class="dl-card dl-form-page__card">
          <h2><mat-icon>person</mat-icon> Dados do cliente</h2>
          <div class="dl-form-page__grid">
            <mat-form-field appearance="outline"><mat-label>Nome</mat-label><input matInput formControlName="nome" /><mat-error>O nome é obrigatório.</mat-error></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Empresa</mat-label><input matInput formControlName="empresa" /></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>CPF/CNPJ</mat-label><input matInput formControlName="cpfCnpj" /></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Telefone (com DDD)</mat-label><input matInput formControlName="telefone" placeholder="Ex: 11987654321" /></mat-form-field>
            <mat-form-field appearance="outline" class="span2"><mat-label>E-mail</mat-label><input matInput type="email" formControlName="email" /><mat-error>Informe um e-mail válido.</mat-error></mat-form-field>
          </div>
        </mat-card>
        <div class="dl-form-page__rodape">
          <a mat-button routerLink="/clientes">Cancelar</a>
          <button mat-flat-button color="primary" type="submit" [disabled]="salvando()"><mat-icon>save</mat-icon> {{ salvando() ? 'Salvando...' : 'Salvar' }}</button>
        </div>
      </form>
    </div>
  `,
})
export class ClienteFormPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(ClientesService);
  private readonly snackBar = inject(MatSnackBar);

  readonly id = signal<string | null>(this.route.snapshot.paramMap.get('id'));
  readonly salvando = signal(false);
  readonly form = this.fb.nonNullable.group({
    nome: ['', [Validators.required, Validators.minLength(2)]],
    empresa: [''],
    cpfCnpj: [''],
    email: ['', [Validators.email]],
    telefone: [''],
  });

  ngOnInit(): void {
    const id = this.id();
    if (!id) return;
    this.service.buscarPorId(id).subscribe({
      next: (c) => this.form.patchValue({ nome: c.nome, empresa: c.empresa ?? '', cpfCnpj: c.cpfCnpj ?? '', email: c.email ?? '', telefone: c.telefone ?? '' }),
      error: (e: Error) => this.snackBar.open(e.message, 'Fechar', { duration: 4000 }),
    });
  }

  salvar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const payload: ClientePayload = { nome: v.nome, empresa: v.empresa || undefined, cpfCnpj: v.cpfCnpj || undefined, email: v.email || undefined, telefone: v.telefone || undefined };
    const id = this.id();
    this.salvando.set(true);
    (id ? this.service.atualizar(id, payload) : this.service.criar(payload)).subscribe({
      next: () => {
        this.snackBar.open('Cliente salvo com sucesso.', 'Fechar', { duration: 3000 });
        this.router.navigate(['/clientes']);
      },
      error: (e: Error) => {
        this.salvando.set(false);
        this.snackBar.open(`Erro: ${e.message}`, 'Fechar', { duration: 4000 });
      },
    });
  }
}
