/** Parameters that only follow people around. Without them the address still leads to the same page. */
const trackers: readonly (readonly [RegExp, string])[] = [
  [/^utm_/, "says which advert or newsletter you came from"],
  [/^(?:gclid|gclsrc|dclid|gbraid|wbraid)$/, "click number of Google Ads"],
  [/^(?:_ga|_gl)$/, "visitor number of Google Analytics"],
  [/^srsltid$/, "number of a Google search result"],
  [/^fbclid$/, "click number of Facebook"],
  [/^(?:igshid|igsh)$/, "who shared it on Instagram"],
  [/^si$/, "who shared it on YouTube or Spotify"],
  [/^msclkid$/, "click number of Microsoft Ads"],
  [/^(?:twclid|ref_src|ref_url)$/, "tells X where you clicked"],
  [/^ttclid$/, "click number of TikTok"],
  [/^(?:li_fat_id|trk|trkCampaign|trackingId|lipi)$/, "tells LinkedIn where you clicked"],
  [/^yclid$/, "click number of Yandex"],
  [/^epik$/, "click number of Pinterest"],
  [/^(?:mc_cid|mc_eid)$/, "Mailchimp: which newsletter, and which reader"],
  [/^(?:_hsenc|_hsmi|__hstc|__hssc|hsCtaTracking)$/, "HubSpot: which newsletter, and which reader"],
  [/^mkt_tok$/, "Marketo: which reader"],
  [/^(?:vero_id|vero_conv|oly_anon_id|oly_enc_id|wickedid|s_cid|cmpid)$/, "number of a campaign or a reader"],
  [/^(?:pk_|mtm_|piwik_|matomo_)/, "campaign number of Matomo"],
  [/^(?:spm|scm)$/, "tells Alibaba shops where you clicked"],
];

export const trackerNote = (name: string) => trackers.find(([pattern]) => pattern.test(name))?.[1] ?? null;
