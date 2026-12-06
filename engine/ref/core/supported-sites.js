var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "PINPOINTHQ_CAREERS_CDN", () => PINPOINTHQ_CAREERS_CDN),
  parcelHelpers.export(
    exports,
    "EIGHTFOLD_CAREERHUB_JOB_PATH_REGEX_SOURCE",
    () => EIGHTFOLD_CAREERHUB_JOB_PATH_REGEX_SOURCE
  ),
  parcelHelpers.export(
    exports,
    "isEightfoldCareerHubJobPath",
    () => isEightfoldCareerHubJobPath
  ),
  parcelHelpers.export(exports, "SUPPORT_DOMAINS", () => SUPPORT_DOMAINS),
  parcelHelpers.export(exports, "SUPPORT_PATTERNS", () => SUPPORT_PATTERNS),
  parcelHelpers.export(exports, "SUPPORT_HOSTS", () => SUPPORT_HOSTS),
  parcelHelpers.export(exports, "CONSTRAINED_SITE_RULES", () => CONSTRAINED_SITE_RULES),
  parcelHelpers.export(exports, "IFRAME_CHECK_PATTERN", () => IFRAME_CHECK_PATTERN),
  parcelHelpers.export(exports, "PAGE_SOURCE_ATS_LIST", () => PAGE_SOURCE_ATS_LIST),
  parcelHelpers.export(exports, "IFRAME_ONLY_DOMAINS", () => IFRAME_ONLY_DOMAINS),
  parcelHelpers.export(exports, "QUERY_PARAM_LIST", () => QUERY_PARAM_LIST),
  parcelHelpers.export(exports, "SITE_REGISTRY", () => SITE_REGISTRY);
var _ripplingRoute = require("./rippling-route"),
  _paycorRoute = require("./paycor-route"),
  _matchPatterns = require("@webext-core/match-patterns");
let PINPOINTHQ_CAREERS_CDN = "d2n5ied94mazop.cloudfront.net",
  EIGHTFOLD_CAREERHUB_JOB_PATH_REGEX_SOURCE = "^/careerhub/explore/jobs/(?!apply/?$)[^/?#]+/?$",
  EIGHTFOLD_CAREERHUB_JOB_PATH_REGEX = new RegExp(EIGHTFOLD_CAREERHUB_JOB_PATH_REGEX_SOURCE);
