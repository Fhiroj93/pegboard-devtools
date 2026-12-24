export const SPOTS_KEY = "pegboard-spots";

/**
 * Runs while the page is still loading, so that tools a visitor has moved never jump. The variables are
 * named after the first letter of the layout: --wx and --wy for wide, --mx for medium, --nx for narrow.
 */
export const spotsScript = `(function(){try{var o=JSON.parse(localStorage.getItem("${SPOTS_KEY}")||"{}");for(var l in o)for(var t in o[l]){var e=document.querySelector('[data-spot="'+t+'"]');if(e){e.style.setProperty("--"+l[0]+"x",o[l][t][0]);e.style.setProperty("--"+l[0]+"y",o[l][t][1])}}}catch(e){}})()`;
