// Keep the filter narrow. The full list remains available in the planner.
export function isDemoTestBrief(title: string) {
  return /^(?:QA Analytics Lab|QA MBA Webinar Dec 18|(?:Final Audit MBA Webinar|Launch Readiness Verification|Compliance Gate Verification|Asset Studio Verification|MS Data Science Virtual Open House|Channel history test) \d{13}(?: revised)?)$/i.test(title.trim());
}
