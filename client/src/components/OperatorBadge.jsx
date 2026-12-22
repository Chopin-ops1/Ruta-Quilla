import { getOperatorBrand, getLiveryBackground } from '../utils/operatorBrand';

const SIZE_STYLES = {
  xs: {
    fontSize: 10,
    padding: '1.5px 6px 1.5px 4px',
    gap: 5,
    livery: 11,
    radius: 5,
  },
  sm: {
    fontSize: 10.5,
    padding: '2px 7px 2px 4px',
    gap: 5,
    livery: 13,
    radius: 6,
  },
  md: {
    fontSize: 11.5,
    padding: '3px 9px 3px 5px',
    gap: 6,
    livery: 15,
    radius: 7,
  },
};

export default function OperatorBadge({
  company,
  fallbackColor = '#FFC21A',
  size = 'sm',
  maxWidth = 185,
  className = '',
  title,
}) {
  if (!company) return null;
  const brand = getOperatorBrand(company, fallbackColor);
  const s = SIZE_STYLES[size] || SIZE_STYLES.sm;

  return (
    <span
      className={`rq-operator-badge ${className}`}
      title={title || company}
      style={{
        '--op-primary': brand.primary,
        '--op-fg-light': brand.textLight,
        '--op-fg-dark': brand.textDark,
        fontSize: s.fontSize,
        padding: s.padding,
        gap: s.gap,
        borderRadius: s.radius,
        maxWidth,
      }}
    >
      <span
        className="rq-operator-livery"
        aria-hidden="true"
        style={{
          width: s.livery,
          height: s.livery,
          background: getLiveryBackground(brand),
        }}
      />
      <span className="rq-operator-badge-text">{company}</span>
    </span>
  );
}
