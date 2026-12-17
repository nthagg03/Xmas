import type { LightMode } from '../scene/loadTreeModel.ts';

export interface ControlBarHandlers {
  initialAutoRotate: boolean;
  initialLightMode: LightMode;
  initialSnow: boolean;
  onToggleAutoRotate: () => boolean;
  onCycleLightMode: () => LightMode;
  onToggleSnow: () => boolean;
  onToggleMusic: () => boolean;
  onResetCamera: () => void;
}

const LIGHT_LABELS: Record<LightMode, string> = {
  twinkle: 'Đèn nhấp nháy',
  steady: 'Đèn sáng đều',
  soft: 'Đèn dịu nhẹ',
};

const ICONS = {
  rotate: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3.2-6.9"/><polyline points="21 3 21 9 15 9"/></svg>`,
  light: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M2 12h3M19 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12"/><circle cx="12" cy="12" r="4"/></svg>`,
  snow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="2" x2="12" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/><line x1="19.07" y1="4.93" x2="4.93" y2="19.07"/></svg>`,
  music: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
  reset: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>`,
};

export function createControlBar(
  container: HTMLElement,
  handlers: ControlBarHandlers,
) {
  const createButton = (
    id: string,
    iconSvg: string,
    label: string,
    title: string,
    active = false,
  ): HTMLButtonElement => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = id;
    btn.className = active ? 'ctrl-btn is-active' : 'ctrl-btn';
    btn.title = title;
    btn.setAttribute('aria-pressed', String(active));
    btn.innerHTML = `${iconSvg}<span class="ctrl-label">${label}</span>`;
    return btn;
  };

  const rotateBtn = createButton(
    'btn-auto-rotate',
    ICONS.rotate,
    'Tự xoay',
    'Bật / tắt tự động xoay (Phím Space)',
    handlers.initialAutoRotate,
  );

  const lightBtn = createButton(
    'btn-light-mode',
    ICONS.light,
    LIGHT_LABELS[handlers.initialLightMode],
    'Chuyển chế độ ánh đèn cây thông',
    true,
  );
  lightBtn.removeAttribute('aria-pressed');

  const snowBtn = createButton(
    'btn-snow',
    ICONS.snow,
    'Tuyết rơi',
    'Bật / tắt hiệu ứng tuyết rơi 3D',
    handlers.initialSnow,
  );

  const musicBtn = createButton(
    'btn-music',
    ICONS.music,
    'Hộp nhạc',
    'Bật / tắt giai điệu hộp nhạc Giáng sinh',
    false,
  );

  const divider = document.createElement('span');
  divider.className = 'ctrl-divider';
  divider.setAttribute('aria-hidden', 'true');

  const resetBtn = createButton(
    'btn-reset-view',
    ICONS.reset,
    'Góc chuẩn',
    'Đặt lại góc nhìn mặc định (Phím R hoặc nhấp đúp)',
    false,
  );
  resetBtn.removeAttribute('aria-pressed');

  rotateBtn.addEventListener('click', () => {
    const next = handlers.onToggleAutoRotate();
    rotateBtn.classList.toggle('is-active', next);
    rotateBtn.setAttribute('aria-pressed', String(next));
  });

  lightBtn.addEventListener('click', () => {
    const nextMode = handlers.onCycleLightMode();
    const labelEl = lightBtn.querySelector('.ctrl-label');
    if (labelEl) {
      labelEl.textContent = LIGHT_LABELS[nextMode];
    }
    lightBtn.classList.toggle('is-active', nextMode !== 'soft');
  });

  snowBtn.addEventListener('click', () => {
    const next = handlers.onToggleSnow();
    snowBtn.classList.toggle('is-active', next);
    snowBtn.setAttribute('aria-pressed', String(next));
  });

  musicBtn.addEventListener('click', () => {
    const next = handlers.onToggleMusic();
    musicBtn.classList.toggle('is-active', next);
    musicBtn.setAttribute('aria-pressed', String(next));
  });

  resetBtn.addEventListener('click', () => {
    handlers.onResetCamera();
  });

  // Spacebar shortcut for auto-rotate
  window.addEventListener('keydown', (e) => {
    if (
      e.code === 'Space' &&
      !(e.target instanceof HTMLButtonElement) &&
      !(e.target instanceof HTMLInputElement)
    ) {
      e.preventDefault();
      rotateBtn.click();
    }
  });

  container.append(rotateBtn, lightBtn, snowBtn, musicBtn, divider, resetBtn);
}
