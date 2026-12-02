# Health Me Out website

A responsive podcast website for Health Me Out, designed for deployment on Cloudflare Pages.

## Included
- Responsive homepage and show information
- User-supplied Health Me Out logo
- Episode library that reads the Captivate RSS feed through a Cloudflare Pages Function
- Research & Sources section, searchable and grouped by episode/topic
- Social links and contact phone number
- Listening-platform links (currently platform search links; replace with exact show URLs when available)

## Deploy to Cloudflare Pages (free tier)
1. Create a GitHub account if you do not already have one.
2. Create a new repository, e.g. `health-me-out-website`.
3. Upload the contents of this folder to the repository (the `public` and `functions` folders must be at the repository root).
4. In Cloudflare, go to **Workers & Pages → Create → Pages → Connect to Git**.
5. Select the repository. Set **Build command** to blank / none and **Build output directory** to `public`.
6. Deploy. Cloudflare Pages Functions in the root `functions` directory will provide `/api/episodes`.
7. In Cloudflare Pages, open **Custom domains** and add `healthmeouttx.com` and `www.healthmeouttx.com`. Follow the DNS instructions shown by Cloudflare.
8. In Namecheap, open Domain List → Manage → Advanced DNS. Add or update only the DNS records Cloudflare instructs you to use. Do not change nameservers or delete existing records unless the Cloudflare setup specifically tells you to.

## Updating the Research & Sources library
Edit `public/sources.json`. Add one object per reference:
```json
{
  "episode": "Episode title",
  "date": "December 2, 2026",
  "topic": "Flu vaccination",
  "title": "Title of the research paper or official resource",
  "claim": "A short explanation of the claim or discussion point this reference supports.",
  "publisher": "Journal / agency / organization",
  "url": "https://example.org/source"
}
```
Use original research, peer-reviewed publications, and authoritative public health sources where possible. Make clear when a reference is background reading rather than direct evidence for a specific claim.

## Before launch
- Replace the Spotify, Apple Podcasts, and Amazon Music search URLs in `public/index.html` with exact show listing URLs when you have them.
- Add an email address if you want one displayed publicly.
- Review the show description and station details for accuracy.
- Add the first real references to `public/sources.json`.
