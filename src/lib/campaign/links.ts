/** The landing page of a campaign, as the applicant sees it. Same origin as the Cockpit, so it reads the same record. */
export function landingUrl(id: string, hash = ''): string {
  return `${import.meta.env.BASE_URL}landingpage.html?kampagne=${encodeURIComponent(id)}${hash}`
}
