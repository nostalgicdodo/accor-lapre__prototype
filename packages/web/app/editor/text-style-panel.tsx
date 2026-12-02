import { fontFamilies, type CommandInput, type FontFamily, type TextAlign, type TextLayer, type TextShadow } from "@accor-lapre/core"
import { ColourInput, CommitInput, NumberInput } from "./inputs.tsx"

const alignments: ReadonlyArray<{ readonly id: TextAlign; readonly label: string }> = [
  { id: "left", label: "Left" },
  { id: "center", label: "Centre" },
  { id: "right", label: "Right" },
]

const defaultShadow: TextShadow = { colour: "#000000", blur: 6, offsetX: 4, offsetY: 4 }

export function TextStylePanel({
  layer,
  onStyle,
}: {
  readonly layer: TextLayer
  readonly onStyle: (style: Omit<CommandInput<"styleTextLayer">, "printArea" | "layerId">) => void
}) {
  const { shadow } = layer
  return (
    <fieldset style={{ display: "grid", gap: 8 }}>
      <legend>Text style</legend>
      <label>
        Font{" "}
        <select
          value={layer.fontFamily}
          onChange={(event) => onStyle({ fontFamily: event.currentTarget.value as FontFamily })}
        >
          {!fontFamilies.includes(layer.fontFamily as FontFamily) && (
            <option value={layer.fontFamily} disabled>
              {layer.fontFamily}
            </option>
          )}
          {fontFamilies.map((family) => (
            <option key={family} value={family}>
              {family}
            </option>
          ))}
        </select>
      </label>
      <NumberInput label="Size" min={1} value={layer.fontSize} onCommit={(fontSize) => onStyle({ fontSize })} />
      <ColourInput label="Colour" value={layer.fill} onCommit={(fill) => onStyle({ fill })} />
      <NumberInput
        label="Letter spacing"
        step={10}
        value={layer.letterSpacing}
        onCommit={(letterSpacing) => onStyle({ letterSpacing })}
      />
      <div role="group" aria-label="Alignment" style={{ display: "flex", gap: 4 }}>
        {alignments.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={layer.textAlign === id}
            onClick={() => onStyle({ textAlign: id })}
          >
            {label}
          </button>
        ))}
      </div>
      <label>
        Curve{" "}
        <CommitInput
          type="range"
          min={-360}
          max={360}
          step={5}
          value={layer.arc}
          onCommit={(arc) => onStyle({ arc: Number(arc) })}
        />
      </label>
      <NumberInput label="Curve angle" step={5} value={layer.arc} onCommit={(arc) => onStyle({ arc })} />
      <NumberInput
        label="Outline width"
        min={0}
        value={layer.outlineWidth}
        onCommit={(outlineWidth) => onStyle({ outlineWidth })}
      />
      <ColourInput
        label="Outline colour"
        value={layer.outlineColour}
        onCommit={(outlineColour) => onStyle({ outlineColour })}
      />
      <label>
        <input
          type="checkbox"
          checked={shadow !== null}
          onChange={(event) => onStyle({ shadow: event.currentTarget.checked ? defaultShadow : null })}
        />{" "}
        Shadow
      </label>
      {shadow && (
        <>
          <ColourInput
            label="Shadow colour"
            value={shadow.colour}
            onCommit={(colour) => onStyle({ shadow: { ...shadow, colour } })}
          />
          <NumberInput
            label="Shadow blur"
            min={0}
            value={shadow.blur}
            onCommit={(blur) => onStyle({ shadow: { ...shadow, blur } })}
          />
          <NumberInput
            label="Shadow offset X"
            value={shadow.offsetX}
            onCommit={(offsetX) => onStyle({ shadow: { ...shadow, offsetX } })}
          />
          <NumberInput
            label="Shadow offset Y"
            value={shadow.offsetY}
            onCommit={(offsetY) => onStyle({ shadow: { ...shadow, offsetY } })}
          />
        </>
      )}
    </fieldset>
  )
}
