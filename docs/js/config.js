/* Topfrag website settings. Change these, then push; GitHub Pages updates the live site. */
window.TOPFRAG_SITE = {
  // Address of the Topfrag stats server, which holds the stats.cc key so the key never reaches the browser.
  // Paste the address Cloudflare shows after the server is deployed, for example
  //   API_BASE: 'https://topfrag-api.yourname.workers.dev',
  // This is the only line to change. Never put an API key in this file: everyone can read it.
  // Empty: the site runs on made-up sample players, marked "Preview".
  API_BASE: 'https://topfrag-ap.vdksahur.workers.dev',
  // Path in front of every stats.cc-style route on the key server.
  API_PREFIX: '/siege/v2',
  // Where the "Get the app" buttons go.
  APP_URL: 'https://github.com/vdksahur-glitch/topfrag/releases/latest',
  REPO_URL: 'https://github.com/vdksahur-glitch/topfrag',
  // A player's page on stats.cc. {name} and {id} are filled in.
  STATSCC_PROFILE_URL: 'https://stats.cc/siege/{name}/{id}',
  STATSCC_HOME: 'https://stats.cc'
};
