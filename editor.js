(() => {
  'use strict';
  const {groups,fields,validate} = CVQProfile;
  const opener = get('#cvq-logo');
  const signin = get('#signin');
  const loginForm = get('#signin-form');
  const editor = get('#editor');
  const form = get('#edit-profile');
  const preview = get('#draft-banner');
  const confirmation = get('#publish-confirm');
  const receipt = get('#publish-result');
  const controls = new Map();
  const sections = [];
  const tabs = [];
  const savedKey = 'cvq-cao-van-quy-github-v1';
  const draftKey = 'cvq-cao-van-quy-edit-v1';
  const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);
  let session = null;
  let baseline;
  let current = initialState.profile;
  let previewPhoto = '';
  let tab = 0;
  let busy = false;
  let editing = false;

  function message(dialog,text) { dialog.querySelector('.manager-error').textContent = text; }
  function status(text) { get('#draft-status').textContent = text; }
  async function task(action) {
    if (busy) return;
    busy = true;
    root.classList.add('cvq-waiting');
    try { await action(); }
    catch (error) {
      const text = error.message || 'Có lỗi khi lưu. Nội dung bạn nhập vẫn còn trong cửa sổ này.';
      if (signin.open) message(signin,text);
      else if (confirmation.open) {
        message(confirmation,text);
        get('#reconnect').hidden = ![401,403,404].includes(error.status);
      } else if (editor.open) {
        const [field,index,prop] = (error.field || '').split('.');
        const control = controls.get(field);
        if (control) {
          switchTab(control.tab);
          if (control.list) control.list.focus(Number(index),prop);
          else control.element.focus();
        }
        message(editor,text);
      } else notify(text);
    } finally {
      busy = false;
      root.classList.remove('cvq-waiting');
    }
  }

  // Opt-in, local only. Never put the token, password or key in plain storage.
  const bytes = new TextEncoder();
  function savedToken() {
    try { return JSON.parse(localStorage.getItem(savedKey)); } catch { return null; }
  }
  async function deviceKey(password,salt) {
    const input = await crypto.subtle.importKey('raw',bytes.encode(password),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},
      input,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function rememberToken(token,password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deviceKey(password,salt);
    const cipher = await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes.encode(token));
    try {
      localStorage.setItem(savedKey,JSON.stringify({salt:[...salt],iv:[...iv],cipher:[...new Uint8Array(cipher)]}));
    } catch { throw Error('Trình duyệt chặn lưu trên máy. Hãy bỏ chọn ghi nhớ và kết nối lại.'); }
  }
  async function unlock(password) {
    try {
      const saved = savedToken();
      const key = await deviceKey(password,new Uint8Array(saved.salt));
      const result = await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(saved.iv)},key,new Uint8Array(saved.cipher));
      return new TextDecoder().decode(result);
    } catch { throw Error('Không mở được mã đã lưu. Kiểm tra mật khẩu hoặc dùng mã GitHub mới.'); }
  }

  function toggleLock() {
    const on = !get('#pairing').hidden && get('#remember').checked;
    get('#set-lock').hidden = !on;
    for (const field of [get('#new-password'),get('#repeat-password')]) {
      field.required = on;
      field.disabled = !on;
    }
  }
  function authMode(usePassword) {
    loginForm.reset();
    message(signin,'');
    get('#token-help').open = false;
    get('#pairing').hidden = usePassword;
    get('#unlock').hidden = !usePassword;
    get('#password').required = usePassword;
    get('#password').disabled = !usePassword;
    get('#github-token').disabled = usePassword;
    get('#signin-submit').textContent = usePassword ? 'Đăng nhập' : 'Kết nối và chỉnh sửa';
    get('#switch-auth').hidden = !savedToken();
    get('#switch-auth').textContent = usePassword ? 'Dùng mã GitHub khác' : 'Dùng mật khẩu trên máy này';
    get('#forget').hidden = !usePassword;
    toggleLock();
    (usePassword ? get('#password') : get('#github-token')).focus();
  }
  function openSignIn(usePassword=Boolean(savedToken())) {
    if (window.self !== window.top || (location.origin !== new URL(publicURL).origin &&
        !['127.0.0.1','localhost'].includes(location.hostname))) {
      notify('Hãy mở trang bio gốc để quản trị.');
      return;
    }
    signin.showModal();
    authMode(usePassword);
  }
  get('#remember').addEventListener('change',toggleLock);
  get('#switch-auth').addEventListener('click',()=>{if(!busy) authMode(get('#unlock').hidden);});
  get('#forget').addEventListener('click',()=>task(()=>{
    if (confirm('Xóa mã đã lưu trên trình duyệt này? Bạn cần mã GitHub để kết nối lại.')) {
      localStorage.removeItem(savedKey);
      authMode(false);
    }
  }));
  signin.querySelector('.close').addEventListener('click',()=>{if(!busy)signin.close();});
  signin.addEventListener('cancel', event=>{if(busy)event.preventDefault();});
  signin.addEventListener('close',()=>loginForm.reset());
  loginForm.addEventListener('submit',event=>{
    event.preventDefault();
    task(async()=>{
      message(signin,'');
      const submit = get('#signin-submit');
      const label = submit.textContent;
      const viaPassword = !get('#unlock').hidden;
      const save = !viaPassword && get('#remember').checked;
      const password = get('#new-password').value;
      if (save && (password !== get('#repeat-password').value || password.trim().length<12)) {
        throw Error('Nhập cùng mật khẩu ở hai ô và dùng ít nhất 12 ký tự.');
      }
      submit.textContent = 'Đang kết nối…';
      submit.disabled = true;
      try {
        const token = viaPassword ? await unlock(get('#password').value) : get('#github-token').value.trim();
        const connection = await CVQGitHub.connect(token);
        if (save) await rememberToken(token,password);
        if (editing && session && session.sha !== connection.sha) {
          throw Error('Trang GitHub vừa thay đổi. Hãy giữ lại nội dung đang sửa và kiểm tra bản mới trước khi đăng.');
        }
        session = connection;
        opener.classList.add('signed-in');
        signin.close();
        if (confirmation.open) {
          message(confirmation,'');
          get('#reconnect').hidden = true;
          return;
        }
        current = session.profile;
        baseline = current;
        tab = 0;
        status('Đã kết nối GitHub');
        restoreDraft();
        fill();
        showEditor();
      } finally {
        submit.disabled = false;
        submit.textContent = label;
      }
    });
  });

  function make(tag, parent, attributes={}, text) {
    const el = document.createElement(tag);
    for (const [key,value] of Object.entries(attributes)) el.setAttribute(key,value);
    if (text !== undefined) el.textContent = text;
    parent.append(el);
    return el;
  }
  function setPhoto(data) {
    previewPhoto = data;
    get('#edit-photo-preview').src = data || defaultPhoto;
    get('#reset-photo').hidden = !data;
  }
  async function cropPhoto(file) {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10000000) throw Error('Chọn ảnh JPG, PNG hoặc WebP tối đa 10 MB.');
    let bitmap;
    try { bitmap = await createImageBitmap(file); }
    catch { throw Error('Không đọc được ảnh. Hãy thử tệp khác.'); }
    const canvas = document.createElement('canvas');
    const side = Math.min(bitmap.width,bitmap.height);
    canvas.width = canvas.height = Math.min(500,side);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#101f32';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,canvas.width,canvas.height);
    bitmap.close();
    const data = canvas.toDataURL('image/jpeg',.85);
    if (data.length > 340000) throw Error('Ảnh quá lớn. Hãy chọn một ảnh khác.');
    return data;
  }

  function addGroup(label, i) {
    const button = make('button',get('#editor-groups'),{type:'button'},label);
    button.addEventListener('click',()=>switchTab(i));
    tabs.push(button);
  }
  function buildFields() {
    groups.forEach(([name,group],i)=>{
      addGroup(name,i);
      const section = make('div',form,{'class':'field-group'});
      sections.push(section);
      for (const [key,label,type,,limit=300] of group) {
        if (key==='home') continue;
        const id = 'edit-' + key;
        const wrapper = make('div',section,{'class':'field field-'+type});
        if (type === 'list') {
          controls.set(key, {tab:i, list:CVQList.create(wrapper,key,label)});
          continue;
        }
        make('label',wrapper,{'for':id},label);
        let element;
        if (type === 'toggle') {
          element = make('input',wrapper,{type:'checkbox',id,role:'switch'});
        } else if (type === 'photo') {
          const line = make('div',wrapper,{'class':'photo-row'});
          make('img',line,{id:'edit-photo-preview',alt:'Ảnh đại diện đang chọn'});
          const pick = make('button',line,{type:'button','class':'pill tone'},'Chọn ảnh');
          const reset = make('button',line,{type:'button',id:'reset-photo'},'Dùng ảnh gốc');
          element = make('input',line,{type:'file',id,hidden:'',accept:'image/jpeg,image/png,image/webp'});
          pick.addEventListener('click',()=>element.click());
          reset.addEventListener('click',()=>setPhoto(''));
          element.addEventListener('change',()=>task(async()=>{
            const file = element.files[0];
            element.value = '';
            if (file) setPhoto(await cropPhoto(file));
          }));
        } else {
          const params = {id,maxlength:limit};
          if (type==='area') element = make('textarea',wrapper,{...params,rows:'2'});
          else element = make('input',wrapper,{...params,type});
          if (['url','email','tel'].includes(type)) {
            element.spellcheck = false;
            element.autocapitalize = 'none';
          }
          if (type==='url') element.placeholder = 'https://';
        }
        controls.set(key, {element,tab:i});
      }
    });
  }
  buildFields();

  function switchTab(index) {
    tab = index;
    message(editor,'');
    tabs.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===tab)));
    sections.forEach((el,i)=>el.hidden = i!==tab);
    get('.editor-scroll').scrollTop = 0;
    if (editor.open) tabs[tab].scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  }
  function readValues() {
    const data = {home:publicURL};
    for (const [key,,type] of fields) {
      if (key==='home') continue;
      const {element,list} = controls.get(key);
      if (list) { data[key]=list.read(); continue; }
      data[key] = type==='photo' ? previewPhoto : type==='toggle' ? element.checked : element.value;
    }
    return data;
  }
  function checkedProfile() {
    const profile = validate(readValues());
    if (/github_pat_[a-zA-Z0-9_]{20,}|gh[pousr]_[a-zA-Z0-9]{30,}/.test(JSON.stringify(profile))) {
      throw Error('Có mã truy cập trong nội dung. Hãy xóa mã khỏi hồ sơ trước khi lưu.');
    }
    return profile;
  }
  function fill() {
    for (const [key,,type] of fields) {
      if (key==='home') continue;
      const {element,list} = controls.get(key);
      if (list) list.set(baseline[key]);
      else if (type==='photo') setPhoto(baseline.photo);
      else if (type==='toggle') element.checked = baseline[key];
      else element.value = baseline[key];
    }
    message(editor,'');
  }
  // Drafts are tab-local, never a source of authority for the public page.
  function restoreDraft() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(draftKey));
      if (!saved) return;
      if (saved.sha !== session.sha) {
        status('Bản nháp cũ khác phiên bản GitHub.');
        get('#recover').hidden=false;
        return;
      }
      baseline = validate(saved.profile);
      status('Đã mở bản nháp trên thẻ này');
    } catch { status('Đang dùng nội dung từ GitHub'); }
  }
  function storeDraft(profile) {
    sessionStorage.setItem(draftKey,JSON.stringify({profile,sha:session.sha}));
    get('#recover').hidden = true;
  }
  function deleteDraft() {
    try { sessionStorage.removeItem(draftKey); } catch {}
    get('#recover').hidden = true;
  }
  function changed() {
    if (!editing) return false;
    const values = readValues();
    return fields.some(([key])=>!same(values[key],baseline[key]));
  }
  function mayDiscard() { return !changed() || confirm('Bỏ các thay đổi chưa lưu?'); }
  function showEditor() {
    editing = true;
    preview.hidden = true;
    renderProfile(current);
    switchTab(tab);
    if (!editor.open) editor.showModal();
    tabs[tab].focus({preventScroll:true});
    tabs[tab].scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  }
  function stopEditing() {
    editing = false;
    confirmation.close();
    editor.close();
    preview.hidden = true;
    renderProfile(current);
  }
  function closeEditor() {
    if (!busy && mayDiscard()) {
      fill();
      stopEditing();
    }
  }
  function openAdmin() {
    if (busy) return;
    setMenu(false);
    if (session) showEditor();
    else openSignIn();
  }
  opener.addEventListener('click',openAdmin);
  get('#profile-name').addEventListener('click',openAdmin);
  editor.querySelector('.close').addEventListener('click',closeEditor);
  editor.addEventListener('cancel',event=>{event.preventDefault();closeEditor();});
  get('#discard-draft').addEventListener('click',()=>{
    if (busy || !confirm('Bỏ bản nháp và trở về nội dung đã đăng trên GitHub?')) return;
    baseline = current;
    deleteDraft();
    fill();
    status('Đang dùng nội dung từ GitHub');
  });
  get('#recover').addEventListener('click',()=>task(()=>{
    if (!confirm('Mở bản nháp cũ thay cho nội dung đang sửa? Hãy đối chiếu với bản mới trên GitHub trước khi đăng.')) return;
    baseline = validate(JSON.parse(sessionStorage.getItem(draftKey)).profile);
    fill();
    status('Bản nháp cũ · Kiểm tra trước khi đăng');
    get('#recover').hidden = true;
  }));
  get('#preview-draft').addEventListener('click',()=>task(()=>{
    const profile = checkedProfile();
    renderProfile(profile);
    editor.close();
    preview.hidden = false;
    const target = ['#lien-he','#mang-xa-hoi','#dau-trang','#du-an','#chuyen-mon','.extra-section','#dau-trang'][tab];
    const anchor = get(target) || document.body;
    (anchor.hidden ? document.body : anchor).scrollIntoView({behavior:'instant'});
    get('#return-edit').focus({preventScroll:true});
  }));
  get('#return-edit').addEventListener('click',showEditor);
  get('#cancel-preview').addEventListener('click',closeEditor);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    task(()=>{
      const profile = checkedProfile();
      try { storeDraft(profile); }
      catch { throw Error('Không lưu được bản nháp trong trình duyệt này. Bạn vẫn có thể đăng trực tiếp.'); }
      baseline = profile;
      fill();
      status('Đã lưu nháp trên thẻ này · Chưa đăng');
    });
  });
  get('#publication-start').addEventListener('click',()=>task(()=>{
    const profile = checkedProfile();
    get('#hidden-note').hidden = same(CVQGitHub.publicProfile(profile),profile);
    get('#reconnect').hidden = true;
    message(confirmation,'');
    confirmation.showModal();
  }));
  confirmation.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
  get('#publish-cancel').addEventListener('click',()=>{if(!busy)confirmation.close();});
  get('#reconnect').addEventListener('click',()=>{if(!busy)openSignIn(false);});
  get('#publish-submit').addEventListener('click',()=>task(async()=>{
    const button = get('#publish-submit');
    button.textContent='Đang đăng…';
    button.disabled = true;
    message(confirmation,'');
    try {
      const profile = checkedProfile();
      try {
        storeDraft(profile);
        baseline = profile;
        status('Đã lưu nháp trên thẻ này · Chưa đăng');
      } catch { status('Chưa lưu được nháp trên thẻ này'); }
      const result = await session.publish(profile);
      current = session.profile;
      baseline = profile;
      if (!same(current,profile)) {
        try { storeDraft(profile); } catch {}
        status('Các mục ẩn chỉ được giữ trên thẻ này');
      } else {
        deleteDraft();
        status('Đã lưu vào GitHub');
      }
      fill();
      stopEditing();
      showReceipt(result);
    } finally {
      button.disabled = false;
      button.textContent='Xác nhận đăng';
    }
  }));
  let receiptNumber = 0;
  function showReceipt({unchanged,commit}) {
    const id = ++receiptNumber;
    const revision = get('#revision');
    revision.href = 'https://github.com/vanquyuio/cao-van-quy/' + (commit ? 'commit/'+commit : 'blob/main/index.html');
    get('#result-title').textContent = unchanged ? 'GitHub đã có nội dung này' : 'Đã lưu vào GitHub';
    const note = get('#result-note');
    note.textContent = 'Đang chờ GitHub Pages cập nhật trang công khai. Bạn có thể đóng cửa sổ này.';
    receipt.showModal();
    const expected = current;
    let tries = 0;
    async function check() {
      if (!receipt.open || id!==receiptNumber) return;
      tries++;
      try {
        const response = await fetch('./?cvq='+Date.now(),{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});
        const raw = (await response.text()).match(/<script type="application\/json" id="cvq-state">([^<]+)<\/script>/);
        if (response.ok && raw && same(JSON.parse(raw[1]).profile,expected) && receipt.open && id===receiptNumber) {
          get('#result-title').textContent = 'Bio đã cập nhật';
          note.textContent = 'Trang công khai đã hiển thị nội dung mới. Bạn vẫn dùng đường dẫn cũ để chia sẻ.';
          return;
        }
      } catch { /* The repository write has already been confirmed by GitHub. */ }
      if (!receipt.open || id!==receiptNumber) return;
      if (tries<18) setTimeout(check,6000);
      else {
        note.textContent = 'Đã lưu trên GitHub nhưng chưa xác nhận được bản công khai. Hãy kiểm tra tiến trình GitHub Pages.';
        revision.href = 'https://github.com/vanquyuio/cao-van-quy/actions';
        revision.textContent = 'Xem tiến trình';
      }
    }
    revision.textContent = 'Xem trên GitHub';
    check();
  }
  get('#result-close').addEventListener('click',()=>receipt.close());
  function logout() {
    if (busy || !mayDiscard()) return;
    stopEditing();
    session = null;
    opener.classList.remove('signed-in');
    baseline = current;
    fill();
    notify('Đã đăng xuất.');
  }
  get('#logout').addEventListener('click',logout);
  window.addEventListener('beforeunload',event=>{
    if (changed() || (busy && confirmation.open)) {
      event.preventDefault();
      event.returnValue=true;
    }
  });
  if (location.hash==='#quan-tri' || new URLSearchParams(location.search).get('quan-tri')==='1') {
    history.replaceState(null,'',location.pathname);
    openAdmin();
  }
})();
