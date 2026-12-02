import { Schema } from "effect"
import { Design } from "./design.ts"

const DesignFileDocument = Schema.Struct({
  format: Schema.Literal("accor-lapre/design"),
  version: Schema.Literal(1),
  name: Schema.String,
  design: Design,
})

export interface DesignFile {
  readonly name: string
  readonly design: Design
}

const decodeDocument = Schema.decodeUnknownSync(DesignFileDocument)

export const serializeDesignFile = ({ name, design }: DesignFile): string =>
  JSON.stringify({ format: "accor-lapre/design", version: 1, name, design }, null, 2)

export const parseDesignFile = (text: string): DesignFile => {
  const { name, design } = decodeDocument(JSON.parse(text))
  return { name, design }
}

export const decodeDesign = Schema.decodeUnknownSync(Design)
