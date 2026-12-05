/* Nova TV - Samsung kumanda tuşları */
var Keys = (function () {
  var MAP = {
    37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'enter', 29443: 'enter',
    10009: 'back', 8: 'back', 27: 'back', 461: 'back',
    415: 'play', 19: 'pause', 10252: 'playpause', 413: 'stop', 417: 'ff', 412: 'rw',
    10232: 'prev', 10233: 'next',
    427: 'chup', 428: 'chdown', 33: 'chup', 34: 'chdown',
    403: 'red', 404: 'green', 405: 'yellow', 406: 'blue',
    457: 'info', 458: 'guide', 10073: 'chlist', 10221: 'caption',
    65376: 'imedone', 65385: 'imecancel', 10182: 'exit',
    447: 'volup', 448: 'voldown', 449: 'mute'
  };
  for (var d = 0; d <= 9; d++) { MAP[48 + d] = String(d); MAP[96 + d] = String(d); }
  // PC'de test kolaylığı: renk tuşları için F1-F4, bilgi için I
  var DEV = { 112: 'red', 113: 'green', 114: 'yellow', 115: 'blue', 73: 'info', 32: 'playpause', 70: 'ff', 82: 'rw' };

  var WANT = ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'MediaFastForward', 'MediaRewind',
    'MediaTrackPrevious', 'MediaTrackNext', 'ChannelUp', 'ChannelDown', 'ColorF0Red', 'ColorF1Green',
    'ColorF2Yellow', 'ColorF3Blue', 'Info', 'Guide', 'ChannelList', 'Caption',
    '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

  function register() {
    if (!(window.tizen && tizen.tvinputdevice)) return;
    var sup = {};
    try { tizen.tvinputdevice.getSupportedKeys().forEach(function (k) { sup[k.name] = k.code; }); } catch (e) {}
    WANT.forEach(function (n) {
      try {
        tizen.tvinputdevice.registerKey(n);
        if (sup[n] && !MAP[sup[n]]) MAP[sup[n]] = n.replace(/^Media|^ColorF\d/, '').toLowerCase();
      } catch (e) {}
    });
  }

  function name(e) {
    var k = MAP[e.keyCode];
    if (!k && !isTizen() && !isAndroid()) k = DEV[e.keyCode];
    return k || null;
  }

  function isTizen() { return !!(window.tizen && tizen.tvinputdevice); }
  function isAndroid() { return !!window.NovaAndroid; }

  return { register: register, name: name, isTizen: isTizen, isAndroid: isAndroid };
})();
