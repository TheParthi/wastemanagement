import * as faceapi from './vendor/face-api.esm.js';
const $ = (id) => document.getElementById(id);
const DETECT = () => new faceapi.SsdMobilenetv1Options({ minConfidence: 0.35, maxResults: 200 });
let people = [], photo = null, faces = [], ready = false, job = 0;
const status = (t) => { $('status').textContent = t; };

async function toCanvas(src, max = 1600, min = 0) {
  const blob = typeof src === 'string' ? await fetch(src).then((r) => { if (!r.ok) throw new Error(src); return r.blob(); }) : src;
  const img = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  const side = Math.max(img.width, img.height), k = side > max ? max / side : side < min ? min / side : 1;
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c;
}
const find = (c) => faceapi.detectAllFaces(c, DETECT()).withFaceLandmarks().withFaceDescriptors();
function crop(from, b, size = 200) {
  const s = Math.max(b.width, b.height) * 1.35, c = document.createElement('canvas');
  c.width = c.height = size;
  c.getContext('2d').drawImage(from, b.x + b.width / 2 - s / 2, b.y + b.height / 2 - s / 2, s, s, 0, 0, size, size);
  return c;
}

async function addPerson(src, name) {
  const c = await toCanvas(src, 900);
  const found = await find(c);
  if (!found.length) return false;
  const f = found.sort((a, b) => b.detection.box.area - a.detection.box.area)[0];
  people.push({ name, descriptor: f.descriptor, face: crop(c, f.detection.box) });
  return true;
}
// Off by default, because it keeps face data. The Python version kept photos in a folder instead.
const KEY = 'face-finder-people';
function remember() {
  if (!$('remember').checked) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(people.map((p) => ({ name: p.name, descriptor: Array.from(p.descriptor, (v) => +v.toFixed(5)), face: p.face.toDataURL('image/jpeg', .85) }))));
    $('kept').textContent = 'Names, small face pictures and face measurements are kept here until you untick this.';
  } catch { $('kept').textContent = 'This browser would not save them. Its storage may be full or turned off.'; }
}
async function recall() {
  let list; try { list = JSON.parse(localStorage.getItem(KEY)); } catch { return false; }
  if (!Array.isArray(list)) return false;
  people = await Promise.all(list.map(async (p) => ({ name: p.name, descriptor: Float32Array.from(p.descriptor), face: await toCanvas(p.face) })));
  $('remember').checked = true; remember(); return true;
}
$('remember').addEventListener('change', () => {
  if ($('remember').checked) return remember();
  localStorage.removeItem(KEY); $('kept').textContent = 'Deleted from this browser. They stay on the page until you close it.';
});
function drawPeople() {
  remember();
  $('people').replaceChildren(...people.map((p) => {
    const li = document.createElement('li'), input = document.createElement('input'), x = document.createElement('button');
    input.value = p.name; input.setAttribute('aria-label', 'Name'); input.maxLength = 40;
    input.addEventListener('input', () => { p.name = input.value; remember(); mark(); });
    x.type = 'button'; x.setAttribute('aria-label', `Remove ${p.name}`);
    x.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14" stroke="currentColor" stroke-width="2.4"/></svg>';
    x.addEventListener('click', () => { people = people.filter((q) => q !== p); drawPeople(); mark(); $('add').focus(); });
    li.append(p.face, x, input);
    return li;
  }));
}