function isEightfoldCareerHubJobPath(pathname) {
  return EIGHTFOLD_CAREERHUB_JOB_PATH_REGEX.test(pathname)
}
let EIGHTFOLD_CAREERHUB_JOB_URL_REGEX_SOURCE = "^/careerhub/explore/jobs/(?!apply/?(?:[?#]|$))[^/?#]+/?(?:[?#].*)?$",
  EIGHTFOLD_CAREERHUB_APPLY_URL_REGEX_SOURCE = "^/careerhub/explore/jobs/apply/?\\?(?=[^#]*\\bpid=[^&#]+)[^#]*(?:#.*)?$",
  SITE_REGISTRY = {
    walton: {
      patterns: ["https://questionnaire.waltonmgt.com/*"],
      pathRegex: "^/mobile/questionnaire\\.php$"
    },
    taxcreditco: {
      patterns: ["https://surveyengine.taxcreditco.com/*"],
      pathRegex: "^/survey\\.aspx$"
    },
    adpTaxCredits: {
      patterns: ["https://tcs.adp.com/*"],
      pathRegex: "^/txcs-ui/(?:taxcredits|screening)/?$"
    },
    jobcredits: {
      patterns: ["https://www.jobcredits.com/*", "https://jobcredits.com/*"],
      pathRegex: "^/JobCredits/Questionnaire/[^/]+\\.aspx$"
    },
    paycor: {
      domains: [_paycorRoute.PAYCOR_HOST],
      iframeDomains: [_paycorRoute.PAYCOR_HOST],
      urlRegex: _paycorRoute.PAYCOR_JOB_URL_REGEX
    },
    greenhouse: {
      domains: ["greenhouse.io"],
      iframeDomains: ["greenhouse.io"],
      queryParams: ["gh_jid", "gh_src"],
      pathRegex: "^/(?:[^/]+/jobs/\\d+|embed/job_app)"
    },
    greenhousecustom: {
      patterns: ["https://www.kaseya.com/*"],
      pathRegex: "^/careers/jobs/id/\\d+/?$"
    },
    xcompany: { patterns: ["*://x.company/*"], pathRegex: "^/careers/[^/]+/?$" },
    walmart: {
      patterns: ["*://careers.walmart.com/*"],
      pathRegex: "^/(us/en/(home|jobs?/[^/]+|apply(?:/.*)?|application(?:/.*)?)|content/careers/us/en/.*)$"
    },
    workday: {
      domains: ["myworkdayjobs.com", "myworkdayjobs-impl.com", "myworkdaysite.com", "myworkday.com"]
    },
    kula: { domains: ["careers.kula.ai"], pathRegex: "^/[^/]+/[^/]+" },
    icims: {
      domains: ["icims.com"],
      iframeDomains: ["icims.com"],
      iframeOnly: true,
      pathRegex: "^/jobs/\\d+(?:/|$)"
    },
    dover: { domains: ["dover.com"] },
    adobe: { domains: ["careers.adobe.com"], pathRegex: "^/[^/]+/[^/]+/apply" },
    zohorecruit: {
      domains: ["zohorecruit.com", "zohorecruit.ca", "zohorecruit.eu"],
      iframeDomains: ["zohorecruit.com", "zohorecruit.ca", "zohorecruit.eu"],
      pathRegex: "^/jobs/Careers/.+"
    },
    gem: { domains: ["jobs.gem.com"], pathRegex: "^/[\\w-]+/[\\w-]+/?$" },
    gusto: {
      domains: ["jobs.gusto.com"],
      pathRegex: "^/postings/[^/]+(?:/applicants/new(?:/.*)?)?/?$"
    },
    hiringthing: {
      domains: [
        "hiringthing.com", "oasisrecruit.com", "elevate-ats.com", "prismhr-hire.com", "gnahiring.com",
        "rippling-ats.com"
      ],
      pathRegex: "^/job/\\d+/"
    },
    hubspot: { patterns: ["*://www.hubspot.com/careers/jobs/*"] },
    paycomonline: {
      domains: ["paycomonline.com", "paycomonline.net"],
      urlRegex: "^/v4/ats/web\\.php/portal/[^/]+/(?:applications(?:[/?#].*)?|jobs/[^/?#]+(?:[?#].*)?)"
    },
    teamtailor: {
      domains: ["teamtailor.com", "careers.blueorange.digital", "careers.totalperform.com"],
      pageSourceKeyword: "teamtailor-cdn.com",
      pageSourceDomain: "teamtailor.com",
      pathRegex: "^/jobs/.+"
    },
    catsone: {
      domains: ["catsone.com"],
      pathRegex: "^/careers/[^/]+/jobs/[^/]+(?:/apply)?/?$"
    },
    metacareers: {
      domains: ["metacareers.com"],
      pathRegex: "^/profile/(create_application|job_details)/[^/]+"
    },
    ycombinator: { domains: ["www.ycombinator.com"] },
    ripplehire: { domains: ["ripplehire.com"] },
    personio: {
      domains: ["personio.de", "personio.com"],
      pathRegex: "^/job/[^/?#]+(?:/apply)?/?$"
    },
    careerspage: { domains: ["careers-page.com"] },
    careerplug: {
      domains: ["careerplug.com", "sfagentjobs.com", "sfagentcareers.com", "apscareerportal.com"],
      pathRegex: "^/(?:jobs/\\d+/apps(?:/new)?|apps/\\d+/forms/new)/?$"
    },
    careerswithwaymo: {
      patterns: ["*://careers.withwaymo.com/jobs/*"],
      pathRegex: "^/jobs/(?!search(?:/|$))[^/]+"
    },
    successfactors: {
      domains: ["successfactors.eu", "successfactors.com", "sapsf.com", "sapsf.eu"]
    },
    clearcompany: {
      domains: ["clearcompany.com"],
      patterns: ["*://*.hrmdirect.com/employment/job-opening.php*"]
    },
    ashby: {
      patterns: ["*://*.ashbyhq.com/*/*"],
      iframeDomains: ["jobs.ashbyhq.com", "ashby_jid"],
      queryParams: ["ashby_jid"],
      pathRegex: "^/[^/]+/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"
    },
    isolved: {
      domains: ["isolvedhire.com"],
      pathRegex: "^/(?:apply/|jobs/|iframe/mobile/|account/)"
    },
    jobdiva: { patterns: ["*://*.jobdiva.com/portal/*"] },
    intuit: {
      domains: ["intuit-quiz.app.intuit.com"],
      patterns: ["*://jobs.intuit.com/job/*", "*://intuit.avature.net/*/externalCareers/JobApplication*"],
      iframeDomains: ["intuit-quiz.app.intuit.com"]
    },
    jacobs: {
      patterns: ["*://careers.jacobs.com/en_US/careers/*"],
      pathRegex: "^/en_US/careers/(JobDetail|ApplicationMethods|Register|ApplicationForm|ApplicationReview)(?:/|$)"
    },
    smartrecruiters: {
      domains: ["smartr.me"],
      patterns: ["*://jobs.smartrecruiters.com/oneclick-ui/company/*", "*://jobs.smartrecruiters.com/*/*"]
    },
    phenom: {
      pageSourceKeyword: "APPLY_form_renderer.js",
      pageSourceDomain: "phenompeople.com",
      patterns: [
        "*://jobs.bswhealth.com/*/apply*", "*://careers.uvahealth.org/*/apply*",
        "*://careers.dukehealth.org/*/apply*", "*://www.jobs.abbott/*/apply*",
        "*://careers.aspendental.com/*/apply*", "*://careers.fivebelow.com/*/apply*",
        "*://careers.fourseasons.com/*/apply*", "*://careers.kbr.com/*/apply*",
        "*://jobs.kuehne-nagel.com/*/apply*", "*://careers.mastercard.com/*/apply*",
        "*://careers.mcafee.com/*/apply*", "*://jobs-cee.pwc.com/*/apply*",
        "*://careers.roche.com/*/apply*", "*://www.vcacareers.com/*/apply*",
        "*://careers.wasteconnections.com/*/apply*"
      ]
    },
    cisco: { patterns: ["*://careers.cisco.com/*/apply*"] },
    tesla: {
      patterns: ["*://*.jobs.tesla.com/*", "*://*.tesla.com/careers/*"],
      pathRegex: "/apply"
    },
    amazon: { patterns: ["*://*.amazon.jobs/*"], pathRegex: "/jobs/[\\w-]+/apply" },
    amazonuniversity: { patterns: ["*://*.amazonuniversity.jobs/profile*"] },
    uber: {
      domains: ["uber.com"],
      pathRegex: "^/(?:(?:(?:[^/]+/){1,2})?careers/(?:apply(?:/|$)|list/[^/?#]+)|(?:[^/]+/)?jobs/[^/?#]+/?$)"
    },
    tiktok: {
      patterns: [
        "*://*.lifeattiktok.com/resume*", "https://lifeattiktok.com/login*",
        "https://www.lifeattiktok.com/login*", "https://lifeattiktok.com/create-account*",
        "https://www.lifeattiktok.com/create-account*", "https://careers.tiktok.com/login*",
        "https://www.careers.tiktok.com/login*", "https://careers.tiktok.com/create-account*",
        "https://www.careers.tiktok.com/create-account*", "*://lifeattiktok.com/search/*",
        "*://www.lifeattiktok.com/search/*", "*://careers.tiktok.com/resume/*",
        "*://*.tiktokusds.com/*/resume*", "*://*.tiktokusds.com/*/position/*/detail*"
      ]
    },
    bytedance: {
      patterns: [
        "*://*.jobs.bytedance.com/en/resume*", "https://jobs.bytedance.com/en/login*",
        "*://jobs.bytedance.com/*/*/*/detail*", "*://jobs.bytedance.com/*/*/*/apply*",
        "*://jobs.bytedance.com/*/*/applied*", "*://joinbytedance.com/search/*"
      ]
    },
    google: {
      patterns: ["*://google.com/about/careers/*", "*://*.google.com/about/careers/*"],
      pathRegex: "^/about/careers/applications(?:/(?:u/\\d+/)?apply(?:/|$)|/jobs/results/[^/?#]+)",
      urlRegex: "^/about/careers/applications/jobs/results(?:\\?[^#]*)?#.*[?&#]jid=[^&#]+"
    },
    lever: {
      patterns: ["*://jobs.lever.co/*/*", "*://jobs.eu.lever.co/*/*"],
      iframeDomains: ["lever.co"],
      queryParams: ["LeverAppId"],
      pathRegex: "^/[^/]+/[^/]+(?:/apply)?/?$"
    },
    jobvite: {
      patterns: ["*://jobs.jobvite.com/*/job/*", "*://jobs.jobvite.com/*/apply*"],
      iframeDomains: ["jobs.jobvite.com"],
      queryParams: ["jobviteiframe"]
    },
    breezy: { patterns: ["*://*.breezy.hr/p/*", "*://*.breezy.hr/*/apply*"] },
    workable: {
      domains: ["careers.arbor-education.com"],
      patterns: ["*://apply.workable.com/*", "*://jobs.workable.com/*"],
      iframeDomains: ["workable.com"],
      queryParams: ["selectedJobId"],
      pathRegex: "^/(?:[^/]+/j/[^/]+(?:/apply)?/?$|(?:[a-z]{2}/)?(?:view|company)/[\\w-]+)"
    },
    gohire: {
      patterns: ["*://jobs.gohire.io/*/*"],
      iframeDomains: ["app.gohire.io/widget/"],
      pathRegex: "^/[^/]+/.+-\\d+/?$"
    },
    bamboohr: {
      patterns: ["*://*.bamboohr.com/jobs*", "*://*.bamboohr.com/careers*"],
      iframeDomains: ["bamboohr.com"],
      pathRegex: "^/(?:jobs|careers/[\\w-]*\\d)"
    },
    brassring: {
      patterns: ["*://*.brassring.com/TGnewUI/*"],
      iframeDomains: ["brassring.com"],
      urlRegex: "#(?:Applypage|jobDetails=)"
    },
    adp: {
      domains: ["workforcenow.adp.com"],
      patterns: [
        "*://recruiting.adp.com/srccar/public/*", "*://myjobs.adp.com/*/cx", "*://myjobs.adp.com/*/cx?*",
        "*://myjobs.adp.com/*/cx/*"
      ]
    },
    adpMyJobsLogin: {
      patterns: ["*://myjobs.adp.com/*"],
      urlRegex: "^(?:/[^/?#]+/cx(?:/[^?#]*)?(?:\\?[^#]*)?(?:#.*)?|/[^/?#]+/?(?:\\?[^#]*)?#view=login(?:&[^#]*)?)$"
    },
    oraclecloud: {
      patterns: [
        "*://*.oraclecloud.com/*/CandidateExperience/*/sites/*/job/*",
        "*://*.oraclecloud.com/*/CandidateExperience/*/sites/*/*/preview/*",
        "*://*/*/CandidateExperience/*/sites/*/job/*", "*://*/*/CandidateExperience/*/sites/*/*/preview/*",
        "*://*/*/sites/*/jobs/preview/*/apply/*", "*://*/*/sites/*/jobs/preview/*/easy-apply*"
      ],
      pathRegex: "(?:/CandidateExperience/.*/sites/[^/]+/job/[^/]+(?:/apply(?:/.*)?)?/?$|/apply|(?:/CandidateExperience/[^/]+/sites/[^/]+/(?:job|jobs/preview)/[^/]+|/[^/]+/sites/[^/]+/jobs/preview/[^/]+)/easy-apply(?:/.*)?/?$)"
    },
    ultipro: {
      patterns: [
        "*://*.ultipro.com/*/JobBoard/*/OpportunityDetail*",
        "*://*.ultipro.com/*/JobBoard/*/OpportunityApply*",
        "*://*.ultipro.com/*/JobBoard/*/Account/Register*",
        "*://*.ultipro.ca/*/JobBoard/*/OpportunityDetail*",
        "*://*.ultipro.ca/*/JobBoard/*/OpportunityApply*",
        "*://*.ultipro.ca/*/JobBoard/*/Account/Register*",
        "*://*.rec.pro.ukg.net/*/JobBoard/*/OpportunityDetail*",
        "*://*.rec.pro.ukg.net/*/JobBoard/*/OpportunityApply*",
        "*://*.rec.pro.ukg.net/*/JobBoard/*/Account/Register*"
      ]
    },
    rippling: {
      patterns: ["*://*.rippling-ats.com/job/*/apply*", "*://*.rippling-ats.com/jobs/eop_survey/*"],
      iframeDomains: ["ats.rippling.com"]
    },
    ripplingHosted: {
      patterns: ["*://ats.rippling.com/*/jobs/*"],
      pathRegex: _ripplingRoute.RIPPLING_HOSTED_JOB_PATH_REGEX
    },
    dayforce: {
      domains: ["jobs.dayforcehcm.com"],
      pathRegex: "^/(?:[^/]+/)+jobs/[^/]+(?:/apply(?:/.*)?)?/?$"
    },
    dayforceIdentity: {
      patterns: ["https://dfid.dayforcehcm.com/globalidentity/account/*"],
      pathRegex: "^/globalidentity/account/(?:register|login)/?$"
    },
    taleo: {
      patterns: [
        "*://*.taleo.net/*/application.jss*", "*://*.taleo.net/*/flow.jsf*", "*://*.taleo.net/*/jobapply*",
        "*://*.taleo.net/*/ats/careers/*", "*://*.taleo.net/careersection/*/jobdetail.ftl*",
        "*://*.taleo.net/*/htmlResourceViewer.jss*", "*://*.burnsmcd.com/apply*",
        "*://*.burnsmcd.com/careersection/application.jss*", "*://*.burnsmcd.com/careersection/flow.jsf*",
        "*://*.burnsmcd.com/careersection/jobapply*",
        "*://*.burnsmcd.com/careersection/htmlResourceViewer.jss*",
        "*://talentacquisition.3ds.com/*/application.jss*", "*://talentacquisition.3ds.com/*/flow.jsf*",
        "*://talentacquisition.3ds.com/*/jobapply*", "*://talentacquisition.3ds.com/*/ats/careers/*",
        "*://talentacquisition.3ds.com/*/htmlResourceViewer.jss*"
      ]
    },
    eightfold: {
      patterns: [
        "*://*.eightfold.ai/careers*", "*://*.eightfold.ai/careerhub/*",
        "https://careers.qualcomm.com/careers*"
      ],
      iframeDomains: ["eightfold.ai"],
      pageSourceKeyword: "eightfold",
      pageSourceDomain: "eightfold.ai",
      constrainPageSource: true,
      urlRegex: `(?:${EIGHTFOLD_CAREERHUB_JOB_URL_REGEX_SOURCE}|${EIGHTFOLD_CAREERHUB_APPLY_URL_REGEX_SOURCE}|^/careers(?:/(?:job/[^/?#]+(?:/apply)?(?:[/?#]|$)|apply(?:[/?#]|$))|\\?(?=(?:pid=[^&#]+|[^#]*&pid=[^&#]+))[^#]*(?:#.*)?$))`
    },
    jazzhr: { patterns: ["*://*.applytojob.com/apply/*"] },
    trakstar: {
      patterns: ["*://*.hire.trakstar.com/jobs/*"],
      pathRegex: "^/jobs/[^/]+/?$"
    },
    freshteam: { patterns: ["*://*.freshteam.com/jobs/*"] },
    pinpointhq: {
      patterns: ["*://*.pinpointhq.com/*/postings/*", "*://*.pinpointhq.com/postings/*"],
      pageSourceKeyword: PINPOINTHQ_CAREERS_CDN,
      pageSourceDomain: "pinpointhq.com"
    },
    recruitee: {
      patterns: ["*://*.recruitee.com/*/*"],
      pageSourceKeyword: "recruitee",
      pageSourceDomain: "recruitee.com"
    },
    trinethire: { patterns: ["*://app.trinethire.com/companies/*/jobs/*"] },
    jobscore: {
      patterns: ["*://careers.jobscore.com/apply_flow/*", "*://careers.jobscore.com/careers/*/jobs/*"],
      iframeDomains: ["jobscore.com"]
    },
    paylocity: {
      patterns: ["*://*.paylocity.com/recruiting/*", "*://*.paylocity.com/Recruiting/*"],
      iframeDomains: ["paylocity.com"],
      urlRegex: "^/[Rr]ecruiting/[Jj]obs/(?:[Aa]pply/|[Dd]etails/[^/?#]+(?:[/?#]|$))"
    },
    avature: {
      patterns: [
        "https://intuit.avature.net/en_US/externalCareers/ApplicationConfirmation*",
        "*://*.avature.net/*/ApplicationForm*", "*://*.avature.net/*/ApplicationMethods*",
        "*://*.avature.net/*/ApplicationQuestions*", "*://*.avature.net/*/careers/CompleteApplication",
        "*://*.avature.net/*/careers/CompleteApplication?*",
        "*://*.avature.net/*/careers/CompleteApplication/*", "*://*.avature.net/*/ApplicationReview*",
        "*://*.avature.net/*/Register*", "*://*.avature.net/LinkedInApplicationForm*",
        "*://*.avature.net/*/LinkedInApplicationForm*", "*://*.avature.net/*/YourInformation*",
        "*://*.avature.net/campusApply*", "*://*.avature.net/*/GeneralInfo*",
        "*://*.avature.net/careers/JobDetail*", "*://*.avature.net/careers/JobDetail/*",
        "*://*.avature.net/*/careers/JobDetail/*", "*://*.avature.net/*/External/JobDetail*",
        "*://*.avature.net/careers/LocationAndProfile/*",
        "*://*.avature.net/*/careers/LocationAndProfile/*",
        "*://careers.arcb.com/careersmarketplace/ApplicationForm*",
        "*://careers.arcb.com/careersmarketplace/ApplicationMethods*",
        "*://careers.arcb.com/careersmarketplace/ApplicationQuestions*",
        "*://careers.arcb.com/careersmarketplace/ApplicationReview*",
        "*://careers.arcb.com/careersmarketplace/Register*",
        "*://careers.arcb.com/careersmarketplace/GeneralInfo*",
        "*://careers.arcb.com/careersmarketplace/JobDetail*",
        "*://careers.arcb.com/careersmarketplace/ApplicationDotKnockedOutWizard*",
        "*://apply.deloitte.com/*/careers/*", "*://apply.deloitte.com/*/External/*",
        "*://careers.cbre.com/*/careers/ApplicationForm*",
        "*://careers.cbre.com/*/careers/ApplicationMethods*",
        "*://careers.cbre.com/*/careers/ApplicationQuestions*",
        "*://careers.cbre.com/*/careers/ApplicationReview*", "*://careers.cbre.com/*/careers/Register*",
        "*://careers.cbre.com/*/careers/InviteToApply*", "*://careers.cbre.com/*/careers/GeneralInfo*",
        "*://careers.cbre.com/*/careers/JobDetail*", "*://careers.cbre.com/*/careers/JobDetail/*",
        "*://careers.cbre.com/*/careers/LocationAndProfile/*",
        "*://careers.cbre.com/*/External/JobDetail*", "*://careers.mantech.com/*/careers/ApplicationForm*",
        "*://careers.mantech.com/*/careers/ApplicationMethods*",
        "*://careers.mantech.com/*/careers/ApplicationQuestions*",
        "*://careers.mantech.com/*/careers/ApplicationReview*",
        "*://careers.mantech.com/*/careers/Register*", "*://careers.mantech.com/*/careers/InviteToApply*",
        "*://careers.mantech.com/*/careers/GeneralInfo*", "*://careers.mantech.com/*/careers/JobDetail*",
        "*://careers.mantech.com/*/careers/JobDetail/*",
        "*://careers.mantech.com/*/careers/LocationAndProfile/*",
        "*://careers.mantech.com/*/External/JobDetail*", "*://careers.ibm.com/*/careers/JobDetail*",
        "*://careers.ibm.com/*/careers/ApplicationMethods*",
        "*://careers.ibm.com/*/careers/JobApplication*", "*://careers.ibm.com/*/careers/ApplicationForm*",
        "*://careers.ibm.com/*/careers/ApplicationQuestions*",
        "*://careers.ibm.com/*/careers/ApplicationReview*", "*://careers.ibm.com/*/careers/Register*",
        "*://careers.ibm.com/*/careers/GeneralInfo*", "*://careers.ibm.com/*/careers/YourInformation*",
        "*://careers.tql.com/*/TQLexternalcareers/ApplicationForm*",
        "*://careers.tql.com/*/TQLexternalcareers/ApplicationMethods*",
        "*://careers.tql.com/*/TQLexternalcareers/ApplicationQuestions*",
        "*://careers.tql.com/*/TQLexternalcareers/ApplicationReview*",
        "*://careers.tql.com/*/TQLexternalcareers/Register*",
        "*://careers.tql.com/*/TQLexternalcareers/InviteToApply*",
        "*://careers.tql.com/*/TQLexternalcareers/GeneralInfo*",
        "*://careers.tql.com/*/TQLexternalcareers/JobDetail*",
        "*://careers.tql.com/*/TQLexternalcareers/JobDetail/*",
        "*://careers.tql.com/*/TQLexternalcareers/LocationAndProfile/*",
        "*://careers.tql.com/*/External/JobDetail*"
      ],
      pageSourceKeyword: "avature",
      pageSourceDomain: "avature.net"
    },
    okta: {
      patterns: ["*://www.okta.com/company/careers/*/*"],
      pathRegex: "^/company/careers/(?!job-listing(?:/|$))"
    },
    comeet: {
      patterns: ["*://*.comeet.com/jobs/*/*/*/*", "*://*.comeet.co/jobs/*/*/apply*"],
      iframeDomains: ["comeet.co", "comeet.com"]
    },
    apple: {
      patterns: ["*://jobs.apple.com/*/details/*", "*://jobs.apple.com/app/*/apply/*"]
    },
    polymer: { patterns: ["*://jobs.polymer.co/*/*"] },
    recruiterflow: {
      domains: ["recruiterflow.com"],
      pageSourceKeyword: "recruiterflow.com",
      pageSourceDomain: "recruiterflow.com",
      pathRegex: "^/[^/]+/jobs/[^/?#]+"
    },
    careerstoasttab: { patterns: ["*://careers.toasttab.com/jobs*"] }
  };
