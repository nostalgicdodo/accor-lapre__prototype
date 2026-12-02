import { useEffect, useRef, type InputHTMLAttributes } from "react"

type CommitInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue" | "onChange"> & {
  readonly value: string | number
  readonly onCommit: (value: string) => void
}

export function CommitInput({ value, onCommit, ...props }: CommitInputProps) {
  const ref = useRef<HTMLInputElement>(null)
  const commit = useRef(onCommit)
  commit.current = onCommit
  useEffect(() => {
    if (ref.current) ref.current.value = String(value)
  }, [value])
  useEffect(() => {
    const input = ref.current
    if (!input) return
    const handle = () => commit.current(input.value)
    input.addEventListener("change", handle)
    return () => input.removeEventListener("change", handle)
  }, [])
  return <input ref={ref} defaultValue={value} {...props} />
}

export function NumberInput({
  label,
  value,
  onCommit,
  ...props
}: Omit<CommitInputProps, "onCommit" | "value"> & {
  readonly label: string
  readonly value: number
  readonly onCommit: (value: number) => void
}) {
  return (
    <label>
      {label}{" "}
      <CommitInput
        type="number"
        value={value}
        onCommit={(text) => {
          const number = Number(text)
          if (text.trim() !== "" && Number.isFinite(number)) onCommit(number)
        }}
        style={{ width: 72 }}
        {...props}
      />
    </label>
  )
}

export function ColourInput({
  label,
  value,
  onCommit,
}: {
  readonly label: string
  readonly value: string
  readonly onCommit: (value: string) => void
}) {
  return (
    <label>
      {label} <CommitInput type="color" value={value} onCommit={onCommit} />
    </label>
  )
}
