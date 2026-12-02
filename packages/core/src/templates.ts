import {
  defaultLayerState,
  defaultTextStyle,
  type Design,
  type ImageLayer,
  type Layer,
  type ShapeKind,
  type ShapeLayer,
  type TextLayer,
  type TextStyle,
  type VectorLayer,
} from "./design.ts"
import type { FontFamily } from "./fonts.ts"
import type { GarmentColourId, PrintAreaId } from "./garment.ts"

export interface Template {
  readonly id: string
  readonly name: string
  readonly design: Design
}

interface Placement {
  readonly left: number
  readonly top: number
  readonly angle?: number
}

const placed = ({ left, top, angle = 0 }: Placement) => ({ left, top, angle, scaleX: 1, scaleY: 1, ...defaultLayerState })

const text = (
  id: string,
  content: string,
  placement: Placement,
  style: Partial<TextStyle> & { readonly fontFamily: FontFamily; readonly fontSize: number; readonly fill: string },
): TextLayer => ({ id, kind: "text", text: content, ...defaultTextStyle, ...style, opacity: 1, ...placed(placement) })

const shape = (
  id: string,
  kind: ShapeKind,
  placement: Placement,
  size: { readonly width: number; readonly height: number },
  fill: string,
  opacity = 1,
): ShapeLayer => ({ id, kind: "shape", shape: kind, ...size, fill, opacity, ...placed(placement) })

const icons = {
  heart: "m12 21.35l-1.45-1.32C5.4 15.36 2 12.27 2 8.5C2 5.41 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.08C13.09 3.81 14.76 3 16.5 3C19.58 3 22 5.41 22 8.5c0 3.77-3.4 6.86-8.55 11.53z",
  "lightning-bolt": "M11 15H6l7-14v8h5l-7 14z",
  "image-filter-hdr": "m14 6l-3.75 5l2.85 3.8l-1.6 1.2C9.81 13.75 7 10 7 10l-6 8h22z",
  "music-note": "M12 3v10.55c-.59-.34-1.27-.55-2-.55c-2.21 0-4 1.79-4 4s1.79 4 4 4s4-1.79 4-4V7h4V3z",
  paw: "M8.35 3c1.18-.17 2.43 1.12 2.79 2.9c.36 1.77-.29 3.35-1.47 3.53c-1.17.18-2.43-1.11-2.8-2.89c-.37-1.77.3-3.35 1.48-3.54m7.15 0c1.19.19 1.85 1.77 1.5 3.54c-.38 1.78-1.63 3.07-2.81 2.89c-1.19-.18-1.84-1.76-1.47-3.53c.36-1.78 1.61-3.07 2.78-2.9M3 7.6c1.14-.49 2.69.4 3.5 1.95c.76 1.58.5 3.24-.63 3.73s-2.67-.39-3.46-1.96S1.9 8.08 3 7.6m18 0c1.1.48 1.38 2.15.59 3.72s-2.33 2.45-3.46 1.96s-1.39-2.15-.63-3.73C18.31 8 19.86 7.11 21 7.6m-1.67 10.78c.04.94-.68 1.98-1.54 2.37c-1.79.82-3.91-.88-5.9-.88s-4.13 1.77-5.89.88c-1-.49-1.69-1.79-1.56-2.87c.18-1.49 1.97-2.29 3.03-3.38c1.41-1.41 2.41-4.06 4.42-4.06c2 0 3.06 2.61 4.41 4.06c1.11 1.22 2.96 2.25 3.03 3.88",
  coffee: "M2 21h18v-2H2M20 8h-2V5h2m0-2H4v10a4 4 0 0 0 4 4h6a4 4 0 0 0 4-4v-3h2a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2",
  crown: "M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14z",
  "rocket-launch": "m13.16 22.19l-1.66-3.84c1.6-.58 3.07-1.35 4.43-2.27l-2.78 6.11m-7.5-9.69l-3.84-1.65l6.11-2.78a20 20 0 0 0-2.27 4.43M21.66 2.35S23.78 7.31 18.11 13c-2.2 2.17-4.58 3.5-6.73 4.34c-.74.28-1.57.1-2.12-.46l-2.13-2.13c-.56-.56-.74-1.38-.47-2.13C7.5 10.5 8.83 8.09 11 5.89C16.69.216 21.66 2.35 21.66 2.35M6.25 22H4.84l4.09-4.1c.3.21.63.36.97.45zM2 22v-1.41l4.77-4.78l1.43 1.42L3.41 22zm0-2.84v-1.41l3.65-3.65c.09.35.24.68.45.97zM16 6a2 2 0 1 0 0 4c1.11 0 2-.89 2-2a2 2 0 0 0-2-2",
  leaf: "M17 8C8 10 5.9 16.17 3.82 21.34l1.89.66l.95-2.3c.48.17.98.3 1.34.3C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8",
} as const

