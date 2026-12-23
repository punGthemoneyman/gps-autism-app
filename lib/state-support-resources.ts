import { getUsStateName, type UsStateCode } from "@/lib/us-states";

export type StateSupportResource = {
  name: string;
  group: "Legal help & disability advocacy" | "Housing & homeownership";
  organization: string;
  url: string;
  detail: string;
};

function stateSlug(state: UsStateCode): string {
  return getUsStateName(state).toLowerCase().replaceAll(" ", "-");
}

export function getStateSupportResources(state: UsStateCode): StateSupportResource[] {
  const name = getUsStateName(state);
  const slug = stateSlug(state);
  const ndrnQuery = state === "DC" ? "" : `?${new URLSearchParams({ agency_location: name.toLowerCase() }).toString()}`;
  return [
    {
      name: `Disability rights legal advocacy in ${name}`,
      group: "Legal help & disability advocacy",
      organization: "Protection & Advocacy / Client Assistance Program",
      url: `https://www.ndrn.org/about/ndrn-member-agencies/${ndrnQuery}`,
      detail: "The federally designated state disability-rights agency may provide information, advocacy, investigations, or legal representation. Ask whether it handles your issue and whether you meet its service criteria; capacity and eligibility vary.",
    },
    {
      name: "Local disability advocates and independent-living centers",
      group: "Legal help & disability advocacy",
      organization: "Administration for Community Living (DIAL)",
      url: "https://dial.acl.gov/home",
      detail: `Search by city or ZIP in ${name} for local disability organizations, including independent-living centers and advocacy programs.`,
    },
    {
      name: "Private disability-law attorney referrals",
      group: "Legal help & disability advocacy",
      organization: "American Bar Association lawyer referral directory",
      url: "https://www.americanbar.org/groups/lawyer_referral/resources/lawyer-referral-directory/",
      detail: `Enter your city and ${name}. Ask about experience with the specific issue—such as special education / IDEA, Section 504 or ADA access, SSI/SSDI, housing discrimination, benefits, employment, or family and decision-making matters—and confirm license, fees, and availability. The directory does not endorse a lawyer.`,
    },
    {
      name: "Free or low-cost civil legal aid",
      group: "Legal help & disability advocacy",
      organization: "Legal Services Corporation (LSC)",
      url: "https://www.lsc.gov/about-lsc/what-legal-aid/i-need-legal-help",
      detail: `Search with your city or ZIP in ${name} for nearby civil legal aid. Programs commonly consider income and case type; ask if they handle disability-related education, benefits, discrimination, or housing matters.`,
    },
    {
      name: `${name} housing, rental assistance, and homebuyer resources`,
      group: "Housing & homeownership",
      organization: "U.S. Department of Housing and Urban Development (HUD)",
      url: `https://www.hud.gov/states/${slug}`,
      detail: "State-specific starting page for affordable rental housing, local assistance, HUD-approved housing counseling, and homebuyer links. Programs, application windows, funding, and eligibility differ by location; contact the administering agency.",
    },
    {
      name: "Public housing, vouchers, and local housing authorities",
      group: "Housing & homeownership",
      organization: "HUD Public Housing Agency directory",
      url: "https://www.hud.gov/contactus/public-housing-contacts",
      detail: `Choose ${name} in HUD's directory to contact local agencies about public housing, Housing Choice Vouchers, disability-related reasonable accommodations, waitlists, and whether they offer a voucher homeownership option. A home purchase option is available only through participating agencies and is not a guaranteed home purchase grant.`,
    },
    {
      name: "Affordable housing and rental properties near you",
      group: "Housing & homeownership",
      organization: "HUD Resource Locator",
      url: "https://resources.hud.gov/",
      detail: "Search by city or ZIP for HUD-listed affordable housing and related services. The locator does not show vacancies or waitlist status; contact each property or agency directly.",
    },
    {
      name: "Housing rights and reasonable accommodations for disability",
      group: "Housing & homeownership",
      organization: "HUD disability housing information",
      url: "https://www.hud.gov/helping-americans/disabilities",
      detail: "Read federal guidance on fair housing rights, reasonable accommodations, and modifications. For a legal question or a possible violation, contact the state Protection & Advocacy agency or a qualified attorney.",
    },
    {
      name: "HUD-approved housing counselor",
      group: "Housing & homeownership",
      organization: "U.S. Department of Housing and Urban Development (HUD)",
      url: "https://www.hud.gov/hud-partners/single-family-about-housing-counseling",
      detail: "Find a HUD-approved counselor for individualized rental, foreclosure-prevention, credit, or homebuyer guidance. Counselors can explain programs, but each housing agency or lender decides eligibility.",
    },
  ];
}
