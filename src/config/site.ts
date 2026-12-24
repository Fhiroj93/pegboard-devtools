/** Everything you need to change to make this project your own is in this file. */
export const site = {
  name: "Pegboard",
  title: "Pegboard: free developer tools in one place",
  description: "Paste anything and Pegboard picks the right tool. More than 30 free developer tools that run in your browser.",
  /** The address of the live site, used for link previews and the sitemap. */
  url: "https://pegboard-devtools.vercel.app",
  repo: "https://github.com/Fhiroj93/pegboard-devtools",
  /** Where empty outlines on the board lead to. */
  contributing: "https://github.com/Fhiroj93/pegboard-devtools/blob/main/CONTRIBUTING.md",
  author: {
    name: "Fhiroj Shaik",
    brand: "Learn with Fhiroj",
    github: "https://github.com/Fhiroj93",
    email: "fhirojshaik231@gmail.com",
    courses: "https://learn-with-fhiroj-courses.netlify.app/",
    youtube: "https://www.youtube.com/@lwf_123f",
    instagram: "https://www.instagram.com/learn.with.fhiroj/",
  },
} as const;

export const contactLinks = [
  { label: "GitHub", href: site.author.github },
  { label: "Email", href: `mailto:${site.author.email}` },
  { label: "Free AI courses", href: site.author.courses },
  { label: "YouTube", href: site.author.youtube },
  { label: "Instagram", href: site.author.instagram },
] as const;
