// Each collection has its own draft. Editing the accordion never writes to the server.
(() => {
  'use strict';
  const {row,icons} = CVQProfile;
  const {graphic,labelFor} = CVQCards;
  const create = (tag,parent,attrs={},text='') => {
    const el = document.createElement(tag);
    for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
    el.textContent = text;
    parent.append(el);
    return el;
  };
  const newId = () => 'item-' + [...crypto.getRandomValues(new Uint32Array(3))].join('-');
  const hints = {
    skills:'Nhấn vào một kỹ năng để chỉnh sửa hoặc đổi thứ tự.',
    services:'Mỗi dịch vụ mở đường dẫn bạn chọn trong thẻ mới.',
    contacts:'Thêm số điện thoại, email hoặc đường dẫn. Số và email đang hiện sẽ được lưu trong danh bạ.',
    socials:'Các đường dẫn mạng xã hội tự có mã QR riêng.',
    extras:'Tạo mục mới trước phần ngân hàng, chẳng hạn Chứng chỉ, Giải thưởng hoặc Học vấn.'
  };
  function createList(container,key,label) {
    const add = create('button',container,{type:'button',class:'add-item',id:'add-'+key},'+ Thêm '+label);
    create('p',container,{class:'list-hint'},hints[key]);
    const stack = create('div',container,{class:'entry-list'});
    const empty = create('p',container,{class:'list-empty'},'Chưa có '+label+' nào.');
    const entries = new Map();
    const items = () => [...stack.children].map(el=>entries.get(el));
    const skill = key==='skills';
    const other = key==='extras';
    const contact = key==='contacts';
    const kindNames = {url:'Đường dẫn',tel:'Gọi điện',email:'Gửi email'};
    const names = {url:'Đường dẫn',tel:'Số điện thoại',email:'Địa chỉ email'};
    const examples = {url:'https://',tel:'090 123 4567',email:'email@example.com'};
    const suggested = {skills:'chip',services:'folder',contacts:'link',socials:'youtube',extras:'folder'};
    const optional = skill || other;
    const button = (parent,text,attrs={}) => create('button',parent,{type:'button',...attrs},text);
    function update() {
      const rows = items();
      empty.hidden = rows.length>0;
      add.disabled = rows.length>=100;
      rows.forEach((item,i)=>{
        item.up.disabled = i===0;
        item.down.disabled = i===rows.length-1;
      });
    }
    function focus(index,property='title') {
      const entry = items()[index];
      if (!entry) return add.focus();
      for (const item of items()) item.el.open = item === entry;
      const control = entry[property] || entry.title;
      control.focus({preventScroll:true});
      entry.el.scrollIntoView({block:'start',behavior:'instant'});
      const area = container.closest('.editor-scroll');
      if (control.getBoundingClientRect().bottom>area.getBoundingClientRect().bottom) control.scrollIntoView({block:'center',behavior:'instant'});
    }
    function append(item) {
      const el = create('details',stack,{class:'edit-entry'});
      const summary = create('summary',el);
      const picture = create('span',summary,{class:'entry-thumb'});
      const text = create('span',summary,{class:'entry-name'});
      const status = create('span',summary,{class:'entry-hidden'},'Đang ẩn');
      const body = create('div',el,{class:'entry-body'});
      const id = 'edit-' + key + '-' + item.id;
      const labelled = (prop,caption,tag,attributes) => {
        const wrap = create('div',body,{class:'entry-'+prop});
        create('label',wrap,{for:id+'-'+prop},caption);
        return create(tag,wrap,{id:id+'-'+prop,'data-property':prop,...attributes});
      };
      const title = labelled('title','Tên '+label,'input',{type:'text',maxlength:70,autocomplete:'off',required:''});
      title.value = item.title;
      const showName = () => {text.textContent = title.value.trim() || 'Thêm '+label;};
      title.addEventListener('input',showName);
      showName();
      const kind = contact ? labelled('kind','Loại liên hệ','select',{}) : null;
      if (kind) {
        for (const [value,caption] of Object.entries(kindNames)) create('option',kind,{value},caption);
        kind.value = item.kind;
      }
      const urlField = () => labelled('url','Đường dẫn','input',{autocapitalize:'none',autocomplete:'off',spellcheck:'false'});
      let url = optional ? null : urlField();
      const description = labelled('description',other?'Nội dung':'Mô tả (tuỳ chọn)','textarea',{rows:2,maxlength:360});
      description.value = item.description;
      if (!url) url = urlField();
      url.value = item.url;
      const icon = labelled('icon','Biểu tượng','select',{});
      for (const value of icons[key]) create('option',icon,{value},labelFor(key,value));
      icon.value = item.icon;
      const showIcon = () => {
        picture.replaceChildren(graphic(key,icon.value));
        if (skill) for (const option of el.querySelectorAll('[data-drawing]')) {
          option.setAttribute('aria-pressed',String(option.dataset.drawing===icon.value));
        }
      };
      if (skill) {
        icon.hidden = true;
        icon.parentElement.querySelector('label').remove();
        const grid = create('fieldset',icon.parentElement,{class:'drawings'});
        create('legend',grid,{},'Biểu tượng');
        for (const value of icons[key]) {
          const caption = labelFor(key,value);
          const option = button(grid,'',{'data-drawing':value,'aria-label':caption,title:caption});
          option.append(graphic(key,value));
          option.addEventListener('click',()=>{ icon.value = value; showIcon(); });
        }
      }
      icon.addEventListener('change',showIcon);
      showIcon();
      const setKind = () => {
        const value = kind?.value || item.kind;
        url.parentElement.querySelector('label').textContent = names[value] + (optional?' (tuỳ chọn)':'');
        url.type = value;
        url.maxLength = value==='tel'?21:value==='email'?120:500;
        url.placeholder = examples[value];
        url.required = !optional;
      };
      if (kind) kind.addEventListener('change',()=>{
        setKind();
        icon.value = {url:'link',tel:'call',email:'mail'}[kind.value];
        showIcon();
      });
      setKind();
      const visible = labelled('visible','Hiển thị trên trang','input',{type:'checkbox',role:'switch'});
      visible.parentElement.classList.add('field-toggle');
      visible.checked = item.visible;
      const showStatus = ()=>{ status.hidden=visible.checked; };
      visible.addEventListener('change',showStatus);
      showStatus();
      const controls = create('div',body,{class:'entry-controls'});
      const up = button(controls,'↑ Lên',{'aria-label':'Chuyển lên'});
      const down = button(controls,'↓ Xuống',{'aria-label':'Chuyển xuống'});
      const remove = button(controls,'Xoá',{class:'delete-entry'});
      const ask = create('div',body,{class:'remove-check',hidden:''});
      create('p',ask,{},'Xoá '+label+' này khỏi bản chỉnh sửa?');
      const cancel = button(ask,'Giữ lại');
      const erase = button(ask,'Xác nhận xoá',{class:'delete-entry'});
      const showAsk = open => {
        controls.hidden = open;
        ask.hidden = !open;
        (open?cancel:remove).focus();
      };
      remove.addEventListener('click',()=>showAsk(true));
      cancel.addEventListener('click',()=>showAsk(false));
      erase.addEventListener('click',()=>{
        const neighbour = el.nextElementSibling || el.previousElementSibling;
        entries.delete(el);
        el.remove();
        update();
        (neighbour?.querySelector('summary') || add).focus();
      });
      function move(step) {
        const adjacent = step<0 ? el.previousElementSibling : el.nextElementSibling;
        if(!adjacent) return;
        if(step<0) adjacent.before(el); else adjacent.after(el);
        update();
        summary.focus({preventScroll:true});
        summary.scrollIntoView({behavior:'instant',block:'nearest'});
      }
      up.addEventListener('click',()=>move(-1));
      down.addEventListener('click',()=>move(1));
      summary.addEventListener('click',()=>{
        if (!el.open) {
          for (const entry of items()) entry.el.open = false;
          requestAnimationFrame(()=>el.scrollIntoView({block:'nearest',behavior:'instant'}));
        }
      });
      const read = () => row(item.id,title.value,description.value,icon.value,url.value,kind?.value||item.kind,visible.checked);
      entries.set(el,{el,title,description,url,read,up,down});
    }
    add.addEventListener('click',()=>{
      if (busySaving()) return;
      const switchId = {skills:'showSkills',socials:'showSocials',services:'showServices'}[key];
      if (switchId) document.getElementById('edit-'+switchId).checked = true;
      append(row(newId(),'','',suggested[key]));
      update();
      focus(entries.size-1);
    });
    function busySaving() { return document.documentElement.classList.contains('cvq-waiting'); }
    return {
      focus,
      read:()=>items().map(entry=>entry.read()),
      set(data) {
        stack.replaceChildren();
        entries.clear();
        data.forEach(append);
        update();
      }
    };
  }
  window.CVQList = {create:createList};
})();
