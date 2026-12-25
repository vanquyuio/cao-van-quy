'use strict';

const get = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const root = document.documentElement;
const header = get('.topbar');
const menu = get('#menu');
const navLinks = all('nav a');
const dialog = get('#modal');
const theme = get('#theme');
const smallScreen = window.matchMedia('(max-width: 875px)');

function buttonState(button, label, icon) {
  button.setAttribute('aria-label', label);
  button.title = label;
  button.querySelector('use').setAttribute('href', '#i-' + icon);
}

function showTheme() {
  const light = root.dataset.theme === 'light';
  buttonState(theme, light ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng', light ? 'moon' : 'sun');
  get('meta[name="theme-color"]').content = light ? '#f4f7fb' : '#071322';
}

theme.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
  try { localStorage.setItem('cvq-theme', root.dataset.theme); } catch {}
  showTheme();
});
showTheme();

function setMenu(open) {
  header.classList.toggle('expanded', open);
  menu.setAttribute('aria-expanded', String(open));
  buttonState(menu, open ? 'Đóng menu' : 'Mở menu', open ? 'close' : 'menu');
}

menu.addEventListener('click', event => {
  setMenu(!header.classList.contains('expanded'));
  if (event.detail === 0 && header.classList.contains('expanded')) navLinks[0].focus();
});
smallScreen.addEventListener('change', () => setMenu(false));
document.addEventListener('click', event => {
  if (header.classList.contains('expanded') && !menu.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && header.classList.contains('expanded')) {
    setMenu(false);
    menu.focus();
  }
});
header.addEventListener('focusout', event => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
});

const destinations = navLinks.map(link => get(link.hash));
let current = -1;
function updateNav() {
  header.classList.toggle('scrolled', window.scrollY > 28);
  const cutoff = header.offsetHeight + 65;
  let active = -1;
  destinations.forEach((section, index) => {
    if (!section.hidden && section.getBoundingClientRect().top <= cutoff) active = index;
  });
  if (window.scrollY + window.innerHeight >= root.scrollHeight - 3) active = destinations.findLastIndex(section => !section.hidden);
  if (current === active) return;
  if (current >= 0) navLinks[current].removeAttribute('aria-current');
  if (active >= 0) navLinks[active].setAttribute('aria-current', 'location');
  current = active;
}
window.addEventListener('scroll', updateNav, {passive: true});
window.addEventListener('resize', updateNav);
updateNav();

