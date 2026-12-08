const spreads = [...document.querySelectorAll('.spread')];
const chapter = document.querySelector('#capitolo');
const previous = document.querySelector('#precedente');
const next = document.querySelector('#successiva');
const position = document.querySelector('#posizione');
const spreadById = new Map(spreads.map((spread, index) => [spread.id, index]));
let current = 0;

function show(index, moveFocus) {
  current = index;
  const spread = spreads[current];
  for (const candidate of spreads) candidate.hidden = candidate !== spread;
  previous.disabled = current === 0;
  next.disabled = current === spreads.length - 1;
  chapter.value = spread.dataset.chapter;
  position.value = `${current + 1} / ${spreads.length}`;
  if (moveFocus) {
    window.scrollTo(0, 0);
    spread.querySelector('h1, h2').focus({ preventScroll: true });
  }
}

function readLocation(moveFocus) {
  const selector = location.hash.slice(1);
  show(spreadById.get(selector) ?? 0, moveFocus);
}

function openSpread(index) {
  if (index < 0 || index >= spreads.length) return;
  if (spreads[index] === spreads[current]) return;
  location.hash = spreads[index].id;
}

chapter.addEventListener('change', () => openSpread(spreadById.get(chapter.value)));
previous.addEventListener('click', () => openSpread(current - 1));
next.addEventListener('click', () => openSpread(current + 1));
window.addEventListener('hashchange', () => readLocation(true));
document.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.target.closest('select, input, textarea, [contenteditable]')) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    openSpread(current + (event.key === 'ArrowRight' ? 1 : -1));
  }
});

document.body.classList.add('reader');
readLocation(false);
