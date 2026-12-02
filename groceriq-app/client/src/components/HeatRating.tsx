type Props = {
  value: number;
  onChange: (value: number) => void;
};

export default function HeatRating({ value, onChange }: Props) {
  return (
    <div className="stars" role="radiogroup" aria-label="Spice level">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} out of 5`}
          className={`star ${n <= value ? "on" : ""}`}
          onClick={() => onChange(n)}
        >
          ★
        </button>
      ))}
    </div>
  );
}