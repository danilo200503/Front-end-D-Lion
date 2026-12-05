import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AcessibilidadeComponent } from './shared/components/acessibilidade/acessibilidade.component';
import { AccessibilityService } from './core/services/accessibility.service';

@Component({
  selector: 'dl-root',
  standalone: true,
  imports: [RouterOutlet, AcessibilidadeComponent],
  templateUrl: './app.component.html',
})
export class AppComponent {
  readonly a11y = inject(AccessibilityService);
}
