import { Schema } from "effect"

export const fontFamilies = [
  "Roboto",
  "Open Sans",
  "Montserrat",
  "Lato",
  "Poppins",
  "Oswald",
  "Bebas Neue",
  "Anton",
  "Playfair Display",
  "Merriweather",
  "Lobster",
  "Pacifico",
  "Dancing Script",
  "Permanent Marker",
  "Bangers",
] as const

export const FontFamily = Schema.Literals(fontFamilies)
export type FontFamily = typeof FontFamily.Type
