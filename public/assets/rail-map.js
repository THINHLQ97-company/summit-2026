/*
 * Bangkok rail map (schematic, vector). Lines used on this trip are drawn station by station:
 * BTS Sukhumvit, BTS Silom, MRT Blue (central section) and the Airport Rail Link.
 * RailMap.svg(routeKey) returns an <svg> string; routeKey highlights a trip route.
 */
(function () {
  'use strict';
  var C = { suk: '#6cbe45', sil: '#0b7a3e', blue: '#1f4fa8', arl: '#8b1a1a' };
  // [id, label, x, y, labelSide] · side: r | l | t | b | tr (rotated above) | br (rotated below)
  var LINES = {
    suk: { name: 'BTS Sukhumvit', color: C.suk, st: [
      ['mochit', 'Mo Chit', 330, 70, 'tl'], ['saphankhwai', 'Saphan Khwai', 330, 110, 'l'], ['ari', 'Ari', 330, 150, 'l'], ['sanampao', 'Sanam Pao', 330, 190, 'l'],
      ['victory', 'Victory Monument', 330, 230, 'l'], ['phayathai', 'Phaya Thai', 330, 275, 'l'], ['ratchathewi', 'Ratchathewi', 330, 325, 'l'], ['siam', 'Siam', 330, 400, 'bl'],
      ['chitlom', 'Chit Lom', 410, 400, 'tr'], ['phloenchit', 'Phloen Chit', 480, 400, 'tr'], ['nana', 'Nana', 545, 400, 'tr'], ['asok', 'Asok', 620, 400, 'tr'],
      ['phromphong', 'Phrom Phong', 700, 400, 'tr'], ['thonglo', 'Thong Lo', 770, 400, 'tr'], ['ekkamai', 'Ekkamai', 840, 400, 'tr'], ['phrakhanong', 'Phra Khanong', 905, 400, 'tr'],
      ['onnut', 'On Nut', 950, 450, 'l'], ['bangchak', 'Bang Chak', 950, 500, 'l'], ['punnawithi', 'Punnawithi', 950, 550, 'l'], ['udomsuk', 'Udom Suk', 950, 600, 'l'],
      ['bangna', 'Bang Na', 950, 650, 'l'], ['bearing', 'Bearing', 950, 700, 'l']
    ], path: 'M330 40 L330 400 L905 400 L950 445 L950 735', ends: [[330, 30, '↑ Khu Khot'], [950, 752, '↓ Kheha']] },
    sil: { name: 'BTS Silom', color: C.sil, st: [
      ['natstadium', 'National Stadium', 235, 400, 'b'], ['ratchadamri', 'Ratchadamri', 400, 470, 'r'], ['saladaeng', 'Sala Daeng', 400, 540, 'r'],
      ['chongnonsi', 'Chong Nonsi', 400, 600, 'r'], ['stlouis', 'Saint Louis', 360, 640, 'r'], ['surasak', 'Surasak', 320, 680, 'r'], ['saphantaksin', 'Saphan Taksin', 280, 720, 'r']
    ], path: 'M235 400 L330 400 L400 470 L400 600 L265 735', ends: [[230, 750, '↙ Bang Wa']] },
    blue: { name: 'MRT Blue', color: C.blue, st: [
      ['bangsue', 'Bang Sue', 150, 70, 'b'], ['kamphaeng', 'Kamphaeng Phet', 230, 70, 'b'], ['chatuchak', 'Chatuchak Park', 375, 70, 'b'], ['phahon', 'Phahon Yothin', 465, 70, 'b'],
      ['latphrao', 'Lat Phrao', 550, 70, 'b'], ['ratchada', 'Ratchadaphisek', 620, 120, 'r'], ['sutthisan', 'Sutthisan', 620, 160, 'r'], ['huaikhwang', 'Huai Khwang', 620, 200, 'r'],
      ['tcc', 'Thailand Cultural Centre', 620, 240, 'r'], ['rama9', 'Phra Ram 9', 620, 285, 'r'], ['phetchaburi', 'Phetchaburi', 620, 340, 'tl'], ['sukhumvit', 'Sukhumvit', 620, 400, 'bl'],
      ['qsncc', 'Queen Sirikit (QSNCC)', 620, 465, 'r'], ['khlongtoei', 'Khlong Toei', 620, 525, 'r'], ['lumphini', 'Lumphini', 520, 560, 'b'],
      ['silom', 'Si Lom', 400, 560, 'bl'], ['samyan', 'Sam Yan', 300, 560, 'b'], ['hualamphong', 'Hua Lamphong', 200, 560, 'b']
    ], path: 'M110 70 L580 70 L620 110 L620 525 L585 560 L150 560', ends: [[90, 62, '← Tha Phra'], [120, 548, '← Wat Mangkon']] },
    arl: { name: 'Airport Rail Link', color: C.arl, st: [
      ['arlphayathai', 'Phaya Thai', 345, 285, 'r'], ['ratchaprarop', 'Ratchaprarop', 470, 340, 'tr'], ['makkasan', 'Makkasan', 650, 340, 'tr'], ['ramkhamhaeng', 'Ramkhamhaeng', 720, 340, 'tr'],
      ['huamak', 'Hua Mak', 790, 340, 'tr'], ['banthapchang', 'Ban Thap Chang', 860, 340, 'tr'], ['latkrabang', 'Lat Krabang', 930, 340, 'tr'], ['suvarnabhumi', 'Suvarnabhumi ✈', 1010, 340, 'tr']
    ], path: 'M330 275 L395 340 L1010 340' }
  };
  // Interchanges drawn as white pills joining the two dots.
  var LINKS = [['mochit', 'chatuchak'], ['phayathai', 'arlphayathai'], ['asok', 'sukhumvit'], ['phetchaburi', 'makkasan'], ['saladaeng', 'silom']];
  var PLACES = [
    { x: 705, y: 500, t: 'Holiday Inn · Sukhumvit 22', s: 'Khách sạn', c: '#c2410c' },
    { x: 420, y: 445, t: 'Big C CentralWorld', s: 'Mua sắm', c: '#be185d' },
    { x: 600, y: 470, t: 'Terminal 21', s: 'Ăn tối', c: '#7c3aed', side: 'l' },
    { x: 745, y: 440, t: 'O’Shea’s · Soi 33/1', s: 'Reception', c: '#0e7490' }
  ];
  var ROUTES = {
    bigc: { label: 'Khách sạn → Big C CentralWorld (BTS 4 trạm)', seq: ['phromphong', 'asok', 'nana', 'phloenchit', 'chitlom'], color: C.suk },
    airport: { label: 'Khách sạn ↔ Sân bay: MRT QSNCC → Phetchaburi, đổi sang Airport Rail Link ở Makkasan', seq: ['qsncc', 'sukhumvit', 'phetchaburi', '|', 'makkasan', 'ramkhamhaeng', 'huamak', 'banthapchang', 'latkrabang', 'suvarnabhumi'], color: '#e11d48' },
    t21: { label: 'Khách sạn → Terminal 21 (BTS 1 trạm)', seq: ['phromphong', 'asok'], color: C.suk }
  };

  var byId = {};
  Object.keys(LINES).forEach(function (k) { LINES[k].st.forEach(function (s) { byId[s[0]] = { x: s[2], y: s[3], line: k, name: s[1] }; }); });
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function label(s, hot) {
    var x = s[2], y = s[3], side = s[4], w = hot ? 700 : 500, fill = hot ? '#0b1440' : '#3b4266', fs = hot ? 13.5 : 12;
    var common = ' font-family="Barlow, Arial, sans-serif" font-size="' + fs + '" font-weight="' + w + '" fill="' + fill + '" paint-order="stroke" stroke="#fbfcff" stroke-width="3.5" stroke-linejoin="round"';
    if (side === 'tr') return '<text x="' + (x + 4) + '" y="' + (y - 12) + '" transform="rotate(-38 ' + (x + 4) + ' ' + (y - 12) + ')"' + common + '>' + esc(s[1]) + '</text>';
    if (side === 'tl') return '<text x="' + (x - 10) + '" y="' + (y - 10) + '" text-anchor="end"' + common + '>' + esc(s[1]) + '</text>';
    if (side === 'r') return '<text x="' + (x + 12) + '" y="' + (y + 4) + '"' + common + '>' + esc(s[1]) + '</text>';
    if (side === 'l') return '<text x="' + (x - 12) + '" y="' + (y + 4) + '" text-anchor="end"' + common + '>' + esc(s[1]) + '</text>';
    if (side === 'bl') return '<text x="' + (x - 10) + '" y="' + (y + 22) + '" text-anchor="end"' + common + '>' + esc(s[1]) + '</text>';
    return '<text x="' + x + '" y="' + (y + 24) + '" text-anchor="middle"' + common + '>' + esc(s[1]) + '</text>';
  }

  function svg(routeKey) {
    var R = ROUTES[routeKey], hot = {};
    if (R) R.seq.forEach(function (id) { hot[id] = 1; });
    var o = ['<svg class="railsvg" viewBox="40 0 1060 770" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Sơ đồ BTS, MRT và Airport Rail Link Bangkok' + (R ? '. Tuyến: ' + esc(R.label) : '') + '">',
      '<rect x="40" y="0" width="1060" height="770" fill="#fbfcff"/>',
      '<path d="M40 610 C 120 600 170 650 200 700 S 250 760 300 770" fill="none" stroke="#cfe6f7" stroke-width="22" stroke-linecap="round"/>',
      '<text x="70" y="660" font-family="Barlow, Arial" font-size="12" fill="#7aa7c9" font-style="italic">Sông Chao Phraya</text>'];
    Object.keys(LINES).forEach(function (k) {
      var L = LINES[k];
      o.push('<path d="' + L.path + '" fill="none" stroke="' + L.color + '" stroke-width="' + (R ? 6 : 8) + '" stroke-linecap="round" stroke-linejoin="round" opacity="' + (R ? 0.35 : 1) + '"/>');
      (L.ends || []).forEach(function (e) { o.push('<text x="' + e[0] + '" y="' + e[1] + '" font-family="Barlow, Arial" font-size="12" font-weight="600" fill="' + L.color + '" text-anchor="middle">' + e[2] + '</text>'); });
    });
    if (R) {
      var pts = [], segs = [];
      R.seq.forEach(function (id) { if (id === '|') { segs.push(pts); pts = []; } else pts.push(byId[id]); });
      segs.push(pts);
      segs.forEach(function (sg) { o.push('<polyline points="' + sg.map(function (p) { return p.x + ',' + p.y; }).join(' ') + '" fill="none" stroke="' + R.color + '" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>'); });
      if (segs.length > 1) { var a = segs[0][segs[0].length - 1], b = segs[1][0]; o.push('<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" stroke="' + R.color + '" stroke-width="5" stroke-dasharray="4 4"/>'); }
    }
    LINKS.forEach(function (l) { var a = byId[l[0]], b = byId[l[1]]; o.push('<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" stroke="#141b3d" stroke-width="13" stroke-linecap="round"/><line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" stroke="#fff" stroke-width="8" stroke-linecap="round"/>'); });
    Object.keys(LINES).forEach(function (k) {
      LINES[k].st.forEach(function (s) {
        var h = hot[s[0]];
        o.push('<circle cx="' + s[2] + '" cy="' + s[3] + '" r="' + (h ? 7.5 : 5.5) + '" fill="#fff" stroke="' + (h ? '#141b3d' : LINES[k].color) + '" stroke-width="' + (h ? 3.5 : 3) + '"><title>' + esc(s[1] + ' · ' + LINES[k].name) + '</title></circle>');
        o.push(label(s, h));
      });
    });
    PLACES.forEach(function (p) {
      var L = p.side === 'l', tx = L ? p.x - 14 : p.x + 14, an = L ? ' text-anchor="end"' : '';
      o.push('<g><path d="M' + p.x + ' ' + (p.y + 14) + ' l-9 -14 a10 10 0 1 1 18 0 z" fill="' + p.c + '" stroke="#fff" stroke-width="2"/><circle cx="' + p.x + '" cy="' + (p.y - 3) + '" r="3.5" fill="#fff"/>' +
        '<text x="' + tx + '" y="' + (p.y - 6) + '"' + an + ' font-family="Be Vietnam Pro, Arial" font-size="12.5" font-weight="700" fill="' + p.c + '" paint-order="stroke" stroke="#fbfcff" stroke-width="4">' + esc(p.t) + '</text>' +
        '<text x="' + tx + '" y="' + (p.y + 9) + '"' + an + ' font-family="Barlow, Arial" font-size="11.5" fill="#646d8f" paint-order="stroke" stroke="#fbfcff" stroke-width="4">' + esc(p.s) + '</text></g>');
    });
    // Legend
    var lg = [['BTS Sukhumvit', C.suk], ['BTS Silom', C.sil], ['MRT Blue', C.blue], ['Airport Rail Link', C.arl]];
    o.push('<g transform="translate(800 28)"><rect x="0" y="0" width="230" height="' + (R ? 128 : 112) + '" rx="10" fill="#fff" stroke="#e2e6f2"/>');
    lg.forEach(function (l, i) { o.push('<line x1="14" y1="' + (20 + i * 20) + '" x2="44" y2="' + (20 + i * 20) + '" stroke="' + l[1] + '" stroke-width="6" stroke-linecap="round"/><text x="54" y="' + (24 + i * 20) + '" font-family="Barlow, Arial" font-size="12.5" fill="#141b3d">' + l[0] + '</text>'); });
    o.push('<line x1="14" y1="100" x2="44" y2="100" stroke="#141b3d" stroke-width="9" stroke-linecap="round"/><line x1="14" y1="100" x2="44" y2="100" stroke="#fff" stroke-width="5" stroke-linecap="round"/><text x="54" y="104" font-family="Barlow, Arial" font-size="12.5" fill="#141b3d">Ga đổi tuyến</text>');
    if (R) o.push('<line x1="14" y1="118" x2="44" y2="118" stroke="' + R.color + '" stroke-width="8" stroke-linecap="round"/><text x="54" y="122" font-family="Barlow, Arial" font-size="12.5" font-weight="700" fill="#141b3d">Tuyến đi của mình</text>');
    o.push('</g></svg>');
    return o.join('');
  }

  // Map viewer with zoom buttons (pinch-zoom also works because the wrapper scrolls).
  function viewer(routeKey) {
    var R = ROUTES[routeKey];
    var cx = 0.5, cy = 0.5;
    if (R) { var ps = R.seq.filter(function (i) { return i !== '|'; }).map(function (i) { return byId[i]; }); var xs = ps.map(function (q) { return q.x; }), ys = ps.map(function (q) { return q.y; });
      cx = ((Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2 - 40) / 1060; cy = (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2 / 770; }
    return '<div class="railmap" data-railmap data-cx="' + cx.toFixed(3) + '" data-cy="' + cy.toFixed(3) + '">' + (R ? '<p class="rm-route"><b>Tuyến:</b> ' + esc(R.label) + '</p>' : '') +
      '<div class="rm-tools"><button type="button" class="btn" data-rz="-1" aria-label="Thu nhỏ">−</button><button type="button" class="btn" data-rz="1" aria-label="Phóng to">+</button><span class="rm-hint">Kéo để di chuyển · bấm + để phóng to</span></div>' +
      '<div class="rm-scroll"><div class="rm-inner" style="width:100%">' + svg(routeKey) + '</div></div>' +
      '<p class="rm-note">Sơ đồ rút gọn các tuyến dùng trong chuyến đi (vẽ lại theo bản đồ chính thức, không theo tỉ lệ). Các tuyến Tím, Vàng, Hồng, Đỏ không vẽ.</p></div>';
  }
  function bindViewer(root) {
    root.querySelectorAll('[data-railmap]').forEach(function (m) {
      var z = 1, inner = m.querySelector('.rm-inner'), sc = m.querySelector('.rm-scroll');
      var fx = Number(m.getAttribute('data-cx')), fy = Number(m.getAttribute('data-cy'));
      function apply(keepCentre) {
        var px = keepCentre ? (sc.scrollLeft + sc.clientWidth / 2) / sc.scrollWidth : fx, py = keepCentre ? (sc.scrollTop + sc.clientHeight / 2) / sc.scrollHeight : fy;
        inner.style.width = Math.round(z * 100) + '%';
        requestAnimationFrame(function () { sc.scrollLeft = px * sc.scrollWidth - sc.clientWidth / 2; sc.scrollTop = py * sc.scrollHeight - sc.clientHeight / 2; });
      }
      if (window.innerWidth < 700) z = 1.8;
      apply(false);
      m.querySelectorAll('[data-rz]').forEach(function (b) {
        b.addEventListener('click', function () { z = Math.min(4, Math.max(1, z + Number(b.getAttribute('data-rz')) * 0.6)); apply(true); });
      });
    });
  }
  window.RailMap = { svg: svg, viewer: viewer, bind: bindViewer, routes: ROUTES };
})();
