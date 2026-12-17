export interface LetterContent {
  greeting: string;
  paragraphs: string[];
  signature: string;
  dateLabel: string;
}

export class LetterModal {
  private backdropEl: HTMLElement;
  private envelopeEl: HTMLElement;
  private closeBtn: HTMLButtonElement;
  private isOpen = false;
  private openTimer: number | null = null;
  private closeTimer: number | null = null;

  constructor(content: LetterContent) {
    this.backdropEl = document.createElement('div');
    this.backdropEl.id = 'letter-modal';
    this.backdropEl.className = 'letter-modal';
    this.backdropEl.setAttribute('role', 'dialog');
    this.backdropEl.setAttribute('aria-modal', 'true');
    this.backdropEl.setAttribute('aria-labelledby', 'letter-heading');
    this.backdropEl.hidden = true;

    const paragraphsHtml = content.paragraphs
      .map((p) => `<p class="letter-body-text">${p}</p>`)
      .join('');

    this.backdropEl.innerHTML = `
      <div class="letter-stage">
        <div class="envelope-wrapper" id="envelope-wrapper">
          <div class="envelope-back" aria-hidden="true"></div>
          <article class="letter-paper" id="letter-paper">
            <button type="button" class="letter-close-btn" id="letter-close-btn" aria-label="Đóng lá thư">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
            <div class="letter-ornament" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path d="M12 2L14.4 8.6L21 9.2L16 13.7L17.5 20.3L12 16.8L6.5 20.3L8 13.7L3 9.2L9.6 8.6L12 2Z" stroke="currentColor" stroke-width="1.4" fill="currentColor" fill-opacity="0.18"/>
              </svg>
            </div>
            <h2 id="letter-heading" class="letter-greeting">${content.greeting}</h2>
            <div class="letter-body">${paragraphsHtml}</div>
            <div class="letter-footer">
              <p class="letter-signature">${content.signature}</p>
              <p class="letter-date">${content.dateLabel}</p>
            </div>
          </article>
          <div class="envelope-front" aria-hidden="true"></div>
          <div class="envelope-flap" aria-hidden="true">
            <span class="envelope-seal"></span>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(this.backdropEl);

    this.envelopeEl = this.backdropEl.querySelector(
      '#envelope-wrapper',
    ) as HTMLElement;
    this.closeBtn = this.backdropEl.querySelector(
      '#letter-close-btn',
    ) as HTMLButtonElement;

    this.closeBtn.addEventListener('click', () => this.close());
    this.backdropEl.addEventListener('click', (e) => {
      if (
        e.target === this.backdropEl ||
        (e.target as HTMLElement).classList.contains('letter-stage')
      ) {
        this.close();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) {
        this.close();
      }
    });
  }

  public open() {
    if (this.isOpen) return;
    this.isOpen = true;

    if (this.closeTimer !== null) {
      window.clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }

    this.backdropEl.hidden = false;
    this.envelopeEl.classList.remove('is-flap-open', 'is-paper-out');
    // Force layout flush so CSS transitions trigger cleanly from start state
    void this.backdropEl.offsetWidth;
    this.backdropEl.classList.add('is-visible');

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    if (reducedMotion) {
      this.envelopeEl.classList.add('is-flap-open', 'is-paper-out');
      this.closeBtn.focus();
      return;
    }

    // Choreography: 1) envelope enters -> 2) flap opens -> 3) letter glides out & unfolds
    this.openTimer = window.setTimeout(() => {
      this.envelopeEl.classList.add('is-flap-open');
      this.openTimer = window.setTimeout(() => {
        this.envelopeEl.classList.add('is-paper-out');
        this.closeBtn.focus();
      }, 360);
    }, 240);
  }

  public close() {
    if (!this.isOpen) return;
    this.isOpen = false;

    if (this.openTimer !== null) {
      window.clearTimeout(this.openTimer);
      this.openTimer = null;
    }

    this.envelopeEl.classList.remove('is-paper-out');
    this.closeTimer = window.setTimeout(() => {
      this.envelopeEl.classList.remove('is-flap-open');
      this.backdropEl.classList.remove('is-visible');
      this.closeTimer = window.setTimeout(() => {
        if (!this.isOpen) {
          this.backdropEl.hidden = true;
        }
      }, 340);
    }, 220);
  }
}