function showDialog(section, title) {
  for (const body of all('.dialog-body > [id$="-body"]')) body.hidden = body.id !== section + '-body';
  get('#modal-title').textContent = title;
  get('.feedback').textContent = '';
  dialog.showModal();
  dialog.scrollTop = 0;
}
get('.close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});

// Use the public URL on the card, never the private preview address.
const publicURL = 'https://vanquyuio.github.io/cao-van-quy/';

const defaultPhoto = get('.portrait img').getAttribute('src');
const stateNode = get('#cvq-state');
const initialState = stateNode ? JSON.parse(stateNode.textContent) : {version: 0,profile:CVQProfile.defaults};
initialState.profile = CVQProfile.validate(initialState.profile);
let displayed;
let cardData;
let shareURL;
const shareData = {};

function renderProfile(profile) {
  const setText = (selector, value) => {get(selector).textContent = value;};
  displayed = profile;
  const {name,role,roleEn,topics,quote,phone,email,photo} = profile;
  shareURL = publicURL;
  document.title = name + ' | ' + role;
  Object.assign(shareData, {title:document.title, url:shareURL});
  setText('h1',name);
  setText('.role strong',role);
  setText('.role span',roleEn);
  setText('.quote','“' + quote + '”');
  get('.quote').hidden = !profile.showQuote;
  const portrait = get('.portrait img');
  portrait.src = photo || defaultPhoto;
  portrait.alt = 'Chân dung ' + name;
  const topicsRow = get('.topics');
  topicsRow.replaceChildren();
  topics.split(',').map(part => part.trim()).filter(Boolean).forEach((topic,index) => {
    if (index) {
      const bullet = document.createElement('span');
      bullet.textContent = '•';
      topicsRow.append(bullet);
    }
    topicsRow.append(document.createTextNode(topic));
  });
  CVQCards.render(profile);
  get('#ngan-hang').hidden = !profile.showBank;
  navLinks.forEach((link,i)=>{link.hidden = destinations[i].hidden;});
  get('.nfc').hidden = !profile.showNFC;
  setText('.motto',profile.motto);
  setText('.motto + p',profile.message);
  setText('.end span','© ' + name);
  const values = kind => profile.contacts.filter(c => c.visible && c.kind===kind).map(c=>c.url);
  const details = {name,role,phones:values('tel'),emails:values('email')};
  const fullCard = CVQContact.card(details,shareURL);
  cardData = new TextEncoder().encode(fullCard).length>1450
    ? CVQContact.card({name,role,phones:details.phones.slice(0,1),emails:details.emails.slice(0,1)},shareURL)
    : fullCard;
  get('#save-contact').href = CVQContact.cardLink(fullCard);
  updateNav();
}
renderProfile(initialState.profile);

const qrTypes = {
  contact: {
    title: 'QR cá nhân', action: 'Lưu danh bạ',
    note: 'Quét bằng camera điện thoại để lưu thông tin liên hệ.'
  },
  bank: {
    title: 'QR chuyển khoản', action: 'Mở VietQR',
    note: 'MB Bank · CAO VAN QUY · 1270147182004',
    url: 'https://img.vietqr.io/image/970422-1270147182004-compact2.png?accountName=CAO%20VAN%20QUY'
  }
};
document.addEventListener('click', event => {
  const trigger = event.target.closest('[data-qr]');
  if (!trigger) return;
  const type = trigger.dataset.qr;
  const url = trigger.dataset.link;
  const qr = url ? {title:trigger.title, action:'Mở liên kết', note:'Quét bằng điện thoại để mở liên kết.', url} : qrTypes[type];
  const image = get('#qr-image');
  image.src = url ? CVQContact.qr(url) : type === 'bank' ? 'assets/qr/bank.png' : CVQContact.qr(cardData);
  image.alt = qr.title + ' · ' + (type === 'bank' ? 'Cao Văn Quý' : displayed.name);
  get('#qr-note').textContent = qr.note;
  const link = get('#open-link');
  link.textContent = qr.action;
  if (!url && type === 'contact') {
    link.href = get('#save-contact').href;
    link.download = 'Cao-Van-Quy.vcf';
    link.removeAttribute('target');
  } else {
    link.href = qr.url;
    link.removeAttribute('download');
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  const download = get('#qr-download');
  download.href = image.src;
  download.download = 'QR-' + type + '-Cao-Van-Quy.png';
  showDialog('qr', qr.title);
});

const nativeShare = get('#native-share');

get('#share').addEventListener('click', () => {
  get('#profile-url').textContent = shareURL;
  get('#profile-url').href = shareURL;
  const image = get('#page-qr');
  image.src = CVQContact.qr(shareURL);
  image.alt = 'Mã QR trang cá nhân ' + displayed.name;
  get('#save-page-qr').href = image.src;
  nativeShare.hidden = !navigator.share || (navigator.canShare && !navigator.canShare(shareData));
  showDialog('share', 'Chia sẻ trang cá nhân');
});
nativeShare.addEventListener('click', async () => {
  try { await navigator.share(shareData); }
  catch (error) {
    if (error.name !== 'AbortError') notify('Bạn có thể sao chép liên kết để chia sẻ.');
  }
});

let noticeTimer;
function notify(message) {
  clearTimeout(noticeTimer);
  const box = dialog.open ? get('.feedback') : get('#toast');
  get('.feedback').textContent = '';
  get('#toast').textContent = '';
  box.textContent = message;
  noticeTimer = setTimeout(() => { box.textContent = ''; }, 2900);
}

async function copyText(element) {
  try {
    await navigator.clipboard.writeText(element.textContent);
    return true;
  } catch {
    const range = document.createRange();
    range.selectNodeContents(element);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    try {
      if (document.execCommand('copy')) {
        selection.removeAllRanges();
        return true;
      }
    } catch {}
    return false;
  }
}

for (const button of all('[data-copy]')) {
  button.addEventListener('click', async () => {
    const id = button.dataset.copy;
    const success = await copyText(document.getElementById(id));
    if (!success) notify('Chọn “Sao chép” để lưu phần đã bôi chọn.');
    else notify(id === 'account-number' ? 'Đã sao chép số tài khoản' : 'Đã sao chép liên kết');
  });
}

// Only the editor's owner can enable a shortcut in this browser.
// Anonymous visitors get the personal QR code instead.
get('#share-footer').addEventListener('click', () => get('#share').click());
const brandButton = get('#cvq-logo');
let managementOrigin;
brandButton.addEventListener('click', () => {
  if (managementOrigin) window.open(managementOrigin + '/#quan-tri', '_blank', 'noopener,noreferrer');
  else get('[data-qr="contact"]').click();
});
(async () => {
  try {
    const fromEditor = location.hash === '#ket-noi-cvq';
    if (fromEditor) history.replaceState(null,'',location.pathname);
    const origin = fromEditor && document.referrer ? new URL(document.referrer).origin : localStorage.getItem('cvq-management');
    if (!origin || !crypto.subtle) return;
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(origin));
    const digest = Array.from(new Uint8Array(bytes), b=>b.toString(16).padStart(2,'0')).join('');
    if (digest !== 'd02b6478aa5d1652a8a56ff10729e5d9dae4e844250c636cc10cfcf8732b1e8f') return;
    managementOrigin = origin;
    localStorage.setItem('cvq-management',origin);
    brandButton.setAttribute('aria-label','CVQ · Quản trị trang');
    brandButton.title = 'Mở trang quản trị riêng';
    if (fromEditor) notify('Đã kết nối nút CVQ với trang quản trị trên trình duyệt này.');
  } catch {}
})();
