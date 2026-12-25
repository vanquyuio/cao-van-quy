// Shared by the browser and the preview server. No credentials or saved edits here.
(function () {
  'use strict';
  const skills = {gear:'Bánh răng',cad:'Chi tiết CAD',robot:'Tay máy',chip:'Vi mạch',printer:'Máy in 3D',code:'Lập trình'};
  const tools = {printer:'Máy in 3D',pen:'Thiết kế',folder:'Dự án',gear:'Cơ khí',zap:'Điện',people:'Nhóm'};
  const brands = ['facebook','tiktok','zalo','gmail','call','youtube','instagram','messenger','linkedin','telegram','whatsapp','github','x','discord','threads','wechat','globe','link','mail','phone','pin','sms'];
  const icons = {skills:Object.keys(skills),services:Object.keys(tools),extras:Object.keys(tools),contacts:brands,socials:brands};
  const row = (id,title,description,icon,url='',kind='url',visible=true) => ({id,title,description,icon,url,kind,visible});
  const groups = [
    ['Liên hệ', [
      ['contacts','liên hệ','list',[
        row('phone','Gọi điện','','call','034 233 0560','tel'),
        row('zalo','Zalo','Nhắn tin ngay','zalo','https://zalo.me/0342330560'),
        row('email','Email','','gmail','uiosdjkloss@gmail.com','email')
      ]]
    ]],
    ['Mạng xã hội', [
      ['socials','mạng xã hội','list',[
        row('facebook','Facebook','Theo dõi tôi','facebook','https://www.facebook.com/share/14pjAH8ZAhT/'),
        row('tiktok','TikTok','Xem video · @cvq_old.fox','tiktok','https://www.tiktok.com/@cvq_old.fox')
      ]]
    ]],
    ['Hồ sơ', [
      ['photo','Ảnh đại diện','photo',''],
      ['name','Họ và tên','text','Cao Văn Quý',55],
      ['role','Chức danh','text','Kỹ sư Cơ điện',70],
      ['roleEn','Chức danh tiếng Anh','text','Mechanical & Electrical Engineer',90],
      ['topics','Lĩnh vực (ngăn cách bằng dấu phẩy)','text','Thiết kế, Cơ khí, Tự động hóa',100],
      ['quote','Câu trích dẫn','area','Không chỉ là công việc, mà còn là đam mê và hành trình phát triển bản thân.',220]
    ]],
    ['Dịch vụ', [
      ['services','dịch vụ','list',[
        row('print','In 3D','Xem mẫu trên MakerWorld','printer','https://makerworld.com/'),
        row('custom','Làm sản phẩm theo yêu cầu','Mở mô phỏng trạm khoan 3D','pen','https://vanquyuio.github.io/cao-van-quy/tram-3d/')
      ]]
    ]],
    ['Kỹ năng', [
      ['skills','kỹ năng','list',[
        row('mechanical','Thiết kế cơ khí','Đọc và thiết kế bản vẽ 2D/3D\nKết cấu · Gia công','gear'),
        row('modeling','CAD / 3D Modeling','SolidWorks · Inventor\nCreo · AutoCAD','cad'),
        row('automation','Tự động hóa','PLC · TIA Portal\nĐiều khiển máy & hệ thống','robot')
      ]]
    ]],
    ['Mục khác', [['extras','mục','list',[]]]],
    ['Hiển thị', [
      ['showQuote','Câu trích dẫn','toggle',true],
      ['showSocials','Mạng xã hội','toggle',true],
      ['showSkills','Kỹ năng chuyên môn','toggle',true],
      ['showServices','Dự án và dịch vụ','toggle',true],
      ['showBank','Thông tin ngân hàng','toggle',true],
      ['showNFC','Dòng hướng dẫn NFC','toggle',true],
      ['motto','Khẩu hiệu cuối trang','text','Better skills · Bigger dreams',120],
      ['message','Lời nhắn cuối trang','text',"Let's connect and create something great!",160],
      ['home','Liên kết trang gốc','url','https://vanquyuio.github.io/cao-van-quy/']
    ]]
  ];
  const fields = groups.flatMap(group => group[1]);
  const defaults = Object.fromEntries(fields.map(([key,,,value]) => [key,value]));
  function invalid(key, message) {
    throw Object.assign(new Error(message), {field:key});
  }
  function destination(key,kind,text) {
    if (kind==='url') {
      let url;
      try { url = new URL(text); } catch {}
      if (!url || url.protocol !== 'https:' || !url.hostname || url.username || url.password || !/^https:\/\//i.test(text) || /[\s\\]/u.test(text) || url.href.length > 500) {
        invalid(key, 'Nhập liên kết đầy đủ bắt đầu bằng https:// và không chứa khoảng trắng.');
      }
      return url.href;
    }
    if (kind==='email' && !/^[a-z0-9._+%-]+@[a-z0-9.-]+\.[a-z]{2,}$/iu.test(text)) invalid(key,'Vui lòng nhập địa chỉ email hợp lệ.');
    if (kind==='tel' && !/^\+?\d{8,15}$/.test(text.replace(/[ ().-]/g,''))) invalid(key,'Số điện thoại cần có từ 8 đến 15 chữ số.');
    return text;
  }
  function validateList(key,items) {
    if (!Array.isArray(items) || items.length>100) invalid(key,'Mỗi nhóm có thể chứa tối đa 100 mục.');
    const ids = new Set();
    return items.map((item,index)=>{
      const ref = key + '.' + index;
      if (!item || typeof item.id!=='string' || !/^[a-zA-Z0-9_-]{1,48}$/.test(item.id) || ids.has(item.id)) invalid(ref,'Mục chưa hợp lệ.');
      ids.add(item.id);
      const {kind,visible,icon} = item;
      if (typeof visible!=='boolean' || !icons[key].includes(icon)) invalid(ref,'Hãy chọn biểu tượng và trạng thái hiển thị.');
      if (kind!=='url' && !(key==='contacts' && ['tel','email'].includes(kind))) invalid(ref,'Hãy chọn loại liên hệ.');
      function text(prop,size) {
        const raw = item[prop];
        if (typeof raw!=='string' || raw.length>size || /[\u0000-\u0009\u000b-\u001f\u007f]/.test(raw) || (prop!=='description' && raw.includes('\n'))) invalid(ref+'.'+prop,'Vui lòng kiểm tra nội dung vừa nhập.');
        return raw.trim().normalize('NFC');
      }
      const title = text('title',70);
      if (!title) invalid(ref+'.title','Hãy nhập tên cho mục này.');
      const description = text('description',360);
      let url = text('url',kind==='url'?500:kind==='email'?120:21);
      if (!url && ['extras','skills'].includes(key)) {
        if (key==='extras' && !description) invalid(ref+'.description','Hãy nhập nội dung hoặc đường dẫn cho mục mới.');
      } else url = destination(ref+'.url',kind,url);
      return row(item.id,title,description,icon,url,kind,visible);
    });
  }
  // Previous previews stored three skills and two services in separate fields.
  function migrate(input) {
    if (input.contacts || !input.phone) return input;
    const data = {...input};
    data.contacts = defaults.contacts.map(item=>({...item,url:input[item.id],description:input[item.id+'Caption']||''}));
    data.socials = defaults.socials.map(item=>({...item,url:input[item.id],description:input[item.id+'Caption']}));
    data.skills = defaults.skills.map((item,i)=>({...item,title:input['skill'+(i+1)],description:input['description'+(i+1)]}));
    data.services = defaults.services.map(item=>({...item,url:input[item.id],title:input[item.id+'Title'],description:input[item.id+'Caption']}));
    data.extras = [];
    return data;
  }
  function validate(input) {
    if (!input || typeof input !== 'object') invalid('name','Không nhận được nội dung.');
    input = migrate(input);
    const result = {};
    for (const [key,label,type,,limit=300] of fields) {
      const value = input[key];
      if (type === 'list') { result[key] = validateList(key,value); continue; }
      if (type === 'toggle') {
        if (typeof value !== 'boolean') invalid(key,'Hãy chọn trạng thái hiển thị.');
        result[key] = value;
        continue;
      }
      if (typeof value !== 'string') invalid(key,'Vui lòng kiểm tra mục ' + label + '.');
      if (type === 'photo') {
        if (value && (value.length > 340000 || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(value))) {
          invalid(key, 'Ảnh không hợp lệ hoặc có kích thước quá lớn.');
        }
        result[key] = value;
        continue;
      }
      let text = value.trim().normalize('NFC');
      if (key === 'quote') text = text.replace(/^“(.*)”$/su,'$1').trim();
      if (!text || text.length>limit || /[\u0000-\u0009\u000b-\u001f\u007f]/.test(text) || (type !== 'area' && text.includes('\n'))) {
        invalid(key,'Vui lòng nhập ' + label.toLowerCase() + ' (tối đa ' + limit + ' ký tự).');
      }
      if (type === 'url') text = destination(key,type,text);
      if (key === 'topics' && !text.split(',').some(t => t.trim())) invalid(key,'Vui lòng nhập ít nhất một lĩnh vực.');
      result[key] = text;
    }
    return result;
  }
  const schema = {groups, fields, defaults, validate, icons, skills, tools, row};
  if (typeof module === 'object') module.exports = schema;
  else window.CVQProfile = schema;
})();
