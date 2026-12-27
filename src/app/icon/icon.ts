import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Outlines of the few Material Icons this site uses (Apache License 2.0,
 * https://github.com/google/material-design-icons), extracted from the icon
 * font so the page doesn't download a 128 KB font for five glyphs.
 */
const PATHS = {
  menu: 'M3 6H21V8.02H3ZM3 12.98V11.02H21V12.98ZM3 18V15.98H21V18Z',
  home: 'M9.98 20.02H5.02V12H2.02L12 3L21.98 12H18.98V20.02H14.02V14.02H9.98Z',
  add_to_photos:
    'M18.98 11.02V9H15V5.02H12.98V9H9V11.02H12.98V15H15V11.02ZM20.02 2.02Q20.81 2.02 21.4 2.6Q21.98 3.19 21.98 3.98V15.98Q21.98 16.78 21.4 17.39Q20.81 18 20.02 18H8.02Q7.22 18 6.61 17.39Q6 16.78 6 15.98V3.98Q6 3.19 6.61 2.6Q7.22 2.02 8.02 2.02ZM3.98 6V20.02H18V21.98H3.98Q3.19 21.98 2.6 21.4Q2.02 20.81 2.02 20.02V6Z',
  feedback:
    'M12.98 9.98V6H11.02V9.98ZM12.98 14.02V12H11.02V14.02ZM20.02 2.02Q20.81 2.02 21.4 2.6Q21.98 3.19 21.98 3.98V15.98Q21.98 16.78 21.4 17.39Q20.81 18 20.02 18H6L2.02 21.98V3.98Q2.02 3.19 2.6 2.6Q3.19 2.02 3.98 2.02Z',
  color_lens:
    'M16.43 11.58Q16.88 12 17.48 12Q18.09 12 18.54 11.58Q18.98 11.16 18.98 10.5Q18.98 9.84 18.54 9.42Q18.09 9 17.48 9Q16.88 9 16.43 9.42Q15.98 9.84 15.98 10.5Q15.98 11.16 16.43 11.58ZM13.43 7.57Q13.88 8.02 14.48 8.02Q15.09 8.02 15.54 7.57Q15.98 7.12 15.98 6.52Q15.98 5.91 15.54 5.46Q15.09 5.02 14.48 5.02Q13.88 5.02 13.43 5.46Q12.98 5.91 12.98 6.52Q12.98 7.12 13.43 7.57ZM8.46 7.57Q8.91 8.02 9.52 8.02Q10.12 8.02 10.57 7.57Q11.02 7.12 11.02 6.52Q11.02 5.91 10.57 5.46Q10.12 5.02 9.52 5.02Q8.91 5.02 8.46 5.46Q8.02 5.91 8.02 6.52Q8.02 7.12 8.46 7.57ZM5.46 11.58Q5.91 12 6.52 12Q7.12 12 7.57 11.58Q8.02 11.16 8.02 10.5Q8.02 9.84 7.57 9.42Q7.12 9 6.52 9Q5.91 9 5.46 9.42Q5.02 9.84 5.02 10.5Q5.02 11.16 5.46 11.58ZM12 3Q15.7 3 18.35 5.34Q21 7.69 21 11.02Q21 13.08 19.52 14.53Q18.05 15.98 15.98 15.98H14.25Q13.59 15.98 13.17 16.43Q12.75 16.88 12.75 17.48Q12.75 18 13.12 18.47Q13.5 18.94 13.5 19.5Q13.5 20.16 13.08 20.58Q12.66 21 12 21Q8.25 21 5.62 18.38Q3 15.75 3 12Q3 8.25 5.62 5.62Q8.25 3 12 3Z',
} as const;

export type IconName = keyof typeof PATHS;

@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path [attr.d]="d()" />
  </svg>`,
  styleUrl: './icon.sass',
})
export class Icon {
  readonly name = input.required<IconName>();
  protected readonly d = computed(() => PATHS[this.name()]);
}
