import "@fontsource/roboto/400.css"
import "@fontsource/open-sans/400.css"
import "@fontsource/montserrat/400.css"
import "@fontsource/lato/400.css"
import "@fontsource/poppins/400.css"
import "@fontsource/oswald/400.css"
import "@fontsource/bebas-neue/400.css"
import "@fontsource/anton/400.css"
import "@fontsource/playfair-display/400.css"
import "@fontsource/merriweather/400.css"
import "@fontsource/lobster/400.css"
import "@fontsource/pacifico/400.css"
import "@fontsource/dancing-script/400.css"
import "@fontsource/permanent-marker/400.css"
import "@fontsource/bangers/400.css"

const settled = new Set<string>()
const loading = new Map<string, Promise<void>>()

const declaration = (family: string) => `16px "${family}"`

const load = (family: string) =>
  loading.get(family) ??
  loading
    .set(
      family,
      document.fonts
        .load(declaration(family))
        .catch(() => [])
        .then(() => {
          settled.add(family)
        }),
    )
    .get(family)!

export const isFontReady = (family: string, onReady: () => void): boolean => {
  if (settled.has(family)) return true
  if (document.fonts.check(declaration(family))) {
    settled.add(family)
    return true
  }
  void load(family).then(onReady)
  return false
}
