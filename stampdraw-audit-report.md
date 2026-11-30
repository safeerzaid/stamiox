# StampDraw — Issues Report

**Site:** http://localhost:3000/ (development server)
**Date:** 26 November 2026
**Users:** prayamullavar (older people)
**Viewports:** 1440×900 (desktop), 375×812 (mobile)

## Summary

| Priority | Ennam | Artham |
|---|---|---|
| Critical | 3 | Publish cheyyunnathinu munpu nirbandhamaayum fix cheyyuka |
| High | 6 | Users-ne nerittu badhikkunnu |
| Medium | 7 | Quality, trust, speed |

## Critical

| # | Issue | Evidence | Fix |
|---|---|---|---|
| C1 | **Login illathe design cheyyaan pattilla.** `/editor`, "Open in Studio Canvas" randum login page-ilekku pokunnu. Homepage "Start Designing" ennu parayunnu, pakshe login-ne patti munnariyippilla. | `/editor` → `/login?tab=login&next=%2Feditor` | Guest-ne design cheyyaan anuvadikkuka; Save/Download samayathu maathram login chodikkuka. Interactive-il type cheytha details login-shesham nilanilkkunnundo ennu check cheyyuka. |
| C2 | **"Forgot password" illa.** Password marannaal vazhiyilla. | Login page-il link illa; `/forgot-password` 404 | Mobile OTP vazhi password reset cherkkuka. |
| C3 | **Privacy Policy, Terms pages illa.** Mobile number vaangunna site aanu. | Footer-ile randu linkum `/resources`-ilekku; `/privacy`, `/terms` 404 | Yathaartha pages undaakki link cheyyuka. |

## High

| # | Issue | Evidence | Fix |
|---|---|---|---|
| H1 | **Brand peru randu tharam.** Logo "StampDraw", pakshe "Stamiox" pala idathum. | Homepage text-il 13 thavana, Blogs-il 15; Login: "WELCOME TO STAMIOX STUDIO"; Footer: "About Stamiox" | Oru peru theerumaanichu ellaayidathum maattuka (sample stamps ulppede). |
| H2 | **Hero-yil design tools illa.** Headline-um randu buttons-um maathram. | Homepage, desktop & mobile | Tool cards: Text, Curved Text, Border, Logo, Colour, Ready Designs. |
| H3 | **Text cheruthaanu.** Chilathu 8–11px. | Interactive: 57 text elements-il 30 ennam 14px-il thaazhe | Body 18px, labels 16px. |
| H4 | **Buttons cheruthaanu** (48px venam). | Interactive: 44 controls-il 30 ennam 44px-il thaazhe. "Show password" 24×24, footer links 15–18px uyaram, "Use This Design" 34px | Kuranjathu 48×48px. |
| H5 | **Neenda company name stamp border-inu purathekku pokunnu.** Munnariyippilla. | Interactive-il 85 characters type cheythu (desktop) | Auto-fit / randu vari / character limit + message. |
| H6 | **Peru field kaali aakkiyaalum preview-il sample peru ("APEX INFOTECH SOLUTIONS") kaanunnu.** Thettaaya stamp undaakaan saadhyatha. | Field clear cheythu Round select cheythappol | Sample text placeholder aayi mangiya niramil; download-inu munpu validation. |

## Medium

| # | Issue | Evidence | Fix |
|---|---|---|---|
| M1 | **Hydration error** (server-um client-um vere HTML). | Console: `Prop dangerouslySetInnerHTML did not match`; stamp SVG element IDs (`el_...`) oro render-ilum maarunnu. 12 matching messages | Random ID-kku pakaram stable ID. |
| M2 | **Pages valare valuthaanu.** | Homepage HTML ~5.5 MB, 318 "Use This Design" buttons, 11,000+ elements. Templates mobile-il 66,619px neelam, 159 designs orumichu | 12 vachu load cheyyuka ("Show More"); homepage-il 6–8 maathram. |
| M3 | **Kadina vaakkukal baakkiyundu.** | "100% Vector CAD", "Full Vector Studio", "production templates", "Mount Shape", "CNC Laser Automation Engine" | Lalitha bhaasha. |
| M4 | **Labels illaatha form fields** (placeholder maathram). | Interactive 2, Enterprise 7, Templates/Blogs/Resources search | Kaanunna `<label>` cherkkuka. |
| M5 | **Mangiya text.** | Homepage blog dates/categories contrast 2.6:1 (4.5:1 venam) | Niram kadippikkuka. |
| M6 | **SEO.** Ella pages-inum ore title; `robots.txt`, `sitemap.xml`, Open Graph title illa. | Title: "StampDraw \| Design Your Own Rubber Stamp Online" | Page-kku vere title; files cherkkuka. |
| M7 | **Template-il ninnu vanna footer.** "Experience liftoff", "Download", "Changelog", "Press", "Releases" — labels-um links-um cherunnilla (Download → editor, Press → resources). | Homepage footer | Aavashyamulla links maathram. Help/Contact cherkkuka (`/help`, `/contact` ippol 404, footer-il link illa). |

## Nannaayi pravarthikkunnava

- Test cheytha pages-il side scroll illa (1440px, 375px).
- Mobile menu vyakthamaanu, "Menu" label undu.
- Pradhaana internal links ellaam 200.
- Broken images illa.
- Template search-il result illengil vyakthamaaya message.
- Reduced-motion CSS undu.

## Test cheyyaathava

- **Editor, Save, Download/Export:** login venam.
- Register, login, Enterprise form submit.
- Dark mode, keyboard navigation, screen reader, vere browsers, tablet size.
- Blog articles ororonnum.
- Speed: development server aayathinaal production-il vyathyaasam undaakum.

## Publish cheyyunnathinu munpu urappaakkendava

- Enterprise page-ile avakaashavaadangal ("sub-millisecond REST APIs", "AES-256 encryption" muthalaayava) shariyaano.
- Templates-ile yathaartha company perukal (udaa. "Car Buying Zone") upayogikkaan anumathi undo.
- Government / notary / court seal templates durupayogam thadayaan niyamangal veno.

## Fix cheyyenda kramam

1. C1, C2, C3
2. H1, H5, H6
3. H2, H3, H4
4. M1, M2
5. Baakkiyullava
