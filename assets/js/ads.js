/* Gaming Mind Labs: ad places (two on most pages, one on the list pages, all kept well away from the Play button).
   To switch them on: in AdSense choose Ads > By ad unit > Display ads, make one responsive unit,
   and put the number after data-ad-slot between the quotes below. While it is empty, no space is left on the page. */
(() => {
  const SLOT = '';
  if (!/^\d+$/.test(SLOT)) return;
  const show = box => {
    box.hidden = false;
    const ad = document.createElement('ins');
    ad.className = 'adsbygoogle';
    for (const [k, v] of Object.entries({ adClient: 'ca-pub-2767992787744161', adSlot: SLOT, adFormat: 'auto', fullWidthResponsive: 'true' })) ad.dataset[k] = v;
    box.firstElementChild.append(ad);
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  };
  document.querySelectorAll('.ad').forEach(show);
})();
