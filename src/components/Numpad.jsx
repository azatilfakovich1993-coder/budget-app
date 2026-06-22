const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫']

export default function Numpad({ onKey }) {
  return (
    <div className="numpad">
      {KEYS.map((key) => (
        <button
          key={key}
          type="button"
          className="numpad-key"
          onClick={() => onKey(key)}
        >
          {key}
        </button>
      ))}
    </div>
  )
}