const icon = (id: string, name: keyof typeof icons, placement: Placement, size: number, fill: string): VectorLayer => ({
  id,
  kind: "vector",
  name: `mdi:${name}`,
  body: `<path fill="currentColor" d="${icons[name]}"/>`,
  viewBoxWidth: 24,
  viewBoxHeight: 24,
  width: size,
  height: size,
  fill,
  opacity: 1,
  ...placed(placement),
})

const svgImage = (id: string, svg: string, placement: Placement, size: { readonly width: number; readonly height: number }): ImageLayer => ({
  id,
  kind: "image",
  src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="0 0 ${size.width} ${size.height}">${svg}</svg>`,
  )}`,
  ...size,
  opacity: 1,
  ...placed(placement),
})

const retroSun = `<defs><linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd23f"/><stop offset="1" stop-color="#ee4266"/></linearGradient><clipPath id="disc"><circle cx="250" cy="250" r="250"/></clipPath></defs><g clip-path="url(#disc)"><rect width="500" height="500" fill="url(#sun)"/><rect y="300" width="500" height="18" fill="#1a1a1a"/><rect y="350" width="500" height="26" fill="#1a1a1a"/><rect y="405" width="500" height="34" fill="#1a1a1a"/></g>`

const confetti = Array.from({ length: 18 }, (_, index) => {
  const colours = ["#ee4266", "#ffd23f", "#3bceac", "#540d6e"]
  const x = (index * 137) % 600
  const y = (index * 89) % 300
  return `<rect x="${x}" y="${y}" width="22" height="10" rx="3" fill="${colours[index % colours.length]}" transform="rotate(${index * 40} ${x + 11} ${y + 5})"/>`
}).join("")

const centreX = 432

type AreaLayers = Partial<Record<PrintAreaId, ReadonlyArray<Layer>>>

const template = (id: string, name: string, garmentColour: GarmentColourId, areas: AreaLayers): Template => ({
  id,
  name,
  design: {
    garmentColour,
    printAreas: { front: [], back: [], leftSleeve: [], rightSleeve: [], ...areas },
  },
})

const shadow = (colour: string, blur: number, offset: number) => ({ colour, blur, offsetX: offset, offsetY: offset })