function getHostFromPattern(pattern) {
  let hostMatch = /^[^:]+:\/\/([^/]+)/.exec(pattern);
  if (!hostMatch) return null;
  let host = hostMatch[1];
  return host && "*" !== host ? host.startsWith("*.") ? host.slice(2) : host : null
}
let UNCONSTRAINED_SITE_CONFIGS = Object.values(SITE_REGISTRY).filter(siteConfig => !siteConfig.pathRegex && !siteConfig.urlRegex),
  SUPPORT_DOMAINS = UNCONSTRAINED_SITE_CONFIGS.flatMap(siteConfig => siteConfig.domains ?? []),
  SUPPORT_PATTERNS = UNCONSTRAINED_SITE_CONFIGS.flatMap(siteConfig => siteConfig.patterns ?? [])
    .map(pattern => new _matchPatterns.MatchPattern(pattern)),
  SUPPORT_HOSTS = Array.from(new Set(Object.values(SITE_REGISTRY)
    .flatMap(siteConfig => [
      ...siteConfig.domains ?? [],
      ...(siteConfig.patterns ?? []).map(getHostFromPattern).filter(host => null !== host)
    ]))),
  CONSTRAINED_SITE_RULES = Object
    .values(SITE_REGISTRY)
    .filter(siteConfig => "string" == typeof siteConfig.pathRegex && siteConfig.pathRegex.length > 0
      || "string" == typeof siteConfig.urlRegex && siteConfig.urlRegex.length > 0)
    .map(siteConfig => ({
      domains: siteConfig.domains ?? [],
      patterns: (siteConfig.patterns ?? []).map(pattern => new _matchPatterns.MatchPattern(pattern)),
      pageSourceKeyword: siteConfig.constrainPageSource ? siteConfig.pageSourceKeyword : undefined,
      pageSourceDomain: siteConfig.constrainPageSource ? siteConfig.pageSourceDomain : undefined,
      pathRegex: siteConfig.pathRegex ? new RegExp(siteConfig.pathRegex) : undefined,
      urlRegex: siteConfig.urlRegex ? new RegExp(siteConfig.urlRegex) : undefined
    })),
  IFRAME_CHECK_PATTERN = Object.values(SITE_REGISTRY).flatMap(siteConfig => siteConfig.iframeDomains ?? []),
  PAGE_SOURCE_ATS_LIST = Object
    .values(SITE_REGISTRY)
    .filter(siteConfig => siteConfig.pageSourceKeyword && siteConfig.pageSourceDomain)
    .map(siteConfig => [siteConfig.pageSourceKeyword, siteConfig.pageSourceDomain]),
  IFRAME_ONLY_DOMAINS = Object
    .values(SITE_REGISTRY)
    .filter(siteConfig => siteConfig.iframeOnly)
    .flatMap(siteConfig => siteConfig.domains ?? []),
  QUERY_PARAM_LIST = Object.values(SITE_REGISTRY).flatMap(siteConfig => siteConfig.queryParams ?? [])
