import { Component } from '@angular/core';
import { MatExpansionModule } from '@angular/material/expansion';

@Component({
  selector: 'app-footer',
  imports: [MatExpansionModule],
  templateUrl: './footer.html',
  styleUrl: './footer.sass',
})
export class Footer {
  protected readonly repoUrl = 'https://github.com/taghead/burger.andrewchander.com';
}
