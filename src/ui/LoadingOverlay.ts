export class LoadingOverlay {
  private overlayEl: HTMLElement | null;
  private barFillEl: HTMLElement | null;
  private percentEl: HTMLElement | null;

  constructor() {
    this.overlayEl = document.getElementById('loading-overlay');
    this.barFillEl = document.getElementById('loading-bar-fill');
    this.percentEl = document.getElementById('loading-percent');
  }

  public setProgress(percent: number) {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    if (this.barFillEl) {
      this.barFillEl.style.width = `${clamped}%`;
    }
    if (this.percentEl) {
      this.percentEl.textContent = `${clamped}%`;
    }
  }

  public hide() {
    this.setProgress(100);
    window.setTimeout(() => {
      this.overlayEl?.classList.add('is-hidden');
    }, 220);
  }

  public showError(message: string) {
    if (this.percentEl) {
      this.percentEl.textContent = message;
    }
  }
}
