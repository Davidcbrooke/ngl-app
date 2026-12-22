/**
 * NGL Training League videos: emails each video filmed in the Training League app to NGL.
 * Used by training-league/index.html (SEND_URL). Nothing is stored here: the video goes into one email and that's all.
 *
 * Set up once, signed in as admin@nationalgymnasticsleague.co.uk:
 *   1. script.google.com -> New project -> name it "NGL Training League videos" -> paste this file over the code -> Save.
 *   2. Choose testEmail -> Run -> allow access. A test email arrives at admin@.
 *   3. Deploy -> New deployment -> Web app. Execute as: Me. Who has access: Anyone. -> Deploy.
 *   4. Copy the web app address (ends in /exec) into SEND_URL in training-league/index.html.
 *
 * Anyone can call a web app, so: it only ever emails TO, only accepts a video with every detail filled in, and stops at PER_HOUR.
 */
var TO = 'admin@nationalgymnasticsleague.co.uk';
var MAX_BYTES = 18 * 1024 * 1024;   // Gmail's limit is 25 MB once the video is packed into the email
var PER_HOUR = 120;
var LIST = { gender: ['Boys', 'Girls'], age: ['6-8', '9-11', '12-14', '15+'], hrs: ['2-5', '6-10'] };

function doPost(e) {
  try { return out(receive(JSON.parse(e.postData.contents))); }
  catch (err) { console.error(err); return out({ ok: false, error: String(err.message || err) }); }
}
function doGet() { return out({ ok: true, name: 'NGL Training League videos' }); }
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function text(v, max, name) {
  v = String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);
  if (!v && name) throw new Error('Missing: ' + name);
  return v;
}

function receive(d) {
  var id = text(d.id, 60, 'id').replace(/[^\w-]/g, ''), type = text(d.type, 40, 'video type');
  if (!/^video\/(mp4|webm|quicktime|3gpp)$/.test(type)) throw new Error('Not a video');
  if (d.consent !== true) throw new Error('Parent consent not confirmed');
  Object.keys(LIST).forEach(function (k) { if (LIST[k].indexOf(d[k]) < 0) throw new Error('Check: ' + k); });
  var rows = [['Challenge', text(d.challenge, 60, 'challenge')], ['Gymnast', text(d.first, 30, 'name') + ' ' + text(d.init, 1, 'initial') + '.'],
    ['Club', text(d.club, 80, 'club')], ['League', d.gender], ['Age', d.age], ['Training hours', d.hrs + ' a week'],
    ['BG number', text(d.bg, 12).replace(/\D/g, '') || 'not given'], ['Coach\u2019s result', text(d.result, 20) || 'not given'],
    ['Coach', text(d.coach, 50, 'coach')], ['Parent consent', 'confirmed by the coach']];
  if (!d.video || d.video.length > MAX_BYTES * 1.38) throw new Error('The video is missing or too big');
  var bytes = Utilities.base64Decode(d.video);
  if (bytes.length > MAX_BYTES) throw new Error('The video is too big');

  var lock = LockService.getScriptLock(); lock.waitLock(60000);   // one at a time, so a retry can't send twice
  try {
    var cache = CacheService.getScriptCache();
    if (cache.get('sent-' + id)) return { ok: true, repeat: true };
    var hour = 'hour-' + Math.floor(Date.now() / 36e5), n = Number(cache.get(hour) || 0);
    if (n >= PER_HOUR) throw new Error('Too many videos at the moment. Try again in an hour.');
    var ext = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'video/3gpp': '3gp' }[type];
    var file = [rows[0][1], rows[1][1], rows[2][1]].join(' ').replace(/[^\w]+/g, '-').replace(/-$/, '') + '.' + ext;
    send(rows, [Utilities.newBlob(bytes, type, file)]);
    cache.put(hour, String(n + 1), 3700); cache.put('sent-' + id, '1', 21600);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

function send(rows, files) {
  var safe = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  MailApp.sendEmail({
    to: TO, name: 'NGL Training League app', attachments: files,
    subject: 'Training League: ' + rows[0][1] + ' \u00b7 ' + rows[1][1] + ' \u00b7 ' + rows[2][1],
    body: rows.map(function (r) { return r[0] + ': ' + r[1]; }).join('\n'),
    htmlBody: '<table cellpadding="6" style="font:15px Roboto,Arial,sans-serif;border-collapse:collapse">' + rows.map(function (r) {
      return '<tr><td style="color:#5f5b80;border-bottom:1px solid #e4e3ee">' + safe(r[0]) + '</td><td style="border-bottom:1px solid #e4e3ee"><b>' + safe(r[1]) + '</b></td></tr>'; }).join('') +
      '</table><p style="font:13px Roboto,Arial,sans-serif;color:#5f5b80">Check the video, then add the result in NGL Admin, Training League. Delete the video within 14 days of the result going in.</p>'
  });
}

function testEmail() { send([['Challenge', 'Test'], ['Gymnast', 'Test T.'], ['Club', 'NGL']], []); }
