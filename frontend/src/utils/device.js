/**
 * Rótulo curto do aparelho a partir do user-agent: "iPhone · Safari",
 * "Android · Chrome", "Computador Windows · Edge". Só isso é gravado nas
 * aberturas da central de pagamentos — nunca o user-agent inteiro.
 * Navegador embutido de app (Instagram, Facebook) aparece pelo nome do app.
 */
export function deviceLabel(ua = typeof navigator !== 'undefined' ? navigator.userAgent : '') {
  const has = (re) => re.test(ua);

  // iPadOS 13+ se apresenta como Mac — o toque denuncia.
  const ipadAsMac = has(/Macintosh/) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1;
  let device;
  if (has(/iPhone/)) device = 'iPhone';
  else if (has(/iPad/) || ipadAsMac) device = 'iPad';
  else if (has(/Android/)) device = has(/Mobile/) ? 'Android' : 'Tablet Android';
  else if (has(/CrOS/)) device = 'Chromebook';
  else if (has(/Windows/)) device = 'Computador Windows';
  else if (has(/Macintosh|Mac OS X/)) device = 'Mac';
  else if (has(/Linux/)) device = 'Computador Linux';
  else device = 'Aparelho';

  let browser;
  if (has(/Instagram/)) browser = 'Instagram';
  else if (has(/FBAN|FBAV|FB_IAB/)) browser = 'Facebook';
  else if (has(/WhatsApp/)) browser = 'WhatsApp';
  else if (has(/EdgA?\/|EdgiOS/)) browser = 'Edge';
  else if (has(/OPR\/|Opera/)) browser = 'Opera';
  else if (has(/SamsungBrowser/)) browser = 'Samsung Internet';
  else if (has(/Firefox|FxiOS/)) browser = 'Firefox';
  else if (has(/CriOS|Chrome\//)) browser = 'Chrome';
  else if (has(/Safari\//)) browser = 'Safari';

  return browser ? `${device} · ${browser}` : device;
}

/** Celular/tablet × computador — escolhe o ícone na lista do credor. */
export function isMobileLabel(label) {
  return /iPhone|iPad|Android|Tablet/.test(label || '');
}
