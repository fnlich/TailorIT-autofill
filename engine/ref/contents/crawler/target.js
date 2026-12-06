var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getTargetName", () => getTargetName);
var _route = require("~contents/sites/walton/route"),
  _route2 = require("~contents/sites/taxcreditco/route"),
  _route3 = require("~contents/sites/adp-taxcredits/route"),
  _route4 = require("~contents/sites/jobcredits/route"),
  _avaturePortal = require("~core/avature-portal"),
  _greenhouseCustom = require("~core/greenhouse-custom"),
  _paycorRoute = require("~core/paycor-route"),
  _icimsBranded = require("~core/icims-branded"),
  _matchPatterns = require("@webext-core/match-patterns"),
  _route5 = require("~contents/sites/eightfold/careerhub/route"),
  _supportedSites = require("~core/supported-sites"),
  _utils = require("~core/utils");
let ORACLECLOUD_SITE = _supportedSites.SITE_REGISTRY.oraclecloud,
  ORACLECLOUD_MATCH_PATTERNS = ORACLECLOUD_SITE.patterns.map(pattern => new _matchPatterns.MatchPattern(pattern)),
  ORACLECLOUD_PATH_REGEX = new RegExp(ORACLECLOUD_SITE.pathRegex),
  HIRINGTHING_DOMAINS = [
    "hiringthing.com", "oasisrecruit.com", "elevate-ats.com", "prismhr-hire.com", "gnahiring.com",
    "rippling-ats.com"
  ];
