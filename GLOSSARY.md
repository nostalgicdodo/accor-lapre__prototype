# Accor Lapré

A browser-based tool where people design T-shirts, preview them, and place (mocked) orders.

## Language

**Garment**:
The physical blank product a **Design** is printed on. Only T-shirts exist for now.
_Avoid_: Product, item, blank

**Garment Colour**:
A colour variant of a **Garment**, chosen per **Order Line**.
_Avoid_: Variant, swatch

**Print Area**:
A named printable region of a **Garment** (front, back, sleeve) with fixed physical dimensions.
_Avoid_: Zone, placement, side

**Design**:
Everything a user creates for one **Garment**: the **Layers** in each **Print Area**, plus the chosen **Garment Colour**.
_Avoid_: Project, artwork, canvas

**Layer**:
One element inside a **Print Area**: text, an image, a vector shape, or an imported graphic.
_Avoid_: Object, element, item

**Group**:
Two or more **Layers** in one **Print Area** that are selected, moved and restacked together.
_Avoid_: Set, cluster

**Design file**:
A downloaded copy of one **Design** and its name, which can be imported back as a new **Design**.
_Avoid_: Export, backup

**Template**:
A ready-made **Design** a user starts from and then edits.
_Avoid_: Preset, starter

**Design Assist**:
A built-in aid that steers a non-designer towards a good result, such as a text style preset, a palette, contrast against the **Garment Colour**, or a print-quality warning.
_Avoid_: Helper, smart feature

**Mockup**:
A realistic preview of a **Design** on a **Garment**.
_Avoid_: Preview, render

**Print File**:
The print-ready output of one **Print Area** of a **Design**.
_Avoid_: Export, artwork file

**Order**:
A mocked purchase of one or more **Order Lines**; nothing is printed or charged.
_Avoid_: Purchase, checkout

**Order Line**:
One **Design** in one **Garment Colour**, with quantities per size.
_Avoid_: Cart item