// A grease-pencil ring: two uneven loops, the same every time for the same face.
function ring(ctx, b, seed) {
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const cx = b.x + b.width / 2, cy = b.y + b.height / 2, rx = b.width * .72, ry = b.height * .68;
  ctx.beginPath();
  const start = -2.2 + rnd(), wob = [rnd() * .09, rnd() * .07, rnd() * 6];
  for (let i = 0; i <= 90; i++) {
    const t = i / 90, a = start + t * Math.PI * 4.25, g = 1 + wob[0] * Math.sin(a * 1.5 + wob[2]) + wob[1] * t;
    const x = cx + Math.cos(a) * rx * g, y = cy + Math.sin(a) * ry * g;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.lineWidth = Math.max(3, b.width * .045); ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = '#ff4a36'; ctx.stroke();
}
function mark() {
  if (!photo) return;
  const tol = Number($('tol').value);
  $('tol-out').textContent = tol.toFixed(2);
  const c = $('sheet'), ctx = c.getContext('2d');
  c.width = photo.width; c.height = photo.height; ctx.drawImage(photo, 0, 0);
  const seen = faces.map((f) => {
    const near = people.map((p) => ({ name: p.name, d: faceapi.euclideanDistance(p.descriptor, f.descriptor) })).sort((a, b) => a.d - b.d)[0];
    return { ...f, near, hit: !!near && near.d <= tol };
  });
  const hits = seen.filter((f) => f.hit);
  hits.forEach((f) => ring(ctx, f.box, Math.round(f.box.x * 31 + f.box.y * 17) + 7));
  hits.forEach((f) => {
    const size = Math.max(c.width / 34, Math.min(c.width / 15, f.box.width * .42)), label = f.near.name || 'No name';
    ctx.font = `${size}px Pencil, cursive`;
    const w = ctx.measureText(label).width, x = Math.max(4, Math.min(c.width - w - 4, f.box.x + f.box.width / 2 - w / 2));
    const above = f.box.y - f.box.height * .3, y = above > size ? above : f.box.y + f.box.height * 1.35 + size * .6;
    ctx.fillStyle = '#000'; ctx.fillRect(x - size * .2, y - size * .78, w + size * .4, size);
    ctx.fillStyle = '#ff6a58'; ctx.fillText(label, x, y);
  });
  const names = hits.map((h) => h.near.name || 'No name');
  c.setAttribute('aria-label', names.length ? `Group photo with ${names.join(' and ')} circled` : 'Group photo with nobody circled');
  if (!faces.length) status('No faces found. Try a sharper or closer photo.');
  else if (!people.length) status(`${faces.length} faces found. Add a person to look for.`);
  else status(`${hits.length || 'No'} ${hits.length === 1 ? 'match' : 'matches'} among ${faces.length} ${faces.length === 1 ? 'face' : 'faces'}`);
  $('save').disabled = !faces.length;
  $('faces').replaceChildren(...seen.sort((a, b) => (a.near?.d ?? 9) - (b.near?.d ?? 9)).map((f) => {
    const li = document.createElement('li');
    li.className = f.hit ? 'hit' : '';
    li.append(f.thumb);
    const n = document.createElement(f.hit ? 'b' : 'span'), d = document.createElement('span');
    n.textContent = f.hit ? f.near.name || 'No name' : f.near ? 'No match. ' : 'Nobody to compare';
    d.textContent = f.near ? `Difference ${f.near.d.toFixed(2)}` : '';
    li.append(n, d);
    return li;
  }));
  window.__result = seen.map((f) => ({ near: f.near, hit: f.hit }));
}
async function setPhoto(src) {
  const id = ++job;
  status('Looking for faces');
  const c = await toCanvas(src, 2000, 1456);
  const found = await find(c);
  if (id !== job) return;
  photo = c;
  faces = found.map((f) => ({ descriptor: f.descriptor, box: { x: f.detection.box.x, y: f.detection.box.y, width: f.detection.box.width, height: f.detection.box.height }, thumb: crop(c, f.detection.box, 160) }));
  mark();
}
const guard = (fn) => async (e) => {
  const files = [...e.target.files]; e.target.value = '';
  if (!files.length) return;
  if (!ready) return status('Still loading the models. Try again in a moment.');
  try { await fn(files); } catch (err) { console.warn(err); status('That file could not be read. Use a JPG, PNG or WebP photo.'); }
};
$('add').addEventListener('change', guard(async (files) => {
  status('Reading the photo');
  const missed = [];
  for (const f of files) if (!await addPerson(f, f.name.replace(/\.[^.]+$/, ''))) missed.push(f.name);
  drawPeople(); mark();
  if (missed.length) status(`No face found in ${missed.join(', ')}. Try a clearer photo.`);
}));
$('photo').addEventListener('change', guard((files) => setPhoto(files[0])));
$('tol').addEventListener('input', mark);
$('save').addEventListener('click', () => $('sheet').toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'result.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }, 'image/jpeg', .92));

$('tol-out').textContent = '0.60';
try {
  try { await faceapi.tf.setBackend('webgl'); } catch { await faceapi.tf.setBackend('cpu'); }
  await faceapi.tf.ready();
  await document.fonts.load('20px Pencil');
  photo = await toCanvas('samples/actors.jpeg', 2000, 1456); $('sheet').getContext('2d').drawImage(photo, 0, 0); photo = null;
  await Promise.all([faceapi.nets.ssdMobilenetv1, faceapi.nets.faceLandmark68Net, faceapi.nets.faceRecognitionNet].map((n) => n.loadFromUri('vendor/models')));
  status('Looking for faces');
  if (!await recall()) {
    await addPerson('samples/M.Freeman.jpeg', 'M. Freeman');
    await addPerson('samples/S.Stallone.jpeg', 'S. Stallone');
  }
  drawPeople();
  ready = true;
  await setPhoto('samples/actors.jpeg');
} catch (err) { console.warn(err); status('The face models did not load. Check your connection and reload.'); }