function getTargetName() {
  let url = new URL(window.location.href),
    hostname = url.hostname,
    isJobDetailPath = /^\/job\/\d+\//.test(url.pathname);
  if ((0, _route.isWaltonQuestionnaire)(url.href)) return "walton";
  if ((0, _route2.isTaxCreditCoUrl)(url.href)) return "taxcreditco";
  if ((0, _route3.isAdpTaxCreditsUrl)(url.href)) return "adpTaxCredits";
  if ((0, _route4.isJobCreditsQuestionnaire)(url.href)) return "jobcredits";
  if ((0, _greenhouseCustom.resolveGreenhouseCustomSource)(url.href)) return "greenhousecustom";
  if ((0, _paycorRoute.isPaycorJobUrl)(url)) return "paycor";
  if ((0, _utils.isDomainMatch)(hostname, "hubspot.com")) return "hubspot";
  if ((0, _utils.isDomainMatch)(hostname, "x.company")) return "xcompany";
  if ((0, _utils.isDomainMatch)(hostname, "careers.walmart.com")) return "walmart";
  if ((0, _utils.isDomainMatch)(hostname, "greenhouse.io")) return "greenhouse";
  if ((0, _utils.isDomainMatch)(hostname, "myworkdayjobs.com")
    || (0, _utils.isDomainMatch)(hostname, "myworkdayjobs-impl.com")
    || (0, _utils.isDomainMatch)(hostname, "myworkdaysite.com")
    || (0, _utils.isDomainMatch)(hostname, "myworkday.com"))
    return "myworkday";
  else if ((0, _utils.isDomainMatch)(hostname, "lever.co")) return "lever";
  else if ((0, _utils.isDomainMatch)(hostname, "careers.kula.ai")) return "kula";
  else if ((0, _utils.isDomainMatch)(hostname, "ashbyhq.com") || url.searchParams.get("ashby_jid")) return "ashbyhq";
  else if ((0, _utils.isDomainMatch)(hostname, "jobvite.com") || url.searchParams.get("jobviteiframe"))
    return "jobvite";
  else if ((0, _utils.isDomainMatch)(hostname, "icims.com")
    || "undefined" != typeof document && (0, _icimsBranded.readIcimsBrandedJob)(document, url.href))
    return "icims";
  else if ((0, _utils.isDomainMatch)(hostname, "breezy.hr")) return "breezy";
  else if ((0, _utils.isDomainMatch)(hostname, "jobs.bswhealth.com")
    || (0, _utils.isDomainMatch)(hostname, "careers.uvahealth.org")
    || (0, _utils.isDomainMatch)(hostname, "careers.dukehealth.org")
    || (0, _utils.isDomainMatch)(hostname, "www.jobs.abbott")
    || (0, _utils.isDomainMatch)(hostname, "careers.aspendental.com")
    || (0, _utils.isDomainMatch)(hostname, "cisco.com")
    || (0, _utils.isDomainMatch)(hostname, "careers.adobe.com")
    || (0, _utils.isDomainMatch)(hostname, "careers.fivebelow.com")
    || (0, _utils.isDomainMatch)(hostname, "careers.fourseasons.com")
    || (0, _utils.isDomainMatch)(hostname, "careers.kbr.com")
    || (0, _utils.isDomainMatch)(hostname, "jobs.kuehne-nagel.com")
    || (0, _utils.isDomainMatch)(hostname, "careers.mastercard.com")
    || (0, _utils.isDomainMatch)(hostname, "careers.mcafee.com")
    || (0, _utils.isDomainMatch)(hostname, "jobs-cee.pwc.com")
    || (0, _utils.isDomainMatch)(hostname, "careers.roche.com")
    || (0, _utils.isDomainMatch)(hostname, "www.vcacareers.com")
    || (0, _utils.isDomainMatch)(hostname, "careers.wasteconnections.com")
    || (0, _utils.isDomainOrEmbedded)(hostname, "phenompeople.com", "APPLY_form_renderer.js"))
    return "phenom";
  else if ((0, _utils.isDomainMatch)(hostname, "tesla.com")) return "tesla";
  else if ((0, _utils.isDomainMatch)(hostname, "dover.com")) return "dover";
  else if ((0, _utils.isDomainMatch)(hostname, "zohorecruit.com")
    || (0, _utils.isDomainMatch)(hostname, "zohorecruit.ca")
    || (0, _utils.isDomainMatch)(hostname, "zohorecruit.eu"))
    return (0, _utils.isDomainMatch)(hostname, "dealeralchemist.zohorecruit.com")
      || (0, _utils.isDomainMatch)(hostname, "dealeralchemist.zohorecruit.ca")
      ? "zohorecruitV2"
      : "zohorecruit";
  else if ((0, _utils.isDomainMatch)(hostname, "amazon.jobs") || (0, _utils.isDomainMatch)(hostname, "amazonuniversity.jobs"))
    return "amazon";
  else if ((0, _utils.isDomainMatch)(hostname, "workable.com")
    || (0, _utils.isDomainMatch)(hostname, "careers.arbor-education.com"))
    return "workable";
  else if ((0, _utils.isDomainMatch)(hostname, "jobs.gohire.io") || (0, _utils.isDomainMatch)(hostname, "app.gohire.io"))
    return "gohire";
  else if ((0, _utils.isDomainMatch)(hostname, "oraclecloud.com")
    || (0, _utils.isDomainMatch)(hostname, "careers.oracle.com")
    || (0, _utils.isDomainMatch)(hostname, "oraclegovcloud.com")
    || ORACLECLOUD_PATH_REGEX.test(url.pathname)
      && ORACLECLOUD_MATCH_PATTERNS.some(matchPattern => matchPattern.includes(url.href)))
    return console.info("[Autofill][Target] matched", { hostname: hostname, target: "oraclecloud" }),
      "oraclecloud";
  else if ((0, _utils.isDomainMatch)(hostname, "ultipro.com")
    || (0, _utils.isDomainMatch)(hostname, "ultipro.ca")
    || (0, _utils.isDomainMatch)(hostname, "rec.pro.ukg.net"))
    return "ultipro";
  else if ((0, _utils.isDomainMatch)(hostname, "bamboohr.com")) return "bamboohr";
  else if ((0, _utils.isDomainMatch)(hostname, "brassring.com")) return "brassring";
  else if ((0, _utils.isDomainMatch)(hostname, "workforcenow.adp.com")) return "adpWorkforceNow";
  else if ((0, _utils.isDomainMatch)(hostname, "myjobs.adp.com")) return "adpMyJobs";
  else if ((0, _utils.isDomainMatch)(hostname, "recruiting.adp.com")) return "adpRecruiting";
  else if (isJobDetailPath && HIRINGTHING_DOMAINS.some(domain => (0, _utils.isDomainMatch)(hostname, domain))) return "hiringthing";
  else if ((0, _utils.isDomainMatch)(hostname, "rippling.com") || (0, _utils.isDomainMatch)(hostname, "rippling-ats.com"))
    return "rippling";
  else if ((0, _utils.isDomainMatch)(hostname, "dayforcehcm.com")) return "dayforce";
  else if ((0, _utils.isDomainMatch)(hostname, "taleo.net")
    || (0, _utils.isDomainMatch)(hostname, "talentacquisition.3ds.com")
    || (0, _utils.isDomainMatch)(hostname, "burnsmcd.com"))
    return "taleo";
  else if ((0, _utils.isDomainMatch)(hostname, "jobs.bytedance.com")
    || (0, _utils.isDomainMatch)(hostname, "joinbytedance.com") && /^\/search\/\d+\/?$/.test(url.pathname))
    return "bytedance";
  else if ("https://careers.qualcomm.com" === url.origin && /^\/careers(?:\/|$)/.test(url.pathname))
    return "eightfold";
  else if ((0, _utils.isDomainMatch)(hostname, "eightfold.ai"))
    return "/careerhub" === url.pathname || url.pathname.startsWith("/careerhub/")
      ? "/careerhub/explore/jobs/apply" === url.pathname.replace(/\/+$/, "")
        ? url.searchParams.get("pid") ? "eightfold" : null
        : (0, _route5.isEightfoldCareerHubJobPath)(url.pathname) ? "eightfoldCareerHub" : null
      : "eightfold";
  else if ((0, _utils.isDomainOrEmbedded)(hostname, "eightfold.ai", "eightfold")) return "eightfold";
  else if ((0, _utils.isDomainMatch)(hostname, "applytojob.com")) return "jazzhr";
  else if ((0, _utils.isDomainMatch)(hostname, "freshteam.com")) return "freshteam";
  else if ((0, _utils.isDomainOrEmbedded)(
    hostname,
    "pinpointhq.com",
    _supportedSites.PINPOINTHQ_CAREERS_CDN
  ))
    return "pinpointhq";
  else if ((0, _utils.isDomainMatch)(hostname, "gem.com")) return "gem";
  else if ((0, _utils.isDomainOrEmbedded)(hostname, "recruitee.com", "recruitee")) return "recruitee";
  else if ((0, _utils.isDomainOrEmbedded)(hostname, "recruiterflow.com")) return "recruiterflow";
  else if ((0, _utils.isDomainMatch)(hostname, "smartrecruiters.com") || (0, _utils.isDomainMatch)(hostname, "smartr.me"))
    return "smartrecruiters";
  else if ((0, _utils.isDomainMatch)(hostname, "paycomonline.net") || (0, _utils.isDomainMatch)(hostname, "paycomonline.com"))
    return "paycomonline";
  else if ((0, _utils.isDomainMatch)(hostname, "lifeattiktok.com")
    || (0, _utils.isDomainMatch)(hostname, "careers.tiktok.com")
    || (0, _utils.isDomainMatch)(hostname, "tiktokusds.com"))
    return "tiktok";
  else if ((0, _utils.isDomainMatch)(hostname, "hire.trakstar.com")) return "trakstar";
  else if ((0, _utils.isDomainMatch)(hostname, "jobscore.com")) return "jobscore";
  else if ((0, _utils.isDomainMatch)(hostname, "paylocity.com")) return "paylocity";
  else if ((0, _utils.isDomainMatch)(hostname, "teamtailor.com")
    || (0, _utils.isDomainOrEmbedded)(hostname, "teamtailor.com", "teamtailor-cdn.com"))
    return "teamtailor";
  else if ((0, _utils.isDomainMatch)(hostname, "catsone.com")) return "catsone";
  else if ((0, _utils.isDomainMatch)(hostname, "careers.arcb.com")
    || (0, _utils.isDomainMatch)(hostname, "apply.deloitte.com")
    || (0, _utils.isDomainMatch)(hostname, "careers.cbre.com")
    || (0, _utils.isDomainMatch)(hostname, "careers.mantech.com")
    || (0, _utils.isDomainMatch)(hostname, "careers.ibm.com")
    || (0, _utils.isDomainMatch)(hostname, "careers.tql.com")
    || (0, _utils.isDomainOrEmbedded)(hostname, "avature.net", "avature")
    || "undefined" != typeof document && (0, _avaturePortal.readAvaturePortal)(document, url.href))
    return "avature";
  else if ((0, _utils.isDomainMatch)(hostname, "trinethire.com")) return "trinethire";
  else if ((0, _utils.isDomainMatch)(hostname, "metacareers.com")) return "metacareers";
  else if ((0, _utils.isDomainMatch)(hostname, "google.com")) return "google";
  else if ((0, _utils.isDomainMatch)(hostname, "jobs.gusto.com")) return "gusto";
  else if ((0, _utils.isDomainMatch)(hostname, "uber.com")) return "uber";
  else if ((0, _utils.isDomainMatch)(hostname, "www.okta.com")) return "okta";
  else if ((0, _utils.isDomainMatch)(hostname, "comeet.com") || (0, _utils.isDomainMatch)(hostname, "comeet.co")) return "comeet";
  else if ((0, _utils.isDomainMatch)(hostname, "www.ycombinator.com")) return "ycombinator";
  else if ((0, _utils.isDomainMatch)(hostname, "careers-page.com")) return "careerspage";
  else if ((0, _utils.isDomainMatch)(hostname, "careerplug.com")
    || (0, _utils.isDomainMatch)(hostname, "sfagentjobs.com")
    || (0, _utils.isDomainMatch)(hostname, "sfagentcareers.com")
    || (0, _utils.isDomainMatch)(hostname, "apscareerportal.com"))
    return "careerplug";
  else if ((0, _utils.isDomainMatch)(hostname, "careers.withwaymo.com")) return "careerswithwaymo";
  else if ((0, _utils.isDomainMatch)(hostname, "apple.com")) return "apple";
  else if ((0, _utils.isDomainMatch)(hostname, "polymer.co")) return "polymer";
  else if ((0, _utils.isDomainMatch)(hostname, "ripplehire.com")) return "ripplehire";
  else if ((0, _utils.isDomainMatch)(hostname, "personio.de") || (0, _utils.isDomainMatch)(hostname, "personio.com"))
    return "personio";
  else if ((0, _utils.isDomainMatch)(hostname, "successfactors.com")
    || (0, _utils.isDomainMatch)(hostname, "successfactors.eu")
    || (0, _utils.isDomainMatch)(hostname, "sapsf.com")
    || (0, _utils.isDomainMatch)(hostname, "sapsf.eu"))
    return "successfactors";
  else if ((0, _utils.isDomainMatch)(hostname, "clearcompany.com")
    || (0, _utils.isDomainMatch)(hostname, "hrmdirect.com") && "/employment/job-opening.php" === url.pathname)
    return "hrmdirect";
  else if ((0, _utils.isDomainMatch)(hostname, "intuit-quiz.app.intuit.com")) return "intuit";
  else if ((0, _utils.isDomainMatch)(hostname, "isolvedhire.com")) return "isolved";
  else if ((0, _utils.isDomainMatch)(hostname, "careers.jacobs.com")) return "jacobs";
  else if ((0, _utils.isDomainMatch)(hostname, "careers.toasttab.com")) return "careerstoasttab";
  else if ((0, _utils.isDomainMatch)(hostname, "jobdiva.com")) return "jobdiva";
  return url.searchParams.get("gh_src") || url.searchParams.get("gh_jid")
    ? "greenhouse"
    : (console.warn("[Autofill][Target] unmatched", {
      hostname: hostname,
      candidateExperience: url.pathname.includes("/CandidateExperience/"),
      reason: "no-site-target"
    }),
      null)
}
