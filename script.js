const reservationLink = document.querySelector('.menu-button');
const reservationHeading = document.querySelector('#reservation');

reservationLink.addEventListener('click', (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  reservationHeading.focus({ preventScroll: true });
});

const photoDialog = document.querySelector('.menu-photo-dialog');
const enlargedPhoto = photoDialog.querySelector('.menu-photo-enlarged');
const photoName = photoDialog.querySelector('#menu-photo-name');
const photoPrice = photoDialog.querySelector('#menu-photo-price');

document.querySelectorAll('.menu-photo-button').forEach((button) => {
  button.addEventListener('click', () => {
    const thumbnail = button.querySelector('img');
    const card = button.closest('.menu-card');

    enlargedPhoto.src = thumbnail.src;
    enlargedPhoto.alt = thumbnail.alt;
    photoName.textContent = card.querySelector('dt').textContent;
    photoPrice.textContent = card.querySelector('dd').textContent;
    photoDialog.showModal();
  });
});

photoDialog.addEventListener('click', (event) => {
  if (event.target !== photoDialog) return;

  const bounds = photoDialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX >= bounds.right ||
      event.clientY < bounds.top || event.clientY >= bounds.bottom) {
    photoDialog.close();
  }
});

const reservationForm = document.querySelector('#reservation-form');
const reservationList = document.querySelector('#reservation-list');
const reservationStatus = document.querySelector('#reservation-status');
const reservationCount = document.querySelector('#reservation-count');
const reservationEmpty = document.querySelector('#reservation-empty');
const reservationDeleteDialog = document.querySelector('.reservation-delete-dialog');
const reservationSave = reservationForm.querySelector('.reservation-save');
const reservationStorageKey = 'need-love-house-reservations';
const { nickname, menu, quantity, pickupTime } = reservationForm.elements;
const reservationFields = [nickname, menu, quantity, pickupTime];
let editingReservationId = null;
let pendingDeletionId = null;

function readReservations() {
  const saved = JSON.parse(localStorage.getItem(reservationStorageKey) ?? '[]');
  if (!Array.isArray(saved)) throw new TypeError('Invalid reservation list');
  return saved.map((reservation, index) => ({ ...reservation, id: reservation.id ?? `legacy-${index}` }));
}

function saveReservations(reservations) {
  localStorage.setItem(reservationStorageKey, JSON.stringify(reservations));
  renderReservations(reservations);
}

function renderReservations(reservations) {
  const items = reservations.map((reservation) => {
    const item = document.createElement('li');
    const summary = document.createElement('p');
    const actions = document.createElement('div');
    const edit = document.createElement('button');
    const remove = document.createElement('button');
    const time = reservation.pickupTime || '미정';

    summary.textContent = `${reservation.menu} · ${reservation.quantity}개 · 찾을 시간 ${time}`;
    actions.className = 'reservation-row-actions';
    edit.type = 'button';
    edit.textContent = '고치기';
    edit.setAttribute('aria-label', `${reservation.menu} 메모 고치기`);
    edit.addEventListener('click', () => startReservationEdit(reservation));
    remove.type = 'button';
    remove.className = 'reservation-delete';
    remove.textContent = '지우기';
    remove.setAttribute('aria-label', `${reservation.menu} 메모 지우기`);
    remove.addEventListener('click', () => {
      pendingDeletionId = reservation.id;
      reservationDeleteDialog.returnValue = '';
      reservationDeleteDialog.showModal();
    });
    actions.append(edit, remove);
    item.append(summary, actions);
    return item;
  });
  reservationList.replaceChildren(...items);
  reservationCount.textContent = `예약 ${reservations.length}건`;
  reservationCount.hidden = false;
  reservationEmpty.hidden = reservations.length > 0;
}

reservationDeleteDialog.addEventListener('close', () => {
  const id = pendingDeletionId;
  pendingDeletionId = null;
  if (reservationDeleteDialog.returnValue === 'delete' && id !== null) deleteReservation(id);
});

