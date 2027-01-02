# AutoParts design

## Brand direction

Use a workshop parts catalog as the visual reference. A charcoal header, warm paper surfaces, petrol-blue controls and real part photography should feel familiar at a parts counter. Set the `AutoParts` wordmark in Barlow Condensed Bold with a compact angled registration mark alongside it. Repeat that angle sparingly in photo framing.

Lead with **Find parts for your vehicle** and place the vehicle selector and name or SKU search in the first view. Write in direct, practical language. Keep navigation, product details and actions in clear sight. Use border rules to group specifications and inventory rows. Skip gradient washes, repeated badge labels, ornamental statistics and interchangeable card grids.

## Visual system

| Token | Value | Use |
| --- | --- | --- |
| Graphite | `#18262E` | Text, header and dark surfaces |
| Paper | `#F6F4EF` | Main background and text on dark surfaces |
| White | `#FFFFFF` | Product image field and forms |
| Petrol | `#005C67` | Primary actions, links and selection on light surfaces |
| Oxide | `#B33E24` | Stock and fitment warnings with an explicit text label |
| Steel | `#53636D` | Secondary text and control outlines on light surfaces |

Use Barlow Condensed Semibold for headings and Source Sans 3 for body text and controls. Start body and input text at `1rem` and use tabular figures for prices and quantities. Align detail values beneath a consistent label column. Use a 4 px spacing scale and reserve a small corner radius for controls. Show licensed or original part photos at a consistent angle and size, with alt text describing the part where useful. Use stable image proportions to avoid layout shift.

The storefront serves the Latin WOFF2 fonts locally. The files and their accompanying SIL Open Font Licenses live in [frontend/public/fonts](../frontend/public/fonts/). [Barlow Condensed](https://github.com/google/fonts/tree/main/ofl/barlowcondensed), [Source Sans 3](https://github.com/google/fonts/tree/main/ofl/sourcesans3)

## Storefront layouts

Use the workshop photograph as the default homepage hero. The homepage places parts search in the hero and the vehicle selector immediately below. Featured parts use uniform image fields, and the category directory uses ruled rows. Listing pages use a compact vehicle strip, an inline filter rail on wide screens and a modal filter drawer on smaller screens. Part details place the fitment verdict next to price and stock and link to the vehicle selector.

At 56 rem and wider, **View 3D rotor** loads an optional original brake rotor model in the same media frame. Native vertical scroll turns the rotor while the frame is in view. **Show workshop photo** restores the image. Reduced motion, browser data saving and narrow layouts use the photograph. The same photo also covers loading, unavailable WebGL and operation without JavaScript. Keep the preview decorative so keyboard focus and screen reader navigation follow the storefront controls.

The catalog illustrations are original generated views of part types for the synthetic listings. The demo notice identifies simulated pricing, stock and fitment on catalog and detail pages.

## Core interactions

- **Sign in and register.** Use the workshop photograph and angled edge at tablet and desktop widths. On narrow screens, prioritize a single-column form with persistent labels, visible focus and inline validation. Keep the entered name and email on submission errors.
- **Find parts.** Present Make, Model, Year and Variant in dependency order. Reset downstream fields when an upstream value changes. Keep the active vehicle and filters visible in results and preserve them through navigation. Show a way to edit the selection and recover from zero matches.
- **Evaluate a part.** Group part photo, name, SKU, price, stock and fitment near the cart action. Use explicit states such as `Fits selected vehicle`, `No matching fitment` and `Select a vehicle to check fitment`. Label synthetic compatibility as demo data. Format prices as `PKR 4,500`.
- **Place an order.** Keep quantity controls and the order summary visible. Label the action `Place demo order` and identify the payment method as `Simulated cash on delivery`. Surface stock changes and form errors beside the affected field or item and preserve entered values on recoverable errors.
- **Manage the catalog.** Use labeled forms and data tables with explicit edit, deactivate and status actions. Show validation near the relevant field and provide confirmation for deactivation.

## Responsive and accessible behavior

- Stack vehicle fields and checkout content on narrow screens. Use a single catalog column until there is room for readable product details. Open mobile filters from a labeled button, keep a visible count of active filters and return focus to the button on close. At wide sizes, use an inline filter column and multi-column product results.
- Use semantic landmarks, ordered headings, persistent field labels and keyboard-operable controls. Keep visible focus clear of sticky regions. Provide helpful error text and announce results or cart updates without displacing focus.
- Target WCAG 2.2 AA, including 4.5:1 contrast for normal text, 3:1 for large text and meaningful control boundaries, and reflow at 320 CSS px. Aim for 44 × 44 CSS px touch areas for primary controls. Pair color with text or icons that carry accessible names. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- Keep baseline motion limited to control feedback and respect `prefers-reduced-motion`. Any enhancement listed in the roadmap must preserve the full shopping flow with a static fallback and native scrolling. [Roadmap](../ROADMAP.md)
