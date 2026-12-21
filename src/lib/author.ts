// schema.org Person for the site's author (About page, tool pages, home page). One @id so search engines and AI
// tools connect every page to the same person.
import { site } from '../data/site';
import { url } from './url';

export function authorLd(siteUrl: URL | undefined) {
  const about = new URL(url('about/'), siteUrl).href;
  return {
    '@type': 'Person',
    '@id': `${about}#author`,
    name: site.author.name,
    url: about,
    jobTitle: site.author.jobTitle,
    alumniOf: { '@type': 'CollegeOrUniversity', name: site.author.alumniOf },
    knowsAbout: site.author.knowsAbout,
    sameAs: [site.social.find((s) => s.label === 'LinkedIn')!.url],
  };
}
