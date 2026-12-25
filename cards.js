(() => {
  'use strict';
  const staticIcons = {
    call:['Gọi điện','.brand.phone'], gmail:['Gmail','.brand.gmail'], zalo:['Zalo','.brand.zalo'],
    facebook:['Facebook','.brand.facebook'], tiktok:['TikTok','.brand.tiktok']
  };
  const find = selector => document.querySelector(selector);
  const original = Object.fromEntries(Object.entries(staticIcons).map(([key,[,selector]])=>[key,find(selector).cloneNode(true)]));
  const labelFor = (key,icon) => key==='skills' ? CVQProfile.skills[icon]
    : ['extras','services'].includes(key) ? CVQProfile.tools[icon]
    : staticIcons[icon]?.[0] || CVQBrands[icon].label;
  function node(tag,classes,text) {
    const el = document.createElement(tag);
    if (classes) el.className = classes;
    if (text) el.textContent = text;
    return el;
  }
  function glyph(id,arrow=false) {
    const instance = document.createElementNS('http://www.w3.org/2000/svg','svg');
    instance.setAttribute('aria-hidden','true');
    instance.setAttribute('class',arrow?'icon arrow':'icon');
    const use = document.createElementNS(instance.namespaceURI,'use');
    use.setAttribute('href','#i-' + id);
    instance.append(use);
    return instance;
  }
  function graphic(key,icon) {
    if (key==='skills') {
      const img = node('img');
      img.src = 'assets/drawings/' + icon + '.svg';
      img.alt = '';
      img.loading = 'lazy';
      img.width = 180;
      img.height = 140;
      return img;
    }
    if (['services','extras'].includes(key)) {
      const wrap = node('span','brand service-icon');
      wrap.append(glyph(icon));
      return wrap;
    }
    if (original[icon]) return original[icon].cloneNode(true);
    const brand = CVQBrands[icon];
    const wrap = node('span','brand custom-brand');
    wrap.setAttribute('aria-hidden','true');
    wrap.style.background = brand.bg;
    // Only packaged SVG artwork is used. All editable text goes through textContent.
    wrap.innerHTML = brand.svg;
    return wrap;
  }
  function anchor(item,classes) {
    const link = node('a',classes);
    if (item.kind==='tel') link.href = 'tel:' + item.url.replace(/[ ().-]/g,'');
    else if (item.kind==='email') link.href = 'mailto:' + item.url;
    else {
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    return link;
  }
  function tile(key,item) {
    const isService = key==='services';
    const hasQR = !isService && item.kind==='url';
    const link = anchor(item,hasQR ? 'link' : 'tile link');
    if (isService) link.dataset.service = item.id;
    const label = node('span','label');
    label.append(node('strong','',item.title));
    if (item.description || item.kind!=='url') label.append(node('span','',item.description||item.url));
    link.append(graphic(key,item.icon),label,glyph('external',true));
    if (!hasQR) return link;
    const outer = node('div','tile');
    const button = node('button','qr-action');
    button.dataset.qr = item.id;
    button.dataset.link = item.url;
    button.title = 'Mã QR ' + item.title;
    button.setAttribute('aria-label',button.title);
    button.append(glyph('qr'));
    outer.append(link,button);
    return outer;
  }
  function skill(item) {
    const panel = item.url ? anchor(item,'panel skill linked-skill') : node('article','panel skill');
    const title = node('h3','',item.title);
    if (item.url) title.append(glyph('external',true));
    panel.append(graphic('skills',item.icon),title,node('p','',item.description));
    return panel;
  }
  function extra(item) {
    const section = node('section','extra-section');
    const title = node('h2');
    title.append(glyph(item.icon),document.createTextNode(item.title));
    const panel = item.url ? anchor(item,'panel extra-panel') : node('div','panel extra-panel');
    panel.append(node('p','',item.description || item.url));
    if (item.url) panel.append(glyph('external',true));
    section.append(title,panel);
    return section;
  }
  const slots = {contacts:'.quick',socials:'.socials',skills:'.skills',services:'.services'};
  function render(profile) {
    for (const [key,selector] of Object.entries(slots)) {
      const target = find(selector);
      const items = profile[key].filter(item=>item.visible);
      target.replaceChildren(...items.map(item=>key==='skills'?skill(item):tile(key,item)));
      const show = {contacts:true,socials:profile.showSocials,services:profile.showServices,skills:profile.showSkills};
      target.closest('section').hidden = !items.length || !show[key];
    }
    document.querySelectorAll('.extra-section').forEach(el=>el.remove());
    find('#ngan-hang').before(...profile.extras.filter(item=>item.visible).map(extra));
  }
  window.CVQCards = {render,graphic,labelFor};
})();
