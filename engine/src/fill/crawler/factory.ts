import { Walton } from "../../sites/walton/index";
import { TaxCreditCo } from "../../sites/taxcreditco/index";
import { AdpTaxCredits } from "../../sites/adp-taxcredits/index";
import { JobCredits } from "../../sites/jobcredits/index";
import { Paycor } from "../../sites/paycor/index";
import { initializeAtsJobApplied } from "../../sites/ats-job-applied";
import { Adobe } from "../../sites/adobe/index";
import { AdpMyJobs } from "../../sites/adp-myjobs/index";
import { AdpRecruiting } from "../../sites/adp-recruiting/index";
import { AdpWorkforceNow } from "../../sites/adp-workforcenow/index";
import { Amazon } from "../../sites/amazon/index";
import { Apple } from "../../sites/apple/index";
import { Ashby } from "../../sites/ashby/index";
import { Avature } from "../../sites/avature/index";
import { Bamboohr } from "../../sites/bamboohr/index";
import { Brassring } from "../../sites/brassring/index";
import { Breezy } from "../../sites/breezy/index";
import { ByteDance } from "../../sites/bytedance/index";
import { CareerPlug } from "../../sites/careerplug/index";
import { Careerspage } from "../../sites/careers-page/index";
import { CareersToasttab } from "../../sites/careers-toasttab/index";
import { CareersWithWaymo } from "../../sites/careers-withwaymo/index";
import { Catsone } from "../../sites/catsone/index";
import { Cisco } from "../../sites/cisco/index";
import { Comeet } from "../../sites/comeet/index";
import { Dayforce } from "../../sites/dayforce/index";
import { Eightfold } from "../../sites/eightfold";
import { EightfoldCareerHub } from "../../sites/eightfold/careerhub";
import { Freshteam } from "../../sites/freshteam/index";
import { Gem } from "../../sites/gem/index";
import { GoHire } from "../../sites/gohire/index";
import { Google } from "../../sites/google/index";
import { Greenhouse } from "../../sites/greenhouse/index";
import { GreenhouseCustom } from "../../sites/greenhouse-custom/index";
import { Gusto } from "../../sites/gusto/index";
import { HiringThing } from "../../sites/hiringthing/index";
import { Hrmdirect } from "../../sites/hrmdirect/index";
import { HubSpot } from "../../sites/hubspot/index";
import { Icims } from "../../sites/icims/index";
import { Intuit } from "../../sites/intuit/index";
import { Isolved } from "../../sites/isolved/index";
import { Jacobs } from "../../sites/jacobs/index";
import { Jazzhr } from "../../sites/jazzhr/index";
import { Jobdiva } from "../../sites/jobdiva/index";
import { JobScore } from "../../sites/jobscore/index";
import { Jobvite } from "../../sites/jobvite";
import { Kula } from "../../sites/kula/index";
import { Lever } from "../../sites/lever/index";
import { MetaCareers } from "../../sites/metacareers/index";
import { MyWorkDay } from "../../sites/myworkday/index";
import { Okta } from "../../sites/okta/index";
import { OracleCloud } from "../../sites/oraclecloud/index";
import { PaycomOnline } from "../../sites/paycomonline-v3/index";
import { Paylocity } from "../../sites/paylocity";
import { Personio } from "../../sites/personio/index";
import { Phenom } from "../../sites/phenom/index";
import { Pinpointhq } from "../../sites/pinpointhq/index";
import { Polymer } from "../../sites/polymer";
import { Recruitee } from "../../sites/recruitee/index";
import { Recruiterflow } from "../../sites/recruiterflow/index";
import { Ripplehire } from "../../sites/ripplehire/index";
import { Rippling } from "../../sites/rippling/index";
import { SmartRecruiters } from "../../sites/smartrecruiters/index";
import { SuccessFactors } from "../../sites/successfactors/index";
import { Taleo } from "../../sites/taleo/index";
import { TeamTailor } from "../../sites/teamtailor/index";
import { Tesla } from "../../sites/tesla/index";
import { Tiktok } from "../../sites/tiktok/index";
import { Trakstar } from "../../sites/trakstar/index";
import { Trinethire } from "../../sites/trinethire/index";
import { Uber } from "../../sites/uber/index";
import { Ultipro } from "../../sites/ultipro/index";
import { Walmart } from "../../sites/walmart/index";
import { Workable } from "../../sites/workable";
import { XCompany } from "../../sites/xcompany/index";
import { YCombinator } from "../../sites/ycombinator/index";
import { ZohoRecruit } from "../../sites/zohorecruit/index";
import { ZohoRecruitV2 } from "../../sites/zohorecruit-v2";
import { DoverAutoFill } from "./dover";
import { getTargetName } from "./target";
export { getTargetName } from "./target";
const SITE_AUTOFILL_CLASSES = {
  taxcreditco: TaxCreditCo,
  adpTaxCredits: AdpTaxCredits,
  jobcredits: JobCredits,
  walton: Walton,
  paycor: Paycor,
  catsone: Catsone,
  cisco: Cisco,
  myworkday: MyWorkDay,
  walmart: Walmart,
  workable: Workable,
  gohire: GoHire,
  oraclecloud: OracleCloud,
  xcompany: XCompany,
  greenhouse: Greenhouse,
  greenhousecustom: GreenhouseCustom,
  lever: Lever,
  ashbyhq: Ashby,
  jobvite: Jobvite,
  kula: Kula,
  icims: Icims,
  breezy: Breezy,
  phenom: Phenom,
  tesla: Tesla,
  dover: DoverAutoFill,
  amazon: Amazon,
  dayforce: Dayforce,
  ultipro: Ultipro,
  taleo: Taleo,
  bamboohr: Bamboohr,
  brassring: Brassring,
  rippling: Rippling,
  adobe: Adobe,
  zohorecruit: ZohoRecruit,
  zohorecruitV2: ZohoRecruitV2,
  eightfold: Eightfold,
  eightfoldCareerHub: EightfoldCareerHub,
  jazzhr: Jazzhr,
  freshteam: Freshteam,
  pinpointhq: Pinpointhq,
  gem: Gem,
  recruitee: Recruitee,
  recruiterflow: Recruiterflow,
  smartrecruiters: SmartRecruiters,
  paycomonline: PaycomOnline,
  tiktok: Tiktok,
  trakstar: Trakstar,
  jobscore: JobScore,
  paylocity: Paylocity,
  teamtailor: TeamTailor,
  adpWorkforceNow: AdpWorkforceNow,
  adpMyJobs: AdpMyJobs,
  adpRecruiting: AdpRecruiting,
  avature: Avature,
  trinethire: Trinethire,
  metacareers: MetaCareers,
  google: Google,
  gusto: Gusto,
  hiringthing: HiringThing,
  hubspot: HubSpot,
  uber: Uber,
  okta: Okta,
  comeet: Comeet,
  ycombinator: YCombinator,
  polymer: Polymer,
  ripplehire: Ripplehire,
  personio: Personio,
  careerspage: Careerspage,
  careerplug: CareerPlug,
  careerswithwaymo: CareersWithWaymo,
  apple: Apple,
  successfactors: SuccessFactors,
  hrmdirect: Hrmdirect,
  intuit: Intuit,
  bytedance: ByteDance,
  isolved: Isolved,
  jacobs: Jacobs,
  careerstoasttab: CareersToasttab,
  jobdiva: Jobdiva
};
let autoFillInstance = null;
class _default {
  /** 2026-12-10 (the audit's review, B-6): whether the frame's site filler goes on by itself on a new page (its class
   *  says so: the native questionnaires'), the only kind the driver's `wake` makes. */
  static continuesOnNextPage() {
    const targetName = getTargetName();
    return !!targetName && (SITE_AUTOFILL_CLASSES[targetName] as { continuesOnNextPage?: boolean } | undefined)
      ?.continuesOnNextPage === true;
  }
  static create() {
    const targetName = getTargetName();
    if (targetName) {
      autoFillInstance = new SITE_AUTOFILL_CLASSES[targetName]();
      initializeAtsJobApplied(targetName);
      return autoFillInstance;
    }
  }
}
export default _default;
