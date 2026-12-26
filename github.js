(() => {
  'use strict';
  const api = 'https://api.github.com';
  const file = '/repos/vanquyuio/cao-van-quy/contents/index.html';
  const branch = 'main';
  const stateBlock = /(<script type="application\/json" id="cvq-state">)([^<]+)(<\/script>)/;
  const heading = /(<h1><button\b[^>]*\bid="profile-name"[^>]*>)[^<]*(<\/button><\/h1>)/;
  const conflict = 'Trang trên GitHub đã thay đổi. Hãy giữ lại bản nháp rồi tải lại trang để kiểm tra trước khi đăng.';
  const invalidFile = 'Không đọc được hồ sơ trong index.html trên GitHub. Hãy kiểm tra phiên bản trang trên nhánh main.';
  const permission = 'Hãy chọn kho cao-van-quy và cấp quyền Contents → Read and write cho mã GitHub.';
  const validSHA = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  function fail(message,status=0) {
    throw Object.assign(new Error(message),{status});
  }

  function publicProfile(profile) {
    const data = CVQProfile.validate(profile);
    for (const key of ['contacts','socials','skills','services','extras']) {
      data[key] = data[key].filter(item => item.visible);
    }
    if (!data.showSocials) data.socials = [];
    if (!data.showSkills) data.skills = [];
    if (!data.showServices) data.services = [];
    if (!data.showQuote) data.quote = CVQProfile.defaults.quote;
    data.home = CVQProfile.defaults.home;
    return data;
  }

  function decodePage(result) {
    if (!validSHA(result?.sha) || result.encoding !== 'base64' || typeof result.content !== 'string' ||
        (result.type && result.type !== 'file') || (result.path && result.path !== 'index.html')) fail(invalidFile,422);
    try {
      const bytes = Uint8Array.from(atob(result.content),c => c.charCodeAt(0));
      const html = new TextDecoder('utf-8',{fatal:true}).decode(bytes);
      const {profile,version} = JSON.parse(html.match(stateBlock)[2]);
      if (!Number.isSafeInteger(version) || version < 0 || !heading.test(html)) fail(invalidFile,422);
      return {html,profile:CVQProfile.validate(profile),version,sha:result.sha};
    } catch {
      fail(invalidFile,422);
    }
  }

  function encodePage(html,profile,version) {
    const state = JSON.stringify({profile,version}).replaceAll('<','\\u003c');
    const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
    const title = escape(profile.name + ' | ' + profile.role);
    const updated = html
      .replace(stateBlock,(_,open,data,close) => open + state + close)
      .replace(/<title>[^<]*<\/title>/,() => '<title>' + title + '</title>')
      .replace(/<meta property="og:title" content="[^"]*">/,() => '<meta property="og:title" content="' + title + '">')
      .replace(heading,(_,open,close) => open + escape(profile.name) + close);
    const bytes = new TextEncoder().encode(updated);
    // The Contents API only returns inline base64 for files up to 1 MiB.
    if (bytes.length > 1048576) fail('Trang lớn hơn 1 MB. Hãy dùng ảnh nhỏ hơn hoặc rút gọn nội dung trước khi đăng.',422);
    let binary = '';
    for (let offset=0; offset<bytes.length; offset+=8192) {
      binary += String.fromCharCode(...bytes.subarray(offset,offset+8192));
    }
    return btoa(binary);
  }

  async function connect(token) {
    token = typeof token === 'string' ? token.trim() : '';
    if (!/^github_pat_[A-Za-z0-9_]{20,255}$/.test(token)) {
      fail('Hãy dán đầy đủ mã fine-grained của GitHub bắt đầu bằng github_pat_.',401);
    }
    // A credential is only sent to fixed GitHub API endpoints, never to redirected URLs.
    async function request(path,body) {
      const headers = {Accept:'application/vnd.github+json',Authorization:'Bearer ' + token};
      if (body) headers['Content-Type'] = 'application/json';
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(),25000);
      try {
        const response = await fetch(api + path,{
          method:body ? 'PUT' : 'GET', headers, body:body ? JSON.stringify(body) : undefined,
          redirect:'error', credentials:'omit', referrerPolicy:'no-referrer',
          cache:'no-store', signal:controller.signal
        });
        const status = response.status;
        if (status === 401) fail('Mã GitHub không đúng hoặc đã hết hạn. Hãy kết nối lại bằng mã mới.',401);
        if (status === 429 || (status === 403 && response.headers.get('x-ratelimit-remaining') === '0')) {
          fail('GitHub đang giới hạn số lần truy cập. Vui lòng thử lại sau.',429);
        }
        if (status === 403 || status === 404) fail(permission,status);
        if (status === 409) fail(conflict,status);
        if (status === 422) fail('GitHub từ chối cập nhật. Hãy kiểm tra quyền ghi vào nhánh main và tải lại phiên bản mới nhất.',422);
        if (!response.ok) fail('GitHub báo lỗi ' + status + '. Vui lòng thử lại sau.',status);
        return await response.json();
      } catch (error) {
        if (error.status) throw error;
        fail('Không nhận được phản hồi từ GitHub. Hãy kiểm tra kết nối rồi thử lại.');
      } finally {
        clearTimeout(timer);
      }
    }

    const account = await request('/user');
    if (account?.login?.toLowerCase() !== 'vanquyuio') fail('Cần dùng mã của tài khoản GitHub vanquyuio để quản trị trang này.',403);
    const read = async () => decodePage(await request(file + '?ref=' + branch));
    const session = {publish};
    function sync({profile,version,sha}) {
      Object.assign(session,{profile,version,sha});
    }
    sync(await read());
    return session;

    async function publish(input) {
      const profile = publicProfile(input);
      if (JSON.stringify(profile).includes(token)) fail('Hãy xoá mã GitHub khỏi nội dung công khai trước khi đăng.',422);
      const latest = await read();
      if (same(profile,latest.profile)) {
        sync(latest);
        return {unchanged:true,commit:null};
      }
      if (session.sha !== latest.sha) fail(conflict,409);
      const version = latest.version + 1;
      const content = encodePage(latest.html,profile,version);
      let result;
      try {
        result = await request(file,{
          message:'Cập nhật hồ sơ Cao Văn Quý từ trình chỉnh sửa trên GitHub Pages',
          branch,sha:latest.sha,content
        });
      } catch (error) {
        if (error.status && error.status < 500) throw error;
      }
      if (validSHA(result?.content?.sha) && validSHA(result?.commit?.sha) && result.content.sha !== latest.sha) {
        sync({profile,version,sha:result.content.sha});
        return {unchanged:false,commit:result.commit.sha};
      }
      // A timed-out PUT can still succeed. Check the file instead of writing twice.
      const verified = await read();
      if (!same(profile,verified.profile)) {
        if (latest.sha !== verified.sha) fail(conflict,409);
        fail('Chưa thấy bản cập nhật trên GitHub. Hãy kiểm tra kết nối và thử đăng lại.');
      }
      sync(verified);
      return {unchanged:false,commit:null};
    }
  }

  window.CVQGitHub = {connect,publicProfile};
})();
