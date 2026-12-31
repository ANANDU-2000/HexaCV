# HexaCV brand identity

**One idea: a climbing line.** A hexagon for the name, an H cut out of it, and the crossbar of the H rising
out to the upper right. The same line returns behind the landing hero, on the sign-in page, on the Auto
Apply card and in the growth drawing. Nothing else is decorative.

## Three concepts

![Three concepts, light and dark, at 16 to 48px](brand/concepts.png)

| Concept | Idea | At 16px | Decision |
|---|---|---|---|
| [A, HexaPath](brand/concept-a-hexapath.svg) | Hexagon, H and a rising path | Holds: solid shape, one cut | **Chosen** |
| [B, HexaNode](brand/concept-b-hexanode.svg) | Hexagon of linked points | Lines and dots merge | Rejected |
| [C, HexaForward](brand/concept-c-hexaforward.svg) | Page with a forward arrow | Clear, but reads as "open in a new window" | Rejected |

The picture shows concept A as first sketched. It was redrawn before it was accepted, because that sketch
reads as a Z and another version sat too close to HashiCorp's
mark. This was judged by eye. **No trademark search has been done**, and one is needed before registering it.

![Final mark at real sizes](brand/final-sizes.png)

## Files

| File | Use |
|---|---|
| `client/public/brand/hexacv-horizontal.svg`, `hexacv-horizontal-dark.svg` | Normal logo, light and dark backgrounds |
| `client/public/brand/hexacv-mark.svg` | Mark alone: avatar, assistant, small spaces |
| `client/public/brand/hexacv-wordmark.svg`, `hexacv-stacked.svg` | Name alone; narrow or centred layouts |
| `client/public/brand/hexacv-monochrome.svg` | One-colour print and stamps |
| `client/public/brand/hexacv-mark-animated.svg` | Animated mark; still when reduced motion is on |
| `client/public/brand/favicon.svg` | Browser tab icon, kept with the brand files |
| `client/public/favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-*.png` | Browser tab, phone home screen, installed app |
| `client/public/og-image.jpg` | Link previews |
| `extension/icons/icon-{16,32,48,128}.png` | Chrome extension |

In the app always use `client/src/shared/ui/Brand.tsx`. Do not redraw the mark.

## Rules

- Clear space: at least half the mark's width on every side. Smallest size: 16px mark, 20px-high logo.
- Mark in `#0B7F50` on light, `#4FE0A0` on dark, or one solid colour. No gradients, shadows or outlines.
- Do not rotate it, change the angle of the crossbar, or put it in a second container.
- The logo draws itself once on the landing page. Its crossbar also climbs while a page loads. It does not animate anywhere else.
- The assistant uses the same mark. HexaCV has no mascot.

## Voice

Plain and specific. Say what happens, say what is not known, promise no interview or job.
