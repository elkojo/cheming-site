export const site = {
  name: 'Cheming.Site',
  tagline: 'Engineering calculation tools for oil & gas and petrochemical processes. Includes references and equations.',
  // Email is HTML-entity encoded (as on the WordPress site) to slow down simple scrapers.
  mailtoEncoded:
    'mailto:&#099;h&#101;m&#105;ng&#046;&#115;&#105;te&#064;p&#109;&#046;m&#101;',
  // Stripe Payment Link for voluntary support: one-off, the payer chooses the amount (created 2026-12-30)
  stripeLink: 'https://buy.stripe.com/dRmbJ0fNqby934262ne3e00',
  social: [
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/milan-seman/' },
    { label: 'Telegram', url: 'https://t.me/+16UGfxSxrK40OTI0' },
    { label: 'Discord', url: 'https://discord.gg/J5v7S2pR' },
    { label: 'Reddit', url: 'https://www.reddit.com/r/ChemingSite/' },
  ],
  // Author of the tools and guides (owner approved showing the real name, 2026-12-21; facts from the public LinkedIn
  // profile). Used for the guide byline, the About page and schema.org Person data.
  author: {
    name: 'Milan Seman',
    role: 'chemical engineer',
    jobTitle: 'Process engineer',
    alumniOf: 'Tokyo Institute of Technology',
    knowsAbout: ['Process engineering', 'Chemical engineering', 'Physical chemistry', 'Pressure relief and flare systems', 'Oil and gas processing', 'Petrochemicals'],
  },
  disclaimer:
    'Content has been validated through two decades of use. However, errors may occur during conversion to web format. All formulae and sources are provided; users are responsible for independent verification. Use at your own risk. No warranty is expressed or implied. All tools are continuously updated.',
};
