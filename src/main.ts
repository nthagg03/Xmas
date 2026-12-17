import './styles/main.css';
import { SceneManager } from './scene/SceneManager.ts';
import type { LightMode } from './scene/loadTreeModel.ts';
import { LoadingOverlay } from './ui/LoadingOverlay.ts';
import { createControlBar } from './ui/ControlBar.ts';
import { MusicBox } from './ui/MusicBox.ts';
import { LetterModal, type LetterContent } from './ui/LetterModal.ts';

const LETTER_CONTENT: LetterContent = {
  greeting: 'Gửi bạn thân mến,',
  paragraphs: [
    'Giữa đêm đông tuyết rơi và ánh đèn lung linh bên cây thông Noel, mình muốn gửi đến bạn một lời chúc thật dịu dàng và ấm áp.',
    'Cảm ơn bạn vì đã luôn cố gắng suốt một năm vừa qua. Mong rằng mùa Giáng sinh này sẽ mang đến thật nhiều bình an, tiếng cười và những khoảnh khắc đáng nhớ bên người thân yêu.',
    'Chúc mọi ước nguyện trong năm mới của bạn đều tỏa sáng rực rỡ như ngôi sao trên đỉnh cây thông kia nhé!',
  ],
  signature: 'Thân mến, Giáng Sinh An Lành',
  dateLabel: 'Đêm Noel · 2026',
};

const GIFT_WISHES = [
  'Chúc bạn một mùa Giáng sinh ấm áp, an lành và trọn vẹn niềm vui.',
  'Mong mọi điều tốt đẹp và bình an sẽ gõ cửa ngôi nhà của bạn.',
  'Chúc những ước mơ trong năm mới đều tỏa sáng rực rỡ như ngôi sao đỉnh thông.',
  'Giáng sinh vui vẻ! Chúc bạn luôn mạnh khỏe và hạnh phúc bên người thân yêu.',
  'Gửi đến bạn một chút ánh sáng ấm áp giữa đêm đông tuyết rơi.',
  'Chúc mùa lễ hội ngập tràn tiếng cười, yêu thương và những bất ngờ ngọt ngào.',
  'Mong rằng mọi hành trình phía trước của bạn đều thuận lợi và đầy cảm hứng.',
  'Chúc đêm Noel thật dịu dàng và năm mới thật nhiều may mắn.',
];

const LIGHT_ORDER: LightMode[] = ['twinkle', 'steady', 'soft'];

function bootstrap() {
  const canvasContainer = document.getElementById('canvas-container');
  const controlBarEl = document.getElementById('control-bar');
  const hintEl = document.getElementById('interaction-hint');
  const wishToastEl = document.getElementById('wish-toast');

  if (!canvasContainer || !controlBarEl) return;

  const loadingOverlay = new LoadingOverlay();
  const musicBox = new MusicBox();
  const letterModal = new LetterModal(LETTER_CONTENT);

  let snowEnabled = true;
  let wishTimer: number | null = null;
  let wishIndex = 0;

  const showWish = () => {
    if (!wishToastEl) return;
    const text = GIFT_WISHES[wishIndex % GIFT_WISHES.length];
    wishIndex++;

    wishToastEl.textContent = text;
    wishToastEl.hidden = false;
    // Force reflow for smooth fade-in
    void wishToastEl.offsetWidth;
    wishToastEl.classList.add('is-visible');

    if (wishTimer !== null) {
      window.clearTimeout(wishTimer);
    }
    wishTimer = window.setTimeout(() => {
      wishToastEl.classList.remove('is-visible');
      window.setTimeout(() => {
        if (!wishToastEl.classList.contains('is-visible')) {
          wishToastEl.hidden = true;
        }
      }, 320);
    }, 3800);
  };

  const sceneManager = new SceneManager(canvasContainer, {
    onLoadProgress: (percent) => {
      loadingOverlay.setProgress(percent);
    },
    onLoadComplete: () => {
      loadingOverlay.hide();
    },
    onLoadError: (err) => {
      console.error('Failed to load xmas_tree.glb:', err);
      loadingOverlay.showError(
        'Không thể tải model 3D. Vui lòng thử tải lại trang.',
      );
    },
    onFirstInteract: () => {
      hintEl?.classList.add('is-faded');
    },
    onGiftClick: () => {
      showWish();
    },
    onLetterClick: () => {
      letterModal.open();
    },
  });

  createControlBar(controlBarEl, {
    initialAutoRotate: sceneManager.getAutoRotate(),
    initialLightMode: sceneManager.getLightMode(),
    initialSnow: snowEnabled,
    onToggleAutoRotate: () => {
      const next = !sceneManager.getAutoRotate();
      sceneManager.setAutoRotate(next);
      return next;
    },
    onCycleLightMode: () => {
      const current = sceneManager.getLightMode();
      const idx = LIGHT_ORDER.indexOf(current);
      const next = LIGHT_ORDER[(idx + 1) % LIGHT_ORDER.length];
      sceneManager.setLightMode(next);
      return next;
    },
    onToggleSnow: () => {
      snowEnabled = !snowEnabled;
      sceneManager.setSnowEnabled(snowEnabled);
      return snowEnabled;
    },
    onToggleMusic: () => musicBox.toggle(),
    onResetCamera: () => sceneManager.resetCamera(),
  });
}

bootstrap();
