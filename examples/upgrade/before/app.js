// Site behaviour: menu, analytics events and the booking form.
window.dataLayer = window.dataLayer || [];
const track = (event, detail = {}) => window.dataLayer.push({ event, ...detail });

const toggle = document.getElementById('menu-toggle');
const links = document.getElementById('nav-links');
toggle.addEventListener('click', () => {
  const open = links.classList.toggle('open');
  toggle.setAttribute('aria-expanded', String(open));
});
links.addEventListener('click', () => { links.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); });

document.querySelectorAll('[data-track]').forEach((el) => el.addEventListener('click', () => track('cta_click', { id: el.dataset.track })));

document.getElementById('year').textContent = new Date().getFullYear();

const form = document.getElementById('booking-form');
const status = document.getElementById('form-status');
const day = document.getElementById('drop-date');
day.min = new Date().toISOString().slice(0, 10);

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const weekday = new Date(`${day.value}T12:00`).getDay(); // 0 Sunday, 1 Monday
  if (weekday < 2) {
    status.textContent = 'We are closed on Sundays and Mondays. Please pick another day.';
    day.focus();
    return;
  }
  status.textContent = 'Sending…';
  try {
    const res = await fetch(form.action, { method: 'POST', body: new URLSearchParams(new FormData(form)) });
    if (!res.ok) throw new Error(res.status);
    track('booking_submit', { service: form.elements.service.value, bike_type: form.elements.bike_type.value });
    form.reset();
    status.textContent = 'Thank you. We will ring to confirm your booking.';
  } catch {
    status.textContent = 'That did not send. Please ring us on 01632 960418.';
  }
});
