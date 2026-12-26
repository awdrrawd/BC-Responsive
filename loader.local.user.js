// ==UserScript==
// @name         本地測試 - Responsive
// @namespace    https://github.com/awdrrawd/BC-Responsive
// @version      0.1.1
// @description  Load the local development build of Responsive_Liko
// @icon         https://raw.githubusercontent.com/awdrrawd/liko-tool-Image-storage/refs/heads/main/Images/LOGO_2.png
// @homepageURL  https://github.com/awdrrawd/BC-Responsive
// @supportURL   https://github.com/awdrrawd/BC-Responsive/issues
// @downloadURL  https://awdrrawd.github.io/BC-Responsive/loader.local.user.js
// @updateURL    https://awdrrawd.github.io/BC-Responsive/loader.local.user.js
// @match        https://*.bondageprojects.elementfx.com/R*/BondageClub/
// @match        https://*.bondage-europe.com/R*/BondageClub/
// @match        https://*.bondageeurope.com/R*/BondageClub/
// @match        https://*.bondage-asia.com/club/R*/
// @exclude      *://*/*changelog.html*
// @run-at       document-end
// @grant        none
// @noframes
// ==/UserScript==

(() => {
  'use strict';
  const root = (globalThis.Liko ??= {});
  if (root.Responsive_Liko || root.Responsive_LikoLoader?.status === 'loading') {
    console.info('[Responsive_Liko] Already loaded or loading; skipped duplicate loader.');
    return;
  }
  const url = new URL('http://127.0.0.1:5175/main.js');
  url.searchParams.set('t', String(Date.now()));
  const state = (root.Responsive_LikoLoader = { url: url.href, status: 'loading', error: null });
  const script = document.createElement('script');
  script.src = url.href;
  script.crossOrigin = 'anonymous';
  let timer;
  const fail = (reason) => {
    if (state.status !== 'loading') return;
    clearTimeout(timer);
    state.status = 'error';
    state.error = reason;
    script.remove();
    console.error('[Responsive_Liko] ' + reason, state.url);
  };
  script.onload = () => {
    if (state.status !== 'loading') return;
    clearTimeout(timer);
    if (!root.Responsive_Liko) return fail('Downloaded script did not initialize Responsive_Liko.');
    state.status = 'loaded';
    script.remove();
  };
  script.onerror = () =>
    fail('Local build could not be loaded. Start npm run dev and check browser local-network permissions.');
  timer = setTimeout(() => fail('Loading timed out after 20 seconds.'), 20000);
  (document.head || document.documentElement).appendChild(script);
})();