function startReservationEdit(reservation) {
  editingReservationId = reservation.id;
  nickname.value = reservation.nickname;
  menu.value = reservation.menu;
  quantity.value = String(reservation.quantity);
  pickupTime.value = reservation.pickupTime;
  reservationFields.forEach((field) => showFieldError(field, ''));
  reservationSave.textContent = '변경 저장';
  reservationStatus.textContent = '내용을 고친 뒤 변경 저장을 눌러 주세요.';
  nickname.focus();
}

function resetReservationForm() {
  editingReservationId = null;
  reservationForm.reset();
  reservationFields.forEach((field) => showFieldError(field, ''));
  reservationSave.textContent = '저장';
}

function deleteReservation(id) {
  try {
    const reservations = readReservations();
    const index = reservations.findIndex((reservation) => reservation.id === id);
    if (index === -1) {
      renderReservations(reservations);
      reservationStatus.textContent = '이미 지워진 메모예요.';
    } else {
      reservations.splice(index, 1);
      saveReservations(reservations);
      reservationStatus.textContent = '예약 메모를 지웠어요.';
    }
    if (editingReservationId === id) resetReservationForm();
    const nextRow = reservationList.children[Math.min(Math.max(index, 0), reservations.length - 1)];
    (nextRow?.querySelector('button') ?? reservationSave).focus();
  } catch {
    reservationStatus.textContent = '메모를 지우지 못했어요. 브라우저의 저장 공간 설정을 확인해 주세요.';
  }
}

function showFieldError(field, message) {
  document.getElementById(`${field.id}-error`).textContent = message;
  if (message) field.setAttribute('aria-invalid', 'true');
  else field.removeAttribute('aria-invalid');
}

for (const field of reservationFields) {
  field.addEventListener('input', () => showFieldError(field, ''));
}

try {
  renderReservations(readReservations());
} catch {
  reservationStatus.textContent = '이 브라우저에서 저장한 메모를 불러오지 못했어요.';
}

reservationForm.addEventListener('submit', (event) => {
  event.preventDefault();
  reservationStatus.textContent = '';

  const name = nickname.value.trim();
  const count = Number(quantity.value);
  const errors = new Map([
    [nickname, !name ? '별명을 입력해 주세요.' : [...name].length > 20 ? '별명은 20자까지 입력할 수 있어요.' : ''],
    [menu, menu.validity.valueMissing ? '메뉴를 골라 주세요.' : ''],
    [quantity, quantity.validity.badInput ? '개수는 1~10 사이의 정수로 입력해 주세요.' :
      !quantity.value ? '개수를 입력해 주세요.' :
      !Number.isInteger(count) || count < 1 || count > 10 ? '개수는 1~10 사이의 정수로 입력해 주세요.' : ''],
    [pickupTime, pickupTime.validity.valid ? '' : '찾을 시간을 확인해 주세요.']
  ]);

  let firstInvalidField;
  for (const [field, message] of errors) {
    showFieldError(field, message);
    if (message) firstInvalidField ??= field;
  }
  if (firstInvalidField) {
    firstInvalidField.focus();
    return;
  }

  try {
    const reservations = readReservations();
    const changes = { nickname: name, menu: menu.value, quantity: count, pickupTime: pickupTime.value };
    const editing = editingReservationId !== null;
    if (editing) {
      const index = reservations.findIndex((reservation) => reservation.id === editingReservationId);
      if (index === -1) {
        resetReservationForm();
        renderReservations(reservations);
        reservationStatus.textContent = '이미 지워진 메모예요.';
        return;
      }
      const [previous] = reservations.splice(index, 1);
      reservations.unshift({ ...previous, ...changes });
    } else {
      const id = crypto.getRandomValues(new Uint32Array(4)).join('-');
      reservations.unshift({ id, ...changes });
    }
    saveReservations(reservations);
    resetReservationForm();
    reservationStatus.textContent = editing ? '고친 내용을 저장했어요.' : '예약 메모를 저장했어요.';
  } catch {
    reservationStatus.textContent = '메모를 저장하지 못했어요. 브라우저의 저장 공간 설정을 확인해 주세요.';
  }
});
