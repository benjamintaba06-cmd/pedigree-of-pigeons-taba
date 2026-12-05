(function () {
  let dialogResolve = null;
  let dialogKeyHandler = null;
  let previousFocus = null;

  function ensureUi() {
    let toastRegion = document.getElementById('tabaToastRegion');
    if (!toastRegion) {
      toastRegion = document.createElement('div');
      toastRegion.id = 'tabaToastRegion';
      toastRegion.className = 'taba-toast-region';
      toastRegion.setAttribute('aria-live', 'polite');
      toastRegion.setAttribute('aria-relevant', 'additions');
      document.body.appendChild(toastRegion);
    }

    let overlay = document.getElementById('tabaDialogOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'tabaDialogOverlay';
      overlay.className = 'taba-dialog-overlay hidden';
      const dialog = document.createElement('section');
      dialog.className = 'taba-dialog';
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.setAttribute('aria-labelledby', 'tabaDialogTitle');
      dialog.setAttribute('aria-describedby', 'tabaDialogMessage');

      const title = document.createElement('h2');
      title.id = 'tabaDialogTitle';
      const message = document.createElement('p');
      message.id = 'tabaDialogMessage';

      const inputWrap = document.createElement('div');
      inputWrap.id = 'tabaDialogInputWrap';
      inputWrap.className = 'taba-dialog-input hidden';
      const label = document.createElement('label');
      label.id = 'tabaDialogInputLabel';
      label.htmlFor = 'tabaDialogInput';
      label.textContent = 'Deine Eingabe';
      const input = document.createElement('input');
      input.id = 'tabaDialogInput';
      input.type = 'text';
      input.autocomplete = 'off';
      inputWrap.append(label, input);

      const actions = document.createElement('div');
      actions.className = 'taba-dialog-actions';
      const cancel = document.createElement('button');
      cancel.id = 'tabaDialogCancel';
      cancel.type = 'button';
      cancel.className = 'taba-dialog-cancel';
      const accept = document.createElement('button');
      accept.id = 'tabaDialogConfirm';
      accept.type = 'button';
      accept.className = 'taba-dialog-confirm';
      actions.append(cancel, accept);
      dialog.append(title, message, inputWrap, actions);
      overlay.appendChild(dialog);
      document.body.appendChild(overlay);
    }
    return {
      toastRegion,
      overlay,
      title: document.getElementById('tabaDialogTitle'),
      message: document.getElementById('tabaDialogMessage'),
      inputWrap: document.getElementById('tabaDialogInputWrap'),
      input: document.getElementById('tabaDialogInput'),
      cancel: document.getElementById('tabaDialogCancel'),
      accept: document.getElementById('tabaDialogConfirm')
    };
  }

  function showToast(message, type = 'info') {
    const ui = ensureUi();
    const toast = document.createElement('div');
    toast.className = 'taba-toast taba-toast-' + (['success','error','info'].includes(type) ? type : 'info');
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    const text = document.createElement('span');
    text.textContent = String(message ?? '');
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'taba-toast-close';
    close.setAttribute('aria-label', 'Hinweis schließen');
    close.textContent = '×';
    close.addEventListener('click', () => toast.remove());
    toast.append(text, close);
    ui.toastRegion.appendChild(toast);
    window.setTimeout(() => toast.remove(), 5000);
  }

  function finishDialog(value) {
    const ui = ensureUi();
    if (dialogResolve) {
      const resolve = dialogResolve;
      dialogResolve = null;
      resolve(value);
    }
    if (dialogKeyHandler) {
      document.removeEventListener('keydown', dialogKeyHandler);
      dialogKeyHandler = null;
    }
    ui.overlay.classList.add('hidden');
    ui.overlay.onclick = null;
    if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
  }

  function openDialog(message, mode, defaultValue = '') {
    const ui = ensureUi();
    if (dialogResolve) finishDialog(mode === 'prompt' ? null : false);
    previousFocus = document.activeElement;
    ui.title.textContent = mode === 'prompt' ? 'Eingabe' : 'Bitte bestätigen';
    ui.message.textContent = String(message ?? '');
    ui.inputWrap.classList.toggle('hidden', mode !== 'prompt');
    ui.input.value = String(defaultValue ?? '');
    ui.cancel.textContent = 'Abbrechen';
    ui.accept.textContent = mode === 'prompt' ? 'Übernehmen' : 'Bestätigen';
    ui.overlay.classList.remove('hidden');

    return new Promise(resolve => {
      dialogResolve = resolve;
      ui.cancel.onclick = () => finishDialog(mode === 'prompt' ? null : false);
      ui.accept.onclick = () => finishDialog(mode === 'prompt' ? ui.input.value : true);
      ui.overlay.onclick = event => {
        if (event.target === ui.overlay) finishDialog(mode === 'prompt' ? null : false);
      };
      dialogKeyHandler = event => {
        if (event.key === 'Escape') {
          event.preventDefault();
          finishDialog(mode === 'prompt' ? null : false);
        } else if (event.key === 'Enter' && (mode !== 'prompt' || event.target === ui.input)) {
          event.preventDefault();
          finishDialog(mode === 'prompt' ? ui.input.value : true);
        }
      };
      document.addEventListener('keydown', dialogKeyHandler);
      (mode === 'prompt' ? ui.input : ui.accept).focus();
      if (mode === 'prompt') ui.input.select();
    });
  }

  function confirmDialog(message) { return openDialog(message, 'confirm'); }
  function promptDialog(message, defaultValue = '') { return openDialog(message, 'prompt', defaultValue); }

  window.showToast = showToast;
  window.confirmDialog = confirmDialog;
  window.promptDialog = promptDialog;
})();