export const templates: ReadonlyArray<Template> = [
  template("good-vibes", "Good vibes", "black", {
    front: [
      text("headline", "GOOD", { left: centreX, top: 460 }, { fontFamily: "Anton", fontSize: 220, fill: "#ffffff" }),
      text("headline-2", "VIBES ONLY", { left: centreX, top: 640 }, { fontFamily: "Anton", fontSize: 130, fill: "#ffd23f", letterSpacing: 60 }),
    ],
  }),
  template("retro-sunset", "Retro sunset", "navy", {
    front: [
      svgImage("sun", retroSun, { left: centreX, top: 500 }, { width: 500, height: 500 }),
      text("tagline", "STAY GOLDEN", { left: centreX, top: 860 }, { fontFamily: "Bebas Neue", fontSize: 140, fill: "#ffd23f", letterSpacing: 80 }),
    ],
  }),
  template("adventure-club", "Adventure club", "forestGreen", {
    front: [
      text("arc", "ADVENTURE CLUB", { left: centreX, top: 380 }, { fontFamily: "Oswald", fontSize: 90, fill: "#f4e9cd", letterSpacing: 60, arc: 70 }),
      icon("mountains", "image-filter-hdr", { left: centreX, top: 580 }, 300, "#f4e9cd"),
      text("established", "EST. 2026", { left: centreX, top: 780 }, { fontFamily: "Oswald", fontSize: 56, fill: "#f4e9cd", letterSpacing: 300 }),
    ],
  }),
  template("coffee-first", "But first, coffee", "heatherGrey", {
    front: [
      icon("cup", "coffee", { left: centreX, top: 440 }, 260, "#4e342e"),
      text("script", "But first,\ncoffee", { left: centreX, top: 720 }, { fontFamily: "Pacifico", fontSize: 110, fill: "#4e342e" }),
    ],
  }),
  template("team-jersey", "Team jersey", "red", {
    front: [
      text("team", "TIGERS", { left: centreX, top: 380, angle: -8 }, { fontFamily: "Oswald", fontSize: 180, fill: "#ffffff", outlineColour: "#1a1a1a", outlineWidth: 6 }),
    ],
    back: [
      text("player", "MORGAN", { left: centreX, top: 260 }, { fontFamily: "Oswald", fontSize: 110, fill: "#ffffff", letterSpacing: 100 }),
      text("number", "23", { left: centreX, top: 600 }, { fontFamily: "Oswald", fontSize: 420, fill: "#ffffff", outlineColour: "#1a1a1a", outlineWidth: 8 }),
    ],
  }),
  template("summer-sounds", "Summer sounds", "white", {
    front: [
      svgImage("confetti", confetti, { left: centreX, top: 360 }, { width: 620, height: 320 }),
      icon("note", "music-note", { left: centreX, top: 560 }, 240, "#540d6e"),
      text("festival", "SUMMER SOUNDS", { left: centreX, top: 800 }, { fontFamily: "Bangers", fontSize: 120, fill: "#ee4266", shadow: shadow("#540d6e", 0, 6) }),
    ],
  }),
  template("dog-mom", "Dog mom", "white", {
    front: [
      icon("paw", "paw", { left: centreX, top: 470 }, 260, "#ee4266"),
      text("title", "Dog Mom", { left: centreX, top: 720 }, { fontFamily: "Lobster", fontSize: 150, fill: "#1a1a1a" }),
    ],
    leftSleeve: [icon("heart", "heart", { left: 144, top: 144 }, 120, "#ee4266")],
  }),
  template("royalty", "Queen of everything", "black", {
    front: [
      icon("crown", "crown", { left: centreX, top: 440 }, 240, "#d4af37"),
      text("queen", "Queen", { left: centreX, top: 640 }, { fontFamily: "Playfair Display", fontSize: 170, fill: "#d4af37" }),
      text("of-everything", "OF EVERYTHING", { left: centreX, top: 780 }, { fontFamily: "Montserrat", fontSize: 54, fill: "#ffffff", letterSpacing: 400 }),
    ],
  }),
  template("to-the-moon", "To the moon", "navy", {
    front: [
      shape("moon", "circle", { left: 560, top: 380 }, { width: 260, height: 260 }, "#f4e9cd"),
      icon("rocket", "rocket-launch", { left: 330, top: 560 }, 280, "#ffffff"),
      shape("star-1", "star", { left: 220, top: 300 }, { width: 50, height: 50 }, "#ffd23f"),
      shape("star-2", "star", { left: 680, top: 640 }, { width: 36, height: 36 }, "#ffd23f"),
      text("slogan", "TO THE MOON", { left: centreX, top: 840 }, { fontFamily: "Montserrat", fontSize: 80, fill: "#ffffff", letterSpacing: 120 }),
    ],
  }),
  template("save-the-planet", "Save the planet", "forestGreen", {
    front: [
      icon("leaf", "leaf", { left: centreX, top: 460 }, 280, "#a5d6a7"),
      text("cause", "Save the planet", { left: centreX, top: 720 }, { fontFamily: "Merriweather", fontSize: 90, fill: "#ffffff", outlineColour: "#1b3022", outlineWidth: 3 }),
    ],
  }),
  template("birthday-squad", "Birthday squad", "white", {
    front: [
      shape("star-left", "star", { left: 170, top: 340, angle: -15 }, { width: 120, height: 120 }, "#ffd23f"),
      shape("star-right", "star", { left: 694, top: 340, angle: 15 }, { width: 120, height: 120 }, "#ffd23f"),
      text("squad", "BIRTHDAY\nSQUAD", { left: centreX, top: 560 }, { fontFamily: "Permanent Marker", fontSize: 130, fill: "#ee4266" }),
      shape("underline", "line", { left: centreX, top: 760 }, { width: 500, height: 12 }, "#3bceac"),
      text("year", "2026", { left: centreX, top: 840 }, { fontFamily: "Poppins", fontSize: 80, fill: "#1a1a1a", letterSpacing: 200 }),
    ],
  }),
  template("less-is-more", "Less is more", "heatherGrey", {
    front: [
      shape("rule-top", "line", { left: centreX, top: 500 }, { width: 360, height: 6 }, "#1a1a1a"),
      text("motto", "less is more", { left: centreX, top: 576 }, { fontFamily: "Lato", fontSize: 72, fill: "#1a1a1a", letterSpacing: 250 }),
      shape("rule-bottom", "line", { left: centreX, top: 652 }, { width: 360, height: 6 }, "#1a1a1a"),
    ],
    back: [icon("bolt", "lightning-bolt", { left: centreX, top: 180 }, 120, "#1a1a1a")],
  }),
]
